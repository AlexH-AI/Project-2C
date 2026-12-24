import {
  buildAnalysisInput,
  KYC_LABELS,
  mockAnalysisOutput,
  mockDiscoveryOutput,
  PROMPT_VERSIONS_BY_LANGUAGE,
  type AnalysisInput,
  type AnalysisLocale,
} from '@p2c/ai/schema';
import {
  APPOINTMENT_STATUSES,
  calendarDate,
  compareDates,
  CURRENCIES,
  CURRENCY_CODES,
  daysBetween,
  evaluateKycGate,
  formatIsoDate,
  KYC_GATE_STATES,
  searchText,
  toHex,
  weekdayOf,
  type KycCategory,
  type KycField,
} from '@p2c/domain';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { listAiAnalyses, type AiAnalysisView } from './ai-analyses';
import { listAppointments } from './appointments';
import { isFee } from './common';
import { listCustomers, listStageTransitions } from './customers';
import { openDatabase, type Database } from './database';
import { getKycProfile } from './kyc';
import { listPolicies } from './policies';
import { APPOINTMENT_TRIGGERS } from './schema';
import { seedDemoData, type SeedOptions } from './seed';
import { ENGLISH_SAMPLE } from './seed-data-en';
import { getCurrency } from './settings';
import { createTeam, listPeople, listTeams, listTeamTargets } from './team';
import { codeOf } from './test-support';
import { listTrash } from './trash';
// @ts-expect-error This package declares only `*.sql?raw` (sql-raw.d.ts); Vite reads any file so.
import seedSource from './seed.ts?raw';
// @ts-expect-error As above: the words of the sample data, as written.
import seedDataSource from './seed-data.ts?raw';
// @ts-expect-error As above: the words of the English sample data (G-06a).
import seedDataEnSource from './seed-data-en.ts?raw';

const ANCHOR = calendarDate(2026, 9, 15);
// A seed is slow, the more so when other test files run in parallel: 60 s made `pnpm verify` flaky
// (T-095). Only the timeout moved, no assertion changed.
const SLOW = 180_000;

/**
 * SHA-256 of every business row, in insertion order — equal hashes mean the same data. The prompt
 * version of an analysis counts as one mark: the Mock analyses carry `PROMPT_VERSIONS`, which a G5
 * round moves on purpose and the test of the analyses pins (T-288).
 */
async function contentHash(db: Database): Promise<string> {
  const lines: string[] = [];
  const tables = db.sqlite.exec(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN ('schema_migrations', 'sqlite_sequence') ORDER BY name",
  );
  for (const [name] of tables[0]!.values) {
    lines.push(`#${String(name)}`);
    const query = `SELECT * FROM "${String(name)}" ORDER BY rowid`;
    for (const { columns, values } of db.sqlite.exec(query)) {
      const version = name === 'ai_analyses' ? columns.indexOf('prompt_version') : -1;
      for (const row of values) {
        lines.push(JSON.stringify(version < 0 ? row : row.with(version, '<prompt version>')));
      }
    }
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines.join('\n')));
  return toHex(new Uint8Array(digest));
}

/** Rows of each business table, live and deleted. */
function rowCounts(db: Database): Record<string, number> {
  const tables = db.sqlite.exec(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN ('schema_migrations', 'sqlite_sequence') ORDER BY name",
  );
  return Object.fromEntries(
    tables[0]!.values.map(([name]) => [
      String(name),
      Number(db.sqlite.exec(`SELECT COUNT(*) FROM "${String(name)}"`)[0]!.values[0]![0]),
    ]),
  );
}

/** `seedDemoData` of seed 1 on ANCHOR as it was before the scale options (T-216). */
const DEMO_ROW_COUNTS = {
  ai_analyses: 63,
  appointment_coordinators: 899,
  appointments: 6229,
  customers: 1200,
  kyc_facts: 10383,
  kyc_notes: 4195,
  kyc_versions: 9726,
  people: 36,
  policies: 988,
  settings: 1,
  stage_transitions: 3309,
  team_targets: 12,
  teams: 3,
};
// T-232 moved it with one more read of the seed's ticking clock per stage change (stamps and ids);
// T-237, T-257 and T-277 with the prompt version of the Mock analyses (`@2`, DR6-18; `@3`; `@4`),
// until T-288 took that version as one mark (`contentHash`); T-399 with one read fewer per stage
// change, as the check of the met meetings no longer reads today (stamps and ids; Owner 08/11/2026).
// The hash of the data seeded at UTC. From UTC+12 noon UTC is already the next day, so `middayOf`
// takes local noon and every stamp and the time of every id move back 12–14 hours (DR-15); from
// UTC−12 to UTC+11 the data is the very data of UTC.
// A2 (T-432) moved it on purpose: the same rows, with RM in place of the role and note source RE.
// G-04 (T-442) on purpose too: the same rows, and the currency key the seed writes (ADR-0018 §7).
// B1a (T-486) on purpose: the column of the cancellation day, and one issued policy in 20 cancelled
// with a stream and a clock of its own — every other value of every row as it was, apart from the
// updated_at of the cancelled policies.
// C3 (T-497) on purpose: the two columns of a team's colour and icon, given to two teams.
// D1 (T-500) on purpose: the stamp of a case size and the KPI tháng, with a stream and a clock of
// their own; the 54 meetings moved to a Sunday booked on the Saturday before (D-c), their outcome
// recorded on the Sunday as before — every other value of every row as it was.
// D3 (T-536) on purpose: the clock of the case sizes and the KPI tháng, now the booking of the
// appointment or the day before the anchor day — the stamp of a case size, the updated_at of
// its appointment and the stamps of the KPI tháng; every other value of every row as it was.
const DEMO_HASH = 'd4b843b6973548f8caf48393c777c5d4c69f8568cbcc6c5656fb26fb8d515ac4';

async function seeded(seed: number, anchorDate = ANCHOR, options: Partial<SeedOptions> = {}) {
  const persist = vi.fn();
  const db = await openDatabase({ persist });
  persist.mockClear();
  seedDemoData(db, { anchorDate, seed, ...options });
  return { db, persist };
}

/** A small simulation, quick to seed several times. */
const SMALL = { teams: 2, rmsPerTeam: 2, customersPerRm: 10, meetingDays: [3, 4] } as const;

/** Every day the data records, by table — what must not move with the machine's time zone. */
function recordedDays(db: Database): unknown[] {
  return db.sqlite
    .exec(
      `SELECT 'note', created_date FROM kyc_notes UNION ALL SELECT 'version', date FROM kyc_versions
       UNION ALL SELECT 'stage', date FROM stage_transitions UNION ALL SELECT 'meeting', date FROM appointments
       ORDER BY 1, 2`,
    )[0]!
    .values.map((row) => row.join(' '));
}

/** Runs `fn` with the process in `zone`; Vitest gives each test file a process of its own. */
async function inTimeZone<T>(zone: string, fn: () => Promise<T>): Promise<T> {
  vi.stubEnv('TZ', zone);
  try {
    return await fn();
  } finally {
    vi.unstubAllEnvs();
  }
}

/** Each of the Mock `analyses` is what the app writes in a call of `locale`. */
function expectMockAnalyses(
  db: Database,
  analyses: readonly AiAnalysisView[],
  locale: AnalysisLocale,
) {
  const labels = KYC_LABELS[locale.language];
  for (const analysis of analyses) {
    expect(analysis).toMatchObject({ status: 'ACCEPTED', provider: 'MOCK', attempts: 1 });
    // The version the app's prompt has now, as its own analyses carry it (DR6-18).
    expect(analysis.promptVersion).toBe(
      PROMPT_VERSIONS_BY_LANGUAGE[locale.language][analysis.mode],
    );
    expect(formatIsoDate(analysis.date) < '2026-09-15').toBe(true);
    // Each code is `F{seq}` of a fact of the customer, sent under the app's label (prompts §1.1).
    const fieldOf = new Map(
      db.sqlite
        .exec(`SELECT seq, field FROM kyc_facts WHERE customer_id = '${analysis.customerId}'`)[0]!
        .values.map(([seq, field]) => [`F${String(seq)}`, field as KycField]),
    );
    const input = analysis.input as {
      facts: { code: string; field: string }[];
      missingCategories: { code: KycCategory; label: string }[];
    };
    for (const fact of input.facts) {
      const field = fieldOf.get(fact.code)!;
      expect(fact.field).toBe(field === 'birthYear' ? labels.age : labels.field[field]);
    }
    for (const missing of input.missingCategories) {
      expect(missing.label).toBe(labels.category[missing.code]);
    }
    const sent = input.facts.map((f) => f.code);
    const cited = Object.values(analysis.output as Record<string, { evidence: string[] }[]>)
      .flat()
      .flatMap((item) => item.evidence);
    expect(cited.length).toBeGreaterThan(0);
    expect(cited.every((code) => sent.includes(code))).toBe(true);
    // The answer of the app's Mock to that input, word for word (DR5-18).
    const mock = analysis.mode === 'analysis' ? mockAnalysisOutput : mockDiscoveryOutput;
    const missing = input.missingCategories.map((category) => category.code);
    expect(analysis.output).toEqual(mock(sent, missing, locale.language));
    if (analysis.state !== 'CURRENT') continue;
    // KYC unchanged since: the input the app would send for that day (DR5-18).
    const profile = getKycProfile(db, analysis.customerId);
    const gate = evaluateKycGate(profile.facts);
    expect(analysis.input).toEqual(buildAnalysisInput(profile, gate, analysis.date, locale));
  }
}

describe('seedDemoData', () => {
  it(
    'writes the same data for the same anchor day and seed, and other data for another seed',
    async () => {
      const first = await seeded(1);
      const second = await seeded(1);
      const other = await seeded(2);
      expect(await contentHash(second.db)).toBe(await contentHash(first.db));
      expect(await contentHash(other.db)).not.toBe(await contentHash(first.db));
      // The demo before the load data (T-216): no scale given, the very rows it had, seeded at UTC
      // as DEMO_HASH is. A change of schema or of the demo itself moves these pins on purpose;
      // nothing else should.
      const utc = await inTimeZone('UTC', () => seeded(1));
      expect(rowCounts(utc.db)).toEqual(DEMO_ROW_COUNTS);
      expect(await contentHash(utc.db)).toBe(DEMO_HASH);
      // DR-15: at UTC+14 noon UTC is already the next day, yet a profile change keeps its day.
      const east = await inTimeZone('Pacific/Kiritimati', () => seeded(1));
      expect(recordedDays(east.db)).toEqual(recordedDays(first.db));
    },
    SLOW,
  );

  // G-06a: the currency picks the sample set; none given is VND, the Vietnamese set as before.
  it(
    'seeds in VND when no currency is given, as when VND is',
    async () => {
      const none = await seeded(3, ANCHOR, { scale: SMALL });
      const vnd = await seeded(3, ANCHOR, { scale: SMALL, currency: 'VND' });
      expect(getCurrency(none.db)).toBe('VND');
      expect(await contentHash(vnd.db)).toBe(await contentHash(none.db));
    },
    SLOW,
  );

  describe('on one seeded database', () => {
    let db: Database;
    beforeAll(async () => {
      ({ db } = await seeded(7));
    }, SLOW);

    const near = (actual: number, expected: number) => {
      expect(actual).toBeGreaterThanOrEqual(expected * 0.8);
      expect(actual).toBeLessThanOrEqual(expected * 1.2);
    };

    it('has 3 teams of 1 TL and 10 RM, and one shared IS, BD and BDM', () => {
      const people = listPeople(db);
      const count = (role: string) => people.filter((p) => p.role === role).length;
      expect(
        listTeams(db)
          .map((t) => t.name)
          .sort(),
      ).toEqual(['Bình Minh', 'Hừng Đông', 'Sao Mai']);
      for (const team of listTeams(db)) {
        const members = people.filter((p) => p.teamId === team.id);
        expect(members.filter((p) => p.role === 'TL')).toHaveLength(1);
        expect(members.filter((p) => p.role === 'RM')).toHaveLength(10);
        // C2b: no two of one name in a team, accents and case aside.
        expect(new Set(members.map((p) => searchText(p.name))).size).toBe(members.length);
      }
      expect([count('RM'), count('TL'), count('IS'), count('BD'), count('BDM')]).toEqual([
        30, 3, 1, 1, 1,
      ]);
      for (const role of ['IS', 'BD', 'BDM']) {
        expect(people.find((p) => p.role === role)?.teamId).toBeNull();
      }
    });

    // C3 (ADR-0007 "Team & nhân sự"): two teams in a colour and an icon of the mockup, one default.
    it('gives two teams a colour and an icon, and leaves one in the default look', () => {
      const looks = Object.fromEntries(listTeams(db).map((t) => [t.name, [t.color, t.icon]]));
      expect(looks).toEqual({
        'Sao Mai': ['accent', 'star'],
        'Bình Minh': ['warn', 'sunrise'],
        'Hừng Đông': [null, null],
      });
    });

    it('has about 1,200 customers, 6,000 appointments and 1,000 policies', () => {
      near(listCustomers(db).length, 1200);
      near(listAppointments(db).length, 6000);
      near(listPolicies(db).length, 1000);
    });

    it('covers every appointment status and trigger, reschedules and coordinators', () => {
      const appointments = listAppointments(db);
      const statuses = new Set(appointments.map((a) => a.status));
      const triggers = new Set(appointments.map((a) => a.triggerType));
      expect([...statuses].sort()).toEqual([...APPOINTMENT_STATUSES].sort());
      expect([...triggers].sort()).toEqual([...APPOINTMENT_TRIGGERS].sort());
      expect(appointments.some((a) => a.rescheduledFromId !== null)).toBe(true);
      expect(appointments.some((a) => a.coordinatorIds.length > 0)).toBe(true);
    });

    it('keeps appointments within 12 months before and 2-4 weeks after the anchor day', () => {
      const days = listAppointments(db)
        .map((a) => formatIsoDate(a.date))
        .sort();
      expect(days[0]! >= '2025-09-15').toBe(true);
      expect(days.at(-1)! > '2026-09-29').toBe(true);
      expect(days.at(-1)! <= '2026-10-13').toBe(true);
      const future = listAppointments(db).filter((a) => formatIsoDate(a.date) >= '2026-09-15');
      expect(future.length).toBeGreaterThan(0);
      expect(future.every((a) => a.status === 'SCHEDULED')).toBe(true);
    });

    it('moves customers down, closes them and reopens them to N3', () => {
      const transitions = listStageTransitions(db);
      const rank = (stage: string | null) => ['N4', 'N3', 'N2', 'N1'].indexOf(stage ?? '');
      const moved = transitions.filter((t) => t.from !== null);
      expect(moved.some((t) => rank(t.to) >= 0 && rank(t.to) < rank(t.from))).toBe(true);
      expect(moved.some((t) => t.to === 'ON_HOLD')).toBe(true);
      expect(moved.some((t) => t.to === 'LOST')).toBe(true);
      expect(moved.some((t) => (t.from === 'ON_HOLD' || t.from === 'LOST') && t.to === 'N3')).toBe(
        true,
      );
      expect(moved.some((t) => t.appointmentId === null)).toBe(true);
      const stages = new Set(listCustomers(db).map((c) => c.stage));
      expect([...stages].sort()).toEqual(['LOST', 'N1', 'N2', 'N3', 'N4', 'ON_HOLD']);
    });

    it('issues policies the month after submission, some with an issued FYP set by hand', () => {
      const issued = listPolicies(db).filter((p) => p.issuedDate !== null);
      expect(issued.some((p) => p.issuedDate!.month !== p.submittedDate.month)).toBe(true);
      expect(issued.some((p) => p.issuedFyp !== p.submittedFyp)).toBe(true);
      expect(listPolicies(db).some((p) => p.issuedDate === null)).toBe(true);
    });

    // B1a (spec Phase 6 phản hồi §4.4): about 5% of the issued policies cancelled within 21 days.
    it('cancels 3–7% of the issued policies, 0–21 days after the issue and by the anchor day', () => {
      const issued = listPolicies(db).filter((p) => p.issuedDate !== null);
      const cancelled = issued.filter((p) => p.cancelledDate !== null);
      expect(cancelled.length / issued.length).toBeGreaterThanOrEqual(0.03);
      expect(cancelled.length / issued.length).toBeLessThanOrEqual(0.07);
      const days = cancelled.map((p) => daysBetween(p.issuedDate!, p.cancelledDate!));
      expect(Math.min(...days)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...days)).toBeLessThanOrEqual(21);
      expect(new Set(days).size).toBeGreaterThan(5);
      expect(cancelled.every((p) => compareDates(p.cancelledDate!, ANCHOR) <= 0)).toBe(true);
    });

    it('gives each customer 1-5 KYC notes and covers every gate state and both kinds of conflict', () => {
      const profiles = listCustomers(db).map((c) => getKycProfile(db, c.id));
      for (const { notes } of profiles) {
        const fromRm = notes.filter((n) => n.source === 'RM').length;
        expect(fromRm).toBeGreaterThanOrEqual(1);
        expect(fromRm).toBeLessThanOrEqual(5);
      }
      const gates = profiles.map(({ facts }) => evaluateKycGate(facts));
      for (const state of KYC_GATE_STATES) {
        // Each state is common enough to find on screen: at least 5% of the customers.
        expect(gates.filter((g) => g.state === state).length).toBeGreaterThan(profiles.length / 20);
      }
      expect(
        gates.some((g) => g.warningFields.length > 0 && g.state !== 'CONFLICT_RESOLUTION'),
      ).toBe(true);
      expect(profiles.some(({ facts }) => facts.some((f) => f.status === 'superseded'))).toBe(true);
    });

    it('has a few Mock analyses (spec Phase 5 §7.3), current and stale, citing the facts sent', () => {
      const analyses = listCustomers(db).flatMap((c) => listAiAnalyses(db, c.id));
      expect(analyses.length).toBeGreaterThanOrEqual(10);
      expect(analyses.length).toBeLessThanOrEqual(100);
      expect(new Set(analyses.map((a) => a.mode))).toEqual(new Set(['analysis', 'discovery']));
      expect(analyses.some((a) => a.state === 'CURRENT')).toBe(true);
      // The latest of a customer whose KYC changed since: the panel shows the reminder (§7.2).
      expect(analyses.some((a) => a.state === 'STALE' && a.reminder !== null)).toBe(true);
      expectMockAnalyses(db, analyses, { language: 'vi' });
      // The demo shows the block "Thông tin tham khảo" (P6) as the app's Mock gives it (DS-B2).
      const notes = (a: (typeof analyses)[number]) =>
        (a.output as { personalityNotes: [] }).personalityNotes;
      expect(analyses.some((a) => notes(a).length > 0)).toBe(true);
    });
  });

  it(
    'scales the teams, REs, customers and meetings, and fills Thùng rác on request (T-216)',
    async () => {
      const db = await openDatabase();
      const scale = { teams: 4, rmsPerTeam: 2, customersPerRm: 5, meetingDays: [1, 1] as const };
      seedDemoData(db, { anchorDate: ANCHOR, seed: 1, scale, trash: true });
      expect(
        listTeams(db)
          .map((t) => t.name)
          .sort(),
      ).toEqual(['Bình Minh', 'Hừng Đông', 'Sao Mai', 'Sao Mai 2']);
      const people = listPeople(db);
      expect(people.filter((p) => p.role === 'TL')).toHaveLength(4);
      expect(people.filter((p) => p.role === 'RM')).toHaveLength(8);
      // At most one meeting booked a week for each RM (besides those moved there), most weeks one.
      const start = Date.UTC(2025, 8, 15);
      const booked = listAppointments(db).filter((a) => a.rescheduledFromId === null);
      const weeks = booked.map((a) => {
        const day = Date.UTC(a.date.year, a.date.month - 1, a.date.day);
        return `${a.rmId} ${Math.floor((day - start) / (7 * 86_400_000))}`;
      });
      expect(new Set(weeks).size).toBe(weeks.length);
      expect(booked.length).toBeGreaterThan((8 * 56) / 2);

      const trash = listTrash(db).map((row) => ({
        kind: row.kind,
        name: 'name' in row ? row.name : row.owner.customer!.name,
        code: row.blocked?.code,
      }));
      const [customer] = trash.filter((row) => row.kind === 'customer');
      expect(customer).toBeDefined();
      expect(listCustomers(db)).toHaveLength(40 - 1);
      // Deleted on the anchor day, the customer last, after its appointment and policy.
      expect(trash).toEqual(
        expect.arrayContaining([
          { kind: 'team', name: 'Ánh Dương', code: undefined },
          expect.objectContaining({ kind: 'person', code: 'TEAM_NOT_FOUND' }),
          expect.objectContaining({ kind: 'person', code: undefined }),
          { kind: 'appointment', name: customer!.name, code: 'CUSTOMER_NOT_FOUND' },
          expect.objectContaining({ kind: 'appointment', code: undefined }),
          expect.objectContaining({ kind: 'policy', code: undefined }),
        ]),
      );
      expect(trash.filter((row) => row.kind === 'person')).toHaveLength(3);
      expect(trash.filter((row) => row.kind === 'person' && row.code)).toHaveLength(2);
    },
    SLOW,
  );

  // `fillTrash` takes its leaver to the first RM's team: with none, it threw a TypeError (#566).
  it('refuses a scale without a team or an RM, or with meeting days the wrong way round, writing nothing', async () => {
    const db = await openDatabase();
    const scale = { teams: 1, rmsPerTeam: 1, customersPerRm: 1, meetingDays: [1, 1] as const };

    for (const wrong of [
      { ...scale, teams: 0 },
      { ...scale, rmsPerTeam: 0 },
      { ...scale, meetingDays: [3, 2] as const },
      { ...scale, customersPerRm: 1.5 },
    ]) {
      expect(() =>
        seedDemoData(db, { anchorDate: ANCHOR, seed: 1, scale: wrong, trash: true }),
      ).toThrow(/^The seed needs a team of an RM at least/);
    }

    expect([...listTeams(db), ...listPeople(db)]).toEqual([]);
  });

  it('refuses a database that already has data', async () => {
    const db = await openDatabase();
    createTeam(db, { name: 'Sao Mai' });
    expect(codeOf(() => seedDemoData(db, { anchorDate: ANCHOR, seed: 1 }))).toBe(
      'SEED_DATABASE_NOT_EMPTY',
    );
  });

  it(
    'seeds on the first and the last day of the app, keeping every day in 1900–2100 (DR-35)',
    async () => {
      for (const anchorDate of [calendarDate(1900, 1, 1), calendarDate(2100, 12, 31)]) {
        const { db } = await seeded(1, anchorDate);
        expect(listTeams(db)).toHaveLength(3);
        const days = db.sqlite.exec(
          `SELECT MIN(day), MAX(day) FROM (SELECT date AS day FROM appointments
           UNION ALL SELECT date FROM stage_transitions UNION ALL SELECT created_date FROM kyc_notes)`,
        )[0]!.values[0]!;
        expect(String(days[0]) >= '1900-01-01').toBe(true);
        expect(String(days[1]) <= '2100-12-31').toBe(true);
      }
    },
    SLOW,
  );

  // D-c (Owner 11/11/2026): no appointment on a Sunday, whatever day of the week the anchor is —
  // the weeks of the meetings start from it — and however far a meeting moves (D1).
  it(
    'books no appointment on a Sunday from an anchor on any day of the week',
    async () => {
      const scale = { teams: 1, rmsPerTeam: 3, customersPerRm: 10, meetingDays: [6, 6] as const };
      for (let day = 14; day <= 20; day++) {
        const db = await openDatabase();
        seedDemoData(db, { anchorDate: calendarDate(2026, 9, day), seed: 5, scale });
        const sundays = listAppointments(db).filter((a) => weekdayOf(a.date) === 7);
        expect(listAppointments(db).length).toBeGreaterThan(0);
        expect(
          sundays.map((a) => formatIsoDate(a.date)),
          `anchor ${day}/09`,
        ).toEqual([]);
      }
    },
    SLOW,
  );

  it(
    'saves the file once, after the whole seed',
    async () => {
      const { persist } = await seeded(1);
      expect(persist).toHaveBeenCalledTimes(1);
    },
    SLOW,
  );
});

/** The amounts of `sql`, one a row. */
const amounts = (db: Database, sql: string) =>
  (db.sqlite.exec(sql)[0]?.values ?? []).map(([amount]) => Number(amount));

/** Whether a fee in cents has any (`$12,480.50`), not a whole number of dollars. */
const hasCents = (amount: number) => amount % 100 !== 0;

// G-06a (ADR-0018 §8): the set of the six currencies with cents, in English, its Mock analyses too
// (A8d, English G5 §5.4).
describe('the English sample data', () => {
  let db: Database;
  beforeAll(async () => {
    ({ db } = await seeded(1, ANCHOR, { currency: 'USD' }));
  }, SLOW);

  it('writes its currency, and the records of the Vietnamese demo of the seed', () => {
    expect(getCurrency(db)).toBe('USD');
    // The same simulation draws the same records, in other words and at another scale of money.
    expect(rowCounts(db)).toEqual(DEMO_ROW_COUNTS);
  });

  it('has the Mock analyses of an English call on data in dollars, of both modes, current and stale', () => {
    const analyses = listCustomers(db).flatMap((c) => listAiAnalyses(db, c.id));
    expect(analyses).toHaveLength(63);
    expect(new Set(analyses.map((a) => a.mode))).toEqual(new Set(['analysis', 'discovery']));
    expect(new Set(analyses.map((a) => a.state))).toEqual(new Set(['CURRENT', 'STALE']));
    expect(new Set(analyses.map((a) => a.promptVersion))).toEqual(
      new Set(['analysis-en@1', 'discovery-en@1']),
    );
    expect(analyses.every((a) => (a.input as AnalysisInput).currency === 'USD')).toBe(true);
    expectMockAnalyses(db, analyses, { language: 'en', currency: 'USD' });
  });

  it(
    'writes no Vietnamese letter in its names, notes, facts or analyses, only ASCII, the deleted rows too',
    async () => {
      // Thùng rác has the team the load data closes and the deleted rows: raw SQL reads them all.
      const { db: trash } = await seeded(1, ANCHOR, { scale: SMALL, trash: true, currency: 'USD' });
      // The notes of the profile and their facts (D2) too: the seed writes them in English (G-10).
      const words = (data: Database) =>
        data.sqlite
          .exec(
            `SELECT name FROM teams UNION ALL SELECT name FROM people UNION ALL SELECT name FROM customers
             UNION ALL SELECT trigger_note FROM appointments WHERE trigger_note IS NOT NULL
             UNION ALL SELECT next_step FROM appointments WHERE next_step IS NOT NULL
             UNION ALL SELECT note FROM appointments
             UNION ALL SELECT text FROM kyc_notes UNION ALL SELECT value_json FROM kyc_facts
             UNION ALL SELECT input_json FROM ai_analyses UNION ALL SELECT output_json FROM ai_analyses`,
          )[0]!
          .values.map(([text]) => String(text));
      const closed = trash.sqlite.exec('SELECT name FROM teams WHERE deleted_at IS NOT NULL');
      expect(closed[0]!.values).toHaveLength(1);
      const all = [...words(db), ...words(trash)];
      expect(all.length).toBeGreaterThan(10_000);
      expect(all.filter((text) => /[^\x20-\x7e]/.test(text))).toEqual([]);
    },
    SLOW,
  );

  it('writes fees of a few thousand dollars, a third or so with cents, and a KPI tháng for every team', () => {
    const issued = amounts(db, 'SELECT issued_fyp FROM policies WHERE issued_fyp IS NOT NULL');
    const sizes = amounts(
      db,
      'SELECT expected_case_size FROM appointments WHERE expected_case_size IS NOT NULL',
    );
    const fees = [...amounts(db, 'SELECT submitted_fyp FROM policies'), ...issued, ...sizes];
    expect(issued.some(hasCents)).toBe(true);
    expect(sizes.some(hasCents)).toBe(true);
    expect(fees.some((fee) => !hasCents(fee))).toBe(true);
    expect(fees.filter(hasCents).length / fees.length).toBeGreaterThan(0.2);
    expect(fees.filter(hasCents).length / fees.length).toBeLessThan(0.45);
    expect(fees.every((fee) => isFee(fee, 'USD'))).toBe(true);
    // The scale of the set: $2,250.00 (an issued FYP of 90% of the least) to $25,000.00.
    expect(Math.min(...fees)).toBeGreaterThanOrEqual(225_000);
    expect(Math.max(...fees)).toBeLessThanOrEqual(2_500_000);
    // $250,000.00 to $400,000.00 a month.
    const targets = listTeamTargets(db);
    for (const team of listTeams(db)) {
      const own = targets.filter((target) => target.teamId === team.id).map((t) => t.amount);
      expect(own).toHaveLength(4);
      for (const amount of own) {
        expect(amount).toBeGreaterThanOrEqual(25_000_000);
        expect(amount).toBeLessThanOrEqual(40_000_000);
      }
    }
  });

  it(
    'writes the same data for the same anchor day and seed, in every currency with cents but its code',
    async () => {
      const usd = await seeded(5, ANCHOR, { scale: SMALL, currency: 'USD' });
      const again = await seeded(5, ANCHOR, { scale: SMALL, currency: 'USD' });
      const hash = await contentHash(usd.db);
      expect(await contentHash(again.db)).toBe(hash);
      const others = CURRENCY_CODES.filter((c) => CURRENCIES[c].decimals === 2 && c !== 'USD');
      expect(others).toHaveLength(5);
      for (const currency of others) {
        const { db: other } = await seeded(5, ANCHOR, { scale: SMALL, currency });
        expect(getCurrency(other)).toBe(currency);
        // Every row, its stamps too, but the value of the key and the currency each analysis was
        // sent with (a row of `ai_analyses` takes no update: its trigger goes first).
        const sent = `"currency":"${currency}"`;
        const named = amounts(other, `SELECT instr(input_json, '${sent}') > 0 FROM ai_analyses`);
        expect(named.length, currency).toBeGreaterThan(0);
        expect(named.every(Boolean), currency).toBe(true);
        other.sqlite.run(`UPDATE settings SET value_json = '"USD"' WHERE key = 'currency';
          DROP TRIGGER ai_analyses_no_update;
          UPDATE ai_analyses SET input_json = replace(input_json, '${sent}', '"currency":"USD"')`);
        expect(await contentHash(other), currency).toBe(hash);
      }
    },
    SLOW,
  );
});

/**
 * A number written as the app read a money field before the rule of the two marks (ADR-0018 §5):
 * groups by `.` (`500.000.000`) or a decimal `,` before a unit (`1,5 tỷ`, `1,5 Mil`); or a million
 * as `M` (`1.25M`), a unit of neither language (golden so-va-tien-te.md §6). The field refuses them
 * all, so the sample data never shows one (G-05, kept as a test by G-03b).
 */
const OLD_NUMBER = /\d{1,3}(?:\.\d{3})+|\d,\d{1,2} ?(?:tr|tỷ|K|Mil|Bil)|\d ?M(?![\p{L}\p{N}])/u;

describe('the words of the sample data', () => {
  it('know the numbers written the old way', () => {
    const vietnamese = ['1,5 tỷ', '1,25tr', '500.000.000', '1.500'];
    for (const old of [...vietnamese, '1,5 Mil', '1,25K', '1,5 Bil', '1.25M', '2.5M-7.5M']) {
      expect(OLD_NUMBER.test(`'Thu nhập ${old}'`), old).toBe(true);
    }
    const right = ['1.5 tỷ', '1–2 tỷ', '500,000,000', '1 tỷ', '0.5'];
    for (const written of [...right, '500K-1.25 Mil', '1,250 Mil', 'Over 2.5 Mil', '250K']) {
      expect(OLD_NUMBER.test(`'Thu nhập ${written}'`), written).toBe(false);
    }
  });

  it('write no number the money field now refuses', () => {
    const lines = [seedSource, seedDataSource, seedDataEnSource]
      .flatMap((source: string) => source.split('\n'))
      .filter((line) => OLD_NUMBER.test(line));
    expect(lines).toEqual([]);
  });

  // Any given name may come with any family name, the initial between them aside.
  it('make no known name in English', () => {
    const [given, , family] = ENGLISH_SAMPLE.nameParts;
    const known = [
      ['Henry', 'Lawson'],
      ['Thomas', 'Mitchell'],
      ['Edward', 'Prescott'],
      ['William', 'Prescott'],
      ['Thomas', 'Hughes'],
      ['Sarah', 'Hughes'],
      ['Thomas', 'Clarke'],
      ['Samuel', 'Clarke'],
    ] as const;
    expect(known.filter(([a, b]) => given.includes(a) && family.includes(b))).toEqual([]);
  });
});
