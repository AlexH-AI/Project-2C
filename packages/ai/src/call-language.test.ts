// The language of an AI call (A8a, T-672; design `docs/design/phase-6-ai-tieng-anh.md` §1, §2, §7): one
// call, one language, from the prompt and the labels to the retry; a Vietnamese one is as before A8.
import type { Language } from '@p2c/domain';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import vietnameseGuide from '../../../docs/design/phase-5-prompts.md?raw';
import englishGuide from '../../../docs/design/phase-6-ai-tieng-anh.md?raw';
import type { AiAdapter, AiCompleteRequest } from './adapter';
import type { checkAnalysisAnswer, takeAnalysisInput } from './analysis-steps';
import type { checkAnswer } from './attempts';
import type { retryMessage } from './prompts/retry';
import { createAiRunner, runAnalysis, runExtraction } from './run';
import type {
  AnalysisLocale,
  buildAnalysisInput,
  mockAnalysisOutput,
  mockDiscoveryOutput,
} from './schema';
import type { AiSettings } from './settings';
import { fact, g5Blocks, PROFILE, TODAY } from './test-support';
import type { filterExtraction, validateOutput } from './validator';
import {
  checkWebAnswer,
  startWebAnalysis,
  type buildWebMessage,
  type webPromptVersion,
} from './web';

const VI = {
  prompts: g5Blocks(vietnameseGuide, 'text'),
  wrapper: g5Blocks(vietnameseGuide, 'plaintext')[0]!,
};

const EN = {
  prompts: g5Blocks(englishGuide, 'text'),
  wrapper: g5Blocks(englishGuide, 'plaintext')[0]!,
};

const SETTINGS: AiSettings = {
  provider: 'OPENCODE_GO',
  opencodePlan: 'GO',
  model: 'kimi-k3',
  reasoning: 'HIGH',
};

/** An adapter that gives the replies in turn and keeps the messages of every request. */
function scripted(...replies: string[]) {
  const sent: AiCompleteRequest['messages'][] = [];
  const adapter: AiAdapter = {
    complete: async ({ messages }) => {
      sent.push(messages);
      return { content: replies.shift()!, promptTokens: 10, completionTokens: 5 };
    },
  };
  return { sent, call: { runner: createAiRunner(vi.fn()), adapter, settings: SETTINGS } };
}

const SUBJECT = { customerId: 'customer-1', kycVersionId: 'version-7' };
const REQUEST = { ...SUBJECT, profile: PROFILE, today: TODAY };

/** The JSON of `PROFILE` on `TODAY` as the app sent it before A8, byte for byte. */
const VI_INPUT =
  '{"analysisDate":"2026-10-07","mode":"analysis","facts":[' +
  '{"code":"F3","category":"Danh tính / tuổi","field":"Tuổi","value":"42","confirmedAt":"2026-06-01","conflict":false},' +
  '{"code":"F9","category":"Gia đình","field":"Tình trạng hôn nhân","value":"Đã kết hôn","confirmedAt":"2026-06-01","conflict":false},' +
  '{"code":"F4","category":"Gia đình","field":"Số con","value":"2","confirmedAt":"2026-06-01","conflict":false},' +
  '{"code":"F5","category":"Nghề nghiệp / nguồn thu","field":"Nghề nghiệp","value":"Chủ doanh nghiệp","confirmedAt":"2026-06-01","conflict":false},' +
  '{"code":"F12","category":"Mục tiêu & mốc thời gian","field":"Mục tiêu chính","value":"Chuẩn bị học phí đại học cho con lớn","confirmedAt":"2026-09-14","conflict":false},' +
  '{"code":"F7","category":"Bảo vệ hiện có","field":"Đã có bảo vệ","value":"Không","confirmedAt":"2026-06-01","conflict":false},' +
  '{"code":"F10","category":"Mối quan tâm","field":"Mối quan tâm chính","value":"Thanh khoản khi cần tiền gấp","confirmedAt":"2026-07-12","conflict":true},' +
  '{"code":"F13","category":"Mối quan tâm","field":"Mối quan tâm chính","value":"Lợi nhuận dài hạn","confirmedAt":"2026-09-14","conflict":true}],' +
  '"missingCategories":[{"code":"ASSETS","label":"Tài sản / AUM"},{"code":"RISK_APPETITE","label":"Khẩu vị rủi ro"}],' +
  '"conflictWarnings":["Mối quan tâm chính"]}';

const NOTE = 'Chị nói hai vợ chồng có 2 bé.';

/** The JSON of `NOTE` as the app sent it before A8, byte for byte. */
const VI_NOTE_INPUT =
  '{"note":"Chị nói hai vợ chồng có 2 bé.","fields":[' +
  '{"field":"residence","label":"Nơi sinh sống","type":"text"},' +
  '{"field":"maritalStatus","label":"Tình trạng hôn nhân","type":"text"},' +
  '{"field":"childrenCount","label":"Số con","type":"integer"},' +
  '{"field":"dependents","label":"Người phụ thuộc","type":"text"},' +
  '{"field":"occupation","label":"Nghề nghiệp","type":"text"},' +
  '{"field":"annualIncome","label":"Thu nhập năm","type":"text"},' +
  '{"field":"incomeSources","label":"Nguồn thu","type":"text"},' +
  '{"field":"totalAssets","label":"Tổng tài sản","type":"text"},' +
  '{"field":"assetAllocation","label":"Phân bổ tài sản","type":"text"},' +
  '{"field":"liabilities","label":"Nợ phải trả","type":"text"},' +
  '{"field":"primaryGoal","label":"Mục tiêu chính","type":"text"},' +
  '{"field":"goalHorizon","label":"Mốc thời gian mục tiêu","type":"text"},' +
  '{"field":"otherGoals","label":"Mục tiêu khác","type":"text"},' +
  '{"field":"riskProfile","label":"Khẩu vị rủi ro","type":"text"},' +
  '{"field":"investmentExperience","label":"Kinh nghiệm đầu tư","type":"text"},' +
  '{"field":"hasProtection","label":"Đã có bảo vệ","type":"boolean"},' +
  '{"field":"protectionDetails","label":"Chi tiết bảo vệ","type":"text"},' +
  '{"field":"mainConcern","label":"Mối quan tâm chính","type":"text"},' +
  '{"field":"otherConcerns","label":"Mối quan tâm khác","type":"text"}]}';

// A8f (T-677): a caller that forgets the language does not compile, so an English answer is never
// checked as a Vietnamese one. Each line is what a function, a request or a session takes for it:
// one with a default, or optional, would add `undefined` (this fails in `pnpm typecheck`).
it('has no default language in the package', () => {
  expectTypeOf<
    | Parameters<typeof runAnalysis>[0]['language']
    | Parameters<typeof runExtraction>[0]['language']
    | Parameters<typeof startWebAnalysis>[0]['language']
    | Parameters<typeof checkWebAnswer>[0]['language']
    | Parameters<typeof webPromptVersion>[1]
    | Parameters<typeof buildWebMessage>[1]
    | Parameters<typeof checkAnalysisAnswer>[3]
    | Parameters<typeof checkAnswer>[3]
    | Parameters<typeof validateOutput<'extraction'>>[3]
    | Parameters<typeof validateOutput<'analysis' | 'discovery'>>[3]
    | Parameters<typeof filterExtraction>[2]
    | Parameters<typeof retryMessage>[1]
    | Parameters<typeof mockAnalysisOutput>[2]
    | Parameters<typeof mockDiscoveryOutput>[2]
  >().toEqualTypeOf<Language>();
  expectTypeOf<
    Parameters<typeof takeAnalysisInput>[2] | Parameters<typeof buildAnalysisInput>[3]
  >().toEqualTypeOf<AnalysisLocale>();
});

describe('a Vietnamese call', () => {
  const locale = { language: 'vi', currency: 'VND' } as const;

  it('sends the analysis as before A8', async () => {
    const { sent, call } = scripted('', '');
    const result = await runAnalysis({ ...call, ...REQUEST, ...locale });
    expect(result).toMatchObject({ row: { promptVersion: 'analysis@7' } });
    expect(sent[1]!.slice(0, 2)).toEqual(sent[0]);
    expect(sent[1]![3]!.content).toBe(
      VI.prompts[3]!.replace('{issues}', '- V1 tại $: không có khối JSON'),
    );
    expect(sent[0]).toEqual([
      { role: 'system', content: VI.prompts[0] },
      { role: 'user', content: VI_INPUT },
    ]);
  });

  it('sends the extraction as before A8', async () => {
    const { sent, call } = scripted('', '');
    await runExtraction({ ...call, note: NOTE, language: locale.language });
    expect(sent[0]).toEqual([
      { role: 'system', content: VI.prompts[2] },
      { role: 'user', content: VI_NOTE_INPUT },
    ]);
  });

  it('gives the ChatGPT web message as before A8', () => {
    expect(startWebAnalysis({ ...REQUEST, ...locale })).toMatchObject({
      message: VI.wrapper
        .replace('{prompt}', () => VI.prompts[0]!)
        .replace('{input}', () => VI_INPUT),
    });
  });
});

const ENGLISH = { language: 'en', currency: 'USD' } as const;

/** The facts of `PROFILE` sent in English: the labels change, the values stay as they were typed. */
const EN_INPUT = {
  analysisDate: '2026-10-07',
  mode: 'analysis',
  currency: 'USD',
  facts: [
    ['F3', 'Identity / age', 'Age', '42', '2026-06-01', false],
    ['F9', 'Family', 'Marital status', 'Đã kết hôn', '2026-06-01', false],
    ['F4', 'Family', 'Number of children', '2', '2026-06-01', false],
    ['F5', 'Occupation / income', 'Occupation', 'Chủ doanh nghiệp', '2026-06-01', false],
    [
      'F12',
      'Goals & timeline',
      'Primary goal',
      'Chuẩn bị học phí đại học cho con lớn',
      '2026-09-14',
      false,
    ],
    ['F7', 'Existing protection', 'Has protection', 'No', '2026-06-01', false],
    ['F10', 'Concerns', 'Main concern', 'Thanh khoản khi cần tiền gấp', '2026-07-12', true],
    ['F13', 'Concerns', 'Main concern', 'Lợi nhuận dài hạn', '2026-09-14', true],
  ].map(([code, category, field, value, confirmedAt, conflict]) => ({
    code,
    category,
    field,
    value,
    confirmedAt,
    conflict,
  })),
  missingCategories: [
    { code: 'ASSETS', label: 'Assets / AUM' },
    { code: 'RISK_APPETITE', label: 'Risk appetite' },
  ],
  conflictWarnings: ['Main concern'],
};

const item = (text: string, ...evidence: string[]) => ({ text, evidence });

/** Passes V1–V6 for the input of `PROFILE`. */
const GOOD = JSON.stringify({
  hypotheses: [item("The customer may put the elder child's education first", 'F12')],
  needs: [item('A fund for the elder child', 'F12', 'F4')],
  painPoints: [item('No protection in place yet', 'F7')],
  themes: [item('Family comes first', 'F9')],
  discoveryStrategy: [item('Clarify the main concern', 'F10', 'F13')],
  nextBestActions: [item('Prepare talking points on school fees', 'F12')],
});

/** Valid JSON that fails V2 (a fact not in the input). */
const BAD = GOOD.replace('"F7"', '"F99"');

/** A profile the gate sends to discovery, and an answer that passes for it. */
const DISCOVERY = {
  facts: [
    fact(1, 'birthYear', 1990),
    fact(2, 'maritalStatus', 'Single'),
    fact(3, 'childrenCount', 0),
    fact(4, 'occupation', 'Doctor'),
  ],
};
const GOOD_DISCOVERY = JSON.stringify({
  discoveryStrategy: [
    { text: 'Ask about assets', missingCategory: 'ASSETS' },
    item('Ask more about work', 'F4'),
  ],
  nextBestActions: [item('Prepare questions', 'F4')],
});

/** The English retry message (§2.6) with these lines of issues. */
const englishRetry = (...lines: string[]) =>
  EN.prompts[3]!.replace('{issues}', () => lines.join('\n'));

describe('an English call', () => {
  it('keeps the English prompt, labels and currency at both attempts', async () => {
    const { sent, call } = scripted(BAD, GOOD);
    const result = await runAnalysis({ ...call, ...REQUEST, ...ENGLISH });

    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual([
      { role: 'system', content: EN.prompts[0] },
      { role: 'user', content: JSON.stringify(EN_INPUT) },
    ]);
    expect(sent[1]!.slice(0, 3)).toEqual([...sent[0]!, { role: 'assistant', content: BAD }]);
    expect(sent[1]).toHaveLength(4);
    expect(sent[1]![3]!.content).toBe(
      englishRetry('- V2 at painPoints[0].evidence[0]: F99 not in the input'),
    );
    expect(result).toMatchObject({
      kind: 'record',
      row: {
        mode: 'analysis',
        status: 'ACCEPTED',
        attempts: 2,
        promptVersion: 'analysis-en@1',
        input: EN_INPUT,
      },
    });
  });

  it('sends the English discovery prompt when the gate asks for discovery', async () => {
    const { sent, call } = scripted(GOOD_DISCOVERY);
    const result = await runAnalysis({ ...call, ...REQUEST, profile: DISCOVERY, ...ENGLISH });
    expect(sent[0]![0]).toEqual({ role: 'system', content: EN.prompts[1] });
    expect(result).toMatchObject({
      row: { mode: 'discovery', status: 'ACCEPTED', promptVersion: 'discovery-en@1' },
    });
  });

  it('extracts with the English prompt and labels at both attempts, and no currency', async () => {
    const note = 'They have 2 children.';
    const facts = [{ field: 'childrenCount', value: '2', quote: '2 children' }];
    const { sent, call } = scripted('no JSON', JSON.stringify({ facts }));
    const result = await runExtraction({ ...call, note, language: 'en' });

    expect(sent).toHaveLength(2);
    expect(sent[0]![0]).toEqual({ role: 'system', content: EN.prompts[2] });
    const input = JSON.parse(sent[0]![1]!.content) as { fields: unknown[] };
    expect(Object.keys(input)).toEqual(['note', 'fields']);
    expect(input.fields[1]).toEqual({
      field: 'maritalStatus',
      label: 'Marital status',
      type: 'text',
    });
    expect(sent[1]!.slice(0, 2)).toEqual(sent[0]);
    expect(sent[1]![3]!.content).toBe(englishRetry('- V1 at $: no JSON block'));
    expect(result).toMatchObject({ kind: 'facts', facts: [{ field: 'childrenCount', value: 2 }] });
  });

  it.each([
    ['analysis', PROFILE, 0, GOOD],
    ['discovery', DISCOVERY, 1, GOOD_DISCOVERY],
  ] as const)(
    'keeps the %s session of ChatGPT web in English to its row',
    (mode, profile, prompt, good) => {
      const started = startWebAnalysis({ ...REQUEST, profile, ...ENGLISH });
      if (started.kind !== 'session') throw new Error(`blocked: ${started.state}`);
      expect(started.session.input).toMatchObject({ mode, currency: 'USD' });
      expect(started.message).toBe(
        EN.wrapper
          .replace('{prompt}', () => EN.prompts[prompt]!)
          .replace('{input}', () => JSON.stringify(started.session.input)),
      );

      const first = checkWebAnswer(started.session, 'no JSON');
      if (first.kind !== 'retry') throw new Error(`no retry: ${first.kind}`);
      expect(first.retryMessage).toBe(englishRetry('- V1 at $: no JSON block'));
      expect(checkWebAnswer(first.session, good)).toMatchObject({
        kind: 'record',
        row: { mode, status: 'ACCEPTED', attempts: 2, promptVersion: `${mode}-en@1+web-en@1` },
      });
    },
  );
});

// A8b (T-673): the lists of V3–V6 go with the language of the call (§3.1).
describe('the blocked phrases of a call', () => {
  const saying = (text: string) =>
    JSON.stringify({ ...JSON.parse(GOOD), hypotheses: [item(text, 'F12')] });
  const LIKELY = 'The customer is likely to agree';
  const PRUDENT = 'A prudent approach to risk';
  const LOCALES = { en: ENGLISH, vi: { language: 'vi', currency: 'VND' } } as const;

  it.each([
    ['en', LIKELY, 'V3'],
    ['en', PRUDENT, null],
    ['vi', LIKELY, null],
    ['vi', PRUDENT, 'V4'],
  ] as const)('are those of its language: %s, "%s" → %s', async (language, text, code) => {
    const answer = saying(text);
    const validator = [
      { attempt: 1, errors: code === null ? [] : [{ code, path: 'hypotheses[0].text' }] },
      ...(code === null ? [] : [{ attempt: 2, errors: [] }]),
    ];
    const locale = LOCALES[language];
    const { call } = scripted(answer, GOOD);
    const result = await runAnalysis({ ...call, ...REQUEST, ...locale });
    expect(result).toMatchObject({ row: { status: 'ACCEPTED', validator } });

    const started = startWebAnalysis({ ...REQUEST, ...locale });
    if (started.kind !== 'session') throw new Error(`blocked: ${started.state}`);
    const first = checkWebAnswer(started.session, answer);
    const done = first.kind === 'retry' ? checkWebAnswer(first.session, GOOD) : first;
    expect(done).toMatchObject({ row: { status: 'ACCEPTED', validator } });
  });
});

// A8c (T-674): what an English call says of a wrong answer is English (§4.1), at both attempts.
describe('the reasons of a rejected English call', () => {
  /** The letters only Vietnamese has, đ included. */
  const VIETNAMESE_LETTER = /[đĐ]|\p{L}\p{M}/u;
  const isEnglish = (text: string) => expect(text.normalize('NFD')).not.toMatch(VIETNAMESE_LETTER);

  const MODES = [
    ['analysis', PROFILE, GOOD],
    ['discovery', DISCOVERY, GOOD_DISCOVERY],
  ] as const;

  /** `good` with its first next best action reading `text`. */
  const acting = (good: string, text: string, ...evidence: string[]) =>
    JSON.stringify({ ...JSON.parse(good), nextBestActions: [item(text, ...evidence)] });

  const LIKELY = { code: 'V3', path: 'nextBestActions[0].text', detail: 'contains "likely"' };

  // The list too is that of the call at both attempts: "likely" is on the English one alone.
  it.each(MODES)('are English in the %s report and its retry message', async (_, profile, good) => {
    const wrong = acting(good, 'The customer is likely to buy', 'F4', 'F99');
    const errors = [
      { code: 'V2', path: 'nextBestActions[0].evidence[1]', detail: 'F99 not in the input' },
      LIKELY,
    ];
    const validator = [
      { attempt: 1, errors },
      { attempt: 2, errors },
    ];
    const retry = englishRetry(
      '- V2 at nextBestActions[0].evidence[1]: F99 not in the input',
      '- V3 at nextBestActions[0].text: contains "likely"',
    );
    const { sent, call } = scripted(wrong, wrong);
    const result = await runAnalysis({ ...call, ...REQUEST, profile, ...ENGLISH });
    expect(sent[1]![3]!.content).toBe(retry);
    expect(result).toMatchObject({ row: { status: 'REJECTED', validator } });

    const started = startWebAnalysis({ ...REQUEST, profile, ...ENGLISH });
    if (started.kind !== 'session') throw new Error(`blocked: ${started.state}`);
    const first = checkWebAnswer(started.session, wrong);
    if (first.kind !== 'retry') throw new Error(`no retry: ${first.kind}`);
    expect(first).toMatchObject({ issues: errors, retryMessage: retry });
    expect(checkWebAnswer(first.session, wrong)).toMatchObject({
      row: { status: 'REJECTED', validator },
    });
  });

  // One answer for each kind of V1 a call can meet; the phrases quoted here have no accent.
  it.each([
    ['no JSON', 'Sorry, I cannot help.', null],
    ['a cut answer', '{"needs": [', 'length'],
    ['wrong blocks', '{"needs": 1, "themes": [], "hypotheses": [{"text": "…"}]}', null],
    [
      'wrong elements',
      acting(GOOD, 'a'.repeat(301), 'X1', 'F4', 'F4').replace('"F9"', '"F9","F9"'),
      null,
    ],
    ['a wrong action', JSON.stringify({ nextBestActions: [{ text: ' ' }, item('A')] }), null],
  ] as const)('hold no Vietnamese letter after %s', async (_, content, finishReason) => {
    const { sent, call } = scripted();
    const adapter: AiAdapter = {
      complete: async ({ messages }) => {
        sent.push(messages);
        return { content, promptTokens: 1, completionTokens: 1, finishReason };
      },
    };
    const result = await runAnalysis({ ...call, adapter, ...REQUEST, ...ENGLISH });
    if (!('row' in result)) throw new Error(`no row: ${result.kind}`);
    const details = result.row.validator.flatMap(({ errors }) => errors.map((e) => e.detail));
    expect(details.length).toBeGreaterThan(1);
    details.forEach(isEnglish);
    isEnglish(sent[1]![3]!.content);
  });

  it('are English for an extraction: a cut answer, then the facts V7 drops', async () => {
    const note = 'They have 2 children.';
    const facts = [
      { field: 'birthYear', value: '1984', quote: '2 children' },
      { field: 'childrenCount', value: 'two', quote: '2 children' },
      { field: 'childrenCount', value: '3', quote: '3 children' },
    ];
    const sent: AiCompleteRequest['messages'][] = [];
    const adapter: AiAdapter = {
      complete: async ({ messages }) => {
        const cut = sent.push(messages) === 1;
        return {
          content: cut ? '{"facts": [' : JSON.stringify({ facts }),
          promptTokens: 1,
          completionTokens: 1,
          finishReason: cut ? 'length' : 'stop',
        };
      },
    };
    const { call } = scripted();
    const result = await runExtraction({ ...call, adapter, note, language: 'en' });
    expect(sent[1]![3]!.content).toBe(
      englishRetry('- V1 at $: the answer was cut (maxTokens reached) before the JSON block ended'),
    );
    expect(result).toMatchObject({
      kind: 'facts',
      facts: [],
      dropped: [
        { detail: 'field "birthYear" is not allowed' },
        { detail: 'value does not fit field "childrenCount"' },
        { detail: 'quote is not in the note' },
      ],
    });
  });
});
