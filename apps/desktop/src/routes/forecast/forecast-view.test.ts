import {
  calendarDate,
  compareDates,
  customPeriod,
  forecast,
  forecastMonth,
  formatDayMonth,
  formatPercentage,
  type Scope,
} from '@p2c/domain';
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
import { setDataCurrency } from '../../i18n/language';
import { namesApart } from '../../shell/name-mask';
import { apartLabel } from '../../shell/NameMask';
import {
  cardDetail,
  daySumText,
  filledToast,
  forecastMode,
  forecastSchedule,
  forecastView,
  inForecastNote,
  kpiMissingNote,
  kpiShare,
  namedBy,
  onForecastAsk,
  openForecastAt,
  otherNote,
  runwayBar,
  scheduleOf,
  scheduleTells,
  switchLine,
  takeMissingAsk,
  weekLabel,
  type DayEntry,
  type ForecastDayView,
  type ForecastTableRow,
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

// 12/03/2029 is a Monday, 18/03 a Sunday; the Sundays of March 2029 are 4, 11, 18 and 25.
describe('switchLine, beside the switch: its range and the days it leaves out (mockup `.fc-bar .note`)', () => {
  it('Tuần này: from hôm nay to Saturday, the days of the week gone by; none on a Monday', () => {
    expect(switchLine('week', d(13, 3))).toBe(
      'Hôm nay Thứ Ba 13/03 → Thứ Bảy 17/03/2029 · Thứ Hai đã qua không tính',
    );
    expect(switchLine('week', d(14, 3))).toBe(
      'Hôm nay Thứ Tư 14/03 → Thứ Bảy 17/03/2029 · Thứ Hai → Thứ Ba đã qua không tính',
    );
    expect(switchLine('week', d(17, 3))).toMatch(/· Thứ Hai → Thứ Sáu đã qua không tính$/);
    expect(switchLine('week', d(12, 3))).toBe('Hôm nay Thứ Hai 12/03 → Thứ Bảy 17/03/2029');
    // The first day of the app, a Monday: no day before it to name, nor to reach.
    expect(switchLine('week', calendarDate(1900, 1, 1))).toBe(
      'Hôm nay Thứ Hai 01/01 → Thứ Bảy 06/01/1900',
    );
  });

  it('Tuần sau, on a Sunday: Monday to Saturday after it, no day left out', () => {
    expect(switchLine('week', d(18, 3))).toBe('Thứ Hai 19/03 → Thứ Bảy 24/03/2029');
  });

  it('a week across the new year has the year at both its ends (golden Y09, T-659)', () => {
    expect(switchLine('week', calendarDate(2026, 12, 28))).toBe(
      'Hôm nay Thứ Hai 28/12/2026 → Thứ Bảy 02/01/2027',
    );
    // On a Sunday, the week after.
    expect(switchLine('week', calendarDate(2026, 12, 27))).toBe(
      'Thứ Hai 28/12/2026 → Thứ Bảy 02/01/2027',
    );
    expect(switchLine('week', calendarDate(2026, 12, 22))).toBe(
      'Hôm nay Thứ Ba 22/12 → Thứ Bảy 26/12/2026 · Thứ Hai đã qua không tính',
    );
  });

  it('Tháng này: from hôm nay to the last day, its Sundays, hôm nay too; none in a month left with no Sunday', () => {
    expect(switchLine('month', d(1, 3))).toBe(
      'Hôm nay 01/03 → 31/03/2029 · chỉ Thứ Hai → Thứ Bảy, bỏ Chủ Nhật 4, 11, 18, 25',
    );
    expect(switchLine('month', d(13, 3))).toBe(
      'Hôm nay 13/03 → 31/03/2029 · chỉ Thứ Hai → Thứ Bảy, bỏ Chủ Nhật 18, 25',
    );
    expect(switchLine('month', d(25, 3))).toMatch(/· chỉ Thứ Hai → Thứ Bảy, bỏ Chủ Nhật 25$/);
    expect(switchLine('month', d(26, 3))).toBe('Hôm nay 26/03 → 31/03/2029');
  });
});

describe('forecastView, the days under the two cards (mockup `#days`)', () => {
  const dates = (days: readonly ForecastDayView[]) => days.map((day) => formatDayMonth(day.date));
  const amounts = (days: readonly ForecastDayView[]) => days.map((day) => day.expected / MILLION);
  /** Each card of a day: its lịch, what it is, and for a lịch khác the day its number lies on. */
  const cards = (day: ForecastDayView) =>
    day.entries.map(({ appointment, role, carrier }) =>
      role === 'other' ? `${appointment.id} → ${formatDayMonth(carrier!.date)}` : appointment.id,
    );

  it('F01: the dải tuần has six columns, Monday → Saturday, and a card for each lịch', () => {
    const { weeks } = forecastView(DATA, ALL, 'week', FORECAST_TODAY);

    expect(weeks).toHaveLength(1);
    const { days, total, tag } = weeks[0]!;
    expect(dates(days)).toEqual(['12/03', '13/03', '14/03', '15/03', '16/03', '17/03']);
    // Monday 12/03 is gone by, `fc-14` with it; hôm nay is the column of 13/03.
    expect(days.map((day) => day.off)).toEqual(['past', null, null, null, null, null]);
    expect(days.map((day) => day.today)).toEqual([false, true, false, false, false, false]);
    // The five lịch mang số, each on its day; `fc-03`, `fc-04`, `fc-06` faded, `fc-08` thiếu.
    expect(amounts(days)).toEqual([0, 90, 200, 150, 120, 60]);
    expect(days.map(cards)).toEqual([
      [],
      ['fc-09'],
      ['fc-01', 'fc-06 → 20/03'],
      ['fc-02', 'fc-04 → 16/03'],
      ['fc-05', 'fc-08'],
      ['fc-03 → 15/03', 'fc-10'],
    ]);
    expect(days[4]!.entries.map((entry) => [entry.name, entry.role])).toEqual([
      ['KH 53', 'carrying'],
      ['KH 55', 'missing'],
    ]);
    expect(days.map((day) => day.missing)).toEqual([false, false, false, false, true, false]);
    expect([total, tag]).toEqual([620 * MILLION, 'week']);
  });

  // F15, F16: the list of one day is the column of that day.
  it.each(FORECAST_GOLDEN_CASES.filter((one) => one.view === 'day'))(
    '$id: the list of one day',
    ({ today, start, scope, expected }) => {
      const { days } = forecastView(DATA, scope, 'week', today).weeks[0]!;
      const day = days.find((one) => compareDates(one.date, start) === 0)!;
      const count = (role: string) => day.entries.filter((entry) => entry.role === role).length;
      const ofStage = (stage: string) =>
        day.entries
          .filter((entry) => entry.role === 'carrying' && entry.stage === stage)
          .reduce((sum, entry) => sum + entry.appointment.expectedCaseSize!, 0);

      expect({
        expected: day.expected,
        N1: ofStage('N1'),
        N2: ofStage('N2'),
        N3: ofStage('N3'),
        carrying: count('carrying'),
        missing: count('missing'),
        other: count('other'),
      }).toEqual(expected);
    },
  );

  it('F15: a lịch khác reads its own number and the one its customer counts at', () => {
    const day = forecastView(DATA, ALL, 'week', FORECAST_TODAY).weeks[0]!.days[2]!;
    const other = day.entries[1]!;

    expect([other.appointment.id, other.appointment.expectedCaseSize]).toEqual([
      'fc-06',
      200 * MILLION,
    ]);
    expect([other.carrier!.date, other.carrier!.expectedCaseSize]).toEqual([
      d(20, 3),
      250 * MILLION,
    ]);
  });

  it('F02: the lưới tháng runs from this week, a row a week, with no Sunday', () => {
    const { weeks } = forecastView(DATA, ALL, 'month', FORECAST_TODAY);

    // 18/03 and 25/03, the Sundays, have no cell.
    expect(weeks.map((week) => dates(week.days))).toEqual([
      ['12/03', '13/03', '14/03', '15/03', '16/03', '17/03'],
      ['19/03', '20/03', '21/03', '22/03', '23/03', '24/03'],
      ['26/03', '27/03', '28/03', '29/03', '30/03', '31/03'],
    ]);
    const days = weeks.flatMap((week) => week.days);
    expect(days.filter((day) => day.off).map((day) => [formatDayMonth(day.date), day.off])).toEqual(
      [['12/03', 'past']],
    );
    expect(weeks.map((week) => [week.total / MILLION, week.tag])).toEqual([
      [620, 'week'],
      [250, null],
      [550, null],
    ]);
    expect(weeks.map((week) => amounts(week.days))).toEqual([
      [0, 90, 200, 150, 120, 60],
      [0, 250, 0, 0, 0, 0],
      [0, 220, 130, 0, 160, 40],
    ]);
    // The orange dot: `fc-08` on 16/03, `fc-11` on 19/03.
    expect(dates(days.filter((day) => day.missing))).toEqual(['16/03', '19/03']);
    // The deepest cell is the day with the most (20/03, 250); a day with no number has no depth.
    const heat = (date: string) => days.find((day) => formatDayMonth(day.date) === date)!.heat;
    expect([heat('20/03'), heat('14/03'), heat('17/03'), heat('19/03'), heat('22/03')]).toEqual([
      5, 4, 2, 0, 0,
    ]);
  });

  it('ends the last week of the app on Friday 31/12/2100, on both sides of the switch', () => {
    const monday = calendarDate(2100, 12, 27);
    for (const mode of ['week', 'month'] as const) {
      const { weeks } = forecastView(DATA, ALL, mode, monday);
      expect(weeks.map((week) => week.days.map((day) => formatDayMonth(day.date)))).toEqual([
        ['27/12', '28/12', '29/12', '30/12', '31/12'],
      ]);
    }
  });

  it('strikes the days after the month in the lưới, never in the dải tuần', () => {
    // Monday 23/04: the second row is 30/04 → 05/05, of which April has the Monday alone.
    const { weeks } = forecastView(DATA, ALL, 'month', d(23, 4));
    expect(weeks.map((week) => week.tag)).toEqual(['week', 'after']);
    expect(weeks[1]!.days.map((day) => day.off)).toEqual([
      null,
      'after',
      'after',
      'after',
      'after',
      'after',
    ]);
    expect(amounts(weeks[1]!.days)).toEqual([100, 0, 0, 0, 0, 0]);

    // F27: the week of 30/04 runs to 05/05, and 02/05 is a day of it as any other.
    const [week] = forecastView(DATA, ALL, 'week', d(30, 4)).weeks;
    expect(week!.days.map((day) => day.off)).toEqual([null, null, null, null, null, null]);
    expect(amounts(week!.days)).toEqual([100, 0, 200, 0, 0, 0]);
  });

  it('F24, F25: on a Sunday both start at the week after, "tuần sau"', () => {
    const sunday = d(18, 3);
    const [week] = forecastView(DATA, ALL, 'week', sunday).weeks;
    expect([dates(week!.days)[0], week!.tag, week!.total]).toEqual([
      '19/03',
      'nextWeek',
      250 * MILLION,
    ]);
    expect(week!.days.every((day) => day.off === null && !day.today)).toBe(true);

    const rows = forecastView(DATA, ALL, 'month', sunday).weeks;
    expect(rows.map((row) => [dates(row.days)[0], row.tag])).toEqual([
      ['19/03', 'nextWeek'],
      ['26/03', null],
    ]);
  });

  it('is empty only when the range shown has no lịch either (the week may run past the month)', () => {
    // Monday 30/04 without `fc-28`: April has nothing left for An, the week has `fc-29` on 02/05.
    const data = {
      ...DATA,
      appointments: DATA.appointments.filter((appointment) => appointment.id !== 'fc-28'),
    };
    const an = (mode: 'week' | 'month') => forecastView(data, rm('re-an'), mode, d(30, 4));

    expect([an('week').empty, an('week').lead.carrying]).toEqual([false, 1]);
    expect(an('month').empty).toBe(true);
    expect(
      an('month')
        .weeks.flatMap((week) => week.days)
        .some((day) => day.entries.length),
    ).toBe(false);
  });
});

describe('the words of a day and of a lịch (mockup `stripCard`, `gridCard`, `dayHtml`)', () => {
  const { weeks } = forecastView(DATA, ALL, 'month', FORECAST_TODAY);
  const day = (date: number) =>
    weeks
      .flatMap((week) => week.days)
      .find((one) => one.date.day === date && one.date.month === 3)!;

  it('a day sums to its dự kiến, or says why it has none', () => {
    // 12/03 gone by; 14/03 200; 19/03 `fc-11` alone, thiếu case size; 22/03 nothing.
    expect([12, 14, 19, 22].map((date) => daySumText(day(date)))).toEqual([
      'đã qua',
      '200 tr',
      'chưa có số',
      '—',
    ]);
    const april = forecastView(DATA, ALL, 'month', d(23, 4)).weeks.at(-1)!.days.at(-1)!;
    expect(daySumText(april)).toBe('tháng 5');
  });

  it('names a month short in English: on a day after it, and by the teams with no KPI (Y13, T-659)', () => {
    const may = forecastView(DATA, ALL, 'month', d(23, 4)).weeks.at(-1)!.days.at(-1)!;
    const kpi = { kind: 'incomplete', missing: ['Team B'], setAt: 'team-b' } as const;
    setDataCurrency('VND', 'en');
    try {
      expect(daySumText(may)).toBe('May');
      expect(kpiMissingNote(kpi, FORECAST_TODAY)).toBe('Team B: no KPI set for Mar');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('a card reads its number, that it has none, or the day its customer counts at', () => {
    const [carrying, other] = day(14).entries;
    const missing = day(16).entries.find((entry) => entry.role === 'missing')!;

    expect([carrying, missing, other].map((entry) => cardDetail(entry!))).toEqual([
      '200 tr',
      'thiếu case size',
      'theo lịch T3 20/03',
    ]);
    expect([otherNote(carrying!), otherNote(other!)]).toEqual([null, 'tính ở T3 20/03: 250 tr']);
    expect([carrying, missing, other].map((entry) => inForecastNote(entry!))).toEqual([
      'tính ở ngày này',
      'chưa tính: thiếu case size',
      'không cộng: KH tính theo số ở lịch T3 20/03',
    ]);
  });
});

describe('forecastView, the bảng Team → RM (mockup `#table`)', () => {
  const golden = (id: string) => FORECAST_GOLDEN_CASES.find((one) => one.id === id)!.expected;
  const progress = (id: string) =>
    FORECAST_PROGRESS_GOLDEN_CASES.find((one) => one.id === id)!.expected;
  /** A row against its rows of mục 2.1 (the week, the month) and, when given, of mục 2.2. */
  const expectRow = (row: ForecastTableRow, week: string, month: string, kpi?: string) => {
    const { expected, N1, N2, N3 } = golden(week);
    expect([row.week, row.byStage, row.month, row.missing]).toEqual([
      expected,
      { N1, N2, N3 },
      golden(month).expected,
      golden(month).missing,
    ]);
    if (!kpi) return;
    const { achieved, forecastMonth, landing, target, percent } = progress(kpi);
    expect([row.achieved, row.month, row.landing, row.target]).toEqual([
      achieved,
      forecastMonth,
      landing,
      target,
    ]);
    expect(row.percent === null ? null : formatPercentage(row.percent)).toBe(percent);
  };
  const { table } = forecastView(DATA, ALL, 'week', FORECAST_TODAY);
  const [teamA, teamB] = table!.teams;

  it('F07, F08, F13, F14, F30, F31: a row a team, by name', () => {
    expect(table!.teams.map((team) => team.name)).toEqual(['Team A', 'Team B']);
    expectRow(teamA!, 'F07', 'F13', 'F30');
    expectRow(teamB!, 'F08', 'F14', 'F31');
  });

  it('F03 – F06, F09 – F12, F32, F33: under a team its RM by name, none with a KPI', () => {
    // Hà leads Team A and is no RM: no row.
    expect(table!.teams.map((team) => team.rms.map((one) => one.name))).toEqual([
      ['An', 'Bình'],
      ['Chi', 'Dũng'],
    ]);
    expectRow(teamA!.rms[0]!, 'F03', 'F09', 'F32');
    expectRow(teamA!.rms[1]!, 'F04', 'F10');
    expectRow(teamB!.rms[0]!, 'F05', 'F11');
    expectRow(teamB!.rms[1]!, 'F06', 'F12', 'F33');
    expect(teamB!.rms[1]!.achieved).toBe(-80 * MILLION);
  });

  it('F01, F02, F29: Tổng is the sum of the teams, each the sum of its RM (Kiểm cộng)', () => {
    expectRow(table!.total, 'F01', 'F02', 'F29');
    const keys = ['week', 'month', 'achieved', 'missing'] as const;
    const sum = (rows: readonly ForecastTableRow[], key: (typeof keys)[number]) =>
      rows.reduce((total, row) => total + row[key], 0);
    for (const key of keys) {
      expect(sum(table!.teams, key)).toBe(table!.total[key]);
      for (const team of table!.teams) expect(sum(team.rms, key)).toBe(team[key]);
    }
  });

  it('a team: that team alone, and Tổng is the team with its KPI', () => {
    const own = forecastView(DATA, TEAM_A, 'week', FORECAST_TODAY).table!;

    expect(own.teams.map((team) => team.id)).toEqual(['team-a']);
    expectRow(own.total, 'F07', 'F13', 'F30');
  });

  it('an RM has no table: its lịch to the end of the month, by day (mockup `rmTable`)', () => {
    const an = forecastView(DATA, rm('re-an'), 'week', FORECAST_TODAY);

    expect(an.table).toBeNull();
    // F09: three lịch mang số and `fc-03`, a lịch khác; `fc-22` is of a customer of Chi.
    expect(an.schedule.map((entry) => [entry.appointment.id, entry.role, entry.name])).toEqual([
      ['fc-01', 'carrying', 'KH 51'],
      ['fc-02', 'carrying', 'KH 52'],
      ['fc-03', 'other', 'KH 52'],
      ['fc-22', 'carrying', 'KH 66'],
    ]);
    expect(forecastView(DATA, ALL, 'week', FORECAST_TODAY).schedule).toEqual([]);
  });

  it('lists the lịch of the month one way, for the table of an RM and Lịch hẹn of the file', () => {
    for (const scope of [rm('re-an'), rm('re-chi'), ALL]) {
      const month = forecast(DATA, FORECAST_TODAY)(forecastMonth(FORECAST_TODAY), scope);
      const listed = scheduleOf(month, namedBy(DATA));
      expect(listed.length, JSON.stringify(scope)).toBe(
        month.carrying.length + month.missing.length + month.other.length,
      );
      expect(forecastSchedule(DATA, scope, FORECAST_TODAY)).toEqual(listed);
      if (scope.kind === 'rm')
        expect(forecastView(DATA, scope, 'week', FORECAST_TODAY).schedule).toEqual(listed);
    }
  });

  // Review notes, T-620: the names of the customers are read into their map once a run, not once
  // for each list of the view (the days, the lịch thiếu case size, the table of an RM).
  it('reads the name of a customer once a run, whatever it lists', () => {
    let reads = 0;
    const counted = DATA.customers.map((customer) =>
      Object.defineProperty({ ...customer }, 'name', {
        enumerable: true,
        get: () => {
          reads++;
          return customer.name;
        },
      }),
    );
    for (const scope of [ALL, TEAM_A, rm('re-an')]) {
      for (const mode of ['week', 'month'] as const) {
        reads = 0;
        const view = forecastView({ ...DATA, customers: counted }, scope, mode, FORECAST_TODAY);
        expect(reads, `${JSON.stringify(scope)} ${mode}`).toBe(counted.length);
        expect(view).toEqual(forecastView(DATA, scope, mode, FORECAST_TODAY));
      }
    }
  });
});

describe('forecastView, the lịch thiếu case size of the range shown (mockup `missHtml`)', () => {
  const ids = (mode: 'week' | 'month', data = DATA) =>
    forecastView(data, ALL, mode, FORECAST_TODAY).missing.map((entry) => entry.appointment.id);

  it('F01, F02: by day, each with the name of its customer', () => {
    expect([ids('week'), ids('month')]).toEqual([['fc-08'], ['fc-08', 'fc-11']]);
    expect(forecastView(DATA, ALL, 'week', FORECAST_TODAY).missing[0]!.name).toBe('KH 55');
  });

  it('F17, F18: one filled in is counted at once and leaves the list', () => {
    const at = '2029-03-13T03:00:00.000Z';
    const filled = {
      ...DATA,
      appointments: DATA.appointments.map((one) =>
        one.id === 'fc-08'
          ? { ...one, expectedCaseSize: 300 * MILLION, expectedCaseSizeAt: at }
          : one,
      ),
    };

    expect([ids('week', filled), ids('month', filled)]).toEqual([[], ['fc-11']]);
    const expected = (mode: 'week' | 'month') =>
      forecastView(filled, ALL, mode, FORECAST_TODAY).lead.expected / MILLION;
    expect([expected('week'), expected('month')]).toEqual([920, 1_720]);
    // Its toast: what was added and to whom, then the number of the side shown, as it is now.
    const toast = (mode: 'week' | 'month') =>
      filledToast(filled, ALL, forecastView(DATA, ALL, mode, FORECAST_TODAY), FORECAST_TODAY, {
        amount: 300 * MILLION,
        name: 'KH 55',
      });
    // The amount added in bold, as the mockup writes it (`<b class="num">`; review notes, T-620).
    expect(toast('week')).toEqual({
      text: ['Đã cộng ', { strong: '300 tr' }, ' của KH 55 vào Forecast'],
      detail: 'tuần này 920 tr',
    });
    expect(toast('month').detail).toBe('tháng này 1.72 tỷ');
  });

  it('F24: a toast on a Sunday names the week after', () => {
    const sunday = d(18, 3);
    const { detail } = filledToast(DATA, ALL, forecastView(DATA, ALL, 'week', sunday), sunday, {
      amount: MILLION,
      name: 'KH 1',
    });
    expect(detail).toMatch(/^tuần sau /);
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
    // The button "Đặt KPI" opens the first team short of its own.
    expect(kpi('F34')).toEqual({ kind: 'incomplete', missing: ['Team B'], setAt: 'team-b' });
    expect(kpi('F32')).toEqual({ kind: 'rm' });
    expect(kpi('F41')).toEqual({ kind: 'unset', missing: [], setAt: 'team-a' });
    // A team of its own without its KPI: "Chưa đặt KPI", as the month no team has one for.
    const teamB = forecastView(
      { ...DATA, teamTargets: TEAM_TARGETS_D.slice(0, 1) },
      { kind: 'team', teamId: 'team-b' },
      'month',
      FORECAST_TODAY,
    );
    expect(teamB.kpi).toEqual({ kind: 'unset', missing: [], setAt: 'team-b' });
  });

  // Teams made in an order other than their names': the table lists them by name, and so do the
  // teams short of their KPI and the one "Đặt KPI" opens.
  const unordered = (teamTargets: ForecastViewData['teamTargets']) =>
    forecastView(
      { ...DATA, teams: [TEAMS[1]!, TEAMS[0]!, { id: 'team-c', name: 'An Khang' }], teamTargets },
      ALL,
      'month',
      FORECAST_TODAY,
    ).kpi;

  it('names the teams short of their KPI by name, and "Đặt KPI" opens the first of them', () => {
    expect(unordered(TEAM_TARGETS_D.slice(0, 1))).toEqual({
      kind: 'incomplete',
      missing: ['An Khang', 'Team B'],
      setAt: 'team-c',
    });
    // No team has its own: "Đặt KPI tháng m" opens the first team of the table.
    expect(unordered([])).toEqual({ kind: 'unset', missing: [], setAt: 'team-c' });
  });

  it('says which teams are short of their KPI only when some team has its own', () => {
    expect(kpiMissingNote(unordered(TEAM_TARGETS_D.slice(0, 1)), FORECAST_TODAY)).toBe(
      'An Khang, Team B chưa đặt KPI tháng 3',
    );
    // No team has one: "Chưa đặt KPI" says it all, with no sentence missing its subject.
    expect(kpiMissingNote(unordered([]), FORECAST_TODAY)).toBeUndefined();
    expect(kpiMissingNote(progressView('F29').kpi, FORECAST_TODAY)).toBeUndefined();
    expect(kpiMissingNote(progressView('F32').kpi, FORECAST_TODAY)).toBeUndefined();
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

  // Each length is exact or it is not given, as every sum of money (`addMoney`). No dự kiến and no
  // KPI of the data is below 0 (a case size and a KPI tháng are above 0), so only a view made up
  // here has a length past a safe integer.
  const MAX = Number.MAX_SAFE_INTEGER;
  it.each([
    { length: 'the room to the KPI', achieved: 0, forecastMonth: -MAX, target: MAX },
    { length: 'the length after the mark', achieved: MAX, forecastMonth: 0, target: -MAX },
  ])('throws a RangeError when $length is past a safe integer', (figures) => {
    const view = progressView('F29');
    const made = { ...view, progress: { ...view.progress, ...figures } };
    expect(() => runwayBar(made)).toThrow(RangeError);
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

  it('opens it at the list of lịch thiếu case size, which the screen takes once', () => {
    openForecastAt('month');
    expect(takeMissingAsk()).toBe(false);
    openForecastAt('week', true);
    expect([forecastMode(), takeMissingAsk(), takeMissingAsk()]).toEqual(['week', true, false]);
  });

  // The screen may be the one shown (the viên "Lưu ý" is on every screen).
  it('tells a screen that is open, until it closes', () => {
    const told: string[] = [];
    const close = onForecastAsk(() => told.push(forecastMode()));

    openForecastAt('month');
    openForecastAt('week', true);
    close();
    openForecastAt('month');
    expect(told).toEqual(['month', 'week']);
    expect(takeMissingAsk()).toBe(false);
  });
});

// NEON-1842-1 (T-619): the link of a customer in the list of an RM, as a screen reader reads it.
describe('scheduleTells, the links of two lịch of one name in the list of an RM (DR6-184)', () => {
  const { weeks } = forecastView(DATA, ALL, 'month', FORECAST_TODAY);
  const base = weeks.flatMap((week) => week.days).flatMap((day) => day.entries)[0]!;
  const entry = (customerId: string, day: number, time: string | null): DayEntry => ({
    ...base,
    name: 'Trần Thị Hoa',
    appointment: { ...base.appointment, customerId, date: d(day, 3), time },
  });
  const codes = [
    { id: 'hoa', code: 'KH-0001' },
    { id: 'hoa-2', code: 'KH-0002' },
  ];
  const labels = (rows: DayEntry[]) => {
    const apart = namesApart(rows, (row) => row.name, scheduleTells(codes));
    return rows.map((row) => apartLabel(row.name, apart(row)));
  };

  it('tells them apart by their day, an hour with it', () => {
    expect(labels([entry('hoa', 14, '09:00'), entry('hoa', 16, null)])).toEqual([
      'Trần Thị Hoa · T4 14/03 · 09:00',
      'Trần Thị Hoa · T6 16/03',
    ]);
  });

  it('on one day, the hour tells them apart', () => {
    expect(labels([entry('hoa', 14, '09:00'), entry('hoa', 14, '14:30')])).toEqual([
      'Trần Thị Hoa · T4 14/03 · 09:00',
      'Trần Thị Hoa · T4 14/03 · 14:30',
    ]);
  });

  it('two namesakes at one day and hour: then their codes', () => {
    expect(labels([entry('hoa', 14, '09:00'), entry('hoa-2', 14, '09:00')])).toEqual([
      'Trần Thị Hoa · T4 14/03 · 09:00 · KH-0001',
      'Trần Thị Hoa · T4 14/03 · 09:00 · KH-0002',
    ]);
    // A name alone in the list reads as it is.
    expect(labels([entry('hoa', 14, '09:00')])).toEqual([undefined]);
  });
});
