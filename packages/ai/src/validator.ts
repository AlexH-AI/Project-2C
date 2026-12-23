/**
 * Validator of the AI output (spec Phase 5 §6.4, prompts G5 §7–§8): V1 schema, V2 evidence and
 * hạng mục, V3–V6 blocked phrases for analysis / discovery; V7 drops wrong extraction facts one by
 * one (`filterExtraction`). Each issue's `detail` is in the language of the call (English G5 §4.1):
 * it goes back to the model in the retry message (prompts §5) and is stored in `validator_json` as
 * written.
 */
import {
  KYC_FIELDS,
  normalizeKycValue,
  normalizeText,
  type KycCategory,
  type KycField,
  type KycValue,
  type Language,
} from '@p2c/domain';
import type * as z from 'zod/mini';
import { BLOCKLISTS } from './blocklists';
import { codePointsOver, cutCodePoints } from './code-points';
import {
  AI_OUTPUT_SCHEMAS,
  type AiMode,
  type AnalysisOutput,
  type DiscoveryOutput,
  type ExtractionOutput,
} from './schema';
import { matchText, type Matcher, type MatchText, type Span } from './text-match';

export const VALIDATION_CODES = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7'] as const;

export type ValidationCode = (typeof VALIDATION_CODES)[number];

export interface ValidationIssue {
  readonly code: ValidationCode;
  /** Where in the output, e.g. `hypotheses[0].text`; `$` is the whole output. */
  readonly path: string;
  readonly detail: string;
}

/** What V2 checks the analysis / discovery output against: the input sent to the model. */
export interface OutputCheckInput {
  /** `F{seq}` codes of the facts in the input; a superseded fact is not there. */
  readonly factCodes: readonly string[];
  /** Hạng mục the gate lists as missing. */
  readonly missingCategories: readonly KycCategory[];
}

/** The words of a `detail` in one language. */
interface Reasons {
  readonly noJson: string;
  readonly cut: string;
  readonly missing: string;
  readonly wrongType: string;
  readonly wrongValue: string;
  readonly expected: (type: string) => string;
  readonly oneOf: (values: string) => string;
  readonly atLeast: (count: number | bigint) => string;
  readonly over: (count: number | bigint) => string;
  /** A message of `schema.ts`, which writes them in Vietnamese. */
  readonly schema: (message: string) => string;
  readonly notInInput: (codes: string) => string;
  readonly moreCodes: (count: number) => string;
  readonly notMissing: (category: KycCategory) => string;
  readonly contains: (phrase: string) => string;
  readonly fieldRefused: (field: string) => string;
  readonly valueRefused: (field: KycField) => string;
  readonly notInNote: string;
  readonly moreIssues: (count: number) => string;
}

/**
 * The messages of the output schemas in an English call. `schema.ts` stands alone for `db` and keeps
 * its Vietnamese ones, so a message added there needs its line here (a test finds one without).
 */
const SCHEMA_MESSAGES_EN: Readonly<Record<string, string>> = {
  'sai định dạng, cần mã dữ kiện dạng F12': 'wrong format, expected a fact code such as F12',
  'trích trùng một dữ kiện': 'cites the same fact twice',
  'cần evidence hoặc missingCategory': 'needs evidence or missingCategory',
  'chuỗi rỗng': 'empty string',
  'không có chữ': 'no letters',
  'quá 300 ký tự': 'over 300 characters',
  'quá 1 000 ký tự kể cả ký tự vô hình': 'over 1 000 characters including invisible characters',
  // After "missing, " or "wrong type, ".
  'cần string, number hoặc boolean': 'expected string, number or boolean',
};

/**
 * The words by the language of the call, the English ones word for word from the English G5 §4.2
 * (Owner 13/12/2026); changing a word goes through G5.
 */
const REASONS: Readonly<Record<Language, Reasons>> = {
  vi: {
    noJson: 'không có khối JSON',
    cut: 'trả lời bị cắt (hết maxTokens) trước khi khối JSON kết thúc',
    missing: 'thiếu',
    wrongType: 'sai kiểu',
    wrongValue: 'giá trị không hợp lệ',
    expected: (type) => `cần ${type}`,
    oneOf: (values) => `cần một trong: ${values}`,
    atLeast: (count) => `cần ít nhất ${count} phần tử`,
    over: (count) => `quá ${count} phần tử`,
    schema: (message) => message,
    notInInput: (codes) => `${codes} không có trong đầu vào`,
    moreCodes: (count) => `và ${count} mã khác`,
    notMissing: (category) => `${category} không phải hạng mục đang thiếu`,
    contains: (phrase) => `có "${phrase}"`,
    fieldRefused: (field) => `trường "${field}" không được phép`,
    valueRefused: (field) => `giá trị không hợp với trường "${field}"`,
    notInNote: 'trích dẫn không có trong ghi chú',
    moreIssues: (count) => `và ${count} lỗi khác`,
  },
  en: {
    noJson: 'no JSON block',
    cut: 'the answer was cut (maxTokens reached) before the JSON block ended',
    missing: 'missing',
    wrongType: 'wrong type',
    wrongValue: 'invalid value',
    expected: (type) => `expected ${type}`,
    oneOf: (values) => `expected one of: ${values}`,
    atLeast: (count) => `needs at least ${count} items`,
    over: (count) => `more than ${count} items`,
    schema: (message) => SCHEMA_MESSAGES_EN[message] ?? message,
    notInInput: (codes) => `${codes} not in the input`,
    moreCodes: (count) => `and ${count} more codes`,
    notMissing: (category) => `${category} is not a missing category`,
    contains: (phrase) => `contains "${phrase}"`,
    fieldRefused: (field) => `field "${field}" is not allowed`,
    valueRefused: (field) => `value does not fit field "${field}"`,
    notInNote: 'quote is not in the note',
    moreIssues: (count) => `and ${count} more issues`,
  },
};

/**
 * The answer was cut by `maxTokens` before its JSON block ended (DR5-05), by the language of the
 * call: said instead of "no JSON block", so neither the RM nor the retry message reads it as an
 * answer without JSON (spec §6.1).
 */
export const CUT_ANSWERS: Readonly<Record<Language, ValidationIssue>> = {
  vi: { code: 'V1', path: '$', detail: REASONS.vi.cut },
  en: { code: 'V1', path: '$', detail: REASONS.en.cut },
};

/** That of a Vietnamese call. */
export const CUT_ANSWER = CUT_ANSWERS.vi;

/**
 * Issues of an output parsed from the model's answer, `null` (or `undefined`) when the answer had no
 * JSON block. Extraction is checked for V1 only here: V7 drops single facts (`filterExtraction`),
 * never the whole answer, so it takes no `input`. Any other mode needs it, also a mode typed
 * `AiMode` (`[M]` keeps the condition from distributing over the union, review #420); without it,
 * the call throws rather than skip V2–V6. `language` is that of the call: its lists V3–V6 run
 * (English G5 §3.1) and its words the issues have; Vietnamese when left out, until A8f.
 */
export function validateOutput<M extends AiMode>(
  mode: M,
  parsed: unknown,
  ...[input, language = 'vi']: [M] extends ['extraction']
    ? [input?: undefined, language?: Language]
    : [input: OutputCheckInput, language?: Language]
): ValidationIssue[] {
  const reasons = REASONS[language];
  if (parsed == null) return [{ code: 'V1', path: '$', detail: reasons.noJson }];
  const result = AI_OUTPUT_SCHEMAS[mode].safeParse(parsed);
  if (!result.success) {
    return capped(
      result.error.issues.map((issue) => schemaIssue(issue, parsed, reasons)),
      reasons,
    );
  }
  if (mode === 'extraction') return [];
  if (input === undefined) throw new TypeError(`validateOutput needs the input in ${mode} mode`);
  const items = itemsOf(result.data as AnalysisOutput | DiscoveryOutput);
  return capped(
    [
      ...evidenceIssues(items, input, reasons),
      ...items.flatMap((item) => phraseIssues(item, language)),
    ],
    reasons,
  );
}

/** The most issues one check lists; the retry message has one line for each (prompts §5). */
const MAX_ISSUES = 30;

/**
 * The first issues, the rest counted in the last one: thousands of wrong elements (malformed codes,
 * one schema issue each) keep the retry message and `validator_json` small (MS-A1, review #521).
 */
function capped(issues: ValidationIssue[], reasons: Reasons): ValidationIssue[] {
  if (issues.length <= MAX_ISSUES) return issues;
  const kept = issues.slice(0, MAX_ISSUES - 1);
  // Named by the first issue left out.
  const { code } = issues[MAX_ISSUES - 1]!;
  return [...kept, { code, path: '$', detail: reasons.moreIssues(issues.length - kept.length) }];
}

/** What every element of an analysis / discovery block has in common. */
interface OutputElement {
  readonly text: string;
  readonly evidence: readonly string[];
  readonly missingCategory?: KycCategory;
}

interface OutputItem extends OutputElement {
  readonly block: string;
  readonly path: string;
}

/** Every element of every block, in block order. */
function itemsOf(output: AnalysisOutput | DiscoveryOutput): OutputItem[] {
  const blocks: [string, readonly OutputElement[]][] = Object.entries(output);
  return blocks.flatMap(([block, elements]) =>
    elements.map((element, i) => ({ ...element, block, path: `${block}[${i}]` })),
  );
}

/** A wrong evidence list names this many of its wrong codes and counts the rest. */
const MAX_LISTED_CODES = 5;

/**
 * V2: cited facts are in the input, a named hạng mục is one the gate lists as missing. The wrong
 * codes of one element make one issue, so thousands of them keep the retry message and
 * `validator_json` small (CL-A8, MS-A1).
 */
function evidenceIssues(
  items: readonly OutputItem[],
  input: OutputCheckInput,
  reasons: Reasons,
): ValidationIssue[] {
  const known = new Set(input.factCodes);
  const issues: ValidationIssue[] = [];
  for (const item of items) {
    const wrong = item.evidence.filter((code) => !known.has(code));
    if (wrong.length > 0) {
      // One wrong code keeps its own path, as before.
      const path =
        wrong.length === 1
          ? `${item.path}.evidence[${item.evidence.indexOf(wrong[0]!)}]`
          : `${item.path}.evidence`;
      const listed = wrong.slice(0, MAX_LISTED_CODES).map(quoted).join(', ');
      const rest = wrong.length - MAX_LISTED_CODES;
      const codes = rest > 0 ? `${listed} ${reasons.moreCodes(rest)}` : listed;
      issues.push({ code: 'V2', path, detail: reasons.notInInput(codes) });
    }
    const category = item.missingCategory;
    if (category !== undefined && !input.missingCategories.includes(category)) {
      const path = `${item.path}.missingCategory`;
      issues.push({ code: 'V2', path, detail: reasons.notMissing(category) });
    }
  }
  return issues;
}

/** Trường the extraction may propose: all but those taken from the hồ sơ KH (D2), in catalog order. */
export const EXTRACTION_FIELDS: readonly KycField[] = (
  Object.keys(KYC_FIELDS) as KycField[]
).filter((field) => !KYC_FIELDS[field].fromProfile);

export interface ExtractionCheckInput {
  /** The KYC note sent to the model, as the RM wrote it. */
  readonly note: string;
  readonly fields: readonly KycField[];
}

export interface ExtractedFact {
  readonly field: KycField;
  readonly value: KycValue;
  readonly quote: string;
}

/**
 * A note or a quote as V7 compares them: as the app stores text (`normalizeText`), and in an English
 * call each curly quotation mark as the straight one, which models give back for it (English G5
 * §3.10).
 */
function quotable(text: string, language: Language): string {
  const read = normalizeText(text);
  return language === 'en' ? read.replace(/[’‘ʼ]/g, "'").replace(/[“”]/g, '"') : read;
}

/**
 * V7 on an extraction that passed V1: drops each fact whose trường is not allowed (never
 * `birthYear` / `gender`), whose value its trường cannot hold, or whose quote is not in the note,
 * both read as the app stores text (`quotable`: no invisible character, each run of white space
 * one space; DR6-199, G5 §16.4). Kept facts carry the value taken to the type of their trường
 * (`normalizeKycValue`). No V3–V6: a value is the KH's own words (spec §6.4). `language` is that of
 * the call, which reads the quotes and words the issues; Vietnamese when left out, until A8f.
 */
export function filterExtraction(
  output: ExtractionOutput,
  input: ExtractionCheckInput,
  language: Language = 'vi',
): { kept: ExtractedFact[]; dropped: ValidationIssue[] } {
  const reasons = REASONS[language];
  const note = quotable(input.note, language);
  const kept: ExtractedFact[] = [];
  const dropped: ValidationIssue[] = [];
  output.facts.forEach(({ field, value, quote }, i) => {
    const drop = (key: string, detail: string) =>
      dropped.push({ code: 'V7', path: `facts[${i}].${key}`, detail });
    if (!isAllowedField(field, input.fields)) {
      drop('field', reasons.fieldRefused(quoted(field)));
      return;
    }
    const normalized = valueOf(field, value);
    if (normalized === null) {
      drop('value', reasons.valueRefused(field));
    } else if (!note.includes(quotable(quote, language))) {
      drop('quote', reasons.notInNote);
    } else {
      kept.push({ field, value: normalized, quote });
    }
  });
  return { kept, dropped };
}

function isAllowedField(field: string, allowed: readonly KycField[]): field is KycField {
  return (
    (allowed as readonly string[]).includes(field) && !KYC_FIELDS[field as KycField].fromProfile
  );
}

function valueOf(field: KycField, value: KycValue): KycValue | null {
  try {
    return normalizeKycValue(field, value);
  } catch {
    return null;
  }
}

/** Text from the output is cut to 40 characters in a detail (prompts §5). */
const MAX_QUOTED = 40;

function quoted(phrase: string): string {
  return codePointsOver(phrase, MAX_QUOTED) ? `${cutCodePoints(phrase, MAX_QUOTED - 1)}…` : phrase;
}

/**
 * V3–V6 on the element's text: one issue per place a rule's entries are found, quoting the place as
 * the model wrote it, so the retry finds it in its text (review #420). Entries found at overlapping
 * places are one place: "PRUDENTIAL" is `prudential` and the regex `pru ?[a-z…]` of V4 (G5 §7.6
 * "mỗi lần khớp" read as per place; code, not G5: §10.10). Each entry is looked for once, so the
 * same phrase twice in one text is one issue; neither changes pass / block. Personality labels are
 * allowed in `personalityNotes` (V5 only, Owner Q5); the codes of `evidence`, `missingCategory` and
 * `system` are not text.
 */
function phraseIssues(item: OutputItem, language: Language): ValidationIssue[] {
  const text = matchText(item.text);
  const path = `${item.path}.text`;
  const rules = (['V3', 'V4', 'V5', 'V6'] as const).filter(
    (code) => !(code === 'V5' && item.block === 'personalityNotes'),
  );
  return rules.flatMap((code) =>
    placesOf(BLOCKLISTS[language][code], text).map(({ start, end }) => ({
      code,
      path,
      detail: REASONS[language].contains(quoted(text.written.slice(start, end))),
    })),
  );
}

/** Where `matchers` find something in `text`, in order, spans that overlap made one. */
function placesOf(matchers: readonly Matcher[], text: MatchText): Span[] {
  const spans = matchers
    .map((matcher) => matcher(text))
    .filter((span) => span !== null)
    .sort((a, b) => a.start - b.start);
  const places: Span[] = [];
  for (const span of spans) {
    const last = places.at(-1);
    if (last !== undefined && span.start < last.end) {
      places[places.length - 1] = { start: last.start, end: Math.max(last.end, span.end) };
    } else {
      places.push(span);
    }
  }
  return places;
}

/** `['needs', 0, 'text']` → `needs[0].text`. */
function pathOf(segments: readonly PropertyKey[]): string {
  const path = segments
    .map((segment) => (typeof segment === 'number' ? `[${segment}]` : `.${String(segment)}`))
    .join('')
    .replace(/^\./, '');
  return path === '' ? '$' : path;
}

function schemaIssue(issue: z.core.$ZodIssue, parsed: unknown, reasons: Reasons): ValidationIssue {
  const missing = !isAt(parsed, issue.path);
  return { code: 'V1', path: pathOf(issue.path), detail: schemaDetail(issue, missing, reasons) };
}

/** Whether the parsed output has a value at `path`; `undefined` (never in JSON) is none. */
function isAt(root: unknown, path: readonly PropertyKey[]): boolean {
  let value = root;
  for (const key of path) {
    if (typeof value !== 'object' || value === null || !Object.hasOwn(value, key)) return false;
    value = (value as Record<PropertyKey, unknown>)[key];
  }
  return value !== undefined;
}

/**
 * The right form, so the retry can fix it (G5 §5, §11.6, DR6-24). A refinement, a pattern and a
 * union say it in their own message (`schema.ts`, in English `SCHEMA_MESSAGES_EN`). Bounds are on
 * blocks only: a text's length is a refinement.
 */
function schemaDetail(issue: z.core.$ZodIssue, missing: boolean, reasons: Reasons): string {
  const lead = missing ? reasons.missing : reasons.wrongType;
  switch (issue.code) {
    case 'invalid_type':
      return `${lead}, ${reasons.expected(issue.expected)}`;
    case 'invalid_union': {
      // A value of the type of one option only, which breaks a rule of it (a string too long,
      // empty), is told that rule, not that it is of no allowed type; of the type of two or more,
      // the union's own message, which names them all (the review of PR #812).
      const broken = issue.errors.filter((option) => option[0]?.code !== 'invalid_type');
      if (broken.length === 1) return schemaDetail(broken[0]![0]!, missing, reasons);
      const message = reasons.schema(issue.message);
      return broken.length === 0 ? `${lead}, ${message}` : message;
    }
    case 'too_small':
      return reasons.atLeast(issue.minimum);
    case 'too_big':
      return reasons.over(issue.maximum);
    case 'invalid_value':
      return `${missing ? reasons.missing : reasons.wrongValue}, ${reasons.oneOf(issue.values.map(String).join(', '))}`;
    default:
      return reasons.schema(issue.message);
  }
}
