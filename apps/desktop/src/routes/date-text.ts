import { formatDateRead, weekdayOf, type CalendarDate } from '@p2c/domain';
import { t } from '../i18n';
import { appLanguage } from '../i18n/language';

/**
 * A day read back where there is room (golden so-va-tien-te.md §7 Y02; mockup
 * ngon-ngu-tien-te.html `#english`): under a date field, at the head of "Lưu ý", on the line under
 * the name of a screen. `Thứ Năm 12/11/2026`, `Thu 12 Nov 2026` (English writes its weekday in the
 * date, `formatDateRead`). A table, a field and a file keep dd/mm/yyyy.
 */
export const dateRead = (date: CalendarDate): string =>
  t('date.read', {
    weekday: t(`weekdayLong.${weekdayOf(date)}`),
    date: formatDateRead(date, appLanguage()),
  });
