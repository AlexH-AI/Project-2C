import {
  chartMarks,
  compareDates,
  formatDate,
  formatDayMonth,
  formatDayOfMonth,
  formatPeriodValue,
  isInPeriod,
  periodOf,
  snapshotDate,
  stageSnapshotSeries,
  weekdayOf,
  type CalendarDate,
  type Customer,
  type Period,
  type Person,
  type Scope,
  type StageTransition,
} from '@p2c/domain';
import { t } from '../../i18n';
import { monthMark } from './overview-view';

/** The four open stages Tổng quan shows, top of the stack first (spec Phase 4 §2.7). */
export const CHART_STAGES = ['N4', 'N3', 'N2', 'N1'] as const;
export type ChartStage = (typeof CHART_STAGES)[number];
export type StageValues = Readonly<Record<ChartStage, number>>;

export interface StageData {
  readonly customers: readonly Customer[];
  readonly transitions: readonly StageTransition[];
  readonly people: readonly Person[];
}

/** One column of the chart: the snapshot at the end of its mark (§2.8). */
export interface StageColumn {
  /** Under the column: `05`, `T2 12`, `T1`… */
  readonly label: string;
  /** Tooltip heading: the day the snapshot is taken. */
  readonly title: string;
  /** Null for a mark after today, left empty. */
  readonly values: StageValues | null;
  /** The mark holds today. */
  readonly today: boolean;
}

export interface StageChart {
  readonly columns: readonly StageColumn[];
}

/** Khách hàng theo nhóm of Tổng quan (mockup tong-quan.html `#blocks`; overview.html 1a, 1c, 1e). */
export interface StageBlockView {
  /** The four tiles, the snapshot of the whole period; null before the period starts ("—"). */
  readonly tiles: StageValues | null;
  /** "ảnh chụp cuối ngày …" beside the heading; "kỳ chưa bắt đầu" before the period starts. */
  readonly note: string;
  readonly chart: StageChart;
}

/**
 * Each mark's result from one call of `batch` over the marks that have a value (a snapshot day, a
 * counted window), in mark order; a mark without one, after today, gets null. Tổng quan and Theo
 * mốc count every mark in one pass this way, wherever the marks without a value fall.
 */
export function eachMark<T, R>(
  values: readonly (T | null)[],
  batch: (present: readonly T[]) => readonly R[],
): (R | null)[] {
  const results = batch(values.filter((value): value is T => value !== null));
  let next = 0;
  return values.map((value) => (value === null ? null : results[next++]!));
}

const fourOf = (counts: StageValues): StageValues => ({
  N4: counts.N4,
  N3: counts.N3,
  N2: counts.N2,
  N1: counts.N1,
});

function markLabel(mark: Period, period: Period): string {
  switch (period.kind) {
    case 'day':
      return formatDayMonth(mark.start);
    case 'week':
      return t('overview.stages.weekMark', {
        weekday: t(`weekday.${weekdayOf(mark.start)}`),
        date: formatDayOfMonth(mark.start),
      });
    case 'month':
      return formatDayOfMonth(mark.start);
    case 'year':
      return monthMark(mark.start);
    case 'custom':
      // A day mark is always a whole day; a month mark cut to the range (even to one day) is custom.
      return mark.kind === 'day'
        ? formatDayMonth(mark.start)
        : formatPeriodValue(periodOf('month', mark.start));
  }
}

/**
 * Customers by stage for `period` viewed on `today` (spec Phase 4 §2, §4.3): the four tiles and the
 * stacked chart of how they moved, for everyone, the team or the RM picked.
 */
export function stageBlock(
  data: StageData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): StageBlockView {
  const series = stageSnapshotSeries(data.customers, data.transitions, data.people);
  const marks = chartMarks(period).map((mark) => ({ mark, date: snapshotDate(mark, today) }));
  const days = marks.map(({ date }) => date);
  // Every column in one pass over the transitions.
  const snapshots = eachMark(days, (present) => series(present, scope));
  const date = snapshotDate(period, today);
  return {
    tiles: date && fourOf(series([date], scope)[0]!),
    note: date
      ? t(
          compareDates(date, today) === 0 ? 'overview.stages.takenToday' : 'overview.stages.taken',
          {
            date: formatDate(date),
          },
        )
      : t('overview.stages.notStartedNote'),
    chart: {
      columns: marks.map(({ mark, date: day }, index) => {
        const snapshot = snapshots[index];
        return {
          label: markLabel(mark, period),
          title: t('overview.stages.endOfDay', { date: formatDate(day ?? mark.end) }),
          values: snapshot ? fourOf(snapshot) : null,
          today: isInPeriod(today, mark),
        };
      }),
    },
  };
}
