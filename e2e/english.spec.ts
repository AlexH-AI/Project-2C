import { expect, test, type Locator, type Page } from './fixtures';
import {
  asExe,
  gotoDemo,
  gotoSetup,
  markOs,
  pressButton,
  screenSub,
  sticksOut,
  vietnameseTextOn,
} from './support';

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
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    for (const quarter of ['Q1', 'Q2', 'Q3', 'Q4']) {
      found[`${os} ${quarter}`] = await sticksOut(year.getByRole('group', { name: quarter }));
    }
    found[`${os} bars cut`] = await year.evaluate((root) =>
      [...root.querySelectorAll('button')].flatMap((month) => {
        const bar = month.querySelector(':scope > span[aria-hidden="true"]');
        return bar && bar.scrollHeight > bar.clientHeight ? [month.textContent ?? ''] : [];
      }),
    );
  }
  expect(found).toEqual(Object.fromEntries(Object.keys(found).map((key) => [key, []])));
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
  // of its text, and a hidden text a control shown names as its name or its description, or the
  // `aria-label` of that hidden element, which is what is heard of it.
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
    ]),
  );
  expect(found).toHaveLength(15);
});
