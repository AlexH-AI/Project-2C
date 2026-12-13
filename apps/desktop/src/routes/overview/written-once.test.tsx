import { readdirSync, readFileSync } from 'node:fs';
import { NavIcon, type NavIconName } from '@p2c/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

// What the screens of Tổng quan and Forecast share is written in one place, as the marks of
// `packages/ui` are (its scripts/marks.test.ts): each file of the app that writes it, tests left out.
const src = new URL('../../', import.meta.url);
const sources = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
  .map((name) => [name, readFileSync(new URL(name, src), 'utf8')] as const);
const writing = (text: string) => sources.filter(([, code]) => code.includes(text)).map(([n]) => n);

describe('written in one place', () => {
  it('the fill of a pill: `classes.ts`, where every pill is (DS-4)', () => {
    expect(writing('label-fill')).toEqual(['routes/classes.ts']);
  });

  it('a day by its weekday, "Thứ Ba 10/11": `dayText` of overview-view.ts', () => {
    // `shortDay` of forecast-view.ts writes another: "T7 14/11", the weekday short.
    expect(writing("t('forecast.day',")).toEqual([
      'routes/forecast/forecast-view.ts',
      'routes/overview/overview-view.ts',
    ]);
  });

  it('the TL of a team: `teamLeads`, beside `teamRms`', () => {
    expect(writing("role === 'TL'")).toEqual(['shell/scope.ts']);
  });
});

// Mockup tong-quan.html `#highlights`: the marks of luật 2, 3 and 4 are icons of `packages/ui`,
// drawn as the mockup's `<symbol>`; Điểm nhấn draws none of its own.
describe('the marks of Điểm nhấn', () => {
  const drawn = (name: NavIconName) =>
    /^<svg[^>]*>(.*)<\/svg>$/
      .exec(renderToStaticMarkup(<NavIcon name={name} />))?.[1]
      ?.replace(/><\/\w+>/g, ' />');

  // The inside of `#i-clock`, `#i-coin` and `#i-target` of tong-quan.html (G3 đợt c), as written
  // there (as NavIcon.test.ts of `packages/ui` copies those of app-shell.html).
  const RING = '<circle cx="12" cy="12" r="8.5" />';
  it.each([
    ['clock', `${RING}<path d="M12 7.5V12l3 2" />`],
    [
      'coin',
      `${RING}<path d="M14.6 9.4c-.4-.9-1.3-1.4-2.6-1.4-1.5 0-2.6.8-2.6 2s1.1 1.7 2.6 2 2.6.8 2.6 2-1.1 2-2.6 2c-1.3 0-2.2-.5-2.6-1.4M12 6.5v11" />`,
    ],
    ['target', `${RING}<circle cx="12" cy="12" r="4.5" /><path d="M12 12v.01" />`],
  ] as const)('draws `%s` as the mockup does', (name, mockup) => {
    expect(drawn(name)).toBe(mockup);
  });

  it('Highlights.tsx draws no icon of its own', () => {
    expect(writing('<svg')).not.toContain('routes/overview/Highlights.tsx');
  });
});
