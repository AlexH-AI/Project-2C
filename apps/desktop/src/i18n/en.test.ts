import { DB_ERROR_CODES, DbError } from '@p2c/db';
import { describe, expect, it } from 'vitest';
import { COUNT_SLOTS, errorMessage } from '.';
import { en } from './en';
import { setDataCurrency } from './language';
import { vi, type MessageKey } from './vi';

/**
 * Keys of `vi.ts` that `en.ts` still lacks (ADR-0018 §9). Only ever lowered: a new key comes with
 * its English. G-16a, the last round of translation, brought it to 0.
 */
const MISSING_EN = 0;

const slotsOf = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => String(m[1]));

describe('en.ts', () => {
  it('lacks exactly MISSING_EN keys of vi.ts, and lists them', () => {
    const missing = Object.keys(vi).filter((key) => !Object.hasOwn(en, key));
    expect(
      missing.length,
      [
        `en.ts lacks ${missing.length} keys of vi.ts; MISSING_EN is ${MISSING_EN}.`,
        'More: give each new key of vi.ts its English in en.ts; never raise MISSING_EN.',
        'Fewer: lower MISSING_EN to the number above.',
        'The keys en.ts lacks:',
        ...missing,
      ].join('\n'),
    ).toBe(MISSING_EN);
  });

  // An English slot the Vietnamese lacks is never filled: no caller passes it.
  it('fills only the slots of the Vietnamese', () => {
    const strange = Object.entries(en).flatMap(([key, message]) => {
      const forms = typeof message === 'string' ? [message] : [message.one, message.other];
      const own = new Set(slotsOf(vi[key as MessageKey]));
      return forms
        .flatMap(slotsOf)
        .filter((slot) => !own.has(slot))
        .map((slot) => `${key}: {${slot}}`);
    });
    expect(strange).toEqual([]);
  });

  // `errorParts` of ai-error-view.ts finds the link to Settings → AI by its words in the message.
  it('writes the link of AI_NO_KEY into its message, as the Vietnamese does', () => {
    for (const messages of [vi, en]) {
      expect(messages['aiError.AI_NO_KEY']).toContain(messages['aiError.settingsLink']);
    }
  });

  // ADR-0018 §9: the form goes by the count; with two counts there is no telling which.
  it('gives a plural form only to a message with one count slot', () => {
    const unclear = Object.entries(en).flatMap(([key, message]) =>
      typeof message === 'string' ||
      [message.one, message.other].every(
        (form) => slotsOf(form).filter((slot) => COUNT_SLOTS.has(slot)).length === 1,
      )
        ? []
        : [key],
    );
    expect(unclear).toEqual([]);
  });

  // G-16a: a refused command reads in English whole, by its code (`errorMessage`). On USD data, so
  // that the cap of an amount names no "VNĐ"; every slot of the Vietnamese sentence filled.
  it('words every code a command refuses with in English, with no slot left', () => {
    const VIETNAMESE = /[ăâêôơưđàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/iu;
    const refusals = DB_ERROR_CODES.flatMap((code) => {
      const key = `error.${code}`;
      if (!Object.hasOwn(vi, key)) return [];
      const params = Object.fromEntries(slotsOf(vi[key as MessageKey]).map((s) => [s, 'Ann']));
      return [
        [code, new DbError(code, params)] as const,
        ...(code === 'TRANSITION_BEFORE_MEETING'
          ? [[code, new DbError(code, { ...params, afterToday: 1 })] as const]
          : []),
      ];
    });
    try {
      setDataCurrency('USD', 'vi');
      const unread = refusals.flatMap(([code, error]) => {
        const text = errorMessage(error);
        return VIETNAMESE.test(text) || /\{\w+\}/.test(text) ? [`${code}: ${text}`] : [];
      });
      expect(unread).toEqual([]);
    } finally {
      setDataCurrency('VND', 'vi');
    }
    // Every code shown through `errorMessage` (the others have their own screens, index.test.ts).
    expect(refusals.length).toBeGreaterThan(60);
  });
});
