import {
  formatDateRead,
  formatDayMonthIn,
  formatPeriodIn,
  weekdayOf,
  type CalendarDate,
  type Period,
} from '@p2c/domain';
import { t } from '../i18n';
import { appLanguage } from '../i18n/language';

/**
 * A day read back where there is room (golden so-va-tien-te.md §7 Y02; mockup
 * ngon-ngu-tien-te.html `#english`): under a date field, at the head of "Lưu ý", on the line under
 * the name of a screen. `Thứ Năm 12/11/2026`, `Thu 12 Nov 2026` (English writes its weekday in the
 * date, `formatDateRead`). A table, a field and a file keep dd/mm/yyyy.
 */
export const dateRead = (date: CalendarDate): string =>
  t('date.read', { weekday: t(`weekdayLong.${weekdayOf(date)}`), date: dateReadText(date) });

/**
 * The date of a day read back, in the language of this run, for a sentence that names its weekday
 * itself: `13/11/2026`, `Fri 13 Nov 2026` (`formatDateRead`).
 */
export const dateReadText = (date: CalendarDate): string => formatDateRead(date, appLanguage());

/**
 * Where a name of a period stands (golden so-va-tien-te.md §7): `wide`, the line under the name of
 * a screen, names the month in English; `narrow` writes it short, the other kinds in numbers.
 * Vietnamese is the same in both.
 */
export type Room = 'wide' | 'narrow';

/** The dates of a period in the language of this run, as `room` lets them (`formatPeriodIn`). */
export const periodText = (period: Period, room: Room): string =>
  formatPeriodIn(period, appLanguage(), room);

/** A day whose year is clear around it, in the language of this run: `12/11`, `12 Nov` (Y03). */
export const dayMonthText = (date: CalendarDate): string => formatDayMonthIn(date, appLanguage());
