import { maskName } from '../apps/desktop/src/shell/name-mask';
import { expect, test, type Locator, type Page } from './fixtures';
import {
  asExe,
  fullNamesShown,
  holdClock,
  lowestContrast,
  markOs,
  onBrightestGlass,
  pastTheWindow,
  pickScope,
  pressButton,
  readWorkbook,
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
const todayGreen = (page: Page) => painted(page, '--date-today');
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

/** The colour `token` paints, as a browser writes it. */
const painted = (page: Page, token: string) =>
  page.evaluate((token) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(${token})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);

/**
 * Books one more lịch, on 19/09, for the customer `link` opens, from its profile, then goes back
 * to Forecast: the customer then has two lịch in the week, the second a lịch khác once the first
 * carries its number.
 */
async function bookAgain(page: Page, link: Locator) {
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog');
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('19/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toHaveCount(0);
  await page.getByRole('link', { name: '← Forecast' }).click();
}

test('Forecast opens from the sidebar on Tháng này; the switch turns to the week, and the run keeps it', async ({
  page,
}) => {
  await openForecast(page);

  await expect(page).toHaveTitle('Forecast · Heritas L-CRM');
  await expect(screenSub(page)).toHaveText('Hôm nay Thứ Ba 15/09/2026 · Toàn bộ');
  await expect(side(page, 'Tháng này')).toBeChecked();
  // Beside the switch, from 1 280 px: the range and the days it leaves out (mockup `.fc-bar`).
  const note = page.getByText(/ → .+ · (chỉ Thứ Hai|Thứ Hai đã qua)/);
  await expect(note).toHaveText(
    'Hôm nay 15/09 → 30/09/2026 · chỉ Thứ Hai → Thứ Bảy, bỏ Chủ Nhật 20, 27',
  );
  const month = lead(page, MONTH);
  await expect(month).toContainText('tới cuối tháng, không tính Chủ Nhật');
  await expect(month).toContainText('15/09 – 30/09/2026');
  await expect(month.getByRole('listitem')).toHaveText([/^N1 /, /^N2 /, /^N3 /]);
  const ofMonth = await carrying(page, MONTH);

  await side(page, 'Tuần này').click();
  await expect(lead(page, WEEK)).toContainText('hôm nay → Thứ Bảy');
  await expect(lead(page, WEEK)).toContainText('15/09 – 19/09/2026');
  await expect(note).toHaveText(
    'Hôm nay Thứ Ba 15/09 → Thứ Bảy 19/09/2026 · Thứ Hai đã qua không tính',
  );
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
  await expect(card).toContainText(/tổng 3 team · đã đạt [\d.,]+%/);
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
  await expect(card).toContainText(/Team Sao Mai · đã đạt [\d.,]+%/);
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
  await expect(strip).not.toContainText(/Chủ Nhật|20\/09/);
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
  // A long list stands clear of the toolbar (68 px) and of the foot of the window, its rows
  // scrolling in it; scrolling the screen closes it, the focus back on its day.
  const busy = dayButton(page, STRIP, 'Thứ Bảy 19/09');
  await busy.click();
  const long = page.getByRole('dialog', { name: 'Thứ Bảy 19/09/2026' });
  const box = (await long.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(68);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.mouse.wheel(0, 120);
  await expect(long).toHaveCount(0);
  await expect(busy).toBeFocused();

  await cards.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('link', { name: '← Forecast' }).click();
  await expect(side(page, 'Tuần này')).toBeChecked();
  await expect(strip).toBeVisible();
});

// T-584: a customer with two cards in the week. Back from the profile, the focus is on the card
// opened, the last of them, not on the first one with the same link.
test('back from a profile opened by another card of its customer, the focus is on that card', async ({
  page,
}) => {
  await openForecast(page);
  await side(page, 'Tuần này').click();
  const cards = lead(page, STRIP).getByRole('link');
  const href = (await cards.first().getAttribute('href')) ?? '';
  const same = lead(page, STRIP).locator(`a[href="${href}"]`);
  const had = await same.count();
  const heading = page.getByRole('heading', { level: 1 });
  await cards.first().click();
  await expect(heading).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog');
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('19/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toHaveCount(0);
  await page.getByRole('link', { name: '← Forecast' }).click();

  await expect(same).toHaveCount(had + 1);
  await same.last().click();
  await expect(heading).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('link', { name: '← Forecast' }).click();
  await expect(same.last()).toBeFocused();
});

// NEON-1829-7 (T-619): "Mở" knows the card it opened by its lịch, not by its place among the
// cards of its customer. A lịch booked before it, on its profile, moves it one place on; back on
// Forecast the focus, and the page shrinking back, are on it still.
test('back from a profile where a lịch was booked before the card that opened it, focus and shrink are on that card', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openForecast(page);
  await side(page, 'Tuần này').click();
  const cards = lead(page, STRIP).getByRole('link');
  const href = (await cards.first().getAttribute('href')) ?? '';
  const same = lead(page, STRIP).locator(`a[href="${href}"]`);
  const had = await same.count();
  await bookAgain(page, cards.first());
  await expect(same).toHaveCount(had + 1);
  // Where the page shrinks back to, and where the focus is: their places among the "Mở" links.
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((update: () => void) => {
      const move = start(update);
      void move.updateCallbackDone.then(() => {
        const opens = [...document.querySelectorAll<HTMLElement>('main a[data-open]')];
        Object.assign(window, {
          shrunk: opens.findIndex(
            (link) => link.style.getPropertyValue('view-transition-name') === 'open',
          ),
        });
      });
      return move;
    }) as typeof document.startViewTransition;
  });
  const placeOf = (what: 'shrunk' | 'focus') =>
    page.evaluate((what) => {
      const opens = [...document.querySelectorAll('main a[data-open]')];
      return what === 'shrunk'
        ? (window as unknown as { shrunk: number }).shrunk
        : opens.indexOf(document.activeElement!);
    }, what);
  const heading = page.getByRole('heading', { level: 1 });

  await same.last().click();
  await expect(heading).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog');
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('18/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toHaveCount(0);
  await page.getByRole('link', { name: '← Forecast' }).click();

  await expect(same).toHaveCount(had + 2);
  await expect(same.last()).toBeFocused();
  await expect.poll(() => placeOf('shrunk')).toBe(await placeOf('focus'));
});

// Review of PR 1628 (mockup ui2.css `button.ap:hover`, `button.wk-h:hover`, `button.mc:hover`):
// under the pointer every card of the dải tuần lights, a lịch khác and a lịch thiếu too; the head
// of a day takes a deeper fill, a cell of the lưới the edge of a field and no fill.
test('under the pointer every card lights as the mockup draws it; a cell of the lưới takes the edge of a field', async ({
  page,
}) => {
  await openForecast(page);
  await side(page, 'Tuần này').click();
  const cards = lead(page, STRIP).getByRole('link');
  await bookAgain(page, cards.filter({ hasNotText: 'thiếu case size' }).first());
  /** The fill of `card`, and the one the mockup gives it under the pointer, of its own stage. */
  const fill = (card: Locator) =>
    card.evaluate((node) => {
      const probe = node.appendChild(document.createElement('i'));
      probe.style.background = 'color-mix(in srgb, var(--c) 16%, var(--fill-1))';
      const lit = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { now: getComputedStyle(node).backgroundColor, lit };
    });
  for (const kind of [/ tr$/, /theo lịch/, /thiếu case size/]) {
    const card = cards.filter({ hasText: kind }).first();
    await page.mouse.move(0, 0);
    const { lit } = await fill(card);
    await expect.poll(async () => (await fill(card)).now, String(kind)).not.toBe(lit);
    await card.hover();
    await expect.poll(async () => (await fill(card)).now, String(kind)).toBe(lit);
  }

  const background = (box: Locator) =>
    box.evaluate((node) => getComputedStyle(node).backgroundColor);
  const head = dayButton(page, STRIP, 'Thứ Tư 16/09');
  await head.hover();
  await expect.poll(() => background(head)).toContain(await painted(page, '--fill-2'));

  await side(page, 'Tháng này').click();
  const cell = dayButton(page, GRID, 'Thứ Tư 16/09');
  await page.mouse.move(0, 0);
  const still = await background(cell);
  await cell.hover();
  await expect.poll(() => edge(cell)).toContain(await painted(page, '--border-control'));
  expect(await background(cell)).toBe(still);
});

// Review of PR 1842 (Neon): the fill of a card under the pointer is lighter (mockup `button.ap:hover`),
// so its words are --text there, as `row-hover` lightens --text-3 of a row: a card of each kind on
// each stage reads 4.5:1 under the pointer, on the solid window and the brightest glass. At rest too:
// a lịch mang số writes --text there (T-626); and the head of a day under the pointer.
test('the words of every kind of card read 4.5:1 at rest and under the pointer, a head of a day under it, over the brightest glass too', async ({
  page,
}) => {
  await asExe(page);
  await openForecast(page);
  await side(page, 'Tuần này').click();
  const cards = lead(page, STRIP).getByRole('link');
  await bookAgain(page, cards.filter({ hasNotText: 'thiếu case size' }).first());
  await expect(cards.filter({ hasText: 'theo lịch' })).toHaveCount(1);
  // The fill and the words of a card go by its kind and its stage alone: one card of each, so the
  // step stays well inside the time of a test on CI (every card of the week ran past it).
  const kinds = await cards.evaluateAll((links) => {
    const seen = new Set<string>();
    return links.flatMap((link, index) => {
      const kind = `${link.dataset.role} ${getComputedStyle(link).getPropertyValue('--c')}`;
      if (seen.has(kind)) return [];
      seen.add(kind);
      return [index];
    });
  });
  // Lịch mang số and lịch thiếu on N1, N2 and N3, and the lịch khác.
  expect(kinds.length).toBeGreaterThanOrEqual(7);
  for (const on of ['the solid window', 'glass']) {
    if (on === 'glass') await onBrightestGlass(page);
    for (const index of kinds) {
      const card = cards.nth(index);
      const words = (await card.innerText()).replace(/\s+/g, ' ');
      await page.mouse.move(0, 0);
      expect(await lowestContrast(card), `${words} at rest, ${on}`).toBeGreaterThanOrEqual(4.5);
      await card.hover();
      expect(await lowestContrast(card), `${words}, ${on}`).toBeGreaterThanOrEqual(4.5);
    }
    // The head of a day under the pointer takes --fill-2 (mockup `button.wk-h:hover`).
    const head = lead(page, STRIP).getByRole('button').first();
    await head.hover();
    expect(await lowestContrast(head), `a head under the pointer, ${on}`).toBeGreaterThanOrEqual(
      4.5,
    );
  }
});

test('with the names masked, neither the cards nor a list of the screen show a full name', async ({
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

  // The lịch thiếu case size: the name read out for a field is masked too (review of PR 1628).
  await page.keyboard.press('Escape');
  await lead(page, WEEK)
    .getByRole('button', { name: /lịch thiếu case size · điền ngay$/ })
    .click();
  const missing = page.getByRole('dialog', { name: 'Lịch thiếu case size' });
  await expect(missing.getByRole('listitem').first()).toBeVisible();
  expect(await fullNamesShown(page, names)).toEqual([]);
  await expect(missing.getByRole('textbox').first()).toHaveAccessibleName(initials);
  await expect(missing.getByRole('listitem').first().locator('[title]').first()).toHaveAttribute(
    'title',
    initials,
  );
  // Saved, its toast names the customer by the first letters too.
  await missing.getByRole('textbox').first().fill('45 tr');
  await missing.getByRole('textbox').first().press('Enter');
  const toast = page.locator('[aria-live="polite"]').filter({ hasText: 'Đã cộng' });
  await expect(toast).toContainText(initials);
  expect(await fullNamesShown(page, names)).toEqual([]);

  // The list of the lịch of an RM.
  await page.keyboard.press('Escape');
  await pickScope(page, { team: 'Sao Mai', rm: 'Trần Văn Tuấn' });
  const schedule = page.getByRole('table', { name: 'Lịch của RM tới cuối tháng' });
  await expect(schedule.getByRole('link').first()).toHaveText(initials);
  expect(await fullNamesShown(page, names)).toEqual([]);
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
  await onBrightestGlass(page);
  expect(await lowest(), 'mac glass').toBeGreaterThanOrEqual(4.5);
});

// D5b (mockup `missHtml`, `#states`): the lịch thiếu case size, filled in place.
test('the lịch thiếu case size are listed from the card of dự kiến: one filled in is counted at once, 0 is refused', async ({
  page,
}) => {
  await openForecast(page);
  await side(page, 'Tuần này').click();
  const card = lead(page, WEEK);
  const open = card.getByRole('button', { name: /lịch thiếu case size · điền ngay$/ });
  const missing = Number.parseInt(await open.innerText(), 10);
  expect(missing).toBeGreaterThan(1);
  // Dự kiến of the week is short of 10 tỷ, so the 50 tỷ filled in below shows in it.
  const number = card.getByText(/^[\d.,]+ (tr|tỷ)$/).first();
  await expect(number).toHaveText(/ tr$|^\d(\.\d+)? tỷ$/);

  await open.click();
  const list = page.getByRole('dialog', { name: 'Lịch thiếu case size' });
  await expect(list).toBeFocused();
  await expect(list.getByRole('heading')).toContainText(
    `${missing} lịch · 15/09 – 19/09 · điền xong là cộng ngay`,
  );
  const rows = list.getByRole('listitem');
  await expect(rows).toHaveCount(missing);
  const field = rows.first().getByRole('textbox');
  await expect(field).toHaveAccessibleName(/^Case size dự kiến của lịch /);
  const who = await rows.first().innerText();
  // The day, hour and RM under a name are cut short in the narrow list: their title reads whole.
  for (const row of await rows.all()) {
    const when = row.getByText(/ · RM /);
    await expect(when).toHaveAttribute('title', await when.innerText());
  }
  // The name over them too (T-659), by the words drawn: cut short, a pointer reads it whole.
  const nameOf = (row: Locator) => row.locator('[title]').first();
  for (const row of await rows.all()) {
    const name = (await nameOf(row).textContent())!;
    expect(name).toMatch(/^\p{Lu}\p{Ll}* \p{L}/u);
    await expect(nameOf(row)).toHaveAttribute('title', name);
  }

  // Lưu with nothing typed says what to do (mockup forecast.html `#states`): nothing is sent.
  const save = rows.first().getByRole('button', { name: 'Lưu' });
  await save.click();
  await expect(rows.first()).toContainText('Nhập một số lớn hơn 0, hoặc đóng bảng để điền sau.');
  await expect(rows).toHaveCount(missing);
  // 0 is no case size (F19): refused in its field, the row stays and nothing is counted.
  await field.fill('0');
  await save.click();
  await expect(rows.first()).toContainText('Case size phải lớn hơn 0 (hoặc để trống).');
  await expect(rows).toHaveCount(missing);
  // Past 100 tỷ the field lets it by and the command refuses it (`#states`, the error of a save):
  // the row keeps the number with the reason, the other rows stay as they were.
  await field.fill('150 tỷ');
  await save.click();
  await expect(rows.first()).toContainText('Số tiền tối đa 100 tỷ đồng.');
  await expect(field).toHaveValue('150 tỷ');
  await expect(rows).toHaveCount(missing);

  // A number (F17): the row goes, the focus stays in the list, dự kiến has the number at once,
  // and a toast says what was added to which number (mockup `#states`, a case size filled in).
  await field.fill('50000000000');
  await expect(rows.first()).toContainText('50,000,000,000 VNĐ');
  await field.press('Enter');
  await expect(rows).toHaveCount(missing - 1);
  await expect(rows.first()).not.toHaveText(who);
  await expect(list).toBeFocused();
  await expect(number).toHaveText(/^5\d(\.\d+)? tỷ$/);
  const toast = page.locator('[aria-live="polite"]').filter({ hasText: 'Đã cộng' });
  await expect(toast).toContainText(/Đã cộng 50 tỷ của .+ vào Forecast · tuần này 5\d(\.\d+)? tỷ/);
  // The amount added in bold, as the mockup writes it (`<b class="num">`; review notes, T-620).
  await expect(toast.getByText('50 tỷ', { exact: true })).toHaveCSS('font-weight', '700');
  expect(await toast.innerText()).toContain(await number.innerText());
  await expect(open).toHaveText(`${missing - 1} lịch thiếu case size · điền ngay`);
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(open).toBeFocused();

  // The last one filled in: the list goes, and the line that says so takes the focus. Not so when
  // the count falls to 0 as the switch turns: a press gives the switch no focus on WebKit, as
  // `click()` here, and the focus stays where it was (review of PR 1628).
  await pickScope(page, { team: 'Sao Mai', rm: 'Trần Văn Tuấn' });
  await side(page, 'Tháng này').click();
  await expect(lead(page, MONTH)).toContainText('1 lịch thiếu case size');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await side(page, 'Tuần này').evaluate((radio: HTMLElement) => radio.click());
  await expect(lead(page, WEEK)).toContainText('Chưa có lịch nào trong khoảng');
  await expect(page.locator('body')).toBeFocused();
  await side(page, 'Tháng này').click();
  const last = lead(page, MONTH).getByRole('button', {
    name: '1 lịch thiếu case size · điền ngay',
  });
  await last.click();
  await list.getByRole('textbox').fill('45 tr');
  await list.getByRole('button', { name: 'Lưu' }).click();
  await expect(list).toHaveCount(0);
  await expect(lead(page, MONTH).getByText('Mọi lịch trong khoảng đã có case size')).toBeFocused();
});

// The list of lịch thiếu closes as the screen scrolls (ui2.js §19), with the numbers typed and not
// saved. Its own rows running out under the wheel are no scroll of the screen (review of PR 1628),
// nor is the page moving under it as "Lưu ý" turns the switch to the week (Neon on PR 1630).
test('the list of lịch thiếu stays open as its rows run out under the wheel, and as "Lưu ý" turns the switch on a screen scrolled down', async ({
  page,
}) => {
  await openForecast(page);
  await lead(page, MONTH)
    .getByRole('button', { name: /lịch thiếu case size · điền ngay$/ })
    .click();
  const list = page.getByRole('dialog', { name: 'Lịch thiếu case size' });
  await expect(list).toBeFocused();
  const field = list.getByRole('textbox').first();
  await field.fill('45 tr');
  const rows = list.getByRole('list');
  const overflow = await rows.evaluate((node) => node.scrollHeight - node.clientHeight);
  expect(overflow).toBeGreaterThan(0);
  const end = () =>
    rows.evaluate((node) => node.scrollTop + node.clientHeight >= node.scrollHeight - 1);
  // The wheel over the rows, notches enough to run them to their end and four more past it, then
  // time for a scroll of the page to close the list.
  await list.getByRole('listitem').first().hover();
  for (let notch = 0; notch < Math.ceil(overflow / 120) + 4; notch++) {
    await page.mouse.wheel(0, 120);
  }
  await expect.poll(end).toBe(true);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(list).toBeVisible();
  await expect(field).toHaveValue('45 tr');
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);

  // Tháng này scrolled to its foot, in the smallest window: "Lưu ý" turns the switch to the week
  // and asks for its list, which opens whole in sight and stays.
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Lưu ý: / })
    .click();
  await page
    .getByRole('dialog', { name: 'Lưu ý' })
    .getByRole('button', { name: /^\d+ lịch tuần này thiếu case size$/ })
    .click();
  await expect(side(page, 'Tuần này')).toBeChecked();
  await expect(list).toBeFocused();
  await page.waitForTimeout(300);
  await expect(list).toBeVisible();
  await expect(list).toBeInViewport({ ratio: 1 });
});

// D5b (mockup `tableCard`, `rmTable`, `#views`): last on the screen, by the góc nhìn.
test('the bảng Team → RM opens a team into its RM and a KPI into Sửa team; for an RM it is the list of its lịch', async ({
  page,
}) => {
  await openForecast(page);
  const table = page.getByRole('table', { name: 'Team → RM' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Team / RM',
    'Tuần này',
    'N1',
    'N2',
    'N3',
    'Tháng này',
    'Đã đạt',
    'KPI tháng · về đích',
  ]);
  // The three teams of the seed and Tổng, under the headers.
  await expect(table.getByRole('row')).toHaveCount(5);
  const total = table.getByRole('row').last();
  await expect(total).toContainText(/^Tổng/);
  // Tổng under a rule of its own, all of it of one weight (mockup `.tbl tr.total td`, as So sánh
  // team).
  const rule = await painted(page, '--text-3');
  for (const cell of [total.getByRole('rowheader'), ...(await total.getByRole('cell').all())]) {
    await expect(cell).toHaveCSS('border-top-width', '2px');
    await expect(cell).toHaveCSS('border-top-color', rule);
    await expect(cell).toHaveCSS('border-bottom-width', '0px');
    await expect(cell).toHaveCSS('font-weight', '700');
  }
  const team = table.getByRole('button', { name: /^Sao Mai/ });
  await expect(team).toHaveAttribute('aria-expanded', 'false');
  await team.click();
  await expect(team).toHaveAttribute('aria-expanded', 'true');
  // Its RM under it, none with a KPI.
  const tuan = table.getByRole('row', { name: /^Trần Văn Tuấn/ });
  await expect(tuan.getByRole('cell').last()).toHaveText('—');

  // The KPI of the team opens Sửa team at its KPI tháng; the row does not fold for it.
  const kpi = table.getByTitle('Sửa KPI tháng của team Sao Mai');
  await expect(kpi).toHaveText(/^[\d.,]+ (tr|tỷ) [\d.,]+%$/);
  // Enter on WebKit: a click there leaves the focus off the button, so none goes back to it.
  await pressButton(kpi);
  const dialog = page.getByRole('dialog', { name: 'Sửa team' });
  await expect(dialog.getByRole('textbox', { name: /^KPI tháng 09\/2026/ })).not.toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(kpi).toBeFocused();
  await expect(tuan).toBeVisible();
  // Pressed again, the team folds: its RM leave the table.
  await team.click();
  await expect(team).toHaveAttribute('aria-expanded', 'false');
  await expect(tuan).toHaveCount(0);

  // A team: its RM alone, Tổng with the KPI of the team.
  await pickScope(page, { team: 'Sao Mai' });
  const own = page.getByRole('table', { name: 'RM của team Sao Mai' });
  await expect(own.getByRole('columnheader').first()).toHaveText('RM');
  await expect(
    own.getByRole('row').last().getByTitle('Sửa KPI tháng của team Sao Mai'),
  ).toBeVisible();

  // An RM: the table turns into the list of its lịch to the end of the month.
  await pickScope(page, { team: 'Sao Mai', rm: 'Trần Văn Tuấn' });
  await expect(own).toHaveCount(0);
  const schedule = page.getByRole('table', { name: 'Lịch của RM tới cuối tháng' });
  await expect(schedule.getByRole('columnheader')).toHaveText([
    'Ngày',
    'Giờ',
    'Khách hàng',
    'Nhóm',
    'Case size dự kiến',
    'Trong Forecast',
  ]);
  const counted = /(\d+) lịch của KH N3 \/ N2 \/ N1/.exec(
    await lead(page, 'Lịch của RM tới cuối tháng').innerText(),
  )!;
  expect(Number(counted[1])).toBeGreaterThanOrEqual(await carrying(page, MONTH));
  await expect(schedule.getByRole('row')).toHaveCount(Number(counted[1]) + 1);
  await expect(schedule.getByRole('row').nth(1)).toContainText(
    /tính ở ngày này|không cộng: KH tính theo số ở lịch|chưa tính: thiếu case size/,
  );
  // Ngày, Giờ and Case size dự kiến are figures, in columns of even digits.
  for (const index of [0, 1, 4]) {
    await expect(schedule.getByRole('row').nth(1).getByRole('cell').nth(index)).toHaveCSS(
      'font-variant-numeric',
      'tabular-nums',
    );
  }
  // A name opens the profile, which goes back to Forecast.
  await schedule.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('link', { name: '← Forecast' }).click();
  await expect(schedule).toBeVisible();
});

// Review of PR 1790 (Neon, DR6-184): two lịch of one customer in the list of an RM are two links
// of one name; each says which lịch it opens, by its day and hour.
test('two lịch of one customer in the list of an RM tell their links apart by day and hour', async ({
  page,
}) => {
  await openForecast(page);
  await pickScope(page, { team: 'Sao Mai', rm: 'Trần Văn Tuấn' });
  const schedule = page.getByRole('table', { name: 'Lịch của RM tới cuối tháng' });
  const first = schedule.getByRole('link').first();
  const name = await first.innerText();
  await bookAgain(page, first);

  const same = schedule.getByRole('link').filter({ hasText: name });
  await expect(same).toHaveCount(2);
  const names = await Promise.all(
    (await same.all()).map((link) =>
      link.evaluate((node) => node.getAttribute('aria-label') ?? node.textContent),
    ),
  );
  expect(new Set(names).size).toBe(2);
  for (const label of names) expect(label).toMatch(new RegExp(`^${name} · T\\d \\d\\d/\\d\\d`));
});

// Neon on PR 1628 (golden F27, F28): on the last day of the month its week runs into the next one.
// An RM with lịch in those days alone has a Forecast tuần, so the screen is not empty, while its
// list to the end of the month is: the table says so under its headers.
test('on the last day of the month, the list of an RM with lịch only after it says it has none', async ({
  page,
}) => {
  await openForecast(page);
  // 30/09 by the page's clock, which the e2e day follows from the anchor (T-126).
  await page.clock.fastForward(15 * 24 * 60 * 60_000);
  await expect(screenSub(page)).toContainText('30/09/2026');
  await side(page, 'Tuần này').click();
  await pickScope(page, { team: 'Bình Minh', rm: 'Đỗ Văn Hà' });
  await expect(lead(page, WEEK)).toContainText('2 lịch có case size');
  const schedule = page.getByRole('table', { name: 'Lịch của RM tới cuối tháng' });
  await expect(schedule.getByRole('link')).toHaveCount(0);
  await expect(schedule).toContainText('RM chưa có lịch tới cuối tháng');
});

// Mockup forecast.html #dialogs: a KPI saved says so in a toast, set or cleared; a team saved with
// its KPI untouched says nothing. The labels of its colour and icon read as every field label.
test('Sửa team says the KPI tháng it sets or clears in a toast; its labels are field labels', async ({
  page,
}) => {
  await openForecast(page);
  const kpi = page
    .getByRole('table', { name: 'Team → RM' })
    .getByTitle('Sửa KPI tháng của team Sao Mai');
  const dialog = page.getByRole('dialog', { name: 'Sửa team' });
  const field = dialog.getByRole('textbox', { name: /^KPI tháng 09\/2026/ });
  const toast = page.locator('[aria-live="polite"]').filter({ hasText: 'KPI tháng' });
  const look = (name: RegExp) =>
    dialog
      .getByRole('group', { name })
      .locator('legend')
      .evaluate((node) => {
        const { fontSize, fontWeight, color } = getComputedStyle(node);
        return [fontSize, fontWeight, color];
      });
  await pressButton(kpi);
  const label = await dialog
    .locator('label')
    .filter({ hasText: /^Tên team/ })
    .evaluate((node) => {
      const { fontSize, fontWeight, color } = getComputedStyle(node);
      return [fontSize, fontWeight, color];
    });
  expect(await look(/^Màu chữ của tên team/)).toEqual(label);
  expect(await look(/^Icon/)).toEqual(label);
  // The page clock held from here: a toast shown stays, not leaving by itself in 4,2 s, so the
  // step that finds none can see one shown in error.
  await holdClock(page);
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(toast).toHaveCount(0);

  await pressButton(kpi);
  await field.fill('1.5 tỷ');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(toast).toContainText('Đã đặt KPI tháng 09/2026 của Sao Mai');
  await expect(toast).toContainText('1.5 tỷ');
  await pressButton(kpi);
  await field.fill('');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(toast).toContainText('Đã bỏ KPI tháng 09/2026 của Sao Mai');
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

  // The mark of the block is the icon of Forecast, as on the sidebar (mockup `#states`).
  const empty = page.getByRole('main').locator('section', {
    has: page.getByRole('heading', { level: 2, name: /^Chưa có lịch hẹn nào/ }),
  });
  const shapes = (icon: Locator) =>
    icon.evaluate((svg) => [...svg.children].map((shape) => shape.outerHTML).join(''));
  expect(await shapes(empty.locator('svg'))).toBe(
    await shapes(nav(page, 'Forecast').locator('svg')),
  );
  // Xem Toàn bộ picks the whole: the days are back where the block stood, the focus on them.
  await empty.getByRole('button', { name: 'Xem Toàn bộ' }).click();
  await expect(screenSub(page)).toContainText('Toàn bộ');
  await expect(lead(page, GRID)).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: GRID })).toBeFocused();
  await expect(empty).toHaveCount(0);
  await pickScope(page, { team: 'Sao Mai', rm });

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

test('Xuất Excel, last on the toolbar, in a window of 1 100 × 700 too, downloads the file of Forecast (E6b)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await openForecast(page);
  const buttons = page.getByRole('banner').getByRole('button');
  await expect(buttons.last()).toHaveText('Xuất Excel');
  const last = (await buttons.last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(1100);
  expect(await pastTheWindow(page)).toEqual([]);

  await pickScope(page, { team: 'Sao Mai' });
  // The names masked on screen: the file holds them in full.
  await page.getByRole('banner').getByRole('button', { name: 'Che tên khách hàng' }).click();
  const download = page.waitForEvent('download');
  await buttons.last().click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('forecast_team-sao-mai_2026-09-15.xlsx');
  const workbook = await readWorkbook(file);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Forecast',
    'Lịch hẹn',
    'Định nghĩa',
  ]);
  const schedule = workbook.getWorksheet('Lịch hẹn')!;
  expect(schedule.getCell('A2').text).toMatch(
    /^15\/09\/2026 – 30\/09\/2026 · Team Sao Mai · \d+ lịch · Lập lúc \d\d:\d\d ngày 15\/09\/2026$/,
  );
  const names = schedule.getColumn(4).values.slice(4) as string[];
  expect(names.length).toBeGreaterThan(0);
  for (const name of names) expect(name).not.toBe(maskName(name));
});
