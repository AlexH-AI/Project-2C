import { describe, expect, it, vi } from 'vitest';
import { setDataCurrency } from '../i18n/language';
import { apartLabel } from './NameMask';
import { createNameMask, maskName, namesApart, NAME_MASK_KEY, type MaskStorage } from './name-mask';

/** A machine's webview storage, kept in a map: two stores on one stand for two runs of the app. */
function fakeStorage(): () => MaskStorage {
  const kept = new Map<string, string>();
  const storage: MaskStorage = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
  };
  return () => storage;
}

const throwing = (): MaskStorage => {
  throw new Error('SecurityError');
};

// app-shell.html #privacy: the first letter of each word, the code of a customer left alone.
describe('maskName', () => {
  it('keeps the first letter of each word, upper case, with its marks', () => {
    expect(maskName('Nguyễn Văn Hùng')).toBe('N. V. H.');
    expect(maskName('Đỗ Khánh Linh')).toBe('Đ. K. L.');
    expect(maskName('ánh')).toBe('Á.');
    expect(maskName('Ông Ích Ưng')).toBe('Ô. Í. Ư.');
  });

  it('reads a base and its marks as one letter, and leaves out the spaces around words', () => {
    expect(maskName('Ánh Đỗ')).toBe('Á. Đ.');
    expect(maskName('  Trịnh   Minh\tAnh \n')).toBe('T. M. A.');
  });

  it('writes a name of one word as one letter, and nothing as nothing', () => {
    expect(maskName('Linh')).toBe('L.');
    expect(maskName('')).toBe('');
    expect(maskName('   ')).toBe('');
  });

  it('gives two customers with the same first letters the same short form', () => {
    // Told apart by their codes, which are not masked (Phạm Gia Long, Phan Gia Lộc).
    expect(maskName('Phạm Gia Long')).toBe(maskName('Phan Gia Lộc'));
  });

  it('skips what holds no letter or digit, and starts a word at its first letter', () => {
    expect(maskName('Lê - (Văn) Tám')).toBe('L. V. T.');
  });

  // T-581: a name `requireName` takes but with no first letter is never masked to nothing, which
  // would leave a link or a button with no name.
  it('writes a name with no letter or digit as the dots, never as nothing', () => {
    expect(maskName('😀')).toBe('•••');
    expect(maskName('???')).toBe('•••');
    expect(maskName('— —')).toBe('•••');
  });
});

type Row = { name: string; code: string; day?: string };

// DR6-184: the name of a row's button or link says what tells it apart from a namesake.
describe('namesApart', () => {
  const words = (rows: Row[], tells: ((row: Row) => string)[] = [(row) => row.code]) => {
    const apart = namesApart(rows, (row) => row.name, tells);
    return rows.map(apart);
  };

  it('adds nothing to a name no other row has', () => {
    expect(
      words([
        { name: 'Trần Thu Hà', code: 'K-1' },
        { name: 'Lê Văn Bảo', code: 'K-2' },
      ]),
    ).toEqual([[], []]);
  });

  it('reads names alike as search does: case, marks and where the tone mark sits aside', () => {
    expect(
      words([
        { name: 'Trần Thu Hà', code: 'K-1' },
        { name: 'trần thu hà', code: 'K-2' },
        { name: 'Nguyễn Thị Thuý', code: 'K-3' },
        { name: 'Nguyễn Thị Thúy', code: 'K-4' },
        { name: 'Lê Văn Bảo', code: 'K-5' },
      ]),
    ).toEqual([['K-1'], ['K-2'], ['K-3'], ['K-4'], []]);
  });

  it('says the next word only for the rows the words before leave alike', () => {
    const rows = [
      { name: 'Hồ Minh Dũng', code: 'K-1', day: '17/09' },
      { name: 'Hồ Minh Dũng', code: 'K-2', day: '17/09' },
      { name: 'Hồ Minh Dũng', code: 'K-1', day: '14/09' },
    ];
    expect(words(rows, [(row) => row.day!, (row) => row.code])).toEqual([
      ['17/09', 'K-1'],
      ['17/09', 'K-2'],
      ['14/09'],
    ]);
  });

  // DS-86: rows alike in every word still read apart, each group numbered from 1 in row order.
  it('numbers each group of rows alike in every word from 1, in the order of the rows, after every word', () => {
    const rows = [
      { name: 'An', code: 'K-1', day: '17/09' },
      { name: 'Bình', code: 'K-2', day: '17/09' },
      { name: 'an', code: 'K-1', day: '17/09' },
      { name: 'An', code: 'K-1', day: '14/09' },
      { name: 'Chi', code: 'K-3', day: '17/09' },
      { name: 'Bình', code: 'K-2', day: '17/09' },
      { name: 'AN', code: 'K-1', day: '17/09' },
    ];
    expect(words(rows, [(row) => row.day!, (row) => row.code])).toEqual([
      ['17/09', 'K-1', 'số 1'],
      ['17/09', 'K-2', 'số 1'],
      ['17/09', 'K-1', 'số 2'],
      ['14/09'],
      [],
      ['17/09', 'K-2', 'số 2'],
      ['17/09', 'K-1', 'số 3'],
    ]);
  });

  it('numbers rows alike by name when no word is given, and only those', () => {
    const rows = [
      { name: 'An', code: 'K-1' },
      { name: 'An', code: 'K-2' },
      { name: 'Bình', code: 'K-3' },
    ];
    expect(words(rows, [])).toEqual([['số 1'], ['số 2'], []]);
  });

  it('numbers in the language of the run, a row told apart by a word getting no number', () => {
    const rows = [
      { name: 'An', code: 'K-1' },
      { name: 'An', code: 'K-1' },
      { name: 'An', code: 'K-2' },
    ];
    setDataCurrency('USD', 'vi');
    try {
      expect(words(rows)).toEqual([['K-1', 'no. 1'], ['K-1', 'no. 2'], ['K-2']]);
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  // The words of a row are found by the row itself, as `rows` holds it (DS-86).
  it('adds nothing for a row it was not given', () => {
    const rows = [
      { name: 'An', code: 'K-1' },
      { name: 'An', code: 'K-1' },
    ];
    expect(namesApart(rows, (row) => row.name, [(row) => row.code])({ ...rows[0]! })).toEqual([]);
  });
});

describe('apartLabel', () => {
  it('names a row by its text alone, or the text then what tells it apart', () => {
    expect(apartLabel('T. T. H.', [])).toBeUndefined();
    expect(apartLabel('T. T. H.', ['K-1'])).toBe('T. T. H. · K-1');
  });

  // An empty word tells nothing apart: no label that only repeats the text (NEON-1790-8).
  it('leaves out empty words, and names by the text alone when only they are left', () => {
    expect(apartLabel('X', [''])).toBeUndefined();
    expect(apartLabel('X', ['', ''])).toBeUndefined();
    expect(apartLabel('X', ['', 'K-1'])).toBe('X · K-1');
  });
});

describe('createNameMask', () => {
  it('starts unmasked on a machine that stored nothing, or a value it does not know', () => {
    const storage = fakeStorage();
    expect(createNameMask(storage).masked()).toBe(false);
    storage().setItem(NAME_MASK_KEY, 'yes');
    expect(createNameMask(storage).masked()).toBe(false);
  });

  it('remembers a change for the next run of the app', () => {
    const storage = fakeStorage();
    createNameMask(storage).set(true);
    expect(storage().getItem(NAME_MASK_KEY)).toBe('on');
    const next = createNameMask(storage);
    expect(next.masked()).toBe(true);
    next.set(false);
    expect(createNameMask(storage).masked()).toBe(false);
  });

  it('tells its listeners of a change, once, and not of a change to what it was', () => {
    const mask = createNameMask(fakeStorage());
    const heard = vi.fn();
    const leave = mask.subscribe(heard);
    mask.set(true);
    mask.set(true);
    expect(heard).toHaveBeenCalledTimes(1);
    leave();
    mask.set(false);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('keeps working on storage that throws: unmasked at first, a change kept for this run', () => {
    const mask = createNameMask(throwing);
    expect(mask.masked()).toBe(false);
    mask.set(true);
    expect(mask.masked()).toBe(true);
  });
});
