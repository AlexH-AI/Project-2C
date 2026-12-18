import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TEAM_RM_CELLS, TOTAL, TeamRmTable } from './TeamRmTable';

/** The classes of a cell, in any order. */
const classes = (look: string) => new Set(look.split(/\s+/).filter(Boolean));

// Review notes, T-620: So sánh team of Tổng quan and the bảng Team → RM of Forecast share one frame;
// each keeps the cells it had (the classes of `main` 579401ce): nothing of either moves.
describe('the frame of a table of teams and their RM', () => {
  it('keeps the cells of So sánh team: 12 px at the sides, 7 px under 1 280 px, rows of 10 px', () => {
    const { head, figure, name } = TEAM_RM_CELLS.compare;
    expect(classes(head)).toEqual(
      classes(
        'border-b border-hairline px-3 max-xl:px-1.75 py-2 align-bottom text-xs font-semibold text-fg-3',
      ),
    );
    expect(classes(figure)).toEqual(
      classes('border-b border-hairline px-3 max-xl:px-1.75 py-2.5 whitespace-nowrap text-right'),
    );
    expect(classes(name)).toEqual(
      classes('border-b border-hairline px-3 max-xl:px-1.75 py-2.5 text-left wrap-anywhere'),
    );
  });

  it('keeps the cells of the bảng Team → RM: 10 px at the sides, rows of 8 px', () => {
    const { head, figure, name } = TEAM_RM_CELLS.forecast;
    expect(classes(head)).toEqual(
      classes('border-b border-hairline px-2.5 py-2 align-bottom text-xs font-semibold text-fg-3'),
    );
    expect(classes(figure)).toEqual(
      classes('border-b border-hairline px-2.5 py-2 text-right whitespace-nowrap'),
    );
    expect(classes(name)).toEqual(
      classes('border-b border-hairline px-2.5 py-2 text-left wrap-anywhere'),
    );
  });

  it('draws Tổng under a rule of its own, all of it of one weight (mockup `.tbl tr.total td`)', () => {
    expect(classes(TOTAL)).toEqual(classes('border-t-2 border-b-0 border-t-fg-3 font-bold'));
  });

  it('heads its columns: the names at the left, every figure at the right', () => {
    const html = renderToStaticMarkup(
      <TeamRmTable
        label={{ 'aria-label': 'So sánh team' }}
        headers={['Team', 'Đã gặp']}
        of="compare"
      >
        <tr />
      </TeamRmTable>,
    );
    const heads = [...html.matchAll(/<th scope="col" class="([^"]+)">([^<]+)<\/th>/g)];
    expect(
      heads.map(([, look, text]) => [text, classes(look!).has('text-left') ? 'left' : 'right']),
    ).toEqual([
      ['Team', 'left'],
      ['Đã gặp', 'right'],
    ]);
    expect(html).toMatch(
      /^<table aria-label="So sánh team" class="w-full border-collapse text-sm">/,
    );
    expect(html).toContain('<tbody class="tabular-nums"><tr></tr></tbody>');
  });
});
