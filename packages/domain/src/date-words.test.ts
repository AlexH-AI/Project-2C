import { describe, expect, expectTypeOf, it } from 'vitest';
import { formatDateRead, formatDayMonthIn, formatMonthName, formatPeriodIn } from './date-words';
import { DATE_GOLDEN_ROWS, type DateGoldenRow } from './golden/so-va-tien-te.fixture';
import type { Language } from './language';
import {
  addDays,
  calendarDate,
  customPeriod,
  formatDate,
  formatDayMonth,
  formatPeriodValue,
  parseDate,
  parseQuickDate,
  periodOf,
  type Period,
} from './period';

const d = (day: number, month: number, year: number) => calendarDate(year, month, day);

/** The English name of a month, long. */
const monthLong = (month: number) => formatMonthName(d(1, month, 2026), 'long');

/** The golden's text before a note in brackets: `03/04/2027 (3 April)` → `03/04/2027`. */
const written = (text: string) => text.replace(/ \(.*\)$/, '');

/**
 * Golden §7 (ADR-0018 §6, §9): every row in both languages. What the app writes around the
 * Vietnamese (the weekday of Y02, "Tháng" of Y10, "Năm" of Y11, the names of Y12) is the app's,
 * through i18n: here only what comes after it, the whole row in `apps/desktop/src/routes/date-text.test.ts`.
 */
describe('golden dates (so-va-tien-te.md §7)', () => {
  const check: {
    [K in DateGoldenRow['kind']]: (row: DateGoldenRow & { readonly kind: K }) => void;
  } = {
    table: ({ date, vi, en }) => {
      expect(formatDate(date)).toBe(vi);
      expect(formatDate(date)).toBe(en);
    },
    read: ({ date, vi, en }) => {
      expect(vi).toMatch(new RegExp(`^\\p{L}+ \\p{L}+ ${formatDateRead(date, 'vi')}$`, 'u'));
      expect(formatDateRead(date, 'en')).toBe(en);
    },
    dayMonth: ({ date, vi, en, enWide }) => {
      expect(formatDayMonth(date)).toBe(vi);
      expect(formatDayMonthIn(date, 'vi')).toBe(vi);
      expect(formatDayMonth(date)).toBe(en);
      expect(formatDayMonthIn(date, 'en')).toBe(enWide);
    },
    typed: ({ text, today, date, vi, en }) => {
      const read = parseQuickDate(text, today);
      expect(read.ok && read.date).toEqual(date);
      if (/\/\d{4}$/.test(text)) expect(parseDate(text)).toEqual(date);
      expect(formatDate(date)).toBe(written(vi));
      expect(formatDate(date)).toBe(written(en));
      // The note names the day and the month read, never the other way round.
      if (vi !== written(vi)) expect(vi).toContain(`(${date.day} tháng ${date.month})`);
      if (en !== written(en)) expect(en).toContain(`(${date.day} ${monthLong(date.month)})`);
    },
    period: ({ period, vi, en, enNarrow }) => {
      const value = formatPeriodIn(period, 'vi', 'wide');
      expect(value).toBe(formatPeriodValue(period));
      expect(formatPeriodIn(period, 'vi', 'narrow')).toBe(value);
      if (period.kind === 'month' || period.kind === 'year') {
        expect(vi).toMatch(new RegExp(`^\\p{L}+ ${value}$`, 'u'));
      } else {
        expect(value).toBe(vi);
      }
      expect(formatPeriodIn(period, 'en', 'wide')).toBe(en);
      expect(formatPeriodIn(period, 'en', 'narrow')).toBe(enNarrow ?? formatPeriodValue(period));
    },
    weekdays: ({ en }) => {
      // 09/11/2026 is a Monday.
      const week = en.map((_, index) => addDays(d(9, 11, 2026), index));
      expect(week.map((day) => formatDateRead(day, 'en').split(' ')[0])).toEqual(en);
    },
    months: ({ vi, en }) => {
      expect(vi).toBeNull();
      expect(en.map((_, index) => formatMonthName(d(1, index + 1, 2026), 'short'))).toEqual(en);
    },
  };

  it.each(DATE_GOLDEN_ROWS)('$id ($kind)', (row) => {
    (check[row.kind] as (row: DateGoldenRow) => void)(row);
  });

  it('writes the periods of the rows as the app makes them', () => {
    for (const row of DATE_GOLDEN_ROWS) {
      if (row.kind !== 'period') continue;
      const { kind, start } = row.period;
      if (kind !== 'custom') expect(periodOf(kind, start)).toEqual(row.period);
    }
  });
});

describe('formatDateRead', () => {
  it('writes the day with its weekday in English, the date alone in Vietnamese', () => {
    expect(formatDateRead(d(13, 11, 2026), 'en')).toBe('Fri 13 Nov 2026');
    expect(formatDateRead(d(13, 11, 2026), 'vi')).toBe('13/11/2026');
  });

  it('writes a day and a month of one digit without a zero in English', () => {
    expect(formatDateRead(d(3, 1, 2027), 'en')).toBe('Sun 3 Jan 2027');
    expect(formatDateRead(d(3, 1, 2027), 'vi')).toBe('03/01/2027');
  });

  it('writes 29/02 of a leap year', () => {
    expect(formatDateRead(d(29, 2, 2028), 'en')).toBe('Tue 29 Feb 2028');
    expect(formatDateRead(d(29, 2, 2028), 'vi')).toBe('29/02/2028');
  });
});

describe('formatDayMonthIn', () => {
  it('names the month in English, writes dd/mm in Vietnamese', () => {
    expect(formatDayMonthIn(d(1, 9, 2026), 'en')).toBe('1 Sep');
    expect(formatDayMonthIn(d(1, 9, 2026), 'vi')).toBe('01/09');
    expect(formatDayMonthIn(d(29, 2, 2028), 'en')).toBe('29 Feb');
  });
});

describe('formatMonthName', () => {
  it('names the month of a day in English, whole or short (Y10, Y13)', () => {
    expect(formatMonthName(d(12, 11, 2026), 'long')).toBe('November');
    expect(formatMonthName(d(12, 11, 2026), 'short')).toBe('Nov');
    expect(formatMonthName(d(1, 1, 2027), 'short')).toBe('Jan');
    expect(formatMonthName(d(31, 12, 2026), 'long')).toBe('December');
    expect(formatMonthName(d(29, 2, 2028), 'short')).toBe('Feb');
  });

  it('keeps a name of three letters whole and short, cuts a longer one to three', () => {
    expect(formatMonthName(d(15, 5, 2027), 'long')).toBe('May');
    expect(formatMonthName(d(15, 5, 2027), 'short')).toBe('May');
    expect(formatMonthName(d(1, 6, 2027), 'long')).toBe('June');
    expect(formatMonthName(d(1, 6, 2027), 'short')).toBe('Jun');
  });
});

describe('formatPeriodIn', () => {
  const week = (day: number, month: number, year: number): Period =>
    periodOf('week', d(day, month, year));

  // A default room named a month whole where the pill and the overview wanted it short: each caller
  // says where the period stands (review notes, DS-80).
  it('takes where the period stands from each caller, with no default', () => {
    expectTypeOf(formatPeriodIn).parameters.toEqualTypeOf<[Period, Language, 'wide' | 'narrow']>();
  });

  it('writes a week in one month with the day of one digit unpadded', () => {
    expect(formatPeriodIn(week(9, 11, 2026), 'en', 'wide')).toBe('9 – 15 Nov 2026');
    expect(formatPeriodIn(week(9, 11, 2026), 'vi', 'wide')).toBe('09/11 – 15/11/2026');
  });

  it('writes a week across two months, and across two years', () => {
    expect(formatPeriodIn(week(28, 9, 2026), 'en', 'wide')).toBe('28 Sep – 4 Oct 2026');
    expect(formatPeriodIn(week(31, 12, 2026), 'en', 'wide')).toBe('28 Dec 2026 – 3 Jan 2027');
  });

  it('writes a week of February with its 29th', () => {
    expect(formatPeriodIn(week(28, 2, 2028), 'en', 'wide')).toBe('28 Feb – 5 Mar 2028');
  });

  it('writes a custom range as a week, one of a single day as the day', () => {
    expect(formatPeriodIn(customPeriod(d(1, 9, 2026), d(15, 9, 2026)), 'en', 'wide')).toBe(
      '1 – 15 Sep 2026',
    );
    expect(formatPeriodIn(customPeriod(d(20, 12, 2026), d(10, 1, 2027)), 'en', 'wide')).toBe(
      '20 Dec 2026 – 10 Jan 2027',
    );
    expect(formatPeriodIn(customPeriod(d(1, 4, 2027), d(1, 4, 2027)), 'en', 'wide')).toBe(
      '1 Apr 2027',
    );
    expect(formatPeriodIn(customPeriod(d(1, 4, 2027), d(1, 4, 2027)), 'vi', 'wide')).toBe(
      '01/04/2027',
    );
  });

  it('writes a month and a year, long or short in English, as numbers in Vietnamese', () => {
    const may = periodOf('month', d(15, 5, 2027));
    expect(formatPeriodIn(may, 'en', 'wide')).toBe('May 2027');
    expect(formatPeriodIn(may, 'en', 'narrow')).toBe('May 2027');
    const september = periodOf('month', d(15, 9, 2026));
    expect(formatPeriodIn(september, 'en', 'wide')).toBe('September 2026');
    expect(formatPeriodIn(september, 'en', 'narrow')).toBe('Sep 2026');
    expect(formatPeriodIn(september, 'vi', 'narrow')).toBe('09/2026');
    expect(formatPeriodIn(periodOf('year', d(15, 9, 2026)), 'en', 'narrow')).toBe('2026');
  });

  it('keeps the numbers of a day, a week and a range where there is little room', () => {
    expect(formatPeriodIn(periodOf('day', d(12, 11, 2026)), 'en', 'narrow')).toBe('12/11/2026');
    expect(formatPeriodIn(week(9, 11, 2026), 'en', 'narrow')).toBe('09/11 – 15/11/2026');
  });
});
