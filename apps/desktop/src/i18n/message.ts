import { formatNumber, type Language } from '@p2c/domain';
import { isMac, modPrefix } from '../shell/platform';
import { en, type PluralMessage } from './en';
import { vi, type MessageKey } from './vi';

// The part of `t` that needs no database: a module e2e loads, which must not reach `@p2c/db` as
// `index.ts` does, reads its messages here (`shell/name-mask.ts`). The others import `index.ts`.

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
  const store = messageIn(
    language,
    isMac() ? 'settingsAi.keyStore.mac' : 'settingsAi.keyStore.windows',
  );
  return { mod: modPrefix(), store, ...params };
}

/**
 * The message of `key` in `language`, its slots filled; English shows the Vietnamese of a key it
 * lacks. The one place that picks a message by its key.
 */
export function messageIn(language: Language, key: MessageKey, params?: MessageParams): string {
  const message = (language === 'en' ? en[key] : undefined) ?? vi[key];
  return formatMessage(message, withPlatform(language, message, params));
}
