import { spawnSync } from 'node:child_process';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  branchSha,
  gh,
  newestOnMachine,
  readPr,
  runsOf,
  secondReviewStatus,
  startedAt,
} from './auto-wait-io.mjs';
import { parseArgs } from './pipeline-next-core.mjs';
import { endStep, issueStep, pickPr, stepFor } from './pipeline-next.mjs';
import { loadPrFiles } from './pr-status.mjs';

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }));
vi.mock('./auto-wait-io.mjs');
vi.mock('./pr-status.mjs');

const H = 'abc1234def5678900000000000000000000000ff';
const H7 = H.slice(0, 7);
const comment = (body, createdAt = '2026-12-23T10:00:00Z') => ({
  body,
  createdAt,
  url: 'https://example.test/c',
  authorAssociation: 'OWNER',
});
const green = {
  __typename: 'CheckRun',
  name: 'Verify',
  status: 'COMPLETED',
  conclusion: 'SUCCESS',
};
const PR = {
  number: 9,
  state: 'OPEN',
  body: 'Closes #5\n\nPhiên code: coding-ses (auto-issues)\n',
  headRefOid: H,
  headRefName: 'task/T-5-x',
  statusCheckRollup: [green],
  comments: [],
  changedFiles: 1,
  labels: [{ name: 'risk:med' }],
  commits: [{ oid: H }],
};
const RUN = { done: 0, failed: 1, running: 2, look: 3, none: 4 };
const report = comment(`REVIEW-NEON: CHANGES\nPR #9, head \`${H7}\`\nPhát hiện: 2`);
const review = (line = '') =>
  comment(
    `REVIEW: PASS\n\nPR #9, head \`${H7}\`, mức \`med\`.\n${line}\n\n## Spec\n`,
    '2026-12-23T11:00:00Z',
  );

const node = (number, state = 'OPEN', isCrossRepository = false) => ({
  number,
  state,
  isCrossRepository,
});
/** GitHub and this machine as the command reads them. */
function world({
  pr = {},
  files = ['tools/a.mjs'],
  prs = [node(9)],
  issue = 'OPEN',
  second = [RUN.none, 'none'],
} = {}) {
  vi.mocked(gh).mockImplementation((args) => {
    // `gh issue view` leaves out a PR closed unmerged; only this query gives it.
    if (args[1] !== 'graphql' || !args.at(-1).includes('includeClosedPrs: true'))
      throw new Error(`fake gh: ${args.join(' ')}`);
    const closedByPullRequestsReferences = { nodes: prs };
    return { data: { repository: { issue: { state: issue, closedByPullRequestsReferences } } } };
  });
  vi.mocked(readPr).mockImplementation((number) => ({ ...PR, number, ...pr }));
  vi.mocked(loadPrFiles).mockReturnValue(files.map((path) => ({ path, previousPath: null })));
  vi.mocked(runsOf).mockReturnValue([]);
  vi.mocked(newestOnMachine).mockReturnValue(null);
  const [code, text, reviewer = 'neon'] = second;
  vi.mocked(secondReviewStatus).mockReturnValue(() => ({ code, text, reviewer }));
}
const at = (...options) => issueStep(parseArgs(['auto', '5', ...options]));

beforeEach(() => vi.resetAllMocks());

describe('issueStep: from GitHub and this machine to one step', () => {
  it('no PR of the Issue yet', () => {
    world({ prs: [] });
    expect(at()).toMatchObject({
      step: { step: 'assign-issue' },
      facts: 'Issue #5 OPEN: chưa có PR',
    });
  });

  it('a PR closed unmerged is the Owner to ask about, not an Issue to give out again', () => {
    world({ prs: [node(9, 'CLOSED')], pr: { state: 'CLOSED' } });
    const said = at('--coding', `AUTO-CHILD: [PR #9] ĐÃ PUSH @${H7}`);
    expect(said.step.step).toBe('ask-closed');
  });

  it('takes no PR from a fork for the one of the Issue, and says so', () => {
    world({ prs: [node(8, 'OPEN', true)] });
    expect(at()).toMatchObject({
      step: { step: 'assign-issue' },
      facts: 'Issue #5 OPEN: chưa có PR · bỏ qua PR từ fork: #8',
    });
    world({ prs: [node(8, 'OPEN', true), node(9)] });
    expect(at().facts).toContain('PR #9 OPEN');
    expect(readPr).toHaveBeenLastCalledWith(9, expect.any(String));
  });

  it('several open PRs of the Issue: asks, reads none of them', () => {
    world({ prs: [node(9), node(11), node(12, 'OPEN', true)] });
    const { step } = at();
    expect(step.step).toBe('ask-several');
    expect(step.do).toContain('#9, #11 ');
    expect(readPr).not.toHaveBeenCalled();
  });

  it('the Issue is done when it is closed and its PR merged', () => {
    const merged = { prs: [node(9, 'MERGED')], pr: { state: 'MERGED' } };
    world({ ...merged, issue: 'CLOSED' });
    expect(at().step.step).toBe('next-issue');
    world(merged);
    expect(at('--last', 'merge').step.step).toBe('wait-github');
  });

  it('a push GitHub does not show: reads whether the branch has it', () => {
    const pushed = ['--coding', 'AUTO-CHILD: [PR #9] ĐÃ PUSH @fffffff', '--last', 'wait-github'];
    world();
    vi.mocked(branchSha).mockReturnValue('f'.repeat(40));
    expect(at(...pushed).step.step).toBe('wait-github');
    vi.mocked(branchSha).mockReturnValue(H);
    expect(at(...pushed).step.step).toBe('find-cause');
    vi.mocked(branchSha).mockImplementation(() => {
      throw new Error('gh api failed: Not Found (HTTP 404)');
    });
    expect(at(...pushed).step.step).toBe('find-cause');
    vi.mocked(branchSha).mockImplementation(() => {
      throw new Error('gh api failed: HTTP 502');
    });
    expect(() => at(...pushed)).toThrow('HTTP 502');
  });

  it('a new head: the second reviewer to start, the review to give', () => {
    world();
    const { step, facts } = at('--coding', `AUTO-CHILD: [Issue #5] PR #9 @${H7}`);
    expect(step).toMatchObject({
      step: 'assign-review',
      before: 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9',
    });
    expect(facts).toContain(`PR #9 OPEN @${H7} (code, med)`);
    expect(facts).toContain('no Neon run');
  });

  it('a report with findings, then the REVIEW that checked it', () => {
    const second = [RUN.done, 'done: x'];
    world({ pr: { comments: [review('Neon: chưa có báo cáo'), report] }, second });
    const holds = ['--review', `AUTO-CHILD: [PR #9] REVIEW PASS @${H7}`];
    expect(at(...holds).step.step).toBe('check-report');
    const checked = review(`Neon: đã kiểm REVIEW-NEON \`${H7}\` (link), thêm 0 mục`);
    world({ pr: { comments: [report, checked] }, second });
    expect(at(...holds).step).toMatchObject({
      step: 'merge',
      run: 'node tools/merge-pr.mjs 9 --owner',
    });
  });

  it('a docs-only PR asks nothing of the second reviewer', () => {
    world({ files: ['docs/a.md'], pr: { comments: [review()], statusCheckRollup: [] } });
    expect(at().step.step).toBe('merge');
    expect(secondReviewStatus).not.toHaveBeenCalled();
  });

  it('a red check, and a fenced file, stop the merge', () => {
    const pr = { comments: [review()] };
    const red = { ...green, conclusion: 'FAILURE' };
    world({ files: ['docs/a.md'], pr: { ...pr, statusCheckRollup: [red] } });
    expect(at().step.step).toBe('fix-ci');
    world({ files: ['.claude/rules/ci.md'], pr });
    expect(at().step.step).toBe('ask-fence');
  });

  it('a failed second review: asks, then runs it again once the Owner chose to', () => {
    const second = [RUN.failed, 'failed: agy exit 1: x'];
    world({ second });
    vi.mocked(startedAt).mockReturnValue('2026-12-23T09:00:00Z');
    expect(at().step.step).toBe('ask-second');
    const chose = comment(`Quyết định Owner (23/12/2026): Chạy lại Neon cho head \`${H7}\``);
    world({ second, pr: { comments: [chose] } });
    vi.mocked(startedAt).mockReturnValue('2026-12-23T09:00:00Z');
    expect(at().step.step).toBe('rerun-second');
    expect(startedAt).toHaveBeenCalledWith('neon', 9, H);
  });

  it('Neon stopped for GPT that did not start: asks to run GPT', () => {
    world({ second: [RUN.failed, 'stopped'] });
    expect(at('--second', 'refused').step.do).toContain('Chạy lại GPT');
    world({ second: [RUN.failed, 'stale: head đã đổi'] });
    expect(at().step.do).toContain('Chạy lại Neon');
  });

  it('gives no step when a reading failed: files missing, a state nobody knows, gh down', () => {
    world({ pr: { changedFiles: 3 } });
    expect(() => at()).toThrow('read 1 of the 3 files');
    world({ second: [RUN.look, 'cannot read'] });
    expect(() => at()).toThrow('neon-review status: exit 3');
    world();
    vi.mocked(gh).mockImplementation(() => {
      throw new Error('gh: HTTP 502');
    });
    expect(() => at()).toThrow('HTTP 502');
  });
});

describe('pickPr', () => {
  it('takes the open PR, then the newest merged one, then one closed', () => {
    const pr = (number, state) => ({ number, state });
    const all = [pr(1, 'CLOSED'), pr(2, 'MERGED'), pr(3, 'OPEN'), pr(4, 'MERGED')];
    expect(pickPr(all).number).toBe(3);
    expect(pickPr(all.filter((p) => p.state !== 'OPEN')).number).toBe(4);
    expect(pickPr([all[0]]).number).toBe(1);
    expect(pickPr([])).toBeNull();
  });
});

describe('endStep: the ledger', () => {
  const end = (...options) => endStep(parseArgs(['auto', 'so', ...options]));
  const collect = (status, stdout = 'dòng đầu\ndòng hai') =>
    vi.mocked(spawnSync).mockReturnValue({ status, stdout, stderr: 'hỏng' });
  const open = (...branches) =>
    vi.mocked(gh).mockImplementation((args) =>
      args[1] === 'list'
        ? branches.map((headRefName, i) => ({
            number: 20 + i,
            headRefName: headRefName.replace('fork:', ''),
            isCrossRepository: headRefName.startsWith('fork:'),
          }))
        : { number: Number(args[2]), state: 'OPEN', isCrossRepository: args[2] === '66' },
    );

  it('ends once notes-collect has nothing left, else collects', () => {
    open();
    collect(0);
    expect(end()).toMatchObject({ step: { step: 'end' }, facts: 'notes-collect mã 0: dòng đầu' });
    for (const status of [1, 2]) {
      collect(status);
      expect(end().step.step).toBe('gather');
    }
  });

  it('merges the ledger PR of the batch, or one left open by an earlier batch', () => {
    collect(2);
    open('task/T-1-x', 'docs/review-notes-20261220');
    expect(end().step.run).toBe('node tools/merge-pr.mjs 21');
    expect(end('--docs', 'AUTO-CHILD: [Sổ] PR SỔ #12').step.run).toBe('node tools/merge-pr.mjs 12');
  });

  it('never merges a ledger PR from a fork: merge-pr asks no REVIEW of it', () => {
    collect(2);
    open('fork:docs/review-notes-20261220');
    expect(end().step.step).toBe('gather');
    open('fork:docs/review-notes-20261220', 'docs/review-notes-20261221');
    expect(end().step.run).toBe('node tools/merge-pr.mjs 21');
    expect(end('--docs', 'AUTO-CHILD: [Sổ] PR SỔ #66').step.step).toBe('wait-github');
  });

  it('waits for a ledger PR GitHub does not have yet, gives no step when gh is down', () => {
    collect(2);
    const view = (message) =>
      vi.mocked(gh).mockImplementation((args) => {
        if (args[1] === 'list') return [];
        throw new Error(message);
      });
    const docs = ['--docs', 'AUTO-CHILD: [Sổ] PR SỔ #12'];
    view('gh pr view failed: GraphQL: Could not resolve to a PullRequest with the number of 12.');
    expect(end(...docs).step).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    view('gh pr view failed: HTTP 502');
    expect(() => end(...docs)).toThrow('HTTP 502');
  });

  it('gives no step when notes-collect could not read GitHub', () => {
    open();
    collect(1, '');
    expect(() => end()).toThrow('notes-collect: hỏng');
    collect(null, '');
    expect(() => end()).toThrow('notes-collect');
  });
});

describe('stepFor: after the line that ends the batch', () => {
  it('reads nothing and collects nothing, stopped halfway too (V27)', () => {
    for (const target of ['5', 'so'])
      expect(stepFor(parseArgs(['auto', target, '--ended'])).step.step).toBe('ended');
    expect(gh).not.toHaveBeenCalled();
    expect(spawnSync).not.toHaveBeenCalled();
  });
});
