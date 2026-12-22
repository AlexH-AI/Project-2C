import { expect, test, type Locator, type Page } from './fixtures';
import {
  addKycNote,
  createKycCustomer,
  discoveryFacts,
  drawnCorner,
  gotoSetup,
  lowestContrast,
  markOs,
  periodLayer,
  pickScope,
  recordMoves,
  scopePill,
  seededCustomer,
  token,
} from './support';

// VA2 (ADR-0013 appendix 11/11/2026; mockup components.html 01, 02, 03, 07): the shared controls
// as each system draws them. A page is marked with its system once, by `main.tsx`; a test marks it
// with the other one too, so Edge checks the tokens of macOS and WebKit those of Windows 11.
const SYSTEMS = ['win', 'mac'] as const;

// tokens.css
const ACCENT = 'rgb(217, 178, 106)';
const BORDER_CONTROL = 'rgb(104, 120, 144)';
const BORDER_STRONG = 'rgb(52, 66, 90)';
const HAIRLINE = 'rgba(255, 255, 255, 0.09)';
const SHRUNK = 'matrix(0.96, 0, 0, 0.96, 0, 0)';

/** The colour a token (`--text`) or the system (`Highlight`) paints, as a browser computes it. */
const painted = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = name.startsWith('--') ? `var(${name})` : name;
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);

const openBooking = async (page: Page) => {
  await page.goto('/#/appointments');
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  return page.getByRole('dialog', { name: 'Lịch hẹn mới' });
};

test('a button has the fill of its level, 34 px and the corner of its system; a compact one 28 px (VA2)', async ({
  page,
}) => {
  const name = 'Hà Nút Gọn';
  await createKycCustomer(page, name);
  await addKycNote(page, name, discoveryFacts);
  const compact = page.getByRole('button', { name: 'AI trích xuất' }).first();
  const secondary = page.getByRole('button', { name: 'Sửa hồ sơ' });
  await page.getByRole('button', { name: '+ Lịch hẹn' }).click();
  const primary = page
    .getByRole('dialog', { name: /^Lịch hẹn mới/ })
    .getByRole('button', { name: 'Tạo lịch hẹn' });

  for (const os of SYSTEMS) {
    await markOs(page, os);
    // The one fill of --accent-fill; --accent stays the colour of text, focus and selection.
    await expect(primary).toHaveCSS('background-color', await painted(page, '--accent-fill'));
    await expect(primary).toHaveCSS('color', await painted(page, '--on-accent'));
    await expect(primary).toHaveCSS('height', '34px');
    // 10 px on macOS, a rounded rectangle with a straight side (Owner 11/11: "A · Bo 10 px");
    // 4 px on Windows 11. Drawn: the nominal radius × --r-k.
    expect(await token(page, '--r-control')).toBe(os === 'mac' ? '10px' : '4px');
    await expect(primary).toHaveCSS('border-radius', await drawnCorner(page, { win: 4, mac: 10 }));
    await expect(secondary).toHaveCSS('height', '34px');
    await expect(secondary).toHaveCSS('background-color', await painted(page, '--fill-2'));
    await expect(secondary).toHaveCSS(
      'border-radius',
      await drawnCorner(page, { win: 4, mac: 10 }),
    );
    expect(await token(page, '--r-control-sm')).toBe(os === 'mac' ? '8px' : '4px');
    await expect(compact).toHaveCSS('height', '28px');
    await expect(compact).toHaveCSS('border-radius', await drawnCorner(page, { win: 4, mac: 8 }));
  }
});

test('under the pointer a button changes its light only; pressed it shrinks 4%, not with "Giảm chuyển động" (VA2)', async ({
  page,
}) => {
  // The motion is on here; every other test runs under "Giảm chuyển động" (playwright.config.ts).
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = await openBooking(page);
  const primary = dialog.getByRole('button', { name: 'Tạo lịch hẹn' });
  const secondary = dialog.getByRole('button', { name: 'Hủy' });
  /** The pointer down on `button`, then up away from it: pressed, not clicked. */
  const whilePressed = async (button: Locator, check: () => Promise<void>) => {
    await button.hover();
    await page.mouse.down();
    await check();
    await page.mouse.move(0, 0);
    await page.mouse.up();
  };

  /**
   * The moves of the buttons of the dialog, heard from before a step: a move that ends where it
   * started is over by the time the button is read once the step is done.
   */
  const buttonMoves = () => recordMoves(page, 'dialog[open] button', { quiet: true });

  // The pointer over a button moves nothing, heard from before it comes (review #1511); what is
  // read after is where the button stays.
  let moves = await buttonMoves();
  await primary.hover();
  expect(await moves()).toEqual([]);
  await expect(primary).toHaveCSS('filter', 'brightness(1.07)');
  await expect(primary).toHaveCSS('transform', 'none');
  moves = await buttonMoves();
  await secondary.hover();
  expect(await moves()).toEqual([]);
  await expect(secondary).toHaveCSS('background-color', await painted(page, '--fill-3'));
  await expect(secondary).toHaveCSS('transform', 'none');
  // It springs back in --t-3 by --spring-snappy; the light changes in --t-1.
  await expect(secondary).toHaveCSS('transition-duration', /^0\.12s, .*, 0\.4s$/);

  await whilePressed(primary, () => expect(primary).toHaveCSS('transform', SHRUNK));
  await expect(primary).toHaveCSS('transform', 'none');
  await whilePressed(secondary, () => expect(secondary).toHaveCSS('transform', SHRUNK));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const button of [primary, secondary]) {
    moves = await buttonMoves();
    await whilePressed(button, async () => {
      expect(await moves()).toEqual([]);
      await expect(button).toHaveCSS('transform', 'none');
    });
  }
  // Neither was clicked: the dialog is still there.
  await expect(dialog).toBeVisible();
});

/** The time a box changes `property` in, from its computed transitions. */
const transitionOf = (box: Locator, property: string) =>
  box.evaluate((node, property) => {
    const style = getComputedStyle(node);
    const names = style.transitionProperty.split(', ');
    return style.transitionDuration.split(', ')[names.indexOf(property)];
  }, property);

// Review notes, T-625: a card that dims as a search passes it does so in --t-2 (`press-card`); a
// button turned off in it dims at once, as everywhere (ui2.css `.btn[disabled]`). No card holds a
// button today: the test puts one in a card.
test('a button turned off inside a card that dims in --t-2 dims at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/overview');
  await page.evaluate(() => {
    const card = document.body.appendChild(document.createElement('div'));
    card.className = 'press-card';
    card.dataset.test = 'card';
    const button = card.appendChild(document.createElement('button'));
    button.className = 'press';
    button.disabled = true;
    button.textContent = 'off';
  });
  const card = page.locator('[data-test="card"]');
  expect(await transitionOf(card, 'opacity')).not.toBe('0s');
  expect(await transitionOf(card.getByRole('button', { name: 'off' }), 'opacity')).toBe('0s');
});

// Review notes, T-625: a card that cannot be picked stands still as it is pressed (ui2.css `.pick.off`,
// `transform: none`); one that can shrinks as every card does (`press-card`).
test('pressed, a card that cannot be picked stands still; one that can shrinks', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoSetup(page);
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  /** The transform of `card` while the pointer is down on it, once its move is over. */
  const pressed = async (card: Locator) => {
    await card.hover();
    await page.mouse.down();
    const transform = await card.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((move) => move.finished));
      return getComputedStyle(node).transform;
    });
    await page.mouse.move(0, 0);
    await page.mouse.up();
    return transform;
  };

  expect(await pressed(page.locator('label', { hasText: 'US Dollar' }))).toBe('none');
  expect(await pressed(page.locator('label', { hasText: 'Việt Nam Đồng' }))).toBe(
    'matrix(0.985, 0, 0, 0.985, 0, 0)',
  );
});

test('a field carries its edge as its system does, keeps its fill under the pointer, and says an error by a mark too (VA2)', async ({
  page,
}) => {
  const dialog = await openBooking(page);
  const field = dialog.getByRole('textbox', { name: /^Giờ/ });
  const date = dialog.getByRole('textbox', { name: /^Ngày/ });
  const edges = (box: Locator) =>
    box.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.borderTopColor, style.borderRightColor, style.borderBottomColor];
    });

  // The edges ease to the system's colours (`field`: border-color in --t-1). Read until settled:
  // WebKit opens as macOS, and the bottom edge, alike on both systems, is there at once.
  // Windows 11: the weight is on the bottom edge, gold while typed in.
  await markOs(page, 'win');
  await date.focus();
  await expect(field).toHaveCSS('border-bottom-color', BORDER_CONTROL);
  await expect.poll(() => edges(field)).toEqual([HAIRLINE, HAIRLINE, BORDER_CONTROL]);
  await expect(field).toHaveCSS('border-radius', await drawnCorner(page, { win: 4, mac: 10 }));
  await field.focus();
  await expect(field).toHaveCSS('border-bottom-color', ACCENT);
  await expect.poll(() => edges(field)).toEqual([HAIRLINE, HAIRLINE, ACCENT]);
  await expect(field).toHaveCSS('outline-style', 'none');

  // macOS: an even edge; gold with a soft halo while typed in.
  await markOs(page, 'mac');
  await date.focus();
  await expect(field).toHaveCSS('border-bottom-color', BORDER_CONTROL);
  await expect.poll(() => edges(field)).toEqual([BORDER_CONTROL, BORDER_CONTROL, BORDER_CONTROL]);
  await expect(field).toHaveCSS('border-radius', await drawnCorner(page, { win: 4, mac: 10 }));
  await field.focus();
  await expect(field).toHaveCSS('border-bottom-color', ACCENT);
  await expect.poll(() => edges(field)).toEqual([ACCENT, ACCENT, ACCENT]);
  await expect(field).toHaveCSS('box-shadow', 'rgba(217, 178, 106, 0.14) 0px 0px 0px 3px');

  // The fill stays under the pointer on either system: --border-control needs 3:1 against it.
  const fill = await painted(page, '--fill-1');
  for (const os of SYSTEMS) {
    await markOs(page, os);
    await date.focus();
    await page.mouse.move(0, 0);
    await expect(field).toHaveCSS('background-color', fill);
    await field.hover();
    await expect(field).toHaveCSS('border-top-color', os === 'mac' ? /^rgb\(151, 164/ : HAIRLINE);
    await expect(field).toHaveCSS('background-color', fill);
    expect(await lowestContrast(field, 'border'), os).toBeGreaterThanOrEqual(3);
  }

  // An error: the edge is red, and its line starts with a mark that is drawn, not read.
  await date.fill('31/02');
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(date).toHaveAttribute('aria-invalid', 'true');
  await expect(date).toHaveCSS('border-bottom-color', await painted(page, '--danger'));
  const line = dialog.locator(`[id="${await date.getAttribute('aria-describedby')}"]`);
  await expect(line).toHaveText(/\S/);
  const mark = line.locator('svg');
  await expect(mark).toBeVisible();
  await expect(mark).toHaveAttribute('aria-hidden', 'true');
  await expect(mark).toHaveCSS('color', await painted(page, '--danger'));
  await expect(date).toHaveAccessibleDescription((await line.textContent())!);
});

test('the closed box of a list is a field with an arrow, dashed with no fill when locked; its list stays the system’s (VA2)', async ({
  page,
}) => {
  await page.goto('/#/settings');
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'AI' })
    .click();
  // The web build has the Mock only: its model cannot be changed.
  const locked = page.getByRole('combobox', { name: 'Model' });
  await expect(locked).toBeDisabled();
  for (const os of SYSTEMS) {
    await markOs(page, os);
    await expect(locked).toHaveCSS('border-top-style', 'dashed');
    await expect(locked).toHaveCSS('border-top-color', BORDER_STRONG);
    await expect(locked).toHaveCSS('border-bottom-color', BORDER_STRONG);
    await expect(locked).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await locked.hover();
    await expect(locked).toHaveCSS('border-bottom-color', BORDER_STRONG);
  }

  const dialog = await openBooking(page);
  const list = dialog.getByRole('combobox', { name: /^Trigger/ });
  await expect(list).toHaveCSS('appearance', 'none');
  await expect(list).toHaveCSS('background-color', await painted(page, '--fill-1'));
  await expect(list).toHaveCSS('border-top-style', 'solid');
  for (const os of SYSTEMS) {
    await markOs(page, os);
    await expect(list).toHaveCSS('border-radius', await drawnCorner(page, { win: 4, mac: 10 }));
    expect(await lowestContrast(list, 'border'), os).toBeGreaterThanOrEqual(3);
  }
  // Its arrow is drawn over its right end, inside it, and lets a click through to the list.
  const arrow = list.locator('xpath=following-sibling::*[name()="svg"]');
  await expect(arrow).toHaveAttribute('aria-hidden', 'true');
  await expect(arrow).toHaveCSS('pointer-events', 'none');
  const [box, mark] = [(await list.boundingBox())!, (await arrow.boundingBox())!];
  expect(mark.x).toBeGreaterThan(box.x + box.width - 32);
  expect(mark.x + mark.width).toBeLessThan(box.x + box.width);
  // What holds it is laid out apart: a choice cut in the field widens nothing around it on WebKit
  // (the sweep of long-names.spec.ts picks one of 160 letters there).
  expect(await list.evaluate((node) => getComputedStyle(node.parentElement!).contain)).toBe(
    'layout',
  );
  // Still the system's own list (Owner 17/11/2026): a `select`, picked as one.
  expect(await list.evaluate((node) => node.tagName)).toBe('SELECT');
  await list.selectOption({ label: 'Khác' });
  await expect(list.locator('option:checked')).toHaveText('Khác');
});

test('the scope pill names its choice once to a screen reader, and whole under the pointer (DR6-187)', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  await pickScope(page, { team: 'Bình Minh' });
  const pill = scopePill(page);
  await expect(pill).toHaveText('Team Bình Minh');
  // No title while the pointer is elsewhere: it would be the description of the pill, and the
  // choice would be said twice.
  await page.mouse.move(0, 0);
  await expect(pill).not.toHaveAttribute('title');
  await expect(pill).toHaveAccessibleName('Góc nhìn: Team Bình Minh');
  await expect(pill).toHaveAccessibleDescription('');
  await pill.hover();
  await expect(pill).toHaveAttribute('title', 'Team Bình Minh');
  await page.mouse.move(0, 0);
  await expect(pill).not.toHaveAttribute('title');
});

test('the chosen segment has a thumb of its own under its words, the others none (VA2)', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  const group = page.getByRole('radiogroup', { name: 'Loại kỳ' });
  await expect(group).toHaveCSS('background-color', await painted(page, '--fill-2'));
  const chosen = group.getByRole('radio', { checked: true });
  const thumb = chosen.locator('[aria-hidden="true"]');
  await expect(thumb).toHaveCount(1);
  await expect(thumb).toHaveCSS('background-color', await painted(page, '--fill-3'));
  await expect(chosen).toHaveCSS('color', await painted(page, '--text'));
  // The thumb fills its segment; the well is concentric with it, 2 px out.
  expect(await thumb.boundingBox()).toEqual(await chosen.boundingBox());
  for (const os of SYSTEMS) {
    await markOs(page, os);
    await expect(thumb).toHaveCSS('border-radius', await drawnCorner(page, { win: 4, mac: 8 }));
    await expect(group).toHaveCSS('border-radius', await drawnCorner(page, { win: 6, mac: 10 }));
  }
  const other = group.getByRole('radio', { checked: false }).first();
  await expect(other.locator('[aria-hidden="true"]')).toHaveCount(0);
  await expect(other).toHaveCSS('color', await painted(page, '--text-2'));
  // The same weight on or off: a segment keeps its width when chosen.
  await expect(chosen).toHaveCSS('font-weight', '550');
  await expect(other).toHaveCSS('font-weight', '550');
});

test('under a contrast theme of Windows the choice picked stands apart from the others (T-659)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'forced-colors is emulated on Chromium only');
  await page.goto('/#/appointments');
  await page
    .getByRole('region', { name: /^Trong ngày/ })
    .getByRole('listitem')
    .filter({ hasText: 'Dự kiến' })
    .first()
    .getByRole('button')
    .click();
  await page
    .getByRole('complementary', { name: 'Chi tiết lịch hẹn' })
    .getByRole('button', { name: 'Ghi kết quả' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  const groups = ['Trạng thái', 'Nhóm sau cuộc gặp'].map((name) =>
    dialog.getByRole('radiogroup', { name }),
  );
  await groups[0]!.getByRole('radio', { name: 'Đã gặp' }).check();
  await groups[1]!.getByRole('radio', { disabled: false }).first().check();
  /**
   * How a choice picked, and each of the others, is drawn: its fill, its words, its edge, once the
   * colours have settled (a pill changes them in --t-1).
   */
  const looks = (group: Locator) =>
    group.locator('label').evaluateAll(async (labels) => {
      await Promise.all(
        labels
          .flatMap((label) => label.getAnimations())
          .map((animation) => animation.finished.catch(() => {})),
      );
      const look = (label: Element) => {
        const { backgroundColor, color, borderTopColor } = getComputedStyle(label);
        return [backgroundColor, color, borderTopColor];
      };
      return {
        picked: labels.filter((label) => label.querySelector(':checked')).map(look),
        others: labels.filter((label) => !label.querySelector(':checked')).map(look),
      };
    });

  const usual = await looks(groups[0]!);
  expect(usual.picked.map(([, , edge]) => edge)).toEqual([ACCENT]);

  await page.emulateMedia({ forcedColors: 'active' });
  const system = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.cssText =
      'forced-color-adjust: none; background: Highlight; color: HighlightText; outline-color: CanvasText';
    const { backgroundColor, color, outlineColor } = getComputedStyle(probe);
    probe.remove();
    return { fill: backgroundColor, words: color, focus: outlineColor };
  });
  for (const group of groups) {
    const { picked, others } = await looks(group);
    expect(picked).toEqual([[system.fill, system.words, system.fill]]);
    expect(others.length).toBeGreaterThan(0);
    for (const [fill, , edge] of others) {
      expect(fill).not.toBe(system.fill);
      expect(edge).not.toBe(system.fill);
    }
  }
  // The label of a stage in its pill too: no colour of its own is left.
  await expect(groups[1]!.locator('label:has(:checked) *', { hasText: /./ }).last()).toHaveCSS(
    'color',
    system.words,
  );
  // The keyboard on it: a ring of the system's colour, not the gold it keeps out of forced colours.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(groups[1]!.locator('label', { has: page.locator(':checked') })).toHaveCSS(
    'outline-color',
    system.focus,
  );

  await page.emulateMedia({ forcedColors: 'none' });
  expect(await looks(groups[0]!)).toEqual(usual);
});

/** What says an item is the one chosen; `aria-current="date"` says today. */
const CHOSEN =
  '[aria-checked="true"], [aria-pressed="true"], [aria-selected="true"], [aria-current="page"], [aria-current="true"]';

/**
 * How the items chosen, and the others, are drawn once their colours have settled: each by itself,
 * then all it holds, the gold bar of Windows 11 (`::before`) too.
 */
const drawn = (items: Locator) =>
  items.evaluateAll(async (all, chosen) => {
    const moves = all.flatMap((item) => item.getAnimations({ subtree: true }));
    await Promise.all(moves.map((move) => move.finished.catch(() => {})));
    const look = (item: Element) => {
      const { backgroundColor, color, outline } = getComputedStyle(item);
      const inside = [...item.querySelectorAll('*')];
      const bars = [item, ...inside].map((node) => getComputedStyle(node, '::before'));
      const held = [
        ...inside.map((node) => getComputedStyle(node)),
        ...bars.filter(({ content }) => content !== 'none'),
      ].map((s) => `${s.color} ${s.borderTopColor} ${s.backgroundColor} ${s.backgroundImage}`);
      return { fill: backgroundColor, words: color, outline, held };
    };
    return {
      picked: all.filter((item) => item.matches(chosen)).map(look),
      others: all.filter((item) => !item.matches(chosen)).map(look),
    };
  }, CHOSEN);

/** On each screen, the lists and tables where one item is the one chosen. */
const CHOICES: Record<string, (page: Page) => Promise<Locator[]>> = {
  appointments: async (page) => {
    await pickScope(page, { team: 'Bình Minh' });
    const rows = page.getByRole('table', { name: 'Danh sách lịch hẹn' }).locator('tbody tr');
    await rows.nth(1).getByRole('button').first().click();
    return [
      page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link'),
      page.getByRole('radiogroup', { name: 'Loại kỳ' }).getByRole('radio'),
      page.getByRole('region', { name: /^RM của team/ }).getByRole('button'),
      // Today, with appointments still to come: their dots are rings.
      page.getByRole('region', { name: /^Lịch tháng/ }).getByRole('button'),
      rows,
    ];
  },
  customers: async (page) => {
    await (await seededCustomer(page, 'Phan Thanh Bình')).click();
    return [page.getByRole('table', { name: 'Lịch sử phân tích' }).locator('tbody tr')];
  },
  overview: async (page) => [(await periodLayer(page)).getByRole('group').getByRole('button')],
  reports: async (page) => {
    const buttons = page.getByRole('button', { name: /^(Xem bản in|In…)$/ });
    await buttons.first().click();
    return [buttons];
  },
  settings: async (page) => {
    await page.getByRole('button', { name: /^Tìm hay chạy lệnh/ }).click();
    const sections = page.getByRole('navigation', { name: 'Mục cài đặt' }).getByRole('button');
    return [sections, page.getByRole('option')];
  },
  team: async (page) => [
    page.getByRole('region', { name: 'Team', exact: true }).getByRole('button'),
  ],
};

for (const [screen, open] of Object.entries(CHOICES)) {
  test(`under a contrast theme of Windows the item chosen stands apart on ${screen} (T-664)`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'forced-colors is emulated on Chromium only');
    await page.goto(`/#/${screen}`);
    for (const items of await open(page)) {
      await expect(items.and(page.locator(CHOSEN))).toHaveCount(1);
      const usual = await drawn(items);
      await page.emulateMedia({ forcedColors: 'active' });
      const fill = await painted(page, 'Highlight');
      const words = await painted(page, 'HighlightText');
      const { picked, others } = await drawn(items);
      // A row of a table keeps the look of its labels and buttons: it has an edge, not a fill.
      const row = await items.first().evaluate((item) => item.matches('tr'));
      const marked = row ? { outline: `2px solid ${fill}` } : { fill, words };
      expect.soft(picked, String(items)).toMatchObject([marked]);
      const plain = `${words} ${words} rgba(0, 0, 0, 0) none`;
      if (!row) expect.soft(picked[0]!.held.filter((one) => one !== plain)).toEqual([]);
      expect(others.length).toBeGreaterThan(0);
      for (const one of others) expect.soft(row ? one.outline : one.fill).not.toContain(fill);
      await page.emulateMedia({ forcedColors: 'none' });
      expect(await drawn(items)).toEqual(usual);
    }
  });
}

test('under a contrast theme the ring of the keyboard is inside the fill of the item chosen (T-664)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'forced-colors is emulated on Chromium only');
  await page.goto('/#/overview');
  const layer = await periodLayer(page);
  await page.emulateMedia({ forcedColors: 'active' });
  const words = await painted(page, 'HighlightText');
  // 2 px of the fill on either side of it: at its edge it would only make the item look smaller.
  for (const item of [
    layer.getByRole('radio', { checked: true }),
    layer.getByRole('group').getByRole('button', { pressed: true }),
  ]) {
    await item.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expect(item).toBeFocused();
    await expect(item).toHaveCSS('outline-color', words);
    await expect(item).toHaveCSS('outline-offset', '-4px');
  }
});

/** The label of a field as mockup components.html 02 draws it, its * gold. */
async function expectFieldLabel(page: Page, label: Locator, at: string, required = false) {
  await expect(label, at).toHaveCSS('font-size', '12.5px');
  await expect(label, at).toHaveCSS('font-weight', '600');
  await expect(label, at).toHaveCSS('color', await painted(page, '--text-2'));
  if (required) await expect(label.getByText('*'), at).toHaveCSS('color', ACCENT);
}

// ui2.css `.field > label`, `.field .req` (review #1400): in the shared fields and in the labels the
// dialogs of Lịch hẹn write themselves. A ticked box is drawn by the theme, not `accent-color`.
test('the label of a field is 12.5 px, 600, --text-2, its * gold, wherever a dialog of Lịch hẹn has one', async ({
  page,
}) => {
  const booking = await openBooking(page);
  const label = (dialog: Locator, name: RegExp) =>
    dialog.locator('label').filter({ hasText: name });
  await expectFieldLabel(page, label(booking, /^Khách hàng/), 'a text field', true);
  await expectFieldLabel(page, label(booking, /^Trigger/), 'a list', true);
  await expectFieldLabel(
    page,
    booking.getByRole('group', { name: /^Người phối hợp/ }).locator('legend'),
    'Người phối hợp',
  );
  await page.keyboard.press('Escape');

  // A meeting of today (6c), then one of 01/09 whose customer moved on since: its status shows
  // locked (6f, D7).
  const rows = page.getByRole('table', { name: 'Danh sách lịch hẹn' }).locator('tbody tr');
  const detail = page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });
  await page
    .getByRole('radiogroup', { name: 'Loại kỳ' })
    .getByRole('radio', { name: 'Ngày' })
    .click();
  await rows.filter({ hasText: 'Dự kiến' }).first().getByRole('button').first().click();
  await detail.getByRole('button', { name: 'Ghi kết quả' }).click();
  const outcome = page.getByRole('dialog', { name: 'Kết quả cuộc gặp' });
  await expectFieldLabel(
    page,
    outcome.getByRole('radiogroup', { name: 'Trạng thái' }).locator('legend'),
    'a row of choices',
  );
  const booked = outcome.getByRole('checkbox', { name: 'Hẹn lần tiếp theo' });
  await expectFieldLabel(page, booked.locator('..'), 'Hẹn lần tiếp theo');
  await expect(booked).toHaveCSS('accent-color', 'auto');
  await page.keyboard.press('Escape');

  await page
    .getByRole('region', { name: /^Lịch tháng/ })
    .getByRole('button', { name: /^01\/09\/2026:/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Trong ngày 01/09/2026' })).toBeVisible();
  const met = rows.filter({ hasText: 'Đã gặp' });
  const edit = page.getByRole('dialog', { name: 'Sửa kết quả cuộc gặp' });
  for (let index = 0; ; index++) {
    expect(index, 'a meeting whose outcome is locked').toBeLessThan(6);
    await met.nth(index).getByRole('button').first().click();
    await detail.getByRole('button', { name: 'Sửa kết quả' }).click();
    await expect(edit).toBeVisible();
    if (await edit.getByText('Khóa 3 ô').isVisible()) break;
    await page.keyboard.press('Escape');
    await expect(edit).toHaveCount(0);
  }
  await expectFieldLabel(page, edit.getByText('Trạng thái', { exact: true }), 'a locked field');
  await expectFieldLabel(
    page,
    edit.getByText('Nhóm sau cuộc gặp', { exact: true }),
    'the locked stage after (T-584)',
  );
});

/** `label` reads 4.5:1 on a fill of its own that nothing shows through. */
async function expectLabel(label: Locator, at: string) {
  await expect(label, at).toBeVisible();
  const fill = await label.evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(fill, at).toMatch(/^(rgb\(|color\(srgb [\d. ]+\)$)/);
  expect(await lowestContrast(label), at).toBeGreaterThanOrEqual(4.5);
  await expect(label, at).toHaveCSS('border-top-width', '0px');
}

test('the labels of a stage, a policy and an appointment read 4.5:1 on a fill that is not see-through (VA2)', async ({
  page,
}) => {
  // The stages, in the table of every customer.
  await page.goto('/#/customers');
  await page
    .getByRole('radiogroup', { name: 'Cách xem' })
    .getByRole('radio', { name: 'Bảng' })
    .click();
  const table = page.getByRole('table').first();
  const more = page.getByRole('button', { name: /^Hiện thêm/ });
  const stages = ['N4', 'N3', 'N2', 'N1', 'Tạm hoãn', 'Mất cơ hội'];
  for (const stage of stages) {
    const label = table.getByText(stage, { exact: true }).first();
    while (!(await label.isVisible()) && (await more.isVisible())) await more.click();
    await expectLabel(label, stage);
  }
  for (const os of SYSTEMS) {
    await markOs(page, os);
    // A capsule on macOS, 4 px on Windows 11.
    await expect(table.getByText('N4', { exact: true }).first()).toHaveCSS(
      'border-radius',
      await drawnCorner(page, { win: 4, mac: 999 }),
    );
  }
  // "n HĐ" on the card of a customer with policies.
  await page
    .getByRole('radiogroup', { name: 'Cách xem' })
    .getByRole('radio', { name: 'Kanban' })
    .click();
  await expectLabel(page.getByText(/^\d+ HĐ$/).first(), 'n HĐ');

  // Lịch hẹn: "Chưa ghi kết quả" of a planned appointment whose day has passed; the screen shows
  // the day of the one just made.
  const booking = await openBooking(page);
  await booking.getByRole('textbox', { name: /^Khách hàng/ }).fill('Ng');
  await booking.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await booking.getByRole('textbox', { name: /^Ngày/ }).fill('10/9');
  await booking.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await booking.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(booking).toBeHidden();
  const day = page.getByRole('region', { name: 'Trong ngày 10/09/2026' });
  await expectLabel(day.getByText('Chưa ghi kết quả', { exact: true }).first(), 'unrecorded');
});

// Mockup components.html 07: every status in the list of appointments is a label; the group that
// did not take place in --text-2 (ADR-0013 appendix 11/11/2026 §7).
test('the status labels of the list of appointments read 4.5:1 on their fill (components.html 07)', async ({
  page,
}) => {
  await page.goto('/#/appointments');
  const table = page.getByRole('table', { name: 'Danh sách lịch hẹn' });
  const more = page.getByRole('button', { name: /^Hiện thêm/ });
  for (const status of ['Dự kiến', 'Đã gặp', 'Dời lịch', 'Hủy', 'Không đến']) {
    const label = table.getByRole('cell').getByText(status, { exact: true }).first();
    while (!(await label.isVisible()) && (await more.isVisible())) await more.click();
    await expectLabel(label, status);
  }
});

// An issued policy has the colour of N1 (--issued), measured on the label N1 above.
test('the label of a submitted policy reads 4.5:1 on its fill (VA2)', async ({ page }) => {
  const name = 'Hà Nhãn HĐ';
  await createKycCustomer(page, name);
  const policies = page.getByRole('region', { name: 'Hợp đồng', exact: true });
  await policies.getByRole('button', { name: '+ Hợp đồng' }).first().click();
  const submit = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  await submit.getByRole('textbox', { name: /^Ngày nộp/ }).fill('10/9');
  await submit.getByRole('textbox', { name: /^FYP nộp/ }).fill('500tr');
  await submit.getByRole('button', { name: 'Lưu HĐ' }).click();
  await expect(submit).toBeHidden();
  await expectLabel(policies.getByText('Đã nộp', { exact: true }).first(), 'submitted');
});
