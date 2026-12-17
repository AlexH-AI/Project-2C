import { expect, test, type Locator, type Page } from './fixtures';
import { asExe, gotoDemo, gotoSetup, pressButton, screenSub, vietnameseTextOn } from './support';

// The app in English, on data in USD (ADR-0018 §1: data in another currency than VND always shows
// English). The data opens through web mode's `?demo=` (gotoDemo). Each round of translation
// (G-07, G-12 … G-16a) adds the cases of its screens here, and may check them with
// vietnameseTextOn; until then most labels of a screen still read in Vietnamese.

/** The teams of the English sample set, as the Overview lists them. */
const ENGLISH_TEAMS = ['Horizon', 'North Star', 'Sunrise'];

/** The teams of the Vietnamese one. */
const VIETNAMESE_TEAMS = ['Bình Minh', 'Hừng Đông', 'Sao Mai'];

/** The period pill of the toolbar, in English (`periodPill` of support.ts finds the Vietnamese). */
const englishPill = (page: Page) => page.getByRole('banner').getByRole('group', { name: 'Period' });

/**
 * What `vietnameseTextOn` finds that `area` shows: in its text, or in the names of what it holds.
 * A text found elsewhere that `area` happens to hold counts too.
 */
async function vietnameseIn(page: Page, area: Locator) {
  const shown = await area.evaluate((root) => {
    const names = [root, ...root.querySelectorAll('[aria-label], [title], [placeholder]')].flatMap(
      (element) =>
        ['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
    );
    // textContent, not innerText: a text drawn in capitals (`text-transform`) is matched as written.
    return [root.textContent ?? '', ...names].join('\n').normalize('NFC').replace(/\s+/g, ' ');
  });
  return (await vietnameseTextOn(page)).filter(({ text }) => shown.includes(text));
}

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
  await englishPill(page).getByRole('button').nth(1).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  await expect(layer).toBeVisible();
  await expect(layer).toContainText('A choice updates the numbers at once');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();

  await expectEnglishSetInUsd(page);
});

// G-07 (golden so-va-tien-te.md §7; ADR-0018 §6, mockup ngon-ngu-tien-te.html `#english`): where
// there is room a day or a period names its month (the line under the name of the screen, the head
// of "Lưu ý", the line under a date field); the period pill writes it short; a date field and a
// table keep dd/mm/yyyy. The e2e day is Tuesday 15/09/2026. The dialog and the Appointments screen
// keep their Vietnamese labels until G-13 translates them.
test('dates in English: the month named where there is room, short in the pill, dd/mm/yyyy in fields and tables', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/overview');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');

  const sub = screenSub(page);
  await expect(sub).toHaveText('September 2026 · 1 – 15 Sep 2026 (MTD) · All');
  const pill = englishPill(page);
  await expect(pill.getByRole('button').nth(1)).toHaveText('Sep 2026');
  expect(await vietnameseIn(page, sub)).toEqual([]);
  expect(await vietnameseIn(page, pill)).toEqual([]);

  // The layer of the pill: its kinds and its months, then the days of a month.
  await pill.getByRole('button').nth(1).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  expect(await vietnameseIn(page, layer)).toEqual([]);
  await layer.getByRole('radio', { name: 'Day' }).click();
  // The days of the month, under the month short (Y10) and the weekdays (Y12).
  await expect(layer.getByRole('group', { name: 'Sep 2026' })).toBeVisible();
  for (const weekday of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
    await expect(layer.getByText(weekday, { exact: true })).toBeVisible();
  }
  expect(await vietnameseIn(page, layer)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(sub).toHaveText('Tue 15 Sep 2026 · today · All');
  await expect(pill.getByRole('button').nth(1)).toHaveText('15/09/2026');

  // The head of "Lưu ý": today, by its weekday and its month.
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Heads-up: / })
    .click();
  const headsUp = page.getByRole('dialog', { name: 'Heads-up' });
  const head = headsUp.getByText(/^Tue 15 Sep 2026 · All · \d+ appointments?$/);
  await expect(head).toBeVisible();
  expect(await vietnameseIn(page, head)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(headsUp).toBeHidden();

  // The line under the date field of a new appointment; the field keeps what was typed.
  await page.getByRole('button', { name: '+ Appointment' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  const day = booking.getByRole('textbox', { name: /^Ngày/ });
  await day.fill('12/11/2026');
  const read = booking.getByText('Thu 12 Nov 2026 · in 58 days', { exact: true });
  await expect(read).toBeVisible();
  await expect(day).toHaveValue('12/11/2026');
  expect(await vietnameseIn(page, read)).toEqual([]);
  // The dialog around it is still in Vietnamese: what the check finds there, it would find above.
  expect(await vietnameseIn(page, booking)).toContainEqual(
    expect.objectContaining({ text: 'Lịch hẹn mới' }),
  );
  await booking.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(booking).toBeHidden();

  // A table: the days of the Appointments list in dd/mm/yyyy.
  const list = page.getByRole('table', { name: 'Danh sách lịch hẹn' });
  await expect(list.getByRole('row').nth(1).getByRole('cell').first()).toHaveText(
    /^\d\d\/09\/2026$/,
  );
});

/** Nothing in Vietnamese on the whole page (G-12, Owner 17/12/2026 on Issue 1817), with `where`. */
async function expectEnglishPage(page: Page, place: string) {
  expect(await vietnameseTextOn(page), place).toEqual([]);
}

/** The state of the saves at the foot of the sidebar: its first paragraph (save-state.spec.ts). */
const saveState = (page: Page) =>
  page
    .getByRole('complementary')
    .filter({ has: page.getByRole('navigation', { name: 'Main navigation' }) })
    .getByRole('paragraph')
    .first();

// G-12 (Issue 1817): Tổng quan, the sidebar, Forecast and the page of an RM read in English whole.
// By the Owner's choice of 17/12/2026, the keys of later rounds these show come with G-12 too.
test('Overview in English at every scope and kind of period, then Forecast and an RM page: no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/overview');
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  // Every block: the lead number, the appointments, the six tiles, the stages, Highlights and the
  // comparison of the teams.
  for (const block of [
    'Total FYP',
    'Appointments · whole month',
    'Period metrics',
    'Customers by stage',
    'Highlights',
    'Team comparison',
  ]) {
    await expect(main.getByRole('region', { name: block, exact: true })).toBeVisible();
  }
  await expect(main.getByRole('region', { name: 'Appointments · whole month' })).toContainText(
    'met / total appointments',
  );
  await expect(saveState(page)).toHaveText(/^Web version/);
  await expectEnglishPage(page, 'Overview, All');

  // A team, then one of its RMs, from the menu of the scope.
  await page.getByRole('button', { name: /^View: / }).click();
  const menu = page.getByRole('menu', { name: 'View' });
  await menu
    .getByRole('menuitem')
    .filter({ has: page.getByText('Team Horizon', { exact: true }) })
    .click();
  await expectEnglishPage(page, 'the menu of the scope, a team open');
  await menu.getByRole('menuitemradio', { name: 'All of the team', exact: true }).click();
  await expect(menu).toBeHidden();
  await expect(main.getByRole('region', { name: 'RMs of team Horizon' })).toBeVisible();
  await expectEnglishPage(page, 'Overview, team Horizon');
  await page.getByRole('button', { name: /^View: / }).click();
  await menu.getByRole('menuitemradio').nth(2).click();
  await expect(menu).toBeHidden();
  await expect(main.getByRole('region', { name: 'RMs of team Horizon' })).toHaveCount(0);
  await expectEnglishPage(page, 'Overview, an RM');

  // The other kinds of period, and a period not started yet.
  const pill = englishPill(page);
  for (const kind of ['Year', 'Week', 'Day']) {
    await pill.getByRole('button').nth(1).click();
    const layer = page.getByRole('dialog', { name: 'Choose a period' });
    await layer.getByRole('radio', { name: kind, exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(layer).toBeHidden();
    await expect(
      main.getByRole('region', { name: `Appointments · whole ${kind.toLowerCase()}` }),
    ).toBeVisible();
    await expectEnglishPage(page, `Overview, a ${kind} period`);
  }
  await pill.getByRole('button', { name: 'Next period' }).click();
  await expect(main.getByText('The period has not started').first()).toBeVisible();
  await expectEnglishPage(page, 'Overview, a period not started');

  await page.getByRole('link', { name: 'Forecast' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forecast');
  await expect(main.getByRole('columnheader', { name: 'Stage' }).first()).toBeVisible();
  await expectEnglishPage(page, 'Forecast');

  await page.getByRole('link', { name: 'Team management' }).click();
  await main.getByRole('table').getByRole('link').first().click();
  await expect(main.getByRole('button', { name: 'Edit staff member' })).toBeVisible();
  await expectEnglishPage(page, 'an RM page');
});

// The other places of the shell: the foot of a long table and the page of a screen that failed.
// The screens around them are translated by later rounds (G-13, G-14a), so only the place is read.
test('the foot of a long table and the page of a failed screen in English', async ({ page }) => {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const shown = page.getByText(/^Showing 100 of [\d,]+ customers$/);
  await expect(shown).toBeVisible();
  expect(await vietnameseIn(page, shown)).toEqual([]);
  const more = page.getByRole('button', { name: /^Show \d+ more customers?$/ });
  expect(await vietnameseIn(page, more)).toEqual([]);
  const all = page.getByText(/^All [\d,]+ customers shown$/);
  while (!(await all.isVisible())) await more.click();
  expect(await vietnameseIn(page, all)).toEqual([]);

  // As screen-error.spec.ts breaks the board of Khách hàng: its dates call `padStart`.
  await page.evaluate(() => {
    const pad = String.prototype.padStart;
    String.prototype.padStart = function (this: string, ...args: Parameters<typeof pad>) {
      if (location.hash === '#/customers') throw new Error('e2e: customers screen render failure');
      return pad.apply(this, args);
    };
  });
  await page.getByRole('radio', { name: 'Kanban' }).click();
  const alert = page.getByRole('alert');
  await expect(alert.getByRole('heading')).toHaveText(
    'This screen hit an error and cannot be shown',
  );
  await expect(alert).toContainText('Pick another screen in the sidebar');
  expect(await vietnameseIn(page, alert)).toEqual([]);
});

// The exe on English data in USD (the setup, as `?demo=` is web mode's only): the state of the
// saves, the warning of a save that failed and the question on closing over it.
test('the exe in English: saving, a save that failed, and closing over it', async ({ page }) => {
  await asExe(page);
  await gotoSetup(page);
  await page.getByRole('radio', { name: /^English/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: /^USD/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: /^Sample data/ }).click();
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  const state = saveState(page);
  await expect(state).toHaveText(/^Saved 09:3\d$/);
  await expectEnglishPage(page, 'Overview in the exe');

  // A new team, from Team management (translated at G-15): saving, then saved.
  async function addTeam(name: string) {
    await page.getByRole('button', { name: '+ Team' }).click();
    const create = page.getByRole('dialog', { name: 'Team mới' });
    await create.getByRole('textbox', { name: 'Tên team' }).fill(name);
    await create.getByRole('button', { name: 'Tạo team' }).click();
    await expect(create).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Team management' }).click();
  await page.evaluate(() => window.exe.holdSaves());
  await addTeam('Meridian');
  await expect(state).toHaveText('Saving…');
  expect(await vietnameseIn(page, state)).toEqual([]);
  await page.evaluate(() => window.exe.releaseSaves());
  await expect(state).toHaveText(/^Saved 09:3\d$/);

  await page.evaluate(() => (window.exe.failSaves = true));
  await addTeam('Meridian 2');
  await expect(state).toHaveText('Not saved to the file');
  // The warning is the shell's, shown already on Team management: the screen is waited for first.
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  const warning = page.getByRole('alert').filter({ hasText: 'The data was not saved to the file' });
  await expect(warning).toBeVisible();
  await expectEnglishPage(page, 'Overview over a save that failed');

  const ask = page.getByRole('dialog', { name: 'Changes not saved' });
  await page.evaluate(() => window.exe.requestClose());
  await expect(ask.getByRole('button', { name: 'Try again' })).toBeFocused();
  await expect(ask.getByRole('button', { name: 'Close and drop unsaved changes' })).toBeVisible();
  await expectEnglishPage(page, 'the question on closing');
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);

  await page.evaluate(() => (window.exe.failSaves = false));
  await pressButton(warning.getByRole('button', { name: 'Try again' }));
  await expect(state).toHaveText(/^Saved 09:3\d$/);
});

// G-10: the suggested questions of the hạng mục KYC still missing, the SYSTEM note the profile
// writes in KYC and the head of its version, in English. The dialog keeps its Vietnamese labels
// until G-13, the rest of the KYC card until G-14b.
test('a new customer in English: the suggested questions of the missing KYC, the profile note', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Khách hàng mới' });
  await dialog.getByRole('textbox', { name: 'Họ tên' }).fill('Quinn Harlow');
  await dialog.getByRole('combobox', { name: 'RM phụ trách' }).selectOption({ index: 1 });
  await dialog.getByRole('textbox', { name: /^Ngày sinh/ }).fill('1984');
  await dialog.getByRole('radio', { name: 'Nữ' }).check();
  await dialog.getByRole('button', { name: 'Lưu KH' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: /Quinn Harlow/ }).click();

  // KYC_INSUFFICIENT: the questions are open, so what they show is read.
  const kyc = page.getByRole('region', { name: 'Dữ kiện KYC' });
  const questions = kyc.getByRole('group').filter({ hasText: 'Suggested questions' });
  await expect(
    questions.getByText('Would you share a little about your family — are you married at present?'),
  ).toBeVisible();
  await expect(questions.getByText('Goals & timeline')).toBeVisible();
  expect(await vietnameseIn(page, questions)).toEqual([]);

  const update = page.getByRole('region', { name: 'Dòng thời gian' }).getByRole('listitem').first();
  await expect(update).toContainText('KYC update 15/09/2026');
  await expect(update).toContainText('Customer profile: birth year 1984; gender Female');
});

// ADR-0018 §7: Nạp lại keeps the currency of the data and seeds the sample set of it. Settings is
// translated at G-16a, which moves the labels here to English.
test('reloading the simulated data of USD data seeds the English set in USD again', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/settings');
  const section = page.getByRole('region', { name: 'Replace all data' });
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
  // read, nor the labels of a hidden control, nor what a hidden one names. A closed `<details>`
  // past its summary and a part whose content is skipped draw nothing, even through an element
  // with no box; a select drawn as a list does not draw a choice hidden; a choice with a `label`
  // draws it, not its text.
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
      <div hidden><button aria-describedby="unheard">Chart</button></div>
      <span id="unheard" hidden>Số liệu ở bảng</span>
      <details><summary>More</summary>Chữ ẩn<div style="display: contents">Chưa mở</div></details>
      <div style="content-visibility: hidden">Bỏ qua<div style="display: contents">Không vẽ</div></div>
      <select size="3"><option hidden>Ẩn</option><option style="display: none">Ẩn nữa</option><option>One</option></select>
      <select><option label="English">Tiếng Việt</option></select>
    </main>`);
  expect(await vietnameseTextOn(page)).toEqual([]);

  // Text, the three attributes, a word typed decomposed (NFD), one for a screen reader only, text
  // straight in an element with no box (`display: contents`), even in a parent `visibility` hides
  // when its own shows it, the choice a closed select shows (not its other choices), every choice
  // of a select drawn as a list and the label of their group, the `label` a choice draws instead
  // of its text, and a hidden text a control shown names as its name or its description.
  await page.setContent(`
    <main>
      <button aria-label="Đóng hộp" title="Đóng">x</button>
      <input placeholder="Tìm KH">
      <p id="cancel">${'Hủy'.normalize('NFD')}</p>
      <span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">Đã chọn</span>
      <div id="note" style="display: contents">Chưa dịch</div>
      <div style="visibility: hidden"><div id="own" style="display: contents; visibility: visible">Vẫn hiện</div></div>
      <select id="rm"><option value="">Tất cả RM</option><option>Lê Thu Hà</option></select>
      <select id="kind" size="3"><option>Một lần</option><option>Hằng tháng</option></select>
      <select id="grouped" size="3"><optgroup label="Nhóm một"><option>One</option></optgroup></select>
      <select id="labelled"><option label="Tiếng Việt">English</option></select>
      <button id="chart" aria-describedby="said">Chart</button>
      <span id="said" hidden>Số liệu ở bảng</span>
      <button id="named" aria-labelledby="name">x</button>
      <span id="name" hidden>Biểu đồ</span>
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
      { text: 'Vẫn hiện', where: 'main > div > div#own' },
      { text: 'Tất cả RM', where: 'main > select#rm' },
      { text: 'Một lần', where: 'main > select#kind' },
      { text: 'Hằng tháng', where: 'main > select#kind' },
      { text: 'Nhóm một', where: 'main > select#grouped' },
      { text: 'Tiếng Việt', where: 'main > select#labelled' },
      { text: 'Số liệu ở bảng', where: 'main > button#chart @aria-describedby' },
      { text: 'Biểu đồ', where: 'main > button#named @aria-labelledby' },
    ]),
  );
  expect(found).toHaveLength(14);
});
