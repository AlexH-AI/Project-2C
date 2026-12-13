import {
  addDays,
  daysBetween,
  formatDayMonth,
  formatDayOfMonth,
  weekdayOf,
  type CalendarDate,
  type Money,
  type Period,
} from '@p2c/domain';
import { encodeHtml, type ChartOption } from '@p2c/ui';
import { t } from '../../i18n';
import { formatAmountCompact } from '../money-view';
import type { CumulativeView } from './cumulative-view';
import { dayText } from './overview-view';

/**
 * Colours of the series of `cumulativeChartOption`, as tokens: the period before, this one, what
 * is expected and its last point.
 */
export const CUMULATIVE_PALETTE = ['--text-2', '--accent', '--accent', '--accent'] as const;

/** The days of a month with a label (mockup `chartOf`), and those of a long custom range. */
const MONTH_DAYS = [1, 5, 10, 15, 20, 25, 30];
const RANGE_DAYS = [1, 10, 20];
/** A custom range of more days than this labels only some of them. */
const ALL_LABELS_MAX = 12;

/** What is written under a day of the axis, "" under most: `T2`, `05`, `T11`, `28/10`. */
function tick(date: CalendarDate, period: Period): string {
  switch (period.kind) {
    case 'week':
      return t(`weekday.${weekdayOf(date)}`);
    case 'month':
      return MONTH_DAYS.includes(date.day) ? formatDayOfMonth(date) : '';
    case 'year':
      return date.day === 15 ? t('overview.stages.yearMark', { month: date.month }) : '';
    default: {
      const all = daysBetween(period.start, period.end) < ALL_LABELS_MAX;
      return all || RANGE_DAYS.includes(date.day) ? formatDayMonth(date) : '';
    }
  }
}

const line = (text: string) => `<div>${text}</div>`;
const amount = (value: Money) => `<b>${formatAmountCompact(value)}</b>`;

/**
 * The cumulative line of Doanh số (mockup tong-quan.html `#hero`, ui2.css `.cum`): the period
 * before faint and whole, this one solid with a dot on its last day, what is expected dotted to a
 * hollow point with its label. Series colours come from `CUMULATIVE_PALETTE`; the colours of the
 * dot's rim and of the label from the theme of a line. The two points are drawn on whatever day
 * they fall (`showAllSymbol`): left to itself, a line of a year draws a point only on a day the
 * axis labels, the 15th of a month.
 */
export function cumulativeChartOption(view: CumulativeView, period: Period): ChartOption {
  const { current, expected, previous, names, pin } = view;
  const days = daysBetween(period.start, period.end) + 1;
  const today = current.length - 1;
  /** `values` from the day `from` on, the other days of the axis empty. */
  const spread = <T>(values: readonly T[], from = 0): (T | null)[] =>
    Array.from({ length: view.length }, (_, day) => values[day - from] ?? null);
  const end = expected && pin ? today + expected.length - 1 : -1;
  const pinText = pin ? `${pin.text} {b|${pin.amount}}` : '';
  // Towards the middle of the chart: a year viewed in January ends what is expected near the left.
  const pinAlign = end < view.length / 2 ? ('left' as const) : ('right' as const);
  const flat = [...current, ...(expected ?? []), ...(previous?.values ?? [])].every(
    (value) => value === 0,
  );

  return {
    grid: { left: 8, right: 12, top: 30, bottom: 4, containLabel: true },
    tooltip: {
      trigger: 'axis',
      // Text only, every string escaped (F-18).
      formatter: (params: unknown) => {
        const [first] = (Array.isArray(params) ? params : [params]) as { dataIndex: number }[];
        const day = first?.dataIndex ?? 0;
        const before = previous?.values[day];
        const beforeDate = previous && formatDayMonth(addDays(previous.start, day));
        const rows: string[] = [];
        if (day <= today) {
          rows.push(
            t('overview.cumulative.tip', {
              name: encodeHtml(names.current),
              value: amount(current[day]!),
            }),
          );
        } else if (expected && day <= end) {
          rows.push(
            t('overview.cumulative.tip', {
              name: t('overview.cumulative.expectedShort'),
              value: amount(expected[day - today]!),
            }),
          );
        }
        if (before !== undefined && names.previous !== null) {
          const name = encodeHtml(names.previous);
          const value = formatAmountCompact(before);
          rows.push(
            day < days
              ? t('overview.cumulative.tipBefore', { name, date: beforeDate ?? '', value })
              : t('overview.cumulative.tip', { name, value }),
          );
        }
        if (rows.length === 0) return '';
        // A day past the end of the period is a day of the longer period before.
        const date = day < days ? addDays(view.start, day) : addDays(previous!.start, day);
        return `<b>${dayText(date, formatDayMonth(date))}</b>${rows.map(line).join('')}`;
      },
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: spread(
        Array.from({ length: days }, (_, day) => tick(addDays(view.start, day), period)),
      ).map((label) => label ?? ''),
      axisTick: { show: false },
      axisLabel: { interval: (_index: number, value: string) => value !== '' },
    },
    yAxis: {
      type: 'value',
      splitNumber: 3,
      // Amounts are whole: a period with no Doanh số yet has no mark between 0 and 1. Its marks
      // are 0 and 1 still, and 1 VNĐ is no number of the data: only 0 is written.
      minInterval: 1,
      axisLabel: {
        formatter: (value: number) =>
          flat && value !== 0 ? '' : formatAmountCompact(Math.round(value)),
      },
    },
    series: [
      {
        type: 'line',
        id: 'previous',
        symbol: 'none',
        silent: true,
        lineStyle: { width: 1.5, opacity: 0.6 },
        data: spread(previous?.values ?? []),
      },
      {
        type: 'line',
        id: 'current',
        symbol: 'none',
        showAllSymbol: true,
        lineStyle: { width: 2.5 },
        areaStyle: { opacity: 0.14 },
        data: spread<Money | { value: Money; symbol: string; symbolSize: number }>(
          current.map((value, day) =>
            day === today ? { value, symbol: 'circle', symbolSize: 9 } : value,
          ),
        ),
      },
      {
        type: 'line',
        id: 'expected',
        symbol: 'none',
        silent: true,
        lineStyle: { width: 2, type: [1, 6], cap: 'round' },
        data: spread(expected ?? [], today),
      },
      // The last point expected: hollow, in the colour of its line, the label up and to its left.
      {
        type: 'line',
        id: 'end',
        symbol: 'circle',
        showAllSymbol: true,
        symbolSize: 8,
        silent: true,
        itemStyle: { color: 'transparent', borderColor: 'auto', borderWidth: 2 },
        data: spread(
          end < 0
            ? []
            : [
                {
                  value: expected!.at(-1)!,
                  label: {
                    show: true,
                    position: 'top' as const,
                    align: pinAlign,
                    distance: 10,
                    formatter: () => pinText,
                  },
                },
              ],
          end,
        ),
      },
    ],
  };
}
