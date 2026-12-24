import { evaluateKycGate, type Language } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import englishGuide from '../../../docs/design/phase-6-ai-tieng-anh.md?raw';
import type { AiCompleteRequest } from './adapter';
import { AiError } from './errors';
import { createMockAdapter } from './mock-adapter';
import { analysisPrompt, analysisPromptEn } from './prompts/analysis';
import { discoveryPrompt, discoveryPromptEn } from './prompts/discovery';
import { createAiRunner, runAnalysis } from './run';
import {
  analysisOutputSchema,
  buildAnalysisInput,
  discoveryOutputSchema,
  mockAnalysisOutput,
  mockDiscoveryOutput,
  type AnalysisOutput,
} from './schema';
import { completeMock, mockRequest, PROFILE, TODAY } from './test-support';
import { validateOutput, type OutputCheckInput } from './validator';

// @ts-expect-error A model outside the list of spec §4.2 is a type error.
const unknownModel: AiCompleteRequest['model'] = 'gpt-5';
void unknownModel;

const fact = (code: string) => ({ code, field: 'Mục tiêu chính', value: 'Học phí cho con' });

const analysisInput = {
  analysisDate: '2026-10-07',
  mode: 'analysis',
  facts: ['F3', 'F9', 'F12', 'F10', 'F13'].map(fact),
  missingCategories: [{ code: 'RISK_APPETITE', label: 'Khẩu vị rủi ro' }],
  conflictWarnings: [],
};

const discoveryInput = {
  analysisDate: '2026-10-07',
  mode: 'discovery',
  facts: ['F1', 'F2'].map(fact),
  missingCategories: [
    { code: 'ASSETS', label: 'Tài sản' },
    { code: 'GOALS', label: 'Mục tiêu' },
  ],
  conflictWarnings: [],
};

type Item = { readonly evidence: readonly string[]; readonly missingCategory?: string };
const itemsOf = (output: Partial<AnalysisOutput>): Item[] => Object.values(output).flat();

describe('createMockAdapter', () => {
  it('answers the same input with the same output and no token', async () => {
    const first = await completeMock(analysisInput);
    const second = await completeMock(analysisInput);
    expect(second.completion).toEqual(first.completion);
    expect([first.completion.promptTokens, first.completion.completionTokens]).toEqual([0, 0]);
  });

  it('writes a valid analysis that cites only facts of the input', async () => {
    const output = analysisOutputSchema.parse((await completeMock(analysisInput)).value);
    const cited = new Set(itemsOf(output).flatMap((item) => item.evidence));
    expect([...cited].sort()).toEqual(['F10', 'F12', 'F13', 'F3', 'F9']);
    const missing = itemsOf(output).flatMap((item) => item.missingCategory ?? []);
    expect(missing).toEqual(['RISK_APPETITE']);
    expect(output.personalityNotes.map((note) => note.system)).toEqual(['PSYCHOLOGY']);
  });

  it('cites a single fact when the input has only one', async () => {
    const output = analysisOutputSchema.parse(
      (await completeMock({ ...analysisInput, facts: [fact('F7')], missingCategories: [] })).value,
    );
    expect(new Set(itemsOf(output).flatMap((item) => item.evidence))).toEqual(new Set(['F7']));
  });

  it('takes fact codes from the facts list, not from words inside a fact', async () => {
    const facts = [
      { code: 'F1', field: 'Phương tiện', value: 'Xe Ford F150' },
      { code: 'F2', field: 'Ghi chú F7', value: 'Không' },
      { code: 'F01', field: 'Mục tiêu chính', value: 'Mã sai' },
    ];
    const output = analysisOutputSchema.parse(
      (await completeMock({ ...analysisInput, facts, missingCategories: [] })).value,
    );
    expect(new Set(itemsOf(output).flatMap((item) => item.evidence))).toEqual(
      new Set(['F1', 'F2']),
    );
  });

  it.each([
    ['missing', undefined],
    ['not a list', 'F1'],
    ['not facts with a code', [null, 'F1', { code: 3 }]],
  ])('cites no fact when the facts are %s', async (_, facts) => {
    const output = (await completeMock({ ...discoveryInput, facts }))
      .value as Partial<AnalysisOutput>;
    expect(itemsOf(output).flatMap((item) => item.evidence)).toEqual([]);
  });

  it('writes a valid discovery that cites only facts and missing hạng mục of the input', async () => {
    const output = discoveryOutputSchema.parse((await completeMock(discoveryInput)).value);
    expect(output).not.toHaveProperty('needs');
    expect(output.personalityNotes).toEqual([]);
    const items = itemsOf(output);
    expect(new Set(items.flatMap((item) => item.evidence))).toEqual(new Set(['F1', 'F2']));
    expect(new Set(items.flatMap((item) => item.missingCategory ?? []))).toEqual(
      new Set(['ASSETS', 'GOALS']),
    );
  });

  it('writes a valid discovery from missing hạng mục alone when no fact is given', async () => {
    const output = discoveryOutputSchema.parse(
      (await completeMock({ ...discoveryInput, facts: [] })).value,
    );
    expect(output.hypotheses).toEqual([]);
    expect(itemsOf(output).flatMap((item) => item.evidence)).toEqual([]);
  });

  // The seed of `db` writes `mock…Output` of the input it builds: the same answer as the adapter's.
  it.each([
    ['analysis', PROFILE.facts],
    ['discovery', PROFILE.facts.filter((f) => f.category !== 'GOALS')],
  ])(
    'answers what buildAnalysisInput sends with mock output of its %s (DR5-18)',
    async (mode, facts) => {
      const input = buildAnalysisInput({ facts }, evaluateKycGate(facts), TODAY)!;
      expect(input.mode).toBe(mode);
      const codes = input.facts.map((sent) => sent.code);
      const missing = input.missingCategories.map((category) => category.code);
      const mock = mode === 'analysis' ? mockAnalysisOutput : mockDiscoveryOutput;
      expect((await completeMock(input)).value).toEqual(mock(codes, missing));
    },
  );

  it('writes no null action for a discovery with no fact and no missing hạng mục (MS-A7)', async () => {
    const value = (await completeMock({ ...discoveryInput, facts: [], missingCategories: [] }))
      .value;
    expect(value).toMatchObject({ discoveryStrategy: [], nextBestActions: [] });
    // Nothing to cite: an answer the schema rejects, as a real model's could be.
    expect(discoveryOutputSchema.safeParse(value).success).toBe(false);
  });

  it.each([
    ['missing', undefined],
    ['not a list', 'GOALS'],
    ['not codes of the catalog', ['GOALS', null, { code: 'HOBBIES' }]],
  ])('names no missing hạng mục when they are %s', async (_, missing) => {
    const output = analysisOutputSchema.parse(
      (await completeMock({ ...analysisInput, missingCategories: missing })).value,
    );
    expect(itemsOf(output).flatMap((item) => item.missingCategory ?? [])).toEqual([]);
  });

  it.each([
    ['no JSON', [{ role: 'user' as const, content: 'Xin chào' }]],
    ['no user message', [{ role: 'system' as const, content: '{"mode": "analysis"}' }]],
  ])('rejects a request with %s', async (_, messages) => {
    const adapter = createMockAdapter();
    const bad = { ...mockRequest({}), messages };
    await expect(adapter.complete(bad)).rejects.toThrow(AiError);
    await expect(adapter.complete(bad)).rejects.toMatchObject({ code: 'AI_BAD_REQUEST' });
  });
});

/** The rows of the table of the English G5 §5.1, in its order: block, Vietnamese, English. */
const SENTENCES = englishGuide
  .replaceAll('\r\n', '\n')
  .split('### 5.1 ')[1]!
  .split('\n### ')[0]!
  .split('\n')
  .filter((line) => line.startsWith('| '))
  .slice(1)
  .map((line) => line.split('|').map((cell) => cell.trim()));

// A8d (T-675): the Mock's answers by the language of the call.
describe('the sentences of the Mock (English G5 §5.1)', () => {
  const input: OutputCheckInput = {
    factCodes: ['F1', 'F2', 'F3', 'F4', 'F5'],
    missingCategories: ['ASSETS', 'GOALS'],
  };
  const outputs = (...language: [Language?]) => ({
    analysis: mockAnalysisOutput(input.factCodes, input.missingCategories, ...language),
    discovery: mockDiscoveryOutput(input.factCodes, input.missingCategories, ...language),
  });
  /** Each sentence once, in the order the answers have them: that of the table. */
  const sentences = (...language: [Language?]) => [
    ...new Set(
      Object.values(outputs(...language)).flatMap((output) =>
        Object.values(output).flatMap((items: { text: string }[]) => items.map(({ text }) => text)),
      ),
    ),
  ];

  it('are the twelve of the design, word for word, in each language', () => {
    expect(SENTENCES).toHaveLength(12);
    expect(sentences('en')).toEqual(SENTENCES.map((row) => row[3]));
    expect(sentences('vi')).toEqual(SENTENCES.map((row) => row[2]));
    expect(sentences()).toEqual(sentences('vi'));
  });

  it('pass every check of an English call, citing as the Vietnamese ones do', () => {
    const { analysis, discovery } = outputs('en');
    expect(validateOutput('analysis', analysis, input, 'en')).toEqual([]);
    expect(validateOutput('discovery', discovery, input, 'en')).toEqual([]);
    const withoutText = (value: unknown) =>
      JSON.parse(JSON.stringify(value, (key, item: unknown) => (key === 'text' ? '' : item)));
    expect(withoutText(outputs('en'))).toEqual(withoutText(outputs('vi')));
  });
});

// A8d (T-675): the prompt alone tells the Mock the language; `AiAdapter` has no word for it.
describe('the language of a call to the Mock', () => {
  /** What the Mock answers `input` under the `system` message, against its sentences. */
  const answerTo = async (system: string, input: unknown) => {
    const messages = [
      { role: 'system' as const, content: system },
      { role: 'user' as const, content: JSON.stringify(input) },
    ];
    const { content } = await createMockAdapter().complete({ ...mockRequest(input), messages });
    return JSON.parse(content) as unknown;
  };
  const analysisIn = (language: Language) =>
    mockAnalysisOutput(['F3', 'F9', 'F12', 'F10', 'F13'], ['RISK_APPETITE'], language);
  const discoveryIn = (language: Language) =>
    mockDiscoveryOutput(['F1', 'F2'], ['ASSETS', 'GOALS'], language);

  it('is English under an English prompt', async () => {
    expect(await answerTo(analysisPromptEn.system, analysisInput)).toEqual(analysisIn('en'));
    expect(await answerTo(discoveryPromptEn.system, discoveryInput)).toEqual(discoveryIn('en'));
  });

  it.each([
    ['the Vietnamese prompts', analysisPrompt.system, discoveryPrompt.system],
    ['any other message', 'You are an assistant.', `${discoveryPromptEn.system}\nMore.`],
  ])('is Vietnamese under %s', async (_, forAnalysis, forDiscovery) => {
    expect(await answerTo(forAnalysis, analysisInput)).toEqual(analysisIn('vi'));
    expect(await answerTo(forDiscovery, discoveryInput)).toEqual(discoveryIn('vi'));
  });

  it.each([
    ['analysis', PROFILE.facts],
    ['discovery', PROFILE.facts.filter((f) => f.category !== 'GOALS')],
  ])('makes an English %s of the app pass at the first attempt', async (mode, facts) => {
    const result = await runAnalysis({
      runner: createAiRunner(() => undefined),
      adapter: createMockAdapter(),
      settings: {
        provider: 'MOCK',
        opencodePlan: 'GO',
        model: 'deepseek-v4.1-flash',
        reasoning: 'DEFAULT',
      },
      customerId: 'customer-1',
      kycVersionId: 'version-7',
      profile: { facts },
      today: TODAY,
      language: 'en',
      currency: 'USD',
    });
    expect(result).toMatchObject({
      row: { mode, status: 'ACCEPTED', attempts: 1, promptVersion: `${mode}-en@1` },
    });
    expect(JSON.stringify(result)).toContain('The customer may ');
  });
});
