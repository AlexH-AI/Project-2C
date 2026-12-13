import { useId, useState, type KeyboardEvent } from 'react';
import {
  PERIOD_KINDS,
  canShift,
  compareDates,
  customPeriod,
  customRangeAllowed,
  formatDate,
  parseDate,
  shift,
  switchKind,
  todayPeriod,
  type CalendarDate,
  type Period,
  type PeriodKind,
} from '@p2c/domain';
import { periodLabel, type PeriodLabelTemplates } from './PeriodPicker.label';
import { Button } from './Button';
import { Segmented } from './Segmented';

export interface PeriodPickerLabels extends PeriodLabelTemplates {
  title: string;
  kinds: Record<PeriodKind, string> & { group: string };
  previous: string;
  next: string;
  /** The button going back to the period containing today. */
  today: string;
  from: string;
  to: string;
  /** Placeholder of the custom date fields, e.g. dd/mm/yyyy. */
  dateFormat: string;
  /** Note by the custom date fields when one is not a real dd/mm/yyyy date. */
  customInvalid: string;
  /** Note by the custom date fields when the start comes after the end. */
  customReversed: string;
  /** Note by the custom date fields when the range runs past the 3-month cap. */
  customTooLong: string;
}

interface PeriodPickerProps {
  value: Period;
  onChange: (period: Period) => void;
  today: CalendarDate;
  labels: PeriodPickerLabels;
}

/** Why typed custom dates were refused: not dates, start after end, or past the 3-month cap. */
type DraftError = 'invalid' | 'reversed' | 'too-long';

/** Text typed in the custom range fields, not yet applied, over the period it was typed on. */
interface Draft {
  start: string;
  end: string;
  error: DraftError | null;
  on: string;
}

/** A period by its dates: what was typed holds only while they stay. */
const datesOf = (period: Period) => `${formatDate(period.start)} ${formatDate(period.end)}`;

function tryCustomPeriod(start: string, end: string): Period | DraftError {
  const from = parseDate(start);
  const to = parseDate(end);
  if (!from || !to) return 'invalid';
  if (compareDates(from, to) > 0) return 'reversed';
  return customRangeAllowed(from, to) ? customPeriod(from, to) : 'too-long';
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-accent';
const STEP_ROOM = 'px-1.5 py-0.5';

/**
 * ‹ or ›: one period back or on, in the screen and on the pill of the toolbar alike. A step that
 * would leave 1900–2100 (or a custom range's 3-month cap) is off by `aria-disabled`, which keeps
 * the focus it has: `disabled` would drop it to the page (DR6-186); a click keeps it too, as on
 * `Button`. `room` is its padding.
 */
export function PeriodStep({
  value,
  by,
  label,
  onStep,
  room,
}: {
  value: Period;
  by: -1 | 1;
  label: string;
  onStep: (period: Period) => void;
  room: string;
}) {
  const off = !canShift(value, by);
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={off}
      onMouseDown={(event) => {
        // On macOS a click takes the focus off what has it, this button too (WebKit; Mac-7b).
        if (off && event.currentTarget === event.currentTarget.ownerDocument.activeElement) {
          event.preventDefault();
        }
      }}
      onClick={() => {
        if (!off) onStep(shift(value, by));
      }}
      className={`cursor-pointer rounded-control-sm text-lg leading-none text-fg-2 hover:text-fg focus-visible:outline-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:text-fg-2 ${room} ${focusRing}`}
    >
      {by < 0 ? '‹' : '›'}
    </button>
  );
}

/**
 * The two dates of a custom range, in the picker of a screen and in the panel of the period pill.
 * They are typed as dd/mm/yyyy (not `<input type="date">`, whose format follows the OS locale) and
 * applied on Enter or once the focus leaves both fields, not on Tab from one to the other (R4); a
 * date that does not exist, a start after the end or a range over 3 months is refused with a note
 * the fields point to. What was typed goes once the period moves from outside (‹ › of the pill).
 */
export function CustomDates({
  value,
  onChange,
  labels,
  stacked = false,
}: Pick<PeriodPickerProps, 'value' | 'onChange' | 'labels'> & {
  /** In the panel of the pill: each field under its label, side by side, the note under both. */
  stacked?: boolean;
}) {
  const errorId = useId();
  const [draft, setDraft] = useState<Draft | null>(null);

  // Typed on another period, as one ‹ › of the pill moved to (review of PR 1410), it is gone for good: also
  // once the pill steps back to the period it was typed on.
  const on = datesOf(value);
  if (draft && draft.on !== on) setDraft(null);
  const typed = draft?.on === on ? draft : null;
  const shown = typed ?? {
    start: formatDate(value.start),
    end: formatDate(value.end),
    error: null,
    on,
  };

  const apply = () => {
    if (!typed) return;
    const period = tryCustomPeriod(typed.start, typed.end);
    if (typeof period === 'string') return setDraft({ ...typed, error: period });
    setDraft(null);
    onChange(period);
  };

  // A date that does not exist marks its own field; a reversed or too long range marks both.
  const fieldInvalid = (field: 'start' | 'end') =>
    shown.error === 'invalid' ? parseDate(shown[field]) === null : shown.error !== null;
  const errorNote = {
    invalid: labels.customInvalid,
    reversed: labels.customReversed,
    'too-long': labels.customTooLong,
  } as const satisfies Record<DraftError, string>;

  const dateInput = (field: 'start' | 'end', label: string) => (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      aria-invalid={fieldInvalid(field)}
      aria-describedby={shown.error ? errorId : undefined}
      placeholder={labels.dateFormat}
      value={shown[field]}
      onChange={(event) => setDraft({ ...shown, [field]: event.target.value, error: null })}
      onKeyDown={(event: KeyboardEvent) => event.key === 'Enter' && apply()}
      className={`${stacked ? 'w-full' : 'w-28'} rounded-control-sm border bg-surface-2 px-2.5 py-1 text-sm text-fg tabular-nums ${focusRing} ${
        fieldInvalid(field) ? 'border-danger' : 'border-border-control'
      }`}
    />
  );
  const dateField = (field: 'start' | 'end', label: string) =>
    stacked ? (
      <label
        className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-fg-2"
        // A press on its words takes the focus straight to its field, as Tab does: the field
        // left would see it go to the page first and apply what it holds.
        onMouseDown={(event) => {
          const field = event.currentTarget.querySelector('input');
          if (!field || event.target === field) return;
          event.preventDefault();
          field.focus();
        }}
      >
        {label}
        {dateInput(field, label)}
      </label>
    ) : (
      dateInput(field, label)
    );

  return (
    <>
      {/* The two dates are one range: the focus moving from one to the other applies nothing. */}
      <span
        className={stacked ? 'flex gap-2 self-stretch' : 'contents'}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) apply();
        }}
      >
        {dateField('start', labels.from)}
        {dateField('end', labels.to)}
      </span>
      {shown.error && (
        <span id={errorId} className="text-xs text-danger">
          {errorNote[shown.error]}
        </span>
      )}
    </>
  );
}

/** The kinds of period, one chosen; another keeps the day viewed (`switchKind`). */
export function PeriodKinds({ value, onChange, today, labels }: PeriodPickerProps) {
  return (
    <Segmented
      label={labels.kinds.group}
      options={PERIOD_KINDS.map((kind) => ({ value: kind, label: labels.kinds[kind] }))}
      value={value.kind}
      onChange={(kind) => onChange(switchKind(value, kind, today))}
    />
  );
}

/**
 * Shared period selector of a screen (ADR-0013; Lịch hẹn): Ngày · Tuần · Tháng · Năm · Tùy chọn,
 * with ‹ › stepping (`PeriodStep`); "Hôm nay" (always enabled) goes to the period containing
 * today: the compact button, beside the name of the period, the height of that box. A custom range
 * has its two dates after it (`CustomDates`).
 */
export function PeriodPicker({ value, onChange, today, labels }: PeriodPickerProps) {
  const titleId = useId();
  const step = (by: -1 | 1, label: string) => (
    <PeriodStep value={value} by={by} label={label} onStep={onChange} room={STEP_ROOM} />
  );
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-wrap items-center gap-2">
      <span id={titleId} className="mr-1 text-xs font-semibold tracking-wider text-fg-3 uppercase">
        {labels.title}
      </span>
      <PeriodKinds value={value} onChange={onChange} today={today} labels={labels} />
      {step(-1, labels.previous)}
      <output
        aria-live="polite"
        className="rounded-control-sm border border-border bg-surface-2 px-2.5 py-1 text-sm whitespace-nowrap text-fg tabular-nums"
      >
        {periodLabel(value, labels)}
      </output>
      {step(1, labels.next)}
      <Button
        size="sm"
        onClick={() => {
          const target = todayPeriod(value, today);
          if (target !== value) onChange(target);
        }}
      >
        {labels.today}
      </Button>
      {value.kind === 'custom' && <CustomDates value={value} onChange={onChange} labels={labels} />}
    </div>
  );
}
