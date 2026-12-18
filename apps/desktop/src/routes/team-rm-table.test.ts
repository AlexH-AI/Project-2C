import { describe, expect, it } from 'vitest';
import { TEAM_RM_CELLS, TOTAL } from './team-rm-table';

/** The classes of a cell, in any order. */
const classes = (look: string) => new Set(look.split(/\s+/).filter(Boolean));

/** Each class of `cells` against the classes `main` 579401ce gave it, in any order. */
const expectCells = (cells: Record<string, string>, before: Record<string, string>) =>
  expect(
    Object.fromEntries(Object.entries(cells).map(([key, look]) => [key, classes(look)])),
  ).toEqual(Object.fromEntries(Object.entries(before).map(([key, look]) => [key, classes(look)])));

// Review notes, T-620: So sánh team of Tổng quan and the bảng Team → RM of Forecast share one frame
// of cells, Tổng and teams that open; each keeps the cells it had, so nothing of either moves.
describe('the frame of a table of teams and their RM', () => {
  it('keeps the cells of So sánh team: 12 px at the sides, 7 px under 1 280 px, rows of 10 px', () => {
    const sides = 'border-b border-hairline px-3 max-xl:px-1.75';
    expectCells(TEAM_RM_CELLS.compare, {
      head: `${sides} py-2 align-bottom text-xs font-semibold text-fg-3`,
      figure: `${sides} py-2.5 whitespace-nowrap text-right`,
      name: `${sides} py-2.5 text-left wrap-anywhere`,
    });
  });

  it('keeps the cells of the bảng Team → RM: 10 px at the sides, rows of 8 px', () => {
    const cell = 'border-b border-hairline px-2.5 py-2';
    expectCells(TEAM_RM_CELLS.forecast, {
      head: `${cell} align-bottom text-xs font-semibold text-fg-3`,
      figure: `${cell} text-right whitespace-nowrap`,
      name: `${cell} text-left wrap-anywhere`,
    });
  });

  it('draws Tổng under a rule of its own, all of it of one weight (mockup `.tbl tr.total td`)', () => {
    expect(classes(TOTAL)).toEqual(classes('border-t-2 border-b-0 border-t-fg-3 font-bold'));
  });
});
