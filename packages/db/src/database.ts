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
   * When memory has no room for the file, it throws that and changes nothing, though `fn` caught it.
   */
  transaction<T>(fn: () => T): T;
  /** Runs `fn` with other sources, e.g. the seeded ones of the simulated data, clock as given. */
  withSources<T>(sources: Sources, fn: () => T): T;
  export(): Uint8Array;
  /**
   * What `PRAGMA integrity_check` finds damaged in the file (a page, an index whose entries differ
   * from its table's rows), empty when nothing: a file damaged inside may still open (DR6-06).
   * Unlike `quick_check`, it compares each index with its table, so a key off by one byte that
   * leaves the pages whole still shows (DR6-73). Throws when memory runs out: that says nothing of
   * the file.
   */
  integrityCheck(): string[];
}

let engine: ReturnType<typeof initSqlJs> | undefined;

/** What the files of sql.js threw first in this call of SQLite, which only answers this code. */
let fileError: unknown;
const SQLITE_IOERR = 10;
const SQLITE_NOMEM = 7;
type Bound = Statement & { db: { handleError(code: number): never } };

/**
 * Loads sql.js, once. It keeps its files in arrays, and the error of one it cannot make would stop
 * SQLite half way, its locks and part of a transaction left (T-681). So each function it hands
 * WebAssembly for SQLite answers -1 for what it throws, a file operation that failed: SQLite undoes
 * the transaction, at once or, when that takes memory too, before the next read.
 */
async function loadEngine(config: Parameters<typeof initSqlJs>[0]) {
  const { instantiate, instantiateStreaming } = WebAssembly;
  const guard =
    (load: (source: never, imports: WebAssembly.Imports) => unknown) =>
    (source: never, imports: WebAssembly.Imports = {}) => {
      for (const calls of Object.values(imports)) {
        for (const [name, call] of Object.entries(calls)) {
          if (typeof call !== 'function') continue;
          calls[name] = (...args: unknown[]): unknown => {
            try {
              return (call as (...args: unknown[]) => unknown)(...args);
            } catch (error) {
              fileError ??= error;
              return -1;
            }
          };
        }
      }
      return load(source, imports);
    };
  const streaming = guard(instantiateStreaming);
  Object.assign(WebAssembly, { instantiate: guard(instantiate), instantiateStreaming: streaming });
  try {
    const SQL = await initSqlJs(config);
    refuseLostTexts(new SQL.Database());
    return SQL;
  } finally {
    Object.assign(WebAssembly, { instantiate, instantiateStreaming });
  }
}

/**
 * sql.js binds NULL for a text it has no memory to copy, in silence (T-710). It lists the address of
 * each copy, 0 for none: that throws now, and frees the statement, which `run` would leave behind.
 */
function refuseLostTexts(sqlite: SqlJsDatabase): void {
  const statements = Object.getPrototypeOf(sqlite.prepare('SELECT 1')) as Statement;
  const { bind } = statements;
  statements.bind = function (this: Bound, values) {
    const bound = bind.call(this, values);
    if (!Object.values(this).some((own) => Array.isArray(own) && own.includes(0))) return bound;
    this.free();
    return this.db.handleError(SQLITE_NOMEM);
  };
  sqlite.close();
}

export async function openDatabase(options: OpenDatabaseOptions = {}): Promise<Database> {
  engine ??= loadEngine(options.locateFile ? { locateFile: options.locateFile } : {});
  const SQL = await engine;
  const sqlite = new SQL.Database(options.bytes);
  const migrations = options.migrations ?? MIGRATIONS;
  try {
    // Before the version is read: only a connected `exec` tells that it had no memory.
    const db = connect(sqlite, options);
    assertSupported(db.schemaVersion(), migrations);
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
  // Why SQLite undid the whole transaction, nested or not, while its `fn` still runs.
  let lost: { readonly error: unknown } | undefined;
  const statements = cacheStatements(sqlite);
  const handle = sqlite as unknown as { handleError: (code: number) => null };
  const throwFor = handle.handleError.bind(sqlite);
  handle.handleError = (code) => {
    const error = code === SQLITE_NOMEM ? new Error('out of memory') : fileError;
    fileError = undefined;
    if ((code !== SQLITE_NOMEM && code !== SQLITE_IOERR) || !error) return throwFor(code);
    statements.clear();
    if (depth > 0) {
      lost ??= { error };
      // For what `fn` may still write, should it go on: outside a transaction it would stay.
      depth = -depth; // Below 0, an error of these two does not come back here.
      attempt(sqlite, 'ROLLBACK');
      attempt(sqlite, 'BEGIN');
      depth = -depth;
    }
    throw error;
  };
  enableConnectionPragmas(sqlite);

  const exportBytes = (): Uint8Array => {
    // No room for the copy must show here: sql.js would close the database before it finds out, and
    // never free what it read of the file (T-670).
    const size = 'SELECT page_count * page_size FROM pragma_page_count, pragma_page_size';
    assertRoomFor(Number(sqlite.exec(size)[0]?.values[0]?.[0]));
    statements.clear();
    let copied = false;
    try {
      const bytes = sqlite.export();
      copied = true;
      // sql.js reopens the database on export, which resets connection pragmas.
      enableConnectionPragmas(sqlite);
      return bytes;
    } catch (error) {
      reopen(sqlite, copied);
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
      if (!nested) lost = undefined;
      // They keep the room they need for when no other is left: `statements.clear` gives it back.
      if (!nested && handleOf(sqlite).db)
        for (const sql of ['BEGIN', 'ROLLBACK']) sqlite.prepare(sql);
      sqlite.run(nested ? 'SAVEPOINT nested' : 'BEGIN');
      depth++;
      let result: T;
      try {
        result = fn();
        if (lost) throw lost.error;
      } catch (error) {
        depth--;
        if (!nested) statements.clear();
        attempt(sqlite, nested ? 'ROLLBACK TO nested; RELEASE nested' : 'ROLLBACK');
        throw lost ? lost.error : error;
      }
      depth--;
      if (nested) {
        sqlite.run('RELEASE nested');
      } else {
        statements.clear();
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
        // SQLite may tell of no memory so, among the damage it then sees.
        if (found.some((row) => /error code=7\b/.test(row))) throw new Error('out of memory');
        return found.length === 1 && found[0] === 'ok' ? [] : found;
      } catch (error) {
        if ((error as Error).message === 'out of memory') throw error;
        // Damage that stops the check itself.
        return [error instanceof Error ? error.message : String(error)];
      }
    },
  };
}

/**
 * Throws when memory has no room for `bytes` more. sql.js keeps its files in arrays, and one it
 * cannot make stops it half way, past what SQLite can undo: ask first. Nothing uses the array made
 * here, on purpose: making it is the question; `transfer` (ES2024) gives its memory back at once.
 */
export function assertRoomFor(bytes: number): void {
  (new Uint8Array(bytes).buffer as { transfer?: (length: number) => unknown }).transfer?.(0);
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
 * report. Once the file is `copied`, sql.js has opened it again itself.
 */
function reopen(sqlite: SqlJsDatabase, copied: boolean): void {
  const handle = handleOf(sqlite);
  const { filename } = handle;
  Object.defineProperty(handle, 'filename', { get: () => filename, set: () => undefined });
  // Freed by now: a database opened later may get this pointer.
  if (!copied) handle.db = 0;
  try {
    if (!copied) (sqlite.constructor as () => void).call(sqlite);
    enableConnectionPragmas(sqlite);
  } catch {
    // Closed, as every query says: without its pragmas it would take rows no foreign key checks.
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
      // For an error it answers only `false`: one `step` threw, or one SQLite tells of just now.
      const reset = statement.reset.bind(statement) as () => unknown;
      statement.reset = () => {
        if (reset()) return;
        const { db } = statement as Bound;
        try {
          db.handleError(1);
        } catch (error) {
          // Just now: `step` told of one before by freeing the statement.
          if ((error as Error).message === 'out of memory') db.handleError(SQLITE_NOMEM);
          if (error instanceof WebAssembly.RuntimeError) throw error;
        }
      };
      statement.free = () => {
        statement.reset();
        return true;
      };
      cache.set(sql, entry);
    }
    if (params !== undefined) entry.statement.bind(params);
    return entry.statement;
  };
  const [exec, cached] = [sqlite.exec.bind(sqlite), sqlite.prepare];
  sqlite.exec = (sql, params) => {
    // It copies `sql` as it does a text: with no memory for that, it would answer no rows.
    if (handleOf(sqlite).db) cached('SELECT ?', [sql]).free();
    return exec(sql, params);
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
    attempt(sqlite, 'ROLLBACK');
    throw error;
  }
}

/** Starts or ends a transaction, unless SQLite did; what failed before is the error to report. */
function attempt(sqlite: SqlJsDatabase, statements: string): void {
  try {
    for (const statement of statements.split('; ')) sqlite.prepare(statement).run();
  } catch {
    // Already so.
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
  // No page is in the file before COMMIT. Else one undone leaves it long, and SQLite cuts it, into a
  // new array, once COMMIT is done: without room for that, a change that is in throws (T-681).
  sqlite.run('PRAGMA cache_spill = OFF');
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
