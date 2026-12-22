import {
  addDays,
  addMoney,
  compareDates,
  comparisonWindows,
  daysBetween,
  forecast,
  forecastMonth,
  forecastWeek,
  formatDayMonth,
  formatPeriodValue,
  isInPeriod,
  periodMetricsByMark,
  periodOf,
  previousWithData,
  shift,
  type CalendarDate,
  type ForecastAppointment,
  type ForecastData,
  type MetricsData,
  type Money,
  type Period,
  type Scope,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { formatAmountCompact } from '../money-view';
import { dayText, periodName } from './overview-view';

export type CumulativeData = MetricsData & ForecastData<ForecastAppointment>;

/**
 * The cumulative line of Doanh số (mockup tong-quan.html `#hero`; spec Phase 6 §8, ý 14 and G3
 * đợt c điểm 2, 3): point k of a line is day k of its period.
 */
export interface CumulativeView {
  /** The first day of the period viewed. */
  readonly start: CalendarDate;
  /** The days of the axis: those of the period, or of the one before when that is longer. */
  readonly length: number;
  /** Doanh số added up day by day, to today, or to the last day of a period over. */
  readonly current: readonly Money[];
  /**
   * What is expected, from today's number on: each day adds the expected case size of the days
   * from today to it (Forecast, golden D), to the Saturday of a week, to the end of the running
   * month for a month and for a year. Null with nothing to come: a period over, a custom range,
   * the last counted day, no appointment with a case size.
   */
  readonly expected: readonly Money[] | null;
  /**
   * The whole period before, day by day; null while the period is not compared (`kpiTiles`): a
   * custom range, before 1900, or a period before with no data yet.
   */
  readonly previous: { readonly start: CalendarDate; readonly values: readonly Money[] } | null;
  /** The lines as the key names them: "Tháng này", "Tháng trước" in progress, else by name. */
  readonly names: { readonly current: string; readonly previous: string | null };
  /** By the last point expected: where it ends, and the number there. */
  readonly pin: { readonly text: string; readonly amount: string } | null;
  /** The chart as one image: what it is and the lines it has. */
  readonly label: string;
  /**
   * What describes the image: the last number of each line, as `label` names them, the number of
   * the period before seen nowhere else on the screen.
   */
  readonly numbers: string;
}

/** Doanh số of each day from `start`, `days` of them, added up. */
function running(data: MetricsData, start: CalendarDate, days: number, scope: Scope): Money[] {
  const marks = Array.from({ length: days }, (_, day) => periodOf('day', addDays(start, day)));
  let sum: Money = 0;
  return periodMetricsByMark(data, marks, scope).map(
    ({ revenue }) => (sum = addMoney(sum, revenue)),
  );
}

/** Today's number, then each day to the end of `range` with the Forecast up to it added. */
function expectedFrom(
  data: CumulativeData,
  range: Period,
  scope: Scope,
  today: CalendarDate,
  got: Money,
): Money[] | null {
  const figures = forecast(data, today)(range, scope);
  if (figures.expected <= 0) return null;
  const byDay = new Map(figures.days.map((day) => [daysBetween(today, day.date), day.expected]));
  let sum = got;
  return Array.from({ length: daysBetween(today, range.end) + 1 }, (_, day) => {
    sum = addMoney(sum, byDay.get(day) ?? 0);
    return day === 0 ? got : sum;
  });
}

/**
 * The lines of `period` for `scope`, viewed on `today`; null when there is none to draw: a period
 * of one day (a Ngày, a Tùy chọn of one day) is one point, a period not started has no number.
 */
export function cumulativeView(
  data: CumulativeData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): CumulativeView | null {
  if (period.kind === 'day' || daysBetween(period.start, period.end) === 0) return null;
  if (compareDates(today, period.start) < 0) return null;
  const kind = period.kind === 'custom' ? null : period.kind;
  const inProgress = isInPeriod(today, period);
  const last = inProgress ? today : period.end;
  const current = running(data, period.start, daysBetween(period.start, last) + 1, scope);

  const before = previousWithData(data, comparisonWindows(period, today)) && shift(period, -1);
  const previous = before && {
    start: before.start,
    values: running(data, before.start, daysBetween(before.start, before.end) + 1, scope),
  };

  // Forecast tuần starts on the Monday after when today is a Sunday: out of the week viewed.
  const range = period.kind === 'week' ? forecastWeek(today) : forecastMonth(today);
  const toCome =
    inProgress &&
    kind !== null &&
    compareDates(range.start, today) === 0 &&
    compareDates(range.end, today) > 0;
  const expected = toCome ? expectedFrom(data, range, scope, today, current.at(-1)!) : null;

  const named = inProgress && kind !== null;
  const names = {
    current: named ? t(`overview.cumulative.this.${kind}`) : periodName(period),
    previous: before && (named ? t(`overview.cumulative.before.${kind}`) : periodName(before)),
  };
  const end =
    kind === 'week'
      ? t('overview.cumulative.pin.week', { date: dayText(range.end, formatDayMonth(range.end)) })
      : kind === 'month'
        ? t('overview.cumulative.pin.month')
        : t('overview.cumulative.pin.year', {
            month: formatPeriodValue(periodOf('month', range.end)),
          });
  const lines = [
    names.current,
    ...(expected ? [t('overview.cumulative.expectedPart')] : []),
    ...(names.previous ? [names.previous] : []),
  ];
  const pin = expected && { text: end, amount: formatAmountCompact(expected.at(-1)!) };
  const numbers = [
    joinParts([names.current, formatAmountCompact(current.at(-1)!)]),
    pin && joinParts([pin.text, pin.amount]),
    previous && joinParts([names.previous, formatAmountCompact(previous.values.at(-1)!)]),
  ];
  return {
    start: period.start,
    length: Math.max(
      daysBetween(period.start, period.end) + 1,
      previous ? previous.values.length : 0,
    ),
    current,
    expected,
    previous,
    names,
    pin,
    label: t('overview.cumulative.chart', { parts: lines.join(t('sep.list')) }),
    numbers: numbers.filter(Boolean).join(t('sep.list')),
  };
}
