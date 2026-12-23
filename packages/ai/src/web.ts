/**
 * Analysis through ChatGPT web, by hand (spec Phase 5 §3.1, P7): the app builds one message for the
 * user to paste into chatgpt.com, then checks each answer the user pastes back as it checks a model's
 * (first JSON block, V1–V6), with the same attempts and retry message as the AI calls
 * (`attempts.ts`). Nothing here calls the network: no adapter, no `AiRunner` (§3.1 item 5).
 * The session is a value the panel keeps; it is never stored (item 4).
 */
import { LINE_BREAK, normalizeText, type KycGateState, type Language } from '@p2c/domain';
import {
  ANALYSIS_PROMPTS_BY_LANGUAGE,
  analysisOutcome,
  checkAnalysisAnswer,
  NO_MODEL,
  subjectOf,
  takeAnalysisInput,
  type AnalysisSubject,
} from './analysis-steps';
import { MAX_ATTEMPTS, nextRetry, type CheckedAnswer } from './attempts';
import { codePointsOver } from './code-points';
import { RETRY_TEMPLATES } from './prompts/retry';
import type { AnalysisRow, AnalysisSource } from './run';
import { MAX_AI_RAW_OUTPUT, type AnalysisInput } from './schema';
import { cleanText } from './text-match';
import type { ValidationIssue } from './validator';

/**
 * The `web@1` wrapper (prompts G5 §6a, Owner 08/10/2026), word for word from
 * `docs/design/phase-5-prompts.md`; changing a word is `web@2` through G5.
 */
export const WEB_WRAPPER = {
  version: 'web@1',
  template: `Tin nhắn này có hai phần. Phần HƯỚNG DẪN là chỉ dẫn cho toàn bộ cuộc trò chuyện; phần ĐẦU VÀO chính là khối JSON mà hướng dẫn gọi là "tin nhắn tiếp theo". Chỉ dùng thông tin trong ĐẦU VÀO: không tìm kiếm web, không dùng nguồn bên ngoài, không dùng thông tin từ các cuộc trò chuyện khác. Chỉ trả lời bằng đúng một khối JSON theo định dạng trong hướng dẫn, không thêm lời giải thích.

=== HƯỚNG DẪN ===
{prompt}

=== ĐẦU VÀO ===
{input}`,
} as const;

/** The wrapper in the language of the session; `web-en@1` word for word from the English G5 §2.7. */
export const WEB_WRAPPERS = {
  vi: WEB_WRAPPER,
  en: {
    version: 'web-en@1',
    template: `This message has two parts. The INSTRUCTIONS part is the guidance for the whole conversation; the INPUT part is the JSON block that the instructions call "the next message". Use only the information in INPUT: do not search the web, do not use outside sources, do not use information from other conversations. Answer with exactly one JSON block in the format the instructions give, with no explanation.

=== INSTRUCTIONS ===
{prompt}

=== INPUT ===
{input}`,
  },
} as const satisfies Record<Language, { readonly version: string; readonly template: string }>;

/**
 * The `prompt_version` of a ChatGPT web analysis (§7.1): the mode's prompt, then the wrapper's, both
 * in the language of the session (Vietnamese when left out, until A8f).
 */
export function webPromptVersion(mode: AnalysisInput['mode'], language: Language = 'vi'): string {
  const prompt = ANALYSIS_PROMPTS_BY_LANGUAGE[language][mode];
  return `${prompt.version}+${WEB_WRAPPERS[language].version}`;
}

/**
 * The message to paste: the mode prompt and the input JSON (as sent to OpenCode) in the wrapper, both
 * in the language `input` was built in (Vietnamese when left out, until A8f).
 */
export function buildWebMessage(input: AnalysisInput, language: Language = 'vi'): string {
  const { system } = ANALYSIS_PROMPTS_BY_LANGUAGE[language][input.mode];
  const parts = { prompt: system, input: JSON.stringify(input) };
  // One pass, so a `{input}` in the prompt or a `$` anywhere is left as it is.
  return WEB_WRAPPERS[language].template.replace(
    /\{(prompt|input)\}/g,
    (_, key: keyof typeof parts) => parts[key],
  );
}

/** One customer's ChatGPT web analysis, from the click to the row to record. */
export interface WebSession extends AnalysisSubject {
  readonly input: AnalysisInput;
  /** The language of the click, kept to the row; Vietnamese when none was given, until A8f. */
  readonly language?: Language | undefined;
  /** The pastes checked so far, all wrong: none before the first one. */
  readonly attempts: readonly CheckedAnswer[];
}

export type WebAnalysisRequest = AnalysisSource;

export type WebStart =
  | { readonly kind: 'session'; readonly session: WebSession; readonly message: string }
  /** The gate lets no AI through (P2), as for the Phân tích button. */
  | { readonly kind: 'blocked'; readonly state: KycGateState };

/** Takes the input now (§3.1) and gives the message to copy. */
export function startWebAnalysis(request: WebAnalysisRequest): WebStart {
  const { profile, today, language } = request;
  const input = takeAnalysisInput(profile, today, language && request);
  if ('kind' in input) return input;
  return {
    kind: 'session',
    session: { ...subjectOf(request), input, language, attempts: [] },
    message: buildWebMessage(input, language),
  };
}

/**
 * A line as it is compared (G5 §6a, R2-03): cleaned as V3–V6 read a text (no invisible character
 * nor NUL, then NFKC: DR6-17, DR6-142; a stray mark as a space: DR6-122; each run of white space
 * as one space, trimmed), without a quote prefix (`>`, `> >`…).
 */
const ownLine = (line: string) =>
  cleanText(line)
    .replace(/^[\s>]*>/u, '')
    .trim();

/**
 * Lines only the app writes in a language: the frame lines of its wrapper (`=== HƯỚNG DẪN ===`,
 * `=== ĐẦU VÀO ===`) and the first and last lines of its retry message (G5 §5).
 */
const linesIn = (language: Language) =>
  [
    ...WEB_WRAPPERS[language].template.split('\n').filter((line) => /^=== .+ ===$/.test(line)),
    ...RETRY_TEMPLATES[language].split('\n').filter((line) => !line.includes('{issues}')),
  ].map(ownLine);

/**
 * The lines of the app by the language of the session. A paste with one of them on a line of its own
 * is the app's message, all or part of it, never ChatGPT's answer (DR5-49, R2-04). An English
 * session knows the Vietnamese ones too, as the message of a session before it may be pasted by
 * mistake; a Vietnamese session knows its own only (English G5 §2.7).
 */
const OWN_LINES: Readonly<Record<Language, readonly string[]>> = {
  vi: linesIn('vi'),
  en: [...linesIn('en'), ...linesIn('vi')],
};

/**
 * More code units than twice the limit is too long whatever the paste holds (a code point is at
 * most two), so a paste is read on this many of its code units at most (DR5-09).
 */
const MAX_READ = 2 * MAX_AI_RAW_OUTPUT;

/**
 * Whether a line of the paste is one of the app's own, in a session in `language`. A line ends where
 * a KYC note's does (`LINE_BREAK` of `domain`: G5 §6a, §12.3, §13.4, DR6-123), so the two never
 * part. Only the first `MAX_READ` code units are read, so a huge paste is never split nor normalized
 * whole (DR5-09), and the app's message pasted back is named for what it is however long (review
 * #521); a line they cut is left out.
 */
function isOwnMessage(pasted: string, language: Language): boolean {
  const lines = pasted.slice(0, MAX_READ).split(LINE_BREAK);
  if (pasted.length > MAX_READ) lines.pop();
  return lines.some((line) => OWN_LINES[language].includes(ownLine(line)));
}

/**
 * Whether a paste is blank: nothing but white space and characters that show nothing, as every box
 * of the app reads it (`normalizeText`, K20, DR6-168). A paste longer than `MAX_READ` code units is
 * never normalized, so never blank (DR5-09): `checkWebAnswer` refuses it as too long. The one rule
 * of `checkWebAnswer` and of the "Kiểm tra và lưu" button at each key (review #1066).
 */
export function isBlankWebAnswer(pasted: string): boolean {
  return pasted.length <= MAX_READ && normalizeText(pasted) === '';
}

export type WebAnswerResult =
  /**
   * Not an attempt (§3.1 item 3): the paste is blank (`isBlankWebAnswer`), is the app's own
   * message pasted back, or is longer than `MAX_AI_RAW_OUTPUT` characters (by code point, as
   * `raw_output` is cut).
   */
  | { readonly kind: 'unusable'; readonly reason: 'EMPTY' | 'OWN_MESSAGE' | 'TOO_LONG' }
  /** The first paste is wrong: show the issues; "Copy yêu cầu sửa" copies `retryMessage` (G5 §5). */
  | {
      readonly kind: 'retry';
      readonly session: WebSession;
      readonly issues: readonly ValidationIssue[];
      readonly retryMessage: string;
    }
  /** Accepted, or rejected after the second wrong paste: the row for `recordAiAnalysis`. */
  | { readonly kind: 'record'; readonly row: AnalysisRow };

/** Checks one pasted answer; `session` is left as it was. */
export function checkWebAnswer(session: WebSession, pasted: string): WebAnswerResult {
  if (session.attempts.length >= MAX_ATTEMPTS) throw new RangeError('The web session is over');
  const { input, language = 'vi' } = session;
  if (isOwnMessage(pasted, language)) return { kind: 'unusable', reason: 'OWN_MESSAGE' };
  // A huge paste is never normalized nor counted whole either (DR5-09).
  if (pasted.length > MAX_READ) return { kind: 'unusable', reason: 'TOO_LONG' };
  if (isBlankWebAnswer(pasted)) return { kind: 'unusable', reason: 'EMPTY' };
  if (codePointsOver(pasted, MAX_AI_RAW_OUTPUT)) return { kind: 'unusable', reason: 'TOO_LONG' };
  const attempts = [...session.attempts, checkAnalysisAnswer(input, pasted, false, language)];
  const retry = nextRetry(attempts, language);
  if (retry !== null) {
    const { issues } = attempts.at(-1)!;
    return { kind: 'retry', session: { ...session, attempts }, issues, retryMessage: retry };
  }
  const row: AnalysisRow = {
    ...subjectOf(session),
    ...analysisOutcome(input, attempts),
    provider: 'CHATGPT_WEB',
    ...NO_MODEL,
    promptVersion: webPromptVersion(input.mode, language),
  };
  return { kind: 'record', row };
}
