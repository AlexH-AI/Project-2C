import { describe, expect, it } from 'vitest';
import { assertValidTransition } from '../customer-lifecycle';
import { compareDates, daysBetween, isInPeriod } from '../period';
import { PEOPLE } from './metrics.fixture';
import {
  CHANGE_GOLDEN_CASES,
  CHART_GOLDEN_CASES,
  MOVES_CUSTOMERS,
  MOVES_GOLDEN_CASES,
  REPORT_MARKS_GOLDEN_CASES,
  SNAPSHOT_CUSTOMERS,
  SNAPSHOT_GOLDEN_CASES,
} from './stage-snapshot.fixture';

// These tests keep the golden data internally consistent. They do not count anything: the counts
// are tested against the expected results in `stage-snapshot.test.ts` and `period.test.ts`.

const rmIds = new Set(PEOPLE.filter((person) => person.role === 'RM').map((person) => person.id));
const ALL_CUSTOMERS = [...SNAPSHOT_CUSTOMERS, ...MOVES_CUSTOMERS];
const byId = (id: string) => SNAPSHOT_GOLDEN_CASES.find((golden) => golden.id === id)!.expected;

describe('golden stage snapshot fixture', () => {
  it('gives every customer, transition and case a unique id', () => {
    const ids = (list: readonly { readonly id: string }[]) => new Set(list.map((x) => x.id)).size;
    const transitions = ALL_CUSTOMERS.flatMap((row) => row.transitions);
    expect(ids(ALL_CUSTOMERS.map((row) => row.customer))).toBe(ALL_CUSTOMERS.length);
    expect(ids(transitions)).toBe(transitions.length);
    const cases = [
      ...SNAPSHOT_GOLDEN_CASES,
      ...CHART_GOLDEN_CASES,
      ...REPORT_MARKS_GOLDEN_CASES,
      ...MOVES_GOLDEN_CASES,
      ...CHANGE_GOLDEN_CASES,
    ];
    expect(ids(cases)).toBe(cases.length);
  });

  it('gives every customer an RM and allowed transitions in date order, ending at their stage', () => {
    for (const { customer, transitions } of ALL_CUSTOMERS) {
      expect(rmIds.has(customer.rmId)).toBe(true);
      expect(transitions.at(-1)!.to).toBe(customer.stage);
      transitions.forEach((transition, index) => {
        expect(() => assertValidTransition(transition.from, transition.to)).not.toThrow();
        if (index > 0) {
          // K-34 moves twice on one day, in the order recorded.
          expect(compareDates(transitions[index - 1]!.date, transition.date)).toBeLessThanOrEqual(
            0,
          );
        }
      });
    }
  });

  it('takes each mốc inside its period', () => {
    for (const golden of SNAPSHOT_GOLDEN_CASES) {
      expect(isInPeriod(golden.date, golden.period)).toBe(true);
    }
  });

  it('splits Toàn bộ into Team A + Team B (S08 + S09 = S03)', () => {
    const [all, a, b] = [byId('S03'), byId('S08'), byId('S09')];
    for (const stage of ['N4', 'N3', 'N2', 'N1', 'ON_HOLD', 'LOST'] as const) {
      expect(a[stage] + b[stage]).toBe(all[stage]);
    }
  });

  it('splits the moves up of Toàn bộ into Team A + Team B (U06 + U07 = U01)', () => {
    const [all, a, b] = ['U01', 'U06', 'U07'].map(
      (id) => MOVES_GOLDEN_CASES.find((golden) => golden.id === id)!.expected!,
    );
    for (const move of ['N4>N3', 'N4>N2', 'N4>N1', 'N3>N2', 'N3>N1', 'N2>N1'] as const) {
      expect(a![move] + b![move], move).toBe(all![move]);
    }
  });

  it('takes the change of January from S03 and S01 (V01)', () => {
    const [now, before] = [byId('S03'), byId('S01')];
    const { expected } = CHANGE_GOLDEN_CASES.find((golden) => golden.id === 'V01')!;
    for (const stage of ['N4', 'N3', 'N2', 'N1'] as const) {
      expect(expected![stage], stage).toBe(now[stage] - before[stage]);
    }
  });

  it('ends the chart on the four boxes of the period (S12 = S03)', () => {
    const { N4, N3, N2, N1 } = byId('S03');
    expect(CHART_GOLDEN_CASES.find((golden) => golden.id === 'S12')!.expected).toEqual({
      N4,
      N3,
      N2,
      N1,
    });
  });

  it('lays each report split end to end over its whole period', () => {
    for (const { period, marks } of REPORT_MARKS_GOLDEN_CASES) {
      expect(marks[0]![0]).toEqual(period.start);
      expect(marks.at(-1)![1]).toEqual(period.end);
      marks.forEach(([start, end], index) => {
        expect(compareDates(start, end)).toBeLessThanOrEqual(0);
        if (index > 0) expect(daysBetween(marks[index - 1]![1], start)).toBe(1);
      });
    }
  });
});
