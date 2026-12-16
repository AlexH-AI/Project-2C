import { useEffect, useState, type RefObject } from 'react';
import { setExpectedCaseSize } from '@p2c/db';
import { formatDayMonth } from '@p2c/domain';
import { Button, useLayer } from '@p2c/ui';
import { useAppData, useTables, useToday } from '../../data/AppDataContext';
import { errorMessage, joinParts, t } from '../../i18n';
import { CustomerName, useMasked } from '../../shell/NameMask';
import { useScopeState } from '../../shell/ScopeContext';
import { useToast } from '../../shell/Toasts';
import { personLabel } from '../appointments/appointments-view';
import { readCaseSize } from '../appointments/outcome-form';
import { BADGE } from '../classes';
import { MoneyField } from '../MoneyField';
import { amountRead, formRefusal, sentenceOnly } from '../money-view';
import { stageBadge } from '../stage-badge';
import { LIST, ROWS, useBeside } from './ForecastDays';
import { filledToast, shortDay, type DayEntry, type ForecastView } from './forecast-view';

/**
 * A number by a name: so many lịch thiếu case size (mockup ui2.css `.count`), a label of the app
 * (`BADGE`), whose fill reads 4.5:1 on a card, a row under the pointer and the brightest glass.
 */
export function MissingCount({ count, title }: { count: number; title?: string }) {
  return (
    <span
      title={title}
      className={`${BADGE} min-w-5 flex-none justify-center text-warn tabular-nums`}
    >
      {count}
    </span>
  );
}

/**
 * A lịch thiếu case size and the field that fills it in (mockup `missHtml`, `#states`): the law of
 * the case size of 6c, above 0. Lưu sends the number, which the Forecast counts at once, the row
 * going with it, and a toast says so; one the command refuses stays in its field with the reason.
 */
function Row({
  entry: { appointment, name, stage },
  view,
  onSaved,
}: {
  entry: DayEntry;
  view: ForecastView;
  onSaved: () => void;
}) {
  const data = useAppData();
  const { people } = useTables();
  const { picked } = useScopeState();
  const today = useToday();
  const toast = useToast();
  const masked = useMasked();
  const [text, setText] = useState('');
  const [failure, setFailure] = useState<string>();
  const size = readCaseSize(text);
  const rm = people.find((person) => person.id === appointment.rmId);
  const when = joinParts([shortDay(appointment.date), appointment.time, rm && personLabel(rm)]);
  const save = () => {
    // Nothing typed sends nothing: what to do instead, as the mockup says it (`#states`).
    if (!size) {
      setFailure(t('forecast.missing.empty'));
      return;
    }
    if (!size.ok) return;
    try {
      data.run((db) => setExpectedCaseSize(db, appointment.id, size.amount));
    } catch (error) {
      setFailure(errorMessage(error));
      return;
    }
    onSaved();
    const filled = { amount: size.amount, name: masked.name(name) };
    toast.show(filledToast(data.tables(), picked, view, today, filled));
  };
  return (
    <li className="min-w-0">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex items-start gap-2 rounded-control-sm px-2 py-1.75"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="truncate">
              <CustomerName name={name} />
            </span>
            {stageBadge(stage)}
          </span>
          {/* Cut short in the narrow list: its title reads it whole. */}
          <small title={when} className="block truncate text-sm text-fg-2">
            {when}
          </small>
        </span>
        {/* Wider than the mockup's 172 px: the longest example, in SF Pro too, and the currency. */}
        <span className="w-48 flex-none">
          <MoneyField
            label={
              <span className="sr-only">
                {t('forecast.missing.field', {
                  label: joinParts([
                    appointment.time,
                    formatDayMonth(appointment.date),
                    masked.name(name),
                  ]),
                })}
              </span>
            }
            value={text}
            onChange={(value) => {
              setText(value);
              setFailure(undefined);
            }}
            refusal={
              failure
                ? sentenceOnly(failure)
                : size && !size.ok
                  ? formRefusal(size, text, {
                      code: 'notPositive',
                      message: t('outcome.caseSizePositive'),
                    })
                  : undefined
            }
            hint={size?.ok ? amountRead(size.amount) : undefined}
          />
        </span>
        <Button type="submit" variant="primary" size="sm" className="mt-1">
          {t('forecast.missing.save')}
        </Button>
      </form>
    </li>
  );
}

/**
 * The asks for the list (`openForecastAt`) the screen has taken, and how many of them a drawing
 * has handled already: an ask opens the list in the one drawing where `handled` is still behind.
 */
export interface ListAsks {
  readonly taken: number;
  readonly handled: RefObject<number>;
}

/**
 * The lịch thiếu case size of the range shown, at the foot of the card of dự kiến (mockup
 * `leadCard`, `missHtml`, `#ask` 7): a button with their count, which opens their list to fill in
 * place. Another screen may ask for the list, before coming here or with the Forecast shown
 * (`asks`).
 */
export function ForecastMissing({
  view,
  range,
  asks: { taken, handled },
  onSaved,
}: {
  view: ForecastView;
  range: string;
  asks: ListAsks;
  /** A row was saved, its lịch no longer thiếu case size. */
  onSaved: () => void;
}) {
  const { open, setOpen, root, trigger: buttonRef, drawn, layer } = useLayer();
  const count = view.missing.length;
  const panel = useBeside(drawn, () => {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  });
  // Opened as asked, the list still has its button: what Esc, a press outside and a scroll give
  // the focus back to, as when the button itself was pressed.
  // Asked on a screen scrolled away from it, the list opens in sight: its button is brought into
  // view first, so the list stands beside it within the window (Neon on PR 1630).
  useEffect(() => {
    if (handled.current === taken) return;
    buttonRef.current = root.current?.querySelector('button') ?? null;
    buttonRef.current?.scrollIntoView({ block: 'nearest' });
    setOpen(true);
  }, [taken, handled, buttonRef, root, setOpen]);
  // The focus goes in as the list opens, and back in once the row it was on is saved and gone.
  useEffect(() => {
    if (drawn && open && !panel.current?.contains(document.activeElement)) {
      panel.current?.focus({ preventScroll: true });
    }
  }, [drawn, open, count, panel]);
  const title = t('forecast.missing.title');
  return (
    <span ref={root} className="relative inline-block">
      <Button
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          buttonRef.current = event.currentTarget;
          setOpen(!open);
        }}
      >
        {joinParts([t('forecast.lead.missing', { count }), t('forecast.missing.open')])}
      </Button>
      {drawn && (
        <div
          ref={panel}
          role="dialog"
          aria-label={title}
          tabIndex={-1}
          {...layer}
          className={`${LIST} left-0`}
        >
          <h3 className="m-0 mx-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-md font-semibold">
            {title}
            <small className="text-sm font-normal text-fg-2">
              {joinParts([t('forecast.ahead.count', { count }), range, t('forecast.missing.now')])}
            </small>
          </h3>
          <ul className={ROWS}>
            {view.missing.map((entry) => (
              <Row key={entry.appointment.id} entry={entry} view={view} onSaved={onSaved} />
            ))}
          </ul>
          <p className="m-0 mx-1 mt-2 text-sm text-fg-2">{t('forecast.missing.note')}</p>
        </div>
      )}
    </span>
  );
}
