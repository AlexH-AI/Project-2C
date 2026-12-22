import { calendarDate, customPeriod, periodOf, type Scope } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_TODAY,
  POLICIES_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE } from '../../../../../packages/domain/src/golden/metrics.fixture';
import { cumulativeView, type CumulativeData } from './cumulative-view';

const d = (day: number, month: number, year = 2029) => calendarDate(year, month, day);
const MILLION = 1_000_000;
const ALL: Scope = { kind: 'all' };

// Scenario D as the app reads it (golden D): nothing issued or cancelled from 14/03/2029 on.
const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
const SCENARIO_D: CumulativeData = {
  people: PEOPLE,
  customers,
  appointments: APPOINTMENT_ROWS_D.filter(
    (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
  ).map((row) => row.appointment),
  policies: POLICIES_D,
  transitions: [],
};
// With records since 2028, so that each period before below has data (T-659): scenario D itself
// starts on 12/02/2029. A move to N3 counts nowhere in Doanh số.
const DATA: CumulativeData = {
  ...SCENARIO_D,
  transitions: [
    {
      id: 'tr-first',
      customerId: customers[0]!.id,
      appointmentId: 'lh-first',
      from: 'N4',
      to: 'N3',
      date: d(1, 1, 2028),
    },
  ],
};
const MARCH = periodOf('month', FORECAST_TODAY);
const WEEK = periodOf('week', FORECAST_TODAY);
const view = (period = MARCH, today = FORECAST_TODAY, scope: Scope = ALL) =>
  cumulativeView(DATA, period, scope, today);
const millions = (values: readonly number[] | null | undefined) =>
  values?.map((value) => value / MILLION);

describe('cumulativeView', () => {
  it('draws three lines of a month in progress; what is expected ends on đã đạt + Forecast tháng (F29)', () => {
    const lines = view()!;

    // 01/03 → 13/03: 500 on the 2nd, 430 on the 5th, 300 on the 6th, −80 on the 7th, 250 on the
    // 8th, −100 on the 9th.
    expect(millions(lines.current)).toEqual([
      0, 500, 500, 500, 930, 1_230, 1_150, 1_400, 1_300, 1_300, 1_300, 1_300, 1_300,
    ]);
    // From today's number to 31/03: 19 days, 1 300 + 1 420 at the end.
    expect(lines.expected).toHaveLength(19);
    expect(millions(lines.expected)?.[0]).toBe(1_300);
    expect(millions(lines.expected)?.at(-1)).toBe(2_720);
    // The whole of February: 100 issued on the 15th, 80 on the 20th.
    expect(lines.previous?.start).toEqual(d(1, 2));
    expect(lines.previous?.values).toHaveLength(28);
    expect(millions(lines.previous?.values)?.slice(13, 20)).toEqual([
      0, 100, 100, 100, 100, 100, 180,
    ]);
    expect(lines).toMatchObject({ start: d(1, 3), length: 31 });
    expect(lines.names).toEqual({ current: 'Tháng này', previous: 'Tháng trước' });
    expect(lines.pin).toEqual({ text: 'Dự kiến cuối tháng', amount: '2.72 tỷ' });
    expect(lines.label).toBe('Doanh số cộng dồn theo ngày: Tháng này, phần dự kiến, Tháng trước');
    // What a keyboard and a screen reader get of the numbers: the last of each line, in the order
    // the label names them (review notes, T-588).
    expect(lines.numbers).toBe(
      'Tháng này · 1.3 tỷ, Dự kiến cuối tháng · 2.72 tỷ, Tháng trước · 180 tr',
    );
  });

  it('adds what is expected day by day, a Sunday adding nothing, for the scope picked (F30)', () => {
    const team = view(MARCH, FORECAST_TODAY, { kind: 'team', teamId: 'team-a' })!;

    expect(millions(team.current)?.at(-1)).toBe(950);
    expect(millions(team.expected)?.at(-1)).toBe(1_890);
    const expected = view()!.expected!;
    // Never down, and Sunday 18/03 (the 6th point from today) as Saturday 17/03.
    expect(expected.every((value, index) => index === 0 || value >= expected[index - 1]!)).toBe(
      true,
    );
    expect(expected[5]).toBe(expected[4]);
  });

  it('ends what is expected of a week on its Saturday (Forecast tuần, F01)', () => {
    const lines = view(WEEK)!;

    expect(millions(lines.current)).toEqual([0, 0]);
    // Tuesday 13/03 → Saturday 17/03.
    expect(lines.expected).toHaveLength(5);
    expect(millions(lines.expected)?.at(-1)).toBe(620);
    expect(lines.previous?.values).toHaveLength(7);
    expect(lines.length).toBe(7);
    expect(lines.names).toEqual({ current: 'Tuần này', previous: 'Tuần trước' });
    expect(lines.pin).toEqual({ text: 'Dự kiến hết Thứ Bảy 17/03', amount: '620 tr' });
  });

  it('has nothing expected on the last counted day of a week, nor on its Sunday', () => {
    expect(view(WEEK, d(17, 3))!.expected).toBeNull();
    expect(view(WEEK, d(18, 3))!.expected).toBeNull();
    expect(view(WEEK, d(18, 3))!.label).toBe('Doanh số cộng dồn theo ngày: Tuần này, Tuần trước');
  });

  it('ends what is expected of a year with the running month, as Forecast tháng', () => {
    const lines = view(periodOf('year', FORECAST_TODAY))!;

    // 01/01 → 13/03 is 72 days: 180 of February, 1 300 of March.
    expect(lines.current).toHaveLength(72);
    expect(millions(lines.current)?.at(-1)).toBe(1_480);
    expect(lines.expected).toHaveLength(19);
    expect(millions(lines.expected)?.at(-1)).toBe(2_900);
    // 2028 is a leap year, a day longer than 2029.
    expect(lines.previous?.values).toHaveLength(366);
    expect(lines.length).toBe(366);
    expect(lines.names).toEqual({ current: 'Năm nay', previous: 'Năm trước' });
    expect(lines.pin).toEqual({ text: 'Dự kiến hết tháng 03/2029', amount: '2.9 tỷ' });
  });

  it('draws no line of a day, nor of a period not started', () => {
    expect(view(periodOf('day', FORECAST_TODAY))).toBeNull();
    expect(view(periodOf('month', d(1, 4)))).toBeNull();
    // A custom range of one day is one point as a Ngày is (review notes, T-588).
    expect(view(customPeriod(d(5, 3), d(5, 3)))).toBeNull();
    expect(view(customPeriod(d(5, 3), d(6, 3)))).not.toBeNull();
  });

  it('draws a custom range alone: no period before, nothing expected', () => {
    const range = customPeriod(d(1, 3), d(20, 3));
    const lines = view(range)!;

    expect(lines.current).toHaveLength(13);
    expect(lines.expected).toBeNull();
    expect(lines.previous).toBeNull();
    expect(lines.length).toBe(20);
    expect(lines.pin).toBeNull();
    expect(lines.names).toEqual({ current: '01/03 – 20/03/2029', previous: null });
    expect(lines.label).toBe('Doanh số cộng dồn theo ngày: 01/03 – 20/03/2029');
    expect(lines.numbers).toBe('01/03 – 20/03/2029 · 1.3 tỷ');
  });

  it('draws a period over to its last day, by name, with nothing expected', () => {
    const lines = view(periodOf('month', d(1, 2)))!;

    expect(lines.current).toHaveLength(28);
    expect(millions(lines.current)?.at(-1)).toBe(180);
    expect(lines.expected).toBeNull();
    // January is three days longer: the axis is its 31 days.
    expect(lines.previous?.values).toHaveLength(31);
    expect(lines.length).toBe(31);
    expect(lines.names).toEqual({ current: 'Tháng 02/2029', previous: 'Tháng 01/2029' });
    // The last number of the period before is on the screen nowhere else.
    expect(lines.numbers).toBe('Tháng 02/2029 · 180 tr, Tháng 01/2029 · 0 VNĐ');
  });

  it('leaves out the period before while it starts before the first record (T-659)', () => {
    const year = periodOf('year', FORECAST_TODAY);
    const lines = cumulativeView(SCENARIO_D, year, ALL, FORECAST_TODAY)!;

    expect(lines.previous).toBeNull();
    expect(lines.names).toEqual({ current: 'Năm nay', previous: null });
    expect(lines.label).toBe('Doanh số cộng dồn theo ngày: Năm nay, phần dự kiến');
    expect(lines.numbers).toBe('Năm nay · 1.48 tỷ, Dự kiến hết tháng 03/2029 · 2.9 tỷ');
    // The axis is the year viewed, not 2028, a day longer.
    expect(lines.length).toBe(365);
    // A first record on the very day the year before starts: it is drawn.
    expect(view(year)!.previous?.start).toEqual(d(1, 1, 2028));
  });

  it('has nothing expected when no appointment to come has a case size, nor a period before 1900', () => {
    const none = cumulativeView({ ...DATA, appointments: [] }, MARCH, ALL, FORECAST_TODAY)!;
    expect(none.expected).toBeNull();
    expect(none.pin).toBeNull();

    const first = periodOf('year', calendarDate(1900, 6, 1));
    expect(cumulativeView(DATA, first, ALL, FORECAST_TODAY)!.previous).toBeNull();
  });
});
