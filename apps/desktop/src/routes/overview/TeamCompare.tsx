import { Fragment, useState } from 'react';
import { t } from '../../i18n';
import { BELOW_ZERO, FOCUS, HEADING, PANEL } from '../classes';
import type { CompareCell, CompareRow, TeamCompareView } from './team-compare-view';

const HEADERS = [
  t('overview.compare.met'),
  t('overview.kpi.rf'),
  t('overview.kpi.submitted'),
  t('overview.kpi.caseSize'),
  t('overview.kpi.issued'),
  t('overview.kpi.cancelled'),
  t('overview.kpi.revenue'),
  t('overview.kpi.closeRate'),
  t('overview.kpi.cancelRate'),
];

// The table of numbers of mockup components.html 05 (`.tbl` of ui2.css): headers as written, a
// hairline under each row, a 0 fainter, Tổng under a rule of its own. Its headers break over lines
// at the foot of their cell, and under 1 280 px each cell keeps 7 px at its sides (tong-quan.html
// `.ov-cmp .tbl th`, @container 1240): so it stays in its card at the narrowest window.
const SIDES = 'px-3 max-xl:px-1.75';
const CELL = `border-b border-hairline ${SIDES} py-2.5`;
const HEAD = `border-b border-hairline ${SIDES} py-2 align-bottom text-xs font-semibold text-fg-3`;
/** A figure stays on one line; a name breaks, even one with no space (DR6-148). */
const FIGURE = `${CELL} relative whitespace-nowrap text-right`;
const NAME = `${CELL} text-left wrap-anywhere`;
/** An RM under its team steps in 38 px, in a narrow window too (ui2.css `.tbl tr.rm td:first-child`). */
const STEP_IN = 'pl-9.5 max-xl:pl-9.5';
const TOTAL = 'border-t-2 border-b-0 border-t-fg-3 font-bold';
/** A 0 fainter; a Doanh số below 0 red, in its pill (`BELOW_ZERO`), as on Forecast and Sổ số. */
const LOOK = { zero: 'text-fg-3', negative: 'text-danger' } as const;
/**
 * On the fill of a team that is open, a 0 is one step lighter, as `row-hover` makes it on a row
 * under the pointer: --text-3 is under 4.5:1 there (review of PR 1664).
 */
const LIT = { ...LOOK, zero: 'text-fg-2' } as const;

function Figure({ cell, look = '', lit }: { cell: CompareCell; look?: string; lit?: boolean }) {
  const rest = 1 - (cell.bar ?? 0);
  return (
    <td className={`${FIGURE} ${cell.look ? (lit ? LIT : LOOK)[cell.look] : ''} ${look}`}>
      {/* Behind Doanh số of a team, its share of the best team's (mockup `.bar`). */}
      {cell.bar !== undefined && (
        <span aria-hidden="true" className="absolute inset-x-2 inset-y-1.5 flex">
          <i className="rounded-control-sm bg-accent-soft" style={{ flex: cell.bar }} />
          <i style={{ flex: rest }} />
        </span>
      )}
      <span className={`relative ${cell.look === 'negative' ? BELOW_ZERO : ''}`}>{cell.text}</span>
    </td>
  );
}

const Figures = ({ row, look, lit }: { row: CompareRow; look?: string; lit?: boolean }) =>
  row.cells.map((cell, index) => <Figure key={HEADERS[index]} cell={cell} look={look} lit={lit} />);

/**
 * The table closing Tổng quan (mockup tong-quan.html `cmpCard`). For everyone, So sánh team: teams
 * by name, a click opens the team's RM right under it and a second click closes them; no sorting
 * by column, to keep each team and its RM together. For one team, its RM by name.
 */
export function TeamCompare({ view, mtd }: { view: TeamCompareView; mtd: boolean }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (teamId: string) =>
    setOpen((before) => {
      const after = new Set(before);
      if (!after.delete(teamId)) after.add(teamId);
      return after;
    });
  // An RM under its team is fainter (ui2.css `.tbl tr.rm td`); the RM of one team are not.
  const rmRow = (rm: CompareRow, inset = '') => (
    <tr key={rm.key} className={`row-hover ${inset && 'text-fg-2'}`}>
      <th scope="row" className={`${NAME} font-normal ${inset}`}>
        {rm.name}
      </th>
      <Figures row={rm} />
    </tr>
  );

  return (
    <section aria-label={view.title} className={PANEL}>
      <div className="flex flex-wrap items-baseline gap-2">
        {/* The name of a team breaks, even one with no space (DR6-148). */}
        <h2 className={`${HEADING} min-w-0 wrap-anywhere`}>{view.title}</h2>
        {view.range && (
          <span className="text-xs text-fg-3 tabular-nums">
            {view.range}
            {mtd && ` ${t('overview.compare.mtd')}`}
          </span>
        )}
        <span className="ml-auto text-xs text-fg-3 tabular-nums">{view.hint}</span>
      </div>
      <table aria-label={view.title} className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {[view.head, ...HEADERS].map((header, index) => (
              <th
                key={header}
                scope="col"
                className={`${HEAD} ${index ? 'text-right' : 'text-left'}`}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {view.teams.map((team) => {
            const expanded = open.has(team.key);
            return (
              <Fragment key={team.key}>
                <tr
                  onClick={() => toggle(team.key)}
                  className={`cursor-pointer font-semibold ${expanded ? 'bg-fill-1' : 'row-hover'}`}
                >
                  <th scope="row" className={`${NAME} font-semibold`}>
                    {/* The arrow by the first line of a name that breaks (DR6-148). */}
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggle(team.key);
                      }}
                      className={`inline-flex cursor-pointer items-baseline rounded-control-sm text-left font-semibold ${FOCUS}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block w-3.5 shrink-0 text-center ${expanded ? 'text-accent' : 'text-fg-3'}`}
                      >
                        {t(expanded ? 'overview.compare.expanded' : 'overview.compare.collapsed')}
                      </span>
                      {team.name}
                    </button>
                  </th>
                  <Figures row={team} lit={expanded} />
                </tr>
                {expanded && team.rms.map((rm) => rmRow(rm, STEP_IN))}
              </Fragment>
            );
          })}
          {view.rms.map((rm) => rmRow(rm))}
          <tr>
            <th scope="row" className={`${NAME} ${TOTAL}`}>
              {view.total.name}
            </th>
            <Figures row={view.total} look={TOTAL} />
          </tr>
        </tbody>
      </table>
    </section>
  );
}
