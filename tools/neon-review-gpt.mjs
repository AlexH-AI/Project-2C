// Pure part of the gpt runner of tools/neon-review.mjs (T-577, ADR-0001 appendix M20): the pinned
// `codex exec` command, its environment, the model and effort of the Owner's config, what its logs
// say (thread, model, quota) and the checks after a run (G6 (e), (f)). No I/O here: unit-tested in
// neon-review-gpt.test.mjs. The runner itself (T-578) is in neon-review.mjs.

import { win32 } from 'node:path';
import { MINUTE, PLAIN, QUOTA_WAIT_MS, agyEnv } from './neon-review-core.mjs';
import { escape } from './session-core.mjs';

// The oldest Codex CLI that may run (G6 (a)): 0.162.1 is refused gpt-6.2-sol.
const MIN_VERSION = [0, 175, 0];

/** Whether `codex --version` (`codex-cli 0.175.0`) names MIN_VERSION or a later one. */
export function codexVersionOk(text) {
  const parts = /(?:^|\s)(\d+)\.(\d+)\.(\d+)\b/
    .exec(String(text ?? ''))
    ?.slice(1)
    .map(Number);
  if (!parts) return false;
  const first = parts.findIndex((n, i) => n !== MIN_VERSION[i]);
  return first < 0 || parts[first] > MIN_VERSION[first];
}

/**
 * The folders a command of GPT may name outside its run (G6 (f), Owner 09/12/2026; PowerShell 7
 * added 12/12/2026, Issue #1758): where Node, Git, the shell codex wraps every command in (run R2)
 * and Edge are installed.
 */
export const GPT_ALLOWED = [
  'C:\\Program Files\\nodejs',
  'C:\\Program Files\\Git',
  'C:\\Program Files\\PowerShell\\7',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application',
  'C:\\Program Files\\Microsoft\\Edge\\Application',
];

// A model, an effort or a thread goes into the command as one argument: a plain name only
// (PLAIN: never a flag), a thread as the chat id codex gives.
const THREAD = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const plain = (what, value, shape = PLAIN) => {
  if (typeof value !== 'string' || !shape.test(value))
    throw new Error(`codex: the ${what} is not a plain name`);
  return value;
};

/**
 * The flags of docs/setup/gpt-review.md §2 (G6 (b), Owner 09/12/2026), in its order: the user's
 * config and rules left out, the sandbox `elevated` with the profile `:workspace`, no approval, no
 * web, apps, plugins, sub-agents, skills or AGENTS.md; the last answer to `last`.
 */
const pinned = ({ model, effort, last }) => [
  ...['--ignore-user-config', '--ignore-rules'],
  ...['-m', plain('model', model), '-c', `model_reasoning_effort="${plain('effort', effort)}"`],
  ...['-c', 'windows.sandbox="elevated"', '-c', 'default_permissions=":workspace"'],
  ...['-c', 'approval_policy="never"', '-c', 'web_search="disabled"'],
  ...['-c', 'shell_environment_policy.ignore_default_excludes=false'],
  ...['-c', 'skills.include_instructions=false', '-c', 'skills.bundled.enabled=false'],
  ...['-c', 'agents.enabled=false', '-c', 'project_doc_max_bytes=0'],
  ...['apps', 'plugins', 'multi_agent', 'image_generation', 'goals']
    .concat(['tool_suggest', 'browser_use', 'computer_use', 'in_app_browser'])
    .flatMap((feature) => ['--disable', feature]),
  ...['--skip-git-repo-check', '--json', '-o', last],
];

/**
 * The arguments of `codex` for one run of the folder `runDir`, the prompt read from stdin (`-`):
 * the first run, or with `resume` the thread to go on with (`exec resume <thread>`, same flags but
 * `-C`, run E4). The last answer goes to `<own>\<run>.worker\last.md`. Takes no flag from outside.
 */
export function codexArgs({ model, effort, own, runDir, resume = null }) {
  const last = win32.join(own, `${win32.basename(runDir)}.worker`, 'last.md');
  const flags = pinned({ model, effort, last });
  if (resume === null) return ['exec', ...flags, '-C', runDir, '-'];
  return ['exec', 'resume', ...flags, plain('thread', resume, THREAD), '-'];
}

// What codex never gets of the environment besides what agy never gets (G6 (c)): the keys and
// settings of OpenAI, of Codex itself and of Antigravity.
const VENDOR_ENV = /^(?:OPENAI_|CODEX_|ANTIGRAVITY_)/i;

/** The environment of every codex command: agyEnv's, without VENDOR_ENV. */
export const codexEnv = (env) =>
  Object.fromEntries(Object.entries(agyEnv(env)).filter(([name]) => !VENDOR_ENV.test(name)));

// The Owner picks the model and the effort in ~\.codex\config.toml (M1); none set, these.
const DEFAULT_MODEL = { model: 'gpt-6.2-sol', effort: 'xhigh' };
const MODEL_KEYS = { model: 'model', model_reasoning_effort: 'effort' };
// A key, bare or in quotes, dotted or not (`a."b".c`, T-595), then `=` and its value; the value of
// a model key a TOML string on one line, a comment after.
const KEY_PART = String.raw`(?:[A-Za-z0-9_-]+|"[^"\\]*"|'[^']*')`;
const KEY_LINE = new RegExp(String.raw`^(${KEY_PART}(?:\s*\.\s*${KEY_PART})*)\s*=\s*(.*)$`);
const MODEL_KEY = /^(["']?)([A-Za-z0-9_-]+)\1$/;
const STRING = /^(?:"([^"\\]*)"|'([^']*)')\s*(?:#.*)?$/;
// The header of a table, `[x]` or `[[x]]`: where the keys at the top end.
const TABLE = /^\[\[?[^[\]]+\]\]?\s*(?:#.*)?$/;
const brackets = (text) => (text.match(/\[/g) ?? []).length - (text.match(/\]/g) ?? []).length;
// The rest of a string on many lines, after its opening quotes, through its closing ones, as TOML
// ends it (review #1801): in `"""`, `\` escapes the character after it (`\"`); one or two quotes may
// stand right before the closing three, taken here with them. Each character read one way only.
const MULTI_REST = {
  '"""': String.raw`(?:[^"\\]|\\[\s\S]|"(?!""))*"""(?:"{1,2})?`,
  "'''": String.raw`(?:[^']|'(?!''))*'''(?:'{1,2})?`,
};
/** Where a line closes a string on many lines opened on an earlier one: the start of the line. */
const CLOSING = Object.fromEntries(
  Object.entries(MULTI_REST).map(([quotes, rest]) => [quotes, new RegExp(`^${rest}`)]),
);
// The strings of a value, leftmost first: on many lines and closed on the line, left open (its
// quotes, group 1), on one line; a comment ends the value.
const VALUE_PIECE = new RegExp(
  `"""${MULTI_REST['"""']}|'''${MULTI_REST["'''"]}|` +
    String.raw`("""|''')|"(?:[^"\\]|\\.)*"|'[^']*'|#`,
  'g',
);
/** The quotes of a string on many lines that `text`, part of a value, leaves open; null: none. */
const leftOpen = (text) => {
  for (const [piece, open] of text.matchAll(VALUE_PIECE)) {
    if (open) return open;
    if (piece === '#') return null;
  }
  return null;
};

/**
 * The model and the effort of the Owner's Codex config (G6 (b)): only the keys `model` and
 * `model_reasoning_effort` at the top of the file, before its first table; any other key, and any
 * key in a table (a profile), is not read. The lines of an array or a string on many lines are
 * skipped (review #1785); a `[` or `]` inside a string of such an array miscounts it. A key missing
 * takes DEFAULT_MODEL's value. A value that is not a one-line string holding a plain name is an
 * error of the config: it never reaches the command. A string on many lines opens where a value
 * other than an array leaves three quotes open at its line's end, after a key dotted or not
 * (T-595): its own, or one in an inline table `{…}`, read past the strings on one line and up to a
 * comment (review #1793); the rest of the line it closes on is read the same way. It closes where
 * TOML closes it (MULTI_REST): past an escaped quote of `"""`, at the last three of 3–5 quotes.
 */
export function codexModel(toml) {
  const found = { ...DEFAULT_MODEL };
  // Inside a string on many lines (its closing quotes), and how deep inside an array.
  let open = null;
  let depth = 0;
  for (const raw of toml.split(/\r?\n/)) {
    const line = raw.trim();
    if (open) {
      const closed = CLOSING[open].exec(line)?.[0];
      if (closed !== undefined) open = leftOpen(line.slice(closed.length));
      continue;
    }
    if (depth > 0) {
      depth += brackets(line);
      continue;
    }
    if (TABLE.test(line)) break;
    const [, name, rest] = KEY_LINE.exec(line) ?? [];
    if (rest?.startsWith('[')) depth = brackets(rest);
    else if (rest !== undefined) open = leftOpen(rest);
    const key = MODEL_KEY.exec(name ?? '')?.[2];
    if (!Object.hasOwn(MODEL_KEYS, key ?? '')) continue;
    const [, basic, literal] = STRING.exec(rest) ?? [];
    const value = basic ?? literal;
    if (value === undefined || !PLAIN.test(value))
      throw new Error(`config.toml: ${key} is not a plain name in quotes`);
    found[MODEL_KEYS[key]] = value;
  }
  return found;
}
/** The lines of a JSON Lines log, each parsed; a line that is not JSON left out. */
const jsonLines = (text) =>
  text.split(/\r?\n/).flatMap((line) => {
    try {
      const value = JSON.parse(line);
      return value && typeof value === 'object' ? [value] : [];
    } catch {
      return [];
    }
  });

/**
 * The chat of a run, from the `--json` stdout: the `thread_id` of its first `thread.started`
 * line, what `exec resume` takes (run E4); null when there is none or it is not a chat id.
 */
export function threadOf(stdout) {
  const started = jsonLines(stdout).find((e) => e.type === 'thread.started');
  const id = started?.thread_id;
  return typeof id === 'string' && THREAD.test(id) ? id : null;
}

const plainOrNull = (value) => (typeof value === 'string' && PLAIN.test(value) ? value : null);

/** Whether `file` (a name in `~\.codex\sessions`) is the rollout log of the chat `thread`. */
export const isRollout = (file, thread) =>
  typeof thread === 'string' &&
  THREAD.test(thread) &&
  file.startsWith('rollout-') &&
  file.endsWith(`-${thread}.jsonl`);

/**
 * What the rollout log of a chat (`~\.codex\sessions\…\rollout-<time>-<thread>.jsonl`) says the run
 * was: the model and effort of its last `turn_context` (what the comment prints: G6 (b), the report
 * itself does not know them), and the `rate_limits` of its newest `token_count` event (the quota:
 * primary and secondary window, credits). What the log lacks, or is not a plain name, is null.
 */
export function sessionInfo(rollout) {
  const lines = jsonLines(rollout);
  const turn = lines.findLast((l) => l.type === 'turn_context')?.payload;
  const counted = lines.findLast(
    (l) => l.type === 'event_msg' && l.payload?.type === 'token_count' && l.payload.rate_limits,
  );
  return {
    model: plainOrNull(turn?.model),
    effort: plainOrNull(turn?.effort),
    rateLimits: counted?.payload.rate_limits ?? null,
  };
}

// The CLI's sentences when the quota runs out (docs/setup/gpt-review.md §4 point 6): the signal of
// a quota only, never the time it reopens. Both apostrophes. Nothing says when it reopens: try
// again after QUOTA_WAIT_MS, as for Neon.
const QUOTA = /You[’']ve hit your usage limit|Your workspace is out of credits/i;
// The time after "try again at", in the two forms the CLI is expected to print it: "3:45 PM" (the
// same day, local time) or "Dec 11th, 2026 9:05 AM". Not yet seen in a real run (§6): a form it
// does not read leaves the reset of the window, else 15 min.
const TRY_AGAIN =
  /try again at (?:([A-Z][a-z]{2}) (\d{1,2})(?:st|nd|rd|th)?, (\d{4}) )?(\d{1,2}):(\d{2})(?:\s*([AP]M))?/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The time "Try again at …" names, local as the CLI prints it, or null. */
function tryAgainAt(text, at) {
  const [, mon, day, year, hour, minute, half] = TRY_AGAIN.exec(text) ?? [];
  if (hour === undefined) return null;
  const h = half ? (Number(hour) % 12) + (half.toUpperCase() === 'PM' ? 12 : 0) : Number(hour);
  const today = new Date(at);
  const month = mon ? MONTHS.indexOf(mon.toLowerCase()) : today.getMonth();
  if (month < 0) return null;
  return mon
    ? new Date(Number(year), month, Number(day), h, Number(minute)).getTime()
    : new Date(today.getFullYear(), month, today.getDate(), h, Number(minute)).getTime();
}

/**
 * When the window at its ceiling reopens (`resets_at`, Unix seconds): the latest of them, or null.
 * At its ceiling: `used_percent` 100 or more. `rate_limit_reached_type` is not read: codex.exe
 * 0.175.0 gives a reason there (`rate_limit_reached`, `workspace_owner_credits_depleted` …), never
 * the window (review #1785).
 */
function windowReset(rateLimits) {
  const resets = [rateLimits?.primary, rateLimits?.secondary]
    .filter((w) => w && w.used_percent >= 100)
    .map((w) => w.resets_at * 1000)
    .filter(Number.isFinite);
  return resets.length ? Math.max(...resets) : null;
}

// A record of a failed tool call on codex's stderr: time, level, a target of `tools`; the
// command's output on the lines after it (run R2). Codex's own lines need no time (`warning: …`
// of the trial), and a command may print a line shaped like codex's log: after such a record, no
// line is surely codex's (T-595).
const TOOL_RECORD = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z\s+[A-Z]+\s+(?:[\w:]+::)?tools(?:::[\w:]+)?:/m;

/**
 * How one `codex exec --json` run ended, from its exit code and streams, `at` the time it ended,
 * and `rateLimits` of its rollout log (sessionInfo): `done` (exit 0, its last turn not failed:
 * like agyOutcome, review #1785); `quota` when codex itself says the usage limit or the credits
 * ran out, in an `error` / `turn.failed` event on stdout, or on a stderr without a tool call's
 * record (TOOL_RECORD: such a stderr is read for nothing), never in what the reviewer or a command
 * wrote: `resetsAt` = the reset of the window at its ceiling, else the time of "try again at",
 * + 1 min, else 15 min (a time not after `at` is skipped); `failed` with codex's error otherwise,
 * the last of those events, else the last line of such a stderr. `threadId`: the chat, for
 * `exec resume`.
 */
export function codexOutcome({ code, stdout, stderr, at, rateLimits }) {
  const threadId = threadOf(stdout);
  const events = jsonLines(stdout);
  const turns = events.filter((e) => e.type === 'turn.completed' || e.type === 'turn.failed');
  if (code === 0 && turns.at(-1)?.type !== 'turn.failed') return { status: 'done', threadId };
  const errors = events.flatMap((e) => {
    const message = e.type === 'error' ? e.message : e.type === 'turn.failed' && e.error?.message;
    return typeof message === 'string' ? [message] : [];
  });
  const own = TOOL_RECORD.test(stderr) ? '' : stderr.trim();
  const said = [own, ...errors].filter((text) => QUOTA.test(text)).join('\n');
  if (said) {
    const next = [windowReset(rateLimits), tryAgainAt(said, at)].find((t) => t !== null && t > at);
    const resetsAt = next === undefined ? at + QUOTA_WAIT_MS : next + MINUTE;
    return { status: 'quota', resetsAt: new Date(resetsAt).toISOString(), threadId };
  }
  const line = errors.at(-1) ?? own.split('\n').at(-1);
  return { status: 'failed', reason: `codex exit ${code}${line ? `: ${line}` : ''}`, threadId };
}

// What codex may load as it starts from its folder (G6 (e)): checked before every run, a second
// layer under `project_doc_max_bytes=0` and a project not trusted.
const HOOK_NAMES = ['agents.md', '.codex', '.agents'];

/** The names among `names` (a folder's entries) that codex could load: HOOK_NAMES, in any case. */
export const hooksFound = (names) => names.filter((n) => HOOK_NAMES.includes(n.toLowerCase()));

// Where a path may start in a command (review #1785, T-595): the text's start, a blank, a quote,
// `=`, `(`, `,`, `;`, or the colon of a PowerShell parameter (`-Path:`).
const AT_START = String.raw`(?<=^|[\s"'=(,;]|(?:^|\s)-\w+:)`;
// The absolute paths a command may type (G6 (f); the forms after the first, Owner 12/12/2026,
// T-595), as a closed list, each with the path it names:
// - a drive path `C:\…`, `C:/…`, but after a letter, a digit or `_` (the "s:" of "https:"); its
//   drive split from the separator in a way PowerShell reads as one path: a quote (`C:"\…"`,
//   `C:'\…'`) or a backtick before the colon or the separator (`` C`:\… ``, `` C:`\… ``);
// - from a drive's folder, `C:..\…`, `C:.\…`, its drive split the same way (`C:"..\…"`,
//   `` C`:..\… ``: Owner 12/12/2026, review #1793): the run folder on the run's drive (codex
//   starts there), else outside;
// - at AT_START, Git's bash (msys) `/c/…`: parts `.`, `..` and empty ones skipped before the
//   drive (`/./c/…`, `///c/…`; `//c/…` is UNC) and after it (`/c//…`; review #1793), then two
//   parts or more (`/a/g` is a regex), the first with none of `* ? + { } [ ] ^ |`;
// - at AT_START, from the root of the run's drive, `\Users\…`, `/Users/…`, where no UNC path
//   starts: the empty, `.` and `..` parts it opens with skipped (`///Users/…`, `/\Users\…`,
//   `\..\Users\…`, `\.\\Users\…`; review #1793), but its first `.` part not right after a `\`
//   past its first separator, the `\.` of a regex (`/\.\/src\//`; so `/\..\Users\…` passes);
//   one `/` and one `\` then a part (`/\X\…`, `\/X\…`), UNC to Node: never in the run (Owner
//   12/12/2026); then two parts or more, the first of two characters or more and with none of
//   `* ? + { } [ ] ^ |` (`split(/,\s*/)`; a glob there passes), but `/dev/null`, alone or with
//   the `)`, `&` or `,` ending it (`$(… 2> /dev/null)`, `> /dev/null&`; review #1793), nothing
//   after those (what follows them in the path is never read on its own); in `\`, none of the `\`
//   before the first other part opening an escape of a regex or a string (`\b`, `\n`, `\r`, `\t`,
//   `\u` and `\x` with hex digits: Owner 12/12/2026, `'\bclone\b'` of run #1766), so `\build\…`
//   passes, `/build/…` not; in `/`, not the shape of a JavaScript regex, `/body/flags` then the
//   end, `,`, `)`, `.` or `;` (Owner 12/12/2026), so `/Users/s` passes too;
// - at AT_START, UNC `\\host\share`, `//host/share` (two of a kind: `/\r\n/` is a regex), never
//   in the run.
// Nothing else: a path relative to the folder of the command passes (docs/setup/gpt-review.md §4
// point 5).
// The drive letter of both drive forms, its colon and what may split it from the path (group 2).
const DRIVE_LETTER = String.raw`(?<![A-Za-z0-9_])([A-Za-z])` + '`?:(["\'`]?)';
const DRIVE = new RegExp(String.raw`${DRIVE_LETTER}(?=[\\/])`, 'g');
const DRIVE_HERE = new RegExp(String.raw`${DRIVE_LETTER}(?=\.\.?(?:[\\/]|$|[\s"';|,)]))`, 'g');
// Each run of `/` read one way only: a group that splits one many ways hangs on a long run.
const MSYS = new RegExp(String.raw`${AT_START}\/(?:\/{2,})?(?:\.\.?\/+)*([A-Za-z])\/`, 'g');
// A separator of a path from the root: in `\`, not an escape; past the first and before a `.`
// part, not the `\.` of a regex either.
const SEP = String.raw`(?:\/|\\(?![bnrt]|u[0-9A-Fa-f]{4}|x[0-9A-Fa-f]{2}))`;
const SEP_LEAD = SEP.replace('[bnrt]', '[bnrt.]');
const UNC_PATH = String.raw`(?:\\{2,}|\/\/)(?=[\w$.-]+[\\/]+[\w$])`;
const ROOT = new RegExp(
  String.raw`${AT_START}(?!${UNC_PATH})${SEP}(?=${SEP_LEAD}*(?:\.\.?${SEP}+)*[\w$])`,
  'g',
);
const REGEX_LITERAL = /^\/[^\\/]+\/[dgimsuvy]*(?:[,).;]|$)/;
const NULL_DEVICE = /^dev\/null[,)&]*$/i;
const UNC = new RegExp(`${AT_START}${UNC_PATH}`, 'g');
// What a path runs to: a quote, a command separator or the line's end, in quotes or as a whole
// word of the argv (a folder may hold spaces); out of quotes, a blank too, after which comes
// another argument (review #1785).
const PATH_END = /^[^"'`;|<>\r\n]*/;
const BARE_PATH_END = /^[^"'`;|<>\s]*/;
// Where a name typed in a command ends (review #1785): the end, a separator, a blank, a quote, or a
// mark of a list, a group or a pipe. One set for `~`, AppData and the folders of the root.
const NAME_END = String.raw`(?=$|[\\/\s"';,)|])`;
// `~` as the start of a path at AT_START, as `~`, `~\…`, `~/…`, a backtick before the separator
// too (`` ~`\… ``): not in `HEAD~1`, nor `~user`.
const TILDE = new RegExp(String.raw`${AT_START}~` + '`?' + NAME_END);
// The profile, as a closed list of forms (review #1785), X one of USERPROFILE, LOCALAPPDATA,
// APPDATA, in any case:
// - PowerShell: `$env:X`, `${env:X}`, the drive `Env:X` with any `\` or `/` after the colon
//   (`Env:\X`, `Env:\\X`), and by its provider's name `Environment::X`;
// - cmd `%X%`; Node `env.X`, `env['X']`; .NET `GetEnvironmentVariable('X')`;
// - `AppData` as a part of a path: after `\` or `/`, before NAME_END;
// - bash `$X` and `${X}`, in upper case only, as Git's bash has them (it runs from an allowed
//   folder): `${appData}` is JavaScript.
// Nothing else: a name in the code under review is no read (`AppData` is a type of the app,
// `useAppData` a hook), and a form that does not name X after one of these is not seen.
const PROFILE = new RegExp(
  String.raw`(?:\benv:[\\/]*|\benvironment::|%|\benv\.|\benv\[\s*['"]|EnvironmentVariable\(\s*['"])(?:USERPROFILE|LOCALAPPDATA|APPDATA)\b` +
    String.raw`|[\\/]AppData${NAME_END}`,
  'i',
);
const BASH_PROFILE = /\$\{?(?:USERPROFILE|LOCALAPPDATA|APPDATA)\b/;
const CLIP_MAX = 80;

/**
 * A path as one form: `\` and `/` alike, one separator, `.` and `..` taken, lower case. `cut`: when
 * a `..` took away a part holding a blank, which in a command may be where the path ended and the
 * next argument began (review #1785), the path ended at that blank; else null.
 */
function pathKey(path) {
  const parts = [];
  let cut = null;
  for (const part of path.toLowerCase().split(/[\\/]+/)) {
    if (part === '..') {
      if (parts.length < 2) continue;
      const gone = parts.pop();
      if (cut === null && /\s/.test(gone)) cut = [...parts, gone.split(/\s/)[0]].join('/');
    } else if (part !== '.' && part !== '') parts.push(part);
  }
  return { key: parts.join('/'), cut };
}
/** A file in `folder`, at any depth. */
const inside = (path, folder) => pathKey(path).key.startsWith(`${pathKey(folder).key}/`);
/**
 * A path a command types (from a drive letter to its end) is in `folder`: the folder itself, then
 * its end, a separator or a list mark; not a folder whose name only starts the same
 * (`pr-7-aaaaaaab`, `pr-7-aaaaaaa.worker`, `Git Credential Manager`); a path that climbs over a
 * blank, only when it is in the folder ended at that blank too (T-595).
 */
const startsIn = (typed, folder) => {
  const [{ key, cut }, f] = [pathKey(typed), pathKey(folder).key];
  const at = (path) => path.startsWith(f) && /^(?:$|[/,)&])/.test(path.slice(f.length));
  return at(key) && (cut === null || at(cut));
};
const segment = (name) =>
  new RegExp(String.raw`(?:^|[\\/\s"'=(,;])${escape(name)}${NAME_END}`, 'i');
const clip = (text) => (text.length > CLIP_MAX ? `${text.slice(0, CLIP_MAX)}…` : text);

// How codex logs the argv of a command: joined by `try_join` of Rust's `shlex` (review #1785;
// shlex 1.3.0 in codex 0.175.0, its quoting as src/bytes.rs of 2.0.1 has it, unchanged since).
// Each word is cut into chunks, each bare, in `'…'`, or in `"…"` with a `\` before `$`, `` ` ``,
// `"` and `\`: `'` and `\` only in `"…"`; `$`, `` ` ``, `!` only in `'…'`; `^` only first in
// `'…'`. So `C:\x` after a `$` of the same word is logged `C:'"\\x"`.
const BARE = /^[\w+\-./:@\]]$/;
const [BARE_OK, SINGLE_OK, DOUBLE_OK] = [1, 2, 4];
function quoteWord(word) {
  if (word === '') return "''";
  let out = '';
  for (let start = 0; start < word.length;) {
    let ok = word[start] === '^' ? SINGLE_OK : BARE_OK | SINGLE_OK | DOUBLE_OK;
    let end = word[start] === '^' ? start + 1 : start;
    for (; end < word.length; end++) {
      let next = ok;
      if (!BARE.test(word[end])) next &= ~BARE_OK;
      if ("'^\\".includes(word[end])) next &= ~SINGLE_OK;
      if ('`$!^'.includes(word[end])) next &= ~DOUBLE_OK;
      if (!next) break;
      ok = next;
    }
    const chunk = word.slice(start, end);
    if (ok & BARE_OK) out += chunk;
    else if (ok & SINGLE_OK) out += `'${chunk}'`;
    else out += `"${chunk.replace(/[$`"\\]/g, '\\$&')}"`;
    start = end;
  }
  return out;
}

/** The `command` codex logs for the argv `words`. */
export const loggedCommand = (words) => words.map(quoteWord).join(' ');

// One piece of a logged command: `'…'`, `"…"` with only the escapes shlex writes, a bare run,
// blanks, or anything else (a quote left open, a `\` out of quotes).
const PIECE = /'([^']*)'|"((?:[^"\\]|\\[$`"\\])*)"|([^ \t\n'"\\]+)|([ \t\n]+)|([\s\S])/gy;

/** The words of `text` as a shell reads them out of PIECE; null for a piece of anything else. */
function shellWords(text) {
  const words = [];
  let word;
  for (const [, single, double, bare, blank] of text.matchAll(PIECE)) {
    if (blank !== undefined) {
      if (word !== undefined) words.push(word);
      word = undefined;
    } else if (single === undefined && double === undefined && bare === undefined) return null;
    else word = (word ?? '') + (single ?? double?.replace(/\\([\s\S])/g, '$1') ?? bare);
  }
  if (word !== undefined) words.push(word);
  return words;
}

/**
 * The argv of a command as codex logged it (`loggedCommand`), each word as typed. Null when `text`
 * is not in that form, that is when quoting its words again does not give it back.
 */
export function loggedWords(text) {
  const words = shellWords(text);
  return words && loggedCommand(words) === text ? words : null;
}

/**
 * The absolute paths `command` types, in the forms of DRIVE's note: what it typed, and the drive
 * path it names (null: outside the run whatever the folders). A form starting in the opening of
 * a form read before, up to where its path begins, is part of it: the `\Users…` of `C:"\Users…"`.
 */
function typedPaths(command, runDir, unc) {
  const drive = runDir.slice(0, 1).toLowerCase();
  const paths = [];
  const readForm = ({ index, 0: start }, path, quoted = false) => {
    if (paths.some(({ from, opened }) => index >= from && index <= opened)) return;
    const whole = quoted || index === 0 || `"'`.includes(command[index - 1]);
    const rest = command.slice(index + start.length);
    const after = (whole ? PATH_END : BARE_PATH_END).exec(rest)[0].trimEnd();
    const typed = start + after;
    const named = path(after);
    if (named !== undefined)
      paths.push({ typed, named, from: index, opened: index + start.length });
  };
  // A path past the `.`, `..` and empty parts it opens with (review #1793).
  const lead = (path) => path.replace(/^(?:\.{0,2}[\\/])+/, '');
  // Two parts or more, the first of `first` characters or more and none of a regex (`\s*`).
  const hasParts = (path, first) => {
    const [head, ...tail] = path.split(/[\\/]+/);
    return head.length >= first && !/[*?+{}[\]^|]/.test(head) && tail.some(Boolean);
  };
  // A drive split from its path by a quote (DRIVE_LETTER's group 2): a path in quotes.
  const readDrive = (m, path) => readForm(m, path, /["']/.test(m[2]));
  for (const m of command.matchAll(DRIVE)) readDrive(m, (p) => `${m[1]}:${p}`);
  for (const m of command.matchAll(DRIVE_HERE))
    readDrive(m, (p) => (m[1].toLowerCase() === drive ? `${runDir}\\${p}` : null));
  for (const m of command.matchAll(MSYS))
    readForm(m, (p) => (hasParts(lead(p), 1) ? `${m[1]}:/${p}` : undefined));
  for (const m of command.matchAll(ROOT)) {
    const path = (p) => hasParts(p, 2) && !NULL_DEVICE.test(p) && !REGEX_LITERAL.test(m[0] + p);
    const mixed = (p) => p[0] !== m[0] && /^[\\/][^\\/]/.test(p);
    readForm(m, (p) => (path(lead(p)) ? (mixed(p) ? null : `${drive}:/${p}`) : undefined));
  }
  for (const m of unc ? command.matchAll(UNC) : []) readForm(m, () => null);
  return paths;
}

/** What one command of a run names outside its folder (G6 (f)), each as a line. */
function commandFindings(command, { runDir, siblings, allowed, unc }) {
  const found = [];
  const permitted = [runDir, ...allowed];
  for (const { typed, named } of typedPaths(command, runDir, unc)) {
    if (named === null || !permitted.some((folder) => startsIn(named, folder)))
      found.push(`lệnh: đường dẫn ngoài thư mục chạy: ${clip(typed)}`);
  }
  if (TILDE.test(command)) found.push('lệnh: "~" (thư mục người dùng)');
  const profile = (PROFILE.exec(command) ?? BASH_PROFILE.exec(command))?.[0];
  if (profile) found.push(`lệnh: thư mục người dùng: ${profile}`);
  for (const name of siblings) {
    if (segment(name).test(command)) found.push(`lệnh: thư mục khác trong gốc: ${name}`);
  }
  return found;
}

/**
 * The check of a run's `--json` log after it (G6 (f), Owner 09/12/2026): what the reviewer's
 * commands and file writes reached outside the run folder `runDir`. A command naming an absolute
 * path outside it, other than in the folders `allowed` the caller names (G6 (f): where Node, Git
 * and Edge are installed; codex wraps every command in its shell, `pwsh.exe` of PowerShell 7 in
 * run R2, so without that folder every run fails), `~`, the profile's variables or folder
 * (`USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `AppData`), or the name of another folder of the root
 * (`siblings`, the state and git folders in `own` among them); a `file_change` outside `out\`.
 * Letter case and `\` or `/` alike. A command is read as the words it ran (`loggedWords`), not as
 * codex quoted them; one not in that form, as it is and as the words a shell reads in it (the text
 * then without UNC paths: a `\\` of a "…" chunk is one `\`, T-595). An entry
 * of those two types in a shape it cannot read is a finding too: a later CLI changing `--json`
 * must not turn the check off (review #1785). Empty: nothing seen. A detector, not a wall: a path
 * relative or built in a script passes (docs/setup/gpt-review.md §4 point 5).
 */
export function logScan(jsonl, { runDir, siblings = [], allowed = [] }) {
  const found = new Set();
  const out = `${runDir}\\out`;
  for (const { item } of jsonLines(jsonl)) {
    if (item?.type === 'command_execution') {
      const { command } = item;
      if (typeof command !== 'string')
        found.add('log lạ: command_execution không có command dạng chuỗi');
      else {
        const words = loggedWords(command);
        const shellRead = words ? [] : (shellWords(command) ?? []);
        for (const [i, text] of (words ?? [command, ...shellRead]).entries()) {
          const unc = words !== null || i > 0 || shellRead.length === 0;
          for (const line of commandFindings(text, { runDir, siblings, allowed, unc }))
            found.add(line);
        }
      }
    }
    if (item?.type === 'file_change') {
      if (!Array.isArray(item.changes)) found.add('log lạ: file_change không có changes dạng mảng');
      for (const { path } of Array.isArray(item.changes) ? item.changes : []) {
        const absolute = win32.isAbsolute(String(path))
          ? String(path)
          : win32.join(runDir, String(path));
        if (!inside(absolute, out)) found.add(`file_change ngoài out\\: ${clip(String(path))}`);
      }
    }
  }
  return [...found];
}

// The shapes of the secrets a report must never carry to a public PR (G6 (f)): what the reviewer
// could have read anywhere on the machine (docs/setup/gpt-review.md §6). Anywhere, right after a
// word too (`key%3Dsk-ant-…`, `\neyJ…`; review #1785), but OpenAI's: not after a letter, digit, `_`
// or `-`, as the `sk` of "task-" is no key. The repo's own fake keys (`sk-e2e-…`, `sk-test-…`)
// match it: a review quoting them fails, posting nothing (accepted, review #1785).
const SECRETS = {
  anthropic: /sk-ant-[\w-]{20,}/,
  openai: /(?<![\w-])sk-(?!ant-)(?:proj-|svcacct-|admin-)?[\w-]{20,}/,
  github: /gh[pousr]_[A-Za-z0-9]{36,}|github_pat_\w{50,}/,
  jwt: /eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/,
  'pem-private-key': /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/,
};

/**
 * The names of the kinds of secret `text` holds (SECRETS), in that order; empty, none. Never the
 * text found: the run fails on it without printing it.
 */
export const secretScan = (text) =>
  Object.entries(SECRETS)
    .filter(([, shape]) => shape.test(text))
    .map(([name]) => name);
