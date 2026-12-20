import { expect, test, type Locator, type Page } from './fixtures';
import {
  addKycNote,
  createKycCustomer,
  discoveryFacts,
  discoveryOutput,
  gotoDemo,
  lowestContrast,
  markOs,
  panelOf,
  pickFirstRm,
  pickScope,
  pressButton,
  scopePill,
  sticksOut,
  stubChatGptWeb,
  tabKey,
} from './support';

// The e2e build pins today to the demo anchor, Tuesday 15/09/2026 (playwright.config.ts).
const TODAY = '15/09/2026';
const TEAMS = ['Bình Minh', 'Hừng Đông', 'Sao Mai'];

function screen(page: Page) {
  const list = page.getByRole('table', { name: 'Danh sách lịch hẹn' });
  return {
    list,
    rows: list.locator('tbody tr'),
    column: (index: number) => list.locator(`tbody tr td:nth-child(${index})`).allTextContents(),
    day: page.getByRole('region', { name: /^Trong ngày/ }),
    calendar: page.getByRole('region', { name: /^Lịch tháng/ }),
    year: page.getByRole('region', { name: /^Lịch năm/ }),
    detail: page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' }),
    kinds: page.getByRole('radiogroup', { name: 'Loại kỳ' }),
    coordinator: page.getByRole('combobox', { name: 'Phối hợp' }),
  };
}

const SUMMARY = /[\d,]+ lịch · [\d,]+ đã gặp/;

/** The list shows the first hundred of the period's `count` rows, with a foot over a hundred (T-150). */
async function expectList(page: Page, count: number) {
  const { rows } = screen(page);
  await expect(rows).toHaveCount(Math.min(count, 100));
  const foot = page.getByText(/^Đang hiện \d+ \/ [\d,]+ lịch$/);
  if (count > 100)
    await expect(foot).toHaveText(`Đang hiện 100 / ${count.toLocaleString('en-US')} lịch`);
  else await expect(foot).toHaveCount(0);
}

/** Moves to the day period on `date` (dd/mm/yyyy), so the list holds that day only. */
async function showDay(page: Page, date: string) {
  const { calendar, kinds, day } = screen(page);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await calendar.getByRole('button', { name: new RegExp(`^${date}:`) }).click();
  await expect(day.getByRole('heading', { level: 2 })).toHaveText(`Trong ngày ${date}`);
}

/** The period's "1,482 lịch · 349 đã gặp" → 1482 (the header comes before the calendar's). */
async function total(page: Page): Promise<number> {
  const text = await page.getByText(SUMMARY).first().textContent();
  return Number(text?.match(/[\d,]+/)?.[0].replaceAll(',', ''));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/#/appointments');
  await expect(page.getByRole('table', { name: 'Danh sách lịch hẹn' })).toBeVisible();
});

test("opens on this month, today's day by team → RM, the list matching the summary", async ({
  page,
}) => {
  const { calendar, day, column } = screen(page);

  await expect(calendar.getByRole('heading')).toHaveText('Lịch tháng 09/2026');
  await expect(calendar.getByRole('button', { pressed: true })).toHaveAccessibleName(
    new RegExp(`^${TODAY}: \\d+ lịch hẹn — Dự kiến \\d+$`),
  );
  await expect(day.getByRole('heading', { level: 2 })).toHaveText(`Trong ngày ${TODAY}`);
  await expect(day.getByRole('heading', { level: 3 })).toHaveText(TEAMS);

  const count = await total(page);
  expect(count).toBeGreaterThan(0);
  await expectList(page, count);
  for (const date of await column(1)) expect(date).toMatch(/^\d\d\/09\/2026$/);

  // The month's own count matches the period's; only its 30 days are buttons.
  await expect(calendar.getByText(SUMMARY)).toHaveText(
    (await page.getByText(SUMMARY).first().textContent()) ?? '',
  );
  await expect(calendar.getByRole('button')).toHaveCount(30);
});

test('the day period narrows the day and the list to one day', async ({ page }) => {
  const { day, kinds, column } = screen(page);

  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await page.getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 16/09/2026');
  const dates = await column(1);
  expect(dates.length).toBeGreaterThan(0);
  expect(new Set(dates)).toEqual(new Set(['16/09/2026']));
});

test('a day in the calendar shows that day, its count matching the list', async ({ page }) => {
  const { calendar, day, kinds, rows } = screen(page);

  const cell = calendar.getByRole('button', { name: /^16\/09\/2026:/ });
  await cell.click();
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 16/09/2026');

  const count = Number((await cell.getAttribute('aria-label'))?.match(/: (\d+)/)?.[1]);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await page.getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(rows).toHaveCount(count);
});

test('with the day period, a day in the calendar moves the period to that day', async ({
  page,
}) => {
  const { calendar, day, kinds, rows, column } = screen(page);

  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  const cell = calendar.getByRole('button', { name: /^18\/09\/2026:/ });
  await cell.click();
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 18/09/2026');

  const count = Number((await cell.getAttribute('aria-label'))?.match(/: (\d+)/)?.[1]);
  expect(count).toBeGreaterThan(0);
  await expect(rows).toHaveCount(count);
  expect(await total(page)).toBe(count);
  expect(new Set(await column(1))).toEqual(new Set(['18/09/2026']));
});

test('with the week period, a day in another week moves the period to that week', async ({
  page,
}) => {
  const { calendar, day, kinds, column } = screen(page);

  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await calendar.getByRole('button', { name: /^23\/09\/2026:/ }).click();
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 23/09/2026');

  const week = ['21', '22', '23', '24', '25', '26', '27'].map((d) => `${d}/09/2026`);
  const dates = await column(1);
  expect(dates.length).toBeGreaterThan(0);
  for (const date of dates) expect(week).toContain(date);
});

test('the year period shows twelve months in four quarters, without the day', async ({ page }) => {
  const { year, day, calendar, kinds } = screen(page);

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(year.getByRole('heading', { level: 2 })).toHaveText('Lịch năm 2026');
  await expect(year.getByRole('group')).toHaveCount(4);
  for (let q = 1; q <= 4; q++) {
    await expect(year.getByRole('group', { name: `Quý ${q}` }).getByRole('button')).toHaveCount(3);
  }
  await expect(year.getByRole('button')).toHaveCount(12);
  await expect(calendar).toHaveCount(0);
  await expect(day).toHaveCount(0);
  await expect(year.getByRole('button', { name: /^Tháng 9\/2026:/ })).toHaveAttribute(
    'aria-current',
    'date',
  );

  // The months' totals add up to the year's list.
  const labels = await year
    .getByRole('button')
    .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('aria-label') ?? ''));
  const sum = labels.reduce(
    (n, label) => n + Number(label.match(/: ([\d,]+) lịch/)?.[1]?.replaceAll(',', '')),
    0,
  );
  expect(sum).toBeGreaterThan(999);
  expect(sum).toBe(await total(page));
  // Each quarter's total adds up every appointment of its three months, not only the met ones.
  const quarters = await year
    .getByRole('group')
    .evaluateAll((groups) =>
      groups.map((group) => group.querySelector('p > span:last-child')?.textContent ?? ''),
    );
  expect(
    quarters.reduce(
      (n, text) => n + Number(text.match(/^([\d,]+) lịch$/)?.[1]?.replaceAll(',', '')),
      0,
    ),
  ).toBe(sum);
  // R2-03: the year's line in the whole scope groups its thousands, like the months.
  await expect(page.getByText(SUMMARY).first()).toHaveText(/^\d{1,3}(,\d{3})+ lịch · /);
  await expectList(page, sum);
});

test('a month of the year grid opens that month', async ({ page }) => {
  const { year, calendar, day, kinds, column } = screen(page);

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await year.getByRole('button', { name: /^Tháng 3\/2026:/ }).click();
  await expect(kinds.getByRole('radio', { name: 'Tháng' })).toBeChecked();
  await expect(calendar.getByRole('heading')).toHaveText('Lịch tháng 03/2026');
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 01/03/2026');
  for (const date of await column(1)) expect(date).toMatch(/^\d\d\/03\/2026$/);
});

test('with a custom range, days outside it cannot be picked', async ({ page }) => {
  const { calendar, kinds } = screen(page);

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await page.getByRole('textbox', { name: 'Từ ngày' }).fill('10/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).fill('20/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).press('Enter');

  await expect(calendar.getByRole('button')).toHaveCount(11);
  await expect(calendar.getByRole('button', { name: /^21\/09\/2026:/ })).toHaveCount(0);
});

// #156: a day that cannot be picked still tells a screen reader its appointments, as a day does.
test('a day outside the month or the range is named with its count, not hidden', async ({
  page,
}) => {
  const { calendar, kinds } = screen(page);
  // September 2026 starts on a Tuesday: its first week shows Monday 31/08.
  await expect(calendar.getByRole('img', { name: /^31\/08\/2026: \d+ lịch hẹn/ })).toBeVisible();

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await page.getByRole('textbox', { name: 'Từ ngày' }).fill('10/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).fill('20/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).press('Enter');
  const outside = calendar.getByRole('img', { name: /^21\/09\/2026: / });
  await expect(outside).toBeVisible();
  // Its count is the day's: the same as once the range holds it.
  const name = (await outside.getAttribute('aria-label')) ?? '';
  await page.getByRole('textbox', { name: 'Đến ngày' }).fill('21/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).press('Enter');
  await expect(calendar.getByRole('button', { name: /^21\/09\/2026: / })).toHaveAccessibleName(
    name,
  );

  // Today out of the range still says it is today, as the day that can be picked does (review
  // of PR 838).
  await page.getByRole('textbox', { name: 'Từ ngày' }).fill('01/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).fill('10/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).press('Enter');
  const today = calendar.getByRole('img', { name: new RegExp(`^${TODAY}:`) });
  await expect(today).toContainText('· hôm nay');
  await expect(today).toHaveAttribute('aria-current', 'date');
});

const ACCENT = 'rgb(217, 178, 106)';
const DATE_TODAY = 'rgb(155, 232, 192)';
const PERIOD_BAND = 'rgba(217, 178, 106, 0.08)';
const DATE_PAST_BG = 'rgba(240, 210, 110, 0.2)';
const DATE_TODAY_BG = 'rgba(63, 214, 154, 0.2)';
const DATE_FUTURE_BG = 'rgba(111, 168, 255, 0.22)';
const css = (locator: Locator, property: string) =>
  locator.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property);

test('a week across two months can be picked in either month, keeping the week', async ({
  page,
}) => {
  const { calendar, day, kinds } = screen(page);

  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await calendar.getByRole('button', { name: /^29\/09\/2026:/ }).click();
  const week = page.getByText('28/09 – 04/10/2026');
  await expect(week).toBeVisible();

  // 01/10 is in the week, so it can be picked from September; the calendar follows it.
  await calendar.getByRole('button', { name: /^01\/10\/2026:/ }).click();
  await expect(calendar.getByRole('heading')).toHaveText('Lịch tháng 10/2026');
  await expect(calendar.getByText('29/09', { exact: true })).toBeVisible();

  await calendar.getByRole('button', { name: /^29\/09\/2026:/ }).click();
  await expect(calendar.getByRole('heading')).toHaveText('Lịch tháng 09/2026');
  await expect(calendar.getByRole('button', { pressed: true })).toHaveAccessibleName(
    /^29\/09\/2026:/,
  );
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 29/09/2026');
  await expect(week).toBeVisible();
});

test('the picked day has its number in the accent, today a light green ring', async ({ page }) => {
  const { calendar } = screen(page);

  const picked = calendar.getByRole('button', { name: /^16\/09\/2026:/ });
  await picked.click();
  await expect(picked).toHaveAttribute('aria-pressed', 'true');
  expect(await css(picked.getByText('16', { exact: true }), 'color')).toBe(ACCENT);

  const today = calendar.getByRole('button', { name: `${TODAY}:` });
  await expect(today).toHaveAttribute('aria-current', 'date');
  await expect(today).toContainText('· hôm nay');
  expect(await css(today, 'border-top-color')).toBe(DATE_TODAY);
});

test('a custom range bands its days, not the others', async ({ page }) => {
  const { calendar, kinds } = screen(page);

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await page.getByRole('textbox', { name: 'Từ ngày' }).fill('10/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).fill('20/09/2026');
  await page.getByRole('textbox', { name: 'Đến ngày' }).press('Enter');

  const inside = calendar.getByRole('button', { name: /^11\/09\/2026:/ });
  expect(await css(inside, 'background-color')).toBe(PERIOD_BAND);
  const outside = calendar.getByRole('img', { name: /^21\/09\/2026:/ });
  expect(await css(outside, 'background-color')).not.toBe(PERIOD_BAND);
});

test('the date cell is tinted past, today or future, kept on hover; the time cell is not', async ({
  page,
}) => {
  const { list, kinds } = screen(page);
  await kinds.getByRole('radio', { name: 'Tuần' }).click();

  const dateCell = (date: string) =>
    list.locator('tbody tr td:first-child').filter({ hasText: date }).first();
  const past = await css(dateCell('14/09/2026'), 'background-color');
  const today = await css(dateCell(TODAY), 'background-color');
  const future = await css(dateCell('16/09/2026'), 'background-color');
  expect([past, today, future]).toEqual([DATE_PAST_BG, DATE_TODAY_BG, DATE_FUTURE_BG]);
  expect(await css(dateCell(TODAY), 'font-weight')).toBe('600');

  const row = list.locator('tbody tr').filter({ hasText: TODAY }).first();
  await row.hover();
  expect(await css(row.locator('td').first(), 'background-color')).toBe(DATE_TODAY_BG);
  expect(await css(row.locator('td').nth(1), 'background-color')).toBe('rgba(0, 0, 0, 0)');
});

test('the scope narrows the day and the list to one team, then one RM', async ({ page }) => {
  const { day, column } = screen(page);
  const all = await total(page);

  await pickScope(page, { team: 'Sao Mai' });
  await expect(day.getByRole('heading', { level: 3 })).toHaveText(['Sao Mai']);
  await expect.poll(() => total(page)).toBeLessThan(all);

  await pickFirstRm(page, 'Sao Mai');
  // The pill of the scope names the RM alone.
  const rmName = (await scopePill(page).textContent()) ?? '';
  await expect.poll(async () => new Set(await column(4))).toEqual(new Set([rmName]));
  await expectList(page, await total(page));
});

test('the coordinator filter keeps the appointments with or without that person', async ({
  page,
}) => {
  const { coordinator, column } = screen(page);
  const all = await total(page);

  await coordinator.selectOption({ label: 'Không có người phối hợp' });
  await expect.poll(() => total(page)).toBeLessThan(all);
  expect(new Set(await column(6))).toEqual(new Set(['—']));

  // The first person (after "Bất kỳ" and "Không có") who joined a meeting this month.
  const people = await coordinator.locator('option').allTextContents();
  for (const someone of people.slice(2)) {
    await coordinator.selectOption({ label: someone });
    if ((await total(page)) === 0) continue;
    await expectList(page, await total(page));
    const role = someone.split(' ')[0] ?? '';
    for (const cell of await column(6)) expect(cell.split(', ')).toContain(role);
    return;
  }
  throw new Error('Nobody coordinated a meeting this month');
});

// VA3c (components.html 09): none under the filter is not none yet. Either keeps the headers.
test('a list the coordinator filter empties names the filter, and "Bỏ lọc" fills it again', async ({
  page,
}) => {
  const { coordinator, list, rows, kinds, day } = screen(page);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  const all = await total(page);
  expect(all).toBeGreaterThan(0);

  // The first person (after "Bất kỳ" and "Không có") who joins no meeting today.
  const people = await coordinator.locator('option').allTextContents();
  let someone: string | undefined;
  for (const person of people.slice(2)) {
    await coordinator.selectOption({ label: person });
    if ((await total(page)) > 0) continue;
    someone = person;
    break;
  }
  expect(someone, 'somebody coordinates no meeting today').toBeDefined();

  await expect(list.getByRole('columnheader')).toHaveCount(8);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(`Không có lịch hẹn nào khớp trong ${TODAY}`);
  await expect(rows).toContainText(`Đang lọc Phối hợp: ${someone}. Bỏ lọc hoặc xem kỳ khác.`);
  // The card of the day names the filter too, not "none on this day" (review #1406).
  await expect(day).toContainText('Không có lịch hẹn nào khớp trong ngày.');
  await expect(day).toContainText(`Đang lọc Phối hợp: ${someone}.`);
  // No "create" here, and today is in the period: one button.
  await expect(rows.getByRole('button')).toHaveText(['Bỏ lọc']);

  await pressButton(rows.getByRole('button', { name: 'Bỏ lọc' }));
  await expect(coordinator).toHaveValue('any');
  await expectList(page, all);
  // Its button gone, the focus is on the table it filled.
  await expect(list).toBeFocused();
});

test('a period with no appointment says so, offers a new one and the way back to this month', async ({
  page,
}) => {
  const { list, rows, kinds } = screen(page);
  const month = await total(page);
  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await page.getByRole('textbox', { name: 'Từ ngày' }).fill('01/01/2020');
  await page.getByRole('textbox', { name: 'Đến ngày' }).fill('02/01/2020');
  await page.getByRole('textbox', { name: 'Đến ngày' }).press('Enter');

  await expect(list.getByRole('columnheader')).toHaveCount(8);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Chưa có lịch hẹn nào trong 01/01 – 02/01/2020');
  await expect(rows).toContainText('Tạo lịch hẹn mới, hoặc xem kỳ khác.');
  await expect(rows.getByRole('button')).toHaveText(['+ Lịch hẹn', 'Về tháng này']);

  await rows.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Hủy' }).click();

  await pressButton(rows.getByRole('button', { name: 'Về tháng này' }));
  await expect(kinds.getByRole('radio', { name: 'Tháng' })).toBeChecked();
  await expectList(page, month);
  await expect(list).toBeFocused();
});

test('sorting by day puts the appointments of one day in time order, either way', async ({
  page,
}) => {
  const { list, kinds, column } = screen(page);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  const header = list.getByRole('button', { name: /^Ngày/ });
  const times = async () => (await column(2)).map((text) => text.trim()).filter(Boolean);
  const rising = (list: string[]) => [...list].sort();

  // The list opens sorted by day, newest first; clicks cycle on to none, then ascending.
  const sortedBy = list.getByRole('columnheader', { name: /^Ngày/ });
  for (let click = 0; click < 3; click++) {
    if ((await sortedBy.getAttribute('aria-sort')) === 'ascending') break;
    await header.click();
  }
  await expect(sortedBy).toHaveAttribute('aria-sort', 'ascending');
  const up = await times();
  expect(up.length).toBeGreaterThanOrEqual(2);
  expect(up).toEqual(rising(up));

  await header.click();
  expect(await times()).toEqual(rising(up).reverse());
});

test('times line up in tabular figures; a customer opens the detail and its profile', async ({
  page,
}) => {
  const { rows, detail } = screen(page);
  const row = rows.first();
  await expect(row.locator('td:nth-child(2) span')).toHaveCSS(
    'font-variant-numeric',
    'tabular-nums',
  );

  const name = (await row.getByRole('button').textContent()) ?? '';
  await row.getByRole('button').click();
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(name);
  await expect(detail).toContainText('Trigger');

  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await expect(page.getByRole('region', { name })).toBeVisible();
});

function form(page: Page) {
  const dialog = page.getByRole('dialog');
  return {
    dialog,
    date: dialog.getByRole('textbox', { name: /^Ngày/ }),
    time: dialog.getByRole('textbox', { name: /^Giờ/ }),
    trigger: dialog.getByRole('combobox', { name: /^Trigger/ }),
    create: dialog.getByRole('button', { name: 'Tạo lịch hẹn' }),
    history: dialog.getByRole('region', { name: 'Các lần hẹn trước' }),
  };
}

// DR6-181: "Thêm" adds the one picked, by keyboard or mouse, and says so (6f; 6a / 6b / 6h alike).
test('a coordinator is added by "Thêm", not by arrows on the list', async ({
  page,
  browserName,
}) => {
  const { kinds, rows, detail } = screen(page);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await page.getByRole('button', { name: 'Kỳ trước' }).click();
  await rows.filter({ hasText: 'Đã gặp' }).first().getByRole('button').click();
  await detail.getByRole('button', { name: 'Sửa kết quả' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa kết quả cuộc gặp' });
  const pick = dialog.getByRole('combobox', { name: 'Thêm người phối hợp' });
  const chips = dialog.getByRole('button', { name: /^Bỏ / });
  const before = await chips.count();
  if (browserName === 'webkit') {
    // On macOS an arrow opens the list rather than moving the choice (WebKit, as Safari): the
    // choice changes as a pick from it does.
    await pick.selectOption({ index: 2 });
  } else {
    await pick.press('ArrowDown');
    await pick.press('ArrowDown');
  }
  await expect(chips).toHaveCount(before);
  const name = (await pick.locator('option:checked').textContent()) ?? '';
  await pick.press(tabKey(page));
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('button', { name: `Bỏ ${name}` })).toBeVisible();
  await expect(pick).toHaveValue('');
  await expect(dialog.getByRole('status')).toHaveText(`Đã thêm ${name}`);
  await pick.selectOption({ index: 1 });
  await dialog.getByRole('button', { name: 'Thêm', exact: true }).click();
  await expect(chips).toHaveCount(before + 2);
});

// DR6-172: the customer box reads what is typed as names are stored (`normalizeText`, its cases in
// domain), so a name pasted with U+200B and no-break spaces finds the customer; invisible characters
// alone leave the box as empty, with no list and no "Không có KH khớp.".
test('the customer box finds a name pasted with invisible characters or other spaces (DR6-172)', async ({
  page,
}) => {
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const f = form(page);
  const box = f.dialog.getByRole('textbox', { name: /^Khách hàng/ });
  const matches = f.dialog.getByRole('list', { name: 'KH khớp' });
  await box.fill('K-');
  const name = (await matches.getByRole('button').first().locator('b').textContent()) ?? '';
  expect(name).toContain(' ');

  await box.fill(`\u{200B}${name.replaceAll(' ', '\u{00A0}')}`);
  await expect(matches.locator('b', { hasText: name }).first()).toBeVisible();
  await box.fill('\u{200B}\u{3164}');
  await expect(matches).toHaveCount(0);
  await expect(f.dialog).not.toContainText('Không có KH khớp.');
});

test('creates an appointment: the day is read back, a trigger is required, the day lists it', async ({
  page,
}) => {
  const { day, detail } = screen(page);
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const f = form(page);

  await f.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  await f.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  const name = (await f.dialog.locator('b').first().textContent()) ?? '';
  const rm = f.dialog.getByRole('combobox', { name: /^RM/ });
  await expect(rm).not.toHaveValue('');
  // The RM option reads "RM · team".
  const [rmName, team] = ((await rm.locator('option:checked').textContent()) ?? '').split(' · ');

  await f.date.fill('30/9');
  await expect(f.dialog).toContainText('Thứ Tư 30/09/2026 · 15 ngày nữa');
  await f.time.fill('14:00');
  // Arrows on the closed list move its choice (Chromium, as WebView2) but add no one (DR6-181).
  const pick = f.dialog.getByRole('combobox', { name: 'Thêm người phối hợp' });
  await pick.press('ArrowDown');
  await pick.press('ArrowDown');
  await expect(f.dialog.getByRole('button', { name: /^Bỏ / })).toHaveCount(0);

  // No trigger yet: nothing is created and the dialog says why.
  await f.create.click();
  await expect(f.dialog).toContainText('Chọn loại trigger');
  await f.trigger.selectOption({ label: 'Hội thảo / sự kiện' });
  await f.create.click();

  await expect(f.dialog).toHaveCount(0);
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 30/09/2026');
  await expect(
    day
      .getByRole('region', { name: team, exact: true })
      .getByRole('region', { name: rmName, exact: true })
      .getByRole('button', { name }),
  ).toBeVisible();
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(
    `30/09/2026 14:00 · ${name}`,
  );
  await expect(detail).toContainText('Hội thảo / sự kiện');
  await expect(detail.locator('dt:text-is("Phối hợp") + dd')).toHaveText('—');
});

test('a day long past without a year offers next year; the RM picks', async ({ page }) => {
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const f = form(page);

  await f.date.fill('5/1');
  await expect(f.dialog).toContainText('05/01/2026 đã qua 253 ngày. Ý anh là 05/01/2027?');
  await f.dialog.getByRole('button', { name: 'Dùng 05/01/2027' }).click();
  await expect(f.date).toHaveValue('05/01/2027');
  await expect(f.dialog).toContainText('Thứ Ba 05/01/2027');

  await f.date.fill('29/02');
  await expect(f.dialog).toContainText('Ngày này không tồn tại.');
  await f.date.fill('28-9');
  await expect(f.dialog).toContainText('Gõ dd/mm hoặc dd/mm/yyyy.');
  await f.time.fill('25:00');
  await expect(f.dialog).toContainText('Giờ từ 00:00 đến 23:59.');
});

test('an appointment still ahead offers no next one (mockup 6h)', async ({ page }) => {
  const { rows, detail } = screen(page);
  await showDay(page, '16/09/2026');
  await rows.first().getByRole('button').click();

  await expect(detail.getByRole('button', { name: 'Dời lịch' })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' })).toHaveCount(0);
});

test('the next appointment from a past one is filled in and must be from today on', async ({
  page,
}) => {
  const { rows, detail } = screen(page);
  await showDay(page, '14/09/2026');
  const past = rows.filter({ hasText: 'Đã gặp' }).filter({ hasNotText: TODAY }).first();
  await past.getByRole('button').click();
  const date = (await past.locator('td:nth-child(1)').textContent()) ?? '';
  await detail.getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' }).click();

  const f = form(page);
  await expect(f.dialog.getByRole('heading', { level: 2 })).toHaveText('Lịch hẹn tiếp theo');
  await expect(f.dialog).toContainText(date);
  await expect(f.date).toHaveValue(date.slice(0, 5));
  await expect(f.trigger).not.toHaveValue('');
  await expect(f.dialog).toContainText(`${date} đã qua`);
  // Filled in from a past one, the dialog shows no history (mockup 6h, #163).
  await expect(f.history).toHaveCount(0);

  await f.create.click();
  await expect(f.dialog).toBeVisible();
  await f.date.fill('15/09');
  await expect(f.dialog).toContainText('Thứ Ba 15/09/2026 · hôm nay');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Trong ngày/ })).toContainText('Dự kiến');
});

test('rescheduling keeps the old appointment with its reason and links it to the new one', async ({
  page,
}) => {
  const { rows, detail } = screen(page);
  const planned = rows.filter({ hasText: 'Dự kiến' }).first();
  const oldDate = (await planned.locator('td:nth-child(1)').textContent()) ?? '';
  const oldTime = (await planned.locator('td:nth-child(2)').textContent()) ?? '';
  const name = (await planned.getByRole('button').textContent()) ?? '';
  await planned.getByRole('button').click();
  await detail.getByRole('button', { name: 'Dời lịch' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(`${name} · `);
  const time = dialog.getByRole('textbox', { name: /^Giờ mới/ });
  await expect(time).toHaveValue(oldTime);
  await dialog.getByRole('textbox', { name: /^Ngày mới/ }).fill('2/10');
  await expect(dialog).toContainText('Thứ Sáu 02/10/2026 · 17 ngày nữa');
  await time.fill('10:00');
  await dialog.getByRole('textbox', { name: /^Lý do dời/ }).fill('KH đi công tác Đà Nẵng');
  await expect(dialog).toContainText('Tạo lịch hẹn mới 02/10/2026 10:00 · Dự kiến');
  // The third line of "Khi lưu" (mockup appointment-forms.html 6e; T-536): how the history will read.
  await expect(dialog).toContainText(
    `Trong "Các lần hẹn trước": ${oldDate.slice(0, 5)} · Dời lịch · Ghi chú: KH đi công tác Đà Nẵng`,
  );
  await dialog.getByRole('button', { name: 'Dời lịch' }).click();

  // The new appointment is shown, pointing back to the old one.
  await expect(dialog).toHaveCount(0);
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText(`02/10/2026 10:00 · ${name}`);
  await expect(detail).toContainText('Dự kiến');
  const back = [oldDate, oldTime].filter(Boolean).join(' ');
  await detail.getByRole('button', { name: back }).click();

  // The old one stays, rescheduled, with the reason in its note and a link forward.
  const heading = detail.getByRole('heading', { level: 2 });
  await expect(heading).toHaveText(`${back} · ${name}`);
  // The link went with the line it was on: the focus is on the appointment shown instead (review
  // of PR 838).
  await expect(heading).toBeFocused();
  await expect(detail).toContainText('Dời lịch');
  await expect(detail).toContainText('Dời sang 02/10');
  await expect(detail).toContainText('KH đi công tác Đà Nẵng');
  await expect(detail.getByRole('button', { name: 'Dời lịch' })).toHaveCount(0);
  await detail.getByRole('button', { name: '02/10/2026 10:00' }).press('Enter');
  await expect(heading).toHaveText(`02/10/2026 10:00 · ${name}`);
  await expect(heading).toBeFocused();
});

test('a rescheduled day already past is refused unless it back-fills a meeting held then', async ({
  page,
}) => {
  const { rows, detail } = screen(page);
  const planned = rows.filter({ hasText: 'Dự kiến' }).first();
  const name = (await planned.getByRole('button').textContent()) ?? '';
  await planned.getByRole('button').click();
  await detail.getByRole('button', { name: 'Dời lịch' }).click();

  const dialog = page.getByRole('dialog');
  const backfill = dialog.getByRole('checkbox', { name: /^Nhập bù/ });
  await expect(backfill).toHaveCount(0);
  await dialog.getByRole('textbox', { name: /^Ngày mới/ }).fill('10/9');
  await expect(dialog).toContainText(
    `10/09/2026 đã qua. Ngày dời phải từ hôm nay (${TODAY}) trở đi`,
  );
  await dialog.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(dialog).toBeVisible();

  await backfill.check();
  await expect(dialog).toContainText('Thứ Năm 10/09/2026 · đã qua 5 ngày');
  await dialog.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(`10/09/2026`);
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(name);
});

/** Opens the dialog and fills a customer (its RM, or another team's), `date` and a trigger. */
async function fillAppointment(page: Page, date: string, otherTeam?: string) {
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const f = form(page);
  await f.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  await f.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  const name = (await f.dialog.locator('b').first().textContent()) ?? '';
  const rm = f.dialog.getByRole('combobox', { name: /^RM/ });
  if (otherTeam) {
    const options = await rm.locator('option').allTextContents();
    const other = options.find((option) => option.includes(' · ') && !option.endsWith(otherTeam));
    await rm.selectOption({ label: other ?? '' });
  }
  const rmName = ((await rm.locator('option:checked').textContent()) ?? '').split(' · ')[0] ?? '';
  await f.date.fill(date);
  await f.trigger.selectOption({ label: 'Hội thảo / sự kiện' });
  return { ...f, name, rmName };
}

test('keeping a day long past records a late appointment on that day', async ({ page }) => {
  const { day, detail } = screen(page);
  const f = await fillAppointment(page, '5/1');
  await expect(f.dialog).toContainText('Ý anh là 05/01/2027?');
  await f.create.click();

  await expect(f.dialog).toHaveCount(0);
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 05/01/2026');
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(`05/01/2026 · ${f.name}`);
});

/** The background of a legend's dot, by its label. */
const legendFill = (region: Locator, label: string) =>
  region
    .locator('p > span', { hasText: label })
    .locator('i')
    .evaluate((dot) => getComputedStyle(dot).backgroundColor);

test('an appointment past and still scheduled counts as unrecorded: count line, badge, year grid', async ({
  page,
}) => {
  const { calendar, year, kinds, list } = screen(page);
  const groups = ['Đã gặp', 'Dời lịch / hủy / không đến', 'Chưa ghi kết quả', 'Dự kiến'];
  await expect(calendar.locator('p > span')).toHaveText(groups);
  // --appt-unrecorded = --warn (orange), --appt-missed = --text-3 (grey): Owner G3 03/10.
  expect(await legendFill(calendar, 'Chưa ghi kết quả')).toBe('rgb(240, 160, 75)');
  expect(await legendFill(calendar, 'Dời lịch')).toBe('rgb(151, 164, 183)');

  const f = await fillAppointment(page, '10/9');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);

  const unrecorded = /^\d+ lịch · \d+ đã gặp · [1-9]\d* chưa ghi kết quả$/;
  await expect(calendar.getByText(unrecorded)).toBeVisible();
  await expect(page.getByText(/ · [1-9]\d* chưa ghi kết quả$/).first()).toBeVisible();
  // Its dot comes first in the day, before the met ones.
  const firstDot = calendar
    .getByRole('button', { name: /^10\/09\/2026:/ })
    .locator('i')
    .first()
    .evaluate((dot) => getComputedStyle(dot).backgroundColor);
  expect(await firstDot).toBe('rgb(240, 160, 75)');
  // Its name says so too: the dots are hidden from assistive tech (DR-16).
  await expect(calendar.getByRole('button', { name: /^10\/09\/2026:/ })).toHaveAccessibleName(
    /^10\/09\/2026: \d+ lịch hẹn — Chưa ghi kết quả [1-9]\d*, (Dời lịch \/ hủy \/ không đến \d+, )?Đã gặp \d+$/,
  );
  // The list says so in the status column (display only).
  await showDay(page, '10/09/2026');
  const row = list.locator('tbody tr', { hasText: f.name }).filter({ hasText: '10/09/2026' });
  await expect(row.locator('td').nth(6)).toHaveText('Chưa ghi kết quả');

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(year.locator('p > span').filter({ has: page.locator('i') })).toHaveText(groups);
  await expect(
    year.getByRole('button', { name: /^Tháng 9\/2026:/ }).locator('[title^="Chưa ghi kết quả: "]'),
  ).toHaveCount(1);
  await expect(year.getByRole('button', { name: /^Tháng 9\/2026:/ })).toHaveAccessibleName(
    /^Tháng 9\/2026: [\d,]+ lịch — Đã gặp [\d,]+, Dời lịch \/ hủy \/ không đến [\d,]+, Chưa ghi kết quả [1-9][\d,]*, Dự kiến [\d,]+$/,
  );
  // The part of a bar is in the colour of its legend in every month, the month of today too: the
  // gold tint of that month lightens what is written on it, not its bar (review of PR 1408).
  const missed = year.locator('[title^="Dời lịch / hủy / không đến: "]');
  const today = year.getByRole('button', { name: /^Tháng 9\/2026:/ });
  await expect(today.locator('[title^="Dời lịch / hủy / không đến: "]')).toHaveCount(1);
  const fills = await missed.evaluateAll((parts) =>
    parts.map((part) => getComputedStyle(part).backgroundColor),
  );
  expect(fills.length).toBeGreaterThan(1);
  expect(new Set(fills)).toEqual(new Set([await legendFill(year, 'Dời lịch')]));
  expect(await legendFill(year, 'Dời lịch')).toBe('rgb(151, 164, 183)');
  // "lịch" by the count of that month, on the tint: --text, as --text-2 and --text-3 are under
  // 4.5:1 there over the brightest glass of macOS (review #1418).
  await expect(today.locator('b').first().locator('..')).toHaveText(/^[\d,]+lịch$/);
  await expect(today.locator('b').first().locator('..')).toHaveCSS('color', 'rgb(232, 237, 244)');
});

test('an appointment of yesterday still scheduled reads unrecorded everywhere it is shown', async ({
  page,
}) => {
  const { day, detail } = screen(page);
  const f = await fillAppointment(page, '14/9');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);

  await expect(day.getByRole('listitem').filter({ hasText: f.name })).toContainText(
    'Chưa ghi kết quả',
  );
  const status = detail.locator('div', { has: page.getByText('Trạng thái', { exact: true }) });
  await expect(status.locator('dd')).toHaveText('Chưa ghi kết quả');

  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const next = form(page);
  await next.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(f.name);
  await next.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await expect(next.history.getByRole('listitem').filter({ hasText: '14/09' })).toContainText(
    'Chưa ghi kết quả',
  );
  await next.dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(next.dialog).toHaveCount(0);

  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  // Exact: "Danh sách lịch hẹn" of the screen left behind holds the same row (review #683).
  const appointments = page.getByRole('table', { name: 'Lịch hẹn', exact: true });
  await expect(appointments.locator('tbody tr', { hasText: '14/09' })).toContainText(
    'Chưa ghi kết quả',
  );
});

test('the dialogs and the KYC timeline of a past appointment still scheduled say unrecorded', async ({
  page,
}) => {
  const { detail } = screen(page);
  const f = await fillAppointment(page, '14/9');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  const dialog = page.getByRole('dialog');
  const closeWith = async (name: string) => {
    await dialog.getByRole('button', { name, exact: true }).click();
    await expect(dialog).toHaveCount(0);
  };

  await detail.getByRole('button', { name: 'Dời lịch' }).click();
  // The new appointment it books is still "Dự kiến"; the old one is not.
  await expect(dialog).toContainText(`${f.name} · Thứ Hai 14/09/2026 · Chưa ghi kết quả`);
  await closeWith('Hủy');

  await detail.getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' }).click();
  await expect(dialog).toContainText('Từ lịch 14/09/2026 · Chưa ghi kết quả · điền sẵn, sửa được');
  await closeWith('Hủy');

  await detail.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(dialog).toContainText(`${f.name} · Chưa ghi kết quả`);
  await closeWith('Hủy');

  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await expect(page.getByRole('region', { name: 'Dòng thời gian' })).toContainText(
    '14/09/2026 · chưa ghi kết quả',
  );
});

test('a coordinator filter hiding the new appointment is cleared', async ({ page }) => {
  const { coordinator, day, detail } = screen(page);
  await coordinator.selectOption({ label: 'Không có người phối hợp' });
  const f = await fillAppointment(page, '30/9');
  await f.dialog.getByRole('combobox', { name: 'Thêm người phối hợp' }).selectOption({ index: 1 });
  await f.dialog.getByRole('button', { name: 'Thêm', exact: true }).click();
  await f.create.click();

  await expect(f.dialog).toHaveCount(0);
  await expect(coordinator).toHaveValue('any');
  await expect(day.getByRole('button', { name: f.name })).toBeVisible();
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(`30/09/2026 · ${f.name}`);
});

// The list on "Chưa ghi kết quả", as luật 2 of Điểm nhấn opens it: empty under two filters, it
// names both with one "Bỏ lọc"; a new appointment of another group clears the group, so the list
// shows it.
test('a list on a group of Điểm nhấn names both filters when empty, and lets a new appointment of another group in', async ({
  page,
}) => {
  const { list, rows, kinds, coordinator, detail } = screen(page);
  const past = await fillAppointment(page, '10/9');
  await past.create.click();
  await expect(past.dialog).toHaveCount(0);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await page
    .getByRole('region', { name: 'Điểm nhấn' })
    .getByRole('link')
    .filter({ hasText: 'buổi hẹn đã qua chưa ghi kết quả' })
    .click();
  const listed = page.getByRole('region', { name: 'Danh sách lịch hẹn' });
  await expect(listed).toContainText('Đang lọc: Chưa ghi kết quả');

  // Today has nothing unrecorded: empty, the list names the group, then both filters.
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Đang lọc nhóm Chưa ghi kết quả. Bỏ lọc hoặc xem kỳ khác.');
  await expect(listed.getByRole('button', { name: 'Bỏ lọc' })).toHaveCount(1);
  await coordinator.selectOption({ label: 'Không có người phối hợp' });
  await expect(rows).toContainText(
    'Đang lọc nhóm Chưa ghi kết quả và Phối hợp: Không có người phối hợp. Bỏ lọc hoặc xem kỳ khác.',
  );
  await expect(listed.getByRole('button', { name: 'Bỏ lọc' })).toHaveCount(1);

  const f = await fillAppointment(page, '20/9');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  await expect(listed.getByText('Đang lọc')).toHaveCount(0);
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(`20/09/2026 · ${f.name}`);
  const made = list.locator('tbody tr[aria-current="true"]');
  await expect(made).toHaveCount(1);
  await expect(made).toContainText(f.name);
});

// Review #1831: the list draws its first hundred rows, the latest first; an appointment made on a
// day past them, the list left on the month as luật 2 of Điểm nhấn opens it, is drawn down to and
// chosen, not left out of sight until "Hiện thêm".
test('an appointment made past the first hundred rows of the month is in the list, chosen', async ({
  page,
}) => {
  const { list, detail } = screen(page);
  // One appointment gone by with no outcome, for luật 2 to name.
  const past = await fillAppointment(page, '10/9');
  await past.create.click();
  await expect(past.dialog).toHaveCount(0);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await page
    .getByRole('region', { name: 'Điểm nhấn' })
    .getByRole('link')
    .filter({ hasText: 'buổi hẹn đã qua chưa ghi kết quả' })
    .click();
  await expect(page.getByRole('region', { name: 'Danh sách lịch hẹn' })).toContainText(
    'Đang lọc: Chưa ghi kết quả',
  );

  const f = await fillAppointment(page, '20/9');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(`20/09/2026 · ${f.name}`);
  const made = list.locator('tbody tr[aria-current="true"]');
  await expect(made).toContainText(f.name);
  // Past the first hundred, as the case means it.
  const at = await made.evaluate((row) => [...row.parentElement!.children].indexOf(row));
  expect(at).toBeGreaterThanOrEqual(100);
  await expect(page.getByText(/^Đang hiện \d+ \/ [\d,]+ lịch$/)).toHaveText(
    new RegExp(`^Đang hiện ${Math.ceil((at + 1) / 100) * 100} / `),
  );
  // Away to another month and back to this one, its filters as they were: the list starts over at
  // its first hundred, and is drawn down to the row again (review #1915, GPT-1915-1).
  await page.getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(made).toHaveCount(0);
  await page.getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(made).toContainText(f.name);
});

// Review #1915 (GPT-1915-1): an appointment chosen again in Trong ngày, once a sort of the list put
// it past the rows shown, is drawn down to again, the sort kept; a sort alone keeps the count.
test('an appointment chosen again in Trong ngày, sorted past the rows shown, is drawn down to again', async ({
  page,
}) => {
  const { list, day, calendar, column } = screen(page);
  const current = list.locator('tbody tr[aria-current="true"]');
  const hundred = page.getByText(/^Đang hiện 100 \/ [\d,]+ lịch$/);
  // The latest day of the month: among the first hundred rows, newest first.
  const latest = (await column(1))[0] ?? '';
  await calendar.getByRole('button', { name: new RegExp(`^${latest}:`) }).click();
  await expect(day.getByRole('heading', { level: 2 })).toHaveText(`Trong ngày ${latest}`);
  const chosen = day.getByRole('listitem').first().getByRole('button');
  const name = (await chosen.textContent()) ?? '';
  await chosen.click();
  await expect(current).toContainText(name);
  await expect(hundred).toBeVisible();

  // Oldest first (↓, none, ↑): the day goes to the end of the month, past the hundred kept.
  const date = list.getByRole('columnheader', { name: 'Ngày' });
  for (const sort of ['none', 'ascending']) {
    await date.click();
    await expect(date).toHaveAttribute('aria-sort', sort);
  }
  await expect(current).toHaveCount(0);
  await expect(hundred).toBeVisible();

  await chosen.click();
  await expect(current).toContainText(name);
  await expect(current).toContainText(latest);
  await expect(date).toHaveAttribute('aria-sort', 'ascending');
  await expect(hundred).toHaveCount(0);
});

// Review #1963: two appointments alike in every word bear their numbers in one order in the list
// and in Trong ngày, so "số 1" of either opens the same appointment.
test('appointments alike in every word bear the same number in the list and in Trong ngày', async ({
  page,
}) => {
  const name = 'Ửng Hai Lịch';
  await createKycCustomer(page, name);
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Lịch hẹn' })
    .click();
  const { list, day, kinds } = screen(page);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
    const dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
    await dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(name);
    await dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
    await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('15/9');
    await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
    await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
    await expect(dialog).toHaveCount(0);
  }
  const current = list.locator('tbody tr[aria-current="true"]');
  for (const number of ['số 1', 'số 2']) {
    const alike = new RegExp(`^${name} · .* · ${number}$`);
    await day.getByRole('button', { name: alike }).click();
    await expect(current.getByRole('button', { name: alike })).toHaveCount(1);
  }
});

// Review #1895: in the smallest window of the app (tauri.conf.json, 1 100 × 700) today's day of the
// month calendar keeps its number, "· hôm nay" and its count inside it, in either language and with
// the tokens of either system (the system font of macOS is wider than Segoe UI): the tag goes under
// the line of the day and its count. From 1 280 the count stays beside the day, as in every other
// day, and the week of today is as high as the others. Every case is read before one check, so a
// run names all that fail.
test("today's day of the month calendar down to 1 100 × 700, either language and system: its count inside, beside the day", async ({
  page,
}) => {
  const found: Record<string, string[]> = {};
  for (const currency of ['VND', 'USD'] as const) {
    await gotoDemo(page, currency, '#/appointments');
    const today = page.getByRole('main').locator('[aria-current="date"]');
    const count = today.locator('b');
    for (const width of [1100, 1280, 1440]) {
      await page.setViewportSize({ width, height: width === 1100 ? 700 : 900 });
      for (const os of ['win', 'mac'] as const) {
        await markOs(page, os);
        await expect(count).toHaveText(/\d/);
        // On the first line, beside the day: as high as the cell's edge and padding.
        const [cell, number] = [await today.boundingBox(), await count.boundingBox()];
        const beside = number!.y - cell!.y < 12;
        // The days of the calendar, its heading row of weekdays aside.
        const lowest = await today.evaluate((day) =>
          Math.min(
            ...[...day.parentElement!.children]
              .map((one) => one.getBoundingClientRect().height)
              .filter((height) => height > 30),
          ),
        );
        found[`${currency} ${os} ${width}`] = [
          ...(await sticksOut(today)),
          ...(width > 1100 && !beside ? ['count not beside the day'] : []),
          ...(width > 1100 && cell!.height > lowest + 0.5 ? ['week of today higher'] : []),
        ];
      }
    }
  }
  expect(found).toEqual(Object.fromEntries(Object.keys(found).map((key) => [key, []])));
});

test('an appointment for an RM outside the scope says so; the scope stays', async ({ page }) => {
  const { detail } = screen(page);
  await pickScope(page, { team: 'Sao Mai' });
  const f = await fillAppointment(page, '30/9', 'Sao Mai');
  // The page clock held: a toast shown by mistake would stay, not leave by itself in 4,2 s (review #1404).
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1_000));
  await f.create.click();

  await expect(f.dialog).toHaveCount(0);
  const notice = page.getByRole('status').filter({ hasText: 'Đã tạo lịch hẹn' });
  await expect(notice).toHaveText(
    `Đã tạo lịch hẹn 30/09/2026 cho ${f.rmName}. RM này nằm ngoài góc nhìn hiện tại nên lịch không hiện ở đây; đổi góc nhìn để xem.`,
  );
  await expect(scopePill(page)).toHaveText('Team Sao Mai');
  await expect(detail).toContainText('Chọn một lịch hẹn để xem chi tiết.');
  // The line says it: no toast besides (VA3b; review #1404).
  await expect(page.locator('[aria-live="polite"][aria-atomic="true"]')).toBeEmpty();

  await pickScope(page, 'all');
  await expect(notice).toHaveCount(0);
  await expect(detail.getByRole('heading', { level: 2 })).toContainText(`30/09/2026 · ${f.name}`);
});

const chipCount = async (chip: ReturnType<Page['getByRole']>) =>
  Number(await chip.locator('span').last().textContent());

// DR6-83: 6h for an RM outside the scope takes the detail away, its button with it; the focus goes
// to the line saying where the appointment went, not to the page.
test('by the keyboard, a next appointment made out of sight leaves the focus on the line saying so (DR6-83)', async ({
  page,
}) => {
  const { rows, detail } = screen(page);
  await pickScope(page, { team: 'Sao Mai' });
  await showDay(page, '14/09/2026');
  await rows.first().getByRole('button').click();
  const next = detail.getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' });
  await next.press('Enter');
  const f = form(page);
  const rm = f.dialog.getByRole('combobox', { name: /^RM/ });
  const options = await rm.locator('option').allTextContents();
  const other = options.find((option) => option.includes(' · ') && !option.endsWith('Sao Mai'));
  await rm.selectOption({ label: other ?? '' });
  await f.date.fill('16/9');
  await f.create.press('Enter');

  await expect(f.dialog).toHaveCount(0);
  const notice = page.getByRole('status').filter({ hasText: 'Đã tạo lịch hẹn' });
  await expect(notice).toContainText('RM này nằm ngoài góc nhìn hiện tại');
  await expect(next).toHaveCount(0);
  await expect(notice).toBeFocused();
});

// Review of PR 846: a customer handed over to another RM takes the planned appointment with it, not
// the one it was moved from. "Dời sang" / "Dời từ" naming the one out of sight takes the detail
// away, its link with it; the focus goes to the line saying where it is, which made nothing.
test('by the keyboard, a reschedule link to an appointment out of sight leaves the focus on the line saying so', async ({
  page,
}) => {
  const { rows, detail } = screen(page);
  await pickScope(page, { team: 'Sao Mai' });
  const planned = rows.filter({ hasText: 'Dự kiến' }).first();
  const oldDate = (await planned.locator('td:nth-child(1)').textContent()) ?? '';
  const oldTime = (await planned.locator('td:nth-child(2)').textContent()) ?? '';
  const oldRm = (await planned.locator('td:nth-child(4)').textContent()) ?? '';
  const name = (await planned.getByRole('button').textContent()) ?? '';
  await planned.getByRole('button').click();
  await detail.getByRole('button', { name: 'Dời lịch' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Ngày mới/ }).fill('2/10');
  await dialog.getByRole('textbox', { name: /^Giờ mới/ }).fill('10:00');
  await dialog.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(dialog).toHaveCount(0);

  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click();
  const edit = page.getByRole('dialog', { name: `Sửa hồ sơ · ${name}` });
  const picker = edit.getByRole('combobox', { name: 'RM phụ trách' });
  const options = await picker.locator('option').allTextContents();
  const other = options.find((option) => option.includes(' · ') && !option.endsWith('Sao Mai'));
  const [newRm = '', newTeam = ''] = (other ?? '').split(' · ');
  await picker.selectOption({ label: other ?? '' });
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(edit).toHaveCount(0);

  const outside = (date: string, rm: string) =>
    `Lịch hẹn ${date} do ${rm} phụ trách. RM này nằm ngoài góc nhìn hiện tại nên lịch không hiện ở đây; đổi góc nhìn để xem.`;
  const notice = page.getByRole('status').filter({ hasText: 'ngoài góc nhìn' });
  await page.goto('/#/appointments');
  await showDay(page, oldDate);
  await rows.filter({ hasText: name }).filter({ hasText: 'Dời lịch' }).getByRole('button').click();
  await detail.getByRole('button', { name: '02/10/2026 10:00' }).press('Enter');
  await expect(notice).toHaveText(outside('02/10/2026', newRm));
  await expect(notice).toBeFocused();

  // From the new RM's team, the new one is shown; "Dời từ" names the old one, on the old RM.
  await pickScope(page, { team: newTeam });
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText(`02/10/2026 10:00 · ${name}`);
  await detail
    .getByRole('button', { name: [oldDate, oldTime].filter(Boolean).join(' ') })
    .press('Enter');
  await expect(notice).toHaveText(outside(oldDate, oldRm));
  await expect(notice).toBeFocused();
});

test('an RM picked in the strip narrows the appointments to it, until picked again', async ({
  page,
}) => {
  const { day, column } = screen(page);
  await pickScope(page, { team: 'Sao Mai' });
  const strip = page.getByRole('region', { name: 'RM của team Sao Mai' });
  const teamTotal = await total(page);
  expect(await chipCount(strip.getByRole('button', { name: /^Cả team/ }))).toBe(teamTotal);
  const chip = strip.getByRole('button').nth(1);
  const name = (await chip.locator('span').first().textContent()) ?? '';

  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  // The toolbar says whose appointments these are (VA4a); the count of the period stays here.
  await expect(page.getByRole('banner').getByRole('paragraph')).toHaveText(
    `Team Sao Mai → ${name}`,
  );
  await expect.poll(() => total(page)).toBe(await chipCount(chip));
  await expectList(page, await total(page));
  expect(new Set(await column(4))).toEqual(new Set([name]));
  for (const rm of await day.getByRole('heading', { level: 4 }).allTextContents()) {
    expect(rm).toBe(name);
  }

  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => total(page)).toBe(teamTotal);
});

test('the RM picked on Customers is still picked on Appointments', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Khách hàng' }).click();
  await pickScope(page, { team: 'Sao Mai' });
  const chip = page.getByRole('region', { name: 'RM của team Sao Mai' }).getByRole('button').nth(2);
  const name = (await chip.locator('span').first().textContent()) ?? '';
  await chip.click();

  await nav.getByRole('link', { name: 'Lịch hẹn' }).click();
  const strip = page.getByRole('region', { name: 'RM của team Sao Mai' });
  await expect(strip.getByRole('button', { pressed: true })).toHaveText(
    new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
  );
  await expect.poll(async () => new Set(await screen(page).column(4))).toEqual(new Set([name]));
});

test('the numbers in the strip follow the period', async ({ page }) => {
  await pickScope(page, { team: 'Sao Mai' });
  const strip = page.getByRole('region', { name: 'RM của team Sao Mai' });
  const counts = () => strip.getByRole('button').locator('span:last-child').allTextContents();
  const month = await counts();

  await screen(page).kinds.getByRole('radio', { name: 'Ngày' }).click();
  await expect.poll(counts).not.toEqual(month);
  expect(await chipCount(strip.getByRole('button', { name: /^Cả team/ }))).toBe(await total(page));
});

test('a rescheduled appointment reads grey in the history, not the orange of unrecorded', async ({
  page,
}) => {
  const { detail } = screen(page);
  // Yesterday, still scheduled, then moved on: a past rescheduled appointment.
  const f = await fillAppointment(page, '14/9');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  await detail.getByRole('button', { name: 'Dời lịch' }).click();
  const move = page.getByRole('dialog');
  await move.getByRole('textbox', { name: /^Ngày mới/ }).fill('2/10');
  await move.getByRole('textbox', { name: /^Lý do dời/ }).fill('KH bận');
  await move.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(move).toHaveCount(0);

  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const next = form(page);
  await next.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(f.name);
  await next.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  const status = next.history.getByText('Dời lịch', { exact: true }).first();
  await expect(status).toBeVisible();
  // --appt-missed = --text-3 (grey), not --warn rgb(240, 160, 75): Owner G3 03/10.
  expect(await css(status, 'color')).toBe('rgb(151, 164, 183)');
});

test('the detail shows the latest accepted AI analysis read-only, or a link to analyse (spec Phase 5 §9.2)', async ({
  page,
}) => {
  await stubChatGptWeb(page);
  const name = 'Lan Lịch AI';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('30/9');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);

  const { list, detail } = screen(page);
  const ai = detail.getByRole('region', { name: 'KYC Intelligence' });
  const open = async () => {
    await page.goto('/#/appointments');
    await list.getByRole('button', { name }).click();
    await expect(detail.getByRole('heading', { level: 2 })).toContainText(name);
  };

  // No analysis yet: a link to the profile, where the AI is run; no AI button here.
  await open();
  await expect(ai).toContainText('Chưa có phân tích AI.');
  await expect(detail.getByRole('button', { name: /Phân tích/ })).toHaveCount(0);
  await ai.getByRole('link', { name: 'Mở Hồ sơ KH để phân tích →' }).click();
  // Exact: the detail's heading "date · name" is still up until the profile renders (T-262).
  await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();

  const panel = panelOf(page);
  await panel.getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(panel).toContainText('CURRENT');

  await open();
  await expect(ai).toContainText('CURRENT');
  await expect(ai).toContainText('PROFILE_DISCOVERY');
  await expect(ai).toContainText('Mock');
  await expect(ai).toContainText('v2 · 15/09');
  await expect(ai.getByRole('heading', { level: 4 })).toHaveText([
    'Next Best Actions',
    'Discovery Strategy',
  ]);
  await expect(
    ai.getByRole('region', { name: 'Next Best Actions' }).getByRole('listitem'),
  ).toContainText(['Hẹn buổi gặp tiếp để tìm hiểu thêm']);
  await expect(ai).toContainText(/Mức bằng chứng: thấp · 1 dữ kiện, mới nhất 15\/09\/2026/);
  await expect(detail.getByRole('button', { name: /Phân tích/ })).toHaveCount(0);

  // A KYC change after it makes it STALE.
  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await addKycNote(page, name, [['Nơi sinh sống', 'Huế']]);
  await expect(panel).toContainText('STALE');
  await open();
  await expect(ai).toContainText('STALE');
  await expect(ai).not.toContainText('CURRENT');
  // Faded as the panel is, its text still reads at WCAG AA (DR6-21).
  expect(await lowestContrast(ai)).toBeGreaterThanOrEqual(4.5);

  // Analysed again by ChatGPT web: its badge, not the Mock's (R2-18).
  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await panel.getByRole('button', { name: 'Phân tích bằng ChatGPT web' }).click();
  await panel.getByRole('textbox', { name: 'Dán kết quả' }).fill(discoveryOutput());
  await panel.getByRole('button', { name: 'Kiểm tra và lưu' }).click();
  await expect(panel).toContainText('CURRENT');
  await open();
  await expect(ai).toContainText('CURRENT');
  await expect(ai.getByText('ChatGPT web', { exact: true })).toBeVisible();
  await expect(ai).not.toContainText('Mock');
});

// D3 (mockup forecast.html #dialogs; golden D `forecast.md` mục 4 điểm 4, 5): the case size of the
// Forecast is typed when booking, kept or changed when rescheduling, and opens the next booking.
test('a case size typed when booking is kept with its day by a reschedule, and opens the next booking', async ({
  page,
}) => {
  const { detail } = screen(page);
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const f = form(page);
  await f.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  const match = f.dialog
    .getByRole('list', { name: 'KH khớp' })
    .getByRole('button')
    .filter({ hasText: /N1$/ })
    .first();
  // The match reads name, code, stage: the code finds the customer again below.
  const name = (await match.locator('b').textContent()) ?? '';
  const code = ((await match.textContent()) ?? '').slice(name.length, -2);
  await match.click();
  const size = f.dialog.getByRole('textbox', { name: /^Case size dự kiến/ });
  await expect(size).toHaveAccessibleDescription(
    /Số này vào Forecast của ngày hẹn\. Để trống thì lịch nằm trong "Lịch thiếu case size"\.$/,
  );
  await f.date.fill('30/9');
  await f.trigger.selectOption({ label: 'Khác' });
  // 0 is no case size (F19): nothing is booked.
  await size.fill('0');
  await f.create.click();
  await expect(f.dialog).toContainText('Case size phải lớn hơn 0 (hoặc để trống).');
  await size.fill('45 tr');
  await expect(size).toHaveAccessibleDescription(/^VNĐ 45,000,000 VNĐ \(45 tr\)/);
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  await expect(detail.getByRole('heading', { level: 2 })).toContainText('30/09/2026');

  // One day on, so the day a number was entered reads apart from the day of a reschedule.
  await page.clock.fastForward('24:00:00');
  const reschedule = detail.getByRole('button', { name: 'Dời lịch' });
  const moving = page.getByRole('dialog');
  const moved = moving.getByRole('textbox', { name: /^Case size dự kiến \(của lịch mới\)/ });
  const moveTo = async (day: string) => {
    await moving.getByRole('textbox', { name: /^Ngày mới/ }).fill(day);
    await moving.getByRole('button', { name: 'Dời lịch' }).click();
    await expect(moving).toHaveCount(0);
  };
  await reschedule.click();
  await expect(moved).toHaveValue('45,000,000');
  await expect(moved).toHaveAccessibleDescription(
    'VNĐ 45,000,000 VNĐ (45 tr) · mở sẵn số của lịch đang dời; giữ nguyên thì lịch mới mang cả số lẫn ngày nhập cũ (15/09/2026)',
  );
  // A lịch of a customer in N1 (mockup forecast.html #dialogs): it leaves the Forecast, its number
  // moves to the new day, unless that is a Sunday, which the Forecast does not count.
  const newDay = moving.getByRole('textbox', { name: /^Ngày mới/ });
  await newDay.fill('4/10');
  await expect(moving).toContainText(
    '30/09 → Dời lịch (giữ lại trong lịch sử, không tính gặp, rời khỏi Forecast)',
  );
  await expect(moving).not.toContainText('chuyển sang ngày');
  await newDay.fill('2/10');
  await expect(moving).toContainText(
    'Tạo lịch hẹn mới 02/10/2026 · Dự kiến · cùng RM, trigger, người phối hợp; 45 tr chuyển sang ngày 02/10 của Forecast',
  );
  await moveTo('2/10');
  await expect(detail.getByRole('heading', { level: 2 })).toContainText('02/10/2026');

  // Kept: the new appointment carries the number and the day it was entered, not the day it moved.
  await reschedule.click();
  await expect(moved).toHaveAccessibleDescription(/ngày nhập cũ \(15\/09\/2026\)$/);
  // Changed while rescheduling: a number entered then.
  await moved.fill('50 tr');
  await expect(moved).toHaveAccessibleDescription('VNĐ 50,000,000 VNĐ (50 tr)');
  await moveTo('5/10');
  await reschedule.click();
  await expect(moved).toHaveValue('50,000,000');
  await expect(moved).toHaveAccessibleDescription(/ngày nhập cũ \(16\/09\/2026\)$/);
  await moving.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(moving).toHaveCount(0);

  // The next booking of the customer opens with the number entered last, a suggestion to change:
  // later than any number of the sample data (T-536).
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  await f.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(code);
  await f.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').click();
  await expect(size).toHaveValue('50,000,000');
  await expect(size).toHaveAccessibleDescription(
    /^VNĐ 50,000,000 VNĐ \(50 tr\) · điền sẵn số gần nhất của KH \(nhập 16\/09\/2026\); sửa được/,
  );
  await size.fill('60 tr');
  await expect(size).toHaveAccessibleDescription(
    /^VNĐ 60,000,000 VNĐ \(60 tr\) Số này vào Forecast/,
  );
});

// 6f opens the case size of a cancelled appointment too: made met without touching the field, it
// keeps the number and the day it was entered (golden D mục 4 điểm 2).
test('a cancelled appointment made met in 6f keeps its case size and the day it was entered', async ({
  page,
}) => {
  const { detail } = screen(page);
  const f = await fillAppointment(page, '14/9');
  const size = f.dialog.getByRole('textbox', { name: /^Case size dự kiến/ });
  await size.fill('45 tr');
  await f.create.click();
  await expect(f.dialog).toHaveCount(0);
  await detail.getByRole('button', { name: 'Ghi kết quả' }).click();
  const outcome = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  await outcome.getByRole('radio', { name: 'Hủy', exact: true }).check();
  await outcome.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(outcome).toHaveCount(0);

  // One day on: a number entered again would read 16/09.
  await page.clock.fastForward('24:00:00');
  await detail.getByRole('button', { name: 'Sửa kết quả' }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa kết quả cuộc gặp' });
  await edit.getByRole('radio', { name: 'Đã gặp', exact: true }).check();
  await edit
    .getByRole('radiogroup', { name: 'Nhóm sau cuộc gặp' })
    .getByRole('radio', { name: /giữ nguyên$/ })
    .check();
  await edit.getByRole('textbox', { name: /^Việc tiếp theo/ }).fill('Gửi bảng minh họa');
  await expect(edit.getByRole('textbox', { name: /^Case size/ })).toHaveValue('45,000,000');
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(detail).toContainText('Đã gặp');

  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const next = form(page);
  await next.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(f.name);
  await next.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await expect(size).toHaveValue('45,000,000');
  await expect(size).toHaveAccessibleDescription(
    /điền sẵn số gần nhất của KH \(nhập 15\/09\/2026\)/,
  );
});

// Two appointments of one customer on one day, no time, one cancelled: the buttons that open them
// read apart by status (DR6-184); the detail keeps every line of a trigger note (DR6-190).
test('two appointments of one customer on one day read apart by status; the detail keeps the lines of the trigger', async ({
  page,
}) => {
  const { day, detail } = screen(page);
  const first = await fillAppointment(page, '21/9');
  await first.dialog.getByRole('textbox', { name: /^Mô tả trigger/ }).fill('Dòng một Dòng hai');
  await first.create.click();
  await expect(first.dialog).toHaveCount(0);
  const trigger = detail.locator('div', { has: page.getByText('Trigger', { exact: true }) });
  expect(await trigger.locator('dd').innerText()).toContain('Dòng một\nDòng hai');

  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const again = form(page);
  await again.dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(first.name);
  await again.dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await again.date.fill('21/9');
  await again.trigger.selectOption({ label: 'Khác' });
  await again.create.click();
  await expect(again.dialog).toHaveCount(0);
  await detail.getByRole('button', { name: 'Ghi kết quả' }).click();
  const outcome = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  await outcome.getByRole('radio', { name: 'Hủy', exact: true }).check();
  await outcome.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(outcome).toHaveCount(0);

  const buttons = day.getByRole('button', { name: new RegExp(`^${first.name} · 21/09/2026 · `) });
  await expect(buttons).toHaveCount(2);
  const names = await buttons.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
  expect(names.map((name) => name?.split(' · ').at(-1)).sort()).toEqual(['Dự kiến', 'Hủy']);
});
