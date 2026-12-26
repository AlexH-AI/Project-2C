import { expect, test, type Locator, type Page } from './fixtures';
import {
  addKycNote,
  asExe,
  createKycCustomer,
  discoveryFacts,
  discoveryOutput,
  gotoDemo,
  gotoScreen,
  holdClock,
  periodLayer,
  periodName,
  periodPill,
  pickCustomPeriod,
  pickFirstRm,
  pickPeriodKind,
  pickScope,
  reportFaces,
  scopeMenu,
  scopePill,
  screenSub,
  sticksOut,
  token,
  trackConsoleErrors,
  openLedger,
  panelOf,
  useOpenCode,
} from './support';

// The e2e build pins today to Tuesday 15/09/2026 (playwright.config.ts): September is in progress.
async function openOverview(page: Page) {
  await page.goto('/#/overview');
  return {
    // The line under the name of the screen: the period, the days counted, the scope.
    viewing: screenSub(page),
    kpis: page.getByRole('region', { name: 'Chỉ số của kỳ' }),
  };
}

/** Khách hàng theo nhóm as it is read: the total and its change, then the row of each stage. */
async function stageTable(page: Page) {
  const block = page.getByRole('region', { name: 'Khách hàng theo nhóm' });
  const count = (text: string) => Number(text.replaceAll(',', ''));
  /** `▲ 7` is 7, `▼ 1` is -1, `=` is 0. */
  const moved = (text: string) =>
    count(text.replace('=', '0').replace('▲ ', '').replace('▼ ', '-'));
  const lead = (await block.getByRole('paragraph').first().innerText()).trim();
  const [, total = '', change = ''] = /^([\d,]+)\s+(=|[▲▼] [\d,]+)/.exec(lead) ?? [];
  const rows = [];
  for (const row of (await block.getByRole('row').all()).slice(1)) {
    const cells = (await row.getByRole('cell').allInnerTexts()).map((text) =>
      text.replace(/\s+/g, ' ').trim(),
    );
    const [customers = '', changed = '', ...moves] = cells;
    rows.push({
      stage: (await row.getByRole('rowheader').innerText()).trim(),
      customers: count(customers),
      change: moved(changed),
      moves: moves.filter((move) => move !== ''),
    });
  }
  return { total: count(total), change: moved(change), rows };
}

/** How far the words of each part of `bar` are from the middle of it, in px. */
const offCentre = (bar: Locator) =>
  bar.locator('span').evaluateAll((parts) =>
    parts.map((part) => {
      const range = document.createRange();
      range.selectNodeContents(part);
      const [words, box] = [range.getBoundingClientRect(), part.getBoundingClientRect()];
      return (words.left + words.right - box.left - box.right) / 2;
    }),
  );

/** How far, in whole px, the words of `part` run past its box on the side that does most. */
const wordsPast = (part: Locator) =>
  part.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const [words, box] = [range.getBoundingClientRect(), node.getBoundingClientRect()];
    if (words.width === 0) return 0;
    return Math.round(Math.max(box.left - words.left, words.right - box.right));
  });

test('opens on the current month to date: the lead number beside Điểm nhấn, six KPI, appointments, stages, teams', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const { viewing, kpis } = await openOverview(page);

  await expect(periodName(page)).toHaveText('Tháng 09/2026');
  await expect(viewing).toHaveText('Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ');
  await expect(scopePill(page)).toHaveText('Toàn bộ');
  // A period or scope picked applies at once: no "Lọc" (ADR-0013 appendix 11/11/2026 §5).
  await expect(page.getByRole('button', { name: 'Lọc', exact: true })).toHaveCount(0);
  // The blocks in the order of the mockup (tong-quan.html, G3 đợt c điểm 1). The six KPI have a
  // heading of their own (DR6-187): each is a level 3 under "Chỉ số của kỳ".
  await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveText([
    'Doanh số · Toàn bộ · Tháng 09/2026 MTD',
    'Điểm nhấn',
    'Chỉ số của kỳ',
    'Lịch hẹn',
    'Khách hàng theo nhóm',
    'So sánh team',
  ]);
  await expect(kpis.getByRole('heading', { level: 3 })).toHaveText([
    'Tổng số HĐ',
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
    'Chuyển RF',
    'HĐ nộp',
    'Case size',
  ]);
  // Side by side at 1 280 px: the lead number left of Điểm nhấn, the six KPI in one row.
  const lead = page.getByRole('region', { name: 'Doanh số' });
  const boxes = await Promise.all(
    [lead, page.getByRole('region', { name: 'Điểm nhấn' }), kpis].map((part) => part.boundingBox()),
  );
  expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(boxes[1]!.x);
  expect(boxes[2]!.y).toBeGreaterThanOrEqual(boxes[0]!.y + boxes[0]!.height);
  const tops = await kpis
    .getByRole('region')
    .evaluateAll((tiles) => tiles.map((tile) => Math.round(tile.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  await expect(page.getByRole('region', { name: 'Lịch hẹn · cả tháng' })).toContainText(
    'đã gặp / tổng lịch',
  );
  // Each tile writes how its number is worked out, or what it counts (tong-quan.html #tiles).
  const kpi = (name: string) => kpis.getByRole('region', { name });
  await expect(kpis.getByRole('region')).toHaveCount(6);
  // The lead number: the largest of the screen, its formula, its change against the same days.
  await expect(lead).toContainText(/FYP phát hành [\d.]+ (tr|tỷ) − FYP hủy [\d.]+ /);
  await expect(lead).toContainText('so với 01/08 – 15/08, cùng số ngày của tháng trước');
  const size = (part: Locator) =>
    part
      .getByRole('paragraph')
      .first()
      .evaluate((number) => Number.parseFloat(getComputedStyle(number).fontSize));
  const others = [
    ...(await kpis.getByRole('region').all()),
    page.getByRole('region', { name: 'Lịch hẹn · cả tháng' }),
  ];
  expect(await size(lead)).toBeGreaterThan(Math.max(...(await Promise.all(others.map(size)))));
  await expect(kpi('Tổng số HĐ')).toContainText(/\d+ phát hành − \d+ hủy/);
  await expect(kpi('Tỷ lệ hủy')).toContainText(/\d+ hủy ÷ \d+ phát hành/);
  await expect(kpi('Tỷ lệ chốt')).toContainText(/\d+ HĐ phát hành ÷ \d+ RF/);
  await expect(kpi('Chuyển RF')).toContainText(/từ \d+ buổi đã gặp/);
  await expect(kpi('Chuyển RF')).toContainText('so với 01/08 – 15/08');
  await expect(kpi('HĐ nộp')).toContainText('HĐ có ngày nộp trong kỳ');
  await expect(kpi('Case size')).toContainText(/FYP nộp của \d+ HĐ/);
  // ▲ reads in the ok colour and ▼ in the danger colour (mockup 1a); for Tỷ lệ hủy the other way
  // round: a rise is for the worse (#tiles).
  const tones = await kpis.evaluate((section) => {
    const colour = (token: string) => {
      const probe = document.createElement('i');
      probe.style.color = `var(${token})`;
      section.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const [ok, danger] = [colour('--ok'), colour('--danger')];
    return [...section.querySelectorAll('span')]
      .filter((span) => /^[▲▼]/.test(span.textContent ?? ''))
      .map((span) => {
        const rise = span.textContent![0] === '▲';
        const worse = span.closest('section')?.getAttribute('aria-label') === 'Tỷ lệ hủy';
        return getComputedStyle(span).color === (rise !== worse ? ok : danger);
      });
  });
  expect(tones.length).toBeGreaterThan(0);
  expect(tones).not.toContain(false);
  // Each group line has its own count: the four add up to the total, met first.
  const tile = await appointmentsTile(page);
  expect(tile.lines.reduce((sum, line) => sum + line, 0)).toBe(tile.total);
  expect(tile.lines[0]).toBe(tile.met);
  expect(errors).toEqual([]);
});

/** The appointments tile of the month: "met / total" and the count of each of its four lines. */
async function appointmentsTile(page: Page) {
  const tile = page.getByRole('region', { name: 'Lịch hẹn · cả tháng' });
  await expect(tile.getByRole('listitem')).toHaveCount(4);
  const count = (text: string) => Number(text.replace(/\./g, ''));
  const [met, total] = ((await tile.getByRole('paragraph').first().textContent()) ?? '')
    .split('/')
    .map(count);
  const lines = (await tile.getByRole('listitem').locator('b').allTextContents()).map(count);
  return { met: met!, total: total!, lines };
}

test('a new period applies at once: the line under the name and the numbers change', async ({
  page,
}) => {
  const { viewing, kpis } = await openOverview(page);
  await expect(page.getByRole('region', { name: 'Lịch hẹn · cả tháng' })).toBeVisible();
  const rf = kpis.getByRole('region', { name: 'Chuyển RF' });
  const number = rf.getByRole('paragraph').first();
  await expect(rf).toContainText('so với 01/08 – 15/08');
  await expect(number).toHaveText(/^\d+$/);
  const ofMonth = (await number.textContent()) ?? '';

  // The name of the period opens the kinds; one picked applies while the layer is still open.
  const layer = await periodLayer(page);
  await expect(layer.getByRole('radio', { checked: true })).toHaveText('Tháng');
  await layer.getByRole('radio', { name: 'Năm' }).click();
  await expect(layer).toBeVisible();
  await expect(periodName(page)).toHaveText('Năm 2026');
  await expect(viewing).toHaveText('Năm 2026 · tới hôm nay 15/09 · Toàn bộ');
  await expect(page.getByRole('region', { name: 'Lịch hẹn · cả năm' })).toBeVisible();
  await expect(rf).toContainText('Không so với kỳ trước: chưa có dữ liệu của kỳ đó');
  // Another number, not "—" for none.
  await expect(number).toHaveText(/^\d+$/);
  await expect(number).not.toHaveText(ofMonth);
  // Esc closes the layer, the focus back on the name of the period.
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(periodName(page)).toBeFocused();
});

test('a period whose days before start before the first record is not compared, as on Báo cáo (T-659)', async ({
  page,
}) => {
  const NO_DATA = 'Không so với kỳ trước: chưa có dữ liệu của kỳ đó';
  const { kpis } = await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });
  const tiles = kpis.getByRole('region');
  const changes = page
    .getByRole('main')
    .getByRole('region', { name: /^(Doanh số|Chỉ số của kỳ)$/ })
    .locator('span', { hasText: /^[▲▼=]/ });

  // The month: compared as before, the simulated data being there since before August.
  await expect(tiles).toHaveCount(6);
  await expect(lead).toContainText('so với 01/08 – 15/08');
  await expect(changes).not.toHaveCount(0);

  // The year: the simulated data starts late in 2025, after 01/01/2025.
  await pickPeriodKind(page, 'Năm');
  await expect(lead).toContainText(NO_DATA);
  for (const tile of await tiles.all()) await expect(tile).toContainText(NO_DATA);
  await expect(changes).toHaveCount(0);
  await expect(lead.getByRole('listitem')).toHaveText(['Năm nay', 'Dự kiến (Forecast)']);

  // Báo cáo, opened on that year by a tile, says the same.
  await tiles.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(periodName(page)).toHaveText('Năm 2026');
  await reportFaces(page).getByRole('radio', { name: 'Bản tin' }).click();
  await expect(page.getByRole('main')).toContainText(NO_DATA);
});

test('a KPI tile opens Báo cáo at the period and scope viewed; the sidebar, on the month', async ({
  page,
}) => {
  await openOverview(page);
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await pickFirstRm(page);
  await expect(periodName(page)).toHaveText('Tháng 08/2026');
  const scope = (await scopePill(page).textContent()) ?? '';
  const net = page
    .getByRole('region', { name: 'Chỉ số của kỳ' })
    .getByRole('region', { name: 'Tổng số HĐ' });
  const shown = (await net.getByRole('paragraph').first().textContent()) ?? '';

  // The whole tile is the link (mockup tong-quan.html #tiles): a press in its middle opens it.
  await net.click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(periodName(page)).toHaveText('Tháng 08/2026');
  await expect(scopePill(page)).toHaveText(scope);
  // Arrives straight on Sổ số · Kết quả with Tổng số HĐ highlighted (E3b, bao-cao.html `#arrive`).
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Sổ số');
  await expect(
    page.getByRole('radiogroup', { name: 'Bảng của Sổ số' }).getByRole('radio', { checked: true }),
  ).toHaveText('Kết quả');
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('th[data-highlighted]'),
  ).toHaveText('Tổng số HĐ');
  await expect(
    page
      .getByRole('region', { name: 'Chỉ số của kỳ', exact: true })
      .getByRole('region', { name: 'Tổng số HĐ', exact: true })
      .getByRole('paragraph')
      .first(),
  ).toHaveText(shown);

  // Báo cáo reached from the sidebar opens on Bản tin of the month of today, nothing highlighted.
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await expect(periodName(page)).toHaveText('Tháng 09/2026');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Bản tin');
  await openLedger(page);
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('[data-highlighted]'),
  ).toHaveCount(0);
});

test('‹ › on the pill step one period, and "Hôm nay" comes back to the one of today', async ({
  page,
}) => {
  const { viewing } = await openOverview(page);
  const tile = page.getByRole('region', { name: 'Lịch hẹn · cả tháng' });
  const september = await tile.textContent();

  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(periodName(page)).toHaveText('Tháng 08/2026');
  // A month that ended says so, with no days counted.
  await expect(viewing).toHaveText('Tháng 08/2026 · kỳ đã qua · Toàn bộ');
  await expect(tile).not.toHaveText(september ?? '');

  await periodPill(page).getByRole('button', { name: 'Kỳ sau' }).click();
  await periodPill(page).getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(periodName(page)).toHaveText('Tháng 10/2026');

  // "Hôm nay" goes to the month of today and closes the layer.
  const layer = await periodLayer(page);
  await expect(layer).toContainText('Chọn là số cập nhật ngay');
  await layer.getByRole('button', { name: 'Hôm nay' }).click();
  await expect(layer).toBeHidden();
  await expect(viewing).toHaveText('Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ');
  await expect(tile).toHaveText(september ?? '');
});

test('a press outside closes the period layer and keeps what was picked', async ({ page }) => {
  const { viewing } = await openOverview(page);

  const layer = await periodLayer(page);
  await layer.getByRole('radio', { name: 'Tuần' }).click();
  // An empty place of the screen, which takes no focus: the focus goes back to the name of the
  // period, not to the page.
  await page.getByRole('main').click({ position: { x: 3, y: 3 } });
  await expect(layer).toBeHidden();
  await expect(viewing).toHaveText('Tuần 14/09 – 20/09/2026 · tới hôm nay 15/09 · Toàn bộ');
  await expect(periodName(page)).toBeFocused();

  // The name of the period closes its own layer too, and has the focus after.
  await periodName(page).click();
  await expect(layer).toBeVisible();
  await periodName(page).click();
  await expect(layer).toBeHidden();
  await expect(periodName(page)).toBeFocused();
});

test('the scope is everyone, a team or an RM, as on every screen: a team counts alone, and a tile opens Báo cáo on it', async ({
  page,
}) => {
  const { viewing, kpis } = await openOverview(page);
  const all = await appointmentsTile(page);
  const { total: allCustomers } = await stageTable(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });

  // No "Mọi team" (G3 đợt c điểm 6): a team opens into "Cả team" and its RM.
  await scopePill(page).click();
  const menu = scopeMenu(page);
  await expect(menu.getByRole('menuitemradio', { name: 'Mọi team' })).toHaveCount(0);
  await menu.getByRole('menuitem', { name: /Sao Mai/ }).click();
  await menu.getByRole('menuitemradio', { name: 'Cả team' }).click();
  await expect(menu).toBeHidden();

  await expect(scopePill(page)).toHaveText('Team Sao Mai');
  await expect(viewing).toContainText('· Team Sao Mai');
  await expect(lead.getByRole('heading')).toContainText('Doanh số · Team Sao Mai · Tháng 09/2026');
  const team = await appointmentsTile(page);
  expect(team.total).toBeLessThan(all.total);
  // Customers by stage: those of the team alone.
  const { total: teamCustomers } = await stageTable(page);
  expect(teamCustomers).toBeGreaterThan(0);
  expect(teamCustomers).toBeLessThan(allCustomers);

  // The tile opens Báo cáo on the same team, straight on Sổ số · Kết quả with Tổng số HĐ highlighted.
  const net = kpis.getByRole('region', { name: 'Tổng số HĐ' });
  const shown = (await net.getByRole('paragraph').first().textContent()) ?? '';
  await net.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(scopePill(page)).toHaveText('Team Sao Mai');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Sổ số');
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('th[data-highlighted]'),
  ).toHaveText('Tổng số HĐ');
  await expect(
    page
      .getByRole('region', { name: 'Chỉ số của kỳ', exact: true })
      .getByRole('region', { name: 'Tổng số HĐ', exact: true })
      .getByRole('paragraph')
      .first(),
  ).toHaveText(shown);

  // An RM: named in the line and by the lead number, counted alone.
  await gotoScreen(page, '/#/overview');
  await pickFirstRm(page);
  await expect(viewing).toContainText('· RM ');
  await expect(lead.getByRole('heading')).toContainText(/^Doanh số · RM .+ · Tháng 09\/2026/);
  expect((await appointmentsTile(page)).total).toBeLessThan(team.total);
});

// D8a (mockup #highlights; spec Phase 6 §8, the table of rules and its column "Bấm tới").
test('"+ Lịch hẹn" books from the toolbar; Điểm nhấn: luật 2 opens Lịch hẹn on "Chưa ghi kết quả", luật 3 the list of Forecast', async ({
  page,
}) => {
  await openOverview(page);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  // The seed leaves no session without its outcome: one is booked for 10/09, a day gone by, with
  // the button of the toolbar, which opens the booking dialog on Lịch hẹn.
  await page.getByRole('banner').getByRole('button', { name: '+ Lịch hẹn' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch hẹn');
  const dialog = page.getByRole('dialog', { name: 'Lịch hẹn mới' });
  await dialog.getByRole('textbox', { name: /^Khách hàng/ }).fill('K-');
  await dialog.getByRole('list', { name: 'KH khớp' }).getByRole('button').first().click();
  await dialog.getByRole('textbox', { name: /^Ngày/ }).fill('10/9');
  await dialog.getByRole('combobox', { name: /^Trigger/ }).selectOption({ label: 'Khác' });
  await dialog.getByRole('button', { name: 'Tạo lịch hẹn' }).click();
  await expect(dialog).toHaveCount(0);
  await nav.getByRole('link', { name: 'Tổng quan' }).click();

  const card = page.getByRole('region', { name: 'Điểm nhấn' });
  const sentences = card.getByRole('link');
  await expect(sentences).not.toHaveCount(0);
  expect(await sentences.count()).toBeLessThanOrEqual(4);

  // Luật 2 says the count of the tile "Lịch hẹn", and opens the list of them for the same month.
  const tile = await appointmentsTile(page);
  const unrecorded = sentences.filter({ hasText: 'buổi hẹn đã qua chưa ghi kết quả' });
  expect(tile.lines[2]).toBe(1);
  await expect(unrecorded).toContainText('1 buổi hẹn đã qua chưa ghi kết quả');
  await unrecorded.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch hẹn');
  const list = page.getByRole('region', { name: 'Danh sách lịch hẹn' });
  await expect(list).toContainText('Đang lọc: Chưa ghi kết quả');
  await expect(
    page
      .getByRole('main')
      .getByText(/ · 1 chưa ghi kết quả$/)
      .first(),
  ).toBeVisible();
  // The one row of the group, of the many of the month.
  await expect(list.getByRole('row').locator('td:nth-child(7)')).toHaveText(['Chưa ghi kết quả']);
  // "Bỏ lọc" lists every group again; a later visit from the sidebar has no filter.
  await list.getByRole('button', { name: 'Bỏ lọc' }).click();
  await expect(list.getByText('Đang lọc')).toHaveCount(0);
  await expect(list.getByRole('row').locator('td:nth-child(7)')).not.toHaveCount(1);
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await nav.getByRole('link', { name: 'Lịch hẹn' }).click();
  await expect(list).toBeVisible();
  await expect(list.getByText('Đang lọc')).toHaveCount(0);

  // Luật 3: Forecast on its week, the list of lịch thiếu case size open with that count.
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  const missing = sentences.filter({ hasText: 'thiếu case size' });
  const count = Number.parseInt((await missing.innerText()).trim(), 10);
  await missing.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forecast');
  await expect(page.getByRole('radio', { name: 'Tuần này' })).toBeChecked();
  await expect(
    page.getByRole('dialog', { name: 'Lịch thiếu case size' }).getByRole('listitem'),
  ).toHaveCount(count);
});

test('Điểm nhấn keeps its place with one line when no rule matches', async ({ page }) => {
  await openOverview(page);
  const card = page.getByRole('region', { name: 'Điểm nhấn' });

  // A range long before the data: nothing to say.
  await pickCustomPeriod(page, '01/01/2000', '10/01/2000');
  await expect(card).toContainText('Kỳ này không có điểm nào cần lưu ý');
  await expect(card.getByRole('link')).toHaveCount(0);
  // Its mark is the check of the mockup (`#i-check`), not the (i) of a note.
  await expect(card.locator('svg path')).toHaveAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
  await expect(page.getByRole('region', { name: 'Doanh số' })).toContainText('kỳ đã qua');
});

test('a period without appointments shows "0 / 0" and "chưa có lịch" under its empty bar', async ({
  page,
}) => {
  await openOverview(page);

  await pickCustomPeriod(page, '01/01/2000', '10/01/2000');

  const tile = page.getByRole('region', { name: 'Lịch hẹn · cả khoảng' });
  await expect(tile).toContainText('0 / 0');
  // Mockup tong-quan.html `#blocks`: the bar stays, empty, and the words go under it.
  const bar = await tile.locator('div[aria-hidden="true"]').boundingBox();
  const words = await tile.getByText('chưa có lịch', { exact: true }).boundingBox();
  expect(bar!.height).toBeGreaterThan(0);
  expect(words!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height);
});

// Review notes, DS-76 (T-638): Lịch hẹn and Khách hàng theo nhóm in the shell of mockup
// tong-quan.html `#blocks`, their numbers and rules as they were.
test('Lịch hẹn and Khách hàng theo nhóm as the mockup draws them: card titles, a bar in parts each, in line', async ({
  page,
}) => {
  await openOverview(page);
  const booked = page.getByRole('region', { name: 'Lịch hẹn · cả tháng' });
  const block = page.getByRole('region', { name: 'Khách hàng theo nhóm' });

  // A title in the colour of the text of a card, bold, not in the gold of a heading.
  const text = await colour(page, '--text');
  for (const part of [booked, block]) {
    const title = part.getByRole('heading', { level: 2 });
    await expect(title).toHaveCSS('color', text);
    await expect(title).toHaveCSS('font-weight', '600');
  }
  // "Lịch hẹn" alone is the title; the span of the period is the smaller grey word beside it.
  const title = booked.getByRole('heading', { level: 2 });
  await expect(title).toHaveText('Lịch hẹn');
  const span = booked.getByText('cả tháng', { exact: true });
  await expect(span).toHaveCSS('color', await colour(page, '--text-3'));
  const size = (part: Locator) =>
    part.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
  expect(await size(span)).toBeLessThan(await size(title));

  // The bar in parts, 2 px of its own track drawn between each two.
  const bar = booked.locator('div[aria-hidden="true"]');
  const gaps = await bar.locator('span').evaluateAll((parts) => {
    const boxes = parts.map((part) => part.getBoundingClientRect());
    return boxes.slice(1).map((box, index) => box.left - boxes[index]!.right);
  });
  expect(gaps.length).toBeGreaterThan(0);
  for (const gap of gaps) expect(gap).toBeCloseTo(2, 1);
  // The key of each line, a square filled with its colour: "Dự kiến" too.
  const keys = booked.getByRole('listitem').locator('i');
  await expect(keys).toHaveCount(4);
  for (const key of await keys.all()) await expect(key).toHaveCSS('border-radius', '0px');
  await expect(keys.last()).toHaveCSS('background-color', await colour(page, '--info'));

  // The bar of the stages in parts too, each in the colour of its stage; the two bars start in line.
  const stages = block.locator('[data-slot="stage-bar"]');
  await expect(stages.locator('span')).toHaveCount(4);
  for (const [index, stage] of ['--n4', '--n3', '--n2', '--n1'].entries()) {
    await expect(stages.locator('span').nth(index)).toHaveCSS(
      'background-color',
      await colour(page, stage),
    );
  }
  const top = async (part: Locator) => (await part.boundingBox())!.y;
  for (const width of [1100, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await top(stages), `at ${width}`).toBeCloseTo(await top(bar), 0);
  }
});

// Review notes, DS-110 (T-655): every card of Tổng quan has the one head of mockup tong-quan.html
// (`.card-head`), as Lịch hẹn above.
test('Điểm nhấn and So sánh team have the head of Lịch hẹn: its title, its small grey words', async ({
  page,
}) => {
  await openOverview(page);
  const look = (part: Locator) =>
    part.evaluate((node) => {
      const { fontSize, fontWeight, color } = getComputedStyle(node);
      return { fontSize, fontWeight, color };
    });
  const booked = page.getByRole('region', { name: 'Lịch hẹn · cả tháng' });
  const title = await look(booked.getByRole('heading', { level: 2 }));
  const note = await look(booked.getByText('cả tháng', { exact: true }));

  for (const [name, ...notes] of [
    ['Điểm nhấn', 'app viết từ số của kỳ, theo luật'],
    ['So sánh team', '01/09 – 15/09/2026 (MTD)', 'bấm một team để xem RM'],
  ] as const) {
    const card = page.getByRole('region', { name });
    expect.soft(await look(card.getByRole('heading', { level: 2 })), name).toEqual(title);
    for (const words of notes) {
      expect.soft(await look(card.getByText(words, { exact: true })), words).toEqual(note);
    }
  }
});

// T-699 (Owner 26/12/2026): the open customers and their change, a bar with the share of each stage
// on its part, a row for each stage with the moves up from it.
test('customers by stage: the total is its four rows, the shares stand on the bar, the moves up are named', async ({
  page,
}) => {
  await openOverview(page);
  const block = page.getByRole('region', { name: 'Khách hàng theo nhóm' });
  await expect(block).toContainText('ảnh chụp cuối ngày 15/09/2026 (hôm nay)');
  await expect(block).toContainText('so với cuối ngày 31/08');
  await expect(block).toContainText('khách hàng đang mở');
  // Nothing to press: no stage is hidden any more.
  await expect(block.getByRole('button')).toHaveCount(0);

  const { total, change, rows } = await stageTable(page);
  expect(total).toBeGreaterThan(0);
  expect(rows.map((row) => row.stage)).toEqual(['N4', 'N3', 'N2', 'N1']);
  expect(rows.reduce((sum, row) => sum + row.customers, 0)).toBe(total);
  expect(rows.reduce((sum, row) => sum + row.change, 0)).toBe(change);
  // Every move up by name, a 0 too; N4 → N1, of which there is none, has no place.
  expect(rows.map((row) => row.moves.map((move) => move.replace(/ [\d,]+$/, '')))).toEqual([
    ['→ N3', '→ N2'],
    ['→ N2', '→ N1'],
    ['→ N1'],
    [],
  ]);

  // The share of each stage in the total, in the middle of its part.
  const bar = block.locator('[data-slot="stage-bar"]');
  const shares = rows.map((row) => `${Math.round((row.customers / total) * 1000) / 10}%`);
  await expect(bar.locator('span')).toHaveText(shares);
  await expect(bar).toHaveAccessibleName(
    `Tỷ trọng: ${rows.map((row, index) => `${row.stage} ${shares[index]}`).join(' · ')}`,
  );
  for (const off of await offCentre(bar)) expect(Math.abs(off)).toBeLessThan(1);

  // Another period: against the day before it, the year when it is another one.
  await pickPeriodKind(page, 'Năm');
  await expect(block).toContainText('so với cuối ngày 31/12/2025');
  const year = await stageTable(page);
  expect(year.total).toBe(total);
  expect(year.rows.reduce((sum, row) => sum + row.change, 0)).toBe(year.change);
});

test('a period over is compared with the whole period before; one not started has "—", its appointments still counted', async ({
  page,
}) => {
  const { viewing, kpis } = await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });

  // Over (C03): the flag, and every number against the whole month before.
  await page.getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(lead.getByRole('heading')).toHaveText(
    'Doanh số · Toàn bộ · Tháng 08/2026 kỳ đã qua',
  );
  await expect(lead).toContainText('so với cả Tháng 07/2026');
  await expect(kpis.getByRole('region', { name: 'Chuyển RF' })).toContainText(
    'so với cả Tháng 07/2026',
  );
  // No sentence about what is ahead (luật 3, 5).
  const card = page.getByRole('region', { name: 'Điểm nhấn' });
  await expect(card.getByRole('link')).not.toHaveCount(0);
  await expect(card).not.toContainText('thiếu case size');
  await expect(card).not.toContainText('dự kiến');

  // Not started: "—", what to do, and the way back to the period of today.
  await page.getByRole('button', { name: 'Kỳ sau' }).click();
  await page.getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(lead.getByRole('heading')).toHaveText(
    'Doanh số · Toàn bộ · Tháng 10/2026 chưa bắt đầu',
  );
  await expect(lead.getByRole('paragraph').first()).toHaveText('—');
  await expect(lead).toContainText('Tháng 10/2026 bắt đầu từ 01/10/2026.');
  await expect(card).toContainText('Kỳ chưa bắt đầu');
  await expect(card.getByRole('link')).toHaveCount(0);
  for (const tile of await kpis.getByRole('region').all()) {
    await expect(tile.getByRole('paragraph').first()).toHaveText('—');
  }
  // The appointments booked in it still count, all of them "Dự kiến".
  const booked = page.getByRole('region', { name: 'Lịch hẹn · cả tháng' });
  const planned = Number(await booked.getByRole('listitem').last().locator('b').textContent());
  expect(planned).toBeGreaterThan(0);
  await expect(booked).toContainText(`0 / ${planned}`);

  const block = page.getByRole('region', { name: 'Khách hàng theo nhóm' });
  await expect(block.getByRole('cell', { name: '—', exact: true })).toHaveCount(8);
  await expect(block.locator('[data-slot="stage-bar"] span')).toHaveCount(0);
  // Its head says so, and so does the line under its table (tong-quan.html `#blocks`).
  await expect(block.getByText('kỳ chưa bắt đầu', { exact: true })).toBeVisible();
  await expect(
    block.getByText('Kỳ chưa bắt đầu: chưa có ảnh chụp nào.', { exact: true }),
  ).toBeVisible();

  // The button goes with its press: the focus is handed to the heading of the lead number.
  await lead.getByRole('button', { name: 'Về kỳ đang chạy' }).press('Enter');
  await expect(viewing).toHaveText('Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ');
  await expect(lead.getByRole('heading')).toBeFocused();
});

test('customers by stage hold their figures at the narrowest window and at 1 280 px, four digits and a small stage too', async ({
  page,
}) => {
  await openOverview(page);
  const block = page.getByRole('region', { name: 'Khách hàng theo nhóm' });
  const bar = block.locator('[data-slot="stage-bar"]');
  const held = async (when: string) => {
    for (const width of [1100, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      const at = `${when} at ${width}`;
      expect(await sticksOut(block), at).toEqual([]);
      // Each figure in its cell, clear of the one before it, and each share in its part.
      for (const part of [
        ...(await block.locator('th, td').all()),
        ...(await bar.locator('span').all()),
      ]) {
        expect(await wordsPast(part), `${at}: ${await part.textContent()}`).toBeLessThanOrEqual(0);
      }
    }
  };
  await held('the figures of the demo');
  // 1 000 customers and more, a year of moves, and a stage of one customer in a thousand: only the
  // texts and the size of a part are changed, to measure the block.
  await block.locator('td').evaluateAll((cells) => {
    for (const cell of cells) {
      const figure = cell.querySelector('b') ?? cell;
      if (/\d/.test(figure.textContent ?? '')) {
        figure.textContent = (figure.textContent ?? '').replace(/[\d,]+$/, '1,204');
      }
    }
  });
  await bar.locator('span').evaluateAll((parts) => {
    parts.forEach((part, index) => {
      (part as HTMLElement).style.flex = index === 3 ? '1' : '333';
      if (index === 3) part.textContent = '0.1%';
    });
  });
  await held('four digits and a stage of 0.1%');
});

test('customers by stage in English hold their words at the narrowest window', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await gotoDemo(page, 'USD', '#/overview');
  const block = page.getByRole('region', { name: 'Customers by stage' });
  await expect(block.getByRole('columnheader')).toHaveText([
    'Stage',
    'Customers',
    'Change',
    'Moved up in the period',
  ]);
  await expect(block).toContainText('vs. the end of 31/08');
  expect(await sticksOut(block)).toEqual([]);
  for (const part of await block.locator('th, td').all()) {
    expect(await wordsPast(part), await part.innerText()).toBeLessThanOrEqual(0);
  }
});

/**
 * An amount in the compact form (`formatAmountCompact`): `1.2 tỷ`, `950 tr`, `0 VNĐ`, `-1,2 tr`,
 * `500K`. A loss has the minus `-`, not the `−` of a change; a unit of one letter has no space.
 */
const AMOUNT = '-?[\\d,.]+(?:K| (?:tr|tỷ|VNĐ))';

// Review notes, T-625: what the cases of the cumulative line read its numbers by.
test('an amount in the compact form is read with its minus and its unit', () => {
  const whole = new RegExp(`^${AMOUNT}$`);
  for (const amount of ['1.2 tỷ', '950 tr', '0 VNĐ', '-1,2 tr', '500K']) {
    expect(amount).toMatch(whole);
  }
  expect('−1,2 tr').not.toMatch(whole);
});

// D8b (mockup #hero; spec Phase 6 §8, ý 14 and G3 đợt c điểm 2, 3).
test('the cumulative line of Doanh số: three lines for the month in progress, none expected once over, no line for a day', async ({
  page,
}) => {
  await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });
  const line = lead.getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });

  await expect(line).toHaveAccessibleName(
    'Doanh số cộng dồn theo ngày: Tháng này, phần dự kiến, Tháng trước',
  );
  await expect(line.locator('svg')).toHaveCount(1);
  await expect(lead.getByRole('listitem')).toHaveText([
    'Tháng này',
    'Dự kiến (Forecast)',
    'Tháng trước',
  ]);
  // The last number of each line, the end of what is expected among them, for a keyboard and a
  // screen reader (review notes, T-588).
  await expect(line).toHaveAccessibleDescription(
    new RegExp(`^Tháng này · ${AMOUNT}, Dự kiến cuối tháng · ${AMOUNT}, Tháng trước · ${AMOUNT}$`),
  );
  await expect(line.locator('svg text', { hasText: 'Dự kiến cuối tháng' })).toHaveCount(1);
  // The change is a pill of its own beside the sentence.
  await expect(lead.locator('span', { hasText: /^[▲▼=]/ })).toHaveCSS('display', 'inline-flex');

  // A year: what is expected ends with the running month. Its last point is on no day the axis
  // labels (the 15th of each month), and is drawn with its label all the same, inside the chart.
  const kinds = await periodLayer(page);
  await kinds.getByRole('radio', { name: 'Năm' }).click();
  await expect(line).toHaveAccessibleName('Doanh số cộng dồn theo ngày: Năm nay, phần dự kiến');
  const yearPin = line.locator('svg text', { hasText: 'Dự kiến hết tháng 09/2026' });
  await expect(yearPin).toHaveCount(1);
  await expect
    .poll(async () => {
      const [pin, chart] = await Promise.all([yearPin.boundingBox(), line.boundingBox()]);
      return pin!.x >= chart!.x && pin!.x + pin!.width <= chart!.x + chart!.width;
    })
    .toBe(true);
  await kinds.getByRole('radio', { name: 'Tháng' }).click();
  await page.keyboard.press('Escape');
  await expect(periodName(page)).toHaveText('Tháng 09/2026');

  // August is over: by name against July, nothing expected.
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(line).toHaveAccessibleName(
    'Doanh số cộng dồn theo ngày: Tháng 08/2026, Tháng 07/2026',
  );
  await expect(lead.getByRole('listitem')).toHaveText(['Tháng 08/2026', 'Tháng 07/2026']);
  await expect(line.locator('svg text', { hasText: 'Dự kiến' })).toHaveCount(0);
  // A period over has its numbers described too: the number July ended on is nowhere else.
  await expect(line).toHaveAccessibleDescription(
    new RegExp(`^Tháng 08/2026 · ${AMOUNT}, Tháng 07/2026 · ${AMOUNT}$`),
  );

  // A day is one point: a sentence in place of the line.
  const layer = await periodLayer(page);
  await layer.getByRole('radio', { name: 'Ngày' }).click();
  await page.keyboard.press('Escape');
  await expect(line).toHaveCount(0);
  await expect(lead).toContainText('Kỳ Ngày chỉ có một điểm nên không vẽ đường lũy kế.');
});

// Review notes, T-588: a Tùy chọn of one day is one point, as a Ngày is.
test('a Tùy chọn of one day says it has no cumulative line, as a Ngày does', async ({ page }) => {
  await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });
  const line = lead.getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
  await expect(line.locator('svg')).toHaveCount(1);

  await pickCustomPeriod(page, '10/09/2026', '10/09/2026');
  await expect(line).toHaveCount(0);
  await expect(lead).toContainText('Kỳ chỉ có một ngày nên không vẽ đường lũy kế.');
});

// Review notes, T-588: with no Doanh số the axis of amounts marks 0 and 1 still; 1 VNĐ is no number.
test('the cumulative line of a period with no Doanh số writes only the mark 0', async ({
  page,
}) => {
  await openOverview(page);
  const line = page
    .getByRole('region', { name: 'Doanh số' })
    .getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });

  await pickCustomPeriod(page, '01/03/2000', '20/03/2000');
  await expect(line).toHaveAccessibleName('Doanh số cộng dồn theo ngày: 01/03 – 20/03/2000');
  const marks = line.locator('svg text', { hasText: /VNĐ$/ });
  await expect(marks).toHaveText(['0 VNĐ']);
  // A Tùy chọn has its number described too.
  await expect(line).toHaveAccessibleDescription('01/03 – 20/03/2000 · 0 VNĐ');
});

/** Hears the moves a script starts (`Element.animate`), by the name of the box that moves. */
async function hearScriptMoves(page: Page) {
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    const heard: unknown[] = [];
    (window as { p2cMoves?: unknown[] }).p2cMoves = heard;
    Element.prototype.animate = function (this: Element, keyframes, options) {
      const timing = typeof options === 'object' ? options : { duration: options };
      heard.push({
        label: this.getAttribute('aria-label'),
        keyframes,
        duration: timing?.duration,
        easing: timing?.easing,
      });
      return animate.call(this, keyframes, options);
    };
  });
  return () => page.evaluate(() => (window as { p2cMoves?: unknown[] }).p2cMoves);
}

// Mockup chuyen-dong.html `#where`, Tổng quan: on another period the cumulative line is drawn again
// and fades in over 400 ms; under "Giảm chuyển động" nothing moves (ADR-0013 appendix 14/11/2026
// §7). No move of ECharts' own: the line, the dot of today and the label of what is expected stand
// where they stay from the first frame (review notes, T-588).
for (const motion of ['reduce', 'no-preference'] as const) {
  test(`the cumulative line is drawn whole at once, fading in only with motion on (${motion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await openOverview(page);
    const lead = page.getByRole('region', { name: 'Doanh số' });
    const line = lead.getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
    const pill = periodPill(page);
    await pill.getByRole('button', { name: 'Kỳ trước' }).click();
    await expect(line).toHaveAccessibleName(/Tháng 08\/2026/);
    const moves = await hearScriptMoves(page);
    await holdClock(page);

    await pill.getByRole('button', { name: 'Kỳ sau' }).click();
    await expect(line).toHaveAccessibleName(/Tháng này/);
    const svg = line.locator('svg');
    await expect(svg.locator('text', { hasText: 'Dự kiến cuối tháng' })).toHaveCount(1);
    const drawn = await svg.evaluate((node) => node.outerHTML);
    await page.clock.runFor(2_000);
    expect(await svg.evaluate((node) => node.outerHTML)).toBe(drawn);

    const label = await line.getAttribute('aria-label');
    expect(await moves()).toEqual(
      motion === 'reduce'
        ? []
        : [
            {
              label,
              keyframes: { opacity: [0, 1] },
              duration: 400,
              easing: (await token(page, '--ease-out')).trim(),
            },
          ],
    );
  });
}

/**
 * Before the app opens: hears each fade a script starts on the cumulative line (`Element.animate`).
 * What it returns reads the state of each, in order: `running`, `finished`, `idle` once ended early.
 */
async function hearLineFades(page: Page) {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    const fades: Animation[] = [];
    (window as { p2cFades?: Animation[] }).p2cFades = fades;
    Element.prototype.animate = function (this: Element, keyframes, options) {
      const move = animate.call(this, keyframes, options);
      if (this.getAttribute('aria-label')?.startsWith('Doanh số cộng dồn')) fades.push(move);
      return move;
    };
  });
  return () =>
    page.evaluate(() =>
      (window as { p2cFades?: Animation[] }).p2cFades!.map((fade) => fade.playState),
    );
}

// Review notes, T-625: mockup chuyen-dong.html `#where` fades the line in when the period or the
// scope changes ("Đổi góc nhìn, đổi kỳ"); the app opens on a screen there whole ("Luật của Hiện"),
// and a screen entered has its cards rise, the line with its card. Ngày → Tháng draws the line anew:
// a change all the same.
test('the cumulative line fades in for another period or scope, not as the app opens or the screen is entered', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const fades = await hearLineFades(page);
  await openOverview(page);
  const line = page
    .getByRole('region', { name: 'Doanh số' })
    .getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
  await expect(line.locator('svg')).toHaveCount(1);
  expect(await fades()).toEqual([]);

  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Khách hàng' }).click();
  await expect(line).toHaveCount(0);
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(line.locator('svg')).toHaveCount(1);
  expect(await fades()).toEqual([]);

  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(line).toHaveAccessibleName(/Tháng 08\/2026/);
  await expect.poll(fades).toHaveLength(1);
  await pickPeriodKind(page, 'Ngày');
  await expect(line).toHaveCount(0);
  await pickPeriodKind(page, 'Tháng');
  await expect(line).toHaveAccessibleName(/Tháng 08\/2026/);
  await expect.poll(fades).toHaveLength(2);
  await pickScope(page, { team: 'Bình Minh' });
  await expect.poll(fades).toHaveLength(3);
});

// Review notes, T-625: changed again while it fades in, the line ends the fade under way.
test('the cumulative line changed again as it fades in runs its last fade only', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const fades = await hearLineFades(page);
  await openOverview(page);
  const line = page
    .getByRole('region', { name: 'Doanh số' })
    .getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
  await expect(line.locator('svg')).toHaveCount(1);
  // A fade that lasts: the first still runs when the second starts, however slow the machine.
  await page.addStyleTag({ content: '[role="img"] { --t-3: 60s; }' });

  const previous = periodPill(page).getByRole('button', { name: 'Kỳ trước' });
  await previous.click();
  await expect(line).toHaveAccessibleName(/Tháng 08\/2026/);
  await previous.click();
  await expect(line).toHaveAccessibleName(/Tháng 07\/2026/);
  expect(await fades()).toEqual(['idle', 'running']);
});

/**
 * Sets the fade under way of the cumulative line (heard by `hearLineFades`) halfway through its
 * time: what it is then, in ms, which the fade, going on, never goes back under.
 */
const halfwayFade = (page: Page) =>
  page.evaluate(() => {
    const fades = (window as { p2cFades?: Animation[] }).p2cFades!;
    const fade = fades.find((one) => one.playState === 'running')!;
    const half = Number(fade.effect!.getTiming().duration) / 2;
    fade.currentTime = half;
    return half;
  });

/** Where the fade under way of the cumulative line is in its time, in ms. */
const fadeTime = (page: Page) =>
  page.evaluate(() => {
    const fades = (window as { p2cFades?: Animation[] }).p2cFades!;
    return Number(fades.find((one) => one.playState === 'running')!.currentTime);
  });

/** The svg the cumulative line is drawn in now: once it leaves the page, the line was drawn again. */
async function drawnLine(line: Locator) {
  const drawn = (await line.locator('svg').elementHandle())!;
  return () => drawn.evaluate((node) => !node.isConnected);
}

// Review notes, T-637: the month viewed, picked again in the panel as the line fades in, draws the
// line again for the period it fades in for: the fade under way goes on, none starts anew (#1862).
test('the cumulative line drawn again for the period it fades in for keeps its fade', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const fades = await hearLineFades(page);
  await openOverview(page);
  const line = page
    .getByRole('region', { name: 'Doanh số' })
    .getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
  await expect(line.locator('svg')).toHaveCount(1);
  // A fade that lasts: it still runs as the month is picked again, however slow the machine.
  await page.addStyleTag({ content: '[role="img"] { --t-3: 60s; }' });

  await pickPeriodKind(page, 'Tuần');
  await expect(line).toHaveAccessibleName(/Tuần này/);
  await pickPeriodKind(page, 'Tháng');
  await expect(line).toHaveAccessibleName(/Tháng này/);
  await expect.poll(fades).toEqual(['idle', 'running']);
  // Halfway, so that one started again from 0, by a new fade or by this one, would show.
  const half = await halfwayFade(page);

  const redrawn = await drawnLine(line);
  const picker = await periodLayer(page);
  await picker
    .getByRole('group', { name: '2026' })
    .getByRole('button', { name: 'Tháng 9', exact: true })
    .click();
  await expect(picker).toBeHidden();
  await expect.poll(redrawn).toBe(true);
  expect(await fades()).toEqual(['idle', 'running']);
  expect(await fadeTime(page)).toBeGreaterThanOrEqual(half);
});

// Review notes, T-637 and T-625: a write (an AI analysis run in the background ends) draws the line
// again for the same period and scope: as it fades in, the fade goes on; once over, none starts.
for (const when of ['as it fades in', 'once it has faded in'] as const) {
  test(`a write keeps the cumulative line as it is, ${when}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const fades = await hearLineFades(page);
    await asExe(page);
    const name = 'Tú Ghi Khi Rõ Dần';
    await createKycCustomer(page, name);
    await addKycNote(page, name, discoveryFacts);
    await useOpenCode(page);
    await page.evaluate((good) => {
      window.exe.aiContent = good;
      window.exe.holdAi();
    }, discoveryOutput());
    await panelOf(page).getByRole('button', { name: 'Phân tích', exact: true }).click();

    await page
      .getByRole('navigation', { name: 'Điều hướng chính' })
      .getByRole('link', { name: 'Tổng quan' })
      .click();
    const line = page
      .getByRole('region', { name: 'Doanh số' })
      .getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
    await expect(line.locator('svg')).toHaveCount(1);
    if (when === 'as it fades in') {
      await page.addStyleTag({ content: '[role="img"] { --t-3: 60s; }' });
    }
    await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
    await expect(line).toHaveAccessibleName(/Tháng 08\/2026/);
    const fade = when === 'as it fades in' ? 'running' : 'finished';
    await expect.poll(fades).toEqual([fade]);
    // Halfway, so that one started again from 0, by a new fade or by this one, would show.
    const half = when === 'as it fades in' ? await halfwayFade(page) : 0;

    const redrawn = await drawnLine(line);
    await page.evaluate(() => window.exe.releaseAi());
    await expect.poll(redrawn).toBe(true);
    // The fade of the period alone; as it fades in, still under way, not gone back.
    expect(await fades()).toEqual([when === 'as it fades in' ? 'running' : expect.any(String)]);
    if (when === 'as it fades in') expect(await fadeTime(page)).toBeGreaterThanOrEqual(half);
  });
}

// Review notes, T-625: the number of the day follows the pointer with no delay (mockup `#where`,
// "Rê chuột"; ADR-0013 appendix 14/11/2026 §7). ECharts slides a tooltip shown again to its new
// place over 0.4 s unless told not to, a CSS transition "Giảm chuyển động" does not stop.
for (const motion of ['reduce', 'no-preference'] as const) {
  test(`the number of the day of the cumulative line moves with the pointer at once (${motion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await openOverview(page);
    const line = page
      .getByRole('region', { name: 'Doanh số' })
      .getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ });
    await expect(line.locator('svg')).toHaveCount(1);
    // The tooltip of ECharts, beside the box that draws the svg.
    const tip = line.locator(':scope > div:not(:has(svg))');
    const box = (await line.boundingBox())!;
    for (const at of [0.3, 0.6]) {
      await page.mouse.move(box.x + box.width * at, box.y + box.height / 2);
      await expect(tip).toBeVisible();
    }
    await expect(tip).toHaveCSS('transition-duration', '0s');
  });
}

const LINE = 'Doanh số cộng dồn theo ngày';

/**
 * The chart reads its colours from the style of its box: failing that read for the cumulative line
 * makes its drawing throw, until the test sets `p2cChartFixed`.
 */
async function breakLine(page: Page) {
  await page.addInitScript((label) => {
    const read = window.getComputedStyle;
    window.getComputedStyle = function (element: Element, pseudo?: string | null) {
      const fixed = (window as { p2cChartFixed?: boolean }).p2cChartFixed;
      if (!fixed && element.getAttribute('aria-label')?.startsWith(label)) {
        throw new Error('e2e: chart draw failure');
      }
      return read.call(window, element, pseudo);
    };
  }, LINE);
}

// D8b (mockup #states "Lỗi trong một thẻ"; components.html 10).
test('a chart that fails to draw says so in its card alone; Thử lại draws it again', async ({
  page,
}) => {
  await breakLine(page);
  await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });

  const alert = page.getByRole('alert');
  await expect(alert).toHaveCount(1);
  await expect(lead.getByRole('alert')).toContainText('Không vẽ được biểu đồ');
  await expect(alert).toContainText('Các thẻ khác của màn vẫn dùng được.');
  // The rest of the screen stays: the lead number, the stages, the table of the teams.
  await expect(lead.getByRole('heading')).toBeVisible();
  expect((await stageTable(page)).rows).toHaveLength(4);
  await expect(page.getByRole('table', { name: 'So sánh team' })).toBeVisible();

  await page.evaluate(() => ((window as { p2cChartFixed?: boolean }).p2cChartFixed = true));
  await alert.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(lead.getByRole('img', { name: LINE }).locator('svg')).toHaveCount(1);
});

// Another scope draws a chart that failed again, as it does a whole screen that failed.
test('a chart that failed draws again when another scope is picked', async ({ page }) => {
  await breakLine(page);
  await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });
  await expect(lead.getByRole('alert')).toContainText('Không vẽ được biểu đồ');

  await page.evaluate(() => ((window as { p2cChartFixed?: boolean }).p2cChartFixed = true));
  await pickScope(page, { team: 'Sao Mai' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(lead.getByRole('img', { name: LINE }).locator('svg')).toHaveCount(1);
});

// Review notes, T-588: what the cumulative line is drawn from is worked out inside its card, so a
// failure there says so in that card, as one in drawing it does. The days of a month that its axis
// labels (`MONTH_DAYS` of cumulative-chart.ts) are looked up by that chart alone: the lookup fails
// until the test sets `p2cOptionFixed`.
test('a cumulative line that cannot be worked out says so in its card alone; Thử lại draws it', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const includes = Array.prototype.includes;
    Array.prototype.includes = function (this: unknown[], ...args: [unknown, number?]) {
      const fixed = (window as { p2cOptionFixed?: boolean }).p2cOptionFixed;
      const monthDays = this.length === 7 && this[0] === 1 && this[1] === 5 && this[6] === 30;
      if (!fixed && monthDays) throw new Error('e2e: chart option failure');
      return includes.apply(this, args);
    };
  });
  await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });

  const alert = page.getByRole('alert');
  await expect(alert).toHaveCount(1);
  await expect(lead.getByRole('alert')).toContainText('Không vẽ được biểu đồ');
  await expect(alert).toContainText('Các thẻ khác của màn vẫn dùng được.');
  // The lead number, the stages and the table stay.
  await expect(lead.getByRole('heading')).toBeVisible();
  expect((await stageTable(page)).rows).toHaveLength(4);
  await expect(page.getByRole('table', { name: 'So sánh team' })).toBeVisible();

  await page.evaluate(() => ((window as { p2cOptionFixed?: boolean }).p2cOptionFixed = true));
  await alert.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(
    lead.getByRole('img', { name: /^Doanh số cộng dồn theo ngày/ }).locator('svg'),
  ).toHaveCount(1);
});

/**
 * Opens Tổng quan failing as it renders, until the test sets `p2cRenderFixed`. The screen writes
 * its dates with `padStart`, which the app shell never calls: breaking it while the hash is
 * `#/overview` makes this screen alone throw (as forecast.spec.ts). Opened from another screen:
 * the data is read at startup, under another hash.
 */
async function openFailingOverview(page: Page) {
  await page.addInitScript(() => {
    const pad = String.prototype.padStart;
    String.prototype.padStart = function (this: string, ...args: Parameters<typeof pad>) {
      const fixed = (window as { p2cRenderFixed?: boolean }).p2cRenderFixed;
      if (location.hash === '#/overview' && !fixed) throw new Error('e2e: overview render failure');
      return pad.apply(this, args);
    };
  });
  await page.goto('/#/customers');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  return nav;
}

test('a Tổng quan that fails to draw says so in its own words; Thử lại draws it again', async ({
  page,
}) => {
  const nav = await openFailingOverview(page);

  const alert = page.getByRole('alert');
  await expect(alert.getByRole('heading')).toHaveText('Không đọc được dữ liệu để tính Tổng quan');
  await expect(alert).toContainText('Dữ liệu đã lưu không bị ảnh hưởng. Bấm Thử lại;');
  await expect(alert.locator('code')).toHaveText('Error: e2e: overview render failure');
  // The sidebar and the toolbar stay.
  await expect(nav.getByRole('link', { name: 'Báo cáo' })).toBeVisible();

  await page.evaluate(() => ((window as { p2cRenderFixed?: boolean }).p2cRenderFixed = true));
  await alert.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Doanh số' })).toBeVisible();
});

// A failure that comes of the data of one scope: another scope picked on the toolbar draws the
// screen again, as the shell does for the other screens (screen-error.spec.ts), not only Thử lại.
test('a Tổng quan that failed draws again when another scope is picked', async ({ page }) => {
  await openFailingOverview(page);
  await expect(page.getByRole('alert').getByRole('heading')).toHaveText(
    'Không đọc được dữ liệu để tính Tổng quan',
  );

  await page.evaluate(() => ((window as { p2cRenderFixed?: boolean }).p2cRenderFixed = true));
  await pickScope(page, { team: 'Sao Mai' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Doanh số' })).toContainText('Team Sao Mai');
});

test('a team with no RM gives the screen to saying so, with the way to Team & nhân sự and to Toàn bộ', async ({
  page,
}) => {
  await page.goto('/#/team');
  await page.getByRole('button', { name: '+ Team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Team mới' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill('Ban Mai');
  await dialog.getByRole('button', { name: 'Tạo team' }).click();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Tổng quan' })
    .click();
  await pickScope(page, { team: 'Ban Mai' });

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Team Ban Mai chưa có RM']);
  await expect(main.getByRole('button', { name: 'Team & nhân sự' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Team & nhân sự' }).locator('svg')).toHaveCount(1);
  await main.getByRole('button', { name: 'Xem Toàn bộ' }).press('Enter');
  await expect(scopePill(page)).toHaveText('Toàn bộ');
  // The button went with the screen it stood on: the focus is on the heading of the lead number.
  await expect(page.getByRole('region', { name: 'Doanh số' }).getByRole('heading')).toBeFocused();
});

test('So sánh team: nine columns of numbers, a team opens its RM by name; one team lists its RM; the RM scope has no table', async ({
  page,
}) => {
  await openOverview(page);
  const table = page.getByRole('table', { name: 'So sánh team' });
  const rows = table.getByRole('row');
  const team = table.getByRole('button', { name: 'Bình Minh' });

  await expect(page.getByRole('region', { name: 'So sánh team' })).toContainText(
    '01/09 – 15/09/2026 (MTD)',
  );
  await expect(table.getByRole('button')).toHaveText([/Bình Minh$/, /Hừng Đông$/, /Sao Mai$/]);
  await expect(rows.last()).toContainText('Tổng');
  await expect(rows).toHaveCount(5);
  // G3 đợt c điểm 9: HĐ hủy and Tỷ lệ hủy; the table of numbers of components.html 05: headers as
  // written, Tổng under a rule of its own.
  const headers = table.getByRole('columnheader');
  await expect(headers).toHaveText([
    'Team',
    'Đã gặp',
    'Chuyển RF',
    'HĐ nộp',
    'Case size',
    'HĐ phát hành',
    'HĐ hủy',
    'Doanh số',
    'Tỷ lệ chốt',
    'Tỷ lệ hủy',
  ]);
  await expect(headers.nth(1)).toHaveCSS('text-transform', 'none');
  await expect(rows.last().getByRole('cell')).toHaveCount(9);
  for (const cell of await rows.last().locator('th, td').all()) {
    await expect(cell).toHaveCSS('border-top-width', '2px');
  }
  await expect(rows.nth(1).getByRole('cell').first()).toHaveCSS('border-top-width', '0px');
  await expect(team).toHaveAttribute('aria-expanded', 'false');

  await team.click();
  await expect(team).toHaveAttribute('aria-expanded', 'true');
  await expect(rows).toHaveCount(15);
  const rms = (await table.getByRole('rowheader').allInnerTexts()).slice(1, 11);
  expect(rms).toEqual([...rms].sort(new Intl.Collator('vi').compare));
  // An RM under its team is fainter (ui2.css `.tbl tr.rm td`).
  const [text, text2] = [await colour(page, '--text'), await colour(page, '--text-2')];
  await expect(rows.nth(2).getByRole('rowheader')).toHaveCSS('color', text2);

  await team.click();
  await expect(team).toHaveAttribute('aria-expanded', 'false');
  await expect(rows).toHaveCount(5);

  // A team picked: its RM by name, the team as Tổng, no row to open.
  await pickScope(page, { team: 'Sao Mai' });
  await expect(table).toHaveCount(0);
  const own = page.getByRole('region', { name: 'RM của team Sao Mai' });
  await expect(own).toContainText(/\d+ RM · TL /);
  await expect(own.getByRole('columnheader').first()).toHaveText('RM');
  await expect(own.getByRole('table').getByRole('button')).toHaveCount(0);
  const names = (await own.getByRole('rowheader').allInnerTexts()).slice(0, -1);
  expect(names.length).toBeGreaterThan(1);
  expect(names).toEqual([...names].sort(new Intl.Collator('vi').compare));
  await expect(own.getByRole('row').last()).toContainText('Tổng');
  // The RM of one team are the rows of the table, not under a team: the colour of text
  // (tong-quan.html `cmpCard`, a row with no class `rm`).
  for (const name of await own.getByRole('rowheader').all()) {
    await expect(name).toHaveCSS('color', text);
  }
  expect(text).not.toBe(text2);

  await pickFirstRm(page);
  await expect(page.getByRole('region', { name: 'Khách hàng theo nhóm' })).toBeVisible();
  await expect(table).toHaveCount(0);
});

/** The colour `name` (a token of tokens.css) as the page computes it. */
const colour = (page: Page, name: string) =>
  page.evaluate((token) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);

// Mockup tong-quan.html (`.ov-cmp .tbl th`, @container 1240): the headers of So sánh team break
// over lines at the foot of their cell, and under 1 280 px each cell keeps 7 px at its sides. So
// the table stays inside the room of its card at 1 100 × 700, with headers of English too, a team
// open (review of PR 1664).
test('at 1 100 × 700 the headers of So sánh team break over lines and the table stays inside its card, in English too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.addInitScript(() => localStorage.setItem('p2c.language', 'en'));
  await page.goto('/#/overview');
  const table = page.getByRole('table', { name: 'Team comparison' });
  // The headers of English are there: the case does not measure the Vietnamese ones.
  await expect(table.getByRole('columnheader', { name: 'Policies cancelled' })).toBeVisible();
  await table.getByRole('button').first().click();
  await expect(table.getByRole('button').first()).toHaveAttribute('aria-expanded', 'true');
  const header = table.getByRole('columnheader').nth(1);
  await expect(header).toHaveCSS('white-space', 'normal');
  await expect(header).toHaveCSS('vertical-align', 'bottom');

  const fit = await table.evaluate((node) => {
    const card = node.closest('section')!;
    const inner =
      card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight);
    const broken = [...node.querySelectorAll('thead th')].filter((head) => {
      const words = document.createRange();
      words.selectNodeContents(head);
      return new Set([...words.getClientRects()].map((line) => Math.round(line.top))).size > 1;
    });
    return { past: node.getBoundingClientRect().right - inner, broken: broken.length };
  });
  expect(fit.past, 'past the room of the card').toBeLessThanOrEqual(0);
  expect(fit.broken, 'headers over two lines').toBeGreaterThan(0);
  // An RM under its team keeps its step in from the team's name.
  const [teamName, rmName] = await table.getByRole('rowheader').all();
  const indent = async (name: Locator) =>
    name!.evaluate((cell) => parseFloat(getComputedStyle(cell).paddingLeft));
  expect(await indent(rmName!)).toBeGreaterThan(await indent(teamName!));
});

// The change of the lead number and of a tile is a word of its line apart from what it is
// compared with: copied, or read aloud, it does not run into it.
test('a change in its pill is followed by a space in the words of its line', async ({ page }) => {
  const { kpis } = await openOverview(page);
  const lead = page.getByRole('region', { name: 'Doanh số' });
  for (const line of [
    lead.getByRole('paragraph').filter({ hasText: 'so với' }),
    kpis.getByRole('region', { name: 'Chuyển RF' }).getByRole('paragraph').filter({
      hasText: 'so với',
    }),
  ]) {
    expect(await line.innerText()).toMatch(/^[▲▼=][^\n]* so với /);
  }
});
