import { DbError } from '@p2c/db';
import {
  CURRENCIES,
  formatMoneyCompact,
  formatNumber,
  maxFee,
  type CurrencyCode,
  type Language,
  type Money,
} from '@p2c/domain';
import type { DataTableMoreLabels } from '@p2c/ui';
import { isMac, modPrefix } from '../shell/platform';
import { en, type PluralMessage } from './en';
import { appLanguage, dataCurrency } from './language';
import { vi, type MessageKey } from './vi';

export type MessageParams = Readonly<Record<string, string | number>>;

/**
 * Slots that hold a count: a number there reads with its thousands grouped (`1,234 lịch`). Callers
 * pass the number, which also picks the plural form.
 */
export const COUNT_SLOTS: ReadonlySet<string> = new Set([
  'count',
  'total',
  'open',
  'closed',
  'met',
  'n',
  'present',
  'teams',
  'people',
  'customers',
  'appointments',
  'policies',
  'kycNotes',
  'tl',
  'rm',
  'shared',
  'unrecorded',
  'sheets',
]);

const SLOT = /\{(\w+)\}/g;

/** Fills the `{name}` slots of `text` from the params' own names; a slot without one stays. */
export function fillSlots(text: string, params: MessageParams): string {
  return text.replace(SLOT, (slot, name: string) => {
    if (!Object.hasOwn(params, name)) return slot;
    const value = params[name];
    return typeof value === 'number' && COUNT_SLOTS.has(name) ? formatNumber(value) : String(value);
  });
}

/**
 * The form of a plural message (ADR-0018 §9): `one` when its count slot holds the number 1,
 * `other` for any other number, or with no count to go by.
 */
function pluralForm(message: PluralMessage, params: MessageParams | undefined): string {
  const slot = [...message.other.matchAll(SLOT)]
    .map((match) => String(match[1]))
    .find((name) => COUNT_SLOTS.has(name));
  return slot !== undefined && params?.[slot] === 1 ? message.one : message.other;
}

/** One message as shown: its plural form picked by the count, then its slots filled. */
export function formatMessage(message: string | PluralMessage, params?: MessageParams): string {
  const text = typeof message === 'string' ? message : pluralForm(message, params);
  return params ? fillSlots(text, params) : text;
}

const PLATFORM_SLOT = /\{(?:mod|store)\}/;

/**
 * The words of the platform, which `t()` fills in every message that has their slots, so that no
 * caller has to (VA8): `{mod}` written right before its key (`⌘A` on macOS, `Ctrl+A` on Windows),
 * `{store}` the system's store of the AI key (ADR-0019 §4). A caller's own params come first.
 */
function withPlatform(language: Language, message: string | PluralMessage, params?: MessageParams) {
  if (!PLATFORM_SLOT.test(typeof message === 'string' ? message : message.other)) return params;
  const store = tIn(language, isMac() ? 'settingsAi.keyStore.mac' : 'settingsAi.keyStore.windows');
  return { mod: modPrefix(), store, ...params };
}

/**
 * Look up a UI string in the language of this run and fill its `{name}` slots; English shows the
 * Vietnamese of a key it lacks. Keys are typed, so a missing key fails typecheck.
 */
export function t(key: MessageKey, params?: MessageParams): string {
  return tIn(appLanguage(), key, params);
}

/**
 * `t` in the language given, not the one of this run: the setup of a new database speaks the
 * language its first step picks, and changes with it, before the data opens (ADR-0018 §7).
 */
export function tIn(language: Language, key: MessageKey, params?: MessageParams): string {
  const message = (language === 'en' ? en[key] : undefined) ?? vi[key];
  return formatMessage(message, withPlatform(language, message, params));
}

/** The known parts of one line, apart by the `sep.*` mark: `Nữ · 1991`, `N2 → N1`. */
export const joinParts = (
  parts: readonly (string | null | undefined | false)[],
  sep: 'dot' | 'arrow' = 'dot',
) => parts.filter(Boolean).join(` ${t(`sep.${sep}`)} `);

/** The words under a `DataTable` of over a hundred rows, counting `lịch`, `khách hàng` or `người`. */
export const tableMore = (noun: 'appointments' | 'customers' | 'people'): DataTableMoreLabels => ({
  shown: (count, total) => t(`tableMore.shown.${noun}`, { count, total }),
  more: (count) => t(`tableMore.more.${noun}`, { count }),
  all: (total) => t(`tableMore.all.${noun}`, { total }),
});

/**
 * The message for a rejected command: `error.<code>` of its `DbError`, else a general one. The
 * error's own `params` fill the slots ahead of the caller's.
 */
export function errorMessage(error: unknown, params?: MessageParams): string {
  if (error instanceof DbError) {
    // A met meeting after today, as once the machine clock was set back (T-399), has its own.
    const setBack = error.code === 'TRANSITION_BEFORE_MEETING' && error.params?.afterToday === 1;
    const key = setBack ? 'error.TRANSITION_BEFORE_MEETING.afterToday' : `error.${error.code}`;
    if (Object.hasOwn(CAP_FEES, error.code)) return capMessage(error.code as CapCode);
    if (Object.hasOwn(vi, key)) return t(key as MessageKey, { ...params, ...error.params });
  }
  return t('error.unknown');
}

/** The keys whose sentence money with cents has its own, `<key>.cents`. */
type CentsOf<Key> = Key extends `${infer Base}.cents` ? Base : never;
export type CurrencyKey = CentsOf<MessageKey> & MessageKey;

/**
 * The key of a sentence that money with cents says its own way (`money.placeholder.cents`), picked
 * by the decimals of `currency`: the one place that does (review of PR 1303).
 */
export function currencyKey(key: CurrencyKey, currency: CurrencyCode = dataCurrency()): MessageKey {
  return CURRENCIES[currency].decimals === 0 ? key : (`${key}.cents` as MessageKey);
}

/**
 * How many fees the cap of a command on an amount is (ADR-0018 §3): a fee's own (`maxFee`), and
 * ten for a KPI tháng, as `checkTargetAmount` of packages/db.
 */
const CAP_FEES = { AMOUNT_TOO_LARGE: 1, TARGET_TOO_LARGE: 10 } as const;

type CapCode = keyof typeof CAP_FEES;

/** The cap past which a command refuses an amount with `code`, in the currency of the data. */
export const moneyCap = (code: CapCode): Money => CAP_FEES[code] * maxFee(dataCurrency());

/**
 * An amount past the cap of the data's currency, which the sentence names in the compact form
 * (ADR-0018 §3; mockup ngon-ngu-tien-te.html #money "Quá trần phí"): `100 tỷ` VNĐ, `$100 Bil`;
 * ten times that for a KPI tháng, `1,000 tỷ` đồng, `$1T`.
 */
function capMessage(code: CapCode): string {
  const max = formatMoneyCompact(moneyCap(code), dataCurrency(), appLanguage());
  return t(currencyKey(`error.${code}`), { max });
}

export type { MessageKey };
