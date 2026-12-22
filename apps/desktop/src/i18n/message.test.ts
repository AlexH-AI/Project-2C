import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messageIn } from './message';

// English lacks no key since G-16a, so a catalogue of two keys stands in for the real one.
vi.mock('./en', () => ({
  en: {
    'nameMask.alikeNumber': 'no. {number}',
    'tableMore.more.customers': {
      one: 'Show {count} more customer',
      other: 'Show {count} more customers',
    },
  },
}));

afterEach(() => vi.unstubAllGlobals());

describe('messageIn', () => {
  it('reads a key in the language given, and in Vietnamese where English lacks it', () => {
    expect(messageIn('vi', 'nameMask.alikeNumber', { number: '2' })).toBe('số 2');
    expect(messageIn('en', 'nameMask.alikeNumber', { number: '2' })).toBe('no. 2');
    expect(messageIn('en', 'screen.overview')).toBe('Tổng quan');
  });

  it('fills the slots of a message: the plural form, a count grouped, the words of the platform', () => {
    const more = 'tableMore.more.customers';
    expect(messageIn('en', more, { count: 1 })).toBe('Show 1 more customer');
    expect(messageIn('en', more, { count: 1204 })).toBe('Show 1,204 more customers');
    expect(messageIn('vi', more, { count: 1204 })).toBe('Hiện thêm 1,204 khách hàng');
    vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: '' });
    expect(messageIn('en', 'palette.key.anywhere')).toBe('⌘K');
  });
});

// A module that looks a key up itself misses what `messageIn` does to every message (DS-107).
it('is the one place that picks a message by its key: no module out of i18n reads a catalogue', () => {
  const src = new URL('../', import.meta.url);
  const readers = (readdirSync(src, { recursive: true }) as string[])
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => !file.startsWith('i18n/'))
    .filter((file) => /\b(?:vi|en)\[/.test(readFileSync(new URL(file, src), 'utf8')));
  expect(readers).toEqual([]);
});
