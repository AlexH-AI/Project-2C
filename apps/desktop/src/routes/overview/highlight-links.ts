import type { HighlightTarget, Period } from '@p2c/domain';
import type { Section } from '../../shell/routes';
import { openAppointmentsAt } from '../appointments/appointments-view';
import { openForecastAt } from '../forecast/forecast-view';
import { openReportAt } from '../reports/reports-view';

/**
 * The screen a sentence of Điểm nhấn leads to (spec Phase 6 §8, column "Bấm tới"), among those
 * there are today; the places of the new Báo cáo (the list of HĐ hủy, the table by team, Bản tin)
 * come with E3.
 */
export const HIGHLIGHT_SCREEN = {
  cancelledPolicies: 'reports',
  unrecordedAppointments: 'appointments',
  forecastMissing: 'forecast',
  forecastMonth: 'forecast',
  monthBulletin: 'reports',
  forecastWeek: 'forecast',
  teamReport: 'reports',
} as const satisfies Record<HighlightTarget, Section>;

/**
 * Asks the screen of `target` to open where the sentence points, before going there: Báo cáo and
 * Lịch hẹn at the `period` viewed, Lịch hẹn on "Chưa ghi kết quả"; Forecast on its week or month,
 * the list of lịch thiếu case size open for luật 3. The scope is the one picked, shared.
 */
export function openHighlight(target: HighlightTarget, period: Period): void {
  switch (HIGHLIGHT_SCREEN[target]) {
    case 'reports':
      return openReportAt(period);
    case 'appointments':
      return openAppointmentsAt(period, 'unrecorded');
    case 'forecast':
      return openForecastAt(
        target === 'forecastMonth' ? 'month' : 'week',
        target === 'forecastMissing',
      );
  }
}
