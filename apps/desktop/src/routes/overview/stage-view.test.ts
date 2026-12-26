import {
  listAppointments,
  listCustomers,
  listPeople,
  listPolicies,
  listStageTransitions,
  openDatabase,
  seedDemoData,
} from '@p2c/db';
import {
  PIPELINE_STAGES,
  calendarDate,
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
  CHANGE_GOLDEN_CASES,
  MOVES_CUSTOMERS,
  MOVES_GOLDEN_CASES,
  SNAPSHOT_CUSTOMERS,
  SNAPSHOT_GOLDEN_CASES,
  SNAPSHOT_TODAY,
  type GoldenCustomerRow,
} from '../../../../../packages/domain/src/golden/stage-snapshot.fixture';
import { setDataCurrency } from '../../i18n/language';
import { stageBlock, type StageBlockView, type StageData } from './stage-view';

// The repository never returns a deleted customer, so the golden deleted rows are dropped here.
const dataOf = (rows: readonly GoldenCustomerRow[]): StageData => ({
  customers: rows.filter((row) => !row.deleted).map((row) => row.customer),
  transitions: rows.flatMap((row) => row.transitions),
  people: PEOPLE,
  appointments: [],
  policies: [],
});
const DATA = dataOf(SNAPSHOT_CUSTOMERS);
const ALL: Scope = { kind: 'all' };
const JANUARY = periodOf('month', SNAPSHOT_TODAY);
/** Seeding the demo data takes seconds, more under coverage on a busy machine. */
const SEEDING = 60_000;

const counts = (block: StageBlockView) => block.rows.map((row) => row.customers);
const golden = (id: string) => {
  const { expected } = SNAPSHOT_GOLDEN_CASES.find((c) => c.id === id)!;
  return PIPELINE_STAGES.map((stage) => expected[stage]);
};

describe('stageBlock — customers of each stage', () => {
  it('shows the snapshot of the period, its total and the share of each stage in it (S03)', () => {
    const block = stageBlock(DATA, JANUARY, ALL, SNAPSHOT_TODAY);

    expect(block.rows.map((row) => row.stage)).toEqual(['N4', 'N3', 'N2', 'N1']);
    expect(counts(block)).toEqual(golden('S03'));
    expect(block.total).toBe(6);
    expect(block.note).toBe('ảnh chụp cuối ngày 13/01/2027 (hôm nay)');
    // 0, 4, 1 and 1 of 6: no part of the bar for N4, one decimal for the others.
    expect(block.parts).toEqual([
      { stage: 'N3', customers: 4, share: '66.7%' },
      { stage: 'N2', customers: 1, share: '16.7%' },
      { stage: 'N1', customers: 1, share: '16.7%' },
    ]);
  });

  // Review of PR 2122: 23 ÷ 80 is 28.75 %, half a tenth, which rounds up (golden so-va-tien-te.md
  // N09); divided first, then multiplied, it was a hair under and read 28.7 %.
  it('rounds a share at half a tenth up', () => {
    const crowd = { N4: 41, N3: 23, N2: 10, N1: 6 };
    const rows = PIPELINE_STAGES.flatMap((stage) =>
      Array.from({ length: crowd[stage] }, (_, index): GoldenCustomerRow => {
        const id = `${stage}-${index}`;
        const date = calendarDate(2027, 1, 4);
        return {
          customer: { id, name: id, rmId: 're-an', stage },
          transitions: [
            { id: `${id}-t1`, customerId: id, from: null, to: stage, date, appointmentId: null },
          ],
          deleted: false,
        };
      }),
    );
    const block = stageBlock(dataOf(rows), JANUARY, ALL, SNAPSHOT_TODAY);
    expect(block.total).toBe(80);
    expect(block.parts.map((part) => part.share)).toEqual(['51.3%', '28.8%', '12.5%', '7.5%']);
  });

  it('takes a period that has ended at its last day, not today (S01)', () => {
    const december = periodOf('month', calendarDate(2026, 12, 1));
    const block = stageBlock(DATA, december, ALL, SNAPSHOT_TODAY);
    expect(counts(block)).toEqual(golden('S01'));
    expect(block.note).toBe('ảnh chụp cuối ngày 31/12/2026');
  });

  it.each([
    [{ kind: 'rm', rmId: 're-an' }, 'S06'],
    [{ kind: 'team', teamId: 'team-a' }, 'S08'],
    [{ kind: 'team', teamId: 'team-b' }, 'S09'],
  ] as const)('counts the scope picked alone (%o, %s)', (scope, id) => {
    expect(counts(stageBlock(DATA, JANUARY, scope, SNAPSHOT_TODAY))).toEqual(golden(id));
  });

  it('a scope with no open customer has zeros and an empty bar', () => {
    const december = periodOf('month', calendarDate(2026, 12, 1));
    const dung: Scope = { kind: 'rm', rmId: 're-dung' };
    const block = stageBlock(DATA, december, dung, SNAPSHOT_TODAY);
    expect(block.total).toBe(0);
    expect(counts(block)).toEqual([0, 0, 0, 0]);
    expect(block.parts).toEqual([]);
  });

  it('has no number before the period starts, "—" for each', () => {
    const february = periodOf('month', calendarDate(2027, 2, 1));
    const block = stageBlock(DATA, february, ALL, SNAPSHOT_TODAY);

    expect(block.note).toBe('kỳ chưa bắt đầu');
    expect(block).toMatchObject({ started: false, total: null, change: null, compared: null });
    expect(block.parts).toEqual([]);
    for (const row of block.rows) {
      expect(row).toMatchObject({ customers: null, change: '—' });
      for (const move of row.moves) if (move) expect(move.times).toBeNull();
    }
    // The moves stay named, so the table keeps its shape.
    expect(block.rows[0]!.moves.map((move) => move?.to ?? null)).toEqual(['N3', 'N2', null]);
  });
});

describe('stageBlock — against the day before the period', () => {
  it.each(CHANGE_GOLDEN_CASES.filter((c) => c.expected))('$id', ({ period, expected }) => {
    const block = stageBlock(DATA, period, ALL, SNAPSHOT_TODAY);
    const text = (change: number) =>
      change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : '=';
    expect(block.rows.map((row) => row.change)).toEqual(
      PIPELINE_STAGES.map((stage) => text(expected![stage])),
    );
    expect(block.change).toBe(
      text(PIPELINE_STAGES.reduce((sum, stage) => sum + expected![stage], 0)),
    );
  });

  it('names that day, its year only when it is another year than the one the period starts in', () => {
    const compared = (period: Period) => stageBlock(DATA, period, ALL, SNAPSHOT_TODAY).compared;
    expect(compared(JANUARY)).toBe('so với cuối ngày 31/12/2026');
    expect(compared(periodOf('week', calendarDate(2027, 1, 4)))).toBe('so với cuối ngày 03/01');
  });

  it('is not compared with a day before the first record of all the data (V03)', () => {
    const december = periodOf('month', calendarDate(2026, 12, 1));
    const block = stageBlock(DATA, december, ALL, SNAPSHOT_TODAY);
    expect(block.change).toBeNull();
    expect(block.compared).toBe('không so: trước kỳ chưa có dữ liệu');
    expect(block.rows.map((row) => row.change)).toEqual(['—', '—', '—', '—']);
    expect(counts(block)).toEqual(golden('S01'));

    // An appointment before the first stage change is a record too: 30/11 has data then.
    const appointments: StageData['appointments'] = [
      {
        id: 'ap-early',
        customerId: 'K-21',
        rmId: 're-an',
        date: calendarDate(2026, 11, 30),
        status: 'MET',
        coordinatorIds: [],
        stageAfter: null,
        expectedCaseSize: null,
        nextStep: null,
        note: '',
      },
    ];
    const early = stageBlock({ ...DATA, appointments }, december, ALL, SNAPSHOT_TODAY);
    expect(early.compared).toBe('so với cuối ngày 30/11');
    expect(early.change).toBe('▲ 4');
  });
});

describe('stageBlock — moves up in the period (golden U01–U08)', () => {
  const data = dataOf([...SNAPSHOT_CUSTOMERS, ...MOVES_CUSTOMERS]);

  it.each(MOVES_GOLDEN_CASES.filter((c) => c.expected))('$id', ({ period, scope, expected }) => {
    const { rows } = stageBlock(data, period, scope, SNAPSHOT_TODAY);
    for (const { stage, moves } of rows) {
      for (const move of moves) {
        if (!move) continue;
        const key = `${stage}>${move.to}` as keyof NonNullable<typeof expected>;
        expect(move.times, key).toBe(expected![key]);
      }
    }
    // N4 → N1 has a place only when there is one; the other five always have theirs, N1 none.
    const named = rows.map(({ moves }) => moves.map((move) => move?.to ?? null));
    expect(named).toEqual([
      ['N3', 'N2', expected!['N4>N1'] ? 'N1' : null],
      [null, 'N2', 'N1'],
      [null, null, 'N1'],
      [null, null, null],
    ]);
  });
});

describe('stageBlock on the demo data', () => {
  const TODAY = calendarDate(2026, 9, 15);
  const PERIODS: Readonly<Record<string, Period>> = {
    'Ngày đang chạy': periodOf('day', TODAY),
    'Tuần đã qua': periodOf('week', calendarDate(2026, 9, 1)),
    'Tháng đang chạy': periodOf('month', TODAY),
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
      appointments: listAppointments(db),
      policies: listPolicies(db),
    };
  }, SEEDING);

  it.each(Object.entries(PERIODS))('%s, every scope: the snapshot of its day', (_, period) => {
    const scopes: readonly Scope[] = [
      ALL,
      { kind: 'team', teamId: data.people.find((person) => person.teamId)!.teamId! },
      { kind: 'rm', rmId: data.people.find((person) => person.role === 'RM')!.id },
    ];
    const day = snapshotDate(period, TODAY)!;
    for (const scope of scopes) {
      const alone = stageSnapshot(data.customers, data.transitions, day, scope, data.people);
      const block = stageBlock(data, period, scope, TODAY);
      expect(counts(block), scope.kind).toEqual(PIPELINE_STAGES.map((stage) => alone[stage]));
      expect(block.total).toBe(PIPELINE_STAGES.reduce((sum, stage) => sum + alone[stage], 0));
    }
  });
});

it('writes the block in English', () => {
  try {
    setDataCurrency('VND', 'en');
    const block = stageBlock(DATA, JANUARY, ALL, SNAPSHOT_TODAY);
    expect(block.note).toBe('snapshot at the end of 13/01/2027 (today)');
    expect(block.compared).toBe('vs. the end of 31/12/2026');
  } finally {
    setDataCurrency('VND', 'vi');
  }
});
