import { maskName } from '../apps/desktop/src/shell/name-mask';
import { expect, test, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  fullNamesShown,
  gotoScreen,
  lowestContrast,
  markOs,
  onBrightestGlass,
  panelOf,
  readWorkbook,
  seededNames,
  setTransparency,
  openLedger,
} from './support';

// VA6b (mockup app-shell.html #privacy): the mask of VA6a on every other screen: Lịch hẹn and its
// dialogs, Tổng quan, Báo cáo, Team & nhân sự, the trash, and the toasts and lines that name a
// customer. The e2e build pins today to Tuesday 15/09/2026 (playwright.config.ts).

const eye = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Che tên khách hàng' });
const go = async (page: Page, screen: string) => {
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: screen })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(screen);
};
const list = (page: Page) => page.getByRole('table', { name: 'Danh sách lịch hẹn' });
const detail = (page: Page) => page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });
const kinds = (page: Page) => page.getByRole('radiogroup', { name: 'Loại kỳ' });
const toastOf = (page: Page, text: string) =>
  page.locator('[aria-live="polite"]').filter({ hasText: text });

/** Text the mask hides: the dots on screen, "đã ẩn" for a screen reader. */
const HIDDEN = '•••đã ẩn';

/** No full name of `names` on the page, a dialog open or not. */
async function noneOf(page: Page, names: readonly string[], where: string) {
  expect(await fullNamesShown(page, names), where).toEqual([]);
}

/** The dialog `open` opens shows no full name of `names`; Escape closes it again. */
async function dialogShowsNone(
  page: Page,
  names: readonly string[],
  where: string,
  open: () => Promise<void>,
) {
  await open();
  await expect(page.getByRole('dialog')).toBeVisible();
  await noneOf(page, names, where);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('masked, no full name of a seeded customer is left on any screen nor in the dialogs of Lịch hẹn', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const names = await seededNames(page);
  expect(names.length).toBeGreaterThan(500);
  await eye(page).click();
  await go(page, 'Tổng quan');
  await noneOf(page, names, 'Tổng quan');

  // The month, a planned appointment in the detail and its dialogs, a new one.
  await go(page, 'Lịch hẹn');
  await list(page)
    .locator('tbody tr')
    .filter({ hasText: 'Dự kiến' })
    .first()
    .getByRole('button')
    .click();
  await expect(detail(page).getByRole('heading', { level: 2 })).toBeVisible();
  await noneOf(page, names, 'Lịch hẹn, Tháng');
  for (const action of ['Ghi kết quả', 'Dời lịch', 'Xóa'])
    await dialogShowsNone(page, names, action, () =>
      detail(page).getByRole('button', { name: action, exact: true }).click(),
    );
  // The reason of a move, read back as Các lần hẹn trước will show it: dots, read "đã ẩn" (DS-52,
  // T-621).
  await detail(page).getByRole('button', { name: 'Dời lịch', exact: true }).click();
  const moving = page.getByRole('dialog');
  await moving.getByRole('textbox', { name: /^Lý do dời/ }).fill('Khách bận họp');
  await expect(moving).toContainText(`Ghi chú: ${HIDDEN}`);
  await expect(moving).not.toContainText('Khách bận họp');
  await page.keyboard.press('Escape');
  await expect(moving).toHaveCount(0);
  await dialogShowsNone(page, names, 'Lịch hẹn mới', () =>
    page.getByRole('button', { name: '+ Lịch hẹn' }).click(),
  );
  // Today, then yesterday: a met appointment, its outcome and the next one with its history.
  await kinds(page).getByRole('radio', { name: 'Ngày' }).click();
  await noneOf(page, names, 'Lịch hẹn, Ngày');
  await page.getByRole('button', { name: 'Kỳ trước' }).click();
  await list(page)
    .locator('tbody tr')
    .filter({ hasText: 'Đã gặp' })
    .first()
    .getByRole('button')
    .click();
  await noneOf(page, names, 'Lịch hẹn, a met one');
  for (const action of ['Sửa kết quả', 'Tạo lịch hẹn tiếp theo'])
    await dialogShowsNone(page, names, action, () =>
      detail(page).getByRole('button', { name: action, exact: true }).click(),
    );
  await kinds(page).getByRole('radio', { name: 'Năm' }).click();
  await noneOf(page, names, 'Lịch hẹn, Năm');

  await go(page, 'Khách hàng');
  await page.getByRole('radio', { name: 'Kanban' }).click();
  await noneOf(page, names, 'Khách hàng');
  await page.getByRole('region', { name: 'N3', exact: true }).getByRole('link').first().click();
  await expect(page.getByRole('region', { name: 'Dòng thời gian' })).toBeVisible();
  await noneOf(page, names, 'Hồ sơ KH');

  // Forecast names no customer yet (D4a); the cards and lists of D5a, D5b do.
  await go(page, 'Forecast');
  await noneOf(page, names, 'Forecast');

  await go(page, 'Báo cáo');
  await noneOf(page, names, 'Báo cáo, Bản tin');
  await openLedger(page);
  const tables = page.getByRole('radiogroup', { name: 'Bảng của Sổ số' }).getByRole('radio');
  for (const table of await tables.all()) {
    await table.click();
    await noneOf(page, names, `Báo cáo, ${await table.textContent()}`);
  }
  await go(page, 'Team & nhân sự');
  for (const team of await page
    .getByRole('region', { name: 'Team', exact: true })
    .getByRole('button')
    .all()) {
    await team.click();
    await noneOf(page, names, `Team ${await team.textContent()}`);
  }
  // The page of an RM: the customers in charge, open, then closed (C2a).
  await page
    .getByRole('region', { name: /^Thành viên team / })
    .getByRole('link')
    .first()
    .click();
  await expect(page.getByRole('table', { name: 'Khách hàng phụ trách' })).toBeVisible();
  await noneOf(page, names, 'Trang RM, Đang mở');
  await page.getByRole('radio', { name: 'Đã đóng', exact: true }).click();
  await noneOf(page, names, 'Trang RM, Đã đóng');
  await go(page, 'Cài đặt');
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'Thùng rác' })
    .click();
  await noneOf(page, names, 'Thùng rác');
});

test('masked, deleting and restoring a customer, an appointment and a policy names none in full', async ({
  page,
}) => {
  test.setTimeout(150_000);
  // A name no seeded customer's first letters are alike to, swept with the seed's.
  const name = 'Ửng Ỷ Thùng';
  const masked = maskName(name);
  const names = [name, ...(await seededNames(page))];
  // Its RM, whose delete dialog names their customers in the trash (mockup 9b).
  await gotoScreen(page, '/#/customers');
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const rmLabel =
    (await page
      .getByRole('combobox', { name: 'RM phụ trách' })
      .locator('option')
      .nth(1)
      .textContent()) ?? '';
  await page.keyboard.press('Escape');
  const [rm = '', team = ''] = rmLabel.split(' · ');
  await createKycCustomer(page, name, rmLabel);
  await expect(page).toHaveURL(/#\/customers\/[^/]+$/);
  const profile = page.url();
  const policies = page.getByRole('region', { name: 'Hợp đồng', exact: true });
  await policies.getByRole('button', { name: '+ Hợp đồng' }).click();
  let dialog = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  await dialog.getByRole('textbox', { name: /^Ngày nộp/ }).fill('10/9');
  await dialog.getByRole('textbox', { name: /^FYP nộp/ }).fill('500tr');
  await dialog.getByRole('button', { name: 'Lưu HĐ' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('30/9');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  await eye(page).click();

  // The policy's dialogs (NT-HS-19). It stays, so the customer takes it to the trash, and their
  // RM's delete dialog names them (a customer in the trash with records of the RM).
  await dialogShowsNone(page, names, 'Phát hành HĐ', () =>
    policies.getByRole('button', { name: 'Phát hành HĐ nộp 10/09/2026' }).click(),
  );
  await policies.getByRole('button', { name: 'Sửa HĐ nộp 10/09/2026' }).click();
  await noneOf(page, names, 'Sửa HĐ');
  await page.getByRole('button', { name: 'Xóa HĐ…' }).click();
  dialog = page.getByRole('dialog', { name: 'Xóa HĐ nộp 10/09/2026' });
  await expect(dialog).toBeVisible();
  await noneOf(page, names, 'Xóa HĐ');
  // Escape goes back to Sửa HĐ, then closes it.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: `Sửa HĐ · ${masked}` })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // The appointment, from Lịch hẹn: its dialog, then the toast of its deletion.
  await go(page, 'Lịch hẹn');
  await list(page).getByRole('button', { name: masked, exact: true }).click();
  await detail(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Xóa lịch hẹn 30/09/2026?' });
  await expect(dialog).toContainText(masked);
  await noneOf(page, names, 'Xóa lịch hẹn');
  await dialog.getByRole('button', { name: 'Xóa lịch hẹn' }).click();
  await expect(toastOf(page, 'Đã chuyển lịch hẹn vào Thùng rác')).toBeVisible();
  await noneOf(page, names, 'the toast of a deleted appointment');

  // The customer: its dialog, then their RM's with them in the trash.
  const deleteCustomer = async () => {
    await page.goto(profile);
    await page.getByRole('button', { name: 'Sửa hồ sơ' }).click();
    await page.getByRole('button', { name: 'Xóa KH…' }).click();
    const confirm = page.getByRole('dialog', { name: `Xóa ${masked}?` });
    await expect(confirm).toBeVisible();
    await noneOf(page, names, 'Xóa KH');
    await confirm.getByRole('button', { name: 'Xóa KH' }).click();
    await expect(page).toHaveURL(/#\/customers$/);
  };
  await deleteCustomer();
  await go(page, 'Team & nhân sự');
  await page
    .getByRole('region', { name: 'Team', exact: true })
    .getByRole('button', { name: new RegExp(`^${team} (TL|chưa)`) })
    .click();
  await page
    .getByRole('region', { name: `Thành viên team ${team}` })
    .getByRole('button', { name: `Sửa ${rm}` })
    .click();
  await page.getByRole('button', { name: 'Xóa nhân sự' }).click();
  dialog = page.getByRole('dialog', { name: `Xóa ${rm}?` });
  // One full stop after the first letters, not two.
  await expect(dialog).toContainText(`Có cả dữ liệu của KH đã xóa: ${masked} Dọn sạch Thùng rác`);
  await noneOf(page, names, 'Xóa nhân sự');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();

  // The trash: its rows, one blocked by the customer; the restore dialog and the line of 11e.
  await go(page, 'Cài đặt');
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'Thùng rác' })
    .click();
  const trash = page.getByRole('region', { name: 'Thùng rác' });
  await expect(trash.getByRole('table')).toContainText(`KH ${masked}`);
  await expect(trash.getByRole('table')).toContainText(`Khôi phục KH ${masked} trước.`);
  await noneOf(page, names, 'Thùng rác');
  // DR6-218: what "Đang lọc" says was typed shows as dots; the box keeps it, and finds by it.
  const search = trash.getByRole('searchbox', { name: 'Tìm theo tên' });
  await search.fill(name);
  await expect(trash.getByRole('table')).toContainText(`KH ${masked}`);
  await trash.getByRole('radio', { name: /^Team / }).click();
  await expect(trash).toContainText(`Đang lọc: Loại Team · Tên có "${HIDDEN}".`);
  await expect(search).toHaveValue(name);
  await noneOf(page, names, 'Thùng rác, filtered to nothing');
  await trash.getByRole('button', { name: 'Bỏ lọc' }).click();
  await trash.getByRole('button', { name: `Khôi phục KH ${masked} · ` }).click();
  dialog = page.getByRole('dialog', { name: `Khôi phục ${masked}?` });
  await expect(dialog).toBeVisible();
  await noneOf(page, names, 'Khôi phục KH');
  await dialog.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await expect(trash).toContainText(`Đã khôi phục KH ${masked}`);
  await noneOf(page, names, 'the line of a restored customer');

  // Hoàn tác of the toast brings them back and says so, masked.
  await deleteCustomer();
  await toastOf(page, 'Đã chuyển KH vào Thùng rác')
    .getByRole('button', { name: 'Hoàn tác' })
    .click();
  await expect(toastOf(page, `Đã khôi phục KH ${masked}`)).toBeVisible();
  await noneOf(page, names, 'the toast of Hoàn tác');
});

test('what was typed or written by the AI shows as dots on Lịch hẹn: a trigger, a note, the AI', async ({
  page,
}) => {
  const name = 'Ửng Ghi Chú';
  const trigger = 'Giới thiệu từ KH Phạm Gia Long';
  const note = 'Hẹn lại qua chị Trần Thu Hà';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(panelOf(page)).toContainText('CURRENT');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('15/9');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('textbox', { name: /^Mô tả trigger/ }).fill(trigger);
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  await go(page, 'Lịch hẹn');
  // Today alone: the month's list starts at its last day.
  await kinds(page).getByRole('radio', { name: 'Ngày' }).click();
  await list(page).getByRole('button', { name, exact: true }).click();
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  dialog = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  await dialog.getByRole('radio', { name: 'Không đến' }).check();
  await dialog.getByRole('textbox', { name: /^Ghi chú/ }).fill(note);
  await dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(dialog).toHaveCount(0);
  const ai = detail(page).getByRole('region', { name: 'KYC Intelligence' });
  const said = (await ai.getByRole('listitem').first().textContent()) ?? '';
  expect(said).not.toBe('');

  await eye(page).click();
  const row = list(page)
    .locator('tbody tr')
    .filter({ hasText: maskName(name) });
  await expect(row.getByRole('cell')).toContainText([maskName(name), HIDDEN]);
  await expect(row).not.toContainText(trigger);
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(
    `15/09/2026 · ${maskName(name)}`,
  );
  const facts = detail(page).getByRole('definition');
  await expect(facts).toContainText([`Khác · ${HIDDEN}`, HIDDEN]);
  await expect(detail(page)).not.toContainText(trigger);
  await expect(detail(page)).not.toContainText(note);
  await expect(ai.getByRole('listitem').first()).toContainText(HIDDEN);
  await expect(ai).not.toContainText(said.slice(0, 20));
  // A new one's dialog, the customer picked: the note of the one before, in "Các lần hẹn trước".
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill(name);
  await dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').click();
  await expect(dialog).toContainText(maskName(name));
  await expect(dialog).toContainText(`Ghi chú: ${HIDDEN}`);
  await expect(dialog).not.toContainText(note);
  expect(await fullNamesShown(page, [name])).toEqual([]);
});

test('Lịch hẹn mới finds a customer by the real name, shown masked; the dots read at AA, over the macOS glass too', async ({
  page,
}) => {
  await asExe(page);
  const name = 'Ửng Tìm Kiếm';
  await createKycCustomer(page, name);
  await go(page, 'Lịch hẹn');
  await kinds(page).getByRole('radio', { name: 'Ngày' }).click();
  await setTransparency(page, 'no-preference');
  await eye(page).click();
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  const search = dialog.getByRole('textbox', { name: /^Khách hàng/ });
  await search.fill('Ửng Tìm');
  const matches = dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button');
  await expect(matches).toHaveCount(1);
  await expect(matches).toContainText(maskName(name));
  // The field shows what is typed (Issue #1391, "Không che").
  await expect(search).toHaveValue('Ửng Tìm');
  await matches.click();
  await expect(dialog).toContainText(maskName(name));
  expect(await fullNamesShown(page, [name])).toEqual([]);
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('15/9');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('textbox', { name: /^Mô tả trigger/ }).fill('Từ KH Phạm Gia Long');
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  // The trigger as dots, in the list and the detail (VA6a: --text-2, not the mockup's --text-3).
  const row = list(page)
    .locator('tbody tr')
    .filter({ hasText: maskName(name) });
  const dots = [
    row.getByRole('cell').filter({ hasText: HIDDEN }),
    detail(page).getByRole('definition').filter({ hasText: HIDDEN }),
  ];
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    for (const area of dots) expect(await lowestContrast(area), os).toBeGreaterThanOrEqual(4.5);
  }
  await onBrightestGlass(page);
  for (const area of dots) expect(await lowestContrast(area), 'glass').toBeGreaterThanOrEqual(4.5);
});

// DS-86: two lịch of one customer on one day, no time, one status are alike in every word: the
// buttons that open them, in the list and the day, end with their number among them, masked too.
test('two lịch of one customer alike in every word read apart by their number, masked too', async ({
  page,
}) => {
  const name = 'Ửng Trùng Lịch';
  await createKycCustomer(page, name);
  await go(page, 'Lịch hẹn');
  await kinds(page).getByRole('radio', { name: 'Ngày' }).click();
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
  const day = page.getByRole('region', { name: /^Trong ngày/ });
  for (const shown of [name, maskName(name)]) {
    if (shown !== name) await eye(page).click();
    for (const area of [list(page), day]) {
      const buttons = area.getByRole('button', {
        name: new RegExp(`^${shown.replaceAll('.', '\\.')} · 15/09/2026 · `),
      });
      await expect(buttons).toHaveCount(2);
      const labels = await buttons.evaluateAll((all) =>
        all.map((b) => b.getAttribute('aria-label') ?? ''),
      );
      expect(labels.map((label) => label.split(' · ').at(-1)).sort()).toEqual(['số 1', 'số 2']);
      // Alike up to the number: the code and the status said in each.
      expect(new Set(labels.map((label) => label.replace(/ · số \d$/u, ''))).size).toBe(1);
    }
  }
  await eye(page).click();
});

test('Xuất Excel of Báo cáo writes the file masked as unmasked, names in full', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await openLedger(page);
  const results = page.getByRole('table', { name: 'Kết quả' });
  await results.getByRole('button').first().click();
  const rm = (await results.locator('tbody tr[data-rm] th').first().textContent()) ?? '';
  expect(rm).not.toBe('');
  const exported = async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Xuất Excel' }).click();
    const workbook = await readWorkbook(await download);
    // Every row but row 2, which gives the minute of the export ("Lập lúc 09:30 …").
    return workbook.worksheets.map((sheet) =>
      JSON.stringify(sheet.getSheetValues().map((row, y) => (y === 2 ? null : row))),
    );
  };
  const shown = await exported();
  // The second file a minute later, as on a slow runner (review of PR 1750): row 2 differs.
  await page.clock.fastForward('01:00');
  await eye(page).click();
  const masked = await exported();
  expect(masked).toEqual(shown);
  expect(masked.join('\n')).toContain(rm);
});

test('masked, the search of Khách hàng finds a customer by the real name, listed and lit masked', async ({
  page,
}) => {
  await page.goto('/#/customers');
  const n3 = page.getByRole('region', { name: 'N3', exact: true }).getByRole('link');
  const name = (await n3.first().locator('b').textContent()) ?? '';
  expect(name).not.toBe('');
  await eye(page).click();
  const field = page.getByRole('combobox', { name: 'Tìm khách hàng' });
  await field.fill(name);
  const options = page.getByRole('listbox', { name: 'KH khớp' }).getByRole('option');
  await expect(options.first()).toContainText(maskName(name));
  // DS-36: the `title` of the words of the row, what a hover reads, names the customer masked too.
  const words = options.first().getByTitle(/ – RM .+ – /);
  await expect(words).toHaveText((await words.getAttribute('title'))!);
  expect((await words.getAttribute('title'))!.startsWith(`${maskName(name)} – RM `)).toBe(true);
  await expect(page.getByTitle(name)).toHaveCount(0);
  await expect(n3.first().locator('b')).toHaveText(maskName(name));
  await expect(n3.first()).toHaveCSS('opacity', '1');
  // The field shows what is typed (Issue #1391, "Không che"); nothing else names the customer.
  await expect(field).toHaveValue(name);
  expect(await fullNamesShown(page, [name])).toEqual([]);
  // Found by none, what was typed shows as dots in the note too.
  await field.fill(`${name} xyzq`);
  await expect(page.getByRole('status').filter({ hasText: 'Không có KH nào khớp' })).toBeVisible();
  expect(await fullNamesShown(page, [name])).toEqual([]);
});
