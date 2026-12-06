import {
  canShift,
  compareDates,
  formatDate,
  isInPeriod,
  scopeTarget,
  shift,
  type CalendarDate,
  type MetricsData,
  type Period,
  type Scope,
} from '@p2c/domain';
import { periodLongName } from '../overview/overview-view';
import { ledgerColumns, type LedgerColumn, type LedgerData, type LedgerRow } from './ledger-view';
import { markFigures } from './reports-view';

/** Xu hướng sets the period viewed beside the five before it (ý 35). */
const TREND_PERIODS = 6;

/** The columns of the six rows (mockup `PAGE_KEYS`); FYP phát hành and FYP hủy stay in Sổ số. */
const TREND_KEYS: ReadonlySet<LedgerColumn['key']> = new Set([
  'issuedCount',
  'cancelledCount',
  'netCount',
  'revenue',
  'cancelRate',
  'closeRate',
  'target',
]);

/** A period of Xu hướng, counted as a row of Sổ số is; its name is the period's (`periodLongName`). */
export interface TrendRow extends LedgerRow {
  readonly period: Period;
  /** The period viewed, which comes last. */
  readonly current: boolean;
  /** Today is in the period, so it is counted up to today ("tới hôm nay"). */
  readonly untilToday: boolean;
}

/**
 * The first day with a record of any scope: an appointment, a policy, a change of stage. A policy
 * is issued, then cancelled, never before it is submitted (`ISSUED_BEFORE_SUBMITTED`).
 */
export function firstRecord(data: MetricsData): CalendarDate | null {
  let first: CalendarDate | null = null;
  const days = [
    ...data.appointments.map((appointment) => appointment.date),
    ...data.policies.map((policy) => policy.submittedDate),
    ...data.transitions.map((transition) => transition.date),
  ];
  for (const day of days) if (!first || compareDates(day, first) < 0) first = day;
  return first;
}

/**
 * Xu hướng of `period` and `scope` viewed on `today` (spec Phase 6 §7.1, E1b; mockup bao-cao.html
 * `#trend`): the period and up to five before it of its kind, earliest first. Each is counted as
 * Sổ số counts it (golden B: a policy cancelled counts in the period of its cancel day), so the
 * numbers of a period over never change; one in progress up to today. KPI tháng of each month, in
 * a Month outside the RM scope. A period before is left out when it ends before the first record,
 * or is not in 1900–2100 (`canShift`); the period viewed always stays. None for a day or a custom
 * range, which have no trend (G3 đợt e điểm 5).
 */
export function trendRows(
  data: LedgerData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): TrendRow[] | null {
  if (period.kind === 'day' || period.kind === 'custom') return null;
  const first = firstRecord(data);
  const periods = [period];
  for (let at = period; periods.length < TREND_PERIODS && canShift(at, -1);) {
    at = shift(at, -1);
    if (!first || compareDates(at.end, first) < 0) break;
    periods.unshift(at);
  }
  const figures = markFigures(data, periods, scope, today);
  const targets = { teams: data.teams, targets: data.teamTargets };
  const kpi = period.kind === 'month' && scope.kind !== 'rm';
  return periods.map((at, index) => ({
    key: formatDate(at.start),
    name: periodLongName(at),
    team: null,
    ...figures[index]!,
    target: kpi ? scopeTarget(targets, scope, at.start) : null,
    period: at,
    current: index === periods.length - 1,
    untilToday: isInPeriod(today, at),
  }));
}

/** The columns of the six rows: those of Kết quả on page 1, with KPI tháng · đạt as Sổ số has it. */
export const trendColumns = (period: Period, scope: Scope): readonly LedgerColumn[] =>
  ledgerColumns('results', period, scope).filter((column) => TREND_KEYS.has(column.key));
