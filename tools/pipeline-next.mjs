/* global process, URL */
// The next step of the auto-issues or agy-issues pipeline (T-685 #2076; ADR-0001 M11, M19): reads
// the PR of the Issue, its reviews, its CI and the second reviewer, and prints one step with the
// wait that goes with it.
//
//   node tools/pipeline-next.mjs <auto|agy> <issue>     the Issue at work
//   node tools/pipeline-next.mjs <auto|agy> so          the queue is done: the ledger (M23)
//
// No script can read the child sessions, so the orchestrating session passes what they said and
// what it knows (the options: USAGE of pipeline-next-core.mjs). It changes nothing: it starts no
// reviewer, merges nothing and gives no work; the session does what it prints.
//
// Exit 0 with one step, 3 when something could not be read (run it again; no step is guessed),
// 64 usage. Run it in C:/workspace/Project-2C-auto, so the rules are those of main.

import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EXIT, ciState, readBranch, reviewState, secondReviewState } from './auto-wait-core.mjs';
import {
  branchSha,
  gh,
  newestOnMachine,
  readPr,
  runsOf,
  secondReviewStatus,
  startedAt,
} from './auto-wait-io.mjs';
import {
  USAGE,
  endedStep,
  fenceHits,
  formatStep,
  ledgerStep,
  nextStep,
  parseArgs,
  parseChild,
  rerunOf,
  resultSeen,
} from './pipeline-next-core.mjs';
import { prFiles, prList, riskLevel } from './pr-core.mjs';
import { loadPrFiles } from './pr-status.mjs';
import { askedAgain, latestReview, sameSha } from './session-core.mjs';

/** `verdict` of auto-wait-core as one of `names`, by its exit code; null while it waits. */
function read(verdict, names) {
  if (!verdict.done) return names.waiting ?? null;
  if (names[verdict.code] === undefined) throw new Error(verdict.text);
  return names[verdict.code];
}

// The repo is public: anyone may open a PR from a fork that closes the Issue, or is named as a
// ledger PR, which merge-pr asks no REVIEW of. The pipeline works on PRs of the repo itself only.
const fromFork = (pr) => pr.isCrossRepository;

// Not `gh issue view`: it leaves out a PR closed unmerged.
const ISSUE_QUERY = `query($owner: String!, $name: String!, $issue: Int!) {
  repository(owner: $owner, name: $name) { issue(number: $issue) {
    state
    closedByPullRequestsReferences(first: 100, includeClosedPrs: true) {
      nodes { number state isCrossRepository }
    }
  } }
}`;

/** The state of the Issue and every PR that closes it. */
function readIssue(issue) {
  const said = gh([
    ...['api', 'graphql', '-F', 'owner={owner}', '-F', 'name={repo}', '-F', `issue=${issue}`],
    ...['-f', `query=${ISSUE_QUERY}`],
  ]);
  const { state, closedByPullRequestsReferences: refs } = said.data.repository.issue;
  return { state, prs: refs.nodes };
}

const NEWEST_FIRST = (a, b) => b.number - a.number;

/** The PR of the Issue: an open one before a merged one before a closed one, the newest of each. */
export function pickPr(prs) {
  const of = (state) => prs.filter((pr) => pr.state === state).sort(NEWEST_FIRST)[0];
  return of('OPEN') ?? of('MERGED') ?? of('CLOSED') ?? null;
}

/** What nextStep needs of the open PR, with the text of each reading for the session. */
function readOpen(pr, pipeline) {
  const files = loadPrFiles(pr.number);
  const { docsOnly, complete, paths } = prFiles({ ...pr, files });
  if (!complete) throw new Error(`read ${files.length} of the ${pr.changedFiles} files of the PR`);
  const verdict = { [EXIT.done]: 'pass', [EXIT.bad]: 'changes', [EXIT.look]: 'odd' };
  const review = reviewState(pr);
  const final = reviewState(pr, { final: true, files: () => files });
  const ci = ciState(pr, { runs: () => runsOf(pr.headRefOid), files: () => files });
  const facts = [review.text, final.done ? 'final' : final.text, ci.text];
  const state = {
    review: read(review, verdict),
    final: read(final, verdict),
    ci: read(ci, { [EXIT.done]: 'green', [EXIT.bad]: 'red', waiting: 'running' }),
    again: askedAgain(pr.comments, pr.headRefOid),
    second: null,
    rerun: null,
  };
  if (!docsOnly) {
    let said = null;
    const status = (sha) => (said = secondReviewStatus(pr.number)(sha));
    const second = secondReviewState(pr, { status, newest: newestOnMachine });
    const none = second.code === EXIT.look && second.text.startsWith('no Neon run');
    const code = none
      ? 'none'
      : read(second, {
          [EXIT.done]: 'done',
          [EXIT.bad]: 'failed',
          [EXIT.switch]: 'switch',
          // Out of quota with no time it reopens: it would never go on by itself.
          [EXIT.look]: 'failed',
          waiting: 'running',
        });
    const { reviewer } = said;
    state.second = { code, reviewer, text: second.text, stopped: /^stopped\b/.test(said.text) };
    if (['failed', 'switch'].includes(code))
      state.rerun = rerunOf(
        pr.comments,
        pr.headRefOid,
        startedAt(reviewer, pr.number, pr.headRefOid),
      );
    facts.push(second.text);
  }
  return {
    ...state,
    pr: {
      code: !docsOnly,
      risk: riskLevel(pr.labels, latestReview(pr.comments)),
      fence: fenceHits(paths, pipeline),
    },
    facts,
  };
}

const childrenOf = ({ lines, running, answered }, seen) =>
  Object.fromEntries(
    Object.entries(lines).map(([role, line]) => [
      role,
      { line, running: running === role, answered: answered === role, seen: seen(line) },
    ]),
  );

/** A PR of the repo itself by its number; null when GitHub has none. */
function readOwnPr(number) {
  try {
    const fields = 'number,state,isCrossRepository,closingIssuesReferences';
    const pr = gh(['pr', 'view', String(number), '--json', fields]);
    return fromFork(pr) ? null : pr;
  } catch (error) {
    if (/Could not resolve to a PullRequest/.test(error.message)) return null;
    throw error;
  }
}

/** The open PR the coding session named for the Issue, of which GitHub links none to it; or null. */
function readUnlinked({ tag, number }, issue, linked) {
  if (tag?.kind === 'issue' && tag.number !== issue) return null;
  const named = number ?? (tag?.kind === 'pr' ? tag.number : null);
  if (!named || linked.some((p) => p.state === 'OPEN' || p.number === named)) return null;
  const pr = readOwnPr(named);
  // By its number alone it may be the PR of the Issue before.
  const other = tag?.kind !== 'issue' && pr?.closingIssuesReferences.length > 0;
  return pr?.state === 'OPEN' && !other ? named : null;
}

/** The step of the Issue at work, and what was read of it in one line. */
export function issueStep(options) {
  const { target: issue, pipeline } = options;
  const { state: issueState, prs } = readIssue(issue);
  const own = prs.filter((p) => !fromFork(p));
  const openPrs = own.filter((p) => p.state === 'OPEN').map((p) => p.number);
  const severalPrs = openPrs.length > 1 ? openPrs.sort((a, b) => a - b) : null;
  const picked = severalPrs ? null : pickPr(own);
  const pr = picked && readPr(picked.number, ',labels,commits');
  const open = pr?.state === 'OPEN' ? readOpen(pr, pipeline) : null;
  const { facts = [], pr: judged = {}, ...rest } = open ?? {};
  const known = pr && {
    number: pr.number,
    state: pr.state,
    commits: pr.commits.map((c) => c.oid),
    comments: pr.comments,
  };
  const seen = (child) => resultSeen(child, { issue, pr: known });
  const coding = parseChild(options.lines.coding);
  const branch =
    open && coding.result === 'pushed' && !seen(coding)
      ? readBranch(() => branchSha(pr.headRefName))
      : null;
  const step = nextStep({
    review: null,
    final: null,
    ci: null,
    second: null,
    rerun: null,
    ...rest,
    ...options,
    issue,
    issueState,
    severalPrs,
    unlinkedPr: readUnlinked(coding, issue, own),
    branchAhead: branch !== null && !sameSha(branch, pr.headRefOid),
    newest: newestOnMachine()?.reviewer ?? null,
    pr: pr && { number: pr.number, state: pr.state, head: pr.headRefOid, ...judged },
    children: childrenOf(options, (line) => seen(parseChild(line))),
  });
  const what = pr
    ? `PR #${pr.number} ${pr.state} @${pr.headRefOid.slice(0, 7)}${open ? ` (${judged.code ? 'code' : 'chỉ docs'}, ${judged.risk ?? 'không rõ mức'})` : ''}`
    : `Issue #${issue} ${issueState}: ${severalPrs ? `${prList(severalPrs)} cùng mở` : 'chưa có PR'}`;
  const forks = prs.filter(fromFork).map((p) => p.number);
  if (forks.length) facts.push(`bỏ qua PR từ fork: ${prList(forks)}`);
  return { step, facts: [...new Set([what, ...facts])].join(' · ') };
}

const NOTES_COLLECT = fileURLToPath(new URL('./notes-collect.mjs', import.meta.url));

/** The step once the queue is done. */
export function endStep(options) {
  const r = spawnSync(process.execPath, [NOTES_COLLECT], {
    encoding: 'utf8',
    timeout: 300000,
    windowsHide: true,
  });
  const collect = { 0: 'clear', 1: 'bad', 2: 'left' }[r.status];
  if (!collect || !r.stdout.trim())
    throw new Error(`notes-collect: ${r.stderr?.trim() || r.error?.message || 'no output'}`);
  const { result, number } = parseChild(options.lines.docs);
  const ledger = result === 'ledger' ? readOwnPr(number) : null;
  const prs = gh([
    ...['pr', 'list', '--state', 'open', '--limit', '100'],
    ...['--json', 'number,headRefName,isCrossRepository'],
  ]);
  const left = prs.find((p) => !fromFork(p) && p.headRefName.startsWith('docs/review-notes-'));
  const step = ledgerStep({
    ...options,
    collect,
    ledger,
    openLedger: left?.number ?? null,
    children: childrenOf(options, (line) => parseChild(line).result !== 'ledger' || !!ledger),
  });
  return { step, facts: `notes-collect mã ${r.status}: ${r.stdout.trim().split(/\r?\n/)[0]}` };
}

/** The step of this beat, with one line of what was read for it. */
export function stepFor(options) {
  if (options.ended) return { step: endedStep(), facts: 'đợt đã in dòng kết thúc' };
  return options.target === 'so' ? endStep(options) : issueStep(options);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const options = parseArgs(process.argv.slice(2));
  if (options.error) {
    process.stderr.write(`${options.error}\n${USAGE}\n`);
    process.exitCode = EXIT.usage;
  } else {
    try {
      const { step, facts } = stepFor(options);
      process.stdout.write(`${formatStep(step, facts)}\n`);
    } catch (error) {
      process.stderr.write(`ĐỌC LỖI, chưa có bước nào: ${error.message}. Chạy lại lệnh này.\n`);
      process.exitCode = EXIT.look;
    }
  }
}
