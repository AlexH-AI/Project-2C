import { fromLocalDate } from '@p2c/domain';
import { describe, expect, it, vi } from 'vitest';
import { CAP_GOLDEN_ROWS } from '../../domain/src/golden/so-va-tien-te.fixture';
import {
  cleanNote,
  cleanText,
  isFee,
  isLabel,
  optionalText,
  readsBackAsIs,
  requireAmount,
  requireName,
  requireRm,
  today,
} from './common';
import { openDatabase } from './database';
import { cryptoFill } from './ids';
import { softDeletePerson } from './team';
import { codeOf, d, errorOf, setup } from './test-support';

// Golden so-va-tien-te §6.3: the cap is 100 Billions of the currency's major unit (ADR-0018 §3).
describe('isFee, requireAmount', () => {
  it.each(CAP_GOLDEN_ROWS)('$id: $amount in $currency is a fee: $isFee', (row) => {
    expect(isFee(row.amount, row.currency)).toBe(row.isFee);
    expect(codeOf(() => requireAmount(row.amount, row.currency))).toBe(
      row.isFee ? undefined : 'AMOUNT_TOO_LARGE',
    );
  });

  it('takes a whole amount above 0 only, in every currency', () => {
    for (const currency of ['VND', 'USD'] as const) {
      for (const value of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 2, '1', null]) {
        expect(isFee(value, currency)).toBe(false);
      }
      expect(isFee(1, currency)).toBe(true);
      expect(codeOf(() => requireAmount(0, currency))).toBe('INVALID_AMOUNT');
      expect(codeOf(() => requireAmount(0.5, currency))).toBe('INVALID_AMOUNT');
    }
  });
});

describe('requireRm', () => {
  // CLR6-F1: the trash tells apart two deleted RMs of one name by the id of the one in the way.
  it('names a deleted RM with their id', async () => {
    const { db, rm } = await setup();
    softDeletePerson(db, rm.id);
    expect(errorOf(() => requireRm(db, rm.id))).toMatchObject({
      code: 'PERSON_NOT_FOUND',
      params: { name: 'An', as: 'rm', id: rm.id },
    });
  });
});

describe('today', () => {
  it('is the local calendar day of one read of the database clock', async () => {
    const now = vi.fn(() => new Date(2026, 8, 26, 23, 59));
    const db = await openDatabase({ now });
    now.mockClear();

    expect(today(db)).toEqual(d(26, 9, 2026));
    expect(now).toHaveBeenCalledTimes(1);
  });

  // T-398 (review of PR #1145): the instants never go back (DR6-178), the day goes with the machine.
  it('follows the machine clock set back across midnight, the instants still going forward', async () => {
    let machine = new Date(2026, 10, 8, 0, 5).getTime();
    const db = await openDatabase({ now: () => new Date(machine) });
    const before = db.now().getTime();
    machine = new Date(2026, 10, 7, 23, 55).getTime();

    expect(today(db)).toEqual(d(7, 11));
    expect(db.now().getTime()).toBe(before + 1);
  });

  it('stays on the day while the machine clock stands just before midnight', async () => {
    const db = await openDatabase({ now: () => new Date(2026, 10, 7, 23, 59, 59, 999) });
    const instants = [db.now(), db.now()];

    expect(instants.map((instant) => fromLocalDate(instant))).toEqual([d(8, 11), d(8, 11)]);
    expect(today(db)).toEqual(d(7, 11));
  });

  it('reads the given clock inside withSources', async () => {
    const db = await openDatabase({ now: () => new Date(2026, 10, 8, 12) });
    const sources = { now: () => new Date(2026, 9, 1, 12), random: cryptoFill };

    expect(db.withSources(sources, () => today(db))).toEqual(d(1, 10));
  });
});

describe('requireName', () => {
  it('stores a name trimmed and composed (NFC), whatever form it was typed in (DR-49)', () => {
    expect(requireName(' Hừng Đông '.normalize('NFD'))).toBe('Hừng Đông');
    expect(requireName('Hừng Đông')).toBe('Hừng Đông'.normalize('NFC'));
  });

  it('refuses an empty name, and a NUL that the database would cut the name at', () => {
    expect(codeOf(() => requireName('  '))).toBe('NAME_REQUIRED');
    expect(codeOf(() => requireName('A\u0000B'))).toBe('INVALID_TEXT');
  });

  it('drops a U+FEFF that starts the name, and takes control characters alone as empty', () => {
    expect(requireName('\u{FEFF}Sao Mai')).toBe('Sao Mai');
    expect(codeOf(() => requireName('\u0001\u0007\u009F'))).toBe('NAME_REQUIRED');
  });
});

// CL3-A16: text is checked as typed, before the invisible characters go. Dropping U+200B first
// would join the halves of the emoji around it into one, a character no one typed.
describe('cleanText, cleanNote', () => {
  it('refuse halves of a pair kept apart by an invisible character, not join them', () => {
    for (const clean of [cleanText, cleanNote]) {
      expect(codeOf(() => clean('\uD83D\u{200B}\uDE00 Lan'))).toBe('INVALID_TEXT');
      expect(clean('😀\u{200B} Lan')).toBe('😀 Lan');
    }
  });
});

describe('optionalText', () => {
  it('trims the text, gives null when empty, and refuses a NUL as requireName does (R2-13)', () => {
    expect(optionalText(' Gửi minh họa ')).toBe('Gửi minh họa');
    expect(optionalText('  ')).toBeNull();
    expect(optionalText(undefined)).toBeNull();
    expect(codeOf(() => optionalText('A\u0000B'))).toBe('INVALID_TEXT');
  });

  it('refuses a lone surrogate half, which the database would store as U+FFFD', () => {
    expect(codeOf(() => optionalText('Gặp lại\u{D800}'))).toBe('INVALID_TEXT');
    expect(codeOf(() => optionalText('\u{DC00}'))).toBe('INVALID_TEXT');
    expect(optionalText('Gửi 🌟')).toBe('Gửi 🌟');
  });

  // DR6-72 (Owner 23/10/2026, T-291): as a name or a KYC value, text with nothing to see is empty.
  it('gives null for text with nothing to see, and keeps text with something as typed, trimmed', () => {
    for (const text of ['\u{3164}', '\u{2800}', '\u{FE0F}', '\u{85}', ' \u{200B}\u{85}\u{7} ']) {
      expect(optionalText(text)).toBeNull();
    }
    // `trim` of JavaScript keeps U+0085, as the spec says (Phase 3 §4).
    expect(optionalText(' \u{85}Gửi\u{3164} ')).toBe('\u{85}Gửi\u{3164}');
  });
});

// DR6-137 (review of PR 907): one rule, which a label of an AI analysis and the backup import read.
describe('readsBackAsIs', () => {
  it('takes text the database reads back as it is, a U+FEFF inside it or at its end too', () => {
    for (const text of ['Sao Mai', '', 'glm-5.3 😀', 'a\u{FEFF}b', 'x\u{FEFF}']) {
      expect(readsBackAsIs(text)).toBe(true);
    }
  });

  it('refuses a NUL, a lone surrogate half and a U+FEFF that starts the text', () => {
    for (const text of ['A\u0000B', 'Gặp lại\u{D800}', '\u{DC00}', '\u{FEFF}', '\u{FEFF}alpha']) {
      expect(readsBackAsIs(text)).toBe(false);
    }
  });
});

describe('isLabel', () => {
  it('takes text with something to see that reads back as it is', () => {
    for (const text of ['glm-5.3', `${'g'.repeat(98)}😀`, 'glm\u{200B}-5.3']) {
      expect(isLabel(text)).toBe(true);
    }
  });

  // DR6-159: blank as every other check of the app reads it (`normalizeText`, its cases in domain).
  it('refuses text with nothing to see, invisible characters alone too', () => {
    for (const text of ['', '  ', ' \u{200B}\u{3164} ']) {
      expect(isLabel(text)).toBe(false);
    }
  });

  it('refuses what is not text or does not read back as it is', () => {
    for (const text of [null, undefined, 5, 'glm\0-5.3', '\u{FEFF}glm', 'glm\u{D800}']) {
      expect(isLabel(text)).toBe(false);
    }
  });
});
