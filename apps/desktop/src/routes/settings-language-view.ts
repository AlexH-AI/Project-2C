import { languageFor, type CurrencyCode, type Language } from '@p2c/domain';
import type { RunningAiJob } from '../data/ai-jobs';
import { joinParts, t, tIn } from '../i18n';
import type { LanguageRefusal } from '../i18n/language';
import { jobText, type BackgroundJob } from '../shell/background-jobs';
import { currencyName } from './money-view';

/*
 * Settings → Ngôn ngữ / Language (G-16b; mockup ngon-ngu-tien-te.html #settings, #states): the two
 * cards, what keeps the language from changing, and the block that says so.
 */

export interface LanguageCard {
  readonly language: Language;
  /** The language by its own name, the same in both. */
  readonly name: string;
  readonly inUse: boolean;
  /** In place, but not with the currency of the data: `text` says why (ADR-0018 §1). */
  readonly off: boolean;
  readonly text: string;
}

export const languageCards = (inUse: Language, currency: CurrencyCode): LanguageCard[] =>
  (['vi', 'en'] as const).map((language) => {
    const off = languageFor(currency, language) !== language;
    return {
      language,
      name: tIn(language, `setup.language.${language}`),
      inUse: language === inUse,
      off,
      text: off
        ? t('settings.language.viOff', { currency: currencyName(currency) })
        : t(`settings.language.${language}Help`),
    };
  });

/** An AI request "Lưu ý" does not show, by the kind of its key; an analysis is a job there too. */
const AI_WORK = {
  extraction: 'settings.language.extraction',
  check: 'settings.language.check',
} as const;

/**
 * The work a reload would drop, each by what it does: the jobs of "Lưu ý" that run, in its words,
 * then the AI requests it does not show. One given Hủy counts until its request has ended (§5.2).
 * `nameOf`: the customer of an analysis as the window shows them, masked or not.
 */
export function runningWork(
  jobs: readonly BackgroundJob[],
  ai: readonly RunningAiJob[],
  nameOf: (customerId: string | undefined) => string,
): string[] {
  const shown = jobs
    .filter((job) => job.state === 'running')
    .map((job) => jobText(job, nameOf(job.customerId)));
  const others = ai.flatMap(({ key, cancelled }) => {
    if (cancelled) return [t('settings.language.cancelling')];
    const kind = key.split(':')[0]!;
    return Object.hasOwn(AI_WORK, kind) ? [t(AI_WORK[kind as keyof typeof AI_WORK])] : [];
  });
  return [...shown, ...others];
}

/**
 * What the block "Chưa đổi được ngôn ngữ" says under its title, for as long as it holds: until the
 * work that runs has ended, or the changes are saved. A language not stored stays said.
 */
export function noticeOf(
  refusal: LanguageRefusal | undefined,
  work: readonly string[],
  saveFailed: boolean,
): string | null {
  if (refusal === 'working' && work.length > 0) {
    return t('settings.language.working', { work: joinParts(work) });
  }
  if (refusal === 'unsaved' && saveFailed) return t('settings.language.unsaved');
  return refusal === 'notStored' ? t('settings.language.notStored') : null;
}
