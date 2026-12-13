import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  AiError,
  checkConnection,
  type AiOpencodePlan,
  type AiProvider,
  type AiReasoningLevel,
  type AiSettings,
  type ConnectionResult,
} from '@p2c/ai';
import { Button, Choices, Dialog, DialogFocusFallback, SelectField, TextField } from '@p2c/ui';
import { useAppData } from '../data/AppDataContext';
import type { OpenCodeClient } from '../data/ai-tauri';
import { t } from '../i18n';
import { ALERT, BADGE, HEADING, SETTINGS_SECTION } from './classes';
import { errorText } from './ai-error-view';
import {
  checkKey,
  checkNow,
  checkShown,
  modelList,
  modelOptions,
  problemText,
  reasoningOptions,
  takesReasoning,
  type CheckShown,
  type KeyError,
} from './settings-ai-view';

/** A section of Cài đặt → AI: its rows one under the other. */
const AI_SECTION = `${SETTINGS_SECTION} flex flex-col gap-3 text-sm`;

function CardHead({ id, title, meta }: { id: string; title: string; meta?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <h2 id={id} className={HEADING}>
        {title}
      </h2>
      {meta}
    </div>
  );
}

/** A thrown error as a §5.3 message; anything but an `AiError` is a bug: the general one. */
const failureText = (error: unknown) =>
  error instanceof AiError ? errorText(error) : t('aiError.GENERAL');

/** A click on the radio of `value`, the choice already on. */
const again = (target: EventTarget, value: string) =>
  target instanceof HTMLInputElement && target.type === 'radio' && target.value === value;

/**
 * Cài đặt → AI (mockup ai.html 1a–1g, 4a–4c; spec Phase 5 §4, §9.3): provider, gói OpenCode,
 * model and reasoning saved at once into the data, the key kept by Rust, the connection check and
 * what is sent. Web mode has no Rust: OpenCode is off and only the Mock runs (1c).
 */
export function AiSection() {
  const data = useAppData();
  const { ai } = data;
  // Saving goes through `run`, so the stored settings are read again on every change.
  useSyncExternalStore(data.subscribe, data.revision);
  const { settings, problem } = ai.stored();
  const provider = ai.settings().provider;
  const save = (change: Partial<AiSettings>) => ai.save({ ...settings, ...change });
  const chooseAgain = (target: EventTarget) => {
    if (problem && again(target, provider)) save({ provider });
  };
  const opencode = provider === 'OPENCODE_GO';

  return (
    <div className="flex flex-col gap-4">
      {problem && (
        <p role="note" className={`${ALERT} flex flex-col gap-1 border-warn text-sm`}>
          {problemText(problem)}
        </p>
      )}
      <section aria-labelledby="ai-model-title" className={AI_SECTION}>
        <CardHead
          id="ai-model-title"
          title={t('settingsAi.modelTitle')}
          meta={<span className="text-xs text-fg-3">{t('settingsAi.modelMeta')}</span>}
        />
        {/* 1g "Chọn lại để lưu": the choice already on changes no radio, so its click or Space,
            which fires no click there, saves the defaults in use, as Mock in web mode, where
            nothing else can be chosen (review of PR 444); no button of its own. */}
        <div
          onClick={(event) => chooseAgain(event.target)}
          onKeyDown={(event) => event.key === ' ' && chooseAgain(event.target)}
        >
          <Choices<AiProvider>
            label={t('settingsAi.provider')}
            value={provider}
            options={[
              { value: 'MOCK', label: t('settingsAi.provider.MOCK') },
              {
                value: 'OPENCODE_GO',
                label: t('settingsAi.provider.OPENCODE_GO'),
                disabled: !ai.opencode,
              },
            ]}
            onChange={(value) => save({ provider: value })}
            help={
              ai.opencode ? t(`settingsAi.providerHelp.${provider}`) : t('settingsAi.providerWeb')
            }
          />
        </div>
        {opencode && (
          <Choices<AiOpencodePlan>
            label={t('settingsAi.plan')}
            value={settings.opencodePlan}
            options={[
              { value: 'GO', label: t('settingsAi.plan.GO') },
              { value: 'CREDIT', label: t('settingsAi.plan.CREDIT') },
            ]}
            onChange={(value) => save({ opencodePlan: value })}
            help={t('settingsAi.planHelp')}
          />
        )}
        <SelectField
          label={t('settingsAi.model')}
          value={settings.model}
          options={modelOptions()}
          disabled={!opencode}
          onChange={(value) => save({ model: value as AiSettings['model'] })}
          help={
            opencode
              ? t('settingsAi.modelHelp', { models: modelList() })
              : t('settingsAi.modelMock')
          }
        />
        <SelectField
          label={t('settingsAi.reasoning')}
          value={settings.reasoning}
          options={reasoningOptions()}
          disabled={!opencode || !takesReasoning(settings.model)}
          onChange={(value) => save({ reasoning: value as AiReasoningLevel })}
          help={takesReasoning(settings.model) ? undefined : t('settingsAi.reasoningOff')}
        />
      </section>
      {ai.opencode ? (
        // Xóa key takes Xóa key… away with the key: the focus goes back to Lưu key (DR6-83).
        <DialogFocusFallback value={() => document.getElementById(KEY_SAVE)}>
          <KeyCard client={ai.opencode} />
        </DialogFocusFallback>
      ) : (
        <section aria-labelledby="ai-key-title" className={AI_SECTION}>
          <CardHead id="ai-key-title" title={t('settingsAi.keyTitle')} />
          <p className="m-0 text-fg-3">{t('settingsAi.keyWeb')}</p>
        </section>
      )}
      <ConnectionCard mock={!opencode} settings={ai.settings()} />
      <SentCard />
    </div>
  );
}

type KeyOutcome =
  | { readonly kind: 'saved' }
  | { readonly kind: 'error'; readonly text: string; readonly notSaved: boolean };

/** Lưu key: the focus goes there from the field, off while it saves (DR6-186), and after Xóa key. */
const KEY_SAVE = 'ai-key-save';

/** The key (mockup 1a, 1d, 1e): written only, never shown again; its status comes from Rust. */
function KeyCard({ client }: { client: OpenCodeClient }) {
  const [stored, setStored] = useState<boolean>();
  const [text, setText] = useState('');
  const [fieldError, setFieldError] = useState<KeyError>();
  const [outcome, setOutcome] = useState<KeyOutcome>();
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Each save or delete makes a status read before it out of date (DR5-37); one that fails changed
  // nothing, so the status is read again (R2-14).
  const actions = useRef(0);
  const mounted = useRef(false);
  const readStatus = useCallback(
    (showError: boolean) => {
      const at = actions.current;
      const fresh = () => mounted.current && actions.current === at;
      client.keyStatus().then(
        (value) => fresh() && setStored(value),
        (error: unknown) =>
          fresh() &&
          showError &&
          setOutcome({ kind: 'error', text: failureText(error), notSaved: false }),
      );
    },
    [client],
  );

  useEffect(() => {
    mounted.current = true;
    readStatus(true);
    return () => {
      mounted.current = false;
    };
  }, [readStatus]);

  const saveKey = async () => {
    // The field's error never sits beside the outcome of the save before (DR5-46).
    setOutcome(undefined);
    const checked = checkKey(text);
    if ('error' in checked) {
      setFieldError(checked.error);
      return;
    }
    setFieldError(undefined);
    actions.current += 1;
    document.getElementById(KEY_SAVE)?.focus();
    setWorking(true);
    try {
      await client.setKey(checked.key);
      setText('');
      setStored(true);
      setOutcome({ kind: 'saved' });
    } catch (error) {
      setOutcome({ kind: 'error', text: failureText(error), notSaved: true });
      // The failure is said; a status read failing as well would add nothing.
      readStatus(false);
    } finally {
      setWorking(false);
    }
  };

  const deleteKey = async () => {
    if (working) return;
    setOutcome(undefined);
    actions.current += 1;
    setWorking(true);
    try {
      await client.deleteKey();
      setStored(false);
    } catch (error) {
      setOutcome({ kind: 'error', text: failureText(error), notSaved: false });
      readStatus(false);
    } finally {
      setWorking(false);
      setConfirming(false);
    }
  };

  return (
    <section aria-labelledby="ai-key-title" className={AI_SECTION}>
      <CardHead
        id="ai-key-title"
        title={t('settingsAi.keyTitle')}
        meta={
          stored !== undefined && (
            <span className={`${BADGE} ${stored ? 'text-ok' : 'text-warn'}`}>
              {t(stored ? 'settingsAi.keyStored' : 'settingsAi.keyMissing')}
            </span>
          )
        }
      />
      <form
        className="flex flex-wrap items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!working) void saveKey();
        }}
      >
        <div className="min-w-0 flex-1">
          <TextField
            label={t(stored ? 'settingsAi.keyNew' : 'settingsAi.key')}
            value={text}
            onChange={setText}
            // Hidden while pasted and after a save that failed, as it stays to try again (DR5-32).
            type="password"
            spellCheck={false}
            placeholder={t(stored ? 'settingsAi.keyNewPlaceholder' : 'settingsAi.keyPlaceholder')}
            error={fieldError && t(`settingsAi.keyError.${fieldError}`)}
            disabled={working}
          />
        </div>
        <span className="pt-6">
          {/* Off by `aria-disabled` while it saves, as the buttons below: they keep the focus
              (DR6-186); `onSubmit` and `deleteKey` run nothing then. */}
          <Button
            id={KEY_SAVE}
            type="submit"
            variant="primary"
            aria-disabled={working || undefined}
          >
            {t('settingsAi.keySave')}
          </Button>
        </span>
      </form>
      <p className="m-0 text-xs text-fg-3">{t('settingsAi.keyHelp')}</p>
      {outcome?.kind === 'saved' && (
        <p role="status" className="m-0 text-ok">
          {t('settingsAi.keySaved')}
        </p>
      )}
      {outcome?.kind === 'error' && (
        <div role="alert" className={`${ALERT} flex flex-col gap-1 border-danger`}>
          <b>{outcome.text}</b>
          {outcome.notSaved && <span className="text-fg-2">{t('settingsAi.keyNotSaved')}</span>}
        </div>
      )}
      {stored && (
        <div>
          <Button
            variant="danger"
            aria-disabled={working || undefined}
            onClick={() => !working && setConfirming(true)}
          >
            {t('settingsAi.keyDeleteOpen')}
          </Button>
        </div>
      )}
      {confirming && (
        <Dialog
          closeLabel={t('dialog.close')}
          size="confirm"
          title={t('settingsAi.keyDeleteTitle')}
          subtitle={t('settingsAi.keyDeleteSub')}
          onClose={working ? undefined : () => setConfirming(false)}
          actions={
            <>
              <Button disabled={working} onClick={() => setConfirming(false)}>
                {t('settingsAi.cancel')}
              </Button>
              <Button
                variant="danger"
                aria-disabled={working || undefined}
                onClick={() => void deleteKey()}
              >
                {t('settingsAi.keyDelete')}
              </Button>
            </>
          }
        >
          <p className="m-0 text-fg-2">{t('settingsAi.keyDeleteBody')}</p>
        </Dialog>
      )}
    </section>
  );
}

/** The check of the card in `AiJobs`, kept by the app rather than by the card (CLR6-C3). */
const CHECK_JOB = 'check:connection';

/** A check as the card shows it, with the settings it ran with. */
interface Checked {
  readonly shown: CheckShown;
  readonly ran: AiSettings;
}

/**
 * Kiểm tra kết nối (1b, 1f, 4a): through the app's one runner (P5), so it is off while any AI
 * request runs; no Hủy, the request is 1 024 tokens at most (G5 §10.5) and stops at "OK". The Mock
 * needs no connection. Its outcome is of the settings it ran with (`checkNow`). The app keeps the
 * check (`AiJobs`): left while it runs, the card shown again says it runs, never that another
 * request does, and how it ended, once (CLR6-C3).
 */
function ConnectionCard({ mock, settings }: { mock: boolean; settings: AiSettings }) {
  const app = useAppData();
  const { ai } = app;
  const { runner, jobs } = ai;
  const busy = useSyncExternalStore(runner.subscribe, () => runner.busy);
  const running = useSyncExternalStore(jobs.subscribe, () => jobs.get(CHECK_JOB)) !== undefined;
  // Only `check` below puts a job under this key, so what it kept is a `Checked`.
  const kept = useSyncExternalStore(jobs.subscribe, () => jobs.kept(CHECK_JOB)) as
    Checked | undefined;
  const [last, setLast] = useState<Checked>({ shown: { phase: 'idle' }, ran: settings });
  // What the app kept is taken once, as if it had ended while shown, then dropped: said once.
  const [taken, setTaken] = useState<Checked>();
  const shown = checkNow(last.shown, last.ran, settings);
  if (kept && kept !== taken) {
    setTaken(kept);
    setLast(kept);
  } else if (shown !== last.shown) {
    // Gone for good, also when the settings it ran with are chosen back.
    setLast({ shown, ran: settings });
  }
  useEffect(() => {
    if (kept) jobs.drop(CHECK_JOB);
  }, [jobs, kept]);

  const check = () => {
    if (busy) return;
    const call = ai.call();
    const run = async (): Promise<Checked> => {
      let result: ConnectionResult | null;
      try {
        result = await checkConnection(call);
      } catch (error) {
        ai.reportError(error);
        result = null;
      }
      return { shown: checkShown(result, call.settings), ran: call.settings };
    };
    void jobs.start(CHECK_JOB, run, call.settings, {
      keeps: () => true,
      generation: app.generation,
    });
  };

  return (
    <section aria-labelledby="ai-check-title" className={AI_SECTION}>
      <CardHead
        id="ai-check-title"
        title={t('settingsAi.checkTitle')}
        meta={<span className="text-xs text-fg-3">{t('settingsAi.checkMeta')}</span>}
      />
      {mock ? (
        <p className="m-0 text-fg-3">{t('settingsAi.checkMock')}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {/* Off by `aria-disabled` while a request runs, as its own click starts one: it keeps
              the focus (DR6-186). */}
          <Button aria-disabled={busy || undefined} onClick={check}>
            {t('settingsAi.check')}
          </Button>
          {running && (
            <span role="status" className="text-fg-3">
              {t('settingsAi.checkRunning')}
            </span>
          )}
          {!running && busy && <span className="text-xs text-fg-3">{t('aiError.AI_BUSY')}</span>}
          {/* A word longer than the line, as the name of a model may be, breaks in it (review of PR 1402). */}
          {shown.phase === 'ok' && !busy && (
            <span role="status" className="min-w-0 wrap-anywhere">
              <b className="text-ok">{t('settingsAi.checkOk')}</b> {shown.detail}
            </span>
          )}
          {shown.phase === 'error' && !busy && (
            <span role="alert" className="min-w-0 wrap-anywhere text-danger">
              {shown.text}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

/** What each way of using AI sends (§6.1, §9.3; mockup 1a, 4a). */
function SentCard() {
  return (
    <section aria-labelledby="ai-sent-title" className={AI_SECTION}>
      <CardHead id="ai-sent-title" title={t('settingsAi.sentTitle')} />
      <ul className="m-0 flex flex-col gap-1 pl-4.5 text-fg-2">
        <li>
          <b className="text-fg">{t('settingsAi.sentAnalysisLead')}</b>{' '}
          {t('settingsAi.sentAnalysis')}
        </li>
        <li>
          <b className="text-fg">{t('settingsAi.sentExtractionLead')}</b>{' '}
          {t('settingsAi.sentExtraction')}
        </li>
        <li>
          <b className="text-fg">{t('settingsAi.sentChatgptLead')}</b> {t('settingsAi.sentChatgpt')}
        </li>
        <li>{t('settingsAi.sentCheck')}</li>
      </ul>
    </section>
  );
}
