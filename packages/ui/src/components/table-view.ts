import { SHOW_MORE_STEP, showMore, type ShowMoreFoot } from './show-more';

/**
 * How a column sorts. Every column does (ADR-0013) unless it says `sortable: false`, and only such
 * a column may hide its header.
 */
export type ColumnSorting =
  | { sortable?: true; headerHidden?: never }
  | {
      sortable: false;
      /** Its header for screen readers only, e.g. over a column of buttons. */
      headerHidden?: boolean;
    };

/** How the table is sorted by a column now, as TanStack says (`getIsSorted`). */
type Sorted = false | 'asc' | 'desc';

/**
 * The header of `column`: a `button` that sorts, its `aria-sort` and arrow saying how the table is
 * sorted by it now, or the `label` of a column that does not sort. Not a column's `kind` (text,
 * number, date), which `DataTable` reads next to it (review of PR 843).
 */
type HeaderCell<Column> = { column: Column } & (
  | { kind: 'button'; ariaSort: 'none' | 'ascending' | 'descending'; arrow: '↕' | '↑' | '↓' }
  | { kind: 'label'; hidden: boolean }
);

const SORT_STATE = {
  none: { ariaSort: 'none', arrow: '↕' },
  asc: { ariaSort: 'ascending', arrow: '↑' },
  desc: { ariaSort: 'descending', arrow: '↓' },
} as const;

/** Whether the table sorts by `column`: unless it says `sortable: false`. */
export const sorts = (column: ColumnSorting) => column.sortable !== false;

/**
 * How the row `id` shows whether it is the one of `selectedId`, the row whose details are open
 * beside the table: the current one, in the gold tint of the chosen row (mockup components.html
 * 05, `row-selected` of theme.css); any other is lit under the pointer only (`row-hover`). Either is
 * the `group` its cells read (the last row has no rule under it).
 */
export const rowState = (id: string, selectedId: string | undefined) =>
  id === selectedId
    ? ({ 'aria-current': 'true', className: 'group row-selected' } as const)
    : ({ className: 'group row-hover' } as const);

/** A choice of the row `id`, and how many choices the app had made then (`chosen` of `DataTable`). */
export interface RowChoice {
  readonly id: string;
  readonly count: number | undefined;
}

/** How many rows a table shows, and what it counted them from (`shownRows`). */
export interface ShownRows {
  /** A hundred at first, a hundred more on each "Hiện thêm". */
  readonly limit: number;
  /** The `resetKey` the table last started over on. */
  readonly key: string | undefined;
  /** The choice the table went down to since it started over. */
  readonly reached: RowChoice | undefined;
}

/**
 * The rows a table shows as it is drawn again, `before` being those it showed. Another `key` (a
 * period, filters) starts over at the first hundred. Each new `choice`, the same row chosen again
 * too, and each start over go down to the hundred holding the chosen row, once it lies past the
 * rows shown: chosen from outside the table, it may (review of PR 1831). `at` tells where a row lies
 * in the rows as sorted, -1 out of the table, and is asked only then (findIndex over every row). A
 * sort, or a choice already reached, keeps the count, so "Hiện thêm" and a sort after it do (mockup
 * table-more.html). Nothing changed, it gives `before` back, so the table sets no state.
 */
export function shownRows(
  before: ShownRows,
  key: string | undefined,
  choice: RowChoice | undefined,
  at: (id: string) => number,
): ShownRows {
  const now = key === before.key ? before : { limit: SHOW_MORE_STEP, key, reached: undefined };
  const reached = now.reached;
  if (!choice || (reached && reached.id === choice.id && reached.count === choice.count))
    return now;
  const place = at(choice.id);
  if (place < 0) return now;
  const limit =
    place < now.limit ? now.limit : Math.ceil((place + 1) / SHOW_MORE_STEP) * SHOW_MORE_STEP;
  return { limit, key, reached: choice };
}

/**
 * What a table shows: a header per column, then its rows, sorted already, cut to the hundreds
 * asked for, with the foot under them (`showMore`).
 */
export function tableView<Column extends ColumnSorting & { id: string }, Row>(
  columns: readonly Column[],
  sortedBy: (id: string) => Sorted,
  rows: readonly Row[],
  limit: number,
): { headers: HeaderCell<Column>[]; visible: readonly Row[]; foot: ShowMoreFoot } {
  return {
    headers: columns.map((column) =>
      sorts(column)
        ? { column, kind: 'button', ...SORT_STATE[sortedBy(column.id) || 'none'] }
        : { column, kind: 'label', hidden: column.headerHidden ?? false },
    ),
    ...showMore(rows, limit),
  };
}
