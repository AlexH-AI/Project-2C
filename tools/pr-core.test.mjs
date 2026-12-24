/* global URL */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import * as prettier from 'prettier';
import { describe, expect, it } from 'vitest';
import { CODEMAP_PACKAGES } from './codemap-core.mjs';
import { filesOnDisk, scratchRepo } from './git-files.mjs';
import {
  CODEMAP_DOCS,
  CODE_DOCS,
  MAC_CHECK,
  TESTED_BASE,
  VERIFY_CHECK,
  alreadyDone,
  cleanupPlan,
  isDocsOnly,
  isNotesOnly,
  needsExe,
  needsMac,
  isReviewWorktree,
  longDecisions,
  mergeBlockers,
  mergeSteps,
  parseWorktrees,
  pipelineOf,
  requiredSecondLabel,
  riskLevel,
  sizeLimit,
  testedBaseOf,
  verifyRunId,
} from './pr-core.mjs';

// The entries of every `paths:` list in a workflow file, one array per list.
function pathsBlocks(yml) {
  const blocks = [];
  let current = null;
  for (const line of yml.split('\n')) {
    if (/^\s*paths:\s*$/.test(line)) blocks.push((current = []));
    else if (current && /^\s*- '/.test(line)) current.push(line.match(/- '(.*)'/)[1]);
    else current = null;
  }
  return blocks;
}

// A docs/ path of a file, any extension, in one string or split into string arguments: 'docs', 'a',
// 'b.md'.
const DOCS_PATH = /['"`](docs(?:\/[^'"`\s]*)?(?:['"`]\s*,\s*['"`][^'"`\s]*)*?\.\w+)['"`]/g;

// The calls that take a path from the root of the repo, where the tests run.
const FROM_ROOT = new Set(['join', 'resolve', 'readFileSync', 'readFile']);

/** The name of the call whose arguments hold `index` of `text`, past the calls nested before it. */
function callAround(text, index) {
  let depth = 0;
  for (let i = index - 1; i >= 0; i -= 1) {
    if (text[i] === ')') depth += 1;
    else if (text[i] === '(' && depth > 0) depth -= 1;
    else if (text[i] === '(') return /\w+$/.exec(text.slice(0, i))?.[0];
  }
  return undefined;
}

/**
 * The docs/ files the test `file` reads, of any type (R2-21, review #1398): by a path relative to
 * it (any import, a `new URL(…, import.meta.url)`), or by a path from the root (DOCS_PATH)
 * among the arguments of a FROM_ROOT call. Any other docs/… string is data, such as the files of a
 * PR in the tests of tools/.
 */
function docsRead(root, file, text) {
  const fromTest = [...text.matchAll(/['"`](\.\.?\/[^'"`\s]*?\.\w+)(?:\?[^'"`\s]*)?['"`]/g)].map(
    ([, ref]) => relative(root, join(dirname(join(root, file)), ref)).replaceAll('\\', '/'),
  );
  const fromRoot = [...text.matchAll(DOCS_PATH)]
    .filter(({ index }) => FROM_ROOT.has(callAround(text, index)))
    .map(([, path]) => posix.join(...path.split(/['"`]\s*,\s*['"`]/)));
  return [...fromTest, ...fromRoot].filter((path) => path.startsWith('docs/'));
}

/** The tests git has in the repo at `root`, as on disk (`filesOnDisk`). */
const testFiles = (root = fileURLToPath(new URL('..', import.meta.url))) =>
  filesOnDisk(root, ['*.test.*', '*.spec.*']);

const HEAD = 'abc1234def5678abc1234def5678abc1234def56';
const review = (verdict, sha = HEAD.slice(0, 7), level = 'risk:low') => ({
  authorAssociation: 'OWNER',
  body: `REVIEW: ${verdict}\n\nPR #9, head \`${sha}\`, mức \`${level}\`. Đầu vào: …`,
});
const green = [{ name: 'Verify', status: 'COMPLETED', conclusion: 'SUCCESS' }];
const exe = (over = {}) => ({
  name: 'Build portable exe',
  status: 'COMPLETED',
  conclusion: 'SUCCESS',
  ...over,
});
// A check of macos.yml on the head; GitHub lists every one of the same name (PR #1261: two
// skipped, one built).
const mac = (over = {}) => ({
  name: 'Build macOS app (Apple chip)',
  status: 'COMPLETED',
  conclusion: 'SUCCESS',
  ...over,
});
const needMac = (paths) =>
  `${paths} need the build-mac label: gh pr edit 9 --add-label build-mac (adding it builds the macOS app: no close / reopen needed).`;

// The main that CI merged the head with, as the Verify job notes it (DR6-57).
const TESTED = 'feed0000feed0000feed0000feed0000feed0000';

const pr = ({ files = [{ path: 'tools/a.mjs' }], ...over } = {}) => ({
  number: 9,
  state: 'OPEN',
  isDraft: false,
  baseRefName: 'main',
  headRefName: 'task/T-1-x',
  headRefOid: HEAD,
  labels: [{ name: 'type:task' }, { name: 'risk:low' }],
  comments: [review('PASS')],
  statusCheckRollup: green,
  files,
  changedFiles: files.length,
  ...over,
});
const ctx = (over = {}) => {
  const given = {
    owner: false,
    mode: 'squash',
    stacked: [],
    baseMerged: null,
    testedBase: TESTED,
    mainSince: [],
    ...over,
  };
  // Every commit main got since the tested base was read, unless the test says otherwise.
  return { mainTotal: given.mainSince.length, ...given };
};

describe('isDocsOnly', () => {
  it('is true when every file is under docs/ or a Markdown file', () => {
    expect(isDocsOnly(['docs/a/b.png', 'CLAUDE.md', 'packages/db/README.md'])).toBe(true);
  });

  it('treats a package CLAUDE.md as code: pnpm verify checks its size (DR-74, T-682)', () => {
    expect(CODEMAP_DOCS).toContain('packages/ai/CLAUDE.md');
    for (const path of CODEMAP_DOCS) expect(isDocsOnly(['docs/a.md', path])).toBe(false);
  });

  it('lists the CLAUDE.md of every package that tools/codemap.mjs checks', () => {
    expect(CODEMAP_DOCS).toEqual(CODEMAP_PACKAGES.map((pkg) => `${pkg}/CLAUDE.md`));
  });

  it('treats the G5 docs as code: unit tests compare code with them word for word (DR5-57)', () => {
    expect(isDocsOnly(['docs/design/phase-5-prompts.md'])).toBe(false);
    expect(isDocsOnly(['docs/design/phase-6-ai-tieng-anh.md'])).toBe(false);
    expect(isDocsOnly(['docs/golden/ai-eval.md'])).toBe(false);
    expect(isDocsOnly(['docs/reviews/x.md'])).toBe(true);
    expect(CODE_DOCS).toEqual(expect.arrayContaining(CODEMAP_DOCS));
  });

  it('treats ui2.css as code: a unit test compares its block B with tokens.css (review #1398)', () => {
    expect(isDocsOnly(['docs/design/mockups/ui2.css'])).toBe(false);
    expect(isDocsOnly(['docs/design/mockups/chuyen-dong.html'])).toBe(true);
  });

  it('treats ui2.js as code: the check of tools/notes-line-tags.test.mjs scans it (review #1513)', () => {
    expect(isDocsOnly(['docs/design/mockups/ui2.js'])).toBe(false);
  });

  it('lists every docs file that a test reads, and only files that exist (R2-21, review #1398)', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const tests = testFiles();
    const read = new Set(
      tests.flatMap((file) => docsRead(root, file, readFileSync(join(root, file), 'utf8'))),
    );
    expect([...read]).toContain('docs/design/phase-5-prompts.md');
    expect(CODE_DOCS).toEqual(expect.arrayContaining([...read]));
    for (const path of CODE_DOCS) expect(existsSync(join(root, path)), path).toBe(true);
  });

  it('lists the tests of a repo as on disk: a name outside ASCII as it is, no file deleted (review #1557)', () => {
    const repo = scratchRepo();
    try {
      expect(testFiles(repo)).toEqual(['e2e/ghi-chú.spec.ts']);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('sees a docs file read by a path from the test or from the root, not a path given as data', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const read = (text) => docsRead(root, 'tools/x.test.mjs', text);
    expect(read("import prompts from '../docs/design/phase-5-prompts.md?raw';")).toEqual([
      'docs/design/phase-5-prompts.md',
    ]);
    expect(read("readFileSync(new URL('../docs/golden/ai-eval.md', import.meta.url))")).toEqual([
      'docs/golden/ai-eval.md',
    ]);
    // From the root of the repo, where the tests run.
    expect(read("readFileSync(join(root, 'docs/golden/ai-eval.md'), 'utf8')")).toEqual([
      'docs/golden/ai-eval.md',
    ]);
    expect(read("await readFile(resolve(dirname(here), 'docs/golden/ai-eval.md'))")).toEqual([
      'docs/golden/ai-eval.md',
    ]);
    expect(read("readFileSync('docs/golden/ai-eval.md', 'utf8')")).toEqual([
      'docs/golden/ai-eval.md',
    ]);
    // After calls nested in the arguments, and split into segments.
    expect(
      read(
        "readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'docs/golden/ai-eval.md'))",
      ),
    ).toEqual(['docs/golden/ai-eval.md']);
    expect(read("readFileSync(join(root, 'docs', 'golden', 'ai-eval.md'), 'utf8')")).toEqual([
      'docs/golden/ai-eval.md',
    ]);
    // Any file under docs/, not only Markdown: the mockup stylesheet whose block B tokens.test.ts
    // compares with tokens.css (review #1398). Built at run time: this file is scanned too, and a
    // docs path written in a FROM_ROOT call here would count as one it reads.
    const sheet = ['docs/design/mockups', 'ui2.css'].join('/');
    expect(read(`readFileSync(join(root, '${sheet}'), 'utf8')`)).toEqual([sheet]);
    // A path from the test with any query after the extension, not only ?raw (review #1431): Vite
    // also takes ?inline, ?url and queries of several parts, such as ?worker&url.
    for (const query of ['', '?raw', '?inline', '?url', '?worker&url']) {
      expect(read(`import css from '../${sheet}${query}';`), query).toEqual([sheet]);
    }
    const tokens = 'packages/ui/scripts/tokens.test.ts';
    expect(docsRead(root, tokens, readFileSync(join(root, tokens), 'utf8'))).toEqual([sheet]);
    // The files of a PR or of a commit, as tools/ tests give them, even after a join(…) closed.
    expect(read("isDocsOnly(['docs/reviews/x.md']); const path = 'docs/metrics/x.md';")).toEqual(
      [],
    );
    expect(read("const dir = join(root, 'docs'); const path = 'docs/metrics/x.md';")).toEqual([]);
  });

  it('matches the paths filter of ci.yml, for PRs and for pushes to main', () => {
    const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
    expect(ci).not.toMatch(/paths-ignore/);
    const blocks = pathsBlocks(ci);
    expect(blocks).toHaveLength(2);
    for (const block of blocks) {
      expect(block.slice(0, 3)).toEqual(['**', '!docs/**', '!**/*.md']);
      expect(block.slice(3).sort()).toEqual([...CODE_DOCS].sort());
    }
  });

  it('pathsBlocks sees a doc missing from one block', () => {
    const block = (docs) => ['    paths:', "      - '**'", ...docs.map((d) => `      - '${d}'`)];
    const ci = [...block(['a.md', 'b.md']), '  push:', ...block(['a.md']), '  x:'].join('\n');
    expect(pathsBlocks(ci)).toEqual([
      ['**', 'a.md', 'b.md'],
      ['**', 'a.md'],
    ]);
  });

  it('is false as soon as one file is code', () => {
    expect(isDocsOnly(['docs/a.md', 'tools/a.mjs'])).toBe(false);
  });

  it('is false for an empty file list', () => {
    expect(isDocsOnly([])).toBe(false);
  });

  it('does not treat a docs-like name outside docs/ as docs', () => {
    // One path a call: with two, a rule broken for one of them still gives false (CLR6-F6).
    for (const path of [
      'apps/docs/x.ts',
      'apps/desktop/src/docs/x.ts',
      'README.mdx',
      'docsite/x.ts',
    ])
      expect(isDocsOnly([path]), path).toBe(false);
  });

  // A docs-only PR merges without CI, so pnpm verify must skip what CI skips, or main turns red
  // unseen (R2-12). CODE_DOCS are docs files: tests read them, prettier and eslint never check them.
  // Loading eslint.config.js takes seconds when the whole suite runs in parallel.
  it(
    'matches what pnpm verify skips: prettier and eslint ignore every docs-only file',
    { timeout: 60_000 },
    async () => {
      const root = fileURLToPath(new URL('..', import.meta.url));
      const ignorePath = fileURLToPath(new URL('../.prettierignore', import.meta.url));
      const eslint = new ESLint({ cwd: root });
      const files = ['docs/reviews/raw/x/probe.mjs', 'docs/reviews/x/data.json', 'docs/a.ts'];
      expect(isDocsOnly(files)).toBe(true);
      for (const file of files) {
        const info = await prettier.getFileInfo(`${root}${file}`, { ignorePath });
        expect({ file, prettier: info.ignored }).toEqual({ file, prettier: true });
        expect({ file, eslint: await eslint.isPathIgnored(file) }).toEqual({ file, eslint: true });
      }
      const code = `${root}tools/pr-core.mjs`;
      expect((await prettier.getFileInfo(code, { ignorePath })).ignored).toBe(false);
      expect(await eslint.isPathIgnored('tools/pr-core.mjs')).toBe(false);
    },
  );
});

describe('pnpm verify', () => {
  // ESLint reads no .gitignore. An e2e report left in the checkout (CI writes one, and so does
  // unpacking an e2e-report-* artifact) would fail the lint with its bundled files.
  it('lints none of the folders Playwright writes its report to', { timeout: 60_000 }, async () => {
    const eslint = new ESLint({ cwd: fileURLToPath(new URL('..', import.meta.url)) });
    for (const file of ['playwright-report/trace/assets/index.js', 'test-results/e2e/x.js']) {
      expect({ file, eslint: await eslint.isPathIgnored(file) }).toEqual({ file, eslint: true });
    }
  });

  // The full zod puts ≈ 62 KB back into the bundle, and nothing else in verify sees it (review
  // #830): dependency-cruiser lets every path of the package through. Only `zod/mini`, in every
  // static form, in a test of a package too, and in the app's .tsx.
  it('refuses any zod but zod/mini to the packages and the app', { timeout: 60_000 }, async () => {
    const eslint = new ESLint({ cwd: fileURLToPath(new URL('..', import.meta.url)) });
    // The no-restricted-imports messages of `code` as the file `filePath`, once it parses.
    const refusals = async (code, filePath) => {
      const { messages } = (await eslint.lintText(code, { filePath }))[0];
      expect(
        messages.filter((message) => message.fatal),
        code,
      ).toEqual([]);
      return messages
        .filter((message) => message.ruleId === 'no-restricted-imports')
        .map((message) => message.message);
    };
    for (const filePath of ['packages/ai/src/probe.test.ts', 'apps/desktop/src/probe.tsx']) {
      for (const code of [
        "import { z } from 'zod';",
        "import * as z from 'zod/v4';",
        "import type { z } from 'zod';",
        "import * as z from 'zod/v3';",
        "export { z } from 'zod';",
        "export * from 'zod/v4';",
        // zod/mini by another of its names: one name for it.
        "import * as z from 'zod/v4/mini';",
      ]) {
        expect(await refusals(code, filePath), `${filePath}: ${code}`).toEqual([
          expect.stringContaining('zod/mini'),
        ]);
      }
      for (const code of [
        "import * as z from 'zod/mini';",
        "import type * as z from 'zod/mini';",
      ]) {
        expect(await refusals(code, filePath), `${filePath}: ${code}`).toEqual([]);
      }
    }
  });
});

describe('riskLevel', () => {
  it('takes the PR label when the review keeps it', () => {
    expect(riskLevel([{ name: 'risk:low' }], { level: 'low' })).toBe('low');
  });

  it('takes the higher level when the review raised it', () => {
    expect(riskLevel([{ name: 'risk:low' }], { level: 'med' })).toBe('med');
  });

  it('never lowers the PR label', () => {
    expect(riskLevel([{ name: 'risk:high' }], { level: 'low' })).toBe('high');
  });

  it('is null when neither names a level', () => {
    expect(riskLevel([{ name: 'type:task' }], null)).toBeNull();
  });
});

describe('longDecisions: a decision of PROJECT-STATE is one line of 300 characters (M23)', () => {
  const long = `- 2026-12-23 · ${'ế'.repeat(286)}`;
  const text = (...decisions) =>
    [
      '# State',
      'x'.repeat(400),
      '## Current OWNER decisions',
      ...decisions,
      '### Where the rule in force lives',
      'y'.repeat(400),
      '## Notes',
    ].join('\n');
  /** The patch GitHub gives when the lines `from` to `to` (1-based) of `lines` were added. */
  const added = (lines, from, to) =>
    [
      `@@ -${from - 1},2 +${from - 1},${to - from + 3} @@ heading`,
      ` ${lines[from - 2]}`,
      '-an old line, taken out',
      ...lines.slice(from - 1, to).map((line) => `+${line}`),
      ` ${lines[to]}`,
      '\\ No newline at end of file',
    ].join('\n');

  it('names the lines a PR adds there over the limit, by characters, and no other line', () => {
    expect([...long]).toHaveLength(301);
    const lines = text(long.slice(0, -1), long, 'short').split('\n');
    expect(longDecisions({ patch: added(lines, 4, 6), text: lines.join('\n') })).toEqual([5]);
    // A long line already there, and long lines added above or below the decisions.
    expect(longDecisions({ patch: added(lines, 6, 6), text: lines.join('\r\n') })).toEqual([]);
    expect(longDecisions({ patch: added(lines, 2, 2), text: lines.join('\n') })).toEqual([]);
    expect(longDecisions({ patch: added(lines, 8, 8), text: lines.join('\n') })).toEqual([]);
  });

  it('cannot tell without the patch, or without the heading of the decisions', () => {
    expect(longDecisions({ patch: null, text: text() })).toBeNull();
    expect(longDecisions({ patch: '@@ -1 +1 @@\n+x', text: 'x' })).toBeNull();
  });

  it('blocks the merge, the Owner asking or not', () => {
    const lines = text(long).split('\n');
    const files = [{ path: 'docs/PROJECT-STATE.md' }];
    const at = (projectState) =>
      mergeBlockers(pr({ files, statusCheckRollup: [], projectState }), ctx({ owner: true }));
    expect(at({ patch: added(lines, 4, 4), text: lines.join('\n') })).toEqual([
      'docs/PROJECT-STATE.md line 4: a decision is one line of at most 300 characters (ADR-0001 M23), the story goes to the "Quyết định Owner" comment.',
    ]);
    expect(at({ patch: null, text: '' })).toEqual([
      'Could not read what the PR adds to the decisions of docs/PROJECT-STATE.md: check by hand.',
    ]);
    expect(at(undefined)).toEqual([]);
  });
});

describe('mergeBlockers: the files loaded on their own stay small (T-682, T-686)', () => {
  const at = (...guides) =>
    mergeBlockers(
      pr({ files: guides.map(({ path }) => ({ path })), statusCheckRollup: [], guides }),
      ctx({ owner: true }),
    );
  const long = (path, length) => ({ path, text: 'ế'.repeat(length) });

  it.each([
    ['CLAUDE.md', 12000],
    ['CLAUDE.local.md', 12000],
    ['.claude/CLAUDE.md', 12000],
    ['.claude/skills/review-pr/SKILL.md', 20000],
    ['.agents/skills/agy-issues/SKILL.md', 20000],
    ['.claude/rules/ci.md', 9000],
    ['.claude/rules/frontend/forms.md', 9000],
  ])('%s: blocks over %i characters at the head, the Owner asking or not', (path, max) => {
    expect(sizeLimit(path)).toBe(max);
    expect(at(long(path, max))).toEqual([]);
    expect(at(long(path, max + 1))).toEqual([
      `${path} is ${max + 1} characters at the head, at most ${max}: a rule of one area, role or rare case goes to its rules file, a skill's references/ or a doc, and this file points there (ADR-0001 M24, M25).`,
    ]);
  });

  it('names every file over its limit, and none a session opens only when told to', () => {
    expect(at(long('CLAUDE.md', 12001), long('.claude/rules/ci.md', 9001))).toHaveLength(2);
    for (const path of [
      'packages/db/CLAUDE.md',
      '.claude/skills/review-pr/references/pr-cua-pipeline.md',
      'docs/design/phase-5-prompts.md',
    ])
      expect(sizeLimit(path)).toBeNull();
  });

  it('asks nothing of a PR that leaves them alone', () => {
    expect(mergeBlockers(pr(), ctx({ owner: true }))).toEqual([]);
  });
});

describe('mergeBlockers', () => {
  it('passes a reviewed, green, low-risk PR', () => {
    expect(mergeBlockers(pr(), ctx())).toEqual([]);
  });

  it('stops when the PR is not open', () => {
    expect(mergeBlockers(pr({ state: 'MERGED' }), ctx())).toEqual([
      expect.stringMatching(/MERGED, not open/),
    ]);
  });

  it('stops on a draft', () => {
    expect(mergeBlockers(pr({ isDraft: true }), ctx())).toEqual([expect.stringMatching(/draft/)]);
  });

  it('stops without a REVIEW comment', () => {
    expect(mergeBlockers(pr({ comments: [{ body: 'LGTM' }] }), ctx())).toEqual([
      expect.stringMatching(/No REVIEW comment/),
    ]);
  });

  it('needs no REVIEW for a PR that only writes the review notes ledger (T-215)', () => {
    const files = [{ path: 'docs/state/review-notes.md' }];
    expect(mergeBlockers(pr({ files, comments: [], statusCheckRollup: [] }), ctx())).toEqual([]);
    expect(mergeBlockers(pr({ files, comments: [review('CHANGES', '1111111')] }), ctx())).toEqual(
      [],
    );
  });

  it('still needs a REVIEW when the notes PR touches any other file', () => {
    const files = [{ path: 'docs/state/review-notes.md' }, { path: 'docs/README.md' }];
    expect(mergeBlockers(pr({ files, comments: [], statusCheckRollup: [] }), ctx())).toEqual([
      expect.stringMatching(/No REVIEW comment/),
    ]);
  });

  it('still needs a REVIEW for another file under docs/state/ (DR6-64 P3)', () => {
    const files = [{ path: 'docs/state/review-notes.md' }, { path: 'docs/state/other.md' }];
    expect(isNotesOnly(files.map((f) => f.path))).toBe(false);
    expect(mergeBlockers(pr({ files, comments: [], statusCheckRollup: [] }), ctx())).toEqual([
      expect.stringMatching(/No REVIEW comment/),
    ]);
  });

  it('still needs risk:low (or --owner) for a notes PR', () => {
    const files = [{ path: 'docs/state/review-notes.md' }];
    expect(mergeBlockers(pr({ files, comments: [], labels: [] }), ctx())).toEqual([
      expect.stringMatching(/Risk is unknown/),
    ]);
  });

  it('stops when the latest REVIEW is CHANGES, even after an older PASS', () => {
    const comments = [review('PASS'), review('CHANGES')];
    expect(mergeBlockers(pr({ comments }), ctx())).toEqual([
      expect.stringMatching(/Latest REVIEW is CHANGES/),
    ]);
  });

  it('stops on a verdict that only says PASS further on (DR6-64 P5)', () => {
    const comments = [review('CHANGES — sửa 2 mục rồi mới PASS')];
    expect(mergeBlockers(pr({ comments }), ctx())).toEqual([
      'Latest REVIEW is CHANGES — sửa 2 mục rồi mới PASS, not PASS.',
    ]);
  });

  it('takes no SHA of fewer than 7 characters from a PASS (DR6-64 S3)', () => {
    for (const sha of [HEAD.slice(0, 6), 'a']) {
      expect(mergeBlockers(pr({ comments: [review('PASS', sha)] }), ctx()), sha).toEqual([
        expect.stringMatching(/names no head SHA/),
      ]);
    }
  });

  it('stops when the PASS names another SHA than the head (P-1)', () => {
    const comments = [review('PASS', '1111111')];
    expect(mergeBlockers(pr({ comments }), ctx())).toEqual([
      expect.stringMatching(/PASS is for 1111111 but head is abc1234/),
    ]);
  });

  it('ignores a REVIEW: PASS written by someone without write access', () => {
    const outsider = { ...review('PASS'), authorAssociation: 'NONE' };
    const comments = [review('CHANGES', '1111111'), outsider];
    expect(mergeBlockers(pr({ comments }), ctx())).toEqual([
      expect.stringMatching(/Latest REVIEW is CHANGES/),
    ]);
  });

  it('stops when the PASS names no SHA', () => {
    const comments = [{ authorAssociation: 'OWNER', body: 'REVIEW: PASS\n\nno sha here' }];
    expect(mergeBlockers(pr({ comments }), ctx())).toEqual([
      expect.stringMatching(/names no head SHA/),
    ]);
  });

  it('stops a code PR with a failing, pending or missing check', () => {
    const failed = [...green, { status: 'COMPLETED', conclusion: 'FAILURE' }];
    const pending = [...green, { status: 'IN_PROGRESS', conclusion: '' }];
    expect(mergeBlockers(pr({ statusCheckRollup: failed }), ctx())).toEqual([
      expect.stringMatching(/1 failed/),
    ]);
    expect(mergeBlockers(pr({ statusCheckRollup: pending }), ctx())).toEqual([
      expect.stringMatching(/1 pending/),
    ]);
    expect(mergeBlockers(pr({ statusCheckRollup: [] }), ctx())).toEqual([
      expect.stringMatching(/no CI check/),
    ]);
  });

  it('ignores skipped checks on a green code PR', () => {
    const rollup = [...green, { status: 'COMPLETED', conclusion: 'SKIPPED' }];
    expect(mergeBlockers(pr({ statusCheckRollup: rollup }), ctx())).toEqual([]);
  });

  it('stops a code PR whose check ended in an unlisted failure', () => {
    const rollup = [...green, exe({ conclusion: 'STARTUP_FAILURE' })];
    expect(mergeBlockers(pr({ statusCheckRollup: rollup }), ctx())).toEqual([
      expect.stringMatching(/1 failed/),
    ]);
  });

  it('with build-exe, waits for the exe check and refuses it skipped', () => {
    const labels = [{ name: 'risk:low' }, { name: 'build-exe' }];
    expect(mergeBlockers(pr({ labels }), ctx())).toEqual([
      expect.stringMatching(/build-exe.*no Build portable exe check/),
    ]);
    const skipped = [...green, exe({ conclusion: 'SKIPPED' })];
    expect(mergeBlockers(pr({ labels, statusCheckRollup: skipped }), ctx())).toEqual([
      expect.stringMatching(/Build portable exe was skipped.*close.*reopen/),
    ]);
    const built = [...green, exe()];
    expect(mergeBlockers(pr({ labels, statusCheckRollup: built }), ctx())).toEqual([]);
  });

  it('lets a docs-only PR through without CI', () => {
    const files = [{ path: 'docs/x.md' }, { path: 'CLAUDE.md' }];
    expect(mergeBlockers(pr({ files, statusCheckRollup: [] }), ctx())).toEqual([]);
  });

  it('stops a PR whose files need the exe build but that has no build-exe label (DR-09)', () => {
    const files = [{ path: 'tools/a.mjs' }, { path: 'pnpm-lock.yaml' }, { path: 'package.json' }];
    expect(mergeBlockers(pr({ files }), ctx())).toEqual([
      'pnpm-lock.yaml, package.json need the build-exe label: gh pr edit 9 --add-label build-exe, then gh pr close 9 + gh pr reopen 9 so CI builds it.',
      needMac('pnpm-lock.yaml, package.json'),
    ]);
    const labels = [{ name: 'risk:low' }, { name: 'build-exe' }, { name: 'build-mac' }];
    const built = [...green, exe(), mac()];
    expect(mergeBlockers(pr({ files, labels, statusCheckRollup: built }), ctx())).toEqual([]);
  });

  it('stops a PR whose files need the exe build until it has the build-mac label too (Mac-6)', () => {
    const labels = [{ name: 'risk:low' }, { name: 'build-exe' }];
    const built = [...green, exe()];
    for (const path of [
      'apps/desktop/src-tauri/src/storage.rs',
      'apps/desktop/src-tauri/Cargo.lock',
      'package.json',
      'pnpm-lock.yaml',
      'apps/desktop/vite.config.ts',
      'apps/desktop/src-tauri/tauri.conf.json',
    ]) {
      const files = [{ path: 'tools/a.mjs' }, { path }];
      expect(mergeBlockers(pr({ files, labels, statusCheckRollup: built }), ctx()), path).toEqual([
        needMac(path),
      ]);
    }
  });

  it('asks a PR that only changes macos.yml for build-mac, not build-exe (Mac-6)', () => {
    const files = [{ path: '.github/workflows/macos.yml' }];
    expect(mergeBlockers(pr({ files }), ctx())).toEqual([needMac('.github/workflows/macos.yml')]);
    const labels = [{ name: 'risk:low' }, { name: 'build-mac' }];
    const built = [...green, mac()];
    expect(mergeBlockers(pr({ files, labels, statusCheckRollup: built }), ctx())).toEqual([]);
  });

  it('with build-mac, waits for the macOS build of the head and refuses it only skipped', () => {
    const labels = [{ name: 'risk:low' }, { name: 'build-mac' }];
    const at = (...checks) =>
      mergeBlockers(pr({ labels, statusCheckRollup: [...green, ...checks] }), ctx());
    expect(at()).toEqual([
      'Label build-mac but no Build macOS app (Apple chip) check on head abc1234 yet.',
    ]);
    // Every push and every other label of a PR makes a run of macos.yml, skipped without build-mac.
    const skipped = mac({ conclusion: 'SKIPPED' });
    const rebuild =
      'Build macOS app (Apple chip) was only skipped on head abc1234: push again, or gh pr edit 9 --remove-label build-mac then gh pr edit 9 --add-label build-mac, so macos.yml builds it (gh pr close + gh pr reopen does not).';
    expect(at(skipped)).toEqual([rebuild]);
    expect(at(skipped, skipped)).toEqual([rebuild]);
    expect(at(skipped, mac(), skipped)).toEqual([]);
    // A build still running or red next to a skipped run: CI is not green, nothing to rebuild.
    expect(at(skipped, mac({ status: 'IN_PROGRESS', conclusion: '' }))).toEqual([
      expect.stringMatching(/^CI not green on head abc1234: 0 failed, 1 pending\.$/),
    ]);
    expect(at(skipped, mac({ conclusion: 'FAILURE' }))).toEqual([
      expect.stringMatching(/^CI not green on head abc1234: 1 failed, 0 pending\.$/),
    ]);
  });

  it('asks no build-mac of a PR whose files need no build, code or docs', () => {
    const app = [{ path: 'apps/desktop/src/App.tsx' }, { path: 'tools/a.mjs' }];
    expect(mergeBlockers(pr({ files: app }), ctx())).toEqual([]);
    const docs = [{ path: 'docs/x.md' }, { path: 'CLAUDE.md' }];
    expect(mergeBlockers(pr({ files: docs, statusCheckRollup: [] }), ctx())).toEqual([]);
  });

  it('stops a code PR when main got code since the main its CI tested (DR-80)', () => {
    const commit = (sha, ...files) => ({ sha, files });
    const mainSince = [commit('2222222bbbb', 'docs/x.md')];
    const at = () => mergeBlockers(pr(), ctx({ mainSince }));
    expect(at()).toEqual([]);

    mainSince.push(commit('3333333cccc', 'docs/y.md', 'apps/x.ts'));
    expect(at()).toEqual([
      'main got code since feed000, the main CI tested on head abc1234 (3333333): gh pr update-branch 9, wait for CI, then review the new head again (P-1).',
    ]);
    const docs = [{ path: 'docs/z.md' }];
    const docsOnly = ctx({ mainSince, testedBase: null });
    expect(mergeBlockers(pr({ files: docs, statusCheckRollup: [] }), docsOnly)).toEqual([]);
  });

  it('counts a commit main got with no file listed as code (CLR6-F6)', () => {
    // GitHub gives no files for a merge commit or an empty one: nothing says it is docs only.
    const mainSince = [{ sha: '4444444dddd', files: [] }];
    expect(mergeBlockers(pr(), ctx({ mainSince }))).toEqual([
      'main got code since feed000, the main CI tested on head abc1234 (4444444): gh pr update-branch 9, wait for CI, then review the new head again (P-1).',
    ]);
  });

  it('goes by the main CI tested, not the time it ran: a re-run keeps its old merge (DR6-57)', () => {
    // Pushed at 10:00, main got code at 10:05, CI re-run at 10:30 on the merge made at 10:00.
    const rollup = [{ ...green[0], startedAt: '2026-10-06T10:30:00Z' }];
    const mainSince = [{ sha: '3333333cccc', date: '2026-10-06T10:05:00Z', files: ['apps/x.ts'] }];
    expect(mergeBlockers(pr({ statusCheckRollup: rollup }), ctx({ mainSince }))).toEqual([
      expect.stringMatching(/^main got code since feed000, .* \(3333333\)/),
    ]);
  });

  it('stops a code PR until it read every commit main got since the tested main (DR6-85)', () => {
    // 251 commits: the oldest changes code, the 250 after it only the review notes ledger.
    const mainSince = Array.from({ length: 251 }, (_, i) => ({
      sha: `${String(i).padStart(7, '0')}cccc`,
      files: [i === 0 ? 'apps/x.ts' : 'docs/state/review-notes.md'],
    }));
    expect(mergeBlockers(pr(), ctx({ mainSince }))).toEqual([
      'main got code since feed000, the main CI tested on head abc1234 (0000000): gh pr update-branch 9, wait for CI, then review the new head again (P-1).',
    ]);
    // Without paging, GitHub lists the newest 250 commits of a comparison only.
    const newest = ctx({ mainSince: mainSince.slice(1), mainTotal: 251 });
    expect(mergeBlockers(pr(), newest)).toEqual([
      'Read 250 of the 251 commits main got since feed000, the main CI tested on head abc1234: gh pr update-branch 9, wait for CI, then review the new head again (P-1).',
    ]);
    // Both said at once: commits not read, and code among those read.
    const oldest = ctx({ mainSince: mainSince.slice(0, 250), mainTotal: 251 });
    expect(mergeBlockers(pr(), oldest)).toEqual([
      expect.stringMatching(/^Read 250 of the 251 commits main got since feed000, /),
      expect.stringMatching(/^main got code since feed000, .* \(0000000\): /),
    ]);
    // No count from GitHub is not taken as every commit read.
    for (const mainTotal of [null, undefined]) {
      expect(mergeBlockers(pr(), ctx({ mainTotal })), String(mainTotal)).toEqual([
        expect.stringMatching(/^Read 0 of the \? commits main got since feed000, /),
      ]);
    }
    const docs = [{ path: 'docs/z.md' }];
    expect(mergeBlockers(pr({ files: docs, statusCheckRollup: [] }), newest)).toEqual([]);
  });

  it('reads no tested main as unknown, and says so of an open PR only (#642)', () => {
    const mainSince = [{ sha: '3333333cccc', files: ['apps/x.ts'] }];
    expect(mergeBlockers(pr(), ctx({ testedBase: null, mainSince }))).toEqual([
      'CI on head abc1234 noted no tested main ("Tested base" of the Verify job): gh pr close 9 + gh pr reopen 9 so CI runs again.',
    ]);
    // pr-status reads no tested main for a PR that is no longer open: its state says it all.
    expect(mergeBlockers(pr({ state: 'MERGED' }), ctx({ testedBase: null }))).toEqual([
      'PR is MERGED, not open.',
    ]);
  });

  it('stops a green code PR whose CI noted no tested main (a run from before DR6-57)', () => {
    expect(mergeBlockers(pr(), ctx({ testedBase: null }))).toEqual([
      'CI on head abc1234 noted no tested main ("Tested base" of the Verify job): gh pr close 9 + gh pr reopen 9 so CI runs again.',
    ]);
    // Not green yet: that alone is said.
    const pending = [{ ...green[0], status: 'IN_PROGRESS', conclusion: '' }];
    expect(mergeBlockers(pr({ statusCheckRollup: pending }), ctx({ testedBase: null }))).toEqual([
      expect.stringMatching(/1 pending/),
    ]);
  });

  it('takes a PR it could not read every file of as code (DR6-57)', () => {
    // `gh pr view --json files` stops at 100: here the 101st file would be code.
    const files = Array.from({ length: 100 }, (_, i) => ({ path: `docs/img/${i}.png` }));
    expect(mergeBlockers(pr({ files, changedFiles: 101, statusCheckRollup: [] }), ctx())).toEqual([
      'Read 100 of the 101 files of the PR: check them by hand.',
      'Code PR with no CI check on head abc1234.',
    ]);
    const notes = [{ path: 'docs/state/review-notes.md' }];
    const notesPr = pr({ files: notes, changedFiles: 2, comments: [], statusCheckRollup: [] });
    expect(mergeBlockers(notesPr, ctx())).toEqual([
      expect.stringMatching(/Read 1 of the 2 files/),
      expect.stringMatching(/No REVIEW comment/),
      expect.stringMatching(/no CI check/),
    ]);
    // A renamed file is one file read, though its two names are two paths (DR6-155).
    const renamed = [{ path: 'docs/b.md', previousPath: 'docs/a.md' }];
    const renamedPr = pr({ files: renamed, changedFiles: 2, statusCheckRollup: [] });
    expect(mergeBlockers(renamedPr, ctx())).toEqual([
      'Read 1 of the 2 files of the PR: check them by hand.',
      'Code PR with no CI check on head abc1234.',
    ]);
  });

  it('takes a file the PR renamed under both its names, as one file the PR changed', () => {
    // Code renamed to docs/ is still code; Rust renamed away still needs the exe build.
    const rust = [{ path: 'docs/x.md', previousPath: 'apps/desktop/src-tauri/src/x.rs' }];
    expect(mergeBlockers(pr({ files: rust, statusCheckRollup: [] }), ctx())).toEqual([
      'Code PR with no CI check on head abc1234.',
      'apps/desktop/src-tauri/src/x.rs need the build-exe label: gh pr edit 9 --add-label build-exe, then gh pr close 9 + gh pr reopen 9 so CI builds it.',
      needMac('apps/desktop/src-tauri/src/x.rs'),
    ]);
    const docs = [{ path: 'docs/b.md', previousPath: 'docs/a.md' }];
    expect(mergeBlockers(pr({ files: docs, statusCheckRollup: [] }), ctx())).toEqual([]);
    // Another file of docs/state/ renamed to the ledger: the PR writes more than the ledger.
    const notes = [{ path: 'docs/state/review-notes.md', previousPath: 'docs/state/old.md' }];
    expect(mergeBlockers(pr({ files: notes, comments: [], statusCheckRollup: [] }), ctx())).toEqual(
      ['No REVIEW comment yet: review it in a clean session (review-pr).'],
    );
  });

  it('stops a med PR unless the Owner said to merge', () => {
    const labels = [{ name: 'risk:med' }];
    const comments = [review('PASS', HEAD.slice(0, 7), 'med')];
    expect(mergeBlockers(pr({ labels, comments }), ctx())).toEqual([
      expect.stringMatching(/Risk is med.*--owner/),
    ]);
    expect(mergeBlockers(pr({ labels, comments }), ctx({ owner: true }))).toEqual([]);
  });

  it('stops a low PR that the review raised to med', () => {
    const comments = [review('PASS', HEAD.slice(0, 7), 'med')];
    expect(mergeBlockers(pr({ comments }), ctx())).toEqual([expect.stringMatching(/Risk is med/)]);
  });

  it('stops when no risk level is known', () => {
    const comments = [
      { authorAssociation: 'OWNER', body: `REVIEW: PASS\n\nhead \`${HEAD.slice(0, 7)}\`` },
    ];
    expect(mergeBlockers(pr({ labels: [], comments }), ctx())).toEqual([
      expect.stringMatching(/Risk is unknown/),
    ]);
  });

  it('stops when the base is another branch that is not merged yet', () => {
    const blockers = mergeBlockers(pr({ baseRefName: 'task/T-0-a' }), ctx({ baseMerged: false }));
    expect(blockers).toEqual([expect.stringMatching(/Base task\/T-0-a is not merged yet/)]);
  });

  it('stops when the base branch is merged but the PR still targets it', () => {
    const blockers = mergeBlockers(pr({ baseRefName: 'task/T-0-a' }), ctx({ baseMerged: true }));
    expect(blockers).toEqual([expect.stringMatching(/--base main.*close.*reopen/)]);
  });

  it('asks for --merge when another PR is stacked on this branch', () => {
    expect(mergeBlockers(pr(), ctx({ stacked: [12] }))).toEqual([
      expect.stringMatching(/#12 is stacked.*--merge/),
    ]);
    expect(mergeBlockers(pr(), ctx({ stacked: [12], mode: 'merge' }))).toEqual([]);
  });

  it('lists every reason at once', () => {
    const blockers = mergeBlockers(pr({ isDraft: true, statusCheckRollup: [] }), ctx());
    expect(blockers).toHaveLength(2);
  });
});

describe('mergeBlockers: the second review of a PR of the pipelines (ADR-0001 M17, M20, M22)', () => {
  const SESSION = 'Phiên code: coding-ses1 (auto-issues)';
  const PIPELINE = `Closes #1\n\n## Thay đổi\n\n…\n\n${SESSION}\n`;
  const pass = (neon) => ({
    authorAssociation: 'OWNER',
    body: `REVIEW: PASS\n\nPR #9, head \`abc1234\`, mức \`risk:low\`.${neon ? `\n${neon}` : ''}\n\n## Spec\n…`,
  });
  const PENDING = 'Neon: chưa có báo cáo cho `abc1234`.';
  const CHECKED = 'Neon: đã kiểm REVIEW-NEON `abc1234` (link), thêm 2 mục, 1 mục sai.';
  const report = (findings, sha = 'abc1234') => ({
    authorAssociation: 'OWNER',
    url: 'https://github.com/o/r/pull/9#issuecomment-1',
    body: `REVIEW-NEON: CHANGES\nPR #9, head \`${sha}\`. Phát hiện: ${findings} (Neon xếp chặn: 1). Thư mục: x.\n\n…`,
  });
  const NOT_CHECKED = 'REVIEW chưa qua bước kiểm của người review thứ hai (ADR-0001 M17, M20, M22)';
  const NONE = `${NOT_CHECKED}: chưa có báo cáo REVIEW-NEON hay REVIEW-GPT của head abc1234.`;

  it('stops a PASS of the head whose Neon report was not checked, naming the report', () => {
    expect(
      mergeBlockers(pr({ body: PIPELINE, comments: [pass(PENDING), report(3)] }), ctx()),
    ).toEqual([
      `${NOT_CHECKED}: REVIEW-NEON của head abc1234 có 3 phát hiện, chưa có REVIEW nào ghi "Neon: đã kiểm REVIEW-NEON \`abc1234\`".`,
    ]);
    for (const comments of [[pass(PENDING)], [pass(null)], [pass(PENDING), report(0, '1111111')]]) {
      expect(mergeBlockers(pr({ body: PIPELINE, comments }), ctx())).toEqual([NONE]);
    }
    // "đã kiểm" with no report of the head: fails closed.
    expect(mergeBlockers(pr({ body: PIPELINE, comments: [pass(CHECKED)] }), ctx())).toEqual([NONE]);
  });

  it('says why a REVIEW that wrote "đã kiểm" is not final (T-557, Owner G1)', () => {
    const other = 'Neon: đã kiểm REVIEW-NEON `1111111` (link), thêm 2 mục, 1 mục sai.';
    for (const comments of [
      [pass(CHECKED), report(3)],
      [report(3), pass(other)],
    ]) {
      expect(mergeBlockers(pr({ body: PIPELINE, comments }), ctx())).toEqual([
        `${NOT_CHECKED}: REVIEW-NEON của head abc1234 có 3 phát hiện; REVIEW mới nhất ghi "Neon: đã kiểm" nhưng đăng trước báo cáo đó, hay không nêu đúng "Neon: đã kiểm REVIEW-NEON \`abc1234\`".`,
      ]);
    }
  });

  it('lets the final REVIEW through: report checked, or no finding in it', () => {
    for (const comments of [
      [report(3), pass(CHECKED)],
      [pass(PENDING), report(3), pass(CHECKED)],
      [pass(PENDING), report(0)],
    ]) {
      expect(mergeBlockers(pr({ body: PIPELINE, comments }), ctx())).toEqual([]);
    }
  });

  const G_PENDING = 'GPT: chưa có báo cáo cho `abc1234`.';
  const G_CHECKED = 'GPT: đã kiểm REVIEW-GPT `abc1234` (link), thêm 1 mục, 0 mục sai.';
  const gptReport = (
    findings,
    { url = 'https://github.com/o/r/pull/9#issuecomment-2', model = 'gpt-6.2-sol, mức xhigh' } = {},
  ) => ({
    authorAssociation: 'OWNER',
    url,
    body: `REVIEW-GPT: CHANGES\nPR #9, head \`abc1234\`. Phát hiện: ${findings} (GPT xếp chặn: 1). Thư mục: x.\nModel: ${model} (theo log phiên)\n\n…`,
  });

  describe('with GPT as the second reviewer (ADR-0001 M20, T-579)', () => {
    const gpt = (findings) => gptReport(findings);
    const blocks = (comments) => mergeBlockers(pr({ body: PIPELINE, comments }), ctx());

    it('stops a PASS "GPT: chưa có báo cáo" when REVIEW-GPT of the head has findings', () => {
      expect(blocks([pass(G_PENDING), gpt(3)])).toEqual([
        `${NOT_CHECKED}: REVIEW-GPT của head abc1234 có 3 phát hiện, chưa có REVIEW nào ghi "GPT: đã kiểm REVIEW-GPT \`abc1234\`".`,
      ]);
      expect(blocks([pass(G_PENDING)])).toEqual([NONE]);
    });

    it('lets a PASS "GPT: đã kiểm" posted after the report through', () => {
      expect(blocks([pass(G_PENDING), gpt(3), pass(G_CHECKED)])).toEqual([]);
      expect(blocks([gpt(3), pass(G_CHECKED)])).toEqual([]);
    });

    it('stops a PASS "Neon: đã kiểm" when the report of the head is REVIEW-GPT', () => {
      expect(blocks([gpt(3), pass(CHECKED)])).toEqual([
        `${NOT_CHECKED}: REVIEW-GPT của head abc1234 có 3 phát hiện; REVIEW mới nhất ghi "Neon: đã kiểm" nhưng đăng trước báo cáo đó, hay không nêu đúng "GPT: đã kiểm REVIEW-GPT \`abc1234\`".`,
      ]);
      expect(blocks([report(3), pass(G_CHECKED)])).toEqual([
        `${NOT_CHECKED}: REVIEW-NEON của head abc1234 có 3 phát hiện; REVIEW mới nhất ghi "GPT: đã kiểm" nhưng đăng trước báo cáo đó, hay không nêu đúng "Neon: đã kiểm REVIEW-NEON \`abc1234\`".`,
      ]);
    });

    it('switched midway: PASS "Neon: chưa có báo cáo", then REVIEW-GPT of the head', () => {
      expect(blocks([pass(PENDING), gpt(0)])).toEqual([]);
      expect(blocks([pass(PENDING), gpt(2)])).toEqual([
        `${NOT_CHECKED}: REVIEW-GPT của head abc1234 có 2 phát hiện, chưa có REVIEW nào ghi "GPT: đã kiểm REVIEW-GPT \`abc1234\`".`,
      ]);
    });

    it('changes nothing for a PR outside the pipeline, nor for a docs-only one', () => {
      expect(
        mergeBlockers(pr({ body: 'Closes #1', comments: [pass(G_PENDING), gpt(3)] }), ctx()),
      ).toEqual([]);
      const files = [{ path: 'docs/design/x.md' }];
      expect(
        mergeBlockers(
          pr({ files, body: PIPELINE, comments: [pass(G_PENDING), gpt(3)], statusCheckRollup: [] }),
          ctx(),
        ),
      ).toEqual([]);
    });
  });

  describe('with agy-issues PRs (ADR-0001 M22, T-657, T-658)', () => {
    const AGY = 'Phiên code: coding-agy (agy-issues)';
    const AGY_BODY = `Closes #1\n\n## Thay đổi\n\n…\n\n${AGY}\n`;
    const NONE_GPT = `${NOT_CHECKED}: chưa có báo cáo REVIEW-GPT của head abc1234.`;
    const gpt = (findings) =>
      gptReport(findings, {
        url: 'https://github.com/o/r/pull/9#issuecomment-3',
        model: 'gpt-6.3-astra, mức medium',
      });
    const blocks = (comments, body = AGY_BODY, over = {}) =>
      mergeBlockers(pr({ body, comments, ...over }), ctx());

    it('tells the pipeline kind and required second-reviewer label', () => {
      expect(pipelineOf(PIPELINE)).toBe('auto');
      expect(requiredSecondLabel(PIPELINE)).toBeUndefined();
      expect(pipelineOf(AGY_BODY)).toBe('agy');
      expect(requiredSecondLabel(AGY_BODY)).toBe('REVIEW-GPT');
      expect(pipelineOf(`\`\`\`text\n${AGY}\n\`\`\``)).toBeNull();
      expect(pipelineOf('Phiên code: coding-agy (other-issues)')).toBeNull();
      expect(requiredSecondLabel('Closes #1')).toBeUndefined();
    });

    it('blocks an agy-issues code PR until REVIEW-GPT of the head is final', () => {
      expect(blocks([pass(G_PENDING)])).toEqual([NONE_GPT]);
      expect(blocks([pass(G_PENDING), gpt(2)])).toEqual([
        `${NOT_CHECKED}: REVIEW-GPT của head abc1234 có 2 phát hiện, chưa có REVIEW nào ghi "GPT: đã kiểm REVIEW-GPT \`abc1234\`".`,
      ]);
      expect(blocks([gpt(2), pass(CHECKED)])).toEqual([
        `${NOT_CHECKED}: REVIEW-GPT của head abc1234 có 2 phát hiện; REVIEW mới nhất ghi "Neon: đã kiểm" nhưng đăng trước báo cáo đó, hay không nêu đúng "GPT: đã kiểm REVIEW-GPT \`abc1234\`".`,
      ]);
      // REVIEW-NEON never satisfies an agy-issues PR, even with 0 findings or checked.
      expect(blocks([pass(G_PENDING), report(0)])).toEqual([NONE_GPT]);
      expect(blocks([report(1), pass(CHECKED)])).toEqual([NONE_GPT]);
      expect(blocks([pass(G_PENDING), gpt(2), report(0)])).toEqual([
        `${NOT_CHECKED}: REVIEW-GPT của head abc1234 có 2 phát hiện, chưa có REVIEW nào ghi "GPT: đã kiểm REVIEW-GPT \`abc1234\`".`,
      ]);
      const again = {
        authorAssociation: 'OWNER',
        body: 'XIN XEM LẠI: head `abc1234` (agy-issues). Thân PR đã sửa.',
      };
      expect(blocks([gpt(1), pass(G_CHECKED), again])).toEqual([
        `${NOT_CHECKED}: XIN XEM LẠI cho head abc1234 sau REVIEW mới nhất, review lại ở phiên sạch.`,
      ]);
    });

    it('lets through checked, zero-finding, docs-only, and quoted agy-issues lines', () => {
      expect(blocks([pass(G_PENDING), gpt(2), pass(G_CHECKED)])).toEqual([]);
      expect(blocks([pass(G_PENDING), gpt(0)])).toEqual([]);
      expect(
        blocks([pass(G_PENDING), gpt(2)], AGY_BODY, {
          files: [{ path: 'docs/design/x.md' }],
          statusCheckRollup: [],
        }),
      ).toEqual([]);
      expect(blocks([pass(G_PENDING)], `\`\`\`text\n${AGY}\n\`\`\``)).toEqual([]);
      expect(blocks([pass(G_PENDING)], 'Phiên code: coding-agy (other-issues)')).toEqual([]);
    });
  });

  it('stops a PASS followed by a XIN XEM LẠI of the head', () => {
    const again = {
      authorAssociation: 'OWNER',
      body: 'XIN XEM LẠI: head `abc1234` (auto-issues). Thân PR đã sửa.',
    };
    expect(
      mergeBlockers(pr({ body: PIPELINE, comments: [report(1), pass(CHECKED), again] }), ctx()),
    ).toEqual([
      `${NOT_CHECKED}: XIN XEM LẠI cho head abc1234 sau REVIEW mới nhất, review lại ở phiên sạch.`,
    ]);
  });

  it('changes nothing for a PR outside the pipeline', () => {
    for (const body of [
      undefined,
      '',
      'Closes #1',
      // The line quoted, not the PR's own.
      'Thân PR của pipeline có dòng `Phiên code: coding-ses1 (auto-issues)`.',
      `> ${SESSION}`,
      'Phiên code: coding-ses1',
    ]) {
      expect(
        mergeBlockers(pr({ body, comments: [pass(PENDING), report(3)] }), ctx()),
        body,
      ).toEqual([]);
    }
  });

  it('reads the line however the body was written', () => {
    for (const body of [
      `Closes #1\r\n\r\n${SESSION}\r\n`,
      SESSION.normalize('NFD'),
      `${SESSION}  `,
    ]) {
      expect(
        mergeBlockers(pr({ body, comments: [pass(PENDING), report(3)] }), ctx()),
        JSON.stringify(body),
      ).toEqual([expect.stringContaining(NOT_CHECKED)]);
    }
  });

  it('reads the line as a list item, in bold or with a full stop (T-557)', () => {
    for (const line of [
      `- ${SESSION}`,
      `* ${SESSION}`,
      '**Phiên code:** coding-ses1 (auto-issues)',
      `**${SESSION}**`,
      `${SESSION}.`,
      `- **Phiên code:** coding-ses1 (auto-issues).`,
      // The full stop inside the bold, a numbered item (review of PR #1675).
      `**${SESSION}.**`,
      `1. ${SESSION}`,
      `2) ${SESSION}`,
    ]) {
      const body = `Closes #1\n\n${line}\n`;
      expect(
        mergeBlockers(pr({ body, comments: [pass(PENDING), report(3)] }), ctx()),
        line,
      ).toEqual([expect.stringContaining(NOT_CHECKED)]);
    }
  });

  it('takes no line inside a fence: the body only quotes it (T-557)', () => {
    for (const body of [
      `Closes #1\n\n\`\`\`text\n${SESSION}\n\`\`\`\n`,
      `Closes #1\n\n~~~\n${SESSION}\n~~~\n`,
      // A fence set in under a list item, the line at the margin inside it.
      `- dòng của pipeline:\n  \`\`\`\n${SESSION}\n  \`\`\`\n`,
      `\`\`\`\`markdown\n\`\`\`\n${SESSION}\n\`\`\`\n\`\`\`\`\n`,
    ]) {
      expect(
        mergeBlockers(pr({ body, comments: [pass(PENDING), report(3)] }), ctx()),
        body,
      ).toEqual([]);
    }
    // The line of its own after the fence still counts.
    const after = `\`\`\`text\nx\n\`\`\`\n\n${SESSION}\n`;
    expect(mergeBlockers(pr({ body: after, comments: [pass(PENDING), report(3)] }), ctx())).toEqual(
      [expect.stringContaining(NOT_CHECKED)],
    );
  });

  it('reads the line under a fence never closed: missing the PR skips the Neon check (review of PR #1675)', () => {
    for (const fence of ['```text\nx', '````text\nx\n```']) {
      const body = `Closes #1\n\n${fence}\n\n${SESSION}\n`;
      expect(
        mergeBlockers(pr({ body, comments: [pass(PENDING), report(3)] }), ctx()),
        body,
      ).toEqual([expect.stringContaining(NOT_CHECKED)]);
    }
  });

  it('asks no Neon report of a docs-only PR of the pipeline (M17 scope)', () => {
    const files = [{ path: 'docs/design/x.md' }];
    for (const neon of [null, 'Neon: không áp dụng (PR chỉ docs).']) {
      expect(
        mergeBlockers(
          pr({ files, body: PIPELINE, comments: [pass(neon)], statusCheckRollup: [] }),
          ctx(),
        ),
      ).toEqual([]);
    }
    // A file under docs/ that CI takes for code is code: Neon reviews it.
    expect(
      mergeBlockers(
        pr({ files: [{ path: CODE_DOCS[0] }], body: PIPELINE, comments: [pass(null)] }),
        ctx(),
      ),
    ).toEqual([NONE]);
  });

  it('says only what blocks first: a REVIEW that is not a PASS of the head', () => {
    const changes = {
      authorAssociation: 'OWNER',
      body: 'REVIEW: CHANGES\n\nPR #9, head `abc1234`, mức `risk:low`.',
    };
    expect(mergeBlockers(pr({ body: PIPELINE, comments: [changes] }), ctx())).toEqual([
      'Latest REVIEW is CHANGES, not PASS.',
    ]);
  });
});

describe('needsExe', () => {
  it('is true for Rust, toolchain, dependencies and build configuration', () => {
    for (const path of [
      'apps/desktop/src-tauri/src/storage.rs',
      'apps/desktop/src-tauri/tauri.conf.json',
      'apps/desktop/src-tauri/Cargo.toml',
      'apps/desktop/src-tauri/Cargo.lock',
      'rust-toolchain.toml',
      'package.json',
      'packages/db/package.json',
      'pnpm-lock.yaml',
      'apps/desktop/vite.config.ts',
      'vite.config.mjs',
    ])
      expect(needsExe(path), path).toBe(true);
  });

  it('is false for app code, tests, docs and look-alike names', () => {
    for (const path of [
      'apps/desktop/src/App.tsx',
      'packages/db/src/schema.ts',
      'docs/x.md',
      'package.json.bak',
      'apps/desktop/vitest.config.ts',
      '.github/workflows/ci.yml',
      'docs/Cargo.toml.md',
      'MyCargo.toml',
      'tauri.conf.json.bak',
    ])
      expect(needsExe(path), path).toBe(false);
  });

  // Today every Cargo file and tauri.conf.json sits in src-tauri/, which the first rule takes: these
  // keep the label for a crate or a Tauri config anywhere else (CLR6-F6).
  it('is true for Cargo files and the Tauri config outside src-tauri/ too', () => {
    for (const path of [
      'Cargo.toml',
      'Cargo.lock',
      'crates/x/Cargo.toml',
      'tauri.conf.json',
      'x/tauri.conf.json',
    ])
      expect(needsExe(path), path).toBe(true);
  });
});

describe('needsMac', () => {
  it('is true wherever the exe build is, and for the macOS workflow itself (ADR-0019 §8)', () => {
    for (const path of [
      'apps/desktop/src-tauri/src/storage.rs',
      'apps/desktop/src-tauri/tauri.macos.conf.json',
      'apps/desktop/src-tauri/Cargo.toml',
      'Cargo.lock',
      'rust-toolchain.toml',
      'package.json',
      'packages/db/package.json',
      'pnpm-lock.yaml',
      'apps/desktop/vite.config.ts',
      'x/tauri.conf.json',
    ]) {
      expect(needsExe(path), path).toBe(true);
      expect(needsMac(path), path).toBe(true);
    }
    expect(needsMac('.github/workflows/macos.yml')).toBe(true);
    expect(needsExe('.github/workflows/macos.yml')).toBe(false);
  });

  it('is false for app code, other workflows, docs and look-alike names', () => {
    for (const path of [
      'apps/desktop/src/App.tsx',
      'tools/pr-core.mjs',
      '.github/workflows/ci.yml',
      '.github/workflows/macos.yml.bak',
      '.github/workflows/old-macos.yml',
      'docs/macos.yml',
      'docs/x.md',
    ])
      expect(needsMac(path), path).toBe(false);
  });
});

describe('the macOS build (Mac-6)', () => {
  const yml = readFileSync(new URL('../.github/workflows/macos.yml', import.meta.url), 'utf8');

  it('is the job of macos.yml that the merge rules wait for', () => {
    expect(yml.match(/^ {2}build-mac:\n {4}name: (.+)$/m)?.[1]).toBe(MAC_CHECK);
  });

  it('runs again on a push or on adding the label, not on a reopen, as the blockers say', () => {
    expect(yml).toMatch(/^ {4}types: \[synchronize, labeled\]$/m);
  });
});

describe('the main CI tested (DR6-57)', () => {
  it('is noted by the Verify job of ci.yml under the title the merge rules read', () => {
    const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
    expect(ci).toContain(`    name: ${VERIFY_CHECK}\n`);
    expect(ci).toContain(`::notice title=${TESTED_BASE}::`);
  });

  it('is read from the notice of the Verify run, null without a whole SHA', () => {
    const notice = (message, title = TESTED_BASE) => ({
      annotation_level: 'notice',
      title,
      message,
    });
    expect(testedBaseOf([notice('x', 'Other'), notice(`${TESTED}\n`)])).toBe(TESTED);
    for (const annotations of [
      [],
      [notice(TESTED, 'Other')],
      [notice(TESTED.slice(0, 39))],
      [notice(`${TESTED} x`)],
      [notice(TESTED.toUpperCase())],
    ]) {
      expect(testedBaseOf(annotations)).toBeNull();
    }
  });

  it('comes from the Verify check of the head, by the job id in its link', () => {
    const verify = {
      name: VERIFY_CHECK,
      detailsUrl: 'https://github.com/o/r/actions/runs/38919487089/job/117035397422',
    };
    expect(verifyRunId([exe({ detailsUrl: 'https://x/job/1' }), verify])).toBe('117035397422');
    expect(verifyRunId([exe()])).toBeNull();
    expect(verifyRunId([{ name: VERIFY_CHECK }])).toBeNull();
  });
});

const PORCELAIN = [
  'worktree C:/workspace/Project-2C',
  'HEAD 1111111111111111111111111111111111111111',
  'branch refs/heads/task/T-1-x',
  '',
  'worktree C:/workspace/Project-2C-review',
  'HEAD 2222222222222222222222222222222222222222',
  'detached',
  '',
  'worktree C:/workspace/Project-2C-review-2',
  'HEAD 3333333333333333333333333333333333333333',
  'branch refs/heads/main',
  '',
  'worktree C:/workspace/2C-T-1',
  'HEAD 4444444444444444444444444444444444444444',
  'branch refs/heads/task/T-2-y',
  '',
].join('\n');

describe('mergeSteps', () => {
  const merge = ['gh', 'pr', 'merge', '9', '--squash', '--match-head-commit', HEAD];
  const fetch = ['git', 'fetch', 'origin', '--prune'];
  const argv = (steps) => steps.map((s) => [s.cmd, ...s.args]);

  it('merges pinned to the head, then fetches', () => {
    expect(argv(mergeSteps(pr(), ctx()))).toEqual([merge, fetch]);
    expect(argv(mergeSteps(pr(), ctx({ mode: 'merge' })))[0]).toContain('--merge');
  });

  it('leaves a note on the PR when the Owner said merge (P-1: mergedBy is always the shared account)', () => {
    expect(argv(mergeSteps(pr(), ctx({ owner: true })))).toEqual([
      merge,
      [
        'gh',
        'pr',
        'comment',
        '9',
        '--body',
        'Merged on Owner request (merge-pr --owner), head `abc1234`.',
      ],
      fetch,
    ]);
  });
});

describe('parseWorktrees', () => {
  it('reads path, head and branch (null when detached), main checkout first', () => {
    expect(parseWorktrees(PORCELAIN)).toEqual([
      { path: 'C:/workspace/Project-2C', head: '1'.repeat(40), branch: 'task/T-1-x' },
      { path: 'C:/workspace/Project-2C-review', head: '2'.repeat(40), branch: null },
      { path: 'C:/workspace/Project-2C-review-2', head: '3'.repeat(40), branch: 'main' },
      { path: 'C:/workspace/2C-T-1', head: '4'.repeat(40), branch: 'task/T-2-y' },
    ]);
  });

  it('accepts CRLF output', () => {
    expect(parseWorktrees(PORCELAIN.replace(/\n/g, '\r\n'))).toHaveLength(4);
  });
});

describe('isReviewWorktree', () => {
  it('matches Project-2C-review and Project-2C-review-N only', () => {
    expect(isReviewWorktree('C:/workspace/Project-2C-review')).toBe(true);
    expect(isReviewWorktree('C:\\workspace\\Project-2C-review-2')).toBe(true);
    expect(isReviewWorktree('C:/workspace/Project-2C')).toBe(false);
    expect(isReviewWorktree('C:/workspace/review-notes')).toBe(false);
    expect(isReviewWorktree('C:/workspace/Project-2C-review-old')).toBe(false);
    expect(isReviewWorktree('C:/workspace/Project-2C-review/task-1')).toBe(false);
  });
});

const describeSteps = (plan) => plan.steps.map((s) => `${s.cwd}: ${s.cmd} ${s.args.join(' ')}`);
const MAIN = 'C:/workspace/Project-2C';
const REVIEW2 = 'C:/workspace/Project-2C-review-2';
const wt = (path, branch) => ({ path, head: HEAD, branch });

const state = (over = {}) => ({
  branch: 'task/T-1-x',
  worktrees: [wt(MAIN, 'task/T-1-x'), wt('C:/workspace/Project-2C-review', null)],
  dirty: new Set(),
  stacked: [],
  merged: HEAD,
  remoteHead: HEAD,
  localHead: HEAD,
  ...over,
});

describe('cleanupPlan', () => {
  it('deletes the remote branch, moves the main checkout to main, deletes the local branch', () => {
    const plan = cleanupPlan(state());
    expect(describeSteps(plan)).toEqual([
      `${MAIN}: git push origin --delete task/T-1-x`,
      `${MAIN}: git switch main`,
      `${MAIN}: git merge --ff-only origin/main`,
      `${MAIN}: git branch -D task/T-1-x`,
    ]);
    expect(plan.problems).toEqual([]);
  });

  it('skips what is already gone', () => {
    const plan = cleanupPlan(
      state({ worktrees: [wt(MAIN, 'main')], remoteHead: null, localHead: null }),
    );
    expect(describeSteps(plan)).toEqual([`${MAIN}: git merge --ff-only origin/main`]);
  });

  it('leaves a main checkout on another branch alone', () => {
    const plan = cleanupPlan(state({ worktrees: [wt(MAIN, 'task/T-9-z')], remoteHead: null }));
    expect(describeSteps(plan)).toEqual([`${MAIN}: git branch -D task/T-1-x`]);
  });

  it('does not fast-forward a main checkout on main with uncommitted changes (CLR6-F6)', () => {
    const plan = cleanupPlan(
      state({ worktrees: [wt(MAIN, 'main')], dirty: new Set([MAIN]), remoteHead: null }),
    );
    expect(describeSteps(plan)).toEqual([`${MAIN}: git branch -D task/T-1-x`]);
  });

  it('stops at a dirty main checkout and keeps the local branch', () => {
    const plan = cleanupPlan(state({ dirty: new Set([MAIN]), remoteHead: null }));
    expect(plan.steps).toEqual([]);
    expect(plan.problems).toEqual([expect.stringMatching(/Project-2C has uncommitted changes/)]);
  });

  it('detaches a clean review worktree holding main before switching the main checkout', () => {
    const worktrees = [wt(MAIN, 'task/T-1-x'), wt(REVIEW2, 'main')];
    expect(describeSteps(cleanupPlan(state({ worktrees, remoteHead: null })))).toEqual([
      `${REVIEW2}: git checkout --detach origin/main`,
      `${MAIN}: git switch main`,
      `${MAIN}: git merge --ff-only origin/main`,
      `${MAIN}: git branch -D task/T-1-x`,
    ]);
  });

  it('does not switch when another worktree that cannot be moved holds main', () => {
    const worktrees = [wt(MAIN, 'task/T-1-x'), wt('C:/workspace/other', 'main')];
    const plan = cleanupPlan(state({ worktrees, remoteHead: null }));
    expect(plan.steps).toEqual([]);
    expect(plan.problems).toEqual([expect.stringMatching(/other has main checked out/)]);
  });

  it('reports every worktree holding main that cannot be moved, dirty or not', () => {
    const other = 'C:/workspace/Project-2C-wt-T2';
    for (const holder of [other, REVIEW2]) {
      const worktrees = [wt(MAIN, 'task/T-1-x'), wt(holder, 'main')];
      const plan = cleanupPlan(state({ worktrees, remoteHead: null, dirty: new Set([holder]) }));
      expect(plan.steps).toEqual([]);
      expect(plan.problems).toEqual([
        `${holder} has main checked out (uncommitted changes): main checkout left on task/T-1-x.`,
      ]);
    }
  });

  it('detaches a review worktree left on the merged branch', () => {
    const worktrees = [wt(MAIN, 'main'), wt(REVIEW2, 'task/T-1-x')];
    expect(describeSteps(cleanupPlan(state({ worktrees, remoteHead: null })))).toEqual([
      `${MAIN}: git merge --ff-only origin/main`,
      `${REVIEW2}: git checkout --detach origin/main`,
      `${MAIN}: git branch -D task/T-1-x`,
    ]);
  });

  it('removes a clean task worktree of the branch, reports a dirty one', () => {
    const task = 'C:/workspace/2C-T-1';
    const worktrees = [wt(MAIN, 'main'), wt(task, 'task/T-1-x')];
    expect(describeSteps(cleanupPlan(state({ worktrees, remoteHead: null })))).toEqual([
      `${MAIN}: git merge --ff-only origin/main`,
      `${MAIN}: git worktree remove ${task}`,
      `${MAIN}: git branch -D task/T-1-x`,
    ]);
    const dirty = cleanupPlan(state({ worktrees, remoteHead: null, dirty: new Set([task]) }));
    expect(describeSteps(dirty)).toEqual([`${MAIN}: git merge --ff-only origin/main`]);
    expect(dirty.problems).toEqual([expect.stringMatching(/2C-T-1 has uncommitted changes/)]);
  });

  it('keeps the branch, local and remote, while another PR is stacked on it', () => {
    const plan = cleanupPlan(state({ stacked: [12] }));
    expect(describeSteps(plan)).toEqual([
      `${MAIN}: git switch main`,
      `${MAIN}: git merge --ff-only origin/main`,
    ]);
    expect(plan.problems).toEqual([expect.stringMatching(/#12 .*task\/T-1-x kept/)]);
  });

  it('keeps a clean task worktree and the local branch holding commits that were not merged (DR-22)', () => {
    const task = 'C:/workspace/2C-T-1';
    const NEWER = '9999999999999999999999999999999999999999';
    const worktrees = [wt(MAIN, 'main'), { path: task, head: NEWER, branch: 'task/T-1-x' }];
    const plan = cleanupPlan(state({ worktrees, localHead: NEWER }));
    expect(describeSteps(plan)).toEqual([
      `${MAIN}: git push origin --delete task/T-1-x`,
      `${MAIN}: git merge --ff-only origin/main`,
    ]);
    expect(plan.problems).toEqual([
      `${task} is at 9999999, not the merged head abc1234: left on task/T-1-x, nothing done there.`,
    ]);
  });

  it('moves the main checkout off a branch with unmerged commits but keeps the branch', () => {
    const NEWER = '9999999999999999999999999999999999999999';
    const worktrees = [{ path: MAIN, head: NEWER, branch: 'task/T-1-x' }];
    const plan = cleanupPlan(state({ worktrees, remoteHead: null, localHead: NEWER }));
    expect(describeSteps(plan)).toEqual([
      `${MAIN}: git switch main`,
      `${MAIN}: git merge --ff-only origin/main`,
    ]);
    expect(plan.problems).toEqual([
      'Local branch task/T-1-x is at 9999999, not the merged head abc1234: kept, check its commits.',
    ]);
  });

  it('keeps a remote branch that moved after the merge', () => {
    const NEWER = '9999999999999999999999999999999999999999';
    const plan = cleanupPlan(state({ worktrees: [wt(MAIN, 'main')], remoteHead: NEWER }));
    expect(describeSteps(plan)).toEqual([
      `${MAIN}: git merge --ff-only origin/main`,
      `${MAIN}: git branch -D task/T-1-x`,
    ]);
    expect(plan.problems).toEqual([
      'origin/task/T-1-x is at 9999999, not the merged head abc1234: kept, check its commits.',
    ]);
  });
});

describe('alreadyDone', () => {
  const MSG =
    "git push origin failed: error: unable to delete 'task/T-1-x': remote ref does not exist";
  const step = (...args) => ({ cwd: MAIN, cmd: 'git', args });

  it('treats deleting a remote branch GitHub already deleted as done', () => {
    expect(alreadyDone(step('push', 'origin', '--delete', 'task/T-1-x'), MSG)).toBe(
      'remote branch task/T-1-x was already deleted (GitHub deletes it on merge).',
    );
  });

  it('keeps any other failure of the remote delete a failure', () => {
    const denied = 'git push origin failed: remote: Permission to AlexH-AI/Project-2C.git denied';
    expect(alreadyDone(step('push', 'origin', '--delete', 'task/T-1-x'), denied)).toBeNull();
  });

  it('only applies to the remote delete step', () => {
    expect(alreadyDone(step('branch', '-D', 'task/T-1-x'), MSG)).toBeNull();
  });
});
