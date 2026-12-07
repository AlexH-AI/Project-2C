import {
  byName,
  appointmentCountsByMark,
  appointmentCountsByScope,
  compareDates,
  formatDate,
  formatDayMonth,
  formatDayOfMonth,
  formatSignedNumber,
  isInPeriod,
  isRm,
  periodMetricsByMark,
  periodMetricsByScope,
  periodOf,
  reportMarks,
  snapshotDate,
  stageSnapshotByScope,
  stageSnapshotSeries,
  sumMetrics,
  weekdayOf,
  type AppointmentCounts,
  type CalendarDate,
  type Customer,
  type CustomerStage,
  type MetricsData,
  type Period,
  type PeriodMetrics,
  type Person,
  type Scope,
  type StageCounts,
  type Team,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { rmOptions, scopeName } from '../../shell/scope';
import { countedWindow, rateText, type RateKey } from '../overview/overview-view';
import { eachMark } from '../overview/stage-view';
import { formatAmountCompact } from '../money-view';

export interface ReportData extends MetricsData {
  readonly customers: readonly Customer[];
  readonly teams: readonly Team[];
}

/** The numbers of one report row, as counted; the screen and the Excel file format them. */
export interface ReportFigures {
  /** The four groups and Tổng over the whole period (§1). */
  readonly appointments: AppointmentCounts;
  /** The results up to today (§4.1); null before the period starts. */
  readonly metrics: PeriodMetrics | null;
  /** Customers by stage at the snapshot day (§2); null before the period starts. */
  readonly stages: StageCounts | null;
}

/** One row of a report table: the scope viewed, a team, an RM, or Tổng. */
export interface ReportRow extends ReportFigures {
  readonly key: string;
  readonly name: string;
  /** The team of a Theo RM row; null on the other tables. */
  readonly team: string | null;
}

export interface ReportTable {
  readonly rows: readonly ReportRow[];
  readonly total: ReportRow;
}

/** One row of Theo mốc: a mark of the period, for the scope viewed. */
export interface ReportMarkRow extends ReportRow {
  /** The mark holds today, so it counts up to today. */
  readonly today: boolean;
}

/**
 * The tables of Báo cáo (spec Phase 4 §4.4, mockup reports.html 2a–2e), shared by the screen and
 * the Excel export. A table that would repeat Tổng hợp is null: Theo team in the Team scope, Theo
 * team and Theo RM in the RM scope. Theo mốc has no Tổng: it adds up to Tổng hợp.
 */
export interface ReportRows {
  readonly summary: ReportRow;
  readonly byTeam: ReportTable | null;
  readonly byRm: ReportTable | null;
  readonly byMark: readonly ReportMarkRow[];
}

/** The four tables of numbers of Sổ số (mockup bao-cao.html `#ledger`); HĐ hủy is a list. */
export type LedgerTable = 'results' | 'conversion' | 'appointments' | 'customers';

/** All five tabs of Sổ số (G3 đợt e điểm 7). */
export type LedgerTab = LedgerTable | 'cancelled';

/** A figure column key of Sổ số: one of Báo cáo, KH đang mở, or KPI tháng · đạt. */
export type LedgerColumnKey = ReportColumnKey | 'open' | 'target';

/**
 * Where Báo cáo lands when opened from Tổng quan (mockup bao-cao.html `#arrive`, G3 đợt e điểm 8, 9):
 * Bản tin (optionally scrolled to its KPI tháng line) or Sổ số on a table and highlighted column
 * (`scope: 'all'` widens a Team scope to Toàn bộ so every team is listed, luật 6).
 */
export type ReportTarget =
  | { readonly face: 'bulletin'; readonly anchor?: 'monthTarget' }
  | {
      readonly face: 'ledger';
      readonly table: LedgerTab;
      readonly column?: LedgerColumnKey;
      readonly scope?: 'all';
    };

/** What Báo cáo opens on: its period and the place inside it. */
export interface ReportOpening {
  readonly period: Period;
  readonly target: ReportTarget;
}

const DEFAULT_TARGET: ReportTarget = { face: 'bulletin' };

/** What Tổng quan asked Báo cáo to open on, until Báo cáo has opened on it. */
let asked: ReportOpening | null = null;

/**
 * Tổng quan opens Báo cáo at `period` and optionally a specific place (`at`, mockup bao-cao.html
 * `#arrive`); omitting `at` opens Bản tin of `period`.
 */
export function openReportAt(period: Period, at: ReportTarget = DEFAULT_TARGET): void {
  asked = { period, target: at };
}

/**
 * What Báo cáo opens on: what Tổng quan asked for, else Bản tin of the month of today. Read as the
 * screen is first drawn; `reportOpened` then forgets it, so the sidebar opens on Bản tin of the
 * month of today with no column highlighted.
 */
export const reportOpening = (today: CalendarDate): ReportOpening =>
  asked ?? { period: periodOf('month', today), target: DEFAULT_TARGET };

/** The period Báo cáo opens on (`reportOpening(today).period`). */
export const reportPeriod = (today: CalendarDate): Period => reportOpening(today).period;

/** Báo cáo is open: a later visit opens on Bản tin of the month of today again. */
export function reportOpened(): void {
  asked = null;
}

/** The six stages of KH cuối kỳ, in the order of the columns. */
const REPORT_STAGES = [
  'N4',
  'N3',
  'N2',
  'N1',
  'ON_HOLD',
  'LOST',
] as const satisfies readonly CustomerStage[];

/** The Kết quả columns that are a count or a sum of money. */
type MetricSum =
  | 'rfCount'
  | 'submittedCount'
  | 'caseSize'
  | 'issuedCount'
  | 'cancelledCount'
  | 'netCount'
  | 'issuedFyp'
  | 'cancelledFyp'
  | 'revenue';
const APPOINTMENT_SUMS = ['met', 'missed', 'unrecorded', 'planned', 'total'] as const;

const total = <K extends string>(
  keys: readonly K[],
  parts: readonly Readonly<Record<K, number>>[],
): Record<K, number> =>
  Object.fromEntries(
    keys.map((key) => [key, parts.reduce((sum, part) => sum + part[key], 0)]),
  ) as Record<K, number>;

/**
 * Counts and money add up; the close rate of a sum is Σ issued ÷ Σ RF (§4.1, G09–G11), the cancel
 * rate Σ cancelled ÷ Σ issued (`sumMetrics`, golden G30, G31). Whether there are results and
 * stages yet comes from the period, not the rows, so a table without rows still matches Tổng hợp:
 * 0 once the period has started, "—" before.
 */
function sumFigures(
  rows: readonly ReportFigures[],
  has: { readonly results: boolean; readonly stages: boolean },
): ReportFigures {
  return {
    appointments: total(
      APPOINTMENT_SUMS,
      rows.map((row) => row.appointments),
    ),
    metrics: has.results
      ? sumMetrics(rows.flatMap((row) => (row.metrics ? [row.metrics] : [])))
      : null,
    stages: has.stages
      ? total(
          REPORT_STAGES,
          rows.flatMap((row) => (row.stages ? [row.stages] : [])),
        )
      : null,
  };
}

/** Beside the Tổng hợp heading: the scope with its RM count, or an RM with its team. */
export function summaryMeta(
  scope: Scope,
  people: readonly Person[],
  teams: readonly Team[],
): string {
  const name = scopeName(scope, teams, people);
  if (scope.kind === 'rm') {
    const teamId = people.find((person) => person.id === scope.rmId)?.teamId;
    return joinParts([name, teams.find((team) => team.id === teamId)?.name ?? '']);
  }
  const rms = people.filter(
    (person) => isRm(person) && (scope.kind === 'all' || person.teamId === scope.teamId),
  );
  return t('reports.summaryMeta', { name, rm: rms.length });
}

/** `T2 12/10`; with its year when the period spans two years. */
function dayName(date: CalendarDate, withYear: boolean): string {
  return t('reports.mark.day', {
    weekday: t(`weekday.${weekdayOf(date)}`),
    date: withYear ? formatDate(date) : formatDayMonth(date),
  });
}

/**
 * The name of a Theo mốc row (mockup reports.html 2c–2e): a day `T2 12/10`, a month of the year
 * `Tháng 10`, a week or a month of a custom range `05–11/10`; a week cut at the start of the month
 * names its weekdays, a mark counted up to today says so.
 */
function markName(mark: Period, period: Period, today: CalendarDate): string {
  const withYear = period.start.year !== period.end.year;
  const oneDay = compareDates(mark.start, mark.end) === 0;
  const name =
    period.kind === 'year'
      ? t('reports.mark.month', { month: mark.start.month })
      : oneDay
        ? dayName(mark.start, withYear)
        : t('reports.mark.range', {
            from: formatDayOfMonth(mark.start),
            to: withYear ? formatDate(mark.end) : formatDayMonth(mark.end),
          });
  const notes = [
    period.kind === 'month' &&
      !oneDay &&
      weekdayOf(mark.start) !== 1 &&
      t('reports.mark.weekdays', {
        from: t(`weekday.${weekdayOf(mark.start)}`),
        to: t(`weekday.${weekdayOf(mark.end)}`),
      }),
    oneDay && isInPeriod(today, mark) && t('reports.mark.today'),
    // A mark ending today is counted whole; one with days after today only up to today.
    !oneDay &&
      isInPeriod(today, mark) &&
      compareDates(today, mark.end) < 0 &&
      t('reports.mark.until', { date: formatDayMonth(today) }),
  ];
  const note = joinParts(notes);
  return note ? t('reports.mark.noted', { name, note }) : name;
}

/**
 * The figures of each of `marks` for `scope`, counted as a report row is, in one pass over the
 * data: appointments over the whole mark, results up to today, customers at its snapshot day; a
 * mark after today has its appointments only. The marks run earliest first and never overlap
 * (`markIndexer`), as the marks of a period and the periods of Xu hướng do.
 */
export function markFigures(
  data: ReportData,
  marks: readonly Period[],
  scope: Scope,
  today: CalendarDate,
): ReportFigures[] {
  const series = stageSnapshotSeries(data.customers, data.transitions, data.people);
  const appointments = appointmentCountsByMark(data.appointments, marks, scope, data.people, today);
  const metrics = eachMark(
    marks.map((mark) => countedWindow(mark, today)),
    (windows) => periodMetricsByMark(data, windows, scope),
  );
  const stages = eachMark(
    marks.map((mark) => snapshotDate(mark, today)),
    (days) => series(days, scope),
  );
  return marks.map((_, index) => ({
    appointments: appointments[index]!,
    metrics: metrics[index] ?? null,
    stages: stages[index] ?? null,
  }));
}

/**
 * The report rows for `period` and `scope` viewed on `today` (spec Phase 4 §4.4): appointments over
 * the whole period, results up to today, customers by stage at the snapshot day. Teams by name; RM
 * by team, then name, as `rmOptions` lists them, an RM without numbers still with its row. Theo mốc
 * counts each mark the same way (`markFigures`).
 */
export function reportRows(
  data: ReportData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): ReportRows {
  const counted = countedWindow(period, today);
  const date = snapshotDate(period, today);
  // Each record is grouped by RM once; every row then adds up the RM of its scope (DR-20).
  const counts = appointmentCountsByScope(data.appointments, period, data.people, today);
  const metrics = counted && periodMetricsByScope(data, counted);
  const stages = date && stageSnapshotByScope(data.customers, data.transitions, data.people, date);
  const figures = (of: Scope): ReportFigures => ({
    appointments: counts(of),
    metrics: metrics && metrics(of),
    stages: stages && stages(of),
  });
  const totalRow = (rows: readonly ReportRow[]): ReportRow => ({
    key: 'total',
    name: t('reports.total'),
    team: null,
    ...sumFigures(rows, { results: counted !== null, stages: date !== null }),
  });
  const table = (rows: readonly ReportRow[]): ReportTable => ({ rows, total: totalRow(rows) });

  const summary: ReportRow = {
    key: 'summary',
    name: scopeName(scope, data.teams, data.people),
    team: null,
    ...figures(scope),
  };
  const marks = reportMarks(period);
  const markRows = markFigures(data, marks, scope, today);
  const byMark = marks.map((mark, index): ReportMarkRow => ({
    key: formatDate(mark.start),
    name: markName(mark, period, today),
    team: null,
    today: isInPeriod(today, mark),
    ...markRows[index]!,
  }));
  if (scope.kind === 'rm') return { summary, byTeam: null, byRm: null, byMark };

  const teamName = new Map(data.teams.map((team) => [team.id, team.name]));
  const people = new Map(data.people.map((person) => [person.id, person]));
  const rms = rmOptions(data.people, data.teams)
    .map(({ value }) => people.get(value))
    .filter((rm): rm is Person => rm !== undefined)
    .filter((rm) => scope.kind === 'all' || rm.teamId === scope.teamId)
    .map((rm): ReportRow => ({
      key: rm.id,
      name: rm.name,
      team: (rm.teamId && teamName.get(rm.teamId)) ?? '',
      ...figures({ kind: 'rm', rmId: rm.id }),
    }));
  if (scope.kind === 'team') return { summary, byTeam: null, byRm: table(rms), byMark };

  const teams = [...data.teams]
    .sort((a, b) => byName(a.name, b.name))
    .map((team): ReportRow => ({
      key: team.id,
      name: team.name,
      team: null,
      ...figures({ kind: 'team', teamId: team.id }),
    }));
  return { summary, byTeam: table(teams), byRm: table(rms), byMark };
}

/** The groups of the figure columns, in their order: Lịch hẹn · Kết quả · KH cuối kỳ. */
type ReportGroup = 'appointments' | 'results' | 'stages';

type ReportColumnKey =
  (typeof APPOINTMENT_SUMS)[number] | MetricSum | RateKey | (typeof REPORT_STAGES)[number];

/**
 * A figure column of the report tables. `ledgerColumns` and the Excel export (`report-workbook.ts`,
 * until E5a) read this single list (DR6-67).
 */
export interface ReportColumn {
  /** Which figure; the table colours some headings by it. */
  readonly key: ReportColumnKey;
  readonly group: ReportGroup;
  readonly label: string;
  /** How Excel writes the number: money in đồng (its heading says so), a rate in %. */
  readonly format: 'count' | 'money' | 'percent';
  /**
   * The number Excel adds up, below 0 for more cancelled than issued (the screen writes it in red);
   * null leaves its cell empty, where the screen shows "—".
   */
  readonly value: (figures: ReportFigures) => number | null;
  /** The cell on screen: money short (`1.9 tỷ`), "—" for a number not there yet. */
  readonly text: (figures: ReportFigures) => string;
}

/** A column of a count, or of money, written short on screen; "-" first below 0 (ADR-0018). */
function figureColumn(
  key: ReportColumnKey,
  group: ReportGroup,
  label: string,
  value: (figures: ReportFigures) => number | null,
  format: 'count' | 'money' = 'count',
): ReportColumn {
  const write = format === 'money' ? formatAmountCompact : formatSignedNumber;
  const text = (figures: ReportFigures) => {
    const figure = value(figures);
    return figure === null ? t('overview.none') : write(figure);
  };
  return { key, group, label, format, value, text };
}

/** Kết quả, there once the period has started. */
const result = (key: MetricSum, label: string, format?: 'money') =>
  figureColumn(key, 'results', label, ({ metrics }) => metrics?.[key] ?? null, format);

/** A rate of Kết quả: Excel keeps the fraction and shows it as %; nothing to divide by, "—". */
const rate = (key: RateKey): ReportColumn => ({
  key,
  group: 'results',
  label: t(`overview.kpi.${key}`),
  format: 'percent',
  value: ({ metrics }) => {
    const fraction = metrics?.[key];
    return fraction ? fraction.numerator / fraction.denominator : null;
  },
  text: ({ metrics }) => rateText(metrics?.[key] ?? null),
});

/**
 * The 22 figure columns: Lịch hẹn over the whole period (Đã gặp, Dời – hủy – không đến, Chưa ghi
 * kết quả, Dự kiến, Tổng) · Kết quả up to today (Chuyển RF, HĐ nộp, Case size, HĐ phát hành, then
 * part B: HĐ hủy, Tổng số HĐ, FYP phát hành, FYP hủy, Doanh số = FYP phát hành − FYP hủy, Tỷ lệ
 * hủy; then Tỷ lệ chốt, in the order of bao-cao.html Kết quả) · KH cuối kỳ (N4, N3, N2, N1, Tạm
 * hoãn, Mất cơ hội).
 */
export const REPORT_COLUMNS: readonly ReportColumn[] = [
  ...APPOINTMENT_SUMS.map((key) =>
    figureColumn(key, 'appointments', t(`reports.col.${key}`), (row) => row.appointments[key]),
  ),
  result('rfCount', t('overview.kpi.rf')),
  result('submittedCount', t('overview.kpi.submitted')),
  result('caseSize', t('overview.kpi.caseSize'), 'money'),
  result('issuedCount', t('overview.kpi.issued')),
  result('cancelledCount', t('overview.kpi.cancelled')),
  result('netCount', t('overview.kpi.net')),
  result('issuedFyp', t('overview.kpi.issuedFyp'), 'money'),
  result('cancelledFyp', t('overview.kpi.cancelledFyp'), 'money'),
  result('revenue', t('overview.kpi.revenue'), 'money'),
  rate('cancelRate'),
  rate('closeRate'),
  ...REPORT_STAGES.map((stage) =>
    figureColumn(stage, 'stages', t(`stage.${stage}`), ({ stages }) => stages?.[stage] ?? null),
  ),
];

/** A group heading over the columns: from its first column, as many as it spans. */
interface ReportGroupHeading {
  readonly group: ReportGroup;
  readonly label: string;
  /** Index in `REPORT_COLUMNS`. */
  readonly first: number;
  readonly span: number;
}

/** The headings of the groups, read off `REPORT_COLUMNS`: 5 · 11 · 6 columns. */
export const REPORT_GROUPS: readonly ReportGroupHeading[] = REPORT_COLUMNS.reduce<
  ReportGroupHeading[]
>((groups, { group }, index) => {
  const last = groups.at(-1);
  if (last?.group === group) groups.splice(-1, 1, { ...last, span: last.span + 1 });
  else groups.push({ group, label: t(`reports.group.${group}`), first: index, span: 1 });
  return groups;
}, []);

/** A row as the screen shows it, a cell per column. No number yet → "—"; 0 RF → "—" rate. */
export const reportCells = (figures: ReportFigures): string[] =>
  REPORT_COLUMNS.map((column) => column.text(figures));
