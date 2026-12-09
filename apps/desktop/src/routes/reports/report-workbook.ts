import type ExcelJS from 'exceljs';
import {
  formatDate,
  formatIsoDate,
  formatLocalTime,
  fromLocalDate,
  stripDiacritics,
  type CalendarDate,
  type Period,
  type Scope,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { moneySymbol } from '../money-view';
import type { ViewingText } from '../overview/overview-view';
import {
  ledgerColumns,
  ledgerFirstColumn,
  ledgerRows,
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
  setFigure,
  styleLine,
  TABLE_ROW,
  writePaperWorkbook,
  type FigureFormat,
  type LineKind,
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
    made: t('reports.brief.madeAt', {
      time: formatLocalTime(madeAt),
      date: formatDate(fromLocalDate(madeAt)),
    }),
  };
}

/** What the two ledger sheets are drawn from: the rows of Sổ số (E1a). */
export interface ReportBook {
  readonly period: Period;
  readonly scope: Scope;
  readonly rows: LedgerRows;
  /** The RM viewed, by name: the one row of Team – RM in the RM scope. */
  readonly rm: string;
}

/** The sheets of the file, in their order (E5b adds Tóm tắt first; E6a the last four). */
const SHEETS = ['ledger', 'marks'] as const;
type SheetKey = (typeof SHEETS)[number];

export const reportSheetCount = (): number => SHEETS.length;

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
  Record<SheetColumn['key'], (at: (key: SheetColumn['key']) => string) => string>
> = {
  netCount: (at) => `${at('issuedCount')}-${at('cancelledCount')}`,
  revenue: (at) => `${at('issuedFyp')}-${at('cancelledFyp')}`,
  cancelRate: (at) => `IFERROR(${at('cancelledCount')}/${at('issuedCount')},"")`,
  closeRate: (at) => `IFERROR(${at('issuedCount')}/${at('rfCount')},"")`,
  target: (at) => `IFERROR(${at('revenue')}/${at('kpi')},"")`,
  total: (at) => `SUM(${at('met')}:${at('planned')})`,
  open: (at) => `SUM(${at('N4')}:${at('N1')})`,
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

const money = (label: string) => t('reports.excel.money', { label, currency: moneySymbol() });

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

/**
 * The four named bands of a ledger sheet: Kết quả 8, Chuyển đổi 3, Lịch hẹn 5, Khách hàng cuối kỳ
 * 7; Team – RM of a Month adds KPI tháng and Đạt KPI to Kết quả, outside the RM scope (G3 đợt e
 * điểm 9, 11; ADR-0011 phụ lục đợt e).
 */
function sheetBands(period: Period, scope: Scope, sheet: SheetKey) {
  const of = (table: Parameters<typeof ledgerColumns>[0]) =>
    ledgerColumns(table, period, scope, sheet === 'ledger' ? 'team' : 'mark');
  return [
    {
      label: t('reports.ledger.tab.results'),
      columns: of('results')
        .flatMap((c) => sheetColumn(c))
        .sort((a, b) => RESULTS_LAST.indexOf(a.key) - RESULTS_LAST.indexOf(b.key)),
    },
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
  readonly folded?: boolean;
  readonly sum?: (column: SheetColumn, letter: string) => string | undefined;
}

/** The first row of the table, under the bands and the headings. */
const FIRST = TABLE_ROW + 2;

/** `SUM` of a column over rows `from` … `to`, unless `skip`: KPI tháng is not the sum of its RMs. */
const sumOver =
  (from: number, to: number, skip: (column: SheetColumn) => boolean) =>
  (column: SheetColumn, letter: string) =>
    skip(column) ? undefined : `SUM(${letter}${from}:${letter}${to})`;
const noKpi = (column: SheetColumn) => column.key === 'kpi';

/**
 * Team – RM: each team, then its RMs folded under it (Toàn bộ), or the RMs of the team, then Tổng;
 * the RM scope has its one row. Theo mốc: the marks, then Tổng.
 */
function sheetLines({ rows, rm }: ReportBook, sheet: SheetKey): Line[] {
  const lines: Line[] = [];
  const total = (sum?: Line['sum']) =>
    lines.push({ row: rows.total, name: rows.total.name, kind: 'total', sum });
  if (sheet === 'marks') {
    const marks = rows.byMark;
    for (const row of marks) lines.push({ row, name: row.name, kind: 'detail' });
    // Tổng adds up the marks, but for the customers at the end of the period, and for a count it
    // has more of than the marks show: a meeting moved or cancelled ahead of a mark after today,
    // whose cells are "—" (review of PR 1750).
    const shown = (column: SheetColumn) =>
      marks.reduce((sum, row) => sum + (column.value(row) ?? 0), 0);
    const skip = (column: SheetColumn) =>
      column.snapshot || shown(column) !== column.value(rows.total);
    total(sumOver(FIRST, FIRST + marks.length - 1, skip));
    return lines;
  }
  if (!rows.byTeam) return [{ row: rows.total, name: rm, kind: 'detail' }];
  const teams: number[] = [];
  for (const { team, rms } of rows.byTeam) {
    const at = FIRST + lines.length;
    if (team) {
      teams.push(at);
      const sum = rms.length ? sumOver(at + 1, at + rms.length, noKpi) : undefined;
      lines.push({ row: team, name: team.name, kind: 'team', sum });
    }
    for (const row of rms) lines.push({ row, name: row.name, kind: 'detail', folded: !!team });
  }
  if (teams.length) total((_, letter) => teams.map((at) => `${letter}${at}`).join('+'));
  else total(lines.length ? sumOver(FIRST, FIRST + lines.length - 1, noKpi) : undefined);
  return lines;
}

/** Names and columns wide enough to read; a heading wraps. */
const NAME_WIDTH = 26;
const FIGURE_WIDTH = 13;

function addLedgerSheet(
  workbook: ExcelJS.Workbook,
  book: ReportBook,
  meta: ReportWorkbookMeta,
  sheet: SheetKey,
) {
  const { period, scope } = book;
  const bands = sheetBands(period, scope, sheet);
  const columns = bands.flatMap((band) => band.columns);
  const worksheet = addPaperSheet(workbook, {
    name: t(`reports.excel.sheet.${sheet}`),
    title: t(`reports.excel.title.${sheet}`),
    subtitle: joinParts([meta.period, meta.scope, meta.made]),
    widths: [NAME_WIDTH, ...columns.map(() => FIGURE_WIDTH)],
    headRows: 2,
  });
  const first =
    sheet === 'marks'
      ? ledgerFirstColumn(period, scope, 'mark')
      : t(scope.kind === 'all' ? 'reports.col.teamRm' : 'reports.col.rm');
  addHeadings(
    worksheet,
    bands.map(({ label, columns: each }) => ({ label, span: each.length })),
    [first, ...columns.map((column) => column.heading)],
  );
  const letterOf = (key: SheetColumn['key']) =>
    worksheet.getColumn(columns.findIndex((column) => column.key === key) + 2).letter;
  const bars: Record<'team' | 'detail', string[]> = { team: [], detail: [] };
  sheetLines(book, sheet).forEach((line, index) => {
    const y = FIRST + index;
    const row = worksheet.getRow(y);
    const name = row.getCell(1);
    name.value = cellText(line.name);
    if (line.folded) {
      row.outlineLevel = 1;
      name.alignment = { horizontal: 'left', indent: 1 };
    }
    // A row not begun has no formula (mockup `ledgerSheet`): its "—" cells are empty, yet a
    // meeting moved or cancelled ahead of its day counts in Tổng lịch (review of PR 1750).
    const begun = line.row.metrics !== null;
    columns.forEach((column, index) => {
      const value = column.value(line.row);
      if (value === null && !(RATES.has(column.key) && begun)) return;
      const own = column.computed ? FORMULA[column.key] : undefined;
      const formula = !begun
        ? undefined
        : own
          ? own((key) => `${letterOf(key)}${y}`)
          : line.sum?.(column, letterOf(column.key));
      setFigure(row.getCell(index + 2), { value, format: column.format, formula });
    });
    if (line.kind !== 'total') bars[line.kind].push(`${letterOf('revenue')}${y}`);
    styleLine(row, line.kind, columns.length + 1);
  });
  // A team against the largest team, an RM or a mark against the largest of its kind.
  for (const cells of [bars.team, bars.detail])
    if (cells.length) addDataBar(worksheet, cells.join(' '));
  if (bars.team.length) {
    worksheet.properties.outlineLevelRow = 1;
    worksheet.properties.outlineProperties = { summaryBelow: false, summaryRight: true };
  }
}

/**
 * The report as an `.xlsx` file (ADR-0011 phụ lục đợt e, mockup bao-cao.html `#excel`): the two
 * ledger sheets, Team – RM and Theo mốc, each row with every figure of Sổ số in four named bands.
 * Figures stay numbers (money in the currency of the data, the two rates fractions shown as %), and
 * the computed cells, the team rows and Tổng are formulas with their results, so Excel goes on
 * counting what the receiver changes; a "—" of the screen is an empty cell.
 */
export async function buildReportWorkbook(
  book: ReportBook,
  meta: ReportWorkbookMeta,
): Promise<Uint8Array<ArrayBuffer>> {
  // Loaded on the first export only: the library is most of the size of the app's code.
  const { default: Excel } = await import('exceljs');
  const workbook = new Excel.Workbook();
  for (const sheet of SHEETS) addLedgerSheet(workbook, book, meta, sheet);
  return writePaperWorkbook(workbook);
}

/** What Xuất Excel exports: Sổ số of the period and scope viewed. */
export interface ExportedReport {
  readonly data: LedgerData;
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

/**
 * Builds the report's workbook and gives it to `write` under its file name. A failure says only at
 * which step it happened, so the line under Lọc names the right cause.
 */
export async function exportReport(
  { data, period, scope, viewing, today, madeAt }: ExportedReport,
  write: (name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<string | undefined>,
): Promise<ExportOutcome> {
  let name: string;
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    name = reportFileName(period, viewing.scope, today);
    const rm = data.people.find((person) => scope.kind === 'rm' && person.id === scope.rmId);
    const book = {
      period,
      scope,
      rows: ledgerRows(data, period, scope, today),
      rm: rm?.name ?? '',
    };
    bytes = await buildReportWorkbook(book, reportWorkbookMeta(viewing, madeAt));
  } catch {
    return { kind: 'failed', step: 'build' };
  }
  try {
    return { kind: 'exported', name, path: await write(name, bytes) };
  } catch {
    return { kind: 'failed', step: 'write' };
  }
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
const slug = (text: string) =>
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
