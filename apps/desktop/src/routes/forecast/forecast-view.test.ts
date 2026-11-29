import { calendarDate, customPeriod, type Scope } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_GOLDEN_CASES,
  FORECAST_TODAY,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE } from '../../../../../packages/domain/src/golden/metrics.fixture';
import { forecastMode, forecastView, openForecastAt, weekLabel } from './forecast-view';

const d = (day: number, month: number) => calendarDate(2029, month, day);
const ALL: Scope = { kind: 'all' };
const rm = (rmId: string): Scope => ({ kind: 'rm', rmId });

// Scenario D as the app reads it: no deleted appointment, none of a deleted customer.
const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
const DATA = {
  people: PEOPLE,
  customers,
  appointments: APPOINTMENT_ROWS_D.filter(
    (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
  ).map((row) => row.appointment),
};

describe('forecastView, the number of the switch (golden D mục 2.1)', () => {
  // F01, F02 (Toàn bộ) and every other row counted on the data as it is; F15, F16 are one day.
  it.each(FORECAST_GOLDEN_CASES.filter((one) => one.change === null && one.view !== 'day'))(
    '$id',
    ({ view, today, start, end, scope, expected }) => {
      const { range, lead } = forecastView(DATA, scope, view as 'week' | 'month', today);

      expect(range).toEqual(customPeriod(start, end));
      const { byStage, ...counts } = lead;
      expect({ ...counts, ...byStage }).toEqual(expected);
    },
  );

  it('F24: on a Sunday the week is the next one, named "Tuần sau"', () => {
    expect(forecastView(DATA, ALL, 'week', d(18, 3)).sunday).toBe(true);
    expect(forecastView(DATA, ALL, 'week', FORECAST_TODAY).sunday).toBe(false);
    expect([weekLabel(true), weekLabel(false)]).toEqual(['Tuần sau', 'Tuần này']);
  });

  it('is empty with no lịch trong Forecast from hôm nay to the end of the month', () => {
    // Dũng on 30/04: nothing left in April (F28 is the 100 of An).
    const dung = forecastView(DATA, rm('re-dung'), 'week', d(30, 4));
    expect([dung.empty, dung.monthEnd]).toEqual([true, d(30, 4)]);
    // Chi on Monday 19/03 has `fc-11` (thiếu case size), `fc-21` (lịch khác), `fc-24`: not empty.
    expect(forecastView(DATA, rm('re-chi'), 'week', d(19, 3)).empty).toBe(false);
  });
});

describe('openForecastAt', () => {
  it('opens the screen on the side asked for, which the run then keeps', () => {
    openForecastAt('month');
    expect(forecastMode()).toBe('month');
    openForecastAt('week');
    // A later visit from the sidebar asks for nothing: the side of the run stays.
    expect([forecastMode(), forecastMode()]).toEqual(['week', 'week']);
  });
});
