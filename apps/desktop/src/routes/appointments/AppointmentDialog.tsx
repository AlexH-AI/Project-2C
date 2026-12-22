import { useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  APPOINTMENT_TRIGGERS,
  scheduleAppointment,
  type AppointmentRecord,
  type AppointmentTrigger,
  type CustomerRecord,
} from '@p2c/db';
import {
  appointmentGroup,
  formatDate,
  formatDayMonth,
  isRm,
  normalizeText,
  type CalendarDate,
  type Person,
} from '@p2c/domain';
import { Button, Dialog, SelectField, TextField } from '@p2c/ui';
import { MoneyField } from '../MoneyField';
import { amountRead, formRefusal } from '../money-view';
import { useAppData } from '../../data/AppDataContext';
import { errorMessage, t } from '../../i18n';
import { CustomerName, ReadDots, useMasked } from '../../shell/NameMask';
import { rmOptions } from '../../shell/scope';
import { routeToHash } from '../../shell/routes';
import { ALERT, FOCUS, LINK } from '../classes';
import { dateReadText } from '../date-text';
import { Actions, FailureAlert, useSaveFailure } from '../customers/CustomerDialogs';
import { stageBadge } from '../stage-badge';
import {
  dayText,
  enteredDay,
  latestCaseSize,
  MAX_HISTORY,
  parseTime,
  prefill,
  priorMeetings,
  readScheduleDate,
  searchCustomers,
  withTime,
  type PriorMeetings,
  type ScheduleDate,
} from './appointment-form';
import {
  addedNote,
  personLabel,
  STATUS_TONE,
  statusLabel,
  type AppointmentData,
} from './appointments-view';
import { caseSizeText, readCaseSize } from './outcome-form';

const CHIP = 'cursor-pointer rounded-control border border-border bg-surface-2 px-2 py-0.5 text-xs';
const MATCHES = 6;

/**
 * How the day typed reads back: `Thứ Hai 28/09/2026 · 2 ngày nữa` (mockup `.read`), in English
 * `Mon 28 Sep 2026 · in 2 days` (golden so-va-tien-te.md §7 Y02, `dateRead`).
 */
export function dateReading(date: Extract<ScheduleDate, { ok: true }>): string {
  const n = Math.abs(date.daysFromToday);
  const when =
    date.daysFromToday === 0
      ? t('appointmentForm.whenToday')
      : t(date.daysFromToday > 0 ? 'appointmentForm.whenAhead' : 'appointmentForm.whenBehind', {
          n,
        });
  return t('appointmentForm.dateRead', {
    weekday: t(`weekdayLong.${date.weekday}`),
    date: dateReadText(date.date),
    when,
  });
}

/**
 * Mockup 6a/6b: a new appointment. With `from` (a past appointment) it is the next one (6h):
 * filled in from it, the day today or later, and no link back to it. `customer` fixes the customer.
 * `onSeeAll` replaces going to the customer profile for "Xem tất cả" (the dialog is open on it).
 */
export function AppointmentDialog({
  data,
  customer: fixed,
  from,
  onClose,
  onCreated,
  onSeeAll,
}: {
  data: AppointmentData;
  customer?: CustomerRecord;
  from?: AppointmentRecord;
  onClose: () => void;
  onCreated: (appointment: AppointmentRecord) => void;
  onSeeAll?: () => void;
}) {
  const app = useAppData();
  const today = app.today();
  const [customer, setCustomer] = useState(fixed);
  const [query, setQuery] = useState('');
  // The customer's RM, who may have taken over since `from` was booked (T-233).
  const [rmId, setRmId] = useState(fixed?.rmId ?? from?.rmId ?? '');
  const [filled] = useState(() => from && prefill(from.date, today));
  const [dateText, setDateText] = useState(filled?.text ?? '');
  const [timeText, setTimeText] = useState(from?.time ?? '');
  // A suggestion: the number the customer's appointments had last (golden D mục 4 điểm 4).
  const [sizeFilled, setSizeFilled] = useState(
    () => (fixed && latestCaseSize(data.appointments, fixed.id)) ?? null,
  );
  const [caseSize, setCaseSize] = useState(() => caseSizeText(sizeFilled?.amount ?? null));
  const [trigger, setTrigger] = useState<AppointmentTrigger | ''>(from?.triggerType ?? '');
  const [triggerNote, setTriggerNote] = useState(from?.triggerNote ?? '');
  const [coordinatorIds, setCoordinatorIds] = useState<readonly string[]>(
    from?.coordinatorIds ?? [],
  );
  const [attempted, setAttempted] = useState(false);
  const { failure, setFailure, edit } = useSaveFailure();

  const rmChoices = useMemo(() => rmOptions(data.people, data.teams), [data]);
  const history = useMemo(
    () => (customer ? priorMeetings(data, customer.id, today) : undefined),
    [data, customer, today],
  );
  const date = readScheduleDate(dateText, today, from ? 'fromToday' : 'any', filled);
  const time = parseTime(timeText);
  const size = readCaseSize(caseSize);
  // Empty as `parseQuickDate` reads it: nothing to see waits for Lưu too (DR6-150).
  const pending = normalizeText(dateText) === '' && !attempted;

  const dateError = pending ? undefined : dateFieldError(date, today);

  const save = () => {
    setAttempted(true);
    if (!customer || !rmId || !trigger || !date.ok || !time.ok || size?.ok === false) return;
    try {
      const created = app.run((db) =>
        scheduleAppointment(db, {
          customerId: customer.id,
          rmId,
          date: date.date,
          time: time.time,
          expectedCaseSize: size?.amount ?? null,
          triggerType: trigger,
          triggerNote,
          coordinatorIds: liveIds(data.people, coordinatorIds),
        }),
      );
      onCreated(created);
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={t(from ? 'appointmentForm.nextTitle' : 'appointmentForm.title')}
      subtitle={
        from
          ? t('appointmentForm.nextSub', {
              date: withTime(formatDate(from.date), from.time),
              status: statusLabel(from, today).text,
            })
          : t('appointmentForm.sub')
      }
      onClose={onClose}
      onSubmit={save}
      actions={<Actions onClose={onClose} save={t('appointmentForm.create')} />}
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <CustomerField
        customers={data.customers}
        customer={customer}
        fixed={fixed !== undefined}
        query={query}
        onQuery={setQuery}
        onPick={(picked) => {
          const latest = picked ? latestCaseSize(data.appointments, picked.id) : null;
          setCustomer(picked);
          setRmId(picked?.rmId ?? '');
          setSizeFilled(latest);
          setCaseSize(caseSizeText(latest?.amount ?? null));
        }}
        error={attempted && !customer ? t('appointmentForm.customerRequired') : undefined}
        history={history}
      />
      {/* Filled in from a past appointment, 6h has no history (mockups 6a / 6h, T-298). */}
      {customer && history && !from && (
        <History customer={customer} history={history} today={today} onSeeAll={onSeeAll} />
      )}
      <SelectField
        label={t('appointmentForm.rm')}
        value={rmId}
        options={rmChoices}
        placeholder={t('customerForm.rmPick')}
        onChange={edit(setRmId)}
        error={attempted && !rmId ? t('error.RM_REQUIRED') : undefined}
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={t(from ? 'appointmentForm.dateNext' : 'appointmentForm.date')}
          value={dateText}
          onChange={edit(setDateText)}
          error={dateError}
          hint={date.ok ? dateReading(date) : undefined}
          required
          autoFocus={fixed !== undefined}
        />
        <TextField
          label={t('appointmentForm.time')}
          value={timeText}
          onChange={edit(setTimeText)}
          error={time.ok ? undefined : t('appointmentForm.timeError')}
        />
      </div>
      <DateSuggestion date={date} onUse={edit(setDateText)} help={!from} />
      <CaseSizeField
        label={t('outcome.caseSize')}
        value={caseSize}
        onChange={edit(setCaseSize)}
        hint={(read) =>
          // Said while the field still holds what it opened with; a number of no known day is not.
          sizeFilled?.at && caseSize === caseSizeText(sizeFilled.amount)
            ? t('appointmentForm.caseSizeFilled', { read, date: enteredDay(sizeFilled.at) })
            : read
        }
        help={t('appointmentForm.caseSizeHelp')}
      />
      <SelectField
        label={t('appointmentForm.trigger')}
        value={trigger}
        options={APPOINTMENT_TRIGGERS.map((value) => ({ value, label: t(`trigger.${value}`) }))}
        placeholder={t('appointmentForm.triggerPick')}
        onChange={edit((value: string) => setTrigger(value as AppointmentTrigger | ''))}
        error={attempted && !trigger ? t('appointmentForm.triggerRequired') : undefined}
        required
      />
      <LinesField
        label={t('appointmentForm.triggerNote')}
        value={triggerNote}
        onChange={edit(setTriggerNote)}
      />
      <CoordinatorsField people={data.people} ids={coordinatorIds} onChange={setCoordinatorIds} />
    </Dialog>
  );
}

/** The line breaks a one-line input drops (CR, LF); it keeps the others of `LINE_BREAK`. */
const DROPPED_BREAK = /[\r\n]/;

/**
 * A text field of the appointment dialogs, one line unless `rows` is set, that turns into a box of
 * lines once its text has a break the input would drop (CR or LF, a lone CR too): text stored with
 * lines (a backup edited by hand) would run together once edited (DR6-182). An input never holds
 * one, so pasting into it never swaps the field. A box it stays while the dialog is open, or
 * deleting the last break would swap the field and drop the focus mid-typing. The one place of
 * the rule, as `TextField` keeps its props (Issue 1138, Q5).
 */
export function LinesField(props: ComponentProps<typeof TextField>) {
  const lines = DROPPED_BREAK.test(props.value);
  const [hadLines, setHadLines] = useState(lines);
  if (lines && !hadLines) setHadLines(true);
  return <TextField {...props} rows={props.rows ?? (lines || hadLines ? 3 : undefined)} />;
}

/**
 * "Case size dự kiến" of the appointment dialogs (6a, 6c, 6e, 6f): read as every case size, above 0
 * or empty (F19), with what it reads as under it, which `hint` may say more about.
 */
export function CaseSizeField({
  label,
  value,
  onChange,
  hint = (read) => read,
  help,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** The line under a field that reads, given the amount as read (`amountRead`). */
  hint?: (read: string) => string;
  help?: string;
}) {
  const size = readCaseSize(value);
  return (
    <MoneyField
      label={label}
      value={value}
      onChange={onChange}
      refusal={
        size && !size.ok
          ? formRefusal(size, value, {
              code: 'notPositive',
              message: t('outcome.caseSizePositive'),
            })
          : undefined
      }
      hint={size?.ok ? hint(amountRead(size.amount)) : undefined}
      help={help}
    />
  );
}

/** The ids of people still there: a coordinator deleted since is dropped, not refused. */
export const liveIds = (people: readonly Person[], ids: readonly string[]) =>
  ids.filter((id) => people.some((person) => person.id === id));

/** "Người phối hợp": chips to remove, a list to add (mockups 6a, 6f). */
export function CoordinatorsField({
  people,
  ids,
  onChange,
}: {
  people: readonly Person[];
  ids: readonly string[];
  onChange: (ids: readonly string[]) => void;
}) {
  const [picked, setPicked] = useState('');
  const [addedId, setAddedId] = useState('');
  const box = useRef<HTMLFieldSetElement>(null);
  // No RM coordinates (ADR-0007: TL / IS / BD / BDM do), so the appointment's RM never is one.
  const coordinators = people.filter((person) => ids.includes(person.id));
  const addable = people
    .filter((person) => !isRm(person) && !ids.includes(person.id))
    .map((person) => ({ value: person.id, label: personLabel(person) }));
  const add = () => {
    const choice = addable.find((option) => option.value === picked);
    if (!choice) return;
    onChange([...ids, choice.value]);
    setPicked('');
    setAddedId(choice.value);
  };
  return (
    <fieldset
      ref={box}
      // `min-w-0`: a fieldset is as wide as its content at least, which a long name in the list
      // would push past the dialog (T-536).
      className="m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-0 p-0"
    >
      <legend className="field-label p-0">{t('appointmentForm.coordinators')}</legend>
      {coordinators.length > 0 && (
        <div className="flex w-full flex-wrap gap-1.5">
          {coordinators.map((person) => (
            <button
              key={person.id}
              type="button"
              aria-label={t('appointmentForm.coordinatorRemove', { name: personLabel(person) })}
              className={`${CHIP} ${FOCUS}`}
              onClick={() => {
                // The chip goes with its press: the focus goes to the list that adds (DR6-186).
                box.current?.querySelector('select')?.focus();
                onChange(ids.filter((id) => id !== person.id));
              }}
            >
              {personLabel(person)} {t('appointmentForm.coordinatorRemoveMark')}
            </button>
          ))}
        </div>
      )}
      {/* The list shrinks to the line once its longest choice is wider than the dialog. */}
      <div className="min-w-0">
        <SelectField
          label={t('appointmentForm.coordinatorPick')}
          labelHidden
          value={picked}
          options={addable}
          placeholder={t('appointmentForm.coordinatorAdd')}
          onChange={setPicked}
        />
      </div>
      <Button aria-disabled={!picked || undefined} onClick={add}>
        {t('appointmentForm.coordinatorAddButton')}
      </Button>
      <span role="status" className="sr-only">
        {addedNote(people, ids, addedId)}
      </span>
      <span className="w-full text-xs text-fg-3">{t('appointmentForm.coordinatorHelp')}</span>
    </fieldset>
  );
}

/** The error under the day field, once it is not a day the form takes. */
export function dateFieldError(date: ScheduleDate, today: CalendarDate): string | undefined {
  if (date.ok) return undefined;
  return date.error === 'past'
    ? t('appointmentForm.past', { date: formatDate(date.date), today: formatDate(today) })
    : t(`date.error.${date.error}`);
}

/**
 * A year-less day long past, or one this year lacks (29/02), offers the same day next year (6b);
 * early in the year, one not yet come offers the same day last year (ADR-0007, Owner 23/10/2026).
 * The RM picks.
 */
export function DateSuggestion({
  date,
  onUse,
  help,
}: {
  date: ScheduleDate;
  onUse: (text: string) => void;
  help: boolean;
}) {
  if (!('suggestion' in date) || !date.suggestion) return null;
  const other = formatDate(date.suggestion);
  const lastYear = 'date' in date && date.suggestion.year < date.date.year;
  // Without `date` it is a day this year lacks (29/02, DR-39): no past appointment, so no note
  // about those.
  return (
    <p className={`${ALERT} flex flex-col items-start gap-1.5 border-warn`}>
      {!('date' in date)
        ? t('appointmentForm.suggestMissing', {
            year: date.suggestion.year - 1,
            date: formatDayMonth(date.suggestion),
            next: other,
          })
        : lastYear
          ? t('appointmentForm.suggestLastYear', {
              date: formatDate(date.date),
              n: date.daysFromToday,
              when: other,
            })
          : t('appointmentForm.suggest', {
              date: formatDate(date.date),
              n: Math.abs(date.daysFromToday),
              next: other,
            })}
      <button
        type="button"
        className={`${CHIP} ${FOCUS}`}
        onClick={(event) => {
          // It goes with its press: the focus goes to the day field it fills, the first of the row
          // just before the note, in both dialogs that show one (DR6-186).
          event.currentTarget.parentElement?.previousElementSibling
            ?.querySelector('input')
            ?.focus();
          onUse(other);
        }}
      >
        {t('appointmentForm.suggestUse', { date: other })}
      </button>
      {help && 'date' in date && (
        <span className="text-xs text-fg-2">
          {t(lastYear ? 'appointmentForm.suggestLastYearHelp' : 'appointmentForm.suggestHelp')}
        </span>
      )}
    </p>
  );
}

/** A fixed customer, or a search by name / code to pick one (mockup 6a "Khách hàng"). */
function CustomerField({
  customers,
  customer,
  fixed,
  query,
  onQuery,
  onPick,
  error,
  history,
}: {
  customers: readonly CustomerRecord[];
  customer: CustomerRecord | undefined;
  fixed: boolean;
  query: string;
  onQuery: (query: string) => void;
  onPick: (customer: CustomerRecord | undefined) => void;
  error: string | undefined;
  history: PriorMeetings | undefined;
}) {
  const matches = useMemo(() => searchCustomers(customers, query, MATCHES), [customers, query]);
  // A match picked goes with the list: the focus goes to "Đổi KH", which takes its place (DR6-186).
  const [picked, setPicked] = useState(false);
  if (customer) {
    return (
      <div className="flex flex-col gap-1">
        <span className="field-label">{t('appointmentForm.customer')}</span>
        <p className="m-0 flex flex-wrap items-center gap-2">
          <b>
            <CustomerName name={customer.name} />
          </b>
          <span className="text-fg-3 tabular-nums">{customer.code}</span>
          {stageBadge(customer.stage)}
          {!fixed && (
            <button
              type="button"
              autoFocus={picked}
              className={`${CHIP} ${FOCUS} ml-auto`}
              onClick={() => onPick(undefined)}
            >
              {t('appointmentForm.customerChange')}
            </button>
          )}
        </p>
        {history && (
          <span className="text-xs text-fg-2 tabular-nums">
            {history.lastMet
              ? t('appointmentForm.meetings', {
                  n: history.metCount + 1,
                  date: formatDate(history.lastMet),
                })
              : t('appointmentForm.neverMet')}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <TextField
        label={t('appointmentForm.customer')}
        value={query}
        onChange={onQuery}
        hint={t('appointmentForm.customerHint')}
        error={error}
        required
        autoFocus
      />
      {normalizeText(query) !== '' && (
        <ul
          aria-label={t('appointmentForm.customerResults')}
          className="m-0 flex list-none flex-col gap-1 p-0"
        >
          {matches.length === 0 && (
            <li className="text-fg-3">{t('appointmentForm.customerNone')}</li>
          )}
          {matches.map((match) => (
            <li key={match.id}>
              <button
                type="button"
                className={`${CHIP} ${FOCUS} flex w-full items-center gap-2 text-left text-sm`}
                onClick={() => {
                  setPicked(true);
                  onPick(match);
                }}
              >
                <b>
                  <CustomerName name={match.name} />
                </b>
                <span className="text-fg-3 tabular-nums">{match.code}</span>
                {stageBadge(match.stage)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * "Các lần hẹn trước": the 5 latest, newest first; the year shows when it is not this year's. A
 * stage moved or kept reads as badges, with no RF mark (mockup 6a, T-298).
 */
function History({
  customer,
  history,
  today,
  onSeeAll,
}: {
  customer: CustomerRecord;
  history: PriorMeetings;
  today: CalendarDate;
  onSeeAll: (() => void) | undefined;
}) {
  const masked = useMasked();
  if (history.rows.length === 0) return null;
  return (
    <section aria-label={t('appointmentForm.history')} className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{t('appointmentForm.history')}</span>
        {history.rows.length > MAX_HISTORY && (
          <a
            href={routeToHash({ screen: 'customer', id: customer.id })}
            onClick={
              onSeeAll &&
              ((event) => {
                event.preventDefault();
                onSeeAll();
              })
            }
            className={LINK}
          >
            {t('appointmentForm.historyAll', { n: history.rows.length })}
          </a>
        )}
      </div>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-xs">
        {history.rows.slice(0, MAX_HISTORY).map(({ appointment: a, outcome }) => {
          const status = statusLabel(a, today);
          // Coloured words as mockup 6a draws them; "Chưa ghi kết quả" keeps its label.
          const unrecorded = appointmentGroup(a, today) === 'unrecorded';
          const note = a.note && t('appointmentForm.historyNote', { note: masked.text(a.note) });
          return (
            <li key={a.id} className="flex items-center gap-1 whitespace-nowrap">
              <span className="tabular-nums">{dayText(a.date, today)}</span>
              <span>{t('sep.dot')}</span>
              <span className={unrecorded ? status.tone : STATUS_TONE[a.status]}>
                {status.text}
              </span>
              {outcome?.kind === 'move' && (
                <>
                  <span>{t('sep.dot')}</span>
                  {outcome.from && stageBadge(outcome.from)}
                  {outcome.from && <span>{t('sep.arrow')}</span>}
                  {stageBadge(outcome.to)}
                </>
              )}
              {outcome?.kind === 'keep' && (
                <>
                  <span>
                    {t('sep.dot')} {t('appointmentForm.historyKeep')}
                  </span>
                  {stageBadge(outcome.stage)}
                </>
              )}
              {note && <span className="text-fg-3">{t('sep.dot')}</span>}
              {note && (
                <span title={note} className="min-w-0 truncate text-fg-3">
                  <ReadDots text={note} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
