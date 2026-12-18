import { evaluateKycGate, LANGUAGES } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  changeStageManually,
  createCustomer,
  listStageTransitions,
  previewCustomerProfile,
  softDeleteCustomer,
  updateCustomerProfile,
} from './customers';
import { openDatabase } from './database';
import * as db from './index';
import {
  addKycNote,
  confirmKycFact,
  getKycProfile,
  listKycRecordingOrder,
  listKycVersionFacts,
  listKycVersions,
  markKycConflict,
  profileFactValue,
  recordKycNote,
  resolveKycConflict,
} from './kyc';
import { GENDERS } from './schema';
import { createPerson, createTeam } from './team';
import { codeOf, d, setup } from './test-support';

async function withCustomer(
  profile: { birthDate?: { year: number }; gender?: 'MALE' | 'FEMALE' } = {},
  language: 'vi' | 'en' = 'vi',
) {
  const ctx = await setup();
  const customer = createCustomer(
    ctx.db,
    {
      name: 'Lan',
      rmId: ctx.rm.id,
      stage: 'N4',
      date: d(1, 9, 2026),
      ...profile,
    },
    language,
  );
  ctx.persist.mockClear();
  const note = addKycNote(ctx.db, customer.id, { text: 'Gặp lần đầu', date: d(2, 9, 2026) });
  return { ...ctx, customer, note };
}

/** A customer with a birth year and a note with one fact, every record saved at one instant. */
async function atOneInstant() {
  const database = await openDatabase();
  // In place of the database clock, which never gives one instant twice (DR6-178).
  database.now = () => new Date(Date.UTC(2026, 8, 26, 11));
  const team = createTeam(database, { name: 'Sao Mai' });
  const rm = createPerson(database, { name: 'An', role: 'RM', teamId: team.id });
  const customer = createCustomer(database, {
    name: 'Lan',
    rmId: rm.id,
    stage: 'N4',
    date: d(1, 9),
    birthDate: { year: 1984 },
  });
  recordKycNote(database, customer.id, {
    text: 'Bác sĩ',
    date: d(2, 9),
    facts: [{ field: 'occupation', value: 'Bác sĩ' }],
  });
  return { database, customer };
}

const current = (facts: readonly { field: string; value: unknown; status: string }[]) =>
  facts.filter((f) => f.status !== 'superseded').map((f) => [f.field, f.value, f.status]);

describe('KYC notes', () => {
  it('appends notes from the RM in recording order', async () => {
    const { db: database, customer, note, persist } = await withCustomer();

    const second = addKycNote(database, customer.id, {
      text: ' Con thứ hai ',
      date: d(1, 9, 2026),
    });

    expect(note).toEqual({
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      text: 'Gặp lần đầu',
      createdDate: d(2, 9, 2026),
      source: 'RM',
    });
    expect(second.text).toBe('Con thứ hai');
    expect(getKycProfile(database, customer.id).notes).toEqual([note, second]);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it('refuses an empty note and an unknown or deleted customer', async () => {
    const { db: database, customer } = await withCustomer();

    expect(codeOf(() => addKycNote(database, customer.id, { text: '  ', date: d(1, 9) }))).toBe(
      'KYC_NOTE_EMPTY',
    );
    expect(codeOf(() => addKycNote(database, 'nobody', { text: 'x', date: d(1, 9) }))).toBe(
      'CUSTOMER_NOT_FOUND',
    );
    softDeleteCustomer(database, customer.id);
    expect(codeOf(() => getKycProfile(database, customer.id))).toBe('CUSTOMER_NOT_FOUND');
  });

  it('can never be edited or deleted, not even with raw SQL', async () => {
    const { db: database, customer, note } = await withCustomer();
    confirmKycFact(database, customer.id, {
      field: 'occupation',
      value: 'Bác sĩ',
      noteId: note.id,
      date: d(3, 9, 2026),
    });

    expect(
      Object.keys(db)
        .filter((name) => /Kyc/.test(name))
        .sort(),
    ).toEqual([
      'confirmKycFact',
      'getKycProfile',
      'listKycRecordingOrder',
      'listKycVersionFacts',
      'listKycVersions',
      'markKycConflict',
      'normalizeKycValue',
      'recordKycNote',
      'resolveKycConflict',
    ]);
    const run = (sql: string) => () => database.sqlite.run(sql);
    expect(run("UPDATE kyc_notes SET text = 'sửa'")).toThrow(/append-only/);
    expect(run('DELETE FROM kyc_notes')).toThrow(/append-only/);
    // A fact is never deleted and only its status changes.
    expect(run('UPDATE kyc_facts SET value_json = \'"Luật sư"\'')).toThrow(/append-only/);
    expect(run('DELETE FROM kyc_facts')).toThrow(/append-only/);
    expect(run("UPDATE kyc_facts SET status = 'superseded', updated_at = 'x'")).not.toThrow();
  });
});

describe('KYC facts', () => {
  it('confirms a fact from a note and supersedes the previous value of its trường', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { field: 'maritalStatus', noteId: note.id, date: d(3, 9, 2026) } as const;

    const first = confirmKycFact(database, customer.id, { ...input, value: 'Độc thân' });
    const second = confirmKycFact(database, customer.id, { ...input, value: 'Đã kết hôn' });

    expect(first.fact).toEqual({
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      category: 'FAMILY',
      field: 'maritalStatus',
      value: 'Độc thân',
      noteId: note.id,
      confirmedDate: d(3, 9, 2026),
      status: 'active',
    });
    // Read back with its seq by customer, which names it F{seq} for the AI (spec Phase 5 §6.1).
    expect(getKycProfile(database, customer.id).facts).toEqual([
      { ...first.fact, status: 'superseded', seq: 1 },
      { ...second.fact, seq: 2 },
    ]);
  });

  it('takes the latest fact by recording order, not by confirmed date', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { field: 'occupation', noteId: note.id } as const;

    confirmKycFact(database, customer.id, { ...input, value: 'Bác sĩ', date: d(20, 9, 2026) });
    confirmKycFact(database, customer.id, { ...input, value: 'Giám đốc', date: d(5, 9, 2026) });

    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['occupation', 'Giám đốc', 'active'],
    ]);
  });

  it('normalises the value to the type of its trường before comparing', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { noteId: note.id, date: d(3, 9, 2026) };

    confirmKycFact(database, customer.id, { ...input, field: 'childrenCount', value: ' 2 ' });
    confirmKycFact(database, customer.id, { ...input, field: 'hasProtection', value: true });
    confirmKycFact(database, customer.id, { ...input, field: 'hasProtection', value: 'false' });
    confirmKycFact(database, customer.id, { ...input, field: 'residence', value: '  Hà Nội ' });
    confirmKycFact(database, customer.id, { ...input, field: 'annualIncome', value: 12 });

    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['childrenCount', 2, 'active'],
      ['hasProtection', false, 'active'],
      ['residence', 'Hà Nội', 'active'],
      ['annualIncome', '12', 'active'],
    ]);
    const same = { ...input, field: 'childrenCount', value: 2 } as const;
    expect(codeOf(() => markKycConflict(database, customer.id, same))).toBe('KYC_NO_CONFLICT');
  });

  it('refuses a value of the wrong type, an unknown trường and a note of another customer', async () => {
    const { db: database, customer, rm, note } = await withCustomer();
    const other = createCustomer(database, {
      name: 'Mai',
      rmId: rm.id,
      stage: 'N4',
      date: d(1, 9),
    });
    const otherNote = addKycNote(database, other.id, { text: 'x', date: d(1, 9) });
    const confirm = (field: string, value: string | number | boolean, noteId = note.id) =>
      codeOf(() =>
        confirmKycFact(database, customer.id, {
          field: field as 'occupation',
          value,
          noteId,
          date: d(3, 9, 2026),
        }),
      );

    expect(confirm('childrenCount', 'hai')).toBe('INVALID_KYC_VALUE');
    expect(confirm('childrenCount', 1.5)).toBe('INVALID_KYC_VALUE');
    expect(confirm('childrenCount', -1)).toBe('INVALID_KYC_VALUE');
    // CL3-A17: a number trường takes digits only, not text that Number() would read.
    for (const text of ['2.0', '1e1', '0x10', '+2']) {
      expect(confirm('childrenCount', text)).toBe('INVALID_KYC_VALUE');
    }
    expect(confirm('hasProtection', 'có lẽ')).toBe('INVALID_KYC_VALUE');
    expect(confirm('hasProtection', 1)).toBe('INVALID_KYC_VALUE');
    expect(confirm('occupation', '   ')).toBe('INVALID_KYC_VALUE');
    expect(confirm('occupation', true)).toBe('INVALID_KYC_VALUE');
    expect(confirm('shoeSize', '42')).toBe('INVALID_KYC_FIELD');
    expect(confirm('toString', '42')).toBe('INVALID_KYC_FIELD');
    expect(confirm('occupation', 'Bác sĩ', otherNote.id)).toBe('KYC_NOTE_NOT_FOUND');
    expect(getKycProfile(database, customer.id).facts).toEqual([]);
  });

  it('marks a disagreeing value as a conflict and resolves it by choosing one fact', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { field: 'riskProfile', noteId: note.id, date: d(3, 9, 2026) } as const;
    const first = confirmKycFact(database, customer.id, { ...input, value: 'Thận trọng' });

    const second = markKycConflict(database, customer.id, { ...input, value: 'Cân bằng' });

    expect(second.fact.status).toBe('conflict');
    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['riskProfile', 'Thận trọng', 'conflict'],
      ['riskProfile', 'Cân bằng', 'conflict'],
    ]);

    const resolved = resolveKycConflict(database, customer.id, {
      factId: first.fact.id,
      date: d(4, 9, 2026),
    });

    expect(resolved.fact).toEqual({ ...first.fact, status: 'active' });
    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['riskProfile', 'Thận trọng', 'active'],
    ]);
  });

  it('refuses a conflict with nothing to disagree with, and resolving a fact not in conflict', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { field: 'riskProfile', noteId: note.id, date: d(3, 9, 2026) } as const;

    expect(codeOf(() => markKycConflict(database, customer.id, { ...input, value: 'A' }))).toBe(
      'KYC_NO_CONFLICT',
    );
    const { fact } = confirmKycFact(database, customer.id, { ...input, value: 'A' });
    const resolve = (factId: string) => () =>
      resolveKycConflict(database, customer.id, { factId, date: d(4, 9, 2026) });
    expect(codeOf(resolve(fact.id))).toBe('KYC_NOT_IN_CONFLICT');
    expect(codeOf(resolve('missing'))).toBe('KYC_FACT_NOT_FOUND');
  });

  it('writes nothing when a command fails', async () => {
    const { db: database, customer, note, persist } = await withCustomer();
    persist.mockClear();

    codeOf(() =>
      confirmKycFact(database, customer.id, {
        field: 'childrenCount',
        value: 'hai',
        noteId: note.id,
        date: d(3, 9, 2026),
      }),
    );

    expect(persist).not.toHaveBeenCalled();
    expect(listKycVersions(database, customer.id)).toEqual([]);
  });
});

describe('birth year and gender come from the customer profile (D2)', () => {
  it('records a SYSTEM note and facts when the customer is created with them', async () => {
    const { db: database, customer } = await withCustomer({
      birthDate: { year: 1972 },
      gender: 'MALE',
    });

    const profile = getKycProfile(database, customer.id);
    expect(profile.notes[0]).toEqual({
      id: expect.any(String),
      text: 'Hồ sơ KH: năm sinh 1972; giới tính Nam',
      createdDate: d(1, 9, 2026),
      source: 'SYSTEM',
    });
    expect(current(profile.facts)).toEqual([
      ['birthYear', 1972, 'active'],
      ['gender', 'Nam', 'active'],
    ]);
    expect(profile.facts.every((f) => f.noteId === profile.notes[0]!.id)).toBe(true);
    expect(listKycVersions(database, customer.id)).toEqual([
      expect.objectContaining({ date: d(1, 9, 2026), material: true }),
    ]);
  });

  it('refuses birthYear and gender confirmed by the RM', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { noteId: note.id, date: d(3, 9, 2026) };

    expect(
      codeOf(() =>
        confirmKycFact(database, customer.id, { ...input, field: 'birthYear', value: 1972 }),
      ),
    ).toBe('KYC_FIELD_FROM_PROFILE');
    expect(
      codeOf(() =>
        confirmKycFact(database, customer.id, { ...input, field: 'gender', value: 'Nữ' }),
      ),
    ).toBe('KYC_FIELD_FROM_PROFILE');
  });

  it('records a new SYSTEM fact when the birth date changes, as a material version', async () => {
    const { db: database, customer } = await withCustomer({ birthDate: { year: 1972 } });

    updateCustomerProfile(database, customer.id, { birthDate: d(12, 3, 1974) });

    const profile = getKycProfile(database, customer.id);
    expect(profile.notes.map((n) => [n.source, n.text])).toEqual([
      ['SYSTEM', 'Hồ sơ KH: năm sinh 1972'],
      ['RM', 'Gặp lần đầu'],
      ['SYSTEM', 'Hồ sơ KH: ngày sinh 12/03/1974'],
    ]);
    expect(profile.facts.map((f) => [f.field, f.value, f.status])).toEqual([
      ['birthYear', 1972, 'superseded'],
      ['birthYear', 1974, 'active'],
    ]);
    expect(listKycVersions(database, customer.id).map((v) => v.material)).toEqual([true, true]);
  });

  it('records a gender change as a version that is not material, and nothing for a name change', async () => {
    const { db: database, customer } = await withCustomer({ gender: 'MALE' });

    updateCustomerProfile(database, customer.id, { name: 'Lan Anh' });
    updateCustomerProfile(database, customer.id, { gender: 'FEMALE' });

    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['gender', 'Nữ', 'active'],
    ]);
    expect(getKycProfile(database, customer.id).notes).toHaveLength(3);
    expect(listKycVersions(database, customer.id).map((v) => v.material)).toEqual([true, false]);
  });

  it('refuses to clear a birth date or gender that the KYC profile already holds', async () => {
    const { db: database, customer } = await withCustomer({
      birthDate: { year: 1972 },
      gender: 'MALE',
    });

    expect(codeOf(() => updateCustomerProfile(database, customer.id, { birthDate: null }))).toBe(
      'KYC_PROFILE_FIELD_REQUIRED',
    );
    expect(codeOf(() => updateCustomerProfile(database, customer.id, { gender: null }))).toBe(
      'KYC_PROFILE_FIELD_REQUIRED',
    );
  });

  it('lets the RM flag a conflicting birth year, settled only by the profile value', async () => {
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1972 } });
    const system = getKycProfile(database, customer.id).facts[0]!;
    const input = { field: 'birthYear', noteId: note.id, date: d(3, 9, 2026) } as const;

    const flagged = markKycConflict(database, customer.id, { ...input, value: 1974 });

    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['birthYear', 1972, 'conflict'],
      ['birthYear', 1974, 'conflict'],
    ]);
    const resolve = (factId: string) => () =>
      resolveKycConflict(database, customer.id, { factId, date: d(4, 9, 2026) });
    expect(codeOf(resolve(flagged.fact.id))).toBe('KYC_FIELD_FROM_PROFILE');

    resolveKycConflict(database, customer.id, { factId: system.id, date: d(4, 9, 2026) });
    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['birthYear', 1972, 'active'],
    ]);
  });

  it('refuses a flagged birth year or gender the profile never writes (NER6-A5)', async () => {
    const profile = { birthDate: { year: 1972 }, gender: 'MALE' } as const;
    const { db: database, customer, note } = await withCustomer(profile);
    const at = { noteId: note.id, date: d(3, 9) };
    const flag = (field: 'birthYear' | 'gender') => (value: number | string) =>
      codeOf(() => markKycConflict(database, customer.id, { field, value, ...at }));

    expect([0, 1800, 2101, 999999, 1900, 2100].map(flag('birthYear'))).toEqual([
      ...Array(4).fill('INVALID_KYC_VALUE'),
      undefined,
      undefined,
    ]);
    expect(['Khác', 'Nữ'].map(flag('gender'))).toEqual(['INVALID_KYC_VALUE', undefined]);
    // The labels the profile writes, in every language, are those the trường holds.
    const labels = GENDERS.flatMap((gender) =>
      LANGUAGES.map((language) =>
        profileFactValue('gender', { birthDate: null, gender }, language)!,
      ),
    );
    expect(labels.map((label) => db.normalizeKycValue('gender', label))).toEqual(labels);
  });

  it('refuses a fact on a SYSTEM note: only the profile writes there (D2)', async () => {
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1972 } });
    const system = getKycProfile(database, customer.id).notes[0]!;
    const versions = listKycVersions(database, customer.id).length;
    const onSystem = { noteId: system.id, date: d(3, 9, 2026) };

    expect(
      codeOf(() =>
        markKycConflict(database, customer.id, { ...onSystem, field: 'birthYear', value: 1974 }),
      ),
    ).toBe('KYC_NOTE_FROM_PROFILE');
    expect(
      codeOf(() =>
        confirmKycFact(database, customer.id, {
          ...onSystem,
          field: 'occupation',
          value: 'Bác sĩ',
        }),
      ),
    ).toBe('KYC_NOTE_FROM_PROFILE');
    expect(getKycProfile(database, customer.id).facts).toHaveLength(1);
    expect(listKycVersions(database, customer.id)).toHaveLength(versions);

    // The same facts on the RM's note are recorded.
    const onNote = { noteId: note.id, date: d(3, 9, 2026) };
    markKycConflict(database, customer.id, { ...onNote, field: 'birthYear', value: 1974 });
    confirmKycFact(database, customer.id, { ...onNote, field: 'occupation', value: 'Bác sĩ' });
    expect(getKycProfile(database, customer.id).facts).toHaveLength(3);
  });

  it('refuses a profile fact in conflict whose value is no longer the profile’s (D2)', async () => {
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1972 } });
    const system = getKycProfile(database, customer.id).facts[0]!;
    const input = { field: 'birthYear', noteId: note.id, date: d(3, 9, 2026) } as const;
    markKycConflict(database, customer.id, { ...input, value: 1974 });
    // Only a hand-edited file leaves the profile on another year than its `SYSTEM` fact.
    database.sqlite.run("UPDATE customers SET birth_date = '1980' WHERE id = ?", [customer.id]);

    expect(
      codeOf(() =>
        resolveKycConflict(database, customer.id, { factId: system.id, date: d(4, 9, 2026) }),
      ),
    ).toBe('KYC_FIELD_FROM_PROFILE');
    expect(listKycVersions(database, customer.id)).toHaveLength(2);
  });

  // G-10: the note and the gender label in the language the app saves the profile in.
  it('writes the SYSTEM note and the gender in the language given, Vietnamese as before', async () => {
    const written = (language: 'vi' | 'en') => {
      const { db: database, rm } = ctx;
      const input = { name: 'Lan', rmId: rm.id, stage: 'N4', date: d(1, 9, 2026) } as const;
      const profile = { birthDate: { year: 1984 }, gender: 'FEMALE' } as const;
      const { id } = createCustomer(database, { ...input, ...profile }, language);
      const preview = previewCustomerProfile(database, id, { gender: 'MALE' }, language);
      updateCustomerProfile(database, id, { birthDate: d(22, 4, 1986), gender: 'MALE' }, language);
      const kyc = getKycProfile(database, id);
      return [preview?.note, kyc.notes.map((n) => n.text), current(kyc.facts)];
    };
    const ctx = await setup();

    expect(written('en')).toEqual([
      'Customer profile: gender Male',
      [
        'Customer profile: birth year 1984; gender Female',
        'Customer profile: date of birth 22/04/1986; gender Male',
      ],
      [
        ['birthYear', 1986, 'active'],
        ['gender', 'Male', 'active'],
      ],
    ]);
    expect(written('vi')).toEqual([
      'Hồ sơ KH: giới tính Nam',
      ['Hồ sơ KH: năm sinh 1984; giới tính Nữ', 'Hồ sơ KH: ngày sinh 22/04/1986; giới tính Nam'],
      [
        ['birthYear', 1986, 'active'],
        ['gender', 'Nam', 'active'],
      ],
    ]);
  });

  it('takes a gender written in Vietnamese as the same gender in English (G-10)', async () => {
    const { db: database, customer, note } = await withCustomer({ gender: 'FEMALE' });
    const kyc = () => getKycProfile(database, customer.id);
    const flag = { field: 'gender', noteId: note.id, date: d(3, 9, 2026) } as const;

    updateCustomerProfile(database, customer.id, { name: 'Lan Anh', gender: 'FEMALE' }, 'en');
    expect(codeOf(() => markKycConflict(database, customer.id, { ...flag, value: 'Female' }))).toBe(
      'KYC_NO_CONFLICT',
    );
    expect(kyc().notes).toHaveLength(2);
    expect(listKycVersions(database, customer.id)).toHaveLength(1);

    // Another gender is a change of the profile, as in Vietnamese.
    updateCustomerProfile(database, customer.id, { gender: 'MALE' }, 'en');
    expect(current(kyc().facts)).toEqual([['gender', 'Male', 'active']]);
    expect(listKycVersions(database, customer.id)).toHaveLength(2);
  });

  it('settles a gender conflict by the profile value written in English (G-10)', async () => {
    const { db: database, customer, note } = await withCustomer({ gender: 'FEMALE' }, 'en');
    const system = getKycProfile(database, customer.id).facts[0]!;
    const input = { field: 'gender', noteId: note.id, date: d(3, 9, 2026) } as const;
    const flagged = markKycConflict(database, customer.id, { ...input, value: 'Nam' });
    const resolve = (factId: string) => () =>
      resolveKycConflict(database, customer.id, { factId, date: d(4, 9, 2026) });

    expect(codeOf(resolve(flagged.fact.id))).toBe('KYC_FIELD_FROM_PROFILE');
    resolve(system.id)();
    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['gender', 'Female', 'active'],
    ]);
  });

  it('settles a birth year conflict when the profile birth date is corrected', async () => {
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1972 } });
    const input = { field: 'birthYear', noteId: note.id, date: d(3, 9, 2026) } as const;
    markKycConflict(database, customer.id, { ...input, value: 1974 });

    updateCustomerProfile(database, customer.id, { birthDate: { year: 1974 } });

    expect(current(getKycProfile(database, customer.id).facts)).toEqual([
      ['birthYear', 1974, 'active'],
    ]);
  });
});

describe('KYC versions', () => {
  it('records a version only when the facts in effect change', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { field: 'occupation', noteId: note.id, date: d(3, 9, 2026) } as const;

    confirmKycFact(database, customer.id, { ...input, value: 'Bác sĩ' });
    const again = confirmKycFact(database, customer.id, { ...input, value: 'Bác sĩ' });

    expect(again.version).toBeNull();
    expect(listKycVersions(database, customer.id)).toEqual([
      {
        id: expect.stringMatching(/^[0-9A-Z]{26}$/),
        hash: expect.any(String),
        date: d(3, 9, 2026),
        material: true,
        seq: 1,
      },
    ]);
  });

  it('gives each version its stored seq, gaps included, and records the next after the last (DR5-48)', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { field: 'occupation', noteId: note.id, date: d(3, 9, 2026) } as const;
    confirmKycFact(database, customer.id, { ...input, value: 'Bác sĩ' });
    confirmKycFact(database, customer.id, { ...input, value: 'Kỹ sư' });
    // A backup may number the versions with gaps: its rules only ask for unique positive seqs.
    database.sqlite.run('UPDATE kyc_versions SET seq = seq * 10');

    expect(listKycVersions(database, customer.id).map((v) => v.seq)).toEqual([10, 20]);
    const { version } = confirmKycFact(database, customer.id, { ...input, value: 'Giáo viên' });
    expect(version?.seq).toBe(21);
    expect(listKycVersions(database, customer.id).map((v) => v.seq)).toEqual([10, 20, 21]);
  });

  it('applies the material rule: core changes always, others only when switched on', async () => {
    const { db: database, customer, note } = await withCustomer();
    const input = { noteId: note.id, date: d(3, 9, 2026) };

    confirmKycFact(database, customer.id, { ...input, field: 'occupation', value: 'Bác sĩ' });
    const minor = confirmKycFact(database, customer.id, {
      ...input,
      field: 'residence',
      value: 'Huế',
    });
    const manual = confirmKycFact(database, customer.id, {
      ...input,
      field: 'riskProfile',
      value: 'Cân bằng',
      material: true,
    });
    const core = confirmKycFact(database, customer.id, {
      ...input,
      field: 'childrenCount',
      value: 1,
      material: false,
    });

    expect([minor, manual, core].map((c) => c.version?.material)).toEqual([false, true, true]);
  });
});

describe('the facts each KYC version recorded (T-297)', () => {
  it('ties each version to the facts its command saved, a conflict settled to none', async () => {
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1984 } });
    recordKycNote(database, customer.id, {
      text: 'Kết hôn, 2 con',
      date: d(3, 9),
      facts: [
        { field: 'maritalStatus', value: 'Đã kết hôn' },
        { field: 'childrenCount', value: 2 },
      ],
    });
    const input = { noteId: note.id, date: d(4, 9) };
    confirmKycFact(database, customer.id, { ...input, field: 'occupation', value: 'Bác sĩ' });
    // The same value again changes nothing in effect: no version, so in none.
    const again = confirmKycFact(database, customer.id, {
      ...input,
      field: 'occupation',
      value: 'Bác sĩ',
    });
    const { fact: other } = markKycConflict(database, customer.id, {
      ...input,
      field: 'childrenCount',
      value: 3,
    });
    resolveKycConflict(database, customer.id, { factId: other.id, date: d(5, 9) });

    const linked = listKycVersionFacts(database, customer.id);
    const seqs = new Map(getKycProfile(database, customer.id).facts.map((f) => [f.id, f.seq]));
    expect(again.version).toBeNull();
    expect(
      listKycVersions(database, customer.id).map((version) =>
        linked.get(version.id)!.map((id) => seqs.get(id)),
      ),
    ).toEqual([[1], [2, 3], [4], [6], []]);
  });

  it('ties none of the facts of versions saved at one instant: they cannot be told apart', async () => {
    const { database, customer } = await atOneInstant();

    const linked = listKycVersionFacts(database, customer.id);
    expect([...linked.values()]).toEqual([[], []]);
    expect([...linked.keys()]).toEqual(listKycVersions(database, customer.id).map((v) => v.id));
  });

  it('refuses a deleted customer, as the other reads do', async () => {
    const { db: database, customer } = await withCustomer();
    softDeleteCustomer(database, customer.id);
    expect(codeOf(() => listKycVersionFacts(database, customer.id))).toBe('CUSTOMER_NOT_FOUND');
  });
});

describe('the order the KYC notes and versions and the stage changes were saved in (review of PR 835)', () => {
  it('puts each note, version and stage change where it was saved (DR6-190)', async () => {
    // A SYSTEM note and v1 for the birth year, then the note of `withCustomer`, alone.
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1984 } });
    const saved = recordKycNote(database, customer.id, {
      text: 'Bác sĩ',
      date: d(3, 9),
      facts: [{ field: 'occupation', value: 'Bác sĩ' }],
    });
    const moved = changeStageManually(database, customer.id, { to: 'N3', date: d(3, 9) });
    // A fact of the first note confirmed later is a version of its own; then a note alone.
    const { version: confirmed } = confirmKycFact(database, customer.id, {
      field: 'childrenCount',
      value: 2,
      noteId: note.id,
      date: d(4, 9),
    });
    const last = addKycNote(database, customer.id, { text: 'Hẹn gặp lại', date: d(4, 9) });

    const [system] = getKycProfile(database, customer.id).notes;
    const [first] = listKycVersions(database, customer.id);
    const [created] = listStageTransitions(database, customer.id);
    expect(listKycRecordingOrder(database, customer.id)).toEqual([
      created!.id,
      system!.id,
      first!.id,
      note.id,
      saved.note.id,
      saved.version!.id,
      moved.id,
      confirmed!.id,
      last.id,
    ]);
  });

  it('puts the stage change, then the notes first at one instant, as the commands save them', async () => {
    const { database, customer } = await atOneInstant();

    expect(listKycRecordingOrder(database, customer.id)).toEqual([
      ...listStageTransitions(database, customer.id).map((t) => t.id),
      ...getKycProfile(database, customer.id).notes.map((n) => n.id),
      ...listKycVersions(database, customer.id).map((v) => v.id),
    ]);
  });

  it('refuses a deleted customer, as the other reads do', async () => {
    const { db: database, customer } = await withCustomer();
    softDeleteCustomer(database, customer.id);
    expect(codeOf(() => listKycRecordingOrder(database, customer.id))).toBe('CUSTOMER_NOT_FOUND');
  });
});

describe('a note with its facts, recorded at once (mockup 7a)', () => {
  it('saves the note and every fact as one version', async () => {
    const { db: database, customer, persist } = await withCustomer();
    confirmKycFact(database, customer.id, {
      field: 'riskProfile',
      value: 'Thận trọng',
      noteId: getKycProfile(database, customer.id).notes[0]!.id,
      date: d(3, 9, 2026),
    });
    persist.mockClear();

    const { note, version } = recordKycNote(database, customer.id, {
      text: ' Du học 2029 ',
      date: d(14, 9, 2026),
      facts: [
        { field: 'goalHorizon', value: '2029' },
        { field: 'childrenCount', value: ' 2 ' },
        { field: 'riskProfile', value: 'Cân bằng', conflict: true },
      ],
    });

    expect(note).toMatchObject({ text: 'Du học 2029', createdDate: d(14, 9, 2026), source: 'RM' });
    const profile = getKycProfile(database, customer.id);
    expect(current(profile.facts)).toEqual([
      ['riskProfile', 'Thận trọng', 'conflict'],
      ['goalHorizon', '2029', 'active'],
      ['childrenCount', 2, 'active'],
      ['riskProfile', 'Cân bằng', 'conflict'],
    ]);
    expect(profile.facts.slice(1).every((fact) => fact.noteId === note.id)).toBe(true);
    expect(version).toMatchObject({ date: d(14, 9, 2026), material: true });
    expect(listKycVersions(database, customer.id)).toHaveLength(2);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('records a note alone without a version, and a manual material switch', async () => {
    const { db: database, customer } = await withCustomer();

    const alone = recordKycNote(database, customer.id, {
      text: 'Hỏi thăm',
      date: d(3, 9),
      facts: [],
    });
    const minor = recordKycNote(database, customer.id, {
      text: 'Ở Huế',
      date: d(4, 9, 2026),
      facts: [{ field: 'residence', value: 'Huế' }],
    });
    const manual = recordKycNote(database, customer.id, {
      text: 'Chuyển ra Hà Nội',
      date: d(5, 9, 2026),
      facts: [{ field: 'residence', value: 'Hà Nội' }],
      material: true,
    });

    expect(alone.version).toBeNull();
    // The first version is always material (ADR-0008 7).
    expect([minor.version?.material, manual.version?.material]).toEqual([true, true]);
    const later = recordKycNote(database, customer.id, {
      text: 'Về Huế',
      date: d(6, 9, 2026),
      facts: [{ field: 'residence', value: 'Huế' }],
    });
    expect(later.version?.material).toBe(false);
  });

  it('writes nothing when one fact is refused', async () => {
    const { db: database, customer, persist } = await withCustomer();
    persist.mockClear();
    const record = (fact: { field: 'occupation'; value: string; conflict?: boolean }, text = 'x') =>
      codeOf(() =>
        recordKycNote(database, customer.id, {
          text,
          date: d(3, 9, 2026),
          facts: [{ field: 'residence', value: 'Huế' }, fact],
        }),
      );

    expect(record({ field: 'occupation', value: 'A' }, '  ')).toBe('KYC_NOTE_EMPTY');
    expect(record({ field: 'occupation', value: 'A', conflict: true })).toBe('KYC_NO_CONFLICT');
    expect(record({ field: 'occupation', value: ' ' })).toBe('INVALID_KYC_VALUE');
    expect(record({ field: 'birthYear' as 'occupation', value: '1984' })).toBe(
      'KYC_FIELD_FROM_PROFILE',
    );
    expect(record({ field: 'shoeSize' as 'occupation', value: '42' })).toBe('INVALID_KYC_FIELD');

    expect(persist).not.toHaveBeenCalled();
    expect(getKycProfile(database, customer.id).notes).toHaveLength(1);
    expect(listKycVersions(database, customer.id)).toEqual([]);
  });
});

// DR-42: a note, a fact and a version record what was already said, so none is dated after today
// (the test clock's 26/09/2026) — in the command, not only in the dialog.
describe('KYC dates are today at the latest', () => {
  it('refuses a note, a fact, a conflict or a resolution dated after today, writing nothing', async () => {
    const { db: database, customer, note, persist } = await withCustomer();
    const tomorrow = d(27, 9, 2026);
    const input = { field: 'riskProfile', noteId: note.id, value: 'A' } as const;
    const first = confirmKycFact(database, customer.id, { ...input, date: d(26, 9, 2026) });
    markKycConflict(database, customer.id, { ...input, value: 'B', date: d(26, 9, 2026) });
    const before = database.export();
    persist.mockClear();

    expect(codeOf(() => addKycNote(database, customer.id, { text: 'x', date: tomorrow }))).toBe(
      'DATE_IN_FUTURE',
    );
    const facts = [{ field: 'occupation', value: 'Bác sĩ' }] as const;
    expect(
      codeOf(() => recordKycNote(database, customer.id, { text: 'x', date: tomorrow, facts })),
    ).toBe('DATE_IN_FUTURE');
    expect(
      codeOf(() =>
        confirmKycFact(database, customer.id, { ...input, field: 'occupation', date: tomorrow }),
      ),
    ).toBe('DATE_IN_FUTURE');
    expect(
      codeOf(() =>
        markKycConflict(database, customer.id, { ...input, value: 'C', date: tomorrow }),
      ),
    ).toBe('DATE_IN_FUTURE');
    expect(
      codeOf(() =>
        resolveKycConflict(database, customer.id, { factId: first.fact.id, date: tomorrow }),
      ),
    ).toBe('DATE_IN_FUTURE');
    expect(database.export()).toEqual(before);
    expect(persist).not.toHaveBeenCalled();
  });
});

// DR-49: what the RM types is stored composed (NFC), as the names are.
describe('KYC text is stored composed', () => {
  it('composes the note and a text value typed decomposed (NFD), and refuses a NUL', async () => {
    const { db: database, customer } = await withCustomer();
    const { note } = recordKycNote(database, customer.id, {
      text: ' Làm ở Hà Nội '.normalize('NFD'),
      date: d(3, 9, 2026),
      facts: [{ field: 'occupation', value: 'Kỹ sư'.normalize('NFD') }],
    });

    expect(note.text).toBe('Làm ở Hà Nội');
    expect(current(getKycProfile(database, customer.id).facts)).toContainEqual([
      'occupation',
      'Kỹ sư',
      'active',
    ]);
    expect(
      codeOf(() => addKycNote(database, customer.id, { text: 'A\u0000B', date: d(3, 9, 2026) })),
    ).toBe('INVALID_TEXT');
  });

  it('refuses a fact value with a NUL as a text, not as a value the trường cannot hold', async () => {
    const { db: database, customer } = await withCustomer();
    const date = d(3, 9, 2026);
    const facts = [{ field: 'occupation', value: 'Kỹ\u0000sư' }] as const;
    expect(codeOf(() => recordKycNote(database, customer.id, { text: 'Gặp', date, facts }))).toBe(
      'INVALID_TEXT',
    );
    const note = addKycNote(database, customer.id, { text: 'Gặp', date });
    expect(
      codeOf(() => confirmKycFact(database, customer.id, { ...facts[0], noteId: note.id, date })),
    ).toBe('INVALID_TEXT');
  });

  // Review #640: checked as stored text first, then by the rules of the trường.
  it('normalizes a value the database can store, and refuses one it cannot as a text', () => {
    for (const value of ['Kỹ\u0000sư', 'A\uD800', '\uDC00B', '\u200B\uD800']) {
      expect(codeOf(() => db.normalizeKycValue('occupation', value))).toBe('INVALID_TEXT');
    }
    expect(codeOf(() => db.normalizeKycValue('childrenCount', '2\u0000'))).toBe('INVALID_TEXT');
    expect(codeOf(() => db.normalizeKycValue('occupation', '\u200B'))).toBe('INVALID_KYC_VALUE');
    expect(db.normalizeKycValue('occupation', ' Bác\tsĩ ')).toBe('Bác sĩ');
  });
});

// DR6-49: a value or a note with nothing to see says nothing; white space reads as shown on screen.
describe('KYC text is stored as the screens show it', () => {
  it('refuses a value of invisible characters only: no fact, no version, the gate unchanged', async () => {
    const { db: database, customer, note, persist } = await withCustomer();
    const date = d(3, 9, 2026);
    const gate = () => evaluateKycGate(getKycProfile(database, customer.id).facts);
    const before = { export: database.export(), gate: gate() };
    persist.mockClear();

    for (const value of ['​', '⁠ ', '​​​']) {
      const facts = [{ field: 'riskProfile', value }] as const;
      expect(codeOf(() => recordKycNote(database, customer.id, { text: 'Gặp', date, facts }))).toBe(
        'INVALID_KYC_VALUE',
      );
      const command = { field: 'mainConcern', value, noteId: note.id, date } as const;
      expect(codeOf(() => confirmKycFact(database, customer.id, command))).toBe(
        'INVALID_KYC_VALUE',
      );
    }
    expect(gate()).toEqual(before.gate);
    expect(database.export()).toEqual(before.export);
    expect(listKycVersions(database, customer.id)).toEqual([]);
    expect(persist).not.toHaveBeenCalled();
  });

  // DR6-72: one hạng mục short of PAIN_POINT_ANALYSIS, a value the screens show as nothing (the
  // Hangul filler, blank Braille, a variation selector, U+0085) does not reach it.
  it('refuses a value of the other invisible characters, the gate one hạng mục short unchanged', async () => {
    const { db: database, customer, note } = await withCustomer({ birthDate: { year: 1984 } });
    const date = d(3, 9, 2026);
    recordKycNote(database, customer.id, {
      text: 'Gặp lần hai',
      date,
      facts: [
        { field: 'maritalStatus', value: 'Đã kết hôn' },
        { field: 'childrenCount', value: 2 },
        { field: 'occupation', value: 'Bác sĩ' },
        { field: 'totalAssets', value: '5 tỷ' },
        { field: 'primaryGoal', value: 'Học phí cho con' },
      ],
    });
    const gate = () => evaluateKycGate(getKycProfile(database, customer.id).facts).state;
    const concern = (value: string) =>
      confirmKycFact(database, customer.id, { field: 'mainConcern', value, noteId: note.id, date });
    expect(gate()).toBe('PROFILE_DISCOVERY');

    // DR6-111 (Q2 a): control characters alone too.
    for (const value of ['\u{3164}', '\u{2800}\u{2800}', '\u{FE0F}\u{85}', '\u{7}\u{9F}']) {
      expect(codeOf(() => concern(value))).toBe('INVALID_KYC_VALUE');
    }
    expect(gate()).toBe('PROFILE_DISCOVERY');
    concern('Chi phí học');
    expect(gate()).toBe('PAIN_POINT_ANALYSIS');
  });

  it('takes a value with other white space as the same value, not a conflict', async () => {
    const { db: database, customer, note } = await withCustomer();
    const date = d(3, 9, 2026);
    const input = { field: 'riskProfile', noteId: note.id, date } as const;
    confirmKycFact(database, customer.id, { ...input, value: 'Thận trọng' });

    expect(
      codeOf(() => markKycConflict(database, customer.id, { ...input, value: 'Thận  trọng​' })),
    ).toBe('KYC_NO_CONFLICT');
    const { fact } = confirmKycFact(database, customer.id, {
      ...input,
      field: 'occupation',
      value: ' Bác\tsĩ  nội⁠ trú ',
    });
    expect(fact.value).toBe('Bác sĩ nội trú');
  });

  it('keeps the line breaks of a note and refuses one with nothing to see (Owner 16/10/2026)', async () => {
    const { db: database, customer } = await withCustomer();
    const date = d(3, 9, 2026);

    const { note } = recordKycNote(database, customer.id, {
      text: ' Đã kết hôn,  2 con​ \r\n\nBác sĩ  ',
      date,
      facts: [],
    });
    expect(note.text).toBe('Đã kết hôn, 2 con\n\nBác sĩ');
    for (const text of ['​', '\n⁠\n  ']) {
      expect(codeOf(() => addKycNote(database, customer.id, { text, date }))).toBe(
        'KYC_NOTE_EMPTY',
      );
    }
    expect(codeOf(() => addKycNote(database, customer.id, { text: 'A\uD800', date }))).toBe(
      'INVALID_TEXT',
    );
  });
});
