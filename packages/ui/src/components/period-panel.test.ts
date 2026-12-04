import { calendarDate, customPeriod, formatDate, periodOf, type Period } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { gridMove, panelAnchor, panelPage } from './period-panel';

const d = (day: number, month: number, year: number) => calendarDate(year, month, day);
const TODAY = d(15, 9, 2026);
const span = ({ start, end }: Period) => `${formatDate(start)}–${formatDate(end)}`;
/** The cells of a page as their dates, `*` on the one chosen and `!` on the one today is in. */
const cells = (page: ReturnType<typeof panelPage>) =>
  page.cells.map((cell) => `${span(cell.period)}${cell.chosen ? '*' : ''}${cell.now ? '!' : ''}`);

describe('panelAnchor', () => {
  it('is today while the period viewed has it, else the first day of that period', () => {
    expect(panelAnchor(periodOf('year', d(1, 1, 2026)), TODAY)).toEqual(TODAY);
    expect(panelAnchor(periodOf('month', d(20, 3, 2025)), TODAY)).toEqual(d(1, 3, 2025));
  });
});

describe('panelPage', () => {
  it('month: the 12 months of the year shown, in 3 columns, under that year', () => {
    const page = panelPage(periodOf('month', d(1, 11, 2026)), d(1, 11, 2026), TODAY);

    expect(page.head && span(page.head)).toBe('01/01/2026–31/12/2026');
    expect(page.columns).toBe(3);
    expect(page.lead).toBe(0);
    expect(page.cells).toHaveLength(12);
    expect(cells(page).slice(8, 11)).toEqual([
      '01/09/2026–30/09/2026!',
      '01/10/2026–31/10/2026',
      '01/11/2026–30/11/2026*',
    ]);
  });

  it('month: another year shown has neither the month chosen nor the one of today', () => {
    const page = panelPage(periodOf('month', d(1, 9, 2026)), d(1, 1, 2025), TODAY);

    expect(page.head && span(page.head)).toBe('01/01/2025–31/12/2025');
    expect(page.cells.some((cell) => cell.chosen || cell.now)).toBe(false);
  });

  it('week: the weeks the month shown touches, in 2 columns, under that month', () => {
    const page = panelPage(periodOf('week', TODAY), TODAY, TODAY);

    expect(page.head && span(page.head)).toBe('01/09/2026–30/09/2026');
    expect(page.columns).toBe(2);
    expect(cells(page)).toEqual([
      '31/08/2026–06/09/2026',
      '07/09/2026–13/09/2026',
      '14/09/2026–20/09/2026*!',
      '21/09/2026–27/09/2026',
      '28/09/2026–04/10/2026',
    ]);
  });

  it('day: the days of the month shown in 7 columns, set in to the weekday of the 1st', () => {
    // 01/09/2026 is a Tuesday: one empty place before it.
    const page = panelPage(periodOf('day', d(20, 9, 2026)), d(20, 9, 2026), TODAY);

    expect(page.head && span(page.head)).toBe('01/09/2026–30/09/2026');
    expect(page.columns).toBe(7);
    expect(page.lead).toBe(1);
    expect(page.cells).toHaveLength(30);
    expect(cells(page).slice(14, 15)).toEqual(['15/09/2026–15/09/2026!']);
    expect(cells(page).slice(19, 20)).toEqual(['20/09/2026–20/09/2026*']);
  });

  it('year: every year of the app in 3 columns, under no heading', () => {
    const page = panelPage(periodOf('year', d(1, 1, 2025)), d(1, 1, 2025), TODAY);

    expect(page.head).toBeNull();
    expect(page.columns).toBe(3);
    expect(page.cells).toHaveLength(201);
    expect(cells(page).slice(125, 127)).toEqual([
      '01/01/2025–31/12/2025*',
      '01/01/2026–31/12/2026!',
    ]);
  });

  it('custom: no cells, the dates are typed', () => {
    const page = panelPage(customPeriod(d(1, 9, 2026), d(10, 9, 2026)), d(1, 9, 2026), TODAY);

    expect(page.head).toBeNull();
    expect(page.cells).toEqual([]);
  });
});

describe('gridMove', () => {
  it('goes one cell on ← →, one row on ↑ ↓, to the ends on Home and End', () => {
    expect(gridMove('ArrowRight', 4, 12, 3)).toBe(5);
    expect(gridMove('ArrowLeft', 4, 12, 3)).toBe(3);
    expect(gridMove('ArrowDown', 4, 12, 3)).toBe(7);
    expect(gridMove('ArrowUp', 4, 12, 3)).toBe(1);
    expect(gridMove('Home', 4, 12, 3)).toBe(0);
    expect(gridMove('End', 4, 12, 3)).toBe(11);
  });

  it('stays in the grid: no move past its first or last cell, nor for another key', () => {
    expect(gridMove('ArrowLeft', 0, 12, 3)).toBeNull();
    expect(gridMove('ArrowRight', 11, 12, 3)).toBeNull();
    expect(gridMove('ArrowUp', 2, 12, 3)).toBeNull();
    expect(gridMove('ArrowDown', 27, 30, 7)).toBeNull();
    expect(gridMove('Enter', 4, 12, 3)).toBeNull();
    expect(gridMove('End', -1, 0, 3)).toBeNull();
  });
});
