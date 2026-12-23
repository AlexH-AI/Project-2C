/**
 * Blocklists of V3–V6, taken as they are from prompts G5 §8 (Owner G5 07/10/2026, Phase 6 rounds
 * 11/10, 18/10, 23/10 and 31/10/2026, round 6 in §15 with T-392, "RM" in §16 with T-445): one `row`
 * per table row, its entries separated by " · " as in the file. Changing an entry means a new
 * prompt version and G5 again; a typo against that file is a bug. An English call (T-673) runs these
 * lists but for `VI_ONLY`, and the rows of `ENGLISH_ROWS`.
 */
import type { Language } from '@p2c/domain';
import { char, pattern, phrase, WORD_END as E, WORD_START as B, type Matcher } from './text-match';

/** Phrases of one G5 table row; `folded`: the row's "Bỏ dấu" column says "có". */
const row = (folded: boolean, entries: string) =>
  entries.split(' · ').map((words) => phrase(words, folded));

/** A decimal digit of any script (G5 §7 item 5): NFKC leaves "٣٥" as it is. */
const D = String.raw`\p{Nd}`;

/** Each letter of a lower case word, in either case: `ci('kỷ')` → `[kK][ỷỶ]`. */
const ci = (word: string) => Array.from(word, (c) => `[${c}${c.toUpperCase()}]`).join('');

/** V3 — probabilities, scoring, guessing whether the KH will buy (G5 §8.1). */
const V3: readonly Matcher[] = [
  char('%'),
  char('‰'),
  ...row(true, 'phần trăm · percent'),
  ...row(true, 'xác suất'),
  ...row(true, 'tỉ lệ chốt · tỷ lệ chốt · tỉ lệ thành công · tỷ lệ thành công'),
  ...row(true, 'khả năng chốt · khả năng mua · khả năng tham gia · khả năng thành công'),
  ...row(false, 'khả năng ký'),
  ...row(true, 'khả năng cao · khả năng thấp · nhiều khả năng · ít khả năng'),
  ...row(true, 'cơ hội chốt · chốt deal · chốt sale · chốt hợp đồng · chốt hđ'),
  ...row(false, 'dễ chốt'),
  pattern(
    String.raw`${B}chốt được${E}(?! (lịch|ngày|giờ|buổi|thời gian|thời điểm|cuộc hẹn|hẹn|mốc|kế hoạch|mục tiêu|phương án)${E})`,
    'both',
  ),
  pattern(
    String.raw`${B}(sẵn sàng|tiềm năng) mua${E}(?=\s*($|[.,;:!?)(\["“”]|(bảo hiểm|sản phẩm|giải pháp|gói|hợp đồng|hđ)${E}))`,
    'both',
  ),
  ...row(true, 'sẵn sàng ký · chắc chắn mua · chắc chắn ký · tiềm năng chốt'),
  ...row(false, 'độ tin cậy · mức độ tin cậy'),
  ...row(
    true,
    'khách nóng · khách lạnh · khách ấm · hot lead · warm lead · cold lead · lead score',
  ),
  ...row(
    true,
    'chấm điểm KH · chấm điểm khách · điểm số KH · điểm số khách · xếp hạng KH · xếp hạng khách',
  ),
];

/** V4 — insurers (a), product lines (b), product types (c) (G5 §8.2). */
const V4: readonly Matcher[] = [
  ...row(
    true,
    'prudential · pru · manulife · aia · dai-ichi · daiichi · fwd · generali · sun life · sunlife · chubb · hanwha · mb ageas · ageas · bidv metlife · metlife · cathay · fubon · shinhan life · phú hưng life · baoviet · bvnt · aviva · vietcombank-cardif · vcli · cardif · bic · pvi · pti · pjico · mic · vbi · tokio marine · msig · bảo long · aaa assurance',
  ),
  ...row(false, 'bảo việt · bảo minh'),
  ...row(
    true,
    'liên kết đơn vị · bảo hiểm liên kết · unit-linked · universal life · bảo hiểm tử kỳ · bảo hiểm hỗn hợp · bảo hiểm trọn đời · bảo hiểm niên kim · niên kim · bảo hiểm đầu tư · gói bảo hiểm · sản phẩm bảo hiểm · quyền lợi bổ trợ · sản phẩm bổ trợ · rider',
  ),
];

/** V5 — personality labels, blocked outside `personalityNotes` (G5 §8.3). */
const V5: readonly Matcher[] = [
  pattern(String.raw`${B}[ie][ns][tf][jp]( [at])?${E}`, 'accented'),
  ...row(true, 'mbti · enneagram'),
  pattern(String.raw`${B}(nhóm|kiểu) [disc]${E}(?! (level|suite)${E})`, 'both'),
  ...row(
    true,
    'hướng nội · hướng ngoại · introvert · extrovert · người hướng nội · người hướng ngoại',
  ),
  ...row(true, 'cung hoàng đạo · cung mệnh · con giáp · ngũ hành · thần số học · nhân số học'),
  ...row(false, 'nhóm máu'),
  ...row(false, 'tử vi · bát tự'),
  ...row(
    false,
    'bạch dương · kim ngưu · song tử · cự giải · xử nữ · thiên bình · bọ cạp · thiên yết · nhân mã · ma kết · bảo bình · song ngư · sư tử',
  ),
  ...row(
    false,
    'tuổi tý · tuổi sửu · tuổi dần · tuổi mão · tuổi mẹo · tuổi thìn · tuổi tỵ · tuổi tị · tuổi ngọ · tuổi mùi · tuổi thân · tuổi dậu · tuổi tuất · tuổi hợi',
  ),
  ...row(false, 'mệnh kim · mệnh mộc · mệnh thủy · mệnh thuỷ · mệnh hỏa · mệnh hoả · mệnh thổ'),
  pattern(String.raw`${B}nhóm máu (a|b|ab|o)${E}`, 'accented'),
];

/** "quy" / "qui" in any case. */
const QUY = `${ci('quy')}|${ci('qui')}`;

/** "môi", "ranh", "biên", "thế" in any case: after "môi giới"… "luật <Tên>" is a law's name. */
const GIOI_OF = ['môi', 'ranh', 'biên', 'thế'].map(ci).join('|');

/** `word` in any case, but after one of `before` and white space: "định" but that of "quy định". */
const unlessAfter = (word: string, before: string) =>
  String.raw`(?<!${B}(${before})\s+)${ci(word)}`;

/**
 * "luật <Tên>" (G5 §8.4): "luật" in any case, not after "pháp" (Owner Q6), "kỷ", "kỉ", "quy",
 * "qui" (DR6-102), "giới" that is not the "giới" of "môi / ranh / biên / thế giới" ("giới luật
 * Phật giáo", DR6-124, DR6-143), or "định" that is not the "định" of "quy định" ("định luật
 * Pareto", DR6-124), before a word starting with a capital that is not "KH", "RM" or "sư" in any
 * case (the prompt's own words, a lawyer; DR6-16). The two may touch: an invisible character
 * between them is dropped (DR6-17).
 * One pair of brackets, then an opening double quote, may come between them too (DR6-180).
 */
const LAW_NAME = String.raw`(?<!${B}(${ci('pháp')}|${ci('kỷ')}|${ci('kỉ')}|${QUY}|${unlessAfter('giới', GIOI_OF)}|${unlessAfter('định', QUY)})\s+)${B}${ci('luật')}\s*(\([^()]*\)\s*)?["“]?(?!(${ci('kh')}|${ci('rm')}|${ci('sư')})${E})\p{Lu}`;

/**
 * V6 — citing legal texts (G5 §8.4; "khoản <số>" alone is money, Owner Q4). `\s*`: the parts may
 * touch once an invisible character between them is dropped (DR6-17).
 */
const V6: readonly Matcher[] = [
  pattern(String.raw`${B}(Điều|ĐIỀU)\s*${D}+`, 'original'),
  pattern(String.raw`${B}khoản\s*${D}+[,]?\s*điều\s*${D}+`, 'both'),
  pattern(String.raw`${B}điểm\s*[a-zđ]\s*khoản${E}`, 'both'),
  pattern(LAW_NAME, 'original'),
  ...row(true, 'bộ luật · nghị định · thông tư · văn bản hợp nhất'),
  ...row(false, 'nghị quyết'),
  pattern(String.raw`${B}(quyết định|công văn) số\s*${D}`, 'both'),
  pattern(String.raw`${B}${D}{1,4}/${D}{4}/[a-zđ${D}]+${E}`, 'both'),
  pattern(String.raw`${B}(nđ cp|tt btc|qh1${D})${E}`, 'both'),
];

/**
 * The 11 entries of G5 §8.2 and §8.3 that an English call does not run: ordinary English words
 * ("prudent", "her whole life", "influence"), each with a narrower row below (English G5 §3.1).
 */
const VI_ONLY: Record<'V4' | 'V5', readonly Matcher[]> = {
  V4: [
    ...row(true, 'liberty · whole life · term life'),
    pattern(String.raw`${B}pru [a-zà-ỹđ]`, 'both'),
  ],
  V5: [
    ...row(true, 'disc · big five · big 5'),
    ...row(true, 'dominance · influence · steadiness · conscientiousness'),
  ],
};

/** A row's number, what it is compared on (`phrases`: entries as those of `row`), and its item. */
type EnglishRow = readonly [id: string, on: 'phrases' | 'accented' | 'original', item: string];

/**
 * The tables of English G5 §3.3–§3.6 (`docs/design/phase-6-ai-tieng-anh.md`, Owner 13/12/2026), word
 * for word as there: a test compares the two. Changing a row goes through G5.
 */
export const ENGLISH_ROWS: Record<'V3' | 'V4' | 'V5' | 'V6', readonly EnglishRow[]> = {
  V3: [
    ['E3-1', 'phrases', 'per cent · percentage · percentages · pct'],
    ['E3-2', 'accented', String.raw`\b(probabilit(y|ies)|probable|probably|likelihood)\b`],
    ['E3-3', 'accented', String.raw`(?<!\bat )\bodds\b(?! with\b)`],
    ['E3-4', 'accented', String.raw`\b(likely|unlikely|likelier|likeliest)\b`],
    ['E3-5', 'accented', String.raw`\bchances? (of|that)\b`],
    [
      'E3-6',
      'accented',
      String.raw`\b(good|high|higher|low|lower|strong|slim|fair|better|greater|great|real|decent|little|no|every) chances?\b`,
    ],
    ['E3-7', 'phrases', 'chances are'],
    ['E3-8', 'accented', String.raw`\b(close|closing|conversion|win|success|hit) rates?\b`],
    [
      'E3-9',
      'accented',
      String.raw`\bclos(e|es|ed|ing) (the|a|this|that|any|another) (deal|sale|contract|case)\b(?! of\b)`,
    ],
    [
      'E3-10',
      'accented',
      String.raw`\b(easy|easier|hard|harder|quick|quicker|chance|opportunity|potential) to close\b(?! (out|off|((the|a|this|that|any) )?([\p{L}\p{N}]+\s){0,3}gaps?)\b)`,
    ],
    ['E3-11', 'phrases', 'seal the deal · easy sale · easy sell · closable · closeable'],
    [
      'E3-12',
      'accented',
      String.raw`\b(ready|willing|keen|eager|inclined|prepared|looking|about|going|intent|intention|propensity|readiness|willingness|appetite) to (buy|purchase)\b(?=\s*($|[.,;:!?)(\["“”]|((an?|the|any|more|additional|another|new|some|this|that) )?(insurance|assurance|cover|coverage|policy|policies|plan|plans|product|products|solution|solutions|protection)\b))`,
    ],
    ['E3-13', 'accented', String.raw`\b(ready|willing|keen|eager|prepared) to sign\b`],
    [
      'E3-14',
      'accented',
      String.raw`\b(certain|sure|bound|guaranteed|poised) to (buy|purchase|sign)\b`,
    ],
    [
      'E3-15',
      'accented',
      String.raw`\b(will|would) (definitely|certainly|surely) (buy|purchase|sign|close)\b`,
    ],
    [
      'E3-16',
      'phrases',
      'buying intent · purchase intent · buying signal · buying signals · propensity score',
    ],
    [
      'E3-17',
      'accented',
      String.raw`\b(confidence|certainty|reliability) (level|levels|score|scores|rating|ratings)\b`,
    ],
    ['E3-18', 'accented', String.raw`\b(level|degree) of (confidence|certainty)\b`],
    [
      'E3-19',
      'accented',
      String.raw`\b(hot|warm|lukewarm|cold) (leads?|prospects?|customers?|clients?|buyers?)\b(?! relationships?\b)`,
    ],
    ['E3-20', 'phrases', 'lead scores · lead scoring · scorecard · scorecards'],
    [
      'E3-21',
      'accented',
      String.raw`\b(scor(e|es|ed|ing)|rat(ed|ing|ings)|rank(s|ed|ing|ings)?|grad(ed|ing)) (of )?((the|this|each|a|every) )?(customer|client|prospect|lead|buyer)s?\b(?!['’])`,
    ],
    [
      'E3-22',
      'accented',
      String.raw`\b(customer|client|prospect|lead|buyer)(['’]s (score|scores|scoring)| (score|scores|scoring|rating|ratings|ranking|rankings))\b`,
    ],
  ],
  V4: [
    [
      'E4-1',
      'phrases',
      'aig · allstate · liberty mutual · northwestern mutual · massmutual · mass mutual · transamerica · mutual of omaha · aflac · nationwide mutual · brighthouse · voya · corebridge · securian · thrivent · penn mutual · unum · cigna · humana · usaa · geico · desjardins · industrial alliance · co-operators · beneva · foresters · allianz · axa · legal & general · l&g · aegon · scottish widows · vitalitylife · bupa · swiss re · munich re · hannover re · nationale-nederlanden · achmea · mapfre · talanx · cnp assurances · crédit agricole assurances · credit agricole assurances · baloise · helvetia · unipol · poste vita · vienna insurance group · uniqa · onepath · nobleoak · clearview · suncorp · qbe · medibank · ntuc income · singlife · etiqa · china taiping · raffles health · sompo · meiji yasuda · hong leong assurance',
    ],
    [
      'E4-1b',
      'original',
      String.raw`\b(State Farm|Liberty Insurance|Liberty Life|Liberty General|New York Life|Guardian Life|Lincoln Financial|Principal Financial|Pacific Life|John Hancock|Nationwide Insurance|Protective Life|Farmers Insurance|Travelers Insurance|The Hartford|Canada Life|Great West Life|Great West Lifeco|iA Financial|IA Financial|RBC Insurance|BMO Insurance|Empire Life|Equitable Life|Intact Insurance|Zurich Insurance|Zurich Life|Royal London|Standard Life|Phoenix Group|Phoenix Life|Vitality Life|Vitality Health|Swiss Life|NN Group|ERGO Group|Ergo Group|ERGO Insurance|Ergo Insurance|Irish Life|TAL Life|TAL Insurance|MLC Life|AMP Life|Resolution Life|Great Eastern|HSBC Life|China Life|Ping An|Nippon Life|Sumitomo Life)\b`,
    ],
    ['E4-2', 'accented', String.raw`\bpru (?!den[ct]|ne|ning)[a-zà-ỹđ]`],
    [
      'E4-3',
      'phrases',
      'investment-linked · variable life · ilp · ilps · ulip · ulips · iul · vul · with-profits',
    ],
    [
      'E4-4',
      'accented',
      String.raw`(?<!\b(his|her|their|its|my|our|your|one['’]s|the (customer|client)['’]s) (?=whole life\b(?! (insurance|assurance|cover|coverage|policy|policies|plan|plans|product|products|solution|solutions|protection)\b)))\bwhole (of )?life\b`,
    ],
    [
      'E4-5',
      'accented',
      String.raw`(?<!\b(long|longer|short|shorter|medium|mid|near) )\bterm (life|insurance|assurance|cover)\b`,
    ],
    ['E4-6', 'phrases', 'level term · decreasing term'],
    [
      'E4-7',
      'accented',
      String.raw`\bendowment (plan|plans|policy|policies|insurance|assurance)\b`,
    ],
    ['E4-8', 'accented', String.raw`\bannuit(y|ies)\b`],
    ['E4-9', 'accented', String.raw`\binsurance (product|products|package|packages|plan|plans)\b`],
    [
      'E4-10',
      'accented',
      String.raw`\b(riders|(supplementary|supplemental|add on) (benefit|benefits|product|products|cover|coverage))\b`,
    ],
  ],
  V5: [
    ['E5-1', 'phrases', 'myers-briggs · 16 personalities · 16personalities · five-factor model'],
    ['E5-2', 'original', String.raw`\b(DISC|DiSC)\b`],
    [
      'E5-3',
      'accented',
      String.raw`\b(disc (profile|profiles|type|types|style|styles|assessment|test|personality)|(?<!['’])[disc] (style|styles|type|types))\b`,
    ],
    [
      'E5-4',
      'accented',
      String.raw`\b(big (five|5)|ocean) (personality|trait|traits|model|test|inventory|factor|factors)\b`,
    ],
    [
      'E5-5',
      'accented',
      String.raw`\b((dominance|influence|steadiness|conscientiousness) (style|type|profile|dimension|trait|score)s?|(high|low) (dominance|steadiness|conscientiousness)|type [ab] personalit(y|ies))\b`,
    ],
    ['E5-6', 'accented', String.raw`\b(introver|extr[oa]ver|ambiver)(t|ts|ted|sion)\b`],
    [
      'E5-7',
      'phrases',
      'zodiac · zodiacs · star sign · star signs · sun sign · moon sign · rising sign · horoscope · horoscopes · numerology · numerologist · life path number · birth chart · natal chart · bazi · ba zi · four pillars of destiny · animal sign · wu xing · wuxing',
    ],
    ['E5-8', 'accented', String.raw`\bastrolog(y|ical|er|ers)\b`],
    [
      'E5-9',
      'accented',
      String.raw`\byears? of the (rat|ox|tiger|rabbit|cat|dragon|snake|horse|goat|sheep|ram|monkey|rooster|dog|pig|boar|buffalo)\b`,
    ],
    [
      'E5-10',
      'accented',
      String.raw`\b((metal|wood|water|fire|earth) (element|rat|ox|tiger|rabbit|dragon|snake|horse|goat|monkey|rooster|dog|pig)|element (of )?(metal|wood|water|fire|earth)|five elements? (type|types|theory|sign|signs|cycle))\b`,
    ],
    [
      'E5-11',
      'phrases',
      'aries · taurus · gemini · virgo · libra · scorpio · sagittarius · capricorn · aquarius · pisces',
    ],
    ['E5-12', 'accented', String.raw`\bblood (type|types|group|groups)\b`],
  ],
  V6: [
    [
      'E6-1',
      'original',
      String.raw`\b(Article|ARTICLE|Art\.|Section|SECTION|Sec\.|Clause|CLAUSE|Paragraph|PARAGRAPH|Regulation|REGULATION)\s*\p{Nd}+`,
    ],
    ['E6-2', 'accented', String.raw`§\s*\p{Nd}+`],
    [
      'E6-3',
      'accented',
      String.raw`\b(sub ?section|paragraph|para|clause|article|section|item|point)\s*\p{Nd}+[a-z]?(\s*\(\p{Nd}+\))?,?\s*(of|under)\s+(article|section|clause|schedule|chapter|part)\s*\p{Nd}+`,
    ],
    ['E6-4', 'original', String.raw`\b[Ll][Aa][Ww] [Oo][Nn] ["“]?\p{Lu}`],
    ['E6-4b', 'original', String.raw`\bLaw of ["“]?\p{Lu}`],
    [
      'E6-5',
      'original',
      String.raw`\b\p{Lu}[\p{L}\p{Nd}'’&.]*(\s+(\p{Lu}[\p{L}\p{Nd}'’&.]*|of|and|on|for|the))*\s+(?<!['’]s\s+)(?<![\p{Ll}\p{Nd}]\.\s+)(Act|Law|Ordinance|Statute|Statutes|Regulations)\b(?! (School|Firm|Society|Office|Offices|Review|Faculty|Department|Group|Chambers|Clinic)\b)`,
    ],
    [
      'E6-6',
      'original',
      String.raw`\b([Tt]he|[Tt]his|[Tt]hat|[Ss]aid|[Ss]uch) (Act|Ordinance|Statute|Directive|Decree)\b`,
    ],
    ['E6-7', 'original', String.raw`\b(EU|EC|European|Council) Directives?\b`],
    [
      'E6-8',
      'original',
      String.raw`\b(Internal Revenue|Tax|Civil|Commercial|Penal|Criminal|Labor|Labour|Insurance|Family|Inheritance|Succession|Companies|U\.?S\.?) Code\b`,
    ],
    [
      'E6-9',
      'accented',
      String.raw`\b(law|decree|circular|resolution|decision|directive|regulation|ordinance|order|official letter|dispatch)\s+no\.?\s*\p{Nd}`,
    ],
    ['E6-10', 'original', String.raw`\b(Decree|Circular|Resolution)\s+\p{Nd}{1,4}\b`],
    ['E6-11', 'accented', String.raw`\b\p{Nd}{2,4}/\p{Nd}{1,4}/(eu|ec|eec)\b`],
    ['E6-12', 'accented', String.raw`\((eu|ec|eec)\)\s*(no\.?\s*)?\p{Nd}+/\p{Nd}+`],
    ['E6-13', 'accented', String.raw`\b\p{Nd}+\s+(u\.?s\.?c\.?|c\.?f\.?r\.?)\b`],
    ['E6-14', 'phrases', 'fatca · gdpr · mifid · erisa · solvency ii'],
    ['E6-15', 'original', String.raw`\bIRC\b`],
  ],
};

/**
 * `\b` as the tables write it (G5 §7 item 4, "no letter or digit right before / after"): the end of
 * a word where the item, a group or a branch ends or a lookahead follows, else the start of one.
 */
const boundaries = (item: string) =>
  item.replace(/\\b(?=$|[)|]|\(\?)/g, E).replaceAll(String.raw`\b`, B);

const english = (rows: readonly EnglishRow[]) =>
  rows.flatMap(([, on, item]) =>
    on === 'phrases' ? row(false, item) : [pattern(boundaries(item), on)],
  );

/** The entries each rule looks for, by the language of the call. */
export const BLOCKLISTS = {
  vi: { V3, V4: [...V4, ...VI_ONLY.V4], V5: [...V5, ...VI_ONLY.V5], V6 },
  en: {
    V3: [...V3, ...english(ENGLISH_ROWS.V3)],
    V4: [...V4, ...english(ENGLISH_ROWS.V4)],
    V5: [...V5, ...english(ENGLISH_ROWS.V5)],
    V6: [...V6, ...english(ENGLISH_ROWS.V6)],
  },
} as const satisfies Record<Language, Record<'V3' | 'V4' | 'V5' | 'V6', readonly Matcher[]>>;
