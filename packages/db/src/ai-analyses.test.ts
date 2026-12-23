import { describe, expect, it } from 'vitest';
import {
  analysisLabelsFit,
  listAiAnalyses,
  recordAiAnalysis,
  type NewAiAnalysis,
} from './ai-analyses';
import { exportBackup, importBackup } from './backup';
import { dataTables } from './backup-validation';
import { createCustomer, restoreCustomer, softDeleteCustomer } from './customers';
import { openDatabase } from './database';
import * as db from './index';
import { addKycNote, confirmKycFact, listKycVersions } from './kyc';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './migrations';
import { seedDemoData } from './seed';
import { createPerson } from './team';
import { codeOf, d, setup } from './test-support';
import type { Database } from './database';
import type { KycField } from '@p2c/domain';

/** A customer whose birth year makes the first KYC version (material) on 01/09/2026. */
async function withCustomer() {
  const ctx = await setup();
  const customer = createCustomer(ctx.db, {
    name: 'Lan',
    rmId: ctx.rm.id,
    stage: 'N4',
    date: d(1, 9),
    birthDate: { year: 1980 },
  });
  return { ...ctx, customer };
}

/** Confirms one fact from a new note; returns the KYC version it records. */
function changeKyc(
  database: Database,
  customerId: string,
  field: KycField,
  value: string,
  day = d(10, 9),
) {
  const note = addKycNote(database, customerId, { text: 'Gặp lại', date: day });
  const { version } = confirmKycFact(database, customerId, {
    field,
    value,
    noteId: note.id,
    date: day,
  });
  return version!;
}

const latestVersionId = (database: Database, customerId: string) =>
  listKycVersions(database, customerId).at(-1)!.id;

/** An input as the app sends it (spec §6.1), which `@p2c/ai/schema` checks. */
const sentInput = (mode: 'analysis' | 'discovery' = 'analysis') => ({
  analysisDate: '2026-09-26',
  mode,
  facts: [
    {
      code: 'F1',
      category: 'Danh tính / tuổi',
      field: 'Tuổi',
      value: '46',
      confirmedAt: '2026-09-01',
      conflict: false,
    },
  ],
  missingCategories: [],
  conflictWarnings: [],
});

/** An output of each mode (spec §6.2) citing the one fact of `sentInput`. */
const ITEM = { text: 'Đặt gia đình lên trước', evidence: ['F1'] };
/** What one degenerate answer hid in a text: ≈ 2 MB stored once V1 counted it for nothing. */
const INVISIBLE = String.fromCodePoint(0x200b).repeat(650_000);
const OUTPUTS = {
  analysis: {
    hypotheses: [ITEM],
    needs: [ITEM],
    painPoints: [ITEM],
    themes: [ITEM],
    discoveryStrategy: [ITEM],
    nextBestActions: [ITEM],
    personalityNotes: [],
  },
  discovery: {
    hypotheses: [],
    discoveryStrategy: [ITEM, { text: 'Hỏi về mục tiêu', evidence: [], missingCategory: 'GOALS' }],
    nextBestActions: [ITEM],
    personalityNotes: [],
  },
};

function analysis(
  customerId: string,
  kycVersionId: string,
  overrides: Partial<NewAiAnalysis> = {},
): NewAiAnalysis {
  const mode = overrides.mode === 'discovery' ? 'discovery' : 'analysis';
  return {
    input: sentInput(mode),
    output: OUTPUTS[mode],
    customerId,
    kycVersionId,
    mode: 'analysis',
    gateState: 'PAIN_POINT_ANALYSIS',
    status: 'ACCEPTED',
    provider: 'MOCK',
    model: null,
    reasoning: null,
    promptVersion: 'analysis@1',
    attempts: 1,
    rawOutput: null,
    validator: [{ attempt: 1, errors: [] }],
    promptTokens: null,
    completionTokens: null,
    ...overrides,
  };
}

/** A validator issue as `analysisOutcome` stores it. */
const ISSUE = { code: 'V3', path: 'needs[0].text', detail: 'cụm cấm' };

/** The longest model name stored (DR5-16). */
const MAX_MODEL = 100;

/** A model name with nothing to see that `trim` keeps (DR6-159; the others: `normalizeText`). */
const BLANK_MODEL = '\u{200B}\u{3164}';

const rejected = (customerId: string, kycVersionId: string): NewAiAnalysis =>
  analysis(customerId, kycVersionId, {
    status: 'REJECTED',
    attempts: 2,
    output: null,
    rawOutput: 'không phải JSON',
    validator: [
      { attempt: 1, errors: ['V1'] },
      { attempt: 2, errors: ['V1'] },
    ],
  });

describe('recordAiAnalysis', () => {
  it('appends analyses numbered per customer, dated by the app clock', async () => {
    const { db: database, customer, rm, persist } = await withCustomer();
    const other = createCustomer(database, {
      name: 'Minh',
      rmId: rm.id,
      stage: 'N4',
      date: d(2, 9),
      birthDate: { year: 1975 },
    });
    persist.mockClear();

    const first = recordAiAnalysis(
      database,
      analysis(customer.id, latestVersionId(database, customer.id)),
    );
    const elsewhere = recordAiAnalysis(
      database,
      analysis(other.id, latestVersionId(database, other.id), {
        mode: 'discovery',
        gateState: 'PROFILE_DISCOVERY',
        promptVersion: 'discovery@1',
        provider: 'OPENCODE_GO',
        model: 'deepseek-v4.1-flash',
        reasoning: 'DEFAULT',
        attempts: 2,
        promptTokens: 1200,
        completionTokens: 300,
      }),
    );
    const second = recordAiAnalysis(
      database,
      rejected(customer.id, latestVersionId(database, customer.id)),
    );

    expect(first).toEqual({
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      customerId: customer.id,
      seq: 1,
      kycVersionId: latestVersionId(database, customer.id),
      mode: 'analysis',
      gateState: 'PAIN_POINT_ANALYSIS',
      status: 'ACCEPTED',
      provider: 'MOCK',
      model: null,
      reasoning: null,
      promptVersion: 'analysis@1',
      attempts: 1,
      input: sentInput(),
      output: OUTPUTS.analysis,
      rawOutput: null,
      validator: [{ attempt: 1, errors: [] }],
      promptTokens: null,
      completionTokens: null,
      date: d(26, 9),
      // The moment it was saved, for the chip's time (spec §9.1).
      createdAt: expect.any(Date),
    });
    expect(first.createdAt.getTime()).toBeLessThan(second.createdAt.getTime());
    expect([first.seq, second.seq, elsewhere.seq]).toEqual([1, 2, 1]);
    expect(elsewhere).toMatchObject({
      provider: 'OPENCODE_GO',
      model: 'deepseek-v4.1-flash',
      promptTokens: 1200,
    });
    expect(listAiAnalyses(database, customer.id).map((a) => a.id)).toEqual([second.id, first.id]);
    expect(persist).toHaveBeenCalledTimes(3);
  });

  it('records a ChatGPT web analysis, with no model, reasoning or token (spec §3.1, P7)', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const web = { provider: 'CHATGPT_WEB', promptVersion: 'analysis@1+web@1' } as const;

    const accepted = recordAiAnalysis(database, analysis(customer.id, version, web));
    const rejectedWeb = recordAiAnalysis(database, {
      ...rejected(customer.id, version),
      ...web,
      promptVersion: 'discovery@2+web@12',
      mode: 'discovery',
      input: sentInput('discovery'),
      gateState: 'PROFILE_DISCOVERY',
    });

    expect(accepted).toMatchObject({
      provider: 'CHATGPT_WEB',
      model: null,
      reasoning: null,
      promptVersion: 'analysis@1+web@1',
      promptTokens: null,
      completionTokens: null,
    });
    expect(listAiAnalyses(database, customer.id)).toEqual([
      { ...rejectedWeb, state: 'REJECTED', reminder: null },
      { ...accepted, state: 'CURRENT', reminder: null },
    ]);
  });

  it('keeps at most 20 000 characters of a rejected raw output', async () => {
    const { db: database, customer } = await withCustomer();
    const raw = '😀'.repeat(20_001);

    const record = recordAiAnalysis(database, {
      ...rejected(customer.id, latestVersionId(database, customer.id)),
      rawOutput: raw,
    });

    expect(Array.from(record.rawOutput!)).toHaveLength(20_000);
    expect(listAiAnalyses(database, customer.id)[0]!.rawOutput).toBe(record.rawOutput);
  });

  // G5 §13.2 (Owner 23/10/2026): `analysisOutcome` keeps none past that, and says so in the panel.
  it('takes a rejected output of 20 000 characters as stored at most, counted as raw_output', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    // `{"x":"…"}`: eight characters around the text; an emoji is one character, two code units.
    const output = (stored: number) => ({ x: '😀'.repeat(stored - 8) });

    const record = recordAiAnalysis(database, {
      ...rejected(customer.id, version),
      output: output(20_000),
    });

    expect(record.output).toEqual(output(20_000));
    expect(
      codeOf(() =>
        recordAiAnalysis(database, { ...rejected(customer.id, version), output: output(20_001) }),
      ),
    ).toBe('AI_ANALYSIS_INVALID');
  });

  /**
   * What a rejected analysis keeps of each raw output, recorded in turn; read back as kept, and so
   * again after a backup.
   */
  async function keptRawOutputs(raws: readonly string[]): Promise<(string | null)[]> {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const kept = raws.map(
      (raw) =>
        recordAiAnalysis(database, { ...rejected(customer.id, version), rawOutput: raw }).rawOutput,
    );
    const latestFirst = [...kept].reverse();
    expect(listAiAnalyses(database, customer.id).map((a) => a.rawOutput)).toEqual(latestFirst);
    const { db: imported } = await importBackup(exportBackup(database));
    expect(listAiAnalyses(imported, customer.id).map((a) => a.rawOutput)).toEqual(latestFirst);
    return kept;
  }

  it('keeps a rejected raw output with NUL characters whole, each NUL replaced', async () => {
    expect(await keptRawOutputs(['ab\0cd', '\0abc', '\0\0'])).toEqual(['ab�cd', '�abc', '��']);
  });

  // DR6-108: SQLite would store a lone half as U+FFFD and lose the rest of the text, past the
  // CHECK on its length, so no backup of it would import again.
  it('keeps a rejected raw output with lone surrogate halves whole, each half replaced', async () => {
    const near = 'x'.repeat(19_999);

    const kept = await keptRawOutputs([
      '\uD800ếz',
      'ếz\uDC00',
      'a\uD83D\u{200B}\uDE00b',
      `${near}\uDBFF`,
      `${near}\uD83Dtail`,
    ]);

    expect(kept).toEqual(['�ếz', 'ếz�', 'a�\u{200B}�b', `${near}�`, `${near}�`]);
  });

  // DR6-107: reading drops a U+FEFF that starts a text, so it is not stored; a rejected raw output
  // is never empty.
  it('drops the U+FEFF a rejected raw output starts with, keeping one anywhere else', async () => {
    const kept = await keptRawOutputs([
      '\u{FEFF}{"a":1}',
      '\u{FEFF}\u{FEFF}x',
      '\u{FEFF}',
      'a\u{FEFF}b',
    ]);

    expect(kept).toEqual(['{"a":1}', 'x', '�', 'a\u{FEFF}b']);
  });

  it('refuses a deleted customer, a KYC version of another customer and a mode that is not its gate', async () => {
    const { db: database, customer, rm, persist } = await withCustomer();
    const other = createCustomer(database, {
      name: 'Minh',
      rmId: rm.id,
      stage: 'N4',
      date: d(2, 9),
      birthDate: { year: 1975 },
    });
    const version = latestVersionId(database, customer.id);
    persist.mockClear();

    expect(
      codeOf(() =>
        recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, other.id))),
      ),
    ).toBe('KYC_VERSION_NOT_FOUND');
    expect(codeOf(() => recordAiAnalysis(database, analysis(customer.id, 'nothing')))).toBe(
      'KYC_VERSION_NOT_FOUND',
    );
    for (const wrong of [
      { mode: 'analysis', gateState: 'PROFILE_DISCOVERY' },
      { mode: 'discovery', gateState: 'PAIN_POINT_ANALYSIS' },
      { mode: 'analysis', gateState: 'KYC_INSUFFICIENT' },
      { mode: 'extraction', gateState: 'PAIN_POINT_ANALYSIS' },
    ] as const) {
      expect(
        codeOf(() => recordAiAnalysis(database, analysis(customer.id, version, wrong as never))),
      ).toBe('AI_ANALYSIS_INVALID');
    }
    softDeleteCustomer(database, customer.id);
    persist.mockClear();
    expect(codeOf(() => recordAiAnalysis(database, analysis(customer.id, version)))).toBe(
      'CUSTOMER_NOT_FOUND',
    );
    expect(codeOf(() => recordAiAnalysis(database, analysis('nobody', version)))).toBe(
      'CUSTOMER_NOT_FOUND',
    );

    restoreCustomer(database, customer.id);
    expect(listAiAnalyses(database, customer.id)).toEqual([]);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  // English G5 §2.1 (A8a): the prompt of an English call, wrapped in English by ChatGPT web.
  it('records the prompt versions of an English call, and its currency, as a backup brings them back', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const discovery = { mode: 'discovery', gateState: 'PROFILE_DISCOVERY' } as const;
    const web = { provider: 'CHATGPT_WEB' } as const;
    const english = (mode: 'analysis' | 'discovery') => ({
      input: { ...sentInput(mode), currency: 'USD' as const },
    });
    const recorded = [
      { ...english('analysis'), promptVersion: 'analysis-en@1' },
      { ...english('analysis'), ...web, promptVersion: 'analysis-en@1+web-en@1' },
      { ...english('discovery'), ...discovery, promptVersion: 'discovery-en@1' },
      { ...english('discovery'), ...discovery, ...web, promptVersion: 'discovery-en@12+web-en@3' },
    ].map((one) => recordAiAnalysis(database, analysis(customer.id, version, one)));

    const kept = recorded.reverse().map(({ promptVersion, input }) => ({ promptVersion, input }));
    expect(kept[0]).toMatchObject({ input: { currency: 'USD' } });
    expect(listAiAnalyses(database, customer.id)).toMatchObject(kept);
    const imported = await importBackup(exportBackup(database), { now: database.now });
    expect(listAiAnalyses(imported.db, customer.id)).toMatchObject(kept);
  });

  it('refuses an analysis whose provider, attempts or outcome do not fit together', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const live = { provider: 'OPENCODE_GO', model: 'glm-5.3', reasoning: 'LOW' } as const;
    const web = { provider: 'CHATGPT_WEB', promptVersion: 'analysis@1+web@1' } as const;

    for (const wrong of [
      { provider: 'OTHER' },
      // ChatGPT web: no model, reasoning or token, and a prompt version ending in `+web@<n>`.
      { ...web, model: 'gpt-5' },
      { ...web, reasoning: 'DEFAULT' },
      { ...web, promptTokens: 0 },
      { ...web, completionTokens: 0 },
      { ...web, promptVersion: 'analysis@1' },
      { ...web, promptVersion: 'analysis@1+web@' },
      { ...web, promptVersion: 'analysis@1+web@0' },
      { ...web, promptVersion: 'analysis@1+web@1 ' },
      { ...web, promptVersion: 'analysis@1+web@1+x' },
      { model: 'glm-5.3' },
      { reasoning: 'LOW' },
      { promptTokens: 10 },
      { ...live, model: null },
      { ...live, model: ' ' },
      { ...live, model: BLANK_MODEL },
      { ...live, model: 'glm\0-5.3' },
      // DR6-137: what sql.js reads back as other text, past the 100 of the import (rule 12).
      { ...live, model: `${'x'.repeat(MAX_MODEL - 1)}\uD800` },
      { ...live, model: '\uDC00glm-5.3' },
      { ...live, model: '\u{FEFF}alpha' },
      { ...live, reasoning: null },
      { ...live, reasoning: 'MAX' },
      { ...live, promptTokens: -1 },
      { ...live, completionTokens: 1.5 },
      { attempts: 0 },
      { attempts: 3 },
      { promptVersion: '' },
      { promptVersion: 'analysis\0@1' },
      // The prompt of its own mode, wrapped only by ChatGPT web (DR5-16).
      { promptVersion: 'discovery@1' },
      { promptVersion: 'analysis' },
      { promptVersion: 'analysis@0' },
      { promptVersion: 'analysis@1 ' },
      { promptVersion: 'analysis@1+web@1' },
      { ...live, promptVersion: 'analysis@1+web@1' },
      { ...web, promptVersion: 'discovery@1+web@1' },
      // English (A8a): one language for both parts, still the prompt of its own mode.
      { ...web, promptVersion: 'analysis-en@1+web@1' },
      { ...web, promptVersion: 'analysis@7+web-en@1' },
      { ...web, promptVersion: 'discovery-en@1+web-en@1' },
      { ...web, promptVersion: 'analysis-en@1' },
      { ...web, promptVersion: 'analysis-en@1+web-en@0' },
      { ...web, promptVersion: 'analysis-en@1+web-en-en@1' },
      { promptVersion: 'discovery-en@1' },
      { promptVersion: 'extraction-en@1' },
      { promptVersion: 'analysis-en@0' },
      { promptVersion: 'analysis-en' },
      { promptVersion: 'analysis-fr@1' },
      { promptVersion: 'analysis-en-en@1' },
      { promptVersion: 'analysis-EN@1' },
      { promptVersion: 'analysis-en@1+web-en@1' },
      // The currency of the data, one the app has (English G5 §2.2).
      { input: { ...sentInput('analysis'), currency: 'JPY' } },
      { ...live, model: 'g'.repeat(MAX_MODEL + 1) },
      // An accepted output passes the schema of its mode and cites only the input's facts (DR5-13).
      { output: { summary: 'Tóm tắt' } },
      { output: OUTPUTS.discovery },
      { output: { ...OUTPUTS.analysis, needs: [] } },
      { output: { ...OUTPUTS.analysis, themes: [{ text: 'Gia đình', evidence: ['F9'] }] } },
      // At most 1 000 characters as written, invisible ones too (G5 §11.5, DR6-77).
      {
        output: {
          ...OUTPUTS.analysis,
          themes: [{ ...ITEM, text: `${'a'.repeat(150)}${INVISIBLE}${'a'.repeat(150)}` }],
        },
      },
      {
        output: {
          ...OUTPUTS.analysis,
          personalityNotes: [{ system: 'PSYCHOLOGY', text: 'Cẩn trọng', evidence: ['F2'] }],
        },
      },
      // Accepted after a last attempt with issues (DR5-16).
      {
        attempts: 2,
        validator: [
          { attempt: 1, errors: [] },
          { attempt: 2, errors: [ISSUE] },
        ],
      },
      { validator: [{ attempt: 1, errors: [ISSUE] }] },
      { output: null },
      { output: Number.NaN },
      { output: () => 'Tóm tắt' },
      // Stored as the schema of its mode reads it (G5 §13.3, Owner 23/10/2026): the text the
      // command would store is the one checked.
      { output: { ...OUTPUTS.analysis, extra: 'x'.repeat(10_000) } },
      { output: { ...OUTPUTS.analysis, needs: [{ ...ITEM, text: ' Kế hoạch học phí ' }] } },
      { output: { ...OUTPUTS.analysis, needs: [{ ...ITEM, text: '\u{FEFF}Học phí\u{FEFF}' }] } },
      { output: { ...OUTPUTS.analysis, needs: [{ evidence: ['F1'], text: 'Học phí' }] } },
      { output: Object.fromEntries(Object.entries(OUTPUTS.analysis).reverse()) },
      { output: { ...OUTPUTS.analysis, personalityNotes: undefined } },
      { rawOutput: 'thừa' },
      { input: undefined },
      { validator: undefined },
    ]) {
      expect(
        codeOf(() => recordAiAnalysis(database, analysis(customer.id, version, wrong as never))),
      ).toBe('AI_ANALYSIS_INVALID');
    }
    // Rejected only after the retry too (spec §3, DR5-16); its output is the JSON block of the last
    // answer, an object (G5 §13.3).
    for (const wrong of [
      { rawOutput: null },
      { rawOutput: '' },
      { status: 'PENDING' },
      { attempts: 1 },
      { output: [] },
      { output: 'Tóm tắt' },
      { output: 1 },
    ]) {
      expect(
        codeOf(() =>
          recordAiAnalysis(database, { ...rejected(customer.id, version), ...(wrong as object) }),
        ),
      ).toBe('AI_ANALYSIS_INVALID');
    }
    expect(listAiAnalyses(database, customer.id)).toEqual([]);
  });

  it('takes only what a backup brings back: recorded, exported, imported again (DR5-13)', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const live = {
      provider: 'OPENCODE_GO',
      model: 'g'.repeat(MAX_MODEL),
      reasoning: 'HIGH',
    } as const;
    const discovery = { mode: 'discovery', gateState: 'PROFILE_DISCOVERY' } as const;
    const recorded = [
      analysis(customer.id, version),
      // Accepted on the retry: the first attempt had issues.
      analysis(customer.id, version, {
        ...live,
        attempts: 2,
        validator: [
          { attempt: 1, errors: [ISSUE] },
          { attempt: 2, errors: [] },
        ],
      }),
      // A pair is one character: 100 code units, as long as a model name may be.
      analysis(customer.id, version, { ...live, model: `${'g'.repeat(MAX_MODEL - 2)}😀` }),
      analysis(customer.id, version, { ...discovery, promptVersion: 'discovery@1' }),
      analysis(customer.id, version, {
        ...discovery,
        provider: 'CHATGPT_WEB',
        promptVersion: 'discovery@1+web@1',
      }),
      { ...rejected(customer.id, version), ...live, rawOutput: 'a\0b' },
      // A wrong answer as the model wrote it: a key of its own, keys in its order, text untrimmed.
      {
        ...rejected(customer.id, version),
        output: { ghiChu: 1, needs: [{ evidence: ['F9'], text: ' Học phí ' }], hypotheses: [] },
      },
      { ...rejected(customer.id, version), output: { x: '😀'.repeat(19_992) } },
    ].map((kept) => recordAiAnalysis(database, kept));

    // Read back as the command took it (DR6-137), and so brought back by a backup.
    expect(listAiAnalyses(database, customer.id)).toMatchObject(recorded.reverse());
    const imported = await importBackup(exportBackup(database), { now: database.now });

    expect(listAiAnalyses(imported.db, customer.id)).toEqual(listAiAnalyses(database, customer.id));
  });

  // DR6-137: rule 12 of the import reads a model name with the command's own check. A file cannot
  // bring these back to it: loading refuses a text with a lone surrogate half or a leading U+FEFF.
  it('reads a model name at the import (rule 12) as the command does', () => {
    const fields = (model: string) => ({
      mode: 'analysis',
      status: 'ACCEPTED',
      provider: 'OPENCODE_GO',
      model,
      promptVersion: 'analysis@1',
      attempts: 1,
      // Rule 13 reads these; rule 12 reads only the labels.
      input: undefined,
      outputJson: null,
      validator: undefined,
    });

    expect(analysisLabelsFit(fields('glm-5.3'))).toBe(true);
    expect(analysisLabelsFit(fields('g'.repeat(MAX_MODEL)))).toBe(true);
    expect(analysisLabelsFit(fields(`${'g'.repeat(MAX_MODEL - 2)}😀`))).toBe(true);
    for (const model of [
      `${'x'.repeat(MAX_MODEL - 1)}\uD800`,
      '\uDC00glm-5.3',
      '\u{FEFF}alpha',
      BLANK_MODEL,
    ]) {
      expect(analysisLabelsFit(fields(model))).toBe(false);
    }
  });

  it('refuses an input that is not as the app sends it, accepted or rejected (§7.3 rule 3)', async () => {
    const { db: database, customer, persist } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const fact = sentInput().facts[0]!;
    persist.mockClear();

    for (const input of [
      { ...sentInput(), conflictWarnings: undefined },
      { ...sentInput(), analysisDate: '26/09/2026' },
      { ...sentInput(), facts: [{ ...fact, confirmedAt: '2026-9-1' }] },
      { ...sentInput(), fullName: 'Nguyễn Văn A' },
      sentInput('discovery'),
    ]) {
      for (const base of [analysis(customer.id, version), rejected(customer.id, version)]) {
        expect(codeOf(() => recordAiAnalysis(database, { ...base, input: input as never }))).toBe(
          'AI_ANALYSIS_INVALID',
        );
      }
    }
    expect(listAiAnalyses(database, customer.id)).toEqual([]);
    expect(persist).not.toHaveBeenCalled();
  });

  it('can never be edited or deleted, not even with raw SQL', async () => {
    const { db: database, customer } = await withCustomer();
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));

    expect(() => database.sqlite.run(`UPDATE ai_analyses SET status = 'REJECTED'`)).toThrow(
      /append-only/,
    );
    expect(() => database.sqlite.run('DELETE FROM ai_analyses')).toThrow(/append-only/);
    expect(listAiAnalyses(database, customer.id)).toHaveLength(1);
  });

  it('is checked by the table too, for a row the command would refuse', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);
    const insert = (row: Record<string, string | number | null>) => {
      const values = {
        id: 'x',
        customer_id: customer.id,
        seq: 1,
        kyc_version_id: version,
        mode: 'analysis',
        gate_state: 'PAIN_POINT_ANALYSIS',
        status: 'ACCEPTED',
        provider: 'MOCK',
        prompt_version: 'analysis@1',
        attempts: 1,
        input_json: '{}',
        output_json: '{}',
        validator_json: '[]',
        date: '2026-09-26',
        created_at: 'x',
        ...row,
      };
      const columns = Object.keys(values);
      database.sqlite.run(
        `INSERT INTO ai_analyses (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
        Object.values(values),
      );
    };
    const web = { id: 'w', seq: 2, provider: 'CHATGPT_WEB', prompt_version: 'analysis@1+web@1' };

    expect(() => insert({ gate_state: 'PROFILE_DISCOVERY' })).toThrow(/CHECK/);
    expect(() => insert({ mode: 'extraction' })).toThrow(/CHECK/);
    expect(() => insert({ status: 'REJECTED' })).toThrow(/CHECK/);
    expect(() => insert({ ...web, model: 'gpt-5' })).toThrow(/CHECK/);
    expect(() => insert({ ...web, prompt_tokens: 10 })).toThrow(/CHECK/);
    insert({});
    insert(web);
    expect(listAiAnalyses(database, customer.id)).toHaveLength(2);
  });
});

describe('listAiAnalyses: CURRENT / STALE / REJECTED', () => {
  const states = (database: Database, customerId: string) =>
    listAiAnalyses(database, customerId).map((a) => [a.seq, a.state]);

  it('makes the latest accepted analysis of the latest KYC version CURRENT, and a rejected one never', async () => {
    const { db: database, customer } = await withCustomer();
    const version = latestVersionId(database, customer.id);

    recordAiAnalysis(database, analysis(customer.id, version));
    recordAiAnalysis(database, rejected(customer.id, version));
    expect(states(database, customer.id)).toEqual([
      [2, 'REJECTED'],
      [1, 'CURRENT'],
    ]);

    // Analysing the same version again leaves the earlier one STALE.
    recordAiAnalysis(database, analysis(customer.id, version));
    expect(states(database, customer.id)).toEqual([
      [3, 'CURRENT'],
      [2, 'REJECTED'],
      [1, 'STALE'],
    ]);
    expect(listAiAnalyses(database, customer.id).map((a) => a.reminder)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('leaves no analysis CURRENT once a new KYC version is recorded, even a minor one', async () => {
    const { db: database, customer } = await withCustomer();
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));
    recordAiAnalysis(database, rejected(customer.id, latestVersionId(database, customer.id)));

    const minor = changeKyc(database, customer.id, 'occupation', 'Bác sĩ', d(12, 9));

    expect(minor.material).toBe(false);
    expect(states(database, customer.id)).toEqual([
      [2, 'REJECTED'],
      [1, 'STALE'],
    ]);
    const [, latestAccepted] = listAiAnalyses(database, customer.id);
    expect(latestAccepted!.reminder).toEqual({ material: false, since: d(12, 9) });
  });

  it('reminds of a core change since the first material version after the analysed one', async () => {
    const { db: database, customer } = await withCustomer();
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));

    changeKyc(database, customer.id, 'occupation', 'Bác sĩ', d(12, 9));
    const core = changeKyc(database, customer.id, 'maritalStatus', 'Đã kết hôn', d(15, 9));
    changeKyc(database, customer.id, 'maritalStatus', 'Độc thân', d(20, 9));

    expect(core.material).toBe(true);
    expect(listAiAnalyses(database, customer.id).map((a) => [a.seq, a.state, a.reminder])).toEqual([
      [2, 'STALE', { material: true, since: d(15, 9) }],
      [1, 'STALE', null],
    ]);
  });

  it('still reminds of a core change when a minor change comes after it', async () => {
    const { db: database, customer } = await withCustomer();
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));

    expect(changeKyc(database, customer.id, 'maritalStatus', 'Đã kết hôn', d(15, 9)).material).toBe(
      true,
    );
    expect(changeKyc(database, customer.id, 'occupation', 'Bác sĩ', d(20, 9)).material).toBe(false);
    expect(listAiAnalyses(database, customer.id)[0]!.reminder).toEqual({
      material: true,
      since: d(15, 9),
    });
  });

  it('reminds since the earliest day among the versions after the analysed one (G3 ask 4)', async () => {
    const { db: database, customer } = await withCustomer();
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));

    // A note written up later but dated earlier: the first version by recording order is not the
    // earliest by day.
    changeKyc(database, customer.id, 'occupation', 'Bác sĩ', d(12, 9));
    changeKyc(database, customer.id, 'occupation', 'Giám đốc', d(5, 9));
    expect(listAiAnalyses(database, customer.id)[0]!.reminder).toEqual({
      material: false,
      since: d(5, 9),
    });

    // Once one is material, only the material versions count.
    changeKyc(database, customer.id, 'maritalStatus', 'Đã kết hôn', d(20, 9));
    changeKyc(database, customer.id, 'maritalStatus', 'Độc thân', d(18, 9));
    expect(listAiAnalyses(database, customer.id)[0]!.reminder).toEqual({
      material: true,
      since: d(18, 9),
    });
  });

  it('goes by the KYC version recording order, not its date', async () => {
    const { db: database, customer } = await withCustomer();
    const first = latestVersionId(database, customer.id);
    // Recorded later but dated earlier, then another version on that same day.
    const backdated = changeKyc(database, customer.id, 'occupation', 'Bác sĩ', d(1, 9));
    const sameDay = changeKyc(database, customer.id, 'occupation', 'Giám đốc', d(1, 9));

    recordAiAnalysis(database, analysis(customer.id, backdated.id));
    recordAiAnalysis(database, analysis(customer.id, sameDay.id));
    recordAiAnalysis(database, analysis(customer.id, first));
    expect(states(database, customer.id)).toEqual([
      [3, 'STALE'],
      [2, 'STALE'],
      [1, 'STALE'],
    ]);

    recordAiAnalysis(database, analysis(customer.id, sameDay.id));
    expect(states(database, customer.id)).toEqual([
      [4, 'CURRENT'],
      [3, 'STALE'],
      [2, 'STALE'],
      [1, 'STALE'],
    ]);
  });

  it('keeps the history of a deleted customer whole for when it is restored', async () => {
    const { db: database, customer } = await withCustomer();
    recordAiAnalysis(database, analysis(customer.id, latestVersionId(database, customer.id)));
    recordAiAnalysis(database, rejected(customer.id, latestVersionId(database, customer.id)));
    const before = listAiAnalyses(database, customer.id);

    softDeleteCustomer(database, customer.id);
    expect(codeOf(() => listAiAnalyses(database, customer.id))).toBe('CUSTOMER_NOT_FOUND');

    restoreCustomer(database, customer.id);
    expect(listAiAnalyses(database, customer.id)).toEqual(before);
  });

  it('is public through the package entry', () => {
    expect(db.recordAiAnalysis).toBe(recordAiAnalysis);
    expect(db.listAiAnalyses).toBe(listAiAnalyses);
  });
});

// Seeding takes up to a minute on a slow machine with other test files running (T-095).
const SLOW = 180_000;

/** The columns that held RE before A2 (migration 0013) and hold RM since, by table. */
const RE_BEFORE_A2: Record<string, string> = { people: 'role', kyc_notes: 'source' };

/**
 * Runs `commands` on a database saved before A3 (migration 0015), whose column of the RM is still
 * re_id: the commands read and write rm_id, so the column has that name while they run, and re_id
 * again after, as such a file holds it. A copy is in purge.test.ts: the codemap of
 * packages/db/CLAUDE.md has no room for one more export of test-support.ts.
 */
function runBeforeA3<T>(db: Database, commands: () => T): T {
  const rename = (from: string, to: string) => {
    for (const table of ['customers', 'appointments', 'policies']) {
      db.sqlite.run(`ALTER TABLE ${table} RENAME COLUMN ${from} TO ${to}`);
    }
  };
  rename('re_id', 'rm_id');
  try {
    return commands();
  } finally {
    rename('rm_id', 're_id');
  }
}

/**
 * Copies the rows of `from` into the tables of `to`, the columns `to` has, foreign keys off. `to` is
 * older than A2: a role or a KYC note source RM goes in as RE, as a file of that version holds it;
 * and than A3: its column of the RM, re_id, takes the rm_id of `from`.
 */
function copyRows(from: Database, to: Database): void {
  to.sqlite.run('PRAGMA foreign_keys = OFF');
  to.transaction(() => {
    for (const table of dataTables(to.sqlite)) {
      const columns = to.sqlite
        .exec(`SELECT name FROM pragma_table_info('${table}')`)[0]!
        .values.map(([name]) => String(name));
      const insert = to.sqlite.prepare(
        `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
      );
      const read = columns.map((column) =>
        RE_BEFORE_A2[table] === column
          ? `CASE ${column} WHEN 'RM' THEN 'RE' ELSE ${column} END`
          : column === 're_id'
            ? 'rm_id'
            : column,
      );
      for (const row of from.sqlite.exec(`SELECT ${read.join(', ')} FROM ${table}`)[0]?.values ??
        []) {
        insert.run(row);
      }
      insert.free();
    }
  });
  to.sqlite.run('PRAGMA foreign_keys = ON');
}

describe('the ai_analyses migration', () => {
  it(
    'runs on a seeded database saved before it, keeping every row',
    async () => {
      // The seed writes analyses too (T-163): its rows go into a database built before them, so
      // whatever later migrations add stays out of this test.
      const seeded = await openDatabase();
      seedDemoData(seeded, { anchorDate: d(15, 9), seed: 7 });
      const added = MIGRATIONS.filter((m) => m.tag.includes('ai_analyses')).map((m) => m.id);
      const first = Math.min(...added);
      const old = await openDatabase({ migrations: MIGRATIONS.filter((m) => m.id < first) });
      copyRows(seeded, old);
      expect(old.schemaVersion()).toBe(first - 1);
      const tables = ['customers', 'kyc_versions', 'kyc_facts', 'appointments', 'policies'];
      const rows = (database: Database, table: string, columns = '*') =>
        database.sqlite.exec(`SELECT ${columns} FROM ${table} ORDER BY rowid`)[0]?.values ?? [];
      // The columns of the old table, re_id by its name since A3: a later migration may add one,
      // as B1a adds the cancellation day of a policy.
      const oldColumns = (table: string) =>
        old.sqlite
          .exec(`SELECT name FROM pragma_table_info('${table}') ORDER BY cid`)[0]!
          .values.map(([name]) => (name === 're_id' ? 'rm_id' : String(name)))
          .join(', ');
      const saved = Object.fromEntries(tables.map((table) => [table, rows(old, table)]));

      const migrated = await openDatabase({
        bytes: old.export(),
        now: () => new Date(Date.UTC(2026, 8, 26, 11)),
      });

      expect(migrated.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
      for (const table of tables) {
        expect(rows(migrated, table, oldColumns(table))).toEqual(saved[table]);
      }
      expect(rows(migrated, 'policies', 'cancelled_date').flat().filter(Boolean)).toEqual([]);
      const [customerId, versionId] = migrated.sqlite.exec(
        `SELECT v.customer_id, v.id FROM kyc_versions v JOIN customers c ON c.id = v.customer_id
       WHERE c.deleted_at IS NULL ORDER BY v.rowid DESC LIMIT 1`,
      )[0]!.values[0] as [string, string];
      recordAiAnalysis(migrated, analysis(customerId, versionId));
      expect(listAiAnalyses(migrated, customerId).map((a) => a.state)).toEqual(['CURRENT']);
    },
    SLOW,
  );

  it('lets ChatGPT web in on a database saved before it, keeping every analysis and the triggers', async () => {
    const now = () => new Date(Date.UTC(2026, 8, 26, 11));
    const before = MIGRATIONS.findIndex((m) => m.tag === '0006_ai_analyses_append_only') + 1;
    const old = await openDatabase({ migrations: MIGRATIONS.slice(0, before), now });
    // The command writes the colour and icon of a team, which a file before C3 (0019) lacks.
    old.sqlite.run(
      "INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t', 'Sao Mai', ?, ?)",
      [now().toISOString(), now().toISOString()],
    );
    const team = { id: 't' };
    // The command writes RM, which the CHECK of a file before A2 (0013) refuses: past it, here, then
    // RE again once the customer has its RM, as such a file holds it (0010 copies it under that CHECK).
    old.sqlite.run('PRAGMA ignore_check_constraints = ON');
    const rm = createPerson(old, { name: 'An', role: 'RM', teamId: team.id });
    old.sqlite.run('PRAGMA ignore_check_constraints = OFF');
    // The commands name the column of the RM rm_id, which a file before A3 (0015) calls re_id.
    const { customer, web } = runBeforeA3(old, () => {
      const customer = createCustomer(old, {
        name: 'Lan',
        rmId: rm.id,
        stage: 'N4',
        date: d(1, 9),
        birthDate: { year: 1980 },
      });
      old.sqlite.run("UPDATE people SET role = 'RE'");
      const version = latestVersionId(old, customer.id);
      recordAiAnalysis(old, analysis(customer.id, version));
      recordAiAnalysis(old, {
        ...rejected(customer.id, version),
        provider: 'OPENCODE_GO',
        model: 'glm-5.3',
        reasoning: 'DEFAULT',
        promptTokens: 10,
        completionTokens: 5,
      });
      const web = analysis(customer.id, version, {
        provider: 'CHATGPT_WEB',
        promptVersion: 'analysis@1+web@1',
      });
      // The CHECK of the old table refuses it.
      expect(() => recordAiAnalysis(old, web)).toThrow(/CHECK/);
      return { customer, web };
    });
    const rows = (database: Database) =>
      database.sqlite.exec('SELECT * FROM ai_analyses ORDER BY rowid')[0]!.values;
    const saved = rows(old);

    const migrated = await openDatabase({ bytes: old.export(), now });

    expect(migrated.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(rows(migrated)).toEqual(saved);
    expect(migrated.sqlite.exec('PRAGMA foreign_key_check')).toEqual([]);
    recordAiAnalysis(migrated, web);
    expect(listAiAnalyses(migrated, customer.id).map((a) => [a.provider, a.state])).toEqual([
      ['CHATGPT_WEB', 'CURRENT'],
      ['OPENCODE_GO', 'REJECTED'],
      ['MOCK', 'STALE'],
    ]);
    // The rebuilt table is still append-only.
    expect(() => migrated.sqlite.run(`UPDATE ai_analyses SET attempts = 2`)).toThrow(/append-only/);
    expect(() => migrated.sqlite.run('DELETE FROM ai_analyses')).toThrow(/append-only/);
  });
});
