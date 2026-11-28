/**
 * Golden examples for the Forecast (ADR-0007 appendix "Forecast", approved by the Owner at G2 on
 * 13/11/2026): scenario D, a data set of its own with every day in 2029, mirrored 1–1 from
 * `docs/golden/forecast.md` (rows `kh-…`, `fc-…`, `hd-…`, cases `F…`). Expected results are written
 * by hand. Forecast tests must pass against this file; never edit it to make a test green — a
 * change needs the Owner's approval again. People and teams are those of `metrics.fixture.ts`.
 */
import type { ForecastAppointment } from '../forecast';
import type { AppointmentStatus, Customer, Policy, Scope, TeamTarget } from '../model';
import type { Money } from '../money';
import { calendarDate } from '../period';
import type { CalendarDate } from '../period';

const d = (day: number, month: number): CalendarDate => calendarDate(2029, month, day);

const pad = (value: number) => String(value).padStart(2, '0');

/** An instant of 2029 as the database stamps one, its hour and minute as the golden writes them. */
const at = (day: number, month: number, hour: number, minute = 0): string =>
  `2029-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00.000Z`;

const MILLION = 1_000_000;

type Rm = 'an' | 'binh' | 'chi' | 'dung';

/** Hôm nay of the scenario, Tuesday 13/03/2029, unless a case says otherwise. */
export const FORECAST_TODAY = d(13, 3);

/** KPI tháng 03/2029; no team has one for 04/2029. */
export const TEAM_TARGETS_D: readonly TeamTarget[] = [
  { teamId: 'team-a', month: '2029-03', amount: 1_800 * MILLION },
  { teamId: 'team-b', month: '2029-03', amount: 1_200 * MILLION },
];

/**
 * A customer of scenario D. Deletion lives outside `Customer`: the repository never returns a
 * deleted customer or its appointments, so the tests drop those rows the same way.
 */
export interface GoldenForecastCustomer {
  readonly customer: Customer;
  readonly deleted: boolean;
}

const kh = (
  number: number,
  rm: Rm,
  stage: Customer['stage'],
  deleted = false,
): GoldenForecastCustomer => ({
  customer: { id: `kh-${number}`, name: `KH ${number}`, rmId: `re-${rm}`, stage },
  deleted,
});

export const CUSTOMER_ROWS_D: readonly GoldenForecastCustomer[] = [
  kh(51, 'an', 'N1'),
  kh(52, 'an', 'N2'),
  kh(53, 'binh', 'N3'),
  kh(54, 'binh', 'N2'),
  kh(55, 'chi', 'N1'),
  kh(56, 'chi', 'N2'),
  kh(57, 'chi', 'N3'),
  kh(58, 'dung', 'N4'),
  kh(59, 'dung', 'N1'),
  kh(60, 'dung', 'N2'),
  kh(61, 'dung', 'N1'),
  kh(62, 'dung', 'N3'),
  kh(63, 'an', 'N2'),
  kh(64, 'binh', 'N1', true),
  kh(65, 'an', 'N1'),
  kh(66, 'chi', 'N2'),
  kh(67, 'binh', 'N1'),
  kh(68, 'chi', 'N1'),
  kh(69, 'dung', 'N3'),
  kh(70, 'chi', 'ON_HOLD'),
  kh(71, 'an', 'N1'),
  kh(72, 'an', 'N2'),
  kh(73, 'dung', 'N2'),
  kh(74, 'binh', 'LOST'),
  // KH 81 – KH 86 only hold a policy, each with the RM on it.
  kh(81, 'an', 'N1'),
  kh(82, 'an', 'N1'),
  kh(83, 'binh', 'N1'),
  kh(84, 'binh', 'N1'),
  kh(85, 'chi', 'N1'),
  kh(86, 'dung', 'N1'),
];

/** An appointment of scenario D; deletion lives outside it, as for `GoldenForecastCustomer`. */
export interface GoldenForecastRow {
  readonly appointment: ForecastAppointment;
  /** The appointment this one was rescheduled from, whose case size and stamp it carries. */
  readonly rescheduledFromId: string | null;
  readonly deleted: boolean;
}

/**
 * A row of the table "Lịch hẹn": `size` is the case size dự kiến in millions and "Nhập số lúc".
 * The table gives no instant of booking and no row reaches that rung of "Lịch mang số": each is
 * booked when its number was entered, unless `createdAt` says otherwise.
 */
const fc = (
  number: number,
  customer: number,
  rm: Rm,
  date: CalendarDate,
  status: AppointmentStatus,
  size: readonly [millions: number, enteredAt: string] | null,
  extra: {
    readonly time?: string;
    readonly createdAt?: string;
    readonly rescheduledFrom?: number;
    readonly deleted?: boolean;
  } = {},
): GoldenForecastRow => ({
  appointment: {
    id: `fc-${pad(number)}`,
    customerId: `kh-${customer}`,
    rmId: `re-${rm}`,
    coordinatorIds: [],
    date,
    time: extra.time ?? null,
    status,
    stageAfter: status === 'MET' ? 'N1' : null,
    expectedCaseSize: size === null ? null : size[0] * MILLION,
    expectedCaseSizeAt: size === null ? null : size[1],
    nextStep: null,
    note: '',
    createdAt: extra.createdAt ?? size?.[1] ?? at(1, 3, 8),
  },
  rescheduledFromId:
    extra.rescheduledFrom === undefined ? null : `fc-${pad(extra.rescheduledFrom)}`,
  deleted: extra.deleted ?? false,
});

export const APPOINTMENT_ROWS_D: readonly GoldenForecastRow[] = [
  fc(1, 51, 'an', d(14, 3), 'SCHEDULED', [200, at(1, 3, 9)]),
  // Entered after `fc-03`: it carries the number, though its day is earlier.
  fc(2, 52, 'an', d(15, 3), 'SCHEDULED', [150, at(10, 3, 14)]),
  fc(3, 52, 'an', d(17, 3), 'SCHEDULED', [100, at(2, 3, 10)]),
  fc(4, 53, 'binh', d(15, 3), 'SCHEDULED', [80, at(5, 3, 8)]),
  // Entered with `fc-04`: the later day carries the number.
  fc(5, 53, 'binh', d(16, 3), 'SCHEDULED', [120, at(5, 3, 8)]),
  fc(6, 54, 'binh', d(14, 3), 'SCHEDULED', [200, at(1, 3, 11)]),
  // Entered after `fc-06`: it carries the number, in the week after.
  fc(7, 54, 'binh', d(20, 3), 'SCHEDULED', [250, at(8, 3, 16)]),
  fc(8, 55, 'chi', d(16, 3), 'SCHEDULED', null),
  // Today, its hour past, no outcome yet.
  fc(9, 56, 'chi', d(13, 3), 'SCHEDULED', [90, at(6, 3, 9)], { time: '09:00' }),
  fc(10, 57, 'chi', d(17, 3), 'SCHEDULED', [60, at(7, 3, 9)]),
  fc(11, 57, 'chi', d(19, 3), 'SCHEDULED', null),
  // The customer is in N4.
  fc(12, 58, 'dung', d(15, 3), 'SCHEDULED', [500, at(5, 3, 9)]),
  // Today, met: its number was entered with the outcome, only its status leaves it out.
  fc(13, 59, 'dung', d(13, 3), 'MET', [400, at(13, 3, 9, 30)], {
    time: '08:30',
    createdAt: at(6, 3, 9),
  }),
  // Its day is past ("Chưa ghi kết quả").
  fc(14, 60, 'dung', d(12, 3), 'SCHEDULED', [70, at(2, 3, 9)]),
  fc(15, 61, 'dung', d(14, 3), 'RESCHEDULED', [110, at(4, 3, 10)]),
  // Rescheduled from `fc-15` on 09/03: it carries the number and its stamp.
  fc(16, 61, 'dung', d(21, 3), 'SCHEDULED', [110, at(4, 3, 10)], {
    createdAt: at(9, 3, 9),
    rescheduledFrom: 15,
  }),
  fc(17, 62, 'dung', d(16, 3), 'CANCELLED', [50, at(3, 3, 9)]),
  fc(18, 63, 'an', d(15, 3), 'SCHEDULED', [300, at(3, 3, 9)], { deleted: true }),
  // The customer is deleted.
  fc(19, 64, 'binh', d(16, 3), 'SCHEDULED', [400, at(3, 3, 9)]),
  // A Sunday.
  fc(20, 65, 'an', d(18, 3), 'SCHEDULED', [250, at(8, 3, 9)]),
  fc(21, 66, 'chi', d(23, 3), 'SCHEDULED', [180, at(3, 3, 9)]),
  // RM An meets the customer of Chi; entered after `fc-21`, it carries the number.
  fc(22, 66, 'an', d(27, 3), 'SCHEDULED', [220, at(9, 3, 9)]),
  fc(23, 67, 'binh', d(2, 4), 'SCHEDULED', [300, at(10, 3, 9)]),
  fc(24, 68, 'chi', d(30, 3), 'SCHEDULED', [160, at(11, 3, 9)]),
  fc(25, 69, 'dung', d(31, 3), 'SCHEDULED', [40, at(11, 3, 10)]),
  // Entered after the number of `fc-16` (04/03): it carries the number.
  fc(26, 61, 'dung', d(28, 3), 'SCHEDULED', [130, at(6, 3, 15)]),
  // The customer is Tạm hoãn.
  fc(27, 70, 'chi', d(20, 3), 'SCHEDULED', [90, at(5, 3, 9)]),
  fc(28, 71, 'an', d(30, 4), 'SCHEDULED', [100, at(12, 3, 9)]),
  // The week 30/04 – 05/05 runs over two months.
  fc(29, 72, 'an', d(2, 5), 'SCHEDULED', [200, at(12, 3, 9, 30)]),
  // Today, not met: it keeps its number, only its status leaves it out.
  fc(30, 73, 'dung', d(13, 3), 'NO_SHOW', [140, at(8, 3, 10)], { time: '08:00' }),
  // The customer is Mất cơ hội.
  fc(31, 74, 'binh', d(22, 3), 'SCHEDULED', [70, at(7, 3, 9)]),
];

const hd = (
  number: number,
  customer: number,
  rm: Rm,
  submittedDate: CalendarDate,
  issuedDate: CalendarDate,
  fypMillions: number,
  cancelledDate: CalendarDate | null = null,
): Policy => ({
  id: `hd-${number}`,
  customerId: `kh-${customer}`,
  rmId: `re-${rm}`,
  submittedDate,
  submittedFyp: fypMillions * MILLION,
  issuedDate,
  issuedFyp: fypMillions * MILLION,
  cancelledDate,
});

/** For "đã đạt" (F29–F41): nothing is issued or cancelled from 14/03/2029 on. */
export const POLICIES_D: readonly Policy[] = [
  hd(31, 81, 'an', d(1, 3), d(2, 3), 500),
  hd(32, 82, 'an', d(5, 3), d(6, 3), 300),
  hd(33, 83, 'binh', d(7, 3), d(8, 3), 250),
  hd(34, 84, 'binh', d(12, 2), d(15, 2), 100, d(9, 3)),
  hd(35, 85, 'chi', d(2, 3), d(5, 3), 430),
  hd(36, 86, 'dung', d(16, 2), d(20, 2), 80, d(7, 3)),
];

/**
 * What a case does to the data before counting, through a command at `at`: fill in or change the
 * case size of an appointment (0 is refused, the data stays), or move it to another day.
 */
export interface ForecastChange {
  readonly appointmentId: string;
  readonly at: string;
  readonly expectedCaseSize?: Money;
  readonly date?: CalendarDate;
}

/** A row of mục 2.1; `start` – `end` is the range as the table writes it. */
export interface ForecastGoldenCase {
  readonly id: string;
  readonly today: CalendarDate;
  readonly view: 'week' | 'month' | 'day';
  readonly start: CalendarDate;
  readonly end: CalendarDate;
  readonly scope: Scope;
  readonly change: ForecastChange | null;
  /** Dự kiến and its N1 / N2 / N3; how many lịch mang số, thiếu case size, khác. */
  readonly expected: Readonly<
    Record<'expected' | 'N1' | 'N2' | 'N3', Money> &
      Record<'carrying' | 'missing' | 'other', number>
  >;
}

type Range = readonly [
  view: ForecastGoldenCase['view'],
  today: CalendarDate,
  start: CalendarDate,
  end: CalendarDate,
];

const ALL: Scope = { kind: 'all' };
const team = (teamId: string): Scope => ({ kind: 'team', teamId });
const rm = (rmId: string): Scope => ({ kind: 'rm', rmId });

const goldenCase = (
  id: string,
  [view, today, start, end]: Range,
  scope: Scope,
  [expected, n1, n2, n3]: readonly [number, number, number, number],
  [carrying, missing, other]: readonly [number, number, number],
  change: ForecastChange | null = null,
): ForecastGoldenCase => ({
  id,
  today,
  view,
  start,
  end,
  scope,
  change,
  expected: {
    expected: expected * MILLION,
    N1: n1 * MILLION,
    N2: n2 * MILLION,
    N3: n3 * MILLION,
    carrying,
    missing,
    other,
  },
});

// Tuần 13/03 – 17/03 and Tháng 13/03 – 31/03 of hôm nay 13/03.
const WEEK: Range = ['week', FORECAST_TODAY, d(13, 3), d(17, 3)];
const MONTH: Range = ['month', FORECAST_TODAY, d(13, 3), d(31, 3)];

const FILL_FC_08: ForecastChange = {
  appointmentId: 'fc-08',
  at: at(13, 3, 10),
  expectedCaseSize: 300 * MILLION,
};

export const FORECAST_GOLDEN_CASES: readonly ForecastGoldenCase[] = [
  // id, range, scope, [Dự kiến, N1, N2, N3] in millions, [Mang số, Thiếu, Khác]
  goldenCase('F01', WEEK, ALL, [620, 200, 240, 180], [5, 1, 3]),
  goldenCase('F02', MONTH, ALL, [1_420, 490, 710, 220], [10, 2, 5]),
  goldenCase('F03', WEEK, rm('re-an'), [350, 200, 150, 0], [2, 0, 1]),
  goldenCase('F04', WEEK, rm('re-binh'), [120, 0, 0, 120], [1, 0, 2]),
  goldenCase('F05', WEEK, rm('re-chi'), [150, 0, 90, 60], [2, 1, 0]),
  goldenCase('F06', WEEK, rm('re-dung'), [0, 0, 0, 0], [0, 0, 0]),
  goldenCase('F07', WEEK, team('team-a'), [470, 200, 150, 120], [3, 0, 3]),
  goldenCase('F08', WEEK, team('team-b'), [150, 0, 90, 60], [2, 1, 0]),
  goldenCase('F09', MONTH, rm('re-an'), [570, 200, 370, 0], [3, 0, 1]),
  goldenCase('F10', MONTH, rm('re-binh'), [370, 0, 250, 120], [2, 0, 2]),
  goldenCase('F11', MONTH, rm('re-chi'), [310, 160, 90, 60], [3, 2, 1]),
  goldenCase('F12', MONTH, rm('re-dung'), [170, 130, 0, 40], [2, 0, 1]),
  goldenCase('F13', MONTH, team('team-a'), [940, 200, 620, 120], [5, 0, 3]),
  goldenCase('F14', MONTH, team('team-b'), [480, 290, 90, 100], [5, 2, 2]),
  goldenCase('F15', ['day', FORECAST_TODAY, d(14, 3), d(14, 3)], ALL, [200, 200, 0, 0], [1, 0, 1]),
  goldenCase('F16', ['day', FORECAST_TODAY, d(13, 3), d(13, 3)], ALL, [90, 0, 90, 0], [1, 0, 0]),
  // `fc-08` filled in with 300 on 13/03 at 10:00.
  goldenCase('F17', WEEK, ALL, [920, 500, 240, 180], [6, 0, 3], FILL_FC_08),
  goldenCase('F18', MONTH, ALL, [1_720, 790, 710, 220], [11, 1, 5], FILL_FC_08),
  // 0 entered for `fc-08`: refused, the appointment still lacks its case size.
  goldenCase('F19', WEEK, ALL, [620, 200, 240, 180], [5, 1, 3], {
    appointmentId: 'fc-08',
    at: at(13, 3, 10),
    expectedCaseSize: 0,
  }),
  // `fc-03` changed to 180 on 13/03 at 11:00: it now carries the number of KH 52.
  goldenCase('F20', WEEK, ALL, [650, 200, 270, 180], [5, 1, 3], {
    appointmentId: 'fc-03',
    at: at(13, 3, 11),
    expectedCaseSize: 180 * MILLION,
  }),
  // `fc-20` moved from Sunday to Saturday 17/03.
  goldenCase('F21', WEEK, ALL, [870, 450, 240, 180], [6, 1, 3], {
    appointmentId: 'fc-20',
    at: at(13, 3, 10),
    date: d(17, 3),
  }),
  // Hôm nay is Saturday 17/03.
  goldenCase('F22', ['week', d(17, 3), d(17, 3), d(17, 3)], ALL, [160, 0, 100, 60], [2, 0, 0]),
  goldenCase('F23', ['month', d(17, 3), d(17, 3), d(31, 3)], ALL, [960, 290, 570, 100], [7, 1, 2]),
  // Hôm nay is Sunday 18/03: the week is the next one.
  goldenCase('F24', ['week', d(18, 3), d(19, 3), d(24, 3)], ALL, [250, 0, 250, 0], [1, 1, 2]),
  goldenCase('F25', ['month', d(18, 3), d(18, 3), d(31, 3)], ALL, [800, 290, 470, 40], [5, 1, 2]),
  // Hôm nay is Tuesday 27/03: the last week of the month.
  goldenCase('F26', ['week', d(27, 3), d(27, 3), d(31, 3)], ALL, [550, 290, 220, 40], [4, 0, 0]),
  // Hôm nay is Monday 30/04: the week runs into May, the month ends today.
  goldenCase('F27', ['week', d(30, 4), d(30, 4), d(5, 5)], ALL, [300, 100, 200, 0], [2, 0, 0]),
  goldenCase('F28', ['month', d(30, 4), d(30, 4), d(30, 4)], ALL, [100, 100, 0, 0], [1, 0, 0]),
];

/** The four columns of the KPI in a row of mục 2.2; every one null where the table writes "—". */
interface GoldenKpiColumns {
  readonly target: Money | null;
  /** % về đích as the table writes it, without its sign: one decimal, no `.0`. */
  readonly percent: string | null;
  /** Còn thiếu / vượt. */
  readonly gap: { readonly kind: 'short' | 'over'; readonly amount: Money } | null;
  /** Nhịp cần mỗi tuần, to the đồng; null is "không hiện" too. */
  readonly pacePerWeek: Money | null;
}

/** A row of mục 2.2: đã đạt, về đích and the KPI tháng of the month of its hôm nay. */
export interface ForecastProgressGoldenCase {
  readonly id: string;
  readonly today: CalendarDate;
  readonly scope: Scope;
  /** The KPI tháng the row counts with: `TEAM_TARGETS_D`, or its variant of them (F34–F36). */
  readonly targets: readonly TeamTarget[];
  /** The policy the row counts without (F40), or null. */
  readonly withoutPolicyId: string | null;
  readonly expected: GoldenKpiColumns &
    Readonly<Record<'achieved' | 'forecastMonth' | 'landing', Money>>;
}

const NO_KPI: GoldenKpiColumns = { target: null, percent: null, gap: null, pacePerWeek: null };

/** KPI and còn thiếu / vượt in millions, % về đích, nhịp in đồng. */
const kpi = (
  target: number,
  percent: string,
  kind: 'short' | 'over',
  gap: number,
  pacePerWeek: Money | null,
): GoldenKpiColumns => ({
  target: target * MILLION,
  percent,
  gap: { kind, amount: gap * MILLION },
  pacePerWeek,
});

/** A row of the table of mục 2.2, as it is written there. */
const row = (
  id: string,
  today: CalendarDate,
  scope: Scope,
  [achieved, forecastMonth, landing]: readonly [number, number, number],
  columns: GoldenKpiColumns,
  variant: { readonly targets?: readonly TeamTarget[]; readonly withoutPolicyId?: string } = {},
): ForecastProgressGoldenCase => ({
  id,
  today,
  scope,
  targets: variant.targets ?? TEAM_TARGETS_D,
  withoutPolicyId: variant.withoutPolicyId ?? null,
  expected: {
    achieved: achieved * MILLION,
    forecastMonth: forecastMonth * MILLION,
    landing: landing * MILLION,
    ...columns,
  },
});

const [TARGET_A, TARGET_B] = TEAM_TARGETS_D as readonly [TeamTarget, TeamTarget];
const TEAM_A = team('team-a');
const TEAM_B = team('team-b');
const TODAY = FORECAST_TODAY;

/** F34: Team B has no KPI yet. */
const NO_KPI_B = { targets: [TARGET_A] };

/** F35, F36: the KPI of Team A is 900. */
const A_AT_900 = { targets: [{ ...TARGET_A, amount: 900 * MILLION }, TARGET_B] };

/** F40: without `hd-35`. */
const NO_HD_35 = { withoutPolicyId: 'hd-35' };

export const FORECAST_PROGRESS_GOLDEN_CASES: readonly ForecastProgressGoldenCase[] = [
  // id, hôm nay, scope, [Đã đạt, Dự kiến tháng, Về đích] in millions, the KPI columns, the variant
  row('F29', TODAY, ALL, [1_300, 1_420, 2_720], kpi(3_000, '90.7', 'short', 280, 600 * MILLION)),
  // Về đích is over the KPI, đã đạt not yet: there is still a nhịp.
  row('F30', TODAY, TEAM_A, [950, 940, 1_890], kpi(1_800, '105', 'over', 90, 300 * MILLION)),
  row('F31', TODAY, TEAM_B, [350, 480, 830], kpi(1_200, '69.2', 'short', 370, 300 * MILLION)),
  // An RM has no KPI.
  row('F32', TODAY, rm('re-an'), [800, 570, 1_370], NO_KPI),
  // Đã đạt below 0: `hd-36` cancelled on 07/03, nothing issued in the month.
  row('F33', TODAY, rm('re-dung'), [-80, 170, 90], NO_KPI),
  // A team without its KPI: the whole has none, not a part of it.
  row('F34', TODAY, ALL, [1_300, 1_420, 2_720], NO_KPI, NO_KPI_B),
  // Đã đạt is at the KPI or over: no nhịp left.
  row('F35', TODAY, TEAM_A, [950, 940, 1_890], kpi(900, '210', 'over', 990, null), A_AT_900),
  row(
    'F36',
    TODAY,
    ALL,
    [1_300, 1_420, 2_720],
    kpi(2_100, '129.5', 'over', 620, 282_352_941),
    A_AT_900,
  ),
  // Hôm nay is Saturday 17/03: 13 days left.
  row('F37', d(17, 3), ALL, [1_300, 960, 2_260], kpi(3_000, '75.3', 'short', 740, 784_615_385)),
  // Hôm nay is Sunday 18/03, not counted: 12 days left, 2 weeks.
  row('F38', d(18, 3), ALL, [1_300, 800, 2_100], kpi(3_000, '70', 'short', 900, 850 * MILLION)),
  // Hôm nay is Tuesday 27/03: 5 days left, less than a week.
  row('F39', d(27, 3), ALL, [1_300, 550, 1_850], kpi(3_000, '61.7', 'short', 1_150, null)),
  // Đã đạt below 0: về đích and nhịp on the real number.
  row(
    'F40',
    TODAY,
    TEAM_B,
    [-80, 480, 400],
    kpi(1_200, '33.3', 'short', 800, 451_764_706),
    NO_HD_35,
  ),
  // Hôm nay is Monday 30/04: no team has a KPI for 04/2029.
  row('F41', d(30, 4), ALL, [0, 100, 100], NO_KPI),
];
