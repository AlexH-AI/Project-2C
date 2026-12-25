import {
  listAppointments,
  listCustomers,
  listOpenAppointments,
  listPeople,
  listTeams,
  openDatabase,
  scheduleAppointment,
  seedDemoData,
  type AppointmentRecord,
} from '@p2c/db';
import { fromLocalDate, weekdayOf, type CalendarDate, type Person, type Scope } from '@p2c/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_GOLDEN_CASES,
} from '../../../../packages/domain/src/golden/forecast.fixture';
import { PEOPLE } from '../../../../packages/domain/src/golden/metrics.fixture';
import { setDataCurrency } from '../i18n/language';
import type { BackgroundJob, JobKind } from './background-jobs';
import {
  headsUp,
  leftText,
  missingCaseSize,
  nextCaseSize,
  pillText,
  shownJobs,
  todayRowText,
  watchMinute,
} from './heads-up';

const day = (month: number, dayOfMonth: number): CalendarDate => ({
  year: 2026,
  month,
  day: dayOfMonth,
});

/** Tuesday 10/11/2026, 13:35 by the local clock, as in the mockup. */
const NOW = new Date(2026, 10, 10, 13, 35);
const TODAY = day(11, 10);

const people: Person[] = [
  { id: 'rm1', name: 'Hoàng Văn Tùng', role: 'RM', teamId: 't1' },
  { id: 'rm2', name: 'Đỗ Khánh Linh', role: 'RM', teamId: 't1' },
  { id: 'rm3', name: 'Lê Minh Khang', role: 'RM', teamId: 't2' },
];

const appointment = (
  id: string,
  rmId: string,
  date: CalendarDate,
  time: string | null,
  extra: Partial<AppointmentRecord> = {},
): AppointmentRecord => ({
  id,
  customerId: `c-${id}`,
  rmId,
  coordinatorIds: [],
  date,
  time,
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

// The day of the mockup: 09:00 met, 10:30 passed with no outcome, 14:00 next, 15:00 and 16:30 ahead.
const DAY = [
  appointment('a1630', 'rm1', TODAY, '16:30'),
  appointment('a0900', 'rm1', TODAY, '09:00', { status: 'MET', stageAfter: 'N2' }),
  appointment('a1500', 'rm3', TODAY, '15:00'),
  appointment('a1030', 'rm2', TODAY, '10:30'),
  appointment('a1400', 'rm1', TODAY, '14:00'),
  appointment('tomorrow', 'rm3', day(11, 11), '09:00'),
  appointment('yesterday', 'rm2', day(11, 9), '11:00'),
];

const ids = (rows: readonly { appointment: AppointmentRecord }[]) =>
  rows.map((row) => row.appointment.id);

describe('headsUp', () => {
  it('gives the next appointment of the scope and the minutes until it starts', () => {
    const all = headsUp(DAY, people, { kind: 'all' }, NOW);
    expect(all.next?.appointment.id).toBe('a1400');
    expect(all.next?.minutesLeft).toBe(25);
    // Team t2 has only 15:00 today; RM rm2's next is on no day at all.
    const team = headsUp(DAY, people, { kind: 'team', teamId: 't2' }, NOW);
    expect(team.next?.appointment.id).toBe('a1500');
    expect(team.next?.minutesLeft).toBe(85);
    expect(headsUp(DAY, people, { kind: 'rm', rmId: 'rm2' }, NOW).next).toBeNull();
  });

  it('lists the day of the scope by time, the next one and the ones passed with no outcome marked', () => {
    const all = headsUp(DAY, people, { kind: 'all' }, NOW);
    expect(all.today.map((row) => [row.appointment.id, row.state])).toEqual([
      ['a0900', 'met'],
      ['a1030', 'unrecorded'],
      ['a1400', 'next'],
      ['a1500', 'planned'],
      ['a1630', 'planned'],
    ]);
    expect(ids(headsUp(DAY, people, { kind: 'team', teamId: 't1' }, NOW).today)).toEqual([
      'a0900',
      'a1030',
      'a1400',
      'a1630',
    ]);
  });

  it('counts every session passed with no outcome, today and before', () => {
    expect(headsUp(DAY, people, { kind: 'all' }, NOW).unrecorded).toBe(2);
    expect(headsUp(DAY, people, { kind: 'rm', rmId: 'rm1' }, NOW).unrecorded).toBe(0);
  });

  it('gives the next of a later day once none is left today', () => {
    const evening = new Date(2026, 10, 10, 17, 0);
    const late = headsUp(DAY, people, { kind: 'all' }, evening);
    expect(late.next).toEqual({ appointment: DAY[5], minutesLeft: null });
    expect(late.today.map((row) => row.state)).toEqual([
      'met',
      'unrecorded',
      'unrecorded',
      'unrecorded',
      'unrecorded',
    ]);
    expect(late.unrecorded).toBe(5);
  });

  it('keeps an appointment due this very minute as the next, with no minute left', () => {
    const at = headsUp(DAY, people, { kind: 'all' }, new Date(2026, 10, 10, 14, 0));
    expect(at.next).toMatchObject({ appointment: { id: 'a1400' }, minutesLeft: 0 });
    const after = headsUp(DAY, people, { kind: 'all' }, new Date(2026, 10, 10, 14, 1));
    expect(after.next?.appointment.id).toBe('a1500');
  });

  it('puts one with no time after the timed ones of its day, never passed while the day lasts', () => {
    const noTime = appointment('none', 'rm1', TODAY, null);
    const day = [noTime, ...DAY];
    const all = headsUp(day, people, { kind: 'all' }, NOW);
    expect(ids(all.today).at(-1)).toBe('none');
    expect(all.today.at(-1)?.state).toBe('planned');
    // Late in the day it is the next one, with no minutes to count.
    const late = headsUp(day, people, { kind: 'all' }, new Date(2026, 10, 10, 23, 0));
    expect(late.next).toEqual({ appointment: noTime, minutesLeft: null });
    expect(late.today.at(-1)?.state).toBe('next');
    // The day after, it has passed with no outcome.
    const after = headsUp(day, people, { kind: 'all' }, new Date(2026, 10, 11, 8, 0));
    expect(after.unrecorded).toBe(6);
  });

  it('gives nothing for a scope with no appointment', () => {
    expect(headsUp([], people, { kind: 'all' }, NOW)).toEqual({
      next: null,
      today: [],
      unrecorded: 0,
    });
  });
});

describe('missingCaseSize, the line of "Cần làm" (golden D mục 2.1)', () => {
  // Scenario D as the app reads it: no deleted appointment, none of a deleted customer.
  const customers = CUSTOMER_ROWS_D.filter((row) => !row.deleted).map((row) => row.customer);
  const appointments = APPOINTMENT_ROWS_D.filter(
    (row) => !row.deleted && customers.some((c) => c.id === row.appointment.customerId),
  ).map((row) => row.appointment);

  // Toàn bộ and RM Chi have one, RM An and RM Dũng none: no line for them. F24 is a Sunday.
  it.each([
    ['F01', 1],
    ['F05', 1],
    ['F03', 0],
    ['F06', 0],
    ['F24', 1],
  ])('%s: %i lịch thiếu case size, the count of Forecast tuần for the scope', (id, count) => {
    const golden = FORECAST_GOLDEN_CASES.find((one) => one.id === id)!;
    expect(golden.expected.missing).toBe(count);
    expect(
      missingCaseSize({ people: PEOPLE, customers, appointments }, golden.scope, golden.today),
    ).toEqual({ count, nextWeek: id === 'F24' });
  });
});

// T-695: the pill reads `listOpenAppointments` of its day, not the whole table.
describe('headsUp and missingCaseSize on the appointments the pill reads', () => {
  it('are those on every appointment, for every góc nhìn, at any time of the day and on a Sunday', async () => {
    const anchor = day(9, 15);
    const db = await openDatabase({ now: () => new Date(2026, 8, 15, 9, 30) });
    seedDemoData(db, { anchorDate: anchor, seed: 1 });
    const customers = listCustomers(db);
    const seller = customers.find((c) => c.stage === 'N3')!;
    const noTime = scheduleAppointment(db, {
      customerId: seller.id,
      rmId: seller.rmId,
      date: anchor,
      triggerType: 'OTHER',
    });
    const staff = listPeople(db);
    const scopes: Scope[] = [
      { kind: 'all' },
      ...listTeams(db).map((team): Scope => ({ kind: 'team', teamId: team.id })),
      ...staff
        .filter((person) => person.role === 'RM')
        .map((rm): Scope => ({ kind: 'rm', rmId: rm.id })),
    ];
    const all = listAppointments(db);

    // Monday 14/09 has outcomes; Tuesday 15/09, the day of the seed, none yet; 20/09 is a Sunday.
    expect(weekdayOf(day(9, 20))).toBe(7);
    const moments = [14, 15, 20].flatMap((date) =>
      [
        [0, 0],
        [13, 35],
        [23, 59],
      ].map(([h, m]) => new Date(2026, 8, date, h, m)),
    );
    for (const now of moments) {
      const today = fromLocalDate(now);
      const read = listOpenAppointments(db, today);
      const missing = (appointments: AppointmentRecord[], scope: Scope) =>
        missingCaseSize({ appointments, customers, people: staff }, scope, today);
      for (const scope of scopes) {
        const at = `${now.toString()} ${JSON.stringify(scope)}`;
        expect(headsUp(read, staff, scope, now), at).toEqual(headsUp(all, staff, scope, now));
        expect(missing(read, scope), at).toEqual(missing(all, scope));
      }
      const whole = headsUp(read, staff, { kind: 'all' }, now);
      expect(whole.next).not.toBeNull();
      expect(missing(read, { kind: 'all' }).count).toBeGreaterThan(0);
      // The one with no time is of the day until it ends, then a session with no outcome.
      expect(ids(whole.today).includes(noTime.id)).toBe(today.day === 15);
    }
  }, 60_000);
});

describe('nextCaseSize, first on the line under the name of the next one (mockup #now)', () => {
  const SIZED = { expectedCaseSize: 30_000_000, expectedCaseSizeAt: '2026-11-01T02:00:00.000Z' };
  const texts = (appointments: readonly AppointmentRecord[]) =>
    headsUp(appointments, people, { kind: 'all' }, NOW).today.map(nextCaseSize);

  // DS-28 (review of PR 1630): the mockup reads "Case size dự kiến 30 tr · RM … · Sao Mai".
  it('reads the expected case size of the next one, and of no other row', () => {
    // Every appointment of the day has a case size: 09:00 met, 10:30 unrecorded, 14:00 next.
    const sized = DAY.map((a) => ({ ...a, ...SIZED }));
    expect(texts(sized)).toEqual(['', '', 'Case size dự kiến 30 tr', '', '']);
  });

  it('reads nothing for a next one with no case size: its line stays as it was', () => {
    expect(texts(DAY)).toEqual(['', '', '', '', '']);
  });

  it('reads "Expected case size …" in English', () => {
    try {
      setDataCurrency('VND', 'en');
      expect(texts(DAY.map((a) => ({ ...a, ...SIZED })))[2]).toBe('Expected case size 30 Mil');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });
});

// DS-36 (review of PR 1679): the words of a row and the `title` a hover reads them whole by.
describe('todayRowText, the name and the line of a row of the panel of today', () => {
  const SIZED = { expectedCaseSize: 30_000_000, expectedCaseSizeAt: '2026-11-01T02:00:00.000Z' };
  const [, unrecorded, next, planned] = headsUp(
    DAY.map((a) => ({ ...a, ...SIZED })),
    people,
    { kind: 'all' },
    NOW,
  ).today;
  const shown = { customer: 'N. V. H.', rm: 'RM Hoàng Văn Tùng', team: 'Sao Mai' };

  it('joins what the row has, each the `title` of its own words', () => {
    expect(todayRowText(next!, shown)).toEqual({
      name: 'N. V. H.',
      nameTitle: 'N. V. H.',
      line: 'Case size dự kiến 30 tr · RM Hoàng Văn Tùng · Sao Mai',
      lineTitle: 'Case size dự kiến 30 tr · RM Hoàng Văn Tùng · Sao Mai',
    });
    const passed = todayRowText(unrecorded!, shown);
    expect(passed.line).toBe('Chưa ghi kết quả · RM Hoàng Văn Tùng · Sao Mai');
    expect(passed.lineTitle).toBe(passed.line);
    // An RM whose team is gone: the RM alone.
    expect(todayRowText(planned!, { ...shown, team: '' }).line).toBe('RM Hoàng Văn Tùng');
  });

  it('gives no `title` for no words: a customer gone, a row with neither RM nor team', () => {
    expect(todayRowText(planned!, { customer: '', rm: '', team: '' })).toEqual({
      name: '',
      nameTitle: undefined,
      line: '',
      lineTitle: undefined,
    });
  });
});

describe('leftText', () => {
  it('says the minutes, then the hours and minutes', () => {
    expect(leftText(25)).toBe('còn 25 phút');
    expect(leftText(0)).toBe('đến giờ');
    expect(leftText(60)).toBe('còn 1 giờ');
    expect(leftText(85)).toBe('còn 1 giờ 25 phút');
  });
});

describe('pillText', () => {
  const name = (a: AppointmentRecord) => `KH ${a.id}`;
  const pill = (now: Date, narrow: boolean) =>
    pillText(headsUp(DAY, people, { kind: 'all' }, now), now, narrow, name);

  it('names the next of today, its time and the time left; a narrow window leaves the name out', () => {
    expect(pill(NOW, false)).toMatchObject({
      today: true,
      what: '14:00',
      who: 'KH a1400',
      text: '14:00 KH a1400 · còn 25 phút',
    });
    expect(pill(NOW, true)).toMatchObject({ what: '14:00', who: '', text: '14:00 còn 25 phút' });
  });

  // Review of PR 1493: only the name of a customer goes, never "Hết lịch hôm nay".
  it('keeps "Hết lịch hôm nay" and the day of the next in a narrow window', () => {
    const evening = new Date(2026, 10, 10, 17, 0);
    for (const narrow of [false, true]) {
      expect(pill(evening, narrow)).toEqual({
        today: false,
        what: '',
        who: 'Hết lịch hôm nay',
        when: 'kế tiếp T4 11/11 09:00',
        text: 'Hết lịch hôm nay · kế tiếp T4 11/11 09:00',
      });
    }
    const none = pillText(headsUp([], people, { kind: 'all' }, NOW), NOW, true, name);
    expect(none.text).toBe('Không có lịch hẹn sắp tới');
  });
});

describe('shownJobs', () => {
  const job = (
    id: number,
    kind: JobKind,
    customerId?: string,
    state: BackgroundJob['state'] = 'failed',
  ): BackgroundJob => ({
    id,
    key: `${kind}:${id}`,
    kind,
    customerId,
    state,
    shown: true,
    changed: id,
  });

  // Review of PR 1505: failed, then the customer deleted, the pill named nobody.
  it('leaves out an ended analysis of a customer no longer there, and only that', () => {
    const jobs = [
      job(1, 'ai', 'c-kept'),
      job(2, 'ai', 'c-gone'),
      job(3, 'backup'),
      job(4, 'export'),
      job(5, 'ai', 'c-gone', 'done'),
    ];
    expect(shownJobs(jobs, [{ id: 'c-kept' }]).map((shown) => shown.id)).toEqual([1, 3, 4]);
    // The customer back, so are its jobs.
    expect(shownJobs(jobs, [{ id: 'c-kept' }, { id: 'c-gone' }])).toEqual(jobs);
  });

  // Review of PR 1507: the AI runner stays busy until it ends, and says so on another profile.
  it('keeps an analysis still running of a customer no longer there', () => {
    const jobs = [job(1, 'ai', 'c-gone', 'running'), job(2, 'ai', 'c-gone', 'failed')];
    expect(shownJobs(jobs, []).map((shown) => shown.id)).toEqual([1]);
  });
});

/** Stand-in for `document`: only its events and visibility matter. */
class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
}

describe('watchMinute', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 10, 10, 13, 35, 20) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const setup = () => {
    const events = { window: new EventTarget(), document: new FakeDocument() };
    const clock = watchMinute(() => new Date(), events);
    const listener = vi.fn();
    return { events, clock, listener, unsubscribe: clock.subscribe(listener) };
  };

  // Review of PR 1507: a second listener heard no minute the first one had taken.
  it('gives the same moment while its minute lasts; every listener hears the next one start', () => {
    const { clock, listener } = setup();
    const other = vi.fn();
    clock.subscribe(other);
    const first = clock.current();
    vi.advanceTimersByTime(39_000);
    expect(listener).not.toHaveBeenCalled();
    expect(clock.current()).toBe(first);
    vi.advanceTimersByTime(1_000);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(other).toHaveBeenCalledTimes(1);
    expect(clock.current()).toEqual(new Date(2026, 10, 10, 13, 36));
  });

  // Review of PR 1493: a timer does not run while the machine sleeps, as `watchToday` says.
  it('tells its listener when the window gets focus or turns visible, and waits from there', () => {
    const { events, clock, listener } = setup();
    vi.setSystemTime(new Date(2026, 10, 11, 8, 0, 30));
    events.document.visibilityState = 'hidden';
    events.document.dispatchEvent(new Event('visibilitychange'));
    expect(listener).not.toHaveBeenCalled();

    events.document.visibilityState = 'visible';
    events.document.dispatchEvent(new Event('visibilitychange'));
    expect(listener).toHaveBeenCalledTimes(1);
    const woken = clock.current();
    expect(woken).toEqual(new Date(2026, 10, 11, 8, 0, 30));
    // The same minute: the same moment; the next one starts 30 s on.
    events.window.dispatchEvent(new Event('focus'));
    expect(listener).toHaveBeenCalledTimes(2);
    expect(clock.current()).toBe(woken);
    vi.advanceTimersByTime(30_000);
    expect(listener).toHaveBeenCalledTimes(3);
    expect(clock.current()).toEqual(new Date(2026, 10, 11, 8, 1));
  });

  it('stops its timer and its event listeners on unsubscribe', () => {
    const { events, listener, unsubscribe } = setup();
    expect(vi.getTimerCount()).toBe(1);
    unsubscribe();
    expect(vi.getTimerCount()).toBe(0);
    vi.setSystemTime(new Date(2026, 10, 11, 8, 0));
    events.window.dispatchEvent(new Event('focus'));
    events.document.dispatchEvent(new Event('visibilitychange'));
    expect(listener).not.toHaveBeenCalled();
  });
});
