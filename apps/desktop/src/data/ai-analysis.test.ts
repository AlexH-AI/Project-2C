import {
  AiError,
  createMockAdapter,
  DEFAULT_AI_SETTINGS,
  PROMPT_VERSIONS,
  WEB_WRAPPER,
  type AiAdapter,
  type AiCompleteRequest,
  type AiCompletion,
  type AiSettings,
  type WebSession,
} from '@p2c/ai';
import {
  createCustomer,
  createPerson,
  createTeam,
  getKycProfile,
  getSetting,
  listAiAnalyses,
  listKycVersions,
  listPeople,
  putSetting,
  recordKycNote,
  restoreCustomer,
  softDeleteCustomer,
  type Database,
} from '@p2c/db';
import { calendarDate, type CurrencyCode, type KycField, type Language } from '@p2c/domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setDataCurrency } from '../i18n/language';
import { analysisContent } from '../routes/customers/ai-panel-view';
import { factCodeTarget } from '../routes/customers/kyc-view';
import {
  analyseCustomer,
  CHATGPT_URL,
  createAppAi,
  extractFromNote,
  keptFailures,
  saveChatGptAnswer,
  startChatGptWeb,
  type AiSettingsStore,
  type AppAi,
  type AppAiOptions,
  type WebTools,
} from './ai-analysis';
import type { OpenCodeClient } from './ai-tauri';
import { openAppData, type AppData, type StoragePort } from './app-data';

const TODAY = calendarDate(2026, 9, 27);

const emptySeed = (db: Database) => {
  const team = createTeam(db, { name: 'Đội 1' });
  createPerson(db, { name: 'An', role: 'RM', teamId: team.id });
};

/** Answers only when the test says so, as a request still running in Rust. */
function heldAdapter() {
  const held: {
    request: AiCompleteRequest;
    answer: (completion: AiCompletion) => void;
    fail: (error: unknown) => void;
  }[] = [];
  const adapter: AiAdapter = {
    complete: (request) =>
      new Promise((resolve, reject) => held.push({ request, answer: resolve, fail: reject })),
  };
  /** Waits for the one request, then answers it as the Mock would. */
  const answerWithMock = async () => {
    const [call] = await vi.waitFor(() => {
      expect(held).toHaveLength(1);
      return held;
    });
    call!.answer(await createMockAdapter().complete(call!.request));
  };
  /** Waits for the one request, then fails it with `error`. */
  const failWith = async (error: unknown) => {
    const [call] = await vi.waitFor(() => {
      expect(held).toHaveLength(1);
      return held;
    });
    call!.fail(error);
  };
  return { adapter, held, answerWithMock, failWith };
}

/**
 * The exe's storage, its backups held until the test releases them, as a replace still running;
 * `fail` makes the held backup fail instead.
 */
function heldBackupStorage() {
  let release!: () => void;
  let fail!: () => void;
  const gate = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = () => reject(new Error('disk full'));
  });
  const storage: StoragePort = {
    load: () => Promise.resolve(undefined),
    save: () => Promise.resolve(),
    backup: () => gate.then(() => 'project2c-20260927-101500.db'),
    writeExport: (name) => Promise.resolve(name),
    latestBackup: () => Promise.resolve(undefined),
    openFolder: () => Promise.resolve(),
    dataFolder: () => Promise.resolve('C:\\P2C\\Project2C-data'),
  };
  return { storage, release, fail };
}

/** Settings → AI kept apart from any database, for an `AppAi` of its own. */
function memoryStore(): AiSettingsStore {
  let stored: string | undefined;
  return { read: () => stored, write: (settings) => (stored = JSON.stringify(settings)) };
}

/** A customer whose facts give `PROFILE_DISCOVERY`, the app and its AI, on data in `currency`. */
async function withCustomer(
  options: AppAiOptions = { reportError: vi.fn() },
  storage?: StoragePort,
  currency: CurrencyCode = 'VND',
) {
  const app = await openAppData({
    today: () => TODAY,
    seed: emptySeed,
    ai: options,
    storage,
    demoCurrency: currency,
  });
  const { ai } = app;
  const rmId = listPeople(app.db())[0]!.id;
  const customer = app.run((d) =>
    createCustomer(d, {
      name: 'Lan',
      rmId,
      stage: 'N4',
      date: calendarDate(2026, 9, 1),
      birthDate: { year: 1984 },
    }),
  );
  const confirm = (field: KycField, value: string, conflict = false) =>
    app.run((d) =>
      recordKycNote(d, customer.id, {
        text: 'Gặp KH',
        date: calendarDate(2026, 9, 2),
        facts: [{ field, value, conflict }],
      }),
    );
  confirm('maritalStatus', 'Đã kết hôn');
  confirm('childrenCount', '2');
  confirm('occupation', 'Bác sĩ');
  const rows = () => listAiAnalyses(app.db(), customer.id);
  return { app, ai, customer, confirm, rows };
}

describe('analyseCustomer (spec Phase 5 §3, §9.1)', () => {
  it('runs the Mock on the facts of the latest KYC version and saves an ACCEPTED row', async () => {
    const { app, customer, rows } = await withCustomer();

    const outcome = await analyseCustomer(app, customer.id);

    expect(outcome).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    const [row] = rows();
    expect(row).toMatchObject({
      state: 'CURRENT',
      mode: 'discovery',
      provider: 'MOCK',
      model: null,
      promptVersion: PROMPT_VERSIONS.discovery,
    });
    // The facts are sent with their stored code F{seq}: birth year (F1), then those confirmed.
    expect((row!.input as { facts: { code: string }[] }).facts.map((f) => f.code)).toEqual([
      'F1',
      'F2',
      'F3',
      'F4',
    ]);
  });

  it('saves a REJECTED row when the answer fails the validator twice', async () => {
    const complete = vi.fn(() =>
      Promise.resolve({ content: 'Không có JSON', promptTokens: 0, completionTokens: 0 }),
    );
    const { app, customer, rows } = await withCustomer({
      reportError: vi.fn(),
      adapter: { complete },
    });

    expect(await analyseCustomer(app, customer.id)).toEqual({ kind: 'saved', status: 'REJECTED' });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(rows()).toMatchObject([
      { state: 'REJECTED', status: 'REJECTED', attempts: 2, rawOutput: 'Không có JSON' },
    ]);
  });

  it('calls no AI and saves nothing when the gate lets none through (P2)', async () => {
    const { app, customer, confirm, rows } = await withCustomer();
    const complete = vi.fn();
    const blocked = createAppAi(memoryStore(), { reportError: vi.fn(), adapter: { complete } });
    confirm('maritalStatus', 'Độc thân', true);

    const outcome = await analyseCustomer({ ...app, ai: blocked }, customer.id);

    expect(outcome).toEqual({ kind: 'blocked', state: 'CONFLICT_RESOLUTION' });
    expect(complete).not.toHaveBeenCalled();
    expect(rows()).toEqual([]);
  });

  it('is blocked for a customer with no KYC version yet', async () => {
    const { app } = await withCustomer();
    const complete = vi.fn();
    const ai = createAppAi(memoryStore(), { reportError: vi.fn(), adapter: { complete } });
    const bare = app.run((d) =>
      createCustomer(d, {
        name: 'Minh',
        rmId: listPeople(d)[0]!.id,
        stage: 'N4',
        date: calendarDate(2026, 9, 1),
      }),
    );

    expect(await analyseCustomer({ ...app, ai }, bare.id)).toEqual({
      kind: 'blocked',
      state: 'KYC_INSUFFICIENT',
    });
    expect(complete).not.toHaveBeenCalled();
  });

  it('gives the error of the adapter and saves nothing', async () => {
    const { app, customer, rows, ai } = await withCustomer({
      reportError: vi.fn(),
      adapter: { complete: () => Promise.reject(new AiError('AI_RATE_LIMITED')) },
    });

    expect(await analyseCustomer(app, customer.id)).toEqual({
      kind: 'error',
      code: 'AI_RATE_LIMITED',
    });
    expect(rows()).toEqual([]);
    expect(ai.runner.busy).toBe(false);
  });

  it('keeps the HTTP status and the server message of a failed call (DR5-30)', async () => {
    const failure = new AiError('AI_RATE_LIMITED', { httpStatus: 429, serverMessage: 'slow down' });
    const { app, customer } = await withCustomer({
      reportError: vi.fn(),
      adapter: { complete: () => Promise.reject(failure) },
    });

    expect(await analyseCustomer(app, customer.id)).toEqual({
      kind: 'error',
      code: 'AI_RATE_LIMITED',
      httpStatus: 429,
      serverMessage: 'slow down',
    });
  });

  it('runs with the call taken at the click, whatever Settings say by then (DR5-31)', async () => {
    const { app, customer, rows } = await withCustomer();
    const complete = vi.fn(createMockAdapter().complete);
    const call = { ...app.ai.call(), adapter: { complete } };

    expect(await analyseCustomer(app, customer.id, undefined, call)).toEqual({
      kind: 'saved',
      status: 'ACCEPTED',
    });
    expect(complete).toHaveBeenCalledOnce();
    expect(rows()).toHaveLength(1);
  });

  it('Hủy gives cancelled at once, keeps every AI button off until the adapter answers, saves nothing', async () => {
    const held = heldAdapter();
    const { app, customer, rows, ai } = await withCustomer({
      reportError: vi.fn(),
      adapter: held.adapter,
    });
    const abort = new AbortController();

    const running = analyseCustomer(app, customer.id, abort.signal);
    expect(ai.runner.busy).toBe(true);
    abort.abort();

    expect(await running).toEqual({ kind: 'cancelled' });
    // "Đang hủy…": the request in Rust runs on, so a second one is refused meanwhile (P5).
    expect(ai.runner.busy).toBe(true);
    expect(await analyseCustomer(app, customer.id)).toEqual({ kind: 'error', code: 'AI_BUSY' });

    held.held[0]!.answer({ content: '{}', promptTokens: 0, completionTokens: 0 });
    await vi.waitFor(() => expect(ai.runner.busy).toBe(false));
    expect(rows()).toEqual([]);
  });

  it('ties the result to the version taken on click, so a KYC change meanwhile leaves it STALE', async () => {
    const held = heldAdapter();
    const { app, customer, confirm, rows } = await withCustomer({
      reportError: vi.fn(),
      adapter: held.adapter,
    });

    const running = analyseCustomer(app, customer.id);
    confirm('occupation', 'Giám đốc');
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()[0]).toMatchObject({ state: 'STALE', reminder: { material: false } });
  });

  it('discards the result, without reporting a bug, when the customer is deleted while it runs', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, rows, ai } = await withCustomer({ reportError, adapter: held.adapter });

    const running = analyseCustomer(app, customer.id);
    app.run((d) => softDeleteCustomer(d, customer.id));
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
    app.run((d) => restoreCustomer(d, customer.id));
    expect(rows()).toEqual([]);
    expect(ai.runner.busy).toBe(false);
  });

  it('discards the result when the data is replaced by Nạp lại while it runs', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, ai } = await withCustomer({ reportError, adapter: held.adapter });

    const running = analyseCustomer(app, customer.id);
    await app.reloadDemoData();
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
    expect(ai.runner.busy).toBe(false);
  });

  it('discards the result when a backup of the same data is imported while it runs, its IDs alike (DR5-36)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, rows, ai } = await withCustomer({ reportError, adapter: held.adapter });
    const backup = await app.exportBackup();

    const running = analyseCustomer(app, customer.id);
    await app.importBackup(await app.readBackup(backup.text));
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
    expect(rows()).toEqual([]);
    expect(ai.runner.busy).toBe(false);
  });

  it('never saves a row citing F5 into a restored backup that has only F1–F4 (CX-F1)', async () => {
    const held = heldAdapter();
    const { app, customer, confirm, rows } = await withCustomer({
      reportError: vi.fn(),
      adapter: held.adapter,
    });
    const backup = await app.exportBackup();
    // The same value confirmed again: F4 superseded by F5, the KYC version unchanged.
    confirm('occupation', 'Bác sĩ');

    const running = analyseCustomer(app, customer.id);
    await app.importBackup(await app.readBackup(backup.text));
    expect(held.held[0]!.request.messages.at(-1)!.content).toContain('F5');
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(rows()).toEqual([]);
  });

  it('saves the result as usual when replacing the data fails while it runs', async () => {
    const held = heldAdapter();
    const storage: StoragePort = {
      load: () => Promise.resolve(undefined),
      save: () => Promise.resolve(),
      backup: () => Promise.reject(new Error('disk full')),
      writeExport: (name) => Promise.resolve(name),
      latestBackup: () => Promise.resolve(undefined),
      openFolder: () => Promise.resolve(),
      dataFolder: () => Promise.resolve('C:\\P2C\\Project2C-data'),
    };
    const { app, customer, rows } = await withCustomer(
      { reportError: vi.fn(), adapter: held.adapter },
      storage,
    );
    const backup = await app.exportBackup();

    const running = analyseCustomer(app, customer.id);
    await expect(app.importBackup(await app.readBackup(backup.text))).rejects.toThrow('disk full');
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()).toMatchObject([{ state: 'CURRENT' }]);
  });

  it('discards the result, without reporting a bug, when it comes while the data is being replaced (S2-3)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { storage, release } = heldBackupStorage();
    const { app, customer, rows, ai } = await withCustomer(
      { reportError, adapter: held.adapter },
      storage,
    );

    const running = analyseCustomer(app, customer.id);
    const reloading = app.reloadDemoData();
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
    expect(rows()).toEqual([]);
    expect(ai.runner.busy).toBe(false);
    release();
    await reloading;
  });

  it.each(['AI_RATE_LIMITED', 'AI_TIMEOUT'] as const)(
    'discards %s, without reporting it, when it comes while the data is being replaced (S2-3)',
    async (code) => {
      const reportError = vi.fn();
      const held = heldAdapter();
      const { storage, release } = heldBackupStorage();
      const { app, customer } = await withCustomer({ reportError, adapter: held.adapter }, storage);

      const running = analyseCustomer(app, customer.id);
      const reloading = app.reloadDemoData();
      await held.failWith(new AiError(code));

      expect(await running).toEqual({ kind: 'discarded' });
      expect(reportError).not.toHaveBeenCalled();
      release();
      await reloading;
    },
  );

  it('saves the result that comes while Thiết lập lại waits, once Quay về gives the data back (review of PR 1889)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, rows } = await withCustomer({ reportError, adapter: held.adapter });

    const running = analyseCustomer(app, customer.id);
    const startOver = await app.startOver();
    await held.answerWithMock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(rows()).toEqual([]);
    startOver.back();

    expect(await running).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()).toMatchObject([{ state: 'CURRENT' }]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('waits for a second Thiết lập lại started in the same task after Quay về, saving once it too goes back (review of PR 1953)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, rows } = await withCustomer({ reportError, adapter: held.adapter });

    const running = analyseCustomer(app, customer.id);
    const first = await app.startOver();
    await held.answerWithMock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    first.back();
    const second = await app.startOver();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(rows()).toEqual([]);
    second.back();

    expect(await running).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()).toMatchObject([{ state: 'CURRENT' }]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('saves before a second Thiết lập lại that starts a microtask after Quay về, never failing with DATA_REPLACING', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, rows } = await withCustomer({ reportError, adapter: held.adapter });

    const running = analyseCustomer(app, customer.id);
    const first = await app.startOver();
    await held.answerWithMock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    first.back();
    await Promise.resolve();
    const second = await app.startOver();
    second.back();

    expect(await running).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()).toMatchObject([{ state: 'CURRENT' }]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('discards the result that comes while Thiết lập lại waits, once Bắt đầu replaced the data, even by a backup of it (DR5-36)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer, rows } = await withCustomer({ reportError, adapter: held.adapter });
    const text = (await app.exportBackup()).text;

    const running = analyseCustomer(app, customer.id);
    const startOver = await app.startOver();
    await held.answerWithMock();
    await startOver.setup.finish({
      language: 'vi',
      currency: 'VND',
      source: { kind: 'backup', text },
    });

    expect(await running).toEqual({ kind: 'discarded' });
    expect(rows()).toEqual([]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('discards an AI error that comes once the data was replaced, as the extraction does', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app, customer } = await withCustomer({ reportError, adapter: held.adapter });

    const running = analyseCustomer(app, customer.id);
    await app.reloadDemoData();
    await held.failWith(new AiError('AI_HTTP', { httpStatus: 502 }));

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
  });

  it('discards Hủy while the data is being replaced, as the extraction does', async () => {
    const held = heldAdapter();
    const { storage, release } = heldBackupStorage();
    const { app, customer } = await withCustomer(
      { reportError: vi.fn(), adapter: held.adapter },
      storage,
    );
    const abort = new AbortController();

    const running = analyseCustomer(app, customer.id, abort.signal);
    const reloading = app.reloadDemoData();
    abort.abort();

    expect(await running).toEqual({ kind: 'discarded' });
    release();
    await reloading;
    await held.answerWithMock();
  });

  it('turns a bug into a failure the panel can show, and reports it', async () => {
    const reportError = vi.fn();
    const bug = new TypeError('boom');
    const { app, customer, rows, ai } = await withCustomer({
      reportError,
      adapter: { complete: () => Promise.reject(bug) },
    });

    expect(await analyseCustomer(app, customer.id)).toEqual({ kind: 'failed' });
    expect(reportError).toHaveBeenCalledWith(bug);
    expect(ai.runner.busy).toBe(false);
    expect(rows()).toEqual([]);
  });

  it('logs what it cannot give back to a screen when no reporter is passed', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const bug = new Error('boom');
    createAppAi(memoryStore()).reportError(bug);
    expect(log).toHaveBeenCalledWith(bug);
    log.mockRestore();
  });

  it('keeps a run in the app jobs, so the profile shown again finds it (review of PR 439)', async () => {
    const held = heldAdapter();
    const { app, customer, ai } = await withCustomer({
      reportError: vi.fn(),
      adapter: held.adapter,
    });

    const done = ai.jobs.start(`analysis:${customer.id}`, (signal) =>
      analyseCustomer(app, customer.id, signal),
    );

    expect(ai.jobs.get(`analysis:${customer.id}`)).toMatchObject({ cancelled: false });
    await held.answerWithMock();
    expect(await done).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(ai.jobs.get(`analysis:${customer.id}`)).toBeUndefined();
  });

  it.each([
    ['Nạp lại', (app: AppData) => app.reloadDemoData()],
    [
      'an import of a backup of the same data, its IDs alike',
      async (app: AppData) => {
        const backup = await app.exportBackup();
        await app.importBackup(await app.readBackup(backup.text));
      },
    ],
  ])(
    'keeps the error of a run for the profile shown again, but not once the data is replaced by %s (DR6-144)',
    async (_, replace) => {
      const held = heldAdapter();
      const { app, customer, ai } = await withCustomer({
        reportError: vi.fn(),
        adapter: held.adapter,
      });
      const key = `analysis:${customer.id}`;
      // As `useAiJob` starts it, the profile left while it runs.
      const done = ai.jobs.start(
        key,
        (signal) => analyseCustomer(app, customer.id, signal),
        undefined,
        keptFailures(app),
      );
      await held.failWith(new AiError('AI_TIMEOUT'));
      expect(await done).toEqual({ kind: 'error', code: 'AI_TIMEOUT' });
      expect(ai.jobs.kept(key)).toEqual({ kind: 'error', code: 'AI_TIMEOUT' });

      await replace(app);
      expect(ai.jobs.kept(key)).toBeUndefined();
    },
  );

  it('keeps for the screen shown again only a failure, nothing saved (T-297)', () => {
    const { keeps } = keptFailures({ generation: () => 0 });
    const outcomes = [
      { kind: 'error', code: 'AI_TIMEOUT' },
      { kind: 'failed' },
      { kind: 'invalid' },
      { kind: 'saved', status: 'REJECTED' },
      { kind: 'blocked', state: 'KYC_INSUFFICIENT' },
      { kind: 'cancelled' },
      { kind: 'discarded' },
      { kind: 'facts', facts: [] },
    ] as const;
    expect(outcomes.map(keeps)).toEqual([true, true, true, false, false, false, false, false]);
  });
});

describe('extractFromNote (spec Phase 5 §8)', () => {
  const NOTE = 'Hai vợ chồng đã kết hôn 10 năm, có 2 con đang học cấp 1.';
  /** An `AppAi` of its own, with no data to replace. */
  const alone = (ai: AppAi) => ({
    ai,
    generation: () => 0,
    replacing: () => false,
    startingOver: () => undefined,
  });

  it('gives the proposals of the Mock and saves nothing', async () => {
    const { app } = await withCustomer();
    const revision = app.revision();

    expect(await extractFromNote(app, NOTE)).toEqual({
      kind: 'facts',
      facts: [
        { field: 'maritalStatus', value: 'Đã kết hôn', quote: 'kết hôn' },
        { field: 'childrenCount', value: 2, quote: '2 con' },
      ],
    });
    expect(app.revision()).toBe(revision);
    expect(app.ai.runner.busy).toBe(false);
  });

  it('sends the note as written, with the trường it may propose (§6.1)', async () => {
    const complete = vi.fn(() =>
      Promise.resolve({ content: '{"facts":[]}', promptTokens: 1, completionTokens: 1 }),
    );
    const ai = createAppAi(memoryStore(), { adapter: { complete } });

    expect(await extractFromNote(alone(ai), NOTE)).toEqual({ kind: 'facts', facts: [] });
    const [request] = complete.mock.calls[0] as unknown as [AiCompleteRequest];
    const input = JSON.parse(request.messages.find((m) => m.role === 'user')!.content) as {
      note: string;
    };
    expect(input.note).toBe(NOTE);
  });

  it('says the answer cannot be read when V1 fails twice (§8 item 5)', async () => {
    const complete = () =>
      Promise.resolve({ content: 'không có JSON', promptTokens: 1, completionTokens: 1 });
    const ai = createAppAi(memoryStore(), { adapter: { complete } });

    expect(await extractFromNote(alone(ai), NOTE)).toEqual({ kind: 'invalid' });
  });

  it('gives the §5.3 error of the adapter', async () => {
    const ai = createAppAi(memoryStore(), {
      adapter: { complete: () => Promise.reject(new AiError('AI_NO_KEY')) },
    });

    expect(await extractFromNote(alone(ai), NOTE)).toEqual({ kind: 'error', code: 'AI_NO_KEY' });
  });

  it('keeps the HTTP status and the server message of a failed call (DR5-30)', async () => {
    const failure = new AiError('AI_HTTP', { httpStatus: 502, serverMessage: 'Bad gateway' });
    const ai = createAppAi(memoryStore(), { adapter: { complete: () => Promise.reject(failure) } });

    expect(await extractFromNote(alone(ai), NOTE)).toEqual({
      kind: 'error',
      code: 'AI_HTTP',
      httpStatus: 502,
      serverMessage: 'Bad gateway',
    });
  });

  it('runs with the call taken at the click, whatever Settings say by then (DR5-31)', async () => {
    const complete = vi.fn(() =>
      Promise.resolve({ content: '{"facts":[]}', promptTokens: 1, completionTokens: 1 }),
    );
    const ai = createAppAi(memoryStore());
    const call = { ...ai.call(), adapter: { complete } };

    expect(await extractFromNote(alone(ai), NOTE, undefined, call)).toEqual({
      kind: 'facts',
      facts: [],
    });
    expect(complete).toHaveBeenCalledOnce();
  });

  it('gives cancelled on Hủy, the runner busy until the adapter answers (P5)', async () => {
    const held = heldAdapter();
    const ai = createAppAi(memoryStore(), { adapter: held.adapter });
    const abort = new AbortController();

    const running = extractFromNote(alone(ai), NOTE, abort.signal);
    abort.abort();

    expect(await running).toEqual({ kind: 'cancelled' });
    expect(ai.runner.busy).toBe(true);
    await held.answerWithMock();
    await vi.waitFor(() => expect(ai.runner.busy).toBe(false));
  });

  it('discards the proposals when the data is replaced by Nạp lại while it runs (R2-07)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { app } = await withCustomer({ reportError, adapter: held.adapter });

    const running = extractFromNote(app, NOTE);
    await app.reloadDemoData();
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
    expect(app.ai.runner.busy).toBe(false);
  });

  it('discards the proposals when a backup of the same data is imported while it runs (R2-07)', async () => {
    const held = heldAdapter();
    const { app } = await withCustomer({ reportError: vi.fn(), adapter: held.adapter });
    const backup = await app.exportBackup();

    const running = extractFromNote(app, NOTE);
    await app.importBackup(await app.readBackup(backup.text));
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
  });

  it('discards the proposals when they come while the data is being replaced (S2-3)', async () => {
    const reportError = vi.fn();
    const held = heldAdapter();
    const { storage, release } = heldBackupStorage();
    const { app } = await withCustomer({ reportError, adapter: held.adapter }, storage);

    const running = extractFromNote(app, NOTE);
    const reloading = app.reloadDemoData();
    await held.answerWithMock();

    expect(await running).toEqual({ kind: 'discarded' });
    expect(reportError).not.toHaveBeenCalled();
    release();
    await reloading;
  });

  it('gives the proposals that come while Thiết lập lại waits, once Quay về gives the data back (review of PR 1889)', async () => {
    const held = heldAdapter();
    const { app } = await withCustomer({ reportError: vi.fn(), adapter: held.adapter });

    const running = extractFromNote(app, NOTE);
    const startOver = await app.startOver();
    await held.answerWithMock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    startOver.back();

    expect(await running).toMatchObject({ kind: 'facts', facts: expect.any(Array) });
  });

  it('waits for a second Thiết lập lại started in the same task after Quay về (review of PR 1953)', async () => {
    const held = heldAdapter();
    const { app } = await withCustomer({ reportError: vi.fn(), adapter: held.adapter });

    const running = extractFromNote(app, NOTE);
    const first = await app.startOver();
    await held.answerWithMock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    first.back();
    const second = await app.startOver();
    second.back();

    expect(await running).toMatchObject({ kind: 'facts', facts: expect.any(Array) });
  });

  it('settles before a second Thiết lập lại that starts a microtask after Quay về', async () => {
    const held = heldAdapter();
    const { app } = await withCustomer({ reportError: vi.fn(), adapter: held.adapter });

    const running = extractFromNote(app, NOTE);
    const first = await app.startOver();
    await held.answerWithMock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    first.back();
    await Promise.resolve();
    const beforeSecond = Promise.race([running, Promise.resolve('pending')]);
    const second = await app.startOver();
    second.back();

    expect(await beforeSecond).toMatchObject({ kind: 'facts', facts: expect.any(Array) });
  });

  it('turns a bug into a failure the note can show, and reports it', async () => {
    const reportError = vi.fn();
    const bug = new TypeError('boom');
    const ai = createAppAi(memoryStore(), {
      reportError,
      adapter: { complete: () => Promise.reject(bug) },
    });

    expect(await extractFromNote(alone(ai), NOTE)).toEqual({ kind: 'failed' });
    expect(reportError).toHaveBeenCalledWith(bug);
  });
});

/** A clipboard and a browser that record what they get. */
function recordingWeb(copies = true, opens = true) {
  const copied: string[] = [];
  let opened = 0;
  const web: WebTools = {
    copy: (text) => {
      copied.push(text);
      return Promise.resolve(copies);
    },
    openChatGpt: () => {
      opened += 1;
      return Promise.resolve(opens);
    },
  };
  return { web, copied, opened: () => opened };
}

/** What the Mock answers to the session's input: an answer that passes, as ChatGPT pastes it. */
async function goodAnswer(session: WebSession) {
  const { content } = await createMockAdapter().complete({
    sessionId: 's-1',
    model: 'glm-5.3',
    reasoning: null,
    messages: [{ role: 'user', content: JSON.stringify(session.input) }],
    maxTokens: 1,
  });
  return `Đây là kết quả:\n\`\`\`json\n${content}\n\`\`\``;
}

describe('ChatGPT web in the app (spec Phase 5 §3.1)', () => {
  async function started(
    options: { copies?: boolean; opens?: boolean; storage?: StoragePort } = {},
  ) {
    const recording = recordingWeb(options.copies, options.opens);
    const setup = await withCustomer({ reportError: vi.fn(), web: recording.web }, options.storage);
    const outcome = await startChatGptWeb(setup.app, setup.customer.id);
    if (outcome.kind !== 'session') throw new Error(`no session: ${outcome.kind}`);
    const web = { session: outcome.session, generation: outcome.generation };
    return { ...setup, ...recording, outcome, web, session: outcome.session };
  }

  it('copies the web@1 message, opens chatgpt.com, holds no AI request and saves nothing', async () => {
    const { outcome, copied, opened, ai, rows, app, customer } = await started();

    // Tied to the data and the KYC version it was taken from (DR6-15, mockup 4e).
    const version = listKycVersions(app.db(), customer.id).at(-1)!;
    expect(outcome).toMatchObject({
      copied: true,
      opened: true,
      generation: app.generation(),
      kycVersion: version.seq,
    });
    expect(outcome.session.kycVersionId).toBe(version.id);
    expect(outcome.takenAt).toBeInstanceOf(Date);
    expect(copied).toEqual([outcome.message]);
    expect(outcome.message).toMatch(/^Tin nhắn này có hai phần/);
    expect(outcome.message).toContain('"mode":"discovery"');
    expect(opened()).toBe(1);
    expect(outcome.session.input.mode).toBe('discovery');
    expect(ai.runner.busy).toBe(false);
    expect(rows()).toEqual([]);
    // An AI request still runs meanwhile (§3.1 item 5).
    expect(await analyseCustomer(app, customer.id)).toEqual({ kind: 'saved', status: 'ACCEPTED' });
  });

  it('keeps the session when the copy or the browser fails, and says which', async () => {
    expect((await started({ copies: false })).outcome).toMatchObject({
      copied: false,
      opened: true,
    });
    expect((await started({ opens: false })).outcome).toMatchObject({
      copied: true,
      opened: false,
    });
  });

  it('copies and opens nothing when the gate lets no AI through', async () => {
    const recording = recordingWeb();
    const { app, customer, confirm } = await withCustomer({ web: recording.web });
    confirm('childrenCount', '3', true);

    expect(await startChatGptWeb(app, customer.id)).toEqual({
      kind: 'blocked',
      state: 'CONFLICT_RESOLUTION',
    });
    expect(recording.copied).toEqual([]);
    expect(recording.opened()).toBe(0);
  });

  it('saves a pasted answer that passes as CHATGPT_WEB, with no model, reasoning or tokens', async () => {
    const { app, web, session, rows } = await started();

    expect(saveChatGptAnswer(app, web, await goodAnswer(session))).toEqual({
      kind: 'saved',
      status: 'ACCEPTED',
    });
    expect(rows()).toMatchObject([
      {
        state: 'CURRENT',
        provider: 'CHATGPT_WEB',
        model: null,
        reasoning: null,
        promptTokens: null,
        promptVersion: `${PROMPT_VERSIONS.discovery}+${WEB_WRAPPER.version}`,
        attempts: 1,
      },
    ]);
  });

  it('gives the issues and the retry message on a first wrong paste, then saves the second', async () => {
    const { app, web, session, rows } = await started();

    const retry = saveChatGptAnswer(app, web, 'Xin lỗi, tôi không chắc.');
    if (retry.kind !== 'retry') throw new Error(retry.kind);
    expect(retry.issues).toMatchObject([{ code: 'V1', path: '$' }]);
    expect(retry.retryMessage).toContain('- V1 tại $');
    expect(rows()).toEqual([]);

    expect(
      saveChatGptAnswer(app, { ...web, session: retry.session }, await goodAnswer(session)),
    ).toEqual({
      kind: 'saved',
      status: 'ACCEPTED',
    });
    expect(rows()).toMatchObject([{ status: 'ACCEPTED', attempts: 2 }]);
  });

  it('saves REJECTED with the last paste after two wrong ones', async () => {
    const { app, web, rows } = await started();

    const retry = saveChatGptAnswer(app, web, 'Lần 1');
    if (retry.kind !== 'retry') throw new Error(retry.kind);
    expect(saveChatGptAnswer(app, { ...web, session: retry.session }, 'Lần 2')).toEqual({
      kind: 'saved',
      status: 'REJECTED',
    });
    expect(rows()).toMatchObject([
      { state: 'REJECTED', provider: 'CHATGPT_WEB', attempts: 2, rawOutput: 'Lần 2' },
    ]);
  });

  it('counts no attempt for a blank paste or one over 20 000 characters', async () => {
    const { app, web, rows } = await started();

    expect(saveChatGptAnswer(app, web, ' \n ')).toEqual({ kind: 'unusable', reason: 'EMPTY' });
    expect(saveChatGptAnswer(app, web, 'x'.repeat(20_001))).toEqual({
      kind: 'unusable',
      reason: 'TOO_LONG',
    });
    expect(rows()).toEqual([]);
  });

  it('ties the result to the version taken on click, so a KYC change meanwhile leaves it STALE', async () => {
    const { app, web, session, rows, confirm } = await started();
    confirm('occupation', 'Giám đốc');

    saveChatGptAnswer(app, web, await goodAnswer(session));
    expect(rows()[0]).toMatchObject({ state: 'STALE', provider: 'CHATGPT_WEB' });
  });

  it('discards the answer, without reporting a bug, once the customer is deleted', async () => {
    const { app, web, session, rows, customer } = await started();
    app.run((d) => softDeleteCustomer(d, customer.id));

    expect(saveChatGptAnswer(app, web, await goodAnswer(session))).toEqual({
      kind: 'discarded',
    });
    expect(app.ai.reportError).not.toHaveBeenCalled();
    app.run((d) => restoreCustomer(d, customer.id));
    expect(rows()).toEqual([]);
  });

  const storedRows = (app: AppData) =>
    app.db().sqlite.exec('SELECT COUNT(*) FROM ai_analyses')[0]!.values[0]![0];

  it.each([
    ['Nạp lại', (app: AppData) => app.reloadDemoData()],
    [
      'an import of a backup of the same data, its IDs alike',
      async (app: AppData) => {
        const backup = await app.exportBackup();
        await app.importBackup(await app.readBackup(backup.text));
      },
    ],
  ])(
    'discards the answer once the data is replaced by %s while the session is open (DR6-15)',
    async (_, replace) => {
      const { app, web, session } = await started();
      const answer = await goodAnswer(session);

      await replace(app);
      expect(saveChatGptAnswer(app, web, answer)).toEqual({ kind: 'discarded' });
      expect(app.ai.reportError).not.toHaveBeenCalled();
      expect(storedRows(app)).toBe(0);
    },
  );

  it.each(['copies the message', 'opens chatgpt.com'])(
    'discards the session when the data is replaced while it %s: nothing opened after, no message left to copy (DR6-15)',
    async (step) => {
      // The copy fails, so a session would leave the message of the old data to copy by hand (4f).
      let done!: (worked: boolean) => void;
      const held = () => new Promise<boolean>((resolve) => (done = resolve));
      const openChatGpt = vi.fn(step === 'opens chatgpt.com' ? held : () => Promise.resolve(true));
      const web: WebTools = {
        copy: step === 'copies the message' ? held : () => Promise.resolve(false),
        openChatGpt,
      };
      const { app, customer } = await withCustomer({ reportError: vi.fn(), web });

      const starting = startChatGptWeb(app, customer.id);
      // The same data, its IDs alike: only the generation tells it apart.
      const backup = await app.exportBackup();
      await app.importBackup(await app.readBackup(backup.text));
      done(true);

      expect(await starting).toEqual({ kind: 'discarded' });
      expect(openChatGpt).toHaveBeenCalledTimes(step === 'opens chatgpt.com' ? 1 : 0);
      expect(app.ai.reportError).not.toHaveBeenCalled();
    },
  );

  it('opens a session while the data is still being replaced: the replace may fail, the data then the same (S2-4)', async () => {
    const { storage, fail } = heldBackupStorage();
    const { app, customer, rows } = await withCustomer(
      { reportError: vi.fn(), web: recordingWeb().web },
      storage,
    );
    const reloading = app.reloadDemoData();

    const outcome = await startChatGptWeb(app, customer.id);
    if (outcome.kind !== 'session') throw new Error(`no session: ${outcome.kind}`);
    expect(outcome).toMatchObject({ copied: true, opened: true });

    fail();
    await expect(reloading).rejects.toThrow('disk full');
    const answer = await goodAnswer(outcome.session);
    expect(saveChatGptAnswer(app, outcome, answer)).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()).toMatchObject([{ provider: 'CHATGPT_WEB' }]);
  });

  it('refuses Kiểm tra và lưu while the data is being replaced, saving nothing and reporting no bug (S2-2)', async () => {
    const { storage, fail } = heldBackupStorage();
    const { app, web, session, rows } = await started({ storage });
    const answer = await goodAnswer(session);
    const generation = app.generation();

    const reloading = app.reloadDemoData();
    expect(saveChatGptAnswer(app, web, answer)).toEqual({ kind: 'replacing' });
    expect(app.ai.reportError).not.toHaveBeenCalled();

    // The replace fails: the same data, so the same session saves as usual (S2-4).
    fail();
    await expect(reloading).rejects.toThrow('disk full');
    expect(app.generation()).toBe(generation);
    expect(rows()).toEqual([]);
    expect(saveChatGptAnswer(app, web, answer)).toEqual({ kind: 'saved', status: 'ACCEPTED' });
    expect(rows()).toMatchObject([{ provider: 'CHATGPT_WEB', attempts: 1 }]);
  });

  it('turns a bug into a failure the panel can show, and reports it', async () => {
    const { app, web, session } = await started();
    const done = { content: '', parsed: null, issues: [] };
    // A session already over: `checkWebAnswer` throws.
    const over = { ...session, attempts: [done, done] };

    expect(saveChatGptAnswer(app, { ...web, session: over }, 'x')).toEqual({ kind: 'failed' });
    expect(app.ai.reportError).toHaveBeenCalledOnce();
  });

  it('copies and opens through the webview in web mode (§3.1 item 8)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const open = vi.fn();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    vi.stubGlobal('window', { open });
    try {
      const { web } = createAppAi(memoryStore());
      expect(await web.copy('tin nhắn')).toBe(true);
      expect(writeText).toHaveBeenCalledWith('tin nhắn');
      expect(await web.openChatGpt()).toBe(true);
      expect(open).toHaveBeenCalledWith(CHATGPT_URL, '_blank', 'noopener');
      expect(CHATGPT_URL).toBe('https://chatgpt.com/');

      writeText.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
      expect(await web.copy('tin nhắn')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('opens chatgpt.com through Rust in the exe', async () => {
    const openChatGpt = vi.fn().mockResolvedValue(false);
    const opencode = { openChatGpt } as unknown as OpenCodeClient;
    const { web } = createAppAi(memoryStore(), { opencode });
    expect(await web.openChatGpt()).toBe(false);
    expect(openChatGpt).toHaveBeenCalledOnce();
  });
});

// A8f (T-677; English G5 §1.1, §1.2): the language of the interface and the currency of the data go
// with a request from its click to the row it saves.
describe('the language of an AI request', () => {
  afterEach(() => setDataCurrency('VND', 'vi'));

  /** The app in `language` on data in `currency`; the Mock answers and each request is kept. */
  async function inLanguage(language: Language, currency: CurrencyCode = 'VND') {
    setDataCurrency(currency, language);
    const mock = createMockAdapter();
    const complete = vi.fn((request: AiCompleteRequest) => mock.complete(request));
    const recording = recordingWeb();
    const options = { reportError: vi.fn(), adapter: { complete }, web: recording.web };
    const setup = await withCustomer(options, undefined, currency);
    /** The prompt and the input of the request made last. */
    const sent = () => {
      const [system, user] = complete.mock.lastCall![0].messages;
      const input = JSON.parse(user!.content) as WebSession['input'];
      return { prompt: system!.content, input };
    };
    return { ...setup, ...recording, complete, sent };
  }

  /** The first line of the prompts and of the ChatGPT web message, and what is sent, by language. */
  const SAYS = {
    vi: {
      analysis: /^Bạn là trợ lý phân tích hồ sơ KYC/,
      extraction: /^Bạn giúp RM/,
      web: /^Tin nhắn này có hai phần/,
      facts: [
        ['Danh tính / tuổi', 'Tuổi', '42'],
        ['Gia đình', 'Tình trạng hôn nhân', 'Đã kết hôn'],
        ['Gia đình', 'Số con', '2'],
        ['Nghề nghiệp / nguồn thu', 'Nghề nghiệp', 'Bác sĩ'],
      ],
      field: 'Tình trạng hôn nhân',
      version: 'discovery@7',
      webVersion: 'discovery@7+web@1',
    },
    en: {
      analysis: /^You are an assistant that analyses KYC profiles/,
      extraction: /^You help an RM/,
      web: /^This message has two parts/,
      // The values as the RM typed them, whatever the language.
      facts: [
        ['Identity / age', 'Age', '42'],
        ['Family', 'Marital status', 'Đã kết hôn'],
        ['Family', 'Number of children', '2'],
        ['Occupation / income', 'Occupation', 'Bác sĩ'],
      ],
      field: 'Marital status',
      version: 'discovery-en@1',
      webVersion: 'discovery-en@1+web-en@1',
    },
  } as const;

  describe.each([
    ['vi', 'VND', undefined],
    ['en', 'VND', 'VND'],
    ['en', 'USD', 'USD'],
  ] as const)('in %s on data in %s', (language, currency, named) => {
    const says = SAYS[language];
    const facts = says.facts.map(([category, field, value]) => ({ category, field, value }));

    it('is that of Phân tích: its prompt, its labels, the currency it names, its version', async () => {
      const { app, customer, rows, sent } = await inLanguage(language, currency);

      expect(await analyseCustomer(app, customer.id)).toEqual({
        kind: 'saved',
        status: 'ACCEPTED',
      });

      expect(sent().prompt).toMatch(says.analysis);
      expect(sent().input).toMatchObject({ facts });
      expect(sent().input.currency).toBe(named);
      expect(rows()).toMatchObject([{ promptVersion: says.version, input: sent().input }]);
    });

    it('is that of ChatGPT web, from the message to the row', async () => {
      const { app, customer, rows, copied } = await inLanguage(language, currency);

      const web = await startChatGptWeb(app, customer.id);
      if (web.kind !== 'session') throw new Error(`no session: ${web.kind}`);
      expect(copied).toEqual([web.message]);
      expect(web.message).toMatch(says.web);
      expect(web.session.input).toMatchObject({ facts });
      expect(web.session.input.currency).toBe(named);

      saveChatGptAnswer(app, web, await goodAnswer(web.session));
      expect(rows()).toMatchObject([{ status: 'ACCEPTED', promptVersion: says.webVersion }]);
    });

    it('is that of AI trích xuất, whose values stay in the language of the note', async () => {
      const { app, sent } = await inLanguage(language, currency);

      expect(await extractFromNote(app, 'KH đã kết hôn, có 2 con.')).toMatchObject({
        facts: [{ value: 'Đã kết hôn' }, { value: 2 }],
      });
      expect(sent().prompt).toMatch(says.extraction);
      expect(sent().input).toHaveProperty(
        'fields',
        expect.arrayContaining([{ field: 'maritalStatus', label: says.field, type: 'text' }]),
      );
      expect(await extractFromNote(app, 'The customer is married, has 2 children.')).toMatchObject({
        facts: [{ value: 'Married' }, { value: 2 }],
      });
    });
  });

  // Read once: the app changes language by a reload, which ends every request (ADR-0018 §1), so
  // only a request that read it again later could mix two.
  it('stays that of the click through the retry, whatever the app shows by then', async () => {
    const { app, customer, rows, complete } = await inLanguage('en');
    const bad = { content: 'no JSON', promptTokens: 0, completionTokens: 0 };
    complete.mockImplementation(() => {
      setDataCurrency('VND', 'vi');
      return Promise.resolve(bad);
    });
    const retried = () => complete.mock.lastCall![0].messages.at(-1)!.content;

    await analyseCustomer(app, customer.id);
    expect(retried()).toMatch(/^The last result did not pass .+\n- V1 at \$: no JSON block\n/);
    expect(rows()).toMatchObject([{ status: 'REJECTED', promptVersion: 'discovery-en@1' }]);

    setDataCurrency('VND', 'en');
    expect(await extractFromNote(app, 'The customer is married.')).toEqual({ kind: 'invalid' });
    expect(retried()).toMatch(/^The last result did not pass .+\n- V1 at \$: no JSON block\n/);
  });

  it('stays that of the click through a ChatGPT web session, whatever the app shows by then', async () => {
    const { app, customer, rows } = await inLanguage('en');
    const web = await startChatGptWeb(app, customer.id);
    if (web.kind !== 'session') throw new Error(`no session: ${web.kind}`);
    setDataCurrency('VND', 'vi');

    const retry = saveChatGptAnswer(app, web, 'Not sure.');
    if (retry.kind !== 'retry') throw new Error(retry.kind);
    expect(retry.issues).toEqual([{ code: 'V1', path: '$', detail: 'no JSON block' }]);
    expect(retry.retryMessage).toMatch(/^The last result did not pass/);
    saveChatGptAnswer(app, { ...web, session: retry.session }, await goodAnswer(web.session));
    expect(rows()).toMatchObject([
      { status: 'ACCEPTED', attempts: 2, promptVersion: 'discovery-en@1+web-en@1' },
    ]);
  });

  // §1.2: an analysis is read as it was written; only the KYC makes it STALE.
  it.each([
    ['vi', 'en', 'discovery@7', 'Khách hàng sẵn lòng chia sẻ về gia đình'],
    ['en', 'vi', 'discovery-en@1', 'The customer may be open to talking about the family'],
  ] as const)(
    'leaves an analysis in %s as it was written once the app is in %s: CURRENT, its codes and evidence right',
    async (before, after, version, text) => {
      const { app, customer, rows } = await inLanguage(before);
      await analyseCustomer(app, customer.id);
      const read = () => {
        const { facts } = getKycProfile(app.db(), customer.id);
        const versions = listKycVersions(app.db(), customer.id);
        return { facts, content: analysisContent(rows()[0]!, versions, facts) };
      };
      const written = read().content;

      setDataCurrency('VND', after);

      expect(rows()).toMatchObject([{ state: 'CURRENT', reminder: null }]);
      const { facts, content } = read();
      expect(content).toEqual(written);
      expect(content.chip.prompt).toBe(version);
      const [first] = content.sections[0]!.groups[0]!.items;
      expect(first).toMatchObject({
        text,
        codes: ['F1', 'F2'],
        evidence: {
          level: 'MEDIUM',
          factCount: 2,
          latestConfirmedDate: calendarDate(2026, 9, 2),
        },
      });
      for (const code of first!.codes) {
        expect(factCodeTarget(facts, code)).toEqual({ kind: 'shown', code });
      }
    },
  );
});

describe('Settings → AI in the app (spec Phase 5 §4.1)', () => {
  const CREDIT: AiSettings = {
    provider: 'OPENCODE_GO',
    opencodePlan: 'CREDIT',
    model: 'glm-5.3',
    reasoning: 'DEFAULT',
  };

  /** Rust's OpenCode commands, answering as the Mock would. */
  function fakeOpenCode() {
    const mock = createMockAdapter();
    const complete = vi.fn((request: AiCompleteRequest) => mock.complete(request));
    const client: OpenCodeClient = {
      keyStatus: vi.fn(() => Promise.resolve(true)),
      setKey: vi.fn(() => Promise.resolve()),
      deleteKey: vi.fn(() => Promise.resolve()),
      adapter: vi.fn(() => ({ complete })),
      openChatGpt: vi.fn(() => Promise.resolve(true)),
    };
    return { client, complete };
  }

  it('starts from the defaults, with nothing to report', async () => {
    const { ai } = await withCustomer();
    expect(ai.stored()).toEqual({ settings: DEFAULT_AI_SETTINGS, problem: null });
  });

  it('saves into the settings row ai, never a key, and the screens re-read', async () => {
    const { app, ai } = await withCustomer({ opencode: fakeOpenCode().client });
    const listener = vi.fn();
    app.subscribe(listener);

    ai.save(CREDIT);

    expect(listener).toHaveBeenCalled();
    expect(JSON.parse(getSetting(app.db(), 'ai')!)).toEqual(CREDIT);
    expect(ai.stored()).toEqual({ settings: CREDIT, problem: null });
    expect(ai.settings()).toEqual(CREDIT);
  });

  it('saves only the four fields, so a key carried by the form never reaches the backup (review of PR 443)', async () => {
    const { app, ai } = await withCustomer({ opencode: fakeOpenCode().client });
    const form = { ...CREDIT, key: 'sk-secret', extra: 1 };

    ai.save(form);

    expect(JSON.parse(getSetting(app.db(), 'ai')!)).toEqual(CREDIT);
  });

  it('calls OpenCode under the saved plan and model, and saves the row under them', async () => {
    const { client, complete } = fakeOpenCode();
    const { app, ai, customer, rows } = await withCustomer({ opencode: client });
    ai.save(CREDIT);

    expect(await analyseCustomer(app, customer.id)).toEqual({ kind: 'saved', status: 'ACCEPTED' });

    expect(client.adapter).toHaveBeenCalledWith('CREDIT');
    expect(complete.mock.calls[0]![0]).toMatchObject({ model: 'glm-5.3', reasoning: null });
    expect(rows()[0]).toMatchObject({ provider: 'OPENCODE_GO', model: 'glm-5.3' });
  });

  it('sends Mặc định for a level saved on a model that does not take reasoning_effort (review of PR 424)', async () => {
    const { client, complete } = fakeOpenCode();
    const { app, ai, customer, rows } = await withCustomer({ opencode: client });
    app.run((d) => putSetting(d, 'ai', { ...CREDIT, model: 'glm-5.3', reasoning: 'HIGH' }));

    expect(ai.settings().reasoning).toBe('DEFAULT');
    await analyseCustomer(app, customer.id);
    expect(complete.mock.calls[0]![0].reasoning).toBeNull();
    expect(rows()[0]).toMatchObject({ model: 'glm-5.3', reasoning: 'DEFAULT' });
  });

  it('sends and records the level saved on a model that takes reasoning_effort (T-179)', async () => {
    const { client, complete } = fakeOpenCode();
    const { app, ai, customer, rows } = await withCustomer({ opencode: client });
    app.run((d) => putSetting(d, 'ai', { ...CREDIT, model: 'kimi-k3', reasoning: 'HIGH' }));

    expect(ai.settings().reasoning).toBe('HIGH');
    await analyseCustomer(app, customer.id);
    expect(complete.mock.calls[0]![0].reasoning).toBe('HIGH');
    expect(rows()[0]).toMatchObject({ model: 'kimi-k3', reasoning: 'HIGH' });
  });

  it('runs the Mock in web mode, keeping the saved provider for the exe', async () => {
    const { app, ai, customer, rows } = await withCustomer();
    ai.save(CREDIT);

    expect(ai.opencode).toBeUndefined();
    expect(ai.stored().settings).toEqual(CREDIT);
    expect(ai.settings()).toEqual({ ...CREDIT, provider: 'MOCK' });
    await analyseCustomer(app, customer.id);
    expect(rows()[0]).toMatchObject({ provider: 'MOCK', model: null });
  });

  it('falls back to the defaults, with the reason, on a stored value it cannot read (1g)', async () => {
    const { app, ai } = await withCustomer({ opencode: fakeOpenCode().client });
    app.run((d) => putSetting(d, 'ai', { ...CREDIT, model: 'gpt-6' }));

    expect(ai.stored()).toEqual({
      settings: DEFAULT_AI_SETTINGS,
      problem: { kind: 'model', model: 'gpt-6' },
    });
    expect(ai.call().settings).toEqual(DEFAULT_AI_SETTINGS);
  });

  it('reads the settings of the data in use, which Nạp lại carries over (DR5-50)', async () => {
    const { app, ai } = await withCustomer({ opencode: fakeOpenCode().client });
    ai.save(CREDIT);
    await app.reloadDemoData();
    expect(ai.stored().settings).toEqual(CREDIT);
    expect(JSON.parse(getSetting(app.db(), 'ai')!)).toEqual(CREDIT);
  });
});
