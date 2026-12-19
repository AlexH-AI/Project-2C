import type { AppointmentRecord, CustomerRecord } from '@p2c/db';
import {
  byName,
  type CalendarDate,
  type Money,
  type Person,
  type Policy,
  type StageTransition,
} from '@p2c/domain';
import { describe, expect, it, vi } from 'vitest';
import { t } from '../../i18n';
import { namesApart } from '../../shell/name-mask';
import { formatAmount } from '../money-view';
import {
  POLICY_TELLS,
  ageOn,
  allowedStages,
  birthLabel,
  birthRead,
  birthSortKey,
  customerBoard,
  isLivePolicy,
  kanbanColumn,
  nextApart,
  parseBirthDate,
  parseRecordDate,
  profileBirth,
  profileSince,
  stageDirection,
  stageSince,
  type CustomerCard,
} from './customers-view';

const day = (month: number, dayOfMonth: number): CalendarDate => ({
  year: 2026,
  month,
  day: dayOfMonth,
});

const people: Person[] = [
  { id: 're1', name: 'Hoàng Nam', role: 'RM', teamId: 't1' },
  { id: 're2', name: 'Mai Phương', role: 'RM', teamId: 't2' },
];

const customer = (id: string, stage: CustomerRecord['stage'], rmId = 're1'): CustomerRecord => ({
  id,
  code: `K-${id}`,
  name: id,
  rmId,
  stage,
  birthDate: null,
  gender: null,
});

let seq = 0;
const move = (
  customerId: string,
  from: StageTransition['from'],
  to: StageTransition['to'],
  date: CalendarDate,
): StageTransition => ({ id: `tr${++seq}`, customerId, from, to, date, appointmentId: null });

const policy = (customerId: string): Policy => ({
  id: `p-${customerId}`,
  customerId,
  rmId: 're1',
  submittedDate: day(9, 1),
  submittedFyp: 10_000_000 as Policy['submittedFyp'],
  issuedDate: null,
  issuedFyp: null,
  cancelledDate: null,
});

const data = {
  customers: [
    customer('an', 'N4'),
    customer('binh', 'N4'),
    customer('chi', 'N2'),
    customer('dung', 'ON_HOLD'),
    customer('em', 'N4', 're2'),
  ],
  people,
  transitions: [
    move('an', null, 'N4', day(9, 1)),
    move('binh', null, 'N3', day(8, 1)),
    move('binh', 'N3', 'N4', day(9, 10)),
    move('chi', null, 'N2', day(7, 5)),
    move('dung', null, 'N3', day(6, 1)),
    move('dung', 'N3', 'ON_HOLD', day(6, 20)),
    move('em', null, 'N4', day(9, 12)),
  ],
  policies: [policy('chi'), policy('chi')],
};

describe('customerBoard', () => {
  it('puts each customer in the column of its stage, latest change first', () => {
    const board = customerBoard(data, { kind: 'all' });

    expect(board.open.N4.map((card) => card.customer.id)).toEqual(['em', 'binh', 'an']);
    expect(board.open.N3).toEqual([]);
    expect(board.open.N2.map((card) => card.customer.id)).toEqual(['chi']);
    expect(board.closed.ON_HOLD.map((card) => card.customer.id)).toEqual(['dung']);
    expect(board.closed.LOST).toEqual([]);
    expect(board).toMatchObject({ openCount: 4, closedCount: 1 });
  });

  it('orders the cards that entered the stage the same day by name', () => {
    const board = customerBoard(
      {
        ...data,
        customers: [customer('Bình', 'N3'), customer('An', 'N3')],
        transitions: [move('Bình', null, 'N3', day(9, 5)), move('An', null, 'N3', day(9, 5))],
      },
      { kind: 'all' },
    );
    expect(board.open.N3.map((card) => card.customer.name)).toEqual(['An', 'Bình']);
  });

  it('gives each card its RM, the day it entered the stage and its policy count', () => {
    const board = customerBoard(data, { kind: 'all' });

    expect(board.open.N4[1]).toMatchObject({ rm: people[0], since: day(9, 10), policies: 0 });
    expect(board.open.N2[0]).toMatchObject({ since: day(7, 5), policies: 2 });
  });

  // B2 (golden chi-so.md mục 4.4 point 10): "Đã có HĐ" counts the policies not cancelled, a
  // submitted one too; a customer whose every policy is cancelled has none.
  it('does not count a cancelled policy', () => {
    const cancelled = {
      ...policy('an'),
      issuedDate: day(9, 2),
      issuedFyp: 1,
      cancelledDate: day(9, 3),
    };
    const board = customerBoard(
      { ...data, policies: [policy('chi'), { ...cancelled, customerId: 'chi' }, cancelled] },
      { kind: 'all' },
    );
    expect(board.open.N2[0]).toMatchObject({ policies: 1 });
    expect(board.open.N4.find((card) => card.customer.id === 'an')).toMatchObject({ policies: 0 });
  });

  it('keeps only the customers of the RM in scope, through their team or directly', () => {
    const team = customerBoard(data, { kind: 'team', teamId: 't2' });
    expect(team.open.N4.map((card) => card.customer.id)).toEqual(['em']);
    expect(team).toMatchObject({ openCount: 1, closedCount: 0 });

    const rm = customerBoard(data, { kind: 'rm', rmId: 're1' });
    expect(rm.open.N4.map((card) => card.customer.id)).toEqual(['binh', 'an']);
  });

  // DR-17: the team's members are listed once per pass, not once per customer.
  it('reads the team of the scope once for the whole board', () => {
    const watched = [...people];
    const filter = vi.spyOn(watched, 'filter');
    const team = customerBoard({ ...data, people: watched }, { kind: 'team', teamId: 't2' });
    expect(team.open.N4.map((card) => card.customer.id)).toEqual(['em']);
    expect(filter).toHaveBeenCalledTimes(1);
  });

  it('counts the open customers of each RM in scope, leaving the closed ones out', () => {
    const board = customerBoard(data, { kind: 'all' });
    expect(board.openByRm).toEqual(
      new Map([
        ['re2', 1],
        ['re1', 3],
      ]),
    );
    expect(customerBoard(data, { kind: 'team', teamId: 't2' }).openByRm).toEqual(
      new Map([['re2', 1]]),
    );
  });

  // One rule for the kanban card, the profile's "từ …" and the 5d dialog (DR6-62).
  it('dates each card by stageSince', () => {
    const since = stageSince(data.transitions);
    const board = customerBoard(data, { kind: 'all' });
    const cards = [...Object.values(board.open), ...Object.values(board.closed)].flat();

    expect(cards).toHaveLength(data.customers.length);
    for (const card of cards) expect(card.since).toEqual(since.get(card.customer.id));
  });
});

describe("a customer's policies", () => {
  // One rule for every count of a customer's policies (T-582, mockup huy-hd.html #count).
  it('counts a policy submitted or issued, never one cancelled', () => {
    const issued = { ...policy('an'), issuedDate: day(9, 2), issuedFyp: 1 as Policy['issuedFyp'] };
    expect(isLivePolicy(policy('an'))).toBe(true);
    expect(isLivePolicy(issued)).toBe(true);
    expect(isLivePolicy({ ...issued, cancelledDate: day(9, 3) })).toBe(false);
  });

  // Two policies alike to their issue day: the issue FYP tells their buttons apart (NEON-1790-4).
  it('tells policies apart by their issue, then by its FYP', () => {
    const issued = (fyp: number) => ({
      ...policy('an'),
      issuedDate: day(9, 2),
      issuedFyp: fyp as Policy['issuedFyp'],
    });
    const rows = [issued(12_000_000), issued(9_000_000), policy('an')];
    expect(rows.map(namesApart(rows, () => 'HĐ', POLICY_TELLS))).toEqual([
      [t('policies.issuedOn', { date: '02/09/2026' }), formatAmount(12_000_000 as Money)],
      [t('policies.issuedOn', { date: '02/09/2026' }), formatAmount(9_000_000 as Money)],
      [''],
    ]);
  });

  // NEON-1790-5 (T-619): "Hẹn tiếp" of two appointments of one day and time, with no typed text.
  it('nextApart: tells "Hẹn tiếp" of two alike by their status, then their trigger', () => {
    const at = (id: string, extra: Partial<AppointmentRecord>): AppointmentRecord => ({
      id,
      customerId: 'an',
      rmId: 're1',
      coordinatorIds: [],
      date: day(9, 14),
      time: null,
      status: 'MET',
      triggerType: 'OTHER',
      triggerNote: 'Gặp anh An',
      stageAfter: null,
      expectedCaseSize: null,
      expectedCaseSizeAt: null,
      nextStep: null,
      note: '',
      rescheduledFromId: null,
      outcomeReviewerId: null,
      createdAt: '2026-09-01T02:00:00.000Z',
      ...extra,
    });
    const apart = (...rows: AppointmentRecord[]) => rows.map(nextApart(rows, day(9, 15)));
    expect(apart(at('a', { time: '09:00' }), at('b', {}))).toEqual([[], []]);
    expect(apart(at('a', { status: 'SCHEDULED' }), at('b', {}))).toEqual([
      ['Chưa ghi kết quả'],
      ['Đã gặp'],
    ]);
    expect(apart(at('a', {}), at('b', { triggerType: 'REFERRAL' }))).toEqual([
      ['Đã gặp', 'Khác'],
      ['Đã gặp', 'Giới thiệu từ KH'],
    ]);
  });
});

describe('stageSince', () => {
  it('gives each customer the day of its latest transition: the day it entered its stage', () => {
    expect(stageSince(data.transitions)).toEqual(
      new Map([
        ['an', day(9, 1)],
        ['binh', day(9, 10)],
        ['chi', day(7, 5)],
        ['dung', day(6, 20)],
        ['em', day(9, 12)],
      ]),
    );
    expect(stageSince([])).toEqual(new Map());
  });
});

// The profile's "từ …" and the 5d dialog's "hiện tại N2 từ …" (DR6-62, review of PR 644).
describe('profileSince', () => {
  it('is the day of the latest change, not of the first', () => {
    const changes = [move('k', null, 'N3', day(8, 1)), move('k', 'N3', 'N2', day(8, 12))];
    expect(profileSince('k', changes)).toEqual(day(8, 12));
    expect(profileSince('k', changes.slice(0, 1))).toEqual(day(8, 1));
  });

  it('is the day of reopening after a close', () => {
    const changes = [
      move('k', null, 'N3', day(5, 2)),
      move('k', 'N3', 'ON_HOLD', day(6, 3)),
      move('k', 'ON_HOLD', 'N3', day(6, 20)),
    ];
    expect(profileSince('k', changes)).toEqual(day(6, 20));
  });
});

// Mockup 5d: "Sau khi lưu: N2 → N3 · hạ nhóm"; N1 is closest to a contract.
describe('stageDirection', () => {
  it('lifts toward N1, lowers toward N4', () => {
    expect(stageDirection('N4', 'N3')).toBe('up');
    expect(stageDirection('N2', 'N1')).toBe('up');
    expect(stageDirection('N4', 'N1')).toBe('up');
    expect(stageDirection('N2', 'N3')).toBe('down');
    expect(stageDirection('N1', 'N4')).toBe('down');
  });

  it('says nothing of staying, closing, reopening or moving between closed stages', () => {
    expect(stageDirection('N3', 'N3')).toBeNull();
    expect(stageDirection('N2', 'ON_HOLD')).toBeNull();
    expect(stageDirection('N4', 'LOST')).toBeNull();
    expect(stageDirection('ON_HOLD', 'N3')).toBeNull();
    expect(stageDirection('ON_HOLD', 'LOST')).toBeNull();
  });
});

describe('kanbanColumn', () => {
  const cards = (count: number): CustomerCard[] =>
    Array.from({ length: count }, (_, i) => ({
      customer: customer(`c${i}`, 'N4'),
      rm: people[0],
      since: day(9, 1),
      policies: 0,
    }));

  it('shows the first six cards and counts the others in "+ n KH" (mockup customers.html)', () => {
    const eight = cards(8);
    expect(kanbanColumn(eight)).toEqual({ shown: eight.slice(0, 6), more: 2 });
  });

  it('counts none more when the column holds six cards or fewer', () => {
    const six = cards(6);
    expect(kanbanColumn(six)).toEqual({ shown: six, more: 0 });
    expect(kanbanColumn([])).toEqual({ shown: [], more: 0 });
  });

  // C1, mockup search-rm-team.html #customers: a match goes to the top of its column, one in
  // "+ n KH" too; the cards shown before keep their place after the matches, dimmed.
  it('lifts every match to the top while searching, the six shown before kept after them', () => {
    const ten = cards(10);
    expect(kanbanColumn(ten, new Set(['c2', 'c8', 'c9']))).toEqual({
      shown: [ten[2], ten[8], ten[9], ten[0], ten[1], ten[3], ten[4], ten[5]],
      more: 2,
      found: 3,
    });
  });

  it('keeps the column as it was for a search it has no match of, counting 0 found', () => {
    const eight = cards(8);
    expect(kanbanColumn(eight, new Set(['other']))).toEqual({
      shown: eight.slice(0, 6),
      more: 2,
      found: 0,
    });
  });

  it('shows a closed list to its own length', () => {
    const seven = cards(7);
    expect(kanbanColumn(seven, undefined, 5)).toEqual({ shown: seven.slice(0, 5), more: 2 });
    expect(kanbanColumn(seven, new Set(['c6']), 5)).toEqual({
      shown: [seven[6], ...seven.slice(0, 5)],
      more: 1,
      found: 1,
    });
  });
});

describe('birthLabel', () => {
  it('shows the year alone, or the full date', () => {
    expect(birthLabel({ year: 1984 })).toBe('1984');
    expect(birthLabel({ year: 1984, month: 3, day: 12 })).toBe('12/03/1984');
  });
});

// The line under the birth field of the customer dialog: the month named in English, as the
// other lines under a date field (golden so-va-tien-te.md §7); the field keeps dd/mm/yyyy.
describe('birthRead', () => {
  it('names the month in English, and writes the date in numbers in Vietnamese', () => {
    expect(birthRead({ year: 1984, month: 4, day: 3 }, 'en')).toBe('3 Apr 1984');
    expect(birthRead({ year: 1984, month: 4, day: 3 }, 'vi')).toBe('03/04/1984');
    expect(birthRead({ year: 1900, month: 12, day: 31 }, 'en')).toBe('31 Dec 1900');
  });
});

// The head of a profile is a place with room (golden so-va-tien-te.md §7; Owner G3, 19/12/2026):
// a full date as the line under the birth field reads it, a year alone as it is.
describe('profileBirth', () => {
  it('reads a full date as the dialog does, in either language', () => {
    expect(profileBirth({ year: 1984, month: 4, day: 3 }, 'en')).toBe('3 Apr 1984');
    expect(profileBirth({ year: 1984, month: 3, day: 12 }, 'vi')).toBe('12/03/1984');
  });

  it('keeps a year alone as the year, in either language', () => {
    expect(profileBirth({ year: 1984 }, 'en')).toBe('1984');
    expect(profileBirth({ year: 1984 }, 'vi')).toBe('1984');
  });
});

// DR-65: the "Ngày sinh" column sorts by this key, as DataTable sorts text, not by the label.
describe('birthSortKey', () => {
  it('sorts by the day of birth, a year alone ahead of the full dates in it', () => {
    const births = [
      { year: 1984, month: 3, day: 12 },
      { year: 2000 },
      { year: 1961, month: 1, day: 1 },
      { year: 1984 },
      { year: 1984, month: 11, day: 2 },
      { year: 1984, month: 3, day: 2 },
    ];

    const sorted = [...births].sort((a, b) => byName(birthSortKey(a), birthSortKey(b)));

    expect(sorted.map(birthLabel)).toEqual([
      '01/01/1961',
      '1984',
      '02/03/1984',
      '12/03/1984',
      '02/11/1984',
      '2000',
    ]);
  });
});

describe('ageOn', () => {
  it('counts full years from a full birth date', () => {
    const birth = { year: 1984, month: 3, day: 12 };
    expect(ageOn(birth, day(3, 11))).toBe(41);
    expect(ageOn(birth, day(3, 12))).toBe(42);
  });

  it('counts the age reached this year from a year alone', () => {
    expect(ageOn({ year: 1984 }, day(1, 1))).toBe(42);
  });
});

describe('parseBirthDate', () => {
  const today = day(9, 26);

  it('reads a year alone or a full date, and nothing as no birth date', () => {
    expect(parseBirthDate('1984', today)).toEqual({ ok: true, birth: { year: 1984 } });
    expect(parseBirthDate(' 12/3/1984 ', today)).toEqual({
      ok: true,
      birth: { year: 1984, month: 3, day: 12 },
    });
    expect(parseBirthDate('  ', today)).toEqual({ ok: true, birth: null });
    expect(parseBirthDate('26/09/2026', today)).toEqual({
      ok: true,
      birth: { year: 2026, month: 9, day: 26 },
    });
    // This year alone is no birth after today (DR6-62).
    expect(parseBirthDate('2026', today)).toEqual({ ok: true, birth: { year: 2026 } });
  });

  // DR6-110: as the other day fields, the text as normalizeText keeps it.
  it('reads a year or a date pasted with an invisible character; nothing to see is none', () => {
    expect(parseBirthDate('1984\u{200B}', today)).toEqual({ ok: true, birth: { year: 1984 } });
    expect(parseBirthDate('\u{2060}1984\u{85}', today)).toEqual({
      ok: true,
      birth: { year: 1984 },
    });
    expect(parseBirthDate('\u{FEFF}12/3/1984\u{7}', today)).toEqual({
      ok: true,
      birth: { year: 1984, month: 3, day: 12 },
    });
    expect(parseBirthDate('\u{200B}\u{85}', today)).toEqual({ ok: true, birth: null });
  });

  it('refuses a day that does not exist, a short year or a birth after today', () => {
    expect(parseBirthDate('31/02/1984', today)).toEqual({ ok: false, error: 'invalid-date' });
    expect(parseBirthDate('12/3/84', today)).toEqual({ ok: false, error: 'format' });
    expect(parseBirthDate('12/3', today)).toEqual({ ok: false, error: 'format' });
    expect(parseBirthDate('1899', today)).toEqual({ ok: false, error: 'year-out-of-range' });
    expect(parseBirthDate('2101', today)).toEqual({ ok: false, error: 'year-out-of-range' });
    expect(parseBirthDate('2027', today)).toEqual({ ok: false, error: 'future' });
    expect(parseBirthDate('27/09/2026', today)).toEqual({ ok: false, error: 'future' });
  });
});

describe('allowedStages', () => {
  it('lets an open customer move to any other stage', () => {
    expect(allowedStages('N2')).toEqual(['N4', 'N3', 'N1', 'ON_HOLD', 'LOST']);
  });

  it('reopens a closed customer only to N3, or moves it to the other closed stage', () => {
    expect(allowedStages('ON_HOLD')).toEqual(['N3', 'LOST']);
    expect(allowedStages('LOST')).toEqual(['N3', 'ON_HOLD']);
  });
});

describe('parseRecordDate', () => {
  const today = day(9, 26);

  it('reads a quick date up to today', () => {
    expect(parseRecordDate('26/9', today)).toEqual({ ok: true, date: today });
    expect(parseRecordDate('26/9\u{200B}', today)).toEqual({ ok: true, date: today });
    expect(parseRecordDate('01/01/2025', today)).toEqual({
      ok: true,
      date: { year: 2025, month: 1, day: 1 },
    });
  });

  it('refuses a day after today, typed in full or read into the current year', () => {
    // In early January, "28/12" means this year's 28/12: a record there would block every
    // stage change dated before it.
    expect(parseRecordDate('27/9', today)).toEqual({ ok: false, error: 'future' });
    expect(parseRecordDate('28/12/2026', today)).toEqual({ ok: false, error: 'future' });
    expect(parseRecordDate('31/02', today)).toEqual({ ok: false, error: 'invalid-date' });
  });
});
