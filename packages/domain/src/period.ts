/**
 * Reporting periods (ADR-0007, ADR-0013): day, week (Monday → Sunday), month, year or a custom
 * range. Dates are calendar days with no time or time zone, so arithmetic never drifts by a day.
 */
import { normalizeText } from './text';

export interface CalendarDate {
  readonly year: number;
  readonly month: number; // 1–12
  readonly day: number; // 1–31
}

export const PERIOD_KINDS = ['day', 'week', 'month', 'year', 'custom'] as const;

export type PeriodKind = (typeof PERIOD_KINDS)[number];

export interface Period {
  readonly kind: PeriodKind;
  readonly start: CalendarDate;
  readonly end: CalendarDate;
}

const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01. */
function toDayNumber({ year, month, day }: CalendarDate): number {
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

function fromDayNumber(dayNumber: number): CalendarDate {
  const date = new Date(dayNumber * MS_PER_DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** `Date.UTC` reads years 0–99 as 19xx, so earlier years are refused rather than misread. */
export const MIN_YEAR = 1900;

/** Last year of the app's dates (spec Phase 4 §3): every date lies in 01/01/1900 – 31/12/2100. */
export const MAX_YEAR = 2100;

const FIRST_DAY = Date.UTC(MIN_YEAR, 0, 1) / MS_PER_DAY;
const LAST_DAY = Date.UTC(MAX_YEAR, 11, 31) / MS_PER_DAY;

/** Throws a RangeError for a date that does not exist (31/04, 29/02/2026…) or is not in 1900–2100. */
export function calendarDate(year: number, month: number, day: number): CalendarDate {
  const valid =
    [year, month, day].every(Number.isInteger) &&
    year >= MIN_YEAR &&
    year <= MAX_YEAR &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= lastDayOfMonth(year, month);
  if (!valid) throw new RangeError(`Not a calendar date: ${year}-${month}-${day}`);
  return { year, month, day };
}

/**
 * `date` moved by `days` calendar days (negative = earlier); rolls over months and years.
 * Throws a RangeError when `days` is not a whole number or the result is not in 1900–2100.
 */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  if (!Number.isInteger(days)) throw new RangeError(`Not a whole number of days: ${days}`);
  const result = toDayNumber(date) + days;
  if (result < FIRST_DAY || result > LAST_DAY) {
    throw new RangeError(
      `${formatDate(date)} moved by ${days} days is outside ${MIN_YEAR}–${MAX_YEAR}`,
    );
  }
  return fromDayNumber(result);
}

/** The calendar day a JS Date falls on in the local time zone (e.g. "today"). */
export function fromLocalDate(date: Date): CalendarDate {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** `dd/mm/yyyy` (ADR-0013). */
export function formatDate(date: CalendarDate): string {
  return `${pad(date.day)}/${pad(date.month)}/${date.year}`;
}

/** `HH:MM` of a moment in the local time zone; `HH:MM:SS` with `seconds`. */
function localTime(at: Date, seconds = false): string {
  const time = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  return seconds ? `${time}:${pad(at.getSeconds())}` : time;
}

/**
 * `dd/mm/yyyy HH:MM` of a moment in the local time zone (e.g. when a file was written);
 * `dd/mm/yyyy HH:MM:SS` with `seconds`.
 */
export function formatLocalDateTime(at: Date, options: { seconds?: boolean } = {}): string {
  return `${formatDate(fromLocalDate(at))} ${localTime(at, options.seconds)}`;
}

/** The millisecond of a moment, 0–999, which the formats leave out: it tells two of a second apart. */
export function millisecondOf(at: Date): number {
  return at.getMilliseconds();
}

/** `dd/mm HH:MM` of a moment in the local time zone whose year is clear from context. */
export function formatLocalDayMonthTime(at: Date): string {
  return `${formatDayMonth(fromLocalDate(at))} ${localTime(at)}`;
}

/** `HH:MM` of a moment in the local time zone whose day is clear from context (the last save). */
export function formatLocalTime(at: Date): string {
  return localTime(at);
}

/** A stored time: `HH:MM` exactly, 00:00–23:59, as `formatLocalTime` writes one. */
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Whether `text` is a stored time (`TIME`): a command and the backup import ask. */
export function isTime(text: string): boolean {
  return TIME.test(text);
}

/** The minute of the day a stored time starts at: 0–1439. Throws a RangeError for anything else. */
export function minuteOfDay(time: string): number {
  const match = TIME.exec(time);
  if (!match) throw new RangeError(`Not an HH:MM time: ${time}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * `YYYY-MM-DD`: how a day is stored (spec Phase 3 §2), and file names that sort by day. Throws a
 * RangeError for a day `calendarDate` refuses.
 */
export function formatIsoDate(date: CalendarDate): string {
  const { year, month, day } = calendarDate(date.year, date.month, date.day);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Reads a stored day, `YYYY-MM-DD` exactly; throws a RangeError for anything else. */
export function fromIsoDate(text: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${text}`);
  return calendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

/** Whether `text` is a stored day: one `fromIsoDate` reads (the AI schema, the backup import). */
export function isIsoDate(text: string): boolean {
  try {
    fromIsoDate(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * `YYYY-MM`: how a month is stored (KPI tháng), the one `date` is in. Throws a RangeError for a day
 * `calendarDate` refuses.
 */
export function formatIsoMonth(date: CalendarDate): string {
  return formatIsoDate(date).slice(0, 7);
}

/**
 * Reads a stored month, `YYYY-MM` exactly, as its first day; throws a RangeError for anything else,
 * a month outside 1900–2100 too.
 */
export function fromIsoMonth(text: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})$/.exec(text);
  if (!match) throw new RangeError(`Not a YYYY-MM month: ${text}`);
  return calendarDate(Number(match[1]), Number(match[2]), 1);
}

/** Whether `text` is a stored month: one `fromIsoMonth` reads (a command, the backup import). */
export function isIsoMonth(text: string): boolean {
  try {
    fromIsoMonth(text);
    return true;
  } catch {
    return false;
  }
}

/** `YYYYMMDD-HHMM` in the local time zone, for file names that sort by time. */
export function localFileStamp(at: Date): string {
  const { year, month, day } = fromLocalDate(at);
  return `${year}${pad(month)}${pad(day)}-${pad(at.getHours())}${pad(at.getMinutes())}`;
}

/** `dd/mm` — a day whose year is clear from context. */
export function formatDayMonth(date: CalendarDate): string {
  return `${pad(date.day)}/${pad(date.month)}`;
}

/** `dd` — the day of the month alone, as a calendar cell shows it. */
export function formatDayOfMonth(date: CalendarDate): string {
  return pad(date.day);
}

/** The day or the month alone, unpadded: `1` … `31`, `1` … `12`, as the period panel shows it. */
export function formatDatePart(date: CalendarDate, part: 'day' | 'month'): string {
  return String(date[part]);
}

/** Monday 1 … Sunday 7. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export function weekdayOf(date: CalendarDate): Weekday {
  // Day 0 (01/01/1970) is a Thursday; day numbers are negative before it and JS `%` keeps the sign.
  return (((((toDayNumber(date) + 3) % 7) + 7) % 7) + 1) as Weekday;
}

/** Calendar days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return toDayNumber(to) - toDayNumber(from);
}

/** 30/12/1899: Excel counts the days of a date from it (1 for 01/01/1900 is the exception). */
const EXCEL_DAY_ZERO = Date.UTC(1899, 11, 30) / MS_PER_DAY;
/** 01/03/1900: the first day Excel counts right, past the 29/02/1900 it counts but never was. */
const EXCEL_LEAP_DAY_AFTER = Date.UTC(1900, 2, 1) / MS_PER_DAY;

/**
 * The date as an Excel cell holds it, a count of days: 36526 for 01/01/2000. With a date format
 * the cell shows the date, and Excel sorts and filters it as one, never as text.
 */
export function excelDate(date: CalendarDate): number {
  const dayNumber = toDayNumber(date);
  return dayNumber - EXCEL_DAY_ZERO - (dayNumber < EXCEL_LEAP_DAY_AFTER ? 1 : 0);
}

/**
 * The same day and month a year earlier; 29/02 becomes 28/02. Not checked against 1900–2100: a day
 * of 1900 gives one of 1899, which is only compared (`evidenceLevel`). Shared by `compare.ts` and
 * `evidence-level.ts`, not exported from the package.
 */
export function sameDayYearBefore({ year, month, day }: CalendarDate): CalendarDate {
  return { year: year - 1, month, day: month === 2 && day === 29 ? 28 : day };
}

/** Negative when `a` is earlier, positive when later, 0 on the same day — for `Array.sort`. */
export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return toDayNumber(a) - toDayNumber(b);
}

/** The same period: one kind, one first and one last day, whether or not the same object. */
export function samePeriod(a: Period, b: Period): boolean {
  return (
    a.kind === b.kind && compareDates(a.start, b.start) === 0 && compareDates(a.end, b.end) === 0
  );
}

/** Whether `date` falls in the period; the first and the last day count in full. */
export function isInPeriod(date: CalendarDate, period: Period): boolean {
  const day = toDayNumber(date);
  return toDayNumber(period.start) <= day && day <= toDayNumber(period.end);
}

/**
 * Reads `dd/mm/yyyy` (leading zeros optional); null when it is not a real date. The text is read as
 * `normalizeText` keeps it, as `parseQuickDate` reads it.
 */
export function parseDate(text: string): CalendarDate | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalizeText(text));
  if (!match) return null;
  return tryCalendarDate(Number(match[3]), Number(match[2]), Number(match[1]));
}

export type QuickDateError = 'empty' | 'format' | 'invalid-date' | 'year-out-of-range';

export type QuickDateResult =
  | {
      readonly ok: true;
      readonly date: CalendarDate;
      /** True when the text had no year and today's year was used. */
      readonly yearInferred: boolean;
      /** The same day next year, offered (never applied) when an inferred date is long past. */
      readonly nextYearSuggestion: CalendarDate | null;
      /**
       * The same day last year, offered (never applied) when an inferred date is not yet come and
       * that day passed lately.
       */
      readonly previousYearSuggestion: CalendarDate | null;
    }
  | {
      readonly ok: false;
      readonly error: QuickDateError;
      /** A year-less day this year lacks (29/02) but next year has, once its month is long past. */
      readonly nextYearSuggestion?: CalendarDate;
    };

/**
 * An inferred date more than this many days before today gets a next-year suggestion (W8); one not
 * yet come gets a last-year one when that day last year is this many days before today at most.
 */
const SUGGESTION_DAYS = 60;

/**
 * Reads a quick date `dd/mm` or `dd/mm/yyyy` (leading zeros optional). Without a year, today's year
 * is used; if that date passed more than 60 days ago, the same day next year is suggested, since
 * at year end the RM often means early next year. A day this year lacks (29/02) is an
 * `invalid-date` that still suggests next year's, once the end of its month passed more than 60
 * days ago (DR-39). Early in the year it is the other way: a date not yet come whose day last year
 * passed 60 days ago at most suggests that day (ADR-0007, Owner 23/10/2026). The two never come
 * together. The caller shows the result and lets the RM choose — nothing is guessed silently.
 * The text is read as `normalizeText` keeps it, as `parseMoney` reads an amount (DR6-110).
 */
export function parseQuickDate(text: string, today: CalendarDate): QuickDateResult {
  const clean = normalizeText(text);
  if (clean === '') return { ok: false, error: 'empty' };
  const match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(clean);
  if (!match) return { ok: false, error: 'format' };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const yearInferred = match[3] === undefined;
  const year = yearInferred ? today.year : Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR) return { ok: false, error: 'year-out-of-range' };

  const daysAgo = (date: CalendarDate) => toDayNumber(today) - toDayNumber(date);
  const longPast = (date: CalendarDate) => daysAgo(date) > SUGGESTION_DAYS;
  const date = tryCalendarDate(year, month, day);
  if (!date) {
    const next = yearInferred ? tryCalendarDate(year + 1, month, day) : null;
    // `next` exists, so `month` is a real one.
    const monthOver = next && longPast(calendarDate(year, month, lastDayOfMonth(year, month)));
    return monthOver
      ? { ok: false, error: 'invalid-date', nextYearSuggestion: next }
      : { ok: false, error: 'invalid-date' };
  }
  const nextYearSuggestion =
    yearInferred && longPast(date) ? tryCalendarDate(year + 1, month, day) : null;
  const lastYear = yearInferred && daysAgo(date) < 0 ? tryCalendarDate(year - 1, month, day) : null;
  const previousYearSuggestion = lastYear && !longPast(lastYear) ? lastYear : null;
  return { ok: true, date, yearInferred, nextYearSuggestion, previousYearSuggestion };
}

function tryCalendarDate(year: number, month: number, day: number): CalendarDate | null {
  try {
    return calendarDate(year, month, day);
  } catch {
    return null;
  }
}

/** The day, week, month or year containing `date`. */
export function periodOf(kind: Exclude<PeriodKind, 'custom'>, date: CalendarDate): Period {
  switch (kind) {
    case 'day':
      return { kind, start: date, end: date };
    case 'week': {
      // Cut to the app's dates: the last week is 27/12 – 31/12/2100. 01/01/1900 is a Monday, so
      // the first week needs no cut.
      const monday = toDayNumber(date) - (weekdayOf(date) - 1);
      return {
        kind,
        start: fromDayNumber(monday),
        end: fromDayNumber(Math.min(monday + 6, LAST_DAY)),
      };
    }
    case 'month':
      return {
        kind,
        start: { year: date.year, month: date.month, day: 1 },
        end: { year: date.year, month: date.month, day: lastDayOfMonth(date.year, date.month) },
      };
    case 'year':
      return {
        kind,
        start: { year: date.year, month: 1, day: 1 },
        end: { year: date.year, month: 12, day: 31 },
      };
  }
}

/** A range chosen by the user. A start after the end is an error, never silently swapped. */
export function customPeriod(start: CalendarDate, end: CalendarDate): Period {
  if (toDayNumber(start) > toDayNumber(end)) {
    throw new RangeError(
      `Custom period start ${formatDate(start)} is after its end ${formatDate(end)}`,
    );
  }
  return { kind: 'custom', start, end };
}

/** Every date of the app, 01/01/1900 – 31/12/2100, as one custom period: the years of the app. */
export const APP_YEARS: Period = customPeriod(
  calendarDate(MIN_YEAR, 1, 1),
  calendarDate(MAX_YEAR, 12, 31),
);

/** Calendar months a custom range chosen in the picker may run (spec Phase 4 §3.1). */
const CUSTOM_RANGE_MAX_MONTHS = 3;

/**
 * The last day a custom range from `start` may end on (spec Phase 4 §3.1): the day before the same
 * day 3 months later, or the last day of that month when it is shorter; at most 31/12/2100.
 * Only the picker applies this cap — windows the app builds with `customPeriod` are not limited.
 */
export function customRangeMaxEnd(start: CalendarDate): CalendarDate {
  const index = start.year * 12 + (start.month - 1) + CUSTOM_RANGE_MAX_MONTHS;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = lastDayOfMonth(year, month);
  const end =
    start.day > last
      ? toDayNumber({ year, month, day: last })
      : toDayNumber({ year, month, day: start.day }) - 1;
  return fromDayNumber(Math.min(end, LAST_DAY));
}

/** Whether the picker accepts the custom range `start` – `end`: in order and within the cap. */
export function customRangeAllowed(start: CalendarDate, end: CalendarDate): boolean {
  return compareDates(start, end) <= 0 && compareDates(end, customRangeMaxEnd(start)) <= 0;
}

/**
 * The next (+1) or previous (−1) period of the same kind; a custom range moves by its length.
 * Throws a RangeError when that period is not in 1900–2100 (a custom range: not wholly in it), or
 * when a moved custom range runs past the picker's 3-month cap (spec Phase 4 §3.1).
 */
export function shift(period: Period, step: 1 | -1): Period {
  const { kind, start, end } = period;
  switch (kind) {
    case 'day':
    case 'week':
      return periodOf(kind, addDays(start, step * (kind === 'day' ? 1 : 7)));
    case 'month': {
      const index = start.year * 12 + (start.month - 1) + step;
      return periodOf(kind, calendarDate(Math.floor(index / 12), (index % 12) + 1, 1));
    }
    case 'year':
      return periodOf(kind, calendarDate(start.year + step, 1, 1));
    case 'custom': {
      const length = toDayNumber(end) - toDayNumber(start) + 1;
      const moved = customPeriod(addDays(start, step * length), addDays(end, step * length));
      if (!customRangeAllowed(moved.start, moved.end)) {
        throw new RangeError(
          `Custom period ${formatDate(moved.start)} – ${formatDate(moved.end)} is over ${CUSTOM_RANGE_MAX_MONTHS} months`,
        );
      }
      return moved;
    }
  }
}

/** Whether `shift(period, step)` has a period to move to, so the picker can disable ‹ or ›. */
export function canShift(period: Period, step: 1 | -1): boolean {
  try {
    shift(period, step);
    return true;
  } catch {
    return false;
  }
}

/**
 * The period of another kind to show when the user switches kind: around today when today is in
 * the period being viewed, else around its first day. Custom keeps the current range, its end cut
 * to the 3-month cap (a year becomes its first 3 months, spec Phase 4 §3.1).
 */
export function switchKind(period: Period, kind: PeriodKind, today: CalendarDate): Period {
  if (kind === 'custom') {
    const maxEnd = customRangeMaxEnd(period.start);
    return customPeriod(period.start, compareDates(period.end, maxEnd) > 0 ? maxEnd : period.end);
  }
  const day = toDayNumber(today);
  const viewingToday = toDayNumber(period.start) <= day && day <= toDayNumber(period.end);
  return periodOf(kind, viewingToday ? today : period.start);
}

/**
 * The period the picker's "Hôm nay" button goes to: the one of the same kind containing today, a
 * custom range becoming the current month. Returns `period` itself when it already contains today.
 */
export function todayPeriod(period: Period, today: CalendarDate): Period {
  const target = periodOf(period.kind === 'custom' ? 'month' : period.kind, today);
  return samePeriod(target, period) ? period : target;
}

/**
 * Dates of a period as the picker shows them (ADR-0013): `28/09/2026`, `28/09 – 04/10/2026`,
 * `09/2026`, `2026`. Words around them come from the UI's i18n.
 */
export function formatPeriodValue(period: Period): string {
  const { kind, start, end } = period;
  switch (kind) {
    case 'day':
      return formatDate(start);
    case 'month':
      return `${pad(start.month)}/${start.year}`;
    case 'year':
      return `${start.year}`;
    case 'week':
    case 'custom':
      if (compareDates(start, end) === 0) return formatDate(start);
      return start.year === end.year
        ? `${pad(start.day)}/${pad(start.month)} – ${formatDate(end)}`
        : `${formatDate(start)} – ${formatDate(end)}`;
  }
}

/** A custom range of at most this many days is charted day by day; a longer one month by month. */
const DAILY_MARKS_MAX_DAYS = 31;

/** `mark` cut to `range`; a mark left whole keeps its kind, a cut one becomes custom. */
function clip(mark: Period, range: Period): Period {
  const start = compareDates(mark.start, range.start) < 0 ? range.start : mark.start;
  const end = compareDates(mark.end, range.end) > 0 ? range.end : mark.end;
  const whole = compareDates(start, mark.start) === 0 && compareDates(end, mark.end) === 0;
  return { kind: whole ? mark.kind : 'custom', start, end };
}

/**
 * The periods of `kind` that `range` touches, each whole, in order: the 12 months of a year, the
 * Monday – Sunday weeks of a month (the first and the last run past its edges), every year of the
 * app. What the panel of the period pill lists.
 */
export function periodsIn(range: Period, kind: Exclude<PeriodKind, 'custom'>): Period[] {
  const periods: Period[] = [];
  let next: CalendarDate | null = range.start;
  while (next !== null) {
    const period = periodOf(kind, next);
    periods.push(period);
    next = compareDates(period.end, range.end) < 0 ? addDays(period.end, 1) : null;
  }
  return periods;
}

/** The periods of `kind` (day, week or month) covering `range`, each cut to it, in order. */
const splitBy = (range: Period, kind: 'day' | 'week' | 'month'): Period[] =>
  periodsIn(range, kind).map((mark) => clip(mark, range));

/**
 * The marks a period is cut into, for `reportMarks` below (spec Phase 4 §4.4): a day is one mark; a week and a
 * month are split into days, a year into months; a custom range of up to 31 days into days, a
 * longer one into months, the first and last cut to the range (kind custom).
 */
export function chartMarks(period: Period): Period[] {
  switch (period.kind) {
    case 'day':
      return [period];
    case 'week':
    case 'month':
      return splitBy(period, 'day');
    case 'year':
      return splitBy(period, 'month');
    case 'custom':
      return splitBy(
        period,
        daysBetween(period.start, period.end) < DAILY_MARKS_MAX_DAYS ? 'day' : 'month',
      );
  }
}

/**
 * The marks (rows) of the Báo cáo "Theo mốc" table (spec Phase 4 §4.4): as `chartMarks`, except that a
 * month is split into Monday – Sunday weeks cut at the month edges (kind custom when cut).
 */
export function reportMarks(period: Period): Period[] {
  return period.kind === 'month' ? splitBy(period, 'week') : chartMarks(period);
}
