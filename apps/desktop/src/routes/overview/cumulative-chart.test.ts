import { calendarDate, customPeriod, periodOf, type Period } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { CUMULATIVE_PALETTE, cumulativeChartOption } from './cumulative-chart';
import type { CumulativeView } from './cumulative-view';

const d = (day: number, month: number) => calendarDate(2026, month, day);
const NOVEMBER = periodOf('month', d(1, 11));
const MILLION = 1_000_000;

/** A period with three days counted, two more expected, and a period before a day longer. */
const view = (
  period: Period,
  days: number,
  over: Partial<CumulativeView> = {},
): CumulativeView => ({
  start: period.start,
  length: days + 1,
  current: [100 * MILLION, 100 * MILLION, 250 * MILLION],
  expected: [250 * MILLION, 250 * MILLION, 400 * MILLION],
  previous: {
    start: calendarDate(2026, 10, 1),
    values: Array.from({ length: days + 1 }, (_, day) => day * 10 * MILLION),
  },
  names: { current: 'Tháng này', previous: 'Tháng <trước>' },
  pin: { text: 'Dự kiến cuối tháng', amount: '400 tr' },
  label: '',
  numbers: '',
  ...over,
});

interface Point {
  value: number;
  symbol?: string;
  label?: { align: string; formatter: () => string };
}
interface Series {
  id: string;
  showAllSymbol?: boolean;
  data: (number | Point | null)[];
}
interface Axis {
  data: string[];
  axisLabel: { interval: (index: number, value: string) => boolean };
}
const seriesOf = (shown: CumulativeView, period = NOVEMBER) =>
  Object.fromEntries(
    (cumulativeChartOption(shown, period).series as Series[]).map((s) => [s.id, s.data]),
  );
const labelsOf = (period: Period, days: number) => {
  const axis = cumulativeChartOption(view(period, days), period).xAxis as Axis;
  return axis.data.filter((label, index) => axis.axisLabel.interval(index, label));
};
const tipOf = (shown: CumulativeView, dataIndex: number, period = NOVEMBER) => {
  const { formatter } = cumulativeChartOption(shown, period).tooltip as {
    formatter: (params: unknown) => string;
  };
  return formatter([{ dataIndex }]);
};

describe('cumulativeChartOption', () => {
  it('draws the period before whole, this one to today with a dot there, what is expected from that dot', () => {
    const series = seriesOf(view(NOVEMBER, 30));

    expect(Object.keys(series)).toEqual(['previous', 'current', 'expected', 'end']);
    expect(CUMULATIVE_PALETTE).toHaveLength(4);
    expect(series.previous).toHaveLength(31);
    expect(series.previous![30]).toBe(300 * MILLION);
    expect(series.current!.slice(0, 4)).toEqual([
      100 * MILLION,
      100 * MILLION,
      { value: 250 * MILLION, symbol: 'circle', symbolSize: 9 },
      null,
    ]);
    expect(series.expected!.slice(0, 6)).toEqual([
      null,
      null,
      250 * MILLION,
      250 * MILLION,
      400 * MILLION,
      null,
    ]);
    // The last point expected alone, hollow, with its label.
    const end = series.end!.map((point, index) => (point === null ? null : index));
    expect(end.filter((index) => index !== null)).toEqual([4]);
    expect((series.end![4] as Point).label!.formatter()).toBe('Dự kiến cuối tháng {b|400 tr}');
  });

  // A year labels the 15th of each month only, and a line of that many days draws a point only
  // where the axis has a label (review of PR 1664): the two points drawn are asked for outright.
  it('draws the dot of today and the last point expected whatever day the axis labels', () => {
    const series = cumulativeChartOption(view(NOVEMBER, 30), NOVEMBER).series as Series[];

    expect(Object.fromEntries(series.map((s) => [s.id, s.showAllSymbol]))).toEqual({
      previous: undefined,
      current: true,
      expected: undefined,
      end: true,
    });
  });

  it('writes the label of the last point expected towards the middle of the chart', () => {
    const align = (shown: CumulativeView) =>
      (seriesOf(shown).end!.find((point) => point !== null) as Point).label!.align;

    // The last point on day 5 of 31 (a year viewed in January): the label runs to its right.
    expect(align(view(NOVEMBER, 30))).toBe('left');
    // On the last day of the month: to its left.
    const late = Array.from({ length: 29 }, () => 100 * MILLION);
    expect(align(view(NOVEMBER, 30, { current: late }))).toBe('right');
  });

  it('leaves out what is not there: nothing expected, no period before', () => {
    const series = seriesOf(view(NOVEMBER, 29, { expected: null, pin: null, previous: null }));

    expect(series.expected!.every((point) => point === null)).toBe(true);
    expect(series.end!.every((point) => point === null)).toBe(true);
    expect(series.previous!.every((point) => point === null)).toBe(true);
    expect(series.current).toHaveLength(30);
  });

  it('labels a week by its days, a month every fifth day, a year by its months, a range by its dates', () => {
    expect(labelsOf(periodOf('week', d(10, 11)), 6)).toEqual([
      'T2',
      'T3',
      'T4',
      'T5',
      'T6',
      'T7',
      'CN',
    ]);
    // 31 days on the axis for the period before: the 31st has no label of November.
    expect(labelsOf(NOVEMBER, 30)).toEqual(['01', '05', '10', '15', '20', '25', '30']);
    expect(labelsOf(periodOf('year', d(1, 1)), 364)).toEqual(
      Array.from({ length: 12 }, (_, month) => `T${month + 1}`),
    );
    expect(labelsOf(customPeriod(d(28, 10), d(2, 11)), 5)).toEqual([
      '28/10',
      '29/10',
      '30/10',
      '31/10',
      '01/11',
      '02/11',
    ]);
    expect(labelsOf(customPeriod(d(25, 9), d(24, 11)), 60)).toEqual([
      '01/10',
      '10/10',
      '20/10',
      '01/11',
      '10/11',
      '20/11',
    ]);
  });

  it('says the day under the pointer: this period or what is expected, then the period before, escaped', () => {
    const shown = view(NOVEMBER, 30);

    expect(tipOf(shown, 1)).toBe(
      '<b>Thứ Hai 02/11</b><div>Tháng này: <b>100 tr</b></div>' +
        '<div>Tháng &lt;trước&gt; (02/10): 10 tr</div>',
    );
    // Today is said as this period, the days after it as what is expected.
    expect(tipOf(shown, 2)).toContain('Tháng này: <b>250 tr</b>');
    expect(tipOf(shown, 4)).toContain('<div>Dự kiến: <b>400 tr</b></div>');
    // Past the last day expected: the period before alone; past November: its own day.
    expect(tipOf(shown, 10)).toBe(
      '<b>Thứ Tư 11/11</b><div>Tháng &lt;trước&gt; (11/10): 100 tr</div>',
    );
    expect(tipOf(shown, 30)).toBe('<b>Thứ Bảy 31/10</b><div>Tháng &lt;trước&gt;: 300 tr</div>');
    expect(tipOf(view(NOVEMBER, 29, { previous: null }), 20)).toBe('');
  });

  it('writes the axis of amounts in the compact form', () => {
    const { axisLabel } = cumulativeChartOption(view(NOVEMBER, 30), NOVEMBER).yAxis as {
      axisLabel: { formatter: (value: number) => string };
    };

    expect(axisLabel.formatter(1_500 * MILLION)).toBe('1.5 tỷ');
    // A mark the chart puts between two whole amounts is no amount: it is written rounded.
    expect(axisLabel.formatter(0.3)).toBe('0 VNĐ');
  });

  // With every point at 0 the chart still marks 0 and 1 (review notes, T-588): 1 VNĐ is no number
  // of the data, so only 0 is written.
  it('writes only the mark 0 when every point of every line is 0', () => {
    const formatterOf = (shown: CumulativeView) =>
      (
        cumulativeChartOption(shown, NOVEMBER).yAxis as {
          axisLabel: { formatter: (value: number) => string };
        }
      ).axisLabel.formatter;
    const zeros = (days: number) => Array.from({ length: days }, () => 0);
    const flat = formatterOf(
      view(NOVEMBER, 30, {
        current: zeros(3),
        expected: zeros(3),
        previous: { start: calendarDate(2026, 10, 1), values: zeros(31) },
      }),
    );

    expect(flat(0)).toBe('0 VNĐ');
    expect(flat(1)).toBe('');
    // One line with a number is enough for the marks to be written.
    const previousOnly = formatterOf(view(NOVEMBER, 30, { current: zeros(3), expected: null }));
    expect(previousOnly(100 * MILLION)).toBe('100 tr');
  });
});
