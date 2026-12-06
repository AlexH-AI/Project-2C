import {
  compareDates,
  formatDate,
  formatNumber,
  formatPercentage,
  formatSignedNumber,
  periodMetricsByScope,
  teamStanding,
  type CalendarDate,
  type MetricsData,
  type Period,
  type Scope,
  type Team,
  type TeamStanding,
} from '@p2c/domain';
import { t } from '../../i18n';
import { formatAmountCompact } from '../money-view';
import {
  comparedText,
  countedWindow,
  percentText,
  periodLongName,
} from '../overview/overview-view';
import type { Headline, HeadlineFigure } from './ledger-view';
import type { ReportData } from './reports-view';
import { firstRecord } from './trend-view';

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
  const previous = headline.compared?.previous;
  const first = firstRecord(data);
  return previous && first && compareDates(previous.start, first) >= 0 ? previous : null;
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
  if (!previous || revenue.change === null) {
    return sentence(t('reports.brief.revenue', { amount }), [amount]);
  }
  const over = compareDates(today, period.end) > 0;
  const range = comparedText(previous, period, over);
  if (revenue.change === 0) return sentence(t('reports.brief.same', { amount, range }), [amount]);
  const diff = changeText(revenue.change, formatAmountCompact);
  return sentence(t('reports.brief.changed', { amount, diff, range }), [amount, diff]);
}

/** `Sao Mai`, `Sao Mai và Hừng Đông`, `Sao Mai, Hừng Đông và Bình Minh`. */
function listed(names: readonly string[]): string {
  const last = names.at(-1) ?? '';
  const list = names.slice(0, -1).join(t('sep.list'));
  return list ? t('highlights.and', { parts: list, name: last }) : last;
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
