import type ExcelJS from 'exceljs';
import { excelDate, type CalendarDate } from '@p2c/domain';

/** 01/01/1970 as Excel counts it: ExcelJS reads a cell shown as a date back as a `Date`. */
const EXCEL_1970 = 25_569;

/** A cell of a date as Excel holds it, for the tests of both files: a count of days, its format. */
export const dayCell = ({ value, numFmt }: ExcelJS.Cell) => ({
  days: value instanceof Date ? value.getTime() / 86_400_000 + EXCEL_1970 : value,
  numFmt,
});

/** The cell of `date` as `dayCell` reads what `setDate` writes. */
export const excelDay = (date: CalendarDate) => ({ days: excelDate(date), numFmt: 'dd/mm/yyyy' });
