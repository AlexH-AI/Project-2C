import { describe, expect, it } from 'vitest';
import {
  forecast,
  forecastMonth,
  forecastWeek,
  formatWeeksLeft,
  monthProgress,
  scopeTarget,
  type ForecastAppointment,
  type ForecastFigures,
  type MonthProgress,
} from './forecast';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_GOLDEN_CASES,
  FORECAST_PROGRESS_GOLDEN_CASES,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
} from './golden/forecast.fixture';
import { PEOPLE, TEAMS } from './golden/metrics.fixture';
import type { Customer, Scope } from './model';
import { formatPercentage } from './number';
import { calendarDate, customPeriod, formatDayMonth, periodOf } from './period';
import type { CalendarDate } from './period';

const d = (day: number, month: number): CalendarDate => calendarDate(2029, month, day);

const ALL: Scope = { kind: 'all' };
const rmsOf = (teamId: string): Scope[] =>
  PEOPLE.filter((person) => person.role === 'RM' && person.teamId === teamId).map((person) => ({
    kind: 'rm',
    rmId: person.id,
  }));

// Scenario D as the repository lists it: no deleted appointment, none of a deleted customer.
const liveCustomers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
const DATA = {
  people: PEOPLE,
  customers: liveCustomers,
  appointments: APPOINTMENT_ROWS_D.filter(
    (row) => !row.deleted && liveCustomers.some((c) => c.id === row.appointment.customerId),
  ).map((row) => row.appointment),
};

/** The columns of mục 2.1. */
const columns = (figures: ForecastFigures<ForecastAppointment>) => ({
  expected: figures.expected,
  ...figures.byStage,
  carrying: figures.carrying.length,
  missing: figures.missing.length,
  other: figures.other.length,
});

const idsOf = (entries: ForecastFigures<ForecastAppointment>['carrying']) =>
  entries.map((entry) => entry.appointment.id);

const MILLION = 1_000_000;

describe('forecast, golden D (docs/golden/forecast.md mục 2.1)', () => {
  // F17–F21 change the data through a command: `packages/db/src/golden-forecast.test.ts`.
  it.each(FORECAST_GOLDEN_CASES.filter((golden) => golden.change === null))(
    '$id',
    ({ today, start, end, scope, expected }) => {
      expect(columns(forecast(DATA, today)(customPeriod(start, end), scope))).toEqual(expected);
    },
  );

  it.each(FORECAST_GOLDEN_CASES.filter((golden) => golden.view !== 'day'))(
    '$id: the range of the table is Forecast tuần / tháng of its hôm nay',
    ({ view, today, start, end }) => {
      const range = view === 'week' ? forecastWeek(today) : forecastMonth(today);
      expect(range).toEqual(customPeriod(start, end));
    },
  );

  const week = forecast(DATA, FORECAST_TODAY)(forecastWeek(FORECAST_TODAY), ALL);
  const month = forecast(DATA, FORECAST_TODAY)(forecastMonth(FORECAST_TODAY), ALL);

  it('F01, F02: lists the lịch mang số, thiếu case size and khác of mục 3', () => {
    expect(idsOf(week.carrying)).toEqual(['fc-01', 'fc-02', 'fc-05', 'fc-09', 'fc-10']);
    expect(idsOf(week.missing)).toEqual(['fc-08']);
    expect(idsOf(week.other)).toEqual(['fc-03', 'fc-04', 'fc-06']);
    expect(idsOf(month.missing)).toEqual(['fc-08', 'fc-11']);
    expect(idsOf(month.other)).toEqual(['fc-03', 'fc-04', 'fc-06', 'fc-16', 'fc-21']);
  });

  it('F01: puts the number of each customer on the day of its lịch mang số', () => {
    expect(week.days.map((day) => [formatDayMonth(day.date), day.expected / MILLION])).toEqual([
      ['13/03', 90],
      ['14/03', 200],
      ['15/03', 150],
      ['16/03', 120],
      ['17/03', 60],
    ]);
  });

  it('F02: gives the 17 days Monday → Saturday of the month, no Sunday, adding up to Dự kiến', () => {
    expect(month.days).toHaveLength(17);
    expect(month.days.map((day) => day.date.day)).not.toContain(18);
    expect(month.days.find((day) => day.date.day === 20)?.expected).toBe(250 * MILLION);
    expect(month.days.reduce((sum, day) => sum + day.expected, 0)).toBe(month.expected);
  });

  it('F15: names, for a lịch khác, the appointment that carries the number of its customer', () => {
    const day = forecast(DATA, FORECAST_TODAY)(periodOf('day', d(14, 3)), ALL);

    expect(day.carrying.map((entry) => [entry.appointment.id, entry.stage])).toEqual([
      ['fc-01', 'N1'],
    ]);
    // "tính theo số ở lịch 20/03"; `fc-15`, rescheduled, is not listed.
    expect(day.other.map((entry) => [entry.appointment.id, entry.carrier?.id])).toEqual([
      ['fc-06', 'fc-07'],
    ]);
    expect(day.carrying[0]?.carrier).toBe(day.carrying[0]?.appointment);
    expect(week.missing[0]?.carrier).toBeNull();
  });

  it.each([
    ['tuần', forecastWeek(FORECAST_TODAY)],
    ['tháng', forecastMonth(FORECAST_TODAY)],
  ])('kiểm cộng, %s: the RM add up to their team, the teams to the whole (mục 3)', (_, range) => {
    const of = forecast(DATA, FORECAST_TODAY);
    const sum = (scopes: readonly Scope[]) => {
      const total = { expected: 0, N1: 0, N2: 0, N3: 0, carrying: 0, missing: 0, other: 0 };
      for (const scope of scopes) {
        const part = columns(of(range, scope));
        for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += part[key];
      }
      return total;
    };

    for (const team of TEAMS) {
      expect(sum(rmsOf(team.id))).toEqual(columns(of(range, { kind: 'team', teamId: team.id })));
    }
    expect(sum(TEAMS.map((team) => ({ kind: 'team', teamId: team.id })))).toEqual(
      columns(of(range, ALL)),
    );
  });
});

// ---- rules the golden rows do not reach ------------------------------------

const TODAY = d(13, 3);
const STAMP = '2029-03-05T08:00:00.000Z';

const booked = (id: string, extra: Partial<ForecastAppointment> = {}): ForecastAppointment => ({
  id,
  customerId: 'kh-1',
  rmId: 're-an',
  coordinatorIds: [],
  date: d(15, 3),
  time: null,
  status: 'SCHEDULED',
  stageAfter: null,
  expectedCaseSize: 100 * MILLION,
  expectedCaseSizeAt: STAMP,
  nextStep: null,
  note: '',
  createdAt: STAMP,
  ...extra,
});

const customer = (stage: Customer['stage'] = 'N2'): Customer => ({
  id: 'kh-1',
  name: 'KH 1',
  rmId: 're-an',
  stage,
});

/** The ids of the lịch mang số, whatever the order the appointments are given in. */
const carrying = (appointments: readonly ForecastAppointment[], customers = [customer()]) =>
  [appointments, [...appointments].reverse()].map((list) =>
    idsOf(
      forecast({ people: PEOPLE, customers, appointments: list }, TODAY)(forecastMonth(TODAY), ALL)
        .carrying,
    ),
  );

describe('lịch mang số, the two last rungs (golden D "Định nghĩa"; no row F reaches them)', () => {
  it('takes, of two numbers entered together for one day, the later hour', () => {
    expect(
      carrying([booked('early', { time: '09:00' }), booked('late', { time: '14:30' })]),
    ).toEqual([['late'], ['late']]);
  });

  it('puts an appointment with no hour before one with an hour', () => {
    expect(carrying([booked('no-hour'), booked('midnight', { time: '00:00' })])).toEqual([
      ['midnight'],
      ['midnight'],
    ]);
  });

  it('takes, the day and the hour equal too, the appointment booked later', () => {
    const first = booked('first', { time: '09:00', createdAt: '2029-03-01T08:00:00.000Z' });
    const second = booked('second', { time: '09:00', createdAt: '2029-03-02T08:00:00.000Z' });

    expect(carrying([second, first])).toEqual([['second'], ['second']]);
  });

  it('goes by the day before the hour, and by the stamp before the day', () => {
    const laterDay = booked('later-day', { date: d(16, 3) });
    const laterHour = booked('later-hour', { time: '18:00' });
    expect(carrying([laterDay, laterHour])).toEqual([['later-day'], ['later-day']]);

    const laterStamp = booked('later-stamp', { expectedCaseSizeAt: '2029-03-05T08:00:00.001Z' });
    expect(carrying([laterDay, laterStamp])).toEqual([['later-stamp'], ['later-stamp']]);
  });
});

describe('forecast, what is in it', () => {
  const figures = (appointments: readonly ForecastAppointment[], customers = [customer()]) =>
    forecast({ people: PEOPLE, customers, appointments }, TODAY)(forecastMonth(TODAY), ALL);

  it('is empty without appointments: no number, no list, every day at 0', () => {
    const empty = figures([]);

    expect(columns(empty)).toEqual({
      expected: 0,
      N1: 0,
      N2: 0,
      N3: 0,
      carrying: 0,
      missing: 0,
      other: 0,
    });
    expect(empty.days.every((day) => day.expected === 0)).toBe(true);
  });

  it('leaves out an appointment whose customer is not among the live ones', () => {
    expect(figures([booked('orphan', { customerId: 'kh-gone' })]).carrying).toEqual([]);
  });

  it.each(['N4', 'ON_HOLD', 'LOST'] as const)('leaves out a customer in %s', (stage) => {
    const { carrying: counted, expected } = figures([booked('a')], [customer(stage)]);
    expect([counted, expected]).toEqual([[], 0]);
  });

  it('reads a case size with no stamp as entered before any other', () => {
    const unstamped = booked('unstamped', { date: d(20, 3), expectedCaseSizeAt: null });
    expect(carrying([unstamped, booked('stamped')])).toEqual([['stamped'], ['stamped']]);
  });

  it('counts a range that starts before hôm nay from hôm nay only', () => {
    const past = booked('past', { date: d(12, 3) });
    const march = forecast(
      { people: PEOPLE, customers: [customer()], appointments: [past, booked('ahead')] },
      TODAY,
    )(periodOf('month', TODAY), ALL);

    expect(idsOf(march.carrying)).toEqual(['ahead']);
    expect(march.days).toHaveLength(27);
    expect(march.expected).toBe(100 * MILLION);
  });
});

describe('forecastWeek, forecastMonth', () => {
  it('runs the week from hôm nay to Saturday, a Saturday being its own week', () => {
    expect(forecastWeek(d(12, 3))).toEqual(customPeriod(d(12, 3), d(17, 3)));
    expect(forecastWeek(d(17, 3))).toEqual(customPeriod(d(17, 3), d(17, 3)));
  });

  it('takes the next week on a Sunday, across a month and a year', () => {
    expect(forecastWeek(d(18, 3))).toEqual(customPeriod(d(19, 3), d(24, 3)));
    expect(forecastWeek(d(30, 12))).toEqual(
      customPeriod(calendarDate(2029, 12, 31), calendarDate(2030, 1, 5)),
    );
  });

  it('runs the month from hôm nay to its last day, a Sunday too', () => {
    expect(forecastMonth(d(1, 2))).toEqual(customPeriod(d(1, 2), d(28, 2)));
    // 30/09/2029 is a Sunday: the range is that day, which the Forecast never counts.
    expect(forecastMonth(d(30, 9))).toEqual(customPeriod(d(30, 9), d(30, 9)));
    expect(forecast(DATA, d(30, 9))(forecastMonth(d(30, 9)), ALL).days).toEqual([]);
  });

  it('cuts the last week of the app to 31/12/2100', () => {
    const last = calendarDate(2100, 12, 31);
    expect(forecastWeek(calendarDate(2100, 12, 27))).toEqual(
      customPeriod(calendarDate(2100, 12, 27), last),
    );
    expect(forecastWeek(calendarDate(2100, 12, 26))).toEqual(
      customPeriod(calendarDate(2100, 12, 27), last),
    );
    expect(forecastWeek(last)).toEqual(customPeriod(last, last));
    expect(forecast(DATA, last)(forecastWeek(last), ALL).days).toEqual([
      { date: last, expected: 0 },
    ]);
  });
});

describe('formatWeeksLeft, the weeks of the nhịp', () => {
  it('writes the days Monday → Saturday left ÷ 6, to one decimal and no ".0"', () => {
    // 17 days (F29, 13/03/2029) are 2.83 weeks; 12 days (18/03) 2 weeks; 13 days 2.17 weeks.
    expect([17, 12, 13, 6].map(formatWeeksLeft)).toEqual(['2.8', '2', '2.2', '1']);
  });
});

// ---- KPI tháng (golden D "Định nghĩa", mục 4 điểm 6–8) ----------------------

const TEAM_A: Scope = { kind: 'team', teamId: 'team-a' };
const TEAM_B: Scope = { kind: 'team', teamId: 'team-b' };
const KPI = { teams: TEAMS, targets: TEAM_TARGETS_D };

describe('scopeTarget, the KPI of any month', () => {
  it('gives the KPI of 03/2029 asked on 30/04/2029, and none for 04/2029 (F41)', () => {
    expect(scopeTarget(KPI, ALL, d(1, 3))).toBe(3_000 * MILLION);
    expect(scopeTarget(KPI, TEAM_A, d(31, 3))).toBe(1_800 * MILLION);
    expect(scopeTarget(KPI, TEAM_B, d(13, 3))).toBe(1_200 * MILLION);
    for (const scope of [ALL, TEAM_A, TEAM_B]) expect(scopeTarget(KPI, scope, d(30, 4))).toBeNull();
  });

  it('gives an RM none', () => {
    for (const scope of [...rmsOf('team-a'), ...rmsOf('team-b')]) {
      expect(scopeTarget(KPI, scope, d(13, 3))).toBeNull();
    }
  });

  it('gives the whole none while a live team lacks its KPI, a team with no RM too (F34)', () => {
    const [teamA] = TEAM_TARGETS_D;
    expect(scopeTarget({ teams: TEAMS, targets: [teamA!] }, ALL, d(13, 3))).toBeNull();
    expect(scopeTarget({ teams: TEAMS, targets: [teamA!] }, TEAM_A, d(13, 3))).toBe(
      1_800 * MILLION,
    );

    const withEmpty = [...TEAMS, { id: 'team-new', name: 'Team mới' }];
    expect(scopeTarget({ teams: withEmpty, targets: TEAM_TARGETS_D }, ALL, d(13, 3))).toBeNull();
    const filled = [...TEAM_TARGETS_D, { teamId: 'team-new', month: '2029-03', amount: MILLION }];
    expect(scopeTarget({ teams: withEmpty, targets: filled }, ALL, d(13, 3))).toBe(3_001 * MILLION);
  });

  it('neither counts a deleted team nor lets it block (điểm 8)', () => {
    // The live teams alone are given: Team B is deleted, with or without a KPI left behind.
    const onlyA = TEAMS.filter((team) => team.id === 'team-a');
    expect(scopeTarget({ teams: onlyA, targets: TEAM_TARGETS_D }, ALL, d(13, 3))).toBe(
      1_800 * MILLION,
    );
    expect(scopeTarget({ teams: onlyA, targets: TEAM_TARGETS_D }, TEAM_B, d(13, 3))).toBeNull();
    expect(scopeTarget({ teams: [], targets: TEAM_TARGETS_D }, ALL, d(13, 3))).toBeNull();
  });

  it('keeps each month its own KPI (điểm 7)', () => {
    const april = TEAM_TARGETS_D.map((target) => ({
      ...target,
      month: '2029-04',
      amount: MILLION,
    }));
    const both = { teams: TEAMS, targets: [...april, ...TEAM_TARGETS_D] };
    expect(scopeTarget(both, ALL, d(13, 3))).toBe(3_000 * MILLION);
    expect(scopeTarget(both, ALL, d(30, 4))).toBe(2 * MILLION);
    expect(scopeTarget(both, ALL, calendarDate(2028, 3, 13))).toBeNull();
  });
});

// ---- đã đạt, về đích, nhịp (golden D mục 2.2) --------------------------------

const PROGRESS_DATA = { ...DATA, policies: POLICIES_D, ...KPI };

describe('monthProgress, golden D (docs/golden/forecast.md mục 2.2)', () => {
  it.each(FORECAST_PROGRESS_GOLDEN_CASES)(
    '$id',
    ({ today, scope, targets, withoutPolicyId, expected }) => {
      const policies = POLICIES_D.filter((policy) => policy.id !== withoutPolicyId);
      const progress = monthProgress({ ...PROGRESS_DATA, policies, targets }, today)(scope);

      expect({
        ...progress,
        // No column of the table, whose "Kiểm điều gì" names them: the test below.
        daysLeft: undefined,
        // As the table writes it: one decimal.
        percent: progress.percent === null ? null : formatPercentage(progress.percent),
      }).toEqual(expected);
    },
  );

  it('gives the days Monday → Saturday left, as F29, F37, F38 and F39 count them', () => {
    const daysLeft = (today: CalendarDate) => monthProgress(PROGRESS_DATA, today)(ALL).daysLeft;

    expect([d(13, 3), d(17, 3), d(18, 3), d(27, 3)].map(daysLeft)).toEqual([17, 13, 12, 5]);
    // An RM has no KPI and the same days left.
    expect(monthProgress(PROGRESS_DATA, d(13, 3))({ kind: 'rm', rmId: 're-an' }).daysLeft).toBe(17);
  });

  it('F30 + F31 = F29 in every column of money, the nhịp of this data too (mục 3)', () => {
    const of = monthProgress(PROGRESS_DATA, FORECAST_TODAY);
    const signed = (progress: MonthProgress) =>
      progress.gap!.kind === 'short' ? progress.gap!.amount : -progress.gap!.amount;
    const money = (progress: MonthProgress) => [
      progress.achieved,
      progress.forecastMonth,
      progress.landing,
      progress.target,
      signed(progress),
      progress.pacePerWeek,
    ];
    const [a, b, all] = [TEAM_A, TEAM_B, ALL].map((scope) => money(of(scope)));

    expect(a!.map((amount, column) => amount! + b![column]!)).toEqual(all);
  });

  it('adds the RM up to their team in đã đạt, dự kiến tháng and về đích; none has a KPI', () => {
    const of = monthProgress(PROGRESS_DATA, FORECAST_TODAY);
    for (const team of TEAMS) {
      const rms = rmsOf(team.id).map(of);
      const whole = of({ kind: 'team', teamId: team.id });
      for (const column of ['achieved', 'forecastMonth', 'landing'] as const) {
        expect(rms.reduce((sum, rm) => sum + rm[column], 0)).toBe(whole[column]);
      }
      for (const rm of rms) {
        expect([rm.target, rm.percent, rm.gap, rm.pacePerWeek]).toEqual([null, null, null, null]);
      }
    }
  });
});

describe('monthProgress, the rules the golden rows do not reach', () => {
  const NOTHING = { people: PEOPLE, customers: [], appointments: [], policies: [] };
  /** Team A alone, with `amount` as its KPI of 03/2029, and Doanh số of `achieved` on 01/03. */
  const teamA = (amount: number, achieved = 0) => ({
    ...NOTHING,
    teams: TEAMS.filter((team) => team.id === 'team-a'),
    targets: [{ teamId: 'team-a', month: '2029-03', amount }],
    policies: POLICIES_D.filter((policy) => policy.id === 'hd-31').map((policy) => ({
      ...policy,
      issuedDate: achieved === 0 ? null : d(1, 3),
      issuedFyp: achieved === 0 ? null : achieved,
    })),
  });

  it('counts đã đạt from day 1 of the month through hôm nay, no day after', () => {
    const issuedOn = (id: string, date: CalendarDate) => ({
      ...POLICIES_D[0]!,
      id,
      submittedDate: d(1, 2),
      issuedDate: date,
      issuedFyp: MILLION,
    });
    const policies = [d(28, 2), d(1, 3), d(13, 3), d(14, 3)].map((date, index) =>
      issuedOn(`hd-${index}`, date),
    );
    const of = (today: CalendarDate) =>
      monthProgress({ ...NOTHING, policies, ...KPI }, today)(ALL).achieved;

    expect(of(d(1, 3))).toBe(MILLION);
    expect(of(d(13, 3))).toBe(2 * MILLION);
    expect(of(d(31, 3))).toBe(3 * MILLION);
  });

  it('writes về đích at the KPI to the đồng as vượt 0, 100%', () => {
    const progress = monthProgress(teamA(500 * MILLION, 500 * MILLION), d(13, 3))(TEAM_A);

    expect(progress).toMatchObject({
      landing: 500 * MILLION,
      percent: 100,
      gap: { kind: 'over', amount: 0 },
      // Đã đạt is the KPI: no nhịp.
      pacePerWeek: null,
    });
  });

  it('has a nhịp with six days Monday → Saturday left, the whole of what is left', () => {
    // Monday 26/03 → Saturday 31/03 is one week; from Tuesday 27/03 there is none (F39).
    expect(monthProgress(teamA(600 * MILLION), d(26, 3))(TEAM_A).pacePerWeek).toBe(600 * MILLION);
    expect(monthProgress(teamA(600 * MILLION), d(27, 3))(TEAM_A).pacePerWeek).toBeNull();
    // Sunday 25/03 is not counted: the same six days.
    expect(monthProgress(teamA(600 * MILLION), d(25, 3))(TEAM_A).pacePerWeek).toBe(600 * MILLION);
  });

  it('rounds the nhịp to the đồng, half a đồng up', () => {
    // 12 days left from Sunday 18/03: 13 ÷ 2 = 6.5, 14 ÷ 2 = 7, 1 ÷ 2 = 0.5.
    const pace = (left: number) => monthProgress(teamA(left), d(18, 3))(TEAM_A).pacePerWeek;
    expect([pace(13), pace(14), pace(1)]).toEqual([7, 7, 1]);
    // 17 days left from 13/03: 1 × 6 ÷ 17 = 0.35…
    expect(monthProgress(teamA(1), d(13, 3))(TEAM_A).pacePerWeek).toBe(0);
  });

  it('keeps the nhịp exact for the largest amount, whose six times is past a safe integer', () => {
    // 9,007,199,254,740,991 × 6 ÷ 17 = 3,179,011,501,673,290.94…
    expect(monthProgress(teamA(Number.MAX_SAFE_INTEGER), d(13, 3))(TEAM_A).pacePerWeek).toBe(
      3_179_011_501_673_291,
    );
  });

  it('has no nhịp and no dự kiến in a month left with a Sunday alone', () => {
    // 30/09/2029 is a Sunday and the last day of its month.
    const september = { ...teamA(MILLION), targets: [{ ...TEAM_TARGETS_D[0]!, month: '2029-09' }] };
    expect(monthProgress(september, d(30, 9))(TEAM_A)).toMatchObject({
      achieved: 0,
      forecastMonth: 0,
      landing: 0,
      target: 1_800 * MILLION,
      percent: 0,
      gap: { kind: 'short', amount: 1_800 * MILLION },
      pacePerWeek: null,
    });
  });
});
