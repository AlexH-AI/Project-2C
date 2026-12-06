import { useMemo, type ReactNode } from 'react';
import {
  compareDates,
  formatDate,
  formatLocalTime,
  formatNumber,
  fromLocalDate,
  type CalendarDate,
  type Period,
  type Scope,
} from '@p2c/domain';
import type { Tables } from '../../data/tables';
import { joinParts, t } from '../../i18n';
import { Brand } from '../../shell/Brand';
import { formatAmountCompact } from '../money-view';
import { comparedText, kpiText, periodLongName, strongParts } from '../overview/overview-view';
import {
  briefGoal,
  briefHeadline,
  briefLead,
  briefWhen,
  comparedHeadline,
  figureChange,
  type BriefGoal,
} from './brief-view';
import { headlineFigures, ledgerRows, type Headline, type HeadlineFigure } from './ledger-view';
import { summaryMeta } from './reports-view';

const STRONG = 'font-semibold text-fg';
const TONE = { good: 'text-ok', bad: 'text-danger', same: 'text-fg-2' } as const;
/** The change of a number, a small pill (mockup `.delta`), as the lead number of Tổng quan. */
const PILL =
  'label-fill inline-flex h-5.5 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap win:rounded-chip';
const FIGURE_LABEL = {
  revenue: 'overview.kpi.revenue',
  netCount: 'overview.kpi.net',
  closeRate: 'overview.kpi.closeRate',
  cancelRate: 'overview.kpi.cancelRate',
} as const;
const FIGURE_KIND = {
  revenue: 'money',
  netCount: 'count',
  closeRate: 'percent',
  cancelRate: 'percent',
} as const;

/** Under each number how it is worked out, in the words of the tiles of Tổng quan. */
function formula({ key, formula: [a, b] }: HeadlineFigure): string {
  if (key === 'revenue') {
    return t('overview.formula.revenue', {
      issued: formatAmountCompact(a),
      cancelled: formatAmountCompact(b),
    });
  }
  if (key === 'closeRate') return t('overview.formula', { issued: formatNumber(a), count: b });
  const [x, y] = [formatNumber(a), formatNumber(b)];
  return key === 'netCount'
    ? t('overview.formula.net', { issued: x, cancelled: y })
    : t('overview.formula.cancelRate', { cancelled: x, issued: y });
}

/** `text`, its pieces `strong` bold. */
function Bold({
  text,
  strong,
  className = STRONG,
}: {
  text: string;
  strong: readonly string[];
  className?: string;
}) {
  return strongParts(text, strong).map((part, index) =>
    part.strong ? (
      <b key={index} className={className}>
        {part.text}
      </b>
    ) : (
      part.text
    ),
  );
}

/** What the pages are of, and when they were drawn up (`madeAt`, as Bản tin opened). */
export interface BriefView {
  readonly data: Tables;
  readonly period: Period;
  readonly scope: Scope;
  readonly today: CalendarDate;
  readonly madeAt: Date;
}

/**
 * Bản tin (mockup bao-cao.html `#brief`, `#views`, `#states`): each page a block of its own, its
 * letterhead, its foot "Trang n / N", so that a page prints on one sheet (E4). Page 1 so far: the
 * letterhead, the sentence and its lead, the four numbers and their change, KPI tháng. Before the
 * period starts, the letterhead and what it says of the period alone. The bars, Nhận xét, the table
 * of page 1 and page 2 follow (Issue 1700).
 */
export function BriefPages({ data, period, scope, today, madeAt }: BriefView) {
  const headline = useMemo(
    () => comparedHeadline(data, headlineFigures(data, period, scope, today)),
    [data, period, scope, today],
  );
  const total = useMemo(
    () => ledgerRows(data, period, scope, today).total,
    [data, period, scope, today],
  );
  const made = t('reports.brief.madeAt', {
    time: formatLocalTime(madeAt),
    date: formatDate(fromLocalDate(madeAt)),
  });
  const sentence = briefHeadline(data, period, today, headline);
  const goal = headline && briefGoal(total, period, today);
  const pages: ReactNode[][] = [
    [
      <header
        key="head"
        className="flex items-start justify-between gap-6 border-b-2 border-accent pb-4"
      >
        <Brand />
        <p className="m-0 min-w-0 text-right text-sm wrap-anywhere text-fg-2">
          <b className="block text-xs font-bold tracking-widest text-accent uppercase">
            {t('reports.brief.title')}
          </b>
          <strong className="my-0.5 block text-xl font-semibold text-fg">
            {periodLongName(period)}
          </strong>
          {briefWhen(period, today)}
          <br />
          {summaryMeta(scope, data.people, data.teams)}
          <br />
          {made}
        </p>
      </header>,
      <h3
        key="headline"
        className={`m-0 mt-6 mb-2 max-w-175 text-2xl font-semibold text-balance ${sentence.negative ? 'text-danger' : ''}`}
      >
        <Bold text={sentence.text} strong={sentence.strong} className="font-bold" />
      </h3>,
      <p key="lead" className="m-0 max-w-175 text-md text-fg-2">
        {briefLead(data, period, scope, today, headline).join(' ')}
      </p>,
      headline && <Figures key="figures" headline={headline} period={period} today={today} />,
      goal && <Goal key="goal" goal={goal} />,
    ],
  ];
  return pages.map((content, index) => {
    const page = t('reports.brief.page', { number: index + 1, total: pages.length });
    return (
      <article key={index} data-part aria-label={page} className="paper wrap-anywhere">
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
  const previous = headline.compared?.previous;
  const over = compareDates(today, period.end) > 0;
  return (
    <>
      <div className="mt-5.5 mb-1 grid grid-cols-4 gap-5.5">
        {headline.figures.map((figure) => {
          const label = t(FIGURE_LABEL[figure.key]);
          const { value, unit, unitSpaced } = kpiText(FIGURE_KIND[figure.key], figure.value);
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
              <p className="m-0 mb-1.5 text-xs text-fg-2">{formula(figure)}</p>
              <span className={`${PILL} ${change ? TONE[change.tone] : 'text-fg-2'}`}>
                {change?.text ?? t('reports.brief.noChange')}
              </span>
            </section>
          );
        })}
      </div>
      <p className="m-0 mt-2 text-xs text-fg-3">
        {previous
          ? t('reports.brief.compared', { range: comparedText(previous, period, over) })
          : t(
              period.kind === 'custom'
                ? 'overview.notCompared.custom'
                : 'reports.brief.notCompared',
            )}
      </p>
    </>
  );
}

/** KPI tháng, a bar of what was done of it, and what is left or over (mockup `goalLine`). */
function Goal({ goal }: { goal: BriefGoal }) {
  const left = 1 - goal.share;
  return (
    <p className="m-0 mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-control bg-fill-1 px-3.5 py-2.5 text-sm text-fg-2 ring-1 ring-hairline ring-inset">
      <span>
        <Bold text={t('reports.brief.goal', { amount: goal.target })} strong={[goal.target]} />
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
        <Bold
          text={joinParts([t('reports.brief.goal.reached', { value: goal.reached }), goal.tail])}
          strong={[goal.reached, goal.bold]}
          className={goal.ok ? 'font-semibold text-ok' : STRONG}
        />
      </span>
    </p>
  );
}
