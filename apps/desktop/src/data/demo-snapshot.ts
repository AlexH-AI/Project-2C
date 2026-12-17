/**
 * The simulated data of one anchor day as a ready database file (DR-79): the e2e build opens it
 * instead of seeding on every page load. `e2e/serve.mjs` writes it next to the web build; the app
 * fetches it by its day's name, so a file seeded for another day is never opened.
 */
import { openDatabase, type Database } from '@p2c/db';
import { CURRENCY_CODES, formatIsoDate, type CalendarDate, type CurrencyCode } from '@p2c/domain';
import { seedDemo } from './app-data';

/** The file of a day's data: VND's keeps the name it had before the other currencies. */
export const demoSnapshotName = (day: CalendarDate, currency: CurrencyCode): string =>
  `demo-${formatIsoDate(day)}${currency === 'VND' ? '' : `-${currency}`}.sqlite`;

/** Every SQLite file starts with these bytes. */
const SQLITE_HEADER = new TextEncoder().encode('SQLite format 3\0');

const isSqlite = (bytes: Uint8Array) => SQLITE_HEADER.every((byte, i) => bytes[i] === byte);

/** The day's file next to the page; `undefined` when there is none, and the app seeds instead. */
export async function fetchDemoSnapshot(
  day: CalendarDate,
  currency: CurrencyCode,
  fetchFile: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<Uint8Array | undefined> {
  try {
    const response = await fetchFile(demoSnapshotName(day, currency));
    if (!response.ok) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    // A server with a page fallback answers a missing file with the page itself.
    return isSqlite(bytes) ? bytes : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The database file a new database of `day` and `currency` starts from in e2e, in web mode and on
 * the exe's stand-in (T-481): the same seed as the app's.
 */
export async function buildDemoSnapshot(
  day: CalendarDate,
  currency: CurrencyCode,
  seed: (db: Database, anchorDate: CalendarDate, currency: CurrencyCode) => void = seedDemo,
): Promise<Uint8Array> {
  const db = await openDatabase();
  try {
    seed(db, day, currency);
    return db.export();
  } finally {
    db.sqlite.close();
  }
}

const isCurrencyCode = (code: string | null): code is CurrencyCode =>
  (CURRENCY_CODES as readonly (string | null)[]).includes(code);

/**
 * The currency web mode opens its simulated data in (ADR-0018 §7): `?demo=USD` before the `#` of
 * the address, one of the seven codes as written, for e2e and `pnpm dev:web`. Not given, an
 * unknown code and the exe (`inExe`), which opens its file or its first-start data: none, and the
 * app opens VND data.
 */
export function demoCurrencyOf(search: string, inExe: boolean): CurrencyCode | undefined {
  if (inExe) return undefined;
  const code = new URLSearchParams(search).get('demo');
  return isCurrencyCode(code) ? code : undefined;
}

/**
 * Whether web mode starts at the setup (ADR-0018 §7): `?setup` before the `#` of the address, for
 * the e2e of its screens (`gotoSetup`). Never in the exe (`inExe`), whose setup follows its file;
 * `main.tsx` passes the exe only when no day is pinned, so the exe's stand-in of an e2e build reads
 * it too.
 */
export const setupAskedOf = (search: string, inExe: boolean): boolean =>
  !inExe && new URLSearchParams(search).has('setup');
