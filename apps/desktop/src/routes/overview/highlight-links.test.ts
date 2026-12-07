import { calendarDate, periodOf } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { appointmentsOpened, appointmentsOpening } from '../appointments/appointments-view';
import { forecastMode, openForecastAt, takeMissingAsk } from '../forecast/forecast-view';
import {
  reportOpened,
  reportOpening,
  reportPeriod,
  type ReportTarget,
} from '../reports/reports-view';
import { HIGHLIGHT_SCREEN, KPI_REPORT_TARGET, openHighlight } from './highlight-links';
import type { KpiKey } from './overview-view';

const TODAY = calendarDate(2026, 11, 10);
const OCTOBER = periodOf('month', calendarDate(2026, 10, 1));
const NOVEMBER = periodOf('month', TODAY);

describe('where a sentence of Điểm nhấn leads (spec Phase 6 §8, column "Bấm tới")', () => {
  it('maps every highlight target to its screen', () => {
    expect(HIGHLIGHT_SCREEN).toEqual({
      cancelledPolicies: 'reports',
      unrecordedAppointments: 'appointments',
      forecastMissing: 'forecast',
      forecastMonth: 'forecast',
      monthBulletin: 'reports',
      forecastWeek: 'forecast',
      teamReport: 'reports',
    });
  });

  it('luật 2 opens Lịch hẹn at the period viewed, on "Chưa ghi kết quả"', () => {
    openHighlight('unrecordedAppointments', OCTOBER);
    expect(appointmentsOpening(TODAY)).toEqual({ period: OCTOBER, group: 'unrecorded' });
    appointmentsOpened();
    // Nothing else was asked for.
    expect(reportPeriod(TODAY)).toEqual(NOVEMBER);
  });

  it('luật 1, 7 (cancelledPolicies) opens Sổ số · HĐ hủy of the period viewed', () => {
    openHighlight('cancelledPolicies', OCTOBER);
    expect(reportOpening(TODAY)).toEqual({
      period: OCTOBER,
      target: { face: 'ledger', table: 'cancelled' },
    });
    reportOpened();
    expect(appointmentsOpening(TODAY).group).toBeNull();
  });

  it('luật 6 (teamReport) opens Sổ số · Kết quả theo team with Doanh số highlighted in Toàn bộ', () => {
    openHighlight('teamReport', OCTOBER);
    expect(reportOpening(TODAY)).toEqual({
      period: OCTOBER,
      target: { face: 'ledger', table: 'results', column: 'revenue', scope: 'all' },
    });
    reportOpened();
    expect(appointmentsOpening(TODAY).group).toBeNull();
  });

  it('luật 4 of a month over (monthBulletin) opens Bản tin of that month at its KPI tháng line', () => {
    openHighlight('monthBulletin', OCTOBER);
    expect(reportOpening(TODAY)).toEqual({
      period: OCTOBER,
      target: { face: 'bulletin', anchor: 'monthTarget' },
    });
    reportOpened();
    expect(appointmentsOpening(TODAY).group).toBeNull();
  });

  it('luật 3 opens Forecast on the week with the list of lịch thiếu case size', () => {
    openForecastAt('month');
    openHighlight('forecastMissing', NOVEMBER);
    expect(forecastMode()).toBe('week');
    expect(takeMissingAsk()).toBe(true);
  });

  it('luật 4 opens Forecast on Tháng này, luật 5 on Tuần này, the list shut', () => {
    openHighlight('forecastMonth', NOVEMBER);
    expect(forecastMode()).toBe('month');
    expect(takeMissingAsk()).toBe(false);
    openHighlight('forecastWeek', NOVEMBER);
    expect(forecastMode()).toBe('week');
    expect(takeMissingAsk()).toBe(false);
  });
});

describe('where a KPI tile of Tổng quan leads (mockup bao-cao.html `#arrive`)', () => {
  it.each<[KpiKey, ReportTarget]>([
    ['revenue', { face: 'ledger', table: 'results', column: 'revenue' }],
    ['net', { face: 'ledger', table: 'results', column: 'netCount' }],
    ['cancelRate', { face: 'ledger', table: 'results', column: 'cancelRate' }],
    ['closeRate', { face: 'ledger', table: 'conversion', column: 'closeRate' }],
    ['rf', { face: 'ledger', table: 'conversion', column: 'rfCount' }],
    ['submitted', { face: 'ledger', table: 'conversion', column: 'submittedCount' }],
    ['caseSize', { face: 'ledger', table: 'conversion', column: 'caseSize' }],
  ])('tile %s opens its table in Sổ số with that column highlighted', (key, target) => {
    expect(KPI_REPORT_TARGET[key]).toEqual(target);
  });
});
