import {
  DbError,
  restoreAppointment,
  restoreCustomer,
  restorePerson,
  restorePolicy,
  restoreTeam,
  type Database,
  type KeptBy,
  type PurgeCounts,
  type PurgePlan,
  type TrashBlock,
  type TrashRef,
  type TrashRow,
} from '@p2c/db';
import {
  formatNumber,
  formatDate,
  formatLocalDateTime,
  millisecondOf,
  searchText,
  type CalendarDate,
  type CustomerStage,
} from '@p2c/domain';
import type { DataTableMoreLabels } from '@p2c/ui';
import { isUnsavedChangesError, type AppData, type PurgedTrash } from '../data/app-data';
import { errorMessage, joinParts, t } from '../i18n';
import { apartDepth, maskName } from '../shell/name-mask';
import { routeToHash } from '../shell/routes';
import { statusLabel } from './appointments/appointments-view';
import { policyStatus, policyStatusText, type PolicyStatus } from './customers/policy-form';
import { formatAmount } from './money-view';

/** The kinds of the filter of Thùng rác, in the order of mockup 11a. */
export const TRASH_FILTERS = [
  'all',
  'customer',
  'appointment',
  'policy',
  'person',
  'team',
] as const;

export type TrashFilter = (typeof TRASH_FILTERS)[number];

export function trashCounts(rows: readonly TrashRow[]): Record<TrashFilter, number> {
  const counts = Object.fromEntries(TRASH_FILTERS.map((kind) => [kind, 0])) as Record<
    TrashFilter,
    number
  >;
  for (const row of rows) counts[row.kind] += 1;
  counts.all = rows.length;
  return counts;
}

/** The foot of a trash of over a hundred records (DR-03). */
export const TRASH_MORE: DataTableMoreLabels = {
  shown: (count, total) => t('trash.more.shown', { count, total }),
  more: (count) => t('trash.more.more', { count }),
  all: (total) => t('trash.more.all', { total }),
};

/** The name the search box looks in: its own, or its customer's for an appointment or a policy. */
function searchedName(row: TrashRow): string {
  return row.kind === 'appointment' || row.kind === 'policy'
    ? (row.owner.customer?.name ?? '')
    : row.name;
}

/** The rows of the kind whose name contains the text (accents and case ignored), in trash order. */
export function filterTrash(
  rows: readonly TrashRow[],
  filter: TrashFilter,
  query: string,
): readonly TrashRow[] {
  const needle = searchText(query);
  return rows.filter(
    (row) =>
      (filter === 'all' || row.kind === filter) &&
      (needle === '' || searchText(searchedName(row)).includes(needle)),
  );
}

/**
 * What "Đang lọc" names: the kind, and the text typed as `filterTrash` reads it, so text of spaces
 * or invisible characters alone, which filters nothing, is not named (review of PR 1406). While
 * customer names are `masked` the text shows as dots, as it may hold one (DR6-218).
 */
export function filterParts(filter: TrashFilter, query: string, masked: boolean): string[] {
  const name = masked ? t('nameMask.dots') : query.trim();
  return [
    ...(filter === 'all' ? [] : [t('trash.filter.kind', { label: t(`trash.kind.${filter}`) })]),
    ...(searchText(query) === '' ? [] : [t('trash.filter.query', { name })]),
  ];
}

/**
 * The row as the trash shows it while customer names are `masked` (VA6b): a customer's name, the
 * customer of a record and the customer a refusal waits for, as their first letters. Search,
 * sorting and restoring read the row itself.
 */
export function shownRow(row: TrashRow, masked: boolean): TrashRow {
  if (!masked) return row;
  const { customer } = row.owner;
  const block = row.blocked?.code === 'CUSTOMER_NOT_FOUND' ? row.blocked : undefined;
  const waitsFor = block?.params?.name;
  return {
    ...row,
    ...(row.kind === 'customer' && { name: maskName(row.name) }),
    ...(customer && {
      owner: { ...row.owner, customer: { ...customer, name: maskName(customer.name) } },
    }),
    ...(typeof waitsFor === 'string' && {
      blocked: { ...block, params: { ...block?.params, name: maskName(waitsFor) } },
    }),
  } as TrashRow;
}

const stage = (value: CustomerStage) => t(`stage.${value}`);

/**
 * The first line of "Bản ghi" (spec Phase 6 §4.2); a customer's stage and a policy's status are
 * badges. An appointment's status as every other screen writes it (`statusLabel`): a planned one
 * before `today` has no outcome recorded yet (NT-TR-07).
 */
export function recordTitle(row: TrashRow, today: CalendarDate): string {
  switch (row.kind) {
    case 'appointment':
      return joinParts([appointmentWhen(row), statusLabel(row, today).text]);
    case 'policy':
      return t('trash.policy.title', {
        date: formatDate(row.submittedDate),
        fyp: formatAmount(row.submittedFyp),
      });
    default:
      return row.name;
  }
}

/**
 * The badge of the first line of "Bản ghi": a customer's stage, a policy's status as the policy's
 * badges word it; none for the other kinds, an appointment's status being in that line. The cell
 * draws it and `restoreLabel` reads its words, so a badge added here names the button too (review
 * of PR 846); the button says more only of a person and of two customers alike (DR6-151).
 */
export function recordBadge(
  row: TrashRow,
):
  | { readonly text: string; readonly stage: CustomerStage }
  | { readonly text: string; readonly status: PolicyStatus }
  | null {
  switch (row.kind) {
    case 'customer':
      return { text: stage(row.stage), stage: row.stage };
    case 'policy':
      return { text: policyStatusText(row), status: policyStatus(row) };
    default:
      return null;
  }
}

type AppointmentRow = Extract<TrashRow, { kind: 'appointment' }>;

/** "02/10/2026 09:30", or the day alone. */
function appointmentWhen(at: { readonly date: CalendarDate; readonly time: string | null }) {
  const date = formatDate(at.date);
  return at.time === null ? date : t('trash.appointment.when', { date, time: at.time });
}

/** The line under it: what comes back with a customer, the stage change of a met appointment. */
function detailOf(row: TrashRow): string | null {
  switch (row.kind) {
    case 'customer': {
      const { effect } = row;
      return effect.kind === 'customer'
        ? t('trash.customer.with', {
            appointments: effect.appointments,
            policies: effect.policies,
            kycNotes: effect.kycNotes,
          })
        : null;
    }
    case 'appointment':
      return appointmentDetail(row);
    case 'person':
      return row.role;
    case 'team':
      return t('trash.team.members');
    case 'policy':
      return null;
  }
}

/**
 * `detailOf`, after the code of a customer whose dialog says it (`saysCode`; T-662): on the row
 * itself, a blocked one opening no dialog (T-652).
 */
export function recordDetail(row: TrashRow, names?: TrashNames): string | null {
  const coded = row.kind === 'customer' && saysCode(names?.get(rowKey(row)));
  return joinParts([coded && row.code, detailOf(row)]) || null;
}

function appointmentDetail(row: AppointmentRow): string | null {
  const after =
    row.status === 'MET' && row.stageAfter !== null
      ? t('trash.appointment.stageAfter', { stage: stage(row.stageAfter) })
      : null;
  // A blocked restore moves nothing: the change counted from today's stage would mislead.
  if (row.blocked) return after;
  const { effect } = row;
  if (effect.kind === 'stageKept') {
    return t('trash.appointment.kept', { stage: stage(effect.stage) });
  }
  // A meeting that kept the stage when deleted comes back without a change (TR-3, E18, E19).
  if (effect.kind !== 'stageChange') {
    return after && joinParts([after, t('trash.appointment.noChange')]);
  }
  return joinParts([
    joinParts([stage(effect.from), stage(effect.to)], 'arrow'),
    effect.rf && t('trash.appointment.rf'),
  ]);
}

export interface OwnerPart {
  readonly text: string;
  /** Deleted too: "(đã xóa)" follows it (`goneText`). */
  readonly deleted: boolean;
  /** When a deleted RM or team a namesake is in the trash with was deleted (`Told.gone`). */
  readonly deletedAt?: string;
}

/** A part of "Thuộc", with when it was deleted when `names` tells it apart by that. */
function part(ref: TrashRef, text: string, deletedAt?: string): OwnerPart {
  const named = { text, deleted: ref.deleted };
  return deletedAt === undefined ? named : { ...named, deletedAt };
}

/**
 * "Thuộc": customer and RM of an appointment or a policy, RM and team of a customer, a team. Told
 * apart from a namesake by `names` (DR6-184): a customer with their code, an RM or a team by when
 * they were deleted. Without `names`, the names alone the column sorts and filters by.
 */
export function ownerParts(row: TrashRow, names?: TrashNames): OwnerPart[] {
  const { customer, rm, team } = row.owner;
  const parts: OwnerPart[] = [];
  if (customer) {
    const name = customerNamed(customer, names?.get(rowKey(row))?.code);
    parts.push(part(customer, t('trash.owner.customer', { name })));
  }
  if (rm) parts.push(part(rm, t('trash.owner.rm', { name: rm.name }), goneAt('person', rm, names)));
  if (team) {
    // After an RM it is the RM's team (mockup 11a "RM Đỗ Khánh Linh · Sao Mai").
    const text = rm ? team.name : t('trash.owner.team', { name: team.name });
    parts.push(part(team, text, goneAt('team', team, names)));
  }
  return parts;
}

/** A customer's name; `coded`, "Name (K-7QX2)", as mockup 9b names two customers of one name. */
const customerNamed = ({ name, code }: { name: string; code: string }, coded = false): string =>
  coded ? t('customer.withCode', { name, code }) : name;

/**
 * What follows a deleted part: "(đã xóa)", or "(đã xóa lúc …)" for an RM or a team a namesake is in
 * the trash with (review of PR 1088, DR6-184).
 */
export const goneText = (part: OwnerPart): string =>
  part.deletedAt === undefined ? t('trash.gone') : t('trash.goneAt', { when: part.deletedAt });

type CustomerRow = Extract<TrashRow, { kind: 'customer' }>;
type PersonRow = Extract<TrashRow, { kind: 'person' }>;
type TeamRow = Extract<TrashRow, { kind: 'team' }>;
type RecordRow = Extract<TrashRow, { kind: 'appointment' | 'policy' }>;

/** A row among the rows of every kind: ids are only unique within a table. */
const rowKey = (row: Pick<TrashRow, 'kind' | 'id'>) => `${row.kind}:${row.id}`;

/** The rows of `rows` that another one has the `key` of. */
function alike<R>(rows: readonly R[], key: (row: R) => string): R[] {
  const count = new Map<string, number>();
  for (const row of rows) count.set(key(row), (count.get(key(row)) ?? 0) + 1);
  return rows.filter((row) => count.get(key(row))! > 1);
}

/**
 * What tells a row apart from one alike in all the rest (`trashNames`): `code`, the customer's code;
 * `when`, when the row was deleted, as "Xóa lúc" shows it (`deletedCell`): past the minute for rows
 * alike to the minute. `gone`, of a person or a team: `when` among those of its name alone, for
 * the lines that name it without its role or team (a row it keeps blocked, "Thuộc"; CLR6-F1); past
 * the minute, `when` and so "Xóa lúc" say as much. `cited`, of a customer: a record of the trash
 * names them with their code, which their row and dialog then name too (T-633, T-652). `nameCited`:
 * it names one of their name so; `staged`: the row of one has another stage (`restoredNotice`).
 */
export interface Told {
  readonly code?: true;
  readonly when?: string;
  readonly gone?: string;
  readonly cited?: boolean;
  readonly nameCited?: boolean;
  readonly staged?: boolean;
}

/** When a row was deleted: to the minute, the second, then the millisecond (DR6-184). */
const DELETION = [
  (row: TrashRow) => deletedAtText(row),
  (row: TrashRow) => deletedAtText(row, { seconds: true }),
  (row: TrashRow) =>
    t('trash.deletedAtMs', {
      when: deletedAtText(row, { seconds: true }),
      number: millisecondOf(deletionOf(row)),
    }),
];

/**
 * The rows of `rows` alike by `key` (as the search reads it), by `rowKey`, each told apart by when
 * it was deleted: to the minute, or to the second among those deleted in the same minute (review of
 * PR 1072), or to the millisecond among those of the same second (DR6-184).
 */
function byDeletion<R extends TrashRow>(rows: readonly R[], key: (row: R) => string) {
  const depth = apartDepth(rows, key, DELETION);
  return rows.flatMap((row) => {
    const level = depth(row);
    return level === 0 ? [] : [[rowKey(row), { when: DELETION[level - 1]!(row) }, level] as const];
  });
}

/**
 * The one place the trash names its rows from (CLR6-G1): what tells a row apart from a namesake,
 * all the rest being alike (`Told`), by `rowKey`, of every row whatever the filter. The restore
 * button of the row says it (`restoreLabel`), and the dialog it opens (`restoreView`); a customer's
 * code and a deletion, also the line of a row the record keeps blocked (`blockedReason`, review of
 * PR 1088) and "Thuộc" (`ownerParts`).
 */
export type TrashNames = ReadonlyMap<string, Told>;

/**
 * `TrashNames` of the trash. Q3 (a), Owner 31/10/2026 (DR6-151): the code of a customer another one
 * has the name and the stage of. Q1 (a), Owner 05/11/2026 (DR6-160): the customer's code of an
 * appointment or a policy whose customer has the name of another customer of the trash, deleted or
 * the customer of another record; when a person another one has the name, the role and the team of
 * was deleted, and when a team another one has the name of was (`teams_active_name` only keeps the
 * names of the teams in use apart; review of PR 1072).
 */
export function trashNames(rows: readonly TrashRow[]): TrashNames {
  const customers = rows.filter((row): row is CustomerRow => row.kind === 'customer');
  const people = rows.filter((row): row is PersonRow => row.kind === 'person');
  const teams = rows.filter((row): row is TeamRow => row.kind === 'team');
  const records = rows.filter(
    (row): row is RecordRow => row.kind === 'appointment' || row.kind === 'policy',
  );
  // Each customer of the trash once, by id: a deleted one, the customer of a record. Names read
  // alike as the search reads them, case and marks aside (DR6-184).
  const named = new Map(customers.map((row) => [row.id, searchText(row.name)]));
  for (const { owner } of records)
    if (owner.customer) named.set(owner.customer.id, searchText(owner.customer.name));
  const namesakes = new Set(alike([...named], ([, name]) => name).map(([id]) => id));
  const codedRecords = records.filter(
    (row) => row.owner.customer && namesakes.has(row.owner.customer.id),
  );
  const coded = [
    ...alike(customers, (row) => `${row.stage}|${searchText(row.name)}`),
    ...codedRecords,
  ];
  const names = new Map<string, Told>(coded.map((row) => [rowKey(row), { code: true }]));
  // A deleted customer a record names with their code, their own button kept as Q3 (a) has it.
  const cited = new Set(codedRecords.map((row) => row.owner.customer!.id));
  // The names a record gives with a code, and those the rows have at several stages (T-652).
  const citedNames = new Set([...cited].map((id) => named.get(id)!));
  const pairs = new Map(customers.map((r) => [`${r.stage}|${named.get(r.id)}`, named.get(r.id)!]));
  const staged = new Set(alike([...pairs.values()], (name) => name));
  for (const row of customers) {
    const name = named.get(row.id)!;
    const own = {
      cited: cited.has(row.id),
      nameCited: citedNames.has(name),
      staged: staged.has(name),
    };
    names.set(rowKey(row), { ...names.get(rowKey(row)), ...own });
  }
  const teamsApart = byDeletion(teams, (row) => row.name);
  for (const [key, told] of [
    ...byDeletion(people, (row) =>
      JSON.stringify([row.name, row.role, row.owner.team?.name ?? null]),
    ),
    ...teamsApart,
    // Two records of a customer alike in all their button says (DR6-184).
    ...byDeletion(records, recordKey),
  ])
    names.set(key, { ...names.get(key), ...told });
  // A person or a team where only its name is said, apart from those of the name (CLR6-F1). Past the
  // minute, "Xóa lúc", its button and its dialog say it too, so the row is found (T-633, T-652).
  for (const [key, { when }, level] of [...byDeletion(people, (row) => row.name), ...teamsApart])
    names.set(key, { ...names.get(key), gone: when, ...(level > 1 && { when }) });
  return names;
}

/** What the button of a record says of it but its deletion (`restoreLabel`), and its customer. */
const recordKey = (row: RecordRow) =>
  JSON.stringify(
    row.kind === 'appointment'
      ? [row.kind, row.date, row.time, row.status, row.owner.customer?.id]
      : [
          row.kind,
          row.submittedDate,
          row.submittedFyp,
          policyStatusText(row),
          row.owner.customer?.id,
        ],
  );

/** When a deleted person or team `names` tells apart from a namesake was deleted (`Told.gone`). */
const goneAt = (kind: 'person' | 'team', ref: { readonly id: string }, names?: TrashNames) =>
  names?.get(rowKey({ kind, id: ref.id }))?.gone;

/**
 * The name of a row's restore button, every "Khôi phục…" alike on screen (DR6-43): the record as
 * the first line of "Bản ghi" names it, with the words of its badge there (`recordBadge`), so
 * whatever tells two rows apart there tells their buttons apart (DR6-99, DR6-119); then an
 * appointment's or a policy's customer. Q3 (a), Owner 31/10/2026 (DR6-151): a person with their
 * role and team, the second line and "Thuộc"; a customer `names` tells by `code` with their code,
 * as mockup 9b names two of one name, since two such rows differ only past the first line. Q1 (a),
 * Owner 05/11/2026 (DR6-160): the customer of a record told by `code` with their code too, a person
 * or a team told by `when` they were deleted with that, as the column "Xóa lúc" tells them apart,
 * past the minute for two of the same minute (review of PR 1072).
 */
export function restoreLabel(row: TrashRow, names: TrashNames, today: CalendarDate): string {
  const told = names.get(rowKey(row));
  const coded = told?.code === true;
  const title = row.kind === 'customer' ? customerNamed(row, coded) : recordTitle(row, today);
  const record = joinParts([title, recordBadge(row)?.text, ...tellsApart(row, told)]);
  const label = t(`trash.restoreLabel.${row.kind}`, { record });
  return row.kind === 'appointment' || row.kind === 'policy'
    ? ofCustomer(row, label, coded)
    : label;
}

/** The role and team of a person, then the deletion of a row `told` tells apart by it. */
const tellsApart = (row: TrashRow, told: Told | undefined) => [
  ...(row.kind === 'person' ? [recordDetail(row), row.owner.team?.name] : []),
  told?.when !== undefined && t('trash.restoreLabel.deletedAt', { when: told.when }),
];

/**
 * "… của KH Name" after a label, with the customer's code when `coded` (DR6-160); a row with no
 * customer, which the foreign key rules out, keeps the label alone rather than end in "của KH".
 */
function ofCustomer(row: RecordRow, label: string, coded: boolean): string {
  const customer = row.owner.customer;
  if (!customer) return label;
  return t('trash.restoreLabel.ofCustomer', { label, name: customerNamed(customer, coded) });
}

/** When the row was deleted, in local time, to the minute; to the second with `seconds`. */
export function deletedAtText(row: TrashRow, options: { seconds?: boolean } = {}): string {
  return formatLocalDateTime(deletionOf(row), options);
}

/** "Xóa lúc" of a row, blocked too: as far as a line may name its moment (`Told.when`; T-652). */
export const deletedCell = (row: TrashRow, names?: TrashNames): string =>
  names?.get(rowKey(row))?.when ?? deletedAtText(row);

/** The moment of the deletion: the instant `deleted_at` stores. */
const deletionOf = (row: TrashRow) => new Date(row.deletedAt);

/**
 * Why the record cannot be restored, one line naming the record in the way (mockup 11d), from the
 * error its `restore…` command throws; the restore dialog (T-211) shows the same line when the
 * command refuses. A reason without a sentence of its own, or lacking a slot of it, reads as the
 * command's message. What `names` tells apart from a namesake in the way says so (CLR6-F1): a
 * customer with their code, a person or a team with when they were deleted (review of PR 1088).
 */
export function blockedReason(row: TrashRow, block: TrashBlock, names?: TrashNames): string {
  return reasonSentence(row, block, names) ?? errorMessage(new DbError(block.code, block.params));
}

function reasonSentence(
  row: TrashRow,
  { code, params = {} }: TrashBlock,
  names: TrashNames | undefined,
): string | null {
  const { as, field, from, to, id } = params;
  // The team of the row is the one its restore is refused for (`restorePerson`).
  const when = code === 'TEAM_NOT_FOUND' && row.owner.team && goneAt('team', row.owner.team, names);
  if (when && 'name' in params) return t('trash.blocked.teamDeletedAt', { ...params, when });
  if (code === 'PERSON_NOT_FOUND') {
    if ((as !== 'rm' && as !== 'coordinator' && as !== 'reviewer') || !('name' in params)) {
      return null;
    }
    const gone = typeof id === 'string' && goneAt('person', { id }, names);
    return gone
      ? t(`trash.blocked.${as}DeletedAt`, { ...params, when: gone })
      : t(`trash.blocked.${as}`, params);
  }
  // A record waits for its own customer (`restoreAppointment`, `restorePolicy`).
  const customer = row.owner.customer;
  if (code === 'CUSTOMER_NOT_FOUND' && customer && names?.get(rowKey(row))?.code) {
    return t('trash.blocked.CUSTOMER_NOT_FOUND', { name: customerNamed(customer, true) });
  }
  if (code === 'DATE_IN_FUTURE') {
    return (field === 'submitted' || field === 'issued' || field === 'cancelled') &&
      'date' in params
      ? t(`trash.blocked.${field}`, params)
      : null;
  }
  if (code === 'INVALID_TRANSITION') {
    return typeof from === 'string' && typeof to === 'string'
      ? t('trash.blocked.INVALID_TRANSITION', {
          from: stage(from as CustomerStage),
          to: stage(to as CustomerStage),
        })
      : null;
  }
  if (code === 'PERSON_NAME_TAKEN') {
    // The name is taken in the person's own team (`restorePerson`): never "{team}" bare (NEON-1790-6).
    const team = params.team ?? row.owner.team?.name;
    return team !== undefined && 'name' in params
      ? t('trash.blocked.PERSON_NAME_TAKEN', { ...params, team })
      : null;
  }
  if (code === 'TEAM_HAS_LEAD') {
    const team = row.owner.team;
    return team && 'name' in params
      ? t('trash.blocked.TEAM_HAS_LEAD', { ...params, team: team.name })
      : null;
  }
  // On the meeting's own day the change counts as later for being recorded after the deletion (E20),
  // which the command flags: the sentence never hangs on how the day is written.
  if (code === 'TRANSITION_BEFORE_LATEST' && params.sameDay === 1) {
    return t('trash.blocked.recordedAfter', params);
  }
  if (code === 'TRANSITION_BEFORE_LATEST' || code === 'OUTCOME_IN_FUTURE') {
    return 'date' in params ? t(`trash.blocked.${code}`, params) : null;
  }
  // The person and the role they hold now (review of PR 1792: never "{role}" bare).
  if (code === 'RM_REQUIRED' || code === 'INVALID_REVIEWER' || code === 'INVALID_COORDINATOR') {
    return 'name' in params && 'role' in params ? t(`trash.blocked.${code}`, params) : null;
  }
  if (code === 'CUSTOMER_NOT_FOUND' || code === 'TEAM_NOT_FOUND' || code === 'TEAM_NAME_TAKEN') {
    return 'name' in params ? t(`trash.blocked.${code}`, params) : null;
  }
  return null;
}

/** A line of the restore dialog: a term with its text, a stage badge, or both. */
export interface RestoreFact {
  readonly term: string;
  readonly text?: string;
  readonly stage?: CustomerStage;
}

/** The restore dialog of a record (TR-8): what it is, and what restoring it does. */
export interface RestoreView {
  readonly title: string;
  readonly subtitle: string;
  readonly facts: readonly RestoreFact[];
  /** The consequence, in the box under the facts; `title` in bold above it. */
  readonly effect: { readonly title?: string; readonly body: string };
}

/**
 * Whether the row of a customer and their restore dialog say their code, always both: where their
 * button says it, or a record of the trash does (T-633, T-662).
 */
const saysCode = (told: Told | undefined) => told?.code ?? told?.cited;

/** A customer as their restore dialog names them. */
const namedCustomer = (row: CustomerRow, told: Told | undefined) =>
  customerNamed(row, saysCode(told));

/** "KH · xóa lúc …": to the minute, or as far as the restore button says it (`Told.when`). */
const deletedSubtitle = (row: TrashRow, names: TrashNames | undefined) =>
  t('trash.restore.deleted', {
    label: t(`trash.kind.${row.kind}`),
    when: deletedCell(row, names),
  });

/** "KH … · RM …" of a record, then when it was deleted where its restore button says that. */
const ownerLine = (row: TrashRow, names: TrashNames | undefined) => {
  const when = names?.get(rowKey(row))?.when;
  return joinParts([
    ...ownerParts(row, names).map((owner) => owner.text),
    when !== undefined && t('trash.restoreLabel.deletedAt', { when }),
  ]);
};

/**
 * Mockup 11b (a customer), 11c (a met appointment); the other kinds say what comes back. With the
 * names of the trash, it says what the restore button that opened it says of the record (DR6-184):
 * a customer's code, a customer's code of a record, when the record was deleted.
 */
export function restoreView(row: TrashRow, today: CalendarDate, names?: TrashNames): RestoreView {
  const told = names?.get(rowKey(row));
  switch (row.kind) {
    case 'customer':
      return {
        title: t('trash.restore.title', { name: namedCustomer(row, told) }),
        subtitle: deletedSubtitle(row, names),
        facts: [
          { term: t('trash.restore.stage'), stage: row.stage },
          {
            term: t('trash.restore.rm'),
            text: joinParts([row.owner.rm?.name, row.owner.team?.name]),
          },
          ...(row.effect.kind === 'customer'
            ? [{ term: t('trash.restore.with'), text: customerRecords(row.effect) }]
            : []),
        ],
        effect: { body: customerBack(row.effect) },
      };
    case 'appointment':
      return {
        title: t('trash.restore.titleAppointment', { when: appointmentWhen(row) }),
        subtitle: ownerLine(row, names),
        ...appointmentRestore(row, today),
      };
    case 'policy':
      return {
        title: t('trash.restore.titlePolicy', { date: formatDate(row.submittedDate) }),
        subtitle: ownerLine(row, names),
        facts: [
          { term: t('trash.restore.fyp'), text: formatAmount(row.submittedFyp) },
          {
            // The status in the words of its badge (`policyStatusText`), an issue with its day and FYP.
            term: t('trash.restore.status'),
            text:
              row.issuedDate === null
                ? policyStatusText(row)
                : t(row.cancelledDate ? 'trash.restore.cancelled' : 'trash.restore.issued', {
                    status: policyStatusText(row),
                    date: formatDate(row.issuedDate),
                    fyp: formatAmount(row.issuedFyp ?? 0),
                  }),
          },
        ],
        effect: {
          body: t(
            row.cancelledDate ? 'trash.restore.policyBodyCancelled' : 'trash.restore.policyBody',
          ),
        },
      };
    case 'person':
      return {
        title: t('trash.restore.title', { name: row.name }),
        subtitle: deletedSubtitle(row, names),
        facts: [
          { term: t('trash.restore.role'), text: row.role },
          ...(row.owner.team ? [{ term: t('trash.restore.team'), text: row.owner.team.name }] : []),
        ],
        effect: { body: t('trash.restore.personBody') },
      };
    case 'team':
      return {
        title: t('trash.restore.title', { name: row.name }),
        subtitle: deletedSubtitle(row, names),
        facts: [],
        effect: { body: t('trash.restore.teamBody') },
      };
  }
}

type CustomerEffect = Extract<TrashRow['effect'], { kind: 'customer' }>;

/** "7 lịch hẹn (3 đã gặp · 1 lần tính RF) · 0 HĐ · 5 ghi chú KYC · 2 phân tích AI" (11b). */
function customerRecords(effect: CustomerEffect): string {
  return joinParts([
    t('trash.restore.appointments', {
      appointments: effect.appointments,
      met: effect.met,
      n: effect.rf,
    }),
    t('trash.records.policies', { count: effect.policies }),
    t('trash.records.kycNotes', { count: effect.kycNotes }),
    t('trash.records.aiAnalyses', { count: effect.aiAnalyses }),
  ]);
}

/** The records come back on their own days; those deleted on their own stay in the trash (TR-4). */
function customerBack(effect: TrashRow['effect']): string {
  const back = t('trash.restore.customerBack');
  if (effect.kind !== 'customer') return back;
  const left = joinParts([
    effect.appointmentsInTrash > 0 &&
      t('trash.records.appointments', { count: effect.appointmentsInTrash }),
    effect.policiesInTrash > 0 && t('trash.records.policies', { count: effect.policiesInTrash }),
  ]);
  return left === '' ? back : `${back} ${t('trash.restore.customerLeft', { parts: left })}`;
}

/**
 * A met appointment moves the stage again on its day (E5) or keeps it (E7); one that kept the stage
 * when deleted (E18, E19) and the others (E11) do not. Their status reads as in "Bản ghi".
 */
function appointmentRestore(
  row: AppointmentRow,
  today: CalendarDate,
): Pick<RestoreView, 'facts' | 'effect'> {
  const { effect } = row;
  if (effect.kind !== 'stageChange' && effect.kind !== 'stageKept') {
    return {
      facts: [
        row.status === 'MET'
          ? metResult(row)
          : { term: t('trash.restore.status'), text: statusLabel(row, today).text },
      ],
      effect: { title: t('trash.restore.noChange'), body: t('trash.restore.noChangeBody') },
    };
  }
  const facts: RestoreFact[] = [
    metResult(row),
    {
      term: t('trash.restore.stageNow'),
      stage: effect.kind === 'stageChange' ? effect.from : effect.stage,
    },
  ];
  if (effect.kind === 'stageKept') {
    return {
      facts,
      effect: {
        title: t('trash.appointment.kept', { stage: stage(effect.stage) }),
        body: t('trash.restore.keptBody'),
      },
    };
  }
  const date = formatDate(effect.date);
  return {
    facts,
    effect: {
      title: t('trash.restore.change', { from: stage(effect.from), to: stage(effect.to), date }),
      body: effect.rf
        ? t('trash.restore.changeRf', { name: row.owner.rm?.name ?? '', date })
        : t('trash.restore.changeNoRf'),
    },
  };
}

/** "Kết quả: Đã gặp · nhóm sau N2" of a met appointment. */
function metResult(row: AppointmentRow): RestoreFact {
  const met = t('appointmentStatus.MET');
  return row.stageAfter === null
    ? { term: t('trash.restore.result'), text: met }
    : {
        term: t('trash.restore.result'),
        text: joinParts([met, t('trash.restore.after')]),
        stage: row.stageAfter,
      };
}

/** The notice once a record is restored (mockup 11e), and where its "Mở" button leads. */
export interface RestoredNotice {
  readonly title: string;
  readonly detail: string | null;
  readonly open: string;
  readonly href: string;
}

/**
 * With the `names` of the trash it came back from (`restoredNames`), the customer of a record is
 * named as the trash named them there (T-633); while a namesake is left there, a customer, a person
 * or a team by what tells the rows apart, as their buttons word it (T-652).
 */
export function restoredNotice(row: TrashRow, names?: TrashNames): RestoredNotice {
  const profile = (id: string) => ({
    open: t('trash.restored.openProfile'),
    href: routeToHash({ screen: 'customer', id }),
  });
  const team = { open: t('trash.restored.openTeam'), href: routeToHash({ screen: 'team' }) };
  const told = names?.get(rowKey(row));
  switch (row.kind) {
    case 'customer':
      return {
        title: t('trash.restored.customer', {
          name: joinParts([
            customerNamed(row, told?.code ?? told?.nameCited),
            told?.staged && stage(row.stage),
          ]),
        }),
        detail: row.effect.kind === 'customer' ? restoredWith(row.effect) : null,
        ...profile(row.id),
      };
    case 'appointment':
    case 'policy': {
      // Both always belong to a customer, alive once they could be restored.
      const customer = row.owner.customer!;
      return {
        title:
          row.kind === 'appointment'
            ? t('trash.restored.appointment', { when: appointmentWhen(row) })
            : t('trash.restored.policy', { date: formatDate(row.submittedDate) }),
        detail: t('trash.owner.customer', {
          name: customerNamed(customer, told?.code),
        }),
        ...profile(customer.id),
      };
    }
    case 'person':
    case 'team': {
      const name = joinParts([row.name, ...(told?.gone ? tellsApart(row, told) : [])]);
      return { title: t(`trash.restored.${row.kind}`, { name }), detail: null, ...team };
    }
  }
}

/**
 * `TrashNames` of the trash `row` was restored from, for the notice and the refusal of "Hoàn tác":
 * `rows`, the trash as it is now, holding the row or no longer, with it once, as shown while
 * `masked` (T-633).
 */
export function restoredNames(rows: readonly TrashRow[], row: TrashRow, masked = false) {
  const others = rows.filter((other) => rowKey(other) !== rowKey(row));
  return trashNames([row, ...others].map((each) => shownRow(each, masked)));
}

/** "cùng 7 lịch hẹn, 5 ghi chú KYC": the records that came back, a kind with none left out. */
function restoredWith(effect: CustomerEffect): string | null {
  const parts = [
    effect.appointments > 0 && t('trash.records.appointments', { count: effect.appointments }),
    effect.policies > 0 && t('trash.records.policies', { count: effect.policies }),
    effect.kycNotes > 0 && t('trash.records.kycNotes', { count: effect.kycNotes }),
  ].filter((part) => part !== false);
  return parts.length === 0 ? null : t('trash.restored.with', { parts: parts.join(t('sep.list')) });
}

const RESTORE: Record<TrashRow['kind'], (db: Database, id: string) => void> = {
  team: restoreTeam,
  person: restorePerson,
  customer: restoreCustomer,
  appointment: restoreAppointment,
  policy: restorePolicy,
};

/**
 * Restores the record with the command of its kind, which checks again (the data may have changed
 * since the dialog opened) and is refused while the data is replaced (S2-2, E17). Null once done,
 * else the line the dialog shows: the sentence of the reason the row would now be blocked by, the
 * record in the way told from a namesake by the `names` of the trash, as on the row (DR6-184).
 */
export function restoreRow(
  app: Pick<AppData, 'run'>,
  row: TrashRow,
  masked = false,
  names?: TrashNames,
): string | null {
  try {
    app.run((db) => RESTORE[row.kind](db, row.id));
    return null;
  } catch (error) {
    if (!(error instanceof DbError)) return errorMessage(error);
    // The customer it waits for, as the mask shows names (VA6b).
    const shown = shownRow({ ...row, blocked: error }, masked);
    return blockedReason(shown, shown.blocked!, names);
  }
}

// ---- Dọn sạch Thùng rác (spec Phase 6 TR-11…TR-13; mockups 11h–11j) ----

/** From this many records the trash reminds to purge it: it opens slower as it grows (DR6-84). */
const PURGE_REMINDER = 1_000;

/** Mockup 11h: the reminder under the intro (TR-13), or null below `PURGE_REMINDER` records. */
export function purgeReminder(count: number): string | null {
  return count >= PURGE_REMINDER ? t('trash.reminder', { count }) : null;
}

/** "Dọn sạch Thùng rác…" is on while some record would go, off once each one is kept (TR-11). */
export const canPurge = (rows: readonly TrashRow[]): boolean => rows.some((row) => !row.keptBy);

/** Why the purge keeps a record (TR-12): one line under it, as a blocked one says why it waits. */
export function keptReason(by: KeptBy): string {
  switch (by.kind) {
    case 'rescheduled':
      return t('trash.kept.rescheduled', { when: appointmentWhen(by) });
    case 'appointment':
      return t('trash.kept.appointment', { when: appointmentWhen(by) });
    case 'member':
      return t('trash.kept.member', { name: by.name });
  }
}

/** "12 lịch hẹn · 1 HĐ · 9 ghi chú KYC · 2 phân tích AI" of the purged customers. */
const customerRecordParts = (records: PurgeCounts['customerRecords']) => [
  {
    count: records.appointments,
    text: t('trash.records.appointments', { count: records.appointments }),
  },
  { count: records.policies, text: t('trash.records.policies', { count: records.policies }) },
  { count: records.kycNotes, text: t('trash.records.kycNotes', { count: records.kycNotes }) },
  { count: records.aiAnalyses, text: t('trash.records.aiAnalyses', { count: records.aiAnalyses }) },
];

/** The kinds a purge may keep, in the order of `PurgePlan.kept`. */
const KEPT_KINDS = ['appointment', 'person', 'team'] as const;

/**
 * The plan of the purge (mockup 11i), read from the rows of the list rather than by `previewPurge`:
 * they hold why each record is kept (TR-12) and what a customer goes with, so the dialog runs
 * `keptRecords` no second time for the rows it ran for (review of PR 710). The counts are the
 * command's; `kept` is in the order of the list, latest deleted first, not by id (review of PR 833).
 */
export function purgePlan(rows: readonly TrashRow[]): PurgePlan {
  const going = rows.filter((row) => !row.keptBy);
  const count = trashCounts(going);
  const customerRecords = { appointments: 0, policies: 0, kycNotes: 0, aiAnalyses: 0 };
  for (const { effect } of going) {
    if (effect.kind !== 'customer') continue;
    customerRecords.appointments += effect.appointments;
    customerRecords.policies += effect.policies;
    customerRecords.kycNotes += effect.kycNotes;
    customerRecords.aiAnalyses += effect.aiAnalyses;
  }
  const kept = KEPT_KINDS.flatMap((kind) =>
    rows.flatMap(({ kind: of, id, keptBy: by }) => (of === kind && by ? [{ kind, id, by }] : [])),
  );
  return {
    counts: {
      customers: count.customer,
      customerRecords,
      appointments: count.appointment,
      policies: count.policy,
      people: count.person,
      teams: count.team,
    },
    kept,
  };
}

/** The purge dialog (mockup 11i): what goes for good, and what stays. */
export interface PurgeView {
  readonly subtitle: string;
  /** Kind by kind, a customer with its records not deleted on their own ("kèm …"). */
  readonly facts: readonly { readonly term: string; readonly text: string }[];
  /** "Giữ lại n bản ghi còn được dùng" (TR-12), null when nothing is kept. */
  readonly kept: string | null;
}

export function purgeView({ counts, kept }: PurgePlan): PurgeView {
  const { customers, appointments, policies, people, teams } = counts;
  const fact = (kind: TrashRow['kind'], text: string) => ({
    term: t(`trash.kind.${kind}`),
    text,
  });
  return {
    subtitle: t('trash.purge.subtitle', {
      count: customers + appointments + policies + people + teams + kept.length,
    }),
    facts: [
      fact(
        'customer',
        customers === 0
          ? formatNumber(0)
          : t('trash.purge.customers', {
              count: customers,
              parts: joinParts(customerRecordParts(counts.customerRecords).map((p) => p.text)),
            }),
      ),
      fact('appointment', formatNumber(appointments)),
      fact('policy', formatNumber(policies)),
      fact('person', formatNumber(people)),
      fact('team', formatNumber(teams)),
    ],
    kept: kept.length === 0 ? null : t('trash.purge.kept', { count: kept.length }),
  };
}

/**
 * The line at the head of the card once the trash is purged (mockup 11j), sentence by sentence:
 * the screen places them side by side, as Nạp lại and Nhập backup place "Backup: …".
 */
export interface PurgedNotice {
  readonly title: string;
  /** "Xóa hẳn …": what went for good, a kind with none left out. */
  readonly deleted: string | null;
  /** "Giữ lại n bản ghi còn được dùng.", null when nothing was kept. */
  readonly kept: string | null;
  /** "Backup: …" of the exe, null in web mode. */
  readonly backup: string | null;
}

export function purgedNotice({ counts, kept, backup }: PurgedTrash): PurgedNotice {
  const records = customerRecordParts(counts.customerRecords).filter((part) => part.count > 0);
  const customers = (count: number) =>
    records.length === 0
      ? t('trash.records.customers', { count })
      : t('trash.purged.customersWith', {
          count,
          parts: joinParts(records.map((part) => part.text)),
        });
  const deleted = joinParts([
    counts.customers > 0 && customers(counts.customers),
    counts.appointments > 0 && t('trash.records.appointments', { count: counts.appointments }),
    counts.policies > 0 && t('trash.records.policies', { count: counts.policies }),
    counts.people > 0 && t('trash.records.people', { count: counts.people }),
    counts.teams > 0 && t('trash.records.teams', { count: counts.teams }),
  ]);
  return {
    title: t('trash.purged.title'),
    deleted: deleted === '' ? null : t('trash.purged.deleted', { parts: deleted }),
    kept: kept.length === 0 ? null : t('trash.purged.kept', { count: kept.length }),
    backup: backup ? t('settings.demo.doneBackup', { file: backup }) : null,
  };
}

/** A purge refused (mockup 11j; D7, D8, D9), at the place of the notice. */
export interface PurgeRefusal {
  readonly title: string;
  readonly detail: string;
}

/** Why the purge was refused, and that the data did not change. */
export function purgeFailure(error: unknown): PurgeRefusal {
  return {
    title: t(isUnsavedChangesError(error) ? 'trash.purge.failedUnsaved' : 'trash.purge.failed'),
    detail: t('trash.purge.unchanged'),
  };
}
