/**
 * The Mock's extraction from a note in English (English G5 §5.2), beside the Vietnamese rules of
 * `mock-extraction.ts`: the KH's hôn nhân and con, the last said of each trường, each quoted as the
 * note writes it. Narrow on purpose (CX-A4): a clause proposes a value only when the whole of it is
 * one of `STATEMENTS` said of the KH. Any other way of saying a value of the KH proposes none, nor
 * the value before it.
 */
import { BULLET, lessBy, RETRACTED } from './mock-extraction';
import type { ExtractionOutput } from './schema';

/** `words`, a list of a regex, each a word of its own, in any case. */
const wordsOf = (words: string, flags = 'iu') =>
  new RegExp(String.raw`(?<!\p{L})(?:${words})(?!\p{L})`, flags);

const NUMBER_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten';
const NUMBER = String.raw`(?:\d{1,2}|${NUMBER_WORDS})`;

/** The figures of `NUMBER`, in figures or in words. */
function figures(number: string): number {
  const word = NUMBER_WORDS.split('|').indexOf(number.toLowerCase());
  return word < 0 ? Number(number) : word + 1;
}

/** Who a note names as the KH, and the KH saying it. "He", "she", "they" may be someone else. */
const KH = '(?:the )?(?:customer|client)';
const SAYS = `${KH}(?: now)? (?:says|said|mentioned|confirmed)(?: that)?`;

/** How a clause opens on the KH; after the KH saying it, "she" is the KH ("Customer said she is"). */
const OPENS = new RegExp(`^(?:note ?: ?)?(?:${SAYS}(?: (?:he|she|they))?|${KH}) `, 'iu');

/**
 * Another customer named, once the KH is ("introduced a potential new client", "two clients"): after
 * it, "the client" may be that one, "the customer" still the KH. Not what the KH is: "The customer
 * is a new client".
 */
const ANOTHER_KH = new RegExp(
  String.raw`(?<!(?:customer|client) (?:is|was|has been|became|remains) )(?<![\p{L}\p{N}])(?:an?|another|other|some|his|her|their|${NUMBER})(?: [\p{L}-]+){0,2} (customer|client)s?(?!\p{L})`,
  'giu',
);
const KH_NOUN = /customer|client/iu;

const DIED = '(?:died|passed away)';
const SPOUSES = 'wife|wives|husbands?|spouses?|partners?';
const CHILDREN = 'child|children|kids?|sons?|daughters?|baby|babies';

/** A clause that says a value of the KH, the whole of it after the KH. */
interface Statement {
  readonly field: 'maritalStatus' | 'childrenCount';
  /** Its first group is what is quoted. */
  readonly pattern: RegExp;
  /** The value `quote` says, from the last value said of the KH; none when that one does not let it. */
  readonly value: (quote: string, previous: string | undefined) => string | undefined;
  /** A death, whose clause has a subject of its own: it may open a sentence, after one on the KH. */
  readonly death?: true;
}

const VALUES: Readonly<Record<string, string>> = {
  married: 'Married',
  single: 'Single',
  divorced: 'Divorced',
  separated: 'Separated',
  widowed: 'Widowed',
  widow: 'Widowed',
  widower: 'Widowed',
};
const valueOf = (word: string) => VALUES[word.toLowerCase()]!;
const STATUS = 'married|single|divorced|separated|widowed';

/** `verb` and one of `words`, maybe with `since` when. */
const status = (verb: string, words: string, since = ''): Statement => ({
  field: 'maritalStatus',
  pattern: new RegExp(`^${verb} (${words})${since}$`, 'iu'),
  value: valueOf,
});

const IN_YEAR = String.raw`(?: in \d{4})?`;
const COUNT = String.raw`${NUMBER}(?: (?:young|small|grown|grown-up|adult|teenage))? (?:child|children|kids)`;

const STATEMENTS: readonly Statement[] = [
  status('is(?: now)?', 'married'),
  status('has been', 'married', String.raw`(?: for ${NUMBER} years?| since \d{4})?`),
  status('got', 'married|divorced', IN_YEAR),
  status('is(?: still)?', 'single'),
  status('is', 'divorced|widowed'),
  status('is a', 'widow|widower'),
  // Only of a KH said to be married, as in Vietnamese (rule 2, T-330).
  {
    ...status('is', 'separated'),
    value: (_, previous) => (previous === 'Married' ? 'Separated' : undefined),
  },
  {
    field: 'maritalStatus',
    pattern: new RegExp(`^(?:(?:the|his|her|their) )?((?:wife|husband) has ${DIED})$`, 'iu'),
    value: (_, previous) => (previous === 'Married' ? 'Widowed' : undefined),
    death: true,
  },
  {
    field: 'childrenCount',
    pattern: new RegExp(`^has (?:a (?:wife|husband) and )?(${COUNT})$`, 'iu'),
    value: (quote) => String(figures(quote.split(' ')[0]!)),
  },
  {
    field: 'childrenCount',
    pattern: new RegExp(`^(${NUMBER} (?:child|children) (?:has|have) ${DIED})$`, 'iu'),
    value: (quote, previous) => lessBy(previous, figures(quote.split(' ')[0]!)),
    death: true,
  },
  {
    field: 'childrenCount',
    pattern: new RegExp(`^((?:both|all) have ${DIED})$`, 'iu'),
    // "Both" of two only.
    value: (quote, previous) =>
      lessBy(previous, /^both/iu.test(quote) && previous !== '2' ? Infinity : Number(previous)),
    death: true,
  },
];

/** The field lines of the sample set, each opening its sentence: "Marital status: Single". */
const LINES: readonly Statement[] = [
  {
    field: 'maritalStatus',
    pattern: new RegExp(`^(?:${SAYS} )?marital status ?: ?(${STATUS})$`, 'iu'),
    value: valueOf,
  },
  {
    field: 'childrenCount',
    pattern: new RegExp(`^(?:${SAYS} )?(number of children ?: ?${NUMBER})$`, 'iu'),
    value: (quote) => String(figures(quote.split(/[ :]/).at(-1)!)),
  },
];

/** People other than the KH and the KH's children, wife or husband. */
const OTHERS = wordsOf(
  'brothers?|sisters?|mothers?|fathers?|parents?|friends?|colleagues?|boss(?:es)?|neighbou?rs?|uncles?|aunts?|cousins?|nephews?|nieces?|fianc[ée]e?s?|girlfriends?|boyfriends?|ex',
);
const SPOUSE = wordsOf(SPOUSES);
/** The KH with the wife or husband: what is said of both is said of the KH, or of their children. */
const COUPLE = wordsOf(
  `(?:customer|client|he|she|they) and (?:(?:the|his|her|their) )?(?:${SPOUSES})|a (?:wife|husband)(?= and ${NUMBER} )`,
  'giu',
);
const CHILD = wordsOf(CHILDREN, 'giu');

/** Asked, guessed or one of two, anywhere in the sentence: it states nothing of the KH. */
const UNSURE = new RegExp(
  String.raw`\?|(?<!\p{L})(?:maybe|perhaps|probably|possibly|seem(?:s|ed)?|apparently|I think|not sure|or)(?!\p{L})`,
  'iu',
);
/** From there on, the sentence supposes. */
const SUPPOSED = wordsOf('if|whether');
/** From there on, the clause wishes or plans, or says it is not so. */
const WISHED = wordsOf(
  'want(?:s|ed)?|plan(?:s|ned|ning)?|hop(?:e|es|ed|ing)|intend(?:s|ed|ing)?|would like|going to|will',
);
const NEGATED = /(?<!\p{L})(?:not|never|no|cannot)(?!\p{L})|n['’]t(?!\p{L})/iu;

/** A hôn nhân said any way, or its label; not "(a) single premium", "a single trip", "married name". */
const STATUS_SAID = wordsOf(
  String.raw`marital status(?= ?:)|(?:un|re)?married(?! name)|divorc\p{L}*|separat(?:ed|ion|ing)|widow\p{L}*|single(?! premium)(?<!(?<!\p{L})(?:an?|one|each|every|per|the) single(?! (?:parent|mother|father|mum|mom|dad|man|woman|person)))`,
  'giu',
);
/**
 * A count of children, but of those who died, with up to two words before them; its
 * label; "not have children". The groups are its number and the last two; "a son" has none.
 */
const COUNTED = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(?:(${NUMBER}|no|zero)|an?|any|another)(?: [\p{L}-]+){0,2}? (?:${CHILDREN})(?![\p{L}'’])(?! (?:has|have) ${DIED})|(number of children(?= ?:)|(?<=(?:not|n['’]t) )have (?:children|kids)(?!\p{L})))`,
  'giu',
);
/** A death said any way, or whom the KH lost. Not "death": "a death benefit". */
const DEATH = wordsOf(
  String.raw`died|dead|deceased|killed|death of|passed (?:away|on)|stillborn|late (?:wife|husband)|lost(?= (?:[\p{L}-]+ ){0,2}(?:one|both|${CHILDREN}|${SPOUSES})(?!\p{L}))`,
);

const LETTER = /\p{L}/u;
const LEAD = new RegExp(`^${BULLET}`, 'u');

/** Between clauses: a comma, "and", "but"; not the "and" of "a wife and 2 children". */
const BETWEEN = /,|(?<!\p{L})(?:(?<!(?<!\p{L})(?:wife|husband) )and|but)(?!\p{L})/giu;

/** The clauses of `sentence` that hold a letter, past a bullet, with where each starts in it. */
function clausesOf(sentence: string) {
  const cuts = [...sentence.matchAll(BETWEEN)];
  return [0, ...cuts.map((cut) => cut.index + cut[0].length)]
    .map((start, i) => {
      const text = sentence.slice(start, cuts[i]?.index);
      const lead = LEAD.exec(text)![0].length;
      return { start: start + lead, text: text.slice(lead).trimEnd() };
    })
    .filter(({ text }) => LETTER.test(text));
}

/** Where `word` first stands in `text`; never when it does not. */
function firstIn(word: RegExp, text: string): number {
  return word.exec(text)?.index ?? Infinity;
}

/** The statement of `list` that `text` is, with what it quotes. */
function matching(list: readonly Statement[], text: string) {
  for (const statement of list) {
    const found = statement.pattern.exec(text);
    if (found) return { statement, quote: found[1]! };
  }
  return undefined;
}

/** What the Mock extracts of `note` by the English rules, for the trường of `fields` only. */
export function mockExtractionOutputEn(note: string, fields: readonly string[]): ExtractionOutput {
  if (RETRACTED.test(note)) return { facts: [] };
  /** The last value said of the KH for each trường, in the order of the note; none when no statement. */
  const last = new Map<string, { field: string; value: string; quote: string } | undefined>();
  const say = (field: string, value?: string, quote = '') => {
    last.delete(field);
    last.set(field, value === undefined ? undefined : { field, value, quote });
  };
  /** Where the note first names another customer by each word, past the first word for the KH. */
  const another = new Map<string, number>();
  const firstNoun = firstIn(KH_NOUN, note);
  for (const { 1: noun, index } of note.matchAll(ANOTHER_KH)) {
    const word = noun!.toLowerCase();
    if (index > firstNoun && !another.has(word)) another.set(word, index);
  }
  /** Whether the clause read last is a statement about the KH, who goes on to the next one. */
  let onTheKh = false;

  for (const { 0: sentence, index } of note.matchAll(/[^.!?;\n]+(?:[.!?]*\?)?/g)) {
    if (!LETTER.test(sentence)) continue;
    const unsure = UNSURE.test(sentence);
    const supposed = firstIn(SUPPOSED, sentence);
    const spouse = firstIn(SPOUSE, sentence);
    const others = firstIn(OTHERS, sentence);
    const children = [...sentence.matchAll(CHILD)];
    const couple = sentence.replace(COUPLE, (words) => ' '.repeat(words.length));
    const people = Math.min(firstIn(SPOUSE, couple), others);
    const someoneElse = Math.min(people, children[0]?.index ?? Infinity);
    const counts = [...sentence.matchAll(COUNTED)].length;
    /** The words for the children in the statements read, and where a death is said another way. */
    let stated = 0;
    let death = Infinity;

    for (const [i, { start, text }] of clausesOf(sentence).entries()) {
      const noun = KH_NOUN.exec(text)?.[0].toLowerCase() ?? '';
      const known = index + start < (another.get(noun) ?? Infinity);
      const opens = known ? OPENS.exec(text) : null;
      const line = known && i === 0 ? matching(LINES, text) : undefined;
      const read = line ?? matching(STATEMENTS, text.slice(opens?.[0].length));
      if (read && (line || opens || (onTheKh && (i > 0 || read.statement.death)))) {
        const { field, death: ofDeath, value } = read.statement;
        const counting = field === 'childrenCount';
        // Children who died are of those counted before them, who are no one else.
        const before = counting && ofDeath ? people : someoneElse;
        const otherCounts = counting && !ofDeath && counts > 1;
        onTheKh = !unsure && start < supposed && before >= start && !otherCounts;
        say(field, onTheKh ? value(read.quote, last.get(field)?.value) : undefined, read.quote);
        stated += [...text.matchAll(CHILD)].length;
        continue;
      }
      onTheKh = false;
      if (unsure) continue;
      const wished = firstIn(WISHED, text);
      const negated = firstIn(NEGATED, text);
      const ofTheKh = (at: number) => start + at < Math.min(someoneElse, supposed) && at < wished;
      const stem = (word = '') => word.slice(0, 5).toLowerCase();
      for (const { 0: word, index: at } of text.matchAll(STATUS_SAID)) {
        // Said not to be, it is another value than the last one, or takes that one ("no divorce").
        const same = stem(word) === stem(last.get('maritalStatus')?.value);
        if (ofTheKh(at) && (at < negated || same)) say('maritalStatus');
      }
      for (const { 1: number, 2: other, index: at } of text.matchAll(COUNTED)) {
        // "A son" alone is no count of the children; "a son and two daughters", "not a child" are.
        if (ofTheKh(at) && (number || other || counts > 1 || at > negated)) say('childrenCount');
      }
      const died = firstIn(DEATH, text);
      if (start + died < supposed && died < Math.min(wished, negated)) {
        death = Math.min(death, start + died);
      }
    }
    // A death said another way: of a child, or of no one named, the count said before it stands no
    // more ("The younger one, a boy, has died.", DR6-198); of the wife or husband, nor does married.
    if (death === Infinity) continue;
    if (children.length > stated || death < people) say('childrenCount');
    if (spouse < others) say('maritalStatus');
  }

  const facts = [...last.values()].filter((fact) => fact !== undefined);
  return { facts: facts.filter(({ field }) => fields.includes(field)) };
}
