import { DbError } from '@p2c/db';
import {
  CURRENCY_CODES,
  formatMoney,
  formatMoneyCompact,
  languageFor,
  type CurrencyCode,
  type Language,
} from '@p2c/domain';
import type { BackupPreview, SetupChoice, SetupSource } from '../data/app-data';
import type { MessageKey, MessageParams } from '../i18n';
import { currencyName } from '../routes/money-view';

/*
 * The setup of a new database (ADR-0018 §7; mockup ngon-ngu-tien-te.html #wizard, layout A: a
 * step a screen): language, then currency, then where the data comes from. Nothing is written
 * until `finish` (`AppSetup` of data/app-data.ts); the screen holds the choices meanwhile.
 */

export type SetupStep = 1 | 2 | 3;

export type SourceKind = SetupSource['kind'];

/** A backup file the data step read, and what reading it for a currency came to. */
export interface SetupFile {
  readonly name: string;
  /** Left out for a file refused unread, over the size cap: there is nothing to read again. */
  readonly text?: string;
  /** The currency the file was read for: the one picked then. */
  readonly checkedFor: CurrencyCode;
  readonly result:
    | { readonly ok: true; readonly preview: BackupPreview }
    | { readonly ok: false; readonly error: unknown };
}

export interface SetupState {
  readonly step: SetupStep;
  readonly language: Language;
  /** `null` until one is picked: English picks none beforehand (#ask point 2, the mockup's rules). */
  readonly currency: CurrencyCode | null;
  readonly source: SourceKind;
  readonly file: SetupFile | null;
}

/** The machine's language: Vietnamese when the webview's starts with `vi`, else English. */
export const machineLanguage = (navigatorLanguage: string): Language =>
  /^vi(?:-|$)/i.test(navigatorLanguage) ? 'vi' : 'en';

/**
 * Where the setup starts: the language this machine stored (`p2c.language`), else the machine's
 * own (#ask point 2: "A · Theo máy"); VND with Vietnamese, the only currency it goes with; the
 * sample data (#ask point 4: "A · Dữ liệu mẫu").
 */
export function firstSetup(stored: Language | undefined, navigatorLanguage: string): SetupState {
  const language = stored ?? machineLanguage(navigatorLanguage);
  return { step: 1, language, currency: currencyWith(language), source: 'demo', file: null };
}

/** The currency picked beforehand for a language: VND for Vietnamese, none for English. */
const currencyWith = (language: Language): CurrencyCode | null =>
  language === 'vi' ? 'VND' : null;

/**
 * Another language: Vietnamese goes with VND alone, so the currency goes back to VND; English then
 * has none picked, as when the setup starts in English (the mockup's wizard).
 */
export const pickLanguage = (state: SetupState, language: Language): SetupState =>
  language === state.language ? state : inCurrency({ ...state, language }, currencyWith(language));

/** A currency the language goes with (ADR-0018 §1); another one changes nothing. */
export const pickCurrency = (state: SetupState, currency: CurrencyCode): SetupState =>
  goesWith(currency, state.language) ? inCurrency(state, currency) : state;

/**
 * Another currency. A file read stays, to be read again for it (`needsCheck`); one refused unread,
 * over the size cap in every currency, goes, so the data step never shows it as not chosen yet
 * (review of PR 1885).
 */
const inCurrency = (state: SetupState, currency: CurrencyCode | null): SetupState => ({
  ...state,
  currency,
  file: currency !== state.currency && state.file?.text === undefined ? null : state.file,
});

const goesWith = (currency: CurrencyCode, language: Language) =>
  languageFor(currency, language) === language;

/** Another source; the file read for the backup one goes with it, as in the mockup. */
export const pickSource = (state: SetupState, source: SourceKind): SetupState =>
  source === state.source ? state : { ...state, source, file: null };

export const withFile = (state: SetupState, file: SetupFile): SetupState => ({ ...state, file });

/**
 * Whether the step lets the user go on: the language always, the currency once one is picked, the
 * data once it can start: blank and the sample data at once, a backup once it was read for the
 * currency picked now.
 */
export function canGo(state: SetupState): boolean {
  if (state.step === 1) return true;
  if (state.currency === null) return false;
  if (state.step === 2 || state.source !== 'backup') return true;
  const { file } = state;
  return file !== null && file.result.ok && file.checkedFor === state.currency;
}

/** The next step, when the step lets the user go on. */
export const next = (state: SetupState): SetupState =>
  state.step < 3 && canGo(state) ? toStep(state, (state.step + 1) as SetupStep) : state;

/** The step before; every choice is kept. */
export const back = (state: SetupState): SetupState =>
  state.step > 1 ? toStep(state, (state.step - 1) as SetupStep) : state;

/** A step, every choice kept: "Quay lại bước Tiền tệ" of a file in another currency goes to 2. */
export const toStep = (state: SetupState, step: SetupStep): SetupState => ({ ...state, step });

/**
 * Whether the file of the data step must be read again: its currency changed since it was read,
 * as after "Quay lại bước Tiền tệ". A file refused unread has nothing to read.
 */
export const needsCheck = (state: SetupState): boolean =>
  state.step === 3 &&
  state.source === 'backup' &&
  state.file?.text !== undefined &&
  state.file.checkedFor !== state.currency;

/** What `finish` gets, once the setup can start; `undefined` before. */
export function choiceOf(state: SetupState): SetupChoice | undefined {
  const { step, language, currency, file } = state;
  if (step !== 3 || currency === null || !canGo(state)) return undefined;
  const source: SetupSource =
    state.source === 'backup' ? { kind: 'backup', text: file?.text ?? '' } : { kind: state.source };
  return { language, currency, source };
}

export interface CurrencyCard {
  readonly code: CurrencyCode;
  /** As a sentence names it: `VNĐ`, `USD` (`currencyName`). */
  readonly chip: string;
  /** Its name, in words of the language shown. */
  readonly name: MessageKey;
  /** How the app writes an amount in it: the full form, then the compact one. */
  readonly example: readonly [string, string];
  /** Not with the language chosen: Vietnamese goes with VND only (ADR-0018 §1). */
  readonly disabled: boolean;
}

/** The amounts of the examples, in the smallest unit: đồng, or cents (mockup `egOf`). */
const EXAMPLES = { VND: [3_000_000, 1_900_000_000], cents: [125_050, 25_000_000] } as const;

/**
 * The cards of the currency step, the domain's seven in its order, each saying how the app writes
 * an amount in it (#ask point 3); in Vietnamese, the six with cents cannot be picked.
 */
export const currencyCards = (language: Language): CurrencyCard[] =>
  CURRENCY_CODES.map((code) => {
    const [full, compact] = code === 'VND' ? EXAMPLES.VND : EXAMPLES.cents;
    const shown = languageFor(code, language);
    return {
      code,
      chip: currencyName(code),
      name: `setup.currency.name.${code}`,
      example: [formatMoney(full, code), formatMoneyCompact(compact, code, shown)],
      disabled: shown !== language,
    };
  });

/** A sentence of the setup: its key and slots, put in words in the language shown. */
export interface Sentence {
  readonly key: MessageKey;
  readonly params?: MessageParams;
}

export interface Refusal {
  readonly title: Sentence;
  readonly help: Sentence;
  /** A file in another currency: the way back to the currency step goes with it. */
  readonly toCurrency: boolean;
}

/**
 * Why the data step refuses a file (mockup `#wizard`, `#states`), by the code of its `DbError`, as
 * Settings → Data's 10b does: newer than the app, over the size cap, in another currency, or not a
 * backup of the app. A read that failed for another cause is not the file's fault.
 */
export function refusalOf(error: unknown, language: Language): Refusal {
  if (!(error instanceof DbError)) {
    return {
      title: { key: 'setup.file.readFailed' },
      help: { key: 'setup.file.readFailedHelp' },
      toCurrency: false,
    };
  }
  const { code, params } = error;
  if (code === 'BACKUP_CURRENCY_MISMATCH') {
    const file = params?.file as CurrencyCode;
    // Vietnamese says the file's currency needs English, but for VND.
    const english = !goesWith(file, language);
    const named = {
      file: currencyName(file),
      expected: currencyName(params?.expected as CurrencyCode),
    };
    return {
      title: { key: 'setup.file.otherCurrency', params: named },
      help: {
        key: english ? 'setup.file.otherCurrencyHelpEnglish' : 'setup.file.otherCurrencyHelp',
        params: named,
      },
      toCurrency: true,
    };
  }
  const [title, help] =
    code === 'SCHEMA_TOO_NEW'
      ? (['setup.file.tooNew', 'setup.file.tooNewHelp'] as const)
      : code === 'BACKUP_TOO_LARGE'
        ? (['setup.file.tooLarge', 'setup.file.tooLargeHelp'] as const)
        : (['setup.file.invalid', 'setup.file.invalidHelp'] as const);
  return { title: { key: title, params }, help: { key: help, params }, toCurrency: false };
}
