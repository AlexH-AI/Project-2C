import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures';
import {
  aiCustomer,
  backupSkipped,
  BACKUP_LIMIT_BYTES,
  browserPid,
  clockShift,
  compareRuns,
  dataDay,
  loadDataError,
  markdownTable,
  parseRun,
  readProcessList,
  routeLeftNote,
  runCount,
  summarize,
  toRun,
  webviewMemory,
  type PerfRun,
} from './stats';

// The pure part of the probe (e2e/perf/README.md). It runs with `pnpm e2e`; the probe itself,
// *.perf.ts, runs only with playwright.perf.config.ts against a running exe.

test('dataDay reads the day the load data was made on: its latest change', () => {
  const tables = {
    teams: [
      { id: 'a', created_at: '2026-10-04T12:02:42.522Z', updated_at: '2026-10-12T12:02:45.881Z' },
      { id: 'b', created_at: '2026-10-04T12:02:42.522Z', updated_at: '2026-10-04T12:02:42.522Z' },
    ],
    // A planned appointment is dated ahead: its own date is no sign of the day.
    appointments: [{ id: 'c', date: '2026-11-05', updated_at: '2026-10-11T12:02:45.641Z' }],
    ai_analyses: [],
  };
  expect(dataDay({ tables })).toBe('2026-10-12');
  expect(dataDay({ tables: { teams: [{ updated_at: null }], people: [] } })).toBeUndefined();
});

test('clockShift goes to that day at the same time of day', () => {
  const on = (day: string, now: Date) => new Date(now.getTime() + clockShift(day, now));
  // Back over a year's end.
  expect(on('2026-10-12', new Date(2027, 0, 1, 19, 3, 20, 5))).toEqual(
    new Date(2026, 9, 12, 19, 3, 20, 5),
  );
  // From 29/02, which the year of the data does not have.
  expect(on('2027-03-01', new Date(2028, 1, 29, 0, 0))).toEqual(new Date(2027, 2, 1, 0, 0));
  expect(clockShift('2026-10-12', new Date(2026, 9, 12, 23, 59))).toBe(0);
});

test('summarize gives the median, min and max of the samples', () => {
  expect(summarize([30, 10, 20])).toEqual({ runs: 3, median: 20, min: 10, max: 30 });
  // An even count takes the mean of the two middle samples.
  expect(summarize([4, 1, 3, 2])).toEqual({ runs: 4, median: 2.5, min: 1, max: 4 });
  expect(summarize([7])).toEqual({ runs: 1, median: 7, min: 7, max: 7 });
  expect(() => summarize([])).toThrow('no samples');
});

const run = (ops: PerfRun['ops']): PerfRun => ({ version: 1, at: '2026-10-13T02:00:00Z', ops });

test('toRun keys each operation by its name, rounded to 0.1, with its unit and limit', () => {
  const measured = toRun(
    [
      { name: 'appointments.period-year', unit: 'ms', samples: [14.04, 12.96, 20], limit: 200 },
      { name: 'memory.js-heap', unit: 'MB', samples: [81.234] },
    ],
    '2026-10-13T02:00:00Z',
    'Home PC',
  );
  expect(measured).toEqual({
    version: 1,
    at: '2026-10-13T02:00:00Z',
    note: 'Home PC',
    ops: {
      'appointments.period-year': {
        unit: 'ms',
        runs: 3,
        median: 14,
        min: 13,
        max: 20,
        limit: 200,
        within: true,
      },
      'memory.js-heap': { unit: 'MB', runs: 1, median: 81.2, min: 81.2, max: 81.2 },
    },
  });
  expect(parseRun(JSON.stringify(measured))).toEqual(measured);
});

test('parseRun refuses a file that is not a probe result', () => {
  expect(() => parseRun('{"version":2,"ops":{}}')).toThrow('not a perf probe result');
  expect(() => parseRun('{"version":1}')).toThrow('not a perf probe result');
  expect(() => parseRun('[1]')).toThrow('not a perf probe result');
  expect(() => parseRun('nope')).toThrow();
});

test('compareRuns gives each change and flags what got worse beyond the noise', () => {
  const base = run({
    a: { unit: 'ms', runs: 5, median: 100, min: 90, max: 110 },
    b: { unit: 'ms', runs: 5, median: 20, min: 18, max: 25 },
    c: { unit: 'ms', runs: 5, median: 100, min: 90, max: 110 },
    gone: { unit: 'ms', runs: 5, median: 5, min: 5, max: 5 },
    heap: { unit: 'MB', runs: 1, median: 80, min: 80, max: 80 },
  });
  const next = run({
    a: { unit: 'ms', runs: 5, median: 125, min: 120, max: 130 },
    // +50% but only 10 ms: noise on so short an operation.
    b: { unit: 'ms', runs: 5, median: 30, min: 28, max: 33 },
    // +15 ms but only 15%.
    c: { unit: 'ms', runs: 5, median: 115, min: 110, max: 120 },
    added: { unit: 'ms', runs: 5, median: 9, min: 8, max: 10 },
    heap: { unit: 'MB', runs: 1, median: 100, min: 100, max: 100 },
  });
  expect(compareRuns(base, next)).toEqual([
    { name: 'a', unit: 'ms', base: 100, next: 125, delta: 25, worse: true },
    { name: 'b', unit: 'ms', base: 20, next: 30, delta: 10, worse: false },
    { name: 'c', unit: 'ms', base: 100, next: 115, delta: 15, worse: false },
    { name: 'added', unit: 'ms', next: 9, worse: false },
    { name: 'heap', unit: 'MB', base: 80, next: 100, delta: 20, worse: true },
    { name: 'gone', unit: 'ms', base: 5, worse: false },
  ]);
});

test('markdownTable prints one row per operation, its limit and whether the median keeps it', () => {
  const measured = run({
    'appointments.period-year': { unit: 'ms', runs: 5, median: 14, min: 12.6, max: 20, limit: 200 },
    'reports.filter-year': { unit: 'ms', runs: 5, median: 240, min: 230, max: 260, limit: 200 },
    'memory.js-heap': { unit: 'MB', runs: 1, median: 81.2, min: 81.2, max: 81.2 },
  });
  expect(markdownTable(measured)).toBe(
    [
      '| Thao tác | Lần | Trung vị | Min | Max | Ngưỡng |',
      '|---|---|---|---|---|---|',
      '| `appointments.period-year` | 5 | 14 ms | 13 ms | 20 ms | < 200 ms ✅ |',
      '| `reports.filter-year` | 5 | 240 ms | 230 ms | 260 ms | < 200 ms ❌ |',
      '| `memory.js-heap` | 1 | 81,2 MB | 81,2 MB | 81,2 MB | — |',
    ].join('\n'),
  );
});

test('markdownTable against a base run adds the base median and the change', () => {
  const base = run({
    a: { unit: 'ms', runs: 5, median: 100, min: 90, max: 110 },
    b: { unit: 'ms', runs: 5, median: 20, min: 18, max: 25 },
  });
  const next = run({
    a: { unit: 'ms', runs: 5, median: 125, min: 120, max: 130 },
    b: { unit: 'ms', runs: 5, median: 18, min: 17, max: 19 },
    c: { unit: 'ms', runs: 5, median: 9, min: 8, max: 10 },
  });
  expect(markdownTable(next, base)).toBe(
    [
      '| Thao tác | Lần | Trung vị | Min | Max | Ngưỡng | Nền | Δ |',
      '|---|---|---|---|---|---|---|---|',
      '| `a` | 5 | 125 ms | 120 ms | 130 ms | — | 100 ms | +25 ms (+25%) ⚠️ |',
      '| `b` | 5 | 18 ms | 17 ms | 19 ms | — | 20 ms | −2 ms (−10%) |',
      '| `c` | 5 | 9 ms | 8 ms | 10 ms | — | — | — |',
    ].join('\n'),
  );
});

test('markdownTable gives no percent against a base median of 0 (#572)', () => {
  const base = run({
    a: { unit: 'ms', runs: 5, median: 0, min: 0, max: 0.4 },
    b: { unit: 'ms', runs: 5, median: 0, min: 0, max: 0.4 },
  });
  const next = run({
    a: { unit: 'ms', runs: 5, median: 8, min: 7, max: 10 },
    b: { unit: 'ms', runs: 5, median: 0, min: 0, max: 0.4 },
  });
  expect(markdownTable(next, base).split('\n').slice(2)).toEqual([
    '| `a` | 5 | 8 ms | 7 ms | 10 ms | — | 0 ms | +8 ms (—) |',
    '| `b` | 5 | 0 ms | 0 ms | 0 ms | — | 0 ms | 0 ms (—) |',
  ]);
});

// CLR6-F10: what the table shows is what it compares and signs.
test('markdownTable keeps a row for an operation only the base run has', () => {
  const base = run({
    a: { unit: 'ms', runs: 5, median: 100, min: 90, max: 110 },
    'app.open-data': { unit: 'ms', runs: 3, median: 387, min: 380, max: 400 },
  });
  const next = run({ a: { unit: 'ms', runs: 5, median: 100, min: 90, max: 110 } });
  expect(markdownTable(next, base).split('\n').slice(2)).toEqual([
    '| `a` | 5 | 100 ms | 90 ms | 110 ms | — | 100 ms | 0 ms (+0%) |',
    '| `app.open-data` | — | — | — | — | — | 387 ms | — |',
  ]);
});

test('markdownTable signs a change by the value it shows: none for one that rounds to 0', () => {
  const base = run({
    down: { unit: 'ms', runs: 5, median: 20, min: 20, max: 20 },
    up: { unit: 'ms', runs: 5, median: 20, min: 20, max: 20 },
    heap: { unit: 'MB', runs: 1, median: 16.5, min: 16.5, max: 16.5 },
  });
  const next = run({
    down: { unit: 'ms', runs: 5, median: 19.6, min: 19.6, max: 19.6 },
    up: { unit: 'ms', runs: 5, median: 20.4, min: 20.4, max: 20.4 },
    heap: { unit: 'MB', runs: 1, median: 16.46, min: 16.46, max: 16.46 },
  });
  expect(markdownTable(next, base).split('\n').slice(2)).toEqual([
    '| `down` | 5 | 20 ms | 20 ms | 20 ms | — | 20 ms | 0 ms (−2%) |',
    '| `up` | 5 | 20 ms | 20 ms | 20 ms | — | 20 ms | 0 ms (+2%) |',
    '| `heap` | 1 | 16,5 MB | 16,5 MB | 16,5 MB | — | 16,5 MB | 0,0 MB (+0%) |',
  ]);
});

test('markdownTable checks the limit on the median before it was rounded', () => {
  const measured = toRun(
    [
      { name: 'under', unit: 'ms', samples: [199.96], limit: 200 },
      { name: 'over', unit: 'ms', samples: [200.04], limit: 200 },
    ],
    '2026-10-13T02:00:00Z',
  );
  expect(markdownTable(measured).split('\n').slice(2)).toEqual([
    '| `under` | 1 | 200 ms | 200 ms | 200 ms | < 200 ms ✅ |',
    '| `over` | 1 | 200 ms | 200 ms | 200 ms | < 200 ms ❌ |',
  ]);
  // A file written before the probe kept the verdict: the stored median decides.
  const old = { ...(measured.ops.under as PerfRun['ops'][string]) };
  delete old.within;
  expect(markdownTable(run({ under: old })).split('\n')[2]).toMatch(/< 200 ms ❌ \|$/);
});

test('loadDataError passes the load data and names what the exe holds otherwise', () => {
  const content = (customers: string, appointments: string) =>
    `4 team · 51 nhân sự · ${customers} KH · ${appointments} lịch hẹn · 1,674 HĐ`;
  expect(loadDataError(content('1,481', '10,252'))).toBeNull();
  // The demo seed: 1 200 customers.
  expect(loadDataError(content('1,200', '6,229'))).toBe(
    'The exe holds 1200 customers and 6229 appointments, not the load data (at least 1400 and ' +
      '9000): import the load data first (e2e/perf/README.md, step 3).',
  );
  expect(loadDataError(content('1,481', '6,229'))).toContain('not the load data');
  expect(loadDataError('Đang mở dữ liệu…')).toBe(
    'Cannot read the counts of Cài đặt → Dữ liệu → Nội dung: "Đang mở dữ liệu…".',
  );
});

test('aiCustomer picks a live customer with the most AI analyses', () => {
  const customers = [
    { id: 'c1', deleted_at: null },
    { id: 'c2', deleted_at: '2026-10-12T00:00:00Z' },
    { id: 'c3', deleted_at: null },
  ];
  const analyses = (...ids: string[]) => ids.map((customer_id) => ({ customer_id }));
  expect(
    aiCustomer({ tables: { customers, ai_analyses: analyses('c1', 'c2', 'c2', 'c3', 'c3') } }),
  ).toBe('c3');
  expect(aiCustomer({ tables: { customers, ai_analyses: analyses('c2') } })).toBeUndefined();
  expect(aiCustomer({ tables: { customers, ai_analyses: [] } })).toBeUndefined();
});

// Review #1147: the probe keeps the limit of the app, so a change of it in @p2c/db fails here. The
// probe cannot import backup.ts, whose migrations only Vite loads (`?raw`): read as text.
test('BACKUP_LIMIT_BYTES is MAX_BACKUP_BYTES of @p2c/db', () => {
  const source = readFileSync(new URL('../../packages/db/src/backup.ts', import.meta.url), 'utf8');
  const product = /^export const MAX_BACKUP_BYTES = (\d+(?: \* \d+)*);$/m.exec(source)?.[1];
  expect(product, 'MAX_BACKUP_BYTES as a product of whole numbers').toBeDefined();
  const limit = product!.split(' * ').reduce((all, factor) => all * Number(factor), 1);
  expect(BACKUP_LIMIT_BYTES).toBe(limit);
});

test('backupSkipped lets a file up to the app limit through and names one over it', () => {
  expect(backupSkipped(16_034_517)).toBeNull();
  expect(backupSkipped(BACKUP_LIMIT_BYTES)).toBeNull();
  expect(backupSkipped(160_675_566)).toBe(
    'The load data file is 153 MB, over the 100 MB the app imports or exports: backup.read, ' +
      'backup.import and backup.export are not measured.',
  );
});

test('webviewMemory sums the Private Bytes of the browser process the probe is connected to', () => {
  const MB = 1024 * 1024;
  const process = (id: number, parentId: number, type: string, exe: string | null, mb: number) => ({
    id,
    parentId,
    commandLine: `msedgewebview2.exe${type ? ` --type=${type}` : ''}${exe ? ` --webview-exe-name=${exe}` : ''}`,
    privateBytes: mb * MB,
  });
  const processes = [
    // Another app's WebView2, with a renderer of its own.
    process(10, 1, '', 'SearchHost.exe', 31),
    process(11, 10, 'renderer', 'SearchHost.exe', 61),
    process(12, 10, 'crashpad-handler', null, 3),
    // The exe's: the crash handler names no exe, its parent does.
    process(20, 2, '', 'project2c.exe', 33),
    process(21, 20, 'crashpad-handler', null, 2.5),
    process(22, 20, 'gpu-process', 'project2c.exe', 134.5),
    process(23, 20, 'renderer', 'project2c.exe', 158),
  ];
  expect(webviewMemory(processes, 20)).toEqual({ total: 328, renderer: 158 });
  expect(webviewMemory(processes.slice(0, 3), 20)).toBeUndefined();
  expect(webviewMemory(processes, undefined)).toBeUndefined();
  // The installed app, the trial exe and `pnpm dev` run as project2c.exe too, with the same profile.
  const other = [process(30, 3, '', 'project2c.exe', 40), process(33, 30, 'renderer', null, 300)];
  expect(webviewMemory([...processes, ...other], 20)).toEqual({ total: 328, renderer: 158 });
  expect(webviewMemory([...other, ...processes], 30)).toEqual({ total: 340, renderer: 300 });
});

test('readProcessList tells a list, even empty, from a query that failed or printed no list', () => {
  const ran = (status: number | null, stdout: string, stderr = '') => ({ status, stdout, stderr });
  const listed = [{ id: 20, parentId: 2, commandLine: 'msedgewebview2.exe', privateBytes: 1 }];
  expect(readProcessList(ran(0, `${JSON.stringify(listed)}\r\n`))).toEqual({ processes: listed });
  // No WebView2 running: an empty list, not a failure.
  expect(readProcessList(ran(0, '[]\r\n'))).toEqual({ processes: [] });
  // Get-CimInstance with -ErrorAction Stop: nothing on stdout, exit 1, the reason on stderr.
  expect(
    readProcessList(ran(1, '', 'Get-CimInstance : Invalid class \r\nAt line:1 char:39\r\n')),
  ).toEqual({ error: 'the process query failed (exit 1): Get-CimInstance : Invalid class' });
  for (const printed of ['', '{"id":20}', '[{"id":"20"}]', '[null]']) {
    const error = `the process query printed no list: "${printed}"`;
    expect(readProcessList(ran(0, printed))).toEqual({ error });
  }
  // PowerShell not started at all (not found, blocked): no status.
  expect(
    readProcessList({ ...ran(null, '', ''), error: new Error('spawnSync powershell.exe ENOENT') }),
  ).toEqual({ error: 'PowerShell did not run: spawnSync powershell.exe ENOENT' });
});

test('browserPid finds the WebView2 browser process among those CDP lists', () => {
  const listed = [
    { type: 'renderer', id: 23, cpuTime: 1.5 },
    { type: 'browser', id: 20, cpuTime: 0.4 },
    { type: 'gpu', id: 22, cpuTime: 0.2 },
  ];
  expect(browserPid(listed)).toBe(20);
  expect(browserPid(listed.filter((p) => p.type !== 'browser'))).toBeUndefined();
});

test('runCount takes a whole number of runs, at least 1, and nothing else (T-525)', () => {
  expect(runCount('3')).toBe(3);
  expect(runCount('1')).toBe(1);
  // 0 and abc gave no run and a median of NaN; 2.5 ran 3 times with a wrong median.
  for (const text of ['0', '-2', 'abc', '2.5', '', undefined])
    expect(runCount(text)).toBeUndefined();
});

test('routeLeftNote names the screen to put back only once the script wrote one (T-528)', () => {
  const KEY = 'p2c.lastRoute';
  const putBack = 'open the exe, go to that screen and close it, to put it back.';
  // Stopped before it read the old screen.
  expect(routeLeftNote(KEY, undefined, undefined)).toBeUndefined();
  // Read the old screen, then stopped before writing the timed one: the old one is still there.
  for (const before of ['#/team', null])
    expect(routeLeftNote(KEY, before, undefined)).toBeUndefined();
  // Wrote the timed screen, then stopped: the old one goes back by hand.
  expect(routeLeftNote(KEY, '#/team', '#/overview')).toBe(
    `p2c.lastRoute is left at #/overview; it was #/team: ${putBack}`,
  );
  expect(routeLeftNote(KEY, null, '#/overview')).toBe(
    `p2c.lastRoute is left at #/overview; it was none (Tổng quan): ${putBack}`,
  );
  // The old screen is back, or the timed screen was the old one.
  for (const before of ['#/team', '#/overview', null])
    expect(routeLeftNote(KEY, before, before)).toBeUndefined();
});

test('routeLeftNote names both screens when it stopped while writing one (T-530)', () => {
  const putBack = 'open the exe, go to that screen and close it, to put it back.';
  const gotThrough = 'if the write it stopped in got through';
  // First opening: the timed screen may be written already.
  expect(routeLeftNote('k', '#/team', undefined, '#/overview')).toBe(
    `k is left at #/team, or at #/overview ${gotThrough}; it was #/team: ${putBack}`,
  );
  expect(routeLeftNote('k', null, undefined, '#/overview')).toBe(
    `k is left at none, or at #/overview ${gotThrough}; it was none (Tổng quan): ${putBack}`,
  );
  // Last opening, putting the old screen back: it may be back already.
  expect(routeLeftNote('k', null, '#/overview', null)).toBe(
    `k is left at #/overview, or at none ${gotThrough}; it was none (Tổng quan): ${putBack}`,
  );
  // The same with an old screen to write again, not a key to remove.
  expect(routeLeftNote('k', '#/team', '#/overview', '#/team')).toBe(
    `k is left at #/overview, or at #/team ${gotThrough}; it was #/team: ${putBack}`,
  );
  // Writing the screen already there: as with no write; the old one over itself; not read yet.
  const timed = routeLeftNote('k', '#/team', '#/overview');
  expect(routeLeftNote('k', '#/team', '#/overview', '#/overview')).toBe(timed);
  expect(routeLeftNote('k', '#/team', undefined, '#/team')).toBeUndefined();
  expect(routeLeftNote('k', undefined, undefined, '#/overview')).toBeUndefined();
});
