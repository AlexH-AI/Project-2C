/* global process, setInterval, clearInterval, setTimeout, URL */
// One Neon review of a PR head (T-550, ADR-0001 appendix M17), run by the orchestrating session of
// auto-issues (.claude/skills/auto-issues); machine setup and G6: docs/setup/neon-review.md.
//
//   node tools/neon-review.mjs start <N> [--dry-run]     build the run folder, start the review
//                                                        in a background process and exit: 0
//                                                        started, 3 a run still going on this
//                                                        machine (stop it first) or refused
//   node tools/neon-review.mjs status <N> [--sha <sha>]  one read for that head (default the PR's):
//                                                        0 done, 1 failed / stale / stopped, 2
//                                                        running or waiting for the quota, 4 none
//   node tools/neon-review.mjs stop <N>                  stop the run of that PR, agy too
//
// 3 also means a read failed, 64 usage. The last stdout line is "NEON #<N> @<sha7>: <state>". A
// run is <root>\pr-<N>-<sha7>\ (code\ at the head with no remote, inputs\, out\, PROMPT.md), its
// state file <root>\pr-<N>-<sha7>.json beside it, out of the folder Neon can write to. Root:
// C:\workspace\neon-review, or NEON_REVIEW_ROOT. With --dry-run the comment goes to out\comment.md
// and a merged PR is taken too. Pure part: neon-review-core.mjs.

import { spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitEnv } from './git-files.mjs';
import {
  EXIT,
  USAGE,
  agyArgs,
  agyOutcome,
  baseline,
  commentBody,
  conversationFromList,
  drift,
  fillTemplate,
  inputFiles,
  neonComment,
  parseArgs,
  readReport,
  runName,
  runTag,
  statusOf,
} from './neon-review-core.mjs';

const PR_FIELDS =
  'number,state,title,body,labels,headRefOid,baseRefName,mergeCommit,closingIssuesReferences,comments,reviews';
const ISSUE_FIELDS = 'number,title,body,labels,comments';
const TEMPLATE = new URL('./neon-review-prompt.txt', import.meta.url);
// How often the background process writes its state: statusOf calls it gone after 10 min silent.
const BEAT_MS = 30000;

const iso = (ms) => new Date(ms).toISOString();
const short = (sha) => sha.slice(0, 7);
const line = (n, sha, text) => `NEON #${n}${sha ? ` @${short(sha)}` : ''}: ${text}`;
const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
};
const writeJson = (path, value) => {
  writeFileSync(`${path}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
};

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

/** True while a process has that pid (a pid alone may be in use again: statusOf also asks a beat). */
export function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

const stateFile = (d, name) => join(d.root, `${name}.json`);
const statusFor = (d, state) =>
  statusOf(state, { now: d.now(), alive: Boolean(state?.pid) && d.alive(state.pid) });
/** The runs still going on this machine: one at a time, for the quota (M17). */
function going(d) {
  if (!existsSync(d.root)) return [];
  return readdirSync(d.root)
    .filter((file) => /^pr-\d+-[0-9a-f]{7}\.json$/.test(file))
    .map((file) => readJson(join(d.root, file)))
    .filter((state) => state && statusFor(d, state).code === EXIT.running);
}

/** A path as the disk names it (long names, not 8.3), from its nearest folder that exists. */
function real(path) {
  const rest = [];
  let at = resolve(path);
  while (!existsSync(at)) {
    rest.unshift(basename(at));
    at = dirname(at);
  }
  return join(realpathSync.native(at), ...rest);
}

/** Keeps an earlier run of the same head (failed, stopped, a dry run) as `<name>-<k>`. */
function setAside(root, name) {
  const taken = (n) => existsSync(join(root, n)) || existsSync(join(root, `${n}.json`));
  if (!taken(name)) return;
  let k = 1;
  while (taken(`${name}-${k}`)) k++;
  for (const ext of ['', '.json']) {
    if (existsSync(join(root, name + ext)))
      renameSync(join(root, name + ext), join(root, `${name}-${k}${ext}`));
  }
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
  const dir = resolve(d.root, name);
  const worktrees = git(['-C', d.repo, 'worktree', 'list', '--porcelain']).match(/^worktree .+$/gm);
  const inside = worktrees.map((w) => relative(real(w.slice(9)), real(dir)));
  if (inside.some((rel) => rel === '' || !(rel.startsWith('..') || isAbsolute(rel)))) {
    return refuse(`${dir} is inside the worktree of the repo`);
  }
  const issue = JSON.parse(
    d.gh(['issue', 'view', String(closes[0].number), '--json', ISSUE_FIELDS]),
  );
  setAside(d.root, name);
  for (const sub of ['code', 'inputs', 'out']) mkdirSync(join(dir, sub), { recursive: true });
  d.fetch(pr);
  // A merged PR is diffed from where it left its base: the first parent of its merge commit.
  const onto = pr.state === 'MERGED' ? `${pr.mergeCommit.oid}^1` : `origin/${pr.baseRefName}`;
  const base = git(['-C', d.repo, 'merge-base', H, onto]).trim();
  const code = join(dir, 'code');
  git(['init', '--quiet', code]);
  git(['-C', code, 'fetch', '--quiet', '--no-tags', pathToFileURL(d.repo).href, H]);
  git(['-C', code, 'checkout', '--quiet', '--detach', 'FETCH_HEAD']);
  const files = {
    ...inputFiles({ pr, issue, base }),
    'diff.patch': git(['-C', d.repo, 'diff', `${base}...${H}`]),
    'diff-stat.txt': git(['-C', d.repo, 'diff', '--stat', `${base}...${H}`]),
  };
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, 'inputs', file), text);
  const values = { PR: n, ISSUE: issue.number, HEAD: H, RUN_DIR: dir, ROOT: resolve(d.root) };
  writeFileSync(join(dir, 'PROMPT.md'), fillTemplate(readFileSync(TEMPLATE, 'utf8'), values));
  // Everything the run is judged by stays here, out of the folder Neon can write to.
  writeJson(stateFile(d, name), {
    ...{ pr: n, issue: issue.number, head: H, base, dryRun, dir, tag: runTag(name, d.now()) },
    ...{ status: 'starting', startedAt: iso(d.now()), beatAt: null, pid: null, agyPid: null },
    ...{ attempts: 0, conversationId: null, resetsAt: null, reason: null, commentUrl: null },
    baseline: baseline(pr, issue),
  });
  d.spawnWorker(name);
  d.print(line(n, H, 'started'));
  return EXIT.done;
}

export function status({ pr: n, sha }, d) {
  const pr = JSON.parse(d.gh(['pr', 'view', String(n), '--json', 'headRefOid,comments']));
  const target = sha ?? pr.headRefOid;
  const posted = neonComment(pr.comments, target);
  if (posted) {
    d.print(line(n, target, `done ${posted.verdict} ${posted.url}`));
    return EXIT.done;
  }
  const { code, text } = statusFor(d, readJson(stateFile(d, runName(n, target))));
  d.print(line(n, target, text));
  return code;
}

export function stop({ pr: n }, d) {
  const runs = going(d).filter((s) => s.pr === n);
  if (!runs.length) d.print(line(n, null, 'no run to stop'));
  for (const s of runs) {
    // agy first: the probes it started (vitest, Edge, a server) are its children.
    for (const pid of [s.agyPid, s.pid]) if (pid) d.kill(pid);
    const file = stateFile(d, runName(n, s.head));
    writeJson(file, { ...readJson(file), status: 'stopped', reason: null });
    d.print(line(n, s.head, 'stopped'));
  }
  return EXIT.done;
}

/** One agy run, its streams in out\agy-<k>.out.txt / .err.txt; `started` gets its pid. */
function runAgy(d, state, k, started) {
  const path = (ext) => join(state.dir, 'out', `agy-${k}.${ext}.txt`);
  const fds = [openSync(path('out'), 'w'), openSync(path('err'), 'w')];
  const args = agyArgs({ ...state, prompt: join(state.dir, 'PROMPT.md') });
  return new Promise((done) => {
    const child = spawn(d.agy[0], [...d.agy.slice(1), ...args], {
      cwd: state.dir,
      stdio: ['ignore', ...fds],
      windowsHide: true,
    });
    started(child.pid ?? null);
    let ended = false;
    const end = (code, error) => {
      if (ended) return;
      ended = true;
      fds.forEach(closeSync);
      const err = error ? `error: ${error.message}\n` : readFileSync(path('err'), 'utf8');
      done({ code, stdout: readFileSync(path('out'), 'utf8'), stderr: err });
    };
    child.on('error', (error) => end(-1, error));
    child.on('close', (code) => end(code));
  });
}

/** The checks after agy ended well, then the comment (ADR-0001 M17; Issue #1648). */
function afterRun(state, d) {
  const pr = JSON.parse(d.gh(['pr', 'view', String(state.pr), '--json', PR_FIELDS]));
  const issue = JSON.parse(d.gh(['issue', 'view', String(state.issue), '--json', ISSUE_FIELDS]));
  const { stale, items } = drift(state.baseline, pr, issue);
  if (stale) return { status: 'stale', reason: `head moved to ${short(stale)}` };
  const full = join(state.dir, 'out', 'report.md');
  const text = existsSync(full) ? readFileSync(full, 'utf8') : '';
  const summary = readReport(text);
  const code = (...args) => git(['-C', join(state.dir, 'code'), ...args]).trim();
  const checks = [
    () => summary.error,
    () => code('status', '--porcelain') !== '' && 'code\\ có thay đổi',
    () => code('rev-parse', 'HEAD') !== state.head && 'HEAD của code\\ không phải head của PR',
    () => code('remote') !== '' && 'code\\ có remote',
    () => items.length > 0 && `GitHub lệch: ${items.join('; ')}`,
  ];
  for (const check of checks) {
    const why = check();
    if (why) return { status: 'failed', reason: why };
  }
  const file = join(state.dir, 'out', 'comment.md');
  writeFileSync(
    file,
    commentBody({ pr: state.pr, head: state.head, dir: state.dir, full, text, summary }),
  );
  if (state.dryRun) return { status: 'done', commentUrl: file };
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
  const save = (patch) => {
    state = { ...state, ...patch, beatAt: iso(d.now()) };
    writeJson(file, state);
  };
  save({ status: 'running', pid: process.pid });
  const beat = setInterval(() => save({}), BEAT_MS);
  try {
    d.install(join(state.dir, 'code'));
    for (;;) {
      const k = state.attempts + 1;
      const run = await runAgy(d, state, k, (pid) => save({ attempts: k, agyPid: pid }));
      const outcome = agyOutcome({ ...run, at: d.now() });
      if (outcome.status === 'ok') {
        save({ conversationId: state.conversationId ?? outcome.conversationId });
        break;
      }
      if (outcome.status === 'failed') throw new Error(outcome.reason);
      const list = () =>
        exec(d.agy[0], [...d.agy.slice(1), 'conversations', 'list', '--limit', '0'], {
          cwd: state.dir,
        });
      const id =
        state.conversationId ?? outcome.conversationId ?? conversationFromList(list(), state.tag);
      if (!id) throw new Error('không lấy được id cuộc chat để tiếp tục');
      save({ status: 'quota', resetsAt: outcome.resetsAt, conversationId: id, agyPid: null });
      await d.sleep(Date.parse(outcome.resetsAt) - d.now());
      save({ status: 'running', resetsAt: null });
    }
    save({ agyPid: null, ...afterRun(state, d) });
  } catch (error) {
    save({ status: 'failed', reason: error.message, agyPid: null });
  } finally {
    clearInterval(beat);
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
    // From the repo: gh takes the repo from its folder, and the caller may be anywhere.
    gh: (args) => exec('gh', args, { cwd: repo, timeout: 60000 }),
    // The base and the PR's head as GitHub has them, open or merged: the head may be from the
    // other machine, and merge-base needs the base of today.
    fetch: (pr) =>
      git(['-C', repo, 'fetch', '-q', 'origin', pr.baseRefName, `pull/${pr.number}/head`]),
    install: (cwd) => exec('pnpm install --frozen-lockfile --silent', [], { cwd, shell: true }),
    spawnWorker: (name) =>
      spawn(process.execPath, [fileURLToPath(import.meta.url), 'worker', name], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref(),
    alive: pidAlive,
    // The whole tree: agy's own children too. Elsewhere the worker leads its process group.
    kill: (pid) =>
      win
        ? spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true })
        : pidAlive(-pid) && process.kill(-pid, 'SIGKILL'),
    now: Date.now,
    sleep: (ms) => new Promise((done) => setTimeout(done, Math.max(0, ms))),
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
