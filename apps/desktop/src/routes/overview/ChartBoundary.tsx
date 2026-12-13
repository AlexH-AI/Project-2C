import { Button, StateNote } from '@p2c/ui';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { Boundary } from '../team/Boundary';

/**
 * Around a chart of Tổng quan (mockup tong-quan.html `#states`, "Lỗi trong một thẻ"; components.html
 * 10): one that fails to draw says so in its card, the rest of the screen stays, and **Thử lại**
 * draws it again; so does another period or scope (`resetKey`, the view the chart is drawn from).
 * What the chart is drawn from is worked out inside it too, by a child of the boundary.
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
