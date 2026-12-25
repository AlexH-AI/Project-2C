import { languageFor, type CurrencyCode, type Language } from '@p2c/domain';
import type { PersistQueue } from '../data/persist-queue';

/**
 * Where this machine keeps its language: the webview's storage, never the database, so importing
 * a backup or sharing the file between two machines leaves each one's choice (ADR-0018 §1).
 */
export const LANGUAGE_KEY = 'p2c.language';

/** The part of the webview's `localStorage` the language needs. */
export type LanguageStorage = Pick<Storage, 'getItem' | 'setItem'>;

// Reached inside `try`: storage can be missing or throw (private mode, blocked site data, Vitest).
const webStorage = (): LanguageStorage => window.localStorage;

/**
 * The language this machine stored, or `undefined`: nothing stored, a value not known, or
 * storage that throws. The app opens either way.
 */
export function readStoredLanguage(
  storage: () => LanguageStorage = webStorage,
): Language | undefined {
  try {
    const value = storage().getItem(LANGUAGE_KEY);
    return value === 'vi' || value === 'en' ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Stores this machine's language; false when its storage refuses (private mode, blocked data). */
export function storeLanguage(
  language: Language,
  storage: () => LanguageStorage = webStorage,
): boolean {
  try {
    storage().setItem(LANGUAGE_KEY, language);
    return true;
  } catch {
    return false;
  }
}

/**
 * The language to show (ADR-0018 §1): Vietnamese only for VND data. Data in another currency
 * shows English, keeping what the machine stored; for VND data the stored language, else
 * Vietnamese.
 */
export function resolveLanguage(stored: Language | undefined, currency: CurrencyCode): Language {
  return languageFor(currency, stored ?? 'vi');
}

/*
 * The currency of the data and the language of this run (ADR-0018 §1, §2): the one place the app
 * picks them. Money is shown through `routes/money-view.ts`, which passes them to `@p2c/domain`.
 * Until the data opened — the loading line, a start that failed — VND and the machine's language.
 */
let currency: CurrencyCode = 'VND';
let language: Language = resolveLanguage(readStoredLanguage(), currency);

/** The currency of the data: the `currency` key of the database that opened. */
export const dataCurrency = (): CurrencyCode => currency;

/** The language of this run. */
export const appLanguage = (): Language => language;

/**
 * Takes the currency of the data once it opened, and the language that goes with it: once a run,
 * as the data opens, before the screens load: by `main.tsx` for data that opened, by the setup's
 * `finish` (data/app-data.ts) for a new database. Nothing tells the screens of a later call: what
 * they have drawn would stay in the language before it.
 */
export function setDataCurrency(next: CurrencyCode, stored = readStoredLanguage()): void {
  currency = next;
  language = resolveLanguage(stored, next);
}

export interface ChangeLanguagePorts {
  /** The app's save queue (`AppData.saves`). */
  readonly saves: Pick<PersistQueue, 'flush'>;
  /** Whether work a reload would drop runs in the background: an AI request, an export, a backup. */
  readonly working: () => boolean;
  readonly storage?: () => LanguageStorage;
  /** Reloads the interface; the data stays as saved. */
  readonly reload?: () => void;
}

/** Why the language stayed: work runs, the last changes are not on disk, or it was not stored. */
export type LanguageRefusal = 'working' | 'unsaved' | 'notStored';

/**
 * Settings → Ngôn ngữ / Language: saves what is still waiting, a replace of the data included, as
 * closing the window does, then stores `language` and reloads the interface: one language for the
 * whole of a run (ADR-0018 §1). Gives why it did not, nothing reloaded and the language stored left
 * as it was: while work runs, whose result a reload would drop unsaid (Owner 13/12/2026), when a
 * save fails, or when the language cannot be stored.
 */
export async function changeLanguage(
  language: Language,
  {
    saves,
    working,
    storage = webStorage,
    reload = () => window.location.reload(),
  }: ChangeLanguagePorts,
): Promise<LanguageRefusal | undefined> {
  if (working()) return 'working';
  // Stored only once saved: a failed save leaves the language in use for this run and the next.
  try {
    await saves.flush();
  } catch {
    return 'unsaved';
  }
  // The app stays in use while it saves: work may have started since.
  if (working()) return 'working';
  if (!storeLanguage(language, storage)) return 'notStored';
  reload();
  return undefined;
}
