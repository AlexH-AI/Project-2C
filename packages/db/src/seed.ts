/**
 * Simulated data (spec §7, D8): 3 teams of 1 TL + 10 RM with a shared IS, BD and BDM; 12 months of
 * customers, appointments and policies up to the anchor day, and 2-4 weeks of appointments after
 * it. Everything goes through the commands (spec §4), day by day, in one transaction with seeded
 * sources — the same anchor day and seed give the same data on any machine from UTC−12 to UTC+11,
 * and the same days in any time zone (`middayOf`). The load data of spec Phase 6 §5.1
 * (`tools/load-data.mjs`) is the same simulation at a bigger `scale`, with Thùng rác. The currency
 * picks the sample set, its words and the scale of its money (ADR-0018 §8).
 */
import {
  buildAnalysisInput,
  mockAnalysisOutput,
  mockDiscoveryOutput,
  PROMPT_VERSIONS_BY_LANGUAGE,
  type AnalysisLocale,
} from '@p2c/ai/schema';
import {
  addDays,
  calendarDate,
  canShift,
  CURRENCIES,
  daysBetween,
  evaluateKycGate,
  formatIsoMonth,
  isPipelineStage,
  KYC_FIELDS,
  languageFor,
  MAX_YEAR,
  MIN_YEAR,
  periodOf,
  PIPELINE_STAGES,
  searchText,
  shift,
  type CalendarDate,
  type Currency,
  type CurrencyCode,
  type CustomerStage,
  type KycValue,
  type Language,
  type Money,
  type Period,
  type Person,
} from '@p2c/domain';
import { recordAiAnalysis } from './ai-analyses';
import {
  listAppointments,
  recordMeetingOutcome,
  rescheduleAppointment,
  scheduleAppointment,
  setExpectedCaseSize,
  softDeleteAppointment,
} from './appointments';
import {
  changeStageManually,
  createCustomer,
  listCustomers,
  listStageTransitions,
  meetingKeepingMove,
  softDeleteCustomer,
  updateCustomerProfile,
  type BirthDate,
  type Gender,
} from './customers';
import type { Database } from './database';
import { DbError } from './errors';
import type { RandomFill } from './ids';
import {
  addKycNote,
  confirmKycFact,
  getKycProfile,
  listKycVersions,
  markKycConflict,
  resolveKycConflict,
} from './kyc';
import {
  cancelPolicy,
  issuePolicy,
  listPolicies,
  softDeletePolicy,
  submitPolicy,
} from './policies';
import { setCurrency } from './settings';
import {
  APPOINTMENT_TIMES,
  BIRTH_DATE_KINDS,
  KYC_TOPICS,
  MOVES,
  OUTCOMES,
  STARTING_STAGES,
  TEAM_LOOKS,
  TRIGGERS,
  VIETNAMESE_SAMPLE,
  type NoteField,
  type SampleSet,
  type Weighted,
} from './seed-data';
import { ENGLISH_SAMPLE } from './seed-data-en';
import {
  createPerson,
  createTeam,
  listPeople,
  listTeams,
  setTeamTarget,
  softDeletePerson,
  softDeleteTeam,
} from './team';

export interface SeedOptions {
  /** The day the data leads up to: history before it, only scheduled appointments from it on. */
  readonly anchorDate: CalendarDate;
  readonly seed: number;
  /** How much data; the demo's (`DEMO_SCALE`) when not given. */
  readonly scale?: SeedScale;
  /**
   * On the anchor day, sends a share of each kind of record to Thùng rác through the delete
   * commands (spec Phase 6 §5.1): the load data has it, the demo does not.
   */
  readonly trash?: boolean;
  /**
   * The currency of the data, VND when not given (ADR-0018 §8): the Vietnamese set in VND, the
   * English set in the currencies with cents, one for all six (G-06a).
   */
  readonly currency?: CurrencyCode;
}

export interface SeedScale {
  readonly teams: number;
  readonly rmsPerTeam: number;
  readonly customersPerRm: number;
  /** Fewest and most days a week each RM has meetings. */
  readonly meetingDays: readonly [number, number];
}

/** The demo: 3 teams of 10 RM with 40 customers each, meeting 3-4 days a week. */
const DEMO_SCALE: SeedScale = {
  teams: 3,
  rmsPerTeam: 10,
  customersPerRm: 40,
  meetingDays: [3, 4],
};

const HISTORY_DAYS = 365;
const FUTURE_DAYS = 24;
/** Customers each RM already has when the history starts; the rest arrive over the year. */
const STARTING_CUSTOMERS = 10;
/** Chance that a meeting leaving the customer in N1 ends with a submitted policy. */
const POLICY_CHANCE = 0.8;
/** KYC notes written by the RM per customer: one at the first contact, more after meetings. */
const MAX_KYC_NOTES = 5;
const KYC_NOTE_CHANCE = 0.4;
/** Chance per met meeting that a customer who gave no birth date gives it. */
const BIRTH_DATE_CHANCE = 0.3;
/** Of the notes after a meeting, the share where the customer contradicts a known value. */
const KYC_CONFLICT_CHANCE = 0.2;
/** Chance per met meeting that the RM settles an open conflict. */
const KYC_SETTLE_CHANCE = 0.25;
/** Chance per met meeting that the RM runs the Mock analysis, when the gate lets the AI run. */
const AI_ANALYSIS_CHANCE = 0.02;
/** Mixed into the seed for the AI analyses' own random stream. */
const AI_STREAM = 0x5eed_a1;
/** One issued policy in this many is cancelled (5%), at most `CANCEL_DAYS` after its issue (B1a). */
const CANCEL_EVERY = 20;
const CANCEL_DAYS = 21;
/** Mixed into the seed for the cancellations' own random stream. */
const CANCEL_STREAM = 0x5eed_ca;
/** Of the appointments ahead of a customer in the Forecast, the share with a case size (D1). */
const CASE_SIZE_SHARE = 0.85;
/** The KPI tháng of a team: 10 to 16 of the `targetStep` of the sample set (D1). */
const TARGET_STEPS = [10, 16] as const;
/** Mixed into the seed for the Forecast's own random stream. */
const FORECAST_STREAM = 0x5eed_fc;
/** Of the customers, appointments and policies, the share the load data deletes. */
const TRASH_SHARE = 0.01;
/** The sample set of a currency, by its decimals. */
const SAMPLES: Readonly<Record<Currency['decimals'], SampleSet>> = {
  0: VIETNAMESE_SAMPLE,
  2: ENGLISH_SAMPLE,
};

interface SimCustomer {
  readonly id: string;
  readonly rmId: string;
  stage: CustomerStage;
  /** Has an appointment still to come. */
  busy: boolean;
  readonly kyc: SimKyc;
}

interface SimKyc {
  notes: number;
  hasBirthDate: boolean;
  /** Topics not asked yet, roughly in the order an RM gets to them. */
  readonly topics: (typeof KYC_TOPICS)[number][];
  /** Facts in effect on each trường the RM confirmed: one, or several in conflict. */
  readonly current: Map<NoteField, { readonly id: string; readonly value: KycValue }[]>;
}

interface Slot {
  readonly rm: Person;
  /** A rescheduled appointment already booked for the day; otherwise one is booked then. */
  readonly booked?: Booked;
}

interface Booked {
  readonly id: string;
  readonly time: string | null;
  readonly customer: SimCustomer;
}

export function seedDemoData(db: Database, options: SeedOptions): void {
  const scale = options.scale ?? DEMO_SCALE;
  assertScale(scale);
  const currency = options.currency ?? 'VND';
  const sample = SAMPLES[CURRENCIES[currency].decimals];
  // The words the app writes in KYC (G-10) and the calls to the AI, in the language of the set:
  // English but for VND.
  const locale: AnalysisLocale = { language: languageFor(currency, 'vi'), currency };
  const rng = createRng(options.seed);
  // Its own stream, so the AI analyses leave the rest of the data as it was before them.
  const aiRng = createRng(options.seed ^ AI_STREAM);
  // The cancellations too (B1a).
  const cancelRng = createRng(options.seed ^ CANCEL_STREAM);
  const anchor = dayNumber(options.anchorDate);
  const { start, end } = simulatedDays(anchor);
  let today = start;
  let tick = 0;
  const sources = {
    // Timestamps stop at the anchor day: what lies after it is only scheduled.
    now: () => new Date(middayOf(Math.min(today, anchor)) + tick++),
    random: rng.fill,
  };
  db.withSources(sources, () =>
    db.transaction(() => {
      if (listTeams(db).length > 0 || listPeople(db).length > 0) {
        throw new DbError('SEED_DATABASE_NOT_EMPTY');
      }
      const simulate = simulation(db, { rng, aiRng, cancelRng }, anchor, scale, sample, locale);
      for (; today <= end; today++) simulate.day(today);
      forecastData(db, createRng(options.seed ^ FORECAST_STREAM), anchor, sample);
      // The clock is back on the anchor day.
      if (options.trash) simulate.fillTrash();
      // Stamped by the seed's clock as the rest of the data, last as before the English set (the
      // VND data pins the place). Until here the commands check the fees against the cap of VND,
      // the currency of a new database (0016), which every fee of either set is far under.
      setCurrency(db, currency);
    }),
  );
}

/**
 * A scale the simulation runs on: a team and an RM in each at least, as Thùng rác takes its leaver
 * to the first RM's team, and meeting days from fewest to most; every number a whole one.
 */
function assertScale(scale: SeedScale): void {
  const { teams, rmsPerTeam, customersPerRm, meetingDays } = scale;
  const [fewest, most] = meetingDays;
  const whole = [teams, rmsPerTeam, customersPerRm, fewest, most].every(
    (n) => Number.isSafeInteger(n) && n >= 0,
  );
  if (!whole || teams < 1 || rmsPerTeam < 1 || fewest > most) {
    throw new Error(
      `The seed needs a team of an RM at least and meeting days from fewest to most, all whole numbers: ${JSON.stringify(scale)}`,
    );
  }
}

/**
 * The days simulated: a year before the anchor day and 24 after it, cut to the app's dates
 * (1900–2100, DR-35) — an anchor near either end gets a shorter history or future.
 */
function simulatedDays(anchor: number): { start: number; end: number } {
  const first = dayNumber(calendarDate(MIN_YEAR, 1, 1));
  const last = dayNumber(calendarDate(MAX_YEAR, 12, 31));
  return {
    start: Math.max(anchor - HISTORY_DAYS, first),
    end: Math.min(anchor + FUTURE_DAYS, last),
  };
}

function simulation(
  db: Database,
  { rng, aiRng, cancelRng }: { rng: Rng; aiRng: Rng; cancelRng: Rng },
  anchor: number,
  scale: SeedScale,
  sample: SampleSet,
  locale: AnalysisLocale,
) {
  const { language } = locale;
  const { start, end } = simulatedDays(anchor);
  const coordinators = new Map<string, Person[]>();
  const customers = new Map<string, SimCustomer[]>();
  const arrivals = new Map<number, Person[]>();
  const agenda = new Map<number, Slot[]>();
  const issues = new Map<number, { id: string; fyp: Money }[]>();
  const add = <T>(map: Map<number, T[]>, day: number, item: T) =>
    map.set(day, [...(map.get(day) ?? []), item]);

  const born = birthYears(rng, toDate(anchor).year);
  const kyc = kycSimulation(db, rng, born, sample, language);
  const ai = aiSimulation(db, aiRng, locale);
  const cancelAfterIssue = cancelSimulation(db, cancelRng, anchor);
  // Each staff name once, accents and case aside: no two of one name in a team (C2b) at any scale.
  const names = new Set<string>();
  const staffName = (): string => {
    const name = personName(rng, sample);
    if (names.has(searchText(name))) return staffName();
    names.add(searchText(name));
    return name;
  };
  const shared = (['IS', 'BD', 'BDM'] as const).map((role) =>
    createPerson(db, { name: staffName(), role, teamId: null }),
  );
  const rms: Person[] = [];
  for (let t = 0; t < scale.teams; t++) {
    // By the index, never the stream: every later row stays as it was (C3).
    const look = TEAM_LOOKS[t % TEAM_LOOKS.length];
    const team = createTeam(db, { name: teamName(t, sample), ...look });
    const tl = createPerson(db, { name: staffName(), role: 'TL', teamId: team.id });
    for (let i = 0; i < scale.rmsPerTeam; i++) {
      const rm = createPerson(db, { name: staffName(), role: 'RM', teamId: team.id });
      rms.push(rm);
      coordinators.set(rm.id, [tl, ...shared]);
      customers.set(rm.id, []);
      for (let c = 0; c < scale.customersPerRm; c++) {
        const late = c >= STARTING_CUSTOMERS && anchor - 7 > start;
        add(arrivals, late ? rng.int(start + 1, anchor - 7) : start, rm);
      }
    }
  }

  const arrive = (rm: Person, day: number) => {
    const given = profile(rng, born);
    const record = createCustomer(
      db,
      {
        name: personName(rng, sample),
        rmId: rm.id,
        stage: rng.weighted(STARTING_STAGES),
        date: toDate(day),
        ...given,
      },
      language,
    );
    const customer: SimCustomer = {
      id: record.id,
      rmId: rm.id,
      stage: record.stage,
      busy: false,
      kyc: {
        notes: 0,
        hasBirthDate: given.birthDate !== null,
        topics: [...KYC_TOPICS],
        current: new Map(),
      },
    };
    customers.get(rm.id)!.push(customer);
    kyc.learn(customer, day, 2);
  };

  const book = (rm: Person, day: number): Booked | undefined => {
    const free = customers.get(rm.id)!.filter((c) => !c.busy);
    const open = free.filter((c) => isPipelineStage(c.stage));
    const closed = free.filter((c) => !isPipelineStage(c.stage));
    const pool = closed.length > 0 && rng.chance(0.08) ? closed : open;
    if (pool.length === 0) return undefined;
    // REs see customers closer to a policy more often: of two picks, the one in the higher stage.
    const [a, b] = [rng.pick(pool), rng.pick(pool)];
    const customer = stageRank(b.stage) > stageRank(a.stage) ? b : a;
    customer.busy = true;
    const time = rng.chance(0.9) ? rng.pick(APPOINTMENT_TIMES) : null;
    const appointment = scheduleAppointment(db, {
      customerId: customer.id,
      rmId: rm.id,
      date: toDate(day),
      time,
      triggerType: rng.weighted(TRIGGERS),
      triggerNote: rng.chance(0.4) ? rng.pick(sample.triggerNotes) : null,
      coordinatorIds: rng.chance(0.15) ? [rng.pick(coordinators.get(rm.id)!).id] : [],
    });
    return { id: appointment.id, time, customer };
  };

  const submit = (customer: SimCustomer, day: number) => {
    const fyp = rng.pick(sample.caseSizes);
    const policy = submitPolicy(db, {
      customerId: customer.id,
      rmId: customer.rmId,
      submittedDate: toDate(day),
      submittedFyp: fyp,
    });
    const issueDay = day + rng.int(5, 35);
    if (issueDay < anchor) add(issues, issueDay, { id: policy.id, fyp });
  };

  const resolve = (rm: Person, { id, time: was, customer }: Booked, day: number) => {
    const outcome = rng.weighted(OUTCOMES);
    if (outcome === 'RESCHEDULE') {
      const later = Math.min(day + rng.int(1, 10), end);
      const { date, slot } = rescheduledDay(later);
      const drawn = rng.pick(APPOINTMENT_TIMES);
      // Moved off a Sunday back to this very Saturday: to another hour of it.
      const time = date === day && drawn === was ? nextTime(drawn) : drawn;
      const moved = rescheduleAppointment(db, id, { date: toDate(date), time });
      add(agenda, slot, { rm, booked: { id: moved.id, time, customer } });
      return;
    }
    customer.busy = false;
    if (outcome !== 'MET') {
      recordMeetingOutcome(db, id, { status: outcome });
      return;
    }
    const stageAfter = nextStage(rng, customer.stage);
    recordMeetingOutcome(db, id, {
      status: 'MET',
      stageAfter,
      nextStep: rng.pick(sample.nextSteps),
      expectedCaseSize: rng.chance(0.7) ? rng.pick(sample.caseSizes) : null,
      note: rng.pick(sample.meetingNotes),
    });
    customer.stage = stageAfter;
    kyc.afterMeeting(customer, day);
    ai.afterMeeting(customer, day);
    if (stageAfter === 'N1' && rng.chance(POLICY_CHANCE)) submit(customer, day);
  };

  /**
   * The day a meeting moved to `later` is booked on, and the day its slot comes up: never a Sunday
   * (D-c, Owner 11/11/2026). Moved to a Sunday before the anchor day, it is booked on the Saturday
   * before — the day it moves from, maybe — and its outcome still recorded on the Sunday, so that
   * every draw of the data after it stays as it was; from the anchor day on, where nothing more is
   * drawn, it is booked on the Monday after (the Saturday, past the last day).
   */
  const rescheduledDay = (later: number): { date: number; slot: number } => {
    if (!isSunday(later)) return { date: later, slot: later };
    if (later < anchor) return { date: later - 1, slot: later };
    const moved = later < end ? later + 1 : later - 1;
    return { date: moved, slot: moved };
  };

  /** Now and then an RM moves a customer down or on hold by hand, outside any meeting. */
  const manualChange = (rm: Person, day: number) => {
    const open = customers.get(rm.id)!.filter((c) => isPipelineStage(c.stage));
    if (open.length === 0) return;
    const customer = rng.pick(open);
    const lower = PIPELINE_STAGES[PIPELINE_STAGES.indexOf(customer.stage as 'N4') - 1];
    const to = lower !== undefined && rng.chance(0.5) ? lower : 'ON_HOLD';
    changeStageManually(db, customer.id, { to, date: toDate(day) });
    customer.stage = to;
  };

  const day = (day: number) => {
    if ((day - start) % 7 === 0) {
      // The six days of the week from this one but its Sunday (D-c): with a history starting on a
      // Monday, as from a Tuesday anchor, the very days of before.
      const workdays = [0, 1, 2, 3, 4, 5, 6].filter((offset) => !isSunday(day + offset));
      for (const rm of rms) {
        const weekdays = rng.shuffle([0, 1, 2, 3, 4, 5]).slice(0, rng.int(...scale.meetingDays));
        for (const offset of weekdays) {
          const meeting = day + workdays[offset]!;
          if (meeting <= end) add(agenda, meeting, { rm });
        }
      }
    }
    for (const rm of arrivals.get(day) ?? []) arrive(rm, day);
    for (const { id, fyp } of issues.get(day) ?? []) {
      issuePolicy(db, id, {
        issuedDate: toDate(day),
        ...(rng.chance(0.1) ? { issuedFyp: Math.round(fyp * 0.9) } : {}),
      });
      cancelAfterIssue(id, day);
    }
    for (const slot of agenda.get(day) ?? []) {
      const booked = slot.booked ?? book(slot.rm, day);
      if (booked && day < anchor) resolve(slot.rm, booked, day);
    }
    if (day < anchor) {
      for (const rm of rms) if (rng.chance(0.01)) manualChange(rm, day);
    }
  };

  /**
   * Thùng rác of the load data (spec Phase 6 §4.2), with rows of every kind that it restores and
   * that it blocks (TR-1, TR-2): a closed team, whose TL and RM wait for it; an RM who left before
   * taking a customer; a share of the customers, appointments and policies, where the appointments
   * and policies deleted before their customer wait for the customer.
   */
  const fillTrash = () => {
    const closed = createTeam(db, { name: sample.closedTeam });
    for (const role of ['TL', 'RM'] as const) {
      softDeletePerson(db, createPerson(db, { name: staffName(), role, teamId: closed.id }).id);
    }
    softDeleteTeam(db, closed.id);
    const leaver = createPerson(db, { name: staffName(), role: 'RM', teamId: rms[0]!.teamId });
    softDeletePerson(db, leaver.id);

    const share = <T>(items: T[]) =>
      rng.shuffle(items).slice(0, Math.ceil(items.length * TRASH_SHARE));
    const leaving = share(listCustomers(db));
    // Half of them have an appointment and a policy deleted first.
    const first = leaving.slice(0, Math.ceil(leaving.length / 2)).map((c) => c.id);
    const pick = <T extends { id: string; customerId: string }>(items: T[]) => {
      const own = first.flatMap((id) => items.find((item) => item.customerId === id) ?? []);
      return new Set([...share(items), ...own].map((item) => item.id));
    };
    // What a delete takes back as it is (D7): a met appointment while its stage change is the
    // customer's latest and no later meeting kept the stage it moved to (T-232), never a "Dời
    // lịch" one (#171) nor the one that replaced it.
    const transitions = listStageTransitions(db);
    const latest = new Map(transitions.map((t) => [t.customerId, t]));
    const caused = new Set(transitions.map((t) => t.appointmentId));
    const appointments = listAppointments(db);
    const deletable = appointments.filter((a) => {
      const move = latest.get(a.customerId)!;
      return (
        a.status !== 'RESCHEDULED' &&
        a.rescheduledFromId === null &&
        (!caused.has(a.id) ||
          (move.appointmentId === a.id && !meetingKeepingMove(transitions, appointments, move)))
      );
    });
    for (const id of pick(deletable)) softDeleteAppointment(db, id);
    for (const id of pick(listPolicies(db))) softDeletePolicy(db, id);
    for (const { id } of leaving) softDeleteCustomer(db, id);
  };

  return { day, fillTrash };
}

/** Sao Mai, Bình Minh, Hừng Đông, then Sao Mai 2, Bình Minh 2…: unique at any scale. */
function teamName(index: number, { teamNames }: SampleSet): string {
  const round = Math.floor(index / teamNames.length);
  const name = teamNames[index % teamNames.length]!;
  return round === 0 ? name : `${name} ${round + 1}`;
}

/** KYC grows with the meetings (spec §7): notes, facts, conflicts and their settling. */
function kycSimulation(
  db: Database,
  rng: Rng,
  born: () => number | null,
  { kycValues, kycWords }: SampleSet,
  language: Language,
) {
  const line = (field: NoteField, value: KycValue) =>
    `${kycValues[field].label}: ${typeof value === 'boolean' ? (value ? kycWords.yes : kycWords.no) : value}`;
  const addNote = (customer: SimCustomer, day: number, lines: string[]) => {
    customer.kyc.notes++;
    return addKycNote(db, customer.id, { text: lines.join('; '), date: toDate(day) }).id;
  };

  /** A few topics: every trường chính, the other trường by chance. */
  const learn = (customer: SimCustomer, day: number, count = rng.int(1, 2)) => {
    const { topics, current } = customer.kyc;
    const asked = Array.from(
      { length: Math.min(count, topics.length) },
      () => topics.splice(rng.chance(0.7) ? 0 : rng.int(0, topics.length - 1), 1)[0]!,
    );
    const facts = asked
      .flatMap(({ fields }) =>
        fields
          .filter(([, chance]) => rng.chance(chance))
          .map(([field]) => [field, rng.pick(kycValues[field].values)] as const),
      )
      // "Bảo vệ hiện có" only follows a yes to "Đã có bảo vệ".
      .filter(
        ([field], _, all) =>
          field !== 'protectionDetails' || all.some(([f, v]) => f === 'hasProtection' && v),
      );
    const noteId = addNote(
      customer,
      day,
      facts.map(([field, value]) => line(field, value)),
    );
    for (const [field, value] of facts) {
      const material = rng.chance(0.05);
      const { fact } = confirmKycFact(db, customer.id, {
        field,
        value,
        noteId,
        date: toDate(day),
        material,
      });
      current.set(field, [{ id: fact.id, value }]);
    }
  };

  /** The customer gives another value for a known trường, a cốt lõi one half the time. */
  const contradict = (customer: SimCustomer, day: number) => {
    const { current } = customer.kyc;
    const settled = [...current.keys()].filter((field) => current.get(field)!.length === 1);
    const core = settled.filter((field) => KYC_FIELDS[field].core);
    const pool = core.length > 0 && rng.chance(0.5) ? core : settled;
    if (pool.length === 0) return;
    const field = rng.pick(pool);
    const facts = current.get(field)!;
    const value = rng.pick(
      kycValues[field].values.filter((v) => !facts.some((fact) => fact.value === v)),
    );
    const noteId = addNote(customer, day, [`${kycWords.again} ${line(field, value)}`]);
    const { fact } = markKycConflict(db, customer.id, { field, value, noteId, date: toDate(day) });
    facts.push({ id: fact.id, value });
  };

  const afterMeeting = (customer: SimCustomer, day: number) => {
    const { current } = customer.kyc;
    const year = !customer.kyc.hasBirthDate && rng.chance(BIRTH_DATE_CHANCE) ? born() : null;
    if (year !== null) {
      // Through the profile: a SYSTEM note and the birth year fact (D2).
      updateCustomerProfile(db, customer.id, { birthDate: { year } }, language);
      customer.kyc.hasBirthDate = true;
    }
    for (const [field, facts] of current) {
      if (facts.length < 2 || !rng.chance(KYC_SETTLE_CHANCE)) continue;
      const kept = rng.pick(facts);
      resolveKycConflict(db, customer.id, { factId: kept.id, date: toDate(day) });
      current.set(field, [kept]);
    }
    if (customer.kyc.notes >= MAX_KYC_NOTES || !rng.chance(KYC_NOTE_CHANCE)) return;
    if (customer.kyc.topics.length === 0 || rng.chance(KYC_CONFLICT_CHANCE)) {
      contradict(customer, day);
    } else {
      learn(customer, day);
    }
  };

  return { learn, afterMeeting };
}

/**
 * About 5% of the issued policies cancelled, 0–21 days after the issue and by the anchor day (spec
 * Phase 6 phản hồi §4.4). As the AI analyses, with its own random stream and a clock that does not
 * tick, so every other record stays as it was without it. Cancelled right after the issue, on the
 * clock of the cancellation day: no later step of the simulation reads or writes the policy before
 * that day.
 */
function cancelSimulation(db: Database, rng: Rng, anchor: number) {
  // One in each run of 20 issues, at a random place in it: 5% at any seed and scale, where a 5%
  // chance for each issue gave 7.3% on the demo's seed.
  let issues = 0;
  let place = 0;
  return (id: string, issueDay: number) => {
    if (issues % CANCEL_EVERY === 0) place = rng.int(0, CANCEL_EVERY - 1);
    if (issues++ % CANCEL_EVERY !== place) return;
    const day = issueDay + rng.int(0, Math.min(CANCEL_DAYS, anchor - issueDay));
    db.withSources({ now: () => new Date(middayOf(day)), random: rng.fill }, () =>
      cancelPolicy(db, id, toDate(day)),
    );
  };
}

/**
 * The data of the Forecast (D1; spec Phase 6 phản hồi §6.2 D-e, golden D mục 4 điểm 3): a case size
 * on most appointments ahead of a customer now in N3, N2 or N1, the others left to fill in; a KPI
 * tháng for every team, of the anchor day's month and the three before. As the cancellations, with
 * its own random stream and a clock of its own, on the day before the anchor day, so that every
 * other record stays as it was without it.
 */
function forecastData(db: Database, rng: Rng, anchor: number, sample: SampleSet): void {
  const stages = new Map(listCustomers(db).map((c) => [c.id, c.stage]));
  const ahead = listAppointments(db).filter(
    (a) =>
      a.status === 'SCHEDULED' &&
      dayNumber(a.date) >= anchor &&
      FORECAST_STAGES.includes(stages.get(a.customerId)!),
  );
  // A case size is entered when its appointment is booked, and by the day before the anchor day at
  // the latest: the seed's clock stops at noon of the anchor day, which the app opens before, so a
  // number typed that day would not be the one entered last (T-536). The first day of the app has
  // no day before it: the anchor day itself there.
  let tick = middayOf(Math.max(anchor - 1, simulatedDays(anchor).start));
  let booked = Infinity;
  db.withSources({ now: () => new Date(Math.min(booked, tick++)), random: rng.fill }, () => {
    for (const { id, createdAt } of ahead) {
      if (!rng.chance(CASE_SIZE_SHARE)) continue;
      booked = Date.parse(createdAt);
      setExpectedCaseSize(db, id, rng.pick(sample.caseSizes));
    }
    booked = Infinity;
    const thisMonth = periodOf('month', toDate(anchor));
    for (const team of listTeams(db)) {
      for (let back = 3; back >= 0; back--) {
        const month = monthsBefore(thisMonth, back);
        const amount = rng.int(...TARGET_STEPS) * sample.targetStep;
        if (month) setTeamTarget(db, team.id, formatIsoMonth(month.start), amount);
      }
    }
  });
}

/** The month `back` months before `month`; null when it is before the app's dates (01/1900). */
function monthsBefore(month: Period, back: number): Period | null {
  let earlier = month;
  for (let step = 0; step < back; step++) {
    if (!canShift(earlier, -1)) return null;
    earlier = shift(earlier, -1);
  }
  return earlier;
}

/** The stages a customer's appointments count in the Forecast at (spec Phase 6 phản hồi §6.1). */
const FORECAST_STAGES: readonly CustomerStage[] = ['N3', 'N2', 'N1'];

/**
 * Now and then the RM runs the Mock analysis after a meeting (spec Phase 5 §7.3): on the KYC as it
 * stands, at the mode of the gate, never at a gate that blocks the AI (P2). Later KYC changes leave
 * it STALE, as on screen. It writes with its own random stream and a clock that does not tick, so
 * every other record stays as it was without it. The English set has those of an English call
 * (English G5 §5.4), which `locale` gives.
 */
function aiSimulation(db: Database, rng: Rng, locale: AnalysisLocale) {
  const afterMeeting = (customer: SimCustomer, day: number) => {
    if (!rng.chance(AI_ANALYSIS_CHANCE)) return;
    const profile = getKycProfile(db, customer.id);
    const gate = evaluateKycGate(profile.facts);
    const version = listKycVersions(db, customer.id).at(-1);
    // What the app sends, what its Mock answers and the prompt's version, from `@p2c/ai/schema`
    // (DR5-18, DR6-18).
    const input = buildAnalysisInput(profile, gate, toDate(day), locale);
    if (!input || !version) return;
    const { mode } = input;
    const codes = input.facts.map((fact) => fact.code);
    const missing = input.missingCategories.map((category) => category.code);
    db.withSources({ now: () => new Date(middayOf(day)), random: rng.fill }, () =>
      recordAiAnalysis(db, {
        customerId: customer.id,
        kycVersionId: version.id,
        mode,
        gateState: gate.state,
        status: 'ACCEPTED',
        provider: 'MOCK',
        model: null,
        reasoning: null,
        promptVersion: PROMPT_VERSIONS_BY_LANGUAGE[locale.language][mode],
        attempts: 1,
        input,
        output: (mode === 'analysis' ? mockAnalysisOutput : mockDiscoveryOutput)(
          codes,
          missing,
          locale.language,
        ),
        rawOutput: null,
        validator: [{ attempt: 1, errors: [] }],
        promptTokens: null,
        completionTokens: null,
      }),
    );
  };
  return { afterMeeting };
}

function nextStage(rng: Rng, stage: CustomerStage): CustomerStage {
  if (!isPipelineStage(stage)) return rng.chance(0.5) ? 'N3' : stage;
  const index = PIPELINE_STAGES.indexOf(stage);
  switch (rng.weighted(MOVES)) {
    case 'up':
      return PIPELINE_STAGES[Math.min(index + 1, PIPELINE_STAGES.length - 1)]!;
    case 'down':
      return PIPELINE_STAGES[Math.max(index - 1, 0)]!;
    case 'hold':
      return 'ON_HOLD';
    case 'lost':
      return 'LOST';
    default:
      return stage;
  }
}

/** The hour after `time` in `APPOINTMENT_TIMES`, the first after the last. */
function nextTime(time: (typeof APPOINTMENT_TIMES)[number]): string {
  return APPOINTMENT_TIMES[(APPOINTMENT_TIMES.indexOf(time) + 1) % APPOINTMENT_TIMES.length]!;
}

/** N4 → 0 … N1 → 3; closed stages rank below every open one. */
function stageRank(stage: CustomerStage): number {
  return PIPELINE_STAGES.indexOf(stage as 'N4');
}

function personName(rng: Rng, { nameParts }: SampleSet): string {
  return nameParts.map((part) => rng.pick(part)).join(' ');
}

/**
 * A customer's birth year: 26 to 66 years before the anchor's year (1960–2000 for 2026); null
 * when it would fall before 1900, as near the app's first day (DR-35).
 */
function birthYears(rng: Rng, anchorYear: number): () => number | null {
  return () => {
    const year = rng.int(anchorYear - 66, anchorYear - 26);
    return year < MIN_YEAR ? null : year;
  };
}

/** Most customers gave a full birth date, some only the year, a few nothing yet (spec §3.3). */
function profile(
  rng: Rng,
  born: () => number | null,
): { birthDate: BirthDate | null; gender: Gender | null } {
  const year = born();
  const kind = rng.weighted(BIRTH_DATE_KINDS);
  const birthDate =
    year === null
      ? null
      : kind === 'full'
        ? calendarDate(year, rng.int(1, 12), rng.int(1, 28))
        : kind === 'year'
          ? { year }
          : null;
  return { birthDate, gender: rng.chance(0.85) ? rng.pick(['MALE', 'FEMALE'] as const) : null };
}

// ---- days and randomness ----------------------------------------------------

/** Day 0 of the simulation's day numbers. */
const EPOCH = calendarDate(1970, 1, 1);

function dayNumber(date: CalendarDate): number {
  return daysBetween(EPOCH, date);
}

/**
 * By the day number alone, as `weekdayOf` counts (day 0, 01/01/1970, is a Thursday): a week may run
 * past 31/12/2100, where no `CalendarDate` is.
 */
function isSunday(day: number): boolean {
  return (((day + 3) % 7) + 7) % 7 === 6;
}

function toDate(day: number): CalendarDate {
  return addDays(EPOCH, day);
}

/**
 * When the commands of a simulated day run, so that its local day — the day of a profile change
 * (D2) — is that day. Noon UTC, the same instant on every machine from UTC−12 to UTC+11 (DR-15);
 * further east, local noon.
 */
function middayOf(day: number): number {
  const { year, month, day: dayOfMonth } = toDate(day);
  const noon = new Date(Date.UTC(year, month - 1, dayOfMonth, 12));
  if (noon.getDate() === noon.getUTCDate()) return noon.getTime();
  return new Date(year, month - 1, dayOfMonth, 12).getTime();
}

interface Rng {
  next(): number;
  int(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  weighted<T>(entries: Weighted<T>): T;
  shuffle<T>(items: T[]): T[];
  fill: RandomFill;
}

/** mulberry32: small, fast and stable across engines. */
function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    chance: (probability) => next() < probability,
    pick: (items) => items[int(0, items.length - 1)]!,
    weighted(entries) {
      const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
      let roll = next() * total;
      for (const [value, weight] of entries) {
        roll -= weight;
        if (roll < 0) return value;
      }
      return entries.at(-1)![0];
    },
    shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = int(0, i);
        [items[i], items[j]] = [items[j]!, items[i]!];
      }
      return items;
    },
    fill(bytes) {
      for (let i = 0; i < bytes.length; i++) bytes[i] = int(0, 255);
      return bytes;
    },
  };
}
