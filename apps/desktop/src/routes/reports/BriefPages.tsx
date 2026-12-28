import { Fragment, useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import {
  addMoney,
  formatDate,
  formatLocalTime,
  fromLocalDate,
  highlights,
  snapshotDate,
  type CalendarDate,
  type HighlightTone,
  type Period,
  type Scope,
} from '@p2c/domain';
import lcrm from '../../assets/brand/heritas-lcrm.png';
import tree from '../../assets/brand/heritas-tree.png';
import wordmark from '../../assets/brand/heritas-wordmark.png';
import type { Tables } from '../../data/tables';
import { joinParts, t } from '../../i18n';
import { Brand } from '../../shell/Brand';
import { useMasked } from '../../shell/NameMask';
import { CHANGE_PILL } from '../classes';
import { formatAmountCompact } from '../money-view';
import { highlightText, noHighlightText } from '../overview/highlight-text';
import { CHANGE_TONE, Strong } from '../overview/OverviewTiles';
import { kpiText, periodLongName } from '../overview/overview-view';
import {
  briefBars,
  briefGoal,
  briefHeadline,
  briefLead,
  briefMarkUnit,
  briefPageCount,
  briefTrend,
  briefWhen,
  comparedLine,
  figureChange,
  figureFormula,
  reportDefinitions,
  type BriefBars,
  type BriefGoal,
  type BriefTrend,
} from './brief-view';
import {
  cancelledHeads,
  cancelledPolicies,
  figureLook,
  ledgerColumns,
  ledgerHeadline,
  ledgerRows,
  MARK_HEADING,
  targetCell,
  type CancelledRow,
  type Headline,
  type LedgerColumn,
  type LedgerRow,
} from './ledger-view';
import { TargetShare } from './LedgerView';
import { summaryMeta } from './reports-view';
import { trendColumns } from './trend-view';

const LABEL = 'm-0 mb-2.5 text-xs font-bold tracking-widest text-accent uppercase';
const NONE = 'm-0 text-sm text-fg-2';
const TH = 'border-b border-fg-3 px-2 py-1.25 text-xs font-medium text-fg-2';
const CELL = 'border-b border-hairline px-2 py-0.75 whitespace-nowrap';
const TD = `${CELL} text-right`;
/** The first column of a table of numbers, at the left, a date too (mockup `.tbl td:first-child`). */
const FIRST = `${CELL} text-left`;
const NAME = 'border-b border-hairline py-0.75 pr-2 text-left';
/** The mark of each sentence of Nhận xét, in the colour of its rule (mockup `.p-says`). */
const DOT: Record<HighlightTone, string> = {
  danger: 'before:bg-danger',
  warn: 'before:bg-warn',
  accent: 'before:bg-accent',
  info: 'before:bg-info',
  ok: 'before:bg-ok',
};
const CANCELLED_ON_PAGE = 5;
/** The columns of a table on a page: Kết quả but FYP phát hành, FYP hủy (mockup `PAGE_KEYS`). */
const PAGE_COLUMNS = new Set([
  'issuedCount',
  'cancelledCount',
  'netCount',
  'revenue',
  'cancelRate',
  'closeRate',
  'target',
]);

/** What the pages are of, and when they were drawn up (`madeAt`, as Bản tin opened). */
export interface BriefView {
  readonly data: Tables;
  readonly period: Period;
  readonly scope: Scope;
  readonly today: CalendarDate;
  readonly madeAt: Date;
  readonly anchor?: 'monthTarget';
  readonly paperLight?: boolean;
}

/**
 * Bản tin (mockup bao-cao.html `#brief`, `#trend`, `#print`, `#views`, `#states`): four pages for
 * Toàn bộ and a team, three for an RM (whose page 2 carries both cancelled policies and activity).
 * Each page is a block of its own with letterhead or running head and foot "Trang n / N" (one page
 * per A4 sheet in print). With `paperLight` on, pages render in the light paper palette of ADR-0011
 * and always show full customer names (as `@media print` always does).
 */
export function BriefPages({
  data,
  period,
  scope,
  today,
  madeAt,
  anchor,
  paperLight = false,
}: BriefView) {
  const pageHeadingId = useId();
  const brief = useMemo(() => {
    const headline = ledgerHeadline(data, period, scope, today);
    return {
      headline,
      sentence: briefHeadline(data, period, today, headline),
      lead: briefLead(data, period, scope, today, headline),
      ledger: ledgerRows(data, period, scope, today),
      notes: highlights({ ...data, targets: data.teamTargets }, period, scope, today),
      cancelled: cancelledPolicies(data, period, scope, today),
      trend: headline ? briefTrend(data, period, scope, today) : null,
    };
  }, [data, period, scope, today]);
  const { headline, sentence, ledger } = brief;
  const when = briefWhen(period, today);
  const who = summaryMeta(scope, data.people, data.teams);
  const made = t('reports.brief.madeAt', {
    time: formatLocalTime(madeAt),
    date: formatDate(fromLocalDate(madeAt)),
  });
  const pages: ReactNode[][] = [
    [
      <header
        key="head"
        className="flex items-start justify-between gap-6 border-b-2 border-accent pb-4"
      >
        <Letterhead paperLight={paperLight} />
        <p className="m-0 min-w-0 text-right text-sm text-fg-2">
          <b className="block text-xs font-bold tracking-widest text-accent uppercase">
            {t('reports.brief.title')}
          </b>
          <strong className="paper-heading my-0.5 block text-xl font-semibold">
            {periodLongName(period)}
          </strong>
          {when}
          <br />
          {who}
          <br />
          {made}
        </p>
      </header>,
      <h3
        key="headline"
        className={`m-0 mt-6 mb-2 max-w-175 text-2xl font-semibold text-balance ${sentence.negative ? 'text-danger' : 'paper-heading'}`}
      >
        <Strong text={sentence.text} strong={sentence.strong} className="font-bold" />
      </h3>,
      <p key="lead" className="m-0 max-w-175 text-md text-fg-2">
        {brief.lead.join(' ')}
      </p>,
    ],
  ];
  if (headline) {
    const byMark = scope.kind !== 'all';
    const unit = briefMarkUnit(period);
    const goal = briefGoal(ledger.total, period, today);
    const groups = ledger.byTeam ?? [];
    const rms = groups.flatMap((group) => group.rms);
    pages[0]!.push(
      <Figures key="figures" headline={headline} period={period} today={today} />,
      goal && <Goal key="goal" goal={goal} focus={anchor === 'monthTarget'} />,
      <div key="two" className="mt-5.5 grid grid-cols-2 gap-8.5 max-xl:gap-5">
        <Bars bars={briefBars(ledger, scope, period)} />
        <section aria-label={t('reports.brief.notes')} className="min-w-0">
          <h4 className={LABEL}>{t('reports.brief.notes')}</h4>
          {brief.notes && brief.notes.length > 0 ? (
            <ul className="m-0 grid list-none gap-2.25 p-0">
              {brief.notes.map((one) => {
                const text = highlightText(one, { period, teams: data.teams, people: data.people });
                return (
                  <li
                    key={one.rule}
                    className={`relative pl-4 text-sm text-fg-2 before:absolute before:top-1.5 before:left-0 before:size-1.75 before:rounded-full ${DOT[one.tone]}`}
                  >
                    <b className="block font-semibold text-fg">{text.main}</b>
                    {text.sub}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={NONE}>{noHighlightText()}</p>
          )}
        </section>
      </div>,
      <Section
        key="table"
        heading={4}
        title={t(byMark ? 'reports.brief.byMark' : 'reports.brief.byTeam')}
        meta={byMark ? t(`reports.brief.byMark.${unit}`) : when}
      >
        <PageTable
          heading={t(byMark ? MARK_HEADING[unit] : 'reports.col.team')}
          columns={pageColumns(period, scope, byMark ? 'mark' : 'team')}
          rows={byMark ? ledger.byMark : groups.flatMap(({ team }) => team ?? [])}
          total={ledger.total}
          bars
        />
      </Section>,
    );
    const brandTitle = t('app.title');
    const run = (
      <div
        key="run"
        className="flex flex-wrap justify-between gap-x-4 border-b border-fg-3 pb-2.5 text-sm text-fg-2"
      >
        <span>
          <Strong
            text={joinParts([brandTitle, t('reports.brief.title'), periodLongName(period)])}
            strong={[brandTitle]}
          />
        </span>
        <span>{joinParts([when, who])}</span>
      </div>
    );
    const activity = (
      <Activity
        key="activity"
        heading={t(
          scope.kind === 'all'
            ? 'reports.col.team'
            : scope.kind === 'team'
              ? 'reports.col.rm'
              : MARK_HEADING[unit],
        )}
        period={period}
        scope={scope}
        rows={
          scope.kind === 'all'
            ? groups.flatMap(({ team }) => team ?? [])
            : scope.kind === 'team'
              ? rms
              : ledger.byMark
        }
        total={ledger.total}
        asOf={formatDate(snapshotDate(period, today) ?? today)}
      />
    );
    pages.push([
      run,
      scope.kind !== 'rm' && (
        <Section
          key="rm"
          heading={3}
          title={t('reports.brief.byRm')}
          meta={
            scope.kind === 'all'
              ? t('reports.brief.byRm.all')
              : t('reports.brief.byRm.team', { count: rms.length })
          }
        >
          <PageTable
            heading={t(scope.kind === 'all' ? 'reports.col.teamRm' : 'reports.col.rm')}
            columns={pageColumns(period, scope, 'team')}
            rows={groups.flatMap(({ team, rms }) => (team ? [team, ...rms] : rms))}
            total={ledger.total}
            teams={scope.kind === 'all'}
          />
        </Section>
      ),
      <Cancelled key="cancelled" list={brief.cancelled} paperLight={paperLight} />,
      scope.kind === 'rm' && activity,
    ]);
    if (scope.kind !== 'rm') pages.push([run, activity]);
    pages.push([
      run,
      brief.trend && (
        <Trend key="trend" trend={brief.trend} columns={trendColumns(period, scope)} />
      ),
      <Definitions key="defs" />,
    ]);
  }
  const total = briefPageCount(period, scope, today);
  return pages.map((content, index) => {
    const page = t('reports.brief.page', { number: index + 1, total });
    const id = `${pageHeadingId}-${index + 1}`;
    return (
      <article
        key={index}
        data-part
        data-paper={paperLight ? 'light' : undefined}
        aria-labelledby={id}
        className="paper wrap-anywhere"
      >
        {/* Each page heads its part of the list of headings: under "Báo cáo", over its own. */}
        <h2 id={id} className="sr-only">
          {page}
        </h2>
        {content}
        <footer className="mt-5.5 flex flex-wrap justify-between gap-x-4 border-t border-hairline pt-2.5 text-xs text-fg-3">
          <span>{joinParts([t('app.title'), t('reports.brief.internal')])}</span>
          <span>{made}</span>
          <span>{page}</span>
        </footer>
      </article>
    );
  });
}

const pageColumns = (period: Period, scope: Scope, rows: 'team' | 'mark') =>
  ledgerColumns('results', period, scope, rows).filter(({ key }) => PAGE_COLUMNS.has(key));

function Section({
  heading,
  title,
  meta,
  keepTogether = false,
  children,
}: {
  heading: 3 | 4;
  title: string;
  meta?: string;
  keepTogether?: boolean;
  children: ReactNode;
}) {
  const Heading = heading === 3 ? 'h3' : 'h4';
  return (
    <section aria-label={title} data-print-keep={keepTogether || undefined}>
      <Heading className="paper-heading m-0 mt-6 mb-2 flex flex-wrap items-baseline gap-x-2.5 text-lg font-semibold">
        {title} {meta && <small className="text-sm font-normal text-fg-3">{meta}</small>}
      </Heading>
      {children}
    </section>
  );
}

/**
 * Doanh số, Tổng số HĐ, Tỷ lệ chốt, Tỷ lệ hủy (mockup `kpi4`): how each is worked out, its change
 * or "không so", then the days they are compared with, or why they are not.
 */
function Figures({
  headline,
  period,
  today,
}: {
  headline: Headline;
  period: Period;
  today: CalendarDate;
}) {
  return (
    <>
      <div className="mt-5.5 mb-1 grid grid-cols-4 gap-5.5">
        {headline.figures.map((figure) => {
          const { label, kind } = figureLook(figure.key);
          const { value, unit, unitSpaced } = kpiText(kind, figure.value);
          const change = figureChange(figure);
          return (
            <section
              key={figure.key}
              aria-label={label}
              className="min-w-0 border-t border-fg-3 pt-2.5"
            >
              <h4 className="m-0 text-sm font-medium text-fg-2">{label}</h4>
              <p
                className={`m-0 my-0.5 text-2xl font-semibold whitespace-nowrap ${(figure.value ?? 0) < 0 ? 'text-danger' : ''}`}
              >
                {value}
                {unit && (
                  <small className="text-md font-medium text-fg-2">
                    {unitSpaced ? ` ${unit}` : unit}
                  </small>
                )}
              </p>
              <p className="m-0 mb-1.5 text-xs text-fg-2">{figureFormula(figure)}</p>
              <span className={`${CHANGE_PILL} ${change ? CHANGE_TONE[change.tone] : 'text-fg-2'}`}>
                {change?.text ?? t('reports.brief.noChange')}
              </span>
            </section>
          );
        })}
      </div>
      <p className="m-0 mt-2 text-xs text-fg-3">{comparedLine(headline, period, today)}</p>
    </>
  );
}

/** KPI tháng, a bar of what was done of it, and what is left or over (mockup `goalLine`). */
function Goal({ goal, focus }: { goal: BriefGoal; focus?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!focus) return;
    // Scheduled after AppShell's `useScreenFocus` resets scroll to the top of the new screen.
    const frame = requestAnimationFrame(() => ref.current?.scrollIntoView?.({ block: 'center' }));
    return () => cancelAnimationFrame(frame);
  }, [focus]);
  const left = 1 - goal.share;
  return (
    <p
      ref={ref}
      data-highlighted={focus || undefined}
      className={`m-0 mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-control bg-fill-1 px-3.5 py-2.5 text-sm text-fg-2 ring-1 ring-inset ${focus ? 'ring-accent' : 'ring-hairline'}`}
    >
      <span>
        <Strong text={t('reports.brief.goal', { amount: goal.target })} strong={[goal.target]} />
      </span>
      <span
        role="img"
        aria-label={t('reports.brief.goal.bar', { value: goal.reached })}
        className="flex h-2 min-w-10 flex-1 overflow-hidden rounded-full bg-fill-2"
      >
        <i className={goal.ok ? 'bg-ok' : 'bg-accent'} style={{ flex: goal.share }} />
        <i style={{ flex: left }} />
      </span>
      <span>
        <Strong
          text={joinParts([t('reports.brief.goal.reached', { value: goal.reached }), goal.tail])}
          strong={[goal.reached, goal.bold]}
          className={goal.ok ? 'font-semibold text-ok' : undefined}
        />
      </span>
    </p>
  );
}

/** Doanh số of each part, kept solid and cancelled hatched, then a key of the two (`barsHtml`). */
function Bars({ bars }: { bars: BriefBars }) {
  const title = t(`reports.brief.bars.${bars.by}`);
  return (
    <section aria-label={title} className="min-w-0">
      <h4 className={LABEL}>{title}</h4>
      {bars.bars.length === 0 ? (
        <p className={NONE}>{t('reports.brief.bars.none')}</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {bars.bars.map((bar) => (
            <li
              key={bar.key}
              className="mb-2.25 flex items-center gap-2.5 text-sm print:mb-0.5 print:leading-tight"
            >
              <b className="w-33 flex-none font-semibold max-xl:w-26">{bar.name}</b>
              <span
                aria-hidden="true"
                className="flex h-3.5 min-w-10 flex-1 overflow-hidden rounded-control-sm bg-fill-1"
              >
                {bar.kept > 0 && <i className="bg-accent" style={{ flex: bar.kept }} />}
                {bar.cut > 0 && <i className="hatch-cut" style={{ flex: bar.cut }} />}
                {bar.rest > 0 && <i style={{ flex: bar.rest }} />}
              </span>
              <span
                className={`min-w-17 flex-none text-right font-semibold whitespace-nowrap max-xl:min-w-15.5 ${bar.revenue < 0 ? 'text-danger' : ''}`}
              >
                {formatAmountCompact(bar.revenue)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {bars.more && (
        <p className="m-0 text-xs text-fg-2">
          {t(bars.more.sold ? 'reports.brief.bars.more' : 'reports.brief.bars.moreNone', {
            count: bars.more.count,
          })}
        </p>
      )}
      <p className="m-0 mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-2">
        <span className="inline-flex items-center gap-1.5">
          <i className="size-2.5 rounded-control-sm bg-accent" />
          {t('overview.kpi.revenue')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="hatch-cut size-2.5 rounded-control-sm" />
          {t('reports.brief.bars.cut')}
        </span>
      </p>
    </section>
  );
}

/**
 * A table of Kết quả on a page (mockup `tableHtml`): the names, the six figures, KPI tháng · đạt in
 * a Month (its % bold, green once at KPI), Tổng between a rule and a double line; red below 0, a 0
 * or "—" dimmed. `bars`: a soft bar behind Doanh số (page 1). `teams`: team rows bold, RM indented.
 */
function PageTable({
  heading,
  columns,
  rows,
  total,
  bars = false,
  teams = false,
}: {
  heading: string;
  columns: readonly LedgerColumn[];
  rows: readonly LedgerRow[];
  total?: LedgerRow;
  bars?: boolean;
  teams?: boolean;
}) {
  const top = bars ? Math.max(0, ...rows.map((row) => row.metrics?.revenue ?? 0)) : 0;
  const line = (row: LedgerRow, kind?: 'team' | 'rm' | 'total') => {
    const cellLook = kind === 'total' ? 'border-b-0 paper-total' : '';
    const bold = kind === 'team' || kind === 'total';
    const rowLook = kind === 'rm' ? 'text-fg-2' : bold ? 'font-semibold' : '';
    return (
      <tr key={row.key} data-rm={kind === 'rm' ? '' : undefined} className={rowLook}>
        <th
          scope="row"
          className={`${NAME} ${bold ? 'font-semibold' : 'font-normal'} ${kind === 'rm' ? 'pl-5.5' : 'pl-2'} ${row.metrics ? '' : 'text-fg-3'} ${cellLook}`}
        >
          {row.name}
        </th>
        {columns.map((column) => {
          const value = column.value(row);
          const text = column.text(row);
          if (column.key === 'target') {
            const cell = targetCell(row);
            return (
              <td key={column.key} className={`${TD} ${cell ? '' : 'text-fg-3'} ${cellLook}`}>
                {cell ? <TargetShare cell={cell} /> : text}
              </td>
            );
          }
          const share =
            bars && kind !== 'total' && column.key === 'revenue' && top > 0 && value && value > 0
              ? value / top
              : 0;
          const rest = 1 - share;
          // Only dim 0 for counts and money, not rates: 0% keeps full contrast (mockup `cell`, review of PR 1735).
          const dim = value === null || (value === 0 && column.format !== 'percent');
          const tone = (value ?? 0) < 0 ? 'text-danger' : dim ? 'text-fg-3' : '';
          return (
            <td
              key={column.key}
              className={`${TD} ${share > 0 ? 'relative' : ''} ${tone} ${cellLook}`}
            >
              {share > 0 ? (
                <>
                  <span aria-hidden="true" className="absolute inset-x-1.5 inset-y-0.5 flex">
                    <i className="rounded-control-sm bg-accent-soft" style={{ flex: share }} />
                    <i style={{ flex: rest }} />
                  </span>
                  <span className="relative">{text}</span>
                </>
              ) : (
                text
              )}
            </td>
          );
        })}
      </tr>
    );
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr>
            <th scope="col" className={`${TH} text-left`}>
              {heading}
            </th>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={`${TH} text-right`}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => line(row, teams ? (row.team !== null ? 'rm' : 'team') : undefined))}
          {total && line(total, 'total')}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The logo of the letterhead (mockup `#print`): outlined on the dark page (`Brand`); bare on light
 * paper and in print, by `@media print` alone, as the navy needs no outline on white. Both stand at
 * the edge of the words of the page, with no room of their own (ui2.css `.paper .brand`).
 */
function Letterhead({ paperLight }: { paperLight: boolean }) {
  return (
    <>
      {!paperLight && (
        <div className="print:hidden">
          <Brand flush />
        </div>
      )}
      <div
        role="img"
        aria-label={t('app.title')}
        className={`${paperLight ? 'flex' : 'hidden print:flex'} items-center gap-2.5`}
      >
        <img src={tree} alt="" width={264} height={247} className="h-auto w-10.5" />
        <div>
          <img src={wordmark} alt="" width={450} height={111} className="h-auto w-27" />
          <img src={lcrm} alt="" width={395} height={38} className="mt-1 h-auto w-23.75" />
        </div>
      </div>
    </>
  );
}

/**
 * Customer name on a Bản tin page (G3 đợt a, bao-cao.html `#mask`, E4 Issue 1704): light-paper preview
 * and printed output always show the full name; on the dark screen while the mask is on, the full
 * name is `display: none` (`hidden print:inline`) so `innerText` and screen readers stay masked
 * while `@media print` renders the full name with no JS race on WKWebView.
 */
function PaperCustomerName({ name, paperLight }: { name: string; paperLight: boolean }) {
  const masked = useMasked().name(name);
  if (paperLight || masked === name) return name;
  return (
    <>
      <span className="print:hidden">{masked}</span>
      <span className="hidden print:inline">{name}</span>
    </>
  );
}

/** The policies cancelled in the period, the latest five; masked on screen, full on paper/print. */
function Cancelled({ list, paperLight }: { list: readonly CancelledRow[]; paperLight: boolean }) {
  const fyp = list.reduce((sum, one) => addMoney(sum, one.cancelledFyp), 0);
  const meta =
    list.length === 0
      ? t('reports.brief.cancelled.none')
      : joinParts([
          t('reports.brief.cancelled.meta', {
            count: list.length,
            amount: formatAmountCompact(fyp),
          }),
          list.length > CANCELLED_ON_PAGE &&
            t('reports.brief.cancelled.cut', { count: CANCELLED_ON_PAGE }),
        ]);
  const title = t('reports.brief.cancelled');
  return (
    <Section heading={3} title={title} meta={meta} keepTogether>
      {list.length === 0 ? (
        <p className={NONE}>{t('reports.brief.cancelled.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label={title} className="w-full border-collapse text-sm tabular-nums">
            <thead>
              <tr>
                {/* Ngày hủy first, at the left as every first column (mockup `cutTable`). */}
                {cancelledHeads().map(({ label, words }, index) => (
                  <th
                    key={label}
                    scope="col"
                    className={`${TH} ${words || index === 0 ? 'text-left' : 'text-right'}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.slice(0, CANCELLED_ON_PAGE).map((one) => (
                <tr key={one.id}>
                  <td className={FIRST}>{formatDate(one.cancelledDate)}</td>
                  <td className={`${NAME} pl-2`}>
                    <PaperCustomerName name={one.customer} paperLight={paperLight} />
                  </td>
                  <td className={`${NAME} pl-2`}>{one.rm}</td>
                  <td className={`${NAME} pl-2`}>{one.team}</td>
                  <td className={TD}>{formatDate(one.issuedDate)}</td>
                  <td className={TD}>{formatAmountCompact(one.cancelledFyp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

/** Page 3 (or page 2 of an RM): appointments, meeting-to-policy funnel, and customers by stage. */
function Activity({
  heading,
  period,
  scope,
  rows,
  total,
  asOf,
}: {
  heading: string;
  period: Period;
  scope: Scope;
  rows: readonly LedgerRow[];
  total: LedgerRow;
  asOf: string;
}) {
  const tables = [
    ['appointments', 'reports.brief.appointments', t('reports.brief.appointments.meta')],
    ['conversion', 'reports.brief.conversion', t('reports.brief.conversion.meta')],
    ['customers', 'reports.brief.customers', t('reports.brief.customers.meta', { date: asOf })],
  ] as const;
  return tables.map(([table, titleKey, meta]) => (
    <Section key={table} heading={3} title={t(titleKey)} meta={meta}>
      <PageTable
        heading={heading}
        columns={ledgerColumns(table, period, scope)}
        rows={rows}
        total={total}
      />
    </Section>
  ));
}

/** Xu hướng on the last page (mockup `trendHtml`, ý 35): vertical Doanh số bars, then the table. */
function Trend({ trend, columns }: { trend: BriefTrend; columns: readonly LedgerColumn[] }) {
  return (
    <Section heading={3} title={trend.heading} meta={trend.meta}>
      <ol aria-label={trend.chartLabel} className="m-0 mt-1.5 mb-5 flex list-none p-0">
        {trend.columns.map((col) => (
          <li
            key={col.key}
            aria-current={col.current ? 'true' : undefined}
            className="flex min-w-0 flex-1 flex-col items-center"
          >
            <div className="flex h-37 w-full flex-col items-center justify-end border-b border-fg-3 px-1.5">
              <i aria-hidden="true" className="w-full" style={{ flex: col.rest }} />
              <b
                className={`mb-1 text-xs font-semibold whitespace-nowrap ${col.negative ? 'text-danger' : ''}`}
              >
                {col.amount}
              </b>
              <i
                aria-hidden="true"
                className="trend-bar"
                data-current={col.current || undefined}
                data-negative={col.negative || undefined}
                style={{ flex: col.share }}
              />
            </div>
            <small
              className={`mt-1.5 block px-0.5 text-center text-xs ${col.current ? 'font-semibold text-fg' : 'text-fg-2'}`}
            >
              {col.label}
              {col.untilToday && <span className="block">{t('overview.flag.toToday')}</span>}
            </small>
          </li>
        ))}
      </ol>
      <PageTable heading={trend.firstColumn} columns={columns} rows={trend.rows} />
    </Section>
  );
}

/** Metric definitions on the last page (mockup `defsHtml`, ADR-0007 and its appendices). */
function Definitions() {
  const items = reportDefinitions();
  return (
    <Section heading={3} title={t('reports.def.title')}>
      <dl className="paper-defs m-0 text-sm">
        {items.map((item) => (
          <Fragment key={item.key}>
            <dt className="font-semibold">{item.term}</dt>
            <dd className="m-0 text-fg-2">{item.body}</dd>
          </Fragment>
        ))}
      </dl>
    </Section>
  );
}
