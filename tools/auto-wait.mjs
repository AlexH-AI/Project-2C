/* global process, setTimeout */
// Wait for the next thing the auto-issues pipeline needs (T-335; .claude/skills/auto-issues,
// ADR-0001 appendix M11). Its orchestrating session runs this in the background, so /goal does not
// judge the goal while a child session works, and reads one line when the wait is over:
//
//   node tools/auto-wait.mjs pr <issue>                an open PR of the repo closes the Issue
//                                                      (never one from a fork)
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
// comment lands (ADR-0001 M11). Pure part: auto-wait-core.mjs;
// what it reads: auto-wait-io.mjs.

import {
  EXIT,
  USAGE,
  ciState,
  fixState,
  heldFor,
  parseArgs,
  prForIssue,
  report,
  reviewState,
  secondReviewState,
  titleState,
  waitFor,
} from './auto-wait-core.mjs';
import {
  branchSha,
  gh,
  newestOnMachine,
  readPr,
  runsOf,
  secondReviewStatus,
} from './auto-wait-io.mjs';
import { loadPrFiles } from './pr-status.mjs';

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
        'number,headRefOid,isCrossRepository,closingIssuesReferences',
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
