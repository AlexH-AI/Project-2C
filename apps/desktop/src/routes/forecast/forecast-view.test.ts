import { calendarDate, customPeriod, formatPercentage, type Scope } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_GOLDEN_CASES,
  FORECAST_PROGRESS_GOLDEN_CASES,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE, TEAMS } from '../../../../../packages/domain/src/golden/metrics.fixture';
import {
  forecastMode,
  forecastView,
  kpiShare,
  openForecastAt,
  runwayBar,
  weekLabel,
  type ForecastViewData,
} from './forecast-view';

const d = (day: number, month: number) => calendarDate(2029, month, day);
const MILLION = 1_000_000;
const ALL: Scope = { kind: 'all' };
const TEAM_A: Scope = { kind: 'team', teamId: 'team-a' };
const rm = (rmId: string): Scope => ({ kind: 'rm', rmId });

// Scenario D as the app reads it: no deleted appointment, none of a deleted customer.
const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
const DATA: ForecastViewData = {
  people: PEOPLE,
  teams: TEAMS,
  customers,
  appointments: APPOINTMENT_ROWS_D.filter(
    (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
  ).map((row) => row.appointment),
  policies: POLICIES_D,
  teamTargets: TEAM_TARGETS_D,
};

/** The view of a row of mục 2.2, with the KPI and the policies the row counts with. */
const progressView = (id: string, mode: 'week' | 'month' = 'month') => {
  const golden = FORECAST_PROGRESS_GOLDEN_CASES.find((one) => one.id === id)!;
  const policies = POLICIES_D.filter((policy) => policy.id !== golden.withoutPolicyId);
  const data = { ...DATA, policies, teamTargets: golden.targets };
  return forecastView(data, golden.scope, mode, golden.today);
};

describe('forecastView, the number of the switch (golden D mục 2.1)', () => {
  // F01, F02 (Toàn bộ) and every other row counted on the data as it is; F15, F16 are one day.
  it.each(FORECAST_GOLDEN_CASES.filter((one) => one.change === null && one.view !== 'day'))(
    '$id',
    ({ view, today, start, end, scope, expected }) => {
      const { range, lead } = forecastView(DATA, scope, view as 'week' | 'month', today);

      expect(range).toEqual(customPeriod(start, end));
      const { byStage, ...counts } = lead;
      expect({ ...counts, ...byStage }).toEqual(expected);
    },
  );

  it('F24: on a Sunday the week is the next one, named "Tuần sau"', () => {
    expect(forecastView(DATA, ALL, 'week', d(18, 3)).sunday).toBe(true);
    expect(forecastView(DATA, ALL, 'week', FORECAST_TODAY).sunday).toBe(false);
    expect([weekLabel(true), weekLabel(false)]).toEqual(['Tuần sau', 'Tuần này']);
  });

  it('is empty with no lịch trong Forecast from hôm nay to the end of the month', () => {
    // Dũng on 30/04: nothing left in April (F28 is the 100 of An).
    const dung = forecastView(DATA, rm('re-dung'), 'week', d(30, 4));
    expect([dung.empty, dung.monthEnd]).toEqual([true, d(30, 4)]);
    // Chi on Monday 19/03 has `fc-11` (thiếu case size), `fc-21` (lịch khác), `fc-24`: not empty.
    expect(forecastView(DATA, rm('re-chi'), 'week', d(19, 3)).empty).toBe(false);
  });
});

describe('forecastView, the month against its KPI (golden D mục 2.2)', () => {
  it.each(FORECAST_PROGRESS_GOLDEN_CASES)('$id', ({ id, expected }) => {
    const { progress } = progressView(id);

    expect({
      ...progress,
      daysLeft: undefined,
      percent: progress.percent === null ? null : formatPercentage(progress.percent),
    }).toEqual(expected);
  });

  it('the four scenes of the KPI: whole, a team short of it, an RM, a month with none', () => {
    const kpi = (id: string) => progressView(id).kpi;

    // Đã đạt 1,300 of 3,000; Team A 950 of 1,800.
    expect(kpi('F29')).toEqual({ kind: 'set', amount: 3_000 * MILLION, teams: 2, done: '43.3' });
    expect(kpi('F30')).toEqual({ kind: 'set', amount: 1_800 * MILLION, teams: null, done: '52.8' });
    // F40: đã đạt below 0 is 0% of the KPI, never a share below 0 (mockup `pct`, `#kpi`).
    expect(kpi('F40')).toMatchObject({ amount: 1_200 * MILLION, done: '0' });
    expect([kpiShare(-6.666), kpiShare(0), kpiShare(33.33), kpiShare(210)]).toEqual([
      '0',
      '0',
      '33.3',
      '210',
    ]);
    // F34: the screen names the team whose KPI is not there, and adds no part.
    expect(kpi('F34')).toEqual({ kind: 'incomplete', missing: ['Team B'] });
    expect(kpi('F32')).toEqual({ kind: 'rm' });
    expect(kpi('F41')).toEqual({ kind: 'unset' });
    // A team of its own without its KPI: "Chưa đặt KPI", as the month no team has one for.
    const teamB = forecastView(
      { ...DATA, teamTargets: TEAM_TARGETS_D.slice(0, 1) },
      { kind: 'team', teamId: 'team-b' },
      'month',
      FORECAST_TODAY,
    );
    expect(teamB.kpi).toEqual({ kind: 'unset' });
  });

  it('counts the lịch mang số to the end of the month, on both sides of the switch', () => {
    // F02: 10 of them carry the 1,420 of the month; F01 has 5 in the week.
    const carrying = (mode: 'week' | 'month') => progressView('F29', mode).monthCarrying;
    expect([carrying('week'), carrying('month')]).toEqual([10, 10]);
  });
});

describe('forecastView, nhịp cần mỗi tuần and how it is worked out', () => {
  const pace = (id: string) => progressView(id).pace;

  it('F29: the nhịp, its sum, and this week against it', () => {
    expect(pace('F29')).toEqual({
      kind: 'pace',
      perWeek: 600 * MILLION,
      formula: '= (3 tỷ − 1.3 tỷ) ÷ 2.8 tuần còn lại',
      // F01: this week brings 620, over the nhịp.
      weekExpected: 620 * MILLION,
      under: 0,
    });
    // F31: Team B needs 300 a week and expects 150 (F08).
    expect(pace('F31')).toMatchObject({ perWeek: 300 * MILLION, under: 150 * MILLION });
    // F38, a Sunday: 12 days are 2 weeks, and the week it is held against is the next one (F24).
    expect(pace('F38')).toMatchObject({
      formula: '= (3 tỷ − 1.3 tỷ) ÷ 2 tuần còn lại',
      weekExpected: 250 * MILLION,
    });
  });

  it('F40: writes đã đạt below 0 in brackets', () => {
    expect(pace('F40')).toMatchObject({
      perWeek: 451_764_706,
      formula: '= (1.2 tỷ − (-80 tr)) ÷ 2.8 tuần còn lại',
    });
  });

  it('F35, F39: no nhịp, and why; none to speak of without a KPI', () => {
    expect(pace('F35')).toEqual({ kind: 'reached' });
    expect(pace('F39')).toEqual({ kind: 'shortMonth', days: 5 });
    expect(pace('F34')).toEqual({ kind: 'noTarget' });
    expect(pace('F41')).toEqual({ kind: 'noTarget' });
    // An RM has no KPI of its own: no line at all.
    expect(pace('F32')).toBeNull();
  });
});

describe('runwayBar, the parts of the đường băng', () => {
  const bar = (id: string, mode: 'week' | 'month' = 'month') => runwayBar(progressView(id, mode));
  const m = (amounts: Record<string, number>) =>
    Object.entries(amounts).map(([key, amount]) => ({ key, amount: amount * MILLION }));

  it('F29: đã đạt, this week by stage (F01), the weeks after, then the room to the KPI', () => {
    const whole = { parts: m({ achieved: 1_300, N1: 200, N2: 240, N3: 180, rest: 800 }) };
    expect(bar('F29')).toEqual({
      ...whole,
      gap: 280 * MILLION,
      mark: { before: 3_000 * MILLION, after: 0 },
    });
    // The đường băng is of the month, on both sides of the switch.
    expect(bar('F29', 'week')).toMatchObject(whole);
  });

  it('F35: past the KPI, its mark stands inside the bar and no room is left', () => {
    expect(bar('F35')).toEqual({
      parts: m({ achieved: 950, N1: 200, N2: 150, N3: 120, rest: 470 }),
      gap: 0,
      mark: { before: 900 * MILLION, after: 990 * MILLION },
    });
  });

  it('F33: đã đạt below 0 has no part; an RM has no mark', () => {
    expect(bar('F33')).toEqual({ parts: m({ rest: 170 }), gap: 0, mark: null });
  });

  it('counts as this week only its days in the month, and on a Sunday the week after', () => {
    // 30/04: the week runs to 05/05 (F27, 300), the month ends today (F28, 100).
    expect(runwayBar(forecastView(DATA, ALL, 'week', d(30, 4))).parts).toEqual(m({ N1: 100 }));
    // Sunday 18/03: the week of F24 (250 of N2), then the rest of F25 (800).
    expect(runwayBar(forecastView(DATA, TEAM_A, 'month', d(18, 3))).parts).toEqual(
      m({ achieved: 950, N2: 250, rest: 220 }),
    );
  });
});

describe('openForecastAt', () => {
  it('opens the screen on the side asked for, which the run then keeps', () => {
    openForecastAt('month');
    expect(forecastMode()).toBe('month');
    openForecastAt('week');
    // A later visit from the sidebar asks for nothing: the side of the run stays.
    expect([forecastMode(), forecastMode()]).toEqual(['week', 'week']);
  });
});
