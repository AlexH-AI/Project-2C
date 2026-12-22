import { useEffect, useRef, useState } from 'react';
import { format, init, use as registerModules, type ComposeOption } from 'echarts/core';
import { BarChart, LineChart, type BarSeriesOption, type LineSeriesOption } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  type GridComponentOption,
  type LegendComponentOption,
  type TooltipComponentOption,
} from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
import { SERIES_TOKENS, chartTheme } from './chart-theme';
import { cssTimeMs } from './css-time';
import { calmMotion } from './motion';

// Register only the ECharts modules in use (ADR-0014); add a chart type here when a screen needs it.
// Every chart is small and drawn in SVG; register CanvasRenderer once one has many points (ADR-0014).
registerModules([
  BarChart,
  LineChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  SVGRenderer,
]);

export type ChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TooltipComponentOption
>;

/**
 * Escapes text for the HTML of a tooltip or label formatter: every string from the database (team,
 * RM, customer names) goes through it (F-18).
 */
export const encodeHtml: (text: string) => string = format.encodeHTML;

/**
 * A chart of the first frame is drawn this long after it at the latest, when no frame is painted (a
 * page in the background, whose timers run about once a second anyway): longer than a first frame
 * takes on a busy machine, so that one is never kept waiting.
 */
export const DRAW_LATE_MS = 1_000;

/**
 * Runs `run` once the next frame is painted (`requestAnimationFrame`, then a timer), or after
 * `DRAW_LATE_MS` when no frame is painted, whichever comes first, and once only. The function it
 * returns calls the run off.
 */
export function afterPaint(run: () => void): () => void {
  let next = 0;
  const frame = requestAnimationFrame(() => (next = window.setTimeout(once)));
  const late = window.setTimeout(once, DRAW_LATE_MS);
  // Run or called off, nothing of either way is left waiting.
  function clear() {
    cancelAnimationFrame(frame);
    clearTimeout(next);
    clearTimeout(late);
  }
  function once() {
    clear();
    run();
  }
  return clear;
}

/** Set from `chartsAfterFirstFrame` until the first frame of the app is painted. */
let opening = false;

/**
 * Runs `run` now, or once the first frame is painted while the app opens (`chartsAfterFirstFrame`):
 * the function it returns calls a run still waiting off.
 */
function whenPainted(run: () => void): (() => void) | undefined {
  if (opening) return afterPaint(run);
  run();
  return undefined;
}

/**
 * Called by the app as it draws the screen it opens on (T-525: ECharts held the first frame of
 * Tổng quan ≈ 100 ms): the charts of that draw are drawn once its frame is painted. Every other
 * chart (a new screen, another stage, period or scope) is drawn at once, never empty for a frame.
 */
export function chartsAfterFirstFrame(): void {
  opening = true;
  afterPaint(() => {
    opening = false;
  });
}

interface ChartProps {
  /** Accessible name; the chart is exposed as one image. */
  label: string;
  /**
   * Ids (`aria-describedby`) of what gives a screen reader the numbers drawn, e.g. a short line kept
   * `hidden`: Chromium stops a long description short (review of PR 841).
   */
  describedBy?: string;
  /** Keep the object stable between renders (constant or memo), or the chart redraws. */
  option: ChartOption;
  /** Series colours as token names, in series order; the default palette otherwise. Keep stable. */
  palette?: readonly string[];
  /** Size classes; the chart fills the box. */
  className?: string;
  /**
   * How many times what the chart shows changed on the screen open (its period, its scope), 0 as
   * the screen opens. Drawn for another count than its draw before, the chart fades in (mockup
   * chuyen-dong.html `#where`, "Đổi góc nhìn, đổi kỳ": the cumulative line, 400 ms), at once under
   * "Giảm chuyển động" (`calmMotion`). A chart counts from 0: one drawn anew for a change (Ngày →
   * Tháng) fades in, one drawn as its screen opens, or again for the same count (a write), does
   * not, and a fade under way goes on. Left out, the chart never fades.
   */
  fadeKey?: number;
}

/** Fades `box` in over --t-3, --ease-out, as `style` has them: the fade, to end it early. */
function fadeIn(box: HTMLElement, style: CSSStyleDeclaration): Animation | undefined {
  const ms = cssTimeMs(style.getPropertyValue('--t-3'));
  if (calmMotion() || ms <= 0) return undefined;
  return box.animate(
    { opacity: [0, 1] },
    { duration: ms, easing: style.getPropertyValue('--ease-out').trim() || 'ease-out' },
  );
}

/**
 * ECharts wrapper (ADR-0014): themed from the tokens, resizes with its box, disposed on unmount.
 * It runs no move of ECharts' own: every mark and label stands where it stays from the first frame,
 * none comes late, and its tooltip follows the pointer with no slide, with "Giảm chuyển động" on
 * or off (`#where` has the box move, `fadeKey`).
 * The box clips at its sides: a tooltip stays between them (`confine` of the theme), and on WebKit
 * the box counted a width past the window while its tooltip sat inside it, which let the page
 * scroll sideways (DR6-183; CI run 44214901028). Not at its bottom: a tooltip whose title takes
 * lines is taller than a low chart, and shows down to its last line.
 */
export function Chart({
  label,
  describedBy,
  option,
  palette = SERIES_TOKENS,
  className = 'h-64 w-full',
  fadeKey,
}: ChartProps) {
  const box = useRef<HTMLDivElement>(null);
  // The `fadeKey` faded in for last: another fades in.
  const fadedFor = useRef(0);
  const [, fail] = useState<unknown>();

  // Drawn anew for each option, in the same box: a fade under way on the box goes on.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let chart: ReturnType<typeof init> | undefined;
    let observer: ResizeObserver | undefined;
    const leave = () => {
      observer?.disconnect();
      chart?.dispose();
      chart = undefined;
    };
    // A drawing that fails leaves nothing behind and is thrown into React: the boundary around
    // the chart shows it, in its card, or the screen's does.
    const draw = () => {
      try {
        const style = getComputedStyle(element);
        chart = init(
          element,
          chartTheme((name) => style.getPropertyValue(name), palette),
          {
            renderer: 'svg',
          },
        );
        chart.setOption({ ...option, animation: false });
        observer = new ResizeObserver(() => chart?.resize());
        observer.observe(element);
      } catch (error) {
        leave();
        fail(() => {
          throw error;
        });
      }
    };
    // A chart of the first frame is drawn once that frame is painted (`chartsAfterFirstFrame`); a
    // page in the background paints no frame: the timer draws it then.
    const cancel = whenPainted(draw);
    return () => {
      cancel?.();
      leave();
    };
  }, [option, palette]);

  // Faded in once for each `fadeKey`, after the draw above: one drawn again for the same key (a
  // write, the period viewed picked again) keeps the fade it has.
  useEffect(() => {
    const element = box.current;
    const before = fadedFor.current;
    if (!element || fadeKey === undefined || fadeKey === before) return;
    fadedFor.current = fadeKey;
    let fading: Animation | undefined;
    const cancel = whenPainted(() => (fading = fadeIn(element, getComputedStyle(element))));
    return () => {
      // A fade not run to its end (another key within 400 ms; StrictMode's second run; the first
      // frame not yet painted) is owed to the key that follows.
      if (fading?.playState !== 'finished') fadedFor.current = before;
      cancel?.();
      fading?.cancel();
    };
  }, [fadeKey]);

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      aria-describedby={describedBy}
      className={`overflow-x-clip ${className}`}
    />
  );
}
