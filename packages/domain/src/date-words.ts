/**
 * Days and periods in the words of the interface (ADR-0018 §6, §9; golden `so-va-tien-te.md` §7).
 * Vietnamese writes them as `period.ts` does, in numbers. English names the month where there is
 * room: "Thu 12 Nov 2026", "9 – 15 Nov 2026", "November 2026"; where there is little room, numbers
 * as Vietnamese, the month as "Nov 2026". A table and a date field keep dd/mm/yyyy (`formatDate`).
 * Typing is dd/mm/yyyy in both languages (`parseQuickDate`).
 */
import type { Language } from './language';
import {
  compareDates,
  formatDate,
  formatDayMonth,
  formatPeriodValue,
  weekdayOf,
  type CalendarDate,
  type Period,
} from './period';

/** The English months, January first (Y10); a short name is the first three letters (Y13). */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** The English weekdays, short, Monday first (Y12). */
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/**
 * The English name of the month of `date`: `November` where it is named whole (Y10), `Nov` where
 * short (Y13), as a period, a cell or a chart writes it. Vietnamese writes a month as its number,
 * the words around it from the UI's i18n.
 */
export function formatMonthName(date: CalendarDate, form: 'long' | 'short'): string {
  const name = MONTHS[date.month - 1]!;
  return form === 'long' ? name : name.slice(0, 3);
}

/** `12 Nov`: the day unpadded, then the month. */
const dayMonth = (date: CalendarDate) => `${date.day} ${formatMonthName(date, 'short')}`;

/** `12 Nov 2026`. */
const dayMonthYear = (date: CalendarDate) => `${dayMonth(date)} ${date.year}`;

/**
 * The date of a line that reads a day back where there is room (Y02): under a date field, at the
 * head of "Lưu ý". English writes the weekday in it, "Thu 12 Nov 2026"; Vietnamese writes the date
 * alone, "12/11/2026", and the app puts its weekday, "Thứ Năm", before it (`date.read`).
 */
export function formatDateRead(date: CalendarDate, language: Language): string {
  if (language === 'vi') return formatDate(date);
  return `${WEEKDAYS[weekdayOf(date) - 1]} ${dayMonthYear(date)}`;
}

/** A day whose year is clear from context, where there is room (Y03): `12/11`, `12 Nov`. */
export function formatDayMonthIn(date: CalendarDate, language: Language): string {
  return language === 'vi' ? formatDayMonth(date) : dayMonth(date);
}

/**
 * The dates of a period (Y06–Y11). Vietnamese as `formatPeriodValue`, whatever the room. English
 * where there is room: `12 Nov 2026`, `9 – 15 Nov 2026`, `30 Nov – 6 Dec 2026`,
 * `28 Dec 2026 – 3 Jan 2027` (a custom range as a week, one of a single day as the day),
 * `November 2026`, `2026`. Where there is little room (the period pill), the month short,
 * `Nov 2026`, and the other kinds in numbers. Words around them come from the UI's i18n. `room`
 * has no default: each caller says where the period stands.
 */
export function formatPeriodIn(
  period: Period,
  language: Language,
  room: 'wide' | 'narrow',
): string {
  const { kind, start, end } = period;
  if (language === 'vi') return formatPeriodValue(period);
  if (kind === 'year') return String(start.year);
  if (kind === 'month') {
    return `${formatMonthName(start, room === 'wide' ? 'long' : 'short')} ${start.year}`;
  }
  if (room === 'narrow') return formatPeriodValue(period);
  if (compareDates(start, end) === 0) return dayMonthYear(start);
  const from =
    start.year !== end.year
      ? dayMonthYear(start)
      : start.month !== end.month
        ? dayMonth(start)
        : String(start.day);
  return `${from} – ${dayMonthYear(end)}`;
}
