import {
  CURRENCIES,
  compactMoneyParts,
  formatMoney,
  formatMoneyCompact,
  formatMoneyDelta,
  normalizeText,
  parseMoney,
  type CurrencyCode,
  type Language,
  type Money,
  type MoneyParseError,
  type MoneyParseResult,
} from '@p2c/domain';
import { t, type MessageKey } from '../i18n';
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

/** The currency's symbol, for a heading in money: `VNĐ`. */
export const moneySymbol = () => CURRENCIES[dataCurrency()].symbol;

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
  | {
      readonly ok: false;
      readonly error: MoneyParseError | 'notPositive';
      readonly suggestions: readonly string[];
    };

export function readOptionalAmount(text: string): OptionalAmountRead {
  if (normalizeText(text) === '') return null;
  const read = readMoney(text);
  if (!read.ok) return read;
  return read.amount > 0 ? read : { ok: false, error: 'notPositive', suggestions: [] };
}

/** What such a field opens with: the amount in full, which `readOptionalAmount` reads back. */
export const optionalAmountText = (amount: Money | null) =>
  amount === null ? '' : formatAmount(amount);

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
  t(currency === 'VND' ? 'money.placeholder' : 'money.placeholder.cents');

/** A refusal of the reading: its code and the ways of writing that read. */
export interface MoneyRefusalRead {
  readonly error: MoneyParseError;
  readonly suggestions: readonly string[];
}

/**
 * The letters of a text as the field reads it (`normalizeText`, NFC), its unit and currency mark,
 * so two ways of writing compare by unit.
 */
const lettersOf = (text: string) => normalizeText(text).replace(/\P{L}/gu, '').toLowerCase();

/**
 * The sentence under a refused field (mockup #money, table "Câu lỗi của ô tiền"): by the code,
 * money with cents having its own; a text not read but offered another way of writing says what
 * the rule is: of the unit when the offer changes it (`500 Mil` → `500 tr`), else of the marks.
 */
export function refusalKey(
  { error, suggestions }: MoneyRefusalRead,
  typed: string,
  currency: CurrencyCode = dataCurrency(),
): MessageKey {
  const cents = currency === 'VND' ? '' : '.cents';
  const [offered] = suggestions;
  if (error === 'format' && offered !== undefined) {
    return lettersOf(offered) === lettersOf(typed) ? 'money.mark' : 'money.unit';
  }
  if (error === 'format' || error === 'fraction') return `money.error.${error}${cents}`;
  return `money.error.${error}`;
}

/** A way of writing offered under a field: what a click fills it with, and what that reads as. */
export interface MoneySuggestion {
  readonly text: string;
  readonly read: string;
  /** What a screen reader says of its button. */
  readonly label: string;
}

/** What stands under a refused money field: its sentence, then the ways of writing after `lead`. */
export interface FieldRefusal {
  readonly message: string;
  readonly lead: string;
  readonly suggestions: readonly MoneySuggestion[];
}

/** A refusal of the form's own, such as an FYP of 0: its sentence alone, nothing to offer. */
export const sentenceOnly = (message: string): FieldRefusal => ({
  message,
  lead: '',
  suggestions: [],
});

/**
 * What stands under a money field a form refuses (an FYP, a case size): the form's own refusal —
 * `own.code`, such as an FYP of 0 — as its sentence alone, any other as the field refuses it.
 */
export function formRefusal<Own extends string>(
  {
    error,
    suggestions,
  }: { readonly error: MoneyParseError | Own; readonly suggestions: readonly string[] },
  typed: string,
  own: { readonly code: Own; readonly message: string },
): FieldRefusal {
  if (error === own.code) return sentenceOnly(own.message);
  return moneyRefusal({ error: error as MoneyParseError, suggestions }, typed);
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
  const suggestions = refusal.suggestions.flatMap((text) => {
    const read = parseMoney(text, currency, language);
    if (!read.ok) return [];
    const amount = formatMoney(read.amount, currency);
    return [{ text, read: amount, label: t('money.fill', { text, amount }) }];
  });
  return {
    message: t(refusalKey(refusal, typed, currency), { text: normalizeText(typed) }),
    lead: t(refusal.error === 'ambiguous' ? 'money.pickOne' : 'money.didYouMean'),
    suggestions,
  };
}
