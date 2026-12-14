import { calendarDate, customPeriod } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { dayRange } from './date-range';

describe('dayRange', () => {
  it('writes two days as "dd/mm – dd/mm", the year left out', () => {
    expect(dayRange(calendarDate(2026, 9, 14), calendarDate(2026, 9, 19))).toBe('14/09 – 19/09');
    // A range across a year: still no year, as the screens that show it already say the month.
    expect(dayRange(calendarDate(2026, 12, 28), calendarDate(2027, 1, 2))).toBe('28/12 – 02/01');
  });

  it('takes a period as it is, and one day twice', () => {
    expect(dayRange(customPeriod(calendarDate(2026, 9, 30), calendarDate(2026, 10, 3)))).toBe(
      '30/09 – 03/10',
    );
    expect(dayRange(calendarDate(2028, 2, 29), calendarDate(2028, 2, 29))).toBe('29/02 – 29/02');
  });
});
