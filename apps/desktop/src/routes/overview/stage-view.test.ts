import {
  listCustomers,
  listPeople,
  listStageTransitions,
  openDatabase,
  seedDemoData,
} from '@p2c/db';
import {
  calendarDate,
  chartMarks,
  customPeriod,
  periodOf,
  snapshotDate,
  stageSnapshot,
  type Period,
  type Scope,
} from '@p2c/domain';
import { beforeAll, describe, expect, it } from 'vitest';
import { PEOPLE } from '../../../../../packages/domain/src/golden/metrics.fixture';
import {
  CHART_GOLDEN_CASES,
  CHART_GOLDEN_PERIOD,
  SNAPSHOT_CUSTOMERS,
  SNAPSHOT_GOLDEN_CASES,
  SNAPSHOT_TODAY,
} from '../../../../../packages/domain/src/golden/stage-snapshot.fixture';
import { eachMark, stageBlock, type StageData } from './stage-view';

// The repository never returns a deleted customer, so the golden deleted rows are dropped here.
const DATA: StageData = {
  customers: SNAPSHOT_CUSTOMERS.filter((row) => !row.deleted).map((row) => row.customer),
  transitions: SNAPSHOT_CUSTOMERS.flatMap((row) => row.transitions),
  people: PEOPLE,
};
const ALL: Scope = { kind: 'all' };
/** Seeding the demo data takes seconds, more under coverage on a busy machine. */
const SEEDING = 60_000;
const golden = (id: string) => SNAPSHOT_GOLDEN_CASES.find((c) => c.id === id)!;
const n4ToN1 = ({ N4, N3, N2, N1 }: Record<'N4' | 'N3' | 'N2' | 'N1', number>) => ({
  N4,
  N3,
  N2,
  N1,
});

describe('stageBlock — chart of week 11/01 – 17/01 (golden S10–S13)', () => {
  const block = stageBlock(DATA, CHART_GOLDEN_PERIOD, ALL, SNAPSHOT_TODAY);
  const { chart } = block;

  it('draws one chart of seven columns, Monday to Sunday', () => {
    expect(chart.columns.map((column) => column.label)).toEqual([
      'T2 11',
      'T3 12',
      'T4 13',
      'T5 14',
      'T6 15',
      'T7 16',
      'CN 17',
    ]);
  });

  it('gives each column the snapshot at the end of its day, after today none', () => {
    const values = chart.columns.map((column) => column.values);
    expect(values.slice(0, 3)).toEqual(CHART_GOLDEN_CASES.slice(0, 3).map((c) => c.expected));
    expect(values.slice(3)).toEqual([null, null, null, null]);
  });

  it('marks today and titles each column with the day it was taken', () => {
    expect(chart.columns.map((column) => column.today)).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(chart.columns[2]!.title).toBe('13/01/2027 · cuối ngày');
  });

  it('shows in the four tiles the last column drawn, taken today', () => {
    expect(block.tiles).toEqual(CHART_GOLDEN_CASES[2]!.expected);
    expect(block.note).toBe('ảnh chụp cuối ngày 13/01/2027 (hôm nay)');
  });
});

describe('stageBlock', () => {
  const january = periodOf('month', SNAPSHOT_TODAY);

  it('fills the tiles with the snapshot of the period, its last drawn column (S03)', () => {
    const block = stageBlock(DATA, january, ALL, SNAPSHOT_TODAY);
    const columns = block.chart.columns;
    const lastDrawn = columns.findLast((column) => column.values !== null)!;

    expect(block.tiles).toEqual(n4ToN1(golden('S03').expected));
    expect(lastDrawn.values).toEqual(block.tiles);
    expect(columns).toHaveLength(31);
    expect(columns.filter((column) => column.values === null)).toHaveLength(31 - 13);
  });

  it('takes a period that has ended at its last day, not today (S01)', () => {
    const december = periodOf('month', calendarDate(2026, 12, 1));
    const block = stageBlock(DATA, december, ALL, SNAPSHOT_TODAY);

    expect(block.tiles).toEqual(n4ToN1(golden('S01').expected));
    expect(block.note).toBe('ảnh chụp cuối ngày 31/12/2026');
    expect(block.chart.columns.every((column) => column.values !== null)).toBe(true);
  });

  it('draws the chart of the RM picked (S06)', () => {
    const block = stageBlock(DATA, january, { kind: 'rm', rmId: 're-an' }, SNAPSHOT_TODAY);
    expect(block.tiles).toEqual(n4ToN1(golden('S06').expected));
  });

  it('a team picked has its own tiles and its one chart, not every team (S08, S09; G3 đợt c 6)', () => {
    for (const [teamId, id] of [
      ['team-a', 'S08'],
      ['team-b', 'S09'],
    ] as const) {
      const block = stageBlock(DATA, january, { kind: 'team', teamId }, SNAPSHOT_TODAY);
      const expected = n4ToN1(golden(id).expected);
      expect(block.tiles).toEqual(expected);
      expect(block.note).toBe('ảnh chụp cuối ngày 13/01/2027 (hôm nay)');
      expect(block.chart.columns.findLast((column) => column.values !== null)!.values).toEqual(
        expected,
      );
    }
  });

  it('has no numbers before the period starts: tiles "—", every column empty', () => {
    const february = periodOf('month', calendarDate(2027, 2, 1));
    const block = stageBlock(DATA, february, ALL, SNAPSHOT_TODAY);

    expect(block.tiles).toBeNull();
    // The head says so, as mockup tong-quan.html `#blocks` does, in place of the day of a snapshot.
    expect(block.note).toBe('kỳ chưa bắt đầu');
    expect(block.chart.columns).toHaveLength(28);
    expect(block.chart.columns.every((column) => column.values === null)).toBe(true);
  });

  it('names a year by its months and a month by its days', () => {
    const year = stageBlock(DATA, periodOf('year', SNAPSHOT_TODAY), ALL, SNAPSHOT_TODAY);
    const columns = year.chart.columns;
    expect(columns.map((column) => column.label)).toEqual(
      Array.from({ length: 12 }, (_, index) => `T${index + 1}`),
    );
    // The month holding today is taken today; later months stay empty.
    expect(columns[0]).toMatchObject({ title: '13/01/2027 · cuối ngày', today: true });
    expect(columns[0]!.values).toEqual(year.tiles);
    expect(columns[1]!.values).toBeNull();

    const month = stageBlock(DATA, january, ALL, SNAPSHOT_TODAY).chart.columns;
    expect(month.map((column) => column.label).slice(0, 3)).toEqual(['01', '02', '03']);
  });

  it('names a long custom range by its months, a short one by its days', () => {
    const custom = (from: number, to: number) =>
      stageBlock(
        DATA,
        { kind: 'custom', start: calendarDate(2026, from, 15), end: calendarDate(2027, to, 10) },
        ALL,
        SNAPSHOT_TODAY,
      ).chart.columns.map((column) => column.label);

    expect(custom(11, 1)).toEqual(['11/2026', '12/2026', '01/2027']);
    expect(custom(12, 1).slice(0, 2)).toEqual(['15/12', '16/12']);
    expect(custom(12, 1)).toHaveLength(27);
  });

  it('names a month cut to one day of a long custom range by its month, not its day', () => {
    const labels = stageBlock(
      DATA,
      { kind: 'custom', start: calendarDate(2026, 11, 30), end: calendarDate(2027, 3, 1) },
      ALL,
      SNAPSHOT_TODAY,
    ).chart.columns.map((column) => column.label);

    expect(labels).toEqual(['11/2026', '12/2026', '01/2027', '02/2027', '03/2027']);
  });
});

describe('eachMark', () => {
  it('runs the batch once over the marks that have a value, wherever the others are', () => {
    const batches: number[][] = [];
    const results = eachMark([1, null, 3, null, 5], (values) => {
      batches.push([...values]);
      return values.map((value) => value * 10);
    });

    expect(results).toEqual([10, null, 30, null, 50]);
    expect(batches).toEqual([[1, 3, 5]]);
  });

  it('gives every mark null when none has a value, as before the period starts', () => {
    expect(eachMark([null, null], (values) => values.map(String))).toEqual([null, null]);
  });
});

describe('stageBlock on the demo data: each column equals the snapshot of its day alone', () => {
  const TODAY = calendarDate(2026, 9, 15);
  const PERIODS: Readonly<Record<string, Period>> = {
    'Ngày đang chạy': periodOf('day', TODAY),
    'Ngày đã qua': periodOf('day', calendarDate(2026, 9, 10)),
    'Ngày chưa tới': periodOf('day', calendarDate(2026, 9, 20)),
    'Tuần đang chạy': periodOf('week', TODAY),
    'Tuần đã qua': periodOf('week', calendarDate(2026, 9, 1)),
    'Tuần chưa tới': periodOf('week', calendarDate(2026, 9, 28)),
    'Tháng đang chạy': periodOf('month', TODAY),
    'Tháng đã qua': periodOf('month', calendarDate(2026, 8, 1)),
    'Tháng chưa tới': periodOf('month', calendarDate(2026, 10, 1)),
    Năm: periodOf('year', TODAY),
    'Tùy chọn': customPeriod(calendarDate(2026, 7, 15), calendarDate(2026, 10, 14)),
  };

  let data: StageData;
  beforeAll(async () => {
    const db = await openDatabase();
    seedDemoData(db, { anchorDate: TODAY, seed: 1 });
    data = {
      customers: listCustomers(db),
      transitions: listStageTransitions(db),
      people: listPeople(db),
    };
  }, SEEDING);

  it.each(Object.entries(PERIODS))('%s, every scope', (_, period) => {
    const scopes: readonly Scope[] = [
      ALL,
      { kind: 'team', teamId: data.people.find((person) => person.teamId)!.teamId! },
      { kind: 'rm', rmId: data.people.find((person) => person.role === 'RM')!.id },
    ];
    const alone = (scope: Scope) =>
      chartMarks(period).map((mark) => {
        const day = snapshotDate(mark, TODAY);
        return (
          day && n4ToN1(stageSnapshot(data.customers, data.transitions, day, scope, data.people))
        );
      });
    for (const scope of scopes) {
      const block = stageBlock(data, period, scope, TODAY);
      const drawn = block.chart.columns.map((column) => column.values);
      expect(drawn, scope.kind).toEqual(alone(scope));
    }
  });
});
