import {
  calendarDate,
  customPeriod,
  highlights,
  periodOf,
  type CalendarDate,
  type Highlight,
  type HighlightParams,
  type Period,
  type Scope,
} from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_TODAY,
  POLICIES_D,
  TEAM_TARGETS_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE, TEAMS } from '../../../../../packages/domain/src/golden/metrics.fixture';
import { en } from '../../i18n/en';
import { setDataCurrency } from '../../i18n/language';
import { vi } from '../../i18n/vi';
import { missingCaseSize } from '../../shell/heads-up';
import { highlightText, noHighlightText } from './highlight-text';

const d = (day: number, month: number): CalendarDate => calendarDate(2026, month, day);
const M = 1_000_000;
const NOV = periodOf('month', d(10, 11));
const TEAMS_3 = [
  { id: 't1', name: 'Sao Mai' },
  { id: 't2', name: 'Hừng Đông' },
  { id: 't3', name: 'Bình Minh' },
];
const RMS = [
  { id: 'r1', name: 'Hoàng Văn Tùng', role: 'RM', teamId: 't1' },
  { id: 'r2', name: 'Bùi Ngọc Trâm', role: 'RM', teamId: 't1' },
] as const;

/** The two lines of a sentence, as the table of spec §8 writes its samples: "main · sub". */
const say = (params: HighlightParams, period: Period = NOV): string => {
  const highlight: Highlight = { rule: 1, tone: 'danger', target: 'cancelledPolicies', params };
  const { main, sub } = highlightText(highlight, { period, teams: TEAMS_3, people: RMS });
  return `${main} | ${sub}`;
};

describe('highlightText: the samples of the table (spec Phase 6 §8)', () => {
  it('luật 1 and 7: Tỷ lệ hủy, its change, the division and the period before', () => {
    const rate = (numerator: number, denominator: number) => ({ numerator, denominator });
    expect(
      say({
        kind: 'cancelRate',
        rate: rate(1, 33),
        points: 100 / 33,
        cancelled: 1,
        issued: 33,
        previous: customPeriod(d(1, 10), d(10, 10)),
        wholePrevious: false,
        previousRate: rate(0, 30),
      }),
    ).toBe('Tỷ lệ hủy 3%, tăng 3 điểm % | 1 hủy ÷ 33 phát hành · 01/10 – 10/10 là 0%');
    expect(
      say(
        {
          kind: 'cancelRate',
          rate: rate(4, 74),
          points: 400 / 74 - 600 / 70,
          cancelled: 4,
          issued: 74,
          previous: periodOf('month', d(1, 9)),
          wholePrevious: true,
          previousRate: rate(6, 70),
        },
        periodOf('month', d(1, 10)),
      ),
    ).toBe('Tỷ lệ hủy 5.4%, giảm 3.2 điểm % | 4 hủy ÷ 74 phát hành · cả Tháng 09/2026 là 8.6%');
  });

  it('luật 1 and 7, boundary (a): a change of 0.95 is written "1 điểm %", either way', () => {
    // The threshold of `highlights` (D7a) says a change from 0.95 on, rounded to one decimal:
    // the sentence rounds the same way, so the smallest change it ever writes is "1".
    const few = { numerator: 1, denominator: 16 }; // 6.25%
    const many = { numerator: 45, denominator: 625 }; // 7.2%
    // In one division of whole numbers, as `metricDeltas` takes it: exactly 0.95, or -0.95.
    const between = (now: typeof few, before: typeof few) =>
      ((now.numerator * before.denominator - before.numerator * now.denominator) * 100) /
      (now.denominator * before.denominator);
    expect(between(many, few)).toBe(0.95);
    const main = (now: typeof few, before: typeof few) =>
      say({
        kind: 'cancelRate',
        rate: now,
        points: between(now, before),
        cancelled: now.numerator,
        issued: now.denominator,
        previous: customPeriod(d(1, 10), d(10, 10)),
        wholePrevious: false,
        previousRate: before,
      }).split(' | ')[0];
    expect(main(many, few)).toBe('Tỷ lệ hủy 7.2%, tăng 1 điểm %');
    expect(main(few, many)).toBe('Tỷ lệ hủy 6.3%, giảm 1 điểm %');
  });

  it('luật 1 and 7: the days before of another year carry their year; a week, a day', () => {
    const before = (previous: Period, wholePrevious: boolean) =>
      say({
        kind: 'cancelRate',
        rate: { numerator: 1, denominator: 4 },
        points: 25,
        cancelled: 1,
        issued: 4,
        previous,
        wholePrevious,
        previousRate: { numerator: 0, denominator: 4 },
      }).split(' · ')[1];
    const lastYear = customPeriod(calendarDate(2025, 1, 1), calendarDate(2025, 11, 10));
    expect(before(lastYear, false)).toBe('01/01 – 10/11/2025 là 0%');
    expect(before(customPeriod(d(9, 11), d(9, 11)), false)).toBe('09/11 là 0%');
    expect(before(periodOf('week', d(2, 11)), true)).toBe('cả Tuần 02/11 – 08/11/2026 là 0%');
    // A day by its weekday, as the lead number names the period before (`periodLongName`).
    expect(before(periodOf('day', d(9, 11)), true)).toBe('cả Thứ Hai 09/11/2026 là 0%');
    expect(before(periodOf('year', calendarDate(2025, 1, 1)), true)).toBe('cả Năm 2025 là 0%');
  });

  it('luật 1, the variant: policies cancelled and none issued', () => {
    expect(say({ kind: 'cancelledOnly', cancelled: 1, revenue: -50 * M })).toBe(
      '1 HĐ hủy, kỳ này chưa có HĐ phát hành | Tỷ lệ hủy không tính được ("—") · Doanh số -50 tr',
    );
  });

  it('luật 2: who has most, by name; an RM, or no one to name: what to do', () => {
    const top = [
      { id: 't1', count: 5 },
      { id: 't2', count: 4 },
      { id: 't3', count: 3 },
    ];
    expect(say({ kind: 'unrecorded', count: 12, by: 'team', top })).toBe(
      '12 buổi hẹn đã qua chưa ghi kết quả | Sao Mai 5 · Hừng Đông 4 · Bình Minh 3',
    );
    const rms = [
      { id: 'r2', count: 1_200 },
      { id: 'r1', count: 34 },
    ];
    expect(say({ kind: 'unrecorded', count: 1_234, by: 'rm', top: rms })).toBe(
      '1,234 buổi hẹn đã qua chưa ghi kết quả | Bùi Ngọc Trâm 1,200 · Hoàng Văn Tùng 34',
    );
    const todo = '1 buổi hẹn đã qua chưa ghi kết quả | Ghi kết quả để chỉ số của kỳ đủ';
    expect(say({ kind: 'unrecorded', count: 1, by: null, top: [] })).toBe(todo);
    expect(say({ kind: 'unrecorded', count: 1, by: 'team', top: [] })).toBe(todo);
  });

  it('luật 3: the lịch thiếu case size of this week, or of the next on a Sunday', () => {
    const sub = 'Chưa tính vào Forecast · điền case size dự kiến để tính';
    expect(say({ kind: 'missingCaseSize', count: 2, nextWeek: false })).toBe(
      `2 lịch hẹn tuần này thiếu case size | ${sub}`,
    );
    expect(say({ kind: 'missingCaseSize', count: 2, nextWeek: true })).toBe(
      `2 lịch hẹn tuần sau thiếu case size | ${sub}`,
    );
  });

  it('luật 4, a month in progress: đã đạt, về đích and what is short or over', () => {
    const progress = (achieved: number, target: number, landing: number) =>
      say({
        kind: 'targetProgress',
        achieved: achieved * M,
        target: target * M,
        percent: Math.max(0, (achieved * 100) / target),
        landing: landing * M,
        gap: (landing - target) * M,
      });
    expect(progress(1_380, 3_000, 2_700)).toBe(
      'Đã đạt 46% mục tiêu tháng | 1.38 tỷ / 3 tỷ · dự kiến về đích 2.7 tỷ, còn thiếu 300 tr',
    );
    expect(progress(620, 1_100, 1_230)).toBe(
      'Đã đạt 56.4% mục tiêu tháng | 620 tr / 1.1 tỷ · dự kiến về đích 1.23 tỷ, vượt 130 tr',
    );
    expect(progress(620, 1_100, 1_100)).toBe(
      'Đã đạt 56.4% mục tiêu tháng | 620 tr / 1.1 tỷ · dự kiến về đích 1.1 tỷ',
    );
    // Điều kiện biên (b).
    expect(progress(-50, 1_100, -50)).toBe(
      'Đã đạt 0% mục tiêu tháng | -50 tr / 1.1 tỷ · dự kiến về đích -50 tr, còn thiếu 1.15 tỷ',
    );
  });

  it('luật 4, điều kiện biên (c): at the target, past it, and a month over', () => {
    const reached = (achieved: number, over: boolean) =>
      say({
        kind: 'targetReached',
        achieved: achieved * M,
        target: 1_100 * M,
        over,
        landing: 1_760 * M,
      });
    expect(reached(1_150, true)).toBe(
      'Đã vượt mục tiêu tháng: 1.15 tỷ / 1.1 tỷ | Dự kiến về đích 1.76 tỷ',
    );
    expect(reached(1_100, false)).toBe(
      'Đã đạt mục tiêu tháng: 1.1 tỷ / 1.1 tỷ | Dự kiến về đích 1.76 tỷ',
    );
    const result = (achieved: number) =>
      say({
        kind: 'targetResult',
        achieved: achieved * M,
        target: 3_000 * M,
        percent: (achieved * 100) / 3_000,
        gap: (achieved - 3_000) * M,
      });
    expect(result(3_270)).toBe('Đã đạt 109% mục tiêu tháng | 3.27 tỷ / 3 tỷ · vượt 270 tr');
    expect(result(2_400)).toBe('Đã đạt 80% mục tiêu tháng | 2.4 tỷ / 3 tỷ · thiếu 600 tr');
    expect(result(3_000)).toBe('Đã đạt 100% mục tiêu tháng | 3 tỷ / 3 tỷ');
  });

  it('luật 5: Forecast tuần, to its Saturday; from its Monday on a Sunday', () => {
    const week = (range: Period, nextWeek: boolean) =>
      say({ kind: 'weekForecast', expected: 555 * M, count: 17, week: range, nextWeek });
    expect(week(customPeriod(d(10, 11), d(14, 11)), false)).toBe(
      'Tuần này dự kiến 555 tr | 17 lịch có case size, từ hôm nay tới Thứ Bảy 14/11',
    );
    expect(week(customPeriod(d(16, 11), d(21, 11)), true)).toBe(
      'Tuần sau dự kiến 555 tr | 17 lịch có case size, từ Thứ Hai 16/11 tới Thứ Bảy 21/11',
    );
  });

  it('luật 6: the team in front, those level, and the rank of a team', () => {
    const lead = (teamIds: string[], share: number | null, closeRate = null) =>
      say({ kind: 'teamLead', teamIds, revenue: 620 * M, share, closeRate });
    expect(
      say({
        kind: 'teamLead',
        teamIds: ['t1'],
        revenue: 620 * M,
        share: 62_000 / 1_380,
        closeRate: { numerator: 15, denominator: 29 },
      }),
    ).toBe('Sao Mai dẫn đầu doanh số: 620 tr | 44.9% doanh số toàn bộ · Tỷ lệ chốt 51.7%');
    expect(lead(['t1'], null)).toBe('Sao Mai dẫn đầu doanh số: 620 tr | Tỷ lệ chốt —');
    expect(lead(['t1', 't2'], 40)).toBe(
      'Sao Mai và Hừng Đông cùng dẫn đầu doanh số: 620 tr | 40% doanh số toàn bộ',
    );
    expect(lead(['t1', 't2', 't3'], 33.33)).toBe(
      'Sao Mai, Hừng Đông và Bình Minh cùng dẫn đầu doanh số: 620 tr | 33.3% doanh số toàn bộ',
    );
    const rank = (revenue: number, share: number | null) =>
      say({ kind: 'teamRank', teamId: 't1', rank: 1, teams: 3, revenue: revenue * M, share });
    expect(rank(620, 62_000 / 1_380)).toBe(
      'Sao Mai đứng thứ 1 / 3 về doanh số | 620 tr · 44.9% doanh số toàn bộ',
    );
    expect(rank(-50, null)).toBe('Sao Mai đứng thứ 1 / 3 về doanh số | -50 tr');
  });

  it('a team or RM that is gone has no name: the sentence leaves no gap where it was', () => {
    const top = [
      { id: 't1', count: 5 },
      { id: 'gone', count: 4 },
      { id: 't3', count: 3 },
    ];
    // A count alone names no one: it is not listed, and with no one left the line says what to do.
    expect(say({ kind: 'unrecorded', count: 12, by: 'team', top })).toBe(
      '12 buổi hẹn đã qua chưa ghi kết quả | Sao Mai 5 · Bình Minh 3',
    );
    expect(say({ kind: 'unrecorded', count: 4, by: 'rm', top: top.slice(1, 2) })).toBe(
      '4 buổi hẹn đã qua chưa ghi kết quả | Ghi kết quả để chỉ số của kỳ đủ',
    );
    const lead = (teamIds: string[]) =>
      say({ kind: 'teamLead', teamIds, revenue: 620 * M, share: 40, closeRate: null });
    expect(lead(['gone'])).toBe('Doanh số dẫn đầu: 620 tr | 40% doanh số toàn bộ · Tỷ lệ chốt —');
    expect(lead(['gone', 'lost'])).toBe('Doanh số dẫn đầu: 620 tr | 40% doanh số toàn bộ');
    // Level with a team that is gone: the one name left reads as one team in front.
    expect(lead(['gone', 't2'])).toBe('Hừng Đông dẫn đầu doanh số: 620 tr | 40% doanh số toàn bộ');
    expect(
      say({ kind: 'teamRank', teamId: 'gone', rank: 2, teams: 3, revenue: 450 * M, share: null }),
    ).toBe('Đứng thứ 2 / 3 về doanh số | 450 tr');
  });

  it('in English too, one name left of several level reads as one team', () => {
    setDataCurrency('VND', 'en');
    try {
      const lead = (teamIds: string[]) =>
        say({ kind: 'teamLead', teamIds, revenue: 620 * M, share: 40, closeRate: null });
      expect(lead(['gone', 't2'])).toBe(
        'Hừng Đông leads on Total FYP: 620 Mil | 40% of the Total FYP of all',
      );
      expect(lead(['gone', 't2', 't3', 'lost'])).toBe(
        'Hừng Đông and Bình Minh lead on Total FYP together: 620 Mil | 40% of the Total FYP of all',
      );
      expect(lead(['gone', 'lost'])).toBe(
        'Leading Total FYP: 620 Mil | 40% of the Total FYP of all',
      );
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('luật 6 may have no line under it: teams level, no Doanh số of the whole to share', () => {
    const highlight: Highlight = {
      rule: 6,
      tone: 'accent',
      target: 'teamReport',
      params: {
        kind: 'teamLead',
        teamIds: ['t1', 't2'],
        revenue: 100 * M,
        share: null,
        closeRate: null,
      },
    };
    expect(highlightText(highlight, { period: NOV, teams: TEAMS_3, people: RMS })).toEqual({
      main: 'Sao Mai và Hừng Đông cùng dẫn đầu doanh số: 100 tr',
      sub: '',
    });
  });

  it('no rule matches: one line', () => {
    expect(noHighlightText()).toBe('Kỳ này không có điểm nào cần lưu ý');
  });
});

describe('Điểm nhấn on the data of golden D', () => {
  const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
  const data = {
    people: PEOPLE,
    teams: TEAMS,
    customers,
    appointments: APPOINTMENT_ROWS_D.filter(
      (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
    ).map((row) => row.appointment),
    policies: POLICIES_D,
    transitions: [],
    targets: TEAM_TARGETS_D,
  };
  const scopes: Scope[] = [
    { kind: 'all' },
    { kind: 'team', teamId: 'team-a' },
    { kind: 'team', teamId: 'team-b' },
    ...PEOPLE.map((person) => ({ kind: 'rm', rmId: person.id }) as const),
  ];

  // Tuesday 13/03/2029, and the Sunday after: Forecast tuần is then the week after.
  it.each([FORECAST_TODAY, calendarDate(2029, 3, 18)])(
    'luật 3 counts what "Lưu ý" counts, for every góc nhìn (hôm nay %o)',
    (today) => {
      const counts = scopes.map((scope) => {
        const list = highlights(data, periodOf('month', today), scope, today) ?? [];
        const params = list.find((one) => one.rule === 3)?.params;
        return params?.kind === 'missingCaseSize' ? params.count : 0;
      });
      expect(counts).toEqual(scopes.map((scope) => missingCaseSize(data, scope, today).count));
      expect(counts.some((count) => count > 0)).toBe(true);
    },
  );

  // The numbers of F01 (tuần 620, 5 lịch mang số, 1 lịch thiếu) and F29 (đã đạt 1,300, về đích 2,720).
  it('writes the four sentences of the whole, Tháng 03/2029', () => {
    const view = { period: periodOf('month', FORECAST_TODAY), teams: TEAMS, people: PEOPLE };
    const list = highlights(data, view.period, { kind: 'all' }, FORECAST_TODAY) ?? [];
    expect(list.map((one) => highlightText(one, view))).toEqual([
      { main: '1 buổi hẹn đã qua chưa ghi kết quả', sub: 'Team B 1' },
      {
        main: '1 lịch hẹn tuần này thiếu case size',
        sub: 'Chưa tính vào Forecast · điền case size dự kiến để tính',
      },
      {
        main: 'Đã đạt 43.3% mục tiêu tháng',
        sub: '1.3 tỷ / 3 tỷ · dự kiến về đích 2.72 tỷ, còn thiếu 280 tr',
      },
      {
        main: 'Tuần này dự kiến 620 tr',
        sub: '5 lịch có case size, từ hôm nay tới Thứ Bảy 17/03',
      },
    ]);
  });
});

describe('the keys of Điểm nhấn', () => {
  it('each has its English', () => {
    const keys = Object.keys(vi).filter((key) => key.startsWith('highlights.'));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter((key) => !Object.hasOwn(en, key))).toEqual([]);
  });
});
