import { maskName } from '../apps/desktop/src/shell/name-mask';
import { expect, test, type Locator, type Page } from './fixtures';
import {
  asExe,
  fullNamesShown,
  lowestContrast,
  markOs,
  onBrightestGlass,
  openProfile,
  pickFirstRm,
  pickScope,
  scopePill,
  setTransparency,
} from './support';

const OPEN = ['N4', 'N3', 'N2', 'N1'];
const CLOSED = ['Tạm hoãn', 'Mất cơ hội'];

const column = (page: Page, stage: string) =>
  page.getByRole('region', { name: stage, exact: true });

/** "884 KH đang mở · 316 đã đóng" → [884, 316]. */
async function summary(page: Page): Promise<[number, number]> {
  const text = await page.getByText(/KH đang mở/).textContent();
  const [open = NaN, closed = NaN] = (text?.match(/\d+/g) ?? []).map(Number);
  return [open, closed];
}

/** The count in each column head, in the order given. */
const counts = (page: Page, stages: string[]) =>
  Promise.all(
    stages.map(async (stage) =>
      Number(
        (await column(page, stage).locator('> div > span').last().textContent())?.replace(
          /\./g,
          '',
        ),
      ),
    ),
  );

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

test.beforeEach(async ({ page }) => {
  await page.goto('/#/customers');
  await expect(page.getByText(/KH đang mở/)).toBeVisible();
});

test('the kanban shows N4 → N1 and the closed stages, adding up to the summary', async ({
  page,
}) => {
  const [open, closed] = await summary(page);
  expect(open).toBeGreaterThan(0);
  expect(closed).toBeGreaterThan(0);
  expect(sum(await counts(page, OPEN))).toBe(open);
  expect(sum(await counts(page, CLOSED))).toBe(closed);

  for (const stage of OPEN) {
    await expect(column(page, stage).getByRole('link')).toHaveCount(6);
  }
});

test('the scope narrows the customers to one team, then to one RM', async ({ page }) => {
  const [allOpen] = await summary(page);

  await pickScope(page, { team: 'Sao Mai' });
  await expect.poll(async () => (await summary(page))[0]).toBeLessThan(allOpen);
  const [teamOpen] = await summary(page);

  await pickFirstRm(page, 'Sao Mai');
  await expect.poll(async () => (await summary(page))[0]).toBeLessThan(teamOpen);
  await page.getByRole('radio', { name: 'Bảng' }).click();
  // The pill of the scope names the RM alone.
  const rmName = (await scopePill(page).textContent()) ?? '';
  const rows = page.getByRole('table').getByRole('row');
  const [rmOpen, rmClosed] = await summary(page);
  await expect(rows).toHaveCount(1 + rmOpen + rmClosed);
  await expect(rows.nth(1).getByRole('cell').nth(3)).toHaveText(rmName);
});

// The table of an RM with no customer yet keeps its seven columns over the note saying so
// (components.html 09, PR #1406).
test('the table of an RM with no customer says so under its columns', async ({ page }) => {
  const rm = 'Lý Chưa Có Khách';
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Team & nhân sự' })
    .click();
  await page.getByRole('button', { name: '+ Nhân sự' }).click();
  const person = page.getByRole('dialog', { name: 'Nhân sự mới' });
  await person.getByRole('textbox', { name: 'Họ tên' }).fill(rm);
  await person.getByRole('radio', { name: 'RM', exact: true }).check();
  await person.getByRole('combobox', { name: 'Team' }).selectOption({ label: 'Sao Mai' });
  await person.getByRole('button', { name: 'Thêm' }).click();
  await expect(person).toBeHidden();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Khách hàng' })
    .click();

  await pickScope(page, { team: 'Sao Mai', rm });
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const table = page.getByRole('table', { name: 'Khách hàng' });
  await expect(table.getByRole('columnheader')).toHaveCount(7);
  await expect(table).toContainText('Chưa có KH nào trong góc nhìn này');
  await expect(table).toContainText('Bấm "+ Khách hàng" để thêm.');
});

test('a card opens the customer profile with its code, stage and policies', async ({ page }) => {
  const card = column(page, 'N2').getByRole('link').first();
  const name = (await card.locator('b').textContent()) ?? '';
  await card.click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  const profile = page.getByRole('region', { name });
  await expect(profile).toContainText('N2');
  await expect(profile).toContainText(/K-[0-9A-HJKMNP-TV-Z]{4} · /);
  await expect(profile).toContainText(/Đã có HĐ \(\d+\)|Chưa có HĐ/);

  await page.getByRole('link', { name: '← Khách hàng' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Khách hàng');
});

// Review of PR 1422: the way back draws the table as left, once; within the visit, the table comes
// back as last shown, not as the way back drew it. Another visit starts it anew.
test('back on the table from a profile, a sort picked then holds through Kanban and back', async ({
  page,
}) => {
  const view = (name: string) => page.getByRole('radio', { name, exact: true });
  const table = page.getByRole('table', { name: 'Khách hàng' });
  const header = (name: string) =>
    table.getByRole('columnheader', { name: new RegExp(`^${name}`) });
  await view('Bảng').click();
  await header('Họ tên').getByRole('button').click();
  await table.getByRole('row').nth(5).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await page.getByRole('link', { name: '← Khách hàng' }).click();
  await expect(header('Họ tên')).toHaveAttribute('aria-sort', 'ascending');

  await header('Nhóm').getByRole('button').click();
  await expect(header('Nhóm')).toHaveAttribute('aria-sort', 'ascending');
  await view('Kanban').click();
  await view('Bảng').click();
  await expect(header('Nhóm')).toHaveAttribute('aria-sort', 'ascending');
  await expect(header('Họ tên')).toHaveAttribute('aria-sort', 'none');

  await page.getByRole('link', { name: 'Tổng quan' }).click();
  await page.getByRole('link', { name: 'Khách hàng' }).click();
  await view('Bảng').click();
  await expect(header('Từ ngày')).toHaveAttribute('aria-sort', 'descending');
});

test('an unknown customer shows a message instead of a profile', async ({ page }) => {
  await page.goto('/#/customers/nobody');
  await expect(page.getByText('Không tìm thấy KH này (có thể đã bị xóa).')).toBeVisible();
});

test('the RM strip shows on the Team scope only, with the RM of the team', async ({ page }) => {
  const strip = page.getByRole('region', { name: /^RM của team/ });
  await expect(strip).toHaveCount(0);

  await pickScope(page, { team: 'Sao Mai' });
  await expect(strip).toHaveAccessibleName('RM của team Sao Mai');
  await expect(strip.getByRole('button')).toHaveCount(11);
  await expect(strip.getByRole('button', { name: /^Cả team/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText(/KH đang mở/)).toContainText('Cả team Sao Mai');

  await pickFirstRm(page, 'Sao Mai');
  await expect(strip).toHaveCount(0);
  await pickScope(page, 'all');
  await expect(strip).toHaveCount(0);
});

test('an RM picked in the strip narrows the customers to it, until picked again', async ({
  page,
}) => {
  await pickScope(page, { team: 'Sao Mai' });
  const [teamOpen] = await summary(page);
  const strip = page.getByRole('region', { name: 'RM của team Sao Mai' });
  const chip = strip.getByRole('button').nth(1);
  const name = (await chip.locator('span').first().textContent()) ?? '';

  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/KH đang mở/)).toContainText(name);
  const [rmOpen] = await summary(page);
  expect(rmOpen).toBe(Number(await chip.locator('span').last().textContent()));
  expect(rmOpen).toBeLessThan(teamOpen);
  for (const stage of OPEN) {
    for (const card of await column(page, stage).getByRole('link').all()) {
      await expect(card).toContainText(`RM ${name}`);
    }
  }

  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await summary(page))[0]).toBe(teamOpen);
});

test('another team drops the RM picked in the strip', async ({ page }) => {
  await pickScope(page, { team: 'Sao Mai' });
  await page
    .getByRole('region', { name: 'RM của team Sao Mai' })
    .getByRole('button')
    .nth(1)
    .click();

  await pickScope(page, { team: 'Bình Minh' });
  const strip = page.getByRole('region', { name: 'RM của team Bình Minh' });
  await expect(strip.getByRole('button', { pressed: true })).toHaveText(/^Cả team/);
});

// C1 (spec Phase 6 phản hồi §5; mockup search-rm-team.html #customers, #states, #ask 6): the
// search of Khách hàng lights what it finds on the board and lists it under the field.
const field = (page: Page) => page.getByRole('combobox', { name: 'Tìm khách hàng' });
const list = (page: Page) => page.getByRole('listbox', { name: 'KH khớp' });
const cards = (page: Page, stage: string) => column(page, stage).getByRole('link');

/** A customer of N3 past the six cards its column shows, read from the table: name and code. */
async function pastTheColumn(page: Page): Promise<{ name: string; code: string }> {
  const shown = new Set(await cards(page, 'N3').locator('b').allTextContents());
  expect(shown.size).toBeGreaterThan(0);
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const table = page.getByRole('table', { name: 'Khách hàng' });
  for (;;) {
    const rows = await table.evaluate((t: HTMLTableElement) =>
      [...t.tBodies[0]!.rows].map((row) => [...row.cells].slice(0, 3).map((c) => c.innerText)),
    );
    const row = rows.find(([, name, stage]) => stage === 'N3' && !shown.has(name ?? ''));
    if (row) {
      await page.getByRole('radio', { name: 'Kanban' }).click();
      return { code: row[0] ?? '', name: row[1] ?? '' };
    }
    await page.getByRole('button', { name: /^Hiện thêm/ }).click();
  }
}

test('the search lights a match at the top of its column, one past "+ n KH" too; Esc clears it', async ({
  page,
}) => {
  const { name, code } = await pastTheColumn(page);
  await expect(cards(page, 'N3')).toHaveCount(6);

  await field(page).fill(code);
  await expect(cards(page, 'N3')).toHaveCount(7);
  await expect(cards(page, 'N3').first().locator('b')).toHaveText(name);
  await expect(cards(page, 'N3').first()).toHaveCSS('opacity', '1');
  // Edged in gold, the border too (review #1483: it had kept --border).
  const accent = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--accent)';
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(cards(page, 'N3').first()).toHaveCSS('border-top-color', accent);
  // The others dim and keep their place.
  await expect(cards(page, 'N3').nth(1)).toHaveCSS('opacity', '0.7');
  await expect(cards(page, 'N2').first()).toHaveCSS('opacity', '0.7');
  await expect(column(page, 'N3')).toContainText('1 khớp');
  await expect(column(page, 'N2')).toContainText('0 khớp');
  await expect(list(page).getByRole('option')).toHaveCount(1);
  await expect(list(page).getByRole('option')).toContainText(name);
  await expect(list(page).getByRole('option')).toContainText(code);
  // DS-36: "KH – RM – Team" ends in an ellipsis once too long for the list, so the words are
  // their own `title`, what a hover reads.
  const words = list(page)
    .getByRole('option')
    .getByTitle(/ – RM .+ – /);
  await expect(words).toHaveText((await words.getAttribute('title'))!);
  expect(await words.getAttribute('title')).toMatch(new RegExp(`^${name} – RM .+ – .+$`));
  // The sum of the columns still adds up to the summary.
  const [open] = await summary(page);
  expect(sum(await counts(page, OPEN))).toBe(open);

  await field(page).press('Escape');
  await expect(field(page)).toHaveValue('');
  await expect(list(page)).toHaveCount(0);
  for (const stage of OPEN) {
    await expect(cards(page, stage)).toHaveCount(6);
    await expect(column(page, stage)).not.toContainText('khớp');
    await expect(cards(page, stage).first()).toHaveCSS('opacity', '1');
  }
});

test('↓ Enter on the list opens the customer picked', async ({ page }) => {
  await field(page).fill('nguyen');
  const options = list(page).getByRole('option');
  await expect(options).toHaveCount(8);
  await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
  await field(page).press('ArrowDown');
  const picked = list(page).locator(
    `[id="${await field(page).getAttribute('aria-activedescendant')}"]`,
  );
  await expect(picked).toHaveAttribute('aria-selected', 'true');
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  const name = (await picked.locator('b').textContent()) ?? '';
  expect(name).toMatch(/^Nguyễn /);

  await field(page).press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hồ sơ khách hàng');
  await expect(page.getByRole('region', { name })).toBeVisible();
});

test('a customer out of the view is listed apart and opens, the board keeping its view', async ({
  page,
}) => {
  await pickScope(page, { team: 'Bình Minh' });
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const cells = page.getByRole('table', { name: 'Khách hàng' }).locator('tbody tr').first();
  const code = await cells.getByRole('cell').nth(0).innerText();
  const name = await cells.getByRole('cell').nth(1).innerText();
  await pickScope(page, { team: 'Sao Mai' });
  await page.getByRole('radio', { name: 'Kanban' }).click();

  await field(page).fill(code);
  const outside = list(page).getByRole('group', { name: /^Ngoài góc nhìn/ });
  await expect(outside.getByRole('option')).toHaveCount(1);
  await expect(outside.getByRole('option')).toContainText(name);
  await expect(outside.getByRole('option')).toContainText('Bình Minh');
  await expect(list(page).getByRole('group', { name: /^Trong góc nhìn/ })).toHaveCount(0);
  for (const stage of OPEN) await expect(column(page, stage)).toContainText('0 khớp');

  await outside.getByRole('option').click();
  await expect(page.getByRole('region', { name })).toBeVisible();
  await page.getByRole('link', { name: '← Khách hàng' }).click();
  await expect(scopePill(page)).toHaveAccessibleName(/Sao Mai/);
});

test('a search that finds no customer says so, with "Bỏ tìm" and no button to add one', async ({
  page,
}) => {
  await field(page).fill('tran van xyzq');
  const note = page.getByRole('status').filter({ hasText: 'Không có KH nào khớp "tran van xyzq"' });
  await expect(note).toBeVisible();
  await expect(note.getByRole('button')).toHaveText(['Bỏ tìm']);
  await expect(column(page, 'N3')).toHaveCount(0);

  await note.getByRole('button', { name: 'Bỏ tìm' }).click();
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).toBeFocused();
  await expect(cards(page, 'N3')).toHaveCount(6);
});

/** The computed `prop` of `area` once the pointer has rested on it past every move (--t-1). */
async function underPointer(area: Locator, prop: 'background-color' | 'border-top-color') {
  await area.hover();
  await area.page().waitForTimeout(400);
  return area.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), prop);
}

// Review #1483 (T-583; mockup `.pal-o:hover`, `.pal-o.sel`, `.finding .lit`): under the pointer
// an option not picked lights, the one picked keeps --fill-2, a matching card keeps its gold edge.
test('under the pointer the option picked keeps its fill and a match its gold edge', async ({
  page,
}) => {
  await field(page).fill('nguyen');
  const [picked, other] = [
    list(page).getByRole('option').first(),
    list(page).getByRole('option').nth(1),
  ];
  await expect(picked).toHaveAttribute('aria-selected', 'true');
  const fill = await picked.evaluate((el) => getComputedStyle(el).backgroundColor);
  const plain = await other.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await underPointer(other, 'background-color')).not.toBe(plain);
  expect(await underPointer(picked, 'background-color')).toBe(fill);

  const name = (await cards(page, 'N2').first().locator('b').textContent()) ?? '';
  await field(page).fill(name);
  await field(page).blur();
  await expect(list(page)).toHaveCount(0);
  const match = cards(page, 'N2').first();
  await expect(match.locator('b')).toHaveText(name);
  const gold = await match.evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await underPointer(match, 'border-top-color')).toBe(gold);
  const dimmed = cards(page, 'N2').filter({ hasNotText: name }).first();
  await expect(dimmed).toHaveCSS('opacity', '0.7');
  const edge = await dimmed.evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await underPointer(dimmed, 'border-top-color')).not.toBe(edge);
});

// Review #1483 (T-583; mockup `.finding [data-find]`): a closed row dims and lights in --t-2, not
// at once.
test('a closed row dims and lights in --t-2', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await field(page).fill((await cards(page, 'N3').first().locator('b').textContent()) ?? '');
  const row = column(page, 'Tạm hoãn').getByRole('listitem').first();
  await expect(row).toHaveCSS('opacity', '0.7');
  const moves = await row.evaluate((el) => {
    const style = getComputedStyle(el);
    // --t-2 as a duration reads, whatever unit the token is written in.
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.transitionDuration = 'var(--t-2)';
    const t2 = getComputedStyle(probe).transitionDuration;
    probe.remove();
    const names = style.transitionProperty.split(', ');
    const times = style.transitionDuration.split(', ');
    // The duration of a property moved by name or by `all`, the later one ruling as in CSS; none
    // for a property not moved (T-624: a name absent read `times[-1 % 1]`, the first duration).
    const of = (name: string) => {
      const at = Math.max(names.lastIndexOf(name), names.lastIndexOf('all'));
      return at < 0 ? `not moved (${style.transitionProperty})` : times[at % times.length];
    };
    return { t2, opacity: of('opacity'), filter: of('filter'), boxShadow: of('box-shadow') };
  });
  expect(parseFloat(moves.t2)).toBeGreaterThan(0);
  // Mockup `.finding [data-find]` moves all three.
  expect(moves.opacity).toBe(moves.t2);
  expect(moves.filter).toBe(moves.t2);
  expect(moves.boxShadow).toBe(moves.t2);
});

// Review #1790 (T-583): what is typed shows as dots while names are masked, which a screen reader reads "đã ẩn".
test('a search finding no one says what was typed as hidden while names are masked', async ({
  page,
}) => {
  await page.getByRole('banner').getByRole('button', { name: 'Che tên khách hàng' }).click();
  await field(page).fill('tran van xyzq');
  const note = page.getByRole('status').filter({ hasText: 'Không có KH nào khớp' });
  await expect(note).toContainText('Không có KH nào khớp "•••đã ẩn"');
  await expect(note).not.toContainText('xyzq');
});

test('a dimmed card and a dimmed closed row read at AA on both systems, the macOS glass too', async ({
  page,
}) => {
  await asExe(page);
  await page.reload(); // the exe of asExe: beforeEach opened the page before it
  await setTransparency(page, 'no-preference');
  const name = (await cards(page, 'N3').first().locator('b').textContent()) ?? '';
  await field(page).fill(name);
  await expect(column(page, 'N3')).toContainText('khớp');
  // The name and the second line of a card, its "n HĐ", the name and the day of a closed row.
  const dimmed = [
    cards(page, 'N4').first(),
    cards(page, 'N2').filter({ hasText: /\d HĐ/ }).first(),
    column(page, 'Tạm hoãn').getByRole('listitem').first(),
  ];
  for (const area of dimmed) await expect(area).toHaveCSS('opacity', '0.7');
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    for (const area of dimmed) expect(await lowestContrast(area), os).toBeGreaterThanOrEqual(4.5);
  }
  await onBrightestGlass(page);
  for (const area of dimmed)
    expect(await lowestContrast(area), 'glass').toBeGreaterThanOrEqual(4.5);
});

/**
 * The customer's name of each of `rows` (a link or a button), by what a pointer reads on it: its
 * `title`, the words drawn, and whether they are cut short. A row has no `title` of its own.
 */
const hoverNames = async (rows: Locator) => {
  await expect(rows.first()).toBeVisible();
  return rows.evaluateAll((nodes) =>
    nodes.map((node) => {
      const name = node.querySelector<HTMLElement>('[title]');
      return {
        title: name?.title ?? '',
        drawn: name?.textContent ?? '',
        cut: name !== null && name.scrollWidth > name.clientWidth,
        own: node.hasAttribute('title'),
      };
    }),
  );
};

test('at 1 100 × 700 every name cut short reads whole under the pointer, its first letters while masked (T-659)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const main = page.getByRole('main');
  const screen = (name: string) =>
    page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name }).click();
  const places: { where: string; open: () => Promise<Locator> }[] = [
    ...[...OPEN, ...CLOSED].map((stage) => ({
      where: stage,
      open: () => Promise.resolve(column(page, stage).getByRole('link')),
    })),
    {
      where: 'Trong ngày',
      open: async () => {
        await screen('Lịch hẹn');
        return main
          .getByRole('region', { name: /^Trong ngày/ })
          .getByRole('listitem')
          .getByRole('button');
      },
    },
    {
      where: 'the cards of a week',
      open: async () => {
        await screen('Forecast');
        await main.getByRole('radio', { name: 'Tuần này' }).click();
        return main.getByRole('region', { name: 'Tuần này theo ngày' }).getByRole('link');
      },
    },
    {
      where: 'the list of a day',
      open: async () => {
        await main.getByRole('button', { name: /^Thứ Ba 15\/09/ }).click();
        return page.getByRole('dialog', { name: 'Thứ Ba 15/09/2026' }).getByRole('link');
      },
    },
  ];

  const names = new Set<string>();
  const shown = new Map<string, string[]>();
  let cut = 0;
  for (const { where, open } of places) {
    const rows = await open();
    const found = await hoverNames(rows);
    for (const { title, drawn, own } of found) {
      expect([title, own], where).toEqual([drawn, false]);
      expect(title, where).not.toBe('');
      names.add(title);
    }
    cut += found.filter((one) => one.cut).length;
    shown.set(
      where,
      found.map((one) => one.title),
    );
    // Its title is on the words alone: what a row is called holds the name once, as before.
    const name = found[0]!.title.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    await expect(rows.first(), where).toHaveAccessibleName(
      new RegExp(`^(?!.*${name}.*${name}).*${name}`, 'u'),
    );
  }
  // The board of the narrowest window has names cut short: what the case is about.
  expect(cut).toBeGreaterThan(0);

  await page.keyboard.press('Escape');
  await page.getByRole('banner').getByRole('button', { name: 'Che tên khách hàng' }).click();
  // The names of the RM stay: a customer called as one of them is left out.
  await screen('Khách hàng');
  const staff = await main.getByText(/^RM /).allTextContents();
  const customers = [...names].filter((name) => !staff.includes(`RM ${name}`));
  for (const { where, open } of places) {
    const titles = (await hoverNames(await open())).map((one) => one.title);
    expect(titles, where).toEqual(shown.get(where)!.map(maskName));
    expect(await fullNamesShown(page, customers), where).toEqual([]);
  }
});

/**
 * A pointer on each of `words` reads all of it: its `title` is the words drawn. Gives those words,
 * and how many of them are cut short.
 */
async function readWhole(words: Locator, where: string) {
  await expect(words.first(), where).toBeVisible();
  const found = await words.evaluateAll((nodes) =>
    nodes.map((node) => ({
      title: node.getAttribute('title'),
      // The icon of a team, drawn between two spaces, is no word.
      drawn: node.textContent.replace(/\s+/g, ' '),
      cut: node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight,
    })),
  );
  const drawn = found.map((one) => one.drawn);
  expect(
    found.map((one) => one.title),
    where,
  ).toEqual(drawn);
  return { drawn, cut: found.filter((one) => one.cut).length };
}

test('at 1 100 × 700 the lines under a name, on the board and in Forecast, read whole under the pointer (T-663)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const main = page.getByRole('main');
  const cards = main.getByRole('link').filter({ hasText: /RM / });
  expect((await readWhole(cards.getByText(/^RM /), 'the board')).cut).toBeGreaterThan(0);
  // The title is on the words alone: the card is called by its RM once, as before.
  await expect(cards.first()).not.toHaveAccessibleName(/RM .*RM /);

  await page.getByRole('link', { name: 'Forecast' }).click();
  await main.getByRole('radio', { name: 'Tuần này' }).click();
  const week = main.getByRole('region', { name: 'Tuần này theo ngày' });
  const lines = await readWhole(week.getByRole('link').locator('> span'), 'the cards of a week');
  expect(lines.cut).toBeGreaterThan(0);
  await week.getByRole('button', { name: /^Thứ Ba 15\/09/ }).click();
  const day = page.getByRole('dialog', { name: 'Thứ Ba 15/09/2026' });
  await readWhole(day.getByText(/^RM /), 'the list of a day');
});

test('at 1 100 × 700 the notes of a profile and of its new appointment read whole under the pointer, as dots while masked (T-663)', async ({
  page,
}) => {
  await openProfile(page);
  await page.setViewportSize({ width: 1100, height: 700 });
  const table = page.getByRole('table', { name: 'Lịch hẹn', exact: true });
  await expect(table.getByRole('columnheader').nth(2)).toHaveText(/^Ghi chú/);
  const notes = table.locator('td:nth-child(3) > *').filter({ hasText: /\S/ });
  const book = page.getByRole('button', { name: '+ Lịch hẹn' });
  const past = page.getByRole('dialog').getByText(/^Ghi chú: /);

  const { drawn, cut } = await readWhole(notes, 'the profile');
  expect(cut).toBeGreaterThan(0);
  await book.click();
  await readWhole(past, 'the dialog');
  await page.keyboard.press('Escape');

  await page.getByRole('banner').getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(notes.first()).toHaveAttribute('title', '•••');
  await book.click();
  await expect(past.first()).toHaveAttribute('title', 'Ghi chú: •••');
  expect(await fullNamesShown(page, drawn)).toEqual([]);
});

test('the days of birth in the table have figures of one width (T-659)', async ({ page }) => {
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const table = page.getByRole('table', { name: 'Khách hàng' });
  await expect(table.getByRole('link').first()).toBeVisible();
  const cells = await table.evaluate((node: HTMLTableElement) => {
    const index = [...node.tHead!.rows[0]!.cells].findIndex((head) =>
      head.textContent.startsWith('Ngày sinh'),
    );
    return [...node.tBodies[0]!.rows].map((row) => {
      const { fontVariantNumeric, textAlign } = getComputedStyle(row.cells[index]!);
      return { text: row.cells[index]!.innerText, look: `${fontVariantNumeric} ${textAlign}` };
    });
  });
  // A whole date, a year alone, or nothing (`birthLabel`): some of the first rows have a date.
  expect(cells.filter(({ text }) => /^\d{2}\/\d{2}\/\d{4}$/.test(text)).length).toBeGreaterThan(1);
  expect([...new Set(cells.map(({ look }) => look))]).toEqual(['tabular-nums left']);
});

// Review #1483: the row of the search lies under the toolbar, so the menu of the scope opened over
// it, and the toolbar scrolled over it, take the press.
test('the search row stays under the toolbar and the menu of the scope', async ({ page }) => {
  /** The text of those of `items` in sight that something else covers at their centre. */
  const covered = (items: Locator) =>
    items.evaluateAll((all) =>
      all
        .filter((item) => {
          const box = item.getBoundingClientRect();
          const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
          // A row of the menu scrolled out of its sight is not one to press.
          const sight = item.closest('[role="menu"]')?.getBoundingClientRect();
          if (sight && (y < sight.top || y > sight.bottom)) return false;
          return !item.contains(document.elementFromPoint(x, y));
        })
        .map((item) => item.textContent),
    );
  await pickScope(page, { team: 'Bình Minh' });
  await scopePill(page).click();
  expect(
    await covered(page.getByRole('menu', { name: 'Góc nhìn' }).getByRole('menuitemradio')),
  ).toHaveLength(0);
  await page.keyboard.press('Escape');

  await page.getByRole('radio', { name: 'Bảng' }).click();
  await page.mouse.move(640, 500);
  await page.mouse.wheel(0, 60);
  await expect.poll(() => covered(page.getByRole('banner').getByRole('button'))).toHaveLength(0);
});
