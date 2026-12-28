import {
  calendarDate,
  closeRatePercent,
  compareDates,
  customPeriod,
  periodOf,
  sumMetrics,
  type CalendarDate,
  type Period,
  type Scope,
  type TeamTarget,
} from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { setDataCurrency } from '../../i18n/language';
import { kpiTiles } from '../overview/overview-view';
import {
  APPOINTMENTS,
  APPOINTMENTS_B,
  CUSTOMERS,
  CUSTOMERS_B,
  PEOPLE,
  POLICIES,
  POLICY_ROWS_B,
  STAGE_TRANSITIONS,
  STAGE_TRANSITIONS_B,
  TEAMS,
} from '../../../../../packages/domain/src/golden/metrics.fixture';
import { maskName, namesApart } from '../../shell/name-mask';
import { apartLabel } from '../../shell/NameMask';
import {
  cancelledHeads,
  cancelledPolicies,
  cancelledTells,
  comparedHeadline,
  effectiveRowMode,
  figureLook,
  headlineFigures,
  initialLedgerState,
  kpiPercent,
  LEDGER_TABS,
  ledgerColumns,
  ledgerFirstColumn,
  ledgerHeading,
  ledgerHeadline,
  ledgerRows,
  ledgerTableNote,
  targetCell,
  type CancelledRow,
  type LedgerData,
  type LedgerFigures,
  type LedgerRows,
  type LedgerTable,
} from './ledger-view';
import { reportRows } from './reports-view';

const d = calendarDate;
const BILLION = 1_000_000_000;
const target = (teamId: string, month: string, billions: number): TeamTarget => ({
  teamId,
  month,
  amount: billions * BILLION,
});
/** KPI tháng 01/2027: Team A 2 tỷ, Team B 1 tỷ; Team A has another for 02/2027. */
const TARGETS = [
  target('team-a', '2027-01', 2),
  target('team-b', '2027-01', 1),
  target('team-a', '2027-02', 9),
];
const GOLDEN: LedgerData = {
  people: PEOPLE,
  teams: TEAMS,
  customers: CUSTOMERS,
  policies: POLICIES,
  appointments: APPOINTMENTS,
  transitions: STAGE_TRANSITIONS,
  teamTargets: TARGETS,
};
const LIVE_B = POLICY_ROWS_B.filter((row) => !row.deleted).map((row) => row.policy);
const GOLDEN_B: LedgerData = {
  ...GOLDEN,
  customers: CUSTOMERS_B,
  policies: LIVE_B,
  appointments: APPOINTMENTS_B,
  transitions: STAGE_TRANSITIONS_B,
};
const ALL: Scope = { kind: 'all' };
const TEAM_A: Scope = { kind: 'team', teamId: 'team-a' };
const AN: Scope = { kind: 'rm', rmId: 're-an' };
const JAN_2027 = periodOf('month', d(2027, 1, 1));
const JAN_2028 = periodOf('month', d(2028, 1, 1));
const WEEK_3_2028 = periodOf('week', d(2028, 1, 17));
/** January 2027 is over; so is January 2028 on MARCH_2028. */
const MARCH_2027 = d(2027, 3, 15);
const MARCH_2028 = d(2028, 3, 15);
const MTD = d(2027, 1, 15);

const labels = (table: LedgerTable, period: Period, scope: Scope, rows?: 'team' | 'mark') =>
  ledgerColumns(table, period, scope, rows)
    .map((column) => column.label)
    .join(' | ');
const kpiColumn = ledgerColumns('results', JAN_2027, ALL).at(-1)!;
const openColumn = ledgerColumns('customers', JAN_2027, ALL).find((c) => c.key === 'open')!;
const teamRows = (rows: LedgerRows) => rows.byTeam!.map(({ team }) => team!);

describe('ledgerColumns', () => {
  it('has the columns of each table of `#ledger`, in their order', () => {
    expect(labels('results', JAN_2027, AN)).toBe(
      'HĐ phát hành | HĐ hủy | Tổng số HĐ | FYP phát hành | FYP hủy | Doanh số | Tỷ lệ hủy | Tỷ lệ chốt',
    );
    expect(labels('conversion', JAN_2027, ALL)).toBe(
      'Đã gặp | Chuyển RF | HĐ nộp | Case size | HĐ phát hành | Tỷ lệ chốt',
    );
    expect(labels('appointments', JAN_2027, ALL)).toBe(
      'Đã gặp | Dời – hủy – không đến | Chưa ghi kết quả | Dự kiến | Tổng lịch',
    );
    expect(labels('customers', JAN_2027, ALL)).toBe(
      'N4 | N3 | N2 | N1 | KH đang mở | Tạm hoãn | Mất cơ hội',
    );
  });

  it('adds KPI tháng · đạt to Kết quả in a Month, Theo team, outside the RM scope', () => {
    expect(labels('results', JAN_2027, ALL)).toMatch(/Tỷ lệ chốt \| KPI tháng · đạt$/);
    expect(labels('results', JAN_2027, TEAM_A)).toMatch(/KPI tháng · đạt$/);
    const without: [Period, Scope, 'team' | 'mark'][] = [
      [periodOf('week', MTD), ALL, 'team'],
      [periodOf('year', MTD), ALL, 'team'],
      [periodOf('day', MTD), TEAM_A, 'team'],
      [customPeriod(d(2027, 1, 5), d(2027, 1, 20)), ALL, 'team'],
      [JAN_2027, AN, 'team'],
      [JAN_2027, ALL, 'mark'],
    ];
    for (const [period, scope, rows] of without) {
      expect(labels('results', period, scope, rows)).not.toContain('KPI');
    }
    expect(labels('conversion', JAN_2027, ALL)).not.toContain('KPI');
  });

  it('marks the columns Excel writes as a formula', () => {
    const computed = ledgerColumns('results', JAN_2027, ALL).filter((column) => column.computed);
    expect(computed.map((column) => column.key)).toEqual([
      'netCount',
      'revenue',
      'cancelRate',
      'closeRate',
      'target',
    ]);
    const sums = (table: LedgerTable) =>
      ledgerColumns(table, JAN_2027, ALL).filter((column) => column.computed);
    expect([...sums('appointments'), ...sums('customers')].map(({ key }) => key)).toEqual([
      'total',
      'open',
    ]);
  });

  // Owner, 18/12/2026 (T-612): on the screen of Sổ số, three headings of Kết quả are shorter in
  // English so the table fits 1 100 px on macOS; Tổng quan, Excel and the note keep the terms. The
  // labels (`REPORT_COLUMNS`) are read in the language of then (T-630).
  it('ledgerHeading: the column name, but Issued / Cancelled / Cancel rate on Kết quả in English', () => {
    /** Each heading of `table` with its column, in the order of the table. */
    const heads = (table: LedgerTable) =>
      ledgerColumns(table, JAN_2027, ALL).map((column) => {
        const heading = ledgerHeading(table, column);
        return [column.key, heading, heading === column.label];
      });
    const tables = ['results', 'conversion', 'appointments', 'customers'] as const;
    expect(tables.flatMap(heads).every(([, , asLabel]) => asLabel)).toBe(true);
    try {
      setDataCurrency('VND', 'en');
      const issued = (table: LedgerTable) => heads(table).find(([key]) => key === 'issuedCount');
      expect(heads('results').filter(([, , asLabel]) => !asLabel)).toEqual([
        ['issuedCount', 'Issued', false],
        ['cancelledCount', 'Cancelled', false],
        ['cancelRate', 'Cancel rate', false],
      ]);
      expect([issued('results'), issued('conversion')]).toEqual([
        ['issuedCount', 'Issued', false],
        ['issuedCount', 'Policies issued', true],
      ]);
      expect(
        tables
          .slice(1)
          .flatMap(heads)
          .every(([, , as]) => as),
      ).toBe(true);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('KH đang mở is N4 + N3 + N2 + N1 at the end of the period; "—" before it starts', () => {
    const { total } = ledgerRows(GOLDEN, JAN_2027, ALL, MARCH_2027);
    const { N4, N3, N2, N1 } = total.stages!;
    expect(openColumn.value(total)).toBe(N4 + N3 + N2 + N1);
    expect(openColumn.text(total)).toBe(String(N4 + N3 + N2 + N1));
    expect(N4 + N3 + N2 + N1).toBeGreaterThan(0);
    const notStarted = ledgerRows(GOLDEN, JAN_2027, ALL, d(2026, 12, 20)).total;
    expect([openColumn.value(notStarted), openColumn.text(notStarted)]).toEqual([null, '—']);
  });
});

describe('ledgerRows Theo team', () => {
  const namesOf = (rows: LedgerRows) =>
    rows.byTeam?.map(({ team, rms }) => [team?.name ?? null, rms.map((rm) => rm.name)]);

  it('Toàn bộ: teams by name, each with its RM by name (D before Đ)', () => {
    expect(namesOf(ledgerRows(GOLDEN, JAN_2027, ALL, MARCH_2027))).toEqual([
      ['Team A', ['An', 'Bình']],
      ['Team B', ['Chi', 'Dũng']],
    ]);
    const renamed: LedgerData = {
      ...GOLDEN,
      teams: [
        { id: 'team-a', name: 'Đông Hải' },
        { id: 'team-b', name: 'Dương Quang' },
      ],
      people: PEOPLE.map((person) => ({
        ...person,
        name: person.id === 're-an' ? 'Đức' : `Dương ${person.name}`,
      })),
    };
    expect(namesOf(ledgerRows(renamed, JAN_2027, ALL, MARCH_2027))).toEqual([
      ['Dương Quang', ['Dương Chi', 'Dương Dũng']],
      ['Đông Hải', ['Dương Bình', 'Đức']],
    ]);
  });

  it('team = Σ RM, Tổng = Σ team, the close rate from the sums: 2/3 + 3/2 → 5/5 (G09–G11)', () => {
    const rows = ledgerRows(GOLDEN, JAN_2027, ALL, MARCH_2027);
    for (const { team, rms } of rows.byTeam!) {
      expect(team!.metrics).toEqual(sumMetrics(rms.map((rm) => rm.metrics!)));
    }
    const teams = teamRows(rows).map((team) => team.metrics!);
    expect(teams.map((metrics) => metrics.closeRate)).toEqual([
      { numerator: 2, denominator: 3 },
      { numerator: 3, denominator: 2 },
    ]);
    expect([rows.total.name, rows.total.metrics]).toEqual(['Tổng', sumMetrics(teams)]);
    expect(rows.total.metrics!.closeRate).toEqual({ numerator: 5, denominator: 5 });
    // Tổng is the scope itself, as Tổng hợp counted it; Khách hàng a snapshot, not a sum of marks.
    const { summary } = reportRows(GOLDEN, JAN_2027, ALL, MARCH_2027);
    expect(rows.total.appointments).toEqual(summary.appointments);
    expect(rows.total.stages).toEqual(summary.stages);
  });

  it('the cancel rates from the sums: 2/3, 2/4 → 4/7 (G29–G31); 1 issued, 2 cancelled → 200% (G28)', () => {
    const jan = ledgerRows(GOLDEN_B, JAN_2028, ALL, MARCH_2028);
    expect([...teamRows(jan), jan.total].map((row) => row.metrics!.cancelRate)).toEqual([
      { numerator: 2, denominator: 3 },
      { numerator: 2, denominator: 4 },
      { numerator: 4, denominator: 7 },
    ]);
    const week = ledgerRows(GOLDEN_B, WEEK_3_2028, ALL, MARCH_2028);
    expect([...teamRows(week), week.total].map((row) => row.metrics!.cancelRate)).toEqual([
      null,
      { numerator: 1, denominator: 1 },
      { numerator: 2, denominator: 1 },
    ]);
    expect(week.total.metrics!.revenue).toBe(-530_000_000);
  });

  it('a team: one group of its RM, no team row, Tổng = Σ RM; an RM: Theo mốc only', () => {
    const team = ledgerRows(GOLDEN, JAN_2027, { kind: 'team', teamId: 'team-b' }, MARCH_2027);
    expect(namesOf(team)).toEqual([[null, ['Chi', 'Dũng']]]);
    expect(team.total.metrics).toEqual(sumMetrics(team.byTeam![0]!.rms.map((rm) => rm.metrics!)));

    const rm = ledgerRows(GOLDEN, JAN_2027, AN, MARCH_2027);
    const { summary } = reportRows(GOLDEN, JAN_2027, AN, MARCH_2027);
    expect(rm.byTeam).toBeNull();
    expect({ ...rm.total, key: 'summary', name: summary.name }).toEqual({
      ...summary,
      target: null,
    });
  });
});

describe('ledgerRows Theo mốc', () => {
  it.each<[string, Period]>([
    ['Tuần', periodOf('week', MTD)],
    ['Tháng (M01)', JAN_2027],
    ['Tháng 02/2027 (M02)', periodOf('month', d(2027, 2, 1))],
    ['Năm', periodOf('year', MTD)],
    ['Tùy chọn 55 ngày (M03)', customPeriod(d(2027, 1, 20), d(2027, 3, 15))],
    ['Tùy chọn 16 ngày (M04)', customPeriod(d(2027, 1, 5), d(2027, 1, 20))],
  ])('%s: the numbers of reportRows().byMark, every scope', (_, period) => {
    for (const scope of [ALL, TEAM_A, AN]) {
      for (const today of [MTD, MARCH_2027]) {
        const marks = reportRows(GOLDEN, period, scope, today).byMark;
        expect(ledgerRows(GOLDEN, period, scope, today).byMark).toEqual(
          marks.map((row) => ({ ...row, target: null })),
        );
      }
    }
  });

  it('a mark after today still counts missed, planned and total appointments; met, unrecorded, results and customers are "—"', () => {
    // Every mark of January is after 20/12/2026: what GOLDEN has met by then is still planned here.
    const today = d(2026, 12, 20);
    const ahead = APPOINTMENTS.map((one) =>
      one.status === 'MET' && compareDates(one.date, today) > 0
        ? { ...one, status: 'SCHEDULED' as const }
        : one,
    );
    const { byMark, total } = ledgerRows({ ...GOLDEN, appointments: ahead }, JAN_2027, ALL, today);
    const appointments = ledgerColumns('appointments', JAN_2027, ALL);
    const metInConversion = ledgerColumns('conversion', JAN_2027, ALL)[0]!;
    // Each row adds up to its Tổng lịch, and the five marks to Tổng (DR6-222).
    expect(
      [...byMark, total].map((row) => appointments.map((column) => column.text(row)).join(' ')),
    ).toEqual(['— 0 — 1 1', '— 1 — 3 4', '— 1 — 2 3', '— 1 — 2 3', '— 0 — 1 1', '— 3 — 9 12']);
    for (const mark of byMark) {
      expect([mark.metrics, mark.stages, openColumn.value(mark)]).toEqual([null, null, null]);
      expect(
        appointments.map((column) => [column.key, column.value(mark), column.text(mark)]),
      ).toEqual([
        ['met', null, '—'],
        ['missed', mark.appointments.missed, String(mark.appointments.missed)],
        ['unrecorded', null, '—'],
        ['planned', mark.appointments.planned, String(mark.appointments.planned)],
        ['total', mark.appointments.total, String(mark.appointments.total)],
      ]);
      expect([metInConversion.value(mark), metInConversion.text(mark)]).toEqual([null, '—']);
    }

    // Once a mark or period has started (`metrics !== null`), BEGUN_ONLY columns keep their counts (review of PR 1742).
    const started = ledgerRows(GOLDEN, JAN_2027, ALL, MARCH_2027);
    const activeMark = started.byMark.find((mark) => mark.appointments.met > 0)!;
    expect(activeMark).toBeDefined();
    for (const row of [activeMark, started.total]) {
      expect(
        appointments.map((column) => [column.key, column.value(row), column.text(row)]),
      ).toEqual([
        ['met', row.appointments.met, String(row.appointments.met)],
        ['missed', row.appointments.missed, String(row.appointments.missed)],
        ['unrecorded', row.appointments.unrecorded, String(row.appointments.unrecorded)],
        ['planned', row.appointments.planned, String(row.appointments.planned)],
        ['total', row.appointments.total, String(row.appointments.total)],
      ]);
      expect([metInConversion.value(row), metInConversion.text(row)]).toEqual([
        row.appointments.met,
        String(row.appointments.met),
      ]);
    }
  });
});

describe('KPI tháng · đạt', () => {
  const cells = (data: LedgerData, period: Period, scope: Scope, today: CalendarDate) => {
    const rows = ledgerRows(data, period, scope, today);
    const shown = rows.byTeam?.flatMap(({ team }) => (team ? [team] : [])) ?? [];
    return [...shown, rows.total].map((row: LedgerFigures) => [
      row.target,
      kpiColumn.value(row),
      kpiColumn.text(row),
    ]);
  };

  it('a team: Doanh số ÷ its KPI of the month; Tổng: Doanh số ÷ Σ team KPI', () => {
    expect(cells(GOLDEN, JAN_2027, ALL, MARCH_2027)).toEqual([
      [2 * BILLION, 0.75, '2 tỷ 75%'],
      [1 * BILLION, 0.8, '1 tỷ 80%'],
      [3 * BILLION, 2_300_000_000 / (3 * BILLION), '3 tỷ 76.7%'],
    ]);
  });

  it('a month in progress: only what is achieved up to today (900 tr of 3 tỷ)', () => {
    expect(cells(GOLDEN, JAN_2027, ALL, MTD).at(-1)).toEqual([3 * BILLION, 0.3, '3 tỷ 30%']);
  });

  it('none for a team without KPI that month, nor for Tổng then; none before the month starts', () => {
    const missing = { ...GOLDEN, teamTargets: TARGETS.filter((t) => t.teamId !== 'team-b') };
    expect(cells(missing, JAN_2027, ALL, MARCH_2027)).toEqual([
      [2 * BILLION, 0.75, '2 tỷ 75%'],
      [null, null, '—'],
      [null, null, '—'],
    ]);
    expect(cells(GOLDEN, JAN_2027, ALL, d(2026, 12, 20))).toEqual([
      [2 * BILLION, null, '—'],
      [1 * BILLION, null, '—'],
      [3 * BILLION, null, '—'],
    ]);
  });

  it('Doanh số below 0: the cell writes 0%, the value keeps the true ratio (G35, G40)', () => {
    const teamTargets = [target('team-a', '2028-02', 2), target('team-b', '2028-02', 1)];
    const feb = periodOf('month', d(2028, 2, 1));
    expect(cells({ ...GOLDEN_B, teamTargets }, feb, ALL, MARCH_2028)).toEqual([
      [2 * BILLION, 0.1, '2 tỷ 10%'],
      [1 * BILLION, -0.4, '1 tỷ 0%'],
      [3 * BILLION, -200_000_000 / (3 * BILLION), '3 tỷ 0%'],
    ]);
  });

  it('a month over keeps its own KPI; RM have none; a team puts its KPI on Tổng', () => {
    const feb = periodOf('month', d(2027, 2, 1));
    expect(cells(GOLDEN, feb, ALL, MARCH_2027).map(([amount]) => amount)).toEqual([
      9 * BILLION,
      null,
      null,
    ]);
    expect(cells(GOLDEN, JAN_2027, TEAM_A, MARCH_2027)).toEqual([[2 * BILLION, 0.75, '2 tỷ 75%']]);
    const team = ledgerRows(GOLDEN, JAN_2027, TEAM_A, MARCH_2027);
    expect(team.byTeam![0]!.rms.map((rm) => rm.target)).toEqual([null, null]);
    expect(cells(GOLDEN, JAN_2027, AN, MARCH_2027)).toEqual([[null, null, '—']]);
    expect(cells(GOLDEN, periodOf('week', MTD), ALL, MARCH_2027).at(-1)![0]).toBeNull();
  });

  it('targetCell separates KPI and share, sets ok at or above KPI, clamps below 0 to 0%', () => {
    const jan = ledgerRows(GOLDEN, JAN_2027, ALL, MARCH_2027);
    expect(targetCell(jan.total)).toEqual({ target: '3 tỷ', share: '76.7%', ok: false });
    expect(
      targetCell({
        ...jan.total,
        target: 2_300_000_000,
      }),
    ).toEqual({ target: '2.3 tỷ', share: '100%', ok: true });
    expect(
      targetCell({
        ...jan.total,
        target: 2_000_000_000,
      }),
    ).toEqual({ target: '2 tỷ', share: '115%', ok: true });
    const feb = periodOf('month', d(2028, 2, 1));
    const neg = ledgerRows(
      {
        ...GOLDEN_B,
        teamTargets: [target('team-a', '2028-02', 2), target('team-b', '2028-02', 1)],
      },
      feb,
      ALL,
      MARCH_2028,
    );
    expect(targetCell(neg.total)).toEqual({ target: '3 tỷ', share: '0%', ok: false });
    expect(targetCell(ledgerRows(GOLDEN, JAN_2027, ALL, d(2026, 12, 20)).total)).toBeNull();
    expect(targetCell(ledgerRows(GOLDEN, JAN_2027, AN, MARCH_2027).total)).toBeNull();
    expect(kpiPercent({ numerator: -50, denominator: 100 })).toBe('0%');
    expect(kpiPercent({ numerator: 150, denominator: 100 })).toBe('150%');
  });
});

// One naming for both faces of Báo cáo and its file (review notes, T-591): the four numbers of
// mockup `kpi4`, and the columns of HĐ hủy of mockup `cutTable` without Số HĐ.
describe('figureLook, cancelledHeads', () => {
  it('names the four numbers and says how each is written', () => {
    const keys = ['revenue', 'netCount', 'closeRate', 'cancelRate'] as const;
    expect(keys.map(figureLook)).toEqual([
      { label: 'Doanh số', kind: 'money' },
      { label: 'Tổng số HĐ', kind: 'count' },
      { label: 'Tỷ lệ chốt', kind: 'percent' },
      { label: 'Tỷ lệ hủy', kind: 'percent' },
    ]);
  });

  it('heads the list HĐ hủy, its names apart from its dates and money, FYP hủy last', () => {
    expect(cancelledHeads()).toEqual([
      { label: 'Ngày hủy', words: false },
      { label: 'Khách hàng', words: true },
      { label: 'RM', words: true },
      { label: 'Team', words: true },
      { label: 'Ngày phát hành', words: false },
      { label: 'FYP hủy', words: false },
    ]);
  });
});

describe('cancelledPolicies', () => {
  const ids = (period: Period, scope: Scope, today: CalendarDate, data = GOLDEN_B) =>
    cancelledPolicies(data, period, scope, today).map((row) => row.id);

  it('every policy cancelled in the period, newest first, adding up to FYP hủy of Tổng', () => {
    const list = cancelledPolicies(GOLDEN_B, JAN_2028, ALL, MARCH_2028);
    expect(list.map((row) => [row.id, row.customer, row.rm, row.team])).toEqual([
      ['hd-12', 'KH 12', 'Chi', 'Team B'],
      ['hd-15', 'KH 14', 'Bình', 'Team A'],
      ['hd-14', 'KH 13', 'An', 'Team A'],
      ['hd-11', 'KH 11', 'Dũng', 'Team B'],
    ]);
    expect(list[0]).toEqual({
      id: 'hd-12',
      cancelledDate: d(2028, 1, 20),
      issuedDate: d(2028, 1, 6),
      cancelledFyp: 280_000_000,
      customerId: 'kh-12',
      customer: 'KH 12',
      rm: 'Chi',
      team: 'Team B',
    });
    const { total } = ledgerRows(GOLDEN_B, JAN_2028, ALL, MARCH_2028);
    expect(list.reduce((sum, row) => sum + row.cancelledFyp, 0)).toBe(total.metrics!.cancelledFyp);
  });

  it('only up to today, in the scope; [] before the period starts or with none cancelled', () => {
    expect(ids(JAN_2028, ALL, d(2028, 1, 18))).toEqual(['hd-14', 'hd-11']);
    expect(ids(JAN_2028, { kind: 'team', teamId: 'team-a' }, MARCH_2028)).toEqual([
      'hd-15',
      'hd-14',
    ]);
    expect(ids(JAN_2028, ALL, d(2027, 12, 20))).toEqual([]);
    expect(ids(periodOf('week', d(2028, 1, 3)), ALL, MARCH_2028)).toEqual([]);
  });

  it('on the same day, by customer name', () => {
    const policies = LIVE_B.map((policy) =>
      policy.id === 'hd-14' ? { ...policy, cancelledDate: d(2028, 1, 20) } : policy,
    ).reverse();
    const list = ids(JAN_2028, ALL, MARCH_2028, { ...GOLDEN_B, policies });
    expect(list.slice(0, 2)).toEqual(['hd-12', 'hd-14']);
  });
});

// NEON-1790-2 (T-619): the link of a customer in the list HĐ hủy, as a screen reader reads it.
describe('cancelledTells, the links of two HĐ hủy of one name (DR6-184)', () => {
  const [first, second] = cancelledPolicies(GOLDEN_B, JAN_2028, ALL, MARCH_2028);
  const codes = [
    { id: first!.customerId, code: 'KH-0012' },
    { id: second!.customerId, code: 'KH-0014' },
  ];
  /** The two rows of two customers named `names`, cancelled on `days`. */
  const rows = (names: [string, string], days: [CalendarDate, CalendarDate]) =>
    [first!, second!].map((row, i) => ({ ...row, customer: names[i]!, cancelledDate: days[i]! }));
  const labels = (list: readonly CancelledRow[], name = (row: CancelledRow) => row.customer) => {
    const apart = namesApart(list, name, cancelledTells(codes));
    return list.map((row) => apartLabel(name(row), apart(row)));
  };
  const HOA: [string, string] = ['Trần Thị Hoa', 'Trần Thị Hoa'];

  it('tells two customers of one name apart by the day each was cancelled, then by their codes', () => {
    expect(labels(rows(HOA, [d(2028, 1, 20), d(2028, 1, 17)]))).toEqual([
      'Trần Thị Hoa · 20/01/2028',
      'Trần Thị Hoa · 17/01/2028',
    ]);
    expect(labels(rows(HOA, [d(2028, 1, 20), d(2028, 1, 20)]))).toEqual([
      'Trần Thị Hoa · 20/01/2028 · KH-0012',
      'Trần Thị Hoa · 20/01/2028 · KH-0014',
    ]);
  });

  it('two names alike once masked are told apart too; a name alone reads as it is', () => {
    const both = rows(['Trần Thị Hoa', 'Trịnh Thanh Hà'], [d(2028, 1, 20), d(2028, 1, 20)]);
    expect(labels(both)).toEqual([undefined, undefined]);
    expect(labels(both, (row) => maskName(row.customer))).toEqual([
      'T. T. H. · 20/01/2028 · KH-0012',
      'T. T. H. · 20/01/2028 · KH-0014',
    ]);
  });
});

describe('headlineFigures', () => {
  const custom = customPeriod(d(2027, 1, 5), d(2027, 1, 20));

  it('Doanh số, Tổng số HĐ, Tỷ lệ chốt, Tỷ lệ hủy: value, formula, change (§4.2, G18)', () => {
    const headline = headlineFigures(GOLDEN, JAN_2027, ALL, MTD)!;
    expect(headline.figures.map((f) => [f.key, f.value, f.formula, f.change])).toEqual([
      ['revenue', 900_000_000, [900_000_000, 0], 900_000_000],
      ['netCount', 2, [2, 0], 2],
      // The days before had no RF and no policy issued: neither rate is compared.
      ['closeRate', closeRatePercent({ numerator: 2, denominator: 3 }), [2, 3], null],
      ['cancelRate', 0, [0, 2], null],
    ]);
    expect(headline.compared).toEqual({
      current: customPeriod(d(2027, 1, 1), MTD),
      previous: customPeriod(d(2026, 12, 1), d(2026, 12, 15)),
    });
  });

  it('as many days of a month in progress (C10, C11), the whole one before once over, the same day of a year', () => {
    const previous = (period: Period, today: CalendarDate) =>
      headlineFigures(GOLDEN, period, ALL, today)!.compared!.previous;
    expect(previous(periodOf('month', d(2027, 4, 1)), d(2027, 4, 30))).toEqual(
      customPeriod(d(2027, 3, 1), d(2027, 3, 30)),
    );
    expect(previous(periodOf('month', d(2027, 2, 1)), d(2027, 2, 28))).toEqual(
      customPeriod(d(2027, 1, 1), d(2027, 1, 28)),
    );
    expect(previous(JAN_2027, MARCH_2027)).toEqual(periodOf('month', d(2026, 12, 1)));
    expect(previous(periodOf('year', MTD), MTD)).toEqual(
      customPeriod(d(2026, 1, 1), d(2026, 1, 15)),
    );
  });

  it('each change against a period before with numbers: golden B week 2 against week 1 (G27 − G26)', () => {
    const headline = headlineFigures(GOLDEN_B, periodOf('week', d(2028, 1, 10)), ALL, MARCH_2028)!;
    expect(headline.compared!.previous).toEqual(periodOf('week', d(2028, 1, 3)));
    const [revenue, net, closeRate, cancelRate] = headline.figures.map((figure) => figure.change);
    // Doanh số 1,000 − 480 tr, though FYP phát hành moves 1,300 − 480; Tổng số HĐ 2 − 2, though HĐ
    // phát hành moves 4 − 2; Tỷ lệ chốt 4/1 − 2/3; Tỷ lệ hủy 2/4 − 0/2 (golden B, G26 and G27).
    expect(revenue).toBe(520_000_000);
    expect(net).toBe(0);
    expect(closeRate).toBeCloseTo(400 - 200 / 3, 9);
    expect(cancelRate).toBe(50);
  });

  it('a custom range is not compared; a period not started has none', () => {
    const headline = headlineFigures(GOLDEN, custom, ALL, MTD)!;
    expect(headline.compared).toBeNull();
    expect(headline.figures.map((figure) => figure.change)).toEqual([null, null, null, null]);
    expect(headlineFigures(GOLDEN, periodOf('month', d(2027, 2, 1)), ALL, MTD)).toBeNull();
  });

  it.each<[string, LedgerData, Period, Scope, CalendarDate]>([
    ['Toàn bộ MTD', GOLDEN, JAN_2027, ALL, MTD],
    ['a team, the month over', GOLDEN, JAN_2027, TEAM_A, MARCH_2027],
    ['an RM, a custom range', GOLDEN, custom, AN, MTD],
    ['golden B, a week above 100%', GOLDEN_B, WEEK_3_2028, ALL, MARCH_2028],
  ])('the numbers of the tiles of Tổng quan: %s', (_, data, period, scope, today) => {
    const [revenue, net, cancelRate, closeRate] = kpiTiles(data, period, scope, today);
    const figures = headlineFigures(data, period, scope, today)!.figures;
    figures.forEach((figure, index) => {
      const tile = [revenue, net, closeRate, cancelRate][index]!;
      expect([figure.value, figure.change === null], tile.key).toEqual([
        tile.amount,
        tile.delta === null,
      ]);
    });
  });

  it('ledgerHeadline drops changes when the previous window starts before the first record (review of PR 1720)', () => {
    // First record on 02/10/2026; viewing Nov 2026 on 10/11 compares against 01/10–10/10 (< 02/10).
    const oct2 = d(2026, 10, 2);
    const nov = periodOf('month', d(2026, 11, 1));
    const nov10 = d(2026, 11, 10);
    const data: LedgerData = {
      ...GOLDEN,
      appointments: [],
      policies: [
        {
          id: 'p-oct',
          customerId: 'kh-1',
          rmId: 're-an',
          submittedDate: oct2,
          submittedFyp: 100_000_000,
          issuedDate: oct2,
          issuedFyp: 100_000_000,
          cancelledDate: null,
        },
        {
          id: 'p-nov',
          customerId: 'kh-1',
          rmId: 're-an',
          submittedDate: d(2026, 11, 5),
          submittedFyp: 150_000_000,
          issuedDate: d(2026, 11, 5),
          issuedFyp: 150_000_000,
          cancelledDate: null,
        },
      ],
    };
    expect(headlineFigures(data, nov, ALL, nov10)!.figures[0]!.change).toBe(50_000_000);
    const ledger = ledgerHeadline(data, nov, ALL, nov10)!;
    expect(ledger.compared).toBeNull();
    expect(ledger.figures.map((figure) => figure.change)).toEqual([null, null, null, null]);
    expect(comparedHeadline(data, headlineFigures(data, nov, ALL, nov10))).toEqual(ledger);
    // Once the first record is on or before 01/10/2026, the comparison stays.
    const withOct1: LedgerData = {
      ...data,
      policies: data.policies.map((p) =>
        p.id === 'p-oct' ? { ...p, submittedDate: d(2026, 10, 1), issuedDate: d(2026, 10, 1) } : p,
      ),
    };
    const kept = ledgerHeadline(withOct1, nov, ALL, nov10)!;
    expect(kept.compared).not.toBeNull();
    expect(kept.figures[0]!.change).toBe(50_000_000);
    expect(ledgerHeadline(data, periodOf('month', d(2026, 12, 1)), ALL, nov10)).toBeNull();
  });
});

describe('ledger state, headings and table notes', () => {
  it('opens on results · team with no open teams and no highlighted column; RM forces mark', () => {
    expect(LEDGER_TABS).toEqual([
      'results',
      'conversion',
      'appointments',
      'customers',
      'cancelled',
    ]);
    const initial = initialLedgerState();
    expect(initial.table).toBe('results');
    expect(initial.rows).toBe('team');
    expect(initial.open.size).toBe(0);
    expect(initial.column).toBeUndefined();
    expect(effectiveRowMode('team', ALL)).toBe('team');
    expect(effectiveRowMode('team', TEAM_A)).toBe('team');
    expect(effectiveRowMode('mark', TEAM_A)).toBe('mark');
    expect(effectiveRowMode('team', AN)).toBe('mark');
  });

  it('ledgerFirstColumn matches mockup firstOf across periods, scopes and row modes', () => {
    expect(ledgerFirstColumn(JAN_2027, ALL, 'team')).toBe('Team / RM');
    expect(ledgerFirstColumn(JAN_2027, TEAM_A, 'team')).toBe('RM');
    expect(ledgerFirstColumn(periodOf('day', MTD), ALL, 'mark')).toBe('Ngày');
    expect(ledgerFirstColumn(periodOf('week', MTD), ALL, 'mark')).toBe('Ngày');
    expect(ledgerFirstColumn(JAN_2027, ALL, 'mark')).toBe('Tuần');
    expect(ledgerFirstColumn(JAN_2027, AN, 'team')).toBe('Tuần');
    expect(ledgerFirstColumn(periodOf('year', MTD), ALL, 'mark')).toBe('Tháng');
    expect(ledgerFirstColumn(customPeriod(d(2027, 1, 5), d(2027, 1, 20)), ALL, 'mark')).toBe('Mốc');
  });

  it('ledgerTableNote explains each of the five tables, with row hints and snapshot dates', () => {
    expect(ledgerTableNote('results', JAN_2027, ALL, 'team', MTD)).toContain(
      'Bấm một team để xem RM.',
    );
    expect(ledgerTableNote('results', JAN_2027, TEAM_A, 'team', MTD)).not.toContain(
      'Bấm một team để xem RM.',
    );
    expect(ledgerTableNote('conversion', JAN_2027, ALL, 'mark', MTD)).toContain(
      'Mốc sau hôm nay: lịch hẹn vẫn đếm, các cột khác ghi "—".',
    );
    expect(ledgerTableNote('appointments', JAN_2027, AN, 'team', MTD)).toContain(
      'Mốc sau hôm nay: lịch hẹn vẫn đếm, các cột khác ghi "—".',
    );
    // Customers: snapshot date is today while running, end of period once over, none before start.
    expect(ledgerTableNote('customers', JAN_2027, ALL, 'team', MTD)).toContain(
      'Ảnh chụp cuối kỳ: cuối ngày 15/01/2027.',
    );
    expect(ledgerTableNote('customers', JAN_2027, ALL, 'team', MARCH_2027)).toContain(
      'Ảnh chụp cuối kỳ: cuối ngày 31/01/2027.',
    );
    expect(ledgerTableNote('customers', JAN_2027, ALL, 'team', d(2026, 12, 20))).toContain(
      'Ảnh chụp cuối kỳ.',
    );
    expect(ledgerTableNote('customers', JAN_2027, ALL, 'mark', MTD)).toContain(
      'Ảnh chụp cuối mỗi mốc.',
    );
    const cut = ledgerTableNote('cancelled', JAN_2027, ALL, 'team', MTD);
    expect(cut).toContain('ngày hủy');
    expect(cut).not.toContain('Bấm một team');
  });
});
