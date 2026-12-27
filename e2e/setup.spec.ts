import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  discoveryOutput,
  gotoDemo,
  gotoScreen,
  gotoSetup,
  paletteKey,
  panelOf,
  pickScope,
  pressButton,
  readFit,
  recordMoves,
  scopePill,
  scrolls,
  tabKey,
  useOpenCode,
  vietnameseTextOn,
} from './support';

// The setup of a new database (G-08b; mockup ngon-ngu-tien-te.html #wizard, #states): web mode's
// `?setup`, as the exe's first start; with `asExe`, through the exe's storage, whose save can fail.
// The browser's language is vi-VN (playwright.config.ts), so the first step picks Tiếng Việt.

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const steps = (page: Page, name = 'Các bước thiết lập') => page.getByRole('list', { name });
const radio = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/**
 * Presses `name` of the foot as a person going on at once does, the pointer come onto it: a click
 * on it again soon after the step changed, the pointer still there, is the second press of a double
 * click, which goes nowhere (T-630).
 */
async function goOn(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await button(page, name).click();
}

/** A backup of the simulated data in `currency`, exported from Settings → Data. */
async function backupIn(page: Page, currency: 'USD'): Promise<{ name: string; buffer: Buffer }> {
  await gotoDemo(page, currency, '#/settings');
  const download = page.waitForEvent('download');
  await page
    .getByRole('region', { name: 'Export / import backup' })
    .getByRole('button', { name: 'Export backup' })
    .click();
  const file = await download;
  return { name: file.suggestedFilename(), buffer: await readFile(await file.path()) };
}

/**
 * The same backup with its team Horizon named `name`, in the row of `teams` alone (text elsewhere,
 * a KYC note say, goes with a hash): another file of the same data.
 */
function renamed(file: { name: string; buffer: Buffer }, name: string) {
  const backup = JSON.parse(file.buffer.toString('utf8')) as {
    tables: { teams: { name: string }[] };
  };
  for (const team of backup.tables.teams) if (team.name === 'Horizon') team.name = name;
  return { name: `${name}.p2cbackup`, buffer: Buffer.from(JSON.stringify(backup)) };
}

/** Holds every file read of the page (`Blob.text`) until `window.openRead()`. */
const holdReads = (page: Page) =>
  page.evaluate(() => {
    const text = Blob.prototype.text;
    let open = () => {};
    const gate = new Promise<void>((resolve) => (open = resolve));
    Object.assign(window, { openRead: open });
    Blob.prototype.text = async function (this: Blob) {
      await gate;
      return text.call(this);
    };
  });

/** English, USD, and a backup source: the data step with the file box. */
async function toUsdBackup(page: Page) {
  await radio(page, /^English/).click();
  await button(page, 'Continue').click();
  await radio(page, /^USD/).click();
  await button(page, 'Continue').click();
  await radio(page, /^From a backup file/).click();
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
  await goOn(page, 'Tiếp tục');
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  await expect(radio(page, /^Dữ liệu mẫu/)).toBeChecked();
  await expect(page.getByText('Chưa có gì được ghi cho tới khi bấm Bắt đầu.')).toBeVisible();
  await goOn(page, 'Bắt đầu');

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

test('blank data stops being blank at its first record: a BD with no team, then that BD in Thùng rác', async ({
  page,
}) => {
  await gotoSetup(page);
  await button(page, 'Tiếp tục').click();
  await goOn(page, 'Tiếp tục');
  await radio(page, /^Trắng/).click();
  await button(page, 'Bắt đầu').click();
  const main = page.getByRole('main');
  const empty = main.getByRole('heading', { name: 'Chưa có dữ liệu' });
  await expect(empty).toBeVisible();

  // IS / BD / BDM belong to no team: one of them is data, though there is no team yet.
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Team & nhân sự' }).click();
  await page.getByRole('button', { name: '+ Nhân sự' }).click();
  const person = page.getByRole('dialog', { name: 'Nhân sự mới' });
  await person.getByRole('textbox', { name: 'Họ tên' }).fill('Lê Thu Hà');
  await person.getByRole('radio', { name: 'BD', exact: true }).check();
  await person.getByRole('button', { name: 'Thêm' }).click();
  await expect(person).toBeHidden();
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(main.getByRole('region', { name: 'Doanh số' })).toBeVisible();
  await expect(empty).toHaveCount(0);

  // Deleted, the BD waits in Thùng rác, and is data still.
  await nav.getByRole('link', { name: 'Team & nhân sự' }).click();
  await page
    .getByRole('region', { name: 'Người hỗ trợ' })
    .getByRole('button', { name: 'Sửa Lê Thu Hà' })
    .click();
  await page
    .getByRole('dialog', { name: 'Sửa nhân sự' })
    .getByRole('button', { name: 'Xóa nhân sự' })
    .click();
  const remove = page.getByRole('dialog', { name: 'Xóa Lê Thu Hà?' });
  await remove.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(remove).toBeHidden();
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(main.getByRole('region', { name: 'Doanh số' })).toBeVisible();
  await expect(empty).toHaveCount(0);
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
  await goOn(page, 'Tiếp tục');
  await radio(page, /^File backup/).click();
  await expect(button(page, 'Bắt đầu')).toHaveAttribute('aria-disabled', 'true');
  // Chosen by keys: the box draws its button anew in the note, the focus on it (review of PR 1885).
  const chooser = page.waitForEvent('filechooser');
  await pressButton(button(page, 'Chọn file…'));
  await (await chooser).setFiles({ ...usd, mimeType: 'application/json' });
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('File dùng tiền tệ USD, khác tiền tệ đang chọn (VNĐ)');
  await expect(alert).toContainText('quay lại bước Tiền tệ để chọn USD (cần giao diện English).');
  await expect(button(page, 'Chọn file khác')).toBeFocused();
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
  await goOn(page, 'Get started');
  await expect(page.getByRole('main')).toContainText('Horizon');
  await expect(page.getByRole('main')).toContainText('$');
});

test('a file over 100 MB is refused unread at the data step, with the way for large data; the English fits the smallest window (ADR-0020)', async ({
  page,
}) => {
  // Over the limit by its size alone, as backup.spec.ts makes one.
  await page.addInitScript(() => {
    const size = Object.getOwnPropertyDescriptor(Blob.prototype, 'size')!.get!;
    Object.defineProperty(Blob.prototype, 'size', {
      configurable: true,
      get(this: Blob) {
        return this instanceof File && this.name === 'big.p2cbackup'
          ? 100 * 1024 * 1024 + 1
          : (size.call(this) as number);
      },
    });
    const text = Blob.prototype.text;
    Blob.prototype.text = function (this: Blob) {
      document.body.dataset.textCalls = String(Number(document.body.dataset.textCalls ?? 0) + 1);
      return text.call(this);
    };
  });
  const big = { name: 'big.p2cbackup', buffer: Buffer.from('{}') };
  await page.setViewportSize({ width: 1100, height: 700 });
  await gotoSetup(page);
  await button(page, 'Tiếp tục').click();
  await goOn(page, 'Tiếp tục');
  await radio(page, /^File backup/).click();
  await choose(page, 'Chọn file…', big);
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('File lớn hơn 100 MB, app không đọc');
  await expect(alert).toContainText(
    /có thể là backup của dữ liệu lớn.* thư mục backups .* project2c\.db .* Chưa có gì thay đổi\./,
  );
  await expect(button(page, 'Bắt đầu')).toHaveAttribute('aria-disabled', 'true');

  await gotoSetup(page);
  await toUsdBackup(page);
  await choose(page, 'Choose file…', big);
  await expect(alert).toContainText('The file is larger than 100 MB; the app does not read it');
  await expect(alert).toContainText(
    /may be a backup of a large set of data.* backups folder .* project2c\.db .* Nothing has changed\./,
  );
  const found: Record<string, string[]> = {};
  const sideways = async (box: Locator) => ((await scrolls(box)) ? ['scrolls sideways'] : []);
  await readFit(page, found, 'a file refused', alert, sideways);
  expect(found).toEqual({ 'win a file refused': [], 'mac a file refused': [] });
  await expect(button(page, 'Choose another file')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.body.dataset.textCalls)).toBeUndefined();
});

test('a backup with one byte that is not UTF-8 is refused at the data step as damaged (DR6-217)', async ({
  page,
}) => {
  const usd = await backupIn(page, 'USD');
  const name = usd.buffer.indexOf('"name":"Horizon"');
  expect(name).toBeGreaterThan(0);
  usd.buffer[name + '"name":"'.length] = 0xff;
  await gotoSetup(page);
  await toUsdBackup(page);

  await choose(page, 'Choose file…', usd);

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('The file is damaged or is not a backup of this app');
  await expect(alert).toContainText('Nothing has changed.');
  await expect(button(page, 'Get started')).toHaveAttribute('aria-disabled', 'true');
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
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);
  await page.reload();
  await expect(heading(page)).toHaveText('Chọn ngôn ngữ');
  await button(page, 'Tiếp tục').click();
  await goOn(page, 'Tiếp tục');
  await page.evaluate(() => (window.exe.failSaves = 'DISK_FULL'));
  await goOn(page, 'Bắt đầu');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Chưa tạo được bộ dữ liệu');
  await expect(alert).toContainText('Chưa có gì thay đổi; bấm Bắt đầu để thử lại.');
  // What the storage rejected with, to copy.
  await expect(alert).toContainText('Chi tiết kỹ thuật: DISK_FULL');
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);

  await page.evaluate(() => (window.exe.failSaves = false));
  await goOn(page, 'Bắt đầu');
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Bình Minh');
  // One save, the whole file; no backup, as there was no file to copy.
  expect(await page.evaluate(() => window.exe.events)).toEqual(['save']);
});

test('Bắt đầu waits for the file being read, then sets up that file; while it runs, no file is chosen (review of PR 1885)', async ({
  page,
  context,
}) => {
  const usd = await backupIn(await context.newPage(), 'USD');
  await asExe(page);
  await gotoSetup(page);
  await toUsdBackup(page);
  await choose(page, 'Choose file…', usd);
  await expect(page.getByRole('definition').filter({ hasText: usd.name })).toBeVisible();

  // Another file, still being read: the screen shows the first, and Get started waits.
  await holdReads(page);
  await choose(page, 'Choose another file', renamed(usd, 'Zenith'));
  await expect(button(page, 'Reading the file…')).toHaveAttribute('aria-disabled', 'true');
  await expect(button(page, 'Get started')).toHaveAttribute('aria-disabled', 'true');
  await expect(button(page, 'Back')).toBeDisabled();
  // The other sources wait too; the one chosen keeps the focus it may hold (review of PR 1885).
  await expect(radio(page, /^Start empty/)).toBeDisabled();
  await expect(radio(page, /^From a backup file/)).toBeEnabled();
  await page.evaluate(() => (window as unknown as { openRead: () => void }).openRead());
  await expect(page.getByRole('definition').filter({ hasText: 'Zenith.p2cbackup' })).toBeVisible();

  // Get started, its save held: the file box waits, and opens no chooser.
  await page.evaluate(() => window.exe.holdSaves());
  await button(page, 'Get started').click();
  await expect(button(page, 'Creating your data…')).toBeVisible();
  const another = button(page, 'Choose another file');
  await expect(another).toHaveAttribute('aria-disabled', 'true');
  const chooser = page.waitForEvent('filechooser', { timeout: 1000 }).catch(() => null);
  await another.click({ force: true });
  expect(await chooser).toBeNull();
  await page.evaluate(() => window.exe.releaseSaves());
  await expect(page.getByRole('main')).toContainText('Zenith');
  await expect(page.getByRole('main')).not.toContainText('Horizon');
});

test('each new step rises, going on and going back; the first is there at once (chuyen-dong.html #where)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoSetup(page);
  await expect(page.locator('[data-rise]')).toHaveCount(0);
  const rise = (step: number) => [
    {
      name: 'rise',
      from: { transform: 'translateY(8px)', opacity: '0' },
      start: step * 28,
      end: step * 28 + 400,
    },
  ];
  // Step 2 in Vietnamese: its heading, its cards, the line under them.
  const on = await recordMoves(page, 'main [data-rise]');
  await button(page, 'Tiếp tục').click();
  expect(await on()).toEqual([rise(0), rise(1), rise(2)]);
  await expect(page.locator('[data-rise]')).toHaveCount(0);
  const back = await recordMoves(page, 'main [data-rise]');
  await button(page, 'Quay lại').click();
  expect(await back()).toEqual([rise(0), rise(1)]);
});

test('a double click on Tiếp tục goes one step, never past the data step to Bắt đầu (review of PR 1885)', async ({
  page,
}) => {
  await asExe(page);
  await gotoSetup(page);
  await button(page, 'Tiếp tục').dblclick();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  // Each double click from a pointer that came onto the button, as a person goes on (T-630).
  await page.mouse.move(0, 0);
  await button(page, 'Tiếp tục').dblclick();
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  await expect(page.getByText('Chưa có gì được ghi cho tới khi bấm Bắt đầu.')).toBeVisible();
  // Past a step's moves: a second click that came late has had its time to do anything.
  await page.waitForTimeout(500);
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);
  // Going back, too, one step a double click.
  await button(page, 'Quay lại').dblclick();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
});

// T-630 (review of PR 1885): two presses a few pixels apart, past the double-click box of the
// system, are two clicks of `detail` 1, the second one pressed on the step after. Such a click within
// the double-click time of the change of step, the pointer on the button since, is dropped; one from
// a pointer that came onto the button, as from the card just picked, goes on at once.
test('a double press on Tiếp tục, the pointer moved a few pixels between the presses, goes one step; a press from the card just picked goes on at once (T-630)', async ({
  page,
}) => {
  await asExe(page);
  await gotoSetup(page);
  await radio(page, /^Tiếng Việt/).click();
  await button(page, 'Tiếp tục').click();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await radio(page, /^VNĐ/).click();
  const box = (await button(page, 'Tiếp tục').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.mouse.click(x + 10, y);
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  // Past the double-click time: a second press that came late has had its time to do anything.
  await page.waitForTimeout(500);
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);

  // Back to the currency, then on at once from the cards just picked, each press meant.
  await button(page, 'Quay lại').click();
  await radio(page, /^VNĐ/).click();
  await button(page, 'Tiếp tục').click();
  await radio(page, /^Dữ liệu mẫu/).click();
  await button(page, 'Bắt đầu').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  expect(await page.evaluate(() => window.exe.events)).toEqual(['save']);
});

/** Sends a real touch tap through CDP (`touchStart` + `touchEnd`), Chromium only. */
async function touchTap(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return async (x: number, y: number) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
}

// T-648 (DS-101, review of PR 1955): a touch screen has no hover, so each tap fires `pointerenter`
// and `pointerleave` right around it. Those do not count as pointer movement onto the button: two
// taps 40 px and 80 ms apart on Tiếp tục at step 2 do not press Bắt đầu, while a single tap after
// the 500 ms double-press window still runs it.
test('a double tap on Tiếp tục by touch (40 px, 80 ms) goes one step; a tap after 500 ms still runs Bắt đầu (T-648)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'CDP Input.dispatchTouchEvent is Chromium only');
  await asExe(page);
  await gotoSetup(page);
  await button(page, 'Tiếp tục').click();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await page.waitForTimeout(550);

  const tap = await touchTap(page);
  const box = (await button(page, 'Tiếp tục').boundingBox())!;
  const y = box.y + box.height / 2;
  const x = box.x + box.width - 55;
  await tap(x, y);
  await page.waitForTimeout(80);
  await tap(x + 40, y);

  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  await page.waitForTimeout(550);
  await expect(heading(page)).toHaveText('Bắt đầu với dữ liệu nào?');
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);

  const start = (await button(page, 'Bắt đầu').boundingBox())!;
  await tap(start.x + start.width / 2, start.y + start.height / 2);
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  expect(await page.evaluate(() => window.exe.events)).toEqual(['save']);
});

// T-648 (DS-101, review of PR 2003): in English, Get started is wider than Continue and expands
// leftward over a stationary mouse pointer parked beside Continue, firing mouse `pointerenter`.
// A touch click still relies on DOUBLE_PRESS_MS alone and drops the second tap.
test('English: a double tap on Continue by touch with the mouse parked at its left edge still drops Get started (T-648)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'CDP Input.dispatchTouchEvent is Chromium only');
  await asExe(page);
  await gotoSetup(page);
  await radio(page, /^English/).click();
  await button(page, 'Continue').click();
  await radio(page, /^EUR/).click();
  await page.waitForTimeout(550);

  const box = (await button(page, 'Continue').boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x - 6, y);
  const tap = await touchTap(page);
  const x = box.x + box.width - 55;
  await tap(x, y);
  await page.waitForTimeout(80);
  await tap(x + 40, y);

  await expect(heading(page)).toHaveText('Which data do you want to start with?');
  await page.waitForTimeout(550);
  await expect(heading(page)).toHaveText('Which data do you want to start with?');
  expect(await page.evaluate(() => window.exe.events)).toEqual([]);

  const start = (await button(page, 'Get started').boundingBox())!;
  await tap(start.x + start.width / 2, start.y + start.height / 2);
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  expect(await page.evaluate(() => window.exe.events)).toEqual(['save']);
});

// Thiết lập lại từ đầu (G-09a; mockup ngon-ngu-tien-te.html #settings, #wizard "Khi tới từ Thiết
// lập lại"): Settings → Data, then the same three steps under a notice, with the way back.

const replaceSection = (page: Page) => page.getByRole('region', { name: 'Thay toàn bộ dữ liệu' });
const startOverDialog = (page: Page) => page.getByRole('dialog', { name: 'Thiết lập lại từ đầu?' });
const restartNotice = (page: Page) => page.getByText('Đang thiết lập lại từ đầu', { exact: true });

/** Thiết lập lại… of Settings → Data, the word typed and `confirm` pressed: the setup's first step. */
async function startOver(page: Page, confirm: string) {
  await replaceSection(page).getByRole('button', { name: 'Thiết lập lại…' }).click();
  await startOverDialog(page).getByRole('textbox').fill('THIẾT LẬP LẠI');
  await startOverDialog(page).getByRole('button', { name: confirm }).click();
  await expect(heading(page)).toHaveText('Chọn ngôn ngữ');
}

test('Settings → Data shows the currency of the data, view only; Thiết lập lại… waits for its word', async ({
  page,
}) => {
  await gotoScreen(page, '/#/settings');
  const currency = page.getByRole('region', { name: 'Tiền tệ của dữ liệu' });
  await expect(currency).toContainText('VNĐ');
  await expect(currency).toContainText('Việt Nam Đồng');
  await expect(currency).toContainText('Cách viết: 3,000,000 VNĐ · 1.9 tỷ');
  for (const role of ['textbox', 'combobox', 'radio', 'button'] as const) {
    await expect(currency.getByRole(role)).toHaveCount(0);
  }

  await replaceSection(page).getByRole('button', { name: 'Thiết lập lại…' }).click();
  const dialog = startOverDialog(page);
  await expect(dialog).toContainText(/Dữ liệu đang dùng: [\d,]+ KH · VNĐ/);
  await expect(dialog).toContainText('còn nguyên cho tới khi thiết lập xong');
  await expect(dialog).toContainText('không mang theo cài đặt AI');
  await expect(dialog).toContainText('Key AI nằm trong kho key của máy');
  const confirm = dialog.getByRole('button', { name: 'Thiết lập lại', exact: true });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('THIET LAP LAI');
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('THIẾT LẬP LẠI');
  await expect(confirm).toBeEnabled();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toBeHidden();
});

test('the exe: Thiết lập lại backs the file up and writes nothing more; Quay về gives the app back as it was', async ({
  page,
}) => {
  await asExe(page);
  await createKycCustomer(page, 'Lan Thiết Lập');
  const go = (name: string) =>
    page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
  await go('Tổng quan');
  await pickScope(page, { team: 'Bình Minh' });
  await go('Cài đặt');
  const card = page.getByRole('region', { name: 'File dữ liệu' });
  const content = card.getByRole('definition').last();
  const held = await content.textContent();
  // No backup yet: a new database at the stand-in's start.
  await expect(card).not.toContainText('· mới nhất');
  await expect.poll(() => page.evaluate(() => window.exe.events.at(-1))).toBe('save');
  await page.evaluate(() => (window.exe.events = []));

  await startOver(page, 'Sao lưu rồi thiết lập lại');
  await expect(restartNotice(page)).toBeVisible();
  await expect(
    page.getByText(/bản sao lưu project2c-20260915-0930\.db trong thư mục backups/),
  ).toBeVisible();
  // The step picks the language in use; the notice stays from step to step.
  await expect(radio(page, /^Tiếng Việt/)).toBeChecked();
  await button(page, 'Tiếp tục').click();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await expect(restartNotice(page)).toBeVisible();
  expect(await page.evaluate(() => window.exe.events)).toEqual(['backup']);
  // The app under the setup takes no key: its command bar stays shut.
  await page.keyboard.press(paletteKey(page));
  await expect(page.getByRole('dialog', { name: 'Ô lệnh' })).toHaveCount(0);
  await expect(heading(page)).toBeFocused();
  // Escape again and again leaves the setup open, the focus where it was: Chromium closes a dialog
  // anyway once the user has no activation left (DR-58), and nothing shows under this one.
  for (let n = 0; n < 4; n++) await page.keyboard.press('Escape');
  await expect(restartNotice(page)).toBeVisible();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await expect(heading(page)).toBeFocused();

  await button(page, 'Quay về dữ liệu đang dùng').click();
  const title = page.getByRole('heading', { level: 1, name: 'Cài đặt' });
  await expect(title).toBeFocused();
  await expect(content).toHaveText(held!);
  // The card names the backup Thiết lập lại made as the newest (review of PR 1889).
  await expect(card).toContainText('· mới nhất project2c-20260915-0930.db');
  // The app as it was: its Góc nhìn kept.
  await go('Tổng quan');
  await expect(scopePill(page)).toHaveAccessibleName(/Bình Minh/);
  await gotoScreen(page, '/#/customers');
  await expect(page.getByRole('link', { name: /Lan Thiết Lập/ })).toBeVisible();
  expect(await page.evaluate(() => window.exe.events)).toEqual(['backup']);
});

test('the exe: an analysis that answers while Thiết lập lại waits is saved once Quay về gives the data back (review of PR 1889)', async ({
  page,
}) => {
  await asExe(page);
  const name = 'Tú Chờ Thiết Lập';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await useOpenCode(page);
  const panel = panelOf(page);
  await page.evaluate((answer) => {
    window.exe.aiContent = answer;
    window.exe.holdAi();
  }, discoveryOutput());
  await panel.getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(panel.getByRole('status')).toContainText('Đang phân tích…');

  await page.getByRole('link', { name: 'Cài đặt' }).click();
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'Dữ liệu' })
    .click();
  await startOver(page, 'Sao lưu rồi thiết lập lại');
  await page.evaluate(() => window.exe.releaseAi());
  await button(page, 'Tiếp tục').click();
  await expect(heading(page)).toHaveText('Tiền tệ của dữ liệu');
  await button(page, 'Quay về dữ liệu đang dùng').click();

  await page.goBack();
  await expect(panel).toContainText('CURRENT');
  await expect(
    panel.getByRole('region', { name: 'Behavioral Hypotheses' }).getByRole('listitem'),
  ).toContainText(['Khách hàng sẵn lòng chia sẻ về gia đình']);
});

test('the exe: Thiết lập lại on a machine that cannot store the language draws the app in the page, in the language chosen (review of PR 1889)', async ({
  page,
}) => {
  await asExe(page);
  await gotoScreen(page, '/#/settings');
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'p2c.language') throw new DOMException('Storage is full', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
    // Gone if the page loads again.
    Object.assign(window, { samePage: true });
  });

  await startOver(page, 'Sao lưu rồi thiết lập lại');
  await radio(page, /^English/).click();
  await button(page, 'Continue').click();
  await radio(page, /^VNĐ/).click();
  await button(page, 'Continue').click();
  await radio(page, /^Start empty/).click();
  await button(page, 'Get started').click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate(() => 'samePage' in window)).toBe(true);
  expect(await page.evaluate(() => window.exe.events.slice(-2))).toEqual(['backup', 'save']);
  await gotoScreen(page, '/#/settings');
  await expect(page.getByRole('region', { name: 'Currency of this data' })).toContainText(
    'Vietnamese Dong',
  );
});

// T-630: Báo cáo keeps the line of its last export as "Lưu ý" keeps its job, for the app it ran in:
// the app drawn in the page on the data of Thiết lập lại starts without the failure of the one before.
test('the exe: a failed export of Báo cáo is not told on the data Thiết lập lại draws in the page', async ({
  page,
}) => {
  await asExe(page);
  await gotoScreen(page, '/#/reports');
  await page.evaluate(() => (window.exe.failExports = true));
  const exportButton = page.getByRole('button', { name: 'Xuất Excel', exact: true });
  await exportButton.click();
  const failure = page.getByText('Không xuất được báo cáo', { exact: true });
  await expect(failure).toBeVisible();
  // A machine that cannot store the language: the exe draws the new app in the page.
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'p2c.language') throw new DOMException('Storage is full', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
  });

  await page.getByRole('link', { name: 'Cài đặt', exact: true }).click();
  await startOver(page, 'Sao lưu rồi thiết lập lại');
  await button(page, 'Tiếp tục').click();
  await radio(page, /^VNĐ/).click();
  await button(page, 'Tiếp tục').click();
  await radio(page, /^Dữ liệu mẫu/).click();
  await button(page, 'Bắt đầu').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await page.getByRole('link', { name: 'Báo cáo', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo' })).toBeVisible();
  await expect(exportButton).toBeVisible();
  await expect(failure).toHaveCount(0);
});

test('the exe: Thiết lập lại to English, USD and the sample data opens that file in English, Settings → AI at their defaults', async ({
  page,
}) => {
  await asExe(page, { keepFile: true });
  await gotoScreen(page, '/#/settings');
  const nav = page.getByRole('navigation', { name: 'Mục cài đặt' });
  await nav.getByRole('button', { name: 'AI' }).click();
  await page
    .getByRole('radiogroup', { name: 'Provider' })
    .getByRole('radio', { name: 'OpenCode' })
    .check();
  await nav.getByRole('button', { name: 'Dữ liệu' }).click();

  await startOver(page, 'Sao lưu rồi thiết lập lại');
  await radio(page, /^English/).click();
  await button(page, 'Continue').click();
  await radio(page, /^USD/).click();
  await button(page, 'Continue').click();
  await expect(radio(page, /^Sample data/)).toBeChecked();
  await goOn(page, 'Get started');

  // The exe opens its new file again, in English, the period picker too.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  await expect(page).toHaveURL(/#\/overview$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page
    .getByRole('banner')
    .getByRole('group', { name: 'Period' })
    .getByRole('button')
    .nth(1)
    .click();
  await expect(page.getByRole('dialog', { name: 'Choose a period' })).toContainText(
    'A choice updates the numbers at once',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('main')).toContainText('Horizon');
  await expect(page.getByRole('main')).not.toContainText('Bình Minh');

  await gotoScreen(page, '/#/settings');
  await expect(page.getByRole('region', { name: 'Currency of this data' })).toContainText('USD');
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'AI' })
    .click();
  await expect(
    page.getByRole('radiogroup', { name: 'Provider' }).getByRole('radio', { name: 'Mock' }),
  ).toBeChecked();
});

test('web mode: Thiết lập lại to blank EUR data draws the app on it in the page', async ({
  page,
}) => {
  await gotoScreen(page, '/#/settings');
  await startOver(page, 'Thiết lập lại');
  await expect(
    page.getByText('Dữ liệu đang dùng còn nguyên cho tới khi bấm Bắt đầu.'),
  ).toBeVisible();
  await radio(page, /^English/).click();
  await button(page, 'Continue').click();
  await radio(page, /^EUR/).click();
  await button(page, 'Continue').click();
  await radio(page, /^Start empty/).click();
  await button(page, 'Get started').click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  await gotoScreen(page, '/#/settings');
  await expect(page.getByRole('region', { name: 'Currency of this data' })).toContainText('EUR');
});

// T-630 (DR6-45): Dữ liệu keeps its notice through another section of Settings, not on the data that
// Thiết lập lại opens in the page in web mode, whose modules stay as they were.
test('web mode: the notice of Data stays through another section, not on the data of Thiết lập lại', async ({
  page,
}) => {
  await gotoScreen(page, '/#/settings');
  const download = page.waitForEvent('download');
  await page
    .getByRole('region', { name: 'Xuất / nhập backup' })
    .getByRole('button', { name: 'Xuất backup' })
    .click();
  await download;
  const exported = page.getByRole('status').filter({ hasText: /^Đã xuất backup: / });
  await expect(exported).toBeVisible();
  const sections = page.getByRole('navigation', { name: 'Mục cài đặt' });
  await sections.getByRole('button', { name: 'AI' }).click();
  await expect(exported).toBeHidden();
  await sections.getByRole('button', { name: 'Dữ liệu' }).click();
  await expect(exported).toBeVisible();

  await startOver(page, 'Thiết lập lại');
  await button(page, 'Tiếp tục').click();
  await radio(page, /^VNĐ/).click();
  await button(page, 'Tiếp tục').click();
  await radio(page, /^Trắng/).click();
  await button(page, 'Bắt đầu').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await page.getByRole('link', { name: 'Cài đặt', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Xuất / nhập backup' })).toBeVisible();
  await expect(page.getByText(/^Đã xuất backup: /)).toHaveCount(0);
});
