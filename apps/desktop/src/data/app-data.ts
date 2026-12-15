/**
 * Opens the app database at startup (ADR-0016, spec §5). The exe passes a storage port backed by
 * the Rust file commands; web mode passes none and keeps the database in memory. A new database
 * (first start of the exe, every start of web mode) gets the simulated data (spec §7).
 */
import {
  countRecords,
  DbError,
  exportBackup,
  getCurrency,
  getSetting,
  importBackup,
  MAX_BACKUP_BYTES,
  openDatabase,
  purgeTrash,
  putSetting,
  seedDemoData,
  type Database,
  type PurgePlan,
  type RecordCounts,
} from '@p2c/db';
import {
  addDays,
  daysBetween,
  fromLocalDate,
  localFileStamp,
  type CalendarDate,
  type CurrencyCode,
} from '@p2c/domain';
import { createAppAi, type AppAi, type AppAiOptions } from './ai-analysis';
import { notify } from './listeners';
import { createPersistQueue, type PersistQueue } from './persist-queue';
import { readTables, type Tables } from './tables';

export { countRecords, type RecordCounts };

/** Where the database file lives. */
export interface StoragePort {
  /** The saved file, or `undefined` on first start. */
  load(): Promise<Uint8Array | undefined>;
  save(bytes: Uint8Array): Promise<void>;
  /**
   * Copies the saved file into `backups\`; returns the backup's file name. Called at startup once
   * the stored file opened, and before the data is replaced.
   */
  backup(): Promise<string>;
  /**
   * Writes a `.p2cbackup` or `.xlsx` file into `exports\` (never over an earlier one); returns its
   * path.
   */
  writeExport(name: string, bytes: Uint8Array): Promise<string>;
  /** The name of the newest file in `backups\`; `undefined` when there is none. */
  latestBackup(): Promise<string | undefined>;
  /** Shows `exports\` or `backups\` in Explorer, in Finder on macOS. */
  openFolder(kind: DataFolder): Promise<void>;
  /**
   * The data folder of this run, which depends on the platform and the mode (ADR-0019 §2): asked
   * once the file opened, so Rust has chosen it already, and by the startup page when it did not,
   * which fails when Rust cannot choose it (`startupFolder`).
   */
  dataFolder(): Promise<string>;
}

/** The folders of the data folder that Settings → Data opens. */
export type DataFolder = 'exports' | 'backups';

export interface ExportedBackup {
  /** `project2c-YYYYMMDD-HHMM.p2cbackup`, local time. */
  readonly name: string;
  readonly text: string;
  /** Bytes in the file. */
  readonly size: number;
  /**
   * Where the exe wrote the file, with a `-n` suffix when `name` was taken; `undefined` in web
   * mode, where the screen downloads `text`.
   */
  readonly path: string | undefined;
}

/** A backup file read and checked, waiting for the user to confirm the import. */
export interface BackupPreview {
  readonly exportedAt: string;
  readonly schemaVersion: number;
  readonly counts: RecordCounts;
  /** The database the import swaps in, already migrated to this app's schema version. */
  readonly bytes: Uint8Array;
}

/** What Dọn sạch Thùng rác deleted and kept (mockup 11j), and the backup made before. */
export interface PurgedTrash extends PurgePlan {
  /** The backup's file name; `undefined` in web mode. */
  readonly backup: string | undefined;
}

export interface AppData {
  /** The open database; `reloadDemoData` replaces it, see `subscribe`. */
  db(): Database;
  /**
   * The currency of the data (ADR-0018 §2), read once it opened: the same for the whole run, as
   * Nạp lại keeps it and an import refuses a file in another one.
   */
  readonly currency: CurrencyCode;
  /**
   * Called whenever the data changes (`run`, `reloadDemoData`, `importBackup`, `purgeTrash`);
   * returns the unsubscribe function. A listener that throws is reported as a bug, and the others
   * are still called.
   */
  subscribe(listener: () => void): () => void;
  /** Grows with every change; screens re-read the database when it does. */
  revision(): number;
  /**
   * Grows each time the data is replaced (`reloadDemoData`, `importBackup`); a replace that fails
   * leaves it. Work that saves after an `await` compares it to drop what it took from other data,
   * even when the IDs are alike (DR5-36).
   */
  generation(): number;
  /**
   * True from the call of `reloadDemoData` / `importBackup` / `purgeTrash` until the last one called
   * ends: `run` refuses every write meanwhile (S2-2), and an AI answer that comes then is dropped
   * (S2-3).
   */
  replacing(): boolean;
  /**
   * The tables of the current revision, shared by every screen: each is read when first asked for
   * and kept until the data changes, so moving between screens reads nothing again.
   */
  tables(): Tables;
  /**
   * Runs a command of `@p2c/db` and, when it succeeds, tells the screens to re-read. Screens write
   * only through this; a rejected command changed nothing and rethrows its `DbError`. While the data
   * is replaced it runs nothing and throws `DATA_REPLACING`.
   */
  run<T>(command: (db: Database) => T): T;
  /**
   * True in the exe (saved to a file, backed up), which has a data folder; false in web mode (in
   * memory only). Follows `folder`.
   */
  readonly hasFile: boolean;
  /**
   * The data folder of the exe (`StoragePort.dataFolder`), the same for the whole run; `undefined`
   * in web mode.
   */
  readonly folder: string | undefined;
  /**
   * The saves of the database file, and the one store of the save state (`status()`). A replace
   * counts as saving from its call until it ends, the new data saved or the replace refused. Web
   * mode saves nothing, so it never fails.
   */
  readonly saves: PersistQueue;
  /**
   * The app's day ("hôm nay"), also the anchor day of new simulated data. Screens read it through
   * `useToday`, which re-renders them when the day changes.
   */
  today(): CalendarDate;
  /**
   * Settings → Data: replaces everything with new simulated data anchored today. The exe first
   * saves pending changes and backs the file up; resolves to the day the data is anchored on and
   * the backup's file name (`undefined` in web mode). Rejects with `RELOAD_UNSAVED_CHANGES`
   * while the last save failed.
   */
  reloadDemoData(): Promise<{ anchor: CalendarDate; backup: string | undefined }>;
  /** The current live records, for the import and reload confirmations (10a, 10c). */
  counts(): RecordCounts;
  /**
   * Settings → Data: everything as a `.p2cbackup` file; the exe writes it into `exports\`. Rejects
   * with `BACKUP_TOO_LARGE`, writing nothing, over the size an import reads (DR6-179).
   */
  exportBackup(): Promise<ExportedBackup>;
  /**
   * Báo cáo → Xuất Excel: the exe writes the file into `exports\` (with a `-n` suffix when `name`
   * is taken) and resolves to its path; web mode resolves to `undefined` and the screen downloads it.
   */
  exportFile(name: string, bytes: Uint8Array): Promise<string | undefined>;
  /**
   * Reads and checks a backup file without touching the current data. Rejects with the `DbError`
   * `BACKUP_INVALID`, `SCHEMA_TOO_NEW` or `BACKUP_CURRENCY_MISMATCH` (a file in another currency
   * than `currency`).
   */
  readBackup(text: string): Promise<BackupPreview>;
  /**
   * Replaces everything with a read backup (D5), exactly as `reloadDemoData` does. Replaces run one
   * at a time, in the order they are called (S2-1).
   */
  importBackup(backup: BackupPreview): Promise<string | undefined>;
  /**
   * Thùng rác → Dọn sạch (spec Phase 6 TR-11): in turn with the replaces, saves what is pending and
   * backs the file up, as they do, then purges the trash of the same database (`generation` stays,
   * so an AI answer for a live customer still saves). Rejects with `RELOAD_UNSAVED_CHANGES` while
   * the last save failed, else with the backup's or the purge's error, the data unchanged.
   */
  purgeTrash(): Promise<PurgedTrash>;
  /** The newest automatic backup's file name; `undefined` in web mode or when there is none. */
  latestBackup(): Promise<string | undefined>;
  /** Shows a data folder in Explorer; does nothing in web mode. */
  openFolder(kind: DataFolder): Promise<void>;
  /** The AI of the app: one runner for every AI button (spec Phase 5 P5). */
  readonly ai: AppAi;
}

export interface OpenAppDataOptions {
  readonly storage?: StoragePort;
  /** Where sql.js finds its wasm file in the browser. */
  readonly locateFile?: (file: string) => string;
  /**
   * Pins the day the app opens on (e2e, demo); the clock moves it on from there. Unpinned, the
   * app's day is the clock's local calendar day.
   */
  readonly today?: () => CalendarDate;
  /**
   * Writes the simulated data of `currency` into a new database (ADR-0018 §8: the Vietnamese set
   * in VND, the English set in the currencies with cents); tests pass a small stand-in.
   */
  readonly seed?: (db: Database, anchorDate: CalendarDate, currency: CurrencyCode) => void;
  /**
   * The currency of the simulated data a new database opens at startup: web mode's `?demo=` (e2e,
   * `pnpm dev:web`), VND when not given. A saved file opens in its own; Nạp lại keeps the one of
   * the data open (ADR-0018 §7).
   */
  readonly demoCurrency?: CurrencyCode;
  /**
   * The simulated data of a day and a currency already seeded into a database file (e2e, DR-79): a
   * new database at startup opens it instead of seeding; `undefined` seeds. Settings → Nạp lại
   * always seeds.
   */
  readonly snapshot?: (
    day: CalendarDate,
    currency: CurrencyCode,
  ) => Promise<Uint8Array | undefined>;
  /** Local time for export file names and the last save; tests pin it. */
  readonly clock?: () => Date;
  /** The AI: the exe passes Rust's OpenCode commands; left out, only the Mock runs. */
  readonly ai?: AppAiOptions;
}

const UNSAVED_CHANGES = 'RELOAD_UNSAVED_CHANGES';

/** The refusal of `reloadDemoData` / `importBackup` / `purgeTrash` while the last save failed. */
export const isUnsavedChangesError = (error: unknown): boolean =>
  error instanceof Error && error.message === UNSAVED_CHANGES;

const STARTUP_BACKUP_FAILED = 'STARTUP_BACKUP_FAILED';

/**
 * The refusal to start when the stored file opened but could not be backed up (disk full,
 * `backups\` read-only): the file itself is fine. The storage's error is the `cause`.
 */
export const isStartupBackupError = (error: unknown): error is Error =>
  error instanceof Error && error.message === STARTUP_BACKUP_FAILED;

const DATA_DAMAGED = 'DATA_DAMAGED';

/**
 * The refusal to start when the stored file opened but `PRAGMA integrity_check` finds it damaged
 * inside (DR6-06, DR6-73): nothing was backed up or saved. The first damage found is the `cause`.
 */
export const isDamagedDataError = (error: unknown): error is Error =>
  error instanceof Error && error.message === DATA_DAMAGED;

/**
 * Refuses the stored file damaged inside, checked as it was stored, before any migration: one that
 * rebuilds a table would drop the damage of the old one from a later check, and the damaged file
 * would still become the newest backup (DR-51). `integrity_check` reads the whole file (≈ 90 ms on
 * the load data): a damaged page, or an index out of step with its table, may well leave every
 * table the app reads at startup readable.
 */
function refuseDamaged(db: Database): void {
  const [damage] = db.integrityCheck();
  if (damage !== undefined) throw new Error(DATA_DAMAGED, { cause: damage });
}

/** The `settings` row of Settings → AI (spec Phase 5 §4.1). */
const AI_SETTINGS = 'ai';

/** A stored JSON value, or `undefined` when there is none or it is broken (read as the defaults). */
function parseJson(json: string | undefined): unknown {
  if (json === undefined) return undefined;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return undefined;
  }
}

/** The same seed on every machine: the same day gives the same data (spec §7). */
const DEMO_SEED = 1;

/** The measure of each file save, and how many the app's timeline keeps at most. */
const SAVE_MEASURE = 'p2c:db-save';
const MAX_SAVE_MEASURES = 50;

export const seedDemo = (db: Database, anchorDate: CalendarDate, currency: CurrencyCode): void =>
  seedDemoData(db, { anchorDate, seed: DEMO_SEED, currency });

export async function openAppData(options: OpenAppDataOptions = {}): Promise<AppData> {
  const {
    storage,
    locateFile,
    seed = seedDemo,
    demoCurrency = 'VND',
    snapshot,
    clock = () => new Date(),
  } = options;
  // A pinned day is the day the app opened on; the clock moves it on from there, so an app left
  // open past midnight (e2e: `page.clock`) reaches the next day as an unpinned one does (T-126).
  const opened = fromLocalDate(clock());
  const pinned = options.today;
  const dayAt = (at: Date) =>
    pinned ? addDays(pinned(), daysBetween(opened, fromLocalDate(at))) : fromLocalDate(at);
  const today = () => dayAt(clock());
  // The database's clock keeps the app's day, so its "from today on" checks agree with the screens
  // when e2e pins the day; the time of day is the clock's. One reading of the clock, so a day and
  // a time read either side of midnight never meet; unpinned, it is the clock itself.
  const now = pinned
    ? () => {
        const at = new Date(clock());
        const day = dayAt(at);
        at.setFullYear(day.year, day.month - 1, day.day);
        return at;
      }
    : clock;
  // The stored file is backed up only once it opened and passed its check, before any migration
  // (a file damaged inside never becomes the newest backup, DR-51, DR6-06); saves wait for that
  // copy, so the migration's save never lands first, and nothing is saved when the check or the
  // copy fails (the app then does not start). A failed save keeps the storage's error as it came
  // (DR6-07). Only a database with storage saves (`persist` of `open`, `openFrom`): web mode keeps
  // the queue for its status alone, so nothing here checks for storage (DR6-163).
  let backedUp = Promise.resolve();
  const saves = createPersistQueue(async (bytes) => {
    await backedUp;
    const start = performance.now();
    await storage!.save(bytes);
    // Read by the perf probe (e2e/perf): "lưu DB" of spec Phase 6 §5.2. Cleared once there are
    // MAX_SAVE_MEASURES, so a long session does not pile them up (review of PR 572) and their count
    // still changes with every save, which the probe waits for.
    if (performance.getEntriesByName(SAVE_MEASURE, 'measure').length >= MAX_SAVE_MEASURES) {
      performance.clearMeasures(SAVE_MEASURE);
    }
    performance.measure(SAVE_MEASURE, { start });
  }, clock);
  // Only the current database saves: one replaced by `reloadDemoData` must never save again, or a
  // late write to it would overwrite the file with the old data. `current` moves only once the
  // new database opened, so a failed open leaves the current one saving. While `opening`, the new
  // one saves its migration; the current one has nothing to save, as `run` refuses every write
  // while the data is replaced (S2-2), and replaces never overlap (S2-1).
  let opens = 0;
  let current = 0;
  let opening: number | undefined;
  // `migrated`: the migration saved it while it opened, the only save then.
  const open = async (bytes: Uint8Array, check?: (db: Database) => void) => {
    const mine = ++opens;
    opening = mine;
    let migrated = false;
    try {
      const db = await openDatabase({
        bytes,
        // Web mode skips exporting the file after every transaction: nothing would keep it.
        persist: storage
          ? (snapshot) => {
              if (mine === opening) migrated = true;
              if (mine === current || mine === opening) saves.persist(snapshot);
            }
          : undefined,
        locateFile,
        now,
        check,
      });
      current = mine;
      return { db, migrated };
    } finally {
      if (opening === mine) opening = undefined;
    }
  };

  // Seeded apart and saved as one file: the saved file never holds a half-built database.
  // `currency` picks the sample set and is the currency of the data, which the seed writes
  // (ADR-0018 §7, §8): web mode's own at startup, the one of the data it replaces on Nạp lại. Its
  // key is not written again here: the data seeded at startup stays the very data of the e2e
  // snapshot, its `settings` row included (seeded-snapshot.spec.ts). `aiSettings` is the stored
  // JSON of Settings → AI, carried over as it is.
  const demoData = async (
    anchor: CalendarDate,
    currency: CurrencyCode,
    aiSettings?: string,
  ): Promise<Uint8Array> => {
    const db = await openDatabase({ locateFile, now });
    try {
      const start = performance.now();
      seed(db, anchor, currency);
      // Read by the e2e check of #64 (under 5 s in the browser).
      performance.measure('p2c:demo-seed', { start });
      const carried = parseJson(aiSettings);
      if (carried !== undefined) putSetting(db, AI_SETTINGS, carried);
      return db.export();
    } finally {
      db.sqlite.close();
    }
  };

  // Saves the database as it opened, migrated: never the bytes it was opened from (DR6-08), and
  // once, as a migration saved it already (review of PR 620).
  const openFrom = async (bytes: Uint8Array): Promise<Database> => {
    const { db, migrated } = await open(bytes);
    if (storage && !migrated) saves.persist(db.export());
    return db;
  };
  const openNew = async (
    anchor: CalendarDate,
    currency: CurrencyCode,
    aiSettings?: string,
  ): Promise<Database> => openFrom(await demoData(anchor, currency, aiSettings));

  const stored = await storage?.load();
  const folder = await storage?.dataFolder();
  let db: Database;
  if (stored && storage) {
    let release!: () => void;
    backedUp = new Promise<void>((resolve) => (release = resolve));
    ({ db } = await open(stored, refuseDamaged));
    try {
      await storage.backup();
    } catch (cause) {
      throw new Error(STARTUP_BACKUP_FAILED, { cause });
    }
    release();
  } else {
    const ready = await snapshot?.(today(), demoCurrency);
    db = ready ? await openFrom(ready) : await openNew(today(), demoCurrency);
  }
  const currency = getCurrency(db);
  const listeners = new Set<() => void>();
  let revision = 0;
  let generation = 0;
  let tables: Tables | undefined;
  const changed = () => {
    revision++;
    tables = undefined;
    // A listener's bug must not make `run` throw for a command it wrote (DR6-140).
    notify(listeners, console.error);
  };

  // Settings → Data replaces everything (reload, import), Thùng rác purges (TR-11): save what is
  // pending, back the file up, then change the data. A failed save would leave changes out of the
  // backup, so it refuses instead. One at a time, in call order (S2-1); from the call until the
  // last one ends, writes are refused (S2-2), so the backup holds every change and the old
  // database saves nothing after it. Exports are not queued: each reads the database once, with no
  // `await` in between (S2-5). Each counts as saving until it ends: the new data is saved by then,
  // so closing the window waits for it (S2-6, review of PR 125).
  let replacing = 0;
  let replaces = Promise.resolve();
  const inTurn = <T>(change: (backup: string | undefined) => T | Promise<T>): Promise<T> => {
    replacing++;
    const turn = replaces.then(async () => change(await backUp())).finally(() => replacing--);
    replaces = turn.then(
      () => undefined,
      () => undefined,
    );
    saves.track(turn);
    return turn;
  };

  const backUp = async (): Promise<string | undefined> => {
    await saves.idle();
    if (saves.failed()) throw new Error(UNSAVED_CHANGES);
    return storage?.backup();
  };

  const replace = (next: () => Promise<Database>): Promise<string | undefined> =>
    inTurn(async (backup) => {
      const previous = db;
      db = await next();
      generation++;
      changed();
      // Frees its WASM memory only after the subscribers heard of the new database (`changed()`
      // above: the order the tests hold), and one task later so a render they scheduled has run.
      // That task is a margin no test holds: a render reads `db()`, already the new one (J5,
      // accepted). A write to the old database is never saved (`current`); once it is closed, one
      // throws. So callers must not keep a `db` across an `await`: read it again through `db()` /
      // `run` instead.
      await new Promise((resolve) => setTimeout(resolve, 0));
      previous.sqlite.close();
      return backup;
    });

  const run = <T>(command: (db: Database) => T): T => {
    if (replacing > 0) throw new DbError('DATA_REPLACING');
    const result = command(db);
    changed();
    return result;
  };

  return {
    db: () => db,
    currency,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    revision: () => revision,
    generation: () => generation,
    replacing: () => replacing > 0,
    tables: () => (tables ??= readTables(db)),
    run,
    hasFile: folder !== undefined,
    folder,
    saves,
    today,
    async reloadDemoData() {
      // The day is read once the backup is done, so the data and the message name the same day
      // even when the dialog or the backup ran past midnight (DR-30).
      // Settings → AI belong to the machine, not to the simulated data: the new data keeps them
      // (DR5-50). It keeps the currency of the data too, in the sample set of that currency
      // (ADR-0018 §7, §8). An import takes the backup's AI settings instead (§4.1).
      let anchor!: CalendarDate;
      const backup = await replace(() =>
        openNew((anchor = today()), currency, getSetting(db, AI_SETTINGS)),
      );
      return { anchor, backup };
    },
    counts: () => countRecords(db),
    async exportBackup() {
      const name = `project2c-${localFileStamp(clock())}.p2cbackup`;
      const text = exportBackup(db);
      const bytes = new TextEncoder().encode(text);
      // In bytes, as the import measures the chosen file (10b): no machine would read a bigger one.
      if (bytes.byteLength > MAX_BACKUP_BYTES) {
        throw new DbError('BACKUP_TOO_LARGE', { limitMb: MAX_BACKUP_BYTES / 1024 / 1024 });
      }
      const path = await storage?.writeExport(name, bytes);
      return { name, text, size: bytes.byteLength, path };
    },
    exportFile: (name, bytes) => storage?.writeExport(name, bytes) ?? Promise.resolve(undefined),
    async readBackup(text) {
      // The app's day, as the commands check theirs (DR-86); the currency of the data (ADR-0018 §7).
      const imported = await importBackup(text, { locateFile, now, expectedCurrency: currency });
      try {
        return {
          exportedAt: imported.exportedAt,
          schemaVersion: imported.schemaVersion,
          counts: countRecords(imported.db),
          bytes: imported.db.export(),
        };
      } finally {
        imported.db.sqlite.close();
      }
    },
    importBackup: (backup) => replace(() => openFrom(backup.bytes)),
    // The same database, purged in one transaction: a refused purge throws having changed nothing.
    purgeTrash: () =>
      inTurn((backup) => {
        const purged = purgeTrash(db);
        changed();
        return { ...purged, backup };
      }),
    latestBackup: () => storage?.latestBackup() ?? Promise.resolve(undefined),
    openFolder: (kind) => storage?.openFolder(kind) ?? Promise.resolve(),
    ai: createAppAi(
      {
        read: () => getSetting(db, AI_SETTINGS),
        write: (settings) => run((d) => putSetting(d, AI_SETTINGS, settings)),
      },
      options.ai,
    ),
  };
}
