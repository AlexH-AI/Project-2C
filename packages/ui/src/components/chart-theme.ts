/** Reads one CSS custom property, e.g. `--accent` (in the app: getComputedStyle). */
type TokenReader = (name: string) => string;

/** Series colours in order (ADR-0013): the accent first, then the stage colours. */
export const SERIES_TOKENS = [
  '--accent',
  '--n3',
  '--n2',
  '--n1',
  '--submitted',
  '--on-hold',
  '--n4',
] as const;

/**
 * ECharts theme built from the ADR-0013 tokens, so charts follow the app's colours and font; series
 * take the `palette` colours in order.
 */
export function chartTheme(readToken: TokenReader, palette: readonly string[] = SERIES_TOKENS) {
  const token = (name: string) => readToken(name).trim();
  const text2 = token('--text-2');
  const text3 = token('--text-3');
  const border = token('--border');
  const borderStrong = token('--border-strong');

  const axis = {
    axisLine: { lineStyle: { color: borderStrong } },
    axisTick: { lineStyle: { color: borderStrong } },
    axisLabel: { color: text3 },
    splitLine: { lineStyle: { color: border } },
  };

  return {
    color: palette.map(token),
    backgroundColor: 'transparent',
    textStyle: {
      color: text2,
      fontFamily: token('--font-ui'),
      fontSize: Number.parseFloat(token('--fs-xs')),
    },
    legend: { textStyle: { color: text2 } },
    // A label formatted `{today|…}` marks the column of today, as the calendars do.
    categoryAxis: {
      ...axis,
      axisLabel: {
        ...axis.axisLabel,
        rich: { today: { color: token('--date-today'), fontWeight: 700 } },
      },
    },
    valueAxis: axis,
    // A line (the cumulative line of Tổng quan): a dot on it is rimmed in the page colour, and a
    // label by a point is a small pill, a number marked `{b|…}` in the text colour, bold.
    line: {
      itemStyle: { borderColor: token('--bg-0'), borderWidth: 2 },
      label: {
        color: text2,
        backgroundColor: token('--bg-2'),
        borderColor: borderStrong,
        borderWidth: 1,
        borderRadius: 8,
        padding: [3, 9],
        rich: { b: { color: token('--text'), fontWeight: 650 } },
      },
    },
    // A tooltip stays in the box of its chart, and a name with no space breaks inside it instead
    // of running out of the window (DR6-183). It moves to its new place at once, as the pointer
    // does: ECharts slides it there over 0.4 s otherwise, a CSS transition that "Giảm chuyển động"
    // does not stop (mockup chuyen-dong.html `#where`, "Rê chuột").
    tooltip: {
      confine: true,
      transitionDuration: 0,
      extraCssText: 'white-space: normal; overflow-wrap: anywhere;',
      backgroundColor: token('--bg-2'),
      borderColor: borderStrong,
      textStyle: { color: token('--text') },
    },
  };
}
