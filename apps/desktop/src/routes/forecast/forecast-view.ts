import {
  addDays,
  addMoney,
  byName,
  canAppointment,
  closeRatePercent,
  compareDates,
  customPeriod,
  daysBetween,
  forecast,
  forecastMonth,
  forecastWeek,
  formatDate,
  formatDatePart,
  formatDayMonth,
  formatIsoDate,
  formatPercentage,
  formatWeeksLeft,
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
  type Weekday,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { teamRms } from '../../shell/scope';
import { boldSlot, type ToastSpec } from '../../shell/toast-queue';
import { monthWord, rangeStart } from '../date-text';
import { formatAmountCompact } from '../money-view';
import { dayText } from '../overview/overview-view';

/** The two sides of the switch of the screen: Forecast tuần, Forecast tháng. */
export type ForecastMode = 'week' | 'month';

/** The side of the switch shown, for the length of the run; Tháng này before any is picked. */
let shown: ForecastMode = 'month';
/** The list of lịch thiếu case size is asked for, until the screen takes the ask. */
let listAsked = false;
const screens = new Set<() => void>();

/**
 * Forecast opens at this side of its switch: what another screen asks for before going there (as
 * `openReportAt` of Báo cáo), and what the switch itself picks. Unlike Báo cáo it is kept, so the
 * way back from a customer's profile, or a later visit from the sidebar, shows the side left. With
 * `missing`, the list of lịch thiếu case size opens too (the line of "Lưu ý", luật 3 of Điểm
 * nhấn). A Forecast already shown is told (`onForecastAsk`), as `askCommand` tells a screen.
 */
export function openForecastAt(mode: ForecastMode, missing = false): void {
  shown = mode;
  listAsked = missing;
  for (const tell of screens) tell();
}

/** The side Forecast opens on. */
export const forecastMode = (): ForecastMode => shown;

/** Whether the list of lịch thiếu case size is to open; the one that asks this takes the ask. */
export function takeMissingAsk(): boolean {
  const asked = listAsked;
  listAsked = false;
  return asked;
}

/** The screen, while shown, hears each `openForecastAt`; what is returned ends it. */
export function onForecastAsk(tell: () => void): () => void {
  screens.add(tell);
  return () => {
    screens.delete(tell);
  };
}

/** The week of the switch by its name: on a Sunday Forecast tuần is the week after (D-c). */
export const weekLabel = (sunday: boolean): string =>
  t(sunday ? 'forecast.nextWeek' : 'forecast.thisWeek');

/**
 * Beside the switch (mockup forecast.html, the note of `.fc-bar`): the range of the side shown,
 * from hôm nay, then the days it leaves out. Tuần này, "Hôm nay Thứ Ba 10/11 → Thứ Bảy 14/11/2026"
 * (each day with its year in a week across two, golden Y09) and the days of the week gone by;
 * Tháng này, "Hôm nay 10/11 → 30/11/2026" and its Sundays from hôm nay. No days to name, no note:
 * on a Monday, on a Sunday (Tuần sau, from the Monday after), in a month left with no Sunday.
 */
export function switchLine(mode: ForecastMode, today: CalendarDate): string {
  const weekday = weekdayOf(today);
  if (mode === 'week') {
    const week = forecastWeek(today);
    const first = dayText(week.start, rangeStart(week));
    // From a Tuesday to a Saturday, the last day of the week gone by: by its weekday alone, as the
    // day before the first day of the app has no date.
    const last = weekday > 1 && weekday < 7 ? ((weekday - 1) as Weekday) : null;
    return joinParts([
      joinParts(
        [
          weekday === 7 ? first : t('forecast.today', { date: first }),
          dayText(week.end, formatDate(week.end)),
        ],
        'arrow',
      ),
      last !== null &&
        t('forecast.note.week', {
          days: joinParts([t('weekdayLong.1'), last > 1 && t(`weekdayLong.${last}`)], 'arrow'),
        }),
    ]);
  }
  const { start, end } = forecastMonth(today);
  const sundays: string[] = [];
  for (let day = 0; day <= daysBetween(start, end); day++) {
    const date = addDays(start, day);
    if (weekdayOf(date) === 7) sundays.push(formatDatePart(date, 'day'));
  }
  return joinParts([
    joinParts([t('forecast.today', { date: formatDayMonth(start) }), formatDate(end)], 'arrow'),
    sundays.length > 0 && t('forecast.note.month', { days: sundays.join(t('sep.list')) }),
  ]);
}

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

/** A row of the bảng Team → RM (mockup forecast.html `tableCard`): a team, an RM, or Tổng. */
export interface ForecastTableRow {
  readonly id: string;
  readonly name: string;
  /** Forecast tuần, and by stage; Forecast tháng. */
  readonly week: Money;
  readonly byStage: Readonly<Record<ForecastStage, Money>>;
  readonly month: Money;
  /** Lịch mang số to the end of the month: "Có case size" of the sheet Forecast. */
  readonly carrying: number;
  /** Lịch thiếu case size to the end of the month: the orange count by the name. */
  readonly missing: number;
  /** Of `MonthProgress`: an RM has no KPI, so neither `target` nor `percent`. */
  readonly achieved: Money;
  readonly landing: Money;
  readonly target: Money | null;
  readonly percent: number | null;
}

export interface ForecastTeamRow extends ForecastTableRow {
  /** The RM of the team, by name. */
  readonly rms: readonly ForecastTableRow[];
}

/** Toàn bộ: every team by name; a team: that one alone. Tổng is the góc nhìn itself. */
export interface ForecastTable {
  readonly teams: readonly ForecastTeamRow[];
  readonly total: ForecastTableRow;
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
  | { readonly kind: 'rm' }
  | {
      readonly kind: 'unset' | 'incomplete';
      /** The teams the whole is short of, by name; none when no team has its own. */
      readonly missing: readonly string[];
      /** The team "Đặt KPI" opens: that of the góc nhìn, else the first one without its KPI. */
      readonly setAt: string | null;
    };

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
  /** The lịch thiếu case size of the range shown, by day: what the button of the card lists. */
  readonly missing: readonly DayEntry[];
  /** Last on the screen: the bảng Team → RM; for an RM, its lịch to the end of the month. */
  readonly table: ForecastTable | null;
  readonly schedule: readonly DayEntry[];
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
  const totals = (range: Period, of = figures(range, scope)): ForecastTotals => ({
    expected: of.expected,
    byStage: of.byStage,
    carrying: of.carrying.length,
    missing: of.missing.length,
    other: of.other.length,
  });
  const monthRange = forecastMonth(today);
  const monthOf = figures(monthRange, scope);
  const month = totals(monthRange, monthOf);
  const weekRange = forecastWeek(today);
  const weekOf = figures(weekRange, scope);
  const week = totals(weekRange, weekOf);
  // The week may run past the month (30/04 – 05/05), or start after it (a Sunday, its last day).
  const weekEnd = compareDates(weekRange.end, monthRange.end) < 0 ? weekRange.end : monthRange.end;
  const inWeek =
    compareDates(weekRange.start, weekEnd) > 0
      ? { expected: 0, byStage: { N1: 0, N2: 0, N3: 0 } }
      : totals(customPeriod(weekRange.start, weekEnd));
  const records = recordsOf(data);
  const progressOf = monthProgress(records, today);
  const progress = progressOf(scope);
  const named = namedBy(data);
  // The law of the Sunday is `forecastWeek`'s: its week starts after hôm nay on that day alone.
  const sunday = compareDates(weekRange.start, today) > 0;
  const range = mode === 'week' ? weekRange : monthRange;
  const lead = mode === 'week' ? week : month;
  const shownOf = mode === 'week' ? weekOf : monthOf;
  return {
    mode,
    sunday,
    range,
    lead,
    monthEnd: monthRange.end,
    empty: [month, lead].every((one) => one.carrying + one.missing + one.other === 0),
    weeks: weekRows(shownOf, scheduleOf(shownOf, named), weekRange.start, range.end, today, sunday),
    monthCarrying: month.carrying,
    inWeek: inWeek.byStage,
    rest: addMoney(month.expected, -inWeek.expected),
    progress,
    kpi: kpiState(records, scope, progress, today),
    pace: paceState(progress, scope, week.expected),
    // Filled in place where the command takes it: the one rule of the status (`canAppointment`).
    missing: named(shownOf.missing).filter((entry) =>
      canAppointment(entry.appointment.status, 'caseSize'),
    ),
    table: scope.kind === 'rm' ? null : tableOf(data, scope, today, figures, progressOf),
    schedule: scope.kind === 'rm' ? scheduleOf(monthOf, named) : [],
  };
}

/** Each table by its name: spreading the tables of the app would read every one of them. */
const recordsOf = (data: ForecastViewData) => {
  const { appointments, customers, people, policies, teams, teamTargets: targets } = data;
  return { appointments, customers, people, policies, teams, targets };
};

/**
 * The bảng Team → RM: Toàn bộ every team by name, a team that one alone, each with its RM by name;
 * an RM has no team row. Tổng is the góc nhìn.
 */
function tableOf(
  data: ForecastViewData,
  scope: Scope,
  today: CalendarDate,
  figures: ReturnType<typeof forecast<ForecastAppointment>>,
  progressOf: (scope: Scope) => MonthProgress,
): ForecastTable {
  const [weekRange, monthRange] = [forecastWeek(today), forecastMonth(today)];
  const rowOf = (id: string, name: string, of: Scope): ForecastTableRow => {
    const { expected: week, byStage } = figures(weekRange, of);
    const { expected: month, ...ahead } = figures(monthRange, of);
    const [carrying, missing] = [ahead.carrying.length, ahead.missing.length];
    const { achieved, landing, target, percent } = progressOf(of);
    return {
      id,
      name,
      week,
      byStage,
      month,
      carrying,
      missing,
      achieved,
      landing,
      target,
      percent,
    };
  };
  return {
    teams: data.teams
      .filter((team) => scope.kind === 'all' || (scope.kind === 'team' && team.id === scope.teamId))
      .sort((a, b) => byName(a.name, b.name))
      .map((team) => ({
        ...rowOf(team.id, team.name, { kind: 'team', teamId: team.id }),
        rms: teamRms(data.people, team.id).map((rm) =>
          rowOf(rm.id, rm.name, { kind: 'rm', rmId: rm.id }),
        ),
      })),
    total: rowOf('total', t('forecast.table.total'), scope),
  };
}

/** The bảng Team → RM for any góc nhìn on `today`: the sheet Forecast of a file (E6a, E6b). */
export const forecastTable = (data: ForecastViewData, scope: Scope, today: CalendarDate) =>
  tableOf(data, scope, today, forecast(data, today), monthProgress(recordsOf(data), today));

/** The lịch given with the name of their customer, in the order of `inOrder`. */
type Named = (entries: readonly ForecastEntry<ForecastAppointment>[]) => DayEntry[];

/** The names of the customers of `data` read into a map once, for every list a run of the view gives. */
export function namedBy({ customers }: Pick<ForecastViewData, 'customers'>): Named {
  const names = new Map(customers.map((customer) => [customer.id, customer.name]));
  return (entries) =>
    entries
      .map((entry) => ({ ...entry, name: names.get(entry.appointment.customerId) ?? '' }))
      .sort(inOrder);
}

/**
 * The lịch of `figures` by day and hour, with the name of their customer (`named`, `namedBy`): the
 * one list of the days of the screen, the table of an RM and Lịch hẹn of the file, so none lists
 * them otherwise.
 */
export const scheduleOf = (
  { carrying, missing, other }: ForecastFigures<ForecastAppointment>,
  named: Named,
): DayEntry[] => named([...carrying, ...missing, ...other]);

/** The lịch of Forecast tháng of a góc nhìn, by day and hour: Lịch hẹn of the file (E6b). */
export const forecastSchedule = (data: ForecastViewData, scope: Scope, today: CalendarDate) =>
  scheduleOf(forecast(data, today)(forecastMonth(today), scope), namedBy(data));

/** A lịch before another: the earlier day, then hour (one with none first), then by name. */
const inOrder = (a: DayEntry, b: DayEntry): number =>
  compareDates(a.appointment.date, b.appointment.date) ||
  (a.appointment.time ?? '').localeCompare(b.appointment.time ?? '') ||
  byName(a.name, b.name);

/**
 * The weeks from the one `first` is in to the one `end` is in, each Monday → Saturday (D-c: no
 * Sunday), with the lịch `entries` on their days. A day after `end` is struck through, as one
 * before hôm nay; one after the last day the app has is left out.
 */
function weekRows(
  { days: counted }: ForecastFigures<ForecastAppointment>,
  entries: readonly DayEntry[],
  first: CalendarDate,
  end: CalendarDate,
  today: CalendarDate,
  sunday: boolean,
): ForecastWeekRow[] {
  const byDay = new Map<string, DayEntry[]>();
  for (const entry of entries) {
    const key = formatIsoDate(entry.appointment.date);
    byDay.set(key, [...(byDay.get(key) ?? []), entry]);
  }
  // Dự kiến of a day is the domain's (`ForecastFigures.days`): not summed again from its lịch.
  const sums = new Map(counted.map((day) => [formatIsoDate(day.date), day.expected]));
  const top = Math.max(1, ...sums.values());
  const monday = addDays(first, 1 - weekdayOf(first));
  const rows: ForecastWeekRow[] = [];
  for (let week = 0; week * 7 <= daysBetween(monday, end); week++) {
    const days: ForecastDayView[] = [];
    // The week of the domain from its Monday: to Saturday, cut to the last day of the app.
    const { start, end: last } = forecastWeek(addDays(monday, week * 7));
    for (let day = 0; day <= daysBetween(start, last); day++) {
      const date = addDays(start, day);
      const off =
        compareDates(date, today) < 0 ? 'past' : compareDates(date, end) > 0 ? 'after' : null;
      const entries = byDay.get(formatIsoDate(date)) ?? [];
      const expected = sums.get(formatIsoDate(date)) ?? 0;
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

/** The day the number of a customer lies on, short: "T7 14/11". */
export const shortDay = (date: CalendarDate): string =>
  t('forecast.day', { weekday: t(`weekday.${weekdayOf(date)}`), date: formatDayMonth(date) });

/**
 * What tells apart the links of two lịch of one name in the list of an RM (DR6-184): their day and
 * hour, then the code of a namesake.
 */
export function scheduleTells(
  customers: readonly { readonly id: string; readonly code: string }[],
) {
  const codes = new Map(customers.map((customer) => [customer.id, customer.code]));
  return [
    ({ appointment }: DayEntry) => joinParts([shortDay(appointment.date), appointment.time]),
    ({ appointment }: DayEntry) => codes.get(appointment.customerId) ?? '',
  ];
}

/**
 * The toast of a case size filled in place (mockup forecast.html `#states`): what was added, in
 * bold, and to whom, then dự kiến of the side shown, read again from `data` once saved: the customer may have
 * another number, which the one just filled in takes the place of.
 */
export function filledToast(
  data: ForecastViewData,
  scope: Scope,
  { mode, sunday, range }: ForecastView,
  today: CalendarDate,
  filled: { readonly amount: Money; readonly name: string },
): ToastSpec {
  const side = mode === 'month' ? 'month' : sunday ? 'nextWeek' : 'week';
  return {
    text: boldSlot(t('forecast.missing.saved'), 'amount', formatAmountCompact(filled.amount), {
      name: filled.name,
    }),
    detail: t(`forecast.missing.saved.${side}`, {
      amount: formatAmountCompact(forecast(data, today)(range, scope).expected),
    }),
  };
}

/** What a day sums to, or why it has no sum (mockup `stripCard`, `gridCard`). */
export function daySumText(day: ForecastDayView): string {
  if (day.off === 'past') return t('forecast.day.past');
  if (day.off === 'after') return t('forecast.day.after', { month: monthWord(day.date, 'short') });
  if (day.entries.length === 0) return t('forecast.day.none');
  return day.expected > 0 ? formatAmountCompact(day.expected) : t('forecast.day.noNumber');
}

/** Under the name on a card: its number, that it has none, or the lịch its customer counts by. */
export function cardDetail({ appointment, role, carrier }: DayEntry): string {
  if (role === 'missing') return t('forecast.card.missing');
  return role === 'other' && carrier
    ? t('forecast.card.other', { date: shortDay(carrier.date) })
    : formatAmountCompact(appointment.expectedCaseSize ?? 0);
}

/** Under the number of a lịch khác, in the list of a day: where its customer is counted. */
export const otherNote = ({ role, carrier }: DayEntry): string | null =>
  role === 'other' && carrier
    ? t('forecast.list.other', {
        date: shortDay(carrier.date),
        amount: formatAmountCompact(carrier.expectedCaseSize ?? 0),
      })
    : null;

/** "Trong Forecast" of a lịch of an RM (mockup `rmTable`): counted here, elsewhere, or not yet. */
export const inForecastNote = ({ role, carrier }: DayEntry): string =>
  t(`forecast.schedule.${role}`, { date: carrier ? shortDay(carrier.date) : '' });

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
  // By name, as the bảng Team → RM: "Đặt KPI" opens the first of them there.
  const missing = data.teams
    .filter((team) => scopeTarget(data, { kind: 'team', teamId: team.id }, today) === null)
    .sort((a, b) => byName(a.name, b.name));
  // A team has its own alone; with none at all the month has none set (F41); else the screen
  // names the teams the whole is short of (F34).
  const setAt = scope.kind === 'team' ? scope.teamId : (missing[0]?.id ?? null);
  return scope.kind === 'team' || missing.length === data.teams.length
    ? { kind: 'unset', missing: [], setAt }
    : { kind: 'incomplete', missing: missing.map((team) => team.name), setAt };
}

/**
 * The teams the KPI of the whole is short of, in a sentence (F34); none when no team has its own,
 * which "Chưa đặt KPI" says alone.
 */
export const kpiMissingNote = (kpi: KpiState, today: CalendarDate): string | undefined =>
  kpi.kind === 'incomplete'
    ? t('forecast.kpi.missing', {
        name: kpi.missing.join(t('sep.list')),
        month: monthWord(today, 'short'),
      })
    : undefined;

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
      kpi: inSum(target),
      amount: inSum(achieved),
      number: formatWeeksLeft(daysLeft),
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
    gap: addMoney(length, -filled),
    mark: target === null ? null : { before: target, after: addMoney(length, -target) },
  };
}
