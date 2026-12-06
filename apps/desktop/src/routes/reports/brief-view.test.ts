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
import { briefHeadline, briefLead } from './brief-view';
import { headlineFigures, type LedgerData } from './ledger-view';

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
  transitions: meetings.map(([, transition]) => transition),
  teamTargets: [],
});

const headlineOf = (data: LedgerData, period: Period, scope: Scope = ALL, today = TODAY) =>
  briefHeadline(headlineFigures(data, period, scope, today), period, today);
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
    expect(headlineOf(mtd(1_430), NOVEMBER).text).toBe(
      'Doanh số 1.38 tỷ, giảm 50 tr so với 01/10 – 10/10.',
    );
    expect(headlineOf(mtd(1_380), NOVEMBER)).toEqual({
      text: 'Doanh số 1.38 tỷ, bằng 01/10 – 10/10.',
      strong: ['1.38 tỷ'],
      negative: false,
    });
    // A period over is set against the whole one before.
    expect(headlineOf(mtd(1_330), periodOf('month', d(2026, 10, 1))).text).toBe(
      'Doanh số 1.33 tỷ, tăng 1.33 tỷ so với cả Tháng 09/2026.',
    );
  });

  it('not compared: a custom range has no period before', () => {
    expect(headlineOf(mtd(1_330), customPeriod(d(2026, 11, 1), TODAY))).toEqual({
      text: 'Doanh số 1.38 tỷ.',
      strong: ['1.38 tỷ'],
      negative: false,
    });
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
  // three cuộc gặp chuyển RF; 01/10 – 10/10: one policy, none cancelled.
  const november = scene(
    [
      policy('re-an', d(2026, 11, 3), 800),
      policy('re-chi', d(2026, 11, 4), 580),
      policy('re-binh', d(2026, 10, 15), 50, d(2026, 11, 5)),
      policy('re-an', d(2026, 10, 2), 400),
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

  it('Tỷ lệ hủy with no change is said without one', () => {
    // 1 of 3 cancelled against 1 of 3.
    const same = scene([
      ...[3, 4, 5].map((day) => policy('re-an', d(2026, 11, day), 10)),
      policy('re-an', d(2026, 10, 25), 10, d(2026, 11, 6)),
      ...[3, 4, 5].map((day) => policy('re-an', d(2026, 10, day), 10)),
      policy('re-an', d(2026, 9, 25), 10, d(2026, 10, 6)),
    ]);
    expect(leadOf(same, NOVEMBER, AN)).toContain('Tỷ lệ hủy 33.3%.');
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

describe('the English of Bản tin', () => {
  const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const keys = Object.keys(vi).filter((key) => key.startsWith('reports.brief.')) as MessageKey[];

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
