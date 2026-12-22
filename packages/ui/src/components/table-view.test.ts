import { describe, expect, it, vi } from 'vitest';
import { SHOW_MORE_STEP } from './show-more';
import {
  rowState,
  shownRows,
  tableView,
  type ColumnSorting,
  type RowChoice,
  type ShownRows,
} from './table-view';

// @ts-expect-error Only a column that does not sort may hide its header.
const hiddenButSorts: ColumnSorting = { headerHidden: true };
void hiddenButSorts;

const name = { id: 'name' };
const date = { id: 'date', sortable: true as const };
const note = { id: 'note', sortable: false as const };
const actions = { id: 'actions', sortable: false as const, headerHidden: true };

const rows = (count: number) => Array.from({ length: count }, (_, index) => index);
const unsorted = () => false as const;

describe('tableView', () => {
  it('makes the header of a column that sorts a button, ↕ while the table is not sorted by it', () => {
    expect(tableView([name, date], unsorted, rows(3), SHOW_MORE_STEP).headers).toEqual([
      { column: name, kind: 'button', ariaSort: 'none', arrow: '↕' },
      { column: date, kind: 'button', ariaSort: 'none', arrow: '↕' },
    ]);
  });

  it('says how the table is sorted on the sorted column only: ↑ ascending, ↓ descending', () => {
    const ways = [
      ['asc', 'ascending', '↑'],
      ['desc', 'descending', '↓'],
    ] as const;
    for (const [way, ariaSort, arrow] of ways) {
      const sorted = (id: string) => id === 'date' && way;
      expect(tableView([name, date], sorted, rows(3), SHOW_MORE_STEP).headers).toEqual([
        { column: name, kind: 'button', ariaSort: 'none', arrow: '↕' },
        { column: date, kind: 'button', ariaSort, arrow },
      ]);
    }
  });

  it('keeps the header of sortable: false text, with no aria-sort or arrow, whatever the sort', () => {
    for (const sorted of [unsorted, () => 'asc' as const]) {
      expect(tableView([note], sorted, rows(3), SHOW_MORE_STEP).headers).toEqual([
        { column: note, kind: 'label', hidden: false },
      ]);
    }
  });

  it('shows the header of a column that does not sort to screen readers only, with headerHidden', () => {
    expect(tableView([actions], unsorted, rows(3), SHOW_MORE_STEP).headers).toEqual([
      { column: actions, kind: 'label', hidden: true },
    ]);
  });

  it('keeps the headers of an empty table, sort buttons included, with no row and no foot', () => {
    expect(tableView([name, actions], unsorted, [], SHOW_MORE_STEP)).toEqual({
      headers: [
        { column: name, kind: 'button', ariaSort: 'none', arrow: '↕' },
        { column: actions, kind: 'label', hidden: true },
      ],
      visible: [],
      foot: { kind: 'none' },
    });
  });

  it('shows the rows as sorted, cut to the hundreds asked for, with the foot under them', () => {
    const sorted = rows(250).reverse();
    expect(tableView([name], unsorted, sorted, 200)).toMatchObject({
      visible: sorted.slice(0, 200),
      foot: { kind: 'more', shown: 200, total: 250, next: 50 },
    });
  });
});

describe('shownRows', () => {
  const first = (key?: string): ShownRows => ({ limit: SHOW_MORE_STEP, key, reached: undefined });
  const chose = (id: string, count?: number): RowChoice => ({ id, count });
  // Where each row lies in the rows as sorted now; any other is not in the table.
  const at = (places: Record<string, number>) => (id: string) => places[id] ?? -1;

  it('goes down to the hundred holding the chosen row once it lies past the rows shown', () => {
    for (const [place, limit] of [
      [99, 100],
      [100, 200],
      [150, 200],
      [472, 500],
    ] as const) {
      expect(shownRows(first('may'), 'may', chose('x'), at({ x: place })), String(place)).toEqual({
        limit,
        key: 'may',
        reached: chose('x'),
      });
    }
  });

  // Only `initialLimit` gives a count that is no whole hundred (review of PR 1967).
  it('keeps a count of 150 for a row among the rows shown, the last too, and goes to 200 for the next one', () => {
    const shown = { ...first('may'), limit: 150 };
    for (const [place, limit] of [
      [149, 150],
      [150, 200],
    ] as const) {
      expect(shownRows(shown, 'may', chose('x'), at({ x: place })), String(place)).toEqual({
        limit,
        key: 'may',
        reached: chose('x'),
      });
    }
  });

  it('keeps the count, without looking for the row, once its choice is reached: "Hiện thêm", then a sort', () => {
    const reached = shownRows(first('may'), 'may', chose('x', 1), at({ x: 150 }));
    const more = { ...reached, limit: reached.limit + SHOW_MORE_STEP };
    const place = vi.fn(at({ x: 450 }));
    // The sort put the row past the 300 rows shown; the table keeps them, as table-more.html says.
    expect(shownRows(more, 'may', chose('x', 1), place)).toBe(more);
    expect(place).not.toHaveBeenCalled();
  });

  it('starts over at the first hundred on another key, and back on one seen before goes down to the row again', () => {
    const may = shownRows(first('may'), 'may', chose('x'), at({ x: 150 }));
    expect(may.limit).toBe(200);
    // Another period without the row, then this one again, as left (review of PR 1915).
    const june = shownRows({ ...may, limit: 300 }, 'june', chose('x'), at({}));
    expect(june).toEqual(first('june'));
    expect(shownRows(june, 'may', chose('x'), at({ x: 150 }))).toEqual(may);
    // A start over with the row in the table goes down to it in the same draw.
    expect(shownRows({ ...may, limit: 300 }, 'june', chose('x'), at({ x: 150 }))).toEqual({
      limit: 200,
      key: 'june',
      reached: chose('x'),
    });
  });

  it('goes down to the row again on a new choice of it, a sort having put it out of sight', () => {
    const chosen = shownRows(first('may'), 'may', chose('x', 1), at({ x: 20 }));
    expect(chosen.limit).toBe(100);
    // The date sorted the other way: the row lies at 250, past the hundred kept.
    expect(shownRows(chosen, 'may', chose('x', 1), at({ x: 250 }))).toBe(chosen);
    const again = shownRows(chosen, 'may', chose('x', 2), at({ x: 250 }));
    expect(again).toEqual({ limit: 300, key: 'may', reached: chose('x', 2) });
    // Chosen once more where it is shown: the count stays.
    expect(shownRows(again, 'may', chose('x', 3), at({ x: 20 }))).toEqual({
      ...again,
      reached: chose('x', 3),
    });
  });

  it('stays as it was, the same object, with no row chosen or the chosen one not in the table', () => {
    const shown = { ...first('may'), limit: 300 };
    expect(shownRows(shown, 'may', undefined, at({ x: 5 }))).toBe(shown);
    expect(shownRows(shown, 'may', chose('x'), at({}))).toBe(shown);
  });
});

describe('rowState', () => {
  it('marks the row of `selectedId` as the current one, painted as the chosen row (DR6-188)', () => {
    const state = rowState('b', 'b');
    expect(state['aria-current']).toBe('true');
    expect(state.className.split(' ')).toContain('row-selected');
  });

  it('leaves every other row unmarked, lit under the pointer only', () => {
    for (const selectedId of ['b', undefined]) {
      const state = rowState('a', selectedId);
      expect(state).not.toHaveProperty('aria-current');
      expect(state.className).not.toContain('row-selected');
      expect(state.className.split(' ')).toContain('row-hover');
    }
  });
});
