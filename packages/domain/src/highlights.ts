/**
 * "Điểm nhấn" (spec Phase 6 phản hồi §8, "Bộ luật Điểm nhấn"; approved at G2 on 13/11/2026): the
 * few sentences the app writes from the numbers of the period and góc nhìn on screen, by seven
 * fixed rules and no AI. This gives the rules that match, in the order of the table and four at
 * most, each with its numbers and where a click on it leads; the words are the interface's.
 */
import { appointmentCountsByScope } from './appointment-counts';
import { comparisonWindows, metricDeltas, previousWithData } from './compare';
import { forecast, forecastWeek, monthProgress, scopeTarget } from './forecast';
import type { ForecastAppointment, MonthProgressData } from './forecast';
import type { Scope, StageTransition } from './model';
import { addMoney } from './money';
import type { Money } from './money';
import { compareDates, customPeriod } from './period';
import type { CalendarDate, Period } from './period';
import { closeRatePercent, periodMetrics, periodMetricsByScope } from './stats';
import type { PeriodMetrics, Rate } from './stats';

/** The row of the table: its place is its priority. */
export type HighlightRule = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Đỏ, cam, champagne, xanh dương, xanh lá, as the column "Luật" names them. */
export type HighlightTone = 'danger' | 'warn' | 'accent' | 'info' | 'ok';

/**
 * Where a click leads (column "Bấm tới"), at the period and góc nhìn on screen: Báo cáo, the list
 * of HĐ hủy · Lịch hẹn, "Chưa ghi kết quả" · Forecast, the list of lịch thiếu case size · Forecast,
 * the đường băng of the month · Báo cáo, Bản tin of that month · Forecast, Tuần này · Báo cáo, the
 * table by team.
 */
export type HighlightTarget =
  | 'cancelledPolicies'
  | 'unrecordedAppointments'
  | 'forecastMissing'
  | 'forecastMonth'
  | 'monthBulletin'
  | 'forecastWeek'
  | 'teamReport';

/** The numbers of a sentence, as the screen shows them: money and rates unrounded. */
export type HighlightParams =
  | {
      /** Luật 1, 7. `points` is the change, below 0 for a fall. */
      readonly kind: 'cancelRate';
      readonly rate: Rate;
      readonly points: number;
      readonly cancelled: number;
      readonly issued: number;
      /** The days compared with: the whole period before when the one on screen is over. */
      readonly previous: Period;
      readonly wholePrevious: boolean;
      readonly previousRate: Rate;
    }
  /** Luật 1, the variant: Tỷ lệ hủy is "—". */
  | { readonly kind: 'cancelledOnly'; readonly cancelled: number; readonly revenue: Money }
  | {
      /** Luật 2. `top`: the three teams (the whole) or RM (a team) with most, none for an RM. */
      readonly kind: 'unrecorded';
      readonly count: number;
      readonly by: 'team' | 'rm' | null;
      readonly top: readonly { readonly id: string; readonly count: number }[];
    }
  /** Luật 3. `nextWeek`: hôm nay is a Sunday, Forecast tuần is the week after. */
  | { readonly kind: 'missingCaseSize'; readonly count: number; readonly nextWeek: boolean }
  | {
      /** Luật 4, a month in progress below its target. `gap`: về đích − target. */
      readonly kind: 'targetProgress';
      readonly achieved: Money;
      readonly target: Money;
      readonly percent: number;
      readonly landing: Money;
      readonly gap: Money;
    }
  | {
      /** Luật 4, a month in progress at its target, or `over` it. */
      readonly kind: 'targetReached';
      readonly achieved: Money;
      readonly target: Money;
      readonly over: boolean;
      readonly landing: Money;
    }
  | {
      /** Luật 4, a month over. `gap`: đã đạt − target. */
      readonly kind: 'targetResult';
      readonly achieved: Money;
      readonly target: Money;
      readonly percent: number;
      readonly gap: Money;
    }
  | {
      /** Luật 5. `count`: the lịch mang số of `week`, as Forecast counts "lịch có case size". */
      readonly kind: 'weekForecast';
      readonly expected: Money;
      readonly count: number;
      readonly week: Period;
      readonly nextWeek: boolean;
    }
  | {
      /** Luật 6, the whole. `share`: of the Doanh số of the whole, in percent; null with none. */
      readonly kind: 'teamLead';
      readonly teamIds: readonly string[];
      readonly revenue: Money;
      readonly share: number | null;
      /** Of the one team in front; null too when several are level. */
      readonly closeRate: Rate | null;
    }
  | {
      /** Luật 6, a team. */
      readonly kind: 'teamRank';
      readonly teamId: string;
      readonly rank: number;
      readonly teams: number;
      readonly revenue: Money;
      readonly share: number | null;
    };

export interface Highlight {
  readonly rule: HighlightRule;
  readonly tone: HighlightTone;
  readonly target: HighlightTarget;
  readonly params: HighlightParams;
}

/** The live records, as the repository lists them, and the KPI tháng (`MonthProgressData`). */
export interface HighlightsData extends MonthProgressData<ForecastAppointment> {
  readonly transitions: readonly StageTransition[];
}

/** "Số câu tối đa: 4" (Luật chung). */
const MAX_HIGHLIGHTS = 4;

/** A change of Tỷ lệ hủy is said from 1 điểm %, as written: to one decimal (điều kiện biên a). */
const isSaid = (points: number): boolean => Math.round(Math.abs(points) * 10) >= 10;

/** A share in percent, never below 0: a Doanh số of 0 or less is 0% of its target (b). */
const percentOf = (part: Money, whole: Money): number =>
  Math.max(0, closeRatePercent({ numerator: part, denominator: whole }));

/** Luật 1 or 7: Tỷ lệ hủy against the period before, or the variant with no policy issued. */
function cancelHighlight(
  data: HighlightsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
  over: boolean,
  current: PeriodMetrics,
): Highlight | null {
  const { cancelledCount: cancelled, issuedCount: issued, cancelRate: rate } = current;
  const target = 'cancelledPolicies';
  if (cancelled > 0 && issued === 0) {
    const params = { kind: 'cancelledOnly', cancelled, revenue: current.revenue } as const;
    return { rule: 1, tone: 'danger', target, params };
  }
  if (!rate) return null;
  const previous = previousWithData(data, comparisonWindows(period, today));
  if (!previous) return null;
  const before = periodMetrics(data, previous, scope);
  const points = metricDeltas(current, before).cancelRatePoints;
  if (!before.cancelRate || points === null || !isSaid(points)) return null;
  const params = {
    kind: 'cancelRate',
    rate,
    points,
    cancelled,
    issued,
    previous,
    wholePrevious: over,
    previousRate: before.cancelRate,
  } as const;
  return points > 0
    ? { rule: 1, tone: 'danger', target, params }
    : { rule: 7, tone: 'ok', target, params };
}

/** Luật 2: "Chưa ghi kết quả" of the whole period on screen, and who has most of them. */
function unrecordedHighlight(
  data: HighlightsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): Highlight | null {
  const countsOf = appointmentCountsByScope(data.appointments, period, data.people, today);
  const count = countsOf(scope).unrecorded;
  if (count === 0) return null;
  const by = scope.kind === 'all' ? 'team' : scope.kind === 'team' ? 'rm' : null;
  const ids =
    scope.kind === 'all'
      ? data.teams.map((team) => team.id)
      : scope.kind === 'team'
        ? data.people.filter((one) => one.teamId === scope.teamId).map((one) => one.id)
        : [];
  // Those level keep the order of the lists.
  const top = ids
    .map((id) => {
      const part: Scope = by === 'team' ? { kind: 'team', teamId: id } : { kind: 'rm', rmId: id };
      return { id, count: countsOf(part).unrecorded };
    })
    .filter((part) => part.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  return {
    rule: 2,
    tone: 'warn',
    target: 'unrecordedAppointments',
    params: { kind: 'unrecorded', count, by, top },
  };
}

/** Luật 4: the month against its KPI tháng: in progress by `monthProgress`, over as a result. */
function targetHighlight(
  data: HighlightsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
  over: boolean,
  current: PeriodMetrics,
): Highlight | null {
  if (period.kind !== 'month') return null;
  if (over) {
    const target = scopeTarget(data, scope, period.start);
    if (target === null) return null;
    const achieved = current.revenue;
    const gap = addMoney(achieved, -target);
    return {
      rule: 4,
      tone: gap >= 0 ? 'ok' : 'accent',
      target: 'monthBulletin',
      params: { kind: 'targetResult', achieved, target, percent: percentOf(achieved, target), gap },
    };
  }
  // `monthProgress` gives a KPI and its gap together: neither is null past this line.
  const { achieved, target, landing, gap } = monthProgress(data, today)(scope);
  if (target === null || gap === null) return null;
  const params: HighlightParams =
    achieved >= target
      ? { kind: 'targetReached', achieved, target, over: achieved > target, landing }
      : {
          kind: 'targetProgress',
          achieved,
          target,
          percent: percentOf(achieved, target),
          landing,
          gap: gap.kind === 'short' ? -gap.amount : gap.amount,
        };
  const tone = achieved >= target ? 'ok' : 'accent';
  return { rule: 4, tone, target: 'forecastMonth', params };
}

/** Where the teams stand by Doanh số: those level in front of the whole, or the rank of a team. */
export type TeamStanding =
  | { readonly kind: 'lead'; readonly teamIds: readonly string[]; readonly revenue: Money }
  | {
      readonly kind: 'rank';
      readonly teamId: string;
      readonly rank: number;
      readonly teams: number;
      readonly revenue: Money;
    };

/**
 * Luật 6 without its words, shared by Điểm nhấn and the lead of Bản tin: for the whole, the teams
 * in front by Doanh số when it is above 0; for a team, its rank once any team has a Doanh số; none
 * for an RM, with fewer than two teams, or for a team that is gone.
 */
export function teamStanding(
  teams: readonly { readonly id: string }[],
  scope: Scope,
  metricsOf: (scope: Scope) => PeriodMetrics,
): TeamStanding | null {
  if (scope.kind === 'rm' || teams.length < 2) return null;
  const revenues = teams.map((team) => ({
    id: team.id,
    revenue: metricsOf({ kind: 'team', teamId: team.id }).revenue,
  }));
  if (scope.kind === 'team') {
    const revenue = revenues.find((team) => team.id === scope.teamId)?.revenue;
    if (revenue === undefined || revenues.every((team) => team.revenue === 0)) return null;
    const rank = 1 + revenues.filter((team) => team.revenue > revenue).length;
    return { kind: 'rank', teamId: scope.teamId, rank, teams: revenues.length, revenue };
  }
  const revenue = Math.max(...revenues.map((team) => team.revenue));
  if (revenue <= 0) return null;
  const teamIds = revenues.filter((team) => team.revenue === revenue).map((team) => team.id);
  return { kind: 'lead', teamIds, revenue };
}

/** Luật 6: the team in front (the whole) or the rank of the team on screen, by Doanh số. */
function teamHighlight(
  data: HighlightsData,
  scope: Scope,
  metricsOf: (scope: Scope) => PeriodMetrics,
): Highlight | null {
  const standing = teamStanding(data.teams, scope, metricsOf);
  if (!standing) return null;
  const total = metricsOf({ kind: 'all' }).revenue;
  const { revenue } = standing;
  const share = total > 0 && revenue > 0 ? percentOf(revenue, total) : null;
  const of = (params: HighlightParams): Highlight => ({
    rule: 6,
    tone: 'accent',
    target: 'teamReport',
    params,
  });
  if (standing.kind === 'rank') {
    const { teamId, rank, teams } = standing;
    return of({ kind: 'teamRank', teamId, rank, teams, revenue, share });
  }
  const { teamIds } = standing;
  // Tỷ lệ chốt of the one team in front; none when several are level.
  const closeRate =
    teamIds.length === 1 ? metricsOf({ kind: 'team', teamId: teamIds[0]! }).closeRate : null;
  return of({ kind: 'teamLead', teamIds, revenue, share, closeRate });
}

/**
 * The Điểm nhấn of `period` and `scope` viewed on `today`: the rules that match, by their place in
 * the table, four at most. An empty list when none matches: the card keeps its place
 * with one line. Null for a period not started, which has no sentence at all.
 *
 * The numbers are those of the screens: the metrics up to `today` (`periodMetrics`), against the
 * window of "so với kỳ trước" (`previousWithData`: none for Tùy chọn or before `firstRecord`, so
 * luật 1 and 7 only run as the variant); "Chưa ghi kết quả" of the whole period (`appointmentCounts`); Forecast tuần and
 * its lịch thiếu case size (`forecast`, the count "Lưu ý" shows); the month against its KPI
 * (`monthProgress`, `scopeTarget`). A period over has no rule about what is ahead: luật 3, 5 and
 * the về đích of luật 4 are for one in progress.
 */
export function highlights(
  data: HighlightsData,
  period: Period,
  scope: Scope,
  today: CalendarDate,
): Highlight[] | null {
  if (compareDates(today, period.start) < 0) return null;
  const over = compareDates(today, period.end) > 0;
  const metricsOf = periodMetricsByScope(data, over ? period : customPeriod(period.start, today));
  const current = metricsOf(scope);
  const cancel = cancelHighlight(data, period, scope, today, over, current);
  const week = forecastWeek(today);
  const nextWeek = compareDates(week.start, today) > 0;
  const ahead = over ? null : forecast(data, today)(week, scope);
  const missing = ahead?.missing.length ?? 0;
  const list: (Highlight | null | false)[] = [
    cancel?.rule === 1 && cancel,
    unrecordedHighlight(data, period, scope, today),
    missing > 0 && {
      rule: 3,
      tone: 'warn',
      target: 'forecastMissing',
      params: { kind: 'missingCaseSize', count: missing, nextWeek },
    },
    targetHighlight(data, period, scope, today, over, current),
    ahead !== null &&
      ahead.expected > 0 && {
        rule: 5,
        tone: 'info',
        target: 'forecastWeek',
        params: {
          kind: 'weekForecast',
          expected: ahead.expected,
          count: ahead.carrying.length,
          week,
          nextWeek,
        },
      },
    teamHighlight(data, scope, metricsOf),
    cancel?.rule === 7 && cancel,
  ];
  return list.filter((one): one is Highlight => !!one).slice(0, MAX_HIGHLIGHTS);
}
