import { formatNumber, type PipelineStage } from '@p2c/domain';
import { Count } from '@p2c/ui';
import { joinParts, t } from '../../i18n';
import {
  BLOCK_FOOT,
  BLOCK_HEAD,
  BLOCK_NOTE,
  BLOCK_TITLE,
  BLOCK_VALUE,
  CHANGE_PILL,
  PANEL,
} from '../classes';
import type { StageBlockView, StageMove } from './stage-view';

/** Each stage in its own colour, on the bar and beside its name in the table. */
const FILL: Readonly<Record<PipelineStage, string>> = {
  N4: 'bg-n4',
  N3: 'bg-n3',
  N2: 'bg-n2',
  N1: 'bg-n1',
};

const numberText = (value: number | null) =>
  value === null ? t('overview.none') : formatNumber(value);

// Each cell adds its own alignment and colour: two classes of one property do not override by order.
const HEAD = 'py-1 text-xs font-medium text-fg-3';
const CELL = 'h-6.75 border-t border-hairline';

/**
 * "Khách hàng theo nhóm" (mockup tong-quan.html `#blocks`), in the shape of Lịch hẹn beside it: the
 * open customers and their change since the period started, a bar of the four stages with the share
 * of each on its part, and a row for each: its customers, their change, how many moved up and where
 * to. The total runs to a new value ("Đếm") as the number of Lịch hẹn does; the rest changes at once.
 */
export function StageBlock({ block }: { block: StageBlockView }) {
  const title = t('overview.stages.title');
  const { total, parts } = block;
  return (
    <section aria-label={title} className={PANEL}>
      <div className={BLOCK_HEAD}>
        <h2 className={BLOCK_TITLE}>{title}</h2>
        <span className={BLOCK_NOTE}>{block.note}</span>
      </div>
      <p className={`${BLOCK_VALUE} ${total === null ? 'text-fg-3' : ''}`}>
        <Count value={total} step="whole" write={numberText} />{' '}
        {block.change && (
          // Neither better nor worse: a customer more in N4, or one less in N1, may be either.
          <>
            <span className={`${CHANGE_PILL} align-middle text-fg-2`}>{block.change}</span>{' '}
          </>
        )}
        <small className="text-sm font-normal text-fg-3">{block.compared}</small>
      </p>
      <p className={BLOCK_FOOT}>{t('overview.stages.foot')}</p>
      {/* A part keeps room for its share whatever its size; the shares are read as one image. */}
      <div
        {...(parts.length > 0
          ? {
              role: 'img',
              'aria-label': t('overview.stages.shares', {
                values: joinParts(parts.map((part) => `${t(`stage.${part.stage}`)} ${part.share}`)),
              }),
            }
          : { 'aria-hidden': true })}
        data-slot="stage-bar"
        className={`flex h-6.5 gap-0.5 overflow-hidden rounded-control-sm ${parts.length > 0 ? '' : 'bg-fill-2'}`}
      >
        {parts.map(({ stage, customers, share }) => (
          <span
            key={stage}
            className={`grid min-w-12 place-content-center text-sm font-bold text-surface-0 tabular-nums forced-color-adjust-none ${FILL[stage]}`}
            style={{ flex: customers }}
          >
            {share}
          </span>
        ))}
      </div>
      <table
        aria-label={title}
        className="-mt-1 w-full table-fixed border-collapse text-sm tabular-nums"
      >
        <thead>
          <tr>
            <th scope="col" className={`${HEAD} w-3/25 text-left`}>
              {t('overview.stages.stage')}
            </th>
            <th scope="col" className={`${HEAD} w-3/20 text-right`}>
              {t('overview.stages.customers')}
            </th>
            <th scope="col" className={`${HEAD} w-4/25 text-right`}>
              {t('overview.stages.change')}
            </th>
            <th scope="col" colSpan={3} className={`${HEAD} text-center`}>
              {t('overview.stages.movedUp')}
            </th>
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.stage}>
              <th scope="row" className={`${CELL} text-left font-semibold text-fg-2`}>
                <i
                  aria-hidden="true"
                  className={`mr-2 inline-block size-2 forced-color-adjust-none ${FILL[row.stage]}`}
                />
                {t(`stage.${row.stage}`)}
              </th>
              <td className={`${CELL} text-right text-md font-bold text-fg`}>
                {numberText(row.customers)}
              </td>
              <td className={`${CELL} text-right text-fg-2`}>{row.change}</td>
              {row.moves.map((move, index) => (
                <td key={index} className={`${CELL} text-right`}>
                  {move && <Move move={move} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!block.started && <p className="m-0 text-sm text-fg-3">{t('overview.stages.noSnapshot')}</p>}
    </section>
  );
}

/** "→ N3 21": where to, then how many, in a column of its own width so the figures line up. */
function Move({ move }: { move: StageMove }) {
  return (
    <>
      <span className="text-fg-3">
        {t('overview.stages.moveTo', { stage: t(`stage.${move.to}`) })}
      </span>{' '}
      <b
        className={`inline-block min-w-7 text-md ${move.times ? 'font-bold text-fg' : 'font-normal text-fg-3'}`}
      >
        {numberText(move.times)}
      </b>
    </>
  );
}
