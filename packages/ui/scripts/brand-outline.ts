// Usage: node packages/ui/scripts/brand-outline.ts [out-dir]
// Run by hand, never in CI nor in `pnpm verify` (T-614): needs Microsoft Edge, as e2e does.
//
// Captures the twelve outlined pieces of the logo the sidebar shows (`Brand` of the app's shell):
// the navy tree and "Heritas" of the two pieces with no outline (docs/design/mockups/img), drawn
// by Edge with the approved outline, four `drop-shadow` of half a pixel in `--brand-outline` of
// tokens.css, on a transparent ground, at each scale Windows and macOS show the app at. Each image
// is a box of whole pixels at every scale, with room for the outline around the piece; `Brand`
// gives that room back by its margins. A new logo, scale or outline colour: run this again.
// Writes `heritas-tree-outlined@<scale>x.png` and `heritas-wordmark-outlined@<scale>x.png` to
// `out-dir`, by default the app's apps/desktop/src/assets/brand.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SOURCE = join(ROOT, 'docs/design/mockups/img');
const out = resolve(process.argv[2] ?? join(ROOT, 'apps/desktop/src/assets/brand'));

/** The scales of the screens the app runs on: 100 % to 300 %. */
const SCALES = [1, 1.25, 1.5, 1.75, 2, 3];

/**
 * Each piece: its image with no outline, the box it is captured in (CSS px), and where it sits in
 * the box, `width` px wide: the tree 42 px at 1 px of 44 × 44, "Heritas" 108 px at 2 px of 112 × 32.
 */
const PIECES = [
  { name: 'tree', box: { width: 44, height: 44 }, at: { x: 1, y: 1 }, width: 42 },
  { name: 'wordmark', box: { width: 112, height: 32 }, at: { x: 2, y: 1 }, width: 108 },
] as const;

/**
 * `--brand-outline` as tokens.css declares it: the colour the outline is drawn in. The declaration
 * at the start of its line, not the name in the comment over it.
 */
function outlineColour(): string {
  const tokens = readFileSync(join(ROOT, 'packages/ui/src/tokens.css'), 'utf8');
  const colour = /^\s*--brand-outline:\s*([^;\n]+);/m.exec(tokens)?.[1]?.trim();
  if (!colour) throw new Error('no --brand-outline in tokens.css');
  return colour;
}

const colour = outlineColour();
const outline = ['0.5px 0', '-0.5px 0', '0 0.5px', '0 -0.5px']
  .map((offset) => `drop-shadow(${offset} 0 ${colour})`)
  .join(' ');

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const scale of SCALES) {
    const context = await browser.newContext({ deviceScaleFactor: scale });
    const page = await context.newPage();
    for (const piece of PIECES) {
      const png = readFileSync(join(SOURCE, `heritas-${piece.name}.png`)).toString('base64');
      // Edge draws a piece smaller than its image from a copy it keeps decoded, at a size that
      // depends on what the page drew before. The piece drawn first in a layer of its own at its
      // size, then at twice it, the copy is the same at each run: 9 of the 12 images of the app
      // come out byte for byte, the other three ("Heritas" at 1.25x, both pieces at 1.75x) differ
      // in a few pixels of their edge, by 8 in 255 of opacity at most (T-614).
      for (const times of [1, 2]) {
        await page.setContent(
          `<img alt="" style="width: ${piece.width * times}px; will-change: transform"
                src="data:image/png;base64,${png}">`,
        );
        await page.screenshot();
      }
      // `load` waits for the image; the page's own ground is left out of the shot.
      await page.setContent(
        `<style>
          html, body { margin: 0; }
          div { position: relative; width: ${piece.box.width}px; height: ${piece.box.height}px; }
          img { position: absolute; left: ${piece.at.x}px; top: ${piece.at.y}px;
                width: ${piece.width}px; height: auto; filter: ${outline}; }
        </style>
        <div><img alt="" src="data:image/png;base64,${png}"></div>`,
      );
      // Edge drops a filter it cannot read, and would capture the pieces with no outline.
      const drawn = await page.evaluate('getComputedStyle(document.images[0]).filter');
      if (typeof drawn !== 'string' || !drawn.includes('drop-shadow')) {
        throw new Error(`the outline is not drawn: filter ${String(drawn)} for ${colour}`);
      }
      const path = join(out, `heritas-${piece.name}-outlined@${scale}x.png`);
      await page.locator('div').screenshot({ path, omitBackground: true });
      console.log(path);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
