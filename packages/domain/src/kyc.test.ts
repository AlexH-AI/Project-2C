import { describe, expect, it } from 'vitest';
import { KYC_GOLDEN_PROFILES } from './golden/kyc.fixture';
import * as kyc from './kyc';
import {
  addNote,
  confirmFact,
  currentFacts,
  isMaterialChange,
  kycHash,
  markConflict,
  nextKycVersion,
  resolveConflict,
} from './kyc';
import type { KycProfile, KycVersion } from './kyc';
import { calendarDate } from './period';

const DAY = calendarDate(2025, 12, 1);
const LATER = calendarDate(2026, 1, 5);

/** A version, here never null, with the profile it was recorded for. */
const recorded = (version: KycVersion | null, profile: KycProfile) => ({
  version: version!,
  profile,
});

const note = (id: string, text = 'Gặp KH tại văn phòng') => ({ id, text, createdDate: DAY });

const EMPTY_PROFILE: KycProfile = { notes: [], facts: [] };

const withNotes = (...ids: string[]): KycProfile =>
  ids.reduce((profile, id) => addNote(profile, note(id)), EMPTY_PROFILE);

const statusOf = (profile: KycProfile, id: string) =>
  profile.facts.find((fact) => fact.id === id)?.status;

describe('KYC notes', () => {
  it('appends a note without touching the notes already there', () => {
    const before = withNotes('n1');
    const after = addNote(before, note('n2'));
    expect(before.notes.map((n) => n.id)).toEqual(['n1']);
    expect(after.notes.map((n) => n.id)).toEqual(['n1', 'n2']);
    expect(after.notes[0]).toBe(before.notes[0]);
  });

  it('refuses a second note with the same id', () => {
    expect(() => addNote(withNotes('n1'), note('n1', 'Khác'))).toThrow(/n1/);
  });

  it('offers no way to edit or delete a note', () => {
    const noteOperations = Object.keys(kyc).filter((name) => /note/i.test(name));
    expect(noteOperations).toEqual(['addNote']);
  });
});

describe('KYC facts', () => {
  it('rejects a fact whose source note does not exist', () => {
    expect(() =>
      confirmFact(withNotes('n1'), {
        id: 'f1',
        field: 'birthYear',
        value: 1972,
        noteId: 'missing',
        confirmedDate: DAY,
      }),
    ).toThrow(/missing/);
  });

  it('rejects a second fact with the same id', () => {
    const profile = confirmFact(withNotes('n1'), {
      id: 'f1',
      field: 'birthYear',
      value: 1972,
      noteId: 'n1',
      confirmedDate: DAY,
    });
    expect(() =>
      confirmFact(profile, {
        id: 'f1',
        field: 'gender',
        value: 'Nam',
        noteId: 'n1',
        confirmedDate: DAY,
      }),
    ).toThrow(/f1/);
  });

  it('files a confirmed fact under its trường’s hạng mục, as active', () => {
    const profile = confirmFact(withNotes('n1'), {
      id: 'f1',
      field: 'childrenCount',
      value: 0,
      noteId: 'n1',
      confirmedDate: DAY,
    });
    expect(profile.facts).toEqual([
      {
        id: 'f1',
        category: 'FAMILY',
        field: 'childrenCount',
        value: 0,
        noteId: 'n1',
        confirmedDate: DAY,
        status: 'active',
      },
    ]);
  });

  it('supersedes the active fact on the same trường and leaves other trường alone', () => {
    const base = { noteId: 'n1', confirmedDate: DAY };
    let profile = withNotes('n1', 'n2');
    profile = confirmFact(profile, { ...base, id: 'f1', field: 'totalAssets', value: '100 tỷ' });
    profile = confirmFact(profile, { ...base, id: 'f2', field: 'birthYear', value: 1972 });
    const before = profile;
    profile = confirmFact(profile, {
      id: 'f3',
      field: 'totalAssets',
      value: 'Trên 200 tỷ',
      noteId: 'n2',
      confirmedDate: LATER,
    });
    expect(statusOf(profile, 'f1')).toBe('superseded');
    expect(statusOf(profile, 'f2')).toBe('active');
    expect(statusOf(profile, 'f3')).toBe('active');
    expect(statusOf(before, 'f1')).toBe('active');
  });
});

describe('KYC conflicts', () => {
  const twoBirthYears = () => {
    const profile = confirmFact(withNotes('n1', 'n2'), {
      id: 'f1',
      field: 'birthYear',
      value: 1972,
      noteId: 'n1',
      confirmedDate: DAY,
    });
    return markConflict(profile, {
      id: 'f2',
      field: 'birthYear',
      value: 1974,
      noteId: 'n2',
      confirmedDate: LATER,
    });
  };

  it('keeps both disagreeing facts in conflict', () => {
    const profile = twoBirthYears();
    expect(statusOf(profile, 'f1')).toBe('conflict');
    expect(statusOf(profile, 'f2')).toBe('conflict');
  });

  it('adds a further disagreeing value to the conflict', () => {
    const profile = markConflict(twoBirthYears(), {
      id: 'f3',
      field: 'birthYear',
      value: 1973,
      noteId: 'n1',
      confirmedDate: LATER,
    });
    expect(profile.facts.map((fact) => fact.status)).toEqual(['conflict', 'conflict', 'conflict']);
  });

  it('leaves superseded facts and other trường alone when marking a conflict', () => {
    const fact = { noteId: 'n1', confirmedDate: DAY } as const;
    let profile = withNotes('n1');
    profile = confirmFact(profile, { ...fact, id: 'f1', field: 'birthYear', value: 1970 });
    profile = confirmFact(profile, { ...fact, id: 'f2', field: 'gender', value: 'Nam' });
    profile = confirmFact(profile, { ...fact, id: 'f3', field: 'birthYear', value: 1972 });
    profile = markConflict(profile, { ...fact, id: 'f4', field: 'birthYear', value: 1974 });
    expect(profile.facts.map((f) => [f.id, f.status])).toEqual([
      ['f1', 'superseded'],
      ['f2', 'active'],
      ['f3', 'conflict'],
      ['f4', 'conflict'],
    ]);
  });

  it('reads the current facts of a trường: the facts in conflict, not the superseded one', () => {
    const fact = { noteId: 'n1', confirmedDate: DAY } as const;
    let profile = withNotes('n1');
    profile = confirmFact(profile, { ...fact, id: 'f1', field: 'birthYear', value: 1970 });
    profile = confirmFact(profile, { ...fact, id: 'f2', field: 'gender', value: 'Nam' });
    expect(currentFacts(profile, 'birthYear').map((f) => f.id)).toEqual(['f1']);
    profile = confirmFact(profile, { ...fact, id: 'f3', field: 'birthYear', value: 1972 });
    profile = markConflict(profile, { ...fact, id: 'f4', field: 'birthYear', value: 1974 });
    expect(currentFacts(profile, 'birthYear').map((f) => f.id)).toEqual(['f3', 'f4']);
    expect(currentFacts(profile, 'childrenCount')).toEqual([]);
  });

  it('refuses a conflict with nothing to disagree with, or with an equal value', () => {
    const fact = { id: 'f9', noteId: 'n1', confirmedDate: DAY } as const;
    expect(() => markConflict(withNotes('n1'), { ...fact, field: 'gender', value: 'Nữ' })).toThrow(
      /gender/,
    );
    expect(() =>
      markConflict(twoBirthYears(), { ...fact, field: 'birthYear', value: 1974 }),
    ).toThrow(/birthYear/);
  });

  // G-10: a gender is the same value in either language, as the profile writes it.
  it('compares a gender by its meaning: "Female" agrees with "Nữ"', () => {
    const fact = { noteId: 'n1', confirmedDate: DAY } as const;
    const nu = confirmFact(withNotes('n1'), { ...fact, id: 'f1', field: 'gender', value: 'Nữ' });
    expect(() => markConflict(nu, { ...fact, id: 'f2', field: 'gender', value: 'Female' })).toThrow(
      /gender/,
    );
    const male = markConflict(nu, { ...fact, id: 'f2', field: 'gender', value: 'Male' });
    expect(male.facts.map((f) => f.status)).toEqual(['conflict', 'conflict']);
  });

  it('keeps the conflict until it is resolved, then keeps the chosen fact', () => {
    const withGender = confirmFact(twoBirthYears(), {
      id: 'f3',
      field: 'gender',
      value: 'Nam',
      noteId: 'n1',
      confirmedDate: DAY,
    });
    const profile = resolveConflict(withGender, 'f2');
    expect(statusOf(profile, 'f1')).toBe('superseded');
    expect(statusOf(profile, 'f2')).toBe('active');
    expect(statusOf(profile, 'f3')).toBe('active');
  });

  it('resolves a conflict with a newly confirmed value too', () => {
    const profile = confirmFact(twoBirthYears(), {
      id: 'f3',
      field: 'birthYear',
      value: 1973,
      noteId: 'n1',
      confirmedDate: LATER,
    });
    expect(profile.facts.map((fact) => fact.status)).toEqual([
      'superseded',
      'superseded',
      'active',
    ]);
  });

  it('refuses to resolve on a fact that is not in conflict', () => {
    const profile = confirmFact(withNotes('n1'), {
      id: 'f1',
      field: 'gender',
      value: 'Nam',
      noteId: 'n1',
      confirmedDate: DAY,
    });
    expect(() => resolveConflict(profile, 'f1')).toThrow(/f1/);
    expect(() => resolveConflict(profile, 'nope')).toThrow(/nope/);
  });
});

describe('KYC versions', () => {
  const profileOf = (
    facts: [id: string, field: 'birthYear' | 'gender', value: string | number][],
  ) =>
    facts.reduce(
      (profile, [id, field, value]) =>
        confirmFact(profile, { id, field, value, noteId: 'n1', confirmedDate: DAY }),
      withNotes('n1'),
    );

  it('hashes the active facts regardless of their order', () => {
    const a = profileOf([
      ['f1', 'birthYear', 1972],
      ['f2', 'gender', 'Nam'],
    ]);
    const b = profileOf([
      ['f2', 'gender', 'Nam'],
      ['f1', 'birthYear', 1972],
    ]);
    expect(kycHash(a)).toBe(kycHash(b));
  });

  it('changes the hash when one value changes, including its type', () => {
    const base = kycHash(profileOf([['f1', 'birthYear', 1972]]));
    expect(kycHash(profileOf([['f1', 'birthYear', 1974]]))).not.toBe(base);
    expect(kycHash(profileOf([['f1', 'birthYear', '1972']]))).not.toBe(base);
  });

  it('changes the hash when a value joins a conflict, though no fact is active', () => {
    const conflict = markConflict(profileOf([['f1', 'birthYear', 1972]]), {
      id: 'f2',
      field: 'birthYear',
      value: 1974,
      noteId: 'n1',
      confirmedDate: DAY,
    });
    const wider = markConflict(conflict, {
      id: 'f3',
      field: 'birthYear',
      value: 1973,
      noteId: 'n1',
      confirmedDate: LATER,
    });
    expect(kycHash(wider)).not.toBe(kycHash(conflict));
  });

  // The hash is stored in kyc_versions and in every backup file, then compared at each later KYC
  // change: computing it another way changes the file format (DR6-59).
  it.each([
    ['K10', '150004cacdd0f0'],
    ['K14', '002c4621be503a'],
  ])('keeps the stored hash of golden profile %s', (id, hash) => {
    const golden = KYC_GOLDEN_PROFILES.find((profile) => profile.id === id)!;
    expect(kycHash({ notes: [], facts: [...golden.facts] })).toBe(hash);
  });

  // G-10: no words of its own; the app writes "Cập nhật KYC {date}" in the language of the moment.
  it('creates the first version, dated', () => {
    const profile = profileOf([['f1', 'birthYear', 1972]]);
    expect(nextKycVersion(null, profile, DAY, false)).toEqual({
      hash: kycHash(profile),
      date: DAY,
      material: true,
    });
  });

  it('creates no new version when the facts did not change', () => {
    const profile = profileOf([['f1', 'birthYear', 1972]]);
    const first = recorded(nextKycVersion(null, profile, DAY, false), profile);
    expect(nextKycVersion(first, addNote(profile, note('n2')), LATER, true)).toBeNull();
    const changed = confirmFact(profile, {
      id: 'f2',
      field: 'birthYear',
      value: 1974,
      noteId: 'n1',
      confirmedDate: LATER,
    });
    expect(nextKycVersion(first, changed, LATER, false)?.date).toEqual(LATER);
  });
});

describe('KYC material flag', () => {
  type Field = 'birthYear' | 'childrenCount' | 'gender' | 'riskProfile';
  const input = (id: string, field: Field, value: string | number) =>
    ({ id, field, value, noteId: 'n1', confirmedDate: DAY }) as const;
  const confirmAll = (profile: KycProfile, facts: [string, Field, string | number][]) =>
    facts.reduce((acc, [id, field, value]) => confirmFact(acc, input(id, field, value)), profile);

  const base = confirmAll(withNotes('n1'), [
    ['f1', 'birthYear', 1972],
    ['f2', 'gender', 'Nam'],
  ]);
  const baseVersion = nextKycVersion(null, base, DAY, false);
  const next = (after: KycProfile, manualMaterial = false) =>
    nextKycVersion(recorded(baseVersion, base), after, LATER, manualMaterial);

  it('always flags the first version, even with only non-core trường', () => {
    const genderOnly = confirmAll(withNotes('n1'), [['f1', 'gender', 'Nữ']]);
    expect(isMaterialChange(null, genderOnly)).toBe(true);
    expect(nextKycVersion(null, genderOnly, DAY, false)?.material).toBe(true);
  });

  it('flags a changed core value', () => {
    const after = confirmAll(base, [['f3', 'birthYear', 1974]]);
    expect(next(after)?.material).toBe(true);
  });

  it('flags an added core trường', () => {
    const after = confirmAll(base, [['f3', 'childrenCount', 2]]);
    expect(next(after)?.material).toBe(true);
  });

  it('flags a removed core trường', () => {
    const genderOnly = confirmAll(withNotes('n1'), [['f2', 'gender', 'Nam']]);
    expect(isMaterialChange(base, genderOnly)).toBe(true);
  });

  it('does not flag a change on non-core trường only', () => {
    const after = confirmAll(base, [['f3', 'gender', 'Nữ']]);
    expect(next(after)?.material).toBe(false);
  });

  it('lets the RM switch the flag on for a non-core change', () => {
    const after = confirmAll(base, [['f3', 'gender', 'Nữ']]);
    expect(next(after, true)?.material).toBe(true);
  });

  it('keeps the flag on when the rule sets it, whatever the RM chose', () => {
    const after = confirmAll(base, [['f3', 'birthYear', 1974]]);
    expect(next(after, false)?.material).toBe(true);
  });

  it('flags a core trường entering, widening and leaving a conflict', () => {
    const entered = markConflict(base, input('f3', 'birthYear', 1974));
    const widened = markConflict(entered, input('f4', 'birthYear', 1973));
    const resolved = resolveConflict(widened, 'f4');
    expect(nextKycVersion(recorded(baseVersion, base), entered, LATER, false)?.material).toBe(true);
    const enteredVersion = nextKycVersion(recorded(baseVersion, base), entered, LATER, false);
    const widenedVersion = nextKycVersion(recorded(enteredVersion, entered), widened, LATER, false);
    expect(widenedVersion?.material).toBe(true);
    expect(
      nextKycVersion(recorded(widenedVersion, widened), resolved, LATER, false)?.material,
    ).toBe(true);
  });

  it('does not flag a conflict on non-core trường only', () => {
    const withRisk = confirmAll(base, [['f3', 'riskProfile', 'Thận trọng']]);
    const conflict = markConflict(withRisk, input('f4', 'riskProfile', 'Cân bằng'));
    expect(isMaterialChange(withRisk, conflict)).toBe(false);
  });

  it('does not flag, nor version, a core value confirmed again unchanged', () => {
    const after = confirmAll(base, [['f3', 'birthYear', 1972]]);
    expect(isMaterialChange(base, after)).toBe(false);
    expect(next(after, true)).toBeNull();
  });

  it('compares core facts regardless of their order', () => {
    const a = markConflict(base, input('f3', 'birthYear', 1974));
    const b = { ...a, facts: [...a.facts].reverse() };
    expect(isMaterialChange(a, b)).toBe(false);
  });
});
