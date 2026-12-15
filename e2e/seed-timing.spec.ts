import { expect, test } from './fixtures';
import { seedDuration, seedOnLoad } from './seeded-snapshot';

// #64: under 5 s on the Owner's machines. GitHub's Windows runner is ~2.5× slower (6.6–7.4 s),
// so CI records the time and only fails on a large regression (Owner decision, 27/09/2026).
const LIMIT_MS = process.env.CI ? 15_000 : 5_000;

// The seed's time is a `performance` entry, which the page clock does not keep; the day the page
// opens on changes nothing here.
test.use({ machineClock: true });

// Its own Playwright project, run before the others and alone (playwright.config.ts); its tests
// one after the other too, so no two seeds ever run at the same time.
test.describe.configure({ mode: 'default' });

test('web mode seeds the simulated data in time (#64)', async ({ page }) => {
  // The real seed, not the file the other tests open.
  await seedOnLoad(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tổng quan');

  const duration = await seedDuration(page);
  test.info().annotations.push({ type: 'seed ms', description: String(duration) });
  expect(duration).toBeGreaterThan(0);
  expect(duration).toBeLessThan(LIMIT_MS);
});

// G-06b: the English sample set of the currencies with cents, opened through `?demo=`.
test('web mode seeds the simulated data of USD in time (#64)', async ({ page }) => {
  await seedOnLoad(page);
  await page.goto('/?demo=USD');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');

  const duration = await seedDuration(page);
  test.info().annotations.push({ type: 'seed ms (USD)', description: String(duration) });
  expect(duration).toBeGreaterThan(0);
  expect(duration).toBeLessThan(LIMIT_MS);
});
