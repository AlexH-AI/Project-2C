import { Count } from '@p2c/ui';
import { KPI_STEP, kpiText, type KpiTile } from './overview/overview-view';

/** What a card says of its number: a KPI of Tổng quan, a number of the page of an RM. */
export type Figure = Pick<KpiTile, 'label' | 'kind' | 'amount' | 'negative' | 'formula'>;

/**
 * The number of a card (mockup tong-quan.html `#tiles`, search-rm-team.html `#rm`): its label, the
 * number, which runs to a new value ("Đếm", VA7b), each frame written as the number at rest with
 * its unit smaller beside it, red below 0, then how it is worked out. One for Tổng quan and the
 * page of an RM; the card around it is theirs.
 */
export function KpiFigure({ figure }: { figure: Figure }) {
  return (
    <>
      <h3 className="m-0 text-sm font-normal text-fg-2">{figure.label}</h3>
      <p
        className={`m-0 text-2xl leading-tight font-semibold tabular-nums ${figure.negative ? 'text-danger' : ''}`}
      >
        <Count
          value={figure.amount}
          step={KPI_STEP[figure.kind]}
          write={(amount) => {
            const { value, unit, unitSpaced } = kpiText(figure.kind, amount);
            return (
              <>
                {value}
                {unit && (
                  <small className="text-md font-medium text-fg-3">
                    {unitSpaced ? ` ${unit}` : unit}
                  </small>
                )}
              </>
            );
          }}
        />
      </p>
      {figure.formula && <p className="m-0 text-xs text-fg-2 tabular-nums">{figure.formula}</p>}
    </>
  );
}
