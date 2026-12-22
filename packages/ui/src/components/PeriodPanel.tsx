import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  formatDate,
  formatDatePart,
  formatDayMonth,
  formatPeriodValue,
  todayPeriod,
  type CalendarDate,
  type Period,
} from '@p2c/domain';
import { Button } from './Button';
import { CustomDates, PeriodKinds, PeriodStep, type PeriodPickerLabels } from './PeriodPicker';
import { periodLabel } from './PeriodPicker.label';
import { gridMove, panelAnchor, panelPage, type PanelCell } from './period-panel';

export interface PeriodPanelLabels extends PeriodPickerLabels {
  /** The name of the layer the period pill opens. */
  pick: string;
  /** Beside "Hôm nay" in that layer: a choice applies at once. */
  applies: string;
  /** Over the days of a month, Monday first: T2 … CN. */
  weekdays: readonly string[];
  /** A month of the grid, with a `{value}` slot for its number: `Tháng {value}`. */
  monthName: string;
  /** A month of the grid named, not numbered: English writes it short, `Sep` (Y13). */
  monthCell?: (month: Period) => string;
  /** A week of the list, with `{from}` and `{to}` slots for dd/mm. */
  range: string;
  previousYear: string;
  nextYear: string;
  previousMonth: string;
  nextMonth: string;
  /** Under the dates of a custom range: what it is capped to and goes without. */
  customNote: string;
}

const RING = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent';
const COLUMNS = { 2: 'grid-cols-2 gap-1', 3: 'grid-cols-3 gap-1', 7: 'grid-cols-7 gap-0.5' };
/** A period by its kind and dates: a page turned holds only while they stay. */
const keyOf = ({ kind, start, end }: Period) => `${kind} ${formatDate(start)} ${formatDate(end)}`;

/**
 * What the layer of the period pill holds (mockup tong-quan.html `periodBody`, ui2.css `.ppop`):
 * the kinds; for the kind viewed, the periods to pick (the 12 months of a year, the weeks or the
 * days of a month, with ‹ › to another year or month; every year of the app), or the two dates of
 * a custom range; then "Hôm nay". The period viewed is filled, the one today is in ringed. A period
 * picked, as "Hôm nay", applies at once and ends the choice (`onClose`); a kind or dates typed
 * apply and leave the panel open. The arrows, Home and End move among the periods, one of which is
 * in the Tab order. ‹ › turn the page only, until the period moves: the page then follows it.
 * Another kind opens on the page of the period it comes from (mockup: `S.at = anchor`).
 */
export function PeriodPanel({
  value,
  onChange,
  today,
  labels,
  onClose,
}: {
  value: Period;
  onChange: (period: Period) => void;
  today: CalendarDate;
  labels: PeriodPanelLabels;
  /** After a period of the list or "Hôm nay" is taken: the layer closes. */
  onClose: () => void;
}) {
  const headId = useId();
  const grid = useRef<HTMLDivElement>(null);
  // A period picked closes the layer: what moves out stays as it was.
  const leaving = useRef(false);
  const leave = () => {
    leaving.current = true;
    onClose();
  };
  const on = keyOf(value);
  const [turned, setTurned] = useState<{ on: string; at: CalendarDate } | null>(null);
  if (turned && turned.on !== on) setTurned(null);
  const at = turned?.on === on ? turned.at : panelAnchor(value, today);
  const { head, columns, lead, cells } = panelPage(value, at, today);
  const { kind } = value;

  // The years are a long list: it shows the one in the Tab order, the year viewed, as it opens
  // and as ‹ › of the pill move it; not the year picked from it, as the layer goes.
  useEffect(() => {
    if (leaving.current) return;
    const box = grid.current;
    const stop = box?.querySelector<HTMLElement>('[tabindex="0"]');
    if (box && stop) box.scrollTop = stop.offsetTop - (box.clientHeight - stop.offsetHeight) / 2;
  }, [kind, on]);

  const text = ({ period }: PanelCell) => {
    if (kind === 'month')
      return (
        labels.monthCell?.(period) ??
        labels.monthName.replace('{value}', formatDatePart(period.start, 'month'))
      );
    if (kind === 'week')
      return labels.range
        .replace('{from}', formatDayMonth(period.start))
        .replace('{to}', formatDayMonth(period.end));
    return kind === 'day' ? formatDatePart(period.start, 'day') : formatPeriodValue(period);
  };
  // ‹ › of the heading: its year or month, one back or on, off at the ends of 1900–2100.
  const turn = (page: Period, by: -1 | 1, label: string) => (
    <PeriodStep
      value={page}
      by={by}
      label={label}
      onStep={(to) => setTurned({ on, at: to.start })}
      room="px-2 py-0.5"
    />
  );
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const from = buttons.indexOf(event.target as HTMLButtonElement);
    const to = gridMove(event.key, from, buttons.length, columns);
    if (to === null) return;
    event.preventDefault();
    buttons[to]?.focus();
  };
  // One period in the Tab order: the one chosen, else the one of today, else the first.
  const stop = Math.max(
    0,
    cells.some((cell) => cell.chosen)
      ? cells.findIndex((cell) => cell.chosen)
      : cells.findIndex((cell) => cell.now),
  );
  const byYear = kind === 'month';

  return (
    <div className="flex flex-col gap-2.5">
      <PeriodKinds
        value={value}
        onChange={(next) => {
          // The kind viewed, pressed again, changes nothing: not even the page turned (T-625).
          if (next.kind === kind) return;
          // The first week of a month may start in the month before: the page stays.
          setTurned({ on: keyOf(next), at: panelAnchor(value, today) });
          onChange(next);
        }}
        today={today}
        labels={labels}
      />
      {head && (
        <div className="flex items-center justify-between px-1 font-semibold">
          {turn(head, -1, byYear ? labels.previousYear : labels.previousMonth)}
          <span id={headId} aria-live="polite" className="tabular-nums">
            {byYear ? formatPeriodValue(head) : periodLabel(head, labels)}
          </span>
          {turn(head, 1, byYear ? labels.nextYear : labels.nextMonth)}
        </div>
      )}
      {kind === 'custom' ? (
        <>
          <CustomDates value={value} onChange={onChange} labels={labels} stacked />
          <p className="max-w-80 text-sm text-fg-2">{labels.customNote}</p>
        </>
      ) : (
        <div
          ref={grid}
          role="group"
          aria-labelledby={head ? headId : undefined}
          aria-label={head ? undefined : labels.kinds.year}
          onKeyDown={onKeyDown}
          className={`relative grid ${COLUMNS[columns]} ${head ? '' : 'max-h-47 overflow-y-auto'}`}
        >
          {kind === 'day' &&
            labels.weekdays.map((weekday) => (
              <span key={weekday} className="grid h-5.5 place-items-center text-xs text-fg-3">
                {weekday}
              </span>
            ))}
          {Array.from({ length: lead }, (_, place) => (
            <span key={place} />
          ))}
          {cells.map((cell, index) => (
            <button
              key={formatDate(cell.period.start)}
              type="button"
              aria-label={kind === 'day' ? formatDate(cell.period.start) : undefined}
              aria-current={cell.now ? 'date' : undefined}
              aria-pressed={cell.chosen}
              tabIndex={index === stop ? 0 : -1}
              onClick={() => {
                onChange(cell.period);
                leave();
              }}
              className={`cursor-pointer rounded-control-sm text-sm tabular-nums ${kind === 'day' ? 'h-8' : 'h-8.5'} ${
                cell.chosen
                  ? 'bg-accent-soft font-semibold text-accent forced-colors:chosen-system'
                  : 'text-fg-2 hover:bg-fill-2 hover:text-fg'
              } ${cell.now ? 'inset-ring inset-ring-date-today' : ''} ${RING}`}
            >
              {text(cell)}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-hairline pt-2 text-sm text-fg-2">
        <span className="flex-1">{labels.applies}</span>
        <Button
          variant="quiet"
          size="sm"
          // The focus stays until the click: dates of a custom range refused as it leaves them
          // would push this button from under the pointer.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            // Closing takes the dates typed as the focus leaves them; today's period comes after.
            leave();
            const target = todayPeriod(value, today);
            if (target !== value) onChange(target);
          }}
        >
          {labels.today}
        </Button>
      </div>
    </div>
  );
}
