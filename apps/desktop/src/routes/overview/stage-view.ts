import {
  compareDates,
  firstRecord,
  formatDate,
  formatDayMonth,
  formatNumber,
  openingDate,
  stageMovesUp,
  stageSnapshotSeries,
  type CalendarDate,
  type MetricsData,
  type Period,
  type Scope,
  type StageCounts,
  type StageMovesUp,
  type StageMoveUp,
} from '@p2c/domain';
import { t } from '../../i18n';
import { countedWindow, delta, percentText } from './overview-view';

/** The four open stages Tổng quan shows, as its bar and its table run (spec Phase 4 §2.7). */
export const OPEN_STAGES = ['N4', 'N3', 'N2', 'N1'] as const;
export type OpenStage = (typeof OPEN_STAGES)[number];

/** Where a customer moves up to, one column of the table each. */
const TARGETS = ['N3', 'N2', 'N1'] as const;

export type StageData = Pick<
  MetricsData,
  'appointments' | 'policies' | 'transitions' | 'people'
> & {
  readonly customers: Parameters<typeof stageSnapshotSeries>[0];
};

/** A part of the bar: the customers of a stage and their share of the open ones, `26.2%`. */
export interface StagePart {
  readonly stage: OpenStage;
  readonly customers: number;
  readonly share: string;
}

/** How many times customers of a stage moved up to `to` in the period. */
export interface StageMove {
  readonly to: (typeof TARGETS)[number];
  /** Null before the period starts ("—"). */
  readonly times: number | null;
}

export interface StageRow {
  readonly stage: OpenStage;
  /** Null before the period starts ("—"). */
  readonly customers: number | null;
  /** ▲ ▼ = against the end of the day before the period; "—" when not compared. */
  readonly change: string;
  /** Under N3, N2 and N1; null where there is no such move up to show. */
  readonly moves: readonly (StageMove | null)[];
}

/** Khách hàng theo nhóm of Tổng quan (mockup tong-quan.html `#blocks`). */
export interface StageBlockView {
  /** "ảnh chụp cuối ngày …" beside the heading; "kỳ chưa bắt đầu" before the period starts. */
  readonly note: string;
  readonly started: boolean;
  /** The open customers, all four stages; null before the period starts ("—"). */
  readonly total: number | null;
  /** The change of the total; null when not compared. */
  readonly change: string | null;
  /** What it is compared with, or why it is not; null before the period starts. */
  readonly compared: string | null;
  /** The bar, N4 first; a stage with no customer has no part. */
  readonly parts: readonly StagePart[];
  readonly rows: readonly StageRow[];
}

const totalOf = (counts: StageCounts) => OPEN_STAGES.reduce((sum, stage) => sum + counts[stage], 0);

/** Whether the table names the move even with none: every one but N4 → N1 (Owner 26/12/2026). */
const alwaysNamed = (move: StageMoveUp) => move !== 'N4>N1';

/** The moves up of `stage` under each of `TARGETS`; `moves` null before the period starts. */
function movesOf(stage: OpenStage, moves: StageMovesUp | null): (StageMove | null)[] {
  return TARGETS.map((to) => {
    if (OPEN_STAGES.indexOf(to) <= OPEN_STAGES.indexOf(stage)) return null;
    const move = `${stage}>${to}` as StageMoveUp;
    const times = moves && moves[move];
    return times || alwaysNamed(move) ? { to, times } : null;
  });
}

/** The day compared with, its year only when the period starts in another one. */
const comparedDay = (day: CalendarDate, period: Period): string =>
  day.year === period.start.year ? formatDayMonth(day) : formatDate(day);

/**
 * Customers by stage for `period` viewed on `today` (spec Phase 4 §2): the snapshot at its mốc, its
 * change against the end of the day before the period, and the moves up in it, for everyone, the
 * team or the RM picked.
 */
export function stageBlock(
  data: StageData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): StageBlockView {
  const counted = countedWindow(period, today);
  if (!counted) {
    return {
      note: t('overview.stages.notStartedNote'),
      started: false,
      total: null,
      change: null,
      compared: null,
      parts: [],
      rows: OPEN_STAGES.map((stage) => ({
        stage,
        customers: null,
        change: t('overview.none'),
        moves: movesOf(stage, null),
      })),
    };
  }
  const { customers, transitions, people } = data;
  const date = counted.end;
  const opening = openingDate(period, firstRecord(data));
  const counts = stageSnapshotSeries(
    customers,
    transitions,
    people,
  )(opening ? [opening, date] : [date], scope);
  const now = counts.at(-1)!;
  const before = opening && counts[0]!;
  const moves = stageMovesUp(customers, transitions, counted, scope, people);
  const total = totalOf(now);
  const change = (amount: number) => delta(amount, formatNumber).text;
  return {
    note: t(
      compareDates(date, today) === 0 ? 'overview.stages.takenToday' : 'overview.stages.taken',
      {
        date: formatDate(date),
      },
    ),
    started: true,
    total,
    change: before && change(total - totalOf(before)),
    compared: opening
      ? t('overview.stages.compared', { date: comparedDay(opening, period) })
      : t('overview.stages.notCompared'),
    parts: OPEN_STAGES.filter((stage) => now[stage] > 0).map((stage) => ({
      stage,
      customers: now[stage],
      share: percentText((now[stage] / total) * 100),
    })),
    rows: OPEN_STAGES.map((stage) => ({
      stage,
      customers: now[stage],
      change: before ? change(now[stage] - before[stage]) : t('overview.none'),
      moves: movesOf(stage, moves),
    })),
  };
}
