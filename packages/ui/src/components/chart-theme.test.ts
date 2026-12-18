import { describe, expect, it } from 'vitest';
import { SERIES_TOKENS, chartTheme } from './chart-theme';

// Stand-in for getComputedStyle: every token resolves to a recognisable value.
const read = (name: string) => (name.startsWith('--fs-') ? '11' : `value${name}`);

describe('chartTheme', () => {
  it('colours series from the tokens, accent first', () => {
    expect(SERIES_TOKENS[0]).toBe('--accent');
    expect(chartTheme(read).color).toEqual(SERIES_TOKENS.map((name) => `value${name}`));
  });

  it('colours series from the palette given, in its order', () => {
    expect(chartTheme(read, ['--n1', '--n4']).color).toEqual(['value--n1', 'value--n4']);
  });

  it('draws text, axes and tooltips with token colours on a transparent background', () => {
    const theme = chartTheme(read);

    expect(theme.backgroundColor).toBe('transparent');
    expect(theme.textStyle).toEqual({
      color: 'value--text-2',
      fontFamily: 'value--font-ui',
      fontSize: 11,
    });
    expect(theme.legend.textStyle.color).toBe('value--text-2');
    expect(theme.categoryAxis.axisLine.lineStyle.color).toBe('value--border-strong');
    expect(theme.categoryAxis.axisLabel.color).toBe('value--text-3');
    expect(theme.valueAxis.splitLine.lineStyle.color).toBe('value--border');
    expect(theme.tooltip).toMatchObject({
      backgroundColor: 'value--bg-2',
      borderColor: 'value--border-strong',
      textStyle: { color: 'value--text' },
    });
  });

  it('keeps a tooltip in its chart, a name with no space broken inside it (DR6-183)', () => {
    const { tooltip } = chartTheme(read);

    expect(tooltip.confine).toBe(true);
    expect(tooltip.extraCssText).toContain('white-space: normal');
    expect(tooltip.extraCssText).toContain('overflow-wrap: anywhere');
  });

  // Mockup chuyen-dong.html `#where`: the label of the day follows the pointer with no delay. ECharts
  // slides a tooltip shown again to its new place over 0.4 s by default, a CSS transition that
  // neither `animation: false` nor "Giảm chuyển động" stops (review notes, T-625).
  it('moves a tooltip to its new place at once, with no slide', () => {
    expect(chartTheme(read).tooltip.transitionDuration).toBe(0);
  });

  it('offers a `today` style for category labels: the date-today colour, bold', () => {
    expect(chartTheme(read).categoryAxis.axisLabel.rich.today).toEqual({
      color: 'value--date-today',
      fontWeight: 700,
    });
  });

  it('ignores the whitespace getComputedStyle keeps around custom properties', () => {
    expect(chartTheme((name) => ` value${name} `).color[0]).toBe('value--accent');
  });

  it('rims the dot of a line in the page colour and writes its label as a small pill, the number bold', () => {
    const { line } = chartTheme(read);

    expect(line.itemStyle).toEqual({ borderColor: 'value--bg-0', borderWidth: 2 });
    expect(line.label).toMatchObject({
      color: 'value--text-2',
      backgroundColor: 'value--bg-2',
      borderColor: 'value--border-strong',
      rich: { b: { color: 'value--text', fontWeight: 650 } },
    });
  });
});
