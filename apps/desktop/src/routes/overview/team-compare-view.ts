import {
  byName,
  appointmentCountsByScope,
  customPeriod,
  formatNumber,
  formatPeriodValue,
  periodMetricsByScope,
  sumMetrics,
  type CalendarDate,
  type MetricsData,
  type Money,
  type Period,
  type PeriodMetrics,
  type Scope,
  type Team,
} from '@p2c/domain';
import { t } from '../../i18n';
import { teamRms } from '../../shell/scope';
import { countedWindow, rateText } from './overview-view';
import { formatAmountCompact } from '../money-view';

export interface TeamCompareData extends MetricsData {
  readonly teams: readonly Team[];
}

/**
 * A number of the table (mockup components.html 05, tong-quan.html `cmpCard`): a 0, or "—" before
 * the period starts, is fainter (`zero`), Doanh số below 0 red (`negative`); `bar` is the share
 * of the best team, drawn behind Doanh số of a team.
 */
export interface CompareCell {
  readonly text: string;
  readonly look?: 'zero' | 'negative';
  readonly bar?: number;
}

/** One row of So sánh team: a team, one of its RM, or Tổng. */
export interface CompareRow {
  readonly key: string;
  readonly name: string;
  /** Đã gặp over the whole period, as the appointments tile counts it. */
  readonly met: number;
  /** The results up to today (§4.1); null before the period starts. */
  readonly metrics: PeriodMetrics | null;
  /**
   * Đã gặp, Chuyển RF, HĐ nộp, Case size, HĐ phát hành, HĐ hủy, Doanh số, Tỷ lệ chốt, Tỷ lệ hủy
   * (G3 đợt c điểm 9), as shown.
   */
  readonly cells: readonly CompareCell[];
}

export interface CompareTeam extends CompareRow {
  /** The team's RM by name, shown under it when the team is opened. */
  readonly rms: readonly CompareRow[];
}

/**
 * The table closing Tổng quan (spec Phase 4 §4.3; mockup tong-quan.html `cmpCard`): So sánh team
 * for everyone, the RM of the team for the scope of one team.
 */
export interface TeamCompareView {
  readonly title: string;
  /** Beside the title, at its far end: what a press does, or how many RM and their TL. */
  readonly hint: string;
  /** Over the column of names: Team, or RM. */
  readonly head: string;
  /** The days the results are counted over; null before the period starts. */
  readonly range: string | null;
  /** Every team by name; none at the scope of one team. */
  readonly teams: readonly CompareTeam[];
  /** The RM of the team picked, by name; none for everyone. */
  readonly rms: readonly CompareRow[];
  readonly total: CompareRow;
}

const faint = (text: string, value: number): CompareCell =>
  value === 0 ? { text, look: 'zero' } : { text };
const count = (value: number) => faint(formatNumber(value), value);
const amount = (value: Money) => faint(formatAmountCompact(value), value);

/** `best`: Doanh số of the best team, for the bar of a team row; 0 for a row without one. */
function cells(met: number, metrics: PeriodMetrics | null, best: Money): CompareCell[] {
  if (!metrics) {
    return [count(met), ...Array<CompareCell>(8).fill({ text: t('overview.none'), look: 'zero' })];
  }
  const { revenue } = metrics;
  const sold: CompareCell =
    revenue < 0
      ? { text: formatAmountCompact(revenue), look: 'negative' }
      : best > 0 && revenue > 0
        ? { text: formatAmountCompact(revenue), bar: revenue / best }
        : amount(revenue);
  return [
    count(met),
    count(metrics.rfCount),
    count(metrics.submittedCount),
    amount(metrics.caseSize),
    count(metrics.issuedCount),
    count(metrics.cancelledCount),
    sold,
    { text: rateText(metrics.closeRate) },
    { text: rateText(metrics.cancelRate) },
  ];
}

const row = (key: string, name: string, met: number, metrics: PeriodMetrics | null, best = 0) => ({
  key,
  name,
  met,
  metrics,
  cells: cells(met, metrics, best),
});

/**
 * Counts and money add up; the close rate of a sum is Σ issued ÷ Σ RF (§4.1, G09–G11), the cancel
 * rate Σ cancelled ÷ Σ issued (`sumMetrics`, golden G30, G31). Whether there are results comes
 * from the period, so no teams still sum to 0 once it has started.
 */
function sum(rows: readonly CompareRow[], counted: boolean): Pick<CompareRow, 'met' | 'metrics'> {
  const met = rows.reduce((total, { met }) => total + met, 0);
  if (!counted) return { met, metrics: null };
  return { met, metrics: sumMetrics(rows.flatMap(({ metrics }) => (metrics ? [metrics] : []))) };
}

/**
 * Every team by name with its RM by name, and Tổng, for `period` viewed on `today` (spec Phase 4
 * §4.1, §4.3); at the scope of one team, its RM by name and the team as Tổng. Results count up to
 * today; Đã gặp counts the whole period, like the tile. Null for an RM: no table.
 */
export function teamCompare(
  data: TeamCompareData,
  period: Period,
  today: CalendarDate,
  scope: Scope,
): TeamCompareView | null {
  if (scope.kind === 'rm') return null;
  const counted = countedWindow(period, today);
  // Each record is grouped by RM once; every team and RM row then adds up its RM (DR-20).
  const counts = appointmentCountsByScope(data.appointments, period, data.people, today);
  const metrics = counted && periodMetricsByScope(data, counted);
  const figures = (scope: Scope) => ({
    met: counts(scope).met,
    metrics: metrics && metrics(scope),
  });

  const rmRows = (teamId: string) =>
    teamRms(data.people, teamId).map((rm) => {
      const shown = figures({ kind: 'rm', rmId: rm.id });
      return row(rm.id, rm.name, shown.met, shown.metrics);
    });
  const range = counted && formatPeriodValue(customPeriod(counted.start, counted.end));
  const totalRow = (of: Pick<CompareRow, 'met' | 'metrics'>) =>
    row('total', t('overview.compare.total'), of.met, of.metrics);

  if (scope.kind === 'team') {
    const rms = rmRows(scope.teamId);
    const leads = data.people.filter(
      (person) => person.role === 'TL' && person.teamId === scope.teamId,
    );
    const name = leads.map((lead) => lead.name).join(t('sep.list'));
    return {
      title: t('overview.compare.rmTitle', {
        team: data.teams.find((team) => team.id === scope.teamId)?.name ?? '',
      }),
      hint: leads.length
        ? t('overview.compare.rmHintTl', { count: rms.length, name })
        : t('overview.compare.rmHint', { count: rms.length }),
      head: t('overview.compare.rm'),
      range,
      teams: [],
      rms,
      total: totalRow(figures(scope)),
    };
  }

  const listed = [...data.teams]
    .sort((a, b) => byName(a.name, b.name))
    .map((team) => ({ team, ...figures({ kind: 'team', teamId: team.id }) }));
  const best = Math.max(0, ...listed.map(({ metrics }) => (metrics ? metrics.revenue : 0)));
  const teams = listed.map(({ team, met, metrics }): CompareTeam => ({
    ...row(team.id, team.name, met, metrics, best),
    rms: rmRows(team.id),
  }));
  return {
    title: t('overview.compare.title'),
    hint: t('overview.compare.hint'),
    head: t('overview.compare.team'),
    range,
    teams,
    rms: [],
    total: totalRow(sum(teams, counted !== null)),
  };
}
