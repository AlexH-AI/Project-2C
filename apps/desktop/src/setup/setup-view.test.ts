import { DbError } from '@p2c/db';
import { describe, expect, it } from 'vitest';
import type { BackupPreview } from '../data/app-data';
import { tIn } from '../i18n';
import {
  DOUBLE_PRESS_MS,
  back,
  canGo,
  choiceOf,
  currencyCards,
  firstSetup,
  machineLanguage,
  needsCheck,
  next,
  pickCurrency,
  pickLanguage,
  pickSource,
  pressGoesOn,
  refusalOf,
  toStep,
  withFile,
  type SetupFile,
  type SetupState,
} from './setup-view';

const preview: BackupPreview = {
  exportedAt: '2026-11-09T11:10:00.000Z',
  schemaVersion: 30,
  counts: { teams: 3, people: 33, customers: 949, appointments: 10, policies: 2 },
  bytes: new Uint8Array(),
};

const read = (currency: SetupFile['checkedFor']): SetupFile => ({
  name: 'project2c-20261109-1810.p2cbackup',
  text: '{"format":"project2c-backup"}',
  checkedFor: currency,
  result: { ok: true, preview },
});

const refused = (error: unknown, currency: SetupFile['checkedFor'] = 'VND'): SetupFile => ({
  name: 'other.p2cbackup',
  text: '{}',
  checkedFor: currency,
  result: { ok: false, error },
});

/** English, USD, from a backup file read for USD, on the data step. */
const english: SetupState = {
  step: 3,
  language: 'en',
  currency: 'USD',
  source: 'backup',
  file: read('USD'),
};

describe('the first step picks', () => {
  it('the language this machine stored, else the machine’s own: Vietnamese for vi-*', () => {
    expect(firstSetup('en', 'vi-VN').language).toBe('en');
    expect(firstSetup('vi', 'en-US').language).toBe('vi');
    expect(firstSetup(undefined, 'vi-VN').language).toBe('vi');
    expect(firstSetup(undefined, 'VI').language).toBe('vi');
    expect(firstSetup(undefined, 'en-GB').language).toBe('en');
    expect(firstSetup(undefined, 'fr-FR').language).toBe('en');
    expect(firstSetup(undefined, '').language).toBe('en');
    expect(machineLanguage('vietnamese')).toBe('en');
  });

  it('VND for Vietnamese, no currency yet for English, the sample data, on step 1', () => {
    expect(firstSetup(undefined, 'vi-VN')).toEqual({
      step: 1,
      language: 'vi',
      currency: 'VND',
      source: 'demo',
      file: null,
    });
    expect(firstSetup(undefined, 'en-US').currency).toBeNull();
  });
});

describe('changing the language', () => {
  it('to Vietnamese takes the currency back to VND', () => {
    const usd = pickCurrency(pickLanguage(firstSetup(undefined, 'vi-VN'), 'en'), 'USD');
    expect(usd.currency).toBe('USD');
    expect(pickLanguage(usd, 'vi').currency).toBe('VND');
  });

  it('to English leaves no currency, as VND went with Vietnamese', () => {
    expect(pickLanguage(firstSetup(undefined, 'vi-VN'), 'en').currency).toBeNull();
  });

  it('to the language already chosen keeps the currency picked', () => {
    const vnd = pickCurrency(firstSetup(undefined, 'en-US'), 'VND');
    expect(pickLanguage(vnd, 'en')).toBe(vnd);
  });
});

describe('the currency cards', () => {
  it('are the seven currencies of the domain, in its order, each with its full and compact form', () => {
    const cards = currencyCards('en');
    expect(cards.map((card) => card.code)).toEqual([
      'VND',
      'USD',
      'EUR',
      'GBP',
      'AUD',
      'CAD',
      'SGD',
    ]);
    expect(cards.map((card) => [card.chip, ...card.example])).toEqual([
      ['VNĐ', '3,000,000 VNĐ', '1.9 Bil'],
      ['USD', '$1,250.50', '$250K'],
      ['EUR', '€1,250.50', '€250K'],
      ['GBP', '£1,250.50', '£250K'],
      ['AUD', '$1,250.50 AUD', '$250K'],
      ['CAD', '$1,250.50 CAD', '$250K'],
      ['SGD', '$1,250.50 SGD', '$250K'],
    ]);
    expect(cards.every((card) => !card.disabled)).toBe(true);
  });

  it('in Vietnamese: VND alone can be picked, its compact form in tỷ', () => {
    const cards = currencyCards('vi');
    expect(cards.filter((card) => !card.disabled).map((card) => card.code)).toEqual(['VND']);
    expect(cards[0]?.example).toEqual(['3,000,000 VNĐ', '1.9 tỷ']);
  });

  it('a card that cannot be picked changes nothing', () => {
    const vi = firstSetup(undefined, 'vi-VN');
    expect(pickCurrency(vi, 'EUR')).toBe(vi);
  });
});

describe('moving between the steps', () => {
  it('goes on from the language at once, from the currency once one is picked', () => {
    const en = firstSetup(undefined, 'en-US');
    expect(canGo(en)).toBe(true);
    const two = next(en);
    expect(two.step).toBe(2);
    expect(canGo(two)).toBe(false);
    expect(next(two)).toBe(two);
    expect(next(pickCurrency(two, 'EUR')).step).toBe(3);
  });

  it('keeps every choice going back, and goes back no further than step 1', () => {
    const three = next(next(pickCurrency(next(firstSetup(undefined, 'en-US')), 'GBP')));
    const chosen = pickSource(three, 'blank');
    const one = back(back(chosen));
    expect(one).toEqual({ ...chosen, step: 1 });
    expect(back(one)).toBe(one);
    expect(toStep(chosen, 2)).toEqual({ ...chosen, step: 2 });
  });

  it('starts from blank or sample data at once; from a backup only once it was read for the currency', () => {
    const three: SetupState = { ...english, file: null };
    expect(canGo({ ...three, source: 'blank' })).toBe(true);
    expect(canGo({ ...three, source: 'demo' })).toBe(true);
    expect(canGo(three)).toBe(false);
    expect(canGo(english)).toBe(true);
    expect(canGo({ ...english, file: refused(new DbError('BACKUP_INVALID')) })).toBe(false);
    // Read for another currency than the one now picked: it must be read again.
    expect(canGo({ ...english, currency: 'EUR' })).toBe(false);
  });

  it('reads a file again on the data step when the currency changed since', () => {
    const mismatch = refused(
      new DbError('BACKUP_CURRENCY_MISMATCH', { file: 'USD', expected: 'VND' }),
    );
    const state: SetupState = { ...english, currency: 'VND', file: mismatch };
    expect(needsCheck(state)).toBe(false);
    expect(needsCheck({ ...state, currency: 'USD' })).toBe(true);
    expect(needsCheck({ ...state, currency: 'USD', step: 2 })).toBe(false);
    expect(needsCheck({ ...state, currency: 'USD', source: 'demo' })).toBe(false);
    // A file refused unread, over the size cap, has nothing to read again.
    expect(needsCheck({ ...state, currency: 'USD', file: { ...mismatch, text: undefined } })).toBe(
      false,
    );
  });

  // A file refused unread (over the size cap) is refused in every currency: it goes with another
  // currency, rather than showing "Chọn file…" there and its refusal again back (review of PR 1885).
  it('drops a file refused unread once the currency changes; a file read stays, to read again', () => {
    const tooLarge: SetupFile = {
      ...refused(new DbError('BACKUP_TOO_LARGE', { limitMb: 100 }), 'USD'),
      text: undefined,
    };
    expect(pickCurrency({ ...english, file: tooLarge }, 'EUR').file).toBeNull();
    expect(pickLanguage({ ...english, file: tooLarge }, 'vi').file).toBeNull();
    expect(pickCurrency({ ...english, file: tooLarge }, 'USD').file).toBe(tooLarge);
    expect(pickCurrency(english, 'EUR').file).toBe(english.file);
    expect(pickLanguage(english, 'vi').file).toBe(english.file);
  });

  it('drops the file once another source is picked', () => {
    expect(pickSource(english, 'demo')).toMatchObject({ source: 'demo', file: null });
    expect(pickSource(english, 'backup')).toBe(english);
    expect(withFile({ ...english, file: null }, read('USD')).file).toEqual(read('USD'));
  });
});

describe('the choice handed to finish', () => {
  it('names the language, the currency and the source, a backup with its text', () => {
    expect(choiceOf(english)).toEqual({
      language: 'en',
      currency: 'USD',
      source: { kind: 'backup', text: '{"format":"project2c-backup"}' },
    });
    expect(choiceOf({ ...english, source: 'blank', file: null })).toEqual({
      language: 'en',
      currency: 'USD',
      source: { kind: 'blank' },
    });
    expect(choiceOf(next(next(firstSetup(undefined, 'vi-VN'))))).toEqual({
      language: 'vi',
      currency: 'VND',
      source: { kind: 'demo' },
    });
  });

  it('is none while the setup cannot start', () => {
    expect(choiceOf({ ...english, file: null })).toBeUndefined();
    expect(choiceOf({ ...english, step: 2 })).toBeUndefined();
  });
});

describe('a file the data step refuses says why, by its code', () => {
  it('in another currency: both currencies named, and the way back to Currency', () => {
    const error = new DbError('BACKUP_CURRENCY_MISMATCH', { file: 'USD', expected: 'VND' });
    expect(refusalOf(error, 'vi')).toEqual({
      title: { key: 'setup.file.otherCurrency', params: { file: 'USD', expected: 'VNĐ' } },
      help: {
        key: 'setup.file.otherCurrencyHelpEnglish',
        params: { file: 'USD', expected: 'VNĐ' },
      },
      toCurrency: true,
    });
    // English goes with every currency; VND goes with Vietnamese too.
    expect(refusalOf(error, 'en').help.key).toBe('setup.file.otherCurrencyHelp');
    const vnd = new DbError('BACKUP_CURRENCY_MISMATCH', { file: 'VND', expected: 'USD' });
    expect(refusalOf(vnd, 'en')).toMatchObject({
      title: { params: { file: 'VNĐ', expected: 'USD' } },
      help: { key: 'setup.file.otherCurrencyHelp' },
    });
  });

  it('too new, too large, or not a backup of the app: the sentences of Settings → Data', () => {
    expect(refusalOf(new DbError('SCHEMA_TOO_NEW', { version: 40, supported: 30 }), 'vi')).toEqual({
      title: { key: 'settings.backup.tooNew', params: { version: 40, supported: 30 } },
      help: { key: 'setup.file.tooNewHelp', params: { version: 40, supported: 30 } },
      toCurrency: false,
    });
    expect(refusalOf(new DbError('BACKUP_TOO_LARGE', { limitMb: 100 }), 'en')).toMatchObject({
      title: { key: 'settings.backup.tooLarge', params: { limitMb: 100 } },
      help: { key: 'setup.file.tooLargeHelp' },
    });
    expect(refusalOf(new DbError('BACKUP_INVALID', { rule: 15 }), 'vi')).toMatchObject({
      title: { key: 'setup.file.invalid' },
      help: { key: 'setup.file.invalidHelp' },
      toCurrency: false,
    });
  });

  it('too large: the file may be a backup of large data, which goes by a .db copy (ADR-0020)', () => {
    const { help } = refusalOf(new DbError('BACKUP_TOO_LARGE', { limitMb: 100 }), 'vi');
    const vietnamese = tIn('vi', help.key, help.params);
    expect(vietnamese).toContain('có thể là backup của dữ liệu lớn');
    expect(vietnamese).toContain('thư mục backups của thư mục dữ liệu');
    expect(vietnamese).toContain('project2c.db');
    expect(vietnamese).toMatch(/ Chưa có gì thay đổi\.$/);
    expect(vietnamese).not.toContain('nhỏ hơn');
    const english = tIn('en', help.key, help.params);
    expect(english).toContain('may be a backup of a large');
    expect(english).toContain('backups folder of the data folder');
    expect(english).toContain('project2c.db');
    expect(english).toMatch(/ Nothing has changed\.$/);
    expect(english).not.toContain('smaller');
  });

  it('a read that failed, not the file: says so', () => {
    expect(refusalOf(new Error('wasm'), 'vi')).toMatchObject({
      title: { key: 'setup.file.readFailed' },
      help: { key: 'setup.file.readFailedHelp' },
      toCurrency: false,
    });
  });
});

describe('a press of a button of the foot (T-630, review of PR 1885)', () => {
  const changed = (at: number, moved = false) => ({ at, moved });

  it('a key goes on at once: Enter or Space on the button (`detail` 0)', () => {
    expect(pressGoesOn(0, 1_010, changed(1_000))).toBe(true);
  });

  it('never the second click of a double one (`detail` 2), however late', () => {
    expect(pressGoesOn(2, 1_000 + DOUBLE_PRESS_MS + 400, changed(1_000, true))).toBe(false);
  });

  it('a click on the step the setup opened on, none changed yet, goes on', () => {
    expect(pressGoesOn(1, 50, null)).toBe(true);
  });

  it('a click soon after the step changed, the pointer on the button since: the second press of a double click moved past the system box', () => {
    expect(pressGoesOn(1, 1_065, changed(1_000))).toBe(false);
    expect(pressGoesOn(1, 1_000 + DOUBLE_PRESS_MS - 1, changed(1_000))).toBe(false);
  });

  it('a click soon after, the pointer having come onto the button or left it since, is meant: it goes on', () => {
    expect(pressGoesOn(1, 1_065, changed(1_000, true))).toBe(true);
  });

  it('a click once the double-click time is over goes on, the pointer still there', () => {
    expect(pressGoesOn(1, 1_000 + DOUBLE_PRESS_MS, changed(1_000))).toBe(true);
  });
});
