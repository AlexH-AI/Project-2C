import { useState } from 'react';
import type { CalendarDate, Period } from '@p2c/domain';
import { LAYER, useLayer } from './Menu';
import { PeriodPanel, type PeriodPanelLabels } from './PeriodPanel';
import { PeriodStep } from './PeriodPicker';
import { periodLabel } from './PeriodPicker.label';

const RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

/**
 * The period of a toolbar (mockup ui2.css `.cap`, app-shell.html `#toolbar`): ‹ › step one period
 * back or on, and the name of the period opens the panel of the periods (`PeriodPanel`) in a layer
 * under it. A choice applies at once; a period picked there, or "Hôm nay", closes the layer, as
 * Esc or a press outside does. A step that would leave 1900–2100 is off, and keeps the focus it has.
 * Each opening shows the period viewed anew, also while the layer still moves out.
 */
export function PeriodPill({
  value,
  onChange,
  today,
  labels,
}: {
  value: Period;
  onChange: (period: Period) => void;
  today: CalendarDate;
  labels: PeriodPanelLabels;
}) {
  const { open, setOpen, close, root, trigger, drawn, layer } = useLayer();
  const [opening, setOpening] = useState(0);
  const step = (by: -1 | 1, label: string) => (
    <PeriodStep value={value} by={by} label={label} onStep={onChange} room="px-1" />
  );
  return (
    <span ref={root} className="relative inline-flex">
      <span
        role="group"
        aria-label={labels.title}
        className="btn-default inline-flex h-8.5 items-center gap-0.5 rounded-control px-2 text-md"
      >
        {step(-1, labels.previous)}
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (open) return close();
            setOpening((count) => count + 1);
            setOpen(true);
          }}
          className={`cursor-pointer rounded-control-sm px-1.5 whitespace-nowrap tabular-nums ${RING}`}
        >
          {periodLabel(value, labels)}
        </button>
        {step(1, labels.next)}
      </span>
      {drawn && (
        <div
          role="dialog"
          aria-label={labels.pick}
          {...layer}
          className={`${LAYER} rounded-pop p-3`}
        >
          <PeriodPanel
            key={opening}
            value={value}
            onChange={onChange}
            today={today}
            labels={labels}
            onClose={close}
          />
        </div>
      )}
    </span>
  );
}
