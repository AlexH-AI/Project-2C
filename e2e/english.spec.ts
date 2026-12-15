import { expect, test, type Page } from './fixtures';
import { asExe, gotoDemo, periodName, vietnameseTextOn } from './support';

// The app in English, on data in USD (ADR-0018 §1: data in another currency than VND always shows
// English). The data opens through web mode's `?demo=` (gotoDemo). Each round of translation
// (G-07, G-12 … G-16a) adds the cases of its screens here, and may check them with
// vietnameseTextOn; until then most labels of a screen still read in Vietnamese.

/** The teams of the English sample set, as the Overview lists them. */
const ENGLISH_TEAMS = ['Horizon', 'North Star', 'Sunrise'];

/** The teams of the Vietnamese one. */
const VIETNAMESE_TEAMS = ['Bình Minh', 'Hừng Đông', 'Sao Mai'];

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
  await periodName(page).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  await expect(layer).toBeVisible();
  await expect(layer).toContainText('A choice updates the numbers at once');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();

  await expectEnglishSetInUsd(page);
});

// ADR-0018 §7: Nạp lại keeps the currency of the data and seeds the sample set of it. Settings is
// translated at G-16a, which moves the labels here to English.
test('reloading the simulated data of USD data seeds the English set in USD again', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/settings');
  const section = page.getByRole('region', { name: 'Dữ liệu giả lập' });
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
