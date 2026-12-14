import type ExcelJS from 'exceljs';
import {
  addMoney,
  formatDate,
  formatIsoDate,
  formatLocalTime,
  formatNumber,
  formatPercentage,
  fromLocalDate,
  highlights,
  isInPeriod,
  stripDiacritics,
  type CalendarDate,
  type HighlightsData,
  type Period,
  type Scope,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { forecastTable, type ForecastTable } from '../forecast/forecast-view';
import { formatAmountCompact } from '../money-view';
import { highlightText, noHighlightText, type HighlightText } from '../overview/highlight-text';
import type { KpiDelta, ViewingText } from '../overview/overview-view';
import {
  briefGoal,
  briefHeadline,
  briefLead,
  briefTrend,
  comparedLine,
  comparedRange,
  figureChange,
  figureFormula,
  reportDefinitions,
  type BriefHeadline,
  type BriefTrend,
} from './brief-view';
import { addForecastSheet, forecastDefinitions, forecastToday } from './forecast-workbook';
import {
  cancelledHeads,
  cancelledPolicies,
  figureLook,
  ledgerColumns,
  ledgerFirstColumn,
  ledgerHeadline,
  ledgerRows,
  type CancelledRow,
  type HeadlineFigure,
  type LedgerColumn,
  type LedgerData,
  type LedgerRow,
  type LedgerRows,
} from './ledger-view';
import {
  addDataBar,
  addHeadings,
  addPaperSheet,
  cellText,
  currencyHeading,
  newPaperWorkbook,
  PAPER,
  setDate,
  setFigure,
  setText,
  styleLine,
  TABLE_ROW,
  writePaperWorkbook,
  type FigureFormat,
  type LineKind,
  type PaperLogo,
} from './paper-workbook';
import type { LedgerColumnKey } from './reports-view';

/** What row 2 of every sheet says: the period, the scope, when the file was drawn up. */
export interface ReportWorkbookMeta {
  /** The period viewed, with the days counted when it is in progress. */
  readonly period: string;
  readonly scope: string;
  /** "Lập lúc 13:35 ngày 15/10/2026", as the letterhead of Bản tin. */
  readonly made: string;
}

/**
 * The facts of row 2: the period and the scope as the line under the name of the screen gives them
 * (`ViewingBar`), and the time Xuất Excel was pressed.
 */
export function reportWorkbookMeta(
  { period, mtd, range: counted, scope }: ViewingText,
  madeAt: Date,
): ReportWorkbookMeta {
  const range = counted && (mtd ? t('reports.excel.mtd', { range: counted }) : counted);
  return {
    period: range ? t('reports.excel.period', { period, range }) : period,
    scope,
    made: madeText(madeAt),
  };
}

/** "Lập lúc 13:35 ngày 15/10/2026": when a file was drawn up, at the end of row 2 of its sheets. */
export const madeText = (madeAt: Date): string =>
  t('reports.brief.madeAt', {
    time: formatLocalTime(madeAt),
    date: formatDate(fromLocalDate(madeAt)),
  });

/** The change of a number of Tóm tắt, said in full; a tone of null when the number is not compared. */
export interface SummaryChange {
  readonly tone: KpiDelta['tone'] | null;
  readonly text: string;
}

/**
 * One of the four numbers of Tóm tắt: how it is worked out, as Bản tin writes it, and its change
 * said in full (`summaryChange`).
 */
export interface SummaryFigure {
  readonly key: HeadlineFigure['key'];
  readonly formula: string;
  /** Null when the four numbers are not compared (`ReportSummary.notCompared`). */
  readonly change: SummaryChange | null;
}

/**
 * The change of one of the four numbers in its own cell, with the days it is against, so it reads
 * without a line of its own (Owner on PR 1752, for the pill of Bản tin and its line "Mức đổi so
 * với …"): "▼ giảm 108.5 tr so với 01/08 – 15/08", "Không đổi so với …", in the tone and size of
 * `figureChange`; "Không so với …" for a rate with nothing to divide by. A rate changes by "12.5%",
 * not the "12.5 điểm %" of Bản tin (Owner on PR 1752, after the samples of 4182bac).
 */
export function summaryChange(figure: HeadlineFigure, range: string): SummaryChange {
  const change = figureChange(figure);
  if (!change) return { tone: null, text: t('reports.excel.change.none', { range }) };
  if (change.tone === 'same') {
    return { tone: 'same', text: t('reports.excel.change.same', { range }) };
  }
  const by = figure.change!;
  const size = Math.abs(by);
  const value =
    figure.key === 'revenue'
      ? formatAmountCompact(size)
      : figure.key === 'netCount'
        ? formatNumber(size)
        : t('reports.excel.change.rate', { value: formatPercentage(size) });
  const key = by > 0 ? 'reports.excel.change.up' : 'reports.excel.change.down';
  return { tone: change.tone, text: t(key, { value, range }) };
}

/** The words of Tóm tắt: those of page 1 of Bản tin (E1a, E1b, D7). */
export interface ReportSummary {
  readonly sentence: BriefHeadline;
  readonly lead: readonly string[];
  /** Doanh số, Tổng số HĐ, Tỷ lệ chốt, Tỷ lệ hủy; null before the period starts. */
  readonly figures: readonly SummaryFigure[] | null;
  /** Why the four numbers are not compared, as Bản tin says it (`comparedLine`); null when they are. */
  readonly notCompared: string | null;
  /** "KPI tháng … · đã đạt …" in a Month outside the RM scope (`briefGoal`), else null. */
  readonly goal: string | null;
  /** Nhận xét: the sentences of Điểm nhấn, four at most. */
  readonly notes: readonly HighlightText[];
}

/** What the file is drawn from: Sổ số, and the appointments of Điểm nhấn (Forecast). */
export type ExportData = LedgerData & Pick<HighlightsData, 'appointments'>;

/** Page 1 of Bản tin for the period and scope, in words, by the functions of Bản tin. */
export function reportSummary(
  data: ExportData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
  total: LedgerRow,
): ReportSummary {
  const headline = ledgerHeadline(data, period, scope, today);
  const range = headline && comparedRange(headline, period, today);
  const goal = headline && briefGoal(total, period, today);
  const view = { period, teams: data.teams, people: data.people };
  const notes =
    headline && highlights({ ...data, targets: data.teamTargets }, period, scope, today);
  return {
    sentence: briefHeadline(data, period, today, headline),
    lead: briefLead(data, period, scope, today, headline),
    figures:
      headline?.figures.map((figure) => ({
        key: figure.key,
        formula: figureFormula(figure),
        change: range ? summaryChange(figure, range) : null,
      })) ?? null,
    notCompared: headline && !range ? comparedLine(headline, period, today) : null,
    goal:
      goal &&
      joinParts([
        t('reports.brief.goal', { amount: goal.target }),
        t('reports.brief.goal.reached', { value: goal.reached }),
        goal.tail,
      ]),
    notes: (notes ?? []).map((one) => highlightText(one, view)),
  };
}

/**
 * What the sheets are drawn from: the rows of Sổ số and its list HĐ hủy (E1a), the words of Tóm
 * tắt, Xu hướng of Bản tin (E1b), Forecast of `today` (D2a, D2b).
 */
export interface ReportBook {
  readonly period: Period;
  readonly scope: Scope;
  readonly today: CalendarDate;
  readonly rows: LedgerRows;
  /** The RM viewed, by name: the one row of Team – RM in the RM scope. */
  readonly rm: string;
  readonly summary: ReportSummary;
  readonly cancelled: readonly CancelledRow[];
  /** Null when the report has no sheet Xu hướng, none Forecast. */
  readonly trend: BriefTrend | null;
  readonly forecast: ForecastTable | null;
  /** The sheets of the file, in their order: `buildReportWorkbook` adds them, the line after counts. */
  readonly sheets: readonly ReportSheet[];
}

/** The seven sheets of the file, in their order (G3 đợt e điểm 11). */
const SHEETS = [
  'summary',
  'ledger',
  'marks',
  'cancelled',
  'trend',
  'forecast',
  'definitions',
] as const;
type ReportSheet = (typeof SHEETS)[number];

/**
 * The sheets of a report, in their order: Xu hướng only where Bản tin has it, a Week, Month or Year
 * of two periods at least (`briefTrend`; mockup `sheetsOf`); Forecast while the period is in
 * progress (Owner 11/11/2026: a period over has none).
 */
const sheetsOf = (trend: BriefTrend | null, forecast: ForecastTable | null): ReportSheet[] =>
  SHEETS.filter((sheet) => (sheet !== 'trend' || trend) && (sheet !== 'forecast' || forecast));

/** A figure column of the ledger sheets; KPI tháng is the amount of Đạt KPI (`target`). */
interface SheetColumn {
  readonly key: LedgerColumnKey | 'kpi';
  readonly heading: string;
  readonly format: FigureFormat;
  readonly value: (row: LedgerRow) => number | null;
  /** From other cells of its row: a formula (`FORMULA`). */
  readonly computed: boolean;
  /** Khách hàng cuối kỳ: Tổng of Theo mốc is the end of the period, not the sum of the marks. */
  readonly snapshot: boolean;
}

/** The formula of a computed column on a row, from the address of a cell of that row. */
const FORMULA: Partial<
  Record<SheetColumn['key'], (address: (key: SheetColumn['key']) => string) => string>
> = {
  netCount: (address) => `${address('issuedCount')}-${address('cancelledCount')}`,
  revenue: (address) => `${address('issuedFyp')}-${address('cancelledFyp')}`,
  cancelRate: (address) => `IFERROR(${address('cancelledCount')}/${address('issuedCount')},"")`,
  closeRate: (address) => `IFERROR(${address('issuedCount')}/${address('rfCount')},"")`,
  target: (address) => `IFERROR(${address('revenue')}/${address('kpi')},"")`,
  total: (address) => `SUM(${address('met')}:${address('planned')})`,
  open: (address) => `SUM(${address('N4')}:${address('N1')})`,
};
/** A rate of a row that has begun still divides, by 0 where the screen shows "—". */
const RATES = new Set<SheetColumn['key']>(['cancelRate', 'closeRate']);
/** Chuyển đổi without the two columns Kết quả has (mockup `XL_KEYS`). */
const CONVERSION = new Set<SheetColumn['key']>(['rfCount', 'submittedCount', 'caseSize']);
/**
 * The last of Kết quả in the file: Doanh số after the two rates, next to the KPI it is weighed
 * against (Owner on PR 1750, 09/12/2026; Sổ số and the mockup have it before the rates).
 */
const RESULTS_LAST: readonly SheetColumn['key'][] = ['revenue', 'kpi', 'target'];

const money = (label: string) => t('reports.excel.money', { label, currency: currencyHeading() });

function sheetColumn(column: LedgerColumn, snapshot = false): SheetColumn[] {
  const { key, label, format, value, computed } = column;
  const heading = format === 'money' ? money(label) : label;
  if (key !== 'target') return [{ key, heading, format, value, computed, snapshot }];
  return [
    {
      key: 'kpi',
      heading: money(t('reports.excel.kpi')),
      format: 'money',
      value: (row) => row.target,
      computed: false,
      snapshot,
    },
    { key, heading: t('reports.excel.kpiShare'), format, value, computed, snapshot },
  ];
}

/** Kết quả: a table by team of a Month adds KPI tháng and Đạt KPI, outside the RM scope. */
const resultColumns = (period: Period, scope: Scope, rows: 'team' | 'mark') =>
  ledgerColumns('results', period, scope, rows)
    .flatMap((c) => sheetColumn(c))
    .sort((a, b) => RESULTS_LAST.indexOf(a.key) - RESULTS_LAST.indexOf(b.key));

/** Kết quả of a table without Chuyển RF (Tóm tắt, Xu hướng): Tỷ lệ chốt is a number (`sumSheet`). */
const tableColumns = (period: Period, scope: Scope, rows: 'team' | 'mark') =>
  resultColumns(period, scope, rows).map((column) =>
    column.key === 'closeRate' ? { ...column, computed: false } : column,
  );

/**
 * The four named bands of a ledger sheet: Kết quả 8, Chuyển đổi 3, Lịch hẹn 5, Khách hàng cuối kỳ
 * 7; Team – RM of a Month adds KPI tháng and Đạt KPI to Kết quả, outside the RM scope (G3 đợt e
 * điểm 9, 11; ADR-0011 phụ lục đợt e).
 */
function sheetBands(period: Period, scope: Scope, rows: 'team' | 'mark') {
  const of = (table: Parameters<typeof ledgerColumns>[0]) =>
    ledgerColumns(table, period, scope, rows);
  return [
    { label: t('reports.ledger.tab.results'), columns: resultColumns(period, scope, rows) },
    {
      label: t('reports.ledger.tab.conversion'),
      columns: of('conversion')
        .filter((c) => CONVERSION.has(c.key))
        .flatMap((c) => sheetColumn(c)),
    },
    {
      label: t('reports.ledger.tab.appointments'),
      columns: of('appointments').flatMap((c) => sheetColumn(c)),
    },
    {
      label: t('reports.excel.customers'),
      columns: of('customers').flatMap((c) => sheetColumn(c, true)),
    },
  ];
}

/** A row of a sheet; `sum` gives the formula of a column that adds up other rows, if any. */
interface Line {
  readonly row: LedgerRow;
  readonly name: string;
  readonly kind: LineKind;
  readonly sum?: (column: SheetColumn, letter: string) => string | undefined;
}

/** The first row of the table of a ledger sheet, under the bands and the headings. */
const FIRST = TABLE_ROW + 2;

/** `SUM` of a column over rows `from` … `to`, unless `skip`: KPI tháng is not the sum of its RMs. */
const sumOver =
  (from: number, to: number, skip: (column: SheetColumn) => boolean) =>
  (column: SheetColumn, letter: string) =>
    skip(column) ? undefined : `SUM(${letter}${from}:${letter}${to})`;
const noKpi = (column: SheetColumn) => column.key === 'kpi';

/**
 * Team – RM: each team, then its RMs folded under it (Toàn bộ), or the RMs of the team, then Tổng;
 * the RM scope has its one row. Theo mốc: the marks, then Tổng. Tóm tắt, as page 1 of Bản tin: the
 * teams of Toàn bộ, else the marks, then Tổng. The table starts on row `first`.
 */
function sheetLines(
  { rows, rm, scope }: ReportBook,
  sheet: 'summary' | 'ledger' | 'marks',
  first: number,
): Line[] {
  const lines: Line[] = [];
  const total = (sum?: Line['sum']) =>
    lines.push({ row: rows.total, name: rows.total.name, kind: 'total', sum });
  if (sheet === 'marks' || (sheet === 'summary' && scope.kind !== 'all')) {
    const marks = rows.byMark;
    for (const row of marks) lines.push({ row, name: row.name, kind: 'detail' });
    // Tổng adds up the marks, but for the customers at the end of the period, and for a count it
    // has more of than the marks show: a meeting moved or cancelled ahead of a mark after today,
    // whose cells are "—" (review of PR 1750).
    const shown = (column: SheetColumn) =>
      marks.reduce((sum, row) => sum + (column.value(row) ?? 0), 0);
    const skip = (column: SheetColumn) =>
      column.snapshot || shown(column) !== column.value(rows.total);
    total(marks.length ? sumOver(first, first + marks.length - 1, skip) : undefined);
    return lines;
  }
  if (sheet === 'summary') {
    for (const { team } of rows.byTeam ?? [])
      if (team) lines.push({ row: team, name: team.name, kind: 'detail' });
    total(lines.length ? sumOver(first, first + lines.length - 1, () => false) : undefined);
    return lines;
  }
  if (!rows.byTeam) return [{ row: rows.total, name: rm, kind: 'detail' }];
  const teams: number[] = [];
  for (const { team, rms } of rows.byTeam) {
    const y = first + lines.length;
    if (team) {
      teams.push(y);
      const sum = rms.length ? sumOver(y + 1, y + rms.length, noKpi) : undefined;
      lines.push({ row: team, name: team.name, kind: 'team', sum });
    }
    for (const row of rms) lines.push({ row, name: row.name, kind: team ? 'sub' : 'detail' });
  }
  if (teams.length) total((_, letter) => teams.map((y) => `${letter}${y}`).join('+'));
  else total(lines.length ? sumOver(first, first + lines.length - 1, noKpi) : undefined);
  return lines;
}

/** The letter of the column of `key`, the figures from column `x` on (B, unless Xu hướng). */
const letterOf = (
  worksheet: ExcelJS.Worksheet,
  columns: readonly SheetColumn[],
  key: SheetColumn['key'],
  x = 2,
) => worksheet.getColumn(columns.findIndex((column) => column.key === key) + x).letter;

/**
 * The rows of a table from row `first`, its figures from column `x`, each a number or a formula with
 * its result, a data bar on Doanh số: a team against the largest team, an RM or a mark against the
 * largest of its kind.
 */
function writeLines(
  worksheet: ExcelJS.Worksheet,
  columns: readonly SheetColumn[],
  lines: readonly Line[],
  first: number,
  x = 2,
) {
  const letter = (key: SheetColumn['key']) => letterOf(worksheet, columns, key, x);
  const bars: Record<'team' | 'detail', string[]> = { team: [], detail: [] };
  lines.forEach((line, index) => {
    const y = first + index;
    const row = worksheet.getRow(y);
    row.getCell(1).value = cellText(line.name);
    // A row not begun has no formula (mockup `ledgerSheet`): its "—" cells are empty, yet a
    // meeting moved or cancelled ahead of its day counts in Tổng lịch (review of PR 1750).
    const begun = line.row.metrics !== null;
    columns.forEach((column, index) => {
      const value = column.value(line.row);
      if (value === null && !(RATES.has(column.key) && begun)) return;
      const own = column.computed ? FORMULA[column.key] : undefined;
      // A rate is never a sum: one not worked out of its row is its number (Tóm tắt).
      const formula = !begun
        ? undefined
        : own
          ? own((key) => `${letter(key)}${y}`)
          : column.format === 'percent'
            ? undefined
            : line.sum?.(column, letter(column.key));
      setFigure(row.getCell(index + x), { value, format: column.format, formula });
    });
    if (line.kind !== 'total')
      bars[line.kind === 'team' ? 'team' : 'detail'].push(`${letter('revenue')}${y}`);
    styleLine(row, line.kind, columns.length + x - 1);
  });
  for (const cells of [bars.team, bars.detail])
    if (cells.length) addDataBar(worksheet, cells.join(' '));
  if (lines.some((line) => line.kind === 'sub')) {
    worksheet.properties.outlineLevelRow = 1;
    worksheet.properties.outlineProperties = { summaryBelow: false, summaryRight: true };
  }
}

/**
 * Wide enough to read, money up to 100 tỷ in bold (review of PR 1750); a heading wraps, a count
 * one in two lines ("Total appointments").
 */
const WIDTH = { name: 26, money: 17, count: 16, percent: 13, date: 13 } as const;
/** Tóm tắt narrower, to read well on one sheet of A4. */
const SUMMARY_WIDTH = { name: 20, money: 16, count: 10, percent: 10 } as const;
/** Xu hướng wider: "Tuần 28/12/2026 – 03/01/2027 · tới hôm nay" whole, 42 characters. */
const TREND_NAME_WIDTH = 42;

const subtitleOf = (meta: ReportWorkbookMeta) => joinParts([meta.period, meta.scope, meta.made]);

function addLedgerSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  book: ReportBook,
  meta: ReportWorkbookMeta,
  sheet: 'ledger' | 'marks',
) {
  const { period, scope } = book;
  const bands = sheetBands(period, scope, sheet === 'ledger' ? 'team' : 'mark');
  const columns = bands.flatMap((band) => band.columns);
  const worksheet = addPaperSheet(workbook, logo, {
    name: t(`reports.excel.sheet.${sheet}`),
    title: t(`reports.excel.title.${sheet}`),
    subtitle: subtitleOf(meta),
    widths: [WIDTH.name, ...columns.map((column) => WIDTH[column.format])],
    headRows: 2,
  });
  const firstHeading =
    sheet === 'marks'
      ? ledgerFirstColumn(period, scope, 'mark')
      : t(scope.kind === 'all' ? 'reports.col.teamRm' : 'reports.col.rm');
  addHeadings(
    worksheet,
    bands.map(({ label, columns: each }) => ({ label, span: each.length })),
    [firstHeading, ...columns.map((column) => column.heading)],
  );
  writeLines(worksheet, columns, sheetLines(book, sheet, FIRST), FIRST);
}

/** The four numbers of Tóm tắt over columns A … I, 3 · 2 · 2 · 2 (mockup `sumSheet`). */
const FIGURE_SPAN = { revenue: 3, netCount: 2, closeRate: 2, cancelRate: 2 } as const;
/** A change for the better in the green of the paper, for the worse in its red. */
const TONE = { good: 'green', bad: 'red', same: 'ink2' } as const;
const SMALL = { size: 10 } as const;
/** Rows of Tóm tắt: the sentence, the lead, the four numbers from 7, its table from 14. */
const SUMMARY_ROW = { sentence: 4, lead: 5, figures: 7, goal: 12, table: 14 };

/**
 * Tóm tắt, page 1 of Bản tin on one sheet of A4 landscape (ADR-0011 phụ lục đợt e, mockup
 * `sumSheet`; landscape: Owner on PR 1752): the sentence and its lead; the four numbers, each a
 * formula of Tổng of the table, with how it is worked out and its change said in full
 * (`summaryChange`), or once why they are not compared; KPI tháng; Kết quả by team (a team, an RM:
 * by mark), with KPI tháng and Đạt KPI in a Month; Nhận xét. Before the period starts, the sentence
 * and lead.
 */
function addSummarySheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  book: ReportBook,
  meta: ReportWorkbookMeta,
) {
  const { period, scope, rows, summary } = book;
  const by = scope.kind === 'all' ? 'team' : 'mark';
  const columns = tableColumns(period, scope, by);
  const worksheet = addPaperSheet(workbook, logo, {
    name: t('reports.excel.sheet.summary'),
    title: t('reports.brief.title'),
    subtitle: subtitleOf(meta),
    widths: [SUMMARY_WIDTH.name, ...columns.map((column) => SUMMARY_WIDTH[column.format])],
  });
  const across = [1, columns.length + 1] as const;
  const { sentence, figures } = summary;
  const ink = sentence.negative ? 'red' : 'navy';
  setText(worksheet, SUMMARY_ROW.sentence, across, [
    { text: sentence.text, font: { size: 14, bold: true }, ink },
  ]);
  setText(worksheet, SUMMARY_ROW.lead, across, [{ text: summary.lead.join(' '), ink: 'ink2' }]);
  if (!figures) return;
  const head = SUMMARY_ROW.table;
  const lines = sheetLines(book, 'summary', head + 1);
  const total = head + lines.length;
  let from = 1;
  for (const { key, formula, change } of figures) {
    const span = [from, from + FIGURE_SPAN[key] - 1] as const;
    from = span[1] + 1;
    const y = SUMMARY_ROW.figures;
    const column = columns.find((each) => each.key === key)!;
    const { label } = figureLook(key);
    const heading = column.format === 'money' ? money(label) : label;
    setText(worksheet, y, span, [{ text: heading, font: SMALL, ink: 'ink3' }]);
    const value = column.value(rows.total);
    const none = value === null ? t('overview.none') : '';
    const cell = setText(worksheet, y + 1, span, [
      { text: none, font: { size: 18, bold: true }, ink: 'navy' },
    ]);
    if (value !== null) {
      const formula = `${letterOf(worksheet, columns, key)}${total}`;
      setFigure(cell, { value, format: column.format, formula });
    }
    for (let x = span[0]; x <= span[1]; x++) {
      worksheet.getCell(y + 1, x).border = {
        bottom: { style: 'medium', color: { argb: PAPER.gold } },
      };
    }
    setText(worksheet, y + 2, span, [{ text: formula, font: SMALL, ink: 'ink2' }]);
    if (change) {
      setText(worksheet, y + 3, span, [
        { text: change.text, font: SMALL, ink: change.tone ? TONE[change.tone] : 'ink3' },
      ]);
    }
  }
  if (summary.notCompared) {
    setText(worksheet, SUMMARY_ROW.figures + 3, across, [
      { text: summary.notCompared, font: SMALL, ink: 'ink3' },
    ]);
  }
  if (summary.goal) {
    setText(worksheet, SUMMARY_ROW.goal, across, [{ text: summary.goal, font: { bold: true } }]);
  }
  const firstHeading =
    by === 'team' ? t('reports.col.team') : ledgerFirstColumn(period, scope, 'mark');
  addHeadings(worksheet, [], [firstHeading, ...columns.map((column) => column.heading)], head);
  writeLines(worksheet, columns, lines, head + 1);
  const notes = total + 2;
  const label = t('reports.brief.notes').toUpperCase();
  setText(worksheet, notes, across, [
    { text: label, font: { ...SMALL, bold: true }, ink: 'goldInk' },
  ]);
  if (!summary.notes.length) {
    setText(worksheet, notes + 1, across, [{ text: noHighlightText(), ink: 'ink2' }]);
  }
  summary.notes.forEach(({ main, sub }, index) => {
    const after = sub ? [{ text: ` ${t('sep.dot')} ${sub}`, ink: 'ink2' as const }] : [];
    setText(worksheet, notes + 1 + index, across, [{ text: main, font: { bold: true } }, ...after]);
  });
}

/**
 * HĐ hủy (mockup `cutSheet`): the list of Sổ số, each policy cancelled in the period with the full
 * name of its customer, whatever the screen masks (ADR-0011 phụ lục đợt e); Tổng adds up FYP hủy.
 * None cancelled: the headings alone.
 */
function addCancelledSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  { cancelled }: ReportBook,
  meta: ReportWorkbookMeta,
) {
  const worksheet = addPaperSheet(workbook, logo, {
    name: t('reports.ledger.tab.cancelled'),
    title: t('reports.brief.cancelled'),
    subtitle: subtitleOf(meta),
    widths: [WIDTH.date, WIDTH.name, WIDTH.name, WIDTH.name, WIDTH.date, WIDTH.money],
    headRows: 1,
  });
  // The columns of the list of Sổ số (mockup `cutSheet`, without Số HĐ), FYP hủy last, in VNĐ.
  const headings = cancelledHeads().map(({ label }, index, all) =>
    index === all.length - 1 ? money(label) : label,
  );
  addHeadings(worksheet, [], headings);
  const first = TABLE_ROW + 1;
  cancelled.forEach((one, index) => {
    const row = worksheet.getRow(first + index);
    setDate(row.getCell(1), one.cancelledDate);
    [one.customer, one.rm, one.team].forEach((text, x) => {
      row.getCell(x + 2).value = cellText(text);
    });
    setDate(row.getCell(5), one.issuedDate);
    setFigure(row.getCell(6), { value: one.cancelledFyp, format: 'money' });
  });
  if (!cancelled.length) return;
  const y = first + cancelled.length;
  const total = worksheet.getRow(y);
  total.getCell(1).value = t('reports.total');
  total.getCell(2).value = t('reports.ledger.cancelled.count', { count: cancelled.length });
  const fyp = cancelled.reduce((sum, one) => addMoney(sum, one.cancelledFyp), 0);
  setFigure(total.getCell(6), { value: fyp, format: 'money', formula: `SUM(F${first}:F${y - 1})` });
  styleLine(total, 'total', headings.length);
}

/**
 * Xu hướng (mockup `trendSheet`): the periods of Bản tin, a row each, with their first and last
 * day counted, and Kết quả as Tóm tắt has it: KPI tháng and Đạt KPI in a Month outside the RM
 * scope, Doanh số after the two rates (Owner on PR 1750), with a data bar.
 */
function addTrendSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  { period, scope, today }: ReportBook,
  trend: BriefTrend,
  meta: ReportWorkbookMeta,
) {
  const columns = tableColumns(period, scope, 'team');
  const worksheet = addPaperSheet(workbook, logo, {
    name: t('reports.excel.sheet.trend'),
    title: trend.heading,
    subtitle: subtitleOf(meta),
    widths: [TREND_NAME_WIDTH, WIDTH.date, WIDTH.date, ...columns.map((c) => WIDTH[c.format])],
    headRows: 1,
  });
  const days = [t('reports.excel.trend.from'), t('reports.excel.trend.to')];
  addHeadings(worksheet, [], [trend.firstColumn, ...days, ...columns.map((c) => c.heading)]);
  const first = TABLE_ROW + 1;
  const lines = trend.rows.map((row) => ({ row, name: row.name, kind: 'detail' as const }));
  writeLines(worksheet, columns, lines, first, 4);
  trend.rows.forEach(({ period: { start, end }, untilToday }, index) => {
    const row = worksheet.getRow(first + index);
    setDate(row.getCell(2), start);
    setDate(row.getCell(3), untilToday ? today : end);
  });
}

/** A term and what it means, as the last page of Bản tin has it. */
export interface Definition {
  readonly term: string;
  readonly body: string;
}

/**
 * Định nghĩa (mockup `defSheet`): a metric a row, its name in bold, what it means beside it; the
 * file of the screen Forecast (E6b) has it too.
 */
export function addDefinitionsSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  definitions: readonly Definition[],
  subtitle: string,
): ExcelJS.Worksheet {
  const worksheet = addPaperSheet(workbook, logo, {
    name: t('reports.excel.sheet.definitions'),
    title: t('reports.def.title'),
    subtitle,
    widths: [24, 100],
    headRows: 1,
  });
  addHeadings(worksheet, [], [t('reports.excel.def.term'), t('reports.excel.def.body')]);
  definitions.forEach(({ term, body }, index) => {
    const y = TABLE_ROW + 1 + index;
    setText(worksheet, y, [1, 1], [{ text: term, font: { bold: true } }]);
    setText(worksheet, y, [2, 2], [{ text: body }]);
  });
  return worksheet;
}

/**
 * The report as an `.xlsx` file (ADR-0011 phụ lục đợt e, mockup bao-cao.html `#excel`): Tóm tắt,
 * page 1 of Bản tin; the two ledger sheets, Team – RM and Theo mốc, each row with every figure of
 * Sổ số in four named bands; HĐ hủy; Xu hướng and Forecast when the report has them (`sheets`
 * of the book); Định nghĩa. Each sheet has the logo over its heading. Figures stay numbers (money
 * in the currency of the data, the rates fractions shown as %, dates as Excel counts them), and the
 * computed cells, the team rows and Tổng are formulas with their results, so Excel goes on counting
 * what the receiver changes; a "—" of the screen is an empty cell.
 */
export async function buildReportWorkbook(
  book: ReportBook,
  meta: ReportWorkbookMeta,
): Promise<Uint8Array<ArrayBuffer>> {
  const { workbook, logo } = await newPaperWorkbook();
  for (const sheet of book.sheets) addReportSheet(workbook, logo, book, meta, sheet);
  return writePaperWorkbook(workbook);
}

/** Adds one sheet of the report to `workbook`, after those added before it. */
function addReportSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  book: ReportBook,
  meta: ReportWorkbookMeta,
  sheet: ReportSheet,
) {
  const { scope, rm, today, trend, forecast: table } = book;
  switch (sheet) {
    case 'summary':
      addSummarySheet(workbook, logo, book, meta);
      break;
    case 'ledger':
    case 'marks':
      addLedgerSheet(workbook, logo, book, meta, sheet);
      break;
    case 'cancelled':
      addCancelledSheet(workbook, logo, book, meta);
      break;
    case 'trend':
      if (trend) addTrendSheet(workbook, logo, book, trend, meta);
      break;
    case 'forecast':
      if (table) {
        const subtitle = joinParts([forecastToday(today), meta.scope, meta.made]);
        addForecastSheet(workbook, logo, { table, scope, rm, today, subtitle });
      }
      break;
    case 'definitions':
      addDefinitionsSheet(
        workbook,
        logo,
        [...reportDefinitions(), ...forecastDefinitions()],
        subtitleOf(meta),
      );
  }
}

/** What Xuất Excel exports: Sổ số of the period and scope viewed. */
export interface ExportedReport {
  readonly data: ExportData;
  readonly period: Period;
  readonly scope: Scope;
  readonly viewing: ViewingText;
  readonly today: CalendarDate;
  /** When Xuất Excel was pressed: the time row 2 of each sheet gives. */
  readonly madeAt: Date;
}

/** The step an export failed at: making the workbook, or writing (in web mode, handing) the file. */
export type ExportStep = 'build' | 'write';

export type ExportOutcome =
  | {
      readonly kind: 'exported';
      readonly name: string;
      /** Where the exe wrote the file; `undefined` when `write` handed it on (web mode). */
      readonly path: string | undefined;
    }
  | { readonly kind: 'failed'; readonly step: ExportStep };

/** Xuất Excel of Báo cáo: a file exported also says how many sheets it has, as the line after. */
export type ReportOutcome =
  | (Extract<ExportOutcome, { kind: 'exported' }> & { readonly sheets: number })
  | Extract<ExportOutcome, { kind: 'failed' }>;

/** A file of Báo cáo or Forecast, named and its tables read by `build` before it awaits anything. */
export async function exportWorkbook(
  build: () => readonly [name: string, bytes: Promise<Uint8Array<ArrayBuffer>>],
  write: (name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<string | undefined>,
): Promise<ExportOutcome> {
  let file: readonly [string, Uint8Array<ArrayBuffer>];
  try {
    const [name, bytes] = build();
    file = [name, await bytes];
  } catch {
    return { kind: 'failed', step: 'build' };
  }
  try {
    return { kind: 'exported', name: file[0], path: await write(...file) };
  } catch {
    return { kind: 'failed', step: 'write' };
  }
}

/**
 * Builds the report's workbook and gives it to `write` under its file name. A failure says only at
 * which step it happened, so the line under Lọc names the right cause.
 */
export async function exportReport(
  { data, period, scope, viewing, today, madeAt }: ExportedReport,
  write: (name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<string | undefined>,
): Promise<ReportOutcome> {
  let sheets = 0;
  const outcome = await exportWorkbook(() => {
    const rm = data.people.find((person) => scope.kind === 'rm' && person.id === scope.rmId);
    const rows = ledgerRows(data, period, scope, today);
    const summary = reportSummary(data, period, scope, today, rows.total);
    const trend = briefTrend(data, period, scope, today);
    const forecast = isInPeriod(today, period) ? forecastTable(data, scope, today) : null;
    const book: ReportBook = {
      period,
      scope,
      today,
      rows,
      rm: rm?.name ?? '',
      summary,
      trend,
      cancelled: cancelledPolicies(data, period, scope, today),
      forecast,
      sheets: sheetsOf(trend, forecast),
    };
    sheets = book.sheets.length;
    const name = reportFileName(period, viewing.scope, today);
    return [name, buildReportWorkbook(book, reportWorkbookMeta(viewing, madeAt))];
  }, write);
  return outcome.kind === 'exported' ? { ...outcome, sheets } : outcome;
}

/** Why an export failed, under "Không xuất được báo cáo"; `inFolder` is the exe's `exports\`. */
export const exportFailedHelp = (step: ExportStep, inFolder: boolean): string =>
  t(
    step === 'build'
      ? 'reports.exportBuildFailedHelp'
      : inFolder
        ? 'reports.exportFailedHelp'
        : 'reports.exportFailedHelpWeb',
  );

/**
 * The scope's part of a file name is cut to this, so the whole name stays within 120 characters:
 * Windows takes 255 per name, and the exe adds a `-n` suffix, `.claim` and `.tmp` to it.
 */
const SCOPE_SLUG_MAX = 60;

/** Lower-case ASCII letters and digits joined by `-`: `Team Đông Á` → `team-dong-a`. */
export const slug = (text: string) =>
  stripDiacritics(text.toLowerCase())
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, SCOPE_SLUG_MAX)
    .replace(/-$/, '');

/** The period as the file name gives it: `2026-10`, `2026`, a day, or its first and last day. */
function periodStamp({ kind, start, end }: Period): string {
  switch (kind) {
    case 'day':
      return formatIsoDate(start);
    case 'month':
      return formatIsoDate(start).slice(0, 7);
    case 'year':
      return String(start.year);
    case 'week':
    case 'custom':
      return t('reports.excel.fileRange', { from: formatIsoDate(start), to: formatIsoDate(end) });
  }
}

/**
 * `bao-cao_<period>_<scope>_<day>.xlsx` (mockup reports.html 2f), e.g.
 * `bao-cao_2026-10_toan-bo_2026-10-15.xlsx`: only ASCII letters, digits, `-` and `_`, as the exe's
 * export command takes them, and a long scope cut short (the sheets keep its full name). An export
 * of the same name gets a `-2` suffix there.
 */
export function reportFileName(period: Period, scope: string, today: CalendarDate): string {
  const parts = [t('reports.excel.file'), periodStamp(period), slug(scope), formatIsoDate(today)];
  return `${parts.join('_')}.xlsx`;
}
