/** V7 (spec §6.4, §8): wrong extraction facts are dropped one by one. */
import type { Language } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { extractionOutputSchema } from './schema';
import { NEL, ZWSP } from './test-support';
import { EXTRACTION_FIELDS, filterExtraction, validateOutput } from './validator';

const note =
  'Chị nói hai vợ chồng có 2 bé,\n  bé lớn năm sau vào cấp 3. Chị sinh năm 1984. ' +
  'Nhà chị đang có hợp đồng Prudential PRU-Hành Trang.';

const input = { note, fields: EXTRACTION_FIELDS };

const fact = (field: string, value: string | number | boolean, quote: string) => ({
  field,
  value,
  quote,
});

const filter = (...facts: ReturnType<typeof fact>[]) =>
  filterExtraction(extractionOutputSchema.parse({ facts }), input, 'vi');

describe('EXTRACTION_FIELDS', () => {
  it('lists every trường of the catalog but those taken from the hồ sơ KH', () => {
    expect(EXTRACTION_FIELDS).toHaveLength(19);
    expect(EXTRACTION_FIELDS).not.toContain('birthYear');
    expect(EXTRACTION_FIELDS).not.toContain('gender');
    expect(EXTRACTION_FIELDS.slice(0, 2)).toEqual(['residence', 'maritalStatus']);
  });
});

describe('filterExtraction — V7', () => {
  it('keeps valid facts, with the value taken to the type of its trường', () => {
    expect(
      filter(
        fact('childrenCount', '2', 'hai vợ chồng có 2 bé'),
        fact('maritalStatus', 'Đã kết hôn', 'hai vợ chồng'),
      ),
    ).toEqual({
      kept: [
        fact('childrenCount', 2, 'hai vợ chồng có 2 bé'),
        fact('maritalStatus', 'Đã kết hôn', 'hai vợ chồng'),
      ],
      dropped: [],
    });
  });

  it('drops birthYear and gender, and a trường that is not allowed', () => {
    const result = filter(
      fact('birthYear', '1984', 'Chị sinh năm 1984'),
      fact('gender', 'Nữ', 'Chị'),
      fact('hobby', 'Golf', 'Chị'),
      fact('childrenCount', '2', 'có 2 bé'),
    );
    expect(result.kept).toEqual([fact('childrenCount', 2, 'có 2 bé')]);
    expect(result.dropped).toEqual([
      { code: 'V7', path: 'facts[0].field', detail: 'trường "birthYear" không được phép' },
      { code: 'V7', path: 'facts[1].field', detail: 'trường "gender" không được phép' },
      { code: 'V7', path: 'facts[2].field', detail: 'trường "hobby" không được phép' },
    ]);
  });

  it('never keeps birthYear or gender, even when the input lists them', () => {
    const output = extractionOutputSchema.parse({
      facts: [fact('birthYear', '1984', 'Chị sinh năm 1984'), fact('gender', 'Nữ', 'Chị')],
    });
    const result = filterExtraction(output, { note, fields: ['birthYear', 'gender'] }, 'vi');
    expect(result.kept).toEqual([]);
    expect(result.dropped.map((issue) => issue.path)).toEqual(['facts[0].field', 'facts[1].field']);
  });

  it('keeps at most 40 characters of an unknown trường in the detail', () => {
    const field = 'x'.repeat(100);
    expect(filter(fact(field, 'Golf', 'Chị')).dropped).toEqual([
      { code: 'V7', path: 'facts[0].field', detail: `trường "${'x'.repeat(39)}…" không được phép` },
    ]);
  });

  it('drops a value its trường cannot hold', () => {
    const result = filter(
      fact('childrenCount', 'hai', 'có 2 bé'),
      fact('hasProtection', 'có', 'đang có hợp đồng'),
      fact('hasProtection', true, 'đang có hợp đồng'),
    );
    expect(result.kept).toEqual([fact('hasProtection', true, 'đang có hợp đồng')]);
    expect(result.dropped).toEqual([
      {
        code: 'V7',
        path: 'facts[0].value',
        detail: 'giá trị không hợp với trường "childrenCount"',
      },
      {
        code: 'V7',
        path: 'facts[1].value',
        detail: 'giá trị không hợp với trường "hasProtection"',
      },
    ]);
  });

  it('drops a quote that is not in the note, comparing with white space collapsed', () => {
    const result = filter(
      fact('childrenCount', '2', 'có 2 bé, bé lớn năm sau'),
      fact('childrenCount', '3', 'có 3 bé'),
      fact('maritalStatus', 'Đã kết hôn', 'Hai vợ chồng'),
    );
    expect(result.kept).toEqual([fact('childrenCount', 2, 'có 2 bé, bé lớn năm sau')]);
    expect(result.dropped).toEqual([
      { code: 'V7', path: 'facts[1].quote', detail: 'trích dẫn không có trong ghi chú' },
      { code: 'V7', path: 'facts[2].quote', detail: 'trích dẫn không có trong ghi chú' },
    ]);
  });

  it('keeps a quote written in NFD against a note in NFC, and the other way round', () => {
    const decomposed = 'hai vợ chồng có 2 bé'.normalize('NFD');
    expect(filter(fact('childrenCount', '2', decomposed)).kept).toHaveLength(1);
    const nfdNote = { note: note.normalize('NFD'), fields: EXTRACTION_FIELDS };
    const output = extractionOutputSchema.parse({ facts: [fact('childrenCount', '2', 'có 2 bé')] });
    expect(filterExtraction(output, nfdNote, 'vi').kept).toHaveLength(1);
  });

  // DR6-199 (G5 §16.4): both are read as the app stores a note (K20, K25): a character that shows
  // nothing is dropped, and every Unicode white space, U+0085 too, is a space.
  it.each([
    ['U+200B inside a word', `Chị si${ZWSP}nh năm 1984`],
    ['U+200B next to a space', `Chị sinh${ZWSP} năm 1984`],
    ['U+0085 for a space', `Chị sinh${NEL}năm 1984`],
    ['U+0085 where the note breaks its line', `có 2 bé,${NEL}bé lớn`],
    // White space at the ends of a quote need not be in the note, where "1984" ends its sentence.
    ['U+0085 at its end', `năm 1984${NEL}`],
    ['a space, then U+200B, at its end', `năm 1984 ${ZWSP}`],
  ])('keeps a quote with %s that reads as the note does', (_, quote) => {
    expect(filter(fact('occupation', 'x', quote))).toEqual({
      kept: [fact('occupation', 'x', quote)],
      dropped: [],
    });
  });

  it('reads the note the same way: U+200B and U+0085 typed in it', () => {
    const typed = { note: `Chị si${ZWSP}nh${NEL}năm 1984`, fields: EXTRACTION_FIELDS };
    const output = extractionOutputSchema.parse({
      facts: [fact('occupation', 'x', 'Chị sinh năm 1984')],
    });
    expect(filterExtraction(output, typed, 'vi').kept).toHaveLength(1);
  });

  // A dropped character puts no space: the words then run together, as they would in the note.
  it.each([
    ['U+200B', ZWSP],
    // White space to JavaScript, a character that shows nothing to the app (K20).
    ['U+FEFF', String.fromCodePoint(0xfeff)],
  ])('drops a quote with %s in place of a space', (_, invisible) => {
    expect(filter(fact('occupation', 'x', `Chị sinh${invisible}năm 1984`)).dropped).toEqual([
      { code: 'V7', path: 'facts[0].quote', detail: 'trích dẫn không có trong ghi chú' },
    ]);
  });

  it('runs no V3–V6: the name of a contract the KH holds is a fact', () => {
    const output = {
      facts: [
        fact(
          'protectionDetails',
          'Hợp đồng Prudential PRU-Hành Trang',
          'hợp đồng Prudential PRU-Hành Trang',
        ),
      ],
    };
    expect(validateOutput('extraction', output, undefined, 'vi')).toEqual([]);
    expect(filterExtraction(extractionOutputSchema.parse(output), input, 'vi')).toEqual({
      kept: output.facts,
      dropped: [],
    });
  });
});

// English G5 §3.10 (Owner 13/12/2026): macOS and phones type curly quotes, models often give the
// quote back with straight ones.
describe('filterExtraction — quotation marks by the language of the call', () => {
  const read = (typed: string, quote: string, language: Language) => {
    const facts = [fact('occupation', 'x', quote)];
    const { kept, dropped } = filterExtraction(
      { facts },
      { note: typed, fields: EXTRACTION_FIELDS },
      language,
    );
    expect(kept.length + dropped.length).toBe(1);
    // A kept quote stays as the model wrote it.
    return kept.length === 1 && kept[0]!.quote === quote;
  };

  const WIFE = 'The customer’s wife runs the clinic.';

  it('keeps a quote with a straight apostrophe for a curly one in an English call only', () => {
    expect(read(WIFE, "customer's wife runs the clinic", 'en')).toBe(true);
    expect(read(WIFE, "customer's wife runs the clinic", 'vi')).toBe(false);
  });

  it('drops a quote with another word in both', () => {
    expect(read(WIFE, "customer's husband", 'en')).toBe(false);
    expect(read(WIFE, "customer's husband", 'vi')).toBe(false);
  });

  it.each([
    ['’', "'"],
    ['‘', "'"],
    ['ʼ', "'"],
    ['“', '"'],
    ['”', '"'],
  ])('reads %s as %s in the note and in the quote', (curly, straight) => {
    const [typed, quote] = [curly, straight].map((mark) => `She said ${mark}no loans`);
    expect(read(typed!, quote!, 'en')).toBe(true);
    expect(read(quote!, typed!, 'en')).toBe(true);
    expect(read(typed!, quote!, 'vi')).toBe(false);
    expect(read(quote!, typed!, 'vi')).toBe(false);
  });

  // Every mark of the text is read, not the first alone.
  it.each([
    ['The customer’s wife doesn’t work.', "customer's wife doesn't work"],
    ['She said “no loans” and “no debts”.', 'said "no loans" and "no debts"'],
  ])('reads two of a kind in %s', (typed, quote) => {
    expect(read(typed, quote, 'en')).toBe(true);
  });

  it('reads no more than the marks: a capital, or a comma left out, is another text', () => {
    expect(read(WIFE, "Customer's wife runs", 'en')).toBe(false);
    expect(read('Married, two children.', 'Married two children', 'en')).toBe(false);
  });

  it('takes no apostrophe for a quotation mark, nor a missing one for either', () => {
    expect(read('She said “no loans”', "She said 'no loans'", 'en')).toBe(false);
    expect(read(WIFE, 'customers wife', 'en')).toBe(false);
  });
});
