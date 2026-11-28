import { describe, expect, it } from 'vitest';
import type { AppointmentRecord } from '@p2c/db';
import { calendarDate } from '@p2c/domain';
import { readMoney } from '../money-view';
import { metDraftOf } from './MetFields';
import { readOutcome } from './outcome-form';

const met: AppointmentRecord = {
  id: 'a-1',
  customerId: 'c-1',
  rmId: 'p-re',
  coordinatorIds: [],
  date: calendarDate(2026, 9, 10),
  time: null,
  status: 'MET',
  stageAfter: 'N2',
  expectedCaseSize: 500_000_000,
  expectedCaseSizeAt: '2026-09-10T03:00:00.000Z',
  createdAt: '2026-09-01T02:00:00.000Z',
  nextStep: 'Gặp cùng TL',
  note: '',
  triggerType: 'REFERRAL',
  triggerNote: null,
  rescheduledFromId: null,
  outcomeReviewerId: 'p-tl',
};

describe('metDraftOf', () => {
  it('fills the draft from a met appointment, keeping its reviewer', () => {
    const draft = metDraftOf(met);
    expect(draft).toMatchObject({ stageAfter: 'N2', reviewerId: 'p-tl', nextStep: 'Gặp cùng TL' });
    expect(readMoney(draft.caseSize)).toEqual({ ok: true, amount: 500_000_000 });
  });

  it('leaves missing values empty', () => {
    expect(
      metDraftOf({ ...met, outcomeReviewerId: null, nextStep: null, expectedCaseSize: null }),
    ).toEqual({ stageAfter: 'N2', reviewerId: '', nextStep: '', caseSize: '' });
  });

  // T-536 (golden D mục 4 điểm 1): 6c opens with the number of the appointment, so recording the
  // meeting without touching the field sends that number back, which the command keeps as entered.
  it('opens the outcome of a booked appointment with its case size, the rest empty', () => {
    const booked: AppointmentRecord = {
      ...met,
      status: 'SCHEDULED',
      stageAfter: null,
      nextStep: null,
      outcomeReviewerId: null,
    };
    const draft = metDraftOf(booked);
    expect(draft).toMatchObject({ stageAfter: null, reviewerId: '', nextStep: '' });
    expect(
      readOutcome({
        status: 'MET',
        ...draft,
        stageAfter: 'N2',
        nextStep: 'Gặp cùng TL',
        note: '',
        next: null,
      }),
    ).toMatchObject({ ok: true, outcome: { expectedCaseSize: 500_000_000 } });
    expect(
      metDraftOf({ ...booked, expectedCaseSize: null, expectedCaseSizeAt: null }).caseSize,
    ).toBe('');
  });
});
