import { Fragment, useMemo } from 'react';
import { addMoney, formatDate, type CalendarDate, type Period, type Scope } from '@p2c/domain';
import { Button, Segmented, StateNote } from '@p2c/ui';
import type { Tables } from '../../data/tables';
import { t } from '../../i18n';
import { CustomerName, useApartLabels } from '../../shell/NameMask';
import { routeToHash } from '../../shell/routes';
import { scopeName } from '../../shell/scope';
import { BELOW_ZERO, CARD_SKIN, CELL_NAME, CHANGE_PILL, FOCUS, LINK } from '../classes';
import { formatAmount } from '../money-view';
import { CHANGE_TONE } from '../overview/OverviewTiles';
import { kpiText, periodLongName } from '../overview/overview-view';
import { comparedLine, figureChange, figureFormula } from './brief-view';
import {
  cancelledHeads,
  cancelledPolicies,
  cancelledTells,
  effectiveRowMode,
  figureLook,
  LEDGER_TABS,
  ledgerColumns,
  ledgerFirstColumn,
  ledgerHeading,
  ledgerHeadline,
  ledgerRows,
  ledgerTableNote,
  targetCell,
  type CancelledRow,
  type Headline,
  type LedgerColumn,
  type LedgerRow,
  type LedgerState,
  type LedgerTable,
  type TargetCell,
} from './ledger-view';

const STICKY = 'sticky left-0 card-cover';
const NAME = 'block w-max max-w-60 whitespace-normal wrap-anywhere';
const CANCELLED_NAME = `${CELL_NAME} whitespace-normal`;
const TODAY_BAR = 'before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-date-today';
/** A figure below 0: narrower than `xl`, a cell of `ledger-table` has less room for its pill. */
const BELOW = `${BELOW_ZERO} max-xl:-mr-1 max-xl:px-1`;

export interface LedgerViewProps {
  readonly data: Tables;
  readonly period: Period;
  readonly scope: Scope;
  readonly today: CalendarDate;
  readonly state: LedgerState;
  readonly onChange: (next: LedgerState) => void;
  readonly onCurrentPeriod: () => void;
}

/**
 * Sổ số (mockup bao-cao.html `#ledger`, `#views`, `#states`, `#mask`): four headline numbers with
 * comparison changes, then one of five tables (Kết quả, Chuyển đổi, Lịch hẹn, Khách hàng, HĐ hủy),
 * grouped Theo team (teams expand to RMs) or Theo mốc (RM scope only has Theo mốc).
 */
export function LedgerView({
  data,
  period,
  scope,
  today,
  state,
  onChange,
  onCurrentPeriod,
}: LedgerViewProps) {
  const computed = useMemo(
    () => ({
      headline: ledgerHeadline(data, period, scope, today),
      rows: ledgerRows(data, period, scope, today),
      cancelled: cancelledPolicies(data, period, scope, today),
    }),
    [data, period, scope, today],
  );
  const mode = effectiveRowMode(state.rows, scope);
  const tabLabel = t(`reports.ledger.tab.${state.table}`);
  const toggleTeam = (teamId: string) => {
    const open = new Set(state.open);
    if (!open.delete(teamId)) open.add(teamId);
    onChange({ ...state, open });
  };

  return (
    <>
      <SummaryStrip
        headline={computed.headline}
        period={period}
        today={today}
        onCurrentPeriod={onCurrentPeriod}
      />
      <section aria-label={tabLabel} className={`${CARD_SKIN} ledger-card flex flex-col gap-3`}>
        <h2 className="sr-only">{tabLabel}</h2>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
          <Segmented
            label={t('reports.ledger.tables')}
            options={LEDGER_TABS.map((key) => ({
              value: key,
              label: t(`reports.ledger.tab.${key}`),
            }))}
            value={state.table}
            onChange={(table) => onChange({ ...state, table, column: undefined })}
          />
          {state.table !== 'cancelled' &&
            (scope.kind === 'rm' ? (
              <span className="ml-auto text-sm text-fg-2">{t('reports.ledger.rows.rmOnly')}</span>
            ) : (
              <div className="ml-auto flex items-center gap-2 text-sm text-fg-2">
                <span>{t('reports.ledger.rows.label')}</span>
                <Segmented
                  label={t('reports.ledger.rows')}
                  options={[
                    { value: 'team', label: t('reports.byTeam') },
                    { value: 'mark', label: t('reports.byMark') },
                  ]}
                  value={mode}
                  onChange={(rows) => onChange({ ...state, rows })}
                />
              </div>
            ))}
        </div>
        {state.table === 'cancelled' ? (
          <CancelledTable
            label={tabLabel}
            list={computed.cancelled}
            customers={data.customers}
            period={period}
            scope={scopeName(scope, data.teams, data.people)}
          />
        ) : (
          <NumericTable
            label={tabLabel}
            table={state.table}
            period={period}
            scope={scope}
            mode={mode}
            rows={computed.rows}
            open={state.open}
            highlighted={state.column}
            onToggle={toggleTeam}
          />
        )}
        <p className="m-0 text-xs text-fg-2">
          {ledgerTableNote(state.table, period, scope, state.rows, today)}
        </p>
      </section>
    </>
  );
}

function SummaryStrip({
  headline,
  period,
  today,
  onCurrentPeriod,
}: {
  headline: Headline | null;
  period: Period;
  today: CalendarDate;
  onCurrentPeriod: () => void;
}) {
  const title = t('reports.ledger.summary');
  return (
    <section aria-label={title} className={`${CARD_SKIN} px-5 py-4`}>
      <h2 className="sr-only">{title}</h2>
      {!headline ? (
        <StateNote
          size="card"
          icon="calendar"
          title={t('reports.ledger.notStarted.title')}
          next={t('reports.ledger.notStarted.body', {
            period: periodLongName(period),
            date: formatDate(period.start),
          })}
          action={
            <Button size="sm" onClick={onCurrentPeriod}>
              {t('reports.ledger.backToCurrent')}
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-4 gap-5 max-xl:gap-3">
            {headline.figures.map((figure) => {
              const { label, kind } = figureLook(figure.key);
              const { value, unit, unitSpaced } = kpiText(kind, figure.value);
              const change = figureChange(figure);
              return (
                <section key={figure.key} aria-label={label} className="min-w-0">
                  <h3 className="m-0 text-sm font-medium text-fg-2">{label}</h3>
                  <p
                    className={`m-0 mt-1 text-2xl leading-tight font-semibold whitespace-nowrap tabular-nums ${(figure.value ?? 0) < 0 ? 'text-danger' : ''}`}
                  >
                    {value}
                    {unit && (
                      <small className="text-md font-medium text-fg-2">
                        {unitSpaced ? ` ${unit}` : unit}
                      </small>
                    )}
                  </p>
                  <p className="m-0 mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-fg-2 tabular-nums">
                    <span>{figureFormula(figure)}</span>
                    <span
                      className={`${CHANGE_PILL} ${change ? CHANGE_TONE[change.tone] : 'text-fg-2'}`}
                    >
                      {change?.text ?? t('reports.brief.noChange')}
                    </span>
                  </p>
                </section>
              );
            })}
          </div>
          <p className="m-0 mt-2.5 text-xs text-fg-3">{comparedLine(headline, period, today)}</p>
        </>
      )}
    </section>
  );
}

function NumericTable({
  label,
  table,
  period,
  scope,
  mode,
  rows,
  open,
  highlighted,
  onToggle,
}: {
  label: string;
  table: LedgerTable;
  period: Period;
  scope: Scope;
  mode: 'team' | 'mark';
  rows: ReturnType<typeof ledgerRows>;
  open: ReadonlySet<string>;
  highlighted?: LedgerColumn['key'];
  onToggle: (teamId: string) => void;
}) {
  const columns = ledgerColumns(table, period, scope, mode);
  const bars = table === 'results';
  const barSource =
    mode === 'mark'
      ? rows.byMark
      : scope.kind === 'team'
        ? (rows.byTeam?.[0]?.rms ?? [])
        : (rows.byTeam ?? []).flatMap(({ team }) => (team ? [team] : []));
  const topRevenue = bars ? Math.max(0, ...barSource.map((row) => row.metrics?.revenue ?? 0)) : 0;

  const cells = (row: LedgerRow, bar: boolean, lit = false) =>
    columns.map((column) => {
      const hi = column.key === highlighted || undefined;
      if (column.key === 'target') {
        const cell = targetCell(row);
        return (
          <td
            key={column.key}
            data-highlighted={hi}
            className={`text-right ${cell ? '' : lit ? 'text-fg-2' : 'text-fg-3'}`}
          >
            {cell ? <TargetShare cell={cell} /> : column.text(row)}
          </td>
        );
      }
      const value = column.value(row);
      const text = column.text(row);
      const share =
        bar && column.key === 'revenue' && topRevenue > 0 && value && value > 0
          ? value / topRevenue
          : 0;
      const rest = 1 - share;
      const dim = value === null || (value === 0 && column.format !== 'percent');
      const below = (value ?? 0) < 0;
      const tone = below ? 'text-danger' : dim ? (lit ? 'text-fg-2' : 'text-fg-3') : '';
      // Static grid overlay keeps the bar and text in the non-positioned paint layer so they scroll
      // strictly behind the sticky name column without giving the sticky th a z-index (review of PR 1744).
      return (
        <td key={column.key} data-highlighted={hi} className={`text-right ${tone}`}>
          {share > 0 ? (
            <span className="grid items-center">
              <span aria-hidden="true" className="col-start-1 row-start-1 flex h-5">
                <i className="rounded-control-sm bg-accent-soft" style={{ flex: share }} />
                <i style={{ flex: rest }} />
              </span>
              <span className="col-start-1 row-start-1">{text}</span>
            </span>
          ) : below ? (
            <span className={BELOW}>{text}</span>
          ) : (
            text
          )}
        </td>
      );
    });

  const plainRow = (row: LedgerRow, bar: boolean, extra?: { rm?: boolean; mark?: string }) => (
    <tr
      key={row.key}
      data-rm={extra?.rm ? '' : undefined}
      className={`row-hover ${extra?.rm ? 'text-fg-2' : ''} ${extra?.mark ?? ''}`}
    >
      <th
        scope="row"
        className={`${STICKY} text-left font-normal ${'today' in row && row.today ? TODAY_BAR : ''}`}
      >
        <span className={NAME}>{row.name}</span>
      </th>
      {cells(row, bar)}
    </tr>
  );

  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="ledger-table">
        <thead>
          <tr>
            <th scope="col" className={`${STICKY} text-left`}>
              {ledgerFirstColumn(period, scope, mode)}
            </th>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                data-highlighted={column.key === highlighted || undefined}
                className="text-right"
              >
                {ledgerHeading(table, column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mode === 'mark'
            ? rows.byMark.map((mark) =>
                plainRow(mark, bars, { mark: mark.metrics ? '' : 'text-fg-3' }),
              )
            : (rows.byTeam ?? []).map((group) => {
                const team = group.team;
                if (!team) return group.rms.map((rm) => plainRow(rm, bars));
                const expanded = open.has(team.key);
                return (
                  <Fragment key={team.key}>
                    <tr
                      onClick={() => onToggle(team.key)}
                      className={`cursor-pointer font-semibold ${expanded ? 'bg-fill-1' : 'row-hover'}`}
                    >
                      <th scope="row" className={`${STICKY} text-left font-semibold`}>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={(event) => {
                            event.stopPropagation();
                            onToggle(team.key);
                          }}
                          className={`inline-flex cursor-pointer items-baseline rounded-control-sm text-left font-semibold ${FOCUS}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`inline-block w-3.5 shrink-0 text-center ${expanded ? 'text-accent' : 'text-fg-3'}`}
                          >
                            {t(
                              expanded ? 'overview.compare.expanded' : 'overview.compare.collapsed',
                            )}
                          </span>
                          <span className={NAME}>{team.name}</span>
                        </button>
                      </th>
                      {cells(team, bars, expanded)}
                    </tr>
                    {expanded && group.rms.map((rm) => plainRow(rm, false, { rm: true }))}
                  </Fragment>
                );
              })}
          <tr data-total="">
            <th scope="row" className={`${STICKY} text-left`}>
              {rows.total.name}
            </th>
            {cells(rows.total, false)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** KPI tháng · đạt of a row on Sổ số and Bản tin (mockup `td.kc`): its share bold, green at KPI. */
export function TargetShare({ cell }: { cell: TargetCell }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      {cell.target} <b className={`font-semibold ${cell.ok ? 'text-ok' : ''}`}>{cell.share}</b>
    </span>
  );
}

const cancelledName = (row: CancelledRow) => row.customer;

function CancelledTable({
  label,
  list,
  customers,
  period,
  scope,
}: {
  label: string;
  list: readonly CancelledRow[];
  customers: Tables['customers'];
  period: Period;
  scope: string;
}) {
  const totalFyp = list.reduce((sum, row) => addMoney(sum, row.cancelledFyp), 0);
  const heads = cancelledHeads();
  const tells = useMemo(() => cancelledTells(customers), [customers]);
  const named = useApartLabels(list, cancelledName, tells);
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="ledger-table">
        <thead>
          <tr>
            {heads.map(({ label: head, words }, index) => (
              <th
                key={head}
                scope="col"
                className={index === 0 || words ? 'text-left' : 'text-right'}
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.length === 0 ? (
            <tr data-empty="">
              <td colSpan={heads.length}>
                <StateNote
                  size="table"
                  icon="info"
                  title={t('reports.ledger.cancelled.emptyTitle')}
                  next={t('reports.ledger.cancelled.emptyBody', {
                    period: periodLongName(period),
                    scope,
                  })}
                />
              </td>
            </tr>
          ) : (
            <>
              {list.map((row) => (
                <tr key={row.id} className="row-hover">
                  <td className="text-left">{formatDate(row.cancelledDate)}</td>
                  <td className="text-left">
                    <a
                      href={routeToHash({ screen: 'customer', id: row.customerId })}
                      data-open="row"
                      data-open-key={row.id}
                      aria-label={named(row)}
                      className={`${LINK} ${CANCELLED_NAME}`}
                    >
                      <CustomerName name={row.customer} />
                    </a>
                  </td>
                  <td className="text-left">
                    <span className={CANCELLED_NAME}>{row.rm}</span>
                  </td>
                  <td className="text-left">
                    <span className={CANCELLED_NAME}>{row.team}</span>
                  </td>
                  <td className="text-right">{formatDate(row.issuedDate)}</td>
                  <td className="text-right">{formatAmount(row.cancelledFyp)}</td>
                </tr>
              ))}
              <tr data-total="">
                <th scope="row" className="text-left">
                  {t('reports.total')}
                </th>
                <td className="text-left">
                  {t('reports.ledger.cancelled.count', { count: list.length })}
                </td>
                <td />
                <td />
                <td />
                <td className="text-right">{formatAmount(totalFyp)}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
