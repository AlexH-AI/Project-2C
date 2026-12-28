import { createRequire } from 'node:module';
import ExcelJS from 'exceljs';
import {
  calendarDate,
  customPeriod,
  FORECAST_STAGES,
  highlights,
  periodOf,
  type Money,
  type Period,
  type PeriodMetrics,
  type Scope,
} from '@p2c/domain';
import { describe, expect, it, vi } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import {
  APPOINTMENTS,
  CUSTOMERS,
  CUSTOMERS_B,
  PEOPLE,
  POLICIES,
  POLICY_ROWS_B,
  STAGE_TRANSITIONS,
  TEAMS,
} from '../../../../../packages/domain/src/golden/metrics.fixture';
import { setDataCurrency } from '../../i18n/language';
import { nameMask } from '../../shell/name-mask';
import {
  forecastTable,
  forecastView,
  type ForecastTableRow,
  type ForecastViewData,
} from '../forecast/forecast-view';
import { highlightText } from '../overview/highlight-text';
import {
  addHeadings,
  addPaperSheet,
  newPaperWorkbook,
  PAPER,
  setText,
  writePaperWorkbook,
} from './paper-workbook';
import { viewingText } from '../overview/overview-view';
import {
  briefHeadline,
  briefLead,
  briefTrend,
  comparedLine,
  figureFormula,
  reportDefinitions,
} from './brief-view';
import { addForecastSheet, forecastDefinitions } from './forecast-workbook';
import {
  cancelledPolicies,
  ledgerHeadline,
  ledgerRows,
  type HeadlineFigure,
  type LedgerRow,
  type LedgerRows,
} from './ledger-view';
import {
  buildReportWorkbook,
  exportFailedHelp,
  exportReport,
  reportFileName,
  reportSummary,
  reportWorkbookMeta,
  summaryChange,
  type ExportData,
  type ExportedReport,
  type ReportBook,
  type ReportSummary,
  type ReportWorkbookMeta,
} from './report-workbook';
import { dayCell, excelDay } from './test-support';

/** The zip reader ExcelJS opens a file with: the app has none of its own. */
const JSZip = createRequire(createRequire(import.meta.url).resolve('exceljs'))('jszip') as {
  loadAsync(data: Uint8Array): Promise<{
    files: Record<string, unknown>;
    file(name: string): { async(type: 'string'): Promise<string> } | null;
  }>;
};

/** A letter only Vietnamese writes, as `isVietnamese` of e2e/support.ts reads a page. */
const VIETNAMESE = /[ăâêôơưđàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/iu;

const META: ReportWorkbookMeta = {
  period: 'Tháng 10/2026 (MTD 01/10 – 15/10/2026)',
  scope: 'Toàn bộ',
  made: 'Lập lúc 13:35 ngày 15/10/2026',
};

const results = (
  issued: number,
  cancelled: number,
  fyp: Money,
  cancelledFyp: Money,
  rf = 5,
): PeriodMetrics => ({
  rfCount: rf,
  submittedCount: 4,
  caseSize: 150_000_000,
  issuedCount: issued,
  cancelledCount: cancelled,
  netCount: issued - cancelled,
  issuedFyp: fyp,
  cancelledFyp,
  revenue: fyp - cancelledFyp,
  closeRate: rf ? { numerator: issued, denominator: rf } : null,
  cancelRate: issued ? { numerator: cancelled, denominator: issued } : null,
});

const line = (name: string, metrics: PeriodMetrics | null, target: Money | null = null) =>
  ({
    key: name,
    name,
    team: null,
    appointments: { met: 22, missed: 3, unrecorded: 1, planned: 4, total: 30 },
    metrics,
    stages: { N4: 6, N3: 5, N2: 4, N1: 3, ON_HOLD: 2, LOST: 1 },
    target,
  }) satisfies LedgerRow;
const mark = (name: string) => ({
  ...line(name, results(1, 0, 50e6, 0)),
  today: false,
  target: null,
});
/** The conditional formats ExcelJS reads back, which its types leave out. */
const formats = (sheet: ExcelJS.Worksheet) =>
  (sheet as unknown as { conditionalFormattings: ExcelJS.ConditionalFormattingOptions[] })
    .conditionalFormattings;

const OCT = periodOf('month', calendarDate(2026, 10, 15));
const WEEK = periodOf('week', calendarDate(2026, 10, 15));
const ALL: Scope = { kind: 'all' };
const AN = line('An', results(3, 0, 165e6, 0));
const BUI = line('Bùi', results(2, 1, 400e6, 100e6));
const ROWS: LedgerRows = {
  byTeam: [
    { team: line('Bình Minh', results(5, 1, 565e6, 100e6), 300e6), rms: [AN, BUI] },
    { team: line('Sao Mai', results(1, 2, 250e6, 780e6), 200e6), rms: [line('Chi', null)] },
  ],
  byMark: [mark('01–04/10'), mark('05–11/10')],
  total: line('Tổng', results(6, 3, 815e6, 880e6), 500e6),
};
/** The words of page 1 of Bản tin, as `reportSummary` gives them. */
const SUMMARY: ReportSummary = {
  sentence: { text: 'Doanh số âm 65 tr trong kỳ', strong: ['65 tr'], negative: true },
  lead: ['Còn 3 HĐ sau 3 HĐ hủy.', 'Bình Minh dẫn đầu với 465 tr.'],
  figures: [
    {
      key: 'revenue',
      formula: '815 tr − 880 tr hủy',
      change: { tone: 'bad', text: '▼ giảm 100 tr so với 01/09 – 15/09' },
    },
    {
      key: 'netCount',
      formula: '6 phát hành − 3 hủy',
      change: { tone: 'good', text: '▲ tăng 1 so với 01/09 – 15/09' },
    },
    {
      key: 'closeRate',
      formula: '6 HĐ ÷ 5 RF',
      change: { tone: null, text: 'Không so với 01/09 – 15/09' },
    },
    {
      key: 'cancelRate',
      formula: '3 hủy ÷ 6 phát hành',
      change: { tone: 'same', text: 'Không đổi so với 01/09 – 15/09' },
    },
  ],
  notCompared: null,
  goal: 'KPI tháng 500 tr · đã đạt 0% · còn 565 tr',
  notes: [
    { main: 'Tỷ lệ hủy 50%', sub: '3 hủy ÷ 6 phát hành' },
    { main: 'Sao Mai âm 530 tr', sub: '' },
  ],
};
const BOOK: ReportBook = {
  period: OCT,
  scope: ALL,
  today: calendarDate(2026, 10, 15),
  rows: ROWS,
  rm: '',
  summary: SUMMARY,
  cancelled: [],
  trend: null,
  forecast: null,
  sheets: ['summary', 'ledger', 'marks', 'cancelled', 'definitions'],
};

async function read(book: ReportBook, meta = META): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load((await buildReportWorkbook(book, meta)).buffer);
  return workbook;
}
const ledger = async (book = BOOK) => (await read(book)).getWorksheet('Team – RM')!;
const summary = async (book = BOOK) => (await read(book)).getWorksheet('Tóm tắt')!;
const NAVY = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF16243A' } };
const texts = (sheet: ExcelJS.Worksheet, ...addresses: string[]) =>
  addresses.map((address) => sheet.getCell(address).text);
const values = (sheet: ExcelJS.Worksheet, row: number) =>
  (sheet.getRow(row).values as unknown[]).slice(1);
/** The bands of row 3: each merged run of cells, by its text and span. */
function bands(sheet: ExcelJS.Worksheet): [string, number][] {
  const out: [string, number][] = [];
  for (let column = 2; column <= sheet.columnCount; column++) {
    const cell = sheet.getCell(3, column);
    const last = out.at(-1);
    if (last && cell.master.address !== cell.address) last[1]++;
    else out.push([cell.text, 1]);
  }
  return out;
}

/**
 * Each formula of `sheet` whose result, worked out as Excel does from the cells it points at, is not
 * the result written with it (review of PR 1750). ExcelJS reads a result of 0 or "" back as none.
 */
function misworked(sheet: ExcelJS.Worksheet): string[] {
  const number = (address: string): number => {
    const value = sheet.getCell(address).value;
    if (value && typeof value === 'object' && 'formula' in value) return Number(value.result ?? 0);
    return typeof value === 'number' ? value : 0;
  };
  const sum = (from: ExcelJS.Cell, to: ExcelJS.Cell) => {
    let total = 0;
    for (let row = Number(from.row); row <= Number(to.row); row++) {
      for (let column = Number(from.col); column <= Number(to.col); column++) {
        total += number(sheet.getCell(row, column).address);
      }
    }
    return total;
  };
  const work = (formula: string): number | '' => {
    const rate = /^IFERROR\((\w+)\/(\w+),""\)$/.exec(formula);
    if (rate) return number(rate[2]!) ? number(rate[1]!) / number(rate[2]!) : '';
    const range = /^SUM\((\w+):(\w+)\)$/.exec(formula);
    if (range) return sum(sheet.getCell(range[1]!), sheet.getCell(range[2]!));
    return formula
      .split(/(?=[+-])/)
      .reduce(
        (total, term) => total + (term[0] === '-' ? -1 : 1) * number(term.replace(/^[+-]/, '')),
        0,
      );
  };
  const out: string[] = [];
  sheet.eachRow((row) =>
    row.eachCell((cell) => {
      const value = cell.value;
      if (!value || typeof value !== 'object' || !('formula' in value) || !value.formula) return;
      const worked = work(value.formula);
      const written = value.result ?? (worked === '' ? '' : 0);
      const same =
        typeof worked === 'number' ? Math.abs(worked - Number(written)) < 1e-9 : worked === written;
      if (!same) out.push(`${cell.address} =${value.formula}: ${String(written)} ≠ ${worked}`);
    }),
  );
  return out;
}

describe('buildReportWorkbook', () => {
  it('writes the sheets the book lists, in their order', async () => {
    expect((await read(BOOK)).worksheets.map((sheet) => sheet.name)).toEqual([
      'Tóm tắt',
      'Team – RM',
      'Theo mốc',
      'HĐ hủy',
      'Định nghĩa',
    ]);
    // Only what the book lists, in its order (review of PR 1848).
    const two = await read({ ...BOOK, sheets: ['definitions', 'summary'] });
    expect(two.worksheets.map((sheet) => sheet.name)).toEqual(['Định nghĩa', 'Tóm tắt']);
  });

  it('leaves out Xu hướng and Forecast the book lists without their table', async () => {
    const sheets = ['summary', 'trend', 'forecast', 'definitions'] as const;
    const workbook = await read({ ...BOOK, sheets: [...sheets] });
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Tóm tắt', 'Định nghĩa']);
  });

  it('heads every sheet with the logo over row 1, both pieces put in the file once', async () => {
    const workbook = await read(BOOK);
    for (const sheet of workbook.worksheets) {
      const images = sheet.getImages();
      expect(
        images.map(({ range }) => [range.tl.nativeRow, range.tl.nativeCol]),
        sheet.name,
      ).toEqual([
        [0, 0],
        [0, 0],
      ]);
      expect(images.map(({ range }) => (range as unknown as { ext: unknown }).ext)).toEqual([
        { width: 30, height: 28 },
        { width: 73, height: 18 },
      ]);
      expect(sheet.getRow(1).height).toBe(48);
      expect(sheet.getCell('A1').alignment).toMatchObject({ vertical: 'bottom' });
    }
    const zip = await JSZip.loadAsync(await buildReportWorkbook(BOOK, META));
    expect(Object.keys(zip.files).filter((name) => /^xl\/media\/.+\.png$/.test(name))).toHaveLength(
      2,
    );
  });

  it('opens Tóm tắt with page 1 of Bản tin: its sentence, lead and four numbers', async () => {
    const sheet = await summary();
    expect(texts(sheet, 'A1', 'A2', 'A4', 'A5')).toEqual([
      'Báo cáo kết quả kinh doanh',
      'Tháng 10/2026 (MTD 01/10 – 15/10/2026) · Toàn bộ · Lập lúc 13:35 ngày 15/10/2026',
      'Doanh số âm 65 tr trong kỳ',
      'Còn 3 HĐ sau 3 HĐ hủy. Bình Minh dẫn đầu với 465 tr.',
    ]);
    // Doanh số âm: the sentence in the red of the paper.
    expect(sheet.getCell('A4').font).toMatchObject({ bold: true, color: { argb: 'FFA12A22' } });
    // Doanh số A–C, Tổng số HĐ D–E, Tỷ lệ chốt F–G, Tỷ lệ hủy H–I: each from Tổng of the table.
    expect(texts(sheet, 'A7', 'D7', 'F7', 'H7')).toEqual([
      'Doanh số (VNĐ)',
      'Tổng số HĐ',
      'Tỷ lệ chốt',
      'Tỷ lệ hủy',
    ]);
    expect(['A8', 'D8', 'F8', 'H8'].map((address) => sheet.getCell(address).value)).toEqual([
      { formula: 'I17', result: -65e6 },
      { formula: 'D17', result: 3 },
      { formula: 'H17', result: 6 / 5 },
      { formula: 'G17', result: 0.5 },
    ]);
    expect(sheet.getCell('A8').numFmt).toBe('#,##0;[Red]-#,##0');
    expect(sheet.getCell('A8').alignment).toMatchObject({ horizontal: 'left' });
    expect(sheet.getCell('C8').border.bottom).toMatchObject({ style: 'medium' });
    // Under each number how it is worked out, then its change said in full in the cell, against
    // which days (Owner on PR 1752): no line of its own for the days compared with.
    expect(texts(sheet, 'A9', 'D9', 'A10', 'D10', 'F10', 'H10', 'A11', 'A12')).toEqual([
      '815 tr − 880 tr hủy',
      '6 phát hành − 3 hủy',
      '▼ giảm 100 tr so với 01/09 – 15/09',
      '▲ tăng 1 so với 01/09 – 15/09',
      'Không so với 01/09 – 15/09',
      'Không đổi so với 01/09 – 15/09',
      '',
      'KPI tháng 500 tr · đã đạt 0% · còn 565 tr',
    ]);
    expect(['A10', 'D10', 'F10', 'H10'].map((at) => sheet.getCell(at).font.color)).toEqual([
      { argb: 'FFA12A22' },
      { argb: 'FF1C6B45' },
      { argb: 'FF5F6876' },
      { argb: 'FF4A5568' },
    ]);
    expect(misworked(sheet)).toEqual([]);
  });

  it('makes a row of the four numbers as high as its tallest cell, wherever it is', async () => {
    // A change said in full can take two or three lines in its two columns.
    const longAt = (index: number) =>
      summary({
        ...BOOK,
        summary: {
          ...SUMMARY,
          figures: SUMMARY.figures!.map((figure, at) => ({
            ...figure,
            change: { tone: 'good' as const, text: at === index ? 'x'.repeat(60) : 'ok' },
          })),
        },
      });
    const height = async (index: number) => (await longAt(index)).getRow(10).height!;
    expect(await height(1)).toBe(await height(3));
    expect(await height(1)).toBeGreaterThan(await height(-1));
  });

  it('says once, under the four numbers, why they are not compared, as Bản tin does', async () => {
    const figures = SUMMARY.figures!.map((figure) => ({ ...figure, change: null }));
    const why = 'Không so với kỳ trước: chưa có dữ liệu của kỳ đó';
    const sheet = await summary({ ...BOOK, summary: { ...SUMMARY, figures, notCompared: why } });
    expect(texts(sheet, 'A9', 'A10', 'D10', 'H10', 'A11')).toEqual([
      '815 tr − 880 tr hủy',
      why,
      why,
      why,
      '',
    ]);
    expect(sheet.getCell('K10').master.address).toBe('A10');
    expect(sheet.getCell('A10').font.color).toEqual({ argb: 'FF5F6876' });
  });

  it('lists the teams of Tóm tắt with KPI tháng and Đạt KPI in a Month, then Nhận xét', async () => {
    const sheet = await summary();
    expect(values(sheet, 14)).toEqual([
      'Team',
      'HĐ phát hành',
      'HĐ hủy',
      'Tổng số HĐ',
      'FYP phát hành (VNĐ)',
      'FYP hủy (VNĐ)',
      'Tỷ lệ hủy',
      'Tỷ lệ chốt',
      'Doanh số (VNĐ)',
      'KPI tháng (VNĐ)',
      'Đạt KPI',
    ]);
    expect([sheet.getCell('A14').fill, sheet.getCell('K14').fill]).toEqual([NAVY, NAVY]);
    expect(values(sheet, 15).slice(0, 3)).toEqual(['Bình Minh', 5, 1]);
    expect(sheet.getCell('H15').value).toBe(1);
    expect(sheet.getCell('J15').value).toBe(300e6);
    expect(sheet.getCell('K15').value).toEqual({
      formula: 'IFERROR(I15/J15,"")',
      result: 465e6 / 300e6,
    });
    expect(texts(sheet, 'A16', 'A17')).toEqual(['Sao Mai', 'Tổng']);
    expect(sheet.getCell('B17').value).toEqual({ formula: 'SUM(B15:B16)', result: 6 });
    expect(sheet.getCell('H17').value).toBe(6 / 5);
    expect(sheet.getCell('J17').value).toEqual({ formula: 'SUM(J15:J16)', result: 500e6 });
    expect(sheet.getCell('K17').value).toEqual({
      formula: 'IFERROR(I17/J17,"")',
      result: -65e6 / 500e6,
    });
    expect(sheet.getCell('A17').border.bottom).toMatchObject({ style: 'double' });
    expect(formats(sheet).map(({ ref }) => ref)).toEqual(['I15 I16']);
    expect(texts(sheet, 'A19', 'A20', 'A21')).toEqual([
      'NHẬN XÉT',
      'Tỷ lệ hủy 50% · 3 hủy ÷ 6 phát hành',
      'Sao Mai âm 530 tr',
    ]);
    expect(sheet.rowCount).toBe(21);
    expect(misworked(sheet)).toEqual([]);

    const none = await summary({ ...BOOK, summary: { ...SUMMARY, notes: [] } });
    expect(none.getCell('A20').text).toBe('Kỳ này không có điểm nào cần lưu ý');
  });

  it('gives Tóm tắt the marks of a team or an RM, without KPI, and stops before a start', async () => {
    const team = await summary({
      ...BOOK,
      period: WEEK,
      scope: { kind: 'team', teamId: 't' },
      rows: { ...ROWS, total: line('Tổng', results(2, 0, 100e6, 0)) },
      summary: { ...SUMMARY, goal: null },
    });
    expect(values(team, 14)).toHaveLength(9);
    expect(texts(team, 'A12', 'A14', 'A15', 'A16', 'A17')).toEqual([
      '',
      'Ngày',
      '01–04/10',
      '05–11/10',
      'Tổng',
    ]);
    expect(team.getCell('A8').value).toEqual({ formula: 'I17', result: 100e6 });
    expect(team.getCell('B17').value).toEqual({ formula: 'SUM(B15:B16)', result: 2 });
    expect(misworked(team)).toEqual([]);

    const rm = await summary({
      ...BOOK,
      period: periodOf('year', calendarDate(2026, 10, 15)),
      scope: { kind: 'rm', rmId: 'an' },
      rows: { ...ROWS, byTeam: null, total: AN },
      summary: { ...SUMMARY, goal: null },
    });
    expect(rm.getCell('A14').text).toBe('Tháng');
    expect(values(rm, 14)).toHaveLength(9);
    expect(misworked(rm)).toEqual([]);

    const notBegun = { ...SUMMARY, figures: null, notCompared: null, goal: null, notes: [] };
    const before = await summary({ ...BOOK, summary: notBegun });
    expect(before.rowCount).toBe(5);

    // A team in a Month: KPI tháng over its marks, which have no KPI column (review of PR 1752).
    const month = await summary({
      ...BOOK,
      scope: { kind: 'team', teamId: 't' },
      rows: { ...ROWS, total: line('Tổng', results(2, 0, 100e6, 0), 300e6) },
    });
    expect(texts(month, 'A12', 'A14', 'A15', 'A17')).toEqual([
      SUMMARY.goal,
      'Tuần',
      '01–04/10',
      'Tổng',
    ]);
    expect(values(month, 14)).toHaveLength(9);
    expect(misworked(month)).toEqual([]);
  });

  it('holds the numbers of Tổng when its table has no row: no team yet, a team with no RM', async () => {
    const teamless = await summary({ ...BOOK, rows: { ...ROWS, byTeam: [] } });
    expect([teamless.getCell('A15').text, teamless.getCell('B15').value]).toEqual(['Tổng', 6]);
    const alone = await ledger({
      ...BOOK,
      scope: { kind: 'team', teamId: 't' },
      rows: { ...ROWS, byTeam: [{ team: null, rms: [] }] },
    });
    expect([alone.getCell('A5').text, alone.getCell('B5').value, alone.rowCount]).toEqual([
      'Tổng',
      6,
      5,
    ]);
  });

  it('prints Tóm tắt on one sheet of A4 landscape (Owner on PR 1752), nothing kept in view', async () => {
    const sheet = await summary();
    expect(sheet.views ?? []).toEqual([]);
    expect(sheet.pageSetup).toMatchObject({
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    });
    expect(sheet.pageSetup.printTitlesRow).toBeUndefined();
    // Excel sizes no row of a merged cell: a long text gets the rows of its lines.
    const long = { ...SUMMARY, lead: Array(8).fill('Câu dẫn có đúng ba mươi hai chữ cái.') };
    const tall = await summary({ ...BOOK, summary: long });
    expect(tall.getRow(5).height).toBeGreaterThan(2 * sheet.getRow(5).height!);
  });

  it('heads the columns in four named bands; Team – RM of a Month adds the KPI', async () => {
    const sheet = await ledger();
    expect(bands(sheet)).toEqual([
      ['Kết quả', 10],
      ['Chuyển đổi', 3],
      ['Lịch hẹn', 5],
      ['Khách hàng cuối kỳ', 7],
    ]);
    expect(values(sheet, 4)).toEqual([
      'Team / RM',
      'HĐ phát hành',
      'HĐ hủy',
      'Tổng số HĐ',
      'FYP phát hành (VNĐ)',
      'FYP hủy (VNĐ)',
      'Tỷ lệ hủy',
      'Tỷ lệ chốt',
      'Doanh số (VNĐ)',
      'KPI tháng (VNĐ)',
      'Đạt KPI',
      'Chuyển RF',
      'HĐ nộp',
      'Case size (VNĐ)',
      'Đã gặp',
      'Dời – hủy – không đến',
      'Chưa ghi kết quả',
      'Dự kiến',
      'Tổng lịch',
      'N4',
      'N3',
      'N2',
      'N1',
      'KH đang mở',
      'Tạm hoãn',
      'Mất cơ hội',
    ]);
    const week = await read({ ...BOOK, period: WEEK });
    for (const name of ['Team – RM', 'Theo mốc']) {
      expect(bands(week.getWorksheet(name)!).map(([, span]) => span)).toEqual([8, 3, 5, 7]);
    }
    expect(bands((await read(BOOK)).getWorksheet('Theo mốc')!).map(([, n]) => n)).toEqual([
      8, 3, 5, 7,
    ]);
    expect(week.getWorksheet('Theo mốc')!.getCell('A4').text).toBe('Ngày');
    // Doanh số after the two rates on every sheet, KPI or not (Owner on PR 1750, not the mockup).
    for (const each of [
      ...week.worksheets.slice(1, 3),
      (await read(BOOK)).getWorksheet('Theo mốc')!,
    ]) {
      expect(values(each, 4).slice(5, 9), each.name).toEqual([
        'FYP hủy (VNĐ)',
        'Tỷ lệ hủy',
        'Tỷ lệ chốt',
        'Doanh số (VNĐ)',
      ]);
    }
  });

  it('opens with the report in bold navy, then period · scope · time over a champagne rule', async () => {
    const sheet = await ledger();
    expect(sheet.getCell('A1').text).toBe('Sổ theo team và RM');
    expect(sheet.getCell('A1').font).toMatchObject({ bold: true, color: { argb: 'FF16243A' } });
    expect(sheet.getCell('A2').text).toBe(
      'Tháng 10/2026 (MTD 01/10 – 15/10/2026) · Toàn bộ · Lập lúc 13:35 ngày 15/10/2026',
    );
    // The ink of the paper; row 2 and an RM in its second ink (mockup `td.sub`, `tr.sub2`).
    expect(sheet.getCell('B6').font.color).toEqual({ argb: 'FF1B2433' });
    expect([sheet.getCell('A2').font.color, sheet.getCell('A6').font.color]).toEqual([
      { argb: 'FF4A5568' },
      { argb: 'FF4A5568' },
    ]);
    // Money wide enough for 100 tỷ in bold; a count stays narrow (review of PR 1750).
    expect(['B', 'E', 'I', 'J'].map((column) => sheet.getColumn(column).width)).toEqual([
      16, 17, 17, 17,
    ]);
    expect(sheet.getCell('Z2').border.bottom).toEqual({
      style: 'medium',
      color: { argb: 'FF7A5A12' },
    });
    expect(sheet.getCell('B4').fill).toMatchObject({ fgColor: { argb: 'FF16243A' } });
    expect(sheet.getCell('B4').font).toMatchObject({ bold: true, color: { argb: 'FFE9CF9A' } });
    expect(sheet.getCell('A5').fill).toMatchObject({ fgColor: { argb: 'FFFAF6EC' } });
    expect(sheet.getCell('A5').font).toMatchObject({ name: 'Calibri', size: 11, bold: true });
    expect(sheet.getCell('Z10').border).toMatchObject({
      top: { style: 'thin' },
      bottom: { style: 'double' },
    });
  });

  it('fills the band row navy from A3 on, on every sheet of every period and scope', async () => {
    // The three files the Owner tried on PR 1750: Toàn bộ · Tháng, a team · Tuần, an RM · Năm.
    const team: ReportBook = {
      ...BOOK,
      period: WEEK,
      scope: { kind: 'team', teamId: 't' },
      rows: { ...ROWS, byTeam: [{ team: null, rms: [AN, BUI] }] },
    };
    const rm: ReportBook = {
      ...BOOK,
      period: periodOf('year', calendarDate(2026, 10, 15)),
      scope: { kind: 'rm', rmId: 'an' },
      rm: 'An',
      rows: { ...ROWS, byTeam: null, total: AN },
    };
    for (const book of [BOOK, team, rm]) {
      const [first, ...sheets] = (await read(book)).worksheets;
      expect(sheets).toHaveLength(4);
      for (const sheet of sheets) {
        const where = `${book.scope.kind} ${book.period.kind} ${sheet.name}`;
        expect([sheet.getCell('A3').fill, sheet.getCell('B3').fill], where).toEqual([NAVY, NAVY]);
      }
      // Tóm tắt: its one row of headings, navy from A on.
      expect([first!.getCell('A14').fill, first!.getCell('B14').fill]).toEqual([NAVY, NAVY]);
    }
  });

  it('writes the computed cells, team rows and Tổng as formulas with their results', async () => {
    const sheet = await ledger();
    const at = (address: string) => sheet.getCell(address).value;
    // Bình Minh, row 5: its RMs on rows 6–7; Sao Mai on row 8; Tổng on row 10.
    expect(at('B5')).toEqual({ formula: 'SUM(B6:B7)', result: 5 });
    expect(at('D5')).toEqual({ formula: 'B5-C5', result: 4 });
    expect(at('G5')).toEqual({ formula: 'IFERROR(C5/B5,"")', result: 0.2 });
    expect(at('H5')).toEqual({ formula: 'IFERROR(B5/L5,"")', result: 1 });
    expect(at('I5')).toEqual({ formula: 'E5-F5', result: 465e6 });
    expect(at('J5')).toBe(300e6);
    expect(at('K5')).toEqual({ formula: 'IFERROR(I5/J5,"")', result: 465e6 / 300e6 });
    expect(at('S5')).toEqual({ formula: 'SUM(O5:R5)', result: 30 });
    expect(at('X5')).toEqual({ formula: 'SUM(T5:W5)', result: 18 });
    expect(at('T5')).toEqual({ formula: 'SUM(T6:T7)', result: 6 });
    expect(at('D6')).toEqual({ formula: 'B6-C6', result: 3 });
    expect([at('J6'), at('K6')]).toEqual([null, null]);
    expect(at('B10')).toEqual({ formula: 'B5+B8', result: 6 });
    expect(at('J10')).toEqual({ formula: 'J5+J8', result: 500e6 });
    expect(at('K10')).toEqual({ formula: 'IFERROR(I10/J10,"")', result: -65e6 / 500e6 });
    expect(at('A10')).toBe('Tổng');
    expect(sheet.rowCount).toBe(10);
  });

  it('folds each team over its RMs, open, with a champagne data bar on Doanh số', async () => {
    const sheet = await ledger();
    expect([5, 6, 7, 8, 9, 10].map((row) => sheet.getRow(row).outlineLevel ?? 0)).toEqual([
      0, 1, 1, 0, 1, 0,
    ]);
    expect([6, 7, 9].some((row) => sheet.getRow(row).hidden)).toBe(false);
    expect(sheet.properties.outlineProperties).toMatchObject({ summaryBelow: false });
    // A team against the largest team, an RM against the largest RM (mockup `ledgerSheet`).
    expect(formats(sheet).map(({ ref, rules }) => [ref, rules.map((rule) => rule.type)])).toEqual([
      ['I5 I8', ['dataBar']],
      ['I6 I7 I9', ['dataBar']],
    ]);
    expect(formats(sheet)[0]!.rules[0]).toMatchObject({
      color: { argb: 'FFE9CF9A' },
    });
  });

  it('keeps the headings and names in view, and prints A4 landscape, one page wide', async () => {
    for (const sheet of (await read(BOOK)).worksheets.slice(1, 3)) {
      expect(sheet.views[0]).toMatchObject({ state: 'frozen', xSplit: 1, ySplit: 4 });
      expect(sheet.pageSetup).toMatchObject({
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        printTitlesRow: '3:4',
      });
      expect(sheet.headerFooter.oddHeader).toBe(`&L${sheet.getCell('A1').text}`);
      expect(sheet.headerFooter.oddFooter).toBe('&CTrang &P / &N');
    }
  });

  it('writes the fold before the fit to a page, the one order Excel opens (CT_SheetPr)', async () => {
    // ExcelJS reads the tags back in any order, so the test reads the sheets' XML in the file.
    const zip = await JSZip.loadAsync(await buildReportWorkbook(BOOK, META));
    const tags = async (sheet: number) =>
      /<sheetPr>(.*?)<\/sheetPr>/
        .exec(await zip.file(`xl/worksheets/sheet${sheet}.xml`)!.async('string'))![1]!
        .match(/<\w+/g);
    expect(await tags(1)).toEqual(['<pageSetUpPr']);
    expect(await tags(2)).toEqual(['<outlinePr', '<pageSetUpPr']);
    expect(await tags(3)).toEqual(['<pageSetUpPr']);
  });

  it('keeps real numbers, negatives in red; a "—" of the screen is an empty cell', async () => {
    const sheet = await ledger();
    expect(sheet.getCell('E6').value).toBe(165e6);
    expect(sheet.getCell('E6').numFmt).toBe('#,##0;[Red]-#,##0');
    expect(sheet.getCell('B6').numFmt).toBe('#,##0;[Red]-#,##0');
    expect(sheet.getCell('G6').numFmt).toBe('0.0%;[Red]-0.0%');
    expect(sheet.getCell('I8').value).toEqual({ formula: 'E8-F8', result: -530e6 });
    // Chi, row 9, has no results yet: those cells are empty, as Đã gặp; Dự kiến is counted.
    expect(values(sheet, 9).slice(1, 15)).toEqual(Array(14).fill(undefined));
    expect(sheet.getCell('R9').value).toBe(4);
    // No RF: Tỷ lệ chốt is a formula that shows nothing; ExcelJS reads its "" result back as none.
    const [first, second] = ROWS.byTeam!;
    const noRf = {
      ...ROWS,
      byTeam: [first!, { ...second!, team: line('Sao Mai', results(1, 2, 250e6, 780e6, 0)) }],
      total: line('Tổng', results(3, 0, 1e6, 0, 0)),
    };
    const workbook = await read({ ...BOOK, period: WEEK, rows: noRf });
    const marks = workbook.getWorksheet('Theo mốc')!;
    expect(marks.getCell('H7').value).toEqual({ formula: 'IFERROR(B7/J7,"")' });
    // Tóm tắt has no Chuyển RF, so its Tỷ lệ chốt is a number: a row begun without RF leaves its
    // cell empty, and the big number over Tổng is "—" with no formula, as on page 1 of Bản tin.
    const front = workbook.getWorksheet('Tóm tắt')!;
    expect(texts(front, 'H14', 'A16', 'A17')).toEqual(['Tỷ lệ chốt', 'Sao Mai', 'Tổng']);
    expect(['H15', 'H16', 'H17'].map((address) => front.getCell(address).value)).toEqual([
      1,
      null,
      null,
    ]);
    expect(front.getCell('F8').value).toBe('—');
  });

  it('Theo mốc adds up the marks, but its Khách hàng are those at the end of the period', async () => {
    const total = line('Tổng', results(2, 0, 100e6, 0));
    const sheet = (await read({ ...BOOK, period: WEEK, rows: { ...ROWS, total } })).getWorksheet(
      'Theo mốc',
    )!;
    expect(values(sheet, 5)[0]).toBe('01–04/10');
    expect(sheet.getCell('B7').value).toEqual({ formula: 'SUM(B5:B6)', result: 2 });
    expect(sheet.getCell('R7').value).toBe(6);
    expect(sheet.getCell('V7').value).toEqual({ formula: 'SUM(R7:U7)', result: 18 });
    expect(sheet.properties.outlineLevelRow).toBe(0);
    expect(formats(sheet).map(({ ref }) => ref)).toEqual(['I5 I6']);
  });

  it('gives each formula the result Excel works out of it, past a mark after today too', async () => {
    // A meeting moved ahead of a day after today counts in its mark and the period (DR6-222).
    const ahead = { met: 0, missed: 1, unrecorded: 0, planned: 2, total: 3 };
    const later = { ...line('19–25/10', null), appointments: ahead, stages: null };
    const total = {
      ...line('Tổng', results(1, 0, 50e6, 0)),
      appointments: { met: 22, missed: 4, unrecorded: 1, planned: 6, total: 33 },
    };
    const byMark = [mark('12–18/10'), { ...later, today: false, target: null }];
    const marks = (
      await read({ ...BOOK, period: WEEK, rows: { ...ROWS, byMark, total } })
    ).getWorksheet('Theo mốc')!;
    expect(misworked(marks)).toEqual([]);
    expect([marks.getCell('N6').value, marks.getCell('Q6').value]).toEqual([1, 3]);
    expect(marks.getCell('M7').value).toEqual({ formula: 'SUM(M5:M6)', result: 22 });
    expect(marks.getCell('N7').value).toEqual({ formula: 'SUM(N5:N6)', result: 4 });

    // The clock set back, a meeting is met after today: "—" in its mark, so Tổng holds its number.
    const met = { ...ahead, met: 2, total: 5 };
    const back = {
      byMark: [byMark[0]!, { ...byMark[1]!, appointments: met }],
      total: { ...total, appointments: { ...total.appointments, met: 24, total: 35 } },
    };
    const early = (await read({ ...BOOK, period: WEEK, rows: { ...ROWS, ...back } })).getWorksheet(
      'Theo mốc',
    )!;
    expect(misworked(early)).toEqual([]);
    expect([early.getCell('M6').value, early.getCell('M7').value]).toEqual([null, 24]);
    expect(early.getCell('N7').value).toEqual({ formula: 'SUM(N5:N6)', result: 4 });

    // A period not begun has no formula: Dời – hủy – không đến and Tổng lịch are numbers.
    const team = { ...later, name: 'Bình Minh', target: 300e6 };
    const rows = { byTeam: [{ team, rms: [later] }], byMark, total: { ...later, target: 300e6 } };
    const sheet = await ledger({ ...BOOK, rows });
    expect(misworked(sheet)).toEqual([]);
    expect([5, 6, 7].map((row) => sheet.getCell(`P${row}`).value)).toEqual([1, 1, 1]);
    expect([5, 6, 7].map((row) => sheet.getCell(`S${row}`).value)).toEqual([3, 3, 3]);
    expect(sheet.getCell('J7').value).toBe(300e6);
  });

  it('writes any name as text that reads back as written, in a file Excel opens (DR6-191)', async () => {
    const names = ['=SUM(B4:B9)', '007', '_x0041_ Đông', 'Sao\uFFFE\uFFFF Mai\u0001\u0008\uD800'];
    const rows = { ...ROWS, byTeam: [{ team: null, rms: names.map((name) => line(name, null)) }] };
    const sheet = await ledger({ ...BOOK, scope: { kind: 'team', teamId: 't' }, rows });
    const cells = [5, 6, 7, 8].map((row) => sheet.getCell(row, 1));

    expect(cells.map((cell) => cell.value)).toEqual([
      '=SUM(B4:B9)',
      '007',
      '_x0041_ Đông',
      'Sao Mai',
    ]);
    expect(cells.map((cell) => cell.type)).toEqual(Array(4).fill(ExcelJS.ValueType.String));
  });

  it('lists a team as its RMs and Tổng, an RM as its one row', async () => {
    const team = await ledger({
      ...BOOK,
      scope: { kind: 'team', teamId: 't' },
      rows: { ...ROWS, byTeam: [{ team: null, rms: [AN, BUI] }], total: ROWS.byTeam![0]!.team! },
    });
    expect([5, 6, 7].map((row) => team.getCell(row, 1).text)).toEqual(['An', 'Bùi', 'Bình Minh']);
    expect(team.getCell('A4').text).toBe('RM');
    expect(team.getCell('B7').value).toEqual({ formula: 'SUM(B5:B6)', result: 5 });
    expect(team.getCell('J7').value).toBe(300e6);
    expect(team.properties.outlineLevelRow).toBe(0);

    const rm = await ledger({
      ...BOOK,
      scope: { kind: 'rm', rmId: 'an' },
      rm: 'An',
      rows: {
        ...ROWS,
        byTeam: null,
        total: AN,
      },
    });
    expect(rm.rowCount).toBe(5);
    expect(values(rm, 5).slice(0, 4)).toEqual(['An', 3, 0, { formula: 'B5-C5', result: 3 }]);
    expect(values(rm, 4)).toHaveLength(24);
  });

  it('is in the language of the app, its money in the currency of the data', async () => {
    try {
      setDataCurrency('USD', 'vi');
      const workbook = await read(BOOK);
      expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
        'Summary',
        'Team – RM',
        'By interval',
        'Policies cancelled',
        'Definitions',
      ]);
      const sheet = workbook.getWorksheet('Team – RM')!;
      expect(bands(sheet).map(([text]) => text)).toEqual([
        'Results',
        'Conversion',
        'Appointments',
        'Customers at period end',
      ]);
      expect(sheet.getCell('J4').text).toBe('Monthly target (KPI) ($)');
      expect(sheet.getCell('E6').value).toBe(165e4);
      expect(sheet.getCell('E6').numFmt).toBe('#,##0.00;[Red]-#,##0.00');
      expect(workbook.worksheets[0]!.getCell('A19').text).toBe('REMARKS');
      // A dollar but USD names its code: no "($)" shared by four currencies (ADR-0018 §4).
      setDataCurrency('AUD', 'vi');
      expect((await ledger()).getCell('J4').text).toBe('Monthly target (KPI) ($ AUD)');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('writes on Định nghĩa the words of the last page of Bản tin, then those of Forecast', async () => {
    const written = async (name: string) => {
      const sheet = (await read(BOOK)).getWorksheet(name)!;
      const said = [...reportDefinitions(), ...forecastDefinitions()];
      expect(said.map((_, k) => texts(sheet, `A${4 + k}`, `B${4 + k}`))).toEqual(
        said.map(({ term, body }) => [term, body]),
      );
      expect(sheet.rowCount).toBe(3 + said.length);
      return sheet;
    };
    expect(texts(await written('Định nghĩa'), 'A3', 'B3', 'A4', 'A11', 'A12', 'A14')).toEqual([
      'Chỉ số',
      'Định nghĩa',
      'Tổng số HĐ',
      'Kỳ so sánh',
      'Forecast',
      'Về đích',
    ]);
    try {
      setDataCurrency('USD', 'vi');
      expect(texts(await written('Definitions'), 'A1', 'A4', 'A11', 'A12', 'A14')).toEqual([
        'Metric definitions',
        'Total policies',
        'Comparison period',
        'Forecast',
        'Progress to target',
      ]);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('folds RMs only when a team has some, and adds up no mark of an empty Theo mốc', async () => {
    const alone = { byTeam: [{ team: ROWS.byTeam![0]!.team, rms: [] }], byMark: [], total: AN };
    const workbook = await read({ ...BOOK, rows: alone });
    const sheet = workbook.getWorksheet('Team – RM')!;
    expect([sheet.properties.outlineLevelRow, sheet.properties.outlineProperties]).toEqual([
      0,
      undefined,
    ]);
    expect(sheet.getCell('B5').value).toBe(5);
    expect(workbook.getWorksheet('Theo mốc')!.getCell('B5').value).toBe(3);
  });

  it('leaves KPI tháng of Tổng empty unless every team has one, on both tables', async () => {
    const [first, second] = ROWS.byTeam!;
    const rows = {
      ...ROWS,
      byTeam: [first!, { ...second!, team: { ...second!.team!, target: null } }],
      total: { ...ROWS.total, target: null },
    };
    const workbook = await read({ ...BOOK, rows });
    const front = workbook.getWorksheet('Tóm tắt')!;
    const teams = workbook.getWorksheet('Team – RM')!;
    expect(['J17', 'K17'].map((address) => front.getCell(address).value)).toEqual([null, null]);
    expect(['J10', 'K10', 'J8'].map((address) => teams.getCell(address).value)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('writes row 2 and the top of the page as text that reads back as written', async () => {
    const scope = 'Team A&B _x0041_\u0001';
    const sheet = (await read(BOOK, { ...META, scope })).getWorksheet('Tóm tắt')!;
    expect(sheet.getCell('A2').text).toContain(' · Team A&B _x0041_ · ');
    const { workbook, logo } = await newPaperWorkbook();
    const page = addPaperSheet(workbook, logo, {
      name: 'X',
      title: 'A & B',
      subtitle: '',
      widths: [9],
    });
    expect(page.headerFooter.oddHeader).toBe('&LA && B');
  });

  it('makes a row of text as high as the lines of each of its paragraphs (review of PR 1762)', async () => {
    const { workbook, logo } = await newPaperWorkbook();
    const page = addPaperSheet(workbook, logo, {
      name: 'X',
      title: '',
      subtitle: '',
      widths: [40],
    });
    const height = (y: number, text: string, bold = false) => {
      setText(page, y, [1, 1], [{ text, font: { bold } }]);
      return page.getRow(y).height;
    };
    expect([height(4, 'Một'), height(5, 'Một\r\nHai'), height(6, 'Một\nHai\r\nBa')]).toEqual([
      16, 31, 47,
    ]);
    // 39 characters in 40 units, but in bold 312 pixels where 275 fit (review of PR 1957).
    expect(height(7, 'MONTHLY PREMIUM TARGET AND PROGRESS MTD', true)).toBe(31);
    // Not in bold, its characters alone count: one line (review of PR 2009).
    expect(height(8, 'MONTHLY PREMIUM TARGET AND PROGRESS MTD')).toBe(16);
  });
});

describe('summaryChange', () => {
  const range = '01/08 – 15/08';
  const change = (key: HeadlineFigure['key'], by: number | null) =>
    summaryChange({ key, value: 0, formula: [0, 0], change: by }, range);

  it('says a change in full in its cell: which way, how much, against which days', () => {
    // Owner on PR 1752: "Ghi rõ trong ô", for the "▼ 108.5 tr" of the tile and a line of its own.
    expect(change('revenue', -108.5e6)).toEqual({
      tone: 'bad',
      text: '▼ giảm 108.5 tr so với 01/08 – 15/08',
    });
    expect(change('netCount', 3)).toEqual({ tone: 'good', text: '▲ tăng 3 so với 01/08 – 15/08' });
    // A rate in "%" without "điểm" (Owner on PR 1752, after the samples of 4182bac); Bản tin keeps it.
    expect(change('closeRate', -12.5)).toEqual({
      tone: 'bad',
      text: '▼ giảm 12.5% so với 01/08 – 15/08',
    });
    // A rise of Tỷ lệ hủy is the worse, as on the tiles.
    expect(change('cancelRate', 2)).toEqual({
      tone: 'bad',
      text: '▲ tăng 2% so với 01/08 – 15/08',
    });
    expect(change('cancelRate', -2)).toEqual({
      tone: 'good',
      text: '▼ giảm 2% so với 01/08 – 15/08',
    });
  });

  it('"Không đổi" for none, 0.0 points too; "Không so" for a rate with nothing to divide by', () => {
    const same = { tone: 'same', text: 'Không đổi so với 01/08 – 15/08' };
    expect(change('revenue', 0)).toEqual(same);
    expect(change('closeRate', 0.04)).toEqual(same);
    expect(change('cancelRate', -0.04)).toEqual(same);
    expect(change('closeRate', null)).toEqual({ tone: null, text: 'Không so với 01/08 – 15/08' });
  });

  it('is in the language of the app', () => {
    try {
      setDataCurrency('USD', 'vi');
      expect(change('netCount', -3).text).toBe('▼ down 3 against 01/08 – 15/08');
      expect(change('closeRate', 100.7).text).toBe('▲ up 100.7% against 01/08 – 15/08');
      expect(change('netCount', 0).text).toBe('Level with 01/08 – 15/08');
      expect(change('cancelRate', null).text).toBe('Not compared with 01/08 – 15/08');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });
});

describe('reportWorkbookMeta', () => {
  const madeAt = new Date(2026, 9, 15, 13, 35);
  const viewing = {
    period: 'Tháng 10/2026',
    mtd: true,
    range: '01/10 – 15/10/2026',
    scope: 'Team Bình Minh',
  };

  it('gives the period and scope as "Đang xem" does, and the time it is drawn up', () => {
    expect(reportWorkbookMeta(viewing, madeAt)).toEqual({
      period: 'Tháng 10/2026 (MTD 01/10 – 15/10/2026)',
      scope: 'Team Bình Minh',
      made: 'Lập lúc 13:35 ngày 15/10/2026',
    });
    expect(reportWorkbookMeta({ ...viewing, period: 'Năm 2026', mtd: false }, madeAt).period).toBe(
      'Năm 2026 (01/10 – 15/10/2026)',
    );
    const ended = { ...viewing, period: 'Tháng 09/2026', mtd: false, range: null };
    expect(reportWorkbookMeta(ended, madeAt).period).toBe('Tháng 09/2026');
  });

  it('writes one day as that day on the first of the month', () => {
    const firstOfApril = calendarDate(2027, 4, 1);
    const shown = viewingText(
      { period: periodOf('month', firstOfApril), scope: { kind: 'all' } },
      firstOfApril,
      [],
      [],
    );

    expect(reportWorkbookMeta(shown, madeAt).period).toBe('Tháng 04/2027 (MTD 01/04/2027)');
  });
});

describe('exportReport', () => {
  const today = calendarDate(2027, 3, 10);
  const data: ExportData = {
    people: PEOPLE,
    teams: TEAMS,
    customers: CUSTOMERS,
    policies: POLICIES,
    appointments: APPOINTMENTS.map((one) => ({
      ...one,
      time: null,
      expectedCaseSizeAt: null,
      createdAt: '2026-12-01T00:00:00Z',
    })),
    transitions: STAGE_TRANSITIONS,
    teamTargets: [
      { teamId: 'team-a', month: '2027-01', amount: 2e9 },
      { teamId: 'team-b', month: '2027-01', amount: 1e9 },
    ],
  };
  const report = {
    data,
    period: periodOf('month', calendarDate(2027, 1, 1)),
    scope: ALL,
    viewing: { period: 'Tháng 01/2027', mtd: false, range: null, scope: 'Toàn bộ' },
    today,
    madeAt: new Date(2027, 2, 10, 9, 5),
  };
  const NAME = 'bao-cao_2027-01_toan-bo_2027-03-10.xlsx';

  it('writes the workbook under its file name, with the numbers of Sổ số as results', async () => {
    const write = vi.fn<(name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<string>>(
      async (name) => `C:\\data\\exports\\${name}`,
    );

    expect(await exportReport(report, write)).toEqual({
      kind: 'exported',
      name: NAME,
      path: `C:\\data\\exports\\${NAME}`,
      sheets: 6,
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(write.mock.calls[0]![1].buffer);
    const sheet = workbook.getWorksheet('Team – RM')!;
    expect(sheet.getCell('A2').text).toBe(
      'Tháng 01/2027 · Toàn bộ · Lập lúc 09:05 ngày 10/03/2027',
    );
    // Team A (row 5) with An, Bình; Team B (row 8) with Chi, Dũng; Tổng (row 11).
    const { byTeam, total } = ledgerRows(data, report.period, ALL, today);
    const result = (address: string) =>
      (sheet.getCell(address).value as ExcelJS.CellFormulaValue).result;
    for (const [row, figures] of [
      [5, byTeam![0]!.team!],
      [8, byTeam![1]!.team!],
      [11, total],
    ] as const) {
      expect([`B${row}`, `I${row}`, `K${row}`].map(result)).toEqual([
        figures.metrics!.issuedCount,
        figures.metrics!.revenue,
        figures.metrics!.revenue / figures.target!,
      ]);
    }
    expect(sheet.getCell('A6').text).toBe('An');
    for (const each of workbook.worksheets) expect(misworked(each), each.name).toEqual([]);
  });

  it('writes on Tóm tắt the words of page 1 of Bản tin, of the same period and scope', async () => {
    const write = vi.fn<(name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<undefined>>(
      async () => undefined,
    );
    await exportReport(report, write);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(write.mock.calls[0]![1].buffer);
    const sheet = workbook.getWorksheet('Tóm tắt')!;
    const { period } = report;
    const headline = ledgerHeadline(data, period, ALL, today)!;
    const notes = highlights({ ...data, targets: data.teamTargets }, period, ALL, today)!;
    const view = { period, teams: data.teams, people: data.people };
    expect(texts(sheet, 'A4', 'A5')).toEqual([
      briefHeadline(data, period, today, headline).text,
      briefLead(data, period, ALL, today, headline).join(' '),
    ]);
    const [revenue] = headline.figures;
    // Over, so against the whole month before, as the line under the four numbers of Bản tin.
    expect(comparedLine(headline, period, today)).toBe('Mức đổi so với cả Tháng 12/2026');
    expect(texts(sheet, 'A9', 'A10', 'A11')).toEqual([
      figureFormula(revenue!),
      summaryChange(revenue!, 'cả Tháng 12/2026').text,
      '',
    ]);
    expect(sheet.getCell('A10').text).toMatch(/^(▲ tăng|▼ giảm) .+ so với cả Tháng 12\/2026$/);
    expect((sheet.getCell('A8').value as ExcelJS.CellFormulaValue).result).toBe(revenue!.value);
    expect(sheet.getCell('A12').text).toMatch(/^KPI tháng 3 tỷ · đã đạt [\d.,]+% · /);
    const said = notes.map((one) => highlightText(one, view));
    expect(said.length).toBeGreaterThan(0);
    const rows = sheet.rowCount;
    expect(texts(sheet, ...said.map((_, k) => `A${rows - said.length + 1 + k}`))).toEqual(
      said.map(({ main, sub }) => (sub ? `${main} · ${sub}` : main)),
    );
  });

  it('gives the change of each number against the days before, or once why there is none', () => {
    const { period } = report;
    const said = (one: Period) => {
      const total = ledgerRows(data, one, ALL, today).total;
      const { figures, notCompared } = reportSummary(data, one, ALL, today, total);
      return { changes: figures!.map(({ change }) => change), notCompared };
    };
    const month = said(period);
    expect(month.notCompared).toBeNull();
    for (const change of month.changes) expect(change!.text).toMatch(/ so với cả Tháng 12\/2026$/);
    // A custom range is not compared: no change in any cell, the reason Bản tin gives under them.
    expect(said(customPeriod(calendarDate(2027, 1, 1), calendarDate(2027, 1, 20)))).toEqual({
      changes: [null, null, null, null],
      notCompared: 'Kỳ Tùy chọn không so với kỳ trước',
    });
  });

  it('says on Tóm tắt only the sentence of a period not begun (review of PR 1752)', async () => {
    const april = periodOf('month', calendarDate(2027, 4, 1));
    const said = reportSummary(data, april, ALL, today, ledgerRows(data, april, ALL, today).total);
    expect([said.figures, said.notCompared, said.goal, said.notes]).toEqual([null, null, null, []]);
    expect(said.sentence).toEqual(briefHeadline(data, april, today, null));
    const sheet = (await exported({ period: april })).getWorksheet('Tóm tắt')!;
    expect([sheet.getCell('A4').text, sheet.rowCount]).toEqual([said.sentence.text, 5]);
  });

  it('names the one row of Team – RM after the RM viewed', async () => {
    const write = vi.fn<(name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<undefined>>(
      async () => undefined,
    );
    const viewing = { ...report.viewing, scope: 'RM An' };
    await exportReport({ ...report, scope: { kind: 'rm', rmId: 're-an' }, viewing }, write);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(write.mock.calls[0]![1].buffer);
    const sheet = workbook.getWorksheet('Team – RM')!;
    expect([sheet.rowCount, sheet.getCell('A5').text]).toEqual([5, 'An']);
  });

  /** The workbook `exportReport` writes for `report` with `over`. */
  async function exported(over: Partial<ExportedReport> = {}): Promise<ExcelJS.Workbook> {
    const write = vi.fn<(name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<undefined>>(
      async () => undefined,
    );
    await exportReport({ ...report, ...over }, write);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(write.mock.calls[0]![1].buffer);
    return workbook;
  }

  it('lists the sheets of a report by its period, its scope and today, the line after it their count (G3 đợt e điểm 11)', async () => {
    const all = [
      'Tóm tắt',
      'Team – RM',
      'Theo mốc',
      'HĐ hủy',
      'Xu hướng',
      'Forecast',
      'Định nghĩa',
    ];
    const but = (...gone: string[]) => all.filter((sheet) => !gone.includes(sheet));
    const custom = customPeriod(calendarDate(2027, 1, 1), calendarDate(2027, 1, 20));
    const cases: [Period, string[]][] = [
      [periodOf('month', today), all],
      // A period over has no Forecast (Owner 11/11/2026).
      [report.period, but('Forecast')],
      [periodOf('week', today), all],
      [periodOf('year', today), all],
      [periodOf('day', today), but('Xu hướng')],
      [custom, but('Xu hướng', 'Forecast')],
      // The first month of the data has no month before it: no Xu hướng, as Bản tin.
      [periodOf('month', calendarDate(2026, 12, 1)), but('Xu hướng', 'Forecast')],
    ];
    for (const [period, sheets] of cases) {
      const write = vi.fn<(name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<undefined>>(
        async () => undefined,
      );
      const outcome = await exportReport({ ...report, period }, write);
      const file = new ExcelJS.Workbook();
      await file.xlsx.load(write.mock.calls[0]![1].buffer);
      expect(file.worksheets.map((sheet) => sheet.name)).toEqual(sheets);
      expect(outcome).toMatchObject({ kind: 'exported', sheets: sheets.length });
    }
  });

  it('keeps the headings of HĐ hủy, Xu hướng, Forecast, Định nghĩa in view, printed A4 landscape', async () => {
    const file = await exported({ period: periodOf('week', today) });
    const kept = ['HĐ hủy', 'Xu hướng', 'Forecast', 'Định nghĩa'].map((name) => {
      const sheet = file.getWorksheet(name)!;
      expect(sheet.views[0], name).toMatchObject({ state: 'frozen', xSplit: 1 });
      expect(sheet.pageSetup, name).toMatchObject({
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      });
      expect(sheet.headerFooter.oddFooter).toBe('&CTrang &P / &N');
      return [
        (sheet.views[0] as ExcelJS.WorksheetViewFrozen).ySplit,
        sheet.pageSetup.printTitlesRow,
      ];
    });
    expect(kept).toEqual([
      [3, '3:3'],
      [3, '3:3'],
      [4, '3:4'],
      [3, '3:3'],
    ]);
    // Column A of Xu hướng holds the longest name whole: "Tuần … · tới hôm nay" (review of PR 1762).
    const trend = file.getWorksheet('Xu hướng')!;
    const names = trend.getColumn(1).values.slice(4);
    const longest = Math.max(...names.map((name) => String(name).length));
    expect(names.at(-1)).toMatch(/^Tuần .* · tới hôm nay$/);
    expect(trend.getColumn(1).width).toBeGreaterThanOrEqual(longest);
    // The week across two years has the longest of these names, 42 characters.
    const newYear = calendarDate(2027, 1, 2);
    const across = await exported({ period: periodOf('week', newYear), today: newYear });
    const column = across.getWorksheet('Xu hướng')!.getColumn(1);
    expect(column.values.at(-1)).toBe('Tuần 28/12/2026 – 03/01/2027 · tới hôm nay');
    expect(column.width).toBeGreaterThanOrEqual(42);
  });

  it('heads a column of words from the left, one of figures or days from the right, as its cells', async () => {
    const file = await exported({ period: periodOf('week', today) });
    const sides = (name: string, y: number) => {
      const out: unknown[] = [];
      file
        .getWorksheet(name)!
        .getRow(y)
        .eachCell((cell) => out.push(cell.alignment?.horizontal));
      return out;
    };
    // The names, then figures (mockup `ledgerSheet`, `trendSheet`, `forecastSheet`; `td.hd`).
    for (const [name, y] of [
      ['Tóm tắt', 14],
      ['Team – RM', 4],
      ['Theo mốc', 4],
      ['Xu hướng', 3],
      ['Forecast', 4],
    ] as const) {
      const [first, ...rest] = sides(name, y);
      expect([first, new Set(rest)], name).toEqual(['left', new Set(['right'])]);
    }
    // Ngày hủy, Khách hàng, RM, Team, Ngày phát hành, FYP hủy (mockup `cutSheet`; `td.hd.l`).
    expect(sides('HĐ hủy', 3)).toEqual(['right', 'left', 'left', 'left', 'right', 'right']);
    expect(sides('Định nghĩa', 3)).toEqual(['left', 'left']);
  });

  it('lists on HĐ hủy each policy cancelled in the period, its customer in full, then Tổng', async () => {
    const policies = POLICY_ROWS_B.filter((row) => !row.deleted).map((row) => row.policy);
    const scenarioB = { ...data, customers: CUSTOMERS_B, policies };
    const period = periodOf('month', calendarDate(2028, 1, 1));
    const on = { ...report, data: scenarioB, period, today: calendarDate(2028, 2, 20) };
    nameMask.set(true);
    const workbook = await exported(on).finally(() => nameMask.set(false));
    const sheet = workbook.getWorksheet('HĐ hủy')!;
    const list = cancelledPolicies(scenarioB, period, ALL, on.today);
    expect(list.map((one) => one.customer)).toEqual(['KH 12', 'KH 14', 'KH 13', 'KH 11']);
    expect(values(sheet, 3)).toEqual([
      'Ngày hủy',
      'Khách hàng',
      'RM',
      'Team',
      'Ngày phát hành',
      'FYP hủy (VNĐ)',
    ]);
    list.forEach((one, k) => {
      const row = sheet.getRow(4 + k);
      expect([dayCell(row.getCell(1)), ...values(sheet, 4 + k).slice(1, 4)]).toEqual([
        excelDay(one.cancelledDate),
        one.customer,
        one.rm,
        one.team,
      ]);
      expect([dayCell(row.getCell(5)), row.getCell(6).value]).toEqual([
        excelDay(one.issuedDate),
        one.cancelledFyp,
      ]);
    });
    expect(texts(sheet, 'A8', 'B8')).toEqual(['Tổng', '4 HĐ']);
    expect(sheet.getCell('F8').value).toEqual({ formula: 'SUM(F4:F7)', result: 1_080e6 });
    expect(sheet.getCell('F8').border.bottom).toMatchObject({ style: 'double' });
    expect(misworked(sheet)).toEqual([]);
    // None cancelled: the headings alone.
    const before = customPeriod(calendarDate(2028, 1, 1), calendarDate(2028, 1, 10));
    expect((await exported({ ...on, period: before })).getWorksheet('HĐ hủy')!.rowCount).toBe(3);
  });

  it('writes the days of HĐ hủy as dates, which Excel sorts 15/01 before 03/02 (review of PR 1766)', async () => {
    const d = calendarDate;
    const cancelled = [
      [d(2027, 2, 3), d(2026, 12, 20)],
      [d(2027, 1, 15), d(2027, 1, 2)],
    ].map(([cancelledDate, issuedDate], k) => ({
      ...{ id: `p${k}`, customerId: `c${k}`, customer: 'KH', rm: 'An', team: 'Team A' },
      ...{ cancelledDate: cancelledDate!, issuedDate: issuedDate!, cancelledFyp: 1e6 },
    }));
    const sheet = (await read({ ...BOOK, cancelled })).getWorksheet('HĐ hủy')!;
    const cells = ['A4', 'A5', 'E4', 'E5'].map((address) => dayCell(sheet.getCell(address)));
    expect(cells).toEqual(
      [d(2027, 2, 3), d(2027, 1, 15), d(2026, 12, 20), d(2027, 1, 2)].map(excelDay),
    );
    // Sorted up, the numbers put 15/01/2027 first; the text "03/02/2027" would come first.
    expect(cells[1]!.days).toBeLessThan(cells[0]!.days as number);
  });

  it('gives Xu hướng the periods of Bản tin, Doanh số after the rates, KPI in a Month', async () => {
    const march = periodOf('month', today);
    const sheet = (await exported({ ...report, period: march })).getWorksheet('Xu hướng')!;
    const trend = briefTrend(data, march, ALL, today)!;
    expect(sheet.getCell('A1').text).toBe(trend.heading);
    expect(values(sheet, 3)).toEqual([
      'Tháng',
      'Từ ngày',
      'Đến ngày',
      'HĐ phát hành',
      'HĐ hủy',
      'Tổng số HĐ',
      'FYP phát hành (VNĐ)',
      'FYP hủy (VNĐ)',
      'Tỷ lệ hủy',
      'Tỷ lệ chốt',
      'Doanh số (VNĐ)',
      'KPI tháng (VNĐ)',
      'Đạt KPI',
    ]);
    const days = (y: number) => [sheet.getCell(`B${y}`), sheet.getCell(`C${y}`)].map(dayCell);
    expect(trend.rows.map((_, k) => [sheet.getCell(`A${4 + k}`).text, ...days(4 + k)])).toEqual(
      trend.rows.map(({ name, period, untilToday }) => [
        name,
        excelDay(period.start),
        excelDay(untilToday ? today : period.end),
      ]),
    );
    // January has a KPI tháng: Đạt KPI is Doanh số ÷ KPI tháng, Doanh số FYP phát hành − FYP hủy.
    const y = 4 + trend.rows.findIndex((row) => row.period.start.month === 1);
    expect(sheet.getCell(`L${y}`).value).toBe(3e9);
    expect(sheet.getCell(`K${y}`).value).toMatchObject({ formula: `G${y}-H${y}` });
    expect(sheet.getCell(`M${y}`).value).toMatchObject({ formula: `IFERROR(K${y}/L${y},"")` });
    expect(misworked(sheet)).toEqual([]);
    expect(formats(sheet).map(({ ref }) => ref)).toEqual([
      trend.rows.map((_, k) => `K${4 + k}`).join(' '),
    ]);
    // A Week, a Year, the RM scope: no KPI tháng, no Đạt KPI.
    const rm: Scope = { kind: 'rm', rmId: 're-an' };
    for (const over of [
      { period: periodOf('week', today) },
      { period: periodOf('year', today) },
      { period: march, scope: rm },
    ]) {
      const other = (await exported({ ...report, ...over })).getWorksheet('Xu hướng')!;
      expect(values(other, 3).at(-1)).toBe('Doanh số (VNĐ)');
    }
  });

  it('fails at writing when the file cannot be written', async () => {
    const write = vi.fn(() => Promise.reject(new Error('os error 123')));

    expect(await exportReport(report, write)).toEqual({ kind: 'failed', step: 'write' });
  });

  it('fails at building when ExcelJS does not load, and writes nothing', async () => {
    vi.resetModules();
    vi.doMock('exceljs', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    try {
      const { exportReport: exportWithoutExcel } = await import('./report-workbook');
      const write = vi.fn(() => Promise.resolve(undefined));

      expect(await exportWithoutExcel(report, write)).toEqual({ kind: 'failed', step: 'build' });
      expect(write).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock('exceljs');
      vi.resetModules();
    }
  });

  // G-15: the file of data in USD is in English whole. Each label is read as a sheet is written
  // (`REPORT_COLUMNS`; T-630), so the modules loaded in Vietnamese before write it.
  it('writes every sheet in English, its name and file name too, for a Month, a Week and a Year', async () => {
    setDataCurrency('USD', 'vi');
    try {
      /** The words of the data, not the app's: the names of its people. */
      const names = data.people.map((person) => person.name);
      const sheets = new Set<string>();
      const files: string[] = [];
      const left: string[] = [];
      for (const kind of ['month', 'week', 'year'] as const) {
        const period = kind === 'month' ? report.period : periodOf(kind, today);
        const viewing = viewingText({ period, scope: ALL }, today, data.people, data.teams);
        const write = vi.fn<(name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<undefined>>(
          async () => undefined,
        );
        await exportReport({ ...report, period, viewing }, write);
        const [name, bytes] = write.mock.calls[0]!;
        files.push(name);
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(bytes.buffer);
        for (const sheet of workbook.worksheets) {
          sheets.add(sheet.name);
          sheet.eachRow((row) =>
            row.eachCell((cell) => {
              const words = names.reduce((text, person) => text.replaceAll(person, ''), cell.text);
              if (VIETNAMESE.test(words))
                left.push(`${kind} ${sheet.name}!${cell.address}: ${words}`);
            }),
          );
        }
      }
      expect(left).toEqual([]);
      expect([...sheets]).toEqual([
        'Summary',
        'Team – RM',
        'By interval',
        'Policies cancelled',
        'Trends',
        'Definitions',
        'Forecast',
      ]);
      expect(files).toEqual([
        'report_2027-01_all_2027-03-10.xlsx',
        'report_2027-03-08-to-2027-03-14_all_2027-03-10.xlsx',
        'report_2027_all_2027-03-10.xlsx',
      ]);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  /**
   * Calibri 11 bold at 96 dpi, as Excel draws a heading: the advance of each character in pixels
   * (calibrib.ttf of Windows, its hmtx). A unit of the width of a column is a digit of Calibri 11.
   */
  const BOLD_PX = new Map<string, number>([
    [' ', 3.32],
    ...[...'0123456789$'].map((digit) => [digit, 7.43] as const),
    ...[
      'a7.24 b7.87 c6.14 d7.87 e7.38 f4.64 g6.95 h7.87 i3.6 j3.75 k7.04 l3.6 m11.93 n7.87 o7.88',
      'p7.87 q7.87 r5.21 s5.85 t5.08 u7.87 v6.94 w10.93 x6.74 y6.95 z5.83 A8.89 B8.22 C7.76 D9.25',
      'E7.15 F6.73 G9.35 H9.25 I3.91 J4.86 K8.02 L6.2 M12.82 N9.66 O9.92 P7.81 Q10.06 R8.26 S6.93',
      'T7.26 U9.57 V8.67 W13.29 X8.08 Y7.62 Z7.01 (4.57 )4.57 /6.3 –7.3 -4.49 %10.69 .3.92 ,3.78',
      'đ8.34 Đ9.37 \u031b1.63',
    ]
      .join(' ')
      .split(' ')
      .map((entry) => [entry[0]!, Number(entry.slice(1))] as const),
  ]);

  /**
   * The lines Excel wraps a heading in at its spaces, in a column `width` wide (7 px a unit, 5 of
   * them margins), and whether a word is wider than the column, so broken inside. A character not
   * in `BOLD_PX` counts as too wide. An accent takes no room, but the horn of ơ and ư (U+031B).
   */
  function headingLines(text: string, width: number) {
    const room = 7 * width - 5;
    const px = (part: string) =>
      [...part.normalize('NFD').replace(/(?!\u031b)\p{M}/gu, '')].reduce(
        (sum, char) => sum + (BOLD_PX.get(char) ?? Number.NaN),
        0,
      );
    let lines = 1;
    let line = '';
    for (const word of text.split(' ')) {
      if (line && px(`${line} ${word}`) > room) {
        lines += 1;
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    return { lines, broken: text.split(' ').some((word) => !(px(word) <= room)) };
  }

  // Review of PR 1901: "Rescheduled – cancelled – no-show" took three lines in the heading row of
  // Team – RM and By interval, which holds two (32 points, 15 a line); Summary broke "Cancellation".
  // AUD has the longest label of a currency (review of PR 1957).
  it('fits each heading in the lines of its row, never breaking a word, in English and Vietnamese', async () => {
    const runs = (['VND', 'USD', 'AUD'] as const).flatMap((currency) =>
      [report.period, periodOf('week', today)].map((period) => ({ currency, period })),
    );
    try {
      const over: string[] = [];
      for (const { currency, period } of runs) {
        setDataCurrency(currency, 'vi');
        for (const sheet of (await exported({ period })).worksheets) {
          sheet.eachRow((row) =>
            row.eachCell((cell, column) => {
              const { fill } = cell;
              const heading = fill?.type === 'pattern' && fill.fgColor?.argb === PAPER.navy;
              if (!heading || cell.isMerged || !cell.text) return;
              const { lines, broken } = headingLines(cell.text, sheet.getColumn(column).width!);
              if (broken || lines * 15 > (row.height ?? 15)) {
                const at = `${currency} ${sheet.name}!${cell.address}`;
                over.push(`${at} "${cell.text}": ${lines}, ${broken}`);
              }
            }),
          );
        }
      }
      expect(over).toEqual([]);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  // Review of PR 1957: counted in characters, the O and m of "Outcome not" left its column too
  // narrow for two lines, once it starts narrower than the 16 of Team – RM (as those of Summary).
  // "Nhóm" breaks with its m counted as any other letter, "N1" with its N (review of PR 2009).
  it('widens a narrow column until its heading fits two lines, wide letters and all', async () => {
    const start = {
      'Outcome not recorded': 10,
      Month: 4,
      'Cancelled FYP ($ AUD)': 4,
      'Chuyển RF': 4,
      Nhóm: 1,
      N1: 1,
    };
    const headings = Object.keys(start);
    const { workbook, logo } = await newPaperWorkbook();
    const page = { name: 'X', title: '', subtitle: '', widths: Object.values(start) };
    const sheet = addPaperSheet(workbook, logo, page);
    addHeadings(sheet, [], headings);
    /** Whether `heading` fits its column, `less` units narrower than it is. */
    const fits = (heading: string, less = 0) => {
      const { width } = sheet.getColumn(headings.indexOf(heading) + 1);
      const { lines, broken } = headingLines(heading, width! - less);
      return lines <= 2 && !broken;
    };
    expect(headings.filter((heading) => !fits(heading))).toEqual([]);
    // Nor wider than they need, their narrow letters and accents counted as such.
    expect(['Outcome not recorded', 'Chuyển RF'].filter((heading) => fits(heading, 1))).toEqual([]);
    // No wider than the 16 of Team – RM, which keeps its width.
    expect(sheet.getColumn(1).width).toBeLessThanOrEqual(16);
  });
});

describe('exportFailedHelp', () => {
  it('says the file could not be made when building failed, in the exe and in web mode', () => {
    const made = 'Không tạo được file Excel. Thử lại; nếu vẫn lỗi, mở lại app.';
    expect(exportFailedHelp('build', true)).toBe(`${made} Dữ liệu trong app không bị ảnh hưởng.`);
    expect(exportFailedHelp('build', false)).toBe(exportFailedHelp('build', true));
  });

  it('names the exports folder when writing failed in the exe', () => {
    expect(exportFailedHelp('write', true)).toBe(
      'Không ghi được vào thư mục exports của thư mục dữ liệu (đầy ổ đĩa hoặc không có quyền). Dữ liệu trong app không bị ảnh hưởng.',
    );
    expect(exportFailedHelp('write', false)).toBe(
      'Không tạo được file. Dữ liệu trong app không bị ảnh hưởng.',
    );
  });
});

describe('reportFileName', () => {
  const d = calendarDate;
  const today = d(2026, 10, 15);

  it('names the period, the scope without accents and the export day', () => {
    expect(reportFileName(periodOf('month', today), 'Toàn bộ', today)).toBe(
      'bao-cao_2026-10_toan-bo_2026-10-15.xlsx',
    );
    expect(reportFileName(periodOf('year', today), 'Team Đông Á', today)).toBe(
      'bao-cao_2026_team-dong-a_2026-10-15.xlsx',
    );
    expect(reportFileName(periodOf('day', d(2026, 10, 9)), 'RM Bùi Ngọc Trâm', today)).toBe(
      'bao-cao_2026-10-09_rm-bui-ngoc-tram_2026-10-15.xlsx',
    );
  });

  it('names a week or a custom range by its first and last day', () => {
    expect(reportFileName(periodOf('week', today), 'Toàn bộ', today)).toBe(
      'bao-cao_2026-10-12-den-2026-10-18_toan-bo_2026-10-15.xlsx',
    );
    expect(reportFileName(customPeriod(d(2026, 9, 20), d(2026, 10, 5)), 'Toàn bộ', today)).toBe(
      'bao-cao_2026-09-20-den-2026-10-05_toan-bo_2026-10-15.xlsx',
    );
  });

  it('keeps only letters and digits of a name, so the file name is always safe', () => {
    expect(reportFileName(periodOf('month', today), 'Team ..\\A/B: "C"*', today)).toBe(
      'bao-cao_2026-10_team-a-b-c_2026-10-15.xlsx',
    );
  });

  it('cuts a long scope to 60 characters, so the exe can always write the file', () => {
    // An RM name as long as the db takes; its 60th character is a `-`, which is dropped too.
    const name = `RM ${'Lê '.repeat(85)}Lê`;
    const file = reportFileName(customPeriod(d(2026, 9, 20), d(2026, 10, 5)), name, today);

    expect(name).toHaveLength(260);
    expect(file).toBe(`bao-cao_2026-09-20-den-2026-10-05_rm-${'le-'.repeat(18)}le_2026-10-15.xlsx`);
    expect(file.length).toBeLessThanOrEqual(120);
    expect(file).toMatch(/^[a-z0-9_-]+\.xlsx$/);
  });
});

describe('addForecastSheet', () => {
  // Scenario D as the app reads it (forecast-view.test.ts): nothing deleted.
  const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
  const DATA: ForecastViewData = {
    people: PEOPLE,
    teams: TEAMS,
    customers,
    appointments: APPOINTMENT_ROWS_D.filter(
      (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
    ).map((row) => row.appointment),
    policies: POLICIES_D,
    teamTargets: TEAM_TARGETS_D,
  };
  async function sheetOf(
    scope: Scope,
    rm = '',
    today = FORECAST_TODAY,
    table = forecastTable(DATA, scope, today),
  ) {
    const { workbook, logo } = await newPaperWorkbook();
    addForecastSheet(workbook, logo, { table, scope, rm, today, subtitle: '' });
    const bytes = await writePaperWorkbook(workbook);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(bytes.buffer);
    return { sheet: book.worksheets[0]!, table, bytes };
  }
  /** B … L of a row: a formula by its result (ExcelJS reads a result of 0 back as none). */
  const figuresAt = (sheet: ExcelJS.Worksheet, y: number) =>
    Array.from({ length: 11 }, (_, k) => {
      const value = sheet.getCell(y, k + 2).value;
      return value && typeof value === 'object'
        ? ((value as { result?: number }).result ?? 0)
        : value;
    });
  const figures = (row: ForecastTableRow) => [
    row.byStage.N1,
    row.byStage.N2,
    row.byStage.N3,
    row.week,
    row.month,
    row.achieved,
    row.landing,
    row.target,
    row.target === null ? null : row.landing / row.target,
    row.carrying,
    row.missing,
  ];

  it('has the numbers of the screen Forecast, each team over its RM, then Tổng', async () => {
    const { sheet, table } = await sheetOf(ALL);
    expect(table).toEqual(forecastView(DATA, ALL, 'month', FORECAST_TODAY).table);
    const rows = [...table.teams.flatMap((team) => [team, ...team.rms]), table.total];
    expect(rows.map((_, k) => sheet.getCell(5 + k, 1).text)).toEqual([
      'Team A',
      'An',
      'Bình',
      'Team B',
      'Chi',
      'Dũng',
      'Tổng',
    ]);
    rows.forEach((row, k) => expect(figuresAt(sheet, 5 + k), row.name).toEqual(figures(row)));
    expect(bands(sheet)).toEqual([
      ['Tuần này 13/03 – 17/03', 4],
      ['Tháng 3 · 13/03 – 31/03', 5],
      ['Số lịch tới cuối tháng', 2],
    ]);
    expect(texts(sheet, 'A4', 'E4', 'J4', 'L4')).toEqual([
      'Team / RM',
      'Tổng tuần (VNĐ)',
      '% về đích',
      'Thiếu case size',
    ]);
    expect(sheet.getCell('B5').value).toMatchObject({ formula: 'SUM(B6:B7)' });
    expect(sheet.getCell('G11').value).toMatchObject({ formula: 'G5+G8' });
    expect(sheet.getCell('H11').value).toMatchObject({ formula: 'F11+G11' });
    expect(sheet.getCell('J11').value).toMatchObject({ formula: 'IFERROR(H11/I11,"")' });
    // KPI tháng: that of a team is typed in, Tổng adds up the teams (DR6-223).
    expect(sheet.getCell('I5').value).toBe(table.teams[0]!.target);
    expect(sheet.getCell('I11').value).toMatchObject({ formula: 'I5+I8' });
    expect(misworked(sheet)).toEqual([]);
    expect([sheet.properties.outlineLevelRow, sheet.getRow(6).outlineLevel]).toEqual([1, 1]);
  });

  it('lists a team as its RM, an RM as its row, each then Tổng, as the screen counts', async () => {
    const teamA: Scope = { kind: 'team', teamId: 'team-a' };
    const team = await sheetOf(teamA);
    expect(team.table).toEqual(forecastView(DATA, teamA, 'month', FORECAST_TODAY).table);
    expect(texts(team.sheet, 'A4', 'A5', 'A6', 'A7')).toEqual(['RM', 'An', 'Bình', 'Tổng']);
    team.table.teams[0]!.rms.forEach((row, k) =>
      expect(figuresAt(team.sheet, 5 + k), row.name).toEqual(figures(row)),
    );
    expect(figuresAt(team.sheet, 7)).toEqual(figures(team.table.total));
    expect(team.sheet.getCell('F7').value).toMatchObject({ formula: 'SUM(F5:F6)' });
    expect(misworked(team.sheet)).toEqual([]);

    // The screen has no table for an RM: its row is the week, the month and the progress shown.
    const anScope: Scope = { kind: 'rm', rmId: 're-an' };
    const an = await sheetOf(anScope, 'An');
    const [week, month] = (['week', 'month'] as const).map((mode) =>
      forecastView(DATA, anScope, mode, FORECAST_TODAY),
    );
    const { achieved, landing } = month!.progress;
    expect(texts(an.sheet, 'A5', 'A6')).toEqual(['An', 'Tổng']);
    expect(figuresAt(an.sheet, 5)).toEqual([
      ...FORECAST_STAGES.map((stage) => week!.lead.byStage[stage]),
      week!.lead.expected,
      month!.lead.expected,
      achieved,
      landing,
      null,
      null,
      month!.lead.carrying,
      month!.lead.missing,
    ]);
    expect(figuresAt(an.sheet, 6)).toEqual(figures(an.table.total));
    expect(misworked(an.sheet)).toEqual([]);
    expect(an.sheet.properties.outlineLevelRow).toBe(0);
  });

  it('holds the number of a team, and of Tổng, its rows shown do not add up to', async () => {
    const { table } = await sheetOf(ALL);
    const [first, ...rest] = table.teams;
    // Team A one million more to the end of the month than its RM, and as much nearer its KPI.
    const more = 1_000_000;
    const odd = { ...first!, month: first!.month + more, landing: first!.landing + more };
    const { sheet } = await sheetOf(ALL, '', FORECAST_TODAY, { ...table, teams: [odd, ...rest] });
    // Dự kiến tới cuối tháng (F) of Team A and of Tổng: numbers, as the table has them.
    expect(sheet.getCell('F5').value).toBe(odd.month);
    expect(sheet.getCell('F11').value).toBe(table.total.month);
    expect(sheet.getCell('G5').value).toMatchObject({ formula: 'SUM(G6:G7)' });
    expect(misworked(sheet)).toEqual([]);
  });

  it('leaves KPI tháng and % về đích of Tổng empty while a team has no KPI', async () => {
    const data = { ...DATA, teamTargets: TEAM_TARGETS_D.filter((one) => one.teamId === 'team-a') };
    const { sheet, table } = await sheetOf(
      ALL,
      '',
      FORECAST_TODAY,
      forecastTable(data, ALL, FORECAST_TODAY),
    );
    expect(['I5', 'I8', 'I11', 'J11'].map((address) => sheet.getCell(address).value)).toEqual([
      table.teams[0]!.target,
      null,
      null,
      null,
    ]);
  });

  it('marks Thiếu case size above 0 in red, on light red but on a team row, as the mockup', async () => {
    const { sheet } = await sheetOf(ALL);
    const look = (y: number) => {
      const { fill, font, border } = sheet.getCell(y, 12);
      const ground = fill?.type === 'pattern' ? fill.fgColor?.argb : undefined;
      return [
        figuresAt(sheet, y)[10],
        ground,
        font?.color?.argb,
        font?.bold,
        border?.bottom?.style,
      ];
    };
    // Two lịch of Chi have no case size: Team B on its champagne, bold; Chi; Tổng ruled.
    expect([5, 6, 7, 8, 9, 10, 11].map(look)).toEqual([
      [0, PAPER.goldFaint, PAPER.ink, true, undefined],
      [0, undefined, PAPER.ink, undefined, undefined],
      [0, undefined, PAPER.ink, undefined, undefined],
      [2, PAPER.goldFaint, PAPER.red, true, undefined],
      [2, PAPER.redSoft, PAPER.red, undefined, undefined],
      [0, undefined, PAPER.ink, undefined, undefined],
      [2, PAPER.redSoft, PAPER.red, true, 'double'],
    ]);
  });

  it('folds nothing when no team of Toàn bộ has an RM yet', async () => {
    const { table } = await sheetOf(ALL);
    const teams = table.teams.map((team) => ({ ...team, rms: [] }));
    const { sheet, bytes } = await sheetOf(ALL, '', FORECAST_TODAY, { ...table, teams });
    expect(texts(sheet, 'A5', 'A6', 'A7')).toEqual(['Team A', 'Team B', 'Tổng']);
    expect(sheet.properties.outlineLevelRow).toBe(0);
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    expect(xml).not.toContain('<outlinePr');
    expect(sheet.getCell('G7').value).toMatchObject({ formula: 'SUM(G5:G6)' });
    expect(misworked(sheet)).toEqual([]);
  });

  it('makes Số lịch tới cuối tháng as wide as its band reads, in both languages', async () => {
    const wide = async () => {
      const { sheet } = await sheetOf(ALL);
      const band = sheet.getCell('K3').text;
      return [band, sheet.getColumn(11).width! + sheet.getColumn(12).width! - band.length];
    };
    expect(await wide()).toEqual(['Số lịch tới cuối tháng', expect.any(Number)]);
    expect((await wide())[1]).toBeGreaterThanOrEqual(0);
    try {
      setDataCurrency('USD', 'vi');
      const [band, room] = await wide();
      expect(band).toBe('Appointments to month end');
      expect(room).toBeGreaterThanOrEqual(0);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('names the week of a Sunday Tuần sau, the week after it', async () => {
    const { sheet } = await sheetOf(ALL, '', calendarDate(2029, 3, 18));
    expect(bands(sheet)[0]).toEqual(['Tuần sau 19/03 – 24/03', 4]);
  });

  it('writes the fold of the sheet before its fit to a page, as Excel opens it', async () => {
    const zip = await JSZip.loadAsync((await sheetOf(ALL)).bytes);
    const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    expect(/<sheetPr>(.*?)<\/sheetPr>/.exec(xml)?.[1]?.match(/<\w+/g)).toEqual([
      '<outlinePr',
      '<pageSetUpPr',
    ]);
  });
});
