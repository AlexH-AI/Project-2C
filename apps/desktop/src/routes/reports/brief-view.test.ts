import {
  calendarDate,
  customPeriod,
  periodOf,
  type Appointment,
  type CalendarDate,
  type Period,
  type Policy,
  type Scope,
  type StageTransition,
} from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { formatMessage } from '../../i18n';
import { en } from '../../i18n/en';
import { vi, type MessageKey } from '../../i18n/vi';
import { PEOPLE } from '../../../../../packages/domain/src/golden/metrics.fixture';
import {
  briefBars,
  briefGoal,
  briefHeadline,
  briefLead,
  briefMarkUnit,
  briefPageCount,
  briefTrend,
  briefWhen,
  comparedHeadline,
  comparedLine,
  comparedRange,
  figureChange,
  figureFormula,
  reportDefinitions,
} from './brief-view';
import { headlineFigures, ledgerRows, type HeadlineFigure, type LedgerData } from './ledger-view';

const d = calendarDate;
const M = 1_000_000;
/** Hôm nay of the mockup, a Tuesday. */
const TODAY = d(2026, 11, 10);
const NOVEMBER = periodOf('month', TODAY);
const ALL: Scope = { kind: 'all' };
const SAO_MAI: Scope = { kind: 'team', teamId: 'team-a' };
const HUNG_DONG: Scope = { kind: 'team', teamId: 'team-b' };
const AN: Scope = { kind: 'rm', rmId: 're-an' };

let made = 0;
/** A policy of an RM issued on a day, `fyp` millions; cancelled on `cancelled`. */
const policy = (
  rm: string,
  issued: CalendarDate,
  fyp: number,
  cancelled: CalendarDate | null = null,
): Policy => ({
  id: `hd-${++made}`,
  customerId: 'kh-1',
  rmId: rm,
  submittedDate: issued,
  submittedFyp: fyp * M,
  issuedDate: issued,
  issuedFyp: null,
  cancelledDate: cancelled,
});
/** A cuộc gặp chuyển RF of an RM: the meeting, met, and the change N3 → N2 it recorded. */
const rf = (rm: string, date: CalendarDate): [Appointment, StageTransition] => {
  const id = `lh-${++made}`;
  const appointment: Appointment = {
    id,
    customerId: 'kh-1',
    rmId: rm,
    coordinatorIds: [],
    date,
    status: 'MET',
    stageAfter: 'N2',
    expectedCaseSize: null,
    nextStep: null,
    note: '',
  };
  return [
    appointment,
    { id: `tr-${id}`, customerId: 'kh-1', from: 'N3', to: 'N2', date, appointmentId: id },
  ];
};
/** The first record of a scene: a customer added on 06/01/2025, so the months before have data. */
const START: StageTransition = {
  id: 'tr-start',
  customerId: 'kh-0',
  from: null,
  to: 'N4',
  date: d(2025, 1, 6),
  appointmentId: null,
};
/** Team A and B of the golden people, named as the teams of the mockup. */
const scene = (
  policies: Policy[],
  meetings: [Appointment, StageTransition][] = [],
): LedgerData => ({
  people: PEOPLE,
  teams: [
    { id: 'team-a', name: 'Sao Mai' },
    { id: 'team-b', name: 'Hừng Đông' },
  ],
  customers: [],
  policies,
  appointments: meetings.map(([appointment]) => appointment),
  transitions: [START, ...meetings.map(([, transition]) => transition)],
  teamTargets: [],
});
/** The scene with its records only: the first is the earliest of them. */
const recordsOnly = (data: LedgerData): LedgerData => ({
  ...data,
  transitions: data.transitions.filter((transition) => transition !== START),
});

const headlineOf = (data: LedgerData, period: Period, scope: Scope = ALL, today = TODAY) =>
  briefHeadline(data, period, today, headlineFigures(data, period, scope, today));
const leadOf = (data: LedgerData, period: Period, scope: Scope = ALL, today = TODAY) =>
  briefLead(data, period, scope, today, headlineFigures(data, period, scope, today));

/** 01/11 – 10/11: 1.38 tỷ issued by both teams; 01/10 – 10/10: `october` millions by An. */
const mtd = (october: number) =>
  scene([
    policy('re-an', d(2026, 11, 3), 800),
    policy('re-chi', d(2026, 11, 4), 580),
    policy('re-an', d(2026, 10, 2), october),
  ]);
/** Team Hừng Đông, the week of 26/10 – 01/11 (mockup): 60 tr issued, 100 tr cancelled. */
const HUNG_DONG_WEEK = periodOf('week', d(2026, 10, 26));
const hungDong = (more: Policy[] = []) =>
  scene([
    policy('re-chi', d(2026, 10, 5), 100, d(2026, 10, 28)),
    policy('re-dung', d(2026, 10, 29), 60),
    ...more,
  ]);

describe('briefHeadline: the sentence the report opens with', () => {
  it('against the period before: tăng, giảm or bằng, the change in money', () => {
    expect(headlineOf(mtd(1_330), NOVEMBER)).toEqual({
      text: 'Doanh số 1.38 tỷ, tăng 50 tr so với 01/10 – 10/10.',
      strong: ['1.38 tỷ', 'tăng 50 tr'],
      negative: false,
    });
    expect(headlineOf(mtd(1_430), NOVEMBER)).toEqual({
      text: 'Doanh số 1.38 tỷ, giảm 50 tr so với 01/10 – 10/10.',
      strong: ['1.38 tỷ', 'giảm 50 tr'],
      negative: false,
    });
    expect(headlineOf(mtd(1_380), NOVEMBER)).toEqual({
      text: 'Doanh số 1.38 tỷ, bằng 01/10 – 10/10.',
      strong: ['1.38 tỷ'],
      negative: false,
    });
    // A period over is set against the whole one before; on its last day it is not over (C10).
    expect(headlineOf(mtd(1_330), periodOf('month', d(2026, 10, 1))).text).toBe(
      'Doanh số 1.33 tỷ, tăng 1.33 tỷ so với cả Tháng 09/2026.',
    );
    expect(headlineOf(mtd(1_330), NOVEMBER, ALL, d(2026, 11, 30)).text).toBe(
      'Doanh số 1.38 tỷ, tăng 50 tr so với 01/10 – 30/10.',
    );
  });

  it('not compared: a custom range, or days before that start before the first record', () => {
    // Not bold: the table of forms of `#brief` (review of PR 1720).
    expect(headlineOf(mtd(1_330), customPeriod(d(2026, 11, 1), TODAY))).toEqual({
      text: 'Doanh số 1.38 tỷ.',
      strong: [],
      negative: false,
    });
    // The records start on 02/10/2026, after 01/10: 01/10 – 10/10 and September start before
    // the data, so neither is compared (review of PR 1720).
    const fromOctober = recordsOnly(mtd(1_330));
    expect(headlineOf(fromOctober, NOVEMBER).text).toBe('Doanh số 1.38 tỷ.');
    expect(headlineOf(fromOctober, periodOf('month', d(2026, 10, 1))).text).toBe(
      'Doanh số 1.33 tỷ.',
    );
    // A first record on 01/10 itself: 01/10 – 10/10 has data.
    const fromFirst = recordsOnly(
      scene([...mtd(1_330).policies.slice(0, 2), policy('re-an', d(2026, 10, 1), 1_330)]),
    );
    expect(headlineOf(fromFirst, NOVEMBER).text).toBe(
      'Doanh số 1.38 tỷ, tăng 50 tr so với 01/10 – 10/10.',
    );
  });

  it('Doanh số below 0: its own sentence, marked for red (Team Hừng Đông, mockup)', () => {
    expect(headlineOf(hungDong(), HUNG_DONG_WEEK, HUNG_DONG)).toEqual({
      text: 'Doanh số -40 tr: FYP hủy lớn hơn FYP phát hành.',
      strong: ['-40 tr'],
      negative: true,
    });
  });

  it('nothing issued or cancelled yet; a period not started', () => {
    const quiet = periodOf('week', d(2026, 11, 2));
    expect(headlineOf(hungDong(), quiet)).toEqual({
      text: 'Kỳ này chưa có hợp đồng phát hành.',
      strong: [],
      negative: false,
    });
    expect(headlineOf(hungDong(), periodOf('month', d(2026, 12, 1)))).toEqual({
      text: 'Kỳ chưa bắt đầu.',
      strong: [],
      negative: false,
    });
  });
});

describe('briefLead: the four short sentences under it', () => {
  // November to today: An 800 tr, Chi 580 tr issued, Bình's 50 tr of 15/10 cancelled on 05/11,
  // three cuộc gặp chuyển RF; 01/10 – 10/10: one policy, none cancelled. Chi's 500 tr of 20/11,
  // after today, would put Hừng Đông in front if it were counted (review of PR 1720).
  const november = scene(
    [
      policy('re-an', d(2026, 11, 3), 800),
      policy('re-chi', d(2026, 11, 4), 580),
      policy('re-binh', d(2026, 10, 15), 50, d(2026, 11, 5)),
      policy('re-an', d(2026, 10, 2), 400),
      policy('re-chi', d(2026, 11, 20), 500),
    ],
    [rf('re-an', d(2026, 11, 2)), rf('re-an', d(2026, 11, 3)), rf('re-chi', d(2026, 11, 4))],
  );

  it('in order: policies after cancelled, the team in front, Tỷ lệ hủy and its change, Tỷ lệ chốt', () => {
    expect(leadOf(november, NOVEMBER)).toEqual([
      '1 hợp đồng sau khi trừ 1 hợp đồng hủy.',
      'Sao Mai dẫn đầu với 750 tr.',
      'Tỷ lệ hủy 50%, tăng 50 điểm %.',
      'Tỷ lệ chốt 66.7%.',
    ]);
  });

  it('a team: its rank; an RM: no team sentence', () => {
    expect(leadOf(november, NOVEMBER, HUNG_DONG)).toEqual([
      '1 hợp đồng phát hành, không có hợp đồng hủy.',
      'Đứng thứ 2 / 2 về doanh số.',
      'Tỷ lệ hủy 0%.',
      'Tỷ lệ chốt 100%.',
    ]);
    // An: 0 of 1 cancelled against 0 of 1 before, so no change is said.
    expect(leadOf(november, NOVEMBER, AN)).toEqual([
      '1 hợp đồng phát hành, không có hợp đồng hủy.',
      'Tỷ lệ hủy 0%.',
      'Tỷ lệ chốt 50%.',
    ]);
  });

  it('Tổng số HĐ below 0; Tỷ lệ hủy over 100% with no period before to compare', () => {
    const more = [policy('re-chi', d(2026, 10, 6), 30, d(2026, 10, 30))];
    expect(leadOf(hungDong(more), HUNG_DONG_WEEK, HUNG_DONG)).toEqual([
      'Tổng số HĐ -1: 1 phát hành, 2 hủy.',
      'Đứng thứ 2 / 2 về doanh số.',
      'Tỷ lệ hủy 200%.',
    ]);
  });

  it('teams level in front are both named; cancelled with none issued has no Tỷ lệ hủy', () => {
    const level = scene([
      policy('re-an', d(2026, 11, 3), 580),
      policy('re-chi', d(2026, 11, 4), 580),
    ]);
    expect(leadOf(level, NOVEMBER)[1]).toBe('Sao Mai và Hừng Đông cùng dẫn đầu với 580 tr.');
    const cancelledOnly = scene([policy('re-an', d(2026, 10, 20), 50, d(2026, 11, 5))]);
    expect(leadOf(cancelledOnly, customPeriod(d(2026, 11, 1), TODAY))).toEqual([
      'Tổng số HĐ -1: 0 phát hành, 1 hủy.',
      'Tỷ lệ hủy không tính được ("—"): kỳ không có HĐ phát hành.',
    ]);
  });

  it('the change of Tỷ lệ hủy: up, down, none once it rounds to 0.0 points or without data before', () => {
    const headline = headlineFigures(november, NOVEMBER, ALL, TODAY)!;
    const cancelRate = (change: number, data = november) => {
      const figures = headline.figures.map((figure) =>
        figure.key === 'cancelRate' ? { ...figure, change } : figure,
      );
      return briefLead(data, NOVEMBER, ALL, TODAY, { ...headline, figures })[2];
    };
    expect(cancelRate(0.06)).toBe('Tỷ lệ hủy 50%, tăng 0.1 điểm %.');
    expect(cancelRate(-0.06)).toBe('Tỷ lệ hủy 50%, giảm 0.1 điểm %.');
    expect(cancelRate(0.04)).toBe('Tỷ lệ hủy 50%.');
    // The records start on 02/10/2026: 01/10 – 10/10 is not compared, as in the headline.
    expect(cancelRate(50, recordsOnly(november))).toBe('Tỷ lệ hủy 50%.');
  });

  it('issued and cancelled even out: a sentence with its numbers, not "chưa có" (review of PR 1720)', () => {
    const even = scene([
      policy('re-an', d(2026, 11, 3), 50),
      policy('re-binh', d(2026, 10, 20), 50, d(2026, 11, 5)),
    ]);
    expect(headlineOf(even, NOVEMBER).text).toBe('Doanh số 0 VNĐ, bằng 01/10 – 10/10.');
    expect(leadOf(even, NOVEMBER)[0]).toBe('0 hợp đồng sau khi trừ 1 hợp đồng hủy.');
  });

  it('a sentence without a number is left out: nothing at all leaves no lead', () => {
    expect(leadOf(scene([]), NOVEMBER)).toEqual([]);
    expect(leadOf(scene([]), NOVEMBER, SAO_MAI)).toEqual([]);
  });

  it('a period not started: when it starts, and what Sổ số still counts', () => {
    expect(leadOf(november, periodOf('month', d(2026, 12, 1)))).toEqual([
      'Tháng 12/2026 bắt đầu từ 01/12/2026. Doanh số và các chỉ số kết quả chưa có; lịch hẹn đã đặt trong kỳ vẫn đếm ở Sổ số.',
    ]);
  });
});

describe('comparedHeadline and figureChange: the four numbers of page 1', () => {
  // 01/11 – 10/11: 1.33 tỷ, 1 policy net, Tỷ lệ chốt 2 ÷ 3 RF, Tỷ lệ hủy 1 ÷ 2;
  // 01/10 – 10/10: 400 tr, 1 policy, no RF, none cancelled.
  const november = scene(
    [
      policy('re-an', d(2026, 11, 3), 800),
      policy('re-chi', d(2026, 11, 4), 580),
      policy('re-binh', d(2026, 10, 15), 50, d(2026, 11, 5)),
      policy('re-an', d(2026, 10, 2), 400),
    ],
    [rf('re-an', d(2026, 11, 2)), rf('re-an', d(2026, 11, 3)), rf('re-chi', d(2026, 11, 4))],
  );

  it('money and policies up or down, a rate in points; a rise of Tỷ lệ hủy is the worse', () => {
    const headline = headlineFigures(november, NOVEMBER, ALL, TODAY);
    expect(comparedHeadline(november, headline)).toBe(headline);
    expect(headline!.figures.map(figureChange)).toEqual([
      { tone: 'good', text: '▲ 930 tr' },
      { tone: 'same', text: '=' },
      null,
      { tone: 'bad', text: '▲ 50 điểm %' },
    ]);
  });

  it('each way of each number: down, a count, a rate, a fall of Tỷ lệ hủy, 0.0 points', () => {
    const change = (key: HeadlineFigure['key'], by: number) =>
      figureChange({ key, value: 0, formula: [0, 0], change: by });
    expect(change('revenue', -50 * M)).toEqual({ tone: 'bad', text: '▼ 50 tr' });
    expect(change('netCount', 3)).toEqual({ tone: 'good', text: '▲ 3' });
    expect(change('netCount', -3)).toEqual({ tone: 'bad', text: '▼ 3' });
    expect(change('closeRate', 12.5)).toEqual({ tone: 'good', text: '▲ 12.5 điểm %' });
    expect(change('closeRate', -12.5)).toEqual({ tone: 'bad', text: '▼ 12.5 điểm %' });
    expect(change('cancelRate', -2)).toEqual({ tone: 'good', text: '▼ 2 điểm %' });
    // A change of a rate that rounds to 0.0 points is none, as on the tiles (`rateTile`).
    expect(change('cancelRate', 0.04)).toEqual({ tone: 'same', text: '=' });
    expect(change('closeRate', -0.04)).toEqual({ tone: 'same', text: '=' });
  });

  it('each number worked out in the words of the tiles of Tổng quan', () => {
    expect(headlineFigures(november, NOVEMBER, ALL, TODAY)!.figures.map(figureFormula)).toEqual([
      'FYP phát hành 1.38 tỷ − FYP hủy 50 tr',
      '2 phát hành − 1 hủy',
      '2 HĐ phát hành ÷ 3 RF',
      '1 hủy ÷ 2 phát hành',
    ]);
  });

  it('the line under them: the days compared with, or why there are none', () => {
    const line = (period: Period, data = november, today = TODAY) =>
      comparedLine(
        comparedHeadline(data, headlineFigures(data, period, ALL, today))!,
        period,
        today,
      );
    expect(line(NOVEMBER)).toBe('Mức đổi so với 01/10 – 10/10');
    // On the last day of the period it is still in progress: compared with as many days, not whole.
    expect(line(NOVEMBER, november, d(2026, 11, 30))).toBe('Mức đổi so với 01/10 – 30/10');
    expect(line(periodOf('month', d(2026, 10, 1)))).toBe('Mức đổi so với cả Tháng 09/2026');
    expect(line(customPeriod(d(2026, 11, 1), TODAY))).toBe('Kỳ Tùy chọn không so với kỳ trước');
    expect(line(NOVEMBER, recordsOnly(november))).toBe(
      'Không so với kỳ trước: chưa có dữ liệu của kỳ đó',
    );
    // The days alone, for the cells of the Excel file (`summaryChange`); none when not compared.
    const range = (period: Period, data = november) =>
      comparedRange(
        comparedHeadline(data, headlineFigures(data, period, ALL, TODAY))!,
        period,
        TODAY,
      );
    expect(range(NOVEMBER)).toBe('01/10 – 10/10');
    expect(range(periodOf('month', d(2026, 10, 1)))).toBe('cả Tháng 09/2026');
    expect(range(NOVEMBER, recordsOnly(november))).toBeNull();
    expect(range(customPeriod(d(2026, 11, 1), TODAY))).toBeNull();
  });

  it('no change where the days before start before the first record, as the sentence (review of PR 1720)', () => {
    const fromOctober = recordsOnly(november);
    const headline = comparedHeadline(
      fromOctober,
      headlineFigures(fromOctober, NOVEMBER, ALL, TODAY),
    )!;
    expect(headline.compared).toBeNull();
    expect(headline.figures.map(figureChange)).toEqual([null, null, null, null]);
    expect(headline.figures[0]!.value).toBe(1_330 * M);
    expect(comparedHeadline(fromOctober, null)).toBeNull();
  });
});

describe('briefBars: Doanh số of each part, kept and cancelled', () => {
  const november = scene([
    policy('re-an', d(2026, 11, 3), 800),
    policy('re-chi', d(2026, 11, 4), 580),
    policy('re-binh', d(2026, 10, 15), 50, d(2026, 11, 5)),
  ]);
  const barsOf = (data: LedgerData, period: Period, scope: Scope) =>
    briefBars(ledgerRows(data, period, scope, TODAY), scope, period);

  it('Toàn bộ: the teams by name, on the scale of the largest FYP', () => {
    expect(barsOf(november, NOVEMBER, ALL)).toEqual({
      by: 'team',
      bars: [
        {
          key: 'team-b',
          name: 'Hừng Đông',
          revenue: 580 * M,
          kept: 580 * M,
          cut: 0,
          rest: 220 * M,
        },
        { key: 'team-a', name: 'Sao Mai', revenue: 750 * M, kept: 750 * M, cut: 50 * M, rest: 0 },
      ],
      more: null,
    });
  });

  it('a team: its RM with a policy, the most Doanh số first; below 0 all of it cancelled', () => {
    expect(barsOf(hungDong(), HUNG_DONG_WEEK, HUNG_DONG)).toMatchObject({
      by: 'rm',
      bars: [
        { name: 'Dũng', revenue: 60 * M, kept: 60 * M, cut: 0, rest: 40 * M },
        { name: 'Chi', revenue: -100 * M, kept: 0, cut: 100 * M, rest: 0 },
      ],
      more: null,
    });
  });

  it('a team of more than six RM: six bars, then how many more and where they are', () => {
    const extra = ['g', 'h', 'i', 'k', 'l', 'm'].map((id) => ({
      id: `re-${id}`,
      name: `RM ${id}`,
      role: 'RM' as const,
      teamId: 'team-b',
    }));
    const many = (sold: readonly string[]) => ({
      ...scene(sold.map((rm, index) => policy(rm, d(2026, 11, 2), 100 + index))),
      people: [...PEOPLE, ...extra],
    });
    const six = ['re-g', 're-h', 're-i', 're-k', 're-l', 're-m'];
    expect(barsOf(many(six), NOVEMBER, HUNG_DONG).more).toEqual({ count: 2, sold: false });
    const bars = barsOf(many([...six, 're-chi']), NOVEMBER, HUNG_DONG);
    expect(bars.bars.map((bar) => bar.name)).toEqual([
      'Chi',
      'RM m',
      'RM l',
      'RM k',
      'RM i',
      'RM h',
    ]);
    expect(bars.more).toEqual({ count: 2, sold: true });
  });

  it('before the period starts: no bar, and no RM said to be left out', () => {
    expect(barsOf(hungDong(), periodOf('month', d(2026, 12, 1)), HUNG_DONG)).toEqual({
      by: 'rm',
      bars: [],
      more: null,
    });
  });

  it('an RM: the marks begun, by week of a month', () => {
    const bars = barsOf(november, NOVEMBER, AN);
    expect(bars.by).toBe('week');
    expect(bars.bars.map((bar) => bar.revenue)).toEqual([0, 800 * M, 0]);
    expect(barsOf(november, periodOf('year', TODAY), AN).by).toBe('month');
  });
});

describe('briefGoal: the line of KPI tháng', () => {
  const targets = (a: number, b: number) => [
    { teamId: 'team-a', month: '2026-11', amount: a * M },
    { teamId: 'team-b', month: '2026-11', amount: b * M },
  ];
  const withTargets = (a: number, b: number) => ({
    ...scene([policy('re-an', d(2026, 11, 3), 800), policy('re-chi', d(2026, 11, 4), 580)]),
    teamTargets: targets(a, b),
  });
  const goalOf = (data: LedgerData, scope: Scope = ALL, today = TODAY, period = NOVEMBER) =>
    briefGoal(ledgerRows(data, period, scope, today).total, period, today);

  it('what is done of it: còn while the month runs, thiếu once over, vượt above it', () => {
    expect(goalOf(withTargets(1_000, 1_000))).toEqual({
      target: '2 tỷ',
      reached: '69%',
      share: 0.69,
      tail: 'còn 620 tr',
      bold: '620 tr',
      ok: false,
    });
    expect(goalOf(withTargets(1_000, 1_000), ALL, d(2026, 12, 2))?.tail).toBe('thiếu 620 tr');
    // At or above the KPI the whole tail is bold, the bar full (mockup `goalLine`).
    expect(goalOf(withTargets(1_000, 300))).toMatchObject({
      tail: 'vượt 80 tr',
      bold: 'vượt 80 tr',
      share: 1,
      ok: true,
    });
    expect(goalOf(withTargets(800, 580))).toMatchObject({
      tail: 'đúng KPI',
      bold: 'đúng KPI',
      share: 1,
      ok: true,
    });
    // Doanh số below 0: nothing done of it, the bar empty.
    const cancelled = scene([policy('re-an', d(2026, 10, 5), 100, d(2026, 11, 3))]);
    expect(goalOf({ ...cancelled, teamTargets: targets(1_000, 1_000) })).toMatchObject({
      reached: '0%',
      share: 0,
      tail: 'còn 2.1 tỷ',
      ok: false,
    });
    expect(goalOf(withTargets(1_000, 1_000), HUNG_DONG)?.reached).toBe('58%');
  });

  it('none for an RM, a month with no KPI of a team, another kind of period, before it starts', () => {
    const data = withTargets(1_000, 1_000);
    expect(goalOf(data, AN)).toBeNull();
    expect(goalOf({ ...data, teamTargets: data.teamTargets.slice(0, 1) })).toBeNull();
    expect(goalOf(data, ALL, TODAY, periodOf('week', TODAY))).toBeNull();
    expect(goalOf(data, ALL, d(2026, 10, 30))).toBeNull();
  });
});

describe('briefWhen: the days of the letterhead', () => {
  it('counted so far, the whole period once over, a day by its name, a period not started', () => {
    expect(briefWhen(NOVEMBER, TODAY)).toBe('01/11 – 10/11/2026 (MTD)');
    expect(briefWhen(periodOf('week', TODAY), TODAY)).toBe('09/11 – 10/11/2026 (tới hôm nay)');
    expect(briefWhen(periodOf('month', d(2026, 10, 1)), TODAY)).toBe('01/10 – 31/10/2026');
    expect(briefWhen(periodOf('day', TODAY), TODAY)).toBe('Thứ Ba 10/11/2026');
    expect(briefWhen(periodOf('month', d(2026, 12, 1)), TODAY)).toBe(
      '01/12 – 31/12/2026 · chưa bắt đầu',
    );
  });
});

describe('briefPageCount: the pages of Bản tin', () => {
  it('4 for Toàn bộ and a team, 3 for an RM once started; 1 alone before', () => {
    expect(briefPageCount(NOVEMBER, ALL, TODAY)).toBe(4);
    expect(briefPageCount(NOVEMBER, HUNG_DONG, TODAY)).toBe(4);
    expect(briefPageCount(NOVEMBER, AN, TODAY)).toBe(3);
    const future = periodOf('month', d(2026, 12, 1));
    expect(briefPageCount(future, ALL, TODAY)).toBe(1);
    expect(briefPageCount(future, HUNG_DONG, TODAY)).toBe(1);
    expect(briefPageCount(future, AN, TODAY)).toBe(1);
  });
});

describe('briefTrend: Xu hướng on the last page', () => {
  const history = scene([
    policy('re-an', d(2025, 2, 5), 200),
    policy('re-an', d(2026, 6, 10), 400),
    policy('re-an', d(2026, 10, 5), 500),
    policy('re-an', d(2026, 11, 3), 250),
  ]);

  it('null for a day, a custom range, or fewer than two periods (review of PR 1717)', () => {
    expect(briefTrend(history, periodOf('day', TODAY), ALL, TODAY)).toBeNull();
    expect(briefTrend(history, customPeriod(d(2026, 11, 1), TODAY), ALL, TODAY)).toBeNull();
    // Only November has data: trendRows returns one row, so Xu hướng is left out.
    const single = { ...scene([policy('re-an', d(2026, 11, 3), 100)]), transitions: [] };
    expect(briefTrend(single, NOVEMBER, ALL, TODAY)).toBeNull();
    expect(briefTrend({ ...scene([]), transitions: [] }, NOVEMBER, ALL, TODAY)).toBeNull();
  });

  it('six months scaled to the peak, the running month marked tới hôm nay', () => {
    const trend = briefTrend(history, NOVEMBER, ALL, TODAY)!;
    expect(trend.heading).toBe('Xu hướng 6 kỳ gần nhất');
    expect(trend.meta).toBe('Doanh số của từng tháng · Toàn bộ');
    expect(trend.chartLabel).toBe('Doanh số của 6 kỳ gần nhất');
    expect(trend.firstColumn).toBe('Tháng');
    expect(
      trend.columns.map((col) => [col.label, col.amount, col.share, col.current, col.untilToday]),
    ).toEqual([
      ['06/2026', '400 tr', 0.8, false, false],
      ['07/2026', '0 VNĐ', 0, false, false],
      ['08/2026', '0 VNĐ', 0, false, false],
      ['09/2026', '0 VNĐ', 0, false, false],
      ['10/2026', '500 tr', 1, false, false],
      ['11/2026', '250 tr', 0.5, true, true],
    ]);
    expect(trend.rows.at(-2)!.name).toBe('Tháng 10/2026');
    expect(trend.rows.at(-1)!.name).toBe('Tháng 11/2026 · tới hôm nay');
  });

  it('weeks use dd/mm – dd/mm, years use yyyy, and negative Doanh số has share 0 and negative true', () => {
    const neg = scene([
      policy('re-chi', d(2026, 10, 5), 100),
      policy('re-chi', d(2026, 10, 12), 200, d(2026, 11, 10)),
    ]);
    const week = briefTrend(neg, periodOf('week', TODAY), HUNG_DONG, TODAY)!;
    expect(week.firstColumn).toBe('Tuần');
    expect(week.meta).toBe('Doanh số của từng tuần · Team Hừng Đông');
    expect(week.columns.at(-1)).toMatchObject({
      label: '09/11 – 15/11',
      amount: '-200 tr',
      share: 0,
      rest: 1,
      current: true,
      untilToday: true,
      negative: true,
    });
    const year = briefTrend(history, periodOf('year', TODAY), AN, TODAY)!;
    expect(year.firstColumn).toBe('Năm');
    expect(year.columns.map((col) => col.label)).toEqual(['2025', '2026']);
  });
});

describe('reportDefinitions: shared definitions for page 4 and Excel', () => {
  it('lists the eight metrics in the order of the mockup', () => {
    const defs = reportDefinitions();
    expect(defs.map((item) => item.term)).toEqual([
      'Tổng số HĐ',
      'Doanh số',
      'Tỷ lệ hủy',
      'Tỷ lệ chốt',
      'Chuyển RF',
      'Case size',
      'KPI tháng',
      'Kỳ so sánh',
    ]);
    for (const item of defs) expect(item.body.length).toBeGreaterThan(10);
  });
});

describe('briefMarkUnit: the unit of a mark row on page 1', () => {
  it('day for a day or week, week for a month, month for a year, mark for a custom range', () => {
    expect(briefMarkUnit(periodOf('day', TODAY))).toBe('day');
    expect(briefMarkUnit(periodOf('week', TODAY))).toBe('day');
    expect(briefMarkUnit(NOVEMBER)).toBe('week');
    expect(briefMarkUnit(periodOf('year', TODAY))).toBe('month');
    expect(briefMarkUnit(customPeriod(d(2026, 11, 1), TODAY))).toBe('mark');
  });
});

describe('the English of Bản tin', () => {
  const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const keys = Object.keys(vi).filter(
    (key) => key.startsWith('reports.brief.') || key.startsWith('reports.def.'),
  ) as MessageKey[];

  it('has every sentence, with the very slots of the Vietnamese', () => {
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      const english = en[key];
      expect(english, key).toBeDefined();
      const forms = typeof english === 'string' ? [english] : [english!.one, english!.other];
      for (const form of forms) expect(slots(form), key).toEqual(slots(vi[key]));
    }
  });

  it('one policy or many', () => {
    const issued = en['reports.brief.issuedOnly']!;
    expect(formatMessage(issued, { count: 1 })).toBe('1 policy issued, none cancelled.');
    expect(formatMessage(issued, { count: 1_200 })).toBe('1,200 policies issued, none cancelled.');
  });
});
