import { expect, test, type Locator, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  drawnCorner,
  holdSlowReads,
  lowestContrast,
  markOs,
  onBrightestGlass,
  openProfile,
  panelOf,
  pickPeriodKind,
  pickScope,
  pressButton,
  releaseRead,
  setTransparency,
  stubChatGptWeb,
  token,
  openLedger,
} from './support';

// VA3a (mockup components.html 04, 05, 06): a card has no border, a table of numbers shows the row
// whose details are open, a dialog is the focus layer in three parts. ADR-0013: text at 4.5:1.
const TEXT_CONTRAST = 4.5;
const SYSTEMS = ['win', 'mac'] as const;

/**
 * `card` is drawn as a card of the system the page is marked with: material, no border. Its text
 * reads 4.5:1 on it; of a table that sorts, `text` is its rows: the arrow of a column not sorted is
 * no text, and stands out 3:1 (theme.spec.ts).
 */
async function expectCard(page: Page, card: Locator, at: string, text = card) {
  await expect(card, at).toBeVisible();
  for (const os of SYSTEMS) {
    await markOs(page, os);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      await expect(card, `${at}, ${os}`).toHaveCSS(`border-${side}-width`, '0px');
    }
    await expect(card, `${at}, ${os}`).toHaveCSS('background-image', /^linear-gradient\(/);
    await expect(card, `${at}, ${os}`).not.toHaveCSS('box-shadow', 'none');
    await expect(card, `${at}, ${os}`).toHaveCSS(
      'border-radius',
      await drawnCorner(page, { win: 8, mac: 16 }),
    );
  }
  expect(await lowestContrast(text), `text of ${at}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
}

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('the cards of Tổng quan, Lịch hẹn, a profile and Cài đặt have no border, the material and the corner of a card', async ({
  page,
}) => {
  await page.goto('/');
  await expectCard(page, region(page, 'Chuyển RF'), 'a tile of Tổng quan');
  await expectCard(page, region(page, 'So sánh team'), 'a block of Tổng quan');

  await page.goto('/#/appointments');
  const list = region(page, 'Danh sách lịch hẹn');
  await expectCard(page, list, 'the list of Lịch hẹn', list.getByRole('rowgroup').last());
  expect(await lowestContrast(list.getByRole('heading'))).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  await expectCard(
    page,
    page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' }),
    'the detail of Lịch hẹn',
  );

  await openProfile(page);
  await expectCard(page, region(page, 'Hợp đồng'), 'Hợp đồng of a profile');

  await page.goto('/#/settings');
  await expectCard(
    page,
    page.getByRole('navigation', { name: 'Mục cài đặt' }),
    'the sections of Cài đặt',
  );
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'Dữ liệu' })
    .click();
  await expectCard(page, region(page, 'Xuất / nhập backup'), 'a section of Cài đặt');
});

/** `colors`, each as painted on the ground of the content (--bg-0): its red, green and blue. */
const onGround = (page: Page, colors: string[]) =>
  page.evaluate((colors) => {
    const context = document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true })!;
    const ground = getComputedStyle(document.documentElement).getPropertyValue('--bg-0');
    return colors.map((color) => {
      for (const paint of [ground, color]) {
        context.fillStyle = paint;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    });
  }, colors);

// The material of a card is see-through, and the name column of a report stays put over figures
// that scroll under it: it is solid, at the midpoint of the card's vertical gradient so the column
// is no band of another colour (review of PR 1402).
test('the name column of a report, which stays put, is a shade of the card around it', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await openLedger(page);
  const card = region(page, 'Kết quả');
  const name = card.getByRole('rowheader').first();
  await expect(name).toHaveCSS('position', 'sticky');
  const style = (box: Locator, property: 'backgroundColor' | 'backgroundImage') =>
    box.evaluate((node, property) => getComputedStyle(node)[property], property);
  const ends = (await style(card, 'backgroundImage')).match(/rgba?\([^()]*\)/g) ?? [];
  expect(ends).toHaveLength(2);
  const [cell = [], top = [], bottom = []] = await onGround(page, [
    await style(name, 'backgroundColor'),
    ...ends,
  ]);
  expect(top).not.toEqual(bottom);
  cell.forEach((shade, channel) => {
    const [dark = 0, light = 0] = [top[channel]!, bottom[channel]!].sort((a, b) => a - b);
    expect(shade, `channel ${channel}`).toBeGreaterThanOrEqual(dark);
    expect(shade, `channel ${channel}`).toBeLessThanOrEqual(light);
    // Midpoint of the two stops (5.25% white between 7% and 3.5%), within 1 RGB step of rounding.
    expect(Math.abs(shade - (dark + light) / 2), `channel ${channel} midpoint`).toBeLessThanOrEqual(
      1,
    );
  });
  // Under the light of the card as the rest of it: an index of its own would lift it above.
  await expect(name).toHaveCSS('z-index', 'auto');
});

test('the light of a card follows the pointer over it', async ({ page }) => {
  await page.goto('/#/appointments');
  const card = region(page, 'Danh sách lịch hẹn');
  await card.scrollIntoViewIfNeeded();
  const box = (await card.boundingBox())!;
  const light = () =>
    card.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.getPropertyValue('--mx'), style.getPropertyValue('--my')];
    });

  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
  const [x = 0, y = 0] = (await light()).map(parseFloat);
  expect(Math.round(x)).toBe(25);
  expect(Math.round(y)).toBe(50);
  await expect
    .poll(() => card.evaluate((node) => getComputedStyle(node, '::after').opacity))
    .toBe('1');
});

test('the row of the appointment open in Chi tiết is the current one, painted as chosen (DR6-188)', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/appointments');
  const table = page.getByRole('table', { name: 'Danh sách lịch hẹn' });
  const current = table.locator('tbody tr[aria-current="true"]');
  await expect(table.locator('tbody tr').first()).toBeVisible();
  await expect(current).toHaveCount(0);
  // A table of numbers: one line of heading, as written; a cell 10 × 12 px, a heading 8 × 12 px
  // (components.html 05, review #1402).
  await expect(table.getByRole('columnheader').first()).toHaveCSS('text-transform', 'none');
  await expect(table.getByRole('columnheader').first()).toHaveCSS('padding', '8px 12px');
  await expect(table.getByRole('cell').first()).toHaveCSS('padding', '10px 12px');

  const rows = table.locator('tbody tr');
  for (const index of [1, 0]) {
    const row = rows.nth(index);
    const name = (await row.getByRole('button').textContent())!;
    await row.getByRole('button').click();
    await expect(
      page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' }).getByRole('heading').first(),
    ).toContainText(name);
    await expect(current).toHaveCount(1);
    await expect(row).toHaveAttribute('aria-current', 'true');
    // The pointer off the table: the fill of a chosen row, not of a row under the pointer.
    await page.mouse.move(0, 0);
    await expect(row).toHaveCSS('background-color', 'rgba(217, 178, 106, 0.14)');
    // --text-2 and --text-3 are under 4.5:1 on the chosen row over the brightest glass of macOS:
    // what the row writes in them is --text there (review #1418).
    for (const lighter of ['--text-2', '--text-3']) {
      expect(
        await row.evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), lighter),
      ).toBe(await token(page, '--text'));
    }
    expect(await lowestContrast(row), `row ${index}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  }
  // The standard the Owner chose: the chosen rows over the brightest glass of macOS (review #1418), names
  // masked, so the trigger typed on row 1 is dots in --text-2 straight on the tint.
  await onBrightestGlass(page);
  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(rows.nth(1).getByText('đã ẩn')).toHaveCount(1);
  for (const index of [1, 0]) {
    const row = rows.nth(index);
    await row.getByRole('button').click();
    await expect(row).toHaveAttribute('aria-current', 'true');
    await page.mouse.move(0, 0);
    expect(await lowestContrast(row), `row ${index}, glass`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  }
});

/**
 * How far `table` runs past the box that scrolls it sideways, or with none (Danh sách lịch hẹn,
 * Khách hàng) past the content of the narrowest box around it, its card or the window (review #1477):
 * with its cells as they are, and with the 10 px at their sides of before review #1402.
 */
const pastItsBox = (table: Locator) =>
  table.evaluate((node) => {
    const past = () => {
      let box = node.parentElement;
      while (box && !['auto', 'scroll'].includes(getComputedStyle(box).overflowX)) {
        box = box.parentElement;
      }
      if (box) return box.scrollWidth - box.clientWidth;
      let edge = Infinity;
      for (let around = node.parentElement; around; around = around.parentElement) {
        const style = getComputedStyle(around);
        const inner =
          around.getBoundingClientRect().right -
          parseFloat(style.borderRightWidth) -
          parseFloat(style.paddingRight);
        edge = Math.min(edge, inner);
      }
      return Math.max(0, Math.round(node.getBoundingClientRect().right - edge));
    };
    const now = past();
    const cells = [...node.querySelectorAll<HTMLElement>('th, td')];
    for (const cell of cells) cell.style.paddingInline = '10px';
    const before = past();
    for (const cell of cells) cell.style.paddingInline = '';
    return { now, before };
  });

// Cells of 10 × 12 px take no table of the smallest window further past its card than before
// (review #1402). The members of a team run past it already (23 px on Windows, 31 on macOS in Edge): they
// keep 10 px until C3 fits them (review #1408).
test('at 1 100 × 700 cells of 10 × 12 px take no table further past its card', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const tables = [
    ['/#/appointments', 'Danh sách lịch hẹn'],
    ['/#/customers', 'Khách hàng'],
    ['/#/team', /^Thành viên team /],
  ] as const;
  for (const [screen, name] of tables) {
    await page.goto(screen);
    if (name === 'Khách hàng') {
      await page
        .getByRole('radiogroup', { name: 'Cách xem' })
        .getByRole('radio', { name: 'Bảng' })
        .click();
    }
    const table = page.getByRole('table', { name });
    await expect(table).toBeVisible();
    for (const os of SYSTEMS) {
      await markOs(page, os);
      const { now, before } = await pastItsBox(table);
      expect(now, `${String(name)}, ${os}`).toBeLessThanOrEqual(before);
    }
  }
});

// Review #1473: the link of a tile covers the whole of it, and takes no room of its own in it.
test('the link of a tile of Tổng quan covers the tile', async ({ page }) => {
  await page.goto('/');
  const tile = region(page, 'Chuyển RF');
  const box = async (of: Locator) => {
    const { x, y, width, height } = (await of.boundingBox())!;
    return [x, y, width, height].map(Math.round);
  };
  expect(await box(tile.getByRole('link'))).toEqual(await box(tile));
});

// D8b (review of PR 1664): the pill of the change is its colour mixed into --bg-0, not a tint let
// through to the card; a 0 of the table is --text-3, one step lighter on a row with a fill of its
// own, the team that is open and the row under the pointer.
test('Tổng quan reads 4.5:1 on its fills: the pill of the change, a 0 on an open team and on a row under the pointer', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/overview');
  const pill = region(page, 'Doanh số').locator('span', { hasText: /^[▲▼=]/ });
  const table = page.getByRole('table', { name: 'So sánh team' });
  const team = table
    .getByRole('row')
    .filter({ has: page.getByRole('button', { name: 'Hừng Đông' }) });
  await team.getByRole('button').click();
  await expect(team.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  // An RM of the team with a 0 in a column of numbers, as the team itself has.
  const rm = table
    .getByRole('row')
    .filter({ hasNot: page.getByRole('button') })
    .filter({ has: page.getByRole('cell', { name: '0', exact: true }) })
    .first();
  await expect(team.getByRole('cell', { name: '0', exact: true }).first()).toBeVisible();

  const measure = async (on: string) => {
    await page.mouse.move(0, 0);
    expect(await lowestContrast(pill), `the pill, ${on}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(await lowestContrast(team), `the open team, ${on}`).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
    await rm.hover();
    expect(await lowestContrast(rm), `an RM under the pointer, ${on}`).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
  };
  await measure('the solid window');
  await onBrightestGlass(page);
  await measure('glass');
});

// Review of PR 1628, 1664 (Neon): on the bảng Team → RM of Forecast the orange count by a name
// stands in the fill of a label, and a team row under the pointer writes --text-3 one step lighter
// (`row-hover`), as So sánh team: each reads 4.5:1, over the brightest glass too. So does the KPI
// of a team under the pointer, its figures or "Đặt KPI" (review of PR 1842).
test('the bảng Team → RM of Forecast reads 4.5:1: the orange count, a team row of zeros under the pointer, its KPI under the pointer', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  // A team with no RM yet: its row is all "—", in --text-3.
  await page.getByRole('button', { name: '+ Team' }).click();
  const create = page.getByRole('dialog', { name: 'Team mới' });
  await create.getByRole('textbox', { name: 'Tên team' }).fill('An Khang');
  await create.getByRole('button', { name: 'Tạo team' }).click();
  await expect(create).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Forecast' })
    .click();
  const table = page.getByRole('table', { name: 'Team → RM' });
  const team = (name: string) =>
    table
      .getByRole('row')
      .filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
  const zeros = team('An Khang');
  const counted = team('Bình Minh');
  await expect(zeros.getByRole('cell', { name: '—', exact: true })).toHaveCount(6);
  await expect(counted.getByTitle(/lịch thiếu case size tới cuối tháng$/)).toBeVisible();

  for (const on of ['the solid window', 'glass']) {
    if (on === 'glass') await onBrightestGlass(page);
    for (const [row, at] of [
      [zeros, 'a team of zeros'],
      [counted, 'the orange count'],
    ] as const) {
      await page.mouse.move(0, 0);
      expect(await lowestContrast(row), `${at}, ${on}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      await row.getByRole('rowheader').hover();
      expect(await lowestContrast(row), `${at} under the pointer, ${on}`).toBeGreaterThanOrEqual(
        TEXT_CONTRAST,
      );
      const kpi = row.getByTitle(/^Sửa KPI tháng của team/);
      await kpi.hover();
      const words = await kpi.innerText();
      expect(
        await lowestContrast(row),
        `${at}, "${words}" under the pointer, ${on}`,
      ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  }
});

// Review of PR 1826 (mockup search-rm-team.html `.finding [data-find]`): a card of the board that
// does not match a search dims and lights in --t-2, not at once, as a closed row does.
test('a card of the board dims and lights in --t-2', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/customers');
  const column = page.getByRole('region', { name: 'N3', exact: true });
  const name = await column.getByRole('link').first().locator('b').innerText();
  await page.getByRole('combobox', { name: 'Tìm khách hàng' }).fill(name);
  const dimmed = column.getByRole('link').filter({ hasNotText: name }).first();
  await expect(dimmed).toHaveCSS('opacity', '0.7');
  const moves = await dimmed.evaluate((node) => {
    const style = getComputedStyle(node);
    // --t-2 as a duration reads, whatever unit the token is written in.
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.transitionDuration = 'var(--t-2)';
    const t2 = getComputedStyle(probe).transitionDuration;
    probe.remove();
    const names = style.transitionProperty.split(', ');
    return { t2, opacity: style.transitionDuration.split(', ')[names.indexOf('opacity')] };
  });
  expect(parseFloat(moves.t2)).toBeGreaterThan(0);
  expect(moves.opacity).toBe(moves.t2);

  // A button switched off goes dim at once, as ui2.css `.btn[disabled]` (review notes, T-591).
  const fade = await page.getByRole('button', { name: '+ Khách hàng' }).evaluate((node) => {
    const style = getComputedStyle(node);
    const names = style.transitionProperty.split(', ');
    return style.transitionDuration.split(', ')[names.indexOf('opacity')];
  });
  expect(fade).toBe('0s');
});

/**
 * A customer `name` of the first RM of Bình Minh with a policy of 9 tỷ issued in August and
 * cancelled today: the Doanh số of the day and of the month of that RM is below 0, and of the
 * day of its team too, by more than a day of the simulated data issues.
 */
async function cancelledToday(page: Page, name: string) {
  await createKycCustomer(page, name);
  const policies = region(page, 'Hợp đồng');
  await policies.getByRole('button', { name: '+ Hợp đồng' }).first().click();
  const added = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  await added.getByRole('textbox', { name: /^Ngày nộp/ }).fill('20/08');
  await added.getByRole('textbox', { name: /^FYP nộp/ }).fill('9 tỷ');
  await added.getByRole('button', { name: 'Lưu HĐ' }).click();
  await policies.getByRole('button', { name: /^Phát hành HĐ nộp 20\/08/ }).click();
  const issue = page.getByRole('dialog', { name: 'Phát hành HĐ' });
  await issue.getByRole('textbox', { name: /^Ngày phát hành/ }).fill('25/08');
  await issue.getByRole('button', { name: 'Phát hành', exact: true }).click();
  await policies.getByRole('button', { name: /^Hủy HĐ nộp/ }).click();
  await page
    .getByRole('dialog', { name: 'Hủy HĐ' })
    .getByRole('button', { name: 'Hủy HĐ', exact: true })
    .click();
  await expect(policies).toContainText('Đã hủy 15/09/2026');
}

/**
 * The text of `area`, itself included, written in --danger, each one alone: the colour of its own
 * words, not of a fill or a block around them. At least one is there, so nothing passes for want
 * of red.
 */
async function redWords(area: Locator, at: string) {
  await expect(area, at).toBeVisible();
  const count = await area.evaluate((root) => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--danger)';
    root.append(probe);
    const danger = getComputedStyle(probe).color;
    probe.remove();
    let found = 0;
    for (const node of [root, ...root.querySelectorAll('*')]) {
      const own = [...node.childNodes].some(
        (child) => child.nodeType === Node.TEXT_NODE && child.textContent!.trim() !== '',
      );
      node.toggleAttribute('data-e2e-red', own && getComputedStyle(node).color === danger);
      if (own && getComputedStyle(node).color === danger) found++;
    }
    return found;
  });
  expect(count, `red words of ${at}`).toBeGreaterThan(0);
  const itself = (await area.getAttribute('data-e2e-red')) !== null;
  return [...(itself ? [area] : []), ...(await area.locator('[data-e2e-red]').all())];
}

/** Each red word of `area` reads `ratio` over the brightest glass, the pointer away. */
async function expectRedReads(page: Page, area: Locator, at: string, ratio = TEXT_CONTRAST) {
  await onBrightestGlass(page);
  await page.mouse.move(0, 0);
  for (const [index, red] of (await redWords(area, at)).entries()) {
    expect(await lowestContrast(red), `${at}, red ${index}`).toBeGreaterThanOrEqual(ratio);
  }
}

// D8b (review of PR 1664; Owner 04/12/2026, "A: viên nền đặc"): --danger as small text is under
// 4.5:1 on a card over the brightest glass, so a Doanh số below 0 stands in a pill of its own fill.
test('a Doanh số below 0 of So sánh team reads 4.5:1 on a team, the team open and an RM under the pointer', async ({
  page,
}) => {
  await asExe(page);
  await cancelledToday(page, 'Hà Số Âm');

  // Through the sidebar: a page load would open the simulated data again.
  await page.getByRole('link', { name: 'Tổng quan' }).click();
  await page.getByRole('group', { name: 'Kỳ thống kê' }).getByRole('button').nth(1).click();
  await page.getByRole('dialog', { name: 'Chọn kỳ' }).getByRole('radio', { name: 'Ngày' }).click();
  await page.keyboard.press('Escape');
  const table = page.getByRole('table', { name: 'So sánh team' });
  const below = page.getByRole('cell', { name: /^-[\d.,]+ (tr|tỷ)$/ });
  const team = table
    .getByRole('row')
    .filter({ has: page.getByRole('button') })
    .filter({ has: below });
  const rm = table
    .getByRole('row')
    .filter({ hasNot: page.getByRole('button') })
    .filter({ has: below })
    .first();
  await expect(team).toHaveCount(1);

  for (const on of ['the solid window', 'glass']) {
    if (on === 'glass') await onBrightestGlass(page);
    await page.mouse.move(0, 0);
    expect(await lowestContrast(team), `a team, ${on}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    await team.getByRole('button').click();
    await page.mouse.move(0, 0);
    expect(await lowestContrast(team), `the team open, ${on}`).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
    await rm.hover();
    expect(await lowestContrast(rm), `an RM under the pointer, ${on}`).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
    await team.getByRole('button').click();
  }
});

// The small red text of Tổng quan, Forecast and Sổ số, one answer (DS-4, as So sánh team above):
// --danger stands in a pill of its own fill, which reads 4.5:1 over the brightest glass where the
// colour bare does not. A figure
// of 26 px is large text (WCAG 1.4.3), 3:1, and stays bare, as the lead number of Tổng quan.
test('small red text reads 4.5:1 over the brightest glass: a change of the six tiles, of the nhịp of Forecast, a figure below 0 of Forecast and of Sổ số', async ({
  page,
}) => {
  await asExe(page);
  await cancelledToday(page, 'Hà Chữ Đỏ');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });

  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await expectRedReads(page, region(page, 'Chỉ số của kỳ'), 'the six tiles');

  await nav.getByRole('link', { name: 'Forecast' }).click();
  await pickScope(page, { team: 'Bình Minh' });
  await expectRedReads(
    page,
    page.getByRole('table', { name: 'RM của team Bình Minh' }),
    'Forecast',
  );
  const runway = page.getByRole('region', { name: /^Đường băng/ });
  await expectRedReads(
    page,
    runway.getByRole('paragraph').filter({ hasText: 'dưới nhịp' }),
    'the nhịp',
  );

  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await openLedger(page);
  await pickPeriodKind(page, 'Ngày');
  await expectRedReads(page, page.getByRole('table', { name: 'Kết quả' }), 'Sổ số');
  const headline = region(page, 'Chỉ số của kỳ').getByRole('region', { name: 'Doanh số' });
  await expectRedReads(page, headline, 'the Doanh số of Sổ số, 26 px', 3);
});

// The words of an error of Cài đặt, red on a card, read 4.5:1 over the brightest glass too: a
// folder not opened, a backup not read, Kiểm tra kết nối that failed, then Nạp lại and a purge
// refused while a save has failed.
test('the red words of an error of Cài đặt read 4.5:1 over the brightest glass: a folder, a backup, Kiểm tra kết nối, Nạp lại, a purge', async ({
  page,
}) => {
  await asExe(page);
  await holdSlowReads(page);
  // A customer deleted, so Thùng rác has something to purge.
  await page.goto('/#/customers');
  const card = region(page, 'N3').getByRole('link').first();
  const name = await card.locator('b').innerText();
  await card.click();
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click();
  await page
    .getByRole('dialog', { name: `Sửa hồ sơ · ${name}` })
    .getByRole('button', { name: 'Xóa KH…' })
    .click();
  await page
    .getByRole('dialog', { name: `Xóa ${name}?` })
    .getByRole('button', { name: 'Xóa KH' })
    .click();
  await expect(page).toHaveURL(/#\/customers$/);
  await page.getByRole('link', { name: 'Cài đặt' }).click();
  const parts = page.getByRole('navigation', { name: 'Mục cài đặt' });

  await page.evaluate(() => (window.exe.failFolders = true));
  await page.getByRole('button', { name: 'Mở thư mục' }).click();
  const folder = page.getByRole('alert').filter({ hasText: 'Không mở được thư mục.' });
  await expectRedReads(page, folder, 'a folder not opened');

  const backup = region(page, 'Xuất / nhập backup');
  await backup.getByLabel('Nhập backup').setInputFiles({
    name: 'slow.p2cbackup',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(backup.getByRole('button', { name: 'Đang đọc file…' })).toBeVisible();
  await releaseRead(page, true);
  await expectRedReads(page, backup.getByRole('alert'), 'a backup not read');

  await parts.getByRole('button', { name: 'AI' }).click();
  await page.evaluate(() => {
    window.exe.failSaves = 'DISK_FULL';
    window.exe.aiError = { code: 'AI_UNAUTHORIZED', httpStatus: 401 };
  });
  await page
    .getByRole('radiogroup', { name: 'Provider' })
    .getByRole('radio', { name: 'OpenCode' })
    .check();
  await page
    .getByRole('radiogroup', { name: 'Gói OpenCode' })
    .getByRole('radio', { name: 'Credit' })
    .check();
  const check = region(page, 'Kiểm tra kết nối');
  await check.getByRole('button', { name: 'Kiểm tra kết nối' }).click();
  await expectRedReads(page, check.getByRole('alert'), 'Kiểm tra kết nối');

  await parts.getByRole('button', { name: 'Dữ liệu' }).click();
  const replace = region(page, 'Thay toàn bộ dữ liệu');
  await replace.getByRole('button', { name: 'Nạp lại…' }).click();
  const reload = page.getByRole('dialog', { name: 'Nạp lại dữ liệu giả lập?' });
  await reload.getByRole('textbox').fill('NẠP LẠI');
  await reload.getByRole('button', { name: 'Backup rồi nạp lại' }).click();
  await expectRedReads(page, replace.getByRole('alert'), 'Nạp lại refused');

  await parts.getByRole('button', { name: 'Thùng rác' }).click();
  const trash = region(page, 'Thùng rác');
  await trash.getByRole('button', { name: 'Dọn sạch Thùng rác…' }).click();
  const purge = page.getByRole('dialog', { name: 'Dọn sạch Thùng rác?' });
  await purge.getByRole('textbox', { name: 'Gõ DỌN SẠCH để xác nhận' }).fill('DỌN SẠCH');
  await purge.getByRole('button', { name: 'Backup rồi dọn sạch' }).click();
  await expectRedReads(page, trash.getByRole('alert'), 'a purge refused');
});

// A core conflict on the KYC card: its mark, its state and the line of its trường, red, read 4.5:1
// over the brightest glass too.
test('the red words of a core conflict of the KYC card read 4.5:1 over the brightest glass', async ({
  page,
}) => {
  const name = 'Hà Mâu Thuẫn';
  await createKycCustomer(page, name);
  await addKycNote(page, name, [['Số con', '2']]);
  await addKycNote(page, name, [['Số con', '3']], true);
  const kyc = region(page, 'Dữ kiện KYC');
  await expect(kyc).toContainText('Trường mâu thuẫn: Số con');
  await expectRedReads(page, kyc, 'a core conflict');
});

// The line over the tables of Báo cáo after an export that failed: its red words, bare, read 4.5:1
// over the brightest glass too, as they stand on the window and not on a card.
test('the red words of a failed export of Báo cáo read 4.5:1 over the brightest glass', async ({
  page,
}) => {
  await asExe(page);
  // The exe's export_write fails as on a full disk (`asExeWithFiles` of heads-up.spec.ts).
  await page.addInitScript(() => {
    type Invoke = (command: string, ...rest: unknown[]) => Promise<unknown>;
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
      .__TAURI_INTERNALS__;
    const invoke = internals.invoke;
    internals.invoke = async (command, ...rest) => {
      if (command === 'export_write') throw 'There is not enough space on the disk. (os error 112)';
      return invoke(command, ...rest);
    };
  });
  await page.goto('/#/reports');
  await page.getByRole('button', { name: 'Xuất Excel', exact: true }).click();
  const failed = page.getByRole('alert').filter({ hasText: 'Không xuất được báo cáo' });
  await expectRedReads(page, failed, 'a failed export');
});

// DS-95 (review of PR 1921): the error under a field that stands straight on a card, not in a
// dialog: the key of Cài đặt → AI in the exe, the paste of a ChatGPT web session on the AI card of
// a profile. Small red words, they read 4.5:1 over the brightest glass too.
test('the red words under the key of Cài đặt → AI read 4.5:1 over the brightest glass', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/settings');
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'AI' })
    .click();
  await page
    .getByRole('radiogroup', { name: 'Provider' })
    .getByRole('radio', { name: 'OpenCode' })
    .check();
  const key = region(page, 'API key OpenCode');
  await key.getByRole('button', { name: 'Lưu key' }).click();
  await expectRedReads(page, key.getByText('Chưa nhập key.'), 'the key not typed');
});

test('the red words under the paste of a ChatGPT web session read 4.5:1 over the brightest glass', async ({
  page,
}) => {
  await stubChatGptWeb(page);
  const name = 'Hà Dán Lại';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  const panel = panelOf(page);
  await panel.getByRole('button', { name: 'Phân tích bằng ChatGPT web' }).click();
  await expect(panel).toContainText('Lần thử 1 / 2');
  // The app's own message pasted back is refused under the box (DR5-49).
  const [message] = await page.evaluate(() => window.web.copied);
  await panel.getByRole('textbox', { name: 'Dán kết quả' }).fill(message!);
  await panel.getByRole('button', { name: 'Kiểm tra và lưu' }).click();
  const refused = panel.getByText('Đây là tin nhắn của app — hãy copy câu trả lời của ChatGPT.');
  await expectRedReads(page, refused, 'a paste refused');
});

// The gold tint on the material of a card: --text-2 and --text-3 are under 4.5:1 there, as on the
// chosen row; --text-3 reads at 4.5:1 on the card itself (ADR-0013 appendix 11/11/2026 §7; review
// of PR 1402), each over the brightest glass of macOS too (review #1418).
test('what is chosen on a card reads 4.5:1 on its gold tint: the team of the list, the month of today', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  const team = region(page, 'Team').getByRole('button', { pressed: true });
  const other = region(page, 'Team').getByRole('button', { pressed: false }).first();
  await expect(team).toHaveCSS('background-color', 'rgba(217, 178, 106, 0.14)');
  expect(await lowestContrast(team), 'the team chosen').toBeGreaterThanOrEqual(TEXT_CONTRAST);
  await onBrightestGlass(page);
  expect(await lowestContrast(team), 'the team chosen, glass').toBeGreaterThanOrEqual(
    TEXT_CONTRAST,
  );
  expect(await lowestContrast(other), 'another team, glass').toBeGreaterThanOrEqual(TEXT_CONTRAST);

  await page.goto('/#/appointments');
  await page
    .getByRole('radiogroup', { name: 'Loại kỳ' })
    .getByRole('radio', { name: 'Năm' })
    .click();
  const month = page.getByRole('button', { name: /^Tháng 9\/2026:/ });
  await expect(month).toHaveAttribute('aria-current', 'date');
  await expect(month).toHaveCSS('background-color', 'rgba(217, 178, 106, 0.14)');
  expect(await lowestContrast(month), 'the month of today').toBeGreaterThanOrEqual(TEXT_CONTRAST);
  await onBrightestGlass(page);
  expect(await lowestContrast(month), 'the month of today, glass').toBeGreaterThanOrEqual(
    TEXT_CONTRAST,
  );
});

/** Lịch hẹn → "+ Lịch hẹn": the form 6a, a dialog longer than a low window. */
async function openBooking(page: Page) {
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test('a dialog is the focus layer: × and Escape close it, a click on the dimmed window does not', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  const open = page.getByRole('button', { name: '+ Lịch hẹn' });

  // The see-through material, whatever the machine of the run is set to (review #1398).
  await setTransparency(page, 'no-preference');
  await pressButton(open);
  let dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  for (const os of SYSTEMS) {
    await markOs(page, os);
    await expect(dialog).toHaveCSS('border-radius', await drawnCorner(page, { win: 8, mac: 20 }));
  }
  await expect(dialog).toHaveCSS('background-color', 'rgba(28, 37, 50, 0.84)');
  expect(
    await dialog.evaluate((node) => {
      const style = getComputedStyle(node);
      return style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter');
    }),
  ).toMatch(/^blur\(34px\)/);
  await expect(dialog).toHaveCSS('width', '480px');
  expect(
    await dialog.evaluate((node) => getComputedStyle(node, '::backdrop').backgroundColor),
  ).toBe('rgba(4, 7, 12, 0.55)');
  // components.html 06 (review #1402): text 14 px, the title 18 px, the × in the head, 20 px from the top
  // and 22 px from the right.
  await expect(dialog.getByText('Gõ tên hoặc mã KH.').locator('..')).toHaveCSS('font-size', '14px');
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveCSS('font-size', '18px');
  const close = dialog.getByRole('button', { name: 'Đóng hộp thoại' });
  const [outer, x] = [(await dialog.boundingBox())!, (await close.boundingBox())!];
  expect(Math.round(x.y - outer.y)).toBe(20);
  expect(Math.round(outer.x + outer.width - (x.x + x.width))).toBe(22);
  // ui2.css `.win > .dlg`: on macOS a sheet under the toolbar, 56 px from the top of the window;
  // on Windows 11 in the middle.
  const top = async () => Math.round((await dialog.boundingBox())!.y);
  await markOs(page, 'mac');
  expect(await top()).toBe(56);
  await markOs(page, 'win');
  const { height } = page.viewportSize()!;
  expect(
    Math.abs((await top()) - (height - (await dialog.boundingBox())!.height) / 2),
  ).toBeLessThan(2);
  // The head, its line of context in --text-3, and a line of help under a field.
  for (const text of [
    dialog.getByRole('heading').locator('..'),
    dialog.getByText('Gõ tên hoặc mã KH.'),
  ]) {
    expect(await lowestContrast(text), 'text of the dialog').toBeGreaterThanOrEqual(TEXT_CONTRAST);
  }

  // The dimmed window, well outside the dialog: nothing closes, what was typed stays.
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('16/9');
  await page.mouse.click(8, 8);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: /^Ngày/ })).toHaveValue('16/9');

  await dialog.getByRole('button', { name: 'Đóng hộp thoại' }).click();
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  dialog = await openBooking(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // A question to confirm is the narrow one; Tạo / Sửa team is a form since C3 (mockup #team).
  await page.goto('/#/team');
  await page.getByRole('button', { name: 'Xóa team' }).click();
  await expect(page.getByRole('dialog', { name: /^Xóa team / })).toHaveCSS('width', '400px');
});

test('a dialog longer than the window scrolls its body; its head and its foot stay', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 420 });
  await page.goto('/#/appointments');
  const dialog = await openBooking(page);
  const title = dialog.getByRole('heading', { level: 2 });
  const save = dialog.getByRole('button', { name: 'Tạo lịch hẹn' });
  const top = (box: Locator) => box.evaluate((node) => node.getBoundingClientRect().top);
  const before = { title: await top(title), save: await top(save) };

  // The dialog itself does not scroll: its body does, down to its last field.
  expect(await dialog.evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0);
  const body = await dialog.evaluate((node) => {
    const part = [...node.querySelectorAll('*')].find(
      (element) => getComputedStyle(element).overflowY === 'auto',
    )!;
    const longer = part.scrollHeight > part.clientHeight;
    part.scrollTo(0, part.scrollHeight);
    return {
      longer,
      scrolled: part.scrollTop > 0,
      holdsTheFields: part.contains(node.querySelector('input')),
    };
  });
  expect(body).toEqual({ longer: true, scrolled: true, holdsTheFields: true });
  expect({ title: await top(title), save: await top(save) }).toEqual(before);
  await expect(title).toBeInViewport();
  await expect(save).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Đóng hộp thoại' })).toBeInViewport();
});
