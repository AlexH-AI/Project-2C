import type ExcelJS from 'exceljs';
import { CURRENCIES } from '@p2c/domain';
import { t } from '../../i18n';
import { dataCurrency } from '../../i18n/language';

/*
 * The look of every sheet the app writes (ADR-0011 phụ lục đợt e; mockup bao-cao.html `#excel`,
 * "Màu và kiểu chữ"): white paper, the report's name in navy over a champagne rule, navy headings
 * in champagne, team rows on the faintest champagne, Tổng ruled as a ledger, Calibri 11. Báo cáo
 * (E5a, E5b, E6a) and Forecast (E6b) draw their sheets with it.
 */

/** The paper palette of ADR-0011, as Excel writes a colour (ARGB). */
export const PAPER = {
  navy: 'FF16243A',
  gold: 'FFE9CF9A',
  goldInk: 'FF7A5A12',
  /** A team row: the faintest champagne of the mockup (`.xl-sheet tr.grp`). */
  goldFaint: 'FFFAF6EC',
  ink: 'FF1B2433',
} as const;

const FONT = { name: 'Calibri', size: 11 } as const;
const solid = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
});

/** Not a Char of XML 1.0: controls but tab and line breaks, lone surrogates, U+FFFE, U+FFFF. */
const NOT_XML = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/**
 * Text as a cell holds it, the one way every sheet writes a name or a sentence (DR6-191): no
 * character XML cannot carry, which would leave a file Excel refuses, and the `_` of a `_xHHHH_`
 * escaped, which Excel would otherwise read as the character of that code.
 */
export const cellText = (text: string): string =>
  text.replace(NOT_XML, '').replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_');

export type FigureFormat = 'count' | 'money' | 'percent';

/** Below 0 in red, as the screen writes it. */
const signed = (format: string) => `${format};[Red]-${format}`;

/** The number format of a figure: money as the currency of the data has it, a rate in %. */
export function numberFormat(format: FigureFormat): string {
  if (format === 'percent') return signed('0.0%');
  if (format === 'count' || !CURRENCIES[dataCurrency()].decimals) return signed('#,##0');
  return signed('#,##0.00');
}

/** A figure Excel goes on counting with: money in whole đồng or dollars, not in cents. */
const excelNumber = (value: number, format: FigureFormat) =>
  format === 'money' ? value / 10 ** CURRENCIES[dataCurrency()].decimals : value;

/** Rows 1 and 2 are the heading of the sheet; its table starts on row 3. */
export const TABLE_ROW = 3;

export interface PaperSheet {
  readonly name: string;
  /** The report's name: row 1, and the top of each printed page. */
  readonly title: string;
  /** Period · scope · when it was drawn up, on row 2, over the champagne rule. */
  readonly subtitle: string;
  /** The width of each column, the names first. */
  readonly widths: readonly number[];
  /** The rows of headings over the table, kept in view and printed on every page. */
  readonly headRows: number;
}

/**
 * A sheet with its heading, its names and headings kept in view on scrolling, printed A4 landscape
 * one page wide with its headings on every page, the report's name on top and the page number
 * under it (mockup `#excel`, "Luật của file"). The logo of E5b goes over row 1.
 */
export function addPaperSheet(workbook: ExcelJS.Workbook, sheet: PaperSheet): ExcelJS.Worksheet {
  const last = TABLE_ROW + sheet.headRows - 1;
  const worksheet = workbook.addWorksheet(sheet.name, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: last }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: `${TABLE_ROW}:${last}`,
    },
    headerFooter: {
      oddHeader: `&L${cellText(sheet.title).replaceAll('&', '&&')}`,
      oddFooter: `&C${t('reports.brief.page', { number: '&P', total: '&N' })}`,
    },
  });
  worksheet.columns = sheet.widths.map((width) => ({ width, style: { font: FONT } }));
  const title = worksheet.getCell(1, 1);
  title.value = cellText(sheet.title);
  title.font = { ...FONT, size: 14, bold: true, color: { argb: PAPER.navy } };
  worksheet.getCell(2, 1).value = cellText(sheet.subtitle);
  for (let column = 1; column <= sheet.widths.length; column++) {
    worksheet.getCell(2, column).border = {
      bottom: { style: 'medium', color: { argb: PAPER.goldInk } },
    };
  }
  return worksheet;
}

/** A band over named columns: its label and how many columns it spans. */
export interface ColumnBand {
  readonly label: string;
  readonly span: number;
}

/** Navy, its text in champagne, as every heading of a table. */
function styleHeading(cell: ExcelJS.Cell, horizontal: 'left' | 'center') {
  cell.fill = solid(PAPER.navy);
  cell.font = { ...FONT, bold: true, color: { argb: PAPER.gold } };
  cell.alignment = { horizontal, vertical: 'middle', wrapText: true };
}

/** The headings of a table from `TABLE_ROW`: the bands over the figures, then a heading a column. */
export function addHeadings(
  worksheet: ExcelJS.Worksheet,
  bands: readonly ColumnBand[],
  headings: readonly string[],
) {
  // The band row is navy from column A on, over the names too.
  if (bands.length) styleHeading(worksheet.getCell(TABLE_ROW, 1), 'left');
  let column = 2;
  for (const { label, span } of bands) {
    worksheet.mergeCells(TABLE_ROW, column, TABLE_ROW, column + span - 1);
    const cell = worksheet.getCell(TABLE_ROW, column);
    cell.value = cellText(label);
    styleHeading(cell, 'center');
    // A champagne rule between two bands (mockup `td.band + td.band`).
    if (column > 2) cell.border = { left: { style: 'thin', color: { argb: PAPER.gold } } };
    column += span;
  }
  const row = worksheet.getRow(TABLE_ROW + (bands.length ? 1 : 0));
  headings.forEach((heading, index) => {
    const cell = row.getCell(index + 1);
    cell.value = cellText(heading);
    styleHeading(cell, index ? 'center' : 'left');
  });
  row.height = 32;
}

/** A figure; `null` leaves its cell empty where the screen shows "—". */
export interface Figure {
  readonly value: number | null;
  readonly format: FigureFormat;
  /** Its formula, without `=`; written with `value` as its result ("" when null). */
  readonly formula?: string;
}

export function setFigure(cell: ExcelJS.Cell, { value, format, formula }: Figure) {
  if (value === null && !formula) return;
  const number = value === null ? '' : excelNumber(value, format);
  cell.value = formula ? { formula, result: number } : number;
  cell.numFmt = numberFormat(format);
}

/** How a row of figures reads: a team over its RMs, one of them, or Tổng. */
export type LineKind = 'team' | 'detail' | 'total';

export function styleLine(row: ExcelJS.Row, kind: LineKind, columns: number) {
  if (kind === 'detail') return;
  const ink = { argb: PAPER.ink };
  for (let column = 1; column <= columns; column++) {
    const cell = row.getCell(column);
    cell.font = { ...FONT, bold: true };
    if (kind === 'team') cell.fill = solid(PAPER.goldFaint);
    else
      cell.border = { top: { style: 'thin', color: ink }, bottom: { style: 'double', color: ink } };
  }
}

/** The step of ExcelJS 4.4.0's writer that puts each sheet's XML in the file (not in its types). */
interface SheetsStep {
  addWorksheets(
    zip: { append(data: unknown, entry: { name: string }): void },
    model: unknown,
  ): unknown;
}

/**
 * The workbook as an `.xlsx` file. ExcelJS 4.4.0 writes the fit to a page of a sheet
 * (`pageSetUpPr`) before its fold (`outlinePr`), an order the schema forbids (CT_SheetPr: tabColor,
 * outlinePr, pageSetUpPr), so Excel does not open a sheet with both. Its step for the sheets, the
 * same in the bundle the app loads, gets each sheet's XML with the two put right.
 */
export async function writePaperWorkbook(
  workbook: ExcelJS.Workbook,
): Promise<Uint8Array<ArrayBuffer>> {
  const xlsx = workbook.xlsx;
  const step = Object.getPrototypeOf(xlsx) as SheetsStep;
  (xlsx as unknown as SheetsStep).addWorksheets = (zip, model) =>
    step.addWorksheets.call(
      xlsx,
      {
        append: (data, entry) =>
          zip.append(
            /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.name)
              ? String(data).replace(/(<pageSetUpPr[^>]*\/>)(<outlinePr[^>]*\/>)/, '$2$1')
              : data,
            entry,
          ),
      },
      model,
    );
  return new Uint8Array(await xlsx.writeBuffer());
}

/** A solid champagne data bar over `ref` (ranges apart by a space), from 0 to the largest. */
export function addDataBar(worksheet: ExcelJS.Worksheet, ref: string) {
  // ExcelJS numbers the rules (`priority`) and writes the colour of a data bar, which its types
  // leave out. A solid bar is written as Excel writes one, with its Excel 2010 part; a gradient
  // one would point at an Excel 2010 part ExcelJS leaves out.
  const rule = {
    type: 'dataBar',
    gradient: false,
    cfvo: [{ type: 'num', value: 0 }, { type: 'max' }],
    color: { argb: PAPER.gold },
  } as unknown as ExcelJS.DataBarRuleType;
  worksheet.addConditionalFormatting({ ref, rules: [rule] });
}
