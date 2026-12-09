import type ExcelJS from 'exceljs';
import {
  compareDates,
  FORECAST_STAGES,
  formatDate,
  formatDayMonth,
  forecastMonth,
  forecastWeek,
  weekdayOf,
  type CalendarDate,
  type ForecastStage,
  type Period,
  type Scope,
} from '@p2c/domain';
import { t } from '../../i18n';
import { weekLabel, type ForecastTable, type ForecastTableRow } from '../forecast/forecast-view';
import {
  addHeadings,
  addPaperSheet,
  cellText,
  currencyHeading,
  setFigure,
  setText,
  styleLine,
  TABLE_ROW,
  type FigureFormat,
  type LineKind,
  type PaperLogo,
} from './paper-workbook';

/*
 * The two sheets the file of Báo cáo and that of Forecast (E6b) share (mockup bao-cao.html
 * `forecastSheet`, `defSheet`): Forecast, as the bảng Team → RM of the screen, and Định nghĩa.
 */

type Figure = 'week' | 'month' | 'achieved' | 'landing' | 'target' | 'carrying' | 'missing';
type ColumnKey = ForecastStage | Figure | 'percent';

/** A column of the sheet Forecast: `formula` works it out of its row, `sum` adds up other rows. */
interface Column {
  readonly key: ColumnKey;
  readonly heading: string;
  readonly format: FigureFormat;
  readonly value: (row: ForecastTableRow) => number | null;
  readonly formula?: (at: (key: ColumnKey) => string, row: ForecastTableRow) => string | undefined;
  readonly sum?: boolean;
}

/** B … L (mockup `forecastSheet`): the week by stage and its sum, the month, its lịch. */
function forecastColumns(): Column[] {
  const money = (label: string) => t('reports.excel.money', { label, currency: currencyHeading() });
  const amount = (key: Figure, label: string, more: Partial<Column> = { sum: true }): Column => ({
    key,
    heading: money(label),
    format: 'money',
    value: (row) => row[key],
    ...more,
  });
  const count = (key: 'carrying' | 'missing'): Column => ({
    ...amount(key, ''),
    heading: t(`reports.excel.forecast.${key}`),
    format: 'count',
  });
  return [
    ...FORECAST_STAGES.map((stage): Column => ({
      key: stage,
      heading: money(t(`stage.${stage}`)),
      format: 'money',
      value: (row) => row.byStage[stage],
      sum: true,
    })),
    amount('week', t('reports.excel.forecast.weekTotal'), {
      formula: (at) => `SUM(${at('N1')}:${at('N3')})`,
    }),
    amount('month', t('reports.excel.forecast.ahead')),
    amount('achieved', t('forecast.achieved')),
    amount('landing', t('reports.excel.forecast.landing'), {
      formula: (at) => `${at('month')}+${at('achieved')}`,
    }),
    amount('target', t('reports.excel.kpi'), {}),
    {
      key: 'percent',
      heading: t('reports.excel.forecast.percent'),
      format: 'percent',
      value: ({ landing, target }) => (target === null ? null : landing / target),
      formula: (at, { target }) =>
        target === null ? undefined : `IFERROR(${at('landing')}/${at('target')},"")`,
    },
    count('carrying'),
    count('missing'),
  ];
}

export interface ForecastSheet {
  /** The bảng Team → RM of the góc nhìn (`forecastTable`). */
  readonly table: ForecastTable;
  readonly scope: Scope;
  /** The RM viewed, by name: its one row in the RM scope. */
  readonly rm: string;
  /** Hôm nay: the week and the month of the bands are its own (`forecastWeek`, `forecastMonth`). */
  readonly today: CalendarDate;
  readonly subtitle: string;
}

/** "Hôm nay Thứ Ba 13/03/2029", as the line under the name of the screen Forecast. */
export const forecastToday = (today: CalendarDate): string => {
  const weekday = t(`weekdayLong.${weekdayOf(today)}`);
  return t('forecast.today', { date: t('forecast.day', { weekday, date: formatDate(today) }) });
};

/** A row: a team, an RM under it or of its own, or Tổng; `of`: the rows it adds up. */
interface Line {
  readonly row: ForecastTableRow;
  readonly name: string;
  readonly kind: LineKind;
  readonly of?: readonly number[];
}

const span = ({ start, end }: Period) =>
  t('sep.range', { from: formatDayMonth(start), to: formatDayMonth(end) });

/**
 * The sheet Forecast (D-f, mockup `forecastSheet`): Toàn bộ each team over its RM, folded, then
 * Tổng; a team its RM, an RM its row, then Tổng. A team and Tổng add up their rows by formula when
 * the rows shown make their number, else they hold it.
 */
export function addForecastSheet(
  workbook: ExcelJS.Workbook,
  logo: PaperLogo,
  { table, scope, rm, today, subtitle }: ForecastSheet,
): ExcelJS.Worksheet {
  const columns = forecastColumns();
  const name = t('screen.forecast');
  const widths = [26, 16, 16, 16, 17, 19, 17, 17, 17, 12, 12, 12];
  const worksheet = addPaperSheet(workbook, logo, {
    name,
    title: name,
    subtitle,
    widths,
    headRows: 2,
  });
  const [week, month] = [forecastWeek(today), forecastMonth(today)];
  const label = weekLabel(compareDates(week.start, today) > 0);
  const bands = [
    { label: t('reports.excel.forecast.week', { label, range: span(week) }), span: 4 },
    {
      label: t('reports.excel.forecast.month', { month: today.month, range: span(month) }),
      span: 5,
    },
    { label: t('reports.excel.forecast.count'), span: 2 },
  ];
  const names = t(scope.kind === 'all' ? 'forecast.table.name' : 'reports.col.rm');
  addHeadings(worksheet, bands, [names, ...columns.map((column) => column.heading)]);
  const y = TABLE_ROW + 2;
  const lines: Line[] = [];
  const teams: number[] = [];
  for (const team of table.teams) {
    if (scope.kind === 'all') {
      teams.push(y + lines.length);
      const of = team.rms.map((_, index) => y + lines.length + 1 + index);
      lines.push({ row: team, name: team.name, kind: 'team', of });
    }
    const kind = scope.kind === 'all' ? 'sub' : 'detail';
    for (const row of team.rms) lines.push({ row, name: row.name, kind });
  }
  if (scope.kind === 'rm') lines.push({ row: table.total, name: rm, kind: 'detail' });
  const of = teams.length ? teams : lines.map((_, index) => y + index);
  lines.push({ row: table.total, name: table.total.name, kind: 'total', of });
  writeLines(worksheet, columns, lines, y);
  if (teams.length) {
    worksheet.properties.outlineLevelRow = 1;
    worksheet.properties.outlineProperties = { summaryBelow: false, summaryRight: true };
  }
  return worksheet;
}

function writeLines(
  worksheet: ExcelJS.Worksheet,
  columns: readonly Column[],
  lines: readonly Line[],
  first: number,
) {
  const letter = (key: ColumnKey) =>
    worksheet.getColumn(columns.findIndex((column) => column.key === key) + 2).letter;
  lines.forEach((line, index) => {
    const y = first + index;
    const row = worksheet.getRow(y);
    row.getCell(1).value = cellText(line.name);
    columns.forEach((column, x) => {
      const value = column.value(line.row);
      const of = line.of ?? [];
      const shown = of.reduce((sum, at) => sum + (column.value(lines[at - first]!.row) ?? 0), 0);
      const formula = column.formula
        ? column.formula((key) => `${letter(key)}${y}`, line.row)
        : column.sum && of.length && shown === value
          ? sumOf(letter(column.key), of)
          : undefined;
      setFigure(row.getCell(x + 2), { value, format: column.format, formula });
    });
    styleLine(row, line.kind, columns.length + 1);
  });
}

/** Rows `of` of a column added up: `SUM` of a run of rows, else one by one. */
const sumOf = (letter: string, of: readonly number[]) =>
  of.every((y, index) => y === of[0]! + index)
    ? `SUM(${letter}${of[0]}:${letter}${of.at(-1)})`
    : of.map((y) => `${letter}${y}`).join('+');

/** A term and what it means, as the last page of Bản tin has it. */
export interface Definition {
  readonly term: string;
  readonly body: string;
}

/** Forecast, Đã đạt, Về đích (mockup `defSheet`; ADR-0007 phụ lục Forecast). */
export const forecastDefinitions = (): Definition[] =>
  (['forecast', 'achieved', 'landing'] as const).map((key) => ({
    term: t(`reports.def.${key}.term`),
    body: t(`reports.def.${key}.body`),
  }));

/** Định nghĩa (mockup `defSheet`): a metric a row, its name in bold, what it means beside it. */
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
