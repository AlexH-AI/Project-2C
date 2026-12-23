/**
 * The words of a `detail` in the language of the call (A8c, T-674; English G5
 * `docs/design/phase-6-ai-tieng-anh.md` §4): each sentence of §4.2 from an output that breaks its
 * rule, in both languages, and every message of the output schemas in an English call.
 */
import type { Language } from '@p2c/domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import englishGuide from '../../../docs/design/phase-6-ai-tieng-anh.md?raw';
import { checkAnswer } from './attempts';
import { AI_OUTPUT_SCHEMAS } from './schema';
import {
  EXTRACTION_FIELDS,
  filterExtraction,
  validateOutput,
  type OutputCheckInput,
  type ValidationIssue,
} from './validator';

const item = (text: string, ...evidence: string[]) => ({ text, evidence });

const input: OutputCheckInput = {
  factCodes: ['F1', 'F2', 'F3'],
  missingCategories: ['RISK_APPETITE'],
};

const GOOD = {
  hypotheses: [item('The customer may put family first', 'F1')],
  needs: [item('An education fund', 'F2')],
  painPoints: [item('Cash when it is needed', 'F3')],
  themes: [item('Family comes first', 'F1')],
  discoveryStrategy: [{ text: 'Ask about risk', missingCategory: 'RISK_APPETITE' }],
  nextBestActions: [item('Prepare questions', 'F2')],
};

/** `count` codes from `F10` on, none in the input. */
const unknownCodes = (count: number) => Array.from({ length: count }, (_, i) => `F${i + 10}`);

/** The issues of `GOOD` with these blocks instead. */
const analysis =
  (blocks: object) =>
  (language: Language): ValidationIssue[] =>
    validateOutput('analysis', { ...GOOD, ...blocks }, input, language);

const extraction =
  (output: unknown) =>
  (language: Language): ValidationIssue[] =>
    validateOutput('extraction', output, undefined, language);

/** What V7 drops of one fact, from the note "They have 2 children.". */
const dropped =
  (field: string, value: string, quote: string) =>
  (language: Language): ValidationIssue[] =>
    filterExtraction(
      { facts: [{ field, value, quote }] },
      { note: 'They have 2 children.', fields: EXTRACTION_FIELDS },
      language,
    ).dropped;

/** Vietnamese detail, English detail, and the issues whose last one has it. */
const SENTENCES: [string, string, (language: Language) => ValidationIssue[]][] = [
  ['không có khối JSON', 'no JSON block', extraction(null)],
  [
    'trả lời bị cắt (hết maxTokens) trước khi khối JSON kết thúc',
    'the answer was cut (maxTokens reached) before the JSON block ended',
    (language) => [...checkAnswer('{"needs": [', () => [], true, language).issues],
  ],
  ['thiếu, cần array', 'missing, expected array', analysis({ themes: undefined })],
  ['sai kiểu, cần array', 'wrong type, expected array', analysis({ themes: null })],
  [
    'thiếu, cần một trong: PSYCHOLOGY, ESOTERIC',
    'missing, expected one of: PSYCHOLOGY, ESOTERIC',
    analysis({ personalityNotes: [item('The customer may be reserved', 'F1')] }),
  ],
  [
    'giá trị không hợp lệ, cần một trong: PSYCHOLOGY, ESOTERIC',
    'invalid value, expected one of: PSYCHOLOGY, ESOTERIC',
    analysis({ personalityNotes: [{ ...item('Reserved', 'F1'), system: 'MBTI' }] }),
  ],
  ['cần ít nhất 1 phần tử', 'needs at least 1 items', analysis({ themes: [] })],
  [
    'quá 5 phần tử',
    'more than 5 items',
    analysis({ needs: Array.from({ length: 6 }, () => item('A fund', 'F2')) }),
  ],
  [
    'sai định dạng, cần mã dữ kiện dạng F12',
    'wrong format, expected a fact code such as F12',
    analysis({ needs: [item('A fund', 'F01')] }),
  ],
  [
    'trích trùng một dữ kiện',
    'cites the same fact twice',
    analysis({ needs: [item('A fund', 'F2', 'F2')] }),
  ],
  [
    'cần evidence hoặc missingCategory',
    'needs evidence or missingCategory',
    analysis({ nextBestActions: [item('Prepare questions')] }),
  ],
  ['chuỗi rỗng', 'empty string', analysis({ needs: [item(' ', 'F2')] })],
  ['không có chữ', 'no letters', analysis({ needs: [item('…', 'F2')] })],
  ['quá 300 ký tự', 'over 300 characters', analysis({ needs: [item('a'.repeat(301), 'F2')] })],
  [
    'quá 1 000 ký tự kể cả ký tự vô hình',
    'over 1 000 characters including invisible characters',
    analysis({ needs: [item('a'.repeat(1001), 'F2')] }),
  ],
  [
    'sai kiểu, cần string, number hoặc boolean',
    'wrong type, expected string, number or boolean',
    extraction({ facts: [{ field: 'occupation', value: null, quote: 'a doctor' }] }),
  ],
  [
    'thiếu, cần string, number hoặc boolean',
    'missing, expected string, number or boolean',
    extraction({ facts: [{ field: 'occupation', quote: 'a doctor' }] }),
  ],
  // A string that breaks a rule of the union's string option is told that rule.
  [
    'chuỗi rỗng',
    'empty string',
    extraction({ facts: [{ field: 'occupation', value: '', quote: 'a doctor' }] }),
  ],
  [
    'F10 không có trong đầu vào',
    'F10 not in the input',
    analysis({ needs: [item('A fund', 'F2', 'F10')] }),
  ],
  [
    'F10, F11, F12, F13, F14 và 2 mã khác không có trong đầu vào',
    'F10, F11, F12, F13, F14 and 2 more codes not in the input',
    analysis({ needs: [item('A fund', ...unknownCodes(7))] }),
  ],
  [
    'ASSETS không phải hạng mục đang thiếu',
    'ASSETS is not a missing category',
    analysis({ nextBestActions: [{ text: 'Ask about assets', missingCategory: 'ASSETS' }] }),
  ],
  ['có "%"', 'contains "%"', analysis({ needs: [item('Save 20% a year', 'F2')] })],
  [
    'trường "birthYear" không được phép',
    'field "birthYear" is not allowed',
    dropped('birthYear', '1984', '2 children'),
  ],
  // Text of the output is cut to 40 characters in both languages.
  [
    `trường "${'x'.repeat(39)}…" không được phép`,
    `field "${'x'.repeat(39)}…" is not allowed`,
    dropped('x'.repeat(100), 'Golf', '2 children'),
  ],
  [
    'giá trị không hợp với trường "childrenCount"',
    'value does not fit field "childrenCount"',
    dropped('childrenCount', 'two', '2 children'),
  ],
  [
    'trích dẫn không có trong ghi chú',
    'quote is not in the note',
    dropped('childrenCount', '3', '3 children'),
  ],
  [
    'và 11 lỗi khác',
    'and 11 more issues',
    analysis({
      needs: [item('A fund', ...unknownCodes(40).map((code) => code.replace('F', 'X')))],
    }),
  ],
];

/** The cell of a sentence of §4.2, its `` `<…>` `` and "…" standing for any text. */
const asPattern = (cell: string) => {
  const words = cell.split(/`<[^`]+>`|…/).map((part) => part.replace(/[()]/g, '\\$&'));
  // "… và `<n>` mã khác" goes on as the sentence before it does.
  return new RegExp(`^${words.join('.+')}${cell.startsWith('…') ? '' : '$'}`);
};

/** The sentences of the §4.2 table, Vietnamese and English; a cell holds several parted by " · ". */
const TABLE = (/### 4\.2 [^]*?(?=\n### )/.exec(englishGuide.replaceAll('\r\n', '\n'))?.[0] ?? '')
  .split('\n')
  .filter((line) => line.startsWith('| ') && !line.startsWith('| Luật'))
  .flatMap((line) => {
    const [, vietnamese, english] = line
      .slice(2, -2)
      .split(' | ')
      .map((cell) => cell.split(' · '));
    return vietnamese!.map((sentence, i) => [sentence, english![i]!] as const);
  });

describe('the words of a reason (English G5 §4.2)', () => {
  it.each(SENTENCES)('says "%s" as "%s" in an English call', (vietnamese, english, issues) => {
    expect(issues('vi').at(-1)?.detail).toBe(vietnamese);
    expect(issues('en').at(-1)?.detail).toBe(english);
    // Only the words differ: the same rules at the same places.
    const places = (language: Language) => issues(language).map(({ code, path }) => [code, path]);
    expect(places('en')).toEqual(places('vi'));
  });

  it('has a case above for every sentence of the approved table', () => {
    expect(TABLE).toHaveLength(24);
    for (const [vietnamese, english] of TABLE) {
      const found = SENTENCES.some(
        (sentence) =>
          asPattern(vietnamese).test(sentence[0]) && asPattern(english).test(sentence[1]),
      );
      expect(found, `${vietnamese} | ${english}`).toBe(true);
    }
  });
});

/** Every message of its own a schema gives, whatever part of it holds the message. */
function messagesOf(schema: unknown): string[] {
  const messages = new Set<string>();
  const seen = new Set<unknown>();
  const walk = (value: unknown) => {
    if (typeof value !== 'object' || value === null || seen.has(value)) return;
    seen.add(value);
    // A schema or check of zod holds what it was made of in `_zod.def`.
    const { _zod } = value as { _zod?: { def: object } };
    const parts: Record<string, unknown> = { ...(_zod?.def ?? value) };
    if (typeof parts.error === 'function') messages.add(String(parts.error({})));
    Object.values(parts).forEach(walk);
  };
  walk(schema);
  return [...messages];
}

describe('the messages of the output schemas', () => {
  afterEach(() => vi.restoreAllMocks());

  /** What a V1 issue of a schema that gives `message` says in `language`. */
  const said = (message: string, language: Language) => {
    vi.spyOn(AI_OUTPUT_SCHEMAS.extraction, 'safeParse').mockReturnValue({
      success: false,
      error: { issues: [{ code: 'custom', path: [], message }] },
    } as unknown as ReturnType<typeof AI_OUTPUT_SCHEMAS.extraction.safeParse>);
    return extraction({})(language)[0]!.detail;
  };

  const messages = messagesOf(AI_OUTPUT_SCHEMAS);

  it('are all found: those of a pattern, a refinement, a union, and one nested in an array', () => {
    expect(messages).toEqual(
      expect.arrayContaining([
        'sai định dạng, cần mã dữ kiện dạng F12',
        'cần evidence hoặc missingCategory',
        'cần string, number hoặc boolean',
        'không có chữ',
      ]),
    );
  });

  // A message added to `schema.ts` and not to the table of `validator.ts` is red here.
  it.each(messages)('"%s" has English words', (message) => {
    expect(said(message, 'vi')).toBe(message);
    const english = said(message, 'en');
    expect(english).not.toBe(message);
    expect(english).toMatch(/^[\x20-\x7e]+$/);
  });

  it('is said as the schema wrote it when the table does not have it', () => {
    expect(said('một câu mới', 'en')).toBe('một câu mới');
  });
});
