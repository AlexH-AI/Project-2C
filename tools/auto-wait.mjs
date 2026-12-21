/* global process, setTimeout, URL */
// Wait for the next thing the auto-issues pipeline needs (T-335; .claude/skills/auto-issues,
// ADR-0001 appendix M11). Its orchestrating session runs this in the background, so /goal does not
// judge the goal while a child session works, and reads one line when the wait is over:
//
//   node tools/auto-wait.mjs pr <issue>                an open PR closes the Issue
//   node tools/auto-wait.mjs ci <N> [--not <sha>]      CI finished on the PR's head, or one check
//                         [--since <time>]             of it red (not with --since); with --not,
//                                                      first a head other than that SHA (a push),
//                                                      the PR's branch on GitHub at another SHA for
//                                                      3 min while the head stays: exit 3 (a push
//                                                      GitHub missed); with --since, the checks of
//                                                      the PR's newest pull_request run made at or
//                                                      after that UTC time (a reopened PR),
//                                                      cancelled: exit 3
//   node tools/auto-wait.mjs fix <N> --not <sha>       a coding session's fix is out: a head other
//                                                      than that SHA, or a "XIN XEM LẠI" for it
//                                                      after its latest REVIEW; a stale head as
//                                                      with ci --not (ADR-0001 M15)
//   node tools/auto-wait.mjs review <N> [--sha <sha>]  the latest REVIEW names the head (or <sha>)
//                         [--final]                    and no "XIN XEM LẠI" for it came after;
//                                                      with --final, once it is the final REVIEW
//                                                      of that head (ADR-0001 M17, M20: the
//                                                      report of its second reviewer, Neon's or
//                                                      GPT's, checked, or with no finding)
//   node tools/auto-wait.mjs neon <N> [--sha <sha>]    the second review of the head (or <sha>),
//                                                      Neon's or GPT's (ADR-0001 M17, M20), as
//                                                      `node tools/neon-review.mjs status` reads
//                                                      it: its REVIEW-NEON / REVIEW-GPT posted (0),
//                                                      the run failed, stale or stopped (1), no run
//                                                      for that head (3, naming the newest run on
//                                                      this machine, dry runs left out), Neon's
//                                                      quota reopens more than 2 min from now (4:
//                                                      switch to GPT); waits while the run goes on
//                                                      or waits for the quota (GPT's however long)
//   node tools/auto-wait.mjs title <text>              an open or merged PR whose title holds it
//   node tools/auto-wait.mjs sleep                     only the time
//
//   --timeout <min>  1 to 120, default 45        --every <s>  30 to 600, default 60
//   --once           one read, no waiting (exit 2 then means "not yet"): a state within a turn
//
// Exit 0 done and good (green / PASS / found / REVIEW-NEON or REVIEW-GPT posted), 1 done and bad
// (red / CHANGES / the run of the second reviewer failed), 2 timed out, 3 look at it (PR no longer
// open, several PRs close the Issue, five failed reads in a row, the run of a reopened PR
// cancelled, the PR's head stale behind its branch, no run of the second reviewer for the head, a
// quota of Neon with no time), 4 switch the second reviewer to GPT (neon only), 64 usage. The last
// stdout line is "AUTO-WAIT <mode> <target>: <result>". It polls GitHub, which
// the app asks sessions not to do for CI: the app sends no event when CI turns green or a REVIEW
// comment lands (ADR-0001 M11). Pure part: auto-wait-core.mjs.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXIT,
  USAGE,
  ciState,
  fixState,
  heldFor,
  newestRealRun,
  parseArgs,
  prForIssue,
  report,
  reviewState,
  secondReviewState,
  statusLine,
  titleState,
  waitFor,
} from './auto-wait-core.mjs';
import { runRoots } from './neon-review-core.mjs';
import { loadPrFiles } from './pr-status.mjs';
import { run } from './session-io.mjs';

const gh = (args) => JSON.parse(run('gh', args, { timeout: 30000 }));

// The command that reads a run of the second reviewer (ADR-0001 M17, M20), next to this script:
// its state file decides.
const NEON_REVIEW = fileURLToPath(new URL('./neon-review.mjs', import.meta.url));

/**
 * One `node tools/neon-review.mjs status <N> --sha <sha>`: its exit code, and the reviewer and the
 * state its last line gives ("NEON #<N> @<sha7>: <state>", "GPT #…"; statusLine). A run that did
 * not end (timed out) has no code: -1.
 */
const secondReviewStatus = (number) => (sha) => {
  const r = spawnSync(process.execPath, [NEON_REVIEW, 'status', String(number), '--sha', sha], {
    encoding: 'utf8',
    timeout: 120000,
    windowsHide: true,
  });
  const { reviewer, state } = statusLine(r.stdout ?? '');
  return {
    code: r.status ?? -1,
    reviewer,
    text: state || r.error?.message || r.stderr?.trim() || 'no output',
  };
};

/**
 * The newest run on this machine that is not a dry run (newestRealRun): the state files
 * `own\pr-<N>-<sha7>.json` of the roots of both reviewers, as `neon-review` lists its runs. A file
 * it cannot read is left out.
 */
const newestOnMachine = () => {
  const roots = runRoots({ env: process.env, win: process.platform === 'win32', home: homedir() });
  const states = Object.entries(roots).flatMap(([reviewer, root]) => {
    const own = join(root, 'own');
    if (!existsSync(own)) return [];
    return readdirSync(own)
      .filter((file) => /^pr-\d+-[0-9a-f]{7}\.json$/.test(file))
      .map((file) => {
        try {
          return { ...JSON.parse(readFileSync(join(own, file), 'utf8')), reviewer };
        } catch {
          return null;
        }
      });
  });
  return newestRealRun(states);
};

// What ciState / reviewState read. Not pr-status's loadPr: it also reads stacked PRs, the base CI
// tested and main's commits since, 5 + k gh calls a read where one does (review #944).
const PR_FIELDS =
  'number,state,body,headRefOid,headRefName,statusCheckRollup,comments,changedFiles';

/** The PR as ciState / reviewState read it; ciState reads the files itself, when it needs them. */
const readPr = (number) => gh(['pr', 'view', String(number), '--json', PR_FIELDS]);

/**
 * The workflow runs of a commit: CI is over only when they all ended, and with --since the verdict
 * is that of the PR's own run (see ciState).
 */
const runsOf = (sha) =>
  gh([
    'api',
    `repos/{owner}/{repo}/actions/runs?head_sha=${sha}&per_page=100`,
    '--jq',
    '[.workflow_runs[] | {id, name, path, event, head_branch, status, conclusion, created_at}]',
  ]);

/**
 * The SHA of a branch on GitHub: ahead of the PR's head when GitHub missed a push (ciState). A
 * branch GitHub does not have fails with gh's "(HTTP 404)", which ciState takes for no news.
 */
const branchSha = (name) =>
  gh([
    'api',
    `repos/{owner}/{repo}/git/ref/heads/${name.split('/').map(encodeURIComponent).join('/')}`,
  ]).object.sha;

// Since when this wait has seen the PR's branch at the SHA it reads now.
const branchHeld = heldFor(Date.now);

/** The PR's branch on GitHub and how long this wait has seen it at that SHA (ci, fix). */
const branchOf = (pr) => () => {
  const sha = branchSha(pr.headRefName);
  return { sha, forMs: branchHeld(sha) };
};

// One read of GitHub per mode.
const READS = {
  pr: ({ target }) =>
    prForIssue(
      gh([
        'pr',
        'list',
        '--state',
        'open',
        '--limit',
        '100',
        '--json',
        'number,headRefOid,closingIssuesReferences',
      ]),
      target,
    ),
  ci: ({ target, not, since }) => {
    const pr = readPr(target);
    return ciState(pr, {
      not,
      since,
      runs: () => runsOf(pr.headRefOid),
      // Every file, as pr-status reads them, so docs-only is decided the same way there.
      files: () => loadPrFiles(target),
      branch: branchOf(pr),
    });
  },
  fix: ({ target, not }) => {
    const pr = readPr(target);
    return fixState(pr, { not, branch: branchOf(pr) });
  },
  // The files only for --final, when the REVIEW is not final otherwise: as ci reads them.
  review: ({ target, sha, final }) =>
    reviewState(readPr(target), { sha, final, files: () => loadPrFiles(target) }),
  neon: ({ target, sha }) =>
    secondReviewState(readPr(target), {
      sha,
      status: secondReviewStatus(target),
      newest: newestOnMachine,
    }),
  title: ({ target }) =>
    titleState(
      gh([
        'pr',
        'list',
        '--state',
        'all',
        '--limit',
        '30',
        '--search',
        `${target} in:title`,
        '--json',
        'number,state,title',
      ]),
      target,
    ),
};

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const options = parseArgs(process.argv.slice(2));
if (options.error) {
  process.stderr.write(`${options.error}\n${USAGE}\n`);
  process.exit(EXIT.usage);
}

const timeoutMs = options.timeoutMin * 60000;
const verdict =
  options.mode === 'sleep'
    ? await pause(timeoutMs).then(() => ({
        text: `${options.timeoutMin} min passed`,
        code: EXIT.done,
      }))
    : await waitFor(() => READS[options.mode](options), {
        timeoutMs,
        everyMs: options.everySec * 1000,
        now: Date.now,
        sleep: pause,
      });
process.stdout.write(`${report(options, verdict)}\n`);
process.exit(verdict.code);
