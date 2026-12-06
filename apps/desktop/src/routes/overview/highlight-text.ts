import {
  formatDayMonth,
  formatNumber,
  formatPercentage,
  type CalendarDate,
  type Highlight,
  type Money,
  type Period,
  type Person,
  type Team,
} from '@p2c/domain';
import { joinParts, t } from '../../i18n';
import { formatAmountCompact } from '../money-view';
import { comparedText, dayText, percentText as percent, rateText } from './overview-view';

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

/** Đã đạt against the target, as the runway writes it: `1.38 tỷ / 3 tỷ`. */
const against = (achieved: Money, target: Money) =>
  `${formatAmountCompact(achieved)}${t('sep.slash')}${formatAmountCompact(target)}`;

/** `Thứ Bảy 14/11`. */
const dayName = (date: CalendarDate) => dayText(date, formatDayMonth(date));

/** `Sao Mai`, `Sao Mai và Hừng Đông`, `Sao Mai, Hừng Đông và Bình Minh`; Bản tin writes it too. */
export function listed(names: readonly string[]): string {
  const last = names.at(-1) ?? '';
  const list = names.slice(0, -1).join(t('sep.list'));
  return list ? t('highlights.and', { parts: list, name: last }) : last;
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
            // The days as the lead number and the tiles write "so với …".
            range: comparedText(params.previous, view.period, params.wholePrevious),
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
      const names = teamIds.map((id) => nameOf(view.teams, id)).filter(Boolean);
      // By the names left to say: one of several level reads as one team in front.
      const key =
        names.length > 1
          ? 'highlights.lead.level'
          : names.length === 1
            ? 'highlights.lead'
            : 'highlights.lead.unnamed';
      return {
        main: t(key, { team: listed(names), amount: formatAmountCompact(params.revenue) }),
        // No Tỷ lệ chốt for several level, and no share with no Doanh số of the whole: the line
        // may be empty, and the card then writes none.
        sub: joinParts([
          share(params.share),
          teamIds.length === 1 && t('highlights.closeRate', { value: rateText(params.closeRate) }),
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
