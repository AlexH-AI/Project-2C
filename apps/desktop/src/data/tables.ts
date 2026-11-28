/**
 * The tables the screens show, read once per revision and shared by every screen (T-151, DR-20):
 * moving between screens, or re-rendering one, reads nothing until a command changes the data.
 */
import {
  listAppointments,
  listCustomers,
  listPeople,
  listPolicies,
  listStageTransitions,
  listTeams,
  listTeamTargets,
  type AppointmentRecord,
  type CustomerRecord,
  type Database,
} from '@p2c/db';
import {
  byName,
  type Person,
  type Policy,
  type StageTransition,
  type Team,
  type TeamTarget,
} from '@p2c/domain';

/**
 * Every live record of each kind, as the `list*` reads of `@p2c/db` give them; teams, people and
 * customers by name (`byName`), the order every picker, chart and list shows. Never mutate.
 *
 * Each table is read from the database of its revision when first asked for. So never keep one
 * across an `await`: a change of the data leaves it out of date, and once a reload or an import
 * has closed that database, a table not read yet throws. Take it again instead (`useTables`).
 */
export interface Tables {
  readonly teams: readonly Team[];
  readonly people: readonly Person[];
  readonly customers: readonly CustomerRecord[];
  readonly appointments: readonly AppointmentRecord[];
  readonly policies: readonly Policy[];
  readonly transitions: readonly StageTransition[];
  /** The KPI tháng of the live teams, by team and month (golden D mục 4 điểm 6). */
  readonly teamTargets: readonly TeamTarget[];
}

/** `rows` by name, in place: the database lists them by id (DR-48). */
export function sortedByName<T extends { readonly name: string }>(rows: T[]): T[] {
  return rows.sort((a, b) => byName(a.name, b.name));
}

/** The tables of `db`, each read the first time a screen asks for it, then kept. */
export function readTables(db: Database): Tables {
  const once = <T>(read: (db: Database) => T) => {
    let value: { readonly rows: T } | undefined;
    return () => (value ??= { rows: read(db) }).rows;
  };
  const teams = once((db) => sortedByName(listTeams(db)));
  const people = once((db) => sortedByName(listPeople(db)));
  const customers = once((db) => sortedByName(listCustomers(db)));
  const appointments = once(listAppointments);
  const policies = once(listPolicies);
  const transitions = once(listStageTransitions);
  const teamTargets = once(listTeamTargets);
  return {
    get teams() {
      return teams();
    },
    get people() {
      return people();
    },
    get customers() {
      return customers();
    },
    get appointments() {
      return appointments();
    },
    get policies() {
      return policies();
    },
    get transitions() {
      return transitions();
    },
    get teamTargets() {
      return teamTargets();
    },
  };
}
