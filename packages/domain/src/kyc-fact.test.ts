import { describe, expect, it } from 'vitest';
import { GENDER_LABELS, KYC_FIELDS, type KycField } from './kyc-catalog';
import { kycFieldType, kycValueKey, normalizeKycValue, type KycValue } from './kyc-fact';

// Moved from `db` (spec Phase 5 §6.4): the same cases as its command tests, same results.
describe('normalizeKycValue', () => {
  const refuses = (field: string, value: KycValue) => () =>
    normalizeKycValue(field as KycField, value);

  it('takes the type of the trường (review #36)', () => {
    expect(normalizeKycValue('childrenCount', '2')).toBe(2);
    expect(normalizeKycValue('childrenCount', ' 0 ')).toBe(0);
    expect(normalizeKycValue('childrenCount', 3)).toBe(3);
    expect(normalizeKycValue('hasProtection', 'false')).toBe(false);
    expect(normalizeKycValue('hasProtection', ' true ')).toBe(true);
    expect(normalizeKycValue('hasProtection', false)).toBe(false);
    expect(normalizeKycValue('residence', ' Hà Nội ')).toBe('Hà Nội');
    expect(normalizeKycValue('annualIncome', 12)).toBe('12');
  });

  it('composes text typed decomposed (DR-49)', () => {
    expect(normalizeKycValue('occupation', 'Kỹ sư'.normalize('NFD'))).toBe('Kỹ sư');
  });

  it('refuses a value of the wrong type', () => {
    expect(refuses('childrenCount', 'hai')).toThrow(RangeError);
    expect(refuses('childrenCount', 1.5)).toThrow(RangeError);
    expect(refuses('childrenCount', -1)).toThrow(RangeError);
    // CLR6-A4: no digit is not 0, whether nothing, invisible characters or spaces.
    expect(refuses('childrenCount', '')).toThrow(RangeError);
    expect(refuses('childrenCount', '​')).toThrow(RangeError);
    expect(refuses('birthYear', '   ')).toThrow(RangeError);
    expect(refuses('hasProtection', 'có lẽ')).toThrow(RangeError);
    expect(refuses('hasProtection', 1)).toThrow(RangeError);
    expect(refuses('occupation', '   ')).toThrow(RangeError);
    expect(refuses('occupation', true)).toThrow(RangeError);
  });

  it('keeps a birth year and a gender to what the profile writes (D2, NER6-A5)', () => {
    expect([1900, '2100'].map((year) => normalizeKycValue('birthYear', year))).toEqual([
      1900, 2100,
    ]);
    expect(normalizeKycValue('gender', ' Nữ ')).toBe('Nữ');
    for (const year of [1899, 2101, 999999]) expect(refuses('birthYear', year)).toThrow(RangeError);
    expect(refuses('gender', 'Khác')).toThrow(RangeError);
  });

  // G-10, review of PR 1871: the profile writes the label of the language of the moment.
  it('takes the gender label of either language, and only those', () => {
    expect(GENDER_LABELS).toEqual({
      MALE: { vi: 'Nam', en: 'Male' },
      FEMALE: { vi: 'Nữ', en: 'Female' },
    });
    const labels = Object.values(GENDER_LABELS).flatMap((label) => Object.values(label));
    expect(labels.map((label) => normalizeKycValue('gender', ` ${label} `))).toEqual(labels);
    expect(refuses('gender', 'female')).toThrow(RangeError);
  });

  it('refuses a NUL, as stored text does', () => {
    expect(refuses('occupation', 'A\u0000B')).toThrow(RangeError);
    expect(refuses('childrenCount', '1\u0000')).toThrow(RangeError);
  });
});

describe('kycValueKey', () => {
  it('reads a gender by its meaning in any language, every other value as it is (G-10)', () => {
    expect(kycValueKey('gender', 'Nữ')).toBe(kycValueKey('gender', 'Female'));
    expect(kycValueKey('gender', 'Nam')).toBe(kycValueKey('gender', 'Male'));
    expect(kycValueKey('gender', 'Nam')).not.toBe(kycValueKey('gender', 'Female'));
    expect(kycValueKey('residence', 'Female')).toBe('Female');
    expect(kycValueKey('birthYear', 1984)).toBe(1984);
    expect(kycValueKey('hasProtection', false)).toBe(false);
  });
});

describe('kycFieldType', () => {
  it('gives the type of value each trường holds, the one normalizeKycValue keeps (CL-F4)', () => {
    const typed = Object.keys(KYC_FIELDS).filter(
      (field) => kycFieldType(field as KycField) !== 'text',
    );
    expect(
      Object.fromEntries(typed.map((field) => [field, kycFieldType(field as KycField)])),
    ).toEqual({
      birthYear: 'integer',
      childrenCount: 'integer',
      hasProtection: 'boolean',
    });
    expect(normalizeKycValue('childrenCount', '2')).toBe(2);
    expect(normalizeKycValue('hasProtection', 'true')).toBe(true);
    expect(normalizeKycValue('occupation', '2')).toBe('2');
  });
});
