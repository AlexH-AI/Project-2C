import {
  byName,
  cancelledInPeriod,
  closeRatePercent,
  compareDates,
  comparisonWindows,
  formatDate,
  formatSignedNumber,
  metricDeltas,
  periodMetrics,
  previousWithData,
  scopeTarget,
  snapshotDate,
  type CalendarDate,
  type ComparisonWindows,
  type MetricsData,
  type Money,
  type Period,
  type Rate,
  type Scope,
  type TeamTarget,
} from '@p2c/domain';
import { t, type MessageKey } from '../../i18n';
import { kpiShare } from '../forecast/forecast-view';
import { formatAmountCompact } from '../money-view';
import { countedWindow, type KpiKind } from '../overview/overview-view';
import {
  REPORT_COLUMNS,
  reportRows,
  type LedgerColumnKey,
  type LedgerTab,
  type LedgerTable,
  type ReportColumn,
  type ReportData,
  type ReportFigures,
  type ReportMarkRow,
  type ReportRow,
} from './reports-view';

export type { LedgerTab, LedgerTable };

/** What Sổ số reads: the records of Báo cáo, and the KPI tháng of the teams. */
export interface LedgerData extends ReportData {
  readonly teamTargets: readonly TeamTarget[];
}

export const LEDGER_TABS: readonly LedgerTab[] = [
  'results',
  'conversion',
  'appointments',
  'customers',
  'cancelled',
];

export type LedgerRowMode = 'team' | 'mark';

/** State of Sổ số: active tab, row mode, expanded teams, optional highlighted column (E3b). */
export interface LedgerState {
  readonly table: LedgerTab;
  readonly rows: LedgerRowMode;
  readonly open: ReadonlySet<string>;
  readonly column?: LedgerColumn['key'];
}

/** Sổ số opens on Kết quả · Theo team, with no team open and no column highlighted. */
export const initialLedgerState = (): LedgerState => ({
  table: 'results',
  rows: 'team',
  open: new Set(),
});

/** In the RM scope, Sổ số only shows Theo mốc (mockup `ledgerTable`). */
export const effectiveRowMode = (rows: LedgerRowMode, scope: Scope): LedgerRowMode =>
  scope.kind === 'rm' ? 'mark' : rows;

/** The unit of a mark row for each period kind, shared by Sổ số and Bản tin (review of PR 1742). */
export const MARK_UNIT = {
  day: 'day',
  week: 'day',
  month: 'week',
  year: 'month',
  custom: 'mark',
} as const;

export type MarkUnit = (typeof MARK_UNIT)[keyof typeof MARK_UNIT];

/** The i18n key of the first column heading for a mark table, by unit (mockup `firstOf`). */
export const MARK_HEADING = {
  day: 'period.day',
  week: 'period.week',
  month: 'period.month',
  mark: 'reports.col.mark',
} as const satisfies Record<MarkUnit, string>;

/** Heading of the first column of a Sổ số numeric table (mockup `firstOf`). */
export function ledgerFirstColumn(period: Period, scope: Scope, rows: LedgerRowMode): string {
  if (effectiveRowMode(rows, scope) === 'mark') return t(MARK_HEADING[MARK_UNIT[period.kind]]);
  return t(scope.kind === 'team' ? 'reports.col.rm' : 'reports.col.teamRm');
}

/** Footnote under each of the five tables of Sổ số (mockup `ledgerTable`). */
export function ledgerTableNote(
  table: LedgerTab,
  period: Period,
  scope: Scope,
  rows: LedgerRowMode,
  today: CalendarDate,
): string {
  if (table === 'cancelled') return t('reports.ledger.note.cancelled');
  const mode = effectiveRowMode(rows, scope);
  let base: string;
  if (table === 'customers') {
    if (mode === 'mark') {
      base = t('reports.ledger.note.customersMark');
    } else {
      const asOf = snapshotDate(period, today);
      base = asOf
        ? t('reports.ledger.note.customers', { date: formatDate(asOf) })
        : t('reports.ledger.note.customersFuture');
    }
  } else {
    base = t(`reports.ledger.note.${table}`);
  }
  const suffix =
    mode === 'mark'
      ? t('reports.ledger.note.mark')
      : scope.kind === 'all'
        ? t('reports.ledger.note.team')
        : '';
  return suffix ? `${base} ${suffix}` : base;
}

export interface LedgerFigures extends ReportFigures {
  /** KPI tháng of a team row, or of Tổng, in a Month period when set (`scopeTarget`); else null. */
  readonly target: Money | null;
}

export type LedgerRow = ReportRow & LedgerFigures;

/** A team and its RM by name; in the Team scope the one group has no team row. */
export interface LedgerGroup {
  readonly team: LedgerRow | null;
  readonly rms: readonly LedgerRow[];
}

export interface LedgerRows {
  /** Theo team; null in the RM scope, which has Theo mốc only. */
  readonly byTeam: readonly LedgerGroup[] | null;
  readonly byMark: readonly (ReportMarkRow & { readonly target: null })[];
  /** Tổng under either: Σ team (Toàn bộ), Σ RM (a team), the RM itself. */
  readonly total: LedgerRow;
}

/** A figure column of Sổ số: one of Báo cáo, KH đang mở, or KPI tháng · đạt. */
export interface LedgerColumn {
  readonly key: LedgerColumnKey;
  readonly label: string;
  readonly format: ReportColumn['format'];
  /**
   * From other numbers of its row (Tổng số HĐ, Doanh số, the rates, Đạt KPI, Tổng lịch, KH đang
   * mở): an Excel formula (mockup bao-cao.html `fxOf`).
   */
  readonly computed: boolean;
  /** The number Excel writes; null leaves its cell empty, where the screen shows "—". */
  readonly value: (figures: LedgerFigures) => number | null;
  readonly text: (figures: LedgerFigures) => string;
}

/** The columns of each table, in the order of `#ledger` ("17 cột cũ và 5 cột mới nằm ở đâu"). */
const TABLES: Readonly<Record<LedgerTable, readonly LedgerColumn['key'][]>> = {
  results: [
    'issuedCount',
    'cancelledCount',
    'netCount',
    'issuedFyp',
    'cancelledFyp',
    'revenue',
    'cancelRate',
    'closeRate',
  ],
  conversion: ['met', 'rfCount', 'submittedCount', 'caseSize', 'issuedCount', 'closeRate'],
  appointments: ['met', 'missed', 'unrecorded', 'planned', 'total'],
  customers: ['N4', 'N3', 'N2', 'N1', 'open', 'ON_HOLD', 'LOST'],
};

const COMPUTED = new Set([
  'netCount',
  'revenue',
  'cancelRate',
  'closeRate',
  'target',
  'total',
  'open',
]);
/**
 * Appointment columns that are "—" before a mark or period starts: no meeting is met, or past
 * without its outcome, ahead of its day. One moved or cancelled ahead of it counts (DR6-222).
 */
const BEGUN_ONLY = new Set<LedgerColumn['key']>(['met', 'unrecorded']);

/** KH đang mở at the end of the period: N4 + N3 + N2 + N1. */
const openCount = ({ stages }: ReportFigures) =>
  stages && stages.N4 + stages.N3 + stages.N2 + stages.N1;

/** Đạt KPI: Doanh số up to today ÷ KPI tháng; none before the period starts or without a KPI. */
const reached = ({ metrics, target }: LedgerFigures): Rate | null =>
  metrics && target ? { numerator: metrics.revenue, denominator: target } : null;

/** Share of KPI tháng as a percent string, never below 0% (via `kpiShare`, mockup `pct`). */
export const kpiPercent = (rate: Rate): string =>
  `${kpiShare(closeRatePercent(rate))}${t('overview.percentUnit')}`;

/** The parts of a "KPI tháng · đạt" cell (mockup `tableHtml`): KPI, bold %, ok once ≥ KPI. */
export interface TargetCell {
  readonly target: string;
  readonly share: string;
  readonly ok: boolean;
}

/** KPI tháng and its share achieved, for rendering without parsing a formatted string; null if none. */
export function targetCell(figures: LedgerFigures): TargetCell | null {
  const rate = reached(figures);
  if (!rate) return null;
  return {
    target: formatAmountCompact(rate.denominator),
    share: kpiPercent(rate),
    ok: rate.numerator >= rate.denominator,
  };
}

/** "—", put in words as a cell is (T-630: not as this module loads). */
const none = () => t('overview.none');

function ledgerColumn(key: LedgerColumn['key']): LedgerColumn {
  const computed = COMPUTED.has(key);
  if (key === 'open') {
    const text = (figures: LedgerFigures) => {
      const count = openCount(figures);
      return count === null ? none() : formatSignedNumber(count);
    };
    return {
      key,
      label: t('reports.ledger.open'),
      format: 'count',
      computed,
      value: openCount,
      text,
    };
  }
  if (key === 'target') {
    const value = (figures: LedgerFigures) => {
      const rate = reached(figures);
      return rate && rate.numerator / rate.denominator;
    };
    // "3 tỷ 76.7%": the KPI, then the part of it achieved, never below 0% (`kpiPercent`);
    // `value` keeps the true ratio. Screens render bold / colour via `targetCell`.
    const text = (figures: LedgerFigures) => {
      const cell = targetCell(figures);
      return cell ? `${cell.target} ${cell.share}` : none();
    };
    return { key, label: t('reports.ledger.target'), format: 'percent', computed, value, text };
  }
  const {
    label,
    format,
    value: rawValue,
    text: rawText,
  } = REPORT_COLUMNS.find((column) => column.key === key)!;
  const value = BEGUN_ONLY.has(key)
    ? (figures: LedgerFigures) => (figures.metrics ? rawValue(figures) : null)
    : rawValue;
  const text = BEGUN_ONLY.has(key)
    ? (figures: LedgerFigures) => (figures.metrics ? rawText(figures) : none())
    : rawText;
  // Tổng of Lịch hẹn is "Tổng lịch": the table has a Tổng row too.
  const named = key === 'total' ? t('reports.ledger.appointments') : label;
  return { key, label: named, format, computed, value, text };
}

/**
 * Headings of Kết quả on the screen of Sổ số only, shorter in English than the terms that Tổng
 * quan, Bản tin, the file Excel and the note keep (Owner, 18/12/2026, T-612): with headings of one
 * line (review of PR 1402), the table fits 1 100 px with the system font of macOS.
 */
const RESULTS_HEADINGS: Partial<Record<LedgerColumn['key'], MessageKey>> = {
  issuedCount: 'reports.ledger.issued',
  cancelledCount: 'reports.ledger.cancelled',
  cancelRate: 'reports.ledger.cancelRate',
};

/** The heading of `column` in `table` on the screen of Sổ số: its name, or the short one above. */
export function ledgerHeading(table: LedgerTable, column: LedgerColumn): string {
  const key = table === 'results' ? RESULTS_HEADINGS[column.key] : undefined;
  return key ? t(key) : column.label;
}

/**
 * The columns of a table of Sổ số. Kết quả adds "KPI tháng · đạt" in a Month, Theo team (not Theo
 * mốc), outside the RM scope (mockup `hasGoal`; ADR-0011 phụ lục đợt e).
 */
export function ledgerColumns(
  table: LedgerTable,
  period: Period,
  scope: Scope,
  rows: 'team' | 'mark' = 'team',
): readonly LedgerColumn[] {
  const kpi =
    table === 'results' && period.kind === 'month' && scope.kind !== 'rm' && rows === 'team';
  return [...TABLES[table], ...(kpi ? ['target' as const] : [])].map(ledgerColumn);
}

/**
 * The rows of Sổ số for `period` and `scope` viewed on `today` (spec Phase 6 §7.1, E1a), from the
 * rows of Báo cáo (`reportRows`): Theo team, teams by name, each with its RM by name; Theo mốc as
 * it is. Each record belongs to an RM of a team, so a team is the sum of its RM; Tổng adds up the
 * rows, its rates from the sums (G09–G11, G30, G31). KPI tháng: of the month viewed, past ones too.
 */
export function ledgerRows(
  data: LedgerData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): LedgerRows {
  const { summary, byTeam, byRm, byMark } = reportRows(data, period, scope, today);
  const targets = { teams: data.teams, targets: data.teamTargets };
  const targetOf = (of: Scope) =>
    period.kind === 'month' ? scopeTarget(targets, of, period.start) : null;
  const marks = byMark.map((row) => ({ ...row, target: null }));
  const total = (row: ReportRow): LedgerRow => ({
    ...row,
    key: 'total',
    name: t('reports.total'),
    target: targetOf(scope),
  });
  const rm = (row: ReportRow): LedgerRow => ({ ...row, target: null });
  if (!byRm) return { byTeam: null, byMark: marks, total: total(summary) };
  if (!byTeam) {
    return {
      byTeam: [{ team: null, rms: byRm.rows.map(rm) }],
      byMark: marks,
      total: total(byRm.total),
    };
  }
  const teamOf = new Map(data.people.map((person) => [person.id, person.teamId]));
  const groups = byTeam.rows.map((team) => ({
    team: { ...team, target: targetOf({ kind: 'team', teamId: team.key }) },
    rms: byRm.rows.filter((row) => teamOf.get(row.key) === team.key).map(rm),
  }));
  return { byTeam: groups, byMark: marks, total: total(byTeam.total) };
}

/** A row of the list HĐ hủy (mockup `#ledger`, without "Số HĐ": the data has none). */
export interface CancelledRow {
  readonly id: string;
  readonly cancelledDate: CalendarDate;
  readonly issuedDate: CalendarDate;
  readonly cancelledFyp: Money;
  readonly customerId: string;
  /** The name in full: the screen masks it, the file writes it. */
  readonly customer: string;
  readonly rm: string;
  readonly team: string;
}

/**
 * The policies cancelled in `period` up to `today`, in `scope` (golden B), newest first, then by
 * customer name; [] before the period starts. Their FYP adds up to FYP hủy of Tổng.
 */
export function cancelledPolicies(
  data: ReportData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): CancelledRow[] {
  const counted = countedWindow(period, today);
  if (!counted) return [];
  const customers = new Map(data.customers.map((customer) => [customer.id, customer.name]));
  const teams = new Map(data.teams.map((team) => [team.id, team.name]));
  const people = new Map(data.people.map((person) => [person.id, person]));
  return cancelledInPeriod(data, counted, scope)
    .map(({ policy, issuedDate, cancelledDate, fyp }) => {
      const rm = people.get(policy.rmId);
      return {
        id: policy.id,
        cancelledDate,
        issuedDate,
        cancelledFyp: fyp,
        customerId: policy.customerId,
        customer: customers.get(policy.customerId) ?? '',
        rm: rm?.name ?? '',
        team: (rm?.teamId && teams.get(rm.teamId)) ?? '',
      };
    })
    .sort(
      (a, b) => compareDates(b.cancelledDate, a.cancelledDate) || byName(a.customer, b.customer),
    );
}

/**
 * What tells apart the links of two HĐ hủy of one customer's name (DR6-184): the day each was
 * cancelled, then the customer's code.
 */
export function cancelledTells(
  customers: readonly { readonly id: string; readonly code: string }[],
) {
  const codes = new Map(customers.map((customer) => [customer.id, customer.code]));
  return [
    (row: CancelledRow) => formatDate(row.cancelledDate),
    (row: CancelledRow) => codes.get(row.customerId) ?? '',
  ];
}

/** The columns of the list HĐ hủy (mockup `cutTable`, without Số HĐ); `true`: names. */
const CANCELLED_HEADS = [
  ['policyForm.cancelledDate', false],
  ['appointments.customer', true],
  ['reports.col.rm', true],
  ['reports.col.team', true],
  ['policyForm.issuedDate', false],
  ['overview.kpi.cancelledFyp', false],
] as const;

/** The headings of HĐ hủy on Sổ số, Bản tin and the file, FYP hủy last; `words`: of names. */
export const cancelledHeads = (): { label: string; words: boolean }[] =>
  CANCELLED_HEADS.map(([key, words]) => ({ label: t(key), words }));

const FIGURE_LOOK = {
  revenue: ['overview.kpi.revenue', 'money'],
  netCount: ['overview.kpi.net', 'count'],
  closeRate: ['overview.kpi.closeRate', 'percent'],
  cancelRate: ['overview.kpi.cancelRate', 'percent'],
} as const;

/** Name and kind of one of the four numbers (mockup `kpi4`) on Sổ số, Bản tin and the file. */
export const figureLook = (key: HeadlineFigure['key']): { label: string; kind: KpiKind } => ({
  label: t(FIGURE_LOOK[key][0]),
  kind: FIGURE_LOOK[key][1],
});

/** The four numbers over the tables of Sổ số and on page 1 of Bản tin (mockup `kpi4`). */
export interface HeadlineFigure {
  readonly key: 'revenue' | 'netCount' | 'closeRate' | 'cancelRate';
  /** Money, a count, or a rate in percent, unrounded; null for a rate with nothing to divide by. */
  readonly value: number | null;
  /**
   * What it is worked out from, as the tile of Tổng quan: FYP phát hành − FYP hủy, phát hành −
   * hủy, phát hành ÷ RF, hủy ÷ phát hành.
   */
  readonly formula: readonly [number, number];
  /**
   * Against `compared.previous`: money, policies, percentage points; null when not compared, or for
   * a rate with nothing to divide by in either window.
   */
  readonly change: number | null;
}

export interface Headline {
  readonly figures: readonly HeadlineFigure[];
  /** The days counted and the days compared with (C01–C11); null when not compared. */
  readonly compared: ComparisonWindows | null;
}

/**
 * Doanh số, Tổng số HĐ, Tỷ lệ chốt, Tỷ lệ hủy of `scope` for `period` viewed on `today`, as the
 * tiles of Tổng quan count them (`kpiTiles`, spec Phase 4 §4.2); null before the period starts.
 */
export function headlineFigures(
  data: MetricsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): Headline | null {
  const counted = countedWindow(period, today);
  if (!counted) return null;
  const compared = comparisonWindows(period, today);
  const now = periodMetrics(data, counted, scope);
  const deltas = compared && metricDeltas(now, periodMetrics(data, compared.previous, scope));
  const percent = (rate: Rate | null) => rate && closeRatePercent(rate);
  const figure = (
    key: HeadlineFigure['key'],
    value: number | null,
    formula: readonly [number, number],
    change: number | null | undefined,
  ): HeadlineFigure => ({ key, value, formula, change: change ?? null });
  return {
    compared,
    figures: [
      figure('revenue', now.revenue, [now.issuedFyp, now.cancelledFyp], deltas?.revenue),
      figure('netCount', now.netCount, [now.issuedCount, now.cancelledCount], deltas?.netCount),
      figure(
        'closeRate',
        percent(now.closeRate),
        [now.issuedCount, now.rfCount],
        deltas?.closeRatePoints,
      ),
      figure(
        'cancelRate',
        percent(now.cancelRate),
        [now.cancelledCount, now.issuedCount],
        deltas?.cancelRatePoints,
      ),
    ],
  };
}

/**
 * The four numbers of Bản tin and Sổ số: no change where the days before start before the first
 * record (`previousWithData`), so both faces follow the same comparison rule (review of PR 1720).
 */
export function comparedHeadline(data: MetricsData, headline: Headline | null): Headline | null {
  if (!headline?.compared || previousWithData(data, headline.compared)) return headline;
  return {
    compared: null,
    figures: headline.figures.map((figure) => ({ ...figure, change: null })),
  };
}

/** The four numbers of a report, compared only when the previous window has data (review of PR 1720). */
export const ledgerHeadline = (
  data: MetricsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): Headline | null => comparedHeadline(data, headlineFigures(data, period, scope, today));
