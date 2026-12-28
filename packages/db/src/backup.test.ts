import { calendarDate, maxTarget, normalizeNote, normalizeText } from '@p2c/domain';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { listAppointments, recordMeetingOutcome, scheduleAppointment } from './appointments';
import {
  BACKUP_FORMAT,
  backupTooLarge,
  exportBackup,
  importBackup,
  leastBackupBytes,
  MAX_BACKUP_BYTES,
  MAX_BACKUP_MB,
} from './backup';
import {
  createCustomer,
  listCustomers,
  softDeleteCustomer,
  updateCustomerProfile,
} from './customers';
import { openDatabase, type Database } from './database';
import { DbError } from './errors';
import { addKycNote, recordKycNote } from './kyc';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './migrations';
import {
  cancelPolicy,
  issuePolicy,
  listPolicies,
  softDeletePolicy,
  submitPolicy,
} from './policies';
import { seedDemoData } from './seed';
import { getCurrency, getSetting, putSetting } from './settings';
import {
  createPerson,
  createTeam,
  listTeams,
  listTeamTargets,
  restoreTeam,
  setTeamTarget,
  softDeleteTeam,
  updateTeam,
} from './team';
import { byId, clockSetBack, d, setup } from './test-support';

const SLOW = 60_000;
const EXPORTED_AT = new Date(Date.UTC(2026, 8, 30, 7, 45, 0));
const exportClock = () => EXPORTED_AT;
const STAMP = EXPORTED_AT.toISOString();

interface BackupJson {
  format: string;
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, Record<string, unknown>[]>;
}

/**
 * A small database: one team, two REs, a TL, a live customer with a birth year, an appointment, a
 * policy and a KYC note, and a soft-deleted customer — a row in every table a value check reads.
 */
async function small() {
  const { db, rm } = await setup();
  const date = calendarDate(2026, 9, 1);
  const lan = createCustomer(db, {
    name: 'Lan',
    rmId: rm.id,
    stage: 'N3',
    date,
    birthDate: { year: 1984 },
  });
  scheduleAppointment(db, {
    customerId: lan.id,
    rmId: rm.id,
    date: calendarDate(2026, 9, 3),
    time: '09:30',
    triggerType: 'REFERRAL',
  });
  submitPolicy(db, {
    customerId: lan.id,
    rmId: rm.id,
    submittedDate: date,
    submittedFyp: 20_000_000,
  });
  recordKycNote(db, lan.id, {
    text: 'Hai con',
    date,
    facts: [{ field: 'childrenCount', value: 2 }],
  });
  const gone = createCustomer(db, {
    name: 'Minh',
    rmId: rm.id,
    stage: 'N4',
    date: calendarDate(2026, 9, 2),
  });
  softDeleteCustomer(db, gone.id);
  return db;
}

async function smallBackup(): Promise<BackupJson> {
  return JSON.parse(exportBackup(await small())) as BackupJson;
}

/** `backup` with its currency key written as `valueJson` (JSON as stored), or left out (null). */
function withCurrencyJson(backup: BackupJson, valueJson: string | null): BackupJson {
  const others = backup.tables.settings!.filter((row) => row.key !== 'currency');
  const key = { key: 'currency', value_json: valueJson, updated_at: STAMP };
  return {
    ...backup,
    tables: { ...backup.tables, settings: valueJson === null ? others : [...others, key] },
  };
}

const inCurrency = (backup: BackupJson, currency: string) =>
  withCurrencyJson(backup, JSON.stringify(currency));

async function codeOfImport(text: string): Promise<string | undefined> {
  const error = await importBackup(text).catch((e: unknown) => e);
  if (error instanceof DbError) return error.code;
  throw new Error(`expected a DbError, got ${String(error)}`);
}

describe('exportBackup', () => {
  it('writes the envelope with fixed keys and every table except the migration log', async () => {
    const backup = await smallBackup();

    expect(Object.keys(backup)).toEqual(['format', 'schemaVersion', 'exportedAt', 'tables']);
    expect(backup.format).toBe(BACKUP_FORMAT);
    expect(backup.schemaVersion).toBe(LATEST_SCHEMA_VERSION);
    expect(Object.keys(backup.tables)).toEqual([
      'ai_analyses',
      'appointment_coordinators',
      'appointments',
      'customers',
      'kyc_facts',
      'kyc_notes',
      'kyc_versions',
      'people',
      'policies',
      'settings',
      'stage_transitions',
      'team_targets',
      'teams',
    ]);
  });

  it('keeps soft-deleted rows, sorts each table by id and writes columns in table order', async () => {
    const backup = await smallBackup();
    const customers = backup.tables.customers!;

    expect(customers.map((c) => c.name).sort()).toEqual(['Lan', 'Minh']);
    expect(customers.filter((c) => c.deleted_at !== null)).toHaveLength(1);
    const ids = customers.map((c) => String(c.id));
    expect(ids).toEqual([...ids].sort());
    expect(Object.keys(customers[0]!)).toEqual([
      'id',
      'code',
      'name',
      'rm_id',
      'birth_date',
      'gender',
      'stage',
      'created_at',
      'updated_at',
      'deleted_at',
    ]);
  });

  // CX-B9: the fixtures above insert rows in id order, where the primary key and rowid agree.
  it('sorts each table by its primary key, not by the order the rows went in', async () => {
    // A clock running backwards gives every new row an id below the ones before it: put in place
    // of the database clock, which never goes back (DR6-178).
    let clock = Date.UTC(2026, 8, 26, 11, 0, 0);
    const db = await openDatabase();
    db.now = () => new Date((clock -= 1000));
    const team = createTeam(db, { name: 'Sao Mai' });
    const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
    const tl = createPerson(db, { name: 'Hà', role: 'TL', teamId: team.id });
    const is = createPerson(db, { name: 'Tâm', role: 'IS', teamId: null });
    const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N3', date: d(1, 9) });
    const book = (coordinatorId: string) =>
      scheduleAppointment(db, {
        customerId: lan.id,
        rmId: rm.id,
        date: d(3, 9),
        triggerType: 'REFERRAL',
        coordinatorIds: [coordinatorId],
      }).id;
    const first = book(is.id);
    const second = book(tl.id);

    const backup = JSON.parse(exportBackup(db)) as BackupJson;
    const inserted = db.sqlite.exec('SELECT id FROM people ORDER BY rowid')[0]!.values.flat();
    expect(inserted).toEqual([rm.id, tl.id, is.id]);
    expect(backup.tables.people!.map((p) => p.id)).toEqual([is.id, tl.id, rm.id]);
    expect(
      backup.tables.appointment_coordinators!.map((c) => [c.appointment_id, c.person_id]),
    ).toEqual([
      [second, tl.id],
      [first, is.id],
    ]);
  });

  it('stamps the export time from the database clock', async () => {
    const db = await openDatabase({ now: exportClock });
    // The migrations took the clock's instant, which the database clock never gives twice (DR6-178).
    expect((JSON.parse(exportBackup(db)) as BackupJson).exportedAt).toBe(
      '2026-09-30T07:45:00.001Z',
    );
  });
});

// ADR-0020, decision 2: an export refuses by this number before it builds the file, so a number over
// the file's own bytes would refuse a file the limit lets through (DR6-179).
describe('leastBackupBytes', () => {
  const bytesOf = (db: Database) => new TextEncoder().encode(exportBackup(db)).byteLength;

  it(
    'is at most the bytes of the file, and at least 99 % of them on the simulated data',
    async () => {
      const db = await openDatabase({ now: exportClock });
      seedDemoData(db, { anchorDate: calendarDate(2026, 9, 15), seed: 1 });

      const least = leastBackupBytes(db);

      const real = bytesOf(db);
      expect(least).toBeLessThanOrEqual(real);
      expect(least).toBeGreaterThanOrEqual(real * 0.99);
    },
    SLOW,
  );

  /** What the file has over the number. */
  const over = (db: Database) => bytesOf(db) - leastBackupBytes(db);

  it('holds for a database with no row but its settings', async () => {
    const db = await openDatabase();
    expect(listTeams(db)).toEqual([]);

    expect(over(db)).toBeGreaterThanOrEqual(0);
  });

  it.each([
    ['Vietnamese and an emoji', 'Gặp chị Hường ở Quận 1 🙂', 0],
    ['double quotes', 'Chị nói "để xem"', 2],
    ['a backslash', 'C:\\Hồ sơ', 1],
    ['line breaks and a tab', 'Dòng 1\nDòng 2\r\n\tDòng 3', 4],
    ['control characters', 'a\u0001b\u001f', 10],
  ])('counts a text with %s, short of the file by its escapes only', async (_, note, escapes) => {
    const db = await small();
    const before = over(db);
    expect(before).toBeGreaterThanOrEqual(0);

    db.sqlite.run('UPDATE appointments SET note = ?', [note]);

    expect(JSON.parse(exportBackup(db))).toMatchObject({ tables: { appointments: [{ note }] } });
    expect(over(db) - before).toBe(escapes);
  });

  it.each([null, 0, -1, -1_250_000, maxTarget('VND'), Number.MAX_SAFE_INTEGER])(
    'counts a cell of %s as the file writes it',
    async (value) => {
      const db = await small();
      const before = over(db);

      db.sqlite.run('UPDATE appointments SET expected_case_size = ?', [value]);

      const cell = { expected_case_size: value };
      expect(JSON.parse(exportBackup(db))).toMatchObject({ tables: { appointments: [cell] } });
      expect(over(db)).toBe(before);
    },
  );

  it('counts one more row, deleted too, short of the file by the comma before it only', async () => {
    const db = await small();
    const before = over(db);

    softDeleteTeam(db, createTeam(db, { name: 'Bình Minh' }).id);

    expect(over(db)).toBe(before + 1);
  });
});

describe('importBackup', () => {
  it(
    'seed → export → import → export gives the same file but for the export time',
    async () => {
      const db = await openDatabase({ now: exportClock });
      seedDemoData(db, { anchorDate: calendarDate(2026, 9, 15), seed: 1 });
      const first = exportBackup(db);

      const imported = await importBackup(first, { now: exportClock });

      expect(imported.schemaVersion).toBe(LATEST_SCHEMA_VERSION);
      expect(imported.exportedAt).toBe('2026-09-30T07:45:00.001Z');
      expect(imported.db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
      // But for the export time: the database clock never gives one instant twice (DR6-178).
      const unstamped = (text: string) => text.replace(/"exportedAt":"[^"]*"/, '');
      expect(unstamped(exportBackup(imported.db))).toBe(unstamped(first));
    },
    SLOW,
  );

  it('opens the new database with the given options, leaving the current one alone', async () => {
    const current = await small();
    const before = current.export();
    const persist = vi.fn();

    const { db } = await importBackup(exportBackup(current), { persist });
    db.transaction(() => undefined);

    expect(persist).toHaveBeenCalledTimes(1);
    expect(db).not.toBe(current);
    expect(listCustomers(db).map((c) => c.name)).toEqual(['Lan']);
    expect(current.export()).toEqual(before);
  });

  // T-398 (review of PR #1145): rule 10 reads the day of the import's clock, as the commands do.
  it('takes back the file just exported on a machine clock set back across midnight', async () => {
    const { db, now, lan, setBack } = await clockSetBack();
    setBack();
    updateCustomerProfile(db, lan.id, { gender: 'FEMALE' });

    const { db: imported } = await importBackup(exportBackup(db), { now });

    expect(listCustomers(imported).map((c) => c.gender)).toEqual(['FEMALE']);
  });

  it('refuses a file from a newer app, naming both schema versions', async () => {
    const backup = await smallBackup();
    backup.schemaVersion = LATEST_SCHEMA_VERSION + 1;

    const error = await importBackup(JSON.stringify(backup)).catch((e: unknown) => e);

    expect(error).toMatchObject({
      code: 'SCHEMA_TOO_NEW',
      params: { version: LATEST_SCHEMA_VERSION + 1, supported: LATEST_SCHEMA_VERSION },
    });
  });

  it('loads a file from an older app at its own version, then runs the missing migrations', async () => {
    const old = await openDatabase({ migrations: MIGRATIONS.slice(0, 4) });
    old.sqlite.run(
      `INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', '${STAMP}', '${STAMP}')`,
    );
    const fake = {
      id: LATEST_SCHEMA_VERSION + 1,
      tag: 'fake',
      sql: "ALTER TABLE teams ADD COLUMN motto text DEFAULT 'blue';",
    };

    const imported = await importBackup(exportBackup(old), {
      migrations: [...MIGRATIONS, fake],
    });

    expect(imported.schemaVersion).toBe(4);
    expect(imported.db.schemaVersion()).toBe(fake.id);
    expect(listTeams(imported.db).map((t) => t.name)).toEqual(['Sao Mai']);
    const after = JSON.parse(exportBackup(imported.db)) as BackupJson;
    expect(after.tables.teams).toEqual([
      expect.objectContaining({ id: 't', motto: 'blue' }) as unknown,
    ]);
    expect(
      imported.db.sqlite
        .exec("SELECT name FROM pragma_table_info('appointments')")[0]
        ?.values.slice(-2),
    ).toEqual([['outcome_reviewer_id'], ['expected_case_size_at']]);
  });

  /** Every row as the app writes it now, ids and all; only the export time differs. */
  const unstamped = (text: string) => text.replace(/"exportedAt":"[^"]*"/, '');

  /**
   * `file` as an app before A3 (migration 0015) saved it: the column of the RM is re_id, in its
   * place among the columns. Returns how many rows of each table carry it.
   */
  const withReId = (file: BackupJson) =>
    ['customers', 'appointments', 'policies'].map((table) => {
      file.tables[table] = file.tables[table]!.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [key === 'rm_id' ? 're_id' : key, value]),
        ),
      );
      return file.tables[table].filter((row) => 're_id' in row && !('rm_id' in row)).length;
    });

  /**
   * `file` as an app before B1a (migration 0017) saved it: no cancellation day of a policy. Returns
   * the days it held, none on a file of `small()`.
   */
  const withoutCancelledDate = (file: BackupJson) => {
    const days = file.tables.policies!.map((row) => row.cancelled_date);
    file.tables.policies = file.tables.policies!.map((row) =>
      Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'cancelled_date')),
    );
    return days;
  };

  /**
   * `file` as an app before C3 (migration 0019) saved it: no colour or icon of a team. Returns the
   * ones it held, none on a file of `small()`.
   */
  const withoutTeamStyle = (file: BackupJson) => {
    const styles = file.tables.teams!.map((row) => [row.color, row.icon]);
    file.tables.teams = file.tables.teams!.map((row) =>
      Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'color' && key !== 'icon')),
    );
    return styles;
  };

  /**
   * `file` as an app before D1 (migration 0020) saved it: no stamp of a case size, no KPI tháng.
   * Returns the stamps and the KPI it held, a stamp of none and no KPI on a file of `small()`.
   */
  const withoutForecast = (file: BackupJson) => {
    const stamps = file.tables.appointments!.map((row) => row.expected_case_size_at);
    file.tables.appointments = file.tables.appointments!.map((row) =>
      Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'expected_case_size_at')),
    );
    const { team_targets: targets, ...tables } = file.tables;
    file.tables = tables;
    return [stamps, targets!.length];
  };

  // A2, A3 (spec Phase 6 phản hồi §3.3): the file of an app before RE became RM (version 13, after
  // migration 0012) imports as it was saved, through the migrations of A2 and A3.
  it('A2, A3: imports a file of migration 0012, with RM in place of the role and the note source RE, and rm_id of re_id', async () => {
    const latest = exportBackup(await small());
    const file = JSON.parse(latest) as BackupJson;
    const before = MIGRATIONS.find((m) => m.tag === '0013_role_rm')!.id - 1;
    file.schemaVersion = before;
    const asSaved = (rows: Record<string, unknown>[], column: string) =>
      rows.filter((row) => row[column] === 'RM').map((row) => (row[column] = 'RE')).length;
    expect(asSaved(file.tables.people!, 'role')).toBe(2);
    expect(asSaved(file.tables.kyc_notes!, 'source')).toBe(1);
    expect(file.tables.kyc_notes!.map((note) => note.source).sort()).toEqual(['RE', 'SYSTEM']);
    expect(withReId(file)).toEqual([2, 1, 1]);
    expect(withoutCancelledDate(file)).toEqual([null]);
    expect(withoutTeamStyle(file)).toEqual([[null, null]]);
    expect(withoutForecast(file)).toEqual([[null], 0]);

    const imported = await importBackup(JSON.stringify(file));

    expect(imported.schemaVersion).toBe(before);
    expect(imported.db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(unstamped(exportBackup(imported.db))).toBe(unstamped(latest));
  });

  // A3: the file of an app after A2, before the column of the RM was named rm_id (version 15).
  it('A3: imports a file saved before rm_id, with the RM of each customer, appointment and policy', async () => {
    const db = await small();
    const latest = exportBackup(db);
    const file = JSON.parse(latest) as BackupJson;
    const before = MIGRATIONS.find((m) => m.tag === '0015_rm_id')!.id - 1;
    file.schemaVersion = before;
    expect(withReId(file)).toEqual([2, 1, 1]);
    expect(withoutCancelledDate(file)).toEqual([null]);
    expect(withoutTeamStyle(file)).toEqual([[null, null]]);
    expect(withoutForecast(file)).toEqual([[null], 0]);
    expect(Object.keys(file.tables.customers![0]!)).toEqual([
      'id',
      'code',
      'name',
      're_id',
      'birth_date',
      'gender',
      'stage',
      'created_at',
      'updated_at',
      'deleted_at',
    ]);

    const imported = await importBackup(JSON.stringify(file));

    expect(imported.schemaVersion).toBe(before);
    expect(imported.db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(listCustomers(imported.db).map((c) => c.rmId)).toEqual(
      listCustomers(db).map((c) => c.rmId),
    );
    expect(unstamped(exportBackup(imported.db))).toBe(unstamped(latest));
  });

  it('saves nothing while importing an older file: the app asks and backs up first', async () => {
    const old = await openDatabase({ migrations: MIGRATIONS.slice(0, 4) });
    const persist = vi.fn();

    const { db } = await importBackup(exportBackup(old), { persist });

    expect(persist).not.toHaveBeenCalled();
    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    db.transaction(() => undefined);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('refuses an older file whose rows the missing migrations reject', async () => {
    const old = await openDatabase({ migrations: MIGRATIONS.slice(0, 4) });
    old.sqlite.run(
      `INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', '${STAMP}', '${STAMP}')`,
    );
    const fake = {
      id: LATEST_SCHEMA_VERSION + 1,
      tag: 'fake',
      sql: `CREATE UNIQUE INDEX teams_name ON teams (name); INSERT INTO teams (id, name, created_at, updated_at) VALUES ('u', 'Sao Mai', '${STAMP}', '${STAMP}');`,
    };

    const error = await importBackup(exportBackup(old), {
      migrations: [...MIGRATIONS, fake],
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DbError);
    expect(error).toMatchObject({ code: 'BACKUP_INVALID' });
  });

  it('only meets integer and text columns, the two kinds a backup value can be', async () => {
    const db = await openDatabase();
    const types = db.sqlite.exec(
      "SELECT DISTINCT lower(c.type) FROM sqlite_master t, pragma_table_info(t.name) c WHERE t.type = 'table' ORDER BY 1",
    );

    expect(types[0]?.values.flat()).toEqual(['integer', 'text']);
  });

  it('only meets data tables with a primary key, the order an export sorts by', async () => {
    const db = await openDatabase();
    const keyless = db.sqlite.exec(
      "SELECT t.name FROM sqlite_master t WHERE t.type = 'table' AND t.name NOT LIKE 'sqlite_%' AND NOT EXISTS (SELECT 1 FROM pragma_table_info(t.name) c WHERE c.pk > 0)",
    );

    expect(keyless).toEqual([]);
  });

  const damaged: [string, (backup: BackupJson) => unknown][] = [
    ['another format (Project-2)', (b) => ({ ...b, format: 'project2-backup' })],
    ['an unknown key', (b) => ({ ...b, extra: 1 })],
    ['no export time', (b) => ({ ...b, exportedAt: 'yesterday' })],
    ['schema version 0', (b) => ({ ...b, schemaVersion: 0 })],
    ['a fractional schema version', (b) => ({ ...b, schemaVersion: 4.5 })],
    ['tables that are not arrays', (b) => ({ ...b, tables: { ...b.tables, teams: {} } })],
    ['a missing table', (b) => ({ ...b, tables: { ...b.tables, teams: undefined } })],
    ['an extra table', (b) => ({ ...b, tables: { ...b.tables, notes: [] } })],
    ['a missing column', (b) => withRow(b, 'teams', (row) => ({ ...row, name: undefined }))],
    ['an extra column', (b) => withRow(b, 'teams', (row) => ({ ...row, color: 'red' }))],
    [
      'text in an integer column',
      (b) => withRow(b, 'stage_transitions', (row) => ({ ...row, seq: '1' })),
    ],
    [
      'a fraction in an integer column',
      (b) => withRow(b, 'stage_transitions', (row) => ({ ...row, seq: 1.5 })),
    ],
    ['a number in a text column', (b) => withRow(b, 'teams', (row) => ({ ...row, name: 7 }))],
    ['a broken reference', (b) => withRow(b, 'customers', (row) => ({ ...row, rm_id: 'nobody' }))],
    ['a failed check', (b) => withRow(b, 'customers', (row) => ({ ...row, stage: 'N9' }))],
    [
      'a duplicate id',
      (b) => ({ ...b, tables: { ...b.tables, teams: [...b.tables.teams!, ...b.tables.teams!] } }),
    ],
  ];

  it.each(damaged)('refuses a file with %s', async (_, damage) => {
    const backup = await smallBackup();
    expect(await codeOfImport(JSON.stringify(damage(backup)))).toBe('BACKUP_INVALID');
  });

  type Pick = (row: Record<string, unknown>, backup: BackupJson) => boolean;
  const ofDeletedCustomer: Pick = (row, backup) =>
    backup.tables.customers!.some((c) => c.id === row.customer_id && c.deleted_at !== null);
  const badValues: [string, string, unknown, Pick?][] = [
    ['appointments', 'date', 'hello'],
    ['stage_transitions', 'date', '2026-02-30'],
    ['policies', 'submitted_date', '26/09/2026'],
    ['appointments', 'time', '25:00'],
    ['kyc_facts', 'value_json', '{not json'],
    ['kyc_facts', 'value_json', '"2"', (row) => row.field === 'childrenCount'],
    ['kyc_facts', 'value_json', '-1', (row) => row.field === 'childrenCount'],
    ['kyc_facts', 'value_json', '[2]', (row) => row.field === 'childrenCount'],
    ['kyc_notes', 'created_date', '2026-13-01'],
    ['customers', 'birth_date', '84'],
    ['customers', 'birth_date', '2101'],
    // DR-45: a full birth date has to be a real day, or every read of the customer throws.
    ['customers', 'birth_date', '1984-02-30'],
    ['appointments', 'date', '2101-01-01'],
    ['stage_transitions', 'date', '1899-12-31'],
    ['stage_transitions', 'seq', 0],
    ['kyc_notes', 'seq', Number.MAX_SAFE_INTEGER + 1],
    // DR-49: names and KYC text as `requireName` and the KYC commands store them.
    ['teams', 'name', 'Hừng Đông'.normalize('NFD')],
    ['people', 'name', ' An'],
    ['customers', 'name', ''],
    ['kyc_notes', 'text', 'Hai con '],
    ['kyc_notes', 'text', ''],
    ['kyc_notes', 'text', 'Hà Nội'.normalize('NFD')],
    // DR6-111: a control character the commands drop (Q2 a).
    ['teams', 'name', 'Sao Mai\u{7}'],
    ['kyc_notes', 'text', 'Hai con\u{1}'],
    ['teams', 'created_at', 'x'],
    ['customers', 'deleted_at', '2026-09-30'],
    ['kyc_versions', 'date', '2026-9-1'],
    ['stage_transitions', 'date', 'soon', ofDeletedCustomer],
    ['appointments', 'expected_case_size', -1],
    ['appointments', 'expected_case_size', 0],
    ['appointments', 'expected_case_size', 1.5],
    // FYP is refused by the value checks and by the schema's CHECK.
    ['policies', 'submitted_fyp', 0],
    ['policies', 'submitted_fyp', -1],
  ];

  it.each(badValues)(
    'refuses %s.%s = %j, the current database unchanged',
    async (table, column, value, which) => {
      const current = await small();
      const before = current.export();
      const backup = JSON.parse(exportBackup(current)) as BackupJson;
      const rows = backup.tables[table]!;
      const index = which ? rows.findIndex((row) => which(row, backup)) : 0;
      expect(index).toBeGreaterThanOrEqual(0);
      rows[index] = { ...rows[index], [column]: value };

      expect(await codeOfImport(JSON.stringify(backup))).toBe('BACKUP_INVALID');
      expect(current.export()).toEqual(before);
    },
  );

  /** A row given several values at once: valid with `good`, refused with `bad`. */
  const amountRows: [string, string, (row: Record<string, unknown>) => Record<string, unknown>][] =
    [
      [
        'a soft-deleted appointment',
        'appointments',
        (row) => ({
          deleted_at: row.created_at,
          expected_case_size: -1,
          expected_case_size_at: row.created_at,
        }),
      ],
      [
        'an issued policy (CHECK of the schema)',
        'policies',
        () => ({ issued_date: '2026-09-01', issued_fyp: 0 }),
      ],
    ];
  const good = { expected_case_size: 100_000_000, issued_fyp: 20_000_000 };

  it.each(amountRows)(
    'refuses an amount that is not positive on %s, accepts a positive one',
    async (_, table, change) => {
      const backup = await smallBackup();
      const row = backup.tables[table]![0]!;
      const bad = change(row);
      const fixed = Object.fromEntries(
        Object.keys(bad).map((key) => [
          key,
          key in good ? good[key as keyof typeof good] : bad[key],
        ]),
      );

      backup.tables[table]![0] = { ...row, ...bad };
      expect(await codeOfImport(JSON.stringify(backup))).toBe('BACKUP_INVALID');
      backup.tables[table]![0] = { ...row, ...fixed };
      await expect(importBackup(JSON.stringify(backup))).resolves.toBeDefined();
    },
  );

  // DR-23: the commands' cap holds for a backup too, so no file brings a total past a safe integer.
  const feeRows: [string, string, (fee: number) => Record<string, unknown>][] = [
    [
      'an expected case size',
      'appointments',
      (fee) => ({ expected_case_size: fee, expected_case_size_at: STAMP }),
    ],
    ['a submitted FYP', 'policies', (fee) => ({ submitted_fyp: fee })],
    ['an issued FYP', 'policies', (fee) => ({ issued_date: '2026-09-01', issued_fyp: fee })],
  ];

  it.each(feeRows)('accepts %s at the cap and refuses one past it', async (_, table, change) => {
    const backup = await smallBackup();
    const row = backup.tables[table]![0]!;

    for (const fee of [100_000_000_001, Number.MAX_SAFE_INTEGER]) {
      backup.tables[table]![0] = { ...row, ...change(fee) };
      expect(await codeOfImport(JSON.stringify(backup))).toBe('BACKUP_INVALID');
    }
    backup.tables[table]![0] = { ...row, ...change(100_000_000_000) };
    await expect(importBackup(JSON.stringify(backup))).resolves.toBeDefined();
  });

  // ADR-0018 §3: the cap of the file's currency, read before any fee: 100 Bil dollars in cents.
  it.each(feeRows)('checks %s by the cap of the currency of the file', async (_, table, change) => {
    const backup = inCurrency(await smallBackup(), 'USD');
    const row = backup.tables[table]![0]!;

    backup.tables[table]![0] = { ...row, ...change(10_000_000_000_001) };
    expect(await codeOfImport(JSON.stringify(backup))).toBe('BACKUP_INVALID');
    backup.tables[table]![0] = { ...row, ...change(10_000_000_000_000) };
    await expect(importBackup(JSON.stringify(backup))).resolves.toBeDefined();
  });

  it('keeps the currency of the file, the only key a migration writes', async () => {
    const usd = JSON.stringify(inCurrency(await smallBackup(), 'USD'));

    const { db } = await importBackup(usd, { expectedCurrency: 'USD' });

    expect(getCurrency(db)).toBe('USD');
    expect(exportBackup(db)).toContain('"key":"currency","value_json":"\\"USD\\""');
  });

  // ADR-0018 §7: a file saved before the key was VND, which migration 0016 writes as it loads.
  it('takes a file saved before the key as VND', async () => {
    const old = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id < 17) });
    putSetting(old, 'ai', { provider: 'MOCK' });
    const file = exportBackup(old);
    expect(file).not.toContain('currency');

    const { db } = await importBackup(file, { expectedCurrency: 'VND' });

    expect(getCurrency(db)).toBe('VND');
    expect(getSetting(db, 'ai')).toBe('{"provider":"MOCK"}');
  });

  it('refuses a file of this version without the key, or with one the app never writes', async () => {
    const backup = await smallBackup();
    for (const valueJson of [null, '"JPY"', '"vnd"', '" VND"', '1', 'VND']) {
      expect(await codeOfImport(JSON.stringify(withCurrencyJson(backup, valueJson)))).toBe(
        'BACKUP_INVALID',
      );
    }
  });

  // ADR-0018 §7 (Owner): a data set has one currency, never converted; start over to use the file.
  it('refuses a file in another currency than the open data, naming both', async () => {
    const current = await small();
    const before = current.export();
    const usd = JSON.stringify(inCurrency(JSON.parse(exportBackup(current)) as BackupJson, 'USD'));

    const error = await importBackup(usd, { expectedCurrency: 'VND' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DbError);
    expect(error).toMatchObject({
      code: 'BACKUP_CURRENCY_MISMATCH',
      params: { file: 'USD', expected: 'VND' },
    });
    expect(current.export()).toEqual(before);
    // A damaged file of another currency is a damaged file: every check runs on its own currency.
    const damaged = usd.replace(/"date":"\d{4}-\d{2}-\d{2}"/, '"date":"2026-02-30"');
    await expect(importBackup(damaged, { expectedCurrency: 'VND' })).rejects.toMatchObject({
      code: 'BACKUP_INVALID',
    });
  });

  it('keeps an expected case size, or none, through export and import', async () => {
    const { db, rm } = await setup();
    const date = calendarDate(2026, 9, 3);
    const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N3', date });
    for (const expectedCaseSize of [100_000_000, null]) {
      const { id } = scheduleAppointment(db, {
        customerId: lan.id,
        rmId: rm.id,
        date,
        triggerType: 'REFERRAL',
      });
      recordMeetingOutcome(db, id, {
        status: 'MET',
        stageAfter: 'N3',
        nextStep: 'Gọi lại',
        expectedCaseSize,
      });
    }
    const first = exportBackup(db);
    const { tables } = JSON.parse(first) as BackupJson;
    expect(tables.appointments!.map((a) => a.expected_case_size)).toEqual(
      expect.arrayContaining([100_000_000, null]),
    );

    const { db: imported } = await importBackup(first);

    expect((JSON.parse(exportBackup(imported)) as BackupJson).tables).toEqual(tables);
  });

  // B1a (golden `docs/golden/chi-so.md` mục 4.4): a cancelled policy, deleted or not, stays so.
  it('keeps the cancellation day of a policy, or none, through export and import', async () => {
    const { db, rm } = await setup();
    const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N1', date: d(1, 9) });
    const policy = () =>
      submitPolicy(db, {
        customerId: lan.id,
        rmId: rm.id,
        submittedDate: d(2, 9),
        submittedFyp: 20_000_000,
      }).id;
    const [kept, cancelled, gone] = [policy(), policy(), policy()];
    for (const id of [kept, cancelled, gone]) issuePolicy(db, id, { issuedDate: d(5, 9) });
    cancelPolicy(db, cancelled, d(12, 9));
    cancelPolicy(db, gone, d(26, 9));
    softDeletePolicy(db, gone);
    const first = exportBackup(db);
    const { tables } = JSON.parse(first) as BackupJson;
    expect(tables.policies!.map((p) => [p.id, p.cancelled_date])).toEqual(
      expect.arrayContaining([
        [kept, null],
        [cancelled, '2026-09-12'],
        [gone, '2026-09-26'],
      ]),
    );

    const { db: imported } = await importBackup(first);

    expect(listPolicies(imported).map((p) => [p.id, p.cancelledDate])).toEqual([
      [kept, null],
      [cancelled, d(12, 9)],
    ]);
    expect((JSON.parse(exportBackup(imported)) as BackupJson).tables).toEqual(tables);
  });

  it('B1a: imports a file saved before the cancellation day, every policy not cancelled', async () => {
    const db = await small();
    issuePolicy(db, listPolicies(db)[0]!.id, { issuedDate: d(5, 9) });
    const latest = exportBackup(db);
    const file = JSON.parse(latest) as BackupJson;
    const before = MIGRATIONS.find((m) => m.tag === '0017_policies_cancelled_date')!.id - 1;
    file.schemaVersion = before;
    expect(withoutCancelledDate(file)).toEqual([null]);
    expect(withoutTeamStyle(file)).toEqual([[null, null]]);
    expect(withoutForecast(file)).toEqual([[null], 0]);
    expect(Object.keys(file.tables.policies![0]!)).not.toContain('cancelled_date');

    const imported = await importBackup(JSON.stringify(file));

    expect(imported.schemaVersion).toBe(before);
    expect(imported.db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(listPolicies(imported.db).map((p) => p.cancelledDate)).toEqual([null]);
    expect(unstamped(exportBackup(imported.db))).toBe(unstamped(latest));
  });

  // C3 (ADR-0007 "Team & nhân sự"): the colour and icon of a team, deleted or not, stay.
  it('C3: keeps the colour and icon of a team, or none, through export and import', async () => {
    const { db, team } = await setup();
    const styled = createTeam(db, { name: 'Bình Minh', color: 'warn', icon: 'sunrise' });
    const closed = createTeam(db, { name: 'Ánh Dương', color: 'info', icon: 'leaf' });
    softDeleteTeam(db, closed.id);
    const first = exportBackup(db);
    const { tables } = JSON.parse(first) as BackupJson;
    expect(tables.teams!.map((row) => [row.color, row.icon])).toEqual(
      expect.arrayContaining([
        [null, null],
        ['warn', 'sunrise'],
        ['info', 'leaf'],
      ]),
    );

    const { db: imported } = await importBackup(first);

    expect(listTeams(imported)).toEqual(expect.arrayContaining([team, styled]));
    restoreTeam(imported, closed.id);
    expect(byId(listTeams(imported), closed.id)).toEqual(closed);
    expect((JSON.parse(exportBackup(imported)) as BackupJson).tables.teams).toEqual(
      (JSON.parse(exportBackup(db)) as BackupJson).tables.teams!.map((row) =>
        row.id === closed.id ? { ...row, deleted_at: null, updated_at: expect.any(String) } : row,
      ),
    );
  });

  it('C3: refuses a colour or an icon of a team outside its list', async () => {
    const backup = await smallBackup();
    for (const [column, value] of [
      ['color', '#d9b26a'],
      ['color', 'danger'],
      ['icon', 'team'],
      ['icon', ''],
    ] as const) {
      const teams = backup.tables.teams!.map((row) => ({ ...row, [column]: value }));
      const file = JSON.stringify({ ...backup, tables: { ...backup.tables, teams } });
      await expect(importBackup(file), `${column} ${value}`).rejects.toMatchObject({
        code: 'BACKUP_INVALID',
      });
    }
  });

  it('C3: imports a file saved before the colour and icon of a team, each in the default look', async () => {
    const latest = exportBackup(await small());
    const file = JSON.parse(latest) as BackupJson;
    const before = MIGRATIONS.find((m) => m.tag === '0019_teams_style')!.id - 1;
    file.schemaVersion = before;
    expect(withoutTeamStyle(file)).toEqual([[null, null]]);
    expect(withoutForecast(file)).toEqual([[null], 0]);

    const imported = await importBackup(JSON.stringify(file));

    expect(imported.schemaVersion).toBe(before);
    expect(listTeams(imported.db).map((t) => [t.color, t.icon])).toEqual([[null, null]]);
    expect(unstamped(exportBackup(imported.db))).toBe(unstamped(latest));
  });

  // D1 (golden D `docs/golden/forecast.md` mục 4 điểm 10): when a case size was entered goes with
  // it; a KPI tháng is of a team of the file, a month yyyy-mm, once, within its range.
  it('D1: keeps a case size with when it was entered, and the KPI tháng, through export and import', async () => {
    const { db, rm, team } = await setup();
    const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N3', date: d(1, 9) });
    const book = (expectedCaseSize: number | null) =>
      scheduleAppointment(db, {
        customerId: lan.id,
        rmId: rm.id,
        date: d(30, 9),
        triggerType: 'REFERRAL',
        expectedCaseSize,
      });
    const [sized, bare] = [book(200_000_000), book(null)];
    const closed = createTeam(db, { name: 'Ánh Dương' });
    for (const { id } of [team, closed]) setTeamTarget(db, id, '2026-09', 1_800_000_000);
    setTeamTarget(db, team.id, '2026-10', 2_000_000_000);
    softDeleteTeam(db, closed.id);
    const first = exportBackup(db);
    const { tables } = JSON.parse(first) as BackupJson;
    expect(tables.team_targets).toHaveLength(3);

    const { db: imported } = await importBackup(first);

    expect(listAppointments(imported)).toEqual(listAppointments(db));
    expect(byId(listAppointments(imported), sized.id)?.expectedCaseSizeAt).toBe(
      sized.expectedCaseSizeAt,
    );
    expect(byId(listAppointments(imported), bare.id)?.expectedCaseSizeAt).toBeNull();
    expect(listTeamTargets(imported)).toEqual(listTeamTargets(db));
    expect((JSON.parse(exportBackup(imported)) as BackupJson).tables).toEqual(tables);
    restoreTeam(imported, closed.id);
    expect(listTeamTargets(imported)).toContainEqual({
      teamId: closed.id,
      month: '2026-09',
      amount: 1_800_000_000,
    });
  });

  it('D1: refuses a case size without when it was entered, or a stamp without a case size', async () => {
    const backup = await smallBackup();
    const row = backup.tables.appointments![0]!;

    for (const change of [
      { expected_case_size: 100_000_000 },
      { expected_case_size_at: STAMP },
      { expected_case_size: 100_000_000, expected_case_size_at: '2026-09-30' },
      { expected_case_size: 100_000_000, expected_case_size_at: '2026-09-30T07:45:00Z' },
    ]) {
      backup.tables.appointments![0] = { ...row, ...change };
      expect(await codeOfImport(JSON.stringify(backup)), JSON.stringify(change)).toBe(
        'BACKUP_INVALID',
      );
    }
    backup.tables.appointments![0] = {
      ...row,
      expected_case_size: 100_000_000,
      expected_case_size_at: STAMP,
    };
    await expect(importBackup(JSON.stringify(backup))).resolves.toBeDefined();
  });

  it('D1: refuses a KPI tháng of a team not in the file, a month not yyyy-mm, out of range or twice', async () => {
    const backup = await smallBackup();
    const kpi = {
      team_id: backup.tables.teams![0]!.id,
      month: '2026-09',
      amount: 1_800_000_000,
      created_at: STAMP,
      updated_at: STAMP,
    };
    const withTargets = (rows: Record<string, unknown>[], currency = 'VND') =>
      JSON.stringify(
        inCurrency({ ...backup, tables: { ...backup.tables, team_targets: rows } }, currency),
      );

    for (const bad of [
      [{ ...kpi, team_id: 'nobody' }],
      ...['2026-9', '2026-13', '2026-00', '1899-12', '2101-01', '2026-09-01'].map((month) => [
        { ...kpi, month },
      ]),
      [{ ...kpi, amount: 0 }],
      [{ ...kpi, amount: -1 }],
      [{ ...kpi, amount: 1_000_000_000_001 }],
      [{ ...kpi, updated_at: '2026-09-30' }],
      [kpi, { ...kpi, amount: 1_200_000_000 }],
    ]) {
      expect(await codeOfImport(withTargets(bad)), JSON.stringify(bad)).toBe('BACKUP_INVALID');
    }
    const good = [kpi, { ...kpi, month: '2026-10', amount: 1_000_000_000_000 }];
    await expect(importBackup(withTargets(good))).resolves.toBeDefined();
    // ADR-0018 §3: by the cap of the file's currency, 1,000 Bil dollars in cents.
    expect(await codeOfImport(withTargets([{ ...kpi, amount: 100_000_000_000_001 }], 'USD'))).toBe(
      'BACKUP_INVALID',
    );
    await expect(
      importBackup(withTargets([{ ...kpi, amount: 100_000_000_000_000 }], 'USD')),
    ).resolves.toBeDefined();
  });

  // Golden D mục 4 điểm 3, 10: the case size of an older file was entered at its last change.
  it('D1: imports a file saved before the stamp of a case size and the KPI tháng', async () => {
    const db = await small();
    const { id } = listAppointments(db)[0]!;
    recordMeetingOutcome(db, id, {
      status: 'MET',
      stageAfter: 'N3',
      nextStep: 'Gọi lại',
      expectedCaseSize: 100_000_000,
    });
    const latest = exportBackup(db);
    const file = JSON.parse(latest) as BackupJson;
    const before = MIGRATIONS.find((m) => m.tag === '0020_forecast_data')!.id - 1;
    file.schemaVersion = before;
    const updatedAt = file.tables.appointments![0]!.updated_at;
    expect(withoutForecast(file)).toEqual([[updatedAt], 0]);

    const imported = await importBackup(JSON.stringify(file));

    expect(imported.schemaVersion).toBe(before);
    expect(listAppointments(imported.db).map((a) => a.expectedCaseSizeAt)).toEqual([updatedAt]);
    expect(listTeamTargets(imported.db)).toEqual([]);
    expect(unstamped(exportBackup(imported.db))).toBe(unstamped(latest));
  });

  it('accepts a birth year alone, no time and a soft-deleted row with valid values', async () => {
    const backup = await smallBackup();
    const lan = backup.tables.customers!.find((c) => c.name === 'Lan')!;
    expect(lan.birth_date).toBe('1984');
    backup.tables.appointments![0]!.time = null;

    const { db } = await importBackup(JSON.stringify(backup));

    expect(listCustomers(db).map((c) => c.name)).toEqual(['Lan']);
  });

  it('refuses text longer than the limit before reading it as JSON', async () => {
    const parse = vi.spyOn(JSON, 'parse');
    const text = { length: MAX_BACKUP_BYTES + 1 } as unknown as string;

    const error = await importBackup(text).catch((e: unknown) => e);

    expect(MAX_BACKUP_BYTES).toBe(100 * 1024 * 1024);
    expect(error).toMatchObject({ code: 'BACKUP_TOO_LARGE', params: { limitMb: 100 } });
    expect(parse).not.toHaveBeenCalled();
    parse.mockRestore();
  });

  it('names the limit in MB, the one refusal every place over it throws', () => {
    expect(MAX_BACKUP_MB).toBe(MAX_BACKUP_BYTES / 1024 / 1024);
    const error = backupTooLarge();
    expect(error).toBeInstanceOf(DbError);
    expect(error).toMatchObject({ code: 'BACKUP_TOO_LARGE', params: { limitMb: MAX_BACKUP_MB } });
  });

  it('refuses text that is not JSON, or JSON that is not a backup', async () => {
    expect(await codeOfImport('SQLite format 3\0')).toBe('BACKUP_INVALID');
    expect(await codeOfImport('[]')).toBe('BACKUP_INVALID');
    expect(await codeOfImport('')).toBe('BACKUP_INVALID');
  });
});

// DR6-216: a file is damaged only when the file is: what the machine fails at goes out as it is, or
// the user throws away a good backup.
describe('importBackup — what the machine fails at is not a damaged file', () => {
  const refused = new RangeError('Array buffer allocation failed');

  let asked = 0;
  /** The error of an import with no room for the array `nth` of a file's size, of those `asked`. */
  async function withoutRoom(text: string, nth: number): Promise<unknown> {
    asked = 0;
    const construct = (type: typeof Uint8Array, args: [unknown]) => {
      if (typeof args[0] === 'number' && args[0] > 50_000 && ++asked === nth) throw refused;
      return Reflect.construct(type, args) as Uint8Array;
    };
    vi.stubGlobal('Uint8Array', new Proxy(Uint8Array, { construct }));
    try {
      return await importBackup(text).then(
        () => undefined,
        (error: unknown) => error,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it('no room for any one array: throws that error, and the same file is taken right after', async () => {
    const text = exportBackup(await small());
    let nth = 1;
    for (; ; nth++) {
      const error = await withoutRoom(text, nth);
      if (asked < nth) break;
      expect(error).toBe(refused);
      expect(listTeams((await importBackup(text)).db)).toHaveLength(1);
    }

    expect(nth).toBeGreaterThan(4);
  });

  it('no more memory for SQLite, which says so in an error of its own: throws it', async () => {
    onTestFinished(() => void vi.restoreAllMocks());
    const id = LATEST_SCHEMA_VERSION + 1;
    const large = { id, tag: 'large', sql: 'CREATE TABLE large AS SELECT zeroblob(5e8) AS bytes;' };
    const text = exportBackup(await small());
    vi.spyOn(WebAssembly.Memory.prototype, 'grow').mockImplementation(() => {
      throw refused;
    });

    const error = await importBackup(text, { migrations: [...MIGRATIONS, large] }).catch(
      (e: unknown) => e,
    );

    expect(error).not.toBeInstanceOf(DbError);
    expect(error).toMatchObject({ message: 'out of memory' });
  });

  // sql.js binds NULL for a text it has no memory to copy: a row SQLite refuses, or takes without it.
  it.each([
    ['kyc_notes', 'text'],
    ['appointments', 'trigger_note'],
  ])(
    'no memory to copy a long %s.%s: throws, not refused, not lost',
    async (table, column) => {
      onTestFinished(() => void vi.restoreAllMocks());
      const long = withRow(await smallBackup(), table, (row) => ({
        ...row,
        [column]: 'x'.repeat(9e6),
      }));
      const text = JSON.stringify(long);
      const { sqlite } = await openDatabase();
      Reflect.deleteProperty(sqlite, 'handleError'); // Ours frees the statements held below.
      vi.spyOn(WebAssembly.Memory.prototype, 'grow').mockImplementation(() => {
        throw refused;
      });
      // Fills the memory SQLite has with texts of 4 MB, then gives one back: no room for 9 MB.
      const held = [];
      for (let full = false; !full;) {
        const statement = sqlite.prepare(`SELECT ? IS NULL, ${held.length}`);
        held.push(statement);
        try {
          full = statement.get(['x'.repeat(4e6)])[0] === 1;
        } catch {
          full = true;
        }
      }
      held[0]!.reset();

      const error = await importBackup(text).catch((e: unknown) => e);
      sqlite.close();
      vi.restoreAllMocks();

      expect(error).not.toBeInstanceOf(DbError);
      expect(error).toMatchObject({ message: 'out of memory' });
      await expect(importBackup(text)).resolves.toBeDefined();
    },
    SLOW,
  );

  it('JSON.parse out of memory on a good file: throws that error', async () => {
    const text = exportBackup(await small());
    onTestFinished(() => void vi.restoreAllMocks());
    vi.spyOn(JSON, 'parse').mockImplementationOnce(() => {
      throw refused;
    });

    await expect(importBackup(text)).rejects.toBe(refused);
    expect(listTeams((await importBackup(text)).db)).toHaveLength(1);
  });
});

// DR6-107: sql.js reads a text back without the U+FEFF it starts with, while SQLite keeps it: the
// value checks would see text that no command stores, the unique indexes and SQL text that differs.
describe('importBackup — a text that starts with U+FEFF', () => {
  it.each([
    ['teams', 'name'],
    ['kyc_notes', 'text'],
    ['appointments', 'date'],
    ['customers', 'created_at'],
  ])('refuses %s.%s that starts with it', async (table, column) => {
    const backup = await smallBackup();
    const row = backup.tables[table]![0]!;
    backup.tables[table]![0] = { ...row, [column]: `\u{FEFF}${String(row[column])}` };

    expect(await codeOfImport(JSON.stringify(backup))).toBe('BACKUP_INVALID');
  });

  it('refuses an id that starts with it, in every row pointing to it too', async () => {
    const backup = await smallBackup();
    const id = String(backup.tables.customers!.find((c) => c.name === 'Lan')!.id);
    const text = JSON.stringify(backup).replaceAll(`"${id}"`, `"\u{FEFF}${id}"`);
    // The customer and the rows of its transition, appointment, policy, KYC note…
    expect(text.split('\u{FEFF}').length).toBeGreaterThan(3);

    expect(await codeOfImport(text)).toBe('BACKUP_INVALID');
  });

  // A note ending with it is not one the commands store (`trim` drops it, T-291), nor a customer's
  // code (rule 15, DR6-160): an id has no such rule.
  it('takes it inside or at the end of a text, which reads back whole, as before', async () => {
    const backup = await smallBackup();
    backup.tables.appointments![0]!.note = 'Gặp\u{FEFF} lại';
    const id = String(backup.tables.customers!.find((c) => c.name === 'Lan')!.id);
    const text = JSON.stringify(backup).replaceAll(`"${id}"`, `"${id}\u{FEFF}"`);

    const { db } = await importBackup(text);

    const { tables } = JSON.parse(exportBackup(db)) as BackupJson;
    expect(tables.appointments![0]!.note).toBe('Gặp\u{FEFF} lại');
    expect(tables.customers!.find((c) => c.name === 'Lan')!.id).toBe(`${id}\u{FEFF}`);
  });
});

// DR6-105: the app stamps every record with `toISOString()` and the import takes no other form, so
// one instant is one text where the app compares stamps: a deletion and what it withdrew, Thùng rác.
describe('importBackup — stamps as the app writes them', () => {
  it.each([
    ['without milliseconds', '2026-09-30T07:45:00Z'],
    ['with tenths of a second', '2026-09-30T07:45:00.5Z'],
    ['with microseconds', '2026-09-30T07:45:00.000000Z'],
    ['with an offset', '2026-09-30T14:45:00.000+07:00'],
  ])('refuses a stamp %s, in any of the three columns', async (_label, stamp) => {
    for (const column of ['created_at', 'updated_at', 'deleted_at']) {
      const backup = await smallBackup();
      backup.tables.customers!.find((c) => c.deleted_at !== null)![column] = stamp;

      expect(await codeOfImport(JSON.stringify(backup))).toBe('BACKUP_INVALID');
    }
  });
});

// DR6-72: the import reads a name and a KYC note with the commands' functions, so a file holds the
// text a command could have stored, and only that.
describe('importBackup — text as the commands store it', () => {
  it(
    'takes a name or a KYC note exactly when the command stores it as it is (random text)',
    async () => {
      const db = await small();
      const backup = JSON.parse(exportBackup(db)) as BackupJson;
      const team = String(backup.tables.teams![0]!.id);
      const customer = String(backup.tables.kyc_notes![0]!.customer_id);
      const next = randomText(72);
      const outcomes = new Set<boolean>();

      for (let i = 0; i < 30; i++) {
        const typed = next();
        for (const text of new Set([typed, normalizeText(typed), normalizeNote(typed)])) {
          const name = stored(() => updateTeam(db, team, { name: text }).name);
          const note = stored(() => addKycNote(db, customer, { text, date: d(1, 9) }).text);
          const taken = [
            await imports(withRow(backup, 'teams', (r) => ({ ...r, name: text }))),
            await imports(withRow(backup, 'kyc_notes', (r) => ({ ...r, text }))),
          ];
          expect(taken).toEqual([name === text, note === text]);
          taken.forEach((take) => outcomes.add(take));
        }
      }
      // Some text taken and some refused, so the run checks both ways.
      expect([...outcomes].sort()).toEqual([false, true]);
    },
    SLOW,
  );
});

/** What the command stored, or undefined when it refused the text. */
function stored(command: () => string): string | undefined {
  try {
    return command();
  } catch (error) {
    if (error instanceof DbError) return undefined;
    throw error;
  }
}

async function imports(backup: BackupJson): Promise<boolean> {
  return importBackup(JSON.stringify(backup), { now: exportClock }).then(
    () => true,
    (error: unknown) => {
      if (error instanceof DbError) return false;
      throw error;
    },
  );
}

/**
 * Text of up to 12 characters as typed or pasted: letters, a tone mark, white space and line
 * breaks, invisible characters, U+FEFF, a control character, a NUL and both halves of a surrogate
 * pair; the same run for the same seed.
 */
function randomText(seed: number): () => string {
  const pool = [0x61, 0x111, 0x301, 0x20, 0xa, 0xd, 0x85, 0xa0, 0x2028, 0x3000, 0x200b, 0x3164]
    .concat([0xfe0f, 0x2800, 0xfeff, 0x7, 0x0, 0xd800, 0xdc00])
    .map((code) => String.fromCodePoint(code));
  let state = seed;
  const below = (n: number) => (state = (state * 48_271) % 0x7fff_ffff) % n;
  return () => Array.from({ length: below(13) }, () => pool[below(pool.length)]).join('');
}

/** Replaces the first row of `table` (tests keep at least one row in it). */
function withRow(
  backup: BackupJson,
  table: string,
  change: (row: Record<string, unknown>) => Record<string, unknown>,
): BackupJson {
  const [first, ...rest] = backup.tables[table]!;
  return { ...backup, tables: { ...backup.tables, [table]: [change(first!), ...rest] } };
}
