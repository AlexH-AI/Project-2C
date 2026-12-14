import ExcelJS from 'exceljs';
import { calendarDate, excelDate, type Scope } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE, TEAMS } from '../../../../../packages/domain/src/golden/metrics.fixture';
import { PAPER } from '../reports/paper-workbook';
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
async function exported(scope: Scope, scopeName: string) {
  const forecast: ExportedForecast = {
    data: DATA,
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

/** Ngày of a row of Lịch hẹn: the count of days of an Excel date, shown dd/mm/yyyy. */
const dayOf = (sheet: ExcelJS.Worksheet, y: number) => {
  const { value, numFmt } = sheet.getCell(y, 1);
  return [value instanceof Date ? value.getTime() / 86_400_000 + 25_569 : value, numFmt];
};
const march = (day: number) => [excelDate(calendarDate(2029, 3, day)), 'dd/mm/yyyy'];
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
  });
});
