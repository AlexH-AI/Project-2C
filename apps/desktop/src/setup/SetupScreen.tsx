import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { DbError, MAX_BACKUP_BYTES } from '@p2c/db';
import { CURRENCY_CODES, formatLocalDateTime, type Language } from '@p2c/domain';
import { Button, Mark, PickCards, type PickCard } from '@p2c/ui';
import type { AppData, AppSetup } from '../data/app-data';
import { tIn, type MessageKey, type MessageParams } from '../i18n';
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
  refusalOf,
  toStep,
  withFile,
  type SetupFile,
  type SetupState,
  type SourceKind,
} from './setup-view';

const STEPS = ['language', 'currency', 'data'] as const;
const SOURCES: readonly SourceKind[] = ['blank', 'demo', 'backup'];

/** An alert of the setup (ui2.css `.alert`): a mark, what happened, then what to do. */
const ALERT = 'flex gap-2.5 rounded-field px-3.25 py-2.75 text-md';
const DANGER = `${ALERT} bg-danger/12 inset-ring inset-ring-danger/35`;

interface SetupScreenProps {
  readonly setup: AppSetup;
  /** The language this machine stored (`p2c.language`), if any. */
  readonly stored: Language | undefined;
  /** The webview's language, `navigator.language`. */
  readonly machine: string;
  /** The data the setup opened: the app loads on it. */
  readonly onOpen: (data: AppData) => void;
  /**
   * A notice at the top of every step: "Thiết lập lại từ đầu" (G-09a) says there that the data in
   * use stays as it is, with the way back to it (mockup `#wizard`, "Khi tới từ Thiết lập lại").
   */
  readonly notice?: ReactNode;
}

/**
 * The setup of a new database (mockup ngon-ngu-tien-te.html #wizard, layout A; #states): a step a
 * screen, its number at the top right, Quay lại at the foot. It speaks the language its first step
 * picks, at once; nothing is written until Bắt đầu, which stays on the data step when it fails.
 */
export function SetupScreen({ setup, stored, machine, onOpen, notice }: SetupScreenProps) {
  const [state, setState] = useState<SetupState>(() => firstSetup(stored, machine));
  const [reading, setReading] = useState(false);
  const [starting, setStarting] = useState(false);
  // What a Bắt đầu that failed rejected with, shown as its technical detail.
  const [failed, setFailed] = useState<{ error: unknown } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { step, language, currency } = state;
  const say = (key: MessageKey, params?: MessageParams) => tIn(language, key, params);
  const dot = ` ${say('sep.dot')} `;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  // A new step takes the focus to its heading; the first one leaves it where the page put it.
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);

  // While Bắt đầu runs, the choices it took stay as they are; while a file is read, the currency
  // it is read for stays too.
  const change = (to: (state: SetupState) => SetupState) => {
    if (starting || reading) return;
    setFailed(null);
    setState(to);
  };

  const check = async (file: Omit<SetupFile, 'result'>) => {
    let result: SetupFile['result'];
    try {
      result = { ok: true, preview: await setup.checkBackup(file.text ?? '', file.checkedFor) };
    } catch (error) {
      result = { ok: false, error };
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
    if (currency === null) return;
    // Refused unread, as Settings → Data does: reading a file this big would freeze the app.
    if (file.size > MAX_BACKUP_BYTES) {
      const error = new DbError('BACKUP_TOO_LARGE', { limitMb: MAX_BACKUP_BYTES / 1024 / 1024 });
      change((now) =>
        withFile(now, { name: file.name, checkedFor: currency, result: { ok: false, error } }),
      );
      return;
    }
    setReading(true);
    try {
      await check({ name: file.name, text: await file.text(), checkedFor: currency });
    } catch (error) {
      change((now) =>
        withFile(now, { name: file.name, checkedFor: currency, result: { ok: false, error } }),
      );
    } finally {
      setReading(false);
    }
  };

  const start = async () => {
    const choice = choiceOf(state);
    if (choice === undefined || starting) return;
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
    if (step === 3) return void start();
    const after = next(state);
    change(() => after);
    if (needsCheck(after) && after.file && after.currency) void recheck(after.file, after.currency);
  };
  // Enter on a card goes on, as on the main button.
  const onKey = (event: KeyboardEvent) => {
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
          }))}
          value={state.source}
          onChange={(source) => change((now) => pickSource(now, source))}
        />
        {state.source === 'backup' && (
          <FileBox
            state={state}
            reading={reading}
            say={say}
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
          <div role="alert" className={DANGER}>
            <Mark of="alert" stroke={2} className="mt-0.5 size-4 shrink-0 text-danger" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <b className="font-semibold">{say('setup.failed')}</b>
              <span className="text-fg-2">{say('setup.failedHelp')}</span>
              {/* What it rejected with: a write the storage refused, or what failed before it. */}
              <span className="mt-1.5 text-sm text-fg-2 select-text wrap-anywhere">
                {say('setup.technicalDetail')}{' '}
                <code>
                  {failed.error instanceof Error ? failed.error.message : String(failed.error)}
                </code>
              </span>
            </div>
          </div>
        )}
      </>
    ),
  };

  const off = !canGo(state) || starting;
  return (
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
          {notice}
          {body[step]}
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
          <Button disabled={starting || reading} onClick={() => change(back)}>
            {say('setup.back')}
          </Button>
        )}
        <Button variant="primary" aria-disabled={off || undefined} onClick={() => !off && go()}>
          {step < 3 ? say('setup.next') : say(starting ? 'setup.starting' : 'setup.start')}
        </Button>
      </div>
    </main>
  );
}

const HEADING = 'm-0 text-2xl leading-tight font-bold tracking-tight outline-none';
const SUBTITLE = 'm-0 mt-1.75 text-md text-fg-2';
const CHIP = 'rounded-chip bg-fill-2 px-2 py-0.5 text-fg';

interface FileBoxProps {
  readonly state: SetupState;
  readonly reading: boolean;
  readonly say: (key: MessageKey, params?: MessageParams) => string;
  readonly onPick: () => void;
  readonly onCurrency: () => void;
}

/**
 * The backup file of the data step (mockup `#wizard` "File backup khác tiền tệ", `#states`): a
 * button to choose one; what it holds once read for the currency; or why it is refused, with the
 * way back to Currency for one in another currency.
 */
function FileBox({ state, reading, say, onPick, onCurrency }: FileBoxProps) {
  const { file, currency, language } = state;
  const read = file && file.checkedFor === currency ? file.result : null;
  const pick = (label: MessageKey, size?: 'sm') => (
    <Button size={size} aria-disabled={reading || undefined} onClick={() => !reading && onPick()}>
      {say(reading ? 'setup.file.reading' : label)}
    </Button>
  );
  if (!file || !read) return <div>{pick('setup.file.pick')}</div>;
  if (!read.ok) {
    const refusal = refusalOf(read.error, language);
    return (
      <div role="alert" className={DANGER}>
        <Mark of="alert" stroke={2} className="mt-0.5 size-4 shrink-0 text-danger" />
        <div className="flex flex-col gap-0.5">
          <b className="font-semibold">{say(refusal.title.key, refusal.title.params)}</b>
          <span className="text-fg-2">{say(refusal.help.key, refusal.help.params)}</span>
          <span className="mt-2 flex gap-2">
            {pick('setup.file.again', 'sm')}
            {refusal.toCurrency && (
              <Button size="sm" onClick={onCurrency}>
                {say('setup.file.toCurrency')}
              </Button>
            )}
          </span>
        </div>
      </div>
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
