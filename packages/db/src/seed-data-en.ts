/**
 * The English sample set (ADR-0018 §8, G-06a): one set of words and numbers for the six currencies
 * with cents, so no currency sign in the words. The money is at the scale of the Vietnamese set's,
 * 250 units here for a million VND there; a third of the case sizes have cents. ASCII only, and no
 * Mock analyses until A8. Data only, no logic.
 */
import type { SampleSet } from './seed-data';

/** Drawn in this order: given name, middle name, family name. */
const GIVEN_NAMES = [
  'Alice',
  'Amelia',
  'Benjamin',
  'Charlotte',
  'Chloe',
  'Daniel',
  'Edward',
  'Eleanor',
  'Emily',
  'Ethan',
  'Grace',
  'Hannah',
  'Henry',
  'Isaac',
  'Jack',
  'James',
  'Laura',
  'Leo',
  'Lucy',
  'Matthew',
  'Mia',
  'Nathan',
  'Noah',
  'Oliver',
  'Olivia',
  'Owen',
  'Rachel',
  'Ruby',
  'Samuel',
  'Sarah',
  'Sophie',
  'Thomas',
  'Victoria',
  'William',
  'Zoe',
] as const;

/** Given to men and women alike, as the given names are drawn whatever the gender. */
const MIDDLE_NAMES = [
  'Avery',
  'Blake',
  'Drew',
  'Jamie',
  'Jay',
  'Jordan',
  'Kai',
  'Lee',
  'Morgan',
  'Quinn',
  'Reese',
  'Riley',
] as const;

const FAMILY_NAMES = [
  'Barker',
  'Bennett',
  'Carter',
  'Clarke',
  'Ellis',
  'Fletcher',
  'Foster',
  'Harper',
  'Holt',
  'Hughes',
  'Lawson',
  'Mitchell',
  'Porter',
  'Rowe',
  'Shaw',
  'Walsh',
] as const;

export const ENGLISH_SAMPLE: SampleSet = {
  // In the looks of `TEAM_LOOKS`: a star, a sunrise, the default.
  teamNames: ['North Star', 'Sunrise', 'Horizon'],
  closedTeam: 'Daylight',
  nameParts: [GIVEN_NAMES, MIDDLE_NAMES, FAMILY_NAMES],
  triggerNotes: [
    'Referred by an existing customer',
    'Savings deposit maturing soon',
    'Met at a family finance seminar',
    'Birthday greetings',
    'Customer got in touch',
  ],
  nextSteps: [
    'Send the benefit illustration',
    'Meet the whole family',
    'Prepare the insurance application',
    'Call back in 2 weeks',
    'Send a product comparison',
    'Ask more about the current loan',
    "Invite to next month's seminar",
    'Complete the medical check-up',
  ],
  meetingNotes: [
    'Customer is interested in an education fund for the children',
    'Customer wants more critical illness cover',
    'Customer is still weighing the budget',
    'Husband and wife both attended',
    'Customer already has a policy with another insurer',
    'Customer asked in detail about the exclusions',
  ],
  kycValues: {
    residence: {
      label: 'Residence',
      values: [
        'Downtown apartment',
        'Suburban family home',
        'Waterfront apartment',
        'Townhouse in the old quarter',
        'Hillside villa',
        'Country house',
      ],
    },
    maritalStatus: { label: 'Marital status', values: ['Single', 'Married', 'Divorced'] },
    childrenCount: { label: 'Number of children', values: [0, 1, 2, 3] },
    dependents: { label: 'Dependents', values: ['Parents on both sides', 'Own mother', 'None'] },
    occupation: {
      label: 'Occupation',
      values: ['Business owner', 'Chief executive', 'Doctor', 'Lawyer', 'Investor', 'Architect'],
    },
    annualIncome: {
      label: 'Annual income',
      values: ['250K-500K', '500K-1.25M', '1.25M-2.5M', 'Over 2.5M'],
    },
    incomeSources: {
      label: 'Income sources',
      values: ['Company dividends', 'Property rental', 'Salary and bonus'],
    },
    totalAssets: {
      label: 'Total assets',
      values: ['2.5M-7.5M', '7.5M-25M', '25M-75M', 'Over 75M'],
    },
    assetAllocation: {
      label: 'Asset allocation',
      values: ['Mostly real estate', 'Business and equities', 'Deposits and gold'],
    },
    liabilities: { label: 'Liabilities', values: ['None', 'Home loan', 'Business loan'] },
    primaryGoal: {
      label: 'Primary goal',
      values: [
        "Children's education fund",
        'Retirement planning',
        'Wealth transfer',
        'Family income protection',
      ],
    },
    goalHorizon: { label: 'Goal horizon', values: ['5 years', '10 years', '15-20 years'] },
    otherGoals: {
      label: 'Other goals',
      values: ['Study abroad for the children', 'Holiday home', 'Charitable giving'],
    },
    riskProfile: { label: 'Risk appetite', values: ['Conservative', 'Balanced', 'Growth'] },
    investmentExperience: {
      label: 'Investment experience',
      values: ['Under 3 years', '3-10 years', 'Over 10 years'],
    },
    hasProtection: { label: 'Has protection', values: [true, false] },
    protectionDetails: {
      label: 'Protection details',
      values: ['Company health insurance', 'Life policy of 250K', 'Six-month emergency fund'],
    },
    mainConcern: {
      label: 'Main concern',
      values: [
        'Health risks',
        'Business succession',
        'Inflation eroding wealth',
        "Children's school fees",
      ],
    },
    otherConcerns: {
      label: 'Other concerns',
      values: ['Income tax', 'Care for parents', 'Market volatility'],
    },
  },
  kycWords: { yes: 'yes', no: 'not yet', again: 'Customer now says' },
  // 2,500.00 to 25,000.00; three in ten with cents, as 12,480.50.
  caseSizes: [
    250_000, 372_525, 500_000, 625_000, 750_000, 1_000_000, 1_248_050, 1_500_000, 1_985_075,
    2_500_000,
  ],
  // 25,000.00: a KPI tháng of 250,000.00 to 400,000.00.
  targetStep: 2_500_000,
  aiAnalyses: false,
};
