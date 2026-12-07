import { expect, test, type Page } from './fixtures';
import {
  amountOf,
  holdClock,
  openLedger,
  pastTheWindow,
  periodPill,
  pickCustomPeriod,
  pickFirstRm,
  pickPeriodKind,
  pickScope,
  readWorkbook,
  reportFaces,
  screenSub,
  trackConsoleErrors,
} from './support';

// The e2e build pins today to Tuesday 15/09/2026 (playwright.config.ts): September is in progress.
/** Báo cáo on Sổ số, the tables of before E3a: Tổng hợp, then Theo team / RM / mốc. */
async function openReports(page: Page) {
  await page.goto('/#/reports');
  await openLedger(page);
  return {
    // The line under the name of the screen: the period, the days counted, the scope.
    viewing: screenSub(page),
    summary: page.getByRole('table', { name: 'Tổng hợp' }),
    tables: page.getByRole('radiogroup', { name: 'Bảng báo cáo' }),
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
  await expect(page.getByRole('table', { name: 'Tổng hợp' })).toHaveCount(0);

  await faces.getByRole('radio', { name: 'Sổ số' }).click();
  await expect(page.getByRole('table', { name: 'Tổng hợp' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await pickPeriodKind(page, 'Năm');
  await expect(faces.getByRole('radio', { checked: true })).toHaveText('Sổ số');
  await expect(page.getByRole('table', { name: 'Tổng hợp' })).toBeVisible();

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

  // The numbers are those of Sổ số: Tổng số HĐ and Doanh số of Tổng hợp.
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
  const summary = page.getByRole('table', { name: 'Tổng hợp' });
  const columns = await summary.getByRole('row').nth(1).getByRole('columnheader').allTextContents();
  const cells = summary.getByRole('row').nth(2).getByRole('cell');
  await expect(cells.nth(columns.indexOf('Tổng số HĐ'))).toHaveText(net);
  await expect(cells.nth(columns.indexOf('Doanh số'))).toHaveText(revenue);

  // The lead under the sentence (mockup `leadText`), from the numbers above it and Theo team:
  // the policies after those cancelled, the team in front, Tỷ lệ hủy and its change, Tỷ lệ chốt.
  const byTeam = page.getByRole('table', { name: 'Theo team' });
  const sales = (
    await byTeam.getByRole('row').nth(1).getByRole('columnheader').allTextContents()
  ).indexOf('Doanh số');
  const teams: { name: string; revenue: string }[] = [];
  for (const row of await byTeam
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader') })
    .all()) {
    const name = (await row.getByRole('rowheader').textContent()) ?? '';
    if (name !== 'Tổng') {
      teams.push({ name, revenue: (await row.getByRole('cell').nth(sales).textContent()) ?? '' });
    }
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
  const name = (await customer.textContent()) ?? '';
  await page.getByRole('button', { name: 'Che tên khách hàng' }).click();
  await expect(customer).toHaveText(/^(\p{Lu}\. )*\p{Lu}\.$/u);
  await expect(customer).not.toHaveText(name);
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

test('a Báo cáo that fails to draw says so in its own words; Thử lại draws it again', async ({
  page,
}) => {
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
  // Opened from another screen: the data is read at startup, under another hash.
  await page.goto('/#/customers');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Báo cáo' }).click();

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
  ).toBeVisible();
  expect(await pastTheWindow(page)).toEqual([]);
  await pickFirstRm(page, 'Sao Mai');
  await pickPeriodKind(page, 'Tháng');
  await expect(thirdPage(page).getByRole('region', { name: 'Định nghĩa chỉ số' })).toBeVisible();
  expect(await pastTheWindow(page)).toEqual([]);
});

test('Toàn bộ: Tổng hợp over Theo team, and Theo RM can be chosen', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const { viewing, summary, tables } = await openReports(page);

  await expect(viewing).toHaveText('Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ');
  // A period or scope picked applies at once: no "Lọc" (ADR-0013 appendix 11/11/2026 §5).
  await expect(page.getByRole('button', { name: 'Lọc', exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Tổng hợp' })).toContainText('Toàn bộ · 30 RM');
  // The second table has a heading of its own in the list of headings (DR6-187).
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Tổng hợp', 'Theo team']);
  await expect(summary.getByRole('rowheader')).toHaveText(['Toàn bộ']);
  await expect(summary.getByRole('columnheader', { name: 'Kết quả · tới hôm nay' })).toBeVisible();
  await expect(summary.getByRole('columnheader', { name: 'Mất cơ hội' })).toBeVisible();
  // Part B after HĐ phát hành; Doanh số is FYP phát hành − FYP hủy (spec Phase 6 §4.4).
  const columns = await summary.getByRole('row').nth(1).getByRole('columnheader').allTextContents();
  expect(columns.slice(columns.indexOf('HĐ phát hành'), columns.indexOf('Tỷ lệ chốt') + 1)).toEqual(
    [
      'HĐ phát hành',
      'HĐ hủy',
      'Tổng số HĐ',
      'FYP phát hành',
      'FYP hủy',
      'Doanh số',
      'Tỷ lệ hủy',
      'Tỷ lệ chốt',
    ],
  );
  const cells = await summary.getByRole('row').nth(2).getByRole('cell').allTextContents();
  const cell = (name: string) => cells[columns.indexOf(name)]!;
  const count = (name: string) => Number(cell(name).replace(/,/g, ''));
  expect(cell('Tỷ lệ hủy')).toMatch(/^[\d.,]+%$/);
  expect(count('Tổng số HĐ')).toBe(count('HĐ phát hành') - count('HĐ hủy'));

  await expect(tables.getByRole('radio')).toHaveText(['Theo team', 'Theo RM', 'Theo mốc']);
  await expect(tables.getByRole('radio', { checked: true })).toHaveText('Theo team');
  const byTeam = page.getByRole('table', { name: 'Theo team' });
  await expect(byTeam.getByRole('rowheader')).toHaveCount(4);
  await expect(byTeam.getByRole('rowheader').last()).toHaveText('Tổng');

  await tables.getByRole('radio', { name: 'Theo RM' }).click();
  const byRm = page.getByRole('table', { name: 'Theo RM' });
  await expect(byRm.getByRole('rowheader')).toHaveCount(31);
  await expect(page.getByRole('region', { name: 'Theo RM' })).toContainText(
    '30 RM · thứ tự theo team rồi tên',
  );
  expect(errors).toEqual([]);
});

test('scrolled sideways, Theo RM keeps the RM name and every figure of Tổng readable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  const { tables } = await openReports(page);
  await tables.getByRole('radio', { name: 'Theo RM' }).click();
  const table = page.getByRole('table', { name: 'Theo RM' });
  await expect(table.getByRole('rowheader')).toHaveCount(31);

  // Scrolled to the far right: the RM name stays at the left edge, and every cell of the first RM
  // row and of Tổng whose middle is right of the RM column is the element seen there, not covered.
  const seen = await table.evaluate((element) => {
    const box = element.parentElement!;
    const rows = [
      element.querySelector('tbody tr')!,
      element.querySelector('tbody tr:last-child')!,
    ];
    const covered: string[] = [];
    for (const row of rows) {
      row.scrollIntoView({ block: 'center' });
      box.scrollLeft = box.scrollWidth;
      const view = box.getBoundingClientRect();
      const rmColumn = rows[0]!.querySelector('th')!.getBoundingClientRect();
      if (rmColumn.left !== view.left) covered.push('RM name moved');
      for (const cell of row.querySelectorAll('td')) {
        const rect = cell.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        if (x <= rmColumn.right || x >= view.right) continue;
        if (document.elementFromPoint(x, y) !== cell) covered.push(cell.textContent ?? '');
      }
    }
    return { scrolled: box.scrollLeft > 0, covered };
  });
  expect(seen).toEqual({ scrolled: true, covered: [] });
});

test('Team Bình Minh has no Theo team, and Theo RM lists its 10 RM', async ({ page }) => {
  const { viewing, summary, tables } = await openReports(page);

  await pickScope(page, { team: 'Bình Minh' });

  await expect(viewing).toContainText('· Team Bình Minh');
  await expect(summary.getByRole('rowheader')).toHaveText(['Team Bình Minh']);
  await expect(tables.getByRole('radio')).toHaveText(['Theo RM', 'Theo mốc']);
  const byRm = page.getByRole('table', { name: 'Theo RM' });
  await expect(byRm.getByRole('rowheader')).toHaveCount(11);
  await expect(byRm.getByRole('row').filter({ hasText: 'Bình Minh' })).toHaveCount(10);
});

test('RM · Năm: Tổng hợp and Theo mốc of 12 months, the months after today "—"', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const { viewing, summary, tables } = await openReports(page);

  await pickFirstRm(page);
  await pickPeriodKind(page, 'Năm');

  // NT-TQ-22, NT-BC-09: the year in progress, then its days set off by a dot (mockup 2e).
  await expect(viewing).toHaveText(/^Năm 2026 · 01\/01 – 15\/09\/2026 · RM \S/);
  await expect(summary).toBeVisible();
  await expect(tables.getByRole('radio')).toHaveText(['Theo mốc']);
  await expect(page.getByRole('table')).toHaveCount(2);
  const byMark = page.getByRole('table', { name: 'Theo mốc' });
  await expect(page.getByRole('region', { name: 'Theo mốc' })).toContainText('12 mốc');
  await expect(byMark.getByRole('rowheader')).toHaveText([
    ...Array.from({ length: 8 }, (_, index) => `Tháng ${index + 1}`),
    'Tháng 9 (tới 15/09)',
    'Tháng 10',
    'Tháng 11',
    'Tháng 12',
  ]);
  // A month after today: its appointments counted (Dự kiến), the results and KH "—".
  const december = byMark.getByRole('row', { name: /^Tháng 12/ }).getByRole('cell');
  await expect(december.nth(4)).not.toHaveText('—');
  for (let index = 5; index < 22; index += 1) await expect(december.nth(index)).toHaveText('—');
  const august = byMark.getByRole('row', { name: /^Tháng 8/ }).getByRole('cell');
  await expect(august.nth(5)).not.toHaveText('—');
  expect(errors).toEqual([]);
});

test('a new period or scope applies at once: the tables change with no Lọc', async ({ page }) => {
  const { viewing, summary } = await openReports(page);
  const month = await summary.textContent();

  await pickPeriodKind(page, 'Năm');
  await expect(viewing).toContainText('Năm 2026');
  await expect(summary).not.toHaveText(month ?? '');
  const year = await summary.textContent();

  // ‹ on the pill: one period back.
  await periodPill(page).getByRole('button', { name: 'Kỳ trước' }).click();
  await expect(viewing).toHaveText('Năm 2025 · Toàn bộ');
  await expect(summary).not.toHaveText(year ?? '');
  const lastYear = await summary.textContent();

  await pickScope(page, { team: 'Sao Mai' });
  await expect(viewing).toHaveText('Năm 2025 · Team Sao Mai');
  await expect(summary).not.toHaveText(lastYear ?? '');
});

test('Xuất Excel downloads the report of the period and scope viewed, a sheet per table', async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await openReports(page);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất Excel' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe('bao-cao_2026-09_toan-bo_2026-09-15.xlsx');
  await expect(page.getByRole('status').filter({ hasText: 'Đã xuất báo cáo' })).toHaveText(
    'Đã xuất báo cáo · 4 sheet: bao-cao_2026-09_toan-bo_2026-09-15.xlsx',
  );

  // The file itself opens, and Theo team holds the rows and counts of the table on screen.
  const workbook = await readWorkbook(file);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Tổng hợp',
    'Theo team',
    'Theo RM',
    'Theo mốc',
  ]);
  const sheet = workbook.getWorksheet('Theo team')!;
  expect(sheet.getCell('A1').text).toBe(
    'Báo cáo Theo team · Tháng 09/2026 (MTD 01/09 – 15/09/2026) · Toàn bộ · xuất 15/09/2026',
  );
  const onScreen = page.getByRole('table', { name: 'Theo team' }).getByRole('row');
  const rows = await onScreen.evaluateAll((trs) =>
    trs.slice(2).map((tr) => [...tr.children].map((cell) => cell.textContent ?? '')),
  );
  expect(rows).toHaveLength(4);
  rows.forEach((cells, index) => {
    const row = sheet.getRow(4 + index);
    expect(row.getCell(1).value).toBe(cells[0]);
    // Đã gặp … Chuyển RF, HĐ nộp: counts, written on screen with a thousands dot.
    for (const column of [2, 3, 4, 5, 6, 7, 8]) {
      expect(row.getCell(column).value, `${cells[0]} column ${column}`).toBe(
        Number(cells[column - 1]!.replace(/\./g, '')),
      );
    }
  });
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
    'Tổng hợp',
    'Theo RM',
    'Theo mốc',
  ]);
  const title = workbook.getWorksheet('Tổng hợp')!.getCell('A1').text;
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
