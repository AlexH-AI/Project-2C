import {
  compareDates,
  formatDayMonth,
  formatNumber,
  formatPercentage,
  formatPeriodValue,
  weekdayOf,
  type CalendarDate,
  type Highlight,
  type Money,
  type Period,
  type Person,
  type Team,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { formatAmountCompact } from '../money-view';
import { rateText } from './overview-view';

/** The period on screen, and the teams and people a sentence names. */
export interface HighlightView {
  readonly period: Period;
  readonly teams: readonly Pick<Team, 'id' | 'name'>[];
  readonly people: readonly Pick<Person, 'id' | 'name'>[];
}

/** A sentence of Điểm nhấn (mockup tong-quan.html `#highlights`): its line, and the one under it. */
export interface HighlightText {
  readonly main: string;
  readonly sub: string;
}

/** The one line of the card when no rule matches (spec Phase 6 §8, "Luật chung"). */
export const noHighlightText = (): string => t('highlights.none');

const percent = (value: number) => `${formatPercentage(value)}${t('overview.percentUnit')}`;

/** Đã đạt against the target, as the runway writes it: `1.38 tỷ / 3 tỷ`. */
const against = (achieved: Money, target: Money) =>
  `${formatAmountCompact(achieved)}${t('sep.slash')}${formatAmountCompact(target)}`;

/** `Thứ Bảy 14/11`. */
const dayName = (date: CalendarDate) =>
  `${t(`weekdayLong.${weekdayOf(date)}`)} ${formatDayMonth(date)}`;

/** `Sao Mai`, `Sao Mai và Hừng Đông`, `Sao Mai, Hừng Đông và Bình Minh`. */
function listed(names: readonly string[]): string {
  const last = names.at(-1) ?? '';
  const list = names.slice(0, -1).join(t('sep.list'));
  return list ? t('highlights.and', { parts: list, name: last }) : last;
}

/**
 * The days Tỷ lệ hủy is compared with: the whole period before by its name (`cả Tháng 09/2026`),
 * else the days themselves, their year only when it is not that of the period on screen, as the
 * tiles write "so với …".
 */
function beforeText(previous: Period, whole: boolean, period: Period): string {
  if (whole) {
    const value = formatPeriodValue(previous);
    const name =
      previous.kind === 'month'
        ? t('period.monthLabel', { value })
        : previous.kind === 'year'
          ? t('period.yearLabel', { value })
          : previous.kind === 'week'
            ? t('highlights.weekName', { value })
            : value;
    return t('highlights.cancelRate.whole', { period: name });
  }
  const { start, end } = previous;
  if (start.year !== period.start.year || end.year !== period.start.year) {
    return formatPeriodValue(previous);
  }
  if (compareDates(start, end) === 0) return formatDayMonth(start);
  return t('sep.range', { from: formatDayMonth(start), to: formatDayMonth(end) });
}

/**
 * The words of one Điểm nhấn (D7; the table of spec Phase 6 §8): the numbers as the screen writes
 * them (ADR-0018), teams and RM by name, never a customer's. A team or RM that is gone leaves its
 * name empty, as `scopeName` does: luật 2 does not list it, luật 6 has a sentence with no name.
 */
export function highlightText({ params }: Highlight, view: HighlightView): HighlightText {
  const nameOf = (list: HighlightView['teams'], id: string) =>
    list.find((one) => one.id === id)?.name ?? '';
  const share = (value: number | null) =>
    value !== null && t('highlights.share', { value: percent(value) });
  switch (params.kind) {
    case 'cancelRate': {
      const { cancelled, issued, points } = params;
      return {
        main: t(`highlights.cancelRate.${points > 0 ? 'up' : 'down'}`, {
          value: rateText(params.rate),
          diff: formatPercentage(Math.abs(points)),
        }),
        sub: joinParts([
          t('overview.formula.cancelRate', {
            cancelled: formatNumber(cancelled),
            issued: formatNumber(issued),
          }),
          t('highlights.cancelRate.before', {
            range: beforeText(params.previous, params.wholePrevious, view.period),
            value: rateText(params.previousRate),
          }),
        ]),
      };
    }
    case 'cancelledOnly':
      return {
        main: t('highlights.cancelledOnly', { count: params.cancelled }),
        sub: joinParts([
          t('highlights.cancelledOnly.rate'),
          t('highlights.revenue', { amount: formatAmountCompact(params.revenue) }),
        ]),
      };
    case 'unrecorded': {
      const names = params.by === 'team' ? view.teams : view.people;
      const top = params.top
        .filter(({ id }) => nameOf(names, id) !== '')
        .map(({ id, count }) => t('highlights.unrecorded.top', { name: nameOf(names, id), count }));
      return {
        main: t('highlights.unrecorded', { count: params.count }),
        sub: top.length > 0 ? joinParts(top) : t('highlights.unrecorded.todo'),
      };
    }
    case 'missingCaseSize':
      return {
        main: t(params.nextWeek ? 'highlights.missing.nextWeek' : 'highlights.missing', {
          count: params.count,
        }),
        sub: joinParts([t('highlights.missing.out'), t('highlights.missing.todo')]),
      };
    case 'targetProgress': {
      const { gap } = params;
      const landing = t('highlights.target.landing', {
        amount: formatAmountCompact(params.landing),
      });
      const left =
        gap !== 0 &&
        t(gap > 0 ? 'forecast.gap.over' : 'forecast.gap.short', {
          amount: formatAmountCompact(Math.abs(gap)),
        });
      return {
        main: t('highlights.target.progress', { value: percent(params.percent) }),
        sub: joinParts([
          against(params.achieved, params.target),
          [landing, left].filter(Boolean).join(t('sep.list')),
        ]),
      };
    }
    case 'targetReached':
      return {
        main: t(params.over ? 'highlights.target.over' : 'highlights.target.met', {
          amount: against(params.achieved, params.target),
        }),
        sub: t('highlights.target.landingOnly', { amount: formatAmountCompact(params.landing) }),
      };
    case 'targetResult': {
      const { gap } = params;
      return {
        main: t('highlights.target.progress', { value: percent(params.percent) }),
        sub: joinParts([
          against(params.achieved, params.target),
          gap !== 0 &&
            t(gap > 0 ? 'forecast.gap.over' : 'highlights.target.short', {
              amount: formatAmountCompact(Math.abs(gap)),
            }),
        ]),
      };
    }
    case 'weekForecast': {
      const { week, nextWeek, count } = params;
      const amount = formatAmountCompact(params.expected);
      const to = dayName(week.end);
      return nextWeek
        ? {
            main: t('highlights.forecast.nextWeek', { amount }),
            sub: t('highlights.forecast.nextWeek.days', { count, from: dayName(week.start), to }),
          }
        : {
            main: t('highlights.forecast', { amount }),
            sub: t('highlights.forecast.days', { count, to }),
          };
    }
    case 'teamLead': {
      const { teamIds } = params;
      const level = teamIds.length > 1;
      const team = listed(teamIds.map((id) => nameOf(view.teams, id)).filter(Boolean));
      const named = level ? 'highlights.lead.level' : 'highlights.lead';
      return {
        main: t(team ? named : 'highlights.lead.unnamed', {
          team,
          amount: formatAmountCompact(params.revenue),
        }),
        sub: joinParts([
          share(params.share),
          !level && t('highlights.closeRate', { value: rateText(params.closeRate) }),
        ]),
      };
    }
    case 'teamRank': {
      const team = nameOf(view.teams, params.teamId);
      return {
        main: t(team ? 'highlights.rank' : 'highlights.rank.unnamed', {
          team,
          number: params.rank,
          teams: params.teams,
        }),
        sub: joinParts([formatAmountCompact(params.revenue), share(params.share)]),
      };
    }
  }
}
