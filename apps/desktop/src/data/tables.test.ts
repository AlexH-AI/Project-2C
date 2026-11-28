import {
  createCustomer,
  createPerson,
  createTeam,
  openDatabase,
  setTeamTarget,
  softDeleteTeam,
} from '@p2c/db';
import { calendarDate, periodOf } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { stageBlock } from '../routes/overview/stage-view';
import { teamCompare } from '../routes/overview/team-compare-view';
import { readTables } from './tables';

const TODAY = calendarDate(2026, 10, 7);
const BY_NAME = ['An', 'Đông', 'đức', 'Zeta'];

// DR-48: SQLite orders names byte by byte, which puts "Đ…" and "đ…" after "Z".
describe('readTables orders names as the screens show them', () => {
  async function database() {
    // The clock of `setup()` in @p2c/db: 11:00 UTC is TODAY local from UTC−11 to UTC+12 (DR-15).
    const db = await openDatabase({ now: () => new Date(Date.UTC(2026, 9, 7, 11)) });
    for (const name of ['Zeta', 'đức', 'Đông', 'An']) {
      const team = createTeam(db, { name });
      const rm = createPerson(db, { name, role: 'RM', teamId: team.id });
      createCustomer(db, { name, rmId: rm.id, stage: 'N1', date: TODAY });
    }
    return db;
  }

  it('teams, people and customers by name', async () => {
    const tables = readTables(await database());

    expect(tables.teams.map((team) => team.name)).toEqual(BY_NAME);
    expect(tables.people.map((person) => person.name)).toEqual(BY_NAME);
    expect(tables.customers.map((customer) => customer.name)).toEqual(BY_NAME);
  });

  it('one order in the Góc nhìn picker, the charts of Tổng quan and So sánh team', async () => {
    const tables = readTables(await database());
    const period = periodOf('month', TODAY);
    const scope = { kind: 'team', teamId: tables.teams[0]!.id } as const;

    expect(tables.teams.map((team) => team.name)).toEqual(BY_NAME);
    expect(stageBlock(tables, period, scope, TODAY).charts.map((chart) => chart.team)).toEqual(
      BY_NAME,
    );
    expect(teamCompare(tables, period, TODAY).teams.map((team) => team.name)).toEqual(BY_NAME);
  });
});

// D3: the KPI tháng, for the dialog of a team and the Forecast (D4, D5b).
describe('readTables gives the KPI tháng of the live teams', () => {
  it('reads them when first asked for, then keeps them', async () => {
    const db = await openDatabase();
    const kept = createTeam(db, { name: 'Sao Mai' });
    const deleted = createTeam(db, { name: 'Bình Minh' });
    setTeamTarget(db, kept.id, '2026-10', 1_500_000_000);
    setTeamTarget(db, deleted.id, '2026-10', 900_000_000);
    softDeleteTeam(db, deleted.id);
    const tables = readTables(db);

    expect(tables.teamTargets).toEqual([
      { teamId: kept.id, month: '2026-10', amount: 1_500_000_000 },
    ]);
    // Read once: a command after the tables were taken shows in the tables of the next revision.
    setTeamTarget(db, kept.id, '2026-11', 1_600_000_000);
    expect(tables.teamTargets).toHaveLength(1);
    expect(readTables(db).teamTargets).toHaveLength(2);
  });
});
