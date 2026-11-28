/**
 * Entities the metrics are computed from (ADR-0007, approved at G2). Only the fields the stats
 * engine and the customer lifecycle need; KYC entities live elsewhere (ADR-0008).
 */
import type { Money } from './money';
import type { CalendarDate } from './period';
import type { PipelineStage } from './pipeline-stage';

/**
 * The colours a team's name may take, each the name of a token of the app (C3; ADR-0007 appendix
 * "Team & nhân sự"): Champagne, Xanh dương, Tím, Xanh ngọc, Xanh lá, Cam. Stored by name.
 */
export const TEAM_COLORS = ['accent', 'info', 'n2', 'submitted', 'ok', 'warn'] as const;
export type TeamColor = (typeof TEAM_COLORS)[number];

/** The icons a team may take beside its name (C3, as `TEAM_COLORS`). */
export const TEAM_ICONS = [
  'star',
  'sunrise',
  'sun',
  'mountain',
  'leaf',
  'flame',
  'shield',
  'anchor',
] as const;
export type TeamIcon = (typeof TEAM_ICONS)[number];

export interface Team {
  readonly id: string;
  readonly name: string;
  /**
   * Null: the default look, the name in the colour of the text and the shared team icon. The
   * database always gives both; the metrics need neither, so their fixtures leave them out.
   */
  readonly color?: TeamColor | null;
  readonly icon?: TeamIcon | null;
}

/** Only RM have metrics; the other roles take part in appointments as coordinators (G2 G). */
export const PERSON_ROLES = ['RM', 'TL', 'IS', 'BD', 'BDM'] as const;

export type PersonRole = (typeof PERSON_ROLES)[number];

/** Who may review a met meeting's outcome: the people who support it, never an RM (D9). */
export const REVIEWER_ROLES: readonly PersonRole[] = ['IS', 'TL', 'BDM', 'BD'];

/** Who belongs to a team, and must: IS / BD / BDM are shared by every team (D8, spec §6 rule 9). */
export const ROLES_WITH_TEAM: readonly PersonRole[] = ['RM', 'TL'];

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly role: PersonRole;
  /** The person's current team; v1 keeps no history of team moves (G2 E). */
  readonly teamId: string | null;
}

/** The role with metrics: customers, appointments and policies belong to an RM (G2 G). */
export const RM_ROLE: PersonRole = 'RM';

/** Whether `person` is an RM, the one role a record can belong to and be counted for. */
export const isRm = (person: Pick<Person, 'role'>): boolean => person.role === RM_ROLE;

/** Closed stages a customer can be reopened from, always back to N3 (T-027). */
export const CLOSED_STAGES = ['ON_HOLD', 'LOST'] as const;

export type ClosedStage = (typeof CLOSED_STAGES)[number];

export type CustomerStage = PipelineStage | ClosedStage;

export interface Customer {
  readonly id: string;
  readonly name: string;
  /** The RM in charge; the customer's metrics count for this RM and their team (G2 E). */
  readonly rmId: string;
  /** Always equal to the `to` of the customer's latest stage transition. */
  readonly stage: CustomerStage;
}

/**
 * One change of a customer's stage. `from` is null for the stage the customer was created in.
 * Transitions recorded on the same day are ordered as they were recorded.
 */
export interface StageTransition {
  readonly id: string;
  readonly customerId: string;
  readonly from: CustomerStage | null;
  readonly to: CustomerStage;
  readonly date: CalendarDate;
  /** Set when the change was recorded as the "stage after" of an appointment; null for manual edits. */
  readonly appointmentId: string | null;
}

/** Đã lên lịch / Đã gặp / Dời lịch / KH hủy / Không gặp được (G2 B). */
export const APPOINTMENT_STATUSES = [
  'SCHEDULED',
  'MET',
  'RESCHEDULED',
  'CANCELLED',
  'NO_SHOW',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface Appointment {
  readonly id: string;
  readonly customerId: string;
  /** The RM in charge of the appointment. */
  readonly rmId: string;
  /** TL/IS/BD/BDM joining the meeting, never an RM (DR-47); they get no metrics from it. */
  readonly coordinatorIds: readonly string[];
  /** The meeting day; an RF counts on this day (G2 C). */
  readonly date: CalendarDate;
  readonly status: AppointmentStatus;
  /**
   * Structured outcome (W3): the customer's stage after the meeting. Only a `MET` appointment has
   * one; every other status keeps it null (G2). When it differs from the stage before, the change
   * is recorded as a transition pointing back to this appointment.
   */
  readonly stageAfter: CustomerStage | null;
  readonly expectedCaseSize: Money | null;
  /**
   * When the case size dự kiến was entered or last changed, as an ISO instant (golden D mục 4 điểm
   * 2): there when and only when the case size is; the Forecast counts the latest one of a customer.
   * Optional for the metrics alone, which need none and whose fixtures leave it out: the database
   * always gives it and the Forecast takes no appointment without it (`ForecastAppointment`).
   */
  readonly expectedCaseSizeAt?: string | null;
  readonly nextStep: string | null;
  readonly note: string;
}

/**
 * KPI tháng of a team (golden D mục 4 điểm 6): its Doanh số target for one month, `yyyy-mm`. A team
 * without one for a month has no KPI then; RM have none, the whole is the sum of the teams.
 */
export interface TeamTarget {
  readonly teamId: string;
  readonly month: string;
  readonly amount: Money;
}

export interface Policy {
  readonly id: string;
  readonly customerId: string;
  /** The RM in charge written on the policy; the policy counts for this RM and their team (G2 E). */
  readonly rmId: string;
  /** Day the customer paid and the policy was submitted. */
  readonly submittedDate: CalendarDate;
  readonly submittedFyp: Money;
  /** Null until the policy is issued. */
  readonly issuedDate: CalendarDate | null;
  /** Defaults to `submittedFyp` when issued; the Owner may overwrite it by hand (G2 D). */
  readonly issuedFyp: Money | null;
  /**
   * Null unless cancelled; only an issued policy is, on its issue day at the earliest. The
   * cancelled FYP is `issuedFyp` (golden `docs/golden/chi-so.md` mục 4.4).
   */
  readonly cancelledDate: CalendarDate | null;
}

/** Góc nhìn: everyone, one team, or one RM. */
export type Scope =
  | { readonly kind: 'all' }
  | { readonly kind: 'team'; readonly teamId: string }
  | { readonly kind: 'rm'; readonly rmId: string };
