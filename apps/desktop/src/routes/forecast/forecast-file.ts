import type ExcelJS from 'exceljs';
import {
  forecastMonth,
  formatDate,
  formatIsoDate,
  weekdayOf,
  type CalendarDate,
  type Scope,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { addForecastSheet, forecastDefinitions, forecastToday } from '../reports/forecast-workbook';
import {
  addHeadings,
  addPaperSheet,
  cellText,
  moneyHeading,
  newPaperWorkbook,
  paperFont,
  setFigure,
  TABLE_ROW,
  writePaperWorkbook,
  type PaperLogo,
} from '../reports/paper-workbook';
import {
  addDefinitionsSheet,
  exportWorkbook,
  madeText,
  slug,
  type ExportWrite,
} from '../reports/report-workbook';
import {
  forecastSchedule,
  forecastTable,
  inForecastNote,
  type DayEntry,
  type ForecastViewData,
} from './forecast-view';

/** What Xuất Excel of the screen Forecast exports: the góc nhìn, by name too, on `today`. */
export interface ExportedForecast {
  readonly data: ForecastViewData;
  readonly scope: Scope;
  readonly scopeName: string;
  readonly today: CalendarDate;
  /** When Xuất Excel was pressed: the time row 2 of each sheet gives. */
  readonly madeAt: Date;
}

/** `forecast_<góc nhìn>_<day>.xlsx`: `reportFileName` without a period (ADR-0011 phụ lục đợt e). */
export const forecastFileName = (scope: string, today: CalendarDate): string =>
  `${[t('forecast.excel.file'), slug(scope), formatIsoDate(today)].join('_')}.xlsx`;

/** The rows of Lịch hẹn: Ngày … Team in words, the case size dự kiến, what each is to Forecast. */
function scheduleRows({ people, teams }: ForecastViewData, entries: readonly DayEntry[]) {
  const rms = new Map(people.map((person) => [person.id, person]));
  const names = new Map(teams.map((team) => [team.id, team.name]));
  return entries.map((entry) => {
    const { date, time, rmId, expectedCaseSize } = entry.appointment;
    const rm = rms.get(rmId);
    const note = inForecastNote(entry);
    const team = names.get(rm?.teamId ?? '') ?? '';
    const day = t(`weekdayLong.${weekdayOf(date)}`);
    const stage = t(`stage.${entry.stage}`);
    return {
      words: [formatDate(date), day, time ?? '', entry.name, stage, rm?.name ?? '', team],
      caseSize: expectedCaseSize ?? null,
      note: note.charAt(0).toUpperCase() + note.slice(1),
      missing: entry.role === 'missing',
    };
  });
}

/** Ngày … Team of Lịch hẹn (mockup `apptSheet`), before Case size dự kiến and Trong Forecast. */
const SCHEDULE_HEADS = [
  'appointments.date',
  'forecast.excel.weekday',
  'appointments.time',
  'appointments.customer',
  'customers.colStage',
  'reports.col.rm',
  'reports.col.team',
] as const;

/**
 * Lịch hẹn (mockup `apptSheet`): the lịch of Forecast tháng by day and hour, the customer by full
 * name whatever the screen masks (ADR-0011 phụ lục đợt e), a lịch thiếu case size in red.
 */
function addScheduleSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  subtitle: string,
  rows: ReturnType<typeof scheduleRows>,
) {
  const worksheet = addPaperSheet(workbook, logo, {
    name: t('screen.appointments'),
    title: t('forecast.excel.schedule'),
    subtitle,
    widths: [13, 12, 8, 24, 8, 22, 16, 24, 40],
    headRows: 1,
  });
  const headings = SCHEDULE_HEADS.map((key) => t(key));
  const money = moneyHeading(t('forecast.schedule.caseSize'));
  addHeadings(worksheet, [], [...headings, money, t('forecast.schedule.inForecast')]);
  rows.forEach(({ words, caseSize, note, missing }, index) => {
    const row = worksheet.getRow(TABLE_ROW + 1 + index);
    words.forEach((text, x) => (row.getCell(x + 1).value = cellText(text)));
    setFigure(row.getCell(8), { value: caseSize, format: 'money' });
    row.getCell(9).value = cellText(note);
    if (missing) row.getCell(9).font = paperFont({}, 'red');
  });
}

/**
 * The file of the screen Forecast (D-f; mockup bao-cao.html `#excel`, G3 đợt e điểm 13): Forecast,
 * as the sheet of the file of Báo cáo; Lịch hẹn; Định nghĩa of Forecast and KPI tháng (mockup
 * `defSheet`). Every table is read before the first `await` (`exportWorkbook`).
 */
export const exportForecast = (forecast: ExportedForecast, write: ExportWrite) =>
  exportWorkbook(() => {
    const { data, scope, scopeName, today, madeAt } = forecast;
    const table = forecastTable(data, scope, today);
    const rows = scheduleRows(data, forecastSchedule(data, scope, today));
    const rm = data.people.find((person) => scope.kind === 'rm' && person.id === scope.rmId);
    const made = madeText(madeAt);
    const { start, end } = forecastMonth(today);
    const range = t('sep.range', { from: formatDate(start), to: formatDate(end) });
    const count = t('forecast.excel.count', { count: rows.length });
    const subtitle = joinParts([forecastToday(today), scopeName, made]);
    const target = { term: t('reports.def.target.term'), body: t('reports.def.target.body') };
    const build = async () => {
      const { workbook, logo } = await newPaperWorkbook();
      addForecastSheet(workbook, logo, { table, scope, rm: rm?.name ?? '', today, subtitle });
      addScheduleSheet(workbook, logo, joinParts([range, scopeName, count, made]), rows);
      addDefinitionsSheet(workbook, logo, [...forecastDefinitions(), target], subtitle);
      return writePaperWorkbook(workbook);
    };
    return [forecastFileName(scopeName, today), build()];
  }, write);
