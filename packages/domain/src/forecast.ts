/**
 * Forecast (ADR-0007 appendix "Forecast"; golden D `docs/golden/forecast.md`, approved at G2 on
 * 13/11/2026). The expected part: the Doanh số expected from the appointments ahead, as the case
 * size dự kiến the user entered on each. Summed as entered, no weight by stage (D-d).
 *
 * A customer counts once ("A · Một KH một số"): its number is chosen over all its appointments in
 * the Forecast, every RM and every day from hôm nay, before any range or góc nhìn is applied. So
 * the RM add up to their team and the teams to the whole, whatever the range.
 *
 * Against the KPI tháng (`monthProgress`, D-b): đã đạt, the Doanh số of the month so far; về đích,
 * đã đạt plus what the rest of the month is expected to bring; and the nhịp each week left needs.
 */
import type { Appointment, Customer, Person, Policy, Scope, Team, TeamTarget } from './model';
import { addMoney, type Money } from './money';
import { formatPercentage } from './number';
import {
  addDays,
  calendarDate,
  compareDates,
  customPeriod,
  daysBetween,
  formatIsoMonth,
  isInPeriod,
  MAX_YEAR,
  minuteOfDay,
  periodOf,
  weekdayOf,
} from './period';
import type { CalendarDate, Period } from './period';
import { closeRatePercent, policyMetrics, scopeMatcher } from './stats';

/** The stages whose customers are in the Forecast (§6.1), as the screens list them. */
export const FORECAST_STAGES = ['N1', 'N2', 'N3'] as const;

export type ForecastStage = (typeof FORECAST_STAGES)[number];

/**
 * An appointment as the Forecast reads it, which the database gives (`AppointmentRecord`): with
 * its hour and when it was booked, for the last rungs of "Lịch mang số". `expectedCaseSizeAt` is
 * required here, null when and only when there is no case size; a case size without its stamp,
 * which neither the commands nor the import let in, reads as entered before any other.
 */
export interface ForecastAppointment extends Appointment {
  /** `HH:MM`, or null when no time was set. */
  readonly time: string | null;
  readonly expectedCaseSizeAt: string | null;
  /** When the appointment was booked: an ISO instant, as the database stamps one. */
  readonly createdAt: string;
}

/**
 * The live records, as the repository lists them: no deleted appointment, none of a deleted
 * customer. An appointment whose customer is not in `customers` is left out all the same.
 */
export interface ForecastData<A extends ForecastAppointment> {
  readonly appointments: readonly A[];
  readonly customers: readonly Pick<Customer, 'id' | 'stage'>[];
  readonly people: readonly Person[];
}

/**
 * What a lịch trong Forecast is to the number of its customer: the lịch mang số, a lịch thiếu case
 * size, or a lịch khác of a customer already counted (it has a case size, another one carries).
 */
export type ForecastRole = 'carrying' | 'missing' | 'other';

export interface ForecastEntry<A extends ForecastAppointment> {
  readonly appointment: A;
  /** The stage of its customer now. */
  readonly stage: ForecastStage;
  readonly role: ForecastRole;
  /**
   * The lịch mang số of its customer ("tính theo số ở lịch …"), on any day and for any RM: the
   * appointment itself when it carries, null when no appointment of the customer has a case size.
   */
  readonly carrier: A | null;
}

export interface ForecastDay {
  readonly date: CalendarDate;
  readonly expected: Money;
}

/** The Forecast of one range and one góc nhìn. */
export interface ForecastFigures<A extends ForecastAppointment> {
  /** Dự kiến: Σ the numbers of the customers whose lịch mang số is in the range and the scope. */
  readonly expected: Money;
  /** Dự kiến by the stage each customer is in now. */
  readonly byStage: Readonly<Record<ForecastStage, Money>>;
  /** The three lists, each in the order the appointments were given. */
  readonly carrying: readonly ForecastEntry<A>[];
  readonly missing: readonly ForecastEntry<A>[];
  readonly other: readonly ForecastEntry<A>[];
  /** Dự kiến of each day of the range, Monday → Saturday, earliest first; they add up to it. */
  readonly days: readonly ForecastDay[];
}

const SUNDAY = 7;

/** The days of a range the Forecast counts: Monday → Saturday, earliest first (D-c). */
function countedDays(range: Period): CalendarDate[] {
  const days: CalendarDate[] = [];
  for (let day = 0; day <= daysBetween(range.start, range.end); day++) {
    const date = addDays(range.start, day);
    if (weekdayOf(date) !== SUNDAY) days.push(date);
  }
  return days;
}

const isForecastStage = (stage: Customer['stage'] | undefined): stage is ForecastStage =>
  (FORECAST_STAGES as readonly unknown[]).includes(stage);

/** Stamps are `toISOString()` texts, one instant one text: their order is that of the instants. */
const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** An appointment with no hour comes before any with one. */
const minuteOf = (time: string | null): number => (time === null ? -1 : minuteOfDay(time));

/**
 * Which of two appointments with a case size carries the number of their customer (D-a; golden D
 * "Lịch mang số"): above 0 when `a` does. The number entered or changed last; entered together,
 * the later day; then the later hour; then the appointment booked later.
 */
function compareCarrying(a: ForecastAppointment, b: ForecastAppointment): number {
  return (
    compareText(a.expectedCaseSizeAt ?? '', b.expectedCaseSizeAt ?? '') ||
    compareDates(a.date, b.date) ||
    minuteOf(a.time) - minuteOf(b.time) ||
    compareText(a.createdAt, b.createdAt)
  );
}

/**
 * The Forecast as of `today`, for any range and góc nhìn. A lịch trong Forecast is booked ("Đã lên
 * lịch"), on `today` or later whatever its hour, not on a Sunday (D-c), of a customer now in N3,
 * N2 or N1. Each counts in the range holding its own day and for the RM on it, that RM's team
 * being the current one; the number of a customer lies on the day of its lịch mang số, for the RM
 * on that appointment.
 */
export function forecast<A extends ForecastAppointment>(
  data: ForecastData<A>,
  today: CalendarDate,
): (range: Period, scope: Scope) => ForecastFigures<A> {
  const stages = new Map(data.customers.map((customer) => [customer.id, customer.stage]));
  const listed: { readonly appointment: A; readonly stage: ForecastStage }[] = [];
  const carriers = new Map<string, A>();
  for (const appointment of data.appointments) {
    const stage = stages.get(appointment.customerId);
    if (
      !isForecastStage(stage) ||
      appointment.status !== 'SCHEDULED' ||
      compareDates(appointment.date, today) < 0 ||
      weekdayOf(appointment.date) === SUNDAY
    ) {
      continue;
    }
    listed.push({ appointment, stage });
    if (appointment.expectedCaseSize === null) continue;
    // All four rungs equal: the one given later, so the same list gives the same Forecast.
    const carrier = carriers.get(appointment.customerId);
    if (!carrier || compareCarrying(appointment, carrier) >= 0) {
      carriers.set(appointment.customerId, appointment);
    }
  }
  const entries = listed.map(({ appointment, stage }) => {
    const carrier = carriers.get(appointment.customerId) ?? null;
    const size = appointment.expectedCaseSize;
    const role: ForecastRole =
      size === null ? 'missing' : carrier === appointment ? 'carrying' : 'other';
    // What the appointment adds to Dự kiến: its case size when it carries, else nothing.
    const counted = size !== null && carrier === appointment ? size : 0;
    return { entry: { appointment, stage, role, carrier }, counted };
  });

  return (range, scope) => {
    const matches = scopeMatcher(data.people, scope);
    const lists: Record<ForecastRole, ForecastEntry<A>[]> = {
      carrying: [],
      missing: [],
      other: [],
    };
    const byStage: Record<ForecastStage, Money> = { N1: 0, N2: 0, N3: 0 };
    const byDay = new Map<number, Money>();
    let expected = 0;
    for (const { entry, counted } of entries) {
      const { rmId, date } = entry.appointment;
      if (!matches(rmId) || !isInPeriod(date, range)) continue;
      lists[entry.role].push(entry);
      expected = addMoney(expected, counted);
      byStage[entry.stage] = addMoney(byStage[entry.stage], counted);
      const day = daysBetween(range.start, date);
      byDay.set(day, addMoney(byDay.get(day) ?? 0, counted));
    }
    const days = countedDays(range).map((date) => ({
      date,
      expected: byDay.get(daysBetween(range.start, date)) ?? 0,
    }));
    return { expected, byStage, ...lists, days };
  };
}

const LAST_DAY = calendarDate(MAX_YEAR, 12, 31);

/**
 * Forecast tuần: hôm nay → Saturday of this week; on a Sunday, Monday → Saturday of the next one
 * (D-c). Cut to the app's dates: the last week ends on Friday 31/12/2100, never a Sunday.
 */
export function forecastWeek(today: CalendarDate): Period {
  const start = weekdayOf(today) === SUNDAY ? addDays(today, 1) : today;
  const toSaturday = Math.min(6 - weekdayOf(start), daysBetween(start, LAST_DAY));
  return customPeriod(start, addDays(start, toSaturday));
}

/**
 * Forecast tháng: hôm nay → the last day of the month. Its Sundays are in the range and never
 * counted, so a month left with a Sunday alone has nothing.
 */
export function forecastMonth(today: CalendarDate): Period {
  return customPeriod(today, periodOf('month', today).end);
}

/**
 * The KPI tháng as entered (`targets`) and the live teams, each with or without an RM: a deleted
 * team is not among them, so it neither counts nor blocks, whatever KPI it left (mục 4 điểm 8).
 */
export interface TargetData {
  readonly teams: readonly Pick<Team, 'id'>[];
  readonly targets: readonly TeamTarget[];
}

/**
 * KPI tháng of a góc nhìn for the month `month` is in, past ones too (điểm 7), or null when it has
 * none: a team, its own; the whole, the sum of the teams and only when every one of them has its
 * KPI of that month, never a part of it (F34); an RM, never.
 */
export function scopeTarget(data: TargetData, scope: Scope, month: CalendarDate): Money | null {
  const key = formatIsoMonth(month);
  const amounts = new Map(
    data.targets.filter((target) => target.month === key).map((t) => [t.teamId, t.amount]),
  );
  // The teams whose KPI make it up: an RM has none, and so does a team that is not a live one.
  const teams = data.teams.filter(
    (team) => scope.kind === 'all' || (scope.kind === 'team' && team.id === scope.teamId),
  );
  if (teams.length === 0) return null;
  let total = 0;
  for (const team of teams) {
    const amount = amounts.get(team.id);
    if (amount === undefined) return null;
    total = addMoney(total, amount);
  }
  return total;
}

/** What `monthProgress` reads: the live records of the Forecast, the policies, the KPI tháng. */
export interface MonthProgressData<A extends ForecastAppointment>
  extends ForecastData<A>, TargetData {
  readonly policies: readonly Policy[];
}

/** Còn thiếu, về đích below the KPI; else vượt, 0 when về đích is the KPI to the đồng. */
export interface TargetGap {
  readonly kind: 'short' | 'over';
  readonly amount: Money;
}

/** The month of hôm nay against its KPI tháng, for one góc nhìn (golden D mục 2.2). */
export interface MonthProgress {
  /** Đã đạt (D-b): Doanh số from day 1 of the month to hôm nay; below 0 as Doanh số can be. */
  readonly achieved: Money;
  /** Dự kiến tháng: Forecast tháng of hôm nay. */
  readonly forecastMonth: Money;
  /** Về đích: đã đạt + dự kiến tháng. */
  readonly landing: Money;
  /** KPI tháng (`scopeTarget`); null, and the three below with it, when the góc nhìn has none. */
  readonly target: Money | null;
  /** % về đích: về đích ÷ KPI in percent, unrounded. */
  readonly percent: number | null;
  readonly gap: TargetGap | null;
  /**
   * Nhịp cần mỗi tuần, to the smallest unit of the money: what is left of the KPI after đã đạt, by
   * the weeks left. Null too when đã đạt is at the KPI or over, or less than a week is left.
   */
  readonly pacePerWeek: Money | null;
  /**
   * The days Monday → Saturday from hôm nay to the end of the month, which ÷ 6 are the weeks left
   * of the nhịp: for the screen to write them, never to count them again.
   */
  readonly daysLeft: number;
}

/** A week of the Forecast is six days, Monday → Saturday. */
const DAYS_A_WEEK = 6;

/**
 * The weeks left of the nhịp, `daysLeft` (of `MonthProgress`) ÷ 6, as its sum on the screen writes
 * them: to one decimal and no `.0`, the way a percentage is written ("2.8", "3").
 */
export const formatWeeksLeft = (daysLeft: number): string =>
  formatPercentage(daysLeft / DAYS_A_WEEK);

/**
 * `left` ÷ (`days` ÷ 6), rounded to the unit, half a unit up; null when nothing is left or the days
 * do not make a week. The whole part is divided first: `left` × 6 may be past a safe integer, the
 * nhịp never is, being `left` at most.
 */
function pacePerWeek(left: Money, days: number): Money | null {
  if (left <= 0 || days < DAYS_A_WEEK) return null;
  const rest = left % days;
  return ((left - rest) / days) * DAYS_A_WEEK + Math.round((rest * DAYS_A_WEEK) / days);
}

/**
 * Đã đạt, về đích and the KPI tháng of the month of `today`, for any góc nhìn. Đã đạt is the Doanh
 * số of `policyMetrics` from day 1 to `today`, by the same góc nhìn rule; dự kiến tháng that of
 * `forecast`, so the RM add up to their team and the teams to the whole in all three. The weeks
 * left are the days Monday → Saturday from `today` to the end of the month ÷ 6.
 */
export function monthProgress<A extends ForecastAppointment>(
  data: MonthProgressData<A>,
  today: CalendarDate,
): (scope: Scope) => MonthProgress {
  const range = forecastMonth(today);
  const soFar = customPeriod(periodOf('month', today).start, today);
  const expected = forecast(data, today);
  const daysLeft = countedDays(range).length;

  return (scope) => {
    const achieved = policyMetrics(data, soFar, scope).revenue;
    const ahead = expected(range, scope).expected;
    const landing = addMoney(achieved, ahead);
    const target = scopeTarget(data, scope, today);
    const figures = { achieved, forecastMonth: ahead, landing, target, daysLeft };
    if (target === null) return { ...figures, percent: null, gap: null, pacePerWeek: null };
    return {
      ...figures,
      percent: closeRatePercent({ numerator: landing, denominator: target }),
      gap:
        landing < target
          ? { kind: 'short', amount: addMoney(target, -landing) }
          : { kind: 'over', amount: addMoney(landing, -target) },
      pacePerWeek: pacePerWeek(addMoney(target, -achieved), daysLeft),
    };
  };
}
