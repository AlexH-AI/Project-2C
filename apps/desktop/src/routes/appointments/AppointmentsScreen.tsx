import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import type { AppointmentRecord } from '@p2c/db';
import {
  appointmentGroup,
  canAppointment,
  compareDates,
  formatDate,
  formatDayMonth,
  formatNumber,
  formatDayOfMonth,
  isInPeriod,
  isRm,
  periodOf,
  type AppointmentAction,
  type AppointmentGroup,
  type CalendarDate,
  type Period,
} from '@p2c/domain';
import {
  Button,
  DataTable,
  DialogFocusFallback,
  PeriodPicker,
  SelectField,
  StateNote,
  periodLabel,
  type DataTableColumn,
} from '@p2c/ui';
import { useTables, useToday } from '../../data/AppDataContext';
import { joinParts, t, tableMore } from '../../i18n';
import { routeToHash } from '../../shell/routes';
import { CustomerName, TypedText, useApartLabels, useMasked } from '../../shell/NameMask';
import { useCommand } from '../../shell/palette-commands';
import { RmPicker } from '../../shell/RmPicker';
import { teamRms } from '../../shell/scope';
import { useScopeState } from '../../shell/ScopeContext';
import { viewingTrail } from '../../shell/screen-bar';
import { ScreenBar } from '../../shell/ScreenBar';
import { useToast } from '../../shell/Toasts';
import { ALERT, BADGE, CARD, CELL_NAME, FOCUS, HEADING, LINK } from '../classes';
import { shownLines } from '../customers/kyc-view';
import { PERIOD_LABELS } from '../period-labels';
import { AppointmentAi } from './AppointmentAi';
import { AppointmentDialog } from './AppointmentDialog';
import { DeleteAppointmentDialog } from './DeleteAppointmentDialog';
import { EditOutcomeDialog } from './EditOutcomeDialog';
import { OutcomeDialog } from './OutcomeDialog';
import { RescheduleDialog } from './RescheduleDialog';
import { YearGrid } from './YearGrid';
import { createdToast, isPastOrToday, withTime } from './appointment-form';
import {
  APPOINTMENT_GROUPS,
  appointmentRows,
  appointmentsByRm,
  appointmentsOpened,
  appointmentsOpening,
  calendarTitle,
  dateTone,
  dayBoard,
  dayLabel,
  DATE_TONE_CELL,
  DOT_ORDER,
  GROUP_LABEL,
  groupTotal,
  monthGrid,
  outcomeText,
  personLabel,
  pickDay,
  listFilterNext,
  rescheduleLinks,
  revealCreated,
  revealGroup,
  rowCustomer,
  rowsOfGroup,
  rowTells,
  statusLabel,
  summaryText,
  yearGrid,
  type AppointmentRow,
  type CoordinatorFilter,
  type DayCell,
} from './appointments-view';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

const triggerText = ({ appointment: a }: AppointmentRow) =>
  a.triggerNote ?? t(`trigger.${a.triggerType}`);

const coordinatorText = (row: AppointmentRow) =>
  row.coordinators.map((person) => person.role).join(t('sep.list')) || t('appointments.none');

/** The day shown when the period changes: today if it is in the period, else its first day. */
const dayIn = (period: Period, today: CalendarDate) =>
  isInPeriod(today, period) ? today : period.start;

/**
 * The rows of `some` in the order of `all`, the data's: the list (latest first) and Trong ngày (by
 * team, RM) number appointments alike in every word in it, so "số 1" opens one in both (review of
 * PR 1963).
 */
function inDataOrder(all: readonly AppointmentRow[], some: readonly AppointmentRow[]) {
  const kept = new Set(some);
  return all.filter((row) => kept.has(row));
}

/** Appointments (mockup appointments.html): month calendar, the day by team → RM, the list, a detail. */
export function AppointmentsScreen() {
  const today = useToday();
  const data = useTables();
  const { picked, scope, pickRm } = useScopeState();
  const toast = useToast();
  // A sentence of Điểm nhấn opens the screen at its period, the list on one group (luật 2), for
  // the scope of Tổng quan: the whole team, whatever RM was picked within it here before.
  const [opening] = useState(() => appointmentsOpening(today));
  const [period, setPeriod] = useState(opening.period);
  const [day, setDay] = useState(() => dayIn(opening.period, today));
  const [group, setGroup] = useState(opening.group);
  useEffect(() => {
    appointmentsOpened();
    if (opening.group) pickRm(null);
  }, [opening, pickRm]);
  const [coordinator, setCoordinator] = useState<CoordinatorFilter>('any');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Each choice counted, so one made again takes the list down to its row again (review of PR 1915):
  // chosen again in Trong ngày after a sort of the list put it out of sight.
  const [chosen, setChosen] = useState(0);
  const choose = useCallback((id: string) => {
    setSelectedId(id);
    setChosen((count) => count + 1);
  }, []);
  const [creating, setCreating] = useState<{ from?: AppointmentRow } | null>(null);
  useCommand('appointment', () => setCreating({}));
  const [moving, setMoving] = useState<AppointmentRow | null>(null);
  const [recording, setRecording] = useState<AppointmentRow | null>(null);
  const [editing, setEditing] = useState<AppointmentRow | null>(null);
  const [deleting, setDeleting] = useState<AppointmentRow | null>(null);
  // The appointment just made, or reached by "Dời từ" / "Dời sang" (`linked`), for an RM outside the
  // scope, while it is the one selected.
  const [outOfSight, setOutOfSight] = useState<{
    readonly appointment: AppointmentRecord;
    readonly linked: boolean;
  } | null>(null);
  // Where the focus goes when a dialog's button went with its save (DR6-83): the detail's heading,
  // the line about an appointment shown out of sight, or the detail itself once it shows none.
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const outsideLine = useRef<HTMLParagraphElement>(null);
  const detailPanel = useRef<HTMLElement>(null);
  const toDetail = useCallback(
    () => detailHeading.current ?? outsideLine.current ?? detailPanel.current,
    [],
  );
  // "Dời từ" / "Dời sang" of the detail go with the line they are on once the appointment they name
  // is shown: the focus goes where it goes after a save, to its heading or, the appointment out of
  // sight, to the line saying so (reviews of PR 838, PR 846).
  const [shownByLink, setShownByLink] = useState(0);
  useEffect(() => {
    if (shownByLink > 0) toDetail()?.focus();
  }, [shownByLink, toDetail]);
  // A month of the year grid goes with the grid it opens: the focus goes to the day picked in the
  // calendar of that month (DR6-186).
  const calendar = useRef<HTMLElement>(null);
  const [monthPicked, setMonthPicked] = useState(0);
  useEffect(() => {
    if (monthPicked > 0)
      calendar.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }, [monthPicked]);

  const pickedRows = useMemo(
    () => appointmentRows(data, picked, coordinator),
    [data, picked, coordinator],
  );
  const rows = useMemo(
    () => (scope === picked ? pickedRows : appointmentRows(data, scope, coordinator)),
    [data, scope, picked, coordinator, pickedRows],
  );
  const inPeriod = useMemo(
    // Latest first, so two on one day (which the date sort keeps in this order) stay newest first.
    () => rows.filter((row) => isInPeriod(row.appointment.date, period)).reverse(),
    [rows, period],
  );
  // The RM strip belongs to the Team scope (mockup phase-3-feedback B3); the line under the name
  // of the screen (`viewingTrail`) shows in every scope.
  const team =
    picked.kind === 'team' ? data.teams.find((item) => item.id === picked.teamId) : undefined;
  const rm =
    scope !== picked && scope.kind === 'rm'
      ? data.people.find((person) => person.id === scope.rmId)
      : undefined;
  const listed = useMemo(() => rowsOfGroup(inPeriod, group, today), [inPeriod, group, today]);
  const yearCells = useMemo(
    () => yearGrid(period.start.year, rows, today),
    [period.start.year, rows, today],
  );
  const rmCounts = useMemo(() => appointmentsByRm(pickedRows, period), [pickedRows, period]);
  const summary = summaryText({
    total: inPeriod.length,
    met: inPeriod.filter((row) => row.appointment.status === 'MET').length,
    unrecorded: inPeriod.filter((row) => appointmentGroup(row.appointment, today) === 'unrecorded')
      .length,
  });
  const selected = rows.find((row) => row.appointment.id === selectedId);
  const coordinatorOptions = [
    { value: 'any', label: t('appointments.coordinatorAny') },
    { value: 'none', label: t('appointments.coordinatorNone') },
    ...data.people
      .filter((person) => !isRm(person))
      .map((person) => ({ value: person.id, label: personLabel(person) })),
  ];

  const tells = useMemo(() => rowTells(today), [today]);
  const listedInData = useMemo(() => inDataOrder(rows, listed), [rows, listed]);
  const named = useApartLabels(listedInData, rowCustomer, tells);
  const columns = useMemo<ReadonlyArray<DataTableColumn<AppointmentRow>>>(() => {
    return [
      {
        id: 'date',
        header: t('appointments.date'),
        kind: 'date',
        value: (r) => r.appointment.date,
        thenBy: (r) => r.appointment.time ?? '',
        cellClass: (r) => DATE_TONE_CELL[dateTone(r.appointment.date, today)],
      },
      {
        id: 'time',
        header: t('appointments.time'),
        kind: 'text',
        value: (r) => r.appointment.time ?? '',
        cell: (r) => <span className="tabular-nums">{r.appointment.time}</span>,
      },
      {
        id: 'customer',
        header: t('appointments.customer'),
        kind: 'text',
        value: (r) => r.customer?.name ?? '',
        cell: (r) => (
          <button
            type="button"
            onClick={() => choose(r.appointment.id)}
            aria-label={named(r)}
            className={`max-w-60 cursor-pointer rounded-control-sm text-left font-semibold wrap-anywhere hover:underline ${FOCUS}`}
          >
            <CustomerName name={r.customer?.name ?? ''} />
          </button>
        ),
      },
      {
        id: 'rm',
        header: t('appointments.rm'),
        kind: 'text',
        value: (r) => r.rm?.name ?? '',
        cell: (r) => <span className={CELL_NAME}>{r.rm?.name}</span>,
      },
      {
        id: 'trigger',
        header: t('appointments.trigger'),
        kind: 'text',
        value: triggerText,
        cell: (r) =>
          r.appointment.triggerNote ? (
            <TypedText text={r.appointment.triggerNote} />
          ) : (
            triggerText(r)
          ),
      },
      {
        id: 'coordinators',
        header: t('appointments.coordinators'),
        kind: 'text',
        value: coordinatorText,
      },
      {
        id: 'status',
        header: t('appointments.status'),
        kind: 'text',
        value: (r) => statusLabel(r.appointment, today).text,
        cell: (r) => <Status label={statusLabel(r.appointment, today)} />,
      },
      {
        id: 'outcome',
        header: t('appointments.outcome'),
        kind: 'text',
        value: (r) => outcomeText(r.outcome),
      },
    ];
  }, [today, named, choose]);

  const changePeriod = (next: Period) => {
    setPeriod(next);
    setDay(dayIn(next, today));
  };
  const pick = (date: CalendarDate) => {
    const next = pickDay(period, date);
    if (!next) return;
    setPeriod(next);
    setDay(date);
  };

  // Shows the day of the appointment just made (or `linked` by a reschedule), so it is there to see.
  // A coordinator filter or a group of the list hiding it is cleared; the scope is shared by every
  // screen, so a line says it hides it. Returns whether the appointment is there to see.
  const show = (appointment: AppointmentRecord, linked = false) => {
    const reveal = revealCreated(appointment, data.people, scope, coordinator);
    setPeriod(pickDay(period, appointment.date) ?? periodOf('month', appointment.date));
    setDay(appointment.date);
    setCoordinator(reveal.coordinator);
    setGroup(revealGroup(appointment, group, today));
    choose(appointment.id);
    setOutOfSight(reveal.outsideScope ? { appointment, linked } : null);
    return !reveal.outsideScope;
  };
  const outside = outOfSight?.appointment.id === selectedId && !selected ? outOfSight : null;

  // What the list says with no appointment in the period (mockup components.html 09): none yet,
  // or none under the filters, which it names and clears in one button. A button gone with its
  // click leaves the focus on the table.
  const list = useRef<HTMLTableElement>(null);
  const thenList = (act: () => void) => () => {
    act();
    list.current?.focus();
  };
  const filtered = coordinator !== 'any';
  const filter = coordinatorOptions.find((option) => option.value === coordinator)?.label ?? '';
  const groupName = group && t(GROUP_LABEL[group]);
  const clearFilters = () => {
    setCoordinator('any');
    setGroup(null);
  };
  const where = { period: periodLabel(period, PERIOD_LABELS) };
  const emptyList = (
    <StateNote
      size="table"
      icon={filtered || group ? 'search' : 'calendar'}
      title={t(filtered || group ? 'appointments.listNoMatch' : 'appointments.listEmpty', where)}
      next={listFilterNext(groupName || null, filtered ? filter : null)}
      action={
        <>
          {filtered || group ? (
            <Button size="sm" onClick={thenList(clearFilters)}>
              {t('filter.clear')}
            </Button>
          ) : (
            <Button size="sm" onClick={() => setCreating({})}>
              {t('appointments.new')}
            </Button>
          )}
          {!isInPeriod(today, period) && (
            <Button
              size="sm"
              variant="quiet"
              onClick={thenList(() => changePeriod(periodOf('month', today)))}
            >
              {t('appointments.toThisMonth')}
            </Button>
          )}
        </>
      }
    />
  );

  return (
    <>
      <ScreenBar
        sub={viewingTrail(scope, data.teams, data.people)}
        actions={
          <Button variant="primary" onClick={() => setCreating({})}>
            {t('appointments.new')}
          </Button>
        }
      />
      {team && (
        <RmPicker
          team={team}
          rms={teamRms(data.people, team.id)}
          picked={rm?.id ?? null}
          counts={rmCounts}
          total={[...rmCounts.values()].reduce((sum, n) => sum + n, 0)}
          onPick={pickRm}
        />
      )}
      <div data-part className="flex flex-wrap items-end gap-3">
        <PeriodPicker value={period} onChange={changePeriod} today={today} labels={PERIOD_LABELS} />
        <div className="w-60">
          <SelectField
            label={t('appointments.coordinator')}
            value={coordinator}
            options={coordinatorOptions}
            onChange={setCoordinator}
          />
        </div>
        <div className="flex-1" />
        <span className="min-w-0 text-sm wrap-anywhere text-fg-2 tabular-nums">{summary}</span>
      </div>
      {outside && (
        <p ref={outsideLine} tabIndex={-1} role="status" className={`${ALERT} border-info text-sm`}>
          {t(outside.linked ? 'appointments.linkedOutside' : 'appointments.createdOutside', {
            date: formatDate(outside.appointment.date),
            rm: data.people.find((person) => person.id === outside.appointment.rmId)?.name ?? '',
          })}
        </p>
      )}
      <div className="flex flex-col items-start gap-4 lg:flex-row">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
          {period.kind === 'year' ? (
            // The year has no day of its own: the grid opens a month (mockup phase-3-feedback B6).
            <YearGrid
              cells={yearCells}
              year={period.start.year}
              onPickMonth={(month) => {
                changePeriod(periodOf('month', { year: period.start.year, month, day: 1 }));
                setMonthPicked((count) => count + 1);
              }}
            />
          ) : (
            <>
              <MonthCalendar
                ref={calendar}
                period={period}
                day={day}
                today={today}
                rows={rows}
                onPick={pick}
              />
              <DayTable
                day={day}
                today={today}
                rows={rows}
                filter={filtered ? filter : null}
                onSelect={choose}
              />
            </>
          )}
        </div>
        <Detail
          row={selected}
          links={selected && rescheduleLinks(data.appointments, selected.appointment)}
          today={today}
          heading={detailHeading}
          panel={detailPanel}
          onNext={(from) => setCreating({ from })}
          onReschedule={setMoving}
          onRecord={setRecording}
          onEdit={setEditing}
          onDelete={setDeleting}
          onShow={(appointment) => {
            show(appointment, true);
            setShownByLink((count) => count + 1);
          }}
        />
      </div>
      <section aria-labelledby="appointments-list" className={CARD}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 id="appointments-list" className={HEADING}>
            {t('appointments.list')}
          </h2>
          {/* The one group the list keeps, as a sentence of Điểm nhấn opened it, and its way out:
              the one of the empty list once it is empty, which clears every filter. */}
          {groupName && (
            <>
              <span className={`${BADGE} text-fg-2`}>
                {t('appointments.groupFilter', { group: groupName })}
              </span>
              {listed.length > 0 && (
                <Button size="sm" variant="quiet" onClick={thenList(() => setGroup(null))}>
                  {t('filter.clear')}
                </Button>
              )}
            </>
          )}
        </div>
        <DataTable
          ref={list}
          label={t('appointments.list')}
          columns={columns}
          rows={listed}
          empty={emptyList}
          getRowId={(r) => r.appointment.id}
          selectedId={selected?.appointment.id}
          chosen={chosen}
          initialSort={{ id: 'date', desc: true }}
          moreLabels={tableMore('appointments')}
          resetKey={JSON.stringify([period, scope, coordinator, group])}
        />
      </section>
      <DialogFocusFallback value={toDetail}>
        {creating && (
          <AppointmentDialog
            data={data}
            customer={creating.from?.customer}
            from={creating.from?.appointment}
            onClose={() => setCreating(null)}
            // Out of sight, the line above says so and stays; in sight, a toast says it was made.
            onCreated={(appointment) => {
              if (show(appointment)) toast.show(createdToast(appointment));
            }}
          />
        )}
        {moving && <RescheduleDialog row={moving} onClose={() => setMoving(null)} onMoved={show} />}
        {recording?.customer && (
          <OutcomeDialog
            row={{ ...recording, customer: recording.customer }}
            people={data.people}
            onClose={() => setRecording(null)}
            onShow={show}
          />
        )}
        {editing?.customer && (
          <EditOutcomeDialog
            row={{ ...editing, customer: editing.customer }}
            people={data.people}
            transitions={data.transitions}
            onClose={() => setEditing(null)}
          />
        )}
        {deleting?.customer && (
          <DeleteAppointmentDialog
            appointment={deleting.appointment}
            customer={deleting.customer}
            onClose={() => setDeleting(null)}
            onDeleted={() => setDeleting(null)}
          />
        )}
      </DialogFocusFallback>
    </>
  );
}

function MonthCalendar({
  ref,
  period,
  day,
  today,
  rows,
  onPick,
}: {
  ref: Ref<HTMLElement>;
  period: Period;
  day: CalendarDate;
  today: CalendarDate;
  rows: readonly AppointmentRow[];
  onPick: (date: CalendarDate) => void;
}) {
  const weeks = useMemo(() => monthGrid(day, rows, period, today), [day, rows, period, today]);
  const days = weeks.flat().filter((cell): cell is DayCell => cell?.inMonth === true);
  const sum = (count: (cell: DayCell) => number) => days.reduce((n, cell) => n + count(cell), 0);
  return (
    <section ref={ref} aria-labelledby="appointments-calendar" className={CARD}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="appointments-calendar" className={HEADING}>
          {calendarTitle(day)}
        </h2>
        <span className="text-xs text-fg-3 tabular-nums">
          {summaryText({
            total: sum(groupTotal),
            met: sum((cell) => cell.met),
            unrecorded: sum((cell) => cell.unrecorded),
          })}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((n) => (
          <span key={n} className="px-1.5 text-xs tracking-wider text-fg-3 uppercase">
            {t(`weekday.${n}`)}
          </span>
        ))}
        {weeks.flat().map((cell, i) =>
          // After 31/12/2100: a blank cell that cannot be picked (spec Phase 4 §3.4).
          cell === null ? (
            <div key={`blank-${i}`} aria-hidden="true" />
          ) : (
            <DayButton
              key={formatDate(cell.date)}
              cell={cell}
              pickable={(cell.inMonth && pickDay(period, cell.date) !== null) || cell.inPeriod}
              weekend={i % 7 >= 5}
              picked={compareDates(cell.date, day) === 0}
              isToday={compareDates(cell.date, today) === 0}
              onPick={onPick}
            />
          ),
        )}
      </div>
      <p className="m-0 mt-2.5 flex flex-wrap gap-3.5 text-xs text-fg-2">
        {APPOINTMENT_GROUPS.map((group) => (
          <span key={group.key}>
            <Dot kind={group.key} /> {t(group.label)}
          </span>
        ))}
      </p>
    </section>
  );
}

const DOT = Object.fromEntries(APPOINTMENT_GROUPS.map((group) => [group.key, group.dot])) as Record<
  AppointmentGroup,
  string
>;

function Dot({ kind }: { kind: AppointmentGroup }) {
  return <i aria-hidden="true" className={`inline-block size-2 rounded-full ${DOT[kind]}`} />;
}

const CELL =
  'relative flex min-h-15 flex-col rounded-control-sm border px-2 py-1.5 text-left tabular-nums';

function DayButton({
  cell,
  pickable,
  weekend,
  picked,
  isToday,
  onPick,
}: {
  cell: DayCell;
  pickable: boolean;
  weekend: boolean;
  picked: boolean;
  isToday: boolean;
  onPick: (date: CalendarDate) => void;
}) {
  // A day of the period in another month says which month, and picking it moves the calendar there.
  const otherMonth = cell.inPeriod && !cell.inMonth;
  const background = picked
    ? 'bg-accent-soft'
    : cell.inPeriod
      ? 'bg-period-band'
      : weekend
        ? 'bg-surface-1'
        : 'bg-surface-2';
  const border = picked
    ? 'border-accent'
    : isToday
      ? 'border-date-today'
      : cell.inPeriod
        ? 'border-period-band-border'
        : 'border-border';
  const dayNumber = (
    <span className={picked ? 'text-sm font-bold text-accent' : 'text-xs text-fg-3'}>
      {otherMonth ? formatDayMonth(cell.date) : formatDayOfMonth(cell.date)}
    </span>
  );
  // Under the line of the day and its count, not beside the day: in the smallest window a day's
  // cell is narrower than its number, the tag and its count side by side (review of PR 1895). Set
  // tight, the line keeps the week of today as high as the others.
  const todayTag = isToday && (
    <span className="text-xs leading-none text-date-today">{t('appointments.todayTag')}</span>
  );
  const ring = isToday ? 'inset-ring inset-ring-date-today' : '';
  // Days outside the month and the period only fill the weeks, days outside a custom range
  // cannot be picked: the period picker moves there. Faded, they show their number alone; a screen
  // reader still hears their appointments, by the name a day has (T-298), and today (review of PR
  // 838).
  if (!pickable) {
    return (
      <div
        role="img"
        aria-label={dayLabel(cell)}
        aria-current={isToday ? 'date' : undefined}
        className={`${CELL} opacity-35 ${border} ${ring} ${background}`}
      >
        {dayNumber}
        {todayTag}
      </div>
    );
  }
  const count = groupTotal(cell);
  const dots = DOT_ORDER.flatMap((kind) => Array<AppointmentGroup>(cell[kind]).fill(kind)).slice(
    0,
    8,
  );
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-current={isToday ? 'date' : undefined}
      aria-label={dayLabel(cell)}
      onClick={() => onPick(cell.date)}
      className={`${CELL} cursor-pointer ${FOCUS} ${background} ${border} ${ring}`}
    >
      {/* The count goes under the number only when the two do not fit side by side (a narrow
          window with the wider system font of macOS). */}
      <span className="flex flex-wrap items-start justify-between">
        {dayNumber}
        <b className="ml-auto text-lg">{count > 0 ? formatNumber(count) : ''}</b>
      </span>
      {todayTag}
      <span className="mt-auto flex gap-0.5">
        {dots.map((kind, i) => (
          <Dot key={i} kind={kind} />
        ))}
      </span>
      {otherMonth && (
        <span aria-hidden="true" className="absolute right-1.5 bottom-1 text-xs text-accent">
          {t('sep.arrow')}
        </span>
      )}
    </button>
  );
}

function DayTable({
  day,
  today,
  rows,
  filter,
  onSelect,
}: {
  day: CalendarDate;
  today: CalendarDate;
  rows: readonly AppointmentRow[];
  /** The coordinator the rows are filtered by, which an empty day names as the list does (review of PR 1406). */
  filter: string | null;
  onSelect: (id: string) => void;
}) {
  const groups = useMemo(() => dayBoard(rows, day), [rows, day]);
  const shown = useMemo(
    () => groups.flatMap((group) => group.rms.flatMap((rm) => rm.rows)),
    [groups],
  );
  const tells = useMemo(() => rowTells(today), [today]);
  const shownInData = useMemo(() => inDataOrder(rows, shown), [rows, shown]);
  const named = useApartLabels(shownInData, rowCustomer, tells);
  return (
    <section aria-labelledby="appointments-day" className={CARD}>
      <h2 id="appointments-day" className={`${HEADING} mb-2`}>
        {t('appointments.day', { date: formatDate(day) })}
      </h2>
      {groups.length === 0 && (
        <StateNote
          size="card"
          icon={filter === null ? 'calendar' : 'search'}
          title={t(filter === null ? 'appointments.dayEmpty' : 'appointments.dayNoMatch')}
          next={
            filter === null
              ? t('appointments.dayEmptyNext')
              : t('appointments.dayNoMatchNext', { name: filter })
          }
        />
      )}
      {groups.map((group) => (
        <section
          key={group.team?.id ?? ''}
          aria-label={group.team?.name}
          className="mb-3 last:mb-0"
        >
          <h3 className="m-0 mb-1 text-sm font-semibold wrap-anywhere">{group.team?.name}</h3>
          {group.rms.map(({ rm, rows: list }) => (
            <section key={rm?.id} aria-label={rm?.name} className="mb-1.5 pl-3">
              <h4 className="m-0 text-xs font-medium wrap-anywhere text-fg-2">{rm?.name}</h4>
              <ul className="m-0 list-none p-0 text-sm">
                {list.map((row) => (
                  <li key={row.appointment.id} className="flex gap-3 py-0.5">
                    <span className="w-11 text-fg-3 tabular-nums">{row.appointment.time}</span>
                    <button
                      type="button"
                      onClick={() => onSelect(row.appointment.id)}
                      aria-label={named(row)}
                      className={`cursor-pointer truncate rounded-control-sm hover:underline ${FOCUS}`}
                    >
                      <CustomerName name={row.customer?.name ?? ''} />
                    </button>
                    <span className="ml-auto text-xs text-fg-3">
                      <Status label={statusLabel(row.appointment, today)} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      ))}
    </section>
  );
}

const Status = ({ label }: { label: ReturnType<typeof statusLabel> }) => (
  <span className={label.tone}>{label.text}</span>
);

const dateTime = (a: AppointmentRecord) => withTime(formatDate(a.date), a.time);

function Detail({
  row,
  links,
  today,
  heading,
  panel,
  onNext,
  onReschedule,
  onRecord,
  onEdit,
  onDelete,
  onShow,
}: {
  row: AppointmentRow | undefined;
  links: ReturnType<typeof rescheduleLinks> | undefined;
  today: CalendarDate;
  /** The heading of an appointment shown, and the panel showing none: focus targets (DR6-83). */
  heading: Ref<HTMLHeadingElement>;
  panel: Ref<HTMLElement>;
  onNext: (from: AppointmentRow) => void;
  onReschedule: (row: AppointmentRow) => void;
  onRecord: (row: AppointmentRow) => void;
  onEdit: (row: AppointmentRow) => void;
  /** Planned appointments only: they moved no stage (D7); rescheduled ones sit in a chain. */
  onDelete: (row: AppointmentRow) => void;
  onShow: (appointment: AppointmentRecord) => void;
}) {
  const masked = useMasked();
  if (!row) {
    return (
      // Sticky as with an appointment shown: emptied by a delete, it keeps its place and the focus.
      <aside
        ref={panel}
        tabIndex={-1}
        aria-label={t('appointments.detail')}
        className={`${CARD} w-full lg:sticky lg:top-20 lg:w-84 lg:shrink-0`}
      >
        <StateNote size="card" icon="info" title={t('appointments.detailEmpty')} />
      </aside>
    );
  }
  const a = row.appointment;
  const can = (action: AppointmentAction) => canAppointment(a.status, action);
  const link = (other: AppointmentRecord) => (
    <button type="button" onClick={() => onShow(other)} className={`${LINK} tabular-nums`}>
      {dateTime(other)}
    </button>
  );
  const facts: [string, ReactNode][] = [
    [t('appointments.rm'), joinParts([row.rm?.name, row.team?.name])],
    [
      t('appointments.coordinators'),
      row.coordinators.map(personLabel).join(t('sep.list')) || t('appointments.none'),
    ],
    [
      t('appointments.trigger'),
      <>
        {t(`trigger.${a.triggerType}`)}
        {a.triggerNote && (
          <>
            {` ${t('sep.dot')} `}
            <TypedText text={shownLines(a.triggerNote)} />
          </>
        )}
      </>,
    ],
    [t('appointments.status'), <Status label={statusLabel(a, today)} />],
    [t('appointments.outcome'), outcomeText(row.outcome) || t('appointments.none')],
    // Every line break a note keeps, as `whitespace-pre-line` breaks at LF alone (DR6-190).
    [
      t('appointments.note'),
      a.note ? <TypedText text={shownLines(a.note)} /> : t('appointments.none'),
    ],
  ];
  if (links?.from) facts.push([t('appointments.rescheduledFrom'), link(links.from)]);
  if (links?.to) facts.push([t('appointments.rescheduledToLink'), link(links.to)]);
  return (
    <aside
      aria-label={t('appointments.detail')}
      className={`${CARD} flex w-full flex-col gap-3 lg:sticky lg:top-20 lg:w-84 lg:shrink-0`}
    >
      <h2
        ref={heading}
        tabIndex={-1}
        className="m-0 text-md font-semibold wrap-anywhere tabular-nums"
      >
        {joinParts([dateTime(a), row.customer && masked.name(row.customer.name)])}
      </h2>
      <dl className="m-0 flex flex-col gap-1.5 text-sm">
        {facts.map(([term, value]) => (
          <div key={term} className="flex gap-3">
            <dt className="w-24 shrink-0 text-fg-3">{term}</dt>
            <dd className="m-0 min-w-0 whitespace-pre-line wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <a
        href={routeToHash({ screen: 'customer', id: a.customerId })}
        className={`${LINK} self-start text-sm`}
      >
        {t('appointments.profile')}
      </a>
      {/* Keyed by the appointment: a save showing another one (6c with a next one, 6e, 6h) takes
          the button that opened it away, so the focus goes to the new heading, which is read out,
          not to the button of the same name the new appointment has here (review of PR 693). */}
      <div key={a.id} className="flex flex-wrap gap-2">
        {can('record') && row.customer && (
          <Button variant="primary" onClick={() => onRecord(row)}>
            {t('appointments.record')}
          </Button>
        )}
        {can('reschedule') && (
          <Button onClick={() => onReschedule(row)}>{t('appointments.reschedule')}</Button>
        )}
        {can('edit') && row.customer && (
          <Button onClick={() => onEdit(row)}>{t('appointments.edit')}</Button>
        )}
        {row.customer && isPastOrToday(a.date, today) && (
          <Button onClick={() => onNext(row)}>{t('appointments.next')}</Button>
        )}
        {/* One with an outcome is deleted from 6f, which first says what the deletion takes back
            and refuses it under the D7 lock. */}
        {can('delete') && !can('edit') && row.customer && (
          <Button onClick={() => onDelete(row)}>{t('appointments.delete')}</Button>
        )}
      </div>
      {row.customer && <AppointmentAi customerId={a.customerId} />}
    </aside>
  );
}
