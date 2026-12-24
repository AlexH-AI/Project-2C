/**
 * Opens the single sql.js database used everywhere (ADR-0016): runs pending migrations and hands
 * the file bytes to the `persist` port after every successful transaction.
 */
import { drizzle, type SQLJsDatabase } from 'drizzle-orm/sql-js';
import initSqlJs, { type Database as SqlJsDatabase, type Statement } from 'sql.js';
import { DbError } from './errors';
import { cryptoFill, type RandomFill } from './ids';
import { latestVersion, MIGRATIONS, type Migration } from './migrations';
import * as schema from './schema';

export interface OpenDatabaseOptions {
  /** Existing database file; omitted → a new empty database. */
  readonly bytes?: Uint8Array;
  /** Save port, called with the whole file after each successful transaction. */
  readonly persist?: (bytes: Uint8Array) => void;
  /**
   * Told why the file of a transaction, committed by then, did not get to `persist`: no memory to
   * export it, say. The transaction returns as usual, unless this throws; omitted, it throws that.
   */
  readonly saveFailed?: (error: unknown) => void;
  /** Where sql.js finds its wasm file (browser builds); Node resolves it on its own. */
  readonly locateFile?: (file: string) => string;
  /** Clock for timestamps and ids; tests pin it. */
  readonly now?: () => Date;
  /** Random bytes for ids and customer codes; defaults to `crypto`. */
  readonly random?: RandomFill;
  /** The migrations to run; defaults to the app's. Tests pass fake ones. */
  readonly migrations?: readonly Migration[];
  /**
   * Runs on the file as it was stored, before any migration: one that rebuilds a table drops the
   * old table's pages, and any damage in them, from what a check after it reads (DR-51). Throwing
   * stops the open; nothing is saved. A file of a newer app is refused before it.
   */
  readonly check?: (db: Database) => void;
}

/** Where timestamps, ids and customer codes come from. */
export interface Sources {
  readonly now: () => Date;
  readonly random: RandomFill;
}

export interface Database {
  readonly orm: SQLJsDatabase<typeof schema>;
  /** Raw sql.js handle — for tests and the migration runner only. */
  readonly sqlite: SqlJsDatabase;
  /**
   * The instant of a timestamp or an id. Outside `withSources`, the open's clock, never one instant
   * twice nor an earlier one (`steadyClock`, DR6-178); inside, the given clock as it is, and the
   * open's clock does not know the instants given there.
   */
  now(): Date;
  /**
   * The clock as the machine (or `options.now`) gives it, the given one inside `withSources`: what
   * `today` reads, so the day of the database is the app's when the machine clock goes back (T-398).
   */
  clockNow(): Date;
  random: RandomFill;
  schemaVersion(): number;
  /**
   * Runs `fn` atomically; persists only when it returns without throwing, even when `fn` changed
   * nothing: `purgeTrash` saves the file this way once VACUUM has shrunk it. A nested call runs in a
   * savepoint of the outer transaction, which alone persists.
   */
  transaction<T>(fn: () => T): T;
  /** Runs `fn` with other sources, e.g. the seeded ones of the simulated data, clock as given. */
  withSources<T>(sources: Sources, fn: () => T): T;
  export(): Uint8Array;
  /**
   * What `PRAGMA integrity_check` finds damaged in the file (a page, an index whose entries differ
   * from its table's rows), empty when nothing: a file damaged inside may still open (DR6-06).
   * Unlike `quick_check`, it compares each index with its table, so a key off by one byte that
   * leaves the pages whole still shows (DR6-73).
   */
  integrityCheck(): string[];
}

export async function openDatabase(options: OpenDatabaseOptions = {}): Promise<Database> {
  const SQL = await initSqlJs(options.locateFile ? { locateFile: options.locateFile } : {});
  const sqlite = new SQL.Database(options.bytes);
  const migrations = options.migrations ?? MIGRATIONS;
  try {
    assertSupported(schemaVersion(sqlite), migrations);
    const db = connect(sqlite, options);
    options.check?.(db);
    migrate(db, migrations);
    return db;
  } catch (error) {
    sqlite.close();
    throw error;
  }
}

/** The `Database` of the opened file: its sources, transactions and save port. */
function connect(sqlite: SqlJsDatabase, options: OpenDatabaseOptions): Database {
  const own: Sources = {
    now: options.now ?? (() => new Date()),
    random: options.random ?? cryptoFill,
  };
  const ownInstant = steadyClock(own.now);
  let sources = own;
  const persist = options.persist;
  let depth = 0;
  enableConnectionPragmas(sqlite);
  const statements = cacheStatements(sqlite);

  const exportBytes = (): Uint8Array => {
    // No room for the copy must show here: sql.js would close the database before it finds out, and
    // never free what it read of the file (T-670).
    const size = 'SELECT page_count * page_size FROM pragma_page_count, pragma_page_size';
    assertRoomFor(Number(sqlite.exec(size)[0]?.values[0]?.[0]));
    statements.clear();
    try {
      const bytes = sqlite.export();
      // sql.js reopens the database on export, which resets connection pragmas.
      enableConnectionPragmas(sqlite);
      return bytes;
    } catch (error) {
      reopen(sqlite);
      throw error;
    }
  };

  return {
    orm: drizzle(sqlite, { schema }),
    sqlite,
    now: () => (sources === own ? ownInstant() : sources.now()),
    clockNow: () => sources.now(),
    random: (bytes) => sources.random(bytes),
    schemaVersion: () => schemaVersion(sqlite),
    transaction<T>(fn: () => T): T {
      const nested = depth > 0;
      sqlite.run(nested ? 'SAVEPOINT nested' : 'BEGIN');
      depth++;
      let result: T;
      try {
        result = fn();
      } catch (error) {
        sqlite.exec(nested ? 'ROLLBACK TO nested; RELEASE nested' : 'ROLLBACK');
        throw error;
      } finally {
        depth--;
      }
      if (nested) {
        sqlite.run('RELEASE nested');
      } else {
        commit(sqlite);
        try {
          persist?.(exportBytes());
        } catch (error) {
          if (!options.saveFailed) throw error;
          options.saveFailed(error);
        }
      }
      return result;
    },
    withSources<T>(next: Sources, fn: () => T): T {
      const previous = sources;
      sources = next;
      try {
        return fn();
      } finally {
        sources = previous;
      }
    },
    export: exportBytes,
    integrityCheck() {
      try {
        const found = (sqlite.exec('PRAGMA integrity_check')[0]?.values ?? []).map(([row]) =>
          String(row),
        );
        return found.length === 1 && found[0] === 'ok' ? [] : found;
      } catch (error) {
        // Damage that stops the check itself.
        return [error instanceof Error ? error.message : String(error)];
      }
    },
  };
}

/**
 * Throws when memory has no room for `bytes` more. sql.js keeps its files in arrays, and one it
 * cannot make stops it half way, past what SQLite can undo: ask first. Nothing uses the array made
 * here, on purpose: making it is the question.
 */
export function assertRoomFor(bytes: number): void {
  new Uint8Array(bytes);
}

/** `clock`, but 1 ms after its last instant when it stands or goes back (DR6-178). */
function steadyClock(clock: () => Date): () => Date {
  let last = -Infinity;
  return () => {
    last = Math.max(clock().getTime(), last + 1);
    return new Date(last);
  };
}

/** What sql.js keeps of a database: its file, and SQLite's pointer to it, 0 for none. */
const handleOf = (sqlite: SqlJsDatabase) => sqlite as unknown as { filename: string; db: number };

/**
 * Opens the database again after `export` of sql.js closed it and failed. The constructor opens the
 * file it names, kept here as it was, and needs no room for another copy. When that fails too, or
 * a pragma of the connection, the database is closed for good: the failed export is the error to
 * report.
 */
function reopen(sqlite: SqlJsDatabase): void {
  const handle = handleOf(sqlite);
  const { filename } = handle;
  Object.defineProperty(handle, 'filename', { get: () => filename, set: () => undefined });
  // Freed by now: a database opened later may get this pointer.
  handle.db = 0;
  try {
    (sqlite.constructor as () => void).call(sqlite);
    enableConnectionPragmas(sqlite);
  } catch {
    // Every query says so. Open without its pragmas, it would take rows no foreign key checks.
    sqlite.close();
  }
}

/** A newer app wrote this schema version: opening it could lose what this app does not know. */
export function assertSupported(version: number, migrations: readonly Migration[]): void {
  const supported = latestVersion(migrations);
  if (version > supported) throw new DbError('SCHEMA_TOO_NEW', { version, supported });
}

/**
 * Drizzle prepares and frees a statement for every query; keeping one per SQL text, reset instead
 * of freed, makes the simulated data (~100k queries) several times faster. Export reopens the
 * database, so the cached statements must really be freed before it.
 */
function cacheStatements(sqlite: SqlJsDatabase): { clear(): void } {
  const cache = new Map<string, { statement: Statement; free: () => boolean }>();
  const prepare = sqlite.prepare.bind(sqlite);
  sqlite.prepare = (sql, params) => {
    let entry = cache.get(sql);
    if (!entry) {
      const statement = prepare(sql);
      entry = { statement, free: statement.free.bind(statement) };
      statement.free = () => {
        statement.reset();
        return true;
      };
      cache.set(sql, entry);
    }
    if (params !== undefined) entry.statement.bind(params);
    return entry.statement;
  };
  return {
    clear() {
      for (const { free } of cache.values()) free();
      cache.clear();
    },
  };
}

/**
 * A failed COMMIT (deferred foreign keys) leaves the transaction open; roll it back so the error is
 * the only effect and the next BEGIN works.
 */
function commit(sqlite: SqlJsDatabase): void {
  try {
    sqlite.run('COMMIT');
  } catch (error) {
    try {
      sqlite.run('ROLLBACK');
    } catch {
      // SQLite already ended the transaction; the COMMIT error is the one to report.
    }
    throw error;
  }
}

/**
 * The pragmas a connection starts without: foreign keys, and recursive triggers, so that REPLACE
 * runs the delete triggers of the rows it removes. The append-only tables (0003, 0006, 0008, 0022)
 * refuse every edit and every delete but those TR-11 and D11 allow (the purge takes the rows of a
 * deleted customer; a fact changes its status); without them `INSERT OR REPLACE` would edit a note
 * or an analysis of any customer (DR6-113, NER6-A6). No trigger changes a table, so none recurses.
 */
function enableConnectionPragmas(sqlite: SqlJsDatabase): void {
  sqlite.run('PRAGMA foreign_keys = ON');
  sqlite.run('PRAGMA recursive_triggers = ON');
}

function hasMigrationTable(sqlite: SqlJsDatabase): boolean {
  const rows = sqlite.exec(
    "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'",
  );
  return rows.length > 0;
}

function schemaVersion(sqlite: SqlJsDatabase): number {
  if (!hasMigrationTable(sqlite)) return 0;
  const rows = sqlite.exec('SELECT coalesce(max(id), 0) FROM schema_migrations');
  return Number(rows[0]?.values[0]?.[0]);
}

/**
 * Applies every migration newer than the database, all in one transaction. Foreign keys are off
 * while they run, as for loading a backup: drizzle-kit rebuilds a table (copy, drop, rename) to add
 * a CHECK, and its own `PRAGMA foreign_keys=OFF` does nothing inside a transaction, so dropping a
 * referenced table with rows would fail. Every reference is checked before COMMIT instead.
 */
export function migrate(db: Database, migrations: readonly Migration[]): void {
  const current = schemaVersion(db.sqlite);
  const pending = migrations.filter((m) => m.id > current);
  if (pending.length === 0) return;
  db.sqlite.run('PRAGMA foreign_keys = OFF');
  try {
    db.transaction(() => {
      const appliedAt = db.now().toISOString();
      for (const migration of pending) {
        db.sqlite.exec(migration.sql);
        assertReferencesKept(db.sqlite, migration);
        db.sqlite.run('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)', [
          migration.id,
          appliedAt,
        ]);
      }
    });
  } finally {
    // Not on one that a failed export left closed: this would throw in place of that error.
    if (handleOf(db.sqlite).db) enableConnectionPragmas(db.sqlite);
  }
}

function assertReferencesKept(sqlite: SqlJsDatabase, migration: Migration): void {
  const broken = sqlite.exec('PRAGMA foreign_key_check')[0]?.values ?? [];
  if (broken.length === 0) return;
  const pairs = new Set(broken.map(([table, , parent]) => `${String(table)} → ${String(parent)}`));
  throw new Error(
    `Migration ${migration.id} (${migration.tag}) leaves references pointing nowhere: ${[...pairs].join(', ')}`,
  );
}
