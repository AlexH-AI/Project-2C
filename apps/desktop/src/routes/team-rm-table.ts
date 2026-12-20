import { useState } from 'react';

/**
 * The cells of a table of teams opening into their RM (mockup components.html 05, `.tbl` of
 * ui2.css), `sides` at the sides of each and `row` above and below a row: headers as written, at
 * the foot of their cell; a hairline under each row; a figure on one line; a name that breaks,
 * even one with no space (DR6-148).
 */
const cellsOf = (sides: string, row: string) => {
  const cell = `border-b border-hairline ${sides}`;
  return {
    head: `${cell} py-2 align-bottom text-xs font-semibold text-fg-3`,
    figure: `${cell} ${row} whitespace-nowrap text-right`,
    name: `${cell} ${row} text-left wrap-anywhere`,
  } as const;
};

/** The two tables of teams and their RM, each with the cells of its screen. */
export const TEAM_RM_CELLS = {
  /**
   * So sánh team of Tổng quan: 12 px at the sides, 7 px under 1 280 px (tong-quan.html
   * `.ov-cmp .tbl th`, @container 1240), so it stays in its card at the narrowest window.
   */
  compare: cellsOf('px-3 max-xl:px-1.75', 'py-2.5'),
  /** The bảng Team → RM of Forecast (forecast.html `tableCard`): 10 px at the sides. */
  forecast: cellsOf('px-2.5', 'py-2'),
};

/** Tổng under a rule of its own, all of it of one weight (mockup `.tbl tr.total td`). */
export const TOTAL = 'border-t-2 border-b-0 border-t-fg-3 font-bold';

/** The teams open after a click on `id`: it opens if closed, closes if open; a new set each time. */
export function toggledTeams(before: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const after = new Set(before);
  if (!after.delete(id)) after.add(id);
  return after;
}

/** The teams open: a click on one opens its RM right under it, a second click closes them. */
export function useOpenTeams() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  return {
    isOpen: (id: string) => open.has(id),
    toggle: (id: string) => setOpen((before) => toggledTeams(before, id)),
  };
}
