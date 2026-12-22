import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  panelOf,
  pastTheWindow,
  pickPeriodKind,
  pickScope,
  right,
  scopeMenu,
  scopePill,
  screenSub,
  scrolls,
  sticksOut,
  teamRow,
  openLedger,
} from './support';

// DR6-148: a name has no length cap (the commands refuse only an empty one), so a name with no
// space is valid input. Where it shows, it breaks inside its box rather than pushing the page, a
// button or the figures of a table out of the window. The windows of the exe: 1 100 the smallest,
// 1 440 the default.
const WIDTHS = [1100, 1440] as const;

// The two sweeps of many screens and dialogs, each at both widths. On the WebKit of the macOS
// runner, with one worker, the first took 19 to 24 s of the 30 s a test has, and ran out of them in
// a run where the runner was slow (CI run 44167332976).
const LONG_SWEEP = 90_000;

/** A name of `length` letters with no space, from `first`. */
const unbroken = (first: string, length: number) => first + 'x'.repeat(length - 1);

/**
 * Neither the page nor the screen under the top bar scrolls sideways, once the window just made
 * narrower has settled: a chart keeps its width until it is drawn again.
 */
async function expectNoSideways(page: Page, at: string) {
  await expect.poll(() => pastTheWindow(page), { message: `page at ${at}` }).toEqual([]);
  await expect.poll(() => scrolls(page.locator('main')), { message: `main at ${at}` }).toBe(false);
}

/** The top of each line the text `text` takes inside `box`. */
const lineTops = (box: Locator, text: string) =>
  box.evaluate((node, text) => {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      if (walker.currentNode.textContent !== text) continue;
      range.selectNodeContents(walker.currentNode);
      return [...new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)))];
    }
    return [];
  }, text);

const top = (box: Locator) => box.evaluate((node) => node.getBoundingClientRect().top);

/** `beside` (an arrow, a count) sits by the first of the lines the name `text` takes in `box`. */
async function expectByFirstLine(box: Locator, text: string, beside: Locator, at: string) {
  const tops = await lineTops(box, text);
  expect(tops.length, `lines of the name, ${at}`).toBeGreaterThan(1);
  expect(Math.abs((await top(beside)) - tops[0]!), at).toBeLessThanOrEqual(3);
}

const teamList = (page: Page) => page.getByRole('region', { name: 'Team', exact: true });

/** Team & nhân sự: `from` picked in the list, so it stays shown under its new name. */
async function renameTeam(page: Page, from: string, to: string) {
  await teamList(page)
    .getByRole('button', { name: new RegExp(`^${from} `) })
    .click();
  await page
    .getByRole('region', { name: `Thành viên team ${from}` })
    .getByRole('button', { name: 'Sửa team' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Sửa team' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill(to);
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog).toBeHidden();
}

/** Team & nhân sự: the person whose Sửa is `edit` renamed `to`. */
async function renamePerson(page: Page, edit: Locator, to: string) {
  await edit.click();
  const dialog = page.getByRole('dialog', { name: 'Sửa nhân sự' });
  await dialog.getByRole('textbox', { name: 'Họ tên' }).fill(to);
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog).toBeHidden();
}

test('a customer name of 81 letters breaks inside the title of its dialogs', async ({ page }) => {
  const name = unbroken('D', 81);
  await createKycCustomer(page, name);
  const edit = page.getByRole('dialog', { name: `Sửa hồ sơ · ${name}` });
  const fits = async (dialog: Locator, title: string, width: number) => {
    const heading = dialog.getByRole('heading', { level: 2 }).first();
    await expect(heading).toHaveText(title);
    expect(await scrolls(heading), `${title} at ${width}`).toBe(false);
    expect(await scrolls(dialog), `dialog ${title} at ${width}`).toBe(false);
  };

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const [button, title] of [
      ['Sửa hồ sơ', `Sửa hồ sơ · ${name}`],
      ['Chuyển nhóm', `Chuyển nhóm · ${name}`],
      ['+ Ghi chú KYC', `Ghi chú KYC · ${name}`],
    ] as const) {
      await page.getByRole('button', { name: button, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: title });
      await fits(dialog, title, width);
      await dialog.getByRole('button', { name: 'Hủy' }).click();
      await expect(dialog).toBeHidden();
    }

    // 5f, opened from 5c: Hủy goes back to 5c.
    await page.getByRole('button', { name: 'Sửa hồ sơ', exact: true }).click();
    await edit.getByRole('button', { name: 'Xóa KH…' }).click();
    const remove = page.getByRole('dialog', { name: `Xóa ${name}?` });
    await fits(remove, `Xóa ${name}?`, width);
    await remove.getByRole('button', { name: 'Hủy' }).click();
    await edit.getByRole('button', { name: 'Hủy' }).click();
    await expect(edit).toBeHidden();
  }
});

test('a customer name of 81 letters breaks inside the subtitle of the dialogs of its appointment', async ({
  page,
}) => {
  const name = unbroken('E', 81);
  await createKycCustomer(page, name);
  // Through the sidebar: a page load would open the simulated data again, without the customer.
  await page.getByRole('link', { name: 'Lịch hẹn' }).click();
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill(name);
  await booking
    .getByRole('list', { name: 'KH khớp' })
    .getByRole('button')
    .filter({ hasText: name })
    .click();
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('16/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toBeHidden();
  const detail = page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const [button, title] of [
      ['Ghi kết quả', 'Kết quả cuộc gặp'],
      ['Dời lịch', 'Dời lịch'],
      ['Xóa', /^Xóa lịch hẹn /],
    ] as const) {
      await detail.getByRole('button', { name: button, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: title });
      const subtitle = dialog.getByText(new RegExp(`^${name} · `));
      await expect(subtitle).toBeVisible();
      expect(await scrolls(subtitle), `subtitle of ${button} at ${width}`).toBe(false);
      expect(await scrolls(dialog), `dialog of ${button} at ${width}`).toBe(false);
      await dialog.getByRole('button', { name: 'Hủy' }).click();
      await expect(dialog).toBeHidden();
    }
  }
});

test('a team and an IS of 160 letters keep Team & nhân sự in the window, each button in its card', async ({
  page,
}) => {
  await page.goto('/#/team');
  const team = unbroken('T', 160);
  await renameTeam(page, 'Bình Minh', team);
  const shared = page.getByRole('region', { name: 'Người hỗ trợ' });
  const is = shared
    .getByRole('listitem')
    .filter({ has: page.getByText('IS', { exact: true }) })
    .first();
  await renamePerson(page, is.getByRole('button', { name: /^Sửa / }), unbroken('S', 160));
  await expect(is).toContainText(unbroken('S', 160));

  const card = page.getByRole('region', { name: `Thành viên team ${team}` });
  await expect(card.getByRole('heading', { level: 2 })).toHaveText(team);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSideways(page, String(width));
    const list = teamList(page);
    expect(await scrolls(list), `team list at ${width}`).toBe(false);
    const teamButton = list.getByRole('button', { name: new RegExp(`^${team}`) });
    expect(await right(teamButton), `team button at ${width}`).toBeLessThanOrEqual(
      await right(list),
    );
    await expectByFirstLine(teamButton, team, teamButton.getByText(/RM$/), `count at ${width}`);
    for (const label of ['Sửa team', 'Xóa team']) {
      const button = card.getByRole('button', { name: label });
      expect(await right(button), `${label} at ${width}`).toBeLessThanOrEqual(await right(card));
    }
    // The TL keeps their name on one line beside the long team name, not squeezed letter by letter.
    expect(await lineTops(card, 'Lý Gia Trang'), `TL at ${width}`).toHaveLength(1);
    expect(await scrolls(shared), `shared at ${width}`).toBe(false);
    expect(
      await right(is.getByRole('button', { name: /^Sửa / })),
      `IS Sửa at ${width}`,
    ).toBeLessThanOrEqual(await right(shared));
  }
});

test('a TL of 160 letters keeps Sửa team and Xóa team in the card of the team', async ({
  page,
}) => {
  await page.goto('/#/team');
  await teamList(page)
    .getByRole('button', { name: /^Bình Minh / })
    .click();
  const card = page.getByRole('region', { name: 'Thành viên team Bình Minh' });
  const lead = unbroken('L', 160);
  await renamePerson(page, card.getByRole('button', { name: 'Sửa Lý Gia Trang' }), lead);
  await expect(card).toContainText(lead);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSideways(page, String(width));
    expect(await scrolls(card), `card at ${width}`).toBe(false);
    for (const label of ['Sửa team', 'Xóa team']) {
      const button = card.getByRole('button', { name: label });
      expect(await right(button), `${label} at ${width}`).toBeLessThanOrEqual(await right(card));
    }
    // The title keeps its line beside the long TL name, not squeezed letter by letter.
    expect(await lineTops(card, 'Bình Minh'), `title at ${width}`).toHaveLength(1);
  }
});

test('a TL of 160 letters stays in the card of their team on Tổng quan, and of its RM on their page (T-663)', async ({
  page,
}) => {
  await page.goto('/#/team');
  await teamList(page)
    .getByRole('button', { name: /^Bình Minh / })
    .click();
  const members = page.getByRole('region', { name: 'Thành viên team Bình Minh' });
  const lead = unbroken('L', 160);
  await renamePerson(page, members.getByRole('button', { name: 'Sửa Lý Gia Trang' }), lead);
  const expectInCard = async (card: Locator, at: string) => {
    await expect(card).toContainText(`TL ${lead}`);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoSideways(page, `${at} at ${width}`);
      expect(await sticksOut(card), `${at} at ${width}`).toEqual([]);
    }
  };

  // Through links: a page load would open the simulated data again, without the new name.
  await members.getByRole('table').getByRole('link').first().click();
  await expectInCard(page.getByRole('region', { name: / RM$/ }), 'the page of an RM');
  await page.getByRole('link', { name: 'Tổng quan' }).click();
  await pickScope(page, { team: 'Bình Minh' });
  await expectInCard(page.getByRole('region', { name: 'RM của team Bình Minh' }), 'Tổng quan');
});

test('a team of 160 letters keeps So sánh team of Tổng quan in the window', async ({ page }) => {
  await page.goto('/#/team');
  const team = unbroken('W', 160);
  await renameTeam(page, 'Bình Minh', team);
  // Through the sidebar: a page load would open the simulated data again, without the new name.
  await page.getByRole('link', { name: 'Tổng quan' }).click();
  const region = page.getByRole('region', { name: 'So sánh team' });
  const table = region.getByRole('table');
  await table.getByRole('button', { name: team }).click();
  await expect(table.getByRole('row')).toHaveCount(15);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSideways(page, String(width));
    expect(await right(table), `table at ${width}`).toBeLessThanOrEqual(await right(region));
    const button = table.getByRole('button', { name: team });
    await expectByFirstLine(button, team, button.getByText('▾'), `arrow at ${width}`);
  }
});

test('an RM and a team of 160 letters leave the figures of Báo cáo readable, scrolled to the far right', async ({
  page,
}) => {
  await page.goto('/#/team');
  const team = unbroken('M', 160);
  const rm = unbroken('R', 160);
  await renameTeam(page, 'Bình Minh', team);
  const members = page.getByRole('region', { name: `Thành viên team ${team}` });
  await renamePerson(
    page,
    members.getByRole('table').getByRole('button', { name: /^Sửa / }).first(),
    rm,
  );
  await page.getByRole('link', { name: 'Báo cáo' }).click();
  await openLedger(page);
  const table = page.getByRole('table', { name: 'Kết quả' });
  const teamButton = table.getByRole('button', { name: team });
  await teamButton.click();
  await expect(teamButton).toHaveAttribute('aria-expanded', 'true');
  await expect(table.getByRole('rowheader', { name: rm, exact: true })).toBeVisible();

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const [label, name] of [
      ['Team', team],
      ['RM', rm],
    ] as const) {
      // Scrolled to the far right: the pinned name column takes well under half of the box, and
      // each figure of the row right of it is the element seen there, not covered.
      const seen = await table.evaluate((element, name) => {
        const box = element.parentElement!;
        const row = [...element.querySelectorAll('tbody tr')].find((tr) =>
          tr.querySelector('th')?.textContent?.includes(name),
        )!;
        row.scrollIntoView({ block: 'center' });
        box.scrollLeft = box.scrollWidth;
        const view = box.getBoundingClientRect();
        const pinned = row.querySelector('th')!.getBoundingClientRect();
        const figures: string[] = [];
        const covered: string[] = [];
        for (const cell of row.querySelectorAll('td')) {
          const rect = cell.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          if (x <= pinned.right || x >= view.right) continue;
          const hit = document.elementFromPoint(x, y);
          (hit && cell.contains(hit) ? figures : covered).push(cell.textContent ?? '');
        }
        return {
          narrow: pinned.right - view.left <= view.width * 0.4,
          figures: figures.length,
          covered,
        };
      }, name);
      expect(seen, `${label} at ${width}`).toEqual({
        narrow: true,
        figures: expect.any(Number),
        covered: [],
      });
      expect(seen.figures, `${label} at ${width}`).toBeGreaterThanOrEqual(6);
    }
  }

  // Narrower box where Doanh số (carrying a data bar) scrolls directly behind the pinned name
  // column: the sticky th stays on top and the bar never paints over it (review of PR 1744).
  await page.setViewportSize({ width: 760, height: 900 });
  const behindPinned = await table.evaluate((element, name) => {
    const box = element.parentElement!;
    const row = [...element.querySelectorAll('tbody tr')].find((tr) =>
      tr.querySelector('th')?.textContent?.includes(name),
    )!;
    row.scrollIntoView({ block: 'center' });
    const th = row.querySelector('th')!;
    const sales = row.querySelectorAll('td')[5]!;
    box.scrollLeft = 0;
    const startSales = sales.getBoundingClientRect();
    const startTh = th.getBoundingClientRect();
    box.scrollLeft = Math.max(0, startSales.left - startTh.right + startSales.width / 2);
    const thRect = th.getBoundingClientRect();
    const salesRect = sales.getBoundingClientRect();
    const overlapLeft = Math.max(thRect.left, salesRect.left);
    const overlapRight = Math.min(thRect.right, salesRect.right);
    if (overlapRight <= overlapLeft) return { overlapped: false, covered: false };
    const hit = document.elementFromPoint(
      (overlapLeft + overlapRight) / 2,
      thRect.top + thRect.height / 2,
    );
    return { overlapped: true, covered: !(hit && th.contains(hit)) };
  }, team);
  expect(behindPinned, 'Doanh số bar behind pinned name').toEqual({
    overlapped: true,
    covered: false,
  });

  // HĐ hủy: long customer / RM / Team names wrap inside their 240 px box instead of overflowing
  // across neighbouring columns (review of PR 1744).
  await page.setViewportSize({ width: 1100, height: 900 });
  await pickPeriodKind(page, 'Năm');
  await page
    .getByRole('radiogroup', { name: 'Bảng của Sổ số' })
    .getByRole('radio', { name: 'HĐ hủy' })
    .click();
  const cancelled = page.getByRole('table', { name: 'HĐ hủy' });
  const longRow = cancelled.getByRole('row').filter({ hasText: team }).first();
  await expect(longRow).toBeVisible();
  const wrapped = await longRow.evaluate((tr) =>
    [1, 2, 3].map((index) => {
      const box = tr.querySelectorAll('td')[index]!.firstElementChild as HTMLElement;
      return {
        whiteSpace: getComputedStyle(box).whiteSpace,
        overflows: box.scrollWidth > box.clientWidth + 1,
      };
    }),
  );
  expect(wrapped).toEqual([
    { whiteSpace: 'normal', overflows: false },
    { whiteSpace: 'normal', overflows: false },
    { whiteSpace: 'normal', overflows: false },
  ]);

  // HĐ hủy empty state: a 160-letter scope name inside StateNote wraps without forcing horizontal
  // scroll, and the empty row has no trailing bottom border (review of PR 1744).
  await pickPeriodKind(page, 'Tháng');
  await pickScope(page, { team, rm });
  await expect(cancelled).toContainText('Không có hợp đồng nào hủy trong kỳ');
  const emptyState = await cancelled.evaluate((element) => {
    const box = element.parentElement!;
    const cell = element.querySelector('tbody td') as HTMLElement;
    const style = getComputedStyle(cell);
    return {
      whiteSpace: style.whiteSpace,
      borderBottomWidth: style.borderBottomWidth,
      overflows: box.scrollWidth > box.clientWidth + 1,
    };
  });
  expect(emptyState, 'empty HĐ hủy state').toEqual({
    whiteSpace: 'normal',
    borderBottomWidth: '0px',
    overflows: false,
  });
});

/** The scopes of the top bar: everyone, the team of 160 letters, its RM of 160 letters. */
type ScopeKind = 'Toàn bộ' | 'Team' | 'RM';

/** Opens `screen` from the sidebar: a page load would open the simulated data again. */
const open = (page: Page, screen: string) =>
  page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: screen, exact: true })
    .click();

const settingsSection = (page: Page, section: string) =>
  page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: section })
    .click();

/** At each width of the exe, neither the page nor the screen scrolls sideways. */
async function sweep(page: Page, at: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSideways(page, `${at} at ${width}`);
  }
}

/** The pill of the scope, a name of 160 letters on it, is cut at its cap (`max-w-60`, and its arrow). */
async function expectCapped(picker: Locator) {
  const { width } = (await picker.boundingBox())!;
  expect(width, 'the cap of a picker').toBeLessThanOrEqual(320);
}

/**
 * A name of 160 letters in a cell of a table (`CELL_NAME`) breaks at the cap of a name, 240 px, so
 * the table keeps its other columns in the window.
 */
async function expectNameCapped(page: Page, name: string, at: string) {
  const box = page.getByRole('table').getByText(name, { exact: true }).first();
  await expect(box, at).toBeVisible();
  const width = await box.evaluate((node) => {
    // The box of the name: the cell's own block, whatever the name is written in (a link, text).
    const block = node.closest('td')!.firstElementChild!;
    return block.getBoundingClientRect().width;
  });
  expect(width, at).toBeLessThanOrEqual(240);
  expect((await lineTops(box, name)).length, `lines of ${at}`).toBeGreaterThan(1);
}

/** Each choice of the radio group `name` (a view, a table) in turn, swept. */
async function sweepEach(page: Page, name: string, at: string) {
  const choices = page.getByRole('radiogroup', { name }).getByRole('radio');
  await expect(choices.first()).toBeVisible();
  for (const choice of await choices.all()) {
    await choice.click();
    await sweep(page, `${at}, ${await choice.textContent()}`);
  }
}

// DR6-170 (Q4 (a), Owner 05/11/2026): a sweep of every main screen with the longest names found
// so far, so a screen added later that lets one push the window sideways fails here.
test('a customer of 81 letters, an RM and a team of 160, a model of 100 push no main screen sideways, in any scope', async ({
  page,
}) => {
  test.setTimeout(LONG_SWEEP);
  const customer = unbroken('K', 81);
  const rm = unbroken('R', 160);
  const team = unbroken('T', 160);
  const model = unbroken('W', 100);
  const lead = unbroken('L', 160);
  const scopes: readonly ScopeKind[] = ['Toàn bộ', 'Team', 'RM'];
  /** The scope `kind` picked in the menu of the toolbar: the whole team, or its RM. */
  const setScope = async (kind: ScopeKind) => {
    if (kind === 'Toàn bộ') return pickScope(page, 'all');
    await pickScope(page, kind === 'Team' ? { team } : { team, rm });
    // Narrower than the name, the pill says it whole under the pointer (and only there: a title
    // kept on it would be read as its description, DR6-187).
    const pill = scopePill(page);
    await expectCapped(pill);
    await pill.hover();
    await expect(pill).toHaveAttribute('title', kind === 'Team' ? `Team ${team}` : rm);
    await page.mouse.move(0, 0);
  };
  /**
   * DS-36: the line under the name of the screen, cut short, where the screen drew an element in
   * it (a span read out as it changes, the name of an RM in bold): the pointer straight onto that
   * element reads the whole line, and off the line the title is gone.
   */
  const expectSubReadOnChild = async (whole: RegExp) => {
    const sub = screenSub(page);
    await expect(sub).toHaveText(whole);
    expect(await sub.evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(true);
    const box = (await sub.boundingBox())!;
    const at = [box.x + 4, box.y + box.height / 2] as const;
    const onChild = sub.evaluate((line, [x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== line && line.contains(hit);
    }, at);
    expect(await onChild, 'the pointer is on an element in the line').toBe(true);
    await page.mouse.move(...at);
    await expect(sub).toHaveAttribute('title', whole);
    expect(await sub.getAttribute('title')).toBe(await sub.textContent());
    await page.mouse.move(0, 0);
    await expect(sub).not.toHaveAttribute('title');
  };

  // A customer with an analysis by the Mock, which the file below makes one by OpenCode.
  await createKycCustomer(page, customer);
  await addKycNote(page, customer, discoveryFacts);
  const profile = await page.evaluate(() => location.hash);
  await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(panelOf(page)).toContainText('CURRENT');

  // The customer's RM and their team renamed, the analysis's model one no list has: as in a
  // backup edited by hand, the only way to such a model.
  await open(page, 'Cài đặt');
  await settingsSection(page, 'Dữ liệu');
  const backup = page.getByRole('region', { name: 'Xuất / nhập backup' });
  const download = page.waitForEvent('download');
  await backup.getByRole('button', { name: 'Xuất backup' }).click();
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8')) as {
    tables: Record<string, Record<string, unknown>[]>;
  };
  const rows = (table: string) => file.tables[table]!;
  const ours = rows('customers').find((row) => row.name === customer)!;
  const person = rows('people').find((row) => row.id === ours.rm_id)!;
  rows('teams').find((row) => row.id === person.team_id)!.name = team;
  person.name = rm;
  // Someone who is no RM too: a name of 160 letters among those who coordinate (review of #1360).
  rows('people').find((row) => row.role !== 'RM')!.name = lead;
  Object.assign(
    rows('ai_analyses').find((row) => row.customer_id === ours.id)!,
    {
      provider: 'OPENCODE_GO',
      model,
      reasoning: 'DEFAULT',
    },
  );
  // Settings → AI on a model of 160 letters no list has: the warning of Cài đặt → AI names it (review #1402).
  const stored = unbroken('V', 160);
  const ai = {
    provider: 'OPENCODE_GO',
    opencodePlan: 'CREDIT',
    model: stored,
    reasoning: 'DEFAULT',
  };
  file.tables.settings = [
    ...rows('settings').filter((row) => row.key !== 'ai'),
    { key: 'ai', value_json: JSON.stringify(ai), updated_at: '2026-09-15T08:00:00.000Z' },
  ];
  await backup.getByLabel('Nhập backup').setInputFiles({
    name: 'long-names.p2cbackup',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page
    .getByRole('dialog', { name: 'Thay toàn bộ dữ liệu?' })
    .getByRole('button', { name: 'Thay dữ liệu', exact: true })
    .click();
  await expect(backup.getByRole('status')).toContainText('Đã nhập backup xuất lúc');
  await settingsSection(page, 'AI');
  const warning = page.getByRole('note').filter({ hasText: stored });
  await expectHolds(page, warning, 'the warning of Cài đặt → AI');

  // Lịch hẹn: the list and the detail of an appointment of the customer, in each scope.
  await open(page, 'Lịch hẹn');
  // The filter of who coordinates sits in a box of its own width, narrower than the name picked:
  // the name is cut in the field, and widens neither the page nor the screen. WebKit counts the
  // cut text of a list in the scrolling width of whatever holds it (Mac-7b), so any list held
  // narrower than its choice is swept.
  const coordinator = page.getByRole('combobox', { name: 'Phối hợp' });
  const leadChoice = await coordinator.locator('option', { hasText: lead }).textContent();
  await coordinator.selectOption({ label: leadChoice! });
  await expect(coordinator.locator('option:checked')).toHaveText(leadChoice!);
  await sweep(page, 'Lịch hẹn, a coordinator of 160 letters');
  await coordinator.selectOption({ index: 0 });
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill(customer);
  await booking
    .getByRole('list', { name: 'KH khớp' })
    .getByRole('button')
    .filter({ hasText: customer })
    .click();
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('16/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toBeHidden();
  const detail = page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });
  for (const kind of scopes) {
    await setScope(kind);
    await expect(detail).toContainText(`${rm} · ${team}`);
    await sweep(page, `Lịch hẹn, ${kind}`);
  }
  // Into Thùng rác, below: its row there names the customer and the RM.
  await detail.getByRole('button', { name: 'Xóa', exact: true }).click();
  const remove = page.getByRole('dialog', { name: 'Xóa lịch hẹn 16/09/2026?' });
  await remove.getByRole('button', { name: 'Xóa lịch hẹn' }).click();
  await expect(remove).toBeHidden();

  for (const kind of scopes) {
    await open(page, 'Khách hàng');
    await setScope(kind);
    if (kind !== 'Toàn bộ') {
      // The line under the name of the screen: cut short by the name of the team, it is read
      // whole under the pointer, the count of customers at its end too; with an RM picked in the
      // menu it is the count alone, whole in the line, and takes no tooltip. The title is there
      // only under the pointer: kept, it would be the description of the line, soon an old one.
      const sub = screenSub(page);
      await expect(sub).toHaveText(/KH đang mở · [\d,]+ đã đóng$/);
      await sub.hover();
      if (kind === 'Team') {
        await expect(sub).toHaveAttribute('title', /^Cả team T.+ KH đang mở · [\d,]+ đã đóng$/);
      } else await expect(sub).not.toHaveAttribute('title');
      await page.mouse.move(0, 0);
      await expect(sub).not.toHaveAttribute('title');
    }
    if (kind === 'Team') {
      // DS-37: in the menu of the scope, a name cut in its row at 320 px is the `title` of its
      // words, what a hover reads; the row keeps its name, by which it is found here.
      await scopePill(page).click();
      for (const [row, name] of [
        [teamRow(page, team), `Team ${team}`],
        [scopeMenu(page).getByRole('menuitemradio', { name: rm, exact: true }), rm],
      ] as const) {
        const words = row.getByTitle(name, { exact: true });
        await expect(words).toHaveText(name);
        expect(await words.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect(scopeMenu(page)).toBeHidden();
      // DS-36: in the strip of the team, the name of an RM cut in its chip is the `title` of its
      // words, what a hover reads; the chip keeps its own name, the count after the name.
      const chip = page
        .getByRole('region', { name: `RM của team ${team}` })
        .getByRole('button', { name: new RegExp(`^${rm}`) });
      const words = chip.getByTitle(rm, { exact: true });
      await expect(words).toHaveText(rm);
      expect(await words.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
      await expect(chip).toHaveAccessibleName(new RegExp(`^${rm}\\s*\\d+$`));
      await expect(chip).toHaveAttribute('aria-pressed', 'false');
      // That RM picked in the strip: the line starts with the name in bold, an element of its own.
      await chip.click();
      await expectSubReadOnChild(new RegExp(`^${rm} · .+ đã đóng$`));
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'false');
    }
    for (const view of ['Bảng', 'Kanban']) {
      await page
        .getByRole('radiogroup', { name: 'Cách xem' })
        .getByRole('radio', { name: view })
        .click();
      await expect(page.getByRole('link', { name: customer })).toBeVisible();
      await sweep(page, `Khách hàng, ${view}, ${kind}`);
      if (view === 'Bảng') {
        await expectNameCapped(page, customer, `the customer of Khách hàng, ${kind}`);
        await expectNameCapped(page, rm, `the RM of Khách hàng, ${kind}`);
      }
    }
    // Tổng quan and Báo cáo are for the scope picked, at once.
    await open(page, 'Tổng quan');
    await sweep(page, `Tổng quan, ${kind}`);
    // The window the sweep leaves: the step that narrows it gives it back (DS-37).
    const size = page.viewportSize()!;
    if (kind !== 'Toàn bộ') {
      // The line of Tổng quan is one element, read out as it changes; the smallest window.
      await page.setViewportSize({ width: 1100, height: 700 });
      await expectSubReadOnChild(new RegExp(`${kind === 'Team' ? `Team ${team}` : rm}$`));
      await page.setViewportSize(size);
    }
    expect(page.viewportSize(), `the window Báo cáo opens in, ${kind}`).toEqual(size);
    await open(page, 'Báo cáo');
    await sweep(page, `Báo cáo, Bản tin, ${kind}`);
    await openLedger(page);
    await sweepEach(page, 'Bảng của Sổ số', `Báo cáo, ${kind}`);
  }

  await open(page, 'Team & nhân sự');
  await teamList(page)
    .getByRole('button', { name: new RegExp(`^${team}`) })
    .click();
  await expect(page.getByRole('region', { name: `Thành viên team ${team}` })).toContainText(rm);
  await sweep(page, 'Team & nhân sự');
  // "Sửa nhân sự" of the RM: the list Team of the dialog holds the team of 160 letters, cut in the
  // field, which stays in the dialog; the dialog does not scroll sideways for it.
  await page
    .getByRole('region', { name: `Thành viên team ${team}` })
    .getByRole('button', { name: `Sửa ${rm}`, exact: true })
    .click();
  const edit = page.getByRole('dialog', { name: 'Sửa nhân sự' });
  const teamOfPerson = edit.getByRole('combobox', { name: /^Team/ });
  await expect(teamOfPerson.locator('option:checked')).toHaveText(team);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSideways(page, `Sửa nhân sự at ${width}`);
    expect(await scrolls(edit), `Sửa nhân sự at ${width}`).toBe(false);
    expect(await right(teamOfPerson), `Team of Sửa nhân sự at ${width}`).toBeLessThanOrEqual(
      await right(edit),
    );
  }
  await edit.getByRole('button', { name: 'Hủy' }).click();
  await expect(edit).toBeHidden();
  // Into Thùng rác, below: a team of 160 letters, its name the first line of "Bản ghi".
  const gone = unbroken('G', 160);
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill(gone);
  await create.getByRole('button', { name: 'Tạo team' }).click();
  await expect(create).toBeHidden();
  await teamList(page)
    .getByRole('button', { name: new RegExp(`^${gone} `) })
    .click();
  await page
    .getByRole('region', { name: `Thành viên team ${gone}` })
    .getByRole('button', { name: 'Xóa team' })
    .click();
  const removeTeam = page.getByRole('dialog', { name: `Xóa team ${gone}?` });
  await removeTeam.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(removeTeam).toBeHidden();

  // The profile: its line under the name, Hợp đồng with a policy by the RM, the history of AI.
  await page.evaluate((hash) => (location.hash = hash), profile);
  const policies = page.getByRole('region', { name: 'Hợp đồng', exact: true });
  await policies.getByRole('button', { name: '+ Hợp đồng' }).first().click();
  const submit = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  await submit.getByRole('textbox', { name: /^Ngày nộp/ }).fill('10/9');
  await submit.getByRole('textbox', { name: /^FYP nộp/ }).fill('500tr');
  await submit.getByRole('button', { name: 'Lưu HĐ' }).click();
  await expect(submit).toBeHidden();
  await expect(policies).toContainText(rm);
  await expect(panelOf(page).getByRole('table', { name: 'Lịch sử phân tích' })).toContainText(
    model,
  );
  await sweep(page, 'hồ sơ');

  // The customer deleted: in Thùng rác, with the appointment and the team deleted above, its name
  // is the first line of "Bản ghi", its RM and team are "Thuộc".
  await page.getByRole('button', { name: 'Sửa hồ sơ', exact: true }).click();
  await page
    .getByRole('dialog', { name: `Sửa hồ sơ · ${customer}` })
    .getByRole('button', { name: 'Xóa KH…' })
    .click();
  await page
    .getByRole('dialog', { name: `Xóa ${customer}?` })
    .getByRole('button', { name: 'Xóa KH' })
    .click();
  await expect(page).toHaveURL(/#\/customers$/);
  await open(page, 'Cài đặt');
  await settingsSection(page, 'Thùng rác');
  const records = page.getByRole('region', { name: 'Thùng rác' }).getByRole('table');
  for (const name of [customer, gone, `RM ${rm}`]) await expect(records).toContainText(name);
  await sweep(page, 'Thùng rác');
});

/**
 * `box`, a dialog or a line said after an action, holds all it says at each width of the exe:
 * nothing of it ends past its edge or scrolls it sideways, and the page stays in the window.
 */
async function expectHolds(page: Page, box: Locator, at: string) {
  await expect(box, at).toBeVisible();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    // Polled, as WebKit may draw a chart at the new width a frame or more later.
    await expect.poll(() => sticksOut(box), `${at} at ${width}`).toEqual([]);
    await expect.poll(() => scrolls(box), `${at} at ${width}`).toBe(false);
    await expectNoSideways(page, `${at} at ${width}`);
  }
}

// DR6-183: the sweep above is of each screen at rest. What a screen says after an action,
// the body of a dialog, an error of the AI and the tooltip of a chart break a name with no space
// too: once in what they share (the body of `Dialog`, `ALERT`, the theme of a chart).
test('names of 160 letters, an error of 200, break in the body of a dialog, a line said after an action and a tooltip', async ({
  page,
}) => {
  test.setTimeout(LONG_SWEEP);
  await asExe(page);
  const customer = unbroken('K', 160);
  const rm = unbroken('R', 160);
  const team = unbroken('T', 160);
  await page.goto('/#/team');
  await renameTeam(page, 'Bình Minh', team);
  const members = page.getByRole('region', { name: `Thành viên team ${team}` });
  const editRm = members.getByRole('table').getByRole('button', { name: /^Sửa / }).first();
  await renamePerson(page, editRm, rm);

  // 9c: a second team of that name is refused, in a line of the dialog that names it.
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill(team);
  await create.getByRole('button', { name: 'Tạo team' }).click();
  await expect(create).toContainText(`Đã có team "${team}".`);
  await expectHolds(page, create, '9c, a team that exists');
  await create.getByRole('button', { name: 'Hủy' }).click();

  // 9b: "Xóa nhân sự" of an RM who has records is refused, in the body of the dialog.
  await members.getByRole('button', { name: `Sửa ${rm}`, exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa nhân sự' });
  await edit.getByRole('button', { name: 'Xóa nhân sự' }).click();
  const removeRm = page.getByRole('dialog', { name: `Xóa ${rm}?` });
  await expect(removeRm.getByRole('alert')).toContainText('RM còn dữ liệu');
  await expectHolds(page, removeRm, '9b, refused');
  await removeRm.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(removeRm).toBeHidden();

  // A customer of that RM, then an appointment made while the scope is another team: the line
  // said after it names the RM (6a).
  await open(page, 'Khách hàng');
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const person = page.getByRole('dialog', { name: 'Khách hàng mới' });
  await person.getByRole('textbox', { name: 'Họ tên' }).fill(customer);
  const rmList = person.getByRole('combobox', { name: 'RM phụ trách' });
  await rmList.selectOption({
    label: (await rmList.locator('option', { hasText: rm }).textContent())!,
  });
  await person.getByRole('textbox', { name: /^Ngày sinh/ }).fill('1984');
  await person.getByRole('radio', { name: 'Nữ' }).check();
  await person.getByRole('button', { name: 'Lưu KH' }).click();
  await expect(person).toBeHidden();
  await open(page, 'Lịch hẹn');
  await pickScope(page, { team: 'Sao Mai' });
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill(customer);
  await booking
    .getByRole('list', { name: 'KH khớp' })
    .getByRole('button')
    .filter({ hasText: customer })
    .click();
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('16/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toBeHidden();
  const outside = page.getByRole('status').filter({ hasText: 'ngoài góc nhìn' });
  await expect(outside).toContainText(`Đã tạo lịch hẹn 16/09/2026 cho ${rm}.`);
  await expectHolds(page, outside, 'the line of an appointment made out of the scope');

  // Tổng quan, the scope of the team: the lead number names it in its heading, Điểm nhấn in the
  // sentence of its rank; the chart, of the scope picked, no longer does.
  await open(page, 'Tổng quan');
  await pickScope(page, { team });
  const lead = page.getByRole('region', { name: 'Doanh số' });
  await expect(lead.getByRole('heading')).toContainText(`Team ${team}`);
  await expectHolds(page, lead, 'the lead number of a team');
  await expectHolds(page, page.getByRole('region', { name: 'Điểm nhấn' }), 'Điểm nhấn of a team');
  // The chart clips at its sides, so it pushes nothing (WebKit, CI run 44214901028).
  await expect(page.getByRole('img', { name: 'Diễn biến khách hàng theo nhóm' })).toHaveCSS(
    'overflow-x',
    'clip',
  );
  await pickScope(page, { team: 'Sao Mai' });

  // The customer deleted, then restored: the dialog that asks (11b) and the line said after (11e).
  await open(page, 'Khách hàng');
  await pickScope(page, 'all');
  await page
    .getByRole('radiogroup', { name: 'Cách xem' })
    .getByRole('radio', { name: 'Bảng' })
    .click();
  await page.getByRole('link', { name: customer }).click();
  await page.getByRole('button', { name: 'Sửa hồ sơ', exact: true }).click();
  await page
    .getByRole('dialog', { name: `Sửa hồ sơ · ${customer}` })
    .getByRole('button', { name: 'Xóa KH…' })
    .click();
  await page
    .getByRole('dialog', { name: `Xóa ${customer}?` })
    .getByRole('button', { name: 'Xóa KH' })
    .click();
  await expect(page).toHaveURL(/#\/customers$/);
  await open(page, 'Cài đặt');
  await settingsSection(page, 'Thùng rác');
  const trash = page.getByRole('region', { name: 'Thùng rác' });
  await trash.getByRole('button', { name: new RegExp(`^Khôi phục KH ${customer}`) }).click();
  const restore = page.getByRole('dialog', { name: `Khôi phục ${customer}?` });
  await expectHolds(page, restore, 'the dialog that restores');
  await restore.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await expect(restore).toBeHidden();
  const restored = trash.getByRole('status');
  await expect(restored).toContainText(`Đã khôi phục KH ${customer}`);
  await expectHolds(page, restored, '11e, the line of a restore');

  // An error of OpenCode whose message has no space, at Kiểm tra kết nối.
  await settingsSection(page, 'AI');
  await page
    .getByRole('radiogroup', { name: 'Provider' })
    .getByRole('radio', { name: 'OpenCode' })
    .check();
  const message = unbroken('E', 200);
  await page.evaluate(
    (message) => (window.exe.aiError = { code: 'AI_HTTP', httpStatus: 502, message }),
    message,
  );
  const check = page.getByRole('region', { name: 'Kiểm tra kết nối' });
  await check.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expect(check.getByRole('alert')).toContainText(message);
  await expectHolds(page, check, 'the error of Kiểm tra kết nối');

  // Review #1402: the line of a check that passed, and the line of an analysis that runs, name the model;
  // a name longer than the line breaks in them as the error does.
  const model = unbroken('M', 100);
  await page.evaluate(() => (window.exe.aiError = null));
  await check.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  const passed = check.getByRole('status');
  await expect(passed).toContainText('Kết nối được');
  await passed.evaluate((line, model) => line.append(` ${model}`), model);
  await expectHolds(page, passed, 'the line of a check that passed');
  await page.evaluate(
    (message) => (window.exe.aiError = { code: 'AI_HTTP', httpStatus: 502, message }),
    message,
  );

  // The same error at Phân tích, said in the shape of every error with its Thử lại (VA3c): the
  // first line of the shape breaks as its next one does (review of PR 1406).
  await open(page, 'Khách hàng');
  await page.getByRole('link', { name: customer }).click();
  await addKycNote(page, customer, discoveryFacts);
  const panel = panelOf(page);
  await panel.getByRole('button', { name: 'Phân tích', exact: true }).click();
  await expect(panel.getByRole('alert')).toContainText(message);
  await expect(panel.getByRole('alert').getByRole('button', { name: 'Thử lại' })).toBeVisible();
  await expectHolds(page, panel, 'the error of Phân tích');

  await page.evaluate(() => {
    window.exe.aiError = null;
    window.exe.holdAi();
  });
  await panel.getByRole('alert').getByRole('button', { name: 'Thử lại' }).click();
  const running = panel.getByRole('status').filter({ hasText: 'Đang phân tích' });
  await running
    .locator('span')
    .first()
    .evaluate((line, model) => line.append(` ${model}`), model);
  await expectHolds(page, running, 'the line of an analysis that runs');
  await page.evaluate(() => window.exe.releaseAi());
});

// Review #1402: the bodies of the dialogs of Issue #1385 the case above does not open (6b, 6h, 6f, 8d, 9a),
// and the line of Khách hàng after a customer made out of the scope, with a customer, an RM, a team
// and an IS of 160 letters: in the customer matched and picked, a coordinator, "Khi lưu", a list.
test('names of 160 letters break in the body of 6b, 6h, 6f, 8d and 9a, and in the line of a customer made out of the scope', async ({
  page,
}) => {
  test.setTimeout(LONG_SWEEP);
  const customer = unbroken('K', 160);
  const rm = unbroken('R', 160);
  const team = unbroken('T', 160);
  const is = unbroken('S', 160);
  await page.goto('/#/team');
  await renameTeam(page, 'Bình Minh', team);
  const members = page.getByRole('region', { name: `Thành viên team ${team}` });
  const firstRm = members.getByRole('table').getByRole('button', { name: /^Sửa / }).first();
  await renamePerson(page, firstRm, rm);
  const support = page.getByRole('region', { name: 'Người hỗ trợ' }).getByRole('listitem');
  const isRow = support.filter({ has: page.getByText('IS', { exact: true }) }).first();
  await renamePerson(page, isRow.getByRole('button', { name: /^Sửa / }), is);

  // 9a: a person added to the team shown, its list Team on the team of 160 letters.
  await page.getByRole('button', { name: '+ Nhân sự' }).click();
  const add = page.getByRole('dialog', { name: 'Nhân sự mới' });
  await add.getByRole('radio', { name: 'RM', exact: true }).check();
  const teamField = add.getByRole('combobox', { name: /^Team/ });
  await expect(teamField.locator('option:checked')).toHaveText(team);
  await expectHolds(page, add, '9a');
  await add.getByRole('button', { name: 'Hủy' }).click();
  await expect(add).toBeHidden();

  // Khách hàng in the scope of another team: the line said after the customer names it and its RM.
  await open(page, 'Khách hàng');
  await pickScope(page, { team: 'Sao Mai' });
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const person = page.getByRole('dialog', { name: 'Khách hàng mới' });
  await person.getByRole('textbox', { name: 'Họ tên' }).fill(customer);
  const rmList = person.getByRole('combobox', { name: 'RM phụ trách' });
  await rmList.selectOption({
    label: (await rmList.locator('option', { hasText: rm }).textContent())!,
  });
  await person.getByRole('textbox', { name: /^Ngày sinh/ }).fill('1984');
  await person.getByRole('radio', { name: 'Nữ' }).check();
  await person.getByRole('button', { name: 'Lưu KH' }).click();
  await expect(person).toBeHidden();
  const outside = page.getByRole('status').filter({ hasText: 'ngoài góc nhìn' });
  await expect(outside).toContainText(`Đã tạo KH ${customer} cho ${rm}.`);
  await expectHolds(page, outside, 'the line of a customer made out of the scope');

  // 6b on a day past, for 6h and 6f below: the customer matched while the list of coordinators
  // still offers the IS, then picked with the IS as coordinator.
  await open(page, 'Lịch hẹn');
  await pickScope(page, 'all');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const booking = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  const pick = booking.getByRole('combobox', { name: 'Thêm người phối hợp' });
  await expect(pick.locator('option', { hasText: is })).toHaveCount(1);
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill(customer);
  const match = booking.getByRole('list', { name: 'KH khớp' }).getByRole('button');
  await expect(match.filter({ hasText: customer })).toBeVisible();
  await expectHolds(page, booking, '6b, the matches and the IS in the list of coordinators');
  await match.filter({ hasText: customer }).click();
  await pick.selectOption({
    label: (await pick.locator('option', { hasText: is }).textContent())!,
  });
  await booking.getByRole('button', { name: 'Thêm', exact: true }).click();
  await expect(booking.getByRole('button', { name: `Bỏ IS ${is}` })).toBeVisible();
  await expectHolds(page, booking, '6b, the customer picked and a coordinator');
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('14/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toBeHidden();
  const detail = page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });
  await expect(detail).toContainText(`${rm} · ${team}`);

  // 6h: the next appointment of that day past, its coordinator taken from it.
  await detail.getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' }).click();
  const next = page.getByRole('dialog', { name: 'Lịch hẹn tiếp theo' });
  await expect(next.getByRole('button', { name: `Bỏ IS ${is}` })).toBeVisible();
  await expectHolds(page, next, '6h');
  await next.getByRole('button', { name: 'Hủy' }).click();
  await expect(next).toBeHidden();

  // 6f: the meeting met (its stage after kept: the customer was made the day after, D10), then its
  // outcome edited, its coordinator there.
  await detail.getByRole('button', { name: 'Ghi kết quả' }).click();
  const outcome = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  await outcome.getByRole('textbox', { name: /^Việc tiếp theo/ }).fill('Gửi bảng minh họa');
  await outcome.getByRole('button', { name: 'Lưu kết quả' }).click();
  await expect(outcome).toBeHidden();
  await detail.getByRole('button', { name: 'Sửa kết quả' }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa kết quả cuộc gặp' });
  await expect(edit.getByRole('button', { name: `Bỏ IS ${is}` })).toBeVisible();
  await expectHolds(page, edit, '6f');
  await edit.getByRole('button', { name: 'Hủy' }).click();
  await expect(edit).toBeHidden();

  // 8d: a policy of the customer issued, then its issued FYP corrected: the line "Khi lưu" names
  // the RM.
  await detail.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  const policies = page.getByRole('region', { name: 'Hợp đồng', exact: true });
  await policies.getByRole('button', { name: '+ Hợp đồng' }).first().click();
  const submit = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  await submit.getByRole('textbox', { name: /^Ngày nộp/ }).fill('1/9');
  await submit.getByRole('textbox', { name: /^FYP nộp/ }).fill('400tr');
  await submit.getByRole('button', { name: 'Lưu HĐ' }).click();
  await expect(submit).toBeHidden();
  const row = policies.getByRole('listitem').filter({ hasText: 'Nộp 01/09 · 400 tr' });
  await row.getByRole('button', { name: 'Phát hành HĐ nộp 01/09/2026' }).click();
  await page
    .getByRole('dialog', { name: 'Phát hành HĐ' })
    .getByRole('button', { name: 'Phát hành', exact: true })
    .click();
  await expect(row).toContainText('Đã phát hành');
  await row.getByRole('button', { name: 'Sửa HĐ nộp 01/09/2026' }).click();
  const policy = page.getByRole('dialog', { name: `Sửa HĐ · ${customer}` });
  await policy.getByRole('textbox', { name: 'FYP phát hành sửa tay' }).fill('385.5tr');
  await expect(policy).toContainText(`FYP phát hành tháng 09/2026 của RM ${rm} giảm 14.5 tr`);
  await expectHolds(page, policy, '8d');
  await policy.getByRole('button', { name: 'Hủy' }).click();
  await expect(policy).toBeHidden();
});
