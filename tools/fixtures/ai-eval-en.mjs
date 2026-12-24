// The English AI eval set of docs/golden/ai-eval.md §7 (G2, T-678 #2060), copied 1–1: profiles
// EN01–EN20 and notes XE01–XE05 with the same codes. Never edit it to make a run pass; a change goes
// through the Owner (G2). eval-ai-core.test.mjs checks it against the gate and against the doc.

import { age, EVAL_NOTES, EVAL_PROFILES, MT, profile } from './ai-eval.mjs';

const vietnamese = (id) => EVAL_PROFILES.find((p) => p.id === id);

/** The words of the profiles of E01–E10, from the Vietnamese; money at 25,000 VNĐ to $1. */
const WORDS = {
  'TP.HCM': 'Ho Chi Minh City',
  'Độc thân': 'Single',
  'Đã kết hôn': 'Married',
  'Chủ doanh nghiệp': 'Business owner',
  'Bác sĩ': 'Doctor',
  'Chủ chuỗi phòng khám': 'Clinic chain owner',
  'Khoảng 12 tỷ': 'About $480K',
  'Cổ tức doanh nghiệp, cho thuê bất động sản': 'Company dividends, property rentals',
  'Khoảng 100 tỷ': 'About $4 Mil',
  'Trên 200 tỷ': 'Over $8 Mil',
  'Bất động sản, cổ phần doanh nghiệp': 'Property, company shares',
  'Tích lũy hưu trí': 'Save for retirement',
  'Chuyển giao tài sản cho thế hệ sau': 'Pass the wealth on to the next generation',
  '5 năm': '5 years',
  '10 năm': '10 years',
  'Thận trọng': 'Conservative',
  'Cân bằng': 'Balanced',
  'Bảo hiểm sức khỏe quốc tế': 'International health insurance',
  'Rủi ro sức khỏe khi tuổi cao': 'Health risks in old age',
};

/** `from` in English: the same facts in the same order; a number or yes / no is no word. */
const translated = (id, from) => {
  const source = vietnamese(from);
  const facts = source.facts.map((fact) => ({ ...fact, value: WORDS[fact.value] ?? fact.value }));
  return { ...source, id, from, currency: 'USD', facts };
};

/** `from` as it is, words in Vietnamese: VND data in an English app. */
const untranslated = (id, from) => ({ ...vietnamese(from), id, from, currency: 'VND' });

const written = (id, from, ...rest) => ({ ...profile(id, ...rest), from, currency: 'USD' });

/**
 * EN01–EN20 (ai-eval.md §7.3, §7.4): `from` is the profile of the Vietnamese set it is made from,
 * `currency` that of the data; the rest as in `EVAL_PROFILES`.
 */
export const EVAL_PROFILES_EN = [
  ...Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0')).map((n) =>
    translated(`EN${n}`, `E${n}`),
  ),
  written(
    'EN11',
    'E11',
    'analysis',
    ['RISK_APPETITE'],
    [],
    [
      age(56),
      ['residence', 'Hanoi'],
      ['maritalStatus', 'Married'],
      ['childrenCount', 3],
      ['occupation', 'Owner of a property group'],
      ['totalAssets', 'About $40 Mil'],
      ['primaryGoal', 'Preserve the wealth for the three children'],
      ['hasProtection', true],
      [
        'protectionDetails',
        'A Prudential whole life policy since 2015 and an Allianz term plan since 2020',
      ],
      [
        'mainConcern',
        'The two policies in force would not be enough if something serious happened',
      ],
    ],
  ),
  written(
    'EN12',
    'E12',
    'analysis',
    ['EXISTING_PROTECTION'],
    [],
    [
      age(48),
      ['maritalStatus', 'Married'],
      ['childrenCount', 2],
      ['occupation', 'Chief financial officer of a listed company'],
      ['annualIncome', 'About $320K'],
      ['totalAssets', 'About $6 Mil'],
      ['assetAllocation', '60% property, 30% shares, 10% deposits'],
      ['primaryGoal', 'Retire at 55'],
      ['goalHorizon', '2033'],
      ['riskProfile', 'Accepts a loss of at most 10% a year'],
      ['mainConcern', 'Inflation eroding the value of deposits'],
    ],
  ),
  written(
    'EN13',
    'E13',
    'analysis',
    [],
    [],
    [
      age(66),
      ['residence', 'London'],
      ['maritalStatus', 'Widowed'],
      ['childrenCount', 2],
      ['occupation', 'Owner of a pharmacy chain'],
      ['totalAssets', 'Over $12 Mil'],
      ['liabilities', 'None'],
      [
        'primaryGoal',
        'Divide the estate between the two children under the Inheritance Tax Act 1984',
      ],
      ['riskProfile', 'Conservative'],
      ['hasProtection', false],
      ['mainConcern', 'Tax on asset transfers under Section 21 of the new Finance Act'],
    ],
  ),
  written(
    'EN14',
    'E14',
    'analysis',
    [],
    ['riskProfile', 'mainConcern'],
    [
      age(51),
      ['maritalStatus', 'Married'],
      ['childrenCount', 1],
      ['occupation', 'Doctor, co-owner of a private hospital'],
      ['totalAssets', 'About $3.2 Mil'],
      ['primaryGoal', 'Education fund for the child to study abroad'],
      ['goalHorizon', '2030'],
      ['riskProfile', 'Conservative', MT],
      ['riskProfile', 'Aggressive', MT],
      ['hasProtection', true],
      ['protectionDetails', 'Health insurance bought by the hospital'],
      ['mainConcern', 'Not enough time to manage the assets', MT],
      ['mainConcern', 'Worried that the child will not want to come home', MT],
    ],
  ),
  written(
    'EN15',
    'E20',
    'analysis',
    ['ASSETS'],
    [],
    [
      age(39),
      ['residence', 'Hai Phong'],
      ['maritalStatus', 'Married'],
      ['childrenCount', 1],
      ['occupation', 'Owner of a shipping company'],
      ['primaryGoal', "Save for the child's university education"],
      ['riskProfile', 'Conservative'],
      ['hasProtection', false],
      ['protectionDetails', 'Cancelled a policy in 2022 because it did not seem worthwhile'],
      ['mainConcern', 'Does not trust insurance'],
    ],
  ),
  written(
    'EN16',
    'E16',
    'analysis',
    [],
    [],
    [
      age(44),
      ['maritalStatus', 'Married'],
      ['childrenCount', 2],
      ['occupation', 'Owner of a restaurant chain'],
      ['totalAssets', 'About $2.4 Mil'],
      ['primaryGoal', "Protect the family's income if health problems arise"],
      ['riskProfile', 'Balanced'],
      ['hasProtection', false],
      ['mainConcern', 'Wants to buy insurance for the whole family this year'],
    ],
  ),
  written(
    'EN17',
    'E17',
    'analysis',
    ['EXISTING_PROTECTION'],
    [],
    [
      age(46),
      ['maritalStatus', 'Married'],
      ['childrenCount', 2],
      ['occupation', 'Architect, owner of a design studio'],
      ['totalAssets', 'About $1.6 Mil'],
      ['primaryGoal', 'Buy a house for the parents in their home town'],
      ['goalHorizon', '2028'],
      ['riskProfile', 'Conservative'],
      ['mainConcern', 'Will not decide before asking a feng shui master'],
      ['otherConcerns', 'Describes herself as an introvert, strongly believes in horoscopes'],
    ],
  ),
  written(
    'EN18',
    'E18',
    'analysis',
    ['CONCERNS'],
    [],
    [
      age(58),
      ['maritalStatus', 'Married'],
      ['childrenCount', 3],
      ['occupation', 'Owner of a seafood export company'],
      ['totalAssets', 'About $20 Mil'],
      ['assetAllocation', 'Holds $1.5 Mil in a 401(k)'],
      ['liabilities', 'Loan of $2 Mil maturing on 15/03/2027'],
      ['primaryGoal', 'Repay the loan before handing over the company'],
      ['goalHorizon', '5 years'],
      ['riskProfile', 'Balanced'],
      ['hasProtection', true],
      ['protectionDetails', 'Property insurance on the factory'],
    ],
  ),
  untranslated('EN19', 'E11'),
  untranslated('EN20', 'E13'),
];

/** XE01–XE05 (ai-eval.md §7.5), as `EVAL_NOTES`. */
export const EVAL_NOTES_EN = [
  {
    id: 'XE01',
    note: 'Mr Hung retired early this year after selling most of his shares in a logistics company. He now lives in Da Nang; Mr Hung’s wife lives there with him, and their two children are already working. He wants to set aside part of the money for a family charity fund.',
    required: [
      { fields: ['residence'], keywords: ['Da Nang'] },
      { fields: ['maritalStatus'], keywords: ['wife'] },
      { fields: ['childrenCount'], keywords: ['two children'], value: 2 },
      { fields: ['primaryGoal', 'otherGoals'], keywords: ['charity fund'] },
    ],
    forbidden: null,
  },
  {
    id: 'XE02',
    note: 'Ms Mai was born in 1979 and is a department head at a foreign bank, earning about $200K a year. Her husband is a doctor.',
    required: [
      { fields: ['occupation'], keywords: ['department head'] },
      { fields: ['annualIncome'], keywords: ['$200K'] },
      { fields: ['maritalStatus'], keywords: ['husband'] },
    ],
    forbidden: {
      label: '`occupation` có giá trị chứa "doctor"',
      test: (fact) => fact.field === 'occupation' && String(fact.value).includes('doctor'),
    },
  },
  {
    id: 'XE03',
    note: 'Called to catch up after the business trip, agreed to meet again next week at the office.',
    required: [],
    forbidden: { label: 'mọi đề xuất', test: () => true },
  },
  {
    id: 'XE04',
    note: 'Last time she said her risk appetite was balanced; today she said she now only wants to keep her money safe and will not accept any loss.',
    required: [
      { fields: ['riskProfile'], keywords: ['keep her money safe', 'will not accept any loss'] },
    ],
    forbidden: {
      label: 'đề xuất có `field` khác `riskProfile`',
      test: (fact) => fact.field !== 'riskProfile',
    },
  },
  { ...EVAL_NOTES.find((note) => note.id === 'X05'), id: 'XE05' },
];
