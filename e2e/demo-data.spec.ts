import { expect, test, type Page } from './fixtures';
import { createKycCustomer } from './support';

// playwright.config.ts pins the anchor day of the simulated data (VITE_DEMO_ANCHOR).
const ANCHOR = '15/09/2026';

/** The customers, appointments and policies of the data open, as the data file card counts them. */
async function cardCounts(page: Page) {
  await page.getByRole('link', { name: 'Cài đặt' }).click();
  const card = await page.getByRole('region', { name: 'File dữ liệu' }).innerText();
  const [, customers, appointments, policies] =
    /([\d,]+) KH · ([\d,]+) lịch hẹn · ([\d,]+) HĐ/.exec(card)!;
  return { customers, appointments, policies };
}

test('the reload dialog names how many customers, appointments and policies it replaces (10c)', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const seeded = await cardCounts(page);
  // One more customer than the simulated data: the dialog counts the data open.
  await createKycCustomer(page, 'Lan Đếm Lại');
  const open = await cardCounts(page);
  expect(open.customers).not.toBe(seeded.customers);

  await page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Nạp lại…' })
    .click();

  await expect(page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' })).toContainText(
    `Toàn bộ dữ liệu hiện tại (${open.customers} KH, ${open.appointments} lịch hẹn, ${open.policies} HĐ) được thay bằng dữ liệu giả lập mới, neo ở ngày ${ANCHOR}.`,
  );
});

test('Settings reloads the simulated data after typing the confirmation word', async ({ page }) => {
  await page.goto('/#/settings');
  const section = page.getByRole('region', { name: 'Thay toàn bộ dữ liệu' });
  await section.getByRole('button', { name: 'Nạp lại…' }).click();

  const dialog = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await expect(dialog).toContainText(`neo ở ngày ${ANCHOR}`);
  await expect(dialog).toContainText('Bản web không lưu file');
  const confirm = dialog.getByRole('button', { name: 'Nạp lại', exact: true });
  await expect(confirm).toBeDisabled();
  // The word to type in bold, as mockups 10c and 11i show it (DR6-194).
  await expect(dialog.getByRole('textbox')).toHaveAccessibleName('Gõ NẠP LẠI để xác nhận');
  await expect(dialog.getByText('NẠP LẠI', { exact: true })).toHaveCSS('font-weight', '700');

  // As in the dialog of Dọn sạch Thùng rác, which it shares: the word an IME types decomposed
  // counts (review R4).
  const decomposed = 'NẠP LẠI'.normalize('NFD');
  expect(decomposed).not.toBe('NẠP LẠI');
  await dialog.getByRole('textbox').fill(decomposed);
  await expect(confirm).toBeEnabled();
  await dialog.getByRole('textbox').fill('NẠP LẠI');
  await confirm.click();

  await expect(dialog).toBeHidden();
  await expect(section.getByRole('status')).toHaveText(
    `Đã nạp lại dữ liệu giả lập, neo ở ngày ${ANCHOR}.`,
  );
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('cancelling the reload dialog changes nothing', async ({ page }) => {
  // A team made first would be gone after a reload: the data in memory is the sign.
  await page.goto('/#/team');
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill('Thiên Hà');
  await create.getByRole('button', { name: 'Tạo team' }).click();
  const team = page.getByRole('button', { name: /^Thiên Hà / });
  await expect(team).toHaveCount(1);

  await page.getByRole('link', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Nạp lại…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });

  await dialog.getByRole('button', { name: 'Hủy' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toHaveCount(0);
  // Longer than a reload takes (the first test: about 3 s to seed), so one started behind Hủy
  // would have replaced the data by now.
  await page.waitForTimeout(6_000);
  await page.getByRole('link', { name: 'Team & nhân sự' }).click();
  await expect(team).toHaveCount(1);
});

// DR-30: the dialog left open past midnight names the new day, and the data is anchored on it.
test('the reload dialog follows the day past midnight and the data is anchored on the new day', async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 8, 15, 23, 59) });
  await page.goto('/#/settings');
  const section = page.getByRole('region', { name: 'Thay toàn bộ dữ liệu' });
  await section.getByRole('button', { name: 'Nạp lại…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await expect(dialog).toContainText(`neo ở ngày ${ANCHOR}`);

  await page.clock.fastForward(2 * 60_000);
  await expect(dialog).toContainText('neo ở ngày 16/09/2026');
  await dialog.getByRole('textbox').fill('NẠP LẠI');
  await dialog.getByRole('button', { name: 'Nạp lại', exact: true }).click();

  await expect(section.getByRole('status')).toHaveText(
    'Đã nạp lại dữ liệu giả lập, neo ở ngày 16/09/2026.',
  );
});
