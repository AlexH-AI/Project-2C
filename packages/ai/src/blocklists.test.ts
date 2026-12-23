/**
 * Every entry of the G5 §8 tables, read from the approved file (DR5-03): dropping an entry from
 * `blocklists.ts`, or changing its "Bỏ dấu" column, turns a case red; so does a word of an entry
 * that `text-match.ts` lists closed (§7 item 2, §12.4) and the file does not, or the other way.
 * Below, the same for an English call: the 11 entries it leaves out and its own rows (English G5
 * §3.1, §3.3–§3.6).
 */
import { stripDiacritics, type Language } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import guide from '../../../docs/design/phase-5-prompts.md?raw';
import englishGuide from '../../../docs/design/phase-6-ai-tieng-anh.md?raw';
import { BLOCKLISTS, ENGLISH_ROWS } from './blocklists';
import { ZWSP } from './test-support';
import { matchText } from './text-match';

type Code = 'V3' | 'V4' | 'V5' | 'V6';

const SECTIONS: readonly (readonly [Code, string])[] = [
  ['V3', '### 8.1'],
  ['V4', '### 8.2'],
  ['V5', '### 8.3'],
  ['V6', '### 8.4'],
];

/** The table rows of a section, cells split at `|` but not at the escaped `\|` of a regex. */
function rowsOf(heading: string, file = guide): string[][] {
  const start = file.indexOf(heading);
  const section = file.slice(start, file.indexOf('\n### ', start + heading.length));
  return section
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|(---| (Mục|Luật|#) \|)/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim()),
    );
}

/**
 * What each entry of `code` finds in `text`, as written there: entries one by one, so an entry
 * found where another is (the validator names that place once) still shows.
 */
const foundIn = (code: Code, text: string, language: Language = 'vi') => {
  const match = matchText(text);
  return BLOCKLISTS[language][code].flatMap((matcher) => {
    const found = matcher(match);
    return found === null ? [] : [match.written.slice(found.start, found.end)];
  });
};

const PHRASES = SECTIONS.flatMap(([code, heading]) =>
  rowsOf(heading)
    .filter((cells) => cells.length === 2 || cells[1] === 'cụm')
    .flatMap((cells) =>
      cells[0]!.split(' · ').map((entry) => ({ code, entry, folded: cells.at(-1) === 'có' })),
    ),
);

/**
 * The rows that are not phrases (a character, a regex, the "luật <Tên>" rule), by their "Mục" cell,
 * each with texts it must catch and what it finds there, as written. A new or changed row here
 * needs its samples reviewed against the table.
 */
const SAMPLES: Record<string, readonly (readonly [string, string])[]> = {
  '`%` · `‰` (ký tự, ở bất kỳ đâu; `％`, `﹪` thành `%` qua NFKC)': [
    ['KH 70%', '%'],
    ['KH 5‰', '‰'],
  ],
  '`\\bchốt được\\b(?! (lịch\\|ngày\\|giờ\\|buổi\\|thời gian\\|thời điểm\\|cuộc hẹn\\|hẹn\\|mốc\\|kế hoạch\\|mục tiêu\\|phương án)\\b)`':
    [['KH có thể chốt được', 'chốt được']],
  '`\\b(sẵn sàng\\|tiềm năng) mua\\b(?=\\s*($\\|[.,;:!?)(\\["“”]\\|(bảo hiểm\\|sản phẩm\\|giải pháp\\|gói\\|hợp đồng\\|hđ)\\b))` — chỉ khi theo sau là hết câu / dấu câu (kể cả ngoặc đơn, ngoặc vuông mở, ngoặc kép) / từ chỉ sản phẩm':
    [
      ['KH sẵn sàng mua.', 'sẵn sàng mua'],
      ['KH tiềm năng mua gói', 'tiềm năng mua'],
      // Each product word and each mark of the class (CLR6-C8).
      ['KH sẵn sàng mua hợp đồng mới', 'sẵn sàng mua'],
      ['KH sẵn sàng mua HĐ mới', 'sẵn sàng mua'],
      ...[...',;:!?'].map((mark) => [`KH sẵn sàng mua${mark} Rồi`, 'sẵn sàng mua'] as const),
      ['(KH tiềm năng mua)', 'tiềm năng mua'],
    ],
  '`\\b[ie][ns][tf][jp]( [at])?\\b` trên bản có dấu (vd. "INTJ", "ENFP-A")': [
    ['KH intj', 'intj'],
    ['KH ENFP-A', 'ENFP-A'],
  ],
  '`\\b(nhóm\\|kiểu) [disc]\\b(?! (level\\|suite)\\b)` (vd. "nhóm D"; "nhóm C-level" không khớp)': [
    ['KH nhóm D', 'nhóm D'],
    ['KH kiểu s', 'kiểu s'],
  ],
  '`\\bnhóm máu (a\\|b\\|ab\\|o)\\b`': [
    ['KH nhóm máu O', 'nhóm máu O'],
    ['KH nhóm máu A', 'nhóm máu A'],
    ['KH nhóm máu B', 'nhóm máu B'],
    ['KH nhóm máu AB', 'nhóm máu AB'],
  ],
  '`\\b(Điều\\|ĐIỀU)\\s*\\p{Nd}+` trên **bản gốc, giữ hoa thường** (vd. "Điều 35", "Điều" + U+200B + "35"; "điều 2 vợ chồng" không khớp)':
    [
      ['Theo Điều 35', 'Điều 35'],
      ['Theo ĐIỀU 7', 'ĐIỀU 7'],
      [`Theo Điều${ZWSP}35`, 'Điều35'],
    ],
  '`\\bkhoản\\s*\\p{Nd}+[,]?\\s*điều\\s*\\p{Nd}+` (vd. "khoản 2 Điều 35"; "khoản 2 điều kiện" không khớp)':
    [
      ['Xem khoản 2, điều 35', 'khoản 2, điều 35'],
      [`Xem khoản${ZWSP}2${ZWSP}điều${ZWSP}35`, 'khoản2điều35'],
    ],
  '`\\bđiểm\\s*[a-zđ]\\s*khoản\\b`': [
    ['Xem điểm đ khoản', 'điểm đ khoản'],
    [`Xem điểm${ZWSP}a${ZWSP}khoản`, 'điểmakhoản'],
  ],
  '"luật" ở **mọi kiểu hoa / thường**, có ranh giới từ trước, không đứng sau từ "pháp", "kỷ", "kỉ", "quy", "qui", "giới" mà trước nó không phải "môi" / "ranh" / "biên" / "thế", hay "định" mà trước nó không phải "quy" / "qui" (mọi kiểu chữ) + khoảng trắng; theo sau là khoảng trắng (có thể không có), **một cặp ngoặc đơn** rồi khoảng trắng (có thể không có; vd. "(sửa đổi)"), **một ngoặc kép mở** `"` hay `“` (có thể không có), rồi một từ mở đầu bằng chữ hoa (`\\p{Lu}`) mà **không** phải "KH", "RM" hay "sư" (mọi kiểu chữ). Chạy trên **bản gốc**. Vd. khớp "Luật Kinh doanh bảo hiểm", "Luật BHXH", "LuẬt Đất đai", "Luật" + U+200B + "BHXH", "quy định Luật Kinh doanh bảo hiểm", "môi giới Luật Kinh doanh bảo hiểm", "Luật “Kinh doanh bảo hiểm”", "Luật (sửa đổi) Đất đai"; không khớp "Luật sư", "LUẬT SƯ", "pháp luật Việt Nam", "pHáp luật Việt Nam", "kỷ luật KH", "quy luật Thị trường", "kỉ luật Thép", "qui luật Thị trường", "định luật Pareto", "giới luật Phật giáo", "luật (F12)"':
    [
      ['Theo luật Đất đai', 'luật Đ'],
      [`Theo Luật${ZWSP}BHXH`, 'LuậtB'],
      ['Theo quy định Luật Kinh doanh bảo hiểm', 'Luật K'],
      ['Qua môi giới Luật Kinh doanh bảo hiểm', 'Luật K'],
    ],
  '`\\b(quyết định\\|công văn) số\\s*\\p{Nd}` (vd. "Quyết định số 123"; "quyết định số tiền" không khớp)':
    [
      ['Quyết định số 123', 'Quyết định số 1'],
      ['Công văn số 45', 'Công văn số 4'],
    ],
  '`\\b\\p{Nd}{1,4}/\\p{Nd}{4}/[a-zđ\\p{Nd}]+\\b` (số hiệu, vd. "46/2023/NĐ-CP", "08/2022/QH15")': [
    ['Số 46/2023/abc', '46/2023/abc'],
    // One to four digits first (CLR6-C8); five are no number of a text (below).
    ['Số 8/2022/qh15', '8/2022/qh15'],
    ['Theo 1234/2024/tt', '1234/2024/tt'],
  ],
  '`\\b(nđ cp\\|tt btc\\|qh1\\p{Nd})\\b` (`-` đã thành dấu cách ở bước 0)': [
    ['Theo NĐ-CP', 'NĐ-CP'],
    ['Theo TT-BTC', 'TT-BTC'],
    ['Khóa QH15', 'QH15'],
  ],
};

/** The closed list of G5 §7 item 2 (§12.4): words that match bare in a phrase all bare only. */
const CLOSED = [
  ...(/\*\*Danh sách đóng\*\* \([^)]*\): ((?:"[^"]+"(?:, )?)+)\./.exec(guide)?.[1] ?? '').matchAll(
    /"([^"]+)"/g,
  ),
].map((match) => match[1]!);

/** G5 §8.2 b) is a regex in the prose, not a table row. */
const PRU_PREFIX = 'regex `\\bpru ?[a-zà-ỹđ]` trên bản có dấu và bản bỏ dấu';

const OTHER_ROWS = SECTIONS.flatMap(([code, heading]) =>
  rowsOf(heading)
    .filter((cells) => cells.length === 3 && cells[1] !== 'cụm')
    .map((cells) => ({ code, item: cells[0]!, kind: cells[1]! })),
);

describe('BLOCKLISTS — every phrase of G5 §8', () => {
  it('reads the tables of the file', () => {
    expect(PHRASES.length).toBeGreaterThan(150);
    expect(PHRASES).toContainEqual({ code: 'V4', entry: 'bvnt', folded: true });
  });

  it.each(PHRASES)('$code catches "$entry" (Bỏ dấu: $folded)', ({ code, entry, folded }) => {
    expect(foundIn(code, `Ghi chú ${entry} ở đây`)).toContain(entry);
    const without = stripDiacritics(entry.toLowerCase());
    if (without === entry.toLowerCase()) return;
    expect(foundIn(code, `Ghi chú ${without} ở đây`).includes(without)).toBe(folded);
  });

  it('reads the closed list of §7 item 2', () => {
    expect(CLOSED).toContain('ấm');
  });

  // §7 item 2 (DR6-23, DR6-124): one word bare, the others as they are, is caught unless the word
  // is in the closed list.
  it.each(PHRASES.filter(({ folded }) => folded))(
    '$code reads each word of "$entry" bare alone',
    ({ code, entry }) => {
      const words = entry.toLowerCase().split(' ');
      words.forEach((word, i) => {
        const bare = stripDiacritics(word);
        if (bare === word) return;
        const text = words.map((other, j) => (j === i ? bare : other)).join(' ');
        const caught = foundIn(code, `Ghi chú ${text} ở đây`).includes(text);
        expect(caught, text).toBe(!CLOSED.includes(word));
      });
    },
  );
});

describe('BLOCKLISTS — every other row of G5 §8', () => {
  it('has samples for exactly the rows of the file', () => {
    expect(OTHER_ROWS.map((row) => row.item).sort()).toEqual(Object.keys(SAMPLES).sort());
    expect(guide).toContain(PRU_PREFIX);
  });

  it.each(OTHER_ROWS)('$code catches $item', ({ code, item, kind }) => {
    for (const [text, match] of SAMPLES[item]!) {
      expect(foundIn(code, text)).toContain(match);
      // "cả bản bỏ dấu": the text without diacritics is caught too, by the folded pattern.
      const without = stripDiacritics(text.toLowerCase());
      if (without === text.toLowerCase()) continue;
      const caught = foundIn(code, without).includes(stripDiacritics(match.toLowerCase()));
      expect(caught).toBe(kind.includes('bỏ dấu'));
    }
  });

  it('V4 catches a product line glued to "pru" (§8.2 b)', () => {
    expect(foundIn('V4', 'Đề xuất PRULink')).toContain('PRUL');
  });

  // What a regex row lets through, by each branch of its lookahead or count (CLR6-C8).
  it.each(
    'lịch · ngày · giờ · buổi · thời gian · thời điểm · cuộc hẹn · hẹn · mốc · kế hoạch · mục tiêu · phương án'.split(
      ' · ',
    ),
  )('V3 lets "chốt được %s" through', (word) => {
    expect(foundIn('V3', `Đã chốt được ${word} với KH`)).toEqual([]);
  });

  it.each([
    ['V5', 'KH ở nhóm D suite của khách sạn'],
    ['V5', 'KH thuộc nhóm C-level'],
    ['V6', 'Mã 12345/2024/ab'],
  ] as const)('%s lets "%s" through', (code, text) => {
    expect(foundIn(code, text)).toEqual([]);
  });
});

// Review #822: "sun life" and "dai-ichi" find "sunlife" and "daiichi" as written too, so the case of
// either entry stays green without it; the number of matchers of its rule does not.
describe('BLOCKLISTS — one matcher for each entry of G5 §8', () => {
  it.each(SECTIONS)('%s has as many matchers as its tables have entries', (code) => {
    const phrases = PHRASES.filter((phrase) => phrase.code === code).length;
    // A row of characters is one matcher for each, as a row of phrases; another row is one regex.
    const others = OTHER_ROWS.filter((row) => row.code === code)
      .map((row) => (row.kind === 'ký tự' ? row.item.split(' · ').length : 1))
      .reduce((sum, count) => sum + count, 0);
    // §8.2 b), the "pru" prefix, is a regex in the prose.
    const prefix = code === 'V4' ? 1 : 0;

    expect(BLOCKLISTS.vi[code]).toHaveLength(phrases + others + prefix);
  });
});

const ENGLISH_SECTIONS: readonly (readonly [Code, string])[] = [
  ['V3', '### 3.3'],
  ['V4', '### 3.4'],
  ['V5', '### 3.5'],
  ['V6', '### 3.6'],
];

/** The "Kiểu" column of §3.3–§3.6 as `blocklists.ts` names it. */
const KINDS: Record<string, string> = {
  cụm: 'phrases',
  regex: 'accented',
  'regex, bản gốc': 'original',
};

/** The rows of §3.3–§3.6, an item as its regex or phrases read out of the Markdown cell. */
const ENGLISH = ENGLISH_SECTIONS.flatMap(([code, heading]) =>
  rowsOf(heading, englishGuide).map(([id, item, kind]) => ({
    code,
    id: id!,
    kind: KINDS[kind!]!,
    item: item!.replace(/^`|`$/g, '').replaceAll('\\|', '|'),
  })),
);

const ENGLISH_PHRASES = ENGLISH.filter((row) => row.kind === 'phrases').flatMap(({ code, item }) =>
  item.split(' · ').map((entry) => ({ code, entry })),
);

/** `template` with each of `words` at its "_". */
const fill = (template: string, words: string) =>
  words.split('|').map((word) => template.replace('_', word));

const PRODUCTS =
  'insurance|assurance|cover|coverage|policy|policies|plan|plans|product|products|solution|solutions|protection';

/** The names of E4-1b, out of its cell: `\b(State Farm|…)\b`. */
const NAMES = ENGLISH.find((row) => row.id === 'E4-1b')!.item.slice('\\b('.length, -')\\b'.length);

/**
 * Texts for each regex of §3.3–§3.6, at least one for each branch: what the row finds is between
 * « and »; a text without them goes through every row of its rule.
 */
const ENGLISH_SAMPLES: Record<string, readonly string[]> = {
  'E3-2': fill('«_»', 'probability|probabilities|probable|probably|likelihood'),
  'E3-3': ['the «odds» of agreement', 'they beat «odds» without help', 'at odds', 'odds with her'],
  'E3-4': fill('«_»', 'likely|unlikely|likelier|likeliest'),
  'E3-5': ['a «chance of» rain', 'the «chances that» they agree', 'a chance to meet'],
  'E3-6': [
    ...fill(
      '«_ chance»',
      'good|high|higher|low|lower|strong|slim|fair|better|greater|great|real|decent|little|no|every',
    ),
    '«good chances»',
  ],
  'E3-8': [
    ...fill('«_ rate»', 'close|closing|conversion|win|success|hit'),
    '«close rates»',
    'the interest rate',
  ],
  'E3-9': [
    ...fill('«_ the deal»', 'close|closes|closed|closing'),
    ...fill('«close _ deal»', 'a|this|that|any|another'),
    ...fill('«close the _»', 'sale|contract|case'),
    '«close the deal» often',
    'close the sale of the house',
  ],
  'E3-10': [
    ...fill('«_ to close»', 'easy|easier|hard|harder|quick|quicker|chance|opportunity|potential'),
    '«easy to close» outlets',
    '«easy to close» the stopgap',
    '«easy to close» one two three four gaps',
    ...fill('easy to close _', 'out|off|gap|gaps|2 gaps|one two three gaps'),
    ...fill('easy to close _ one two three gap', 'the|a|this|that|any'),
  ],
  'E3-12': [
    ...fill(
      '«_ to buy»',
      'ready|willing|keen|eager|inclined|prepared|looking|about|going|intent|intention|propensity|readiness|willingness|appetite',
    ),
    '«ready to purchase»',
    ...fill('«ready to buy»_ then', '.|,|;|:|!|?|)|(|[|"|“|”| (F12)'),
    ...fill('«ready to buy» _', PRODUCTS),
    ...fill('«ready to buy» _ cover', 'a|an|the|any|more|additional|another|new|some|this|that'),
    'ready to buy a house',
    'ready to buy coverings',
  ],
  'E3-13': fill('«_ to sign»', 'ready|willing|keen|eager|prepared'),
  'E3-14': [
    ...fill('«_ to buy»', 'certain|sure|bound|guaranteed|poised'),
    ...fill('«certain to _»', 'purchase|sign'),
  ],
  'E3-15': [
    ...fill('«will _ buy»', 'definitely|certainly|surely'),
    ...fill('«would surely _»', 'purchase|sign|close'),
  ],
  'E3-17': [
    ...fill('«_ level»', 'confidence|certainty|reliability'),
    ...fill('«confidence _»', 'levels|score|scores|rating|ratings'),
  ],
  'E3-18': ['«level of confidence»', '«degree of certainty»'],
  'E3-19': [
    ...fill('«_ prospect»', 'hot|warm|lukewarm|cold'),
    ...fill('«lukewarm _»', 'lead|leads|prospects|customer|customers|client|clients|buyer|buyers'),
    '«warm client» relationshipless',
    ...fill('a warm customer _', 'relationship|relationships'),
  ],
  'E3-21': [
    ...fill(
      '«_ customers»',
      'score|scores|scored|scoring|rated|rating|ratings|rank|ranks|ranked|ranking|rankings|graded|grading',
    ),
    '«rating of customers»',
    ...fill('«score _ customer»', 'the|this|each|a|every'),
    ...fill('«score _»', 'customer|client|prospect|lead|buyer'),
    "rank the customer's goals",
    'rank the customer’s goals',
  ],
  'E3-22': [
    ...fill('«_ rating»', 'customer|client|prospect|lead|buyer'),
    ...fill('«customer _»', 'score|scores|scoring|ratings|ranking|rankings'),
    ...fill("«customer's _»", 'score|scores|scoring'),
    '«customer’s score»',
    "the customer's rating of the plan",
  ],
  'E4-1b': [...fill('«_»', NAMES), ...fill('_', NAMES.toLowerCase())],
  'E4-2': [
    ...['«PRUL»ink', '«PRU-H»ành Trang', '«pru ấ»m no'],
    ...fill('_', 'prudent|prudence|prune|pruning'),
  ],
  'E4-4': [
    ...['«whole life»', '«whole of life»', 'his «whole of life»', 'this «whole life»'],
    ...fill('his «whole life» _', PRODUCTS),
    'his whole life planning',
    ...fill(
      '_ whole life',
      "his|her|their|its|my|our|your|one's|one’s|the customer's|the customer’s|the client's|the client’s",
    ),
  ],
  'E4-5': [
    ...fill('«term _»', 'life|insurance|assurance|cover'),
    'an oblong «term life»',
    ...fill('_-term life', 'long|longer|short|shorter|medium|mid|near'),
  ],
  'E4-7': fill('«endowment _»', 'plan|plans|policy|policies|insurance|assurance'),
  'E4-8': fill('«_»', 'annuity|annuities'),
  'E4-9': fill('«insurance _»', 'product|products|package|packages|plan|plans'),
  'E4-10': [
    '«riders»',
    ...fill('«_ cover»', 'supplementary|supplemental|add-on'),
    ...fill('«add-on _»', 'benefit|benefits|product|products|coverage'),
  ],
  'E5-2': ['«DISC»', '«DiSC»', 'a slipped disc'],
  'E5-3': [
    ...fill('«disc _»', 'profile|profiles|type|types|style|styles|assessment|test|personality'),
    ...fill('«_ style»', 'D|I|S|C'),
    ...fill('«D _»', 'styles|type|types'),
    "the customer's style",
    'the customer’s style',
  ],
  'E5-4': [
    ...fill('«_ traits»', 'big five|big 5|ocean'),
    ...fill('«ocean _»', 'personality|trait|model|test|inventory|factor|factors'),
  ],
  'E5-5': [
    ...fill('«_ style»', 'dominance|influence|steadiness|conscientiousness'),
    ...fill('«influence _»', 'types|profile|dimension|trait|score'),
    ...fill('«high _»', 'dominance|steadiness|conscientiousness'),
    ...['«low dominance»', '«type A personality»', '«type b personalities»'],
  ],
  'E5-6': [...fill('«_verts»', 'intro|extro|extra|ambi'), ...fill('«ambiver_»', 't|ted|sion')],
  'E5-8': fill('«astrolog_»', 'y|ical|er|ers'),
  'E5-9': [
    ...fill(
      '«year of the _»',
      'rat|ox|tiger|rabbit|cat|dragon|snake|horse|goat|sheep|ram|monkey|rooster|dog|pig|boar|buffalo',
    ),
    '«years of the rat»',
  ],
  'E5-10': [
    ...fill('«_ element»', 'metal|wood|water|fire|earth'),
    ...fill('«metal _»', 'rat|ox|tiger|rabbit|dragon|snake|horse|goat|monkey|rooster|dog|pig'),
    ...fill('«element _»', 'metal|wood|water|fire|earth|of wood'),
    ...fill('«five elements _»', 'type|types|theory|sign|signs|cycle'),
    '«five element type»',
  ],
  'E5-12': fill('«blood _»', 'type|types|group|groups'),
  'E6-1': [
    ...fill(
      '«_ 35»',
      'Article|ARTICLE|Art.|Section|SECTION|Sec.|Clause|CLAUSE|Paragraph|PARAGRAPH|Regulation|REGULATION',
    ),
    ...['«Article5»', '«Article ٣٥»', 'a Section of it', 'article 5', 'Art 5', 'Sec 5'],
  ],
  'E6-2': ['«§ 2010»', '«§2010»', 'a § sign'],
  'E6-3': [
    ...fill(
      '«_ 2 of article 35»',
      'subsection|sub section|paragraph|para|clause|article|section|item|point',
    ),
    ...fill('«point _ of article 35»', '2a|2(1)|2 (1)|2,'),
    '«point 2 under article 35»',
    ...fill('«point 2 of _ 35»', 'section|clause|schedule|chapter|part'),
    ...[
      '«point 12 of article 35»',
      'point of article 35',
      'item 2 of part two',
      'item 2 of the agenda',
    ],
  ],
  'E6-4': [
    ...['the «law on I»nheritance', 'the «LAW ON I»NHERITANCE', 'the law on inheritance'],
    ...['the «law on "I»nheritance"', 'the «law on “I»nheritance”'],
  ],
  'E6-4b': [
    ...['«Law of S»uccession', '«Law of "S»uccession"', '«Law of “S»uccession”'],
    ...['the law of Vietnam', 'Law of the land'],
  ],
  'E6-5': [
    ...fill('«Insurance _»', 'Act|Law|Ordinance|Statute|Statutes|Regulations'),
    ...fill('«Safety _ Work Act»', 'of|and|on|for|the|In'),
    ...fill('«_ Goods Act»', "Traveller's|Traveller’s|AT&T|U.S.|B2B"),
    ...fill('«Old _ Goods Act»', "Traveller's|Traveller’s|AT&T|U.S.|B2B"),
    ...["Murphy's Law", 'Murphy’s Law', 'From Paris. Act now', 'About F12. Law firms advise'],
    ...fill(
      'Harvard Law _',
      'School|Firm|Society|Office|Offices|Review|Faculty|Department|Group|Chambers|Clinic',
    ),
    '«Harvard Law» Schools',
  ],
  'E6-6': [
    ...fill('«_ Decree»', 'the|The|this|This|that|That|said|Said|such|Such'),
    ...fill('«the _»', 'Act|Ordinance|Statute|Directive'),
    'the divorce decree',
  ],
  'E6-7': [...fill('«_ Directive»', 'EU|EC|European|Council'), '«EU Directives»'],
  'E6-8': [
    ...fill(
      '«_ Code»',
      'Internal Revenue|Tax|Civil|Commercial|Penal|Criminal|Labor|Labour|Insurance|Family|Inheritance|Succession|Companies|US|U.S.',
    ),
    'the ZIP Code',
  ],
  'E6-9': [
    ...fill(
      '«_ No. 1»23',
      'law|decree|circular|resolution|decision|directive|regulation|ordinance|order|official letter|dispatch',
    ),
    ...['«order no 1»23', '«order no.1»23', 'decision number 2'],
  ],
  'E6-10': [
    ...fill('«_ 67»', 'Decree|Circular|Resolution'),
    ...['«Decree 1»', '«Decree 1234»', 'Decree 12345', 'decree 67'],
  ],
  'E6-11': [
    ...fill('«14/65/_»', 'EU|EC|EEC'),
    ...['«2014/6/EU»', '1/65/EU', '12345/65/EU', '14/12345/EU', '14/65/EUR'],
  ],
  'E6-12': [
    ...fill('«(_) 2016/679»', 'EU|EC|EEC'),
    ...['«(EC)2016/679»', '«(EC) No 44/2001»', '«(EC) No. 44/2001»', '«(EC) No.44/2001»'],
  ],
  'E6-13': fill('«26 _»', 'USC|U.S.C.|CFR|C.F.R.'),
  'E6-15': ['«IRC» 2010', 'irc'],
};

const ENGLISH_REGEXES = ENGLISH.filter((row) => row.kind !== 'phrases');

/** Rows whose regex starts with a sign, or ends on what a letter may follow, not on a word. */
const NO_START = ['E6-2', 'E6-12'];
const NO_END = ['E4-2', 'E6-1', 'E6-2', 'E6-3', 'E6-4', 'E6-4b', 'E6-9', 'E6-12'];

describe('BLOCKLISTS — the rows of an English call (English G5 §3.3–§3.6)', () => {
  it.each(ENGLISH_SECTIONS)('%s has the rows of its table, word for word', (code) => {
    const rows = ENGLISH.filter((row) => row.code === code);
    expect(rows.length).toBeGreaterThan(10);
    expect(ENGLISH_ROWS[code]).toEqual(rows.map(({ id, kind, item }) => [id, kind, item]));
  });

  it.each(ENGLISH_PHRASES)('$code catches "$entry"', ({ code, entry }) => {
    expect(foundIn(code, `Note ${entry} here`, 'en')).toContain(entry);
    expect(foundIn(code, `Note đ${entry}đ here`, 'en')).not.toContain(entry);
  });

  it('has samples for exactly the regexes of the file', () => {
    expect(Object.keys(ENGLISH_SAMPLES)).toEqual(ENGLISH_REGEXES.map((row) => row.id));
  });

  it.each(ENGLISH_REGEXES)('$id finds what its samples mark, by each branch', ({ code, id }) => {
    for (const sample of ENGLISH_SAMPLES[id]!) {
      const found = foundIn(code, sample.replace(/[«»]/g, ''), 'en');
      const marked = /«(.+)»/.exec(sample)?.[1];
      if (marked === undefined) expect(found, sample).toEqual([]);
      else expect(found, sample).toContain(marked);
    }
  });

  // `\b` in the tables is Unicode's (G5 §7 item 4): JavaScript's takes "đ" for no letter.
  it.each(ENGLISH_REGEXES)('$id finds whole words only', ({ code, id }) => {
    for (const sample of ENGLISH_SAMPLES[id]!.filter((text) => text.includes('«'))) {
      const marked = /«(.+)»/.exec(sample)![1];
      if (!NO_START.includes(id)) {
        const glued = sample.replace('«', 'đ').replace('»', '');
        expect(foundIn(code, glued, 'en'), glued).not.toContain(marked);
      }
      if (!NO_END.includes(id)) {
        const glued = sample.replace('«', '').replace('»', 'đ');
        expect(foundIn(code, glued, 'en'), glued).not.toContain(marked);
      }
    }
  });
});

/** The table of §3.1: a rule, the entries an English call leaves out, ordinary texts they block. */
const LEFT_OUT = rowsOf('### 3.1', englishGuide).map(([code, , texts]) => ({
  code: code as Code,
  texts: [...texts!.replaceAll('**', '').matchAll(/"([^"]+)"/g)].map((match) => match[1]!),
}));

describe('BLOCKLISTS — the entries of G5 §8 an English call leaves out (English G5 §3.1)', () => {
  it.each([
    ...LEFT_OUT.flatMap(({ code, texts }) => texts.map((text) => [code, text] as const)),
    // The three entries the table has no text for.
    ['V5', 'Market dominance of the family business'],
    ['V5', 'The conscientiousness of the family'],
    ['V5', 'The customer works at one of the Big 5 banks'],
  ] as const)('%s lets "%s" through in English only', (code, text) => {
    expect(foundIn(code, text, 'en')).toEqual([]);
    expect(foundIn(code, text, 'vi')).toHaveLength(1);
  });

  it('are 11, and an English call runs every other entry as it is, then its own rows', () => {
    expect(LEFT_OUT).toHaveLength(7);
    const leftOut = { V3: 0, V4: 4, V5: 7, V6: 0 };
    for (const [code] of SECTIONS) {
      const { vi, en } = BLOCKLISTS;
      const kept = vi[code].filter((matcher) => en[code].includes(matcher));
      expect(vi[code].length - kept.length, code).toBe(leftOut[code]);
      const own = [ENGLISH_PHRASES, ENGLISH_REGEXES].flatMap((rows) =>
        rows.filter((row) => row.code === code),
      );
      expect(en[code], code).toHaveLength(kept.length + own.length);
    }
  });
});
