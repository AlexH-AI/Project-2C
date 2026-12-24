/**
 * The Mock's extraction from a note in English (English G5 §5.2), asked under any prompt, as it
 * reads the note alone. Each row is a note and what is proposed, in the note's order.
 */
import { describe, expect, it } from 'vitest';
import { extractionOutputSchema } from './schema';
import { createMockAdapter } from './mock-adapter';
import { extractionPromptEn } from './prompts/extraction';
import { completeMock, mockRequest } from './test-support';
import { EXTRACTION_FIELDS, filterExtraction } from './validator';

const FIELDS = [{ field: 'maritalStatus' }, { field: 'childrenCount' }];
const status = (value: string, quote = value.toLowerCase()) => ({
  field: 'maritalStatus',
  value,
  quote,
});
const children = (value: string, quote: string) => ({ field: 'childrenCount', value, quote });
const MARRIED = status('Married');
const SINGLE = status('Single');
const DIVORCED = status('Divorced');
const TWO = children('2', '2 children');

/** What the Mock proposes from `note`; V7 drops none, in either language. */
async function extracted(note: string, fields: unknown = FIELDS) {
  const output = extractionOutputSchema.parse((await completeMock({ note, fields })).value);
  for (const language of ['vi', 'en'] as const) {
    const { dropped } = filterExtraction(output, { note, fields: EXTRACTION_FIELDS }, language);
    expect(dropped).toEqual([]);
  }
  return output.facts;
}

/** One test for each note of `rows`, with what it proposes. */
const reads = (why: string, rows: [note: string, facts: object[]][]) =>
  it.each(rows)(`reads %j as %j: ${why}`, async (note, facts) => {
    expect(await extracted(note)).toEqual(facts);
  });

describe('Mock extraction of an English note', () => {
  reads('the table of §5.2', [
    ['The customer is married and has 2 children.', [MARRIED, TWO]],
    ['Customer said she is divorced.', [DIVORCED]],
    [
      'The customer has two young children, one child has died.',
      [children('1', 'one child has died')],
    ],
    [
      'Marital status: Single. Number of children: 0.',
      [status('Single', 'Single'), children('0', 'Number of children: 0')],
    ],
    ['The customer is not married.', []],
    ['The customer wants to have 2 children.', []],
    ['Is the customer married?', []],
    ["The customer's brother is married.", []],
    ['The customer is married, or single.', []],
    ['The customer was married.', []],
    ['The customer pays a single premium.', []],
  ]);

  // The notes of the two sample sets (`kycSimulation` of the seed).
  reads('a note of a sample set', [
    [
      'Residence: Country house; Marital status: Married; Number of children: 2',
      [status('Married', 'Married'), children('2', 'Number of children: 2')],
    ],
    [
      'Marital status: Divorced; Number of children: 0; Dependents: Own mother',
      [status('Divorced', 'Divorced'), children('0', 'Number of children: 0')],
    ],
    ['Customer now says Marital status: Single', [status('Single', 'Single')]],
    ['Customer now says Number of children: 3', [children('3', 'Number of children: 3')]],
    ["Occupation: Doctor; Primary goal: Children's education fund", []],
    [
      'KH cho biết lại Hôn nhân: Độc thân',
      [{ field: 'maritalStatus', value: 'Độc thân', quote: 'Độc thân' }],
    ],
    ['KH cho biết lại Số con: 1', [children('1', 'Số con: 1')]],
  ]);

  reads('a note in both languages', [
    // Both sets of rules read every note; the value is in the language of the words it was read from.
    [
      'KH đã kết hôn. The customer has 2 children.',
      [{ field: 'maritalStatus', value: 'Đã kết hôn', quote: 'kết hôn' }, TWO],
    ],
    // A trường both propose is proposed by neither.
    ['KH đã kết hôn. The customer is married.', []],
    [
      'Hôn nhân: Độc thân; Marital status: Single; Number of children: 1',
      [children('1', 'Number of children: 1')],
    ],
    ['The customer has 2 children. KH có 2 con.', []],
    // Said to be wrong in either language, nothing is proposed.
    ['KH đã kết hôn. This is wrong.', []],
    ['The customer is married. Sai rồi.', []],
  ]);

  it.each([
    [[{ field: 'childrenCount' }], [TWO]],
    [[{ field: 'maritalStatus' }], [MARRIED]],
    [null, []],
  ])('proposes only trường of the input fields: %j', async (fields, facts) => {
    expect(await extracted('The customer is married and has 2 children.', fields)).toEqual(facts);
  });

  it('answers alike under the English prompt', async () => {
    const note = 'The customer is married and has 2 children. KH đã ly hôn.';
    const [, user] = mockRequest({ note, fields: FIELDS }).messages;
    const messages = [{ role: 'system' as const, content: extractionPromptEn.system }, user!];
    const { content } = await createMockAdapter().complete({ ...mockRequest({}), messages });
    expect(JSON.parse(content)).toEqual({ facts: await extracted(note) });
  });

  // How a clause opens on the KH.
  reads('who opens the clause', [
    ['Customer is married.', [MARRIED]],
    ['the CLIENT is married', [MARRIED]],
    ['- The customer is married\n2) The customer has 2 children', [MARRIED, TWO]],
    ['Note: the customer is married.', [MARRIED]],
    ['The customer says that he is married.', [MARRIED]],
    ['Client mentioned they got married.', [MARRIED]],
    ['The customer confirmed is single.', [SINGLE]],
    ['In May, the customer is married.', [MARRIED]],
    ['Question: the customer is married.', []],
    ['Married, has 2 children.', []],
    ['She is married.', []],
    ['The customer met Lan, she is divorced.', []],
    ['Customers is married.', []],
    ['Customer service is single.', []],
    // "The client" after another one is named may be that one.
    ['The customer introduced a new client. The client is married.', []],
    ['The customer is a new client. The client is married.', [MARRIED]],
    ['The customer introduced a potential new client. The client is married.', []],
    ['The customer met a long-time client. The client said Marital status: Single.', []],
    ['The customer introduced a new client. The customer is married.', [MARRIED]],
    ['The customer has been a client since 2015. The client is married.', [MARRIED]],
    ['The customer introduced Lan. Lan is a new client. The client is married.', []],
    ['The customer introduced two new clients. The client is married.', []],
    ['Customer introduced new client. Client is married.', []],
    ['The customer introduced a new client and a new customer. The customer is married.', []],
    ['First meeting with a new client. The client is married.', [MARRIED]],
  ]);

  // A clause with no subject, right after a statement about the KH.
  reads('a clause the KH goes on to', [
    ['The customer is married, has 2 children.', [MARRIED, TWO]],
    ['The customer is single but has 2 children.', [SINGLE, TWO]],
    ['The customer is married, and has 2 children.', [MARRIED, TWO]],
    ['The customer is a doctor and is married.', []],
    ['The customer is married, she has 2 children.', [MARRIED]],
    ['The customer is married, met Lan, has 2 children.', [MARRIED]],
    ['The customer is married. Has 2 children.', [MARRIED]],
    ['The customer has 2 children and is married.', [TWO]],
  ]);

  // Each phrase of hôn nhân, and one next to it that is not in the list.
  reads('hôn nhân', [
    ['The customer is now married.', [MARRIED]],
    ['The customer has been married.', [MARRIED]],
    ['The customer has been married for 10 years and has 2 children.', [MARRIED, TWO]],
    ['The customer has been married since 2015.', [MARRIED]],
    ['The customer got married in 2015.', [MARRIED]],
    ['The customer is still single.', [SINGLE]],
    ['The customer got divorced in 2020.', [DIVORCED]],
    ['The customer is widowed.', [status('Widowed')]],
    ['The customer is a widow.', [status('Widowed', 'widow')]],
    ['The customer is a widower.', [status('Widowed', 'widower')]],
    ['The customer is married but is separated.', [status('Separated')]],
    ['The customer has been married twice.', []],
    ['The customer got married last year.', []],
    ['The customer is married to a doctor.', []],
    ['The customer is a single parent.', []],
    ['The customer is separated.', []],
    ['The customer is married. The customer now says Marital status: Engaged.', []],
    ['The customer is divorced. The customer did not get a divorce.', []],
    // What ends a marriage later in the sentence, or past the KH's own children, ends the value.
    ['The customer got married in 2010, has 2 children, divorced in 2020.', [TWO]],
    ['The customer is married, has 2 children, now single.', [TWO]],
    ['The customer is married, her sister is divorced.', []],
    ['The customer is married but wants a divorce.', []],
    ['The customer is married. She has 2 children, widowed since 2020.', []],
    ['The customer is married. Her husband divorced her in 2020.', []],
    ['The customer is married. Her sister is divorced.', [MARRIED]],
    // Past a clause that names someone else, a clause that names no one may be the KH's.
    ['The customer is married. Her mother has died, now divorced.', []],
    ['The customer is married. Her husband, a doctor, died in 2020.', []],
    ['The customer is married. Divorced in 2019 or 2020.', []],
    ['The customer is married. The plan lapsed after the divorce.', []],
    ['The customer is married. Made a will after the divorce.', []],
    ['The customer is single. Her wedding was in May.', []],
    // Said of the wife or husband, only after a KH said to be married.
    ['The customer is married. Her husband has died.', [status('Widowed', 'husband has died')]],
    [
      'The customer is married, has 2 children. The wife has passed away.',
      [TWO, status('Widowed', 'wife has passed away')],
    ],
    ['The customer is single. Her husband has died.', []],
    ['The customer has 2 children. Her husband has died.', [TWO]],
    ['The customer is married. Her husband died in 2020.', []],
    ['The customer is married, has 2 children but her husband has died.', [TWO]],
    ['The customer is married. The customer lost her husband.', []],
    ["The customer is married. Her sister's husband has died.", [MARRIED]],
    ['The customer is married. Her late husband left her a house.', []],
  ]);

  // Số con, in figures or in words, and children who died.
  reads('Số con', [
    ['The customer has 1 child.', [children('1', '1 child')]],
    ['The customer has 0 children.', [children('0', '0 children')]],
    ['The customer has ten kids.', [children('10', 'ten kids')]],
    ['The customer has three grown-up children.', [children('3', 'three grown-up children')]],
    ['The customer has 3 small children.', [children('3', '3 small children')]],
    ['The customer has 3 grown kids.', [children('3', '3 grown kids')]],
    ['The customer has 3 adult children.', [children('3', '3 adult children')]],
    ['The customer has a wife and two children.', [children('2', 'two children')]],
    ['The customer has a husband and 2 teenage kids.', [children('2', '2 teenage kids')]],
    ['The customer has 2 lovely children.', []],
    ['The customer has 2 children at university.', []],
    ['The customer has no children.', []],
    ['The customer has 2 grandchildren.', []],
    ['The customer has 200 children.', []],
    // Another count of children in the sentence.
    ['The customer has two sons and a daughter.', []],
    ['The customer has 2 children, a son and a daughter.', []],
    ['The customer has 2 children and 1 older child.', []],
    ['The customer has 2 grown-up children and a daughter.', []],
    ['The customer has 2 children and a baby.', []],
    ['Number of children: 2, one son', []],
    ['The customer has 2 children and a dog.', [TWO]],
    // Those who died, taken from the count before.
    ['The customer has 2 children. One child has died.', [children('1', 'One child has died')]],
    [
      'The customer has 3 children, two children have passed away.',
      [children('1', 'two children have passed away')],
    ],
    ['The customer has 2 children but both have died.', [children('0', 'both have died')]],
    ['The customer has 3 children but all have died.', [children('0', 'all have died')]],
    ['Number of children: 2, one child has died.', [children('1', 'one child has died')]],
    [
      'The customer has a wife and 2 children, one child has died.',
      [children('1', 'one child has died')],
    ],
    ['The customer has a wife and 2 children, both died.', []],
    ['The customer has 3 children but both have died.', []],
    ['The customer has 1 child, two children have died.', []],
    ['The customer is married. One child has died.', [MARRIED]],
    // Said another way, the child and the death in one clause or two (DR6-198).
    ['The customer has 2 children. Her son has died.', []],
    ['The customer has 2 children. The younger one, a boy, has died.', []],
    ['The customer has 2 children. One child died in 2020.', []],
    ['The customer has 2 children. The customer lost her grown-up son.', []],
    ['The customer has 2 children. Her mother and son died.', []],
    ['The customer has 2 children, her mother has died.', [TWO]],
    ['The customer has 2 children. The customer wants cover for when she has died.', [TWO]],
    ['The customer has 2 children. The elder was killed in 2020.', []],
    ['The customer has 2 children. The elder is dead.', []],
    ['The customer has 2 children. The elder is deceased.', []],
    ['The customer has 2 children. The younger was stillborn.', []],
    ['The customer has 2 children. The elder passed last year.', []],
    ['The customer has 2 children. Her mother is ill, the elder has died.', []],
    ['The customer has 2 children. The customer lost her husband and one child.', []],
    ['The customer has 2 children. Perhaps one child has died.', [TWO]],
    ['The customer has 2 children. Her mother has died.', [TWO]],
    ['The customer has 2 children. No child has died.', [TWO]],
    ['The customer has 2 children. If the customer died, they would inherit.', [TWO]],
    ['The customer has 2 children and asked about a death benefit.', [TWO]],
  ]);

  // The field lines, opening their sentence.
  reads('a field line', [
    ['marital status: widowed', [status('Widowed')]],
    ['- Marital status: Separated', [status('Separated', 'Separated')]],
    ['Marital status: Married, has 2 children', [status('Married', 'Married'), TWO]],
    ['The client said number of children: two', [children('2', 'number of children: two')]],
    ['Marital status: Complicated', []],
    ['Lan, marital status: Single', []],
    ['Number of children: 2 or 3', []],
    ['Number of children: 2 with Lan', []],
  ]);

  // What is not said of the KH as a fact leaves the value said before it.
  const NOT_SAID = [
    ...['The customer is not single', "The customer isn't single", 'The customer was never single'],
    ...['The customer wants to be single', 'The customer plans to be single'],
    ...['The customer hopes to be single', 'The customer intends to be single'],
    ...['The customer would like to be single', 'The customer is going to be single'],
    ...['The customer will be single', 'Maybe the customer is single'],
    ...['Perhaps the customer is single', 'The customer is probably single'],
    ...['The customer is possibly single', 'The customer seems single'],
    ...['I think the customer is single', 'Not sure the customer is single'],
    ...['Apparently the customer is single', 'Ask whether the customer is single'],
    ...['If the customer is single', 'The customer is single?'],
  ];
  it.each(NOT_SAID)('proposes nothing from %j, and keeps what was said before', async (said) => {
    expect(await extracted(said)).toEqual([]);
    expect(await extracted(`The customer is married. ${said}`)).toEqual([MARRIED]);
  });
  it.each(
    'wife husband spouse partner son daughter child brother sister mother father parent friend colleague boss neighbour uncle aunt cousin nephew niece fiancé girlfriend boyfriend ex'.split(
      ' ',
    ),
  )('proposes nothing said of the %s', async (person) => {
    expect(await extracted(`Her ${person} is here, the customer is single.`)).toEqual([]);
    const theirs = `The customer is married. Her ${person} is single, has 3 children.`;
    expect(await extracted(theirs)).toEqual([MARRIED]);
  });

  // The last value said of the KH: one said another way takes the value before it.
  reads('the last value said of the KH', [
    ['The customer is single. The customer is married.', [MARRIED]],
    ['The customer is single. Actually married.', []],
    ['The customer is married. The customer is not married.', []],
    ['The customer is married. The customer is getting a divorce.', []],
    ['The customer is married and pays a single premium.', [MARRIED]],
    ['The customer is married and prefers single premium policies.', [MARRIED]],
    // Of the KH and the wife or husband, it is of the KH too.
    ['The customer is married. She and her husband separated last year.', []],
    ['The customer has 1 child. The customer and her husband have 2 children.', []],
    ['The customer has 2 children. The customer has 3 grown-up kids at college.', []],
    ["The customer has 2 children. Asked about two children's plans.", [TWO]],
    ['Number of children: 1. Number of children: 2 (one adopted).', []],
    ['The customer is married. Her married name is Rowe.', [MARRIED]],
    ['The customer has 2 children. The customer has no children.', []],
    ['The customer has 2 children. The customer does not have 2 children.', []],
    ['The customer has 2 children. The customer doesn’t have any children.', []],
    ['The customer has 2 children. The customer does not have children.', []],
    ['The customer has 2 children. The customer doesn’t have children.', []],
    ['The customer has 2 children. The customer has zero children.', []],
    ['The customer has 1 child. The customer has a son and two daughters.', []],
    ['The customer has 2 children. The customer has a son at college.', [TWO]],
    ['The customer has 2 children. A third child was born in 2021.', []],
    ['The customer has 2 children. The customer had another baby.', []],
    ['The customer has 2 children. The customer wants 3 children.', [TWO]],
    ['The customer is single. Her son left, the customer is married.', []],
    ['The customer has 2 children. The customer is married.', [TWO, MARRIED]],
    // So is a statement in a sentence that guesses, asks, supposes or says "or" elsewhere.
    ['The customer is single. The customer is married, I think.', []],
    ['The customer is single. The customer is married, right?', []],
    ['The customer is married...?', []],
    ['The customer is single. If so, the customer is married.', []],
    ['The customer is single. The customer is married and wants term or whole life.', []],
  ]);

  it.each(
    'wrong|mistake|incorrect|inaccurate|correction|not true|something that isn’t true|not correct|no longer true|no longer correct|typo'.split(
      '|',
    ),
  )('proposes nothing from a note that says %j in any sentence', async (word) => {
    expect(await extracted(`The customer is married. That is ${word}.`)).toEqual([]);
  });

  // As for the Vietnamese rules (DR6-79): timed against short notes of as many characters.
  const shortNote = 'The customer is married, has 2 children. Lan called from the office. '.repeat(
    4,
  );
  it.each([
    ['one clause', `The customer is ${'married '.repeat(4500)}`],
    ['clauses', `The customer is married, ${'has 2 children, '.repeat(2250)}`],
    ['"and"', `The customer has ${'2 children and '.repeat(2400)}`],
    ['sentences', 'The customer is married. '.repeat(1440)],
    ['deaths', `The customer has 9 children. ${'One child has died. '.repeat(1800)}`],
    ['deaths said another way', `The customer has 9 children, ${'her son died, '.repeat(2600)}`],
    ['"a"', 'a '.repeat(18_000)],
    ['spaces', `The customer is married,${' '.repeat(36_000)}has 2 children`],
    ['commas', `The customer is married${','.repeat(36_000)}has 2 children`],
  ])('reads a note of 36 000 characters full of %s in linear time', async (_, note) => {
    let short = Infinity;
    let long = Infinity;
    for (let run = 0; run < 3; run++) {
      let started = Date.now();
      for (let read = 0; read < note.length; read += shortNote.length) await extracted(shortNote);
      short = Math.min(short, Date.now() - started);
      started = Date.now();
      await extracted(note);
      long = Math.min(long, Date.now() - started);
    }
    expect(note.length).toBeGreaterThanOrEqual(35_000);
    expect(long).toBeLessThan(10 * Math.max(short, 5));
  });
});
