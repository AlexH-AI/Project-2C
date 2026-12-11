import { createTeam, DbError, openDatabase, setTeamTarget, type PersonUsage } from '@p2c/db';
import { customPeriod, type Money, type Person, type Policy, type Team } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_TODAY,
  POLICIES_D,
} from '../../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE } from '../../../../../packages/domain/src/golden/metrics.fixture';
import { setDataCurrency } from '../../i18n/language';
import { maskName } from '../../shell/name-mask';
import { readMoney } from '../money-view';
import {
  groupByTeam,
  inUseHelp,
  retriesDelete,
  staffMetrics,
  targetCap,
  targetCapMessage,
  targetChange,
  targetField,
  targetRead,
  teamBrief,
} from './team-view';

const SAO_MAI: Team = { id: 't1', name: 'Sao Mai' };
const BINH_MINH: Team = { id: 't2', name: 'Bình Minh' };

const person = (id: string, role: Person['role'], teamId: string | null): Person => ({
  id,
  name: id,
  role,
  teamId,
});

describe('groupByTeam', () => {
  it('puts each person under their team and the ones without a team under shared support', () => {
    const people = [
      person('re1', 'RM', 't1'),
      person('is', 'IS', null),
      person('tl1', 'TL', 't1'),
      person('re2', 'RM', 't1'),
      person('bd', 'BD', 't2'),
    ];

    const view = groupByTeam([SAO_MAI, BINH_MINH], people);

    expect(view.teams.map((entry) => [entry.team.name, entry.reps.map((p) => p.id)])).toEqual([
      ['Sao Mai', ['re1', 're2']],
      ['Bình Minh', []],
    ]);
    expect(view.teams[0]).toMatchObject({ tl: 1, rm: 2 });
    expect(view.teams[1]).toMatchObject({ tl: 0, rm: 0 });
    expect(view.shared.map((p) => p.id)).toEqual(['is']);
  });

  it('gives the TL of each team: the one, none, or the first by name of several', () => {
    const view = groupByTeam(
      [SAO_MAI, BINH_MINH, { id: 't3', name: 'Hừng Đông' }],
      [
        person('tl1', 'TL', 't1'),
        person('re1', 'RM', 't1'),
        person('re2', 'RM', 't2'),
        person('tlA', 'TL', 't3'),
        person('tlB', 'TL', 't3'),
      ],
    );

    expect(view.teams.map((entry) => entry.lead?.id)).toEqual(['tl1', undefined, 'tlA']);
    expect(view.teams[2]).toMatchObject({ tl: 2, reps: [] });
  });

  it('keeps an empty team', () => {
    const view = groupByTeam([SAO_MAI], []);

    expect(view.teams).toEqual([{ team: SAO_MAI, lead: undefined, reps: [], tl: 0, rm: 0 }]);
    expect(view.shared).toEqual([]);
  });
});

const TODAY = { year: 2026, month: 9, day: 28 };
const day = (month: number, date: number, year = 2026) => ({ year, month, day: date });

const records = {
  customers: [
    { id: 'c1', rmId: 're1', stage: 'N4' as const },
    { id: 'c2', rmId: 're1', stage: 'N1' as const },
    { id: 'c3', rmId: 're1', stage: 'LOST' as const },
    { id: 'c4', rmId: 're2', stage: 'ON_HOLD' as const },
  ],
  appointments: [
    // 30 days back from 28/09 start on 30/08; later dates are still to come.
    { rmId: 're1', coordinatorIds: ['tl1'], date: day(8, 30), outcomeReviewerId: null },
    { rmId: 're1', coordinatorIds: [], date: day(9, 28), outcomeReviewerId: null },
    { rmId: 're1', coordinatorIds: ['tl1', 'is'], date: day(8, 29), outcomeReviewerId: null },
    { rmId: 're1', coordinatorIds: [], date: day(9, 29), outcomeReviewerId: null },
    { rmId: 're2', coordinatorIds: ['re1'], date: day(9, 1), outcomeReviewerId: null },
  ],
  policies: [
    { rmId: 're1', issuedDate: day(1, 1) },
    { rmId: 're1', issuedDate: day(12, 31, 2025) },
    { rmId: 're1', issuedDate: null },
    { rmId: 're2', issuedDate: day(6, 15) },
  ],
};

describe('staffMetrics', () => {
  it('counts open customers, appointments of the last 30 days and policies issued this year', () => {
    const people = [
      person('re1', 'RM', 't1'),
      person('re2', 'RM', 't1'),
      person('tl1', 'TL', 't1'),
    ];

    const metrics = staffMetrics(people, records, TODAY);

    // re1 also coordinates an appointment of re2 in the fixture: only the ones as RM count.
    expect(metrics.get('re1')).toEqual({ openCustomers: 2, appointments30: 2, issuedThisYear: 1 });
    expect(metrics.get('re2')).toEqual({ openCustomers: 0, appointments30: 1, issuedThisYear: 1 });
  });

  it('gives no metrics to other roles, which the member table never lists', () => {
    const people = [person('tl1', 'TL', 't1'), person('is', 'IS', null)];

    expect(staffMetrics(people, records, TODAY).size).toBe(0);
  });

  it('gives each RM their own counts when the records of several RM interleave (T-502)', () => {
    const people = [
      person('re1', 'RM', 't1'),
      person('re2', 'RM', 't1'),
      person('re3', 'RM', 't2'),
      person('tl1', 'TL', 't1'),
    ];
    const interleaved = {
      customers: [
        { rmId: 're1', stage: 'N4' as const },
        { rmId: 're2', stage: 'N3' as const },
        { rmId: 're3', stage: 'LOST' as const },
        { rmId: 're1', stage: 'N2' as const },
        { rmId: 're2', stage: 'ON_HOLD' as const },
        { rmId: 're3', stage: 'N1' as const },
        { rmId: 're1', stage: 'LOST' as const },
        { rmId: 're2', stage: 'N1' as const },
        { rmId: 're3', stage: 'ON_HOLD' as const },
        { rmId: 're1', stage: 'N1' as const },
      ],
      // The 30 days up to 28/09 start on 30/08: 29/08 and 29/09 fall outside.
      appointments: [
        { rmId: 're1', date: day(8, 30) },
        { rmId: 're2', date: day(8, 29) },
        { rmId: 're3', date: day(9, 28) },
        { rmId: 're1', date: day(9, 29) },
        { rmId: 're2', date: day(9, 15) },
        { rmId: 're3', date: day(8, 29) },
        { rmId: 're1', date: day(9, 1) },
        { rmId: 're2', date: day(9, 28) },
        { rmId: 're3', date: day(10, 1) },
        { rmId: 're1', date: day(8, 30) },
        { rmId: 're2', date: day(9, 28, 2025) },
      ],
      policies: [
        { rmId: 're1', issuedDate: day(1, 1) },
        { rmId: 're2', issuedDate: day(12, 31, 2025) },
        { rmId: 're3', issuedDate: null },
        { rmId: 're1', issuedDate: day(12, 31) },
        { rmId: 're2', issuedDate: day(6, 15) },
        { rmId: 're3', issuedDate: day(1, 1, 2027) },
        { rmId: 're1', issuedDate: null },
        { rmId: 're2', issuedDate: day(9, 28) },
        { rmId: 're3', issuedDate: day(3, 3) },
        { rmId: 're1', issuedDate: day(1, 1, 2025) },
        { rmId: 're2', issuedDate: day(2, 2) },
      ],
    };

    const metrics = staffMetrics(people, interleaved, TODAY);

    expect([...metrics.keys()]).toEqual(['re1', 're2', 're3']);
    expect(metrics.get('re1')).toEqual({ openCustomers: 3, appointments30: 3, issuedThisYear: 2 });
    expect(metrics.get('re2')).toEqual({ openCustomers: 2, appointments30: 2, issuedThisYear: 3 });
    expect(metrics.get('re3')).toEqual({ openCustomers: 1, appointments30: 1, issuedThisYear: 1 });
  });

  it('leaves out the records of a TL, a supporter or an RM not listed, and gives zeros to an RM without any (T-502)', () => {
    const people = [
      person('re1', 'RM', 't1'),
      person('re4', 'RM', 't1'),
      person('tl1', 'TL', 't1'),
      person('is', 'IS', null),
    ];
    const others = {
      customers: [
        { rmId: 'tl1', stage: 'N4' as const },
        { rmId: 're1', stage: 'N4' as const },
        { rmId: 'is', stage: 'N3' as const },
        { rmId: 'gone', stage: 'N2' as const },
      ],
      appointments: [
        { rmId: 'tl1', date: day(9, 28) },
        { rmId: 'is', date: day(9, 20) },
        { rmId: 're1', date: day(9, 28) },
        { rmId: 'gone', date: day(9, 1) },
      ],
      policies: [
        { rmId: 'gone', issuedDate: day(1, 1) },
        { rmId: 'tl1', issuedDate: day(5, 5) },
        { rmId: 're1', issuedDate: day(5, 5) },
      ],
    };
    const none = { openCustomers: 0, appointments30: 0, issuedThisYear: 0 };

    const metrics = staffMetrics(people, others, TODAY);

    expect([...metrics.keys()]).toEqual(['re1', 're4']);
    expect(metrics.get('re1')).toEqual({ openCustomers: 1, appointments30: 1, issuedThisYear: 1 });
    expect(metrics.get('re4')).toEqual(none);
    const empty = { customers: [], appointments: [], policies: [] };
    expect(staffMetrics(people, empty, TODAY).get('re1')).toEqual(none);
  });
});

describe('teamBrief (C3, mockup search-rm-team.html `.brief`)', () => {
  const issued = (
    rmId: string,
    issuedDate: Policy['issuedDate'],
    fyp: number,
    cancelledDate: Policy['cancelledDate'] = null,
  ): Policy => ({
    id: `${rmId}-${issuedDate?.month}-${issuedDate?.day}`,
    customerId: 'c',
    rmId,
    submittedDate: day(8, 1),
    submittedFyp: fyp as Money,
    issuedDate,
    issuedFyp: fyp as Money,
    cancelledDate,
  });
  const data = {
    people: [person('re1', 'RM', 't1'), person('re2', 'RM', 't1'), person('re3', 'RM', 't2')],
    appointments: [],
    customers: [],
    policies: [
      issued('re1', day(9, 3), 30_000_000),
      // Issued and cancelled this month; issued last month, cancelled this one.
      issued('re2', day(9, 10), 20_000_000, day(9, 20)),
      issued('re1', day(8, 31), 10_000_000, day(9, 5)),
      // After today, of last month, of another team, not issued: none count.
      issued('re1', day(9, 29), 40_000_000),
      issued('re2', day(8, 12), 50_000_000),
      issued('re3', day(9, 4), 60_000_000),
      issued('re1', null, 70_000_000),
    ],
  };

  it('gives Doanh số and Số HĐ of the team, the month up to today, cancellations taken off', () => {
    expect(teamBrief(data, 't1', TODAY)).toMatchObject({ revenue: 20_000_000, net: 0 });
    expect(teamBrief(data, 't2', TODAY)).toMatchObject({ revenue: 60_000_000, net: 1 });
  });

  it('gives zeros to a team without RM or policies of the month', () => {
    expect(teamBrief(data, 't3', TODAY)).toMatchObject({ revenue: 0, net: 0, forecast: 0 });
    expect(teamBrief(data, 't1', day(10, 1))).toMatchObject({ revenue: 0, net: 0 });
  });

  it('F07, F08: Forecast tuần of the team, this week, the stage transitions never read (golden D)', () => {
    const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
    const golden = {
      people: PEOPLE,
      customers,
      appointments: APPOINTMENT_ROWS_D.filter(
        (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
      ).map((row) => row.appointment),
      policies: POLICIES_D,
      // The table Team & nhân sự has no other use for: reading it reads all of it.
      get transitions(): never {
        throw new Error('the stage transitions were read');
      },
    };
    const week = customPeriod(FORECAST_TODAY, { ...FORECAST_TODAY, day: 17 });

    expect(teamBrief(golden, 'team-a', FORECAST_TODAY)).toMatchObject({
      forecast: 470_000_000,
      week,
    });
    expect(teamBrief(golden, 'team-b', FORECAST_TODAY).forecast).toBe(150_000_000);
  });
});

describe('inUseHelp (mockup 9b)', () => {
  const usage = (counts: Partial<PersonUsage>): PersonUsage => ({
    customers: 0,
    appointments: 0,
    policies: 0,
    coordinating: 0,
    reviewing: 0,
    inTrash: [],
    ...counts,
  });
  /** Customers in the trash of these names, each with a code of its own. */
  const trash = (...names: string[]) =>
    names.map((name, i) => ({ name, code: `K-${String(i).padStart(4, '0')}` }));
  const RM = 'Chuyển KH sang RM khác trước (Sửa hồ sơ KH).';
  const REVIEWER = 'Bỏ nhân sự này khỏi người đánh giá kết quả của các lịch đó (ở Sửa kết quả)';
  // DR6-80, Q5 (a): a coordinator is changed in 6f only, never on a moved or planned appointment.
  const COORDINATOR = 'người phối hợp của lịch Dời lịch / Dự kiến không đổi được';

  it('gives an RM the way of the mockup only, a coordinator too (review of PR 636)', () => {
    const [help, ...more] = inUseHelp(usage({ customers: 38, appointments: 212, coordinating: 5 }));
    expect(help).toContain(RM);
    expect(more).toEqual([]);
    expect(inUseHelp(usage({ policies: 1 }))).toEqual([help]);
  });

  it('tells a reviewer to take them off in Sửa kết quả, a coordinator to keep them (DR6-80)', () => {
    const [reviewer, ...noMore] = inUseHelp(usage({ reviewing: 2 }));
    expect(reviewer).toContain(REVIEWER);
    expect(reviewer).toContain('hoặc giữ lại thay vì xóa');
    expect(reviewer).not.toMatch(/người phối hợp/i);
    expect(noMore).toEqual([]);

    expect(inUseHelp(usage({ coordinating: 7 }))).toEqual([
      'Người phối hợp của lịch Dời lịch / Dự kiến không đổi được — giữ lại thay vì xóa.',
    ]);

    const [both] = inUseHelp(usage({ coordinating: 7, reviewing: 2 }));
    expect(both).toContain(REVIEWER);
    expect(both).toContain(COORDINATOR);
    expect(both).not.toContain(RM);
  });

  // DR6-115, Q3 (a): purging comes first and always works; what restoring does is narrower than it
  // sounds. Moving a restored customer to another RM (5c) hands over the planned appointments only
  // (K19), and a coordinator is changed in Sửa kết quả (6f) only, which a planned or moved
  // appointment has not.
  const rmTrash = (customers: string) =>
    `Có cả dữ liệu của KH đã xóa: ${customers}. Dọn sạch Thùng rác (Cài đặt → Thùng rác) xóa hẳn dữ liệu đó; khôi phục KH rồi chuyển sang RM khác chỉ chuyển được lịch Dự kiến.`;
  const supportTrash = (customers: string) =>
    `Có cả lịch hẹn của KH đã xóa: ${customers}. Dọn sạch Thùng rác (Cài đặt → Thùng rác) xóa hẳn các lịch đó; khôi phục KH thì sửa được lịch đã có kết quả (Sửa kết quả), còn lịch Dự kiến / Dời lịch chỉ dọn sạch mới gỡ.`;

  it('names the customers in the trash the records belong to, how they go or come back (T-250, TR-11, DR6-115)', () => {
    expect(inUseHelp(usage({ appointments: 1, inTrash: trash('Lan') }))).toEqual([
      expect.stringContaining(RM),
      rmTrash('Lan'),
    ]);
    expect(inUseHelp(usage({ reviewing: 1, inTrash: trash('Lan', 'Ánh Hồng') }))).toEqual([
      expect.stringContaining(REVIEWER),
      supportTrash('Lan, Ánh Hồng'),
    ]);
  });

  it('says the same about the trash whichever records keep the person, never that restoring clears them (DR6-115)', () => {
    // An RM: planned appointments only, a met meeting, a policy, both, and a coordinator too (C1–C4).
    for (const counts of [
      { appointments: 2 },
      { appointments: 1, policies: 1 },
      { policies: 1 },
      { appointments: 1, coordinating: 1 },
    ]) {
      expect(inUseHelp(usage({ ...counts, inTrash: trash('Lan') })).at(-1)).toBe(rmTrash('Lan'));
    }
    // A supporter: a coordinator of the planned appointment of NT-TM-16, a reviewer, both.
    for (const counts of [
      { coordinating: 2 },
      { reviewing: 1 },
      { coordinating: 2, reviewing: 1 },
    ]) {
      expect(inUseHelp(usage({ ...counts, inTrash: trash('Lan') })).at(-1)).toBe(
        supportTrash('Lan'),
      );
    }
  });

  it('names three customers of the trash, and counts the others', () => {
    const inTrash = trash('An', 'Bảo', 'Cúc', 'Dung', 'Đức');
    expect(inUseHelp(usage({ coordinating: 9, inTrash })).at(-1)).toContain(
      'KH đã xóa: An, Bảo, Cúc và 2 KH khác.',
    );
    expect(inUseHelp(usage({ coordinating: 9, inTrash: inTrash.slice(0, 3) })).at(-1)).toContain(
      'KH đã xóa: An, Bảo, Cúc.',
    );
  });

  // Review of PR 669: by name alone, two customers of one name read "Lan, Lan".
  it('tells two customers of one name apart by their codes, also one of them only counted', () => {
    expect(inUseHelp(usage({ policies: 2, inTrash: trash('Lan', 'Lan', 'Mai') })).at(-1)).toBe(
      rmTrash('Lan (K-0000), Lan (K-0001), Mai'),
    );
    expect(
      inUseHelp(usage({ coordinating: 4, inTrash: trash('An', 'Bảo', 'Lan', 'Lan') })).at(-1),
    ).toContain('KH đã xóa: An, Bảo, Lan (K-0002) và 1 KH khác.');
  });

  // VA6b: masked, each by its first letters, a code for two alike so, even of two names; one full
  // stop after the last.
  it('names the customers of the trash as the mask shows them', () => {
    const inTrash = trash('Phạm Gia Long', 'Phan Gia Lộc', 'Lê An');
    expect(inUseHelp(usage({ policies: 1, inTrash }), maskName).at(-1)).toBe(
      rmTrash('P. G. L. (K-0000), P. G. L. (K-0001), L. A.').replace('A.. ', 'A. '),
    );
  });

  // T-581: a name is no replacement pattern of the sentence ("$&", "$'", "$$").
  it('keeps a name with a dollar sign as it is', () => {
    expect(inUseHelp(usage({ policies: 1, inTrash: trash('Lê $& Co.') })).at(-1)).toBe(
      rmTrash('Lê $& Co.').replace('Co.. ', 'Co. '),
    );
    expect(inUseHelp(usage({ policies: 1, inTrash: trash("A $' B", 'C $$') })).at(-1)).toBe(
      rmTrash("A $' B, C $$"),
    );
  });

  // DR6-184 (CLR6-A1): two names that differ only in case or marks read alike too.
  it('tells apart by their codes two customers whose names differ only in case or marks', () => {
    expect(inUseHelp(usage({ policies: 2, inTrash: trash('Thuý', 'thúy') })).at(-1)).toBe(
      rmTrash('Thuý (K-0000), thúy (K-0001)'),
    );
  });

  it('says nothing for a person nothing keeps', () => {
    expect(inUseHelp(usage({}))).toEqual([]);
  });
});

describe('retriesDelete', () => {
  it('lets a delete refused while the data is replaced be tried again, and no other (DR6-33)', () => {
    expect(retriesDelete(new DbError('DATA_REPLACING'))).toBe(true);
    expect(retriesDelete(new DbError('TEAM_HAS_MEMBERS'))).toBe(false);
    expect(retriesDelete(new DbError('PERSON_IN_USE'))).toBe(false);
    expect(retriesDelete(new Error('bug'))).toBe(false);
  });
});

// D3 (golden D `forecast.md` mục 4 điểm 6, 7; mockup forecast.html `#dialogs`).
describe('the KPI tháng of Tạo / Sửa team', () => {
  const TARGETS = [
    { teamId: 't1', month: '2026-08', amount: 900_000_000 },
    { teamId: 't1', month: '2026-09', amount: 1_000_000_000 },
    { teamId: 't2', month: '2026-06', amount: 600_000_000 },
    { teamId: 't2', month: '2026-08', amount: 700_000_000 },
  ];
  const amountOf = (text: string) => readMoney(text);

  it('opens with the KPI of the month of today, named as the label writes it', () => {
    const field = targetField(TARGETS, 't1', TODAY);
    expect(field).toMatchObject({
      month: '2026-09',
      monthLabel: '09/2026',
      current: 1_000_000_000,
      previous: { monthLabel: '08/2026', amount: 900_000_000 },
      suggested: false,
    });
    expect(amountOf(field.text)).toEqual({ ok: true, amount: 1_000_000_000 });
  });

  it('opens with the KPI of the month before as a suggestion when this month has none', () => {
    const field = targetField(TARGETS, 't2', TODAY);
    expect(field).toMatchObject({ month: '2026-09', current: null, suggested: true });
    expect(amountOf(field.text)).toEqual({ ok: true, amount: 700_000_000 });
  });

  it('opens empty with no KPI this month nor the one before, and for a new team', () => {
    // Only the month just before: the KPI of 06/2026 is no suggestion in 10/2026.
    expect(targetField(TARGETS, 't2', day(10, 5))).toMatchObject({
      month: '2026-10',
      current: null,
      previous: null,
      suggested: false,
      text: '',
    });
    expect(targetField(TARGETS, undefined, TODAY)).toMatchObject({ current: null, text: '' });
  });

  it('takes December as the month before January', () => {
    const field = targetField(
      [{ teamId: 't1', month: '2026-12', amount: 500_000_000 }],
      't1',
      day(1, 5, 2027),
    );
    expect(field).toMatchObject({ month: '2027-01', monthLabel: '01/2027', suggested: true });
    expect(field.previous).toEqual({ monthLabel: '12/2026', amount: 500_000_000 });
  });

  it('sends nothing while the field reads the KPI of the month', () => {
    const field = targetField(TARGETS, 't1', TODAY);
    expect(targetChange(field, field.text)).toEqual({ ok: true, sent: false });
    expect(targetChange(field, '1 tỷ')).toEqual({ ok: true, sent: false });
    expect(targetChange(targetField(TARGETS, undefined, TODAY), '')).toEqual({
      ok: true,
      sent: false,
    });
  });

  it('sends the KPI typed, the suggestion left as it opened too', () => {
    const field = targetField(TARGETS, 't1', TODAY);
    expect(targetChange(field, '1.2 tỷ')).toEqual({ ok: true, sent: true, amount: 1_200_000_000 });
    const suggested = targetField(TARGETS, 't2', TODAY);
    expect(targetChange(suggested, suggested.text)).toEqual({
      ok: true,
      sent: true,
      amount: 700_000_000,
    });
  });

  it('clears the KPI of the month once the field is emptied (điểm 6)', () => {
    const field = targetField(TARGETS, 't1', TODAY);
    expect(targetChange(field, '')).toEqual({ ok: true, sent: true, amount: null });
    expect(targetChange(field, ' \u{200B} ')).toEqual({ ok: true, sent: true, amount: null });
    // The suggestion emptied: nothing to clear.
    expect(targetChange(targetField(TARGETS, 't2', TODAY), '')).toEqual({ ok: true, sent: false });
  });

  it('refuses 0 and a text that is not an amount', () => {
    const field = targetField(TARGETS, 't1', TODAY);
    expect(targetChange(field, '0')).toMatchObject({ ok: false, error: 'notPositive' });
    expect(targetChange(field, 'sai')).toMatchObject({ ok: false, error: 'format' });
  });

  it('reads the amount under the field, beside the KPI of the month before (mockup `.read`)', () => {
    const field = targetField(TARGETS, 't1', TODAY);
    expect(targetRead(field, '1.2 tỷ')).toBe('1,200,000,000 VNĐ (1.2 tỷ) · tháng 08/2026: 900 tr');
    expect(targetRead(field, '')).toBe('Để trống: chưa đặt KPI tháng 09/2026.');
    expect(targetRead(field, 'sai')).toBeUndefined();
    // A suggestion says so while left as it opened, and what saving it does.
    const suggested = targetField(TARGETS, 't2', TODAY);
    expect(targetRead(suggested, suggested.text)).toBe(
      '700,000,000 VNĐ (700 tr) · mở sẵn KPI tháng 08/2026 làm gợi ý; sửa được, lưu là đặt cho tháng này',
    );
    expect(targetRead(suggested, '800 tr')).toBe(
      '800,000,000 VNĐ (800 tr) · tháng 08/2026: 700 tr',
    );
    expect(targetRead(targetField([], 't1', TODAY), '1 tỷ')).toBe('1,000,000,000 VNĐ (1 tỷ)');
  });

  // T-536: the cap in the currency of the data, as the sentence of the fee cap names its own; a
  // thousand Bil is 1T in English (golden so-va-tien-te.md C17).
  it('names the cap of the KPI in the currency of the data', () => {
    expect(targetCapMessage()).toBe('KPI tháng tối đa 1,000 tỷ đồng.');
    try {
      setDataCurrency('USD', 'vi');
      expect(targetCapMessage()).toBe('The monthly target (KPI) is at most $1T.');
      setDataCurrency('VND', 'en');
      expect(targetCapMessage()).toBe('The monthly target (KPI) is at most 1T VNĐ.');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('names the very cap the command refuses past', async () => {
    const db = await openDatabase();
    const team = createTeam(db, { name: 'Sao Mai' });
    expect(setTeamTarget(db, team.id, '2026-09', targetCap())?.amount).toBe(targetCap());
    expect(() => setTeamTarget(db, team.id, '2026-09', targetCap() + 1)).toThrow(
      expect.objectContaining({ code: 'TARGET_TOO_LARGE' }),
    );
  });
});
