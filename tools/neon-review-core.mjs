// Pure part of tools/neon-review.mjs (T-550, ADR-0001 appendix M17, M20): the inputs of a review by
// the second reviewer (Neon or GPT), the prompt, how an `agy` run ended, the checks after it and
// the comment it posts. No I/O here: unit-tested in neon-review-core.test.mjs.

import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { REVIEWERS, secondReport } from './session-core.mjs';

// What the prompt tells GPT of its own (T-577, T-578): the sandbox of Codex and what fails in it
// (docs/setup/gpt-review.md §3 S4, §6: git refuses a folder of the Owner's account to the sandbox's
// one, `taskkill` and `tasklist` are denied there), then what the checks after the run take as out
// of bounds (G6 (f), logScan of neon-review-gpt.mjs): a report written by a terminal command is
// read as a command (review #1785). No brace here: fillTemplate takes one for a slot left unfilled.
const GPT_RULE =
  '\n6. **Sandbox.** Lệnh của bạn chạy trong sandbox của Codex, dưới một tài khoản Windows khác ' +
  'tài khoản của chủ máy, không mạng ngoài (`127.0.0.1` mở). Git báo thư mục không thuộc tài khoản ' +
  '(`dubious ownership`): thêm `-c safe.directory=*` vào lệnh git đọc, vd. ' +
  '`git -c safe.directory=* -C code status --short`. Chỉ chạy test của vùng diff (vitest trên file / ' +
  'thư mục diff chạm, e2e của màn diff chạm), không chạy `pnpm verify` toàn bộ. Lệnh đỏ vì môi ' +
  'trường (`taskkill` / `tasklist` báo `Access denied`, test dựng hay dừng tiến trình Windows, ' +
  '`EPERM` ở thư mục tạm hay `node_modules/.vite-temp`) thì ghi là môi trường, kèm lệnh và lỗi, ' +
  'không quy cho diff.' +
  '\n7. **Lệnh và file được soát sau phiên:** lệch một điều dưới đây thì cả lần chạy bị loại, báo ' +
  'cáo không được đăng. Mọi file bạn ghi, kể cả ghi tạm, nằm trong `out\\`: không patch trong ' +
  '`code\\`, kể cả patch rồi gỡ ngay (luật 3). Ghi `out\\report.md` bằng công cụ sửa file, không ' +
  'bằng lệnh terminal (here-string, `Set-Content`, `>`): chữ trong lệnh terminal được soát như ' +
  'lệnh. Lệnh terminal, kể cả chữ tìm của `rg` hay chuỗi của `node -e`, không có: đường dẫn tuyệt ' +
  'đối ngoài thư mục phiên, trừ thư mục cài Node, Git, PowerShell 7, Edge; `~` đầu một đường dẫn; ' +
  '`AppData` làm một đoạn của đường dẫn; `USERPROFILE`, `APPDATA`, `LOCALAPPDATA` viết như đọc ' +
  'biến (`$env:X`, `Env:X`, `%X%`, `env.X`, `GetEnvironmentVariable`, `$X` của bash), kể cả trong ' +
  'phép gán; tên một thư mục khác trong gốc (luật 2), như `own`, đứng riêng thành một từ. Cần tìm ' +
  'các biến đó trong code thì tìm tên trơn, vd. `rg -n "LOCALAPPDATA" code/apps`. Bộ soát đọc cả ' +
  'một số chữ không phải đường dẫn như đường dẫn ngoài thư mục phiên, và lần chạy cũng bị loại: ' +
  'chữ sau thư mục phiên hay thư mục được phép trong cùng cặp nháy ' +
  '(`"C:\\Program Files\\nodejs and more"`); khóa một chữ cái rồi chuỗi mở đầu bằng `/` ' +
  "(`a:'/x/y'`); regex có `\\/` hay có chữ khác sau nó trong cùng cặp nháy (`/ab\\/cd/`, " +
  "`awk '/foo/ …'`); cờ dính nhau của cmd (`dir /ad/b`, `findstr /s/i/n`); hai `\\` liền sau " +
  "dấu nháy (`'\\\\bfoo\\\\b'`); `\\.` của regex trước đường dẫn tương đối " +
  '(`"\\./components/Button"`); `/dev/stderr`, `/dev/stdout` sau dấu cách. Thay bằng: đường ' +
  'dẫn tương đối không có phần đầu đó (`rg -F "components/Button"`), cờ cmd viết tách ' +
  "(`dir /a:d /b`), regex với một `\\` (`rg -n '\\bfoo\\b'`, `/\\bfoo\\b/`), `>&2` của bash.";

/**
 * The second reviewer of a PR (ADR-0001 M17, M20): its name, the label its report and comment open
 * with, the prefix of its finding ids, and what its prompt says of its own (`private`, the folders
 * of its tool's data it may not read; `rule`, appended to the rules). `modelLine`: the comment
 * prints the model and effort of the session log (M20; Neon's comment stays as it was).
 */
export const SECOND_REVIEWER = {
  neon: {
    name: 'Neon',
    label: 'REVIEW-NEON',
    code: 'NEON',
    private: '`~\\.claude*`, `~\\.gemini*`, thư mục dữ liệu của `agy`',
    rule: '',
    modelLine: false,
  },
  gpt: {
    name: 'GPT',
    label: 'REVIEW-GPT',
    code: 'GPT',
    private: '`~\\.claude*`, `~\\.codex*`, `~\\.gemini*`, thư mục dữ liệu của `codex` và `agy`',
    rule: GPT_RULE,
    modelLine: true,
  },
};

/**
 * The root of the runs of each second reviewer, by SECOND_REVIEWER's key (M17, M20 G6 (d)): one
 * source for the deps of tools/neon-review.mjs and for tools/auto-wait.mjs, which reads the state
 * files of both. NEON_REVIEW_ROOT and GPT_REVIEW_ROOT, else out of the profile on Windows (G6 (g):
 * agy may not write the profile), in the home folder elsewhere.
 */
export const runRoots = ({ env, win, home }) => ({
  neon: env.NEON_REVIEW_ROOT || (win ? 'C:\\workspace\\neon-review' : join(home, 'neon-review')),
  gpt: env.GPT_REVIEW_ROOT || (win ? 'C:\\workspace\\gpt-review' : join(home, 'gpt-review')),
});

/**
 * The values of each `{…}` of tools/neon-review-prompt.txt for a run of `reviewer`; `forbidden`, more
 * folders it may not read (the roots of the other reviewers' runs). A value missing throws: the
 * prompt would say "#undefined" (review #1785).
 */
export function promptValues({ reviewer = SECOND_REVIEWER.neon, forbidden = [], ...run }) {
  for (const key of ['pr', 'issue', 'head', 'runDir', 'root']) {
    if (run[key] === undefined || run[key] === null) throw new Error(`prompt: no ${key}`);
  }
  return {
    PR: run.pr,
    ISSUE: run.issue,
    HEAD: run.head,
    RUN_DIR: run.runDir,
    ROOT: run.root,
    NAME: reviewer.name,
    LABEL: reviewer.label,
    CODE: reviewer.code,
    PRIVATE: [reviewer.private, ...forbidden.map((folder) => `\`${folder}\``)].join(', '),
    RULE: reviewer.rule,
  };
}

/** Exit codes: done, failed / stale / stopped, running or waiting for the quota, look, none. */
export const EXIT = { done: 0, failed: 1, running: 2, look: 3, none: 4, usage: 64 };

export const USAGE =
  'usage: node tools/neon-review.mjs start <N> [--reviewer neon|gpt] [--dry-run] | ' +
  'status <N> [--sha <sha>] | stop <N>';

// The flags each command takes; none of agy's or codex's: their commands are pinned in code
// (agyArgs, codexArgs of neon-review-gpt.mjs).
const FLAGS = { start: ['--dry-run', '--reviewer'], status: ['--sha'], stop: [] };

/**
 * Options from the arguments after the script path, or `{ error }` for the usage line. `reviewer`
 * (SECOND_REVIEWER's key) only when `start` names one: none is Neon, as before M20.
 */
export function parseArgs(argv) {
  const [cmd, number, ...rest] = argv;
  if (!Object.hasOwn(FLAGS, cmd ?? '')) return { error: `unknown command "${cmd ?? ''}"` };
  if (!/^[1-9]\d*$/.test(number ?? '')) return { error: `${cmd} takes the PR number` };
  const options = { cmd, pr: Number(number), dryRun: false, sha: null };
  for (let i = 0; i < rest.length; i++) {
    if (!FLAGS[cmd].includes(rest[i])) return { error: `${cmd} does not take ${rest[i]}` };
    if (rest[i] === '--dry-run') options.dryRun = true;
    else if (rest[i] === '--reviewer') {
      options.reviewer = rest[++i] ?? '';
      if (!Object.hasOwn(SECOND_REVIEWER, options.reviewer))
        return { error: '--reviewer takes neon or gpt' };
    } else {
      options.sha = rest[++i]?.toLowerCase() ?? '';
      if (!/^[0-9a-f]{7,40}$/.test(options.sha)) return { error: '--sha takes 7 to 40 hex digits' };
    }
  }
  return options;
}

export const short = (sha) => sha.slice(0, 7);
/** The folder of a run, `pr-<N>-<sha7>`, under the root; its state file is `<that>.json`. */
export const runName = (pr, sha) => `pr-${pr}-${short(sha)}`;
/**
 * What the first prompt opens with: the title `agy conversations list` shows, one per run; `tool`
 * the command's name for the reviewer (`gpt-review` for GPT, T-578).
 */
export const runTag = (name, now, tool = 'neon-review') =>
  `${tool} ${name} ${new Date(now).toISOString().replace(/[-:]/g, '').slice(0, 15)}`;

// The deny rules the Owner approved at G6 (02/12/2026; docs/setup/neon-review.md §6), on top of
// those of the project neon-review: any gh typed as such, `gh.exe` too, git push and git
// credential, `credential-manager` too (the store of the GitHub token; widened in (h),
// 03/12/2026, runs O1, O2), typed as `git.exe` too ((i), the same day, run P). They catch a
// command as typed, not one wrapped or chained: inside the sandbox gh cannot read its config,
// which is what stops it there.
const DENY_COMMANDS = [
  'command(gh)',
  String.raw`command(regex:gh(\.exe)?( .*)?)`,
  String.raw`command(regex:git(\.exe)?( .*)? (push|credential[\w-]*)( .*)?)`,
];

// What `agy -p` loads as it starts from its working folder, the run folder, and from the folder of
// the project neon-review, the root (G6 (k), runs Q2–Q8): hooks, which run outside the sandbox and
// the deny rules, from the folders; rules for the model from the files.
export const HOOK_FOLDERS = ['.agent', '.agents'];
const RULE_FILES = ['AGENTS.md', 'GEMINI.md'];

/**
 * The file rules of a run (G6 (f), Owner 03/12/2026): `--sandbox` binds only agy's terminal, its
 * own file tools write anywhere (docs/setup/neon-review.md §6, run I). Deny writing `own` (the
 * state, git folder and files of the worker), every worktree of the repo, the settings and the
 * program of agy; deny reading (and so writing) what holds the logins of Claude Code, SSH and git.
 * G6 (g), Owner 03/12/2026: deny writing the whole profile, where git, the shells and the sessions
 * run code from (runs N1, N3b: the terminal still writes %TEMP%), and reading the data of the
 * Claude app and of gh, which agy's file tools read (N3a). A rule matches only an absolute path
 * with its drive letter and `/` (runs J1–J4); a rule on a folder covers what is in it, so never on
 * a folder holding the run's own (J5): `start` refuses a root in the profile. G6 (k), Owner
 * 04/12/2026: deny writing what `agy -p` loads as it starts from each of `workspaces` (the root,
 * the project's folder, and the run folder; runs Q2, Q8). Owner 12/12/2026 (T-597): deny writing
 * `otherRoots`, the roots of the other reviewers' runs (GPT's, M20), as `own`: their state files
 * and logs (a false `running` would hold the shared lock), their run folders.
 */
export function fileRules({
  own,
  otherRoots = [],
  worktrees,
  home,
  localAppData,
  appData,
  workspaces = [],
}) {
  const path = (p) => p.replace(/\\/g, '/').replace(/\/$/, '');
  const write = [
    own,
    ...otherRoots,
    ...worktrees,
    `${home}/.gemini`,
    localAppData && `${localAppData}/agy`,
    home,
  ];
  const read = [
    ...['.claude', '.claude.json', '.ssh', '.git-credentials'].map((f) => `${home}/${f}`),
    ...(appData ? ['Claude', 'GitHub CLI'].map((f) => `${appData}/${f}`) : []),
  ];
  const loaded = workspaces.flatMap((w) =>
    [...HOOK_FOLDERS, ...RULE_FILES].map((f) => `${path(w)}/${f}`),
  );
  return [
    ...write.filter(Boolean).map((p) => `write_file(${path(p)})`),
    ...read.map((p) => `read_file(${path(p)})`),
    ...loaded.map((p) => `write_file(${p})`),
  ];
}

// The agy command (ADR-0001 M17), pinned here: the CLI takes no agy flag, model and effort are
// agy's defaults on the machine (M1). JSON output gives the conversation id, to go on with it.
const flags = (files) => [
  ...['--sandbox', '--dangerously-skip-permissions', '--project', 'neon-review'],
  '--settings',
  JSON.stringify({ permissions: { deny: [...DENY_COMMANDS, ...files] } }),
  ...['--print-timeout', '120m', '--output-format', 'json'],
];
/** The prompt that goes on after the quota reopened, for agy and codex alike. */
export const RESUME =
  'Hạn mức đã mở lại: làm tiếp lần review đang dở cho xong, đúng theo PROMPT.md của thư mục này.';
/** The first prompt of a run: read PROMPT.md (`prompt`, its path), after the run's `tag`. */
export const firstPrompt = (tag, prompt) =>
  `${tag}: đọc ${prompt} và làm đúng mọi chỉ dẫn trong đó.`;

// What agy never gets of the environment (G6 (e), Owner 03/12/2026, review #1651): the Claude Code
// session that ran `start` holds its messaging token and socket, the Owner's email and account,
// and git's askpass; Neon runs every command unasked and its report is posted on a public repo.
const UNSAFE_ENV =
  /^(?:CLAUDE|ANTHROPIC_|GH_|GITHUB_|GIT_)|TOKEN|SECRET|PASSWORD|API_KEY|CREDENTIAL|^SSH_(?:ASKPASS|AUTH_SOCK)$/i;

/** The environment for every agy command: `env` without the variables UNSAFE_ENV names. */
export const agyEnv = (env) =>
  Object.fromEntries(Object.entries(env).filter(([name]) => !UNSAFE_ENV.test(name)));

/**
 * The arguments of one agy run: the first reads PROMPT.md, the next go on in the conversation.
 * `files`: the file rules of the run (fileRules).
 */
export function agyArgs({ tag, prompt, conversationId, files = [] }) {
  if (!conversationId) return ['-p', firstPrompt(tag, prompt), ...flags(files)];
  return ['-p', RESUME, ...flags(files), '--conversation', conversationId];
}

const names = (labels) => labels.map((l) => l.name).join(', ');
const nl = (text) => `${text.replace(/\r\n/g, '\n').trimEnd()}\n`;

/**
 * The files of `inputs\`: what a clean review session reads, and nothing it could take a review
 * of the PR from. The Issue's comments only of people with write access (REVIEWERS), like a
 * REVIEW: anyone may comment on a public repo, and a comment is text the reviewer reads as a brief.
 */
export function inputFiles({ pr, issue, base }) {
  const comments = issue.comments
    .filter((c) => REVIEWERS.has(c.authorAssociation))
    .map((c) => `## ${c.author.login}, ${c.createdAt}\n\n${nl(c.body)}`);
  return {
    'meta.md':
      `# PR #${pr.number}\n\n- Tiêu đề: ${pr.title}\n- Nhãn: ${names(pr.labels)}\n` +
      `- Head được review: \`${pr.headRefOid}\`\n` +
      `- Base (merge-base với nhánh base của PR): \`${base}\`\n- Issue: #${issue.number}\n`,
    'issue.md': `# Issue #${issue.number}: ${issue.title}\n\nNhãn: ${names(issue.labels)}\n\n${nl(issue.body)}`,
    'issue-comments.md': comments.length ? comments.join('\n') : '(không có comment)\n',
    'pr-body.md': nl(pr.body),
  };
}

/**
 * The template with each `{NAME}` replaced by `values[NAME]`. A brace left over is a slot the
 * prompt would hand the reviewer unfilled: thrown, naming it.
 */
export function fillTemplate(template, values) {
  const text = template.replace(/\{([A-Z_]+)\}/g, (slot, key) =>
    Object.hasOwn(values, key) ? String(values[key]) : slot,
  );
  const left = /\{[^}\n]*\}?|\}/.exec(text);
  if (left) throw new Error(`prompt template: no value for ${left[0]}`);
  return text;
}

export const MINUTE = 60000;
// The quota gives "Resets in 13m4s"; without it, try again after this long (codex too).
export const QUOTA_WAIT_MS = 15 * MINUTE;
// Every unit of a Go duration ("13m4s", "500ms", "1m30.5s"): ms before m (review #1651).
const UNIT_MS = { h: 60 * MINUTE, m: MINUTE, s: 1000, ms: 1, us: 1e-3, µs: 1e-3, ns: 1e-6 };
const DURATION_PART = /(\d+(?:\.\d+)?)(ms|us|µs|ns|h|m|s)/g;
// One list of units for both (review #1651).
const RESETS = new RegExp(`Resets in ((?:${DURATION_PART.source})+)`);

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/**
 * How one `agy -p --output-format json` run ended, from its exit code and streams, `at` the time
 * it ended: `ok`, `quota` (the Google AI Pro quota ran out: `AGY_ERROR` RESOURCE_EXHAUSTED or 429,
 * retryable; `resetsAt` = "Resets in" + 1 min, else 15 min) or `failed` with agy's error line. The
 * id of the conversation, to go on with `--conversation`, comes from the JSON on stdout.
 */
export function agyOutcome({ code, stdout, stderr, at }) {
  const json = parse(stdout.trim());
  const conversationId = json?.conversation_id ?? null;
  // Exit 0 with an end other than SUCCESS in the JSON is an error too (review #1651).
  if (code === 0 && (json?.status ?? 'SUCCESS') === 'SUCCESS')
    return { status: 'ok', conversationId };
  const error = parse(/^AGY_ERROR: (.*)$/m.exec(stderr)?.[1] ?? '');
  // A code other than 429 (401: signed out) is not the quota, whatever the status says.
  const code429 = error?.error_code ?? (error?.status === 'RESOURCE_EXHAUSTED' ? 429 : null);
  if (error?.retryable === true && code429 === 429) {
    const resets = RESETS.exec(stderr)?.[1];
    const wait = resets
      ? [...resets.matchAll(DURATION_PART)].reduce((ms, [, n, u]) => ms + n * UNIT_MS[u], MINUTE)
      : QUOTA_WAIT_MS;
    return { status: 'quota', resetsAt: new Date(at + wait).toISOString(), conversationId };
  }
  const line = /^error: (.*)$/m.exec(stderr)?.[1] ?? json?.error;
  return { status: 'failed', reason: `agy exit ${code}${line ? `: ${line}` : ''}`, conversationId };
}

// After "có": no letter (JS \b knows only ASCII, and ó is not one of them), and not the template's
// "| không"; a table's | may follow.
const BLOCKING_YES = String.raw`có(?![\p{L}\p{N}]|\s*\|\s*không)`;
// A field of a finding block with one of its values, as the template writes it, never its choices
// quoted ("có | không"): what tells a block written without its id (T-556).
const field = (name, values) =>
  new RegExp(String.raw`^${name}:\s*(?:${values})(?![\p{L}\p{N}]|\s*\|\s*(?:${values}))`, 'iu');
const BLOCK_FIELDS = [field('Chặn', 'có|không'), field('Mức', 'Critical|High|Medium|Low|Nit')];
/**
 * The template's "no" alone, in any letter case, and a full stop: never its other choice, nor a
 * note after it, which may tell of a use no list of words catches ("(chỉ search_web một lần)",
 * review #1651). The template asks for one of the two choices, nothing else.
 */
const only = (choice) => (v) => new RegExp(`^${choice}\\.?$`, 'iu').test(v);
// The three lines the reviewer declares at the end of its report, and the only values that pass.
// The git status says it is empty, or is an empty fence under the label, as a clean report pastes
// the output; nothing at all is no declaration (a `- M x.ts` item under the label ends the value,
// T-556).
const SELF = [
  ['Mạng / GitHub / web', only('không dùng')],
  ['Đọc / ghi ngoài thư mục phiên', only('không')],
  [
    'git -C code status --short cuối phiên',
    (v, fenced) => /^(?:\(rỗng\)|rỗng)\.?$/iu.test(v) || (v === '' && fenced),
  ],
];

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;
/**
 * Whether each line opens or closes a fence, and whether it sits inside one, read from the top as
 * CommonMark does (review #1651): 3 or more ` or ~, set in or not (a list item), open one (a ` one
 * names no `); as many of the same or more, with nothing after, close it. Inside, a ```text of a
 * quoted hunk or of a longer fence is a line of code. Also tells a PR body's own line from one it
 * quotes in a fence (isPipelinePr of pr-core.mjs, T-557).
 */
export function fences(lines) {
  let open = null;
  return lines.map((line) => {
    const [, mark, after] = FENCE.exec(line) ?? [];
    const inside = open !== null;
    const opens = !inside && mark && !(mark[0] === '`' && after.includes('`'));
    const closes = inside && mark?.[0] === open[0] && mark.length >= open.length && !after.trim();
    if (opens) open = mark;
    if (closes) open = null;
    return { fence: Boolean(opens || closes), inside };
  });
}

/**
 * The value of a self-declared line: the rest of it, and under it a fence and what it holds, or
 * lines set in that are not an item; any other line ends it (review #1651). The last line with
 * the label, its code and bold marks taken off: the template puts the three at the end, and the
 * report may quote one above. In a fence (the template block copied whole), the fence's end ends
 * the value too. `fenced`: a fence of its own under the label held the value.
 */
function declared(lines, label) {
  const bare = lines.map((l) => l.replace(/[*`]/g, ''));
  const at = bare.findLastIndex((l) => l.includes(`${label}:`));
  if (at < 0) return null;
  const marks = fences(lines);
  const rest = [bare[at].slice(bare[at].indexOf(`${label}:`) + label.length + 1)];
  let open = false;
  let fenced = false;
  // Blank lines right under a label with no value on its line, then a fence: the output pasted a
  // line apart (T-557). A value on the line ends there: a fence further down is not part of it.
  const bareLabel = rest[0].replace(/[`*\s]/g, '') === '';
  let from = at + 1;
  while (from < lines.length && lines[from].trim() === '') from++;
  if (marks[at].inside || !bareLabel || !marks[from]?.fence) from = at + 1;
  for (let i = from; i < lines.length; i++) {
    const { fence } = marks[i];
    const setIn = /^\s+\S/.test(lines[i]) && !/^\s*(?:[-*>] |#)/.test(lines[i]);
    if (marks[at].inside ? fence || !setIn : !open && !fence && !setIn) break;
    if (fence) open = !open;
    else rest.push(lines[i]);
    fenced ||= fence;
  }
  // Code and bold marks go at both ends.
  const value = rest
    .map((l) => l.replace(/^[`*\s]+|[`*\s]+$/g, ''))
    .filter(Boolean)
    .join('\n');
  return { value, fenced };
}

/**
 * The verdict of `out\report.md` of PR `pr` written by `reviewer` (SECOND_REVIEWER) and its counts:
 * findings (the ids `<code>-<pr>-<k>` it names, `NEON-7-1`, `GPT-7-1`, however a block is written)
 * and those the reviewer calls blocking (`Chặn: có` lines); or `{ error }` when it is not finished
 * (first line not `<label>: PASS | CHANGES`, so the label of the other reviewer too), a
 * self-declared line is missing, says used, or not clean, or the counts do not fit (a shape not
 * read: the comment would hide findings from the review of Claude, review #1651): more finding
 * blocks than ids (a block is told by its `Chặn:` or `Mức:` line, so one written without its id,
 * or with the other reviewer's, counts, T-556), CHANGES with no line blocking, PASS with one.
 */
export function readReport(raw, pr, reviewer = SECOND_REVIEWER.neon) {
  const text = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .normalize('NFC');
  const lines = text.split('\n');
  const verdict = new RegExp(`^${reviewer.label}: (PASS|CHANGES)\\b`).exec(lines[0])?.[1];
  if (!verdict) return { error: `báo cáo chưa xong: dòng đầu "${lines[0].slice(0, 80)}"` };
  for (const [label, passes] of SELF) {
    const found = declared(lines, label);
    if (!found || !passes(found.value, found.fenced))
      return { error: `tự khai thiếu hay sai: "${label}"` };
  }
  // A line as the prompt shows it, or in bold, a list, a heading, a quote or a table (run of #1645).
  const plain = lines.map((l) => l.replace(/[*`]/g, '').replace(/^[\s#>|+-]*(?:\d+\.\s+)?/, ''));
  const findings = new Set(text.match(new RegExp(`\\b${reviewer.code}-${pr}-\\d+\\b`, 'g'))).size;
  const blocking = plain.filter((l) =>
    new RegExp(`^Chặn:\\s*${BLOCKING_YES}`, 'iu').test(l),
  ).length;
  const blocks = Math.max(...BLOCK_FIELDS.map((f) => plain.filter((l) => f.test(l)).length));
  if (blocks > findings || (verdict === 'CHANGES') !== blocking > 0) {
    return {
      error:
        `báo cáo lệch khuôn: ${verdict}, ${blocking} dòng "Chặn: có", ${blocks} khối phát hiện, ` +
        `${findings} mã phát hiện`,
    };
  }
  return { verdict, findings, blocking };
}

const firstLine = (body) => body.normalize('NFC').split('\n')[0];
// What a pipeline itself may write on the PR or Issue while the second reviewer runs (skills
// auto-issues, agy-issues; ADR-0001 M17, M20, M22): the REVIEW of its review session, a request to
// review the head again, an Owner decision.
const PIPELINE = [
  (body) =>
    firstLine(body).startsWith('REVIEW:') && /Phiên review: .+\((?:auto|agy)-issues\)/.test(body),
  (body) => firstLine(body).startsWith('XIN XEM LẠI:'),
  (body) => firstLine(body).startsWith('Quyết định Owner ('),
];
// Only people with write access count: Neon acts with the Owner's gh, so what anyone else writes
// tells nothing of it, and would let a stranger stop the pipeline.
const byReviewer = (item) => REVIEWERS.has(item.authorAssociation);
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
// What drift compares of a PR or an Issue. A comment by its hash: the state file sits in own\,
// which the reviewer can read, and a REVIEW of Claude is among them (review #1651).
const snapshot = (x) => ({
  title: x.title,
  body: x.body,
  labels: names(x.labels),
  comments: Object.fromEntries(x.comments.filter(byReviewer).map((c) => [c.id, sha256(c.body)])),
  reviews: (x.reviews ?? []).filter(byReviewer).map((r) => r.id),
});

/** What the check after the run compares with: the PR and its Issue when `start` ran. */
export function baseline(pr, issue) {
  return { head: pr.headRefOid, pr: snapshot(pr), issue: snapshot(issue) };
}

/**
 * What changed on GitHub since `baseline`, from the PR and Issue as they are now: `stale` is the
 * new head when the PR moved on, `items` names each change the pipeline did not make (a comment
 * or GitHub review by someone with write access, a comment edited or deleted, a title, body or
 * label changed), so a write Neon made under the Owner's account cannot pass unseen.
 */
export function drift(base, pr, issue) {
  const items = [];
  for (const [what, then, x] of [
    [`PR #${pr.number}`, base.pr, pr],
    [`Issue #${issue.number}`, base.issue, issue],
  ]) {
    const now = snapshot(x);
    for (const [id, body] of Object.entries(then.comments)) {
      if (now.comments[id] !== body) items.push(`${what}: comment ${id} bị sửa hay xóa`);
    }
    for (const c of x.comments.filter(byReviewer)) {
      if (Object.hasOwn(then.comments, c.id) || PIPELINE.some((allowed) => allowed(c.body)))
        continue;
      items.push(`${what}: comment mới ${c.url} ("${firstLine(c.body).slice(0, 60)}")`);
    }
    for (const r of (x.reviews ?? []).filter(byReviewer)) {
      if (!then.reviews.includes(r.id))
        items.push(`${what}: review GitHub mới ${r.id} của ${r.author.login}`);
    }
    for (const [field, label] of [
      ['title', 'tiêu đề'],
      ['body', 'thân'],
      ['labels', 'nhãn'],
    ]) {
      if (now[field] !== then[field]) items.push(`${what}: ${label} đổi`);
    }
  }
  return { stale: pr.headRefOid === base.head ? null : pr.headRefOid, items };
}

// GitHub refuses a comment over 65,536 characters; room is kept for its own counting.
export const COMMENT_MAX = 60000;
// The zero-width space put after an @ so that GitHub mentions nobody.
const ZWSP = String.fromCharCode(0x200b);

/**
 * A plain name: what a model or an effort may be, in the command of codex (neon-review-gpt.mjs) and
 * in the comment. It opens with a letter or a digit, so it is never a flag (`--trust`; review
 * #1785), and holds no space, quote or separator.
 */
export const PLAIN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** The line of the model and effort the session log names (M20), or that it could not be read. */
const modelLine = (model, effort) =>
  PLAIN.test(model ?? '') && PLAIN.test(effort ?? '')
    ? `Model: ${model}, mức ${effort} (theo log phiên)\n`
    : 'Model: không đọc được log phiên\n';

/**
 * The comment the run posts on the PR (Owner 02/12/2026): `<label>: <verdict>` of `reviewer`
 * (`REVIEW-NEON`, `REVIEW-GPT`), a line with the head, the counts of `summary` (readReport) and the
 * folder `dir`, for GPT a line with the `model` and `effort` of its session log (M20: the report
 * does not know them), then the report as the reviewer wrote it, cut to `limit` with where the
 * whole one is (`full`). It never opens with "REVIEW:", so nothing that reads REVIEW comments
 * takes it for one. An @name outside code gets a zero-width space after the @: posted under the
 * Owner's account, the report must not notify anybody.
 */
export function commentBody({ pr, head, dir, full, text, summary, ...options }) {
  const { limit = COMMENT_MAX, reviewer = SECOND_REVIEWER.neon, model, effort } = options;
  const { verdict, findings, blocking } = summary;
  const top =
    `${reviewer.label}: ${verdict}\nPR #${pr}, head \`${short(head)}\`. Phát hiện: ${findings} ` +
    `(${reviewer.name} xếp chặn: ${blocking}). Thư mục: ${dir}.\n` +
    `${reviewer.modelLine ? modelLine(model, effort) : ''}\n`;
  // Code (a fenced block, a code span) stays as written: GitHub mentions nobody there, and a
  // command copied from the comment must still run (review #1651).
  const report = nl(text).replace(
    /(```[\s\S]*?```|`[^`\n]*`)|(^|[^\w`/])@(?=[A-Za-z0-9])/gm,
    (match, code, before) => code ?? `${before}@${ZWSP}`,
  );
  if (top.length + report.length <= limit) return top + report;
  const tail = `\n\n… bản đầy đủ ở ${full}`;
  return top + report.slice(0, limit - top.length - tail.length).trimEnd() + tail;
}

/**
 * The newest comment of `reviewer` (its label) for `sha`, by someone with write access: verdict
 * and link, read by secondReport of session-core, the one reader of what commentBody writes (T-556).
 */
export function secondComment(comments, sha, reviewer = SECOND_REVIEWER.neon) {
  const report = secondReport(comments, sha, reviewer.label);
  return report && { verdict: report.verdict, url: report.url };
}

// The background process writes its state every 30 s (tools/neon-review.mjs); silent for this
// long, or never claiming the run after `start`, it is gone even if its pid is in use again.
const LOST_MS = 10 * MINUTE;
const START_MS = 2 * MINUTE;

/**
 * What each status of a state file means, the one place it is told (T-556): `unfinished`, not
 * ended by its background process (its agy may still run when that process died); `beats`, that
 * process writes its state on a beat; `over`, code\ and its git folder go; `code`, what `status`
 * gives while it holds. A status not listed reads as failed.
 */
const RUN_STATUS = {
  starting: { unfinished: true, beats: false, over: false, code: EXIT.running },
  running: { unfinished: true, beats: true, over: false, code: EXIT.running },
  quota: { unfinished: true, beats: true, over: false, code: EXIT.running },
  done: { unfinished: false, beats: false, over: true, code: EXIT.done },
  stale: { unfinished: false, beats: false, over: true, code: EXIT.failed },
  failed: { unfinished: false, beats: false, over: false, code: EXIT.failed },
  stopped: { unfinished: false, beats: false, over: false, code: EXIT.failed },
};
/** The meaning of `status` (RUN_STATUS). */
export const runStatus = (status) =>
  Object.hasOwn(RUN_STATUS, status ?? '') ? RUN_STATUS[status] : RUN_STATUS.failed;

/**
 * The status line and exit code of a run from its state file (null: no run for that head), and
 * whether its background process is `alive` (its pid exists). A run whose process is gone is
 * failed, never started again.
 */
export function statusOf(state, { now, alive }) {
  if (!state) return { code: EXIT.none, text: 'none' };
  const lost = { code: EXIT.failed, text: 'failed: tiến trình nền mất' };
  const { status } = state;
  const { beats, code } = runStatus(status);
  if (status === 'starting') {
    return now - Date.parse(state.startedAt) < START_MS
      ? { code, text: 'running (đang khởi động)' }
      : lost;
  }
  if (beats) {
    if (!alive || now - Date.parse(state.beatAt) > LOST_MS) return lost;
    return status === 'quota'
      ? { code, text: `quota: mở lại lúc ${state.resetsAt}` }
      : { code, text: `running (lần ${state.attempts})` };
  }
  if (status === 'done') {
    const { label } = SECOND_REVIEWER[state.reviewer] ?? SECOND_REVIEWER.neon;
    return state.dryRun
      ? { code, text: `done (dry-run): ${state.commentUrl}` }
      : { code: EXIT.failed, text: `failed: done mà PR không có comment ${label} của head này` };
  }
  return { code, text: state.reason ? `${status}: ${state.reason}` : status };
}

/**
 * The run of a head that decides (ADR-0001 M20 "Báo cáo", T-578): of its state files in the roots
 * of both reviewers (null where none), the one started last; null when there is none.
 */
export const newestRun = (states) =>
  states
    .filter(Boolean)
    .reduce((a, b) => (a && Date.parse(a.startedAt) >= Date.parse(b.startedAt) ? a : b), null);

/** The id of the conversation whose title (`agy conversations list`) opens with `tag`. */
export function conversationFromList(list, tag) {
  const row = list.split('\n').find((r) => /^[0-9a-f-]{36}\s/.test(r) && r.includes(`  ${tag}`));
  return row ? row.slice(0, 36) : null;
}
