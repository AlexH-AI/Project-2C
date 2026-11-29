import {
  addDays,
  addMoney,
  byName,
  calendarDate,
  closeRatePercent,
  compareDates,
  customPeriod,
  daysBetween,
  forecast,
  forecastMonth,
  forecastWeek,
  formatIsoDate,
  formatPercentage,
  MAX_YEAR,
  monthProgress,
  scopeTarget,
  weekdayOf,
  type CalendarDate,
  type Customer,
  type ForecastAppointment,
  type ForecastData,
  type ForecastEntry,
  type ForecastFigures,
  type ForecastStage,
  type Money,
  type MonthProgress,
  type Period,
  type Policy,
  type Scope,
  type Team,
  type TeamTarget,
} from '@p2c/domain';
import { t } from '../../i18n';
import { formatAmountCompact } from '../money-view';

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

/** The tables the screen reads (`Tables`), or the rows of a golden. */
export interface ForecastViewData extends ForecastData<ForecastAppointment> {
  readonly customers: readonly Pick<Customer, 'id' | 'stage' | 'name'>[];
  readonly teams: readonly Pick<Team, 'id' | 'name'>[];
  readonly policies: readonly Policy[];
  readonly teamTargets: readonly TeamTarget[];
}

/** Dự kiến of a range and the appointments behind it (the columns of golden D mục 2.1). */
export interface ForecastTotals {
  readonly expected: Money;
  readonly byStage: Readonly<Record<ForecastStage, Money>>;
  /** Lịch mang số, lịch thiếu case size, lịch khác của KH đã tính. */
  readonly carrying: number;
  readonly missing: number;
  readonly other: number;
}

/** A lịch trong Forecast on its day, with the name of its customer. */
export interface DayEntry extends ForecastEntry<ForecastAppointment> {
  readonly name: string;
}

/** A day of the dải tuần or of the lưới tháng (mockup forecast.html `#days`). */
export interface ForecastDayView {
  readonly date: CalendarDate;
  /** Struck through, with nothing to open: a day gone by, or one after the month (the lưới). */
  readonly off: 'past' | 'after' | null;
  readonly today: boolean;
  /** Dự kiến of the day: the numbers of its lịch mang số. */
  readonly expected: Money;
  /** Its lịch trong Forecast, by hour (one with none first), then by name. */
  readonly entries: readonly DayEntry[];
  /** A lịch thiếu case size is among them: the orange dot. */
  readonly missing: boolean;
  /** How deep its cell is, by its share of the day with the most: 0 with no number, else 1 → 5. */
  readonly heat: number;
}

/** A week, Monday → Saturday: its days, their dự kiến, and what the row is called. */
export interface ForecastWeekRow {
  readonly days: readonly ForecastDayView[];
  readonly total: Money;
  /** The week of the switch, by its name; else a week that runs into the month after. */
  readonly tag: 'week' | 'nextWeek' | 'after' | null;
}

/**
 * What stands at "KPI tháng" (mockup forecast.html `#kpi`): the KPI, of a team or the sum of
 * `teams` teams, and the percentage of it đã đạt is (`done`); an RM, who has none; none set; or,
 * for the whole, the teams still without theirs.
 */
export type KpiState =
  | {
      readonly kind: 'set';
      readonly amount: Money;
      readonly teams: number | null;
      readonly done: string;
    }
  | { readonly kind: 'rm' | 'unset' }
  | { readonly kind: 'incomplete'; readonly missing: readonly string[] };

/**
 * The line under the đường băng: the nhịp with its sum and the week held against it (`under`: by
 * how much the week falls short, 0 when it keeps up); or why there is none.
 */
export type PaceState =
  | {
      readonly kind: 'pace';
      readonly perWeek: Money;
      readonly formula: string;
      readonly weekExpected: Money;
      readonly under: Money;
    }
  | { readonly kind: 'reached' | 'noTarget' }
  | { readonly kind: 'shortMonth'; readonly days: number };

/** What the screen shows for one góc nhìn and one side of the switch, as of hôm nay. */
export interface ForecastView {
  readonly mode: ForecastMode;
  /** Hôm nay is a Sunday: the week is the next one, "Tuần sau". */
  readonly sunday: boolean;
  /** The range of the switch and its Forecast. */
  readonly range: Period;
  readonly lead: ForecastTotals;
  /**
   * The last day of Forecast tháng, and whether no lịch trong Forecast is left up to it, nor in
   * the range shown: the week may run past the month (F27), or be the one after it on a Sunday.
   */
  readonly monthEnd: CalendarDate;
  readonly empty: boolean;
  /** Under the two cards: the week of the switch, or each week of the month from that one. */
  readonly weeks: readonly ForecastWeekRow[];
  /** The lịch mang số from hôm nay to the end of the month. */
  readonly monthCarrying: number;
  /** Of dự kiến tháng: the days of the week of the switch in the month, by stage; then the rest. */
  readonly inWeek: Readonly<Record<ForecastStage, Money>>;
  readonly rest: Money;
  /** Đã đạt, về đích, the KPI and the nhịp of the month, on both sides of the switch. */
  readonly progress: MonthProgress;
  readonly kpi: KpiState;
  /** Null for an RM, who has no KPI of its own. */
  readonly pace: PaceState | null;
}

/**
 * The screen Forecast (mockup forecast.html `leadCard`, `runCard`, `#kpi`, `#sunday`). Every number
 * is the domain's, `forecast` over a range and `monthProgress` for đã đạt, về đích, the KPI and the
 * nhịp: nothing of their laws is worked out again here.
 */
export function forecastView(
  data: ForecastViewData,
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
  const weekRange = forecastWeek(today);
  const week = totals(weekRange);
  // The week may run past the month (30/04 – 05/05), or start after it (a Sunday, its last day).
  const weekEnd = compareDates(weekRange.end, monthRange.end) < 0 ? weekRange.end : monthRange.end;
  const inWeek =
    compareDates(weekRange.start, weekEnd) > 0
      ? { expected: 0, byStage: { N1: 0, N2: 0, N3: 0 } }
      : totals(customPeriod(weekRange.start, weekEnd));
  // Each table by its name: spreading the tables of the app would read every one of them.
  const { appointments, customers, people, policies, teams, teamTargets: targets } = data;
  const records = { appointments, customers, people, policies, teams, targets };
  const progress = monthProgress(records, today)(scope);
  // The law of the Sunday is `forecastWeek`'s: its week starts after hôm nay on that day alone.
  const sunday = compareDates(weekRange.start, today) > 0;
  const range = mode === 'week' ? weekRange : monthRange;
  const lead = mode === 'week' ? week : month;
  return {
    mode,
    sunday,
    range,
    lead,
    monthEnd: monthRange.end,
    empty: [month, lead].every((one) => one.carrying + one.missing + one.other === 0),
    weeks: weekRows(figures(range, scope), customers, weekRange.start, range.end, today, sunday),
    monthCarrying: month.carrying,
    inWeek: inWeek.byStage,
    rest: addMoney(month.expected, -inWeek.expected),
    progress,
    kpi: kpiState(records, scope, progress, today),
    pace: paceState(progress, scope, week.expected),
  };
}

const LAST_DAY = calendarDate(MAX_YEAR, 12, 31);

/**
 * The weeks from the one `first` is in to the one `end` is in, each Monday → Saturday (D-c: no
 * Sunday), with the lịch of `figures` on their days. A day after `end` is struck through, as one
 * before hôm nay; one after the last day the app has is left out.
 */
function weekRows(
  { carrying, missing, other }: ForecastFigures<ForecastAppointment>,
  customers: ForecastViewData['customers'],
  first: CalendarDate,
  end: CalendarDate,
  today: CalendarDate,
  sunday: boolean,
): ForecastWeekRow[] {
  const names = new Map(customers.map((customer) => [customer.id, customer.name]));
  const byDay = new Map<string, DayEntry[]>();
  for (const entry of [...carrying, ...missing, ...other]) {
    const key = formatIsoDate(entry.appointment.date);
    const name = names.get(entry.appointment.customerId) ?? '';
    byDay.set(key, [...(byDay.get(key) ?? []), { ...entry, name }]);
  }
  const sumOf = (entries: readonly DayEntry[]): Money =>
    entries.reduce(
      (sum, { role, appointment }) =>
        role === 'carrying' ? addMoney(sum, appointment.expectedCaseSize ?? 0) : sum,
      0,
    );
  const top = Math.max(1, ...[...byDay.values()].map(sumOf));
  const monday = addDays(first, 1 - weekdayOf(first));
  const rows: ForecastWeekRow[] = [];
  for (let week = 0; week * 7 <= daysBetween(monday, end); week++) {
    const days: ForecastDayView[] = [];
    for (let day = week * 7; day < week * 7 + 6 && day <= daysBetween(monday, LAST_DAY); day++) {
      const date = addDays(monday, day);
      const off =
        compareDates(date, today) < 0 ? 'past' : compareDates(date, end) > 0 ? 'after' : null;
      const entries = [...(byDay.get(formatIsoDate(date)) ?? [])].sort(
        (a, b) =>
          (a.appointment.time ?? '').localeCompare(b.appointment.time ?? '') ||
          byName(a.name, b.name),
      );
      const expected = sumOf(entries);
      days.push({
        date,
        off,
        today: compareDates(date, today) === 0,
        expected,
        entries,
        missing: entries.some((entry) => entry.role === 'missing'),
        heat: expected > 0 ? Math.ceil((5 * expected) / top) : 0,
      });
    }
    rows.push({
      days,
      total: days.reduce((sum, day) => addMoney(sum, day.expected), 0),
      tag:
        week === 0 ? (sunday ? 'nextWeek' : 'week') : days.at(-1)?.off === 'after' ? 'after' : null,
    });
  }
  return rows;
}

function kpiState(
  data: Pick<ForecastViewData, 'teams'> & { readonly targets: readonly TeamTarget[] },
  scope: Scope,
  { target, achieved }: MonthProgress,
  today: CalendarDate,
): KpiState {
  if (scope.kind === 'rm') return { kind: 'rm' };
  if (target !== null) {
    const done = kpiShare(closeRatePercent({ numerator: achieved, denominator: target }));
    return {
      kind: 'set',
      amount: target,
      teams: scope.kind === 'all' ? data.teams.length : null,
      done,
    };
  }
  const missing = data.teams.filter(
    (team) => scopeTarget(data, { kind: 'team', teamId: team.id }, today) === null,
  );
  // A team has its own alone; with none at all the month has none set (F41); else the screen
  // names the teams the whole is short of (F34).
  return scope.kind === 'team' || missing.length === data.teams.length
    ? { kind: 'unset' }
    : { kind: 'incomplete', missing: missing.map((team) => team.name) };
}

/**
 * A share of a KPI as the screen writes it: never below 0%, though đã đạt and về đích may be
 * (mockup `pct`, the scene "Đã đạt âm" of `#kpi`).
 */
export const kpiShare = (percent: number): string => formatPercentage(Math.max(0, percent));

/** An amount in a sum: one below 0 in brackets, so two minus signs never meet. */
const inSum = (amount: Money): string =>
  amount < 0 ? `(${formatAmountCompact(amount)})` : formatAmountCompact(amount);

function paceState(progress: MonthProgress, scope: Scope, weekExpected: Money): PaceState | null {
  const { target, achieved, pacePerWeek, daysLeft } = progress;
  if (target === null) return scope.kind === 'rm' ? null : { kind: 'noTarget' };
  if (achieved >= target) return { kind: 'reached' };
  // Short of the KPI with no nhịp: less than a week is left.
  if (pacePerWeek === null) return { kind: 'shortMonth', days: daysLeft };
  return {
    kind: 'pace',
    perWeek: pacePerWeek,
    formula: t('forecast.pace.formula', {
      max: inSum(target),
      amount: inSum(achieved),
      // The weeks left, a week being six days: one decimal and no `.0`, as a percentage is written.
      number: formatPercentage(daysLeft / 6),
    }),
    weekExpected,
    under: Math.max(0, addMoney(pacePerWeek, -weekExpected)),
  };
}

/** A filled part of the đường băng: đã đạt, the week by stage, the weeks after. */
export interface RunwayPart {
  readonly key: 'achieved' | ForecastStage | 'rest';
  readonly amount: Money;
}

/** The đường băng as lengths (mockup `runCard`), which the bar lays out as shares. */
export interface RunwayBar {
  /** The parts above 0, in their order. */
  readonly parts: readonly RunwayPart[];
  /** The room from về đích to the KPI. */
  readonly gap: Money;
  /** The mark of the KPI: the length before it and after it; null with no KPI. */
  readonly mark: { readonly before: Money; readonly after: Money } | null;
}

export function runwayBar({ progress, inWeek, rest }: ForecastView): RunwayBar {
  const { forecastMonth: ahead, target } = progress;
  // Đã đạt below 0 has no length: the bar is the expected part alone.
  const achieved = Math.max(progress.achieved, 0);
  const all: RunwayPart[] = [
    { key: 'achieved', amount: achieved },
    { key: 'N1', amount: inWeek.N1 },
    { key: 'N2', amount: inWeek.N2 },
    { key: 'N3', amount: inWeek.N3 },
    { key: 'rest', amount: rest },
  ];
  const filled = addMoney(achieved, ahead);
  const length = Math.max(filled, target ?? 0);
  return {
    parts: all.filter((part) => part.amount > 0),
    gap: length - filled,
    mark: target === null ? null : { before: target, after: length - target },
  };
}
