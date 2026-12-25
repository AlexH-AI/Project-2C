/**
 * Cross-table rules of an imported backup (spec §6): a file whose every value is valid on its own
 * but whose tables disagree — a stage that is not the latest transition's, an RM that is a TL, a
 * KYC fact from another customer's note — is refused like a damaged one.
 */
import type { AnalysisInput } from '@p2c/ai/schema';
import { calendarDate } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { listAiAnalyses, recordAiAnalysis, type NewAiAnalysis } from './ai-analyses';
import {
  listAppointments,
  recordMeetingOutcome,
  rescheduleAppointment,
  restoreAppointment,
  scheduleAppointment,
  softDeleteAppointment,
} from './appointments';
import { exportBackup, importBackup } from './backup';
import { storedKycHash, validateBackupInvariants } from './backup-validation';
import {
  changeStageManually,
  createCustomer,
  listCustomers,
  restoreCustomer,
  softDeleteCustomer,
} from './customers';
import { openDatabase } from './database';
import { DbError } from './errors';
import {
  addKycNote,
  getKycProfile,
  listKycVersions,
  markKycConflict,
  recordKycNote,
  resolveKycConflict,
} from './kyc';
import { restorePolicy, softDeletePolicy, submitPolicy } from './policies';
import { seedDemoData } from './seed';
import { createPerson, restorePerson, softDeletePerson, updatePerson } from './team';
import { byId, codeOf, errorOf, setup } from './test-support';

type Row = Record<string, unknown>;
interface BackupJson {
  tables: Record<string, Row[]>;
}

const day = (d: number) => calendarDate(2026, 9, d);

/** The test clock's day, which the import of history() reads as today (rule 10). */
const TODAY = '2026-09-26';
const TOMORROW = '2026-09-27';

/**
 * Lan: created N4, met at an appointment with a TL coordinating (→ N3), a rescheduled appointment,
 * moved to N2 by hand, a policy, a birth year and gender, and two children counts in conflict.
 * Hoa: an appointment met and then deleted, taking its transition with it (D7). Minh: an
 * appointment met, deleted and restored (a withdrawn transition inside the chain), then the
 * customer deleted and restored. Kiên: deleted.
 */
async function history() {
  const { db, persist, rm, otherRm, tl } = await setup();
  const lan = createCustomer(db, {
    name: 'Lan',
    rmId: rm.id,
    stage: 'N4',
    date: day(1),
    birthDate: { year: 1984 },
    gender: 'FEMALE',
  });
  const met = scheduleAppointment(db, {
    customerId: lan.id,
    rmId: rm.id,
    date: day(10),
    triggerType: 'REFERRAL',
    coordinatorIds: [tl.id],
  });
  recordMeetingOutcome(db, met.id, {
    status: 'MET',
    stageAfter: 'N3',
    nextStep: 'Gửi bảng minh họa',
  });
  const moved = scheduleAppointment(db, {
    customerId: lan.id,
    rmId: rm.id,
    date: day(12),
    triggerType: 'EVENT',
  });
  rescheduleAppointment(db, moved.id, { date: day(15) }, 'Khách bận');
  changeStageManually(db, lan.id, { to: 'N2', date: day(18) });
  submitPolicy(db, {
    customerId: lan.id,
    rmId: rm.id,
    submittedDate: day(19),
    submittedFyp: 20_000_000,
  });
  const { note } = recordKycNote(db, lan.id, {
    text: 'Hai con',
    date: day(20),
    facts: [{ field: 'childrenCount', value: 2 }],
  });
  markKycConflict(db, lan.id, { field: 'childrenCount', value: 3, noteId: note.id, date: day(21) });

  const hoa = createCustomer(db, { name: 'Hoa', rmId: otherRm.id, stage: 'N4', date: day(2) });
  const withdrawn = scheduleAppointment(db, {
    customerId: hoa.id,
    rmId: otherRm.id,
    date: day(5),
    triggerType: 'OTHER',
  });
  recordMeetingOutcome(db, withdrawn.id, { status: 'MET', stageAfter: 'N2', nextStep: 'Gặp lại' });
  softDeleteAppointment(db, withdrawn.id);
  recordKycNote(db, hoa.id, { text: 'Độc thân', date: day(6), facts: [] });

  const minh = createCustomer(db, { name: 'Minh', rmId: rm.id, stage: 'N1', date: day(3) });
  const restored = scheduleAppointment(db, {
    customerId: minh.id,
    rmId: rm.id,
    date: day(7),
    triggerType: 'OCCASION',
  });
  recordMeetingOutcome(db, restored.id, { status: 'MET', stageAfter: 'N2', nextStep: 'Gặp lại' });
  softDeleteAppointment(db, restored.id);
  restoreAppointment(db, restored.id);
  softDeleteCustomer(db, minh.id);
  restoreCustomer(db, minh.id);
  const kien = createCustomer(db, { name: 'Kiên', rmId: rm.id, stage: 'N3', date: day(4) });
  softDeleteCustomer(db, kien.id);
  // Lan's analyses (spec Phase 5 §7): one by Mock, accepted, then one by a model, rejected, then
  // one through ChatGPT web, accepted (§3.1).
  const analysed = { customerId: lan.id, kycVersionId: listKycVersions(db, lan.id).at(-1)!.id };
  const accepted = recordAiAnalysis(db, { ...ACCEPTED, ...analysed });
  const rejected = recordAiAnalysis(db, { ...REJECTED, ...analysed });
  const web = recordAiAnalysis(db, { ...WEB, ...analysed });
  persist.mockClear();
  return {
    db,
    persist,
    ids: {
      lan: lan.id,
      hoa: hoa.id,
      minh: minh.id,
      kien: kien.id,
      met: met.id,
      tl: tl.id,
      rm: rm.id,
      otherRm: otherRm.id,
      accepted: accepted.id,
      rejected: rejected.id,
      web: web.id,
    },
  };
}

/** What a Mock analysis is given (prompts §1.1), as `@p2c/ai/schema` checks it. */
const INPUT: AnalysisInput = {
  analysisDate: TODAY,
  mode: 'analysis',
  facts: [
    {
      code: 'F1',
      category: 'Danh tính / tuổi',
      field: 'Tuổi',
      value: '42',
      confirmedAt: '2026-09-01',
      conflict: false,
    },
    {
      code: 'F3',
      category: 'Gia đình',
      field: 'Số con',
      value: '2',
      confirmedAt: '2026-09-20',
      conflict: true,
    },
  ],
  missingCategories: [{ code: 'RISK_APPETITE', label: 'Khẩu vị rủi ro' }],
  conflictWarnings: ['Số con'],
};

/** An analysis output (spec §6.2) citing the input's facts and its missing hạng mục. */
const OUTPUT = {
  hypotheses: [{ text: 'Đặt gia đình lên trước', evidence: ['F1', 'F3'] }],
  needs: [{ text: 'Kế hoạch học phí cho con', evidence: ['F3'] }],
  painPoints: [{ text: 'Băn khoăn giữa hiện tại và mục tiêu xa', evidence: ['F1'] }],
  themes: [{ text: 'Gia đình', evidence: ['F3'] }],
  discoveryStrategy: [
    { text: 'Làm rõ thứ tự ưu tiên', evidence: ['F1'] },
    { text: 'Hỏi về khẩu vị rủi ro', evidence: [], missingCategory: 'RISK_APPETITE' },
  ],
  nextBestActions: [{ text: 'Hẹn buổi trao đổi về mục tiêu', evidence: ['F3'] }],
  personalityNotes: [{ system: 'PSYCHOLOGY', text: 'Cần thời gian suy nghĩ', evidence: ['F1'] }],
};

const ACCEPTED: Omit<NewAiAnalysis, 'customerId' | 'kycVersionId'> = {
  mode: 'analysis',
  gateState: 'PAIN_POINT_ANALYSIS',
  status: 'ACCEPTED',
  provider: 'MOCK',
  model: null,
  reasoning: null,
  promptVersion: 'analysis@1',
  attempts: 1,
  input: INPUT,
  output: OUTPUT,
  rawOutput: null,
  validator: [{ attempt: 1, errors: [] }],
  promptTokens: null,
  completionTokens: null,
};

const REJECTED: Omit<NewAiAnalysis, 'customerId' | 'kycVersionId'> = {
  ...ACCEPTED,
  status: 'REJECTED',
  provider: 'OPENCODE_GO',
  model: 'deepseek-v4.1-flash',
  reasoning: 'DEFAULT',
  attempts: 2,
  output: { hypotheses: [] },
  rawOutput: '{"hypotheses": []}',
  validator: [
    { attempt: 1, errors: [{ code: 'V1', path: 'needs', detail: 'Required' }] },
    { attempt: 2, errors: [{ code: 'V1', path: 'needs', detail: 'Required' }] },
  ],
  promptTokens: 1_200,
  completionTokens: 300,
};

/** Through ChatGPT web (spec Phase 5 §3.1): no model, reasoning or token. */
const WEB: Omit<NewAiAnalysis, 'customerId' | 'kycVersionId'> = {
  ...ACCEPTED,
  provider: 'CHATGPT_WEB',
  promptVersion: 'analysis@1+web@1',
};

type Ids = Awaited<ReturnType<typeof history>>['ids'];

describe('importBackup — rules across tables', () => {
  it('accepts a history with rescheduled, withdrawn, deleted and restored records', async () => {
    const { db } = await history();

    const imported = await importBackup(exportBackup(db));

    expect(
      listCustomers(imported.db)
        .map((c) => c.name)
        .sort(),
    ).toEqual(['Hoa', 'Lan', 'Minh']);
  });

  it.each([2, 11, 42])(
    'accepts the demo data of seed %i, anchored on the e2e day',
    async (seed) => {
      const db = await openDatabase();
      seedDemoData(db, { anchorDate: day(15), seed });
      const backup = exportBackup(db);
      // Its Mock analyses go through rules 11–14 too.
      expect((JSON.parse(backup) as BackupJson).tables.ai_analyses!.length).toBeGreaterThan(0);

      await expect(importBackup(backup)).resolves.toBeDefined();
    },
    60_000,
  );

  it('brings the AI analyses back as they were (spec Phase 5 §7.3)', async () => {
    const { db, ids } = await history();

    const imported = await importBackup(exportBackup(db), { now: db.now });

    expect(listAiAnalyses(imported.db, ids.lan)).toEqual(listAiAnalyses(db, ids.lan));
    expect(b(imported.db).tables.ai_analyses).toEqual(b(db).tables.ai_analyses);
  });

  it('keeps no key, header or URL in an analysis (spec Phase 5 §7.1)', async () => {
    const { db } = await history();

    expect(Object.keys(b(db).tables.ai_analyses![0]!).sort()).toEqual([
      'attempts',
      'completion_tokens',
      'created_at',
      'customer_id',
      'date',
      'gate_state',
      'id',
      'input_json',
      'kyc_version_id',
      'mode',
      'model',
      'output_json',
      'prompt_tokens',
      'prompt_version',
      'provider',
      'raw_output',
      'reasoning',
      'seq',
      'status',
      'validator_json',
    ]);
  });

  // G-10: the profile writes its gender in the language of the moment; facts compare it by meaning.
  it('accepts the KYC of a profile saved in English, its gender in conflict with a Vietnamese one', async () => {
    const { db, rm } = await setup();
    const input = { name: 'Mai', rmId: rm.id, stage: 'N4', date: day(3) } as const;
    const mai = createCustomer(db, { ...input, birthDate: { year: 1990 }, gender: 'FEMALE' }, 'en');
    const note = addKycNote(db, mai.id, { text: 'Met', date: day(4) });
    markKycConflict(db, mai.id, { field: 'gender', value: 'Nam', noteId: note.id, date: day(5) });

    const { db: copy } = await importBackup(exportBackup(db), { now: db.now });

    expect(getKycProfile(copy, mai.id).facts.map((f) => [f.field, f.value, f.status])).toEqual([
      ['birthYear', 1990, 'active'],
      ['gender', 'Female', 'conflict'],
      ['gender', 'Nam', 'conflict'],
    ]);
  });

  it('accepts a deleted customer whose RM has since become a TL (spec §3.3)', async () => {
    const { db, ids } = await history();
    const backup = JSON.parse(exportBackup(db)) as BackupJson;
    row(backup, 'customers', (c) => c.id === ids.kien).rm_id = ids.tl;

    const imported = await importBackup(JSON.stringify(backup));

    expect(listCustomers(imported.db)).toHaveLength(3);
  });

  /** Records a command could leave, next to each refused case of rules 1, 5, 8, 9, 10, 15 and 16 below. */
  const accepted: [string, (b: BackupJson, ids: Ids) => void][] = [
    // Rule 15: the digits and letters `freeCode` writes, the ends of Crockford base32 among them.
    ...['K-0HJZ', 'K-9KMN', 'K-PTVX', 'K-ABGY'].map(
      (code): [string, (b: BackupJson, ids: Ids) => void] => [
        `a customer coded ${code}`,
        (b, ids) => (row(b, 'customers', (c) => c.id === ids.lan).code = code),
      ],
    ),
    [
      'a deleted customer of a deleted RM',
      (b, ids) => {
        const gone = person(b, ids.rm, { id: 'gone-re', deleted_at: DELETED });
        row(b, 'customers', (c) => c.id === ids.kien).rm_id = gone.id;
      },
    ],
    [
      'a deleted appointment reviewed by someone who has since become an RM',
      (b, ids) =>
        (row(b, 'appointments', (a) => a.customer_id === ids.hoa).outcome_reviewer_id = ids.rm),
    ],
    [
      'a deleted appointment coordinated by someone who has since become an RM',
      (b, ids) => {
        const deleted = row(b, 'appointments', (a) => a.customer_id === ids.hoa);
        b.tables.appointment_coordinators!.push({ appointment_id: deleted.id, person_id: ids.rm });
      },
    ],
    [
      'a deleted appointment coordinated and reviewed by someone since deleted',
      (b, ids) => {
        const gone = person(b, ids.tl, { id: 'gone-tl', name: 'Cũ', deleted_at: DELETED });
        const deleted = row(b, 'appointments', (a) => a.customer_id === ids.hoa);
        deleted.outcome_reviewer_id = gone.id;
        b.tables.appointment_coordinators!.push({ appointment_id: deleted.id, person_id: gone.id });
      },
    ],
    [
      'a rescheduled appointment whose new one was deleted',
      (b) => (row(b, 'appointments', (a) => a.rescheduled_from_id !== null).deleted_at = DELETED),
    ],
    [
      'an appointment rescheduled twice, in one chain',
      (b) => {
        const next = row(b, 'appointments', (a) => a.rescheduled_from_id !== null);
        b.tables.appointments!.push({ ...next, id: 'third', rescheduled_from_id: next.id });
        next.status = 'RESCHEDULED';
      },
    ],
    [
      'a next step kept as typed, not composed, as `recordMeetingOutcome` stores it',
      (b, ids) =>
        (row(b, 'appointments', (a) => a.id === ids.met).next_step = 'Gặp lại'.normalize('NFD')),
    ],
    [
      'optional text of an appointment with an invisible character inside or U+0085 at an end',
      (b, ids) =>
        Object.assign(
          row(b, 'appointments', (a) => a.id === ids.met),
          { trigger_note: '\u{85}Hội thảo', note: 'Khách\u{3164}vui\u{85}' },
        ),
    ],
    [
      'a meeting kept in the stage the customer left by hand later that day (E19)',
      (b, ids) => keptMeeting(b, ids, '2026-09-18', 'N3'),
    ],
    [
      'a meeting kept before the customer was created, in the stage it was created in (DR-43)',
      (b, ids) => keptMeeting(b, ids, '2026-08-25', 'N4'),
    ],
    [
      'two transitions of one appointment withdrawn at two instants, as an edit and a deletion',
      (b, ids) => {
        const again = { ...transition(b, ids.hoa, 2), id: 'again', seq: 3 };
        b.tables.stage_transitions!.push({ ...again, deleted_at: DELETED });
      },
    ],
    [
      'a transition withdrawn before its appointment, since cancelled, was deleted',
      (b, ids) => {
        transition(b, ids.hoa, 2).deleted_at = DELETED;
        const deleted = row(b, 'appointments', (a) => a.customer_id === ids.hoa);
        Object.assign(deleted, { status: 'CANCELLED', stage_after: null });
      },
    ],
    [
      'a deleted TL next to the live TL of the team',
      (b, ids) => person(b, ids.tl, { id: 'old-tl', name: 'Cũ', deleted_at: DELETED }),
    ],
    // C2b: one name per team, deleted people and other teams aside.
    [
      'an RM by the name of a deleted one of the team, and of one in another team',
      (b, ids) => {
        person(b, ids.rm, { id: 'gone-an', name: 'ÂN', deleted_at: DELETED });
        b.tables.teams!.push({ ...b.tables.teams![0]!, id: 'other-team', name: 'Bình Minh' });
        person(b, ids.rm, { id: 'other-an', team_id: 'other-team' });
      },
    ],
    [
      'a birth year in conflict between the profile and the RM’s note',
      (b, ids) => profileConflict(b, ids, 'birthYear', ['1984', '1985']),
    ],
    [
      'a gender in conflict between the profile and the RM’s note in the other language (G-10)',
      (b, ids) => profileConflict(b, ids, 'gender', ['"Nữ"', '"Male"']),
    ],
    ['a conflict of three different values', (b, ids) => thirdChildrenCount(b, ids, '4')],
    [
      'a later KYC version not marked as a material change',
      (b, ids) => (kycVersion(b, ids.lan, 2).material = 0),
    ],
    [
      'a KYC note on two lines, as `recordKycNote` keeps its line breaks (Owner 16/10/2026)',
      (b, ids) => (kycNote(b, ids).text = 'Du học 2029\n\nCon thứ hai'),
    ],
    [
      'a stage change and a policy dated today, the day of the import',
      (b, ids) => {
        transition(b, ids.lan, 3).date = TODAY;
        b.tables.policies![0]!.issued_date = TODAY;
        b.tables.policies![0]!.issued_fyp = 20_000_000;
      },
    ],
    // B1a: cancelled on its issue day (G39), the day of the import.
    [
      'a policy issued and cancelled today, the day of the import',
      (b) =>
        Object.assign(b.tables.policies![0]!, {
          issued_date: TODAY,
          issued_fyp: 20_000_000,
          cancelled_date: TODAY,
        }),
    ],
    [
      'appointments booked or cancelled after today',
      (b) => {
        const booked = row(b, 'appointments', (a) => a.rescheduled_from_id !== null);
        booked.date = TOMORROW;
        const cancelled = { ...booked, id: 'cancelled', status: 'CANCELLED' };
        b.tables.appointments!.push({ ...cancelled, rescheduled_from_id: null });
      },
    ],
    ...['CANCELLED', 'NO_SHOW'].map((status): [string, (b: BackupJson, ids: Ids) => void] => [
      `a ${status} appointment with a next step`,
      (b) =>
        Object.assign(
          row(b, 'appointments', (a) => a.status === 'SCHEDULED'),
          { status, next_step: 'Gặp lại' },
        ),
    ]),
    [
      'a discovery analysis whose actions only name missing hạng mục',
      (b, ids) => {
        const ask = {
          text: 'Hỏi về khẩu vị rủi ro',
          evidence: [],
          missingCategory: 'RISK_APPETITE',
        };
        Object.assign(analysis(b, ids.accepted), {
          mode: 'discovery',
          gate_state: 'PROFILE_DISCOVERY',
          prompt_version: 'discovery@1',
          input_json: JSON.stringify({ ...INPUT, mode: 'discovery' }),
          output_json: JSON.stringify({
            hypotheses: [],
            discoveryStrategy: [ask, { ...ask, missingCategory: 'GOALS' }],
            nextBestActions: [ask],
            personalityNotes: [],
          }),
        });
      },
    ],
    // Rule 12 in English (A8a, English G5 §2.1).
    [
      'the prompt versions of English calls, one a ChatGPT web analysis',
      (b, ids) => {
        analysis(b, ids.accepted).prompt_version = 'analysis-en@1';
        analysis(b, ids.web).prompt_version = 'analysis-en@1+web-en@1';
      },
    ],
    [
      'the prompt versions of English discoveries, one a ChatGPT web one',
      (b, ids) => {
        const discovery = { mode: 'discovery', gate_state: 'PROFILE_DISCOVERY' };
        const ask = { text: 'Ask about goals', evidence: [], missingCategory: 'GOALS' };
        const output = { hypotheses: [], discoveryStrategy: [ask, ask], nextBestActions: [ask] };
        for (const [id, prompt_version] of [
          [ids.accepted, 'discovery-en@1'],
          [ids.web, 'discovery-en@1+web-en@1'],
        ] as const) {
          Object.assign(analysis(b, id), {
            ...discovery,
            prompt_version,
            input_json: JSON.stringify({ ...INPUT, mode: 'discovery', currency: 'USD' }),
            output_json: JSON.stringify({ ...output, personalityNotes: [] }),
          });
        }
      },
    ],
    [
      'a rejected analysis whose output could not be read',
      (b, ids) => (analysis(b, ids.rejected).output_json = null),
    ],
    // G5 §13.3: a wrong answer is kept as the model wrote it, never through the schema.
    [
      'a rejected output with a key of its own, keys in its order and text untrimmed',
      (b, ids) =>
        (analysis(b, ids.rejected).output_json = JSON.stringify({
          ghiChu: 'x',
          needs: [{ evidence: ['F3'], text: ' Học phí ' }],
          hypotheses: [],
        })),
    ],
    [
      'a rejected output of 20 000 characters as stored',
      (b, ids) =>
        (analysis(b, ids.rejected).output_json = JSON.stringify({ x: '😀'.repeat(19_992) })),
    ],
  ];

  it.each(accepted)('accepts %s', async (_label, edit) => {
    const { db, ids } = await history();
    const backup = JSON.parse(exportBackup(db)) as BackupJson;
    edit(backup, ids);

    await expect(importBackup(JSON.stringify(backup), { now: db.now })).resolves.toBeDefined();
  });

  /**
   * Each label starts with the number of the rule it breaks (spec §6), which the error names, so a
   * case cannot pass on another rule; UNIQUE is caught by the schema while loading, VALUE by the
   * value checks.
   */
  const broken: [string, (b: BackupJson, ids: Ids) => void][] = [
    [
      '1: a customer created in a closed stage',
      (b, ids) => {
        row(b, 'customers', (c) => c.id === ids.kien).stage = 'ON_HOLD';
        transition(b, ids.kien, 1).to_stage = 'ON_HOLD';
      },
    ],
    [
      '1: a customer whose first transition is missing',
      (b, ids) => remove(b, 'stage_transitions', (t) => t.customer_id === ids.lan && t.seq === 1),
    ],
    [
      '1: a customer with no transition at all',
      (b, ids) => remove(b, 'stage_transitions', (t) => t.customer_id === ids.kien),
    ],
    [
      '1: a customer whose first transition is soft-deleted',
      (b, ids) => (transition(b, ids.lan, 1).deleted_at = '2026-09-26T08:00:00.000Z'),
    ],
    [
      '1: a withdrawn later transition from no stage',
      (b, ids) => (transition(b, ids.hoa, 2).from_stage = null),
    ],
    [
      '1: a stage change by hand withdrawn, the stages left still in a chain (NER6-A7)',
      (b, ids) => {
        transition(b, ids.lan, 3).deleted_at = DELETED;
        row(b, 'customers', (c) => c.id === ids.lan).stage = 'N3';
      },
    ],
    [
      '1: a customer’s creation tied to a meeting kept in its stage, same day',
      (b, ids) => {
        Object.assign(
          row(b, 'appointments', (a) => a.id === ids.met),
          {
            date: '2026-09-01',
            stage_after: 'N4',
          },
        );
        transition(b, ids.lan, 1).appointment_id = ids.met;
        remove(b, 'stage_transitions', (t) => t.customer_id === ids.lan && t.seq === 2);
        transition(b, ids.lan, 3).from_stage = 'N4';
      },
    ],
    [
      '3: a transition dated before the one recorded ahead of it (D10)',
      (b, ids) => (transition(b, ids.lan, 3).date = '2026-09-09'),
    ],
    [
      '3: a transition from a stage other than the previous live one’s',
      (b, ids) => (transition(b, ids.lan, 3).from_stage = 'N4'),
    ],
    [
      '3: a closed customer reopening to N2',
      (b, ids) => {
        Object.assign(transition(b, ids.lan, 3), { to_stage: 'LOST' });
        const reopen = { ...transition(b, ids.lan, 3), id: 'reopen', seq: 4 };
        b.tables.stage_transitions!.push({ ...reopen, from_stage: 'LOST', to_stage: 'N2' });
      },
    ],
    [
      '4: a met appointment moved to another day than its transition',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).date = '2026-09-11'),
    ],
    [
      '4: a met appointment whose stage after is not its transition’s',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).stage_after = 'N2'),
    ],
    [
      '4: a transition caused by another customer’s appointment',
      (b, ids) => {
        const other = row(b, 'appointments', (a) => a.customer_id === ids.hoa);
        Object.assign(other, { deleted_at: null, date: '2026-09-10', stage_after: 'N3' });
        transition(b, ids.lan, 2).appointment_id = other.id;
      },
    ],
    [
      '4: a meeting kept in a stage the customer was not in on its day (T-232)',
      (b, ids) => keptMeeting(b, ids, '2026-09-12', 'N2'),
    ],
    [
      '4: a meeting kept before the customer was created, in another stage than its first',
      (b, ids) => keptMeeting(b, ids, '2026-08-25', 'N3'),
    ],
    [
      '4: a withdrawn transition caused by another customer’s appointment (DR6-71)',
      (b, ids) => (transition(b, ids.hoa, 2).appointment_id = ids.met),
    ],
    // T-692: the app withdraws only what an outcome moved, so an appointment without one has none.
    ...['SCHEDULED', 'RESCHEDULED'].map((status): [string, (b: BackupJson, ids: Ids) => void] => [
      `4: a withdrawn transition of a ${status} appointment`,
      (b, ids) => {
        const { id } = row(b, 'appointments', (a) => a.status === status);
        const move = { ...transition(b, ids.lan, 2), id: 'withdrawn', seq: 4 };
        b.tables.stage_transitions!.push({ ...move, appointment_id: id, deleted_at: DELETED });
      },
    ]),
    // What the deletion withdrew is the move of the meeting as it was deleted.
    ...(
      [
        ['a cancelled appointment', { status: 'CANCELLED', stage_after: null }],
        ['a missed appointment', { status: 'NO_SHOW', stage_after: null }],
        ['a meeting with another stage after', { stage_after: 'N3' }],
        ['a meeting on another day', { date: '2026-09-06' }],
      ] as const
    ).map(([what, changes]): [string, (b: BackupJson, ids: Ids) => void] => [
      `4: a transition withdrawn by the deletion of ${what}`,
      (b, ids) =>
        Object.assign(
          row(b, 'appointments', (a) => a.customer_id === ids.hoa),
          changes,
        ),
    ]),
    // As a live one (rule 3): never to the stage it came from, nor a closed customer to N1.
    ...[
      ['N3', 'N3'],
      ['LOST', 'N1'],
    ].map(([from_stage, to_stage]): [string, (b: BackupJson, ids: Ids) => void] => [
      `4: a withdrawn transition from ${from_stage} to ${to_stage}`,
      (b, ids) => {
        Object.assign(transition(b, ids.hoa, 2), { from_stage, to_stage });
        row(b, 'appointments', (a) => a.customer_id === ids.hoa).stage_after = to_stage;
      },
    ]),
    [
      '4: a live transition caused by a deleted appointment (D7)',
      (b, ids) =>
        (row(b, 'appointments', (a) => a.id === ids.met).deleted_at = '2026-09-26T08:00:00.000Z'),
    ],
    [
      '4: an appointment with two live transitions',
      (b, ids) => {
        Object.assign(transition(b, ids.lan, 3), { to_stage: 'LOST', date: '2026-09-10' });
        const again = { ...transition(b, ids.lan, 2), id: 'again', seq: 4, from_stage: 'LOST' };
        b.tables.stage_transitions!.push(again);
        row(b, 'customers', (c) => c.id === ids.lan).stage = 'N3';
      },
    ],
    // DR6-178: restoring the appointment could not tell which of the two its deletion withdrew.
    [
      '16: two transitions of one appointment withdrawn at one instant',
      (b, ids) =>
        b.tables.stage_transitions!.push({ ...transition(b, ids.hoa, 2), id: 'again', seq: 3 }),
    ],
    [
      '5: a live customer whose RM is a TL',
      (b, ids) => (row(b, 'customers', (c) => c.id === ids.lan).rm_id = ids.tl),
    ],
    [
      '5: a live appointment whose RM is a TL',
      (b, ids) => (row(b, 'appointments', (a) => a.rescheduled_from_id !== null).rm_id = ids.tl),
    ],
    ['5: a live policy whose RM is a TL', (b, ids) => (b.tables.policies![0]!.rm_id = ids.tl)],
    [
      '5: a live customer, appointment and policy of a deleted RM',
      (b, ids) => (row(b, 'people', (p) => p.id === ids.rm).deleted_at = DELETED),
    ],
    [
      '5: a live met appointment reviewed by an RM (D9)',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).outcome_reviewer_id = ids.rm),
    ],
    [
      '5: the RM of an appointment also coordinating it',
      (b, ids) => (b.tables.appointment_coordinators![0]!.person_id = ids.rm),
    ],
    // A deleted appointment is asked no role of its coordinators, but never its own RM.
    [
      '5: the RM of a deleted appointment also coordinating it',
      (b, ids) => {
        const deleted = row(b, 'appointments', (a) => a.customer_id === ids.hoa);
        b.tables.appointment_coordinators!.push({
          appointment_id: deleted.id,
          person_id: deleted.rm_id,
        });
      },
    ],
    [
      '5: a live appointment coordinated by another RM (ADR-0007)',
      (b, ids) => (b.tables.appointment_coordinators![0]!.person_id = ids.otherRm),
    ],
    [
      '5: a live appointment coordinated by a deleted TL',
      (b, ids) => (row(b, 'people', (p) => p.id === ids.tl).deleted_at = DELETED),
    ],
    [
      '5: a live meeting reviewed by a deleted TL',
      (b, ids) => {
        const gone = person(b, ids.tl, { id: 'gone-tl', name: 'Cũ', deleted_at: DELETED });
        row(b, 'appointments', (a) => a.id === ids.met).outcome_reviewer_id = gone.id;
      },
    ],
    [
      '5: an appointment rescheduled from itself',
      (b) => {
        const next = row(b, 'appointments', (a) => a.rescheduled_from_id !== null);
        const moved = row(b, 'appointments', (a) => a.id === next.rescheduled_from_id);
        next.rescheduled_from_id = null;
        moved.rescheduled_from_id = moved.id;
      },
    ],
    [
      '5: two appointments rescheduled from the same one, one of them deleted',
      (b) => {
        const next = row(b, 'appointments', (a) => a.rescheduled_from_id !== null);
        b.tables.appointments!.push({ ...next, id: 'twin', deleted_at: DELETED });
      },
    ],
    [
      '5: two rescheduled appointments rescheduled from each other',
      (b) => {
        const next = row(b, 'appointments', (a) => a.rescheduled_from_id !== null);
        const moved = row(b, 'appointments', (a) => a.id === next.rescheduled_from_id);
        next.status = 'RESCHEDULED';
        moved.rescheduled_from_id = next.id;
      },
    ],
    [
      '5: an appointment rescheduled from one that was not rescheduled',
      (b, ids) =>
        (row(b, 'appointments', (a) => a.rescheduled_from_id !== null).rescheduled_from_id =
          ids.met),
    ],
    [
      '5: an appointment rescheduled from another customer’s',
      (b, ids) => {
        const other = row(b, 'appointments', (a) => a.customer_id === ids.hoa);
        Object.assign(other, { status: 'RESCHEDULED', stage_after: null, next_step: null });
        // Never met, so it moved no stage for its deletion to withdraw (rule 4).
        remove(b, 'stage_transitions', (t) => t.appointment_id === other.id);
        row(b, 'appointments', (a) => a.rescheduled_from_id !== null).rescheduled_from_id =
          other.id;
      },
    ],
    [
      '6: a KYC fact confirmed from another customer’s note',
      (b, ids) => {
        const note = row(b, 'kyc_notes', (n) => n.customer_id === ids.hoa);
        fact(b, ids.lan, 'childrenCount').note_id = note.id;
      },
    ],
    [
      'UNIQUE: two transitions of a customer with the same seq',
      (b, ids) => (transition(b, ids.lan, 3).seq = 2),
    ],
    [
      'UNIQUE: two KYC facts of a customer with the same seq',
      (b, ids) => (row(b, 'kyc_facts', (f) => f.customer_id === ids.lan && f.seq === 2).seq = 1),
    ],
    [
      'UNIQUE: two KYC versions of a customer with the same seq',
      (b, ids) => (row(b, 'kyc_versions', (v) => v.customer_id === ids.lan && v.seq === 2).seq = 1),
    ],
    [
      'UNIQUE: two notes of a customer with the same seq',
      (b, ids) => (row(b, 'kyc_notes', (n) => n.customer_id === ids.lan && n.seq === 2).seq = 1),
    ],
    [
      '7: a field with an active fact and one in conflict',
      (b, ids) => (fact(b, ids.lan, 'childrenCount').status = 'active'),
    ],
    [
      '7: a field with a single fact in conflict',
      (b, ids) => (fact(b, ids.lan, 'childrenCount').status = 'superseded'),
    ],
    // DR6-50: `markConflict` takes only a value that differs from every one in effect.
    [
      '7: a conflict of two facts with the same value',
      (b, ids) => (childrenCounts(b, ids)[1]!.value_json = '2'),
    ],
    [
      '7: a conflict of the same value written two ways',
      (b, ids) => (childrenCounts(b, ids)[1]!.value_json = '2.0'),
    ],
    [
      '7: a gender in conflict with itself, written in both languages (G-10)',
      (b, ids) => profileConflict(b, ids, 'gender', ['"Nữ"', '"Female"']),
    ],
    [
      '7: a conflict of three facts, two with the same value',
      (b, ids) => thirdChildrenCount(b, ids, '3'),
    ],
    // S-1 (Owner 23/10/2026, T-291): the versions as the KYC commands record them.
    [
      '7: a latest KYC version whose hash is not that of the facts in effect (S-1)',
      (b, ids) => (kycVersion(b, ids.lan, 3).hash = '0123456789abcd'),
    ],
    [
      '7: an older KYC version whose hash is in upper case',
      (b, ids) => (kycVersion(b, ids.lan, 1).hash = 'ABCDEF01234567'),
    ],
    [
      '7: an older KYC version whose hash is longer than `kycHash` writes',
      (b, ids) => (kycVersion(b, ids.lan, 1).hash = `${String(kycVersion(b, ids.lan, 1).hash)}0`),
    ],
    [
      '7: an older KYC version whose hash has a letter that is not hex',
      (b, ids) =>
        (kycVersion(b, ids.lan, 2).hash = `g${String(kycVersion(b, ids.lan, 2).hash).slice(1)}`),
    ],
    [
      '7: two KYC versions in a row with one hash',
      (b, ids) => (kycVersion(b, ids.lan, 2).hash = kycVersion(b, ids.lan, 1).hash),
    ],
    [
      '7: a first KYC version not marked as a material change (ADR-0008, NER6-A7)',
      (b, ids) => (kycVersion(b, ids.lan, 1).material = 0),
    ],
    [
      '7: a KYC version of a customer with no fact in effect',
      (b, ids) =>
        b.tables.kyc_versions!.push({
          ...kycVersion(b, ids.lan, 1),
          id: 'hoa-version',
          customer_id: ids.hoa,
        }),
    ],
    [
      '7: a fact in effect of a customer with no KYC version',
      (b, ids) =>
        b.tables.kyc_facts!.push({
          ...childrenCounts(b, ids)[0]!,
          id: 'hoa-children',
          customer_id: ids.hoa,
          note_id: row(b, 'kyc_notes', (n) => n.customer_id === ids.hoa).id,
          seq: 1,
          status: 'active',
        }),
    ],
    [
      '8: a birth year other than the profile’s (D2)',
      (b, ids) => (fact(b, ids.lan, 'birthYear').value_json = '1985'),
    ],
    [
      '8: a gender other than the profile’s (D2)',
      (b, ids) => (row(b, 'customers', (c) => c.id === ids.lan).gender = 'MALE'),
    ],
    [
      '8: a birth year in the profile with no fact of it (D2)',
      (b, ids) =>
        remove(b, 'kyc_facts', (f) => f.customer_id === ids.lan && f.field === 'birthYear'),
    ],
    [
      '8: a gender in the profile with no fact of it (D2)',
      (b, ids) => remove(b, 'kyc_facts', (f) => f.customer_id === ids.lan && f.field === 'gender'),
    ],
    [
      '8: a birth year in the profile whose only fact is superseded (D2)',
      (b, ids) => (fact(b, ids.lan, 'birthYear').status = 'superseded'),
    ],
    [
      '8: a birth year confirmed from the RM’s note, not the profile (D2)',
      (b, ids) => {
        const note = row(b, 'kyc_notes', (n) => n.customer_id === ids.lan && n.source === 'RM');
        fact(b, ids.lan, 'birthYear').note_id = note.id;
      },
    ],
    [
      '8: a birth year in conflict from the profile, other than the profile’s (D2)',
      (b, ids) => profileConflict(b, ids, 'birthYear', ['1983', '1985']),
    ],
    [
      '8: an occupation in effect from the profile’s note (D2)',
      (b, ids) => occupationFromProfile(b, ids, 'active'),
    ],
    [
      '8: an occupation superseded, from the profile’s note (D2)',
      (b, ids) => occupationFromProfile(b, ids, 'superseded'),
    ],
    [
      '8: children counts in conflict, one from the profile’s note (D2)',
      (b, ids) => {
        const note = row(b, 'kyc_notes', (n) => n.customer_id === ids.lan && n.source === 'SYSTEM');
        fact(b, ids.lan, 'childrenCount').note_id = note.id;
      },
    ],
    [
      '8: a birth year in conflict from notes only, none in the profile (D2, NER6-A1)',
      (b, ids) => conflictWithoutProfile(b, ids, 'birthYear', ['1985', '1986']),
    ],
    [
      '8: a gender in conflict from notes only, none in the profile (D2, NER6-A1)',
      (b, ids) => conflictWithoutProfile(b, ids, 'gender', ['"Nam"', '"Nữ"']),
    ],
    ['9: two live TLs in a team', (b, ids) => person(b, ids.tl, { id: 'second-tl', name: 'Hải' })],
    [
      '9: two live TLs in a deleted team',
      (b, ids) => {
        const team = { ...b.tables.teams![0]!, id: 'old-team', name: 'Cũ', deleted_at: DELETED };
        b.tables.teams!.push(team);
        person(b, ids.tl, { id: 'first-tl', team_id: team.id });
        person(b, ids.tl, { id: 'second-tl', team_id: team.id });
      },
    ],
    ['9: live people in a deleted team', (b) => (b.tables.teams![0]!.deleted_at = DELETED)],
    [
      '9: two live people of a team by one name, accents and case aside (C2b)',
      (b, ids) => person(b, ids.rm, { id: 'twin', name: 'ÂN' }),
    ],
    // DR6-52: the schema itself keeps an IS, BD or BDM out of every team, deleted or not.
    ['CHECK: an IS in a team', (b, ids) => person(b, ids.tl, { id: 'is', role: 'IS' })],
    [
      'CHECK: a deleted BDM in a team',
      (b, ids) => person(b, ids.tl, { id: 'bdm', role: 'BDM', deleted_at: DELETED }),
    ],
    [
      '10: a customer created after today, the day of the import',
      (b, ids) => (transition(b, ids.kien, 1).date = TOMORROW),
    ],
    [
      '10: a stage change dated after today',
      (b, ids) => (transition(b, ids.lan, 3).date = TOMORROW),
    ],
    [
      '10: a policy submitted after today',
      (b) => (b.tables.policies![0]!.submitted_date = TOMORROW),
    ],
    [
      '10: a policy issued after today',
      (b) => Object.assign(b.tables.policies![0]!, { issued_date: TOMORROW, issued_fyp: 1 }),
    ],
    // B1a (golden `docs/golden/chi-so.md` mục 4.4 point 8): the CHECK of the table on every policy,
    // rule 10 on the cancellation day of a live one.
    [
      'CHECK: a policy cancelled before it was issued',
      (b) => (b.tables.policies![0]!.cancelled_date = TODAY),
    ],
    [
      'CHECK: a policy cancelled before its issue day',
      (b) =>
        Object.assign(b.tables.policies![0]!, {
          issued_date: TODAY,
          issued_fyp: 1,
          cancelled_date: '2026-09-25',
        }),
    ],
    [
      'CHECK: a deleted policy cancelled before it was issued',
      (b) =>
        Object.assign(b.tables.policies![0]!, {
          cancelled_date: TODAY,
          deleted_at: '2026-09-26T11:00:00.000Z',
        }),
    ],
    [
      '10: a policy cancelled after today',
      (b) =>
        Object.assign(b.tables.policies![0]!, {
          issued_date: TODAY,
          issued_fyp: 1,
          cancelled_date: TOMORROW,
        }),
    ],
    [
      '10: a meeting missed after today',
      (b) => {
        const booked = row(b, 'appointments', (a) => a.rescheduled_from_id !== null);
        Object.assign(booked, { status: 'NO_SHOW', date: TOMORROW });
      },
    ],
    // DR-42: KYC and the birth date record what already happened, as the commands now check.
    [
      '10: a KYC note dated after today',
      (b, ids) => (row(b, 'kyc_notes', (n) => n.customer_id === ids.hoa).created_date = TOMORROW),
    ],
    [
      '10: a KYC fact confirmed after today',
      (b, ids) => (fact(b, ids.lan, 'gender').confirmed_date = TOMORROW),
    ],
    [
      '10: a KYC version dated after today',
      (b, ids) => (row(b, 'kyc_versions', (v) => v.customer_id === ids.lan).date = TOMORROW),
    ],
    [
      '10: a birth date after today',
      (b, ids) => {
        row(b, 'customers', (c) => c.id === ids.lan).birth_date = TOMORROW;
        fact(b, ids.lan, 'birthYear').value_json = '2026';
        rehash(b, ids.lan);
      },
    ],
    [
      '10: a birth year after this year',
      (b, ids) => {
        row(b, 'customers', (c) => c.id === ids.lan).birth_date = '2027';
        fact(b, ids.lan, 'birthYear').value_json = '2027';
        rehash(b, ids.lan);
      },
    ],
    // What the commands require of a meeting held, read with the other values.
    [
      'VALUE: a meeting held with no next step',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).next_step = null),
    ],
    [
      'VALUE: a meeting held with an empty next step',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).next_step = ''),
    ],
    [
      'VALUE: a meeting held with a blank next step',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).next_step = '   '),
    ],
    // Optional text of an appointment, deleted or not, as `optionalText` stores it (DR6-72).
    [
      'VALUE: a meeting held whose next step has nothing to see',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).next_step = '\u{3164}\u{85}'),
    ],
    [
      'VALUE: a deleted meeting whose next step has nothing to see',
      (b, ids) => (row(b, 'appointments', (a) => a.customer_id === ids.hoa).next_step = '\u{2800}'),
    ],
    [
      'VALUE: a trigger note with nothing to see',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).trigger_note = '\u{FE0F}'),
    ],
    [
      'VALUE: an empty trigger note, stored as none',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).trigger_note = ''),
    ],
    [
      'VALUE: a trigger note not trimmed',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).trigger_note = ' Hội thảo'),
    ],
    [
      'VALUE: a note with nothing to see',
      (b) => (row(b, 'appointments', (a) => a.note !== '').note = '\u{85}'),
    ],
    [
      'VALUE: a note not trimmed',
      (b) => (row(b, 'appointments', (a) => a.note !== '').note = 'Khách bận '),
    ],
    [
      'VALUE: a next step of a cancelled meeting with nothing to see',
      (b) =>
        Object.assign(
          row(b, 'appointments', (a) => a.rescheduled_from_id !== null),
          { status: 'CANCELLED', next_step: '\u{3164}' },
        ),
    ],
    // Only an outcome writes a next step (NER6-A7).
    [
      'VALUE: a booked appointment with a next step',
      (b) => (row(b, 'appointments', (a) => a.status === 'SCHEDULED').next_step = 'Gặp lại'),
    ],
    [
      'VALUE: a rescheduled appointment with a next step',
      (b) => (row(b, 'appointments', (a) => a.status === 'RESCHEDULED').next_step = 'Gặp lại'),
    ],
    [
      'VALUE: a deleted booked appointment with a next step',
      (b) =>
        Object.assign(
          row(b, 'appointments', (a) => a.status === 'SCHEDULED'),
          { deleted_at: DELETED, next_step: 'Gặp lại' },
        ),
    ],
    [
      '2: a stage other than the latest live transition’s',
      (b, ids) => (row(b, 'customers', (c) => c.id === ids.lan).stage = 'N1'),
    ],
    // Spec Phase 5 §7.3: its rules 1–4 are rules 11–14 here; what the table's CHECK refuses while
    // loading is CHECK.
    [
      '11: an analysis of another customer’s KYC version',
      (b, ids) => (analysis(b, ids.accepted).customer_id = ids.hoa),
    ],
    [
      'UNIQUE: two analyses of a customer with the same seq',
      (b, ids) => (analysis(b, ids.rejected).seq = 1),
    ],
    [
      'CHECK: an analysis in extraction mode',
      (b, ids) => (analysis(b, ids.accepted).mode = 'extraction'),
    ],
    [
      'CHECK: an analysis at another gate than its mode’s',
      (b, ids) => (analysis(b, ids.accepted).gate_state = 'PROFILE_DISCOVERY'),
    ],
    ['CHECK: an analysis pending', (b, ids) => (analysis(b, ids.accepted).status = 'PENDING')],
    ['CHECK: an unknown provider', (b, ids) => (analysis(b, ids.rejected).provider = 'OPENAI')],
    ['CHECK: an unknown reasoning', (b, ids) => (analysis(b, ids.rejected).reasoning = 'MAX')],
    ['CHECK: Mock with a model', (b, ids) => (analysis(b, ids.accepted).model = 'glm-5.3')],
    ['CHECK: Mock with a reasoning', (b, ids) => (analysis(b, ids.accepted).reasoning = 'LOW')],
    ['CHECK: Mock with token counts', (b, ids) => (analysis(b, ids.accepted).prompt_tokens = 0)],
    [
      'CHECK: a model’s analysis with no model',
      (b, ids) => (analysis(b, ids.rejected).model = null),
    ],
    [
      'CHECK: a model’s analysis with no reasoning',
      (b, ids) => (analysis(b, ids.rejected).reasoning = null),
    ],
    ['CHECK: ChatGPT web with a model', (b, ids) => (analysis(b, ids.web).model = 'gpt-5')],
    ['CHECK: ChatGPT web with a reasoning', (b, ids) => (analysis(b, ids.web).reasoning = 'HIGH')],
    [
      'CHECK: ChatGPT web with token counts',
      (b, ids) => (analysis(b, ids.web).completion_tokens = 0),
    ],
    [
      '12: ChatGPT web with a prompt version not ending in +web@<n>',
      (b, ids) => (analysis(b, ids.web).prompt_version = 'analysis@1'),
    ],
    ['12: a blank model name', (b, ids) => (analysis(b, ids.rejected).model = '  ')],
    // DR6-159: blank as `normalizeText` reads it, which `trim` does not see.
    [
      '12: a model name of invisible characters alone',
      (b, ids) => (analysis(b, ids.rejected).model = '\u{200B}\u{3164}'),
    ],
    ['12: a blank prompt version', (b, ids) => (analysis(b, ids.accepted).prompt_version = '')],
    // Across the columns, as `recordAiAnalysis` takes them (DR5-16).
    [
      '12: a prompt version of another mode',
      (b, ids) => (analysis(b, ids.accepted).prompt_version = 'discovery@1'),
    ],
    [
      '12: a ChatGPT web prompt version of another mode',
      (b, ids) => (analysis(b, ids.web).prompt_version = 'x+web@1'),
    ],
    [
      '12: a ChatGPT web prompt version on an OpenCode analysis',
      (b, ids) => (analysis(b, ids.rejected).prompt_version = 'analysis@1+web@1'),
    ],
    // English (A8a): both parts in one language, still the prompt of the analysis's own mode.
    [
      '12: an English prompt in the Vietnamese ChatGPT web wrapper',
      (b, ids) => (analysis(b, ids.web).prompt_version = 'analysis-en@1+web@1'),
    ],
    [
      '12: a Vietnamese prompt in the English ChatGPT web wrapper',
      (b, ids) => (analysis(b, ids.web).prompt_version = 'analysis@7+web-en@1'),
    ],
    [
      '12: an English prompt version of another mode',
      (b, ids) => (analysis(b, ids.accepted).prompt_version = 'discovery-en@1'),
    ],
    [
      '12: the English extraction prompt, which no analysis has',
      (b, ids) => (analysis(b, ids.accepted).prompt_version = 'extraction-en@1'),
    ],
    ['12: a model name too long', (b, ids) => (analysis(b, ids.rejected).model = 'g'.repeat(101))],
    [
      '12: an analysis rejected without the retry',
      (b, ids) => {
        const rejected = analysis(b, ids.rejected);
        rejected.attempts = 1;
        const reports = JSON.parse(String(rejected.validator_json)) as unknown[];
        rejected.validator_json = JSON.stringify(reports.slice(1));
      },
    ],
    [
      '13: an analysis accepted after a last attempt with issues',
      (b, ids) =>
        (analysis(b, ids.accepted).validator_json = JSON.stringify([
          { attempt: 1, errors: [{ code: 'V3', path: 'needs[0].text', detail: 'cụm cấm' }] },
        ])),
    ],
    // sql.js would cut the text at a NUL (DR5-14).
    [
      'VALUE: a rejected raw output with a NUL',
      (b, ids) => (analysis(b, ids.rejected).raw_output = `a\0${'b'.repeat(30_000)}`),
    ],
    ['VALUE: a model name with a NUL', (b, ids) => (analysis(b, ids.rejected).model = 'glm\0-5.3')],
    // DR6-137: refused while loading, before rule 12, which reads them as the command does.
    [
      'VALUE: a model name with a lone surrogate half',
      (b, ids) => (analysis(b, ids.rejected).model = `${'x'.repeat(99)}\uD800`),
    ],
    [
      'VALUE: a model name starting with U+FEFF',
      (b, ids) => (analysis(b, ids.rejected).model = '\u{FEFF}alpha'),
    ],
    // Only the value check holds the token counts: their CHECK takes any number ≥ 0 (DR6-59).
    [
      'VALUE: a fraction of a prompt token',
      (b, ids) => (analysis(b, ids.rejected).prompt_tokens = 1.5),
    ],
    [
      'VALUE: a fraction of a completion token',
      (b, ids) => (analysis(b, ids.rejected).completion_tokens = 300.5),
    ],
    [
      'VALUE: a meeting note with a NUL',
      (b, ids) => (row(b, 'appointments', (a) => a.id === ids.met).note = 'Gặp\0 lại'),
    ],
    // DR6-49: names and KYC text as the commands store them, white space and invisible characters
    // included.
    ['VALUE: a team name ending in U+200B', (b) => (b.tables.teams![0]!.name += '​')],
    [
      'VALUE: a team name with a lone surrogate half',
      (b) => (b.tables.teams![0]!.name += '\uD800'),
    ],
    [
      'VALUE: a customer name with two spaces in a row',
      (b, ids) => (row(b, 'customers', (c) => c.id === ids.lan).name = 'Nguyễn  Lan'),
    ],
    [
      'VALUE: a KYC note with a space at the end of a line',
      (b, ids) => (kycNote(b, ids).text = 'Du học 2029 \nCon thứ hai'),
    ],
    [
      'VALUE: a KYC text value of invisible characters only',
      (b, ids) =>
        b.tables.kyc_facts!.push({
          ...childrenCounts(b, ids)[0]!,
          id: 'blank-residence',
          seq: 999,
          field: 'residence',
          value_json: '"\\u200b"',
          status: 'active',
        }),
    ],
    ...['0', '1800', '2101', '999999'].map((year): [string, (b: BackupJson, ids: Ids) => void] => [
      `VALUE: a birth year of ${year}, which no profile writes (D2, NER6-A5)`,
      (b, ids) => conflictWithoutProfile(b, ids, 'birthYear', ['1985', year]),
    ]),
    [
      'VALUE: a gender no profile writes (D2, NER6-A5)',
      (b, ids) => conflictWithoutProfile(b, ids, 'gender', ['"Nam"', '"Khác"']),
    ],
    // DR6-105: the instant of the deletion, written otherwise than the app writes it; the restore
    // and Thùng rác would not find the transition the meeting withdrew (CL3-A28).
    [
      'VALUE: a transition withdrawn at its meeting’s deletion, the instant with six decimals',
      (b, ids) => {
        const withdrawn = transition(b, ids.hoa, 2);
        withdrawn.deleted_at = String(withdrawn.deleted_at).replace('Z', '000Z');
      },
    ],
    ['13: an input that is not JSON', (b, ids) => (analysis(b, ids.accepted).input_json = '{')],
    [
      '13: a validator report that is not JSON',
      (b, ids) => (analysis(b, ids.rejected).validator_json = 'V1'),
    ],
    [
      '13: a rejected output that is not JSON',
      (b, ids) => (analysis(b, ids.rejected).output_json = '{"hypotheses":'),
    ],
    [
      '13: an accepted output that is JSON null',
      (b, ids) => (analysis(b, ids.accepted).output_json = 'null'),
    ],
    [
      '13: an accepted output its mode’s schema refuses',
      (b, ids) =>
        (analysis(b, ids.accepted).output_json = JSON.stringify({ ...OUTPUT, needs: [] })),
    ],
    // G5 §13.3 (Owner 23/10/2026): an output as the app writes it, so none brings in a large text.
    [
      '13: an accepted output with white space the app does not write',
      (b, ids) => (analysis(b, ids.accepted).output_json = JSON.stringify(OUTPUT, null, 1)),
    ],
    [
      '13: an accepted output with a key its schema leaves out',
      (b, ids) =>
        (analysis(b, ids.accepted).output_json = JSON.stringify({ ...OUTPUT, extra: 'x' })),
    ],
    [
      '13: an accepted output with U+FEFF at both ends of a text',
      (b, ids) => {
        const themes = [{ text: '\u{FEFF}Gia đình\u{FEFF}', evidence: ['F3'] }];
        analysis(b, ids.accepted).output_json = JSON.stringify({ ...OUTPUT, themes });
      },
    ],
    [
      '13: an accepted output with its keys in another order',
      (b, ids) => {
        const reversed = Object.fromEntries(Object.entries(OUTPUT).reverse());
        analysis(b, ids.accepted).output_json = JSON.stringify(reversed);
      },
    ],
    [
      '13: an accepted output without a value its schema fills in',
      (b, ids) => {
        const rest = Object.entries(OUTPUT).filter(([key]) => key !== 'personalityNotes');
        analysis(b, ids.accepted).output_json = JSON.stringify(Object.fromEntries(rest));
      },
    ],
    [
      '13: a rejected output with white space the app does not write',
      (b, ids) => (analysis(b, ids.rejected).output_json = '{"hypotheses": []}'),
    ],
    [
      '13: a rejected output with a key twice',
      (b, ids) => (analysis(b, ids.rejected).output_json = '{"hypotheses":[],"hypotheses":[]}'),
    ],
    ...['[]', '"x"', '1', 'null'].map((json): [string, (b: BackupJson, ids: Ids) => void] => [
      `13: a rejected output that is not an object: ${json}`,
      (b, ids) => (analysis(b, ids.rejected).output_json = json),
    ]),
    [
      '13: a rejected output longer than 20 000 characters as stored',
      (b, ids) =>
        (analysis(b, ids.rejected).output_json = JSON.stringify({ x: '😀'.repeat(19_993) })),
    ],
    [
      '13: an accepted output whose text hides 650 000 invisible characters (G5 §11.5, DR6-77)',
      (b, ids) => {
        const invisible = String.fromCodePoint(0x200b).repeat(650_000);
        const themes = [
          { text: `${'a'.repeat(150)}${invisible}${'a'.repeat(150)}`, evidence: ['F3'] },
        ];
        analysis(b, ids.accepted).output_json = JSON.stringify({ ...OUTPUT, themes });
      },
    ],
    [
      '13: evidence of a fact the input does not have',
      (b, ids) => {
        const themes = [{ text: 'Gia đình', evidence: ['F2'] }];
        analysis(b, ids.accepted).output_json = JSON.stringify({ ...OUTPUT, themes });
      },
    ],
    [
      '13: evidence in the personality notes of a fact the input does not have',
      (b, ids) => {
        const notes = [{ system: 'ESOTERIC', text: 'Tuổi Thìn', evidence: ['F1', 'F9'] }];
        analysis(b, ids.accepted).output_json = JSON.stringify({
          ...OUTPUT,
          personalityNotes: notes,
        });
      },
    ],
    [
      '13: an input that is not an analysis input',
      (b, ids) => (analysis(b, ids.accepted).input_json = JSON.stringify({ facts: 'F1, F3' })),
    ],
    [
      '13: an input with no conflict warnings',
      (b, ids) => setInput(analysis(b, ids.accepted), { ...INPUT, conflictWarnings: undefined }),
    ],
    [
      '13: an input whose analysis day is not yyyy-mm-dd',
      (b, ids) => setInput(analysis(b, ids.accepted), { ...INPUT, analysisDate: '26/09/2026' }),
    ],
    [
      '13: an input with a fact confirmed on a day that is not yyyy-mm-dd',
      (b, ids) => {
        const facts = [INPUT.facts[0], { ...INPUT.facts[1], confirmedAt: '2026-09-31' }];
        setInput(analysis(b, ids.accepted), { ...INPUT, facts });
      },
    ],
    [
      '13: an input with a key the app never sends',
      (b, ids) => setInput(analysis(b, ids.accepted), { ...INPUT, fullName: 'Nguyễn Văn A' }),
    ],
    [
      '13: an input of another mode than its analysis',
      (b, ids) => setInput(analysis(b, ids.web), { ...INPUT, mode: 'discovery' }),
    ],
    [
      '13: a rejected analysis whose input is not as the app sends it',
      (b, ids) => setInput(analysis(b, ids.rejected), { ...INPUT, missingCategories: ['GOALS'] }),
    ],
    [
      'CHECK: a rejected analysis with an empty raw output',
      (b, ids) => (analysis(b, ids.rejected).raw_output = ''),
    ],
    ['14: an analysis dated after today', (b, ids) => (analysis(b, ids.rejected).date = TOMORROW)],
    // DR6-160 (Q1 (a), Owner 05/11/2026): a code as `freeCode` writes it, `K-` and four characters
    // of Crockford base32, since Thùng rác tells two customers of a name apart by their code.
    ...(
      [
        ['with a space after it', 'lan', 'K-9A1C '],
        ['with two spaces in it, of a deleted customer', 'kien', 'K-9A  1C'],
        ['in lower case', 'lan', 'K-9a1c'],
        ['of another form', 'lan', 'KH-0001'],
        ['of five characters', 'lan', 'K-9A1CU'],
        ['of three characters', 'kien', 'K-9A1'],
        ['with U, which Crockford base32 leaves out', 'lan', 'K-9A1U'],
        ['with I, L and O', 'lan', 'K-ILO0'],
        ['with a full-width digit', 'lan', 'K-9A1\u{FF11}'],
        // DR6-202: not text at all, which the load refuses before any rule runs.
        ['that is a number', 'lan', 1234],
        ['that is null, of a deleted customer', 'kien', null],
        // Text the database would not read back as it is (`readsBackAsIs`): refused as it loads,
        // with rule 15 still named.
        ['with a NUL', 'lan', 'K-FD\u0000'],
        ['with a lone surrogate half', 'lan', 'K-FDQ\uD800'],
        ['starting with U+FEFF, of a deleted customer', 'kien', '\u{FEFF}K-FDQ2'],
      ] as const
    ).map(([what, who, code]): [string, (b: BackupJson, ids: Ids) => void] => [
      `15: a customer code ${what}`,
      (b, ids) => (row(b, 'customers', (c) => c.id === ids[who]).code = code),
    ]),
  ];

  // DR6-202: the first rule broken, in the order of spec §6 — 15 after 1–14.
  it.each([
    [
      2,
      'a stage not the latest transition, and a customer code in lower case (15)',
      (b: BackupJson, ids: Ids) => {
        row(b, 'customers', (c) => c.id === ids.lan).stage = 'N1';
        row(b, 'customers', (c) => c.id === ids.lan).code = 'K-9a1c';
      },
    ],
    [
      10,
      'a stage change after today, and an analysis after today (14)',
      (b: BackupJson, ids: Ids) => {
        transition(b, ids.lan, 3).date = TOMORROW;
        analysis(b, ids.rejected).date = TOMORROW;
      },
    ],
  ])('names rule %i of a file breaking two: %s', async (rule, _, damage) => {
    const { db, ids } = await history();
    const backup = b(db);
    damage(backup, ids);

    const error = await importBackup(JSON.stringify(backup), { now: db.now }).catch(
      (e: unknown) => e,
    );

    expect(error).toMatchObject({ code: 'BACKUP_INVALID', params: { rule } });
  });

  // DR6-202: rules 10 and 14 by one reading of the clock, so an import across midnight never
  // checks an analysis by the next day and the rest by the day before.
  it('reads today once for rules 10 and 14, across midnight too', async () => {
    const late = new Date(2026, 8, 26, 23, 59, 59, 999);
    const next = new Date(2026, 8, 27, 0, 0, 0, 1);
    const { db: source, ids } = await history();
    const backup = b(source);
    analysis(backup, ids.rejected).date = TOMORROW;
    const { db: copy } = await importBackup(JSON.stringify(backup), { now: () => next });
    let reads = 0;
    const db = await openDatabase({
      bytes: copy.export(),
      now: () => (reads++ === 0 ? late : next),
    });
    reads = 0;

    expect(errorOf(() => validateBackupInvariants(db))).toMatchObject({
      code: 'BACKUP_INVALID',
      params: { rule: 14 },
    });
  });

  it.each(broken)('refuses %s, the current database unchanged', async (label, damage) => {
    const { db, persist, ids } = await history();
    const before = db.export();
    const backup = JSON.parse(exportBackup(db)) as BackupJson;
    damage(backup, ids);

    const error = await importBackup(JSON.stringify(backup), { now: db.now }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(DbError);
    const rule = label.split(':')[0];
    expect(error).toMatchObject({ code: 'BACKUP_INVALID' });
    expect((error as DbError).params).toEqual(
      Number.isInteger(Number(rule)) ? { rule: Number(rule) } : undefined,
    );
    expect(db.export()).toEqual(before);
    expect(persist).not.toHaveBeenCalled();
  });
});

/** `history()` exported, changed by `edit`, and imported with the same clock. */
async function imported(edit: (backup: BackupJson, ids: Ids) => void = () => {}) {
  const { db, ids } = await history();
  const policy = b(db).tables.policies![0]!.id as string;
  softDeletePolicy(db, policy);
  const backup = b(db);
  edit(backup, ids);
  const { db: copy } = await importBackup(JSON.stringify(backup), { now: db.now });
  return { db: copy, ids, policy };
}

const b = (db: Awaited<ReturnType<typeof history>>['db']) =>
  JSON.parse(exportBackup(db)) as BackupJson;

// DR-25: rule 10 lets a deleted record lie ahead; restoring it checks its dates again, so the
// command never brings back a live record the import would refuse.
describe('restoring a deleted record dated after today', () => {
  it('refuses a meeting held or missed after today, and restores one held today', async () => {
    const met =
      (date: string, status = 'MET') =>
      (backup: BackupJson, ids: Ids) => {
        Object.assign(
          row(backup, 'appointments', (a) => a.customer_id === ids.hoa),
          { date, status },
          status === 'MET' ? {} : { stage_after: null, next_step: null },
        );
        // What its deletion withdrew is its own move (rule 4): on its day, none when missed.
        if (status === 'MET') transition(backup, ids.hoa, 2).date = date;
        else remove(backup, 'stage_transitions', (t) => t.customer_id === ids.hoa && t.seq === 2);
      };
    for (const [date, status] of [
      [TOMORROW, 'MET'],
      [TOMORROW, 'NO_SHOW'],
    ] as const) {
      const { db, ids } = await imported(met(date, status));
      const id = row(b(db), 'appointments', (a) => a.customer_id === ids.hoa).id as string;
      expect(codeOf(() => restoreAppointment(db, id))).toBe('OUTCOME_IN_FUTURE');
      await expect(importBackup(exportBackup(db), { now: db.now })).resolves.toBeDefined();
    }

    const { db, ids } = await imported(met(TODAY));
    const id = row(b(db), 'appointments', (a) => a.customer_id === ids.hoa).id as string;
    restoreAppointment(db, id);
    expect(byId(listAppointments(db), id)?.date).toEqual(day(26));
  });

  it('refuses a policy submitted or issued after today', async () => {
    const policyRow = (backup: BackupJson) => backup.tables.policies![0]!;
    const submitted = await imported((backup) => (policyRow(backup).submitted_date = TOMORROW));
    expect(codeOf(() => restorePolicy(submitted.db, submitted.policy))).toBe('DATE_IN_FUTURE');

    const issued = await imported((backup) =>
      Object.assign(policyRow(backup), { issued_date: TOMORROW, issued_fyp: 20_000_000 }),
    );
    expect(codeOf(() => restorePolicy(issued.db, issued.policy))).toBe('DATE_IN_FUTURE');

    // B1a: and cancelled after today, which the import lets a deleted policy be.
    const cancelled = await imported((backup) =>
      Object.assign(policyRow(backup), {
        issued_date: TODAY,
        issued_fyp: 20_000_000,
        cancelled_date: TOMORROW,
      }),
    );
    expect(errorOf(() => restorePolicy(cancelled.db, cancelled.policy))).toMatchObject({
      code: 'DATE_IN_FUTURE',
      params: { date: '27/09/2026', field: 'cancelled' },
    });

    const fine = await imported();
    restorePolicy(fine.db, fine.policy);
    await expect(importBackup(exportBackup(fine.db), { now: fine.db.now })).resolves.toBeDefined();
  });
});

// DR-34: a `seq` the import takes is a safe integer, and a command never writes one past it.
describe('seq stays a safe integer', () => {
  const LAST = Number.MAX_SAFE_INTEGER;

  it('refuses a seq past the safe integers on import', async () => {
    const { db, ids } = await history();
    for (const table of ['stage_transitions', 'kyc_notes', 'kyc_facts', 'kyc_versions']) {
      const backup = b(db);
      row(backup, table, (r) => r.customer_id === ids.lan).seq = LAST + 1;
      const error = await importBackup(JSON.stringify(backup), { now: db.now }).catch(
        (e: unknown) => e,
      );
      expect(error).toMatchObject({ code: 'BACKUP_INVALID' });
    }
  });

  it('refuses a command that would number past the last safe integer, writing nothing', async () => {
    const { db, ids } = await imported((backup, ids) => {
      transition(backup, ids.lan, 3).seq = LAST;
      backup.tables.kyc_notes!.filter((n) => n.customer_id === ids.lan).at(-1)!.seq = LAST;
    });
    const before = db.export();

    expect(codeOf(() => changeStageManually(db, ids.lan, { to: 'N1', date: day(26) }))).toBe(
      'SEQ_LIMIT',
    );
    expect(codeOf(() => addKycNote(db, ids.lan, { text: 'Thêm', date: day(26) }))).toBe(
      'SEQ_LIMIT',
    );
    expect(db.export()).toEqual(before);
  });
});

describe('importBackup — a file the app wrote from an imported one', () => {
  it('imports again after each main command ran on the imported demo data', async () => {
    // 11:00 UTC as `setup()`: 15/09 local from UTC−11 to UTC+12 (DR-15, DR6-92).
    const now = () => new Date(Date.UTC(2026, 8, 15, 11, 0, 0));
    const seeded = await openDatabase({ now });
    seedDemoData(seeded, { anchorDate: day(15), seed: 2 });
    const { db } = await importBackup(exportBackup(seeded), { now });
    const first = (sql: string) => db.sqlite.exec(`${sql} LIMIT 1`)[0]!.values[0]!.map(String);
    const [rmId] = first("SELECT id FROM people WHERE role = 'RM' AND deleted_at IS NULL");
    const [tlId] = first("SELECT id FROM people WHERE role = 'TL' AND deleted_at IS NULL");
    // A meeting whose transition is still its customer's latest, so deleting it withdraws it.
    const [metId] = first(
      `SELECT a.id FROM appointments a
       JOIN stage_transitions t ON t.appointment_id = a.id AND t.deleted_at IS NULL
       JOIN customers c ON c.id = a.customer_id AND c.deleted_at IS NULL
       WHERE a.deleted_at IS NULL AND t.seq = (SELECT MAX(seq) FROM stage_transitions
         WHERE customer_id = t.customer_id AND deleted_at IS NULL)`,
    );
    const [factId, conflictCustomerId] = first(
      `SELECT f.id, f.customer_id FROM kyc_facts f
       JOIN customers c ON c.id = f.customer_id AND c.deleted_at IS NULL
       WHERE f.status = 'conflict'`,
    );

    const lan = createCustomer(db, {
      name: 'Lan',
      rmId: rmId!,
      stage: 'N4',
      date: day(14),
      birthDate: { year: 1984 },
      gender: 'FEMALE',
    });
    const meeting = scheduleAppointment(db, {
      customerId: lan.id,
      rmId: rmId!,
      date: day(15),
      triggerType: 'REFERRAL',
    });
    recordMeetingOutcome(db, meeting.id, { status: 'MET', stageAfter: 'N3', nextStep: 'Gặp lại' });
    softDeleteAppointment(db, metId!);
    resolveKycConflict(db, conflictCustomerId!, { factId: factId!, date: day(15) });
    updatePerson(db, rmId!, { name: 'An Mới' });
    updatePerson(db, tlId!, { name: 'Hà Mới' });
    // The RM gives another birth year; the profile's settles it (D2).
    const flagged = recordKycNote(db, lan.id, {
      text: 'KH nói sinh năm 1985',
      date: day(15),
      facts: [{ field: 'birthYear', value: 1985, conflict: true }],
    });
    expect(flagged.version).not.toBeNull();
    const fromProfile = getKycProfile(db, lan.id).facts.find(
      (f) => f.field === 'birthYear' && f.value === 1984,
    )!;
    resolveKycConflict(db, lan.id, { factId: fromProfile.id, date: day(15) });
    // Staff: the TL leaves the team for a shared role and another takes over; an RM joins, moves
    // to a shared role, is deleted and comes back (rule 9).
    const [teamId] = first(`SELECT team_id FROM people WHERE id = '${tlId}'`);
    updatePerson(db, tlId!, { role: 'BDM', teamId: null });
    createPerson(db, { name: 'Hải', role: 'TL', teamId: teamId! });
    const newcomer = createPerson(db, { name: 'Bảo', role: 'RM', teamId: teamId! });
    updatePerson(db, newcomer.id, { role: 'IS', teamId: null });
    softDeletePerson(db, newcomer.id);
    restorePerson(db, newcomer.id);

    await expect(importBackup(exportBackup(db))).resolves.toBeDefined();
  }, 60_000);
});

/** The row of `table` that `which` picks; the test fails when there is none. */
function row(backup: BackupJson, table: string, which: (row: Row) => boolean): Row {
  const found = backup.tables[table]!.find(which);
  if (!found) throw new Error(`no such row in ${table}`);
  return found;
}

function transition(backup: BackupJson, customerId: string, seq: number): Row {
  return row(backup, 'stage_transitions', (t) => t.customer_id === customerId && t.seq === seq);
}

function analysis(backup: BackupJson, id: string): Row {
  return row(backup, 'ai_analyses', (a) => a.id === id);
}

function setInput(analysisRow: Row, input: object): void {
  analysisRow.input_json = JSON.stringify(input);
}

/** The customer's first fact of the field. */
function fact(backup: BackupJson, customerId: string, field: string): Row {
  return row(backup, 'kyc_facts', (f) => f.customer_id === customerId && f.field === field);
}

/** Lan's note "Hai con", from the RM. */
function kycNote(backup: BackupJson, ids: Ids): Row {
  return row(backup, 'kyc_notes', (n) => n.customer_id === ids.lan && n.text === 'Hai con');
}

/** Lan's two children counts in conflict, 2 then 3. */
function childrenCounts(backup: BackupJson, ids: Ids): Row[] {
  const facts = backup.tables.kyc_facts!.filter(
    (f) => f.customer_id === ids.lan && f.field === 'childrenCount',
  );
  expect(facts.map((f) => [f.value_json, f.status])).toEqual([
    ['2', 'conflict'],
    ['3', 'conflict'],
  ]);
  return facts;
}

/** A third children count of Lan's joining the conflict, with `valueJson`. */
function thirdChildrenCount(backup: BackupJson, ids: Ids, valueJson: string): void {
  const second = childrenCounts(backup, ids)[1]!;
  const seq = Math.max(...backup.tables.kyc_facts!.map((f) => f.seq as number)) + 1;
  backup.tables.kyc_facts!.push({ ...second, id: 'third-count', seq, value_json: valueJson });
  rehash(backup, ids.lan);
}

/** The customer's KYC version `seq`. */
function kycVersion(backup: BackupJson, customerId: string, seq: number): Row {
  return row(backup, 'kyc_versions', (v) => v.customer_id === customerId && v.seq === seq);
}

/**
 * The hash of the customer's latest KYC version worked out again on the facts as edited, as the
 * KYC command that changed them would have recorded it (rule 7, S-1).
 */
function rehash(backup: BackupJson, customerId: string): void {
  const facts = backup.tables.kyc_facts!.filter((f) => f.customer_id === customerId);
  const versions = backup.tables.kyc_versions!.filter((v) => v.customer_id === customerId);
  const latest = Math.max(...versions.map((v) => Number(v.seq)));
  kycVersion(backup, customerId, latest).hash = storedKycHash(facts);
}

const DELETED = '2026-09-26T08:00:00.000Z';

/** Adds a met appointment of Lan's on `date` that moved no stage, kept in `stage` (T-232). */
function keptMeeting(backup: BackupJson, ids: Ids, date: string, stage: string): void {
  const met = row(backup, 'appointments', (a) => a.id === ids.met);
  backup.tables.appointments!.push({ ...met, id: 'kept', date, stage_after: stage });
}

/** Adds a copy of a person's row with `changes`, and returns it. */
function person(backup: BackupJson, copyOf: string, changes: Row): Row {
  const added = { ...row(backup, 'people', (p) => p.id === copyOf), ...changes };
  backup.tables.people!.push(added);
  return added;
}

/**
 * Lan's birth year or gender from the profile turned to a conflict: the profile's fact with the
 * first value, against the second from the RM's note.
 */
function profileConflict(
  backup: BackupJson,
  ids: Ids,
  field: 'birthYear' | 'gender',
  [systemValue, flagged]: [string, string],
): void {
  const system = fact(backup, ids.lan, field);
  Object.assign(system, { status: 'conflict', value_json: systemValue });
  const note = row(backup, 'kyc_notes', (n) => n.customer_id === ids.lan && n.source === 'RM');
  const seq = Math.max(
    ...backup.tables.kyc_facts!.filter((f) => f.customer_id === ids.lan).map((f) => Number(f.seq)),
  );
  backup.tables.kyc_facts!.push({
    ...system,
    id: 'flagged',
    note_id: note.id,
    seq: seq + 1,
    value_json: flagged,
  });
  rehash(backup, ids.lan);
}

/** Values of `field` in conflict for Hoa, from her RM's note, and the version they make (rule 7). */
function conflictWithoutProfile(backup: BackupJson, ids: Ids, field: string, values: string[]) {
  const note = row(backup, 'kyc_notes', (n) => n.customer_id === ids.hoa);
  const hoa = { customer_id: ids.hoa, note_id: note.id, field };
  const conflict = { ...fact(backup, ids.lan, 'childrenCount'), ...hoa, status: 'conflict' };
  for (const [i, value_json] of values.entries()) {
    backup.tables.kyc_facts!.push({ ...conflict, id: `f${i}`, seq: i + 1, value_json });
  }
  const version = { ...kycVersion(backup, ids.lan, 1), id: 'v', customer_id: ids.hoa };
  backup.tables.kyc_versions!.push(version);
  rehash(backup, ids.hoa);
}

/**
 * Adds Lan's occupation from the profile's `SYSTEM` note with `status`; a superseded one is
 * followed by the RM's, so the trường stays settled.
 */
function occupationFromProfile(backup: BackupJson, ids: Ids, status: string): void {
  const facts = backup.tables.kyc_facts!;
  const base = fact(backup, ids.lan, 'birthYear');
  const seq = Math.max(...facts.filter((f) => f.customer_id === ids.lan).map((f) => Number(f.seq)));
  const occupation = { ...base, field: 'occupation', value_json: '"Bác sĩ"' };
  facts.push({ ...occupation, id: 'from-profile', seq: seq + 1, status });
  if (status === 'superseded') {
    const note = row(backup, 'kyc_notes', (n) => n.customer_id === ids.lan && n.source === 'RM');
    facts.push({
      ...occupation,
      id: 'from-note',
      seq: seq + 2,
      note_id: note.id,
      status: 'active',
    });
  }
}

function remove(backup: BackupJson, table: string, which: (row: Row) => boolean): void {
  const rows = backup.tables[table]!;
  rows.splice(rows.indexOf(row(backup, table, which)), 1);
}
