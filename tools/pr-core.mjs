// Pure decisions behind tools/pr-status.mjs and tools/merge-pr.mjs (#288): can a PR be
// merged, and how to clean up its branch afterwards. No I/O here, so every rule is
// unit-tested in pr-core.test.mjs. The rules are CLAUDE.md § "Quy trình một task", step 5.

import { fences } from './neon-review-core.mjs';
import {
  askedAgain,
  checkCounts,
  finalReview,
  latestReview,
  nameOf,
  secondReport,
} from './session-core.mjs';

const LEVELS = ['low', 'med', 'high'];

/** PR numbers as "#12, #14". */
export const prList = (numbers) => numbers.map((n) => `#${n}`).join(', ');
// Job name in .github/workflows/ci.yml, run only for PRs labelled build-exe.
const EXE_CHECK = 'Build portable exe';
// The Verify job of ci.yml and the title of the notice it writes with the base it tested: the
// first parent of the PR's merge commit, which a re-run keeps from its first run (DR6-57).
export const VERIFY_CHECK = 'Verify (lint, typecheck, unit, boundaries)';
export const TESTED_BASE = 'Tested base';

// `pnpm verify` checks the size of the package CLAUDE.md files (tools/codemap.mjs --check),
// so a change to them is code (part of CODE_DOCS below). Same order as
// CODEMAP_PACKAGES of tools/codemap-core.mjs (a test checks), not imported: merge-pr would load
// TypeScript for it.
export const CODEMAP_DOCS = [
  'packages/domain/CLAUDE.md',
  'packages/db/CLAUDE.md',
  'packages/ai/CLAUDE.md',
  'packages/ui/CLAUDE.md',
  'apps/desktop/CLAUDE.md',
];

// Every docs file (under docs/ or .md) that CI treats as code: the package CLAUDE.md files, plus
// every file under docs/ that a unit test reads, Markdown or not (a test checks): the G5 docs it
// compares code with word for word (prompts, retry, web@1; their English versions and blocklists,
// whose tests come with #2054 and #2055; eval profiles, DR5-57), the mockup CSS file whose block B
// it compares to tokens.css (review #1398), and the mockup script whose comments
// tools/notes-line-tags.test.mjs scans (review #1513). ci.yml lists exactly these files in both of
// its `paths` filters (a test checks).
export const CODE_DOCS = [
  ...CODEMAP_DOCS,
  'docs/design/phase-5-prompts.md',
  'docs/design/phase-6-ai-tieng-anh.md',
  'docs/golden/ai-eval.md',
  'docs/design/mockups/ui2.css',
  'docs/design/mockups/ui2.js',
];

/** True when CI skips the PR (ci.yml `paths`: docs/** and **\/*.md, but not CODE_DOCS). */
export function isDocsOnly(paths) {
  return (
    paths.length > 0 &&
    paths.every((p) => (p.startsWith('docs/') || p.endsWith('.md')) && !CODE_DOCS.includes(p))
  );
}

// The ledger of non-blocking review notes. A PR that only writes it merges without a REVIEW
// (Owner decision 12/10/2026, T-215): the notes come from a review that already passed.
export const REVIEW_NOTES = 'docs/state/review-notes.md';

/** True when the PR only writes the review notes ledger, so needs no REVIEW. */
export const isNotesOnly = (paths) => paths.length > 0 && paths.every((p) => p === REVIEW_NOTES);

// The file of the Owner's decisions about the product: one line each, at most this long; the story
// stays in the comment it links to (ADR-0001 appendix M23, rules 1 and 2).
export const PROJECT_STATE = 'docs/PROJECT-STATE.md';
const DECISIONS = '## Current OWNER decisions';
const DECISION_MAX = 300;

/**
 * The lines over DECISION_MAX that a PR adds to the decisions of PROJECT_STATE, by their number at
 * the head: `patch` is GitHub's diff of the file, `text` the file at the head. Null when it cannot
 * tell: GitHub leaves out the patch of a large diff.
 */
export function longDecisions({ patch, text }) {
  const lines = text.split(/\r?\n/);
  const start = lines.indexOf(DECISIONS);
  if (!patch || start < 0) return null;
  const next = lines.findIndex((line, i) => i > start && /^##/.test(line));
  const long = [];
  let at = 0;
  for (const line of patch.split('\n')) {
    const hunk = /^@@ -\S+ \+(\d+)/.exec(line);
    if (hunk) at = Number(hunk[1]) - 1;
    else if (/^[+ ]/.test(line)) {
      at += 1;
      const decision = at > start + 1 && (next < 0 || at <= next);
      if (line[0] === '+' && decision && [...lines[at - 1]].length > DECISION_MAX) long.push(at);
    }
  }
  return long;
}

// The files a session loads whole, with the characters each may have. The root CLAUDE.md grew from
// 5 500 to 26 000 in three months and auto-issues to 80 000 with nothing to stop them, and a PR
// that only writes them runs no CI, so merge-pr holds their size (ADR-0001 M24, M25). The CLAUDE.md
// of a package: `pnpm verify` (tools/codemap.mjs --check).
const SIZE_LIMITS = [
  [/^(?:CLAUDE|CLAUDE\.local|\.claude\/CLAUDE)\.md$/, 12000], // loaded alike at the root
  [/^\.(?:claude|agents)\/skills\/[^/]+\/SKILL\.md$/, 20000],
  [/^\.claude\/rules\/.+\.md$/, 9000], // Claude Code loads the ones in a folder of it too
];

/** The most characters `path` may have at the head of a PR, null when it has no limit. */
export const sizeLimit = (path) => SIZE_LIMITS.find(([form]) => form.test(path))?.[1] ?? null;

/**
 * The PR's file paths, a renamed file under its old path too (code renamed to docs/ is code),
 * whether all `changedFiles` were read (one per file, renamed or not), and docs-only / notes-only:
 * never when some were not, as a file not read may be code (DR6-57).
 */
export function prFiles(pr) {
  const paths = pr.files.flatMap((f) => (f.previousPath ? [f.path, f.previousPath] : [f.path]));
  const complete = pr.files.length === pr.changedFiles;
  return {
    paths,
    complete,
    docsOnly: complete && isDocsOnly(paths),
    notesOnly: complete && isNotesOnly(paths),
  };
}

// Files whose change needs the exe job, so the build-exe label (CLAUDE.md step 5): Rust,
// toolchain, dependencies, build configuration.
const EXE_PATHS = [
  /^apps\/desktop\/src-tauri\//,
  /(^|\/)Cargo\.(toml|lock)$/,
  /^rust-toolchain\.toml$/,
  /(^|\/)package\.json$/,
  /^pnpm-lock\.yaml$/,
  /(^|\/)vite\.config\.[cm]?[jt]s$/,
  /(^|\/)tauri\.conf\.json$/,
];

/** True when a change to `path` must go through the exe job (label build-exe). */
export const needsExe = (path) => EXE_PATHS.some((re) => re.test(path));

// Files whose change needs the macOS build, so the build-mac label (ADR-0019 §8, Q6): v1.0 ships
// both, and the code of macOS only (`cfg(not(windows))`) builds on the macOS runner alone. Those of
// the exe, plus the macOS workflow itself.
const MAC_PATHS = [...EXE_PATHS, /^\.github\/workflows\/macos\.yml$/];

/** True when a change to `path` must go through the macOS build (label build-mac). */
export const needsMac = (path) => MAC_PATHS.some((re) => re.test(path));

// Job name in .github/workflows/macos.yml, built only for PRs labelled build-mac.
export const MAC_CHECK = 'Build macOS app (Apple chip)';

/** The check run id of the head's Verify job, from its link (`…/job/<id>`); null when none. */
export function verifyRunId(rollup) {
  const verify = rollup.find((c) => c.name === VERIFY_CHECK);
  return verify?.detailsUrl?.match(/\/job\/(\d+)/)?.[1] ?? null;
}

/** The SHA of the TESTED_BASE notice among a check run's annotations; null when none is whole. */
export function testedBaseOf(annotations) {
  const sha = annotations.find((a) => a.title === TESTED_BASE)?.message?.trim();
  return /^[0-9a-f]{40}$/.test(sha ?? '') ? sha : null;
}

// The line of a PR body that names the coding session of a pipeline (skills auto-issues §3.1,
// agy-issues §3.1; ADR-0001 M17, M20, M22): a line of its own, read also as a list item (numbered
// too), in bold or with a full stop, since missing it would skip the check of the second reviewer's
// report (Neon's or GPT's, T-557). Not one that quotes it: inline, after ">", or in a fence.
const PIPELINE_LINE =
  /^(?:(?:[-*+]|\d+[.)])\s+)?(?:\*\*)?Phiên code:(?:\*\*)?\s+\S.*\((auto|agy)-issues\)\.?(?:\*\*)?\.?\s*$/u;

/**
 * Which pipeline made the PR (`'auto'` or `'agy'`), or null when outside both: its body names its
 * coding session. A fence never closed (CommonMark runs it to the end) quotes nothing here: the
 * line under it still counts, so a slip in the body cannot skip the check of the second reviewer's
 * report (review of PR #1675).
 */
export function pipelineOf(body) {
  const lines = (body ?? '').normalize('NFC').split(/\r?\n/);
  const marks = fences(lines);
  // The line that opens a fence still open at the end, -1 when none is.
  const last = marks.at(-1);
  const unclosed = last?.inside && !last.fence ? marks.findLastIndex((m) => m.fence) : -1;
  const quoted = (i) => (marks[i].inside || marks[i].fence) && (unclosed < 0 || i < unclosed);
  for (let i = 0; i < lines.length; i++) {
    if (quoted(i)) continue;
    const match = PIPELINE_LINE.exec(lines[i]);
    if (match) return match[1];
  }
  return null;
}

/** True when the PR was made by the auto-issues or agy-issues pipeline. */
export const isPipelinePr = (body) => pipelineOf(body) !== null;

/**
 * The report label required for the PR's second reviewer: `'REVIEW-GPT'` for `agy-issues` (M22,
 * T-658), else undefined (either label counts for `auto-issues`, M17/M20).
 */
export const requiredSecondLabel = (body) =>
  pipelineOf(body) === 'agy' ? 'REVIEW-GPT' : undefined;

/**
 * Why the latest REVIEW of the head is not its final one (ADR-0001 M17, M20, M22, finalReview): a
 * XIN XEM LẠI after it, the report of the head's second reviewer (REVIEW-NEON or REVIEW-GPT, or
 * `label` when required) missing or not checked, or checked too soon or wrong: "<name>: đã kiểm"
 * posted before the report, or not naming its label and the head (Owner, G1 of T-557).
 */
function notFinal(comments, sha, label) {
  const head = sha.slice(0, 7);
  const report = secondReport(comments, sha, label);
  const line = latestReview(comments).second;
  let why;
  if (askedAgain(comments, sha))
    why = `XIN XEM LẠI cho head ${head} sau REVIEW mới nhất, review lại ở phiên sạch`;
  else if (!report)
    why = `chưa có báo cáo ${label ?? 'REVIEW-NEON hay REVIEW-GPT'} của head ${head}`;
  else {
    const found = `${report.label} của head ${head} có ${report.findings ?? '?'} phát hiện`;
    const wanted = `"${nameOf(report.label)}: đã kiểm ${report.label} \`${head}\`"`;
    why =
      line?.state === 'checked'
        ? `${found}; REVIEW mới nhất ghi "${line.name}: đã kiểm" nhưng đăng trước báo cáo đó, hay không nêu đúng ${wanted}`
        : `${found}, chưa có REVIEW nào ghi ${wanted}`;
  }
  return `REVIEW chưa qua bước kiểm của người review thứ hai (ADR-0001 M17, M20, M22): ${why}.`;
}

/** The higher of the PR's risk:* label and the level the REVIEW ran at (a review only raises it). */
export function riskLevel(labels, review) {
  const found = labels
    .map((l) => l.name.match(/^risk:(low|med|high)$/)?.[1])
    .concat(review?.level)
    .filter(Boolean)
    .map((level) => LEVELS.indexOf(level));
  return found.length ? LEVELS[Math.max(...found)] : null;
}

/**
 * The merge itself, as { cmd, args } steps: merge pinned to the head, then (--owner) a note
 * on the PR, since `mergedBy` is always the account Claude shares with the Owner (P-1),
 * then fetch. `ctx` is { owner, mode: 'squash'|'merge' }.
 */
export function mergeSteps(pr, { owner, mode }) {
  const number = String(pr.number);
  const note = `Merged on Owner request (merge-pr --owner), head \`${pr.headRefOid.slice(0, 7)}\`.`;
  return [
    {
      cmd: 'gh',
      args: ['pr', 'merge', number, `--${mode}`, '--match-head-commit', pr.headRefOid],
    },
    ...(owner ? [{ cmd: 'gh', args: ['pr', 'comment', number, '--body', note] }] : []),
    { cmd: 'git', args: ['fetch', 'origin', '--prune'] },
  ];
}

/**
 * Every reason merge-pr must not merge the PR; empty means it may.
 * `pr` is `gh pr view --json` output (with `body`: a PR of auto-issues or agy-issues needs the
 * final REVIEW of its head, ADR-0001 M17, M20, M22) with `files` read in full (REST) as
 * [{ path, previousPath }], previousPath null unless renamed, `projectState` for longDecisions when
 * it changes that file, and `guides`, [{ path, text }] at the head for each file it changes that has
 * a sizeLimit; `ctx` is { owner,
 * mode: 'squash'|'merge', stacked: numbers of open PRs based on this branch, baseMerged: when
 * base is not main, testedBase: the SHA of the base CI tested (TESTED_BASE), null when unknown,
 * mainSince: the base's commits read since testedBase, as [{ sha, files }], mainTotal: how many
 * GitHub counts, null when it gave none }.
 */
export function mergeBlockers(
  pr,
  { owner, mode, stacked, baseMerged, testedBase, mainSince = [], mainTotal },
) {
  const blockers = [];
  if (pr.state !== 'OPEN') blockers.push(`PR is ${pr.state}, not open.`);
  if (pr.isDraft) blockers.push('PR is a draft.');

  const review = latestReview(pr.comments);
  const head = pr.headRefOid.slice(0, 7);
  const { paths, complete, docsOnly, notesOnly } = prFiles(pr);
  if (!complete)
    blockers.push(
      `Read ${pr.files.length} of the ${pr.changedFiles} files of the PR: check them by hand.`,
    );
  if (notesOnly) {
    // The review notes ledger alone needs no REVIEW (REVIEW_NOTES).
  } else if (!review)
    blockers.push('No REVIEW comment yet: review it in a clean session (review-pr).');
  else if (!/^PASS\b/.test(review.verdict))
    blockers.push(`Latest REVIEW is ${review.verdict}, not PASS.`);
  else if (!review.sha) blockers.push('Latest REVIEW: PASS names no head SHA.');
  else if (!pr.headRefOid.startsWith(review.sha))
    blockers.push(
      `REVIEW: PASS is for ${review.sha} but head is ${head}: review again in a clean session (P-1).`,
    );
  // A code PR of a pipeline merges on the final REVIEW of its head only (ADR-0001 M17, M20, M22):
  // one that went through the check of its second reviewer's report (REVIEW-GPT for agy-issues,
  // either label for auto-issues). Any other PR, and a docs-only one (no second review), as before.
  else if (
    isPipelinePr(pr.body) &&
    !docsOnly &&
    !finalReview(pr.comments, pr.headRefOid, { label: requiredSecondLabel(pr.body) })
  )
    blockers.push(notFinal(pr.comments, pr.headRefOid, requiredSecondLabel(pr.body)));

  if (pr.projectState) {
    const long = longDecisions(pr.projectState);
    if (!long)
      blockers.push(
        `Could not read what the PR adds to the decisions of ${PROJECT_STATE}: check by hand.`,
      );
    else if (long.length)
      blockers.push(
        `${PROJECT_STATE} line ${long.join(', ')}: a decision is one line of at most ${DECISION_MAX} characters (ADR-0001 M23), the story goes to the "Quyết định Owner" comment.`,
      );
  }

  for (const { path, text } of pr.guides ?? []) {
    if (text.length <= sizeLimit(path)) continue;
    blockers.push(
      `${path} is ${text.length} characters at the head, at most ${sizeLimit(path)}: a rule of one area, role or rare case goes to its rules file, a skill's references/ or a doc, and this file points there (ADR-0001 M24, M25).`,
    );
  }

  if (!docsOnly) {
    const rollup = pr.statusCheckRollup ?? [];
    const { pass, fail, pending } = checkCounts(rollup);
    const base = pr.baseRefName;
    if (pass + fail + pending === 0) blockers.push(`Code PR with no CI check on head ${head}.`);
    else if (fail || pending)
      blockers.push(`CI not green on head ${head}: ${fail} failed, ${pending} pending.`);
    else if (!testedBase && pr.state === 'OPEN')
      blockers.push(
        `CI on head ${head} noted no tested ${base} ("${TESTED_BASE}" of the Verify job): gh pr close ${pr.number} + gh pr reopen ${pr.number} so CI runs again.`,
      );

    // CI tested the head merged with the base at testedBase, not with the base as it was when the
    // run started: a re-run keeps the merge of its first run (DR6-57). Code merged since was never
    // tested with this PR, and a push to main only builds the exe (DR-80). A commit not read may be
    // code: GitHub lists the newest 250 of a comparison unless paged (DR6-85).
    if (testedBase) {
      const since = `since ${testedBase.slice(0, 7)}, the ${base} CI tested on head ${head}`;
      const again = `gh pr update-branch ${pr.number}, wait for CI, then review the new head again (P-1).`;
      if (!Number.isInteger(mainTotal) || mainSince.length < mainTotal)
        blockers.push(
          `Read ${mainSince.length} of the ${mainTotal ?? '?'} commits ${base} got ${since}: ${again}`,
        );
      const untested = mainSince.filter((c) => !isDocsOnly(c.files));
      if (untested.length) {
        const shas = untested.map((c) => c.sha.slice(0, 7)).join(', ');
        blockers.push(`${base} got code ${since} (${shas}): ${again}`);
      }
    }

    const labelled = pr.labels.some((l) => l.name === 'build-exe');
    const exePaths = paths.filter(needsExe);
    if (exePaths.length && !labelled) {
      const n = pr.number;
      blockers.push(
        `${exePaths.join(', ')} need the build-exe label: gh pr edit ${n} --add-label build-exe, then gh pr close ${n} + gh pr reopen ${n} so CI builds it.`,
      );
    }

    // The exe job needs verify, so its check only appears once verify is done; and it is
    // skipped when the label was added after the run (.claude/rules/ci.md, build-exe).
    if (labelled) {
      const exe = rollup.find((c) => c.name === EXE_CHECK);
      if (!exe) blockers.push(`Label build-exe but no ${EXE_CHECK} check on head ${head} yet.`);
      else if (exe.conclusion === 'SKIPPED')
        blockers.push(
          `${EXE_CHECK} was skipped: push again, or gh pr close + gh pr reopen, so CI builds it.`,
        );
    }

    // macos.yml builds on a push to a build-mac PR and on adding that label, never on a reopen.
    // Every other push or label of every PR makes a run of it with the job skipped, so the head may
    // hold skipped checks of it next to the build: one build that passed is enough, and a build red
    // or still running is CI not green above.
    const macLabelled = pr.labels.some((l) => l.name === 'build-mac');
    const macPaths = paths.filter(needsMac);
    if (macPaths.length && !macLabelled)
      blockers.push(
        `${macPaths.join(', ')} need the build-mac label: gh pr edit ${pr.number} --add-label build-mac (adding it builds the macOS app: no close / reopen needed).`,
      );
    if (macLabelled) {
      const macs = rollup.filter((c) => c.name === MAC_CHECK);
      const built = checkCounts(macs);
      const n = pr.number;
      if (!macs.length)
        blockers.push(`Label build-mac but no ${MAC_CHECK} check on head ${head} yet.`);
      else if (built.pass + built.fail + built.pending === 0)
        blockers.push(
          `${MAC_CHECK} was only skipped on head ${head}: push again, or gh pr edit ${n} --remove-label build-mac then gh pr edit ${n} --add-label build-mac, so macos.yml builds it (gh pr close + gh pr reopen does not).`,
        );
    }
  }

  const risk = riskLevel(pr.labels, review);
  if (risk !== 'low' && !owner)
    blockers.push(
      `Risk is ${risk ?? 'unknown'}: only the Owner merges it (pass --owner when the Owner said to merge).`,
    );

  if (pr.baseRefName !== 'main') {
    blockers.push(
      baseMerged
        ? `Base ${pr.baseRefName} is already merged: gh pr edit ${pr.number} --base main, then gh pr close + gh pr reopen so CI runs again.`
        : `Base ${pr.baseRefName} is not merged yet: merge it first.`,
    );
  }

  if (stacked.length && mode !== 'merge') {
    blockers.push(
      `PR ${prList(stacked)} is stacked on this branch: use --merge to keep its history.`,
    );
  }
  return blockers;
}

/** `git worktree list --porcelain` → [{ path, head, branch }], branch null when detached. */
export function parseWorktrees(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n\n')
    .filter((block) => block.trim())
    .map((block) => {
      const field = (key) =>
        block
          .split('\n')
          .find((line) => line.startsWith(`${key} `))
          ?.slice(key.length + 1) ?? null;
      const branch = field('branch');
      return {
        path: field('worktree'),
        head: field('HEAD'),
        branch: branch ? branch.replace(/^refs\/heads\//, '') : null,
      };
    });
}

/** The fixed review worktrees (Project-2C-review, Project-2C-review-N), never a task worktree. */
export function isReviewWorktree(path) {
  return /[\\/]Project-2C-review(-\d+)?$/.test(path);
}

/**
 * Clean-up after the merge of `branch`, once `git fetch origin --prune` ran:
 * delete the remote branch, move the main checkout to an up-to-date main, detach review
 * worktrees, remove the task worktree, delete the local branch. Anything that would lose
 * work or break another PR is a problem to report instead of a step: a branch or worktree
 * whose head is not `merged` (the PR head that was merged) may hold commits never pushed (DR-22).
 * `worktrees` comes from parseWorktrees (main checkout first); `dirty` is a Set of paths;
 * `remoteHead` / `localHead` are the SHAs of origin/<branch> and <branch>, null when absent.
 */
export function cleanupPlan({ branch, merged, worktrees, dirty, stacked, remoteHead, localHead }) {
  const steps = [];
  const problems = [];
  const [main, ...others] = worktrees;
  const git = (cwd, ...args) => steps.push({ cwd, cmd: 'git', args });
  const isDirty = (w) => {
    if (!dirty.has(w.path)) return false;
    problems.push(`${w.path} has uncommitted changes: left on ${w.branch}, nothing done there.`);
    return true;
  };
  const notMerged = (what, sha) =>
    `${what} is at ${sha.slice(0, 7)}, not the merged head ${merged.slice(0, 7)}`;
  let branchInUse = false;

  if (stacked.length) {
    problems.push(
      `PR ${prList(stacked)} is stacked on it: branch ${branch} kept, local and remote.`,
    );
  } else if (remoteHead && remoteHead !== merged) {
    problems.push(`${notMerged(`origin/${branch}`, remoteHead)}: kept, check its commits.`);
  } else if (remoteHead) {
    git(main.path, 'push', 'origin', '--delete', branch);
  }

  if (main.branch === branch) {
    // git switch main fails while another worktree has main checked out; only a clean
    // review worktree may be moved off it.
    const holders = others.filter((w) => w.branch === 'main');
    const stuck = holders.filter((w) => !isReviewWorktree(w.path) || dirty.has(w.path));
    for (const w of stuck) {
      const changes = dirty.has(w.path) ? ' (uncommitted changes)' : '';
      problems.push(`${w.path} has main checked out${changes}: main checkout left on ${branch}.`);
    }
    if (isDirty(main) || stuck.length) {
      branchInUse = true;
    } else {
      for (const w of holders) git(w.path, 'checkout', '--detach', 'origin/main');
      git(main.path, 'switch', 'main');
      git(main.path, 'merge', '--ff-only', 'origin/main');
    }
  } else if (main.branch === 'main' && !dirty.has(main.path)) {
    git(main.path, 'merge', '--ff-only', 'origin/main');
  }

  for (const w of others.filter((w) => w.branch === branch)) {
    if (isDirty(w)) branchInUse = true;
    else if (isReviewWorktree(w.path)) git(w.path, 'checkout', '--detach', 'origin/main');
    else if (w.head !== merged) {
      problems.push(`${notMerged(w.path, w.head)}: left on ${branch}, nothing done there.`);
      branchInUse = true;
    } else git(main.path, 'worktree', 'remove', w.path);
  }

  if (!localHead || branchInUse || stacked.length) return { steps, problems };
  if (localHead === merged) git(main.path, 'branch', '-D', branch);
  else problems.push(`${notMerged(`Local branch ${branch}`, localHead)}: kept, check its commits.`);
  return { steps, problems };
}

/**
 * A note when `step` failed with `message` only because its work is already done, else null.
 * GitHub deletes the head branch on merge, asynchronously: the ref can survive
 * `git fetch origin --prune` and be gone by the time the clean-up deletes it.
 */
export function alreadyDone(step, message) {
  const [verb, remote, flag, branch] = step.args;
  if (verb === 'push' && remote === 'origin' && flag === '--delete') {
    if (/remote ref does not exist/.test(message))
      return `remote branch ${branch} was already deleted (GitHub deletes it on merge).`;
  }
  return null;
}
