import { CURRENCY_CODES, maxTarget } from '@p2c/domain';
import { describe, expect, it, vi } from 'vitest';
import { recordMeetingOutcome, scheduleAppointment, softDeleteAppointment } from './appointments';
import {
  createCustomer,
  restoreCustomer,
  softDeleteCustomer,
  updateCustomerProfile,
} from './customers';
import { openDatabase } from './database';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './migrations';
import { DbError } from './errors';
import { softDeletePolicy, submitPolicy } from './policies';
import { setCurrency } from './settings';
import {
  checkTargetAmount,
  createPerson,
  createTeam,
  isPersonInUse,
  isTargetMonth,
  listPeople,
  listTeams,
  listTeamTargets,
  ownsRecords,
  personUsage,
  updateTeam,
  restorePerson,
  restoreTeam,
  setTeamTarget,
  softDeletePerson,
  softDeleteTeam,
  updatePerson,
} from './team';
import { byId, d, errorOf, setup as withStaff } from './test-support';

async function setup() {
  let clock = Date.UTC(2026, 8, 26, 8, 0, 0);
  const persist = vi.fn();
  const db = await openDatabase({ persist, now: () => new Date(clock++) });
  persist.mockClear();
  return { db, persist };
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof DbError) return error.code;
    throw error;
  }
  return undefined;
}

describe('teams', () => {
  it('creates a team and reads it back as a domain Team', async () => {
    const { db } = await setup();

    const team = createTeam(db, { name: '  Sao Mai ' });

    expect(team).toEqual({
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      name: 'Sao Mai',
      color: null,
      icon: null,
    });
    expect(byId(listTeams(db), team.id)).toEqual(team);
    expect(listTeams(db)).toEqual([team]);
  });

  // DR-48: SQLite would put "Đ…" after "Z"; the screens order names with `byName` of domain.
  it('lists teams in creation order, leaving the order of names to the screens', async () => {
    const { db } = await setup();
    for (const name of ['Zeta', 'Đông', 'An']) createTeam(db, { name });

    expect(listTeams(db).map((t) => t.name)).toEqual(['Zeta', 'Đông', 'An']);
  });

  it('rejects an empty or duplicate name', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const other = createTeam(db, { name: 'Bình Minh' });

    expect(codeOf(() => createTeam(db, { name: '   ' }))).toBe('NAME_REQUIRED');
    expect(codeOf(() => createTeam(db, { name: 'Sao Mai' }))).toBe('TEAM_NAME_TAKEN');
    expect(codeOf(() => updateTeam(db, other.id, { name: 'Sao Mai' }))).toBe('TEAM_NAME_TAKEN');
    expect(updateTeam(db, team.id, { name: 'Sao Mai' })).toEqual(team);
  });

  // DR-49: the command itself composes the name, so a decomposed copy is the same name.
  it('takes a name typed decomposed (NFD) as the composed one it looks like', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Hừng Đông' });
    const decomposed = 'Hừng Đông'.normalize('NFD');

    expect(codeOf(() => createTeam(db, { name: decomposed }))).toBe('TEAM_NAME_TAKEN');
    expect(createTeam(db, { name: 'Bình Minh'.normalize('NFD') }).name).toBe('Bình Minh');
    expect(updateTeam(db, team.id, { name: decomposed })).toEqual(team);
  });

  // DR6-49: a name the screens show the same is the same name, and an invisible one is empty.
  it('takes white space as one space and drops invisible characters before comparing names', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Bình Minh' });
    createTeam(db, { name: 'Sao Mai' });

    for (const name of ['Bình  Minh', 'Bình Minh', '\tBình ⁠Minh\n', 'Sao Mai​']) {
      expect(codeOf(() => createTeam(db, { name }))).toBe('TEAM_NAME_TAKEN');
    }
    expect(codeOf(() => createTeam(db, { name: '​' }))).toBe('NAME_REQUIRED');
    expect(codeOf(() => createTeam(db, { name: ' ⁠ \u{FEFF}' }))).toBe('NAME_REQUIRED');
    expect(updateTeam(db, team.id, { name: 'Bình　 Minh' })).toEqual(team);
    expect(createTeam(db, { name: 'Hừng​  Đông' }).name).toBe('Hừng Đông');
  });

  // DR6-72: the invisible characters outside `\p{Cf}` and U+2800 are dropped, U+0085 is white space.
  it('takes a name of the other invisible characters as empty, and as the same name', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const taken = ['Sao Mai\u{3164}', 'Sao\u{85}Mai', '\u{115F}Sao\u{34F} Mai\u{FE0F}\u{FFA0}'];

    for (const name of taken) {
      expect(codeOf(() => createTeam(db, { name }))).toBe('TEAM_NAME_TAKEN');
    }
    for (const name of ['\u{3164}', '\u{2800}', '\u{85}', '\u{115F}\u{FFA0}\u{34F}\u{FE00}']) {
      expect(codeOf(() => createTeam(db, { name }))).toBe('NAME_REQUIRED');
      expect(codeOf(() => createPerson(db, { name, role: 'RM', teamId: team.id }))).toBe(
        'NAME_REQUIRED',
      );
    }
    expect(updateTeam(db, team.id, { name: 'Sao Mai\u{2800}' })).toEqual(team);
  });

  // DR6-111 (Q2 a): a control character shows nothing, and the report's Excel file drops it.
  it('takes a name with a control character as the same name, and one of them alone as empty', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });

    for (const name of ['Sao Mai\u{7}', '\u{1B}Sao\u{9F} Mai']) {
      expect(codeOf(() => createTeam(db, { name }))).toBe('TEAM_NAME_TAKEN');
    }
    expect(codeOf(() => createTeam(db, { name: '\u{1}' }))).toBe('NAME_REQUIRED');
    expect(
      codeOf(() => createPerson(db, { name: '\u{7}\u{7F}', role: 'RM', teamId: team.id })),
    ).toBe('NAME_REQUIRED');
  });

  // DR6-49: a lone surrogate half would be stored as U+FFFD, so the name would not read back.
  it('refuses a name that is not whole UTF-16', async () => {
    const { db } = await setup();

    expect(codeOf(() => createTeam(db, { name: 'A\uD800' }))).toBe('INVALID_TEXT');
    expect(codeOf(() => createTeam(db, { name: '\uDC00B' }))).toBe('INVALID_TEXT');
    expect(createTeam(db, { name: 'Sao 🌟' }).name).toBe('Sao 🌟');
  });

  it('renames a team', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });

    expect(updateTeam(db, team.id, { name: 'Hừng Đông' })).toEqual({ ...team, name: 'Hừng Đông' });
    expect(byId(listTeams(db), team.id)?.name).toBe('Hừng Đông');
  });

  it('reports an unknown team', async () => {
    const { db } = await setup();

    expect(codeOf(() => updateTeam(db, 'nope', { name: 'X' }))).toBe('TEAM_NOT_FOUND');
    expect(codeOf(() => softDeleteTeam(db, 'nope'))).toBe('TEAM_NOT_FOUND');
    expect(codeOf(() => restoreTeam(db, 'nope'))).toBe('TEAM_NOT_FOUND');
    expect(byId(listTeams(db), 'nope')).toBeUndefined();
  });

  it('hides a soft-deleted team and brings it back on restore', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });

    softDeleteTeam(db, team.id);
    expect(listTeams(db)).toEqual([]);
    expect(byId(listTeams(db), team.id)).toBeUndefined();
    expect(codeOf(() => updateTeam(db, team.id, { name: 'X' }))).toBe('TEAM_NOT_FOUND');
    // The name is free again while the team is deleted.
    const reused = createTeam(db, { name: 'Sao Mai' });

    expect(codeOf(() => restoreTeam(db, team.id))).toBe('TEAM_NAME_TAKEN');
    softDeleteTeam(db, reused.id);
    restoreTeam(db, team.id);
    expect(listTeams(db)).toEqual([team]);
  });

  it('refuses to delete a team that still has people', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });

    expect(codeOf(() => softDeleteTeam(db, team.id))).toBe('TEAM_HAS_MEMBERS');

    softDeletePerson(db, rm.id);
    softDeleteTeam(db, team.id);
    expect(listTeams(db)).toEqual([]);
  });
});

describe('the colour and icon of a team (C3, ADR-0007 "Team & nhân sự")', () => {
  it('takes a colour and an icon of the lists on create and edit; null is the default look', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai', color: 'accent', icon: 'star' });

    expect(team).toMatchObject({ color: 'accent', icon: 'star' });
    expect(byId(listTeams(db), team.id)).toEqual(team);
    // Left out, each stays as it is; null takes it back to the default look.
    expect(updateTeam(db, team.id, { name: 'Sao Khuê' })).toEqual({ ...team, name: 'Sao Khuê' });
    expect(updateTeam(db, team.id, { name: 'Sao Khuê', color: 'warn' })).toMatchObject({
      color: 'warn',
      icon: 'star',
    });
    expect(updateTeam(db, team.id, { name: 'Sao Khuê', color: null, icon: null })).toMatchObject({
      color: null,
      icon: null,
    });
    expect(byId(listTeams(db), team.id)).toMatchObject({ color: null, icon: null });
  });

  it('refuses a colour or an icon outside its list, the database untouched', async () => {
    const { db, persist } = await setup();
    const team = createTeam(db, { name: 'Sao Mai', color: 'info', icon: 'leaf' });
    persist.mockClear();
    // A colour code or a token not in the list: names only, as the dialog offers them.
    const odd = (value: string) => value as never;

    expect(codeOf(() => createTeam(db, { name: 'Bình Minh', color: odd('#d9b26a') }))).toBe(
      'TEAM_STYLE_INVALID',
    );
    expect(codeOf(() => createTeam(db, { name: 'Bình Minh', icon: odd('team') }))).toBe(
      'TEAM_STYLE_INVALID',
    );
    expect(codeOf(() => updateTeam(db, team.id, { name: 'Sao Mai', color: odd('danger') }))).toBe(
      'TEAM_STYLE_INVALID',
    );
    expect(codeOf(() => updateTeam(db, team.id, { name: 'Sao Mai', icon: odd('') }))).toBe(
      'TEAM_STYLE_INVALID',
    );
    expect(listTeams(db)).toEqual([team]);
    expect(persist).not.toHaveBeenCalled();
  });

  it('keeps them through a soft delete and a restore', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Bình Minh', color: 'warn', icon: 'sunrise' });

    softDeleteTeam(db, team.id);
    restoreTeam(db, team.id);

    expect(listTeams(db)).toEqual([team]);
  });

  it('opens a database saved before the two columns, every team in the default look', async () => {
    const style = MIGRATIONS.find((m) => m.tag === '0019_teams_style')!;
    const old = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id < style.id) });
    old.sqlite.run(
      "INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t1', 'Sao Mai', ?, ?)",
      ['2026-11-01T08:00:00.000Z', '2026-11-01T08:00:00.000Z'],
    );

    const migrated = await openDatabase({ bytes: old.export() });

    expect(migrated.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(listTeams(migrated)).toEqual([{ id: 't1', name: 'Sao Mai', color: null, icon: null }]);
  });
});

// D1 (golden D `docs/golden/forecast.md` mục 4 điểm 6, 7, 11): the KPI tháng of a team.
describe('the KPI tháng of a team (D1)', () => {
  async function twoTeams() {
    const { db } = await setup();
    const a = createTeam(db, { name: 'Team A' });
    const b = createTeam(db, { name: 'Team B' });
    return { db, a, b };
  }

  it('keeps one KPI a team and month, changed in place, each month its own', async () => {
    const { db, a, b } = await twoTeams();

    expect(setTeamTarget(db, a.id, '2029-03', 1_800_000_000)).toEqual({
      teamId: a.id,
      month: '2029-03',
      amount: 1_800_000_000,
    });
    setTeamTarget(db, b.id, '2029-03', 1_200_000_000);
    setTeamTarget(db, a.id, '2029-04', 2_000_000_000);
    // A second KPI for March replaces the first; April's stays as it was (điểm 7).
    setTeamTarget(db, a.id, '2029-03', 900_000_000);

    expect(listTeamTargets(db)).toEqual([
      { teamId: a.id, month: '2029-03', amount: 900_000_000 },
      { teamId: a.id, month: '2029-04', amount: 2_000_000_000 },
      { teamId: b.id, month: '2029-03', amount: 1_200_000_000 },
    ]);
    const [created, updated] = db.sqlite.exec(
      "SELECT created_at, updated_at FROM team_targets WHERE month = '2029-03' AND team_id = ?",
      [a.id],
    )[0]!.values[0]!;
    expect(String(updated) > String(created)).toBe(true);
  });

  it('clears a KPI given none, the team then without one that month', async () => {
    const { db, a } = await twoTeams();
    setTeamTarget(db, a.id, '2029-03', 1_800_000_000);

    expect(setTeamTarget(db, a.id, '2029-03', null)).toBeNull();
    expect(listTeamTargets(db)).toEqual([]);
    // Nothing to clear: nothing changes.
    expect(setTeamTarget(db, a.id, '2029-05', null)).toBeNull();
    expect(listTeamTargets(db)).toEqual([]);
  });

  it('takes a KPI above 0 up to 1,000 tỷ for a month yyyy-mm, else nothing changes', async () => {
    const { db, a } = await twoTeams();
    const before = db.export();

    for (const [amount, code] of [
      [0, 'INVALID_AMOUNT'],
      [-1, 'INVALID_AMOUNT'],
      [1.5, 'INVALID_AMOUNT'],
      [maxTarget('VND') + 1, 'TARGET_TOO_LARGE'],
      [Number.MAX_SAFE_INTEGER, 'TARGET_TOO_LARGE'],
    ] as const) {
      expect(codeOf(() => setTeamTarget(db, a.id, '2029-03', amount))).toBe(code);
    }
    for (const month of [
      '2029-3',
      '2029-13',
      '2029-00',
      '29-03',
      '2029-03-01',
      ' 2029-03',
      '1899-12',
      '2101-01',
      '２０２９-03',
    ]) {
      expect(
        codeOf(() => setTeamTarget(db, a.id, month, 1)),
        month,
      ).toBe('INVALID_MONTH');
    }
    expect(db.export()).toEqual(before);

    expect(setTeamTarget(db, a.id, '2029-03', 1_000_000_000_000)?.amount).toBe(1_000_000_000_000);
    for (const month of ['1900-01', '2100-12']) {
      expect(setTeamTarget(db, a.id, month, 1)?.month).toBe(month);
    }
    // ADR-0018 §3: by the cap of the data's currency, 1,000 Bil dollars in cents.
    setCurrency(db, 'USD');
    expect(codeOf(() => setTeamTarget(db, a.id, '2029-03', 100_000_000_000_001))).toBe(
      'TARGET_TOO_LARGE',
    );
    expect(setTeamTarget(db, a.id, '2029-03', 100_000_000_000_000)?.amount).toBe(
      100_000_000_000_000,
    );
  });

  it('checks a KPI one way for the command and the import: the amount, or the code of the error', () => {
    expect(checkTargetAmount(1, 'VND')).toBe(1);
    expect(checkTargetAmount(maxTarget('VND'), 'VND')).toBe(1_000_000_000_000);
    expect(checkTargetAmount(100_000_000_000_000, 'USD')).toBe(100_000_000_000_000);
    for (const value of [0, -1, 1.5, Number.NaN, 2 ** 60, '1800000000', null, undefined]) {
      expect(checkTargetAmount(value, 'VND'), String(value)).toBe('INVALID_AMOUNT');
    }
    for (const value of [maxTarget('VND') + 1, Number.MAX_SAFE_INTEGER]) {
      expect(checkTargetAmount(value, 'VND')).toBe('TARGET_TOO_LARGE');
    }
    expect(checkTargetAmount(100_000_000_000_001, 'USD')).toBe('TARGET_TOO_LARGE');
  });

  // The cap of the domain, which the sentence of the UI names too (review of PR 1887, GPT-1887-3).
  it.each(CURRENCY_CODES)('takes a KPI in %s up to maxTarget of the domain', (currency) => {
    expect(checkTargetAmount(maxTarget(currency), currency)).toBe(maxTarget(currency));
    expect(checkTargetAmount(maxTarget(currency) + 1, currency)).toBe('TARGET_TOO_LARGE');
  });

  it('takes as a month what the domain reads as one, text only', () => {
    expect(isTargetMonth('2029-03')).toBe(true);
    for (const value of ['2029-3', '2101-01', 202903, null, undefined]) {
      expect(isTargetMonth(value), String(value)).toBe(false);
    }
  });

  it('sets or clears no KPI of a deleted or unknown team', async () => {
    const { db, b } = await twoTeams();
    setTeamTarget(db, b.id, '2029-03', 1_200_000_000);
    softDeleteTeam(db, b.id);

    for (const amount of [1, null]) {
      expect(errorOf(() => setTeamTarget(db, b.id, '2029-03', amount))).toMatchObject({
        code: 'TEAM_NOT_FOUND',
        params: { name: 'Team B' },
      });
    }
    expect(codeOf(() => setTeamTarget(db, 'x', '2029-03', 1))).toBe('TEAM_NOT_FOUND');
  });

  it('keeps the KPI of a team through a soft delete and a restore, out of the list meanwhile', async () => {
    const { db, a, b } = await twoTeams();
    const kept = setTeamTarget(db, a.id, '2029-03', 1_800_000_000);
    const closed = setTeamTarget(db, b.id, '2029-03', 1_200_000_000);

    softDeleteTeam(db, b.id);
    expect(listTeamTargets(db)).toEqual([kept]);
    restoreTeam(db, b.id);

    expect(listTeamTargets(db)).toEqual([kept, closed]);
  });
});

describe('people', () => {
  it('creates people and reads them back as domain Person', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });

    const rm = createPerson(db, { name: ' An ', role: 'RM', teamId: team.id });
    const is = createPerson(db, { name: 'Bình', role: 'IS', teamId: null });

    expect(rm).toEqual({ id: expect.any(String), name: 'An', role: 'RM', teamId: team.id });
    expect(is.teamId).toBeNull();
    expect(byId(listPeople(db), rm.id)).toEqual(rm);
    expect(listPeople(db)).toEqual([rm, is]);
  });

  it('requires a team for RM and TL only', async () => {
    const { db } = await setup();

    expect(codeOf(() => createPerson(db, { name: 'An', role: 'RM', teamId: null }))).toBe(
      'TEAM_REQUIRED',
    );
    expect(codeOf(() => createPerson(db, { name: 'An', role: 'TL', teamId: null }))).toBe(
      'TEAM_REQUIRED',
    );
    for (const role of ['IS', 'BD', 'BDM'] as const) {
      expect(createPerson(db, { name: role, role, teamId: null }).teamId).toBeNull();
    }
  });

  // DR6-51: a role outside the list has a code the UI can show, not the raw CHECK error.
  it('refuses a role outside the list with a code, with a team or without', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const is = createPerson(db, { name: 'Bình', role: 'IS', teamId: null });
    const role = 'ADMIN' as 'IS';

    expect(codeOf(() => createPerson(db, { name: 'An', role, teamId: null }))).toBe(
      'INVALID_CHOICE',
    );
    expect(codeOf(() => createPerson(db, { name: 'An', role, teamId: team.id }))).toBe(
      'INVALID_CHOICE',
    );
    expect(codeOf(() => updatePerson(db, is.id, { role }))).toBe('INVALID_CHOICE');
    expect(listPeople(db)).toEqual([is]);
  });

  it('refuses a team for IS, BD and BDM, also when the role changes', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const rm = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
    const bd = createPerson(db, { name: 'Bình', role: 'BD', teamId: null });

    for (const role of ['IS', 'BD', 'BDM'] as const) {
      expect(codeOf(() => createPerson(db, { name: role, role, teamId: team.id }))).toBe(
        'TEAM_NOT_ALLOWED',
      );
    }
    expect(codeOf(() => updatePerson(db, bd.id, { teamId: team.id }))).toBe('TEAM_NOT_ALLOWED');
    expect(codeOf(() => updatePerson(db, rm.id, { role: 'BD' }))).toBe('TEAM_NOT_ALLOWED');
    expect(updatePerson(db, rm.id, { role: 'BD', teamId: null })).toMatchObject({
      role: 'BD',
      teamId: null,
    });
    // Not even a deleted one holds a team, so none comes back with one: the schema refuses it
    // (DR6-52).
    softDeletePerson(db, bd.id);
    expect(() =>
      db.sqlite.run('UPDATE people SET team_id = ? WHERE id = ?', [team.id, bd.id]),
    ).toThrow(/CHECK constraint failed: people_team_none/);
  });

  it('rejects an empty name or a team that does not exist', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    softDeleteTeam(db, team.id);

    expect(codeOf(() => createPerson(db, { name: ' ', role: 'IS', teamId: null }))).toBe(
      'NAME_REQUIRED',
    );
    expect(codeOf(() => createPerson(db, { name: 'An', role: 'RM', teamId: 'nope' }))).toBe(
      'TEAM_NOT_FOUND',
    );
    expect(codeOf(() => createPerson(db, { name: 'An', role: 'RM', teamId: team.id }))).toBe(
      'TEAM_NOT_FOUND',
    );
  });

  it('updates name, role and team with the same rules', async () => {
    const { db } = await setup();
    const saoMai = createTeam(db, { name: 'Sao Mai' });
    const binhMinh = createTeam(db, { name: 'Bình Minh' });
    const person = createPerson(db, { name: 'An', role: 'RM', teamId: saoMai.id });

    expect(updatePerson(db, person.id, { teamId: binhMinh.id })).toEqual({
      ...person,
      teamId: binhMinh.id,
    });
    expect(updatePerson(db, person.id, { name: 'An Nguyễn', role: 'TL' })).toMatchObject({
      name: 'An Nguyễn',
      role: 'TL',
    });
    expect(codeOf(() => updatePerson(db, person.id, { teamId: null }))).toBe('TEAM_REQUIRED');
    expect(updatePerson(db, person.id, { role: 'BDM', teamId: null }).teamId).toBeNull();
    expect(codeOf(() => updatePerson(db, person.id, { name: '' }))).toBe('NAME_REQUIRED');
    expect(codeOf(() => updatePerson(db, 'nope', { name: 'X' }))).toBe('PERSON_NOT_FOUND');
  });

  it('keeps fields that are passed as undefined', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const person = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });

    expect(
      updatePerson(db, person.id, { name: undefined, role: undefined, teamId: undefined }),
    ).toEqual(person);
  });

  it('hides a soft-deleted person and restores them only into a live team', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    const person = createPerson(db, { name: 'An', role: 'RM', teamId: team.id });

    softDeletePerson(db, person.id);
    expect(listPeople(db)).toEqual([]);
    expect(byId(listPeople(db), person.id)).toBeUndefined();
    expect(codeOf(() => updatePerson(db, person.id, { name: 'X' }))).toBe('PERSON_NOT_FOUND');
    expect(codeOf(() => softDeletePerson(db, person.id))).toBe('PERSON_NOT_FOUND');

    softDeleteTeam(db, team.id);
    expect(codeOf(() => restorePerson(db, person.id))).toBe('TEAM_NOT_FOUND');
    restoreTeam(db, team.id);
    restorePerson(db, person.id);
    expect(listPeople(db)).toEqual([person]);
    expect(codeOf(() => restorePerson(db, 'nope'))).toBe('PERSON_NOT_FOUND');
  });
});

describe('one TL per team (B1b)', () => {
  async function withLead() {
    const { db, persist } = await setup();
    const saoMai = createTeam(db, { name: 'Sao Mai' });
    const binhMinh = createTeam(db, { name: 'Bình Minh' });
    const lead = createPerson(db, { name: 'Lan', role: 'TL', teamId: saoMai.id });
    persist.mockClear();
    return { db, persist, saoMai, binhMinh, lead };
  }

  function errorOf(fn: () => unknown): DbError | undefined {
    try {
      fn();
    } catch (error) {
      if (error instanceof DbError) return error;
      throw error;
    }
    return undefined;
  }

  it('refuses a second TL in a team and leaves the database untouched', async () => {
    const { db, persist, saoMai, lead } = await withLead();

    const error = errorOf(() => createPerson(db, { name: 'Minh', role: 'TL', teamId: saoMai.id }));

    expect(error?.code).toBe('TEAM_HAS_LEAD');
    expect(error?.params).toEqual({ name: 'Lan' });
    expect(listPeople(db)).toEqual([lead]);
    expect(persist).not.toHaveBeenCalled();
  });

  it('makes an RM the TL only of a team without one', async () => {
    const { db, saoMai, binhMinh } = await withLead();
    const an = createPerson(db, { name: 'An', role: 'RM', teamId: saoMai.id });
    const binh = createPerson(db, { name: 'Bình', role: 'RM', teamId: binhMinh.id });

    expect(codeOf(() => updatePerson(db, an.id, { role: 'TL' }))).toBe('TEAM_HAS_LEAD');
    expect(byId(listPeople(db), an.id)?.role).toBe('RM');
    expect(updatePerson(db, binh.id, { role: 'TL' }).role).toBe('TL');
  });

  it('refuses to move a TL into a team that has one, but lets the TL be edited', async () => {
    const { db, saoMai, binhMinh, lead } = await withLead();
    const other = createPerson(db, { name: 'Hà', role: 'TL', teamId: binhMinh.id });

    expect(codeOf(() => updatePerson(db, other.id, { teamId: saoMai.id }))).toBe('TEAM_HAS_LEAD');
    expect(updatePerson(db, lead.id, { name: 'Lan Trần', role: 'TL', teamId: saoMai.id })).toEqual({
      ...lead,
      name: 'Lan Trần',
    });
  });

  it('does not count a soft-deleted TL, but checks again on restore', async () => {
    const { db, saoMai, lead } = await withLead();
    softDeletePerson(db, lead.id);

    const next = createPerson(db, { name: 'Minh', role: 'TL', teamId: saoMai.id });

    expect(next.role).toBe('TL');
    expect(codeOf(() => restorePerson(db, lead.id))).toBe('TEAM_HAS_LEAD');
  });
});

// C2b (ADR-0007 phụ lục "Team & nhân sự", Owner G2 21/11/2026): accents, case and spacing aside.
describe('one name per team (C2b)', () => {
  async function withHung() {
    const { db, persist } = await setup();
    const saoMai = createTeam(db, { name: 'Sao Mai' });
    const binhMinh = createTeam(db, { name: 'Bình Minh' });
    const hung = createPerson(db, { name: 'Nguyễn Văn Hùng', role: 'RM', teamId: saoMai.id });
    persist.mockClear();
    return { db, persist, saoMai, binhMinh, hung };
  }

  function errorOf(fn: () => unknown): DbError | undefined {
    try {
      fn();
    } catch (error) {
      if (error instanceof DbError) return error;
      throw error;
    }
    return undefined;
  }

  it('refuses a new person of the team by the name of another, naming both, the database untouched', async () => {
    const { db, persist, saoMai, hung } = await withHung();

    const error = errorOf(() =>
      createPerson(db, { name: 'Nguyen Van Hung', role: 'RM', teamId: saoMai.id }),
    );

    expect(error?.code).toBe('PERSON_NAME_TAKEN');
    expect(error?.params).toEqual({ name: 'Nguyễn Văn Hùng', team: 'Sao Mai' });
    expect(
      codeOf(() => createPerson(db, { name: ' NGUYỄN  VĂN HÙNG', role: 'TL', teamId: saoMai.id })),
    ).toBe('PERSON_NAME_TAKEN');
    expect(listPeople(db)).toEqual([hung]);
    expect(persist).not.toHaveBeenCalled();
  });

  it('takes the name in another team, a name told apart by a word, and shared staff alike', async () => {
    const { db, saoMai, binhMinh } = await withHung();

    expect(
      createPerson(db, { name: 'Nguyễn Văn Hùng', role: 'RM', teamId: binhMinh.id }).name,
    ).toBe('Nguyễn Văn Hùng');
    expect(
      createPerson(db, { name: 'Nguyễn Văn Hùng B', role: 'RM', teamId: saoMai.id }).name,
    ).toBe('Nguyễn Văn Hùng B');
    createPerson(db, { name: 'Lê Thu', role: 'IS', teamId: null });
    expect(createPerson(db, { name: 'Lê Thu', role: 'BD', teamId: null }).role).toBe('BD');
  });

  it('refuses a new name another has, but lets a person keep or re-case their own', async () => {
    const { db, saoMai, hung } = await withHung();
    const an = createPerson(db, { name: 'An', role: 'RM', teamId: saoMai.id });

    expect(codeOf(() => updatePerson(db, an.id, { name: 'nguyễn văn hùng' }))).toBe(
      'PERSON_NAME_TAKEN',
    );
    expect(byId(listPeople(db), an.id)?.name).toBe('An');
    expect(updatePerson(db, hung.id, { role: 'TL' }).role).toBe('TL');
    expect(updatePerson(db, hung.id, { name: 'NGUYỄN VĂN HÙNG' }).name).toBe('NGUYỄN VĂN HÙNG');
  });

  it('refuses a move into a team that has the name', async () => {
    const { db, saoMai, binhMinh } = await withHung();
    const other = createPerson(db, { name: 'Nguyen Van Hung', role: 'RM', teamId: binhMinh.id });

    expect(codeOf(() => updatePerson(db, other.id, { teamId: saoMai.id }))).toBe(
      'PERSON_NAME_TAKEN',
    );
    expect(byId(listPeople(db), other.id)?.teamId).toBe(binhMinh.id);
  });

  it('does not count a deleted person, but checks again on restore', async () => {
    const { db, saoMai, hung } = await withHung();
    softDeletePerson(db, hung.id);

    expect(createPerson(db, { name: 'Nguyen Van Hung', role: 'RM', teamId: saoMai.id }).role).toBe(
      'RM',
    );
    expect(codeOf(() => restorePerson(db, hung.id))).toBe('PERSON_NAME_TAKEN');
  });
});

describe('commands and the save port', () => {
  it('persists once per successful command and never on a rejected one', async () => {
    const { db, persist } = await setup();

    createTeam(db, { name: 'Sao Mai' });
    expect(persist).toHaveBeenCalledTimes(1);

    expect(codeOf(() => createPerson(db, { name: 'An', role: 'RM', teamId: null }))).toBe(
      'TEAM_REQUIRED',
    );
    expect(persist).toHaveBeenCalledTimes(1);
    expect(listPeople(db)).toEqual([]);
  });

  it('stamps created, updated and deleted times from the clock', async () => {
    const { db } = await setup();
    const team = createTeam(db, { name: 'Sao Mai' });
    updateTeam(db, team.id, { name: 'Bình Minh' });
    softDeleteTeam(db, team.id);

    const row = db.sqlite.exec('SELECT created_at, updated_at, deleted_at FROM teams')[0];
    const [created, updated, deleted] = (row?.values[0] ?? []).map(String);
    expect(created).toMatch(/^2026-09-26T08:00:00\.\d{3}Z$/);
    expect(created! < updated!).toBe(true);
    expect(updated! <= deleted!).toBe(true);
  });
});

describe('personUsage: what keeps a person from deletion (mockup 9b, spec §4, T-250)', () => {
  const NONE = { customers: 0, appointments: 0, policies: 0, coordinating: 0, reviewing: 0 };
  /** The customers in the trash as `inTrash` names them. */
  const named = (...customers: { readonly name: string; readonly code: string }[]) =>
    customers.map(({ name, code }) => ({ name, code }));

  /** Customers of the RM, each met on `day` with the TL joining and the IS reviewing. */
  async function withRecords() {
    const ctx = await withStaff();
    const { db, rm, tl } = ctx;
    const is = createPerson(db, { name: 'Quang', role: 'IS', teamId: null });
    const customer = (name: string) =>
      createCustomer(db, { name, rmId: rm.id, stage: 'N3', date: d(1, 1) });
    const meet = (customerId: string, day: number) => {
      const { id } = scheduleAppointment(db, {
        customerId,
        rmId: rm.id,
        date: d(day, 1),
        triggerType: 'REFERRAL',
        coordinatorIds: [tl.id],
      });
      recordMeetingOutcome(db, id, {
        status: 'MET',
        stageAfter: 'N3',
        nextStep: 'Gửi minh họa',
        outcomeReviewerId: is.id,
      });
      return id;
    };
    const submit = (customerId: string) =>
      submitPolicy(db, { customerId, rmId: rm.id, submittedDate: d(31, 1), submittedFyp: 1e6 }).id;
    return { ...ctx, is, customer, meet, submit };
  }

  it('counts the records pointing to the person, those of a customer in the trash named; the delete refuses them as before', async () => {
    const { db, rm, otherRm, tl, is, customer, meet, submit } = await withRecords();
    const lan = customer('Lan');
    meet(lan.id, 10);
    submit(lan.id);
    const usage = { ...NONE, customers: 1, appointments: 1, policies: 1, inTrash: [] };
    expect(personUsage(db, rm.id)).toEqual(usage);
    expect(personUsage(db, tl.id)).toEqual({ ...NONE, coordinating: 1, inTrash: [] });
    expect([is, otherRm].map((p) => isPersonInUse(personUsage(db, p.id)))).toEqual([true, false]);
    softDeletePerson(db, otherRm.id);
    softDeleteCustomer(db, lan.id);

    // Deleting a customer only hides its appointments and policies (TR-4).
    expect(personUsage(db, rm.id)).toEqual({
      ...NONE,
      appointments: 1,
      policies: 1,
      inTrash: named(lan),
    });
    expect(personUsage(db, tl.id)).toEqual({ ...NONE, coordinating: 1, inTrash: named(lan) });
    expect(personUsage(db, is.id)).toEqual({ ...NONE, reviewing: 1, inTrash: named(lan) });
    for (const person of [rm, tl, is]) {
      expect(codeOf(() => softDeletePerson(db, person.id))).toBe('PERSON_IN_USE');
    }

    // The customer still comes back, its RM and supporters with it.
    restoreCustomer(db, lan.id);
    expect(personUsage(db, rm.id)).toMatchObject({ customers: 1, inTrash: [] });
    expect(personUsage(db, is.id)).toMatchObject({ reviewing: 1, inTrash: [] });
  });

  it('leaves out what was deleted on its own, and names each customer in the trash once, by name', async () => {
    const { db, rm, is, customer, meet, submit } = await withRecords();
    const bao = customer('Bảo');
    meet(bao.id, 10);
    meet(bao.id, 12);
    const anh = customer('Ánh');
    submit(anh.id);
    const cuc = customer('Cúc');
    softDeleteAppointment(db, meet(cuc.id, 14));
    softDeletePolicy(db, submit(cuc.id));
    const live = customer('Dung');
    for (const { id } of [bao, anh, cuc]) softDeleteCustomer(db, id);

    // "Ánh" before "Bảo" as the screens order names (DR-48); Cúc holds nothing live any more.
    expect(personUsage(db, rm.id)).toEqual({
      ...NONE,
      customers: 1,
      appointments: 2,
      policies: 1,
      inTrash: named(anh, bao),
    });
    expect(personUsage(db, is.id)).toEqual({ ...NONE, reviewing: 2, inTrash: named(bao) });

    // A customer in the trash with nothing left pointing to the RM is not named.
    softDeleteCustomer(db, live.id);
    for (const { id } of [bao, anh]) restoreCustomer(db, id);
    expect(personUsage(db, rm.id)).toMatchObject({ customers: 2, inTrash: [] });
  });

  // Review of PR 669: by name alone, 9b said "Lan, Lan".
  it('names two customers of one name in the trash apart, by their codes', async () => {
    const { db, rm, customer, submit } = await withRecords();
    const lans = [customer('Lan'), customer('Lan')];
    for (const { id } of lans) {
      submit(id);
      softDeleteCustomer(db, id);
    }

    const { inTrash } = personUsage(db, rm.id);

    expect(inTrash).toEqual(named(...lans.sort((a, b) => (a.code < b.code ? -1 : 1))));
    expect(new Set(inTrash.map((c) => c.code)).size).toBe(2);
  });

  it('is the RM of records only through customers, appointments and policies', () => {
    expect(ownsRecords({ ...NONE, customers: 1 })).toBe(true);
    expect(ownsRecords({ ...NONE, appointments: 1 })).toBe(true);
    expect(ownsRecords({ ...NONE, policies: 1 })).toBe(true);
    expect(ownsRecords({ ...NONE, coordinating: 1, reviewing: 1 })).toBe(false);
    expect(isPersonInUse({ ...NONE, reviewing: 1 })).toBe(true);
    expect(isPersonInUse(NONE)).toBe(false);
  });

  // The past appointments of a customer stay with their RM after a handover (T-233), who is no
  // longer the customer's RM nor the RM of a policy, and still may not leave the role (DR6-126).
  it('keeps an RM left only with appointments from before a handover in the role', async () => {
    const { db, rm, otherRm, customer, meet } = await withRecords();
    const lan = customer('Lan');
    meet(lan.id, 10);
    updateCustomerProfile(db, lan.id, { rmId: otherRm.id });
    expect(personUsage(db, rm.id)).toMatchObject({ customers: 0, appointments: 1, policies: 0 });

    expect(codeOf(() => updatePerson(db, rm.id, { role: 'IS', teamId: null }))).toBe(
      'PERSON_IN_USE',
    );

    expect(byId(listPeople(db), rm.id)?.role).toBe('RM');
  });
});
