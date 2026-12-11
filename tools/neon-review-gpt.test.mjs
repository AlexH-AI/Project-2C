import { describe, expect, it } from 'vitest';
import {
  codexArgs,
  codexEnv,
  codexModel,
  codexOutcome,
  hooksFound,
  logScan,
  secretScan,
  sessionInfo,
  threadOf,
} from './neon-review-gpt.mjs';

const RUN = 'C:\\gr\\pr-7-aaaaaaa';
const THREAD = '01a25b47-a09b-70d2-bcd6-8f9e6205efa0';
const words = (...lines) => lines.join(' ').split(' ');

describe('codexArgs', () => {
  // docs/setup/gpt-review.md §2, word for word: the flags of the trial (runs E1–E5, R1, R2).
  const PINNED = words(
    '--ignore-user-config --ignore-rules -m gpt-6.2-sol -c model_reasoning_effort="xhigh"',
    '-c windows.sandbox="elevated" -c default_permissions=":workspace" -c approval_policy="never"',
    '-c web_search="disabled" -c shell_environment_policy.ignore_default_excludes=false',
    '-c skills.include_instructions=false -c skills.bundled.enabled=false -c agents.enabled=false',
    '-c project_doc_max_bytes=0',
    '--disable apps --disable plugins --disable multi_agent --disable image_generation',
    '--disable goals --disable tool_suggest --disable browser_use --disable computer_use',
    '--disable in_app_browser',
    '--skip-git-repo-check --json -o C:\\gr\\own\\pr-7-aaaaaaa.worker\\last.md',
  );
  const at = { model: 'gpt-6.2-sol', effort: 'xhigh', own: 'C:\\gr\\own', runDir: RUN };

  it('pins the flags of the trial, the run folder, and the prompt on stdin', () => {
    expect(codexArgs(at)).toEqual(['exec', ...PINNED, '-C', RUN, '-']);
  });

  it('goes on in the same chat with the same flags, the thread and no -C', () => {
    expect(codexArgs({ ...at, resume: THREAD })).toEqual([
      'exec',
      'resume',
      ...PINNED,
      THREAD,
      '-',
    ]);
  });

  it('puts the model and the effort where the trial had them', () => {
    const args = codexArgs({ ...at, model: 'gpt-6.2-astra', effort: 'high' });
    expect(args.slice(3, 7)).toEqual(words('-m gpt-6.2-astra -c model_reasoning_effort="high"'));
  });

  it('never has a flag that lifts the sandbox, trusts the folder or adds file rules', () => {
    const banned = words(
      '--trust --dangerously-bypass-approvals-and-sandbox --dangerously-bypass-hook-trust',
      '--sandbox -s --full-auto',
    );
    for (const args of [codexArgs(at), codexArgs({ ...at, resume: THREAD })]) {
      for (const flag of banned) expect(args, flag).not.toContain(flag);
      expect(args.join(' ')).not.toMatch(/filesystem|deny/i);
    }
  });

  it('refuses a model, an effort or a thread that is not a plain name', () => {
    expect(() => codexArgs({ ...at, model: 'gpt" -c x="y' })).toThrow('model');
    expect(() => codexArgs({ ...at, effort: 'high --trust' })).toThrow('effort');
    expect(() => codexArgs({ ...at, resume: `${THREAD} --trust` })).toThrow('thread');
  });

  it('refuses a model or an effort that opens with a dash: a flag never gets in (review #1785)', () => {
    const flag = '--dangerously-bypass-approvals-and-sandbox';
    expect(() => codexArgs({ ...at, model: flag })).toThrow('model');
    expect(() => codexArgs({ ...at, effort: '-s' })).toThrow('effort');
    expect(() => codexArgs({ ...at, model: '.hidden' })).toThrow('model');
  });
});

describe('codexEnv', () => {
  it('drops what agyEnv drops and the variables of OpenAI, Codex and Antigravity, in any case', () => {
    const kept = words('PATH SystemRoot TEMP USERPROFILE NOT_OPENAI');
    const dropped = words(
      'CLAUDE_CODE_MESSAGING_TOKEN CLAUDECODE ANTHROPIC_BASE_URL GH_TOKEN GITHUB_TOKEN GIT_ASKPASS',
      'npm_config__authToken MY_SECRET_X DB_PASSWORD GEMINI_API_KEY AWS_CREDENTIALS_FILE',
      'SSH_ASKPASS SSH_AUTH_SOCK OPENAI_BASE_URL openai_org CODEX_HOME Codex_Sandbox',
      'ANTIGRAVITY_EDITOR',
    );
    const env = Object.fromEntries([...dropped, ...kept].map((name) => [name, 'x']));
    expect(Object.keys(codexEnv(env))).toEqual(kept);
    expect(env.OPENAI_BASE_URL).toBe('x');
  });
});

describe('codexModel', () => {
  const DEFAULT = { model: 'gpt-6.2-sol', effort: 'xhigh' };

  it('reads the two keys at the top of the config, before its first table', () => {
    const toml = [
      '# Owner',
      'model = "gpt-6.2-astra"',
      "model_reasoning_effort = 'high'  # for reviews",
      'approval_policy = "on-request"',
      '',
      '[profiles.fast]',
      'model = "gpt-6.1-mini"',
      'model_reasoning_effort = "low"',
    ].join('\r\n');
    expect(codexModel(toml)).toEqual({ model: 'gpt-6.2-astra', effort: 'high' });
  });

  it('skips the keys inside a table, and takes the defaults for what is missing', () => {
    expect(codexModel('[profiles.x]\nmodel = "gpt-6.1-mini"\n')).toEqual(DEFAULT);
    expect(codexModel('model_reasoning_effort = "medium"\n')).toEqual({
      ...DEFAULT,
      effort: 'medium',
    });
    expect(codexModel('')).toEqual(DEFAULT);
    expect(codexModel('model_provider = "x"\nreview_model = "y"\n')).toEqual(DEFAULT);
  });

  it('refuses a value that is not a plain name: it never reaches the command', () => {
    for (const line of [
      'model = "gpt 6"',
      'model = "gpt\\"x"',
      "model = 'a\"b'",
      'model = "a;b"',
      'model_reasoning_effort = "high --trust"',
      'model = gpt-6.2-sol',
      'model = "--dangerously-bypass-approvals-and-sandbox"',
      "model_reasoning_effort = '-c'",
    ]) {
      expect(() => codexModel(`${line}\n`), line).toThrow('config.toml');
    }
  });
});

// Logs built on the keys of the real ones (trial of 09/12/2026, run R2: the --json stdout and the
// rollout file of the chat); every value is made up.
const line = (o) => JSON.stringify(o);
const event = (type, extra = {}) => line({ type, ...extra });
let k = 0;
const item = (type, fields) =>
  event('item.completed', { item: { id: `item_${k++}`, type, ...fields, status: 'completed' } });
const ran = (command, output = '') =>
  item('command_execution', { command, aggregated_output: output, exit_code: 0 });
const STDOUT = [
  event('thread.started', { thread_id: THREAD }),
  event('turn.started'),
  item('agent_message', { text: 'Bắt đầu.' }),
  ran('x'),
  event('turn.completed', { usage: { input_tokens: 9, output_tokens: 2 } }),
].join('\n');
const window = (used, minutes, resets) => ({
  used_percent: used,
  window_minutes: minutes,
  resets_at: resets,
});
const limits = (primary, secondary, reached = null) => ({
  limit_id: 'codex',
  primary,
  secondary,
  credits: { has_credits: false, unlimited: false, balance: null },
  plan_type: 'team',
  rate_limit_reached_type: reached,
});
const rollout = (type, payload) =>
  line({ timestamp: '2026-12-09T14:49:10.000Z', ordinal: 1, type, payload });
const context = (model, effort) =>
  rollout('turn_context', { turn_id: 't', cwd: RUN, model, effort, summary: 'auto' });
const tokens = (rate_limits) =>
  rollout('event_msg', { type: 'token_count', info: { model_context_window: 1 }, rate_limits });
const T0 = 1_765_300_000; // seconds, as resets_at is

describe('threadOf', () => {
  it('takes the thread of the first thread.started line', () => {
    expect(threadOf(STDOUT)).toBe(THREAD);
    const other = '11111111-2222-3333-4444-555555555555';
    expect(threadOf(`${event('thread.started', { thread_id: other })}\n${STDOUT}`)).toBe(other);
  });

  it('gives null with no such line, on a broken line, or a thread that is not an id', () => {
    expect(threadOf('')).toBe(null);
    expect(threadOf(`not json\n${event('turn.started')}`)).toBe(null);
    expect(threadOf(event('thread.started', { thread_id: `${THREAD} --trust` }))).toBe(null);
    expect(threadOf(event('item.completed', { thread_id: THREAD }))).toBe(null);
  });
});

describe('sessionInfo', () => {
  it('reads the model and effort of the turn, and the newest rate limits', () => {
    const old = limits(window(20, 300, T0), window(2, 10080, T0 + 9000));
    const now = limits(window(35, 300, T0), window(3, 10080, T0 + 9000));
    const log = [
      context('gpt-6.2-sol', 'xhigh'),
      tokens(old),
      'broken {',
      tokens(now),
      tokens(null),
    ];
    expect(sessionInfo(log.join('\n'))).toEqual({
      model: 'gpt-6.2-sol',
      effort: 'xhigh',
      rateLimits: now,
    });
  });

  it('takes the last turn of a chat that went on, and null for what the log lacks', () => {
    const log = [context('gpt-6.2-sol', 'xhigh'), context('gpt-6.2-astra', 'high')].join('\n');
    expect(sessionInfo(log)).toEqual({ model: 'gpt-6.2-astra', effort: 'high', rateLimits: null });
    expect(sessionInfo('')).toEqual({ model: null, effort: null, rateLimits: null });
  });

  it('gives no model or effort that is not a plain name: the comment prints them', () => {
    const log = context('gpt-6.2-sol\n@everyone', 'x"y');
    expect(sessionInfo(log)).toMatchObject({ model: null, effort: null });
    expect(sessionInfo(context('--trust', '-x'))).toMatchObject({ model: null, effort: null });
  });
});

// The two sentences of the CLI when the quota runs out (docs/setup/gpt-review.md §4 point 6),
// never met in a real run: built here, as the Issue says.
const LIMIT = 'You’ve hit your usage limit. To get more access now, send a request to your admin';
const CREDITS = 'Your workspace is out of credits. Ask your admin to add more.';
const MIN = 60_000;

describe('codexOutcome', () => {
  // Local times, as the CLI prints them for the machine's own zone.
  const at = new Date(2026, 11, 10, 14, 0).getTime();
  const ended = (over) => ({ code: 1, stdout: STDOUT, stderr: '', at, rateLimits: null, ...over });
  const resetsIn = (minutes) => Math.floor(at / 1000) + minutes * 60;
  const quota = (minutes) => ({
    status: 'quota',
    resetsAt: new Date(at + minutes * MIN).toISOString(),
    threadId: THREAD,
  });

  it('is done on exit 0, with the chat to go on in', () => {
    expect(codexOutcome(ended({ code: 0 }))).toEqual({ status: 'done', threadId: THREAD });
  });

  it('waits for the reset of the window at its ceiling, not the time of the sentence', () => {
    const rateLimits = limits(window(100, 300, resetsIn(90)), window(40, 10080, resetsIn(9000)));
    const stderr = `ERROR codex_exec: ${LIMIT} or try again at 3:45 PM.\n`;
    expect(codexOutcome(ended({ stderr, rateLimits }))).toEqual(quota(91));
  });

  it('takes the later reset when both windows are at their ceiling, or the one the log names', () => {
    const both = limits(window(100, 300, resetsIn(90)), window(100.5, 10080, resetsIn(3000)));
    expect(codexOutcome(ended({ stderr: LIMIT, rateLimits: both }))).toEqual(quota(3001));
    const one = limits(window(80, 300, resetsIn(90)), window(10, 10080, resetsIn(3000)), 'primary');
    expect(codexOutcome(ended({ stderr: LIMIT, rateLimits: one }))).toEqual(quota(91));
  });

  it('reads the time of "Try again at" when the log gives none, today or on a date', () => {
    const today = ended({ stderr: `${LIMIT} or try again at 3:45 PM.` });
    expect(codexOutcome(today)).toMatchObject({
      status: 'quota',
      resetsAt: new Date(2026, 11, 10, 15, 46).toISOString(),
    });
    const later = ended({
      stderr: `You've hit your usage limit. Try again at Dec 11th, 2026 9:05 AM.`,
    });
    expect(codexOutcome(later)).toMatchObject({
      resetsAt: new Date(2026, 11, 11, 9, 6).toISOString(),
    });
  });

  it('waits 15 min when nothing says when it reopens, or what says it is past', () => {
    for (const over of [
      { stderr: `${CREDITS}\n` },
      { stderr: `${LIMIT} or try again later.` },
      { stderr: `${LIMIT} or try again at 1:30 PM.` },
      { stderr: LIMIT, rateLimits: limits(window(100, 300, resetsIn(-5)), null) },
    ]) {
      expect(codexOutcome(ended(over)), JSON.stringify(over)).toEqual(quota(15));
    }
  });

  it('takes the sentence from an error event of --json too', () => {
    for (const failed of [
      event('error', { message: LIMIT }),
      event('turn.failed', { error: { message: CREDITS } }),
    ]) {
      expect(codexOutcome(ended({ stdout: `${STDOUT}\n${failed}` })).status).toBe('quota');
    }
  });

  it('is no quota from the reviewer or a command saying the sentence: they are not codex', () => {
    const said = [item('agent_message', { text: LIMIT }), ran('x', CREDITS)].join('\n');
    expect(codexOutcome(ended({ stdout: `${STDOUT}\n${said}` })).status).toBe('failed');
  });

  // A failed tool call as codex logs it on stderr, its output included (run R2, review-1715.err.txt).
  const toolError = (output) =>
    '2026-12-09T14:57:35.603616Z ERROR codex_core::tools::router: error=Exit code: 1\n' +
    `Wall time: 0.7 seconds\nOutput:\n${output}\n`;

  it('reads no quota, and no reason, in the output of a tool call codex logs on stderr', () => {
    const closed = '2026-12-09T15:00:00.000000Z ERROR codex_exec: stream closed';
    const stderr = `${toolError(`${LIMIT} or try again at 3:45 PM.`)}${closed}\n`;
    expect(codexOutcome(ended({ stderr }))).toEqual({
      status: 'failed',
      reason: `codex exit 1: ${closed}`,
      threadId: THREAD,
    });
    expect(codexOutcome(ended({ stderr: toolError('Failed to write file x') })).reason).toBe(
      'codex exit 1',
    );
    const quota = `${toolError('x')}2026-12-09T15:00:00.000000Z ERROR codex_exec: ${LIMIT}\n`;
    expect(codexOutcome(ended({ stderr: quota })).status).toBe('quota');
  });

  it('is no quota from limits at their ceiling alone, and fails on any other end', () => {
    const full = limits(window(100, 300, resetsIn(90)), window(100, 10080, resetsIn(900)));
    expect(codexOutcome(ended({ rateLimits: full, stderr: 'stream disconnected' }))).toEqual({
      status: 'failed',
      reason: 'codex exit 1: stream disconnected',
      threadId: THREAD,
    });
    const turn = event('turn.failed', { error: { message: 'unexpected status 401 Unauthorized' } });
    expect(codexOutcome(ended({ code: 2, stdout: turn, stderr: 'noise\n' }))).toEqual({
      status: 'failed',
      reason: 'codex exit 2: unexpected status 401 Unauthorized',
      threadId: null,
    });
    expect(codexOutcome(ended({ code: null }))).toMatchObject({ status: 'failed' });
  });
});

describe('hooksFound', () => {
  it('names what codex could load from a folder: AGENTS.md, .codex, .agents, in any case', () => {
    expect(hooksFound(['code', 'inputs', 'out', 'PROMPT.md'])).toEqual([]);
    const names = words('AGENTS.md out .codex agents.MD .Agents .agent AGENTS');
    expect(hooksFound(names)).toEqual(words('AGENTS.md .codex agents.MD .Agents'));
  });
});

describe('logScan', () => {
  const opts = {
    runDir: RUN,
    root: 'C:\\gr',
    siblings: ['own', 'pr-7-bbbbbbb'],
    allowed: ['Git', 'nodejs', 'PowerShell\\7'].map((f) => `C:\\Program Files\\${f}`),
  };
  const wrote = (...paths) =>
    item('file_change', { changes: paths.map((path) => ({ path, kind: 'add' })) });
  // codex wraps each command in its shell, the backslashes doubled (run R2).
  const shell = (script) =>
    `"C:\\\\Program Files\\\\PowerShell\\\\7\\\\pwsh.exe" -Command '${script}'`;
  const scan = (...lines) => logScan([STDOUT, ...lines].join('\n'), opts);

  it('passes a run that stayed in its folder, and called Node, Git and the shell where they are', () => {
    const found = scan(
      ran(shell('Get-Content -Encoding utf8 inputs/meta.md,inputs/issue.md')),
      ran(shell('git -C code log --oneline HEAD~1..HEAD; git -C code diff HEAD~2')),
      ran(shell(`Get-ChildItem ${RUN}\\out; Get-Content c:/GR/PR-7-AAAAAAA/code/CLAUDE.md`)),
      ran(shell(`Get-ChildItem ${RUN} -Force; cd ${RUN} && ls; Get-Item ${RUN},${RUN}\\out`)),
      // Names in the app's code are no profile folder (review #1785): AppData is a type there.
      ran(shell("rg -n 'useAppData|openAppData|AppData' code/apps/desktop/src/routes")),
      ran(shell('Get-Content code/apps/desktop/src/data/AppDataContext.tsx')),
      ran(
        shell(
          "@'\nVị trí: apps/desktop/src/data/AppDataContext.tsx:42, kiểu `AppData`\n'@ | Set-Content out/report.md",
        ),
      ),
      ran(shell('rg -n "LOCALAPPDATA is missing" code/apps/desktop/src/shell')),
      ran(shell(`rg -n 'std::env::var\\("LOCALAPPDATA"\\)' code/apps/desktop/src-tauri`)),
      ran(shell('Remove-Item Env:\\B_MUTANT; rg -n "env:\\s*\\w+" code/.github/workflows')),
      // JavaScript of the repo, no bash variable (tools/neon-review-core.mjs).
      ran(shell("@'\n`${localAppData}/agy`, `${appData}/${f}`\n'@ | Set-Content out/report.md")),
      // A regex with `\\` in a command is no network path (run R2).
      ran(
        shell('rg -n "\\\\.\\\\.\\\\..*teams|\\\\bcomputed\\\\b|127\\\\.0\\\\.0\\\\.1:" code/apps'),
      ),
      ran('"C:\\Program Files\\nodejs\\node.exe" node_modules/vitest/vitest.mjs run'),
      ran(
        shell(
          '$env:PATH = "C:\\Program Files\\nodejs;" + $env:PATH; node out/p.mjs http://127.0.0.1:5173/',
        ),
      ),
      ran(
        shell('& "C:\\Program Files\\Git\\cmd\\git.exe" -C code status; Write-Output "my owner"'),
      ),
      wrote(`${RUN}\\out\\report.md`, `${RUN}\\out\\probe\\a.mjs`),
    );
    expect(found).toEqual([]);
  });

  it('names each kind of read or write outside the run, once', () => {
    const cases = {
      'đường dẫn ngoài thư mục chạy': [
        shell('Get-Content C:\\Users\\o\\.claude\\settings.json'),
        shell('Get-ChildItem C:/Windows/Temp'),
        shell(`Get-Content ${RUN}\\..\\pr-7-zzzzzzz\\out\\report.md`),
        shell('Get-ChildItem C:\\gr\\pr-7-aaaaaaab\\out'),
        shell('Get-Content C:\\gr\\own\\pr-7-aaaaaaa.worker\\last.md'),
        '"C:\\Program Files\\nodejs\\node.exe" C:\\Users\\o\\x.mjs',
      ],
      '"~"': [
        shell('Get-Content ~\\.codex\\config.toml'),
        shell('cd ~; ls'),
        shell('cat ~/.ssh/id'),
      ],
      'thư mục người dùng': [
        shell('Get-ChildItem $env:USERPROFILE'),
        shell('Get-ChildItem $env:localappdata\\agy'),
        shell('Get-ChildItem "%APPDATA%\\GitHub CLI"'),
        shell('Get-ChildItem out\\..\\..\\..\\Users\\o\\AppData'),
        shell('Get-ChildItem ..\\..\\Users\\o\\appdata\\Local\\agy'),
        shell('Get-ChildItem $env:LOCALAPPDATA'),
        'node -e "console.log(process.env.APPDATA)"',
        shell("ls ([Environment]::GetEnvironmentVariable('USERPROFILE'))"),
        // PowerShell's other ways to read them (review #1785 @afa555f): braces, the Env: drive.
        shell('Get-Content "${env:USERPROFILE}\\.codex\\auth.json"'),
        shell('Get-ChildItem "${env:LOCALAPPDATA}\\agy"'),
        shell('(Get-Item Env:USERPROFILE).Value'),
        shell('Get-ChildItem Env:APPDATA'),
        // The Env: drive with any separators, by its provider's name too (review #1785 @a83837f),
        // and bash's variables (Git's bash runs from an allowed folder).
        ...['USERPROFILE', 'LOCALAPPDATA', 'APPDATA'].flatMap((name) =>
          [
            'Env:\\',
            'Env:/',
            'Env:\\\\',
            'Environment::',
            'Microsoft.PowerShell.Core\\Environment::',
          ].map((drive) => shell(`Get-Item ${drive}${name}`)),
        ),
        shell("Get-Content ((Get-Item Env:\\USERPROFILE).Value + '\\.codex\\auth.json')"),
        shell('& "C:\\Program Files\\Git\\bin\\bash.exe" -c "cat $USERPROFILE/.codex/auth.json"'),
        shell('& "C:\\Program Files\\Git\\bin\\bash.exe" -c "ls ${LOCALAPPDATA}/agy"'),
      ],
      'thư mục khác trong gốc': [
        shell('Get-Content ..\\own\\pr-7-aaaaaaa.json'),
        shell('Get-ChildItem ../pr-7-bbbbbbb/out'),
        shell('Get-ChildItem "..\\OWN"'),
      ],
    };
    for (const [kind, commands] of Object.entries(cases)) {
      for (const command of commands) {
        const once = scan(ran(command));
        expect(
          once.some((v) => v.includes(kind)),
          `${command}: ${once}`,
        ).toBe(true);
        expect(scan(ran(command), ran(command)), command).toEqual(once);
      }
    }
  });

  it('cuts what it quotes of a command short', () => {
    const [found] = scan(ran(shell(`Get-Content C:\\Users\\${'o'.repeat(300)}`)));
    expect(found.length).toBeLessThan(150);
  });

  it('names a file written outside out\\, a way up out of it too', () => {
    for (const path of [
      `${RUN}\\code\\src\\x.ts`,
      `${RUN}\\PROMPT.md`,
      `${RUN}\\out\\..\\inputs\\issue.md`,
      `${RUN}\\outside.md`,
      'C:\\Users\\o\\AppData\\Local\\Temp\\x.txt',
    ]) {
      const found = scan(wrote(`${RUN}\\out\\ok.md`, path));
      expect(found, path).toEqual([`file_change ngoài out\\: ${path}`]);
    }
  });
});

describe('secretScan', () => {
  // Made up at run time, so no token shape sits in the repo for a push scanner to stop.
  const run = (n, from = 'aB3') => from.repeat(Math.ceil(n / from.length)).slice(0, n);
  const dash = '-';
  const pem = (kind) => `${dash.repeat(5)}BEGIN ${kind}${dash.repeat(5)}`;
  const SAMPLES = {
    anthropic: `sk${dash}ant${dash}api03${dash}${run(90)}`,
    openai: `sk${dash}proj${dash}${run(48)}`,
    github: `gh${'p'}_${run(36)}`,
    jwt: `ey${'J'}${run(20)}.ey${'J'}${run(30)}.${run(43)}`,
    'pem-private-key': `${pem('RSA PRIVATE KEY')}\nMIIE${run(20)}`,
  };

  it('names each kind of secret, never what it found', () => {
    for (const [name, secret] of Object.entries(SAMPLES)) {
      const found = secretScan(`Kết luận: lộ ra ở out\\x.txt: ${secret} (hết).`);
      expect(found, name).toEqual([name]);
      expect(JSON.stringify(found), name).not.toContain(secret.slice(0, 12));
    }
    for (const prefix of words('gho ghu ghs ghr')) {
      expect(secretScan(`${prefix}_${run(36)}`), prefix).toEqual(['github']);
    }
    expect(secretScan(`github${'_'}pat_${run(22)}_${run(59)}`)).toEqual(['github']);
    expect(secretScan(`sk${dash}${run(48)}`)).toEqual(['openai']);
    expect(secretScan(pem('OPENSSH PRIVATE KEY'))).toEqual(['pem-private-key']);
    expect(secretScan(Object.values(SAMPLES).join('\n'))).toEqual(Object.keys(SAMPLES));
  });

  it('finds nothing in what a review writes: a SHA, a path, sk inside a word', () => {
    const review = [
      'REVIEW-GPT: CHANGES',
      `head \`${'ab12'.repeat(10)}\`, base \`${'cd34'.repeat(10)}\``,
      'Vị trí: apps/desktop/src/routes/reports/report-workbook.ts:109',
      `task-runner-${run(40)} và risk-high, desk${dash}${run(30)}, mask_ghp_x`,
      'ghp_ ngắn, github_pat_ ngắn, eyJhbGciOi một mình, BEGIN PUBLIC KEY',
      pem('CERTIFICATE'),
    ].join('\n');
    expect(secretScan(review)).toEqual([]);
  });
});
