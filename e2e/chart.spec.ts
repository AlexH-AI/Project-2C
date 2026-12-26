import { gzipSync } from 'node:zlib';
import type { Response } from '@playwright/test';
import { expect, test } from './fixtures';
import { trackConsoleErrors } from './support';

const CHART = /^Doanh số cộng dồn theo ngày/;

test('switching screens 10 times keeps one chart and logs no errors', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/#/overview');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const chart = page.getByRole('img', { name: CHART });

  for (let round = 0; round < 10; round++) {
    await nav.getByRole('link', { name: 'Lịch hẹn' }).click();
    await expect(chart).toHaveCount(0);
    await nav.getByRole('link', { name: 'Tổng quan' }).click();
    await expect(chart.locator('svg')).toHaveCount(1);
  }

  // The one chart of Tổng quan, the cumulative line of the lead number.
  await expect(page.locator('[_echarts_instance_]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the chart bundle stays within 250 KB gzip', async ({ page }) => {
  // The chunk the server sends, not a build on disk that may be another one (CLR6-F13).
  const chunks: Response[] = [];
  page.on('response', (response) => {
    if (/^\/assets\/chart-[\w-]+\.js$/.test(new URL(response.url()).pathname))
      chunks.push(response);
  });
  await page.goto('/#/overview');
  await expect(page.getByRole('img', { name: CHART }).locator('svg')).toHaveCount(1);

  expect(chunks).toHaveLength(1);
  const size = gzipSync(await chunks[0]!.body()).length;
  expect(size).toBeLessThanOrEqual(250 * 1024);
});
