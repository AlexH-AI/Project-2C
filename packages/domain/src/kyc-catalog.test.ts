import { describe, expect, it } from 'vitest';
import {
  KYC_CATEGORIES,
  KYC_CATEGORY_SPECS,
  KYC_FIELDS,
  KYC_GATE_THRESHOLDS,
  KYC_INSUFFICIENT_MESSAGE,
  kycQuestions,
} from './kyc-catalog';
import type { KycField } from './kyc-catalog';

const fields = Object.keys(KYC_FIELDS) as KycField[];

/** Golden `kyc.md` §3 (G2 7), word for word, hạng mục by hạng mục in catalog order. */
const GOLDEN_QUESTIONS = [
  'Để các giải pháp đồng hành cùng anh/chị qua từng giai đoạn cuộc sống, anh/chị cho phép em được biết năm sinh của mình không ạ?',
  'Hiện anh/chị và gia đình đang sinh sống và làm việc chủ yếu tại đâu ạ?',
  'Anh/chị có thể chia sẻ đôi nét về gia đình mình — hiện anh/chị đã lập gia đình chưa ạ?',
  'Gia đình anh/chị đã có các cháu chưa ạ? Nếu có, các cháu đang ở độ tuổi nào?',
  'Ngoài gia đình nhỏ, anh/chị có đang chăm lo cho ai khác, chẳng hạn bố mẹ hai bên, không ạ?',
  'Công việc hay hoạt động kinh doanh chính của anh/chị hiện nay là gì ạ?',
  'Nguồn thu của gia đình hiện đến chủ yếu từ doanh nghiệp, từ đầu tư hay từ công việc chuyên môn ạ?',
  'Tài sản của gia đình hiện được phân bổ chủ yếu vào những kênh nào — bất động sản, doanh nghiệp, chứng khoán hay tiền gửi ạ?',
  'Để em đề xuất cấu trúc tương xứng, anh/chị có thể hình dung giúp em quy mô tài sản của gia đình đang ở khoảng nào không ạ?',
  'Có tài sản nào anh/chị đặc biệt muốn gìn giữ hoặc chuyển giao cho thế hệ sau không ạ?',
  'Trong 5–10 năm tới, điều gì là ưu tiên lớn nhất của anh/chị cho bản thân và gia đình ạ?',
  'Anh/chị có mốc thời gian nào đang hướng tới, như kế hoạch học tập của các cháu, nghỉ hưu hay chuyển giao doanh nghiệp không ạ?',
  'Với các khoản đầu tư hiện tại, anh/chị thường ưu tiên sự ổn định hay sẵn sàng đón nhận biến động để hướng tới lợi nhuận cao hơn ạ?',
  'Những lần thị trường điều chỉnh mạnh, anh/chị thường chọn cách ứng xử thế nào ạ?',
  'Hiện anh/chị và gia đình đã có những giải pháp bảo vệ nào, như bảo hiểm nhân thọ, sức khỏe hay quỹ dự phòng ạ?',
  'Anh/chị thấy các giải pháp hiện có đã thật sự tương xứng với mong muốn của mình chưa, hay còn điểm nào anh/chị muốn xem lại ạ?',
  'Khi nghĩ về tương lai tài chính của gia đình, điều gì khiến anh/chị trăn trở nhất ạ?',
  'Nếu có một việc anh/chị mong được giải quyết trọn vẹn trong năm nay, đó sẽ là việc gì ạ?',
];

describe('KYC catalog', () => {
  it('has the eight hạng mục of ADR-0008, each with at least one trường', () => {
    expect(KYC_CATEGORIES).toHaveLength(8);
    for (const category of KYC_CATEGORIES) {
      expect(
        fields.some((field) => KYC_FIELDS[field].category === category),
        category,
      ).toBe(true);
    }
  });

  it('marks exactly birth year, marital status, children, total assets and main goal as cốt lõi', () => {
    expect(fields.filter((field) => KYC_FIELDS[field].core)).toEqual([
      'birthYear',
      'maritalStatus',
      'childrenCount',
      'totalAssets',
      'primaryGoal',
    ]);
  });

  it('takes exactly birth year and gender from the hồ sơ KH (D2)', () => {
    expect(fields.filter((field) => KYC_FIELDS[field].fromProfile)).toEqual([
      'birthYear',
      'gender',
    ]);
    for (const field of fields) {
      expect(typeof KYC_FIELDS[field].fromProfile, field).toBe('boolean');
    }
  });

  it('takes each hạng mục’s trường chính from its own trường', () => {
    for (const category of KYC_CATEGORIES) {
      const { fields: keyFields } = KYC_CATEGORY_SPECS[category].keyFields;
      expect(keyFields.length).toBeGreaterThan(0);
      for (const field of keyFields) expect(KYC_FIELDS[field].category, field).toBe(category);
    }
  });

  it('needs both marital status and children for family, and occupation or income for work', () => {
    expect(KYC_CATEGORY_SPECS.FAMILY.keyFields).toEqual({
      rule: 'all',
      fields: ['maritalStatus', 'childrenCount'],
    });
    expect(KYC_CATEGORY_SPECS.OCCUPATION_INCOME.keyFields).toEqual({
      rule: 'any',
      fields: ['occupation', 'annualIncome'],
    });
  });

  it('suggests two or three distinct questions per hạng mục', () => {
    for (const category of KYC_CATEGORIES) {
      const { questions } = KYC_CATEGORY_SPECS[category];
      expect(questions.length, category).toBeGreaterThanOrEqual(2);
      expect(questions.length, category).toBeLessThanOrEqual(3);
      expect(new Set(questions).size).toBe(questions.length);
    }
  });

  // G-10: the questions in the language of the interface; English in ASCII, dashes and ’.
  it('asks the questions of golden G2 7 in Vietnamese, as many in English', () => {
    expect(KYC_CATEGORIES.flatMap((category) => kycQuestions(category, 'vi'))).toEqual(
      GOLDEN_QUESTIONS,
    );
    for (const category of KYC_CATEGORIES) {
      const english = kycQuestions(category, 'en');
      expect(english.length, category).toBe(kycQuestions(category, 'vi').length);
      expect(new Set(english).size, category).toBe(english.length);
      for (const question of english) expect(question).toMatch(/^[A-Z][\x20-\x7e–—’]+\?$/);
    }
  });

  it('sets the gate thresholds approved at G2', () => {
    expect(KYC_GATE_THRESHOLDS).toEqual({
      minimumCategories: ['IDENTITY', 'FAMILY', 'OCCUPATION_INCOME'],
      analysisMinCategories: 6,
      analysisRequiredCategory: 'GOALS',
      analysisAnyOfCategories: ['ASSETS', 'EXISTING_PROTECTION'],
    });
    expect(KYC_INSUFFICIENT_MESSAGE).toBe('Cần chăm sóc, KYC thêm thông tin khách hàng');
  });
});
