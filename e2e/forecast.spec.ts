import { expect, test, type Page } from './fixtures';
import {
  fullNamesShown,
  lowestContrast,
  markOs,
  pickScope,
  recordMoves,
  screenSub,
  seededNames,
  tabKey,
} from './support';

// D4a, D4b, D5a (spec Phase 6 §6.3; mockup forecast.html `leadCard`, `runCard`, `#kpi`, `#days`,
// `#states`): the screen Forecast, its switch, its dự kiến, the đường băng of the month, then the
// dải tuần or the lưới tháng and the list of one day. The e2e build pins today to Tuesday
// 15/09/2026 (playwright.config.ts).

const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name });
const side = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Kỳ của Forecast' }).getByRole('radio', { name });
const WEEK = 'Dự kiến · Tuần này';
const MONTH = 'Dự kiến · Tháng 9, từ hôm nay';
const lead = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const runway = (page: Page) => lead(page, 'Đường băng Tháng 09/2026');
const STRIP = 'Tuần này theo ngày';
const GRID = 'Tháng 9 theo tuần';
/** A day with lịch, as its button reads: its name, what it sums to, and in the lưới how many. */
const dayButton = (page: Page, card: string, day: string) =>
  lead(page, card).getByRole('button', { name: new RegExp(`^${day}`) });
/** The edge of a day, as drawn; and the green of hôm nay as a browser writes it. */
const edge = (day: ReturnType<typeof dayButton>) =>
  day.evaluate((node) => getComputedStyle(node).boxShadow);
const todayGreen = (page: Page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--date-today)';
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
/** The line under the đường băng, whichever the seed of the day gives: the nhịp, or why none. */
const PACE = /Nhịp cần mỗi tuần|Đã đạt KPI tháng|chưa đủ một tuần/;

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

test('the đường băng of the month stands on both sides of the switch; its KPI follows the góc nhìn', async ({
  page,
}) => {
  await openForecast(page);

  const card = runway(page);
  await expect(card).toContainText('Doanh số 01/09 – 15/09');
  await expect(card).toContainText(/15\/09 – 30\/09 · \d+ lịch/);
  // The whole: the KPI is the sum of the teams, with its mark on the bar and the line of the nhịp.
  await expect(card).toContainText(/tổng 3 team · đã đạt [\d.]+%/);
  await expect(card).toContainText(/về đích .+ · [\d.,]+% KPI · (còn thiếu|vượt) /);
  await expect(card.getByRole('img')).toHaveAccessibleName(
    /^Đường băng: đã đạt .+, dự kiến .+, KPI .+$/,
  );
  await expect(card.getByRole('listitem')).toHaveText([
    /^Đã đạt /,
    /^Tuần này N1 /,
    /^N2 /,
    /^N3 /,
    /^Các tuần còn lại /,
  ]);
  await expect(card).toContainText(PACE);

  // The đường băng is of the month, whichever side the switch is on.
  const ofMonth = await card.innerText();
  await side(page, 'Tuần này').click();
  await expect(lead(page, WEEK)).toBeVisible();
  expect(await card.innerText()).toBe(ofMonth);

  await pickScope(page, { team: 'Sao Mai' });
  await expect(card).toContainText(/Team Sao Mai · đã đạt [\d.]+%/);
  await expect(card).toContainText(PACE);

  // An RM has no KPI of its own: no mark, no percentage, no nhịp.
  await pickScope(page, { team: 'Sao Mai', rm: 'Trần Văn Tuấn' });
  await expect(card).toContainText('Không có KPI riêng');
  await expect(card).toContainText('KPI đặt theo team');
  await expect(card.getByRole('img')).toHaveAccessibleName(
    /^Đường băng: đã đạt .+, dự kiến [^,]+$/,
  );
  await expect(card).not.toContainText(PACE);
  await expect(card).not.toContainText('% KPI');
});

test('as the screen opens, the bars of a card grow one after the other, 40 ms apart', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // The screen the app opens on is there whole at once: Forecast is the one after.
  await page.goto('/#/appointments');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch hẹn');
  await expect(page.locator('[data-rise]')).toHaveCount(0);
  const grown = await recordMoves(page, 'main [data-bar]');
  await nav(page, 'Forecast').click();

  // To the millisecond: the browser works the delay out in floating point (208.00000000000003).
  const starts = (await grown()).map(([move]) => ({
    name: move?.name,
    start: Math.round(move?.start ?? -1),
  }));
  const ofLead = await lead(page, MONTH).locator('[data-bar]').count();
  const ofRunway = await runway(page).locator('[data-bar]').count();
  expect(ofLead).toBeGreaterThan(1);
  expect(ofRunway).toBeGreaterThan(1);
  // The card of dự kiến is the second part of the screen (28 ms), the đường băng the third (56 ms);
  // a bar starts 100 ms after its part, then each 40 ms after the one before.
  const steps = (count: number, first: number) =>
    Array.from({ length: count }, (_, index) => ({ name: 'grow', start: first + index * 40 }));
  expect(starts).toEqual([...steps(ofLead, 128), ...steps(ofRunway, 156)]);
});

test('Tháng này shows the lưới from this week; a day opens its list, a row the profile, and the way back is Forecast', async ({
  page,
}) => {
  await openForecast(page);

  const grid = lead(page, GRID);
  await expect(lead(page, STRIP)).toHaveCount(0);
  // Three rows from the week of hôm nay; the last runs into October.
  await expect(grid).toContainText('14/09 – 19/09tuần này');
  await expect(grid).toContainText('21/09 – 26/09');
  await expect(grid).toContainText('28/09 – 03/10sang tháng 10');
  await expect(grid.getByText('13/09')).toHaveCount(0);
  // Monday 14/09 is gone by and 01/10 – 03/10 are after the month: struck through, nothing to press.
  await expect(grid.getByText('đã qua', { exact: true })).toHaveCount(1);
  await expect(grid.getByText('tháng 10', { exact: true })).toHaveCount(3);
  await expect(grid.getByRole('button', { name: /14\/09|0[123]\/10/ })).toHaveCount(0);

  const today = dayButton(page, GRID, 'Thứ Ba 15/09');
  await expect(today).toHaveAccessibleName(/^Thứ Ba 15\/09 .+ \d+ lịch/);
  await expect(today).toHaveAttribute('aria-expanded', 'false');
  // Hôm nay has the green edge, the other days the hairline.
  const green = await todayGreen(page);
  expect(await edge(today)).toContain(green);
  expect(await edge(dayButton(page, GRID, 'Thứ Tư 16/09'))).not.toContain(green);
  const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
  const before = await pageHeight();
  await today.click();
  const list = page.getByRole('dialog', { name: 'Thứ Ba 15/09/2026' });
  await expect(list).toBeFocused();
  // With no room under its day the list stands above it: the page is no longer for it.
  expect(await pageHeight()).toBe(before);
  await expect(today).toHaveAttribute('aria-expanded', 'true');
  await expect(list.getByRole('heading')).toContainText(/\d+ lịch · Toàn bộ$/);
  const rows = list.getByRole('link');
  expect(await rows.count()).toBe(Number(/(\d+) lịch/.exec(await today.innerText())?.[1]));
  // Each row: the customer and its stage, the RM and the team, then the case size or its lack.
  await expect(rows.first()).toContainText(/N[123]/);
  await expect(rows.first()).toContainText(/RM .+ · /);
  await expect(list).toContainText('Chỉ gồm lịch Đã lên lịch của KH đang ở N3 / N2 / N1.');

  // Esc closes it, the focus back on its day; another day moves it there.
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(today).toBeFocused();
  await today.click();
  await expect(list).toBeVisible();
  await dayButton(page, GRID, 'Thứ Tư 16/09').click();
  await expect(list).toHaveCount(0);
  const next = page.getByRole('dialog', { name: 'Thứ Tư 16/09/2026' });
  await expect(next).toBeVisible();
  // A press outside the list closes it, among the days too: a struck cell, the name of a row.
  await grid.getByText('đã qua', { exact: true }).click();
  await expect(next).toHaveCount(0);
  await today.click();
  await expect(list).toBeVisible();
  await grid.getByText('21/09 – 26/09').click();
  await expect(list).toHaveCount(0);
  // So does the focus going past its last row, to the day after.
  await today.click();
  await rows.last().focus();
  await page.keyboard.press(tabKey(page));
  await expect(dayButton(page, GRID, 'Thứ Tư 16/09')).toBeFocused();
  await expect(list).toHaveCount(0);

  await today.click();
  // The first line of a row is its hour when it has one, then the customer and its stage.
  const name = (await rows.first().innerText())
    .split('\n')
    .find((line) => !/^\d\d:\d\d$/.test(line))!
    .replace(/\s*N[123]$/, '');
  await rows.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  await page.getByRole('link', { name: '← Forecast' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forecast');
  await expect(side(page, 'Tháng này')).toBeChecked();
  await expect(grid).toBeVisible();
});

test('Tuần này shows the dải tuần, a card a lịch; a card opens the profile, and the way back keeps the week', async ({
  page,
}) => {
  await openForecast(page);
  await side(page, 'Tuần này').click();

  const strip = lead(page, STRIP);
  await expect(lead(page, GRID)).toHaveCount(0);
  for (const day of ['Thứ Hai 14/09', 'Thứ Ba 15/09', 'Thứ Bảy 19/09']) {
    await expect(strip).toContainText(day);
  }
  await expect(strip).not.toContainText(/Chủ nhật|20\/09/);
  // Monday is gone by: no sum, no card, nothing to press.
  await expect(strip).toContainText('Thứ Hai 14/09đã qua');
  await expect(dayButton(page, STRIP, 'Thứ Hai')).toHaveCount(0);
  // As many cards as the lịch the card of dự kiến counts in the week.
  const counted = /(\d+) lịch có case size(?: · (\d+) lịch khác)?/.exec(
    await lead(page, WEEK).innerText(),
  )!;
  const missing = /(\d+) lịch thiếu case size/.exec(await lead(page, WEEK).innerText());
  const cards = strip.getByRole('link');
  await expect(cards).toHaveCount(
    Number(counted[1]) + Number(counted[2] ?? 0) + Number(missing?.[1] ?? 0),
  );

  // The head of a day opens the same list as its cell of the lưới; that of hôm nay is green.
  expect(await edge(dayButton(page, STRIP, 'Thứ Ba 15/09'))).toContain(await todayGreen(page));
  await dayButton(page, STRIP, 'Thứ Ba 15/09').click();
  await expect(page.getByRole('dialog', { name: 'Thứ Ba 15/09/2026' })).toBeFocused();
  await page.keyboard.press('Escape');

  await cards.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('link', { name: '← Forecast' }).click();
  await expect(side(page, 'Tuần này')).toBeChecked();
  await expect(strip).toBeVisible();
});

test('with the names masked, neither the cards nor the list of a day show a full name', async ({
  page,
}) => {
  const names = await seededNames(page);
  await nav(page, 'Forecast').click();
  await side(page, 'Tuần này').click();
  const today = dayButton(page, STRIP, 'Thứ Ba 15/09');
  await today.click();
  const list = page.getByRole('dialog', { name: 'Thứ Ba 15/09/2026' });
  await expect(list).toBeVisible();
  expect((await fullNamesShown(page, names)).length).toBeGreaterThan(1);

  await page.keyboard.press('Escape');
  await page.getByRole('banner').getByRole('button', { name: 'Che tên khách hàng' }).click();
  await today.click();
  await expect(list).toBeVisible();
  expect(await fullNamesShown(page, names)).toEqual([]);
  // The first letters stand for the name, on a card and in the list.
  const initials = /(\p{Lu}\. )+\p{Lu}\./u;
  await expect(lead(page, STRIP).getByRole('link').first()).toHaveText(initials);
  await expect(list.getByRole('link').first()).toHaveText(initials);
});

test('the words of a struck cell stand at 4.5:1 on its stripes too', async ({ page }) => {
  await openForecast(page);
  /** The lowest of the struck cells of the lưới and of the struck day of the dải tuần. */
  const lowest = async () => {
    const found: number[] = [];
    await side(page, 'Tháng này').click();
    for (const words of ['đã qua', 'tháng 10']) {
      const cell = lead(page, GRID).getByText(words, { exact: true }).first().locator('xpath=..');
      found.push(await lowestContrast(cell));
    }
    await side(page, 'Tuần này').click();
    const head = lead(page, STRIP).getByText('đã qua', { exact: true }).locator('xpath=..');
    found.push(await lowestContrast(head));
    return Math.min(...found);
  };

  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    expect(await lowest(), os).toBeGreaterThanOrEqual(4.5);
  }
  // The window of the macOS exe over the glass at its brightest (name-mask.spec.ts, PR 1414).
  await page.evaluate(() => {
    document.getElementById('exe-window-stand-in')?.remove();
    document.documentElement.dataset.backdrop = 'glass';
    document.documentElement.style.backgroundColor = 'rgb(80, 83, 91)';
  });
  expect(await lowest(), 'mac glass').toBeGreaterThanOrEqual(4.5);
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
  // The days give way to the block: neither the lưới nor, on Tuần này, the dải tuần.
  await expect(lead(page, GRID)).toHaveCount(0);
  await side(page, 'Tuần này').click();
  await expect(lead(page, STRIP)).toHaveCount(0);
  await side(page, 'Tháng này').click();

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
