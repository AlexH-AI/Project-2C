/**
 * Golden D (F01–F41) through the database (`docs/golden/forecast.md`, "Ghi chú cho Issue code D"):
 * scenario D is entered with the business commands only, each at the instant the fixture gives,
 * read back, and the Forecast must give every golden result. F17–F21 change the data through a
 * command first; so do F34–F36 and F40, a KPI tháng or a policy. The fixture is never edited to make
 * this pass.
 */
import {
  customPeriod,
  forecast,
  formatPercentage,
  monthProgress,
  type CalendarDate,
  type ForecastData,
  type MonthProgressData,
  type Scope,
} from '@p2c/domain';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_GOLDEN_CASES,
  FORECAST_PROGRESS_GOLDEN_CASES,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
  type ForecastGoldenCase,
} from '../../domain/src/golden/forecast.fixture';
import { PEOPLE, TEAMS } from '../../domain/src/golden/metrics.fixture';
import {
  listAppointments,
  recordMeetingOutcome,
  rescheduleAppointment,
  scheduleAppointment,
  setExpectedCaseSize,
  softDeleteAppointment,
  type AppointmentRecord,
} from './appointments';
import {
  changeStageManually,
  createCustomer,
  listCustomers,
  softDeleteCustomer,
} from './customers';
import { openDatabase, type Database } from './database';
import { cryptoFill } from './ids';
import {
  cancelPolicy,
  issuePolicy,
  listPolicies,
  softDeletePolicy,
  submitPolicy,
} from './policies';
import {
  createPerson,
  createTeam,
  listPeople,
  listTeams,
  listTeamTargets,
  setTeamTarget,
  softDeleteTeam,
} from './team';
import { byId, codeOf, d } from './test-support';

/**
 * The fixture's instant on the clock of this machine: the same day, hour and minute, local, so the
 * day of the database is the golden's in any time zone.
 */
const local = (stamp: string): Date => {
  const at = new Date(stamp);
  return new Date(
    at.getUTCFullYear(),
    at.getUTCMonth(),
    at.getUTCDate(),
    at.getUTCHours(),
    at.getUTCMinutes(),
  );
};

const stored = (stamp: string | null) => (stamp === null ? null : local(stamp).toISOString());

/** The customers are there from 12/02/2029, the earliest day of the scenario. */
const CREATED = '2029-02-12T09:00:00.000Z';
const CREATED_DAY = d(12, 2, 2029);

/** When the outcomes with no instant of their own and the deletions are recorded: hôm nay 13/03. */
const SETTLED = '2029-03-13T09:30:00.000Z';

/** Scenario D, each command at its instant; returns fixture id → database id. */
async function openScenarioD() {
  const db = await openDatabase();
  const ids = new Map<string, string>();
  const id = (fixtureId: string) => ids.get(fixtureId)!;
  // The clock as given, not the steady one of the database: two numbers entered together (`fc-04`,
  // `fc-05`) keep one stamp, and a later command may carry an earlier instant.
  const at = <T>(stamp: string, run: () => T): T =>
    db.withSources({ now: () => local(stamp), random: cryptoFill }, run);

  at(CREATED, () => {
    for (const team of TEAMS) ids.set(team.id, createTeam(db, { name: team.name }).id);
    for (const person of PEOPLE) {
      const teamId = person.teamId === null ? null : id(person.teamId);
      ids.set(person.id, createPerson(db, { ...person, teamId }).id);
    }
    for (const { customer } of CUSTOMER_ROWS_D) {
      // No customer is created closed: Tạm hoãn and Mất cơ hội are reached from N3.
      const closed = customer.stage === 'ON_HOLD' || customer.stage === 'LOST';
      const created = createCustomer(db, {
        name: customer.name,
        rmId: id(customer.rmId),
        stage: closed ? 'N3' : customer.stage,
        date: CREATED_DAY,
      });
      ids.set(customer.id, created.id);
      if (closed) changeStageManually(db, created.id, { to: customer.stage, date: CREATED_DAY });
    }
  });

  for (const { appointment: a, rescheduledFromId } of APPOINTMENT_ROWS_D) {
    // `fc-16`: the reschedule keeps the number of `fc-15` and when it was entered (mục 4 điểm 5).
    const booked = at(a.createdAt, () =>
      rescheduledFromId !== null
        ? rescheduleAppointment(db, id(rescheduledFromId), { date: a.date, time: a.time })
        : scheduleAppointment(db, {
            customerId: id(a.customerId),
            rmId: id(a.rmId),
            date: a.date,
            time: a.time,
            triggerType: 'OTHER',
            expectedCaseSize: a.expectedCaseSizeAt === a.createdAt ? a.expectedCaseSize : null,
          }),
    );
    ids.set(a.id, booked.id);
  }
  for (const { appointment: a, deleted } of APPOINTMENT_ROWS_D) {
    const { status } = a;
    if (status === 'MET') {
      // `fc-13`: the number is entered with the outcome of the meeting.
      at(a.expectedCaseSizeAt ?? SETTLED, () =>
        recordMeetingOutcome(db, id(a.id), {
          status: 'MET',
          stageAfter: a.stageAfter,
          nextStep: 'Gặp lại',
          expectedCaseSize: a.expectedCaseSize,
        }),
      );
    } else if (status === 'CANCELLED' || status === 'NO_SHOW') {
      at(SETTLED, () => recordMeetingOutcome(db, id(a.id), { status }));
    }
    if (deleted) at(SETTLED, () => softDeleteAppointment(db, id(a.id)));
  }
  for (const { customer, deleted } of CUSTOMER_ROWS_D) {
    if (deleted) at(SETTLED, () => softDeleteCustomer(db, id(customer.id)));
  }
  // What "đã đạt" and the KPI read: each policy submitted, issued and cancelled on its day.
  at(SETTLED, () => {
    for (const policy of POLICIES_D) {
      const { customerId, rmId, submittedDate, submittedFyp, issuedDate, cancelledDate } = policy;
      const submitted = submitPolicy(db, {
        customerId: id(customerId),
        rmId: id(rmId),
        submittedDate,
        submittedFyp,
      });
      ids.set(policy.id, submitted.id);
      issuePolicy(db, submitted.id, { issuedDate: issuedDate! });
      if (cancelledDate !== null) cancelPolicy(db, submitted.id, cancelledDate);
    }
    for (const { teamId, month, amount } of TEAM_TARGETS_D) {
      setTeamTarget(db, id(teamId), month, amount);
    }
  });
  return { db, ids, at };
}

/** Every live record the Forecast reads, as the app reads it. */
const readForecastData = (db: Database): ForecastData<AppointmentRecord> => ({
  people: listPeople(db),
  customers: listCustomers(db),
  appointments: listAppointments(db),
});

/** Every live record `monthProgress` reads, as the app reads it. */
const readProgressData = (db: Database): MonthProgressData<AppointmentRecord> => ({
  ...readForecastData(db),
  policies: listPolicies(db),
  teams: listTeams(db),
  targets: listTeamTargets(db),
});

/** The columns of mục 2.2 from the database, % về đích as the table writes it. */
const progressOf = (db: Database, today: CalendarDate, scope: Scope) => {
  const progress = monthProgress(readProgressData(db), today)(scope);
  return {
    ...progress,
    // No column of the table: `forecast.test.ts` of the domain checks the days left.
    daysLeft: undefined,
    percent: progress.percent === null ? null : formatPercentage(progress.percent),
  };
};

/** The fixture's scope with the database ids of its team or RM. */
const scopeIn = (ids: ReadonlyMap<string, string>, scope: Scope): Scope => {
  switch (scope.kind) {
    case 'all':
      return scope;
    case 'team':
      return { kind: 'team', teamId: ids.get(scope.teamId)! };
    case 'rm':
      return { kind: 'rm', rmId: ids.get(scope.rmId)! };
  }
};

/** The columns of mục 2.1 for a case, from the database. */
const columnsOf = (
  db: Database,
  ids: ReadonlyMap<string, string>,
  { today, start, end, scope }: ForecastGoldenCase,
) => {
  const figures = forecast(readForecastData(db), today)(
    customPeriod(start, end),
    scopeIn(ids, scope),
  );
  return {
    expected: figures.expected,
    ...figures.byStage,
    carrying: figures.carrying.length,
    missing: figures.missing.length,
    other: figures.other.length,
  };
};

describe('golden D through the database (F01–F41)', () => {
  let db: Database;
  let ids: Map<string, string>;

  beforeAll(async () => {
    ({ db, ids } = await openScenarioD());
  });

  it('reads every live appointment back as the fixture writes it, stamps and booking included', () => {
    const live = APPOINTMENT_ROWS_D.filter(
      (row) =>
        !row.deleted &&
        !CUSTOMER_ROWS_D.some((c) => c.deleted && c.customer.id === row.appointment.customerId),
    );
    const read = listAppointments(db);

    expect(read).toHaveLength(live.length);
    for (const { appointment: a, rescheduledFromId } of live) {
      expect(byId(read, ids.get(a.id)!)).toMatchObject({
        customerId: ids.get(a.customerId),
        rmId: ids.get(a.rmId),
        date: a.date,
        time: a.time,
        status: a.status,
        expectedCaseSize: a.expectedCaseSize,
        expectedCaseSizeAt: stored(a.expectedCaseSizeAt),
        createdAt: stored(a.createdAt),
        rescheduledFromId: rescheduledFromId === null ? null : ids.get(rescheduledFromId),
      });
    }
  });

  it('ends every live customer in the fixture stage', () => {
    const stages = new Map(listCustomers(db).map((c) => [c.id, c.stage]));
    const live = CUSTOMER_ROWS_D.filter((row) => !row.deleted);

    expect(stages.size).toBe(live.length);
    for (const { customer } of live) expect(stages.get(ids.get(customer.id)!)).toBe(customer.stage);
  });

  it.each(FORECAST_GOLDEN_CASES.filter((golden) => golden.change === null))('$id', (golden) => {
    expect(columnsOf(db, ids, golden)).toEqual(golden.expected);
  });

  // Each on a scenario of its own: the change is a command at its instant of hôm nay 13/03.
  it.each(FORECAST_GOLDEN_CASES.filter((golden) => golden.change !== null))(
    '$id, after its command',
    async (golden) => {
      const own = await openScenarioD();
      const { appointmentId, at, expectedCaseSize, date } = golden.change!;
      const target = own.ids.get(appointmentId)!;

      own.at(at, () => {
        if (date !== undefined) {
          // F21: no command edits a booked appointment; its day changes by rescheduling it.
          rescheduleAppointment(own.db, target, { date });
        } else if (expectedCaseSize === 0) {
          // F19: 0 is refused, as any fee is.
          expect(codeOf(() => setExpectedCaseSize(own.db, target, 0))).toBe('INVALID_AMOUNT');
        } else {
          const changed = setExpectedCaseSize(own.db, target, expectedCaseSize ?? null);
          expect(changed.expectedCaseSizeAt).toBe(stored(at));
        }
      });

      expect(columnsOf(own.db, own.ids, golden)).toEqual(golden.expected);
    },
  );

  // Mục 2.2. A row with its own KPI or without a policy gets there by a command, on a scenario of
  // its own: the KPI of each team set, changed or cleared; the policy deleted.
  it.each(FORECAST_PROGRESS_GOLDEN_CASES)(
    '$id',
    async ({ today, scope, targets, withoutPolicyId, expected }) => {
      const varied = targets !== TEAM_TARGETS_D || withoutPolicyId !== null;
      const own = varied ? await openScenarioD() : { db, ids };
      if (varied) {
        for (const team of TEAMS) {
          const amount = targets.find((target) => target.teamId === team.id)?.amount ?? null;
          setTeamTarget(own.db, own.ids.get(team.id)!, '2029-03', amount);
        }
        if (withoutPolicyId !== null) softDeletePolicy(own.db, own.ids.get(withoutPolicyId)!);
      }

      expect(progressOf(own.db, today, scopeIn(own.ids, scope))).toEqual(expected);
    },
  );

  it('F29: a team with no RM and no KPI leaves the whole without one, till it is deleted (điểm 8)', async () => {
    const own = await openScenarioD();
    const all = () => progressOf(own.db, FORECAST_TODAY, { kind: 'all' }).target;

    const empty = createTeam(own.db, { name: 'Team C' });
    expect(all()).toBeNull();
    setTeamTarget(own.db, empty.id, '2029-03', 500_000_000);
    expect(all()).toBe(3_500_000_000);
    // Deleted, its KPI stays in the database and counts no more.
    softDeleteTeam(own.db, empty.id);
    expect(all()).toBe(3_000_000_000);
  });
});
