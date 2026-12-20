/* global process, setInterval, clearInterval, setTimeout, clearTimeout, URL, Buffer */
// One review of a PR head by the second reviewer, Neon (T-550, ADR-0001 appendix M17) or GPT
// through codex (T-578, M20), run by the orchestrating session of auto-issues
// (.claude/skills/auto-issues); machine setup and G6: docs/setup/neon-review.md, gpt-review.md.
//
//   node tools/neon-review.mjs start <N> [--reviewer neon|gpt] [--dry-run]
//                                     build the run folder, start the review in a background
//                                     process and exit: 0 started, 3 a run of either reviewer
//                                     still going on this machine (stop it first) or refused
//   node tools/neon-review.mjs status <N> [--sha <sha>]
//                                     one read for that head (default the PR's), its run started
//                                     last in either root deciding: 0 done, 1 failed / stale /
//                                     stopped, 2 running or waiting for the quota, 4 no run on
//                                     this machine (a report on the PR or not)
//   node tools/neon-review.mjs stop <N>
//                                     stop the run of that PR, in either root, its agent too
//
// 3 also means a read failed, 64 usage. The last stdout line is "NEON #<N> @<sha7>: <state>", or
// "GPT #…" for a run of GPT. A run is <root>\pr-<N>-<sha7>\ (code\ at the head with no remote,
// inputs\, out\, PROMPT.md), where the reviewer works; its state file, the git folder of code\ and
// the files of the background process sit in <root>\own\, which agy is denied writing (G6 (f)) and
// the sandbox of codex does not let it write (M20 G6 (d)). Roots: C:\workspace\neon-review (or
// NEON_REVIEW_ROOT) for Neon, C:\workspace\gpt-review (or GPT_REVIEW_ROOT) for GPT. With --dry-run
// the comment goes to own\pr-<N>-<sha7>.worker\comment.md and a merged PR is taken too. Pure part:
// neon-review-core.mjs, neon-review-gpt.mjs.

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
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitEnv } from './git-files.mjs';
import {
  EXIT,
  HOOK_FOLDERS,
  MINUTE,
  RESUME,
  SECOND_REVIEWER,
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
  firstPrompt,
  inputFiles,
  newestRun,
  parseArgs,
  promptValues,
  readReport,
  runName,
  runRoots,
  runStatus,
  runTag,
  secondComment,
  short,
  statusOf,
} from './neon-review-core.mjs';
import {
  GPT_ALLOWED,
  codexArgs,
  codexEnv,
  codexModel,
  codexOutcome,
  codexVersionOk,
  hooksFound,
  isRollout,
  logScan,
  secretScan,
  sessionInfo,
  threadOf,
} from './neon-review-gpt.mjs';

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

// The longest a turn of codex may take, pinned as agy's --print-timeout is (T-578): past it, codex
// and what it runs are ended and the run fails.
const TURN_MS = 120 * MINUTE;

const iso = (ms) => new Date(ms).toISOString();
/** A line of output, opening with the name of the reviewer of the run (`NEON`, `GPT`). */
const line = (n, sha, text, reviewer = 'neon') =>
  `${SECOND_REVIEWER[reviewer].name.toUpperCase()} #${n}${sha ? ` @${short(sha)}` : ''}: ${text}`;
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

// The second reviewers, each with its own root (M20 G6 (d)): Neon's `d.root`, GPT's `d.gptRoot`, as
// their profile (RUNNER) names it.
const REVIEWER_KEYS = Object.keys(SECOND_REVIEWER);
const rootOf = (d, reviewer) => d[RUNNER[reviewer].root];
/** `d` as `reviewer` sees it: the paths of its runs under its root. */
const atRoot = (d, reviewer) => ({ ...d, root: rootOf(d, reviewer) });
/** The roots of the other reviewers' runs that `d` names. */
const otherRoots = (d, reviewer) =>
  REVIEWER_KEYS.filter((key) => key !== reviewer)
    .map((key) => rootOf(d, key))
    .filter(Boolean);
/** Who reviews in a run: Neon's state files have no such field, as before M20. */
const reviewerOf = (state) => state.reviewer ?? 'neon';
/** What codex may load from where it starts, in the root and in the run folder (G6 (e)). */
const codexHooks = (root, dir) =>
  [root, dir]
    .filter((folder) => existsSync(folder))
    .flatMap((folder) => hooksFound(readdirSync(folder)).map((n) => join(folder, n)));

const ownRoot = (d) => join(d.root, 'own');
/**
 * Where the run named `name` lives (T-556: one place for them): `dir`, its folder under the root,
 * where its reviewer works; in <root>\own\, out of the run folder and of what the reviewer may
 * write (agy's file rules, G6 (f); codex's sandbox, M20 G6 (d)), `file` its state, `git` the git
 * folder of code\, `worker` the files of its background process.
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
 * holds: the reviewer can write code\ but not own\. No fsmonitor command, no hook, and no config
 * but the repo's: agy's file tools can write the user's (probe I), and a git command of the checks
 * runs outside the sandbox, with the session's environment (review #1651). `no-config` and
 * `no-hooks` never exist.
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
/** The agent of a run not ended yet, agy or codex, still alive. */
const agentAlive = (d, state) =>
  runStatus(state.status).unfinished &&
  sameProcess(d, state.agyPid, state.agyStartedAt, RUNNER[reviewerOf(state)].image);
/** The state of every run on this machine, in the roots of both reviewers, each with its reviewer. */
function runs(d) {
  return REVIEWER_KEYS.flatMap((reviewer) => {
    const own = rootOf(d, reviewer) && ownRoot(atRoot(d, reviewer));
    if (!own || !existsSync(own)) return [];
    return readdirSync(own)
      .filter((file) => /^pr-\d+-[0-9a-f]{7}\.json$/.test(file))
      .map((file) => readJson(join(own, file)))
      .filter(Boolean)
      .map((state) => ({ ...state, reviewer }));
  });
}
/**
 * The runs still going on this machine, of either reviewer, one at a time for the quota (M17, M20):
 * its background process alive, or its agent alive after that process died (review #1651).
 */
const going = (d) =>
  runs(d).filter((s) => statusFor(d, s).code === EXIT.running || agentAlive(d, s));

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
const agyFolders = (root, dir) => [real(root), real(dir)];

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
  // code\.git made anew, never written in place: the reviewer could have made it a link to a file
  // outside or a folder (T-556). Removed first: Windows refuses to create a hidden file anew, and
  // git hides it. Only in a code\ that is a folder, not a link to one.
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

/**
 * The checks of a GPT run before anything is built (M20 G6 (a), (b), (e); T-578): codex there and
 * recent enough, the model and effort of the Owner's config readable, nothing codex loads in the
 * root or the run folder of that head. The model and effort, or `{ refused }`.
 */
function gptReady(d, root, dir) {
  const version = d.codex ? d.codexVersion() : null;
  if (!version) return { refused: 'không thấy codex' };
  if (!codexVersionOk(version)) return { refused: `bản codex cũ hơn 0.175.0: ${version}` };
  let model;
  try {
    model = codexModel(d.codexConfig());
  } catch (error) {
    return { refused: error.message };
  }
  const hooks = codexHooks(root, dir);
  if (hooks.length) return { refused: `có ${hooks.join(', ')} (codex có thể nạp)` };
  return model;
}

export function start({ pr: n, dryRun, reviewer = 'neon' }, d) {
  const busy = going(d);
  if (busy.length) {
    const named = (s) => `${RUNNER[reviewerOf(s)].busy}#${s.pr} @${short(s.head)}`;
    d.print(line(n, null, `busy: ${busy.map(named).join(', ')} still running`, reviewer));
    return EXIT.look;
  }
  const profile = RUNNER[reviewer];
  const at = atRoot(d, reviewer);
  const pr = JSON.parse(d.gh(['pr', 'view', String(n), '--json', PR_FIELDS]));
  const H = pr.headRefOid;
  const refuse = (why) => {
    d.print(line(n, H, why, reviewer));
    return EXIT.look;
  };
  if (pr.state !== 'OPEN' && !(dryRun && pr.state === 'MERGED')) return refuse(`PR is ${pr.state}`);
  const closes = pr.closingIssuesReferences ?? [];
  if (closes.length !== 1) return refuse(`PR closes ${closes.length} Issues, not one`);
  const name = runName(n, H);
  const { file, ...paths } = runPaths(at, name);
  const { dir } = paths;
  const worktrees = git(['-C', d.repo, 'worktree', 'list', '--porcelain'])
    .match(/^worktree .+$/gm)
    .map((w) => real(w.slice(9)));
  // Out of `folder` only by its parent: a folder named `..neon` in it is inside (review #1989).
  const within = (folder) => {
    const rel = relative(folder, real(dir));
    return !(rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel));
  };
  if (worktrees.some(within)) return refuse(`${dir} is inside the worktree of the repo`);
  // agy is denied writing the profile (G6 (g)): there Neon could not write its report. GPT's root
  // is out of it too (M20 G6 (d)).
  if (within(real(d.home))) return refuse(`${dir} is inside the home folder`);
  // Nor inside the root of another reviewer's runs (J5, T-627): Neon's rules deny writing those
  // roots (rule (l), T-597), and GPT's prompt names them among what it may not read.
  const other = REVIEWER_KEYS.find(
    (key) => key !== reviewer && rootOf(d, key) && within(real(rootOf(d, key))),
  );
  if (other) return refuse(`${dir} is inside the root of ${SECOND_REVIEWER[other].name}'s runs`);
  const ready = profile.ready(d, at.root, dir);
  if (ready.refused) return refuse(ready.refused);
  const issue = JSON.parse(
    d.gh(['issue', 'view', String(closes[0].number), '--json', ISSUE_FIELDS]),
  );
  setAside(at, name);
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
    root: resolve(at.root),
    reviewer: SECOND_REVIEWER[reviewer],
    forbidden: profile.forbidden(d),
  });
  writeFileSync(join(dir, 'PROMPT.md'), fillTemplate(readFileSync(TEMPLATE, 'utf8'), values));
  const rules = profile.files(d, dir, worktrees);
  // Everything the run is judged by stays in own\, denied to agy's file tools.
  writeJson(file, {
    ...{ pr: n, issue: issue.number, head: H, base, dryRun, ...paths, files: rules },
    ...ready,
    tag: runTag(name, d.now(), profile.tool),
    ...{ status: 'starting', startedAt: iso(d.now()), beatAt: null, pid: null, agyPid: null },
    ...{ attempts: 0, conversationId: null, resetsAt: null, reason: null, commentUrl: null },
    baseline: baseline(pr, issue),
  });
  d.spawnWorker(name, reviewer);
  d.print(line(n, H, 'started', reviewer));
  return EXIT.done;
}

/**
 * The state file of the head decides (review #1651): done only with the very comment the run
 * posted, so a REVIEW-NEON or REVIEW-GPT written by anything else never reads as done, nor when
 * this machine has no run of that head: that is none, and the pipeline starts one (T-556).
 */
export function status({ pr: n, sha }, d) {
  const pr = JSON.parse(d.gh(['pr', 'view', String(n), '--json', 'headRefOid,comments']));
  const target = sha ?? pr.headRefOid;
  // The run of the head in either root started last decides (M20 "Báo cáo", T-578): a Neon run
  // stopped for the quota, then a GPT run of the same head, reads as the GPT run.
  const state = newestRun(
    REVIEWER_KEYS.map((reviewer) => {
      const s = rootOf(d, reviewer) && readJson(stateFile(atRoot(d, reviewer), runName(n, target)));
      return s && { ...s, reviewer };
    }),
  );
  const reviewer = state?.reviewer ?? 'neon';
  // The id of a comment, as `gh pr comment` prints its link and `gh pr view` lists it.
  const idOf = (url) => /#issuecomment-(\d+)$/.exec(url ?? '')?.[1];
  const ours = (c) => idOf(c.url) !== undefined && idOf(c.url) === idOf(state.commentUrl);
  const posted =
    state?.status === 'done' &&
    secondComment(pr.comments.filter(ours), target, SECOND_REVIEWER[reviewer]);
  if (posted) {
    d.print(line(n, target, `done ${posted.verdict} ${posted.url}`, reviewer));
    return EXIT.done;
  }
  const { code, text } = statusFor(d, state);
  d.print(line(n, target, text, reviewer));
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

/**
 * Stops the runs of the PR not ended yet, in either root: their agent (agy, or codex and what it
 * runs in its sandbox, T-578) and its children, then the worker.
 */
export function stop({ pr: n }, d) {
  const mine = runs(d).filter((s) => s.pr === n && runStatus(s.status).unfinished);
  if (!mine.length) d.print(line(n, null, 'no run to stop'));
  for (const s of mine) {
    // The agent while its program holds its pid, the worker only while it beats and began when it
    // claimed the run: the pid of a worker that died may belong to another node by now (review
    // #1651).
    if (agentAlive(d, s)) d.kill(s.agyPid);
    const beats = statusFor(d, s).code === EXIT.running;
    if (beats && sameProcess(d, s.pid, s.pidStartedAt, 'node')) d.kill(s.pid);
    const file = stateFile(atRoot(d, s.reviewer), runName(n, s.head));
    writeJson(file, { ...readJson(file), status: 'stopped', reason: null });
    // A worker killed runs no cleanup of its own; one left alive cleans up too (review #1651).
    cleanUp({ ...s, status: 'stopped' });
    d.print(line(n, s.head, 'stopped', s.reviewer));
  }
  return EXIT.done;
}

/** One turn of agy: its command, environment, and the names of its stream files. */
const agyTurn = (d, state, k) => ({
  argv: [...d.agy, ...agyArgs({ ...state, prompt: join(state.dir, 'PROMPT.md') })],
  env: agyEnv(process.env),
  files: [`agy-${k}.out.txt`, `agy-${k}.err.txt`],
});

/**
 * One turn of codex (M20, T-578): the pinned command (codexArgs; on a thread, `exec resume`), the
 * environment of codexEnv, the prompt on stdin, its `--json` log and stderr, and a time limit.
 */
const codexTurn = (d, state, k) => ({
  argv: [
    ...d.codex,
    ...codexArgs({
      model: state.model,
      effort: state.effort,
      own: dirname(state.worker),
      runDir: state.dir,
      resume: state.conversationId,
    }),
  ],
  env: codexEnv(process.env),
  input: state.conversationId ? RESUME : firstPrompt(state.tag, join(state.dir, 'PROMPT.md')),
  files: [`codex-${k}.out.jsonl`, `codex-${k}.err.txt`],
  timeoutMs: d.turnMs ?? TURN_MS,
});

/**
 * One turn of the agent (`turn`: agyTurn, codexTurn) in the run folder, its streams in the worker's
 * folder; `started` gets its child process (and may end it: a run stopped meanwhile). Past
 * `turn.timeoutMs` the agent and its children are ended: `timedOut`.
 */
function runTurn(d, state, turn, started) {
  const paths = turn.files.map((file) => join(state.worker, file));
  const fds = paths.map((path) => openSync(path, 'w'));
  return new Promise((done) => {
    const child = spawn(turn.argv[0], turn.argv.slice(1), {
      cwd: state.dir,
      env: turn.env,
      stdio: [turn.input === undefined ? 'ignore' : 'pipe', ...fds],
      windowsHide: true,
    });
    if (turn.input !== undefined) {
      child.stdin.on('error', () => {});
      child.stdin.end(turn.input);
    }
    try {
      started(child);
    } catch {
      // Stopped meanwhile: `started` ended the agent, whose end comes next.
    }
    let ended = false;
    let timedOut = false;
    const timer =
      turn.timeoutMs &&
      setTimeout(() => {
        timedOut = true;
        if (child.pid) d.kill(child.pid);
      }, turn.timeoutMs);
    // Never throws: a stream file it cannot read is an empty one (review #1651).
    const read = (path) => {
      try {
        return readFileSync(path, 'utf8');
      } catch {
        return '';
      }
    };
    const end = (code, error) => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      for (const fd of fds) {
        try {
          closeSync(fd);
        } catch {
          // already closed
        }
      }
      done({
        code,
        timedOut,
        stdout: read(paths[0]),
        stderr: error ? `error: ${error.message}\n` : read(paths[1]),
      });
    };
    child.on('error', (error) => end(-1, error));
    child.on('close', (code) => end(code));
  });
}

/** The rollout log of the chat `thread` under `~\.codex\sessions` (sessionInfo reads it), or null. */
function rolloutOf(d, thread) {
  if (!thread || !d.codexSessions || !existsSync(d.codexSessions)) return null;
  const file = readdirSync(d.codexSessions, { recursive: true }).find((f) =>
    isRollout(basename(String(f)), thread),
  );
  try {
    return file ? readFileSync(join(d.codexSessions, String(file)), 'utf8') : null;
  } catch {
    return null;
  }
}

/** How a turn of codex ended (codexOutcome), the quota read in its chat's rollout log. */
function gptOutcome(d, state, run) {
  if (run.timedOut) {
    return { status: 'failed', reason: `codex quá ${(d.turnMs ?? TURN_MS) / MINUTE} phút` };
  }
  const log = rolloutOf(d, threadOf(run.stdout) ?? state.conversationId);
  return codexOutcome({ ...run, at: d.now(), rateLimits: log && sessionInfo(log).rateLimits });
}

/**
 * The two checks GPT's run adds (M20 G6 (f), T-578): what its commands and file writes reached in
 * the `--json` log of every turn (logScan), and the shapes of a secret in its report (secretScan;
 * the reason names the kinds only, never the text).
 */
function gptChecks(state, text) {
  const log = readdirSync(state.worker)
    .filter((f) => /^codex-\d+\.out\.jsonl$/.test(f))
    .map((f) => readFileSync(join(state.worker, f), 'utf8'))
    .join('\n');
  const root = dirname(state.dir);
  const siblings = readdirSync(root).filter((f) => f !== basename(state.dir));
  return [
    () => {
      const found = logScan(log, { runDir: state.dir, siblings, allowed: GPT_ALLOWED });
      return found.length > 0 && `soát log: ${found.join('; ')}`;
    },
    () => {
      const kinds = secretScan(text);
      return kinds.length > 0 && `báo cáo có chuỗi giống bí mật: ${kinds.join(', ')}`;
    },
  ];
}

/**
 * The checks after the agent ended well, then the comment (ADR-0001 M17; Issue #1648; for GPT,
 * gptChecks too, M20). `live()` throws when the run was stopped meanwhile, so nothing is posted
 * then.
 */
function afterRun(state, d, live) {
  const reviewer = SECOND_REVIEWER[reviewerOf(state)];
  const profile = RUNNER[reviewerOf(state)];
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
  const summary = readReport(text, state.pr, reviewer);
  const code = codeGit(state);
  const checks = [
    () => summary.error,
    () => code('status', '--porcelain') !== '' && 'code\\ có thay đổi',
    // --skip-worktree / --assume-unchanged hide a changed file from status (review #1651).
    () => /^[^H]/m.test(code('ls-files', '-v')) && 'code\\ có file giấu khỏi git status',
    () => code('rev-parse', 'HEAD') !== state.head && 'HEAD của code\\ không phải head của PR',
    () => code('remote') !== '' && 'code\\ có remote',
    () => items.length > 0 && `GitHub lệch: ${items.join('; ')}`,
    ...profile.checks(state, text),
  ];
  for (const check of checks) {
    const why = check();
    if (why) return { status: 'failed', reason: why };
  }
  // The report as posted, where the comment points for the whole of it: own\, which no later run
  // of either reviewer writes (review #1651).
  const kept = join(state.worker, 'report.md');
  writeFileSync(kept, text);
  const file = join(state.worker, 'comment.md');
  const body = { pr: state.pr, head: state.head, dir: state.dir, full: kept, text, summary };
  writeFileSync(file, commentBody({ ...body, reviewer, ...profile.comment(d, state) }));
  if (state.dryRun) return { status: 'done', commentUrl: file };
  live();
  const url = d.gh(['pr', 'comment', String(state.pr), '--body-file', file]).trim();
  return { status: 'done', commentUrl: url };
}

/**
 * What comes of a turn of GPT (M20, T-578), `run` as runTurn gave it: `ok` with the thread,
 * `failed`, or `quota` with when it reopens and the thread to go on with (none when the quota ran
 * out before codex began one: the next turn is a new exec). Its outcome first, then the thread:
 * done with no thread of this turn or before is a failure.
 */
function gptTurnOutcome(d, state, run) {
  const outcome = gptOutcome(d, state, run);
  const conversationId = state.conversationId ?? outcome.threadId ?? null;
  if (outcome.status === 'done') {
    return conversationId
      ? { status: 'ok', conversationId }
      : { status: 'failed', reason: 'codex xong mà không có thread_id' };
  }
  return { ...outcome, conversationId };
}

/**
 * What comes of a turn of Neon, `run` as runTurn gave it: on the quota, the conversation to go on
 * with, from its JSON or from `agy conversations list` (none: the prompt runs again, Owner
 * 03/12/2026).
 */
async function agyTurnOutcome(d, state, run) {
  const outcome = agyOutcome({ ...run, at: d.now() });
  if (outcome.status !== 'quota') return outcome;
  // From own\, which Neon cannot write: the list is the machine's, whatever the folder (G6 (j), run
  // Q1), and agy never reads a folder Neon wrote outside the sandbox.
  const list = () =>
    execAsync(d.agy[0], [...d.agy.slice(1), 'conversations', 'list', '--limit', '0'], {
      cwd: state.worker,
      env: agyEnv(process.env),
      timeoutMs: LIST_MS,
    });
  const id =
    state.conversationId ?? outcome.conversationId ?? conversationFromList(await list(), state.tag);
  return { ...outcome, conversationId: id };
}

/**
 * What the runner does its own way for each second reviewer, by SECOND_REVIEWER's key (review
 * #1788). Not one `d` for all its parts (T-627): `ready`, `forbidden` and `files` are called
 * by `start` with the deps as given, both roots in them; `turn`, `outcome` and `comment` get the
 * `d` of the background process (runWorker, afterRun), `atRoot(d0, reviewer)`, whose `root` is
 * the reviewer's own: for GPT, `otherRoots(d, 'gpt')` on it gives GPT's root back. `hooks` gets
 * the root and run folder themselves.
 * - `root`: the key of the root of its runs in the deps (M20 G6 (d));
 * - `image`: the program its agent runs as, agy or the node of codex.js, whose child is codex.exe
 *   (T-578); its pid is `agyPid` of the state file, the name it had before M20;
 * - `busy`: what opens the name of its run in the busy line of `start` (Neon's as before M20);
 * - `tool`: the command's name in the tag of its first prompt (runTag);
 * - `ready(d, root, dir)`: its checks before anything is built, `{ refused }` or what its state file
 *   adds (GPT: the reviewer, the model and effort; Neon's state is written as before M20);
 * - `forbidden(d)`: more folders its prompt names among those it may not read;
 * - `files(d, dir, worktrees)`: the file rules of its run, the paths as the disk names them, with
 *   the drive letter (G6 (f)); codex has its sandbox, with no file rule (M20 G6 (d));
 * - `hooks(root, dir)`: what its agent would load as it starts, found before each turn, and
 *   `loads`, what the reason says of them;
 * - `turn(d, state, k)`, `outcome(d, state, run)`: one turn of its agent and what comes of it;
 * - `checks(state, text)`: the checks it adds after the run (M20 G6 (f));
 * - `comment(d, state)`: what its comment adds (GPT: the model and effort of its session log, not
 *   of its report, M20).
 */
const RUNNER = {
  neon: {
    root: 'root',
    image: 'agy',
    busy: '',
    tool: 'neon-review',
    ready: () => ({}),
    forbidden: () => [],
    // The roots of the other reviewers too (Owner 12/12/2026, T-597): a run of Neon could leave
    // GPT's a false state.
    files: (d, dir, worktrees) =>
      fileRules({
        own: real(ownRoot(d)),
        otherRoots: otherRoots(d, 'neon').map((root) => real(root)),
        worktrees,
        home: real(d.home),
        localAppData: d.localAppData && real(d.localAppData),
        appData: d.appData && real(d.appData),
        workspaces: agyFolders(d.root, dir),
      }),
    hooks: (root, dir) =>
      agyFolders(root, dir)
        .flatMap((w) => HOOK_FOLDERS.map((f) => join(w, f)))
        .filter(present),
    loads: 'hook của agy',
    turn: agyTurn,
    outcome: agyTurnOutcome,
    checks: () => [],
    comment: () => ({}),
  },
  gpt: {
    root: 'gptRoot',
    image: 'node',
    busy: 'GPT ',
    tool: 'gpt-review',
    ready: (d, root, dir) => {
      const model = gptReady(d, root, dir);
      return model.refused ? model : { reviewer: 'gpt', ...model };
    },
    // GPT reads the whole machine (M20): its prompt names the roots of the other runs too.
    forbidden: (d) =>
      [...otherRoots(d, 'gpt').map((root) => resolve(root)), d.agyIssuesRoot].filter(Boolean),
    files: () => [],
    hooks: codexHooks,
    loads: 'codex có thể nạp',
    turn: codexTurn,
    outcome: gptTurnOutcome,
    checks: gptChecks,
    comment: (d, state) => {
      const log = sessionInfo(rolloutOf(d, state.conversationId) ?? '');
      return { model: log.model, effort: log.effort };
    },
  },
};

/**
 * The background process of a run: claims it (only a run `start` has just registered), installs
 * the dependencies, runs the agent of `reviewer` (agy for Neon, codex for GPT) until it ends well
 * (the quota: sleep until it reopens, go on in the same conversation, no limit), checks, posts.
 * Writes its state every BEAT_MS.
 */
export async function runWorker(name, d0, reviewer = 'neon') {
  if (!Object.hasOwn(RUNNER, reviewer) || !rootOf(d0, reviewer)) return EXIT.look;
  const profile = RUNNER[reviewer];
  const d = atRoot(d0, reviewer);
  const file = stateFile(d, name);
  let state = /^pr-\d+-[0-9a-f]{7}$/.test(name ?? '') ? readJson(file) : null;
  if (state?.status !== 'starting' || state.pid) return EXIT.look;
  // A stop written on disk ends the run here too: it is never written over (review #1651). So does
  // a state file with another pid: a start of the same head set this run aside and took its name
  // (once a stop could not tell this process, review #1651), so the file and folder are not ours.
  let stopped = false;
  let taken = false;
  // The agent this process runs (agy, or the node of codex), ended through its own child while that
  // has not exited: no pid or start time to check, which Get-Process may not give (review #1651).
  let agent = null;
  const save = (patch) => {
    const now = readJson(file);
    taken ||= Boolean(state.pid) && now !== null && now.pid !== state.pid;
    if (now?.status === 'stopped' || taken) {
      stopped = true;
      if (agent?.pid && agent.exitCode === null && agent.signalCode === null) d.kill(agent.pid);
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
      // agy runs the hooks it loads outside its sandbox (G6 (k), runs Q5, Q7a); codex could load a
      // config or rules left where it starts (M20 G6 (e)): no turn runs after one left them there,
      // nor after another run did.
      const hooks = profile.hooks(d.root, state.dir);
      if (hooks.length) throw new Error(`có ${hooks.join(', ')} (${profile.loads})`);
      const k = state.attempts + 1;
      const run = await runTurn(d, state, profile.turn(d, state, k), (child) => {
        agent = child;
        save({ attempts: k, agyPid: child.pid ?? null, agyStartedAt: iso(d.now()) });
      });
      // The agent ended: its pid may soon be another process's.
      save({ agyPid: null });
      const outcome = await profile.outcome(d, state, run);
      if (outcome.status === 'ok') {
        save({ conversationId: state.conversationId ?? outcome.conversationId });
        break;
      }
      if (outcome.status === 'failed') throw new Error(outcome.reason);
      // No id: the quota ran out before the agent made a conversation, so the prompt runs again
      // after the wait (Owner 03/12/2026, M17 "chờ không trần").
      save({ status: 'quota', resetsAt: outcome.resetsAt, conversationId: outcome.conversationId });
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

/**
 * The entry of the Codex CLI of npm on PATH (`node_modules\@openai\codex\bin\codex.js` beside the
 * `codex` shim), run with node: the shims are a .cmd and a .ps1, which spawn takes only through a
 * shell, and a shell would take the quotes of the pinned `-c` values apart. Null when none.
 */
const codexEntry = () =>
  (process.env.PATH ?? '')
    .split(delimiter)
    .filter((folder) => isAbsolute(folder))
    .map((folder) => join(folder, 'node_modules', '@openai', 'codex', 'bin', 'codex.js'))
    .find((path) => existsSync(path)) ?? null;

function realDeps() {
  const repo = fileURLToPath(new URL('..', import.meta.url));
  const win = process.platform === 'win32';
  const codexJs = codexEntry();
  // Where codex keeps its config and the logs of its chats; never its login (M20 G4).
  const codexHome = join(homedir(), '.codex');
  const roots = runRoots({ env: process.env, win, home: homedir() });
  return {
    root: roots.neon,
    // GPT's root, out of the repo and the profile (M20 G6 (d)).
    gptRoot: roots.gpt,
    // The folder of the agy-issues pipeline (M19): GPT's prompt names it among what it may not read.
    agyIssuesRoot: win ? 'C:\\workspace\\agy-issues' : null,
    repo,
    agy: ['agy'],
    codex: codexJs && [process.execPath, codexJs],
    // `codex --version`, its environment as codex's runs have it; null when it does not run.
    codexVersion: () => {
      const r = spawnSync(process.execPath, [codexJs, '--version'], {
        encoding: 'utf8',
        env: codexEnv(process.env),
        timeout: 60000,
        windowsHide: true,
      });
      return r.status === 0 ? r.stdout.trim() : null;
    },
    // The Owner's config of codex, of which codexModel reads two keys (M20 G6 (b)); '' when none.
    codexConfig: () => {
      try {
        return readFileSync(join(codexHome, 'config.toml'), 'utf8');
      } catch {
        return '';
      }
    },
    codexSessions: join(codexHome, 'sessions'),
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
    // Copies, not hard links to the store: a file of node_modules the reviewer writes, even for a
    // moment, would be the store's, and every node_modules linked to it (review #1651). ~20 s,
    // ~340 MB.
    install: (cwd) =>
      execAsync('pnpm install --frozen-lockfile --silent --config.package-import-method=copy', [], {
        cwd,
        shell: true,
        timeoutMs: INSTALL_MS,
      }),
    // `worker <name>` for Neon, as before M20; `worker <name> gpt` for GPT.
    spawnWorker: (name, reviewer = 'neon') =>
      spawn(
        process.execPath,
        [
          fileURLToPath(import.meta.url),
          'worker',
          name,
          ...(reviewer === 'neon' ? [] : [reviewer]),
        ],
        { detached: true, stdio: 'ignore', windowsHide: true },
      ).unref(),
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
  if (argv[0] === 'worker') process.exitCode = await runWorker(argv[1], d, argv[2] ?? 'neon');
  else if (options.error) {
    process.stderr.write(`${options.error}\n${USAGE}\n`);
    process.exitCode = EXIT.usage;
  } else {
    try {
      process.exitCode = { start, status, stop }[options.cmd](options, d);
    } catch (error) {
      const text = `error: ${error.message.replace(/\s+/g, ' ')}`;
      d.print(line(options.pr, null, text, options.reviewer));
      process.exitCode = EXIT.look;
    }
  }
}
