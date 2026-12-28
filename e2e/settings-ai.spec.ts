import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from './fixtures';
import { asExe, nextFrame } from './support';

// Cài đặt → AI (spec Phase 5 §4, §9.3; mockup ai.html 1a–1g, 4a–4c). The web build has no Rust,
// so OpenCode is off there; `asExe` stands in for the exe and its AI commands (key, ai_complete).

const KEY = 'sk-e2e-0123456789abcdef';

/**
 * Opens Cài đặt → AI. `inPage` runs in the page once it is open, before the AI section reads the
 * key: a change to the stand-in of `asExe` made then does not depend on the order of two init
 * scripts, which Playwright does not promise (DS-88).
 */
async function openAi(page: Page, inPage?: () => void) {
  await page.goto('/#/settings');
  if (inPage) await page.evaluate(inPage);
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'AI' })
    .click();
  await expect(page.getByRole('heading', { name: 'Provider & model' })).toBeVisible();
}

const provider = (page: Page) => page.getByRole('radiogroup', { name: 'Provider' });
const plan = (page: Page) => page.getByRole('radiogroup', { name: 'Gói OpenCode' });
const model = (page: Page) => page.getByRole('combobox', { name: 'Model' });
const keyCard = (page: Page) => page.getByRole('region', { name: 'API key OpenCode' });
const checkCard = (page: Page) => page.getByRole('region', { name: 'Kiểm tra kết nối' });
const reasoning = (page: Page) => page.getByRole('combobox', { name: 'Mức suy luận' });
const REASONING_OFF = 'Model này chưa được kiểm với mức suy luận';

async function chooseOpenCode(page: Page, planLabel: 'Gói Go' | 'Credit') {
  await provider(page).getByRole('radio', { name: 'OpenCode' }).check();
  await plan(page).getByRole('radio', { name: planLabel }).check();
}

test('web mode: only the Mock, OpenCode and the key are for the exe (1c, 4b)', async ({ page }) => {
  await openAi(page);

  await expect(provider(page).getByRole('radio', { name: 'Mock' })).toBeChecked();
  await expect(provider(page).getByRole('radio', { name: 'OpenCode' })).toBeDisabled();
  await expect(provider(page)).toContainText('OpenCode chỉ có trong app trên máy tính.');
  await expect(plan(page)).toHaveCount(0);
  await expect(model(page)).toBeDisabled();
  await expect(keyCard(page)).toContainText('Chỉ có trong app trên máy tính.');
  await expect(checkCard(page)).toContainText('Mock chạy trong app, không cần kết nối.');
  await expect(checkCard(page).getByRole('button')).toHaveCount(0);
  const sent = page.getByRole('region', { name: 'Dữ liệu gửi đi' });
  await expect(sent).toContainText(
    'Không gửi tên, mã KH của hồ sơ, tên RM, ghi chú KYC, lịch hẹn, hợp đồng. Chữ bạn gõ trong dữ kiện được gửi nguyên văn, có thể có tên người.',
  );
  await expect(sent).toContainText(
    'Phân tích bằng ChatGPT web: bạn tự dán dữ kiện KYC (không có tên, mã KH của hồ sơ; chữ bạn gõ trong dữ kiện giữ nguyên, có thể có tên người) vào tài khoản ChatGPT của mình.',
  );
  // Its lead in bold, as the lines above it (mockup 4a).
  for (const lead of ['Phân tích:', 'Phân tích bằng ChatGPT web:']) {
    await expect(sent.getByText(lead, { exact: true })).toHaveCSS('font-weight', '700');
  }
  await expect(page.locator('main')).not.toContainText('OpenCode Go');
});

const section = (page: Page, name: 'AI' | 'Dữ liệu') =>
  page.getByRole('navigation', { name: 'Mục cài đặt' }).getByRole('button', { name }).click();

/** The data exported from Cài đặt → Dữ liệu as a backup, and the file it came in. */
async function exported(page: Page) {
  await section(page, 'Dữ liệu');
  const download = page.waitForEvent('download');
  await page
    .getByRole('region', { name: 'Xuất / nhập backup' })
    .getByRole('button', { name: 'Xuất backup' })
    .click();
  const file = await download;
  return { file, data: JSON.parse(await readFile(await file.path(), 'utf8')) };
}

/**
 * Settings → AI as a backup brings them, the settings row `ai` going into it (§4.1): the data
 * exported, its row `ai` set to `stored`, imported again. No page load, which would drop the web
 * build's data.
 */
async function importAiSettings(page: Page, stored: Record<string, string>) {
  const { file, data } = await exported(page);
  data.tables.settings = [
    ...data.tables.settings.filter((row: { key: string }) => row.key !== 'ai'),
    { key: 'ai', value_json: JSON.stringify(stored), updated_at: '2026-10-09T08:00:00.000Z' },
  ];
  const backup = page.getByRole('region', { name: 'Xuất / nhập backup' });
  await backup.getByLabel('Nhập backup').setInputFiles({
    name: file.suggestedFilename(),
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await page
    .getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' })
    .getByRole('button', { name: 'Thay dữ liệu', exact: true })
    .click();
  await expect(backup.getByRole('status')).toContainText('Đã nhập backup xuất lúc');
  await section(page, 'AI');
}

test('a stored model taken off the list falls back to the defaults with one line (1g, T-180)', async ({
  page,
}) => {
  await page.goto('/#/settings');
  const stored = {
    provider: 'OPENCODE_GO',
    opencodePlan: 'CREDIT',
    model: 'deepseek-v4-pro',
    reasoning: 'DEFAULT',
  };
  await importAiSettings(page, stored);
  await expect(page.getByRole('note')).toHaveText(
    'Cài đặt AI đã lưu không hợp lệ (model "deepseek-v4-pro" không còn trong danh sách) — đang dùng mặc định: Mock · DeepSeek V4.1 Flash · Mặc định. Chọn lại để lưu.',
  );
  const mock = provider(page).getByRole('radio', { name: 'Mock' });
  await expect(mock).toBeChecked();
  await expect(model(page)).toHaveValue('deepseek-v4.1-flash');
  await expect(model(page).getByRole('option')).toHaveText([
    'GLM-5.3',
    'Kimi K3',
    'DeepSeek V4.1 Flash · mặc định',
  ]);

  // "Chọn lại để lưu": Mock again, the one choice of the web build, saves the defaults in use.
  await mock.click();
  await expect(page.getByRole('note')).toHaveCount(0);
  const { data } = await exported(page);
  const row = data.tables.settings.find((setting: { key: string }) => setting.key === 'ai');
  expect(JSON.parse(row.value_json)).toEqual({
    provider: 'MOCK',
    opencodePlan: 'GO',
    model: 'deepseek-v4.1-flash',
    reasoning: 'DEFAULT',
  });

  // By the keyboard too: Space on the radio already on, which fires no click there.
  await importAiSettings(page, stored);
  await expect(page.getByRole('note')).toBeVisible();
  await mock.press('Space');
  await expect(page.getByRole('note')).toHaveCount(0);
});

test('exe: provider, gói OpenCode and model are saved at once and kept (4a, 4b)', async ({
  page,
}) => {
  await asExe(page);
  await openAi(page);

  await chooseOpenCode(page, 'Credit');
  await model(page).selectOption({ label: 'Kimi K3' });

  // Left and opened again: read back from the data.
  const nav = page.getByRole('navigation', { name: 'Mục cài đặt' });
  await nav.getByRole('button', { name: 'Dữ liệu' }).click();
  await expect(page.getByRole('heading', { name: 'File dữ liệu' })).toBeVisible();
  await nav.getByRole('button', { name: 'AI' }).click();
  await expect(provider(page).getByRole('radio', { name: 'OpenCode' })).toBeChecked();
  await expect(plan(page).getByRole('radio', { name: 'Credit' })).toBeChecked();
  await expect(model(page)).toHaveValue('kimi-k3');

  // Mock hides the plan and turns the model off, keeping both.
  await provider(page).getByRole('radio', { name: 'Mock' }).check();
  await expect(plan(page)).toHaveCount(0);
  await expect(model(page)).toBeDisabled();
  await expect(model(page)).toHaveValue('kimi-k3');
  await provider(page).getByRole('radio', { name: 'OpenCode' }).check();
  await expect(plan(page).getByRole('radio', { name: 'Credit' })).toBeChecked();
  await expect(page.locator('main')).not.toContainText('OpenCode Go');
});

test('exe: Mức suy luận is on only for a model checked with reasoning_effort, kept and sent (1a, T-179)', async ({
  page,
}) => {
  await asExe(page);
  await openAi(page);
  await chooseOpenCode(page, 'Credit');
  const card = page.getByRole('region', { name: 'Provider & model' });

  await model(page).selectOption({ label: 'GLM-5.3' });
  await expect(reasoning(page)).toBeDisabled();
  await expect(card).toContainText(REASONING_OFF);

  await model(page).selectOption({ label: 'Kimi K3' });
  await expect(reasoning(page)).toBeEnabled();
  await expect(card).not.toContainText(REASONING_OFF);
  await reasoning(page).selectOption({ label: 'Cao' });

  // Left and opened again: read back from the data.
  const nav = page.getByRole('navigation', { name: 'Mục cài đặt' });
  await nav.getByRole('button', { name: 'Dữ liệu' }).click();
  await expect(page.getByRole('heading', { name: 'File dữ liệu' })).toBeVisible();
  await nav.getByRole('button', { name: 'AI' }).click();
  await expect(model(page)).toHaveValue('kimi-k3');
  await expect(reasoning(page)).toHaveValue('HIGH');

  await checkCard(page).getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(checkCard(page).getByRole('status')).toHaveText('Kết nối được · Credit · Kimi K3');
  expect(await page.evaluate(() => window.exe.aiCalls)).toMatchObject([
    { plan: 'CREDIT', model: 'kimi-k3', reasoning: 'high' },
  ]);
});

test("exe: Nạp lại keeps Settings → AI, which are the machine's (DR5-50)", async ({ page }) => {
  await asExe(page);
  await openAi(page);
  await chooseOpenCode(page, 'Credit');
  await model(page).selectOption({ label: 'Kimi K3' });
  await reasoning(page).selectOption({ label: 'Cao' });

  const nav = page.getByRole('navigation', { name: 'Mục cài đặt' });
  await nav.getByRole('button', { name: 'Dữ liệu' }).click();
  const section = page.getByRole('region', { name: 'Thay toàn bộ dữ liệu' });
  await section.getByRole('button', { name: 'Nạp lại…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await dialog.getByRole('textbox').fill('NẠP LẠI');
  await dialog.getByRole('button', { name: 'Backup rồi nạp lại' }).click();
  await expect(section.getByRole('status')).toContainText('Đã nạp lại dữ liệu giả lập');

  await nav.getByRole('button', { name: 'AI' }).click();
  await expect(provider(page).getByRole('radio', { name: 'OpenCode' })).toBeChecked();
  await expect(plan(page).getByRole('radio', { name: 'Credit' })).toBeChecked();
  await expect(model(page)).toHaveValue('kimi-k3');
  await expect(reasoning(page)).toHaveValue('HIGH');
});

test('exe: the key is checked at the field, saved trimmed, never shown, deleted after a confirmation (1d, 1e)', async ({
  page,
}) => {
  await asExe(page);
  await openAi(page);
  const card = keyCard(page);
  await expect(card).toContainText('Chưa có key');

  await card.getByRole('button', { name: 'Lưu key' }).click();
  await expect(card).toContainText('Chưa nhập key.');
  // A password field (DR5-32): no textbox role, nothing shown as typed, no spell check.
  const field = card.getByLabel('Key', { exact: true });
  await expect(field).toHaveAttribute('type', 'password');
  await expect(field).toHaveAttribute('spellcheck', 'false');
  await field.fill('x'.repeat(513));
  await card.getByRole('button', { name: 'Lưu key' }).click();
  await expect(card).toContainText('Key dài quá 512 ký tự — kiểm tra lại đoạn đã dán.');

  await field.fill(`  ${KEY}  `);
  await card.getByRole('button', { name: 'Lưu key' }).click();
  await expect(card.getByRole('status')).toHaveText('Đã lưu key.');
  await expect(card).toContainText('Đã có key');
  await expect(card.getByLabel('Key mới')).toHaveValue('');
  expect(await page.evaluate(() => window.exe.keysSet)).toEqual([KEY]);
  expect(await page.content()).not.toContain(KEY);

  // Lưu key again with the field empty: its error alone, not beside "Đã lưu key." (DR5-46).
  await card.getByRole('button', { name: 'Lưu key' }).click();
  await expect(card).toContainText('Chưa nhập key.');
  await expect(card.getByRole('status')).toHaveCount(0);
  await expect(card).not.toContainText('Đã lưu key.');

  await card.getByRole('button', { name: 'Xóa key…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Xóa API key OpenCode?' });
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card).toContainText('Đã có key');

  await card.getByRole('button', { name: 'Xóa key…' }).click();
  await dialog.getByRole('button', { name: 'Xóa key' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card).toContainText('Chưa có key');
});

test('exe: Kiểm tra kết nối runs under the chosen plan, is off while it runs and shows the errors (1f, 4a, 4c)', async ({
  page,
}) => {
  await asExe(page);
  await openAi(page);
  await expect(checkCard(page)).toContainText('Mock chạy trong app, không cần kết nối.');
  await chooseOpenCode(page, 'Credit');
  const button = checkCard(page).getByRole('button', { name: 'Kiểm tra kết nối' });

  await page.evaluate(() => window.exe.holdAi());
  await button.click();
  await expect(checkCard(page).getByRole('status')).toHaveText('Đang kiểm tra…');
  await expect(button).toBeDisabled();
  await page.evaluate(() => window.exe.releaseAi());
  await expect(checkCard(page).getByRole('status')).toHaveText(
    'Kết nối được · Credit · DeepSeek V4.1 Flash',
  );
  await expect(button).toBeEnabled();
  expect(await page.evaluate(() => window.exe.aiCalls)).toMatchObject([
    {
      sessionId: expect.stringMatching(/^[0-9a-f]{32}$/),
      plan: 'CREDIT',
      model: 'deepseek-v4.1-flash',
      reasoning: null,
      maxTokens: 1_024,
    },
  ]);

  await page.evaluate(() => (window.exe.aiError = { code: 'AI_UNAUTHORIZED', httpStatus: 401 }));
  await button.click();
  await expect(checkCard(page).getByRole('alert')).toHaveText(
    'Key không hợp lệ hoặc hết hạn. Gói Go đã hết hạn → chọn gói Credit ở Cài đặt → AI. (HTTP 401)',
  );

  await page.evaluate(
    () => (window.exe.aiError = { code: 'AI_HTTP', httpStatus: 502, message: 'Bad gateway' }),
  );
  await plan(page).getByRole('radio', { name: 'Gói Go' }).check();
  await button.click();
  await expect(checkCard(page).getByRole('alert')).toHaveText(
    'OpenCode báo lỗi (HTTP 502): Bad gateway',
  );
  expect((await page.evaluate(() => window.exe.aiCalls)).at(-1)).toMatchObject({ plan: 'GO' });
});

test('exe: the outcome of Kiểm tra kết nối goes once the provider, gói or model changes (4a)', async ({
  page,
}) => {
  await asExe(page);
  await openAi(page);
  await chooseOpenCode(page, 'Credit');
  const button = checkCard(page).getByRole('button', { name: 'Kiểm tra kết nối' });
  const outcome = checkCard(page).getByRole('status');
  await button.click();
  await expect(outcome).toHaveText('Kết nối được · Credit · DeepSeek V4.1 Flash');

  // The reasoning level is no part of what it checked.
  await reasoning(page).selectOption({ label: 'Cao' });
  await expect(outcome).toHaveText('Kết nối được · Credit · DeepSeek V4.1 Flash');
  await model(page).selectOption({ label: 'Kimi K3' });
  await expect(outcome).toHaveCount(0);

  await button.click();
  await expect(outcome).toHaveText('Kết nối được · Credit · Kimi K3');
  await plan(page).getByRole('radio', { name: 'Gói Go' }).check();
  await expect(outcome).toHaveCount(0);
  await button.click();
  await expect(outcome).toHaveText('Kết nối được · Gói Go · Kimi K3');
  await provider(page).getByRole('radio', { name: 'Mock' }).check();
  await provider(page).getByRole('radio', { name: 'OpenCode' }).check();
  await expect(outcome).toHaveCount(0);
});

// DR6-195 (CLR6-C3): shown again, the card knows the request running is its own check, never
// "another" one, and says how a check that ended meanwhile went.
test("exe: Kiểm tra kết nối left while it runs is still the card's own once shown again", async ({
  page,
}) => {
  await asExe(page);
  await openAi(page);
  await chooseOpenCode(page, 'Credit');
  const status = checkCard(page).getByRole('status');
  await page.evaluate(() => window.exe.holdAi());
  await checkCard(page).getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(status).toHaveText('Đang kiểm tra…');

  await page.goto('/#/overview');
  await openAi(page);
  await expect(status).toHaveText('Đang kiểm tra…');
  await expect(checkCard(page)).not.toContainText('yêu cầu AI khác');

  await page.goto('/#/overview');
  await page.evaluate(() => window.exe.releaseAi());
  await openAi(page);
  await expect(status).toHaveText('Kết nối được · Credit · DeepSeek V4.1 Flash');

  // The model changed while it runs: how it ended is not of the settings now, so it goes unsaid.
  const button = checkCard(page).getByRole('button', { name: 'Kiểm tra kết nối' });
  await page.evaluate(() => window.exe.holdAi());
  await button.click();
  await expect(status).toHaveText('Đang kiểm tra…');
  await model(page).selectOption({ label: 'Kimi K3' });
  await page.evaluate(() => window.exe.releaseAi());
  await expect(button).toBeEnabled();
  await expect(status).toHaveCount(0);
  await expect(checkCard(page).getByRole('alert')).toHaveCount(0);
});

test('exe: a key status read late never overwrites the key just saved (DR5-37)', async ({
  page,
}) => {
  await asExe(page);
  // Holds `ai_key_status` until the test lets it answer, as a slow Rust would.
  await openAi(page, () => {
    type Invoke = (command: string, args: unknown) => Promise<unknown>;
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
      .__TAURI_INTERNALS__;
    const invoke = internals.invoke.bind(internals);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    Object.assign(window, { releaseKeyStatus: () => release() });
    internals.invoke = async (command: string, args: unknown) => {
      if (command !== 'ai_key_status') return invoke(command, args);
      // What Rust read before the save: no key yet.
      const before = await invoke(command, args);
      await held;
      return before;
    };
  });
  const card = keyCard(page);
  await expect(card).not.toContainText('Chưa có key');

  await card.getByLabel('Key', { exact: true }).fill(KEY);
  await card.getByRole('button', { name: 'Lưu key' }).click();
  await expect(card.getByRole('status')).toHaveText('Đã lưu key.');
  await expect(card).toContainText('Đã có key');

  await page.evaluate(() => (window as unknown as { releaseKeyStatus(): void }).releaseKeyStatus());
  // The late answer said "no key"; give it time to land before checking it did not.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
  await expect(card).toContainText('Đã có key');
  await expect(card.getByRole('button', { name: 'Xóa key…' })).toBeVisible();
});

test('exe: a save that failed keeps the key status, read late or not (R2-14)', async ({ page }) => {
  await asExe(page);
  // A key is stored, its status held until the test lets it answer; saving fails.
  await openAi(page, () => {
    type Invoke = (command: string, args: unknown) => Promise<unknown>;
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
      .__TAURI_INTERNALS__;
    const invoke = internals.invoke.bind(internals);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    Object.assign(window, { releaseKeyStatus: () => release() });
    internals.invoke = async (command: string, args: unknown) => {
      if (command === 'ai_key_set') throw { code: 'AI_KEYRING' };
      if (command !== 'ai_key_status') return invoke(command, args);
      await held;
      return true;
    };
  });
  const card = keyCard(page);

  await card.getByLabel('Key', { exact: true }).fill(KEY);
  await card.getByRole('button', { name: 'Lưu key' }).click();
  await expect(card.getByRole('alert')).toContainText(
    'Không đọc / ghi được key trong kho key của máy.',
  );

  await page.evaluate(() => (window as unknown as { releaseKeyStatus(): void }).releaseKeyStatus());
  await expect(card).toContainText('Đã có key');
  await expect(card.getByRole('button', { name: 'Xóa key…' })).toBeVisible();
  // The failure stays said, in words of both platforms (the alert also names the key store of this
  // one, review #1348).
  await expect(card.getByRole('alert')).toContainText('kho key của máy');
});

// DR6-186 (T-584): a button or field that turns off while it runs keeps the focus off the page. Lưu
// key by Enter in its field: the focus goes to Lưu key, off while it saves; Kiểm tra kết nối by
// the keyboard keeps it while it runs.
test('exe: Lưu key by Enter in the field and Kiểm tra kết nối keep the focus while they run', async ({
  page,
}) => {
  await asExe(page);
  // Saving the key waits until the test lets it.
  await openAi(page, () => {
    type Invoke = (command: string, args: unknown) => Promise<unknown>;
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
      .__TAURI_INTERNALS__;
    const invoke = internals.invoke.bind(internals);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    Object.assign(window, { releaseKeySet: () => release() });
    internals.invoke = async (command: string, args: unknown) => {
      if (command === 'ai_key_set') await held;
      return invoke(command, args);
    };
  });
  const card = keyCard(page);
  const save = card.getByRole('button', { name: 'Lưu key' });
  await card.getByLabel('Key', { exact: true }).fill(KEY);
  await card.getByLabel('Key', { exact: true }).press('Enter');
  await expect(save).toBeDisabled();
  // Past the next frame, when Chromium lets go of a button turned off (DS-52, T-621).
  await nextFrame(page);
  await expect(save).toBeFocused();
  await page.evaluate(() => (window as unknown as { releaseKeySet(): void }).releaseKeySet());
  await expect(card.getByRole('status')).toHaveText('Đã lưu key.');
  await expect(save).toBeFocused();

  await chooseOpenCode(page, 'Credit');
  const check = checkCard(page).getByRole('button', { name: 'Kiểm tra kết nối' });
  await page.evaluate(() => window.exe.holdAi());
  await check.press('Enter');
  await expect(checkCard(page).getByRole('status')).toHaveText('Đang kiểm tra…');
  await expect(check).toBeDisabled();
  await nextFrame(page);
  await expect(check).toBeFocused();
  // Pressed again while it runs, it runs nothing more.
  await check.press('Enter');
  await page.evaluate(() => window.exe.releaseAi());
  await expect(checkCard(page).getByRole('status')).toHaveText(
    'Kết nối được · Credit · DeepSeek V4.1 Flash',
  );
  await expect(check).toBeFocused();
  expect(await page.evaluate(() => window.exe.aiCalls)).toHaveLength(1);

  // Xóa key takes Xóa key… away with the key: the focus goes back to Lưu key, not to the page.
  await card.getByRole('button', { name: 'Xóa key…' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Xóa API key OpenCode?' });
  await dialog.getByRole('button', { name: 'Xóa key' }).press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(card).toContainText('Chưa có key');
  await expect(save).toBeFocused();
});

// DS-51 (T-621): a button off by `aria-disabled` runs nothing when pressed, by `Button` itself: the
// screen keeps no guard of its own. Xóa key… pressed while a new key saves opens nothing; Xóa key
// pressed again while it deletes deletes once.
test('exe: Xóa key… and Xóa key pressed while they are off run nothing', async ({ page }) => {
  await asExe(page);
  // Saving or deleting the key waits while the test holds it.
  await openAi(page, () => {
    type Invoke = (command: string, args: unknown) => Promise<unknown>;
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
      .__TAURI_INTERNALS__;
    const invoke = internals.invoke.bind(internals);
    let held: Promise<void> | undefined;
    let release = () => {};
    const keyDeletes: unknown[] = [];
    Object.assign(window, {
      keyDeletes,
      holdKey: () => {
        held = new Promise<void>((resolve) => (release = resolve));
      },
      releaseKey: () => release(),
    });
    internals.invoke = async (command: string, args: unknown) => {
      if (command === 'ai_key_delete') keyDeletes.push(args);
      if (command === 'ai_key_set' || command === 'ai_key_delete') await held;
      return invoke(command, args);
    };
  });
  type Held = { holdKey(): void; releaseKey(): void; keyDeletes: unknown[] };
  const card = keyCard(page);
  const field = card.getByLabel(/^Key/);
  await field.fill(KEY);
  await field.press('Enter');
  await expect(card.getByRole('status')).toHaveText('Đã lưu key.');

  await page.evaluate(() => (window as unknown as Held).holdKey());
  await field.fill(`${KEY}-2`);
  await field.press('Enter');
  const open = card.getByRole('button', { name: 'Xóa key…' });
  await expect(open).toBeDisabled();
  await open.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Xóa API key OpenCode?' });
  await expect(dialog).toHaveCount(0);
  await page.evaluate(() => (window as unknown as Held).releaseKey());
  await expect(card.getByRole('status')).toHaveText('Đã lưu key.');

  await open.press('Enter');
  const remove = dialog.getByRole('button', { name: 'Xóa key' });
  await page.evaluate(() => (window as unknown as Held).holdKey());
  await remove.press('Enter');
  await expect(remove).toBeDisabled();
  await remove.press('Enter');
  await page.evaluate(() => (window as unknown as Held).releaseKey());
  await expect(dialog).toHaveCount(0);
  await expect(card).toContainText('Chưa có key');
  expect(await page.evaluate(() => (window as unknown as Held).keyDeletes)).toHaveLength(1);
});
