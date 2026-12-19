import { formatPeriodIn, type Language } from '@p2c/domain';
import type { PeriodPanelLabels } from '@p2c/ui';
import { t } from '../i18n';
import { appLanguage } from '../i18n/language';

/** The labels, built in the language of now (`t`, `appLanguage`). */
const buildLabels = (): PeriodPanelLabels => ({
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
});

/** The labels of each language asked for so far, built once. */
const built = new Map<Language, PeriodPanelLabels>();

/** The labels in the language of now. */
function labelsNow(): PeriodPanelLabels {
  const language = appLanguage();
  const labels = built.get(language) ?? buildLabels();
  built.set(language, labels);
  return labels;
}

/**
 * Labels of the shared period picker (Lịch hẹn) and period pill (Tổng quan, Báo cáo, trang RM), in
 * the language of the data shown: each is read as a screen draws it, not as this module loads, since
 * web mode opens the data of Thiết lập lại in the page, in the language it picked (T-630).
 */
export const PERIOD_LABELS: PeriodPanelLabels = new Proxy({} as PeriodPanelLabels, {
  get: (_, key) => Reflect.get(labelsNow(), key),
  has: (_, key) => Reflect.has(labelsNow(), key),
  ownKeys: () => Reflect.ownKeys(labelsNow()),
  getOwnPropertyDescriptor: (_, key) => Reflect.getOwnPropertyDescriptor(labelsNow(), key),
});
