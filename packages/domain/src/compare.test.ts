import { describe, expect, it } from 'vitest';
import { comparisonWindows, firstRecord, metricDeltas, previousWithData } from './compare';
import {
  APPOINTMENTS,
  APPOINTMENTS_B,
  MTD_VIEWING_DATE,
  PEOPLE,
  POLICIES,
  POLICY_ROWS_B,
  STAGE_TRANSITIONS,
  STAGE_TRANSITIONS_B,
} from './golden/metrics.fixture';
import { formatPercentage } from './number';
import {
  calendarDate,
  customPeriod,
  formatDate,
  periodOf,
  type CalendarDate,
  type Period,
} from './period';
import { cancelRate, closeRate, periodMetrics, type PeriodMetrics } from './stats';
import type { Appointment, Policy, StageTransition } from './model';

const d = (day: number, month: number, year: number) => calendarDate(year, month, day);

/** `dd/mm/yyyy – dd/mm/yyyy`, so a failing case reads like the spec table. */
const span = (period: Period) => `${formatDate(period.start)} – ${formatDate(period.end)}`;

const windows = (period: Period, today: CalendarDate) => {
  const result = comparisonWindows(period, today);
  return result && { current: span(result.current), previous: span(result.previous) };
};

describe('comparisonWindows (spec Phase 4 §4.2)', () => {
  it('C01: a month in progress compares its first days with the same days of the month before', () => {
    expect(windows(periodOf('month', d(1, 1, 2027)), d(13, 1, 2027))).toEqual({
      current: '01/01/2027 – 13/01/2027',
      previous: '01/12/2026 – 13/12/2026',
    });
  });

  it('C02: the days compared stop at the end of a shorter month before', () => {
    expect(windows(periodOf('month', d(1, 3, 2027)), d(31, 3, 2027))).toEqual({
      current: '01/03/2027 – 31/03/2027',
      previous: '01/02/2027 – 28/02/2027',
    });
  });

  it('a month in progress longer than the month before compares with the whole month before', () => {
    expect(windows(periodOf('month', d(1, 3, 2027)), d(30, 3, 2027))).toEqual({
      current: '01/03/2027 – 30/03/2027',
      previous: '01/02/2027 – 28/02/2027',
    });
  });

  it('C03: a period that has ended compares in full with the whole period before', () => {
    expect(windows(periodOf('month', d(1, 12, 2026)), d(13, 1, 2027))).toEqual({
      current: '01/12/2026 – 31/12/2026',
      previous: '01/11/2026 – 30/11/2026',
    });
  });

  it('C04: a week in progress compares Monday → today with Monday → the same weekday before', () => {
    expect(windows(periodOf('week', d(13, 1, 2027)), d(13, 1, 2027))).toEqual({
      current: '11/01/2027 – 13/01/2027',
      previous: '04/01/2027 – 06/01/2027',
    });
  });

  it('C05: today compares with yesterday', () => {
    expect(windows(periodOf('day', d(13, 1, 2027)), d(13, 1, 2027))).toEqual({
      current: '13/01/2027 – 13/01/2027',
      previous: '12/01/2027 – 12/01/2027',
    });
  });

  it('C06: a year in progress compares 01/01 → today with 01/01 → the same day a year before', () => {
    expect(windows(periodOf('year', d(13, 1, 2027)), d(13, 1, 2027))).toEqual({
      current: '01/01/2027 – 13/01/2027',
      previous: '01/01/2026 – 13/01/2026',
    });
  });

  it('C07: on 29/02 a year in progress compares with 01/01 → 28/02, not by the number of days', () => {
    expect(windows(periodOf('year', d(29, 2, 2028)), d(29, 2, 2028))).toEqual({
      current: '01/01/2028 – 29/02/2028',
      previous: '01/01/2027 – 28/02/2027',
    });
  });

  it('a year in progress on 28/02 of a leap year compares with 01/01 → 28/02 a year before', () => {
    expect(windows(periodOf('year', d(28, 2, 2028)), d(28, 2, 2028))).toEqual({
      current: '01/01/2028 – 28/02/2028',
      previous: '01/01/2027 – 28/02/2027',
    });
  });

  it('C10: the last day of a month is still in progress and compares the same number of days', () => {
    expect(windows(periodOf('month', d(1, 4, 2027)), d(30, 4, 2027))).toEqual({
      current: '01/04/2027 – 30/04/2027',
      previous: '01/03/2027 – 30/03/2027',
    });
  });

  it('C11: on 28/02 February compares with 01/01 → 28/01', () => {
    expect(windows(periodOf('month', d(1, 2, 2027)), d(28, 2, 2027))).toEqual({
      current: '01/02/2027 – 28/02/2027',
      previous: '01/01/2027 – 28/01/2027',
    });
  });

  it('on 29/02 of a leap year February compares with 01/01 → 29/01', () => {
    expect(windows(periodOf('month', d(1, 2, 2028)), d(29, 2, 2028))).toEqual({
      current: '01/02/2028 – 29/02/2028',
      previous: '01/01/2028 – 29/01/2028',
    });
  });

  it.each([
    ['a day', 'day', d(13, 1, 2027), '13/01/2027 – 13/01/2027', '12/01/2027 – 12/01/2027'],
    [
      'a week on Sunday',
      'week',
      d(17, 1, 2027),
      '11/01/2027 – 17/01/2027',
      '04/01/2027 – 10/01/2027',
    ],
    [
      'a year on 31/12',
      'year',
      d(31, 12, 2027),
      '01/01/2027 – 31/12/2027',
      '01/01/2026 – 31/12/2026',
    ],
  ] as const)(
    'on the last day of %s the windows are the whole periods',
    (_, kind, today, current, previous) => {
      expect(windows(periodOf(kind, today), today)).toEqual({ current, previous });
    },
  );

  it('C08: a period that has not started is not compared', () => {
    expect(comparisonWindows(periodOf('month', d(1, 2, 2027)), d(13, 1, 2027))).toBeNull();
  });

  it('C09: a custom range is not compared, even in progress', () => {
    expect(
      comparisonWindows(customPeriod(d(5, 1, 2027), d(20, 1, 2027)), d(13, 1, 2027)),
    ).toBeNull();
  });

  it.each([
    ['day 01/01/1900', periodOf('day', d(1, 1, 1900)), d(1, 1, 1900)],
    ['week 01/01 – 07/01/1900', periodOf('week', d(1, 1, 1900)), d(3, 1, 1900)],
    ['month 01/1900, ended', periodOf('month', d(1, 1, 1900)), d(13, 2, 1900)],
    ['year 1900, in progress', periodOf('year', d(1, 1, 1900)), d(13, 1, 1900)],
    ['year 1900, ended', periodOf('year', d(1, 1, 1900)), d(13, 1, 1901)],
  ])('%s is not compared: the period before is not in 1900–2100 (§3)', (_, period, today) => {
    expect(comparisonWindows(period, today)).toBeNull();
  });

  it('compares the last periods of 2100, the week cut at 31/12 included', () => {
    const lastDay = d(31, 12, 2100);
    expect(windows(periodOf('year', lastDay), lastDay)).toEqual({
      current: '01/01/2100 – 31/12/2100',
      previous: '01/01/2099 – 31/12/2099',
    });
    // The week cut at 31/12 (Monday → Friday) is still in progress on its last day: 5 days against 5.
    expect(windows(periodOf('week', lastDay), lastDay)).toEqual({
      current: '27/12/2100 – 31/12/2100',
      previous: '20/12/2100 – 24/12/2100',
    });
  });
});

describe('metricDeltas (spec Phase 4 §4.2)', () => {
  const MILLION = 1_000_000;

  it('golden chi-so.md, MTD 01/2027 on 15/01/2027: ▲ on every count and sum, no close-rate delta', () => {
    const data = {
      people: PEOPLE,
      policies: POLICIES,
      appointments: APPOINTMENTS,
      transitions: STAGE_TRANSITIONS,
    };
    const all = { kind: 'all' } as const;
    const found = comparisonWindows(periodOf('month', MTD_VIEWING_DATE), MTD_VIEWING_DATE);
    if (!found) throw new Error('MTD 01/2027 must be compared');
    expect(span(found.previous)).toBe('01/12/2026 – 15/12/2026');

    const current = periodMetrics(data, found.current, all);
    const previous = periodMetrics(data, found.previous, all);
    expect(metricDeltas(current, previous)).toEqual({
      rfCount: 3,
      submittedCount: 2,
      caseSize: 400 * MILLION,
      issuedCount: 2,
      cancelledCount: 0,
      netCount: 2,
      issuedFyp: 900 * MILLION,
      cancelledFyp: 0,
      revenue: 900 * MILLION,
      closeRatePoints: null,
      cancelRatePoints: null,
    });
  });

  it('golden B, 02/2028 against 01/2028 (G40 against G29): ▼ on Doanh số into the negative', () => {
    const data = {
      people: PEOPLE,
      policies: POLICY_ROWS_B.filter((row) => !row.deleted).map((row) => row.policy),
      appointments: APPOINTMENTS_B,
      transitions: STAGE_TRANSITIONS_B,
    };
    const all = { kind: 'all' } as const;
    const february = periodOf('month', d(1, 2, 2028));
    // Viewed once February is over, so both months count in full.
    const found = comparisonWindows(february, d(1, 3, 2028));
    if (!found) throw new Error('02/2028 must be compared');
    expect(span(found.current)).toBe('01/02/2028 – 29/02/2028');
    expect(span(found.previous)).toBe('01/01/2028 – 31/01/2028');

    const deltas = metricDeltas(
      periodMetrics(data, found.current, all),
      periodMetrics(data, found.previous, all),
    );
    expect(deltas).toEqual({
      rfCount: -5,
      submittedCount: -5,
      caseSize: -1_750 * MILLION,
      issuedCount: -5,
      cancelledCount: -2,
      netCount: -3,
      issuedFyp: -1_730 * MILLION,
      cancelledFyp: -580 * MILLION,
      revenue: -1_150 * MILLION,
      // G40 has no RF.
      closeRatePoints: null,
      // 2/2 = 100% after 4/7 ≈ 57.1%: ▲ 300/7 points.
      cancelRatePoints: expect.closeTo(300 / 7, 10) as number,
    });
  });

  const metrics = (rfCount: number, issuedCount: number, revenue = 0): PeriodMetrics => ({
    submittedCount: 0,
    caseSize: 0,
    issuedCount,
    cancelledCount: 0,
    netCount: issuedCount,
    issuedFyp: revenue,
    cancelledFyp: 0,
    revenue,
    rfCount,
    closeRate: closeRate(issuedCount, rfCount),
    cancelRate: cancelRate(0, issuedCount),
  });

  /** A period of `issuedCount` issued and `cancelledCount` cancelled, nothing else. */
  const cancelled = (cancelledCount: number, issuedCount: number): PeriodMetrics => ({
    ...metrics(0, issuedCount),
    cancelledCount,
    netCount: issuedCount - cancelledCount,
    cancelRate: cancelRate(cancelledCount, issuedCount),
  });

  it('gives the cancel-rate change in percentage points: 2/1 = 200% after 2/4 = 50% is ▲ 150', () => {
    expect(metricDeltas(cancelled(2, 1), cancelled(2, 4))).toMatchObject({
      issuedCount: -3,
      cancelledCount: 0,
      netCount: -3,
      cancelRatePoints: 150,
    });
  });

  it('gives no cancel-rate change when either window issued nothing (G24, G35)', () => {
    expect(metricDeltas(cancelled(1, 0), cancelled(1, 1)).cancelRatePoints).toBeNull();
    expect(metricDeltas(cancelled(0, 1), cancelled(1, 0)).cancelRatePoints).toBeNull();
  });

  it('gives the close-rate change in percentage points: 3/4 = 75% after 1/2 = 50% is ▲ 25', () => {
    expect(metricDeltas(metrics(4, 3), metrics(2, 1)).closeRatePoints).toBe(25);
  });

  it('signs a fall as negative: 0/2 = 0% after 2/4 = 50% is ▼ 50 points', () => {
    expect(metricDeltas(metrics(2, 0, 100), metrics(4, 2, 300))).toMatchObject({
      rfCount: -2,
      issuedCount: -2,
      revenue: -200,
      closeRatePoints: -50,
    });
  });

  // CLR6-A3: the two rates are taken apart unrounded, not rounded each and then taken apart (34).
  it('gives the change of rates that are not whole: 2/3 after 1/3 is ▲ 33.33… points', () => {
    expect(metricDeltas(metrics(3, 2), metrics(3, 1)).closeRatePoints).toBeCloseTo(100 / 3, 10);
  });

  // The change is exact at half a tenth, so the tile rounds it half up (golden so-va-tien-te.md §5
  // N09). Two rates taken apart after each division miss it either way.
  it('gives a change at half a tenth exactly: 1/3 against 31/48 is ▼ 31.25, shown 31.3', () => {
    const fall = metricDeltas(metrics(3, 1), metrics(48, 31)).closeRatePoints as number;
    expect(fall).toBe(-31.25);
    expect(formatPercentage(Math.abs(fall))).toBe('31.3');
    const rise = metricDeltas(metrics(3, 1), metrics(48, 1)).closeRatePoints as number;
    expect(rise).toBe(31.25);
    expect(formatPercentage(rise)).toBe('31.3');
  });

  it('gives no close-rate change when the current window has no RF', () => {
    expect(metricDeltas(metrics(0, 1), metrics(2, 1)).closeRatePoints).toBeNull();
  });

  // A change of money is exact or it is not given, as every sum of money (`addMoney`): two totals
  // of opposite signs at the cap are twice the cap apart, past a safe integer.
  it.each(['caseSize', 'issuedFyp', 'cancelledFyp', 'revenue'] as const)(
    'throws a RangeError when the change of %s is past a safe integer',
    (field) => {
      const only = (amount: number): PeriodMetrics => ({ ...metrics(0, 0), [field]: amount });
      const cap = Number.MAX_SAFE_INTEGER;
      expect(() => metricDeltas(only(cap), only(-cap))).toThrow(RangeError);
      expect(() => metricDeltas(only(-cap), only(cap))).toThrow(RangeError);
    },
  );
});

describe('firstRecord and previousWithData', () => {
  const appointment = (date: CalendarDate): Appointment => ({ ...APPOINTMENTS[0]!, date });
  const policy = (submittedDate: CalendarDate): Policy => ({ ...POLICIES[0]!, submittedDate });
  const transition = (date: CalendarDate): StageTransition => ({ ...STAGE_TRANSITIONS[0]!, date });
  const empty = { appointments: [], policies: [], transitions: [] };

  it('returns null when there are no records', () => {
    expect(firstRecord(empty)).toBeNull();
  });

  it('picks the earliest day among appointments, submitted policies, and transitions', () => {
    expect(
      firstRecord({
        appointments: [appointment(d(5, 10, 2026))],
        policies: [policy(d(10, 10, 2026))],
        transitions: [transition(d(8, 10, 2026))],
      }),
    ).toEqual(d(5, 10, 2026));
    expect(
      firstRecord({
        appointments: [appointment(d(10, 10, 2026))],
        policies: [policy(d(2, 10, 2026))],
        transitions: [transition(d(8, 10, 2026))],
      }),
    ).toEqual(d(2, 10, 2026));
    expect(
      firstRecord({
        appointments: [appointment(d(10, 10, 2026))],
        policies: [policy(d(8, 10, 2026))],
        transitions: [transition(d(1, 10, 2026))],
      }),
    ).toEqual(d(1, 10, 2026));
  });

  it('returns the previous window only when it starts on or after the first record', () => {
    const nov = comparisonWindows(periodOf('month', d(1, 11, 2026)), d(10, 11, 2026));
    expect(previousWithData({ ...empty, policies: [policy(d(1, 9, 2026))] }, null)).toBeNull();
    expect(previousWithData(empty, nov)).toBeNull();
    expect(previousWithData({ ...empty, policies: [policy(d(2, 10, 2026))] }, nov)).toBeNull();
    expect(previousWithData({ ...empty, policies: [policy(d(1, 10, 2026))] }, nov)).toEqual(
      nov!.previous,
    );
    expect(
      previousWithData({ ...empty, appointments: [appointment(d(30, 9, 2026))] }, nov),
    ).toEqual(nov!.previous);
  });
});
