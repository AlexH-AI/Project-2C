import guide from '../../../docs/design/phase-6-ai-tieng-anh.md?raw';
import { calendarDate, CURRENCY_CODES, evaluateKycGate, type KycGateResult } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { buildExtractionInput } from './input';
import { analysisInputSchema, buildAnalysisInput } from './schema';
import { ANALYSIS_FACTS, fact, PROFILE, TODAY } from './test-support';

const VIETNAMESE = { language: 'vi' } as const;

describe('buildAnalysisInput', () => {
  it('sends the facts in effect with their code, labels, age and the gate (G5 §1.1)', () => {
    const gate = evaluateKycGate(ANALYSIS_FACTS);
    expect(buildAnalysisInput(PROFILE, gate, TODAY, VIETNAMESE)).toEqual({
      analysisDate: '2026-10-07',
      mode: 'analysis',
      facts: [
        {
          code: 'F3',
          category: 'Danh tính / tuổi',
          field: 'Tuổi',
          value: '42',
          confirmedAt: '2026-06-01',
          conflict: false,
        },
        {
          code: 'F9',
          category: 'Gia đình',
          field: 'Tình trạng hôn nhân',
          value: 'Đã kết hôn',
          confirmedAt: '2026-06-01',
          conflict: false,
        },
        {
          code: 'F4',
          category: 'Gia đình',
          field: 'Số con',
          value: '2',
          confirmedAt: '2026-06-01',
          conflict: false,
        },
        {
          code: 'F5',
          category: 'Nghề nghiệp / nguồn thu',
          field: 'Nghề nghiệp',
          value: 'Chủ doanh nghiệp',
          confirmedAt: '2026-06-01',
          conflict: false,
        },
        {
          code: 'F12',
          category: 'Mục tiêu & mốc thời gian',
          field: 'Mục tiêu chính',
          value: 'Chuẩn bị học phí đại học cho con lớn',
          confirmedAt: '2026-09-14',
          conflict: false,
        },
        {
          code: 'F7',
          category: 'Bảo vệ hiện có',
          field: 'Đã có bảo vệ',
          value: 'Không',
          confirmedAt: '2026-06-01',
          conflict: false,
        },
        {
          code: 'F10',
          category: 'Mối quan tâm',
          field: 'Mối quan tâm chính',
          value: 'Thanh khoản khi cần tiền gấp',
          confirmedAt: '2026-07-12',
          conflict: true,
        },
        {
          code: 'F13',
          category: 'Mối quan tâm',
          field: 'Mối quan tâm chính',
          value: 'Lợi nhuận dài hạn',
          confirmedAt: '2026-09-14',
          conflict: true,
        },
      ],
      missingCategories: [
        { code: 'ASSETS', label: 'Tài sản / AUM' },
        { code: 'RISK_APPETITE', label: 'Khẩu vị rủi ro' },
      ],
      conflictWarnings: ['Mối quan tâm chính'],
    });
  });

  it('sends "Có" for a yes and takes the discovery mode from the gate', () => {
    const facts = [
      fact(1, 'birthYear', 1990),
      fact(2, 'maritalStatus', 'Độc thân'),
      fact(3, 'childrenCount', 0),
      fact(4, 'occupation', 'Bác sĩ'),
      fact(5, 'hasProtection', true),
    ];
    const input = buildAnalysisInput({ facts }, evaluateKycGate(facts), TODAY, VIETNAMESE);
    expect(input?.mode).toBe('discovery');
    expect(input?.facts.map((sent) => [sent.field, sent.value])).toEqual([
      ['Tuổi', '36'],
      ['Tình trạng hôn nhân', 'Độc thân'],
      ['Số con', '0'],
      ['Nghề nghiệp', 'Bác sĩ'],
      ['Đã có bảo vệ', 'Có'],
    ]);
    expect(input?.conflictWarnings).toEqual([]);
  });

  it('counts the age from the year of the analysis, not the year the fact was confirmed', () => {
    const facts = [
      fact(1, 'birthYear', 1990, 'active', calendarDate(2024, 3, 1)),
      fact(2, 'maritalStatus', 'Độc thân'),
      fact(3, 'childrenCount', 0),
      fact(4, 'occupation', 'Bác sĩ'),
      fact(5, 'hasProtection', true),
    ];
    const input = buildAnalysisInput({ facts }, evaluateKycGate(facts), TODAY, VIETNAMESE);
    expect(input?.facts[0]).toMatchObject({
      field: 'Tuổi',
      value: '36',
      confirmedAt: '2024-03-01',
    });
  });

  it('passes the input schema that db checks input_json with (§7.3 rule 3)', () => {
    const discovery = [
      fact(1, 'birthYear', 1990),
      fact(2, 'maritalStatus', 'Độc thân'),
      fact(3, 'childrenCount', 0),
      fact(4, 'occupation', 'Bác sĩ'),
    ];
    for (const facts of [ANALYSIS_FACTS, discovery]) {
      const input = buildAnalysisInput({ facts }, evaluateKycGate(facts), TODAY, VIETNAMESE);
      expect(input).not.toBeNull();
      expect(analysisInputSchema.parse(input)).toEqual(input);
    }
  });

  it.each([
    ['KYC_INSUFFICIENT', [fact(1, 'birthYear', 1990)]],
    [
      'CONFLICT_RESOLUTION',
      [
        fact(1, 'birthYear', 1990),
        fact(2, 'maritalStatus', 'Độc thân', 'conflict'),
        fact(3, 'maritalStatus', 'Đã kết hôn', 'conflict'),
        fact(4, 'childrenCount', 0),
        fact(5, 'occupation', 'Bác sĩ'),
      ],
    ],
  ])('gives no input when the gate is %s', (state, facts) => {
    const gate = evaluateKycGate(facts);
    expect(gate.state).toBe(state);
    expect(buildAnalysisInput({ facts }, gate, TODAY, VIETNAMESE)).toBeNull();
  });
});

describe('buildAnalysisInput for an English call (A8a, English G5 §2.2, §7)', () => {
  /** The one ```json block of the file: the example input of §2.2. */
  const example = /^```json\n([\s\S]*?)\n```$/m.exec(guide.replaceAll('\r\n', '\n'))![1]!;

  it('gives the example of §2.2, key by key in its order', () => {
    const confirmed = (month: number, day: number) => calendarDate(2026, month, day);
    const goal = 'University fees for the elder child';
    const liquidity = 'Liquidity when cash is needed at short notice';
    const facts = [
      fact(13, 'mainConcern', 'Long-term returns', 'conflict', confirmed(9, 14)),
      fact(12, 'primaryGoal', goal, 'active', confirmed(9, 14)),
      fact(9, 'maritalStatus', 'Married', 'active', confirmed(6, 1)),
      fact(10, 'mainConcern', liquidity, 'conflict', confirmed(7, 12)),
      fact(3, 'birthYear', 1984, 'active', confirmed(6, 1)),
    ];
    // The example shows five facts of a fuller profile, so its gate is given, not worked out.
    const gate: KycGateResult = {
      state: 'PAIN_POINT_ANALYSIS',
      presentCategories: [],
      missingCategories: ['RISK_APPETITE'],
      coreConflictFields: [],
      warningFields: ['mainConcern'],
      aiAllowed: true,
    };
    const today = calendarDate(2026, 12, 13);
    const input = buildAnalysisInput({ facts }, gate, today, { language: 'en', currency: 'USD' });
    expect(JSON.stringify(input)).toBe(JSON.stringify(JSON.parse(example)));
  });

  it.each([
    [true, 'Yes'],
    [false, 'No'],
  ])('sends a protection of %s as "%s", and fact values as they were typed', (value, sent) => {
    const facts = [
      fact(1, 'birthYear', 1990),
      fact(2, 'maritalStatus', 'Độc thân'),
      fact(3, 'childrenCount', 0),
      fact(4, 'occupation', 'Bác sĩ'),
      fact(5, 'hasProtection', value),
    ];
    const english = { language: 'en', currency: 'VND' } as const;
    const input = buildAnalysisInput({ facts }, evaluateKycGate(facts), TODAY, english);
    expect(input).toMatchObject({ mode: 'discovery', currency: 'VND' });
    expect(input?.facts.map((one) => [one.category, one.field, one.value])).toEqual([
      ['Identity / age', 'Age', '36'],
      ['Family', 'Marital status', 'Độc thân'],
      ['Family', 'Number of children', '0'],
      ['Occupation / income', 'Occupation', 'Bác sĩ'],
      ['Existing protection', 'Has protection', sent],
    ]);
  });

  it('passes the input schema of db with each of the seven currencies', () => {
    for (const currency of CURRENCY_CODES) {
      const gate = evaluateKycGate(ANALYSIS_FACTS);
      const input = buildAnalysisInput(PROFILE, gate, TODAY, { language: 'en', currency });
      expect(input?.currency).toBe(currency);
      expect(analysisInputSchema.parse(input)).toEqual(input);
    }
  });

  it('names no currency in a Vietnamese input, even when given one (§9)', () => {
    const gate = evaluateKycGate(ANALYSIS_FACTS);
    const given = { language: 'vi', currency: 'VND' } as const;
    const input = buildAnalysisInput(PROFILE, gate, TODAY, given);
    expect(input).not.toHaveProperty('currency');
    const without = buildAnalysisInput(PROFILE, gate, TODAY, VIETNAMESE);
    expect(JSON.stringify(input)).toBe(JSON.stringify(without));
  });
});

describe('buildExtractionInput', () => {
  it('sends the note and every trường but birth year and gender (G5 §4.1)', () => {
    const note = 'Chị nói hai vợ chồng có 2 bé.';
    const input = buildExtractionInput(note, 'vi');
    expect(input.note).toBe(note);
    expect(input.fields.slice(0, 3)).toEqual([
      { field: 'residence', label: 'Nơi sinh sống', type: 'text' },
      { field: 'maritalStatus', label: 'Tình trạng hôn nhân', type: 'text' },
      { field: 'childrenCount', label: 'Số con', type: 'integer' },
    ]);
    expect(input.fields).toContainEqual({
      field: 'hasProtection',
      label: 'Đã có bảo vệ',
      type: 'boolean',
    });
    expect(input.fields.map((sent) => sent.field)).not.toContain('birthYear');
    expect(input.fields.map((sent) => sent.field)).not.toContain('gender');
    expect(input.fields).toHaveLength(19);
  });

  it('only changes the labels of an English call, and names no currency (English G5 §2.2)', () => {
    const note = 'They have 2 children.';
    const input = buildExtractionInput(note, 'en');
    expect(Object.keys(input)).toEqual(['note', 'fields']);
    expect(input.note).toBe(note);
    expect(input.fields.slice(0, 3)).toEqual([
      { field: 'residence', label: 'Residence', type: 'text' },
      { field: 'maritalStatus', label: 'Marital status', type: 'text' },
      { field: 'childrenCount', label: 'Number of children', type: 'integer' },
    ]);
    const vietnamese = buildExtractionInput(note, 'vi');
    expect(input.fields.map(({ field, type }) => [field, type])).toEqual(
      vietnamese.fields.map(({ field, type }) => [field, type]),
    );
  });
});
