import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnSort,
  type RowData,
} from '@tanstack/react-table';
import { formatDate } from '@p2c/domain';
import { Button } from './Button';
import { compareCellsThen, type CellKind, type CellValues } from './compare-cells';
import { SHOW_MORE_STEP } from './show-more';
import {
  rowState,
  shownRows,
  sorts,
  tableView,
  type ColumnSorting,
  type ShownRows,
} from './table-view';

interface ColumnBase<Row extends RowData> {
  id: string;
  header: string;
  /** Custom cell content; by default the value itself, dates as dd/mm/yyyy. */
  cell?: (row: Row) => ReactNode;
  align?: 'start' | 'end';
  /** Orders rows whose cells are equal, as plain text (a day's time, 'HH:MM'); empty first. */
  thenBy?: (row: Row) => string;
  /** Extra classes for a row's cell, e.g. a translucent background kept over the row hover. */
  cellClass?: (row: Row) => string;
  /** Width class of the column (`w-21`), on its header: a `fixed` table keeps it. */
  width?: string;
}

/** A column is text, number or date; the kind decides how it sorts and how it is shown. */
export type DataTableColumn<Row extends RowData> = {
  [K in CellKind]: ColumnBase<Row> &
    ColumnSorting & { kind: K; value: (row: Row) => CellValues[K] };
}[CellKind];

export type DataTableSort = ColumnSort;

/** How a table is shown: its sort (null: none), and how many rows ("Hiện thêm"). */
export interface DataTableView {
  readonly sort: DataTableSort | null;
  readonly limit: number;
}

/** Words of the foot under a table of over a hundred rows, from the app's i18n. */
export interface DataTableMoreLabels {
  /** "Đang hiện 100 / 7,071 lịch" */
  shown: (shown: number, total: number) => string;
  /** "Hiện thêm 100 lịch" */
  more: (count: number) => string;
  /** "Đã hiện hết 7,071 lịch" */
  all: (total: number) => string;
}

interface DataTableProps<Row extends RowData> {
  /** Accessible name of the table. */
  label: string;
  columns: ReadonlyArray<DataTableColumn<Row>>;
  /** Keep the array stable between renders (state or memo), or sorting is recomputed. */
  rows: readonly Row[];
  getRowId?: (row: Row, index: number) => string;
  /**
   * The row, by its `getRowId`, whose details are open beside the table: painted as the chosen
   * row, and `aria-current`. Past the rows shown, the table shows the hundreds down to it once it
   * is chosen (`chosen`) and on each start over (`resetKey`); a sort keeps the count.
   */
  selectedId?: string;
  /**
   * How many times the app chose a row, counted on: a new count, for the row of `selectedId`
   * chosen again too, takes the table down to it again, a sort having put it out of sight.
   */
  chosen?: number;
  initialSort?: DataTableSort;
  /** Rows shown at first, as `onView` told them (a screen drawn again as it was left). */
  initialLimit?: number;
  /** Told the sort and the rows shown, at first and as they change. Keep it stable. */
  onView?: (view: DataTableView) => void;
  moreLabels: DataTableMoreLabels;
  /**
   * Back to the first hundred rows when this changes (period, filters), or down to the hundred
   * holding the row of `selectedId` when it is in the table; a sort keeps the count.
   */
  resetKey?: string;
  /** The table, then focusable from code: for the focus of a button gone as it opened the table. */
  ref?: Ref<HTMLTableElement>;
  /**
   * Columns keep their `width` whatever their cells hold, and the others share what is left
   * (`table-layout: fixed`), as in a narrow card of the mockups; else columns fit their content.
   */
  fixed?: boolean;
  /**
   * Cells 6 px from the column's edges instead of 12, as in a narrow card of the mockups; with
   * `under-xl` in a window under 1 280 px only (Thùng rác, the members of a team).
   */
  compact?: boolean | 'under-xl';
  /**
   * Cells 10 px from the column's edges instead of 12: a table that would run past a narrow card.
   * Where the cells are `compact` too, those 6 px hold.
   */
  narrow?: boolean;
  /**
   * What a table with no row says under its headers, which stay (mockup components.html 09): a
   * `StateNote` of size `table`, in one row across every column.
   */
  empty?: ReactNode;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
});

function defaultCell<Row extends RowData>(column: DataTableColumn<Row>, row: Row): ReactNode {
  return column.kind === 'date' ? formatDate(column.value(row)) : column.value(row);
}

function toColumnDef<Row extends RowData>(
  column: DataTableColumn<Row>,
): ColumnDef<typeof features, Row> {
  return {
    id: column.id,
    header: column.header,
    accessorFn: (row: Row) => column.value(row),
    enableSorting: sorts(column),
    sortFn: (a, b, id) =>
      compareCellsThen(
        column.kind,
        a.getValue(id),
        b.getValue(id),
        column.thenBy?.(a.original),
        column.thenBy?.(b.original),
      ),
  };
}

/**
 * Sortable table (ADR-0013, TanStack Table). A header click cycles none → ↑ → ↓; one column is
 * sorted at a time. Dates sort by time, text by Vietnamese collation. It shows the first hundred
 * rows of the whole sorted list, or the hundreds down to the chosen row (`shownRows`), and a
 * hundred more on each "Hiện thêm" (T-150).
 */
export function DataTable<Row extends RowData>({
  label,
  columns,
  rows,
  getRowId,
  selectedId,
  chosen,
  initialSort,
  initialLimit,
  onView,
  moreLabels,
  resetKey,
  ref,
  fixed = false,
  compact = false,
  narrow = false,
  empty,
}: DataTableProps<Row>) {
  const [shown, setShown] = useState<ShownRows>({
    limit: initialLimit ?? SHOW_MORE_STEP,
    key: resetKey,
    reached: undefined,
  });
  // The last "Hiện thêm" takes its button away: the focus goes to the line saying all are shown
  // (DR6-35). A count, so each last click moves it.
  const footLine = useRef<HTMLSpanElement>(null);
  const [allShown, setAllShown] = useState(0);
  useEffect(() => {
    if (allShown > 0) footLine.current?.focus();
  }, [allShown]);
  const columnDefs = useMemo(() => columns.map(toColumnDef), [columns]);
  const table = useTable({
    features,
    columns: columnDefs,
    // TanStack types `data` as mutable but only reads it.
    data: rows as Row[],
    getRowId,
    initialState: { sorting: initialSort ? [initialSort] : [] },
    enableMultiSort: false,
    enableSortingRemoval: true,
    sortDescFirst: false,
  });
  // A new key or choice in this render counts the rows again, before they are drawn.
  const now = shownRows(
    shown,
    resetKey,
    selectedId === undefined ? undefined : { id: selectedId, count: chosen },
    (id) => table.getRowModel().rows.findIndex((row) => row.id === id),
  );
  if (now !== shown) setShown(now);
  const { limit } = now;

  const textAlign = (column: DataTableColumn<Row>) =>
    column.align === 'end' ? 'text-right' : 'text-left';
  const align = (column: DataTableColumn<Row>) =>
    `${textAlign(column)} ${column.kind === 'text' ? '' : 'tabular-nums'}`;
  // A heading 8 × 12 px, a cell 10 × 12 px (components.html 05).
  const wide = narrow ? 'px-2.5' : 'px-3';
  const inset = compact === 'under-xl' ? `${wide} max-xl:px-1.5` : compact ? 'px-1.5' : wide;
  // A zero of a number column is written lighter, so the figures stand out (components.html 05).
  const zero = (column: DataTableColumn<Row>, row: Row) =>
    column.kind === 'number' && column.value(row) === 0 ? 'text-fg-3' : '';

  // The sort shown now, told with the rows shown.
  const sorted = columns
    .map((column) => ({ id: column.id, dir: table.getColumn(column.id)?.getIsSorted() ?? false }))
    .find((one) => one.dir);
  const [sortId, desc] = [sorted?.id, sorted?.dir === 'desc'];
  useEffect(() => {
    onView?.({ sort: sortId === undefined ? null : { id: sortId, desc }, limit });
  }, [onView, sortId, desc, limit]);

  const { headers, visible, foot } = tableView(
    columns,
    (id) => table.getColumn(id)?.getIsSorted() ?? false,
    // React throws away a draw that sets its state and draws again: that one builds no row.
    now === shown ? table.getRowModel().rows : [],
    limit,
  );

  return (
    <>
      <table
        ref={ref}
        aria-label={label}
        tabIndex={ref ? -1 : undefined}
        className={`w-full border-collapse text-sm ${fixed ? 'table-fixed' : ''}`}
      >
        <thead>
          <tr>
            {headers.map((header) => {
              const { column } = header;
              const sorted = header.kind === 'button' && header.ariaSort !== 'none';
              // A hidden heading is placed absolutely: in a positioned cell it stays inside any
              // scroll box around the table instead of widening the page (DR6-148).
              const hidden = header.kind === 'label' && header.hidden;
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={header.kind === 'button' ? header.ariaSort : undefined}
                  className={`border-b border-hairline ${inset} py-2 text-xs font-semibold whitespace-nowrap ${
                    sorted ? 'text-fg-2' : 'text-fg-3'
                  } ${align(column)} ${column.width ?? ''} ${hidden ? 'relative' : ''}`}
                >
                  {header.kind === 'button' ? (
                    <button
                      type="button"
                      onClick={table.getColumn(column.id)?.getToggleSortingHandler()}
                      className={`w-full cursor-pointer rounded-control-sm font-semibold select-none focus-visible:outline-2 focus-visible:outline-accent ${textAlign(column)}`}
                    >
                      {column.header}{' '}
                      <span
                        aria-hidden="true"
                        className={sorted ? 'text-accent' : 'text-border-control'}
                      >
                        {header.arrow}
                      </span>
                    </button>
                  ) : hidden ? (
                    <span className="sr-only">{column.header}</span>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty !== undefined && (
            <tr>
              <td colSpan={columns.length} className={`${inset} py-2.5`}>
                {empty}
              </td>
            </tr>
          )}
          {visible.map((row) => (
            <tr key={row.id} {...rowState(row.id, selectedId)}>
              {columns.map((column) => (
                <td
                  key={column.id}
                  className={`border-b border-hairline ${inset} py-2.5 align-middle group-last:border-b-0 ${align(column)} ${zero(column, row.original)} ${
                    column.cellClass?.(row.original) ?? ''
                  }`}
                >
                  {column.cell ? column.cell(row.original) : defaultCell(column, row.original)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {foot.kind !== 'none' && (
        <div className="flex items-center gap-3 px-2.5 pt-3 pb-1 text-sm text-fg-2 tabular-nums">
          <span ref={footLine} tabIndex={-1}>
            {foot.kind === 'more'
              ? moreLabels.shown(foot.shown, foot.total)
              : moreLabels.all(foot.total)}
          </span>
          {foot.kind === 'more' && (
            <Button
              className="ml-auto"
              onClick={() => {
                setShown({ ...now, limit: limit + SHOW_MORE_STEP });
                if (foot.shown + foot.next >= foot.total) setAllShown((count) => count + 1);
              }}
            >
              {moreLabels.more(foot.next)}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
