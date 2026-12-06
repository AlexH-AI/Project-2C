import {
  calendarDate,
  customPeriod,
  formatPeriodValue,
  periodOf,
  type CalendarDate,
  type Period,
  type Policy,
  type Scope,
  type TeamTarget,
} from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENTS,
  APPOINTMENTS_B,
  CUSTOMERS,
  CUSTOMERS_B,
  PEOPLE,
  POLICIES,
  POLICY_ROWS_B,
  STAGE_TRANSITIONS,
  STAGE_TRANSITIONS_B,
  TEAMS,
} from '../../../../../packages/domain/src/golden/metrics.fixture';
import { ledgerRows, type LedgerData } from './ledger-view';
import { trendColumns, trendRows, type TrendRow } from './trend-view';

const d = calendarDate;
const M = 1_000_000;
const ALL: Scope = { kind: 'all' };
const TEAM_A: Scope = { kind: 'team', teamId: 'team-a' };
const AN: Scope = { kind: 'rm', rmId: 're-an' };
/** Hôm nay of the mockup, a Tuesday. */
const TODAY = d(2026, 11, 10);

let made = 0;
/** A policy of An issued on a day, `fyp` millions. */
const policy = (issued: CalendarDate, fyp = 10): Policy => ({
  id: `hd-${++made}`,
  customerId: 'kh-1',
  rmId: 're-an',
  submittedDate: issued,
  submittedFyp: fyp * M,
  issuedDate: issued,
  issuedFyp: null,
  cancelledDate: null,
});
/** Records from `first` on, as the mockup has them from 01/2025. */
const scene = (...days: CalendarDate[]): LedgerData => ({
  people: PEOPLE,
  teams: TEAMS,
  customers: [],
  policies: days.map((day) => policy(day)),
  appointments: [],
  transitions: [],
  teamTargets: [],
});
/** From 01/2025, with a policy after today in the month in progress. */
const FROM_2025 = scene(d(2025, 1, 6), d(2026, 11, 3), d(2026, 11, 20));

const names = (rows: readonly TrendRow[] | null) =>
  rows?.map((row) => formatPeriodValue(row.period));
const flags = (rows: readonly TrendRow[] | null) =>
  rows?.map((row) => [row.current, row.untilToday]);

describe('trendRows: the periods', () => {
  it('a month in progress: six months to it, the last counted to today', () => {
    const rows = trendRows(FROM_2025, periodOf('month', TODAY), ALL, TODAY);
    expect(names(rows)).toEqual(['06/2026', '07/2026', '08/2026', '09/2026', '10/2026', '11/2026']);
    expect(flags(rows)).toEqual([
      [false, false],
      [false, false],
      [false, false],
      [false, false],
      [false, false],
      [true, true],
    ]);
    // Up to today: the policy of 20/11 is not counted yet.
    expect(rows!.at(-1)!.metrics!.issuedFyp).toBe(10 * M);
  });

  it('a period whose last day is today is counted to today; the row named as the period', () => {
    const sunday = d(2026, 11, 15);
    const last = trendRows(FROM_2025, periodOf('week', sunday), ALL, sunday)!.at(-1)!;
    expect([last.current, last.untilToday, last.name, last.key]).toEqual([
      true,
      true,
      'Tuần 09/11 – 15/11/2026',
      '09/11/2026',
    ]);
  });

  it('a week: six weeks; a year: the years with records (from 01/2025: two)', () => {
    const weeks = trendRows(FROM_2025, periodOf('week', TODAY), TEAM_A, TODAY);
    expect(weeks?.map((row) => row.period.start)).toEqual(
      [5, 12, 19, 26].map((day) => d(2026, 10, day)).concat([d(2026, 11, 2), d(2026, 11, 9)]),
    );
    expect(names(trendRows(FROM_2025, periodOf('year', TODAY), AN, TODAY))).toEqual([
      '2025',
      '2026',
    ]);
  });

  it('none for a day or a custom range', () => {
    expect(trendRows(FROM_2025, periodOf('day', TODAY), ALL, TODAY)).toBeNull();
    const custom = customPeriod(d(2026, 10, 1), d(2026, 11, 10));
    expect(trendRows(FROM_2025, custom, ALL, TODAY)).toBeNull();
  });

  it('drops a period that ends before the first record, of any kind: one that overlaps it stays', () => {
    // An appointment, or a change of stage, on Wednesday 08/01/2025 is the first record; the week
    // of 30/12 ends before it. A policy on Sunday 12/01, the last day of a week, keeps that week.
    const day = d(2025, 1, 8);
    const appointment = {
      id: 'lh-1',
      customerId: 'kh-1',
      rmId: 're-binh',
      coordinatorIds: [],
      date: day,
      status: 'SCHEDULED',
      stageAfter: null,
      expectedCaseSize: null,
      nextStep: null,
      note: '',
    } as const;
    const transition = { id: 'tr-1', customerId: 'kh-1', from: null, to: 'N4', date: day } as const;
    const firsts: Partial<LedgerData>[] = [
      { appointments: [appointment] },
      { transitions: [{ ...transition, appointmentId: null }] },
      { policies: [policy(d(2025, 1, 12)), policy(d(2025, 2, 4))] },
    ];
    for (const first of firsts) {
      const data = { ...scene(d(2025, 2, 4)), ...first };
      const rows = trendRows(data, periodOf('week', d(2025, 2, 3)), ALL, d(2025, 2, 4));
      expect(rows?.map((row) => row.period.start)).toEqual(
        [6, 13, 20, 27].map((date) => d(2025, 1, date)).concat([d(2025, 2, 3)]),
      );
    }
  });

  it('stops at 1900 (`canShift`); keeps the period viewed alone, records or none', () => {
    expect(
      names(trendRows(scene(d(1900, 1, 1)), periodOf('year', d(1902, 1, 1)), ALL, TODAY)),
    ).toEqual(['1900', '1901', '1902']);
    const november = periodOf('month', TODAY);
    expect(names(trendRows(scene(d(2026, 11, 2)), november, ALL, TODAY))).toEqual(['11/2026']);
    expect(names(trendRows(scene(), november, ALL, TODAY))).toEqual(['11/2026']);
  });

  it('a month not started: it comes last with no results, the month in progress before it', () => {
    const rows = trendRows(FROM_2025, periodOf('month', d(2026, 12, 1)), ALL, TODAY)!;
    expect(names(rows)).toEqual(['07/2026', '08/2026', '09/2026', '10/2026', '11/2026', '12/2026']);
    expect(flags(rows.slice(-2))).toEqual([
      [false, true],
      [true, false],
    ]);
    expect(rows.at(-1)!.metrics).toBeNull();
  });
});

const LIVE_B = POLICY_ROWS_B.filter((row) => !row.deleted).map((row) => row.policy);
/** KPI tháng 01/2027: Team A 2 tỷ, Team B 1 tỷ; 02/2027: Team A only. */
const TARGETS: TeamTarget[] = [
  { teamId: 'team-a', month: '2027-01', amount: 2_000 * M },
  { teamId: 'team-b', month: '2027-01', amount: 1_000 * M },
  { teamId: 'team-a', month: '2027-02', amount: 9_000 * M },
];
const GOLDEN: LedgerData = {
  people: PEOPLE,
  teams: TEAMS,
  customers: CUSTOMERS,
  policies: POLICIES,
  appointments: APPOINTMENTS,
  transitions: STAGE_TRANSITIONS,
  teamTargets: TARGETS,
};
const GOLDEN_B: LedgerData = {
  ...GOLDEN,
  customers: CUSTOMERS_B,
  policies: LIVE_B,
  appointments: APPOINTMENTS_B,
  transitions: STAGE_TRANSITIONS_B,
};
/** Golden B: the week of 24/01/2028, viewed when January 2028 is over. */
const WEEK_4_2028 = periodOf('week', d(2028, 1, 24));
const MARCH_2028 = d(2028, 3, 15);

describe('trendRows: the numbers of each period (golden B)', () => {
  it('a period over has the numbers of Kết quả of that period, however late it is viewed', () => {
    for (const scope of [ALL, TEAM_A, AN]) {
      const rows = trendRows(GOLDEN_B, WEEK_4_2028, scope, MARCH_2028)!;
      // Golden B starts on 03/01/2028, for every scope.
      expect(rows.map((row) => row.period.start)).toEqual(
        [3, 10, 17, 24].map((day) => d(2028, 1, day)),
      );
      for (const row of rows) {
        const { total } = ledgerRows(GOLDEN_B, row.period, scope, MARCH_2028);
        expect(row.metrics).toEqual(total.metrics);
      }
      const later = trendRows(GOLDEN_B, WEEK_4_2028, scope, d(2029, 6, 1))!;
      expect(later.map((row) => row.metrics)).toEqual(rows.map((row) => row.metrics));
    }
  });

  it('a cancelled policy counts in the week of its cancel day (G26, G27, G28)', () => {
    const rows = trendRows(GOLDEN_B, WEEK_4_2028, ALL, MARCH_2028)!;
    const weeks = rows
      .slice(0, 3)
      .map(({ period, metrics }) => [
        period.start,
        metrics!.issuedCount,
        metrics!.cancelledCount,
        metrics!.revenue,
      ]);
    expect(weeks).toEqual([
      [d(2028, 1, 3), 2, 0, 480 * M],
      [d(2028, 1, 10), 4, 2, 1_000 * M],
      [d(2028, 1, 17), 1, 2, -530 * M],
    ]);
  });
});

describe('trendRows and trendColumns: KPI tháng · đạt', () => {
  const FEB_2027 = periodOf('month', d(2027, 2, 1));
  const MARCH_2027 = d(2027, 3, 15);
  const targets = (period: Period, scope: Scope) =>
    trendRows(GOLDEN, period, scope, MARCH_2027)!.map((row) => row.target);
  const labels = (period: Period, scope: Scope) =>
    trendColumns(period, scope)
      .map((column) => column.label)
      .join(' | ');

  it('the columns of the six rows; KPI tháng · đạt in a Month, outside the RM scope', () => {
    const six = 'HĐ phát hành | HĐ hủy | Tổng số HĐ | Doanh số | Tỷ lệ hủy | Tỷ lệ chốt';
    expect(labels(FEB_2027, ALL)).toBe(`${six} | KPI tháng · đạt`);
    expect(labels(FEB_2027, TEAM_A)).toBe(`${six} | KPI tháng · đạt`);
    expect(labels(FEB_2027, AN)).toBe(six);
    expect(labels(periodOf('week', MARCH_2027), ALL)).toBe(six);
    expect(labels(periodOf('year', MARCH_2027), TEAM_A)).toBe(six);
  });

  it('each month its own KPI; none for a month without one, nor for Toàn bộ missing a team', () => {
    // Golden A starts in 12/2026: three months to 02/2027.
    expect(targets(FEB_2027, ALL)).toEqual([null, 3_000 * M, null]);
    expect(targets(FEB_2027, TEAM_A)).toEqual([null, 2_000 * M, 9_000 * M]);
    expect(targets(FEB_2027, AN)).toEqual([null, null, null]);
    // A week or a year starting in 01/2027 is not that month: no KPI.
    for (const period of [periodOf('week', d(2027, 1, 15)), periodOf('year', MARCH_2027)]) {
      expect(targets(period, ALL).every((target) => target === null)).toBe(true);
    }
    // Doanh số of January 2027 against its KPI, as the column of Sổ số writes it.
    const january = trendRows(GOLDEN, FEB_2027, ALL, MARCH_2027)!.at(-2)!;
    expect(trendColumns(FEB_2027, ALL).at(-1)!.text(january)).toBe('3 tỷ · 76.7%');
  });
});
