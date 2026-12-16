/**
 * KYC catalog (ADR-0008, approved by the Owner at G2): the eight hạng mục KYC, their trường, which
 * trường make a hạng mục count as "đã có" (trường chính), which trường are cốt lõi, the gate
 * thresholds and the suggested questions. The gate function itself lives elsewhere (T-033).
 * The words KYC writes in each language live here too (G-10): the questions, the gender labels
 * and the `SYSTEM` note of a profile change.
 */
import type { Language } from './language';

/** Hạng mục KYC, in the order they are shown and listed as missing. */
export const KYC_CATEGORIES = [
  'IDENTITY',
  'FAMILY',
  'OCCUPATION_INCOME',
  'ASSETS',
  'GOALS',
  'RISK_APPETITE',
  'EXISTING_PROTECTION',
  'CONCERNS',
] as const;

export type KycCategory = (typeof KYC_CATEGORIES)[number];

/**
 * Trường, each in exactly one hạng mục. A cốt lõi trường in conflict blocks the AI
 * (`CONFLICT_RESOLUTION`); a conflict on any other trường is only a warning (G2 2, 6).
 * A `fromProfile` trường is only ever taken from the hồ sơ KH, never from a ghi chú (D2).
 */
export const KYC_FIELDS = {
  birthYear: { category: 'IDENTITY', core: true, fromProfile: true },
  gender: { category: 'IDENTITY', core: false, fromProfile: true },
  residence: { category: 'IDENTITY', core: false, fromProfile: false },
  maritalStatus: { category: 'FAMILY', core: true, fromProfile: false },
  childrenCount: { category: 'FAMILY', core: true, fromProfile: false },
  dependents: { category: 'FAMILY', core: false, fromProfile: false },
  occupation: { category: 'OCCUPATION_INCOME', core: false, fromProfile: false },
  annualIncome: { category: 'OCCUPATION_INCOME', core: false, fromProfile: false },
  incomeSources: { category: 'OCCUPATION_INCOME', core: false, fromProfile: false },
  totalAssets: { category: 'ASSETS', core: true, fromProfile: false },
  assetAllocation: { category: 'ASSETS', core: false, fromProfile: false },
  liabilities: { category: 'ASSETS', core: false, fromProfile: false },
  primaryGoal: { category: 'GOALS', core: true, fromProfile: false },
  goalHorizon: { category: 'GOALS', core: false, fromProfile: false },
  otherGoals: { category: 'GOALS', core: false, fromProfile: false },
  riskProfile: { category: 'RISK_APPETITE', core: false, fromProfile: false },
  investmentExperience: { category: 'RISK_APPETITE', core: false, fromProfile: false },
  hasProtection: { category: 'EXISTING_PROTECTION', core: false, fromProfile: false },
  protectionDetails: { category: 'EXISTING_PROTECTION', core: false, fromProfile: false },
  mainConcern: { category: 'CONCERNS', core: false, fromProfile: false },
  otherConcerns: { category: 'CONCERNS', core: false, fromProfile: false },
} as const satisfies Record<
  string,
  { readonly category: KycCategory; readonly core: boolean; readonly fromProfile: boolean }
>;

export type KycField = keyof typeof KYC_FIELDS;

export interface KycCategorySpec {
  /**
   * Trường chính: the hạng mục counts as "đã có" when `all` (or `any`) of these trường hold at
   * least one confirmed fact that is not superseded. A "không / chưa có" answer counts, and so does
   * a trường in conflict (G2 1).
   */
  readonly keyFields: { readonly rule: 'all' | 'any'; readonly fields: readonly KycField[] };
  /** 2–3 suggested questions for when the hạng mục is missing, in a UHNW advisory tone (G2 7). */
  readonly questions: readonly string[];
  /** The same questions in English, one for one, in the same tone (G-10). */
  readonly englishQuestions: readonly string[];
}

export const KYC_CATEGORY_SPECS: Readonly<Record<KycCategory, KycCategorySpec>> = {
  IDENTITY: {
    keyFields: { rule: 'all', fields: ['birthYear'] },
    questions: [
      'Để các giải pháp đồng hành cùng anh/chị qua từng giai đoạn cuộc sống, anh/chị cho phép em được biết năm sinh của mình không ạ?',
      'Hiện anh/chị và gia đình đang sinh sống và làm việc chủ yếu tại đâu ạ?',
    ],
    englishQuestions: [
      'So that our solutions can support you through each stage of life, may I ask what year you were born?',
      'Where do you and your family mainly live and work at present?',
    ],
  },
  FAMILY: {
    keyFields: { rule: 'all', fields: ['maritalStatus', 'childrenCount'] },
    questions: [
      'Anh/chị có thể chia sẻ đôi nét về gia đình mình — hiện anh/chị đã lập gia đình chưa ạ?',
      'Gia đình anh/chị đã có các cháu chưa ạ? Nếu có, các cháu đang ở độ tuổi nào?',
      'Ngoài gia đình nhỏ, anh/chị có đang chăm lo cho ai khác, chẳng hạn bố mẹ hai bên, không ạ?',
    ],
    englishQuestions: [
      'Would you share a little about your family — are you married at present?',
      'Do you have children yet? If so, how old are they?',
      'Beyond your immediate family, are you also caring for anyone else, such as your parents or your spouse’s parents?',
    ],
  },
  OCCUPATION_INCOME: {
    keyFields: { rule: 'any', fields: ['occupation', 'annualIncome'] },
    questions: [
      'Công việc hay hoạt động kinh doanh chính của anh/chị hiện nay là gì ạ?',
      'Nguồn thu của gia đình hiện đến chủ yếu từ doanh nghiệp, từ đầu tư hay từ công việc chuyên môn ạ?',
    ],
    englishQuestions: [
      'What is your main occupation or business activity today?',
      'Does your family’s income come mainly from a business, from investments or from professional work?',
    ],
  },
  ASSETS: {
    keyFields: { rule: 'all', fields: ['totalAssets'] },
    questions: [
      'Tài sản của gia đình hiện được phân bổ chủ yếu vào những kênh nào — bất động sản, doanh nghiệp, chứng khoán hay tiền gửi ạ?',
      'Để em đề xuất cấu trúc tương xứng, anh/chị có thể hình dung giúp em quy mô tài sản của gia đình đang ở khoảng nào không ạ?',
      'Có tài sản nào anh/chị đặc biệt muốn gìn giữ hoặc chuyển giao cho thế hệ sau không ạ?',
    ],
    englishQuestions: [
      'How are your family’s assets mainly allocated today — property, business holdings, securities or deposits?',
      'So that I can propose a fitting structure, could you give me a sense of the overall scale of your family’s assets?',
      'Are there any assets you particularly wish to preserve or pass on to the next generation?',
    ],
  },
  GOALS: {
    keyFields: { rule: 'all', fields: ['primaryGoal'] },
    questions: [
      'Trong 5–10 năm tới, điều gì là ưu tiên lớn nhất của anh/chị cho bản thân và gia đình ạ?',
      'Anh/chị có mốc thời gian nào đang hướng tới, như kế hoạch học tập của các cháu, nghỉ hưu hay chuyển giao doanh nghiệp không ạ?',
    ],
    englishQuestions: [
      'Over the next 5–10 years, what is your greatest priority for yourself and your family?',
      'Are there milestones you are working towards, such as your children’s education, retirement or handing over the business?',
    ],
  },
  RISK_APPETITE: {
    keyFields: { rule: 'all', fields: ['riskProfile'] },
    questions: [
      'Với các khoản đầu tư hiện tại, anh/chị thường ưu tiên sự ổn định hay sẵn sàng đón nhận biến động để hướng tới lợi nhuận cao hơn ạ?',
      'Những lần thị trường điều chỉnh mạnh, anh/chị thường chọn cách ứng xử thế nào ạ?',
    ],
    englishQuestions: [
      'With your current investments, do you tend to favour stability, or are you comfortable with volatility in pursuit of higher returns?',
      'When markets have corrected sharply, how have you usually responded?',
    ],
  },
  EXISTING_PROTECTION: {
    keyFields: { rule: 'all', fields: ['hasProtection'] },
    questions: [
      'Hiện anh/chị và gia đình đã có những giải pháp bảo vệ nào, như bảo hiểm nhân thọ, sức khỏe hay quỹ dự phòng ạ?',
      'Anh/chị thấy các giải pháp hiện có đã thật sự tương xứng với mong muốn của mình chưa, hay còn điểm nào anh/chị muốn xem lại ạ?',
    ],
    englishQuestions: [
      'What protection do you and your family have in place today, such as life or health insurance or an emergency fund?',
      'Do you feel your current arrangements truly match what you want, or is there anything you would like to revisit?',
    ],
  },
  CONCERNS: {
    keyFields: { rule: 'all', fields: ['mainConcern'] },
    questions: [
      'Khi nghĩ về tương lai tài chính của gia đình, điều gì khiến anh/chị trăn trở nhất ạ?',
      'Nếu có một việc anh/chị mong được giải quyết trọn vẹn trong năm nay, đó sẽ là việc gì ạ?',
    ],
    englishQuestions: [
      'When you think about your family’s financial future, what concerns you most?',
      'If there were one thing you would like to see fully resolved this year, what would it be?',
    ],
  },
};

/** The suggested questions of a hạng mục in `language` (G-10). */
export const kycQuestions = (category: KycCategory, language: Language): readonly string[] =>
  KYC_CATEGORY_SPECS[category][language === 'en' ? 'englishQuestions' : 'questions'];

/**
 * The gender fact's value, by the profile's gender: the label of the language the profile change
 * was saved in (G-10). Facts compare a gender by its meaning, whatever the language (`kycValueKey`).
 */
export const GENDER_LABELS = {
  MALE: { vi: 'Nam', en: 'Male' },
  FEMALE: { vi: 'Nữ', en: 'Female' },
} as const satisfies Record<string, Readonly<Record<Language, string>>>;

/**
 * The words of the `SYSTEM` note a profile change records (D2, mockup 5c), by language:
 * "Hồ sơ KH: năm sinh 1984; giới tính Nữ", "Customer profile: birth year 1984; gender Female".
 */
export const PROFILE_NOTE_WORDS = {
  vi: { lead: 'Hồ sơ KH', birthYear: 'năm sinh', birthDate: 'ngày sinh', gender: 'giới tính' },
  en: {
    lead: 'Customer profile',
    birthYear: 'birth year',
    birthDate: 'date of birth',
    gender: 'gender',
  },
} as const satisfies Record<
  Language,
  Readonly<Record<'lead' | 'birthYear' | 'birthDate' | 'gender', string>>
>;

/** Trạng thái cổng KYC, in priority order (ADR-0008 5). */
export const KYC_GATE_STATES = [
  'CONFLICT_RESOLUTION',
  'KYC_INSUFFICIENT',
  'PROFILE_DISCOVERY',
  'PAIN_POINT_ANALYSIS',
] as const;

export type KycGateState = (typeof KYC_GATE_STATES)[number];

/** Gate thresholds (G2 3–5). */
export const KYC_GATE_THRESHOLDS = {
  /** Missing any of these → `KYC_INSUFFICIENT` (G2 3). */
  minimumCategories: ['IDENTITY', 'FAMILY', 'OCCUPATION_INCOME'],
  /** `PAIN_POINT_ANALYSIS` needs at least this many hạng mục "đã có"… (G2 4, 5) */
  analysisMinCategories: 6,
  /** …including this one… */
  analysisRequiredCategory: 'GOALS',
  /** …and at least one of these. Otherwise `PROFILE_DISCOVERY`. */
  analysisAnyOfCategories: ['ASSETS', 'EXISTING_PROTECTION'],
} as const satisfies {
  readonly minimumCategories: readonly KycCategory[];
  readonly analysisMinCategories: number;
  readonly analysisRequiredCategory: KycCategory;
  readonly analysisAnyOfCategories: readonly KycCategory[];
};

/** Exact text shown for `KYC_INSUFFICIENT`, without calling the AI (ADR-0008, Q9). */
export const KYC_INSUFFICIENT_MESSAGE = 'Cần chăm sóc, KYC thêm thông tin khách hàng';
