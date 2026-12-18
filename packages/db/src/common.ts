/**
 * Helpers shared by the commands: names, soft-delete stamps, stored dates and money, and the reads
 * and writes of a row by its id or its customer's `seq`.
 */
import {
  compareDates,
  formatDate,
  formatIsoDate,
  fromLocalDate,
  isRm,
  isStorableText,
  maxFee,
  normalizeNote,
  normalizeText,
  type CalendarDate,
  type CurrencyCode,
  type Money,
} from '@p2c/domain';
import { eq, getTableColumns, max, sql } from 'drizzle-orm';
import type { SQLiteTable, SQLiteUpdateSetSource } from 'drizzle-orm/sqlite-core';
import type { BindParams, SqlValue } from 'sql.js';
import type { Database } from './database';
import { DbError, type DbErrorCode } from './errors';
import {
  aiAnalyses,
  appointments,
  customers,
  kycFacts,
  kycNotes,
  people,
  policies,
  stageTransitions,
  teams,
} from './schema';

/**
 * One line of typed text as stored, `normalizeText` of domain: a name is compared as stored, so
 * what the screens show the same is the same name (DR-49, DR6-49). Text the database could not
 * store as it is — a NUL, a lone surrogate half — is `INVALID_TEXT`.
 */
export function cleanText(text: string): string {
  return normalizeText(storable(text));
}

/** A KYC note as stored: as `cleanText`, line by line, the line breaks kept (`normalizeNote`). */
export function cleanNote(text: string): string {
  return normalizeNote(storable(text));
}

/** `text` when the database can store it as it is; else `INVALID_TEXT`, as in `cleanText`. */
export function storable(text: string): string {
  if (!isStorableText(text)) throw new DbError('INVALID_TEXT');
  return text;
}

/**
 * `value` when `list` holds it; else `INVALID_CHOICE`, not the raw CHECK error of the table
 * (DR6-51).
 */
export function requireChoice<T extends string>(list: readonly T[], value: T): T {
  if (!list.includes(value)) throw new DbError('INVALID_CHOICE');
  return value;
}

export function requireName(name: string): string {
  const clean = cleanText(name);
  if (clean === '') throw new DbError('NAME_REQUIRED');
  return clean;
}

/**
 * Optional text of an appointment as typed, trimmed (`trim` of JavaScript, which keeps U+0085), or
 * null when it shows nothing, as `normalizeText` reads a name (DR6-72; Owner 23/10/2026, T-291). A
 * NUL or a lone surrogate half, which the database could not store as it is, is `INVALID_TEXT` as
 * in `cleanText` (R2-13).
 */
export function optionalText(text: string | null | undefined): string | null {
  const trimmed = storable(text ?? '').trim();
  return normalizeText(trimmed) === '' ? null : trimmed;
}

/**
 * Values as a list of SQL text, for `IN (…)`: each quoted, a quote in it doubled. The CHECKs of
 * `schema.ts` keep their own `list`: `schema.ts` cannot import this file, which imports it.
 */
export function sqlTexts(values: readonly string[]): string {
  return values.map((value) => `'${value.replaceAll("'", "''")}'`).join(', ');
}

/**
 * Whether the database reads `text` back as it stores it: the one rule of a label (`isLabel`) and
 * of a text the backup import loads, in any column (DR6-137). Not a NUL, at which the text reads
 * back cut, past the CHECKs on its length (DR-49, DR5-14); not a lone surrogate half, which reads
 * back as U+FFFD, text the value checks could not tell from typed text (DR6-49; `isStorableText`);
 * not a U+FEFF to start it, which sql.js drops on reading while SQLite keeps it for its unique
 * indexes and comparisons (DR6-107).
 */
export function readsBackAsIs(text: string): boolean {
  return isStorableText(text) && !text.startsWith('\u{FEFF}');
}

/**
 * A label such as a model name or prompt version: text with something to see (`normalizeText`, as
 * the rest of the app's checks read blank, not `trim`, which keeps U+200B or U+3164: DR6-159), that
 * the database reads back as it is (`readsBackAsIs`).
 */
export function isLabel(text: unknown): text is string {
  return typeof text === 'string' && normalizeText(text) !== '' && readsBackAsIs(text);
}

/** One instant for both columns, so a deleted row is never updated after its deletion. */
export function stampDeleted(db: Database): { deletedAt: string; updatedAt: string } {
  const at = db.now().toISOString();
  return { deletedAt: at, updatedAt: at };
}

/** A day as stored, `formatIsoDate` of `domain`; a day that does not exist is `INVALID_DATE`. */
export function storedDate(date: CalendarDate): string {
  try {
    return formatIsoDate(date);
  } catch {
    throw new DbError('INVALID_DATE');
  }
}

/**
 * The local calendar day of the database clock as the machine gives it, read once: not the steady
 * instants of `db.now()`, which stay ahead of a machine clock set back (T-398).
 */
export function today(db: Database): CalendarDate {
  return fromLocalDate(db.clockNow());
}

/**
 * `storedDate` of the day something already happened: today or before. `field` names the day in
 * the error when the record has more than one (a policy's submission or issue).
 */
export function storedPastDate(db: Database, date: CalendarDate, field?: string): string {
  const iso = storedDate(date);
  if (compareDates(date, today(db)) > 0) {
    throw new DbError('DATE_IN_FUTURE', { date: formatDate(date), ...(field && { field }) });
  }
  return iso;
}

/**
 * The `seq` after `last` (spec §2), refused past the safe integers: one past them could not be told
 * from the next, and the import refuses it (DR-34).
 */
export function nextSeq(last: number | null | undefined): number {
  const next = (last ?? 0) + 1;
  if (!Number.isSafeInteger(next)) throw new DbError('SEQ_LIMIT');
  return next;
}

/**
 * Whether a value is a fee (FYP, case size) in `currency`: a whole number of its smallest unit,
 * above 0, at most `maxFee` of it (DR-23, ADR-0018 §3).
 */
export function isFee(value: unknown, currency: CurrencyCode): value is Money {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= maxFee(currency)
  );
}

/**
 * A fee in the currency of the data, as `isFee` reads it; past the cap is its own error, so the UI
 * can name the cap.
 */
export function requireAmount(amount: Money, currency: CurrencyCode): Money {
  if (isFee(amount, currency)) return amount;
  throw new DbError(
    Number.isSafeInteger(amount) && amount > 0 ? 'AMOUNT_TOO_LARGE' : 'INVALID_AMOUNT',
  );
}

/**
 * The id of a live person with the RM role — the only role that owns records (G2 G). The error
 * names a deleted RM, with their id, or the person and the role they hold now (spec Phase 6 TR-1).
 */
export function requireRm(db: Database, id: string): string {
  const row = db.orm
    .select({ name: people.name, role: people.role, deletedAt: people.deletedAt })
    .from(people)
    .where(eq(people.id, id))
    .get();
  if (!row) throw new DbError('PERSON_NOT_FOUND');
  if (row.deletedAt) throw new DbError('PERSON_NOT_FOUND', { name: row.name, as: 'rm', id });
  if (!isRm(row)) throw new DbError('RM_REQUIRED', { name: row.name, role: row.role });
  return id;
}

/**
 * The rows of a SELECT as sql.js returns them, one array of column values each. For the big reads
 * the screens share (T-151): drizzle maps every row into a nested object first, a third of the time.
 */
export function selectRows(db: Database, query: string, params: BindParams = []): SqlValue[][] {
  return db.sqlite.exec(query, params)[0]?.values ?? [];
}

const queries = new WeakMap<Database, Map<(db: Database) => unknown, unknown>>();

/**
 * The query `build` makes, built once per database. Drizzle builds the SQL text again on every
 * call, which costs more than running it; a prepared query keeps the text and takes its values as
 * placeholders, and sql.js statements stay in the cache of `database.ts`.
 */
export function prepared<T>(db: Database, build: (db: Database) => T): T {
  let built = queries.get(db);
  if (!built) queries.set(db, (built = new Map()));
  if (!built.has(build)) built.set(build, build(db));
  return built.get(build) as T;
}

/** A prepared insert of one whole row of `table`: run it with the row, every column set. */
export function rowInsert<T extends SQLiteTable>(table: T) {
  const values = Object.fromEntries(
    Object.keys(getTableColumns(table)).map((column) => [column, sql.placeholder(column)]),
  );
  return (db: Database) =>
    db.orm
      .insert(table)
      .values(values as unknown as T['$inferInsert'])
      .prepare();
}

/** `make(table)`, made once per table: `prepared` knows a query by the function that builds it. */
function perTable<T extends SQLiteTable, V>(make: (table: T) => V): (table: T) => V {
  const made = new WeakMap<T, V>();
  return (table) => {
    if (!made.has(table)) made.set(table, make(table));
    return made.get(table)!;
  };
}

/**
 * The tables of the records a command changes in place (`updated_at`) and deletes softly
 * (`deleted_at`), by `id`: the kinds of Thùng rác.
 */
type SoftDeletable =
  typeof teams | typeof people | typeof customers | typeof appointments | typeof policies;
type Row<T extends SoftDeletable> = T['$inferSelect'];

const rowById = perTable(
  (table: SoftDeletable) => (db: Database) =>
    db.orm
      .select()
      .from(table)
      .where(eq(table.id, sql.placeholder('id')))
      .prepare(),
);

/** The row `id` of `table`, deleted or not. */
export function findRow<T extends SoftDeletable>(
  db: Database,
  table: T,
  id: string,
): Row<T> | undefined {
  return prepared(db, rowById(table)).get({ id }) as Row<T> | undefined;
}

/** The row `id` of `table`, deleted or not, else `code`: what a `restore…` command restores. */
export function requireRow<T extends SoftDeletable>(
  db: Database,
  table: T,
  id: string,
  code: DbErrorCode,
): Row<T> {
  const row = findRow(db, table, id);
  if (!row) throw new DbError(code);
  return row;
}

/**
 * The row `id` of `table` when it exists and is not deleted, else `code`; `params` are those of a
 * deleted row, when its error names it (spec Phase 6 TR-1).
 */
export function liveRow<T extends SoftDeletable>(
  db: Database,
  table: T,
  id: string,
  code: DbErrorCode,
  params?: (row: Row<T>) => DbError['params'],
): Row<T> {
  const row = requireRow(db, table, id, code);
  if (row.deletedAt) throw new DbError(code, params?.(row));
  return row;
}

/** Writes `changes` to the row `id` of `table` with a new `updatedAt`, and returns what it wrote. */
export function updateRow<T extends SoftDeletable>(
  db: Database,
  table: T,
  id: string,
  changes: Partial<Row<T>>,
): Partial<Row<T>> {
  const stamped = { updatedAt: db.now().toISOString(), ...changes };
  db.orm
    .update(table)
    .set(stamped as SQLiteUpdateSetSource<T>)
    .where(eq(table.id, id))
    .run();
  return stamped;
}

/** The customer row, when it exists and is not deleted; the error names a deleted one. */
export function liveCustomer(db: Database, id: string): typeof customers.$inferSelect {
  return liveRow(db, customers, id, 'CUSTOMER_NOT_FOUND', ({ name }) => ({ name }));
}

/** The tables numbering each customer's rows by `seq`, in recording order (spec §2). */
type Sequenced = typeof stageTransitions | typeof kycNotes | typeof kycFacts | typeof aiAnalyses;

const lastSeqOf = perTable(
  (table: Sequenced) => (db: Database) =>
    db.orm
      .select({ seq: max(table.seq) })
      .from(table)
      .where(eq(table.customerId, sql.placeholder('customerId')))
      .prepare(),
);

/**
 * The customer's highest `seq` in `table`, null when it has none. A withdrawn transition keeps its
 * own, so no two rows of the customer share a `seq`; the purge deletes one for good when it purges
 * its appointment, and the `seq` may be given again (TR-11).
 */
export function lastSeq(db: Database, table: Sequenced, customerId: string): number | null {
  return prepared(db, lastSeqOf(table)).get({ customerId })?.seq ?? null;
}
