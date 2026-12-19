import {
  CURRENCIES,
  compactMoneyParts,
  formatMoney,
  formatMoneyCompact,
  formatMoneyDelta,
  formatMoneyNumber,
  normalizeText,
  parseMoney,
  thousandsMeant,
  type CurrencyCode,
  type Language,
  type Money,
  type MoneyParseError,
  type MoneyParseResult,
} from '@p2c/domain';
import { currencyKey, t, type MessageKey } from '../i18n';
import { appLanguage, dataCurrency } from '../i18n/language';

/*
 * Money as the app shows it: in the currency of the data and the language of this run, both from
 * `i18n/language.ts` (ADR-0018 §4). Screens call these, never the domain formats with a currency.
 */

/** A currency as a sentence names it: VND as the app writes it, `VNĐ`; the others by code, `USD`. */
export const currencyName = (currency: CurrencyCode): string =>
  currency === 'VND' ? CURRENCIES.VND.symbol : currency;

/** Full form: `3,000,000 VNĐ`. */
export const formatAmount = (amount: Money) => formatMoney(amount, dataCurrency());

/** Compact form for KPIs, charts and narrow columns: `1.9 tỷ`, `500K`, under 1,000 in full. */
export const formatAmountCompact = (amount: Money) =>
  formatMoneyCompact(amount, dataCurrency(), appLanguage());

/** The compact form in its parts: a KPI sets the unit smaller beside the number. */
export const amountCompactParts = (amount: Money) =>
  compactMoneyParts(amount, dataCurrency(), appLanguage());

/** A difference in the compact form, signed with `−` or `+`: `−14.5 tr`. */
export const formatAmountDelta = (amount: Money) =>
  formatMoneyDelta(amount, dataCurrency(), appLanguage());

/**
 * What an amount typed reads as, under its field: "800,000,000 VNĐ (800 tr)", the full form alone
 * when the short one is the same, under 1,000. The case size of a meeting (mockups 6c, 6d), a
 * money trường of KYC (7b, 7c) and a FYP (8a, 8b) read alike (review of PR 838).
 */
export function amountRead(amount: Money): string {
  const full = formatAmount(amount);
  const compact = formatAmountCompact(amount);
  return compact === full ? full : t('money.read', { amount: full, compact });
}

/*
 * A money field (ADR-0018 §5; mockup ngon-ngu-tien-te.html #money): read by the rule of the two
 * marks in the currency of the data, with the units of the interface language. A refusal shows a
 * sentence by its code and the ways of writing that read, which the user picks; the app never
 * applies one (Q11).
 */

/** What a money field reads as typed: an amount, or why not and the ways of writing to offer. */
export const readMoney = (text: string): MoneyParseResult =>
  parseMoney(text, dataCurrency(), appLanguage());

/**
 * A field of an amount above 0 or none (the case size of a meeting, the KPI of a month): none when
 * it shows nothing, as the field reads the text (`normalizeText`, DR6-150); else read as every
 * money field, 0 refused (the db stores only a positive one). A refusal carries the ways of writing
 * to offer (ADR-0018 §5).
 */
export type OptionalAmountRead =
  | null
  | { readonly ok: true; readonly amount: Money }
  | (Omit<MoneyRefusalRead, 'error'> & {
      readonly ok: false;
      readonly error: MoneyParseError | 'notPositive';
    });

export function readOptionalAmount(text: string): OptionalAmountRead {
  if (normalizeText(text) === '') return null;
  const read = readMoney(text);
  if (!read.ok) return read;
  return read.amount > 0 ? read : { ok: false, error: 'notPositive', suggestions: [] };
}

/**
 * What a money field opens with: the number alone, `30,000,000`, as the mockups fill it, since the
 * field writes the currency at its end (forecast.html #dialogs; review of PR 1887). It reads back.
 */
export const amountFieldText = (amount: Money) => formatMoneyNumber(amount, dataCurrency());

/** What such a field opens with: the number, which `readOptionalAmount` reads back; none empty. */
export const optionalAmountText = (amount: Money | null) =>
  amount === null ? '' : amountFieldText(amount);

/**
 * What saving such a field sends of the amount it opened on, `kept`: nothing while it still reads
 * it; else the amount typed, or null once emptied.
 */
export function optionalAmountChange(
  text: string,
  kept: Money | null,
):
  | { readonly ok: true; readonly sent: false }
  | { readonly ok: true; readonly sent: true; readonly amount: Money | null }
  | Extract<OptionalAmountRead, { ok: false }> {
  const read = readOptionalAmount(text);
  if (read && !read.ok) return read;
  const amount = read?.amount ?? null;
  return amount === kept ? { ok: true, sent: false } : { ok: true, sent: true, amount };
}

/** The example in an empty money field: `vd. 500 tr · 1.5 tỷ`, `e.g. 1,250.50 · 250K`. */
export const moneyPlaceholder = (currency: CurrencyCode = dataCurrency()) =>
  t(currencyKey('money.placeholder', currency));

/**
 * The line under every money field in EUR, empty or typed in (mockup #eur, "A · Luôn hiện dưới ô";
 * Owner 12/11): how the app reads the two marks, which a European hand writes the other way round.
 * None in another currency: their users write `1,500.00` already.
 */
export const moneyGuide = (currency: CurrencyCode = dataCurrency()) =>
  currency === 'EUR' ? t('money.guide.eur') : undefined;

/**
 * A refusal of the reading: its code, the ways of writing that read, and what they change of the
 * text typed (`rewrite` of `parseMoney`).
 */
export type MoneyRefusalRead = Pick<
  Extract<MoneyParseResult, { ok: false }>,
  'error' | 'suggestions' | 'rewrite'
>;

/**
 * The sentence under a refused field (mockup #money, table "Câu lỗi của ô tiền"): by the code,
 * money with cents having its own; a text not read but offered another way of writing says what
 * the rule is: of the unit when the offer changes it (`500 Mil` → `500 tr`), else of the marks.
 */
export function refusalKey(
  { error, suggestions, rewrite }: MoneyRefusalRead,
  currency: CurrencyCode = dataCurrency(),
): MessageKey {
  if (error === 'format' && suggestions.length > 0) {
    return rewrite === 'unit' ? 'money.unit' : 'money.mark';
  }
  if (error !== 'format' && error !== 'fraction') return `money.error.${error}`;
  return currencyKey(`money.error.${error}`, currency);
}

/** A way of writing offered under a field: what a click fills it with, and what that reads as. */
export interface MoneySuggestion {
  readonly text: string;
  readonly read: string;
  /** What a screen reader says of its button. */
  readonly label: string;
}

/** Ways of writing offered under a money field, after `lead`: "Có phải là:". */
export interface MoneyOffer {
  readonly lead: string;
  readonly suggestions: readonly MoneySuggestion[];
}

/** What stands under a refused money field: its sentence, then the ways of writing after `lead`. */
export interface FieldRefusal extends MoneyOffer {
  readonly message: string;
}

/** A refusal of the form's own, such as an FYP of 0: its sentence alone, nothing to offer. */
export const sentenceOnly = (message: string): FieldRefusal => ({
  message,
  lead: '',
  suggestions: [],
});

/**
 * What stands under a money field a form refuses (an FYP, a case size): the form's own refusal —
 * `own.code`, such as an FYP of 0 — as its sentence alone, any other as the field refuses it. Every
 * such form refuses 0, so no way of writing 0 is offered: it would lead to that refusal only
 * (review of PR 1887, Owner 19/12/2026).
 */
export function formRefusal<Own extends string>(
  refusal: Omit<MoneyRefusalRead, 'error'> & { readonly error: MoneyParseError | Own },
  typed: string,
  own: { readonly code: Own; readonly message: string },
): FieldRefusal {
  if (refusal.error === own.code) return sentenceOnly(own.message);
  const field = moneyRefusal(refusal as MoneyRefusalRead, typed);
  return { ...field, suggestions: field.suggestions.filter(({ text }) => !readsZero(text)) };
}

/** Whether a way of writing offered reads 0. */
function readsZero(text: string): boolean {
  const read = readMoney(text);
  return read.ok && read.amount === 0;
}

/** A way of writing offered, with what it reads as in full; none when it does not read. */
function suggestionOf(text: string, currency: CurrencyCode, language: Language) {
  const read = parseMoney(text, currency, language);
  if (!read.ok) return [];
  const amount = formatMoney(read.amount, currency);
  return [{ text, read: amount, label: t('money.fill', { text, amount }) }];
}

/**
 * What stands under the field for a refusal of `typed`: the sentence, and each way of writing with
 * the amount it reads as in full, "1.5 tr = 1,500,000 VNĐ" (mockup #money): two to pick one from
 * for an ambiguous amount, else the one meant perhaps.
 */
export function moneyRefusal(
  refusal: MoneyRefusalRead,
  typed: string,
  currency: CurrencyCode = dataCurrency(),
  language: Language = appLanguage(),
): FieldRefusal {
  const suggestions = refusal.suggestions.flatMap((text) => suggestionOf(text, currency, language));
  return {
    message: t(refusalKey(refusal, currency), { text: normalizeText(typed) }),
    lead: t(refusal.error === 'ambiguous' ? 'money.pickOne' : 'money.didYouMean'),
    suggestions,
  };
}

/**
 * Beside a field in EUR that reads `1.500` as €1.50 (I40), the thousands a European hand may have
 * meant, under what it reads (mockup #eur): "If you meant €1,500.00:" and `1,500` to fill in. None
 * for any other text or currency (`moneyGuide`).
 */
export function meantOffer(
  text: string,
  currency: CurrencyCode = dataCurrency(),
  language: Language = appLanguage(),
): MoneyOffer | null {
  const meant = currency === 'EUR' ? thousandsMeant(text, currency, language) : null;
  const [suggestion] = meant === null ? [] : suggestionOf(meant, currency, language);
  if (suggestion === undefined) return null;
  return { lead: t('money.meant', { amount: suggestion.read }), suggestions: [suggestion] };
}
