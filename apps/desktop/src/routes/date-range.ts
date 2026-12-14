import { formatDayMonth, type CalendarDate, type Period } from '@p2c/domain';
import { t } from '../i18n';

/**
 * Two days as a range with no year, "14/09 – 19/09": a week or the rest of a month on Forecast,
 * the RM page and the top of a team, whose month the screen already says.
 */
export function dayRange(period: Period): string;
export function dayRange(from: CalendarDate, to: CalendarDate): string;
export function dayRange(from: CalendarDate | Period, to?: CalendarDate): string {
  const [start, end] = 'start' in from ? [from.start, from.end] : [from, to!];
  return t('sep.range', { from: formatDayMonth(start), to: formatDayMonth(end) });
}
