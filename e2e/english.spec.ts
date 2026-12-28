import { readFile } from 'node:fs/promises';
import {
  ENGLISH_PROMPT,
  expect,
  pasteAsIs,
  pattern,
  test,
  type Locator,
  type Page,
} from './fixtures';
import {
  asExe,
  gotoDemo,
  gotoScreen,
  gotoSetup,
  isVietnamese,
  markOs,
  panelOf,
  pressButton,
  readFit,
  readWorkbook,
  screenSub,
  scrolls,
  sticksOut,
  stubChatGptWeb,
  vietnameseTextOn,
} from './support';

// The app in English, on data in USD (ADR-0018 §1: data in another currency than VND always shows
// English). The data opens through web mode's `?demo=` (gotoDemo). Each round of translation
// (G-07, G-12 … G-16a) added the cases of its screens here. The change of language itself:
// settings-language.spec.ts.

/** The teams of the English sample set, as the Overview lists them. */
const ENGLISH_TEAMS = ['Horizon', 'North Star', 'Sunrise'];

/** The teams of the Vietnamese one. */
const VIETNAMESE_TEAMS = ['Bình Minh', 'Hừng Đông', 'Sao Mai'];

/** The period pill of the toolbar, in English (`periodPill` of support.ts finds the Vietnamese). */
const englishPill = (page: Page) => page.getByRole('banner').getByRole('group', { name: 'Period' });

/**
 * What `vietnameseTextOn` finds that `area` shows: in its text, in the names of what it holds, or
 * in what one of them is named or described by from a hidden element, there or elsewhere. A text
 * found elsewhere that `area` happens to hold counts too.
 */
async function vietnameseIn(page: Page, area: Locator) {
  const shown = await area.evaluate((root) => {
    const names = [root, ...root.querySelectorAll('[aria-label], [title], [placeholder]')].flatMap(
      (element) =>
        ['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
    );
    // What is heard of an element named: as `vietnameseTextOn` reads it (accname).
    const heard = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
      if (!(node instanceof Element)) return '';
      const label = node.getAttribute('aria-label')?.trim();
      return label ? ` ${label} ` : [...node.childNodes].map(heard).join('');
    };
    const named = [root, ...root.querySelectorAll('[aria-labelledby], [aria-describedby]')]
      .flatMap((element) =>
        ['aria-labelledby', 'aria-describedby'].flatMap((name) =>
          (element.getAttribute(name) ?? '').split(/\s+/).filter(Boolean),
        ),
      )
      .flatMap((id) => {
        const target = document.getElementById(id);
        return target ? [heard(target)] : [];
      });
    // textContent, not innerText: a text drawn in capitals (`text-transform`) is matched as written.
    return [root.textContent ?? '', ...names, ...named]
      .join('\n')
      .normalize('NFC')
      .replace(/\s+/g, ' ');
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
  // The labels of the period picker (`PERIOD_LABELS`) are read as they are drawn, in the language
  // main.tsx takes from the data as it opens (T-630). G-07 translates the kinds.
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
// table keep dd/mm/yyyy. The e2e day is Tuesday 15/09/2026.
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
  const booking = page.getByRole('dialog', { name: 'New appointment' });
  const day = booking.getByRole('textbox', { name: /^Date/ });
  await day.fill('12/11/2026');
  const read = booking.getByText('Thu 12 Nov 2026 · in 58 days', { exact: true });
  await expect(read).toBeVisible();
  await expect(day).toHaveValue('12/11/2026');
  expect(await vietnameseIn(page, read)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(booking).toBeHidden();

  // A table: the days of the Appointments list in dd/mm/yyyy.
  const list = page.getByRole('table', { name: 'Appointment list' });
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
  await menu.getByRole('menuitemradio').filter({ hasNotText: /^All/ }).first().click();
  await expect(menu).toBeHidden();
  // The scope of one RM, whatever the order of the menu: the pill names the RM, not a team nor all.
  await expect(page.getByRole('button', { name: /^View: / })).not.toHaveAccessibleName(
    /^View: (All|Team .+)$/,
  );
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
  // A Custom period: its block of appointments, and no comparison with the previous period.
  await pill.getByRole('button').nth(1).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  await layer.getByRole('radio', { name: 'Custom', exact: true }).click();
  await layer.getByRole('textbox', { name: 'From' }).fill('01/09/2026');
  const end = layer.getByRole('textbox', { name: 'To' });
  await end.fill('10/09/2026');
  await end.press('Enter');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(main.getByRole('region', { name: 'Appointments · whole period' })).toBeVisible();
  await expect(
    main.getByText('A Custom period is not compared with the previous period').first(),
  ).toBeVisible();
  await expectEnglishPage(page, 'Overview, a Custom period');

  await page.getByRole('link', { name: 'Forecast' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forecast');
  await expect(main.getByRole('columnheader', { name: 'Stage' }).first()).toBeVisible();
  await expectEnglishPage(page, 'Forecast');

  await page.getByRole('link', { name: 'Team management' }).click();
  // The table of Forecast has links too: the link clicked is one of Team management.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Team management');
  await main.getByRole('table').getByRole('link').first().click();
  await expect(main.getByRole('button', { name: 'Edit staff member' })).toBeVisible();
  await expectEnglishPage(page, 'an RM page');
});

// T-663: at 1 280 px, six tiles in a row, "Policies submitted" ran under the arrow of its tile.
test('the labels of the six tiles of Overview in English stand clear of their arrows', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/overview');
  const metrics = page.getByRole('region', { name: 'Period metrics', exact: true });
  await expect(metrics.getByRole('region')).toHaveCount(6);
  for (const width of [1100, 1280, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    const rooms = await metrics.getByRole('region').evaluateAll((tiles) =>
      tiles.map((tile) => {
        // The words, line by line, not the box of the label, as wide as the tile.
        const words = document.createRange();
        words.selectNodeContents(tile.querySelector('h3')!);
        const end = Math.max(...[...words.getClientRects()].map((line) => line.right));
        const arrow = [...tile.querySelectorAll('a *')].find((part) => part.textContent === '→')!;
        return arrow.getBoundingClientRect().left - end;
      }),
    );
    expect(Math.min(...rooms), `at ${width}`).toBeGreaterThan(3);
  }
});

// T-659 (golden §7 Y13): the month in the words of Forecast is its short name, never its number.
test('Forecast in English names a month short: its cards, the days after it, a KPI not set', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/forecast');
  const main = page.getByRole('main');
  const region = (name: string) => main.getByRole('region', { name, exact: true });
  /** "Month 9", "month 09/2026"; not "month 15/09 – 30/09", the days of the table's head. */
  const numbered = /\bmonth \d{1,2}(\/\d{4}|(?![\d/]))/i;
  await expect(region('Forecast · Sep, from today')).toBeVisible();
  await expect(region('Runway of Sep 2026')).toBeVisible();
  const days = region('Sep by week');
  // The week of 28/09 runs into October: its row, and its days after the month.
  await expect(days).toContainText('into Oct');
  await expect(days.getByText('Oct', { exact: true })).toHaveCount(3);
  expect(await main.innerText()).not.toMatch(numbered);

  // A team with no KPI: the button that sets it.
  await main.getByTitle('Change the monthly target (KPI) of team Horizon').click();
  const dialog = page.getByRole('dialog', { name: 'Edit team' });
  await dialog.getByRole('textbox', { name: /^Monthly target \(KPI\)/ }).fill('');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(region('Runway of Sep 2026')).toContainText('Horizon: no KPI set for Sep');
  await page.getByRole('button', { name: /^View: / }).click();
  const menu = page.getByRole('menu', { name: 'View' });
  await menu
    .getByRole('menuitem')
    .filter({ has: page.getByText('Team Horizon', { exact: true }) })
    .click();
  await menu.getByRole('menuitemradio', { name: 'All of the team', exact: true }).click();
  await expect(main.getByRole('button', { name: 'Set the KPI of Sep' })).toBeVisible();
  expect(await main.innerText()).not.toMatch(numbered);
});

// G-16a: the one command of Forecast refused in English: a case size over the cap of USD in the
// list of those missing, which the field lets by and the command refuses (forecast.spec.ts).
test('Forecast in English: a case size over the cap refused in the list of those missing', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/forecast');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forecast');
  await page
    .getByRole('main')
    .getByRole('button', { name: /missing case size · fill in now$/ })
    .first()
    .click();
  const list = page.getByRole('dialog', { name: 'Appointments missing case size' });
  const row = list.getByRole('listitem').first();
  await row.getByRole('textbox').fill('150 Bil');
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(row).toContainText('The maximum is $100 Bil.');
  await expect(row.getByRole('textbox')).toHaveValue('150 Bil');
  await expectEnglishPage(page, 'Forecast, a case size over the cap');
});

// G-13 (Issue 1818): Lịch hẹn and the dialogs of an appointment read in English whole, and so does
// "Lưu ý" opened from Tổng quan, today's appointments in it. The rest of a customer's profile is
// translated by G-14a and G-14b, so only its block of appointments is read.
test('Appointments and the dialogs of an appointment in English: no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/overview');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Heads-up: / })
    .click();
  const headsUp = page.getByRole('dialog', { name: 'Heads-up' });
  await expect(headsUp.getByRole('button', { name: 'Record outcome' }).first()).toBeVisible();
  await expect(headsUp.getByText('Outcome not recorded').first()).toBeVisible();
  await expectEnglishPage(page, 'Heads-up, today');
  await page.keyboard.press('Escape');
  await expect(headsUp).toBeHidden();

  // The screen: the month calendar, the day, the list, the filter of the coordinators, a detail.
  await page.getByRole('link', { name: 'Appointments', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Appointments');
  const main = page.getByRole('main');
  const list = main.getByRole('table', { name: 'Appointment list' });
  await expect(main.getByRole('region', { name: 'September 2026 calendar' })).toBeVisible();
  await expect(main.getByRole('region', { name: 'On 15/09/2026' })).toBeVisible();
  await expect(list.getByRole('columnheader', { name: 'Outcome' })).toBeVisible();
  await expectEnglishPage(page, 'Appointments, a month');
  const coordinator = main.getByRole('combobox', { name: 'Coordinator' });
  await coordinator.selectOption({ label: 'No coordinator' });
  await expectEnglishPage(page, 'Appointments, no coordinator');
  await coordinator.selectOption({ label: 'Any' });
  await list.getByRole('row').nth(1).getByRole('button').first().click();
  const detail = page.getByRole('complementary', { name: 'Appointment details' });
  await expect(detail.getByText('Trigger', { exact: true })).toBeVisible();
  await expectEnglishPage(page, 'Appointments, a detail');

  // A new appointment today for a customer of N3: the customer's search and history, a day long
  // past (the same day next year offered), a coordinator.
  await page.getByRole('button', { name: '+ Appointment' }).click();
  const booking = page.getByRole('dialog', { name: 'New appointment' });
  await booking.getByRole('textbox', { name: /^Customer/ }).fill('K-');
  const matches = booking.getByRole('list', { name: 'Matching customers' });
  await expect(matches).toBeVisible();
  await expectEnglishPage(page, 'New appointment, the customer searched');
  await matches.getByRole('button').filter({ hasText: /N3$/ }).first().click();
  const name = (await booking.locator('b').first().textContent()) ?? '';
  const day = booking.getByRole('textbox', { name: /^Date/ });
  await day.fill('1/1');
  await expect(booking.getByText(/Did you mean 01\/01\/2027\?/)).toBeVisible();
  await expectEnglishPage(page, 'New appointment, a day long past');
  await day.fill('15/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Other' });
  await booking.getByRole('combobox', { name: 'Add a coordinator' }).selectOption({ index: 1 });
  await booking.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(booking.getByRole('button', { name: /^Remove / })).toBeVisible();
  await expectEnglishPage(page, 'New appointment, filled in');
  await booking.getByRole('button', { name: 'Create appointment' }).click();
  await expect(booking).toHaveCount(0);
  await expectEnglishPage(page, 'Appointments, the appointment created');

  // Its outcome: each status, then Met with a stage after the meeting and the next one booked.
  await detail.getByRole('button', { name: 'Record outcome' }).click();
  const outcome = page.getByRole('dialog', { name: 'Meeting outcome' });
  const status = outcome.getByRole('radiogroup', { name: 'Status' });
  await status.getByRole('radio', { name: 'No-show' }).check();
  await expect(outcome.getByText(/^No-show \/ Cancelled: /)).toBeVisible();
  await expectEnglishPage(page, 'Meeting outcome, no-show');
  await status.getByRole('radio', { name: 'Rescheduled' }).check();
  await expect(outcome.getByRole('textbox', { name: /^New date/ })).toBeVisible();
  await expectEnglishPage(page, 'Meeting outcome, rescheduled');
  await status.getByRole('radio', { name: 'Met' }).check();
  await outcome.getByRole('button', { name: 'Save outcome' }).click();
  await expect(outcome.getByText('Met needs a stage after meeting and a next step')).toBeVisible();
  await expectEnglishPage(page, 'Meeting outcome, met, fields missing');
  await outcome
    .getByRole('radiogroup', { name: 'Stage after meeting' })
    .getByRole('radio', { name: /N2/ })
    .check();
  await expect(outcome.getByText('counts as referral')).toBeVisible();
  await outcome.getByRole('textbox', { name: /^Next step/ }).fill('Send the proposal');
  await outcome
    .getByRole('textbox', { name: /^Meeting note/ })
    .fill('Keen on a plan for the children');
  const booked = outcome.getByRole('checkbox', { name: 'Book next appointment' });
  await booked.check();
  await outcome.getByRole('textbox', { name: /^Next date/ }).fill('22/9');
  await expect(outcome.getByText('On saving (one click)')).toBeVisible();
  await expectEnglishPage(page, 'Meeting outcome, met, the next one booked');
  await booked.uncheck();
  await outcome.getByRole('button', { name: 'Save outcome' }).click();
  await expect(outcome).toHaveCount(0);
  await expect(detail.getByText('N3 → N2 · Referral')).toBeVisible();
  await expectEnglishPage(page, 'Appointments, the outcome recorded');

  // A new appointment of the same customer: the meeting just held among the past ones.
  await page.getByRole('button', { name: '+ Appointment' }).click();
  await booking.getByRole('textbox', { name: /^Customer/ }).fill(name);
  await matches.getByRole('button').filter({ hasText: name }).first().click();
  await expect(booking.getByText('Meeting 2 · last met 15/09/2026')).toBeVisible();
  await expect(booking.getByRole('region', { name: 'Past appointments' })).toContainText(
    'Note: Keen on a plan for the children',
  );
  await expectEnglishPage(page, 'New appointment, the past appointments');
  await page.keyboard.press('Escape');
  await expect(booking).toHaveCount(0);

  // Editing the outcome, and deleting the appointment, which takes back the stage change.
  await detail.getByRole('button', { name: 'Edit outcome' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit meeting outcome' });
  const meetingDay = edit.getByRole('textbox', { name: /^Appointment date/ });
  await expect(meetingDay).toBeVisible();
  await expectEnglishPage(page, 'Edit meeting outcome');
  // A Met meeting moved after today: the field says so as it is typed.
  await meetingDay.fill('16/09/2026');
  await expect(edit.getByText(/^The appointment is not due yet: Met and No-show/)).toBeVisible();
  await expectEnglishPage(page, 'Edit meeting outcome, a day after today');
  await meetingDay.fill('15/09/2026');
  await edit.getByRole('button', { name: 'Delete appointment' }).click();
  const deleting = page.getByRole('dialog', { name: /^Delete the appointment of 15\/09\/2026/ });
  await expect(
    deleting.getByText("This meeting changed the customer's stage.", { exact: false }),
  ).toBeVisible();
  await expectEnglishPage(page, 'Delete appointment, a stage changed');
  // Escape goes back to the outcome being edited, then closes it.
  await page.keyboard.press('Escape');
  await expect(deleting).toHaveCount(0);
  await expect(edit).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(edit).toHaveCount(0);

  // The next appointment from it: a day past refused; then moving it, and deleting it.
  await detail.getByRole('button', { name: 'Book next appointment' }).click();
  const next = page.getByRole('dialog', { name: 'Next appointment' });
  const nextDay = next.getByRole('textbox', { name: /^Date/ });
  await nextDay.fill('1/9');
  await expect(next.getByText(/^01\/09\/2026 has passed\./)).toBeVisible();
  await expectEnglishPage(page, 'Next appointment, a day past');
  await nextDay.fill('30/9');
  await next.getByRole('button', { name: 'Create appointment' }).click();
  await expect(next).toHaveCount(0);
  await detail.getByRole('button', { name: 'Reschedule' }).click();
  const moving = page.getByRole('dialog', { name: 'Reschedule' });
  await moving.getByRole('textbox', { name: /^New date/ }).fill('1/10');
  await expect(moving.getByText('On saving', { exact: true })).toBeVisible();
  await expectEnglishPage(page, 'Reschedule');
  // G-16a: a NUL pasted into the reason, which only the command refuses (`error.INVALID_TEXT`).
  await pasteAsIs(moving.getByRole('textbox', { name: /^Reason/ }), 'Busy\u0000 week');
  await moving.getByRole('button', { name: 'Reschedule', exact: true }).click();
  await expect(moving.getByRole('alert')).toHaveText(
    'The text has a character that cannot be saved (a NUL character, or one broken when pasting): delete it, then save again.',
  );
  await expectEnglishPage(page, 'Reschedule, refused');
  await page.keyboard.press('Escape');
  await expect(moving).toHaveCount(0);
  await detail.getByRole('button', { name: 'Delete', exact: true }).click();
  const plain = page.getByRole('dialog', { name: /^Delete the appointment of 30\/09\/2026/ });
  await expect(
    plain.getByText("This appointment did not change the customer's stage.", { exact: false }),
  ).toBeVisible();
  await expectEnglishPage(page, 'Delete appointment, no stage changed');
  await page.keyboard.press('Escape');
  await expect(plain).toHaveCount(0);

  // The year: four quarters of three months, each named.
  await main
    .getByRole('radiogroup', { name: 'Period type' })
    .getByRole('radio', { name: 'Year' })
    .click();
  const year = main.getByRole('region', { name: '2026 calendar' });
  await expect(year.getByRole('group', { name: 'Q3' })).toBeVisible();
  await expect(
    year.getByRole('button', { name: /^September 2026: [\d,]+ appointments — / }),
  ).toBeVisible();
  await expectEnglishPage(page, 'Appointments, a year');

  // The block of appointments of the customer's profile.
  await main
    .getByRole('radiogroup', { name: 'Period type' })
    .getByRole('radio', { name: 'Month' })
    .click();
  await list.getByRole('row').nth(1).getByRole('button').first().click();
  await detail.getByRole('link', { name: 'Customer profile →' }).click();
  const block = main.locator('section[aria-labelledby="customer-appointments"]');
  await expect(block.getByText(/^[\d,]+ booked · [\d,]+ met$/)).toBeVisible();
  expect(await vietnameseIn(page, block)).toEqual([]);
});

/**
 * A part of a customer's profile, or a dialog over it, read in English (G-14a, Issue 1819): the
 * rest of the profile, its KYC card and KYC Intelligence, is G-14b's (Issue 1820).
 */
async function expectEnglishIn(page: Page, area: Locator, place: string) {
  expect(await vietnameseIn(page, area), place).toEqual([]);
}

// G-14a (Issue 1819): Khách hàng, its dialogs and a new customer's profile read in English. The
// screen and the New customer dialog over it are read whole; over a profile, the head, the
// timeline, the policies and each dialog, as the rest of a profile is KYC (G-14b).
test('Customers, a new customer and its profile, its stage and its policies in English: no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/customers');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Customers');
  const main = page.getByRole('main');
  for (const stage of ['N4', 'N3', 'N2', 'N1', 'On hold', 'Lost opportunity']) {
    await expect(main.getByRole('region', { name: stage, exact: true })).toBeVisible();
  }
  await expect(screenSub(page)).toHaveText(/^Open customers: [\d,]+ · closed: [\d,]+$/);
  await expectEnglishPage(page, 'Customers, Kanban');

  // The search: customers found, then none.
  const search = main.getByRole('combobox', { name: 'Find customer' });
  await search.fill('K-');
  await expect(main.getByRole('listbox', { name: 'Matching customers' })).toBeVisible();
  await expectEnglishPage(page, 'Customers, a search');
  await search.fill('zzqx');
  await expect(main.getByText('No customer matches "zzqx"')).toBeVisible();
  await expectEnglishPage(page, 'Customers, a search with no match');
  await main.getByRole('button', { name: 'Clear search' }).click();

  // The table, then a team in view with its RMs to filter by.
  const views = main.getByRole('radiogroup', { name: 'View as' });
  await views.getByRole('radio', { name: 'Table' }).click();
  const table = main.getByRole('table');
  for (const column of [
    'Customer ID',
    'Full name',
    'Stage',
    'Date of birth',
    'Policies',
    'Since',
  ]) {
    await expect(table.getByRole('columnheader', { name: column })).toBeVisible();
  }
  await expectEnglishPage(page, 'Customers, the table');
  await views.getByRole('radio', { name: 'Kanban' }).click();
  await page.getByRole('button', { name: /^View: / }).click();
  const menu = page.getByRole('menu', { name: 'View' });
  await menu
    .getByRole('menuitem')
    .filter({ has: page.getByText('Team Horizon', { exact: true }) })
    .click();
  await menu.getByRole('menuitemradio', { name: 'All of the team', exact: true }).click();
  await expect(menu).toBeHidden();
  await expect(screenSub(page)).toHaveText(/^All of Horizon · Open customers: /);
  const rms = main.getByRole('region', { name: 'RMs of team Horizon' });
  await rms.getByRole('button').nth(1).click();
  await expectEnglishPage(page, 'Customers, an RM of a team picked');
  await page.getByRole('button', { name: /^View: / }).click();
  await menu.getByRole('menuitemradio', { name: 'All', exact: true }).click();
  await expect(menu).toBeHidden();

  // A new customer: saved with no name, no RM and a date of birth that does not exist, then the
  // line under the date and what KYC records.
  await page.getByRole('button', { name: '+ Customer' }).click();
  const creating = page.getByRole('dialog', { name: 'New customer' });
  await expectEnglishPage(page, 'New customer');
  const birth = creating.getByRole('textbox', { name: /^Date of birth/ });
  await birth.fill('31/02/1984');
  await creating.getByRole('button', { name: 'Save customer' }).click();
  await expect(creating.getByText('Not saved — 3 fields need fixing')).toBeVisible();
  for (const refusal of ['Enter a name.', 'Choose the assigned RM.', 'This date does not exist.']) {
    await expect(creating.getByText(refusal, { exact: true })).toBeVisible();
  }
  await expectEnglishPage(page, 'New customer, refused');
  await creating.getByRole('textbox', { name: /^Full name/ }).fill('Quinn Harlow');
  await creating.getByRole('combobox', { name: /^Assigned RM/ }).selectOption({ index: 1 });
  await birth.fill('3/4/1984');
  await expect(creating.getByText('3 Apr 1984 · age 42', { exact: true })).toBeVisible();
  await creating.getByRole('radio', { name: 'Female' }).check();
  await expect(creating.getByText(/^The date of birth and gender are also written/)).toBeVisible();
  await expectEnglishPage(page, 'New customer, filled in');
  await creating.getByRole('button', { name: 'Save customer' }).click();
  await expect(creating).toHaveCount(0);
  await expectEnglishPage(page, 'Customers, the customer created');

  // The profile: its head, its timeline, its policies.
  await main.getByRole('link', { name: /Quinn Harlow/ }).click();
  const head = main.locator('section[aria-labelledby="customer-name"]');
  await expect(head).toContainText('since 15 Sep 2026');
  await expect(head).toContainText('Female · 3 Apr 1984 (age 42)');
  await expect(head).toContainText('No policy yet');
  await expectEnglishIn(page, head, 'the head of a profile');
  const timeline = main.getByRole('region', { name: 'Timeline' });
  await expect(timeline).toContainText('customer created');
  await expectEnglishIn(page, timeline, 'the timeline of a new customer');
  await timeline
    .getByRole('radiogroup', { name: 'Filter the timeline' })
    .getByRole('radio', { name: 'Appointments' })
    .click();
  await expect(timeline.getByText('No entries.')).toBeVisible();
  await expectEnglishIn(page, timeline, 'the timeline filtered to nothing');
  await timeline.getByRole('button', { name: 'Clear filter' }).click();
  const policies = main.getByRole('region', { name: 'Policies', exact: true });
  await expect(policies).toContainText('No policies yet.');
  await expectEnglishIn(page, policies, 'no policies yet');

  // Edit profile, which says what saving writes in KYC, and Delete customer from it.
  await head.getByRole('button', { name: 'Edit profile' }).click();
  const editing = page.getByRole('dialog', { name: 'Edit profile · Quinn Harlow' });
  await editing.getByRole('textbox', { name: /^Date of birth/ }).fill('1985');
  await expect(editing.getByText('Birth year only, 1985 · age 41 in 2026')).toBeVisible();
  await expect(editing.getByText(/\(the facts change → a new KYC version\)\.$/)).toBeVisible();
  await expectEnglishIn(page, editing, 'Edit profile');
  await editing.getByRole('button', { name: 'Delete customer…' }).click();
  const deleting = page.getByRole('dialog', { name: 'Delete Quinn Harlow?' });
  await expect(deleting.getByText('KYC notes', { exact: true })).toBeVisible();
  await expectEnglishIn(page, deleting, 'Delete customer');
  await page.keyboard.press('Escape');
  await expect(deleting).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(editing).toHaveCount(0);

  // G-16a: a change dated before the customer was created, which the command refuses.
  await head.getByRole('button', { name: 'Stage change' }).click();
  const early = page.getByRole('dialog', { name: 'Stage change · Quinn Harlow' });
  await early.getByRole('radio', { name: /^N3/ }).check();
  await early.getByRole('textbox', { name: /^Date of change/ }).fill('10/9');
  await early.getByRole('button', { name: 'Change stage' }).click();
  await expect(early.getByRole('alert')).toHaveText(
    'The change date is before the day the customer entered the current stage (15/09/2026).',
  );
  await expectEnglishPage(page, 'Stage change, refused');
  await page.keyboard.press('Escape');
  await expect(early).toHaveCount(0);

  // Stage change: up to N3 by hand, then to On hold, whose dialog offers to reopen.
  for (const [to, after] of [
    ['N3', 'up a stage'],
    ['On hold', ''],
  ] as const) {
    await head.getByRole('button', { name: 'Stage change' }).click();
    const changing = page.getByRole('dialog', { name: 'Stage change · Quinn Harlow' });
    await changing
      .getByRole('radiogroup', { name: 'New stage' })
      .getByRole('radio', { name: new RegExp(`^${to}`) })
      .check();
    await expect(changing.getByText(/^After saving:/)).toContainText(after);
    await expectEnglishIn(page, changing, `Stage change to ${to}`);
    await changing.getByRole('button', { name: 'Change stage' }).click();
    await expect(changing).toHaveCount(0);
  }
  await expect(timeline).toContainText('manual change · not a referral');
  await expectEnglishIn(page, timeline, 'the timeline of manual stage changes');
  await head.getByRole('button', { name: 'Stage change' }).click();
  const reopening = page.getByRole('dialog', { name: 'Stage change · Quinn Harlow' });
  await expect(reopening.getByText(/^A closed customer reopens only to N3/)).toBeVisible();
  await expect(reopening.getByRole('radio', { name: 'N3 reopen' })).toBeVisible();
  await expectEnglishIn(page, reopening, 'Stage change of a closed customer');
  await page.keyboard.press('Escape');
  await expect(reopening).toHaveCount(0);

  // A policy submitted in August, issued in September, cancelled, edited, then deleted.
  await policies.getByRole('button', { name: '+ Policy' }).click();
  const submitting = page.getByRole('dialog', { name: 'New policy · submitted' });
  await submitting.getByRole('textbox', { name: /^Submission date/ }).fill('20/8');
  await submitting.getByRole('textbox', { name: /^Submitted FYP/ }).fill('1,500');
  await expectEnglishIn(page, submitting, 'New policy');
  await submitting.getByRole('button', { name: 'Save policy' }).click();
  await expect(submitting).toHaveCount(0);
  await expect(policies.getByRole('listitem')).toContainText('Submitted 20/08 · $1.5K');
  await expectEnglishIn(page, policies, 'a policy submitted');
  await expect(head).toContainText('Has policy (1)');
  await expectEnglishIn(page, head, 'the head of a profile with a policy');

  await policies.getByRole('button', { name: /^Issue the policy submitted 20\/08\/2026/ }).click();
  const issuing = page.getByRole('dialog', { name: 'Issue policy' });
  await issuing.getByRole('textbox', { name: /^Issue date/ }).fill('3/9');
  await expect(issuing.getByText(/ · 14 days after the submission$/)).toBeVisible();
  await expect(issuing.getByText(/^A policy submitted in 08\/2026 still counts/)).toBeVisible();
  await expectEnglishIn(page, issuing, 'Issue policy');
  await issuing.getByRole('button', { name: 'Issue', exact: true }).click();
  await expect(issuing).toHaveCount(0);
  await expectEnglishIn(page, policies, 'a policy issued');

  await policies.getByRole('button', { name: /^Cancel the policy submitted 20\/08\/2026/ }).click();
  const cancelling = page.getByRole('dialog', { name: 'Cancel policy' });
  await expectEnglishIn(page, cancelling, 'Cancel policy');
  await cancelling.getByRole('button', { name: 'Cancel policy' }).click();
  await expect(cancelling).toHaveCount(0);
  await expectEnglishIn(page, policies, 'a policy cancelled');

  await policies.getByRole('button', { name: /^Edit the policy submitted 20\/08\/2026/ }).click();
  const changingPolicy = page.getByRole('dialog', { name: 'Edit policy · Quinn Harlow' });
  await changingPolicy.getByRole('textbox', { name: /^Issued FYP/ }).fill('1,200');
  await expect(
    changingPolicy.getByText(/^Issued FYP of 09\/2026 for RM .+: down \$300\.00$/),
  ).toBeVisible();
  await changingPolicy.getByRole('button', { name: 'Undo cancellation' }).click();
  await expectEnglishIn(page, changingPolicy, 'Edit policy');
  await changingPolicy.getByRole('button', { name: 'Delete policy…' }).click();
  const deletingPolicy = page.getByRole('dialog', {
    name: 'Delete the policy submitted 20/08/2026',
  });
  await expectEnglishIn(page, deletingPolicy, 'Delete policy');
  await deletingPolicy.getByRole('button', { name: 'Delete policy' }).click();
  await expect(deletingPolicy).toHaveCount(0);
  await expect(policies).toContainText('No policies yet.');
});

// G-14a: a customer of the English sample set with meetings and policies, its profile read in
// English where it is G-14a's: the timeline of notes, meetings and stage changes after them, and
// the policies.
test("a sample customer's timeline of meetings and policies in English", async ({ page }) => {
  await gotoDemo(page, 'USD', '#/customers');
  const main = page.getByRole('main');
  await main
    .getByRole('region', { name: 'N1', exact: true })
    .getByRole('link')
    .filter({ hasText: /\d+ polic(y|ies)/ })
    .first()
    .click();
  const head = main.locator('section[aria-labelledby="customer-name"]');
  await expect(head).toContainText(/Has policy \(\d+\)/);
  await expectEnglishIn(page, head, 'the head of a sample profile');
  const policies = main.getByRole('region', { name: 'Policies', exact: true });
  await expect(policies.getByRole('listitem').first()).toBeVisible();
  await expectEnglishIn(page, policies, 'the policies of a sample profile');

  const timeline = main.getByRole('region', { name: 'Timeline' });
  await expect(timeline).toContainText('after a meeting');
  await expect(timeline.getByRole('button', { name: /^AI extraction/ }).first()).toBeVisible();
  await expectEnglishIn(page, timeline, 'the timeline of a sample profile');
  const filter = timeline.getByRole('radiogroup', { name: 'Filter the timeline' });
  await filter.getByRole('radio', { name: 'Appointments' }).click();
  await expect(timeline.getByText(/^Meeting \d+/).first()).toBeVisible();
  await expectEnglishIn(page, timeline, 'the appointments of the timeline');
});

// The smallest window of the app (tauri.conf.json, 1 100 × 700) leaves a quarter of the year 98 px
// with the tokens of Windows, 96.5 with those of macOS: the total of a quarter stays inside it, and
// the bar of a month with no appointment reads whole (review of PR 1895). Every quarter and bar of
// both systems is read before one check, so a run names all that fail.
test('the year of Appointments in English at 1 100 × 700, either system: each total inside its quarter, an empty month read whole', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await gotoDemo(page, 'USD', '#/appointments');
  const main = page.getByRole('main');
  await main
    .getByRole('radiogroup', { name: 'Period type' })
    .getByRole('radio', { name: 'Year' })
    .click();
  const year = main.getByRole('region', { name: '2026 calendar' });
  await expect(year.getByRole('button', { name: /^December 2026: 0 appointments/ })).toBeVisible();
  const found: Record<string, string[]> = {};
  // The bars measured, one per month: a cell built otherwise finds none, and is not read as fine.
  const bars: Record<string, number> = {};
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    for (const quarter of ['Q1', 'Q2', 'Q3', 'Q4']) {
      found[`${os} ${quarter}`] = await sticksOut(year.getByRole('group', { name: quarter }));
    }
    const measured = await year.evaluate((root) =>
      [...root.querySelectorAll('button')].flatMap((month) => {
        const bar = month.querySelector(':scope > span[aria-hidden="true"]');
        return bar ? [{ cut: bar.scrollHeight > bar.clientHeight, month: month.textContent }] : [];
      }),
    );
    bars[os] = measured.length;
    found[`${os} bars cut`] = measured.flatMap(({ cut, month }) => (cut ? [month ?? ''] : []));
  }
  expect({ found, bars }).toEqual({
    found: Object.fromEntries(Object.keys(found).map((key) => [key, []])),
    bars: { win: 12, mac: 12 },
  });
});

// The other places of the shell: the foot of a long table and the page of a screen that failed,
// on Khách hàng. Only the place is read here: the screen itself is G-14a's, read whole in its case.
test('the foot of a long table and the page of a failed screen in English', async ({ page }) => {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('radio', { name: 'Table' }).click();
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

  // A new team, from Team management: saving, then saved.
  async function addTeam(name: string) {
    await page.getByRole('button', { name: '+ Team' }).click();
    const create = page.getByRole('dialog', { name: 'New team' });
    await create.getByRole('textbox', { name: 'Team name' }).fill(name);
    await create.getByRole('button', { name: 'Create team' }).click();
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
// writes in KYC and the head of its version, in English. The rest of the KYC card is G-14b's, read
// in its cases below.
test('a new customer in English: the suggested questions of the missing KYC, the profile note', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('button', { name: '+ Customer' }).click();
  const dialog = page.getByRole('dialog', { name: 'New customer' });
  await dialog.getByRole('textbox', { name: 'Full name' }).fill('Quinn Harlow');
  await dialog.getByRole('combobox', { name: 'Assigned RM' }).selectOption({ index: 1 });
  await dialog.getByRole('textbox', { name: /^Date of birth/ }).fill('1984');
  await dialog.getByRole('radio', { name: 'Female' }).check();
  await dialog.getByRole('button', { name: 'Save customer' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: /Quinn Harlow/ }).click();

  // KYC_INSUFFICIENT: the questions are open, so what they show is read.
  const kyc = page.getByRole('region', { name: 'KYC facts' });
  const questions = kyc.getByRole('group').filter({ hasText: 'Suggested questions' });
  await expect(
    questions.getByText('Would you share a little about your family — are you married at present?'),
  ).toBeVisible();
  await expect(questions.getByText('Goals & timeline')).toBeVisible();
  expect(await vietnameseIn(page, questions)).toEqual([]);

  const update = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first();
  await expect(update).toContainText('KYC update 15/09/2026');
  await expect(update).toContainText('Customer profile: birth year 1984; gender Female');
});

/** A new customer born in 1984, a woman, opened on its profile: `createKycCustomer` in English. */
async function createEnglishCustomer(page: Page, name: string) {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('button', { name: '+ Customer' }).click();
  const dialog = page.getByRole('dialog', { name: 'New customer' });
  await dialog.getByRole('textbox', { name: /^Full name/ }).fill(name);
  await dialog.getByRole('combobox', { name: /^Assigned RM/ }).selectOption({ index: 1 });
  await dialog.getByRole('textbox', { name: /^Date of birth/ }).fill('1984');
  await dialog.getByRole('radio', { name: 'Female' }).check();
  await dialog.getByRole('button', { name: 'Save customer' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: new RegExp(name) }).click();
}

/** The KYC note dialog of the profile of `name`, its controls. */
function noteDialog(page: Page, name: string) {
  const dialog = page.getByRole('dialog', { name: `KYC note · ${name}` });
  return {
    dialog,
    text: dialog.getByRole('textbox', { name: /^Note/ }),
    field: dialog.getByRole('combobox', { name: /^Field/ }),
    value: dialog.getByRole('textbox', { name: /^Value/ }),
    add: dialog.getByRole('button', { name: 'Add fact' }),
    save: dialog.getByRole('button', { name: 'Save note' }),
  };
}

/** One KYC note confirming `facts` (field label, value): `addKycNote` in English. */
async function addEnglishNote(
  page: Page,
  name: string,
  facts: readonly (readonly [string, string])[],
  note = 'Met the customer',
) {
  await page.getByRole('button', { name: '+ KYC note' }).click();
  const { dialog, text, field, value, add, save } = noteDialog(page, name);
  await text.fill(note);
  for (const [label, typed] of facts) {
    await field.selectOption({ label });
    await value.fill(typed);
    await add.click();
  }
  await save.click();
  await expect(dialog).toBeHidden();
}

/** Runs AI extraction on the note `text` of the timeline: the note, with what the AI suggests. */
async function extractFrom(page: Page, text: string) {
  const timeline = page.getByRole('region', { name: 'Timeline' });
  const noted = timeline.getByRole('listitem').filter({ hasText: text });
  await noted.getByRole('button', { name: /^AI extraction/ }).click();
  await expect(noted.getByRole('status')).toHaveText(
    'AI extraction done: suggestions to confirm below.',
  );
  return noted;
}

/** The AI's suggestions under a note, one for each fact. */
const suggestionsOf = (noted: Locator) =>
  noted.getByRole('list', { name: 'AI suggestions' }).getByRole('listitem');

/** Confirms the suggestion for `label` as a fact, the whole page read in between. */
async function confirmSuggestion(page: Page, noted: Locator, label: string) {
  const suggestion = suggestionsOf(noted).filter({ hasText: label });
  await suggestion.getByRole('button', { name: 'Confirm' }).click();
  const confirming = page.getByRole('dialog', { name: `+ Fact · ${label}` });
  await expect(confirming).toContainText('From the note of 15/09/2026 · suggested by AI');
  await expectEnglishPage(page, `Confirm fact, ${label}`);
  await confirming.getByRole('button', { name: 'Confirm fact' }).click();
  await expect(confirming).toBeHidden();
}

// A8f (Issue 2059): a note in English, asked in English: what the Mock reads in it becomes facts.
test('AI extraction of a note in English: Married and the children, confirmed as facts', async ({
  page,
}) => {
  const name = 'Morgan Wells';
  await createEnglishCustomer(page, name);
  const note = 'The customer is married and has 2 children.';
  await addEnglishNote(page, name, [], note);
  const noted = await extractFrom(page, note);
  await expect(suggestionsOf(noted)).toHaveText([
    /^AI suggests: Marital status: Married \("married"\)/,
    /^AI suggests: Number of children: 2 \("2 children"\)/,
  ]);
  await expectEnglishPage(page, 'AI extraction, two suggestions');
  await confirmSuggestion(page, noted, 'Marital status');
  await confirmSuggestion(page, noted, 'Number of children');
  const kyc = page.getByRole('region', { name: 'KYC facts' });
  await expect(kyc).toContainText('Marital status: Married');
  await expect(kyc).toContainText('Number of children: 2');
  await expectEnglishPage(page, 'two facts confirmed from suggestions');
});

// G-14b (Issue 1820): the KYC card, the KYC note dialog and its refusals, a cốt lõi conflict and
// its resolving, the KYC of the timeline and AI extraction with the Mock, on a new customer: the
// whole page read each time.
test('the KYC card, its notes, a conflict and AI extraction in English: no Vietnamese left', async ({
  page,
}) => {
  const name = 'Robin Ashby';
  await createEnglishCustomer(page, name);
  const kyc = page.getByRole('region', { name: 'KYC facts' });
  const panel = panelOf(page);
  await expect(kyc).toContainText('1/8 categories · v1');
  await expect(kyc).toContainText('Needs care: gather more KYC');
  await expect(kyc).toContainText('Birth year: 1984 · edit in the customer profile');
  await expect(panel).toContainText(
    'Needs care: gather more KYC. Still missing: Family, Occupation / income — suggested questions in the KYC facts card.',
  );
  await expectEnglishPage(page, 'a profile at KYC_INSUFFICIENT');

  // A note refused: no text, a field picked and not added, a value the field cannot hold.
  await page.getByRole('button', { name: '+ KYC note' }).click();
  const { dialog, text, field, value, add, save } = noteDialog(page, name);
  await field.selectOption({ label: 'Marital status' });
  await save.click();
  await expect(dialog.getByText(/^Each fact must go with a note that has text/)).toBeVisible();
  await expect(dialog.getByText(/^The fact being entered has not been added/)).toBeVisible();
  await expectEnglishPage(page, 'a KYC note refused');
  await text.fill('Met at the branch');
  await value.fill('Married');
  await add.click();
  await field.selectOption({ label: 'Number of children' });
  await value.fill('two');
  await add.click();
  await expect(dialog.getByRole('alert')).toHaveText(/^This value is not valid for this field/);
  await expectEnglishPage(page, 'a value its field cannot hold');
  await value.fill('2');
  await add.click();
  await field.selectOption({ label: 'Occupation' });
  // G-16a: a NUL pasted, which only the command refuses (`error.INVALID_TEXT`).
  await pasteAsIs(value, 'Doc\u0000tor');
  await add.click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'The text has a character that cannot be saved (a NUL character, or one broken when pasting): delete it, then save again.',
  );
  await expectEnglishPage(page, 'a value with a NUL');
  await value.fill('Doctor');
  await add.click();
  await expect(dialog.getByText(/^After saving: KYC v2/)).toBeVisible();
  await expectEnglishPage(page, 'a KYC note with three facts');
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(kyc).toContainText('3/8 categories · v2');
  await expectEnglishPage(page, 'the KYC card at PROFILE_DISCOVERY');

  // A cốt lõi conflict: refused on the value held, then marked, then resolved.
  await page.getByRole('button', { name: '+ KYC note' }).click();
  await text.fill('Says three children now');
  await field.selectOption({ label: 'Number of children' });
  await expect(dialog.getByText(/^Current: 2 · F\d+ \(15\/09\/2026\)$/)).toBeVisible();
  await dialog.getByRole('radio', { name: 'Mark as conflict' }).check();
  await value.fill('2');
  await add.click();
  await expect(dialog.getByRole('alert')).toHaveText(/^Cannot mark as conflict: "Number of/);
  await expectEnglishPage(page, 'a conflict refused');
  await value.fill('3');
  await add.click();
  await expect(dialog.getByRole('listitem')).toContainText(['conflict']);
  await expectEnglishPage(page, 'a KYC note with a conflict');
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(kyc).toContainText('Fields in conflict: Number of children');
  await expect(panel).toContainText('Resolve the conflict in Number of children before analyzing.');
  await expectEnglishPage(page, 'a cốt lõi conflict');
  // A third value in conflict: each value is kept apart (`markConflict` of kyc.ts), and Resolve
  // speaks of all of them, not of two (review of PR 1899).
  await page.getByRole('button', { name: '+ KYC note' }).click();
  await text.fill('Says four children now');
  await field.selectOption({ label: 'Number of children' });
  await dialog.getByRole('radio', { name: 'Mark as conflict' }).check();
  await value.fill('4');
  await add.click();
  await expectEnglishPage(page, 'a KYC note with a third value in conflict');
  await save.click();
  await expect(dialog).toBeHidden();
  await kyc.getByRole('button', { name: 'Resolve · Number of children' }).click();
  const resolving = page.getByRole('dialog', { name: 'Resolve · Number of children' });
  await expect(resolving.getByRole('radio')).toHaveCount(3);
  await expect(resolving).toContainText('Choose the right value; the others are superseded.');
  await expect(resolving).toContainText('None of these values right?');
  const resolve = resolving.getByRole('button', { name: 'Resolve', exact: true });
  await resolve.click();
  await expect(resolving.getByText('Choose the right value.')).toBeVisible();
  await expectEnglishPage(page, 'Resolve, no value chosen');
  await resolving.getByRole('radio', { name: /^"2"/ }).check();
  await expect(
    resolving.getByText('After saving: KYC v5 · KYC gate PROFILE_DISCOVERY'),
  ).toBeVisible();
  await expectEnglishPage(page, 'Resolve, a value chosen');
  await resolve.click();
  await expect(resolving).toBeHidden();
  await expectEnglishPage(page, 'a conflict resolved');

  // AI extraction with the Mock: a proposal (the other one matches a fact held), confirmed.
  const divorced = 'The customer is divorced and has 2 children.';
  await addEnglishNote(page, name, [], divorced);
  const noted = await extractFrom(page, divorced);
  await expect(suggestionsOf(noted)).toHaveText([
    /^AI suggests: Marital status: Divorced \("divorced"\)/,
  ]);
  await expect(noted).toContainText('1 suggestion matching a fact held is hidden.');
  await expectEnglishPage(page, 'AI extraction, a proposal');
  await confirmSuggestion(page, noted, 'Marital status');
  await expect(kyc).toContainText('Marital status: Divorced');
  await expectEnglishPage(page, 'a fact confirmed from a proposal');

  // Nothing found in a note in English.
  const plain = 'Wants a plan for an early retirement.';
  await addEnglishNote(page, name, [], plain);
  const plainNote = page
    .getByRole('region', { name: 'Timeline' })
    .getByRole('listitem')
    .filter({ hasText: plain });
  await plainNote.getByRole('button', { name: /^AI extraction/ }).click();
  await expect(plainNote.getByRole('status')).toHaveText('The AI found no new facts in this note.');
  await expectEnglishPage(page, 'AI extraction, nothing found');
});

// G-14b (Issue 1820): KYC Intelligence before an analysis, after a discovery and an analysis by the
// Mock, an older one viewed from its history, a ChatGPT web session refused then rejected, and the
// AI of the customer in the details of an appointment (AppointmentAi): the whole page read each
// time, what the Mock writes and the message of the app too (A8f, Issue 2059).
test('KYC Intelligence, its analyses by the Mock, its history, ChatGPT web and an appointment in English', async ({
  page,
}) => {
  await stubChatGptWeb(page);
  const name = 'Avery Lane';
  await createEnglishCustomer(page, name);
  await addEnglishNote(page, name, [
    ['Marital status', 'Married'],
    ['Number of children', '2'],
    ['Occupation', 'Doctor'],
  ]);
  const panel = panelOf(page);
  await expect(panel).toContainText('No AI analysis for this customer yet.');
  await expect(panel).toContainText(
    'Analyze: the Mock returns fixed sample sentences from 5 facts, without calling the AI (change in Settings → AI). ChatGPT web: the app copies the message and opens chatgpt.com — you paste it, then paste the answer back here. The profile’s name, customer ID and notes are not sent. What you typed in the KYC facts is sent word for word and may hold people’s names.',
  );
  await expectEnglishPage(page, 'KYC Intelligence before an analysis');

  await panel.getByRole('button', { name: 'Analyze', exact: true }).click();
  await expect(panel.getByRole('status')).toHaveText('Analysis done: the result is saved.');
  await expect(panel.getByRole('heading', { level: 3 })).toHaveText([
    'Behavioral Hypotheses first hypotheses',
    'Discovery Strategy',
    'Next Best Actions',
    'Analysis history click a row to view',
  ]);
  await expect(
    panel.getByRole('region', { name: 'Behavioral Hypotheses' }).getByRole('listitem'),
  ).toContainText(['Evidence: F1, F2Evidence level: medium · 2 facts, latest 15/09/2026']);
  await expect(panel).toContainText('Missing category: Assets / AUM');
  await expect(panel).toContainText('The customer may be open to talking about the family');
  await expect(panel).toContainText(pattern`kyc v2 · ${ENGLISH_PROMPT.discovery} · Mock · `);
  await expectEnglishPage(page, 'a discovery by the Mock');

  // Six categories, among them goals and assets: an analysis, once the discovery is STALE.
  await addEnglishNote(page, name, [
    ['Total assets', '2,000,000'],
    ['Primary goal', 'Retirement'],
    ['Risk appetite', 'Moderate'],
  ]);
  await expect(panel).toContainText(
    'KYC changed in a core field since 15/09 — consider re-analyzing.',
  );
  await expectEnglishPage(page, 'a discovery gone STALE');
  await panel.getByRole('button', { name: 'Re-analyze' }).click();
  await expect(panel.getByRole('heading', { level: 3 })).toHaveText([
    'Behavioral Hypotheses hypotheses, to be checked',
    'Needs · Pain points · Opportunity Themes',
    'Discovery Strategy',
    'Next Best Actions',
    'For reference — not a conclusion',
    'Analysis history click a row to view',
  ]);
  await expect(panel).toContainText('Psychology:');
  await expect(panel).toContainText("The customer may put the family's stability first");
  await expect(panel).toContainText(pattern`kyc v3 · ${ENGLISH_PROMPT.analysis} · Mock · `);
  await expectEnglishPage(page, 'an analysis by the Mock');
  const rows = panel.getByRole('table', { name: 'Analysis history' }).getByRole('row');
  await rows.nth(2).getByRole('button').click();
  await expect(panel).toContainText(/Viewing the analysis of 15\/09 \d\d:\d\d · kyc v2/);
  await expectEnglishPage(page, 'an older analysis viewed');
  await panel.getByRole('button', { name: '← Back to the latest' }).click();

  // ChatGPT web: the app's own message pasted back, then two answers with no JSON.
  await panel.getByRole('button', { name: 'Analyze with ChatGPT web' }).click();
  await expect(panel).toContainText('Message copied and ChatGPT opened');
  await expect(panel).toContainText(
    pattern`kyc v3 · ${ENGLISH_PROMPT.webAnalysis} · snapshot 15\/09 `,
  );
  await expectEnglishPage(page, 'a ChatGPT web session');
  const check = panel.getByRole('button', { name: 'Check and save' });
  // The message of the app, its prompt in English, pasted back into the box.
  const message = await page.evaluate(() => window.web.copied.at(-1) ?? '');
  expect(message).toMatch(/^This message has two parts/);
  expect(message).toContain('"mode":"analysis","currency":"USD"');
  await panel.getByRole('textbox', { name: 'Paste answer' }).fill(message);
  await check.click();
  await expect(panel).toContainText("This is the app's message — copy ChatGPT's answer.");
  await expectEnglishPage(page, "the app's message pasted back");
  await panel.getByRole('textbox', { name: 'Paste answer' }).fill('Sorry, I am not sure.');
  await check.click();
  await expect(panel).toContainText('The answer did not pass — 1 attempt left');
  await expect(panel.getByText('V1 · No valid JSON block', { exact: true })).toBeVisible();
  await expectEnglishPage(page, 'a ChatGPT web answer refused once');
  await panel.getByRole('textbox', { name: 'Paste answer (attempt 2 / 2)' }).fill('Still unsure.');
  await check.click();
  await expect(panel).toContainText(
    'The analysis of 15/09 was rejected: No valid JSON block (V1).',
  );
  await expectEnglishPage(page, 'a ChatGPT web analysis rejected');
  await panel.getByRole('button', { name: 'See details' }).click();
  const report = page.getByRole('dialog', { name: /^Rejected analysis of 15\/09 \d\d:\d\d$/ });
  await expect(report).toContainText('2 attempts');
  await expectEnglishPage(page, 'the report of a rejected analysis');
  await report.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(report).toBeHidden();

  // The customer's latest analysis in the details of a new appointment (review of PR 1895).
  await page.getByRole('link', { name: 'Appointments', exact: true }).click();
  await page.getByRole('button', { name: '+ Appointment' }).click();
  const booking = page.getByRole('dialog', { name: 'New appointment' });
  await booking.getByRole('textbox', { name: /^Customer/ }).fill(name);
  await booking
    .getByRole('list', { name: 'Matching customers' })
    .getByRole('button')
    .first()
    .click();
  await booking.getByRole('textbox', { name: /^Date/ }).fill('15/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Other' });
  await booking.getByRole('button', { name: 'Create appointment' }).click();
  await expect(booking).toHaveCount(0);
  const detail = page.getByRole('complementary', { name: 'Appointment details' });
  await expect(detail.getByRole('heading', { name: 'KYC Intelligence' })).toBeVisible();
  await expect(detail).toContainText(/Evidence level: \w+ · \d+ facts?, latest 15\/09\/2026/);
  await expectEnglishPage(page, 'the AI of an appointment');
});

// A8d (Issue 2057): the English sample set has the Mock analyses of an English call. The customer is
// one of the seed with an analysis on its KYC of today and two older discoveries, found by name.
test('a sample customer with AI analyses in English: the latest CURRENT, an older one STALE, no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/customers');
  await page.getByRole('combobox', { name: 'Find customer' }).fill('Isaac E. Barker');
  await page.getByRole('listbox', { name: 'Matching customers' }).getByRole('option').click();
  const panel = panelOf(page);
  await expect(panel.getByText('CURRENT', { exact: true }).first()).toBeVisible();
  await expect(panel).toContainText(pattern`kyc v\d+ · ${ENGLISH_PROMPT.analysis} · Mock · `);
  await expect(panel).toContainText("The customer may put the family's stability first");
  await expect(panel).toContainText('For reference — not a conclusion');
  await expectEnglishPage(page, 'a sample customer with an analysis');

  const rows = panel.getByRole('table', { name: 'Analysis history' }).getByRole('row');
  await expect(rows).toHaveCount(4);
  await rows.last().getByRole('button').click();
  await expect(panel).toContainText(/Viewing the analysis of .+ · kyc v\d+ STALE/);
  await expect(panel).toContainText('The customer may be open to talking about the family');
  await expectEnglishPage(page, 'an older analysis of a sample customer');
});

/** The switch of Báo cáo in English (`reportFaces` of support.ts finds the Vietnamese). */
const englishFaces = (page: Page) => page.getByRole('radiogroup', { name: 'Report view' });

/** The five tables of Sổ số, by the names of their tabs. */
const LEDGER_TABLES = ['Results', 'Conversion', 'Appointments', 'Customers', 'Policies cancelled'];

/** A kind of period picked on the pill of the toolbar, its layer closed. */
async function pickEnglishKind(page: Page, kind: string) {
  await englishPill(page).getByRole('button').nth(1).click();
  const layer = page.getByRole('dialog', { name: 'Choose a period' });
  await layer.getByRole('radio', { name: kind, exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
}

/** Every cell of every sheet of `workbook`, and the name of each sheet, that reads Vietnamese. */
function vietnameseCells(workbook: Awaited<ReturnType<typeof readWorkbook>>) {
  return workbook.worksheets.flatMap((sheet) => {
    const found = isVietnamese(sheet.name) ? [`${sheet.name}: its name`] : [];
    sheet.eachRow((row) =>
      row.eachCell((cell) => {
        if (isVietnamese(cell.text)) found.push(`${sheet.name}!${cell.address}: ${cell.text}`);
      }),
    );
    return found;
  });
}

/** The scope of the toolbar set to team Horizon from All, as the Overview case does. */
async function pickEnglishTeam(page: Page) {
  const menu = page.getByRole('menu', { name: 'View' });
  await page.getByRole('button', { name: /^View: / }).click();
  await menu
    .getByRole('menuitem')
    .filter({ has: page.getByText('Team Horizon', { exact: true }) })
    .click();
  await menu.getByRole('menuitemradio', { name: 'All of the team', exact: true }).click();
  await expect(menu).toBeHidden();
}

/** Then one of its RMs: the menu opens on the team in view. */
async function pickEnglishRm(page: Page) {
  const menu = page.getByRole('menu', { name: 'View' });
  await page.getByRole('button', { name: /^View: / }).click();
  await menu.getByRole('menuitemradio').filter({ hasNotText: /^All/ }).first().click();
  await expect(menu).toBeHidden();
}

// G-15 (Issue 1821): Báo cáo read in English whole, Bản tin first: every page, in print preview
// too, for All, a team and an RM, and for a period not started; the export line and the file it
// downloads.
test('Reports in English: every page of the Briefing and the export: no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/reports');
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Reports');
  await expect(main.getByRole('article', { name: /^Page \d of 4$/ })).toHaveCount(4);
  await expectEnglishPage(page, 'the Briefing, All');
  const preview = page.getByRole('button', { name: 'Print preview' });
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'true');
  await expectEnglishPage(page, 'the Briefing in print preview');
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'false');

  // The export line, and every sheet of the file in English: names, headings, words, the marks.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export to Excel' }).click();
  const file = await download;
  const name = 'report_2026-09_all_2026-09-15.xlsx';
  expect(file.suggestedFilename()).toBe(name);
  await expect(page.getByRole('status').filter({ hasText: 'Report exported' })).toHaveText(
    `Report exported · 7 sheets: ${name}`,
  );
  await expectEnglishPage(page, 'the export line');
  expect(vietnameseCells(await readWorkbook(file))).toEqual([]);

  // A team, then one of its RMs: the Briefing of each; then a period not started.
  await pickEnglishTeam(page);
  await expect(main.getByRole('article', { name: /^Page \d of 4$/ })).toHaveCount(4);
  await expectEnglishPage(page, 'the Briefing, team Horizon');
  await pickEnglishRm(page);
  await expect(main.getByRole('article', { name: /^Page \d of 3$/ })).toHaveCount(3);
  await expectEnglishPage(page, 'the Briefing, an RM');
  await englishPill(page).getByRole('button', { name: 'Next period' }).click();
  await expect(main.getByRole('article', { name: 'Page 1 of 1' })).toBeVisible();
  await expectEnglishPage(page, 'the Briefing of a period not started');
});

// G-15 (Issue 1821): Sổ số read in English whole: of an RM, then of All, its five tables either way
// of grouping the rows, over a Month, a Year and a Week, the marks of a Month, and a period not
// started with its empty list of cancelled policies.
test('Reports in English: the five tables of the Ledger, by team and by interval: no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/reports');
  const main = page.getByRole('main');
  await englishFaces(page).getByRole('radio', { name: 'Ledger' }).click();
  const tabs = main.getByRole('radiogroup', { name: 'Ledger tables' });
  await pickEnglishTeam(page);
  await pickEnglishRm(page);
  await expect(main.getByText('By interval · single-RM view')).toBeVisible();
  await expectEnglishPage(page, 'the Ledger, an RM');
  await page.getByRole('button', { name: /^View: / }).click();
  const menu = page.getByRole('menu', { name: 'View' });
  await menu.getByRole('menuitemradio', { name: 'All', exact: true }).click();
  await expect(menu).toBeHidden();
  const rows = main.getByRole('radiogroup', { name: 'Row grouping' });
  await expect(rows.getByRole('radio')).toHaveText(['By team', 'By interval']);
  const results = main.getByRole('table', { name: 'Results' });
  await results.getByRole('button', { name: 'Horizon' }).click();
  await expect(results.getByRole('rowheader', { name: 'Total', exact: true })).toBeVisible();
  await expectEnglishPage(page, 'the Ledger, Results by team, a team open');
  for (const kind of ['Month', 'Year', 'Week']) {
    if (kind !== 'Month') await pickEnglishKind(page, kind);
    for (const grouping of ['By team', 'By interval']) {
      await tabs.getByRole('radio', { name: 'Results' }).click();
      await rows.getByRole('radio', { name: grouping }).click();
      for (const table of LEDGER_TABLES) {
        await tabs.getByRole('radio', { name: table }).click();
        await expect(main.getByRole('region', { name: table, exact: true })).toBeVisible();
        await expectEnglishPage(page, `the Ledger of a ${kind}, ${table}, ${grouping}`);
      }
    }
  }
  // The marks of a Month: a week cut at the start of the month, the week of today counted to it.
  await pickEnglishKind(page, 'Month');
  await tabs.getByRole('radio', { name: 'Results' }).click();
  await rows.getByRole('radio', { name: 'By interval' }).click();
  await expect(results.getByRole('columnheader').first()).toHaveText('Week');
  await expect(results.getByRole('rowheader')).toHaveText([
    '01–06/09 (Tue–Sun)',
    '07–13/09',
    '14–20/09 (up to 15/09)',
    '21–27/09',
    '28–30/09',
    'Total',
  ]);

  // A period not started, and its empty list of cancelled policies.
  await englishPill(page).getByRole('button', { name: 'Next period' }).click();
  await expect(main.getByText('Period has not started').first()).toBeVisible();
  await expectEnglishPage(page, 'the Ledger of a period not started');
  await tabs.getByRole('radio', { name: 'Policies cancelled' }).click();
  await expect(main.getByText('No policies cancelled in this period')).toBeVisible();
  await expectEnglishPage(page, 'the Ledger, no policies cancelled');
});

/** The list of teams in English (`teamList` of team.spec.ts finds the Vietnamese). */
const englishTeamList = (page: Page) => page.getByRole('region', { name: 'Teams', exact: true });

/** The card of a team's members in English. */
const englishMembers = (page: Page, team: string) =>
  page.getByRole('main').getByRole('region', { name: `Members of team ${team}` });

// G-15 (Issue 1821): Team & nhân sự read in English whole: the teams, a team's card and the support
// staff; New team and Edit team with the monthly target (KPI), a name taken, an empty team deleted
// and one with people refused; New staff member refused without a team, Edit staff member with
// changes not saved, the delete of a person with no data and the refusals of an RM and of the IS
// who still have some; then the page of an RM.
test('Team management, its dialogs and an RM page in English: no Vietnamese left', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/team');
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Team management');
  await expect(screenSub(page)).toHaveText(/^Teams: 3 · TL: 3 · RM: \d+ · support staff: 3$/);
  for (const team of ENGLISH_TEAMS) {
    await expect(
      englishTeamList(page).getByRole('button', { name: new RegExp(`^${team} TL · \\d+ RMs$`) }),
    ).toBeVisible();
  }
  await englishTeamList(page)
    .getByRole('button', { name: /^Horizon / })
    .click();
  const horizon = englishMembers(page, 'Horizon');
  for (const column of ['Full name', 'Role', 'Open customers', 'Appts, 30 days']) {
    await expect(horizon.getByRole('columnheader', { name: column })).toBeVisible();
  }
  await expect(horizon.getByRole('columnheader', { name: 'Policies in 2026' })).toBeVisible();
  await expect(main.getByRole('region', { name: 'Support staff' })).toContainText(
    'IS, BD and BDM coordinate appointments and can review outcomes',
  );
  await expectEnglishPage(page, 'Team management, team Horizon');

  // New team: a name taken, then a new team with its monthly target (KPI), edited, then deleted.
  await page.getByRole('button', { name: '+ Team' }).click();
  const creating = page.getByRole('dialog', { name: 'New team' });
  const teamName = creating.getByRole('textbox', { name: 'Team name' });
  await expectEnglishPage(page, 'New team');
  await teamName.fill('Horizon');
  await creating.getByRole('button', { name: 'Create team' }).click();
  await expect(teamName).toHaveAttribute('aria-invalid', 'true');
  await expect(teamName).toHaveAccessibleDescription('There is already a team "Horizon".');
  await expectEnglishPage(page, 'New team, a name taken');
  await teamName.fill('Pioneer');
  await creating.getByRole('textbox', { name: /^Monthly target \(KPI\) 09\/2026/ }).fill('9000');
  await creating.getByRole('button', { name: 'Create team' }).click();
  await expect(creating).toBeHidden();
  const pioneer = englishMembers(page, 'Pioneer');
  await expect(pioneer).toContainText('The team has no RM yet.');
  await expect(
    englishTeamList(page).getByRole('button', { name: /^Pioneer / }),
  ).toHaveAccessibleName('Pioneer no TL yet · 0 RMs');
  await expect(pioneer.getByRole('button', { name: '+ Add TL' })).toBeVisible();
  await expectEnglishPage(page, 'a new team, no RM yet');
  await pioneer.getByRole('button', { name: 'Edit team' }).click();
  const editing = page.getByRole('dialog', { name: 'Edit team' });
  await editing.getByRole('textbox', { name: /^Monthly target \(KPI\) 09\/2026/ }).fill('12000');
  await expectEnglishPage(page, 'Edit team');
  await editing.getByRole('button', { name: 'Save' }).click();
  await expect(editing).toBeHidden();
  await expect(page.getByText('Monthly target (KPI) 09/2026 set for Pioneer')).toBeVisible();
  await expectEnglishPage(page, 'a monthly target (KPI) set');
  await pioneer.getByRole('button', { name: 'Delete team' }).click();
  const deleting = page.getByRole('dialog', { name: 'Delete team Pioneer?' });
  await expect(deleting).toContainText('A soft delete');
  await expectEnglishPage(page, 'Delete team, an empty one');
  await deleting.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(deleting).toBeHidden();
  await expect(englishTeamList(page).getByRole('button')).toHaveCount(3);
  await englishTeamList(page)
    .getByRole('button', { name: /^Horizon / })
    .click();
  await horizon.getByRole('button', { name: 'Delete team' }).click();
  const refused = page.getByRole('dialog', { name: 'Delete team Horizon?' });
  await refused.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(refused.getByRole('alert')).toHaveText(
    'The team still has staff: move or delete all of them before deleting the team.',
  );
  await expectEnglishPage(page, 'Delete team, refused while it has people');
  await refused.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(refused).toBeHidden();

  // New staff member: refused as an RM without a team, then added as an IS, edited and deleted.
  await page.getByRole('button', { name: '+ Staff' }).click();
  const adding = page.getByRole('dialog', { name: 'New staff member' });
  await adding.getByRole('textbox', { name: 'Full name' }).fill('Jordan Blake');
  await adding.getByRole('radio', { name: 'RM', exact: true }).check();
  const team = adding.getByRole('combobox', { name: 'Team' });
  await team.selectOption('');
  await expectEnglishPage(page, 'New staff member');
  await adding.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(team).toHaveAttribute('aria-invalid', 'true');
  await expect(team).toHaveAccessibleDescription('Every RM must belong to a team.');
  await expectEnglishPage(page, 'New staff member, an RM without a team');
  // G-16a: a second TL of a team, then an IS given a team, both refused by the command.
  await adding.getByRole('radio', { name: 'TL', exact: true }).check();
  await team.selectOption({ label: 'Horizon' });
  await adding.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(adding.getByRole('alert')).toHaveText(/^This team already has a TL: .+\.$/);
  await expectEnglishPage(page, 'New staff member, a second TL');
  await adding.getByRole('radio', { name: 'IS', exact: true }).check();
  await team.selectOption({ label: 'Horizon' });
  await adding.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(team).toHaveAccessibleDescription(
    'IS, BD and BDM belong to no team: clear the team.',
  );
  await expectEnglishPage(page, 'New staff member, an IS given a team');
  await team.selectOption('');
  await adding.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(adding).toBeHidden();
  const support = main.getByRole('region', { name: 'Support staff' });
  await support.getByRole('button', { name: 'Edit Jordan Blake', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit staff member' });
  await edit.getByRole('textbox', { name: 'Full name' }).fill('Jordan Blakely');
  await edit.getByRole('button', { name: 'Delete staff member', exact: true }).click();
  await expect(edit.getByRole('alert')).toHaveText(
    'There are unsaved changes: Save to keep them, or discard them to delete the staff member.',
  );
  await expectEnglishPage(page, 'Edit staff member, changes not saved');
  await edit
    .getByRole('button', { name: 'Discard changes and delete the staff member', exact: true })
    .click();
  const confirm = page.getByRole('dialog', { name: 'Delete Jordan Blake?' });
  await expect(confirm).toContainText('A soft delete');
  await expectEnglishPage(page, 'Delete a staff member with no data');
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText('Staff member moved to Trash')).toBeVisible();

  // The refusals of 9b: an RM with customers and records, the IS who joins appointments.
  const rm = horizon
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: 'RM', exact: true }) })
    .first();
  const rmName = (await rm
    .getByRole('button', { name: /^Edit / })
    .getAttribute('aria-label'))!.slice('Edit '.length);
  await rm.getByRole('button', { name: /^Edit / }).click();
  await edit.getByRole('button', { name: 'Delete staff member', exact: true }).click();
  const keptRm = page.getByRole('dialog', { name: `Delete ${rmName}?` });
  await expect(keptRm.getByRole('alert')).toContainText(
    'Cannot delete yet — this staff member (RM) still has data',
  );
  await expect(keptRm.getByRole('alert')).toContainText(/\d+ assigned customers?/);
  await expect(keptRm.getByRole('alert')).toContainText(
    /Recorded for this RM — appointments: [\d,]+, policies: [\d,]+/,
  );
  await expectEnglishPage(page, 'Delete an RM who still has data');
  await keptRm.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(keptRm).toBeHidden();
  // G-16a: that RM made an IS, refused while they have data (`error.PERSON_IN_USE`).
  await rm.getByRole('button', { name: /^Edit / }).click();
  await edit.getByRole('radio', { name: 'IS', exact: true }).check();
  await edit.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(edit.getByRole('alert')).toHaveText(/^Data still points to this staff member/);
  await expectEnglishPage(page, 'Edit staff member, an RM with data made an IS');
  await edit.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(edit).toBeHidden();
  const is = support.getByRole('listitem').filter({ has: page.getByText('IS', { exact: true }) });
  const isName = (await is
    .getByRole('button', { name: /^Edit / })
    .getAttribute('aria-label'))!.slice('Edit '.length);
  await is.getByRole('button', { name: /^Edit / }).click();
  await edit.getByRole('button', { name: 'Delete staff member', exact: true }).click();
  const keptIs = page.getByRole('dialog', { name: `Delete ${isName}?` });
  await expect(keptIs.getByRole('alert')).toContainText(/Coordinator of [\d,]+ appointments?/);
  await expectEnglishPage(page, 'Delete the IS who still joins appointments');
  await keptIs.getByRole('button', { name: 'Close', exact: true }).click();

  // The page of an RM, from their name.
  await horizon.getByRole('table').getByRole('link').first().click();
  await expect(main.getByRole('button', { name: 'Edit staff member' })).toBeVisible();
  await expectEnglishPage(page, 'an RM page');
});

/**
 * The tables of `box` wider than what holds them, by how far: such a table scrolls sideways, though
 * up to the padding of its card (12 px on the Ledger) it ends inside the card, where `sticksOut`
 * names nothing.
 */
const scrolledTables = (box: Locator) =>
  box.getByRole('table').evaluateAll((tables) =>
    tables.flatMap((table) => {
      const holder = table.parentElement!;
      const more = holder.scrollWidth - holder.clientWidth;
      return more > 0 ? [`table "${table.getAttribute('aria-label')}" scrolls ${more}px`] : [];
    }),
  );

// The smallest window of the app (tauri.conf.json, 1 100 × 700), with the tokens of Windows then of
// macOS: each table of Sổ số fits its card with its headings on one line (review of PR 1402), every
// team open too, and so does the table of a team's members (review #1408), though English headings
// are the longer; no table scrolls sideways. The system font of macOS is wider than Segoe UI: only
// WebKit on the Mac measures it (run 50130552588). Every place of both systems is read before one
// check, so a run names all that fail.
test('the Ledger and Team management in English at 1 100 × 700, either system: no table goes past its card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await gotoDemo(page, 'USD', '#/reports');
  const main = page.getByRole('main');
  const found: Record<string, string[]> = {};
  const read = (place: string, box: Locator) => readFit(page, found, place, box, scrolledTables);
  await englishFaces(page).getByRole('radio', { name: 'Ledger' }).click();
  const tabs = main.getByRole('radiogroup', { name: 'Ledger tables' });
  const rows = main.getByRole('radiogroup', { name: 'Row grouping' });
  for (const grouping of ['By team', 'By interval']) {
    await tabs.getByRole('radio', { name: 'Results' }).click();
    await rows.getByRole('radio', { name: grouping }).click();
    for (const table of LEDGER_TABLES) {
      await tabs.getByRole('radio', { name: table }).click();
      const card = main.getByRole('region', { name: table, exact: true });
      await expect(card.getByRole('table')).toBeVisible();
      await read(`the Ledger, ${table}, ${grouping}`, card);
    }
  }
  // Every team open, in Results, stays open in the other tables by team: the names of the RMs go
  // under their team's in the first column.
  await tabs.getByRole('radio', { name: 'Results' }).click();
  await rows.getByRole('radio', { name: 'By team' }).click();
  const results = main.getByRole('table', { name: 'Results', exact: true });
  for (const team of ENGLISH_TEAMS) {
    const button = results.getByRole('button', { name: team, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
  }
  for (const table of LEDGER_TABLES.filter((name) => name !== 'Policies cancelled')) {
    await tabs.getByRole('radio', { name: table }).click();
    const card = main.getByRole('region', { name: table, exact: true });
    await expect(card.getByRole('button', { expanded: true })).toHaveCount(ENGLISH_TEAMS.length);
    await read(`the Ledger, ${table}, every team open`, card);
  }
  await page.getByRole('link', { name: 'Team management' }).click();
  await englishTeamList(page)
    .getByRole('button', { name: /^Horizon / })
    .click();
  const horizon = englishMembers(page, 'Horizon');
  await expect(horizon.getByRole('button', { name: /^Edit / }).first()).toBeVisible();
  await read('the members of team Horizon', horizon);
  expect(found).toEqual(Object.fromEntries(Object.keys(found).map((key) => [key, []])));
});

/** The card of the backups of Settings → Data, in English. */
const backupCard = (page: Page) => page.getByRole('region', { name: 'Export / import backup' });

/** A backup file chosen at Import backup. */
async function chooseBackup(page: Page, name: string, text: string) {
  await backupCard(page)
    .getByLabel('Import backup')
    .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
}

// G-16a (Issue 1822): Settings in English in web mode, in the smallest window: Data, a backup
// exported, four files refused, one imported with its AI settings no longer valid, Reload asked; AI
// with the Mock alone; Trash with a customer, a team and its RM deleted, a filter, a restore blocked
// and one made, then Empty Trash. Each place is read with the tokens of Windows, then of macOS,
// whose system font is wider than Segoe UI (only WebKit on the Mac measures it), and every place is
// read before one check, so a run names all that fail.
test('Settings in English at 1 100 × 700, either system: Data, AI and Trash, their dialogs and refusals', async ({
  page,
}) => {
  // The longest sweep of the file: 25 s of the default 30 on the WebKit job (review of PR 1903).
  test.setTimeout(90_000);
  // A file over the limit by its size alone, as backup.spec.ts makes one.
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
  });
  await page.setViewportSize({ width: 1100, height: 700 });
  await gotoDemo(page, 'USD', '#/settings');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  const found: Record<string, string[]> = {};
  const sideways = async (box: Locator) => ((await scrolls(box)) ? ['scrolls sideways'] : []);
  const fits = (place: string, box: Locator = main) => readFit(page, found, place, box, sideways);

  await expect(main.getByRole('region', { name: 'Data file' })).toContainText(
    /Contents\s*Teams: 3 · staff: \d+ · customers: [\d,]+ · appointments: [\d,]+ · policies: [\d,]+/,
  );
  await expectEnglishPage(page, 'Settings → Data');
  await fits('Settings → Data');
  const download = page.waitForEvent('download');
  await backupCard(page).getByRole('button', { name: 'Export backup' }).click();
  const exported = await download;
  const name = exported.suggestedFilename();
  const text = await readFile(await exported.path(), 'utf8');
  await expect(backupCard(page).getByRole('status')).toHaveText(
    new RegExp(`^Backup exported: ${name.replaceAll('.', '\\.')} · [\\d,.]+ (KB|MB)$`),
  );
  await expectEnglishPage(page, 'a backup exported');

  const refused = page.getByRole('dialog', { name: 'Cannot import the file' });
  const backup = JSON.parse(text) as { schemaVersion: number; tables: { settings: object[] } };
  const euro = text.replace(
    '"key":"currency","value_json":"\\"USD\\""',
    '"key":"currency","value_json":"\\"EUR\\""',
  );
  expect(euro).not.toBe(text);
  for (const [file, body, reason] of [
    ['old.p2backup', '{"format":"project2-backup","tables":{}}', 'exported by Heritas L-CRM'],
    [
      'newer.p2cbackup',
      JSON.stringify({ ...backup, schemaVersion: backup.schemaVersion + 1 }),
      'Update the app, then import again.',
    ],
    ['euro.p2cbackup', euro, 'The file uses EUR; the open data uses USD'],
    ['big.p2cbackup', '{}', 'The file may be a backup of a large set of data'],
  ] as const) {
    await chooseBackup(page, file, body);
    await expect(refused.getByRole('alert')).toContainText(reason);
    await expectEnglishPage(page, `a file refused: ${file}`);
    await fits(`a file refused: ${file}`, refused);
    await refused.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(refused).toBeHidden();
  }

  // Imported back, Settings → AI in it as no app writes them (settings-ai.spec.ts).
  const ai = { provider: 'OPENCODE_GO', opencodePlan: 'CREDIT', model: 'deepseek-v4-pro' };
  backup.tables.settings = [
    ...backup.tables.settings.filter((row) => (row as { key: string }).key !== 'ai'),
    {
      key: 'ai',
      value_json: JSON.stringify({ ...ai, reasoning: 'DEFAULT' }),
      updated_at: '2026-10-09T08:00:00.000Z',
    },
  ];
  await chooseBackup(page, name, JSON.stringify(backup));
  const replace = page.getByRole('dialog', { name: 'Replace all data?' });
  await expect(replace).toContainText(/schema v\d+ \(same as the app\)/);
  await expect(replace).toContainText(/In the file\s*Teams: 3 · staff: \d+/);
  await expectEnglishPage(page, 'Replace all data?');
  await fits('Replace all data?', replace);
  await replace.getByRole('button', { name: 'Replace data', exact: true }).click();
  await expect(replace).toBeHidden();
  await expect(backupCard(page).getByRole('status')).toHaveText(
    /^Imported the backup exported at /,
  );
  await expectEnglishPage(page, 'a backup imported');
  await main
    .getByRole('region', { name: 'Replace all data' })
    .getByRole('button', { name: 'Reload…' })
    .click();
  const reload = page.getByRole('dialog', { name: 'Reload sample data?' });
  await expect(reload).toContainText(
    /\(customers: [\d,]+, appointments: [\d,]+, policies: [\d,]+\) is replaced with new sample data, anchored on 15\/09\/2026\./,
  );
  await expect(reload.getByRole('textbox', { name: 'Type RELOAD to confirm' })).toBeVisible();
  await expectEnglishPage(page, 'Reload sample data?');
  await fits('Reload sample data?', reload);
  await page.keyboard.press('Escape');
  await expect(reload).toBeHidden();

  // AI: the Mock alone in web mode, the settings imported no longer valid until chosen again.
  await nav.getByRole('button', { name: 'AI' }).click();
  await expect(page.getByRole('note')).toHaveText(
    'The saved AI settings are not valid (the model "deepseek-v4-pro" is no longer in the list) — using the defaults: Mock · DeepSeek V4.1 Flash · Default. Choose again to save.',
  );
  const provider = page.getByRole('radiogroup', { name: 'Provider' });
  await expect(provider).toContainText('OpenCode is only in the desktop app.');
  await expect(main.getByRole('region', { name: 'Check connection' })).toContainText(
    'Mock runs in the app and needs no connection.',
  );
  const sent = main.getByRole('region', { name: 'Data sent' });
  await expect(sent).toContainText(
    'The profile’s name and customer ID, the RM name, KYC notes, appointments and policies are not sent. What you typed in the facts is sent word for word and may hold people’s names.',
  );
  await expect(sent).toContainText(
    'you paste the KYC facts (without the profile’s name or customer ID; what you typed in them stays word for word and may hold people’s names) into your own ChatGPT account',
  );
  await expectEnglishPage(page, 'Settings → AI');
  await fits('Settings → AI');
  await provider.getByRole('radio', { name: 'Mock' }).click();
  await expect(page.getByRole('note')).toHaveCount(0);

  // Into Trash: a customer with its records, an RM of a new team, then that team.
  await page.getByRole('link', { name: 'Appointments', exact: true }).click();
  const row = main.getByRole('table', { name: 'Appointment list' }).getByRole('row').nth(1);
  const customer = ((await row.getByRole('button').first().textContent()) ?? '').trim();
  await row.getByRole('button').first().click();
  await page
    .getByRole('complementary', { name: 'Appointment details' })
    .getByRole('link', { name: 'Customer profile →' })
    .click();
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await page
    .getByRole('dialog', { name: `Edit profile · ${customer}` })
    .getByRole('button', { name: 'Delete customer…' })
    .click();
  await page
    .getByRole('dialog', { name: `Delete ${customer}?` })
    .getByRole('button', { name: 'Delete customer' })
    .click();
  await expect(page.getByText('Customer moved to Trash')).toBeVisible();
  await page.getByRole('link', { name: 'Team management' }).click();
  await page.getByRole('button', { name: '+ Team' }).click();
  const creating = page.getByRole('dialog', { name: 'New team' });
  await creating.getByRole('textbox', { name: 'Team name' }).fill('Pioneer');
  await creating.getByRole('button', { name: 'Create team' }).click();
  await expect(creating).toBeHidden();
  await page.getByRole('button', { name: '+ Staff' }).click();
  const adding = page.getByRole('dialog', { name: 'New staff member' });
  await adding.getByRole('textbox', { name: 'Full name' }).fill('Jordan Blake');
  await adding.getByRole('radio', { name: 'RM', exact: true }).check();
  await adding.getByRole('combobox', { name: 'Team' }).selectOption({ label: 'Pioneer' });
  await adding.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(adding).toBeHidden();
  const pioneer = englishMembers(page, 'Pioneer');
  await pioneer.getByRole('button', { name: 'Edit Jordan Blake' }).click();
  await page
    .getByRole('dialog', { name: 'Edit staff member' })
    .getByRole('button', { name: 'Delete staff member', exact: true })
    .click();
  await page
    .getByRole('dialog', { name: 'Delete Jordan Blake?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await pioneer.getByRole('button', { name: 'Delete team' }).click();
  await page
    .getByRole('dialog', { name: 'Delete team Pioneer?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expect(englishTeamList(page).getByRole('button')).toHaveCount(3);

  await page.getByRole('link', { name: 'Settings' }).click();
  await nav.getByRole('button', { name: 'Trash' }).click();
  const trash = main.getByRole('region', { name: 'Trash', exact: true });
  const records = trash.getByRole('table', { name: 'Deleted records' });
  await expect(trash).toContainText('3 records');
  await expect(records.getByRole('row').filter({ hasText: 'Jordan Blake' })).toContainText(
    'Restore team Pioneer first.',
  );
  await expect(records.getByRole('row').filter({ hasText: customer })).toContainText(
    /restored with appointments: [\d,]+ · policies: [\d,]+ · KYC notes: [\d,]+/,
  );
  await expectEnglishPage(page, 'Trash, three records');
  await fits('Trash, three records', trash);
  await trash
    .getByRole('radiogroup', { name: 'Record kind' })
    .getByRole('radio', { name: 'Team 1' })
    .click();
  await trash.getByLabel('Search by name').fill('zzz');
  await expect(trash).toContainText('No deleted record matches.');
  await expect(trash).toContainText('Filtering by: Kind Team · Name contains "zzz".');
  await expectEnglishPage(page, 'Trash, filtered to nothing');
  await trash.getByLabel('Search by name').fill('');
  await trash
    .getByRole('radiogroup', { name: 'Record kind' })
    .getByRole('radio', { name: 'All 3' })
    .click();

  await records.getByRole('button', { name: new RegExp(`^Restore customer ${customer} `) }).click();
  const restoring = page.getByRole('dialog', { name: `Restore ${customer}?` });
  await expect(restoring).toContainText(
    /Appointments: [\d,]+ \(met: [\d,]+ · counted as referral: [\d,]+\)/,
  );
  await expectEnglishPage(page, 'Restore a customer');
  await fits('Restore a customer', restoring);
  await restoring.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(restoring).toBeHidden();
  await expect(trash.getByRole('status')).toContainText(`Restored customer ${customer}`);
  await expectEnglishPage(page, 'a customer restored');

  await trash.getByRole('button', { name: 'Empty Trash…' }).click();
  const purge = page.getByRole('dialog', { name: 'Empty Trash?' });
  await expect(purge).toContainText('2 records · every kind, whatever the filter');
  await expectEnglishPage(page, 'Empty Trash?');
  await fits('Empty Trash?', purge);
  // DR6-228: the longest kind stays on one line, as the shortest.
  const height = async (kind: string) =>
    (await purge.getByRole('term').filter({ hasText: kind }).boundingBox())!.height;
  expect(await height('Appointment')).toBe(await height('Team'));
  await purge.getByRole('textbox', { name: 'Type EMPTY TRASH to confirm' }).fill('EMPTY TRASH');
  await purge.getByRole('button', { name: 'Empty Trash', exact: true }).click();
  await expect(purge).toBeHidden();
  await expect(trash.getByRole('status')).toContainText('Trash emptied');
  await expect(trash.getByRole('status')).toContainText(
    'Deleted for good: 1 staff member · 1 team.',
  );
  await expect(trash).toContainText('Trash is empty');
  await expectEnglishPage(page, 'Trash emptied');
  expect(found).toEqual(Object.fromEntries(Object.keys(found).map((key) => [key, []])));
});

// G-16a: Settings of the exe in English, on USD data set up as the exe's first start does (`?demo=`
// is web mode's): the data file and a folder that did not open, a backup exported and imported with
// a backup first, Reload asked with one; Trash; AI on OpenCode: the plan, the key refused, saved and
// Delete key asked; Check connection, then refused.
test('Settings of the exe in English: the data file, backups first, the API key and Check connection', async ({
  page,
}) => {
  await asExe(page);
  await gotoSetup(page);
  await page.getByRole('radio', { name: /^English/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: /^USD/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: /^Sample data/ }).click();
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  await page.getByRole('link', { name: 'Settings' }).click();
  const main = page.getByRole('main');
  const file = main.getByRole('region', { name: 'Data file' });
  await expect(file).toContainText(/Location\s*C:\\Project2C-data/);
  await expect(file).toContainText('Last saved');
  await expect(file).toContainText('Each time the app opens · the 10 newest kept in');
  await expectEnglishPage(page, 'Settings → Data, the exe');
  await page.evaluate(() => (window.exe.failFolders = true));
  await file.getByRole('button', { name: 'Open folder' }).click();
  await expect(file).toContainText('Could not open the folder.');
  await expectEnglishPage(page, 'a folder that did not open');

  await backupCard(page).getByRole('button', { name: 'Export backup' }).click();
  await expect(backupCard(page).getByRole('status')).toContainText(
    'Backup exported: C:\\Project2C-data\\exports\\',
  );
  await chooseBackup(page, 'mine.p2cbackup', await page.evaluate(() => window.exe.exports[0]!));
  const replace = page.getByRole('dialog', { name: 'Replace all data?' });
  await expect(replace).toContainText('The current data is backed up first');
  await expectEnglishPage(page, 'Replace all data?, the exe');
  await replace.getByRole('button', { name: 'Back up and replace data' }).click();
  await expect(replace).toBeHidden();
  await expect(backupCard(page).getByRole('status')).toHaveText(
    /^Imported the backup exported at .+ Backup: project2c-20260915-0930\.db \(backups folder\)$/,
  );
  await expectEnglishPage(page, 'a backup imported, the exe');
  await main
    .getByRole('region', { name: 'Replace all data' })
    .getByRole('button', { name: 'Reload…' })
    .click();
  const reload = page.getByRole('dialog', { name: 'Reload sample data?' });
  await expect(reload.getByRole('button', { name: 'Back up and reload' })).toBeVisible();
  await expectEnglishPage(page, 'Reload sample data?, the exe');
  await page.keyboard.press('Escape');
  await expect(reload).toBeHidden();
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await nav.getByRole('button', { name: 'Trash' }).click();
  await expect(main.getByRole('region', { name: 'Trash', exact: true })).toContainText(
    'Trash is empty',
  );
  await expect(main).toContainText('no longer in use, after the app backs up.');
  await expectEnglishPage(page, 'Trash, the exe');

  await nav.getByRole('button', { name: 'AI' }).click();
  await page
    .getByRole('radiogroup', { name: 'Provider' })
    .getByRole('radio', { name: 'OpenCode' })
    .check();
  const plan = page.getByRole('radiogroup', { name: 'OpenCode plan' });
  await plan.getByRole('radio', { name: 'Credit' }).check();
  await page.getByRole('combobox', { name: 'Model' }).selectOption({ label: 'GLM-5.3' });
  await expect(main).toContainText('This model has not been checked with a reasoning level');
  await expectEnglishPage(page, 'Settings → AI on OpenCode');
  const key = main.getByRole('region', { name: 'OpenCode API key' });
  await expect(key).toContainText('No key yet');
  await key.getByRole('button', { name: 'Save key' }).click();
  await expect(key).toContainText('Enter a key.');
  await expectEnglishPage(page, 'a key not entered');
  await key.getByLabel('Key', { exact: true }).fill('sk-e2e-0123456789abcdef');
  await key.getByRole('button', { name: 'Save key' }).click();
  await expect(key.getByRole('status')).toHaveText('Key saved.');
  await expect(key).toContainText('Key stored');
  await expectEnglishPage(page, 'a key saved');
  await key.getByRole('button', { name: 'Delete key…' }).click();
  const deleting = page.getByRole('dialog', { name: 'Delete the OpenCode API key?' });
  await expect(deleting).toContainText('"No OpenCode API key yet"');
  await expectEnglishPage(page, 'Delete the OpenCode API key?');
  await deleting.getByRole('button', { name: 'Cancel' }).click();
  await expect(deleting).toBeHidden();
  const check = main.getByRole('region', { name: 'Check connection' });
  await check.getByRole('button', { name: 'Check connection' }).click();
  await expect(check.getByRole('status')).toHaveText('Connected · Credit · GLM-5.3');
  await expectEnglishPage(page, 'a connection checked');
  await page.evaluate(() => (window.exe.aiError = { code: 'AI_UNAUTHORIZED', httpStatus: 401 }));
  await check.getByRole('button', { name: 'Check connection' }).click();
  await expect(check.getByRole('alert')).toContainText('(HTTP 401)');
  await expectEnglishPage(page, 'a connection refused');
});

/** `expectEnglishPage`, going on when it fails: a run names every screen left in Vietnamese. */
async function softlyEnglish(page: Page, place: string) {
  expect.soft(await vietnameseTextOn(page), place).toEqual([]);
}

// T-630: web mode opens the data of Thiết lập lại in the page, not loading it again, the modules of
// the screens loaded in Vietnamese before. What they label is read as drawn: English on the new
// data, from the heads of the tables to the fields of a KYC note, its Yes / No and the period picker.
test('web mode: Thiết lập lại to English and the sample data in USD speaks English on every screen, the labels of the modules too', async ({
  page,
}) => {
  await gotoScreen(page, '/#/settings');
  await page
    .getByRole('region', { name: 'Thay toàn bộ dữ liệu' })
    .getByRole('button', { name: 'Thiết lập lại…' })
    .click();
  const confirm = page.getByRole('dialog', { name: 'Thiết lập lại từ đầu?' });
  await confirm.getByRole('textbox').fill('THIẾT LẬP LẠI');
  await confirm.getByRole('button', { name: 'Thiết lập lại', exact: true }).click();
  await page.getByRole('radio', { name: /^English/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: /^USD/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: /^Sample data/ }).click();
  await page.getByRole('button', { name: 'Get started', exact: true }).click();

  // Overview: the heads of the comparison of the teams, the line of web mode in the sidebar.
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview');
  await expect(main).toContainText('Horizon');
  await softlyEnglish(page, 'Overview, after Thiết lập lại');

  // Customers, its two views; the Ledger of Reports, its columns.
  await page.getByRole('link', { name: 'Customers', exact: true }).click();
  await expect(main.getByRole('region', { name: 'N1', exact: true })).toBeVisible();
  await softlyEnglish(page, 'Customers, after Thiết lập lại');
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await englishFaces(page).getByRole('radio', { name: 'Ledger' }).click();
  await expect(main.getByRole('table', { name: 'Results' })).toBeVisible();
  await softlyEnglish(page, 'the Ledger, after Thiết lập lại');

  // A sample profile, the filter of its timeline; a KYC note, its fields, then Yes / No.
  await page.getByRole('link', { name: 'Customers', exact: true }).click();
  await main.getByRole('region', { name: 'N1', exact: true }).getByRole('link').first().click();
  await expect(
    main.getByRole('region', { name: 'Timeline' }).getByRole('radiogroup', {
      name: 'Filter the timeline',
    }),
  ).toBeVisible();
  await softlyEnglish(page, 'a sample profile, after Thiết lập lại');
  await page.getByRole('button', { name: '+ KYC note' }).click();
  const note = page.getByRole('dialog', { name: /^KYC note · / });
  const field = note.getByRole('combobox', { name: /^Field/ });
  await expect.soft(field.locator('option', { hasText: 'Marital status' })).toHaveCount(1);
  await field.selectOption('hasProtection');
  await expect.soft(note.getByRole('radio', { name: 'Yes', exact: true })).toBeVisible();
  await expect.soft(note.getByRole('radio', { name: 'No', exact: true })).toBeVisible();
  await softlyEnglish(page, 'a KYC note, after Thiết lập lại');
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();

  // Back on Overview, the period picker (`PERIOD_LABELS`).
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await englishPill(page).getByRole('button').nth(1).click();
  await expect(page.getByRole('dialog', { name: 'Choose a period' })).toContainText(
    'A choice updates the numbers at once',
  );
  await softlyEnglish(page, 'the period picker, after Thiết lập lại');
});

// ADR-0018 §7: Nạp lại keeps the currency of the data and seeds the sample set of it.
test('reloading the simulated data of USD data seeds the English set in USD again', async ({
  page,
}) => {
  await gotoDemo(page, 'USD', '#/settings');
  const section = page.getByRole('region', { name: 'Replace all data' });
  await section.getByRole('button', { name: 'Reload…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reload sample data?' });
  await dialog.getByRole('textbox').fill('RELOAD');
  await dialog.getByRole('button', { name: 'Reload', exact: true }).click();
  await expect(section.getByRole('status')).toHaveText(
    'Sample data reloaded, anchored on 15/09/2026.',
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
      <button aria-labelledby="heard-as">X</button>
      <span id="heard-as" hidden aria-label="Close">Đóng</span>
    </main>`);
  expect(await vietnameseTextOn(page)).toEqual([]);

  // Text, the three attributes, a word typed decomposed (NFD), one for a screen reader only, text
  // straight in an element with no box (`display: contents`), even in a parent `visibility` hides
  // when its own shows it, the choice a closed select shows (not its other choices), every choice
  // of a select drawn as a list and the label of their group, the `label` a choice draws instead
  // of its text, and a hidden text a control shown names as its name or its description, or the
  // `aria-label` of that hidden element, which is what is heard of it, or else the `aria-label` of a
  // part of it.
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
      <button id="close" aria-labelledby="said-as">X</button>
      <span id="said-as" hidden aria-label="Đóng">Close</span>
      <button id="pictured" aria-labelledby="icon">x</button>
      <span id="icon" hidden><span role="img" aria-label="Biểu tượng"></span></span>
      <section id="area"><button aria-labelledby="away">X</button><button aria-describedby="far">Y</button></section>
      <span id="away" hidden>Tên ở ngoài</span>
      <span id="far" hidden>Mô tả ở ngoài</span>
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
      { text: 'Đóng', where: 'main > button#close @aria-labelledby' },
      { text: 'Biểu tượng', where: 'main > button#pictured @aria-labelledby' },
      { text: 'Tên ở ngoài', where: 'main > section#area > button @aria-labelledby' },
      { text: 'Mô tả ở ngoài', where: 'main > section#area > button @aria-describedby' },
    ]),
  );
  expect(found).toHaveLength(18);
  // `vietnameseIn` keeps what an area shows, a word typed decomposed too, and nothing else.
  expect(await vietnameseIn(page, page.locator('#cancel'))).toEqual([
    { text: 'Hủy', where: 'main > p#cancel' },
  ]);
  expect(await vietnameseIn(page, page.locator('#rm'))).toEqual([
    { text: 'Tất cả RM', where: 'main > select#rm' },
  ]);
  // A control in the area named or described from a hidden element outside it.
  expect(await vietnameseIn(page, page.locator('#area'))).toEqual([
    { text: 'Tên ở ngoài', where: 'main > section#area > button @aria-labelledby' },
    { text: 'Mô tả ở ngoài', where: 'main > section#area > button @aria-describedby' },
  ]);
});
