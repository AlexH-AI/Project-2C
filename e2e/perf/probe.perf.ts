import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import {
  aiCustomer,
  backupSkipped,
  browserPid,
  clockShift,
  dataDay,
  loadDataError,
  markdownTable,
  parseRun,
  readProcessList,
  toRun,
  webviewMemory,
  type Measure,
  type Unit,
} from './stats';

// The operations of spec Phase 6 §5.2 on the exe release holding the load data (§5.1), through
// its WebView2 debug port. Steps and options: e2e/perf/README.md. Each time runs from the action
// to the frame after the screen shows its result, as the Phase 4 measures did
// (docs/metrics/phase-4.md, "Đo đầu-cuối"). The names are the keys two runs compare on: keep them.

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CDP = process.env.PERF_CDP ?? 'http://127.0.0.1:9222';
const RUNS = Number(process.env.PERF_RUNS ?? 5);
const BACKUP = resolve(
  ROOT,
  process.env.PERF_BACKUP ?? '.local/load-data/load-2026-10-12-seed6.p2cbackup',
);
const STAMP = new Date().toISOString().slice(0, 16).replace(/\D/g, '');
const OUT = resolve(ROOT, process.env.PERF_OUT ?? `.local/perf/perf-${STAMP}.json`);
const BASE = process.env.PERF_BASE;
/** Nhóm C of the Phase 1–4 deep review: a screen operation under 200 ms on the load data. */
const SCREEN_LIMIT = 200;
/** How long a detached write waits before it starts: time to drop the debugger first. */
const DETACH_DELAY = 1_000;
/** How many months Lịch hẹn may step back for one with enough met days (metDays). */
const MONTHS_BACK = 12;
/** And years, for one with enough met appointments (metYear): the load data has a year of history. */
const YEARS_BACK = 1;
/** What to do when metDays or metYear finds no month or year with enough met appointments. */
const MORE_MET =
  'Import the file PERF_BACKUP names, whose day the app runs on (e2e/perf/README.md, steps 3 and ' +
  '4), or lower PERF_RUNS.';
/** The thresholds the Owner set for Tạo lịch hẹn tiếp theo (docs/metrics/phase-6.md). */
const NEXT_LIMIT = { month: 300, year: 1_300 };

/** What the screen shows once an operation is done: an element, with a text, or gone. */
interface Ready {
  selector: string;
  text?: string;
  absent?: boolean;
}

interface Timing {
  /**
   * Click the element marked `data-p2c-perf`, type `text` at the end of that field, go to a hash,
   * or time from the page's start.
   */
  action: 'click' | 'type' | 'hash' | 'load';
  text?: string;
  hash?: string;
  ready?: Ready;
  /** Also wait for the file save the operation starts, and report its time. */
  saves?: boolean;
  /** Starts after this delay and leaves the result in `window.p2cPerf`, for a detached run. */
  delay?: number;
}

interface Timed {
  ms?: number;
  save?: number;
  error?: string;
}

declare global {
  interface Window {
    p2cPerf?: Timed;
  }
}

/** Runs in the page: no reference to anything outside it. */
async function timeInPage({
  action,
  text,
  hash,
  ready,
  saves,
  delay,
}: Timing): Promise<Timed | null> {
  const met = () => {
    if (!ready) return true;
    const hit = [...document.querySelectorAll(ready.selector)].some(
      (element) => ready.text === undefined || (element.textContent ?? '').includes(ready.text),
    );
    return ready.absent ? !hit : hit;
  };
  const saved = () => performance.getEntriesByName('p2c:db-save', 'measure');
  // A hidden or covered window paints no frames: say so rather than wait for ever.
  const frame = () =>
    new Promise<boolean>((resolve) => {
      requestAnimationFrame(() => resolve(true));
      setTimeout(() => resolve(false), 2_000);
    });
  const run = async (): Promise<Timed> => {
    const target = document.querySelector<HTMLElement>('[data-p2c-perf]');
    target?.removeAttribute('data-p2c-perf');
    if (action === 'click' && !target) return { error: 'no element to click' };
    if (action === 'type' && !(target instanceof HTMLInputElement)) return { error: 'no field' };
    const saves0 = saved().length;
    const start = action === 'load' ? 0 : performance.now();
    if (action === 'click') target?.click();
    if (action === 'type' && target instanceof HTMLInputElement) {
      // As a key does: the value through the setter React reads, then the input event.
      const value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      value?.set?.call(target, target.value + (text ?? ''));
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (action === 'hash') location.hash = hash ?? '';
    // Checked before each paint; the time is taken once that frame is painted.
    do {
      if (!(await frame())) return { error: 'no frame painted: keep the exe window in front' };
      if (performance.now() - start > 60_000) return { error: 'not done after 60 s' };
    } while (!met());
    await new Promise((resolve) => setTimeout(resolve));
    const ms = performance.now() - start;
    if (!saves) return { ms };
    while (saved().length === saves0) {
      if (performance.now() - start > 60_000) return { ms, error: 'no file save after 60 s' };
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return { ms, save: saved().at(-1)?.duration };
  };
  if (delay === undefined) return run();
  window.p2cPerf = undefined;
  setTimeout(() => void run().then((result) => (window.p2cPerf = result)), delay);
  return null;
}

const measures = new Map<string, Measure & { samples: number[] }>();
function add(name: string, unit: Unit, value: number, limit?: number) {
  const measure = measures.get(name) ?? { name, unit, samples: [], limit };
  measure.samples.push(value);
  process.stdout.write(`  ${name} #${measure.samples.length}: ${value.toFixed(1)} ${unit}\n`);
  measures.set(name, measure);
}

let browser: Browser;
let page: Page;
/** The day of the load data (dataDay), yyyy-mm-dd: the app runs on it while the probe measures. */
let day: string;

/**
 * Runs in the page before the app: its clock shows another day, at the same time of day. The load
 * data stops at its anchor, so around the machine's today the periods are empty or nearly, and a
 * run would measure another thing each month (REVIEW of PR #2157). Only `Date` changes: what times
 * the operations (performance.now, frames, timers) stays real, which Playwright's clock replaces.
 */
function setClock(shift: number) {
  const Real = Date;
  class Shifted extends Real {
    constructor(...args: [] | [number]) {
      if (args.length === 0) super(Real.now() + shift);
      else super(...args);
    }
    static override now() {
      return Real.now() + shift;
    }
  }
  window.Date = Shifted as DateConstructor;
}

/** Stops when the page is not on the day of the load data: it would measure other periods. */
async function checkDay() {
  const shown = await page.evaluate(() => new Date().toLocaleDateString('sv'));
  if (shown !== day) {
    throw new Error(`The app is on ${shown}, not on ${day}, the day of ${BACKUP}.`);
  }
}

async function connect() {
  try {
    browser = await chromium.connectOverCDP(CDP, { timeout: 10_000 });
  } catch (error) {
    throw new Error(
      `No WebView2 debug port at ${CDP}: start the exe release with ` +
        'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222 (e2e/perf/README.md, ' +
        `step 2), or set PERF_CDP. ${String(error).split('\n')[0]}`,
      { cause: error },
    );
  }
  const found = browser
    .contexts()
    .flatMap((context) => context.pages())
    .find((p) => p.url().startsWith('http://tauri.localhost/'));
  if (!found) {
    await browser.close();
    throw new Error(`${CDP} answers, but no window of the exe (http://tauri.localhost/) is open.`);
  }
  page = found;
  // For the reloads from here on; it ends with this connection.
  await page.addInitScript(setClock, clockShift(day, new Date()));
}

async function time(name: string, timing: Timing): Promise<Timed> {
  const result = await page.evaluate(timeInPage, timing);
  if (!result || result.error || result.ms === undefined) {
    throw new Error(`${name}: ${result?.error ?? 'no result'}`);
  }
  return result;
}

const mark = (target: Locator) => target.evaluate((el) => el.setAttribute('data-p2c-perf', ''));

/** A screen operation: the click, to the frame after it. */
async function click(name: string, target: Locator, ready?: Ready, limit = SCREEN_LIMIT) {
  await mark(target);
  add(name, 'ms', (await time(name, { action: 'click', ready })).ms as number, limit);
}

/**
 * A write: the debugger slows the file commands through IPC (Phase 4), so the click runs in the
 * page after the probe has disconnected, and the probe reads the time once it connects again.
 * Also for a screen of many SQL reads, which DevTools slows as well (DR6-98).
 */
async function detached(
  name: string,
  target: Locator,
  ready: Ready,
  saves = false,
  limit?: number,
) {
  await mark(target);
  const timing: Timing = { action: 'click', ready, saves, delay: DETACH_DELAY };
  await page.evaluate(timeInPage, timing);
  await browser.close();
  await new Promise((resolve) => setTimeout(resolve, DETACH_DELAY + 3_000));
  await connect();
  const handle = await page.waitForFunction(() => window.p2cPerf, null, {
    polling: 100,
    timeout: 60_000,
  });
  const result = (await handle.jsonValue()) as Timed;
  if (result.error || result.ms === undefined) throw new Error(`${name}: ${result.error}`);
  add(name, 'ms', result.ms, limit);
  if (result.save !== undefined) add('db.save', 'ms', result.save);
}

async function go(hash: string) {
  await page.evaluate((h) => (location.hash = h), hash);
  await expect(page.getByRole('main')).toBeVisible();
}

const dialogGone = { selector: 'dialog[open]', absent: true };
const status = (text: string) => ({ selector: '[role="status"]', text });

// Built on the page at hand: a detached write connects again, to a new page object.
const kind = (name: string) =>
  page.getByRole('radiogroup', { name: 'Loại kỳ' }).getByRole('radio', { name });
const list = () => page.getByRole('table', { name: 'Danh sách lịch hẹn' });
/**
 * The met rows of the list, read from the Trạng thái cell: not a row whose customer name, say,
 * holds "Đã gặp" (DR6-177). The ones metYear counts are the ones next-year picks from.
 */
async function metRows(): Promise<Locator> {
  const header = list().getByRole('columnheader', { name: 'Trạng thái', exact: true });
  const column = await header.evaluate((th) => (th as HTMLTableCellElement).cellIndex);
  const met = page.getByRole('cell').nth(column).getByText('Đã gặp', { exact: true });
  return list().getByRole('row').filter({ has: met });
}
const calendar = () => page.getByRole('region', { name: /^Lịch tháng/ });
const detail = () => page.getByRole('complementary', { name: 'Chi tiết lịch hẹn' });
const inDay = () => page.getByRole('region', { name: /^Trong ngày/ }).getByRole('listitem');
const dateHeader = () => list().getByRole('columnheader', { name: 'Ngày' });
const byDate = () => dateHeader().getByRole('button');
const yearHeading = () => page.getByRole('region', { name: /^Lịch năm/ }).getByRole('heading');
const previous = () => page.getByRole('button', { name: 'Kỳ trước', exact: true });

/** Sorts Lịch hẹn's list by Ngày, oldest first: it keeps its order while the screen stays open. */
async function oldestFirst() {
  await expect(list()).toBeVisible();
  for (let k = 0; k < 3 && (await dateHeader().getAttribute('aria-sort')) !== 'ascending'; k++) {
    await byDate().click();
  }
  await expect(dateHeader()).toHaveAttribute('aria-sort', 'ascending');
}

/**
 * The days with a met appointment in Lịch hẹn's month calendar, after stepping back from the month
 * of today to the nearest one with RUNS such days: early in a month it has too few (README). Today
 * is the day of the load data (setClock). Stops first when the calendar shows another month, rather
 * than step back from it to some other month. Neither the check nor the steps back are timed.
 */
async function metDays(): Promise<Locator> {
  const days = () => calendar().getByRole('button', { name: /Đã gặp/ });
  const month = () => calendar().getByRole('heading');
  await expect(kind('Tháng')).toBeChecked();
  await expect(month()).toBeVisible();
  // Read once, not waited on: a month shown wrong stays wrong. A run past midnight stops here.
  await checkDay();
  const today = `Lịch tháng ${day.slice(5, 7)}/${day.slice(0, 4)}`;
  const opened = (await month().textContent()) ?? '';
  if (opened !== today) {
    throw new Error(
      `Lịch hẹn: Tháng shows ${opened}, not the month of today (${today}) that the probe steps ` +
        'back from for days with a met appointment (Đã gặp): it would measure another month.',
    );
  }
  let most = { count: -1, month: '' };
  for (let back = 0; ; back++) {
    const shown = (await month().textContent()) ?? '';
    const count = await days().count();
    if (count >= RUNS) {
      process.stdout.write(`  ${shown}, ${back} back: ${count} days met\n`);
      return days();
    }
    if (count > most.count) most = { count, month: shown };
    if (back === MONTHS_BACK) {
      throw new Error(
        `Lịch hẹn: no month from this one to ${MONTHS_BACK} back has PERF_RUNS (${RUNS}) days ` +
          `with a met appointment (Đã gặp); the most is ${most.count}, in ${most.month}. ${MORE_MET}`,
      );
    }
    await previous().click();
    await expect(month()).not.toHaveText(shown);
  }
}

/** The year Lịch hẹn's list is measured in (metYear): its heading, and how far back from today's. */
interface MetYear {
  heading: string;
  back: number;
}

/**
 * The nearest year, from the year of today back, with RUNS met appointments (Đã gặp) in Lịch hẹn's
 * list shown oldest first: appointments.next-year picks the i-th of them, and early in a year the
 * year of today has too few (README). Found once, before the imports (checkPeriods), as counting
 * sorts the list, which appointments() times from the order it opens in. Leaves the list oldest
 * first. The steps back are not timed.
 */
async function metYear(): Promise<MetYear> {
  await expect(kind('Năm')).toBeChecked();
  await expect(yearHeading()).toBeVisible();
  let most = { count: -1, year: '' };
  for (let back = 0; ; back++) {
    const heading = (await yearHeading().textContent()) ?? '';
    await oldestFirst();
    const count = await (await metRows()).count();
    if (count >= RUNS) {
      process.stdout.write(`  ${heading}, ${back} back: ${count} met\n`);
      return { heading, back };
    }
    if (count > most.count) most = { count, year: heading };
    if (back === YEARS_BACK) {
      throw new Error(
        `Lịch hẹn: no year from this one to ${YEARS_BACK} back has PERF_RUNS (${RUNS}) met ` +
          `appointments (Đã gặp) in its list shown oldest first; the most is ${most.count}, in ` +
          `${most.year}. ${MORE_MET}`,
      );
    }
    await stepYears(-1);
  }
}

/**
 * Steps Lịch hẹn's year by `by` years, back when negative, with "Kỳ trước" / "Kỳ sau": not timed.
 * Not "Hôm nay", to go back to the year of today: a click on it, even one changing nothing, made
 * the next appointments.select-row-month some 9 ms slower on the exe (T-346).
 */
async function stepYears(by: number) {
  const step = by < 0 ? previous() : page.getByRole('button', { name: 'Kỳ sau', exact: true });
  for (let k = 0; k < Math.abs(by); k++) {
    const shown = (await yearHeading().textContent()) ?? '';
    await step.click();
    await expect(yearHeading()).not.toHaveText(shown);
  }
}

/** From the year of today back to the one metYear found: not timed. */
async function toMetYear({ heading, back }: MetYear) {
  await expect(kind('Năm')).toBeChecked();
  await stepYears(-back);
  // Fails rather than measures another year, if the year of today is not the one checked.
  await expect(yearHeading()).toHaveText(heading);
}

/**
 * Before the imports and reloads, minutes on the exe: stops now when Lịch hẹn, just opened on the
 * month of today, has no year or month to measure in (metYear, metDays). Times nothing. It reads
 * the data the exe holds, which each import brings back, and the appointments the probe makes are
 * none of them met.
 */
async function checkPeriods(): Promise<MetYear> {
  await kind('Năm').click();
  const inYear = await metYear();
  // Tháng then opens on the month of today, which metDays checks and steps back from.
  await stepYears(inYear.back);
  await kind('Tháng').click();
  await metDays();
  return inYear;
}

/** Measures nothing but the load data (§5.1); prints its counts, which tell 1× from 5× (T-485). */
async function checkLoadData() {
  await go('#/settings');
  const content = page.getByRole('definition').filter({ hasText: / KH · / });
  const text = (await content.textContent({ timeout: 5_000 })) ?? '';
  const problem = loadDataError(text);
  if (problem) throw new Error(problem);
  process.stdout.write(`  Nội dung: ${text}\n`);
}

/** Opening the app: the page's start to its data, readable only before any reload. */
async function appOpen() {
  const opened = await page.evaluate(() => ({
    kind: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).type,
    at: performance.getEntriesByName('p2c:data-open', 'mark')[0]?.startTime,
  }));
  if (opened.kind === 'navigate' && opened.at !== undefined) add('app.open-data', 'ms', opened.at);
}

/**
 * Picks the load data file in Cài đặt's file input by its path, which the webview reads from disk:
 * Playwright's setInputFiles refuses a file over 50 MB to a browser it did not launch (5× is 76 MB,
 * T-485). The input gets its change event as from setInputFiles.
 */
async function pickBackup() {
  const cdp = await page.context().newCDPSession(page);
  const { result } = await cdp.send('Runtime.evaluate', {
    expression: 'document.querySelector(\'input[type="file"]\')',
  });
  await cdp.send('DOM.setFileInputFiles', { files: [BACKUP], objectId: result.objectId });
  await cdp.detach();
}

/** Nhập backup of the same load data: each run then measures the data as generated. */
async function importBackup() {
  await go('#/overview');
  await go('#/settings');
  // From the file picked (the input's change, before the app reads it) to the confirmation.
  const input = page.locator('input[type="file"]');
  await input.evaluate((el) =>
    el.addEventListener('change', () => (el.dataset.picked = String(performance.now())), {
      capture: true,
      once: true,
    }),
  );
  await pickBackup();
  const read = await input.evaluate(async (el) => {
    const start = Number(el.dataset.picked);
    // No change event: no start to time from, and the wait below would never end.
    if (Number.isNaN(start)) return 'no file picked';
    while (!document.querySelector('dialog[open]')) {
      if (performance.now() - start > 60_000) return 'no confirmation after 60 s';
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    await new Promise((resolve) => setTimeout(resolve));
    return performance.now() - start;
  });
  if (typeof read === 'string') throw new Error(`backup.read: ${read} for ${BACKUP}`);
  add('backup.read', 'ms', read);
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'Backup rồi thay dữ liệu' });
  await detached('backup.import', confirm, status('Đã nhập backup'), true);
}

const SCREENS: [string, Ready][] = [
  // Tổng quan draws its chart (SVG) once the chart code has loaded.
  ['overview', { selector: 'main svg' }],
  ['appointments', { selector: 'main h2' }],
  // Khách hàng opens on its Kanban columns, or on its table.
  ['customers', { selector: 'main section, main table' }],
  ['reports', { selector: 'main table' }],
  ['team', { selector: 'main h2' }],
  ['settings', { selector: 'main h2' }],
];

/** The first screen after a reload, of each sidebar screen. */
async function reloads() {
  for (const [screen, ready] of SCREENS) {
    await go(`#/${screen}`);
    for (let i = 0; i < RUNS; i++) {
      await page.reload({ waitUntil: 'commit' });
      const name = `reload.${screen}`;
      add(name, 'ms', (await time(name, { action: 'load', ready })).ms as number);
    }
  }
}

/** Lịch hẹn: each period kind, sorting and picking in Năm (metYear's year), picking in Tháng. */
async function appointments(i: number, inYear: MetYear) {
  await go('#/appointments');
  for (const [name, label] of [
    ['day', 'Ngày'],
    ['week', 'Tuần'],
    ['month', 'Tháng'],
    ['year', 'Năm'],
  ] as const) {
    await click(`appointments.period-${name}`, kind(label));
    await expect(kind(label)).toBeChecked();
  }
  await toMetYear(inYear);
  // The list opens newest first: a click unsorts, the next sorts up, the last back down.
  await byDate().click();
  await expect(dateHeader()).toHaveAttribute('aria-sort', 'none');
  await click('appointments.sort-date-asc', byDate());
  await expect(dateHeader()).toHaveAttribute('aria-sort', 'ascending');
  await click('appointments.sort-date-desc', byDate());
  await expect(dateHeader()).toHaveAttribute('aria-sort', 'descending');
  const row = list()
    .getByRole('row')
    .nth(i + 1)
    .getByRole('button')
    .first();
  await click('appointments.select-row-year', row);
  await expect(detail().getByRole('button').first()).toBeVisible();
  // From a year back, Tháng would open on its January: metDays steps back from today's month.
  await stepYears(inYear.back);
  await kind('Tháng').click();
  const met = (await metDays()).nth(i);
  await click('appointments.select-day-month', met);
  await click('appointments.select-row-month', inDay().getByRole('button').first());
  await expect(detail().getByRole('button').first()).toBeVisible();
}

/** Text typed at the end of the field `target`: the input, to the frame after it. */
async function typed(name: string, target: Locator, text: string, ready?: Ready, limit?: number) {
  await mark(target);
  add(name, 'ms', (await time(name, { action: 'type', text, ready })).ms as number, limit);
}

/** Khách hàng: the table sorted by name; a profile with its AI panel and analysis history. */
async function customers(aiId: string) {
  await go('#/customers');
  const views = page.getByRole('radiogroup', { name: 'Cách xem' });
  await views.getByRole('radio', { name: 'Kanban' }).click();
  await click('customers.view-table', views.getByRole('radio', { name: 'Bảng' }));
  // Ascending, timed; then descending and unsorted again.
  const byName = page.getByRole('columnheader', { name: 'Họ tên' }).getByRole('button');
  await click('customers.sort-name', byName);
  await expect(page.getByRole('columnheader', { name: 'Họ tên' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await byName.click();
  await byName.click();

  // The search on the board (C1): "k" lights nearly every card, each code starting "K-". The
  // board lights after the field (`useDeferredValue`, decision 2 of PR 1483), so the next key is
  // timed to the next frame, under the limit; "k", to the board lit.
  await views.getByRole('radio', { name: 'Kanban' }).click();
  const search = page.getByRole('combobox', { name: 'Tìm khách hàng' });
  await search.focus();
  await typed('customers.search-lit', search, 'k', { selector: 'main section', text: 'khớp' });
  await typed('customers.search-key', search, '-', undefined, SCREEN_LIMIT);
  await search.press('Escape');
  await expect(page.locator('main section').first()).not.toContainText('khớp');

  const panel = page.getByRole('region', { name: 'KYC Intelligence' });
  const profile = `#/customers/${encodeURIComponent(aiId)}`;
  await go(profile);
  await expect(panel, `${BACKUP} is not the data the exe holds`).toBeVisible();
  await go('#/customers');
  const ready = { selector: 'main h2', text: 'KYC Intelligence' };
  const shown = await time('customer.open-ai', { action: 'hash', hash: profile, ready });
  add('customer.open-ai', 'ms', shown.ms as number, SCREEN_LIMIT);
  const history = panel.getByRole('table', { name: 'Lịch sử phân tích' });
  await click('customer.ai-history', history.getByRole('button').last());
  await expect(panel).toContainText('Đang xem lần');
}

/**
 * The period Năm then Tháng of the screen at hand, picked in the layer of the period pill and
 * applied at once (there is no "Lọc" since VA4b; the names of the measures stay, to compare with
 * the runs before).
 */
async function periods(name: string) {
  // The name of the period, between ‹ and ›, opens the kinds; the layer stays open over them.
  const pill = page.getByRole('banner').getByRole('group', { name: 'Kỳ thống kê' });
  await pill.getByRole('button').nth(1).click();
  await click(`${name}-year`, kind('Năm'));
  await click(`${name}-month`, kind('Tháng'));
  await page.keyboard.press('Escape');
}

/**
 * Tổng quan, then the two faces of Báo cáo: `reports.filter-*` is Sổ số, the tables the name was
 * given to; Bản tin, which the screen opens on since, has its own name.
 */
async function filters() {
  await go('#/overview');
  await periods('overview.filter');
  await go('#/reports');
  const face = (name: string) =>
    page.getByRole('radiogroup', { name: 'Cách xem báo cáo' }).getByRole('radio', { name });
  await face('Bản tin').click();
  await expect(page.getByRole('article', { name: /^Trang 1 / })).toBeVisible();
  await periods('reports.bulletin');
  await face('Sổ số').click();
  await expect(page.getByRole('radiogroup', { name: 'Bảng của Sổ số' })).toBeVisible();
  await periods('reports.filter');
}

const trashButton = () =>
  page.getByRole('navigation', { name: 'Mục cài đặt' }).getByRole('button', { name: 'Thùng rác' });

/** Thùng rác: a filter, on the rows already read; opening it is timed apart (trashOpen). */
async function trash() {
  await go('#/settings');
  await trashButton().click();
  await expect(page.getByRole('table', { name: 'Bản ghi đã xóa' })).toBeVisible();
  const records = page.getByRole('radiogroup', { name: 'Loại bản ghi' });
  await click('trash.kind-appointments', records.getByRole('radio', { name: /^Lịch hẹn/ }));
  await records.getByRole('radio', { name: /^Tất cả/ }).click();
}

/** The WebView2 processes Windows runs now, with their Private Bytes, or why there are none. */
function webviewProcesses() {
  const script =
    'ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Process -Filter "Name=\'msedgewebview2.exe\'" -ErrorAction Stop | ' +
    'ForEach-Object { $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; ' +
    'if ($p) { [pscustomobject]@{ id = [int]$_.ProcessId; parentId = [int]$_.ParentProcessId; ' +
    'commandLine = [string]$_.CommandLine; privateBytes = [long]$p.PrivateMemorySize64 } } })';
  const args = ['-NoProfile', '-NonInteractive', '-Command', script];
  return readProcessList(spawnSync('powershell.exe', args, { encoding: 'utf8' }));
}

/**
 * The webview's JavaScript heap once every screen has been opened; then the Private Bytes of the
 * WebView2 processes of the exe the probe is connected to, which hold the WebAssembly memory of
 * sql.js too (T-485). A failure there skips those two, with its reason, not the run (T-523).
 */
async function memory() {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  add('memory.js-heap', 'MB', usedSize / 1024 / 1024);
  await cdp.detach();
  const skip = (why: string) => {
    process.stdout.write(`  memory.webview-* not measured: ${why.split('\n')[0]}\n`);
  };
  try {
    const session = await browser.newBrowserCDPSession();
    const { processInfo } = await session.send('SystemInfo.getProcessInfo');
    await session.detach();
    const browserId = browserPid(processInfo);
    const listed = webviewProcesses();
    if ('error' in listed) return skip(listed.error);
    const webview = webviewMemory(listed.processes, browserId);
    if (!webview) return skip(`no WebView2 process of the browser at ${CDP} (id ${browserId})`);
    add('memory.webview-private', 'MB', webview.total);
    add('memory.webview-renderer', 'MB', webview.renderer);
  } catch (error) {
    skip(String(error));
  }
}

/**
 * Opening Thùng rác reads many rows by SQL, which DevTools slows (README, DR6-98): timed detached,
 * from Cài đặt opened afresh. Only after memory(): each reconnect leaves the probe's script in the
 * heap until the next reload.
 */
async function trashOpen() {
  await go('#/overview');
  await go('#/settings');
  const table = { selector: 'table[aria-label="Bản ghi đã xóa"]' };
  await detached('trash.open', trashButton(), table, false, SCREEN_LIMIT);
}

/**
 * Xuất Excel and Xuất backup, each from its screen opened afresh: no notice of the run before. Not
 * Xuất backup of data over the backup limit, which the app refuses (backupSkipped).
 */
async function exports(withBackup: boolean) {
  await go('#/overview');
  await go('#/reports');
  const excel = page.getByRole('button', { name: 'Xuất Excel' });
  await detached('reports.export-excel', excel, status('Đã xuất báo cáo'));
  if (!withBackup) return;
  await go('#/overview');
  await go('#/settings');
  const backup = page.getByRole('button', { name: 'Xuất backup' });
  await detached('backup.export', backup, status('Đã xuất backup'));
}

/**
 * Tạo lịch hẹn tiếp theo, today, from a met appointment picked in Tháng or in Năm (metYear's). On
 * Lịch hẹn opened afresh: its list shows a hundred rows again, so each time in Năm draws the list
 * down to the new appointment, the work the threshold is for, not the first time only.
 */
async function nextAppointment(i: number, period: 'month' | 'year', inYear: MetYear) {
  await go('#/overview');
  await go('#/appointments');
  const next = detail().getByRole('button', { name: 'Tạo lịch hẹn tiếp theo' });
  if (period === 'month') {
    // The month of today, which metDays checks.
    await kind('Tháng').click();
    await (await metDays()).nth(i).click();
    // A met appointment of the day: one rescheduled offers no next one.
    for (let k = 0; !(await next.isVisible()); k++) {
      await inDay().nth(k).getByRole('button').first().click();
    }
  } else {
    await kind('Năm').click();
    await toMetYear(inYear);
    // Oldest first: the newest hundred shown are all still ahead.
    await oldestFirst();
    await (await metRows()).nth(i).getByRole('button').first().click();
  }
  await next.click();
  const form = page.getByRole('dialog');
  await form.getByRole('textbox', { name: /^Ngày/ }).fill(`${day.slice(8)}/${day.slice(5, 7)}`);
  const create = form.getByRole('button', { name: 'Tạo lịch hẹn' });
  await detached(`appointments.next-${period}`, create, dialogGone, true, NEXT_LIMIT[period]);
}

test('perf of spec Phase 6 §5.2 on the exe release with the load data', async () => {
  // Not a whole number ≥ 1: every loop would be skipped and a near-empty run written as valid.
  if (!Number.isInteger(RUNS) || RUNS < 1) {
    throw new Error(
      `PERF_RUNS is ${process.env.PERF_RUNS}: give a whole number of runs, at least 1.`,
    );
  }
  if (!existsSync(BACKUP)) {
    throw new Error(
      `No load data file at ${BACKUP}: write it with node tools/load-data.mjs ` +
        '(e2e/perf/README.md, step 1), or set PERF_BACKUP to the file the exe imported.',
    );
  }
  const backup = JSON.parse(readFileSync(BACKUP, 'utf8'));
  const aiId = aiCustomer(backup);
  if (!aiId) throw new Error(`${BACKUP} has no customer with an AI analysis.`);
  const made = dataDay(backup);
  if (!made) throw new Error(`${BACKUP} has no record with the time it was made.`);
  day = made;
  const skipped = backupSkipped(statSync(BACKUP).size);
  if (skipped) process.stdout.write(`  ${skipped}\n`);
  await connect();
  await appOpen();
  // Everything after runs on the day of the load data.
  await page.reload();
  await expect(page.getByRole('main')).toBeVisible();
  await checkDay();
  process.stdout.write(`  Ngày của app: ${day}\n`);
  await checkLoadData();
  await go('#/appointments');
  // Everyone: the scope the measures are for, picked in the menu of the toolbar when another is.
  const scope = page.getByRole('button', { name: /^Góc nhìn: / });
  if ((await scope.textContent()) !== 'Toàn bộ') {
    await scope.click();
    await page
      .getByRole('menu', { name: 'Góc nhìn' })
      .getByRole('menuitemradio', { name: 'Toàn bộ', exact: true })
      .click();
  }
  const inYear = await checkPeriods();

  // Imports first: the writes at the end change the data the next run imports again. Without
  // them (skipped), every run measures the data the exe opened with, before the writes at the end.
  if (!skipped) for (let i = 0; i < RUNS; i++) await importBackup();
  await reloads();
  for (let i = 0; i < RUNS; i++) {
    await appointments(i, inYear);
    await customers(aiId);
    await filters();
    await trash();
  }
  await memory();
  for (let i = 0; i < RUNS; i++) await trashOpen();
  for (let i = 0; i < RUNS; i++) await exports(!skipped);
  for (let i = 0; i < RUNS; i++) {
    await nextAppointment(i, 'month', inYear);
    await nextAppointment(i, 'year', inYear);
  }
  await browser.close();

  const run = toRun([...measures.values()], new Date().toISOString(), process.env.PERF_NOTE);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(run, null, 2)}\n`);
  const base = BASE ? parseRun(readFileSync(resolve(ROOT, BASE), 'utf8')) : undefined;
  process.stdout.write(`\n${markdownTable(run, base)}\n\n${OUT}\n`);
});
