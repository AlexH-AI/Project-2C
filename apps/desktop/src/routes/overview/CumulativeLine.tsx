import type { Period } from '@p2c/domain';
import { Button, Chart, StateNote } from '@p2c/ui';
import { useId, useMemo, type ReactNode } from 'react';
import { joinParts, t } from '../../i18n';
import { Boundary } from '../team/Boundary';
import { CUMULATIVE_PALETTE, cumulativeChartOption } from './cumulative-chart';
import type { CumulativeView } from './cumulative-view';

/**
 * Around a chart of Tổng quan (mockup tong-quan.html `#states`, "Lỗi trong một thẻ"; components.html
 * 10): one that fails to draw says so in its card, the rest of the screen stays, and **Thử lại**
 * draws it again; so does another period or scope (`resetKey`, the view the chart is drawn from).
 */
export function ChartBoundary({
  title,
  next,
  resetKey,
  children,
}: {
  title: string;
  next: string;
  resetKey: unknown;
  children: ReactNode;
}) {
  return (
    <Boundary
      resetKey={resetKey}
      fallback={(_error, retry) => (
        <StateNote
          size="card"
          tone="error"
          icon="alert"
          title={title}
          next={next}
          action={
            <Button size="sm" onClick={retry}>
              {t('jobs.retry')}
            </Button>
          }
        />
      )}
    >
      {children}
    </Boundary>
  );
}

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
 * The cumulative line of Doanh số under the lead number (mockup `#hero`): one image to a screen
 * reader, named by its lines and described by where what is expected ends.
 */
export function CumulativeLine({ view, period }: { view: CumulativeView; period: Period }) {
  const option = useMemo(() => cumulativeChartOption(view, period), [view, period]);
  const pinId = useId();
  return (
    <ChartBoundary
      title={t('overview.chartError')}
      next={t('overview.chartErrorNext')}
      resetKey={view}
    >
      <Chart
        label={view.label}
        describedBy={view.pin ? pinId : undefined}
        option={option}
        palette={CUMULATIVE_PALETTE}
        className="mt-2.5 h-52 w-full"
      />
      {view.pin && (
        <span id={pinId} hidden>
          {joinParts([view.pin.text, view.pin.amount])}
        </span>
      )}
    </ChartBoundary>
  );
}
