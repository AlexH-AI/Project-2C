import { useState, type ReactNode } from 'react';
import { FOCUS } from './classes';

/**
 * The classes of the cells of a table of teams and their RM, with `sides` at the sides of each cell
 * and `row` above and below a row: headers as written, at the foot of their cell; a hairline under
 * each row; a figure on one line; a name that breaks, even one with no space (DR6-148).
 */
const cellsOf = (sides: string, row: string) => {
  const cell = `border-b border-hairline ${sides}`;
  return {
    head: `${cell} py-2 align-bottom text-xs font-semibold text-fg-3`,
    figure: `${cell} ${row} whitespace-nowrap text-right`,
    name: `${cell} ${row} text-left wrap-anywhere`,
  } as const;
};

/**
 * The cells of the two tables of teams opening into their RM, as the table of numbers of mockup
 * components.html 05 (`.tbl` of ui2.css) has them on each screen.
 */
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

/** The teams open: a click on one opens its RM right under it, a second click closes them. */
export function useOpenTeams() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  return {
    isOpen: (id: string) => open.has(id),
    toggle: (id: string) =>
      setOpen((before) => {
        const after = new Set(before);
        if (!after.delete(id)) after.add(id);
        return after;
      }),
  };
}

/**
 * The button on the name of a team that opens and closes its RM: the click of its row too, which
 * it does not hand on. `className` sets its arrow beside the name.
 */
export function TeamToggle({
  open,
  onToggle,
  className,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className={`inline-flex cursor-pointer rounded-control-sm text-left font-semibold ${FOCUS} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * A table of teams and their RM: the names at the left under the first header, every figure at the
 * right, of even digits, over the rows `children`; the screen draws its rows, Tổng last.
 */
export function TeamRmTable({
  label,
  headers,
  of,
  children,
}: {
  label: { 'aria-label': string } | { 'aria-labelledby': string };
  headers: readonly string[];
  /** Which of the two tables it is: its cells (`TEAM_RM_CELLS`). */
  of: keyof typeof TEAM_RM_CELLS;
  children: ReactNode;
}) {
  const { head } = TEAM_RM_CELLS[of];
  return (
    <table {...label} className="w-full border-collapse text-sm">
      <thead>
        <tr>
          {headers.map((header, index) => (
            <th
              key={header}
              scope="col"
              className={`${head} ${index ? 'text-right' : 'text-left'}`}
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular-nums">{children}</tbody>
    </table>
  );
}
