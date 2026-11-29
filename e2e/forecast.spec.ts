import { expect, test, type Page } from './fixtures';
import { pickScope, screenSub } from './support';

// D4a (spec Phase 6 §6.3; mockup forecast.html `leadCard`, `#states`): the screen Forecast, its
// switch and its dự kiến. The e2e build pins today to Tuesday 15/09/2026 (playwright.config.ts).

const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name });
const side = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Kỳ của Forecast' }).getByRole('radio', { name });
const WEEK = 'Dự kiến · Tuần này';
const MONTH = 'Dự kiến · Tháng 9, từ hôm nay';
const lead = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

/** The lịch mang số the card of `name` counts, once it is the card shown. */
async function carrying(page: Page, name: string): Promise<number> {
  await expect(lead(page, name)).toBeVisible();
  return Number(/(\d+) lịch có case size/.exec(await lead(page, name).innerText())?.[1]);
}

async function openForecast(page: Page) {
  await page.goto('/#/overview');
  await nav(page, 'Forecast').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forecast');
}

test('Forecast opens from the sidebar on Tháng này; the switch turns to the week, and the run keeps it', async ({
  page,
}) => {
  await openForecast(page);

  await expect(page).toHaveTitle('Forecast · Heritas L-CRM');
  await expect(screenSub(page)).toHaveText('Hôm nay Thứ Ba 15/09/2026 · Toàn bộ');
  await expect(side(page, 'Tháng này')).toBeChecked();
  const month = lead(page, MONTH);
  await expect(month).toContainText('tới cuối tháng, không tính Chủ Nhật');
  await expect(month).toContainText('15/09 – 30/09/2026');
  await expect(month.getByRole('listitem')).toHaveText([/^N1 /, /^N2 /, /^N3 /]);
  const ofMonth = await carrying(page, MONTH);

  await side(page, 'Tuần này').click();
  await expect(lead(page, WEEK)).toContainText('hôm nay → Thứ Bảy');
  await expect(lead(page, WEEK)).toContainText('15/09 – 19/09/2026');
  await expect(month).toHaveCount(0);
  // The week is a part of what is left of the month.
  const ofWeek = await carrying(page, WEEK);
  expect(ofWeek).toBeGreaterThan(0);
  expect(ofWeek).toBeLessThan(ofMonth);

  // Another screen and back, from the sidebar: the side left is the side shown.
  await nav(page, 'Lịch hẹn').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch hẹn');
  await nav(page, 'Forecast').click();
  await expect(side(page, 'Tuần này')).toBeChecked();
  await expect(lead(page, WEEK)).toBeVisible();
});

test('the number follows the góc nhìn: Toàn bộ, a team, an RM', async ({ page }) => {
  await openForecast(page);
  const all = await carrying(page, MONTH);

  await pickScope(page, { team: 'Sao Mai' });
  await expect(screenSub(page)).toContainText('Sao Mai');
  const team = await carrying(page, MONTH);
  expect(team).toBeLessThan(all);

  // Trần Văn Tuấn has lịch later in the month, none this week.
  await pickScope(page, { team: 'Sao Mai', rm: 'Trần Văn Tuấn' });
  await expect(screenSub(page)).toContainText('Trần Văn Tuấn');
  const rm = await carrying(page, MONTH);
  expect(rm).toBeGreaterThan(0);
  expect(rm).toBeLessThan(team);
  await side(page, 'Tuần này').click();
  await expect(lead(page, WEEK)).toContainText('0 lịch có case size');
  await expect(lead(page, WEEK)).toContainText('Chưa có lịch nào trong khoảng');
  // The month still has lịch: this is not the empty state.
  await expect(page.getByRole('heading', { level: 2, name: /^Chưa có lịch hẹn nào/ })).toHaveCount(
    0,
  );
});

test('with no lịch to the end of the month, the screen says so and offers to book one', async ({
  page,
}) => {
  const rm = 'Lý Chưa Có Lịch';
  await page.goto('/#/team');
  await page.getByRole('button', { name: '+ Nhân sự' }).click();
  const person = page.getByRole('dialog', { name: 'Nhân sự mới' });
  await person.getByRole('textbox', { name: 'Họ tên' }).fill(rm);
  await person.getByRole('radio', { name: 'RM', exact: true }).check();
  await person.getByRole('combobox', { name: 'Team' }).selectOption({ label: 'Sao Mai' });
  await person.getByRole('button', { name: 'Thêm' }).click();
  await expect(person).toBeHidden();

  await nav(page, 'Forecast').click();
  await pickScope(page, { team: 'Sao Mai', rm });
  await expect(
    page.getByRole('heading', { level: 2, name: 'Chưa có lịch hẹn nào từ hôm nay tới 30/09/2026' }),
  ).toBeVisible();
  await expect(lead(page, MONTH)).toContainText('0 VNĐ');
  await expect(lead(page, MONTH)).toContainText('Chưa có lịch nào trong khoảng');

  await page.getByRole('main').getByRole('button', { name: '+ Lịch hẹn' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch hẹn');
  await expect(page.getByRole('dialog', { name: 'Lịch hẹn mới' })).toBeVisible();
});

test('a Forecast that fails to draw says so in its own words; Thử lại draws it again', async ({
  page,
}) => {
  // The screen writes hôm nay with `padStart`, which the app shell never calls: breaking it while
  // the hash is `#/forecast` makes this screen alone throw as it renders (as screen-error.spec.ts).
  await page.addInitScript(() => {
    const pad = String.prototype.padStart;
    String.prototype.padStart = function (this: string, ...args: Parameters<typeof pad>) {
      const fixed = (window as { p2cRenderFixed?: boolean }).p2cRenderFixed;
      if (location.hash === '#/forecast' && !fixed) throw new Error('e2e: forecast render failure');
      return pad.apply(this, args);
    };
  });
  await openForecast(page);

  const alert = page.getByRole('alert');
  await expect(alert.getByRole('heading')).toHaveText('Không đọc được dữ liệu để tính Forecast');
  await expect(alert.locator('code')).toHaveText('Error: e2e: forecast render failure');
  // The sidebar and the toolbar stay.
  await expect(nav(page, 'Báo cáo')).toBeVisible();

  await page.evaluate(() => ((window as { p2cRenderFixed?: boolean }).p2cRenderFixed = true));
  await alert.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(lead(page, MONTH)).toBeVisible();
});
