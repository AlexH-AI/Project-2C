/* global process */
// Merge a PR and clean up its branch in one command (#288, CLAUDE.md § "Quy trình một task" step 5):
//
//   node tools/merge-pr.mjs <N> [--merge] [--owner] [--dry-run]
//
//   --merge    merge commit instead of squash: needed when another PR is stacked on this branch
//   --owner    the Owner said to merge (any risk); without it only risk:low PRs are merged.
//              Leaves a "Merged on Owner request" comment on the PR (P-1: mergedBy is always
//              the shared account)
//   --dry-run  print the checks and the clean-up plan, change nothing
//
// It refuses to merge (exit 1) when the PR is not open or is a draft, not every file of it was
// read, the latest REVIEW is not PASS for the current head SHA (P-1; a PR that only writes the
// review notes ledger needs none, T-215), a code PR of auto-issues or agy-issues (its body has the
// line `Phiên code: … (auto-issues)` or `(agy-issues)`) whose PASS is not the final REVIEW of the
// head (ADR-0001 M17, M20, M22: the report of its second reviewer, REVIEW-NEON or REVIEW-GPT,
// checked by a REVIEW whose line `Neon: đã kiểm …` / `GPT: đã kiểm …` names that report, or with no
// finding), a code PR's CI is
// not all green or did not note the base it tested, its files need the exe build without the
// build-exe label or the macOS build
// without the build-mac label, a build-mac PR has no macOS build that passed on its head (only
// skipped runs of macos.yml, or none yet; Mac-6, ADR-0019 §8), the base got code
// since the base its CI tested (a re-run tests the old one, DR6-57) or not every commit it got
// since was read (DR6-85), it adds a decision over 300 characters to docs/PROJECT-STATE.md
// (ADR-0001 M23), it leaves a file sessions load whole over its size (a CLAUDE.md of the root, a
// SKILL.md, a rules file: sizeLimit, M24, M25), the risk is not low without --owner, the base is not
// main, or a PR is stacked on it without --merge. The merge itself pins the head
// (`gh pr merge --match-head-commit`).
//
// Clean-up, right after the merge (Owner decision 28/09/2026):
//   1. git fetch origin --prune
//   2. delete the remote branch if GitHub did not ("remote ref does not exist" counts as done:
//      GitHub deletes it on merge, sometimes only after the fetch)
//   3. main checkout on the merged branch and clean -> git switch main + git merge --ff-only
//      origin/main (a clean review worktree holding main is detached first); dirty -> report
//   4. git branch -D the local branch (squash merges are not seen as merged by -d)
//   5. review worktree (Project-2C-review*) on the branch -> git checkout --detach origin/main;
//      task worktree of the branch -> git worktree remove; dirty -> report, leave it
//   6. a branch with another PR stacked on it is kept, local and remote
//   7. a branch or task worktree not at the merged head is kept and reported: it may hold
//      commits never pushed (DR-22)
// A PR of the same task closed without merging: delete its branch by hand (remote and local).
// Every git / gh call checks its exit code; on a failure the steps done and the steps left
// are printed so the rest can be finished by hand.

import { spawnSync } from 'node:child_process';
import { alreadyDone, cleanupPlan, mergeSteps, parseWorktrees } from './pr-core.mjs';
import { formatStatus, loadedBlockers, loadPr } from './pr-status.mjs';
import { run } from './session-io.mjs';

const out = (text = '') => process.stdout.write(`${text}\n`);
const show = (step) =>
  step.cwd ? `git -C ${step.cwd} ${step.args.join(' ')}` : `${step.cmd} ${step.args.join(' ')}`;

function parseArgs(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const numbers = argv.filter((a) => !a.startsWith('--'));
  const unknown = [...flags].filter((f) => !['--merge', '--owner', '--dry-run'].includes(f));
  if (numbers.length !== 1 || !/^\d+$/.test(numbers[0]) || unknown.length) {
    process.stderr.write('Usage: node tools/merge-pr.mjs <N> [--merge] [--owner] [--dry-run]\n');
    process.exit(2);
  }
  return {
    number: numbers[0],
    mode: flags.has('--merge') ? 'merge' : 'squash',
    owner: flags.has('--owner'),
    dryRun: flags.has('--dry-run'),
  };
}

/** SHA of `ref`, null when it does not exist. */
function refHead(ref) {
  const r = spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

function isDirty(path) {
  try {
    return run('git', ['status', '--porcelain'], { cwd: path }).trim() !== '';
  } catch {
    return true; // cannot tell (missing or broken worktree): never touch it
  }
}

function planCleanup(branch, merged, stacked) {
  const worktrees = parseWorktrees(run('git', ['worktree', 'list', '--porcelain']));
  return cleanupPlan({
    branch,
    merged,
    worktrees,
    dirty: new Set(worktrees.filter((w) => isDirty(w.path)).map((w) => w.path)),
    stacked,
    remoteHead: refHead(`refs/remotes/origin/${branch}`),
    localHead: refHead(`refs/heads/${branch}`),
  });
}

/**
 * Run steps in order; a failure that only means the work is already done (alreadyDone) is
 * noted and skipped, any other prints what was done and what is left, then exit 1.
 */
function runSteps(steps, done, later = []) {
  steps.forEach((step, i) => {
    out(`> ${show(step)}`);
    try {
      run(step.cmd, step.args, { cwd: step.cwd, timeout: 120000 });
      done.push(show(step));
    } catch (error) {
      const note = alreadyDone(step, error.message);
      if (note) {
        out(`  (${note})`);
        done.push(`${show(step)} (${note})`);
        return;
      }
      out(`\nFAILED: ${error.message}`);
      out(`Done:\n${done.map((d) => `  ${d}`).join('\n') || '  (nothing)'}`);
      const left = steps.slice(i).map(show).concat(later);
      out(`Left to do by hand:\n${left.map((l) => `  ${l}`).join('\n')}`);
      process.exit(1);
    }
  });
}

function printPlan(plan) {
  for (const step of plan.steps) out(`  ${show(step)}`);
  if (plan.steps.length === 0) out('  (nothing to clean up)');
  for (const problem of plan.problems) out(`  ! ${problem}`);
}

const opts = parseArgs(process.argv.slice(2));
let loaded;
try {
  loaded = loadPr(opts.number);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}
const { pr, stacked } = loaded;
out(formatStatus(loaded, { withVerdict: false }));

const blockers = loadedBlockers(loaded, opts);
out(`\nChecks (${opts.mode}${opts.owner ? ', Owner said merge' : ''}):`);
out(blockers.length ? blockers.map((b) => `  x ${b}`).join('\n') : '  ok');

const steps = mergeSteps(pr, opts);

if (opts.dryRun) {
  out('\nDry run, nothing changed. Would run:');
  for (const step of steps) out(`  ${show(step)}`);
  out('Then clean up (as the repo is now; recomputed after the fetch):');
  printPlan(planCleanup(pr.headRefName, pr.headRefOid, stacked));
  process.exit(blockers.length ? 1 : 0);
}

if (blockers.length) {
  out('\nNot merged.');
  process.exit(1);
}

out('');
const done = [];
runSteps(steps, done, ['clean-up (see the steps in tools/merge-pr.mjs)']);
const plan = planCleanup(pr.headRefName, pr.headRefOid, stacked);
runSteps(plan.steps, done);
if (plan.problems.length) {
  out(`\nMerged PR #${pr.number} (${opts.mode}); clean-up NOT finished, left for the Owner:`);
  for (const problem of plan.problems) out(`  ! ${problem}`);
  process.exit(1);
}
out(`\nMerged PR #${pr.number} (${opts.mode}) and cleaned up.`);
