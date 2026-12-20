import { describe, expect, it } from 'vitest';
import { stageChartOption, stageChartSummary, stageChartTable, stagePalette } from './stage-chart';
import type { StageChart } from './stage-view';

const CHART: StageChart = {
  columns: [
    {
      label: 'T2 12',
      title: '12/10/2026 · cuối ngày',
      values: { N4: 1200, N3: 3, N2: 2, N1: 1 },
      today: false,
    },
    { label: 'T3 13', title: '13/10/2026 · cuối ngày', values: null, today: false },
  ],
};

interface Series {
  id?: string;
  name: string;
  stack: string;
  data: (number | null)[];
  itemStyle?: Record<string, unknown>;
}
interface YAxis {
  show?: boolean;
  max?: number;
}
interface XAxis {
  data: string[];
  axisTick: { show?: boolean };
  axisLabel: {
    formatter: (value: string, index: number) => string;
    interval: number | ((index: number) => boolean);
  };
}
const stagesOf = (series: Series[]) => series.filter((s) => s.id !== 'future');
const futureOf = (series: Series[]) => series.find((s) => s.id === 'future');
const column = (day: number, values: StageChart['columns'][number]['values'], today = false) => ({
  label: String(day).padStart(2, '0'),
  title: '',
  values,
  today,
});
const ONE = { N4: 1, N3: 1, N2: 1, N1: 1 };
type Formatter = (params: { dataIndex: number; seriesName: string; marker: string }[]) => string;

const ALL_SHOWN = ['N4', 'N3', 'N2', 'N1'] as const;
const tooltipOf = (shown: readonly ('N4' | 'N3' | 'N2' | 'N1')[], dataIndex = 0, chart = CHART) => {
  const option = stageChartOption(chart, shown);
  const formatter = (option.tooltip as { formatter: Formatter }).formatter;
  return formatter(shown.map((name) => ({ dataIndex, seriesName: name, marker: `[${name}]` })));
};

describe('stageChartOption', () => {
  it('stacks N1 against the axis and N4 on top, a mark after today left empty', () => {
    const option = stageChartOption(CHART, ALL_SHOWN);
    const series = stagesOf(option.series as Series[]);

    expect(series.map((s) => s.name)).toEqual(['N1', 'N2', 'N3', 'N4']);
    expect(new Set(series.map((s) => s.stack)).size).toBe(1);
    expect(series[3]!.data).toEqual([1200, null]);
    expect((option.xAxis as { data: string[] }).data).toEqual(['T2 12', 'T3 13']);
  });

  it('leaves out the stages hidden, keeping the colours of the others', () => {
    const shown = ['N3', 'N1'] as const;
    const series = stagesOf(stageChartOption(CHART, shown).series as Series[]);

    expect(series.map((s) => s.name)).toEqual(['N1', 'N3']);
    expect(stagePalette(shown)).toEqual(['--n1', '--n3', '--border-strong']);
    expect(stagePalette(ALL_SHOWN)).toEqual(['--n1', '--n2', '--n3', '--n4', '--border-strong']);
  });

  // Mockup tong-quan.html `#blocks` (`.cols`): the columns stand on the axis alone, no numbers
  // beside them, no lines across them, no tick under them.
  it('draws no value axis, no line across the chart and no tick on the axis', () => {
    const option = stageChartOption(CHART, ALL_SHOWN);

    expect((option.yAxis as YAxis).show).toBe(false);
    expect((option.xAxis as XAxis).axisTick.show).toBe(false);
  });

  // Mockup tong-quan.html `#blocks` (`.col.none`): a mark after today is an empty column outlined
  // in dashes, as tall as the chart, which the tallest column of the stages shown fills.
  it('leaves each mark after today an empty dashed column as tall as the chart, whatever is hidden', () => {
    const cases = [
      [ALL_SHOWN, 1206],
      [['N3', 'N2', 'N1'] as const, 6],
      [[] as const, 1],
    ] as const;
    for (const [shown, tallest] of cases) {
      const option = stageChartOption(CHART, shown);
      const series = option.series as Series[];
      const future = futureOf(series)!;

      expect((option.yAxis as YAxis).max).toBe(tallest);
      // Last series, so it takes the last palette colour (--border-strong) for its outline.
      expect(series.at(-1)).toBe(future);
      expect(future.stack).toBe('stages');
      expect(future.data).toEqual([null, tallest]);
      expect(future.itemStyle).toMatchObject({
        color: 'transparent',
        borderColor: 'auto',
        borderType: 'dashed',
      });
    }
  });

  it('is as tall as one customer while no mark has any, every column after today', () => {
    const empty = { N4: 0, N3: 0, N2: 0, N1: 0 };
    const option = stageChartOption(
      { columns: [column(1, empty, true), column(2, null)] },
      ALL_SHOWN,
    );

    expect((option.yAxis as YAxis).max).toBe(1);
    expect(futureOf(option.series as Series[])!.data).toEqual([null, 1]);
  });

  it('sets the label of the mark holding today in the today style', () => {
    const chart: StageChart = { ...CHART, columns: [column(1, ONE), column(2, ONE, true)] };
    const { formatter } = (stageChartOption(chart, ALL_SHOWN).xAxis as XAxis).axisLabel;

    expect(formatter('01', 0)).toBe('01');
    expect(formatter('02', 1)).toBe('{today|02}');
  });

  it('labels every mark of a short chart', () => {
    const { interval } = (stageChartOption(CHART, ALL_SHOWN).xAxis as XAxis).axisLabel;
    expect(interval).toBe(0);
  });

  it('labels a month on its 1st, every 5th, its last day and today, not beside today', () => {
    const days = (today: number) =>
      Array.from({ length: 31 }, (_, index) => column(index + 1, ONE, index + 1 === today));
    const shownDays = (today: number) => {
      const chart = { ...CHART, columns: days(today) };
      const { interval } = (stageChartOption(chart, ALL_SHOWN).xAxis as XAxis).axisLabel;
      const show = interval as (index: number) => boolean;
      return chart.columns.flatMap((_, index) => (show(index) ? [index + 1] : []));
    };

    expect(shownDays(15)).toEqual([1, 5, 10, 15, 20, 25, 31]);
    expect(shownDays(12)).toEqual([1, 5, 10, 12, 15, 20, 25, 31]);
    // Today beside a labelled day: that day gives way.
    expect(shownDays(11)).toEqual([1, 5, 11, 15, 20, 25, 31]);
    expect(shownDays(30)).toEqual([1, 5, 10, 15, 20, 25, 30]);
  });

  it('lists N4 to N1 and their total in the tooltip, under the day', () => {
    const tooltip = tooltipOf(ALL_SHOWN);

    expect(tooltip).toContain('12/10/2026 · cuối ngày');
    expect(tooltip.indexOf('[N4]')).toBeLessThan(tooltip.indexOf('[N1]'));
    expect(tooltip).toContain('1,200');
    expect(tooltip).toContain('Tổng');
    expect(tooltip).toContain('1,206');
  });

  it('adds up only the stages shown', () => {
    const tooltip = tooltipOf(['N3', 'N2']);
    expect(tooltip).not.toContain('[N4]');
    expect(tooltip).toContain('Tổng');
    expect(tooltip).toMatch(/Tổng.*\b5\b/s);
  });

  it('shows its heading as text, never as HTML (F-18)', () => {
    const title = '<b>Ngày</b> & <img src=x onerror=alert(1)>';
    const tooltip = tooltipOf(ALL_SHOWN, 0, { columns: [{ ...CHART.columns[0]!, title }] });

    expect(tooltip).toContain('&lt;b&gt;Ngày&lt;/b&gt; &amp; &lt;img src=x onerror=alert(1)&gt;');
    expect(tooltip).not.toContain('<b>Ngày');
    expect(tooltip).not.toContain('<img');
  });

  it('heads a mark after today with its day alone', () => {
    const tooltip = tooltipOf(ALL_SHOWN, 1);
    expect(tooltip).toContain('13/10/2026 · cuối ngày');
    expect(tooltip).not.toContain('Tổng');
  });
});

describe('stageChartTable', () => {
  it('gives each mark a row of the stages shown, top first, and their total (P8)', () => {
    const table = stageChartTable(CHART, ALL_SHOWN);

    expect(table.head).toEqual(['Ngày', 'N4', 'N3', 'N2', 'N1', 'Tổng']);
    expect(table.rows).toEqual([
      { title: '12/10/2026 · cuối ngày', cells: ['1,200', '3', '2', '1', '1,206'] },
      { title: '13/10/2026 · cuối ngày', cells: ['—', '—', '—', '—', '—'] },
    ]);
  });

  it('leaves out the stages hidden, as the chart and its tooltip do', () => {
    const table = stageChartTable(CHART, ['N3', 'N1']);

    expect(table.head).toEqual(['Ngày', 'N3', 'N1', 'Tổng']);
    expect(table.rows[0]!.cells).toEqual(['3', '1', '4']);
  });
});

// Owner 26/10/2026 (review of PR 841): what describes the chart, short enough to be read whole.
describe('stageChartSummary', () => {
  it('says the last mark with numbers as its row of the table does, then where the table is', () => {
    expect(stageChartSummary(CHART, ALL_SHOWN)).toBe(
      '12/10/2026 · cuối ngày: N4 1,200 · N3 3 · N2 2 · N1 1 · Tổng 1,206. Số liệu từng mốc ở bảng ngay sau.',
    );
    const [first, second] = CHART.columns;
    const later = { ...CHART, columns: [second!, { ...first!, title: '14/10/2026 · cuối ngày' }] };
    expect(stageChartSummary(later, ALL_SHOWN)).toMatch(/^14\/10\/2026 · cuối ngày: N4 1,200 /);
  });

  it('says the stages shown only, as the table does', () => {
    expect(stageChartSummary(CHART, ['N3', 'N1'])).toBe(
      '12/10/2026 · cuối ngày: N3 3 · N1 1 · Tổng 4. Số liệu từng mốc ở bảng ngay sau.',
    );
  });

  it('says nothing while no mark has numbers: the chart reads "Kỳ chưa bắt đầu" then', () => {
    expect(stageChartSummary({ ...CHART, columns: [CHART.columns[1]!] }, ALL_SHOWN)).toBeNull();
  });
});
