import type ExcelJS from '../apps/desktop/node_modules/exceljs';
import { maskName } from '../apps/desktop/src/shell/name-mask';
import { expect, test, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  discoveryOutput,
  holdClock,
  holdSlowReads,
  paletteKey,
  panelOf,
  pickPeriodKind,
  pickScope,
  pressButton,
  releaseRead,
  scopePill,
  screenSub,
  stubChatGptWeb,
  tabKey,
  useOpenCode,
  workbookOf,
} from './support';

// VA9 (mockup search-rm-team.html #now): "Lưu ý", a pill between the name of the screen and its
// buttons on every screen, with the next appointment of the scope picked and the time left; a
// press opens the panel of today under it.

const toolbar = (page: Page) => page.getByRole('banner');
const pill = (page: Page) => toolbar(page).getByRole('button', { name: /^Lưu ý: / });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Lưu ý' });
const rows = (page: Page) => panel(page).getByRole('listitem');
/** The row of the next appointment: the time left until it in place of a status. */
const nextRow = (page: Page) => rows(page).filter({ hasText: /còn \d|đến giờ/ });

/**
 * 13:00 on the e2e day, the page's clock held there: the morning has passed, the afternoon is
 * still ahead, and the minutes left stay as read.
 */
async function toOnePm(page: Page) {
  await page.clock.fastForward('03:30:00');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1_000));
}

test('the pill is on every screen, between the name of the screen and its buttons', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  for (const screen of [
    'Tổng quan',
    'Lịch hẹn',
    'Khách hàng',
    'Forecast',
    'Báo cáo',
    'Team & nhân sự',
    'Cài đặt',
  ]) {
    await nav.getByRole('link', { name: screen }).click();
    await expect(toolbar(page).getByRole('heading', { level: 1 })).toHaveText(screen);
    await expect(pill(page)).toBeVisible();
    await expect(pill(page)).toHaveAttribute('aria-expanded', 'false');
  }
});

test('a press opens the panel of today: by time, the next one on gold, Ghi kết quả for one passed', async ({
  page,
}) => {
  await page.goto('/#/customers');
  await toOnePm(page);
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: \d\d:\d\d .+ · (còn \d|đến giờ)/);
  await pill(page).click();
  await expect(panel(page)).toBeFocused();
  await expect(panel(page).getByRole('heading', { name: /^Hôm nay/ })).toContainText(
    'Thứ Ba 15/09/2026 · Toàn bộ',
  );
  // By time, those with no time last.
  const times = (await rows(page).allTextContents()).map((row) => row.slice(0, 5));
  const timed = times.filter((time) => /^\d\d:\d\d$/.test(time));
  expect(timed).toEqual([...timed].sort());
  // The next one is the one the pill names, and the only one on gold.
  await expect(nextRow(page)).toHaveCount(1);
  const [, time, name] = /^Lưu ý: (\d\d:\d\d) (.+) · /.exec(
    (await pill(page).getAttribute('aria-label'))!,
  )!;
  await expect(nextRow(page)).toContainText(`${time}${name}`);
  const fills = await rows(page).evaluateAll((items) =>
    items.map((item) => getComputedStyle(item).backgroundColor),
  );
  const clear = 'rgba(0, 0, 0, 0)';
  expect(fills.filter((fill) => fill !== clear)).toHaveLength(1);

  // A session of the morning with no outcome: Ghi kết quả opens 6c; closed, the focus is back.
  const passed = rows(page).filter({ hasText: 'Chưa ghi kết quả' }).first();
  await passed.getByRole('button', { name: 'Ghi kết quả' }).click();
  const outcome = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  await expect(outcome).toBeVisible();
  await expect(panel(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(outcome).toBeHidden();
  await expect(pill(page)).toBeFocused();

  // Esc closes the panel, the focus back on the pill; so does a press outside.
  await pill(page).press('Enter');
  await expect(panel(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(pill(page)).toBeFocused();
  await pill(page).click();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(panel(page)).toBeHidden();
  // A press outside on what takes no focus: the focus back on the pill, as from a menu (review #1411).
  await pill(page).click();
  await expect(panel(page)).toBeFocused();
  const at = (await pill(page).boundingBox())!;
  await page.mouse.click(at.x - 24, at.y + at.height / 2);
  await expect(panel(page)).toBeHidden();
  await expect(pill(page)).toBeFocused();
  // The focus going elsewhere closes it too, and stays where it went.
  await pill(page).press('Enter');
  await expect(panel(page)).toBeFocused();
  const eye = toolbar(page).getByRole('button', { name: 'Che tên khách hàng' });
  await eye.focus();
  await expect(panel(page)).toBeHidden();
  await expect(eye).toBeFocused();
});

// DS-28 (mockup #now, the row `ag next`: "Case size dự kiến 30 tr · RM … · Sao Mai").
test('the next appointment reads its expected case size first under the name, and no other row does', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  // Booked for 13:30 today with a case size: the seed books none from 11:00 to 14:00, so at 13:00
  // it is the next one.
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  await dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('15/9');
  await dialog.getByRole('textbox', { name: /^Giờ/ }).fill('13:30');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('textbox', { name: /^Case size dự kiến/ }).fill('45 tr');
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  await toOnePm(page);
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: 13:30 .+ · còn 30 phút$/);
  const [, name] = /^Lưu ý: 13:30 (.+) · còn 30 phút$/.exec(
    (await pill(page).getAttribute('aria-label'))!,
  )!;
  await pill(page).click();
  // Right after the name, then the RM and the team, as before.
  await expect(nextRow(page)).toContainText(`13:30${name}Case size dự kiến 45 tr · RM `);
  await expect(nextRow(page)).toHaveText(/Case size dự kiến 45 tr · RM [^·]+ · [^·]+còn 30 phút$/);
  await expect(rows(page).filter({ hasText: 'Case size dự kiến' })).toHaveCount(1);

  // DS-34: the column cuts that line with an ellipsis, so its words are its `title`, read on a
  // hover; so are the name's, and those of the line of a session with no outcome.
  const line = nextRow(page).getByTitle(/^Case size dự kiến 45 tr · RM [^·]+ · [^·]+$/);
  expect(await line.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  expect(await line.textContent()).toBe(await line.getAttribute('title'));
  await expect(nextRow(page).getByTitle(name!, { exact: true })).toHaveText(name!);
  const passed = rows(page).filter({ hasText: 'Chưa ghi kết quả' }).first();
  const unrecorded = passed.getByTitle(/^Chưa ghi kết quả · RM [^·]+ · [^·]+$/);
  expect(await unrecorded.textContent()).toBe(await unrecorded.getAttribute('title'));
});

test('"Cần làm" counts the sessions passed with no outcome and leads to Lịch hẹn', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await toOnePm(page);
  await pill(page).click();
  const todo = panel(page).getByRole('button', { name: /^\d+ buổi chưa ghi kết quả$/ });
  await expect(todo).toBeVisible();
  await todo.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch hẹn');
  await expect(panel(page)).toBeHidden();
  // Another screen gives the focus to its name; on Lịch hẹn itself it is back on the pill.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await pill(page).click();
  await todo.click();
  await expect(panel(page)).toBeHidden();
  await expect(pill(page)).toBeFocused();
});

// D6 (mockup #now, "Cần làm"; luật 3 of Điểm nhấn reads the same count).
test('"Cần làm" counts the lịch thiếu case size of this week and opens their list on Forecast; a team with none has no line', async ({
  page,
}) => {
  await page.goto('/#/reports');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const name = page.getByRole('heading', { level: 1 });
  await pill(page).click();
  const missing = panel(page).getByRole('button', { name: /^\d+ lịch tuần này thiếu case size$/ });
  const count = Number.parseInt(await missing.innerText(), 10);
  await missing.click();
  await expect(name).toHaveText('Forecast');
  await expect(panel(page)).toBeHidden();
  // The week, the very count on its card, and the list open with the focus in it.
  await expect(page.getByRole('radio', { name: 'Tuần này' })).toBeChecked();
  const open = page.getByRole('button', { name: `${count} lịch thiếu case size · điền ngay` });
  const list = page.getByRole('dialog', { name: 'Lịch thiếu case size' });
  await expect(list).toBeFocused();
  await expect(list.getByRole('listitem')).toHaveCount(count);
  // Esc gives the focus to the button of the list, though no press on it opened the list.
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(open).toBeFocused();
  // On Forecast itself, from Tháng này: the same.
  await page.getByRole('radio', { name: 'Tháng này' }).click();
  await pill(page).click();
  await missing.click();
  await expect(list).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();

  // A team with no lịch has no line, on Tổng quan as on every screen: the count is of the scope
  // Forecast opens on, so no ask reaches a Forecast with no list to open.
  await nav.getByRole('link', { name: 'Team & nhân sự' }).click();
  await page.getByRole('button', { name: '+ Team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Team mới' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill('Thử');
  await dialog.getByRole('button', { name: 'Tạo team' }).click();
  await nav.getByRole('link', { name: 'Lịch hẹn' }).click();
  await pickScope(page, { team: 'Thử' });
  await pill(page).click();
  await expect(panel(page)).toContainText('Không còn buổi nào chưa ghi kết quả.');
  await expect(missing).toHaveCount(0);
  await page.keyboard.press('Escape');
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(screenSub(page)).toContainText('Team Thử');
  await pill(page).click();
  await expect(panel(page).getByRole('heading', { name: /^Hôm nay/ })).toContainText('Team Thử');
  await expect(missing).toHaveCount(0);
  await page.keyboard.press('Escape');
  // Toàn bộ picked there: the line is back, and still opens the list.
  await pickScope(page, 'all');
  await pill(page).click();
  await missing.click();
  await expect(name).toHaveText('Forecast');
  await expect(list.getByRole('listitem')).toHaveCount(count);
});

test('the pill and its panel follow the scope picked on the toolbar', async ({ page }) => {
  await page.goto('/#/appointments');
  await toOnePm(page);
  await pickScope(page, { team: 'Sao Mai' });
  await pill(page).click();
  await expect(panel(page).getByRole('heading', { name: /^Hôm nay/ })).toContainText(
    'Team Sao Mai',
  );
  // Every row of the panel is of an RM of the team.
  const teams = await rows(page).allTextContents();
  for (const row of teams) expect(row).toContain('Sao Mai');
  await page.keyboard.press('Escape');

  // Tổng quan keeps the team picked, as its pill says: so does "Lưu ý".
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Tổng quan' })
    .click();
  await pill(page).click();
  await expect(panel(page).getByRole('heading', { name: /^Hôm nay/ })).toContainText(
    'Team Sao Mai',
  );
  expect(await rows(page).allTextContents()).toEqual(teams);
});

// T-695: the pill reads the appointments still booked and those of its day, not the whole table.
test('the pill follows a booking and its cancellation; past midnight the open panel has every appointment of the new day', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  // 23:58 on the e2e day: Sao Mai has none left, so the pill says the next of tomorrow.
  await page.clock.fastForward('14:28:00');
  await holdClock(page);
  await pickScope(page, { team: 'Sao Mai' });
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Hết lịch hôm nay · kế tiếp T4 16\/09 /);
  const before = (await pill(page).getAttribute('aria-label'))!;
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  await dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  const rm = dialog.getByRole('combobox', { name: /^RM/ });
  const ofTeam = (await rm.locator('option').allTextContents()).find((o) => o.endsWith('Sao Mai'));
  await rm.selectOption({ label: ofTeam! });
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('16/9');
  await dialog.getByRole('textbox', { name: /^Giờ/ }).fill('06:15');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Hết lịch hôm nay · kế tiếp T4 16/09 06:15');
  // Cancelled a day ahead: no longer the next one, and not yet of the day of the pill.
  await page.getByRole('button', { name: 'Ghi kết quả' }).click();
  await dialog.getByRole('radio', { name: 'Hủy', exact: true }).check();
  await dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(pill(page)).toHaveAccessibleName(before);

  await pill(page).click();
  const today = panel(page).getByRole('heading', { name: /^Hôm nay/ });
  await expect(today).toContainText('Thứ Ba 15/09/2026');
  await page.clock.fastForward(2 * 60_000);
  await expect(today).toContainText('Thứ Tư 16/09/2026');
  await expect(rows(page).first()).toHaveText(/^06:15.+Hủy$/);
  await expect(nextRow(page)).toHaveCount(1);
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: \d\d:\d\d .+ · còn \d/);
});

test('a narrow window leaves the name out of the pill; the mask hides it in the pill and the panel', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await toOnePm(page);
  const wide = (await pill(page).getAttribute('aria-label'))!;
  const [, time, name, left] = /^Lưu ý: (\d\d:\d\d) (.+) · (.+)$/.exec(wide)!;
  await expect(pill(page)).toContainText(name!);

  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: ${time} ${left}`);
  await expect(pill(page)).not.toContainText(name!);
  // Every button of the toolbar of Báo cáo is still in the window, after the pill.
  const buttons = toolbar(page).getByRole('button');
  const last = (await buttons.last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(1100);
  const [title, heads] = await Promise.all([
    toolbar(page).getByRole('heading', { level: 1 }).boundingBox(),
    pill(page).boundingBox(),
  ]);
  expect(heads!.x).toBeGreaterThanOrEqual(title!.x + title!.width);
  // The time left whole, the pill clear of the eye after it.
  const timeLeft = pill(page).locator('span').last();
  expect(await timeLeft.evaluate((span) => span.scrollWidth <= span.clientWidth)).toBe(true);
  const eye = await toolbar(page).getByRole('button', { name: 'Che tên khách hàng' }).boundingBox();
  expect(heads!.x + heads!.width).toBeLessThanOrEqual(eye!.x);

  await page.setViewportSize({ width: 1440, height: 900 });
  await toolbar(page).getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: ${time} ${maskName(name!)} · ${left}`);
  await pill(page).click();
  await expect(nextRow(page)).toContainText(maskName(name!));
  await expect(panel(page)).not.toContainText(name!);
  // DS-34: so does the `title` of the name, what a hover reads.
  await expect(nextRow(page).getByTitle(maskName(name!), { exact: true })).toHaveText(
    maskName(name!),
  );
  await expect(panel(page).getByTitle(name!)).toHaveCount(0);
});

/** The screens whose toolbar follows the scope picked (Tổng quan has its own, every team). */
const SCOPED = ['Lịch hẹn', 'Khách hàng', 'Forecast', 'Báo cáo', 'Team & nhân sự', 'Cài đặt'];

test('once today has none left, a narrow window cuts "kế tiếp …" first, "Hết lịch hôm nay" whole (review #1507)', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  // 21:30 on the e2e day, past the last appointment of Sao Mai.
  await page.clock.fastForward('12:00:00');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1_000));
  await pickScope(page, { team: 'Sao Mai' });
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  /** The width of each phrase on the pill: "Hết lịch hôm nay", the dot, "kế tiếp …". */
  const phrases = async (screen: string) => {
    await nav.getByRole('link', { name: screen }).click();
    await expect(toolbar(page).getByRole('heading', { level: 1 })).toHaveText(screen);
    await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Hết lịch hôm nay · kế tiếp /);
    const spans = await pill(page).evaluate((button) =>
      [...button.querySelectorAll(':scope > span')].map((span) => ({
        text: span.textContent,
        width: span.getBoundingClientRect().width,
      })),
    );
    // The widths of these words, not of another part of the pill (review of PR 1525).
    expect(
      spans.map(({ text }) => text),
      screen,
    ).toEqual(['Hết lịch hôm nay', '·', expect.stringMatching(/^kế tiếp /)]);
    return spans.map(({ width }) => width);
  };
  // Whole in a wide window; a phrase shorter by any part of a pixel ends in an ellipsis.
  const whole = new Map<string, number[]>();
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const screen of SCOPED) whole.set(screen, await phrases(screen));
  await page.setViewportSize({ width: 1100, height: 700 });
  for (const screen of SCOPED) {
    const [dayOver, , next] = await phrases(screen);
    const [wholeDayOver, , wholeNext] = whole.get(screen)!;
    expect(Math.abs(dayOver! - wholeDayOver!), screen).toBeLessThan(0.01);
    // Báo cáo, its toolbar the fullest, cuts "kế tiếp …" (Issue #1516); the others show it whole.
    if (screen === 'Báo cáo') {
      expect(next!, `${screen}: ${next} of ${wholeNext} px`).toBeLessThan(wholeNext! - 0.01);
    } else expect(Math.abs(next! - wholeNext!), screen).toBeLessThan(0.01);
    // DS-37: no phrase has a `title` of its own, cut or whole: a hover reads the pill's.
    await expect(pill(page).locator('[title]'), screen).toHaveCount(0);
    // DS-36: a phrase cut, the pill reads all of its words under the pointer, and only there;
    // every phrase whole, it takes no `title`.
    await pill(page).hover();
    if (screen === 'Báo cáo') {
      const all = (await pill(page).getAttribute('aria-label'))!.slice('Lưu ý: '.length);
      await expect(pill(page)).toHaveAttribute('title', all);
    } else await expect(pill(page)).not.toHaveAttribute('title');
    await page.mouse.move(0, 0);
    await expect(pill(page)).not.toHaveAttribute('title');
    // Every button of the toolbar still in the window, the pill clear of the eye after it.
    const last = (await toolbar(page).getByRole('button').last().boundingBox())!;
    expect(last.x + last.width, screen).toBeLessThanOrEqual(1100);
    const [heads, eye] = await Promise.all([
      pill(page).boundingBox(),
      toolbar(page).getByRole('button', { name: 'Che tên khách hàng' }).boundingBox(),
    ]);
    expect(heads!.x + heads!.width, screen).toBeLessThanOrEqual(eye!.x);
  }
});

// DS-36 (review of PR 1679): "kế tiếp …" gives way first, down to nothing, where no pointer
// reaches its own `title`.
test('once today has none left, a pill with "kế tiếp …" cut to nothing reads all of its words under the pointer', async ({
  page,
}) => {
  // A team of a long name: its scope takes the room of the toolbar of Báo cáo, the fullest.
  const team = 'Sao Mai của những ngày đầu mùa thu';
  await page.goto('/#/team');
  await page
    .getByRole('region', { name: 'Team', exact: true })
    .getByRole('button', { name: /^Sao Mai / })
    .click();
  await page
    .getByRole('region', { name: 'Thành viên team Sao Mai' })
    .getByRole('button', { name: 'Sửa team' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Sửa team' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill(team);
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog).toBeHidden();
  // 19:00 on the e2e day, half an hour before the last appointments of the team.
  await page.clock.fastForward('09:30:00');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1_000));
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Báo cáo' })
    .click();
  await pickScope(page, { team });
  // DS-37: with one of today still ahead too, the time left cut to nothing in the narrow window.
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: \d\d:\d\d còn \d+ phút$/);
  const ahead = (await pill(page).getAttribute('aria-label'))!.slice('Lưu ý: '.length);
  const left = pill(page).getByText(/^còn /);
  await expect.poll(() => left.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  await pill(page).hover();
  await expect(pill(page)).toHaveAttribute('title', ahead);
  await page.mouse.move(0, 0);
  // 21:30, past the last appointment of the team.
  await page.clock.fastForward('02:30:00');
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Hết lịch hôm nay · kế tiếp /);
  const all = (await pill(page).getAttribute('aria-label'))!.slice('Lưu ý: '.length);

  // Wide enough for every phrase: no `title`, under the pointer or not.
  const next = pill(page).getByText(all.split(' · ')[1]!, { exact: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => next.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await pill(page).hover();
  await expect(pill(page)).not.toHaveAttribute('title');

  await page.mouse.move(0, 0);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(() => next.evaluate((node) => node.getBoundingClientRect().width)).toBe(0);
  await expect(pill(page)).not.toHaveAttribute('title');
  await pill(page).hover();
  await expect(pill(page)).toHaveAttribute('title', all);
  await page.mouse.move(0, 0);
  await expect(pill(page)).not.toHaveAttribute('title');
});

// DS-37 (review of PR 1689): a scope with no appointment ahead has the one phrase, cut as any other.
test('with no appointment ahead, "Không có lịch hẹn sắp tới" cut in a narrow window reads whole under the pointer', async ({
  page,
}) => {
  // A new team, no RM in it yet: its long name takes the room of the toolbar of Báo cáo.
  const team = 'Đội của những ngày đầu mùa thu năm nay';
  await page.goto('/#/team');
  await page.getByRole('button', { name: '+ Team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Team mới' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill(team);
  await dialog.getByRole('button', { name: 'Tạo team' }).click();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Báo cáo' })
    .click();
  await pickScope(page, { team });
  const none = 'Không có lịch hẹn sắp tới';
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: ${none}`);
  const words = pill(page).getByText(none, { exact: true });

  // Wide enough for the phrase: no `title`, under the pointer or not.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect
    .poll(() => words.evaluate((node) => node.scrollWidth <= node.clientWidth))
    .toBe(true);
  await pill(page).hover();
  await expect(pill(page)).not.toHaveAttribute('title');

  await page.mouse.move(0, 0);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(() => words.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  await pill(page).hover();
  await expect(pill(page)).toHaveAttribute('title', none);
  await page.mouse.move(0, 0);
  await expect(pill(page)).not.toHaveAttribute('title');
});

// DS-37 (review of PR 1689): what is cut is measured again as the words or the width change, not
// only as the pointer comes onto the pill.
test('the pointer kept still on the pill, its `title` follows the words and the width of now', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await pickScope(page, { team: 'Sao Mai' });
  // 19:00 on the e2e day, half an hour before the last appointments of Sao Mai.
  await page.clock.fastForward('09:30:00');
  await holdClock(page);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: \d\d:\d\d còn \d+ phút$/);
  // The pointer at the middle of the pill, where it stays: a place on the pill at every step.
  const box = (await pill(page).boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  const stillOn = () =>
    pill(page).evaluate((button, [x, y]) => button.contains(document.elementFromPoint(x, y)), at);
  await page.mouse.move(...at);
  // The time and the time left, whole.
  await expect(pill(page)).not.toHaveAttribute('title');

  // Past the last one, "kế tiếp …" is cut on Báo cáo: the pill takes its `title` there and then.
  await page.clock.fastForward('01:00:00');
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Hết lịch hôm nay · kế tiếp /);
  const all = (await pill(page).getAttribute('aria-label'))!.slice('Lưu ý: '.length);
  expect(await stillOn()).toBe(true);
  await expect(pill(page)).toHaveAttribute('title', all);
  // Wider, every phrase whole, the `title` goes; narrower, it is back. Both under 1 240 px, where
  // the pill leaves out the name: the widths of its phrases are what is watched.
  await page.setViewportSize({ width: 1230, height: 700 });
  expect(await stillOn()).toBe(true);
  await expect(pill(page)).not.toHaveAttribute('title');
  await page.setViewportSize({ width: 1100, height: 700 });
  expect(await stillOn()).toBe(true);
  await expect(pill(page)).toHaveAttribute('title', all);
});

// DS-38 (review of PR 1693): so is the line under the name of the screen, its words drawn there
// by the screen through a portal.
test('the pointer kept still on the line under the name of the screen, its `title` follows the words and the width of now', async ({
  page,
}) => {
  // A team of a long name: at 1 100 px the line keeps the least room it can have, 80 px, whatever
  // its words, so a change of them alone changes no size.
  const team = 'Đội của những ngày đầu mùa thu năm nay';
  await page.goto('/#/team');
  await page.getByRole('button', { name: '+ Team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Team mới' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill(team);
  await dialog.getByRole('button', { name: 'Tạo team' }).click();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Tổng quan' })
    .click();
  await pickScope(page, { team });
  await page.setViewportSize({ width: 1100, height: 700 });
  const sub = screenSub(page);
  await expect(sub).toHaveText(`Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Team ${team}`);
  // The pointer at the start of the line, where it stays: on the line at every width.
  const box = (await sub.boundingBox())!;
  const at = [box.x + 4, box.y + box.height / 2] as const;
  const stillOn = () =>
    sub.evaluate((line, [x, y]) => line.contains(document.elementFromPoint(x, y)), at);
  const cut = () => sub.evaluate((line) => line.scrollWidth > line.clientWidth);
  /** Cut under the pointer: the line reads its words of now whole. */
  const readsWhole = async () => {
    expect(await stillOn()).toBe(true);
    await expect.poll(cut).toBe(true);
    await expect(sub).toHaveAttribute('title', (await sub.textContent())!);
  };
  await page.mouse.move(...at);
  await readsWhole();
  // Wide enough for the line: the `title` goes; narrower, it is back.
  await page.setViewportSize({ width: 1920, height: 700 });
  expect(await stillOn()).toBe(true);
  await expect.poll(cut).toBe(false);
  await expect(sub).not.toHaveAttribute('title');
  await page.setViewportSize({ width: 1100, height: 700 });
  await readsWhole();
  // Its words change under the pointer, by the keyboard: the `title` says the new ones.
  await toolbar(page).getByRole('button', { name: 'Kỳ trước' }).focus();
  await page.keyboard.press('Enter');
  await expect(sub).toHaveText(/^Tháng 08\/2026 · /);
  await readsWhole();
  await page.mouse.move(0, 0);
  await expect(sub).not.toHaveAttribute('title');
});

// DS-38 (review of PR 1693): a layer gone from over a pointer kept still sends `pointerover` with
// no `pointerout`, so React's `onPointerEnter` never runs: the DOM's own enter does.
test('the command bar closed over a pointer kept still, the pill and the scope pill read their words again', async ({
  page,
  browserName,
}) => {
  await page.goto('/#/reports');
  await pickScope(page, { team: 'Sao Mai' });
  // 20:00 on the e2e day, past the last appointments of Sao Mai: "kế tiếp …" is cut on Báo cáo.
  await page.clock.fastForward('10:30:00');
  await holdClock(page);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Hết lịch hôm nay · kế tiếp /);
  const all = (await pill(page).getAttribute('aria-label'))!.slice('Lưu ý: '.length);
  const bar = page.getByRole('dialog', { name: 'Ô lệnh' });
  for (const [button, title] of [
    [pill(page), all],
    [scopePill(page), 'Team Sao Mai'],
  ] as const) {
    const box = (await button.boundingBox())!;
    const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
    await page.mouse.move(...at);
    await expect(button).toHaveAttribute('title', title);
    await page.keyboard.press(paletteKey(page));
    await expect(bar).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar).toBeHidden();
    // Edge sends the enter as the bar goes, the pointer still. WebKit is measured by macos.yml
    // only: a move of 1 px on the button, in case it sends the pointer's events as it moves.
    if (browserName === 'webkit') await page.mouse.move(at[0] + 1, at[1]);
    await expect(button).toHaveAttribute('title', title);
    await page.mouse.move(0, 0);
  }
});

// ---- Jobs in the background (VA9b-a, mockup #now, #states): Xuất Excel, a backup, an AI analysis ----

// The exe (`asExe`) holds its `export_write` at will, or fails it (`window.exe.failExports`).
const hold = (page: Page) => page.evaluate(() => window.exe.holdExports());
const release = (page: Page) => page.evaluate(() => window.exe.releaseExports());
const exportButton = (page: Page) => page.getByRole('button', { name: 'Xuất Excel', exact: true });
/** How many files `export_write` was given, failed or not. */
const writes = (page: Page) => page.evaluate(() => window.exe.exportBytes.length);
const jobRows = (page: Page) =>
  panel(page).getByRole('list', { name: 'Việc chạy nền' }).getByRole('listitem');
/** The pill on the next appointment, no job on it. */
const ON_APPOINTMENTS = /^Lưu ý: (\d\d:\d\d |Hết lịch hôm nay|Không có lịch hẹn sắp tới)/;
const SEPTEMBER = 'bao-cao_2026-09_toan-bo_2026-09-15.xlsx';

test('Xuất Excel runs on the pill, Báo cáo still in use; done, it says so about 3 s, then the next appointment', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/reports');
  await expect(pill(page)).toHaveAccessibleName(ON_APPOINTMENTS);
  await hold(page);
  await exportButton(page).click();
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang xuất Excel Báo cáo');
  await expect(pill(page)).toContainText('Đang xuất Excel Báo cáo');
  // Its time is not measured: a bar with no percent.
  await expect(pill(page).getByRole('progressbar', { name: 'Tiến độ' })).toBeVisible();
  await expect(pill(page)).not.toContainText('%');
  // The screen is in use meanwhile.
  await pickPeriodKind(page, 'Năm');
  await expect(screenSub(page)).toContainText('Năm 2026');

  // The clock held from before the file is written: "Đã xuất" stays until 3 s have run.
  await holdClock(page);
  await release(page);
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã xuất ${SEPTEMBER}`);
  await page.clock.runFor(2_900);
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã xuất ${SEPTEMBER}`);
  await page.clock.runFor(100);
  await expect(pill(page)).toHaveAccessibleName(ON_APPOINTMENTS);
  // It stays in "Việc chạy nền" of the panel of today.
  await pill(page).click();
  await expect(jobRows(page)).toHaveText([new RegExp(`^Đã xuất ${SEPTEMBER}\\d\\d:\\d\\d$`)]);
});

// DS-38 (review of PR 1693): a job on the pill takes no `title` (DS-36), so what is cut is not
// measured while it is there, whatever changes in it; gone, the pill is measured again at once.
test('a job changing on the pill under a pointer kept still sets nothing to measure it', async ({
  page,
}) => {
  await asExe(page);
  // How many times the pill is given to a `ResizeObserver`.
  await page.addInitScript(() => {
    const observe = ResizeObserver.prototype.observe;
    const seen = window as unknown as { pillObserved: number };
    seen.pillObserved = 0;
    ResizeObserver.prototype.observe = function (target, options) {
      if (target.getAttribute('aria-label')?.startsWith('Lưu ý: ')) seen.pillObserved++;
      observe.call(this, target, options);
    };
  });
  const observed = () =>
    page.evaluate(() => (window as unknown as { pillObserved: number }).pillObserved);
  await page.goto('/#/reports');
  await hold(page);
  await exportButton(page).click();
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang xuất Excel Báo cáo');
  const box = (await pill(page).boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.move(...at);
  const before = await observed();
  // A job on the pill: nothing measures it, even with the pointer on it (`|| busy` of HeadsUp).
  expect(before).toBe(0);
  // The job changes: done, the pill says so about 3 s.
  await holdClock(page);
  await release(page);
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã xuất ${SEPTEMBER}`);
  expect(
    await pill(page).evaluate(
      (button, [x, y]) => button.contains(document.elementFromPoint(x, y)),
      at,
    ),
  ).toBe(true);
  expect(await observed()).toBe(before);
  await page.clock.runFor(3_000);
  await expect(pill(page)).toHaveAccessibleName(ON_APPOINTMENTS);
  expect(await observed()).toBeGreaterThan(before);
});

test('a failed export stays on the pill, red, whatever the period, scope or screen, until a press runs it again (review #1410)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/reports');
  await page.evaluate(() => (window.exe.failExports = true));
  await exportButton(page).click();
  const failed = 'Lưu ý: Xuất Excel Báo cáo không xong · không ghi được file · bấm để thử lại';
  await expect(pill(page)).toHaveAccessibleName(failed);
  await expect(pill(page)).not.toHaveAttribute('aria-haspopup');
  // A window of 1440 × 900 reads the words whole, why and "bấm để thử lại" (review of PR 1766),
  // the buttons of the toolbar all in it.
  const words = failed.slice('Lưu ý: '.length);
  const cut = pill(page).getByTitle(words, { exact: true });
  const isCut = () => cut.evaluate((node) => node.scrollWidth > node.clientWidth);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(cut).toHaveText(words);
  await expect.poll(isCut).toBe(false);
  await expect(exportButton(page)).toBeInViewport({ ratio: 1 });
  // DS-34: no panel opens on a failure, so the words of the pill, cut in a narrow window, are
  // their own `title`. Read again until so: the narrower cap comes with the render after the
  // window's `resize`.
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(isCut).toBe(true);
  // Bỏ qua stays whole beside it, Xuất Excel, the last button of the toolbar, in the window too.
  const dismiss = toolbar(page).getByRole('button', { name: 'Bỏ qua', exact: true });
  await expect(dismiss).toBeInViewport({ ratio: 1 });
  await expect(exportButton(page)).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1440, height: 900 });
  const [edge, danger] = await pill(page).evaluate((button) => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--danger)';
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(button).outlineColor, color];
  });
  expect(edge).toBe(danger);
  const alert = page.getByRole('alert').filter({ hasText: 'Không xuất được báo cáo' });
  await expect(alert).toBeVisible();

  // Another period, another scope: the failure stays, on the pill and on Báo cáo.
  await pickPeriodKind(page, 'Năm');
  await pickScope(page, { team: 'Sao Mai' });
  await expect(pill(page)).toHaveAccessibleName(failed);
  await expect(alert).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Tổng quan' })
    .click();
  await expect(pill(page)).toHaveAccessibleName(failed);

  // The press runs the same export again: the month of Toàn bộ, as asked.
  await page.evaluate(() => (window.exe.failExports = false));
  await pressButton(pill(page));
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã xuất ${SEPTEMBER}`);
  await expect(pill(page)).toBeFocused();
});

/** The last file `export_write` was given, as Excel reads it. */
async function lastWritten(page: Page): Promise<ExcelJS.Workbook> {
  return workbookOf(await page.evaluate(() => [...window.exe.exportBytes.at(-1)!]));
}

test('a failed export pressed after the data changed, Báo cáo left meanwhile, writes the numbers of now and says so on Báo cáo (E6b)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/reports');
  await page.evaluate(() => (window.exe.failExports = true));
  await exportButton(page).click();
  const failed = 'Lưu ý: Xuất Excel Báo cáo không xong · không ghi được file · bấm để thử lại';
  await expect(pill(page)).toHaveAccessibleName(failed);

  // Meanwhile Sao Mai gets another KPI tháng, on Forecast.
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Forecast' }).click();
  await pressButton(page.getByTitle('Sửa KPI tháng của team Sao Mai'));
  const dialog = page.getByRole('dialog', { name: 'Sửa team' });
  await dialog.getByRole('textbox', { name: /^KPI tháng 09\/2026/ }).fill('7.77 tỷ');
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog).toHaveCount(0);

  // Back on a Báo cáo drawn anew, the failure is there, but not read out as new (review of PR
  // 1766): the pill and the screen told it already. The press writes the file of the data of now.
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  const failure = page.getByText('Không xuất được báo cáo', { exact: true });
  await expect(failure).toBeVisible();
  await expect(page.getByRole('alert').filter({ has: failure })).toHaveCount(0);
  await page.evaluate(() => (window.exe.failExports = false));
  await pressButton(pill(page));
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã xuất ${SEPTEMBER}`);
  const sheet = (await lastWritten(page)).getWorksheet('Team – RM')!;
  const row = sheet.getRow(sheet.getColumn(1).values.indexOf('Sao Mai'));
  expect(sheet.getRow(4).getCell(10).text).toBe('KPI tháng (VNĐ)');
  expect(row.getCell(10).value).toBe(7_770_000_000);
  // Its line is on the Báo cáo shown now, not on the one left.
  await expect(page.getByRole('status').filter({ hasText: 'Đã xuất báo cáo' })).toHaveText(
    `Đã xuất báo cáo · 7 sheet: C:\\Project2C-data\\exports\\${SEPTEMBER}`,
  );
  await expect(page.getByRole('button', { name: 'Mở thư mục' })).toBeVisible();
});

test('Xuất Excel of Forecast runs on the pill; pressed again meanwhile it runs nothing, the focus kept on it (E6b)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/forecast');
  await hold(page);
  const button = toolbar(page).getByRole('button', { name: /^(Xuất Excel|Đang xuất…)$/ });
  await pressButton(button);
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang xuất Excel Forecast');
  // Off by `aria-disabled`, which keeps the focus on it (DR6-186).
  await expect(button).toHaveText('Đang xuất…');
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).not.toHaveAttribute('disabled');
  await expect(button).toBeFocused();
  // Pressed again, as a keyboard can (Playwright waits for a click on a button off).
  await page.keyboard.press('Enter');

  await release(page);
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đã xuất forecast_toan-bo_2026-09-15.xlsx');
  await expect(button).toHaveText('Xuất Excel');
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => window.exe.exportBytes.length)).toBe(1);
  const workbook = await lastWritten(page);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Forecast',
    'Lịch hẹn',
    'Định nghĩa',
  ]);

  // A failure says why on the pill (bao-cao.html `#states`), as the screen has no line for it.
  await page.evaluate(() => (window.exe.failExports = true));
  await pressButton(button);
  await expect(pill(page)).toHaveAccessibleName(
    'Lưu ý: Xuất Excel Forecast không xong · không ghi được file · bấm để thử lại',
  );
  // Whole in a window of 1440 × 900 (review of PR 1766).
  await page.setViewportSize({ width: 1440, height: 900 });
  const words = pill(page).getByTitle(/^Xuất Excel Forecast không xong · /);
  await expect
    .poll(() => words.evaluate((node) => node.scrollWidth > node.clientWidth))
    .toBe(false);
  await expect(button).toBeInViewport({ ratio: 1 });
});

test('Xuất Excel twice in a day: the pill and "Việc chạy nền" name the file the exe wrote, "-2" added (review #1766)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/forecast');
  const button = toolbar(page).getByRole('button', { name: 'Xuất Excel', exact: true });
  await pressButton(button);
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đã xuất forecast_toan-bo_2026-09-15.xlsx');
  // The exe writes over no file: the second file of the day is "-2".
  await pressButton(button);
  await expect(pill(page)).toHaveAccessibleName(
    'Lưu ý: Đã xuất forecast_toan-bo_2026-09-15-2.xlsx',
  );
  await pill(page).click();
  await expect(jobRows(page).first()).toHaveText(
    /^Đã xuất forecast_toan-bo_2026-09-15-2\.xlsx\d\d:\d\d$/,
  );
});

test('"Xuất Excel Forecast" of the command bar exports the file of the góc nhìn; run again meanwhile it says so (review #1766)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/forecast');
  await pickScope(page, { team: 'Sao Mai' });
  await hold(page);
  const bar = page.getByRole('dialog', { name: 'Ô lệnh' });
  const run = async () => {
    await page.keyboard.press(paletteKey(page));
    await bar.getByRole('combobox', { name: 'Ô lệnh' }).fill('xuat excel');
    await bar.getByRole('option', { name: /^Xuất Excel Forecast/ }).click();
  };
  await run();
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang xuất Excel Forecast');
  await run();
  await expect(
    page.getByText('Một lần xuất Excel Forecast đang chạy: chạy lại lệnh khi lần đó xong.'),
  ).toBeVisible();

  await release(page);
  await expect(pill(page)).toHaveAccessibleName(
    'Lưu ý: Đã xuất forecast_team-sao-mai_2026-09-15.xlsx',
  );
  expect(await page.evaluate(() => window.exe.exportBytes.length)).toBe(1);
});

test('the line "Đã xuất báo cáo" comes back with its period and scope, not once the data changed (review #1766)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/reports');
  await exportButton(page).click();
  const exported = page.getByRole('status').filter({ hasText: 'Đã xuất báo cáo' });
  await expect(exported).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Forecast' }).click();
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await expect(exported).toBeVisible();

  // Sao Mai gets another KPI tháng, on Forecast: the numbers on Báo cáo are no longer the file's.
  await nav.getByRole('link', { name: 'Forecast' }).click();
  await pressButton(page.getByTitle('Sửa KPI tháng của team Sao Mai'));
  const dialog = page.getByRole('dialog', { name: 'Sửa team' });
  await dialog.getByRole('textbox', { name: /^KPI tháng 09\/2026/ }).fill('7.77 tỷ');
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog).toHaveCount(0);
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await expect(screenSub(page)).toContainText('Tháng 09/2026');
  await expect(exported).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mở thư mục' })).toHaveCount(0);
});

test('a failed export of a team gone since by Nạp lại, pressed, exports the team the góc nhìn gives way to (review #1766)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill('Tạm Thời');
  await create.getByRole('button', { name: 'Tạo team' }).click();
  await expect(create).toBeHidden();
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await pickScope(page, { team: 'Tạm Thời' });
  await page.evaluate(() => (window.exe.failExports = true));
  await exportButton(page).click();
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Xuất Excel Báo cáo không xong · /);

  // Nạp lại takes the team away (the seed has no such team): the góc nhìn gives way to the first
  // team, and so does the export pressed again, whose file and line 2 name that team.
  await nav.getByRole('link', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Nạp lại…' }).click();
  const reload = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await reload.getByRole('textbox').fill('NẠP LẠI');
  await reload.getByRole('button', { name: 'Backup rồi nạp lại' }).click();
  await expect(page.getByText('Đã nạp lại dữ liệu giả lập, neo ở ngày 15/09/2026.')).toBeVisible();
  await page.evaluate(() => (window.exe.failExports = false));
  await pressButton(pill(page));
  await expect(pill(page)).toHaveAccessibleName(
    'Lưu ý: Đã xuất bao-cao_2026-09_team-binh-minh_2026-09-15.xlsx',
  );
  const sheet = (await lastWritten(page)).getWorksheet('Team – RM')!;
  expect(sheet.getCell('A2').text).toMatch(/^Tháng 09\/2026 \(MTD [^)]+\) · Team Bình Minh · /);
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await expect(scopePill(page)).toContainText('Bình Minh');
});

test('"Xuất Excel Báo cáo tháng …" while an export runs says so, Báo cáo kept on its period (review #1491)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/reports');
  await pickPeriodKind(page, 'Năm');
  await hold(page);
  await exportButton(page).click();
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang xuất Excel Báo cáo');

  await page.keyboard.press(paletteKey(page));
  const bar = page.getByRole('dialog', { name: 'Ô lệnh' });
  await bar.getByRole('combobox', { name: 'Ô lệnh' }).fill('xuat file');
  await bar.getByRole('option', { name: /^Xuất Excel Báo cáo tháng 09\/2026/ }).click();
  await expect(
    page.getByText('Một lần xuất Excel Báo cáo đang chạy: chạy lại lệnh khi lần đó xong.'),
  ).toBeVisible();
  await expect(screenSub(page)).toContainText('Năm 2026');

  // The export of the year, the one running, goes on.
  await release(page);
  await expect(pill(page)).toHaveAccessibleName(
    'Lưu ý: Đã xuất bao-cao_2026_toan-bo_2026-09-15.xlsx',
  );
  await expect(screenSub(page)).toContainText('Năm 2026');
});

test('an AI analysis and a backup show on the pill and in "Việc chạy nền", the name masked, a narrow window too', async ({
  page,
}) => {
  await asExe(page);
  const name = 'Tú Việc Nền';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await useOpenCode(page);
  await page.evaluate((good) => {
    window.exe.aiContent = good;
    window.exe.holdAi();
  }, discoveryOutput());
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đang phân tích AI ${name}`);

  // Masked, the job names the customer masked; a narrow window keeps the icon and the bar.
  const masked = maskName(name);
  await toolbar(page).getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đang phân tích AI ${masked}`);
  await expect(pill(page)).toContainText(masked);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(pill(page)).toHaveText('');
  await expect(pill(page).getByRole('progressbar')).toBeVisible();
  const buttons = toolbar(page).getByRole('button');
  const last = (await buttons.last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(1100);
  const heads = (await pill(page).boundingBox())!;
  const eye = (await toolbar(page)
    .getByRole('button', { name: /tên khách hàng$/ })
    .boundingBox())!;
  expect(heads.x + heads.width).toBeLessThanOrEqual(eye.x);
  await page.setViewportSize({ width: 1440, height: 900 });
  // The clock held while the pill is read: "Đã phân tích AI …" leaves it after about 3 s.
  await holdClock(page);
  await page.evaluate(() => window.exe.releaseAi());
  const analysed = `Đã phân tích AI ${masked}`;
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: ${analysed}`);
  // DS-36: the `title` of the pill's own words names the customer masked too, and no other does.
  await expect(pill(page).getByTitle(analysed, { exact: true })).toHaveText(analysed);
  expect(
    await pill(page).evaluate((button) =>
      [button, ...button.querySelectorAll('[title]')].map((node) => node.getAttribute('title')),
    ),
  ).toEqual([null, analysed]);
  await page.clock.resume();

  // A backup of Cài đặt → Dữ liệu, held: on the pill, the analysis under it in the panel.
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Cài đặt' })
    .click();
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'Dữ liệu' })
    .click();
  await hold(page);
  await page
    .getByRole('region', { name: 'Xuất / nhập backup' })
    .getByRole('button', { name: 'Xuất backup' })
    .click();
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang sao lưu');
  await pill(page).click();
  await expect(jobRows(page)).toHaveText([
    'Đang sao lưu',
    new RegExp(`^Đã phân tích AI ${masked.replaceAll('.', '\\.')}\\d\\d:\\d\\d$`),
  ]);
  // DS-34: the words of a job are its `title`, what a hover reads: the name in them masked too.
  await expect(jobRows(page).getByTitle('Đang sao lưu', { exact: true })).toHaveText(
    'Đang sao lưu',
  );
  await expect(jobRows(page).getByTitle(analysed, { exact: true })).toHaveText(analysed);
  await expect(panel(page).getByTitle(name)).toHaveCount(0);
  await release(page);
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Đã sao lưu lúc \d\d:\d\d$/);
  await expect(jobRows(page).first()).toHaveText(/^Đã sao lưu lúc (\d\d:\d\d)\1$/);

  // Review of PR 1505: a third job on this busy day, in a window of 1 100 × 700: the list of jobs
  // scrolls, so the panel and its last row stay in the window.
  await page.keyboard.press('Escape');
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Báo cáo' })
    .click();
  await exportButton(page).click();
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã xuất ${SEPTEMBER}`);
  await page.setViewportSize({ width: 1100, height: 700 });
  await pill(page).click();
  await expect(jobRows(page)).toHaveCount(3);
  expect(await panel(page).evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThan(
    700,
  );
  await jobRows(page).last().scrollIntoViewIfNeeded();
  await expect(jobRows(page).last()).toBeInViewport({ ratio: 1 });
});

// Review #1507: Thử lại of an analysis waits, as the AI buttons do, and says why.
test('Thử lại of a failed analysis says why it waits: its ChatGPT web session open, another AI request running', async ({
  page,
}) => {
  await stubChatGptWeb(page);
  await asExe(page);
  const name = 'Tú Thử Lại';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await useOpenCode(page);
  await page.evaluate(() => {
    window.exe.aiError = { code: 'AI_HTTP', httpStatus: 500, message: 'Server error' };
  });
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  const failed = new RegExp(`^Lưu ý: Phân tích AI ${name} không xong`);
  await expect(pill(page)).toHaveAccessibleName(failed);
  await panelOf(page).getByRole('button', { name: 'Phân tích bằng ChatGPT web' }).click();
  await expect(panelOf(page)).toContainText('Đã copy tin nhắn và mở ChatGPT');
  await pressButton(pill(page));
  await expect(
    page.getByText('Đang phân tích KH này bằng ChatGPT web: thử lại khi lần đó xong.'),
  ).toBeVisible();
  await expect(pill(page)).toHaveAccessibleName(failed);

  // Another customer's analysis holds the runner: Thử lại of its row in the panel says so.
  const other = 'Tú Chờ Lượt';
  await createKycCustomer(page, other);
  await addKycNote(page, other, discoveryFacts);
  await page.evaluate((good) => {
    window.exe.aiError = null;
    window.exe.aiContent = good;
    window.exe.holdAi();
  }, discoveryOutput());
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đang phân tích AI ${other}`);
  await pill(page).click();
  await jobRows(page)
    .filter({ hasText: `Phân tích AI ${name} không xong` })
    .getByRole('button', { name: 'Thử lại' })
    .click();
  await expect(
    page.getByText('Một yêu cầu AI khác đang chạy: thử lại khi yêu cầu đó xong.'),
  ).toBeVisible();
  // The failed request and the one held: neither Thử lại asked anything of the AI.
  expect(await page.evaluate(() => window.exe.aiCalls.length)).toBe(2);
  await holdClock(page);
  await page.evaluate(() => window.exe.releaseAi());
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã phân tích AI ${other}`);
});

// Review #1852: the row of a failure in "Việc chạy nền" says why, as its `title` does.
test('a failed export under a later one: its row in "Việc chạy nền" says why, a hover too, Thử lại beside it', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/reports');
  await page.evaluate(() => (window.exe.failExports = true));
  await exportButton(page).click();
  await expect(pill(page)).toHaveAccessibleName(/^Lưu ý: Xuất Excel Báo cáo không xong · /);
  // Forecast's export takes the pill, done. The clock is held once its file is made, as the write
  // waits: "Đã xuất …" then stays on the pill as the panel opens.
  await page.evaluate(() => (window.exe.failExports = false));
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Forecast' })
    .click();
  await hold(page);
  await pressButton(toolbar(page).getByRole('button', { name: 'Xuất Excel', exact: true }));
  await expect.poll(() => writes(page)).toBe(2);
  await holdClock(page);
  await release(page);
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đã xuất forecast_toan-bo_2026-09-15.xlsx');
  await pill(page).click();
  const why = 'Xuất Excel Báo cáo không xong · không ghi được file';
  await expect(jobRows(page)).toHaveText([
    /^Đã xuất forecast_toan-bo_2026-09-15\.xlsx\d\d:\d\d$/,
    `${why}Thử lại`,
  ]);
  await expect(jobRows(page).last().getByTitle(why, { exact: true })).toHaveText(why);
});

// ---- A backup of Cài đặt → Dữ liệu, Dữ liệu left or drawn anew meanwhile (review #1457, #1507) ----

const settingsNav = (page: Page, name: 'Dữ liệu' | 'AI') =>
  page.getByRole('navigation', { name: 'Mục cài đặt' }).getByRole('button', { name, exact: true });
const backupSection = (page: Page) => page.getByRole('region', { name: 'Xuất / nhập backup' });
const backupButton = (page: Page) =>
  backupSection(page).getByRole('button', { name: /^(Xuất backup|Đang xuất…)$/ });
const reloadButton = (page: Page) =>
  page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Nạp lại…' });
const BACKUP_FAILED = 'Lưu ý: Sao lưu không xong · bấm để thử lại';
const BACKED_UP = /^Lưu ý: Đã sao lưu lúc \d\d:\d\d$/;
/** The notice in Dữ liệu of a backup the exe wrote into `exports\`. */
const backupExported = (page: Page) =>
  backupSection(page)
    .getByRole('status')
    .filter({
      hasText: /^Đã xuất backup: C:\\Project2C-data\\exports\\project2c-\d{8}-\d{4}\.p2cbackup · /,
    });

test('a backup exported while Dữ liệu is left stays busy there, "Nạp lại…" off, and says how it ended once back', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  await hold(page);
  await pressButton(backupButton(page));
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang sao lưu');
  await settingsNav(page, 'AI').click();
  await settingsNav(page, 'Dữ liệu').click();
  // Dữ liệu drawn anew while the backup runs: nothing else of it runs meanwhile (DR6-200).
  await expect(backupButton(page)).toHaveText('Đang xuất…');
  await expect(backupButton(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(backupSection(page).getByRole('button', { name: 'Chọn file…' })).toBeDisabled();
  await expect(reloadButton(page)).toBeDisabled();

  await release(page);
  await expect(backupExported(page)).toBeVisible();
  await expect(backupSection(page).getByRole('button', { name: 'Mở thư mục' })).toBeVisible();
  await expect(backupButton(page)).toHaveText('Xuất backup');
  await expect(reloadButton(page)).toBeEnabled();
  expect(await writes(page)).toBe(1);
});

test('a failed backup, Dữ liệu drawn anew, pressed on the pill runs again and says so in Dữ liệu', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  await page.evaluate(() => (window.exe.failExports = true));
  await pressButton(backupButton(page));
  await expect(pill(page)).toHaveAccessibleName(BACKUP_FAILED);
  const failure = backupSection(page).getByText(/^Chưa xuất được backup\. Kiểm tra ổ đĩa/);
  await expect(backupSection(page).getByRole('alert')).toHaveText(/^Chưa xuất được backup\. /);
  await settingsNav(page, 'AI').click();
  await settingsNav(page, 'Dữ liệu').click();
  // Kept while Dữ liệu was gone; read out then, it is no alert again.
  await expect(failure).toBeVisible();
  await expect(backupSection(page).getByRole('alert')).toHaveCount(0);

  await page.evaluate(() => (window.exe.failExports = false));
  await pressButton(pill(page));
  await expect(pill(page)).toHaveAccessibleName(BACKED_UP);
  await expect(backupExported(page)).toBeVisible();
  await expect(failure).toHaveCount(0);
  expect(await writes(page)).toBe(2);
});

test('Bỏ qua by a failed backup: the pill is back on the next appointment, whose press opens the panel of today', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  await page.evaluate(() => (window.exe.failExports = true));
  await pressButton(backupButton(page));
  await expect(pill(page)).toHaveAccessibleName(BACKUP_FAILED);
  // A button of its own after the pill, whose press still runs the backup again.
  const dismiss = toolbar(page).getByRole('button', { name: 'Bỏ qua', exact: true });
  await pill(page).focus();
  await page.keyboard.press(tabKey(page));
  await expect(dismiss).toBeFocused();
  // Kept by a narrow window, the buttons of the toolbar all in it.
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(dismiss).toBeInViewport({ ratio: 1 });
  const last = (await toolbar(page).getByRole('button').last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(1100);

  await pressButton(dismiss);
  await expect(pill(page)).toHaveAccessibleName(ON_APPOINTMENTS);
  await expect(pill(page)).toBeFocused();
  await expect(dismiss).toHaveCount(0);
  expect(await writes(page)).toBe(1);
  await pill(page).click();
  await expect(panel(page)).toContainText('Không có việc nào đang chạy.');
});

// DS-79 (review of PR 1891): an analysis running from before a backup failed ends while Bỏ qua
// holds the focus. Its end takes the pill and Bỏ qua goes with the failure: the focus goes to the
// pill, as the press of Bỏ qua gives it, not to the page.
test('Bỏ qua holding the focus as another job ends and takes the pill: the focus goes to the pill (DS-79)', async ({
  page,
}) => {
  await asExe(page);
  const name = 'Tú Bỏ Qua';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await useOpenCode(page);
  await page.evaluate((good) => {
    window.exe.aiContent = good;
    window.exe.holdAi();
  }, discoveryOutput());
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đang phân tích AI ${name}`);

  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Cài đặt' })
    .click();
  await settingsNav(page, 'Dữ liệu').click();
  await page.evaluate(() => (window.exe.failExports = true));
  await pressButton(backupButton(page));
  await expect(pill(page)).toHaveAccessibleName(BACKUP_FAILED);
  const dismiss = toolbar(page).getByRole('button', { name: 'Bỏ qua', exact: true });
  await pill(page).focus();
  await page.keyboard.press(tabKey(page));
  await expect(dismiss).toBeFocused();

  await page.evaluate(() => window.exe.releaseAi());
  await expect(pill(page)).toHaveAccessibleName(`Lưu ý: Đã phân tích AI ${name}`);
  await expect(dismiss).toHaveCount(0);
  await expect(pill(page)).toBeFocused();
});

test('"Sao lưu ngay" while a backup runs says so; Thử lại while a backup file is read says so and runs nothing', async ({
  page,
}) => {
  await asExe(page);
  await holdSlowReads(page);
  await page.goto('/#/settings');
  const bar = page.getByRole('dialog', { name: 'Ô lệnh' });
  const backupNow = async () => {
    await page.keyboard.press(paletteKey(page));
    await bar.getByRole('combobox', { name: 'Ô lệnh' }).fill('sao luu');
    await bar.getByRole('option', { name: /^Sao lưu ngay/ }).click();
  };
  await expect(backupButton(page)).toBeVisible();
  await hold(page);
  await backupNow();
  await expect(pill(page)).toHaveAccessibleName('Lưu ý: Đang sao lưu');
  await backupNow();
  await expect(
    page.getByText('Một lần sao lưu đang chạy: chạy lại lệnh khi lần đó xong.'),
  ).toBeVisible();
  await release(page);
  await expect(backupExported(page)).toBeVisible();
  expect(await writes(page)).toBe(1);

  // A failure pressed while a backup file is read: a toast says why, and nothing is written.
  await page.evaluate(() => (window.exe.failExports = true));
  await pressButton(backupButton(page));
  await expect(pill(page)).toHaveAccessibleName(BACKUP_FAILED);
  await backupSection(page)
    .getByLabel('Nhập backup')
    .setInputFiles({
      name: 'slow.p2cbackup',
      mimeType: 'application/json',
      buffer: Buffer.from('{}'),
    });
  await expect(backupSection(page).getByRole('button', { name: 'Đang đọc file…' })).toBeVisible();
  await page.evaluate(() => (window.exe.failExports = false));
  await pressButton(pill(page));
  await expect(page.getByText('Đang đọc file backup: chạy lại lệnh khi đọc xong.')).toBeVisible();
  await expect(pill(page)).toHaveAccessibleName(BACKUP_FAILED);
  expect(await writes(page)).toBe(2);
  // The file read is refused (10b): closed, the failure pressed again runs.
  await releaseRead(page);
  const refused = page.getByRole('dialog', { name: 'Không nhập được file' });
  await refused.getByRole('button', { name: 'Đóng', exact: true }).click();
  await pressButton(pill(page));
  await expect(pill(page)).toHaveAccessibleName(BACKED_UP);
  expect(await writes(page)).toBe(3);
});
