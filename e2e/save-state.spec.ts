import { expect, test, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  discoveryOutput,
  gotoSetup,
  lowestContrast,
  panelOf,
  pressButton,
  tabKey,
  useOpenCode,
} from './support';

// The save state at the foot of the sidebar (mockup settings-data 10d), "Thử lại" on the save
// warning, and closing the exe while it saves (T-294). The page's clock starts at 09:30 on the
// anchor day (fixtures.ts), so a save of the first minutes reads "Đã lưu 09:3x".

// The first paragraph of the sidebar: the slogan, under it at the foot, is one too (VA4a).
const saveState = (page: Page) =>
  page
    .getByRole('complementary')
    .filter({ has: page.getByRole('navigation', { name: 'Điều hướng chính' }) })
    .getByRole('paragraph')
    .first();
const SAVED = /^Đã lưu 09:3\d$/;
const warning = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Chưa lưu được dữ liệu vào file' });
const events = (page: Page) => page.evaluate(() => window.exe.events);

async function addTeam(page: Page, name: string) {
  await page.getByRole('button', { name: '+ Team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Team mới' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill(name);
  await dialog.getByRole('button', { name: 'Tạo team' }).click();
  await expect(dialog).toHaveCount(0);
}

/** Settings → Nạp lại, confirmed; the exe backs the file up first. */
async function reloadDemoData(page: Page) {
  await page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Nạp lại…' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await dialog.getByRole('textbox').fill('NẠP LẠI');
  await dialog.getByRole('button', { name: 'Backup rồi nạp lại' }).click();
  return dialog;
}

test('the sidebar says when the data was saved, while it saves, and when it could not be (10d)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  const state = saveState(page);
  // The first start saves the simulated data it opened.
  await expect(state).toHaveText(SAVED);
  expect(await lowestContrast(state)).toBeGreaterThanOrEqual(4.5);

  await page.evaluate(() => window.exe.holdSaves());
  await addTeam(page, 'Bình Minh 2');
  await expect(state).toHaveText('Đang lưu…');
  await page.evaluate(() => window.exe.releaseSaves());
  await expect(state).toHaveText(SAVED);

  await page.evaluate(() => (window.exe.failSaves = 'DISK_FULL'));
  await addTeam(page, 'Bình Minh 3');
  await expect(state).toHaveText('Chưa lưu được vào file');
  await expect(warning(page)).toContainText('ổ đĩa chứa thư mục dữ liệu đã đầy');
  expect(await lowestContrast(state)).toBeGreaterThanOrEqual(4.5);
  // On every screen.
  await page.getByRole('link', { name: 'Khách hàng' }).click();
  await expect(state).toHaveText('Chưa lưu được vào file');
});

// The exe shows backups\ in Explorer from Cài đặt → Dữ liệu; the web build has no such button
// (backup.spec.ts). WBR6-F1: no case pressed it before the stand-in answered open_folder.
test('"Mở thư mục" shows the backups folder, and says so when Explorer does not start', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  const open = page.getByRole('button', { name: 'Mở thư mục' });
  const failed = page.getByRole('alert').filter({ hasText: 'Không mở được thư mục.' });
  await open.click();
  await expect.poll(() => page.evaluate(() => window.exe.folders)).toEqual(['backups']);
  await expect(failed).toHaveCount(0);

  await page.evaluate(() => (window.exe.failFolders = true));
  await open.click();
  await expect(failed).toBeVisible();
  await page.evaluate(() => (window.exe.failFolders = false));
  await open.click();
  await expect(failed).toHaveCount(0);
  expect(await page.evaluate(() => window.exe.folders)).toEqual(['backups', 'backups']);
});

test('web mode says, on every screen, that the data stays in the browser (10d)', async ({
  page,
}) => {
  await page.goto('/#/overview');
  const state = saveState(page);
  const web = 'Bản web — dữ liệu chỉ trong trình duyệt, mất khi tải lại trang';
  await expect(state).toHaveText(web);
  expect(await lowestContrast(state)).toBeGreaterThanOrEqual(4.5);
  await page.getByRole('link', { name: 'Team & nhân sự' }).click();
  await addTeam(page, 'Bình Minh 2');
  await expect(state).toHaveText(web);
});

test('"Thử lại" on the save warning saves at once; Nạp lại, refused before, then runs', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  await page.evaluate(() => (window.exe.failSaves = true));
  await addTeam(page, 'Bình Minh 2');
  await expect(warning(page)).toBeVisible();

  await page.getByRole('link', { name: 'Cài đặt' }).click();
  await expect(await reloadDemoData(page)).toHaveCount(0);
  const demo = page.getByRole('region', { name: 'Thay toàn bộ dữ liệu' });
  await expect(demo.getByRole('alert')).toHaveText(
    'Chưa nạp lại: lần lưu gần nhất bị lỗi, backup sẽ thiếu các thay đổi đó. Bấm "Thử lại" ở dải cảnh báo đầu màn, lưu được rồi thì nạp lại. Dữ liệu hiện tại không bị đổi.',
  );

  // Still failing, for another cause: the warning stays, saying the cause of this try, which shows
  // the try ran (review of PR 817).
  await page.evaluate(() => (window.exe.failSaves = 'DISK_FULL'));
  const retry = warning(page).getByRole('button', { name: 'Thử lại' });
  await expect(warning(page)).not.toContainText('ổ đĩa chứa thư mục dữ liệu đã đầy');
  await retry.click();
  await expect(warning(page)).toContainText('ổ đĩa chứa thư mục dữ liệu đã đầy');
  await expect(saveState(page)).toHaveText('Chưa lưu được vào file');

  // The file can be written again: one click saves, and the warning goes, its focus to the heading.
  await page.evaluate(() => (window.exe.failSaves = false));
  await retry.click();
  await expect(warning(page)).toHaveCount(0);
  await expect(saveState(page)).toHaveText(SAVED);
  await expect(page.getByRole('heading', { level: 1, name: 'Cài đặt' })).toBeFocused();

  await expect(await reloadDemoData(page)).toHaveCount(0);
  await expect(demo.getByRole('status')).toContainText('Đã nạp lại dữ liệu giả lập');
});

// D7 for Nhập backup (DR6-153): refused as Nạp lại above, with the same way out; it imports once
// "Thử lại" saved.
test('Nhập backup, refused after a failed save, says to press "Thử lại"; then imports', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  const backup = page.getByRole('region', { name: 'Xuất / nhập backup' });
  await backup.getByRole('button', { name: 'Xuất backup' }).click();
  await expect(backup.getByRole('status')).toContainText('Đã xuất backup: ');
  const file = Buffer.from(await page.evaluate(() => window.exe.exports.at(-1) ?? ''));
  const importFile = async () => {
    await backup
      .getByLabel('Nhập backup')
      .setInputFiles({ name: 'export.p2cbackup', mimeType: 'application/json', buffer: file });
    const dialog = page.getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' });
    await dialog.getByRole('button', { name: 'Backup rồi thay dữ liệu' }).click();
    await expect(dialog).toHaveCount(0);
  };

  await page.evaluate(() => (window.exe.failSaves = true));
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Team & nhân sự' })
    .click();
  await addTeam(page, 'Bình Minh 2');
  await expect(warning(page)).toBeVisible();

  await page.getByRole('link', { name: 'Cài đặt' }).click();
  await importFile();
  await expect(backup.getByRole('alert')).toHaveText(
    'Chưa nhập: lần lưu gần nhất bị lỗi, backup sẽ thiếu các thay đổi đó. Bấm "Thử lại" ở dải cảnh báo đầu màn, lưu được rồi thì nhập lại. Dữ liệu hiện tại không bị đổi.',
  );
  expect(await events(page)).not.toContain('backup');

  await page.evaluate(() => (window.exe.failSaves = false));
  await warning(page).getByRole('button', { name: 'Thử lại' }).click();
  await expect(warning(page)).toHaveCount(0);
  await importFile();
  await expect(backup.getByRole('status')).toContainText('Đã nhập backup');
});

/** A change whose save fails, then "Thử lại" pressed, its save held while the file can be written. */
async function retryHeld(page: Page, team: string) {
  await page.evaluate(() => (window.exe.failSaves = true));
  await addTeam(page, team);
  await page.evaluate(() => {
    window.exe.failSaves = false;
    window.exe.holdSaves();
  });
  await pressButton(warning(page).getByRole('button', { name: 'Thử lại' }));
}

test('"Thử lại" leaves the focus where the user moved it while the save ran, and gives the heading one that fell to the page (DR6-146)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');

  await retryHeld(page, 'Bình Minh 2');
  // On to the first button of the toolbar while it saves: the "Lưu ý" pill (VA9).
  await page.keyboard.press(tabKey(page));
  const moved = page.getByRole('banner').getByRole('button', { name: /^Lưu ý: / });
  await expect(moved).toBeFocused();
  await page.evaluate(() => window.exe.releaseSaves());
  await expect(warning(page)).toHaveCount(0);
  await expect(saveState(page)).toHaveText(SAVED);
  await expect(moved).toBeFocused();

  await retryHeld(page, 'Bình Minh 3');
  // A click on an empty part of the page while it saves: nothing has the focus.
  await page.getByRole('main').click({ position: { x: 2, y: 2 } });
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.evaluate(() => window.exe.releaseSaves());
  await expect(warning(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Team & nhân sự' })).toBeFocused();
});

test('another save that succeeds while "Thử lại" has the focus takes it to the heading, not the page (DR6-147)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  await page.evaluate(() => (window.exe.failSaves = true));
  await addTeam(page, 'Bình Minh 2');
  // Another change, its save still running when the file can be written again, as an AI answer's.
  await page.evaluate(() => window.exe.holdSaves());
  await addTeam(page, 'Bình Minh 3');
  const retry = warning(page).getByRole('button', { name: 'Thử lại' });
  await retry.focus();
  await expect(retry).toBeFocused();

  await page.evaluate(() => {
    window.exe.failSaves = false;
    window.exe.releaseSaves();
  });
  await expect(warning(page)).toHaveCount(0);
  await expect(saveState(page)).toHaveText(SAVED);
  await expect(page.getByRole('heading', { level: 1, name: 'Team & nhân sự' })).toBeFocused();
});

test('the close question goes, and the window closes, once another save succeeds while it asks (DR6-147)', async ({
  page,
}) => {
  await asExe(page);
  const name = 'Tú Đóng App';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  await useOpenCode(page);
  // An analysis by OpenCode that passes, its answer held.
  await page.evaluate((output) => {
    window.exe.aiContent = output;
    window.exe.holdAi();
  }, discoveryOutput());
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(panelOf(page).getByRole('status')).toContainText('Đang phân tích…');

  // Meanwhile a change the file refuses, then the window's X.
  await page.evaluate(() => (window.exe.failSaves = 'READ_ONLY'));
  await page.getByRole('link', { name: 'Team & nhân sự' }).click();
  await addTeam(page, 'Bình Minh 2');
  await page.evaluate(() => window.exe.requestClose());
  const ask = page.getByRole('dialog', { name: 'Chưa lưu được thay đổi' });
  await expect(ask).toContainText('đang ở chế độ chỉ đọc');
  // Each text it says from now on, however briefly.
  await ask.evaluate((question) => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => said.push(question.textContent ?? '')).observe(question, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });

  // The file can be written again and the analysis ends, saved with the change: nothing is left
  // unsaved, so the question goes instead of naming a program holding the file, and the window
  // closes.
  await page.evaluate(() => {
    window.exe.failSaves = false;
    window.exe.releaseAi();
  });
  await expect.poll(async () => (await events(page)).slice(-2)).toEqual(['save', 'destroy']);
  await expect(ask).toHaveCount(0);
  const said = await page.evaluate(() => (window as unknown as { said: string[] }).said);
  expect(said.join('\n')).not.toContain('chương trình khác');
});

test('closing the exe while a save runs waits for it, the sidebar saying "Đang lưu…" (review of PR 125)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  await expect(saveState(page)).toHaveText(SAVED);
  await page.evaluate(() => window.exe.holdSaves());
  await addTeam(page, 'Bình Minh 2');

  await page.evaluate(() => window.exe.requestClose());
  await expect(saveState(page)).toHaveText('Đang lưu…');
  expect(await events(page)).not.toContain('destroy');
  await page.evaluate(() => window.exe.releaseSaves());

  // The window closes only once the change is in the file.
  await expect.poll(async () => (await events(page)).slice(-2)).toEqual(['save', 'destroy']);
});

test('closing the exe during Nạp lại waits for the new data to be saved, saying "Đang lưu…" (review of PR 125)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  await expect(saveState(page)).toHaveText(SAVED);
  await page.evaluate(() => window.exe.holdBackup());
  const dialog = await reloadDemoData(page);
  await expect(dialog.getByRole('button', { name: 'Đang nạp lại…' })).toBeVisible();

  await page.evaluate(() => window.exe.requestClose());
  await expect(saveState(page)).toHaveText('Đang lưu…');
  const before = (await events(page)).length;
  expect(await events(page)).not.toContain('destroy');
  await page.evaluate(() => window.exe.releaseBackup());

  // The backup, the simulated data seeded and saved, and only then the window closes.
  await expect
    .poll(async () => (await events(page)).slice(before))
    .toEqual(['backup', 'save', 'destroy']);
});

// Tauri keeps the close listener of a page the app loads again, so the page there now must answer
// from its start (DR6-221). These read whether the page was loaded again: the machine's clock.
test.describe('closing the exe around a page loaded again', () => {
  test.use({ machineClock: true });

  /** Settings → Ngôn ngữ / Language: a click loads the page again, `db_open` then as `open`. */
  async function changeLanguage(page: Page, open?: 'refused' | 'held') {
    await asExe(page);
    await page.goto('/#/settings/language');
    await expect(saveState(page)).toHaveText(/^Đã lưu/);
    if (open) {
      await page.addInitScript((open) => {
        type Invoke = (command: string, ...rest: unknown[]) => Promise<unknown>;
        const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
          .__TAURI_INTERNALS__;
        const invoke = internals.invoke.bind(internals);
        internals.invoke = async (command, ...rest) => {
          if (command !== 'db_open') return invoke(command, ...rest);
          if (open === 'held') await new Promise(() => {});
          throw 'ACCESS_DENIED';
        };
        // The page of a start that failed answers whatever the page takes the load for: how
        // WKWebView names a load was never read.
        if (open === 'refused') {
          performance.getEntriesByType = () => [
            { type: 'navigate' } as PerformanceNavigationTiming,
          ];
        }
      }, open);
    }
    await page.getByRole('radio', { name: /^English/ }).click();
  }

  test('the page of a start that failed closes the window', async ({ page }) => {
    await changeLanguage(page, 'refused');
    await expect(
      page.getByRole('heading', { name: 'The app may not write to the data folder' }),
    ).toBeVisible();
    await page.evaluate(() => window.exe.requestClose());
    await expect.poll(() => events(page)).toEqual(['destroy']);
  });

  test('so does the page still opening the data', async ({ page }) => {
    await changeLanguage(page, 'held');
    await expect(page.getByText('Opening the data…')).toBeVisible();
    await page.evaluate(() => window.exe.requestClose());
    await expect.poll(() => events(page)).toEqual(['destroy']);
  });

  test('the app, once there, still waits for the save, and closes once', async ({ page }) => {
    await changeLanguage(page);
    // Back to Vietnamese: loaded again twice.
    await page.getByRole('radio', { name: /^Tiếng Việt/ }).click();
    await expect(saveState(page)).toHaveText(/^Đã lưu/);
    await page.getByRole('link', { name: 'Team & nhân sự' }).click();
    await page.evaluate(() => window.exe.holdSaves());
    await addTeam(page, 'Bình Minh 2');
    const before = await events(page);

    await page.evaluate(() => window.exe.requestClose());
    await expect(saveState(page)).toHaveText('Đang lưu…');
    expect(await events(page)).toEqual(before);
    await page.evaluate(() => window.exe.releaseSaves());
    await expect.poll(() => events(page)).toEqual([...before, 'save', 'destroy']);
  });

  test('on the first load of the process the system closes the setup, not the page', async ({
    page,
  }) => {
    await asExe(page);
    await gotoSetup(page);
    await page.evaluate(() => window.exe.requestClose());
    expect(await events(page)).toEqual(['closed']);
  });
});
