import type { Period } from '@p2c/domain';
import { Chart } from '@p2c/ui';
import { useId, useMemo } from 'react';
import { t } from '../../i18n';
import { ChartBoundary } from './ChartBoundary';
import { CUMULATIVE_PALETTE, cumulativeChartOption } from './cumulative-chart';
import type { CumulativeView } from './cumulative-view';

const KEY = 'inline-flex items-center gap-2 whitespace-nowrap';
const MARK = 'w-4.5 shrink-0 border-accent';

/** The key of the cumulative line (mockup `.cum-key`): a short stroke as each line is drawn. */
export function CumulativeKey({ view }: { view: CumulativeView }) {
  return (
    <ul className="m-0 ml-auto flex shrink-0 list-none flex-col gap-1 p-0 pt-0.5 text-xs text-fg-2">
      <li className={KEY}>
        <i aria-hidden="true" className={`${MARK} border-t-2`} />
        {view.names.current}
      </li>
      {view.expected && (
        <li className={KEY}>
          <i aria-hidden="true" className={`${MARK} border-t-2 border-dotted`} />
          {t('overview.cumulative.expected')}
        </li>
      )}
      {view.names.previous !== null && (
        <li className={KEY}>
          <i aria-hidden="true" className="w-4.5 shrink-0 border-t border-fg-2 opacity-60" />
          {view.names.previous}
        </li>
      )}
    </ul>
  );
}

/**
 * The cumulative line of Doanh số under the lead number (mockup `#hero`), in its card: what it is
 * drawn from is worked out inside the boundary too, so a failure there is one of the card alone.
 */
export function CumulativeLine({ view, period }: { view: CumulativeView; period: Period }) {
  return (
    <ChartBoundary
      title={t('overview.chartError')}
      next={t('overview.chartErrorNext')}
      resetKey={view}
    >
      <CumulativeChart view={view} period={period} />
    </ChartBoundary>
  );
}

/**
 * One image to a screen reader, named by its lines and described by the last number of each; it
 * fades in as it is drawn again (mockup chuyen-dong.html `#where`).
 */
function CumulativeChart({ view, period }: { view: CumulativeView; period: Period }) {
  const option = useMemo(() => cumulativeChartOption(view, period), [view, period]);
  const numbersId = useId();
  return (
    <>
      <Chart
        label={view.label}
        describedBy={numbersId}
        option={option}
        palette={CUMULATIVE_PALETTE}
        fade
        className="mt-2.5 h-52 w-full"
      />
      <span id={numbersId} hidden>
        {view.numbers}
      </span>
    </>
  );
}
