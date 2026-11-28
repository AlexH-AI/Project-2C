import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_ROWS_D,
  CUSTOMER_ROWS_D,
  FORECAST_GOLDEN_CASES,
  POLICIES_D,
  TEAM_TARGETS_D,
} from './forecast.fixture';
import { PEOPLE, TEAMS } from './metrics.fixture';

// These tests keep the golden data internally consistent. They compute no Forecast: the figures
// are tested against the expected results in `forecast.test.ts` and, through the commands, in
// `packages/db/src/golden-forecast.test.ts`.

const customers = new Map(CUSTOMER_ROWS_D.map((row) => [row.customer.id, row]));
const rows = new Map(APPOINTMENT_ROWS_D.map((row) => [row.appointment.id, row]));
const rmIds = new Set(PEOPLE.filter((person) => person.role === 'RM').map((person) => person.id));

describe('golden Forecast fixture (scenario D)', () => {
  it('holds the rows of mục 1 under unique ids, and F01–F28', () => {
    expect(customers.size).toBe(CUSTOMER_ROWS_D.length);
    expect([...rows.keys()]).toEqual(
      Array.from({ length: 31 }, (_, index) => `fc-${String(index + 1).padStart(2, '0')}`),
    );
    expect(POLICIES_D.map((policy) => policy.id)).toEqual(
      [31, 32, 33, 34, 35, 36].map((number) => `hd-${number}`),
    );
    expect(FORECAST_GOLDEN_CASES.map((golden) => golden.id)).toEqual(
      Array.from({ length: 28 }, (_, index) => `F${String(index + 1).padStart(2, '0')}`),
    );
  });

  it('gives every customer, appointment and policy an RM, and each policy the RM of its customer', () => {
    for (const { customer } of CUSTOMER_ROWS_D) expect(rmIds.has(customer.rmId)).toBe(true);
    for (const { appointment } of APPOINTMENT_ROWS_D) {
      expect(rmIds.has(appointment.rmId)).toBe(true);
      expect(customers.has(appointment.customerId)).toBe(true);
    }
    for (const policy of POLICIES_D) {
      expect(customers.get(policy.customerId)?.customer.rmId).toBe(policy.rmId);
    }
  });

  it('stamps a case size when and only when the appointment has one, booked by then', () => {
    for (const { appointment, rescheduledFromId } of APPOINTMENT_ROWS_D) {
      const { expectedCaseSize, expectedCaseSizeAt, createdAt } = appointment;
      expect(expectedCaseSizeAt === null).toBe(expectedCaseSize === null);
      // Only a rescheduled appointment has a number older than itself: the old one's.
      if (expectedCaseSizeAt !== null && rescheduledFromId === null) {
        expect(createdAt <= expectedCaseSizeAt).toBe(true);
      }
    }
  });

  it('chains fc-16 from the rescheduled fc-15, with its case size and stamp', () => {
    const chained = APPOINTMENT_ROWS_D.filter((row) => row.rescheduledFromId !== null);
    expect(chained.map((row) => row.appointment.id)).toEqual(['fc-16']);
    const [{ appointment, rescheduledFromId }] = chained as [(typeof chained)[number]];
    const from = rows.get(rescheduledFromId!)!.appointment;
    expect(from).toMatchObject({
      id: 'fc-15',
      status: 'RESCHEDULED',
      customerId: appointment.customerId,
      expectedCaseSize: appointment.expectedCaseSize,
      expectedCaseSizeAt: appointment.expectedCaseSizeAt,
    });
  });

  it('marks as deleted fc-18 and KH 64 alone', () => {
    expect(
      APPOINTMENT_ROWS_D.filter((row) => row.deleted).map((row) => row.appointment.id),
    ).toEqual(['fc-18']);
    expect(CUSTOMER_ROWS_D.filter((row) => row.deleted).map((row) => row.customer.id)).toEqual([
      'kh-64',
    ]);
  });

  it('sets a KPI tháng for each team', () => {
    expect(TEAM_TARGETS_D.map((target) => target.teamId)).toEqual(TEAMS.map((team) => team.id));
  });

  it('makes each Dự kiến the sum of N1, N2 and N3, and each change that of a known appointment', () => {
    for (const { expected, change } of FORECAST_GOLDEN_CASES) {
      expect(expected.N1 + expected.N2 + expected.N3).toBe(expected.expected);
      if (change) expect(rows.has(change.appointmentId)).toBe(true);
    }
  });
});
