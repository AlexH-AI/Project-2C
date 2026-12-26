/**
 * Appointments and meeting outcomes (spec §3.5–3.6, §4; D3, D6, D7, D9). A met appointment whose
 * stage after differs from the customer's stage on the meeting day moves the customer through a
 * transition that points back to it — the only transitions that can count as an RF (#44). That
 * transition carries the meeting day, so an outcome recorded or restored after a later stage change
 * is refused (D10); one that keeps the stage records the stage of its day (T-232).
 * Once a later transition exists, only the status, the stage after and the day are locked (D7).
 * A meeting is recorded held or missed only from its day on (`requireOutcomeDay`); only a
 * cancellation may come ahead.
 */
import {
  canAppointment,
  compareDates,
  formatDate,
  isOutcomeStatus,
  isTime,
  REVIEWER_ROLES,
  type Appointment,
  type CalendarDate,
  type CustomerStage,
  type OutcomeStatus,
  type Money,
  type PersonRole,
  fromIsoDate,
} from '@p2c/domain';
import { asc, eq } from 'drizzle-orm';
import {
  liveCustomer,
  liveRow,
  optionalText,
  requireAmount,
  requireRm,
  requireRow,
  selectRows,
  stampDeleted,
  today,
  storedDate,
  updateRow,
} from './common';
import {
  appendTransition,
  checkTransition,
  listStageTransitions,
  reinstateTransition,
  requireStage,
  stagesOfDay,
  transitionWithdrawnAt,
  withdrawAppointmentTransition,
} from './customers';
import type { Database } from './database';
import { DbError } from './errors';
import { ulid } from './ids';
import { APPOINTMENT_TRIGGERS, appointmentCoordinators, appointments, people } from './schema';
import { getCurrency } from './settings';

type AppointmentRow = typeof appointments.$inferSelect;

export type AppointmentTrigger = (typeof APPOINTMENT_TRIGGERS)[number];

/** Of the database, as the Forecast takes one (`ForecastAppointment` of domain). */
export interface AppointmentRecord extends Appointment {
  /** `HH:MM`, or null when no time was set. */
  readonly time: string | null;
  /** Always given: null when and only when there is no case size (golden D mục 4 điểm 2). */
  readonly expectedCaseSizeAt: string | null;
  /** When it was booked: the last rung of "Lịch mang số" (golden D "Định nghĩa"). */
  readonly createdAt: string;
  readonly triggerType: AppointmentTrigger;
  readonly triggerNote: string | null;
  /** The appointment this one replaced (D3). */
  readonly rescheduledFromId: string | null;
  /** Who decided the stage after the meeting (D9); only on a met appointment. */
  readonly outcomeReviewerId: string | null;
}

export interface NewAppointment {
  readonly customerId: string;
  readonly rmId: string;
  readonly date: CalendarDate;
  readonly time?: string | null;
  readonly triggerType: AppointmentTrigger;
  readonly triggerNote?: string | null;
  readonly coordinatorIds?: readonly string[];
  /** Case size dự kiến, a fee (golden D mục 4 điểm 1): none when null or left out. */
  readonly expectedCaseSize?: Money | null;
}

/** The new day of a rescheduled appointment (mockup 6e) and its case size, the old one's when left out. */
export interface Rescheduling {
  readonly date: CalendarDate;
  readonly time?: string | null;
  readonly expectedCaseSize?: Money | null;
}

export interface MeetingOutcome {
  readonly status: OutcomeStatus;
  readonly stageAfter?: CustomerStage | null;
  readonly nextStep?: string | null;
  /** Left out, the appointment's stays (fc-17, fc-30: the dialog sends one for a met meeting only). */
  readonly expectedCaseSize?: Money | null;
  readonly note?: string;
  readonly outcomeReviewerId?: string | null;
}

/** The day and time of the appointment booked with an outcome (mockups 6c, 6i). */
export interface NextAppointment {
  readonly date: CalendarDate;
  readonly time?: string | null;
}

/** What the edit dialog changes besides the outcome (mockup 6f); omitted fields stay. */
export interface AppointmentDetails {
  readonly date?: CalendarDate;
  readonly time?: string | null;
  readonly triggerType?: AppointmentTrigger;
  readonly triggerNote?: string | null;
  readonly coordinatorIds?: readonly string[];
}

// ---- reads ----------------------------------------------------------------

/** Live appointments of live customers (of one customer when given), by date and time. */
export function listAppointments(db: Database, customerId?: string): AppointmentRecord[] {
  return readAppointments(
    db,
    customerId === undefined ? undefined : { where: 'a.customer_id = ?', params: [customerId] },
  );
}

/**
 * Those of `listAppointments` still booked, whatever their day, and all of `today`, in the same
 * order: what "Lưu ý" shows and counts, a small part of the table (T-695).
 */
export function listOpenAppointments(db: Database, today: CalendarDate): AppointmentRecord[] {
  return readAppointments(db, {
    where: "(a.status = 'SCHEDULED' OR a.date = ?)",
    params: [storedDate(today)],
  });
}

/** A condition on `appointments a`, and the values of its `?`. */
interface AppointmentFilter {
  readonly where: string;
  readonly params: string[];
}

function readAppointments(db: Database, filter?: AppointmentFilter): AppointmentRecord[] {
  const rows = selectRows(
    db,
    `SELECT a.id, a.customer_id, a.rm_id, a.date, a.time, a.status, a.trigger_type,
       a.trigger_note, a.stage_after, a.expected_case_size, a.next_step, a.note,
       a.rescheduled_from_id, a.outcome_reviewer_id, a.expected_case_size_at, a.created_at
     FROM appointments a JOIN customers c ON c.id = a.customer_id
     WHERE a.deleted_at IS NULL AND c.deleted_at IS NULL ${filter ? `AND ${filter.where}` : ''}
     ORDER BY a.date, a.time, a.id`,
    filter?.params,
  );
  const coordinators = coordinatorsByAppointment(db, filter);
  return rows.map((row) => {
    const id = row[0] as string;
    return {
      id,
      customerId: row[1] as string,
      rmId: row[2] as string,
      coordinatorIds: coordinators.get(id) ?? [],
      date: fromIsoDate(row[3] as string),
      time: row[4] as string | null,
      status: row[5] as AppointmentRow['status'],
      triggerType: row[6] as AppointmentTrigger,
      triggerNote: row[7] as string | null,
      stageAfter: row[8] as CustomerStage | null,
      expectedCaseSize: row[9] as Money | null,
      expectedCaseSizeAt: row[14] as string | null,
      nextStep: row[10] as string | null,
      note: row[11] as string,
      rescheduledFromId: row[12] as string | null,
      outcomeReviewerId: row[13] as string | null,
      createdAt: row[15] as string,
    };
  });
}

// ---- commands -------------------------------------------------------------

export function scheduleAppointment(db: Database, input: NewAppointment): AppointmentRecord {
  return db.transaction(() => insertScheduled(db, input, null));
}

export function recordMeetingOutcome(
  db: Database,
  id: string,
  outcome: MeetingOutcome,
): AppointmentRecord {
  return db.transaction(() => {
    const row = liveAppointment(db, id);
    // Wider than 6c, offered on a scheduled appointment only (the UI; `recordOutcomeWithNext` when
    // it books the next one): the tests record an outcome again over one, as editing it would.
    if (!canAppointment(row.status, 'record') && !canAppointment(row.status, 'edit')) {
      throw new DbError('INVALID_STATUS');
    }
    const fields = outcomeFields(db, outcome, row);
    requireOutcomeDay(db, fields.status, row.date);
    // Still met with the same stage after: the transition stays as it is, even once a later one
    // exists (D7). Otherwise only a met appointment can have moved the customer.
    const keepsStage = keepsTransition(row, fields);
    if (row.status === 'MET' && !keepsStage) withdrawAppointmentTransition(db, id);
    const updated: AppointmentRow = { ...row, ...writeAppointment(db, row, fields) };
    if (!keepsStage) applyOutcome(db, updated);
    return toAppointment(db, updated);
  });
}

/**
 * Records the first outcome of a scheduled appointment and books the next one in one go (mockups
 * 6c, 6i): same customer, coordinators and trigger, today or later, and not linked to this one.
 * The RM is the customer's, who may have taken over since this one was booked (T-233). Editing an
 * outcome (6f) books nothing.
 */
export function recordOutcomeWithNext(
  db: Database,
  id: string,
  outcome: MeetingOutcome,
  next: NextAppointment,
): { readonly recorded: AppointmentRecord; readonly next: AppointmentRecord } {
  return db.transaction(() => {
    if (!canAppointment(liveAppointment(db, id).status, 'record')) {
      throw new DbError('INVALID_STATUS');
    }
    if (compareDates(next.date, today(db)) < 0) {
      throw new DbError('NEXT_APPOINTMENT_PAST');
    }
    const recorded = recordMeetingOutcome(db, id, outcome);
    const { rmId } = liveCustomer(db, recorded.customerId);
    // No case size: the dialog of the outcome has no field for the next one's.
    const booked = insertScheduled(
      db,
      { ...recorded, rmId, date: next.date, time: next.time, expectedCaseSize: null },
      null,
    );
    return { recorded, next: booked };
  });
}

/**
 * Saves the edit dialog (mockup 6f) in one go: the outcome and the details (day, time, trigger,
 * coordinators) of an appointment with an outcome; a scheduled one changes day by rescheduling
 * (D3). The transition of the appointment is withdrawn once and the new outcome applied once, on
 * the new day, so that no step in between holds the old outcome on the new day or the new outcome
 * on the old one (D10); a met appointment's day is locked like its outcome once a later transition
 * exists (D7).
 */
export function editMeetingOutcome(
  db: Database,
  id: string,
  outcome: MeetingOutcome,
  details: AppointmentDetails,
): AppointmentRecord {
  return db.transaction(() => {
    const row = liveAppointment(db, id);
    if (!canAppointment(row.status, 'edit')) throw new DbError('INVALID_STATUS');
    const fields = { ...outcomeFields(db, outcome, row), ...detailFields(row, details) };
    requireOutcomeDay(db, fields.status, fields.date);
    // Same rule as the two commands: an unchanged met outcome keeps its transition; on a new day it
    // is recorded again there, as a new one would be (T-232); any other outcome replaces it.
    const keepsStage = keepsTransition(row, fields);
    const moved = fields.date !== row.date;
    if (row.status === 'MET' && (!keepsStage || moved)) withdrawAppointmentTransition(db, id);
    const updated: AppointmentRow = { ...row, ...writeAppointment(db, row, fields) };
    replaceCoordinators(db, row, details.coordinatorIds);
    if (!keepsStage || moved) applyOutcome(db, updated);
    return toAppointment(db, updated);
  });
}

/**
 * The old appointment becomes rescheduled, with the reason in its note (mockup 6e), and keeps its
 * case size; a new one takes its place on the new day (D3), which is not the old day and time
 * again. Its case size is the old one's when left out or the same: that number and when it was
 * entered, a reschedule being no new estimate (golden D mục 4 điểm 5, F21); else stamped now.
 */
export function rescheduleAppointment(
  db: Database,
  id: string,
  when: Rescheduling,
  note?: string,
): AppointmentRecord {
  return db.transaction(() => {
    const row = liveAppointment(db, id);
    const old = toAppointment(db, row);
    if (!canAppointment(old.status, 'reschedule')) throw new DbError('APPOINTMENT_NOT_SCHEDULED');
    const time = requireTime(when.time ?? null);
    if (compareDates(when.date, old.date) === 0 && time === old.time) {
      throw new DbError('RESCHEDULE_UNCHANGED');
    }
    // A note already there stays, the reason goes under it.
    const reason = optionalText(note);
    updateRow(db, appointments, id, {
      status: 'RESCHEDULED',
      note: [old.note, reason].filter(Boolean).join('\n'),
    });
    const { expectedCaseSize } = when;
    return insertScheduled(db, { ...old, date: when.date, time, expectedCaseSize }, id, row);
  });
}

/**
 * Sets, changes or clears (null) the case size dự kiến of a booked appointment in place, as the
 * Forecast fills it in (golden D mục 4 điểm 9; F17, F20): stamped anew only when the number
 * changes. The same number opens no transaction, an empty one still writing the whole file.
 */
export function setExpectedCaseSize(
  db: Database,
  id: string,
  amount: Money | null,
): AppointmentRecord {
  const row = liveAppointment(db, id);
  if (!canAppointment(row.status, 'caseSize')) throw new DbError('APPOINTMENT_NOT_SCHEDULED');
  const expectedCaseSize = caseSize(db, amount);
  if (expectedCaseSize === row.expectedCaseSize) return toAppointment(db, row);
  return db.transaction(() =>
    toAppointment(db, { ...row, ...writeAppointment(db, row, { expectedCaseSize }) }),
  );
}

/**
 * A deleted appointment takes its transition with it, under the D7 rule, stamped with the instant
 * of the deletion: restoring it gives back what the deletion withdrew, and nothing else.
 * Any status, wider than `canAppointment(status, 'delete')`: the app never deletes a rescheduled
 * one (#171), but a file may hold one deleted, and the tests delete and restore every appointment
 * of the seed.
 */
export function softDeleteAppointment(db: Database, id: string): void {
  db.transaction(() => {
    liveAppointment(db, id);
    const deleted = stampDeleted(db);
    withdrawAppointmentTransition(db, id, deleted.deletedAt);
    updateRow(db, appointments, id, deleted);
  });
}

/**
 * Restoring an appointment gives back what its deletion withdrew (spec Phase 6 TR-3). A deleted
 * meeting may lie ahead in an imported file (spec §6 rule 10), so its day is checked again (DR-25).
 */
export function restoreAppointment(db: Database, id: string): void {
  db.transaction(() => {
    const row = requireRow(db, appointments, id, 'APPOINTMENT_NOT_FOUND');
    if (!row.deletedAt) return;
    const move = checkRestoreAppointment(db, row);
    updateRow(db, appointments, id, { deletedAt: null });
    if (move?.to) reinstateTransition(db, move.withdrawn, move.to, fromIsoDate(row.date));
  });
}

/**
 * Why the appointment cannot be restored, thrown as `restoreAppointment` throws it (spec Phase 6
 * TR-2, TR-3, TR-5): the stage change of a met one is checked as it would be recorded (D10), after
 * whatever was recorded since the deletion, even on the meeting day (E20). Returns the stage move.
 */
export function checkRestoreAppointment(db: Database, row: AppointmentRow) {
  const { stage } = liveCustomer(db, row.customerId);
  // The people were free to leave while the appointment was deleted.
  requirePeople(db, row.rmId, coordinatorsOf(db, row.id));
  if (row.outcomeReviewerId !== null) requireReviewer(db, row.outcomeReviewerId);
  requireOutcomeDay(db, row.status, row.date);
  const move = restoreStageMove(db, row, stage);
  const date = fromIsoDate(row.date);
  if (move?.to) {
    checkTransition(db, row.customerId, move.to, date, move.withdrawn.seq);
  } else if (row.status === 'MET' && row.stageAfter !== null) {
    // Back without a transition only in a stage of its day, as the import checks (spec §6 rule 4).
    // Already in the stage it moved to (E7), the customer reached it on its day at the latest: a
    // change on a later day blocks it like E6, even back to a stage it had that day (DR6-104).
    const transitions = listStageTransitions(db, row.customerId);
    const latest = transitions.at(-1)!;
    if (move && compareDates(latest.date, date) > 0) {
      throw new DbError('TRANSITION_BEFORE_LATEST', { date: formatDate(latest.date) });
    }
    if (!stagesOfDay(transitions, date).includes(row.stageAfter)) {
      throw new DbError('STAGE_NOT_ON_DAY', { date: formatDate(date) });
    }
  }
  return move;
}

/**
 * What restoring the deleted appointment does to its customer, now in `stage` (spec Phase 6 TR-3):
 * null when its deletion withdrew no transition — not met, or met keeping the stage, which comes
 * back as it was whatever the stage did since (E18, E19). Otherwise that transition, and the stage
 * to record again, null when the customer is in it already (E7).
 */
export function restoreStageMove(db: Database, row: AppointmentRow, stage: CustomerStage) {
  const withdrawn = row.deletedAt && transitionWithdrawnAt(db, row, row.deletedAt);
  return withdrawn ? { withdrawn, to: outcomeStage(row, stage) } : null;
}

/** The stage the outcome moves its customer to from `stage`, or null when it moves nothing. */
function outcomeStage(row: AppointmentRow, stage: CustomerStage | null): CustomerStage | null {
  return row.status === 'MET' && row.stageAfter !== null && row.stageAfter !== stage
    ? row.stageAfter
    : null;
}

// ---- helpers --------------------------------------------------------------

/**
 * The outcome columns of an appointment, checked (spec §4, D9); the note and the case size stay
 * when not given.
 */
function outcomeFields(db: Database, outcome: MeetingOutcome, row: AppointmentRow) {
  if (!isOutcomeStatus(outcome.status)) throw new DbError('INVALID_STATUS');
  const stageAfter = outcome.stageAfter == null ? null : requireStage(outcome.stageAfter);
  const nextStep = optionalText(outcome.nextStep);
  if (outcome.status === 'MET' && (stageAfter === null || nextStep === null)) {
    throw new DbError('OUTCOME_REQUIRED');
  }
  if (outcome.status !== 'MET' && stageAfter !== null) {
    throw new DbError('STAGE_AFTER_NOT_ALLOWED');
  }
  const reviewerId = outcome.outcomeReviewerId ?? null;
  if (reviewerId !== null) {
    if (outcome.status !== 'MET') throw new DbError('REVIEWER_NOT_ALLOWED');
    requireReviewer(db, reviewerId);
  }
  const size = outcome.expectedCaseSize;
  return {
    status: outcome.status,
    stageAfter,
    nextStep,
    expectedCaseSize: size === undefined ? row.expectedCaseSize : caseSize(db, size),
    note: outcome.note === undefined ? row.note : (optionalText(outcome.note) ?? ''),
    outcomeReviewerId: reviewerId,
  };
}

type CaseSize = Pick<AppointmentRow, 'expectedCaseSize' | 'expectedCaseSizeAt'>;

const NO_CASE_SIZE: CaseSize = { expectedCaseSize: null, expectedCaseSizeAt: null };

/** A case size dự kiến as given, checked as a fee: none for null, never 0 (F19). */
function caseSize(db: Database, size: Money | null): Money | null {
  return size === null ? null : requireAmount(size, getCurrency(db));
}

/**
 * The case size `size` (checked) with when it was entered: `was`'s, number and stamp, when left out
 * or the same, else stamped `at` (golden D mục 4 điểm 2: only a change of the number is an entry).
 */
function stampedSize(was: CaseSize, size: Money | null | undefined, at: string): CaseSize {
  if (size === undefined || size === was.expectedCaseSize) {
    return { expectedCaseSize: was.expectedCaseSize, expectedCaseSizeAt: was.expectedCaseSizeAt };
  }
  return { expectedCaseSize: size, expectedCaseSizeAt: size === null ? null : at };
}

/**
 * Writes `changes` to the appointment as `updateRow` does, the case size stamped by `stampedSize`
 * with the same instant: one reading of the clock, as before the stamp, so that the simulated data
 * keeps its instants and ids.
 */
function writeAppointment(
  db: Database,
  row: AppointmentRow,
  changes: Partial<AppointmentRow>,
): Partial<AppointmentRow> {
  const at = db.now().toISOString();
  const written = { updatedAt: at, ...changes, ...stampedSize(row, changes.expectedCaseSize, at) };
  db.orm.update(appointments).set(written).where(eq(appointments.id, row.id)).run();
  return written;
}

/** Day, time and trigger of an appointment after the changes, checked; the rest stays. */
function detailFields(row: AppointmentRow, changes: AppointmentDetails) {
  return {
    date: changes.date === undefined ? row.date : storedDate(changes.date),
    time: changes.time === undefined ? row.time : requireTime(changes.time),
    triggerType:
      changes.triggerType === undefined ? row.triggerType : requireTrigger(changes.triggerType),
    triggerNote:
      changes.triggerNote === undefined ? row.triggerNote : optionalText(changes.triggerNote),
  };
}

function keepsTransition(
  row: AppointmentRow,
  outcome: { readonly status: string; readonly stageAfter: string | null },
): boolean {
  return row.status === 'MET' && outcome.status === 'MET' && row.stageAfter === outcome.stageAfter;
}

function replaceCoordinators(
  db: Database,
  row: AppointmentRow,
  ids: readonly string[] | undefined,
): void {
  if (ids === undefined) return;
  const coordinatorIds = [...new Set(ids)];
  requirePeople(db, row.rmId, coordinatorIds);
  db.orm
    .delete(appointmentCoordinators)
    .where(eq(appointmentCoordinators.appointmentId, row.id))
    .run();
  insertCoordinators(db, row.id, coordinatorIds);
}

/**
 * A met outcome keeps the stage the customer was in at the end of the meeting day — before the
 * customer's creation, the stage it was created in (DR-43) — and moves any other way through a
 * transition on that day (spec §4, T-232), which D10 refuses before a later one.
 */
function applyOutcome(db: Database, row: AppointmentRow): void {
  const date = fromIsoDate(row.date);
  const ended = stagesOfDay(listStageTransitions(db, row.customerId), date).at(-1) ?? null;
  const to = outcomeStage(row, ended);
  if (to !== null) appendTransition(db, row.customerId, to, date, row.id);
}

/** Books `input`; rescheduled, from `was`, whose case size it keeps when it leaves its own out. */
function insertScheduled(
  db: Database,
  input: NewAppointment,
  rescheduledFromId: string | null,
  was: CaseSize = NO_CASE_SIZE,
): AppointmentRecord {
  liveCustomer(db, input.customerId);
  const rmId = input.rmId;
  const coordinatorIds = [...new Set(input.coordinatorIds ?? [])];
  requirePeople(db, rmId, coordinatorIds);
  const size = input.expectedCaseSize;
  const checked = size === undefined ? undefined : caseSize(db, size);
  const at = db.now().toISOString();
  const row: AppointmentRow = {
    id: ulid(db.now(), db.random),
    customerId: input.customerId,
    rmId,
    date: storedDate(input.date),
    time: requireTime(input.time ?? null),
    status: 'SCHEDULED',
    triggerType: requireTrigger(input.triggerType),
    triggerNote: optionalText(input.triggerNote),
    stageAfter: null,
    nextStep: null,
    ...stampedSize(was, checked, at),
    note: '',
    rescheduledFromId,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    outcomeReviewerId: null,
  };
  db.orm.insert(appointments).values(row).run();
  insertCoordinators(db, row.id, coordinatorIds);
  // Same order as `coordinatorsOf`: SQLite compares text byte by byte, as does the default sort.
  return toAppointment(db, row, coordinatorIds.sort());
}

function insertCoordinators(db: Database, appointmentId: string, ids: readonly string[]): void {
  for (const personId of ids) {
    db.orm.insert(appointmentCoordinators).values({ appointmentId, personId }).run();
  }
}

/**
 * A live RM and live coordinators of a supporting role (`REVIEWER_ROLES`), never an RM, the
 * appointment's own included (ADR-0007) — checked again on restore (spec §4).
 */
function requirePeople(db: Database, rmId: string, coordinatorIds: readonly string[]): void {
  requireRm(db, rmId);
  for (const personId of coordinatorIds) {
    const { name, role } = requirePerson(db, personId, 'coordinator');
    if (!REVIEWER_ROLES.includes(role)) throw new DbError('INVALID_COORDINATOR', { name, role });
  }
}

/**
 * A live person of any role, the appointment's coordinator or reviewer (`as`); the error names a
 * deleted one, with their id (spec Phase 6 TR-1).
 */
function requirePerson(
  db: Database,
  personId: string,
  as: 'coordinator' | 'reviewer',
): { readonly name: string; readonly role: PersonRole } {
  const person = db.orm
    .select({ name: people.name, role: people.role, deletedAt: people.deletedAt })
    .from(people)
    .where(eq(people.id, personId))
    .get();
  if (!person) throw new DbError('PERSON_NOT_FOUND');
  if (person.deletedAt) {
    throw new DbError('PERSON_NOT_FOUND', { name: person.name, as, id: personId });
  }
  return person;
}

/** A live IS, TL, BDM or BD, as the outcome reviewer (D9). */
function requireReviewer(db: Database, personId: string): void {
  const { name, role } = requirePerson(db, personId, 'reviewer');
  if (!REVIEWER_ROLES.includes(role)) throw new DbError('INVALID_REVIEWER', { name, role });
}

function requireTime(time: string | null): string | null {
  if (time !== null && !isTime(time)) throw new DbError('INVALID_TIME');
  return time;
}

function requireTrigger(trigger: AppointmentTrigger): AppointmentTrigger {
  if (!(APPOINTMENT_TRIGGERS as readonly string[]).includes(trigger)) {
    throw new DbError('INVALID_TRIGGER');
  }
  return trigger;
}

/** A meeting is held or missed by today at the latest; a cancellation may come ahead of it. */
function requireOutcomeDay(db: Database, status: string, isoDate: string): void {
  const held = status === 'MET' || status === 'NO_SHOW';
  const date = fromIsoDate(isoDate);
  if (held && compareDates(date, today(db)) > 0) {
    throw new DbError('OUTCOME_IN_FUTURE', { date: formatDate(date) });
  }
}

function liveAppointment(db: Database, id: string): AppointmentRow {
  const row = liveRow(db, appointments, id, 'APPOINTMENT_NOT_FOUND');
  liveCustomer(db, row.customerId);
  return row;
}

function coordinatorsOf(db: Database, appointmentId: string): string[] {
  return db.orm
    .select({ personId: appointmentCoordinators.personId })
    .from(appointmentCoordinators)
    .where(eq(appointmentCoordinators.appointmentId, appointmentId))
    .orderBy(asc(appointmentCoordinators.personId))
    .all()
    .map((c) => c.personId);
}

/** `coordinatorsOf` for every appointment (those `filter` takes, when given), in a single query. */
function coordinatorsByAppointment(
  db: Database,
  filter?: AppointmentFilter,
): Map<string, string[]> {
  const rows = selectRows(
    db,
    filter
      ? `SELECT ac.appointment_id, ac.person_id FROM appointment_coordinators ac
         JOIN appointments a ON a.id = ac.appointment_id
         WHERE ${filter.where} ORDER BY ac.person_id`
      : 'SELECT appointment_id, person_id FROM appointment_coordinators ORDER BY person_id',
    filter?.params,
  ) as [string, string][];
  const byAppointment = new Map<string, string[]>();
  for (const [appointmentId, personId] of rows) {
    const ids = byAppointment.get(appointmentId);
    if (ids) ids.push(personId);
    else byAppointment.set(appointmentId, [personId]);
  }
  return byAppointment;
}

function toAppointment(
  db: Database,
  row: AppointmentRow,
  coordinatorIds: readonly string[] = coordinatorsOf(db, row.id),
): AppointmentRecord {
  return {
    id: row.id,
    customerId: row.customerId,
    rmId: row.rmId,
    coordinatorIds,
    date: fromIsoDate(row.date),
    time: row.time,
    status: row.status,
    triggerType: row.triggerType,
    triggerNote: row.triggerNote,
    stageAfter: row.stageAfter,
    expectedCaseSize: row.expectedCaseSize,
    expectedCaseSizeAt: row.expectedCaseSizeAt,
    nextStep: row.nextStep,
    note: row.note,
    rescheduledFromId: row.rescheduledFromId,
    outcomeReviewerId: row.outcomeReviewerId,
    createdAt: row.createdAt,
  };
}
