import { expect, test, type Locator, type Page } from './fixtures';
import { asExe, gotoDemo, screenSub, vietnameseTextOn } from './support';

// The app in English, on data in USD (ADR-0018 §1: data in another currency than VND always shows
// English). The data opens through web mode's `?demo=` (gotoDemo). Each round of translation
// (G-07, G-12 … G-16a) adds the cases of its screens here, and may check them with
// vietnameseTextOn; until then most labels of a screen still read in Vietnamese.

/** The teams of the English sample set, as the Overview lists them. */
const ENGLISH_TEAMS = ['Horizon', 'North Star', 'Sunrise'];

/** The teams of the Vietnamese one. */
const VIETNAMESE_TEAMS = ['Bình Minh', 'Hừng Đông', 'Sao Mai'];

/** The period pill of the toolbar, in English (`periodPill` of support.ts finds the Vietnamese). */
const englishPill = (page: Page) => page.getByRole('banner').getByRole('group', { name: 'Period' });

/**
 * What `vietnameseTextOn` finds that `area` shows: in its text, or in the names of what it holds.
 * A text found elsewhere that `area` happens to hold counts too.
 */
async function vietnameseIn(page: Page, area: Locator) {
  const shown = await area.evaluate((root) => {
    const names = [root, ...root.querySelectorAll('[aria-label], [title], [placeholder]')].flatMap(
      (element) =>
        ['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
    );
    // textContent, not innerText: a text drawn in capitals (`text-transform`) is matched as written.
    return [root.textContent ?? '', ...names].join('\n').normalize('NFC').replace(/\s+/g, ' ');
  });
  return (await vietnameseTextOn(page)).filter(({ text }) => shown.includes(text));
}

/** Overview's comparison of the teams, a row per team. */
const teamRows = (page: Page) => page.getByRole('main').getByRole('table').getByRole('row');

/** Overview shows the English sample set in dollars, never an amount in VND. */
async function expectEnglishSetInUsd(page: Page) {
  const main = page.getByRole('main');
  for (const team of ENGLISH_TEAMS) {
    await expect(teamRows(page).filter({ hasText: team })).toHaveCount(1);
  }
  for (const team of VIETNAMESE_TEAMS) await expect(main).not.toContainText(team);
  await expect(main.getByText(/^\$\d[\d,]*(\.\d+)?( ?(K|Mil|Bil))?$/).first()).toBeVisible();
  await expect(main).not.toContainText('VNĐ');
  await expect(main).not.toContainText(/\d (tr|tỷ)(?!\p{L})/u);
}

/**
 * VND data in Vietnamese: the page in Vietnamese once the screen shows (until the data opens it has
 * the machine's language, so earlier it would pass too soon), and the Vietnamese sample set.
 */
async function expectVietnameseSet(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tổng quan');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  for (const team of VIETNAMESE_TEAMS) {
    await expect(teamRows(page).filter({ hasText: team })).toHaveCount(1);
  }
}

test('USD data opens in English: the page, the period picker, dollars and the English sample set', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/overview');

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  // The labels of the period picker are built as their module loads (`PERIOD_LABELS`): English
  // only when main.tsx takes the language from the data before it loads the screens. A static
  // import of a screen there would leave them in Vietnamese. G-07 translates the kinds.
  await englishPill(page).getByRole('button').nth(1).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  await expect(layer).toBeVisible();
  await expect(layer).toContainText('A choice updates the numbers at once');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();

  await expectEnglishSetInUsd(page);
});

// G-07 (golden so-va-tien-te.md §7; ADR-0018 §6, mockup ngon-ngu-tien-te.html `#english`): where
// there is room a day or a period names its month (the line under the name of the screen, the head
// of "Lưu ý", the line under a date field); the period pill writes it short; a date field and a
// table keep dd/mm/yyyy. The e2e day is Tuesday 15/09/2026. The dialog and the Appointments screen
// keep their Vietnamese labels until G-13 translates them.
test('dates in English: the month named where there is room, short in the pill, dd/mm/yyyy in fields and tables', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/overview');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');

  const sub = screenSub(page);
  await expect(sub).toHaveText('September 2026 · 1 – 15 Sep 2026 (MTD) · All');
  const pill = englishPill(page);
  await expect(pill.getByRole('button').nth(1)).toHaveText('Sep 2026');
  expect(await vietnameseIn(page, sub)).toEqual([]);
  expect(await vietnameseIn(page, pill)).toEqual([]);

  // The layer of the pill: its kinds and its months, then the days of a month.
  await pill.getByRole('button').nth(1).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  expect(await vietnameseIn(page, layer)).toEqual([]);
  await layer.getByRole('radio', { name: 'Day' }).click();
  // The days of the month, under the month short (Y10) and the weekdays (Y12).
  await expect(layer.getByRole('group', { name: 'Sep 2026' })).toBeVisible();
  for (const weekday of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
    await expect(layer.getByText(weekday, { exact: true })).toBeVisible();
  }
  expect(await vietnameseIn(page, layer)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(sub).toHaveText('Tue 15 Sep 2026 · today · All');
  await expect(pill.getByRole('button').nth(1)).toHaveText('15/09/2026');

  // The head of "Lưu ý": today, by its weekday and its month.
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Heads-up: / })
    .click();
  const headsUp = page.getByRole('dialog', { name: 'Heads-up' });
  const head = headsUp.getByText(/^Tue 15 Sep 2026 · All · \d+ appointments?$/);
  await expect(head).toBeVisible();
  expect(await vietnameseIn(page, head)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(headsUp).toBeHidden();

  // The line under the date field of a new appointment; the field keeps what was typed.
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  const day = booking.getByRole('textbox', { name: /^Ngày/ });
  await day.fill('12/11/2026');
  const read = booking.getByText('Thu 12 Nov 2026 · in 58 days', { exact: true });
  await expect(read).toBeVisible();
  await expect(day).toHaveValue('12/11/2026');
  expect(await vietnameseIn(page, read)).toEqual([]);
  // The dialog around it is still in Vietnamese: what the check finds there, it would find above.
  expect(await vietnameseIn(page, booking)).toContainEqual(
    expect.objectContaining({ text: 'Lịch hẹn mới' }),
  );
  await booking.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(booking).toBeHidden();

  // A table: the days of the Appointments list in dd/mm/yyyy.
  const list = page.getByRole('table', { name: 'Danh sách lịch hẹn' });
  await expect(list.getByRole('row').nth(1).getByRole('cell').first()).toHaveText(
    /^\d\d\/09\/2026$/,
  );
});

// G-10: the suggested questions of the hạng mục KYC still missing, the SYSTEM note the profile
// writes in KYC and the head of its version, in English. The dialog keeps its Vietnamese labels
// until G-13, the rest of the KYC card until G-14b.
test('a new customer in English: the suggested questions of the missing KYC, the profile note', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Khách hàng mới' });
  await dialog.getByRole('textbox', { name: 'Họ tên' }).fill('Quinn Harlow');
  await dialog.getByRole('combobox', { name: 'RM phụ trách' }).selectOption({ index: 1 });
  await dialog.getByRole('textbox', { name: /^Ngày sinh/ }).fill('1984');
  await dialog.getByRole('radio', { name: 'Nữ' }).check();
  await dialog.getByRole('button', { name: 'Lưu KH' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: /Quinn Harlow/ }).click();

  // KYC_INSUFFICIENT: the questions are open, so what they show is read.
  const kyc = page.getByRole('region', { name: 'Dữ kiện KYC' });
  const questions = kyc.getByRole('group').filter({ hasText: 'Suggested questions' });
  await expect(
    questions.getByText('Would you share a little about your family — are you married at present?'),
  ).toBeVisible();
  await expect(questions.getByText('Goals & timeline')).toBeVisible();
  expect(await vietnameseIn(page, questions)).toEqual([]);

  const update = page.getByRole('region', { name: 'Dòng thời gian' }).getByRole('listitem').first();
  await expect(update).toContainText('KYC update 15/09/2026');
  await expect(update).toContainText('Customer profile: birth year 1984; gender Female');
});

// ADR-0018 §7: Nạp lại keeps the currency of the data and seeds the sample set of it. Settings is
// translated at G-16a, which moves the labels here to English.
test('reloading the simulated data of USD data seeds the English set in USD again', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/settings');
  const section = page.getByRole('region', { name: 'Replace all data' });
  await section.getByRole('button', { name: 'Nạp lại…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await dialog.getByRole('textbox').fill('NẠP LẠI');
  await dialog.getByRole('button', { name: 'Nạp lại', exact: true }).click();
  await expect(section.getByRole('status')).toHaveText(
    'Đã nạp lại dữ liệu giả lập, neo ở ngày 15/09/2026.',
  );

  // Through the app's link, which keeps `?demo=`: the same page, on the new data.
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expectEnglishSetInUsd(page);
});

test('without the option, or with a code it does not know, web mode opens VND data in Vietnamese', async ({
  page,
}) => {
  for (const open of [() => gotoDemo(page, 'VND', '#/overview'), () => page.goto('/?demo=JPY')]) {
    await open();
    await expectVietnameseSet(page);
  }
});

// `?demo=` is web mode's: the exe opens its file, or on a first start its own data (main.tsx asks
// `isTauri()` first).
test('the exe leaves `?demo=` alone and opens VND data in Vietnamese', async ({ page }) => {
  await asExe(page);
  await page.goto('/?demo=USD#/overview');
  await expectVietnameseSet(page);
});

test('vietnameseTextOn finds the Vietnamese shown, and where, and nothing on a page in English', async ({
  page,
}) => {
  await gotoDemo(page, 'VND', '#/overview');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tổng quan');
  expect(await vietnameseTextOn(page)).toContainEqual({
    text: 'Tổng quan',
    where: expect.stringMatching(/\bh1$/),
  });

  // Marks of other languages and the signs of English text are not Vietnamese; text hidden is not
  // read, nor the labels of a hidden control.
  await page.setContent(`
    <main>
      <h1>Overview</h1>
      <p>€1,250.50 · 9 – 15 Nov 2026… “Sunrise” → £20 × 3</p>
      <button aria-label="Close dialog" title="Close">×</button>
      <input placeholder="Search customers">
      <p hidden>Tổng quan</p>
      <p style="display: none">Đã lưu</p>
      <p style="visibility: hidden">Lịch hẹn</p>
      <div style="display: none"><button aria-label="Đóng">x</button></div>
      <select><option>All RMs</option><option>Lê Thu Hà</option></select>
      <div hidden><div style="display: contents">Chưa dịch</div></div>
    </main>`);
  expect(await vietnameseTextOn(page)).toEqual([]);

  // Text, the three attributes, a word typed decomposed (NFD), one for a screen reader only, text
  // straight in an element with no box (`display: contents`), the choice a closed select shows (not
  // its other choices), and every choice of a select drawn as a list.
  await page.setContent(`
    <main>
      <button aria-label="Đóng hộp" title="Đóng">x</button>
      <input placeholder="Tìm KH">
      <p id="cancel">${'Hủy'.normalize('NFD')}</p>
      <span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">Đã chọn</span>
      <div id="note" style="display: contents">Chưa dịch</div>
      <select id="rm"><option value="">Tất cả RM</option><option>Lê Thu Hà</option></select>
      <select id="kind" size="3"><option>Một lần</option><option>Hằng tháng</option></select>
    </main>`);
  const found = await vietnameseTextOn(page);
  expect(found).toEqual(
    expect.arrayContaining([
      { text: 'Đóng hộp', where: 'main > button @aria-label' },
      { text: 'Đóng', where: 'main > button @title' },
      { text: 'Tìm KH', where: 'main > input @placeholder' },
      { text: 'Hủy', where: 'main > p#cancel' },
      { text: 'Đã chọn', where: 'main > span' },
      { text: 'Chưa dịch', where: 'main > div#note' },
      { text: 'Tất cả RM', where: 'main > select#rm' },
      { text: 'Một lần', where: 'main > select#kind' },
      { text: 'Hằng tháng', where: 'main > select#kind' },
    ]),
  );
  expect(found).toHaveLength(9);
});
