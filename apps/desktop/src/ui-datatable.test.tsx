import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DataTable, type DataTableColumn } from '@p2c/ui';

interface Row {
  id: string;
  name: string;
}

const columns: ReadonlyArray<DataTableColumn<Row>> = [
  { id: 'name', header: 'Họ tên', kind: 'text', value: (row) => row.name },
  {
    id: 'actions',
    header: 'Thao tác',
    headerHidden: true,
    kind: 'text',
    sortable: false,
    value: () => '',
  },
];

// `@p2c/ui` has no react-dom of its own, so its markup is checked from the app.
const table = (selectedId?: string) =>
  renderToStaticMarkup(
    <DataTable
      label="Thành viên"
      columns={columns}
      rows={[
        { id: 'an', name: 'An' },
        { id: 'binh', name: 'Bình' },
      ]}
      getRowId={(row) => row.id}
      {...(selectedId === undefined ? {} : { selectedId })}
      moreLabels={{ shown: () => '', more: () => '', all: () => '' }}
    />,
  );

describe('DataTable', () => {
  it('positions the header cell of a hidden heading, which then stays inside any scroll box', () => {
    const cell = /<th[^>]*class="([^"]*)"[^>]*><span class="sr-only">Thao tác<\/span><\/th>/.exec(
      table(),
    );
    expect(cell?.[1]?.split(/\s+/)).toContain('relative');
  });

  it('marks the row of `selectedId` as the current one, and no row without it (DR6-188)', () => {
    const current = (markup: string) =>
      [...markup.matchAll(/<tr[^>]*aria-current="true"[^>]*>.*?<\/tr>/g)].map(([row]) =>
        row.replace(/<[^>]*>/g, ''),
      );
    expect(current(table('binh'))).toEqual(['Bình']);
    expect(current(table())).toEqual([]);
  });

  // Review of PR 1831: a row chosen from outside the table may lie past its first hundred.
  it('draws the hundreds down to the row of `selectedId`, at 150 of 250 the first 200', () => {
    const rows = Array.from({ length: 250 }, (_, at) => ({ id: `r${at}`, name: `Tên ${at}` }));
    const html = renderToStaticMarkup(
      <DataTable
        label="Lịch"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        selectedId="r150"
        moreLabels={{
          shown: (shown, total) => `${shown} / ${total}`,
          more: () => '',
          all: () => '',
        }}
      />,
    );
    expect(html.match(/<tr[\s>]/g)).toHaveLength(1 + 200);
    expect(html).toMatch(/<tr[^>]*aria-current="true"[^>]*><td[^>]*>Tên 150</);
    expect(html).toContain('200 / 250');
  });

  // The draw that finds the row starts over with the new count: what it built is thrown away
  // (reviews of PR 1967, PR 2022). A table of a hundred rows or fewer, never cut, does so too.
  it.each([
    { of: 250, at: 150, shown: 200 },
    { of: 60, at: 5, shown: 60 },
  ])('builds each of the $shown rows it shows of $of once, the draw thrown away none', (table) => {
    const built = new Map<string, number>();
    const cell = (row: Row) => {
      built.set(row.id, (built.get(row.id) ?? 0) + 1);
      return row.name;
    };
    renderToStaticMarkup(
      <DataTable
        label="Lịch"
        columns={[{ id: 'name', header: 'Họ tên', kind: 'text', value: (row) => row.name, cell }]}
        rows={Array.from({ length: table.of }, (_, at) => ({ id: `r${at}`, name: `Tên ${at}` }))}
        getRowId={(row) => row.id}
        selectedId={`r${table.at}`}
        moreLabels={{ shown: () => '', more: () => '', all: () => '' }}
      />,
    );
    expect(built.size).toBe(table.shown);
    expect([...built].filter(([, times]) => times > 1)).toEqual([]);
  });
});

describe('DataTable with no row', () => {
  const empty = (note?: string) =>
    renderToStaticMarkup(
      <DataTable
        label="Thành viên"
        columns={columns}
        rows={[]}
        {...(note === undefined ? {} : { empty: <b>{note}</b> })}
        moreLabels={{ shown: () => '', more: () => '', all: () => '' }}
      />,
    );

  // VA3c (components.html 09): an empty table keeps its headers, so one sees what it holds.
  it('keeps its headers over one row holding what the app says of it, across every column', () => {
    const html = empty('Team chưa có RM.');
    expect(html).toContain('<th scope="col"');
    expect(html.match(/<tr/g)).toHaveLength(2);
    expect(html).toMatch(/<tbody><tr><td colSpan="2"[^>]*><b>Team chưa có RM\.<\/b><\/td><\/tr>/);
  });

  it('has no row at all when the app says nothing of it', () => {
    expect(empty()).toContain('<tbody></tbody>');
  });
});

// T-669 (review of PR 2035): the one place that puts the cells 6 px from their edges under `xl`.
describe('DataTable, the sides of its cells', () => {
  /** The classes at the sides of the header and of the cell, of a row and of the note of none. */
  const sides = (props: { compact?: boolean | 'under-xl'; narrow?: boolean }) =>
    [[{ id: 'an', name: 'An' }], []].map((rows) => {
      const html = renderToStaticMarkup(
        <DataTable
          label="Thành viên"
          columns={columns.slice(0, 1)}
          rows={rows}
          empty="Team chưa có RM."
          moreLabels={{ shown: () => '', more: () => '', all: () => '' }}
          {...props}
        />,
      );
      return [...html.matchAll(/<t[hd] [^>]*class="([^"]*)"/g)].map(([, classes]) =>
        classes!.split(/\s+/).filter((one) => /(^|:)px-/.test(one)),
      );
    });
  const all = (...classes: string[]) => [
    [classes, classes],
    [classes, classes],
  ];

  it('puts them at 6 px under 1 280 px only, at 12 px from it, or at 10 px with `narrow`', () => {
    expect(sides({ compact: 'under-xl' })).toEqual(all('px-3', 'max-xl:px-1.5'));
    expect(sides({ compact: 'under-xl', narrow: true })).toEqual(all('px-2.5', 'max-xl:px-1.5'));
  });

  it('keeps one distance at every width for the other tables', () => {
    expect(sides({})).toEqual(all('px-3'));
    expect(sides({ narrow: true })).toEqual(all('px-2.5'));
    expect(sides({ compact: true })).toEqual(all('px-1.5'));
  });
});

describe('DataTable numbers', () => {
  interface Count {
    id: string;
    met: number;
  }
  const counts: ReadonlyArray<DataTableColumn<Count>> = [
    { id: 'id', header: 'RM', kind: 'text', value: (row) => row.id },
    { id: 'met', header: 'Đã gặp', kind: 'number', align: 'end', value: (row) => row.met },
  ];

  // components.html 05 (`.tbl td.zero`): a zero is written lighter, so the figures stand out (review of PR 1402).
  it('writes a zero of a number column lighter than the other figures', () => {
    const html = renderToStaticMarkup(
      <DataTable
        label="Chỉ số"
        columns={counts}
        rows={[
          { id: '0', met: 0 },
          { id: 'an', met: 3 },
        ]}
        moreLabels={{ shown: () => '', more: () => '', all: () => '' }}
      />,
    );
    const cells = [...html.matchAll(/<td class="([^"]*)">([^<]*)<\/td>/g)].map(
      ([, classes, text]) => [text, classes?.split(/\s+/).includes('text-fg-3')],
    );
    // The text "0" of the first column is no number: it keeps its colour.
    expect(cells).toEqual([
      ['0', false],
      ['0', true],
      ['an', false],
      ['3', false],
    ]);
  });
});
