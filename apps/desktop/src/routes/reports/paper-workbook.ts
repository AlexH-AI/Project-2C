import type ExcelJS from 'exceljs';
import { CURRENCIES, currencyLabel, excelDate, majorUnits, type CalendarDate } from '@p2c/domain';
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
  ink2: 'FF4A5568',
  ink3: 'FF5F6876',
  red: 'FFA12A22',
  /** Under the red of a cell that needs filling in (mockup `.xl-sheet td.red`). */
  redSoft: 'FFFDE8E6',
  green: 'FF1C6B45',
} as const;

/** Text in the ink of the paper (ADR-0011: "chữ thường"). */
const FONT = { name: 'Calibri', size: 11, color: { argb: PAPER.ink } } as const;
/** A look over the paper's font: `ink` is one of `PAPER`. */
export const paperFont = (look: Partial<ExcelJS.Font> = {}, ink?: keyof typeof PAPER) =>
  ({ ...FONT, ...look, ...(ink && { color: { argb: PAPER[ink] } }) }) as Partial<ExcelJS.Font>;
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
  format === 'money' ? majorUnits(value, dataCurrency()) : value;

/** The currency of the data as a heading names it: `VNĐ`, `$ AUD` (`currencyLabel`). */
export const currencyHeading = (): string => currencyLabel(dataCurrency());

/** The heading of a column of money, its currency after it: "Doanh số (VNĐ)". */
export const moneyHeading = (label: string): string =>
  t('reports.excel.money', { label, currency: currencyHeading() });

/** The two pieces of the logo on paper, each put in the workbook once (mockup `sumSheet`). */
export interface PaperLogo {
  readonly tree: number;
  readonly wordmark: number;
}

/**
 * A workbook with the logo in it, the tree and "Heritas" without the outline of the dark sidebar.
 * ExcelJS and the images load on the first export only: the library is most of the size of the
 * app's code.
 */
export async function newPaperWorkbook(): Promise<{ workbook: ExcelJS.Workbook; logo: PaperLogo }> {
  const [{ default: Excel }, { default: tree }, { default: wordmark }] = await Promise.all([
    import('exceljs'),
    import('../../assets/brand/heritas-tree.png?inline'),
    import('../../assets/brand/heritas-wordmark.png?inline'),
  ]);
  const workbook = new Excel.Workbook();
  const image = (base64: string) => workbook.addImage({ base64, extension: 'png' });
  return { workbook, logo: { tree: image(tree), wordmark: image(wordmark) } };
}

/** Each piece over row 1, in pixels: the tree 28 high, "Heritas" 18 high beside it, as drawn. */
const LOGO = [
  { piece: 'tree', left: 4, top: 4, width: 30, height: 28 },
  { piece: 'wordmark', left: 40, top: 9, width: 73, height: 18 },
] as const;
const EMU_PER_PIXEL = 9525;
/** Row 1 holds the logo over the report's name, which sits at its foot. */
const HEAD_HEIGHT = 48;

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
  /**
   * The rows of headings over the table, kept in view and printed on every page; none for a sheet
   * that is one page (Tóm tắt).
   */
  readonly headRows?: number;
}

/**
 * A sheet with its heading: the logo over the report's name in navy, then period · scope · time over
 * a champagne rule; the report's name on top of each printed page and the page number under it
 * (mockup `#excel`, "Màu và kiểu chữ", "Luật của file"). Printed A4 landscape one page wide (Tóm
 * tắt too: Owner on PR 1752); a table's names and headings stay in view on scrolling and are on
 * every page, a sheet without them is one page.
 */
export function addPaperSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  sheet: PaperSheet,
): ExcelJS.Worksheet {
  const last = TABLE_ROW + (sheet.headRows ?? 0) - 1;
  const page = sheet.headRows
    ? { fitToHeight: 0, printTitlesRow: `${TABLE_ROW}:${last}` }
    : { fitToHeight: 1 };
  const worksheet = workbook.addWorksheet(sheet.name, {
    views: sheet.headRows ? [{ state: 'frozen', xSplit: 1, ySplit: last }] : [],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      ...page,
    } as const,
    headerFooter: {
      oddHeader: `&L${cellText(sheet.title).replaceAll('&', '&&')}`,
      oddFooter: `&C${t('reports.brief.page', { number: '&P', total: '&N' })}`,
    },
  });
  worksheet.columns = sheet.widths.map((width) => ({ width, style: { font: FONT } }));
  for (const { piece, left, top, width, height } of LOGO) {
    worksheet.addImage(logo[piece], {
      tl: {
        nativeCol: 0,
        nativeColOff: left * EMU_PER_PIXEL,
        nativeRow: 0,
        nativeRowOff: top * EMU_PER_PIXEL,
      } as unknown as ExcelJS.Anchor,
      ext: { width, height },
      editAs: 'oneCell',
    });
  }
  worksheet.getRow(1).height = HEAD_HEIGHT;
  const title = worksheet.getCell(1, 1);
  title.value = cellText(sheet.title);
  title.font = paperFont({ size: 14, bold: true }, 'navy');
  title.alignment = { vertical: 'bottom' };
  const subtitle = worksheet.getCell(2, 1);
  subtitle.value = cellText(sheet.subtitle);
  subtitle.font = paperFont({}, 'ink2');
  for (let column = 1; column <= sheet.widths.length; column++) {
    worksheet.getCell(2, column).border = {
      bottom: { style: 'medium', color: { argb: PAPER.goldInk } },
    };
  }
  return worksheet;
}

/**
 * Wide enough to read, money up to 100 tỷ in bold (review of PR 1750); a heading wraps, a count
 * one in two lines ("Total appointments"), and `addHeadings` widens a column its heading needs.
 */
export const WIDTH = { name: 26, money: 17, count: 16, percent: 13, date: 13 } as const;

/** A run of text and its look over the paper's font. */
export interface TextRun {
  readonly text: string;
  readonly font?: Partial<ExcelJS.Font>;
  readonly ink?: keyof typeof PAPER;
}

/** The height of a line of text in points, for each point of its size (Calibri). */
const LINE = 1.4;

/** The widest of each group in bold Calibri 11, pixels at 96 dpi; any other letter is under 8. */
const BOLD_PX = [
  [/[\u031b ijlI.,]/, 4], // \u031b: the horn of ơ and ư
  [/\p{M}/u, 0], // any other accent
  [/[cfrstzJL()/-]/, 6.3],
  [/[ABDGHKNOQRUVXĐđ]/, 10.1],
  [/[mwMW%&]/, 13.3],
] as const;

/** Units of 7 pixels text takes in bold: one a character, more for wide letters ("Outcome not"). */
function boldWidth(text: string): number {
  const px = [...text.normalize('NFD')].map((c) => BOLD_PX.find(([of]) => of.test(c))?.[1] ?? 8);
  return Math.max(text.length, px.reduce<number>((sum, one) => sum + one, 0) / 7);
}

/**
 * Text over columns `from` … `to` of row `y`, wrapped, the row as high as its lines: Excel sizes
 * no row by a merged cell. Its lines are counted by the width of the columns (`boldWidth` in bold); a
 * row of several such cells (the four numbers of Tóm tắt) is as high as the tallest.
 */
export function setText(
  worksheet: ExcelJS.Worksheet,
  y: number,
  [from, to]: readonly [number, number],
  runs: readonly TextRun[],
): ExcelJS.Cell {
  if (to > from) worksheet.mergeCells(y, from, y, to);
  const cell = worksheet.getCell(y, from);
  const written = runs.map((run) => ({
    text: cellText(run.text),
    font: paperFont(run.font, run.ink),
  }));
  if (written.length === 1) {
    cell.value = written[0]!.text;
    cell.font = written[0]!.font;
  } else cell.value = { richText: written };
  // A number too reads from the left, as the four numbers of Bản tin (mockup `.kv`).
  cell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  let width = 0;
  for (let column = from; column <= to; column++) width += worksheet.getColumn(column).width ?? 9;
  const size = Math.max(...written.map(({ font }) => font.size ?? FONT.size));
  const length = written.some(({ font }) => font.bold) ? boldWidth : (text: string) => text.length;
  // Each paragraph wraps on its own: a line break starts a line.
  const paragraphs = written
    .map(({ text }) => text)
    .join('')
    .split(/\r?\n/);
  const lines = paragraphs.reduce(
    (sum, text) => sum + Math.max(1, Math.ceil((length(text) * size) / (width * FONT.size))),
    0,
  );
  const row = worksheet.getRow(y);
  row.height = Math.max(row.height ?? 0, Math.ceil(lines * size * LINE));
  return cell;
}

/** A band over named columns: its label and how many columns it spans. */
export interface ColumnBand {
  readonly label: string;
  readonly span: number;
}

/**
 * The width a heading needs to wrap at its spaces in two lines, never inside a word: its longer line
 * at best (`boldWidth`) and the margins of the cell, 5 pixels of 7 a unit, in whole units.
 */
function headingWidth(heading: string): number {
  const words = heading.split(' ');
  const length = (part: readonly string[]) => boldWidth(part.join(' '));
  let longer = length(words);
  for (let at = 1; at < words.length; at++) {
    longer = Math.min(longer, Math.max(length(words.slice(0, at)), length(words.slice(at))));
  }
  return Math.ceil(longer + 5 / 7);
}

/** Navy, its text in champagne, as every heading of a table. */
function styleHeading(cell: ExcelJS.Cell, horizontal: 'left' | 'center' | 'right') {
  cell.fill = solid(PAPER.navy);
  cell.font = paperFont({ bold: true }, 'gold');
  cell.alignment = { horizontal, vertical: 'middle', wrapText: true };
}

/**
 * The headings of a table from row `y`: the bands over the figures, then a heading a column, navy
 * from column A on (Owner on PR 1750: "ô A3 cần được fill trên tất cả các sheet"). A heading of
 * `words` reads from the left, one of figures or days from the right, as its cells (mockup `td.hd.l`,
 * `td.hd`); by default the names of column A are the words.
 */
export function addHeadings(
  worksheet: ExcelJS.Worksheet,
  bands: readonly ColumnBand[],
  headings: readonly string[],
  y = TABLE_ROW,
  words: (index: number) => boolean = (index) => index === 0,
) {
  if (bands.length) styleHeading(worksheet.getCell(y, 1), 'left');
  let column = 2;
  for (const { label, span } of bands) {
    worksheet.mergeCells(y, column, y, column + span - 1);
    const cell = worksheet.getCell(y, column);
    cell.value = cellText(label);
    styleHeading(cell, 'center');
    // A champagne rule between two bands (mockup `td.band + td.band`).
    if (column > 2) cell.border = { left: { style: 'thin', color: { argb: PAPER.gold } } };
    column += span;
  }
  const row = worksheet.getRow(y + (bands.length ? 1 : 0));
  headings.forEach((heading, index) => {
    const cell = row.getCell(index + 1);
    const text = cellText(heading);
    cell.value = text;
    styleHeading(cell, words(index) ? 'left' : 'right');
    // Its two lines, never a word broken: a column too narrow for its heading is widened (review
    // of PR 1901, "Rescheduled – cancelled – no-show" in English).
    const column = worksheet.getColumn(index + 1);
    column.width = Math.max(column.width ?? 9, headingWidth(text));
  });
  // Two lines of Calibri 11.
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

/**
 * A date as Excel holds one, shown as a table writes it in both languages (golden
 * so-va-tien-te.md Y01): Excel sorts and filters it as a date, not as the text "15/01/2027".
 */
export function setDate(cell: ExcelJS.Cell, date: CalendarDate) {
  cell.value = excelDate(date);
  cell.numFmt = 'dd/mm/yyyy';
}

/** The letter of the column of `key` among `columns`, which start at column `x` (B by default). */
export const columnLetter = <K>(
  worksheet: ExcelJS.Worksheet,
  columns: readonly { readonly key: K }[],
  key: K,
  x = 2,
): string => worksheet.getColumn(columns.findIndex((column) => column.key === key) + x).letter;

/**
 * A cell to fill in, red on light red as the mockup (`.xl-sheet td.red`), bold as it was; red on
 * the champagne of a team row (`tr.grp td` paints over `td.red`).
 */
export function markRed(cell: ExcelJS.Cell, ground = true) {
  if (ground) cell.fill = solid(PAPER.redSoft);
  cell.font = paperFont(cell.font, 'red');
}

/** How a row of figures reads: a team over its RMs, one of them, a row of its own, or Tổng. */
export type LineKind = 'team' | 'sub' | 'detail' | 'total';

export function styleLine(row: ExcelJS.Row, kind: LineKind, columns: number) {
  if (kind === 'sub') {
    // An RM under its team, folded, its name in the second ink (mockup `tr.sub2`).
    row.outlineLevel = 1;
    row.getCell(1).font = paperFont({}, 'ink2');
    row.getCell(1).alignment = { horizontal: 'left', indent: 1 };
  }
  if (kind === 'sub' || kind === 'detail') return;
  const ink = { argb: PAPER.ink };
  for (let column = 1; column <= columns; column++) {
    const cell = row.getCell(column);
    cell.font = paperFont({ bold: true });
    if (kind === 'team') cell.fill = solid(PAPER.goldFaint);
    else
      cell.border = { top: { style: 'thin', color: ink }, bottom: { style: 'double', color: ink } };
  }
}

/** The fold of a sheet, its team rows over the RMs folded under them; none without such an RM. */
export function foldRows(worksheet: ExcelJS.Worksheet, lines: readonly { kind: LineKind }[]) {
  if (!lines.some((line) => line.kind === 'sub')) return;
  worksheet.properties.outlineLevelRow = 1;
  worksheet.properties.outlineProperties = { summaryBelow: false, summaryRight: true };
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
