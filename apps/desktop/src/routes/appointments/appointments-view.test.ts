import type { AppointmentRecord, CustomerRecord } from '@p2c/db';
import {
  customPeriod,
  formatDate,
  periodOf,
  type CalendarDate,
  type Person,
  type StageTransition,
  type Team,
} from '@p2c/domain';
import { describe, expect, it, vi } from 'vitest';
import { setDataCurrency } from '../../i18n/language';
import { namesApart } from '../../shell/name-mask';
import { withTime } from './appointment-form';
import {
  addedNote,
  APPOINTMENT_GROUPS,
  appointmentRows,
  appointmentsByRm,
  appointmentsOpened,
  appointmentsOpening,
  calendarTitle,
  dateTone,
  dayBoard,
  dayLabel,
  groupTotal,
  inDataOrder,
  monthCellName,
  monthGrid,
  monthLabel,
  openAppointmentsAt,
  outcomeText,
  personLabel,
  reviewerChoices,
  pickDay,
  listFilterNext,
  rescheduleForecast,
  rescheduleLinks,
  revealCreated,
  revealGroup,
  rowCustomer,
  rowsOfGroup,
  rowTells,
  statusLabel,
  STATUS_TONE,
  summaryText,
  yearGrid,
  type AppointmentData,
} from './appointments-view';

const day = (month: number, dayOfMonth: number): CalendarDate => ({
  year: 2026,
  month,
  day: dayOfMonth,
});

/** Today in these tests; a scheduled appointment before it has no outcome recorded yet. */
const TODAY = day(9, 15);

const teams: Team[] = [
  { id: 't1', name: 'Sao Mai' },
  { id: 't2', name: 'Bình Minh' },
];

const people: Person[] = [
  { id: 're1', name: 'Hoàng Nam', role: 'RM', teamId: 't1' },
  { id: 're2', name: 'Đỗ Khánh Linh', role: 'RM', teamId: 't1' },
  { id: 're3', name: 'Mai Phương', role: 'RM', teamId: 't2' },
  { id: 'tl1', name: 'Nguyễn Thu Hà', role: 'TL', teamId: 't1' },
  { id: 'is1', name: 'Phó Đức Huy', role: 'IS', teamId: null },
];

const customer = (id: string, rmId: string): CustomerRecord => ({
  id,
  code: `K-${id}`,
  name: id,
  rmId,
  stage: 'N3',
  birthDate: null,
  gender: null,
});

const appointment = (
  id: string,
  rmId: string,
  date: CalendarDate,
  extra: Partial<AppointmentRecord> = {},
): AppointmentRecord => ({
  id,
  customerId: `c-${id}`,
  rmId,
  coordinatorIds: [],
  date,
  time: null,
  status: 'SCHEDULED',
  triggerType: 'OTHER',
  triggerNote: null,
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

const move = (appointmentId: string, from: StageTransition['from'], to: StageTransition['to']) => ({
  id: `tr-${appointmentId}`,
  customerId: `c-${appointmentId}`,
  from,
  to,
  date: day(9, 1),
  appointmentId,
});

function data(appointments: AppointmentRecord[], transitions: StageTransition[] = []) {
  return {
    appointments,
    customers: appointments.map((a) => customer(a.customerId, a.rmId)),
    people,
    teams,
    transitions,
  } satisfies AppointmentData;
}

const ids = (rows: readonly { appointment: { id: string } }[]) =>
  rows.map((row) => row.appointment.id);

describe('appointmentRows', () => {
  const all = data([
    appointment('a', 're1', day(9, 1), { coordinatorIds: ['tl1', 'is1'] }),
    appointment('b', 're2', day(9, 2)),
    appointment('c', 're3', day(9, 3), { coordinatorIds: ['is1'] }),
  ]);

  it('keeps the appointments of the RM in scope', () => {
    expect(ids(appointmentRows(all, { kind: 'all' }, 'any'))).toEqual(['a', 'b', 'c']);
    expect(ids(appointmentRows(all, { kind: 'team', teamId: 't1' }, 'any'))).toEqual(['a', 'b']);
    expect(ids(appointmentRows(all, { kind: 'rm', rmId: 're3' }, 'any'))).toEqual(['c']);
  });

  // DR-17: the team's members are listed once per pass, not once per appointment.
  it('reads the team of the scope once for the whole list', () => {
    const watched = [...people];
    const filter = vi.spyOn(watched, 'filter');
    const rows = appointmentRows(
      { ...all, people: watched },
      { kind: 'team', teamId: 't1' },
      'any',
    );
    expect(ids(rows)).toEqual(['a', 'b']);
    expect(filter).toHaveBeenCalledTimes(1);
  });

  it('filters by coordinator: a given person, or none at all', () => {
    expect(ids(appointmentRows(all, { kind: 'all' }, 'is1'))).toEqual(['a', 'c']);
    expect(ids(appointmentRows(all, { kind: 'all' }, 'tl1'))).toEqual(['a']);
    expect(ids(appointmentRows(all, { kind: 'all' }, 'none'))).toEqual(['b']);
  });

  it('joins the customer, RM, team and coordinators', () => {
    const [row] = appointmentRows(all, { kind: 'rm', rmId: 're1' }, 'any');
    expect(row?.customer?.id).toBe('c-a');
    expect(row?.rm?.name).toBe('Hoàng Nam');
    expect(row?.team?.name).toBe('Sao Mai');
    expect(row?.coordinators.map((p) => p.name)).toEqual(['Nguyễn Thu Hà', 'Phó Đức Huy']);
  });

  it('describes the outcome: a stage move (RF or not), a kept stage, a new day', () => {
    const outcomes = appointmentRows(
      data(
        [
          appointment('rf', 're1', day(9, 1), { status: 'MET', stageAfter: 'N2' }),
          appointment('up', 're1', day(9, 1), { status: 'MET', stageAfter: 'N1' }),
          appointment('keep', 're1', day(9, 1), { status: 'MET', stageAfter: 'N3' }),
          appointment('old', 're1', day(9, 1), { status: 'RESCHEDULED' }),
          appointment('new', 're1', day(9, 8), { rescheduledFromId: 'old' }),
          appointment('miss', 're1', day(9, 1), { status: 'NO_SHOW' }),
        ],
        [move('rf', 'N3', 'N2'), move('up', 'N2', 'N1')],
      ),
      { kind: 'all' },
      'any',
    ).map((row) => row.outcome);
    expect(outcomes).toEqual([
      { kind: 'move', from: 'N3', to: 'N2', rf: true },
      { kind: 'move', from: 'N2', to: 'N1', rf: false },
      { kind: 'keep', stage: 'N3' },
      { kind: 'rescheduled', from: day(9, 1), to: day(9, 8) },
      null,
      null,
    ]);
  });
});

describe('revealCreated', () => {
  const withCoordinator = appointment('a', 're1', day(9, 1), { coordinatorIds: ['tl1'] });
  const alone = appointment('b', 're3', day(9, 1));

  it('keeps the coordinator filter when it shows the new appointment', () => {
    expect(revealCreated(withCoordinator, people, { kind: 'all' }, 'tl1').coordinator).toBe('tl1');
    expect(revealCreated(alone, people, { kind: 'all' }, 'none').coordinator).toBe('none');
    expect(revealCreated(alone, people, { kind: 'all' }, 'any').coordinator).toBe('any');
  });

  it('clears the coordinator filter when it hides the new appointment', () => {
    expect(revealCreated(withCoordinator, people, { kind: 'all' }, 'none').coordinator).toBe('any');
    expect(revealCreated(withCoordinator, people, { kind: 'all' }, 'is1').coordinator).toBe('any');
    expect(revealCreated(alone, people, { kind: 'all' }, 'tl1').coordinator).toBe('any');
  });

  it('says when the RM is outside the scope, which it leaves alone', () => {
    const team = { kind: 'team', teamId: 't1' } as const;
    expect(revealCreated(withCoordinator, people, team, 'any').outsideScope).toBe(false);
    expect(revealCreated(alone, people, team, 'any').outsideScope).toBe(true);
    expect(revealCreated(alone, people, { kind: 'rm', rmId: 're1' }, 'any').outsideScope).toBe(
      true,
    );
  });
});

describe('revealGroup', () => {
  const ahead = appointment('a', 're1', day(9, 21));
  const unrecorded = appointment('b', 're1', day(9, 10));

  it('keeps the group of the list when the appointment shown is in it, and no group', () => {
    expect(revealGroup(unrecorded, 'unrecorded', TODAY)).toBe('unrecorded');
    expect(revealGroup(ahead, 'planned', TODAY)).toBe('planned');
    expect(revealGroup(ahead, null, TODAY)).toBeNull();
  });

  it('clears the group of the list when the appointment shown is not in it', () => {
    expect(revealGroup(ahead, 'unrecorded', TODAY)).toBeNull();
    expect(revealGroup(unrecorded, 'met', TODAY)).toBeNull();
  });
});

describe('listFilterNext', () => {
  it('names the group and the coordinator the list is filtered by, both when both are', () => {
    expect(listFilterNext('Chưa ghi kết quả', 'TL Nguyễn Thu Hà')).toBe(
      'Đang lọc nhóm Chưa ghi kết quả và Phối hợp: TL Nguyễn Thu Hà. Bỏ lọc hoặc xem kỳ khác.',
    );
    expect(listFilterNext('Chưa ghi kết quả', null)).toBe(
      'Đang lọc nhóm Chưa ghi kết quả. Bỏ lọc hoặc xem kỳ khác.',
    );
    expect(listFilterNext(null, 'TL Nguyễn Thu Hà')).toBe(
      'Đang lọc Phối hợp: TL Nguyễn Thu Hà. Bỏ lọc hoặc xem kỳ khác.',
    );
    expect(listFilterNext(null, null)).toBe('Tạo lịch hẹn mới, hoặc xem kỳ khác.');
  });
});

describe('rescheduleForecast', () => {
  // Today is Tuesday 15/09/2026: 20/09 is a Sunday, 14/09 has gone by.
  const old = appointment('f', 're1', day(9, 18), { expectedCaseSize: 40_000_000 });
  const to = (date: CalendarDate, expectedCaseSize: number | null = 40_000_000) => ({
    date,
    time: null,
    expectedCaseSize,
  });

  it('has the appointment leave the Forecast and its case size move to the new day, both in it', () => {
    expect(rescheduleForecast(old, to(day(9, 21)), 'N2', TODAY)).toEqual({
      leaves: true,
      moves: 40_000_000,
    });
    expect(rescheduleForecast({ ...old, date: TODAY }, to(TODAY), 'N3', TODAY).leaves).toBe(true);
  });

  it('says neither of a customer outside N3 / N2 / N1', () => {
    const none = { leaves: false, moves: null };
    expect(rescheduleForecast(old, to(day(9, 21)), 'N4', TODAY)).toEqual(none);
    expect(rescheduleForecast(old, to(day(9, 21)), 'LOST', TODAY)).toEqual(none);
    expect(rescheduleForecast(old, to(day(9, 21)), undefined, TODAY)).toEqual(none);
  });

  it('has nothing leave from a day gone by or a Sunday', () => {
    expect(rescheduleForecast({ ...old, date: day(9, 14) }, null, 'N1', TODAY).leaves).toBe(false);
    expect(rescheduleForecast({ ...old, date: day(9, 20) }, null, 'N1', TODAY).leaves).toBe(false);
  });

  it('moves no case size to a Sunday, to a day gone by (nhập bù), when none, or before a new day', () => {
    expect(rescheduleForecast(old, to(day(9, 20)), 'N1', TODAY).moves).toBeNull();
    expect(rescheduleForecast(old, to(day(9, 14)), 'N1', TODAY).moves).toBeNull();
    expect(rescheduleForecast(old, to(day(9, 21), null), 'N1', TODAY).moves).toBeNull();
    expect(rescheduleForecast(old, null, 'N1', TODAY)).toEqual({ leaves: true, moves: null });
  });

  it('moves the case size only when the new appointment carries the number of its customer', () => {
    const was = { ...old, expectedCaseSizeAt: '2026-09-09T02:00:00.000Z' };
    const later = appointment('g', 're1', day(9, 25), {
      customerId: old.customerId,
      expectedCaseSize: 50_000_000,
      expectedCaseSizeAt: '2026-09-12T02:00:00.000Z',
    });
    // Kept, the number keeps when it was entered: the later one carries.
    expect(rescheduleForecast(was, to(day(9, 21)), 'N2', TODAY, [was, later]).moves).toBeNull();
    // Typed anew, it is entered now: the new appointment carries.
    expect(
      rescheduleForecast(was, to(day(9, 21), 60_000_000), 'N2', TODAY, [was, later]).moves,
    ).toBe(60_000_000);
  });

  it('books the new appointment after every other one, as the command does (review of PR 1831)', () => {
    // Same number, entered together, same new day and hour: the appointment booked later carries,
    // and the command books the new one as it saves, after `twin` booked after the old one.
    const was = { ...old, expectedCaseSizeAt: '2026-09-09T02:00:00.000Z' };
    const twin = appointment('g', 're1', day(9, 21), {
      customerId: old.customerId,
      time: '09:00',
      expectedCaseSize: 50_000_000,
      expectedCaseSizeAt: was.expectedCaseSizeAt,
      createdAt: '2026-09-10T02:00:00.000Z',
    });
    const next = { date: day(9, 21), time: '09:00', expectedCaseSize: 40_000_000 };
    expect(rescheduleForecast(was, next, 'N2', TODAY, [was, twin]).moves).toBe(40_000_000);
  });
});

describe('monthGrid', () => {
  it('shows whole weeks Monday to Sunday around the month, with counts by status', () => {
    const rows = appointmentRows(
      data([
        appointment('a', 're1', day(9, 28), { status: 'MET' }),
        appointment('b', 're1', day(9, 28)),
        appointment('c', 're1', day(9, 28), { status: 'CANCELLED' }),
        appointment('d', 're1', day(10, 1)),
      ]),
      { kind: 'all' },
      'any',
    );
    const weeks = monthGrid(day(9, 15), rows, periodOf('month', day(9, 15)), TODAY);
    // September 2026 starts on a Tuesday and ends on a Wednesday.
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toMatchObject({
      date: { year: 2026, month: 8, day: 31 },
      inMonth: false,
    });
    expect(weeks[4]?.[6]).toMatchObject({ date: day(10, 4), inMonth: false });
    expect(weeks[4]?.[0]).toMatchObject({
      date: day(9, 28),
      inMonth: true,
      met: 1,
      planned: 1,
      missed: 1,
    });
    expect(weeks[4]?.[3]).toMatchObject({ date: day(10, 1), planned: 1 });
  });

  it('counts every status other than met and scheduled as missed', () => {
    const rows = appointmentRows(
      data([
        appointment('a', 're1', day(9, 16), { status: 'RESCHEDULED' }),
        appointment('b', 're1', day(9, 16), { status: 'NO_SHOW' }),
        appointment('c', 're1', day(9, 16), { status: 'CANCELLED' }),
      ]),
      { kind: 'all' },
      'any',
    );
    const cell = monthGrid(day(9, 16), rows, periodOf('month', day(9, 16)), TODAY)
      .flat()
      .find((c) => c?.date.day === 16 && c?.inMonth);
    expect(cell).toMatchObject({ met: 0, planned: 0, missed: 3, unrecorded: 0 });
  });

  it('counts a scheduled appointment before today as unrecorded, one today as planned', () => {
    const rows = appointmentRows(
      data([
        appointment('a', 're1', day(9, 14)),
        appointment('b', 're1', day(9, 15)),
        appointment('c', 're1', day(9, 14), { status: 'MET' }),
      ]),
      { kind: 'all' },
      'any',
    );
    const cells = monthGrid(TODAY, rows, periodOf('month', TODAY), TODAY).flat();
    const on = (d: number) => cells.find((c) => c?.inMonth && c.date.day === d);
    expect(on(14)).toMatchObject({ met: 1, missed: 0, unrecorded: 1, planned: 0 });
    expect(on(15)).toMatchObject({ met: 0, missed: 0, unrecorded: 0, planned: 1 });
  });

  it('starts on the first when the month starts on a Monday', () => {
    // June 2026 starts on a Monday and ends on a Tuesday.
    const weeks = monthGrid(day(6, 10), [], periodOf('month', day(6, 10)), TODAY);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toMatchObject({ date: day(6, 1), inMonth: true });
    expect(weeks[4]?.[6]).toMatchObject({ date: day(7, 5), inMonth: false });
  });

  it('spans six weeks when the month needs them', () => {
    // August 2026 starts on a Saturday and ends on a Monday.
    const weeks = monthGrid(day(8, 1), [], periodOf('month', day(8, 1)), TODAY);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]?.[0]).toMatchObject({ date: day(7, 27), inMonth: false });
    expect(weeks[5]?.[0]).toMatchObject({ date: day(8, 31), inMonth: true });
    expect(weeks[5]?.[6]).toMatchObject({ date: day(9, 6), inMonth: false });
  });

  it('leaves the days after 31/12/2100 blank and starts on 01/01/1900, a Monday', () => {
    const lastDay = { year: 2100, month: 12, day: 31 };
    const december = monthGrid(lastDay, [], periodOf('month', lastDay), TODAY);
    expect(december).toHaveLength(5);
    // 31/12/2100 is a Friday: the last week ends with two blank cells.
    expect(december[4]?.[4]).toMatchObject({ date: lastDay, inMonth: true });
    expect(december[4]?.slice(5)).toEqual([null, null]);

    const firstDay = { year: 1900, month: 1, day: 1 };
    const january = monthGrid(firstDay, [], periodOf('month', firstDay), TODAY);
    expect(january[0]?.[0]).toMatchObject({ date: firstDay, inMonth: true });
  });

  it('counts only the days shown: none from the weeks around, another month or year', () => {
    // September 2026 shows 31/08 – 04/10.
    const rows = appointmentRows(
      data([
        appointment('a', 're1', day(8, 30)),
        appointment('b', 're1', day(8, 31)),
        appointment('c', 're1', day(10, 4)),
        appointment('d', 're1', day(10, 5)),
        appointment('e', 're1', { year: 2025, month: 9, day: 16 }),
        appointment('f', 're1', day(10, 16)),
        appointment('g', 're1', day(9, 16), { status: 'MET' }),
      ]),
      { kind: 'all' },
      'any',
    );
    const cells = monthGrid(day(9, 15), rows, periodOf('month', day(9, 15)), TODAY).flat();
    const shown = cells.filter((c) => c && groupTotal(c) > 0);
    expect(shown.map((c) => [c?.date.month, c?.date.day, c && groupTotal(c)])).toEqual([
      [8, 31, 1],
      [9, 16, 1],
      [10, 4, 1],
    ]);
    expect(shown[1]).toMatchObject({ met: 1, planned: 0 });
  });

  it('crosses the new year on both sides', () => {
    const jan2 = { year: 2027, month: 1, day: 2 };
    const rows = appointmentRows(data([appointment('a', 're1', jan2)]), { kind: 'all' }, 'any');
    const december = monthGrid(day(12, 31), rows, periodOf('month', day(12, 31)), TODAY);
    expect(december.at(-1)?.[5]).toMatchObject({ date: jan2, inMonth: false, planned: 1 });

    const january = monthGrid(jan2, rows, periodOf('month', jan2), TODAY);
    expect(january[0]?.[0]).toMatchObject({ date: day(12, 28), inMonth: false });
    expect(january[0]?.[5]).toMatchObject({ date: jan2, inMonth: true, planned: 1 });
  });
  it('marks the days of a week period, in the month shown or not', () => {
    const week = periodOf('week', day(10, 1));
    const cells = monthGrid(day(10, 1), [], week, TODAY).flat();
    const inPeriod = cells.filter((c) => c?.inPeriod).map((c) => [c?.date.month, c?.date.day]);
    expect(inPeriod).toEqual([
      [9, 28],
      [9, 29],
      [9, 30],
      [10, 1],
      [10, 2],
      [10, 3],
      [10, 4],
    ]);
    expect(cells[0]).toMatchObject({ date: day(9, 28), inMonth: false, inPeriod: true });
  });

  it('marks the days of a custom range only', () => {
    const cells = monthGrid(day(10, 6), [], customPeriod(day(9, 24), day(10, 7)), TODAY).flat();
    expect(cells.find((c) => c?.date.day === 7 && c?.inMonth)?.inPeriod).toBe(true);
    expect(cells.find((c) => c?.date.day === 8 && c?.inMonth)?.inPeriod).toBe(false);
  });

  it('marks no band for a month or a day period', () => {
    for (const period of [periodOf('month', day(10, 1)), periodOf('day', day(10, 1))]) {
      expect(
        monthGrid(day(10, 1), [], period, TODAY)
          .flat()
          .some((c) => c?.inPeriod),
      ).toBe(false);
    }
  });

  // DR6-192: the calendar moves to another month only by a day of the period shown in it, so a
  // custom range across a month ending on a Sunday or starting on a Monday gets a week of the
  // month next to it. 30/09/2029 is a Sunday, 01/10/2029 a Monday; 31/05/2026 a Sunday.
  it.each([
    [
      { year: 2029, month: 9, day: 28 },
      { year: 2029, month: 10, day: 5 },
    ],
    [day(5, 25), day(6, 10)],
  ])('reaches both months of a custom range across them (%o to %o)', (start, end) => {
    const period = customPeriod(start, end);
    const otherMonths = (date: CalendarDate) =>
      monthGrid(date, [], period, TODAY)
        .flat()
        .filter((c) => c?.inPeriod && !c.inMonth)
        .map((c) => c?.date.month);
    expect(new Set(otherMonths(start))).toEqual(new Set([end.month]));
    expect(new Set(otherMonths(end))).toEqual(new Set([start.month]));
  });

  it('counts the appointments of a week added for a custom range', () => {
    const rows = appointmentRows(
      data([appointment('a', 're1', day(6, 1)), appointment('b', 're1', day(5, 31))]),
      { kind: 'all' },
      'any',
    );
    const period = customPeriod(day(5, 25), day(6, 10));
    const june = monthGrid(day(6, 1), rows, period, TODAY);
    expect(june).toHaveLength(6);
    expect(june[0]?.[6]).toMatchObject({ date: day(5, 31), inMonth: false, unrecorded: 1 });
    const may = monthGrid(day(5, 25), rows, period, TODAY);
    expect(may.at(-1)?.[0]).toMatchObject({ date: day(6, 1), inMonth: false, unrecorded: 1 });
    // A month or week period keeps the weeks of the month alone.
    expect(monthGrid(day(6, 1), rows, periodOf('month', day(6, 1)), TODAY)).toHaveLength(5);
  });
});

describe('yearGrid', () => {
  const rows = appointmentRows(
    data([
      appointment('a', 're1', day(1, 5), { status: 'MET' }),
      appointment('b', 're1', day(1, 31), { status: 'MET' }),
      appointment('c', 're1', day(3, 2), { status: 'RESCHEDULED' }),
      appointment('d', 're1', day(3, 9), { status: 'NO_SHOW' }),
      appointment('e', 're1', day(3, 9), { status: 'CANCELLED' }),
      appointment('f', 're1', day(10, 1)),
      appointment('g', 're1', day(12, 31), { status: 'MET' }),
      appointment('h', 're1', { year: 2027, month: 1, day: 1 }),
      appointment('i', 're1', { year: 2025, month: 12, day: 31 }),
    ]),
    { kind: 'all' },
    'any',
  );

  it("counts each month's appointments of the year by calendar group", () => {
    const cells = yearGrid(2026, rows, day(9, 15));
    expect(cells.map((cell) => cell.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(cells[0]).toMatchObject({ met: 2, missed: 0, unrecorded: 0, planned: 0 });
    expect(cells[1]).toMatchObject({ met: 0, missed: 0, planned: 0 });
    expect(cells[2]).toMatchObject({ met: 0, missed: 3, planned: 0 });
    expect(cells[9]).toMatchObject({ met: 0, missed: 0, planned: 1 });
    expect(cells[11]).toMatchObject({ met: 1, missed: 0, planned: 0 });
  });

  it('marks months past, current and future against today', () => {
    const states = (year: number) => yearGrid(year, rows, day(9, 15)).map((cell) => cell.state);
    expect(states(2026)).toEqual([
      ...Array<'past'>(8).fill('past'),
      'current',
      'future',
      'future',
      'future',
    ]);
    expect(states(2025)).toEqual(Array<'past'>(12).fill('past'));
    expect(states(2027)).toEqual(Array<'future'>(12).fill('future'));
    expect(yearGrid(2027, rows, day(9, 15))[0]).toMatchObject({ planned: 1 });
  });

  it('counts a scheduled appointment before today as unrecorded, one today as planned', () => {
    const september = appointmentRows(
      data([
        appointment('a', 're1', day(9, 14)),
        appointment('b', 're1', day(9, 15)),
        appointment('c', 're1', day(8, 31)),
      ]),
      { kind: 'all' },
      'any',
    );
    const cells = yearGrid(2026, september, TODAY);
    expect(cells[7]).toMatchObject({ unrecorded: 1, planned: 0 });
    expect(cells[8]).toMatchObject({ met: 0, missed: 0, unrecorded: 1, planned: 1 });
  });
});

describe('pickDay', () => {
  it('keeps the period when the day is in it', () => {
    const month = periodOf('month', day(9, 15));
    expect(pickDay(month, day(9, 30))).toBe(month);
    const custom = { kind: 'custom', start: day(9, 10), end: day(9, 20) } as const;
    expect(pickDay(custom, day(9, 10))).toBe(custom);
  });

  it('moves a day or week period to the one holding the day', () => {
    expect(pickDay(periodOf('day', day(9, 15)), day(9, 20))).toEqual(periodOf('day', day(9, 20)));
    expect(pickDay(periodOf('week', day(9, 15)), day(9, 23))).toEqual({
      kind: 'week',
      start: day(9, 21),
      end: day(9, 27),
    });
  });

  it('refuses a day outside a custom range', () => {
    const custom = { kind: 'custom', start: day(9, 10), end: day(9, 20) } as const;
    expect(pickDay(custom, day(9, 9))).toBeNull();
    expect(pickDay(custom, day(9, 21))).toBeNull();
  });
});

describe('dayBoard', () => {
  it("groups the day's appointments by team, then RM, by name and time", () => {
    const rows = appointmentRows(
      data([
        appointment('late', 're1', day(9, 15), { time: '16:00' }),
        appointment('early', 're1', day(9, 15), { time: '08:30' }),
        appointment('linh', 're2', day(9, 15)),
        appointment('phuong', 're3', day(9, 15), { time: '09:00' }),
        appointment('other-day', 're3', day(9, 16)),
      ]),
      { kind: 'all' },
      'any',
    );
    const board = dayBoard(rows, day(9, 15));
    expect(board.map((g) => [g.team?.name, g.rms.map((r) => [r.rm?.name, ids(r.rows)])])).toEqual([
      ['Bình Minh', [['Mai Phương', ['phuong']]]],
      [
        'Sao Mai',
        [
          ['Đỗ Khánh Linh', ['linh']],
          ['Hoàng Nam', ['early', 'late']],
        ],
      ],
    ]);
  });
});

describe('outcomeText', () => {
  it('names both stages, including one outside the pipeline', () => {
    expect(outcomeText({ kind: 'move', from: 'ON_HOLD', to: 'N3', rf: false })).toBe(
      'Tạm hoãn → N3',
    );
    expect(outcomeText({ kind: 'move', from: 'N3', to: 'N2', rf: true })).toBe('N3 → N2 · RF');
  });

  it('shows a dash for an unknown starting stage, and the other kinds', () => {
    expect(outcomeText({ kind: 'move', from: null, to: 'N4', rf: false })).toBe('— → N4');
    expect(outcomeText({ kind: 'rescheduled', from: day(9, 28), to: day(10, 2) })).toBe(
      'Dời sang 02/10',
    );
    expect(outcomeText(null)).toBe('');
  });

  // DR6-193: the new day of another year than the appointment's says which.
  it('writes the year of a new day in another year than the appointment', () => {
    expect(
      outcomeText({
        kind: 'rescheduled',
        from: day(12, 29),
        to: { year: 2027, month: 1, day: 5 },
      }),
    ).toBe('Dời sang 05/01/2027');
  });
});

describe('personLabel', () => {
  it('is the role then the name', () => {
    expect(personLabel(people[3]!)).toBe('TL Nguyễn Thu Hà');
  });
});

// D9 (Owner, 04/10/2026): the people who support the meeting, never an RM.
describe('reviewerChoices', () => {
  it('keeps every IS, TL, BDM and BD in the given order, and no RM', () => {
    const others: Person[] = [
      { id: 'bdm1', name: 'Lê Khoa', role: 'BDM', teamId: null },
      { id: 'bd1', name: 'Trần Long', role: 'BD', teamId: null },
    ];

    expect(reviewerChoices([...people, ...others]).map((p) => p.id)).toEqual([
      'tl1',
      'is1',
      'bdm1',
      'bd1',
    ]);
    expect(reviewerChoices(people.slice(0, 3))).toEqual([]);
  });
});

describe('rescheduleLinks', () => {
  it('finds the appointment this one replaced and the one that replaced it', () => {
    const first = appointment('first', 're1', day(9, 8), { status: 'RESCHEDULED' });
    const second = appointment('second', 're1', day(9, 15), {
      status: 'RESCHEDULED',
      rescheduledFromId: 'first',
    });
    const third = appointment('third', 're1', day(9, 22), { rescheduledFromId: 'second' });
    const all = [first, second, third, appointment('other', 're1', day(9, 9))];

    expect(rescheduleLinks(all, second)).toEqual({ from: first, to: third });
    expect(rescheduleLinks(all, first)).toEqual({ from: undefined, to: second });
    expect(rescheduleLinks(all, all[3]!)).toEqual({ from: undefined, to: undefined });
  });
});

describe('appointmentsByRm', () => {
  it('counts the appointments in the period by the RM in charge, not by coordinator', () => {
    const rows = appointmentRows(
      data([
        appointment('a', 're1', day(9, 1)),
        appointment('b', 're1', day(9, 30), { status: 'MET' }),
        appointment('c', 're2', day(9, 2), { coordinatorIds: ['re1', 'tl1'] }),
        appointment('d', 're1', day(10, 1)),
        appointment('e', 're2', day(8, 31)),
      ]),
      { kind: 'team', teamId: 't1' },
      'any',
    );
    expect(appointmentsByRm(rows, periodOf('month', day(9, 15)))).toEqual(
      new Map([
        ['re1', 2],
        ['re2', 1],
      ]),
    );
    expect(appointmentsByRm(rows, periodOf('month', day(10, 15)))).toEqual(new Map([['re1', 1]]));
  });
});

describe('dateTone', () => {
  const today = day(9, 15);

  it('is past before today, today on it, future after it', () => {
    expect(dateTone(day(9, 14), today)).toBe('past');
    expect(dateTone(day(9, 15), today)).toBe('today');
    expect(dateTone(day(9, 16), today)).toBe('future');
  });

  it('compares across months and years', () => {
    expect(dateTone({ year: 2025, month: 12, day: 31 }, today)).toBe('past');
    expect(dateTone(day(10, 1), today)).toBe('future');
  });
});

describe('statusLabel', () => {
  it('says a scheduled appointment before today has no outcome recorded yet', () => {
    expect(statusLabel(appointment('a', 're1', day(9, 14)), TODAY)).toEqual({
      text: 'Chưa ghi kết quả',
      tone: expect.stringContaining('text-appt-unrecorded') as string,
    });
  });

  it('keeps the status of one today or after, or already recorded', () => {
    expect(statusLabel(appointment('a', 're1', day(9, 15)), TODAY).text).toBe('Dự kiến');
    expect(statusLabel(appointment('b', 're1', day(9, 1), { status: 'MET' }), TODAY).text).toBe(
      'Đã gặp',
    );
  });

  // Mockup components.html 07: every status a label on its own colour; the group that did not
  // take place in --text-2, as --appt-missed is below 4.5:1 on a label fill (ADR-0013 appendix
  // 11/11/2026 §7).
  it('labels every status in the colour of mockup components.html 07', () => {
    const tone = (status: AppointmentRecord['status'], date = day(9, 1)) =>
      statusLabel(appointment('a', 're1', date, { status }), TODAY).tone.split(' ');
    expect(tone('SCHEDULED', day(9, 15))).toEqual(
      expect.arrayContaining(['label-fill', 'text-info']),
    );
    expect(tone('MET')).toEqual(expect.arrayContaining(['label-fill', 'text-ok']));
    expect(tone('SCHEDULED')).toEqual(
      expect.arrayContaining(['label-fill', 'text-appt-unrecorded']),
    );
    for (const status of ['RESCHEDULED', 'CANCELLED', 'NO_SHOW'] as const) {
      expect(tone(status)).toEqual(expect.arrayContaining(['label-fill', 'text-fg-2']));
    }
  });
});

// NEON-1790-5 (T-619): the buttons of two rows of one name on Lịch hẹn, as a screen reader reads them.
describe('rowTells, the buttons of two rows of one customer name (DR6-184)', () => {
  /** The words after the name of each row, its customer named as all the others. */
  const words = (...appointments: AppointmentRecord[]) => {
    const rows = appointmentRows(data(appointments), { kind: 'all' }, 'any').map((row) => ({
      ...row,
      customer: { ...row.customer!, name: 'Trần Thị Hoa' },
    }));
    return rows.map(namesApart(rows, rowCustomer, rowTells(TODAY)));
  };
  const ofX = { customerId: 'c-x' };

  it('tells them apart by day and time, then by the code, then by the status shown today', () => {
    expect(
      words(
        appointment('a', 're1', day(9, 16), { time: '09:30' }),
        appointment('b', 're1', day(9, 16)),
      ),
    ).toEqual([['16/09/2026 09:30'], ['16/09/2026']]);
    expect(words(appointment('a', 're1', day(9, 16)), appointment('b', 're1', day(9, 16)))).toEqual(
      [
        ['16/09/2026', 'K-c-a'],
        ['16/09/2026', 'K-c-b'],
      ],
    );
    expect(
      words(
        appointment('a', 're1', day(9, 14), ofX),
        appointment('b', 're1', day(9, 14), { ...ofX, status: 'MET' }),
      ),
    ).toEqual([
      ['14/09/2026', 'K-c-x', 'Chưa ghi kết quả'],
      ['14/09/2026', 'K-c-x', 'Đã gặp'],
    ]);
    expect(words(appointment('a', 're1', day(9, 14)))).toEqual([[]]);
  });

  // Review of PR 1907: the day and time the row shows are those of `withTime` (appointment-form),
  // which this file writes again rather than import it in a circle; this ties the two.
  it('tells the day and time as the row writes them, with a time and without', () => {
    const [when] = rowTells(TODAY);
    for (const time of ['09:30', null]) {
      const a = appointment('a', 're1', day(9, 16), { time });
      const [row] = appointmentRows(data([a]), { kind: 'all' }, 'any');
      expect(when!(row!)).toBe(withTime(formatDate(a.date), a.time));
    }
  });
});

describe('inDataOrder', () => {
  it('returns a subset in the order of all and ignores copies that are not the same reference', () => {
    const [a, b, c] = appointmentRows(
      data([
        appointment('a', 're1', day(9, 16)),
        appointment('b', 're1', day(9, 15)),
        appointment('c', 're1', day(9, 14)),
      ]),
      { kind: 'all' },
      'any',
    );
    const copyOfB = { ...b! };
    const ordered = inDataOrder([a!, b!, c!], [c!, a!, copyOfB]);

    expect(ordered).toHaveLength(2);
    expect(ordered[0]).toBe(a);
    expect(ordered[1]).toBe(c);
    expect(inDataOrder([a!, b!, c!], [])).toEqual([]);
  });
});

describe('addedNote', () => {
  const tl = people[3]!;
  // Review of PR 1153: the line said who was added last, and adding them back after removing
  // them set the same text, which a screen reader does not read again.
  it('says who was added while they still coordinate, nothing once removed', () => {
    expect(addedNote(people, [tl.id], tl.id)).toBe('Đã thêm TL Nguyễn Thu Hà');
    expect(addedNote(people, [], tl.id)).toBe('');
    expect(addedNote(people, [tl.id], tl.id)).toBe('Đã thêm TL Nguyễn Thu Hà');
    expect(addedNote(people, [tl.id], '')).toBe('');
  });
});

describe('summaryText', () => {
  it('adds the unrecorded count only when there are some', () => {
    expect(summaryText({ total: 172, met: 64, unrecorded: 5 })).toBe(
      '172 lịch · 64 đã gặp · 5 chưa ghi kết quả',
    );
    expect(summaryText({ total: 12, met: 3, unrecorded: 0 })).toBe('12 lịch · 3 đã gặp');
  });
});

describe('dayLabel / monthLabel', () => {
  // The dots and bars are hidden from assistive tech: the name carries each group's count (DR-16).
  it('names a day with its total, then each group it has, unrecorded first like its dots', () => {
    const cell = { date: day(10, 4), met: 2, missed: 0, unrecorded: 1, planned: 0 };
    expect(dayLabel(cell)).toBe('04/10/2026: 3 lịch hẹn — Chưa ghi kết quả 1, Đã gặp 2');
    expect(dayLabel({ ...cell, met: 0, unrecorded: 0 })).toBe('04/10/2026: 0 lịch hẹn');
  });

  // A day has either unrecorded or planned ones; planned come last, so they never hide the met
  // or missed ones of today (mockup overview.html part 2, DR6-63).
  it('names the planned ones of a day last, like its dots', () => {
    const today = { date: day(10, 11), met: 1, missed: 1, unrecorded: 0, planned: 9 };
    expect(dayLabel(today)).toBe(
      '11/10/2026: 11 lịch hẹn — Dời lịch / hủy / không đến 1, Đã gặp 1, Dự kiến 9',
    );
  });

  it('names a month with its total, then each group it has in the order of its bar', () => {
    const cell = { month: 9, met: 1566, missed: 151, unrecorded: 0, planned: 3 };
    expect(monthLabel(cell, 2026)).toBe(
      'Tháng 9/2026: 1,720 lịch — Đã gặp 1,566, Dời lịch / hủy / không đến 151, Dự kiến 3',
    );
    expect(monthLabel({ month: 12, met: 0, missed: 0, unrecorded: 0, planned: 0 }, 2026)).toBe(
      'Tháng 12/2026: 0 lịch',
    );
  });

  it('names a month by its number in Vietnamese, the calendar by the month and the year', () => {
    expect(monthCellName(9, 2026)).toBe('Tháng 9');
    expect(calendarTitle(day(9, 15))).toBe('Lịch tháng 09/2026');
  });
});

// G-13: English names a month where Vietnamese writes its number (golden so-va-tien-te.md §7 Y10,
// Y13), and a count takes its plural form (ADR-0018 §9).
describe('the words of Lịch hẹn in English', () => {
  const inEnglish = (check: () => void) => {
    try {
      setDataCurrency('VND', 'en');
      check();
    } finally {
      setDataCurrency('VND', 'vi');
    }
  };

  it('names a month short in its cell, whole in its name and in the calendar', () => {
    inEnglish(() => {
      expect(monthCellName(9, 2026)).toBe('Sep');
      expect(calendarTitle(day(9, 15))).toBe('September 2026 calendar');
      const cell = { month: 9, met: 1566, missed: 151, unrecorded: 0, planned: 3 };
      expect(monthLabel(cell, 2026)).toBe(
        'September 2026: 1,720 appointments — Met 1,566, Rescheduled / cancelled / no-show 151, Scheduled 3',
      );
      expect(monthLabel({ month: 12, met: 1, missed: 0, unrecorded: 0, planned: 0 }, 2026)).toBe(
        'December 2026: 1 appointment — Met 1',
      );
    });
  });

  it('names a day by its count, one or more', () => {
    inEnglish(() => {
      const cell = { date: day(10, 4), met: 2, missed: 0, unrecorded: 1, planned: 0 };
      expect(dayLabel(cell)).toBe('04/10/2026: 3 appointments — Outcome not recorded 1, Met 2');
      expect(dayLabel({ ...cell, met: 0 })).toBe(
        '04/10/2026: 1 appointment — Outcome not recorded 1',
      );
    });
  });

  it('counts with no noun after each count, as two counts take no plural form', () => {
    inEnglish(() => {
      expect(summaryText({ total: 1, met: 1, unrecorded: 0 })).toBe('1 booked · 1 met');
      expect(summaryText({ total: 172, met: 64, unrecorded: 5 })).toBe(
        '172 booked · 64 met · 5 with no outcome',
      );
    });
  });

  it('writes an outcome in the terms of the glossary', () => {
    inEnglish(() => {
      expect(outcomeText({ kind: 'move', from: 'N3', to: 'N2', rf: true })).toBe(
        'N3 → N2 · Referral',
      );
      expect(outcomeText({ kind: 'keep', stage: 'N3' })).toBe('Kept N3');
      expect(outcomeText({ kind: 'rescheduled', from: day(9, 28), to: day(10, 2) })).toBe(
        'Rescheduled to 02/10',
      );
      expect(statusLabel({ status: 'SCHEDULED', date: day(9, 1) }, day(9, 15)).text).toBe(
        'Outcome not recorded',
      );
      expect(statusLabel({ status: 'NO_SHOW', date: day(9, 1) }, day(9, 15)).text).toBe('No-show');
    });
  });
});

describe('openAppointmentsAt (Điểm nhấn, luật 2)', () => {
  it('Lịch hẹn opens on the period and group asked for; a later visit on the month, every group', () => {
    const august = periodOf('month', day(8, 1));
    const usual = { period: periodOf('month', TODAY), group: null };
    expect(appointmentsOpening(TODAY)).toEqual(usual);

    openAppointmentsAt(august, 'unrecorded');
    // Read as the screen is drawn, as often as it is drawn, until it says it has opened.
    expect(appointmentsOpening(TODAY)).toEqual({ period: august, group: 'unrecorded' });
    expect(appointmentsOpening(TODAY).period).toBe(august);
    appointmentsOpened();
    expect(appointmentsOpening(TODAY)).toEqual(usual);
  });

  it('the list keeps the appointments of the group: past and still Đã lên lịch, not those of today', () => {
    const rows = appointmentRows(
      data([
        appointment('past', 're1', day(9, 14)),
        appointment('today', 're1', TODAY),
        appointment('met', 're1', day(9, 10), { status: 'MET' }),
        appointment('missed', 're1', day(9, 11), { status: 'NO_SHOW' }),
      ]),
      { kind: 'all' },
      'any',
    );
    const ids = (group: Parameters<typeof rowsOfGroup>[1]) =>
      rowsOfGroup(rows, group, TODAY).map((row) => row.appointment.id);

    expect(ids('unrecorded')).toEqual(['past']);
    expect(ids('planned')).toEqual(['today']);
    expect(ids(null)).toEqual(['past', 'today', 'met', 'missed']);
  });
});

describe('APPOINTMENT_GROUPS', () => {
  it('lists the four groups in the order of spec §4.5, a total adding them up', () => {
    expect(APPOINTMENT_GROUPS.map((group) => group.key)).toEqual([
      'met',
      'missed',
      'unrecorded',
      'planned',
    ]);
    expect(groupTotal({ met: 4, missed: 3, unrecorded: 2, planned: 1 })).toBe(10);
  });
});

describe('STATUS_TONE', () => {
  it('greys a rescheduled appointment like its missed group; the others keep their colour', () => {
    // Owner G3 03/10 + 04/10: orange is only for "unrecorded".
    expect(STATUS_TONE).toEqual({
      SCHEDULED: 'text-info',
      MET: 'text-ok',
      RESCHEDULED: 'text-appt-missed',
      CANCELLED: 'text-fg-2',
      NO_SHOW: 'text-danger',
    });
  });
});
