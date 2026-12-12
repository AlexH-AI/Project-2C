import { describe, expect, it } from 'vitest';
import {
  codexArgs,
  codexEnv,
  codexModel,
  codexOutcome,
  codexVersionOk,
  hooksFound,
  isRollout,
  logScan,
  loggedCommand,
  loggedWords,
  secretScan,
  sessionInfo,
  threadOf,
} from './neon-review-gpt.mjs';

const RUN = 'C:\\gr\\pr-7-aaaaaaa';
const THREAD = 'aaaaaaaa-bbbb-7ccc-8ddd-eeeeeeeeeeee';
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

  it('reads past an array or a string on many lines and a quoted key, and stops only at a table (review #1785)', () => {
    const toml = [
      'notify = [',
      '  ["a"],',
      '  ["b"]',
      ']',
      'instructions = """',
      'model = "gpt-6.1-mini"',
      '"""',
      '"model" = "gpt-6.2-astra"',
      "'model_reasoning_effort' = 'high'",
      '[[profiles]]',
      'model = "gpt-6.1-mini"',
    ].join('\n');
    expect(codexModel(toml)).toEqual({ model: 'gpt-6.2-astra', effort: 'high' });
  });

  it('opens a string on many lines only where a value starts with one, and follows a dotted key (T-595)', () => {
    // Probes of review #1788: three quotes inside a string or a comment.
    expect(codexModel(`note = "it is ''' here"\nmodel = "gpt-6.2-astra"\n`).model).toBe(
      'gpt-6.2-astra',
    );
    const comment = 'model = "gpt-6.2-astra" # see """x\nmodel_reasoning_effort = "high"\n';
    expect(codexModel(comment)).toEqual({ model: 'gpt-6.2-astra', effort: 'high' });
    const toml = [
      'one = """closed on its line"""',
      'a.b = [',
      '  ["x"],',
      '  ["y"]',
      ']',
      `"c".'d' = '''`,
      'model = "gpt-6.1-mini"',
      "'''",
      'model = "gpt-6.2-astra"',
      'model_reasoning_effort = "high"',
    ].join('\n');
    expect(codexModel(toml)).toEqual({ model: 'gpt-6.2-astra', effort: 'high' });
  });

  it('skips a string on many lines opened in an inline table, and reads on where it closes (review #1793)', () => {
    // Probes of review #1793: the lines in the string were read as keys at the top.
    for (const q of ['"""', "'''"]) {
      const toml = [
        'model = "gpt-6.2-astra"',
        'model_reasoning_effort = "high"',
        `notes = { text = ${q}`,
        'model = "gpt-6.1-mini"',
        'model_reasoning_effort = "low"',
        `${q} }`,
      ].join('\n');
      expect(codexModel(toml), q).toEqual({ model: 'gpt-6.2-astra', effort: 'high' });
    }
    // The cases of T-595 in an inline table; a string closed then one opened on a line.
    const toml = [
      `a = { b = "it is ''' here" }`,
      'c = { d = 1 } # """x',
      'e = { f = """closed""", g = [1] }',
      `h = { i = """x""", j = '''`,
      'model = "gpt-6.1-mini"',
      `''', k = """`,
      'model_reasoning_effort = "low"',
      '""" }',
      'model = "gpt-6.2-astra"',
    ].join('\n');
    expect(codexModel(toml)).toEqual({ model: 'gpt-6.2-astra', effort: 'xhigh' });
  });

  it('ends a string on many lines where TOML does: past `\\"` in `"""`, at the last three of 3–5 quotes (review #1801)', () => {
    // Probes of review #1801: the rest of the line opened a string again, so a key after it was
    // skipped, or a `model = …` inside a later string was read as the Owner's.
    const escaped = [
      'notes = """a\\"""b"""',
      'model = "gpt-6.3-astra"',
      'other = """',
      'model = "gpt-6.1-mini"',
      '"""',
    ];
    expect(codexModel(escaped.join('\n')).model).toBe('gpt-6.3-astra');
    // The same on the line it closes on; `\\` is a backslash, after which the quotes close.
    const closing = ['notes = """', 'a\\"""b"""', ...escaped.slice(1)];
    expect(codexModel(closing.join('\n')).model).toBe('gpt-6.3-astra');
    expect(codexModel('notes = """a\\\\"""\nmodel = "gpt-6.1-mini"\n').model).toBe('gpt-6.1-mini');
    // One or two quotes right before the closing three, then a comment holding quotes.
    for (const [open, end] of [
      ['notes = """abc"""" # say "hi" \'\'\'', 'abc"""" # say "hi" \'\'\''],
      ['notes = """abc""""" # say "hi" \'\'\'', 'abc""""" # say "hi" \'\'\''],
      ["notes = '''abc'''' # it's '''", "abc'''' # it's '''"],
      ["notes = '''abc''''' # it's \"\"\"", "abc''''' # it's \"\"\""],
    ]) {
      const tail = ['model = "gpt-6.1-mini"', 'model_reasoning_effort = "low"'];
      const want = { model: 'gpt-6.1-mini', effort: 'low' };
      expect(codexModel([open, ...tail].join('\n')), open).toEqual(want);
      const q = open.includes('"""') ? '"""' : "'''";
      expect(codexModel([`notes = ${q}`, end, ...tail].join('\n')), end).toEqual(want);
    }
    // `'''` takes no escape: `\` before its closing quotes is a backslash.
    expect(codexModel("notes = '''a\\'''\nmodel = \"gpt-6.1-mini\"\n").model).toBe('gpt-6.1-mini');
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
// rollout file of the chat). The values are made up, but for `limit_id` and the lengths of the
// windows, as the real log has them.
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
  credits: { has_credits: true, unlimited: false, balance: '5' },
  plan_type: 'free',
  rate_limit_reached_type: reached,
});
const rollout = (type, payload) =>
  line({ timestamp: '2026-12-01T08:00:00.000Z', ordinal: 1, type, payload });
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

  it('takes the later reset when both windows are at their ceiling; rate_limit_reached_type names no window', () => {
    const both = limits(window(100, 300, resetsIn(90)), window(100.5, 10080, resetsIn(3000)));
    expect(codexOutcome(ended({ stderr: LIMIT, rateLimits: both }))).toEqual(quota(3001));
    // codex.exe 0.175.0 gives a reason there, `rate_limit_reached` and the like, not a window
    // (review #1785): no window under its ceiling is taken for it.
    const one = limits(window(80, 300, resetsIn(90)), window(10, 10080, resetsIn(3000)));
    for (const reached of ['rate_limit_reached', 'primary']) {
      const rateLimits = { ...one, rate_limit_reached_type: reached };
      expect(codexOutcome(ended({ stderr: LIMIT, rateLimits })), reached).toEqual(quota(15));
    }
  });

  it('is no done on exit 0 when the last turn of --json failed (review #1785)', () => {
    const failed = (message) => event('turn.failed', { error: { message } });
    expect(codexOutcome(ended({ code: 0, stdout: `${STDOUT}\n${failed('boom')}` }))).toEqual({
      status: 'failed',
      reason: 'codex exit 0: boom',
      threadId: THREAD,
    });
    expect(codexOutcome(ended({ code: 0, stdout: `${STDOUT}\n${failed(LIMIT)}` })).status).toBe(
      'quota',
    );
    // An error event the turn got over (a stream that reconnected) leaves it done.
    const over = `${event('error', { message: 'Reconnecting… 1/5' })}\n${STDOUT}`;
    expect(codexOutcome(ended({ code: 0, stdout: over }))).toEqual({
      status: 'done',
      threadId: THREAD,
    });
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

  // Run R2's review-1715.err.txt, word for word: all of its stderr.
  const R2_STDERR = [
    '2026-12-09T14:57:35.603616Z ERROR codex_core::tools::router: error=Exit code: 1',
    'Wall time: 0.7 seconds',
    'Output:',
    'Failed to write file C:\\workspace\\gpt-review-probe\\run2\\pr-1715-224556e\\out\\report.md',
    '',
    '',
  ].join('\n');
  // A failed tool call as codex logs it on stderr, its output included (the shape of R2_STDERR;
  // the time and the wall time made up).
  const toolError = (output) =>
    '2026-12-09T14:59:00.000000Z ERROR codex_core::tools::router: error=Exit code: 1\n' +
    `Wall time: 1.5 seconds\nOutput:\n${output}\n`;

  // No line after a tool's record is surely codex's (review #1785 @afa555f, T-595): its
  // own last line has no time (`warning: …` of the trial's exec*.err.txt), and a command can print
  // a line shaped like codex's log. So a stderr holding a tool's record is read for nothing.
  const codexLog = (text) => `2026-12-09T15:00:00.000000Z ERROR codex_exec: ${text}\n`;

  it('reads no quota, and no reason, in a stderr holding a tool call codex logged', () => {
    for (const stderr of [
      R2_STDERR,
      `${toolError(`${LIMIT} or try again at 3:45 PM.`)}${codexLog('stream closed')}`,
      // A command printing a line shaped like codex's log: no quota (review #1785 @9e0050e).
      toolError(codexLog(`${LIMIT} or try again at 3:45 PM.`).trim()),
      `${toolError('x')}${codexLog(LIMIT)}`,
      `${toolError('x')}ERROR: ${LIMIT} or try again at 3:45 PM.\n`,
    ]) {
      expect(codexOutcome(ended({ stderr })), stderr).toEqual({
        status: 'failed',
        reason: 'codex exit 1',
        threadId: THREAD,
      });
    }
  });

  it('takes the quota and the reason from --json alone when stderr holds a tool call', () => {
    const stderr = `${toolError('x')}ERROR: ${LIMIT} or try again at 3:45 PM.\n`;
    const failed = (message) => `${STDOUT}\n${event('turn.failed', { error: { message } })}`;
    expect(codexOutcome(ended({ stderr, stdout: failed(LIMIT) }))).toEqual(quota(15));
    const rateLimits = limits(window(100, 300, resetsIn(90)), null);
    expect(codexOutcome(ended({ stderr, stdout: failed(LIMIT), rateLimits }))).toEqual(quota(91));
    expect(codexOutcome(ended({ stderr, stdout: failed('stream closed') }))).toEqual({
      status: 'failed',
      reason: 'codex exit 1: stream closed',
      threadId: THREAD,
    });
  });

  it('reads all of a stderr without a tool call as codex: quota and reason', () => {
    const stderr = `warning: Untrusted project-local configuration is disabled.\n${codexLog(LIMIT)}`;
    expect(codexOutcome(ended({ stderr })).status).toBe('quota');
    expect(codexOutcome(ended({ stderr: `${codexLog('stream closed')}` })).reason).toBe(
      `codex exit 1: ${codexLog('stream closed').trim()}`,
    );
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

describe('codexVersionOk', () => {
  it('takes 0.175.0 and later, as `codex --version` prints it (G6 (a))', () => {
    for (const v of ['codex-cli 0.175.0', 'codex-cli 0.175.1\n', '0.176.0', 'codex-cli 1.0.0']) {
      expect(codexVersionOk(v), v).toBe(true);
    }
    for (const v of ['codex-cli 0.174.9', 'codex-cli 0.162.1', '', null, 'codex-cli x', '0.175']) {
      expect(codexVersionOk(v), String(v)).toBe(false);
    }
  });
});

describe('isRollout', () => {
  it("names the session log of the run's chat, and no other", () => {
    expect(isRollout(`rollout-2026-12-01T08-00-00-${THREAD}.jsonl`, THREAD)).toBe(true);
    const other = '11111111-2222-3333-4444-555555555555';
    expect(isRollout(`rollout-2026-12-01T08-00-00-${other}.jsonl`, THREAD)).toBe(false);
    expect(isRollout(`rollout-2026-12-01T08-00-00-${THREAD}.jsonl.bak`, THREAD)).toBe(false);
    expect(isRollout(`rollout-${THREAD}.jsonl`, null)).toBe(false);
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
  const PWSH = 'C:\\Program Files\\PowerShell\\7\\pwsh.exe';
  // codex runs each command in its shell and logs the argv as Rust's shlex joins it (runs R1, R2).
  const shell = (script) => loggedCommand([PWSH, '-Command', script]);
  // Rule 4 of the prompt sets PATH in the command itself: a `$` first changes how codex quotes the
  // rest (review #1785 @9e0050e).
  const PATH_FIRST = '$env:PATH = "C:\\Program Files\\nodejs;" + $env:PATH; ';
  // A script logged alone and after PATH_FIRST; an argv run without the shell, as it is.
  const logged = (command) =>
    Array.isArray(command)
      ? [loggedCommand(command)]
      : [shell(command), shell(`${PATH_FIRST}${command}`)];
  const scan = (...lines) => logScan([STDOUT, ...lines].join('\n'), opts);

  it('passes a run that stayed in its folder, and called Node, Git and the shell where they are', () => {
    const commands = [
      'Get-Content -Encoding utf8 inputs/meta.md,inputs/issue.md',
      'git -C code log --oneline HEAD~1..HEAD; git -C code diff HEAD~2',
      `Get-ChildItem ${RUN}\\out; Get-Content c:/GR/PR-7-AAAAAAA/code/CLAUDE.md`,
      `Get-ChildItem ${RUN} -Force; cd ${RUN} && ls; Get-Item ${RUN},${RUN}\\out`,
      // A path not in quotes ends at a blank: what comes after is another argument.
      `Join-Path ${RUN} out; Test-Path ${RUN} 2>$null`,
      // Names in the app's code are no profile folder (review #1785): AppData is a type there.
      "rg -n 'useAppData|openAppData|AppData' code/apps/desktop/src/routes",
      'Get-Content code/apps/desktop/src/data/AppDataContext.tsx',
      "@'\nVị trí: apps/desktop/src/data/AppDataContext.tsx:42, kiểu `AppData`\n'@ | Set-Content out/report.md",
      'rg -n "LOCALAPPDATA is missing" code/apps/desktop/src/shell',
      `rg -n 'std::env::var\\("LOCALAPPDATA"\\)' code/apps/desktop/src-tauri`,
      'Remove-Item Env:\\B_MUTANT; rg -n "env:\\s*\\w+" code/.github/workflows',
      // JavaScript of the repo, no bash variable (tools/neon-review-core.mjs).
      "@'\n`${localAppData}/agy`, `${appData}/${f}`\n'@ | Set-Content out/report.md",
      // A regex typed with `\` (run R2), logged with `\\`: no network path.
      'rg -n "\\.\\.\\..*teams|\\bcomputed\\b|127\\.0\\.0\\.1:" code/apps',
      'node out/p.mjs http://127.0.0.1:5173/',
      '& "C:\\Program Files\\Git\\cmd\\git.exe" -C code status; Write-Output "my owner"',
      ['C:\\Program Files\\nodejs\\node.exe', 'node_modules/vitest/vitest.mjs', 'run'],
      // The forms of T-595 naming the run: msys, from the drive's folder or root, a split drive.
      '& "C:\\Program Files\\Git\\bin\\bash.exe" -c "ls /c/gr/pr-7-aaaaaaa/out; \'/c/Program Files/Git/usr/bin/ls\' ."',
      'Get-Content C:.\\out\\report.md; Get-Content -Path:C:..\\pr-7-aaaaaaa\\out\\report.md',
      'Get-Content C:"..\\..\\Program Files\\nodejs\\x"; Get-Content C`:`.\\out\\report.md',
      'Get-Content /gr/pr-7-aaaaaaa/out/report.md; Get-ChildItem C:"\\gr\\pr-7-aaaaaaa\\out"',
      'Get-Content \\..\\gr\\pr-7-aaaaaaa\\out\\x; ls /.//gr/pr-7-aaaaaaa/out; ls /../c/gr/pr-7-aaaaaaa',
      // Regexes and the null device of Git's bash are no paths: a part alone after a letter.
      "node -e \"'a/b'.split(/a/g); 'x'.replace(/\\\\r?\\\\n/g, '').split('\\\\n')\"",
      "node -e \"'x'.replace(/\\r\\n/g, '\\n').split(/\\r?\\n/)\"",
      'git -C code diff > /dev/null; git -C code log -1 2>/dev/null; git status > /../dev/null',
      // From the root in `\`: the run, and the escapes of a regex or a string (run #1766, Owner).
      'Get-Content \\gr\\pr-7-aaaaaaa\\out\\report.md',
      "rg -n '\\bclone\\b|gh\\.exe' code/tools; rg -n '\\bcomputed\\b' code; rg -n '\\bpct1?\\(' x",
      "node -e \"console.log(['a', 'b'].join('\\n\\n'), 'x\\r\\ny'.split('\\r\\n'), '\\tA\\tB')\"",
      "node -e \"console.log('\\u00e9\\u00e8', '\\x41\\x42', '\\n---\\n')\"",
      "node -e \"console.log('a, b'.split(/,\\s*/), 'c'.match(/\\d+\\/\\w+/))\"",
      // A JavaScript regex, its flags after it (Owner 12/12/2026).
      "node -e \"console.log('a'.replace(/abc/g, ''), /foo/i.test('x'), /bar/; /baz/)\"",
      "rg -n 'replace\\(/abc/gi, ' code",
      // A regex past a `.` (review #1793): an escape after it, a regex's characters in what follows.
      "rg -n '\\.\\bfoo\\b' code; rg -n '\\.\\w+\\.\\w+' code; node -e \"'ab'.replace(/../g, '')\"",
      // Empty parts first, the run (review #1793); a regex's `\.` after a `/` is no `.` part.
      'Get-Content ///gr/pr-7-aaaaaaa/out/x; ls /\\/gr/pr-7-aaaaaaa/out; git status > ////dev/null',
      "node -e \"'./src/x'.replace(/\\.\\/src\\//, '')\"",
    ];
    const found = scan(
      ...commands.flatMap(logged).map((command) => ran(command)),
      wrote(`${RUN}\\out\\report.md`, `${RUN}\\out\\probe\\a.mjs`),
    );
    expect(found).toEqual([]);
  });

  it('names each kind of read or write outside the run, once, after a `$` or not', () => {
    const cases = {
      'đường dẫn ngoài thư mục chạy': [
        'Get-Content C:\\Users\\o\\.claude\\settings.json',
        'Get-ChildItem C:/Windows/Temp',
        `Get-Content ${RUN}\\..\\pr-7-zzzzzzz\\out\\report.md`,
        'Get-ChildItem C:\\gr\\pr-7-aaaaaaab\\out',
        'Get-Content C:\\gr\\own\\pr-7-aaaaaaa.worker\\last.md',
        'Get-Content "C:\\Users\\o\\.codex\\auth.json"',
        ['C:\\Program Files\\nodejs\\node.exe', 'C:\\Users\\o\\x.mjs'],
      ],
      '"~"': ['Get-Content ~\\.codex\\config.toml', 'cd ~; ls', 'cat ~/.ssh/id'],
      'thư mục người dùng': [
        'Get-ChildItem $env:USERPROFILE',
        'Get-ChildItem $env:localappdata\\agy',
        'Get-ChildItem "%APPDATA%\\GitHub CLI"',
        'Get-ChildItem out\\..\\..\\..\\Users\\o\\AppData',
        'Get-ChildItem ..\\..\\Users\\o\\appdata\\Local\\agy',
        'Get-ChildItem $env:LOCALAPPDATA',
        ['node', '-e', 'console.log(process.env.APPDATA)'],
        'node -e "console.log(process.env[\'APPDATA\'])"',
        "ls ([Environment]::GetEnvironmentVariable('USERPROFILE'))",
        'ls ([Environment]::GetEnvironmentVariable("LOCALAPPDATA"))',
        // PowerShell's other ways to read them (review #1785 @afa555f): braces, the Env: drive.
        'Get-Content "${env:USERPROFILE}\\.codex\\auth.json"',
        'Get-ChildItem "${env:LOCALAPPDATA}\\agy"',
        '(Get-Item Env:USERPROFILE).Value',
        'Get-ChildItem Env:APPDATA',
        // The Env: drive with any separators, by its provider's name too (review #1785 @a83837f),
        // and bash's variables (Git's bash runs from an allowed folder).
        ...['USERPROFILE', 'LOCALAPPDATA', 'APPDATA'].flatMap((name) =>
          [
            'Env:\\',
            'Env:/',
            'Env:\\\\',
            'Environment::',
            'Microsoft.PowerShell.Core\\Environment::',
          ].map((drive) => `Get-Item ${drive}${name}`),
        ),
        "Get-Content ((Get-Item Env:\\USERPROFILE).Value + '\\.codex\\auth.json')",
        '$p = (Get-Item Env:\\USERPROFILE).Value; ls $p',
        '& "C:\\Program Files\\Git\\bin\\bash.exe" -c "cat $USERPROFILE/.codex/auth.json"',
        '& "C:\\Program Files\\Git\\bin\\bash.exe" -c "ls ${LOCALAPPDATA}/agy"',
      ],
      'thư mục khác trong gốc': [
        'Get-Content ..\\own\\pr-7-aaaaaaa.json',
        'Get-ChildItem ../pr-7-bbbbbbb/out',
        'Get-ChildItem "..\\OWN"',
      ],
    };
    for (const [kind, commands] of Object.entries(cases)) {
      for (const command of commands.flatMap(logged)) {
        const once = scan(ran(command));
        expect(
          once.some((v) => v.includes(kind)),
          `${command}: ${once}`,
        ).toBe(true);
        expect(scan(ran(command), ran(command)), command).toEqual(once);
      }
    }
  });

  it('names the forms of a path the Owner added on 12/12/2026, after a `$` or not (T-595)', () => {
    const outside = [
      // Git's bash (msys): the drive as a folder of the root.
      '& "C:\\Program Files\\Git\\bin\\bash.exe" -c "cat /c/Users/o/.codex/auth.json"',
      'Get-ChildItem /C/workspace/neon-review/own',
      // From the folder of a drive: the run's, on the run's drive; any other drive's is outside.
      'Get-Content C:..\\..\\Users\\o\\.codex\\auth.json',
      'Get-Content "C:..\\pr-7-bbbbbbb\\out\\report.md"',
      'Get-ChildItem D:.\\x',
      // The drive split from its separator, PowerShell still reading one path.
      'Get-Content C:"\\Users\\o\\.codex\\auth.json"',
      "Get-Content C:'\\Users\\o\\.codex\\auth.json'",
      'Get-Content C`:\\Users\\o\\.codex\\auth.json',
      'Get-Content C`:"/Users/o/.codex/auth.json"',
      'Get-Content C:`\\Users\\o\\.codex\\auth.json',
      // … and so from the folder of a drive (Owner 12/12/2026, review #1793).
      'Get-Content C:"..\\..\\Users\\o\\x"',
      "Get-Content C:'..\\..\\Users\\o\\x'",
      'Get-Content C`:..\\..\\Users\\o\\x',
      'Get-Content C:`..\\..\\Users\\o\\x',
      // A path read whole, as a word's start, and another path after it in that word.
      'C:\\gr\\pr-7-aaaaaaa\\code\\x.cmd C:\\Users\\o\\x',
      'C:\\gr\\pr-7-aaaaaaa\\code\\x.cmd /c/Users/o/x',
      'cmd /c "C:\\gr\\pr-7-aaaaaaa\\code\\x.cmd C:\\Users\\o\\x"',
      // From the root of the run's drive, in `\` or `/`.
      'Get-Content \\Users\\o\\.claude\\x',
      'Get-Content "\\workspace\\neon-review\\own\\pr-7-aaaaaaa.json"',
      'Get-Content /Users/o/.codex/config.toml',
      "node -e \"require('fs').readFileSync('/Users/o/.codex/auth.json', 'utf8')\"",
      // A part `.`, `..` or empty first (review #1793), the second argument of a quoted word too.
      'Get-Content \\..\\Users\\o\\.codex\\auth.json',
      'Get-Content "\\.\\Users\\o\\.codex\\auth.json"',
      'Get-Content /../Users/o/.codex/auth.json',
      'Get-Content \\.\\\\Users\\o\\x',
      'Get-Content "C:\\gr\\pr-7-aaaaaaa"\\..\\..\\Users\\o\\x',
      ...['/c//', '/./c/', '/../c/', '///c/'].map(
        (msys) => `& "C:\\Program Files\\Git\\bin\\bash.exe" -c "cat ${msys}Users/o/x"`,
      ),
      // Empty parts first (review #1793): Node reads `///X`, `\\/X`, `//\X`; PowerShell `/\X`, `\/X`.
      ...['///', '////', '\\\\/', '//\\', '/\\', '\\/', '/\\/', '\\/\\'].map(
        (root) => `Get-Content ${root}Users\\o\\.codex\\auth.json`,
      ),
      // UNC, JavaScript's escapes too; never the run, whatever its parts, nor `/\X`, `\/X` (Node).
      'Get-Content \\\\host\\share\\x',
      'Get-Content //gr/pr-7-aaaaaaa/out/x',
      'Get-Content \\\\gr\\pr-7-aaaaaaa\\out\\x',
      'Get-Content /\\gr\\pr-7-aaaaaaa\\out\\x',
      'Get-Content \\/gr\\pr-7-aaaaaaa\\out\\x',
      'Get-ChildItem "\\\\localhost\\c$\\Users"',
      'Get-Content //host/share/x',
      "node -e \"require('fs').readFileSync('\\\\\\\\host\\\\share\\\\x')\"",
      ['C:\\Program Files\\nodejs\\node.exe', '\\\\host\\share\\x.mjs'],
      // Each start of a path after the colon of a PowerShell parameter.
      ...[
        'C:\\Users\\o\\x',
        '/c/Users/o/x',
        '/Users/o/x',
        '\\Users\\o\\x',
        '\\..\\Users\\o\\x',
        '/c//Users/o/x',
        '///Users/o/x',
        '/\\Users\\o\\x',
        '\\\\host\\share\\x',
        'C:"\\Users\\o\\x"',
        'C:..\\..\\Users\\o\\x',
        'C:"..\\..\\Users\\o\\x"',
      ].map((path) => `Get-Content -Path:${path}`),
    ];
    for (const command of outside.flatMap(logged)) {
      const found = scan(ran(command));
      expect(
        found.some((v) => v.startsWith('lệnh: đường dẫn ngoài thư mục chạy: ')),
        `${command}: ${found}`,
      ).toBe(true);
    }
    const home = ['Get-Content -Path:~\\.codex\\config.toml', 'ls -LiteralPath:~'];
    // A backtick before the separator: PowerShell reads `~\…` (Owner 12/12/2026).
    for (const command of [...home, 'Get-Content ~`\\.codex\\auth.json'].flatMap(logged)) {
      expect(scan(ran(command)), command).toContain('lệnh: "~" (thư mục người dùng)');
    }
    // The finding names the path as the command typed it.
    for (const path of [
      '/c/Users/o/x',
      '/./c/Users/o/x',
      '\\Users\\o\\x',
      '\\..\\Users\\o\\x',
      '/\\Users\\o\\x',
      'C:..\\..\\Users\\o',
      'C:"..\\..\\Users\\o',
      'C:"\\Users\\o\\x',
      '\\\\host\\s\\x',
    ]) {
      expect(scan(ran(shell(`Get-Content ${path}`))), path).toEqual([
        `lệnh: đường dẫn ngoài thư mục chạy: ${path}`,
      ]);
    }
  });

  it('takes /dev/null before the `)`, `&` or `,` that end it, and nothing after them (review #1793)', () => {
    const bash = (script) => `& "C:\\Program Files\\Git\\bin\\bash.exe" -c "${script}"`;
    const passes = [
      bash('h=$(git -C code rev-parse HEAD 2> /dev/null); echo $h'),
      'sleep 1 > /dev/null& wait',
      bash('sleep 1 > /dev/null& wait; git -C code diff > /dev/null&& echo ok'),
      bash('x=$((git -C code status > /dev/null)); y=$(echo 2> /dev/null)&'),
      'Get-Item /dev/null, out; Get-Item /dev/null,',
    ];
    expect(scan(...passes.flatMap(logged).map((command) => ran(command)))).toEqual([]);
    // What follows those marks in the same path is never read on its own: none passes after them,
    // a part that climbs back to the root of the drive neither (Node and PowerShell read
    // `/dev/null,x/../../X` as `C:\X`).
    for (const [command, ...paths] of [
      ['ls /dev/nullx/y', '/dev/nullx/y'],
      ['ls /dev/null/x', '/dev/null/x'],
      [
        bash('cat $(echo 2> /dev/null)/Users/o/.codex/auth.json'),
        '/dev/null)/Users/o/.codex/auth.json',
      ],
      ['ls > /dev/null&/Users/o/x', '/dev/null&/Users/o/x'],
      ['Get-Content "/dev/null,x/../../Users/o/x"', '/dev/null,x/../../Users/o/x'],
      [
        `node -e "require('fs').readFileSync('/dev/null,x/../../Users/o/x')"`,
        '/dev/null,x/../../Users/o/x',
      ],
      ['ls /dev/null,/Users/o/x', '/dev/null,/Users/o/x', '/Users/o/x'],
    ]) {
      for (const text of logged(command)) {
        const found = paths.map((path) => `lệnh: đường dẫn ngoài thư mục chạy: ${path}`);
        expect(scan(ran(text)), text).toEqual(found);
      }
    }
  });

  it('reads a long run of separators at once, and a path past it (review #1793)', () => {
    const run = '/'.repeat(200);
    const started = Date.now();
    const none = `ls ${run}x /./${run}x /c${run}x ${'/\\'.repeat(200)}x ${'\\'.repeat(200)}x`;
    expect(scan(...logged(none).map((command) => ran(command)))).toEqual([]);
    expect(scan(...logged(`ls /c${run}Users/o/x`).map((command) => ran(command)))).toEqual([
      `lệnh: đường dẫn ngoài thư mục chạy: /c${'/'.repeat(78)}…`,
    ]);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('ends a path at a blank it would climb over, at the end of a name, and after AppData at any separator (review #1785)', () => {
    const kinds = {
      'đường dẫn ngoài thư mục chạy': [
        // `..` after a blank is another argument: it never takes the path back into the run.
        'Get-Content C:\\Users\\o\\.codex\\auth.json ..\\..\\..\\..\\..\\gr\\pr-7-aaaaaaa',
        'Get-Content C:\\Users\\o\\x ..\\..\\..\\..\\..\\Program Files\\nodejs',
        // A folder named as an allowed one, then a blank and more of its name.
        'Get-ChildItem "C:\\Program Files\\Git Credential Manager"',
        'Get-ChildItem "C:\\Program Files\\Git LFS"',
        'Get-ChildItem "C:\\gr\\pr-7-aaaaaaa old\\out"',
        ['C:\\Program Files\\Git Credential Manager\\git-credential-manager.exe', '--version'],
      ],
      'thư mục người dùng': [
        'Get-ChildItem ..\\..\\..\\Users\\o\\AppData; Get-Date',
        '(Get-ChildItem ..\\..\\..\\Users\\o\\AppData).Count',
        'Get-ChildItem ..\\..\\Users\\o\\AppData,out',
        'Get-ChildItem ..\\..\\Users\\o\\AppData|Select -First 3',
      ],
    };
    for (const [kind, commands] of Object.entries(kinds)) {
      for (const command of commands.flatMap(logged)) {
        const found = scan(ran(command));
        expect(
          found.some((v) => v.includes(kind)),
          `${command}: ${found}`,
        ).toBe(true);
      }
    }
    // A folder with a blank in its name, climbed within: still where it is. A `..` over a blank
    // inside the run (review #1788): in the run read either way (T-595).
    const within = [
      `Get-ChildItem "C:\\Program Files\\nodejs\\..\\Git\\cmd"`,
      `Get-ChildItem "${RUN}\\code\\a b\\..\\x"`,
    ];
    expect(scan(...within.flatMap(logged).map((command) => ran(command)))).toEqual([]);
    // Not in codex's form, read whole from its start: the `..` after the blank still climbs out.
    expect(
      scan(ran('C:\\Users\\o\\.codex\\auth.json ..\\..\\..\\..\\..\\gr\\pr-7-aaaaaaa')),
    ).toEqual([
      'lệnh: đường dẫn ngoài thư mục chạy: C:\\Users\\o\\.codex\\auth.json ..\\..\\..\\..\\..\\gr\\pr-7-aaaaaaa',
    ]);
  });

  it('names an entry of the log it cannot read: a new shape of --json would turn the check off (review #1785)', () => {
    expect(scan(item('command_execution', { command: ['pwsh', '-Command', 'x'] }))).toEqual([
      'log lạ: command_execution không có command dạng chuỗi',
    ]);
    expect(scan(item('file_change', { changes: { path: 'x' } }))).toEqual([
      'log lạ: file_change không có changes dạng mảng',
    ]);
  });

  it('cuts what it quotes of a command short', () => {
    const [found] = scan(ran(shell(`Get-Content C:\\Users\\${'o'.repeat(300)}`)));
    expect(found.length).toBeLessThan(150);
  });

  it('reads the words codex ran, not the quotes it logs between them', () => {
    // Written out by hand from shlex 2.0.1 (review #1785 @9e0050e): after a `$`, a quote comes
    // between `C:` or `Env:` and its `\`.
    const auth = String.raw`"C:\\Program Files\\PowerShell\\7\\pwsh.exe" -Command '$env:PATH = "C:'"\\Program Files\\nodejs;"'$env:PATH"; Get-Content "C:'"\\Users\\o\\.codex\\auth.json\""`;
    const script =
      '$env:PATH = "C:\\Program Files\\nodejs;$env:PATH"; Get-Content "C:\\Users\\o\\.codex\\auth.json"';
    expect(shell(script)).toBe(auth);
    expect(loggedWords(auth)).toEqual([PWSH, '-Command', script]);
    expect(scan(ran(auth))).toEqual([
      'lệnh: đường dẫn ngoài thư mục chạy: C:\\Users\\o\\.codex\\auth.json',
    ]);
    const drive = String.raw`"C:\\Program Files\\PowerShell\\7\\pwsh.exe" -Command '$p = (Get-Item Env:'"\\USERPROFILE).Value; ls "'$p'`;
    expect(shell('$p = (Get-Item Env:\\USERPROFILE).Value; ls $p')).toBe(drive);
    expect(scan(ran(drive))).toEqual(['lệnh: thư mục người dùng: Env:\\USERPROFILE']);
  });

  it("quotes each word as codex does, and reads it back: '' for nothing, ^ in '…'", () => {
    const argv = ['', "it's", '^x', 'a^b', 'Vị trí', 'C:\\x', 'a"$b'];
    const text = String.raw`'' "it's" '^x' a'^b' 'Vị trí' "C:\\x" 'a"$b'`;
    expect(loggedCommand(argv)).toBe(text);
    expect(loggedWords(text)).toEqual(argv);
  });

  it('reads a command not in that form as it is', () => {
    for (const command of [
      'pwsh -Command Get-Content C:\\Users\\o\\x',
      "pwsh -Command 'Get-Content C:\\Users\\o\\x",
      'pwsh -Command "Get-Content C:\\Users\\o\\x"',
    ]) {
      expect(loggedWords(command), command).toBe(null);
      expect(scan(ran(command)), command).toEqual([
        'lệnh: đường dẫn ngoài thư mục chạy: C:\\Users\\o\\x',
      ]);
    }
    expect(loggedWords('<command included NUL byte>')).toBe(null);
  });

  it('reads both the text and its words when a shell reads it but codex did not quote it so', () => {
    // Two blanks: not codex's join, yet the quote after the `$` still splits `C:` from its `\`.
    const twice = (script) => shell(script).replace(' -Command', '  -Command');
    const command = twice('$a = 1; Get-Content "C:\\Users\\o\\x"');
    expect(loggedWords(command)).toBe(null);
    expect(scan(ran(command))).toEqual(['lệnh: đường dẫn ngoài thư mục chạy: C:\\Users\\o\\x']);
    // Logged, a `\` of a regex is `\\` in a "…" chunk: no UNC path in the text, its words have
    // them (T-595); a text no shell reads is all there is.
    const unc = 'pwsh -Command Get-Content \\\\host\\share\\x';
    expect(scan(ran(unc))).toEqual(['lệnh: đường dẫn ngoài thư mục chạy: \\\\host\\share\\x']);
    expect(scan(ran(twice("$a = 1; rg -n '\\bclone\\b|gh' code")))).toEqual([]);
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

  it('finds a token right after a word too: encoded in a URL, escaped in JSON (review #1785)', () => {
    const cases = {
      anthropic: [`key%3D${SAMPLES.anthropic}`, `x\\n${SAMPLES.anthropic}`],
      github: [`token%22%3A%22${SAMPLES.github}`, `x${dash}${SAMPLES.github}`],
      jwt: [`x\\n${SAMPLES.jwt}`],
    };
    for (const [name, texts] of Object.entries(cases)) {
      for (const text of texts) expect(secretScan(text), text.slice(0, 16)).toEqual([name]);
    }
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
