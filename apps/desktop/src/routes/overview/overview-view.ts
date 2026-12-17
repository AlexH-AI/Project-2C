import {
  MAX_YEAR,
  MIN_YEAR,
  appointmentCounts,
  closeRatePercent,
  compareDates,
  comparisonWindows,
  customPeriod,
  formatNumber,
  formatSignedNumber,
  formatDate,
  formatDayMonth,
  formatDayMonthIn,
  formatPercentage,
  formatPeriodIn,
  formatPeriodValue,
  isInPeriod,
  metricDeltas,
  periodMetrics,
  periodOf,
  weekdayOf,
  type CalendarDate,
  type MetricDeltas,
  type MetricsData,
  type Period,
  type PeriodMetrics,
  type Person,
  type Rate,
  type Scope,
  type Team,
  type CountStep,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { appLanguage } from '../../i18n/language';
import { scopeName } from '../../shell/scope';
import { dateRead } from '../date-text';
import type { PeriodScope } from '../period-scope';
import { amountCompactParts, formatAmountCompact } from '../money-view';

/** Doanh số, the lead number (`#hero`), then the six tiles of tong-quan.html `#tiles`. */
export type KpiKey =
  'revenue' | 'net' | 'cancelRate' | 'closeRate' | 'rf' | 'submitted' | 'caseSize';

export interface KpiDelta {
  /** For the better (ok colour), the worse (danger) or no change: a rise of Tỷ lệ hủy is worse. */
  readonly tone: 'good' | 'bad' | 'same';
  readonly text: string;
}

/** How a KPI is written: a count, an amount in the compact form, a percentage. */
export type KpiKind = 'count' | 'money' | 'percent';

/** How the number of a tile runs in "Đếm" (VA7b): as it is written at rest. */
export const KPI_STEP = {
  count: 'whole',
  money: 'sig3',
  percent: 'tenth',
} as const satisfies Record<KpiKind, CountStep>;

/** A number as a tile writes it: `—` when there is none; its unit (`tr`, `K`, `VNĐ`, `%`) apart. */
export interface KpiText {
  readonly value: string;
  readonly unit: string;
  /** A space between the number and its unit: `400 tr`, but `500K`, `66.7%`. */
  readonly unitSpaced: boolean;
}

/**
 * A number of Tổng quan (mockup tong-quan.html `#hero`, `#tiles`, `#states`); what shows it
 * writes it by `kpiText` of its kind and amount.
 */
export interface KpiTile {
  readonly key: KpiKey;
  readonly label: string;
  readonly kind: KpiKind;
  /** The number itself, which "Đếm" runs from one value to the next; null for `—`. */
  readonly amount: number | null;
  /** Below 0, more cancelled than issued (Tổng số HĐ, Doanh số): written in red (ADR-0018). */
  readonly negative: boolean;
  /** Change against the previous window; null when not compared. */
  readonly delta: KpiDelta | null;
  /** "so với …" after the change, or the reason it is not compared. */
  readonly note: string;
  /**
   * Under the number, how it is worked out ("4 phát hành − 2 hủy", "2 hủy ÷ 4 phát hành"), even
   * for a rate of "—", or what it counts ("HĐ có ngày nộp trong kỳ"); null before the period starts.
   */
  readonly formula: string | null;
  /** The numbers of `formula` the lead number writes bold (mockup `#hero`), in its order. */
  readonly strong?: readonly string[];
}

/** `text` cut at each piece of `strong`, found in order: they bold, what is between them plain. */
export function strongParts(
  text: string,
  strong: readonly string[],
): { readonly text: string; readonly strong: boolean }[] {
  const parts: { text: string; strong: boolean }[] = [];
  let from = 0;
  for (const piece of strong) {
    const at = text.indexOf(piece, from);
    if (at < 0) continue;
    if (at > from) parts.push({ text: text.slice(from, at), strong: false });
    parts.push({ text: piece, strong: true });
    from = at + piece.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), strong: false });
  return parts;
}

/** A percentage with its sign: `66.7%`. */
export const percentText = (value: number): string =>
  `${formatPercentage(value)}${t('overview.percentUnit')}`;

/** A rate in a table cell: `66.7%`, or "—" with nothing to divide by (§4.1, golden B). */
export const rateText = (rate: Rate | null): string =>
  rate ? percentText(closeRatePercent(rate)) : t('overview.none');

/** A number of a tile, at rest or a frame of "Đếm": the unit is always the unit of that number. */
export function kpiText(kind: KpiKind, amount: number | null): KpiText {
  if (amount === null) return { value: t('overview.none'), unit: '', unitSpaced: false };
  if (kind === 'money') {
    // `400 tr`, `500K`, `0 VNĐ`: the unit is set smaller beside the number.
    const { number, unit, spaced } = amountCompactParts(amount);
    return { value: number, unit, unitSpaced: spaced };
  }
  if (kind === 'count') return { value: formatSignedNumber(amount), unit: '', unitSpaced: false };
  return { value: formatPercentage(amount), unit: t('overview.percentUnit'), unitSpaced: false };
}

/** ▲ ▼ = and the size of the change; a rise is for the better, but for Tỷ lệ hủy (`rise` bad). */
export function delta(
  change: number,
  text: (magnitude: number) => string,
  rise: 'good' | 'bad' = 'good',
): KpiDelta {
  if (change === 0) return { tone: 'same', text: t('overview.same') };
  const value = text(Math.abs(change));
  return change > 0
    ? { tone: rise, text: t('overview.up', { value }) }
    : { tone: rise === 'good' ? 'bad' : 'good', text: t('overview.down', { value }) };
}

/** The change of a rate in points; one that rounds to 0.0 points is none ("="). */
export const pointsDelta = (points: number, rise: 'good' | 'bad'): KpiDelta =>
  delta(
    formatPercentage(points) === '0' ? 0 : points,
    (magnitude) => t('overview.points', { value: formatPercentage(magnitude) }),
    rise,
  );

/**
 * A day with its weekday: `Thứ Bảy 14/11`, or its date as `written` (`formatDate`): the one way
 * Tổng quan, Forecast and its Excel file name a day.
 */
export const dayText = (date: CalendarDate, written = formatDayMonth(date)): string =>
  t('forecast.day', { weekday: t(`weekdayLong.${weekdayOf(date)}`), date: written });

/**
 * `dayText` in two parts, for a place that sets its weekday apart (in bold on the dải tuần of
 * Forecast, `withNode`): its words with `{weekday}` left in, and the weekday.
 */
export const dayParts = (date: CalendarDate) => ({
  words: t('forecast.day', { date: formatDayMonth(date) }),
  weekday: t(`weekdayLong.${weekdayOf(date)}`),
});

/**
 * The month of `date` under a year chart, where there is little room: `T11`; English names it
 * short, `Nov` (golden so-va-tien-te.md §7 Y13), as the period pill writes a month.
 */
export function monthMark(date: CalendarDate): string {
  const language = appLanguage();
  const month =
    language === 'vi'
      ? date.month
      : formatPeriodIn(periodOf('month', date), language, 'narrow').split(' ')[0]!;
  return t('overview.stages.yearMark', { month });
}

/**
 * Where a name of a period stands (golden so-va-tien-te.md §7): `wide`, the line under the name of
 * a screen, names the month in English; `narrow` writes it short, the other kinds in numbers.
 * Vietnamese is the same in both.
 */
export type Room = 'wide' | 'narrow';

/**
 * As the period picker names it: `Tháng 01/2027`, `Năm 2026`, other kinds by their dates; in English
 * `January 2027` where there is room, `Jan 2027` where there is little (Y10).
 */
export function periodName(period: Period, room: Room = 'narrow'): string {
  const value = formatPeriodIn(period, appLanguage(), room);
  if (period.kind === 'month') return t('period.monthLabel', { value });
  if (period.kind === 'year') return t('period.yearLabel', { value });
  return value;
}

/**
 * A period by what it is (mockup tong-quan.html, `longName`): `Tuần 09/11 – 15/11/2026`,
 * `Thứ Hai 09/11/2026`; a month, a year and a range as the picker names them. Where there is room,
 * English names the month: `Week 9 – 15 Nov 2026`, `Mon 9 Nov 2026` (`dateRead`).
 */
export function periodLongName(period: Period, room: Room = 'narrow'): string {
  if (period.kind === 'week') {
    return t('highlights.weekName', { value: formatPeriodIn(period, appLanguage(), room) });
  }
  if (period.kind === 'day') {
    return room === 'wide'
      ? dateRead(period.start)
      : dayText(period.start, formatDate(period.start));
  }
  return periodName(period, room);
}

/**
 * What the period on screen is compared with, as the lead number, the tiles and Điểm nhấn say it:
 * the `whole` period before by its name (`cả Tháng 09/2026`), else its days, their year only when
 * it differs from the period's.
 */
export function comparedText(window: Period, period: Period, whole: boolean): string {
  if (whole) return t('overview.wholePeriod', { period: periodLongName(window) });
  const sameYear = window.start.year === period.start.year && window.end.year === period.start.year;
  if (compareDates(window.start, window.end) === 0) {
    return sameYear ? formatDayMonth(window.start) : formatDate(window.start);
  }
  if (!sameYear) return formatPeriodValue(customPeriod(window.start, window.end));
  return t('sep.range', { from: formatDayMonth(window.start), to: formatDayMonth(window.end) });
}

/** Days the KPI are counted over (§4.1: up to today); null when the period has not started. */
export function countedWindow(period: Period, today: CalendarDate): Period | null {
  if (compareDates(today, period.start) < 0) return null;
  return compareDates(today, period.end) < 0 ? customPeriod(period.start, today) : period;
}

/** Where the period stands today, on the lead number (mockup `flagOf`): `MTD`, `kỳ đã qua`… */
export function periodFlag(period: Period, today: CalendarDate): string {
  if (compareDates(today, period.start) < 0) return t('overview.flag.notStarted');
  if (compareDates(today, period.end) > 0) return t('overview.flag.over');
  if (period.kind === 'month') return t('overview.flag.mtd');
  return t(period.kind === 'day' ? 'overview.flag.today' : 'overview.flag.toToday');
}

function notComparedReason(period: Period, today: CalendarDate): string {
  if (compareDates(today, period.start) < 0) return t('overview.notCompared.notStarted');
  if (period.kind === 'custom') return t('overview.notCompared.custom');
  return t('overview.notCompared.outOfRange', { from: MIN_YEAR, to: MAX_YEAR });
}

/**
 * Doanh số, the lead number, and the six tiles of `#tiles` for `period` and `scope` viewed on
 * `today` (spec Phase 4 §4.1, §4.2; Phase 6 §4.4): counted up to today, each against the previous
 * window when there is one (C01 – C11: the whole period before once this one is over), each with
 * how it is worked out or what it counts.
 */
export function kpiTiles(
  data: MetricsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): [lead: KpiTile, ...tiles: KpiTile[]] {
  const counted = countedWindow(period, today);
  const windows = comparisonWindows(period, today);
  const current = counted && periodMetrics(data, counted, scope);
  const previous = windows && periodMetrics(data, windows.previous, scope);
  const deltas = current && previous && metricDeltas(current, previous);
  const over = compareDates(today, period.end) > 0;
  const note = windows
    ? t('overview.comparedWith', { value: comparedText(windows.previous, period, over) })
    : notComparedReason(period, today);
  // The lead number says what the days before are (mockup `cmpText`): "cùng số ngày của tháng trước".
  const leadNote =
    windows && !over && period.kind !== 'custom'
      ? t(`overview.compared.${period.kind}`, {
          value: comparedText(windows.previous, period, false),
        })
      : note;
  const met =
    counted && appointmentCounts(data.appointments, counted, scope, data.people, today).met;
  /** What the metrics of the period give; null before it starts. */
  const of = <T>(read: (metrics: PeriodMetrics) => T): T | null => (current ? read(current) : null);
  const tile = (
    key: Exclude<KpiKey, RateKey>,
    kind: 'count' | 'money',
    metric: keyof PeriodMetrics & keyof MetricDeltas,
    formula: string | null,
    lead?: { readonly note: string; readonly strong: readonly string[] },
  ): KpiTile => {
    const amount = of((metrics) => metrics[metric]);
    const write = kind === 'money' ? formatAmountCompact : formatNumber;
    return {
      key,
      label: t(`overview.kpi.${key}`),
      kind,
      amount,
      negative: amount !== null && amount < 0,
      delta: deltas && delta(deltas[metric], write),
      note: lead?.note ?? note,
      formula,
      ...(lead && { strong: lead.strong }),
    };
  };
  const rate = (key: RateKey) => rateTile(RATES[key], current, previous, deltas, note);

  const fyp = of(({ issuedFyp, cancelledFyp }) => ({
    issued: formatAmountCompact(issuedFyp),
    cancelled: formatAmountCompact(cancelledFyp),
  }));
  return [
    tile('revenue', 'money', 'revenue', fyp && t('overview.formula.revenue', fyp), {
      note: leadNote,
      strong: fyp ? [fyp.issued, fyp.cancelled] : [],
    }),
    tile(
      'net',
      'count',
      'netCount',
      of(({ issuedCount, cancelledCount }) =>
        t('overview.formula.net', {
          issued: formatNumber(issuedCount),
          cancelled: formatNumber(cancelledCount),
        }),
      ),
    ),
    rate('cancelRate'),
    rate('closeRate'),
    tile('rf', 'count', 'rfCount', met === null ? null : t('overview.formula.rf', { met })),
    tile(
      'submitted',
      'count',
      'submittedCount',
      of(() => t('overview.formula.submitted')),
    ),
    tile(
      'caseSize',
      'money',
      'caseSize',
      of(({ submittedCount }) => t('overview.formula.caseSize', { policies: submittedCount })),
    ),
  ];
}

export type RateKey = 'cancelRate' | 'closeRate';

/** How a tile of a rate reads its rate, its change and its division, and why it may have none. */
interface RateSpec {
  readonly key: RateKey;
  readonly rate: (metrics: PeriodMetrics) => Rate | null;
  readonly points: (deltas: MetricDeltas) => number | null;
  /** Whether a rise is for the better: not for Tỷ lệ hủy (mockup `#tiles`). */
  readonly rise: 'good' | 'bad';
  readonly formula: (metrics: PeriodMetrics) => string;
  /** No denominator in the period, or in the window before: "không so". */
  readonly none: 'overview.noIssued' | 'overview.noRf';
  readonly noneBefore: 'overview.previousNoIssued' | 'overview.previousNoRf';
}

const RATES: Readonly<Record<RateKey, RateSpec>> = {
  cancelRate: {
    key: 'cancelRate',
    rate: (metrics) => metrics.cancelRate,
    points: (deltas) => deltas.cancelRatePoints,
    rise: 'bad',
    formula: ({ cancelledCount, issuedCount }) =>
      t('overview.formula.cancelRate', {
        cancelled: formatNumber(cancelledCount),
        issued: formatNumber(issuedCount),
      }),
    none: 'overview.noIssued',
    noneBefore: 'overview.previousNoIssued',
  },
  closeRate: {
    key: 'closeRate',
    rate: (metrics) => metrics.closeRate,
    points: (deltas) => deltas.closeRatePoints,
    rise: 'good',
    formula: ({ issuedCount, rfCount }) =>
      t('overview.formula', { issued: formatNumber(issuedCount), count: rfCount }),
    none: 'overview.noRf',
    noneBefore: 'overview.previousNoRf',
  },
};

/**
 * Tỷ lệ hủy or Tỷ lệ chốt, in percent, its change in points; "—" with nothing to divide by, the
 * division still written (mockup `#tiles`: "1 hủy ÷ 0 phát hành") and the reason it is not compared.
 */
function rateTile(
  spec: RateSpec,
  current: PeriodMetrics | null,
  previous: PeriodMetrics | null,
  deltas: MetricDeltas | null,
  comparedNote: string,
): KpiTile {
  const rate = current && spec.rate(current);
  const base = {
    key: spec.key,
    label: t(`overview.kpi.${spec.key}`),
    kind: 'percent',
    negative: false,
    formula: current && spec.formula(current),
  } as const;
  if (!rate) {
    const note = current && previous ? t(spec.none) : comparedNote;
    return { ...base, amount: null, delta: null, note };
  }
  const points = deltas && spec.points(deltas);
  const amount = closeRatePercent(rate);
  return {
    ...base,
    amount,
    delta: points === null ? null : pointsDelta(points, spec.rise),
    note: previous && !spec.rate(previous) ? t(spec.noneBefore) : comparedNote,
  };
}

/** The period and scope the numbers on screen are for (mockup 1a–1c), as the screen names them. */
export interface ViewingText {
  readonly period: string;
  /** A month in progress, its last day included, is counted month to date (§4.2 C02). */
  readonly mtd: boolean;
  /** Between the period and the scope: the days counted of a month or year in progress (Báo
   *  cáo), where the period stands (Tổng quan); null with nothing to say. */
  readonly range: string | null;
  readonly scope: string;
}

/**
 * The period and the scope viewed: `wide` for the line under the name of a screen, `narrow` (the
 * Excel file) keeps the numbers of the days counted.
 */
export function viewingText(
  { period, scope }: PeriodScope,
  today: CalendarDate,
  people: readonly Person[],
  teams: readonly Team[],
  room: Room = 'narrow',
): ViewingText {
  const inProgress =
    (period.kind === 'month' || period.kind === 'year') &&
    compareDates(period.start, today) <= 0 &&
    compareDates(today, period.end) <= 0;
  return {
    period: periodName(period, room),
    mtd: inProgress && period.kind === 'month',
    range: inProgress
      ? formatPeriodIn(customPeriod(period.start, today), appLanguage(), room)
      : null,
    scope: scopeName(scope, teams, people),
  };
}

/**
 * What the line under the name of Tổng quan says (mockup tong-quan.html `subLine`): a month in
 * progress as Báo cáo says it, its days counted; any other period by what it is
 * (`periodLongName`), then where it stands: counted to today, over, not started.
 */
export function overviewViewing(
  selection: PeriodScope,
  today: CalendarDate,
  people: readonly Person[],
  teams: readonly Team[],
): ViewingText {
  const viewing = viewingText(selection, today, people, teams, 'wide');
  if (viewing.mtd) return viewing;
  const { period } = selection;
  const counting = period.kind !== 'day' && isInPeriod(today, period);
  return {
    ...viewing,
    period: periodLongName(period, 'wide'),
    range: counting
      ? t('overview.toToday', { date: formatDayMonthIn(today, appLanguage()) })
      : periodFlag(period, today),
  };
}

/**
 * The line under the name of Tổng quan and Báo cáo, on the toolbar (mockup app-shell.html
 * `#toolbar`): the period, the days counted while it is in progress, the scope.
 */
export const viewingLine = ({ period, mtd, range, scope }: ViewingText): string =>
  joinParts([period, ...(range ? [mtd ? t('overview.mtdRange', { range }) : range] : []), scope]);

/** The live tables that tell whether the data holds anything (`isBlankData`). */
export interface LiveRows {
  readonly teams: readonly unknown[];
  readonly people: readonly unknown[];
  readonly customers: readonly unknown[];
  readonly appointments: readonly unknown[];
  readonly policies: readonly unknown[];
}

/**
 * Blank data, as the setup's "Trắng" opens it: no record at all, live or in Thùng rác (`trashed`,
 * the count of its rows, read only when nothing is live). A BD with no team, or a team just
 * deleted, is data: Tổng quan then shows as usual, not "Chưa có dữ liệu" (review of PR 1885).
 * Each table is read only while those before it are empty.
 */
export const isBlankData = (rows: LiveRows, trashed: () => number): boolean =>
  rows.teams.length === 0 &&
  rows.people.length === 0 &&
  rows.customers.length === 0 &&
  rows.appointments.length === 0 &&
  rows.policies.length === 0 &&
  trashed() === 0;
