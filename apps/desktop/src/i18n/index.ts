import { DbError } from '@p2c/db';
import {
  CURRENCIES,
  formatMoneyCompact,
  maxFee,
  maxTarget,
  type CurrencyCode,
  type Language,
  type Money,
} from '@p2c/domain';
import type { DataTableMoreLabels } from '@p2c/ui';
import { appLanguage, dataCurrency } from './language';
import { messageIn, type MessageParams } from './message';
import { vi, type MessageKey } from './vi';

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
  return messageIn(language, key, params);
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
    if (Object.hasOwn(CAPS, error.code)) return capMessage(error.code as CapCode);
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
 * The cap of a command on an amount, by the code it refuses with (ADR-0018 §3): a fee's, and a
 * KPI tháng's, as the commands of packages/db check them.
 */
const CAPS = { AMOUNT_TOO_LARGE: maxFee, TARGET_TOO_LARGE: maxTarget } as const;

type CapCode = keyof typeof CAPS;

/** The cap past which a command refuses an amount with `code`, in the currency of the data. */
export const moneyCap = (code: CapCode): Money => CAPS[code](dataCurrency());

/**
 * An amount past the cap of the data's currency, which the sentence names in the compact form
 * (ADR-0018 §3; mockup ngon-ngu-tien-te.html #money "Quá trần phí"): `100 tỷ` VNĐ, `$100 Bil`;
 * ten times that for a KPI tháng, `1,000 tỷ` đồng, `$1T`.
 */
function capMessage(code: CapCode): string {
  const max = formatMoneyCompact(moneyCap(code), dataCurrency(), appLanguage());
  return t(currencyKey(`error.${code}`), { max });
}

export { COUNT_SLOTS, fillSlots, formatMessage, type MessageParams } from './message';
export type { MessageKey };
