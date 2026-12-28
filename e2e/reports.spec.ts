import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { expect, test, type Locator, type Page } from './fixtures';
import {
  amountOf,
  asExe,
  createKycCustomer,
  fullNamesShown,
  holdClock,
  lowestContrast,
  markOs,
  onBrightestGlass,
  openLedger,
  pastTheWindow,
  periodName,
  periodPill,
  pickCustomPeriod,
  pickFirstRm,
  pickPeriodKind,
  pickScope,
  pressButton,
  readWorkbook,
  reportFaces,
  scopePill,
  screenSub,
  token,
  trackConsoleErrors,
} from './support';

/** The zip reader the app's ExcelJS opens a file with: neither the app nor the root has one. */
const JSZip = createRequire(
  createRequire(new URL('../apps/desktop/package.json', import.meta.url)).resolve('exceljs'),
)('jszip') as {
  loadAsync(data: Uint8Array): Promise<{
    files: Record<string, unknown>;
    file(name: string): { async(type: 'string'): Promise<string> } | null;
  }>;
};

// The e2e build pins today to Tuesday 15/09/2026 (playwright.config.ts): September is in progress.
/** Báo cáo on Sổ số: four headline numbers, then one of five tables (E3a). */
async function openReports(page: Page) {
  await page.goto('/#/reports');
  await openLedger(page);
  return {
    // The line under the name of the screen: the period, the days counted, the scope.
    viewing: screenSub(page),
    summary: page.getByRole('region', { name: 'Chỉ số của kỳ', exact: true }),
    tabs: page.getByRole('radiogroup', { name: 'Bảng của Sổ số' }),
    rows: page.getByRole('radiogroup', { name: 'Cách xếp dòng' }),
  };
}

/** Page 1 of Bản tin: of 4 (RM: 3) once the period has started, of 1 before. */
const firstPage = (page: Page) => page.getByRole('article', { name: /^Trang 1 \// });
/** Page 2 of Bản tin: RM results + cancelled policies (RM: cancelled + activity). */
const secondPage = (page: Page) => page.getByRole('article', { name: /^Trang 2 \// });
/** Page 3 of Bản tin: activity (RM: Xu hướng + definitions). */
const thirdPage = (page: Page) => page.getByRole('article', { name: /^Trang 3 \// });
/** Page 4 of Bản tin: Xu hướng + definitions (Toàn bộ and team). */
const fourthPage = (page: Page) => page.getByRole('article', { name: 'Trang 4 / 4' });
/** The four numbers of page 1, by their labels. */
const FIGURES = ['Doanh số', 'Tổng số HĐ', 'Tỷ lệ chốt', 'Tỷ lệ hủy'];
/** The number of one of them, the first line under its label. */
const figure = (page: Page, label: string) =>
  firstPage(page).getByRole('region', { name: label, exact: true }).getByRole('paragraph').first();
/** How one of them is worked out, the line under its number. */
const formulaOf = (page: Page, label: string) =>
  firstPage(page).getByRole('region', { name: label, exact: true }).getByRole('paragraph').nth(1);
/** The change of one of them against the period before, its pill. */
const changeOf = (page: Page, label: string) =>
  firstPage(page)
    .getByRole('region', { name: label, exact: true })
    .getByText(/^([▲▼] .+|=|không so)$/);

test('Báo cáo opens on Bản tin; the switch turns to Sổ số and back, a period or scope keeps it', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/#/reports');
  const faces = reportFaces(page);
  await expect(faces.getByRole('radio')).toHaveText(['Bản tin', 'Sổ số']);
  await expect(faces.getByRole('radio', { checked: true })).toHaveText('Bản tin');
  await expect(page.getByText('4 trang · câu chữ viết từ số của kỳ, theo luật')).toBeVisible();
  await expect(firstPage(page)).toContainText('Trang 1 / 4');
  await expect(secondPage(page)).toContainText('Trang 2 / 4');
  await expect(thirdPage(page)).toContainText('Trang 3 / 4');
  await expect(fourthPage(page)).toContainText('Trang 4 / 4');
  // Each page heads its part of the list of headings, under "Báo cáo".
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Trang 1 / 4',
    'Trang 2 / 4',
    'Trang 3 / 4',
    'Trang 4 / 4',
  ]);
  await expect(page.getByRole('radiogroup', { name: 'Bảng của Sổ số' })).toHaveCount(0);

  await faces.getByRole('radio', { name: 'Sổ số' }).click();
  await expect(page.getByRole('table', { name: 'Kết quả' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await pickPeriodKind(page, 'Năm');
  await expect(faces.getByRole('radio', { checked: true })).toHaveText('Sổ số');
  await expect(page.getByRole('table', { name: 'Kết quả' })).toBeVisible();

  await faces.getByRole('radio', { name: 'Bản tin' }).click();
  await expect(firstPage(page)).toContainText('Năm 2026');
  await pickScope(page, { team: 'Sao Mai' });
  await expect(faces.getByRole('radio', { checked: true })).toHaveText('Bản tin');
  await expect(firstPage(page)).toContainText('Team Sao Mai');
  // The lead of a team gives its rank, not the team in front.
  await expect(firstPage(page)).toContainText(/Đứng thứ [1-3] \/ 3 về doanh số\./);
  await expect(firstPage(page)).not.toContainText(' dẫn đầu với ');
  // Xuất Excel stays on the toolbar of either face.
  await expect(page.getByRole('button', { name: 'Xuất Excel' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('page 1 of Toàn bộ · the month in progress: the letterhead, the sentence, four numbers, KPI tháng', async ({
  page,
}) => {
  await page.goto('/#/reports');
  const sheet = firstPage(page);
  await expect(sheet.getByRole('img', { name: 'Heritas L-CRM' })).toBeVisible();

  await expect(sheet).toContainText('Báo cáo kết quả kinh doanh');
  await expect(sheet).toContainText('Tháng 09/2026');
  await expect(sheet).toContainText('01/09 – 15/09/2026 (MTD)');
  await expect(sheet).toContainText('Toàn bộ · 30 RM');
  await expect(sheet).toContainText(/Lập lúc \d\d:\d\d ngày 15\/09\/2026/);
  // Compared with as many days of August (C01): the sentence and the line under the numbers.
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(
    /^Doanh số -?[\d.,]+ ?(tỷ|tr|K|VNĐ)(, (tăng|giảm) [\d.,]+ ?(tỷ|tr|K|VNĐ) so với|, bằng) 01\/08 – 15\/08\.$/,
  );
  await expect(sheet).toContainText('Mức đổi so với 01/08 – 15/08');
  for (const label of FIGURES) {
    const one = sheet.getByRole('region', { name: label, exact: true });
    // The number, how it is worked out, and its change against those days, or "không so".
    await expect(one.getByRole('paragraph')).toHaveCount(2);
    await expect(one).toContainText(/[▲▼=]|không so/);
  }
  await expect(sheet.getByRole('region', { name: 'Tổng số HĐ' })).toContainText(
    /\d+ phát hành − \d+ hủy/,
  );
  // Every team has its KPI tháng of September: the part done, what is left of it or over.
  await expect(sheet.getByRole('img', { name: /^Đã đạt [\d.,]+% KPI tháng$/ })).toBeVisible();
  await expect(sheet).toContainText(/KPI tháng [\d.,]+ ?(tỷ|tr|K|VNĐ)/);
  await expect(sheet).toContainText(
    /đã đạt [\d.,]+% · (còn [\d.,]+ ?(tỷ|tr|K|VNĐ)|vượt [\d.,]+ ?(tỷ|tr|K|VNĐ)|đúng KPI)/,
  );

  // The numbers are those of Sổ số: Tổng số HĐ and Doanh số of Chỉ số của kỳ & Kết quả.
  const net = (await figure(page, 'Tổng số HĐ').textContent()) ?? '';
  const revenue = (await figure(page, 'Doanh số').textContent()) ?? '';
  const [, , cancelled] =
    /(\d+) phát hành − (\d+) hủy/.exec((await formulaOf(page, 'Tổng số HĐ').textContent()) ?? '') ??
    [];
  const cancelRate = (await figure(page, 'Tỷ lệ hủy').textContent()) ?? '';
  const cancelChange = (await changeOf(page, 'Tỷ lệ hủy').textContent()) ?? '';
  const closeRate = (await figure(page, 'Tỷ lệ chốt').textContent()) ?? '';
  const lead = sheet.getByRole('paragraph').filter({ hasText: ' dẫn đầu với ' });
  const leadText = (await lead.textContent()) ?? '';
  await openLedger(page);
  const results = page.getByRole('table', { name: 'Kết quả' });
  const headers = await results.getByRole('columnheader').allTextContents();
  const totalCells = results
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Tổng', exact: true }) })
    .getByRole('cell');
  // Cell index is column index minus 1 (column 0 is the rowheader).
  await expect(totalCells.nth(headers.indexOf('Tổng số HĐ') - 1)).toHaveText(net);
  await expect(totalCells.nth(headers.indexOf('Doanh số') - 1)).toHaveText(revenue);

  // The lead under the sentence (mockup `leadText`), from the numbers above it and Kết quả:
  // the policies after those cancelled, the team in front, Tỷ lệ hủy and its change, Tỷ lệ chốt.
  const sales = headers.indexOf('Doanh số') - 1;
  const teams: { name: string; revenue: string }[] = [];
  for (const row of await results
    .getByRole('row')
    .filter({ has: page.getByRole('button') })
    .all()) {
    const name = (await row.getByRole('button').textContent())?.replace(/^[▸▾]/, '') ?? '';
    teams.push({ name, revenue: (await row.getByRole('cell').nth(sales).textContent()) ?? '' });
  }
  const top = teams.reduce((one, other) =>
    amountOf(other.revenue) > amountOf(one.revenue) ? other : one,
  );
  const change = /^([▲▼]) (.+)$/.exec(cancelChange);
  expect(leadText).toBe(
    [
      `${net} hợp đồng sau khi trừ ${cancelled} hợp đồng hủy.`,
      `${top.name} dẫn đầu với ${top.revenue}.`,
      change
        ? `Tỷ lệ hủy ${cancelRate}, ${change[1] === '▲' ? 'tăng' : 'giảm'} ${change[2]}.`
        : `Tỷ lệ hủy ${cancelRate}.`,
      `Tỷ lệ chốt ${closeRate}.`,
    ].join(' '),
  );
});

test('page 1, below the numbers: Doanh số by team, Nhận xét as Điểm nhấn, Kết quả by team', async ({
  page,
}) => {
  // The same period and scope on Tổng quan: its sentences of Điểm nhấn.
  await page.goto('/#/overview');
  const highlighted = page.getByRole('region', { name: 'Điểm nhấn' }).getByRole('listitem');
  await expect(highlighted.first()).toBeVisible();
  const said = await highlighted.allTextContents();
  expect(said.length).toBeGreaterThan(0);
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Báo cáo' })
    .click();
  const sheet = firstPage(page);
  const bars = sheet.getByRole('region', { name: 'Doanh số theo team' });
  await expect(bars.getByRole('listitem')).toHaveCount(3);
  await expect(bars.getByRole('listitem').first()).toContainText('Bình Minh');
  await expect(bars).toContainText('FYP hủy (đã trừ)');
  // Nhận xét says the very sentences, in their order, with no link to follow.
  const notes = sheet.getByRole('region', { name: 'Nhận xét' });
  await expect(notes.getByRole('listitem')).toHaveText(said);
  await expect(notes.getByRole('link')).toHaveCount(0);
  const table = sheet.getByRole('region', { name: 'Kết quả theo team' }).getByRole('table');
  await expect(table.getByRole('rowheader')).toHaveText([
    'Bình Minh',
    'Hừng Đông',
    'Sao Mai',
    'Tổng',
  ]);
  await expect(table.getByRole('columnheader')).toHaveText([
    'Team',
    'HĐ phát hành',
    'HĐ hủy',
    'Tổng số HĐ',
    'Doanh số',
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
    'KPI tháng · đạt',
  ]);
});

test('a team, an RM: Doanh số by RM, by week, Kết quả by mark; a month over says nothing ahead', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await pickScope(page, { team: 'Sao Mai' });
  const sheet = firstPage(page);
  await expect(sheet.getByRole('region', { name: 'Doanh số theo RM' })).toBeVisible();
  const marksSection = sheet.getByRole('region', { name: 'Kết quả theo mốc' });
  await expect(marksSection).toContainText('mỗi dòng một tuần của kỳ');
  const marks = marksSection.getByRole('table');
  await expect(marks.getByRole('columnheader').first()).toHaveText('Tuần');
  await expect(marks.getByRole('columnheader').last()).toHaveText('Tỷ lệ chốt');
  await expect(marks.getByRole('rowheader').last()).toHaveText('Tổng');
  await expect(secondPage(page).getByRole('region', { name: 'Kết quả theo RM' })).toContainText(
    '10 RM của team',
  );

  await pickFirstRm(page, 'Sao Mai');
  await expect(page.getByText('3 trang · câu chữ viết từ số của kỳ, theo luật')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Trang 1 / 3',
    'Trang 2 / 3',
    'Trang 3 / 3',
  ]);
  await expect(sheet.getByRole('region', { name: 'Doanh số theo tuần' })).toBeVisible();
  await expect(marksSection).toBeVisible();
  const rmPage2 = secondPage(page);
  await expect(rmPage2.getByRole('region', { name: 'Kết quả theo RM' })).toHaveCount(0);
  await expect(rmPage2.getByRole('region', { name: 'HĐ hủy trong kỳ' })).toBeVisible();
  await expect(
    rmPage2.getByRole('region', { name: 'Lịch hẹn trong kỳ' }).getByRole('columnheader').first(),
  ).toHaveText('Tuần');
  await expect(rmPage2.getByRole('region', { name: 'Từ buổi gặp tới hợp đồng' })).toBeVisible();
  await expect(rmPage2.getByRole('region', { name: 'Khách hàng theo nhóm' })).toBeVisible();
  const rmPage3 = thirdPage(page);
  const rmTrend = rmPage3.getByRole('region', { name: 'Xu hướng 6 kỳ gần nhất' });
  await expect(rmTrend.getByRole('table').getByRole('columnheader').last()).toHaveText(
    'Tỷ lệ chốt',
  );
  await expect(rmPage3.getByRole('region', { name: 'Định nghĩa chỉ số' })).toBeVisible();

  // A month over: Nhận xét has nothing of what is ahead, no Forecast.
  await pickScope(page, 'all');
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(sheet).toContainText('01/08 – 31/08/2026');
  await expect(sheet.getByRole('region', { name: 'Nhận xét' })).not.toContainText('dự kiến');
});

test('page 2: each RM under its team, the latest five cancelled, the customer masked', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await pickPeriodKind(page, 'Năm');
  const sheet = secondPage(page);
  await expect(sheet).toContainText('Báo cáo kết quả kinh doanh · Năm 2026');
  const rms = sheet.getByRole('region', { name: 'Kết quả theo RM' }).getByRole('table');
  await expect(rms.getByRole('rowheader')).toHaveCount(3 + 30 + 1);
  await expect(rms.getByRole('rowheader').first()).toHaveText('Bình Minh');
  await expect(rms.getByRole('rowheader').last()).toHaveText('Tổng');
  const cancelled = sheet.getByRole('region', { name: 'HĐ hủy trong kỳ' });
  await expect(cancelled).toContainText(
    'trang này ghi 5 HĐ gần nhất, đủ danh sách ở Sổ số và file Excel',
  );
  const customer = cancelled.getByRole('table').getByRole('row').nth(1).getByRole('cell').nth(1);
  await expect(cancelled.getByRole('table').getByRole('row')).toHaveCount(1 + 5);
  // Ngày hủy at the left, its heading and its cells, as the first column of a table of numbers
  // (mockup `cutTable`, ui2.css `.tbl td:first-child`; review notes, T-620).
  const list = cancelled.getByRole('table');
  await expect(list.getByRole('columnheader').first()).toHaveText('Ngày hủy');
  await expect(list.getByRole('columnheader').first()).toHaveCSS('text-align', 'left');
  await expect(list.getByRole('row').nth(1).getByRole('cell').first()).toHaveCSS(
    'text-align',
    'left',
  );
  const name = (await customer.innerText()).trim();
  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(customer).toHaveText(/^(\p{Lu}\. )*\p{Lu}\.$/u, { useInnerText: true });
  await expect(customer).not.toHaveText(name, { useInnerText: true });
  expect(await fullNamesShown(page, [name])).toEqual([]);
  // The names of RM and teams stay.
  await expect(rms.getByRole('rowheader').first()).toHaveText('Bình Minh');
  // A 0% rate keeps full contrast, unlike a 0 count which dims (mockup `cell`, review of PR 1735).
  const zeroPct = rms.getByRole('cell', { name: '0%', exact: true }).first();
  const zeroCount = rms.getByRole('cell', { name: '0', exact: true }).first();
  expect(await zeroPct.evaluate((el) => getComputedStyle(el).color)).not.toBe(
    await zeroCount.evaluate((el) => getComputedStyle(el).color),
  );
});

test('page 3 and page 4 of Toàn bộ · the month in progress: activity, 6-month trend, definitions', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/#/reports');

  const page3 = thirdPage(page);
  await expect(page3).toContainText('Báo cáo kết quả kinh doanh · Tháng 09/2026');
  const teams = ['Bình Minh', 'Hừng Đông', 'Sao Mai', 'Tổng'];
  const appts = page3.getByRole('region', { name: 'Lịch hẹn trong kỳ' }).getByRole('table');
  await expect(appts.getByRole('columnheader')).toHaveText([
    'Team',
    'Đã gặp',
    'Dời – hủy – không đến',
    'Chưa ghi kết quả',
    'Dự kiến',
    'Tổng lịch',
  ]);
  await expect(appts.getByRole('rowheader')).toHaveText(teams);

  const conv = page3.getByRole('region', { name: 'Từ buổi gặp tới hợp đồng' }).getByRole('table');
  await expect(conv.getByRole('columnheader')).toHaveText([
    'Team',
    'Đã gặp',
    'Chuyển RF',
    'HĐ nộp',
    'Case size',
    'HĐ phát hành',
    'Tỷ lệ chốt',
  ]);
  await expect(conv.getByRole('rowheader')).toHaveText(teams);

  const khSection = page3.getByRole('region', { name: 'Khách hàng theo nhóm' });
  await expect(khSection).toContainText('cuối kỳ: 15/09/2026');
  const kh = khSection.getByRole('table');
  await expect(kh.getByRole('columnheader')).toHaveText([
    'Team',
    'N4',
    'N3',
    'N2',
    'N1',
    'KH đang mở',
    'Tạm hoãn',
    'Mất cơ hội',
  ]);
  await expect(kh.getByRole('rowheader')).toHaveText(teams);

  const page4 = fourthPage(page);
  const trendSection = page4.getByRole('region', { name: 'Xu hướng 6 kỳ gần nhất' });
  await expect(trendSection).toContainText('Doanh số của từng tháng · Toàn bộ');
  const bars = trendSection.getByRole('list', { name: 'Doanh số của 6 kỳ gần nhất' });
  await expect(bars.getByRole('listitem')).toHaveCount(6);
  const currentBar = bars.getByRole('listitem').last();
  await expect(currentBar).toHaveAttribute('aria-current', 'true');
  await expect(currentBar).toContainText('09/2026');
  await expect(currentBar).toContainText('tới hôm nay');
  const labelWeight = await currentBar
    .locator('small')
    .evaluate((el) => Number(getComputedStyle(el).fontWeight));
  expect(labelWeight).toBeGreaterThanOrEqual(600);

  const trendTable = trendSection.getByRole('table');
  await expect(trendTable.getByRole('columnheader')).toHaveText([
    'Tháng',
    'HĐ phát hành',
    'HĐ hủy',
    'Tổng số HĐ',
    'Doanh số',
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
    'KPI tháng · đạt',
  ]);
  await expect(trendTable.getByRole('rowheader')).toHaveText([
    'Tháng 04/2026',
    'Tháng 05/2026',
    'Tháng 06/2026',
    'Tháng 07/2026',
    'Tháng 08/2026',
    'Tháng 09/2026 · tới hôm nay',
  ]);

  const defs = page4.getByRole('region', { name: 'Định nghĩa chỉ số' });
  for (const term of [
    'Tổng số HĐ',
    'Doanh số',
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
    'Chuyển RF',
    'Case size',
    'KPI tháng',
    'Kỳ so sánh',
  ]) {
    await expect(defs.getByRole('term').filter({ hasText: term })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('week · team has 6-week trend with no KPI column; day and custom have definitions alone', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await pickScope(page, { team: 'Sao Mai' });
  await pickPeriodKind(page, 'Tuần');

  const page3 = thirdPage(page);
  const appts = page3.getByRole('region', { name: 'Lịch hẹn trong kỳ' }).getByRole('table');
  await expect(appts.getByRole('columnheader').first()).toHaveText('RM');
  await expect(appts.getByRole('rowheader')).toHaveCount(10 + 1);

  const page4 = fourthPage(page);
  const trend = page4.getByRole('region', { name: 'Xu hướng 6 kỳ gần nhất' });
  await expect(trend).toContainText('Doanh số của từng tuần · Team Sao Mai');
  const items = trend
    .getByRole('list', { name: 'Doanh số của 6 kỳ gần nhất' })
    .getByRole('listitem');
  await expect(items).toHaveCount(6);
  await expect(items.last()).toHaveAttribute('aria-current', 'true');
  await expect(items.last()).toContainText('tới hôm nay');
  await expect(trend.getByRole('table').getByRole('columnheader')).toHaveText([
    'Tuần',
    'HĐ phát hành',
    'HĐ hủy',
    'Tổng số HĐ',
    'Doanh số',
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
  ]);
  await expect(trend.getByRole('table').getByRole('rowheader')).toHaveCount(6);

  // Day: last page keeps definitions alone.
  await pickPeriodKind(page, 'Ngày');
  await expect(page4.getByRole('region', { name: /^Xu hướng / })).toHaveCount(0);
  await expect(page4.getByRole('region', { name: 'Định nghĩa chỉ số' })).toBeVisible();

  // Custom range: last page keeps definitions alone.
  await pickCustomPeriod(page, '01/09/2026', '15/09/2026');
  await expect(page4.getByRole('region', { name: /^Xu hướng / })).toHaveCount(0);
  await expect(page4.getByRole('region', { name: 'Định nghĩa chỉ số' })).toBeVisible();
});

test('under reduced motion the face switch drops data-rise; past midnight the letterhead updates', async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 8, 15, 23, 59) });
  await page.goto('/#/reports');
  const sheet = firstPage(page);
  await expect(sheet).toContainText('Lập lúc 23:59 ngày 15/09/2026');
  await page.clock.fastForward(2 * 60_000);
  await expect(sheet).toContainText(/Lập lúc 00:0\d ngày 16\/09\/2026/);
  await expect(sheet).toContainText('01/09 – 16/09/2026 (MTD)');

  // Reduced motion (the default of e2e): data-rise clears by timer rather than animationend.
  await holdClock(page);
  await reportFaces(page).getByRole('radio', { name: 'Sổ số' }).click();
  await expect(page.locator('main [data-rise]')).toHaveCount(1);
  await page.clock.runFor(1_100);
  await expect(page.locator('main [data-rise]')).toHaveCount(0);
});

test('a month over: compared with the whole month before, KPI tháng says what was done', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  const sheet = firstPage(page);
  await expect(sheet).toContainText('01/08 – 31/08/2026');
  await expect(sheet).toContainText('Mức đổi so với cả Tháng 07/2026');
  await expect(sheet).toContainText(
    /đã đạt [\d.,]+% · (thiếu [\d.,]+ ?(tỷ|tr|K|VNĐ)|vượt [\d.,]+ ?(tỷ|tr|K|VNĐ)|đúng KPI)/,
  );
  await expect(sheet).not.toContainText(' · còn ');
});

test('a period not started: the letterhead and what it says alone; a new RM: 0 and "—"', async ({
  page,
}) => {
  await page.goto('/#/reports');
  await periodPill(page).getByRole('button', { name: 'Kỳ sau' }).click();
  const sheet = firstPage(page);
  await expect(page.getByText('1 trang · câu chữ viết từ số của kỳ, theo luật')).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(sheet).toContainText('01/10 – 31/10/2026 · chưa bắt đầu');
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText('Kỳ chưa bắt đầu.');
  await expect(sheet).toContainText(
    'Tháng 10/2026 bắt đầu từ 01/10/2026. Doanh số và các chỉ số kết quả chưa có; lịch hẹn đã đặt trong kỳ vẫn đếm ở Sổ số.',
  );
  await expect(sheet.getByRole('region')).toHaveCount(0);
  await expect(sheet.getByRole('img', { name: /KPI tháng/ })).toHaveCount(0);

  // An RM added today has no numbers yet: 0 and "—", no error.
  const rm = 'Lý Chưa Có Số';
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Team & nhân sự' }).click();
  await page.getByRole('button', { name: '+ Nhân sự' }).click();
  const person = page.getByRole('dialog', { name: 'Nhân sự mới' });
  await person.getByRole('textbox', { name: 'Họ tên' }).fill(rm);
  await person.getByRole('radio', { name: 'RM', exact: true }).check();
  await person.getByRole('combobox', { name: 'Team' }).selectOption({ label: 'Sao Mai' });
  await person.getByRole('button', { name: 'Thêm' }).click();
  await expect(person).toBeHidden();
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await pickScope(page, { team: 'Sao Mai', rm });
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(
    'Kỳ này chưa có hợp đồng phát hành.',
  );
  await expect(figure(page, 'Doanh số')).toHaveText('0 VNĐ');
  await expect(figure(page, 'Tổng số HĐ')).toHaveText('0');
  await expect(figure(page, 'Tỷ lệ chốt')).toHaveText('—');
  await expect(figure(page, 'Tỷ lệ hủy')).toHaveText('—');
});

/**
 * Báo cáo opened from another screen (the data is read at startup, under another hash), throwing as
 * it renders until the test sets `p2cRenderFixed`.
 */
async function openFailingReports(page: Page) {
  // The screen writes its dates with `padStart`, which the app shell never calls: breaking it
  // while the hash is `#/reports` makes this screen alone throw as it renders (as overview.spec.ts).
  await page.addInitScript(() => {
    const pad = String.prototype.padStart;
    String.prototype.padStart = function (this: string, ...args: Parameters<typeof pad>) {
      const fixed = (window as { p2cRenderFixed?: boolean }).p2cRenderFixed;
      if (location.hash === '#/reports' && !fixed) throw new Error('e2e: reports render failure');
      return pad.apply(this, args);
    };
  });
  await page.goto('/#/customers');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  return nav;
}

test('a Báo cáo that fails to draw says so in its own words; Thử lại draws it again', async ({
  page,
}) => {
  const nav = await openFailingReports(page);

  const alert = page.getByRole('alert');
  await expect(alert.getByRole('heading')).toHaveText('Không đọc được dữ liệu để lập báo cáo');
  await expect(alert).toContainText('Dữ liệu đã lưu không bị ảnh hưởng. Bấm Thử lại;');
  await expect(alert.locator('code')).toHaveText('Error: e2e: reports render failure');
  // The sidebar and the toolbar stay.
  await expect(nav.getByRole('link', { name: 'Tổng quan' })).toBeVisible();

  await page.evaluate(() => ((window as { p2cRenderFixed?: boolean }).p2cRenderFixed = true));
  await alert.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(firstPage(page)).toBeVisible();
});

// Review notes, T-591 (as Tổng quan and Forecast): another scope picked draws a failed Báo cáo
// again, as the shell does for the other screens.
test('a Báo cáo that failed draws again when another scope is picked', async ({ page }) => {
  await openFailingReports(page);
  await expect(page.getByRole('alert').getByRole('heading')).toHaveText(
    'Không đọc được dữ liệu để lập báo cáo',
  );

  await page.evaluate(() => ((window as { p2cRenderFixed?: boolean }).p2cRenderFixed = true));
  await pickScope(page, { team: 'Sao Mai' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(firstPage(page)).toContainText('Team Sao Mai');
});

test('the narrowest window, 1 100 × 700: Bản tin goes no further than the window', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto('/#/reports');
  await expect(fourthPage(page).getByRole('region', { name: 'Định nghĩa chỉ số' })).toBeVisible();
  expect(await pastTheWindow(page)).toEqual([]);
  await pickScope(page, { team: 'Hừng Đông' });
  await pickPeriodKind(page, 'Tuần');
  await expect(
    fourthPage(page).getByRole('region', { name: 'Xu hướng 6 kỳ gần nhất' }),
  ).toContainText('Doanh số của từng tuần · Team Hừng Đông');
  expect(await pastTheWindow(page)).toEqual([]);
  await pickFirstRm(page, 'Sao Mai');
  await pickPeriodKind(page, 'Tháng');
  await expect(thirdPage(page).getByRole('region', { name: 'Định nghĩa chỉ số' })).toBeVisible();
  expect(await pastTheWindow(page)).toEqual([]);
});

test('Sổ số · Toàn bộ · Tháng đang chạy: four numbers, five tabs, Kết quả with KPI, team expand, matches Tổng quan', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/#/overview');
  const expected = await Promise.all(
    FIGURES.map(async (name) =>
      (
        (await page
          .getByRole('region', { name, exact: true })
          .getByRole('paragraph')
          .first()
          .textContent()) ?? ''
      ).trim(),
    ),
  );

  const { viewing, summary, tabs, rows } = await openReports(page);
  await expect(viewing).toHaveText('Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ');
  await expect(page.getByRole('button', { name: 'Lọc', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Chỉ số của kỳ', 'Kết quả']);
  for (const [i, label] of FIGURES.entries()) {
    const block = summary.getByRole('region', { name: label, exact: true });
    await expect(block.getByRole('paragraph').first()).toHaveText(expected[i]!);
    await expect(block).toContainText(/[▲▼=]|không so/);
  }
  await expect(summary).toContainText('Mức đổi so với 01/08 – 15/08');
  await expect(tabs.getByRole('radio')).toHaveText([
    'Kết quả',
    'Chuyển đổi',
    'Lịch hẹn',
    'Khách hàng',
    'HĐ hủy',
  ]);
  await expect(rows.getByRole('radio')).toHaveText(['Theo team', 'Theo mốc']);

  const table = page.getByRole('table', { name: 'Kết quả' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Team / RM',
    'HĐ phát hành',
    'HĐ hủy',
    'Tổng số HĐ',
    'FYP phát hành',
    'FYP hủy',
    'Doanh số',
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
    'KPI tháng · đạt',
  ]);
  // One-line non-uppercase column headers (components.html 05, review of PR 1402).
  await expect(table.getByRole('columnheader').nth(1)).toHaveCSS('text-transform', 'none');
  await expect(table.getByRole('columnheader').nth(1)).toHaveCSS('white-space', 'nowrap');

  await expect(table.getByRole('rowheader')).toHaveCount(4);
  const saoMai = table.getByRole('button', { name: 'Sao Mai' });
  await saoMai.click();
  await expect(saoMai).toHaveAttribute('aria-expanded', 'true');
  await expect(table.getByRole('rowheader')).toHaveCount(14);
  await saoMai.click();
  await expect(saoMai).toHaveAttribute('aria-expanded', 'false');
  await expect(table.getByRole('rowheader')).toHaveCount(4);

  // Tổng equals sum of team rows; KPI tháng · đạt keeps a space between target and share (review of PR 1742).
  const parse = (text: string) => Number(text.replace(/,/g, ''));
  const sums = [0, 0, 0];
  for (const row of await table
    .getByRole('row')
    .filter({ has: page.getByRole('button') })
    .all()) {
    const cells = await row.getByRole('cell').allTextContents();
    for (let i = 0; i < 3; i += 1) sums[i]! += parse(cells[i]!);
  }
  const totalCells = await table
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Tổng', exact: true }) })
    .getByRole('cell')
    .allTextContents();
  expect([parse(totalCells[0]!), parse(totalCells[1]!), parse(totalCells[2]!)]).toEqual(sums);
  expect(totalCells[8]).toMatch(/^[\d.,]+ ?(tỷ|tr|K|VNĐ) [\d.,]+%$/);
  expect(errors).toEqual([]);
});

test('Theo mốc of a Month, other tabs, Team & RM scopes, and period not started', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const { viewing, summary, tabs, rows } = await openReports(page);

  await rows.getByRole('radio', { name: 'Theo mốc' }).click();
  const results = page.getByRole('table', { name: 'Kết quả' });
  await expect(results.getByRole('columnheader').first()).toHaveText('Tuần');
  await expect(results.getByRole('rowheader')).toHaveText([
    '01–06/09 (T3–CN)',
    '07–13/09',
    '14–20/09 (tới 15/09)',
    '21–27/09',
    '28–30/09',
    'Tổng',
  ]);
  await expect(results.getByRole('row', { name: /^28–30\/09/ }).getByRole('cell')).toHaveText(
    Array(8).fill('—'),
  );

  await tabs.getByRole('radio', { name: 'Lịch hẹn' }).click();
  await expect(
    page
      .getByRole('table', { name: 'Lịch hẹn' })
      .getByRole('row', { name: /^28–30\/09/ })
      .getByRole('cell'),
  ).toHaveText(['—', /^\d+$/, '—', /^\d+$/, /^\d+$/]);

  await tabs.getByRole('radio', { name: 'Chuyển đổi' }).click();
  await expect(
    page.getByRole('table', { name: 'Chuyển đổi' }).getByRole('columnheader'),
  ).toHaveText([
    'Tuần',
    'Đã gặp',
    'Chuyển RF',
    'HĐ nộp',
    'Case size',
    'HĐ phát hành',
    'Tỷ lệ chốt',
  ]);
  await tabs.getByRole('radio', { name: 'Khách hàng' }).click();
  await expect(
    page.getByRole('table', { name: 'Khách hàng' }).getByRole('columnheader'),
  ).toHaveText(['Tuần', 'N4', 'N3', 'N2', 'N1', 'KH đang mở', 'Tạm hoãn', 'Mất cơ hội']);

  await tabs.getByRole('radio', { name: 'Kết quả' }).click();
  await rows.getByRole('radio', { name: 'Theo team' }).click();
  await pickScope(page, { team: 'Bình Minh' });
  await expect(results.getByRole('columnheader').first()).toHaveText('RM');
  await expect(results.getByRole('rowheader')).toHaveCount(11);

  await pickFirstRm(page);
  await pickPeriodKind(page, 'Năm');
  await expect(viewing).toHaveText(/^Năm 2026 · 01\/01 – 15\/09\/2026 · RM \S/);
  await expect(rows).toHaveCount(0);
  await expect(page.getByText('Theo mốc · góc nhìn một RM')).toBeVisible();
  await expect(results.getByRole('rowheader')).toHaveCount(13);
  await expect(
    results
      .getByRole('row', { name: /^Tháng 12/ })
      .getByRole('cell')
      .first(),
  ).toHaveText('—');

  await pickScope(page, 'all');
  await pickPeriodKind(page, 'Tháng');
  await periodPill(page).getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(summary).toContainText('Kỳ chưa bắt đầu');
  await summary.getByRole('button', { name: 'Về kỳ đang chạy' }).click();
  await expect(viewing).toContainText('Tháng 09/2026');
  expect(errors).toEqual([]);
});

test('an appointment of next week moved on counts in Dời of its week', async ({ page }) => {
  /** The five numbers of Lịch hẹn for each of the five weeks of September, then for Tổng. */
  const figures = async () => {
    const { tabs, rows } = await openReports(page);
    await rows.getByRole('radio', { name: 'Theo mốc' }).click();
    await tabs.getByRole('radio', { name: 'Lịch hẹn' }).click();
    const cells = page.getByRole('table', { name: 'Lịch hẹn' }).getByRole('cell');
    await expect(cells).toHaveCount(30);
    return (await cells.allTextContents()).map((text) => Number(text.replace('—', '0')));
  };
  const before = await figures();

  await page.goto('/#/appointments');
  await page.getByRole('radio', { name: 'Ngày', exact: true }).click();
  await page.getByRole('button', { name: /^22\/09\/2026:/ }).click();
  const planned = page.getByRole('row', { name: /22\/09\/2026.*Dự kiến/ }).first();
  await planned.getByRole('button').click();
  await page.getByRole('button', { name: 'Dời lịch', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Ngày mới/ }).fill('29/09');
  await dialog.getByRole('button', { name: 'Dời lịch' }).click();
  await expect(dialog).toHaveCount(0);

  const after = await figures();
  // Dời – hủy – không đến is the second number, 21–27/09 the fourth week. Tổng adds up the weeks.
  expect(after[16]).toBe(before[16]! + 1);
  const sums = [0, 1, 2, 3, 4].map((x) =>
    [0, 5, 10, 15, 20].reduce((n, y) => n + after[x + y]!, 0),
  );
  expect(after.slice(25)).toEqual(sums);
});

test('HĐ hủy tab: newest first, customer masking, and empty state inside the table', async ({
  page,
}) => {
  const { tabs } = await openReports(page);
  await pickPeriodKind(page, 'Năm');
  await tabs.getByRole('radio', { name: 'HĐ hủy' }).click();
  const table = page.getByRole('table', { name: 'HĐ hủy' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Ngày hủy',
    'Khách hàng',
    'RM',
    'Team',
    'Ngày phát hành',
    'FYP hủy',
  ]);

  const bodyRows = table.locator('tbody tr');
  const count = await bodyRows.count();
  expect(count).toBeGreaterThan(2);
  let prev = Infinity;
  for (let i = 0; i < count - 1; i += 1) {
    const [dd, mm, yyyy] = ((await bodyRows.nth(i).getByRole('cell').first().textContent()) ?? '')
      .split('/')
      .map(Number);
    const day = yyyy! * 10_000 + mm! * 100 + dd!;
    expect(day).toBeLessThanOrEqual(prev);
    prev = day;
  }
  await expect(bodyRows.last().getByRole('rowheader')).toHaveText('Tổng');
  await expect(bodyRows.last().getByRole('cell').first()).toHaveText(`${count - 1} HĐ`);

  const firstCustomer = bodyRows.first().getByRole('cell').nth(1);
  const firstRm = bodyRows.first().getByRole('cell').nth(2);
  const [realCustomer, realRm] = await Promise.all([
    firstCustomer.textContent(),
    firstRm.textContent(),
  ]);
  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(firstCustomer).toHaveText(/^(\p{Lu}\. )*\p{Lu}\.$/u);
  await expect(firstCustomer).not.toHaveText(realCustomer ?? '');
  await expect(firstRm).toHaveText(realRm ?? '');
  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();

  await pickPeriodKind(page, 'Tháng');
  await periodPill(page).getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(table.getByRole('columnheader')).toHaveCount(6);
  await expect(table).toContainText('Không có hợp đồng nào hủy trong kỳ');
});

test('negative numbers use --danger as Forecast / Tổng quan, 0 dims to --text-3, period changes apply at once', async ({
  page,
}) => {
  await createKycCustomer(page, 'Hà Sổ Âm');
  const policies = page.getByRole('region', { name: 'Hợp đồng', exact: true });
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

  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Báo cáo' })
    .click();
  await openLedger(page);
  await pickPeriodKind(page, 'Ngày');
  const summary = page.getByRole('region', { name: 'Chỉ số của kỳ', exact: true });
  const results = page.getByRole('table', { name: 'Kết quả' });
  const rgbOf = async (cssVar: string) => {
    const raw = await token(page, cssVar);
    return page.evaluate((color) => {
      const s = document.createElement('span');
      s.style.color = color;
      document.body.appendChild(s);
      const out = getComputedStyle(s).color;
      s.remove();
      return out;
    }, raw);
  };
  const [dangerRgb, mutedRgb] = await Promise.all([rgbOf('--danger'), rgbOf('--text-3')]);
  const negHeadline = summary
    .getByRole('region', { name: 'Doanh số', exact: true })
    .getByRole('paragraph')
    .first();
  await expect(negHeadline).toContainText('-');
  await expect(negHeadline).toHaveCSS('color', dangerRgb);
  await expect(results.getByRole('cell', { name: /^-[\d.,]+ (tr|tỷ)$/ }).first()).toHaveCSS(
    'color',
    dangerRgb,
  );
  await expect(results.getByRole('cell', { name: '0', exact: true }).first()).toHaveCSS(
    'color',
    mutedRgb,
  );

  // In the narrowest window a cell keeps 4 px each side: the pill of a figure below 0 stays inside
  // its cell (review notes, T-591).
  await page.setViewportSize({ width: 1100, height: 700 });
  const below = results.getByRole('cell', { name: /^-[\d.,]+ (tr|tỷ)$/ }).first();
  const past = await below
    .locator('span')
    .evaluate(
      (pill) =>
        pill.getBoundingClientRect().right - pill.closest('td')!.getBoundingClientRect().right,
    );
  expect(Math.round(past)).toBeLessThanOrEqual(0);

  const before = await summary.textContent();
  await pickPeriodKind(page, 'Năm');
  await expect(summary).not.toHaveText(before ?? '');
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(screenSub(page)).toHaveText('Năm 2025 · Toàn bộ');
});

test('1 100 × 700: Sổ số Kết quả of a Month with a team expanded fits without overflow or clipping', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await openReports(page);
  const table = page.getByRole('table', { name: 'Kết quả' });
  await table.getByRole('button', { name: 'Sao Mai' }).click();
  await expect(table.getByRole('button', { name: 'Sao Mai' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    expect(await pastTheWindow(page), `window overflow on ${os}`).toEqual([]);
    const fit = await table.evaluate((element) => {
      const box = element.parentElement!;
      const right = box.getBoundingClientRect().right;
      const last = [...element.querySelectorAll('th:last-child, td:last-child')];
      return {
        scroll: box.scrollWidth - box.clientWidth,
        past: Math.max(0, ...last.map((c) => Math.round(c.getBoundingClientRect().right - right))),
        clipped: last.some((c) => c.scrollWidth > c.clientWidth + 1),
      };
    });
    expect(fit, `Kết quả table fit on ${os}`).toEqual({ scroll: 0, past: 0, clipped: false });
  }
});

test('Xuất Excel downloads the ledgers of the period and scope viewed, teams over their RMs', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await openReports(page);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất Excel' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe('bao-cao_2026-09_toan-bo_2026-09-15.xlsx');
  await expect(page.getByRole('status').filter({ hasText: 'Đã xuất báo cáo' })).toHaveText(
    'Đã xuất báo cáo · 7 sheet: bao-cao_2026-09_toan-bo_2026-09-15.xlsx',
  );

  // The file itself opens, and Team – RM holds each team and Tổng of Kết quả on screen.
  const workbook = await readWorkbook(file);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Tóm tắt',
    'Team – RM',
    'Theo mốc',
    'HĐ hủy',
    'Xu hướng',
    'Forecast',
    'Định nghĩa',
  ]);
  // Tóm tắt opens as page 1 of Bản tin; every sheet has the logo over its heading.
  expect(workbook.worksheets[0]!.getCell('A1').text).toBe('Báo cáo kết quả kinh doanh');
  for (const each of workbook.worksheets) expect(each.getImages(), each.name).toHaveLength(2);
  const sheet = workbook.getWorksheet('Team – RM')!;
  expect(sheet.getCell('A1').text).toBe('Sổ theo team và RM');
  expect(sheet.getCell('A2').text).toMatch(
    /^Tháng 09\/2026 \(MTD 01\/09 – 15\/09\/2026\) · Toàn bộ · Lập lúc \d\d:\d\d ngày 15\/09\/2026$/,
  );
  // Doanh số after the two rates, next to KPI tháng (Owner on PR 1750).
  expect([7, 8, 9, 10].map((column) => sheet.getRow(4).getCell(column).text)).toEqual([
    'Tỷ lệ hủy',
    'Tỷ lệ chốt',
    'Doanh số (VNĐ)',
    'KPI tháng (VNĐ)',
  ]);
  const onScreen = page.getByRole('table', { name: 'Kết quả' }).getByRole('row');
  const rows = await onScreen.evaluateAll((trs) =>
    trs.slice(1).map((tr) => [...tr.children].map((cell) => cell.textContent ?? '')),
  );
  expect(rows).toHaveLength(4);
  const names = sheet.getColumn(1).values;
  for (const cells of rows) {
    const name = cells[0]!.replace(/^[▸▾]/, '');
    const row = sheet.getRow(names.indexOf(name));
    // HĐ phát hành, HĐ hủy, Tổng số HĐ: columns B … D, a formula with its result on a team row
    // (ExcelJS reads a result of 0 back as none).
    for (const column of [1, 2, 3]) {
      const value = row.getCell(column + 1).value;
      const formula = value && typeof value === 'object' && 'formula' in value;
      const number = formula ? (value.result ?? 0) : value;
      expect(number, `${name} col ${column}`).toBe(Number(cells[column]!.replace(/,/g, '')));
    }
    expect(row.outlineLevel ?? 0, name).toBe(0);
  }
  // ExcelJS reads the tags of <sheetPr> back in any order; Excel opens the file only with the fold
  // before the fit to a page (CT_SheetPr), so the XML of Team – RM is read as written.
  const zip = await JSZip.loadAsync(readFileSync(await file.path()));
  const media = Object.keys(zip.files).filter((name) => /^xl\/media\/.+\.png$/.test(name));
  expect(media).toHaveLength(2);
  const xml = await zip.file('xl/worksheets/sheet2.xml')!.async('string');
  expect(/<sheetPr>(.*?)<\/sheetPr>/.exec(xml)?.[1]?.match(/<\w+/g)).toEqual([
    '<outlinePr',
    '<pageSetUpPr',
  ]);
  expect(errors).toEqual([]);
});

test('Xuất Excel exports the period and scope just picked, with no Lọc', async ({ page }) => {
  await openReports(page);
  await pickPeriodKind(page, 'Năm');
  await pickScope(page, { team: 'Bình Minh' });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất Excel' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe('bao-cao_2026_team-binh-minh_2026-09-15.xlsx');
  const workbook = await readWorkbook(file);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Tóm tắt',
    'Team – RM',
    'Theo mốc',
    'HĐ hủy',
    'Xu hướng',
    'Forecast',
    'Định nghĩa',
  ]);
  const title = workbook.getWorksheet('Theo mốc')!.getCell('A2').text;
  expect(title).toContain('Năm 2026');
  expect(title).toContain('Team Bình Minh');
});

test('the export line goes once another period or scope is picked', async ({ page }) => {
  await openReports(page);
  const exported = page.getByRole('status').filter({ hasText: 'Đã xuất báo cáo' });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất Excel' }).click();
  await download;
  await expect(exported).toBeVisible();

  // The numbers on screen are no longer those of the file the line names.
  await pickPeriodKind(page, 'Năm');
  await expect(exported).toHaveCount(0);
  await pickPeriodKind(page, 'Tháng');
  await expect(exported).toBeVisible();

  await pickScope(page, { team: 'Sao Mai' });
  await expect(exported).toHaveCount(0);
});

test('the export line is back with the period and scope it was exported for', async ({ page }) => {
  const { viewing } = await openReports(page);
  const exported = page.getByRole('status').filter({ hasText: 'Đã xuất báo cáo' });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất Excel' }).click();
  await download;
  await expect(exported).toBeVisible();

  // Year, then back to the month: the same period as the one exported, though made anew.
  await pickPeriodKind(page, 'Năm');
  await expect(exported).toHaveCount(0);
  await pickPeriodKind(page, 'Tháng');
  await expect(viewing).toContainText('Tháng 09/2026');
  await expect(exported).toBeVisible();
});

// E3b (mockup bao-cao.html `#arrive`, G3 đợt e điểm 8, 9; review of PR 1744 contrast of highlighted column).
test('from Tổng quan: every KPI tile opens its table and highlighted column in Sổ số; sidebar forgets it', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const tiles = [
    ['Tổng số HĐ', 'Kết quả'],
    ['Tỷ lệ hủy', 'Kết quả'],
    ['Tỷ lệ chốt', 'Chuyển đổi'],
    ['Chuyển RF', 'Chuyển đổi'],
    ['HĐ nộp', 'Chuyển đổi'],
    ['Case size', 'Chuyển đổi'],
  ] as const;

  for (const [label, table] of tiles) {
    await page.goto('/#/overview');
    await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
    await expect(periodName(page)).toHaveText('Tháng 08/2026');
    await page
      .getByRole('region', { name: 'Chỉ số của kỳ' })
      .getByRole('region', { name: label, exact: true })
      .click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
    await expect(periodName(page)).toHaveText('Tháng 08/2026');
    await expect(scopePill(page)).toHaveText('Toàn bộ');
    await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Sổ số');
    await expect(
      page
        .getByRole('radiogroup', { name: 'Bảng của Sổ số' })
        .getByRole('radio', { checked: true }),
    ).toHaveText(table);
    const grid = page.getByRole('table', { name: table });
    await expect(grid.locator('th[data-highlighted]')).toHaveText(label);
    const bodyRows = await grid.locator('tbody tr').count();
    await expect(grid.locator('td[data-highlighted]')).toHaveCount(bodyRows);
  }

  // Highlighted column meets WCAG AA (4.5:1) on Windows, macOS and brightest macOS glass (review of PR 1744).
  const conversion = page.getByRole('table', { name: 'Chuyển đổi' });
  const hiHeader = conversion.locator('th[data-highlighted]');
  const hiCell = conversion.locator('td[data-highlighted]').first();
  for (const os of ['win', 'mac'] as const) {
    await markOs(page, os);
    expect(await lowestContrast(hiHeader), `th ${os}`).toBeGreaterThanOrEqual(4.5);
    expect(await lowestContrast(hiCell), `td ${os}`).toBeGreaterThanOrEqual(4.5);
  }
  await onBrightestGlass(page);
  expect(await lowestContrast(hiHeader), 'th brightest glass').toBeGreaterThanOrEqual(4.5);
  expect(await lowestContrast(hiCell), 'td brightest glass').toBeGreaterThanOrEqual(4.5);

  // Switching tab clears the highlight; opening Báo cáo from the sidebar returns to Bản tin of today's month.
  await page
    .getByRole('radiogroup', { name: 'Bảng của Sổ số' })
    .getByRole('radio', { name: 'Kết quả' })
    .click();
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('[data-highlighted]'),
  ).toHaveCount(0);
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await expect(periodName(page)).toHaveText('Tháng 09/2026');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Bản tin');
  await openLedger(page);
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('[data-highlighted]'),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('from Tổng quan Điểm nhấn: luật 1/7 opens HĐ hủy, luật 6 opens Kết quả in Toàn bộ, luật 4 past month scrolls to KPI tháng', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });

  // Use a short viewport so the KPI tháng line starts below the fold and scrolling is really verified.
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto('/#/overview');
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(periodName(page)).toHaveText('Tháng 08/2026');

  // Luật 4 of a past month (Tháng 08/2026): Bản tin of August, KPI tháng line scrolled into viewport.
  const highlights = page.getByRole('region', { name: 'Điểm nhấn' });
  const targetLink = highlights.getByRole('link', { name: /mục tiêu tháng/ });
  await expect(targetLink).toBeVisible();
  await targetLink.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(periodName(page)).toHaveText('Tháng 08/2026');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Bản tin');
  const goalLine = firstPage(page).locator('p[data-highlighted]');
  await expect(goalLine).toContainText('KPI tháng');
  await expect(goalLine).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  // Luật 6 in Toàn bộ: Sổ số · Kết quả theo team, Doanh số highlighted.
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  const leadLink = highlights.getByRole('link', { name: /dẫn đầu doanh số/ });
  await expect(leadLink).toBeVisible();
  await leadLink.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(periodName(page)).toHaveText('Tháng 08/2026');
  await expect(scopePill(page)).toHaveText('Toàn bộ');
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('th[data-highlighted]'),
  ).toHaveText('Doanh số');

  // Luật 6 in a Team scope: widens to Toàn bộ, Sổ số · Kết quả theo team, Doanh số highlighted.
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await pickScope(page, { team: 'Sao Mai' });
  const rankLink = highlights.getByRole('link', { name: /đứng thứ \d+ \/ \d+ về doanh số/ });
  await expect(rankLink).toBeVisible();
  await rankLink.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(periodName(page)).toHaveText('Tháng 08/2026');
  await expect(scopePill(page)).toHaveText('Toàn bộ');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Sổ số');
  await expect(
    page.getByRole('radiogroup', { name: 'Bảng của Sổ số' }).getByRole('radio', { checked: true }),
  ).toHaveText('Kết quả');
  await expect(
    page.getByRole('radiogroup', { name: 'Cách xếp dòng' }).getByRole('radio', { checked: true }),
  ).toHaveText('Theo team');
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('th[data-highlighted]'),
  ).toHaveText('Doanh số');
  // Changing period clears the column highlight.
  await periodPill(page).getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('[data-highlighted]'),
  ).toHaveCount(0);

  // Luật 1 / 7 (cancelledPolicies): create a cancelled policy today so kỳ Ngày has a cancel highlight.
  await createKycCustomer(page, 'Lê Điểm Nhấn Hủy');
  const policies = page.getByRole('region', { name: 'Hợp đồng', exact: true });
  await policies.getByRole('button', { name: '+ Hợp đồng' }).first().click();
  const added = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  await added.getByRole('textbox', { name: /^Ngày nộp/ }).fill('20/08');
  await added.getByRole('textbox', { name: /^FYP nộp/ }).fill('120 tr');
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

  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await pickPeriodKind(page, 'Ngày');
  const cancelLink = highlights.getByRole('link', { name: /Tỷ lệ hủy|HĐ hủy/ });
  await expect(cancelLink).toBeVisible();
  await cancelLink.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Báo cáo');
  await expect(periodName(page)).toHaveText('15/09/2026');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Sổ số');
  await expect(
    page.getByRole('radiogroup', { name: 'Bảng của Sổ số' }).getByRole('radio', { checked: true }),
  ).toHaveText('HĐ hủy');
  await expect(page.getByRole('table', { name: 'HĐ hủy' })).toContainText('Lê Điểm Nhấn Hủy');

  // Opening Báo cáo from the sidebar afterwards opens Bản tin of today's month, no highlight.
  await nav.getByRole('link', { name: 'Tổng quan' }).click();
  await nav.getByRole('link', { name: 'Báo cáo' }).click();
  await expect(periodName(page)).toHaveText('Tháng 09/2026');
  await expect(reportFaces(page).getByRole('radio', { checked: true })).toHaveText('Bản tin');
  await expect(firstPage(page).locator('[data-highlighted]')).toHaveCount(0);
  await openLedger(page);
  await expect(
    page.getByRole('table', { name: 'Kết quả' }).locator('[data-highlighted]'),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

// E4 (Issue 1704, mockup bao-cao.html `#print`, `#mask`): light-paper preview toggle, OS print
// button with aria-disabled focus retention, `@media print` A4 rules, and unmasked customer names.
test('Xem bản in switches Bản tin to white paper and back; In… invokes print, keeps focus while busy, and reports errors', async ({
  page,
  context,
}) => {
  const errors = trackConsoleErrors(page);
  await page.addInitScript(() => {
    const state = {
      calls: 0,
      mode: 'pending' as 'pending' | 'fail',
      resolve: undefined as (() => void) | undefined,
    };
    (window as unknown as { p2cPrint: typeof state }).p2cPrint = state;
    window.print = () => {
      state.calls += 1;
      if (state.mode === 'fail') return Promise.reject(new Error('print unavailable')) as never;
      return new Promise<void>((resolve) => {
        state.resolve = resolve;
      }) as never;
    };
  });

  await page.goto('/#/reports');
  const preview = page.getByRole('button', { name: 'Xem bản in' });
  const printBtn = page.getByRole('button', { name: 'In…' });
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  await expect(printBtn).toBeVisible();

  const sheet = firstPage(page);
  const darkBg = await sheet.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(darkBg).not.toBe('rgb(255, 255, 255)');

  // Toggle Xem bản in on: white paper, navy headings, champagne-ink accents; no new window.
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'true');
  expect(context.pages()).toHaveLength(1);
  await expect(sheet).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(sheet).toHaveCSS('color', 'rgb(27, 36, 51)');
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveCSS('color', 'rgb(22, 36, 58)');
  await expect(sheet.getByRole('heading', { name: 'Nhận xét' })).toHaveCSS(
    'color',
    'rgb(122, 90, 18)',
  );
  expect(await lowestContrast(sheet.getByRole('heading', { level: 3 }))).toBeGreaterThanOrEqual(
    4.5,
  );
  expect(
    await lowestContrast(sheet.getByRole('heading', { name: 'Nhận xét' })),
  ).toBeGreaterThanOrEqual(4.5);

  // Toggle Xem bản in off: back to dark sheet.
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  await expect(sheet).toHaveCSS('background-color', darkBg);

  // Hidden on Sổ số, back on Bản tin.
  await openLedger(page);
  await expect(preview).toHaveCount(0);
  await expect(printBtn).toHaveCount(0);
  await reportFaces(page).getByRole('radio', { name: 'Bản tin' }).click();
  await expect(preview).toBeVisible();

  // In… stays focused via aria-disabled while an async print call (macOS Tauri shim) is pending.
  await pressButton(printBtn);
  const busyBtn = page.getByRole('button', { name: 'Đang mở hộp in…' });
  await expect(busyBtn).toHaveAttribute('aria-disabled', 'true');
  await expect(busyBtn).toBeFocused();
  await busyBtn.click({ force: true });
  await expect(busyBtn).toBeFocused();
  expect(
    await page.evaluate(
      () => (window as unknown as { p2cPrint: { calls: number } }).p2cPrint.calls,
    ),
  ).toBe(1);
  await page.evaluate(() =>
    (window as unknown as { p2cPrint: { resolve?: () => void } }).p2cPrint.resolve?.(),
  );
  await expect(printBtn).not.toHaveAttribute('aria-disabled', 'true');
  await expect(printBtn).toBeFocused();

  // Fallback error toast via i18n when printing fails.
  await page.evaluate(() => {
    (window as unknown as { p2cPrint: { mode: string } }).p2cPrint.mode = 'fail';
  });
  await printBtn.click();
  await expect(page.getByRole('alert')).toContainText('Không mở được hộp in');
  expect(errors).toEqual([]);
});

function pageBreaks(articles: Locator) {
  return articles.evaluateAll((nodes) =>
    nodes.map((node) => {
      const style = getComputedStyle(node);
      return style.breakAfter === 'page' || style.pageBreakAfter === 'always';
    }),
  );
}

/** Counts PDF pages and text-drawing operators (TJ/Tj) across decompressed streams. */
function pdfStats(pdf: Buffer) {
  const latin = pdf.toString('latin1');
  const pages = (latin.match(/\/Type \/Page\b/g) ?? []).length;
  let tj = 0;
  for (let i = 0; ;) {
    const start = latin.indexOf('stream\n', i);
    if (start === -1) break;
    const end = latin.indexOf('\nendstream', start);
    if (end === -1) break;
    try {
      const text = inflateSync(pdf.subarray(start + 7, end)).toString('latin1');
      tj += (text.match(/\b(?:TJ|Tj)\b/g) ?? []).length;
    } catch {
      /* non-flate stream */
    }
    i = end + 10;
  }
  return { pages, tj };
}

test('emulateMedia print: prints only Bản tin in light paper with page breaks and Trang n / 4 (RM: / 3)', async ({
  page,
  browserName,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/#/reports');
  // Preview toggle stays OFF: print still uses light paper.
  await expect(page.getByRole('button', { name: 'Xem bản in' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeHidden();
  await expect(page.getByRole('banner')).toBeHidden();
  await expect(reportFaces(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Xem bản in' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'In…' })).toBeHidden();

  const articles = page.getByRole('article', { name: /^Trang \d+ \// });
  await expect(articles).toHaveCount(4);
  for (let i = 0; i < 4; i += 1) {
    const one = articles.nth(i);
    await expect(one).toBeVisible();
    await expect(one).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(one).toHaveCSS('color', 'rgb(27, 36, 51)');
    await expect(one).toContainText(`Trang ${i + 1} / 4`);
  }
  await expect(firstPage(page).getByRole('heading', { level: 3 })).toHaveCSS(
    'color',
    'rgb(22, 36, 58)',
  );
  // Pages 1..3 force a page break after; last page does not add a blank trailing sheet.
  expect(await pageBreaks(articles)).toEqual([true, true, true, false]);
  const sheetFooters = () =>
    articles.evaluateAll((nodes) =>
      nodes.map((node) => {
        const sheet = node.getBoundingClientRect();
        const foot = node.querySelector('footer')!.getBoundingClientRect();
        return {
          height: Math.round(sheet.height),
          gap: Math.round(Math.abs(sheet.bottom - foot.bottom)),
        };
      }),
    );
  // Windows WebView2 stretches each sheet to A4 printable height (271mm ≈ 1024px) with footer at
  // the bottom; macOS WKWebView uses 250mm (≈ 945px) so `<footer>` stays pinned at the bottom of
  // both US Letter (255.4mm printable) and A4 without spilling onto blank trailing sheets.
  const os = await page.evaluate(() => document.documentElement.dataset.os);
  const [minH, maxH] = os === 'mac' ? [940, 952] : [1020, 1030];
  for (const one of await sheetFooters()) {
    expect(one.height).toBeGreaterThanOrEqual(minH);
    expect(one.height).toBeLessThanOrEqual(maxH);
    expect(one.gap).toBeLessThanOrEqual(2);
  }
  // RM rows stay indented under team rows in print; Cancelled stays together without orphaning its heading.
  await expect(secondPage(page).locator('tr[data-rm] > th').first()).toHaveCSS(
    'padding-left',
    '18px',
  );
  await expect(secondPage(page).getByRole('region', { name: 'HĐ hủy trong kỳ' })).toHaveCSS(
    'break-inside',
    'avoid',
  );
  // Table headers repeat across pages and wrappers drop scroll clipping.
  const tablePrint = await firstPage(page)
    .locator('table')
    .first()
    .evaluate((table) => ({
      thead: getComputedStyle(table.querySelector('thead')!).display,
      overflowX: getComputedStyle(table.parentElement!).overflowX,
    }));
  expect(tablePrint).toEqual({ thead: 'table-header-group', overflowX: 'visible' });

  // Chromium / Edge (WebView2 engine): verify actual A4 PDF page count and zero browser header/footer.
  if (browserName === 'chromium') {
    const withHf = pdfStats(await page.pdf({ preferCSSPageSize: true, displayHeaderFooter: true }));
    const withoutHf = pdfStats(
      await page.pdf({ preferCSSPageSize: true, displayHeaderFooter: false }),
    );
    expect(withHf.pages).toBe(4);
    expect(withHf.tj).toBeGreaterThan(0);
    expect(withHf.tj).toBe(withoutHf.tj);

    // Simulate macOS (`data-os="mac"`) on tighter US Letter printable bounds (255.4 mm): still 4 sheets
    // with footer pinned at 250 mm (no 4 -> 8 spill).
    await page.evaluate(() => {
      document.documentElement.dataset.os = 'mac';
    });
    for (const one of await sheetFooters()) {
      expect(one.height).toBeGreaterThanOrEqual(940);
      expect(one.height).toBeLessThanOrEqual(952);
      expect(one.gap).toBeLessThanOrEqual(2);
    }
    const macLetterPdf = pdfStats(
      await page.pdf({
        format: 'Letter',
        preferCSSPageSize: false,
        margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
      }),
    );
    expect(macLetterPdf.pages).toBe(4);
    await page.evaluate((saved) => {
      if (saved) document.documentElement.dataset.os = saved;
    }, os);
  }

  // RM scope (Tháng): 3 pages, Trang n / 3, breaks on pages 1..2.
  await page.emulateMedia({ media: 'screen' });
  await pickFirstRm(page, 'Sao Mai');
  await page.emulateMedia({ media: 'print' });
  await expect(articles).toHaveCount(3);
  for (let i = 0; i < 3; i += 1) {
    await expect(articles.nth(i)).toContainText(`Trang ${i + 1} / 3`);
  }
  expect(await pageBreaks(articles)).toEqual([true, true, false]);
  if (browserName === 'chromium') {
    const rmPdf = pdfStats(await page.pdf({ preferCSSPageSize: true, displayHeaderFooter: true }));
    expect(rmPdf.pages).toBe(3);

    // Worst-case Page 2 (Toàn bộ · Năm: 30 RM + 5 cancelled policies) still fits on 4 A4 sheets.
    await page.emulateMedia({ media: 'screen' });
    await pickScope(page, 'all');
    await pickPeriodKind(page, 'Năm');
    await page.emulateMedia({ media: 'print' });
    const yearPdf = pdfStats(
      await page.pdf({ preferCSSPageSize: true, displayHeaderFooter: true }),
    );
    expect(yearPdf.pages).toBe(4);
  }
  await page.emulateMedia({ media: 'screen' });
  expect(errors).toEqual([]);
});

test('print of a Year: an RM on 3 sheets, a team on 4, as the foot says, the year before too', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'page.pdf() is only in Chromium');
  const errors = trackConsoleErrors(page);
  await page.goto('/#/reports');
  await pickPeriodKind(page, 'Năm');
  const pages = page.getByRole('article', { name: /^Trang \d+ \// });
  const lastFoot = pages.last().locator('footer');
  const printed: Record<string, number> = {};
  for (const year of ['2026', '2025']) {
    if (year === '2025') await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
    await expect(periodName(page)).toContainText(year);
    for (const [who, sheets] of [
      ['RM', 3],
      ['Team', 4],
    ] as const) {
      // Hoàng Văn Nam: three cancelled policies this year, as many as any RM of the seed.
      if (who === 'RM') await pickScope(page, { team: 'Sao Mai', rm: 'Hoàng Văn Nam' });
      else await pickScope(page, { team: 'Bình Minh' });
      await expect(lastFoot).toContainText(`Trang ${sheets} / ${sheets}`);
      printed[`${who} ${year}`] = pdfStats(await page.pdf({ preferCSSPageSize: true })).pages;
    }
  }
  expect(printed).toEqual({ 'RM 2026': 3, 'Team 2026': 4, 'RM 2025': 3, 'Team 2025': 4 });
  expect(errors).toEqual([]);
});

test('customer mask on: Bản tin stays masked on screen, shows full name in Xem bản in and print', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/#/reports');
  await pickPeriodKind(page, 'Năm');
  const customer = secondPage(page)
    .getByRole('region', { name: 'HĐ hủy trong kỳ' })
    .getByRole('table')
    .getByRole('row')
    .nth(1)
    .getByRole('cell')
    .nth(1);
  const fullName = (await customer.innerText()).trim();
  expect(fullName).not.toBe('');

  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();
  // Dark screen (preview off): masked initials only, no full name exposed.
  await expect(customer).toHaveText(/^(\p{Lu}\. )*\p{Lu}\.$/u, { useInnerText: true });
  expect(await fullNamesShown(page, [fullName])).toEqual([]);

  // Light-paper preview on: full customer name shown.
  const preview = page.getByRole('button', { name: 'Xem bản in' });
  await preview.click();
  await expect(customer).toHaveText(fullName, { useInnerText: true });

  // Preview off again, then emulateMedia print: full customer name in print even while masked.
  await preview.click();
  await expect(customer).toHaveText(/^(\p{Lu}\. )*\p{Lu}\.$/u, { useInnerText: true });
  expect(await fullNamesShown(page, [fullName])).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(customer).toHaveText(fullName, { useInnerText: true });
  await page.emulateMedia({ media: 'screen' });
  expect(errors).toEqual([]);
});

// Review notes, T-591 (mockup bao-cao.html `#print`, ui2.css `.paper.light .b-out`): the navy of
// the logo needs no outline on white, so light paper and print show its bare pieces. The images of
// the tree and of "Heritas": the outlined ones 44 and 112 px wide a scale (`Brand`), the bare ones
// 264 and 450; the line "L-CRM" is one image, 395, in both (review of PR 1846: every image read).
// Review notes, T-620 (ui2.css `.paper .brand { padding: 0; }`): the logo stands at the edge of the
// words of the page, with none of the room of the sidebar's; the line "L-CRM", one image in each,
// 52 px in (the tree, 42 px, then 10 px), so turning Xem bản in moves nothing.
test('the letterhead shows the outlined logo on the dark page, the bare one on light paper and in print, flush with the page each time', async ({
  page,
}) => {
  await page.goto('/#/reports');
  const place = () =>
    firstPage(page)
      .getByRole('img', { name: 'Heritas L-CRM' })
      .evaluate((logo) => {
        const edge = logo.closest('header')!.getBoundingClientRect();
        const line = [...logo.querySelectorAll('img')].at(-1)!.getBoundingClientRect();
        return {
          padding: getComputedStyle(logo).padding,
          line: [line.left - edge.left, line.top - edge.top].map(Math.round),
        };
      });
  const FLUSH = { padding: '0px', line: [52, 31] };
  const widths = () =>
    firstPage(page)
      .getByRole('img', { name: 'Heritas L-CRM' })
      .locator('img')
      .evaluateAll((images: HTMLImageElement[]) => images.map((img) => img.naturalWidth));
  const BARE = [264, 450, 395];
  const outlined = async () =>
    (await widths()).map((width, at) => (width > 0 && width < BARE[at]! ? 'outlined' : width));
  await expect.poll(outlined).toEqual(['outlined', 'outlined', 395]);
  expect(await place()).toEqual(FLUSH);

  const preview = page.getByRole('button', { name: 'Xem bản in' });
  await preview.click();
  await expect.poll(widths).toEqual(BARE);
  expect(await place()).toEqual(FLUSH);
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(outlined).toEqual(['outlined', 'outlined', 395]);
  expect(await place()).toEqual(FLUSH);

  await page.emulateMedia({ media: 'print' });
  await expect.poll(widths).toEqual(BARE);
  expect(await place()).toEqual(FLUSH);
  await page.emulateMedia({ media: 'screen' });
});

// Review notes, T-591: what print lays flat or leaves off the paper is marked so where it is drawn
// (`data-print-flow`, `data-print-hide`), not found by the shape of the page: the save warning
// and a toast stay off, the shell and the face of Báo cáo lie flat around Bản tin.
test('print leaves the save warning and a toast off the paper, and lays flat what holds Bản tin', async ({
  page,
}) => {
  await asExe(page);
  await page.goto('/#/team');
  await page.evaluate(() => (window.exe.failSaves = true));
  await page.getByRole('button', { name: '+ Team' }).click();
  const dialog = page.getByRole('dialog', { name: 'Team mới' });
  await dialog.getByRole('textbox', { name: 'Tên team' }).fill('Ban Mai');
  await dialog.getByRole('button', { name: 'Tạo team' }).click();
  const warning = page.getByRole('alert').filter({ hasText: 'Chưa lưu được dữ liệu vào file' });
  await expect(warning).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Báo cáo' })
    .click();
  await holdClock(page);
  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();
  const toast = page.locator('[aria-live]').filter({ hasText: 'Đang che tên khách hàng' });
  await expect(toast).toBeVisible();

  await page.emulateMedia({ media: 'print' });
  await expect(warning).toBeHidden();
  await expect(toast).toBeHidden();
  await expect(firstPage(page)).toBeVisible();
  const flat = page.locator('[data-print-flow]');
  await expect(flat).toHaveCount(3);
  expect(
    await flat.evaluateAll((parts) => parts.map((part) => getComputedStyle(part).display)),
  ).toEqual(['block', 'block', 'block']);
  await page.emulateMedia({ media: 'screen' });
  await expect(warning).toBeVisible();
});

// Review of PR 1846: Sổ số, printed by Ctrl+P, is no Bản tin: nothing of it lies flat, and its
// four numbers keep their gap of 16 px over the table under them.
test('print of Sổ số keeps the gap between its cards', async ({ page }) => {
  const { summary } = await openReports(page);
  await page.emulateMedia({ media: 'print' });
  const gap = await summary.evaluate(
    (card) =>
      card.nextElementSibling!.getBoundingClientRect().top - card.getBoundingClientRect().bottom,
  );
  expect(Math.round(gap)).toBe(16);
  await page.emulateMedia({ media: 'screen' });
});
