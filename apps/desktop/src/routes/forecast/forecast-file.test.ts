import ExcelJS from 'exceljs';
import { calendarDate, type Scope } from '@p2c/domain';
import { describe, expect, it, vi } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE, TEAMS } from '../../../../../packages/domain/src/golden/metrics.fixture';
import { setDataCurrency } from '../../i18n/language';
import { PAPER, WIDTH } from '../reports/paper-workbook';
import { dayCell, excelDay } from '../reports/test-support';
import { exportForecast, forecastFileName, type ExportedForecast } from './forecast-file';
import type { ForecastViewData } from './forecast-view';

// Scenario D as the app reads it (forecast-view.test.ts): nothing deleted. Hôm nay Thứ Ba 13/03/2029.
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
const ALL: Scope = { kind: 'all' };
const MADE = new Date(2029, 2, 13, 13, 35);

/** The file `exportForecast` writes for `scope`, as Excel reads it, and its name. */
async function exported(scope: Scope, scopeName: string, data = DATA) {
  const forecast: ExportedForecast = {
    data,
    scope,
    scopeName,
    today: FORECAST_TODAY,
    madeAt: MADE,
  };
  let file: { name: string; bytes: Uint8Array<ArrayBuffer> } | undefined;
  const outcome = await exportForecast(forecast, async (name, bytes) => {
    file = { name, bytes };
    return undefined;
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file!.bytes.buffer);
  return { outcome, workbook };
}

/** Ngày of a row of Lịch hẹn, a date of Excel. */
const dayOf = (sheet: ExcelJS.Worksheet, y: number) => dayCell(sheet.getCell(y, 1));
const march = (day: number) => excelDay(calendarDate(2029, 3, day));
/** The text of cells A … I of row `y`. */
const texts = (sheet: ExcelJS.Worksheet, y: number) =>
  Array.from({ length: 9 }, (_, k) => sheet.getCell(y, k + 1).text);

describe('forecastFileName', () => {
  it('names the file by the góc nhìn and the day, in ASCII as the file of Báo cáo', () => {
    const today = calendarDate(2026, 11, 10);
    expect(forecastFileName('Toàn bộ', today)).toBe('forecast_toan-bo_2026-11-10.xlsx');
    expect(forecastFileName('Team Đông Á', today)).toBe('forecast_team-dong-a_2026-11-10.xlsx');
    expect(forecastFileName('RM Bùi Ngọc Trâm', today)).toBe(
      'forecast_rm-bui-ngoc-tram_2026-11-10.xlsx',
    );
  });
});

describe('exportForecast', () => {
  it('writes three sheets, Forecast, Lịch hẹn, Định nghĩa, each with the logo over its heading', async () => {
    const { outcome, workbook } = await exported(ALL, 'Toàn bộ');

    expect(outcome).toEqual({
      kind: 'exported',
      name: 'forecast_toan-bo_2029-03-13.xlsx',
      path: undefined,
    });
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Forecast',
      'Lịch hẹn',
      'Định nghĩa',
    ]);
    for (const sheet of workbook.worksheets) expect(sheet.getImages(), sheet.name).toHaveLength(2);
    const [forecast, , definitions] = workbook.worksheets;
    expect(forecast!.getCell('A2').text).toBe(
      'Hôm nay Thứ Ba 13/03/2029 · Toàn bộ · Lập lúc 13:35 ngày 13/03/2029',
    );
    // Team A, its RM An and Bình, Team B, Chi and Dũng, then Tổng (mockup `forecastSheet`).
    expect(forecast!.getCell('A11').text).toBe('Tổng');
    // The three of Forecast, then KPI tháng (mockup `defSheet(true)`).
    expect([4, 5, 6, 7].map((y) => definitions!.getCell(y, 1).text)).toEqual([
      'Forecast',
      'Đã đạt',
      'Về đích',
      'KPI tháng',
    ]);
    expect(definitions!.getCell('A8').text).toBe('');
  });

  it('lists in Lịch hẹn the lịch of Forecast to the end of the month, the customer by full name', async () => {
    const { workbook } = await exported({ kind: 'rm', rmId: 're-an' }, 'RM An');
    const sheet = workbook.getWorksheet('Lịch hẹn')!;

    expect(sheet.getCell('A1').text).toBe('Lịch hẹn thuộc Forecast');
    expect(sheet.getCell('A2').text).toBe(
      '13/03/2029 – 31/03/2029 · RM An · 4 lịch · Lập lúc 13:35 ngày 13/03/2029',
    );
    expect(texts(sheet, 3)).toEqual([
      'Ngày',
      'Thứ',
      'Giờ',
      'Khách hàng',
      'Nhóm',
      'RM',
      'Team',
      'Case size dự kiến (VNĐ)',
      'Trong Forecast',
    ]);
    // Ngày and Case size dự kiến from the right, as their cells; the words from the left (`apptSheet`).
    const sides = texts(sheet, 3).map((_, k) => sheet.getCell(3, k + 1).alignment?.horizontal);
    expect(sides).toEqual(['right', ...Array<string>(6).fill('left'), 'right', 'left']);
    // By day (F09): KH 52 is counted by its lịch of 15/03; KH 66, a customer of Chi, booked by An.
    // Ngày is a date of Excel, which sorts and filters it as one.
    expect([4, 5, 6, 7].map((y) => dayOf(sheet, y))).toEqual([14, 15, 17, 27].map(march));
    expect([4, 5, 6, 7].map((y) => texts(sheet, y).slice(1))).toEqual([
      ['Thứ Tư', '', 'KH 51', 'N1', 'An', 'Team A', '200000000', 'Tính ở ngày này'],
      ['Thứ Năm', '', 'KH 52', 'N2', 'An', 'Team A', '150000000', 'Tính ở ngày này'],
      [
        'Thứ Bảy',
        '',
        'KH 52',
        'N2',
        'An',
        'Team A',
        '100000000',
        'Không cộng: KH tính theo số ở lịch T5 15/03',
      ],
      ['Thứ Ba', '', 'KH 66', 'N2', 'An', 'Team A', '220000000', 'Tính ở ngày này'],
    ]);
    // A number, in money of the data, with the format of money.
    expect(sheet.getCell('H4').value).toBe(200_000_000);
    expect(sheet.getCell('H4').numFmt).toBe('#,##0;[Red]-#,##0');
    expect(sheet.getCell('A8').text).toBe('');
  });

  it('marks a lịch thiếu case size in red, its case size empty', async () => {
    const { workbook } = await exported({ kind: 'rm', rmId: 're-chi' }, 'RM Chi');
    const sheet = workbook.getWorksheet('Lịch hẹn')!;
    const names = sheet.getColumn(4).values;
    // `fc-08`: KH 55 on 16/03, no case size.
    const y = names.indexOf('KH 55');
    expect(dayOf(sheet, y)).toEqual(march(16));
    expect(texts(sheet, y).slice(1)).toEqual([
      'Thứ Sáu',
      '',
      'KH 55',
      'N1',
      'Chi',
      'Team B',
      '',
      'Chưa tính: thiếu case size',
    ]);
    expect(sheet.getCell(y, 9).font?.color?.argb).toBe(PAPER.red);
    expect(sheet.getCell(y, 9).fill).toMatchObject({ fgColor: { argb: PAPER.redSoft } });
    expect(sheet.getCell(y - 1, 9).fill).not.toMatchObject({ pattern: 'solid' });
  });

  it('wraps Trong Forecast in its cell, and gives RM the width of a name', async () => {
    const { workbook } = await exported(ALL, 'Toàn bộ');
    const sheet = workbook.getWorksheet('Lịch hẹn')!;
    expect(sheet.getColumn(6).width).toBe(WIDTH.name);
    expect(sheet.getCell('I4').alignment).toMatchObject({ wrapText: true });
  });

  it('says on Định nghĩa that an RM has no KPI, in both languages', async () => {
    const said = async () => {
      const { workbook } = await exported({ kind: 'rm', rmId: 're-an' }, 'RM An');
      return workbook.worksheets[2]!.getCell('B7').text;
    };
    expect(await said()).toBe(
      'Mục tiêu Doanh số của một team cho một tháng; của Toàn bộ là tổng các team. RM không có KPI.',
    );
    try {
      setDataCurrency('USD', 'vi');
      expect(await said()).toMatch(/\. RMs have no KPI\.$/);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('lists a team its RM and their lịch, an hour where a lịch has one', async () => {
    const { workbook } = await exported({ kind: 'team', teamId: 'team-b' }, 'Team B');
    const [forecast, sheet] = workbook.worksheets;
    expect([5, 6, 7].map((y) => forecast!.getCell(y, 1).text)).toEqual(['Chi', 'Dũng', 'Tổng']);
    const rows = Array.from({ length: sheet!.rowCount - 3 }, (_, k) => texts(sheet!, 4 + k));
    expect(new Set(rows.map((row) => row[6]))).toEqual(new Set(['Team B']));
    // `fc-09`: KH 56 of Chi today at 09:00.
    expect(rows.find((row) => row[3] === 'KH 56')?.slice(1, 3)).toEqual(['Thứ Ba', '09:00']);
  });

  it('leaves RM and Team empty for a lịch whose RM or team it cannot find', async () => {
    const people = PEOPLE.filter((person) => person.id !== 're-chi').map((person) =>
      person.id === 're-dung' ? { ...person, teamId: null } : person,
    );
    const { workbook } = await exported(ALL, 'Toàn bộ', { ...DATA, people });
    const sheet = workbook.getWorksheet('Lịch hẹn')!;
    const of = (name: string) => texts(sheet, sheet.getColumn(4).values.indexOf(name)).slice(5, 7);
    // `fc-08` of Chi, `fc-25` of Dũng.
    expect([of('KH 55'), of('KH 69')]).toEqual([
      ['', ''],
      ['Dũng', ''],
    ]);
  });

  it('writes only the headings of Lịch hẹn when no lịch is left to the end of the month', async () => {
    const { workbook } = await exported(ALL, 'Toàn bộ', { ...DATA, appointments: [] });
    const sheet = workbook.getWorksheet('Lịch hẹn')!;
    expect(sheet.getCell('A2').text).toMatch(/ · Toàn bộ · 0 lịch · /);
    expect([sheet.getCell('A3').text, sheet.rowCount]).toEqual(['Ngày', 3]);
  });

  it('fails at writing when the file cannot be written', async () => {
    const forecast = { data: DATA, scope: ALL, scopeName: 'Toàn bộ', today: FORECAST_TODAY };
    const write = vi.fn(() => Promise.reject(new Error('os error 5')));
    expect(await exportForecast({ ...forecast, madeAt: MADE }, write)).toEqual({
      kind: 'failed',
      step: 'write',
    });
  });

  it('fails at building when ExcelJS does not load, and writes nothing', async () => {
    vi.resetModules();
    vi.doMock('exceljs', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    try {
      const { exportForecast: withoutExcel } = await import('./forecast-file');
      const forecast = { data: DATA, scope: ALL, scopeName: 'Toàn bộ', today: FORECAST_TODAY };
      const write = vi.fn(() => Promise.resolve(undefined));
      expect(await withoutExcel({ ...forecast, madeAt: MADE }, write)).toEqual({
        kind: 'failed',
        step: 'build',
      });
      expect(write).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock('exceljs');
      vi.resetModules();
    }
  });
});
