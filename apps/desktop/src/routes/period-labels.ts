import { formatPeriodIn } from '@p2c/domain';
import type { PeriodPanelLabels } from '@p2c/ui';
import { t } from '../i18n';
import { appLanguage } from '../i18n/language';

/** Labels of the shared period picker (Lịch hẹn) and period pill (Tổng quan, Báo cáo, trang RM). */
export const PERIOD_LABELS: PeriodPanelLabels = {
  title: t('period.title'),
  kinds: {
    group: t('period.kinds'),
    day: t('period.day'),
    week: t('period.week'),
    month: t('period.month'),
    year: t('period.year'),
    custom: t('period.custom'),
  },
  previous: t('period.previous'),
  next: t('period.next'),
  today: t('period.today'),
  from: t('period.from'),
  to: t('period.to'),
  dateFormat: t('period.dateFormat'),
  customInvalid: t('period.customInvalid'),
  customReversed: t('period.customReversed'),
  customTooLong: t('period.customTooLong'),
  pick: t('period.pick'),
  applies: t('period.applies'),
  monthLabel: t('period.monthLabel'),
  yearLabel: t('period.yearLabel'),
  // Little room: English writes the month short, "Sep 2026" (golden so-va-tien-te.md §7 Y10).
  value: (period) => formatPeriodIn(period, appLanguage(), 'narrow'),
  weekdays: ([1, 2, 3, 4, 5, 6, 7] as const).map((weekday) => t(`weekday.${weekday}`)),
  monthName: t('period.monthName'),
  // English names the month of the grid short, as the pill does ("Sep 2026": "Sep"; Y13).
  monthCell:
    appLanguage() === 'vi'
      ? undefined
      : (month) => formatPeriodIn(month, 'en', 'narrow').split(' ')[0]!,
  range: t('sep.range'),
  previousYear: t('period.previousYear'),
  nextYear: t('period.nextYear'),
  previousMonth: t('period.previousMonth'),
  nextMonth: t('period.nextMonth'),
  customNote: t('period.customNote'),
};
