import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messageIn } from './message';

// A small catalogue stands in for the real one, whose words may change.
vi.mock('./en', () => ({
  en: {
    'nameMask.alikeNumber': 'no. {number}',
    'palette.key.anywhere': '{mod}K',
    'settingsAi.keyNotSaved': 'The key was not saved: check {store}.',
    'settingsAi.keyStore.mac': 'the macOS Keychain',
    'tableMore.more.customers': {
      one: 'Show {count} more customer',
      other: 'Show {count} more customers',
    },
  },
}));

afterEach(() => vi.unstubAllGlobals());

describe('messageIn', () => {
  it('reads a key in the language given', () => {
    expect(messageIn('vi', 'nameMask.alikeNumber', { number: '2' })).toBe('số 2');
    expect(messageIn('en', 'nameMask.alikeNumber', { number: '2' })).toBe('no. 2');
  });

  it('fills the slots of a message: the plural form, a count grouped, the words of the platform', () => {
    const more = 'tableMore.more.customers';
    expect(messageIn('en', more, { count: 1 })).toBe('Show 1 more customer');
    expect(messageIn('en', more, { count: 1204 })).toBe('Show 1,204 more customers');
    expect(messageIn('vi', more, { count: 1204 })).toBe('Hiện thêm 1,204 khách hàng');
    vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: '' });
    expect(messageIn('en', 'palette.key.anywhere')).toBe('⌘K');
    // The store of the key by its name in the language of the message (review of PR 2007).
    expect(messageIn('en', 'settingsAi.keyNotSaved')).toBe(
      'The key was not saved: check the macOS Keychain.',
    );
  });
});

// A module that looks a key up itself misses what `messageIn` does to every message (DS-107).
it('is the one place that picks a message by its key: no other module reads a catalogue', () => {
  const src = new URL('../', import.meta.url);
  const readers = (readdirSync(src, { recursive: true }) as string[])
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => {
      const text = readFileSync(new URL(file, src), 'utf8');
      // By the name it takes a catalogue in under too: `import { vi as words }`.
      const names = [...text.matchAll(/import \{([^}]*)\} from '[^']*\/(?:vi|en)'/g)].flatMap(
        ([, list]) => [...list!.matchAll(/\b(?:vi|en)(?: as (\w+))?\b/g)].map((m) => m[1] ?? m[0]),
      );
      return names.some((name) => new RegExp(`\\b${name}\\[`).test(text));
    });
  expect(readers).toEqual(['i18n/message.ts']);
});
