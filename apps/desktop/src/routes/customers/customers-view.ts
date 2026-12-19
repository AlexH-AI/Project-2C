import type { AppointmentRecord, BirthDate, CustomerRecord } from '@p2c/db';
import {
  byName,
  CLOSED_STAGES,
  PIPELINE_STAGES,
  assertValidTransition,
  compareDates,
  formatDate,
  formatIsoDate,
  formatPeriodIn,
  isPipelineStage,
  normalizeText,
  parseQuickDate,
  periodOf,
  scopeMatcher,
  type CalendarDate,
  type ClosedStage,
  type CustomerStage,
  type Language,
  type QuickDateError,
  type Person,
  type PipelineStage,
  type Policy,
  type Scope,
  type StageTransition,
} from '@p2c/domain';
import { t } from '../../i18n';
import { namesApart } from '../../shell/name-mask';
import { dayText, withTime } from '../appointments/appointment-form';
import { statusLabel } from '../appointments/appointments-view';
import { formatAmount } from '../money-view';

export interface CustomerCard {
  readonly customer: CustomerRecord;
  readonly rm: Person | undefined;
  /** Day of the latest stage change: the day the customer entered its current stage. */
  readonly since: CalendarDate;
  /** Policies submitted, issued or not, never a cancelled one ("Đã có HĐ"; golden mục 4.4 point 10). */
  readonly policies: number;
}

export interface CustomerBoard {
  /** Kanban columns N4 → N1, the latest change first. */
  readonly open: Readonly<Record<PipelineStage, readonly CustomerCard[]>>;
  /** Tạm hoãn / Mất cơ hội, the latest change first. */
  readonly closed: Readonly<Record<ClosedStage, readonly CustomerCard[]>>;
  readonly openCount: number;
  readonly closedCount: number;
  /** Open customers per RM id, for the RM strip; an RM with none is not listed. */
  readonly openByRm: ReadonlyMap<string, number>;
}

export interface CustomerData {
  readonly customers: readonly CustomerRecord[];
  readonly people: readonly Person[];
  /** In recording order, as the repository returns them. */
  readonly transitions: readonly StageTransition[];
  readonly policies: readonly Policy[];
}

/**
 * The day each customer entered its current stage: its latest transition's, of `transitions` in
 * recording order. The kanban card, the profile and the 5d dialog all show this one.
 */
export function stageSince(
  transitions: readonly StageTransition[],
): ReadonlyMap<string, CalendarDate> {
  const since = new Map<string, CalendarDate>();
  for (const transition of transitions) since.set(transition.customerId, transition.date);
  return since;
}

/**
 * The day the profile ("từ …") and the 5d dialog ("hiện tại N2 từ …") say the customer entered its
 * stage: `stageSince` of its own transitions, in recording order. Every customer has its first
 * transition (spec §3.4).
 */
export const profileSince = (
  customerId: string,
  transitions: readonly StageTransition[],
): CalendarDate => stageSince(transitions).get(customerId)!;

/**
 * Mockup 5d "· hạ nhóm": a move between open stages lifts the customer toward N1 or lowers it
 * toward N4; null for no move, or when either stage is closed (a close, a reopening).
 */
export function stageDirection(from: CustomerStage, to: CustomerStage): 'up' | 'down' | null {
  if (from === to || !isPipelineStage(from) || !isPipelineStage(to)) return null;
  return PIPELINE_STAGES.indexOf(to) > PIPELINE_STAGES.indexOf(from) ? 'up' : 'down';
}

/**
 * Whether a policy counts among the customer's policies: submitted or issued, not cancelled (golden
 * chi-so.md mục 4.4 point 10). The one rule of every count of them (mockup huy-hd.html #count).
 */
export function isLivePolicy(policy: Policy): boolean {
  return policy.cancelledDate === null;
}

/**
 * The issue day, then its FYP, for two policies alike in the rest: their buttons Hủy HĐ and Sửa
 * (DR6-184, CLR6-E3; NEON-1790-4).
 */
export const POLICY_TELLS = [
  (p: Policy) => (p.issuedDate ? t('policies.issuedOn', { date: formatDate(p.issuedDate) }) : ''),
  (p: Policy) => (p.issuedFyp === null ? '' : formatAmount(p.issuedFyp)),
];

/** What tells apart "Hẹn tiếp" of two alike: status, trigger kind, never typed text (DR6-184). */
export function nextApart(appointments: readonly AppointmentRecord[], today: CalendarDate) {
  return namesApart(appointments, (a) => withTime(dayText(a.date, today), a.time), [
    (a) => statusLabel(a, today).text,
    (a) => t(`trigger.${a.triggerType}`),
  ]);
}

/** The customers in scope, by stage (mockup customers.html). */
export function customerBoard(data: CustomerData, scope: Scope): CustomerBoard {
  const since = stageSince(data.transitions);
  const policies = new Map<string, number>();
  for (const policy of data.policies) {
    if (!isLivePolicy(policy)) continue;
    policies.set(policy.customerId, (policies.get(policy.customerId) ?? 0) + 1);
  }

  const matches = scopeMatcher(data.people, scope);
  const people = new Map(data.people.map((person) => [person.id, person]));

  const cards = data.customers
    .filter((customer) => matches(customer.rmId))
    .map((customer) => ({
      customer,
      rm: people.get(customer.rmId),
      // Every customer has a first transition, written with it (spec §3.4).
      since: since.get(customer.id)!,
      policies: policies.get(customer.id) ?? 0,
    }))
    .sort((a, b) => compareDates(b.since, a.since) || byName(a.customer.name, b.customer.name));
  const closed = byStage(CLOSED_STAGES, cards);
  const closedCount = CLOSED_STAGES.reduce((sum, s) => sum + closed[s].length, 0);
  const open = byStage(PIPELINE_STAGES, cards);
  const openByRm = new Map<string, number>();
  for (const { customer } of PIPELINE_STAGES.flatMap((s) => open[s])) {
    openByRm.set(customer.rmId, (openByRm.get(customer.rmId) ?? 0) + 1);
  }
  return { open, closed, openCount: cards.length - closedCount, closedCount, openByRm };
}

const COLUMN_LIMIT = 6;

/**
 * The cards a kanban column (or a closed list, of `limit` names) shows, and how many more its
 * "+ n KH" link counts. While searching (`found`: the ids matched), every match goes to the top,
 * one past `limit` too, and the cards shown before follow in their order, dimmed by the screen;
 * `found` then counts the matches of the column (mockup search-rm-team.html `#customers`).
 */
export function kanbanColumn(
  cards: readonly CustomerCard[],
  found?: ReadonlySet<string>,
  limit = COLUMN_LIMIT,
): { readonly shown: readonly CustomerCard[]; readonly more: number; readonly found?: number } {
  const first = cards.slice(0, limit);
  if (!found) return { shown: first, more: cards.length - first.length };
  const lit = cards.filter((card) => found.has(card.customer.id));
  const shown = [...lit, ...first.filter((card) => !found.has(card.customer.id))];
  return { shown, more: cards.length - shown.length, found: lit.length };
}

function byStage<S extends CustomerRecord['stage']>(
  stages: readonly S[],
  cards: readonly CustomerCard[],
): Record<S, CustomerCard[]> {
  const columns = {} as Record<S, CustomerCard[]>;
  for (const stage of stages) columns[stage] = cards.filter((c) => c.customer.stage === stage);
  return columns;
}

export type RecordDateResult =
  | { readonly ok: true; readonly date: CalendarDate }
  | { readonly ok: false; readonly error: QuickDateError | 'future' };

/**
 * Reads a quick date for something that already happened: today or earlier. A later day would
 * become the latest transition and block every stage change dated before it.
 */
export function parseRecordDate(text: string, today: CalendarDate): RecordDateResult {
  const parsed = parseQuickDate(text, today);
  if (!parsed.ok) return parsed;
  return compareDates(parsed.date, today) > 0
    ? { ok: false, error: 'future' }
    : { ok: true, date: parsed.date };
}

/** Empty text is no birth date, never an error (DR6-66). */
export type BirthDateResult =
  | { readonly ok: true; readonly birth: BirthDate | null }
  | { readonly ok: false; readonly error: Exclude<QuickDateError, 'empty'> | 'future' };

/**
 * Reads a birth date typed as a year (`1984`) or a full `dd/mm/yyyy`; empty means none (a N4
 * customer may be unknown). A year must be written in full: `12/3/84` or `12/3` is a format error.
 * The text is read as `normalizeText` keeps it, as `parseQuickDate` reads a day (DR6-110).
 */
export function parseBirthDate(text: string, today: CalendarDate): BirthDateResult {
  const clean = normalizeText(text);
  if (clean === '') return { ok: true, birth: null };
  const year = /^\d{4}$/.test(clean) ? Number(clean) : null;
  const parsed = parseQuickDate(year === null ? clean : `1/1/${year}`, today);
  // Never 'empty': neither `clean` nor the day built from a year is.
  if (!parsed.ok) return { ok: false, error: parsed.error === 'empty' ? 'format' : parsed.error };
  if (parsed.yearInferred) return { ok: false, error: 'format' };
  const birth = year === null ? parsed.date : { year };
  const tooLate = year === null ? compareDates(parsed.date, today) > 0 : year > today.year;
  return tooLate ? { ok: false, error: 'future' } : { ok: true, birth };
}

/** Stages a manual change may move the customer to (ADR-0007: closed reopens only to N3). */
export function allowedStages(current: CustomerStage): CustomerStage[] {
  return [...PIPELINE_STAGES, ...CLOSED_STAGES].filter((stage) => {
    try {
      assertValidTransition(current, stage);
      return true;
    } catch {
      return false;
    }
  });
}

/** "1984" when only the year is known, else "12/03/1984". */
export function birthLabel(birth: BirthDate): string {
  return 'month' in birth ? formatDate(birth) : String(birth.year);
}

/**
 * A full date of birth read back under its field, where there is room (golden so-va-tien-te.md
 * §7): "3 Apr 1984" in English, "03/04/1984" in Vietnamese. The field keeps dd/mm/yyyy.
 */
export const birthRead = (birth: CalendarDate, language: Language): string =>
  formatPeriodIn(periodOf('day', birth), language, 'wide');

/**
 * The date of birth at the head of a profile, a place with room (golden so-va-tien-te.md §7; Owner
 * G3, 19/12/2026): a full date as `birthRead` reads it, "3 Apr 1984" in English; a year alone as it
 * is.
 */
export const profileBirth = (birth: BirthDate, language: Language): string =>
  'month' in birth ? birthRead(birth, language) : String(birth.year);

/**
 * What the "Ngày sinh" column sorts by: "1984" or "1984-03-12", so the days of birth come in
 * order and a year alone goes ahead of the full dates in it.
 */
export function birthSortKey(birth: BirthDate): string {
  return 'month' in birth ? formatIsoDate(birth) : String(birth.year);
}

/** Full years on `today`; from a year alone, the age reached during `today`'s year. */
export function ageOn(birth: BirthDate, today: CalendarDate): number {
  const age = today.year - birth.year;
  if (!('month' in birth)) return age;
  const hadBirthday = compareDates({ ...birth, year: today.year }, today) <= 0;
  return hadBirthday ? age : age - 1;
}
