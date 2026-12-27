import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { DbError } from '@p2c/db';
import { CURRENCY_CODES, formatLocalDateTime, type CurrencyCode, type Language } from '@p2c/domain';
import { Button, Mark, PickCards, RISE_MS, riseStep, type PickCard } from '@p2c/ui';
import type { AppData, AppSetup } from '../data/app-data';
import { tIn, type MessageKey, type MessageParams } from '../i18n';
import { backupText, oversized } from '../routes/backup-file-view';
import { currencyName } from '../routes/money-view';
import { Brand } from '../shell/Brand';
import { macDragRegion } from '../shell/platform';
import {
  back,
  canGo,
  choiceOf,
  currencyCards,
  firstSetup,
  needsCheck,
  next,
  pickCurrency,
  pickLanguage,
  pickSource,
  pressGoesOn,
  refusalOf,
  toStep,
  withFile,
  type SetupFile,
  type SetupState,
  type SetupStep,
  type SourceKind,
} from './setup-view';

const STEPS = ['language', 'currency', 'data'] as const;
const SOURCES: readonly SourceKind[] = ['blank', 'demo', 'backup'];

/** An alert of the setup (ui2.css `.alert`): a mark, what happened, then what to do. */
const ALERT = 'flex gap-2.5 rounded-field px-3.25 py-2.75 text-md';

interface SetupScreenProps {
  readonly setup: AppSetup;
  /** The language this machine stored (`p2c.language`), if any. */
  readonly stored: Language | undefined;
  /** The webview's language, `navigator.language`. */
  readonly machine: string;
  /** The data the setup opened: the app loads on it. */
  readonly onOpen: (data: AppData) => void;
  /**
   * The setup that Thiết lập lại từ đầu opens (G-09a; mockup `#wizard`, "Khi tới từ Thiết lập
   * lại"): a notice at the top of every step says the data in use stays as it is until Bắt đầu, and
   * where its backup is, with the way back to it, which waits while Bắt đầu runs.
   */
  readonly restart?: { readonly backup: string | undefined; readonly onBack: () => void };
}

/**
 * The setup of a new database (mockup ngon-ngu-tien-te.html #wizard, layout A; #states): a step a
 * screen, its number at the top right, Quay lại at the foot. It speaks the language its first step
 * picks, at once; nothing is written until Bắt đầu, which stays on the data step when it fails.
 */
export function SetupScreen({ setup, stored, machine, onOpen, restart }: SetupScreenProps) {
  const [state, setState] = useState<SetupState>(() => firstSetup(stored, machine));
  const [reading, setReading] = useState(false);
  const [starting, setStarting] = useState(false);
  // What a Bắt đầu that failed rejected with, shown as its technical detail.
  const [failed, setFailed] = useState<{ error: unknown } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const id = useId();
  // A file read once chosen from the file box's button, which the box then draws anew.
  const refocus = useRef(false);
  const { step, language, currency } = state;
  // A file read and Bắt đầu each hold the screen: neither starts while the other runs, and no
  // choice changes, so Bắt đầu sets up the file shown and read for the currency shown.
  const busy = reading || starting;
  useStepRise(column, step);
  const press = useFootPresses(step);
  const say = (key: MessageKey, params?: MessageParams) => tIn(language, key, params);
  const dot = ` ${say('sep.dot')} `;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  // The focus stays on the file button through a read, which draws the box anew: else it would
  // fall to the page, out of reach of Tab (review of PR 1885).
  useEffect(() => {
    if (!refocus.current || reading) return;
    refocus.current = false;
    if (document.activeElement === document.body) document.getElementById(`${id}-pick`)?.focus();
  }, [state.file, reading, id]);
  // Thiết lập lại opens over the app, the focus on its first heading; Quay về gives it to the title of
  // the app's screen, as a screen opened does (T-584).
  const layer = useRef<HTMLDialogElement>(null);
  // What had the focus when Escape was pressed on that layer.
  const escaped = useRef<Element | null>(null);
  useEffect(() => {
    const dialog = layer.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    heading.current?.focus();
    return () => document.querySelector<HTMLElement>('h1')?.focus();
  }, []);
  // A new step takes the focus to its heading; the first one leaves it where the page put it.
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);

  const change = (to: (state: SetupState) => SetupState) => {
    if (busy) return;
    setFailed(null);
    setState(to);
  };

  // A file the data step refuses, read or not (over the size cap, not UTF-8, or its read failed).
  const refuse = (name: string, checkedFor: CurrencyCode, error: unknown) =>
    setState((now) => withFile(now, { name, checkedFor, result: { ok: false, error } }));

  const check = async (file: Omit<SetupFile, 'result'>) => {
    let result: SetupFile['result'];
    try {
      result = { ok: true, preview: await setup.checkBackup(file.text ?? '', file.checkedFor) };
    } catch (error) {
      // The machine's as text: on screen, the error itself keeps what the import had read in memory.
      result = { ok: false, error: error instanceof DbError ? error : String(error) };
    }
    setState((now) => withFile(now, { ...file, result }));
  };

  // Read again for the currency picked since (`needsCheck`), as the button says while it reads.
  const recheck = async (file: SetupFile, checkedFor: SetupFile['checkedFor']) => {
    setReading(true);
    try {
      await check({ name: file.name, text: file.text, checkedFor });
    } finally {
      setReading(false);
    }
  };

  const readFile = async (file: File) => {
    if (currency === null || busy) return;
    // Another file: what a Bắt đầu before it failed with is no longer what the screen shows.
    setFailed(null);
    refocus.current = document.activeElement?.id === `${id}-pick`;
    // Refused unread, as Settings → Data does.
    const tooLarge = oversized(file);
    if (tooLarge) return refuse(file.name, currency, tooLarge);
    setReading(true);
    try {
      await check({ name: file.name, text: await backupText(file), checkedFor: currency });
    } catch (error) {
      refuse(file.name, currency, error);
    } finally {
      setReading(false);
    }
  };

  const start = async () => {
    const choice = choiceOf(state);
    if (choice === undefined || busy) return;
    setStarting(true);
    setFailed(null);
    try {
      onOpen(await setup.finish(choice));
    } catch (error) {
      setStarting(false);
      // The file, refused at the end after all, says why as when it was read; else the write failed.
      const { file } = state;
      if (error instanceof DbError && file && choice.source.kind === 'backup') {
        setState((now) => withFile(now, { ...file, result: { ok: false, error } }));
      } else setFailed({ error });
    }
  };

  const go = () => {
    if (busy) return;
    if (step === 3) return void start();
    const after = next(state);
    change(() => after);
    if (needsCheck(after) && after.file && after.currency) void recheck(after.file, after.currency);
  };
  // Enter on a card goes on, as on the main button; Enter held down goes one step too.
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && event.repeat) return event.preventDefault();
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    if (event.target.type !== 'radio') return;
    event.preventDefault();
    if (canGo(state)) go();
  };

  const headingProps = { ref: heading, id: `${id}-h`, tabIndex: -1, className: HEADING };
  const languages: PickCard<Language>[] = (['vi', 'en'] as const).map((each) => ({
    value: each,
    lang: each,
    title: tIn(each, `setup.language.${each}`),
    text: tIn(each, `setup.language.${each}Help`, {
      currencies: CURRENCY_CODES.map(currencyName).join(tIn(each, 'sep.list')),
    }),
  }));
  const body: Record<1 | 2 | 3, ReactNode> = {
    1: (
      <>
        <div>
          <h1 {...headingProps} lang="vi">
            {tIn('vi', 'setup.language.title')}
          </h1>
          <p lang="en" className={SUBTITLE}>
            {tIn('en', 'setup.language.title')}
            {dot}
            <span lang="vi">{tIn('vi', 'setup.language.help')}</span>
            {dot}
            {tIn('en', 'setup.language.help')}
          </p>
        </div>
        <PickCards
          labelledBy={`${id}-h`}
          columns={2}
          options={languages}
          value={language}
          onChange={(each) => change((now) => pickLanguage(now, each))}
        />
      </>
    ),
    2: (
      <>
        <div>
          <h1 {...headingProps}>{say('setup.currency.title')}</h1>
          <p className={SUBTITLE}>{say('setup.currency.help')}</p>
        </div>
        <PickCards
          labelledBy={`${id}-h`}
          describedBy={language === 'vi' ? `${id}-off` : undefined}
          columns={4}
          options={currencyCards(language).map((card) => ({
            value: card.code,
            title: card.chip,
            aside: say(card.name),
            text: card.example.join(dot),
            figure: true,
            disabled: card.disabled,
          }))}
          value={currency}
          onChange={(code) => change((now) => pickCurrency(now, code))}
        />
        {language === 'vi' && (
          <p id={`${id}-off`} className="m-0 text-sm text-fg-2">
            {say('setup.currency.off')}
          </p>
        )}
        {currency === 'EUR' && (
          <p
            className={`${ALERT} items-baseline bg-info/11 text-sm text-fg-2 inset-ring inset-ring-info/34`}
          >
            <Mark of="info" stroke={2} className="size-3.25 shrink-0 self-center text-info" />
            {say('setup.currency.eur')}
          </p>
        )}
      </>
    ),
    3: (
      <>
        <div>
          <h1 {...headingProps}>{say('setup.data.title')}</h1>
          <p className={SUBTITLE}>{say('setup.data.help')}</p>
        </div>
        <PickCards
          labelledBy={`${id}-h`}
          columns={3}
          options={SOURCES.map((source) => ({
            value: source,
            title: say(`setup.data.${source}`),
            text: say(`setup.data.${source}Help`, { currency: currencyName(currency ?? 'VND') }),
            // The others off while a file is read or Bắt đầu runs, as the buttons of the foot; the one
            // chosen keeps the focus it may hold (review of PR 1885).
            disabled: busy && source !== state.source,
          }))}
          value={state.source}
          onChange={(source) => change((now) => pickSource(now, source))}
        />
        {state.source === 'backup' && (
          <FileBox
            state={state}
            reading={reading}
            busy={busy}
            say={say}
            pickId={`${id}-pick`}
            onPick={() => input.current?.click()}
            onCurrency={() => change((now) => toStep(now, 2))}
          />
        )}
        <input
          ref={input}
          type="file"
          accept=".p2cbackup"
          hidden
          aria-label={say('setup.data.backup')}
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Cleared so that choosing the same file again reads it again.
            event.target.value = '';
            if (file) void readFile(file);
          }}
        />
        {failed && (
          <Note tone="danger" title={say('setup.failed')} help={say('setup.failedHelp')}>
            {/* What it rejected with: a write the storage refused, or what failed before it. */}
            <span className="mt-1.5 text-sm text-fg-2 select-text wrap-anywhere">
              {say('storage.technicalDetail')}{' '}
              <code>
                {failed.error instanceof Error ? failed.error.message : String(failed.error)}
              </code>
            </span>
          </Note>
        )}
      </>
    ),
  };

  const off = !canGo(state) || busy;
  const screen = (
    <main className="flex h-screen flex-col bg-surface-0" onKeyDown={onKey}>
      {/* In the macOS exe the window's three buttons sit over the top, which moves the window, as
          the top of the sidebar does (VA5); the ground is solid, as the mockup's. */}
      <div data-tauri-drag-region={macDragRegion('deep')} className="flex flex-col gap-3 px-7 pt-4">
        <div aria-hidden="true" data-slot="window-controls" className="window-controls" />
        <div className="flex items-center gap-4.5">
          <Brand />
          <ol
            aria-label={say('setup.steps')}
            className="m-0 ml-auto flex list-none items-center gap-2.5 p-0 text-sm whitespace-nowrap text-fg-2"
          >
            {STEPS.map((name, index) => {
              const n = index + 1;
              const tone =
                n === step
                  ? 'bg-accent-fill text-on-accent'
                  : n < step
                    ? 'bg-accent-soft text-accent'
                    : 'inset-ring inset-ring-border-control';
              return (
                <li
                  key={name}
                  aria-current={n === step ? 'step' : undefined}
                  className={`inline-flex items-center gap-2 ${n === step ? 'font-semibold text-fg' : ''}`}
                >
                  {index > 0 && (
                    <span
                      aria-hidden="true"
                      className="mr-0.5 w-6.5 border-t border-border-strong"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`grid size-5.5 place-items-center rounded-full text-xs font-bold tabular-nums ${tone}`}
                  >
                    {n < step ? <Mark of="check" className="size-3" /> : n}
                  </span>
                  {say(`setup.step.${name}`)}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-7 pt-7.5 pb-5">
        <div className="mx-auto flex w-full max-w-215 flex-col gap-4">
          {restart && (
            <Note
              tone="info"
              title={say('setup.restart.title')}
              help={
                restart.backup
                  ? say('setup.restart.help', { file: restart.backup })
                  : say('setup.restart.helpWeb')
              }
            >
              <span className="mt-2 flex">
                <Button size="sm" aria-disabled={busy || undefined} onClick={restart.onBack}>
                  {say('setup.restart.back')}
                </Button>
              </span>
            </Note>
          )}
          <div ref={column} className="flex flex-col gap-4">
            {body[step]}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2.5 border-t border-hairline px-7 pt-3.5 pb-5 text-sm text-fg-2">
        {step === 3 && (
          <span className="flex items-center gap-1.5">
            <span className={CHIP}>{tIn(language, `setup.language.${language}`)}</span>
            {currency && <span className={CHIP}>{currencyName(currency)}</span>}
            <span>{say('setup.nothingWritten')}</span>
          </span>
        )}
        <span className="flex-1" />
        {step > 1 && (
          <Button disabled={busy} {...press('back', () => change(back))}>
            {say('setup.back')}
          </Button>
        )}
        <Button variant="primary" aria-disabled={off || undefined} {...press('go', go)}>
          {step < 3 ? say('setup.next') : say(starting ? 'setup.starting' : 'setup.start')}
        </Button>
      </div>
    </main>
  );
  if (!restart) return screen;
  // Over the app, which stays as it was under it for Quay về: a modal dialog, so that neither the
  // focus nor a key of the app (⌘K) reaches it. Escape leaves it open: Chromium lets a page refuse
  // it only while the user has activation left, then closes the dialog anyway (DR-58, as `Dialog`
  // of @p2c/ui), so it opens again at once, the focus where it was.
  return (
    <dialog
      ref={layer}
      aria-labelledby={`${id}-h`}
      onCancel={(event) => {
        escaped.current = document.activeElement;
        event.preventDefault();
      }}
      onClose={(event) => {
        const dialog = event.currentTarget;
        if (!dialog.isConnected) return;
        dialog.showModal();
        const back = escaped.current;
        (back instanceof HTMLElement && dialog.contains(back) ? back : heading.current)?.focus();
      }}
      className="m-0 h-screen max-h-none w-screen max-w-none border-0 bg-transparent p-0 text-fg"
    >
      {screen}
    </dialog>
  );
}

/** The two buttons of the foot: Quay lại, and Tiếp tục or Bắt đầu. */
type Foot = 'back' | 'go';

/**
 * The presses of the buttons of the foot, one step each (`pressGoesOn`): `press(foot, act)` gives
 * the props of the button that runs `act`. It notes when the step changed, and whether a hovering
 * pointer came onto each button or left it since (a touch screen has no hover and fires
 * `pointerenter` / `pointerleave` around every tap, so touch waits out `DOUBLE_PRESS_MS`; DS-101).
 */
function useFootPresses(step: SetupStep) {
  const shown = useRef(step);
  const change = useRef<{ at: number; moved: Record<Foot, boolean> } | null>(null);
  const pointer = useRef<Record<Foot, string>>({ back: '', go: '' });
  useLayoutEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    change.current = { at: performance.now(), moved: { back: false, go: false } };
  }, [step]);
  return (foot: Foot, act: () => void) => {
    const moved = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (change.current) change.current.moved[foot] = true;
    };
    return {
      onPointerEnter: moved,
      onPointerLeave: moved,
      onPointerDown: (event: PointerEvent) => {
        pointer.current[foot] = event.pointerType;
      },
      onClick: (event: MouseEvent) => {
        const down = pointer.current[foot];
        pointer.current[foot] = '';
        const native = event.nativeEvent;
        const type =
          'pointerType' in native && typeof native.pointerType === 'string' && native.pointerType
            ? native.pointerType
            : down;
        const last = change.current;
        const seen = last && { at: last.at, moved: type !== 'touch' && last.moved[foot] };
        if (pressGoesOn(event.detail, performance.now(), seen)) act();
      },
    };
  };
}

/**
 * "Hiện" of a step (chuyen-dong.html `#where`: "Thiết lập ban đầu · Sang bước kế, quay lại bước
 * trước · Hiện"; `#hien`): the blocks of the step just shown rise in their order, as the parts of
 * a screen of the shell do (`useRise` of AppShell, `[data-rise]` of theme.css, which "Giảm chuyển
 * động" stills). The first step is there at once, as the screen the app opens on.
 */
function useStepRise(column: RefObject<HTMLElement | null>, step: SetupStep) {
  const shown = useRef(step);
  useLayoutEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    // The notice of G-09a stays from step to step, outside the column; the file field is hidden.
    const parts = [...(column.current?.children ?? [])].filter(
      (part): part is HTMLElement => part instanceof HTMLElement && !part.hidden,
    );
    parts.forEach((part, index) => {
      part.style.setProperty('--rise-step', String(riseStep(index)));
      // Taken off and put back, so that a block kept from the step before rises again.
      part.removeAttribute('data-rise');
      void part.offsetWidth;
      part.setAttribute('data-rise', '');
    });
    const settled = setTimeout(() => {
      for (const part of parts) part.removeAttribute('data-rise');
    }, RISE_MS);
    return () => clearTimeout(settled);
  }, [column, step]);
}

/**
 * A note of the setup (ui2.css `.alert`): its mark, what happened, what to do, then more. Red for
 * what went wrong, an alert; blue for the notice of Thiết lập lại.
 */
function Note({
  tone,
  title,
  help,
  children,
}: {
  tone: 'danger' | 'info';
  title: string;
  help: string;
  children?: ReactNode;
}) {
  const danger = tone === 'danger';
  return (
    <div
      role={danger ? 'alert' : undefined}
      className={`${ALERT} ${danger ? 'bg-danger/12 inset-ring-danger/35' : 'bg-info/11 inset-ring-info/34'} inset-ring`}
    >
      <Mark
        of={danger ? 'alert' : 'info'}
        stroke={2}
        className={`mt-0.5 size-4 shrink-0 ${danger ? 'text-danger' : 'text-info'}`}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <b className="font-semibold">{title}</b>
        <span className="text-fg-2">{help}</span>
        {children}
      </div>
    </div>
  );
}

const HEADING = 'm-0 text-2xl leading-tight font-bold tracking-tight outline-none';
const SUBTITLE = 'm-0 mt-1.75 text-md text-fg-2';
const CHIP = 'rounded-chip bg-fill-2 px-2 py-0.5 text-fg';

interface FileBoxProps {
  readonly state: SetupState;
  readonly reading: boolean;
  /** A file is read or Bắt đầu runs: its buttons wait (`busy` of the screen). */
  readonly busy: boolean;
  readonly say: (key: MessageKey, params?: MessageParams) => string;
  /** The id of the button that chooses a file, whichever of the box's places it is drawn in. */
  readonly pickId: string;
  readonly onPick: () => void;
  readonly onCurrency: () => void;
}

/**
 * The backup file of the data step (mockup `#wizard` "File backup khác tiền tệ", `#states`): a
 * button to choose one; what it holds once read for the currency; or why it is refused, with the
 * way back to Currency for one in another currency.
 */
function FileBox({ state, reading, busy, say, pickId, onPick, onCurrency }: FileBoxProps) {
  const { file, currency, language } = state;
  const read = file && file.checkedFor === currency ? file.result : null;
  const pick = (label: MessageKey, size?: 'sm') => (
    <Button id={pickId} size={size} aria-disabled={busy || undefined} onClick={onPick}>
      {say(reading ? 'setup.file.reading' : label)}
    </Button>
  );
  if (!file || !read) return <div>{pick('setup.file.pick')}</div>;
  if (!read.ok) {
    const refusal = refusalOf(read.error, language);
    return (
      <Note
        tone="danger"
        title={say(refusal.title.key, refusal.title.params)}
        help={say(refusal.help.key, refusal.help.params)}
      >
        <span className="mt-2 flex gap-2">
          {pick('setup.file.again', 'sm')}
          {refusal.toCurrency && (
            <Button size="sm" aria-disabled={busy || undefined} onClick={onCurrency}>
              {say('setup.file.toCurrency')}
            </Button>
          )}
        </span>
      </Note>
    );
  }
  const { preview } = read;
  const facts: [MessageKey, string][] = [
    ['setup.file.name', file.name],
    ['setup.file.exportedAt', formatLocalDateTime(new Date(preview.exportedAt))],
    ['setup.file.currency', currencyName(file.checkedFor)],
    [
      'setup.file.inFile',
      [
        say('setup.file.teams', { teams: preview.counts.teams }),
        say('setup.file.people', { people: preview.counts.people }),
        say('setup.file.customers', { customers: preview.counts.customers }),
      ].join(` ${say('sep.dot')} `),
    ],
  ];
  return (
    <div className="flex flex-col items-start gap-2.5">
      <dl className="card m-0 flex w-full flex-col gap-1 rounded-card px-4 py-3 text-sm text-fg-2 tabular-nums">
        {facts.map(([term, value]) => (
          <div key={term} className="flex gap-3.5">
            <dt className="w-24 shrink-0">{say(term)}</dt>
            <dd className="m-0 min-w-0 font-semibold break-all text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      {pick('setup.file.again', 'sm')}
    </div>
  );
}
