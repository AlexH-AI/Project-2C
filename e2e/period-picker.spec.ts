import { expect, test, type Locator, type Page } from './fixtures';

import { ANCHOR_MORNING } from './anchor';
import {
  gotoDemo,
  openLedger,
  periodLayer,
  periodName,
  periodPill,
  screenSub,
  trackConsoleErrors,
} from './support';

// The clock stays on the pinned day so the app's today cannot move during a test.
const TODAY = ANCHOR_MORNING;

/**
 * Tổng quan with the layer of its period pill open: the pill has ‹ › and the name of the period,
 * the layer (`picker`) the kinds, the periods of the kind viewed or the custom dates, and "Hôm
 * nay". A step or a kind leaves it open; a period picked or "Hôm nay" closes it.
 */
async function openPicker(page: Page) {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/#/overview');
  const pill = periodPill(page);
  const picker = await periodLayer(page);
  return {
    kinds: picker.getByRole('radiogroup', { name: 'Loại kỳ' }),
    label: periodName(page),
    previous: pill.getByRole('button', { name: 'Kỳ trước' }),
    next: pill.getByRole('button', { name: 'Kỳ sau' }),
    picker,
  };
}

/**
 * Presses a step that is off and holds the focus, with the mouse: the focus stays on it. The press
 * does nothing by default, which on macOS would take the focus off it (Mac-7b, as `Button` does;
 * T-586): Windows keeps it there anyway, so the press is read out too.
 */
async function pressOffStep(page: Page, step: Locator) {
  await expect(step).toBeFocused();
  const prevented = await page.evaluateHandle(() => {
    const presses: boolean[] = [];
    window.addEventListener('mousedown', (event) => presses.push(event.defaultPrevented));
    return presses;
  });
  // Off by aria-disabled, which Playwright reads as disabled and would wait on.
  await step.click({ force: true });
  expect(await prevented.jsonValue()).toEqual([true]);
  await expect(step).toBeFocused();
}

test('opens on the current month', async ({ page }) => {
  const { kinds, label } = await openPicker(page);

  await expect(kinds.getByRole('radio', { checked: true })).toHaveText('Tháng');
  await expect(label).toHaveText('Tháng 09/2026');
  await expect(label).toHaveCSS('font-variant-numeric', 'tabular-nums');
});

// T-544: the panel lists the periods of the kind viewed (mockup tong-quan.html `periodBody`).
// A month of another year is one ‹ of the panel and one press away, with no ‹ › of the pill.
for (const screen of ['overview', 'reports'] as const) {
  test(`${screen}: March of last year is picked from the grid of months, and the numbers follow`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto(`/#/${screen}`);
    // Báo cáo opens on Bản tin; Chỉ số của kỳ is on Sổ số.
    if (screen === 'reports') await openLedger(page);
    const label = periodName(page);
    const figures =
      screen === 'overview'
        ? page.getByRole('region', { name: 'Lịch hẹn · cả tháng' })
        : page.getByRole('region', { name: 'Chỉ số của kỳ', exact: true });
    await expect(label).toHaveText('Tháng 09/2026');
    const september = await figures.textContent();

    const picker = await periodLayer(page);
    const months = picker.getByRole('group', { name: '2026' });
    await expect(months.getByRole('button')).toHaveCount(12);
    await expect(months.getByRole('button', { pressed: true })).toHaveText('Tháng 9');
    // The month of today is ringed, chosen or not.
    await expect(months.getByRole('button', { name: 'Tháng 9' })).toHaveAttribute(
      'aria-current',
      'date',
    );
    // ‹ of the panel turns its page only: the period stays until a month is picked.
    await picker.getByRole('button', { name: 'Năm trước' }).click();
    const lastYear = picker.getByRole('group', { name: '2025' });
    await expect(lastYear.getByRole('button', { pressed: true })).toHaveCount(0);
    await expect(lastYear.locator('[aria-current]')).toHaveCount(0);
    await expect(label).toHaveText('Tháng 09/2026');

    await lastYear.getByRole('button', { name: 'Tháng 3', exact: true }).click();
    await expect(picker).toBeHidden();
    await expect(label).toHaveText('Tháng 03/2025');
    await expect(label).toBeFocused();
    await expect(screenSub(page)).toContainText('Tháng 03/2025');
    await expect(figures).not.toHaveText(september ?? '');

    // "Hôm nay" of the panel is the way back.
    await (await periodLayer(page)).getByRole('button', { name: 'Hôm nay' }).click();
    await expect(label).toHaveText('Tháng 09/2026');
    await expect(figures).toHaveText(september ?? '');
  });
}

test('the panel lists the weeks and the days of a month, and every year', async ({ page }) => {
  const { kinds, label, picker, next } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  const weeks = picker.getByRole('group', { name: 'Tháng 09/2026' });
  await expect(weeks.getByRole('button')).toHaveText([
    '31/08 – 06/09',
    '07/09 – 13/09',
    '14/09 – 20/09',
    '21/09 – 27/09',
    '28/09 – 04/10',
  ]);
  await expect(weeks.getByRole('button', { pressed: true })).toHaveText('14/09 – 20/09');
  await weeks.getByRole('button', { name: '21/09 – 27/09' }).click();
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('21/09 – 27/09/2026');

  // A day: the calendar of its month under T2 … CN, the 1st under its weekday (a Tuesday).
  await periodLayer(page);
  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await expect(label).toHaveText('21/09/2026');
  const days = picker.getByRole('group', { name: 'Tháng 09/2026' });
  await expect(days.getByRole('button')).toHaveCount(30);
  await expect(days.getByRole('button', { pressed: true })).toHaveAccessibleName('21/09/2026');
  await expect(days.locator('[aria-current="date"]')).toHaveAccessibleName('15/09/2026');
  const [tuesday, first] = await Promise.all([
    days.getByText('T3', { exact: true }).boundingBox(),
    days.getByRole('button', { name: '01/09/2026' }).boundingBox(),
  ]);
  expect(first!.x).toBeCloseTo(tuesday!.x, 0);
  // ‹ › of the pill move the period, and the page of the panel follows it.
  await picker.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(picker.getByRole('group', { name: 'Tháng 10/2026' })).toBeVisible();
  await next.click();
  await expect(label).toHaveText('22/09/2026');
  await expect(days.getByRole('button', { pressed: true })).toHaveAccessibleName('22/09/2026');
  await picker.getByRole('button', { name: 'Tháng trước' }).click();
  await picker.getByRole('button', { name: '31/08/2026' }).click();
  await expect(label).toHaveText('31/08/2026');

  // The years: 1900–2100 in one list, open on the year viewed.
  await periodLayer(page);
  await kinds.getByRole('radio', { name: 'Năm' }).click();
  const years = picker.getByRole('group', { name: 'Năm' });
  await expect(years.getByRole('button')).toHaveCount(201);
  await expect(years.getByRole('button', { pressed: true })).toHaveText('2026');
  await expect(years.getByRole('button', { pressed: true })).toBeInViewport();
  await expect(picker.getByRole('button', { name: 'Năm trước' })).toHaveCount(0);
  await years.getByRole('button', { name: '2024' }).click();
  await expect(label).toHaveText('Năm 2024');
});

// T-586 (review of PR 1666): another kind opens on the page of the period viewed, as the mockup does
// (`S.at = anchor`), though its first week starts in the month before.
test('another kind keeps the month or the year viewed on the page of the panel', async ({
  page,
}) => {
  const { kinds, label, picker, next, previous } = await openPicker(page);

  await next.click();
  await expect(label).toHaveText('Tháng 10/2026');
  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await expect(label).toHaveText('28/09 – 04/10/2026');
  const october = picker.getByRole('group', { name: 'Tháng 10/2026' });
  await expect(october.getByRole('button', { pressed: true })).toHaveText('28/09 – 04/10');
  // The kind viewed pressed again changes nothing: the page stays (Owner 15/12/2026, T-625; the
  // mockup turns it to the month of the week viewed, "Lệch mockup đã biết").
  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await expect(label).toHaveText('28/09 – 04/10/2026');
  await expect(october).toBeVisible();

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(label).toHaveText('Năm 2026');
  await previous.click();
  await expect(label).toHaveText('Năm 2025');
  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await expect(label).toHaveText('30/12/2024 – 05/01/2025');
  const january = picker.getByRole('group', { name: 'Tháng 01/2025' });
  await expect(january.getByRole('button', { pressed: true })).toHaveText('30/12 – 05/01');
});

// T-586 (review of PR 1666): ‹ › of the pill move the year viewed while the layer is open, and the
// list of years follows it.
test('the list of years follows ‹ › of the pill', async ({ page }) => {
  const { kinds, label, picker, previous } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  const chosen = picker.getByRole('group', { name: 'Năm' }).getByRole('button', { pressed: true });
  await expect(chosen).toBeInViewport();
  for (let year = 2025; year >= 2011; year -= 1) {
    await previous.click();
    await expect(label).toHaveText(`Năm ${year}`);
  }
  await expect(chosen).toHaveText('2011');
  await expect(chosen).toBeInViewport();
});

test('the arrows move among the periods of the panel, Enter picks, Esc gives the focus back', async ({
  page,
}) => {
  const { label, picker } = await openPicker(page);
  const month = (name: string) => picker.getByRole('button', { name, exact: true });

  // One period is in the Tab order, the one chosen; the arrows go from it.
  await expect(picker.locator('button[aria-pressed][tabindex="0"]')).toHaveText('Tháng 9');
  await month('Tháng 9').focus();
  await page.keyboard.press('ArrowRight');
  await expect(month('Tháng 10')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(month('Tháng 7')).toBeFocused();
  await page.keyboard.press('End');
  await expect(month('Tháng 12')).toBeFocused();
  // No move past the last month.
  await page.keyboard.press('ArrowDown');
  await expect(month('Tháng 12')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(month('Tháng 1')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(label).toBeFocused();
  await expect(label).toHaveText('Tháng 09/2026');

  await periodLayer(page);
  await month('Tháng 9').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('Tháng 08/2026');
  await expect(label).toBeFocused();
});

// Tổng quan takes today from the app (T-109): the e2e build pins it to Tuesday 15/09/2026.
test('switching kind and stepping ‹ › updates the label', async ({ page }) => {
  const { kinds, label, previous, next } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await expect(label).toHaveText('14/09 – 20/09/2026');
  await next.click();
  await expect(label).toHaveText('21/09 – 27/09/2026');

  await kinds.getByRole('radio', { name: 'Ngày' }).click();
  await expect(label).toHaveText('21/09/2026');
  await previous.click();
  await expect(label).toHaveText('20/09/2026');

  await kinds.getByRole('radio', { name: 'Tháng' }).click();
  await expect(label).toHaveText('Tháng 09/2026');
  await next.click();
  await next.click();
  await expect(label).toHaveText('Tháng 11/2026');

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(label).toHaveText('Năm 2026');
  await next.click();
  await expect(label).toHaveText('Năm 2027');
});

test('custom range edits start and end and refuses a start after the end', async ({ page }) => {
  const { kinds, label, picker, next } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  const start = picker.getByRole('textbox', { name: 'Từ ngày' });
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  await expect(start).toHaveValue('01/09/2026');
  await expect(end).toHaveValue('30/09/2026');
  // In the panel each date is under its label, and a note says what a custom range goes without.
  await expect(picker.locator('label')).toHaveText(['Từ ngày', 'Đến ngày']);
  await expect(picker).toContainText(
    'Kỳ Tùy chọn tối đa 3 tháng, không so với kỳ trước và không có phần dự kiến.',
  );

  await end.fill('10/09/2026');
  await end.press('Enter');
  await expect(label).toHaveText('01/09 – 10/09/2026');
  await next.click();
  await expect(label).toHaveText('11/09 – 20/09/2026');
  await expect(start).toHaveValue('11/09/2026');

  // Each refusal says why, and both fields point to the note (DR-27).
  const reversed = 'Từ ngày phải trước hoặc trùng Đến ngày';
  await start.fill('25/09/2026');
  await start.blur();
  await expect(start).toHaveAttribute('aria-invalid', 'true');
  await expect(end).toHaveAttribute('aria-invalid', 'true');
  await expect(picker.getByText(reversed)).toBeVisible();
  await expect(start).toHaveAccessibleDescription(reversed);
  await expect(end).toHaveAccessibleDescription(reversed);
  await expect(label).toHaveText('11/09 – 20/09/2026');

  // A date that does not exist marks only its own field.
  const invalid = 'Ngày không có thật — nhập theo dd/mm/yyyy';
  await start.fill('31/02/2026');
  await start.press('Enter');
  await expect(start).toHaveAttribute('aria-invalid', 'true');
  await expect(end).toHaveAttribute('aria-invalid', 'false');
  await expect(picker.getByText(invalid)).toBeVisible();
  await expect(picker.getByText(reversed)).toHaveCount(0);
  await expect(start).toHaveAccessibleDescription(invalid);
  await expect(label).toHaveText('11/09 – 20/09/2026');

  await start.fill('12/09/2026');
  await start.press('Enter');
  await expect(label).toHaveText('12/09 – 20/09/2026');
  await expect(start).toHaveAttribute('aria-invalid', 'false');
  await expect(start).toHaveAccessibleDescription('');
  await expect(picker.getByText(invalid)).toHaveCount(0);
});

// R4: the two dates are one range. Tab from one to the other refuses nothing yet; leaving both, or
// Enter in either, applies them.
test('a custom date is refused once the focus leaves both date fields, not on Tab between them', async ({
  page,
}) => {
  const { kinds, label, picker } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  const start = picker.getByRole('textbox', { name: 'Từ ngày' });
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  const invalid = picker.getByText('Ngày không có thật — nhập theo dd/mm/yyyy');

  await start.fill('31/02/2026');
  await start.press('Tab');
  await expect(end).toBeFocused();
  await expect(start).toHaveAttribute('aria-invalid', 'false');
  await expect(invalid).toHaveCount(0);
  await end.press('Shift+Tab');
  await expect(start).toBeFocused();
  await expect(invalid).toHaveCount(0);

  await start.press('Tab');
  await end.press('Tab');
  await expect(end).not.toBeFocused();
  await expect(start).toHaveAttribute('aria-invalid', 'true');
  await expect(end).toHaveAttribute('aria-invalid', 'false');
  await expect(invalid).toBeVisible();
  await expect(label).toHaveText('01/09 – 30/09/2026');

  await start.fill('01/10/2026');
  await end.fill('31/10/2026');
  await end.press('Enter');
  await expect(label).toHaveText('01/10 – 31/10/2026');
  await start.fill('05/10/2026');
  await start.press('Enter');
  await expect(label).toHaveText('05/10 – 31/10/2026');
  await expect(invalid).toHaveCount(0);

  // A press on the words over the other date takes the focus there as Tab does, and applies
  // nothing yet (T-586, review of PR 1666).
  const reversed = picker.getByText('Từ ngày phải trước hoặc trùng Đến ngày');
  await start.fill('01/12/2026');
  await picker.getByText('Đến ngày', { exact: true }).click({ position: { x: 2, y: 2 } });
  await expect(end).toBeFocused();
  await expect(start).toHaveAttribute('aria-invalid', 'false');
  await expect(reversed).toHaveCount(0);
  await expect(label).toHaveText('05/10 – 31/10/2026');
  await end.fill('20/12/2026');
  await picker.getByText('Từ ngày', { exact: true }).click({ position: { x: 2, y: 2 } });
  await expect(start).toBeFocused();
  await expect(label).toHaveText('05/10 – 31/10/2026');
  await start.press('Enter');
  await expect(label).toHaveText('01/12 – 20/12/2026');
});

// Spec Phase 4 §3.1: a custom range runs at most 3 calendar months.
async function expectCapRefused(picker: Locator, label: Locator, shown: string) {
  const start = picker.getByRole('textbox', { name: 'Từ ngày' });
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  // Exact: the panel of the pill says the cap in its note too.
  const tooLong = picker.getByText('Kỳ Tùy chọn tối đa 3 tháng', { exact: true });

  await start.fill('01/01/2026');
  await end.fill('01/04/2026');
  await end.press('Enter');
  await expect(end).toHaveAttribute('aria-invalid', 'true');
  await expect(end).toHaveAccessibleDescription('Kỳ Tùy chọn tối đa 3 tháng');
  await expect(tooLong).toBeVisible();
  await expect(label).toHaveText(shown);

  await end.fill('31/03/2026');
  await end.press('Enter');
  await expect(label).toHaveText('01/01 – 31/03/2026');
  await expect(end).toHaveAttribute('aria-invalid', 'false');
  await expect(tooLong).toHaveCount(0);
}

test('a custom range longer than 3 months is refused with a note', async ({ page }) => {
  const { kinds, label, picker, next } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await expectCapRefused(picker, label, '01/09 – 30/09/2026');

  // A year turned into a custom range keeps its first 3 months.
  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await next.click();
  await expect(label).toHaveText('Năm 2027');
  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await expect(label).toHaveText('01/01 – 31/03/2027');
});

test('the appointments screen refuses a custom range longer than 3 months too', async ({
  page,
}) => {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/#/appointments');
  const picker = page.getByRole('group', { name: 'Kỳ thống kê' });

  await picker
    .getByRole('radiogroup', { name: 'Loại kỳ' })
    .getByRole('radio', { name: 'Tùy chọn' })
    .click();
  await expectCapRefused(picker, picker.getByRole('status'), '01/09 – 30/09/2026');
});

test('disables ‹ at year 1900 and › at year 2100 without console errors', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const { kinds, label, picker, previous, next } = await openPicker(page);

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  const start = picker.getByRole('textbox', { name: 'Từ ngày' });
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  await start.fill('01/01/1900');
  await end.fill('10/01/1900');
  await end.press('Enter');
  await expect(label).toHaveText('01/01 – 10/01/1900');
  await expect(previous).toBeDisabled();

  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(label).toHaveText('Năm 1900');
  await expect(previous).toBeDisabled();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(label).toHaveText('Năm 1901');
  await expect(previous).toBeEnabled();
  // The step that reaches the end goes off and keeps the focus it has (DR6-186).
  await previous.press('Enter');
  await expect(label).toHaveText('Năm 1900');
  await expect(previous).toBeDisabled();
  await pressOffStep(page, previous);
  await expect(label).toHaveText('Năm 1900');
  await next.click();
  await expect(label).toHaveText('Năm 1901');

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await start.fill('27/12/2100');
  await end.fill('31/12/2100');
  await end.press('Enter');
  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await expect(label).toHaveText('27/12 – 31/12/2100');
  await expect(next).toBeDisabled();
  await expect(previous).toBeEnabled();

  expect(errors).toEqual([]);
});

test('the appointments calendar shows December 2100 with blank cells after it', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.clock.setFixedTime(TODAY);
  await page.goto('/#/appointments');
  const picker = page.getByRole('group', { name: 'Kỳ thống kê' });
  const kinds = picker.getByRole('radiogroup', { name: 'Loại kỳ' });

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await picker.getByRole('textbox', { name: 'Từ ngày' }).fill('01/12/2100');
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  await end.fill('31/12/2100');
  await end.press('Enter');
  await kinds.getByRole('radio', { name: 'Tháng' }).click();

  await expect(picker.getByRole('status')).toHaveText('Tháng 12/2100');
  await expect(page.getByRole('heading', { name: 'Lịch tháng 12/2100' })).toBeVisible();
  const next = picker.getByRole('button', { name: 'Kỳ sau' });
  await expect(next).toBeDisabled();
  expect(errors).toEqual([]);

  // The step of the screen that reaches the end goes off as the pill's does, keeping the focus
  // (DR6-186).
  await picker.getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(picker.getByRole('status')).toHaveText('Tháng 11/2100');
  await next.press('Enter');
  await expect(picker.getByRole('status')).toHaveText('Tháng 12/2100');
  await expect(next).toBeDisabled();
  await pressOffStep(page, next);
  await expect(picker.getByRole('status')).toHaveText('Tháng 12/2100');
});

// Review #1410: ‹ › of the pill move the period from outside the layer, so what was typed in it goes,
// with its error. Esc, or a press outside, takes dates typed right as the focus leaves them.
test('‹ › of the pill clear what was typed in the layer; Esc and a press outside take the dates', async ({
  page,
}) => {
  const { kinds, label, picker, previous, next } = await openPicker(page);
  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  const start = picker.getByRole('textbox', { name: 'Từ ngày' });
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  await expect(label).toHaveText('01/09 – 30/09/2026');
  await start.fill('99/99/9999');
  await previous.click();
  await expect(label).toHaveText('02/08 – 31/08/2026');
  await expect(start).toHaveValue('02/08/2026');
  await expect(end).toHaveValue('31/08/2026');
  await expect(picker).not.toContainText('Ngày không có thật');
  // Gone for good: back on the period it was typed on, the fields hold that period's dates.
  await next.click();
  await expect(label).toHaveText('01/09 – 30/09/2026');
  await expect(start).toHaveValue('01/09/2026');
  await expect(end).toHaveValue('30/09/2026');
  await expect(start).not.toHaveAttribute('aria-invalid', 'true');
  await expect(picker).not.toContainText('Ngày không có thật');

  await start.fill('01/08/2026');
  await end.fill('10/08/2026');
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('01/08 – 10/08/2026');
  await expect(label).toBeFocused();

  await periodLayer(page);
  await start.fill('03/08/2026');
  await end.fill('12/08/2026');
  await page.getByRole('heading', { level: 1 }).click();
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('03/08 – 12/08/2026');
});

// DR6-186: a month of the year grid opens it, and goes; the focus goes to its day picked.
test('a month picked in the year grid of Lịch hẹn hands the focus to the day of its calendar', async ({
  page,
}) => {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/#/appointments');
  await page
    .getByRole('group', { name: 'Kỳ thống kê' })
    .getByRole('radiogroup', { name: 'Loại kỳ' })
    .getByRole('radio', { name: 'Năm' })
    .click();
  await page.getByRole('button', { name: /^Tháng 10\/2026:/ }).focus();
  await page.keyboard.press('Enter');
  const calendar = page.getByRole('region', { name: 'Lịch tháng 10/2026' });
  await expect(calendar.getByRole('button', { pressed: true })).toBeFocused();
});

test('"Hôm nay" goes back to the period containing today and stays enabled at year 1900', async ({
  page,
}) => {
  const { kinds, label, picker, previous, next } = await openPicker(page);
  const todayButton = picker.getByRole('button', { name: 'Hôm nay' });

  await next.click();
  await next.click();
  await expect(label).toHaveText('Tháng 11/2026');
  // "Hôm nay" closes the layer: the name of the period opens it again.
  await todayButton.click();
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('Tháng 09/2026');

  await periodLayer(page);
  await kinds.getByRole('radio', { name: 'Tuần' }).click();
  await next.click();
  await todayButton.click();
  await expect(label).toHaveText('14/09 – 20/09/2026');

  await periodLayer(page);
  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await picker.getByRole('textbox', { name: 'Từ ngày' }).fill('01/01/1900');
  const end = picker.getByRole('textbox', { name: 'Đến ngày' });
  await end.fill('10/01/1900');
  await end.press('Enter');
  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(label).toHaveText('Năm 1900');
  await expect(previous).toBeDisabled();
  await expect(todayButton).toBeEnabled();
  await todayButton.click();
  await expect(label).toHaveText('Năm 2026');
});

// T-586 (review of PR 1666): a date refused as the press on "Hôm nay" takes the focus off it must not
// move "Hôm nay" from under the pointer; dates that would apply go too, "Hôm nay" has the last word.
test('"Hôm nay" takes the period of today over dates typed in a custom range', async ({ page }) => {
  const { kinds, label, picker } = await openPicker(page);
  const start = picker.getByRole('textbox', { name: 'Từ ngày' });
  const todayButton = picker.getByRole('button', { name: 'Hôm nay' });

  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await start.fill('99/99/9999');
  await todayButton.click();
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('Tháng 09/2026');

  await periodLayer(page);
  await kinds.getByRole('radio', { name: 'Tùy chọn' }).click();
  await start.fill('01/08/2026');
  await todayButton.click();
  await expect(picker).toBeHidden();
  await expect(label).toHaveText('Tháng 09/2026');
});

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  /**
   * The layer moving out holds until its move ends, or `GONE_MS` (400 ms) after it starts: its move,
   * --t-1 (120 ms), made long leaves the 400 ms to the test, on a slow machine too (T-625).
   */
  const holdClosing = (page: Page) =>
    page.addStyleTag({ content: "[data-state='closing'] { animation-duration: 60s !important; }" });

  // T-586 (review of PR 1666): opened again while it still moves out, the layer opens on the period
  // viewed, as when it opens anew, not on the page turned before.
  test('the layer opened again as it closes shows the year viewed, not the page turned', async ({
    page,
  }) => {
    const { label, picker } = await openPicker(page);
    await holdClosing(page);
    await picker.getByRole('button', { name: 'Năm trước' }).click();
    await expect(picker.getByRole('group', { name: '2025' })).toBeVisible();
    const layer = await picker.elementHandle();

    // Esc gives the focus back to the name of the period: Enter there opens the layer again.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await expect(picker).toBeVisible();
    // The same layer: it had not gone yet.
    expect(await layer!.evaluate((node) => node.isConnected)).toBe(true);
    await expect(picker.getByRole('group', { name: '2026' })).toBeVisible();
    await expect(label).toHaveText('Tháng 09/2026');
  });

  // Review notes, T-625: a year picked closes the layer; the list moving out stays where it was,
  // the year picked not scrolled to the middle of it as it fades.
  test('a year picked from the list leaves the list where it was as the layer closes', async ({
    page,
  }) => {
    const { kinds, label, picker } = await openPicker(page);
    await holdClosing(page);
    await kinds.getByRole('radio', { name: 'Năm' }).click();
    const years = picker.getByRole('group', { name: 'Năm' });
    // 2023 is a row above 2026, the year viewed in the middle of the list.
    const year = years.getByRole('button', { name: '2023' });
    await expect(year).toBeInViewport({ ratio: 1 });
    const list = await years.elementHandle();
    const scrolled = await list!.evaluateHandle((box) => {
      const heard = { scrolled: false };
      box.addEventListener('scroll', () => (heard.scrolled = true));
      return heard;
    });

    await year.click();
    await expect(label).toHaveText('Năm 2023');
    // Gone from the page 400 ms on: a scroll of the list while it was there has been heard.
    await expect.poll(() => list!.evaluate((box) => box.isConnected)).toBe(false);
    expect(await scrolled.evaluate((heard) => heard.scrolled)).toBe(false);
  });
});

// Review notes, T-625: in English the grid of the months names them short, as the pill does
// ("Sep 2026"; golden so-va-tien-te.md §7 Y13), not "Month 9".
test('in English the months of the panel are named short', async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
  await gotoDemo(page, 'USD', '#/overview');
  await page
    .getByRole('banner')
    .getByRole('group', { name: 'Period' })
    .getByRole('button')
    .nth(1)
    .click();
  const months = page
    .getByRole('dialog', { name: 'Choose a period' })
    .getByRole('group', { name: '2026' });
  await expect(months.getByRole('button')).toHaveText([
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]);
});

test('the appointments screen keeps its picker in the screen, with "Hôm nay"', async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/#/appointments');
  const picker = page.getByRole('group', { name: 'Kỳ thống kê' });
  // No pill on its toolbar, and so no panel: the kinds, ‹ › and the dates are in the screen.
  await expect(periodPill(page)).toHaveCount(0);
  await expect(picker.getByRole('radiogroup', { name: 'Loại kỳ' })).toBeVisible();

  await picker.getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(picker.getByRole('status')).toHaveText('Tháng 10/2026');
  await picker.getByRole('button', { name: 'Hôm nay' }).click();
  await expect(picker.getByRole('status')).toHaveText('Tháng 09/2026');
});

// T-126: the app's day follows the clock past midnight. The e2e build pins the day the app opens
// on (15/09/2026, playwright.config.ts); the clock moves it on from there.
const LAST_MINUTE = new Date(2026, 8, 15, 23, 59);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

test('after midnight "Hôm nay" goes to the new month, and the numbers are of it at once', async ({
  page,
}) => {
  await page.clock.install({ time: LAST_MINUTE });
  await page.goto('/#/overview');
  const label = periodName(page);
  const viewing = screenSub(page);
  const tile = page.getByRole('region', { name: 'Lịch hẹn · cả tháng' });
  await expect(label).toHaveText('Tháng 09/2026');
  await expect(viewing).toHaveText('Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ');
  const september = await tile.textContent();

  // 15 days and 2 minutes on, the app left open: its day is 01/10/2026, and September has ended.
  await page.clock.fastForward(15 * DAY + 2 * MINUTE);
  await expect(label).toHaveText('Tháng 09/2026');
  await expect(viewing).toHaveText('Tháng 09/2026 · kỳ đã qua · Toàn bộ');
  const layer = await periodLayer(page);
  await layer.getByRole('button', { name: 'Hôm nay' }).click();
  await expect(label).toHaveText('Tháng 10/2026');
  // No "Lọc": the line under the name and the numbers are those of October already.
  await expect(viewing).toHaveText('Tháng 10/2026 · 01/10/2026 (MTD) · Toàn bộ');
  await expect(tile).not.toHaveText(september ?? '');
  await expect(page.getByRole('button', { name: 'Lọc', exact: true })).toHaveCount(0);
});

test('after midnight the appointments expected the day before read unrecorded, on the same screen', async ({
  page,
}) => {
  await page.clock.install({ time: LAST_MINUTE });
  await page.goto('/#/appointments');
  const picker = page.getByRole('group', { name: 'Kỳ thống kê' });
  await picker
    .getByRole('radiogroup', { name: 'Loại kỳ' })
    .getByRole('radio', { name: 'Ngày' })
    .click();
  await expect(picker.getByRole('status')).toHaveText('15/09/2026');
  const status = page
    .getByRole('table', { name: 'Danh sách lịch hẹn' })
    .locator('tbody tr td:nth-child(7)');
  const expected = status.filter({ hasText: 'Dự kiến' });
  const unrecorded = status.filter({ hasText: 'Chưa ghi kết quả' });
  await expect(expected.first()).toBeVisible();
  const count = await expected.count();
  await expect(unrecorded).toHaveCount(0);

  await page.clock.fastForward(2 * MINUTE);
  await expect(expected).toHaveCount(0);
  await expect(unrecorded).toHaveCount(count);
});
