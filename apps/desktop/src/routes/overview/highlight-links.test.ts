import { calendarDate, periodOf, type HighlightTarget } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { appointmentsOpened, appointmentsOpening } from '../appointments/appointments-view';
import { forecastMode, openForecastAt, takeMissingAsk } from '../forecast/forecast-view';
import { reportOpened, reportPeriod } from '../reports/reports-view';
import { HIGHLIGHT_SCREEN, openHighlight } from './highlight-links';

const TODAY = calendarDate(2026, 11, 10);
const OCTOBER = periodOf('month', calendarDate(2026, 10, 1));
const NOVEMBER = periodOf('month', TODAY);

describe('where a sentence of Điểm nhấn leads (spec Phase 6 §8, column "Bấm tới")', () => {
  it('each target is on a screen there is today', () => {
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

  it.each<HighlightTarget>(['cancelledPolicies', 'monthBulletin', 'teamReport'])(
    'luật 1, 4 of a month over, 6, 7 (%s) open Báo cáo at the period viewed',
    (target) => {
      openHighlight(target, OCTOBER);
      expect(reportPeriod(TODAY)).toBe(OCTOBER);
      reportOpened();
      expect(appointmentsOpening(TODAY).group).toBeNull();
    },
  );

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
