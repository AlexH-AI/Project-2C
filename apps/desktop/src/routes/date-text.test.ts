import {
  formatDate,
  formatDayMonthIn,
  periodOf,
  calendarDate,
  addDays,
  customPeriod,
  type Language,
  type Weekday,
} from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  DATE_GOLDEN_ROWS,
  type DateGoldenRow,
} from '../../../../packages/domain/src/golden/so-va-tien-te.fixture';
import { t } from '../i18n';
import { appLanguage, setDataCurrency } from '../i18n/language';
import { dateReading } from './appointments/AppointmentDialog';
import { readScheduleDate } from './appointments/appointment-form';
import { monthCellName } from './appointments/appointments-view';
import { datedRange, dateRead, dateReadText, monthWord, rangeStart } from './date-text';
import { monthMark, periodName } from './overview/overview-view';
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

const both = (row: { vi: string | null; en: string }) => [
  ['vi', row.vi],
  ['en', row.en],
];

// Golden §7 (ADR-0018 §6) as the app writes it, words of i18n and all, in both languages. The days
// typed (Y04, Y05) read the same in both: `packages/domain/src/date-words.test.ts`.
type WrittenRow = Exclude<DateGoldenRow, { kind: 'typed' }>;

describe('golden dates as the app writes them (so-va-tien-te.md §7)', () => {
  const check: {
    [K in WrittenRow['kind']]: (row: WrittenRow & { readonly kind: K }) => void;
  } = {
    table: (row) => {
      for (const [language, text] of both(row)) {
        inLanguage(language as Language, () => expect(formatDate(row.date)).toBe(text));
      }
    },
    read: (row) => {
      for (const [language, text] of both(row)) {
        inLanguage(language as Language, () => expect(dateRead(row.date)).toBe(text));
      }
    },
    dayMonth: (row) => {
      inLanguage('vi', () => expect(formatDayMonthIn(row.date, appLanguage())).toBe(row.vi));
      inLanguage('en', () => expect(formatDayMonthIn(row.date, appLanguage())).toBe(row.enWide));
    },
    period: (row) => {
      for (const [language, text] of both(row)) {
        inLanguage(language as Language, () => expect(periodName(row.period, 'wide')).toBe(text));
      }
      inLanguage('vi', () => expect(periodName(row.period, 'narrow')).toBe(row.vi));
      if (row.enNarrow) {
        inLanguage('en', () => expect(periodName(row.period, 'narrow')).toBe(row.enNarrow));
      }
    },
    weekdays: (row) => {
      const names = (language: Language) => {
        let found: string[] = [];
        inLanguage(language, () => {
          found = ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((weekday) => t(`weekday.${weekday}`));
        });
        return found;
      };
      expect(names('vi')).toEqual(row.vi);
      expect(names('en')).toEqual(row.en);
      // The calendar's names (en.ts) are the ones the read line writes (domain).
      inLanguage('en', () => {
        const week = row.en.map((_, index) => addDays(calendarDate(2026, 11, 9), index));
        expect(week.map((day) => dateRead(day).split(' ')[0])).toEqual(row.en);
      });
    },
    months: (row) => {
      inLanguage('vi', () => expect(PERIOD_LABELS.monthCell).toBeUndefined());
      inLanguage('en', () => {
        const days = row.en.map((_, index) => calendarDate(2026, index + 1, 1));
        const months = days.map((day) => periodOf('month', day));
        expect(days.map((day) => monthMark(day))).toEqual(row.en);
        expect(days.map((day) => monthCellName(day.month, day.year))).toEqual(row.en);
        expect(months.map((month) => PERIOD_LABELS.monthCell?.(month))).toEqual(row.en);
      });
    },
  };

  const written = DATE_GOLDEN_ROWS.filter((row): row is WrittenRow => row.kind !== 'typed');

  it.each(written)('$id ($kind)', (row) => {
    (check[row.kind] as (row: WrittenRow) => void)(row);
  });
});

// The days Forecast counts, from hôm nay on (T-659): the golden Y09 for a range across the new year.
describe('a range that ends on a day with its year', () => {
  const range = (from: [number, number, number], to: [number, number, number]) =>
    customPeriod(calendarDate(...from), calendarDate(...to));
  const across = range([2026, 12, 28], [2027, 1, 2]);

  it('writes the year once, at its end, unless its two days are of two years', () => {
    expect(datedRange(range([2026, 12, 22], [2026, 12, 31]))).toBe('22/12 – 31/12/2026');
    expect(datedRange(across)).toBe('28/12/2026 – 02/01/2027');
    // One day, as `dayRange` writes it: twice.
    expect(datedRange(range([2026, 12, 31], [2026, 12, 31]))).toBe('31/12 – 31/12/2026');
  });

  it('gives its first day alone, for a sentence that names the two days itself', () => {
    expect(rangeStart(range([2026, 12, 22], [2026, 12, 26]))).toBe('22/12');
    expect(rangeStart(across)).toBe('28/12/2026');
  });
});

describe('the month a sentence names', () => {
  it('is its number in Vietnamese, its name in English, short or whole (Y10, Y13)', () => {
    const december = calendarDate(2026, 12, 22);
    inLanguage('vi', () => expect(monthWord(december, 'short')).toBe(12));
    inLanguage('en', () => {
      expect(monthWord(december, 'short')).toBe('Dec');
      expect(monthWord(december, 'long')).toBe('December');
    });
  });
});

// The line under a date field (mockup ngon-ngu-tien-te.html `#english`, "Dòng đọc dưới ô ngày"):
// `dateReading` of an appointment's day, `dateRead` of a customer's and a policy's.
describe('a day read back under a date field', () => {
  const thursday = calendarDate(2026, 11, 12);

  it('names the weekday and the month in English, as Vietnamese did before', () => {
    const friday = readScheduleDate('13/11', thursday, 'any');
    const monday = readScheduleDate('9/11', thursday, 'any');
    if (!friday.ok || !monday.ok) throw new Error('not read');
    inLanguage('vi', () => {
      expect(dateReading(friday)).toBe('Thứ Sáu 13/11/2026 · 1 ngày nữa');
      expect(dateReading(monday)).toBe('Thứ Hai 09/11/2026 · đã qua 3 ngày');
      expect(dateRead(friday.date)).toBe('Thứ Sáu 13/11/2026');
    });
    inLanguage('en', () => {
      expect(dateReading(friday)).toBe('Fri 13 Nov 2026 · in 1 day');
      expect(dateReading(monday)).toBe('Mon 9 Nov 2026 · 3 days ago');
      expect(dateRead(friday.date)).toBe('Fri 13 Nov 2026');
    });
  });

  // The date as `dateReading` writes it after its own words (review of PR 1909): English writes the
  // weekday in it (Y02), Vietnamese leaves it to `dateRead`.
  it('writes the date of a day read back in the language of this run, without the weekday `dateRead` puts before it', () => {
    inLanguage('vi', () => expect(dateReadText(calendarDate(2026, 11, 13))).toBe('13/11/2026'));
    inLanguage('en', () =>
      expect(dateReadText(calendarDate(2026, 11, 13))).toBe('Fri 13 Nov 2026'),
    );
  });

  it('says today, and days ahead in the plural', () => {
    const today = readScheduleDate('12/11', thursday, 'any');
    const later = readScheduleDate('16/11', thursday, 'any');
    if (!today.ok || !later.ok) throw new Error('not read');
    inLanguage('vi', () => expect(dateReading(today)).toBe('Thứ Năm 12/11/2026 · hôm nay'));
    inLanguage('en', () => {
      expect(dateReading(today)).toBe('Thu 12 Nov 2026 · today');
      expect(dateReading(later)).toBe('Mon 16 Nov 2026 · in 4 days');
    });
  });
});
