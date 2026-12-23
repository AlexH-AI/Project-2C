import { spawnSync } from 'node:child_process';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  gh,
  newestOnMachine,
  readPr,
  runsOf,
  secondReviewStatus,
  startedAt,
} from './auto-wait-io.mjs';
import { parseArgs } from './pipeline-next-core.mjs';
import { endStep, issueStep, pickPr } from './pipeline-next.mjs';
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

/** GitHub and this machine as the command reads them. */
function world({ pr = {}, files = ['tools/a.mjs'], prs = [9], second = [RUN.none, 'none'] } = {}) {
  vi.mocked(gh).mockImplementation((args) => {
    if (args[0] === 'issue')
      return { state: 'OPEN', closedByPullRequestsReferences: prs.map((number) => ({ number })) };
    throw new Error(`fake gh: ${args.join(' ')}`);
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
      facts: 'Issue #5: chưa có PR',
    });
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
    vi
      .mocked(gh)
      .mockImplementation((args) =>
        args[1] === 'list'
          ? branches.map((headRefName, i) => ({ number: 20 + i, headRefName }))
          : { number: Number(args[2]), state: 'OPEN' },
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

  it('gives no step when notes-collect could not read GitHub', () => {
    open();
    collect(1, '');
    expect(() => end()).toThrow('notes-collect: hỏng');
    collect(null, '');
    expect(() => end()).toThrow('notes-collect');
  });
});
