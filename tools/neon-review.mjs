/* global process, setInterval, clearInterval, setTimeout, clearTimeout, URL, Buffer */
// One Neon review of a PR head (T-550, ADR-0001 appendix M17), run by the orchestrating session of
// auto-issues (.claude/skills/auto-issues); machine setup and G6: docs/setup/neon-review.md.
//
//   node tools/neon-review.mjs start <N> [--dry-run]     build the run folder, start the review
//                                                        in a background process and exit: 0
//                                                        started, 3 a run still going on this
//                                                        machine (stop it first) or refused
//   node tools/neon-review.mjs status <N> [--sha <sha>]  one read for that head (default the PR's):
//                                                        0 done, 1 failed / stale / stopped, 2
//                                                        running or waiting for the quota, 4 no
//                                                        run on this machine (a REVIEW-NEON on
//                                                        the PR or not)
//   node tools/neon-review.mjs stop <N>                  stop the run of that PR, agy too
//
// 3 also means a read failed, 64 usage. The last stdout line is "NEON #<N> @<sha7>: <state>". A
// run is <root>\pr-<N>-<sha7>\ (code\ at the head with no remote, inputs\, out\, PROMPT.md), where
// Neon works; its state file, the git folder of code\ and the files of the background process sit
// in <root>\own\, which agy is denied writing (G6 (f)). Root: C:\workspace\neon-review, or
// NEON_REVIEW_ROOT. With --dry-run the comment goes to own\pr-<N>-<sha7>.worker\comment.md and a
// merged PR is taken too. Pure part: neon-review-core.mjs.

import { spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitEnv } from './git-files.mjs';
import {
  EXIT,
  HOOK_FOLDERS,
  USAGE,
  agyArgs,
  agyEnv,
  agyOutcome,
  baseline,
  commentBody,
  conversationFromList,
  drift,
  fileRules,
  fillTemplate,
  inputFiles,
  neonComment,
  parseArgs,
  promptValues,
  readReport,
  runName,
  runStatus,
  runTag,
  short,
  statusOf,
} from './neon-review-core.mjs';

// Windows runs a program named bare from the working folder before PATH unless this is set in the
// caller: agy runs from the run folder, which Neon writes, so an agy.exe it left there would run
// outside the sandbox (review #1651). Set before any spawn of this process and its children.
process.env.NoDefaultCurrentDirectoryInExePath = '1';

const PR_FIELDS =
  'number,state,title,body,labels,headRefOid,baseRefName,mergeCommit,closingIssuesReferences,comments,reviews';
const ISSUE_FIELDS = 'number,title,body,labels,comments';
const TEMPLATE = new URL('./neon-review-prompt.txt', import.meta.url);
// How often the background process writes its state: statusOf calls it gone after 10 min silent.
const BEAT_MS = 30000;

const iso = (ms) => new Date(ms).toISOString();
const line = (n, sha, text) => `NEON #${n}${sha ? ` @${short(sha)}` : ''}: ${text}`;
const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
};
// Something is at `path`, a link to nothing too (existsSync follows the link).
const present = (path) => {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
};
const writeJson = (path, value) => {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  writeFileSync(`${path}.tmp`, text);
  try {
    renameSync(`${path}.tmp`, path);
  } catch {
    // Windows refuses the rename while another program holds the file (an antivirus): write it.
    writeFileSync(path, text);
  }
};
// How long the dependencies may take to install, and agy to list its conversations.
const INSTALL_MS = 30 * 60000;
const LIST_MS = 2 * 60000;

/** Ends a process and the processes it started. */
function killTree(pid) {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
  } else if (pidAlive(-pid)) process.kill(-pid, 'SIGKILL');
  else if (pidAlive(pid)) process.kill(pid, 'SIGKILL');
}

/**
 * Run a command without holding the event loop (the beat of the background process goes on) and
 * give its stdout; fail with its stderr, and past `timeoutMs` end it and its children and fail.
 */
export function execAsync(cmd, args, { timeoutMs, ...options }) {
  return new Promise((done, fail) => {
    const child = spawn(cmd, args, { windowsHide: true, ...options });
    const out = [];
    const err = [];
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => err.push(chunk));
    const what = `${cmd} ${args.slice(0, 2).join(' ')}`.trim();
    const timer = setTimeout(() => {
      killTree(child.pid);
      fail(new Error(`${what}: over ${timeoutMs / 60000} min`));
    }, timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      fail(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const text = (chunks) => Buffer.concat(chunks).toString('utf8');
      if (code === 0) done(text(out));
      else fail(new Error(`${what}: ${text(err).trim() || `exit ${code}`}`));
    });
  });
}

/** Run a command and return its stdout; throw with its stderr. */
function exec(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    maxBuffer: 2 ** 28,
    windowsHide: true,
    ...options,
  });
  if (r.status === 0) return r.stdout;
  throw new Error(
    `${cmd} ${args.slice(0, 2).join(' ')}: ${r.error?.message || r.stderr?.trim() || `exit ${r.status}`}`,
  );
}
const git = (args) => exec('git', args, { env: gitEnv() });

// The longest wait a timer takes: past it setTimeout fires at once (review #1651).
const TIMER_MAX_MS = 2 ** 31 - 1;
const timer = (ms) => new Promise((done) => setTimeout(done, ms));
/** Sleeps `ms`: a wait longer than a timer takes, in parts. */
export async function sleepFor(ms, wait = timer) {
  for (let left = ms; left > 0; left -= TIMER_MAX_MS) await wait(Math.min(left, TIMER_MAX_MS));
}

/** True while a process has that pid (a pid alone may be in use again: statusOf also asks a beat). */
export function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

const ownRoot = (d) => join(d.root, 'own');
/**
 * Where the run named `name` lives (T-556: one place for them): `dir`, its folder under the root,
 * where Neon works; in <root>\own\, out of the run folder and denied to agy (G6 (f)), `file` its
 * state, `git` the git folder of code\, `worker` the files of its background process.
 */
const runPaths = (d, name) => ({
  dir: resolve(d.root, name),
  file: join(ownRoot(d), `${name}.json`),
  git: join(ownRoot(d), `${name}.git`),
  worker: join(ownRoot(d), `${name}.worker`),
});
const stateFile = (d, name) => runPaths(d, name).file;
// Whether the worker lives is asked only of a run on its beat: each ask runs tasklist (review #1651).
const statusFor = (d, state) =>
  statusOf(state, {
    now: d.now(),
    alive:
      Boolean(state && runStatus(state.status).beats && state.pid) && d.alive(state.pid, 'node'),
  });
/**
 * git on code\ of a run with its git folder in own\ (`state.git`), never the `.git` that code\
 * holds: Neon can write code\ but not own\. No fsmonitor command, no hook, and no config but the
 * repo's: agy's file tools can write the user's (probe I), and a git command of the checks runs
 * outside the sandbox, with the session's environment (review #1651). `no-config` and `no-hooks`
 * never exist.
 */
const codeGit =
  ({ git: gitDir, dir }) =>
  (...args) =>
    exec(
      'git',
      [
        ...['--git-dir', gitDir, '--work-tree', join(dir, 'code')],
        ...['-c', 'core.fsmonitor=false', '-c', `core.hooksPath=${join(gitDir, 'no-hooks')}`],
        ...args,
      ],
      {
        env: {
          ...gitEnv(),
          GIT_CONFIG_GLOBAL: join(gitDir, 'no-config'),
          GIT_CONFIG_NOSYSTEM: '1',
        },
      },
    ).trim();
// How far the start of a process may be from when the worker wrote it down.
const SPAWN_SLACK_MS = 60000;
/**
 * The process the worker wrote down at `at` (itself, or its agy) still holds `pid`: that program
 * holds it, and began then, not later (Windows reuses pids: a restart, then the IDE's agy or
 * another node taking it, review #1651).
 */
const sameProcess = (d, pid, at, image) =>
  Boolean(pid) &&
  d.alive(pid, image) &&
  Math.abs((d.startedAt(pid) ?? -Infinity) - Date.parse(at)) <= SPAWN_SLACK_MS;
/** The agy of a run not ended yet, still alive. */
const agyAlive = (d, state) =>
  runStatus(state.status).unfinished && sameProcess(d, state.agyPid, state.agyStartedAt, 'agy');
/** The state of every run on this machine. */
function runs(d) {
  if (!existsSync(ownRoot(d))) return [];
  return readdirSync(ownRoot(d))
    .filter((file) => /^pr-\d+-[0-9a-f]{7}\.json$/.test(file))
    .map((file) => readJson(join(ownRoot(d), file)))
    .filter(Boolean);
}
/**
 * The runs still going on this machine, one at a time for the quota (M17): its background process
 * alive, or its agy alive after that process died (review #1651).
 */
const going = (d) => runs(d).filter((s) => statusFor(d, s).code === EXIT.running || agyAlive(d, s));

/**
 * A path as the disk names it (long names, not 8.3), from its nearest folder that exists; as given
 * when none does, on a drive not there (the parent of `Q:\` is itself, review #1651).
 */
function real(path) {
  const rest = [];
  let at = resolve(path);
  while (!existsSync(at)) {
    if (dirname(at) === at) return resolve(path);
    rest.unshift(basename(at));
    at = dirname(at);
  }
  return join(realpathSync.native(at), ...rest);
}

/**
 * The folders `agy -p` loads hooks and rules from as it starts (G6 (k), runs Q2, Q8): the root, the
 * folder of its project, and the run folder it works in. The file rules of the run deny writing
 * them (`start`), and the check before each turn looks for hooks there (`runWorker`): one list, so
 * a folder added for a later agy reaches both (T-557).
 */
const agyFolders = (d, dir) => [real(d.root), real(dir)];

/**
 * Keeps an earlier run of the same head (failed, stopped, a dry run) as `<name>-<k>`, whole: its
 * code\.git and the paths in its state file name the new names, or git there would read the git
 * folder of the run that takes the old name (review #1651).
 */
function setAside(d, name) {
  const taken = (n) => Object.values(runPaths(d, n)).some((p) => existsSync(p));
  if (!taken(name)) return;
  let k = 1;
  while (taken(`${name}-${k}`)) k++;
  const from = runPaths(d, name);
  const { file, ...to } = runPaths(d, `${name}-${k}`);
  for (const [key, path] of Object.entries(from)) {
    if (existsSync(path)) renameSync(path, key === 'file' ? file : to[key]);
  }
  // code\.git made anew, never written in place: Neon could have made it a link to a file outside
  // or a folder (T-556). Removed first: Windows refuses to create a hidden file anew, and git hides
  // it. Only in a code\ that is a folder, not a link to one.
  const code = join(to.dir, 'code');
  if (present(code) && lstatSync(code).isDirectory()) {
    const dotGit = join(code, '.git');
    rmSync(dotGit, { recursive: true, force: true });
    writeFileSync(dotGit, `gitdir: ${resolve(to.git).replace(/\\/g, '/')}\n`);
  }
  const s = readJson(file);
  if (!s) return;
  // A dry run's comment is a file in its worker folder.
  const comment =
    s.commentUrl === join(s.worker, 'comment.md') ? join(to.worker, 'comment.md') : null;
  writeJson(file, { ...s, ...to, commentUrl: comment ?? s.commentUrl });
}

export function start({ pr: n, dryRun }, d) {
  const busy = going(d);
  if (busy.length) {
    const runs = busy.map((s) => `#${s.pr} @${short(s.head)}`).join(', ');
    d.print(line(n, null, `busy: ${runs} still running`));
    return EXIT.look;
  }
  const pr = JSON.parse(d.gh(['pr', 'view', String(n), '--json', PR_FIELDS]));
  const H = pr.headRefOid;
  const refuse = (why) => {
    d.print(line(n, H, why));
    return EXIT.look;
  };
  if (pr.state !== 'OPEN' && !(dryRun && pr.state === 'MERGED')) return refuse(`PR is ${pr.state}`);
  const closes = pr.closingIssuesReferences ?? [];
  if (closes.length !== 1) return refuse(`PR closes ${closes.length} Issues, not one`);
  const name = runName(n, H);
  const { file, ...paths } = runPaths(d, name);
  const { dir } = paths;
  const worktrees = git(['-C', d.repo, 'worktree', 'list', '--porcelain'])
    .match(/^worktree .+$/gm)
    .map((w) => real(w.slice(9)));
  const within = (folder) => {
    const rel = relative(folder, real(dir));
    return rel === '' || !(rel.startsWith('..') || isAbsolute(rel));
  };
  if (worktrees.some(within)) return refuse(`${dir} is inside the worktree of the repo`);
  // agy is denied writing the profile (G6 (g)): there Neon could not write its report.
  if (within(real(d.home))) return refuse(`${dir} is inside the home folder`);
  const issue = JSON.parse(
    d.gh(['issue', 'view', String(closes[0].number), '--json', ISSUE_FIELDS]),
  );
  setAside(d, name);
  for (const sub of ['code', 'inputs', 'out']) mkdirSync(join(dir, sub), { recursive: true });
  mkdirSync(paths.worker, { recursive: true });
  d.fetch(pr);
  // A merged PR is diffed from where it left its base: the first parent of its merge commit.
  const onto = pr.state === 'MERGED' ? `${pr.mergeCommit.oid}^1` : `origin/${pr.baseRefName}`;
  const base = git(['-C', d.repo, 'merge-base', H, onto]).trim();
  git(['init', '--quiet', `--separate-git-dir=${paths.git}`, join(dir, 'code')]);
  const code = codeGit(paths);
  code('fetch', '--quiet', '--no-tags', pathToFileURL(d.repo).href, H);
  code('checkout', '--quiet', '--detach', 'FETCH_HEAD');
  const files = {
    ...inputFiles({ pr, issue, base }),
    'diff.patch': git(['-C', d.repo, 'diff', `${base}...${H}`]),
    'diff-stat.txt': git(['-C', d.repo, 'diff', '--stat', `${base}...${H}`]),
  };
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, 'inputs', file), text);
  const values = promptValues({
    pr: n,
    issue: issue.number,
    head: H,
    runDir: dir,
    root: resolve(d.root),
  });
  writeFileSync(join(dir, 'PROMPT.md'), fillTemplate(readFileSync(TEMPLATE, 'utf8'), values));
  // The file rules of the run (G6 (f)): the paths as the disk names them, with the drive letter.
  const rules = fileRules({
    own: real(ownRoot(d)),
    worktrees,
    home: real(d.home),
    localAppData: d.localAppData && real(d.localAppData),
    appData: d.appData && real(d.appData),
    workspaces: agyFolders(d, dir),
  });
  // Everything the run is judged by stays in own\, denied to agy's file tools.
  writeJson(file, {
    ...{ pr: n, issue: issue.number, head: H, base, dryRun, ...paths, files: rules },
    tag: runTag(name, d.now()),
    ...{ status: 'starting', startedAt: iso(d.now()), beatAt: null, pid: null, agyPid: null },
    ...{ attempts: 0, conversationId: null, resetsAt: null, reason: null, commentUrl: null },
    baseline: baseline(pr, issue),
  });
  d.spawnWorker(name);
  d.print(line(n, H, 'started'));
  return EXIT.done;
}

/**
 * The state file of the head decides (review #1651): done only with the very comment the run
 * posted, so a REVIEW-NEON written by anything else never reads as done, nor when this machine
 * has no run of that head: that is none, and the pipeline starts one (T-556).
 */
export function status({ pr: n, sha }, d) {
  const pr = JSON.parse(d.gh(['pr', 'view', String(n), '--json', 'headRefOid,comments']));
  const target = sha ?? pr.headRefOid;
  const state = readJson(stateFile(d, runName(n, target)));
  // The id of a comment, as `gh pr comment` prints its link and `gh pr view` lists it.
  const idOf = (url) => /#issuecomment-(\d+)$/.exec(url ?? '')?.[1];
  const ours = (c) => idOf(c.url) !== undefined && idOf(c.url) === idOf(state.commentUrl);
  const posted = state?.status === 'done' && neonComment(pr.comments.filter(ours), target);
  if (posted) {
    d.print(line(n, target, `done ${posted.verdict} ${posted.url}`));
    return EXIT.done;
  }
  const { code, text } = statusFor(d, state);
  d.print(line(n, target, text));
  return code;
}

/**
 * What a run leaves goes when it ends (review #1651): the copied dependencies (~340 MB) however
 * it ends; code\ and its git folder (~50 MB) once done or stale, kept to be looked at otherwise.
 * The report, the inputs and the logs stay. rmSync takes a junction away, never what it points
 * at; it tries again while a process just killed still holds a file.
 */
function cleanUp(state) {
  const { over } = runStatus(state.status);
  const gone = over
    ? [join(state.dir, 'code'), state.git]
    : [join(state.dir, 'code', 'node_modules')];
  for (const path of gone) {
    try {
      rmSync(path, { recursive: true, force: true, maxRetries: 10 });
    } catch {
      // a file still held: left for a cleanup by hand
    }
  }
}

/** Stops the runs of the PR not ended yet: their agy and its children, then the worker. */
export function stop({ pr: n }, d) {
  const mine = runs(d).filter((s) => s.pr === n && runStatus(s.status).unfinished);
  if (!mine.length) d.print(line(n, null, 'no run to stop'));
  for (const s of mine) {
    // agy while agy.exe holds its pid, the worker only while it beats and began when it claimed
    // the run: the pid of a worker that died may belong to another node by now (review #1651).
    if (agyAlive(d, s)) d.kill(s.agyPid);
    const beats = statusFor(d, s).code === EXIT.running;
    if (beats && sameProcess(d, s.pid, s.pidStartedAt, 'node')) d.kill(s.pid);
    const file = stateFile(d, runName(n, s.head));
    writeJson(file, { ...readJson(file), status: 'stopped', reason: null });
    // A worker killed runs no cleanup of its own; one left alive cleans up too (review #1651).
    cleanUp({ ...s, status: 'stopped' });
    d.print(line(n, s.head, 'stopped'));
  }
  return EXIT.done;
}

/**
 * One agy run, its streams in `<dir>.worker\agy-<k>.out.txt` / `.err.txt`; `started` gets its
 * child process (and may end it: a run stopped meanwhile).
 */
function runAgy(d, state, k, started) {
  const path = (ext) => join(state.worker, `agy-${k}.${ext}.txt`);
  const fds = [openSync(path('out'), 'w'), openSync(path('err'), 'w')];
  const args = agyArgs({ ...state, prompt: join(state.dir, 'PROMPT.md') });
  return new Promise((done) => {
    const child = spawn(d.agy[0], [...d.agy.slice(1), ...args], {
      cwd: state.dir,
      env: agyEnv(process.env),
      stdio: ['ignore', ...fds],
      windowsHide: true,
    });
    try {
      started(child);
    } catch {
      // Stopped meanwhile: `started` ended agy, whose end comes next.
    }
    let ended = false;
    // Never throws: a stream file it cannot read is an empty one (review #1651).
    const read = (ext) => {
      try {
        return readFileSync(path(ext), 'utf8');
      } catch {
        return '';
      }
    };
    const end = (code, error) => {
      if (ended) return;
      ended = true;
      for (const fd of fds) {
        try {
          closeSync(fd);
        } catch {
          // already closed
        }
      }
      done({
        code,
        stdout: read('out'),
        stderr: error ? `error: ${error.message}\n` : read('err'),
      });
    };
    child.on('error', (error) => end(-1, error));
    child.on('close', (code) => end(code));
  });
}

/**
 * The checks after agy ended well, then the comment (ADR-0001 M17; Issue #1648). `live()` throws
 * when the run was stopped meanwhile, so nothing is posted then.
 */
function afterRun(state, d, live) {
  const pr = JSON.parse(d.gh(['pr', 'view', String(state.pr), '--json', PR_FIELDS]));
  const issue = JSON.parse(d.gh(['issue', 'view', String(state.issue), '--json', ISSUE_FIELDS]));
  const { stale, items } = drift(state.baseline, pr, issue);
  if (stale) return { status: 'stale', reason: `head moved to ${short(stale)}` };
  const full = join(state.dir, 'out', 'report.md');
  // A report linked to a file outside would hand the worker, outside the sandbox, that file.
  const info = existsSync(full) ? lstatSync(full) : null;
  if (info && (info.isSymbolicLink() || info.nlink > 1)) {
    return { status: 'failed', reason: 'out\\report.md là một liên kết' };
  }
  const text = info ? readFileSync(full, 'utf8') : '';
  const summary = readReport(text, state.pr);
  const code = codeGit(state);
  const checks = [
    () => summary.error,
    () => code('status', '--porcelain') !== '' && 'code\\ có thay đổi',
    // --skip-worktree / --assume-unchanged hide a changed file from status (review #1651).
    () => /^[^H]/m.test(code('ls-files', '-v')) && 'code\\ có file giấu khỏi git status',
    () => code('rev-parse', 'HEAD') !== state.head && 'HEAD của code\\ không phải head của PR',
    () => code('remote') !== '' && 'code\\ có remote',
    () => items.length > 0 && `GitHub lệch: ${items.join('; ')}`,
  ];
  for (const check of checks) {
    const why = check();
    if (why) return { status: 'failed', reason: why };
  }
  // The report as posted, where the comment points for the whole of it: own\, which no later run
  // of Neon writes (review #1651).
  const kept = join(state.worker, 'report.md');
  writeFileSync(kept, text);
  const file = join(state.worker, 'comment.md');
  writeFileSync(
    file,
    commentBody({ pr: state.pr, head: state.head, dir: state.dir, full: kept, text, summary }),
  );
  if (state.dryRun) return { status: 'done', commentUrl: file };
  live();
  const url = d.gh(['pr', 'comment', String(state.pr), '--body-file', file]).trim();
  return { status: 'done', commentUrl: url };
}

/**
 * The background process of a run: claims it (only a run `start` has just registered), installs
 * the dependencies, runs agy until it ends well (the quota: sleep until it reopens, go on in the
 * same conversation, no limit), checks, posts. Writes its state every BEAT_MS.
 */
export async function runWorker(name, d) {
  const file = stateFile(d, name);
  let state = /^pr-\d+-[0-9a-f]{7}$/.test(name ?? '') ? readJson(file) : null;
  if (state?.status !== 'starting' || state.pid) return EXIT.look;
  // A stop written on disk ends the run here too: it is never written over (review #1651). So does
  // a state file with another pid: a start of the same head set this run aside and took its name
  // (once a stop could not tell this process, review #1651), so the file and folder are not ours.
  let stopped = false;
  let taken = false;
  // The agy this process runs, ended through its own child while that has not exited: no pid or
  // start time to check, which Get-Process may not give (review #1651).
  let agy = null;
  const save = (patch) => {
    const now = readJson(file);
    taken ||= Boolean(state.pid) && now !== null && now.pid !== state.pid;
    if (now?.status === 'stopped' || taken) {
      stopped = true;
      if (agy?.pid && agy.exitCode === null && agy.signalCode === null) d.kill(agy.pid);
      throw new Error('stopped');
    }
    state = { ...state, ...patch, beatAt: iso(d.now()) };
    writeJson(file, state);
  };
  save({ status: 'running', pid: process.pid, pidStartedAt: iso(d.now()) });
  const beat = setInterval(() => {
    try {
      save({});
    } catch {
      // The next beat writes again: a failed write must not end the process (review #1651).
    }
  }, BEAT_MS);
  try {
    await d.install(join(state.dir, 'code'));
    for (;;) {
      save({});
      // agy runs the hooks it loads outside its sandbox (G6 (k), runs Q5, Q7a): no turn runs after
      // one left them there, nor after another run did.
      const hooks = agyFolders(d, state.dir)
        .flatMap((w) => HOOK_FOLDERS.map((f) => join(w, f)))
        .filter(present);
      if (hooks.length) throw new Error(`có ${hooks.join(', ')} (hook của agy)`);
      const k = state.attempts + 1;
      const run = await runAgy(d, state, k, (child) => {
        agy = child;
        save({ attempts: k, agyPid: child.pid ?? null, agyStartedAt: iso(d.now()) });
      });
      // agy ended: its pid may soon be another process's.
      save({ agyPid: null });
      const outcome = agyOutcome({ ...run, at: d.now() });
      if (outcome.status === 'ok') {
        save({ conversationId: state.conversationId ?? outcome.conversationId });
        break;
      }
      if (outcome.status === 'failed') throw new Error(outcome.reason);
      // From own\, which Neon cannot write: the list is the machine's, whatever the folder (G6
      // (j), run Q1), and agy never reads a folder Neon wrote outside the sandbox.
      const list = () =>
        execAsync(d.agy[0], [...d.agy.slice(1), 'conversations', 'list', '--limit', '0'], {
          cwd: state.worker,
          env: agyEnv(process.env),
          timeoutMs: LIST_MS,
        });
      // No id: the quota ran out before agy made a conversation, so the prompt runs again after
      // the wait (Owner 03/12/2026, M17 "chờ không trần").
      const id =
        state.conversationId ??
        outcome.conversationId ??
        conversationFromList(await list(), state.tag);
      save({ status: 'quota', resetsAt: outcome.resetsAt, conversationId: id });
      await d.sleep(Date.parse(outcome.resetsAt) - d.now());
      save({ status: 'running', resetsAt: null });
    }
    save(afterRun(state, d, () => save({})));
  } catch (error) {
    try {
      if (!stopped) save({ status: 'failed', reason: error.message });
    } catch {
      // stopped meanwhile: the stop stays
    }
  } finally {
    clearInterval(beat);
    if (!taken) cleanUp(state);
  }
  return EXIT.done;
}

function realDeps() {
  const repo = fileURLToPath(new URL('..', import.meta.url));
  const win = process.platform === 'win32';
  return {
    root:
      process.env.NEON_REVIEW_ROOT ||
      (win ? 'C:\\workspace\\neon-review' : join(homedir(), 'neon-review')),
    repo,
    agy: ['agy'],
    // Where the file rules of G6 (f) point: the logins in the profile, the program of agy.
    home: homedir(),
    localAppData: process.env.LOCALAPPDATA ?? null,
    // The data of the Claude app and of gh (G6 (g)).
    appData: process.env.APPDATA ?? null,
    // From the repo: gh takes the repo from its folder, and the caller may be anywhere.
    gh: (args) => exec('gh', args, { cwd: repo, timeout: 60000 }),
    // The base and the PR's head as GitHub has them, open or merged: the head may be from the
    // other machine, and merge-base needs the base of today.
    fetch: (pr) =>
      git(['-C', repo, 'fetch', '-q', 'origin', pr.baseRefName, `pull/${pr.number}/head`]),
    // Copies, not hard links to the store: a file of node_modules Neon writes, even for a moment,
    // would be the store's, and every node_modules linked to it (review #1651). ~20 s, ~340 MB.
    install: (cwd) =>
      execAsync('pnpm install --frozen-lockfile --silent --config.package-import-method=copy', [], {
        cwd,
        shell: true,
        timeoutMs: INSTALL_MS,
      }),
    spawnWorker: (name) =>
      spawn(process.execPath, [fileURLToPath(import.meta.url), 'worker', name], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref(),
    // Alive and still that program (`node` for the worker, `agy`): Windows reuses pids.
    alive: (pid, image) => {
      if (!win) return pidAlive(pid);
      const rows = spawnSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        windowsHide: true,
      }).stdout;
      return (rows ?? '').toLowerCase().includes(`"${image}.exe","${pid}"`);
    },
    // When the process of that pid began (ms), or null.
    startedAt: (pid) => {
      const [cmd, args] = win
        ? [
            'powershell',
            [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              `[DateTimeOffset]::new((Get-Process -Id ${Number(pid)}).StartTime).ToUnixTimeMilliseconds()`,
            ],
          ]
        : ['ps', ['-o', 'lstart=', '-p', String(pid)]];
      const text = spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true }).stdout?.trim();
      const ms = win ? Number(text) : Date.parse(text);
      return text && Number.isFinite(ms) ? ms : null;
    },
    // The whole tree: agy's own children too.
    kill: killTree,
    now: Date.now,
    sleep: (ms) => sleepFor(ms),
    print: (text) => process.stdout.write(`${text}\n`),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const d = realDeps();
  const argv = process.argv.slice(2);
  const options = parseArgs(argv);
  if (argv[0] === 'worker') process.exitCode = await runWorker(argv[1], d);
  else if (options.error) {
    process.stderr.write(`${options.error}\n${USAGE}\n`);
    process.exitCode = EXIT.usage;
  } else {
    try {
      process.exitCode = { start, status, stop }[options.cmd](options, d);
    } catch (error) {
      d.print(line(options.pr, null, `error: ${error.message.replace(/\s+/g, ' ')}`));
      process.exitCode = EXIT.look;
    }
  }
}
