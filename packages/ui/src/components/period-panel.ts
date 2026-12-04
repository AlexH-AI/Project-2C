import {
  MAX_YEAR,
  MIN_YEAR,
  compareDates,
  customPeriod,
  isInPeriod,
  periodOf,
  periodsIn,
  weekdayOf,
  type CalendarDate,
  type Period,
} from '@p2c/domain';

/** The day the panel opens around: today while the period viewed has it, else its first day. */
export const panelAnchor = (value: Period, today: CalendarDate): CalendarDate =>
  isInPeriod(today, value) ? today : value.start;

/** One period to pick: `chosen` is the one viewed, `now` the one today is in. */
export interface PanelCell {
  readonly period: Period;
  readonly chosen: boolean;
  readonly now: boolean;
}

/** What the panel lists for the kind viewed (mockup tong-quan.html `periodBody`). */
export interface PanelPage {
  /** The year (of the months) or the month (of the weeks, the days) ‹ › move; null with none. */
  readonly head: Period | null;
  readonly columns: 2 | 3 | 7;
  /** Empty places before the first cell: the 1st of a month sits under its weekday. */
  readonly lead: number;
  readonly cells: readonly PanelCell[];
}

const EVERY_YEAR = customPeriod(
  { year: MIN_YEAR, month: 1, day: 1 },
  { year: MAX_YEAR, month: 12, day: 31 },
);

/**
 * The periods of the kind of `value` on the page around `at`: the 12 months of its year, the weeks
 * or the days of its month, every year of the app; none for a custom range, whose dates are typed.
 */
export function panelPage(value: Period, at: CalendarDate, today: CalendarDate): PanelPage {
  const { kind } = value;
  if (kind === 'custom') return { head: null, columns: 3, lead: 0, cells: [] };
  // The page: a year of months, a month of weeks or days; the years are on one.
  const head = kind === 'year' ? null : periodOf(kind === 'month' ? 'year' : 'month', at);
  const cells = periodsIn(head ?? EVERY_YEAR, kind).map((period) => ({
    period,
    chosen:
      compareDates(period.start, value.start) === 0 && compareDates(period.end, value.end) === 0,
    now: isInPeriod(today, period),
  }));
  return {
    head,
    columns: kind === 'day' ? 7 : kind === 'week' ? 2 : 3,
    lead: kind === 'day' && head ? weekdayOf(head.start) - 1 : 0,
    cells,
  };
}

/**
 * Where a key takes the focus in a grid of `count` cells in `columns`, from cell `at`: ← → one
 * cell, ↑ ↓ one row, Home and End the first and the last. Null for another key, and for a move
 * that would leave the grid.
 */
export function gridMove(key: string, at: number, count: number, columns: number): number | null {
  const to = {
    ArrowLeft: at - 1,
    ArrowRight: at + 1,
    ArrowUp: at - columns,
    ArrowDown: at + columns,
    Home: 0,
    End: count - 1,
  }[key];
  return to === undefined || to < 0 || to >= count ? null : to;
}
