/**
 * Money in the currency of the data (ADR-0018 §2–§5). An amount is a whole number of the currency's
 * smallest unit — never a float — so sums and comparisons are exact up to
 * `Number.MAX_SAFE_INTEGER`. Output is written the Excel way (`formatMoney` below); a field is read
 * by the same rule of the two marks (`parseMoney`).
 */
import type { Language } from './language';
import { groupDigits } from './number';
import { normalizeText } from './text';

/**
 * The units a Vietnamese field reads (Q6), with or without the marks of the language; English has
 * K, Mil, Bil (`INPUT_UNITS`).
 */
const UNIT_EXPONENTS: Readonly<Record<string, number>> = {
  tỷ: 9,
  tỉ: 9,
  ty: 9,
  ti: 9,
  triệu: 6,
  trieu: 6,
  tr: 6,
  nghìn: 3,
  nghin: 3,
  ngàn: 3,
  ngan: 3,
  k: 3,
};

/** Thousands grouped by spaces, as the app read them before the rule: `500 000 000`, `1 500`. */
const SPACE_GROUPED = /^[1-9]\d{0,2}(?: \d{3})+$/;

/**
 * The three digits of the group below the unit, as the digits after it are said: one digit is
 * hundreds (`1tr5` → 500 nghìn), two are tens (`1tr50` → 050), three are the whole group. Null
 * past three digits.
 */
function spokenTail(tail: string): string | null {
  if (tail.length > 3) return null;
  return tail.length === 1 ? `${tail}00` : tail.padStart(3, '0');
}

function wholeAmount(digits: string): Reading {
  const amount = Number(digits);
  if (!Number.isSafeInteger(amount)) return { ok: false, error: 'too-large' };
  return { ok: true, amount };
}

/**
 * Integer and fraction digits of the number before the unit as the app read a field before the
 * rule (ADR-0018 §5), kept for the suggestions only (`readToday`); null when malformed. `.` and `,`
 * are alike: a mark followed by exactly 3 digits groups thousands (`1.234.567`, `1,234,567`), with a
 * first group of 1–3 digits that is not `0`. A mark followed by 1–2 or 4+ digits, or a lone mark
 * after `0` (`0,500`), is the decimal mark; it comes last, once, and differs from the grouping
 * mark (`1.234,5`, `1,234.5`).
 */
function splitNumber(text: string): { integer: string; fraction: string } | null {
  const groups = text.split(/[.,]/);
  if (groups.includes('')) return null;
  const marks = text.replace(/\d/g, '');
  const head = groups[0] as string;
  const tail = groups.at(-1) as string;
  if (marks === '') return { integer: head, fraction: '' };

  const hasDecimal = tail.length !== 3 || (marks.length === 1 && head === '0');
  const fraction = hasDecimal ? tail : '';
  const integerGroups = hasDecimal ? groups.slice(0, -1) : groups;
  const separators = hasDecimal ? marks.slice(0, -1) : marks;
  if (separators === '') return { integer: head, fraction };

  const separator = separators[0] as string;
  if ([...separators].some((mark) => mark !== separator)) return null;
  if (hasDecimal && marks.at(-1) === separator) return null;
  if (!/^[1-9]\d{0,2}$/.test(head)) return null;
  if (integerGroups.slice(1).some((group) => group.length !== 3)) return null;
  return { integer: integerGroups.join(''), fraction };
}

/*
 * Money in the currency of the data (ADR-0018 §2–§4; golden `docs/golden/so-va-tien-te.md`
 * §1–§4), written the Excel way in every language: `,` groups thousands, `.` marks decimals. No
 * `Intl`: the table below writes the same on every webview (ADR-0018 §4, option 5).
 */

/** The seven currencies a data set may use, chosen once at set-up (ADR-0018 §2). */
export const CURRENCY_CODES = ['VND', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD'] as const;

export type CurrencyCode = (typeof CURRENCY_CODES)[number];

/**
 * An amount as a whole number of the currency's smallest unit — đồng for VND, cents for the
 * others — never a float, so sums are exact up to `Number.MAX_SAFE_INTEGER`. An amount carries no
 * currency of its own: the currency is the data set's, passed to each function.
 */
export type Money = number;

export interface Currency {
  /** Digits after the decimal mark: 0 for VND, 2 for money with cents. */
  readonly decimals: 0 | 2;
  /** `VNĐ`, `$`, `€`, `£`. */
  readonly symbol: string;
  /**
   * VND writes its symbol after the number, a space between (`3,000,000 VNĐ`); the others before
   * it, joined (`$1,250.50`).
   */
  readonly symbolPosition: 'before' | 'after';
  /** The dollars other than USD add their code to the full form, `$1,250.50 AUD` (Q1). */
  readonly codeAfter: boolean;
  /** The largest fee: 100 Billions major units, as stored (DR-23 for VND). */
  readonly maxFee: Money;
}

const CENTS_CAP: Money = 10_000_000_000_000;

export const CURRENCIES: Readonly<Record<CurrencyCode, Currency>> = {
  VND: {
    decimals: 0,
    symbol: 'VNĐ',
    symbolPosition: 'after',
    codeAfter: false,
    maxFee: 100_000_000_000,
  },
  USD: { decimals: 2, symbol: '$', symbolPosition: 'before', codeAfter: false, maxFee: CENTS_CAP },
  EUR: { decimals: 2, symbol: '€', symbolPosition: 'before', codeAfter: false, maxFee: CENTS_CAP },
  GBP: { decimals: 2, symbol: '£', symbolPosition: 'before', codeAfter: false, maxFee: CENTS_CAP },
  AUD: { decimals: 2, symbol: '$', symbolPosition: 'before', codeAfter: true, maxFee: CENTS_CAP },
  CAD: { decimals: 2, symbol: '$', symbolPosition: 'before', codeAfter: true, maxFee: CENTS_CAP },
  SGD: { decimals: 2, symbol: '$', symbolPosition: 'before', codeAfter: true, maxFee: CENTS_CAP },
};

/**
 * The largest fee — FYP nộp, FYP phát hành, case size dự kiến — the commands and a backup accept in
 * `currency`: 100 Billions of its major unit (Owner, DR-23; ADR-0018 §3). Totals stay exact up to
 * 90,071 such fees in VND and 900 in cents. A sum insured, should one be recorded, is not a fee and
 * has no such cap.
 */
export function maxFee(currency: CurrencyCode): Money {
  return CURRENCIES[currency].maxFee;
}

/**
 * The largest KPI tháng in `currency`, for the command and its sentence alike: ten fees, 1,000 tỷ
 * đồng (golden D `forecast.md` mục 4 điểm 6; ADR-0018 §3).
 */
export function maxTarget(currency: CurrencyCode): Money {
  return 10 * maxFee(currency);
}

/**
 * The language data in `currency` is shown in (ADR-0018 §1, §2): the one chosen for VND; English
 * for money with cents, since Vietnamese goes with VND only.
 */
export function languageFor(currency: CurrencyCode, chosen: Language): Language {
  return currency === 'VND' ? chosen : 'en';
}

/** `total + amount`, or a `RangeError` when the sum is past a safe integer and so not exact. */
export function addMoney(total: Money, amount: Money): Money {
  const sum = total + amount;
  if (!Number.isSafeInteger(sum)) throw new RangeError(`Total past a safe integer: ${sum}`);
  return sum;
}

function assertMoney(amount: Money): void {
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Not a whole amount: ${amount}`);
}

/**
 * Full form, the same in both languages (ADR-0018 §4): `3,000,000 VNĐ`, `$1,250.50`,
 * `$1,250.50 AUD`; money with cents always has two decimals (Q2). A negative amount has `-` in
 * front, before the symbol: `-$1,250.50` (Q4).
 */
export function formatMoney(amount: Money, currency: CurrencyCode): string {
  const { number, unit } = fullParts(amount, currency);
  return unit ? `${number} ${unit}` : number;
}

/**
 * The amount in whole đồng or dollars, the number its full form writes: `125050` USD is 1250.5, as
 * `$1,250.50`. A cell of Excel holds this, to go on counting with it.
 */
export function majorUnits(amount: Money, currency: CurrencyCode): number {
  assertMoney(amount);
  return amount / 10 ** CURRENCIES[currency].decimals;
}

/**
 * The currency as its full form names it, the number left out (ADR-0018 §4): `VNĐ`, `$`; a dollar
 * other than USD with its code, `$ AUD` (Q1). A heading of a column of money says it.
 */
export function currencyLabel(currency: CurrencyCode): string {
  const { symbol, codeAfter } = CURRENCIES[currency];
  return codeAfter ? `${symbol} ${currency}` : symbol;
}

/**
 * The number of the full form, no currency mark: `3,000,000`, `1,250.50`. A money field opens with
 * it, since the field writes the currency at its end; `parseMoney` reads it back.
 */
export function formatMoneyNumber(amount: Money, currency: CurrencyCode): string {
  return `${amount < 0 ? '-' : ''}${digitsOf(amount, currency)}`;
}

/** The magnitude of `amount`, grouped, with the decimals of `currency`: `1,250.50`. */
function digitsOf(amount: Money, currency: CurrencyCode): string {
  assertMoney(amount);
  const { decimals } = CURRENCIES[currency];
  const major = 10 ** decimals;
  const magnitude = Math.abs(amount);
  // Whole numbers only, so the cents of an amount near the safe limit stay exact.
  const minor = magnitude % major;
  const whole = groupDigits((magnitude - minor) / major);
  return decimals === 0 ? whole : `${whole}.${String(minor).padStart(decimals, '0')}`;
}

/** The full form in two parts: the number with its sign and the symbol before it, what follows. */
function fullParts(amount: Money, currency: CurrencyCode): { number: string; unit: string } {
  const digits = digitsOf(amount, currency);
  const { symbol, symbolPosition, codeAfter } = CURRENCIES[currency];
  const before = symbolPosition === 'before' ? symbol : '';
  const after = [symbolPosition === 'after' ? symbol : '', codeAfter ? currency : ''];
  return {
    number: `${amount < 0 ? '-' : ''}${before}${digits}`,
    unit: after.filter(Boolean).join(' '),
  };
}

/** A unit of the compact form: a power of ten of the major unit, and its word (ADR-0018 §9). */
interface CompactUnit {
  readonly exponent: number;
  readonly word: string;
}

/**
 * The compact form's units, smallest first (ADR-0018 §4). Vietnamese stops at tỷ (Q3): a larger
 * amount is still counted in tỷ, `1,500 tỷ`. English goes on to T.
 */
const COMPACT_UNITS: Readonly<Record<Language, readonly [CompactUnit, ...CompactUnit[]]>> = {
  vi: [
    { exponent: 3, word: 'K' },
    { exponent: 6, word: 'tr' },
    { exponent: 9, word: 'tỷ' },
  ],
  en: [
    { exponent: 3, word: 'K' },
    { exponent: 6, word: 'Mil' },
    { exponent: 9, word: 'Bil' },
    { exponent: 12, word: 'T' },
  ],
};

/**
 * `magnitude ÷ size` in hundredths, rounded half away from zero. Whole numbers only: `size` is a
 * power of ten of at least 1,000, so the step is a whole number and the result is exact.
 */
function hundredthsOf(magnitude: Money, size: number): number {
  const step = size / 100;
  const rest = magnitude % step;
  return (magnitude - rest) / step + (rest * 2 >= step ? 1 : 0);
}

/**
 * Compact form for KPIs, charts and narrow columns (ADR-0018 §4): `750K`, `1.9 tỷ` / `1.9 Bil`,
 * `$1.25K`, `$1.2 Mil`, up to two decimals. Under 1,000 major units the full form is shown. VND
 * drops `VNĐ`; money with cents keeps its symbol but not its code, `$250K` (Q1). A one-letter unit
 * is joined to the number, a longer one stands after a space (Q5). Money with cents goes with
 * English only: `language` does not change its text.
 */
export function formatMoneyCompact(
  amount: Money,
  currency: CurrencyCode,
  language: Language,
): string {
  const { number, unit, spaced } = compactMoneyParts(amount, currency, language);
  return `${number}${spaced ? ' ' : ''}${unit}`;
}

/** The compact form in its parts, for a screen that sets the unit apart from the number. */
export interface CompactMoneyParts {
  /** With its sign, and the symbol that stands before it: `-50`, `1.25`, `$250`. */
  readonly number: string;
  /** `K`, `tr`, `tỷ`; under 1,000 what follows the full form (`VNĐ`, `AUD`), or nothing. */
  readonly unit: string;
  /** A space between the two: `400 tr`, but `500K`. */
  readonly spaced: boolean;
}

/** `formatMoneyCompact` before its parts are joined: a KPI writes the unit smaller (ADR-0018 §4). */
export function compactMoneyParts(
  amount: Money,
  currency: CurrencyCode,
  language: Language,
): CompactMoneyParts {
  assertMoney(amount);
  const { decimals, symbol, symbolPosition } = CURRENCIES[currency];
  const major = 10 ** decimals;
  const magnitude = Math.abs(amount);
  if (magnitude < 1000 * major) {
    const full = fullParts(amount, currency);
    return { ...full, spaced: full.unit !== '' };
  }

  const [smallest, ...larger] = COMPACT_UNITS[languageFor(currency, language)];
  const shownIn = ({ exponent, word }: CompactUnit) => ({
    hundredths: hundredthsOf(magnitude, 10 ** exponent * major),
    word,
  });
  let shown = shownIn(smallest);
  // Rounding that reaches 1,000 of a unit shows the next one: 999,995 đồng is `1 tr`, not `1,000K`.
  for (const unit of larger) {
    if (shown.hundredths < 100_000) break;
    shown = shownIn(unit);
  }
  const fraction = shown.hundredths % 100;
  const whole = groupDigits((shown.hundredths - fraction) / 100);
  const decimal = String(fraction).padStart(2, '0').replace(/0+$/, '');
  const before = symbolPosition === 'before' ? symbol : '';
  return {
    number: `${amount < 0 ? '-' : ''}${before}${whole}${decimal ? `.${decimal}` : ''}`,
    unit: shown.word,
    spaced: shown.word.length > 1,
  };
}

/** A difference in the compact form, signed with `−` (U+2212) or `+`; no sign for 0 (ADR-0018 §4). */
export function formatMoneyDelta(
  amount: Money,
  currency: CurrencyCode,
  language: Language,
): string {
  const magnitude = formatMoneyCompact(Math.abs(amount), currency, language);
  if (amount === 0) return magnitude;
  return `${amount < 0 ? '−' : '+'}${magnitude}`;
}

/*
 * Reading a money field (ADR-0018 §5; golden §6). One rule for the two marks: `,` groups thousands,
 * `.` marks decimals. A way of typing that the rule does not read is refused, never read another
 * way; when another reading gives an amount, the ways of writing it are returned for the field to
 * offer (Q11). Every money field of the app reads so (G-03b).
 */

/** Why a field is refused (golden §6.2): the codes of the app before the rule, and `ambiguous`. */
export type MoneyParseError =
  'empty' | 'negative' | 'format' | 'fraction' | 'too-large' | 'ambiguous';

/**
 * What the ways of writing offered change of the text typed, for the sentence above them: its unit
 * to the interface language (`unit`, whatever else changes), its number as read today in the new
 * marks (`marks`), decimals of 0 dropped from VND (`fraction`); or the two readings of an
 * `ambiguous` amount.
 */
type MoneyRewrite = 'unit' | 'marks' | 'fraction' | 'ambiguous';

export type MoneyParseResult =
  | { readonly ok: true; readonly amount: Money }
  | {
      readonly ok: false;
      readonly error: MoneyParseError;
      /** Ways of writing what was typed that read, in the order to offer them: none, one or two. */
      readonly suggestions: readonly string[];
      /**
       * What they change, there being any. One reason serves them all: a refusal offers one way of
       * writing, but for the two of an `ambiguous` amount.
       */
      readonly rewrite?: MoneyRewrite;
    };

/** What the field reads, before any suggestion. */
type Reading =
  | { readonly ok: true; readonly amount: Money }
  | { readonly ok: false; readonly error: MoneyParseError };

/**
 * The units a field reads, by interface language (Q6), case ignored. A `Map`, so typed text never
 * reaches a property of `Object` (`500 constructor`).
 */
const INPUT_UNITS: Readonly<Record<Language, ReadonlyMap<string, number>>> = {
  vi: new Map(Object.entries(UNIT_EXPONENTS)),
  en: new Map([
    ['k', 3],
    ['mil', 6],
    ['bil', 9],
  ]),
};

/**
 * The marks a currency is typed with (ADR-0018 §5), as typed before and after the number. Each
 * pattern matches, the empty text when there is no mark. VND: `VNĐ`, `VND`, `₫`, `đ`, `đồng` after
 * the number, and `dong` (Owner 13/12/2026, ADR-0018 appendix of that day). The others: their
 * symbol or ISO code before it, the ISO code after it; AUD, CAD, SGD take `$` (Q1).
 */
const CURRENCY_MARKS: Readonly<Record<CurrencyCode, readonly [before: RegExp, after: RegExp]>> = {
  VND: [/^/u, /(?: ?(?:vnđ|vnd|đồng|dong|₫|đ))?$/iu],
  USD: [/^(?:(?:\$|usd) ?)?/iu, /(?: ?usd)?$/iu],
  EUR: [/^(?:(?:€|eur) ?)?/iu, /(?: ?eur)?$/iu],
  GBP: [/^(?:(?:£|gbp) ?)?/iu, /(?: ?gbp)?$/iu],
  AUD: [/^(?:(?:\$|aud) ?)?/iu, /(?: ?aud)?$/iu],
  CAD: [/^(?:(?:\$|cad) ?)?/iu, /(?: ?cad)?$/iu],
  SGD: [/^(?:(?:\$|sgd) ?)?/iu, /(?: ?sgd)?$/iu],
};

/*
 * The number, then a unit as typed with the space before it, then the digits said after the unit
 * (`1tr5`). Matched on `normalizeText`, where a run of white space is one space, so the pattern
 * never backtracks long (DR-38).
 */
const AMOUNT_PARTS = /^([\d.,]+(?: \d+)*)(?:( ?\p{L}+)( ?\d+)?)?$/u;

/** A number the rule reads: `,` before each group of three, `.` once before the decimals. */
const STRICT_NUMBER = /^((?:[1-9]\d{0,2}(?:,\d{3})+|\d+))(?:\.(\d+))?$/;

/**
 * One `.` read today as grouping thousands (`splitNumber`): 1–3 digits, not from `0`, then 3 (G2
 * 14/11/2026). With VND and a unit it is `ambiguous`: `1.500 tr` was 1,500 tr and is now 1.5 tr.
 * With cents and no unit it is the decimals a European hand writes for thousands (`thousandsMeant`).
 */
const AMBIGUOUS_NUMBER = /^[1-9]\d{0,2}\.\d{3}$/;

const FORMAT: Reading = { ok: false, error: 'format' };

/** What was typed, in parts, each as typed so a suggestion can keep it. */
interface AmountParts {
  /** The currency mark before the number, with its space: `$`, `USD `. */
  readonly before: string;
  readonly number: string;
  /** The unit with the space before it: ` tr`, `k`. */
  readonly unit: string | undefined;
  /** The digits said after the unit, with the space before them: `5` of `1tr5`. */
  readonly tail: string | undefined;
  /** The currency mark after the number, with its space: ` VNĐ`, `đ`, ` AUD`. */
  readonly after: string;
}

/**
 * Reads a money field in `currency`, with the units of the interface `language` (ADR-0018 §5;
 * golden §6): `3,000,000`, `1.5 tỷ`, `1tr5`, `$1,250.50`, `250K`. The amount is stored in the
 * currency's smallest unit; an amount past the fee cap still reads (the commands check `maxFee`).
 *
 * A refusal returns ways of writing the text that read, for the field to offer, never to apply:
 * the reading of today (`splitNumber`, groups of three by spaces) in the new marks, a unit changed
 * to `language`, both ways of writing an `ambiguous` amount. A suggestion keeps what was typed —
 * the currency mark, the case, the unit joined or spaced; a unit changed to `language` is written
 * the compact form's way (Q5): `K` joined, `Mil`, `Bil`, `tr`, `tỷ` after a space. So `1.500tr` →
 * `1.5tr` · `1,500tr`, and `500tr` in English → `500 Mil` (a review note of PR #1222, read from
 * X04, X28, X31; not in the ADR). The text is read as `normalizeText` keeps it (DR6-110).
 */
export function parseMoney(
  text: string,
  currency: CurrencyCode,
  language: Language,
): MoneyParseResult {
  const typed = normalizeText(text);
  if (typed === '') return { ok: false, error: 'empty', suggestions: [] };
  // The sign is read once (DR-32). Both ways of writing an ambiguous amount are negative too, and
  // so is any suggestion: none is offered.
  if (typed.startsWith('-') || typed.startsWith('−')) {
    const unsigned = amountParts(typed.slice(1).trimStart(), currency);
    const magnitude = unsigned === null ? FORMAT : read(unsigned, currency, language);
    const error = magnitude.ok || magnitude.error === 'ambiguous' ? 'negative' : magnitude.error;
    return { ok: false, error, suggestions: [] };
  }
  const parts = amountParts(typed, currency);
  if (parts === null) return { ok: false, error: 'format', suggestions: [] };
  const reading = read(parts, currency, language);
  if (reading.ok) return reading;
  const { error } = reading;
  if (error === 'ambiguous') {
    return { ok: false, error, suggestions: bothWritings(parts, language), rewrite: error };
  }
  const offer = rewriting(parts, currency, language);
  if (offer === null) return { ok: false, error, suggestions: [] };
  return { ok: false, error, suggestions: [offer.text], rewrite: offer.rewrite };
}

/**
 * For money with cents, the thousands a text read as decimals may mean (ADR-0018 §5; mockup #eur):
 * one `.` then exactly three digits, no unit, as a European hand writes 1,500. `1.500` reads €1.50
 * (I40); this gives `1,500`, the same text with `,` for that `.`, to offer beside what the field
 * reads. Null for any other text, for one the field refuses, and for VND, which refuses `1.500`.
 */
export function thousandsMeant(
  text: string,
  currency: CurrencyCode,
  language: Language,
): string | null {
  const parts = amountParts(normalizeText(text), currency);
  const cents = CURRENCIES[currency].decimals > 0;
  if (!cents || parts === null || parts.unit !== undefined) return null;
  if (!AMBIGUOUS_NUMBER.test(parts.number) || !read(parts, currency, language).ok) return null;
  return compose({ ...parts, number: parts.number.replace('.', ',') });
}

function amountParts(typed: string, currency: CurrencyCode): AmountParts | null {
  const [beforeMark, afterMark] = CURRENCY_MARKS[currency];
  const before = (beforeMark.exec(typed) as RegExpExecArray)[0];
  const rest = typed.slice(before.length);
  const after = (afterMark.exec(rest) as RegExpExecArray)[0];
  const match = AMOUNT_PARTS.exec(rest.slice(0, rest.length - after.length));
  if (!match) return null;
  return { before, number: match[1] as string, unit: match[2], tail: match[3], after };
}

const compose = ({ before, number, unit, tail, after }: AmountParts) =>
  `${before}${number}${unit ?? ''}${tail ?? ''}${after}`;

/** The exponent of a unit as typed, in `language`; undefined when the language has no such unit. */
const exponentOf = (unit: string, language: Language) =>
  INPUT_UNITS[language].get(unit.trimStart().toLowerCase());

/** What the parts read by the rule, with no suggestion. */
function read(parts: AmountParts, currency: CurrencyCode, language: Language): Reading {
  const { number, unit, tail } = parts;
  const { decimals } = CURRENCIES[currency];
  const exponent = unit === undefined ? 0 : exponentOf(unit, language);
  if (exponent === undefined) return FORMAT;
  if (tail !== undefined) {
    // `1tr5`, `1 tỷ 2`: Vietnamese only, a whole number before the unit (Q7).
    const group = spokenTail(tail.trimStart());
    const whole = STRICT_NUMBER.exec(number);
    if (language !== 'vi' || group === null || !whole || whole[2] !== undefined) return FORMAT;
    return wholeAmount(
      (whole[1] as string).replaceAll(',', '') + group + '0'.repeat(exponent - 3 + decimals),
    );
  }
  if (currency === 'VND' && unit !== undefined && AMBIGUOUS_NUMBER.test(number)) {
    return { ok: false, error: 'ambiguous' };
  }
  const strict = STRICT_NUMBER.exec(number);
  if (!strict) return FORMAT;
  const fraction = strict[2] ?? '';
  // VND without a unit has no digit after `.`, not even 0: `1.500` is 1.5 or 1,500 (X05).
  if (currency === 'VND' && unit === undefined && fraction !== '') {
    return { ok: false, error: 'fraction' };
  }
  const scale = exponent + decimals - fraction.length;
  let digits = (strict[1] as string).replaceAll(',', '') + fraction;
  if (scale < 0) {
    if (!/^0*$/.test(digits.slice(scale))) return { ok: false, error: 'fraction' };
    digits = digits.slice(0, scale);
  }
  return wholeAmount(digits + '0'.repeat(Math.max(scale, 0)));
}

/**
 * The two ways of writing an ambiguous amount (Q17, G2 14/11/2026): first by the rule, then as read
 * today. The first drops the 0s that end the three digits (`1.500 tr` → `1.5 tr`); when none ends
 * them it is the whole number, no unit (`1.234 tr` → `1,234,000`).
 */
function bothWritings(parts: AmountParts, language: Language): string[] {
  const [whole, three] = parts.number.split('.') as [string, string];
  const exponent = exponentOf(parts.unit as string, language) as number;
  const short = three.replace(/0+$/, '');
  const first = three.endsWith('0')
    ? compose({ ...parts, number: short === '' ? whole : `${whole}.${short}` })
    : compose({
        ...parts,
        number: groupDigits(Number(`${whole}${three}${'0'.repeat(exponent - 3)}`)),
        unit: undefined,
      });
  return [first, compose({ ...parts, number: `${whole},${three}` })];
}

/**
 * The one way of writing a refused text that reads, and what it changes: its unit changed to
 * `language`, its number as read today in the new marks, or both. VND without a unit drops decimals
 * of 0 from the reading of today: `1,500,000.00` → `1,500,000` (Owner 13/12/2026, X36). None when
 * the unit is of neither language, or when the changed unit alone makes it ambiguous: neither
 * reading is picked for the user.
 */
function rewriting(
  parts: AmountParts,
  currency: CurrencyCode,
  language: Language,
): { readonly text: string; readonly rewrite: MoneyRewrite } | null {
  const unit = unitIn(parts, language);
  if (unit === null) return null;
  const unitChanged = { ...parts, unit };
  const first = read(unitChanged, currency, language);
  // The text itself was refused, so a change that reads changed the unit.
  if (first.ok) return { text: compose(unitChanged), rewrite: 'unit' };
  const today = first.error === 'ambiguous' ? null : readToday(parts.number);
  if (today === null) return null;
  const whole = currency === 'VND' && unit === undefined ? today.replace(/\.0+$/, '') : today;
  const rewritten = { ...unitChanged, number: whole };
  if (!read(rewritten, currency, language).ok) return null;
  const rewrite = unit !== parts.unit ? 'unit' : today === parts.number ? 'fraction' : 'marks';
  return { text: compose(rewritten), rewrite };
}

/**
 * The unit as `language` writes it: as typed when the language has it, the compact form's word when
 * only the other language has it (Q5, Q6). Null when neither has it, or the amount is said
 * (`1 Mil 5`): saying it is Vietnamese only.
 */
function unitIn({ unit, tail }: AmountParts, language: Language): string | undefined | null {
  if (unit === undefined || exponentOf(unit, language) !== undefined) return unit;
  const exponent = exponentOf(unit, language === 'vi' ? 'en' : 'vi');
  if (exponent === undefined || tail !== undefined) return null;
  const { word } = COMPACT_UNITS[language].find(
    (each) => each.exponent === exponent,
  ) as CompactUnit;
  return word.length === 1 ? word : ` ${word}`;
}

/**
 * The number as the app read it before the rule (ADR-0018 §5): groups of three by spaces, or by
 * `splitNumber`; rewritten with `,` between groups and `.` before the decimals, the groups as
 * typed (`1.234,5` → `1,234.5`, `1234,5` → `1234.5`). Null when it read nothing.
 */
function readToday(number: string): string | null {
  if (number.includes(' ')) return SPACE_GROUPED.test(number) ? number.replaceAll(' ', ',') : null;
  const today = splitNumber(number);
  if (today === null) return null;
  const { fraction } = today;
  if (fraction === '') return number.replace(/[.,]/g, ',');
  return `${number.slice(0, -fraction.length - 1).replace(/[.,]/g, ',')}.${fraction}`;
}
