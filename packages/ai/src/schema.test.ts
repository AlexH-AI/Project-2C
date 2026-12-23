import { describe, expect, it } from 'vitest';
import { ANALYSIS_PROMPTS, ANALYSIS_PROMPTS_BY_LANGUAGE } from './analysis-steps';
import { extractionPrompt, extractionPromptEn } from './prompts/extraction';
import {
  analysisInputSchema,
  analysisOutputSchema,
  discoveryOutputSchema,
  extractionOutputSchema,
  factCode,
  PROMPT_VERSIONS,
  PROMPT_VERSIONS_BY_LANGUAGE,
} from './schema';
import { lettersAround, ZWSP } from './test-support';

const item = (text: string, ...evidence: string[]) => ({ text, evidence });
const items = (count: number) => Array.from({ length: count }, (_, i) => item(`Ý ${i + 1}`, 'F1'));

const analysis = () => ({
  hypotheses: [item('KH ưu tiên sự an toàn cho gia đình', 'F1', 'F2')],
  needs: [item('Quỹ học vấn cho con', 'F3')],
  painPoints: [item('Thanh khoản khi cần tiền gấp', 'F4')],
  themes: [item('Gia đình là trung tâm', 'F1')],
  discoveryStrategy: [{ text: 'Hỏi thêm về khẩu vị rủi ro', missingCategory: 'RISK_APPETITE' }],
  nextBestActions: [item('Hẹn trao đổi về kế hoạch học vấn', 'F3')],
  personalityNotes: [{ system: 'PSYCHOLOGY', text: 'KH có thể thuộc nhóm INTJ', evidence: ['F1'] }],
});

const discovery = () => ({
  hypotheses: [],
  discoveryStrategy: [
    { text: 'Tìm hiểu quy mô tài sản', evidence: [], missingCategory: 'ASSETS' },
    item('Làm rõ mối quan tâm chính', 'F2'),
  ],
  nextBestActions: [item('Gửi lời mời gặp lại', 'F1')],
  personalityNotes: [],
});

const note = (system: string, ...evidence: string[]) => ({
  system,
  text: 'KH có thể tuổi Tý, mệnh Kim',
  evidence,
});
const notes = (count: number) => Array.from({ length: count }, () => note('ESOTERIC', 'F3'));

const errorsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.success ? [] : result.error!.issues.map((issue) => issue.path.join('.'));

describe('analysisOutputSchema', () => {
  it('accepts a valid output and trims its text', () => {
    const output = analysis();
    output.themes[0]!.text = '  Gia đình là trung tâm  ';
    const parsed = analysisOutputSchema.parse(output);
    expect(parsed.themes[0]!.text).toBe('Gia đình là trung tâm');
    expect(parsed.discoveryStrategy[0]!.evidence).toEqual([]);
  });

  it.each(['hypotheses', 'needs', 'painPoints', 'themes', 'nextBestActions'] as const)(
    '%s holds 1–5 elements',
    (block) => {
      expect(analysisOutputSchema.safeParse({ ...analysis(), [block]: items(5) }).success).toBe(
        true,
      );
      expect(errorsOf(analysisOutputSchema.safeParse({ ...analysis(), [block]: [] }))).toEqual([
        block,
      ]);
      expect(
        errorsOf(analysisOutputSchema.safeParse({ ...analysis(), [block]: items(6) })),
      ).toEqual([block]);
    },
  );

  it('discoveryStrategy holds 1–6 elements', () => {
    expect(
      analysisOutputSchema.safeParse({ ...analysis(), discoveryStrategy: items(6) }).success,
    ).toBe(true);
    expect(
      errorsOf(analysisOutputSchema.safeParse({ ...analysis(), discoveryStrategy: [] })),
    ).toEqual(['discoveryStrategy']);
    expect(
      errorsOf(analysisOutputSchema.safeParse({ ...analysis(), discoveryStrategy: items(7) })),
    ).toEqual(['discoveryStrategy']);
  });

  it('needs evidence on hypotheses, needs, pain points and themes', () => {
    const output = { ...analysis(), needs: [item('Quỹ học vấn cho con')] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(['needs.0.evidence']);
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['over 300 characters', 'a'.repeat(301)],
  ])('rejects text that is %s', (_, text) => {
    const output = { ...analysis(), themes: [item(text, 'F1')] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(['themes.0.text']);
  });

  it('accepts 300 characters after trimming', () => {
    const output = { ...analysis(), themes: [item(` ${'a'.repeat(300)} `, 'F1')] };
    expect(analysisOutputSchema.safeParse(output).success).toBe(true);
  });

  // G5 §10.4 (Owner 11/10/2026): the "…" of the prompt's format example is not an answer (DR5-49 b).
  it.each([
    ['an ellipsis', '…'],
    ['only signs', '— ; …'],
    ['only format characters', `${ZWSP}${ZWSP}`],
  ])('rejects text that is %s, with no letter', (_, text) => {
    const output = { ...analysis(), themes: [item(text, 'F1')] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(['themes.0.text']);
  });

  it('counts the length in NFC: 250 characters written NFD are 250 (DR5-08)', () => {
    const text = 'ế'.repeat(250).normalize('NFD');
    expect(text.length).toBeGreaterThan(300);
    const output = { ...analysis(), themes: [item(text, 'F1')] };
    expect(analysisOutputSchema.safeParse(output).success).toBe(true);
  });

  // G5 §10.4: 1–300 characters once the format characters are dropped (DR6-16).
  it.each([
    ['295 letters and 10 U+200B', `${'a'.repeat(290)}${ZWSP.repeat(10)}${'a'.repeat(5)}`, []],
    ['300 letters after a U+200B and a space', `${ZWSP} ${'a'.repeat(300)}`, []],
    ['301 letters after a U+200B', `${ZWSP}${'a'.repeat(301)}`, ['themes.0.text']],
  ])('counts no format character in the length: %s → %j', (_, text, errors) => {
    const output = { ...analysis(), themes: [item(text, 'F1')] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(errors);
  });

  // G5 §11.5 (Owner 18/10/2026): at most 1 000 characters as written (DR6-77), and what the text
  // shows is read as K20 reads a name, so a default-ignorable character is invisible too.
  it.each([
    ['300 letters and 700 U+200B', lettersAround(700), []],
    [
      '300 letters written NFD and 100 U+200B',
      `${'ệ'.normalize('NFD').repeat(300)}${ZWSP.repeat(100)}`,
      [],
    ],
    ['300 letters with a run of spaces', `${'a'.repeat(150)}     ${'a'.repeat(149)}`, []],
    ['letters around U+3164 and U+0085', 'Quỹ\u3164học\u0085vấn', []],
    ['300 letters and 701 U+200B', lettersAround(701), ['themes.0.text']],
    ['300 letters and 650 000 U+200B', lettersAround(650_000), ['themes.0.text']],
    ['only U+3164', '\u3164', ['themes.0.text']],
    ['U+3164 and an ellipsis', '\u3164…', ['themes.0.text']],
  ])('reads a text as written and as it shows: %s', (_, text, errors) => {
    const output = { ...analysis(), themes: [item(text, 'F1')] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(errors);
  });

  it('stores the text as written, only trimmed', () => {
    const text = ` Quỹ${ZWSP}học vấn `;
    const output = { ...analysis(), themes: [item(text, 'F1')] };
    expect(analysisOutputSchema.parse(output).themes[0]!.text).toBe(`Quỹ${ZWSP}học vấn`);
  });

  it('rejects the same evidence twice', () => {
    const output = { ...analysis(), themes: [item('Gia đình là trung tâm', 'F1', 'F2', 'F1')] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(['themes.0.evidence']);
  });

  it.each(['F0', 'F01', 'f1', 'F-1', 'F1a', ''])('rejects the evidence code %j', (code) => {
    const output = { ...analysis(), themes: [item('Gia đình là trung tâm', code)] };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(['themes.0.evidence.0']);
  });

  it.each(['discoveryStrategy', 'nextBestActions'] as const)(
    '%s needs evidence or a missing hạng mục',
    (block) => {
      const neither = { ...analysis(), [block]: [{ text: 'Hỏi thêm', evidence: [] }] };
      expect(errorsOf(analysisOutputSchema.safeParse(neither))).toEqual([`${block}.0`]);
      const both = {
        ...analysis(),
        [block]: [{ text: 'Hỏi thêm', evidence: ['F1'], missingCategory: 'GOALS' }],
      };
      expect(analysisOutputSchema.safeParse(both).success).toBe(true);
    },
  );

  it('rejects a missing hạng mục that is not in the catalog', () => {
    const output = {
      ...analysis(),
      discoveryStrategy: [{ text: 'Hỏi thêm', missingCategory: 'HOBBIES' }],
    };
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual([
      'discoveryStrategy.0.missingCategory',
    ]);
  });

  it('rejects an output without a block', () => {
    const output: Partial<ReturnType<typeof analysis>> = analysis();
    delete output.themes;
    expect(errorsOf(analysisOutputSchema.safeParse(output))).toEqual(['themes']);
  });
});

describe('discoveryOutputSchema', () => {
  it('accepts a valid output with no hypothesis', () => {
    expect(discoveryOutputSchema.safeParse(discovery()).success).toBe(true);
  });

  it('drops the analysis-only blocks', () => {
    const parsed = discoveryOutputSchema.parse({ ...discovery(), needs: items(1) });
    expect(parsed).not.toHaveProperty('needs');
  });

  it.each([
    ['hypotheses', 0, 3],
    ['discoveryStrategy', 2, 6],
    ['nextBestActions', 1, 5],
  ] as const)('%s holds %i–%i elements', (block, min, max) => {
    expect(discoveryOutputSchema.safeParse({ ...discovery(), [block]: items(min) }).success).toBe(
      true,
    );
    expect(discoveryOutputSchema.safeParse({ ...discovery(), [block]: items(max) }).success).toBe(
      true,
    );
    if (min > 0) {
      expect(
        errorsOf(discoveryOutputSchema.safeParse({ ...discovery(), [block]: items(min - 1) })),
      ).toEqual([block]);
    }
    expect(
      errorsOf(discoveryOutputSchema.safeParse({ ...discovery(), [block]: items(max + 1) })),
    ).toEqual([block]);
  });

  it('takes no hypotheses when the model leaves the block out', () => {
    const output: Partial<ReturnType<typeof discovery>> = discovery();
    delete output.hypotheses;
    expect(discoveryOutputSchema.parse(output).hypotheses).toEqual([]);
  });

  it('needs evidence on hypotheses', () => {
    const output = { ...discovery(), hypotheses: [item('KH thận trọng')] };
    expect(errorsOf(discoveryOutputSchema.safeParse(output))).toEqual(['hypotheses.0.evidence']);
  });

  it('rejects a strategy with neither evidence nor a missing hạng mục', () => {
    const output = {
      ...discovery(),
      discoveryStrategy: [{ text: 'Hỏi thêm' }, item('Làm rõ', 'F2')],
    };
    expect(errorsOf(discoveryOutputSchema.safeParse(output))).toEqual(['discoveryStrategy.0']);
  });
});

describe.each([
  ['analysisOutputSchema', analysisOutputSchema, analysis],
  ['discoveryOutputSchema', discoveryOutputSchema, discovery],
] as const)('personalityNotes of %s', (_, schema, valid) => {
  const withNotes = (personalityNotes: unknown) => ({ ...valid(), personalityNotes });

  it('holds 0–4 notes of either system', () => {
    expect(schema.safeParse(withNotes([])).success).toBe(true);
    const four = [note('PSYCHOLOGY', 'F1'), ...notes(3)];
    expect(schema.parse(withNotes(four)).personalityNotes).toEqual(four);
    expect(errorsOf(schema.safeParse(withNotes(notes(5))))).toEqual(['personalityNotes']);
  });

  it('is an empty list when the model leaves the block out', () => {
    const output: Partial<ReturnType<typeof valid>> = valid();
    delete output.personalityNotes;
    expect(schema.parse(output).personalityNotes).toEqual([]);
    expect(errorsOf(schema.safeParse(withNotes(null)))).toEqual(['personalityNotes']);
  });

  it.each([
    ['an unknown system', note('MBTI', 'F1'), 'personalityNotes.0.system'],
    ['no evidence', note('PSYCHOLOGY'), 'personalityNotes.0.evidence'],
    ['the same evidence twice', note('ESOTERIC', 'F3', 'F3'), 'personalityNotes.0.evidence'],
    ['an empty text', { ...note('ESOTERIC', 'F3'), text: ' ' }, 'personalityNotes.0.text'],
  ])('rejects a note with %s', (_, bad, path) => {
    expect(errorsOf(schema.safeParse(withNotes([bad])))).toEqual([path]);
  });
});

// With zod/mini, a check put on a `_default` reads the default once (review #830): every parse
// would hand out that one list, and what a caller adds to a result would show in the next.
describe('a list the model may leave out', () => {
  it('is a new one at each parse of an analysis', () => {
    const output: Partial<ReturnType<typeof analysis>> = analysis();
    delete output.personalityNotes;
    const first = analysisOutputSchema.parse(output);
    first.personalityNotes.push({ system: 'ESOTERIC', text: 'KH tuổi Tý', evidence: ['F3'] });
    // Its first strategy cites no fact: that evidence is a default too.
    first.discoveryStrategy[0]!.evidence.push('F1');
    const second = analysisOutputSchema.parse(output);
    expect([second.personalityNotes, second.discoveryStrategy[0]!.evidence]).toEqual([[], []]);
  });

  it('is a new one at each parse of a discovery', () => {
    const output: Partial<ReturnType<typeof discovery>> = discovery();
    delete output.hypotheses;
    delete output.personalityNotes;
    const first = discoveryOutputSchema.parse(output);
    first.hypotheses.push(item('KH thận trọng', 'F1'));
    first.personalityNotes.push({ system: 'ESOTERIC', text: 'KH tuổi Tý', evidence: ['F3'] });
    const second = discoveryOutputSchema.parse(output);
    expect([second.hypotheses, second.personalityNotes]).toEqual([[], []]);
  });
});

describe('extractionOutputSchema', () => {
  const fact = { field: 'childrenCount', value: '2', quote: 'hai vợ chồng có 2 bé' };

  it('accepts text, number and yes/no values, and no fact at all', () => {
    expect(extractionOutputSchema.safeParse({ facts: [] }).success).toBe(true);
    const facts = [fact, { ...fact, value: 2 }, { ...fact, field: 'hasProtection', value: true }];
    expect(extractionOutputSchema.parse({ facts }).facts.map((f) => f.value)).toEqual([
      '2',
      2,
      true,
    ]);
  });

  it('holds at most 20 facts', () => {
    expect(extractionOutputSchema.safeParse({ facts: Array(20).fill(fact) }).success).toBe(true);
    expect(errorsOf(extractionOutputSchema.safeParse({ facts: Array(21).fill(fact) }))).toEqual([
      'facts',
    ]);
  });

  it.each([
    ['field', ''],
    ['quote', '  '],
    ['value', ''],
    ['value', 'a'.repeat(301)],
    ['quote', 'a'.repeat(301)],
    ['value', ZWSP],
    ['quote', '\u3164'],
    ['value', `2${ZWSP.repeat(1000)}`],
    ['value', null],
    ['value', Number.NaN],
  ])('rejects the %s %j', (key, value) => {
    expect(
      errorsOf(extractionOutputSchema.safeParse({ facts: [{ ...fact, [key]: value }] })),
    ).toEqual([`facts.0.${key}`]);
  });
});

describe('analysisInputSchema', () => {
  const fact = (code: string, confirmedAt = '2026-09-01') => ({
    code,
    category: 'Gia đình',
    field: 'Số con',
    value: '2',
    confirmedAt,
    conflict: false,
  });
  const input = () => ({
    analysisDate: '2026-10-07',
    mode: 'analysis',
    facts: [fact('F1'), fact('F2')],
    missingCategories: [{ code: 'ASSETS', label: 'Tài sản / AUM' }],
    conflictWarnings: ['Thu nhập năm'],
  });

  it('accepts an input as the app takes it', () => {
    expect(analysisInputSchema.parse(input())).toEqual(input());
    expect(analysisInputSchema.safeParse({ ...input(), mode: 'discovery' }).success).toBe(true);
  });

  // Only an English input names the currency of the data (English G5 §2.2).
  it('takes a currency of the app, or none', () => {
    const english = { ...input(), currency: 'USD' };
    expect(analysisInputSchema.parse(english)).toEqual(english);
    for (const currency of ['JPY', 'usd', '', null, 1]) {
      expect(analysisInputSchema.safeParse({ ...input(), currency }).success, `${currency}`).toBe(
        false,
      );
    }
  });

  it.each([
    ['analysisDate', '07/10/2026'],
    ['analysisDate', '2026-02-30'],
    ['mode', 'extraction'],
    ['facts', null],
    ['missingCategories', [{ code: 'HOBBIES', label: 'Sở thích' }]],
    ['conflictWarnings', undefined],
    ['conflictWarnings', [1]],
  ])('rejects the %s %j', (key, value) => {
    expect(analysisInputSchema.safeParse({ ...input(), [key]: value }).success).toBe(false);
  });

  it.each([
    ['code', 'F01'],
    ['confirmedAt', '2026-9-1'],
    ['confirmedAt', '2026-13-01'],
    ['conflict', 'false'],
    ['value', 2],
  ])('rejects a fact whose %s is %j', (key, value) => {
    const facts = [fact('F1'), { ...fact('F2'), [key]: value }];
    expect(errorsOf(analysisInputSchema.safeParse({ ...input(), facts }))[0]).toMatch(
      new RegExp(`^facts\\.1\\.${key}`),
    );
  });

  it('rejects a key the app never sends (§6.1)', () => {
    const name = { fullName: 'Nguyễn Văn A' };
    expect(analysisInputSchema.safeParse({ ...input(), ...name }).success).toBe(false);
    const facts = [fact('F1'), { ...fact('F2'), ...name }];
    expect(analysisInputSchema.safeParse({ ...input(), facts }).success).toBe(false);
    const missingCategories = [{ code: 'ASSETS', label: 'Tài sản / AUM', ...name }];
    expect(analysisInputSchema.safeParse({ ...input(), missingCategories }).success).toBe(false);
  });

  it('rejects two facts with one code', () => {
    const facts = [fact('F1'), fact('F1', '2026-08-01')];
    expect(analysisInputSchema.safeParse({ ...input(), facts }).success).toBe(false);
  });
});

describe('PROMPT_VERSIONS', () => {
  it('is the version of each prompt, as the seed of db writes it (DR6-18)', () => {
    expect(PROMPT_VERSIONS).toEqual({
      analysis: ANALYSIS_PROMPTS.analysis.version,
      discovery: ANALYSIS_PROMPTS.discovery.version,
      extraction: extractionPrompt.version,
    });
  });

  it('has the version of each prompt in both languages', () => {
    const { vi, en } = ANALYSIS_PROMPTS_BY_LANGUAGE;
    expect(PROMPT_VERSIONS_BY_LANGUAGE).toEqual({
      vi: {
        analysis: vi.analysis.version,
        discovery: vi.discovery.version,
        extraction: extractionPrompt.version,
      },
      en: {
        analysis: en.analysis.version,
        discovery: en.discovery.version,
        extraction: extractionPromptEn.version,
      },
    });
    expect(PROMPT_VERSIONS_BY_LANGUAGE.vi).toBe(PROMPT_VERSIONS);
  });
});

describe('factCode', () => {
  it('is F followed by the fact seq', () => {
    expect(factCode(12)).toBe('F12');
  });

  it.each([0, -1, 1.5])('rejects the seq %d', (seq) => {
    expect(() => factCode(seq)).toThrow(RangeError);
  });
});
