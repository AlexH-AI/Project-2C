import type { AppointmentRecord, CustomerRecord } from '@p2c/db';
import {
  byName,
  addDays,
  appointmentGroup,
  calendarDate,
  compareDates,
  daysBetween,
  formatDate,
  formatDayMonth,
  formatMonthName,
  forecast,
  inScope,
  isInPeriod,
  isRfTransition,
  periodOf,
  REVIEWER_ROLES,
  scopeMatcher,
  shift,
  type AppointmentGroup,
  type AppointmentStatus,
  type CalendarDate,
  type CustomerStage,
  type Money,
  type Period,
  type Person,
  type Scope,
  type StageTransition,
  type Team,
} from '@p2c/domain';
import { joinParts, t, type MessageKey } from '../../i18n';
import { appLanguage } from '../../i18n/language';
import { BADGE } from '../classes';
import { periodText } from '../date-text';

export interface AppointmentData {
  readonly appointments: readonly AppointmentRecord[];
  readonly customers: readonly CustomerRecord[];
  readonly people: readonly Person[];
  readonly teams: readonly Team[];
  readonly transitions: readonly StageTransition[];
}

/** "Phối hợp": anyone, a given person's id, or appointments without coordinators. */
export type CoordinatorFilter = 'any' | 'none' | (string & {});

/** The "Kết quả" column (mockup appointments.html). */
export type Outcome =
  | {
      readonly kind: 'move';
      readonly from: CustomerStage | null;
      readonly to: CustomerStage;
      readonly rf: boolean;
    }
  | { readonly kind: 'keep'; readonly stage: CustomerStage }
  /** The appointment moved `from` its day `to` a new one. */
  | { readonly kind: 'rescheduled'; readonly from: CalendarDate; readonly to: CalendarDate }
  | null;

/** The colour of each status wherever it is written. */
export const STATUS_TONE = {
  SCHEDULED: 'text-info',
  MET: 'text-ok',
  RESCHEDULED: 'text-appt-missed',
  CANCELLED: 'text-fg-2',
  NO_SHOW: 'text-danger',
} as const satisfies Record<AppointmentStatus, string>;

/** A field shown but locked (mockup 6f `.input.locked`: not operable, so dashed --border-strong). */
export const LOCKED =
  'm-0 flex items-center gap-1.5 rounded-control border border-dashed border-border-strong bg-surface-2 px-2.5 py-1.5 text-fg-2 tabular-nums';

/**
 * The "Kết quả" text: `Tạm hoãn → N3`, `N3 → N2 · RF`, `Giữ N3`, `Dời sang 02/10` (with the year
 * when the new day is in another year than the appointment, DR6-193); empty when none.
 */
export function outcomeText(outcome: Outcome): string {
  if (!outcome) return '';
  switch (outcome.kind) {
    case 'move': {
      const move = t('appointments.move', {
        from: outcome.from ? t(`stage.${outcome.from}`) : t('appointments.none'),
        to: t(`stage.${outcome.to}`),
      });
      return outcome.rf ? joinParts([move, t('appointments.rf')]) : move;
    }
    case 'keep':
      return t('appointments.keep', { stage: t(`stage.${outcome.stage}`) });
    case 'rescheduled':
      return t('appointments.rescheduledTo', {
        date:
          outcome.to.year === outcome.from.year
            ? formatDayMonth(outcome.to)
            : formatDate(outcome.to),
      });
  }
}

/** Where a day stands against today; tints the "Ngày" cell of the list (mockup B5). */
export type DateTone = 'past' | 'today' | 'future';

/** The "Ngày" cell of each tone (`--date-*-bg`; text stays `--text`). */
export const DATE_TONE_CELL = {
  past: 'bg-date-past-bg',
  today: 'bg-date-today-bg font-semibold',
  future: 'bg-date-future-bg',
} as const satisfies Record<DateTone, string>;

/** The colour of "Chưa ghi kết quả", as its badge or as text. */
export const UNRECORDED_TONE = 'text-appt-unrecorded';

/**
 * The label of each status in the "Trạng thái" column (mockup components.html 07 `.st`): the group
 * that did not take place in --text-2, as --appt-missed is below 4.5:1 on a label fill (ADR-0013
 * appendix 11/11/2026 §7).
 */
export const STATUS_BADGE = {
  SCHEDULED: `${BADGE} text-info`,
  MET: `${BADGE} text-ok`,
  RESCHEDULED: `${BADGE} text-fg-2`,
  CANCELLED: `${BADGE} text-fg-2`,
  NO_SHOW: `${BADGE} text-fg-2`,
} as const satisfies Record<AppointmentStatus, string>;

/** The "Chưa ghi kết quả" label (components.html 07 `.s-todo`). */
const UNRECORDED_BADGE = `${BADGE} ${UNRECORDED_TONE}`;

/**
 * The "Trạng thái" column, as a label: a scheduled appointment before today says no outcome is
 * recorded yet, so the list matches the counts (display only, the status stays). Thùng rác writes
 * a deleted one by its text too (NT-TR-07).
 */
export function statusLabel(
  a: Pick<AppointmentRecord, 'status' | 'date'>,
  today: CalendarDate,
): { readonly text: string; readonly tone: string } {
  return appointmentGroup(a, today) === 'unrecorded'
    ? { text: t('appointments.statusUnrecorded'), tone: UNRECORDED_BADGE }
    : { text: t(`appointmentStatus.${a.status}`), tone: STATUS_BADGE[a.status] };
}

/** The customer's name of a row of Lịch hẹn: what its buttons read first. */
export const rowCustomer = (row: AppointmentRow) => row.customer?.name ?? '';

/**
 * What tells apart the buttons of two rows of one customer's name (DR6-184, CLR6-E3): its day and
 * time (as `withTime` of appointment-form writes them, which imports this file), then the
 * customer's code, then its status as the row shows it on `today`.
 */
export const rowTells = (today: CalendarDate) => [
  ({ appointment: a }: AppointmentRow) =>
    a.time ? `${formatDate(a.date)} ${a.time}` : formatDate(a.date),
  (row: AppointmentRow) => row.customer?.code ?? '',
  (row: AppointmentRow) => statusLabel(row.appointment, today).text,
];

/**
 * The rows of `some` in the order of `all`, the data's: the list (latest first) and Trong ngày (by
 * team, RM) number appointments alike in every word in it, so "số 1" opens one in both (review of
 * PR 1963).
 */
export function inDataOrder(
  all: readonly AppointmentRow[],
  some: readonly AppointmentRow[],
): AppointmentRow[] {
  const kept = new Set(some);
  return all.filter((row) => kept.has(row));
}

/** The count line of a period or a month: "172 lịch · 64 đã gặp", then "· 5 chưa ghi kết quả" if any. */
export function summaryText(counts: {
  readonly total: number;
  readonly met: number;
  readonly unrecorded: number;
}): string {
  return t(counts.unrecorded > 0 ? 'appointments.summaryUnrecorded' : 'appointments.summary', {
    ...counts,
  });
}

export function dateTone(date: CalendarDate, today: CalendarDate): DateTone {
  const order = compareDates(date, today);
  return order < 0 ? 'past' : order === 0 ? 'today' : 'future';
}

/** A coordinator as the lists show them: role, then name. */
export const personLabel = (person: Person) => `${person.role} ${person.name}`;

/**
 * The status line of "Người phối hợp" (6a, 6f): who was added last, while they still coordinate.
 * Removing them clears it, so adding them back is new text a screen reader reads again.
 */
export function addedNote(people: readonly Person[], ids: readonly string[], addedId: string) {
  const added = ids.includes(addedId) && people.find((person) => person.id === addedId);
  return added ? t('appointmentForm.coordinatorAdded', { name: personLabel(added) }) : '';
}

/** Who may review a met meeting's outcome (D9): every IS, TL, BDM and BD, in the given order. */
export const reviewerChoices = (people: readonly Person[]): Person[] =>
  people.filter((person) => REVIEWER_ROLES.includes(person.role));

export interface AppointmentRow {
  readonly appointment: AppointmentRecord;
  readonly customer: CustomerRecord | undefined;
  readonly rm: Person | undefined;
  readonly team: Team | undefined;
  readonly coordinators: readonly Person[];
  readonly outcome: Outcome;
}

export interface DayCell {
  readonly date: CalendarDate;
  readonly inMonth: boolean;
  /** In a week or custom period, which the calendar bands; a month or a day is not banded. */
  readonly inPeriod: boolean;
  readonly met: number;
  readonly planned: number;
  /** Rescheduled, cancelled or no show. */
  readonly missed: number;
  /** Scheduled before today: no outcome recorded yet. */
  readonly unrecorded: number;
}

/** A month of the year grid (mockup B6): its appointments by calendar group, where it stands. */
export interface MonthCell {
  readonly month: number;
  readonly met: number;
  /** Rescheduled, cancelled or no show. */
  readonly missed: number;
  /** Scheduled before today: no outcome recorded yet. */
  readonly unrecorded: number;
  readonly planned: number;
  readonly state: 'past' | 'current' | 'future';
}

export interface DayGroup {
  readonly team: Team | undefined;
  readonly rms: readonly {
    readonly rm: Person | undefined;
    readonly rows: readonly AppointmentRow[];
  }[];
}

/** What each appointment came to: the stage move it caused, the stage kept, or its new day. */
export function outcomeResolver(
  data: Pick<AppointmentData, 'appointments' | 'transitions'>,
): (a: AppointmentRecord) => Outcome {
  const movedBy = new Map(
    data.transitions.flatMap((tr) => (tr.appointmentId ? [[tr.appointmentId, tr] as const] : [])),
  );
  const newDay = new Map(
    data.appointments.flatMap((a) =>
      a.rescheduledFromId ? [[a.rescheduledFromId, a.date] as const] : [],
    ),
  );
  return (a) => {
    const tr = movedBy.get(a.id);
    if (tr) return { kind: 'move', from: tr.from, to: tr.to, rf: isRfTransition(tr.from, tr.to) };
    if (a.status === 'MET' && a.stageAfter) return { kind: 'keep', stage: a.stageAfter };
    const to = newDay.get(a.id);
    return to ? { kind: 'rescheduled', from: a.date, to } : null;
  };
}

const matchesCoordinator = (a: AppointmentRecord, coordinator: CoordinatorFilter) =>
  coordinator === 'any' ||
  (coordinator === 'none' ? a.coordinatorIds.length === 0 : a.coordinatorIds.includes(coordinator));

/** The appointments of the RM in scope, filtered by coordinator, in the repository's order. */
export function appointmentRows(
  data: AppointmentData,
  scope: Scope,
  coordinator: CoordinatorFilter,
): AppointmentRow[] {
  // Maps, not `find`: every screen visit joins the whole year of appointments (~6000 seeded).
  const people = new Map(data.people.map((p) => [p.id, p]));
  const customers = new Map(data.customers.map((c) => [c.id, c]));
  const teams = new Map(data.teams.map((team) => [team.id, team]));
  const outcome = outcomeResolver(data);
  const matches = scopeMatcher(data.people, scope);

  return data.appointments
    .filter((a) => matches(a.rmId) && matchesCoordinator(a, coordinator))
    .map((a) => {
      const rm = people.get(a.rmId);
      return {
        appointment: a,
        customer: customers.get(a.customerId),
        rm,
        team: rm?.teamId ? teams.get(rm.teamId) : undefined,
        coordinators: a.coordinatorIds.flatMap((id) => people.get(id) ?? []),
        outcome: outcome(a),
      };
    });
}

/**
 * The appointments in `period` per RM in charge (`rm_id`; a coordinator counts nothing), for the
 * RM strip; an RM with none is not listed.
 */
export function appointmentsByRm(
  rows: readonly AppointmentRow[],
  period: Period,
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const { appointment: a } of rows) {
    if (isInPeriod(a.date, period)) counts.set(a.rmId, (counts.get(a.rmId) ?? 0) + 1);
  }
  return counts;
}

/**
 * How the screen shows an appointment just made: the coordinator filter, cleared when it would
 * hide it; whether its RM is outside the scope, which is shared by every screen and so stays.
 */
export function revealCreated(
  created: AppointmentRecord,
  people: readonly Person[],
  scope: Scope,
  coordinator: CoordinatorFilter,
): { readonly coordinator: CoordinatorFilter; readonly outsideScope: boolean } {
  return {
    coordinator: matchesCoordinator(created, coordinator) ? coordinator : 'any',
    outsideScope: !inScope(people, created.rmId, scope),
  };
}

/** The group the list keeps once it shows `shown`: the same, cleared when it would hide it. */
export const revealGroup = (
  shown: AppointmentRecord,
  group: AppointmentGroup | null,
  today: CalendarDate,
): AppointmentGroup | null => (appointmentGroup(shown, today) === group ? group : null);

/**
 * The line under a list no appointment matches, naming the filters on (mockup components.html
 * 09): the group and the coordinator, both when both are; none on, how to fill the list.
 */
export function listFilterNext(group: string | null, coordinator: string | null): string {
  if (group && coordinator) return t('appointments.listNoBothNext', { group, name: coordinator });
  if (group) return t('appointments.listNoGroupNext', { name: group });
  if (coordinator) return t('appointments.listNoMatchNext', { name: coordinator });
  return t('appointments.listEmptyNext');
}

/**
 * A stamp after any stored, for what the reschedule writes as it saves: the command stamps it
 * `db.now()`, which follows every stamp stored as long as the machine's clock never went back
 * between two runs (the app's clock is steady within a run only). Stamps compare as text.
 */
const SAVED_NOW = '9999-12-31T23:59:59.999Z';

/**
 * What "Khi lưu" of a reschedule (6e) says of the Forecast (mockup forecast.html `#dialogs`), asked
 * of `forecast` itself: whether it lists `old` (a customer now in N3 / N2 / N1, from today, not a
 * Sunday: D-c), which then leaves it; and the case size of the new appointment `next` once it is
 * the lịch mang số of its customer, among the other `appointments` (golden D "Lịch mang số"). `next`
 * is null until its day and time read.
 */
export function rescheduleForecast(
  old: AppointmentRecord,
  next: Pick<AppointmentRecord, 'date' | 'time' | 'expectedCaseSize'> | null,
  stage: CustomerStage | undefined,
  today: CalendarDate,
  appointments: readonly AppointmentRecord[] = [],
): { readonly leaves: boolean; readonly moves: Money | null } {
  const figures = (listed: readonly AppointmentRecord[], date: CalendarDate) => {
    const customers = stage === undefined ? [] : [{ id: old.customerId, stage }];
    const of = forecast({ appointments: listed, customers, people: [] }, today);
    return of(periodOf('day', date), { kind: 'all' });
  };
  const was = figures([old], old.date);
  // Booked as the command books it, now: the old number keeps when it was entered, another is
  // entered now; either way the new appointment is booked after every other one.
  const sameSize = next?.expectedCaseSize === old.expectedCaseSize;
  const at = sameSize ? old.expectedCaseSizeAt : SAVED_NOW;
  const moved = next && { ...old, ...next, expectedCaseSizeAt: at, createdAt: SAVED_NOW };
  const others = appointments.filter((a) => a.id !== old.id);
  const carried = moved ? figures([...others, moved], moved.date).carrying : [];
  return {
    leaves: was.carrying.length + was.missing.length > 0,
    moves:
      moved && carried.some((entry) => entry.appointment === moved) ? moved.expectedCaseSize : null,
  };
}

/** The appointment `a` replaced and the one that replaced it (D3), each when there is one. */
export function rescheduleLinks(
  appointments: readonly AppointmentRecord[],
  a: AppointmentRecord,
): { readonly from: AppointmentRecord | undefined; readonly to: AppointmentRecord | undefined } {
  return {
    from: appointments.find((other) => other.id === a.rescheduledFromId),
    to: appointments.find((other) => other.rescheduledFromId === a.id),
  };
}

/** What Lịch hẹn opens on: its period, and the one group its list keeps (null: every group). */
export interface AppointmentsOpening {
  readonly period: Period;
  readonly group: AppointmentGroup | null;
}

/** What another screen asked Lịch hẹn to open on, until Lịch hẹn has opened on it. */
let asked: AppointmentsOpening | null = null;

/**
 * Lịch hẹn opens at `period`, its list on the appointments of `group`: what a sentence of Điểm
 * nhấn asks for before going there (luật 2: "Chưa ghi kết quả" of the period viewed), as
 * `openReportAt` of Báo cáo. The scope is the one picked, shared by every screen.
 */
export function openAppointmentsAt(period: Period, group: AppointmentGroup): void {
  asked = { period, group };
}

/**
 * What Lịch hẹn opens on: what was asked for, else the month of today and every group. Read as
 * the screen is first drawn; `appointmentsOpened` then forgets it, so the sidebar opens the screen
 * as before.
 */
export const appointmentsOpening = (today: CalendarDate): AppointmentsOpening =>
  asked ?? { period: periodOf('month', today), group: null };

/** Lịch hẹn is open: a later visit opens on the month of today again, every group listed. */
export function appointmentsOpened(): void {
  asked = null;
}

/** The rows of `group` as counted on `today`, for the list under that filter; all of them with none. */
export const rowsOfGroup = (
  rows: readonly AppointmentRow[],
  group: AppointmentGroup | null,
  today: CalendarDate,
): readonly AppointmentRow[] =>
  group === null ? rows : rows.filter((row) => appointmentGroup(row.appointment, today) === group);

/**
 * The four groups in the order of spec Phase 4 §4.5 (Đã gặp · Dời – hủy – không đến · Chưa ghi kết
 * quả · Dự kiến): the legend label, the fill of a bar or a legend dot, the dot of a calendar day
 * (Dự kiến is a ring there). Every view of the groups reads this, so they never drift apart.
 */
export const APPOINTMENT_GROUPS = [
  { key: 'met', label: 'appointments.legendMet', fill: 'bg-ok', dot: 'bg-ok' },
  {
    key: 'missed',
    label: 'appointments.legendMissed',
    fill: 'bg-appt-missed',
    dot: 'bg-appt-missed',
  },
  {
    key: 'unrecorded',
    label: 'appointments.legendUnrecorded',
    fill: 'bg-appt-unrecorded',
    dot: 'bg-appt-unrecorded',
  },
  {
    key: 'planned',
    label: 'appointments.legendPlanned',
    fill: 'bg-info',
    dot: 'border border-info',
  },
] as const satisfies readonly {
  readonly key: AppointmentGroup;
  readonly label: MessageKey;
  readonly fill: string;
  readonly dot: string;
}[];

/** All the appointments of a day or a month, the four groups together. */
export const groupTotal = (counts: Readonly<Record<AppointmentGroup, number>>) =>
  counts.met + counts.missed + counts.unrecorded + counts.planned;

/**
 * The dots of a day (mockup overview.html part 2): unrecorded first, so a day of many appointments
 * never hides the ones still to record.
 */
export const DOT_ORDER = [
  'unrecorded',
  'missed',
  'met',
  'planned',
] as const satisfies readonly AppointmentGroup[];

export const GROUP_LABEL = Object.fromEntries(
  APPOINTMENT_GROUPS.map((group) => [group.key, group.label]),
) as Record<AppointmentGroup, MessageKey>;

/** Each group with appointments and its count, as the dots or the bar show them. */
function groupParts(
  counts: Readonly<Record<AppointmentGroup, number>>,
  order: readonly AppointmentGroup[],
): string {
  return order
    .filter((group) => counts[group] > 0)
    .map((group) => t('appointments.part', { group: t(GROUP_LABEL[group]), count: counts[group] }))
    .join(t('sep.list'));
}

/**
 * The accessible name of a day of the month calendar: its dots are hidden from assistive tech, so
 * the name carries each group's count after the total (DR-16).
 */
export function dayLabel(cell: Pick<DayCell, 'date' | AppointmentGroup>): string {
  const count = groupTotal(cell);
  const values = { date: formatDate(cell.date), count };
  return count === 0
    ? t('appointments.dayCount', values)
    : t('appointments.dayCountParts', { ...values, parts: groupParts(cell, DOT_ORDER) });
}

/**
 * A month of `year` as the year grid writes it (golden so-va-tien-te.md §7 Y10, Y13): Vietnamese
 * its number, the words around it from i18n ("Tháng 9"); English its name, short in a cell ("Sep"),
 * whole where it is read out ("September").
 */
function monthWord(month: number, year: number, form: 'long' | 'short'): string | number {
  return appLanguage() === 'vi' ? month : formatMonthName(calendarDate(year, month, 1), form);
}

/** The name of a month in its cell of the year grid: `Tháng 9`, `Sep`. */
export const monthCellName = (month: number, year: number): string =>
  t('appointments.monthCell', { month: monthWord(month, year, 'short') });

/** The heading of the month calendar: `Lịch tháng 09/2026`, `September 2026 calendar`. */
export const calendarTitle = (day: CalendarDate): string =>
  t('appointments.calendar', { month: periodText(periodOf('month', day), 'wide') });

/** The accessible name of a month of the year grid, its bar's counts after the total (DR-16). */
export function monthLabel(
  cell: Pick<MonthCell, 'month' | AppointmentGroup>,
  year: number,
): string {
  const count = groupTotal(cell);
  const values = { month: monthWord(cell.month, year, 'long'), year, count };
  return count === 0
    ? t('appointments.monthCount', values)
    : t('appointments.monthCountParts', {
        ...values,
        parts: groupParts(
          cell,
          APPOINTMENT_GROUPS.map((group) => group.key),
        ),
      });
}

const noAppointments = (): Record<AppointmentGroup, number> => ({
  met: 0,
  missed: 0,
  unrecorded: 0,
  planned: 0,
});

/**
 * The weeks, Monday to Sunday, covering the month of `date`, with each day's appointments by group
 * (spec Phase 4 §1, against `today`) and whether it is in the banded `period`. A day after 31/12/2100 is null: a blank cell (spec Phase 4
 * §3.4); 01/01/1900 is a Monday, so the first week is whole. The calendar moves to another month
 * by a day of the period shown in it (mockup 4d), so a custom range running on past a month that
 * starts on a Monday or ends on a Sunday adds the week of the month next to it (DR6-192): six
 * weeks at most still, as such a month needs five or fewer.
 */
export function monthGrid(
  date: CalendarDate,
  rows: readonly AppointmentRow[],
  period: Period,
  today: CalendarDate,
): (DayCell | null)[][] {
  const banded = period.kind === 'week' || period.kind === 'custom';
  const month = periodOf('month', date);
  const custom = period.kind === 'custom';
  let firstWeek = periodOf('week', month.start);
  const fromBefore = custom && compareDates(period.start, month.start) < 0;
  if (fromBefore && compareDates(firstWeek.start, month.start) === 0) {
    firstWeek = shift(firstWeek, -1);
  }
  let lastWeek = periodOf('week', month.end);
  const onAfter = custom && compareDates(period.end, month.end) > 0;
  if (onAfter && compareDates(lastWeek.end, month.end) === 0) lastWeek = shift(lastWeek, 1);
  const first = firstWeek.start;
  // The groups of each day shown, in one pass over the rows (DR-63): at most six weeks.
  const byDay = new Map<number, Record<AppointmentGroup, number>>();
  for (const { appointment: a } of rows) {
    const index = daysBetween(first, a.date);
    if (index < 0 || index >= 42) continue;
    const counts = byDay.get(index) ?? noAppointments();
    byDay.set(index, counts);
    counts[appointmentGroup(a, today)] += 1;
  }
  const weeks: (DayCell | null)[][] = [];
  for (let span = firstWeek; ; span = shift(span, 1)) {
    const week: (DayCell | null)[] = [];
    const days = daysBetween(span.start, span.end) + 1;
    for (let i = 0; i < 7; i++) {
      if (i >= days) {
        week.push(null);
        continue;
      }
      const day = addDays(span.start, i);
      week.push({
        date: day,
        inMonth: day.month === date.month,
        inPeriod: banded && isInPeriod(day, period),
        ...(byDay.get(daysBetween(first, day)) ?? noAppointments()),
      });
    }
    weeks.push(week);
    if (compareDates(span.end, lastWeek.end) >= 0) return weeks;
  }
}

/** The twelve months of `year`, each with its appointments by group (§1) and against today. */
export function yearGrid(
  year: number,
  rows: readonly AppointmentRow[],
  today: CalendarDate,
): MonthCell[] {
  const counts = Array.from({ length: 12 }, noAppointments);
  for (const { appointment: a } of rows) {
    const cell = a.date.year === year ? counts[a.date.month - 1] : undefined;
    if (cell) cell[appointmentGroup(a, today)] += 1;
  }
  return counts.map((count, i) => {
    const order = year === today.year ? i + 1 - today.month : year - today.year;
    return {
      month: i + 1,
      ...count,
      state: order < 0 ? 'past' : order === 0 ? 'current' : 'future',
    };
  });
}

/**
 * The period after picking `date` on the calendar, so the list always matches the day shown:
 * the same period when the day is in it, else the day or week holding it; null when a
 * custom range does not hold it (the day cannot be picked).
 */
export function pickDay(period: Period, date: CalendarDate): Period | null {
  if (isInPeriod(date, period)) return period;
  return period.kind === 'custom' ? null : periodOf(period.kind, date);
}

/** The appointments on `date` by team, then RM (both by name), each RM's by time. */
export function dayBoard(rows: readonly AppointmentRow[], date: CalendarDate): DayGroup[] {
  const groups = new Map<string, { team: Team | undefined; rms: Map<string, AppointmentRow[]> }>();
  for (const row of rows) {
    if (compareDates(row.appointment.date, date) !== 0) continue;
    const teamKey = row.team?.id ?? '';
    const group = groups.get(teamKey) ?? { team: row.team, rms: new Map() };
    groups.set(teamKey, group);
    group.rms.set(row.appointment.rmId, [...(group.rms.get(row.appointment.rmId) ?? []), row]);
  }
  return [...groups.values()]
    .sort((a, b) => byName(a.team?.name ?? '', b.team?.name ?? ''))
    .map(({ team, rms }) => ({
      team,
      rms: [...rms.values()]
        .map((list) => ({
          rm: list[0]?.rm,
          rows: list.sort((a, b) =>
            (a.appointment.time ?? '').localeCompare(b.appointment.time ?? ''),
          ),
        }))
        .sort((a, b) => byName(a.rm?.name ?? '', b.rm?.name ?? '')),
    }));
}
