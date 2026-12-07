import type { HighlightTarget, Period } from '@p2c/domain';
import type { Section } from '../../shell/routes';
import { openAppointmentsAt } from '../appointments/appointments-view';
import { openForecastAt } from '../forecast/forecast-view';
import { openReportAt, type ReportTarget } from '../reports/reports-view';
import type { KpiKey } from './overview-view';

/** The screen a sentence of Điểm nhấn leads to (spec Phase 6 §8, column "Bấm tới"). */
export const HIGHLIGHT_SCREEN = {
  cancelledPolicies: 'reports',
  unrecordedAppointments: 'appointments',
  forecastMissing: 'forecast',
  forecastMonth: 'forecast',
  monthBulletin: 'reports',
  forecastWeek: 'forecast',
  teamReport: 'reports',
} as const satisfies Record<HighlightTarget, Section>;

/** Where each KPI tile of Tổng quan lands in Báo cáo (mockup bao-cao.html `#arrive`, G3 đợt e điểm 8). */
export const KPI_REPORT_TARGET = {
  revenue: { face: 'ledger', table: 'results', column: 'revenue' },
  net: { face: 'ledger', table: 'results', column: 'netCount' },
  cancelRate: { face: 'ledger', table: 'results', column: 'cancelRate' },
  closeRate: { face: 'ledger', table: 'conversion', column: 'closeRate' },
  rf: { face: 'ledger', table: 'conversion', column: 'rfCount' },
  submitted: { face: 'ledger', table: 'conversion', column: 'submittedCount' },
  caseSize: { face: 'ledger', table: 'conversion', column: 'caseSize' },
} as const satisfies Record<KpiKey, ReportTarget>;

/** Where a Điểm nhấn sentence on Báo cáo lands (mockup bao-cao.html `#arrive`, G3 đợt e điểm 8, 9). */
const REPORT_HIGHLIGHT: Readonly<
  Record<'cancelledPolicies' | 'monthBulletin' | 'teamReport', ReportTarget>
> = {
  cancelledPolicies: { face: 'ledger', table: 'cancelled' },
  teamReport: { face: 'ledger', table: 'results', column: 'revenue', scope: 'all' },
  monthBulletin: { face: 'bulletin', anchor: 'monthTarget' },
};

/**
 * Asks the screen of `target` to open where the sentence points, before going there: Báo cáo at
 * the `period` viewed and its matching table/column or Bản tin KPI line (luật 6 widens a Team
 * scope to Toàn bộ); Lịch hẹn on "Chưa ghi kết quả"; Forecast on its week or month, the list of
 * lịch thiếu case size open for luật 3. The scope is the one picked, shared.
 */
export function openHighlight(target: HighlightTarget, period: Period): void {
  switch (target) {
    case 'cancelledPolicies':
    case 'teamReport':
    case 'monthBulletin':
      return openReportAt(period, REPORT_HIGHLIGHT[target]);
    case 'unrecordedAppointments':
      return openAppointmentsAt(period, 'unrecorded');
    case 'forecastMissing':
      return openForecastAt('week', true);
    case 'forecastMonth':
      return openForecastAt('month', false);
    case 'forecastWeek':
      return openForecastAt('week', false);
  }
}
