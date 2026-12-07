import {
  addMoney,
  closeRatePercent,
  compareDates,
  customPeriod,
  formatDate,
  formatDayMonth,
  formatNumber,
  formatPercentage,
  formatPeriodValue,
  formatSignedNumber,
  periodMetricsByScope,
  previousWithData,
  teamStanding,
  type CalendarDate,
  type MetricsData,
  type Money,
  type Period,
  type Scope,
  type Team,
  type TeamStanding,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { scopeName } from '../../shell/scope';
import { formatAmountCompact } from '../money-view';
import { listed } from '../overview/highlight-text';
import {
  comparedText,
  countedWindow,
  percentText,
  delta,
  periodFlag,
  periodLongName,
  pointsDelta,
  type KpiDelta,
} from '../overview/overview-view';
import type { Headline, HeadlineFigure, LedgerData, LedgerRow, LedgerRows } from './ledger-view';
import type { ReportData, ReportRow } from './reports-view';
import { trendRows, type TrendRow } from './trend-view';

/** The sentence page 1 of Bản tin opens with; the Excel file writes its text plain. */
export interface BriefHeadline {
  readonly text: string;
  /** The numbers the screen writes bold, in their order (`strongParts`). */
  readonly strong: readonly string[];
  /** Doanh số below 0: the screen writes the sentence red. */
  readonly negative: boolean;
}

const figureOf = (headline: Headline, key: HeadlineFigure['key']): HeadlineFigure =>
  headline.figures.find((figure) => figure.key === key)!;

/** `tăng 50 tr`, `giảm 1.2 điểm %`: the size of a change, written by `write`. */
const changeText = (change: number, write: (size: number) => string) =>
  t(change > 0 ? 'reports.brief.up' : 'reports.brief.down', { value: write(Math.abs(change)) });

/**
 * The days Bản tin compares the period with (`headline.compared`), when they have data: none for a
 * custom range, nor when they start before the first record (mockup `windows`: `prev.a >= FROM`),
 * as the days before the data were not counted ("không có dữ liệu của kỳ trước").
 */
export function previousWindow(data: MetricsData, headline: Headline): Period | null {
  return previousWithData(data, headline.compared);
}

/**
 * The sentence Bản tin opens with, from the four numbers of `headlineFigures` (mockup bao-cao.html
 * `#brief`, "Câu tóm tắt viết từ số": a fixed form for each case, no AI). Against the days before
 * (`previousWindow`) the change is money, those days written as the tiles of Tổng quan write them
 * (`comparedText`).
 */
export function briefHeadline(
  data: MetricsData,
  period: Period,
  today: CalendarDate,
  headline: Headline | null,
): BriefHeadline {
  const sentence = (text: string, strong: readonly string[] = [], negative = false) => ({
    text,
    strong,
    negative,
  });
  if (!headline) return sentence(t('reports.brief.notStarted'));
  const revenue = figureOf(headline, 'revenue');
  const [issued, cancelled] = figureOf(headline, 'netCount').formula;
  const value = revenue.value ?? 0;
  const amount = formatAmountCompact(value);
  if (value < 0) return sentence(t('reports.brief.negative', { amount }), [amount], true);
  if (issued === 0 && cancelled === 0) return sentence(t('reports.brief.nothing'));
  const previous = previousWindow(data, headline);
  if (!previous || revenue.change === null) return sentence(t('reports.brief.revenue', { amount }));
  const over = compareDates(today, period.end) > 0;
  const range = comparedText(previous, period, over);
  if (revenue.change === 0) return sentence(t('reports.brief.same', { amount, range }), [amount]);
  const diff = changeText(revenue.change, formatAmountCompact);
  return sentence(t('reports.brief.changed', { amount, diff, range }), [amount, diff]);
}

/** The team in front of the whole, or the rank of the team viewed (luật 6, `teamStanding`). */
function standingText(standing: TeamStanding, teams: readonly Team[]): string {
  if (standing.kind === 'rank') {
    return t('reports.brief.rank', { number: standing.rank, teams: standing.teams });
  }
  const names = standing.teamIds.map((id) => teams.find((team) => team.id === id)?.name ?? '');
  return t(names.length > 1 ? 'reports.brief.teamLead.level' : 'reports.brief.teamLead', {
    team: listed(names),
    amount: formatAmountCompact(standing.revenue),
  });
}

/**
 * Tỷ lệ hủy, and its change when `compared` (the days before have data, `previousWindow`) unless
 * it rounds to 0.0 points, as the tile writes it (`rateTile`).
 */
function cancelRateText({ value, change }: HeadlineFigure, compared: boolean): string {
  const rate = percentText(value ?? 0);
  if (!compared || change === null || formatPercentage(Math.abs(change)) === '0') {
    return t('reports.brief.cancelRate', { value: rate });
  }
  const points = (size: number) => t('overview.points', { value: formatPercentage(size) });
  return t('reports.brief.cancelRate.changed', { value: rate, diff: changeText(change, points) });
}

/**
 * The lead under the sentence (mockup `#brief`, "Đoạn dẫn"): four short sentences at most, in
 * this order, each left out when it has no number: the policies after those cancelled; the team in
 * front (a team: its rank; an RM: none); Tỷ lệ hủy and its change; Tỷ lệ chốt. Before the period
 * starts, when it starts and what Sổ số counts already.
 */
export function briefLead(
  data: ReportData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
  headline: Headline | null,
): string[] {
  const counted = countedWindow(period, today);
  if (!headline || !counted) {
    const params = { period: periodLongName(period), date: formatDate(period.start) };
    return [t('reports.brief.lead.notStarted', params)];
  }
  const [issued, cancelled] = figureOf(headline, 'netCount').formula;
  const net = issued - cancelled;
  // An RM has no team sentence: skip the pass over the records.
  const standing =
    scope.kind !== 'rm' && teamStanding(data.teams, scope, periodMetricsByScope(data, counted));
  const cancelRate = figureOf(headline, 'cancelRate');
  const closeRate = figureOf(headline, 'closeRate').value;
  const sentences = [
    net < 0
      ? t('reports.brief.netBelow', {
          number: formatSignedNumber(net),
          issued: formatNumber(issued),
          cancelled: formatNumber(cancelled),
        })
      : cancelled > 0
        ? t('reports.brief.netAfter', {
            number: formatNumber(net),
            cancelled: formatNumber(cancelled),
          })
        : issued > 0 && t('reports.brief.issuedOnly', { count: issued }),
    standing && standingText(standing, data.teams),
    cancelRate.value !== null
      ? cancelRateText(cancelRate, previousWindow(data, headline) !== null)
      : cancelled > 0 && t('reports.brief.cancelRate.none'),
    closeRate !== null && t('reports.brief.closeRate', { value: percentText(closeRate) }),
  ];
  return sentences.filter((sentence): sentence is string => !!sentence);
}

/**
 * The four numbers as Bản tin writes them: no change where the days before are not compared
 * (`previousWindow`), as the sentence and the lead say (review of PR 1720).
 */
export function comparedHeadline(data: MetricsData, headline: Headline | null): Headline | null {
  if (!headline?.compared || previousWindow(data, headline)) return headline;
  return {
    compared: null,
    figures: headline.figures.map((figure) => ({ ...figure, change: null })),
  };
}

/**
 * The change of a number of page 1, written by the very functions of the tiles of Tổng quan
 * (`delta`, `pointsDelta`): a rise is for the better, but for Tỷ lệ hủy; null when not compared.
 */
export function figureChange({ key, change }: HeadlineFigure): KpiDelta | null {
  if (change === null) return null;
  if (key === 'revenue') return delta(change, formatAmountCompact);
  if (key === 'netCount') return delta(change, formatNumber);
  return pointsDelta(change, key === 'cancelRate' ? 'bad' : 'good');
}

/** Under each of the four numbers how it is worked out, in the words of the tiles of Tổng quan. */
export function figureFormula({ key, formula: [a, b] }: HeadlineFigure): string {
  if (key === 'revenue') {
    return t('overview.formula.revenue', {
      issued: formatAmountCompact(a),
      cancelled: formatAmountCompact(b),
    });
  }
  if (key === 'closeRate') return t('overview.formula', { issued: formatNumber(a), count: b });
  const [x, y] = [formatNumber(a), formatNumber(b)];
  return key === 'netCount'
    ? t('overview.formula.net', { issued: x, cancelled: y })
    : t('overview.formula.cancelRate', { cancelled: x, issued: y });
}

/**
 * The line under the four numbers: the days they are compared with (`comparedText`, the whole
 * period before once this one is over), or why they are not.
 */
export function comparedLine(headline: Headline, period: Period, today: CalendarDate): string {
  const previous = headline.compared?.previous;
  if (previous) {
    const range = comparedText(previous, period, compareDates(today, period.end) > 0);
    return t('reports.brief.compared', { range });
  }
  return t(period.kind === 'custom' ? 'overview.notCompared.custom' : 'reports.brief.notCompared');
}

/**
 * The pages of Bản tin, by period and scope (mockup `pagesOf`): 1 before the period starts; once
 * started, 3 for an RM (page 2 carries cancelled policies and activity) and 4 for Toàn bộ or a team.
 */
export function briefPageCount(period: Period, scope: Scope, today: CalendarDate): number {
  if (!countedWindow(period, today)) return 1;
  return scope.kind === 'rm' ? 3 : 4;
}

/** What the bars of page 1 are of: the teams, the RM of a team, or the marks of an RM. */
export type BarsBy = 'team' | 'rm' | 'day' | 'week' | 'month' | 'mark';

/** One bar: Doanh số kept, FYP hủy hatched, the rest of the scale empty. */
export interface BriefBar {
  readonly key: string;
  readonly name: string;
  readonly revenue: Money;
  readonly kept: Money;
  readonly cut: Money;
  readonly rest: Money;
}

export interface BriefBars {
  readonly by: BarsBy;
  readonly bars: readonly BriefBar[];
  /** A team of more RM than bars: how many more, and whether some of them sold (on page 2). */
  readonly more: { readonly count: number; readonly sold: boolean } | null;
}

const MARK_UNIT = {
  day: 'day',
  week: 'day',
  month: 'week',
  year: 'month',
  custom: 'mark',
} as const;

export type MarkUnit = (typeof MARK_UNIT)[keyof typeof MARK_UNIT];

/** The unit of a mark row on page 1 (mockup `firstOf`, `pagesOf`). */
export const briefMarkUnit = (period: Period): MarkUnit => MARK_UNIT[period.kind];
const RM_BARS = 6;

/**
 * "Doanh số theo team" of page 1 (mockup `barsHtml`), on one scale, the largest FYP of a bar: the
 * teams by name; a team, its RM with a policy in the period, the most Doanh số first, six at most;
 * an RM, the marks of the period begun. Below 0 all of FYP hủy is cancelled.
 */
export function briefBars({ byTeam, byMark }: LedgerRows, scope: Scope, period: Period): BriefBars {
  const fyp = (row: ReportRow) =>
    row.metrics ? Math.max(row.metrics.issuedFyp, row.metrics.cancelledFyp) : 0;
  let rows: readonly ReportRow[] = byMark;
  let more: BriefBars['more'] = null;
  if (scope.kind === 'all') rows = (byTeam ?? []).flatMap(({ team }) => (team ? [team] : []));
  if (scope.kind === 'team') {
    // Before the period starts no RM has a number, and none is said to be left out.
    const rms = (byTeam?.[0]?.rms ?? []).filter((row) => row.metrics);
    const sold = rms.filter((row) => fyp(row) > 0);
    sold.sort((a, b) => b.metrics!.revenue - a.metrics!.revenue);
    rows = sold.slice(0, RM_BARS);
    const count = rms.length - rows.length;
    more = count > 0 ? { count, sold: sold.length > RM_BARS } : null;
  }
  const begun = rows.filter((row) => row.metrics);
  const scale = Math.max(0, ...begun.map(fyp));
  const bars = begun.map(({ key, name, metrics }) => {
    const { revenue, issuedFyp, cancelledFyp } = metrics!;
    const kept = Math.max(revenue, 0);
    const cut = revenue < 0 ? cancelledFyp : Math.min(cancelledFyp, issuedFyp);
    const rest = Math.max(addMoney(addMoney(scale, -kept), -cut), 0);
    return { key, name, revenue, kept, cut, rest };
  });
  const by = scope.kind === 'rm' ? MARK_UNIT[period.kind] : scope.kind === 'all' ? 'team' : 'rm';
  return { by, bars, more };
}

/** The line of KPI tháng of page 1, what was done of it: its words and the share filled. */
export interface BriefGoal {
  readonly target: string;
  readonly reached: string;
  /** Of the bar, 0 to 1. */
  readonly share: number;
  /** `còn 620 tr`, `thiếu 620 tr` once the month is over, `vượt 80 tr`, `đúng KPI`. */
  readonly tail: string;
  /**
   * What of `tail` is written bold (mockup `goalLine`): the amount below the KPI ("còn", "thiếu"),
   * all of it at or above.
   */
  readonly bold: string;
  /** At or above the KPI: in the colour of success. */
  readonly ok: boolean;
}

/**
 * KPI tháng of Tổng (ADR-0011 phụ lục đợt e, mockup `goalLine`): in a Month, outside the RM scope,
 * with the KPI of every team set; what was done of it, never a forecast; null otherwise.
 */
export function briefGoal(
  { target, metrics }: LedgerRow,
  period: Period,
  today: CalendarDate,
): BriefGoal | null {
  if (target === null || !metrics) return null;
  const { revenue } = metrics;
  const gap = formatAmountCompact(Math.abs(addMoney(revenue, -target)));
  const over = compareDates(today, period.end) > 0;
  const tail =
    revenue > target
      ? t('forecast.gap.over', { amount: gap })
      : revenue < target
        ? t(over ? 'highlights.target.short' : 'reports.brief.goal.left', { amount: gap })
        : t('reports.brief.goal.exact');
  const rate = { numerator: revenue, denominator: target };
  return {
    target: formatAmountCompact(target),
    reached: percentText(Math.max(0, closeRatePercent(rate))),
    share: Math.min(1, Math.max(0, revenue / target)),
    tail,
    bold: revenue >= target ? tail : gap,
    ok: revenue >= target,
  };
}

const span = (from: CalendarDate, to: CalendarDate) => formatPeriodValue(customPeriod(from, to));

/**
 * The days of the letterhead (mockup `whenOf`): those counted so far, then MTD or "tới hôm nay";
 * the whole period once it is over; a day by its name; the period, "chưa bắt đầu", before it starts.
 */
export function briefWhen(period: Period, today: CalendarDate): string {
  if (period.kind === 'day') return periodLongName(period);
  const whole = span(period.start, period.end);
  if (compareDates(today, period.start) < 0) return joinParts([whole, periodFlag(period, today)]);
  if (compareDates(today, period.end) > 0) return whole;
  const range = span(period.start, today);
  return t('reports.brief.when', { range, note: periodFlag(period, today) });
}

/** One column of the Xu hướng chart on the last page (mockup `trendHtml`). */
export interface BriefTrendColumn {
  readonly key: string;
  readonly label: string;
  readonly amount: string;
  /** Of the column's bar track, 0 to 1 (0 for negative or 0 Doanh số). */
  readonly share: number;
  readonly rest: number;
  readonly current: boolean;
  readonly untilToday: boolean;
  readonly negative: boolean;
}

/** Xu hướng on the last page of Bản tin: columns and six-row table (G3 đợt e điểm 5). */
export interface BriefTrend {
  readonly heading: string;
  readonly meta: string;
  readonly chartLabel: string;
  readonly firstColumn: string;
  readonly columns: readonly BriefTrendColumn[];
  readonly rows: readonly TrendRow[];
}

const trendShortLabel = (period: Period): string =>
  period.kind === 'week'
    ? t('sep.range', { from: formatDayMonth(period.start), to: formatDayMonth(period.end) })
    : formatPeriodValue(period);

/**
 * Xu hướng for the last page of Bản tin (mockup `trendHtml`, ý 35): null when `trendRows` is null
 * (day, custom) or has fewer than two periods (review of PR 1717), leaving definitions alone.
 */
export function briefTrend(
  data: LedgerData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): BriefTrend | null {
  if (period.kind !== 'week' && period.kind !== 'month' && period.kind !== 'year') return null;
  const rows = trendRows(data, period, scope, today);
  if (!rows || rows.length < 2) return null;
  const top = Math.max(0, ...rows.map((row) => row.metrics?.revenue ?? 0));
  const columns = rows.map((row): BriefTrendColumn => {
    const revenue = row.metrics?.revenue ?? null;
    const share = top > 0 && revenue !== null && revenue > 0 ? revenue / top : 0;
    return {
      key: row.key,
      label: trendShortLabel(row.period),
      amount: revenue === null ? t('overview.none') : formatAmountCompact(revenue),
      share,
      rest: 1 - share,
      current: row.current,
      untilToday: row.untilToday,
      negative: (revenue ?? 0) < 0,
    };
  });
  const running = t('overview.flag.toToday');
  const named = rows.map((row) => ({
    ...row,
    name: joinParts([row.name, row.untilToday && running]),
  }));
  return {
    heading: t('reports.brief.trend.title', { count: rows.length }),
    meta: joinParts([
      t(`reports.brief.trend.each.${period.kind}`),
      scopeName(scope, data.teams, data.people),
    ]),
    chartLabel: t('reports.brief.trend.chart', { count: rows.length }),
    firstColumn: t(`period.${period.kind}`),
    columns,
    rows: named,
  };
}

const DEFINITION_KEYS = [
  'net',
  'revenue',
  'cancelRate',
  'closeRate',
  'rf',
  'caseSize',
  'target',
  'compared',
] as const;

/** One metric and its definition, shared by the last page of Bản tin and the Định nghĩa sheet (E6a). */
export interface MetricDefinition {
  readonly key: (typeof DEFINITION_KEYS)[number];
  readonly term: string;
  readonly body: string;
}

/** Metric definitions (mockup `DEFS`, ADR-0007 and its appendices), read from i18n without UI. */
export const reportDefinitions = (): MetricDefinition[] =>
  DEFINITION_KEYS.map((key) => ({
    key,
    term: t(`reports.def.${key}.term`),
    body: t(`reports.def.${key}.body`),
  }));
