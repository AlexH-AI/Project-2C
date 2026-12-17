import type { AiAnalysisView, KycFactRecord, KycVersionRecord } from '@p2c/db';
import { evaluateKycGate, formatDate, formatDayMonth, KYC_INSUFFICIENT_MESSAGE } from '@p2c/domain';
import { Button, StateNote } from '@p2c/ui';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { analyseCustomer, startChatGptWeb, type WebAnswerOutcome } from '../../data/ai-analysis';
import { useAppData } from '../../data/AppDataContext';
import { t } from '../../i18n';
import { withNode } from '../i18n-node';
import { useJobs } from '../../shell/background-jobs';
import { TypedText } from '../../shell/NameMask';
import { errorParts, SETTINGS_AI_HASH, type AiFailure } from '../ai-error-view';
import { ALERT, BADGE, CARD, HEADING, LINK } from '../classes';
import {
  aiPanelHelp,
  aiPanelView,
  analysisContent,
  analysisSource,
  historyRows,
  modelLabel,
  panelDone,
  panelRun,
  WEB_IDLE,
  WEB_STARTING,
  webAnalysed,
  webChanged,
  webShown,
  webStarted,
  type AiJobPhase,
  type AiPanelBlocked,
  type AiPanelHelp,
  type AiPanelItem,
  type AiPanelSubgroup,
  type AiPanelWeb,
  type AiPanelWebState,
} from './ai-panel-view';
import { AnalysisHistory, RejectedReportDialog, SourceBadge, sourceName } from './KycHistory';
import { factCodeTarget } from './kyc-view';
import { issueText, KycWebSession } from './KycWebSession';
import { useAiJob } from './use-ai-job';

export const BADGE_COLORS = {
  CURRENT: 'text-ok',
  STALE: 'text-fg-3',
  CONFLICT_RESOLUTION: 'text-danger',
  KYC_INSUFFICIENT: 'text-warn',
  PROFILE_DISCOVERY: 'text-info',
  PAIN_POINT_ANALYSIS: 'text-info',
} as const;

/** `text` with its `{fields}` slot filled by the names, in bold as the mockup shows them. */
const withNames = (text: string, names: readonly string[]) =>
  withNode(
    text,
    'fields',
    names.map((name, index) => (
      <span key={name}>
        {index > 0 && t('sep.list')}
        <b>{name}</b>
      </span>
    )),
  );

/** A control that is off: by `disabled`, or by `aria-disabled`, which keeps the focus (DR6-186). */
export const OFF = ':disabled, [aria-disabled="true"]';

/** Mockups 2b, 2c: why the gate lets no AI through, and where to act on it. */
function BlockedNote({ blocked }: { blocked: AiPanelBlocked }) {
  const names =
    blocked.state === 'CONFLICT_RESOLUTION'
      ? blocked.fields.map((field) => t(`kycField.${field}`))
      : blocked.categories.map((category) => t(`kycCategory.${category}`));
  const conflict = blocked.state === 'CONFLICT_RESOLUTION';
  return (
    <p className={`${ALERT} text-sm ${conflict ? 'border-danger' : 'border-warn'}`}>
      {/* The gate's own sentence (ADR-0008 Q9), as the KYC facts card shows it. */}
      {withNames(
        t(`aiPanel.blocked.${blocked.state}`, { message: KYC_INSUFFICIENT_MESSAGE }),
        names,
      )}
      {conflict && (
        <>
          {' '}
          <a
            href="#kyc-facts"
            className={LINK}
            onClick={(event) => {
              event.preventDefault();
              // The focus goes with it, as for an F code (R2-20).
              const heading = document.getElementById('kyc-facts');
              heading?.scrollIntoView({ block: 'start' });
              heading?.focus({ preventScroll: true });
            }}
          >
            {t('aiPanel.toKyc')}
          </a>
        </>
      )}
    </p>
  );
}

/**
 * A button gone with its click leaves the focus in the panel rather than on the page (DR5-43): on
 * `buttonId` while it is on, else on the panel's heading.
 */
function focusPanel(buttonId: string) {
  const active = document.activeElement;
  if (active && active !== document.body) return;
  const button = document.getElementById(buttonId);
  if (button && !button.matches(OFF)) button.focus();
  else document.getElementById('kyc-intelligence')?.focus();
}

/** "Bằng chứng: F12, F13", each code a link to its fact when the screen lists the facts (3a). */
function Codes({ codes, onCode }: { codes: readonly string[]; onCode?: (code: string) => void }) {
  return withNode(
    t('aiPanel.evidence'),
    'value',
    codes.map((code, index) => (
      <span key={code}>
        {index > 0 && t('sep.list')}
        {onCode ? (
          <button type="button" className={LINK} onClick={() => onCode(code)}>
            {code}
          </button>
        ) : (
          code
        )}
      </span>
    )),
  );
}

/**
 * An analysis shown faded (STALE, or under a run or a gate; mockup ai.html 2h): the block at 85 %
 * and its items hollow, so every text stays at WCAG AA on the card (DR6-21): on the material of a
 * card `--text-3` at 85 % is under 4.5:1, so the block writes it one step lighter (`faded` of
 * theme.css).
 */
export const FADED = 'faded';

export function Item({
  item,
  onCode,
  faded = false,
}: {
  item: AiPanelItem;
  onCode?: (code: string) => void;
  faded?: boolean;
}) {
  const { evidence } = item;
  const missing = item.missing && t('aiPanel.missing', { label: t(`kycCategory.${item.missing}`) });
  const box = faded ? 'border-dashed border-border-strong' : 'border-border bg-surface-2';
  return (
    <li className={`rounded-control-sm border ${box} px-2.5 py-2 wrap-anywhere`}>
      {item.system && <b>{t(`aiPanel.system.${item.system}`)} </b>}
      {/* Written by the AI from what the RM typed, it may name a customer (VA6a). */}
      <TypedText text={item.text} />
      <span className="mt-1 flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-xs text-fg-3">
        <span>
          {item.codes.length > 0 && <Codes codes={item.codes} onCode={onCode} />}
          {item.codes.length > 0 && missing && ` ${t('sep.dot')} `}
          {missing}
        </span>
        {evidence && (
          <span className="tabular-nums">
            {t('aiPanel.level', {
              label: t(`aiPanel.levelName.${evidence.level}`),
              count: evidence.factCount,
              date: formatDate(evidence.latestConfirmedDate),
            })}
          </span>
        )}
      </span>
    </li>
  );
}

export const ITEMS = 'm-0 flex list-none flex-col gap-1.5 p-0';
const SUBHEADING = 'mt-3 mb-1.5 text-sm font-medium text-heading';

/** One ACCEPTED analysis as mockup customer.html shows it, 2g in discovery mode. */
function Analysis({
  analysis,
  versions,
  facts,
  onCode,
  faded,
}: {
  analysis: AiAnalysisView;
  versions: readonly KycVersionRecord[];
  facts: readonly KycFactRecord[];
  onCode: (code: string) => void;
  faded: boolean;
}) {
  const content = analysisContent(analysis, versions, facts);
  const { chip } = content;
  return (
    <div className={faded ? `flex flex-col text-sm ${FADED}` : 'flex flex-col text-sm'}>
      <p className="m-0 flex flex-wrap items-center gap-1.5">
        <span className={`${BADGE} ${BADGE_COLORS[analysis.gateState]}`}>{analysis.gateState}</span>
        {/* A model no list has, from a backup edited by hand, breaks in the panel (DR6-170). */}
        <span className="min-w-0 rounded-control-sm bg-surface-2 px-2 py-0.5 text-xs wrap-anywhere text-fg-2 tabular-nums">
          {t('aiPanel.chip', {
            version: chip.version,
            label: chip.prompt,
            name: sourceName(chip.source),
            when: chip.at,
          })}
        </span>
      </p>
      {analysis.provider === 'MOCK' && (
        <p className="m-0 mt-1.5 text-xs text-fg-3">{t('aiPanel.mockNote')}</p>
      )}
      {content.conflicts.map(({ field, codes }) => (
        <p key={field} className={`${ALERT} mt-2.5 border-warn`}>
          {t('aiPanel.conflict', { field, value: codes.join(t('sep.slash')) })}
        </p>
      ))}
      {content.sections.map((section) => (
        <section key={section.key} aria-label={t(`aiPanel.section.${section.key}`)}>
          <h3 className={SUBHEADING}>
            {t(`aiPanel.section.${section.key}`)}
            {section.key === 'hypotheses' && (
              <span className="font-normal text-fg-3">
                {' '}
                {t(`aiPanel.hypothesesNote.${analysis.mode}`)}
              </span>
            )}
          </h3>
          {section.groups.map((group) => (
            <div key={group.key}>
              {section.groups.length > 1 && (
                <h4 className="mt-2 mb-1 text-xs font-semibold tracking-wide text-fg-3 uppercase">
                  {t(`aiPanel.group.${group.key as AiPanelSubgroup}`)}
                </h4>
              )}
              <ul className={ITEMS}>
                {group.items.map((item, index) => (
                  <Item key={index} item={item} onCode={onCode} faded={faded} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
      {/* Faded, the frame is solid, so only its hollow items stay dashed (mockup 2h, T-284). */}
      {content.reference.length > 0 && (
        <section
          aria-label={t('aiPanel.reference')}
          className={`mt-3.5 rounded-control-sm border px-2.5 pb-2.5 ${faded ? 'border-border' : 'border-dashed border-border-strong'}`}
        >
          <h3 className={SUBHEADING}>{t('aiPanel.reference')}</h3>
          <ul className={ITEMS}>
            {content.reference.map((item, index) => (
              <Item key={index} item={item} onCode={onCode} faded={faded} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Mockups 2a, 4d: what Phân tích sends, and where, before the first analysis. */
function HelpLine({ help }: { help: AiPanelHelp }) {
  const { count } = help;
  return (
    <p className="m-0 text-xs text-fg-3">
      {help.provider === 'MOCK'
        ? t('aiPanel.help.MOCK', { count })
        : t('aiPanel.help.OPENCODE_GO', {
            count,
            plan: t(`settingsAi.plan.${help.plan}`),
            model: help.model,
          })}{' '}
      {t('aiPanel.help.web')} {t('aiPanel.help.private')}
    </p>
  );
}

/**
 * A spinner-less busy line: the mockup's `.busy` box. A word longer than the line, as the name of
 * a model may be, breaks in it (review of PR 1402).
 */
function BusyLine({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-control-sm border border-border-strong bg-surface-2 px-3 py-2.5 text-sm"
    >
      <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
      {action}
    </div>
  );
}

/**
 * A failure and its Thử lại (mockups 2f, 3e), which waits for the runner as every AI button (P5):
 * the error of one card, in the shape of every error (mockup components.html 10). Off by
 * `aria-disabled`, as a request may start while it has the focus (DR6-186).
 */
function RetryAlert({
  children,
  retryOn,
  onRetry,
}: {
  children: ReactNode;
  retryOn: boolean;
  onRetry: () => void;
}) {
  return (
    <StateNote
      size="card"
      tone="error"
      icon="alert"
      title={children}
      action={
        <Button
          size="sm"
          aria-disabled={!retryOn || undefined}
          onClick={() => retryOn && onRetry()}
        >
          {t('aiPanel.retry')}
        </Button>
      }
    />
  );
}

/**
 * Where a run of the AI is, the same in the panel and on a note of the timeline (mockups 2d–2f,
 * 3c, 3e): running with Hủy, "Đang hủy…" until the request in Rust ends (§5.2), then the error it
 * ended with and Thử lại.
 */
export function AiRunStatus({
  phase,
  running,
  error,
  retryOn,
  onCancel,
  onRetry,
}: {
  phase: AiJobPhase;
  /** "Đang phân tích…" and its model, "Đang trích xuất…". */
  running: ReactNode;
  /** The message of the error the last run ended with (§5.3); none without one. */
  error: ReactNode;
  retryOn: boolean;
  onCancel: () => void;
  onRetry: () => void;
}) {
  if (phase === 'running') {
    return (
      <BusyLine action={<Button onClick={onCancel}>{t('aiPanel.cancel')}</Button>}>
        {running}
      </BusyLine>
    );
  }
  if (phase === 'cancelling') {
    return (
      <BusyLine>
        {t('aiPanel.cancelling')}
        <span className="text-fg-3"> {t('aiPanel.cancellingDetail')}</span>
      </BusyLine>
    );
  }
  return error ? (
    <RetryAlert retryOn={retryOn} onRetry={onRetry}>
      {error}
    </RetryAlert>
  ) : null;
}

/** The §5.3 message of an error (2l); AI_NO_KEY links to Settings → AI (2f). */
export function AiErrorText({ error }: { error: AiFailure }) {
  const { before, link, after } = errorParts(error);
  return (
    <>
      {before}
      {link && (
        <a href={SETTINGS_AI_HASH} className={LINK}>
          {link}
        </a>
      )}
      {after}
    </>
  );
}

/**
 * The customers whose ChatGPT web session is open: Thử lại of "Lưu ý", which may run once the
 * profile is left, waits for it as the buttons do.
 */
const webOpenFor = new Set<string>();

/**
 * Mockup customer.html "KYC Intelligence" (spec Phase 5 §9.1): the gate, a run of the AI with Hủy,
 * its errors, and the latest ACCEPTED analysis, CURRENT or STALE. Every AI button follows the app's
 * one runner (P5), so it is off while any AI request runs, also after Hủy.
 */
export function KycIntelligence({
  customerId,
  facts,
  versions,
  analyses,
  onShowFact,
  onWebOpen,
}: {
  customerId: string;
  facts: readonly KycFactRecord[];
  versions: readonly KycVersionRecord[];
  analyses: readonly AiAnalysisView[];
  /** A code cited as evidence, of a fact in effect: the facts list scrolls to it (mockup 3a). */
  onShowFact: (code: string) => void;
  /** Whether this customer's ChatGPT web session is open, false again once it ends or the panel goes. */
  onWebOpen: (open: boolean) => void;
}) {
  const app = useAppData();
  const background = useJobs();
  const { runner } = app.ai;
  const busy = useSyncExternalStore(runner.subscribe, () => runner.busy);
  // Kept by the app, so the profile left and shown again still has it (review of PR 439).
  const analysis = useAiJob('analysis', customerId);
  // This customer's ChatGPT web session: it lives in the panel only, so leaving ends it (§3.1); the
  // data replaced meanwhile ends it too, its input taken from other data (DR6-15).
  const [webState, setWebState] = useState<AiPanelWebState>(WEB_IDLE);
  const generation = useSyncExternalStore(app.subscribe, app.generation);
  const webNow = webShown(webState, generation);
  const web = webNow.phase === 'open' ? webNow.web : null;
  const changeWeb = (change: SetStateAction<AiPanelWeb | null>) =>
    setWebState((state) => webChanged(state, change));
  // How the last web session's Kiểm tra và lưu ended, said to a screen reader once saved (DR5-33).
  const [webEnded, setWebEnded] = useState<WebAnswerOutcome | null>(null);
  // While the copy and the browser are on their way, both buttons are off already (§3.1 item 4).
  const webOpen = webNow.phase === 'open' || webNow.phase === 'starting';
  // The session gone (saved, discarded or Hủy) takes the focus with it: back to the button that
  // opened it, or the panel's heading while that is off (DR5-43).
  const webStartId = useId();
  const hadWeb = useRef(false);
  useEffect(() => {
    if (web) {
      hadWeb.current = true;
      return;
    }
    if (!hadWeb.current) return;
    hadWeb.current = false;
    focusPanel(webStartId);
  }, [web, webStartId]);
  // Hủy, Thử lại and "← Về bản mới nhất" go with their click: the focus goes to Phân tích, or the
  // heading while that is off (R2-05).
  const analyseId = useId();
  const [refocus, setRefocus] = useState(0);
  useEffect(() => {
    if (refocus > 0) focusPanel(analyseId);
  }, [refocus, analyseId]);
  const thenFocus = (action: () => void) => () => {
    action();
    setRefocus((count) => count + 1);
  };
  // AI trích xuất of this customer is off too while the session waits (ADR-0009 W-1 item 6), and
  // Thử lại of "Lưu ý" (`webOpenFor`).
  useEffect(() => {
    if (!webOpen) return;
    webOpenFor.add(customerId);
    onWebOpen(true);
    return () => {
      webOpenFor.delete(customerId);
      onWebOpen(false);
    };
  }, [webOpen, onWebOpen, customerId]);
  // The history row picked (mockup 2j) holds until a new row is saved, from any run, so the result
  // shows once saved (review of PR 462).
  const latest = analyses[0]?.id ?? null;
  const [picked, setPicked] = useState<{ readonly id: string; readonly over: string | null }>();
  const viewing = picked?.over === latest ? picked.id : null;
  const setViewing = (id: string | null) =>
    setPicked(id === null ? undefined : { id, over: latest });
  // The REJECTED row whose report is open (2k).
  const [report, setReport] = useState<AiAnalysisView | null>(null);
  const gate = useMemo(() => evaluateKycGate(facts), [facts]);
  const view = aiPanelView({
    gate,
    analyses,
    busy,
    webOpen,
    viewing,
    running: analysis.phase !== 'idle',
    webMode: web?.session.input.mode ?? null,
  });
  const done = panelDone(analysis.ended, webEnded);
  const shown = panelRun(analysis.phase, analysis.ended);
  const showing = view.viewing ?? view.shown;
  // Mockup 2j: "Đang xem lần <dd/mm hh:mm> · kyc v<n> · STALE" over an older one picked.
  const banner = view.viewing && historyRows([view.viewing], versions)[0];
  // A code cited of a fact no longer in effect (mockup 3a), said while the analysis shown and the
  // KYC stay as they were (review of PR 462).
  const on = `${showing?.id}|${versions.at(-1)?.id}`;
  const [goneAt, setGoneAt] = useState<{ readonly code: string; readonly on: string }>();
  const gone = goneAt?.on === on ? goneAt.code : null;

  const pick = (id: string) => {
    const row = analyses.find((analysis) => analysis.id === id);
    setGoneAt(undefined);
    if (row?.status === 'REJECTED') setReport(row);
    else setViewing(id);
  };
  const showFact = (code: string) => {
    const target = factCodeTarget(facts, code);
    setGoneAt(target.kind === 'gone' ? { code, on } : undefined);
    if (target.kind === 'shown') onShowFact(target.code);
  };

  const analyse = () => {
    setWebState(webAnalysed);
    setWebEnded(null);
    const ended = analysis.start((signal, call) => analyseCustomer(app, customerId, signal, call));
    // A job on "Lưu ý" too (VA9b-a): an analysis the validator refused is no analysis to use, so
    // it fails as an error does; Hủy, or nothing run (the gate, the data replaced), goes unsaid.
    // Its Thử lại waits, as the buttons do, while the runner or this customer's web session is busy,
    // and says which: both are of the app (`webOpenFor`), read as they are once this panel is gone.
    const job = background.start(`ai:${customerId}`, 'ai', customerId);
    const again = () => {
      if (runner.busy) return 'ai';
      if (webOpenFor.has(customerId)) return 'web';
      analyse();
      return undefined;
    };
    void ended.then(
      (outcome) => {
        if (outcome.kind === 'saved' && outcome.status === 'ACCEPTED') job.done();
        else if (['saved', 'error', 'failed'].includes(outcome.kind)) job.fail(again);
        else job.drop();
      },
      () => job.fail(again),
    );
  };
  const startWeb = async () => {
    setWebState(WEB_STARTING);
    setWebEnded(null);
    // An error of Phân tích would sit beside the session's (review of PR 459).
    analysis.clear();
    const outcome = await startChatGptWeb(app, customerId);
    if (outcome.kind === 'session') setViewing(null);
    setWebState(webStarted(outcome));
  };

  // What runs, as taken at the click: Settings changed meanwhile do not change it (DR5-31).
  const { settings } = analysis;
  const ready = view.button.enabled;
  const blocked = view.blocked !== null;
  const waits = !ready && !blocked;
  const faded =
    view.blocked !== null ||
    showing?.state === 'STALE' ||
    shown.phase === 'running' ||
    shown.phase === 'cancelling';
  return (
    <section aria-labelledby="kyc-intelligence" className={`${CARD} flex flex-col gap-2.5`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="kyc-intelligence" tabIndex={-1} className={HEADING}>
          {t('aiPanel.title')}
        </h2>
        <span className={`${BADGE} ${BADGE_COLORS[view.badge]}`}>{view.badge}</span>
        {view.shown && !view.blocked && !web && <SourceBadge source={analysisSource(view.shown)} />}
        <div className="flex-1" />
        {/* Off for the gate from the start; while a request or the web session runs by
            `aria-disabled`, as their own click starts one: they keep the focus (DR6-186). */}
        <Button
          id={webStartId}
          disabled={blocked}
          aria-disabled={waits || undefined}
          onClick={() => ready && void startWeb()}
        >
          {t('aiPanel.web.start')}
        </Button>
        <Button
          id={analyseId}
          variant={view.button.primary ? 'primary' : 'default'}
          disabled={blocked}
          aria-disabled={waits || undefined}
          onClick={() => ready && analyse()}
        >
          {t(view.button.again ? 'aiPanel.reanalyse' : 'aiPanel.analyse')}
        </Button>
      </div>
      {view.busyElsewhere && <p className="m-0 text-xs text-fg-3">{t('aiError.AI_BUSY')}</p>}
      {/* Present before it is filled, so a screen reader hears the run end (DR5-33). */}
      <div aria-live="polite" className="sr-only">
        {done && <p role="status">{t(`aiPanel.done.${done}`)}</p>}
      </div>
      {view.blocked && <BlockedNote blocked={view.blocked} />}
      {web && <KycWebSession web={web} onChange={changeWeb} onChecked={setWebEnded} />}
      {webNow.phase === 'failed' && (
        <RetryAlert retryOn={view.button.enabled} onRetry={thenFocus(() => void startWeb())}>
          {t('aiError.GENERAL')}
        </RetryAlert>
      )}
      {view.rejected && !web && (
        <p className={`${ALERT} border-danger text-sm`}>
          {view.rejected.issue
            ? t('aiPanel.rejected', {
                date: formatDayMonth(view.rejected.date),
                value: issueText(view.rejected.issue, 'reason'),
              })
            : t('aiPanel.rejectedPlain', { date: formatDayMonth(view.rejected.date) })}{' '}
          <button type="button" className={LINK} onClick={() => setReport(analyses[0]!)}>
            {t('aiPanel.rejectedMore')}
          </button>
        </p>
      )}
      <AiRunStatus
        phase={analysis.phase}
        running={
          <>
            {t('aiPanel.running')}
            {settings && settings.provider !== 'MOCK' && (
              <span className="text-fg-3">
                {' '}
                {t('aiPanel.runningDetail', { name: modelLabel(settings.model) })}
              </span>
            )}
          </>
        }
        error={shown.phase === 'error' && <AiErrorText error={shown.error} />}
        retryOn={view.button.enabled}
        onCancel={thenFocus(analysis.cancel)}
        onRetry={thenFocus(analyse)}
      />
      {view.reminder && (
        <p
          className={`${ALERT} text-sm ${view.reminder.material ? 'border-warn' : 'border-border'}`}
        >
          {t(view.reminder.material ? 'aiPanel.reminder.material' : 'aiPanel.reminder.minor', {
            date: formatDayMonth(view.reminder.since),
          })}
        </p>
      )}
      {banner && (
        <p className={`${ALERT} flex flex-wrap items-center gap-1.5 border-border text-sm`}>
          <span className="tabular-nums">
            {t('aiPanel.history.viewing')} <b>{banner.at}</b> {t('sep.dot')}{' '}
            {t('aiPanel.history.viewingVersion', { version: banner.version })}
          </span>{' '}
          <span className={`${BADGE} ${BADGE_COLORS.STALE}`}>{banner.state}</span>{' '}
          <button type="button" className={LINK} onClick={thenFocus(() => setViewing(null))}>
            {t('aiPanel.history.back')}
          </button>
        </p>
      )}
      {gone && (
        <p role="status" className={`${ALERT} border-warn text-sm`}>
          {t('aiPanel.factGone', { code: gone })}
        </p>
      )}
      {showing ? (
        <Analysis
          analysis={showing}
          versions={versions}
          facts={facts}
          onCode={showFact}
          faded={faded}
        />
      ) : (
        !view.blocked && (
          <div className="flex flex-col gap-1.5">
            <StateNote size="card" icon="info" title={t('aiPanel.empty')} />
            <HelpLine help={aiPanelHelp(facts, app.ai.settings())} />
          </div>
        )
      )}
      <AnalysisHistory
        analyses={analyses}
        versions={versions}
        selected={showing?.id ?? null}
        onPick={pick}
      />
      {report && (
        <RejectedReportDialog
          row={report}
          analyses={analyses}
          versions={versions}
          onClose={() => setReport(null)}
        />
      )}
    </section>
  );
}
