import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { calendarDate, customPeriod, periodOf, type Period } from '@p2c/domain';
import { PeriodPanel } from '@p2c/ui';
import { PERIOD_LABELS } from './routes/period-labels';

// `@p2c/ui` has no react-dom of its own, so its markup is checked from the app, with the labels
// of the app. A pick, ‹ › of the heading and the arrows in the grid need a page:
// e2e/period-picker.spec.ts.
const TODAY = calendarDate(2026, 9, 15);
const panel = (value: Period) =>
  renderToStaticMarkup(
    <PeriodPanel
      value={value}
      onChange={() => {}}
      today={TODAY}
      labels={PERIOD_LABELS}
      onClose={() => {}}
    />,
  );
/** The periods to pick, as `text` or `name|text`; `*` on the one chosen, `!` on the one of today. */
const cells = (html: string) =>
  [...html.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]*)<\/button>/g)].map(
    ([tag, pressed, text]) =>
      `${/aria-label="([^"]*)"/.exec(tag)?.[1]?.concat('|') ?? ''}${text}${pressed === 'true' ? '*' : ''}${tag.includes('aria-current="date"') ? '!' : ''}`,
  );

describe('PeriodPanel', () => {
  it('month: the 12 months of the year viewed under that year, ‹ › naming the year', () => {
    const html = panel(periodOf('month', calendarDate(2026, 11, 1)));

    expect(cells(html)).toEqual([
      ...['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8'],
      ...['Tháng 9!', 'Tháng 10', 'Tháng 11*', 'Tháng 12'],
    ]);
    expect(html).toContain('>2026</');
    expect(html).toContain('aria-label="Năm trước"');
    expect(html).toContain('aria-label="Năm sau"');
  });

  it('week: the weeks of the month of today, as dd/mm – dd/mm, ‹ › naming the month', () => {
    const html = panel(periodOf('week', TODAY));

    expect(cells(html)).toEqual([
      '31/08 – 06/09',
      '07/09 – 13/09',
      '14/09 – 20/09*!',
      '21/09 – 27/09',
      '28/09 – 04/10',
    ]);
    expect(html).toContain('>Tháng 09/2026</');
    expect(html).toContain('aria-label="Tháng trước"');
    expect(html).toContain('aria-label="Tháng sau"');
  });

  it('day: the calendar of the month under the weekdays, each day named by its date', () => {
    const html = panel(periodOf('day', calendarDate(2026, 9, 20)));
    const days = cells(html);

    expect(html).toContain('>T2</span>');
    expect(html).toContain('>CN</span>');
    expect(days).toHaveLength(30);
    expect(days.slice(0, 1)).toEqual(['01/09/2026|1']);
    expect(days.slice(14, 15)).toEqual(['15/09/2026|15!']);
    expect(days.slice(19, 20)).toEqual(['20/09/2026|20*']);
  });

  it('year: every year of the app, with no ‹ ›', () => {
    const html = panel(periodOf('year', calendarDate(2025, 1, 1)));
    const years = cells(html);

    expect(years).toHaveLength(201);
    expect([years[0], years[125], years[126], years[200]]).toEqual([
      '1900',
      '2025*',
      '2026!',
      '2100',
    ]);
    expect(html).not.toContain('aria-label="Năm trước"');
  });

  it('custom: the two dates under their labels and the note, no period to pick', () => {
    const html = panel(customPeriod(calendarDate(2026, 9, 1), calendarDate(2026, 9, 10)));

    expect(cells(html)).toEqual([]);
    expect(html).toMatch(/<label[^>]*>Từ ngày<input[^>]*value="01\/09\/2026"/);
    expect(html).toMatch(/<label[^>]*>Đến ngày<input[^>]*value="10\/09\/2026"/);
    expect(html).toContain(
      'Kỳ Tùy chọn tối đa 3 tháng, không so với kỳ trước và không có phần dự kiến.',
    );
  });

  it('always has the kinds, the line saying a choice applies at once, and "Hôm nay"', () => {
    for (const kind of ['day', 'week', 'month', 'year'] as const) {
      const html = panel(periodOf(kind, TODAY));

      expect(html).toContain('role="radiogroup"');
      expect(html).toContain('Chọn là số cập nhật ngay');
      expect(html).toMatch(/<button[^>]*>Hôm nay<\/button>/);
    }
  });

  it('keeps one period in the Tab order: the one chosen, else the one of today', () => {
    const stops = (html: string) =>
      (html.match(/aria-pressed="[a-z]+" tabindex="0"/g) ?? []).length;

    expect(stops(panel(periodOf('month', calendarDate(2026, 11, 1))))).toBe(1);
    expect(panel(periodOf('day', TODAY))).toMatch(/aria-label="15\/09\/2026"[^>]*tabindex="0"/);
  });
});
