import {
  forecast,
  forecastMonth,
  forecastWeek,
  weekdayOf,
  type CalendarDate,
  type ForecastAppointment,
  type ForecastData,
  type ForecastStage,
  type Money,
  type Period,
  type Scope,
} from '@p2c/domain';
import { t } from '../../i18n';

/** The two sides of the switch of the screen: Forecast tuần, Forecast tháng. */
export type ForecastMode = 'week' | 'month';

/** The side of the switch shown, for the length of the run; Tháng này before any is picked. */
let shown: ForecastMode = 'month';

/**
 * Forecast opens at this side of its switch: what another screen asks for before going there (as
 * `openReportAt` of Báo cáo), and what the switch itself picks. Unlike Báo cáo it is kept, so the
 * way back from a customer's profile, or a later visit from the sidebar, shows the side left.
 */
export function openForecastAt(mode: ForecastMode): void {
  shown = mode;
}

/** The side Forecast opens on. */
export const forecastMode = (): ForecastMode => shown;

/** The week of the switch by its name: on a Sunday Forecast tuần is the week after (D-c). */
export const weekLabel = (sunday: boolean): string =>
  t(sunday ? 'forecast.nextWeek' : 'forecast.thisWeek');

/** Dự kiến of a range and the appointments behind it (the columns of golden D mục 2.1). */
export interface ForecastTotals {
  readonly expected: Money;
  readonly byStage: Readonly<Record<ForecastStage, Money>>;
  /** Lịch mang số, lịch thiếu case size, lịch khác của KH đã tính. */
  readonly carrying: number;
  readonly missing: number;
  readonly other: number;
}

/** What the screen shows for one góc nhìn and one side of the switch, as of hôm nay. */
export interface ForecastView {
  readonly mode: ForecastMode;
  /** Hôm nay is a Sunday: the week is the next one, "Tuần sau". */
  readonly sunday: boolean;
  /** The range of the switch and its Forecast. */
  readonly range: Period;
  readonly lead: ForecastTotals;
  /** The last day of Forecast tháng, and whether no lịch trong Forecast is left up to it. */
  readonly monthEnd: CalendarDate;
  readonly empty: boolean;
}

/**
 * The screen Forecast (mockup forecast.html `leadCard`, `#sunday`). Every number is the domain's
 * `forecast` over the range of the switch: nothing of its laws is worked out again here.
 */
export function forecastView(
  data: ForecastData<ForecastAppointment>,
  scope: Scope,
  mode: ForecastMode,
  today: CalendarDate,
): ForecastView {
  const figures = forecast(data, today);
  const totals = (range: Period): ForecastTotals => {
    const { expected, byStage, carrying, missing, other } = figures(range, scope);
    return {
      expected,
      byStage,
      carrying: carrying.length,
      missing: missing.length,
      other: other.length,
    };
  };
  const monthRange = forecastMonth(today);
  const month = totals(monthRange);
  const range = mode === 'week' ? forecastWeek(today) : monthRange;
  return {
    mode,
    sunday: weekdayOf(today) === 7,
    range,
    lead: mode === 'week' ? totals(range) : month,
    monthEnd: monthRange.end,
    empty: month.carrying + month.missing + month.other === 0,
  };
}
