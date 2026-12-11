import { DbError, ownsRecords, type AppointmentRecord, type PersonUsage } from '@p2c/db';
import {
  addDays,
  canShift,
  customPeriod,
  forecast,
  forecastWeek,
  formatIsoMonth,
  formatPeriodValue,
  isInPeriod,
  isPipelineStage,
  isRm,
  maxFee,
  periodOf,
  policyMetrics,
  shift,
  type CalendarDate,
  type Customer,
  type ForecastAppointment,
  type ForecastData,
  type Money,
  type Period,
  type Person,
  type Policy,
  type Team,
  type TeamTarget,
} from '@p2c/domain';
import { t } from '../../i18n';
import { dataCurrency } from '../../i18n/language';
import { apartDepth } from '../../shell/name-mask';
import { caseSizeText, readCaseSize, type CaseSizeRead } from '../appointments/outcome-form';
import { amountRead, formatAmountCompact } from '../money-view';

export interface TeamEntry {
  readonly team: Team;
  /** The team's TL (one per team, spec §6 rule 9). */
  readonly lead: Person | undefined;
  /** Only the RM, in the order given (the repository sorts by name). */
  readonly reps: readonly Person[];
  readonly tl: number;
  readonly rm: number;
}

export interface TeamView {
  readonly teams: readonly TeamEntry[];
  /** People without a team: the IS / BD / BDM shared by every team (D8). */
  readonly shared: readonly Person[];
}

/** Teams with their members, and the shared support staff (mockup team.html). */
export function groupByTeam(teams: readonly Team[], people: readonly Person[]): TeamView {
  return {
    teams: teams.map((team) => {
      const members = people.filter((person) => person.teamId === team.id);
      const leads = members.filter((p) => p.role === 'TL');
      const reps = members.filter(isRm);
      return { team, lead: leads[0], reps, tl: leads.length, rm: reps.length };
    }),
    shared: people.filter((person) => person.teamId === null),
  };
}

/** The live records the member columns are counted from. */
export interface StaffRecords {
  readonly customers: ReadonlyArray<Pick<Customer, 'rmId' | 'stage'>>;
  readonly appointments: ReadonlyArray<Pick<AppointmentRecord, 'rmId' | 'date'>>;
  readonly policies: ReadonlyArray<Pick<Policy, 'rmId' | 'issuedDate'>>;
}

/** Member columns of an RM (mockup team.html); the table lists only RM (B1, 01/10/2026). */
export interface StaffMetrics {
  /** Customers in charge still in N4–N1. */
  readonly openCustomers: number;
  /**
   * Appointments as RM dated in the 30 days up to today (Owner, 28/09/2026); an RM never
   * coordinates one (ADR-0007).
   */
  readonly appointments30: number;
  /** Policies issued in the current calendar year (Owner, 28/09/2026). */
  readonly issuedThisYear: number;
}

/** The 30 days ending today, today included. */
function last30Days(today: CalendarDate): Period {
  return customPeriod(addDays(today, -29), today);
}

type Counts = { -readonly [K in keyof StaffMetrics]: StaffMetrics[K] };

/**
 * The member columns of each RM among `people`; other roles have none (G2 G). Each list is read
 * once, each record counted to its RM (T-502): filtering every list again for each RM grew with
 * RM × records, ≈ 0.3 s on Windows and ≈ 2 s on a Mac at 10× the load data.
 */
export function staffMetrics(
  people: readonly Person[],
  records: StaffRecords,
  today: CalendarDate,
): Map<string, StaffMetrics> {
  const recent = last30Days(today);
  const year = periodOf('year', today);
  const counts = new Map<string, Counts>(
    people
      .filter(isRm)
      .map((person) => [person.id, { openCustomers: 0, appointments30: 0, issuedThisYear: 0 }]),
  );
  for (const customer of records.customers) {
    const rm = counts.get(customer.rmId);
    if (rm && isPipelineStage(customer.stage)) rm.openCustomers++;
  }
  for (const appointment of records.appointments) {
    const rm = counts.get(appointment.rmId);
    if (rm && isInPeriod(appointment.date, recent)) rm.appointments30++;
  }
  for (const policy of records.policies) {
    const rm = counts.get(policy.rmId);
    if (rm && policy.issuedDate && isInPeriod(policy.issuedDate, year)) rm.issuedThisYear++;
  }
  return counts;
}

/** The numbers under the top of a team (C3, mockup search-rm-team.html `.brief`). */
export interface TeamBrief {
  /** Doanh số: FYP issued less FYP cancelled. */
  readonly revenue: Money;
  /** Số HĐ: Tổng số HĐ, policies issued less policies cancelled. */
  readonly net: number;
  /** Forecast tuần: dự kiến of the team for `week`, this week (D6). */
  readonly forecast: Money;
  readonly week: Period;
}

/** What the top of a team reads: the live records of the Forecast, and the policies. */
export interface TeamBriefData extends ForecastData<ForecastAppointment> {
  readonly policies: readonly Policy[];
}

/**
 * Doanh số and Số HĐ of the team for the month running, up to today, and its Forecast tuần: Team &
 * nhân sự has no period to pick (mockup `#team`, "Ba số"). Neither counts RF, so the screen reads
 * no stage transition for them.
 */
export function teamBrief(data: TeamBriefData, teamId: string, today: CalendarDate): TeamBrief {
  const scope = { kind: 'team', teamId } as const;
  const month = customPeriod(periodOf('month', today).start, today);
  const { revenue, netCount } = policyMetrics(data, month, scope);
  const week = forecastWeek(today);
  return { revenue, net: netCount, forecast: forecast(data, today)(week, scope).expected, week };
}

/** At most this many customers of the trash are named in mockup 9b; the others are counted. */
const NAMED_IN_TRASH = 3;

/**
 * How a person gets out of what keeps them (mockup 9b): one sentence for their role — the RM's
 * whenever they own records, as the mockup shows for an RM who also coordinates (review of PR 636) —
 * then, when some of it belongs to customers in the trash, which ones (T-250): a purge of the trash
 * deletes it for good, while restoring them hands over or edits only part of it (DR6-115).
 */
export function inUseHelp(usage: PersonUsage, shown = (name: string) => name): string[] {
  const owns = ownsRecords(usage);
  const reviews = usage.reviewing > 0;
  const coordinates = usage.coordinating > 0;
  const role = owns
    ? t('person.inUseHelp')
    : reviews && coordinates
      ? t('person.inUseSupportHelp')
      : reviews
        ? t('person.inUseReviewerHelp')
        : coordinates
          ? t('person.inUseCoordinatorHelp')
          : null;
  // A name two customers of the trash share comes with each one's code (review of PR 669), as
  // `shown`: two names alike once masked too (VA6b), or but for case and marks (DR6-184).
  const coded = apartDepth(usage.inTrash, ({ name }) => shown(name), [({ code }) => code]);
  const named = usage.inTrash
    .slice(0, NAMED_IN_TRASH)
    .map((customer) =>
      coded(customer) === 0
        ? shown(customer.name)
        : t('customer.withCode', { name: shown(customer.name), code: customer.code }),
    )
    .join(t('sep.list'));
  const others = usage.inTrash.length - NAMED_IN_TRASH;
  const customer =
    others > 0 ? t('person.inUseTrashMore', { customer: named, count: others }) : named;
  const sentence = t(owns ? 'person.inUseTrash' : 'person.inUseSupportTrash', { customer });
  // A masked name ends the list with its own full stop: the sentence's goes.
  const trash =
    usage.inTrash.length === 0
      ? null
      : customer.endsWith('.')
        ? sentence.replace(`${customer}.`, () => customer)
        : sentence;
  return [role, trash].filter((line) => line !== null);
}

/**
 * Whether the delete dialogs of a team or person leave Xóa on after a refusal: only the write lock
 * of a data replace (spec Phase 6 S2-2) says to try again; the data refusing it stays as it is.
 */
export function retriesDelete(failure: unknown): boolean {
  return failure instanceof DbError && failure.code === 'DATA_REPLACING';
}

/**
 * The "KPI tháng" field of Tạo / Sửa team (mockup forecast.html `#dialogs`; golden D mục 4 điểm 6,
 * 7): the KPI of the month of today, each month keeping its own.
 */
export interface TargetField {
  /** The month of today as stored, `yyyy-mm`. */
  readonly month: string;
  /** That month as the label writes it, `mm/yyyy`. */
  readonly monthLabel: string;
  readonly current: Money | null;
  /** The KPI of the month just before, when it has one. */
  readonly previous: { readonly monthLabel: string; readonly amount: Money } | null;
  /** Whether the field opens with `previous`, a suggestion: this month has no KPI yet. */
  readonly suggested: boolean;
  /** What the field opens with. */
  readonly text: string;
}

/** The KPI field of the team `teamId`, none for a team being made, as of `today`. */
export function targetField(
  targets: readonly TeamTarget[],
  teamId: string | undefined,
  today: CalendarDate,
): TargetField {
  const month = periodOf('month', today);
  const before = canShift(month, -1) ? shift(month, -1) : null;
  const of = (period: Period) =>
    targets.find((k) => k.teamId === teamId && k.month === formatIsoMonth(period.start))?.amount ??
    null;
  const current = of(month);
  const earlier = before && of(before);
  return {
    month: formatIsoMonth(month.start),
    monthLabel: formatPeriodValue(month),
    current,
    previous:
      before && earlier !== null
        ? { monthLabel: formatPeriodValue(before), amount: earlier }
        : null,
    suggested: current === null && earlier !== null,
    text: caseSizeText(current ?? earlier),
  };
}

/**
 * What saving the field does to the KPI of its month: nothing while it reads the KPI the month has,
 * else the amount to set, a suggestion left as it opened too, or null to clear it once emptied
 * (điểm 6). Read as a fee: above 0 or empty; the command checks the cap (`targetCap`).
 */
export function targetChange(
  field: Pick<TargetField, 'current'>,
  text: string,
):
  | { readonly ok: true; readonly sent: false }
  | { readonly ok: true; readonly sent: true; readonly amount: Money | null }
  | Extract<CaseSizeRead, { ok: false }> {
  const read = readCaseSize(text);
  if (read && !read.ok) return read;
  const amount = read?.amount ?? null;
  return amount === field.current ? { ok: true, sent: false } : { ok: true, sent: true, amount };
}

/** What the field reads as, under it (mockup `.read`); nothing for a text it refuses. */
export function targetRead(field: TargetField, text: string): string | undefined {
  const read = readCaseSize(text);
  if (read === null) return t('team.targetEmpty', { month: field.monthLabel });
  if (!read.ok) return undefined;
  const { previous } = field;
  const shown = { read: amountRead(read.amount), month: previous?.monthLabel ?? '' };
  if (!previous) return shown.read;
  return field.suggested && text === field.text
    ? t('team.targetSuggested', shown)
    : t('team.targetRead', { ...shown, amount: formatAmountCompact(previous.amount) });
}

/** The cap of a KPI tháng in the currency of the data: ten times that of a fee, as the command's. */
export const targetCap = (): Money => 10 * maxFee(dataCurrency());

/**
 * The sentence of a KPI past the cap (`TARGET_TOO_LARGE`), which names the cap in the currency of
 * the data, compact, as the sentence of the fee cap does (T-536): `1,000 tỷ` đồng, `$1,000 Bil`.
 */
export function targetCapMessage(): string {
  const key = dataCurrency() === 'VND' ? 'error.TARGET_TOO_LARGE' : 'error.TARGET_TOO_LARGE.cents';
  return t(key, { max: formatAmountCompact(targetCap()) });
}
