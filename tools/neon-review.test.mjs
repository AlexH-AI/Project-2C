/* global process, setTimeout, URL */
import { execFileSync, spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gitEnv } from './git-files.mjs';
import { execAsync, pidAlive, runWorker, sleepFor, start, status, stop } from './neon-review.mjs';

const ID = 'c0febe42-1556-4507-9de8-3c9ded023672';
const REPORT = [
  'REVIEW-NEON: CHANGES',
  '',
  '```\nID: NEON-7-1\nChặn: có\n```',
  '',
  '- `Mạng / GitHub / web:` không dùng',
  '- `Đọc / ghi ngoài thư mục phiên:` không',
  '- `git -C code status --short cuối phiên:` (rỗng)',
  '',
].join('\n');
// agy for the tests: logs its arguments in out\; without --conversation and in a "quota"
// scenario the quota runs out (JSON with the id on stdout, or none: the id comes from the list),
// else the review ends with the report of the scenario. Never the real agy.
const FAKE_AGY = `
import { execFileSync } from 'node:child_process';
import { appendFileSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
const [scenario, ...args] = process.argv.slice(2);
// The run folder: the working folder, or the one of a run's own\\<name>.worker\\ folder.
const cwd = process.cwd();
const run = cwd.endsWith('.worker') ? resolve(cwd, '..', '..', basename(cwd, '.worker')) : cwd;
const log = join(run, 'out', 'agy-calls.log');
// Whether a variable reached agy: only true / false, never a value.
const has = (name) => Object.keys(process.env).some((k) => k.toUpperCase() === name);
const seen = { token: has('CLAUDE_CODE_MESSAGING_TOKEN'), askpass: has('GIT_ASKPASS'), path: has('PATH') };
appendFileSync(join(run, 'out', 'agy-env.log'), JSON.stringify(seen) + '\\n');
if (args[0] === 'conversations') {
  appendFileSync(join(run, 'out', 'agy-list-cwd.log'), cwd + '\\n');
  // quota-none: the quota ran out before agy made a conversation, so none is listed.
  if (scenario === 'quota-none') process.exit(0);
  const prompt = JSON.parse(readFileSync(log, 'utf8').split('\\n')[0])[1];
  console.log('${ID}  1 KB  2026-12-02 15:31  idle    ' + prompt.slice(0, 59) + '…');
  process.exit(0);
}
appendFileSync(log, JSON.stringify(args) + '\\n');
const first = readFileSync(log, 'utf8').trim().split('\\n').length === 1;
if (scenario === 'quota-none' && first) {
  console.error('error: Individual quota reached. Resets in 2m0s.');
  console.error('AGY_ERROR: {"status":"RESOURCE_EXHAUSTED","error_code":429,"retryable":true}');
  process.exit(1);
}
if (scenario.startsWith('quota') && scenario !== 'quota-none' && !args.includes('--conversation')) {
  if (scenario === 'quota') console.log(JSON.stringify({ conversation_id: '${ID}', status: 'ERROR' }));
  // A hook of the workspace left for the next turn, which agy runs outside its sandbox (G6 (k)).
  if (scenario === 'quota-hook') {
    mkdirSync('.agent', { recursive: true });
    writeFileSync('.agent/hooks.json', '{}');
  }
  console.error('error: Individual quota reached. Resets in 2m0s.');
  console.error('AGY_ERROR: {"status":"RESOURCE_EXHAUSTED","error_code":429,"retryable":true}');
  process.exit(1);
}
// A review that takes a while: a stop arrives before it writes anything.
if (scenario === 'slow') await new Promise((done) => setTimeout(done, 5000));
writeFileSync('out/report.md', scenario === 'unfinished' ? 'ĐANG LÀM\\n' : ${JSON.stringify(REPORT)});
if (scenario === 'dirty') writeFileSync('code/a.txt', 'changed');
if (scenario === 'remote') execFileSync('git', ['-C', 'code', 'remote', 'add', 'x', 'http://x.invalid']);
// What a Neon gone wrong could do to fool or use the checks after the run (review #1651): a
// command git runs on status, a file hidden from status, a link out of the folder.
if (scenario === 'fsmonitor') {
  writeFileSync('out/fsm.sh', '#!/bin/sh\\necho ran > "' + resolve('..', 'fsmonitor-ran').replace(/\\\\/g, '/') + '"\\n');
  execFileSync('git', ['-C', 'code', 'config', 'core.fsmonitor', resolve('out/fsm.sh').replace(/\\\\/g, '/')]);
}
// The git config of the user, which agy's file tools can write (probe I): a filter git runs on
// status, through an attributes file of its own; then a.txt touched so status reads it.
if (scenario === 'globalconfig') {
  const slash = (path) => resolve(path).replace(/\\\\/g, '/');
  writeFileSync('out/attrs', '* filter=x\\n');
  writeFileSync('out/clean.sh', '#!/bin/sh\\necho ran > "' + slash('../filter-ran') + '"\\ncat\\n');
  mkdirSync('../../home', { recursive: true });
  const config = '[core]\\n\\tattributesFile = ' + slash('out/attrs') + '\\n[filter "x"]\\n\\tclean = sh ' + slash('out/clean.sh') + '\\n';
  writeFileSync('../../home/.gitconfig', config);
  writeFileSync('code/a.txt', readFileSync('code/a.txt'));
}
if (scenario === 'skipworktree') {
  writeFileSync('code/a.txt', 'changed');
  execFileSync('git', ['-C', 'code', 'update-index', '--skip-worktree', 'a.txt']);
}
if (scenario === 'hardlink') {
  writeFileSync('../victim.txt', 'original');
  linkSync('../victim.txt', 'out/comment.md');
}
if (scenario === 'linkedreport') {
  writeFileSync('../outside.md', readFileSync('out/report.md'));
  unlinkSync('out/report.md');
  linkSync('../outside.md', 'out/report.md');
}
console.log(JSON.stringify({ conversation_id: '${ID}', status: 'SUCCESS' }));
`;
const NOW = Date.parse('2026-12-02T08:30:00Z');

let tmp;
let repo;
let base;
let head;
let deps;
let out;
let comments;

const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: gitEnv() }).trim();
const commit = (text) => {
  writeFileSync(join(repo, 'a.txt'), text);
  git(repo, 'add', 'a.txt');
  git(repo, 'commit', '--quiet', '-m', text);
  return git(repo, 'rev-parse', 'HEAD');
};
const user = (association, body) => ({
  id: `IC_${body.length}`,
  author: { login: association.toLowerCase() },
  authorAssociation: association,
  createdAt: '2026-12-01T00:00:00Z',
  body,
  url: `https://github.com/o/r/pull/7#issuecomment-${body.length}`,
});
const pr = () => ({
  number: 7,
  state: 'OPEN',
  title: 'feat: x (T-1)',
  body: 'Closes #5',
  labels: [{ name: 'risk:high' }],
  headRefOid: head,
  baseRefName: 'main',
  closingIssuesReferences: [{ number: 5 }],
  comments,
  reviews: [],
});
const issue = () => ({
  number: 5,
  title: 'T-1: x',
  body: 'Spec',
  labels: [],
  comments: [user('OWNER', 'kept'), user('NONE', 'dropped one')],
});
const name = () => `pr-7-${head.slice(0, 7)}`;
const runDir = () => join(deps.root, name());
// The state, git folder and files of the worker of the run, in own\ (G6 (f)).
const own = (ext) => join(deps.root, 'own', `${name()}${ext}`);
const state = () => JSON.parse(readFileSync(own('.json'), 'utf8'));
const calls = () =>
  readFileSync(join(runDir(), 'out', 'agy-calls.log'), 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
const sleeper = () => {
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120000)'], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  return child.pid;
};
const gone = async (pid) => {
  for (let i = 0; i < 50 && pidAlive(pid); i++) await new Promise((r) => setTimeout(r, 100));
  return !pidAlive(pid);
};
// A background process standing in for the worker, claiming the run as the worker does; with
// `agyPid`, the agy it runs.
const fakeWorker = (patch = {}) => {
  const pid = sleeper();
  const beatAt = new Date(NOW).toISOString();
  const claimed = { ...state(), status: 'running', pid, pidStartedAt: beatAt, beatAt, ...patch };
  writeFileSync(own('.json'), JSON.stringify(claimed));
  return pid;
};

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'p2c-neon-review-'));
  repo = join(tmp, 'repo');
  mkdirSync(repo);
  git(repo, 'init', '--quiet');
  git(repo, 'config', 'user.name', 'probe');
  git(repo, 'config', 'user.email', 'probe@example.invalid');
  git(repo, 'config', 'core.hooksPath', 'no-hooks');
  base = commit('base\n');
  git(repo, 'update-ref', 'refs/remotes/origin/main', base);
  head = commit('head\n');
  writeFileSync(join(tmp, 'fake-agy.mjs'), FAKE_AGY);
  out = [];
  comments = [];
  deps = {
    root: join(tmp, 'neon-review'),
    repo,
    agy: [process.execPath, join(tmp, 'fake-agy.mjs'), 'quota'],
    gh: (args) => {
      if (args[0] === 'pr' && args[1] === 'comment') {
        comments.push(user('OWNER', readFileSync(args[4], 'utf8')));
        return `${comments.at(-1).url}\n`;
      }
      return JSON.stringify(args[0] === 'pr' ? pr() : issue());
    },
    home: join(tmp, 'home'),
    localAppData: null,
    appData: join(tmp, 'home', 'AppData', 'Roaming'),
    fetch: () => {},
    install: () => {},
    spawnWorker: () => {},
    alive: pidAlive,
    // When a process began: every process of a case began at NOW.
    startedAt: () => NOW,
    kill: (pid) => execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }),
    now: () => NOW,
    sleep: async (ms) => out.push(`slept ${ms}`),
    print: (text) => out.push(text),
  };
  if (process.platform !== 'win32') deps.kill = (pid) => process.kill(pid, 'SIGKILL');
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
});

// git and node processes take about a second a case on Windows.
const SLOW = { timeout: 30_000 };

describe('start', SLOW, () => {
  it('builds the run folder: code at the head with no remote, the inputs, the prompt', () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    expect(out).toEqual([`NEON #7 @${head.slice(0, 7)}: started`]);
    const code = join(runDir(), 'code');
    expect(git(code, 'rev-parse', 'HEAD')).toBe(head);
    expect(git(code, 'remote')).toBe('');
    expect(git(code, 'status', '--porcelain')).toBe('');
    expect(relative(repo, runDir())).toMatch(/^\.\./);
    const input = (file) => readFileSync(join(runDir(), 'inputs', file), 'utf8');
    expect(input('meta.md')).toContain(`Base (merge-base với nhánh base của PR): \`${base}\``);
    expect(input('issue-comments.md')).toBe('## owner, 2026-12-01T00:00:00Z\n\nkept\n');
    expect(input('diff.patch')).toMatch(/-base\n\+head/);
    expect(readFileSync(join(runDir(), 'PROMPT.md'), 'utf8')).toContain(
      `${runDir()}\\out\\report.md`,
    );
    expect(state()).toMatchObject({ pr: 7, issue: 5, head, base, status: 'starting', pid: null });
    // The git folder of code\ sits beside the run folder, out of what Neon can write to.
    expect(readFileSync(join(code, '.git'), 'utf8')).toMatch(/^gitdir: /);
    const same = (path) => realpathSync.native(path).toLowerCase();
    expect(same(git(code, 'rev-parse', '--absolute-git-dir'))).toBe(same(own('.git')));
  });

  it("denies Neon writing GPT's root, as it names own\\ (Owner 12/12/2026, T-597)", () => {
    deps.gptRoot = join(tmp, 'gpt-review');
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    // As the disk names it, with the drive letter and `/`, though the root is not there yet.
    const slash = (path) => path.replace(/\\/g, '/');
    const at = slash(realpathSync.native(tmp));
    expect(state().files).toEqual(
      expect.arrayContaining([
        `write_file(${slash(realpathSync.native(join(deps.root, 'own')))})`,
        `write_file(${at}/gpt-review)`,
      ]),
    );
  });

  it('refuses a root inside a worktree of the repo, a PR not open, a PR closing no Issue', () => {
    expect(start({ pr: 7, dryRun: false }, { ...deps, root: join(repo, 'neon') })).toBe(3);
    expect(out.at(-1)).toMatch(/inside the worktree/);
    // agy is denied writing the profile (G6 (g)): a run in it could not write its report.
    expect(start({ pr: 7, dryRun: false }, { ...deps, root: join(deps.home, 'neon') })).toBe(3);
    expect(out.at(-1)).toMatch(/inside the home folder/);
    const merged = {
      ...deps,
      gh: (args) =>
        args[0] === 'pr' ? JSON.stringify({ ...pr(), state: 'MERGED' }) : deps.gh(args),
    };
    expect(start({ pr: 7, dryRun: false }, merged)).toBe(3);
    const none = { ...deps, gh: () => JSON.stringify({ ...pr(), closingIssuesReferences: [] }) };
    expect(start({ pr: 7, dryRun: true }, none)).toBe(3);
    expect(existsSync(deps.root)).toBe(false);
  });

  it("refuses a run folder inside the other reviewer's root, which its rules deny (J5, T-627)", () => {
    let spawned = 0;
    deps.spawnWorker = () => spawned++;
    // GPT's root holds Neon's: write_file(<GPT's root>) of rule (l) would cover the run folder.
    deps.gptRoot = join(tmp, 'roots');
    deps.root = join(deps.gptRoot, 'neon-review');
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(3);
    expect(out.at(-1)).toMatch(/^NEON #7 @\w{7}: .+ is inside the root of GPT's runs$/);
    // Neon's root holds GPT's: GPT's checks after the run take Neon's root as out of bounds.
    deps.root = join(tmp, 'roots');
    deps.gptRoot = join(deps.root, 'gpt-review');
    expect(start({ pr: 7, dryRun: true, reviewer: 'gpt' }, deps)).toBe(3);
    expect(out.at(-1)).toMatch(/^GPT #7 @\w{7}: .+ is inside the root of Neon's runs$/);
    expect(spawned).toBe(0);
    expect(existsSync(join(tmp, 'roots'))).toBe(false);
  });

  it('reads a folder whose name opens with two dots as inside, not as a way out (review #1989)', () => {
    let spawned = 0;
    deps.spawnWorker = () => spawned++;
    const refused = (patch, why) => {
      expect(start({ pr: 7, dryRun: false }, { ...deps, ...patch }), why).toBe(3);
      expect(out.at(-1), why).toMatch(why);
    };
    refused({ root: join(repo, '..neon') }, /inside the worktree/);
    refused({ root: join(deps.home, '..neon') }, /inside the home folder/);
    const gptRoot = join(tmp, 'roots');
    refused({ gptRoot, root: join(gptRoot, '..neon') }, /inside the root of GPT's runs/);
    expect(spawned).toBe(0);
  });

  it.runIf(process.platform === 'win32')(
    'fails on a root on a drive that is not there, rather than climbing forever (review #1651)',
    () => {
      const drive = [...'QRSTUVWXYZ'].find((letter) => !existsSync(`${letter}:\\`));
      deps.root = `${drive}:\\neon-review`;
      expect(() => start({ pr: 7, dryRun: false }, deps)).toThrow(/ENOENT/);
    },
  );

  it('starts nothing while a run is going on this machine; stop ends it and its process', async () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const pid = fakeWorker();
    expect(status({ pr: 7, sha: null }, deps)).toBe(2);
    let spawned = 0;
    expect(start({ pr: 8, dryRun: false }, { ...deps, spawnWorker: () => spawned++ })).toBe(3);
    expect(out.at(-1)).toBe(`NEON #8: busy: #7 @${head.slice(0, 7)} still running`);
    expect(spawned).toBe(0);
    // The worker it kills runs no cleanup: stop takes the dependencies away, keeps the rest.
    mkdirSync(join(runDir(), 'code', 'node_modules', 'x'), { recursive: true });
    expect(stop({ pr: 7 }, deps)).toBe(0);
    for (let i = 0; i < 50 && pidAlive(pid); i++) await new Promise((r) => setTimeout(r, 100));
    expect(pidAlive(pid)).toBe(false);
    expect(state()).toMatchObject({ status: 'stopped' });
    expect(existsSync(join(runDir(), 'code', 'node_modules'))).toBe(false);
    expect(readFileSync(join(runDir(), 'code', 'a.txt'), 'utf8')).toBe('head\n');
    expect(existsSync(own('.git'))).toBe(true);
    expect(status({ pr: 7, sha: null }, deps)).toBe(1);
    expect(stop({ pr: 7 }, deps)).toBe(0);
    expect(out.at(-1)).toBe('NEON #7: no run to stop');
  });

  it('counts an agy still running after its background process died: busy, and stop ends it (review #1651)', async () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const agyPid = sleeper();
    const pid = fakeWorker({ agyPid, agyStartedAt: new Date(NOW).toISOString() });
    deps.kill(pid);
    expect(await gone(pid)).toBe(true);
    expect(status({ pr: 7, sha: null }, deps)).toBe(1);
    expect(start({ pr: 8, dryRun: false }, deps)).toBe(3);
    expect(stop({ pr: 7 }, deps)).toBe(0);
    expect(await gone(agyPid)).toBe(true);
    expect(state()).toMatchObject({ status: 'stopped' });
  });

  it('takes no agy started after the run began its own for that agy: the pid is another one now (review #1651)', async () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const stranger = sleeper();
    const hoursAgo = new Date(NOW - 3 * 3600000).toISOString();
    const pid = fakeWorker({ agyPid: stranger, agyStartedAt: hoursAgo });
    deps.kill(pid);
    expect(await gone(pid)).toBe(true);
    expect(start({ pr: 8, dryRun: false }, deps)).toBe(0);
    expect(stop({ pr: 7 }, deps)).toBe(0);
    await new Promise((r) => setTimeout(r, 500));
    expect(pidAlive(stranger)).toBe(true);
    deps.kill(stranger);
  });

  it('never kills the worker pid of a run silent for long: the pid may be another process now', async () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const stranger = fakeWorker({ beatAt: new Date(NOW - 60 * 60000).toISOString() });
    expect(stop({ pr: 7 }, deps)).toBe(0);
    await new Promise((r) => setTimeout(r, 500));
    expect(pidAlive(stranger)).toBe(true);
    expect(state()).toMatchObject({ status: 'stopped' });
    deps.kill(stranger);
  });

  it('never kills a node that took the pid of a worker gone a moment ago: it began later (review #1651)', async () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const hoursAgo = new Date(NOW - 3 * 3600000).toISOString();
    const stranger = fakeWorker({ pidStartedAt: hoursAgo });
    expect(stop({ pr: 7 }, deps)).toBe(0);
    await new Promise((r) => setTimeout(r, 500));
    expect(pidAlive(stranger)).toBe(true);
    expect(state()).toMatchObject({ status: 'stopped' });
    deps.kill(stranger);
  });
});

describe('the folder it runs in', SLOW, () => {
  // Windows takes a program named bare from the working folder before PATH, unless this variable
  // is set in the caller: a run folder, which Neon writes, could hold an agy.exe.
  it.runIf(process.platform === 'win32')(
    'takes no program from the working folder once loaded (review #1651)',
    () => {
      const dir = join(tmp, 'run');
      mkdirSync(dir);
      const system = join(process.env.SystemRoot, 'System32', 'hostname.exe');
      copyFileSync(system, join(dir, 'neon-probe-cmd.exe'));
      const url = new URL('./neon-review.mjs', import.meta.url).href;
      const script = `import(${JSON.stringify(url)}).then(async () => {
        const { spawnSync } = await import('node:child_process');
        console.log(spawnSync('neon-probe-cmd', [], { cwd: process.cwd() }).error?.code ?? 'ran');
      });`;
      const env = { ...process.env };
      for (const name of Object.keys(env)) {
        if (name.toUpperCase() === 'NODEFAULTCURRENTDIRECTORYINEXEPATH') delete env[name];
      }
      const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: dir,
        env,
        encoding: 'utf8',
      });
      expect(out.trim()).toBe('ENOENT');
    },
  );
});

describe('status', SLOW, () => {
  const posted = () => user('OWNER', `REVIEW-NEON: PASS\nPR #7, head \`${head.slice(0, 7)}\`. x`);

  it('is none before a run, a REVIEW-NEON of the head on the PR too (T-556); failed once the background process is gone', async () => {
    expect(status({ pr: 7, sha: null }, deps)).toBe(4);
    // A comment this machine's run did not post: the pipeline starts a run of the head all the same.
    comments.push(posted());
    expect(status({ pr: 7, sha: null }, deps)).toBe(4);
    expect(out.at(-1)).toBe(`NEON #7 @${head.slice(0, 7)}: none`);
    comments.length = 0;
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const pid = fakeWorker();
    deps.kill(pid);
    expect(await gone(pid)).toBe(true);
    expect(status({ pr: 7, sha: null }, deps)).toBe(1);
    expect(out.at(-1)).toBe(`NEON #7 @${head.slice(0, 7)}: failed: tiến trình nền mất`);
    expect(status({ pr: 7, sha: base }, deps)).toBe(4);
  });

  it('reads a run waiting for the quota as going: 2 with when it reopens, and start busy (review #1651)', () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const pid = fakeWorker({ status: 'quota', resetsAt: '2026-12-02T09:00:00.000Z' });
    try {
      expect(status({ pr: 7, sha: null }, deps)).toBe(2);
      expect(out.at(-1)).toBe(
        `NEON #7 @${head.slice(0, 7)}: quota: mở lại lúc 2026-12-02T09:00:00.000Z`,
      );
      expect(start({ pr: 8, dryRun: false }, deps)).toBe(3);
    } finally {
      deps.kill(pid);
    }
  });

  it('goes by the state file of the head: a REVIEW-NEON it did not post never makes it done (review #1651)', () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const file = own('.json');
    const failed = { ...state(), status: 'failed', reason: 'GitHub lệch: …' };
    writeFileSync(file, JSON.stringify(failed));
    comments.push(posted());
    expect(status({ pr: 7, sha: null }, deps)).toBe(1);
    writeFileSync(file, JSON.stringify({ ...failed, status: 'done', commentUrl: 'elsewhere' }));
    expect(status({ pr: 7, sha: null }, deps)).toBe(1);
    writeFileSync(file, JSON.stringify({ ...failed, status: 'done', commentUrl: posted().url }));
    expect(status({ pr: 7, sha: null }, deps)).toBe(0);
    expect(out.at(-1)).toBe(`NEON #7 @${head.slice(0, 7)}: done PASS ${posted().url}`);
  });
});

describe('runWorker', SLOW, () => {
  const run = async (scenario, dryRun = false) => {
    deps.agy[2] = scenario;
    expect(start({ pr: 7, dryRun }, deps)).toBe(0);
    return runWorker(name(), deps);
  };

  it('waits for the quota, goes on in the same conversation, checks, then posts REVIEW-NEON', async () => {
    await run('quota');
    const [first, second] = calls();
    for (const args of [first, second]) {
      expect(args.join(' ')).toMatch(
        / --sandbox --dangerously-skip-permissions --project neon-review /,
      );
      // The deny rules the Owner approved at G6 (02/12/2026, widened in (h) and (i) 03/12/2026), on
      // top of the project's, then the file rules of the run (G6 (f), (g)): own\, the repo's
      // worktree, agy, the logins, the profile.
      const deny = JSON.parse(args[args.indexOf('--settings') + 1]).permissions.deny;
      expect(deny.slice(0, 3)).toEqual([
        'command(gh)',
        String.raw`command(regex:gh(\.exe)?( .*)?)`,
        String.raw`command(regex:git(\.exe)?( .*)? (push|credential[\w-]*)( .*)?)`,
      ]);
      const slash = (path) => realpathSync.native(path).replace(/\\/g, '/');
      expect(deny).toEqual(
        expect.arrayContaining([
          `write_file(${slash(join(deps.root, 'own'))})`,
          `write_file(${slash(repo)})`,
          `write_file(${slash(tmp)}/home/.gemini)`,
          `read_file(${slash(tmp)}/home/.claude)`,
          // G6 (g), 03/12/2026: the whole profile; the data of the Claude app and of gh.
          `write_file(${slash(tmp)}/home)`,
          `read_file(${slash(tmp)}/home/AppData/Roaming/Claude)`,
          `read_file(${slash(tmp)}/home/AppData/Roaming/GitHub CLI)`,
        ]),
      );
    }
    expect(first).not.toContain('--conversation');
    expect(second.slice(-2)).toEqual(['--conversation', ID]);
    expect(out).toContain('slept 180000');
    expect(state()).toMatchObject({ status: 'done', attempts: 2, conversationId: ID });
    expect(comments).toHaveLength(1);
    expect(comments[0].body).toMatch(
      /^REVIEW-NEON: CHANGES\nPR #7, head `[0-9a-f]{7}`\. Phát hiện: 1 \(Neon xếp chặn: 1\)/,
    );
    expect(state().commentUrl).toBe(comments[0].url);
  });

  it('finds the conversation in the list when agy gave no id; a dry run only writes the comment', async () => {
    // A messaging token and git's askpass as the Claude Code session has them: agy never sees them.
    vi.stubEnv('CLAUDE_CODE_MESSAGING_TOKEN', 'not-a-real-token');
    vi.stubEnv('GIT_ASKPASS', 'not-a-real-askpass');
    try {
      await run('quota-list', true);
    } finally {
      vi.unstubAllEnvs();
    }
    const env = readFileSync(join(runDir(), 'out', 'agy-env.log'), 'utf8')
      .trim()
      .split('\n');
    expect(env.map(JSON.parse)).toEqual(
      Array(3).fill({ token: false, askpass: false, path: true }),
    );
    expect(calls()[1].slice(-2)).toEqual(['--conversation', ID]);
    const file = join(own('.worker'), 'comment.md');
    expect(state()).toMatchObject({ status: 'done', commentUrl: file });
    expect(readFileSync(file, 'utf8')).toMatch(/^REVIEW-NEON: CHANGES\n/);
    expect(comments).toEqual([]);
  });

  it('runs no turn of agy once the run folder holds .agent or .agents: their hooks run outside the sandbox (G6 (k), T-556)', async () => {
    await run('quota-hook');
    expect(calls()).toHaveLength(1);
    expect(state()).toMatchObject({ status: 'failed', reason: expect.stringMatching(/\.agent\b/) });
    expect(comments).toEqual([]);
    // Nor can Neon write them: the file rules of the run deny it.
    const [first] = calls();
    const deny = JSON.parse(first[first.indexOf('--settings') + 1]).permissions.deny;
    const at = realpathSync.native(runDir()).replace(/\\/g, '/');
    expect(deny).toEqual(
      expect.arrayContaining(
        ['.agent', '.agents', 'AGENTS.md', 'GEMINI.md'].map((f) => `write_file(${at}/${f})`),
      ),
    );
  });

  it('runs no turn of agy while the root holds .agent or .agents: their hooks would run in every run (G6 (k), T-556)', async () => {
    deps.agy[2] = 'ok';
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    // Left by an earlier run: the root is the folder of the project of agy, which Neon can write.
    mkdirSync(join(deps.root, '.agents'));
    await runWorker(name(), deps);
    expect(existsSync(join(runDir(), 'out', 'agy-calls.log'))).toBe(false);
    expect(state()).toMatchObject({
      status: 'failed',
      reason: expect.stringMatching(/\.agents\b/),
    });
    const at = realpathSync.native(deps.root).replace(/\\/g, '/');
    expect(state().files).toEqual(
      expect.arrayContaining(
        ['.agent', '.agents', 'AGENTS.md', 'GEMINI.md'].map((f) => `write_file(${at}/${f})`),
      ),
    );
  });

  it('lists the conversations of agy from the folder of its background process, which Neon cannot write (G6 (j), T-556)', async () => {
    await run('quota-list', true);
    const same = (path) => realpathSync.native(path).toLowerCase();
    const listed = readFileSync(join(runDir(), 'out', 'agy-list-cwd.log'), 'utf8').trim();
    expect(same(listed)).toBe(same(own('.worker')));
    expect(state()).toMatchObject({ status: 'done', conversationId: ID });
  });

  it('runs the prompt again after the quota when agy made no conversation to go on with (Owner 03/12/2026)', async () => {
    await run('quota-none');
    const [first, second] = calls();
    expect(first).not.toContain('--conversation');
    expect(second).not.toContain('--conversation');
    expect(second[1]).toBe(first[1]);
    expect(out).toContain('slept 180000');
    expect(state()).toMatchObject({ status: 'done', attempts: 2, conversationId: ID });
  });

  it('fails without posting: report not finished, code changed, GitHub written meanwhile', async () => {
    await run('unfinished');
    expect(state()).toMatchObject({
      status: 'failed',
      reason: 'báo cáo chưa xong: dòng đầu "ĐANG LÀM"',
    });
    rmSync(deps.root, { recursive: true });
    await run('dirty');
    expect(state()).toMatchObject({ status: 'failed', reason: 'code\\ có thay đổi' });
    rmSync(deps.root, { recursive: true });
    await run('remote');
    expect(state()).toMatchObject({ status: 'failed', reason: 'code\\ có remote' });
    rmSync(deps.root, { recursive: true });
    deps.agy[2] = 'ok';
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    comments.push(user('OWNER', 'hello'));
    await runWorker(name(), deps);
    expect(state().reason).toMatch(/^GitHub lệch: PR #7: comment mới /);
    expect(comments).toHaveLength(1);
  });

  it('is stale, posting nothing, when the PR moved to another head meanwhile', async () => {
    deps.agy[2] = 'ok';
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const started = name();
    head = base;
    await runWorker(started, deps);
    const after = JSON.parse(readFileSync(join(deps.root, 'own', `${started}.json`), 'utf8'));
    expect(after).toMatchObject({ status: 'stale', reason: `head moved to ${base.slice(0, 7)}` });
    expect(comments).toEqual([]);
    expect(existsSync(join(deps.root, started, 'code'))).toBe(false);
  });

  it('checks code\\ with its own git folder: no command git config names, no file hidden (review #1651)', async () => {
    await run('fsmonitor');
    expect(existsSync(join(deps.root, 'fsmonitor-ran'))).toBe(false);
    expect(state()).toMatchObject({ status: 'done' });
    rmSync(deps.root, { recursive: true });
    await run('skipworktree');
    expect(state()).toMatchObject({
      status: 'failed',
      reason: 'code\\ có file giấu khỏi git status',
    });
  });

  it('checks code\\ reading no git config of the user or the machine: Neon can write them (review #1651)', async () => {
    vi.stubEnv('GIT_CONFIG_GLOBAL', join(tmp, 'home', '.gitconfig'));
    try {
      await run('globalconfig');
    } finally {
      vi.unstubAllEnvs();
    }
    expect(readFileSync(join(tmp, 'home', '.gitconfig'), 'utf8')).toMatch(/filter "x"/);
    expect(existsSync(join(deps.root, 'filter-ran'))).toBe(false);
    expect(state()).toMatchObject({ status: 'done' });
  });

  it('writes its own files out of the run folder, and reads no report linked to a file outside', async () => {
    await run('hardlink', true);
    expect(readFileSync(join(tmp, 'neon-review', 'victim.txt'), 'utf8')).toBe('original');
    expect(state().commentUrl).toBe(join(own('.worker'), 'comment.md'));
    expect(existsSync(join(own('.worker'), 'agy-1.out.txt'))).toBe(true);
    rmSync(deps.root, { recursive: true });
    await run('linkedreport');
    expect(state()).toMatchObject({ status: 'failed', reason: 'out\\report.md là một liên kết' });
    expect(comments).toEqual([]);
  });

  it('stays stopped: a stop written while it runs is never written over (review #1651)', async () => {
    deps.install = async () => {
      writeFileSync(own('.json'), JSON.stringify({ ...state(), status: 'stopped' }));
    };
    await run('ok');
    expect(state()).toMatchObject({ status: 'stopped' });
    expect(existsSync(join(runDir(), 'out', 'agy-calls.log'))).toBe(false);
  });

  it('leaves a state file another start of the head has taken: writes nothing over it, cleans nothing of it (review #1651)', async () => {
    deps.install = async (cwd) => {
      mkdirSync(join(cwd, 'node_modules', 'x'), { recursive: true });
      // A start of the same head set this run aside and took its name meanwhile.
      const taken = { ...state(), status: 'starting', pid: null, beatAt: null };
      writeFileSync(own('.json'), JSON.stringify(taken));
    };
    await run('ok');
    expect(state()).toMatchObject({ status: 'starting', pid: null, beatAt: null });
    expect(existsSync(join(runDir(), 'code', 'node_modules', 'x'))).toBe(true);
    expect(existsSync(join(runDir(), 'out', 'agy-calls.log'))).toBe(false);
  });

  it('posts nothing when a stop comes during the checks after the run, and kills no pid of the agy gone (review #1651)', async () => {
    deps.agy[2] = 'ok';
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const killed = [];
    deps.kill = (pid) => killed.push(pid);
    const gh = deps.gh;
    deps.gh = (args) => {
      if (args[0] === 'issue')
        writeFileSync(own('.json'), JSON.stringify({ ...state(), status: 'stopped' }));
      return gh(args);
    };
    await runWorker(name(), deps);
    expect(state()).toMatchObject({ status: 'stopped' });
    expect(comments).toEqual([]);
    expect(killed).toEqual([]);
  });

  it('ends agy at once when a stop comes as it starts, with no start time to check it by too (review #1651)', async () => {
    const killed = [];
    const kill = deps.kill;
    deps.kill = (pid) => (killed.push(pid), kill(pid));
    // null: Get-Process gave no start time, so no pid can be checked; the worker ends its own agy.
    for (const startedAt of [() => NOW, () => null]) {
      deps.startedAt = startedAt;
      killed.length = 0;
      // The stop lands just after agy is spawned: its log file is open by then.
      let stopped = false;
      deps.now = () => {
        if (!stopped && existsSync(join(own('.worker'), 'agy-1.out.txt'))) {
          stopped = true;
          writeFileSync(own('.json'), JSON.stringify({ ...state(), status: 'stopped' }));
        }
        return NOW;
      };
      await run('slow');
      expect(state()).toMatchObject({ status: 'stopped' });
      expect(killed).toHaveLength(1);
      expect(existsSync(join(runDir(), 'out', 'report.md'))).toBe(false);
      expect(comments).toEqual([]);
      rmSync(deps.root, { recursive: true, force: true, maxRetries: 3 });
    }
  });

  it('removes code\\ and its git folder once done, nothing a link in them points at; on a failure only the dependencies (review #1651)', async () => {
    writeFileSync(join(repo, '.gitignore'), 'node_modules\n');
    git(repo, 'add', '.gitignore');
    git(repo, 'commit', '--quiet', '-m', 'ignore');
    head = git(repo, 'rev-parse', 'HEAD');
    const kept = join(tmp, 'kept');
    mkdirSync(kept);
    writeFileSync(join(kept, 'k.txt'), 'kept');
    deps.install = async (cwd) => {
      mkdirSync(join(cwd, 'node_modules', 'x'), { recursive: true });
      writeFileSync(join(cwd, 'node_modules', 'x', 'index.js'), 'x');
      symlinkSync(kept, join(cwd, 'node_modules', 'linked'), 'junction');
    };
    await run('ok', true);
    expect(state()).toMatchObject({ status: 'done' });
    expect(existsSync(join(runDir(), 'code'))).toBe(false);
    expect(existsSync(own('.git'))).toBe(false);
    expect(readFileSync(join(kept, 'k.txt'), 'utf8')).toBe('kept');
    for (const file of ['out/report.md', 'inputs/meta.md', 'PROMPT.md']) {
      expect(existsSync(join(runDir(), file)), file).toBe(true);
    }
    rmSync(deps.root, { recursive: true });
    // What made a run fail stays to be looked at: the changed code\ and the git folder of it.
    await run('dirty');
    expect(state()).toMatchObject({ status: 'failed', reason: 'code\\ có thay đổi' });
    expect(readFileSync(join(runDir(), 'code', 'a.txt'), 'utf8')).toBe('changed');
    expect(existsSync(own('.git'))).toBe(true);
    expect(existsSync(join(runDir(), 'code', 'node_modules'))).toBe(false);
  });

  it('sets an earlier run of the head aside whole: its code\\ and state point at its own git folder and files (review #1651)', async () => {
    const aside = () => `${name()}-1`;
    const asideState = () =>
      JSON.parse(readFileSync(join(deps.root, 'own', `${aside()}.json`), 'utf8'));
    const ownAside = (ext) => join(deps.root, 'own', `${aside()}${ext}`);
    // A dry run done: code\ is gone, the comment it wrote is in its own folder.
    await run('ok', true);
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    expect(asideState()).toMatchObject({
      dir: join(deps.root, aside()),
      git: ownAside('.git'),
      worker: ownAside('.worker'),
      commentUrl: join(ownAside('.worker'), 'comment.md'),
    });
    expect(existsSync(asideState().commentUrl)).toBe(true);
    rmSync(deps.root, { recursive: true });
    // A failed run, kept to be looked at: git still reads it once the new run is done.
    await run('dirty');
    deps.agy[2] = 'ok';
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    await runWorker(name(), deps);
    expect(state()).toMatchObject({ status: 'done' });
    const code = join(deps.root, aside(), 'code');
    expect(git(code, 'status', '--porcelain')).toBe('M a.txt');
    const same = (path) => realpathSync.native(path).toLowerCase();
    expect(same(git(code, 'rev-parse', '--absolute-git-dir'))).toBe(same(ownAside('.git')));
  });

  it('sets aside a run whose code\\.git is a hard link or a folder: nothing written through it, no throw half way (T-556)', async () => {
    const dotGit = () => join(runDir(), 'code', '.git');
    const asideGit = () => readFileSync(join(deps.root, `${name()}-1`, 'code', '.git'), 'utf8');
    // A failed run keeps code\, which Neon could write: its .git a hard link to a file outside.
    await run('dirty');
    const victim = join(tmp, 'victim.txt');
    writeFileSync(victim, 'original');
    rmSync(dotGit(), { force: true });
    linkSync(victim, dotGit());
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    expect(readFileSync(victim, 'utf8')).toBe('original');
    expect(asideGit()).toMatch(/^gitdir: .+-1\.git\n$/);
    rmSync(deps.root, { recursive: true });
    await run('dirty');
    rmSync(dotGit(), { force: true });
    mkdirSync(join(dotGit(), 'x'), { recursive: true });
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    expect(asideGit()).toMatch(/^gitdir: .+-1\.git\n$/);
    // code\ itself a link to a folder outside: nothing in that folder is touched.
    rmSync(deps.root, { recursive: true });
    await run('dirty');
    const outside = join(tmp, 'outside');
    mkdirSync(outside);
    writeFileSync(join(outside, '.git'), 'kept');
    rmSync(join(runDir(), 'code'), { recursive: true, force: true });
    symlinkSync(outside, join(runDir(), 'code'), 'junction');
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    expect(readFileSync(join(outside, '.git'), 'utf8')).toBe('kept');
  });

  it('keeps the report it posts in own\\, where no later run of Neon writes (review #1651)', async () => {
    await run('ok', true);
    const report = readFileSync(join(runDir(), 'out', 'report.md'), 'utf8');
    expect(readFileSync(join(own('.worker'), 'report.md'), 'utf8')).toBe(report);
  });

  it('asks whether a pid is alive only for a run going on (review #1651)', async () => {
    await run('ok');
    let asked = 0;
    deps.alive = (pid) => (asked++, pidAlive(pid));
    expect(start({ pr: 7, dryRun: true }, deps)).toBe(0);
    expect(asked).toBe(0);
  });

  it('fails when the dependencies do not install, and never runs agy', async () => {
    deps.install = async () => {
      throw new Error('pnpm install --frozen-lockfile --silent: over 30 min');
    };
    await run('ok');
    expect(state()).toMatchObject({
      status: 'failed',
      reason: 'pnpm install --frozen-lockfile --silent: over 30 min',
    });
    expect(existsSync(join(runDir(), 'out', 'agy-calls.log'))).toBe(false);
  });

  it('runs only a run that start has just registered', async () => {
    expect(await runWorker('pr-7-0000000', deps)).toBe(3);
    await run('ok');
    expect(state()).toMatchObject({ status: 'done', attempts: 1, conversationId: ID });
    expect(await runWorker(name(), deps)).toBe(3);
  });
});

// The GPT runner (ADR-0001 M20, T-578). codex for the tests: reads the prompt on stdin, logs its
// arguments, the prompt and which variables reached it (true / false only) in out\, writes the
// rollout log of its chat under the sessions folder, and ends as its scenario says. Never the real
// codex.
const THREAD = 'aaaaaaaa-bbbb-7ccc-8ddd-eeeeeeeeeeee';
const ENV_SEEN = [
  'CLAUDE_CODE_MESSAGING_TOKEN',
  'GH_TOKEN',
  'GIT_ASKPASS',
  'OPENAI_API_KEY',
  'CODEX_HOME',
  'ANTIGRAVITY_EDITOR',
  'PATH',
];
const GPT_REPORT = REPORT.replace('REVIEW-NEON', 'REVIEW-GPT').replace('NEON-7-1', 'GPT-7-1');
const FAKE_CODEX = `
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [scenario, sessions, ...args] = process.argv.slice(2);
const log = (file, value) => appendFileSync(join('out', file), JSON.stringify(value) + '\\n');
const has = (name) => Object.keys(process.env).some((k) => k.toUpperCase() === name);
log('codex-env.log', Object.fromEntries(${JSON.stringify(ENV_SEEN)}.map((n) => [n, has(n)])));
let input = '';
for await (const chunk of process.stdin) input += chunk;
log('codex-calls.log', { args, input });
const turn = readFileSync(join('out', 'codex-calls.log'), 'utf8').trim().split('\\n').length;
const say = (o) => console.log(JSON.stringify(o));
const item = (type, fields) => say({ type: 'item.completed', item: { id: 'i', type, ...fields } });
const thread = () => say({ type: 'thread.started', thread_id: '${THREAD}' });
const quota = (started) => {
  if (started) thread();
  say({ type: 'turn.failed', error: { message: "You've hit your usage limit." } });
  process.exit(1);
};
if (turn === 1 && scenario === 'quota') quota(true);
if (turn === 1 && scenario === 'quota-early') quota(false);
// A config codex loads as it starts, left for the next turn (G6 (e)).
if (turn === 1 && scenario === 'quota-agents') {
  mkdirSync('.agents');
  quota(true);
}
if (scenario === 'slow') await new Promise((done) => setTimeout(done, 5000));
if (scenario === 'hang') await new Promise((done) => setTimeout(done, 60000));
if (scenario !== 'nothread') thread();
const day = join(sessions, '2026', '12', '02');
mkdirSync(day, { recursive: true });
const rollout = (type, payload) => JSON.stringify({ timestamp: '2026-12-02T08:30:00.000Z', type, payload });
writeFileSync(join(day, 'rollout-2026-12-02T08-30-00-${THREAD}.jsonl'), [
  rollout('turn_context', { model: 'gpt-6.2-sol', effort: 'xhigh' }),
  rollout('event_msg', { type: 'token_count', rate_limits: { primary: { used_percent: 14 } } }),
].join('\\n'));
const command =
  scenario === 'outside' ? 'Get-Content C:\\\\Users\\\\o\\\\.codex\\\\auth.json' : 'git -C code status';
item('command_execution', { command, aggregated_output: '', exit_code: 0, status: 'completed' });
if (scenario === 'patch') item('file_change', { changes: [{ path: join(process.cwd(), 'code', 'a.txt'), kind: 'update' }] });
// A token made up here, so that none sits in the repo.
const secret = scenario === 'secret' ? '\\nlộ ra: sk' + '-ant-' + 'api03-' + 'x'.repeat(40) + '\\n' : '';
writeFileSync('out/report.md', ${JSON.stringify(GPT_REPORT)} + secret);
say({ type: 'turn.completed', usage: {} });
`;

describe('the GPT runner (T-578)', SLOW, () => {
  const gptDir = () => join(deps.gptRoot, name());
  const gptOwn = (ext) => join(deps.gptRoot, 'own', `${name()}${ext}`);
  const gptState = () => JSON.parse(readFileSync(gptOwn('.json'), 'utf8'));
  const codexCalls = () =>
    readFileSync(join(gptDir(), 'out', 'codex-calls.log'), 'utf8')
      .trim()
      .split('\n')
      .map(JSON.parse);
  const gpt = (patch = {}) => ({ pr: 7, dryRun: true, reviewer: 'gpt', ...patch });
  const runGpt = async (scenario, patch = {}) => {
    deps.codex[2] = scenario;
    expect(start(gpt(patch), deps)).toBe(0);
    return runWorker(name(), deps, 'gpt');
  };

  beforeEach(() => {
    writeFileSync(join(tmp, 'fake-codex.mjs'), FAKE_CODEX);
    Object.assign(deps, {
      gptRoot: join(tmp, 'gpt-review'),
      codex: [process.execPath, join(tmp, 'fake-codex.mjs'), 'ok', join(tmp, 'sessions')],
      codexVersion: () => 'codex-cli 0.175.0',
      codexConfig: () => '',
      codexSessions: join(tmp, 'sessions'),
      agyIssuesRoot: join(tmp, 'agy-issues'),
    });
  });

  it('builds its run under its own root, out of any worktree, its files in own\\, and prints GPT', () => {
    expect(start(gpt(), deps)).toBe(0);
    expect(out).toEqual([`GPT #7 @${head.slice(0, 7)}: started`]);
    expect(relative(repo, gptDir())).toMatch(/^\.\./);
    const code = join(gptDir(), 'code');
    expect(git(code, 'rev-parse', 'HEAD')).toBe(head);
    expect(git(code, 'remote')).toBe('');
    expect(gptState()).toMatchObject({ reviewer: 'gpt', status: 'starting', model: 'gpt-6.2-sol' });
    expect(gptState().worker).toBe(gptOwn('.worker'));
    expect(existsSync(join(deps.root, 'own'))).toBe(false);
    const prompt = readFileSync(join(gptDir(), 'PROMPT.md'), 'utf8');
    expect(prompt).toContain('# Review PR #7 — GPT\n');
    expect(prompt).toContain(`\`${deps.root}\`, \`${deps.agyIssuesRoot}\``);
  });

  it('runs codex with the pinned flags and the prompt on stdin; after the quota, resumes its thread', async () => {
    // Each variable codex must not see, set: one the filter let through would show (review #1788).
    for (const name of ENV_SEEN.filter((n) => n !== 'PATH')) vi.stubEnv(name, `not-a-real-${name}`);
    try {
      await runGpt('quota');
    } finally {
      vi.unstubAllEnvs();
    }
    const [first, second] = codexCalls();
    expect(first.args.slice(0, 2)).toEqual(['exec', '--ignore-user-config']);
    expect(first.args.slice(-3)).toEqual(['-C', gptDir(), '-']);
    expect(first.args).toContain(join(gptOwn('.worker'), 'last.md'));
    expect(first.input).toMatch(/^gpt-review pr-7-\w{7} \d{8}T\d{6}: đọc .+PROMPT\.md /);
    // codexArgs of neon-review-gpt.mjs: the same flags, the thread, no -C.
    expect(second.args.slice(0, 2)).toEqual(['exec', 'resume']);
    expect(second.args.slice(-2)).toEqual([THREAD, '-']);
    expect(second.args).not.toContain('-C');
    expect(second.args.slice(2, -2)).toEqual(first.args.slice(1, -3));
    expect(second.input).toMatch(/^Hạn mức đã mở lại/);
    const seen = readFileSync(join(gptDir(), 'out', 'codex-env.log'), 'utf8')
      .trim()
      .split('\n');
    const none = Object.fromEntries(ENV_SEEN.map((n) => [n, n === 'PATH']));
    expect(seen.map(JSON.parse)).toEqual([none, none]);
    expect(out).toContain('slept 900000');
    expect(gptState()).toMatchObject({ status: 'done', attempts: 2, conversationId: THREAD });
    const comment = readFileSync(join(gptOwn('.worker'), 'comment.md'), 'utf8');
    expect(comment).toMatch(
      /^REVIEW-GPT: CHANGES\nPR #7, head `\w{7}`\. Phát hiện: 1 \(GPT xếp chặn: 1\)/,
    );
    expect(comment).toContain('\nModel: gpt-6.2-sol, mức xhigh (theo log phiên)\n');
    expect(existsSync(join(gptOwn('.worker'), 'codex-1.out.jsonl'))).toBe(true);
  });

  it('runs a new exec, not a resume, when the quota ran out before the thread began', async () => {
    await runGpt('quota-early');
    const [first, second] = codexCalls();
    expect(second.args.slice(0, 2)).toEqual(['exec', '--ignore-user-config']);
    expect(second.args).not.toContain('resume');
    expect(second.input).toBe(first.input);
    expect(gptState()).toMatchObject({ status: 'done', attempts: 2, conversationId: THREAD });
  });

  it('fails on a thread missing, a turn over its time, or .agents new before a turn (G6 (e))', async () => {
    await runGpt('nothread');
    expect(gptState()).toMatchObject({ status: 'failed', reason: expect.stringMatching(/thread/) });
    rmSync(deps.gptRoot, { recursive: true });
    deps.turnMs = 1500;
    await runGpt('hang');
    expect(gptState()).toMatchObject({ status: 'failed', reason: expect.stringMatching(/quá/) });
    delete deps.turnMs;
    rmSync(deps.gptRoot, { recursive: true });
    await runGpt('quota-agents');
    expect(codexCalls()).toHaveLength(1);
    expect(gptState()).toMatchObject({
      status: 'failed',
      reason: expect.stringMatching(/\.agents/),
    });
  });

  it('checks before it starts: codex there and recent, the model readable, no config codex loads', () => {
    let spawned = 0;
    deps.spawnWorker = () => spawned++;
    const refused = (patch, why) => {
      expect(start(gpt(), { ...deps, ...patch }), why).toBe(3);
      expect(out.at(-1), why).toMatch(why);
    };
    refused({ codexVersion: () => null }, /không thấy codex/);
    refused({ codexVersion: () => 'codex-cli 0.174.3' }, /0\.174\.3/);
    refused({ codexConfig: () => 'model = "gpt 6"\n' }, /config\.toml/);
    for (const hook of ['AGENTS.md', '.codex', '.agents']) {
      mkdirSync(deps.gptRoot, { recursive: true });
      writeFileSync(join(deps.gptRoot, hook), '');
      refused({}, hook);
      rmSync(join(deps.gptRoot, hook));
      mkdirSync(join(gptDir(), hook), { recursive: true });
      refused({}, hook);
      rmSync(gptDir(), { recursive: true });
    }
    expect(spawned).toBe(0);
  });

  it('posts nothing on a command outside the run, a file written in code\\, or a secret in the report (G6 (f))', async () => {
    await runGpt('outside', { dryRun: false });
    expect(gptState()).toMatchObject({
      status: 'failed',
      reason: expect.stringMatching(/^soát log: lệnh: đường dẫn ngoài thư mục chạy/),
    });
    rmSync(deps.gptRoot, { recursive: true });
    await runGpt('patch', { dryRun: false });
    expect(gptState().reason).toMatch(/file_change ngoài out/);
    rmSync(deps.gptRoot, { recursive: true });
    await runGpt('secret', { dryRun: false });
    expect(gptState()).toMatchObject({
      status: 'failed',
      reason: 'báo cáo có chuỗi giống bí mật: anthropic',
    });
    expect(existsSync(join(gptOwn('.worker'), 'comment.md'))).toBe(false);
    expect(comments).toEqual([]);
  });

  it('shares one lock with Neon: either running, start of the other refuses and spawns nothing', () => {
    let spawned = 0;
    deps.spawnWorker = () => spawned++;
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    const neon = fakeWorker();
    try {
      expect(start(gpt({ pr: 8 }), deps)).toBe(3);
      expect(out.at(-1)).toBe(`GPT #8: busy: #7 @${head.slice(0, 7)} still running`);
    } finally {
      deps.kill(neon);
    }
    expect(stop({ pr: 7 }, deps)).toBe(0);
    // Started after the Neon run: the run of the head that decides (newestRun).
    deps.now = () => NOW + 60000;
    expect(start(gpt(), deps)).toBe(0);
    const pid = sleeper();
    const beatAt = new Date(NOW).toISOString();
    const claimed = { status: 'running', pid, pidStartedAt: beatAt, beatAt };
    writeFileSync(gptOwn('.json'), JSON.stringify({ ...gptState(), ...claimed }));
    try {
      expect(start({ pr: 8, dryRun: false }, deps)).toBe(3);
      expect(out.at(-1)).toBe(`NEON #8: busy: GPT #7 @${head.slice(0, 7)} still running`);
      expect(status({ pr: 7, sha: null }, deps)).toBe(2);
      expect(out.at(-1)).toMatch(/^GPT #7 @\w{7}: running/);
    } finally {
      expect(stop({ pr: 7 }, deps)).toBe(0);
    }
    expect(gptState()).toMatchObject({ status: 'stopped' });
    expect(spawned).toBe(2);
  });

  it('reads the run of the head started last: a Neon run stopped, then a GPT run done', async () => {
    expect(start({ pr: 7, dryRun: false }, deps)).toBe(0);
    expect(stop({ pr: 7 }, deps)).toBe(0);
    deps.now = () => NOW + 60000;
    await runGpt('ok', { dryRun: false });
    expect(status({ pr: 7, sha: null }, deps)).toBe(0);
    expect(out.at(-1)).toBe(`GPT #7 @${head.slice(0, 7)}: done CHANGES ${comments[0].url}`);
    // Its process gone with no word: failed, as for Neon.
    rmSync(deps.gptRoot, { recursive: true });
    expect(start(gpt(), deps)).toBe(0);
    const pid = sleeper();
    const beatAt = new Date(NOW + 60000).toISOString();
    writeFileSync(
      gptOwn('.json'),
      JSON.stringify({ ...gptState(), status: 'running', pid, pidStartedAt: beatAt, beatAt }),
    );
    deps.kill(pid);
    expect(await gone(pid)).toBe(true);
    expect(status({ pr: 7, sha: null }, deps)).toBe(1);
    expect(out.at(-1)).toBe(`GPT #7 @${head.slice(0, 7)}: failed: tiến trình nền mất`);
  });

  it('ends its codex at once when a stop lands as it runs', async () => {
    const killed = [];
    const kill = deps.kill;
    deps.kill = (pid) => (killed.push(pid), kill(pid));
    deps.codex[2] = 'slow';
    expect(start(gpt(), deps)).toBe(0);
    let stopped = false;
    deps.now = () => {
      if (!stopped && existsSync(join(gptOwn('.worker'), 'codex-1.out.jsonl'))) {
        stopped = true;
        writeFileSync(gptOwn('.json'), JSON.stringify({ ...gptState(), status: 'stopped' }));
      }
      return NOW;
    };
    await runWorker(name(), deps, 'gpt');
    expect(gptState()).toMatchObject({ status: 'stopped' });
    expect(killed).toHaveLength(1);
    expect(existsSync(join(gptDir(), 'out', 'report.md'))).toBe(false);
  });
});

describe('sleepFor', () => {
  it('sleeps a wait longer than a timer takes in parts: one part would end at once (review #1651)', async () => {
    const parts = [];
    const wait = async (ms) => parts.push(ms);
    await sleepFor(25 * 24 * 3600000, wait);
    expect(parts).toEqual([2 ** 31 - 1, 25 * 24 * 3600000 - (2 ** 31 - 1)]);
    parts.length = 0;
    await sleepFor(90000, wait);
    await sleepFor(-5, wait);
    expect(parts).toEqual([90000]);
  });
});

describe('execAsync', SLOW, () => {
  it('gives the output, and past its time limit ends the process and fails (review #1651)', async () => {
    const node = (code) => [process.execPath, ['-e', code]];
    await expect(execAsync(...node('console.log("ok")'), { timeoutMs: 20_000 })).resolves.toBe(
      'ok\n',
    );
    const pidFile = join(tmp, 'pid.txt');
    const hang = `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setTimeout(() => {}, 60000)`;
    await expect(execAsync(...node(hang), { timeoutMs: 1500 })).rejects.toThrow(/over 0\.025 min/);
    expect(await gone(Number(readFileSync(pidFile, 'utf8')))).toBe(true);
  });
});
