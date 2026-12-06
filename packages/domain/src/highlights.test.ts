import { describe, expect, it } from 'vitest';
import type { ForecastAppointment } from './forecast';
import { PEOPLE, TEAMS } from './golden/metrics.fixture';
import { highlights, teamStanding, type Highlight, type HighlightsData } from './highlights';
import type { Policy, Scope, StageTransition, TeamTarget } from './model';
import { calendarDate, customPeriod, periodOf } from './period';
import type { CalendarDate, Period } from './period';
import { periodMetricsByScope } from './stats';
import type { Rate } from './stats';

const d = (day: number, month: number): CalendarDate => calendarDate(2026, month, day);

const M = 1_000_000;
/** Hôm nay of the mockup, a Tuesday: Forecast tuần runs to Saturday 14/11. */
const TODAY = d(10, 11);
const NOV = periodOf('month', TODAY);
const OCT = periodOf('month', d(1, 10));
const ALL: Scope = { kind: 'all' };
const TEAM_A: Scope = { kind: 'team', teamId: 'team-a' };
const AN: Scope = { kind: 'rm', rmId: 're-an' };

let made = 0;

/** `count` policies of an RM issued on a day, each of `fyp` millions; cancelled on `cancelled`. */
const issued = (
  rm: string,
  date: CalendarDate,
  count = 1,
  fyp = 10,
  cancelled: CalendarDate | null = null,
): Policy[] =>
  Array.from({ length: count }, () => ({
    id: `hd-${++made}`,
    customerId: 'kh-1',
    rmId: rm,
    submittedDate: date,
    submittedFyp: fyp * M,
    issuedDate: date,
    issuedFyp: null,
    cancelledDate: cancelled,
  }));

/** A booked appointment; `size` is its case size dự kiến in millions. */
const booked = (
  rm: string,
  date: CalendarDate,
  size: number | null = null,
  customer = 1,
): ForecastAppointment => ({
  id: `fc-${++made}`,
  customerId: `kh-${customer}`,
  rmId: rm,
  coordinatorIds: [],
  date,
  time: null,
  status: 'SCHEDULED',
  stageAfter: null,
  expectedCaseSize: size === null ? null : size * M,
  expectedCaseSizeAt: size === null ? null : '2026-11-01T08:00:00.000Z',
  nextStep: null,
  note: '',
  createdAt: '2026-11-01T08:00:00.000Z',
});

/** A cuộc gặp chuyển RF of an RM: the meeting, met, and the change N3 → N2 it recorded. */
const rf = (rm: string, date: CalendarDate) => {
  const appointment: ForecastAppointment = { ...booked(rm, date), status: 'MET', stageAfter: 'N2' };
  const transition: StageTransition = {
    id: `tr-${++made}`,
    customerId: appointment.customerId,
    from: 'N3',
    to: 'N2',
    date,
    appointmentId: appointment.id,
  };
  return { appointment, transition };
};

const target = (teamId: string, amount: number, month = '2026-11'): TeamTarget => ({
  teamId,
  month,
  amount: amount * M,
});

/** A record before 2026 so the previous windows of 2026 periods have data. */
const START: StageTransition = {
  id: 'tr-start',
  customerId: 'kh-0',
  from: null,
  to: 'N4',
  date: calendarDate(2025, 1, 6),
  appointmentId: null,
};

const EMPTY: HighlightsData = {
  people: PEOPLE,
  teams: TEAMS,
  customers: [1, 2, 3].map((n) => ({ id: `kh-${n}`, stage: 'N2' })),
  policies: [],
  appointments: [],
  transitions: [],
  targets: [],
};

const run = (
  data: Partial<HighlightsData>,
  period: Period = NOV,
  scope: Scope = ALL,
  today: CalendarDate = TODAY,
) => highlights({ ...EMPTY, ...data }, period, scope, today);

const rules = (list: readonly Highlight[] | null) => list?.map((one) => one.rule);

describe('highlights: luật 1 và 7, Tỷ lệ hủy so với kỳ trước', () => {
  // 01/11 – 10/11: 1 hủy ÷ 33 phát hành; 01/10 – 10/10: 0 hủy ÷ 10 phát hành.
  const rising = [
    ...issued('re-an', d(5, 10), 10),
    ...issued('re-an', d(3, 11), 32),
    ...issued('re-an', d(4, 11), 1, 10, d(6, 11)),
  ];

  it('rises by a point or more: luật 1, against the same days of the month before', () => {
    expect(run({ policies: rising, transitions: [START], teams: [] })).toEqual([
      {
        rule: 1,
        tone: 'danger',
        target: 'cancelledPolicies',
        params: {
          kind: 'cancelRate',
          rate: { numerator: 1, denominator: 33 },
          points: 100 / 33,
          cancelled: 1,
          issued: 33,
          previous: customPeriod(d(1, 10), d(10, 10)),
          wholePrevious: false,
          previousRate: { numerator: 0, denominator: 10 },
        },
      },
    ]);
  });

  it('says nothing when either period has no policy issued, or the period is Tùy chọn', () => {
    expect(run({ policies: rising.slice(10), transitions: [START], teams: [] })).toEqual([]);
    expect(
      run({ policies: rising, transitions: [START], teams: [] }, customPeriod(d(1, 11), d(20, 11))),
    ).toEqual([]);
  });

  it('a period with policies cancelled and none issued: the variant, Tùy chọn and no prior data too', () => {
    const policies = issued('re-an', d(20, 10), 1, 50, d(9, 11));
    const variant = {
      rule: 1,
      tone: 'danger',
      target: 'cancelledPolicies',
      params: { kind: 'cancelledOnly', cancelled: 1, revenue: -50 * M },
    };
    expect(run({ policies }, periodOf('week', TODAY))).toEqual([variant]);
    expect(run({ policies }, customPeriod(d(5, 11), d(20, 11)))).toEqual([variant]);
    // First record is 20/10, after 01/10: the previous window has no data, yet the variant stays.
    expect(run({ policies }, NOV)).toEqual([variant]);
  });

  it('falls by a point or more: luật 7, a period over against the whole one before', () => {
    // Tháng 10: 4 hủy ÷ 74 phát hành; Tháng 09: 6 hủy ÷ 70 phát hành.
    const policies = [
      ...issued('re-an', d(2, 9), 64),
      ...issued('re-an', d(3, 9), 6, 10, d(20, 9)),
      ...issued('re-an', d(2, 10), 70),
      ...issued('re-an', d(3, 10), 4, 10, d(25, 10)),
    ];
    const [fall, ...rest] = run({ policies, transitions: [START], teams: [] }, OCT) ?? [];
    expect(rest).toEqual([]);
    expect(fall).toMatchObject({
      rule: 7,
      tone: 'ok',
      target: 'cancelledPolicies',
      params: {
        kind: 'cancelRate',
        rate: { numerator: 4, denominator: 74 },
        cancelled: 4,
        issued: 74,
        previous: periodOf('month', d(1, 9)),
        wholePrevious: true,
        previousRate: { numerator: 6, denominator: 70 },
      },
    });
  });

  // Điều kiện biên (a): the change as the sentence writes it, to one decimal.
  it.each([
    { cancelledNow: 15, cancelledBefore: 580, change: 0.95, expected: [1] },
    { cancelledNow: 14, cancelledBefore: 541, change: 0.94, expected: [] },
    { cancelledNow: 14, cancelledBefore: 553, change: -0.98, expected: [7] },
    { cancelledNow: 14, cancelledBefore: 552, change: -0.82, expected: [] },
    // At the boundary of a fall: 1 hủy ÷ 16 phát hành against 45 ÷ 625, then 2 ÷ 16 against 84 ÷ 625.
    { cancelledNow: 1, cancelledBefore: 45, change: -0.95, expected: [7] },
    { cancelledNow: 2, cancelledBefore: 84, change: -0.94, expected: [] },
  ])('a change of $change points: $expected', ({ cancelledNow, cancelledBefore, expected }) => {
    const policies = [
      ...issued('re-an', d(2, 10), 625 - cancelledBefore),
      ...issued('re-an', d(2, 10), cancelledBefore, 10, d(3, 10)),
      ...issued('re-an', d(2, 11), 16 - cancelledNow),
      ...issued('re-an', d(2, 11), cancelledNow, 10, d(3, 11)),
    ];
    expect(rules(run({ policies, transitions: [START], teams: [] }))).toEqual(expected);
  });

  it('says nothing when the window before starts before the first record (review #1720)', () => {
    // First record 02/10/2026, Tháng 11 viewed 10/11 against 01/10 – 10/10: rising (+50 pts) and falling (-50 pts).
    const risingFromOct2 = [
      ...issued('re-an', d(2, 10), 1),
      ...issued('re-an', d(3, 11), 1),
      ...issued('re-an', d(4, 11), 1, 10, d(5, 11)),
    ];
    const fallingFromOct2 = [
      ...issued('re-an', d(2, 10), 1),
      ...issued('re-an', d(3, 10), 1, 10, d(5, 10)),
      ...issued('re-an', d(3, 11), 1),
    ];
    expect(run({ policies: risingFromOct2, teams: [] })).toEqual([]);
    expect(run({ policies: fallingFromOct2, teams: [] })).toEqual([]);
    // Boundary: first record on 01/10, the start of 01/10 – 10/10, compares as before.
    const onStart: StageTransition = {
      id: 'tr-oct1',
      customerId: 'kh-0',
      from: null,
      to: 'N4',
      date: d(1, 10),
      appointmentId: null,
    };
    expect(rules(run({ policies: risingFromOct2, transitions: [onStart], teams: [] }))).toEqual([
      1,
    ]);
    expect(rules(run({ policies: fallingFromOct2, transitions: [onStart], teams: [] }))).toEqual([
      7,
    ]);
  });

  it('a period over: says nothing when the first record is after the first day of the period before', () => {
    // Tháng 10 viewed in November against whole Tháng 09; first record 02/09 > 01/09.
    const risingPast = [
      ...issued('re-an', d(2, 9), 10),
      ...issued('re-an', d(2, 10), 9),
      ...issued('re-an', d(3, 10), 1, 10, d(5, 10)),
    ];
    const fallingPast = [
      ...issued('re-an', d(2, 9), 8),
      ...issued('re-an', d(3, 9), 2, 10, d(5, 9)),
      ...issued('re-an', d(2, 10), 10),
    ];
    expect(run({ policies: risingPast, teams: [] }, OCT)).toEqual([]);
    expect(run({ policies: fallingPast, teams: [] }, OCT)).toEqual([]);
    // Boundary: first record on 01/09, the first day of Tháng 09, compares as before.
    const onSep1 = [booked('re-binh', d(1, 9))];
    expect(rules(run({ policies: risingPast, appointments: onSep1, teams: [] }, OCT))).toEqual([1]);
    expect(rules(run({ policies: fallingPast, appointments: onSep1, teams: [] }, OCT))).toEqual([
      7,
    ]);
  });
});

describe('highlights: luật 2, buổi hẹn đã qua chưa ghi kết quả', () => {
  const appointments = [
    booked('re-an', d(2, 11)),
    booked('re-binh', d(3, 11)),
    booked('re-binh', d(4, 11)),
    booked('re-chi', d(5, 11)),
    booked('re-chi', d(6, 11)),
    booked('re-chi', d(9, 11)),
    // Not of the period, and not past yet.
    booked('re-an', d(30, 10)),
    booked('re-an', d(29, 11)),
  ];
  const item = (by: string | null, count: number, top: Record<string, number>) => ({
    rule: 2,
    tone: 'warn',
    target: 'unrecordedAppointments',
    params: {
      kind: 'unrecorded',
      count,
      by,
      top: Object.entries(top).map(([id, n]) => ({ id, count: n })),
    },
  });

  it('counts those of the period on screen, with the teams that have most', () => {
    expect(run({ appointments })).toEqual([item('team', 6, { 'team-a': 3, 'team-b': 3 })]);
  });

  it('a team: its RM that have most; an RM: no one to name', () => {
    expect(run({ appointments }, NOV, TEAM_A)).toEqual([
      item('rm', 3, { 're-binh': 2, 're-an': 1 }),
    ]);
    expect(run({ appointments }, NOV, AN)).toEqual([item(null, 1, {})]);
  });

  it('names three at most, and stays for a period over', () => {
    const teams = ['team-a', 'team-b', 'team-c', 'team-d'].map((id) => ({ id }));
    const people = [
      ...PEOPLE,
      { id: 're-c', name: 'C', role: 'RM', teamId: 'team-c' } as const,
      { id: 're-d', name: 'D', role: 'RM', teamId: 'team-d' } as const,
    ];
    const all = [
      ...appointments,
      ...[2, 3, 4, 5].map((day) => booked('re-c', d(day, 11))),
      booked('re-d', d(2, 11)),
    ];
    // By then the appointment of 29/11 is past too: Team A has four, level with Team C.
    expect(run({ appointments: all, teams, people }, NOV, ALL, d(5, 12))).toEqual([
      item('team', 12, { 'team-a': 4, 'team-c': 4, 'team-b': 3 }),
    ]);
  });

  it('says nothing when every past appointment has its outcome', () => {
    expect(run({ appointments: appointments.slice(6) })).toEqual([]);
  });
});

describe('highlights: luật 3 và 5, Forecast tuần', () => {
  const appointments = [
    booked('re-an', d(11, 11), null, 1),
    booked('re-chi', d(14, 11), null, 2),
    booked('re-an', d(12, 11), 300, 3),
    booked('re-an', d(13, 11), 255, 1),
    // After Saturday: not of Forecast tuần.
    booked('re-an', d(16, 11), null, 2),
  ];
  const missing = (count: number, nextWeek = false) => ({
    rule: 3,
    tone: 'warn',
    target: 'forecastMissing',
    params: { kind: 'missingCaseSize', count, nextWeek },
  });
  const week = (expected: number, count: number, range: Period, nextWeek = false) => ({
    rule: 5,
    tone: 'info',
    target: 'forecastWeek',
    params: { kind: 'weekForecast', expected: expected * M, count, week: range, nextWeek },
  });

  it('a period in progress: the lịch thiếu case size and the Forecast of this week', () => {
    const range = customPeriod(TODAY, d(14, 11));
    expect(run({ appointments })).toEqual([missing(2), week(555, 2, range)]);
    expect(run({ appointments }, periodOf('day', TODAY), AN)).toEqual([
      missing(1),
      week(555, 2, range),
    ]);
  });

  it('on a Sunday both read the week after', () => {
    const next = [...appointments, booked('re-an', d(17, 11), 100, 3)];
    const list = run({ appointments: next }, NOV, ALL, d(15, 11));
    expect(rules(list)).toEqual([2, 3, 5]);
    expect(list?.slice(1)).toEqual([
      missing(1, true),
      week(100, 1, customPeriod(d(16, 11), d(21, 11)), true),
    ]);
  });

  it('neither when no lịch lacks a case size and nothing is expected, nor for a period over', () => {
    expect(run({ appointments: appointments.slice(4) })).toEqual([]);
    expect(run({ appointments }, OCT)).toEqual([]);
  });
});

describe('highlights: luật 4, về đích so với mục tiêu tháng', () => {
  const targets = [target('team-a', 1_800), target('team-b', 1_200)];
  const done = (millions: number) => issued('re-an', d(3, 11), 1, millions);
  const ahead = [booked('re-an', d(20, 11), 1_320, 1)];
  const progress = (achieved: number, goal: number, percent: number, landing: number) => ({
    rule: 4,
    tone: 'accent',
    target: 'forecastMonth',
    params: {
      kind: 'targetProgress',
      achieved: achieved * M,
      target: goal * M,
      percent,
      landing: landing * M,
      gap: (landing - goal) * M,
    },
  });
  const reached = (achieved: number, over: boolean) => ({
    rule: 4,
    tone: 'ok',
    target: 'forecastMonth',
    params: {
      kind: 'targetReached',
      achieved: achieved * M,
      target: 1_800 * M,
      over,
      landing: achieved * M,
    },
  });
  const only4 = (data: Partial<HighlightsData>, period: Period = NOV, scope: Scope = ALL) =>
    run({ teams: [], ...data }, period, scope)?.filter((one) => one.rule === 4);
  const withTeams = { teams: TEAMS, targets };

  it('a month in progress, below its target: đã đạt, về đích and what is short or over', () => {
    expect(only4({ ...withTeams, policies: done(1_380), appointments: ahead })).toEqual([
      progress(1_380, 3_000, 46, 2_700),
    ]);
    expect(only4({ ...withTeams, policies: done(900), appointments: ahead }, NOV, TEAM_A)).toEqual([
      progress(900, 1_800, 50, 2_220),
    ]);
  });

  it('needs the target of every team, a month, and is never for an RM', () => {
    const data = { ...withTeams, policies: done(1_380) };
    expect(only4({ ...data, targets: targets.slice(1) })).toEqual([]);
    expect(only4(data, NOV, AN)).toEqual([]);
    expect(only4(data, periodOf('week', TODAY))).toEqual([]);
    expect(only4(data, customPeriod(NOV.start, NOV.end))).toEqual([]);
  });

  // Điều kiện biên (b), (c).
  it('writes 0% for a Doanh số of 0 or below, with the number itself', () => {
    const policies = issued('re-an', d(20, 10), 1, 50, d(9, 11));
    expect(only4({ ...withTeams, policies }, NOV, TEAM_A)).toEqual([progress(-50, 1_800, 0, -50)]);
  });

  it('at the target: đã đạt; past it: đã vượt', () => {
    expect(only4({ ...withTeams, policies: done(1_800) }, NOV, TEAM_A)).toEqual([
      reached(1_800, false),
    ]);
    expect(only4({ ...withTeams, policies: done(1_801) }, NOV, TEAM_A)).toEqual([
      reached(1_801, true),
    ]);
  });

  it('a month over: the result against the target of that month', () => {
    const result = (achieved: number, percent: number, tone: string) => ({
      rule: 4,
      tone,
      target: 'monthBulletin',
      params: {
        kind: 'targetResult',
        achieved: achieved * M,
        target: 1_000 * M,
        percent,
        gap: (achieved - 1_000) * M,
      },
    });
    const october = (millions: number) => ({
      teams: TEAMS,
      targets: [...targets, target('team-a', 1_000, '2026-10')],
      policies: issued('re-an', d(3, 10), 1, millions),
      appointments: ahead,
    });
    expect(only4(october(1_090), OCT, TEAM_A)).toEqual([result(1_090, 109, 'ok')]);
    expect(only4(october(1_000), OCT, TEAM_A)).toEqual([result(1_000, 100, 'ok')]);
    expect(only4(october(700), OCT, TEAM_A)).toEqual([result(700, 70, 'accent')]);
    // Team B has no target of October: the whole has none.
    expect(only4(october(1_090), OCT)).toEqual([]);
  });
});

describe('highlights: luật 6, team dẫn đầu và thứ hạng của team', () => {
  const policies = [
    ...issued('re-an', d(3, 11), 2, 310),
    ...issued('re-chi', d(4, 11), 1, 450),
    ...issued('re-dung', d(5, 11), 1, 310, d(8, 11)),
  ];
  const lead = (teamIds: string[], revenue: number, share: number, closeRate: Rate | null) => ({
    rule: 6,
    tone: 'accent',
    target: 'teamReport',
    params: { kind: 'teamLead', teamIds, revenue: revenue * M, share, closeRate },
  });

  it('the whole: the team in front, its share and its Tỷ lệ chốt', () => {
    expect(run({ policies })).toContainEqual(lead(['team-a'], 620, (620 * 100) / 1_070, null));
  });

  it('teams level in front are both named', () => {
    const level = [...policies, ...issued('re-chi', d(6, 11), 1, 170)];
    expect(run({ policies: level })).toContainEqual(lead(['team-a', 'team-b'], 620, 50, null));
  });

  it('Tỷ lệ chốt: that of the one team in front, none when teams are level', () => {
    // Three cuộc gặp chuyển RF of Team A, which issued two policies; Team B has its own too.
    const met = [
      rf('re-an', d(2, 11)),
      rf('re-an', d(3, 11)),
      rf('re-binh', d(4, 11)),
      rf('re-chi', d(5, 11)),
    ];
    const withRf = {
      appointments: met.map((one) => one.appointment),
      transitions: met.map((one) => one.transition),
    };
    expect(run({ policies, ...withRf })).toContainEqual(
      lead(['team-a'], 620, (620 * 100) / 1_070, { numerator: 2, denominator: 3 }),
    );
    const level = [...policies, ...issued('re-chi', d(6, 11), 1, 170)];
    expect(run({ policies: level, ...withRf })).toContainEqual(
      lead(['team-a', 'team-b'], 620, 50, null),
    );
  });

  it('a team: its rank among the teams', () => {
    const rank = (teamId: string, place: number, revenue: number) => ({
      rule: 6,
      tone: 'accent',
      target: 'teamReport',
      params: {
        kind: 'teamRank',
        teamId,
        rank: place,
        teams: 2,
        revenue: revenue * M,
        share: (revenue * 100) / 1_070,
      },
    });
    expect(run({ policies }, NOV, TEAM_A)).toContainEqual(rank('team-a', 1, 620));
    expect(run({ policies }, NOV, { kind: 'team', teamId: 'team-b' })).toContainEqual(
      rank('team-b', 2, 450),
    );
  });

  it('none for an RM, with one team, with no Doanh số, or for a team that is gone', () => {
    expect(rules(run({ policies }, NOV, AN))).not.toContain(6);
    expect(rules(run({ policies, teams: TEAMS.slice(0, 1) }))).not.toContain(6);
    expect(rules(run({ policies, teams: TEAMS.slice(0, 1) }, NOV, TEAM_A))).not.toContain(6);
    expect(rules(run({}))).not.toContain(6);
    expect(rules(run({}, NOV, TEAM_A))).not.toContain(6);
    expect(rules(run({ policies }, NOV, { kind: 'team', teamId: 'team-x' }))).not.toContain(6);
    // A Doanh số below 0 leads nothing, and has no share.
    const lost = issued('re-an', d(20, 10), 1, 50, d(9, 11));
    expect(rules(run({ policies: lost }))).not.toContain(6);
    expect(run({ policies: lost }, NOV, TEAM_A)).toContainEqual(
      expect.objectContaining({
        params: {
          kind: 'teamRank',
          teamId: 'team-a',
          rank: 2,
          teams: 2,
          revenue: -50 * M,
          share: null,
        },
      }),
    );
  });
});

describe('highlights: thứ tự ưu tiên và các loại kỳ', () => {
  // Every rule but 7 matches in Tháng 11, and every rule but 1 once Tỷ lệ hủy falls.
  const data = (cancelledBefore: number, cancelledNow: number): Partial<HighlightsData> => ({
    policies: [
      ...issued('re-an', d(2, 10), 10 - cancelledBefore),
      ...issued('re-an', d(2, 10), cancelledBefore, 10, d(3, 10)),
      ...issued('re-an', d(2, 11), 10 - cancelledNow),
      ...issued('re-an', d(2, 11), cancelledNow, 10, d(3, 11)),
    ],
    appointments: [
      booked('re-an', d(2, 11)),
      booked('re-an', d(11, 11), null, 1),
      booked('re-an', d(12, 11), 300, 2),
    ],
    transitions: [START],
    targets: [target('team-a', 1_800), target('team-b', 1_200), target('team-a', 900, '2026-10')],
  });

  it('keeps the first four in the order of the table', () => {
    expect(rules(run(data(0, 2)))).toEqual([1, 2, 3, 4]);
    expect(rules(run(data(2, 0)))).toEqual([2, 3, 4, 5]);
    expect(rules(run(data(2, 0), NOV, AN))).toEqual([2, 3, 5, 7]);
  });

  it('none matches: an empty list; a period not started: no list at all', () => {
    expect(run({})).toEqual([]);
    expect(run(data(0, 2), periodOf('month', d(1, 12)))).toBeNull();
  });

  it('a period over: luật 1, 2, 6, 7 and, for a month, luật 4 as a result', () => {
    const today = d(5, 12);
    expect(rules(run(data(0, 2), NOV, ALL, today))).toEqual([1, 2, 4, 6]);
    expect(rules(run(data(2, 0), NOV, ALL, today))).toEqual([2, 4, 6, 7]);
    expect(rules(run(data(0, 2), OCT, TEAM_A, today))).toEqual([4, 6]);
    const year = periodOf('year', TODAY);
    expect(rules(run(data(0, 2), year, ALL, calendarDate(2027, 1, 5)))).toEqual([2, 6]);
  });

  it('Tùy chọn: no rule against a period before, the others as they are', () => {
    expect(rules(run(data(0, 2), customPeriod(d(1, 11), d(30, 11))))).toEqual([2, 3, 5, 6]);
  });
});

describe('teamStanding: luật 6 without its words', () => {
  const standing = (policies: Policy[], scope: Scope, teams = TEAMS) =>
    teamStanding(teams, scope, periodMetricsByScope({ ...EMPTY, policies }, NOV));
  const policies = [...issued('re-an', d(3, 11), 2, 310), ...issued('re-chi', d(4, 11), 1, 450)];

  it('the whole: the teams in front and their Doanh số; a team: its rank', () => {
    expect(standing(policies, ALL)).toEqual({
      kind: 'lead',
      teamIds: ['team-a'],
      revenue: 620 * M,
    });
    const level = [...policies, ...issued('re-dung', d(5, 11), 1, 170)];
    expect(standing(level, ALL)).toEqual({
      kind: 'lead',
      teamIds: ['team-a', 'team-b'],
      revenue: 620 * M,
    });
    expect(standing(policies, { kind: 'team', teamId: 'team-b' })).toEqual({
      kind: 'rank',
      teamId: 'team-b',
      rank: 2,
      teams: 2,
      revenue: 450 * M,
    });
  });

  it('none for an RM, with one team, with no Doanh số above 0, or for a team that is gone', () => {
    expect(standing(policies, AN)).toBeNull();
    expect(standing(policies, ALL, TEAMS.slice(0, 1))).toBeNull();
    expect(standing([], ALL)).toBeNull();
    expect(standing([], TEAM_A)).toBeNull();
    expect(standing(issued('re-an', d(20, 10), 1, 50, d(9, 11)), ALL)).toBeNull();
    expect(standing(policies, { kind: 'team', teamId: 'team-x' })).toBeNull();
  });
});
