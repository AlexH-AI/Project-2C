import { createRequire } from 'node:module';
import {
  expect,
  type ConsoleMessage,
  type Download,
  type Locator,
  type Page,
} from '@playwright/test';
import type ExcelJS from '../apps/desktop/node_modules/exceljs';
import type { CurrencyCode } from '../packages/domain/src/money';

// ExcelJS is a dependency of the app only; read it from there rather than add it to the root.
const excel = createRequire(new URL('../apps/desktop/package.json', import.meta.url))(
  'exceljs',
) as typeof ExcelJS;

/** Opens a downloaded `.xlsx` the way Excel would: a damaged file fails here. */
export async function readWorkbook(download: Download): Promise<ExcelJS.Workbook> {
  const workbook = new excel.Workbook();
  await workbook.xlsx.readFile(await download.path());
  return workbook;
}

/** Opens the bytes of an `.xlsx`, as the exe got them (`export_write`), the way Excel would. */
export async function workbookOf(bytes: readonly number[]): Promise<ExcelJS.Workbook> {
  const workbook = new excel.Workbook();
  await workbook.xlsx.load(Uint8Array.from(bytes).buffer);
  return workbook;
}

/**
 * The WCAG contrast of two colours, 1 to 21: the one formula of luminance of the e2e (review #1414). Each
 * is an `rgb(…)` / `rgba(…)` as a browser writes it, painted on a white page; another syntax fails
 * the test (read it through a canvas, as `lowestContrast` does, which also runs this in the page
 * from its text: it uses nothing from outside itself).
 */
export function contrast(color: string, ground: string): number {
  const luminance = (value: string) => {
    const parts = /^rgba?\(([^()]*)\)$/.exec(value.trim())?.[1] ?? '';
    const [r, g, b, a = 1] = (parts.match(/[^\s,/]+/g) ?? []).map(Number);
    if (b === undefined || [r, g, b, a].some(Number.isNaN)) {
      throw new Error(`not a colour of rgb(): ${value}`);
    }
    const [lr = 0, lg = 0, lb = 0] = [r!, g!, b!].map((channel) => {
      const c = (channel * a + 255 * (1 - a)) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const [light = 0, dark = 0] = [luminance(color), luminance(ground)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The lowest WCAG contrast of the text shown in `area`, each against what is painted behind it,
 * through the opacity of every block on the way (ADR-0013: at least 4,5:1; DR6-21). A material
 * painted as a gradient (a card) counts at its lightest stop. Disabled
 * controls are left out, as in WCAG. With `of: 'border'`, the lower contrast of the border of
 * `area` with the colours either side of it: its own background inside, what is behind it outside
 * (WCAG 1.4.11: at least 3:1; T-284). The border is the bottom edge: a field of Windows 11 carries
 * its weight there, its other edges a hairline (VA2); on macOS the four are one. A colour that is
 * changing (the 120 ms of a control under the pointer) is read once it has settled. Colors are read as the browser paints them, alpha included,
 * whatever their syntax (`oklab(…)`, `color(srgb …)` of Tailwind's `bg-x/10`).
 */
export function lowestContrast(area: Locator, of: 'text' | 'border' = 'text'): Promise<number> {
  const asked = { of, formula: contrast.toString() };
  return area.evaluate(async (root, { of, formula }) => {
    // A control changes its light in --t-1 (VA2), a button that becomes the primary one too: the
    // colours are read once they have settled, not halfway between two states.
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished.catch(() => {})),
    );
    type Paint = { rgb: number[]; a: number };
    const context = document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true })!;
    const read = (color: string): Paint => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
      return { rgb: [r, g, b], a: a / 255 };
    };
    // `top` painted over `under`; either may let what is below show through.
    const over = (top: Paint, under: Paint): Paint => {
      const a = top.a + under.a * (1 - top.a);
      const rgb = top.rgb.map(
        (value, index) => (value * top.a + under.rgb[index]! * under.a * (1 - top.a)) / (a || 1),
      );
      return { rgb, a };
    };
    // `contrast` of this file, made here from its text: the page has nothing of the module.
    const ratio = new Function(`return ${formula}`)() as (color: string, ground: string) => number;
    const css = ({ rgb, a }: Paint) => `rgba(${rgb.join(', ')}, ${a})`;
    const contrast = (one: Paint, other: Paint) => ratio(css(one), css(other));
    const black: Paint = { rgb: [0, 0, 0], a: 1 }; // the lightest stands out most from it
    // What the blocks of `chain` paint from `from` on, then the colour `top` reads off the last one
    // (its text, its border): a block with an opacity paints its group first, then fades it as a
    // whole over what is below.
    type Top = (style: CSSStyleDeclaration) => string;
    /** A colour stop of a gradient, as the browser writes a computed `background-image`. */
    const STOP = /(?:rgba?|color|oklab|oklch|lab|lch|hsla?)\([^()]*\)/g;
    const paint = (chain: Element[], from: number, top?: Top): Paint => {
      let color: Paint = { rgb: [0, 0, 0], a: 0 };
      for (let index = from; index < chain.length; index++) {
        const style = getComputedStyle(chain[index]!);
        const opacity = Number(style.opacity);
        if (index > from && opacity < 1) {
          const group = paint(chain, index, top);
          return over({ ...group, a: group.a * opacity }, color);
        }
        color = over(read(style.backgroundColor), color);
        // A material is a gradient of see-through light (--mat-card): read where it is lightest,
        // the place its text stands out least (ADR-0013 appendix 11/11/2026 §7). Each stop lies on
        // what is under the material, not on the stop before it. A gradient covers its box (the
        // app sizes none), so what shows is one of its stops, a see-through one the colour under
        // it: a dark layer over a light ground (--mat-window over the glass, VA5) is read as such.
        const under = color;
        const stops = (style.backgroundImage.match(STOP) ?? []).map((stop) =>
          over(read(stop), under),
        );
        if (stops.length > 0) {
          color = stops.reduce((lightest, lit) =>
            contrast(lit, black) > contrast(lightest, black) ? lit : lightest,
          );
        }
      }
      return top ? over(read(top(getComputedStyle(chain.at(-1)!))), color) : color;
    };
    const chainTo = (element: Element) => {
      const chain: Element[] = [];
      for (let node: Element | null = element; node; node = node.parentElement) chain.unshift(node);
      return chain;
    };
    if (of === 'border') {
      const chain = chainTo(root);
      const border = paint(chain, 0, (style) => style.borderBottomColor);
      return Math.min(
        contrast(border, paint(chain, 0)),
        contrast(border, paint(chain.slice(0, -1), 0)),
      );
    }
    let lowest = Infinity;
    for (const element of [root, ...root.querySelectorAll('*')]) {
      const text = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      );
      if (!text || !element.checkVisibility() || element.closest(':disabled')) continue;
      const chain = chainTo(element);
      lowest = Math.min(
        lowest,
        contrast(
          paint(chain, 0, (style) => style.color),
          paint(chain, 0),
        ),
      );
    }
    return lowest;
  }, asked);
}

/** The value of a token of `tokens.css` as the page has it now. */
export const token = (page: Page, name: string) =>
  page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name), name);

/**
 * Sets the system's "Giảm độ trong suốt" for the page (`prefers-reduced-transparency`). Playwright
 * has no option for it and gives it no default, so a page reads the setting of the machine of the
 * run: a test of a see-through material first says `no-preference` (review #1398). Through CDP, so on
 * Chromium only: false where it could not be set.
 */
export async function setTransparency(page: Page, value: 'no-preference' | 'reduce') {
  if (onWebKit(page)) return false;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value }],
  });
  return true;
}

/**
 * Reads `box` with the tokens of Windows, then of macOS, into `found` by system and `place`: what
 * goes past the window, what sticks out of `box`, and what `more` says of it. The page keeps its own
 * system. A test checks `found` once, so a run names every place that fails.
 */
export async function readFit(
  page: Page,
  found: Record<string, string[]>,
  place: string,
  box: Locator,
  more: (box: Locator) => Promise<string[]>,
) {
  const own = (await page.locator('html').getAttribute('data-os')) as 'mac' | 'win';
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    found[`${os} ${place}`] = [
      ...(await pastTheWindow(page)),
      ...(await sticksOut(box)),
      ...(await more(box)),
    ];
  }
  await markOs(page, own);
}

/** Marks the page as one of `os`, as `main.tsx` does once: its tokens are those of that system. */
export const markOs = (page: Page, os: 'mac' | 'win') =>
  page.evaluate((os) => void (document.documentElement.dataset.os = os), os);

/**
 * The macOS glass under the window at its brightest. The glass is the system's material, as light
 * as the wallpaper makes it (ADR-0013 appendix 11/11/2026 §7). On the Owner's Mac, under a dark
 * wallpaper, it measured rgb(50, 52, 57) beneath the pane (3.77:1 for "Đã lưu" in --text-3; PR 1414,
 * 19/11/2026); this is 1.6 times that, for a light wallpaper (NT-MAC-26 (g) measures it on the Mac).
 */
export const BRIGHTEST_GLASS = 'rgb(80, 83, 91)';

/**
 * The window of the macOS exe over its glass at its brightest, the measure the Owner chose for the
 * text of the content (21/11/2026, review #1418) and of the sidebar (VA5): the system's material
 * under the page instead of the stand-in's, see-through.
 */
export async function onBrightestGlass(page: Page) {
  await setTransparency(page, 'no-preference');
  await page.evaluate((glass) => {
    document.getElementById('exe-window-stand-in')?.remove();
    document.documentElement.dataset.os = 'mac';
    document.documentElement.dataset.backdrop = 'glass';
    document.documentElement.style.backgroundColor = glass;
  }, BRIGHTEST_GLASS);
}

/**
 * The radius a corner of the nominal radii given is drawn with on the system the page is marked
 * with: Windows 11 draws a circular arc of that radius; macOS a continuous corner in a box of
 * r × 1.5, or a circular arc of radius r in a web view without `corner-shape` (tokens.css).
 */
export async function drawnCorner(page: Page, nominal: { win: number; mac: number }) {
  if ((await page.locator('html').getAttribute('data-os')) === 'win') return `${nominal.win}px`;
  const continuous = await page.evaluate(() => CSS.supports('corner-shape: superellipse(1.7)'));
  return `${nominal.mac * (continuous ? 1.5 : 1)}px`;
}

/** Where the right edge of `box` is in the window. */
export const right = (box: Locator) => box.evaluate((node) => node.getBoundingClientRect().right);

/**
 * What of `box` ends past its right edge: a word that does not break, a line that does not wrap.
 * A text field or a list keeps what it holds inside its box, a value longer than it scrolled out of
 * sight: it counts by its box, whatever its `overflow` reads (`clip` on Chromium, `visible` on
 * WebKit, where its `scrollWidth` is the width of the whole value). So do the boxes that hold a
 * list: WebKit counts its cut choice in their scrolling width too (Mac-7b). A part counts by its
 * scrolling width only when that is wider than the part: both are whole pixels, so a part 96.5 px
 * wide holding nothing past it reads 97 for both, and its left plus 97 ended half a pixel past it
 * (a quarter of the year with the tokens of macOS, review of PR 1895).
 */
export const sticksOut = (box: Locator) =>
  box.evaluate((node) => {
    const edge = Math.round(node.getBoundingClientRect().right);
    return [...node.querySelectorAll('*')].flatMap((part) => {
      const rect = part.getBoundingClientRect();
      const shows =
        part.scrollWidth > part.clientWidth &&
        getComputedStyle(part).overflowX === 'visible' &&
        !part.matches('input, textarea, select') &&
        !part.querySelector('select');
      const end = Math.round(
        shows ? Math.max(rect.right, rect.left + part.scrollWidth) : rect.right,
      );
      if (!part.checkVisibility() || end <= edge) return [];
      const text = (part.textContent ?? '').slice(0, 40);
      return [`${part.tagName.toLowerCase()} "${text}" ends ${end - edge}px past`];
    });
  });

/**
 * `box` scrolls sideways: something of it is past its edge, text included. A dialog (`Dialog`)
 * scrolls in its body, the part under its head, which cuts what is past its edge (`overflow-x:
 * hidden`): the dialog itself never sees that, so for a dialog it is what of its body ends past the
 * body's edge too (review #1402). That counts a list by its box (`sticksOut`): WebKit counts the whole
 * choice of a list in the scrolling width of what holds it (Mac-7b).
 */
export async function scrolls(box: Locator): Promise<boolean> {
  const { past, dialog } = await box.evaluate((node) => ({
    past: node.scrollWidth > node.clientWidth,
    dialog: node instanceof HTMLDialogElement,
  }));
  if (past || !dialog) return past;
  return (await sticksOut(box.locator('[data-dialog-head] + *'))).length > 0;
}

/**
 * What pushes the page sideways: when it scrolls sideways, the elements whose box, or what shows
 * out of it (a word that does not break), ends past the window, with that right edge, the deepest
 * last (WebKit, Mac-7); nothing when it does not. A test expects `[]`, and a page that scrolls
 * names what pushes it. What a box that clips or scrolls sideways holds is left out: it is past the
 * window and pushes nothing, as the cells of a table kept for screen readers in a box of one pixel
 * (run 44210407647 named only those).
 */
export const pastTheWindow = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.scrollWidth;
    if (width <= window.innerWidth) return [];
    // Up the boxes that hold `node`: one out of the flow (absolute) is held by the first positioned
    // box above it, not by those between; a fixed one by the window.
    const clipped = (node: Element) => {
      let position = getComputedStyle(node).position;
      for (let box = node.parentElement; box && position !== 'fixed'; box = box.parentElement) {
        const style = getComputedStyle(box);
        if (position === 'absolute' && style.position === 'static') continue;
        if (style.overflowX !== 'visible') return true;
        position = style.position;
      }
      return false;
    };
    const past = [...document.body.querySelectorAll('*')].flatMap((node) => {
      const box = node.getBoundingClientRect();
      const shows = getComputedStyle(node).overflowX === 'visible';
      const edge = Math.round(shows ? Math.max(box.right, box.left + node.scrollWidth) : box.right);
      if (edge <= window.innerWidth || clipped(node)) return [];
      const text = (node.getAttribute('aria-label') ?? node.textContent ?? '').slice(0, 40);
      const kind = `${node.tagName.toLowerCase()}.${node.getAttribute('class') ?? ''}`;
      return [`${kind} "${text}" ends at ${edge}px`];
    });
    return past.length > 0 ? past.slice(-12) : [`the page, ${width}px wide`];
  });

/**
 * The full names of `names` the page shows (VA6a, VA6b): in its text, an open dialog's too, or in
 * an attribute (a tooltip, a name read out). A field keeps what is typed in it (Issue #1391, "Không
 * che"): its value is left out. A name counts as whole words, "Anh" not in "Thanh".
 */
export const fullNamesShown = (page: Page, names: readonly string[]) =>
  page.evaluate((names) => {
    const field = (element: Element) =>
      element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
    const attributes = [...document.querySelectorAll('*')].flatMap((element) =>
      [...element.attributes]
        .filter((a) => a.name !== 'class' && !(a.name === 'value' && field(element)))
        .map((a) => a.value),
    );
    const text = [document.body.innerText, ...attributes].join('\n');
    // A name is text, not a pattern: "(" would not compile, "gặp (lần 2)" would not match (review #1416).
    const escaped = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    return names.filter(
      (name) =>
        text.includes(name) &&
        new RegExp(`(?<![\\p{L}\\p{M}])${escaped(name)}(?![\\p{L}\\p{M}])`, 'u').test(text),
    );
  }, names);

/**
 * The name of every customer of the seed, from Khách hàng as a table with all its rows, less those
 * a person of Team & nhân sự has too: a person's name stays when customers' are masked.
 */
export async function seededNames(page: Page): Promise<string[]> {
  await gotoScreen(page, '/#/team');
  const people = new Set<string>();
  const teams = page.getByRole('region', { name: 'Team', exact: true }).getByRole('button');
  await expect(teams.first()).toBeVisible();
  for (const team of await teams.all()) {
    await team.click();
    await expect(team).toHaveAttribute('aria-pressed', 'true');
    const labels = await page
      .getByRole('button', { name: /^Sửa / })
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label') ?? ''));
    for (const label of labels) people.add(label.replace(/^Sửa /u, ''));
  }
  await page.goto('/#/customers');
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const more = page.getByRole('button', { name: /^Hiện thêm/ });
  while (!(await page.getByText(/^Đã hiện hết/).isVisible())) await more.click();
  const names = await page
    .getByRole('table', { name: 'Khách hàng' })
    .evaluate((table: HTMLTableElement) =>
      [...table.tBodies[0]!.rows].map((row) => row.cells[1]!.innerText),
    );
  return [...new Set(names)].filter((name) => !people.has(name));
}

/**
 * The link to the seeded customer `name` in the table of Khách hàng, "Hiện thêm" clicked until it
 * shows.
 */
export async function seededCustomer(page: Page, name: string): Promise<Locator> {
  await page.goto('/#/customers');
  await page.getByRole('radio', { name: 'Bảng' }).click();
  const link = page.getByRole('link', { name, exact: true });
  const more = page.getByRole('button', { name: /^Hiện thêm/ });
  while (!(await link.isVisible())) await more.click();
  return link;
}

/** Opens the profile of the customer of a past met appointment; returns its name. */
export async function openProfile(page: Page): Promise<string> {
  await page.goto('/#/appointments');
  // Yesterday's day alone (the e2e day is the demo anchor), so the met ones are shown (T-150).
  await page
    .getByRole('radiogroup', { name: 'Loại kỳ' })
    .getByRole('radio', { name: 'Ngày' })
    .click();
  await page.getByRole('button', { name: 'Kỳ trước' }).click();
  const list = page.getByRole('table', { name: 'Danh sách lịch hẹn' });
  const met = list.locator('tbody tr').filter({ hasText: 'Đã gặp' }).first();
  const name = (await met.getByRole('button').textContent()) ?? '';
  await met.getByRole('button').click();
  await page.getByRole('link', { name: 'Hồ sơ KH →' }).click();
  // Exact: the detail's heading "date · name" is still up until the profile renders (T-262).
  await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
  return name;
}

/** The pill of the scope on the toolbar; its name says the scope shown ("Góc nhìn: Toàn bộ"). */
export const scopePill = (page: Page) => page.getByRole('button', { name: /^Góc nhìn: / });

/** The menu the pill of the scope opens. */
export const scopeMenu = (page: Page) => page.getByRole('menu', { name: 'Góc nhìn' });

/** The row of the team `name` in the menu of the scope: it opens the rows of the team. */
export const teamRow = (page: Page, name: string) =>
  scopeMenu(page)
    .getByRole('menuitem')
    .filter({ has: page.getByText(`Team ${name}`, { exact: true }) });

/**
 * Sets the scope in the menu of the toolbar, the same on every screen: everyone (`all`), the
 * whole team `team`, or its RM `rm`.
 */
export async function pickScope(page: Page, scope: 'all' | { team: string; rm?: string }) {
  const menu = scopeMenu(page);
  await scopePill(page).click();
  if (scope === 'all') {
    await menu.getByRole('menuitemradio', { name: 'Toàn bộ', exact: true }).click();
  } else {
    const row = teamRow(page, scope.team);
    if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
    await menu.getByRole('menuitemradio', { name: scope.rm ?? 'Cả team', exact: true }).click();
  }
  await expect(menu).toBeHidden();
}

/**
 * Sets the scope to the first RM by name of the team `team`. One team is open at a time, so the
 * rows of the choice are "Toàn bộ", then "Cả team", then its RM.
 */
export async function pickFirstRm(page: Page, team = 'Bình Minh') {
  const menu = scopeMenu(page);
  await scopePill(page).click();
  const row = teamRow(page, team);
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
  await menu.getByRole('menuitemradio').nth(2).click();
  await expect(menu).toBeHidden();
}

/** The line under the name of the screen, on the toolbar. */
export const screenSub = (page: Page) => page.getByRole('banner').getByRole('paragraph');

/** The period pill of the toolbar (Tổng quan, Báo cáo): ‹ ›, and the name of the period. */
export const periodPill = (page: Page) =>
  page.getByRole('banner').getByRole('group', { name: 'Kỳ thống kê' });

const UNITS: Readonly<Record<string, number>> = { K: 1e3, tr: 1e6, tỷ: 1e9 };

/** What a number of a screen reads as: `1.03 tỷ`, `-530 tr`, `500K`, `66.7%`, `1,204`, `12 / 30` (12). */
export const amountOf = (text: string) => {
  const [, digits = '', unit = ''] = /^(-?[\d.,]+)\s*(\S*)/.exec(text) ?? [];
  return Number(digits.replace(/,/g, '')) * (UNITS[unit] ?? 1);
};

/** The switch of Báo cáo between its two faces, Bản tin and Sổ số (E2a). */
export const reportFaces = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Cách xem báo cáo' });

/** Báo cáo opens on Bản tin: turns it to Sổ số, the four numbers and five tables (E3a). */
export async function openLedger(page: Page) {
  await reportFaces(page).getByRole('radio', { name: 'Sổ số' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Bảng của Sổ số' })).toBeVisible();
}

/** The name of the period on its pill, between ‹ and ›: it opens the layer of the kinds. */
export const periodName = (page: Page) => periodPill(page).getByRole('button').nth(1);

/**
 * The layer the name of the period opens (the kinds, the custom dates, "Hôm nay"), opened when it
 * is not.
 */
export async function periodLayer(page: Page): Promise<Locator> {
  const layer = page.getByRole('dialog', { name: 'Chọn kỳ' });
  if (!(await layer.isVisible())) await periodName(page).click();
  await expect(layer).toBeVisible();
  return layer;
}

/** Picks a kind of period on the toolbar, then closes the layer: the period applies at once. */
export async function pickPeriodKind(page: Page, kind: string) {
  const layer = await periodLayer(page);
  await layer.getByRole('radio', { name: kind, exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
}

/** Types a Tùy chọn period on the toolbar (dd/mm/yyyy), applies it with Enter and closes the layer. */
export async function pickCustomPeriod(page: Page, from: string, to: string) {
  const layer = await periodLayer(page);
  await layer.getByRole('radio', { name: 'Tùy chọn' }).click();
  await layer.getByRole('textbox', { name: 'Từ ngày' }).fill(from);
  const end = layer.getByRole('textbox', { name: 'Đến ngày' });
  await end.fill(to);
  await end.press('Enter');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
}

/** The page runs on Playwright's WebKit: the `webkit` project, on a Mac (Mac-7). */
const onWebKit = (page: Page) => page.context().browser()?.browserType().name() === 'webkit';

/**
 * The key that moves the focus on to the next control of any kind (`Shift+` before it: back). Tab
 * on Windows. On macOS Tab alone reaches only text fields and lists unless Keyboard navigation is
 * on, and Option+Tab reaches every control, buttons and links too (WebKit, as Safari; Mac-7).
 */
export const tabKey = (page: Page) => (onWebKit(page) ? 'Alt+Tab' : 'Tab');

/** The keys that put the caret at the end of a text field: Ctrl+End on Windows, ⌘↓ on macOS. */
export const endKey = (page: Page) => (onWebKit(page) ? 'Meta+ArrowDown' : 'Control+End');

/** The keys that open the command bar (VA8): Ctrl+K on Windows, ⌘K on macOS. */
export const paletteKey = (page: Page) => (onWebKit(page) ? 'Meta+k' : 'Control+k');

/**
 * Presses `button` as a person who goes on from it with the keyboard. A click on Windows, which
 * gives the button the focus. On macOS a click gives a button no focus (WebKit, as Safari), so
 * there it is the keyboard's way: the focus on it, then Enter (Mac-7).
 */
export async function pressButton(button: Locator) {
  if (onWebKit(button.page())) await button.press('Enter');
  else await button.click();
}

/** Stops the page's clock: a toast shown from now on stays until the test moves the clock on. */
export const holdClock = async (page: Page) =>
  page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1_000));

/** The window of a page whose read of a `slow…` file waits for `releaseRead`. */
interface HeldRead {
  releaseRead: (fail: boolean) => void;
}

/**
 * Before `goto`: the read of a backup file named `slow…`, as a big one on a slow disk, waits until
 * `releaseRead` lets it go on or fail (DR6-200).
 */
export const holdSlowReads = (page: Page) =>
  page.addInitScript(() => {
    const text = Blob.prototype.text;
    Blob.prototype.text = function (this: Blob) {
      if (!(this instanceof File && this.name.startsWith('slow'))) return text.call(this);
      return new Promise<string>((resolve, reject) => {
        (window as unknown as HeldRead).releaseRead = (fail) =>
          fail ? reject(new Error('read failed')) : resolve(text.call(this));
      });
    };
  });

/** Lets the read `holdSlowReads` holds go on, or fail. */
export const releaseRead = (page: Page, fail = false) =>
  page.evaluate((failed) => (window as unknown as HeldRead).releaseRead(failed), fail);

/**
 * Opens the screen at `path` (`/#/…`) as `page.goto` does on Chromium: a page already at that
 * address stays as it is. WebKit loads such a page again, which drops the web build's data, kept in
 * memory only (Mac-7).
 */
export async function gotoScreen(page: Page, path: string) {
  const here = page.url();
  if (!URL.canParse(path, here) || new URL(path, here).href !== here) await page.goto(path);
}

/**
 * Opens the web build on the simulated data of `currency` (`?demo=`, apps/desktop/CLAUDE.md), at
 * `hash` (`#/…`), as `gotoScreen` does: VND without the option, as every other spec opens. e2e/serve.mjs
 * seeds VND, USD and EUR beforehand; another currency seeds in the page. The option lives before
 * the `#`, so a bare `/#/…` path opens VND data again: on other data, move on through the app's
 * links or this.
 */
export async function gotoDemo(page: Page, currency: CurrencyCode, hash = '') {
  await gotoScreen(page, currency === 'VND' ? `/${hash}` : `/?demo=${currency}${hash}`);
}

/**
 * Opens the web build at the setup of a new database (`?setup`, apps/desktop/CLAUDE.md), as the
 * exe's first start does (ADR-0018 §7): its three screens (setup.spec.ts). The data then opens in
 * the page's memory; after `asExe`, in the stand-in's storage, which writes it once. Without
 * `?setup` the stand-in opens the simulated data at once, as the exe did before the setup. Always
 * a new page load, unlike `gotoScreen`: each starts the setup again.
 */
export async function gotoSetup(page: Page) {
  await page.goto('/?setup');
  // `goto` returns at the page's load, before the setup draws its first step (review of PR 1885).
  await expect(page.getByRole('heading', { level: 1, name: 'Chọn ngôn ngữ' })).toBeVisible();
}

/** Text in Vietnamese still on a page, and where: what a screen in English has left to translate. */
export interface VietnameseText {
  readonly text: string;
  /** The element, from up to four levels above it, and the attribute when the text is one. */
  readonly where: string;
}

/**
 * Vietnamese is a letter of its alphabet with a mark (`ă`, `ế`, `ợ`…), composed or not, or đ / Đ:
 * `·`, `–`, `…`, `€` and the like in English text are not.
 */
const VIETNAMESE_LETTER = /[ăâêôơưđàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/iu;
/** A tone or letter mark NFC leaves apart, on a letter it does not compose with, still counts. */
const VIETNAMESE_MARK = /[\u0300-\u0303\u0306\u0309\u031b\u0323]/u;

/** Whether `text` has Vietnamese in it, as `vietnameseTextOn` reads the page. */
export const isVietnamese = (text: string) =>
  VIETNAMESE_LETTER.test(text) || VIETNAMESE_MARK.test(text);

/** Both, for the page: `page.evaluate` sends no regular expression. */
const VIETNAMESE_SOURCES = { letter: VIETNAMESE_LETTER.source, mark: VIETNAMESE_MARK.source };

/**
 * The Vietnamese text a person sees or hears on the page now (`isVietnamese`): the text of every
 * element shown, its `aria-label`, `title` and `placeholder`, and the text of a hidden element that
 * one shown names as its name or description (`aria-labelledby`, `aria-describedby`). A text the
 * page marks as Vietnamese (`lang="vi"`) is so on purpose: "Tiếng Việt" and "Ngôn ngữ / Language" of
 * Cài đặt (G-16b).
 */
export const vietnameseTextOn = (page: Page): Promise<VietnameseText[]> =>
  page.evaluate(({ letter, mark }) => {
    const VIETNAMESE = new RegExp(letter, 'iu');
    const MARK = new RegExp(mark, 'u');
    const isVietnamese = (text: string) => VIETNAMESE.test(text) || MARK.test(text);
    // Whether `parent` draws `node`, a text or an element with no box (`display: contents`), where
    // it lays out its children: a box of its own drawn, its content not skipped (`content-visibility:
    // hidden`, a closed `<details>` past its `<summary>`). Only the box counts: a child's own
    // `visibility` may show it in a parent that `visibility` hides.
    const laidOut = (node: Node, parent: Element | null): boolean => {
      if (!parent) return false;
      const style = getComputedStyle(parent);
      if (style.display === 'contents') return laidOut(parent, parent.parentElement);
      if (!parent.checkVisibility() || style.contentVisibility === 'hidden') return false;
      return (
        !(parent instanceof HTMLDetailsElement) ||
        parent.open ||
        node === parent.querySelector(':scope > summary')
      );
    };
    // Text clipped for a screen reader only (`sr-only`) is shown: it is heard. An element with no
    // box shows its text where its parent lays it out, in its own `visibility`.
    const shown = (element: Element): boolean => {
      const style = getComputedStyle(element);
      if (style.display !== 'contents') {
        return element.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });
      }
      return style.visibility === 'visible' && laidOut(element, element.parentElement);
    };
    // A text has the `visibility` of its element.
    const textShown = (node: Text, parent: Element) =>
      getComputedStyle(parent).visibility === 'visible' && laidOut(node, parent);
    const describe = (element: Element) => {
      const parts: string[] = [];
      for (
        let at: Element | null = element;
        at && at !== document.body && parts.length < 4;
        at = at.parentElement
      ) {
        const role = at.getAttribute('role');
        parts.unshift(`${at.localName}${at.id ? `#${at.id}` : ''}${role ? `[role=${role}]` : ''}`);
      }
      return parts.join(' > ');
    };
    const found: { text: string; where: string }[] = [];
    // Composed, as it is matched and as a test writes it.
    const add = (text: string, where: string) => {
      const clean = text.normalize('NFC').replace(/\s+/g, ' ').trim();
      if (!isVietnamese(clean)) return;
      if (!found.some((item) => item.text === clean && item.where === where)) {
        found.push({ text: clean, where });
      }
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (
        !parent ||
        parent.closest('script, style, noscript, template, select') ||
        parent.closest('body [lang]')?.getAttribute('lang') === 'vi' ||
        !textShown(node as Text, parent)
      )
        continue;
      add(node.textContent ?? '', describe(parent));
    }
    // A select draws its choices itself, none of them with a box of its own: closed, the one
    // chosen; drawn as a list (`multiple`, `size` over 1), every one it lists, under the label of
    // its group. A choice reads its `label`, which is its text when it has none.
    const listed = (item: HTMLElement) => !item.hidden && getComputedStyle(item).display !== 'none';
    for (const select of document.body.querySelectorAll('select')) {
      if (!shown(select)) continue;
      if (!select.multiple && select.size <= 1) {
        for (const choice of select.selectedOptions) add(choice.label, describe(select));
        continue;
      }
      for (const group of select.querySelectorAll('optgroup')) {
        if (listed(group)) add(group.label, describe(select));
      }
      for (const choice of select.options) {
        const group = choice.parentElement;
        if (listed(choice) && !(group instanceof HTMLOptGroupElement && !listed(group))) {
          add(choice.label, describe(select));
        }
      }
    }
    for (const element of document.body.querySelectorAll('[aria-label], [title], [placeholder]')) {
      if (!shown(element)) continue;
      for (const name of ['aria-label', 'title', 'placeholder']) {
        const value = element.getAttribute(name);
        if (value) add(value, `${describe(element)} @${name}`);
      }
    }
    // A hidden element is still heard as the name or the description of one shown that names it,
    // as a line that describes a chart; one shown is read above.
    // What is heard of it goes as a browser names it (accname): an `aria-label` of its own in place
    // of what it holds, else its texts and the `aria-label` of each part of it that has one.
    const heard = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
      if (!(node instanceof Element)) return '';
      const label = node.getAttribute('aria-label')?.trim();
      return label ? ` ${label} ` : [...node.childNodes].map(heard).join('');
    };
    const named = document.body.querySelectorAll('[aria-labelledby], [aria-describedby]');
    for (const element of named) {
      if (!shown(element)) continue;
      for (const name of ['aria-labelledby', 'aria-describedby']) {
        for (const id of (element.getAttribute(name) ?? '').split(/\s+/).filter(Boolean)) {
          const target = document.getElementById(id);
          if (!target || shown(target)) continue;
          add(heard(target), `${describe(element)} @${name}`);
        }
      }
    }
    return found;
  }, VIETNAMESE_SOURCES);

/** The transform and the opacity of a frame of a move. */
interface Frame {
  readonly transform?: string;
  readonly opacity?: string;
}

/** One move of an element, as the page runs it: its first frame, or the last of a move out. */
export interface Move {
  readonly name: string;
  readonly start: number;
  readonly end: number;
  readonly from?: Frame;
  readonly to?: Frame;
  /** What it runs on: its role, or its tag (`nextMove`). */
  readonly on?: string;
  /** What it runs on shows, where it has any: the choice of each list, how far it is scrolled. */
  readonly lists?: readonly string[];
  readonly scrolled?: number;
}

/**
 * Past the latest start of "Hiện" (its eighth step at 196 ms, the bar in it at 296 ms), and any
 * move under a pointer.
 */
const QUIET_MS = 600;

/**
 * Records in the page, from now on, the moves of the elements `select` finds (run in the page), as
 * each move starts: one lasts 120–600 ms only, so it may be over once the action is done (review #1422). A
 * move already there now is left out. Call the result once what starts the moves is done: it gives
 * them by element, in the order of the page, once every one heard is over.
 * `quiet`, for a step that plays nothing: what starts inside the elements counts too, and a
 * transition of a place or a size (not of a colour); the result waits `QUIET_MS` after the action,
 * never for a first move, and gives what it heard or what is still to start.
 */
export async function recordMoves(
  page: Page,
  select: string,
  { quiet = false } = {},
): Promise<() => Promise<Move[][]>> {
  const mode = { select, quiet };
  const record = await page.evaluateHandle(({ select, quiet }) => {
    const before = new Set(document.getAnimations());
    const heard = new Map<Element, Map<Animation, Move>>();
    // The end of each move, taken as it is heard: the page drops a part's move once it is over,
    // which cancels it, and the promise of a move cancelled is a new one that never settles.
    const ends: Promise<unknown>[] = [];
    let onFirst = () => {};
    const anyHeard = new Promise<void>((resolve) => (onFirst = resolve));
    const moves = (node: Element) =>
      node
        .getAnimations({ subtree: quiet })
        .filter(
          (move) =>
            move instanceof CSSAnimation ||
            (quiet &&
              move instanceof CSSTransition &&
              ['transform', 'translate', 'scale', 'rotate'].includes(move.transitionProperty)),
        );
    const hear = () => {
      for (const node of document.querySelectorAll(select)) {
        for (const move of moves(node)) {
          if (before.has(move) || heard.get(node)?.has(move)) continue;
          const effect = move.effect as KeyframeEffect;
          const timing = effect.getComputedTiming();
          const first: ComputedKeyframe | undefined = effect.getKeyframes()[0];
          if (!heard.has(node)) heard.set(node, new Map());
          heard.get(node)!.set(move, {
            name:
              move instanceof CSSAnimation
                ? move.animationName
                : (move as CSSTransition).transitionProperty,
            start: Number(timing.delay),
            end: Math.round(Number(timing.endTime)),
            from: {
              ...(typeof first?.transform === 'string' && { transform: first.transform }),
              ...(typeof first?.opacity === 'string' && { opacity: first.opacity }),
            },
          });
          ends.push(move.finished.catch(() => {}));
          onFirst();
        }
      }
    };
    for (const type of ['animationstart', 'transitionrun'])
      document.addEventListener(type, hear, true);
    return async () => {
      if (quiet) hear();
      else await anyHeard;
      // Every move heard is over, and the frame after brings no new one; quiet, as they are now.
      for (let count = -1; !quiet && count !== ends.length;) {
        count = ends.length;
        await Promise.all(ends);
        await new Promise(requestAnimationFrame);
      }
      for (const type of ['animationstart', 'transitionrun'])
        document.removeEventListener(type, hear, true);
      return [...heard.keys()]
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map((node) => [...heard.get(node)!.values()]);
    };
  }, mode);
  return async () => {
    // Timed here: the page's clock is Playwright's.
    if (quiet) await page.waitForTimeout(QUIET_MS);
    return record.evaluate((read) => read());
  };
}

/**
 * Waits until the page has drawn a frame: Chromium takes the focus from a button turned off only as
 * it draws, so a focus read before that proves nothing. Not by `requestAnimationFrame`, which the
 * page clock of every test (`fixtures.ts`) runs as a timer of its own, nor by
 * `document.timeline`, whose time moves between frames too: a `ResizeObserver` first reports
 * inside the next frame drawn, and what the test reads after it comes after that frame.
 */
export const nextFrame = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const drawn = new ResizeObserver(() => {
          drawn.disconnect();
          resolve();
        });
        drawn.observe(document.documentElement);
      }),
  );

/**
 * The names of the CSS animations there now on the elements `select` finds and inside them, a loop
 * too: what a listener of `recordMoves` leaves out, as it was there before the listener (review
 * #1511). Read as the listener starts, it leaves no move out between them.
 */
export const movesNow = (page: Page, select: string) =>
  page.evaluate(
    (select) =>
      [
        ...new Set(
          [...document.querySelectorAll(select)].flatMap((node) =>
            node.getAnimations({ subtree: true }),
          ),
        ),
      ]
        .filter((move) => move instanceof CSSAnimation)
        .map((move) => move.animationName),
    select,
  );

/**
 * How far the screen is scrolled as the next click lands, which the way back of "Mở" keeps: read in
 * the page then, not before the click, since Playwright first brings what it clicks into view.
 */
export async function scrollAtClick(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() =>
    addEventListener('click', () => Object.assign(window, { clickedAt: scrollY }), {
      capture: true,
      once: true,
    }),
  );
  return async () => {
    const scroll = await page.evaluate(
      () => (window as unknown as { clickedAt: number }).clickedAt,
    );
    expect(scroll).toBeGreaterThan(0);
    return scroll;
  };
}

/**
 * A file of the e2e server that the server refused to connect for, as Edge logs it. On the Windows
 * runner the server now and then refuses one connection of the burst a page load makes, on the
 * address it answers the others on (review #1301: CI runs 43639871899, 43599601497). Only that line of the
 * server's own files is left out: a file of another server refused, or any other error, still is.
 */
const refusedByServer = (message: ConsoleMessage, page: Page) =>
  message.text() === 'Failed to load resource: net::ERR_CONNECTION_REFUSED' &&
  URL.canParse(message.location().url) &&
  new URL(message.location().url).origin === new URL(page.url()).origin;

/**
 * Collects console errors and uncaught page errors; the returned array fills as they happen. A file
 * of the e2e server refused once is not one (`refusedByServer`).
 */
export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && !refusedByServer(message, page)) errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/**
 * Runs the web build as the exe: a stand-in for Tauri's IPC (`isTauri()`, `invoke`, events) whose
 * file and AI commands the test steers through `window.exe`. A new database opens the simulated
 * data seeded beforehand, as a web page load does (T-481), and saves it, as the exe's first start
 * did before the setup (G-08b; e2e builds only, main.tsx); with `?setup` (`gotoSetup`) it waits for
 * the setup, which saves the file once. The AI commands keep the key in memory, as Rust keeps it
 * out of the webview. The file is dropped once saved, so each load opens new data; with `keepFile`
 * the next load opens the file saved last, as the exe opens its own.
 *
 * The page then marks itself `data-backdrop` as in the exe (VA5), and on macOS (WebKit) lets the
 * glass of the window through: a tab has none under its page, only white. The stand-in's window
 * takes the solid fill the page has where the system gives no material (--bg-1: Windows 10,
 * "Giảm độ trong suốt"), so what is read against it is the app's own colours. On macOS that fill
 * is the start of a gradient into --bg-0, which `lowestContrast` reads against what is under it:
 * --bg-0 there, the colour it fades into. The glass itself is checked by hand (NT-MAC-26, NT-CH-18).
 */
export async function asExe(page: Page, { keepFile = false }: { keepFile?: boolean } = {}) {
  if (keepFile) {
    // The file the stand-in saved last, kept by the test as the exe's disk keeps it, across the
    // page's loads (Thiết lập lại từ đầu opens its new file so): base64, through the page's binding.
    let file: string | null = null;
    await page.exposeFunction('exeKeepFile', (base64: string) => void (file = base64));
    await page.exposeFunction('exeKeptFile', () => file);
  }
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.id = 'exe-window-stand-in';
      style.textContent =
        "[data-backdrop] { --window-fill: var(--bg-1) !important; } [data-os='mac'][data-backdrop] { background-color: var(--bg-0); }";
      document.head.append(style);
    });
  });
  await page.addInitScript((keepFile: boolean) => {
    // `keepFile`: the bindings asExe exposed.
    const disk = window as unknown as {
      exeKeepFile(base64: string): Promise<void>;
      exeKeptFile(): Promise<string | null>;
    };
    const callbacks = new Map<number, (event: unknown) => unknown>();
    let nextId = 1;
    /**
     * The listeners for the close request as Tauri keeps them (tauri 2.11, event/listener.rs): their
     * ids on the Rust side, which loading the page again leaves there, and what this page runs for
     * each of its own.
     */
    const closeRows = (ids?: number[]) => {
      if (ids) sessionStorage.setItem('exe-close-rows', JSON.stringify(ids));
      return JSON.parse(sessionStorage.getItem('exe-close-rows') ?? '[]') as number[];
    };
    const closeListeners = new Map<number, (event: unknown) => unknown>();
    let backupGate: Promise<void> | undefined;
    let releaseBackup = () => {};
    let saveGate: Promise<void> | undefined;
    let releaseSaves = () => {};
    let aiGate: Promise<void> | undefined;
    let releaseAi = () => {};
    let exportGate: Promise<void> | undefined;
    let releaseExports = () => {};
    let key: string | null = null;
    /** The newest file of `backups\`: none until `db_backup` makes one. */
    let latestBackup: string | null = null;
    /** The names of `exports\`. */
    const written = new Set<string>();
    const exe = {
      failSaves: false as boolean | string,
      destroyed: false,
      events: [] as string[],
      title: null as string | null,
      aiCalls: [] as Record<string, unknown>[],
      keysSet: [] as string[],
      aiError: null as Record<string, unknown> | null,
      aiContent: 'OK',
      aiAnswers: [] as string[],
      exports: [] as string[],
      exportBytes: [] as Uint8Array[],
      failExports: false,
      chatGptOpened: 0,
      folders: [] as string[],
      failFolders: false,
      holdBackup() {
        backupGate = new Promise((resolve) => (releaseBackup = resolve));
      },
      releaseBackup: () => releaseBackup(),
      holdSaves() {
        saveGate = new Promise((resolve) => (releaseSaves = resolve));
      },
      releaseSaves: () => releaseSaves(),
      holdAi() {
        aiGate = new Promise((resolve) => (releaseAi = resolve));
      },
      releaseAi: () => releaseAi(),
      holdExports() {
        exportGate = new Promise((resolve) => (releaseExports = resolve));
      },
      releaseExports: () => releaseExports(),
      // Tauri's rule (manager/window.rs): with no listener kept the window closes at once; with one,
      // of a page long gone too, it waits, and every listener of the page there now answers.
      requestClose() {
        const ids = closeRows();
        if (ids.length === 0) exe.events.push('closed');
        for (const id of ids) {
          void closeListeners.get(id)?.({ event: 'tauri://close-requested', id });
        }
      },
    };
    const commands: Record<
      string,
      (args: Record<string, unknown>, options?: Record<string, unknown>) => unknown
    > = {
      db_open: async () => {
        const kept = keepFile ? await disk.exeKeptFile() : null;
        return kept
          ? Uint8Array.from(atob(kept), (c) => c.charCodeAt(0)).buffer
          : new ArrayBuffer(0);
      },
      db_save: async (args) => {
        await saveGate;
        // Rust rejects with the message of the error: a code it tells apart, or Windows' own.
        if (exe.failSaves === true) throw 'Access is denied. (os error 5)';
        if (exe.failSaves) throw exe.failSaves;
        if (keepFile) {
          const bytes = args as unknown as Uint8Array;
          let text = '';
          for (let at = 0; at < bytes.length; at += 0x8000) {
            text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
          }
          await disk.exeKeepFile(btoa(text));
        }
        exe.events.push('save');
        return null;
      },
      db_backup: async () => {
        await backupGate;
        exe.events.push('backup');
        return (latestBackup = 'project2c-20260915-0930.db');
      },
      db_latest_backup: () => latestBackup,
      // The folder of a portable exe, as export_write's path below.
      data_folder: () => 'C:\\Project2C-data',
      // As storage.rs: the name asked for, `-2`, `-3` … once taken, never over a file written. A
      // wrapper of a test that passes on no header gets one name. A write that fails writes
      // nothing and takes no name.
      export_write: async (args, options) => {
        const bytes = args as unknown as Uint8Array;
        exe.exportBytes.push(bytes.slice());
        await exportGate;
        if (exe.failExports) throw 'There is not enough space on the disk. (os error 112)';
        exe.exports.push(new TextDecoder().decode(bytes));
        const headers = options?.headers as Record<string, string> | undefined;
        const name = headers?.['x-p2c-file-name'] ?? 'export.p2cbackup';
        const dot = name.lastIndexOf('.');
        let free = name;
        for (let n = 2; written.has(free); n++)
          free = `${name.slice(0, dot)}-${n}${name.slice(dot)}`;
        written.add(free);
        return `C:\\Project2C-data\\exports\\${free}`;
      },
      ai_key_status: () => key !== null,
      ai_key_set: (args) => {
        key = args.key as string;
        exe.keysSet.push(key);
        return null;
      },
      open_chatgpt: () => {
        exe.chatGptOpened++;
        return null;
      },
      // The one command of lib.rs the app calls that the stand-in lacked (WBR6-F1).
      open_folder: (args) => {
        if (exe.failFolders) throw 'The system cannot find the file specified. (os error 2)';
        exe.folders.push(args.kind as string);
        return null;
      },
      ai_key_delete: () => {
        key = null;
        return null;
      },
      ai_complete: async (args) => {
        exe.aiCalls.push(args);
        await aiGate;
        if (exe.aiError) throw exe.aiError;
        const content = exe.aiAnswers.shift() ?? exe.aiContent;
        return { content, promptTokens: 9, completionTokens: 1 };
      },
      'plugin:event|listen': (args) => {
        if (args.event !== 'tauri://close-requested') return nextId++;
        // Never the id of a row a page before this one left.
        const id = Math.max(0, ...closeRows()) + 1;
        closeRows([...closeRows(), id]);
        closeListeners.set(id, callbacks.get(args.handler as number)!);
        return id;
      },
      'plugin:event|unlisten': (args) => {
        closeRows(closeRows().filter((id) => id !== args.eventId));
        return null;
      },
      'plugin:window|destroy': () => {
        exe.destroyed = true;
        exe.events.push('destroy');
        return null;
      },
      'plugin:window|set_title': (args) => {
        exe.title = args.value as string;
        return null;
      },
    };
    Object.assign(window, {
      exe,
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener() {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        transformCallback(callback: (event: unknown) => unknown) {
          const id = nextId++;
          callbacks.set(id, callback);
          return id;
        },
        async invoke(
          command: string,
          args: Record<string, unknown>,
          options?: Record<string, unknown>,
        ) {
          const run = commands[command];
          if (!run) throw new Error(`unexpected command ${command}`);
          return run(args, options);
        },
      },
    });
  }, keepFile);
}

interface Exe {
  /**
   * While set, `db_save` fails with what Rust sends: a code of `storage.rs` (`'DISK_FULL'`,
   * `'READ_ONLY'`, `'FOLDER_READ_ONLY'`), or Windows' own message for `true`, as when another
   * program holds the file.
   */
  failSaves: boolean | string;
  destroyed: boolean;
  /**
   * In order: each `save` and `backup` that succeeded, and the end of the window: `closed` by the
   * system at once, as no page listened, or `destroy` called by the page.
   */
  events: string[];
  /** The title bar, as the last `setTitle` named the window; `null` until then. */
  title: string | null;
  /** The arguments of each `ai_complete`. */
  aiCalls: Record<string, unknown>[];
  /** Every key `ai_key_set` got. */
  keysSet: string[];
  /** What `ai_complete` rejects with, as Rust would; `null` answers `aiContent`. */
  aiError: Record<string, unknown> | null;
  /** What `ai_complete` answers: "OK" (no JSON) unless the test sets it. */
  aiContent: string;
  /** The answers of the next `ai_complete` calls, one per call, in order; then `aiContent`. */
  aiAnswers: string[];
  /** The text of each file `export_write` wrote, as a backup exported. */
  exports: string[];
  /** The bytes of each file `export_write` was given, failed or not: an Excel file (`workbookOf`). */
  exportBytes: Uint8Array[];
  /** While set, `export_write` fails with what Windows sends on a full disk. */
  failExports: boolean;
  /** How many times `open_chatgpt` opened chatgpt.com in the browser. */
  chatGptOpened: number;
  /** The `kind` of each folder `open_folder` showed in Explorer: `backups`, `exports`. */
  folders: string[];
  /** While set, `open_folder` fails with what Rust sends when Explorer does not start. */
  failFolders: boolean;
  holdBackup(): void;
  releaseBackup(): void;
  /** Holds every `db_save` until `releaseSaves`, as a slow disk would; `failSaves` is read then. */
  holdSaves(): void;
  releaseSaves(): void;
  /** Holds every `ai_complete` until `releaseAi`, as a request still running in Rust. */
  holdAi(): void;
  releaseAi(): void;
  /**
   * Holds every `export_write` until `releaseExports`, as a slow disk would; `failExports` is read
   * then.
   */
  holdExports(): void;
  releaseExports(): void;
  /** The window's X, or ⌘Q and the red button on macOS. */
  requestClose(): void;
}
declare global {
  interface Window {
    exe: Exe;
  }
}

/**
 * A new customer born in 1984, opened on its profile; `rm` is the label of its RM in the picker,
 * the first RM when left out.
 */
export async function createKycCustomer(page: Page, name: string, rm?: string) {
  await gotoScreen(page, '/#/customers');
  await page.getByRole('button', { name: '+ Khách hàng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Khách hàng mới' });
  await dialog.getByRole('textbox', { name: 'Họ tên' }).fill(name);
  await dialog
    .getByRole('combobox', { name: 'RM phụ trách' })
    .selectOption(rm === undefined ? { index: 1 } : { label: rm });
  await dialog.getByRole('textbox', { name: /^Ngày sinh/ }).fill('1984');
  await dialog.getByRole('radio', { name: 'Nữ' }).check();
  await dialog.getByRole('button', { name: 'Lưu KH' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: new RegExp(name) }).click();
}

/** One KYC note confirming `facts` (trường label, value); `conflict` marks them as conflicts. */
export async function addKycNote(
  page: Page,
  name: string,
  facts: readonly (readonly [string, string])[],
  conflict = false,
) {
  await page.getByRole('button', { name: '+ Ghi chú KYC' }).click();
  const dialog = page.getByRole('dialog', { name: `Ghi chú KYC · ${name}` });
  await dialog.getByRole('textbox', { name: 'Ghi chú' }).fill('Gặp KH');
  for (const [field, value] of facts) {
    await dialog.getByRole('combobox', { name: 'Trường' }).selectOption({ label: field });
    await dialog.getByRole('textbox', { name: 'Giá trị' }).fill(value);
    if (conflict) await dialog.getByRole('radio', { name: /Đánh dấu mâu thuẫn/ }).check();
    await dialog.getByRole('button', { name: 'Thêm dữ kiện' }).click();
  }
  await dialog.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(dialog).toBeHidden();
}

export const panelOf = (page: Page) => page.getByRole('region', { name: 'KYC Intelligence' });

/**
 * Settings → AI on OpenCode, through the exe's stand-in, which answers "OK" (no JSON) unless told
 * otherwise; then back to the page before, without a reload that would drop the data.
 */
export async function useOpenCode(page: Page) {
  await page.getByRole('link', { name: 'Cài đặt' }).click();
  await page
    .getByRole('navigation', { name: 'Mục cài đặt' })
    .getByRole('button', { name: 'AI' })
    .click();
  await page
    .getByRole('radiogroup', { name: 'Provider' })
    .getByRole('radio', { name: 'OpenCode' })
    .check();
  await page.goBack();
}

/**
 * A discovery output that passes for a customer of the facts F1–F5 (birth year, gender and the
 * three facts of `discoveryFacts`); `text` replaces the text of its hypothesis.
 */
export function discoveryOutput(text = 'Khách hàng sẵn lòng chia sẻ về gia đình') {
  return JSON.stringify({
    hypotheses: [{ text, evidence: ['F1', 'F2'] }],
    discoveryStrategy: [
      { text: 'Hỏi thêm về điều khách hàng quan tâm', evidence: ['F3'] },
      { text: 'Hỏi sâu thêm về công việc', evidence: ['F5'] },
    ],
    nextBestActions: [{ text: 'Hẹn buổi gặp tiếp để tìm hiểu thêm', evidence: ['F1'] }],
    personalityNotes: [],
  });
}

/** The facts of a KYC note that let a customer of `createKycCustomer` through in discovery. */
export const discoveryFacts = [
  ['Tình trạng hôn nhân', 'Đã kết hôn'],
  ['Số con', '2'],
  ['Nghề nghiệp', 'Bác sĩ'],
] as const;

/**
 * ChatGPT web with no network: `window.open` and the clipboard are recorded in `window.web`.
 * `holdCopy` keeps each copy asked for meanwhile waiting until `settleCopies`.
 */
export async function stubChatGptWeb(page: Page) {
  await page.addInitScript(() => {
    const held: ((copied: boolean) => void)[] = [];
    const web = {
      copied: [] as string[],
      opened: [] as unknown[][],
      failCopy: false,
      breakCopy: false,
      holdCopy: false,
      waiting: () => held.length,
      settleCopies: (copied: boolean) => held.splice(0).forEach((settle) => settle(copied)),
    };
    Object.assign(window, { web });
    window.open = (...args: unknown[]) => {
      web.opened.push(args);
      return null;
    };
    navigator.clipboard.writeText = (text: string) => {
      // A bug of the app, not a refusal: the click fails as a whole.
      if (web.breakCopy) throw new TypeError('broken');
      if (web.failCopy) return Promise.reject(new DOMException('denied', 'NotAllowedError'));
      if (!web.holdCopy) {
        web.copied.push(text);
        return Promise.resolve();
      }
      return new Promise<void>((resolve, reject) =>
        held.push((copied) => {
          if (!copied) return reject(new DOMException('denied', 'NotAllowedError'));
          web.copied.push(text);
          resolve();
        }),
      );
    };
  });
}

interface Web {
  /** Each text copied, in order. */
  copied: string[];
  /** The arguments of each `window.open`. */
  opened: unknown[][];
  /** Every copy is refused, as without the clipboard permission. */
  failCopy: boolean;
  /** Every copy throws, as a bug of the app would. */
  breakCopy: boolean;
  /** Copies asked for while true wait for `settleCopies`. */
  holdCopy: boolean;
  /** How many copies wait. */
  waiting(): number;
  /** Ends every copy waiting: copied, or refused. */
  settleCopies(copied: boolean): void;
}
declare global {
  interface Window {
    web: Web;
  }
}
