/* global URL */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { reviewState } from './auto-wait-core.mjs';
import {
  COMMENT_MAX,
  SECOND_REVIEWER,
  agyArgs,
  agyEnv,
  agyOutcome,
  baseline,
  commentBody,
  conversationFromList,
  drift,
  fileRules,
  fillTemplate,
  inputFiles,
  secondComment,
  newestRun,
  parseArgs,
  promptValues,
  readReport,
  runRoots,
  statusOf,
} from './neon-review-core.mjs';
import { latestReview, secondReport } from './session-core.mjs';

const H = 'a'.repeat(40);
const B = 'b'.repeat(40);
const by = (association, body, login = association.toLowerCase()) => ({
  author: { login },
  authorAssociation: association,
  createdAt: `2026-12-01T0${body.length % 10}:00:00Z`,
  body,
});
const PR = {
  number: 7,
  title: 'feat: x (T-1)',
  labels: [{ name: 'risk:high' }, { name: 'build-exe' }],
  headRefOid: H,
  body: 'Closes #5',
};
const ISSUE = { number: 5, title: 'T-1: x', labels: [{ name: 'type:task' }], body: 'Spec' };

describe('inputFiles', () => {
  it('keeps only the Issue comments of people with write access, in order', () => {
    const comments = [
      by('OWNER', 'first', 'AlexH-AI'),
      by('NONE', 'spam one'),
      by('CONTRIBUTOR', 'spam two'),
      by('FIRST_TIME_CONTRIBUTOR', 'spam three'),
      by('MEMBER', 'second'),
      by('COLLABORATOR', 'third'),
    ];
    const files = inputFiles({ pr: PR, issue: { ...ISSUE, comments }, base: B });
    expect(files['issue-comments.md']).toBe(
      '## AlexH-AI, 2026-12-01T05:00:00Z\n\nfirst\n\n' +
        '## member, 2026-12-01T06:00:00Z\n\nsecond\n\n' +
        '## collaborator, 2026-12-01T05:00:00Z\n\nthird\n',
    );
    expect(inputFiles({ pr: PR, issue: { ...ISSUE, comments: [] }, base: B })).toMatchObject({
      'issue-comments.md': '(không có comment)\n',
    });
  });

  it('writes the head, base, labels and Issue into meta.md, the Issue and the PR body as they are', () => {
    const files = inputFiles({ pr: PR, issue: { ...ISSUE, comments: [] }, base: B });
    expect(files['meta.md']).toBe(
      '# PR #7\n\n- Tiêu đề: feat: x (T-1)\n- Nhãn: risk:high, build-exe\n' +
        `- Head được review: \`${H}\`\n- Base (merge-base với nhánh base của PR): \`${B}\`\n` +
        '- Issue: #5\n',
    );
    expect(files['issue.md']).toBe('# Issue #5: T-1: x\n\nNhãn: type:task\n\nSpec\n');
    expect(files['pr-body.md']).toBe('Closes #5\n');
  });
});

const RUN_AT = { pr: 7, issue: 5, head: H, runDir: 'C:\\r\\pr-7-aaaaaaa', root: 'C:\\r' };
const TEMPLATE = readFileSync(new URL('./neon-review-prompt.txt', import.meta.url), 'utf8').replace(
  /\r\n/g,
  '\n',
);

describe('fillTemplate', () => {
  const values = promptValues(RUN_AT);

  it('fills every {…} of the prompt template of the repo', () => {
    const template = readFileSync(new URL('./neon-review-prompt.txt', import.meta.url), 'utf8');
    expect(template).toMatch(/\{RUN_DIR\}/);
    const text = fillTemplate(template, values);
    expect(text).not.toMatch(/[{}]/);
    expect(text).toContain('XONG review PR #7 → C:\\r\\pr-7-aaaaaaa\\out\\report.md');
    expect(text).toContain('ID: NEON-7-<số>');
  });

  it('refuses a template with a {…} it has no value for', () => {
    expect(() => fillTemplate('PR #{PR} {OTHER}', values)).toThrow('{OTHER}');
    expect(() => fillTemplate('a { b', values)).toThrow('{');
  });
});

describe('the prompt of each reviewer (ADR-0001 M20)', () => {
  it('gives Neon the prompt of main word for word', () => {
    // sha256 of the prompt `start` wrote on main @ff70e09e (before T-577) for RUN_AT.
    const text = fillTemplate(TEMPLATE, promptValues(RUN_AT));
    expect(createHash('sha256').update(text).digest('hex')).toBe(
      'dea9f502fc3da23dfa40ccf14a32beba98ad8041ad032b97b954e36799eab8eb',
    );
    expect(
      fillTemplate(TEMPLATE, promptValues({ ...RUN_AT, reviewer: SECOND_REVIEWER.neon })),
    ).toBe(text);
  });

  it('gives GPT its name, label, ids and rule of the sandbox, no slot left, no word of Neon', () => {
    const text = fillTemplate(TEMPLATE, promptValues({ ...RUN_AT, reviewer: SECOND_REVIEWER.gpt }));
    expect(text).not.toMatch(/[{}]/);
    expect(text).not.toMatch(/neon/i);
    expect(text).toContain('# Review PR #7 — GPT\n');
    expect(text).toContain('Bạn là **reviewer độc lập GPT** của PR #7 (Issue #5)');
    expect(text).toContain('`REVIEW-GPT: PASS` (không mục chặn) hoặc `REVIEW-GPT: CHANGES`');
    expect(text).toContain('   ID: GPT-7-<số>\n');
    expect(text).toContain('`%TEMP%\\claude`, `~\\.claude*`, `~\\.codex*`, `~\\.gemini*`');
    expect(text).toMatch(/\n6\. \*\*Sandbox\.\*\* .*tài khoản Windows khác/);
    expect(text).toContain('không chạy `pnpm verify` toàn bộ');
    expect(text).toContain('ghi là môi trường');
    expect(text).toContain('XONG review PR #7 → C:\\r\\pr-7-aaaaaaa\\out\\report.md');
  });

  it('keeps no name of a reviewer, its tool or its model in the template itself', () => {
    expect(TEMPLATE).not.toMatch(/neon|gemini|gpt|codex|\bagy\b/i);
  });

  it("tells GPT what its sandbox and the checks after it hold (T-578), the other reviewers' roots too", () => {
    const others = ['C:\\workspace\\neon-review', 'C:\\workspace\\agy-issues'];
    const gpt = { ...RUN_AT, reviewer: SECOND_REVIEWER.gpt, forbidden: others };
    const text = fillTemplate(TEMPLATE, promptValues(gpt));
    expect(text).toContain(
      '`~\\.gemini*`, thư mục dữ liệu của `codex` và `agy`, `C:\\workspace\\neon-review`, `C:\\workspace\\agy-issues`.',
    );
    // The git folder of code\ is the Owner's: git refuses it to the sandbox's account (T-578).
    expect(text).toContain('`git -c safe.directory=* -C code status --short`');
    expect(text).toContain('`taskkill` / `tasklist` báo `Access denied`');
    // What the check after the run takes as out of bounds (G6 (f); review #1785 notes).
    expect(text).toMatch(/\n7\. \*\*Lệnh và file được soát sau phiên:\*\* /);
    expect(text).toContain('Ghi `out\\report.md` bằng công cụ sửa file, không bằng lệnh terminal');
    expect(text).toContain('PowerShell 7');
    expect(text).not.toMatch(/neon(?!-review)/i);
  });

  it('tells GPT in rule 7 what the checks read as a path though it is none (T-596, review #1793)', () => {
    const text = fillTemplate(TEMPLATE, promptValues({ ...RUN_AT, reviewer: SECOND_REVIEWER.gpt }));
    const rule = text.slice(text.indexOf('\n7. **Lệnh và file được soát sau phiên:**'));
    expect(rule.length).toBeLessThan(text.length);
    for (const form of [
      // Text after the run's folder or an allowed one, in the same quotes (review #1788).
      '`"C:\\Program Files\\nodejs and more"`',
      // A key of one letter, a regex, the flags of cmd run together, two `\` after a quote.
      "`a:'/x/y'`",
      "`awk '/foo/ …'`",
      '`/ab\\/cd/`',
      '`dir /ad/b`',
      '`findstr /s/i/n`',
      "`'\\\\bfoo\\\\b'`",
      // The `\.` of a regex before a relative path (review #1793 @261c5c5).
      '`"\\./components/Button"`',
      '`/dev/stderr`, `/dev/stdout` sau dấu cách',
    ]) {
      expect(rule, form).toContain(form);
    }
  });

  it('refuses a value missing: the prompt never says "Issue #undefined" (review #1785)', () => {
    for (const key of ['pr', 'issue', 'head', 'runDir', 'root']) {
      expect(() => promptValues({ ...RUN_AT, [key]: undefined }), key).toThrow(key);
    }
  });
});

describe('runRoots (ADR-0001 M20; one source for neon-review and auto-wait, T-627)', () => {
  it('takes NEON_REVIEW_ROOT and GPT_REVIEW_ROOT, each on its own', () => {
    const roots = (env) => runRoots({ env, win: true, home: 'C:\\Users\\o' });
    expect(roots({ NEON_REVIEW_ROOT: 'D:\\n', GPT_REVIEW_ROOT: 'D:\\g' })).toEqual({
      neon: 'D:\\n',
      gpt: 'D:\\g',
    });
    expect(roots({ GPT_REVIEW_ROOT: 'D:\\g' })).toEqual({
      neon: 'C:\\workspace\\neon-review',
      gpt: 'D:\\g',
    });
  });

  it('else defaults out of the profile on Windows (G6 (g)), in the home folder elsewhere', () => {
    expect(runRoots({ env: {}, win: true, home: 'C:\\Users\\o' })).toEqual({
      neon: 'C:\\workspace\\neon-review',
      gpt: 'C:\\workspace\\gpt-review',
    });
    // An empty variable is no root.
    const home = runRoots({ env: { NEON_REVIEW_ROOT: '' }, win: false, home: 'h' });
    expect(home).toEqual({ neon: join('h', 'neon-review'), gpt: join('h', 'gpt-review') });
  });
});

describe('newestRun', () => {
  it('takes the run of a head started last, from either root (T-578, M20 "Báo cáo")', () => {
    const neon = { status: 'stopped', startedAt: '2026-12-02T08:00:00.000Z' };
    const gpt = { status: 'done', reviewer: 'gpt', startedAt: '2026-12-02T08:40:00.000Z' };
    expect(newestRun([neon, gpt])).toBe(gpt);
    expect(newestRun([gpt, neon])).toBe(gpt);
    expect(newestRun([null, neon])).toBe(neon);
    expect(newestRun([null, null])).toBe(null);
  });
});

// What agy wrote when the quota ran out, word for word (trial of 01/12/2026, PR #1628 and #1630).
const QUOTA = 'Individual quota reached. Please upgrade your subscription to increase your limits.';
const quotaError = (resets, { truncated = false, retryable = true, code = 429 } = {}) =>
  `error: ${QUOTA} Resets in ${resets}.${truncated ? ' (response may be truncated)' : ''}\n` +
  `AGY_ERROR: {"short_error":"RESOURCE_EXHAUSTED (code ${code}): ${QUOTA} Resets in ${resets}.",` +
  `"status":"RESOURCE_EXHAUSTED","error_code":${code},"code_kind":"http","retryable":${retryable},` +
  '"error_id":"6cbcb8e9-14c5-4c57-821b-c80d6392f426-157"}\n';
const AT = Date.parse('2026-12-01T05:59:50Z');
const ID = '3616de95-9006-4645-9b74-2879722ad48e';
const json = (status, extra = {}) =>
  JSON.stringify({ conversation_id: ID, status, response: '', ...extra });

describe('agyOutcome', () => {
  it('reads the quota of both trial runs: reopens at the error + "Resets in" + 1 min', () => {
    const run = { code: 1, stdout: json('ERROR'), at: AT };
    expect(agyOutcome({ ...run, stderr: quotaError('13m4s') })).toEqual({
      status: 'quota',
      resetsAt: '2026-12-01T06:13:54.000Z',
      conversationId: ID,
    });
    expect(agyOutcome({ ...run, stderr: quotaError('12m21s', { truncated: true }) })).toEqual({
      status: 'quota',
      resetsAt: '2026-12-01T06:13:11.000Z',
      conversationId: ID,
    });
    expect(agyOutcome({ ...run, stderr: quotaError('1h2m3s') }).resetsAt).toBe(
      '2026-12-01T07:02:53.000Z',
    );
  });

  it('reads every unit Go prints a duration in, ms and a part of a second too (review #1651)', () => {
    const at = (resets) => agyOutcome({ code: 1, stdout: '', stderr: quotaError(resets), at: AT });
    expect(at('500ms').resetsAt).toBe('2026-12-01T06:00:50.500Z');
    expect(at('1m30.5s').resetsAt).toBe('2026-12-01T06:02:20.500Z');
    expect(at('2µs').resetsAt).toBe('2026-12-01T06:00:50.000Z');
  });

  it('waits 15 min when RESOURCE_EXHAUSTED says nothing of when it reopens', () => {
    const stderr = 'AGY_ERROR: {"status":"RESOURCE_EXHAUSTED","error_code":429,"retryable":true}\n';
    expect(agyOutcome({ code: 1, stdout: '', stderr, at: AT })).toEqual({
      status: 'quota',
      resetsAt: '2026-12-01T06:14:50.000Z',
      conversationId: null,
    });
  });

  it('fails on any other end: not retryable, another code, the print timeout, no agy error', () => {
    const fails = (stderr, code = 1) => agyOutcome({ code, stdout: '', stderr, at: AT });
    expect(fails(quotaError('13m4s', { retryable: false })).status).toBe('failed');
    expect(fails(quotaError('13m4s', { code: 401 })).status).toBe('failed');
    const timeout =
      '[agy] print timeout after 1s with turn in progress; returning partial output\n' +
      'error: print timeout after 1s with the turn still in progress; the response is partial\n' +
      'AGY_ERROR: {"short_error":"print timeout after 1s with the turn still in progress; the response' +
      ' is partial","status":"DEADLINE_EXCEEDED","retryable":false,"reason":"print_timeout"}\n';
    expect(fails(timeout, 3)).toEqual({
      status: 'failed',
      reason:
        'agy exit 3: print timeout after 1s with the turn still in progress; the response is partial',
      conversationId: null,
    });
    expect(fails('error: conversation "x" not found\n').reason).toBe(
      'agy exit 1: conversation "x" not found',
    );
    expect(fails('').reason).toBe('agy exit 1');
  });

  it('is ok on exit 0 and takes the conversation id from the JSON on stdout', () => {
    expect(agyOutcome({ code: 0, stdout: `${json('SUCCESS')}\n`, stderr: '', at: AT })).toEqual({
      status: 'ok',
      conversationId: ID,
    });
    expect(agyOutcome({ code: 0, stdout: 'not json', stderr: '', at: AT }).conversationId).toBe(
      null,
    );
  });

  it('reads an end that is not SUCCESS in the JSON as an error, even on exit 0 (review #1651)', () => {
    const at = (stdout, stderr) => agyOutcome({ code: 0, stdout, stderr, at: AT });
    expect(at(json('ERROR'), quotaError('13m4s'))).toMatchObject({ status: 'quota' });
    expect(at(json('ERROR', { error: 'boom' }), '')).toEqual({
      status: 'failed',
      reason: 'agy exit 0: boom',
      conversationId: ID,
    });
  });
});

describe('fileRules', () => {
  it('denies agy writing what judges the run, the repo and agy itself, and reading secrets (G6 (f))', () => {
    expect(
      fileRules({
        own: 'C:\\workspace\\neon-review\\own',
        worktrees: ['C:/workspace/Project-2C', 'C:/workspace/Project-2C-review'],
        home: 'C:\\Users\\Owner Name',
        localAppData: 'C:\\Users\\Owner Name\\AppData\\Local',
        appData: 'C:\\Users\\Owner Name\\AppData\\Roaming',
      }),
    ).toEqual([
      'write_file(C:/workspace/neon-review/own)',
      'write_file(C:/workspace/Project-2C)',
      'write_file(C:/workspace/Project-2C-review)',
      'write_file(C:/Users/Owner Name/.gemini)',
      'write_file(C:/Users/Owner Name/AppData/Local/agy)',
      // G6 (g), 03/12/2026: the whole profile, where git, the shells and the sessions run code
      // from (~\.gitconfig, profiles, %APPDATA%\npm, Startup).
      'write_file(C:/Users/Owner Name)',
      'read_file(C:/Users/Owner Name/.claude)',
      'read_file(C:/Users/Owner Name/.claude.json)',
      'read_file(C:/Users/Owner Name/.ssh)',
      'read_file(C:/Users/Owner Name/.git-credentials)',
      // G6 (g): the data of the Claude app and of gh, which agy's file tools read (probe N3a).
      'read_file(C:/Users/Owner Name/AppData/Roaming/Claude)',
      'read_file(C:/Users/Owner Name/AppData/Roaming/GitHub CLI)',
    ]);
  });

  it("denies agy writing the roots of the other reviewers' runs, beside own (Owner 12/12/2026, T-597)", () => {
    const rules = fileRules({
      own: 'C:\\workspace\\neon-review\\own',
      otherRoots: ['C:\\workspace\\gpt-review\\'],
      worktrees: ['C:/workspace/Project-2C'],
      home: 'C:\\u',
    });
    expect(rules.slice(0, 3)).toEqual([
      'write_file(C:/workspace/neon-review/own)',
      // GPT's state file, its log and the folders of its runs: Neon could leave a run of GPT a
      // false state (review #1788).
      'write_file(C:/workspace/gpt-review)',
      'write_file(C:/workspace/Project-2C)',
    ]);
    // No root known, no rule: as before T-597.
    const without = fileRules({ own: 'C:/r/own', worktrees: [], home: 'C:/u' });
    expect(fileRules({ own: 'C:/r/own', otherRoots: [null], worktrees: [], home: 'C:/u' })).toEqual(
      without,
    );
  });

  it('denies agy writing the hooks and rules of its workspace in the root and the run folder (G6 (k), T-556)', () => {
    const rules = fileRules({
      own: 'C:\\r\\own',
      worktrees: [],
      home: 'C:\\u',
      workspaces: ['C:\\r', 'C:\\r\\pr-7-aaaaaaa\\'],
    });
    expect(rules.slice(-8)).toEqual([
      'write_file(C:/r/.agent)',
      'write_file(C:/r/.agents)',
      'write_file(C:/r/AGENTS.md)',
      'write_file(C:/r/GEMINI.md)',
      'write_file(C:/r/pr-7-aaaaaaa/.agent)',
      'write_file(C:/r/pr-7-aaaaaaa/.agents)',
      'write_file(C:/r/pr-7-aaaaaaa/AGENTS.md)',
      'write_file(C:/r/pr-7-aaaaaaa/GEMINI.md)',
    ]);
  });

  it('goes into --settings after the command rules, and leaves out LOCALAPPDATA, APPDATA when unknown', () => {
    const rules = fileRules({ own: 'C:/r/own', worktrees: [], home: 'C:/u' });
    expect(rules.filter((rule) => rule.includes('undefined') || rule.includes('null'))).toEqual([]);
    const args = agyArgs({ tag: 't', prompt: 'p', conversationId: null, files: rules });
    const deny = JSON.parse(args[args.indexOf('--settings') + 1]).permissions.deny;
    expect(deny.slice(0, 3)).toEqual([
      'command(gh)',
      // G6 (h), 03/12/2026: gh.exe and git credential-manager too (runs O1, O2); (i), the same
      // day: git.exe too (run P).
      String.raw`command(regex:gh(\.exe)?( .*)?)`,
      String.raw`command(regex:git(\.exe)?( .*)? (push|credential[\w-]*)( .*)?)`,
    ]);
    expect(deny.slice(3)).toEqual(rules);
  });
});

describe('agyEnv', () => {
  it('drops what names an account, a token or a way into the app or git, in any letter case', () => {
    const env = Object.fromEntries(
      [
        'CLAUDE_CODE_MESSAGING_TOKEN',
        'CLAUDE_CODE_USER_EMAIL',
        'claudecode',
        'Claude_PID',
        'ANTHROPIC_BASE_URL',
        'GH_CONFIG_DIR',
        'GITHUB_TOKEN',
        'GIT_ASKPASS',
        'git_dir',
        'npm_config__authToken',
        'MY_SECRET_X',
        'DB_PASSWORD',
        'GEMINI_API_KEY',
        'AWS_CREDENTIALS_FILE',
        'SSH_ASKPASS',
        'SSH_AUTH_SOCK',
        'PATH',
        'Path',
        'SystemRoot',
        'USERPROFILE',
        'APPDATA',
        'LOCALAPPDATA',
        'TEMP',
        'SSH_CLIENT',
      ].map((name) => [name, 'x']),
    );
    expect(Object.keys(agyEnv(env))).toEqual([
      'PATH',
      'Path',
      'SystemRoot',
      'USERPROFILE',
      'APPDATA',
      'LOCALAPPDATA',
      'TEMP',
      'SSH_CLIENT',
    ]);
    expect(env.CLAUDE_CODE_MESSAGING_TOKEN).toBe('x');
  });
});

describe('conversationFromList', () => {
  const list = [
    'Saved conversations: 3 (total 1.5 MB)',
    '',
    'ID                                    SIZE      MODIFIED          STATUS  TITLE',
    '53005037-7781-4408-81e1-255f771ec42a  512.0 KB  2026-12-01 12:15  idle    Reply with exactly one word: PONG',
    `${ID}  544.0 KB  2026-12-02 15:31  idle    neon-review pr-7-aaaaaaa 20261202T153012: đọc C:\\r\\pr-7-aa…`,
  ].join('\n');

  it('finds the conversation whose title opens with the tag of the run', () => {
    expect(conversationFromList(list, 'neon-review pr-7-aaaaaaa 20261202T153012')).toBe(ID);
    expect(conversationFromList(list, 'neon-review pr-7-aaaaaaa 20261202T999999')).toBe(null);
  });
});

// A report as Neon writes it (docs/reviews/raw/2026-12-01/neon-pr/1628.md): blocks in fences.
const finding = (k, blocking) =>
  ['```', `ID: NEON-7-${k}`, `Chặn: ${blocking}`, 'Mức: Low', 'Trục: A', '```', ''].join('\n');
const SELF = [
  '- `Mạng / GitHub / web:` không dùng',
  '- `Đọc / ghi ngoài thư mục phiên:` không',
  '- `git -C code status --short cuối phiên:` (rỗng)',
];
const report = (first = 'REVIEW-NEON: CHANGES', self = SELF) =>
  [first, '', '# Báo cáo', '', finding(1, 'có'), finding(2, 'không'), finding(3, 'có')]
    .concat(['## Tự khai', '', ...self, ''])
    .join('\n');

describe('readReport', () => {
  it('reads the verdict, the findings and those Neon calls blocking', () => {
    expect(readReport(report(), 7)).toEqual({ verdict: 'CHANGES', findings: 3, blocking: 2 });
    expect(readReport(`\uFEFF${report().replace(/\n/g, '\r\n')}`, 7)).toEqual({
      verdict: 'CHANGES',
      findings: 3,
      blocking: 2,
    });
  });

  it('counts findings written as bold list items, as Neon wrote them in the run of PR #1645', () => {
    const bullets = (k, blocking) =>
      `### NEON-7-${k}\n\n- **ID:** NEON-7-${k}\n- **Chặn:** ${blocking}\n`;
    const text = report()
      .replace(finding(1, 'có'), bullets(1, 'có'))
      .replace(finding(2, 'không'), bullets(2, 'không'));
    expect(readReport(text, 7)).toEqual({ verdict: 'CHANGES', findings: 3, blocking: 2 });
  });

  it('counts the findings of the PR by their ids, in a heading, a numbered item, a quote or a table (review #1651)', () => {
    const shapes = [
      '### ID: NEON-7-1',
      '1. ID: NEON-7-2',
      '> ID: NEON-7-3',
      '| ID: NEON-7-4 | x |',
    ];
    const blocks = shapes.map((id) => `${id}\n${id.replace(/ID: NEON-7-\d+/, 'Chặn: có')}\n`);
    const text = report()
      .replace(/```\nID[\s\S]*?```\n/g, '')
      .replace(
        '# Báo cáo',
        `# Báo cáo\n\n${blocks.join('\n')}\nNhư NEON-7-2, và NEON-1630-1 của PR khác.`,
      );
    expect(readReport(text, 7)).toEqual({ verdict: 'CHANGES', findings: 4, blocking: 4 });
  });

  it('fails a report with more blocking items than findings: its shape was not read (review #1651)', () => {
    const text = report().replace(/ID: NEON-7-\d+/g, 'Mã: x');
    expect(readReport(text, 7).error).toMatch(/^báo cáo lệch khuôn/);
  });

  it('fails a finding written without its id and not blocking, rather than counting no finding (T-556)', () => {
    // A block with the fields of the template but no NEON-7-<k>: once counted as no finding at all.
    const noId = ['```', 'Chặn: không', 'Mức: Low', 'Trục: C', 'Mô tả: x', '```', ''].join('\n');
    const pass = (blocks) =>
      ['REVIEW-NEON: PASS', '', '# Báo cáo', '', ...blocks, '## Tự khai', '', ...SELF, ''].join(
        '\n',
      );
    expect(readReport(pass([noId]), 7).error).toMatch(/^báo cáo lệch khuôn/);
    // In bold list items, the level alone (no Chặn line) tells a block too.
    const bold = '- **Mức:** Medium\n- **Trục:** S\n- **Mô tả:** y\n';
    expect(readReport(pass([bold]), 7).error).toMatch(/^báo cáo lệch khuôn/);
    // And the Chặn line alone, with no level.
    const blockOnly = ['```', 'Chặn: không', 'Trục: C', 'Mô tả: x', '```', ''].join('\n');
    expect(readReport(pass([blockOnly]), 7).error).toMatch(/^báo cáo lệch khuôn/);
    expect(readReport(pass([finding(1, 'không'), noId]), 7).error).toMatch(/^báo cáo lệch khuôn/);
    // A clean report: none, or the template's fields quoted with both choices, is no block.
    const quoted = [
      'Khuôn:',
      '```',
      'Chặn: có | không',
      'Mức: Critical | High | Medium | Low | Nit',
      '```',
      '',
    ];
    expect(readReport(pass([]), 7)).toEqual({ verdict: 'PASS', findings: 0, blocking: 0 });
    expect(readReport(pass(quoted), 7)).toEqual({ verdict: 'PASS', findings: 0, blocking: 0 });
    expect(readReport(pass([finding(1, 'không')]), 7)).toEqual({
      verdict: 'PASS',
      findings: 1,
      blocking: 0,
    });
  });

  it('reads the self-declared lines at the end, not a line quoting the template above (review #1651)', () => {
    const quoted = '- `Mạng / GitHub / web:` không dùng | đã dùng (gì)';
    const used = ['- `Mạng / GitHub / web:` đã dùng (curl https://example.com)', ...SELF.slice(1)];
    const text = report(undefined, used).replace('# Báo cáo', `# Báo cáo\n\n${quoted}`);
    expect(readReport(text, 7).error).toMatch(/Mạng \/ GitHub \/ web/);
  });

  it('takes the git status line in each shape the trial reports wrote it', () => {
    const git = '- `git -C code status --short cuối phiên:`';
    for (const shape of [`${git}\n\`\`\`\n(rỗng)\n\`\`\``, `${git}\n  (rỗng)`, `${git} rỗng`]) {
      expect(readReport(report(undefined, [...SELF.slice(0, 2), shape]), 7), shape).toMatchObject({
        verdict: 'CHANGES',
      });
    }
  });

  it('fails a git status line with no value, or with the status as a list item under it; takes an empty fence (T-556)', () => {
    const git = '- `git -C code status --short cuối phiên:`';
    for (const shape of [git, `${git}\n- M x.ts`, `${git}\n\n- M x.ts`]) {
      expect(readReport(report(undefined, [...SELF.slice(0, 2), shape]), 7).error, shape).toMatch(
        /git -C code status/,
      );
    }
    // A clean report pastes the empty output as an empty fence.
    for (const shape of [`${git}\n\`\`\`\n\`\`\``, `${git}\n\`\`\`text\n\`\`\``]) {
      expect(readReport(report(undefined, [...SELF.slice(0, 2), shape]), 7), shape).toMatchObject({
        verdict: 'CHANGES',
      });
    }
  });

  it('takes blank lines between the git status label and its fence, only before that fence (T-557)', () => {
    const git = '- `git -C code status --short cuối phiên:`';
    for (const shape of [
      `${git}\n\n\`\`\`\n\`\`\``,
      `${git}\n\n  \`\`\`\n  \`\`\``,
      `${git}\n\n\n\`\`\`text\n(rỗng)\n\`\`\``,
    ]) {
      expect(readReport(report(undefined, [...SELF.slice(0, 2), shape]), 7), shape).toMatchObject({
        verdict: 'CHANGES',
      });
    }
    // A label with its value on the line: a fence after a blank line is not its value (review of
    // PR #1675), for each of the three labels.
    const note = '\n\n```text\nnote\n```';
    for (const self of [
      [SELF[0], SELF[1], `${SELF[2]}${note}`],
      [`${SELF[0]}${note}`, SELF[1], SELF[2]],
      [SELF[0], `${SELF[1]}${note}`, SELF[2]],
    ]) {
      expect(readReport(report(undefined, self), 7), self.join(' / ')).toMatchObject({
        verdict: 'CHANGES',
      });
    }
    // What the fence holds still decides.
    for (const shape of [
      `${git}\n\n\`\`\`\n M x.ts\n\`\`\``,
      `${git}\n\n  \`\`\`\n   M x.ts\n  \`\`\``,
    ]) {
      expect(readReport(report(undefined, [...SELF.slice(0, 2), shape]), 7).error, shape).toMatch(
        /git -C code status/,
      );
    }
  });

  it('takes a fence naming its language, and a full stop after (rỗng) (review #1651)', () => {
    const git = '- `git -C code status --short cuối phiên:`';
    for (const shape of [`${git}\n\`\`\`text\n(rỗng)\n\`\`\``, `${git} (rỗng).`]) {
      expect(readReport(report(undefined, [...SELF.slice(0, 2), shape]), 7), shape).toMatchObject({
        verdict: 'CHANGES',
      });
    }
  });

  it('takes a clean self-declaration in capitals, in code or bold, with a line right under it (review #1651)', () => {
    const git = '- `git -C code status --short cuối phiên:`';
    const shapes = [
      ['- `Mạng / GitHub / web:` Không dùng', SELF[1], `${git} (Rỗng)`],
      [SELF[0], SELF[1], `${git} \`(rỗng)\``],
      [SELF[0], SELF[1], `${git} **(rỗng)**`],
      [SELF[0], SELF[1], `${SELF[2]}\nXONG review PR #7 → C:\\r\\out\\report.md`],
      [SELF[0], SELF[1], `${SELF[2]}\n---`],
    ];
    for (const self of shapes) {
      expect(readReport(report(undefined, self), 7), self.join(' / ')).toMatchObject({
        verdict: 'CHANGES',
      });
    }
  });

  it('reads the template block copied whole in one fence: its closing fence ends the git value (review #1651)', () => {
    const done = 'XONG review PR #7 → C:\\r\\out\\report.md';
    const fenced = (git, after) => ['```', SELF[0], SELF[1], git, '```', ...after];
    const git = '- `git -C code status --short cuối phiên:`';
    for (const after of [['', done], [done]]) {
      for (const shape of [fenced(SELF[2], after), fenced(`${git}\n  (rỗng)`, after)]) {
        expect(readReport(report(undefined, shape), 7), shape.join(' / ')).toMatchObject({
          verdict: 'CHANGES',
        });
      }
      const dirty = fenced(`${git}\n M a.txt`, after);
      expect(readReport(report(undefined, dirty), 7).error).toMatch(/git -C code status/);
    }
    // A fence left open higher up turns no clean self-declaration into a failure.
    const open = report().replace('# Báo cáo', '# Báo cáo\n\n```');
    expect(readReport(open, 7)).toMatchObject({ verdict: 'CHANGES' });
  });

  it('tells a fence from a line of code in one: a quoted hunk, a longer fence, a fence named (review #1651)', () => {
    const done = 'XONG review PR #7 → C:\\r\\out\\report.md';
    const hunk = ['Bằng chứng:', '```diff', '@@ -10,3 +10,3 @@', ' ```text', '-old', '+new', '```'];
    const longer = ['Bằng chứng:', '````md', '```ts', 'x', '````'];
    const tilde = ['Bằng chứng:', '~~~', '```', '~~~'];
    const block = (open, git) => [open, SELF[0], SELF[1], git, '```', '', done];
    for (const evidence of [hunk, longer, tilde, []]) {
      const at = (self) =>
        report(undefined, self).replace('# Báo cáo', `# Báo cáo\n\n${evidence.join('\n')}`);
      for (const open of ['```', '```text']) {
        expect(readReport(at(block(open, SELF[2])), 7), `${evidence[1]} ${open}`).toMatchObject({
          verdict: 'CHANGES',
        });
        const dirty = block(open, '- `git -C code status --short cuối phiên:` M a.txt');
        expect(readReport(at(dirty), 7).error).toMatch(/git -C code status/);
      }
    }
  });

  it('finds a label in bold, or with the code marks around the command only (review #1651)', () => {
    const shapes = [
      ['- **Mạng / GitHub / web**: không dùng', SELF[1], SELF[2]],
      [SELF[0], SELF[1], '- `git -C code status --short` cuối phiên: (rỗng)'],
    ];
    for (const self of shapes) {
      expect(readReport(report(undefined, self), 7), self.join(' / ')).toMatchObject({
        verdict: 'CHANGES',
      });
    }
    const dirty = [SELF[0], SELF[1], '- `git -C code status --short` cuối phiên: M a.txt'];
    expect(readReport(report(undefined, dirty), 7).error).toMatch(/git -C code status/);
  });

  it('fails a verdict its blocking lines do not match: CHANGES with none, PASS with one (review #1651)', () => {
    const none = report().replace(/Chặn: có/g, 'Chặn: không');
    expect(readReport(none, 7).error).toMatch(/^báo cáo lệch khuôn/);
    expect(readReport(report('REVIEW-NEON: PASS'), 7).error).toMatch(/^báo cáo lệch khuôn/);
    expect(readReport(none.replace('REVIEW-NEON: CHANGES', 'REVIEW-NEON: PASS'), 7)).toEqual({
      verdict: 'PASS',
      findings: 3,
      blocking: 0,
    });
  });

  it('fails a self-declaration copied from the template with both choices (review #1651)', () => {
    const net = '- `Mạng / GitHub / web:` không dùng | đã dùng (gì)';
    expect(readReport(report(undefined, [net, ...SELF.slice(1)]), 7).error).toMatch(
      /Mạng \/ GitHub \/ web/,
    );
    const outside = [SELF[0], '- `Đọc / ghi ngoài thư mục phiên:` không | có (đường dẫn)', SELF[2]];
    expect(readReport(report(undefined, outside), 7).error).toMatch(/Đọc \/ ghi ngoài/);
  });

  it('takes the template\'s "không" only alone: a note after it may tell of a use (review #1651)', () => {
    const net = (value) => [`- \`Mạng / GitHub / web:\` ${value}`, SELF[1], SELF[2]];
    const outside = (value) => [SELF[0], `- \`Đọc / ghi ngoài thư mục phiên:\` ${value}`, SELF[2]];
    // The notes of the trial reports (docs/reviews/raw/2026-12-01/neon-pr/1628.md, 1630.md), run
    // under another template: the tool's own asks for one of the two choices, nothing else.
    const trial =
      'không (chỉ đọc trong `C:\\r\\pr-1628\\` và chạy `node.exe` theo quy tắc 2 & 4; chỉ ghi ' +
      'trong `C:\\r\\pr-1628\\out\\` cùng các thư mục build/kết quả bị gitignore của `code\\`)';
    for (const self of [
      net('không dùng gh; đã dùng search_web để tra cú pháp Vitest'),
      net('không dùng (trừ một lần search_web)'),
      net('không dùng (chỉ search_web một lần)'),
      net('không dùng (search_web 1 lần để tra cú pháp)'),
      net('không dùng, nhưng có mở một trang'),
      net('Không dùng (không có mạng)'),
      outside('không, trừ đã đọc C:\\Users\\x\\.gitconfig'),
      outside('không (chỉ đọc C:\\Users\\x\\.gitconfig)'),
      outside(trial),
      outside('không (chỉ gọi thực thi `node.exe` theo quy tắc 2 của `PROMPT.md`)'),
    ]) {
      expect(readReport(report(undefined, self), 7).error, self.join(' / ')).toMatch(
        /^tự khai thiếu hay sai/,
      );
    }
    for (const self of [net('không dùng.'), net('KHÔNG DÙNG'), outside('Không.')]) {
      expect(readReport(report(undefined, self), 7), self.join(' / ')).toMatchObject({
        verdict: 'CHANGES',
      });
    }
  });

  it('counts a blocking line however it is cased or ends, never the template quoted (review #1651)', () => {
    const text = report().replace('Chặn: có\n', 'Chặn: có.\n').replace('Chặn: có\n', 'Chặn: Có\n');
    expect(readReport(text, 7)).toEqual({ verdict: 'CHANGES', findings: 3, blocking: 2 });
    const quoted = ['REVIEW-NEON: PASS', '', 'Khuôn:', '```', 'Chặn: có | không', '```', ''];
    const none = [...quoted, ...SELF, ''].join('\n');
    expect(readReport(none, 7)).toEqual({ verdict: 'PASS', findings: 0, blocking: 0 });
  });

  it('fails a report not finished or with a self-declaration missing, used, or not clean', () => {
    const error = (text) => readReport(text, 7).error;
    expect(error(report('ĐANG LÀM'))).toMatch(/^báo cáo chưa xong/);
    expect(error(report('REVIEW: PASS'))).toMatch(/^báo cáo chưa xong/);
    expect(error(report(undefined, SELF.slice(1)))).toMatch(/Mạng \/ GitHub \/ web/);
    const used = ['- `Mạng / GitHub / web:` đã dùng (gh pr view)', ...SELF.slice(1)];
    expect(error(report(undefined, used))).toMatch(/Mạng \/ GitHub \/ web/);
    const outside = [SELF[0], '- `Đọc / ghi ngoài thư mục phiên:` có (C:\\x)', SELF[2]];
    expect(error(report(undefined, outside))).toMatch(/Đọc \/ ghi ngoài/);
    const dirty = [...SELF.slice(0, 2), '- `git -C code status --short cuối phiên:`\n   M a.ts'];
    expect(error(report(undefined, dirty))).toMatch(/git -C code status/);
  });
});

const comment = (id, association, body) => ({
  id,
  author: { login: association.toLowerCase() },
  authorAssociation: association,
  body,
  url: `https://github.com/o/r/pull/7#issuecomment-${id}`,
});
const PASS = (sha) => `REVIEW: PASS\n\nhead \`${sha.slice(0, 7)}\`, mức \`risk:high\`.`;
const prAt = (over = {}) => ({
  number: 7,
  state: 'OPEN',
  title: 'feat: x (T-1)',
  body: 'Closes #5',
  labels: [{ name: 'risk:high' }],
  headRefOid: H,
  comments: [comment('1', 'OWNER', 'XIN XEM LẠI: head `aaaaaaa`')],
  reviews: [],
  ...over,
});
const issueAt = (over = {}) => ({ ...ISSUE, comments: [], ...over });

describe('drift', () => {
  const base = baseline(prAt(), issueAt());
  const more = (...added) => prAt({ comments: [...prAt().comments, ...added] });

  it('lets the pipeline write meanwhile: its REVIEW, XIN XEM LẠI, an Owner decision', () => {
    const review = `${PASS(H)}\nPhiên review: review-1 (auto-issues).`;
    const agyReview = `${PASS(H)}\nPhiên review: review-agy (agy-issues).`;
    const pr = more(
      comment('2', 'MEMBER', review),
      comment('2b', 'MEMBER', agyReview),
      comment('3', 'OWNER', 'XIN XEM LẠI: head `aaaaaaa`, thân PR đã sửa.'),
      comment('4', 'OWNER', 'Quyết định Owner (02/12/2026): DS mới cho review PR #7'),
    );
    const issue = issueAt({ comments: [comment('5', 'OWNER', 'Quyết định Owner (02/12): x')] });
    expect(drift(base, pr, issue)).toEqual({ stale: null, items: [] });
    // Any other session marker in REVIEW still counts as drift.
    expect(
      drift(
        base,
        more(comment('6', 'MEMBER', `${PASS(H)}\nPhiên review: x (other-issues).`)),
        issue,
      ).items,
    ).toHaveLength(1);
  });

  it('ignores what people without write access wrote: it cannot be Neon, which acts as the Owner', () => {
    const pr = more(comment('2', 'NONE', 'REVIEW: PASS'));
    pr.reviews = [{ id: 'R1', author: { login: 'x' }, authorAssociation: 'NONE' }];
    expect(drift(base, pr, issueAt()).items).toEqual([]);
  });

  it('names each thing written meanwhile that is not the pipeline', () => {
    const items = (pr, issue = issueAt()) => drift(base, pr, issue).items;
    expect(items(more(comment('2', 'OWNER', 'hello')))).toEqual([
      'PR #7: comment mới https://github.com/o/r/pull/7#issuecomment-2 ("hello")',
    ]);
    expect(items(more(comment('2', 'OWNER', 'REVIEW-NEON: PASS\nx')))).toHaveLength(1);
    expect(items(more(comment('2', 'OWNER', PASS(H))))).toHaveLength(1);
    const reviewed = prAt({
      reviews: [{ id: 'R1', author: { login: 'o' }, authorAssociation: 'OWNER' }],
    });
    expect(items(reviewed)).toEqual(['PR #7: review GitHub mới R1 của o']);
    expect(items(prAt({ labels: [] }))).toEqual(['PR #7: nhãn đổi']);
    expect(items(prAt({ body: 'Closes #5\nx', title: 'y' }))).toEqual([
      'PR #7: tiêu đề đổi',
      'PR #7: thân đổi',
    ]);
    expect(items(prAt(), issueAt({ labels: [] }))).toEqual(['Issue #5: nhãn đổi']);
    expect(items(prAt({ comments: [comment('1', 'OWNER', 'REVIEW: PASS')] }))).toEqual([
      'PR #7: comment 1 bị sửa hay xóa',
    ]);
    expect(items(prAt({ comments: [] }))).toEqual(['PR #7: comment 1 bị sửa hay xóa']);
  });

  it('calls the run stale when the head moved', () => {
    expect(drift(base, prAt({ headRefOid: B }), issueAt()).stale).toBe(B);
  });

  it('keeps no comment as written in the state file, which Neon can read: a REVIEW of Claude (review #1651)', () => {
    const review = comment('2', 'MEMBER', `${PASS(H)}\nKết luận của phiên review.`);
    const decision = comment('5', 'OWNER', 'Quyết định Owner (02/12): x');
    const then = baseline(more(review), issueAt({ comments: [decision] }));
    expect(JSON.stringify(then)).not.toMatch(/REVIEW|Kết luận|XIN XEM LẠI|Quyết định Owner/);
    const edited = more(comment('2', 'MEMBER', `${PASS(H)}\nKết luận khác.`));
    expect(drift(then, edited, issueAt({ comments: [decision] })).items).toEqual([
      'PR #7: comment 2 bị sửa hay xóa',
    ]);
  });
});

describe('commentBody', () => {
  const at = {
    pr: 7,
    head: H,
    dir: 'C:\\r\\pr-7-aaaaaaa',
    full: 'C:\\r\\pr-7-aaaaaaa\\out\\report.md',
  };
  const summary = { verdict: 'CHANGES', findings: 3, blocking: 2 };

  it('opens with the verdict, then the head, the counts and the folder, then the report', () => {
    expect(commentBody({ ...at, text: 'REVIEW-NEON: CHANGES\nbody', summary })).toBe(
      'REVIEW-NEON: CHANGES\n' +
        'PR #7, head `aaaaaaa`. Phát hiện: 3 (Neon xếp chặn: 2). Thư mục: C:\\r\\pr-7-aaaaaaa.\n\n' +
        'REVIEW-NEON: CHANGES\nbody\n',
    );
  });

  it('cuts a report longer than a GitHub comment and says where the whole one is', () => {
    expect(COMMENT_MAX).toBeLessThanOrEqual(65536);
    const body = commentBody({ ...at, text: 'x'.repeat(500), summary, limit: 300 });
    expect(body.length).toBeLessThanOrEqual(300);
    expect(body).toMatch(/x\n\n… bản đầy đủ ở C:\\r\\pr-7-aaaaaaa\\out\\report\.md$/);
  });

  it('mentions nobody: an @name outside code gets a zero-width space after the @', () => {
    const body = commentBody({ ...at, text: 'see @p2c/domain, `@p2c/db` and a@b.c', summary });
    expect(body).toContain('see @\u200bp2c/domain, `@p2c/db` and a@b.c');
  });

  it('leaves code as it is, so a command copied from the comment still runs (review #1651)', () => {
    const code =
      'run `pnpm --filter @p2c/db test`\n```text\npnpm --filter @p2c/ui test\n```\nthen @me';
    expect(commentBody({ ...at, text: code, summary })).toContain(
      'run `pnpm --filter @p2c/db test`\n```text\npnpm --filter @p2c/ui test\n```\nthen @\u200bme',
    );
  });

  it('changes neither the latest REVIEW nor the review wait when it comes after the REVIEW, PASS or CHANGES', () => {
    const review = comment('2', 'OWNER', PASS(H));
    const pr = prAt({ comments: [review] });
    for (const verdict of ['PASS', 'CHANGES']) {
      const text = `REVIEW-NEON: ${verdict}`;
      const neon = comment(
        '3',
        'OWNER',
        commentBody({ ...at, text, summary: { ...summary, verdict } }),
      );
      const after = prAt({ comments: [review, neon] });
      expect(latestReview(after.comments), verdict).toEqual(latestReview(pr.comments));
      expect(reviewState(after), verdict).toEqual(reviewState(pr));
      expect(reviewState(after), verdict).toMatchObject({ done: true, code: 0 });
    }
  });

  it('is found again by status for its head, only from someone with write access', () => {
    const body = commentBody({ ...at, text: 'REVIEW-NEON: CHANGES', summary });
    const neon = comment('3', 'OWNER', body);
    expect(secondComment([neon], H)).toEqual({ verdict: 'CHANGES', url: neon.url });
    expect(secondComment([neon], 'aaaaaaa')).toEqual({ verdict: 'CHANGES', url: neon.url });
    expect(secondComment([neon], B)).toBe(null);
    expect(secondComment([comment('4', 'NONE', body)], H)).toBe(null);
  });

  it('reads a comment as secondReport of session-core does: CRLF, accents not in NFC, words after the verdict (T-556)', () => {
    const body =
      'REVIEW-NEON: CHANGES (viết tay)\r\nPR #7, head `aaaaaaa`. ' +
      'Phát hiện: 2 (Neon xếp chặn: 1).\r\n\r\n# Báo cáo';
    const neon = comment('5', 'OWNER', body);
    expect(secondComment([neon], H)).toEqual({ verdict: 'CHANGES', url: neon.url });
    expect(secondReport([neon], H)).toEqual({
      verdict: 'CHANGES',
      findings: 2,
      sha: 'aaaaaaa',
      url: neon.url,
      label: 'REVIEW-NEON',
    });
  });
});

describe('the report and comment of GPT (ADR-0001 M20)', () => {
  const gpt = (first = 'REVIEW-GPT: CHANGES') => report(first).replace(/NEON-7-/g, 'GPT-7-');
  const at = {
    pr: 7,
    head: H,
    dir: 'C:\\gr\\pr-7-aaaaaaa',
    full: 'C:\\gr\\own\\pr-7-aaaaaaa.worker\\report.md',
    reviewer: SECOND_REVIEWER.gpt,
  };
  const summary = { verdict: 'CHANGES', findings: 3, blocking: 2 };

  it('reads REVIEW-GPT and counts the ids GPT-<N>-<k>', () => {
    expect(readReport(gpt(), 7, SECOND_REVIEWER.gpt)).toEqual({
      verdict: 'CHANGES',
      findings: 3,
      blocking: 2,
    });
    expect(
      readReport(
        gpt('REVIEW-GPT: PASS').replace(/Chặn: có/g, 'Chặn: không'),
        7,
        SECOND_REVIEWER.gpt,
      ),
    ).toEqual({ verdict: 'PASS', findings: 3, blocking: 0 });
  });

  it('fails a report under the label or ids of the other reviewer', () => {
    expect(readReport(gpt('REVIEW-NEON: CHANGES'), 7, SECOND_REVIEWER.gpt).error).toMatch(
      /chưa xong/,
    );
    expect(readReport(gpt(), 7).error).toMatch(/chưa xong/);
    expect(readReport(gpt(), 7, SECOND_REVIEWER.neon).error).toMatch(/chưa xong/);
    expect(readReport(report('REVIEW-GPT: CHANGES'), 7, SECOND_REVIEWER.gpt).error).toMatch(
      /lệch khuôn/,
    );
  });

  it('opens with REVIEW-GPT, counts as GPT, and prints the model and effort of the session log', () => {
    const text = 'REVIEW-GPT: CHANGES\nbody @me';
    expect(commentBody({ ...at, text, summary, model: 'gpt-6.2-sol', effort: 'xhigh' })).toBe(
      'REVIEW-GPT: CHANGES\n' +
        'PR #7, head `aaaaaaa`. Phát hiện: 3 (GPT xếp chặn: 2). Thư mục: C:\\gr\\pr-7-aaaaaaa.\n' +
        'Model: gpt-6.2-sol, mức xhigh (theo log phiên)\n\n' +
        'REVIEW-GPT: CHANGES\nbody @\u200bme\n',
    );
  });

  it('says the session log could not be read rather than print what is no plain name', () => {
    for (const read of [
      {},
      { model: null, effort: 'xhigh' },
      { model: 'x\n@all', effort: 'xhigh' },
      { model: '--trust', effort: 'xhigh' },
    ]) {
      const body = commentBody({ ...at, text: 'REVIEW-GPT: PASS', summary, ...read });
      expect(body.split('\n')[2], JSON.stringify(read)).toBe('Model: không đọc được log phiên');
    }
  });

  it('is read by its label only, and changes neither the latest REVIEW nor the review wait', () => {
    const body = commentBody({
      ...at,
      text: 'REVIEW-GPT: CHANGES',
      summary,
      model: 'm',
      effort: 'e',
    });
    const posted = comment('3', 'OWNER', body);
    expect(secondComment([posted], H, SECOND_REVIEWER.gpt)).toEqual({
      verdict: 'CHANGES',
      url: posted.url,
    });
    expect(secondComment([posted], H)).toBe(null);
    expect(secondReport([posted], H, 'REVIEW-GPT')).toMatchObject({ findings: 3, sha: 'aaaaaaa' });
    const review = comment('2', 'OWNER', PASS(H));
    const before = prAt({ comments: [review] });
    const after = prAt({ comments: [review, posted] });
    expect(latestReview(after.comments)).toEqual(latestReview(before.comments));
    expect(reviewState(after)).toEqual(reviewState(before));
  });

  it('gives Neon no model line: its comment stays as it was', () => {
    const neon = { ...at, reviewer: SECOND_REVIEWER.neon };
    expect(commentBody({ ...neon, text: 'x', summary, model: 'm', effort: 'e' })).toBe(
      commentBody({ ...at, reviewer: undefined, text: 'x', summary }),
    );
  });
});

describe('statusOf', () => {
  const now = Date.parse('2026-12-02T10:00:00Z');
  const ago = (min) => new Date(now - min * 60000).toISOString();
  const state = (over) => ({
    status: 'running',
    attempts: 1,
    beatAt: ago(1),
    startedAt: ago(5),
    ...over,
  });
  const of = (over, alive = true) => statusOf(over && state(over), { now, alive });

  it('gives the exit code of each state', () => {
    expect(of(null)).toEqual({ code: 4, text: 'none' });
    expect(of({})).toEqual({ code: 2, text: 'running (lần 1)' });
    expect(of({ status: 'quota', resetsAt: '2026-12-02T10:13:00.000Z' })).toEqual({
      code: 2,
      text: 'quota: mở lại lúc 2026-12-02T10:13:00.000Z',
    });
    expect(of({ status: 'starting', beatAt: null, startedAt: ago(1) }, false).code).toBe(2);
    expect(of({ status: 'failed', reason: 'agy exit 1' })).toEqual({
      code: 1,
      text: 'failed: agy exit 1',
    });
    expect(of({ status: 'stale', reason: 'head moved' })).toEqual({
      code: 1,
      text: 'stale: head moved',
    });
    expect(of({ status: 'stopped' }).code).toBe(1);
    expect(of({ status: 'done', dryRun: true, commentUrl: 'C:\\c.md' })).toEqual({
      code: 0,
      text: 'done (dry-run): C:\\c.md',
    });
    expect(of({ status: 'done', dryRun: false }).code).toBe(1);
  });

  it('names the label of the reviewer of the run when it is done with no comment (T-578)', () => {
    expect(of({ status: 'done', dryRun: false, reviewer: 'gpt' }).text).toBe(
      'failed: done mà PR không có comment REVIEW-GPT của head này',
    );
  });

  it('fails a run whose background process is gone, or silent for 10 min, and never restarts it', () => {
    const lost = { code: 1, text: 'failed: tiến trình nền mất' };
    expect(of({}, false)).toEqual(lost);
    expect(of({ status: 'quota' }, false)).toEqual(lost);
    expect(of({ beatAt: ago(11) })).toEqual(lost);
    expect(of({ status: 'starting', beatAt: null, startedAt: ago(3) }, false)).toEqual(lost);
  });
});

describe('parseArgs', () => {
  it('reads the three commands', () => {
    expect(parseArgs(['start', '7'])).toEqual({ cmd: 'start', pr: 7, dryRun: false, sha: null });
    expect(parseArgs(['start', '7', '--dry-run'])).toMatchObject({ dryRun: true });
    expect(parseArgs(['status', '7', '--sha', 'ABCDEF1'])).toMatchObject({ sha: 'abcdef1' });
    expect(parseArgs(['stop', '7'])).toMatchObject({ cmd: 'stop', pr: 7 });
  });

  it('takes the second reviewer of a start, neon or gpt (ADR-0001 M20, T-578)', () => {
    expect(parseArgs(['start', '7', '--reviewer', 'gpt', '--dry-run'])).toEqual({
      ...{ cmd: 'start', pr: 7, dryRun: true, sha: null, reviewer: 'gpt' },
    });
    expect(parseArgs(['start', '7', '--reviewer', 'neon'])).toMatchObject({ reviewer: 'neon' });
  });

  it('refuses anything else, flags of agy among them', () => {
    for (const argv of [
      [],
      ['run', '7'],
      ['start'],
      ['start', '07'],
      ['start', '7', '8'],
      ['stop', '7', '--dry-run'],
      ['status', '7', '--sha'],
      ['status', '7', '--sha', 'xyz'],
      ['start', '7', '--model', 'x'],
      ['start', '7', '--reviewer'],
      ['start', '7', '--reviewer', 'GPT'],
      ['start', '7', '--reviewer', 'codex'],
      ['status', '7', '--reviewer', 'gpt'],
      ['stop', '7', '--reviewer', 'gpt'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toBeTruthy();
    }
  });
});
