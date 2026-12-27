import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from './fixtures';
import {
  addKycNote,
  createKycCustomer,
  gotoScreen,
  holdSlowReads,
  markOs,
  paletteKey,
  pastTheWindow,
  releaseRead,
  scrolls,
} from './support';

const section = (page: Page) => page.getByRole('region', { name: 'Xuất / nhập backup' });
const nav = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name }).click();
const teamList = (page: Page) => page.getByRole('region', { name: 'Team', exact: true });

async function exportFile(page: Page): Promise<{ name: string; text: string }> {
  const download = page.waitForEvent('download');
  await section(page).getByRole('button', { name: 'Xuất backup' }).click();
  const file = await download;
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
}

async function chooseFile(page: Page, name: string, content: string | Buffer) {
  const buffer = typeof content === 'string' ? Buffer.from(content) : content;
  await section(page)
    .getByLabel('Nhập backup')
    .setInputFiles({ name, mimeType: 'application/json', buffer });
}

test('exports, then imports the file back after confirming: later changes are gone', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  expect(exported.name).toMatch(/^project2c-\d{8}-\d{4}\.p2cbackup$/);
  expect(JSON.parse(exported.text)).toMatchObject({ format: 'project2c-backup' });
  await expect(section(page).getByRole('status')).toContainText(
    `Đã xuất backup: ${exported.name} · `,
  );

  // A change made after the export, which the import must undo.
  await nav(page, 'Team & nhân sự');
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill('Bình Minh 2');
  await create.getByRole('button', { name: 'Tạo team' }).click();
  await expect(teamList(page).getByRole('button')).toHaveCount(4);

  await nav(page, 'Cài đặt');
  await chooseFile(page, exported.name, exported.text);
  const dialog = page.getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' });
  await expect(dialog).toContainText(exported.name);
  await expect(dialog).toContainText(/schema v\d+ \(bằng app\)/);
  await expect(dialog).toContainText(/Trong file\s*3 team · 36 nhân sự · 1,\d{3} KH/);
  await expect(dialog).toContainText(/Hiện tại\s*4 team/);
  await expect(dialog).toContainText('Bản web không lưu file');
  await dialog.getByRole('button', { name: 'Thay dữ liệu', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(section(page).getByRole('status')).toContainText('Đã nhập backup xuất lúc');
  await nav(page, 'Team & nhân sự');
  await expect(teamList(page).getByRole('button')).toHaveCount(3);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

// DR6-45: Dữ liệu has one notice; the data replaced again leaves only the notice of the last time.
test('a reload then an import leave only the notice of the import', async ({ page }) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const notices = page.getByRole('status');
  await page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Nạp lại…' })
    .click();
  const reload = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await reload.getByRole('textbox').fill('NẠP LẠI');
  await reload.getByRole('button', { name: 'Nạp lại', exact: true }).click();
  await expect(notices).toHaveText(['Đã nạp lại dữ liệu giả lập, neo ở ngày 15/09/2026.']);

  await chooseFile(page, exported.name, exported.text);
  await page
    .getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' })
    .getByRole('button', { name: 'Thay dữ liệu', exact: true })
    .click();

  await expect(notices).toHaveText([/^Đã nhập backup xuất lúc /]);
  await expect(section(page).getByRole('status')).toHaveCount(1);
});

// DR6-45 the other way: a reload replaces the notice of the export; an import cancelled after it
// replaces no data, so the notice of the reload stays.
test('an export then a reload leave only the notice of the reload, which a cancelled import keeps', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const notices = page.getByRole('status');
  await expect(notices).toHaveText([/^Đã xuất backup: /]);
  await page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Nạp lại…' })
    .click();
  const reload = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await reload.getByRole('textbox').fill('NẠP LẠI');
  await reload.getByRole('button', { name: 'Nạp lại', exact: true }).click();
  const reloaded = 'Đã nạp lại dữ liệu giả lập, neo ở ngày 15/09/2026.';
  await expect(notices).toHaveText([reloaded]);

  await chooseFile(page, exported.name, exported.text);
  const dialog = page.getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' });
  await dialog.getByRole('button', { name: 'Hủy' }).click();

  await expect(dialog).toBeHidden();
  await expect(notices).toHaveText([reloaded]);
});

// DR6-200: Dữ liệu is busy as one page: no reload (10c) opens while a backup file is read, under
// the 10a / 10b the read then opens.
test('"Nạp lại…" is off while a backup file is read, and on again once it is read, refused or failed', async ({
  page,
}) => {
  await holdSlowReads(page);
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const reload = page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Nạp lại…' });
  const reads = [
    { text: exported.text, fail: false, dialog: 'Thay toàn bộ dữ liệu?', close: 'Hủy' },
    {
      text: '{"format":"project2-backup","tables":{}}',
      fail: false,
      dialog: 'Không nhập được file',
      close: 'Đóng',
    },
    // A read that fails is no fault of the file: a notice, no dialog.
    { text: exported.text, fail: true },
  ];
  for (const read of reads) {
    await chooseFile(page, 'slow.p2cbackup', read.text);
    await expect(section(page).getByRole('button', { name: 'Đang đọc file…' })).toBeVisible();
    await expect(reload).toBeDisabled();

    await releaseRead(page, read.fail);
    if (read.dialog) {
      const dialog = page.getByRole('dialog', { name: read.dialog });
      await dialog.getByRole('button', { name: read.close, exact: true }).click();
      await expect(dialog).toBeHidden();
    } else {
      await expect(section(page).getByRole('alert')).toHaveText(
        'Chưa nhập được backup. Dữ liệu hiện tại không bị đổi.',
      );
    }
    await expect(reload).toBeEnabled();
  }
});

// T-630: a read that ends while Dữ liệu is gone, another section of Settings shown, is not lost:
// Dữ liệu drawn again opens its dialog, 10a for a file it can use, 10b for one it refuses.
test('a backup file read while another section of Settings shows opens its dialog once Dữ liệu is back', async ({
  page,
}) => {
  await holdSlowReads(page);
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const sections = page.getByRole('navigation', { name: 'Mục cài đặt' });
  const reads = [
    { text: exported.text, dialog: 'Thay toàn bộ dữ liệu?', close: 'Hủy' },
    {
      text: '{"format":"project2-backup","tables":{}}',
      dialog: 'Không nhập được file',
      close: 'Đóng',
    },
  ];
  for (const read of reads) {
    await chooseFile(page, 'slow.p2cbackup', read.text);
    await expect(section(page).getByRole('button', { name: 'Đang đọc file…' })).toBeVisible();
    await sections.getByRole('button', { name: 'AI' }).click();
    await expect(section(page)).toBeHidden();
    await releaseRead(page);
    await sections.getByRole('button', { name: 'Dữ liệu' }).click();

    const dialog = page.getByRole('dialog', { name: read.dialog });
    await expect(dialog).toContainText('slow.p2cbackup');
    await dialog.getByRole('button', { name: read.close, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(section(page).getByRole('button', { name: 'Chọn file…' })).toBeVisible();
  }
});

// T-648 (DS-102, review of PR 1955): the dialog (10a / 10b) of a backup file read is pending once
// another section of Settings shows. ⌘K → "Sao lưu ngay" switches to Dữ liệu, opens that dialog,
// reports busy as while reading, and exports nothing until the dialog closes.
test('⌘K "Sao lưu ngay" with a pending backup read opens 10a / 10b, says busy, and exports nothing (T-648)', async ({
  page,
}) => {
  await holdSlowReads(page);
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  let downloads = 0;
  page.on('download', () => {
    downloads += 1;
  });
  const askBackup = async () => {
    await page.keyboard.press(paletteKey(page));
    const palette = page.getByRole('dialog', { name: 'Ô lệnh' });
    await palette.getByRole('combobox', { name: 'Ô lệnh' }).fill('backup');
    const option = palette.getByRole('option', { name: /Sao lưu ngay/ });
    await expect(option).toBeVisible();
    await option.click();
    await expect(palette).toBeHidden();
  };
  const reads = [
    { text: exported.text, dialog: 'Thay toàn bộ dữ liệu?', close: 'Hủy' },
    {
      text: '{"format":"project2-backup","tables":{}}',
      dialog: 'Không nhập được file',
      close: 'Đóng',
    },
  ];
  for (const read of reads) {
    await gotoScreen(page, '/#/settings');
    await chooseFile(page, 'slow.p2cbackup', read.text);
    await expect(section(page).getByRole('button', { name: 'Đang đọc file…' })).toBeVisible();
    await releaseRead(page);
    // Its dialog says the read is over, however long it took (review of PR 2003): from here on only
    // the dialog is pending. Left by the address, since the dialog keeps the rest of the page off.
    const dialog = page.getByRole('dialog', { name: read.dialog });
    await expect(dialog).toContainText('slow.p2cbackup');
    await gotoScreen(page, '/#/settings/ai');
    await expect(section(page)).toBeHidden();
    await expect(dialog).toBeHidden();

    await askBackup();
    const busyToast = page.getByText('Đang đọc file backup: chạy lại lệnh khi đọc xong.');
    await expect(dialog).toContainText('slow.p2cbackup');
    await expect(busyToast).toBeVisible();
    expect(downloads).toBe(0);

    await dialog.getByRole('button', { name: read.close, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(section(page).getByRole('status')).toHaveCount(0);
    await expect(busyToast).toBeHidden({ timeout: 8_000 });
    expect(downloads).toBe(0);
  }

  // Once the dialog closed, ⌘K → "Sao lưu ngay" exports normally again.
  const after = page.waitForEvent('download');
  await askBackup();
  await after;
  expect(downloads).toBe(1);
});

test('the data file card shows what the simulated data holds, and that web mode keeps no file', async ({
  page,
}) => {
  await page.goto('/#/settings');

  const card = page.getByRole('region', { name: 'File dữ liệu' });
  await expect(card).toContainText(/schema v\d+/);
  await expect(card).toContainText(/Nội dung\s*3 team · 36 nhân sự · 1,\d{3} KH · [\d,]+ lịch hẹn/);
  await expect(card).toContainText(
    'Bản web — dữ liệu chỉ trong trình duyệt, mất khi tải lại trang',
  );
  await expect(card).not.toContainText('Vị trí');
  await expect(card.getByRole('button')).toHaveCount(0);
});

// G-09a (mockup ngon-ngu-tien-te.html `.set`): the column of the sections is as wide as the
// mockup's, narrower in a window under 1300 wide, which leaves Dữ liệu, AI and Thùng rác room
// still in the narrowest window, with the tokens of either system.
test('the sections column is 250 px wide, 210 at 1 100 × 700, where no section of Settings scrolls sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/settings');
  const nav = page.getByRole('navigation', { name: 'Mục cài đặt' });
  expect(await nav.evaluate((node) => node.getBoundingClientRect().width)).toBe(250);

  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(() => nav.evaluate((node) => node.getBoundingClientRect().width)).toBe(210);
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    for (const name of ['Ngôn ngữ / Language', 'Dữ liệu', 'AI', 'Thùng rác']) {
      await nav.getByRole('button', { name }).click();
      await expect(nav.getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
      expect(await pastTheWindow(page), `${os} ${name}`).toEqual([]);
      expect(await scrolls(page.getByRole('main')), `${os} ${name}`).toBe(false);
    }
  }
});

test('the export notice gives the file name and size, with no folder to open in web mode', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);

  const notice = section(page).getByRole('status');
  await expect(notice).toHaveText(
    new RegExp(`^Đã xuất backup: ${exported.name.replaceAll('.', '\\.')} · [\\d,.]+ (KB|MB)$`),
  );
  await expect(section(page).getByRole('button', { name: 'Mở thư mục' })).toHaveCount(0);
});

test('cancelling the import changes nothing', async ({ page }) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  await chooseFile(page, exported.name, exported.text);
  const dialog = page.getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' });

  await dialog.getByRole('button', { name: 'Hủy' }).click();

  await expect(dialog).toBeHidden();
  await expect(section(page).getByRole('status')).toHaveCount(0);
});

test('refuses a file that is not a Heritas L-CRM backup', async ({ page }) => {
  await page.goto('/#/settings');

  await chooseFile(page, 'old.p2backup', '{"format":"project2-backup","tables":{}}');

  const dialog = page.getByRole('dialog', { name: 'Không nhập được file' });
  await expect(dialog.getByRole('alert')).toContainText(
    'File hỏng hoặc không phải backup Heritas L-CRM',
  );
  await expect(dialog.getByRole('button', { name: 'Thiết lập lại…' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(dialog).toBeHidden();
});

test('refuses a backup made by a newer app, naming both schema versions (10b)', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const file = JSON.parse(exported.text) as { schemaVersion: number };
  const app = file.schemaVersion;

  await chooseFile(page, exported.name, JSON.stringify({ ...file, schemaVersion: app + 1 }));

  const alert = page.getByRole('dialog', { name: 'Không nhập được file' }).getByRole('alert');
  await expect(alert).toContainText(
    `File tạo từ bản app mới hơn (schema v${app + 1}, app này v${app})`,
  );
  await expect(alert).toContainText('Cập nhật app rồi nhập lại. Dữ liệu hiện tại không bị đổi.');
});

// ADR-0018 §7: one currency per data set, never converted; the message names both (mockup #wizard).
test('refuses a backup in another currency than the open data, naming both; Thiết lập lại… is the way', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const usd = exported.text.replace(
    '"key":"currency","value_json":"\\"VND\\""',
    '"key":"currency","value_json":"\\"USD\\""',
  );
  expect(usd).not.toBe(exported.text);

  await chooseFile(page, exported.name, usd);

  const refused = page.getByRole('dialog', { name: 'Không nhập được file' });
  const alert = refused.getByRole('alert');
  await expect(alert).toContainText('File dùng tiền tệ USD, dữ liệu đang mở dùng VNĐ');
  await expect(alert).toContainText('chọn USD ở bước Tiền tệ');

  // G-09a (mockup ngon-ngu-tien-te.html `mismatchHtml`): the dialog opens Thiết lập lại từ đầu.
  await refused.getByRole('button', { name: 'Thiết lập lại…' }).click();
  await expect(refused).toBeHidden();
  const startOver = page.getByRole('dialog', { name: 'Thiết lập lại từ đầu?' });
  await expect(startOver).toContainText('Dữ liệu đang dùng:');
  await startOver.getByRole('button', { name: 'Hủy' }).click();
  await expect(startOver).toBeHidden();
});

test('refuses a backup with a date that does not exist, keeping the current data', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const damaged = exported.text.replace(/"date":"\d{4}-\d{2}-\d{2}"/, '"date":"2026-02-30"');
  expect(damaged).not.toBe(exported.text);
  await nav(page, 'Team & nhân sự');
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill('Bình Minh 2');
  await create.getByRole('button', { name: 'Tạo team' }).click();
  await expect(teamList(page).getByRole('button')).toHaveCount(4);

  await nav(page, 'Cài đặt');
  await chooseFile(page, exported.name, damaged);

  const dialog = page.getByRole('dialog', { name: 'Không nhập được file' });
  await expect(dialog.getByRole('alert')).toContainText(
    'File hỏng hoặc không phải backup Heritas L-CRM',
  );
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await nav(page, 'Team & nhân sự');
  await expect(teamList(page).getByRole('button')).toHaveCount(4);
});

// DR6-217: it was read with U+FFFD in place of the byte, and offered to import.
test('refuses a backup with one byte that is not UTF-8, or in UTF-16, keeping the current data', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  const damaged = Buffer.from(exported.text);
  const name = damaged.indexOf('"name":"Bình Minh"');
  expect(name).toBeGreaterThan(0);
  damaged[name + '"name":"'.length] = 0xff;

  // The whole file in UTF-16, too: Edge's `Blob.text` reads it.
  const utf16 = Buffer.from(`\u{FEFF}${exported.text}`, 'utf16le');

  for (const file of [damaged, utf16]) {
    await chooseFile(page, exported.name, file);
    const dialog = page.getByRole('dialog', { name: 'Không nhập được file' });
    await expect(dialog.getByRole('alert')).toContainText(
      'File hỏng hoặc không phải backup Heritas L-CRM',
    );
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  }
  await nav(page, 'Team & nhân sự');
  await expect(teamList(page).getByRole('button', { name: 'Bình Minh' })).toBeVisible();
});

test('refuses a file over 100 MB without reading it', async ({ page }) => {
  // The picked file reports a size over the limit; a real 100 MB file is not needed.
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
  await page.goto('/#/settings');

  await chooseFile(page, 'big.p2cbackup', '{}');

  const dialog = page.getByRole('dialog', { name: 'Không nhập được file' });
  await expect(dialog.getByRole('alert')).toContainText('File lớn hơn 100 MB, app không đọc');
  // ADR-0020: the way for a backup of large data, a `.db` copy put in place by hand.
  await expect(dialog.getByRole('alert')).toContainText(
    /có thể là backup của dữ liệu lớn.* thư mục backups .* project2c\.db .* thay toàn bộ dữ liệu đang có ở máy này\. Dữ liệu hiện tại không bị đổi\.$/,
  );
  expect(await page.evaluate(() => document.body.dataset.textCalls)).toBeUndefined();
});

test('a backup whose KYC versions skip numbers shows the last seq, not how many there are (R2-18)', async ({
  page,
}) => {
  const name = 'Hạnh Sao Lưu';
  await createKycCustomer(page, name);
  await addKycNote(page, name, [['Nghề nghiệp', 'Bác sĩ']]);
  await page.goto('/#/settings');
  const exported = await exportFile(page);
  type Row = Record<string, unknown>;
  const file = JSON.parse(exported.text) as { tables: Record<string, Row[]> };
  const customer = file.tables.customers!.find((row) => row.name === name)!;
  const versions = file.tables.kyc_versions!.filter((row) => row.customer_id === customer.id);
  expect(versions.map((row) => row.seq as number).sort((a, b) => a - b)).toEqual([1, 2]);
  for (const row of versions) row.seq = (row.seq as number) * 10;

  await chooseFile(page, exported.name, JSON.stringify(file));
  const dialog = page.getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' });
  await dialog.getByRole('button', { name: 'Thay dữ liệu', exact: true }).click();
  await expect(dialog).toBeHidden();
  await nav(page, 'Khách hàng');
  await page.getByRole('link', { name: new RegExp(name) }).click();

  await expect(page.getByRole('region', { name: 'Dữ kiện KYC' })).toContainText(/hạng mục · v20/);
  await page.getByRole('button', { name: '+ Ghi chú KYC' }).click();
  await expect(page.getByRole('dialog', { name: `Ghi chú KYC · ${name}` })).toContainText(
    'KYC hiện tại v20 (',
  );
});
