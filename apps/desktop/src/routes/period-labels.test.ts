import { calendarDate, customPeriod, periodOf, type Language } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { setDataCurrency } from '../i18n/language';
import { PERIOD_LABELS } from './period-labels';

/** Runs `check` with the interface in `language`, then back to Vietnamese. */
function inLanguage(language: Language, check: () => void) {
  try {
    setDataCurrency('VND', language);
    check();
  } finally {
    setDataCurrency('VND', 'vi');
  }
}

describe('PERIOD_LABELS', () => {
  it('names the twelve months short in English and leaves Vietnamese to the picker', () => {
    const months = Array.from({ length: 12 }, (_, index) =>
      periodOf('month', calendarDate(2026, index + 1, 1)),
    );

    inLanguage('vi', () => {
      expect(PERIOD_LABELS.monthCell).toBeUndefined();
    });
    inLanguage('en', () => {
      expect(PERIOD_LABELS.monthCell).toBeDefined();
      expect(months.map((month) => PERIOD_LABELS.monthCell?.(month))).toEqual([
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ]);
    });
  });

  it('writes each period kind narrow for the pill, in both languages', () => {
    const day = periodOf('day', calendarDate(2026, 11, 12));
    const week = periodOf('week', calendarDate(2026, 11, 9));
    const sep = periodOf('month', calendarDate(2026, 9, 1));
    const may = periodOf('month', calendarDate(2027, 5, 1));
    const year = periodOf('year', calendarDate(2026, 1, 1));
    const range = customPeriod(calendarDate(2026, 9, 1), calendarDate(2026, 9, 15));

    inLanguage('vi', () => {
      expect(PERIOD_LABELS.value?.(day)).toBe('12/11/2026');
      expect(PERIOD_LABELS.value?.(week)).toBe('09/11 – 15/11/2026');
      expect(PERIOD_LABELS.value?.(sep)).toBe('09/2026');
      expect(PERIOD_LABELS.value?.(may)).toBe('05/2027');
      expect(PERIOD_LABELS.value?.(year)).toBe('2026');
      expect(PERIOD_LABELS.value?.(range)).toBe('01/09 – 15/09/2026');
    });
    inLanguage('en', () => {
      expect(PERIOD_LABELS.value?.(day)).toBe('12/11/2026');
      expect(PERIOD_LABELS.value?.(week)).toBe('09/11 – 15/11/2026');
      expect(PERIOD_LABELS.value?.(sep)).toBe('Sep 2026');
      expect(PERIOD_LABELS.value?.(may)).toBe('May 2027');
      expect(PERIOD_LABELS.value?.(year)).toBe('2026');
      expect(PERIOD_LABELS.value?.(range)).toBe('01/09 – 15/09/2026');
    });
  });
});
