/**
 * `.p2cbackup` files (spec §6, ADR-0010 B): the whole database as JSON with fixed key order, each
 * table sorted by its primary key, soft-deleted rows included. Importing builds a new database and
 * never touches the open one (D5: the app replaces it afterwards).
 */
import type { CurrencyCode } from '@p2c/domain';
import type { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import * as z from 'zod/mini';
import {
  checkCodeIsText,
  dataTables,
  validateBackupInvariants,
  validateBackupValues,
} from './backup-validation';
import { readsBackAsIs } from './common';
import {
  assertSupported,
  migrate,
  openDatabase,
  type Database,
  type OpenDatabaseOptions,
} from './database';
import { DbError } from './errors';
import { MIGRATIONS } from './migrations';
import { storedCurrency } from './settings';

/** Tells our files apart from any other JSON, including Project-2's `.p2backup`. */
export const BACKUP_FORMAT = 'project2c-backup';

/**
 * The largest file an import reads (Owner, 30/09/2026): a bigger one would freeze the app. An export
 * writes none bigger either, and the perf probe (`BACKUP_LIMIT_BYTES` of e2e/perf/stats.ts) skips
 * a backup of load data over it: its test reads the number here.
 */
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

/** `MAX_BACKUP_BYTES` in MB of 1 024 × 1 024 bytes, as the sentences of the app write it. */
export const MAX_BACKUP_MB = MAX_BACKUP_BYTES / 1024 / 1024;

/** The refusal of a backup over `MAX_BACKUP_BYTES`: read, exported or picked to import. */
export const backupTooLarge = (): DbError =>
  new DbError('BACKUP_TOO_LARGE', { limitMb: MAX_BACKUP_MB });

export interface ImportedBackup {
  /** The new database, migrated to the app's schema version. */
  readonly db: Database;
  /** When the file was exported (ISO-8601 UTC). */
  readonly exportedAt: string;
  /** The schema version the file was written at. */
  readonly schemaVersion: number;
}

export interface ImportBackupOptions extends OpenDatabaseOptions {
  /**
   * The currency of the data the file is to replace (ADR-0018 §7): a file in another one is
   * refused. Left out, a file in any currency is read.
   */
  readonly expectedCurrency?: CurrencyCode;
}

type Row = Record<string, SqlValue>;

const envelope = z.strictObject({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.int().check(z.positive()),
  exportedAt: z.iso.datetime(),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

export function exportBackup(db: Database): string {
  const tables: Record<string, Row[]> = {};
  for (const table of dataTables(db.sqlite)) {
    const columns = columnsOf(db.sqlite, table);
    const key = columns
      .filter((c) => c.pk > 0)
      .sort((a, b) => a.pk - b.pk)
      .map((c) => quote(c.name))
      .join(', ');
    const result = db.sqlite.exec(
      `SELECT ${columnList(columns)} FROM ${quote(table)} ORDER BY ${key}`,
    );
    tables[table] = (result[0]?.values ?? []).map((values) =>
      Object.fromEntries(columns.map((c, i) => [c.name, values[i]!])),
    );
  }
  return JSON.stringify({
    format: BACKUP_FORMAT,
    schemaVersion: db.schemaVersion(),
    exportedAt: db.now().toISOString(),
    tables,
  });
}

/**
 * The bytes the file of `exportBackup` has at least, counted by SQLite without a row leaving it: an
 * export over the limit is refused by it before the file is built (ADR-0020, decision 2). Never
 * more than the file has, so it refuses none the limit lets through (DR6-179): the characters JSON
 * escapes count as the one they are, and the envelope and the commas between rows not at all.
 */
export function leastBackupBytes(db: Database): number {
  let bytes = 0;
  for (const table of dataTables(db.sqlite)) {
    const columns = columnsOf(db.sqlite, table);
    // The braces, and each name with its quotes and colon, the commas between.
    const names = columns.reduce((sum, c) => sum + c.name.length + 3, 0);
    const row = 2 + names + columns.length - 1;
    const cells = columns.map((c) => leastCellBytes(quote(c.name))).join(' + ');
    const result = db.sqlite.exec(
      `SELECT count(*) * ${row} + coalesce(sum(${cells}), 0) FROM ${quote(table)}`,
    );
    bytes += Number(result[0]!.values[0]![0]);
  }
  return bytes;
}

/** SQL: the least bytes of a cell in JSON. A text has two quotes; `null` is four letters. */
const leastCellBytes = (cell: string) =>
  `CASE typeof(${cell}) WHEN 'text' THEN octet_length(${cell}) + 2 WHEN 'null' THEN 4 WHEN 'integer' THEN length(${cell}) ELSE 1 END`;

/**
 * Builds a database at the file's schema version, loads the rows, runs the migrations the file is
 * missing, then checks every value (`validateBackupValues`) and the rules across tables
 * (`validateBackupInvariants`), the fees by the cap of the file's currency (ADR-0018 §3). Rejects
 * with `BACKUP_TOO_LARGE`, `SCHEMA_TOO_NEW`, `BACKUP_INVALID`, or `BACKUP_CURRENCY_MISMATCH` (params
 * `file`, `expected`: the two currencies) for a valid file of another currency than
 * `expectedCurrency`; what the machine fails at rejects as it was thrown (DR6-216). The open
 * database is never touched. The other `options` are those of the new database: nothing is saved
 * while importing, `persist` fires only for later transactions (the app asks and backs up the
 * current file first, spec §6).
 */
export async function importBackup(
  text: string,
  { expectedCurrency, ...options }: ImportBackupOptions = {},
): Promise<ImportedBackup> {
  // Characters, not bytes: a file of at most the limit in bytes never has more characters.
  if (text.length > MAX_BACKUP_BYTES) throw backupTooLarge();
  const file = parse(text);
  const migrations = options.migrations ?? MIGRATIONS;
  assertSupported(file.schemaVersion, migrations);
  // A database at the file's version that is never saved: loading and migrating are transactions.
  const staging = await openDatabase({
    ...options,
    bytes: undefined,
    persist: undefined,
    migrations: migrations.filter((m) => m.id <= file.schemaVersion),
  });
  let bytes: Uint8Array;
  try {
    let currency!: CurrencyCode;
    fromFile(() => {
      load(staging, file.tables);
      migrate(staging, migrations);
      // A file without the key, or with one the app never writes, is damaged (ADR-0018 §7).
      const stored = storedCurrency(staging);
      if (stored === undefined) throw invalid();
      currency = stored;
      validateBackupValues(staging, currency);
      validateBackupInvariants(staging);
    });
    if (expectedCurrency !== undefined && currency !== expectedCurrency) {
      throw new DbError('BACKUP_CURRENCY_MISMATCH', { file: currency, expected: expectedCurrency });
    }
    bytes = staging.export();
  } finally {
    staging.sqlite.close();
  }
  const db = await openDatabase({ ...options, bytes, migrations });
  return { db, exportedAt: file.exportedAt, schemaVersion: file.schemaVersion };
}

/**
 * Runs the steps that read the file's rows. A row SQLite refuses (CHECK, UNIQUE, NOT NULL), as it
 * loads or in a migration, means a damaged file, as a `DbError` of these steps does. Any other error
 * is the machine's (no memory, a closed database) and goes out as it is: a good backup must not be
 * called damaged (DR6-216).
 */
function fromFile(fn: () => void): void {
  try {
    fn();
  } catch (error) {
    const refusedRow = error instanceof Error && error.message.includes('constraint failed');
    throw refusedRow ? invalid() : error;
  }
}

function parse(text: string): z.infer<typeof envelope> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    // As in `fromFile`: any other error is the machine's.
    throw error instanceof SyntaxError ? invalid() : error;
  }
  const result = envelope.safeParse(json);
  if (!result.success) throw invalid();
  return result.data;
}

/**
 * Inserts every row with foreign keys off (rows reference each other in any order), then checks and
 * turns them back on for the migrations. The tables hold the file's rows and only them: the
 * staging database of a file at this version has the currency migration 0016 wrote.
 */
function load(db: Database, tables: Record<string, Record<string, unknown>[]>): void {
  const names = dataTables(db.sqlite);
  if (!sameSet(Object.keys(tables), names)) throw invalid();
  db.sqlite.run('PRAGMA foreign_keys = OFF');
  db.transaction(() => {
    for (const table of names) {
      const columns = columnsOf(db.sqlite, table);
      db.sqlite.run(`DELETE FROM ${quote(table)}`);
      const params = columns.map((_, i) => `?${i + 1}`);
      const nulls = params.map((param) => `(${param} IS NULL)`).join(' + ');
      // One statement per table: `run(sql, values)` would prepare and free one for every row. A row
      // goes in only with as many nulls as in the file: sql.js binds NULL for a text it has no memory
      // to copy, and says nothing.
      const insert = db.sqlite.prepare(
        `INSERT INTO ${quote(table)} (${columnList(columns)}) SELECT ${params.join(', ')} WHERE ${nulls} = ?${params.length + 1}`,
      );
      try {
        for (const row of tables[table]!) {
          if (
            !sameSet(
              Object.keys(row),
              columns.map((c) => c.name),
            )
          )
            throw invalid();
          if (table === 'customers') checkCodeIsText(row);
          const values = columns.map((c) => valueOf(c, row[c.name]));
          insert.run([...values, values.filter((value) => value === null).length]);
          if (db.sqlite.getRowsModified() === 0) throw new Error('out of memory');
        }
      } finally {
        insert.free();
      }
    }
    if (db.sqlite.exec('PRAGMA foreign_key_check').length > 0) throw invalid();
  });
  db.sqlite.run('PRAGMA foreign_keys = ON');
}

interface Column {
  readonly name: string;
  readonly type: string;
  /** Position in the primary key, 0 when not part of it. */
  readonly pk: number;
}

function columnsOf(sqlite: SqlJsDatabase, table: string): Column[] {
  const result = sqlite.exec('SELECT name, type, pk FROM pragma_table_info(?) ORDER BY cid', [
    table,
  ]);
  return result[0]!.values.map(([name, type, pk]) => ({
    name: String(name),
    type: String(type).toLowerCase(),
    pk: Number(pk),
  }));
}

/**
 * The file's value for an insert; SQLite alone would store text in an integer column. A text only
 * when the database reads it back as it is (`readsBackAsIs`), as the commands store it; a text read
 * from the database always is, so no exported file has another. The schema has integer and text
 * columns only (a test checks it): a new kind of column needs a case here.
 */
function valueOf(column: Column, value: unknown): SqlValue {
  if (value === null) return null;
  if (column.type === 'integer' && Number.isSafeInteger(value)) return value as number;
  if (column.type === 'text' && typeof value === 'string' && readsBackAsIs(value)) return value;
  throw invalid();
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && b.every((name) => a.includes(name));

const columnList = (columns: readonly Column[]) => columns.map((c) => quote(c.name)).join(', ');

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

const invalid = () => new DbError('BACKUP_INVALID');
