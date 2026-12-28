import { getTableConfig } from 'drizzle-orm/sqlite-core';
import initSqlJs, { type Database as SqlJsDatabase, type Statement } from 'sql.js';
import { describe, expect, it, onTestFinished, vi, type Mock } from 'vitest';
import journal from '../migrations/meta/_journal.json';
import { listAppointments, scheduleAppointment } from './appointments';
import { selectRows } from './common';
import { createCustomer, listCustomers } from './customers';
import { openDatabase, type Database } from './database';
import { DbError } from './errors';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './migrations';
import { listPolicies } from './policies';
import { previewPurge, purgeTrash } from './purge';
import {
  aiAnalyses,
  appointmentCoordinators,
  appointments,
  customers,
  kycFacts,
  kycNotes,
  kycVersions,
  people,
  policies,
  schemaMigrations,
  settings,
  stageTransitions,
  teams,
  teamTargets,
} from './schema';
import { createTeam, listTeams, softDeleteTeam, updateTeam } from './team';
import { codeOf, d, setup } from './test-support';

function tableNames(db: Awaited<ReturnType<typeof openDatabase>>): string[] {
  const rows = db.sqlite.exec(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  return (rows[0]?.values ?? []).map(([name]) => String(name));
}

function columnNames(db: Awaited<ReturnType<typeof openDatabase>>, table: string): string[] {
  const rows = db.sqlite.exec(`SELECT name FROM pragma_table_info('${table}') ORDER BY cid`);
  return (rows[0]?.values ?? []).map(([name]) => String(name));
}

function foreignKeys(db: Awaited<ReturnType<typeof openDatabase>>, table: string): string[] {
  const rows = db.sqlite.exec(
    `SELECT "from", "table", "to" FROM pragma_foreign_key_list('${table}')`,
  );
  return (rows[0]?.values ?? []).map(([from, to, column]) => `${from}->${to}.${column}`).sort();
}

/**
 * The file of `db` with one byte off in `key` on the root page of `index`: every page stays whole,
 * only the index no longer matches its table (DR6-73). The test of app-data (apps/desktop) damages
 * a file the same way, its own copy: a package exports no test code (review of PR 674).
 */
function withIndexKeyOff(db: Database, index: string, key: string): Uint8Array {
  const [[root]] = db.sqlite.exec('SELECT rootpage FROM sqlite_master WHERE name = ?', [index])[0]!
    .values as [[number]];
  const bytes = db.export();
  const pageSize = (bytes[16]! << 8) | bytes[17]!;
  const page = bytes.subarray((root - 1) * pageSize, root * pageSize);
  const encoded = new TextEncoder().encode(key);
  const at = page.findIndex((_, i) => encoded.every((byte, j) => page[i + j] === byte));
  // Not found would damage the page header instead of the key.
  expect(at).toBeGreaterThan(-1);
  page[at + encoded.length - 1]! ^= 1;
  return bytes;
}

describe('openDatabase', () => {
  it('migrates an empty database to the latest schema version', async () => {
    const db = await openDatabase();

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(tableNames(db)).toEqual([
      'ai_analyses',
      'appointment_coordinators',
      'appointments',
      'customers',
      'kyc_facts',
      'kyc_notes',
      'kyc_versions',
      'people',
      'policies',
      'schema_migrations',
      'settings',
      'stage_transitions',
      'team_targets',
      'teams',
    ]);
  });

  it('creates every table exactly as the Drizzle schema declares it', async () => {
    const db = await openDatabase();

    const tables = [
      teams,
      people,
      customers,
      stageTransitions,
      appointments,
      appointmentCoordinators,
      policies,
      kycNotes,
      kycFacts,
      kycVersions,
      aiAnalyses,
      settings,
      schemaMigrations,
      teamTargets,
    ];
    for (const table of tables) {
      const config = getTableConfig(table);
      expect(columnNames(db, config.name)).toEqual(config.columns.map((c) => c.name));
      const declared = config.foreignKeys.map((fk) => {
        const ref = fk.reference();
        return `${ref.columns[0]!.name}->${getTableConfig(ref.foreignTable).name}.${ref.foreignColumns[0]!.name}`;
      });
      expect(foreignKeys(db, config.name)).toEqual(declared.sort());
    }
  });

  it('reopens a saved database without re-running migrations', async () => {
    const first = await openDatabase();
    const bytes = first.export();

    const second = await openDatabase({ bytes });

    expect(second.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    const applied = second.sqlite.exec('SELECT count(*) FROM schema_migrations');
    expect(applied[0]?.values[0]?.[0]).toBe(LATEST_SCHEMA_VERSION);
  });

  it('persists once after migrating, and not at all when already up to date', async () => {
    const persist = vi.fn();
    await openDatabase({ persist });
    expect(persist).toHaveBeenCalledTimes(1);

    const again = vi.fn();
    await openDatabase({ bytes: persist.mock.calls[0]?.[0] as Uint8Array, persist: again });
    expect(again).not.toHaveBeenCalled();
  });

  it('matches the migration list with the drizzle-kit journal', () => {
    expect(MIGRATIONS.map((m) => m.tag)).toEqual(journal.entries.map((e) => e.tag));
    expect(MIGRATIONS.map((m) => m.id)).toEqual(journal.entries.map((e) => e.idx + 1));
  });

  it('refuses a file made by a newer app, without checking, migrating or saving it', async () => {
    const newer = await openDatabase();
    const version = LATEST_SCHEMA_VERSION + 1;
    newer.sqlite.run("INSERT INTO schema_migrations (id, applied_at) VALUES (?, 'x')", [version]);
    const persist = vi.fn();
    const check = vi.fn();

    const error = await openDatabase({ bytes: newer.export(), persist, check }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(DbError);
    expect(error).toMatchObject({
      code: 'SCHEMA_TOO_NEW',
      params: { version, supported: LATEST_SCHEMA_VERSION },
    });
    expect(check).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
  });

  // Its version read as 0, the check ran, and the app said the file was damaged (T-711).
  it('refuses that file without checking it when there is no memory to ask its version', async () => {
    const newer = await openDatabase();
    const version = LATEST_SCHEMA_VERSION + 1;
    newer.sqlite.run("INSERT INTO schema_migrations (id, applied_at) VALUES (?, 'x')", [version]);
    const bytes = newer.export();
    const { fill, giveBack } = await sqliteMemory();
    const SQL = await initSqlJs();
    const { Database: Opened } = SQL;
    onTestFinished(() => void (SQL.Database = Opened));
    SQL.Database = function (stored?: Uint8Array) {
      const sqlite = new Opened(stored);
      fill(0);
      return sqlite;
    } as unknown as typeof Opened;
    const check = vi.fn(giveBack);

    const error = await openDatabase({ bytes, check }).catch((e: unknown) => e);

    expect(error).toEqual(new Error('out of memory'));
    expect(check).not.toHaveBeenCalled();
  });

  it('checks the file as it was stored, before any migration, and opens nothing the check refuses', async () => {
    // A file from before the last migration: opening it migrates, and that saves.
    const older = (await openDatabase({ migrations: MIGRATIONS.slice(0, -1) })).export();
    const checked: number[] = [];
    const persist = vi.fn();

    const error = await openDatabase({
      bytes: older,
      persist,
      check: (db) => {
        checked.push(db.schemaVersion());
        throw new Error('damaged');
      },
    }).catch((e: unknown) => e);

    expect(error).toEqual(new Error('damaged'));
    expect(checked).toEqual([LATEST_SCHEMA_VERSION - 1]);
    expect(persist).not.toHaveBeenCalled();

    const db = await openDatabase({
      bytes: older,
      persist,
      check: (opened) => {
        checked.push(opened.schemaVersion());
      },
    });
    expect(checked).toEqual([LATEST_SCHEMA_VERSION - 1, LATEST_SCHEMA_VERSION - 1]);
    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('runs the given migrations instead of the app ones (tests pass fake ones)', async () => {
    const id = LATEST_SCHEMA_VERSION + 1;
    const fake = { id, tag: 'fake', sql: 'ALTER TABLE teams ADD COLUMN motto text;' };
    const db = await openDatabase({ migrations: [...MIGRATIONS, fake] });

    expect(db.schemaVersion()).toBe(id);
    expect(columnNames(db, 'teams')).toContain('motto');
  });

  it('rejects with the error of a failing migration, saving nothing', async () => {
    const saved = (await openDatabase()).export();
    const fake = { id: LATEST_SCHEMA_VERSION + 1, tag: 'fake', sql: 'SELECT * FROM nowhere;' };
    const persist = vi.fn();

    const error = await openDatabase({
      bytes: saved,
      migrations: [...MIGRATIONS, fake],
      persist,
    }).catch((e: unknown) => e);

    expect(error).toMatchObject({ message: expect.stringContaining('nowhere') as unknown });
    expect(persist).not.toHaveBeenCalled();
  });

  it('enforces foreign keys, also after the database was exported', async () => {
    const persist = vi.fn();
    const db = await openDatabase({ persist });
    db.transaction(() => undefined);

    expect(() =>
      db.sqlite.run(
        "INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES ('p', 'A', 'RM', 'missing', 'x', 'x')",
      ),
    ).toThrow(/FOREIGN KEY/);
  });
});

const OUT_OF_MEMORY = new Error('out of memory');

/** `db` as sql.js tells it the code of an error. */
const sqliteOf = (db: Database) => db.sqlite as unknown as { handleError(code: number): void };

/** What every statement of sql.js has, those `db` keeps included. */
const statementsOf = (db: Database) =>
  Object.getPrototypeOf(db.sqlite.prepare('SELECT 1')) as Statement;

/**
 * No room for the arrays whose size `refused` picks, those of a database file unless given, from
 * here on until `unstubAllGlobals`: the first throws `OUT_OF_MEMORY`. `made` gets the others.
 */
function noRoomForAFile(refused = (bytes: number) => bytes > 50_000, made: Uint8Array[] = []) {
  onTestFinished(() => void vi.unstubAllGlobals());
  const errors = [OUT_OF_MEMORY];
  const ask = (bytes: number) => {
    if (refused(bytes)) throw errors.pop() ?? new Error('still out of memory');
  };
  const construct = (type: typeof Uint8Array, args: [number]) => {
    if (typeof args[0] === 'number') ask(args[0]);
    made.push(Reflect.construct(type, args) as Uint8Array);
    return made.at(-1)!;
  };
  vi.stubGlobal('Uint8Array', new Proxy(Uint8Array, { construct }));
  return ask;
}

/**
 * The memory of SQLite, one for every database. `fill` stops its growth and leaves `free` blocks of
 * 16 KB, no two side by side: room to work in, not for a longer text; 0 leaves nothing at all.
 */
async function sqliteMemory() {
  type Heap = { _malloc(bytes: number): number; _free(at: number): void };
  const { _malloc, _free } = (await initSqlJs()) as unknown as Heap;
  const memory = WebAssembly.Memory.prototype;
  const { grow } = memory;
  const held: number[] = [];
  const giveBack = () => {
    memory.grow = grow;
    for (const at of held.splice(0)) _free(at);
  };
  onTestFinished(giveBack);
  const take = (bytes: number) => {
    for (let at = _malloc(bytes); at; at = _malloc(bytes)) held.push(at);
  };
  const fill = (free: number) => {
    _free(_malloc(4e6)); // Enough blocks for the free ones to lie apart.
    memory.grow = () => {
      throw OUT_OF_MEMORY;
    };
    take(16_000);
    const blocks = held.length;
    const apart = Array.from({ length: free }, (_, n) => held.splice(-2 * n - 2, 1)[0]!);
    take(free ? 1000 : 1);
    for (const at of apart) _free(at);
    return blocks;
  };
  return { fill, giveBack };
}

/** Memory runs out once sql.js copies the file of `db`, not before; `then` runs as it failed. */
function failTheCopy(db: Database, then?: () => void) {
  const copy = db.sqlite.export.bind(db.sqlite);
  return vi.spyOn(db.sqlite, 'export').mockImplementationOnce(() => {
    noRoomForAFile();
    try {
      return copy();
    } finally {
      then?.();
    }
  });
}

// sql.js closes the database to copy its file and leaves it closed when the copy fails (T-670).
describe('an export out of memory', () => {
  it.each([
    ['before the copy, which it does not start', 0],
    ['at the copy', 1],
  ])(
    '%s: transaction() throws that error, the change stays, the database open',
    async (_, copies) => {
      const persist = vi.fn();
      const db = await openDatabase({ persist });
      const copy = copies ? failTheCopy(db) : vi.spyOn(db.sqlite, 'export');
      if (!copies) noRoomForAFile();

      const created = Promise.resolve().then(() => createTeam(db, { name: 'Sao Mai' }));
      await expect(created).rejects.toBe(OUT_OF_MEMORY);
      expect(copy).toHaveBeenCalledTimes(copies);
      expect(persist).toHaveBeenCalledTimes(1);
      expect(listTeams(db)).toHaveLength(1);
      const pragmas = 'SELECT * FROM pragma_foreign_keys, pragma_recursive_triggers';
      expect(db.sqlite.exec(pragmas)[0]!.values).toEqual([[1, 1]]);

      vi.unstubAllGlobals();
      createTeam(db, { name: 'Hừng Đông' });
      const saved = await openDatabase({ bytes: persist.mock.lastCall![0] as Uint8Array });
      expect(listTeams(saved)).toHaveLength(2);
    },
  );

  it('is the error to report when the database cannot open again either, and stays closed', async () => {
    const staysClosed = (db: Database) => {
      const handle = db.sqlite as unknown as { handleError(): void };
      failTheCopy(db, () =>
        vi.spyOn(handle, 'handleError').mockImplementationOnce(() => {
          throw new Error('unable to open database file');
        }),
      );
    };
    const older = (await openDatabase({ migrations: MIGRATIONS.slice(0, -1) })).export();
    const migrated = openDatabase({ bytes: older, persist: vi.fn(), check: staysClosed });
    await expect(migrated).rejects.toBe(OUT_OF_MEMORY);

    vi.unstubAllGlobals();
    const db = await openDatabase();
    staysClosed(db);
    expect(() => db.export()).toThrow(OUT_OF_MEMORY);
    // Never through its freed pointer, which a database opened since may have got.
    expect(() => db.sqlite.exec('SELECT 1')).toThrow();
  });

  // Open without them, it took rows whose foreign key points nowhere, and saved them (T-680).
  it.each(['PRAGMA foreign_keys = ON', 'PRAGMA recursive_triggers = ON'])(
    'is the error to report when the database opens again but %s fails, and closes it',
    async (pragma) => {
      const persist = vi.fn();
      const db = await openDatabase({ persist });
      createTeam(db, { name: 'Sao Mai' });
      persist.mockClear();
      const run = db.sqlite.run.bind(db.sqlite);
      let failed = 0;
      failTheCopy(db, () =>
        vi.spyOn(db.sqlite, 'run').mockImplementation((sql, params) => {
          if (sql === pragma && !failed++) throw new Error('out of WASM memory');
          return run(sql, params);
        }),
      );

      const created = Promise.resolve().then(() => createTeam(db, { name: 'Hừng Đông' }));
      await expect(created).rejects.toBe(OUT_OF_MEMORY);
      expect(failed).toBe(1);
      vi.unstubAllGlobals();
      const orphan =
        "INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES ('p', 'A', 'RM', 'missing', 'x', 'x')";
      for (const query of [
        () => db.sqlite.run(orphan),
        () => db.sqlite.exec('SELECT 1'),
        () => createTeam(db, { name: 'Bình Minh' }),
        () => db.export(),
      ]) {
        expect(query).toThrow('Database closed');
      }
      // What SQLite says of no database at all, when asked to prepare a statement.
      expect(() => listTeams(db)).toThrow('out of memory');
      expect(persist).not.toHaveBeenCalled();
      // The app closes the data it replaces, this too.
      expect(() => db.sqlite.close()).not.toThrow();
    },
  );

  it('frees the array it asks for room with before it copies the file', async () => {
    const db = await openDatabase();
    const made: Uint8Array[] = [];
    noRoomForAFile(() => false, made);

    const { length } = db.export();

    expect(made.map((array) => array.length)).toEqual([0, length]);
  });

  // It opened the file a second time, and never closed the first connection (review of #2096).
  it.each([
    ['once, stays open with it on', 1],
    ['twice, is closed', 2],
  ])('when a pragma fails after the copy, %s, on one connection', async (_, failures) => {
    const db = await openDatabase();
    const handle = db.sqlite as unknown as { db: number | null };
    const run = db.sqlite.run.bind(db.sqlite);
    const connections: unknown[] = [];
    vi.spyOn(db.sqlite, 'run').mockImplementation((sql, params) => {
      const pragma = sql === 'PRAGMA foreign_keys = ON';
      if (pragma && connections.push(handle.db) <= failures) throw OUT_OF_MEMORY;
      return run(sql, params);
    });

    expect(() => db.export()).toThrow(OUT_OF_MEMORY);

    expect(connections).toEqual([connections[0], connections[0]]);
    if (failures > 1) expect(() => db.sqlite.exec('SELECT 1')).toThrow('Database closed');
    else expect(db.sqlite.exec('PRAGMA foreign_keys')[0]!.values).toEqual([[1]]);
  });
});

// sql.js grows a file into a new array; one it could not make used to stop SQLite half way (T-681).
describe('a write out of memory', () => {
  const teamNames = (db: Database) => listTeams(db).map((team) => team.name);
  const errorFrom = (write: () => unknown): unknown => {
    try {
      write();
    } catch (error) {
      return error;
    }
    return undefined;
  };

  /** A database of the team A, its file in an array with no room to spare. */
  async function opened(prepare?: (db: Database) => void) {
    const first = await openDatabase();
    createTeam(first, { name: 'A' });
    prepare?.(first);
    const bytes = first.export();
    const persist = vi.fn<(bytes: Uint8Array) => void>();
    const saveFailed = vi.fn();
    const db = await openDatabase({ bytes, persist, saveFailed });
    return { db, persist, saveFailed, size: bytes.length };
  }

  /** With room again, `db` holds the teams `names`, takes three writes one by one, and saves them. */
  async function goesOn(db: Database, persist: Mock<(bytes: Uint8Array) => void>, names: string[]) {
    vi.unstubAllGlobals();
    expect(teamNames(db)).toEqual(names);
    for (const name of ['X', 'Y', 'Z']) createTeam(db, { name });
    const saved = await openDatabase({ bytes: persist.mock.lastCall![0] });
    expect(teamNames(saved)).toEqual([...names, 'X', 'Y', 'Z']);
    expect(saved.integrityCheck()).toEqual([]);
    const pragmas = 'SELECT * FROM pragma_foreign_keys, pragma_recursive_triggers';
    expect(db.sqlite.exec(pragmas)[0]!.values).toEqual([[1, 1]]);
  }

  it('is seen through functions of WebAssembly only sql.js gets, back as they were', async () => {
    await openDatabase();
    for (const load of [WebAssembly.instantiate, WebAssembly.instantiateStreaming]) {
      expect(String(load)).toContain('[native code]');
    }
  });

  it('at COMMIT, where the file must grow, throws that error and changes nothing', async () => {
    const { db, persist, size } = await opened();
    // Room for the copy to save, not for the file to grow.
    noRoomForAFile((bytes) => bytes > 1.06 * size);
    const names = ['A'];
    const fill = () => {
      for (let n = 100; n < 200; n++) {
        const { name } = createTeam(db, { name: `B${n} ${'x'.repeat(90)}` });
        names.push(name);
      }
    };

    expect(errorFrom(fill)).toBe(OUT_OF_MEMORY);

    expect(persist).toHaveBeenCalledTimes(names.length - 1);
    await goesOn(db, persist, names);
  });

  it.each([
    ['it alone', (n: number, at: number) => n === at],
    ['it and all after it', (n: number, at: number) => n >= at],
  ])('at any one array, %s: throws that error, or the change is in', async (_, refused) => {
    // sql.js takes the first write of a file as a slice of its memory.
    const { slice } = Int8Array.prototype;
    onTestFinished(() => void Reflect.deleteProperty(Int8Array.prototype, 'slice'));
    const outcomes = new Set<string>();
    let asked = 0;
    for (let at = 1; asked >= at - 1; at++) {
      const { db, persist, saveFailed } = await opened();
      const [team] = listTeams(db);
      asked = 0;
      const ask = noRoomForAFile(() => refused(++asked, at));
      Int8Array.prototype.slice = function (this: Int8Array, start = 0, end = this.length) {
        ask(end - start);
        return slice.call(this, start, end);
      };
      const error = errorFrom(() => updateTeam(db, team!.id, { name: 'B' }));
      Reflect.deleteProperty(Int8Array.prototype, 'slice');

      if (error) expect(error).toBe(OUT_OF_MEMORY);
      expect(persist.mock.calls.length + saveFailed.mock.calls.length).toBe(error ? 0 : 1);
      outcomes.add(error ? 'thrown' : persist.mock.lastCall ? 'saved' : 'not saved');
      await goesOn(db, persist, [error ? 'A' : 'B']);
    }
    expect([...outcomes]).toEqual(['thrown', 'not saved', 'saved']);
  });

  it.each([0.6, 3, 6])('of %s MB is in whole or not at all, whatever the room', async (mb) => {
    const fill = (db: Database, rows: number) =>
      db.sqlite.run(`INSERT INTO filler WITH RECURSIVE n(i) AS
        (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${rows}) SELECT randomblob(1000) FROM n`);
    const content = (db: Database) =>
      db.sqlite.exec('SELECT count(*), group_concat(hex(substr(bytes, 1, 4))) FROM filler');
    const outcomes = new Set<string>();
    for (const room of [0, 0.1, 0.3, 0.5, 0.8, 1, 1.2, 1.4, 1.8, 2.5, 4, 6, 9]) {
      const { db, persist, saveFailed } = await opened((first) => {
        first.sqlite.run('CREATE TABLE filler (bytes BLOB)');
        fill(first, 1000);
      });
      let expected = content(db);
      let out = false;
      noRoomForAFile((size) => (out ||= size > room * 1e6));
      let written: typeof expected = [];
      const error = errorFrom(() =>
        db.transaction(() => {
          db.sqlite.run('UPDATE filler SET bytes = randomblob(1000)');
          fill(db, mb * 1000);
          written = content(db);
        }),
      );
      if (error) expect(error).toBe(OUT_OF_MEMORY);
      else expected = written;
      expect(persist.mock.calls.length + saveFailed.mock.calls.length).toBe(error ? 0 : 1);
      // No part of it is read either, not even while there is no room to undo it.
      const refused = errorFrom(() => expect(content(db)).toEqual(expected));
      if (refused) expect(String(refused)).toMatch('Error: still out of memory');
      outcomes.add(error ? 'thrown' : 'in');
      await goesOn(db, persist, ['A']);
      expect(content(db)).toEqual(expected);
      db.sqlite.close();
    }
    expect([...outcomes]).toEqual(['thrown', 'in']);
  });

  // SQLite cuts a file longer than its data once COMMIT is done, into a new array (review of #2097).
  it('after a large nested transaction undone, saves what COMMIT did or changes nothing', async () => {
    const { db, persist, saveFailed } = await opened();
    let inner: unknown;
    const error = errorFrom(() =>
      db.transaction(() => {
        db.sqlite.run("UPDATE teams SET name = 'B'");
        const undone = () => {
          db.sqlite.run('CREATE TABLE t AS SELECT zeroblob(3e6)');
          throw new Error('boom');
        };
        inner = errorFrom(() => db.transaction(undone));
        noRoomForAFile(() => true);
      }),
    );

    expect(inner).toEqual(new Error('boom'));
    expect(saveFailed).toHaveBeenCalledTimes(error ? 0 : 1);
    await goesOn(db, persist, [error ? 'A' : 'B']);
  });

  it.each([
    ['goes on to do', undefined],
    ['throws after it', new Error('boom')],
  ])('in a nested transaction undoes the outer one too, whatever that %s', async (_, other) => {
    const { db, persist } = await opened();
    const inner: unknown[] = [];
    const outer = () =>
      db.transaction(() => {
        createTeam(db, { name: 'B' });
        noRoomForAFile(() => true);
        const write = () => db.sqlite.run('CREATE TABLE t AS SELECT 1');
        inner.push(errorFrom(() => db.transaction(write)));
        // Again: SQLite undoes the transaction opened for what comes after the first error, too.
        inner.push(errorFrom(write));
        vi.unstubAllGlobals();
        db.sqlite.run("UPDATE teams SET name = 'C' WHERE name = 'A'");
        if (other) throw other;
      });

    expect(errorFrom(outer)).toBe(OUT_OF_MEMORY);

    expect(inner[0]).toBe(OUT_OF_MEMORY);
    expect(inner[1]).toEqual(new Error('still out of memory'));
    expect(persist).not.toHaveBeenCalled();
    await goesOn(db, persist, ['A']);
  });

  // The memory of SQLite, not that of its files. sql.js binds NULL for a text it has no memory to
  // copy, and says nothing: the note was lost, the appointment saved (T-710).
  it.each([
    [9e6, 40],
    [20_000, 40],
    [20_000, 0],
  ])('to save %s characters, %s blocks free: throws, changes nothing', async (n, free) => {
    const { db, persist, rm } = await setup();
    const lan = createCustomer(db, { name: 'Lan', rmId: rm.id, stage: 'N3', date: d(1, 9) });
    persist.mockClear();
    const triggerNote = 'x'.repeat(n);
    const booking = { customerId: lan.id, rmId: rm.id, date: d(28, 9), triggerNote };
    const schedule = () => scheduleAppointment(db, { ...booking, triggerType: 'OTHER' });
    const { fill, giveBack } = await sqliteMemory();
    fill(free);
    expect(errorFrom(schedule)).toEqual(new Error('out of memory'));
    giveBack();
    expect(listAppointments(db)).toEqual([]);
    expect(persist).not.toHaveBeenCalled();
    schedule();
    const saved = await openDatabase({ bytes: persist.mock.lastCall![0] as Uint8Array });
    expect(listAppointments(saved).map((a) => a.triggerNote === triggerNote)).toEqual([true]);
  });

  // Without memory for the SQL itself, sql.js ran nothing: the read answered no rows.
  it.each([
    ['value', 'SELECT length(?)', 'x'.repeat(20_000)],
    ['SQL', `SELECT length(?) -- ${'x'.repeat(20_000)}`, ''],
  ])('for a read, whose %s is long: throws', async (_, sql, value) => {
    const { db } = await opened();
    const { fill, giveBack } = await sqliteMemory();
    fill(40);
    expect(errorFrom(() => selectRows(db, sql, [value]))).toEqual(new Error('out of memory'));
    giveBack();
    expect(selectRows(db, sql, [value])).toEqual([[value.length]]);
  });

  // As `opened`, but in blocks of 16 KB: SQLite could not set aside the small ones it takes for its
  // statements. And as after a save: it reads the schema anew, which expires those it has.
  async function openedShort(prepare?: (db: Database) => void) {
    const bytes = (await opened(prepare)).db.export();
    const { fill, giveBack } = await sqliteMemory();
    fill(40);
    const persist = vi.fn<(bytes: Uint8Array) => void>();
    const db = await openDatabase({ bytes, persist });
    db.export();
    giveBack();
    return { db, persist, fill, giveBack };
  }

  const LARGE_ROW = 'CREATE TABLE t AS SELECT zeroblob(1e6)';
  const READ = 'SELECT CAST(zeroblob(9000) AS TEXT) FROM teams'; // SQLite tells of it at the reset.
  it.each([
    ['UPDATE teams SET name = ?', 40],
    [LARGE_ROW, 40],
    [LARGE_ROW, 0],
    [READ, 0],
  ])('for %s in a nested transaction, %s blocks free, undoes the outer one', async (sql, free) => {
    const { db, persist, fill, giveBack } = await openedShort();
    const write = () => {
      const statement = db.sqlite.prepare(sql);
      if (sql === READ) statement.step();
      fill(free);
      if (sql === READ) return statement.get() && statement.free();
      statement.run(sql === LARGE_ROW ? [] : ['x'.repeat(20_000)]);
    };
    const seen: unknown[] = [];
    const outer = () =>
      db.transaction(() => {
        createTeam(db, { name: 'B' });
        seen.push(errorFrom(() => db.transaction(write)));
        giveBack();
        seen.push(teamNames(db));
        db.sqlite.run("UPDATE teams SET name = 'C' WHERE name = 'A'");
        createTeam(db, { name: 'D' });
      });
    expect(errorFrom(outer)).toEqual(new Error('out of memory'));
    expect(seen).toEqual([new Error('out of memory'), ['A']]);
    expect(persist).not.toHaveBeenCalled();
    await goesOn(db, persist, ['A']);
  });

  // Who reads by a statement of sql.js may end it so: `false` was all the reset said (T-711).
  it.each([
    ['reset()', (read: Statement) => read.reset()],
    ['bind([])', (read: Statement) => read.bind([])],
  ])('for a read, told at its %s before free(), undoes all, though caught', async (_, end) => {
    const { db, persist, fill, giveBack } = await openedShort();
    const read = () => {
      const statement = db.sqlite.prepare(READ);
      statement.step();
      fill(0);
      statement.get();
      end(statement);
      statement.free();
    };
    let seen: unknown;
    const caught = () =>
      db.transaction(() => {
        createTeam(db, { name: 'B' });
        seen = errorFrom(read);
        giveBack();
        createTeam(db, { name: 'D' });
      });
    expect(errorFrom(caught)).toEqual(new Error('out of memory'));
    expect(seen).toEqual(new Error('out of memory'));
    expect(persist).not.toHaveBeenCalled();
    await goesOn(db, persist, ['A']);
  });

  it('is told apart from a taken key, told only once: the transaction goes on', async () => {
    const { db, persist } = await opened();
    const told = db.transaction(() => {
      createTeam(db, { name: 'B' });
      const insert = db.sqlite.prepare('INSERT INTO teams SELECT * FROM teams');
      return [errorFrom(() => insert.step()), errorFrom(() => insert.free())].map(String);
    });
    expect(told).toEqual([expect.stringContaining('UNIQUE constraint failed'), 'undefined']);
    await goesOn(db, persist, ['A', 'B']);
  });

  // WebAssembly stops on memory that is broken: the command said it was done (T-711).
  it.each([
    ['the last reset of its INSERT', true],
    ['the question why that reset failed', false],
  ])('throws the error that broke SQLite at %s, and saves nothing', async (_, now) => {
    const { db, persist } = await opened();
    const statements = statementsOf(db);
    const trap = new WebAssembly.RuntimeError('memory access out of bounds');
    const { reset } = statements;
    let [resets, last] = [0, Infinity];
    const spy = vi.spyOn(statements, 'reset').mockImplementation(function (this: Statement) {
      if (!this.getSQL().startsWith('insert into "teams"') || ++resets !== last)
        return reset.call(this);
      if (now) throw trap;
      vi.spyOn(sqliteOf(db), 'handleError').mockImplementationOnce(() => {
        throw trap;
      });
    });
    onTestFinished(() => spy.mockRestore());
    createTeam(db, { name: 'B' });
    [resets, last] = [0, resets];
    persist.mockClear();
    expect(errorFrom(() => createTeam(db, { name: 'C' }))).toBe(trap);
    expect(persist).not.toHaveBeenCalled();
    await goesOn(db, persist, ['A', 'B']);
  });

  // Else `handleError`, told of the error, would call itself for each of the two, without end.
  it('for ROLLBACK and BEGIN too, asks each only once, and undoes all in the end', async () => {
    const { db, persist } = await opened();
    const told = vi.spyOn(sqliteOf(db), 'handleError');
    const prepare = db.sqlite.prepare.bind(db.sqlite);
    const codes = () => told.mock.calls.filter(([code]) => code === 7).length;
    let asked = 0;
    const caught = () =>
      db.transaction(() => {
        createTeam(db, { name: 'B' });
        const short = vi.spyOn(db.sqlite, 'prepare').mockImplementation((sql, params) => {
          if (codes() < 9) sqliteOf(db).handleError(7);
          return prepare(sql, params);
        });
        errorFrom(() => sqliteOf(db).handleError(7));
        asked = codes();
        short.mockRestore();
        createTeam(db, { name: 'D' });
      });
    expect(errorFrom(caught)).toEqual(new Error('out of memory'));
    expect(asked).toBe(3);
    expect(persist).not.toHaveBeenCalled();
    await goesOn(db, persist, ['A']);
  });

  it.each([
    ['a read', 'out of memory'],
    ['another error', 'boom'],
    ['COMMIT, which saves it', undefined],
  ])('0 blocks free, for %s: all or nothing', async (what, message) => {
    const { db, persist, fill, giveBack } = await openedShort();
    const refused = () => {
      if (what !== 'a read') createTeam(db, { name: 'B' });
      const read = db.sqlite.prepare('SELECT count(*) FROM people');
      fill(0);
      if (what === 'a read') read.run();
      if (what === 'another error') throw new Error(message);
    };
    expect(errorFrom(() => db.transaction(refused))).toEqual(message && new Error(message));
    giveBack();
    expect(persist).toHaveBeenCalledTimes(message ? 0 : 1);
    await goesOn(db, persist, message ? ['A'] : ['A', 'B']);
  });

  // Dọn sạch turns the foreign keys off around its transaction, and needs memory to turn them on.
  it('in Dọn sạch, right after a refused command, purges nothing; the foreign keys are on', async () => {
    const { db, persist, fill, giveBack } = await openedShort((first) => {
      softDeleteTeam(first, createTeam(first, { name: 'B' }).id);
    });
    expect(codeOf(() => createTeam(db, { name: 'A' }))).toBe('TEAM_NAME_TAKEN');
    const run = db.sqlite.run.bind(db.sqlite);
    vi.spyOn(db.sqlite, 'run').mockImplementation((sql, params) => {
      if (sql.startsWith('DELETE FROM teams')) fill(0);
      return run(sql, params);
    });
    expect(errorFrom(() => purgeTrash(db))).toEqual(new Error('out of memory'));
    giveBack();
    expect(db.sqlite.exec('PRAGMA foreign_keys')[0]!.values).toEqual([[1]]);
    expect(selectRows(db, 'SELECT name FROM teams ORDER BY name')).toEqual([['A'], ['B']]);
    await goesOn(db, persist, ['A']);
  });

  // `run` of sql.js does not free a statement whose text is refused: its connection never closed.
  it('for a text given to run() leaves nothing of it in memory, try after try', async () => {
    const { db } = await opened();
    const { fill, giveBack } = await sqliteMemory();
    const blocks: number[] = [];
    for (let n = 0; n < 8; n++) {
      blocks.push(fill(40));
      const write = () => db.sqlite.run('UPDATE teams SET name = ?', ['x'.repeat(20_000)]);
      expect(errorFrom(write)).toEqual(new Error('out of memory'));
      giveBack();
      db.export();
    }
    expect(blocks[1]! - blocks[7]!).toBeLessThan(5);
  });
});

describe('integrityCheck', () => {
  it('finds nothing in a whole database, new or saved', async () => {
    const db = await openDatabase();
    expect(db.integrityCheck()).toEqual([]);
    createTeam(db, { name: 'Sao Mai' });
    expect((await openDatabase({ bytes: db.export() })).integrityCheck()).toEqual([]);
  });

  // By an error, or in the row of the damage it then sees: a whole file was said damaged (T-711).
  it('throws when memory runs out during the check, whichever way SQLite tells of it', async () => {
    const first = await openDatabase();
    for (let n = 0; n < 12; n++) {
      const team = `INSERT INTO teams (id, name, created_at, updated_at) VALUES (?, ?, 'x', 'x')`;
      first.sqlite.run(team, [`t${n}`, `${n} ${'x'.repeat(30_000)}`]);
    }
    const bytes = first.export();
    const { fill, giveBack } = await sqliteMemory();
    const ways = new Set<string>();
    for (let free = 0; free < 10; free++) {
      const db = await openDatabase({ bytes });
      const statements = statementsOf(db);
      const { step } = statements;
      const started = vi.spyOn(statements, 'step').mockImplementation(function (this: Statement) {
        started.mockRestore();
        fill(free);
        return step.call(this);
      });
      const exec = vi.spyOn(db.sqlite, 'exec');

      expect(() => db.integrityCheck()).toThrow(new Error('out of memory'));

      giveBack();
      ways.add(exec.mock.results[0]!.type);
      expect(db.integrityCheck()).toEqual([]);
      db.sqlite.close();
    }
    expect([...ways].sort()).toEqual(['return', 'throw']);
  });

  // One byte off in a key of an index leaves every page whole: `quick_check` says ok, while
  // lookups through the index miss the row (DR6-73).
  it('finds an index whose key no longer matches its row', async () => {
    const db = await openDatabase();
    createTeam(db, { name: 'Sao Mai' });
    const bytes = withIndexKeyOff(db, 'teams_active_name', 'Sao Mai');

    const opened = await openDatabase({ bytes });

    expect(opened.sqlite.exec('PRAGMA quick_check')[0]!.values).toEqual([['ok']]);
    expect(opened.integrityCheck()).toEqual([
      expect.stringContaining('missing from index teams_active_name'),
    ]);
  });

  it('finds any damaged page of a file that still opens, also one that stops the check (DR6-06)', async () => {
    const db = await openDatabase();
    for (let n = 0; n < 100; n++) createTeam(db, { name: `Team ${n} ${'x'.repeat(100)}` });
    const bytes = db.export();
    const pageSize = (bytes[16]! << 8) | bytes[17]!;
    const found: string[][] = [];
    // Page 1 holds the header and the schema: damaged, the file does not open at all.
    for (let page = 1; page < bytes.length / pageSize; page++) {
      const damaged = bytes.slice();
      damaged.fill(0xff, page * pageSize, (page + 1) * pageSize);
      const opened = await openDatabase({ bytes: damaged }).catch(() => undefined);
      if (opened?.schemaVersion() === LATEST_SCHEMA_VERSION) found.push(opened.integrityCheck());
    }

    expect(found.length).toBeGreaterThan(10);
    expect(found.filter((problems) => problems.length === 0)).toEqual([]);
    expect(found).toContainEqual(['database disk image is malformed']);
  });
});

describe('schema constraints', () => {
  const insertPerson = (role: string, teamId: string | null) =>
    `INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES ('p', 'A', '${role}', ${teamId === null ? 'NULL' : `'${teamId}'`}, 'x', 'x')`;

  it('rejects an unknown role and an RM or TL without team', async () => {
    const db = await openDatabase();

    expect(() => db.sqlite.run(insertPerson('CEO', null))).toThrow(/CHECK/);
    expect(() => db.sqlite.run(insertPerson('RE', 't'))).toThrow(/people_role/);
    expect(() => db.sqlite.run(insertPerson('RM', null))).toThrow(/CHECK/);
    expect(() => db.sqlite.run(insertPerson('TL', null))).toThrow(/CHECK/);
    db.sqlite.run(insertPerson('BDM', null));
  });

  // DR6-52: the other half of spec §3.2 — an IS, BD or BDM never belongs to a team (#252).
  it('rejects an IS, BD or BDM with a team', async () => {
    const db = await openDatabase();
    db.sqlite.run(
      `INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'A', 'x', 'x')`,
    );

    for (const role of ['IS', 'BD', 'BDM']) {
      expect(() => db.sqlite.run(insertPerson(role, 't'))).toThrow(
        /CHECK constraint failed: people_team_none/,
      );
    }
    db.sqlite.run(insertPerson('TL', 't'));
  });

  it('keeps team names unique among teams that are not deleted', async () => {
    const db = await openDatabase();
    const insertTeam = (id: string, deletedAt: string | null) =>
      db.sqlite.run(
        'INSERT INTO teams (id, name, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?)',
        [id, 'Sao Mai', 'x', 'x', deletedAt],
      );

    insertTeam('a', 'x');
    insertTeam('b', null);
    expect(() => insertTeam('c', null)).toThrow(/UNIQUE/);
  });

  async function withCustomer() {
    const db = await openDatabase();
    db.sqlite.run(
      "INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'T', 'x', 'x')",
    );
    db.sqlite.run(insertPerson('RM', 't'));
    db.sqlite.run(
      "INSERT INTO customers (id, code, name, rm_id, stage, created_at, updated_at) VALUES ('c', 'K-0001', 'B', 'p', 'N4', 'x', 'x')",
    );
    return db;
  }

  it('rejects unknown stages in stage transitions', async () => {
    const db = await withCustomer();
    const insert = (seq: number, from: string | null, to: string) =>
      db.sqlite.run(
        "INSERT INTO stage_transitions (id, customer_id, seq, from_stage, to_stage, date, created_at) VALUES (?, 'c', ?, ?, ?, '2026-01-01', 'x')",
        [`s${seq}`, seq, from, to],
      );

    insert(1, null, 'N4');
    insert(2, 'N4', 'N3');
    expect(() => insert(3, 'N9', 'N2')).toThrow(/CHECK/);
    expect(() => insert(4, 'N3', 'N9')).toThrow(/CHECK/);
  });

  it('requires the meeting outcome only on met appointments', async () => {
    const db = await withCustomer();
    const insert = (
      id: string,
      status: string,
      stageAfter: string | null,
      nextStep: string | null,
    ) =>
      db.sqlite.run(
        "INSERT INTO appointments (id, customer_id, rm_id, date, status, trigger_type, stage_after, next_step, note, created_at, updated_at) VALUES (?, 'c', 'p', '2026-01-01', ?, 'OTHER', ?, ?, '', 'x', 'x')",
        [id, status, stageAfter, nextStep],
      );

    insert('a1', 'SCHEDULED', null, null);
    insert('a2', 'MET', 'N3', 'Gửi bảng minh họa');
    expect(() => insert('a3', 'MET', null, 'x')).toThrow(/CHECK/);
    expect(() => insert('a4', 'MET', 'N3', null)).toThrow(/CHECK/);
    expect(() => insert('a5', 'NO_SHOW', 'N3', null)).toThrow(/CHECK/);
    expect(() => insert('a6', 'DONE', null, null)).toThrow(/CHECK/);
  });

  it('keeps an outcome reviewer only on met appointments, and only an existing person (D9)', async () => {
    const db = await withCustomer();
    const insert = (id: string, status: string, reviewer: string) =>
      db.sqlite.run(
        "INSERT INTO appointments (id, customer_id, rm_id, date, status, trigger_type, stage_after, next_step, note, created_at, updated_at, outcome_reviewer_id) VALUES (?, 'c', 'p', '2026-01-01', ?, 'OTHER', ?, ?, '', 'x', 'x', ?)",
        [id, status, status === 'MET' ? 'N3' : null, status === 'MET' ? 'x' : null, reviewer],
      );

    insert('a1', 'MET', 'p');
    expect(() => insert('a2', 'NO_SHOW', 'p')).toThrow(/CHECK/);
    expect(() => insert('a3', 'MET', 'nobody')).toThrow(/FOREIGN KEY/);
  });

  it('keeps policy amounts positive and issue data paired and not before submission', async () => {
    const db = await withCustomer();
    const insert = (id: string, fyp: number, issuedDate: string | null, issuedFyp: number | null) =>
      db.sqlite.run(
        "INSERT INTO policies (id, customer_id, rm_id, submitted_date, submitted_fyp, issued_date, issued_fyp, created_at, updated_at) VALUES (?, 'c', 'p', '2026-03-10', ?, ?, ?, 'x', 'x')",
        [id, fyp, issuedDate, issuedFyp],
      );

    insert('h1', 1, null, null);
    insert('h2', 1, '2026-03-10', 1);
    expect(() => insert('h3', 0, null, null)).toThrow(/CHECK/);
    expect(() => insert('h4', 1, '2026-03-10', null)).toThrow(/CHECK/);
    expect(() => insert('h5', 1, null, 1)).toThrow(/CHECK/);
    expect(() => insert('h6', 1, '2026-03-09', 1)).toThrow(/CHECK/);
    expect(() => insert('h7', 1, '2026-03-10', 0)).toThrow(/CHECK/);
  });

  // B1a (golden `docs/golden/chi-so.md` mục 4.4 point 2): cancelled only once issued, on its issue
  // day at the earliest (G39).
  it('keeps a cancellation day only on an issued policy, not before its issue', async () => {
    const db = await withCustomer();
    const insert = (id: string, issuedDate: string | null, cancelledDate: string | null) =>
      db.sqlite.run(
        "INSERT INTO policies (id, customer_id, rm_id, submitted_date, submitted_fyp, issued_date, issued_fyp, cancelled_date, created_at, updated_at) VALUES (?, 'c', 'p', '2026-03-10', 1, ?, ?, ?, 'x', 'x')",
        [id, issuedDate, issuedDate === null ? null : 1, cancelledDate],
      );

    insert('h1', '2026-03-12', null);
    insert('h2', '2026-03-12', '2026-03-12');
    insert('h3', '2026-03-12', '2026-04-02');
    expect(() => insert('h4', null, '2026-03-12')).toThrow(
      /CHECK constraint failed: policies_cancelled/,
    );
    expect(() => insert('h5', '2026-03-12', '2026-03-11')).toThrow(
      /CHECK constraint failed: policies_cancelled/,
    );
    expect(() =>
      db.sqlite.run("UPDATE policies SET issued_date = NULL, issued_fyp = NULL WHERE id = 'h2'"),
    ).toThrow(/CHECK constraint failed: policies_cancelled/);
    expect(() =>
      db.sqlite.run("UPDATE policies SET issued_date = '2026-04-03' WHERE id = 'h3'"),
    ).toThrow(/CHECK constraint failed: policies_cancelled/);
  });

  it('checks KYC sources, trường, fact statuses and the material flag', async () => {
    const db = await withCustomer();
    const note = (id: string, seq: number, source: string) =>
      db.sqlite.run(
        "INSERT INTO kyc_notes (id, customer_id, seq, text, created_date, source, created_at) VALUES (?, 'c', ?, 'x', '2026-01-01', ?, 'x')",
        [id, seq, source],
      );
    const fact = (id: string, seq: number, field: string, status: string) =>
      db.sqlite.run(
        "INSERT INTO kyc_facts (id, customer_id, seq, field, value_json, note_id, confirmed_date, status, created_at, updated_at) VALUES (?, 'c', ?, ?, '1', 'n1', '2026-01-01', ?, 'x', 'x')",
        [id, seq, field, status],
      );
    const version = (id: string, seq: number, material: number) =>
      db.sqlite.run(
        "INSERT INTO kyc_versions (id, customer_id, seq, hash, date, material, created_at) VALUES (?, 'c', ?, 'h', '2026-01-01', ?, 'x')",
        [id, seq, material],
      );

    note('n1', 1, 'RM');
    note('n2', 2, 'SYSTEM');
    expect(() => note('n3', 3, 'AI')).toThrow(/CHECK/);
    expect(() => note('n5', 3, 'RE')).toThrow(/kyc_notes_source/);
    expect(() => note('n4', 2, 'RM')).toThrow(/UNIQUE/);
    fact('f1', 1, 'childrenCount', 'active');
    expect(() => fact('f2', 2, 'shoeSize', 'active')).toThrow(/CHECK/);
    expect(() => fact('f3', 3, 'childrenCount', 'deleted')).toThrow(/CHECK/);
    expect(() => fact('f4', 1, 'occupation', 'active')).toThrow(/UNIQUE/);
    version('v1', 1, 1);
    expect(() => version('v2', 2, 2)).toThrow(/CHECK/);
  });
});

describe('migrating a saved database', () => {
  const rowsOf = (sqlite: SqlJsDatabase, table: string) =>
    sqlite.exec(`SELECT * FROM ${table} ORDER BY rowid`)[0]?.values ?? [];
  /** Rows saved before migration 0013 as it leaves them: a role or a KYC note source RE is RM (A2). */
  const withRm = (rows: ReturnType<typeof rowsOf>) =>
    rows.map((row) => row.map((value) => (value === 'RE' ? 'RM' : value)));
  /** Where migration 0018 puts the cancellation day of a policy (B1a): after the issued FYP. */
  const CANCELLED_AT = 7;
  /** Where an appointment saved before D1 holds its case size and its last change. */
  const [CASE_SIZE, UPDATED_AT] = [10, 14];
  /**
   * Rows of `table` saved before B1a, C3 and D1 as their migrations leave them: a policy not
   * cancelled, a team in the default look (0019 adds its colour and icon last), an appointment's
   * case size entered at its last change (0020 adds the stamp last, 0021 fills it).
   */
  const asMigrated = (table: string, rows: ReturnType<typeof rowsOf>) =>
    table === 'policies'
      ? rows.map((row) => row.toSpliced(CANCELLED_AT, 0, null))
      : table === 'teams'
        ? rows.map((row) => [...row, null, null])
        : table === 'appointments'
          ? rows.map((row) => [...row, row[CASE_SIZE] === null ? null : row[UPDATED_AT]!])
          : rows;
  /** How SQLite runs `query`, one step a line. */
  const queryPlan = (db: Database, query: string) =>
    db.sqlite
      .exec(`EXPLAIN QUERY PLAN ${query}`)[0]!
      .values.map((row) => String(row.at(-1)))
      .join('\n');

  /** A database file saved by the app before the outcome reviewer (schema version 4), with data. */
  async function savedAtVersion4() {
    const SQL = await initSqlJs();
    const sqlite = new SQL.Database();
    sqlite.run('PRAGMA foreign_keys = ON');
    for (const migration of MIGRATIONS.slice(0, 4)) {
      sqlite.exec(migration.sql);
      sqlite.run('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)', [
        migration.id,
        'x',
      ]);
    }
    sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES
        ('re', 'An', 'RE', 't', 'x', 'x'), ('tl', 'Hà', 'TL', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, re_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 're', 'N2', 'x', 'x');
      INSERT INTO appointments (id, customer_id, re_id, date, time, status, trigger_type, trigger_note,
          stage_after, next_step, expected_case_size, note, rescheduled_from_id, created_at, updated_at)
        VALUES
        ('a1', 'c', 're', '2026-09-10', '09:30', 'MET', 'REFERRAL', 'Chị Mai', 'N2', 'Gửi minh họa',
          500000000, 'Quan tâm hưu trí', NULL, 'x', 'x'),
        ('a2', 'c', 're', '2026-09-20', NULL, 'RESCHEDULED', 'OTHER', NULL, NULL, NULL, NULL,
          'KH bận', NULL, 'x', 'x'),
        ('a3', 'c', 're', '2026-09-25', NULL, 'SCHEDULED', 'OTHER', NULL, NULL, NULL, NULL, '',
          'a2', 'x', 'x');
      INSERT INTO appointment_coordinators (appointment_id, person_id) VALUES ('a1', 'tl');
      INSERT INTO stage_transitions (id, customer_id, seq, from_stage, to_stage, date, appointment_id,
          created_at) VALUES
        ('s1', 'c', 1, NULL, 'N3', '2026-09-01', NULL, 'x'),
        ('s2', 'c', 2, 'N3', 'N2', '2026-09-10', 'a1', 'x');
    `);
    return sqlite;
  }

  it('adds the outcome reviewer to a database with data, keeping every row and foreign key', async () => {
    const old = await savedAtVersion4();
    const tables = ['people', 'customers', 'appointment_coordinators', 'stage_transitions'];
    const before = Object.fromEntries(tables.map((table) => [table, rowsOf(old, table)]));
    const appointmentsBefore = rowsOf(old, 'appointments');

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    for (const table of tables) expect(rowsOf(db.sqlite, table)).toEqual(withRm(before[table]!));
    // The new column comes last and is empty on every existing appointment (then D1's stamp).
    expect(rowsOf(db.sqlite, 'appointments')).toEqual(
      asMigrated('appointments', appointmentsBefore).map((row) => row.toSpliced(-1, 0, null)),
    );
    expect(columnNames(db, 'appointments').at(-2)).toBe('outcome_reviewer_id');
    expect(foreignKeys(db, 'appointments')).toContain('outcome_reviewer_id->people.id');
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('checks the outcome reviewer on the migrated table as on a new one', async () => {
    const db = await openDatabase({ bytes: (await savedAtVersion4()).export() });
    const setReviewer = (id: string, reviewer: string) =>
      db.sqlite.run('UPDATE appointments SET outcome_reviewer_id = ? WHERE id = ?', [reviewer, id]);

    setReviewer('a1', 'tl');
    expect(() => setReviewer('a3', 'tl')).toThrow(/CHECK/);
    expect(() => setReviewer('a1', 'nobody')).toThrow(/FOREIGN KEY/);
  });

  /** A database file saved before the lookup indexes (schema version 9), with data. */
  async function savedAtVersion9() {
    const db = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= 9) });
    db.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('re', 'An', 'RE', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, re_id, stage, created_at, updated_at, deleted_at)
        VALUES ('c', 'K-0001', 'Lan', 're', 'N2', 'x', 'x', 'y');
      INSERT INTO appointments (id, customer_id, re_id, date, status, trigger_type, stage_after,
          next_step, note, created_at, updated_at, deleted_at)
        VALUES ('a1', 'c', 're', '2026-09-10', 'MET', 'OTHER', 'N2', 'Gửi minh họa', '', 'x', 'x',
          'y');
      INSERT INTO stage_transitions (id, customer_id, seq, from_stage, to_stage, date, appointment_id,
          created_at, deleted_at) VALUES
        ('s1', 'c', 1, NULL, 'N3', '2026-09-01', NULL, 'x', NULL),
        ('s2', 'c', 2, 'N3', 'N2', '2026-09-10', 'a1', 'x', 'y');
      INSERT INTO policies (id, customer_id, re_id, submitted_date, submitted_fyp, created_at,
          updated_at) VALUES ('p', 'c', 're', '2026-09-12', 24000000, 'x', 'x');
    `);
    return db;
  }

  it('adds the lookups of a customer and an appointment to a database with data (DR6-44)', async () => {
    const old = await savedAtVersion9();
    const tables = ['customers', 'appointments', 'stage_transitions', 'policies'];
    const before = tables.map((table) => rowsOf(old.sqlite, table));

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(tables.map((table) => rowsOf(db.sqlite, table))).toEqual(
      before.map((rows, i) => asMigrated(tables[i]!, rows)),
    );
    // Thùng rác, the profile and 5f look these up per record: an index, no scan of the table.
    const plan = (query: string) => queryPlan(db, query);
    expect(plan("SELECT COUNT(*) FROM appointments WHERE customer_id = 'c'")).toMatch(
      /INDEX appointments_customer\b/,
    );
    expect(plan("SELECT COUNT(*) FROM policies WHERE customer_id = 'c'")).toMatch(
      /INDEX policies_customer\b/,
    );
    expect(plan("SELECT * FROM stage_transitions WHERE appointment_id = 'a1'")).toMatch(
      /INDEX stage_transitions_appointment\b/,
    );
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
  });

  /**
   * A database file saved before the lookups of Thùng rác (schema version 12), with data: a deleted
   * Dời lịch and the appointment booked from it, which keeps it from the purge (TR-12).
   */
  async function savedAtVersion12() {
    const db = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= 12) });
    db.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('re', 'An', 'RE', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, re_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 're', 'N3', 'x', 'x');
      INSERT INTO stage_transitions (id, customer_id, seq, from_stage, to_stage, date, created_at)
        VALUES ('s1', 'c', 1, NULL, 'N3', '2026-09-01', 'x');
      INSERT INTO appointments (id, customer_id, re_id, date, time, status, trigger_type, note,
          rescheduled_from_id, created_at, updated_at, deleted_at) VALUES
        ('a1', 'c', 're', '2026-10-08', '10:00', 'RESCHEDULED', 'OTHER', '', NULL, 'x', 'x',
          '2026-10-10T11:05:00.000Z'),
        ('a2', 'c', 're', '2026-10-15', '10:00', 'SCHEDULED', 'OTHER', '', 'a1', 'x', 'x', NULL);
    `);
    return db;
  }

  it('adds the lookups of Thùng rác to a database with data, which the purge starts from (CL3-A29)', async () => {
    const old = await savedAtVersion12();
    const tables = ['customers', 'appointments', 'stage_transitions'];
    const before = tables.map((table) => rowsOf(old.sqlite, table));
    // The purge reads the column of the RM as rm_id, which a file of version 12 calls re_id (A3):
    // so named while it reads the file, then re_id again, as the file holds it.
    const renameRm = (from: string, to: string) => {
      for (const table of ['customers', 'appointments', 'policies']) {
        old.sqlite.run(`ALTER TABLE ${table} RENAME COLUMN ${from} TO ${to}`);
      }
    };
    renameRm('re_id', 'rm_id');
    const purge = previewPurge(old);
    renameRm('rm_id', 're_id');

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(tables.map((table) => rowsOf(db.sqlite, table))).toEqual(
      before.map((rows, i) => asMigrated(tables[i]!, rows)),
    );
    expect(purge.kept).toEqual([expect.objectContaining({ kind: 'appointment', id: 'a1' })]);
    // What the purge keeps is looked for from the deleted appointments, then what was booked from
    // each: two lookups by index, no scan of the appointments.
    const exec = vi.spyOn(db.sqlite, 'exec');
    expect(previewPurge(db)).toEqual(purge);
    const kept = exec.mock.calls.map(([sql]) => sql).find((sql) => sql.includes('WITH RECURSIVE'));
    exec.mockRestore();
    const plan = queryPlan(db, kept!);
    expect(plan).toMatch(/SEARCH f USING INDEX appointments_deleted\b/);
    expect(plan).toMatch(
      /SEARCH a USING INDEX appointments_rescheduled_from \(rescheduled_from_id=\?\)/,
    );
    expect(plan).not.toMatch(/SCAN [af]\b/);
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
  });

  /** A database file saved before an IS, BD or BDM had to be without team (version 10), with data. */
  async function savedAtVersion10() {
    const db = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= 10) });
    db.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at, deleted_at) VALUES
        ('re', 'An', 'RE', 't', 'x', 'x', NULL), ('tl', 'Hà', 'TL', 't', 'x', 'x', NULL),
        ('is', 'Bình', 'IS', NULL, 'x', 'x', NULL), ('bd', 'Chi', 'BD', NULL, 'x', 'x', 'y'),
        ('bdm', 'Dũng', 'BDM', NULL, 'x', 'x', NULL);
      INSERT INTO customers (id, code, name, re_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 're', 'N2', 'x', 'x');
      INSERT INTO appointments (id, customer_id, re_id, date, status, trigger_type, stage_after,
          next_step, note, outcome_reviewer_id, created_at, updated_at)
        VALUES ('a1', 'c', 're', '2026-09-10', 'MET', 'OTHER', 'N2', 'Gửi minh họa', '', 'bdm',
          'x', 'x');
      INSERT INTO appointment_coordinators (appointment_id, person_id) VALUES ('a1', 'is');
      INSERT INTO stage_transitions (id, customer_id, seq, from_stage, to_stage, date, appointment_id,
          created_at) VALUES
        ('s1', 'c', 1, NULL, 'N3', '2026-09-01', NULL, 'x'),
        ('s2', 'c', 2, 'N3', 'N2', '2026-09-10', 'a1', 'x');
    `);
    return db;
  }

  it('checks that an IS, BD or BDM has no team on a database with data (DR6-52)', async () => {
    const old = await savedAtVersion10();
    const tables = ['people', 'customers', 'appointments', 'appointment_coordinators'];
    const before = tables.map((table) => rowsOf(old.sqlite, table));

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(tables.map((table) => rowsOf(db.sqlite, table))).toEqual(
      before.map((rows, i) => asMigrated(tables[i]!, withRm(rows))),
    );
    expect(foreignKeys(db, 'people')).toContain('team_id->teams.id');
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
    expect(() => db.sqlite.run("UPDATE people SET team_id = 't' WHERE id = 'is'")).toThrow(
      /CHECK constraint failed: people_team_none/,
    );
    expect(() => db.sqlite.run("UPDATE people SET role = 'RM' WHERE id = 'bdm'")).toThrow(
      /CHECK constraint failed: people_team_required/,
    );
    db.sqlite.run("UPDATE people SET role = 'IS', team_id = NULL WHERE id = 'tl'");
  });

  /**
   * A database file saved before RE became RM (version 13, migration 0012), with data: an RE in use
   * and a deleted one, a TL, an IS, and a customer with a note of the profile and one of the RE,
   * which a fact points to.
   */
  async function savedAtVersion13() {
    const db = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= 13) });
    db.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at, deleted_at) VALUES
        ('re', 'An', 'RE', 't', 'x', 'x', NULL), ('re-gone', 'Bình', 'RE', 't', 'x', 'x', 'y'),
        ('tl', 'Hà', 'TL', 't', 'x', 'x', NULL), ('is', 'Chi', 'IS', NULL, 'x', 'x', NULL);
      INSERT INTO customers (id, code, name, re_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 're', 'N3', 'x', 'x');
      INSERT INTO kyc_notes (id, customer_id, seq, text, created_date, source, created_at) VALUES
        ('n1', 'c', 1, 'Sinh năm 1984', '2026-09-01', 'SYSTEM', 'x'),
        ('n2', 'c', 2, 'Hai con', '2026-09-02', 'RE', 'x');
      INSERT INTO kyc_facts (id, customer_id, seq, field, value_json, note_id, confirmed_date,
          status, created_at, updated_at)
        VALUES ('f1', 'c', 1, 'childrenCount', '2', 'n2', '2026-09-02', 'active', 'x', 'x');
    `);
    return db;
  }

  /** The triggers of `kyc_notes`, with the SQL that made them. */
  const kycNoteTriggers = (sqlite: SqlJsDatabase) =>
    sqlite.exec(
      "SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'kyc_notes' ORDER BY name",
    )[0]?.values ?? [];

  /**
   * The app's migrations before 0022, which rewrites the delete triggers of the KYC rows (NER6-A6):
   * a file upgraded by them keeps its triggers as they were, and a migration that loses or rewrites
   * one shows. Upgraded to the latest, a file has the triggers of a new database by construction.
   */
  const beforeNer6A6 = MIGRATIONS.filter(
    (m) => m.id < MIGRATIONS.find((fix) => fix.tag === '0022_kyc_rows_go_with_customer')!.id,
  );

  it('A2: stores RM in place of the role and the KYC note source RE, keeping every row and id', async () => {
    const old = await savedAtVersion13();
    const tables = ['teams', 'people', 'customers', 'kyc_notes', 'kyc_facts'];
    const before = tables.map((table) => rowsOf(old.sqlite, table));

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    const column = (sql: string) => db.sqlite.exec(sql)[0]!.values.map(([value]) => value);
    expect(column('SELECT role FROM people ORDER BY rowid')).toEqual(['RM', 'RM', 'TL', 'IS']);
    expect(column('SELECT source FROM kyc_notes ORDER BY rowid')).toEqual(['SYSTEM', 'RM']);
    // Every other value, every id and every reference stays.
    expect(tables.map((table) => rowsOf(db.sqlite, table))).toEqual(
      before.map((rows, i) => asMigrated(tables[i]!, withRm(rows))),
    );
    expect(foreignKeys(db, 'people')).toContain('team_id->teams.id');
    expect(foreignKeys(db, 'kyc_notes')).toContain('customer_id->customers.id');
    expect(foreignKeys(db, 'kyc_facts')).toContain('note_id->kyc_notes.id');
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('A2: keeps the KYC notes append-only, and checks the roles and sources by RM', async () => {
    const old = await savedAtVersion13();
    const triggers = kycNoteTriggers(old.sqlite);

    const db = await openDatabase({ bytes: old.export() });

    // The triggers of 0003 and 0011, as they were up to 0022 (its own case is in purge.test.ts).
    expect(triggers.map(([name]) => name)).toEqual(['kyc_notes_no_delete', 'kyc_notes_no_update']);
    const beforeFix = await openDatabase({ bytes: old.export(), migrations: beforeNer6A6 });
    expect(kycNoteTriggers(beforeFix.sqlite)).toEqual(triggers);
    expect(() => db.sqlite.run("UPDATE kyc_notes SET text = 'Ba con' WHERE id = 'n2'")).toThrow(
      /append-only/,
    );
    expect(() => db.sqlite.run("DELETE FROM kyc_notes WHERE id = 'n2'")).toThrow(/append-only/);
    const person = (id: string, role: string, teamId: string | null) => () =>
      db.sqlite.run(
        "INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES (?, 'Dũng', ?, ?, 'x', 'x')",
        [id, role, teamId],
      );
    expect(person('p1', 'RE', 't')).toThrow(/CHECK constraint failed: people_role/);
    expect(person('p2', 'RM', null)).toThrow(/CHECK constraint failed: people_team_required/);
    expect(person('p3', 'BD', 't')).toThrow(/CHECK constraint failed: people_team_none/);
    person('p4', 'RM', 't')();
    const note = (id: string, source: string) => () =>
      db.sqlite.run(
        "INSERT INTO kyc_notes (id, customer_id, seq, text, created_date, source, created_at) VALUES (?, 'c', 3, 'x', '2026-09-03', ?, 'x')",
        [id, source],
      );
    expect(note('n3', 'RE')).toThrow(/CHECK constraint failed: kyc_notes_source/);
    note('n4', 'RM')();
    // A deleted customer's notes still go with the purge of Thùng rác (0011, 0022).
    db.sqlite.run("UPDATE customers SET deleted_at = 'y' WHERE id = 'c'");
    purgeTrash(db);
    expect(rowsOf(db.sqlite, 'kyc_notes')).toEqual([]);
  });

  /** The schema version of a file saved before the column of the RM was named rm_id (A3). */
  const beforeA3 = MIGRATIONS.find((m) => m.tag === '0015_rm_id')!.id - 1;

  /**
   * A database file saved after RE became RM but before its column was named rm_id (version 15,
   * migration 0014), with data: two RMs, a customer of each and a deleted one, an appointment with a
   * coordinator and a reviewer, policies, and a KYC note of a live and of the deleted customer.
   */
  async function savedBeforeA3() {
    const db = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= beforeA3) });
    db.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES
        ('an', 'An', 'RM', 't', 'x', 'x'), ('binh', 'Bình', 'RM', 't', 'x', 'x'),
        ('tl', 'Hà', 'TL', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, re_id, stage, created_at, updated_at, deleted_at)
        VALUES ('c1', 'K-0001', 'Lan', 'an', 'N2', 'x', 'x', NULL),
          ('c2', 'K-0002', 'Minh', 'binh', 'N3', 'x', 'x', NULL),
          ('c3', 'K-0003', 'Huệ', 'binh', 'N4', 'x', 'x', 'y');
      INSERT INTO appointments (id, customer_id, re_id, date, time, status, trigger_type, stage_after,
          next_step, note, outcome_reviewer_id, created_at, updated_at) VALUES
        ('a1', 'c1', 'an', '2026-09-10', '09:30', 'MET', 'REFERRAL', 'N2', 'Gửi minh họa', '', 'tl',
          'x', 'x'),
        ('a2', 'c2', 'binh', '2026-09-20', NULL, 'SCHEDULED', 'OTHER', NULL, NULL, '', NULL, 'x',
          'x');
      INSERT INTO appointment_coordinators (appointment_id, person_id) VALUES ('a1', 'tl');
      INSERT INTO policies (id, customer_id, re_id, submitted_date, submitted_fyp, issued_date,
          issued_fyp, created_at, updated_at) VALUES
        ('h1', 'c1', 'an', '2026-09-12', 24000000, '2026-09-20', 24000000, 'x', 'x'),
        ('h2', 'c2', 'binh', '2026-09-15', 12000000, NULL, NULL, 'x', 'x');
      INSERT INTO kyc_notes (id, customer_id, seq, text, created_date, source, created_at) VALUES
        ('n1', 'c1', 1, 'Hai con', '2026-09-10', 'RM', 'x'),
        ('n2', 'c3', 1, 'Bác sĩ', '2026-09-03', 'RM', 'x');
    `);
    return db;
  }

  /**
   * The indexes or triggers of a database, with the SQL that made them, on the tables a file saved
   * before D1 has: the KPI table of 0020 brings its own key.
   */
  const schemaOf = (sqlite: SqlJsDatabase, type: 'index' | 'trigger') =>
    sqlite.exec(
      `SELECT name, sql FROM sqlite_master WHERE type = '${type}' AND tbl_name <> 'team_targets' ORDER BY name`,
    )[0]?.values ?? [];
  const OWNED = ['customers', 'appointments', 'policies'];

  it('A3: names the column of the RM rm_id, keeping every row, reference, index and trigger', async () => {
    const old = await savedBeforeA3();
    const tables = [...OWNED, 'appointment_coordinators', 'kyc_notes'];
    const before = tables.map((table) => rowsOf(old.sqlite, table));
    const columnsBefore = OWNED.map((table) => columnNames(old, table));
    const indexes = schemaOf(old.sqlite, 'index');

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    // The RM in charge, as the commands read it.
    expect(listCustomers(db).map((c) => [c.id, c.rmId])).toEqual([
      ['c1', 'an'],
      ['c2', 'binh'],
    ]);
    expect(listAppointments(db).map((a) => [a.id, a.rmId])).toEqual([
      ['a1', 'an'],
      ['a2', 'binh'],
    ]);
    expect(listPolicies(db).map((p) => [p.id, p.rmId])).toEqual([
      ['h1', 'an'],
      ['h2', 'binh'],
    ]);
    // Only the name of the column changes, in its place: every row is the same, value for value
    // (and a policy not cancelled, B1a).
    expect(tables.map((table) => rowsOf(db.sqlite, table))).toEqual(
      before.map((rows, i) => asMigrated(tables[i]!, rows)),
    );
    const renamed = columnsBefore.map((columns) =>
      columns.map((c) => (c === 're_id' ? 'rm_id' : c)),
    );
    renamed[OWNED.indexOf('policies')]!.splice(CANCELLED_AT, 0, 'cancelled_date');
    renamed[OWNED.indexOf('appointments')]!.push('expected_case_size_at');
    expect(OWNED.map((table) => columnNames(db, table))).toEqual(renamed);
    for (const table of OWNED) expect(foreignKeys(db, table)).toContain('rm_id->people.id');
    expect(foreignKeys(db, 'appointments')).toEqual([
      'customer_id->customers.id',
      'outcome_reviewer_id->people.id',
      'rescheduled_from_id->appointments.id',
      'rm_id->people.id',
    ]);
    expect(
      db.sqlite.exec("SELECT type, name FROM sqlite_master WHERE instr(sql, 're_id') > 0"),
    ).toEqual([]);
    expect(schemaOf(db.sqlite, 'index')).toEqual(indexes);
    // Every trigger as the file had it, up to 0022, which rewrites three: its own case is in
    // purge.test.ts ("the migration of NER6-A6 (0022)").
    const beforeFix = await openDatabase({ bytes: old.export(), migrations: beforeNer6A6 });
    expect(schemaOf(beforeFix.sqlite, 'trigger')).toEqual(schemaOf(old.sqlite, 'trigger'));
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
  });

  /** The schema version of a file saved before the cancellation day of a policy (B1a). */
  const beforeB1a = MIGRATIONS.find((m) => m.tag === '0017_policies_cancelled_date')!.id - 1;

  it('B1a: adds the cancellation day to a database with data, every policy not cancelled', async () => {
    const old = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= beforeB1a) });
    old.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('an', 'An', 'RM', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, rm_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 'an', 'N1', 'x', 'x');
      INSERT INTO policies (id, customer_id, rm_id, submitted_date, submitted_fyp, issued_date,
          issued_fyp, created_at, updated_at, deleted_at) VALUES
        ('h1', 'c', 'an', '2026-09-12', 24000000, '2026-09-20', 24000000, 'x', 'x', NULL),
        ('h2', 'c', 'an', '2026-09-15', 12000000, NULL, NULL, 'x', 'x', NULL),
        ('h3', 'c', 'an', '2026-09-16', 10000000, '2026-09-18', 9000000, 'x', 'x', 'y');
    `);
    const before = rowsOf(old.sqlite, 'policies');
    const columnsBefore = columnNames(old, 'policies');
    const indexes = schemaOf(old.sqlite, 'index');

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(listPolicies(db).map((p) => [p.id, p.cancelledDate])).toEqual([
      ['h1', null],
      ['h2', null],
    ]);
    // Every row keeps its values, with an empty cancellation day after the issued FYP.
    expect(columnsBefore[CANCELLED_AT - 1]).toBe('issued_fyp');
    expect(columnNames(db, 'policies')).toEqual(
      columnsBefore.toSpliced(CANCELLED_AT, 0, 'cancelled_date'),
    );
    expect(rowsOf(db.sqlite, 'policies')).toEqual(asMigrated('policies', before));
    expect(foreignKeys(db, 'policies')).toEqual(['customer_id->customers.id', 'rm_id->people.id']);
    expect(schemaOf(db.sqlite, 'index')).toEqual(indexes);
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
    // The table of a migrated database checks the day as a new one does.
    expect(() =>
      db.sqlite.run("UPDATE policies SET cancelled_date = '2026-09-19' WHERE id = 'h1'"),
    ).toThrow(/CHECK constraint failed: policies_cancelled/);
    expect(() =>
      db.sqlite.run("UPDATE policies SET cancelled_date = '2026-09-20' WHERE id = 'h2'"),
    ).toThrow(/CHECK constraint failed: policies_cancelled/);
    db.sqlite.run("UPDATE policies SET cancelled_date = '2026-09-20' WHERE id = 'h1'");
  });

  /** The schema version of a file saved before the case size's stamp and the KPI tháng (D1). */
  const beforeD1 = MIGRATIONS.find((m) => m.tag === '0020_forecast_data')!.id - 1;

  // Golden D mục 4 điểm 3: only an outcome wrote a case size before D1, so it was entered at the
  // appointment's last change; a deleted appointment's too, which a restore gives back.
  it('D1: stamps every case size already there at its last change, and has no KPI', async () => {
    const old = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= beforeD1) });
    old.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('an', 'An', 'RM', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, rm_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 'an', 'N2', 'x', 'x');
      INSERT INTO appointments (id, customer_id, rm_id, date, status, trigger_type, stage_after,
          next_step, expected_case_size, note, created_at, updated_at, deleted_at) VALUES
        ('a1', 'c', 'an', '2026-09-10', 'MET', 'OTHER', 'N2', 'Gửi minh họa', 500000000, '',
          '2026-09-10T11:00:00.000Z', '2026-09-12T08:30:00.000Z', NULL),
        ('a2', 'c', 'an', '2026-09-11', 'MET', 'OTHER', 'N2', 'Gọi lại', NULL, '', 'x', 'x', NULL),
        ('a3', 'c', 'an', '2026-10-01', 'SCHEDULED', 'OTHER', NULL, NULL, NULL, '', 'x', 'x', NULL),
        ('a4', 'c', 'an', '2026-09-05', 'MET', 'OTHER', 'N2', 'Gửi', 80000000, '', 'x', 'y', 'y');
    `);
    const before = rowsOf(old.sqlite, 'appointments');
    const columnsBefore = columnNames(old, 'appointments');

    const db = await openDatabase({ bytes: old.export() });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(columnNames(db, 'appointments')).toEqual([...columnsBefore, 'expected_case_size_at']);
    expect(rowsOf(db.sqlite, 'appointments')).toEqual(asMigrated('appointments', before));
    expect(
      listAppointments(db).map((a) => [a.id, a.expectedCaseSize, a.expectedCaseSizeAt]),
    ).toEqual([
      ['a1', 500_000_000, '2026-09-12T08:30:00.000Z'],
      ['a2', null, null],
      ['a3', null, null],
    ]);
    expect(rowsOf(db.sqlite, 'team_targets')).toEqual([]);
    expect(foreignKeys(db, 'team_targets')).toEqual(['team_id->teams.id']);
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('A3: checks the RM of a customer, an appointment and a policy by rm_id, and purges as before', async () => {
    const db = await openDatabase({ bytes: (await savedBeforeA3()).export() });

    for (const table of OWNED) {
      expect(() => db.sqlite.run(`UPDATE ${table} SET rm_id = 'nobody'`)).toThrow(/FOREIGN KEY/);
      expect(() => db.sqlite.run(`UPDATE ${table} SET re_id = 'an'`)).toThrow(/no such column/);
    }
    db.sqlite.run("UPDATE customers SET rm_id = 'an' WHERE id = 'c2'");
    expect(listCustomers(db).map((c) => c.rmId)).toEqual(['an', 'an']);
    // The triggers of 0022 read customers: a live customer's note stays, the deleted one's goes.
    expect(() => db.sqlite.run("DELETE FROM kyc_notes WHERE id = 'n1'")).toThrow(/append-only/);
    expect(purgeTrash(db).counts).toMatchObject({ customers: 1, customerRecords: { kycNotes: 1 } });
    expect(rowsOf(db.sqlite, 'kyc_notes').map(([id]) => id)).toEqual(['n1']);
  });

  /** A database at the latest version where a team is referenced by a person, who has a customer. */
  async function savedWithReferences() {
    const db = await openDatabase();
    db.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('re', 'An', 'RM', 't', 'x', 'x');
      INSERT INTO customers (id, code, name, rm_id, stage, created_at, updated_at)
        VALUES ('c', 'K-0001', 'Lan', 're', 'N2', 'x', 'x');
    `);
    return db.export();
  }

  /** How drizzle-kit adds a CHECK: copy into a new table, drop the old one, rename the new one. */
  const rebuildTeams = {
    id: LATEST_SCHEMA_VERSION + 1,
    tag: 'rebuild_teams',
    sql: `
      PRAGMA foreign_keys=OFF;--> statement-breakpoint
      CREATE TABLE \`__new_teams\` (
        \`id\` text PRIMARY KEY NOT NULL,
        \`name\` text NOT NULL,
        \`created_at\` text NOT NULL,
        \`updated_at\` text NOT NULL,
        \`deleted_at\` text,
        \`color\` text,
        \`icon\` text,
        CONSTRAINT "teams_name_filled" CHECK(length("__new_teams"."name") > 0)
      );
      --> statement-breakpoint
      INSERT INTO \`__new_teams\`("id", "name", "created_at", "updated_at", "deleted_at", "color", "icon")
        SELECT "id", "name", "created_at", "updated_at", "deleted_at", "color", "icon" FROM \`teams\`;--> statement-breakpoint
      DROP TABLE \`teams\`;--> statement-breakpoint
      ALTER TABLE \`__new_teams\` RENAME TO \`teams\`;--> statement-breakpoint
      PRAGMA foreign_keys=ON;--> statement-breakpoint
      CREATE UNIQUE INDEX \`teams_active_name\` ON \`teams\` (\`name\`) WHERE "teams"."deleted_at" IS NULL;
    `,
  };

  it('rebuilds a referenced table on a database with data, keeping every row and reference', async () => {
    const saved = await openDatabase({ bytes: await savedWithReferences() });
    const before = ['teams', 'people', 'customers'].map((table) => rowsOf(saved.sqlite, table));
    const persist = vi.fn();

    const db = await openDatabase({
      bytes: saved.export(),
      migrations: [...MIGRATIONS, rebuildTeams],
      persist,
    });

    expect(db.schemaVersion()).toBe(rebuildTeams.id);
    expect(persist).toHaveBeenCalledTimes(1);
    expect(['teams', 'people', 'customers'].map((table) => rowsOf(db.sqlite, table))).toEqual(
      before,
    );
    expect(db.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
    expect(() =>
      db.sqlite.run(
        "INSERT INTO teams (id, name, created_at, updated_at) VALUES ('e', '', 'x', 'x')",
      ),
    ).toThrow(/CHECK/);
    // Foreign keys are enforced again once the migrations are done.
    expect(() =>
      db.sqlite.run(
        "INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES ('p', 'Hà', 'TL', 'nowhere', 'x', 'x')",
      ),
    ).toThrow(/FOREIGN KEY/);
  });

  // Migration 11 rebuilds `people` (copy, drop, rename): its index goes with the old table, damage
  // and all, so the migrated database checks whole while the file it came from is damaged (DR-51).
  it('hides damage in a table a migration rebuilds, which only a check before migrating finds', async () => {
    const saved = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id <= 10) });
    saved.sqlite.exec(`
      INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x');
      INSERT INTO people (id, name, role, team_id, created_at, updated_at)
        VALUES ('re-an', 'An', 'RE', 't', 'x', 'x');
    `);
    const bytes = withIndexKeyOff(saved, 'sqlite_autoindex_people_1', 're-an');
    const found: string[][] = [];

    const db = await openDatabase({
      bytes,
      check: (stored) => {
        found.push(stored.integrityCheck());
      },
    });

    expect(db.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(db.integrityCheck()).toEqual([]);
    expect(found).toEqual([
      expect.arrayContaining([expect.stringContaining('sqlite_autoindex_people_1')]),
    ]);
  });

  it('rejects a migration that leaves references pointing nowhere, saving nothing', async () => {
    const bytes = await savedWithReferences();
    const dropTeam = {
      id: LATEST_SCHEMA_VERSION + 1,
      tag: 'drop_team',
      sql: "DELETE FROM teams WHERE id = 't';",
    };
    const persist = vi.fn();

    const error = await openDatabase({
      bytes,
      migrations: [...MIGRATIONS, dropTeam],
      persist,
    }).catch((e: unknown) => e);

    expect(error).toMatchObject({
      message: expect.stringMatching(
        new RegExp(`migration ${dropTeam.id} .*people → teams`, 'i'),
      ) as unknown,
    });
    expect(persist).not.toHaveBeenCalled();
    const reopened = await openDatabase({ bytes });
    expect(rowsOf(reopened.sqlite, 'teams')).toHaveLength(1);
  });
});

describe('transaction', () => {
  // The keys a test wrote: every database has `currency` from its migration (ADR-0018 §7).
  const written = "SELECT key FROM settings WHERE key <> 'currency' ORDER BY key";

  it('persists the exported bytes exactly once after a successful transaction', async () => {
    const persist = vi.fn();
    const db = await openDatabase({ persist });
    persist.mockClear();

    const result = db.transaction(() => {
      db.sqlite.run("INSERT INTO settings (key, value_json, updated_at) VALUES ('a', '1', 'x')");
      return 42;
    });

    expect(result).toBe(42);
    expect(persist).toHaveBeenCalledTimes(1);
    const reopened = await openDatabase({ bytes: persist.mock.calls[0]?.[0] as Uint8Array });
    expect(reopened.sqlite.exec(written)[0]?.values).toEqual([['a']]);
  });

  it('rolls back and does not persist when the transaction throws', async () => {
    const persist = vi.fn();
    const db = await openDatabase({ persist });
    persist.mockClear();

    expect(() =>
      db.transaction(() => {
        db.sqlite.run("INSERT INTO settings (key, value_json, updated_at) VALUES ('a', '1', 'x')");
        throw new Error('boom');
      }),
    ).toThrow('boom');

    expect(persist).not.toHaveBeenCalled();
    expect(db.sqlite.exec(written)).toEqual([]);
  });

  it('rolls back and does not persist when COMMIT fails, so the next transaction can start', async () => {
    const persist = vi.fn();
    const db = await openDatabase({ persist });
    persist.mockClear();
    const insertPerson = (id: string, team: string) =>
      db.sqlite.run(
        "INSERT INTO people (id, name, role, team_id, created_at, updated_at) VALUES (?, 'An', 'TL', ?, 'x', 'x')",
        [id, team],
      );

    // Deferred foreign keys are only checked at COMMIT.
    expect(() =>
      db.transaction(() => {
        db.sqlite.run('PRAGMA defer_foreign_keys = ON');
        insertPerson('lost', 'nowhere');
      }),
    ).toThrow(/FOREIGN KEY/);

    expect(persist).not.toHaveBeenCalled();
    expect(db.sqlite.exec('SELECT id FROM people')).toEqual([]);
    db.transaction(() => {
      db.sqlite.run(
        "INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', 'x', 'x')",
      );
      insertPerson('kept', 't');
    });
    expect(db.sqlite.exec('SELECT id FROM people')[0]?.values).toEqual([['kept']]);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('undoes only a failed nested transaction and persists once, after the outer one', async () => {
    const persist = vi.fn();
    const db = await openDatabase({ persist });
    persist.mockClear();
    const insert = (key: string) =>
      db.sqlite.run('INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)', [
        key,
        '1',
        'x',
      ]);

    db.transaction(() => {
      insert('outer');
      db.transaction(() => insert('kept'));
      expect(() =>
        db.transaction(() => {
          insert('undone');
          throw new Error('boom');
        }),
      ).toThrow('boom');
    });

    expect(persist).toHaveBeenCalledTimes(1);
    expect(db.sqlite.exec(written)[0]?.values).toEqual([['kept'], ['outer']]);
  });
});

describe('sources', () => {
  it('takes ids from the given sources inside withSources, and the own ones again after', async () => {
    const db = await openDatabase({ now: () => new Date(0), random: (bytes) => bytes.fill(0) });
    const zeros = createTeam(db, { name: 'A' });
    const ones = db.withSources(
      { now: () => new Date(0), random: (bytes) => bytes.fill(255) },
      () => createTeam(db, { name: 'B' }),
    );
    const zerosAgain = createTeam(db, { name: 'C' });

    // The own clock stands at 0: the migrations took that instant, each team the one after (DR6-178).
    expect(zeros.id).toBe('0'.repeat(9) + '1' + '0'.repeat(16));
    expect(ones.id).toBe('0'.repeat(10) + 'Z'.repeat(16));
    expect(zerosAgain.id).toBe('0'.repeat(9) + '2' + '0'.repeat(16));
  });

  it('DR6-178: never gives one instant twice, nor an earlier one, while the machine clock stands or goes back', async () => {
    let machine = Date.UTC(2026, 10, 7, 5);
    const db = await openDatabase({ now: () => new Date(machine) });
    const first = db.now().getTime();
    const standing = db.now().getTime();
    machine -= 60_000;
    const back = db.now().getTime();
    machine += 3_600_000;
    const ahead = db.now().getTime();

    expect([standing, back]).toEqual([first + 1, first + 2]);
    expect(ahead).toBe(machine);
  });

  it('keeps queries working across an export, when statements are reused', async () => {
    // A clock that moves: two teams of one millisecond would list in the order of their random ids.
    let clock = Date.UTC(2026, 8, 26);
    const db = await openDatabase({ persist: () => undefined, now: () => new Date(clock++) });
    createTeam(db, { name: 'A' });
    createTeam(db, { name: 'B' });
    expect(listTeams(db)).toHaveLength(2);
    db.export();
    expect(listTeams(db).map((t) => t.name)).toEqual(['A', 'B']);
  });
});
