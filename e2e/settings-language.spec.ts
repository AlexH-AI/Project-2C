import { expect, test, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  gotoDemo,
  isVietnamese,
  panelOf,
  readFit,
  tabKey,
  useOpenCode,
  vietnameseTextOn,
} from './support';

// Settings → Ngôn ngữ / Language (G-16b; mockup ngon-ngu-tien-te.html #settings, #states): a card
// changes the language at once, by a reload; what a reload would drop, or a save that failed, stops
// it and is said.

const NAME = 'Ngôn ngữ / Language';
const sections = (page: Page) =>
  page.getByRole('navigation', { name: /^(Mục cài đặt|Settings sections)$/ }).getByRole('button');
const cards = (page: Page) => page.getByRole('radiogroup', { name: NAME });
const card = (page: Page, name: 'Tiếng Việt' | 'English') =>
  cards(page).getByRole('radio', { name: new RegExp(`^${name}`) });
const refused = (page: Page) =>
  page.getByRole('alert').filter({ hasText: /Chưa đổi được ngôn ngữ|Could not switch language/ });

const openLanguage = async (page: Page) => {
  await page.getByRole('link', { name: /^(Cài đặt|Settings)$/ }).click();
  await sections(page).filter({ hasText: NAME }).click();
  await expect(cards(page)).toBeVisible();
};

/** Marks the page as loaded now: a reload drops the mark. */
const markLoad = (page: Page) =>
  page.evaluate(() => void ((window as { sameLoad?: boolean }).sameLoad = true));
const sameLoad = (page: Page) =>
  page.evaluate(() => (window as { sameLoad?: boolean }).sameLoad === true);

async function expectLanguage(page: Page, lang: 'vi' | 'en') {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    lang === 'en' ? 'Settings' : 'Cài đặt',
  );
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(
    page.getByRole('link', { name: lang === 'en' ? 'Overview' : 'Tổng quan' }),
  ).toBeVisible();
}

test('on VND data a click changes the language at once, kept for the next start, and back', async ({
  page,
}) => {
  await page.goto('/#/settings');
  await expect(sections(page)).toHaveText([NAME, 'Dữ liệu', 'AI', 'Thùng rác']);
  // Cài đặt still opens on Dữ liệu.
  await expect(sections(page).nth(1)).toHaveAttribute('aria-current', 'page');
  await openLanguage(page);
  await expect(card(page, 'Tiếng Việt')).toBeChecked();
  await expect(cards(page)).toContainText('đang dùng');
  await expect(page.getByText('Tiền tệ của dữ liệu: VNĐ')).toBeVisible();

  // The language in use picked again changes nothing.
  await markLoad(page);
  await card(page, 'Tiếng Việt').click();
  expect(await sameLoad(page)).toBe(true);

  await card(page, 'English').click();
  // Back on the section, in English; the money still in VNĐ.
  await expectLanguage(page, 'en');
  expect(await sameLoad(page)).toBe(false);
  await expect(card(page, 'English')).toBeChecked();
  await expect(page.getByText('Currency of this data: VNĐ')).toBeVisible();
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('main')).toContainText(/\d VNĐ/);

  // The app opened again.
  await page.goto('about:blank');
  await page.goto('/#/settings/language');
  await expectLanguage(page, 'en');
  await card(page, 'Tiếng Việt').click();
  await expectLanguage(page, 'vi');
  await expect(card(page, 'Tiếng Việt')).toBeChecked();
});

test('on USD data Vietnamese stays in place, off, and says why: no click nor key changes it', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/settings/language');
  const vietnamese = card(page, 'Tiếng Việt');
  await expect(vietnamese).toHaveAttribute('aria-disabled', 'true');
  await expect(vietnamese).toHaveAccessibleDescription(
    'Vietnamese is available only with VNĐ. This data uses USD.',
  );
  await markLoad(page);
  await vietnamese.click({ force: true });
  await expect(card(page, 'English')).toBeChecked();
  // The keys reach it, so its reason is read, and leave English picked.
  await card(page, 'English').focus();
  for (const key of ['ArrowLeft', 'Space']) {
    await page.keyboard.press(key);
    await expect(vietnamese).toBeFocused();
    await expect(card(page, 'English')).toBeChecked();
  }
  await expectLanguage(page, 'en');
  expect(await sameLoad(page)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('p2c.language'))).toBeNull();
});

test('the section by the keyboard, all in English but its name and "Tiếng Việt", in the smallest window', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await gotoDemo(page, 'VND', '#/settings');
  await sections(page).first().focus();
  await page.keyboard.press('Enter');
  // Past the other three sections, into the group: one stop, on the language in use.
  for (let step = 0; step < 4; step++) await page.keyboard.press(tabKey(page));
  await expect(card(page, 'Tiếng Việt')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expectLanguage(page, 'en');

  // Those two are marked as Vietnamese; "VNĐ" is the currency in both languages (ADR-0018 §2).
  const shown = (await vietnameseTextOn(page)).map(({ text }) => text);
  expect(shown.filter((text) => isVietnamese(text.replaceAll('VNĐ', '')))).toEqual([]);
  await expect(page.getByRole('main').locator('[lang="vi"]')).toHaveText([
    'Ngôn ngữ',
    'Ngôn ngữ',
    'Tiếng Việt',
  ]);
  const found: Record<string, string[]> = {};
  await readFit(page, found, NAME, page.getByRole('main'), () => Promise.resolve([]));
  expect(found).toEqual({ [`win ${NAME}`]: [], [`mac ${NAME}`]: [] });
});

// Owner 13/12/2026: "Chặn, nói lý do". The result of a request already paid for would be lost.
test('an AI analysis that runs stops the change, named; done, the same click changes it', async ({
  page,
}) => {
  await asExe(page);
  const name = 'Lan Đổi Ngôn Ngữ';
  await createKycCustomer(page, name);
  await addKycNote(page, name, [
    ['Tình trạng hôn nhân', 'Đã kết hôn'],
    ['Số con', '2'],
    ['Nghề nghiệp', 'Bác sĩ'],
  ]);
  await useOpenCode(page);
  await page.evaluate(() => window.exe.holdAi());
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await openLanguage(page);
  await markLoad(page);
  await card(page, 'English').click();
  await expect(refused(page)).toContainText(
    `Đang phân tích AI ${name}. Tải lại giao diện lúc này sẽ bỏ dở, nên app chưa đổi.`,
  );
  await expect(card(page, 'Tiếng Việt')).toBeChecked();
  expect(await sameLoad(page)).toBe(true);

  // Over: the block goes with what it says, and the language is free to change.
  await page.evaluate(() => window.exe.releaseAi());
  await expect(refused(page)).toHaveCount(0);
  await expectLanguage(page, 'vi');
  await card(page, 'English').click();
  await expectLanguage(page, 'en');
});

test('a backup that runs stops the change too, and so do changes not saved, until they are', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  await page.evaluate(() => window.exe.holdExports());
  await page.getByRole('button', { name: 'Xuất backup' }).click();
  await openLanguage(page);
  await card(page, 'English').click();
  await expect(refused(page)).toContainText('Đang sao lưu. Tải lại giao diện lúc này sẽ bỏ dở');
  await page.evaluate(() => window.exe.releaseExports());
  await expect(refused(page)).toHaveCount(0);

  // A save that fails: said in the words of the mockup, gone once "Thử lại" of the warning saves.
  await page.evaluate(() => (window.exe.failSaves = true));
  await sections(page).filter({ hasText: 'AI' }).click();
  await page.getByRole('radio', { name: 'OpenCode' }).check();
  await openLanguage(page);
  await card(page, 'English').click();
  await expect(refused(page)).toContainText(
    'Còn thay đổi chưa ghi được vào file dữ liệu, nên app chưa tải lại giao diện.',
  );
  await expectLanguage(page, 'vi');
  await page.evaluate(() => (window.exe.failSaves = false));
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(refused(page)).toHaveCount(0);
  await card(page, 'English').click();
  await expectLanguage(page, 'en');
});
