import { useId, useMemo, useState } from 'react';
import { formatNumber } from '@p2c/domain';
import { Chart } from '@p2c/ui';
import { t } from '../../i18n';
import { PANEL } from '../classes';
import { stageBadge } from '../stage-badge';
import { ChartBoundary } from './ChartBoundary';
import { BLOCK_HEAD, BLOCK_NOTE, BLOCK_TITLE } from './OverviewTiles';
import {
  stageChartOption,
  stageChartSummary,
  stageChartTable,
  stagePalette,
  type StageChartTable,
} from './stage-chart';
import { CHART_STAGES, type ChartStage, type StageBlockView, type StageChart } from './stage-view';

/**
 * "Khách hàng theo nhóm" (mockup tong-quan.html `#blocks`): the four tiles are the chart legend, a
 * click hides or shows that stage on the chart, of everyone, the team or the RM picked. A tile has
 * the plain edge of a well, the colour of its stage on its pill alone; hidden, a dashed edge.
 */
export function StageBlock({ block }: { block: StageBlockView }) {
  const [hidden, setHidden] = useState<ReadonlySet<ChartStage>>(new Set());
  const shown = useMemo(() => CHART_STAGES.filter((stage) => !hidden.has(stage)), [hidden]);
  const palette = useMemo(() => stagePalette(shown), [shown]);
  const toggle = (stage: ChartStage) =>
    setHidden((before) => {
      const after = new Set(before);
      if (!after.delete(stage)) after.add(stage);
      return after;
    });
  const title = t('overview.stages.title');

  return (
    <section aria-label={title} className={PANEL}>
      <div className={BLOCK_HEAD}>
        <h2 className={BLOCK_TITLE}>{title}</h2>
        {block.note && <span className={BLOCK_NOTE}>{block.note}</span>}
      </div>
      {/* Two in a row under 1 280 px, where the block has 7 of the 12 columns: a tile then holds
          its number beside "đang ẩn", which gives way, cut short, to a number of four digits. */}
      <div className="grid grid-cols-4 gap-2 max-xl:grid-cols-2">
        {CHART_STAGES.map((stage) => {
          const off = hidden.has(stage);
          return (
            <button
              key={stage}
              type="button"
              aria-pressed={!off}
              onClick={() => toggle(stage)}
              className={`flex h-10 cursor-pointer items-center gap-2 rounded-control border px-3 text-left hover:bg-fill-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${off ? 'border-dashed border-border-strong' : 'border-hairline bg-fill-1'}`}
            >
              {stageBadge(stage)}
              {off && (
                <span className="min-w-0 truncate text-xs text-fg-3">
                  {t('overview.stages.hidden')}
                </span>
              )}
              <b
                className={`ml-auto text-xl tabular-nums ${off || !block.tiles ? 'font-medium text-fg-3' : 'font-semibold'}`}
              >
                {block.tiles ? formatNumber(block.tiles[stage]) : t('overview.none')}
              </b>
            </button>
          );
        })}
      </div>
      <ChartBoundary
        title={t('overview.stages.error')}
        next={t('overview.stages.errorNext')}
        resetKey={block}
      >
        <StageChartBox chart={block.chart} shown={shown} palette={palette} />
      </ChartBoundary>
    </section>
  );
}

function StageChartBox({
  chart,
  shown,
  palette,
}: {
  chart: StageChart;
  shown: readonly ChartStage[];
  palette: readonly string[];
}) {
  const option = useMemo(() => stageChartOption(chart, shown), [chart, shown]);
  const summaryId = useId();
  const summary = stageChartSummary(chart, shown);
  const label = t('overview.stages.chart');
  return (
    <div>
      {/* 150 px of columns over the labels of their marks (mockup tong-quan.html `.cols`). */}
      <Chart
        label={label}
        describedBy={summary === null ? undefined : summaryId}
        option={option}
        palette={palette}
        className="h-44 w-full"
      />
      {/* Hidden, yet read as the description: said once, with the image, never again as text. */}
      {summary !== null && (
        <span id={summaryId} hidden>
          {summary}
        </span>
      )}
      <NumbersTable
        caption={t('overview.stages.chartTable', { label })}
        table={stageChartTable(chart, shown)}
      />
      {/* Under the columns, all empty, not over their dashes. */}
      {summary === null && (
        <p className="m-0 mt-2.5 text-sm text-fg-3">{t('overview.stages.noSnapshot')}</p>
      )}
    </div>
  );
}

/**
 * The numbers of a chart off screen (review of Phase 4, P8): a screen reader gets the chart as one
 * image, described by its last numbers (`stageChartSummary`); this table, right after it and named
 * by its caption, gives every mark.
 */
function NumbersTable({ caption, table }: { caption: string; table: StageChartTable }) {
  // A table grows to its content whatever its width: the box around it is what takes no room.
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {table.head.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.title}>
              <th scope="row">{row.title}</th>
              {row.cells.map((cell, index) => (
                <td key={table.head[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
