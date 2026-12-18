import { useMemo, useState } from 'react';
import type { AppointmentRecord } from '@p2c/db';
import {
  compareDates,
  formatDate,
  normalizeText,
  type AppointmentStatus,
  type CalendarDate,
} from '@p2c/domain';
import { TextField } from '@p2c/ui';
import { useTables } from '../../data/AppDataContext';
import { t } from '../../i18n';
import { ReadDots, useMasked } from '../../shell/NameMask';
import { ALERT } from '../classes';
import { withNode } from '../i18n-node';
import { formatAmountCompact } from '../money-view';
import { CaseSizeField, DateSuggestion, dateFieldError, dateReading } from './AppointmentDialog';
import {
  dayText,
  enteredDay,
  parseTime,
  readScheduleDate,
  rescheduleReason,
  withTime,
} from './appointment-form';
import { rescheduleForecast, STATUS_BADGE } from './appointments-view';
import { caseSizeText, movedCaseSize } from './outcome-form';

/** An appointment's day and time as the dialogs write it: `dd/mm/yyyy hh:mm`. */
export const whenText = (a: Pick<AppointmentRecord, 'date' | 'time'>) =>
  withTime(formatDate(a.date), a.time);

/** The appointment shown in "Khi lưu" (6e, 6i): `28/09 14:00`, the year when not this one. */
export const shortWhen = (a: Pick<AppointmentRecord, 'date' | 'time'>, today: CalendarDate) =>
  withTime(dayText(a.date, today), a.time);

/**
 * "Khi lưu" of mockups 6e, 6i: the appointment shown and its new status as a label (mockup
 * `.badge`, drawn as the labels of components.html 07), then the new appointment, its day in bold.
 */
export function OnSave({
  title,
  oldLine,
  status,
  newLine,
  next,
}: {
  title: string;
  /** The line of the appointment shown, its `{status}` slot left to fill. */
  oldLine: string;
  status: AppointmentStatus;
  /** The line of the new appointment, its `{when}` slot left to fill. */
  newLine: string;
  next: Pick<AppointmentRecord, 'date' | 'time'> | null;
}) {
  return (
    <div className={`${ALERT} border-info`}>
      <b>{title}</b>
      <ul className="m-0 pl-5 tabular-nums">
        <li>
          {withNode(
            oldLine,
            'status',
            <span className={STATUS_BADGE[status]}>{t(`appointmentStatus.${status}`)}</span>,
          )}
        </li>
        <li>
          {withNode(newLine, 'when', next ? <b>{whenText(next)}</b> : t('reschedule.newDay'))}
        </li>
      </ul>
    </div>
  );
}

/**
 * The new day of a scheduled appointment (mockup 6e), shared by "Dời lịch" and the outcome
 * dialog. `submit` marks the form tried and gives the new day, or null while it is not one; with
 * it the case size of the new appointment, only once it is not the old one's (golden D mục 4 điểm
 * 5: kept, the command carries the number and when it was entered).
 */
export function useRescheduleForm(old: AppointmentRecord, today: CalendarDate) {
  const [dateText, setDateText] = useState('');
  const [timeText, setTimeText] = useState(old.time ?? '');
  const [caseSize, setCaseSize] = useState(() => caseSizeText(old.expectedCaseSize));
  const [reason, setReason] = useState('');
  const [backfill, setBackfill] = useState(false);
  const [attempted, setAttempted] = useState(false);

  // The new day is today or later; a day past only to back-fill a meeting held then (Owner 29/09).
  const date = readScheduleDate(dateText, today, backfill ? 'any' : 'reschedule');
  const time = parseTime(timeText);
  const same =
    date.ok && time.ok && compareDates(date.date, old.date) === 0 && time.time === old.time;
  const size = movedCaseSize(caseSize, old.expectedCaseSize);
  const when =
    date.ok && time.ok && !same && size.ok
      ? { date: date.date, time: time.time, ...size.sent }
      : null;
  return {
    old,
    today,
    dateText,
    setDateText,
    timeText,
    setTimeText,
    caseSize,
    setCaseSize,
    /** Whether the field reads the number of the appointment moved, which has one. */
    sizeKept: size.ok && !('expectedCaseSize' in size.sent) && old.expectedCaseSize !== null,
    /** The case size of the new appointment: typed, or the old one's; none while refused. */
    nextSize: !size.ok
      ? null
      : 'expectedCaseSize' in size.sent
        ? (size.sent.expectedCaseSize ?? null)
        : old.expectedCaseSize,
    reason,
    setReason,
    backfill,
    setBackfill,
    attempted,
    date,
    time,
    same,
    when,
    submit: () => {
      setAttempted(true);
      return when;
    },
  };
}

export type RescheduleForm = ReturnType<typeof useRescheduleForm>;

/**
 * Mockup 6e: new day and time, "Nhập bù", the reason, and what saving does, of the Forecast too
 * for an appointment it lists (forecast.html `#dialogs`).
 */
export function RescheduleFields({
  form,
  onEdit,
  autoFocus,
}: {
  form: RescheduleForm;
  /** Called on every change, e.g. to clear a failure shown above. */
  onEdit: () => void;
  autoFocus?: boolean;
}) {
  const { old, today, date, time, same } = form;
  const masked = useMasked();
  const { customers, appointments } = useTables();
  const next = date.ok && time.ok ? { date: date.date, time: time.time } : null;
  const stage = customers.find((customer) => customer.id === old.customerId)?.stage;
  // Only this customer's appointments bear on its number: not every customer's on each key.
  const own = useMemo(
    () => appointments.filter((a) => a.customerId === old.customerId),
    [appointments, old.customerId],
  );
  const moved = next && { ...next, expectedCaseSize: form.nextSize };
  const fc = rescheduleForecast(old, moved, stage, today, own);
  const reason = rescheduleReason(form.reason);
  const pending = normalizeText(form.dateText) === '' && !form.attempted;
  const past = !date.ok && date.error === 'past';
  const dateError = same
    ? t('reschedule.same')
    : pending
      ? undefined
      : past
        ? t('reschedule.past', { date: formatDate(date.date), today: formatDate(today) })
        : dateFieldError(date, today);
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    onEdit();
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={t('reschedule.date')}
          value={form.dateText}
          onChange={edit(form.setDateText)}
          error={dateError}
          hint={date.ok && !same ? dateReading(date) : undefined}
          required
          autoFocus={autoFocus}
        />
        <TextField
          label={t('reschedule.time')}
          value={form.timeText}
          onChange={edit(form.setTimeText)}
          error={time.ok ? undefined : t('appointmentForm.timeError')}
        />
      </div>
      <DateSuggestion date={date} onUse={edit(form.setDateText)} help={false} />
      {(past || form.backfill) && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.backfill}
            onChange={(event) => form.setBackfill(event.target.checked)}
          />
          {t('reschedule.backfill')}
        </label>
      )}
      <CaseSizeField
        label={t('reschedule.caseSize')}
        value={form.caseSize}
        onChange={edit(form.setCaseSize)}
        hint={(read) =>
          form.sizeKept && old.expectedCaseSizeAt
            ? t('reschedule.caseSizeKept', { read, date: enteredDay(old.expectedCaseSizeAt) })
            : read
        }
      />
      <TextField
        label={t('reschedule.reason')}
        value={form.reason}
        onChange={edit(form.setReason)}
      />
      <OnSave
        title={t('reschedule.onSave')}
        oldLine={t(fc.leaves ? 'reschedule.oldLeaves' : 'reschedule.oldBecomes', {
          when: shortWhen(old, today),
        })}
        status="RESCHEDULED"
        newLine={
          next && fc.moves !== null
            ? t('reschedule.newOneMoves', {
                size: formatAmountCompact(fc.moves),
                date: dayText(next.date, today),
              })
            : t('reschedule.newOne')
        }
        next={next}
      />
      {reason !== null && (
        <p className="m-0 text-xs text-fg-2 tabular-nums">
          {/* The reason masked reads "đã ẩn", as in Các lần hẹn trước (T-584). */}
          <ReadDots
            text={t('reschedule.historyRead', {
              date: dayText(old.date, today),
              note: masked.text(reason),
            })}
          />
        </p>
      )}
    </>
  );
}
