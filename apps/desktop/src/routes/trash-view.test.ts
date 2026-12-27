import { describe, expect, it, vi } from 'vitest';
import {
  DbError,
  changeStageManually,
  createCustomer,
  createPerson,
  createTeam,
  listAppointments,
  listCustomers,
  listTrash,
  previewPurge,
  recordKycNote,
  recordMeetingOutcome,
  rescheduleAppointment,
  scheduleAppointment,
  softDeleteAppointment,
  softDeleteCustomer,
  softDeletePerson,
  softDeletePolicy,
  softDeleteTeam,
  submitPolicy,
  type KeptRecord,
  type PurgePlan,
  type TrashBlock,
  type TrashRow,
} from '@p2c/db';
import { appointmentGroup, calendarDate, type CustomerStage } from '@p2c/domain';
import {
  TRASH_MORE,
  blockedReason,
  canPurge,
  deletedAtText,
  deletedCell,
  filterParts,
  filterTrash,
  goneText,
  keptReason,
  ownerParts,
  purgedNotice,
  purgeFailure,
  purgePlan,
  purgeReminder,
  purgeView,
  recordBadge,
  recordDetail,
  recordTitle,
  restoreLabel,
  restoreRow,
  restoreView,
  restoredNames,
  restoredNotice,
  shownRow,
  trashCounts,
  trashNames,
  type TrashNames,
} from './trash-view';
import { openAppData } from '../data/app-data';
import { errorMessage, t } from '../i18n';
import { setDataCurrency } from '../i18n/language';

const ref = (name: string, deleted = false) => ({ id: `id-${name}`, name, deleted });

/** The customer of an appointment or a policy, with its code (DR6-160). */
const customerRef = (name: string, code: string, deleted = false) => ({
  ...ref(name, deleted),
  code,
});

/** The day the trash of mockup 11a is looked at, after its last deletion on 10/10/2026. */
const TODAY = calendarDate(2026, 10, 11);

/** A local moment as `deleted_at` stores it, so the shown time is the same in any time zone. */
const at = (day: number, hour: number, minute: number, second = 0) =>
  new Date(2026, 9, day, hour, minute, second).toISOString();

const minhAnh: TrashRow = {
  kind: 'customer',
  id: 'c1',
  deletedAt: at(10, 16, 42),
  name: 'Trịnh Minh Anh',
  code: 'K-7QX2',
  stage: 'N3',
  owner: { rm: ref('Đỗ Khánh Linh'), team: ref('Sao Mai') },
  effect: {
    kind: 'customer',
    appointments: 7,
    met: 3,
    rf: 1,
    policies: 0,
    kycNotes: 5,
    aiAnalyses: 2,
    appointmentsInTrash: 1,
    policiesInTrash: 0,
  },
};

const met: TrashRow = {
  kind: 'appointment',
  id: 'a1',
  deletedAt: at(9, 11, 5),
  date: calendarDate(2026, 10, 2),
  time: '09:30',
  status: 'MET',
  stageAfter: 'N2',
  owner: { customer: customerRef('Phạm Gia Bảo', 'K-4PGB'), rm: ref('Bùi Anh Tuấn') },
  effect: { kind: 'stageChange', from: 'N3', to: 'N2', date: calendarDate(2026, 10, 2), rf: true },
};

const planned: TrashRow = {
  kind: 'appointment',
  id: 'a2',
  deletedAt: at(8, 10, 12),
  date: calendarDate(2026, 10, 6),
  time: '14:00',
  status: 'SCHEDULED',
  stageAfter: null,
  // The customer of `minhAnh`, deleted since.
  owner: {
    customer: { id: 'c1', name: 'Trịnh Minh Anh', code: 'K-7QX2', deleted: true },
    rm: ref('Đỗ Khánh Linh'),
  },
  effect: { kind: 'none' },
  blocked: { code: 'CUSTOMER_NOT_FOUND', params: { name: 'Trịnh Minh Anh' } },
};

const blockedMet: TrashRow = {
  kind: 'appointment',
  id: 'a3',
  deletedAt: at(7, 9, 48),
  date: calendarDate(2026, 9, 28),
  time: '15:00',
  status: 'MET',
  stageAfter: 'N2',
  owner: { customer: customerRef('Lê Hoài Nam', 'K-8LHN'), rm: ref('Lâm Bảo Phương') },
  // Counted from the customer's stage now, which the blocked restore would not move from.
  effect: { kind: 'stageChange', from: 'N1', to: 'N2', date: calendarDate(2026, 9, 28), rf: false },
  blocked: { code: 'TRANSITION_BEFORE_LATEST', params: { date: '05/10/2026' } },
};

const policy: TrashRow = {
  kind: 'policy',
  id: 'p1',
  deletedAt: at(6, 17, 20),
  submittedDate: calendarDate(2026, 9, 15),
  submittedFyp: 24_000_000,
  issuedDate: null,
  issuedFyp: null,
  cancelledDate: null,
  owner: { customer: customerRef('Hoàng Ngọc Lan', 'K-2HNL'), rm: ref('Hoàng Nhật Minh') },
  effect: { kind: 'none' },
};

/** The same day, the same FYP as `policy`, issued since (DR6-119). */
const issuedPolicy: TrashRow = {
  ...policy,
  id: 'p3',
  issuedDate: calendarDate(2026, 9, 20),
  issuedFyp: 24_000_000,
} as TrashRow;

const mai: TrashRow = {
  kind: 'person',
  id: 'r1',
  deletedAt: at(5, 8, 31),
  name: 'Vương Thị Mai',
  role: 'RM',
  owner: { team: ref('Bình Minh', true) },
  effect: { kind: 'none' },
  blocked: { code: 'TEAM_NOT_FOUND', params: { name: 'Bình Minh' } },
};

const binhMinh: TrashRow = {
  kind: 'team',
  id: 't1',
  deletedAt: at(5, 8, 33),
  name: 'Bình Minh',
  owner: {},
  effect: { kind: 'none' },
};

const bao: TrashRow = {
  kind: 'person',
  id: 'r2',
  deletedAt: at(3, 13, 2),
  name: 'Lý Quốc Bảo',
  role: 'TL',
  owner: { team: ref('Sao Mai') },
  effect: { kind: 'none' },
  blocked: { code: 'TEAM_HAS_LEAD', params: { name: 'Nguyễn Thu Hà' } },
};

const ROWS = [minhAnh, met, planned, blockedMet, policy, binhMinh, mai, bao];

/**
 * A team of the name of `binhMinh`, made again once that one was deleted and deleted in turn: the
 * trash then holds two teams "Bình Minh" (review of PR 1088).
 */
const remade = { ...binhMinh, id: 't2', deletedAt: at(9, 14, 20) } as TrashRow;

/** `mai` of the team of the trash with the id `team`, which keeps her there (TEAM_NOT_FOUND). */
const maiOf = (team: string) =>
  ({ ...mai, owner: { team: { id: team, name: 'Bình Minh', deleted: true } } }) as TrashRow;

/** Mai's namesake in her role and team, deleted the day before her (CXR5-A2). */
const maiTwin = { ...mai, id: 'r6', deletedAt: at(4, 17, 5) } as TrashRow;

describe('trashCounts', () => {
  it('counts every record, and each kind (mockup 11a)', () => {
    expect(trashCounts(ROWS)).toEqual({
      all: 8,
      customer: 1,
      appointment: 3,
      policy: 1,
      person: 2,
      team: 1,
    });
  });

  it('is all zero for an empty trash', () => {
    expect(trashCounts([])).toEqual({
      all: 0,
      customer: 0,
      appointment: 0,
      policy: 0,
      person: 0,
      team: 0,
    });
  });
});

describe('filterTrash', () => {
  it('keeps the order of the trash, newest deletion first', () => {
    expect(filterTrash(ROWS, 'all', '')).toEqual(ROWS);
  });

  it('keeps one kind', () => {
    expect(filterTrash(ROWS, 'appointment', '')).toEqual([met, planned, blockedMet]);
    expect(filterTrash(ROWS, 'person', '')).toEqual([mai, bao]);
    expect(filterTrash(ROWS, 'team', '')).toEqual([binhMinh]);
  });

  it('finds a customer, a person or a team by its name, accents and case ignored', () => {
    expect(filterTrash(ROWS, 'all', 'quoc bao')).toEqual([bao]);
    expect(filterTrash(ROWS, 'all', '  BÌNH minh ')).toEqual([binhMinh]);
    expect(filterTrash(ROWS, 'customer', 'trinh')).toEqual([minhAnh]);
  });

  it("finds an appointment or a policy by its customer's name", () => {
    expect(filterTrash(ROWS, 'all', 'Trịnh Minh Anh')).toEqual([minhAnh, planned]);
    expect(filterTrash(ROWS, 'all', 'hoang ngoc')).toEqual([policy]);
    // Not by the RM's name: the box searches customers, people and teams by their own name.
    expect(filterTrash(ROWS, 'all', 'Hoàng Nhật Minh')).toEqual([]);
  });

  it('combines the kind and the name', () => {
    expect(filterTrash(ROWS, 'appointment', 'trinh')).toEqual([planned]);
    expect(filterTrash(ROWS, 'policy', 'trinh')).toEqual([]);
  });

  // DR6-172: the text typed is read as names are stored (`searchText`, its cases in domain).
  it('finds a name pasted with an invisible character', () => {
    expect(filterTrash(ROWS, 'all', 'L\u{200B}ý\u{00A0}quoc bao')).toEqual([bao]);
  });

  it('keeps every row for text of invisible characters alone, as for empty text', () => {
    expect(filterTrash(ROWS, 'all', '\u{200B}\u{3164}')).toEqual(ROWS);
  });
});

// Review of PR 1406: "Đang lọc" names what `filterTrash` filters by, no more.
describe('filterParts', () => {
  const kind = t('trash.filter.kind', { label: t('trash.kind.customer') });

  it('names the kind and the text typed, trimmed', () => {
    expect(filterParts('customer', ' Minh ', false)).toEqual([
      kind,
      t('trash.filter.query', { name: 'Minh' }),
    ]);
    expect(filterParts('all', 'Minh', false)).toEqual([t('trash.filter.query', { name: 'Minh' })]);
  });

  // DR6-218: whatever the text names, a customer, a person or a team, as the command bar.
  it('names the text typed as dots while customer names are masked', () => {
    expect(filterParts('customer', ' Minh ', true)).toEqual([kind, 'Tên có "•••"']);
  });

  it('leaves out text that filters nothing: spaces or invisible characters alone', () => {
    for (const masked of [false, true]) {
      expect(filterParts('customer', '\u{200B}', masked)).toEqual([kind]);
      expect(filterParts('customer', '  ', masked)).toEqual([kind]);
      expect(filterParts('all', '', masked)).toEqual([]);
    }
  });
});

// VA6b: what the trash shows of a row while customer names are masked.
describe('shownRow', () => {
  it('masks a customer, the customer of a record and the one a row waits for', () => {
    expect(shownRow(minhAnh, true)).toEqual({ ...minhAnh, name: 'T. M. A.' });
    const shown = shownRow(planned, true);
    expect(ownerParts(shown).map((part) => part.text)).toEqual(['KH T. M. A.', 'RM Đỗ Khánh Linh']);
    expect(blockedReason(shown, shown.blocked!)).toBe('Khôi phục KH T. M. A. trước.');
    expect(restoredNotice(shownRow(met, true)).detail).toBe('KH P. G. B.');
  });

  it('tells apart, by code, two customers whose first letters are alike once masked', () => {
    const maiAnh = { ...minhAnh, id: 'c9', name: 'Trần Mai An', code: 'K-9TMA' } as TrashRow;
    const shown = [minhAnh, maiAnh].map((row) => shownRow(row, true));
    expect(restoreLabel(shown[0]!, trashNames(shown), TODAY)).toContain('T. M. A. (K-7QX2)');
    expect(restoreLabel(maiAnh, trashNames([minhAnh, maiAnh]), TODAY)).not.toContain('K-9TMA');
  });

  it('keeps people, teams, RMs and the names of another refusal; every row with no mask', () => {
    for (const row of [mai, binhMinh, bao]) expect(shownRow(row, true)).toEqual(row);
    expect(shownRow(blockedMet, true).blocked).toEqual(blockedMet.blocked);
    for (const row of ROWS) expect(shownRow(row, false)).toBe(row);
    expect(shownRow(minhAnh, true).owner).toEqual(minhAnh.owner);
  });
});

describe('recordTitle and recordDetail (spec Phase 6 §4.2 "Bản ghi")', () => {
  it('a customer: its name, and the records restored with it', () => {
    expect(recordTitle(minhAnh, TODAY)).toBe('Trịnh Minh Anh');
    expect(recordDetail(minhAnh)).toBe('khôi phục kèm 7 lịch hẹn · 0 HĐ · 5 ghi chú KYC');
    const many = { kind: 'customer', appointments: 1204, policies: 0, kycNotes: 3470 } as const;
    expect(recordDetail({ ...minhAnh, effect: { ...minhAnh.effect, ...many } } as TrashRow)).toBe(
      'khôi phục kèm 1,204 lịch hẹn · 0 HĐ · 3,470 ghi chú KYC',
    );
  });

  it('an appointment: day, time and status; a met one its stage change and RF', () => {
    expect(recordTitle(met, TODAY)).toBe('02/10/2026 09:30 · Đã gặp');
    expect(recordDetail(met)).toBe('N3 → N2 · tính RF');
    expect(recordTitle(planned, TODAY)).toBe('06/10/2026 14:00 · Chưa ghi kết quả');
    expect(recordDetail(planned)).toBeNull();
  });

  // NT-TR-07, Owner 04/11/2026 (a): as `statusLabel` writes it on every other screen, the status
  // kept as it is (TR-5, E11).
  it('a planned appointment before today: no outcome recorded yet, with or without a time', () => {
    expect(recordTitle(planned, TODAY)).toBe('06/10/2026 14:00 · Chưa ghi kết quả');
    expect(recordTitle({ ...planned, time: null }, TODAY)).toBe('06/10/2026 · Chưa ghi kết quả');
    expect(recordTitle(planned, calendarDate(2026, 10, 7))).toBe(
      '06/10/2026 14:00 · Chưa ghi kết quả',
    );
  });

  it('a planned appointment of today or later: still planned', () => {
    expect(recordTitle(planned, calendarDate(2026, 10, 6))).toBe('06/10/2026 14:00 · Dự kiến');
    expect(recordTitle({ ...planned, time: null }, calendarDate(2026, 10, 5))).toBe(
      '06/10/2026 · Dự kiến',
    );
  });

  it('an appointment of another status before today: its status, as before', () => {
    const title = (status: string) =>
      recordTitle({ ...planned, status, stageAfter: null } as TrashRow, TODAY);
    expect(title('MET')).toBe('06/10/2026 14:00 · Đã gặp');
    expect(title('NO_SHOW')).toBe('06/10/2026 14:00 · Không đến');
    expect(title('RESCHEDULED')).toBe('06/10/2026 14:00 · Dời lịch');
    expect(title('CANCELLED')).toBe('06/10/2026 14:00 · Hủy');
  });

  it('a met appointment without an RF, or already in its stage after (E7)', () => {
    const date = calendarDate(2026, 10, 2);
    const noRf = {
      ...met,
      effect: { kind: 'stageChange', from: 'N2', to: 'N1', date, rf: false },
    } as TrashRow;
    expect(recordDetail(noRf)).toBe('N2 → N1');
    const kept = { ...met, effect: { kind: 'stageKept', stage: 'N2' } } as TrashRow;
    expect(recordDetail(kept)).toBe('Nhóm KH giữ N2');
  });

  it('a blocked met appointment: its stage after, not a change it cannot make', () => {
    expect(recordDetail(blockedMet)).toBe('nhóm sau N2');
  });

  it('a met appointment that kept the stage when deleted (E18, E19): its stage after, no change', () => {
    const kept = { ...met, stageAfter: 'N3', effect: { kind: 'none' } } as TrashRow;
    expect(recordDetail(kept)).toBe('nhóm sau N3 · không đổi nhóm KH');
  });

  it('an appointment without a time, or of another outcome', () => {
    const lost = { ...planned, time: null, status: 'NO_SHOW' } as TrashRow;
    expect(recordTitle(lost, TODAY)).toBe('06/10/2026 · Không đến');
    expect(recordDetail(lost)).toBeNull();
  });

  it('a policy: submission day and FYP, its status shown as a badge', () => {
    expect(recordTitle(policy, TODAY)).toBe('Nộp 15/09/2026 · 24,000,000 VNĐ');
    expect(recordDetail(policy)).toBeNull();
  });

  it('a person: name and role; a team: name, its members restored one by one', () => {
    expect(recordTitle(mai, TODAY)).toBe('Vương Thị Mai');
    expect(recordDetail(mai)).toBe('RM');
    expect(recordTitle(binhMinh, TODAY)).toBe('Bình Minh');
    expect(recordDetail(binhMinh)).toBe('khôi phục chưa kèm thành viên — khôi phục từng người sau');
  });
});

describe('recordBadge (spec Phase 6 §4.2 "Bản ghi")', () => {
  it("a customer: its stage; a policy: its status, in the words of the policy's badges", () => {
    expect(recordBadge(minhAnh)).toEqual({ text: 'N3', stage: 'N3' });
    expect(recordBadge({ ...minhAnh, stage: 'ON_HOLD' } as TrashRow)).toEqual({
      text: 'Tạm hoãn',
      stage: 'ON_HOLD',
    });
    expect(recordBadge(policy)).toEqual({ text: 'Đã nộp', status: 'submitted' });
    expect(recordBadge(issuedPolicy)).toEqual({ text: 'Đã phát hành', status: 'issued' });
    // B2 (huy-hd.html #row): the red badge of a cancelled policy, with its day.
    const cancelled = { ...issuedPolicy, cancelledDate: calendarDate(2026, 9, 25) } as TrashRow;
    expect(recordBadge(cancelled)).toEqual({ text: 'Đã hủy 25/09/2026', status: 'cancelled' });
  });

  it('an appointment, a person or a team: none, its status or role being written out', () => {
    for (const row of [met, planned, mai, binhMinh]) expect(recordBadge(row)).toBeNull();
  });
});

describe('ownerParts (spec Phase 6 §4.2 "Thuộc")', () => {
  it('a customer: its RM and team', () => {
    expect(ownerParts(minhAnh)).toEqual([
      { text: 'RM Đỗ Khánh Linh', deleted: false },
      { text: 'Sao Mai', deleted: false },
    ]);
  });

  it('an appointment or a policy: customer and RM, a deleted one marked', () => {
    expect(ownerParts(planned)).toEqual([
      { text: 'KH Trịnh Minh Anh', deleted: true },
      { text: 'RM Đỗ Khánh Linh', deleted: false },
    ]);
    expect(ownerParts(policy)).toEqual([
      { text: 'KH Hoàng Ngọc Lan', deleted: false },
      { text: 'RM Hoàng Nhật Minh', deleted: false },
    ]);
  });

  it('a person: its team; a team or a person without one: nothing', () => {
    expect(ownerParts(mai)).toEqual([{ text: 'Team Bình Minh', deleted: true }]);
    expect(ownerParts(binhMinh)).toEqual([]);
    expect(ownerParts({ ...bao, owner: {} })).toEqual([]);
  });
});

// Review of PR 1072, PR 1088: `teams_active_name` keeps apart the names of the teams in use only, so
// the trash may hold teams of one name. Each is said with when it was deleted, to the second where
// "Xóa lúc" shows the same minute, alike by its restore button, the line of a row it keeps blocked
// (TR-1) and "Thuộc", whose text the column sorts and filters by stays the name. Without the names
// (the restore dialog, CLR6-G1), the name alone.
describe('trashNames: teams of one name (review of PR 1072, PR 1088)', () => {
  /** A third team "Bình Minh", deleted in the minute `remade` was. */
  const third = { ...remade, id: 't3', deletedAt: at(9, 14, 20, 30) } as TrashRow;
  const two = [...ROWS, remade];
  const three = [...two, third];
  /** A customer of the team with the id `team`, after her deleted RM. */
  const customerOf = (team: string) =>
    ({
      ...minhAnh,
      owner: {
        rm: ref('Đỗ Khánh Linh', true),
        team: { id: team, name: 'Bình Minh', deleted: true },
      },
    }) as TrashRow;
  /** "Thuộc" as its cell shows it: each part's text, then what follows a deleted one. */
  const owner = (row: TrashRow, names?: TrashNames) =>
    ownerParts(row, names).map((part) => [part.text, part.deleted && goneText(part)]);

  it.each([
    { rows: two, id: 't1', when: '05/10/2026 08:33' },
    { rows: two, id: 't2', when: '09/10/2026 14:20' },
    { rows: three, id: 't1', when: '05/10/2026 08:33' },
    { rows: three, id: 't2', when: '09/10/2026 14:20:00' },
    { rows: three, id: 't3', when: '09/10/2026 14:20:30' },
    // A team of a name of its own; a person told apart by when they were deleted does not count.
    { rows: ROWS, id: 't1', when: null },
    { rows: [...ROWS, maiTwin], id: 't1', when: null },
  ])('team $id in a trash of $rows.length records: $when', ({ rows, id, when }) => {
    const names = trashNames(rows);
    const team = rows.find((row) => row.kind === 'team' && row.id === id)!;
    expect(restoreLabel(team, names, TODAY)).toBe(
      when ? `Khôi phục team Bình Minh · xóa lúc ${when}` : 'Khôi phục team Bình Minh',
    );
    expect(deletedCell(team, names)).toBe(when ?? '05/10/2026 08:33');
    expect(blockedReason(maiOf(id), mai.blocked!, names)).toBe(
      when
        ? `Khôi phục team Bình Minh (xóa lúc ${when}) trước.`
        : 'Khôi phục team Bình Minh trước.',
    );
    const gone = when ? `(đã xóa lúc ${when})` : '(đã xóa)';
    expect(owner(maiOf(id), names)).toEqual([['Team Bình Minh', gone]]);
    expect(owner(customerOf(id), names)).toEqual([
      ['RM Đỗ Khánh Linh', '(đã xóa)'],
      ['Bình Minh', gone],
    ]);
    expect(blockedReason(maiOf(id), mai.blocked!)).toBe('Khôi phục team Bình Minh trước.');
    expect(owner(maiOf(id))).toEqual([['Team Bình Minh', '(đã xóa)']]);
  });

  it('a team of a name of its own keeps the name alone, whatever other namesakes', () => {
    const saoMai = { ...binhMinh, id: 't4', name: 'Sao Mai' } as TrashRow;
    expect(restoreLabel(saoMai, trashNames([...two, saoMai]), TODAY)).toBe(
      'Khôi phục team Sao Mai',
    );
    // A person of the name does not count.
    const named = { ...binhMinh, id: 't5', name: 'Vương Thị Mai' } as TrashRow;
    expect(restoreLabel(named, trashNames([...ROWS, named]), TODAY)).toBe(
      'Khôi phục team Vương Thị Mai',
    );
  });
});

// DR6-184 (CLR6-F1): the line of a row blocked by a deleted customer or person, and "Thuộc", name
// them by name alone, no stage, role or team: among the namesakes of the trash, by name alone as the
// search reads it, a customer takes their code and a person when they were deleted, as a team does.
describe('trashNames: the customer or person in the way, told from a namesake (DR6-184)', () => {
  /** An appointment of the deleted customer `name` with the code `code`, waiting for them. */
  const waiting = (n: number, name: string, code: string) =>
    ({
      ...planned,
      id: `a-wait-${n}`,
      owner: {
        customer: { id: `c-wait-${n}`, name, code, deleted: true },
        rm: ref('Đỗ Khánh Linh'),
      },
      blocked: { code: 'CUSTOMER_NOT_FOUND', params: { name } },
    }) as TrashRow;
  const diep = [waiting(1, 'Hà Thị Ngọc Diệp', 'K-6YJ0'), waiting(2, 'Hà Thị Ngọc Diệp', 'K-DQQK')];
  /** Two names of one set of first letters, "N. V. A.", while names are masked. */
  const an = [waiting(3, 'Nguyễn Văn An', 'K-1NVA'), waiting(4, 'Ngô Văn Anh', 'K-2NVA')];
  /** "Thuộc" as its cell shows it: each part's text, then what follows a deleted one. */
  const owner = (row: TrashRow, names?: TrashNames) =>
    ownerParts(row, names).map((part) => [part.text, part.deleted && goneText(part)]);
  /** The line of `row` as the trash shows it while names are `masked`, of a trash of `rows`. */
  const line = (row: TrashRow, rows: readonly TrashRow[], masked = false) => {
    const shown = shownRow(row, masked);
    return blockedReason(shown, shown.blocked!, trashNames(rows.map((r) => shownRow(r, masked))));
  };

  it('a record waiting for its customer: the code of a customer of a name another one has', () => {
    const rows = [...ROWS, ...diep];
    expect(diep.map((row) => line(row, rows))).toEqual([
      'Khôi phục KH Hà Thị Ngọc Diệp (K-6YJ0) trước.',
      'Khôi phục KH Hà Thị Ngọc Diệp (K-DQQK) trước.',
    ]);
    const names = trashNames(rows);
    expect(diep.map((row) => owner(row, names))).toEqual([
      [
        ['KH Hà Thị Ngọc Diệp (K-6YJ0)', '(đã xóa)'],
        ['RM Đỗ Khánh Linh', false],
      ],
      [
        ['KH Hà Thị Ngọc Diệp (K-DQQK)', '(đã xóa)'],
        ['RM Đỗ Khánh Linh', false],
      ],
    ]);
    // A customer of a name of their own, in the trash too, keeps the name alone.
    expect(line(planned, rows)).toBe('Khôi phục KH Trịnh Minh Anh trước.');
    expect(owner(planned, names)[0]).toEqual(['KH Trịnh Minh Anh', '(đã xóa)']);
    // The column sorts and filters by the name: without `names`, the name alone.
    expect(owner(diep[0]!)[0]).toEqual(['KH Hà Thị Ngọc Diệp', '(đã xóa)']);
  });

  it('two names of one set of first letters take their code while names are masked', () => {
    const rows = [...ROWS, ...an];
    expect(an.map((row) => line(row, rows, true))).toEqual([
      'Khôi phục KH N. V. A. (K-1NVA) trước.',
      'Khôi phục KH N. V. A. (K-2NVA) trước.',
    ]);
    const masked = trashNames(rows.map((row) => shownRow(row, true)));
    expect(an.map((row) => owner(shownRow(row, true), masked)[0])).toEqual([
      ['KH N. V. A. (K-1NVA)', '(đã xóa)'],
      ['KH N. V. A. (K-2NVA)', '(đã xóa)'],
    ]);
    // Shown, the names tell them apart.
    expect(an.map((row) => line(row, rows))).toEqual([
      'Khôi phục KH Nguyễn Văn An trước.',
      'Khôi phục KH Ngô Văn Anh trước.',
    ]);
  });

  /** Two RMs "Đinh Quang Vũ" of two teams, deleted at 08:31 on 05/10 and at 17:05 on 04/10. */
  const vu = [
    { ...mai, id: 'vu-1', name: 'Đinh Quang Vũ', blocked: undefined },
    {
      ...maiTwin,
      id: 'vu-2',
      name: 'Đinh Quang Vũ',
      owner: { team: ref('Sao Mai') },
      blocked: undefined,
    },
  ] as TrashRow[];
  /** A customer of the deleted RM `vu[i]`, waiting for them. */
  const customerOf = (i: number) =>
    ({
      ...minhAnh,
      id: `c-vu-${i}`,
      name: `Khách ${i} Thử`,
      code: `K-000${i}`,
      owner: { rm: { id: vu[i]!.id, name: 'Đinh Quang Vũ', deleted: true }, team: ref('Sao Mai') },
      blocked: {
        code: 'PERSON_NOT_FOUND',
        params: { name: 'Đinh Quang Vũ', as: 'rm', id: vu[i]!.id },
      },
    }) as TrashRow;
  const vuRows = [...ROWS, ...vu, customerOf(0), customerOf(1)];

  it('a row waiting for its RM: when a deleted RM of a name another one has went', () => {
    // Their teams tell their own rows apart, which the line and "Thuộc" do not name.
    expect([0, 1].map((i) => line(customerOf(i), vuRows))).toEqual([
      'RM Đinh Quang Vũ đã xóa lúc 05/10/2026 08:31 — khôi phục RM trước.',
      'RM Đinh Quang Vũ đã xóa lúc 04/10/2026 17:05 — khôi phục RM trước.',
    ]);
    const names = trashNames(vuRows);
    expect(owner(customerOf(0), names)).toEqual([
      ['RM Đinh Quang Vũ', '(đã xóa lúc 05/10/2026 08:31)'],
      ['Sao Mai', false],
    ]);
    // In the same minute, to the second.
    const late = { ...vu[1]!, deletedAt: at(5, 8, 31, 40) } as TrashRow;
    expect(line(customerOf(1), [...ROWS, vu[0]!, late])).toBe(
      'RM Đinh Quang Vũ đã xóa lúc 05/10/2026 08:31:40 — khôi phục RM trước.',
    );
    // An RM of a name of their own, or a refusal without the id, as before.
    const linh = { code: 'PERSON_NOT_FOUND', params: { name: 'Đỗ Khánh Linh', as: 'rm' } } as const;
    expect(blockedReason(minhAnh, { ...linh, params: { ...linh.params, id: 'x' } }, names)).toBe(
      'RM Đỗ Khánh Linh đã xóa — khôi phục RM trước.',
    );
    expect(
      blockedReason(
        customerOf(0),
        { ...linh, params: { ...linh.params, name: 'Đinh Quang Vũ' } },
        names,
      ),
    ).toBe('RM Đinh Quang Vũ đã xóa — khôi phục RM trước.');
  });

  it('a meeting waiting for its coordinator or its reviewer, of a name another person has', () => {
    const khoi = [at(5, 8, 31), at(4, 17, 5)].map(
      (deletedAt, i) =>
        ({
          ...mai,
          id: `khoi-${i}`,
          name: 'Tạ Minh Khôi',
          role: 'IS',
          owner: {},
          deletedAt,
        }) as TrashRow,
    );
    const names = trashNames([...ROWS, ...khoi]);
    const block = (as: string, id: string): TrashBlock => ({
      code: 'PERSON_NOT_FOUND',
      params: { name: 'Tạ Minh Khôi', as, id },
    });
    expect(blockedReason(met, block('coordinator', 'khoi-0'), names)).toBe(
      'Người phối hợp Tạ Minh Khôi đã xóa lúc 05/10/2026 08:31 — khôi phục trước.',
    );
    expect(blockedReason(met, block('reviewer', 'khoi-1'), names)).toBe(
      'Người đánh giá Tạ Minh Khôi đã xóa lúc 04/10/2026 17:05 — khôi phục trước.',
    );
  });

  // T-633 (review of PR 1905): "Xóa lúc" goes to the minute, so the second the line names is on
  // the restore button and in the dialog of the person it names, though their teams tell them apart.
  it('the second the line names is on the button and in the dialog of the person it names', () => {
    const people = [vu[0]!, { ...vu[1]!, deletedAt: at(5, 8, 31, 40) } as TrashRow];
    const rows = [...ROWS, ...people, customerOf(0), customerOf(1)];
    const names = trashNames(rows);
    expect([0, 1].map((i) => line(customerOf(i), rows))).toEqual([
      'RM Đinh Quang Vũ đã xóa lúc 05/10/2026 08:31:00 — khôi phục RM trước.',
      'RM Đinh Quang Vũ đã xóa lúc 05/10/2026 08:31:40 — khôi phục RM trước.',
    ]);
    expect(people.map((row) => restoreLabel(row, names, TODAY))).toEqual([
      'Khôi phục nhân sự Đinh Quang Vũ · RM · Bình Minh · xóa lúc 05/10/2026 08:31:00',
      'Khôi phục nhân sự Đinh Quang Vũ · RM · Sao Mai · xóa lúc 05/10/2026 08:31:40',
    ]);
    expect(people.map((row) => restoreView(row, TODAY, names).subtitle)).toEqual([
      'Nhân sự · xóa lúc 05/10/2026 08:31:00',
      'Nhân sự · xóa lúc 05/10/2026 08:31:40',
    ]);
    // A row whose button is off opens no dialog: "Xóa lúc" says it on the row (T-652).
    const blocked = { ...people[0]!, blocked: mai.blocked! } as TrashRow;
    expect([blocked, people[1]!].map((row) => deletedCell(row, names))).toEqual([
      '05/10/2026 08:31:00',
      '05/10/2026 08:31:40',
    ]);
    // In other minutes "Xóa lúc" tells them apart: their buttons name their role and team alone.
    const apart = trashNames(vuRows);
    expect(vu.map((row) => restoreLabel(row, apart, TODAY))).toEqual([
      'Khôi phục nhân sự Đinh Quang Vũ · RM · Bình Minh',
      'Khôi phục nhân sự Đinh Quang Vũ · RM · Sao Mai',
    ]);
    expect(vu.map((row) => deletedCell(row, apart))).toEqual([
      '05/10/2026 08:31',
      '04/10/2026 17:05',
    ]);
  });

  // T-633 (review of PR 1905): two customers of one name in other stages keep buttons without their
  // code (Q3 (a)); the dialog of each names the code the line of its record names, masked too.
  // T-652: and on the row of each, which opens no dialog while its RM keeps it blocked.
  it('the code the line of a record names is on the row and in the dialog of its customer, masked too', () => {
    const lan = (n: number, stage: CustomerStage) => {
      const code = `K-LAN${n}`;
      const customer = { ...minhAnh, id: `c-lan-${n}`, name: 'Đặng Thị Lan', code, stage };
      const of = { id: customer.id, name: customer.name, code, deleted: true };
      const meeting = { ...planned, id: `a-lan-${n}`, owner: { ...planned.owner, customer: of } };
      return [
        customer,
        { ...meeting, blocked: { ...planned.blocked!, params: { name: of.name } } },
      ];
    };
    const pairs = [lan(1, 'N2'), lan(2, 'N3')] as [TrashRow, TrashRow][];
    const params = { name: 'Đỗ Khánh Linh', as: 'rm', id: 'rm-1' };
    pairs[0]![0] = { ...pairs[0]![0], blocked: { code: 'PERSON_NOT_FOUND', params } } as TrashRow;
    const rows = [...ROWS, ...pairs.flat()];
    const told = (masked: boolean) => {
      const names = trashNames(rows.map((row) => shownRow(row, masked)));
      return pairs.map(([customer, meeting]) => [
        line(meeting, rows, masked),
        recordDetail(shownRow(customer, masked), names),
        restoreView(shownRow(customer, masked), TODAY, names).title,
        restoreLabel(shownRow(customer, masked), names, TODAY),
      ]);
    };
    expect(told(false)).toEqual([
      [
        'Khôi phục KH Đặng Thị Lan (K-LAN1) trước.',
        'K-LAN1 · khôi phục kèm 7 lịch hẹn · 0 HĐ · 5 ghi chú KYC',
        'Khôi phục Đặng Thị Lan (K-LAN1)?',
        'Khôi phục KH Đặng Thị Lan · N2',
      ],
      [
        'Khôi phục KH Đặng Thị Lan (K-LAN2) trước.',
        'K-LAN2 · khôi phục kèm 7 lịch hẹn · 0 HĐ · 5 ghi chú KYC',
        'Khôi phục Đặng Thị Lan (K-LAN2)?',
        'Khôi phục KH Đặng Thị Lan · N3',
      ],
    ]);
    expect(told(true)).toEqual([
      [
        'Khôi phục KH Đ. T. L. (K-LAN1) trước.',
        'K-LAN1 · khôi phục kèm 7 lịch hẹn · 0 HĐ · 5 ghi chú KYC',
        'Khôi phục Đ. T. L. (K-LAN1)?',
        'Khôi phục KH Đ. T. L. · N2',
      ],
      [
        'Khôi phục KH Đ. T. L. (K-LAN2) trước.',
        'K-LAN2 · khôi phục kèm 7 lịch hẹn · 0 HĐ · 5 ghi chú KYC',
        'Khôi phục Đ. T. L. (K-LAN2)?',
        'Khôi phục KH Đ. T. L. · N3',
      ],
    ]);
    // A customer no record names with their code keeps the line as it was.
    expect(recordDetail(minhAnh, trashNames(rows))).toBe(recordDetail(minhAnh));
  });

  // T-662 (review of PR 2012): two customers alike in name and stage, whom no record of the trash
  // names, can be alike in every cell: the code their dialogs name is on their rows, masked too.
  // Two of one name in other stages have their badges to tell them apart, and no code (PR 2035).
  it('the code is on the rows of two customers of one name and stage no record names, not of other stages', () => {
    const twins = (names: readonly [string, string]) =>
      names.map((name, i) => ({ ...minhAnh, id: `c-${i}`, name, code: `K-TWN${i}` }) as TrashRow);
    const lines = (rows: readonly TrashRow[], masked: boolean) => {
      const names = trashNames(rows.map((row) => shownRow(row, masked)));
      return rows.map((row) => recordDetail(shownRow(row, masked), names));
    };
    const back = 'khôi phục kèm 7 lịch hẹn · 0 HĐ · 5 ghi chú KYC';
    const coded = [`K-TWN0 · ${back}`, `K-TWN1 · ${back}`];
    const same = twins(['Đặng Thị Lan', 'Đặng Thị Lan']);
    expect(lines(same, false)).toEqual(coded);
    expect(lines(same, true)).toEqual(coded);
    // Two names of one set of first letters are alike only while masked (VA6b).
    const initials = twins(['Nguyễn Văn An', 'Ngô Văn Anh']);
    expect(lines(initials, true)).toEqual(coded);
    expect(lines(initials, false)).toEqual([back, back]);
    const stages = (['N2', 'N3'] as const).map((stage, i) => ({ ...same[i]!, stage }) as TrashRow);
    expect(lines(stages, false)).toEqual([back, back]);
    expect(lines(stages, true)).toEqual([back, back]);
    const names = trashNames(stages);
    expect(stages.map((row) => restoreView(row, TODAY, names).title)).toEqual([
      'Khôi phục Đặng Thị Lan?',
      'Khôi phục Đặng Thị Lan?',
    ]);
  });
});

describe('restoreLabel (DR6-43)', () => {
  /** The name of the button of `row` in a trash of `rows`. */
  const label = (row: TrashRow, rows: readonly TrashRow[] = ROWS) =>
    restoreLabel(row, trashNames(rows), TODAY);

  it('names the customer with its stage, the person or the team the button restores', () => {
    expect(label(minhAnh)).toBe('Khôi phục KH Trịnh Minh Anh · N3');
    expect(label(mai)).toBe('Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh');
    expect(label(binhMinh)).toBe('Khôi phục team Bình Minh');
  });

  // Owner 25/10/2026 (review of PR 833): names of customers may repeat, as their badges tell apart.
  it('tells apart two customers of the same name by their stage', () => {
    const other = { ...minhAnh, id: 'c2', code: 'K-3MD8', stage: 'ON_HOLD' } as TrashRow;
    const rows = [...ROWS, other];
    expect(label(other, rows)).toBe('Khôi phục KH Trịnh Minh Anh · Tạm hoãn');
    expect(label(minhAnh, rows)).toBe('Khôi phục KH Trịnh Minh Anh · N3');
  });

  // Q3 (a), Owner 31/10/2026 (DR6-151): two customers of one name and one stage in the trash take
  // their code, as mockup 9b names two of one name ("<tên> (<mã>)"); a third name stays bare.
  it('tells apart two customers of the same name and stage by their code (DR6-151)', () => {
    const twin = { ...minhAnh, id: 'c2', code: 'K-3MD8' } as TrashRow;
    const rows = [...ROWS, twin];
    expect(label(minhAnh, rows)).toBe('Khôi phục KH Trịnh Minh Anh (K-7QX2) · N3');
    expect(label(twin, rows)).toBe('Khôi phục KH Trịnh Minh Anh (K-3MD8) · N3');
    const lan = { ...minhAnh, id: 'c3', code: 'K-9TB1', name: 'Hoàng Ngọc Lan' } as TrashRow;
    expect(label(lan, [...rows, lan])).toBe('Khôi phục KH Hoàng Ngọc Lan · N3');
  });

  // DR6-151: the role is the second line of the cell, the team is "Thuộc" (Q3 (a)).
  it('names a person with their role and team, which tell apart two people of a name', () => {
    const namesake = { ...bao, id: 'r3', name: 'Vương Thị Mai' } as TrashRow;
    expect(label(namesake)).toBe('Khôi phục nhân sự Vương Thị Mai · TL · Sao Mai');
    const moved = { ...mai, id: 'r4', owner: { team: ref('Sao Mai') } } as TrashRow;
    expect(label(moved)).toBe('Khôi phục nhân sự Vương Thị Mai · RM · Sao Mai');
    // An IS or a BDM has no team.
    expect(label({ ...mai, id: 'r5', role: 'IS', owner: {} } as TrashRow)).toBe(
      'Khôi phục nhân sự Vương Thị Mai · IS',
    );
  });

  it('names an appointment or a policy by its day, its status and its customer', () => {
    expect(label(met)).toBe('Khôi phục lịch hẹn 02/10/2026 09:30 · Đã gặp của KH Phạm Gia Bảo');
    expect(label({ ...planned, time: null })).toBe(
      'Khôi phục lịch hẹn 06/10/2026 · Chưa ghi kết quả của KH Trịnh Minh Anh',
    );
    expect(restoreLabel(planned, new Map(), calendarDate(2026, 10, 6))).toBe(
      'Khôi phục lịch hẹn 06/10/2026 14:00 · Dự kiến của KH Trịnh Minh Anh',
    );
    expect(label(policy)).toBe(
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp của KH Hoàng Ngọc Lan',
    );
  });

  // Review of PR 748: what tells two rows apart on screen is what tells their buttons apart, by
  // construction rather than by a second sentence to keep in step with the cell, which draws the
  // badge of `recordBadge` (review of PR 846): a badge added there names the button too.
  it('names the record as the first line of its "Bản ghi" cell does, with the badge there', () => {
    for (const row of [...ROWS, issuedPolicy]) {
      const badge = recordBadge(row);
      const record = badge ? `${recordTitle(row, TODAY)} · ${badge.text}` : recordTitle(row, TODAY);
      expect(label(row)).toContain(` ${record}`);
    }
  });

  it('tells apart the buttons of a whole trash', () => {
    expect(new Set(ROWS.map((row) => label(row))).size).toBe(ROWS.length);
  });

  /** A meeting on 20/10 and a policy like `policy`, of `customer` (CLR5-A1). */
  const recordsOf = (customer: ReturnType<typeof customerRef>, n: number): TrashRow[] => {
    const owner = { customer, rm: ref('Hồ Ngọc Yến') };
    return [
      {
        ...planned,
        id: `a${n}`,
        date: calendarDate(2026, 10, 20),
        time: '09:00',
        owner,
        blocked: undefined,
      } as TrashRow,
      { ...policy, id: `p${n}`, owner } as TrashRow,
    ];
  };
  const ha = recordsOf(customerRef('Trần Thu Hà', 'K-GBYX'), 6);
  const otherHa = recordsOf({ ...customerRef('Trần Thu Hà', 'K-5R8A'), id: 'id-Hà-2' }, 7);

  // Q1 (a), Owner 05/11/2026 (DR6-160): "của KH <tên>" names the code when another customer of the
  // trash has the name, as mockup 9b names two of one name ("<tên> (<mã>)").
  it('tells apart the records of two customers of one name by their code (DR6-160)', () => {
    const rows = [...ROWS, ...ha, ...otherHa];
    expect([...ha, ...otherHa].map((row) => label(row, rows))).toEqual([
      'Khôi phục lịch hẹn 20/10/2026 09:00 · Dự kiến của KH Trần Thu Hà (K-GBYX)',
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp của KH Trần Thu Hà (K-GBYX)',
      'Khôi phục lịch hẹn 20/10/2026 09:00 · Dự kiến của KH Trần Thu Hà (K-5R8A)',
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp của KH Trần Thu Hà (K-5R8A)',
    ]);
    // The records of one customer only, a customer row of theirs among them, keep the name alone.
    for (const row of ROWS) expect(label(row, rows)).toBe(label(row));
    expect(ha.map((row) => label(row, [...ROWS, ...ha]))).toEqual([
      'Khôi phục lịch hẹn 20/10/2026 09:00 · Dự kiến của KH Trần Thu Hà',
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp của KH Trần Thu Hà',
    ]);
  });

  it("names the code when the other customer of the name is a deleted one's row (DR6-160)", () => {
    const giaBao = { ...minhAnh, id: 'c5', name: 'Phạm Gia Bảo', code: 'K-W3RT' } as TrashRow;
    const rows = [...ROWS, giaBao];
    expect(label(met, rows)).toBe(
      'Khôi phục lịch hẹn 02/10/2026 09:30 · Đã gặp của KH Phạm Gia Bảo (K-4PGB)',
    );
    // The customer's own button: no other customer of the name and the stage (DR6-151).
    expect(label(giaBao, rows)).toBe('Khôi phục KH Phạm Gia Bảo · N3');
  });

  // Q1 (a) (DR6-160): two people alike in name, role and team differ by when each was deleted, as
  // the column "Xóa lúc" tells them apart.
  it('tells apart two people of one name, role and team by when they were deleted (DR6-160)', () => {
    const rows = [...ROWS, maiTwin];
    expect(label(mai, rows)).toBe(
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 05/10/2026 08:31',
    );
    expect(label(maiTwin, rows)).toBe(
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 04/10/2026 17:05',
    );
    // Their role or their team tells them apart already (DR6-151).
    for (const other of [
      { ...maiTwin, role: 'TL' },
      { ...maiTwin, owner: { team: ref('Sao Mai') } },
    ] as TrashRow[]) {
      expect(label(mai, [...ROWS, other])).toBe('Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh');
      expect(label(other, [...ROWS, other])).not.toContain('xóa lúc');
    }
    // An IS has no team: two of one name are alike in all the rest.
    const is = { ...mai, id: 'r7', role: 'IS', owner: {} } as TrashRow;
    const isTwin = { ...is, id: 'r8', deletedAt: at(4, 17, 5) } as TrashRow;
    expect(label(isTwin, [...ROWS, is, isTwin])).toBe(
      'Khôi phục nhân sự Vương Thị Mai · IS · xóa lúc 04/10/2026 17:05',
    );
  });

  // Review of PR 1072: "Xóa lúc" goes to the minute, which two people alike deleted within one
  // minute share; their buttons name the second, and only theirs.
  it('names the second of two people alike deleted in the same minute (review of PR 1072)', () => {
    const early = { ...mai, deletedAt: at(5, 8, 31, 5) } as TrashRow;
    const late = { ...mai, id: 'r9', deletedAt: at(5, 8, 31, 40) } as TrashRow;
    const rows = [...ROWS.filter((row) => row !== mai), early, late, maiTwin];
    expect([early, late, maiTwin].map((row) => label(row, rows))).toEqual([
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 05/10/2026 08:31:05',
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 05/10/2026 08:31:40',
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 04/10/2026 17:05',
    ]);
    // A namesake of another role deleted in the same minute: the line of a row she keeps blocked
    // names the second, and so does her button (T-633, review of PR 1905).
    const other = { ...late, id: 'r10', role: 'TL' } as TrashRow;
    expect(label(early, [...ROWS.filter((row) => row !== mai), early, other, maiTwin])).toBe(
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 05/10/2026 08:31:05',
    );
  });

  // Teams of one name: `trashNames: teams of one name` (review of PR 1072).
  it('tells apart the buttons of a trash of namesakes, deleted within a minute too (DR6-160)', () => {
    const twin = { ...minhAnh, id: 'c2', code: 'K-3MD8' } as TrashRow;
    const inAMinute = [
      { ...mai, id: 'r9', deletedAt: at(5, 8, 31, 40) },
      { ...binhMinh, id: 't2', deletedAt: at(5, 8, 33, 20) },
    ] as TrashRow[];
    for (const rows of [
      [...ROWS, twin, maiTwin, ...ha, ...otherHa],
      [...ROWS, ...inAMinute],
    ]) {
      expect(new Set(rows.map((row) => label(row, rows))).size).toBe(rows.length);
    }
  });

  // DR6-184 (CLR6-A1): names read alike as the search reads them, case and marks aside.
  it('reads alike names that differ only in case or where the tone mark sits (DR6-184)', () => {
    const lower = { ...minhAnh, id: 'c2', name: 'trịnh minh anh', code: 'K-3MD8' } as TrashRow;
    expect([minhAnh, lower].map((row) => label(row, [...ROWS, lower]))).toEqual([
      'Khôi phục KH Trịnh Minh Anh (K-7QX2) · N3',
      'Khôi phục KH trịnh minh anh (K-3MD8) · N3',
    ]);
    const thuy = recordsOf(customerRef('Nguyễn Thị Thuý', 'K-1THY'), 11);
    const thuyAgain = recordsOf({ ...customerRef('Nguyễn Thị Thúy', 'K-2THY'), id: 'id-Thúy' }, 12);
    const rows = [...ROWS, ...thuy, ...thuyAgain];
    expect([thuy[0]!, thuyAgain[0]!].map((row) => label(row, rows))).toEqual([
      'Khôi phục lịch hẹn 20/10/2026 09:00 · Dự kiến của KH Nguyễn Thị Thuý (K-1THY)',
      'Khôi phục lịch hẹn 20/10/2026 09:00 · Dự kiến của KH Nguyễn Thị Thúy (K-2THY)',
    ]);
    const upper = { ...maiTwin, name: 'VƯƠNG THỊ MAI' } as TrashRow;
    expect(label(upper, [...ROWS, upper])).toBe(
      'Khôi phục nhân sự VƯƠNG THỊ MAI · RM · Bình Minh · xóa lúc 04/10/2026 17:05',
    );
    const team = { ...remade, name: 'bình minh' } as TrashRow;
    expect(label(team, [...ROWS, team])).toBe(
      'Khôi phục team bình minh · xóa lúc 09/10/2026 14:20',
    );
  });

  // DR6-184 (CXR6-E2): the deletion to the millisecond when two alike share the second too.
  it('names the millisecond of two people alike deleted in the same second (DR6-184)', () => {
    const second = (ms: number) => new Date(2026, 9, 5, 8, 31, 5, ms).toISOString();
    const early = { ...mai, deletedAt: second(10) } as TrashRow;
    const late = { ...mai, id: 'r9', deletedAt: second(990) } as TrashRow;
    const rows = [...ROWS.filter((row) => row !== mai), early, late, maiTwin];
    expect([early, late, maiTwin].map((row) => label(row, rows))).toEqual([
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 05/10/2026 08:31:05 (10\u00a0ms)',
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 05/10/2026 08:31:05 (990\u00a0ms)',
      'Khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 04/10/2026 17:05',
    ]);
  });

  // DR6-184 (WBR6-E1): two records alike in all their button says differ by their deletion.
  it('tells apart two appointments or two policies alike in all the rest by their deletion', () => {
    const metTwin = { ...met, id: 'a8', deletedAt: at(9, 11, 5, 40) } as TrashRow;
    const policyTwin = { ...policy, id: 'p8', deletedAt: at(7, 8, 0) } as TrashRow;
    const rows = [...ROWS, metTwin, policyTwin];
    expect([met, metTwin, policy, policyTwin].map((row) => label(row, rows))).toEqual([
      'Khôi phục lịch hẹn 02/10/2026 09:30 · Đã gặp · xóa lúc 09/10/2026 11:05:00 của KH Phạm Gia Bảo',
      'Khôi phục lịch hẹn 02/10/2026 09:30 · Đã gặp · xóa lúc 09/10/2026 11:05:40 của KH Phạm Gia Bảo',
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp · xóa lúc 06/10/2026 17:20 của KH Hoàng Ngọc Lan',
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp · xóa lúc 07/10/2026 08:00 của KH Hoàng Ngọc Lan',
    ]);
    // Another status, day or customer already tells them apart.
    const noShow = { ...metTwin, status: 'NO_SHOW', stageAfter: null } as TrashRow;
    expect(label(noShow, [...ROWS, noShow])).not.toContain('xóa lúc');
  });

  it('tells apart two policies of a customer submitted the same day by their FYP (DR6-99)', () => {
    const other = { ...policy, id: 'p2', submittedFyp: 100_000_000 } as TrashRow;
    expect(label(other)).toBe(
      'Khôi phục HĐ Nộp 15/09/2026 · 100,000,000 VNĐ · Đã nộp của KH Hoàng Ngọc Lan',
    );
    expect(label(other)).not.toBe(label(policy));
  });

  // DR6-119: the "Bản ghi" cell of such rows differs by the status, and so must the button's name.
  it('tells apart two appointments of a customer at the same time by their status (DR6-119)', () => {
    const noShow = { ...met, id: 'a4', status: 'NO_SHOW', stageAfter: null } as TrashRow;
    const cancelled = { ...noShow, id: 'a5', status: 'CANCELLED' } as TrashRow;
    expect(label(noShow)).toBe(
      'Khôi phục lịch hẹn 02/10/2026 09:30 · Không đến của KH Phạm Gia Bảo',
    );
    expect(label(cancelled)).toBe('Khôi phục lịch hẹn 02/10/2026 09:30 · Hủy của KH Phạm Gia Bảo');
  });

  it('tells apart a policy submitted and one issued, the same day, the same FYP (DR6-119)', () => {
    expect(label(issuedPolicy)).toBe(
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã phát hành của KH Hoàng Ngọc Lan',
    );
    expect(label(issuedPolicy)).not.toBe(label(policy));
  });

  it('leaves "của KH" out for a row with no customer, which the foreign key keeps from existing', () => {
    expect(label({ ...met, owner: { rm: ref('Bùi Anh Tuấn') } } as TrashRow)).toBe(
      'Khôi phục lịch hẹn 02/10/2026 09:30 · Đã gặp',
    );
    expect(label({ ...policy, owner: {} } as TrashRow)).toBe(
      'Khôi phục HĐ Nộp 15/09/2026 · 24,000,000 VNĐ · Đã nộp',
    );
  });
});

describe('TRASH_MORE', () => {
  it('words the foot of a trash over a hundred records, thousands grouped (DR-03)', () => {
    expect(TRASH_MORE.shown(100, 1240)).toBe('Đang hiện 100 / 1,240 bản ghi');
    expect(TRASH_MORE.more(100)).toBe('Hiện thêm 100 bản ghi');
    expect(TRASH_MORE.all(1240)).toBe('Đã hiện hết 1,240 bản ghi');
  });
});

describe('deletedAtText', () => {
  it('shows the moment of the deletion in local time', () => {
    expect(deletedAtText(minhAnh)).toBe('10/10/2026 16:42');
  });

  it('shows the second with `seconds` (review of PR 1072)', () => {
    const row = { ...minhAnh, deletedAt: at(10, 16, 42, 7) } as TrashRow;
    expect(deletedAtText(row)).toBe('10/10/2026 16:42');
    expect(deletedAtText(row, { seconds: true })).toBe('10/10/2026 16:42:07');
  });
});

describe('blockedReason (mockup 11d)', () => {
  const reason = (row: TrashRow, blocked: TrashBlock) => blockedReason(row, blocked);

  it('E2: the RM deleted', () => {
    expect(
      reason(minhAnh, { code: 'PERSON_NOT_FOUND', params: { name: 'Đỗ Khánh Linh', as: 'rm' } }),
    ).toBe('RM Đỗ Khánh Linh đã xóa — khôi phục RM trước.');
  });

  it('E3: the RM now a TL', () => {
    expect(
      reason(minhAnh, { code: 'RM_REQUIRED', params: { name: 'Đỗ Khánh Linh', role: 'TL' } }),
    ).toBe('Đỗ Khánh Linh nay là TL, không phụ trách KH được — đổi lại vai trò RM trước.');
  });

  it('E4: the customer deleted', () => {
    expect(reason(planned, planned.blocked!)).toBe('Khôi phục KH Trịnh Minh Anh trước.');
  });

  it('E6, E8: the stage changed after the meeting (D10)', () => {
    expect(reason(blockedMet, blockedMet.blocked!)).toBe(
      'Nhóm KH đã đổi ngày 05/10/2026, sau ngày cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10).',
    );
  });

  it('E20: the stage changed on the day of the meeting, recorded after the deletion (DR6-94)', () => {
    const sameDay = {
      code: 'TRANSITION_BEFORE_LATEST',
      params: { date: '28/09/2026', sameDay: 1 },
    } as const;
    expect(reason(blockedMet, sameDay)).toBe(
      'Nhóm KH đã đổi ngày 28/09/2026, ghi sau lúc xóa cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10).',
    );
  });

  // The command flags the same day: the sentence never hangs on how the day is written.
  it('E20: goes by the flag of the command, not by a day written as the row writes it', () => {
    const block = (params: TrashBlock['params']) =>
      reason(blockedMet, { code: 'TRANSITION_BEFORE_LATEST', params });
    expect(block({ date: '28/09/2026' })).toBe(
      'Nhóm KH đã đổi ngày 28/09/2026, sau ngày cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10).',
    );
    expect(block({ date: '2026-09-28', sameDay: 1 })).toBe(
      'Nhóm KH đã đổi ngày 2026-09-28, ghi sau lúc xóa cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10).',
    );
  });

  it('E20 as the trash finds it: a change by hand on the meeting day after the deletion', async () => {
    const day = calendarDate(2026, 10, 2);
    const app = await openAppData({
      today: () => calendarDate(2026, 10, 11),
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rmId = createPerson(db, { name: 'Bùi Anh Tuấn', role: 'RM', teamId: team.id }).id;
        const customer = createCustomer(db, { name: 'Phạm Gia Bảo', rmId, stage: 'N3', date: day });
        const meeting = scheduleAppointment(db, {
          customerId: customer.id,
          rmId,
          date: day,
          triggerType: 'REFERRAL',
        });
        const met = { status: 'MET', stageAfter: 'N2', nextStep: 'Gửi minh họa' } as const;
        recordMeetingOutcome(db, meeting.id, met);
        softDeleteAppointment(db, meeting.id);
        changeStageManually(db, customer.id, { to: 'N1', date: day });
      },
    });
    const [row] = listTrash(app.db());
    expect(blockedReason(row!, row!.blocked!)).toBe(
      'Nhóm KH đã đổi ngày 02/10/2026, ghi sau lúc xóa cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10).',
    );
  });

  it('TR-3: a closed customer reopens only to N3', () => {
    expect(reason(met, { code: 'INVALID_TRANSITION', params: { from: 'LOST', to: 'N2' } })).toBe(
      'KH đang Mất cơ hội, chỉ mở lại được về N3 — không chuyển sang N2.',
    );
  });

  it('E9: a coordinator deleted; a reviewer deleted', () => {
    expect(
      reason(met, { code: 'PERSON_NOT_FOUND', params: { name: 'Phó Đức Huy', as: 'coordinator' } }),
    ).toBe('Người phối hợp Phó Đức Huy đã xóa — khôi phục trước.');
    expect(
      reason(met, { code: 'PERSON_NOT_FOUND', params: { name: 'Vũ Thanh Tâm', as: 'reviewer' } }),
    ).toBe('Người đánh giá Vũ Thanh Tâm đã xóa — khôi phục trước.');
  });

  it('E10: the reviewer now an RM; a coordinator likewise', () => {
    expect(
      reason(met, { code: 'INVALID_REVIEWER', params: { name: 'Vũ Thanh Tâm', role: 'RM' } }),
    ).toBe('Người đánh giá Vũ Thanh Tâm nay là RM.');
    expect(
      reason(met, { code: 'INVALID_COORDINATOR', params: { name: 'Phó Đức Huy', role: 'RM' } }),
    ).toBe('Người phối hợp Phó Đức Huy nay là RM.');
  });

  it('TR-5: an outcome after today', () => {
    expect(reason(met, { code: 'OUTCOME_IN_FUTURE', params: { date: '14/10/2026' } })).toBe(
      'Kết quả ngày 14/10/2026 sau hôm nay.',
    );
  });

  it('E13, TR-5: a policy submitted or issued after today', () => {
    expect(
      reason(policy, {
        code: 'DATE_IN_FUTURE',
        params: { date: '20/10/2026', field: 'submitted' },
      }),
    ).toBe('Ngày nộp 20/10/2026 sau hôm nay.');
    expect(
      reason(policy, { code: 'DATE_IN_FUTURE', params: { date: '12/10/2026', field: 'issued' } }),
    ).toBe('Ngày phát hành 12/10/2026 sau hôm nay.');
    // B1a, from an imported file only: the day said, as of the other two (review of PR 1467).
    expect(
      reason(issuedPolicy, {
        code: 'DATE_IN_FUTURE',
        params: { date: '14/10/2026', field: 'cancelled' },
      }),
    ).toBe('Ngày hủy 14/10/2026 sau hôm nay.');
  });

  it('E14: the team deleted', () => {
    expect(reason(mai, mai.blocked!)).toBe('Khôi phục team Bình Minh trước.');
  });

  it("E15: the team has another TL, named with the person's team", () => {
    expect(reason(bao, bao.blocked!)).toBe('Sao Mai đã có TL Nguyễn Thu Hà.');
  });

  it('E16: another team took the name', () => {
    expect(reason(binhMinh, { code: 'TEAM_NAME_TAKEN', params: { name: 'Bình Minh' } })).toBe(
      'Đã có team Bình Minh — đổi tên team kia trước.',
    );
  });

  // T-581: the trash has no Họ tên field, so the sentence of dialog 9a would not do.
  it('E16 for a person: another person of the team took the name', () => {
    const taken: TrashBlock = {
      code: 'PERSON_NAME_TAKEN',
      params: { name: 'Vương Thị Mai', team: 'Bình Minh' },
    };
    expect(reason(mai, taken)).toBe(
      'Team Bình Minh đã có Vương Thị Mai — đổi tên người kia trước.',
    );
  });

  // Never "{team}" bare: the team the name is taken in is the person's own, as for a TL (NEON-1790-6).
  it('E16 for a person names the team of the row when the refusal does not', () => {
    const taken: TrashBlock = { code: 'PERSON_NAME_TAKEN', params: { name: 'Vương Thị Mai' } };
    expect(reason(mai, taken)).toBe(
      'Team Bình Minh đã có Vương Thị Mai — đổi tên người kia trước.',
    );
  });

  it("falls back to the command's own message for a reason without a sentence of its own", () => {
    expect(reason(mai, { code: 'TEAM_REQUIRED', params: { role: 'RM' } })).toBe(
      'RM phải thuộc một team.',
    );
    expect(reason(minhAnh, { code: 'PERSON_NOT_FOUND' })).toBe(
      'Nhân sự không còn trong dữ liệu (có thể đã bị xóa).',
    );
    expect(reason({ ...bao, owner: {} }, bao.blocked!)).toBe('Team này đã có TL: Nguyễn Thu Hà.');
  });

  // Never a slot bare, as "{role}" (review of PR 1792): a refusal lacking a slot of its sentence
  // reads as the command's own message. The command always gives them; a file need not.
  it.each([
    { code: 'RM_REQUIRED', params: { name: 'Đỗ Khánh Linh' } },
    { code: 'INVALID_REVIEWER', params: { name: 'Vũ Thanh Tâm' } },
    { code: 'INVALID_COORDINATOR', params: { name: 'Phó Đức Huy' } },
    { code: 'PERSON_NOT_FOUND', params: { as: 'rm', id: 'x' } },
    { code: 'DATE_IN_FUTURE', params: { field: 'issued' } },
  ] as TrashBlock[])('$code without a slot of its sentence', (block) => {
    const text = reason(met, block);
    expect(text).not.toContain('{');
    expect(text).toBe(errorMessage(new DbError(block.code, block.params)));
  });
});

// In English "stage after N2" reads as the stage that comes after N2 (GPT-1903-2).
describe('the stage after the meeting, in English', () => {
  it('names the stage after the meeting in full, in the row and in the restore dialog', () => {
    try {
      setDataCurrency('VND', 'en');
      expect(recordDetail(blockedMet)).toBe('stage after meeting N2');
      expect(restoreView(met, TODAY).facts[0]).toEqual({
        term: 'Outcome',
        text: 'Met · stage after meeting',
        stage: 'N2',
      });
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });
});

const keptMet = {
  ...met,
  id: 'a4',
  effect: { kind: 'stageKept', stage: 'N2' },
} as TrashRow;

/** E11: a planned appointment of a past day, not blocked. */
const pastPlanned = {
  ...planned,
  id: 'a5',
  date: calendarDate(2026, 9, 30),
  time: '10:00',
  owner: { customer: customerRef('Phạm Gia Bảo', 'K-4PGB'), rm: ref('Bùi Anh Tuấn') },
  blocked: undefined,
} as TrashRow;

describe('restoreView (mockup 11b, 11c; TR-8)', () => {
  it('E1: a customer, with the records that come back with it and those left in the trash', () => {
    const view = restoreView(minhAnh, TODAY);
    expect(view.title).toBe('Khôi phục Trịnh Minh Anh?');
    expect(view.subtitle).toBe('KH · xóa lúc 10/10/2026 16:42');
    expect(view.facts).toEqual([
      { term: 'Nhóm', stage: 'N3' },
      { term: 'RM', text: 'Đỗ Khánh Linh · Sao Mai' },
      {
        term: 'Hiện lại cùng KH',
        text: '7 lịch hẹn (3 đã gặp · 1 lần tính RF) · 0 HĐ · 5 ghi chú KYC · 2 phân tích AI',
      },
    ]);
    expect(view.effect).toEqual({
      body: 'KH và các bản ghi trên vào lại danh sách và chỉ số theo đúng ngày của từng bản ghi. Lịch hẹn / HĐ đã xóa riêng trước đó vẫn ở Thùng rác (1 lịch hẹn), khôi phục riêng sau.',
    });
  });

  it('a customer with nothing deleted on its own, or policies only', () => {
    const body = (appointmentsInTrash: number, policiesInTrash: number) =>
      restoreView(
        {
          ...minhAnh,
          effect: { ...minhAnh.effect, appointmentsInTrash, policiesInTrash },
        } as TrashRow,
        TODAY,
      ).effect.body;
    expect(body(0, 0)).toBe(
      'KH và các bản ghi trên vào lại danh sách và chỉ số theo đúng ngày của từng bản ghi.',
    );
    expect(body(0, 2)).toContain('vẫn ở Thùng rác (2 HĐ), khôi phục riêng sau.');
    expect(body(1_200, 1)).toContain('vẫn ở Thùng rác (1,200 lịch hẹn · 1 HĐ)');
  });

  it('E5: a met appointment records its stage change again, with its RF', () => {
    const view = restoreView(met, TODAY);
    expect(view.title).toBe('Khôi phục lịch hẹn 02/10/2026 09:30?');
    expect(view.subtitle).toBe('KH Phạm Gia Bảo · RM Bùi Anh Tuấn');
    expect(view.facts).toEqual([
      { term: 'Kết quả', text: 'Đã gặp · nhóm sau', stage: 'N2' },
      { term: 'Nhóm KH hiện tại', stage: 'N3' },
    ]);
    expect(view.effect).toEqual({
      title: 'Nhóm KH: N3 → N2 từ 02/10/2026',
      body: 'Ghi lại chuyển nhóm của cuộc gặp; tính 1 RF cho Bùi Anh Tuấn trong kỳ có ngày 02/10/2026.',
    });
  });

  it('a met appointment whose change counts no RF', () => {
    const date = calendarDate(2026, 10, 2);
    const view = restoreView(
      {
        ...met,
        stageAfter: 'N3',
        effect: { kind: 'stageChange', from: 'N2', to: 'N3', date, rf: false },
      } as TrashRow,
      TODAY,
    );
    expect(view.effect).toEqual({
      title: 'Nhóm KH: N2 → N3 từ 02/10/2026',
      body: 'Ghi lại chuyển nhóm của cuộc gặp; chuyển nhóm này không tính RF.',
    });
  });

  it('E7: a met appointment whose customer is already in its stage after', () => {
    const view = restoreView(keptMet, TODAY);
    expect(view.facts).toEqual([
      { term: 'Kết quả', text: 'Đã gặp · nhóm sau', stage: 'N2' },
      { term: 'Nhóm KH hiện tại', stage: 'N2' },
    ]);
    expect(view.effect).toEqual({
      title: 'Nhóm KH giữ N2',
      body: 'KH đã ở nhóm sau cuộc gặp nên không ghi thêm chuyển nhóm; cuộc hẹn này không tính RF.',
    });
  });

  it('E18: a met appointment that kept the stage when deleted leaves the stage', () => {
    const view = restoreView(
      { ...met, stageAfter: 'N3', effect: { kind: 'none' } } as TrashRow,
      TODAY,
    );
    expect(view.facts).toEqual([{ term: 'Kết quả', text: 'Đã gặp · nhóm sau', stage: 'N3' }]);
    expect(view.effect).toEqual({
      title: 'Không đổi nhóm KH',
      body: 'Lịch hẹn vào lại danh sách Lịch hẹn và hồ sơ KH theo ngày của lịch.',
    });
  });

  // NT-TR-07, Owner 04/11/2026 (a): a planned appointment of a past day has no outcome recorded
  // yet, as `statusLabel` writes it on every other screen; the stage stays all the same.
  it('E11: another appointment leaves the stage', () => {
    const view = restoreView(pastPlanned, TODAY);
    expect(view.title).toBe('Khôi phục lịch hẹn 30/09/2026 10:00?');
    expect(view.facts).toEqual([{ term: 'Trạng thái', text: 'Chưa ghi kết quả' }]);
    expect(view.effect).toEqual({
      title: 'Không đổi nhóm KH',
      body: 'Lịch hẹn vào lại danh sách Lịch hẹn và hồ sơ KH theo ngày của lịch.',
    });
    const noTime = restoreView({ ...pastPlanned, time: null } as TrashRow, TODAY);
    expect(noTime.title).toBe('Khôi phục lịch hẹn 30/09/2026?');
    expect(noTime.facts).toEqual([{ term: 'Trạng thái', text: 'Chưa ghi kết quả' }]);
  });

  it('E11: a planned appointment of today or later is still planned', () => {
    for (const today of [calendarDate(2026, 9, 30), calendarDate(2026, 9, 29)]) {
      const view = restoreView(pastPlanned, today);
      expect(view.facts).toEqual([{ term: 'Trạng thái', text: 'Dự kiến' }]);
      expect(view.effect.title).toBe('Không đổi nhóm KH');
    }
  });

  it('E11: an appointment of another status before today keeps its status', () => {
    const facts = (status: string) =>
      restoreView({ ...pastPlanned, status } as TrashRow, TODAY).facts;
    expect(facts('NO_SHOW')).toEqual([{ term: 'Trạng thái', text: 'Không đến' }]);
    expect(facts('RESCHEDULED')).toEqual([{ term: 'Trạng thái', text: 'Dời lịch' }]);
    expect(facts('CANCELLED')).toEqual([{ term: 'Trạng thái', text: 'Hủy' }]);
  });

  it('a policy, a person and a team', () => {
    expect(restoreView(policy, TODAY)).toEqual({
      title: 'Khôi phục HĐ nộp 15/09/2026?',
      subtitle: 'KH Hoàng Ngọc Lan · RM Hoàng Nhật Minh',
      facts: [
        { term: 'FYP nộp', text: '24,000,000 VNĐ' },
        { term: 'Trạng thái', text: 'Đã nộp' },
      ],
      effect: { body: 'HĐ vào lại hồ sơ KH và chỉ số theo ngày nộp / phát hành.' },
    });
    const issued = {
      ...policy,
      issuedDate: calendarDate(2026, 9, 30),
      issuedFyp: 20_000_000,
    } as TrashRow;
    expect(restoreView(issued, TODAY).facts).toEqual([
      { term: 'FYP nộp', text: '24,000,000 VNĐ' },
      { term: 'Trạng thái', text: 'Đã phát hành 30/09/2026 · 20,000,000 VNĐ' },
    ]);
    const cancelled = { ...issued, cancelledDate: calendarDate(2026, 10, 2) } as TrashRow;
    expect(restoreView(cancelled, TODAY).facts).toEqual([
      { term: 'FYP nộp', text: '24,000,000 VNĐ' },
      { term: 'Trạng thái', text: 'Đã hủy 02/10/2026 · phát hành 30/09/2026 · 20,000,000 VNĐ' },
    ]);
    // A cancelled one comes back into the cancellation figures too (golden mục 4.4 point 7, T-582).
    expect(restoreView(issued, TODAY).effect).toEqual(restoreView(policy, TODAY).effect);
    expect(restoreView(cancelled, TODAY).effect).toEqual({
      body: 'HĐ vào lại hồ sơ KH và chỉ số theo ngày nộp / phát hành / hủy: kỳ có ngày hủy lại trừ FYP hủy của HĐ.',
    });
    const lan = { ...mai, owner: { team: ref('Bình Minh') }, blocked: undefined } as TrashRow;
    expect(restoreView(lan, TODAY)).toEqual({
      title: 'Khôi phục Vương Thị Mai?',
      subtitle: 'Nhân sự · xóa lúc 05/10/2026 08:31',
      facts: [
        { term: 'Vai trò', text: 'RM' },
        { term: 'Team', text: 'Bình Minh' },
      ],
      effect: { body: 'Nhân sự vào lại Team & nhân sự; dữ liệu cũ của người này giữ nguyên.' },
    });
    expect(restoreView({ ...lan, role: 'BD', owner: {} } as TrashRow, TODAY).facts).toEqual([
      { term: 'Vai trò', text: 'BD' },
    ]);
    expect(restoreView(binhMinh, TODAY)).toEqual({
      title: 'Khôi phục Bình Minh?',
      subtitle: 'Team · xóa lúc 05/10/2026 08:33',
      facts: [],
      effect: {
        body: 'Team vào lại Team & nhân sự. Thành viên đã xóa chưa về kèm — khôi phục từng người sau.',
      },
    });
  });

  // DR6-184 (CLR6-F1): the dialog says what the button that opened it says of the record, so the
  // dialogs of two namesakes differ as their buttons do (`trashNames`).
  it('names a record as its restore button does, apart from a namesake', () => {
    const twin = { ...minhAnh, id: 'c2', code: 'K-3MD8' } as TrashRow;
    const metTwin = { ...met, id: 'a8', deletedAt: at(9, 11, 5, 40) } as TrashRow;
    const giaBao = { ...minhAnh, id: 'c5', name: 'Phạm Gia Bảo', code: 'K-W3RT' } as TrashRow;
    const early = { ...mai, deletedAt: at(5, 8, 31, 5) } as TrashRow;
    const late = { ...mai, id: 'r9', deletedAt: at(5, 8, 31, 40) } as TrashRow;
    const third = { ...remade, id: 't3', deletedAt: at(9, 14, 20, 30) } as TrashRow;
    const rows = [...ROWS.filter((row) => row !== mai), twin, metTwin, giaBao, early, late];
    const names = trashNames([...rows, remade, third]);
    const view = (row: TrashRow) => restoreView(row, TODAY, names);
    expect([minhAnh, twin].map((row) => view(row).title)).toEqual([
      'Khôi phục Trịnh Minh Anh (K-7QX2)?',
      'Khôi phục Trịnh Minh Anh (K-3MD8)?',
    ]);
    expect([met, metTwin].map((row) => view(row).subtitle)).toEqual([
      'KH Phạm Gia Bảo (K-4PGB) · RM Bùi Anh Tuấn · xóa lúc 09/10/2026 11:05:00',
      'KH Phạm Gia Bảo (K-4PGB) · RM Bùi Anh Tuấn · xóa lúc 09/10/2026 11:05:40',
    ]);
    expect([early, late, remade].map((row) => view(row).subtitle)).toEqual([
      'Nhân sự · xóa lúc 05/10/2026 08:31:05',
      'Nhân sự · xóa lúc 05/10/2026 08:31:40',
      'Team · xóa lúc 09/10/2026 14:20:00',
    ]);
    // A record of a name and a deletion of its own reads as before.
    expect(view(policy)).toEqual(restoreView(policy, TODAY));
    expect(view(giaBao).title).toBe('Khôi phục Phạm Gia Bảo?');
  });

  it('names two customers of one set of first letters by their code while names are masked', () => {
    const an = { ...minhAnh, name: 'Nguyễn Văn An' } as TrashRow;
    const anh = { ...minhAnh, id: 'c2', name: 'Ngô Văn Anh', code: 'K-3MD8' } as TrashRow;
    const shown = [...ROWS.filter((row) => row !== minhAnh), an, anh].map((row) =>
      shownRow(row, true),
    );
    const names = trashNames(shown);
    expect([an, anh].map((row) => restoreView(shownRow(row, true), TODAY, names).title)).toEqual([
      'Khôi phục N. V. A. (K-7QX2)?',
      'Khôi phục N. V. A. (K-3MD8)?',
    ]);
  });
});

describe('restoredNotice (mockup 11e)', () => {
  it('a customer: what came back with it, and its profile', () => {
    expect(restoredNotice(minhAnh)).toEqual({
      title: 'Đã khôi phục KH Trịnh Minh Anh',
      detail: 'cùng 7 lịch hẹn, 5 ghi chú KYC',
      open: 'Mở hồ sơ',
      href: '#/customers/c1',
    });
    const alone = {
      ...minhAnh,
      effect: { ...minhAnh.effect, appointments: 0, kycNotes: 0, policies: 2 },
    } as TrashRow;
    expect(restoredNotice(alone).detail).toBe('cùng 2 HĐ');
    const bare = { ...alone, effect: { ...alone.effect, policies: 0 } } as TrashRow;
    expect(restoredNotice(bare).detail).toBeNull();
  });

  it('an appointment or a policy: the profile of its customer', () => {
    expect(restoredNotice(met)).toEqual({
      title: 'Đã khôi phục lịch hẹn 02/10/2026 09:30',
      detail: 'KH Phạm Gia Bảo',
      open: 'Mở hồ sơ',
      href: `#/customers/${encodeURIComponent('id-Phạm Gia Bảo')}`,
    });
    expect(restoredNotice(policy)).toMatchObject({
      title: 'Đã khôi phục HĐ nộp 15/09/2026',
      detail: 'KH Hoàng Ngọc Lan',
      href: `#/customers/${encodeURIComponent('id-Hoàng Ngọc Lan')}`,
    });
  });

  it('a person or a team: Team & nhân sự', () => {
    expect(restoredNotice(mai)).toEqual({
      title: 'Đã khôi phục nhân sự Vương Thị Mai',
      detail: null,
      open: 'Mở Team & nhân sự',
      href: '#/team',
    });
    expect(restoredNotice(binhMinh)).toMatchObject({
      title: 'Đã khôi phục team Bình Minh',
      href: '#/team',
    });
  });

  // T-633 (review of PR 1905): the customer as the trash named it, read once it left the trash.
  it('names the customer with their code while a namesake is left in the trash', () => {
    const twin = { ...minhAnh, id: 'c2', code: 'K-3MD8' } as TrashRow;
    const giaBao = { ...minhAnh, id: 'c5', name: 'Phạm Gia Bảo', code: 'K-W3RT' } as TrashRow;
    // The trash once each row came back: the row left it, its namesake stays.
    const left = (row: TrashRow) => [...ROWS, twin, giaBao].filter((other) => other !== row);
    const notice = (row: TrashRow, masked = false) =>
      restoredNotice(shownRow(row, masked), restoredNames(left(row), row, masked));
    expect(notice(minhAnh).title).toBe('Đã khôi phục KH Trịnh Minh Anh (K-7QX2)');
    expect(notice(twin, true).title).toBe('Đã khôi phục KH T. M. A. (K-3MD8)');
    expect(notice(met).detail).toBe('KH Phạm Gia Bảo (K-4PGB)');
    // The row still in the trash, as "Hoàn tác" reads it before restoring, counts once.
    expect(restoredNotice(minhAnh, restoredNames([...ROWS, twin], minhAnh)).title).toBe(
      'Đã khôi phục KH Trịnh Minh Anh (K-7QX2)',
    );
    // No namesake left: the name alone.
    expect(notice(policy).detail).toBe('KH Hoàng Ngọc Lan');
    expect(restoredNotice(minhAnh, restoredNames(ROWS, minhAnh)).title).toBe(
      'Đã khôi phục KH Trịnh Minh Anh',
    );
    // Two names of one set of first letters are told apart too, only while masked (VA6b, T-652).
    const an = { ...minhAnh, id: 'c6', name: 'Nguyễn Văn An', code: 'K-1NVA' } as TrashRow;
    const anh = { ...minhAnh, id: 'c7', name: 'Ngô Văn Anh', code: 'K-2NVA' } as TrashRow;
    const title = (masked: boolean) =>
      restoredNotice(shownRow(an, masked), restoredNames([anh], an, masked)).title;
    expect(title(true)).toBe('Đã khôi phục KH N. V. A. (K-1NVA)');
    expect(title(false)).toBe('Đã khôi phục KH Nguyễn Văn An');
  });

  // T-652 (review of PR 1961): by what tells the rows of the trash apart, while a namesake is left.
  /** The title of the notice of `row`, restored from a trash that keeps `left`. */
  const title = (row: TrashRow, left: readonly TrashRow[], masked = false) =>
    restoredNotice(shownRow(row, masked), restoredNames([...ROWS, ...left], row, masked)).title;

  it('names the stage of the customer while a namesake of another stage is left', () => {
    const lan = (n: number, stage: CustomerStage) =>
      ({ ...minhAnh, id: `lan-${n}`, name: 'Đặng Thị Lan', code: `K-LAN${n}`, stage }) as TrashRow;
    const [n2, held, n2Too] = [lan(1, 'N2'), lan(2, 'ON_HOLD'), lan(3, 'N2')];
    expect(title(n2, [held])).toBe('Đã khôi phục KH Đặng Thị Lan · N2');
    expect(title(held, [n2], true)).toBe('Đã khôi phục KH Đ. T. L. · Tạm hoãn');
    expect(title(n2, [held, n2Too])).toBe('Đã khôi phục KH Đặng Thị Lan (K-LAN1) · N2');
    expect(title(n2, [])).toBe('Đã khôi phục KH Đặng Thị Lan');
    // A meeting of a customer in use of the name, whom its row names with their code.
    const customer = customerRef('Đặng Thị Lan', 'K-LIVE');
    const meeting = { ...met, id: 'a-lan', owner: { ...met.owner, customer } } as TrashRow;
    expect(title(n2, [meeting])).toBe('Đã khôi phục KH Đặng Thị Lan (K-LAN1)');
    expect(title(n2, [meeting, held])).toBe('Đã khôi phục KH Đặng Thị Lan (K-LAN1) · N2');
  });

  it('names a person with their role and team, a team with its deletion, while a namesake is left', () => {
    const lead = { ...bao, id: 'r3', name: 'Vương Thị Mai' } as TrashRow;
    expect(title(mai, [lead])).toBe('Đã khôi phục nhân sự Vương Thị Mai · RM · Bình Minh');
    expect(title(lead, [])).toBe('Đã khôi phục nhân sự Vương Thị Mai · TL · Sao Mai');
    // Alike in role and team too, as their buttons: when each was deleted.
    expect(title(maiTwin, [])).toBe(
      'Đã khôi phục nhân sự Vương Thị Mai · RM · Bình Minh · xóa lúc 04/10/2026 17:05',
    );
    expect(title(remade, [])).toBe('Đã khôi phục team Bình Minh · xóa lúc 09/10/2026 14:20');
    // No namesake left: the name alone.
    expect(title(bao, [])).toBe('Đã khôi phục nhân sự Lý Quốc Bảo');
    expect(title(binhMinh, [])).toBe('Đã khôi phục team Bình Minh');
  });

  // Review of PR 2012: what tells the name apart ends the sentence, never "… · N2 restored".
  it('ends in the name, with what tells it apart, in English too', () => {
    const held = { ...minhAnh, id: 'c9', code: 'K-HELD', stage: 'ON_HOLD' } as TrashRow;
    const lead = { ...bao, id: 'r3', name: 'Vương Thị Mai' } as TrashRow;
    try {
      setDataCurrency('VND', 'en');
      expect([title(held, []), title(lead, []), title(remade, [])]).toEqual([
        'Restored customer Trịnh Minh Anh (K-HELD) · On hold',
        'Restored staff member Vương Thị Mai · TL · Sao Mai',
        'Restored team Bình Minh · deleted 09/10/2026 14:20',
      ]);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });
});

describe('restoreRow', () => {
  /** Trịnh Minh Anh deleted, her RM Đỗ Khánh Linh of Sao Mai still there. */
  async function deletedCustomer() {
    let rmId = '';
    const app = await openAppData({
      today: () => TODAY,
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        rmId = createPerson(db, { name: 'Đỗ Khánh Linh', role: 'RM', teamId: team.id }).id;
        const customer = createCustomer(db, {
          name: 'Trịnh Minh Anh',
          rmId,
          stage: 'N3',
          date: TODAY,
        });
        softDeleteCustomer(db, customer.id);
      },
    });
    const [row] = listTrash(app.db());
    return { app, row: row!, rmId };
  }

  it('runs the restore command of its kind: the record leaves the trash', async () => {
    const { app, row } = await deletedCustomer();
    expect(restoreRow(app, row)).toBeNull();
    expect(listTrash(app.db())).toEqual([]);
    expect(listCustomers(app.db()).map((c) => c.name)).toEqual(['Trịnh Minh Anh']);
  });

  /** One deleted record of each kind, none of them blocked. */
  async function oneOfEach() {
    const app = await openAppData({
      today: () => TODAY,
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rmId = createPerson(db, { name: 'Đỗ Khánh Linh', role: 'RM', teamId: team.id }).id;
        softDeleteTeam(db, createTeam(db, { name: 'Bình Minh' }).id);
        const ha = createPerson(db, { name: 'Lê Thu Hà', role: 'RM', teamId: team.id });
        softDeletePerson(db, ha.id);
        const customer = (name: string) =>
          createCustomer(db, { name, rmId, stage: 'N3', date: TODAY });
        softDeleteCustomer(db, customer('Phạm Gia Bảo').id);
        const anh = customer('Trịnh Minh Anh');
        const meeting = scheduleAppointment(db, {
          customerId: anh.id,
          rmId,
          date: TODAY,
          triggerType: 'REFERRAL',
        });
        softDeleteAppointment(db, meeting.id);
        const policy = submitPolicy(db, {
          customerId: anh.id,
          rmId,
          submittedDate: TODAY,
          submittedFyp: 24_000_000,
        });
        softDeletePolicy(db, policy.id);
      },
    });
    return { app, rows: listTrash(app.db()) };
  }

  // Another kind's command refuses the id, or restores another record (DR6-63).
  it.each(['team', 'person', 'customer', 'appointment', 'policy'] as const)(
    'restores a %s with the command of its kind, the other records left in the trash',
    async (kind) => {
      const { app, rows } = await oneOfEach();
      expect(rows.map((r) => r.kind).sort()).toEqual([
        'appointment',
        'customer',
        'person',
        'policy',
        'team',
      ]);
      const row = rows.find((r) => r.kind === kind)!;
      expect(row.blocked).toBeUndefined();

      expect(restoreRow(app, row)).toBeNull();
      expect(listTrash(app.db())).toEqual(rows.filter((r) => r !== row));
    },
  );

  // NT-TR-07: booked after the day as a catch-up, deleted, restored (E11).
  it('E11: a planned appointment of a past day reads and comes back as no outcome recorded yet', async () => {
    const app = await openAppData({
      today: () => TODAY,
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rmId = createPerson(db, { name: 'Đỗ Khánh Linh', role: 'RM', teamId: team.id }).id;
        const customer = createCustomer(db, {
          name: 'Trịnh Minh Anh',
          rmId,
          stage: 'N3',
          date: calendarDate(2026, 10, 1),
        });
        const meeting = scheduleAppointment(db, {
          customerId: customer.id,
          rmId,
          date: calendarDate(2026, 10, 8),
          time: '10:00',
          triggerType: 'REFERRAL',
        });
        softDeleteAppointment(db, meeting.id);
      },
    });
    const [row] = listTrash(app.db());
    expect(recordTitle(row!, TODAY)).toBe('08/10/2026 10:00 · Chưa ghi kết quả');
    const view = restoreView(row!, TODAY);
    expect(view.facts).toEqual([{ term: 'Trạng thái', text: 'Chưa ghi kết quả' }]);
    expect(view.effect.title).toBe('Không đổi nhóm KH');

    expect(restoreRow(app, row!)).toBeNull();
    const [appointment] = listAppointments(app.db());
    expect(appointment!.status).toBe('SCHEDULED');
    expect(appointmentGroup(appointment!, TODAY)).toBe('unrecorded');
  });

  it('refuses with the blocked reason when the data changed after the dialog opened', async () => {
    const { app, row, rmId } = await deletedCustomer();
    expect(row.blocked).toBeUndefined();
    app.run((db) => softDeletePerson(db, rmId));

    const failure = restoreRow(app, row);
    expect(failure).toBe('RM Đỗ Khánh Linh đã xóa — khôi phục RM trước.');
    const now = listTrash(app.db()).find((r) => r.id === row.id)!;
    expect(failure).toBe(blockedReason(now, now.blocked!));
    expect(listCustomers(app.db())).toEqual([]);
  });

  // T-581: the refusal names the customer it waits for as the mask shows names (VA6b).
  it('refuses with the customer it waits for masked, while names are masked', async () => {
    const app = await openAppData({
      today: () => TODAY,
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rmId = createPerson(db, { name: 'Đỗ Khánh Linh', role: 'RM', teamId: team.id }).id;
        const customer = createCustomer(db, {
          name: 'Trịnh Minh Anh',
          rmId,
          stage: 'N3',
          date: TODAY,
        });
        const meeting = scheduleAppointment(db, {
          customerId: customer.id,
          rmId,
          date: TODAY,
          triggerType: 'REFERRAL',
        });
        softDeleteAppointment(db, meeting.id);
        softDeleteCustomer(db, customer.id);
      },
    });
    const row = listTrash(app.db()).find((r) => r.kind === 'appointment')!;
    expect(restoreRow(app, row, true)).toBe('Khôi phục KH T. M. A. trước.');
    expect(restoreRow(app, row)).toBe('Khôi phục KH Trịnh Minh Anh trước.');
    expect(
      listTrash(app.db())
        .map((r) => r.kind)
        .sort(),
    ).toEqual(['appointment', 'customer']);
  });

  // DR6-184 (CLR6-F1): the dialog's refusal names the customer as the line of the row does.
  it('refuses naming the code of a customer whose name another deleted customer has', async () => {
    const app = await openAppData({
      today: () => TODAY,
      seed: (db) => {
        const team = createTeam(db, { name: 'Sao Mai' });
        const rmId = createPerson(db, { name: 'Đỗ Khánh Linh', role: 'RM', teamId: team.id }).id;
        for (const stage of ['N3', 'N2'] as const) {
          const customer = createCustomer(db, { name: 'Lâm Thị Trùng', rmId, stage, date: TODAY });
          const meeting = scheduleAppointment(db, {
            customerId: customer.id,
            rmId,
            date: TODAY,
            triggerType: 'REFERRAL',
          });
          softDeleteAppointment(db, meeting.id);
          softDeleteCustomer(db, customer.id);
        }
      },
    });
    const rows = listTrash(app.db());
    const names = trashNames(rows);
    const meetings = rows.filter((r) => r.kind === 'appointment');
    expect(meetings).toHaveLength(2);
    for (const row of meetings) {
      const refused = restoreRow(app, row, false, names);
      expect(refused).toBe(`Khôi phục KH Lâm Thị Trùng (${row.owner.customer!.code}) trước.`);
      expect(refused).toBe(blockedReason(row, row.blocked!, names));
    }
  });

  it('E17: refuses with the sentence of S2-2 while the data is replaced, changing nothing', async () => {
    const { app, row } = await deletedCustomer();
    const reloading = app.reloadDemoData();
    expect(restoreRow(app, row)).toBe(
      'Đang thay toàn bộ dữ liệu (Nạp lại / Nhập backup). Thay đổi này chưa được ghi — thử lại khi xong.',
    );
    expect(listTrash(app.db()).map((r) => r.id)).toEqual([row.id]);
    expect(listCustomers(app.db())).toEqual([]);
    await reloading;
  });

  it('a failure that is no command refusal reads as the general message', () => {
    const app = {
      run: () => {
        throw new Error('boom');
      },
    };
    expect(restoreRow(app, minhAnh)).toBe('Chưa lưu được thay đổi. Dữ liệu không bị đổi.');
  });
});

describe('Dọn sạch Thùng rác (TR-11…TR-13; mockup 11h–11j)', () => {
  /** D1: the trash of mockup 11a. */
  const D1: PurgePlan = {
    counts: {
      customers: 3,
      customerRecords: { appointments: 12, policies: 1, kycNotes: 9, aiAnalyses: 2 },
      appointments: 6,
      policies: 2,
      people: 2,
      teams: 1,
    },
    kept: [],
  };
  /** D5: the Dời lịch of 08/10, which the appointment of 15/10 was rescheduled from. */
  const moved: KeptRecord = {
    kind: 'appointment',
    id: 'a9',
    by: { kind: 'rescheduled', date: calendarDate(2026, 10, 15), time: '10:00' },
  };

  it('D12: reminds to purge from 1 000 records, not under', () => {
    expect(purgeReminder(1_000)).toBe(
      'Thùng rác có 1,000 bản ghi nên mở chậm dần. Nên dọn sạch khi không cần khôi phục các bản ghi này nữa.',
    );
    expect(purgeReminder(1_313)).toContain('Thùng rác có 1,313 bản ghi');
    expect(purgeReminder(999)).toBeNull();
    expect(purgeReminder(0)).toBeNull();
  });

  it('D5, D6: says why the purge keeps a record, as a blocked one says why it waits', () => {
    expect(keptReason(moved.by)).toBe('Giữ lại khi dọn: lịch 15/10/2026 10:00 dời từ lịch này.');
    expect(
      keptReason({ kind: 'appointment', date: calendarDate(2026, 10, 8), time: '10:00' }),
    ).toBe('Giữ lại khi dọn: lịch 08/10/2026 10:00 còn ghi người này.');
    expect(keptReason({ kind: 'appointment', date: calendarDate(2026, 10, 8), time: null })).toBe(
      'Giữ lại khi dọn: lịch 08/10/2026 còn ghi người này.',
    );
    expect(keptReason({ kind: 'member', name: 'Vương Thị Mai' })).toBe(
      'Giữ lại khi dọn: nhân sự Vương Thị Mai còn thuộc team này.',
    );
  });

  it('offers the purge while some record would go, not once every one is kept (TR-11)', () => {
    expect(canPurge([])).toBe(false);
    expect(canPurge([met, planned])).toBe(true);
    const kept = { ...planned, keptBy: moved.by } as TrashRow;
    expect(canPurge([kept])).toBe(false);
    expect(canPurge([kept, met])).toBe(true);
  });

  it('D1: the dialog counts what goes for good, kind by kind, the customers with their records', () => {
    expect(purgeView(D1)).toEqual({
      subtitle: '14 bản ghi · mọi loại, không theo bộ lọc',
      facts: [
        { term: 'KH', text: '3 — kèm 12 lịch hẹn · 1 HĐ · 9 ghi chú KYC · 2 phân tích AI' },
        { term: 'Lịch hẹn', text: '6' },
        { term: 'HĐ', text: '2' },
        { term: 'Nhân sự', text: '2' },
        { term: 'Team', text: '1' },
      ],
      kept: null,
    });
  });

  it('D5: the dialog leaves what is kept out of the counts, and says how much it keeps', () => {
    const view = purgeView({ ...D1, kept: [moved] });
    expect(view.subtitle).toBe('15 bản ghi · mọi loại, không theo bộ lọc');
    expect(view.facts[1]).toEqual({ term: 'Lịch hẹn', text: '6' });
    expect(view.kept).toBe('Giữ lại 1 bản ghi còn được dùng');
    const none = purgeView({
      counts: { ...D1.counts, customers: 0, people: 0 },
      kept: [moved],
    });
    expect(none.facts[0]).toEqual({ term: 'KH', text: '0' });
  });

  // Sentence by sentence, which the screen places side by side as Nạp lại and Nhập backup place
  // theirs (review of PR 710).
  it('D2, D13: the notice says what went for good, and the backup in the exe (11j)', () => {
    expect(purgedNotice({ ...D1, backup: 'project2c-s00000013-20261011-164512.db' })).toEqual({
      title: 'Đã dọn sạch Thùng rác',
      deleted:
        'Xóa hẳn 3 KH (kèm 12 lịch hẹn · 1 HĐ · 9 ghi chú KYC · 2 phân tích AI) · 6 lịch hẹn · 2 HĐ · 2 nhân sự · 1 team.',
      kept: null,
      backup: 'Backup: project2c-s00000013-20261011-164512.db (thư mục backups)',
    });
    expect(purgedNotice({ ...D1, backup: undefined })).toMatchObject({ kept: null, backup: null });
  });

  it('D5: the notice leaves a kind with none out, and counts what it kept', () => {
    const counts = {
      ...D1.counts,
      customers: 1,
      customerRecords: { appointments: 0, policies: 0, kycNotes: 4, aiAnalyses: 0 },
      appointments: 0,
      people: 0,
    };
    expect(purgedNotice({ counts, kept: [moved], backup: undefined })).toMatchObject({
      deleted: 'Xóa hẳn 1 KH (kèm 4 ghi chú KYC) · 2 HĐ · 1 team.',
      kept: 'Giữ lại 1 bản ghi còn được dùng.',
    });
    const bare = { ...counts, customerRecords: { ...counts.customerRecords, kycNotes: 0 } };
    expect(purgedNotice({ counts: bare, kept: [], backup: undefined }).deleted).toBe(
      'Xóa hẳn 1 KH · 2 HĐ · 1 team.',
    );
  });

  /**
   * A trash of every kind, by the commands: Lan deleted with its records, one appointment deleted on
   * its own before; Bảo's Dời lịch kept by the appointment rescheduled from it (D5), a policy; an RM
   * and the team.
   */
  const everyKind = () =>
    openAppData({
      today: () => calendarDate(2026, 10, 11),
      seed: (db) => {
        const day = calendarDate(2026, 10, 2);
        const team = createTeam(db, { name: 'Sao Mai' });
        const binhMinh = createTeam(db, { name: 'Bình Minh' });
        const rmId = createPerson(db, { name: 'Bùi Anh Tuấn', role: 'RM', teamId: team.id }).id;
        const mai = createPerson(db, { name: 'Vương Thị Mai', role: 'RM', teamId: binhMinh.id });
        const lan = createCustomer(db, { name: 'Hoàng Ngọc Lan', rmId, stage: 'N3', date: day });
        const bao = createCustomer(db, { name: 'Phạm Gia Bảo', rmId, stage: 'N3', date: day });
        const book = (customerId: string) =>
          scheduleAppointment(db, { customerId, rmId, date: day, triggerType: 'REFERRAL' });
        const submit = (customerId: string) =>
          submitPolicy(db, { customerId, rmId, submittedDate: day, submittedFyp: 24_000_000 });
        softDeleteAppointment(db, book(lan.id).id);
        book(lan.id);
        submit(lan.id);
        recordKycNote(db, lan.id, { text: 'Có hai con', date: day, facts: [] });
        softDeleteCustomer(db, lan.id);
        const moved = book(bao.id);
        rescheduleAppointment(db, moved.id, { date: calendarDate(2026, 10, 15) });
        softDeleteAppointment(db, moved.id);
        softDeletePolicy(db, submit(bao.id).id);
        softDeletePerson(db, mai.id);
        softDeleteTeam(db, binhMinh.id);
      },
    });

  it('D1, D5: the dialog reads the plan of the purge from the rows of the list', async () => {
    const db = (await everyKind()).db();
    const plan = purgePlan(listTrash(db));
    // The counts of the command; the same records kept, in the order of the list (review of PR 833).
    const preview = previewPurge(db);
    expect(plan.counts).toEqual(preview.counts);
    expect(plan.kept).toHaveLength(preview.kept.length);
    expect(plan.kept).toEqual(expect.arrayContaining([...preview.kept]));
    expect(plan).toMatchObject({
      counts: {
        customers: 1,
        customerRecords: { appointments: 1, policies: 1, kycNotes: 1, aiAnalyses: 0 },
        appointments: 1,
        policies: 1,
        people: 1,
        teams: 1,
      },
      kept: [{ kind: 'appointment', by: { kind: 'rescheduled' } }],
    });
  });

  /** How `keptRecords` (`packages/db/src/purge.ts`) starts, every time it runs. */
  const KEPT_RECORDS_FIRST_STATEMENT =
    'SELECT 1 FROM appointments WHERE deleted_at IS NOT NULL LIMIT 1';

  // Review of PR 710: `listTrash` ran `keptRecords` for the rows already. The dialog runs it no more
  // when it opens, nor on the data it purged as it closes: only the purge does, in its transaction.
  it('opening the dialog and purging run keptRecords for the purge alone', async () => {
    const app = await everyKind();
    const exec = vi.spyOn(app.db().sqlite, 'exec');
    // The first statement of `keptRecords`, whatever comes of it.
    const kept = () =>
      exec.mock.calls.filter(([sql]) => sql === KEPT_RECORDS_FIRST_STATEMENT).length;

    const rows = listTrash(app.db());
    expect(kept()).toBe(1);
    const shown = purgeView(purgePlan(rows));
    expect(kept()).toBe(1);
    const purged = await app.purgeTrash();
    expect(kept()).toBe(2);
    // What the dialog said goes is what went.
    expect(purgeView(purged)).toEqual(shown);
  });

  it('D7, D8, D9: a purge refused says why, and that nothing changed', () => {
    expect(purgeFailure(new Error('RELOAD_UNSAVED_CHANGES'))).toEqual({
      title:
        'Chưa dọn: lần lưu gần nhất bị lỗi, backup sẽ thiếu các thay đổi đó. Bấm "Thử lại" ở dải cảnh báo đầu màn, lưu được rồi thì dọn lại.',
      detail: 'Dữ liệu không bị đổi.',
    });
    for (const error of [new Error('disk full'), new Error('refused')]) {
      expect(purgeFailure(error)).toEqual({
        title: 'Chưa dọn được Thùng rác.',
        detail: 'Dữ liệu không bị đổi.',
      });
    }
  });
});

describe('the delete dialogs point at Thùng rác (TR-10, mockup 11f)', () => {
  it('6g, a policy, a person and a team', () => {
    expect(t('appointmentDelete.soft')).toBe('Xóa mềm, khôi phục được ở Cài đặt → Thùng rác.');
    expect(t('policyDelete.soft')).toBe(
      'Xóa mềm: HĐ vẫn nằm trong dữ liệu (D4), khôi phục ở Cài đặt → Thùng rác.',
    );
    expect(t('person.deleteBody')).toBe(
      'Nhân sự được xóa mềm: ẩn khỏi danh sách, dữ liệu cũ vẫn giữ; khôi phục ở Cài đặt → Thùng rác.',
    );
    expect(t('team.deleteBody')).toBe(
      'Team được xóa mềm: ẩn khỏi danh sách, dữ liệu cũ vẫn giữ; khôi phục ở Cài đặt → Thùng rác.',
    );
  });
});
