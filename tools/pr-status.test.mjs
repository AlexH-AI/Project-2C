import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TESTED_BASE, VERIFY_CHECK } from './pr-core.mjs';
import { formatStatus, loadedBlockers, loadPr } from './pr-status.mjs';
import { run } from './session-io.mjs';

vi.mock('./session-io.mjs', () => ({ run: vi.fn() }));

const HEAD = 'abc1234def5678abc1234def5678abc1234def56';
const TESTED = 'feed0000feed0000feed0000feed0000feed0000';
const review = (sha) => ({
  authorAssociation: 'OWNER',
  body: `REVIEW: PASS\n\nPR #9, head \`${sha}\`, mức \`risk:low\`.`,
});
const PR = {
  number: 9,
  title: 'T-1 x',
  state: 'OPEN',
  isDraft: false,
  baseRefName: 'main',
  headRefName: 'task/T-1-x',
  headRefOid: HEAD,
  labels: [{ name: 'risk:low' }],
  comments: [review(HEAD.slice(0, 7))],
  statusCheckRollup: [
    {
      name: VERIFY_CHECK,
      status: 'COMPLETED',
      conclusion: 'SUCCESS',
      detailsUrl: 'https://github.com/o/r/actions/runs/1/job/77',
    },
  ],
  changedFiles: 1,
  url: 'https://github.com/o/r/pull/9',
};

// `gh --jq` of the expressions pr-status uses, on one page of a REST answer.
const JQ = {
  '.[] | {path: .filename, previousPath: .previous_filename, status}': (files) =>
    files.map((f) => ({
      path: f.filename,
      previousPath: f.previous_filename ?? null,
      status: f.status ?? 'modified',
    })),
  '.[] | select(.filename == "docs/PROJECT-STATE.md") | {patch}': (files) =>
    files
      .filter((f) => f.filename === 'docs/PROJECT-STATE.md')
      .map(({ patch = null }) => ({ patch })),
  '.files[] | .filename, (.previous_filename // empty)': (commit) =>
    commit.files.flatMap((f) => [
      f.filename,
      ...(f.previous_filename ? [f.previous_filename] : []),
    ]),
  '{total: .total_commits, shas: [.commits[].sha]}': (comparison) => [
    { total: comparison.total_commits, shas: comparison.commits.map((c) => c.sha) },
  ],
};

// A file of the PR, or of a commit, as REST lists it: a path, or a renamed file with its old path.
const file = (path) => (typeof path === 'string' ? { filename: path } : path);

/**
 * `gh` on a GitHub holding PR 9 (`pr` over PR, with `files`) and the commits main got since TESTED,
 * oldest first. A comparison pages as its REST docs say: with `per_page`, every commit in order;
 * without, the newest 250 only (stricter than gh, whose --paginate adds per_page itself). `listed`
 * caps what GitHub lists, `total` is what it counts.
 */
function fakeGh({
  pr = {},
  files = ['tools/a.mjs'],
  since = [],
  listed = since.length,
  total = since.length,
  contents = {
    'docs/PROJECT-STATE.md': `## Current OWNER decisions\n${'x'.repeat(301)}\n`,
  },
}) {
  // An empty list is still one page.
  const pages = (path, all) => {
    const size = Number(path.match(/[?&]per_page=(\d+)/)?.[1] ?? 30);
    return Array.from({ length: Math.max(1, Math.ceil(all.length / size)) }, (_, i) =>
      all.slice(i * size, (i + 1) * size),
    );
  };
  const answer = (path) => {
    if (/\/pulls\/9\/files\b/.test(path)) return pages(path, files.map(file));
    const commit = path.match(/\/commits\/(\w+)$/)?.[1];
    if (commit) return [{ files: since.find((c) => c.sha === commit).files.map(file) }];
    if (path.includes(`/compare/${TESTED}...main`)) {
      const shown = since.slice(since.length - listed).map(({ sha }) => ({ sha }));
      const comparison = (commits) => ({ total_commits: total, commits });
      if (!/[?&](per_page|page)=/.test(path)) return [comparison(shown.slice(-250))];
      return pages(path, shown).map(comparison);
    }
    throw new Error(`fake gh: no answer for ${path}`);
  };
  return (cmd, args) => {
    expect(cmd).toBe('gh');
    if (args[0] === 'pr' && args[1] === 'view') return JSON.stringify({ ...PR, ...pr });
    if (args[0] === 'pr' && args[1] === 'list') return '[]';
    const path = args.find((a) => a.startsWith('repos/'));
    if (path.includes('/contents/')) {
      const [, file, ref] = path.match(/\/contents\/(.+)\?ref=(\w+)$/);
      expect(Object.keys(contents)).toContain(file);
      expect(ref).toBe(HEAD);
      expect(args).toContain('Accept: application/vnd.github.raw');
      return contents[file];
    }
    if (path.endsWith('/check-runs/77/annotations')) {
      return JSON.stringify([
        [{ annotation_level: 'notice', title: TESTED_BASE, message: TESTED }],
      ]);
    }
    const all = args.includes('--paginate') ? answer(path) : answer(path).slice(0, 1);
    const jq = JQ[args[args.indexOf('--jq') + 1]];
    if (!jq) throw new Error(`fake gh: no jq ${args.join(' ')}`);
    return all
      .flatMap(jq)
      .map((v) => (typeof v === 'string' ? v : JSON.stringify(v)))
      .join('\n');
  };
}

beforeEach(() => {
  vi.mocked(run).mockReset();
});

describe('loadPr: the commits main got since the main CI tested (DR6-85)', () => {
  // 251 commits: the oldest changes code, the 250 after it only the review notes ledger.
  const since = Array.from({ length: 251 }, (_, i) => ({
    sha: `${String(i).padStart(7, '0')}cccc`,
    files: [i === 0 ? 'apps/x.ts' : 'docs/state/review-notes.md'],
  }));

  it('reads every page, so code in the oldest commit still stops the merge', () => {
    vi.mocked(run).mockImplementation(fakeGh({ since }));
    const loaded = loadPr('9');
    expect(loaded.mainSince.map((c) => c.sha)).toEqual(since.map((c) => c.sha));
    expect(loaded.mainTotal).toBe(251);
    const text = formatStatus(loaded);
    expect(text).toContain('  tested   main feed000, 251 commit(s) on it since\n');
    expect(text).toContain(
      '    - main got code since feed000, the main CI tested on head abc1234 (0000000): ',
    );
  });

  it('stops with the count read when GitHub lists fewer commits than it counts', () => {
    vi.mocked(run).mockImplementation(fakeGh({ since, listed: 250 }));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('  tested   main feed000, 251 commit(s) on it since, only 250 read\n');
    expect(text).toContain(
      '    - Read 250 of the 251 commits main got since feed000, the main CI tested on head abc1234: ',
    );
    expect(text).not.toContain('main got code');
    // merge-pr's flags change nothing of what was read.
    const opts = { number: '9', mode: 'merge', owner: true, dryRun: true };
    expect(loadedBlockers(loadPr('9'), opts)).toEqual([
      expect.stringMatching(/^Read 250 of the 251 commits main got since feed000, /),
    ]);
  });

  it('stops when GitHub gives no count of the commits', () => {
    vi.mocked(run).mockImplementation(fakeGh({ since, total: null }));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('  tested   main feed000, ? commit(s) on it since, only 251 read\n');
    expect(text).toContain('    - Read 251 of the ? commits main got since feed000, ');
  });

  it('lets a PR through when main got nothing since the main its CI tested', () => {
    vi.mocked(run).mockImplementation(fakeGh({}));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('  tested   main feed000, 0 commit(s) on it since\n');
    expect(text).toContain('  merge    ready: node tools/merge-pr.mjs 9');
  });

  // --paginate asks for each page on its own: main may get a commit in between, so the pages list
  // one more than the first one counted.
  it('says nothing of a short read when the pages list more commits than GitHub counted', () => {
    vi.mocked(run).mockImplementation(fakeGh({ since, total: 250 }));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('  tested   main feed000, 250 commit(s) on it since\n');
    expect(text).not.toContain(', only');
    expect(text).not.toContain('Read 251');
  });

  it('counts a file a commit of main renamed under its old name too: code renamed to docs is code', () => {
    const renamed = [
      { sha: '1111111cccc', files: [{ filename: 'docs/x.md', previous_filename: 'apps/x.ts' }] },
    ];
    vi.mocked(run).mockImplementation(fakeGh({ since: renamed }));
    expect(formatStatus(loadPr('9'))).toContain(
      '    - main got code since feed000, the main CI tested on head abc1234 (1111111): ',
    );
  });
});

describe('loadPr: the files of the PR', () => {
  it('reads a file the PR renamed under both its names, as one of the files it changed', () => {
    const renamed = [{ filename: 'docs/x.md', previous_filename: 'tools/a.mjs' }];
    vi.mocked(run).mockImplementation(fakeGh({ files: renamed }));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('  files    1 changed, 1 read · docs-only no\n');
    expect(text).toContain('  merge    ready: node tools/merge-pr.mjs 9');
  });

  it('still stops when GitHub lists fewer files than the PR changed', () => {
    vi.mocked(run).mockImplementation(fakeGh({ pr: { changedFiles: 2 } }));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('  files    2 changed, 1 read · docs-only no\n');
    expect(text).toContain('    - Read 1 of the 2 files of the PR: check them by hand.');
  });
});

describe('the second review of the head (ADR-0001 M17, M20, M22)', () => {
  const SESSION = 'Phiên code: coding-ses1 (auto-issues)';
  const AGY_SESSION = 'Phiên code: coding-agy (agy-issues)';
  const pending = {
    authorAssociation: 'OWNER',
    body: `REVIEW: PASS\n\nPR #9, head \`${HEAD.slice(0, 7)}\`, mức \`risk:low\`.\nNeon: chưa có báo cáo cho \`abc1234\`.`,
  };
  const report = (findings) => ({
    authorAssociation: 'OWNER',
    url: 'https://github.com/o/r/pull/9#issuecomment-5',
    body: `REVIEW-NEON: CHANGES\nPR #9, head \`abc1234\`. Phát hiện: ${findings} (Neon xếp chặn: 1). Thư mục: x.`,
  });

  it('reads the body of the PR, so a PR of the pipeline is told from another', () => {
    vi.mocked(run).mockImplementation(fakeGh({ pr: { body: SESSION, comments: [pending] } }));
    const text = formatStatus(loadPr('9'));
    const view = vi
      .mocked(run)
      .mock.calls.find(([, args]) => args[0] === 'pr' && args[1] === 'view');
    expect(view[1][view[1].indexOf('--json') + 1].split(',')).toContain('body');
    expect(text).toContain(
      '  second   no REVIEW-NEON or REVIEW-GPT for abc1234 · final REVIEW: none yet (pipeline PR: merge-pr needs it)\n',
    );
    expect(text).toContain(
      '    - REVIEW chưa qua bước kiểm của người review thứ hai (ADR-0001 M17, M20, M22): chưa có báo cáo REVIEW-NEON hay REVIEW-GPT của head abc1234.',
    );
  });

  it('names the report of the head and whether the latest REVIEW is the final one', () => {
    vi.mocked(run).mockImplementation(
      fakeGh({ pr: { body: SESSION, comments: [pending, report(3)] } }),
    );
    expect(formatStatus(loadPr('9'))).toContain(
      '  second   REVIEW-NEON CHANGES @abc1234, 3 finding(s): https://github.com/o/r/pull/9#issuecomment-5 · final REVIEW: none yet (pipeline PR: merge-pr needs it)\n',
    );
    vi.mocked(run).mockImplementation(
      fakeGh({ pr: { body: SESSION, comments: [pending, report(0)] } }),
    );
    const text = formatStatus(loadPr('9'));
    expect(text).toContain('· final REVIEW: PASS (pipeline PR: merge-pr needs it)\n');
    expect(text).toContain('  merge    ready: node tools/merge-pr.mjs 9');
  });

  it('names a REVIEW-GPT of the head, and the REVIEW that checked it as final (M20)', () => {
    const gpt = (findings) => ({
      authorAssociation: 'OWNER',
      url: 'https://github.com/o/r/pull/9#issuecomment-6',
      body: `REVIEW-GPT: CHANGES\nPR #9, head \`abc1234\`. Phát hiện: ${findings} (GPT xếp chặn: 1). Thư mục: x.\nModel: gpt-6.2-sol, mức xhigh (theo log phiên)`,
    });
    vi.mocked(run).mockImplementation(
      fakeGh({ pr: { body: SESSION, comments: [pending, gpt(2)] } }),
    );
    expect(formatStatus(loadPr('9'))).toContain(
      '  second   REVIEW-GPT CHANGES @abc1234, 2 finding(s): https://github.com/o/r/pull/9#issuecomment-6 · final REVIEW: none yet (pipeline PR: merge-pr needs it)\n',
    );
    const checked = {
      authorAssociation: 'OWNER',
      body: `REVIEW: PASS\n\nPR #9, head \`${HEAD.slice(0, 7)}\`, mức \`risk:low\`.\nGPT: đã kiểm REVIEW-GPT \`abc1234\` (link), thêm 1 mục, 1 mục sai.`,
    };
    vi.mocked(run).mockImplementation(
      fakeGh({ pr: { body: SESSION, comments: [pending, gpt(2), checked] } }),
    );
    const text = formatStatus(loadPr('9'));
    expect(text).toContain(
      '  second   REVIEW-GPT CHANGES @abc1234, 2 finding(s): https://github.com/o/r/pull/9#issuecomment-6 · final REVIEW: PASS (pipeline PR: merge-pr needs it)\n',
    );
    expect(text).toContain('  merge    ready: node tools/merge-pr.mjs 9');
  });

  it('asks for REVIEW-GPT on an agy-issues PR even when REVIEW-NEON is posted (M22, T-658)', () => {
    vi.mocked(run).mockImplementation(fakeGh({ pr: { body: AGY_SESSION, comments: [pending] } }));
    const text = formatStatus(loadPr('9'));
    expect(text).toContain(
      '  second   no REVIEW-GPT for abc1234 · final REVIEW: none yet (pipeline PR: merge-pr needs it)\n',
    );
    vi.mocked(run).mockImplementation(
      fakeGh({ pr: { body: AGY_SESSION, comments: [pending, report(0)] } }),
    );
    const withNeon = formatStatus(loadPr('9'));
    expect(withNeon).toContain(
      '  second   no REVIEW-GPT for abc1234 · final REVIEW: none yet (pipeline PR: merge-pr needs it)\n',
    );
    expect(withNeon).toContain(
      '    - REVIEW chưa qua bước kiểm của người review thứ hai (ADR-0001 M17, M20, M22): chưa có báo cáo REVIEW-GPT của head abc1234.',
    );
  });

  it('says so for a PR outside the pipeline, and for a docs-only PR', () => {
    vi.mocked(run).mockImplementation(fakeGh({ pr: { comments: [pending] } }));
    expect(formatStatus(loadPr('9'))).toContain(
      '  second   no REVIEW-NEON or REVIEW-GPT for abc1234 · final REVIEW: none yet (not a pipeline PR: merge-pr does not ask for it)\n',
    );
    vi.mocked(run).mockImplementation(
      fakeGh({ pr: { body: SESSION, comments: [pending] }, files: ['docs/x.md'] }),
    );
    expect(formatStatus(loadPr('9'))).toContain('  second   not needed (docs-only)\n');
  });
});

describe('formatStatus', () => {
  it('reads no tested main for a PR that is no longer open, and does not ask for one (#642)', () => {
    vi.mocked(run).mockImplementation(fakeGh({ pr: { state: 'MERGED' } }));
    const loaded = loadPr('9');
    expect(loaded.testedBase).toBeNull();
    const text = formatStatus(loaded);
    expect(text).toContain('  tested   not noted\n');
    expect(text).toContain(
      '  merge    blocked (risk:low rules, --squash):\n    - PR is MERGED, not open.',
    );
    expect(text).not.toContain('noted no tested');
  });

  it('does not ask a review notes PR to review its head again (T-215)', () => {
    const pr = {
      ...PR,
      files: [{ path: 'docs/state/review-notes.md' }],
      comments: [review('1111111')],
      statusCheckRollup: [],
    };
    const loaded = {
      pr,
      stacked: [],
      baseMerged: null,
      testedBase: null,
      mainSince: [],
      mainTotal: 0,
    };
    const text = formatStatus(loaded);
    expect(text).toContain('  review   PASS @1111111, level low (review notes only: not needed)\n');
    expect(text).toContain('  merge    ready: node tools/merge-pr.mjs 9');
  });
});

describe('loadPr: the decisions of PROJECT-STATE (ADR-0001 M23, T-667)', () => {
  const opts = { owner: false, mode: 'squash' };

  it('refuses a PR that adds a decision over 300 characters', () => {
    const patch = `@@ -1 +1,2 @@\n ## Current OWNER decisions\n+${'x'.repeat(301)}`;
    const files = [{ filename: 'docs/PROJECT-STATE.md', patch }];
    vi.mocked(run).mockImplementation(fakeGh({ files }));
    expect(loadedBlockers(loadPr('9'), opts)).toEqual([
      expect.stringMatching(/^docs\/PROJECT-STATE\.md line 2: /),
    ]);
  });

  it('reads nothing more for a PR that leaves the file alone', () => {
    vi.mocked(run).mockImplementation(fakeGh({}));
    expect(loadPr('9').pr.projectState).toBeUndefined();
  });
});

describe('loadPr: the size of the files loaded on their own (T-682, T-686)', () => {
  const opts = { owner: true, mode: 'squash' };
  const SKILL = '.claude/skills/auto-issues/SKILL.md';

  it('refuses a PR that leaves one of them over its limit at the head', () => {
    const files = ['CLAUDE.md', SKILL];
    const pr = { changedFiles: files.length };
    const sized = (root, skill) => ({ 'CLAUDE.md': 'x'.repeat(root), [SKILL]: 'x'.repeat(skill) });
    vi.mocked(run).mockImplementation(fakeGh({ pr, files, contents: sized(12001, 20001) }));
    expect(loadedBlockers(loadPr('9'), opts)).toEqual([
      expect.stringMatching(/^CLAUDE\.md is 12001 characters at the head, at most 12000: /),
      expect.stringMatching(/^\.claude\/skills\/auto-issues\/SKILL\.md is 20001 characters /),
    ]);
    vi.mocked(run).mockImplementation(fakeGh({ pr, files, contents: sized(12000, 20000) }));
    expect(loadedBlockers(loadPr('9'), opts)).toEqual([]);
  });

  it('reads no file without a limit, and none the PR deletes', () => {
    const gone = { filename: '.claude/rules/old.md', status: 'removed' };
    vi.mocked(run).mockImplementation(
      fakeGh({ files: ['packages/db/CLAUDE.md', gone], contents: {} }),
    );
    expect(loadPr('9').pr.guides).toEqual([]);
  });
});
