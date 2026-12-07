import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
/** A stylesheet without its comments, every run of white space one space. */
const plain = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
/** Every declaration of a custom property, with the selector of its rule: `:root|--r-k|1.5`. */
const tokens = (css: string) =>
  [...plain(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) =>
    [...body!.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(
      ([, name, value]) => `${selector!.trim()}|${name}|${value!.trim()}`,
    ),
  );

const app = read('../src/tokens.css');
// Block B of the mockup stylesheet: the tokens the Owner approved at G3 on 11/11/2026 (ADR-0013).
const mockup = read('../../../docs/design/mockups/ui2.css');
const blockB = mockup.slice(
  mockup.indexOf('/* B. New tokens'),
  mockup.indexOf('/* C. Mockup only'),
);
// Section 17 of the mockup stylesheet: the 13 paper tokens approved at G3 on 13/11/2026 (ADR-0011).
const paperBlock = mockup.slice(
  mockup.indexOf('/* Paper:'),
  mockup.indexOf('/* One page of "Bản tin"'),
);

/** Relative luminance (WCAG 2.1) of a 6-digit hex colour `#rrggbb`. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const s = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

/** Contrast ratio between two 6-digit hex colours (WCAG 2.1). */
function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('tokens.css (VA1)', () => {
  it('holds every token of block B of the mockup, by name, value and system', () => {
    const approved = tokens(blockB);
    expect(approved).toHaveLength(53);
    expect(tokens(app)).toEqual(expect.arrayContaining(approved));
    // A web view without corner-shape draws the nominal radius as a circular arc.
    expect(plain(app)).toContain(
      '@supports not (corner-shape: superellipse(1.7)) { :root { --r-k: 1; } }',
    );
  });

  it('turns the window and the focus layer solid under reduced transparency, on both systems', () => {
    const [, reduced] = plain(app).split('@media (prefers-reduced-transparency: reduce)');
    expect(tokens(reduced ?? '')).toEqual([
      ":root, [data-os='win']|--mat-window|var(--bg-1)",
      ":root, [data-os='win']|--mat-pop|var(--bg-2)",
      ":root, [data-os='win']|--mat-edge|var(--bg-0)",
      ":root, [data-os='win']|--blur-pop|none",
    ]);
  });

  it('keeps no old corner or font token, and takes none of the mockup page (block C)', () => {
    const names = new Set(tokens(app).map((token) => token.split('|')[1]));
    expect([...names].filter((name) => /^--(corner-|font$)/.test(name!))).toEqual([]);
    expect([...names].filter((name) => /^--font/.test(name!))).toEqual([
      '--font-brand',
      '--font-ui',
    ]);
    for (const name of ['--font-page', '--font-code', '--page-bg', '--blur-window', '--wall']) {
      expect(names).not.toContain(name);
    }
  });

  it('bundles Playfair Display only: the text of the app is in the font of the system', () => {
    expect(readdirSync(new URL('../src/fonts', import.meta.url)).sort()).toEqual([
      'OFL-playfair-display.txt',
      'playfair-display-latin-400-italic.woff2',
    ]);
    const families = [...read('../src/fonts.css').matchAll(/font-family:\s*([^;]+);/g)];
    expect(families.map((family) => family[1])).toEqual(["'Playfair Display'"]);
  });

  it('holds all 13 paper tokens of ADR-0011 round e, with approved values and contrast', () => {
    const expected: Record<string, string> = {
      '--paper': '#ffffff',
      '--paper-well': '#f4f5f7',
      '--paper-line': '#dfe3e8',
      '--paper-ink': '#1b2433',
      '--paper-ink-2': '#4a5568',
      '--paper-ink-3': '#5f6876',
      '--paper-navy': '#16243a',
      '--paper-gold': '#e9cf9a',
      '--paper-gold-soft': '#f6ecd2',
      '--paper-gold-ink': '#7a5a12',
      '--paper-red': '#a12a22',
      '--paper-red-soft': '#fde8e6',
      '--paper-green': '#1c6b45',
    };
    const approved = tokens(paperBlock);
    expect(approved).toHaveLength(13);
    expect(tokens(app)).toEqual(expect.arrayContaining(approved));
    const byName = new Map(
      tokens(app)
        .filter((entry) => entry.startsWith(':root|--paper'))
        .map((entry) => {
          const [, name, value] = entry.split('|');
          return [name!, value!] as const;
        }),
    );
    expect(Object.fromEntries(byName)).toEqual(expected);

    // Contrast table of ADR-0011 round e appendix (to 1 decimal place).
    const ratio = (fg: string, bg: string) =>
      Math.round(contrastRatio(byName.get(fg)!, byName.get(bg)!) * 10) / 10;
    expect(ratio('--paper-navy', '--paper')).toBeCloseTo(15.6, 1);
    expect(ratio('--paper-gold', '--paper-navy')).toBeCloseTo(10.3, 1);
    expect(ratio('--paper-gold-ink', '--paper')).toBeCloseTo(6.4, 1);
    expect(ratio('--paper-ink', '--paper-gold-soft')).toBeCloseTo(13.3, 1);
    expect(ratio('--paper-ink', '--paper')).toBeCloseTo(15.6, 1);
    expect(ratio('--paper-ink-2', '--paper')).toBeCloseTo(7.5, 1);
    expect(ratio('--paper-ink-3', '--paper')).toBeCloseTo(5.6, 1);
    expect(ratio('--paper-red', '--paper')).toBeCloseTo(7.3, 1);
    expect(ratio('--paper-red', '--paper-red-soft')).toBeCloseTo(6.2, 1);
    expect(ratio('--paper-green', '--paper')).toBeCloseTo(6.5, 1);
  });
});
