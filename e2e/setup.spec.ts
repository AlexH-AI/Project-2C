import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from './fixtures';
import { asExe, gotoDemo, gotoSetup, tabKey, vietnameseTextOn } from './support';

// The setup of a new database (G-08b; mockup ngon-ngu-tien-te.html #wizard, #states): web mode's
// `?setup`, as the exe's first start; with `asExe`, through the exe's storage, whose save can fail.
// The browser's language is vi-VN (playwright.config.ts), so the first step picks Tiếng Việt.

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const steps = (page: Page, name = 'Các bước thiết lập') => page.getByRole('list', { name });
const radio = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** A backup of the simulated data in `currency`, exported from Settings → Data. */
async function backupIn(page: Page, currency: 'USD'): Promise<{ name: string; buffer: Buffer }> {
  await gotoDemo(page, currency, '#/settings');
  const download = page.waitForEvent('download');
  await page
    .getByRole('region', { name: 'Xuất / nhập backup' })
    .getByRole('button', { name: 'Xuất backup' })
    .click();
  const file = await download;
  return { name: file.suggestedFilename(), buffer: await readFile(await file.path()) };
}

/** Presses a button that opens the file chooser, and answers it with `file`. */
async function choose(page: Page, label: string, file: { name: string; buffer: Buffer }) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, label).click();
  await (await chooser).setFiles({ ...file, mimeType: 'application/json' });
}

test('three steps as they come, then Bắt đầu: Tổng quan in Vietnamese on the sample data in VND', async ({
  page,
}) => {
  await gotoSetup(page);
  await expect(heading(page)).toHaveText('Chọn ngôn ngữ');
  await expect(page.getByText(/^Choose your language · đổi được/)).toBeVisible();
  await expect(radio(page, /^Tiếng Việt/)).toBeChecked();
  await expect(steps(page).locator('[aria-current=step]')).toContainText('Ngôn ngữ');
  await button(page, 'Tiếp tục').click();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await expect(radio(page, /^VNĐ Việt Nam Đồng/)).toBeChecked();
  await button(page, 'Tiếp tục').click();
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  await expect(radio(page, /^Dữ liệu mẫu/)).toBeChecked();
  await expect(page.getByText('Chưa có gì được ghi cho tới khi bấm Bắt đầu.')).toBeVisible();
  await button(page, 'Bắt đầu').click();

  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await expect(page).toHaveURL(/#\/overview$/);
  await expect(page.getByRole('main')).toContainText('Bình Minh');
  await expect(page.getByRole('main')).toContainText('tỷ');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  expect(await page.evaluate(() => localStorage.getItem('p2c.language'))).toBe('vi');
});

test('English: seven currencies; EUR says once how to type amounts; blank data opens Overview empty, in English', async ({
  page,
}) => {
  await gotoSetup(page);
  await radio(page, /^English/).click();
  // The first step speaks both languages; the rest that of the card picked, at once.
  await expect(heading(page)).toHaveText('Chọn ngôn ngữ');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await button(page, 'Continue').click();
  await expect(heading(page)).toHaveText('Currency of your data');
  const cards = page.getByRole('radiogroup').getByRole('radio');
  await expect(cards).toHaveCount(7);
  for (const card of await cards.all()) await expect(card).toBeEnabled();
  // English picks none beforehand; Continue waits for one.
  for (const card of await cards.all()) await expect(card).not.toBeChecked();
  await expect(button(page, 'Continue')).toHaveAttribute('aria-disabled', 'true');
  await expect(radio(page, /^AUD Australian Dollar \$1,250\.50 AUD · \$250K$/)).toBeVisible();
  await expect(page.getByText(/^Amounts are written 1,500\.00/)).toHaveCount(0);
  await radio(page, /^EUR/).click();
  await expect(page.getByText(/^Amounts are written 1,500\.00, not 1\.500,00/)).toBeVisible();
  // VNĐ is the name of the currency in both languages (ADR-0018 §2): nothing else in Vietnamese.
  const shown = (await vietnameseTextOn(page)).map(({ text }) => text).sort();
  expect(shown).toEqual(['3,000,000 VNĐ · 1.9 Bil', 'VNĐ']);
  await button(page, 'Continue').click();
  await expect(heading(page)).toHaveText('Which data do you want to start with?');
  await expect(radio(page, /^From a backup file .*must use EUR\.$/)).toBeVisible();
  await radio(page, /^Start empty/).click();
  expect(await vietnameseTextOn(page)).toEqual([]);
  await button(page, 'Get started').click();

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'No data yet' })).toBeVisible();
  await expect(main).toContainText('This database is empty.');
  await main.getByRole('button', { name: 'Create the first team' }).click();
  // The money field reads the currency of the data: EUR.
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Monthly target \(KPI\)/ }).fill('1,500.25');
  await expect(dialog).toContainText('€1,500.25');
});

test('Tiếng Việt: the six currencies with cents stay in place, faded, saying why; neither mouse nor keys pick one', async ({
  page,
}) => {
  await gotoSetup(page);
  await button(page, 'Tiếp tục').click();
  const group = page.getByRole('radiogroup', { name: 'Tiền tệ của dữ liệu' });
  await expect(group).toHaveAccessibleDescription(
    'Sáu tiền tệ còn lại chỉ đi với giao diện English. Muốn chọn: quay lại bước 1 và chọn English.',
  );
  for (const code of ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD']) {
    await expect(radio(page, new RegExp(`^${code} `))).toBeDisabled();
  }
  await page.getByText('US Dollar').click({ force: true });
  await expect(radio(page, /^VNĐ/)).toBeChecked();
  await radio(page, /^VNĐ/).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(radio(page, /^VNĐ/)).toBeChecked();
  await expect(radio(page, /^USD/)).not.toBeChecked();
});

test('a backup in another currency names both; Quay lại bước Tiền tệ keeps the choices; read again for USD it opens', async ({
  page,
}) => {
  const usd = await backupIn(page, 'USD');
  await gotoSetup(page);
  await button(page, 'Tiếp tục').click();
  await button(page, 'Tiếp tục').click();
  await radio(page, /^File backup/).click();
  await expect(button(page, 'Bắt đầu')).toHaveAttribute('aria-disabled', 'true');
  await choose(page, 'Chọn file…', usd);
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('File dùng tiền tệ USD, khác tiền tệ đang chọn (VNĐ)');
  await expect(alert).toContainText('quay lại bước Tiền tệ để chọn USD (cần giao diện English).');
  await expect(button(page, 'Bắt đầu')).toHaveAttribute('aria-disabled', 'true');
  // "Chọn file khác" opens the chooser again.
  await choose(page, 'Chọn file khác', usd);
  await expect(alert).toContainText('File dùng tiền tệ USD');

  await button(page, 'Quay lại bước Tiền tệ').click();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await expect(heading(page)).toBeFocused();
  await expect(radio(page, /^VNĐ/)).toBeChecked();
  await button(page, 'Quay lại').click();
  await radio(page, /^English/).click();
  await button(page, 'Continue').click();
  await radio(page, /^USD/).click();
  await button(page, 'Continue').click();
  // The file kept, read again for USD: what it holds, then Get started.
  await expect(radio(page, /^From a backup file/)).toBeChecked();
  await expect(page.getByRole('definition').filter({ hasText: usd.name })).toBeVisible();
  await expect(page.getByText(/^3 teams · \d+ staff · [\d,]+ customers$/)).toBeVisible();
  await button(page, 'Get started').click();
  await expect(page.getByRole('main')).toContainText('Horizon');
  await expect(page.getByRole('main')).toContainText('$');
});

test('going back keeps each step’s choice, the step shown is marked, and the whole setup goes by keys', async ({
  page,
}) => {
  await gotoSetup(page);
  const tab = tabKey(page);
  await page.keyboard.press(tab);
  await expect(radio(page, /^Tiếng Việt/)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(radio(page, /^English/)).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Currency of your data');
  await expect(heading(page)).toBeFocused();
  await expect(steps(page, 'Setup steps').locator('[aria-current=step]')).toContainText('Currency');
  await page.keyboard.press(tab);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(radio(page, /^USD/)).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Which data do you want to start with?');
  await expect(steps(page, 'Setup steps').locator('[aria-current=step]')).toContainText('Data');
  await page.keyboard.press(tab);
  await page.keyboard.press('ArrowLeft');
  await expect(radio(page, /^Start empty/)).toBeChecked();

  // Back, twice, then on again: every choice is still there.
  await button(page, 'Back').focus();
  await page.keyboard.press('Enter');
  await expect(radio(page, /^USD/)).toBeChecked();
  await button(page, 'Back').focus();
  await page.keyboard.press('Enter');
  await expect(radio(page, /^English/)).toBeChecked();
  await expect(steps(page, 'Setup steps').locator('[aria-current=step]')).toContainText('Language');
  await button(page, 'Continue').focus();
  await page.keyboard.press('Enter');
  await expect(radio(page, /^USD/)).toBeChecked();
  await button(page, 'Continue').focus();
  await page.keyboard.press('Enter');
  await expect(radio(page, /^Start empty/)).toBeChecked();
  await button(page, 'Get started').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main').getByRole('heading', { name: 'No data yet' })).toBeVisible();
});

test('the exe: nothing written before Bắt đầu; a save that fails stays on the data step, and pressing again opens', async ({
  page,
}) => {
  await asExe(page);
  await gotoSetup(page);
  await button(page, 'Tiếp tục').click();
  // Leaving halfway writes nothing: the next start is the setup again.
  await page.reload();
  await expect(heading(page)).toHaveText('Chọn ngôn ngữ');
  await button(page, 'Tiếp tục').click();
  await button(page, 'Tiếp tục').click();
  await page.evaluate(() => (window.exe.failSaves = 'DISK_FULL'));
  await button(page, 'Bắt đầu').click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Chưa tạo được bộ dữ liệu');
  await expect(alert).toContainText('Chưa có gì thay đổi; bấm Bắt đầu để thử lại.');
  // What the storage rejected with, to copy.
  await expect(alert).toContainText('Chi tiết kỹ thuật: DISK_FULL');
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);

  await page.evaluate(() => (window.exe.failSaves = false));
  await button(page, 'Bắt đầu').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Bình Minh');
  // One save, the whole file; no backup, as there was no file to copy.
  expect(await page.evaluate(() => window.exe.events)).toEqual(['save']);
});
