import { expect, test } from '@playwright/test';
import { brokenLinks, imageSizes, orphanImages } from './links';

// Runs after the shots (playwright.guide.config.ts); alone, on a guide text change:
//   pnpm exec playwright test -c playwright.guide.config.ts --project check --no-deps

// The limits of spec Phase 6 §4.3, in binary units: 150 KiB, 4 MiB (review of PR 547).
const MAX_IMAGE = 150 * 1024;
const MAX_TOTAL = 4 * 1024 * 1024;

test('every relative link, anchor and image of docs/user-guide exists, in the case written', () => {
  expect(brokenLinks(), 'links to nothing, as file: link').toEqual([]);
});

test('each image of docs/user-guide has a row in its README and a chapter that shows it', () => {
  expect(orphanImages(), 'images no chapter shows or the README does not list').toEqual([]);
});

test('each image is at most 150 KiB, all together at most 4 MiB', () => {
  const sizes = imageSizes();
  expect(sizes.length).toBeGreaterThan(0);
  const tooBig = sizes.filter(({ bytes }) => bytes > MAX_IMAGE);
  expect(tooBig, 'images over 150 KiB').toEqual([]);
  const total = sizes.reduce((sum, { bytes }) => sum + bytes, 0);
  expect(total, 'bytes of all images').toBeLessThanOrEqual(MAX_TOTAL);
});
