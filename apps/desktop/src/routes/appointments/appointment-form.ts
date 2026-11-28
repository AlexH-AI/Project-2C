import type { AppointmentRecord, CustomerRecord } from '@p2c/db';
import {
  compareDates,
  daysBetween,
  formatDate,
  formatDayMonth,
  fromLocalDate,
  normalizeText,
  parseQuickDate,
  searchText,
  weekdayOf,
  type CalendarDate,
  type Money,
  type QuickDateError,
  type Weekday,
} from '@p2c/domain';
import { t } from '../../i18n';
import type { ToastSpec } from '../../shell/toast-queue';
import { outcomeResolver, type AppointmentData, type Outcome } from './appointments-view';

/** "Các lần hẹn trước" shows this many, newest first; the rest is behind "Xem tất cả". */
export const MAX_HISTORY = 5;

/**
 * `any`: a new appointment, where a day already past is a back-filled meeting (6b); a new day once
 * "Nhập bù" is ticked (6e).
 * `fromToday`: the next appointment after a past one, which must be today or later (6h).
 * `reschedule`: a new day before "Nhập bù" is ticked (6e): today or later, but the box takes a day
 * past, so a day last year is offered as on 6b (ADR-0007; Owner 25/10/2026, review of PR 824).
 */
export type ScheduleMode = 'any' | 'fromToday' | 'reschedule';

interface ReadDate {
  readonly date: CalendarDate;
  /** Negative once the day has passed. */
  readonly daysFromToday: number;
  /**
   * The same day another year, offered and never applied: next year when a year-less day is long
   * past; last year early in the year, when it is not yet come and a day past can be kept
   * (ADR-0007, Owner 23/10/2026).
   */
  readonly suggestion: CalendarDate | null;
}

export type ScheduleDate =
  | ({ readonly ok: true; readonly weekday: Weekday } & ReadDate)
  | ({ readonly ok: false; readonly error: 'past' } & ReadDate)
  | { readonly ok: false; readonly error: 'invalid-date'; readonly suggestion: CalendarDate }
  | { readonly ok: false; readonly error: QuickDateError };

/** A day the dialog filled in (`dayText`), and the day it opened on. */
export interface Prefill {
  readonly text: string;
  readonly on: CalendarDate;
}

export const prefill = (date: CalendarDate, today: CalendarDate): Prefill => ({
  text: dayText(date, today),
  on: today,
});

/**
 * Reads the day typed into the form: `dd/mm` or `dd/mm/yyyy`, checked against `today`. Left as
 * `filled` wrote it, a `dd/mm` reads in the year the dialog opened in, so one left open across
 * New Year keeps the day it showed (DR6-38).
 */
export function readScheduleDate(
  text: string,
  today: CalendarDate,
  mode: ScheduleMode,
  filled?: Prefill,
): ScheduleDate {
  const parsed = parseQuickDate(text, filled && text === filled.text ? filled.on : today);
  if (!parsed.ok) {
    const { error, nextYearSuggestion } = parsed;
    return nextYearSuggestion
      ? { ok: false, error: 'invalid-date', suggestion: nextYearSuggestion }
      : { ok: false, error };
  }
  const read = {
    date: parsed.date,
    daysFromToday: daysBetween(today, parsed.date),
    // The day last year is past: none for the next appointment, which takes no day past (6h).
    suggestion:
      parsed.nextYearSuggestion ?? (mode === 'fromToday' ? null : parsed.previousYearSuggestion),
  };
  if (mode !== 'any' && read.daysFromToday < 0) return { ok: false, error: 'past', ...read };
  return { ok: true, weekday: weekdayOf(parsed.date), ...read };
}

/**
 * The reason of a new day as "Dời lịch" stores it under the old note: trimmed as typed, none when
 * it shows nothing, as the command reads it (`normalizeText`; Phase 3 spec §4, Owner 25/10/2026).
 */
export function rescheduleReason(text: string): string | null {
  return normalizeText(text) === '' ? null : text.trim();
}

/** `dayText`, and whether it wrote the year: what a screen laying the day out needs (T-298). */
export function writtenDay(
  date: CalendarDate,
  today: CalendarDate,
): { readonly text: string; readonly withYear: boolean } {
  const withYear = date.year !== today.year;
  return { text: withYear ? formatDate(date) : formatDayMonth(date), withYear };
}

/**
 * A day as the form writes it: `dd/mm` this year, `dd/mm/yyyy` otherwise. `readScheduleDate`
 * reads it back as the same day, so an earlier year's day never turns into this year's; past New
 * Year it needs the `Prefill` it came from.
 */
export const dayText = (date: CalendarDate, today: CalendarDate) => writtenDay(date, today).text;

/** A day as written, then its time when it has one: `dd/mm/yyyy hh:mm`. */
export const withTime = (day: string, time: string | null) => (time ? `${day} ${time}` : day);

/**
 * The toast of an appointment just made, where the screen shows it (mockup components.html 08):
 * "Đã tạo lịch hẹn · Thứ Hai 28/09/2026 14:00".
 */
export function createdToast(a: Pick<AppointmentRecord, 'date' | 'time'>): ToastSpec {
  const day = t('date.read', {
    weekday: t(`weekdayLong.${weekdayOf(a.date)}`),
    date: formatDate(a.date),
  });
  return { text: t('toast.appointmentCreated'), detail: withTime(day, a.time) };
}

/**
 * `hh:mm` (the hour may lose its zero); empty means no time. Read as `normalizeText` keeps it, as
 * `parseQuickDate` reads the day: none when the text shows nothing, as `readCaseSize` reads its
 * field (DR6-150), and a time pasted with an invisible character is the time it shows.
 */
export function parseTime(text: string): { ok: true; time: string | null } | { ok: false } {
  const clean = normalizeText(text);
  if (clean === '') return { ok: true, time: null };
  const match = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return { ok: false };
  return { ok: true, time: `${match[1]?.padStart(2, '0')}:${match[2]}` };
}

/** Whether the day is today or earlier, so the appointment can be followed by a next one. */
export const isPastOrToday = (date: CalendarDate, today: CalendarDate) =>
  compareDates(date, today) <= 0;

export interface PriorMeetings {
  /** The customer's appointments up to today, newest first. */
  readonly rows: readonly { readonly appointment: AppointmentRecord; readonly outcome: Outcome }[];
  readonly metCount: number;
  readonly lastMet: CalendarDate | null;
}

/**
 * The earlier appointments of one customer, for the form to show before a new one is made:
 * today's and before, never one still ahead (mockup 6a, Owner 29/09/2026).
 */
export function priorMeetings(
  data: Pick<AppointmentData, 'appointments' | 'transitions'>,
  customerId: string,
  today: CalendarDate,
): PriorMeetings {
  const outcome = outcomeResolver(data);
  const list = data.appointments
    .filter((a) => a.customerId === customerId && isPastOrToday(a.date, today))
    .sort((a, b) => compareDates(b.date, a.date) || (b.time ?? '').localeCompare(a.time ?? ''));
  const met = list.filter((a) => a.status === 'MET');
  return {
    rows: list.map((appointment) => ({ appointment, outcome: outcome(appointment) })),
    metCount: met.length,
    lastMet: met[0]?.date ?? null,
  };
}

/** A case size dự kiến and when it was entered, an ISO instant. */
export interface EnteredCaseSize {
  readonly amount: Money;
  readonly at: string;
}

/**
 * What the case size of a new appointment opens with (6a; golden D mục 4 điểm 4): the number
 * entered last among every appointment of the customer in `appointments`, the live ones, of any
 * status; none while the customer has no number. A suggestion: the number saved is the field's.
 */
export function latestCaseSize(
  appointments: readonly Pick<
    AppointmentRecord,
    'customerId' | 'expectedCaseSize' | 'expectedCaseSizeAt'
  >[],
  customerId: string,
): EnteredCaseSize | null {
  let latest: EnteredCaseSize | null = null;
  for (const a of appointments) {
    if (a.customerId !== customerId || a.expectedCaseSize === null) continue;
    // A number without its instant, which no command writes, reads as entered before any other.
    const at = a.expectedCaseSizeAt ?? '';
    if (!latest || at >= latest.at) latest = { amount: a.expectedCaseSize, at };
  }
  return latest;
}

/** The day of this machine an instant falls on, as a hint says when a number was entered. */
export const enteredDay = (at: string) => formatDate(fromLocalDate(new Date(at)));

/**
 * The customers whose name or code contains the text (accents and case ignored, as `searchText`
 * reads it), by name.
 */
export function searchCustomers(
  customers: readonly CustomerRecord[],
  query: string,
  limit: number,
): CustomerRecord[] {
  const needle = searchText(query);
  if (needle === '') return [];
  const found = (text: string) => searchText(text).includes(needle);
  return customers.filter((c) => found(c.name) || found(c.code)).slice(0, limit);
}
