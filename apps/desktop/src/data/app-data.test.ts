import { readdirSync, readFileSync } from 'node:fs';
import {
  createCustomer,
  createPerson,
  createTeam,
  DbError,
  exportBackup,
  getCurrency,
  getSetting,
  importBackup,
  LATEST_SCHEMA_VERSION,
  listTeams,
  listTrash,
  MAX_BACKUP_BYTES,
  openDatabase,
  putSetting,
  scheduleAppointment,
  setCurrency,
  softDeleteCustomer,
  softDeleteTeam,
  type Database,
} from '@p2c/db';
import {
  byName,
  calendarDate,
  formatDate,
  fromLocalDate,
  type CalendarDate,
  type CurrencyCode,
} from '@p2c/domain';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { errorMessage, t } from '../i18n';
import { appLanguage, dataCurrency, setDataCurrency } from '../i18n/language';
import {
  isDamagedDataError,
  isStartupBackupError,
  isUnsavedChangesError,
  openAppData,
  startAppData,
  type AppData,
  type BackupPreview,
  type ExportedBackup,
  type OpenAppDataOptions,
  type StartOver,
  type StoragePort,
} from './app-data';

// `openDatabase` as it is, which a test may make refuse to open (an open of the exe's data, which
// alone saves through `persist`): out of WASM memory, say, which no small file reaches.
vi.mock('@p2c/db', async (actual) => {
  const db = await actual<typeof import('@p2c/db')>();
  return { ...db, openDatabase: vi.fn(db.openDatabase) };
});

const TODAY = calendarDate(2026, 9, 27);

/** For a test that runs the app's own seed, of the whole simulated data. */
const SLOW = 30_000;

/**
 * Stand-in for the simulated data: one team named after the anchor day, in the currency given,
 * which it writes as the app's seed does.
 */
function fakeSeed(db: Database, anchorDate: CalendarDate, currency: CurrencyCode = 'VND') {
  createTeam(db, { name: `Seed ${formatDate(anchorDate)}` });
  setCurrency(db, currency);
}

/** In-memory stand-in for the exe's database file. */
function memoryStorage(initial?: Uint8Array) {
  const saves: Uint8Array[] = [];
  const events: string[] = [];
  let failNextSave = false;
  const storage: StoragePort = {
    load: () => Promise.resolve(initial),
    save: (bytes) => {
      events.push('save');
      if (failNextSave) {
        failNextSave = false;
        return Promise.reject(new Error('disk full'));
      }
      saves.push(bytes);
      return Promise.resolve();
    },
    backup: () => {
      events.push('backup');
      return Promise.resolve('project2c-20260927-101500.db');
    },
    writeExport: (name, bytes) => {
      events.push('export');
      exports.push({ name, text: new TextDecoder().decode(bytes) });
      return Promise.resolve(`C:\\P2C\\Project2C-data\\exports\\${name}`);
    },
    latestBackup: () => Promise.resolve('project2c-s00000001-20260927-101500.db'),
    openFolder: (kind) => {
      events.push(`open ${kind}`);
      return Promise.resolve();
    },
    dataFolder: () => Promise.resolve('C:\\Users\\An\\AppData\\Local\\com.heritas.lcrm'),
  };
  const exports: { name: string; text: string }[] = [];
  return { storage, saves, events, exports, failSave: () => (failNextSave = true) };
}

const teamNames = (db: Database) =>
  listTeams(db)
    .map((team) => team.name)
    .sort(byName);

/** A saved database file of `currency` with the stand-in data (ADR-0018 §2). */
async function fileIn(currency: 'USD' | 'VND'): Promise<Uint8Array> {
  const db = await openDatabase();
  fakeSeed(db, TODAY);
  setCurrency(db, currency);
  return db.export();
}

const OUT_OF_MEMORY = new Error('out of memory');

function outOfMemory(): never {
  throw OUT_OF_MEMORY;
}

/**
 * No array the size of a database file fits in memory from here on, until `unstubAllGlobals`. As in
 * the test of `openDatabase` (packages/db), whose code no app test may import.
 */
function noRoomForAFile() {
  onTestFinished(() => void vi.unstubAllGlobals());
  const construct = (type: typeof Uint8Array, args: [number]) =>
    args[0] > 50_000 ? outOfMemory() : (Reflect.construct(type, args) as Uint8Array);
  vi.stubGlobal('Uint8Array', new Proxy(Uint8Array, { construct }));
}

/** Where a database just opened runs out of memory: from its first query on. */
const atItsQueries = (db: Database) => {
  vi.spyOn(db.sqlite, 'prepare').mockImplementation(outOfMemory);
};

/** Before its file is copied: the database is still open. */
const beforeTheCopy = (db: Database) => {
  vi.spyOn(db, 'export').mockImplementation(outOfMemory);
};

/**
 * At the copy of its file, as sql.js really fails there: it closes the database to copy the file,
 * and opens it again only after.
 */
const atTheCopy = (db: Database) => {
  const exported = db.sqlite.export.bind(db.sqlite);
  vi.spyOn(db.sqlite, 'export').mockImplementationOnce(() => {
    noRoomForAFile();
    return exported();
  });
};

/**
 * Runs `call` with the database the app opens its data on out of memory where `breaks` says:
 * `call` must be refused with that error. Returns that database.
 */
async function refusedOutOfMemory(
  call: () => Promise<unknown>,
  breaks: (db: Database) => void = atItsQueries,
): Promise<Database> {
  const { openDatabase: open } = await vi.importActual<typeof import('@p2c/db')>('@p2c/db');
  const opened: Database[] = [];
  vi.mocked(openDatabase).mockImplementation(async (options) => {
    const db = await open(options);
    if (!options?.persist) return db;
    opened.push(db);
    breaks(db);
    return db;
  });
  try {
    await expect(call()).rejects.toBe(OUT_OF_MEMORY);
  } finally {
    vi.mocked(openDatabase).mockImplementation(open);
    vi.unstubAllGlobals();
  }
  expect(opened).toHaveLength(1);
  return opened[0]!;
}

/** A promise the test settles. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Holds the storage's backups until the test settles them; `started` resolves once a replace asks
 * for one.
 */
function holdBackup(storage: StoragePort) {
  const backup = storage.backup;
  const gate = deferred<void>();
  const started = deferred<void>();
  storage.backup = async () => {
    started.resolve();
    await gate.promise;
    return backup();
  };
  return { started: started.promise, release: () => gate.resolve() };
}

/** Holds the storage's saves until the test releases them, as a slow disk would. */
function holdSaves(storage: StoragePort) {
  const save = storage.save;
  const gate = deferred<void>();
  storage.save = async (bytes) => {
    await gate.promise;
    return save(bytes);
  };
  return { release: () => gate.resolve() };
}

/**
 * The schema version of a saved file, read without migrating it: with no migration known, a file
 * of any version above 0 is refused as too new, and the refusal names its version.
 */
async function storedVersion(bytes: Uint8Array): Promise<number | string | undefined> {
  try {
    return (await openDatabase({ bytes, migrations: [] })).schemaVersion();
  } catch (error) {
    if (error instanceof DbError && error.code === 'SCHEMA_TOO_NEW') return error.params?.version;
    throw error;
  }
}

/** What `fn` threw; `undefined` when it did not. */
function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** An error with exactly this message. */
const withMessage = (message: string) => (error: unknown) =>
  error instanceof Error && error.message === message;

/**
 * The file of `db` with one byte off in `key` on the root page of `index`: every page stays whole,
 * only the index no longer matches its table. As in the test of `integrityCheck` (packages/db),
 * whose code no app test may import (review of PR 674).
 */
function withIndexKeyOff(db: Database, index: string, key: string): Uint8Array {
  const [[root]] = db.sqlite.exec('SELECT rootpage FROM sqlite_master WHERE name = ?', [index])[0]!
    .values as [[number]];
  const bytes = db.export();
  const pageSize = (bytes[16]! << 8) | bytes[17]!;
  const page = bytes.subarray((root - 1) * pageSize, root * pageSize);
  const encoded = new TextEncoder().encode(key);
  const at = page.findIndex((_, i) => encoded.every((byte, j) => page[i + j] === byte));
  // A seed or schema that moves the key off the root page would flip a byte of its header instead.
  expect(at).toBeGreaterThan(-1);
  page[at + encoded.length - 1]! ^= 1;
  return bytes;
}

/**
 * A new database of schema `version`, as an older app made it: migrated by the files of `@p2c/db`,
 * read from its folder (the package exports no migration list). Their order is their number.
 */
function openAtVersion(version: number): Promise<Database> {
  const folder = new URL('../../../../packages/db/migrations/', import.meta.url);
  const files = readdirSync(folder).filter((file) => file.endsWith('.sql'));
  const migrations = files
    .sort()
    .slice(0, version)
    .map((file, index) => ({
      id: index + 1,
      tag: file.slice(0, -'.sql'.length),
      sql: readFileSync(new URL(file, folder), 'utf8'),
    }));
  return openDatabase({ migrations });
}

describe('openAppData', () => {
  // ADR-0018 §2: the app reads the currency of the data it opens; the simulated data is VND.
  it('opens the currency of the data: of the saved file, else VND', async () => {
    const { storage } = memoryStorage(await fileIn('USD'));
    expect((await openAppData({ storage, today: () => TODAY, seed: fakeSeed })).currency).toBe(
      'USD',
    );
    expect((await openAppData({ today: () => TODAY, seed: fakeSeed })).currency).toBe('VND');
  });

  it('without storage (web mode) opens a migrated database with the simulated data', async () => {
    const seed = vi.fn(fakeSeed);
    const app = await openAppData({ today: () => TODAY, seed });

    expect(app.db().schemaVersion()).toBeGreaterThan(0);
    expect(app.hasFile).toBe(false);
    expect(seed).toHaveBeenCalledTimes(1);
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
    createTeam(app.db(), { name: 'Sao Mai' });
    await app.saves.idle();
    expect(app.saves.failed()).toBe(false);
  });

  it("opens a ready snapshot of the app's day instead of seeding, and seeds again on reload (DR-79)", async () => {
    const ready = await openDatabase();
    createTeam(ready, { name: 'Snapshot' });
    const bytes = ready.export();
    const snapshot = vi.fn((day: CalendarDate) =>
      Promise.resolve(formatDate(day) === '27/09/2026' ? bytes : undefined),
    );
    const seed = vi.fn(fakeSeed);

    const app = await openAppData({ today: () => TODAY, seed, snapshot });
    expect(snapshot).toHaveBeenCalledWith(TODAY, 'VND');
    expect(seed).not.toHaveBeenCalled();
    expect(teamNames(app.db())).toEqual(['Snapshot']);

    await app.reloadDemoData();
    expect(seed).toHaveBeenCalledTimes(1);
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
  });

  it('seeds when there is no snapshot for the day', async () => {
    const seed = vi.fn(fakeSeed);
    const app = await openAppData({
      today: () => TODAY,
      seed,
      snapshot: () => Promise.resolve(undefined),
    });
    expect(seed).toHaveBeenCalledTimes(1);
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
  });

  // ADR-0018 §7: web mode opens the simulated data of another currency on request (`?demo=`).
  it('opens a new database in the currency asked for: its snapshot, else seeded in it', async () => {
    const seed = vi.fn(fakeSeed);
    const snapshot = vi.fn(() => Promise.resolve(undefined));

    const app = await openAppData({ today: () => TODAY, seed, snapshot, demoCurrency: 'USD' });

    expect(snapshot).toHaveBeenCalledWith(TODAY, 'USD');
    expect(seed).toHaveBeenCalledWith(expect.anything(), TODAY, 'USD');
    expect(app.currency).toBe('USD');
    expect(getCurrency(app.db())).toBe('USD');
  });

  it('seeds in VND when no currency is asked for', async () => {
    const seed = vi.fn(fakeSeed);
    const app = await openAppData({ today: () => TODAY, seed });
    expect(seed).toHaveBeenCalledWith(expect.anything(), TODAY, 'VND');
    expect(app.currency).toBe('VND');
  });

  it('opens a saved file in its own currency, whatever new data would take', async () => {
    const { storage } = memoryStorage(await fileIn('VND'));
    const seed = vi.fn(fakeSeed);
    const app = await openAppData({ storage, today: () => TODAY, seed, demoCurrency: 'EUR' });
    expect(seed).not.toHaveBeenCalled();
    expect(app.currency).toBe('VND');
  });

  it("dates the database's writes and checks on the app's day, also after new data", async () => {
    let today = TODAY;
    const app = await openAppData({ today: () => today, seed: fakeSeed });
    expect(fromLocalDate(app.db().now())).toEqual(TODAY);

    today = calendarDate(2026, 10, 1);
    await app.reloadDemoData();
    expect(fromLocalDate(app.db().now())).toEqual(today);
  });

  it("keeps the clock's time of day on the pinned day, and the clock itself when nothing is pinned", async () => {
    const at = new Date(2026, 11, 31, 23, 59, 59);
    const pinned = await openAppData({ today: () => TODAY, clock: () => at, seed: fakeSeed });
    expect(pinned.db().now()).toEqual(new Date(2026, 8, 27, 23, 59, 59));
    expect(at).toEqual(new Date(2026, 11, 31, 23, 59, 59));

    const real = await openAppData({ clock: () => at, seed: fakeSeed });
    expect(real.db().now()).toEqual(at);
  });

  it('moves a pinned day on with the clock, so an app left open crosses midnight (T-126)', async () => {
    let at = new Date(2026, 9, 31, 23, 59);
    const app = await openAppData({ today: () => TODAY, clock: () => at, seed: fakeSeed });
    expect(app.today()).toEqual(TODAY);

    at = new Date(2026, 10, 1, 0, 1);
    expect(app.today()).toEqual(calendarDate(2026, 9, 28));
    expect(fromLocalDate(app.db().now())).toEqual(calendarDate(2026, 9, 28));
  });

  it('with no file yet loads the simulated data and saves it', async () => {
    const { storage, saves } = memoryStorage();

    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();

    expect(app.hasFile).toBe(true);
    expect(saves).toHaveLength(1);
    const reopened = await openDatabase({ bytes: saves[0] });
    expect(reopened.schemaVersion()).toBe(app.db().schemaVersion());
    expect(teamNames(reopened)).toEqual(['Seed 27/09/2026']);
  });

  it('opens the stored file without seeding and saves every later transaction', async () => {
    const original = await openDatabase();
    createTeam(original, { name: 'Sao Mai' });
    const { storage, saves } = memoryStorage(original.export());
    const seed = vi.fn(fakeSeed);

    const app = await openAppData({ storage, seed });
    expect(seed).not.toHaveBeenCalled();
    expect(teamNames(app.db())).toEqual(['Sao Mai']);

    createTeam(app.db(), { name: 'Bình Minh' });
    await app.saves.idle();
    const onDisk = await openDatabase({ bytes: saves.at(-1) });
    expect(teamNames(onDisk)).toEqual(['Bình Minh', 'Sao Mai']);
  });

  it('backs the stored file up once it opened it, before saving anything (DR-51)', async () => {
    // A file from before the latest migration: opening it migrates, and that saves at once.
    const older = await openDatabase({ migrations: [] });
    const { storage, saves, events } = memoryStorage(older.export());

    const app = await openAppData({ storage });
    await app.saves.idle();

    expect(events).toEqual(['backup', 'save']);
    expect((await openDatabase({ bytes: saves[0] })).schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
  });

  it('does not start, and saves nothing, when the startup backup fails', async () => {
    const older = await openDatabase({ migrations: [] });
    const { storage, events } = memoryStorage(older.export());
    storage.backup = () => Promise.reject(new Error('disk full'));

    const error = await openAppData({ storage }).catch((e: unknown) => e);
    expect(isStartupBackupError(error)).toBe(true);
    expect((error as Error).cause).toEqual(new Error('disk full'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
  });

  it('refuses a file damaged inside that still opens: no backup, nothing saved (DR6-06)', async () => {
    // A real file with data, one page near its end (rows of `teams`) overwritten.
    const original = await openDatabase();
    for (let n = 0; n < 100; n++) createTeam(original, { name: `Team ${n} ${'x'.repeat(100)}` });
    const damaged = original.export();
    const pageSize = (damaged[16]! << 8) | damaged[17]!;
    const page = damaged.length / pageSize - 2;
    damaged.fill(0xff, page * pageSize, (page + 1) * pageSize);
    const { storage, events } = memoryStorage(damaged);

    const error = await openAppData({ storage }).catch((e: unknown) => e);

    expect(isDamagedDataError(error)).toBe(true);
    expect((error as Error).cause).toEqual(expect.any(String));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
  });

  it('refuses a file whose index lost step with its table, with every page whole (DR6-73)', async () => {
    // One byte off in the key of the team's name index: lookups by name would miss the team.
    const original = await openDatabase();
    createTeam(original, { name: 'Sao Mai' });
    const damaged = withIndexKeyOff(original, 'teams_active_name', 'Sao Mai');
    const { storage, events } = memoryStorage(damaged);

    const error = await openAppData({ storage }).catch((e: unknown) => e);

    expect(isDamagedDataError(error)).toBe(true);
    expect((error as Error).cause).toEqual(expect.stringContaining('teams_active_name'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
  });

  it('checks the stored file before migrating it: damage a migration would hide is refused, never backed up (DR-51)', async () => {
    // Migration 11 rebuilds `people`: its index, one key a byte off, goes with the old table, so
    // the migrated database checks whole while the file on disk stays damaged.
    const older = await openAtVersion(10);
    older.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('re-an', 'An', 'RE', 't', 'x', 'x');
    `);
    const damaged = withIndexKeyOff(older, 'sqlite_autoindex_people_1', 're-an');
    expect((await openDatabase({ bytes: damaged })).integrityCheck()).toEqual([]);
    const { storage, events } = memoryStorage(damaged);

    const error = await openAppData({ storage }).catch((e: unknown) => e);

    expect(isDamagedDataError(error)).toBe(true);
    expect((error as Error).cause).toEqual(expect.stringContaining('sqlite_autoindex_people_1'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
  });

  it('backs a stored file up before reading its currency, one without it included (T-661)', async () => {
    const stored = await openDatabase();
    stored.sqlite.run("DELETE FROM settings WHERE key = 'currency'");
    const { storage, events } = memoryStorage(stored.export());

    await expect(openAppData({ storage, today: () => TODAY })).rejects.toThrow(
      'Not a currency of the data',
    );
    expect(events).toEqual(['backup']);
  });

  it('leaves a stored file of an older schema as it was when its currency cannot be read (T-668)', async () => {
    const older = await openAtVersion(LATEST_SCHEMA_VERSION - 1);
    older.sqlite.run("DELETE FROM settings WHERE key = 'currency'");
    const { storage, events } = memoryStorage(older.export());

    await expect(openAppData({ storage, today: () => TODAY })).rejects.toThrow(
      'Not a currency of the data',
    );
    // The save of the migration, had it been let go, would run by then.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual(['backup']);
  });

  it('does not start, nor write, when the file of a migration cannot be exported (T-670)', async () => {
    const older = await openAtVersion(LATEST_SCHEMA_VERSION - 1);
    const { storage, events } = memoryStorage(older.export());
    const { openDatabase: open } = await vi.importActual<typeof import('@p2c/db')>('@p2c/db');
    vi.mocked(openDatabase).mockImplementationOnce((options) =>
      open({ ...options, check: atTheCopy }),
    );

    await expect(openAppData({ storage, today: () => TODAY })).rejects.toBe(OUT_OF_MEMORY);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
  });

  it('never backs up a file it cannot open, so a damaged file is never the newest backup', async () => {
    const header = new TextEncoder().encode('SQLite format 3\0');
    const damaged = new Uint8Array(4096);
    damaged.set(header);
    const { storage, events } = memoryStorage(damaged);

    await expect(openAppData({ storage })).rejects.toThrow();
    expect(events).toEqual([]);
  });

  it('backs up nothing on a first start: there is no file yet', async () => {
    const { storage, events } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    expect(events).toEqual(['save']);
  });

  // Owner 16/12/2026, (a) of T-603: `openAppData` (web mode, the exe's stand-in of an e2e build;
  // the exe's first start waits for the setup, `startAppData`) opens a new database at once, its
  // first save queued: one that fails shows the save warning, never the error page.
  it('still opens a new database when its first save fails, the failure kept for the save warning', async () => {
    const { storage, saves, failSave } = memoryStorage();
    failSave();

    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();

    expect(app.saves.status()).toMatchObject({ failed: true, error: new Error('disk full') });
    expect(saves).toEqual([]);
    await app.saves.flush();
    expect(teamNames(await openDatabase({ bytes: saves[0] }))).toEqual(['Seed 27/09/2026']);
  });

  it('refuses a file made by a newer app: no seeding, no migrating, nothing saved', async () => {
    const newer = await openDatabase();
    newer.sqlite.run("INSERT INTO schema_migrations (id, applied_at) VALUES (99, 'x')");
    const { storage, events } = memoryStorage(newer.export());
    const seed = vi.fn(fakeSeed);

    const error = await openAppData({ storage, seed }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DbError);
    expect(error).toMatchObject({ code: 'SCHEMA_TOO_NEW', params: { version: 99 } });
    expect(seed).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it('run() returns what the command returns and tells subscribers the data changed', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const listener = vi.fn();
    app.subscribe(listener);
    const before = app.revision();

    const team = app.run((db) => createTeam(db, { name: 'Sao Mai' }));

    expect(team.name).toBe('Sao Mai');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(app.revision()).toBeGreaterThan(before);
  });

  it('run() of a rejected command rethrows and tells no one: nothing changed', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const listener = vi.fn();
    app.subscribe(listener);
    const before = app.revision();

    expect(() => app.run((db) => createTeam(db, { name: 'Seed 27/09/2026' }))).toThrow(
      'TEAM_NAME_TAKEN',
    );
    expect(listener).not.toHaveBeenCalled();
    expect(app.revision()).toBe(before);
  });

  it('run() of a command still returns when a subscriber throws: written, reported, the others told (DR6-140)', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const bug = new Error('listener bug');
    app.subscribe(() => {
      throw bug;
    });
    const other = vi.fn();
    app.subscribe(other);

    const team = app.run((db) => createTeam(db, { name: 'Sao Mai' }));

    expect(team.name).toBe('Sao Mai');
    expect(teamNames(app.db())).toEqual(['Sao Mai', 'Seed 27/09/2026']);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(bug);
    expect(other).toHaveBeenCalledTimes(1);
    report.mockRestore();
  });

  it('measures the seeding time for the browser check of #64', async () => {
    await openAppData({ today: () => TODAY, seed: fakeSeed });
    expect(performance.getEntriesByName('p2c:demo-seed', 'measure').length).toBeGreaterThan(0);
  });

  it('keeps at most 50 measures of the file saves, their count changing with each (review of PR 572)', async () => {
    const { storage } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const measures = () => performance.getEntriesByName('p2c:db-save', 'measure').length;
    await app.saves.idle();

    for (let n = 0; n < 120; n++) {
      const before = measures();
      app.run((db) => createTeam(db, { name: `Team ${n}` }));
      await app.saves.idle();
      // The perf probe (e2e/perf) waits for the count to change, then reads the last one.
      expect(measures()).not.toBe(before);
      expect(measures()).toBeLessThanOrEqual(50);
    }
  });
});

describe('tables', () => {
  /** Every SQL text the database runs from now on. */
  function watchQueries(db: Database): string[] {
    const queries: string[] = [];
    const exec = db.sqlite.exec.bind(db.sqlite);
    const prepare = db.sqlite.prepare.bind(db.sqlite);
    vi.spyOn(db.sqlite, 'exec').mockImplementation((sql, params) => {
      queries.push(sql);
      return exec(sql, params);
    });
    vi.spyOn(db.sqlite, 'prepare').mockImplementation((sql, params) => {
      queries.push(sql);
      return prepare(sql, params);
    });
    return queries;
  }

  async function withCustomer() {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    app.run((db) => {
      const team = createTeam(db, { name: 'Sao Mai' });
      const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
      const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N4', date: TODAY });
      scheduleAppointment(db, {
        customerId: lan.id,
        rmId: rm.id,
        date: TODAY,
        triggerType: 'OTHER',
      });
    });
    return app;
  }

  it('reads each table once per revision and shares it with every screen', async () => {
    const app = await withCustomer();
    const first = app.tables();
    const { appointments, customers, people, teams, policies, transitions } = first;
    expect(appointments.map((a) => a.date)).toEqual([TODAY]);
    expect(customers.map((c) => c.name)).toEqual(['Lan']);
    expect(people.map((p) => p.name)).toEqual(['An']);
    expect(teams.map((t) => t.name)).toEqual(['Sao Mai', 'Seed 27/09/2026']);
    expect(policies).toEqual([]);
    expect(transitions.map((t) => t.to)).toEqual(['N4']);

    const queries = watchQueries(app.db());
    const again = app.tables();
    expect(again).toBe(first);
    expect(again.appointments).toBe(appointments);
    expect(again.transitions).toBe(transitions);
    expect(again.people).toBe(people);
    expect(queries).toEqual([]);
  });

  it('reads a table only when a screen asks for it', async () => {
    const app = await withCustomer();
    const queries = watchQueries(app.db());

    expect(app.tables().people.map((p) => p.name)).toEqual(['An']);
    expect(
      queries.some((sql) => /appointments|customers|policies|stage_transitions/.test(sql)),
    ).toBe(false);
  });

  it('reads again after a change, and from the new database after a reload', async () => {
    const app = await withCustomer();
    const before = app.tables();
    expect(before.teams).toHaveLength(2);

    app.run((db) => createTeam(db, { name: 'Bình Minh' }));
    const after = app.tables();
    expect(after).not.toBe(before);
    expect(after.teams.map((t) => t.name)).toEqual(['Bình Minh', 'Sao Mai', 'Seed 27/09/2026']);

    await app.reloadDemoData();
    expect(app.tables().teams.map((t) => t.name)).toEqual(['Seed 27/09/2026']);
    expect(app.tables().customers).toEqual([]);
  });

  it('keeps the tables when a command is rejected: nothing changed', async () => {
    const app = await withCustomer();
    const before = app.tables();

    expect(() => app.run((db) => createTeam(db, { name: 'Sao Mai' }))).toThrow('TEAM_NAME_TAKEN');
    expect(app.tables()).toBe(before);
  });
});

describe('reloadDemoData', () => {
  it('saves pending changes, backs the file up, then swaps in new simulated data anchored today', async () => {
    const { storage, saves, events } = memoryStorage();
    let today = TODAY;
    const app = await openAppData({ storage, today: () => today, seed: fakeSeed });
    const before = app.db();
    const listener = vi.fn();
    app.subscribe(listener);
    await app.saves.idle();
    events.length = 0;
    createTeam(before, { name: 'Sao Mai' });
    today = calendarDate(2026, 10, 1);

    const reloaded = await app.reloadDemoData();
    await app.saves.idle();

    expect(reloaded).toEqual({
      anchor: calendarDate(2026, 10, 1),
      backup: 'project2c-20260927-101500.db',
    });
    expect(events).toEqual(['save', 'backup', 'save']);
    expect(app.db()).not.toBe(before);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(teamNames(app.db())).toEqual(['Seed 01/10/2026']);
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual(['Seed 01/10/2026']);

    createTeam(app.db(), { name: 'Hừng Đông' });
    await app.saves.idle();
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toContain('Hừng Đông');
  });

  it('anchors the new data on the day it is seeded, after a backup that ran past midnight (DR-30)', async () => {
    const { storage } = memoryStorage();
    let today = TODAY;
    const backup = storage.backup;
    storage.backup = () => {
      today = calendarDate(2026, 9, 28);
      return backup();
    };
    const app = await openAppData({ storage, today: () => today, seed: fakeSeed });

    const reloaded = await app.reloadDemoData();

    expect(reloaded.anchor).toEqual(calendarDate(2026, 9, 28));
    expect(teamNames(app.db())).toEqual(['Seed 28/09/2026']);
  });

  it('never saves the replaced database again: a late write to it cannot overwrite the file', async () => {
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const before = app.db();
    // A screen still holding the old database while the others re-render on the new one.
    app.subscribe(() => createTeam(before, { name: 'Stale' }));

    await app.reloadDemoData();
    await app.saves.idle();

    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual(['Seed 27/09/2026']);
  });

  it('never counts the replaced database as unsaved: a late write to it that finds no room for its file (T-670)', async () => {
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const before = app.db();
    const late = vi.fn(() => {
      noRoomForAFile();
      createTeam(before, { name: 'Stale' });
      vi.unstubAllGlobals();
    });
    app.subscribe(late);

    await app.reloadDemoData();
    await app.saves.idle();

    expect(late).toHaveReturnedTimes(1);
    expect(app.saves.status()).toMatchObject({ failed: false, error: undefined });
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual(['Seed 27/09/2026']);
  });

  it('closes the replaced database once the screens moved to the new one', async () => {
    const { storage } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const before = app.db();
    const close = vi.spyOn(before.sqlite, 'close');
    let closedOnChange = true;
    app.subscribe(() => (closedOnChange = close.mock.calls.length > 0));

    await app.reloadDemoData();

    expect(closedOnChange).toBe(false);
    expect(close).toHaveBeenCalledTimes(1);
    createTeam(app.db(), { name: 'Hừng Đông' });
    expect(teamNames(app.db())).toContain('Hừng Đông');
  });

  it('keeps the current database open when the new data cannot be built', async () => {
    let fail = false;
    const app = await openAppData({
      today: () => TODAY,
      seed: (db, anchorDate) => {
        if (fail) throw new Error('seed failed');
        fakeSeed(db, anchorDate);
      },
    });
    const before = app.db();
    const close = vi.spyOn(before.sqlite, 'close');
    fail = true;

    await expect(app.reloadDemoData()).rejects.toThrow('seed failed');

    expect(close).not.toHaveBeenCalled();
    expect(app.db()).toBe(before);
    createTeam(before, { name: 'Sao Mai' });
    expect(teamNames(before)).toContain('Sao Mai');
  });

  it('keeps saving the current database when the new one cannot be opened', async () => {
    const { storage, saves } = memoryStorage();
    let tooNew = false;
    const app = await openAppData({
      storage,
      today: () => TODAY,
      seed: (db, anchorDate) => {
        fakeSeed(db, anchorDate);
        // Built fine but refused by `openDatabase`: made by a newer app.
        if (tooNew)
          db.sqlite.run("INSERT INTO schema_migrations (id, applied_at) VALUES (99, 'x')");
      },
    });
    await app.saves.idle();
    tooNew = true;

    await expect(app.reloadDemoData()).rejects.toMatchObject({ code: 'SCHEMA_TOO_NEW' });
    const before = saves.length;
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.flush();

    expect(app.saves.failed()).toBe(false);
    expect(saves).toHaveLength(before + 1);
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toContain('Sao Mai');
  });

  it('closes the database it seeds the simulated data in', async () => {
    const seeded: Database[] = [];
    const app = await openAppData({
      today: () => TODAY,
      seed: (db, anchorDate) => {
        seeded.push(db);
        fakeSeed(db, anchorDate);
      },
    });
    await app.reloadDemoData();

    expect(seeded).toHaveLength(2);
    for (const db of seeded) {
      expect(db).not.toBe(app.db());
      expect(() => db.sqlite.exec('SELECT 1')).toThrow();
    }
  });

  it("keeps Settings → AI: they are the machine's, not simulated data (DR5-50)", async () => {
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const chosen = {
      provider: 'OPENCODE_GO',
      opencodePlan: 'CREDIT',
      model: 'kimi-k3',
      reasoning: 'HIGH',
    } as const;
    app.ai.save(chosen);

    await app.reloadDemoData();
    await app.saves.idle();

    expect(app.ai.stored()).toEqual({ settings: chosen, problem: null });
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
    const saved = await openDatabase({ bytes: saves.at(-1) });
    expect(JSON.parse(getSetting(saved, 'ai')!)).toEqual(chosen);
  });

  // ADR-0018 §7: Nạp lại keeps the currency of the data, as it keeps Settings → AI.
  it('keeps the currency of the data, saved too', async () => {
    const { storage, saves } = memoryStorage(await fileIn('USD'));
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });

    await app.reloadDemoData();
    await app.saves.idle();

    expect(getCurrency(app.db())).toBe('USD');
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
    expect(getCurrency(await openDatabase({ bytes: saves.at(-1) }))).toBe('USD');
  });

  // ADR-0018 §7, §8: the app's own seed, given the currency of the data, seeds the set of it.
  it(
    'seeds the English set again on USD data, keeping Settings → AI',
    async () => {
      const { storage, saves } = memoryStorage(await fileIn('USD'));
      const app = await openAppData({ storage, today: () => TODAY });
      const chosen = {
        provider: 'OPENCODE_GO',
        opencodePlan: 'CREDIT',
        model: 'kimi-k3',
        reasoning: 'HIGH',
      } as const;
      app.ai.save(chosen);

      await app.reloadDemoData();
      await app.saves.idle();

      expect(getCurrency(app.db())).toBe('USD');
      expect(teamNames(app.db())).toEqual(['Horizon', 'North Star', 'Sunrise']);
      expect(app.ai.stored()).toEqual({ settings: chosen, problem: null });
      const saved = await openDatabase({ bytes: saves.at(-1) });
      expect(getCurrency(saved)).toBe('USD');
      expect(JSON.parse(getSetting(saved, 'ai')!)).toEqual(chosen);
    },
    SLOW,
  );

  it(
    'seeds the Vietnamese set again on VND data',
    async () => {
      const { storage } = memoryStorage(await fileIn('VND'));
      const app = await openAppData({ storage, today: () => TODAY });

      await app.reloadDemoData();

      expect(getCurrency(app.db())).toBe('VND');
      expect(teamNames(app.db())).toEqual(['Bình Minh', 'Hừng Đông', 'Sao Mai']);
    },
    SLOW,
  );

  it('leaves Settings → AI at the defaults when none were saved', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });

    await app.reloadDemoData();

    expect(getSetting(app.db(), 'ai')).toBeUndefined();
  });

  it('still reloads when the stored Settings → AI are broken, which read as the defaults', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    app
      .db()
      .sqlite.run(
        "INSERT INTO settings (key, value_json, updated_at) VALUES ('ai', '{broken', '2026-09-27T00:00:00.000Z')",
      );

    await app.reloadDemoData();

    expect(getSetting(app.db(), 'ai')).toBeUndefined();
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
  });

  it('in web mode swaps the data without a backup', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    createTeam(app.db(), { name: 'Sao Mai' });

    await expect(app.reloadDemoData()).resolves.toEqual({ anchor: TODAY, backup: undefined });
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
  });

  it('refuses while the last save failed: the backup would miss those changes', async () => {
    const { storage, events, failSave } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    failSave();
    events.length = 0;
    createTeam(app.db(), { name: 'Sao Mai' });
    const before = app.db();

    await expect(app.reloadDemoData()).rejects.toSatisfy(isUnsavedChangesError);
    expect(events).toEqual(['save']);
    expect(app.db()).toBe(before);
    expect(teamNames(before)).toContain('Sao Mai');
  });
});

describe('generation', () => {
  it('grows with each replace of the data that succeeds, not with a change or a failed replace', async () => {
    const { storage, failSave } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const start = app.generation();

    app.run((d) => createTeam(d, { name: 'Sao Mai' }));
    expect(app.generation()).toBe(start);

    await app.reloadDemoData();
    expect(app.generation()).toBe(start + 1);

    await app.importBackup(await app.readBackup((await app.exportBackup()).text));
    expect(app.generation()).toBe(start + 2);

    await app.saves.idle();
    failSave();
    app.run((d) => createTeam(d, { name: 'Hừng Đông' }));
    await expect(app.reloadDemoData()).rejects.toSatisfy(isUnsavedChangesError);
    expect(app.generation()).toBe(start + 2);
  });
});

describe('replacing the data (S-2)', () => {
  /** The teams before Nạp lại, and those of the simulated data it brings on 01/10. */
  const OLD = ['Sao Mai', 'Seed 27/09/2026'];
  const NEW = ['Seed 01/10/2026'];
  const onDisk = async (bytes: Uint8Array | undefined) => teamNames(await openDatabase({ bytes }));
  const writeLate = (app: AppData) =>
    thrownBy(() => app.run((db) => createTeam(db, { name: 'Late' })));

  /** The exe holding a change not yet saved, its day moved on to 01/10. */
  async function exe() {
    const disk = memoryStorage();
    let today = TODAY;
    const app = await openAppData({ storage: disk.storage, today: () => today, seed: fakeSeed });
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    today = calendarDate(2026, 10, 1);
    return { app, ...disk };
  }

  /** A read backup holding only the team `name`. */
  async function previewOf(app: AppData, name: string): Promise<BackupPreview> {
    const source = await openAppData({ seed: (db) => createTeam(db, { name }) });
    return app.readBackup((await source.exportBackup()).text);
  }

  it('refuses every write from the call of a replace until it ends, so the backup holds every change before it (S2-2)', async () => {
    const { app, storage, saves } = await exe();
    const backup = holdBackup(storage);
    const listener = vi.fn();
    app.subscribe(listener);

    const reloading = app.reloadDemoData();
    // Refused at once, before the pending change is even saved.
    const refused = writeLate(app);
    expect(refused).toBeInstanceOf(DbError);
    expect(refused).toMatchObject({ code: 'DATA_REPLACING' });
    expect(errorMessage(refused)).toBe(
      'Đang thay toàn bộ dữ liệu (Nạp lại / Nhập backup). Thay đổi này chưa được ghi — thử lại khi xong.',
    );
    await backup.started;
    const backedUp = saves.length;
    expect(await onDisk(saves.at(-1))).toEqual(OLD);
    expect(writeLate(app)).toMatchObject({ code: 'DATA_REPLACING' });
    expect(teamNames(app.db())).toEqual(OLD);
    expect(listener).not.toHaveBeenCalled();

    backup.release();
    await reloading;
    await app.saves.idle();

    // Nothing of the old data was saved after its backup: only the new data.
    expect(saves.length).toBeGreaterThan(backedUp);
    for (const bytes of saves.slice(backedUp)) expect(await onDisk(bytes)).toEqual(NEW);
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
    await app.saves.idle();
    expect(await onDisk(saves.at(-1))).toEqual(['Hừng Đông', ...NEW]);
  });

  /** How a replace is made to fail, the replace itself, and its refusal (S2-4). */
  type FailedReplace = [
    string,
    (setup: Awaited<ReturnType<typeof exe>>) => void | Promise<void>,
    (app: AppData) => Promise<unknown>,
    (error: unknown) => boolean,
  ];

  it.each<FailedReplace>([
    [
      'the backup fails',
      ({ storage }) => {
        storage.backup = () => Promise.reject(new Error('disk full'));
      },
      (app: AppData) => app.reloadDemoData(),
      withMessage('disk full'),
    ],
    [
      'the new data cannot be opened',
      () => undefined,
      async (app) => {
        const preview = await previewOf(app, 'Bình Minh');
        return app.importBackup({ ...preview, bytes: new TextEncoder().encode('not a database') });
      },
      withMessage('file is not a database'),
    ],
    ...(['reloadDemoData', 'importBackup'] as const).map((replace): FailedReplace => [
      `a save before failed, refusing ${replace}`,
      // A change whose save fails: the replace refuses at once (RELOAD_UNSAVED_CHANGES).
      async ({ app, failSave }) => {
        failSave();
        app.run((db) => createTeam(db, { name: 'Lỡ' }));
        await app.saves.idle();
        expect(app.saves.failed()).toBe(true);
      },
      async (app) =>
        replace === 'reloadDemoData'
          ? app.reloadDemoData()
          : app.importBackup(await previewOf(app, 'Bình Minh')),
      isUnsavedChangesError,
    ]),
  ])(
    'when %s, writes again and keeps saving the current data, its generation unchanged (S2-4)',
    async (_, breakIt, replaceWith, refusal) => {
      const setup = await exe();
      const { app, saves } = setup;
      await app.saves.idle();
      await breakIt(setup);
      const generation = app.generation();
      const kept = teamNames(app.db());

      await expect(replaceWith(app)).rejects.toSatisfy(refusal);
      expect(app.replacing()).toBe(false);
      const before = saves.length;
      app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
      await app.saves.idle();

      expect(saves).toHaveLength(before + 1);
      expect(await onDisk(saves.at(-1))).toEqual(['Hừng Đông', ...kept].sort(byName));
      expect(app.generation()).toBe(generation);
    },
  );

  it('runs two replaces called together one after the other, each backed up, none failing (S2-1)', async () => {
    const { app, storage } = await exe();
    const preview = await previewOf(app, 'Bình Minh');
    const seenByBackup: string[][] = [];
    const backup = storage.backup;
    storage.backup = () => {
      seenByBackup.push(teamNames(app.db()));
      return backup();
    };
    const closeFirst = vi.spyOn(app.db().sqlite, 'close');
    let closeSecond: ReturnType<typeof vi.spyOn> | undefined;
    app.subscribe(() => (closeSecond ??= vi.spyOn(app.db().sqlite, 'close')));

    const done = await Promise.all([app.reloadDemoData(), app.importBackup(preview)]);

    expect(done).toEqual([
      { anchor: calendarDate(2026, 10, 1), backup: 'project2c-20260927-101500.db' },
      'project2c-20260927-101500.db',
    ]);
    // The import began once the reload was done: it backed up the reloaded data.
    expect(seenByBackup).toEqual([OLD, NEW]);
    expect(teamNames(app.db())).toEqual(['Bình Minh']);
    expect(closeFirst).toHaveBeenCalledTimes(1);
    expect(closeSecond).toHaveBeenCalledTimes(1);
  });

  it('saves the migration of the new data while it opens, and nothing of the data it replaces (review of PR 206)', async () => {
    const { app, storage, saves } = await exe();
    // A file from before the first migration, with data: opening it migrates, and that saves.
    const old = await openDatabase({ migrations: [] });
    old.sqlite.exec("CREATE TABLE notes (text TEXT); INSERT INTO notes VALUES ('kept')");
    const older = old.export();
    const backup = holdBackup(storage);

    const importing = app.importBackup({ ...(await previewOf(app, 'x')), bytes: older });
    await backup.started;
    const backedUp = saves.length;
    backup.release();
    await importing;
    await app.saves.idle();

    const after = saves.slice(backedUp);
    expect(after[0]).not.toEqual(older);
    for (const bytes of after) expect(await onDisk(bytes)).toEqual([]);
    // The file left on disk is the migrated one, not the bytes it opened (DR6-08).
    expect(await storedVersion(saves.at(-1)!)).toBe(LATEST_SCHEMA_VERSION);
    const last = await openDatabase({ bytes: saves.at(-1) });
    expect(last.sqlite.exec('SELECT text FROM notes')[0]?.values).toEqual([['kept']]);
  });

  it('saves data that migrates as it opens once: the migration saved it already (review of PR 620)', async () => {
    const { app, saves } = await exe();
    await app.saves.idle();
    const older = (await openDatabase({ migrations: [] })).export();
    const preview = { ...(await previewOf(app, 'x')), bytes: older };
    const before = saves.length;

    await app.importBackup(preview);
    await app.saves.idle();

    expect(saves).toHaveLength(before + 1);
    expect(await storedVersion(saves.at(-1)!)).toBe(LATEST_SCHEMA_VERSION);
  });

  it('exports a whole file of the old or the new data at any step of a replace (S2-5)', async () => {
    const { app, storage } = await exe();
    const backup = holdBackup(storage);
    const exported: Promise<ExportedBackup>[] = [];
    // Right after the swap, while the old database is still open.
    app.subscribe(() => exported.push(app.exportBackup()));

    const reloading = app.reloadDemoData();
    exported.push(app.exportBackup());
    await backup.started;
    exported.push(app.exportBackup());
    backup.release();
    await reloading;

    const files = await Promise.all(exported);
    const read = await Promise.all(files.map((file) => app.readBackup(file.text)));
    expect(read.map((preview) => preview.counts.teams)).toEqual([OLD.length, OLD.length, 1]);
  });

  it('closing the app at any step of a replace waits for it, leaving the new data whole (S2-6, review of PR 125)', async () => {
    const { app, storage, saves } = await exe();
    const backup = holdBackup(storage);
    const lastFile = async () => {
      await app.saves.flush();
      return onDisk(saves.at(-1));
    };
    const files: Promise<string[]>[] = [];
    app.subscribe(() => files.push(lastFile()));

    const reloading = app.reloadDemoData();
    files.push(lastFile());
    await backup.started;
    files.push(lastFile());
    backup.release();
    await reloading;
    files.push(lastFile());

    expect(await Promise.all(files)).toEqual([NEW, NEW, NEW, NEW]);
  });

  it('closing the app waits for a replace called while the close waits for a save, leaving the new data whole (DR6-139)', async () => {
    const { app, storage, saves } = await exe();
    await app.saves.idle();
    const save = holdSaves(storage);
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));

    // The window's X while that change saves, then Nạp lại confirmed before the save ends.
    const closed = app.saves.flush().then(() => onDisk(saves.at(-1)));
    const reloading = app.reloadDemoData();
    save.release();
    await reloading;

    expect(await closed).toEqual(NEW);
  });
});

describe('purgeTrash (spec Phase 6 TR-11)', () => {
  /** The trash of a file: what `bytes` hold deleted, by kind. */
  const trashOf = async (bytes: Uint8Array | undefined) =>
    listTrash(await openDatabase({ bytes })).map((row) => row.kind);
  const writeLate = (app: AppData) =>
    thrownBy(() => app.run((db) => createTeam(db, { name: 'Late' })));

  /** The exe (or web mode) holding in its trash a customer with its appointment, and a team. */
  async function withTrash(storage?: StoragePort) {
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    app.run((db) => {
      const team = createTeam(db, { name: 'Sao Mai' });
      const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
      const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N4', date: TODAY });
      scheduleAppointment(db, {
        customerId: lan.id,
        rmId: rm.id,
        date: TODAY,
        triggerType: 'OTHER',
      });
      softDeleteCustomer(db, lan.id);
      softDeleteTeam(db, createTeam(db, { name: 'Hoa Sen' }).id);
    });
    await app.saves.idle();
    return app;
  }

  async function exeWithTrash() {
    const disk = memoryStorage();
    return { app: await withTrash(disk.storage), ...disk };
  }

  it('saves what is pending, backs the file up, then purges the same database (D2, D3)', async () => {
    const { app, storage, saves, events } = await exeWithTrash();
    let backedUp: Uint8Array | undefined;
    const backup = storage.backup;
    storage.backup = () => {
      backedUp = saves.at(-1);
      return backup();
    };
    app.run((db) => createTeam(db, { name: 'Bình Minh' }));
    const db = app.db();
    const generation = app.generation();
    // Every table read now: `tables()` reads each one only when first asked for.
    const tables = { ...app.tables() };
    const listener = vi.fn();
    app.subscribe(listener);
    events.length = 0;

    const purged = await app.purgeTrash();

    expect(purged).toEqual({
      counts: {
        customers: 1,
        customerRecords: { appointments: 1, policies: 0, kycNotes: 0, aiAnalyses: 0 },
        appointments: 0,
        policies: 0,
        people: 0,
        teams: 1,
      },
      kept: [],
      backup: 'project2c-20260927-101500.db',
    });
    // The pending change was saved, then backed up with the trash; the purge saved after it.
    expect(events.slice(0, 2)).toEqual(['save', 'backup']);
    expect(await trashOf(backedUp)).toEqual(['team', 'customer']);
    expect(teamNames(await openDatabase({ bytes: backedUp }))).toContain('Bình Minh');
    await app.saves.idle();
    expect(await trashOf(saves.at(-1))).toEqual([]);
    // The data in use is as it was: the same database, its tables, so every metric (D3).
    expect(app.db()).toBe(db);
    expect(app.generation()).toBe(generation);
    expect({ ...app.tables() }).toEqual(tables);
    expect(listTrash(app.db())).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(app.replacing()).toBe(false);
  });

  it('refuses every write while it backs up and purges, as a replace does (D10, S2-2)', async () => {
    const { app, storage } = await exeWithTrash();
    const backup = holdBackup(storage);

    const purging = app.purgeTrash();
    expect(app.replacing()).toBe(true);
    expect(writeLate(app)).toMatchObject({ code: 'DATA_REPLACING' });
    await backup.started;
    expect(writeLate(app)).toMatchObject({ code: 'DATA_REPLACING' });
    backup.release();
    await purging;

    expect(app.replacing()).toBe(false);
    expect(writeLate(app)).toBeUndefined();
  });

  it('waits for a replace called before it, then purges the data that replace brought (S2-1)', async () => {
    const { app, events } = await exeWithTrash();
    events.length = 0;

    const [, purged] = await Promise.all([app.reloadDemoData(), app.purgeTrash()]);

    // The simulated data of the reload has nothing deleted.
    expect(purged.counts).toMatchObject({ customers: 0, teams: 0 });
    expect(events.filter((event) => event === 'backup')).toHaveLength(2);
    expect(listTrash(app.db())).toEqual([]);
  });

  /** How a purge is made to fail (D7, D8, D9), and the error it rejects with. */
  it.each<
    [
      string,
      (setup: Awaited<ReturnType<typeof exeWithTrash>>) => void | Promise<void>,
      (error: unknown) => boolean,
    ]
  >([
    [
      'the last save failed (D7)',
      async ({ app, failSave }) => {
        failSave();
        app.run((db) => createTeam(db, { name: 'Lỡ' }));
        await app.saves.idle();
        expect(app.saves.failed()).toBe(true);
      },
      isUnsavedChangesError,
    ],
    [
      'the backup fails (D8)',
      ({ storage }) => {
        storage.backup = () => Promise.reject(new Error('disk full'));
      },
      withMessage('disk full'),
    ],
    [
      'a delete is refused half way (D9)',
      ({ app }) => {
        app
          .db()
          .sqlite.run(
            "CREATE TEMP TRIGGER refuse BEFORE DELETE ON teams BEGIN SELECT RAISE(ABORT, 'refused'); END",
          );
      },
      withMessage('refused'),
    ],
  ])('when %s, purges nothing and writes again', async (_, breakIt, refusal) => {
    const setup = await exeWithTrash();
    const { app, saves } = setup;
    await breakIt(setup);
    const generation = app.generation();
    const trash = listTrash(app.db());
    const saved = saves.length;

    await expect(app.purgeTrash()).rejects.toSatisfy(refusal);

    expect(listTrash(app.db())).toEqual(trash);
    expect(app.generation()).toBe(generation);
    expect(app.replacing()).toBe(false);
    await app.saves.idle();
    expect(saves).toHaveLength(saved);
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
    await app.saves.idle();
    expect(saves).toHaveLength(saved + 1);
  });

  it('in web mode purges without a backup (D13)', async () => {
    const app = await withTrash();

    const purged = await app.purgeTrash();

    expect(purged.backup).toBeUndefined();
    expect(purged.counts.customers).toBe(1);
    expect(listTrash(app.db())).toEqual([]);
  });
});

describe('the data file card', () => {
  it('records the time and size of the last successful save, and tells subscribers', async () => {
    const { storage, saves, failSave } = memoryStorage();
    let now = new Date(2026, 8, 30, 7, 42, 13);
    const app = await openAppData({
      storage,
      clock: () => now,
      today: () => TODAY,
      seed: fakeSeed,
    });
    await app.saves.idle();
    const first = app.saves.status().lastSave;
    expect(first).toEqual({ at: now, size: saves[0]!.byteLength });

    const listener = vi.fn();
    app.saves.subscribe(listener);
    failSave();
    now = new Date(2026, 8, 30, 8, 0, 0);
    createTeam(app.db(), { name: 'Sao Mai' });
    await app.saves.idle();
    expect(app.saves.failed()).toBe(true);
    expect(app.saves.status().lastSave).toBe(first);

    await app.saves.flush();
    expect(app.saves.status().lastSave).toEqual({ at: now, size: saves[1]!.byteLength });
    expect(listener).toHaveBeenCalled();
  });

  it('keeps why the last save failed, as the storage said it, until a save succeeds (DR6-07)', async () => {
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    expect(app.saves.status().error).toBeUndefined();
    const save = storage.save;
    // What Rust answers a save that found the disk full.
    storage.save = () => Promise.reject('DISK_FULL');

    createTeam(app.db(), { name: 'Sao Mai' });
    await app.saves.idle();
    expect(app.saves.status()).toMatchObject({ failed: true, error: 'DISK_FULL' });

    storage.save = save;
    await app.saves.flush();
    expect(app.saves.status()).toMatchObject({ failed: false, error: undefined });
    expect(saves).toHaveLength(2);
  });

  it.each([
    ['before sql.js copies it', noRoomForAFile],
    ['as sql.js copies it', atTheCopy],
  ])(
    'a change whose file has no room in memory, %s, is a save that failed: it stays, in open data, and "Thử lại" saves it once there is room (T-670)',
    async (_, breaks) => {
      const { storage, saves } = memoryStorage();
      const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
      await app.saves.idle();
      const { lastSave } = app.saves.status();
      const revision = app.revision();
      breaks(app.db());

      const team = app.run((db) => createTeam(db, { name: 'Sao Mai' }));
      expect(listTeams(app.db())).toContainEqual(team);
      expect(app.revision()).toBe(revision + 1);
      expect(app.saves.status()).toEqual({
        saving: false,
        failed: true,
        error: OUT_OF_MEMORY,
        lastSave,
      });
      expect(app.saves.status().error).toBe(OUT_OF_MEMORY);

      await expect(app.saves.flush()).rejects.toThrow('SAVE_FAILED');
      expect(app.saves.status().error).toBe(OUT_OF_MEMORY);
      expect(saves).toHaveLength(1);
      const orphan = "INSERT INTO team_targets VALUES ('none', '2026-09', 1, 'x', 'x')";
      expect(() => app.db().sqlite.run(orphan)).toThrow(/FOREIGN KEY/);

      vi.unstubAllGlobals();
      await app.saves.flush();
      expect(app.saves.failed()).toBe(false);
      const saved = await openDatabase({ bytes: saves[1] });
      expect(teamNames(saved)).toEqual(['Sao Mai', 'Seed 27/09/2026']);
    },
  );

  it('saves a change that could not be exported with the next one (T-670)', async () => {
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    noRoomForAFile();
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    // The save of the data as it opened, queued before, misses that change.
    await app.saves.idle();
    expect([saves.length, app.saves.failed()]).toEqual([1, true]);

    vi.unstubAllGlobals();
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
    await app.saves.idle();
    expect([saves.length, app.saves.failed()]).toEqual([2, false]);
    const saved = await openDatabase({ bytes: saves[1] });
    expect(teamNames(saved)).toEqual(['Hừng Đông', 'Sao Mai', 'Seed 27/09/2026']);

    // Nothing is left unsaved: closing the app writes nothing again.
    await app.saves.flush();
    expect([saves.length, app.saves.failed()]).toEqual([2, false]);
  });

  it('counts a replace as saving until the new data is saved, so a flush waits for it (review of PR 125)', async () => {
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
    await app.saves.idle();
    const held = holdBackup(storage);

    // As closing the window does while Nạp lại still backs up, then seeds.
    const reloading = app.reloadDemoData();
    expect(app.saves.status().saving).toBe(true);
    const flushed = app.saves.flush();
    await held.started;
    expect(app.saves.status().saving).toBe(true);
    held.release();
    await flushed;

    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual(['Seed 27/09/2026']);
    await reloading;
    expect(app.saves.status().saving).toBe(false);
  });

  it('stops counting a refused replace as saving', async () => {
    const { storage, failSave } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    failSave();
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
    await app.saves.idle();

    await expect(app.purgeTrash()).rejects.toSatisfy(isUnsavedChangesError);
    expect(app.saves.status()).toMatchObject({ saving: false, failed: true });
  });

  it('has no last save in web mode', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    createTeam(app.db(), { name: 'Sao Mai' });
    await app.saves.idle();

    expect(app.saves.status().lastSave).toBeUndefined();
  });

  it('asks the storage for the newest backup and to open a folder; web mode has neither', async () => {
    const { storage, events } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });

    expect(await app.latestBackup()).toBe('project2c-s00000001-20260927-101500.db');
    await app.openFolder('exports');
    expect(events).toContain('open exports');

    const web = await openAppData({ today: () => TODAY, seed: fakeSeed });
    expect(await web.latestBackup()).toBeUndefined();
  });

  it('keeps the data folder Rust chose for the run, asked once the file opened; web mode has none (Mac-5a)', async () => {
    const { storage } = memoryStorage();
    const dataFolder = vi.spyOn(storage, 'dataFolder');
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    expect(app.folder).toBe('C:\\Users\\An\\AppData\\Local\\com.heritas.lcrm');
    await app.reloadDemoData();
    expect(dataFolder).toHaveBeenCalledTimes(1);

    // Another exe holds the folder: nothing to show, nothing asked.
    const held = memoryStorage().storage;
    const asked = vi.spyOn(held, 'dataFolder');
    vi.spyOn(held, 'load').mockRejectedValue('ALREADY_OPEN');
    await expect(openAppData({ storage: held, seed: fakeSeed })).rejects.toBe('ALREADY_OPEN');
    expect(asked).not.toHaveBeenCalled();

    const web = await openAppData({ today: () => TODAY, seed: fakeSeed });
    expect(web.folder).toBeUndefined();
  });
});

describe('isUnsavedChangesError', () => {
  it('tells the refusal of a replace apart from any other failure', () => {
    expect(isUnsavedChangesError(new Error('boom'))).toBe(false);
    expect(isUnsavedChangesError('RELOAD_UNSAVED_CHANGES')).toBe(false);
    expect(isUnsavedChangesError(undefined)).toBe(false);
  });
});

describe('backup files', () => {
  /** 30/09/2026 07:45 local time. */
  const clock = () => new Date(2026, 8, 30, 7, 45, 12);

  /** A backup of a database holding the teams `names`, one soft-deleted when `deleted` is set. */
  async function backupOf(names: string[], deleted?: string) {
    const app = await openAppData({
      clock,
      seed: (db) => names.forEach((name) => createTeam(db, { name })),
    });
    if (deleted) {
      const team = listTeams(app.db()).find((t) => t.name === deleted)!;
      app.run((db) => softDeleteTeam(db, team.id));
    }
    return (await app.exportBackup()).text;
  }

  it('in web mode exports a named file for the screen to download', async () => {
    const app = await openAppData({ clock, today: () => TODAY, seed: fakeSeed });

    const exported = await app.exportBackup();

    expect(exported.name).toBe('project2c-20260930-0745.p2cbackup');
    expect(exported.path).toBeUndefined();
    const imported = await importBackup(exported.text);
    expect(teamNames(imported.db)).toEqual(['Seed 27/09/2026']);
  });

  it('in the exe writes the file into exports and returns its path', async () => {
    const { storage, exports } = memoryStorage();
    const app = await openAppData({ storage, clock, today: () => TODAY, seed: fakeSeed });

    const exported = await app.exportBackup();

    expect(exported.path).toBe(
      'C:\\P2C\\Project2C-data\\exports\\project2c-20260930-0745.p2cbackup',
    );
    expect(exports).toEqual([{ name: exported.name, text: exported.text }]);
    expect(exported.size).toBe(new TextEncoder().encode(exported.text).byteLength);
  });

  it('writes a report into exports in the exe; web mode leaves it to the screen', async () => {
    const { storage, exports } = memoryStorage();
    const exe = await openAppData({ storage, clock, today: () => TODAY, seed: fakeSeed });
    const web = await openAppData({ clock, today: () => TODAY, seed: fakeSeed });
    const bytes = new TextEncoder().encode('xlsx');

    expect(await exe.exportFile('bao-cao.xlsx', bytes)).toBe(
      'C:\\P2C\\Project2C-data\\exports\\bao-cao.xlsx',
    );
    expect(exports).toEqual([{ name: 'bao-cao.xlsx', text: 'xlsx' }]);
    expect(await web.exportFile('bao-cao.xlsx', bytes)).toBeUndefined();
  });

  it('gives the size in bytes of the file, not its length in characters', async () => {
    const app = await openAppData({ clock, seed: (db) => createTeam(db, { name: 'Hừng Đông' }) });

    const exported = await app.exportBackup();

    expect(exported.size).toBeGreaterThan(exported.text.length);
  });

  it('writes a file of exactly the size an import reads, and refuses one bigger in bytes though not in length (DR6-179)', async () => {
    // All of the file but the team's name, measured on a name of one character of three bytes.
    const probe = await openAppData({ clock, seed: (db) => createTeam(db, { name: 'ộ' }) });
    const room = MAX_BACKUP_BYTES - ((await probe.exportBackup()).size - 3);
    const name = 'ộ'.repeat(Math.floor(room / 3)) + 'a'.repeat(room % 3);
    const { storage, exports } = memoryStorage();
    const app = await openAppData({ storage, clock, seed: (db) => createTeam(db, { name }) });

    const exported = await app.exportBackup();
    expect(exported.size).toBe(MAX_BACKUP_BYTES);
    expect(exports.map((file) => file.name)).toEqual([exported.name]);
    const imported = await importBackup(exported.text);
    expect(listTeams(imported.db)).toHaveLength(1);
    imported.db.sqlite.close();

    // A few bytes more: still about a third of the limit in length.
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    const refused = await app.exportBackup().catch((error: unknown) => error);
    await app.saves.idle();
    app.db().sqlite.close();
    // First, so that a written file fails without printing its 100 MB.
    expect(refused).toBeInstanceOf(DbError);
    expect(refused).toMatchObject({ code: 'BACKUP_TOO_LARGE', params: { limitMb: 100 } });
    expect(exports).toHaveLength(1);
    expect(t('settings.backup.exportTooLarge', (refused as DbError).params)).toContain('100 MB');
  }, 60_000);

  it('refuses data sure to be over the limit before it builds the file, and writes none (ADR-0020)', async () => {
    const { storage, exports } = memoryStorage();
    const name = 'ộ'.repeat(Math.ceil(MAX_BACKUP_BYTES / 3));
    const app = await openAppData({ storage, clock, seed: (db) => createTeam(db, { name }) });
    await app.saves.idle();
    const stringify = vi.spyOn(JSON, 'stringify');
    onTestFinished(() => stringify.mockRestore());

    const refused = await app.exportBackup().catch((error: unknown) => error);

    const built = stringify.mock.calls.length;
    app.db().sqlite.close();
    expect(refused).toBeInstanceOf(DbError);
    expect(refused).toMatchObject({ code: 'BACKUP_TOO_LARGE', params: { limitMb: 100 } });
    expect(built).toBe(0);
    expect(exports).toHaveLength(0);
  }, 60_000);

  it('reads a backup without touching the current data, and counts both', async () => {
    const text = await backupOf(['Sao Mai', 'Bình Minh', 'Hừng Đông'], 'Hừng Đông');
    const { storage, events } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    events.length = 0;
    const before = app.db();

    const preview = await app.readBackup(text);

    expect(preview.schemaVersion).toBe(LATEST_SCHEMA_VERSION);
    expect(preview.counts).toEqual({
      teams: 2,
      people: 0,
      customers: 0,
      appointments: 0,
      policies: 0,
    });
    expect(app.counts()).toMatchObject({ teams: 1 });
    expect(app.db()).toBe(before);
    expect(events).toEqual([]);
  });

  // Like the one it seeds in: an open sql.js database keeps its memory, ≈ 13 MB for the load
  // data, at each file picked (DR6-60).
  it('closes the databases it reads the file in', async () => {
    const text = await backupOf(['Sao Mai']);
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const current = app.db().sqlite;
    // Every database runs `PRAGMA foreign_keys = ON` as it opens.
    const run = vi.spyOn(Object.getPrototypeOf(current) as Database['sqlite'], 'run');
    const opened = new Set<unknown>();
    try {
      await app.readBackup(text);
      for (const db of run.mock.contexts) if (db !== current) opened.add(db);
    } finally {
      run.mockRestore();
    }

    expect(opened.size).toBeGreaterThan(0);
    for (const db of opened) expect(() => (db as Database['sqlite']).exec('SELECT 1')).toThrow();
    expect(() => current.exec('SELECT 1')).not.toThrow();
  });

  // ADR-0018 §7: a file of another currency than the open data is refused, naming both.
  it('refuses a backup in another currency than the data, changing nothing', async () => {
    const { storage } = memoryStorage(await fileIn('USD'));
    const source = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const text = (await source.exportBackup()).text;
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const listener = vi.fn();
    app.subscribe(listener);

    const error = await app.readBackup(text).catch((e: unknown) => e);

    expect(error).toMatchObject({
      code: 'BACKUP_CURRENCY_MISMATCH',
      params: { file: 'USD', expected: 'VND' },
    });
    expect(listener).not.toHaveBeenCalled();
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
    await expect(source.readBackup(text)).resolves.toBeDefined();
  });

  it('rejects a damaged file with its code, changing nothing', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const listener = vi.fn();
    app.subscribe(listener);

    const error = await app.readBackup('{"format":"project2-backup"}').catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'BACKUP_INVALID' });
    expect(listener).not.toHaveBeenCalled();
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
  });

  it("checks a backup's dates against the app's pinned day, as the commands do (DR-86)", async () => {
    // Created on 30/09, after the pinned day but before the machine's.
    const source = await openAppData({
      today: () => calendarDate(2026, 9, 30),
      seed: (db, anchorDate) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
        createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N3', date: anchorDate });
      },
    });
    const text = (await source.exportBackup()).text;
    const app = await openAppData({
      today: () => TODAY,
      clock: () => new Date(2026, 9, 6, 9, 0),
      seed: fakeSeed,
    });

    const error = await app.readBackup(text).catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'BACKUP_INVALID', params: { rule: 10 } });
  });

  it.each([
    ['a date that does not exist', '"date":"2026-09-27"', '"date":"2026-02-30"'],
    ['a stage its transitions never reached', '"stage":"N3"', '"stage":"N1"'],
    ['a customer whose RM is a TL', '"role":"RM"', '"role":"TL"'],
    ['a gender other than its KYC fact', '"gender":"FEMALE"', '"gender":"MALE"'],
  ])('rejects a file with %s before counting its records', async (_, from, to) => {
    const source = await openAppData({
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
        const lan = createCustomer(db, {
          name: 'Lan',
          rmId: rm.id,
          stage: 'N3',
          date: TODAY,
          gender: 'FEMALE',
        });
        scheduleAppointment(db, {
          customerId: lan.id,
          rmId: rm.id,
          date: TODAY,
          triggerType: 'REFERRAL',
        });
      },
    });
    const text = (await source.exportBackup()).text.replace(from, to);
    expect(text).toContain(to);
    const { storage, events } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    events.length = 0;
    const listener = vi.fn();
    app.subscribe(listener);

    const error = await app.readBackup(text).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DbError);
    expect(error).toMatchObject({ code: 'BACKUP_INVALID' });
    expect(listener).not.toHaveBeenCalled();
    expect(events).toEqual([]);
    expect(teamNames(app.db())).toEqual(['Seed 27/09/2026']);
  });

  it('imports like a reload: saves pending changes, backs up, swaps and saves the new data', async () => {
    const text = await backupOf(['Sao Mai', 'Bình Minh'], 'Bình Minh');
    const { storage, saves, events } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const before = app.db();
    const listener = vi.fn();
    app.subscribe(listener);
    const preview = await app.readBackup(text);
    await app.saves.idle();
    events.length = 0;
    createTeam(before, { name: 'Late' });

    const backup = await app.importBackup(preview);
    await app.saves.idle();

    expect(backup).toBe('project2c-20260927-101500.db');
    expect(events).toEqual(['save', 'backup', 'save']);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(teamNames(app.db())).toEqual(['Sao Mai']);
    const onDisk = await openDatabase({ bytes: saves.at(-1) });
    expect(teamNames(onDisk)).toEqual(['Sao Mai']);
    // The soft-deleted team came along, as in the file.
    expect((await app.exportBackup()).text).toContain('"Bình Minh"');
  });

  it('closes the replaced database after an import, and keeps it when the import fails', async () => {
    const text = await backupOf(['Sao Mai']);
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const before = app.db();
    const close = vi.spyOn(before.sqlite, 'close');
    const preview = await app.readBackup(text);

    const damaged = { ...preview, bytes: new TextEncoder().encode('not a database') };
    await expect(app.importBackup(damaged)).rejects.toThrow();
    expect(close).not.toHaveBeenCalled();
    expect(app.db()).toBe(before);
    expect(teamNames(before)).toEqual(['Seed 27/09/2026']);

    await app.importBackup(preview);
    expect(close).toHaveBeenCalledTimes(1);
    expect(teamNames(app.db())).toEqual(['Sao Mai']);
  });

  it('keeps saving the current database after an import that cannot be opened', async () => {
    const text = await backupOf(['Sao Mai']);
    const { storage, saves } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    const preview = await app.readBackup(text);
    await app.saves.idle();
    const damaged = { ...preview, bytes: new TextEncoder().encode('not a database') };

    await expect(app.importBackup(damaged)).rejects.toThrow();
    const before = saves.length;
    app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
    await app.saves.flush();

    expect(app.saves.failed()).toBe(false);
    expect(saves).toHaveLength(before + 1);
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual([
      'Hừng Đông',
      'Seed 27/09/2026',
    ]);
  });

  type Replace = (app: AppData, preview: BackupPreview) => Promise<unknown>;
  const importing: Replace = (app, preview) => app.importBackup(preview);
  const reloading: Replace = (app) => app.reloadDemoData();
  it.each<[string, string, Replace, (db: Database) => void]>([
    ['Nhập backup', 'its currency unread', importing, atItsQueries],
    ['Nạp lại', 'its currency unread', reloading, atItsQueries],
    ['Nhập backup', 'its file not exported', importing, beforeTheCopy],
    ['Nạp lại', 'its file not exported', reloading, beforeTheCopy],
    ['Nhập backup', 'its file not copied', importing, atTheCopy],
    ['Nạp lại', 'its file not copied', reloading, atTheCopy],
  ])(
    'takes what it needs of the new data before writing it: %s with %s leaves the data as it was, still saving (review of PR 2001, T-668)',
    async (_, __, replace, breaks) => {
      const text = await backupOf(['Sao Mai']);
      const { storage, events, saves } = memoryStorage();
      const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
      const preview = await app.readBackup(text);
      await app.saves.idle();
      const [before, generation] = [app.db(), app.generation()];
      events.length = 0;

      const refused = await refusedOutOfMemory(() => replace(app, preview), breaks);
      await app.saves.idle();
      expect(events).toEqual(['backup']);
      expect(app.db()).toBe(before);
      expect([app.currency, app.generation(), app.replacing()]).toEqual(['VND', generation, false]);
      expect(app.saves.failed()).toBe(false);
      expect(() => refused.sqlite.exec('SELECT 1')).toThrow();

      app.run((db) => createTeam(db, { name: 'Hừng Đông' }));
      await app.saves.flush();
      expect(events).toEqual(['backup', 'save']);
      expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual([
        'Hừng Đông',
        'Seed 27/09/2026',
      ]);
    },
  );

  it('refuses to import while the last save failed', async () => {
    const text = await backupOf(['Sao Mai']);
    const { storage, events, failSave } = memoryStorage();
    const app = await openAppData({ storage, today: () => TODAY, seed: fakeSeed });
    await app.saves.idle();
    const preview = await app.readBackup(text);
    failSave();
    events.length = 0;
    createTeam(app.db(), { name: 'Hừng Đông' });
    const before = app.db();

    await expect(app.importBackup(preview)).rejects.toSatisfy(isUnsavedChangesError);
    expect(events).toEqual(['save']);
    expect(app.db()).toBe(before);
    expect(teamNames(before)).toContain('Hừng Đông');
  });
});

// ADR-0018 §7: the exe with no file yet writes nothing until the setup ends, then saves one file.
describe('startAppData: the setup of a new database (G-08a)', () => {
  afterEach(() => setDataCurrency('VND', 'vi'));

  /** The machine's language storage, kept in memory. */
  function languageStorage() {
    const items = new Map<string, string>();
    const port = () => ({
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    });
    return { items, port };
  }

  /** The exe on its first start, waiting for the setup. */
  async function firstStart(options: OpenAppDataOptions = {}) {
    const disk = memoryStorage();
    const language = languageStorage();
    const started = await startAppData({
      storage: disk.storage,
      today: () => TODAY,
      seed: fakeSeed,
      languageStorage: language.port,
      ...options,
    });
    if (started.kind !== 'setup') throw new Error('no setup');
    return { ...disk, language, setup: started.setup };
  }

  /** A backup of a database in `currency` with one team, Sao Mai. */
  async function backupIn(currency: CurrencyCode): Promise<string> {
    const db = await openDatabase();
    createTeam(db, { name: 'Sao Mai' });
    setCurrency(db, currency);
    return exportBackup(db);
  }

  it('waits for the setup when the storage has no file yet, writing nothing', async () => {
    const seed = vi.fn(fakeSeed);
    const { events } = await firstStart({ seed });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
    expect(seed).not.toHaveBeenCalled();
  });

  it('sets up blank data in USD and English: one file saved, then the language stored', async () => {
    const { saves, events, language, setup } = await firstStart();

    const app = await setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } });
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();

    expect(events).toEqual(['save', 'save']);
    const first = await openDatabase({ bytes: saves[0] });
    expect(getCurrency(first)).toBe('USD');
    expect(listTeams(first)).toEqual([]);
    expect(language.items.get('p2c.language')).toBe('en');
    expect([app.currency, app.hasFile, dataCurrency(), appLanguage()]).toEqual([
      'USD',
      true,
      'USD',
      'en',
    ]);
  });

  it('sets up the simulated data in VND and Vietnamese, as the first start opened it before', async () => {
    const seed = vi.fn(fakeSeed);
    const { saves, setup } = await firstStart({ seed });

    const app = await setup.finish({ language: 'vi', currency: 'VND', source: { kind: 'demo' } });

    expect(seed).toHaveBeenCalledExactlyOnceWith(expect.anything(), TODAY, 'VND');
    const web = await openAppData({ today: () => TODAY, seed: fakeSeed });
    expect(teamNames(app.db())).toEqual(teamNames(web.db()));
    expect(teamNames(await openDatabase({ bytes: saves[0] }))).toEqual(['Seed 27/09/2026']);
    expect(app.saves.status().lastSave?.size).toBe(saves[0]!.byteLength);
  });

  it('opens the snapshot of the day in the currency chosen instead of seeding (DR-79, T-481)', async () => {
    const ready = await openDatabase();
    createTeam(ready, { name: 'Snapshot' });
    setCurrency(ready, 'EUR');
    const snapshot = vi.fn(() => Promise.resolve(ready.export()));
    const seed = vi.fn(fakeSeed);
    const { setup } = await firstStart({ seed, snapshot });

    const app = await setup.finish({ language: 'en', currency: 'EUR', source: { kind: 'demo' } });

    expect(snapshot).toHaveBeenCalledWith(TODAY, 'EUR');
    expect(seed).not.toHaveBeenCalled();
    expect([teamNames(app.db()), app.currency]).toEqual([['Snapshot'], 'EUR']);
  });

  it('opens the snapshot apart before saving it: migrated, saved once, in the currency chosen (review of PR 1883)', async () => {
    const older = await openAtVersion(15);
    setCurrency(older, 'VND');
    const { saves, events, setup } = await firstStart({
      snapshot: () => Promise.resolve(older.export()),
    });

    const app = await setup.finish({ language: 'en', currency: 'USD', source: { kind: 'demo' } });
    await app.saves.idle();

    expect(events).toEqual(['save']);
    expect(await storedVersion(saves[0]!)).toBe(LATEST_SCHEMA_VERSION);
    expect(getCurrency(await openDatabase({ bytes: saves[0] }))).toBe('USD');
    expect(app.currency).toBe('USD');
  });

  it('refuses a snapshot it cannot open having written nothing, and still waits (review of PR 1883)', async () => {
    const newer = await openDatabase();
    newer.sqlite.run("INSERT INTO schema_migrations (id, applied_at) VALUES (99, 'x')");
    const { events, setup } = await firstStart({
      snapshot: () => Promise.resolve(newer.export()),
    });

    await expect(
      setup.finish({ language: 'vi', currency: 'VND', source: { kind: 'demo' } }),
    ).rejects.toMatchObject({ code: 'SCHEMA_TOO_NEW' });
    expect(events).toEqual([]);
    await setup.finish({ language: 'vi', currency: 'VND', source: { kind: 'blank' } });
    expect(events).toEqual(['save']);
  });

  it('writes the currency chosen when the seed leaves another one', async () => {
    const { saves, setup } = await firstStart({ seed: (db, day) => fakeSeed(db, day, 'VND') });
    const app = await setup.finish({ language: 'en', currency: 'CAD', source: { kind: 'demo' } });
    expect(app.currency).toBe('CAD');
    expect(getCurrency(await openDatabase({ bytes: saves[0] }))).toBe('CAD');
  });

  it('sets up the data of a backup in its currency; refuses one in another, and can be tried again', async () => {
    const { saves, events, setup } = await firstStart();
    const text = await backupIn('USD');

    const refused = await setup
      .finish({ language: 'vi', currency: 'VND', source: { kind: 'backup', text } })
      .catch((e: unknown) => e);
    expect(refused).toMatchObject({
      code: 'BACKUP_CURRENCY_MISMATCH',
      params: { file: 'USD', expected: 'VND' },
    });
    expect(events).toEqual([]);

    const app = await setup.finish({
      language: 'en',
      currency: 'USD',
      source: { kind: 'backup', text },
    });
    expect(teamNames(app.db())).toEqual(['Sao Mai']);
    expect(saves).toHaveLength(1);
    expect(getCurrency(await openDatabase({ bytes: saves[0] }))).toBe('USD');
  });

  it('reads a backup against the currency chosen, writing nothing', async () => {
    const { events, setup } = await firstStart();
    const text = await backupIn('USD');

    await expect(setup.checkBackup(text, 'USD')).resolves.toMatchObject({ counts: { teams: 1 } });
    await expect(setup.checkBackup(text, 'EUR')).rejects.toMatchObject({
      code: 'BACKUP_CURRENCY_MISMATCH',
      params: { file: 'USD', expected: 'EUR' },
    });
    await expect(setup.checkBackup('{}', 'USD')).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
    expect(events).toEqual([]);
  });

  it("keeps waiting when the file cannot be written, with the storage's error; the next try opens the app", async () => {
    const { saves, failSave, language, setup } = await firstStart();
    failSave();

    const error = await setup
      .finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } })
      .catch((e: unknown) => e);
    expect(error).toEqual(new Error('disk full'));
    expect(saves).toEqual([]);
    expect(language.items.size).toBe(0);

    const app = await setup.finish({ language: 'en', currency: 'GBP', source: { kind: 'blank' } });
    expect(saves).toHaveLength(1);
    expect(getCurrency(await openDatabase({ bytes: saves[0] }))).toBe('GBP');
    expect(app.saves.status()).toMatchObject({ failed: false, error: undefined });
  });

  it('opens the new data before writing it: refused to open, nothing is saved and finish can be tried again (review of PR 1953)', async () => {
    const { events, saves, language, setup } = await firstStart();
    const { openDatabase: open } = await vi.importActual<typeof import('@p2c/db')>('@p2c/db');
    vi.mocked(openDatabase).mockImplementation((options) =>
      options?.persist ? Promise.reject(new Error('out of memory')) : open(options),
    );
    try {
      await expect(
        setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } }),
      ).rejects.toThrow('out of memory');
    } finally {
      vi.mocked(openDatabase).mockImplementation(open);
    }
    expect([events, saves.length, language.items.size, dataCurrency(), appLanguage()]).toEqual([
      [],
      0,
      0,
      'VND',
      'vi',
    ]);

    const app = await setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } });
    expect([events, saves.length, app.currency, appLanguage()]).toEqual([['save'], 1, 'USD', 'en']);
  });

  it('reads the currency of the new data before writing it: unread, nothing is saved and finish can be tried again (review of PR 2001)', async () => {
    const { events, saves, language, setup } = await firstStart();
    const finish = () =>
      setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } });

    const unread = await refusedOutOfMemory(finish);
    expect([events, language.items.size, dataCurrency(), appLanguage()]).toEqual([
      [],
      0,
      'VND',
      'vi',
    ]);
    expect(() => unread.sqlite.exec('SELECT 1')).toThrow();

    const app = await finish();
    expect([events, app.currency, appLanguage()]).toEqual([['save'], 'USD', 'en']);
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual(['Sao Mai']);
  });

  it('closes the newly opened database and does not open the app when saving fails (review of PR 1953)', async () => {
    const { saves, failSave, language, setup } = await firstStart();
    const { openDatabase: open } = await vi.importActual<typeof import('@p2c/db')>('@p2c/db');
    let opened: Database | undefined;
    vi.mocked(openDatabase).mockImplementation(async (options) => {
      const db = await open(options);
      if (options?.persist) opened = db;
      return db;
    });
    failSave();
    try {
      await expect(
        setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } }),
      ).rejects.toThrow('disk full');
    } finally {
      vi.mocked(openDatabase).mockImplementation(open);
    }
    expect(opened).toBeDefined();
    expect(() => opened!.sqlite.exec('SELECT 1')).toThrow();
    expect([saves, language.items.size, dataCurrency(), appLanguage()]).toEqual([
      [],
      0,
      'VND',
      'vi',
    ]);

    const app = await setup.finish({ language: 'en', currency: 'GBP', source: { kind: 'blank' } });
    expect([app.currency, appLanguage()]).toEqual(['GBP', 'en']);
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    expect(teamNames(await openDatabase({ bytes: saves.at(-1) }))).toEqual(['Sao Mai']);
  });

  it('opens the app when the language cannot be stored: its file is saved already', async () => {
    const { saves, setup } = await firstStart({
      languageStorage: () => {
        throw new Error('SecurityError');
      },
    });
    await setup.finish({ language: 'en', currency: 'VND', source: { kind: 'blank' } });
    expect(saves).toHaveLength(1);
    expect(appLanguage()).toBe('en');
  });

  it('refuses Vietnamese with a currency other than VND before building anything (ADR-0018 §1)', async () => {
    const seed = vi.fn(fakeSeed);
    const { events, setup } = await firstStart({ seed });
    await expect(
      setup.finish({ language: 'vi', currency: 'USD', source: { kind: 'demo' } }),
    ).rejects.toThrow('LANGUAGE_NOT_FOR_CURRENCY');
    expect(seed).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it('finishes once: a call while one runs, or after it opened the app, is refused', async () => {
    const { saves, setup } = await firstStart();
    const choice = { language: 'en', currency: 'USD', source: { kind: 'blank' } } as const;
    const first = setup.finish(choice);
    await expect(setup.finish(choice)).rejects.toThrow('SETUP_DONE');
    await first;
    await expect(setup.finish(choice)).rejects.toThrow('SETUP_DONE');
    expect(saves).toHaveLength(1);
  });

  it('opens a stored file at once, and web mode its simulated data, never waiting', async () => {
    const { storage } = memoryStorage(await fileIn('USD'));
    const stored = await startAppData({ storage, today: () => TODAY, seed: fakeSeed });
    expect(stored.kind === 'data' && stored.data.currency).toBe('USD');
    const web = await startAppData({ today: () => TODAY, seed: fakeSeed });
    expect(web.kind === 'data' && teamNames(web.data.db())).toEqual(['Seed 27/09/2026']);
  });

  it('waits for the setup in web mode when asked (`?setup`), then opens in memory', async () => {
    const started = await startAppData({ today: () => TODAY, seed: fakeSeed, setup: true });
    if (started.kind !== 'setup') throw new Error('no setup');
    const app = await started.setup.finish({
      language: 'vi',
      currency: 'VND',
      source: { kind: 'demo' },
    });
    expect([app.hasFile, teamNames(app.db())]).toEqual([false, ['Seed 27/09/2026']]);
  });
});

describe('startOver: Thiết lập lại từ đầu (G-09a)', () => {
  afterEach(() => setDataCurrency('VND', 'vi'));

  /** The exe on its VND file, Settings → AI set, the setups of Thiết lập lại caught. */
  async function onFile(options: OpenAppDataOptions = {}) {
    const disk = memoryStorage(await fileIn('VND'));
    const language = new Map<string, string>();
    const shown: StartOver[] = [];
    const app = await openAppData({
      storage: disk.storage,
      today: () => TODAY,
      seed: fakeSeed,
      onStartOver: (startOver) => shown.push(startOver),
      languageStorage: () => ({
        getItem: (key) => language.get(key) ?? null,
        setItem: (key, value) => void language.set(key, value),
      }),
      ...options,
    });
    app.run((db) => putSetting(db, 'ai', { provider: 'opencode' }));
    await app.saves.idle();
    disk.events.length = 0;
    disk.saves.length = 0;
    return { ...disk, app, shown, language };
  }

  it('backs the file up and writes nothing more until finish, which saves the new data in one write', async () => {
    const { app, events, saves, shown, language } = await onFile();
    const generation = app.generation();

    const startOver = await app.startOver();
    expect(shown).toEqual([startOver]);
    expect(startOver.backup).toBe('project2c-20260927-101500.db');
    expect(events).toEqual(['backup']);

    const opened = await startOver.setup.finish({
      language: 'en',
      currency: 'USD',
      source: { kind: 'demo' },
    });
    expect(events).toEqual(['backup', 'save']);
    const saved = await openDatabase({ bytes: saves[0] });
    expect([getCurrency(saved), teamNames(saved)]).toEqual(['USD', ['Seed 27/09/2026']]);
    // Settings → AI stay with the data replaced; the key stays in the machine's key store.
    expect(getSetting(saved, 'ai')).toBeUndefined();
    expect(opened).toBe(app);
    expect([app.currency, getSetting(app.db(), 'ai'), app.replacing()]).toEqual([
      'USD',
      undefined,
      false,
    ]);
    expect(app.generation()).toBe(generation + 1);
    expect([language.get('p2c.language'), dataCurrency(), appLanguage()]).toEqual([
      'en',
      'USD',
      'en',
    ]);
    expect(startOver.languageStored()).toBe(true);

    // The new database is the one that saves now.
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    const next = await openDatabase({ bytes: saves.at(-1) });
    expect([getCurrency(next), teamNames(next)]).toEqual(['USD', ['Sao Mai', 'Seed 27/09/2026']]);
  });

  it('refuses as Nạp lại does while the last save failed, backing nothing up', async () => {
    const { app, events, failSave, shown } = await onFile();
    failSave();
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();

    await expect(app.startOver()).rejects.toSatisfy(isUnsavedChangesError);
    expect(events).toEqual(['save']);
    expect([shown, app.replacing(), app.startingOver()]).toEqual([[], false, undefined]);
    // Refused, it holds nothing: Nạp lại refuses for the save, as before it.
    await expect(app.reloadDemoData()).rejects.toSatisfy(isUnsavedChangesError);
  });

  it('sets startingOver() before entering the turn and clears it with replacing() when backup is refused (review of PR 1953)', async () => {
    const { app, storage } = await onFile();
    storage.backup = () => Promise.reject(new Error('disk full'));
    const seen: [boolean, boolean][] = [];
    let reloadDuringSettle: Promise<unknown> | undefined;
    const stop = app.saves.subscribe(() => {
      const replacing = app.replacing();
      seen.push([replacing, app.startingOver() !== undefined]);
      if (!replacing && seen.length > 1) {
        stop();
        reloadDuringSettle = app.reloadDemoData().catch((e: unknown) => e);
      }
    });

    const starting = app.startOver();
    expect(app.replacing()).toBe(true);
    expect(app.startingOver()).toBeInstanceOf(Promise);

    await expect(starting).rejects.toThrow('disk full');
    expect([app.replacing(), app.startingOver()]).toEqual([false, undefined]);
    expect(seen).toEqual([
      [true, true],
      [false, false],
    ]);
    expect(await reloadDuringSettle).toEqual(new Error('disk full'));
  });

  it('refuses while the data is replaced, a start over waiting included', async () => {
    const { app } = await onFile();
    const first = app.startOver();
    await expect(app.startOver()).rejects.toMatchObject({ code: 'DATA_REPLACING' });
    await first;
    await expect(app.startOver()).rejects.toMatchObject({ code: 'DATA_REPLACING' });
  });

  it('holds every write while the setup waits; Quay về gives the data back as it was', async () => {
    const { app, events, saves } = await onFile();
    const before = teamNames(app.db());
    const generation = app.generation();
    const startOver = await app.startOver();
    const heard = vi.fn();
    app.subscribe(heard);

    expect(app.replacing()).toBe(true);
    expect(thrownBy(() => app.run((db) => createTeam(db, { name: 'Sao Mai' })))).toMatchObject({
      code: 'DATA_REPLACING',
    });
    startOver.back();
    expect(app.replacing()).toBe(false);
    expect([app.currency, teamNames(app.db()), app.generation()]).toEqual([
      'VND',
      before,
      generation,
    ]);
    // The screens read again, the card of the data file its newest backup: the one just made.
    expect(heard).toHaveBeenCalledOnce();
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    expect(events).toEqual(['backup', 'save']);

    // Gone back, the setup writes nothing.
    await expect(
      startOver.setup.finish({ language: 'vi', currency: 'VND', source: { kind: 'blank' } }),
    ).rejects.toThrow('START_OVER_ENDED');
    expect(saves).toHaveLength(1);
  });

  it('keeps the data and the setup when the new file cannot be written; Quay về has nothing to save', async () => {
    const { app, saves, failSave } = await onFile();
    const before = teamNames(app.db());
    const startOver = await app.startOver();
    failSave();

    await expect(
      startOver.setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } }),
    ).rejects.toEqual(new Error('disk full'));
    expect([app.currency, app.replacing(), app.saves.status()]).toEqual([
      'VND',
      true,
      expect.objectContaining({ saving: false, failed: false }),
    ]);

    startOver.back();
    await app.saves.flush();
    expect(saves).toEqual([]);
    // The data in use saves again, never the new database that opened for the write refused.
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    const file = await openDatabase({ bytes: saves.at(-1) });
    expect([getCurrency(file), teamNames(file)]).toEqual([
      'VND',
      [...before, 'Sao Mai'].sort(byName),
    ]);
  });

  it('opens the new data before writing it: refused to open, the file and the data are as they were (review of PR 1889)', async () => {
    const { app, events, saves } = await onFile();
    const before = teamNames(app.db());
    const startOver = await app.startOver();
    const { openDatabase: open } = await vi.importActual<typeof import('@p2c/db')>('@p2c/db');
    vi.mocked(openDatabase).mockImplementation((options) =>
      options?.persist ? Promise.reject(new Error('out of memory')) : open(options),
    );
    try {
      await expect(
        startOver.setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } }),
      ).rejects.toThrow('out of memory');
    } finally {
      vi.mocked(openDatabase).mockImplementation(open);
    }
    expect(events).toEqual(['backup']);
    expect([app.currency, app.replacing(), app.saves.status().failed]).toEqual([
      'VND',
      true,
      false,
    ]);

    startOver.back();
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    const file = await openDatabase({ bytes: saves.at(-1) });
    expect([getCurrency(file), teamNames(file)]).toEqual([
      'VND',
      [...before, 'Sao Mai'].sort(byName),
    ]);
  });

  it('reads the currency of the new data before writing it: unread, the file and the data are as they were (review of PR 2001)', async () => {
    const { app, events, saves } = await onFile();
    const before = app.db();
    const names = teamNames(before);
    const generation = app.generation();
    const startOver = await app.startOver();

    const unread = await refusedOutOfMemory(() =>
      startOver.setup.finish({ language: 'en', currency: 'USD', source: { kind: 'blank' } }),
    );
    expect(events).toEqual(['backup']);
    expect(app.db()).toBe(before);
    expect([app.currency, app.generation(), app.replacing()]).toEqual(['VND', generation, true]);
    expect(() => unread.sqlite.exec('SELECT 1')).toThrow();

    startOver.back();
    app.run((db) => createTeam(db, { name: 'Sao Mai' }));
    await app.saves.idle();
    const file = await openDatabase({ bytes: saves.at(-1) });
    expect([getCurrency(file), teamNames(file)]).toEqual([
      'VND',
      [...names, 'Sao Mai'].sort(byName),
    ]);
  });

  it('refuses Nạp lại, Nhập backup and Dọn sạch from its call until Quay về: nothing backed up, saved or replaced (review of PR 1889)', async () => {
    const { app, events, saves, storage } = await onFile();
    const before = teamNames(app.db());
    const generation = app.generation();
    const backup = await app.readBackup(exportBackup(app.db()));
    const refused = async () => {
      for (const replace of [
        () => app.reloadDemoData(),
        () => app.importBackup(backup),
        () => app.purgeTrash(),
      ]) {
        await expect(replace()).rejects.toMatchObject({ code: 'DATA_REPLACING' });
      }
    };
    const held = holdBackup(storage);

    const starting = app.startOver();
    await held.started;
    await refused();
    held.release();
    const startOver = await starting;
    await refused();
    await app.saves.flush();

    expect([events, saves]).toEqual([['backup'], []]);
    expect([teamNames(app.db()), app.generation()]).toEqual([before, generation]);
    startOver.back();
    await expect(app.purgeTrash()).resolves.toMatchObject({ backup: expect.any(String) });
  });

  it('tells the save queue of Bắt đầu: closing the window waits for the file and the language stored with it (review of PR 1889)', async () => {
    const { app, events, storage, language } = await onFile();
    const startOver = await app.startOver();
    const held = holdSaves(storage);

    const finishing = startOver.setup.finish({
      language: 'en',
      currency: 'USD',
      source: { kind: 'blank' },
    });
    let stored: string | undefined | false = false;
    const flushing = app.saves.flush().then(() => (stored = language.get('p2c.language')));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect([stored, app.saves.status().saving]).toEqual([false, true]);

    held.release();
    await Promise.all([finishing, flushing]);
    expect([stored, events]).toEqual(['en', ['backup', 'save']]);
  });

  it('says when this machine could not store the language: the app opens in it for this run (review of PR 1889)', async () => {
    const { app, saves } = await onFile({
      languageStorage: () => ({
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      }),
    });
    const startOver = await app.startOver();

    await startOver.setup.finish({ language: 'en', currency: 'VND', source: { kind: 'blank' } });
    expect([startOver.languageStored(), saves.length, app.currency, appLanguage()]).toEqual([
      false,
      1,
      'VND',
      'en',
    ]);
  });

  it('updates status().lastSave to the new file time and size when drawn in the page (review of PR 1953)', async () => {
    let now = new Date(2026, 8, 30, 10, 0, 0);
    const { app, saves, failSave } = await onFile({
      clock: () => now,
      languageStorage: () => ({
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      }),
    });
    app.run((db) => putSetting(db, 'ai', { pad: 'x'.repeat(10_000) }));
    await app.saves.idle();
    const oldSave = app.saves.status().lastSave;
    expect(oldSave?.at).toEqual(now);

    const startOver = await app.startOver();
    now = new Date(2026, 8, 30, 10, 5, 0);
    failSave();
    await expect(
      startOver.setup.finish({ language: 'en', currency: 'VND', source: { kind: 'blank' } }),
    ).rejects.toThrow('disk full');
    expect(app.saves.status().lastSave).toBe(oldSave);

    const listener = vi.fn();
    app.saves.subscribe(listener);
    await startOver.setup.finish({ language: 'en', currency: 'VND', source: { kind: 'blank' } });
    const written = saves.at(-1)!;
    expect(written.byteLength).not.toBe(oldSave!.size);
    expect(startOver.languageStored()).toBe(false);
    expect(app.saves.status().lastSave).toEqual({ at: now, size: written.byteLength });
    expect(listener).toHaveBeenCalled();
  });

  it('web mode: nothing to back up, the new data in the page', async () => {
    const app = await openAppData({ today: () => TODAY, seed: fakeSeed });
    const startOver = await app.startOver();
    expect(startOver.backup).toBeUndefined();

    await startOver.setup.finish({ language: 'en', currency: 'EUR', source: { kind: 'blank' } });
    expect([app.currency, teamNames(app.db()), app.hasFile, app.saves.status().lastSave]).toEqual([
      'EUR',
      [],
      false,
      undefined,
    ]);
  });
});
