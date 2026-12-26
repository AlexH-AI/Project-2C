/**
 * Customers by stage as a snapshot at the end of a period, and how they moved up within it (Phase 4
 * G2 §2, golden `docs/golden/kh-theo-nhom.md`), shared by Tổng quan and the Báo cáo columns.
 */
import { sortedByDate, stageAtEndOf } from './customer-lifecycle';
import type { Customer, CustomerStage, Person, Scope, StageTransition } from './model';
import { addDays, compareDates, formatDate, isInPeriod } from './period';
import type { CalendarDate, Period } from './period';
import { scopeMatcher } from './stats';

/**
 * The day the snapshot is taken (mốc): the last day of the period, or today while the period
 * runs. Null when the whole period is after today, so it has no numbers yet ("—").
 */
export function snapshotDate(period: Period, today: CalendarDate): CalendarDate | null {
  if (compareDates(today, period.start) < 0) return null;
  return compareDates(today, period.end) < 0 ? today : period.end;
}

/**
 * The day the snapshot of `period` is compared with (§2.8): the end of the day before it starts.
 * Null when nothing is on record by then (`first` of `firstRecord`), so there is nothing to compare,
 * the rule of "so kỳ trước" (§4.2).
 */
export function openingDate(period: Period, first: CalendarDate | null): CalendarDate | null {
  if (!first || compareDates(period.start, first) <= 0) return null;
  return addDays(period.start, -1);
}

/** Customers in each of the six stages; Tổng quan shows N4–N1, Báo cáo all six. */
export type StageCounts = Readonly<Record<CustomerStage, number>>;

/**
 * Customers of the scope by their stage at the end of `date` (§2). Each customer counts once; one
 * with no transition up to `date` (created later) does not count. The scope follows the customer's
 * current RM, so a change of RM moves every past period too (v1 keeps no RM history, G2 E).
 *
 * `customers` must be the live ones only, as the repository lists them: a deleted customer is left
 * out by the caller, never passed here.
 *
 * The definition of one day, read by the golden tests: the screens count with
 * `stageSnapshotSeries` and `stageSnapshotByScope`, which are tested equal to it.
 */
export function stageSnapshot(
  customers: readonly Customer[],
  transitions: readonly StageTransition[],
  date: CalendarDate,
  scope: Scope,
  people: readonly Person[],
): StageCounts {
  const matches = scopeMatcher(people, scope);
  const counts = noCustomers();
  for (const { rmId, sorted } of customerHistories(customers, transitions)) {
    if (!matches(rmId)) continue;
    const stage = stageAtEndOf(sorted, date);
    if (stage !== null) counts[stage] += 1;
  }
  return counts;
}

const noCustomers = (): Record<CustomerStage, number> => ({
  N4: 0,
  N3: 0,
  N2: 0,
  N1: 0,
  ON_HOLD: 0,
  LOST: 0,
});

/** Each customer with its RM and its transitions by day, grouped and sorted once. */
function customerHistories(
  customers: readonly Customer[],
  transitions: readonly StageTransition[],
): { readonly rmId: string; readonly sorted: readonly StageTransition[] }[] {
  const grouped = new Map<string, StageTransition[]>();
  for (const transition of transitions) {
    const list = grouped.get(transition.customerId);
    if (list) list.push(transition);
    else grouped.set(transition.customerId, [transition]);
  }
  return customers.map((customer) => ({
    rmId: customer.rmId,
    sorted: sortedByDate(grouped.get(customer.id) ?? []),
  }));
}

/**
 * `stageSnapshot` of one day for any scope, after one pass over the customers (Báo cáo takes every
 * team and RM, DR-20): each customer is counted for its RM, then a scope adds up the RM it holds.
 * Equal, scope by scope, to calling `stageSnapshot`.
 */
export function stageSnapshotByScope(
  customers: readonly Customer[],
  transitions: readonly StageTransition[],
  people: readonly Person[],
  date: CalendarDate,
): (scope: Scope) => StageCounts {
  const byRm = new Map<string, Record<CustomerStage, number>>();
  for (const { rmId, sorted } of customerHistories(customers, transitions)) {
    const stage = stageAtEndOf(sorted, date);
    if (stage === null) continue;
    const counts = byRm.get(rmId) ?? noCustomers();
    byRm.set(rmId, counts);
    counts[stage] += 1;
  }
  return (scope) => {
    const matches = scopeMatcher(people, scope);
    const total = noCustomers();
    for (const [rmId, counts] of byRm) {
      if (!matches(rmId)) continue;
      for (const stage of STAGES) total[stage] += counts[stage];
    }
    return total;
  };
}

const STAGES = ['N4', 'N3', 'N2', 'N1', 'ON_HOLD', 'LOST'] as const satisfies CustomerStage[];

/** The index of the first of `dates` (earliest first) on or after `date`; their length if none. */
function firstOnOrAfter(dates: readonly CalendarDate[], date: CalendarDate): number {
  let low = 0;
  let high = dates.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (compareDates(dates[middle]!, date) < 0) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * `stageSnapshot` for many days at once (Theo mốc rows, a day and the one before), in one pass over the
 * transitions: a transition holds its stage from its day until the customer's next transition, so
 * it adds the customer to the days in between. Equal, day by day, to the snapshot of each day; the
 * days run earliest first and may repeat.
 */
export function stageSnapshotSeries(
  customers: readonly Customer[],
  transitions: readonly StageTransition[],
  people: readonly Person[],
): (dates: readonly CalendarDate[], scope: Scope) => StageCounts[] {
  const histories = customerHistories(customers, transitions);
  return (dates, scope) => {
    dates.forEach((date, index) => {
      const previous = dates[index - 1];
      if (previous && compareDates(previous, date) > 0) {
        throw new RangeError(`Snapshot day ${formatDate(date)} is out of order`);
      }
    });
    const matches = scopeMatcher(people, scope);
    // How the count of each stage moves from the previous day of `dates` to this one.
    const changes = dates.map(noCustomers);
    for (const { rmId, sorted } of histories) {
      if (!matches(rmId)) continue;
      sorted.forEach((transition, index) => {
        const next = sorted[index + 1];
        const from = firstOnOrAfter(dates, transition.date);
        const until = next ? firstOnOrAfter(dates, next.date) : dates.length;
        if (from >= until) return;
        changes[from]![transition.to] += 1;
        const after = changes[until];
        if (after) after[transition.to] -= 1;
      });
    }
    let counts: StageCounts = noCustomers();
    return changes.map((change) => {
      const before = counts;
      counts = {
        N4: before.N4 + change.N4,
        N3: before.N3 + change.N3,
        N2: before.N2 + change.N2,
        N1: before.N1 + change.N1,
        ON_HOLD: before.ON_HOLD + change.ON_HOLD,
        LOST: before.LOST + change.LOST,
      };
      return counts;
    });
  };
}

/** Every move up between the open stages, one step or more: N4 → N3 → N2 → N1. */
export type StageMoveUp = 'N4>N3' | 'N4>N2' | 'N4>N1' | 'N3>N2' | 'N3>N1' | 'N2>N1';
export type StageMovesUp = Readonly<Record<StageMoveUp, number>>;

/**
 * How many times customers of the scope moved up on `days` (§2.9), each recorded change once: a
 * customer that goes N4 → N3 → N2 counts in both, and one moved down then up again counts again. A
 * change made by hand counts as one of an appointment does, unlike an RF. A move down, a close, a
 * reopening and a creation are not moves up. `customers` and the scope are as in `stageSnapshot`.
 */
export function stageMovesUp(
  customers: readonly Customer[],
  transitions: readonly StageTransition[],
  days: Period,
  scope: Scope,
  people: readonly Person[],
): StageMovesUp {
  const matches = scopeMatcher(people, scope);
  const counted = new Set(customers.filter(({ rmId }) => matches(rmId)).map(({ id }) => id));
  const moves: Record<StageMoveUp, number> = {
    'N4>N3': 0,
    'N4>N2': 0,
    'N4>N1': 0,
    'N3>N2': 0,
    'N3>N1': 0,
    'N2>N1': 0,
  };
  const isMoveUp = (move: string): move is StageMoveUp => Object.hasOwn(moves, move);
  for (const { customerId, from, to, date } of transitions) {
    const move = `${from}>${to}`;
    if (isMoveUp(move) && isInPeriod(date, days) && counted.has(customerId)) moves[move] += 1;
  }
  return moves;
}
