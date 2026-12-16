import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from './fixtures';
import { toNewYearsEve } from './anchor';
import { endKey, lowestContrast } from './support';

// The e2e build pins today to the demo anchor, Tuesday 15/09/2026 (playwright.config.ts).
const TODAY = '15/09/2026';
// The stage colours of `StageBadge` (tokens --n3, --n2) and the accent.
const N3_COLOR = 'rgb(111, 168, 255)';
const N2_COLOR = 'rgb(180, 154, 251)';
const ACCENT = 'rgb(217, 178, 106)';
const color = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).color);

test.beforeEach(async ({ page }) => {
  await page.goto('/#/appointments');
  await expect(page.getByRole('table', { name: 'Danh sách lịch hẹn' })).toBeVisible();
});

const detail = (page: Page) => page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });

/**
 * Books an appointment on `date`, at `time` as typed when given, for the first matching customer in
 * `stage`; returns the name.
 */
async function book(page: Page, date: string, stage: string, time?: string) {
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  await dialog
    .getByRole('list', { name: 'KH khớp' })
    .getByRole('button')
    .filter({ hasText: new RegExp(`${stage}$`) })
    .first()
    .click();
  const name = (await dialog.locator('b').first().textContent()) ?? '';
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill(date);
  if (time !== undefined) await dialog.getByRole('textbox', { name: /^Giờ/ }).fill(time);
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(detail(page).getByRole('heading', { level: 2 })).toContainText(name);
  return name;
}

function outcome(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  return {
    dialog,
    status: dialog.getByRole('radiogroup', { name: 'Trạng thái' }),
    stageAfter: dialog.getByRole('radiogroup', { name: 'Nhóm sau cuộc gặp' }),
    nextStep: dialog.getByRole('textbox', { name: /^Việc tiếp theo/ }),
    caseSize: dialog.getByRole('textbox', { name: /^Case size/ }),
    booking: dialog.getByRole('checkbox', { name: 'Hẹn lần tiếp theo' }),
  };
}

/**
 * The reviewer's choices (D9, Owner 04/10/2026): none, then only IS, TL, BDM and BD — the seed's
 * 3 TL and one of each other role, never one of its RM.
 */
async function expectReviewerChoices(dialog: Locator) {
  const reviewer = dialog.getByRole('combobox', { name: /^Người đánh giá/ });
  const labels = await reviewer.getByRole('option').allTextContents();
  expect(labels[0]).toBe('—');
  expect(
    labels
      .slice(1)
      .map((label) => label.split(' ')[0])
      .sort(),
  ).toEqual(['BD', 'BDM', 'IS', 'TL', 'TL', 'TL']);
}

test('a meeting met N3 → N2 moves the customer, the timeline says after the meeting', async ({
  page,
}) => {
  const name = await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await expect(o.status.getByRole('radio', { name: 'Đã gặp' })).toBeChecked();
  await expectReviewerChoices(o.dialog);
  // Both groups must be answered; screen readers say so before the save refuses (DR-26).
  await expect(o.status).toHaveAttribute('aria-required', 'true');
  await expect(o.stageAfter).toHaveAttribute('aria-required', 'true');
  await expect(
    o.dialog.getByRole('combobox', { name: /^Người đánh giá/ }),
  ).toHaveAccessibleDescription('Người quyết định nhóm sau cuộc gặp: IS, TL, BDM hoặc BD.');

  // Met needs a stage after and a next step; the case size may stay empty.
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toContainText('Đã gặp thì cần nhóm sau cuộc gặp và việc tiếp theo');
  await expect(o.dialog).toContainText('Chọn nhóm sau cuộc gặp');
  await expect(o.dialog).toContainText('Nhập việc tiếp theo.');
  await expect(o.stageAfter.getByRole('radio', { name: 'N3 giữ nguyên' })).toBeVisible();

  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await expect(o.dialog).toContainText(`ngày ${TODAY} · tính RF`);
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.caseSize.fill('800tr');
  await expect(o.dialog).toContainText('800,000,000 VNĐ (800 tr)');
  // The amount read, then the help under the field: both are what a screen reader says of it
  // (review of PR 838).
  await o.caseSize.fill('0.5 tr');
  await expect(o.caseSize).toHaveAccessibleDescription(
    /^VNĐ 500,000 VNĐ \(500K\) Dấu "," ngăn hàng nghìn, dấu "." cho phần lẻ/,
  );
  // Mockup 6d: how the marks read, under the field, by the rule of ADR-0018 §5.
  const help = o.dialog.getByText(/^Dấu "," ngăn hàng nghìn, dấu "." cho phần lẻ, có đơn vị/);
  await expect(help).toContainText('"1,200 tr" là 1 tỷ 2');
  const field = (await o.caseSize.boundingBox())!;
  expect((await help.boundingBox())!.y).toBeGreaterThan(field.y + field.height);
  // Mockup #money: the example when empty, and the rule of every money field, the way of writing
  // meant offered as a button, never filled by the app (Q11).
  await expect(o.caseSize).toHaveAttribute('placeholder', 'vd. 500 tr · 1.5 tỷ');
  await o.caseSize.fill('0,5 tỷ');
  await expect(o.caseSize).toHaveAccessibleDescription(
    /^VNĐ Dấu "," ngăn hàng nghìn, dấu "." cho phần lẻ\./,
  );
  await expect(o.caseSize).toHaveValue('0,5 tỷ');
  // Mockup #money: the way of writing offered right under the sentence, above the help of 6d.
  const sentence = o.dialog.getByText('Dấu "," ngăn hàng nghìn, dấu "." cho phần lẻ.', {
    exact: true,
  });
  const offered = o.dialog.getByRole('group', { name: 'Có phải là:' });
  for (const [upper, lower] of [
    [sentence, offered],
    [offered, help],
  ] as const) {
    const above = (await upper.boundingBox())!;
    expect((await lower.boundingBox())!.y).toBeGreaterThanOrEqual(above.y + above.height);
  }
  await o.dialog.getByRole('button', { name: 'Điền 0.5 tỷ = 500,000,000 VNĐ' }).click();
  await expect(o.caseSize).toHaveValue('0.5 tỷ');
  await expect(o.caseSize).toBeFocused();
  await expect(o.caseSize).toHaveAccessibleDescription(/^VNĐ 500,000,000 VNĐ \(500 tr\)/);
  await o.caseSize.fill('0');
  await expect(o.dialog).toContainText('Case size phải lớn hơn 0');
  await o.caseSize.fill('');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();

  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Đã gặp');
  await expect(detail(page)).toContainText('N3 → N2 · RF');
  await expect(detail(page).getByRole('button', { name: 'Ghi kết quả' })).toHaveCount(0);

  await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).click();
  const profile = page.getByRole('region', { name });
  await expect(profile.getByText('N2', { exact: true }).first()).toBeVisible();
  const moved = page
    .getByRole('region', { name: 'Dòng thời gian' })
    .getByRole('listitem')
    .filter({ hasText: 'sau cuộc gặp' })
    .first();
  await expect(moved).toContainText(TODAY);
  await expect(moved).toContainText('N3→N2sau cuộc gặp · tính 1 RF');
});

test('another status than met has no stage after; a past next day saves nothing', async ({
  page,
}) => {
  await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);

  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  await expect(o.stageAfter).toHaveCount(0);
  await expect(o.nextStep).toHaveCount(0);
  await expect(o.dialog.getByRole('combobox', { name: /^Người đánh giá/ })).toHaveCount(0);
  await expect(o.dialog).toContainText('Không đến / Hủy: không có nhóm sau cuộc gặp');

  await o.booking.check();
  await o.dialog.getByRole('textbox', { name: /^Ngày hẹn tiếp/ }).fill('10/9');
  await expect(o.dialog).toContainText(`10/09/2026 đã qua. Lịch mới phải từ hôm nay (${TODAY})`);
  await o.dialog.getByRole('button', { name: 'Lưu kết quả + tạo lịch' }).click();
  await expect(o.dialog).toBeVisible();
  await o.dialog.getByRole('button', { name: 'Hủy', exact: true }).last().click();
  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Dự kiến');
});

// DR6-150: a field of invisible characters alone, pasted, shows nothing and reads as empty, as the
// commands read it. The time is none and the appointment saves (6b; review of PR 924); the case
// size is none and the outcome saves (6c); a day is asked for only on saving (6b, 6c, 6e).
test('a field of invisible characters alone reads as empty: no time, no case size, a day asked on saving (DR6-150)', async ({
  page,
}) => {
  const INVISIBLE = '\u{200B}\u{85}\u{2060}';
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  const day = booking.getByRole('textbox', { name: /^Ngày/ });
  await day.fill(INVISIBLE);
  await expect(day).not.toHaveAttribute('aria-invalid');
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(day).toHaveAccessibleDescription(/^Nhập ngày\./);
  await booking.getByRole('button', { name: 'Hủy', exact: true }).click();

  const name = await book(page, '15/9', 'N3', INVISIBLE);
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(`${TODAY} · ${name}`);
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.status.getByRole('radio', { name: 'Đã gặp' }).check();
  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.caseSize.fill(INVISIBLE);
  await expect(o.caseSize).not.toHaveAttribute('aria-invalid');
  await o.booking.check();
  const next = o.dialog.getByRole('textbox', { name: /^Ngày hẹn tiếp/ });
  await next.fill(INVISIBLE);
  await expect(next).not.toHaveAttribute('aria-invalid');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả + tạo lịch' }).click();
  await expect(next).toHaveAccessibleDescription(/^Nhập ngày\./);
  await o.booking.uncheck();
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Đã gặp');

  await book(page, '30/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  await o.status.getByRole('radio', { name: 'Dời lịch' }).check();
  const moved = o.dialog.getByRole('textbox', { name: /^Ngày mới/ });
  await moved.fill(INVISIBLE);
  await expect(moved).not.toHaveAttribute('aria-invalid');
  await o.dialog.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(moved).toHaveAccessibleDescription(/^Nhập ngày\./);
});

test('no-show with a next appointment records both in one go, then shows the next one', async ({
  page,
}) => {
  const name = await book(page, '15/9', 'N2');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);

  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  await o.dialog.getByRole('textbox', { name: 'Ghi chú' }).fill('Gọi lại không nghe máy');
  await o.booking.check();
  await o.dialog.getByRole('textbox', { name: /^Ngày hẹn tiếp/ }).fill('1/10');
  await o.dialog.getByRole('textbox', { name: /^Giờ hẹn tiếp/ }).fill('9:00');
  await expect(o.dialog).toContainText('Tạo lịch hẹn mới 01/10/2026 09:00 · Dự kiến');
  // "Khi lưu" as mockup 6i: `dd/mm` this year, the status a label (`.badge`, drawn as the labels
  // of components.html 07: a fill, 4.5:1), the new day in bold.
  const onSave = o.dialog.getByRole('listitem');
  await expect(onSave.first()).toHaveText('15/09 → Không đến');
  const label = onSave.first().getByText('Không đến');
  expect(await label.evaluate((node) => getComputedStyle(node).backgroundColor)).toMatch(
    /^(rgb\(|color\(srgb [\d. ]+\)$)/,
  );
  expect(await lowestContrast(label)).toBeGreaterThanOrEqual(4.5);
  await expect(onSave.last().getByText('01/10/2026 09:00')).toHaveCSS('font-weight', '700');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả + tạo lịch' }).click();

  // The screen moves to the new appointment in the next month, as every other way of booking one
  // does (DR6-42).
  await expect(o.dialog).toHaveCount(0);
  const calendar = page.getByRole('region', { name: /^Lịch tháng/ });
  const day = page.getByRole('region', { name: /^Trong ngày/ });
  await expect(calendar.getByRole('heading')).toHaveText('Lịch tháng 10/2026');
  await expect(day.getByRole('heading', { level: 2 })).toHaveText('Trong ngày 01/10/2026');
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(
    `01/10/2026 09:00 · ${name}`,
  );
  await expect(detail(page)).toContainText('Dự kiến');

  // The old one has its outcome.
  await page.getByRole('button', { name: 'Kỳ trước' }).click();
  await calendar.getByRole('button', { name: /^15\/09\/2026:/ }).click();
  const old = day.getByRole('listitem').filter({ hasText: name }).filter({ hasText: 'Không đến' });
  await old.getByRole('button', { name }).click();
  await expect(detail(page)).toContainText('Không đến');
  await expect(detail(page)).toContainText('Gọi lại không nghe máy');
});

/** Books a meeting today for an N3 customer, met N3 → N2 (with `note` if given); returns the name. */
async function metToN2(page: Page, note?: string) {
  const name = await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  if (note !== undefined) await o.dialog.getByRole('textbox', { name: /^Ghi chú/ }).fill(note);
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);
  return name;
}

const editDialog = (page: Page) => page.getByRole('dialog', { name: 'Sửa kết quả cuộc gặp' });

test('the outcome of a meeting is edited, its details with it', async ({ page }) => {
  await metToN2(page);
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const dialog = editDialog(page);

  await expect(dialog.getByRole('textbox', { name: /^Việc tiếp theo/ })).toHaveValue(
    'Gửi bảng minh họa',
  );
  await expect(dialog.getByRole('radio', { name: 'N3 giữ nguyên' })).toBeVisible();
  await dialog.getByRole('radio', { name: 'N1', exact: true }).check();
  await expect(dialog).toContainText(`ngày ${TODAY} · tính RF`);
  await dialog
    .getByRole('combobox', { name: /^Trigger/ })
    .selectOption({ label: 'Hội thảo / sự kiện' });
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('N3 → N1 · RF');
  await expect(detail(page)).toContainText('Hội thảo / sự kiện');
});

// DR6-182 (Q5 (a)): a note of lines stays a box of lines whatever the status. A one-line field
// dropped the line breaks, and typing on saved the lines run together.
test('the note keeps its lines when 6f / 6c leave met (DR6-182)', async ({ page }) => {
  const shown = detail(page).getByRole('definition').filter({ hasText: 'Dòng một' });
  await metToN2(page, 'Dòng một\nDòng hai');
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const edit = editDialog(page);
  await edit.getByRole('radio', { name: 'Hủy', exact: true }).check();
  await edit.getByRole('textbox', { name: 'Ghi chú', exact: true }).press(endKey(page));
  await page.keyboard.type(' (sửa)');
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(shown).toHaveText(/^Dòng một\nDòng hai \(sửa\)$/);

  await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  const note = o.dialog.getByRole('textbox', { name: /^Ghi chú/ });
  // One line, not met: the one-line field of the mockup, Hủy or Không đến (Issue #1138).
  const tag = () => note.evaluate((field) => field.tagName);
  await o.status.getByRole('radio', { name: 'Hủy', exact: true }).check();
  await note.fill('Một dòng');
  expect(await tag()).toBe('INPUT');
  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  expect(await tag()).toBe('INPUT');
  await o.status.getByRole('radio', { name: 'Đã gặp' }).check();
  await note.fill('Dòng một\nDòng hai');
  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  await note.press(endKey(page));
  await page.keyboard.type(' gấp');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(shown).toHaveText(/^Dòng một\nDòng hai gấp$/);

  // 6f: a note of one line leaving met takes the one-line field too, Hủy or Không đến.
  await metToN2(page, 'Một dòng');
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const field = edit.getByRole('textbox', { name: /^Ghi chú/ });
  expect(await field.evaluate((element) => element.tagName)).toBe('TEXTAREA');
  for (const status of ['Hủy', 'Không đến']) {
    await edit.getByRole('radio', { name: status, exact: true }).check();
    expect(await field.evaluate((element) => element.tagName), status).toBe('INPUT');
  }
});

// Review of PR 1153: a note of lines stays a box while the dialog is open. Swapped back to a
// one-line field as its last line break went, the field lost the focus mid-typing.
test('deleting the last line break of a note keeps the typing in it (6c)', async ({ page }) => {
  await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  const note = o.dialog.getByRole('textbox', { name: /^Ghi chú/ });
  await note.fill('Dòng một\n');
  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  await note.press(endKey(page));
  await page.keyboard.press('Backspace');
  await page.keyboard.type(' gấp');
  await expect(note).toHaveValue('Dòng một gấp');
  await expect(note).toBeFocused();
});

// Review of PR 1475: a one-line field keeps the breaks it does not drop (VT, U+2028…), so pasting
// one into it leaves it a one-line field and the typing goes on in it.
test('pasting a VT or U+2028 into a one-line field keeps the typing in it (6c)', async ({
  page,
}) => {
  await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  const tag = (field: Locator) => field.evaluate((element) => element.tagName);
  await o.nextStep.click();
  await page.keyboard.insertText('Gọi lại\u2028gửi bảng');
  await page.keyboard.type(' sau');
  await expect(o.nextStep).toHaveValue('Gọi lại\u2028gửi bảng sau');
  await expect(o.nextStep).toBeFocused();
  expect(await tag(o.nextStep)).toBe('INPUT');

  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  const note = o.dialog.getByRole('textbox', { name: 'Ghi chú', exact: true });
  await note.click();
  await page.keyboard.insertText('KH bận\u000bgọi lại');
  await page.keyboard.type(' sau');
  await expect(note).toHaveValue('KH bận\u000bgọi lại sau');
  await expect(note).toBeFocused();
  expect(await tag(note)).toBe('INPUT');
});

// DR6-182, the part Issue 1138 left: text stored with lines — a lone CR in the note, LF in the
// next step and the trigger note — comes only from a backup edited by hand. 6f opens it in boxes of
// lines, as a one-line field drops CR and LF and editing would run the lines together.
test('6f opens text stored with lines, a lone CR too, in boxes of lines (DR6-182)', async ({
  page,
}) => {
  const name = await metToN2(page, 'Ghi chú sẽ sửa trong backup');
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Cài đặt', exact: true })
    .click();
  const backup = page.getByRole('region', { name: 'Xuất / nhập backup' });
  const download = page.waitForEvent('download');
  await backup.getByRole('button', { name: 'Xuất backup' }).click();
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8')) as {
    tables: Record<string, Record<string, unknown>[]>;
  };
  Object.assign(
    file.tables.appointments!.find((row) => row.note === 'Ghi chú sẽ sửa trong backup')!,
    {
      note: 'Dòng một\rDòng hai',
      next_step: 'Gọi lại\nGửi bảng',
      trigger_note: 'Hội thảo\ntháng 9',
    },
  );
  await backup.getByLabel('Nhập backup').setInputFiles({
    name: 'lines.p2cbackup',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page
    .getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' })
    .getByRole('button', { name: 'Thay dữ liệu', exact: true })
    .click();
  await expect(backup.getByRole('status')).toContainText('Đã nhập backup xuất lúc');

  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Lịch hẹn', exact: true })
    .click();
  await page
    .getByRole('region', { name: `Trong ngày ${TODAY}` })
    .getByRole('listitem')
    .filter({ hasText: 'Đã gặp' })
    .getByRole('button', { name })
    .click();
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const edit = editDialog(page);
  const tag = (field: Locator) => field.evaluate((element) => element.tagName);
  const nextStep = edit.getByRole('textbox', { name: /^Việc tiếp theo/ });
  await expect(nextStep).toHaveValue('Gọi lại\nGửi bảng');
  expect(await tag(nextStep)).toBe('TEXTAREA');
  expect(await tag(edit.getByRole('textbox', { name: /^Mô tả trigger/ }))).toBe('TEXTAREA');
  await edit.getByRole('radio', { name: 'Hủy', exact: true }).check();
  const note = edit.getByRole('textbox', { name: 'Ghi chú', exact: true });
  expect(await tag(note)).toBe('TEXTAREA');
  await note.press(endKey(page));
  await page.keyboard.type(' (sửa)');
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(detail(page).getByRole('definition').filter({ hasText: 'Dòng một' })).toHaveText(
    /^Dòng một\nDòng hai \(sửa\)$/,
  );
  await expect(detail(page)).toContainText('Hội thảo');
});

// DR6-189: 6c is taller than the window, Lưu at its foot and the refusal at its top. The refusal
// comes into view and takes the focus; text the database cannot store says which field.
test('a refused save of 6c is said in view, naming the field (DR6-189)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await o.nextStep.fill('Gửi bảng\u0000minh họa');
  await o.booking.check();
  await o.dialog.getByRole('textbox', { name: /^Ngày hẹn tiếp/ }).fill('1/10');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả + tạo lịch' }).click();
  const alert = o.dialog.getByRole('alert');
  await expect(alert).toHaveText(
    'Ô "Việc tiếp theo" có ký tự không lưu được (ký tự NUL hoặc ký tự hỏng khi dán): xóa ký tự đó rồi lưu lại.',
  );
  await expect(alert).toBeInViewport();
  await expect(alert).toBeFocused();
  // Saved again from the foot, nothing changed: the same refusal comes into view and takes the
  // focus again (T-584).
  await o.dialog.getByRole('textbox', { name: /^Ngày hẹn tiếp/ }).hover();
  await page.mouse.wheel(0, 2_000);
  await expect(alert).not.toBeInViewport();
  await o.dialog.getByRole('button', { name: 'Lưu kết quả + tạo lịch' }).press('Enter');
  await expect(alert).toBeInViewport();
  await expect(alert).toBeFocused();
  // Fixed, it saves.
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả + tạo lịch' }).click();
  await expect(o.dialog).toHaveCount(0);
});

// DR6-193: the next day of 6c offers next year as 6b, 6e and 6h do (ADR-0007 W8), and a day moved
// into another year says which.
test('on 31/12, 6c offers next year for 5/1 and the move says its year (DR6-193)', async ({
  page,
}) => {
  await book(page, '31/12', 'N3');
  await toNewYearsEve(page);
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  await o.booking.check();
  const nextDay = o.dialog.getByRole('textbox', { name: /^Ngày hẹn tiếp/ });
  await nextDay.fill('5/1');
  await o.dialog.getByRole('button', { name: 'Dùng 05/01/2027' }).click();
  await expect(nextDay).toHaveValue('05/01/2027');

  await o.status.getByRole('radio', { name: 'Dời lịch' }).check();
  await o.dialog.getByRole('textbox', { name: /^Ngày mới/ }).fill('05/01/2027');
  // A lịch of today of a customer in N3 leaves the Forecast (mockup forecast.html #dialogs).
  await expect(o.dialog.getByRole('listitem').first()).toHaveText(
    '31/12 → Dời lịch (giữ lại trong lịch sử, không tính gặp, rời khỏi Forecast)',
  );
  await o.dialog.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(o.dialog).toHaveCount(0);
  await detail(page).getByRole('button', { name: '31/12/2026' }).click();
  await expect(detail(page)).toContainText('Dời sang 05/01/2027');
});

test('once the customer moved on, status, day and stage after are locked and delete too (D7)', async ({
  page,
}) => {
  const name = await metToN2(page);
  await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await expect(page.getByRole('region', { name })).toBeVisible();
  await page.getByRole('button', { name: 'Chuyển nhóm' }).click();
  const change = page.getByRole('dialog', { name: /^Chuyển nhóm · / });
  await change.getByRole('radio', { name: 'N1', exact: true }).check();
  await change.getByRole('button', { name: 'Chuyển nhóm' }).click();
  await expect(change).toBeHidden();

  await page.goto('/#/appointments');
  await page
    .getByRole('region', { name: /^Trong ngày/ })
    .getByRole('button', { name })
    .click();
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const dialog = editDialog(page);

  await expect(dialog).toContainText('Khóa 3 ô: trạng thái, ngày cuộc hẹn, nhóm sau cuộc gặp');
  await expect(dialog.getByRole('link', { name: 'Chuyển nhóm tay ở Hồ sơ KH' })).toBeVisible();
  await expect(dialog.getByRole('radiogroup', { name: 'Trạng thái' })).toHaveCount(0);
  await expect(dialog.getByRole('textbox', { name: /^Ngày cuộc hẹn/ })).toHaveCount(0);
  await expect(dialog.getByRole('radiogroup', { name: 'Nhóm sau cuộc gặp' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Xóa lịch hẹn' })).toBeDisabled();
  await expect(dialog).toContainText('Xóa cũng bị chặn');

  // The other fields, the reviewer among them, still change.
  await expectReviewerChoices(dialog);
  await dialog.getByRole('textbox', { name: /^Việc tiếp theo/ }).fill('Gặp cùng TL');
  await dialog.getByRole('combobox', { name: /^Người đánh giá/ }).selectOption({ index: 1 });
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('N3 → N2 · RF');
});

test('a meeting recorded late keeps the stage of its day once the customer moved on (T-232)', async ({
  page,
}) => {
  // Booked yesterday; the seed records nothing on the anchor day, so N3 is the stage of 14/09.
  const name = await book(page, '14/9', 'N3');
  await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await page.getByRole('button', { name: 'Chuyển nhóm' }).click();
  const change = page.getByRole('dialog', { name: /^Chuyển nhóm · / });
  await change.getByRole('radio', { name: 'N2', exact: true }).check();
  await change.getByRole('button', { name: 'Chuyển nhóm' }).click();
  await expect(change).toBeHidden();

  await page.goto('/#/appointments');
  await page
    .getByRole('region', { name: /^Lịch tháng/ })
    .getByRole('button', { name: /^14\/09\/2026:/ })
    .click();
  await page
    .getByRole('region', { name: /^Trong ngày/ })
    .getByRole('button', { name })
    .click();
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);

  // N2 now, N3 on 14/09: no choice the save would refuse, no move that would not happen (DR6-04).
  await expect(o.stageAfter).toHaveCount(0);
  await expect(o.dialog).toContainText('Nhóm sau cuộc gặp khóa ở nhóm của KH ngày 14/09/2026');
  await expect(o.dialog).toContainText(`Nhóm của KH đã đổi tiếp sau cuộc gặp này, ngày ${TODAY}:`);
  await expect(o.dialog.getByRole('link', { name: 'Chuyển nhóm tay ở Hồ sơ KH' })).toBeVisible();
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();

  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Đã gặp');
  await expect(detail(page)).toContainText('Giữ N3');
  await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await expect(
    page.getByRole('region', { name }).getByText('N2', { exact: true }).first(),
  ).toBeVisible();
});

test('a meeting held before the customer was entered keeps the stage it was created in (DR-43)', async ({
  page,
}) => {
  const name = 'Gặp Trước Khi Nhập';
  await page.goto('/#/customers');
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const create = page.getByRole('dialog', { name: 'Khách hàng mới' });
  await create.getByRole('textbox', { name: 'Họ tên' }).fill(name);
  await create.getByRole('combobox', { name: 'RM phụ trách' }).selectOption({ index: 1 });
  await create
    .getByRole('radiogroup', { name: 'Nhóm ban đầu' })
    .getByRole('radio', { name: 'N3', exact: true })
    .check();
  await create.getByRole('button', { name: 'Lưu KH' }).click();
  await expect(create).toBeHidden();

  // Created today, met on 10/09 and recorded now.
  await page.goto('/#/appointments');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog');
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill(name);
  await booking.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('10/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toHaveCount(0);
  await expect(detail(page).getByRole('heading', { level: 2 })).toContainText(name);
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);

  // N3 on 10/09 too; a move would come before the creation (D10), so none is offered.
  await expect(o.stageAfter).toHaveCount(0);
  await expect(o.dialog).toContainText('Nhóm sau cuộc gặp khóa ở nhóm của KH ngày 10/09/2026');
  await expect(o.dialog).not.toContainText('đã đổi tiếp sau cuộc gặp này');
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();

  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Đã gặp');
  await expect(detail(page)).toContainText('Giữ N3');
});

test('a meeting moved to a day before another change says its move goes, then takes it back (DR6-70)', async ({
  page,
}) => {
  // An N4 customer moved to N3 by hand today, then met today N3 → N2.
  const name = await book(page, '15/9', 'N4');
  const profile = await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).getAttribute('href');
  await page.goto(`/${profile}`);
  await page.getByRole('button', { name: 'Chuyển nhóm' }).click();
  const change = page.getByRole('dialog', { name: /^Chuyển nhóm · / });
  await change.getByRole('radio', { name: 'N3', exact: true }).check();
  await change.getByRole('button', { name: 'Chuyển nhóm' }).click();
  await expect(change).toBeHidden();
  await page.goto('/#/appointments');
  await page
    .getByRole('region', { name: /^Trong ngày/ })
    .getByRole('button', { name })
    .click();
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('N3 → N2 · RF');

  // Typed in on the wrong day: 14/09 comes before the change by hand, so the stage after holds at
  // N4 and the meeting's own move goes — said before the save, as the delete dialog says it (6g).
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const dialog = editDialog(page);
  const onSave = dialog.getByRole('note').filter({ hasText: 'Khi lưu' });
  await expect(onSave).toHaveCount(0);
  await dialog.getByRole('textbox', { name: /^Ngày cuộc hẹn/ }).fill('14/9');
  await expect(dialog).toContainText('Nhóm sau cuộc gặp khóa ở nhóm của KH ngày 14/09/2026');
  await expect(onSave).toContainText('N2 → về N3 (hủy chuyển nhóm 15/09)');
  await expect(onSave).toContainText('bớt 1 (N3 → N2 tính RF)');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  // As said: met on 14/09 keeping N4, no move of its own left, the customer back in N3.
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(`14/09/2026 · ${name}`);
  await expect(detail(page)).toContainText('Giữ N4');
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  await expect(dialog).not.toContainText('N3 → N2');
  await expect(onSave).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).last().click();
  await page.goto(`/${profile}`);
  const region = page.getByRole('region', { name });
  await expect(region.getByText('N3', { exact: true }).first()).toBeVisible();
  // RF "bớt 1", as the dialog said: the move by hand counts none, and the meeting's is gone.
  const timeline = page.getByRole('region', { name: 'Dòng thời gian' });
  await expect(timeline).toContainText('chuyển tay · không tính RF');
  await expect(timeline).not.toContainText('tính 1 RF');
});

// DR6-91, E19: a meeting that kept the stage, then a change by hand the same day. 6f starts from the
// stage the meeting kept, so no move of its own is made up out of the stage the change ended in
// (DR6-128: the call of `editedDay` by the dialog, which its unit test does not reach).
test('a meeting that kept the stage, then a change by hand the same day: 6f holds the stage kept (E19)', async ({
  page,
}) => {
  const name = await book(page, '15/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.stageAfter.getByRole('radio', { name: 'N3 giữ nguyên', exact: true }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Giữ N3');

  const profile = await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).getAttribute('href');
  await page.goto(`/${profile}`);
  await page.getByRole('button', { name: 'Chuyển nhóm' }).click();
  const change = page.getByRole('dialog', { name: /^Chuyển nhóm · / });
  await change.getByRole('radio', { name: 'N2', exact: true }).check();
  await change.getByRole('button', { name: 'Chuyển nhóm' }).click();
  await expect(change).toBeHidden();

  await page.goto('/#/appointments');
  await page
    .getByRole('region', { name: /^Trong ngày/ })
    .getByRole('button', { name })
    .click();
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const dialog = editDialog(page);

  // The stage after stays N3, locked, and the change by hand is named under it...
  await expect(dialog).toContainText(`Nhóm sau cuộc gặp khóa ở nhóm của KH ngày ${TODAY}`);
  await expect(dialog).toContainText(`Nhóm của KH đã đổi tiếp sau cuộc gặp này, ngày ${TODAY}:`);
  await expect(dialog.getByRole('radiogroup', { name: 'Nhóm sau cuộc gặp' })).toHaveCount(0);
  // The badge right after the "Nhóm sau cuộc gặp" label is the stage held, N3 (Issue #725).
  await expect(dialog).toContainText('Nhóm sau cuộc gặpN3 🔒');
  // ... and there is no move from the N2 the day ended in to the N3 the meeting kept.
  await expect(dialog).not.toContainText('không tính RF');
  await expect(dialog.getByRole('note').filter({ hasText: 'Khi lưu' })).toHaveCount(0);

  // Saved as it is, nothing changes: met keeping N3, the customer still in N2.
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Giữ N3');
  await page.goto(`/${profile}`);
  await expect(
    page.getByRole('region', { name }).getByText('N2', { exact: true }).first(),
  ).toBeVisible();
});

// #163, mockups 6a / 6h: the history of a new appointment shows each move as two stage badges; the
// next appointment, filled in from one, shows none. #165: the profile's card marks the RF.
test('6a shows the moves of its history as stage badges, 6h no history; the card marks the RF', async ({
  page,
}) => {
  await metToN2(page);
  await detail(page).getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' }).click();
  const next = page.getByRole('dialog', { name: 'Lịch hẹn tiếp theo' });
  await expect(next.getByRole('textbox', { name: /^Ngày/ })).toBeVisible();
  await expect(next.getByRole('region', { name: 'Các lần hẹn trước' })).toHaveCount(0);
  await next.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(next).toHaveCount(0);

  await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).click();
  const card = page.getByRole('region', { name: 'Lịch hẹn', exact: true });
  const row = card.getByRole('row').filter({ hasText: '15/09' }).filter({ hasText: 'RF' });
  await expect(row).toContainText('N3 → N2 · RF');
  expect(await color(row.getByText('RF', { exact: true }))).toBe(ACCENT);

  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const history = page
    .getByRole('dialog', { name: 'Lịch hẹn mới' })
    .getByRole('region', { name: 'Các lần hẹn trước' });
  // At most the five latest, newest first.
  expect(await history.getByRole('listitem').count()).toBeLessThanOrEqual(5);
  const met = history
    .getByRole('listitem')
    .filter({ hasText: '15/09' })
    .filter({ hasText: 'Đã gặp' });
  expect(await color(met.getByText('N3', { exact: true }))).toBe(N3_COLOR);
  expect(await color(met.getByText('N2', { exact: true }))).toBe(N2_COLOR);
  // As the mockup's rows: no RF mark there.
  await expect(met).not.toContainText('RF');
});

// Review of PR 693: a save that shows another appointment moves the focus to its heading, read out,
// not to the button of the same name the new appointment has where the old one's was (DR6-83).
test('by the keyboard, rescheduling leaves the focus on the heading of the new appointment', async ({
  page,
}) => {
  const name = await book(page, '20/9', 'N3');
  const heading = detail(page).getByRole('heading', { level: 2 });
  await detail(page).getByRole('button', { name: 'Dời lịch' }).press('Enter');
  const move = page.getByRole('dialog', { name: 'Dời lịch' });
  await move.getByRole('textbox', { name: /^Ngày mới/ }).fill('22/9');
  await move.getByRole('button', { name: 'Dời lịch' }).press('Enter');

  await expect(move).toHaveCount(0);
  await expect(heading).toHaveText(`22/09/2026 · ${name}`);
  await expect(heading).toBeFocused();
});

test('deleting the meeting that moved the customer takes the move back (6g)', async ({ page }) => {
  const name = await metToN2(page);
  const profile = await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).getAttribute('href');
  await expect(detail(page).getByRole('button', { name: 'Xóa', exact: true })).toHaveCount(0);
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  await editDialog(page).getByRole('button', { name: 'Xóa lịch hẹn' }).click();
  const confirm = page.getByRole('dialog', { name: `Xóa lịch hẹn ${TODAY}?` });

  await expect(confirm).toContainText('Cuộc gặp này đã chuyển nhóm KH');
  await expect(confirm).toContainText('(hủy chuyển nhóm 15/09)');
  await expect(confirm).toContainText('bớt 1 (N3 → N2 tính RF)');
  await confirm.getByRole('button', { name: 'Xóa lịch hẹn' }).click();

  await expect(confirm).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(detail(page)).toContainText('Chọn một lịch hẹn');
  await page.goto(`/${profile}`);
  const region = page.getByRole('region', { name });
  await expect(region.getByText('N3', { exact: true }).first()).toBeVisible();
});

// DR6-83: the button that opened the dialog goes with the save; the focus lands on the detail, not
// on the page. Escape keeps the button, and the focus goes back to it as before.
test('by the keyboard, saving 6c, 6h and 6g leaves the focus on the detail (DR6-83)', async ({
  page,
}) => {
  const name = await book(page, '15/9', 'N3');
  const heading = detail(page).getByRole('heading', { level: 2 });
  const record = detail(page).getByRole('button', { name: 'Ghi kết quả' });
  const o = outcome(page);
  await record.press('Enter');
  await page.keyboard.press('Escape');
  await expect(o.dialog).toHaveCount(0);
  await expect(record).toBeFocused();

  // 6c: met, so "Ghi kết quả" goes.
  await record.press('Enter');
  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).press('Enter');
  await expect(o.dialog).toHaveCount(0);
  await expect(record).toHaveCount(0);
  await expect(heading).toContainText(name);
  await expect(heading).toBeFocused();

  // 6h: the next one is tomorrow, which offers no next of its own yet.
  const next = detail(page).getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' });
  await next.press('Enter');
  const form = page.getByRole('dialog', { name: 'Lịch hẹn tiếp theo' });
  await form.getByRole('textbox', { name: /^Ngày/ }).fill('16/9');
  await form.getByRole('button', { name: 'Tạo lịch hẹn' }).press('Enter');
  await expect(form).toHaveCount(0);
  await expect(heading).toContainText(`16/09/2026 · ${name}`);
  await expect(next).toHaveCount(0);
  await expect(heading).toBeFocused();

  // 6g: the appointment leaves the detail, which says to pick one. Scrolled down to the lists, the
  // page stays put: the emptied detail keeps its place under the top bar.
  await page.evaluate(() => window.scrollTo(0, 300));
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(0);
  await detail(page).getByRole('button', { name: 'Xóa', exact: true }).press('Enter');
  const confirm = page.getByRole('dialog', { name: 'Xóa lịch hẹn 16/09/2026?' });
  await confirm.getByRole('button', { name: 'Xóa lịch hẹn' }).press('Enter');
  await expect(confirm).toHaveCount(0);
  await expect(detail(page)).toContainText('Chọn một lịch hẹn');
  await expect(detail(page)).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  await expect(detail(page)).toBeInViewport();
});

// DR6-83: 6g opened from 6f swaps one dialog for the other; the met appointment leaves the detail.
test('by the keyboard, deleting from 6f leaves the focus on the detail (DR6-83)', async ({
  page,
}) => {
  await metToN2(page);
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).press('Enter');
  await editDialog(page).getByRole('button', { name: 'Xóa lịch hẹn' }).press('Enter');
  const confirm = page.getByRole('dialog', { name: `Xóa lịch hẹn ${TODAY}?` });
  await confirm.getByRole('button', { name: 'Xóa lịch hẹn' }).press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(detail(page)).toContainText('Chọn một lịch hẹn');
  await expect(detail(page)).toBeFocused();
});

const MINUTE = 60_000;

/** Books a 31/12 appointment for an N3 customer, cancelled ahead of its day; then 23:58 that day. */
async function cancelledOnNewYearsEve(page: Page) {
  const name = await book(page, '31/12', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await o.status.getByRole('radio', { name: 'Hủy', exact: true }).check();
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);
  await toNewYearsEve(page);
  return name;
}

// DR6-38: a day the dialog filled in as dd/mm reads in the year it opened in (R38c, R38d).
test('an outcome edited across New Year keeps the day it showed (6f)', async ({ page }) => {
  const name = await cancelledOnNewYearsEve(page);
  await detail(page).getByRole('button', { name: 'Sửa kết quả' }).click();
  const dialog = editDialog(page);
  await expect(dialog.getByRole('textbox', { name: /^Ngày cuộc hẹn/ })).toHaveValue('31/12');

  await page.clock.fastForward(3 * MINUTE);
  await dialog.getByRole('textbox', { name: 'Ghi chú' }).fill('KH đón giao thừa ở quê');
  await expect(dialog).toContainText('31/12/2026 · đã qua 1 ngày');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(`31/12/2026 · ${name}`);
});

test('the next appointment filled in on 31/12 is past once New Year comes (6h)', async ({
  page,
}) => {
  await cancelledOnNewYearsEve(page);
  await detail(page).getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lịch hẹn tiếp theo' });
  await expect(dialog.getByRole('textbox', { name: /^Ngày/ })).toHaveValue('31/12');
  await expect(dialog).toContainText('31/12/2026 · hôm nay');

  await page.clock.fastForward(3 * MINUTE);
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toContainText(
    '31/12/2026 đã qua. Lịch mới phải từ hôm nay (01/01/2027) trở đi.',
  );
  await expect(dialog).toBeVisible();
});

// ADR-0007 appendix "Ngày nhanh đầu năm" (Owner 23/10/2026; 6e, 6h: 25/10/2026, review of PR 824).
test('early in the year a day not yet come offers last year where a day past can be kept', async ({
  page,
}) => {
  await book(page, '31/12', 'N3');
  await toNewYearsEve(page);
  await page.clock.fastForward((24 * 60 + 3) * MINUTE); // 02/01/2027
  const offer = '28/12/2027 còn 360 ngày nữa. Ý anh là 28/12/2026?';

  // 6e before "Nhập bù" is ticked: the day last year is past, so the box shows; the RM ticks it.
  await detail(page).getByRole('button', { name: 'Dời lịch' }).click();
  const moving = page.getByRole('dialog', { name: 'Dời lịch' });
  await moving.getByRole('textbox', { name: /^Ngày mới/ }).fill('28/12');
  await expect(moving).toContainText(offer);
  await moving.getByRole('button', { name: 'Dùng 28/12/2026' }).click();
  await expect(moving.getByRole('textbox', { name: /^Ngày mới/ })).toHaveValue('28/12/2026');
  await expect(moving).toContainText(
    '28/12/2026 đã qua. Ngày dời phải từ hôm nay (02/01/2027) trở đi; ngày đã qua chỉ dùng để nhập bù.',
  );
  await expect(moving.getByRole('checkbox', { name: /^Nhập bù/ })).not.toBeChecked();
  await moving.getByRole('button', { name: 'Hủy', exact: true }).last().click();

  // 6h takes no day past: no last year.
  await detail(page).getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' }).click();
  const next = page.getByRole('dialog', { name: 'Lịch hẹn tiếp theo' });
  await next.getByRole('textbox', { name: /^Ngày/ }).fill('28/12');
  await expect(next).toContainText('28/12/2027 · 360 ngày nữa');
  await expect(next).not.toContainText('Ý anh là');
  await next.getByRole('button', { name: 'Hủy', exact: true }).last().click();

  // 6b: kept as typed, it is this year's.
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const create = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await create.getByRole('textbox', { name: /^Ngày/ }).fill('28/12');
  await expect(create).toContainText(offer);
  await expect(create).toContainText('App không tự đổi năm. Giữ nguyên là lịch hẹn năm nay.');
  await create.getByRole('button', { name: 'Dùng 28/12/2026' }).click();
  await expect(create).toContainText('28/12/2026 · đã qua 5 ngày');
});

test('a day not yet come only reschedules or cancels; rescheduling moves it', async ({ page }) => {
  const name = await book(page, '30/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);

  await expect(o.status.getByRole('radio', { name: 'Đã gặp' })).toBeDisabled();
  await expect(o.status.getByRole('radio', { name: 'Không đến' })).toBeDisabled();
  await expect(o.dialog).toContainText('Lịch chưa tới ngày');

  await o.status.getByRole('radio', { name: 'Dời lịch' }).check();
  await o.dialog.getByRole('textbox', { name: /^Ngày mới/ }).fill('2/10');
  await o.dialog.getByRole('textbox', { name: /^Lý do dời/ }).fill('KH đi công tác');
  await o.dialog.getByRole('button', { name: 'Dời lịch' }).click();

  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(`02/10/2026 · ${name}`);
  await expect(detail(page).getByRole('button', { name: '30/09/2026' })).toBeVisible();

  await detail(page).getByRole('button', { name: '30/09/2026' }).click();
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText(`30/09/2026 · ${name}`);
  await expect(detail(page).getByRole('button', { name: 'Xóa', exact: true })).toHaveCount(0);
});

// F-13: a day not yet come opens with no status picked; saving says so and keeps the dialog.
test('saving with no status picked asks for one, by click or Enter', async ({ page }) => {
  await book(page, '30/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await expect(o.status.getByRole('radio', { checked: true })).toHaveCount(0);

  await o.status.getByRole('radio', { name: 'Dời lịch' }).focus();
  await page.keyboard.press('Enter');
  await expect(o.dialog.getByRole('alert')).toHaveText('Chọn trạng thái.');
  await expect(o.dialog).toBeVisible();

  await o.dialog.getByRole('button', { name: 'Hủy', exact: true }).last().click();
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  await expect(o.dialog.getByRole('alert')).toHaveCount(0);
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog.getByRole('alert')).toHaveText('Chọn trạng thái.');
  await expect(o.dialog).toBeVisible();

  // Picking one clears the error.
  await o.status.getByRole('radio', { name: 'Dời lịch' }).check();
  await expect(o.dialog.getByRole('alert')).toHaveCount(0);
});

test('a planned appointment booked by mistake is deleted, the stage kept (D4)', async ({
  page,
}) => {
  const name = await book(page, '28/9', 'N3');
  const profile = await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).getAttribute('href');
  const listed = page
    .getByRole('table', { name: 'Danh sách lịch hẹn' })
    .getByRole('row')
    .filter({ hasText: name })
    .filter({ hasText: '28/09/2026' });
  await expect(listed).toHaveCount(1);

  await detail(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Xóa lịch hẹn 28/09/2026?' });
  await expect(confirm).toContainText(`${name} · Dự kiến`);
  await expect(confirm).toContainText('Cuộc hẹn này không đổi nhóm KH');
  await expect(confirm.getByRole('definition')).toHaveText([
    'không đổi',
    'không đổi',
    'giữ nguyên',
  ]);

  await confirm.getByRole('button', { name: 'Hủy' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(listed).toHaveCount(1);
  await expect(detail(page).getByRole('heading', { level: 2 })).toContainText(name);

  await detail(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  await confirm.getByRole('button', { name: 'Xóa lịch hẹn' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(listed).toHaveCount(0);
  await expect(detail(page)).toContainText('Chọn một lịch hẹn');

  await page.goto(`/${profile}`);
  const region = page.getByRole('region', { name });
  await expect(region.getByText('N3', { exact: true }).first()).toBeVisible();
  const card = page.getByRole('region', { name: 'Lịch hẹn', exact: true });
  await expect(card).toBeVisible();
  await expect(card).not.toContainText('28/09/2026');
});

test('a KYC note from the meeting opens over the outcome, filled from it (6c → 7a)', async ({
  page,
}) => {
  const name = await book(page, '10/9', 'N3');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  const link = o.dialog.getByRole('button', { name: '+ Ghi chú KYC từ cuộc gặp này' });
  await expect(link).toBeVisible();
  await o.status.getByRole('radio', { name: 'Không đến' }).check();
  await expect(link).toHaveCount(0);
  await o.status.getByRole('radio', { name: 'Đã gặp' }).check();

  await o.stageAfter.getByRole('radio', { name: 'N2', exact: true }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  const note = o.dialog.getByRole('textbox', { name: 'Ghi chú cuộc gặp' });
  await note.fill('KH vừa có con thứ hai.');
  await link.click();

  const kyc = page.getByRole('dialog', { name: `Ghi chú KYC · ${name}` });
  const text = kyc.getByRole('textbox', { name: 'Ghi chú' });
  await expect(text).toHaveValue('KH vừa có con thứ hai.');
  await expect(kyc.getByRole('textbox', { name: /^Ngày ghi nhận/ })).toHaveValue('10/09/2026');

  // Cancelling saves nothing and leaves the outcome as typed.
  await kyc.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(kyc).toHaveCount(0);
  await expect(note).toHaveValue('KH vừa có con thứ hai.');

  await link.click();
  await text.fill('Có con thứ hai, tháng 8.');
  await kyc.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(kyc).toHaveCount(0);
  await expect(note).toHaveValue('KH vừa có con thứ hai.');
  await expect(o.stageAfter.getByRole('radio', { name: 'N2', exact: true })).toBeChecked();
  await expect(o.nextStep).toHaveValue('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);

  await detail(page).getByRole('link', { name: 'Hồ sơ KH →' }).click();
  await expect(page.getByRole('region', { name })).toBeVisible();
  const timeline = page.getByRole('region', { name: 'Dòng thời gian' }).getByRole('listitem');
  await expect(timeline.filter({ hasText: /^10\/09\/2026Ghi chú KYC/ })).toHaveText(
    '10/09/2026Ghi chú KYCAI trích xuấtCó con thứ hai, tháng 8.',
  );

  // From the profile the note still opens empty, dated today.
  await page.getByRole('button', { name: '+ Ghi chú KYC' }).click();
  const fromProfile = page.getByRole('dialog', { name: `Ghi chú KYC · ${name}` });
  await expect(fromProfile.getByRole('textbox', { name: 'Ghi chú' })).toHaveValue('');
  await expect(fromProfile.getByRole('textbox', { name: /^Ngày ghi nhận/ })).toHaveValue(TODAY);
});

// D3 (golden D `forecast.md` mục 4 điểm 1; T-536): 6c opens with the number of the appointment, so
// recording the meeting no longer wipes it.
test('the outcome opens with the case size of the appointment, which keeps its day when saved untouched', async ({
  page,
}) => {
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog');
  const size = booking.getByRole('textbox', { name: /^Case size/ });
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  const match = booking
    .getByRole('list', { name: 'KH khớp' })
    .getByRole('button')
    .filter({ hasText: /N3$/ })
    .first();
  // The match reads name, code, stage: the code finds the customer again below.
  const name = (await match.locator('b').textContent()) ?? '';
  const code = ((await match.textContent()) ?? '').slice(name.length, -2);
  await match.click();
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('15/9');
  await size.fill('45 tr');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toHaveCount(0);

  // The next day: a number saved anew would read as entered on 16/09.
  await page.clock.fastForward('24:00:00');
  await detail(page).getByRole('button', { name: 'Ghi kết quả' }).click();
  const o = outcome(page);
  await expect(o.caseSize).toHaveValue('45,000,000 VNĐ');
  await o.stageAfter.getByRole('radio', { name: /giữ nguyên$/ }).check();
  await o.nextStep.fill('Gửi bảng minh họa');
  await o.dialog.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(o.dialog).toHaveCount(0);
  await expect(detail(page)).toContainText('Đã gặp');

  // The number and its day are those of the booking still: the next booking opens with them.
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill(code);
  await booking.getByRole('list', { name: 'KH khớp' }).getByRole('button').click();
  await expect(size).toHaveValue('45,000,000 VNĐ');
  await expect(size).toHaveAccessibleDescription(
    /^VNĐ 45,000,000 VNĐ \(45 tr\) · điền sẵn số gần nhất của KH \(nhập 15\/09\/2026\); sửa được/,
  );
});
