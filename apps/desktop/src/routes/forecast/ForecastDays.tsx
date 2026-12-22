import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  compareDates,
  formatDate,
  formatDayMonth,
  formatDayOfMonth,
  type CalendarDate,
  type ForecastStage,
} from '@p2c/domain';
import { Mark, useLayer } from '@p2c/ui';
import { useTables } from '../../data/AppDataContext';
import { joinParts, t } from '../../i18n';
import { CutName } from '../../shell/NameMask';
import { routeToHash } from '../../shell/routes';
import { personLabel } from '../appointments/appointments-view';
import { BADGE, CARD_SKIN, FOCUS, HEADING } from '../classes';
import { dayRange } from '../date-range';
import { monthWord } from '../date-text';
import { withNode } from '../i18n-node';
import { formatAmountCompact as money } from '../money-view';
import { dayParts, dayText } from '../overview/overview-view';
import { stageBadge } from '../stage-badge';
import { TeamMark } from '../team/TeamLook';
import {
  cardDetail,
  daySumText,
  otherNote,
  type DayEntry,
  type ForecastDayView,
  type ForecastView,
  type ForecastWeekRow,
} from './forecast-view';

/** The look of a card by the stage of its customer. */
const STAGE_CARD: Record<ForecastStage, string> = {
  N1: 'appt-card-n1',
  N2: 'appt-card-n2',
  N3: 'appt-card-n3',
};
/** The depth of a cell of the lưới by its `heat`: 11 % → 34 % of the gold (mockup `--heat`). */
const HEAT = ['', 'bg-accent/11', 'bg-accent/17', 'bg-accent/22', 'bg-accent/28', 'bg-accent/34'];
const BOX = 'rounded-control bg-fill-1 text-left';
/** The name and the number of a lịch: fainter on a lịch khác, which is not counted. */
const weight = (entry: DayEntry) =>
  entry.role === 'other' ? 'font-medium text-fg-2' : 'font-semibold';
/** The edge of a day: the green one of hôm nay in place of the hairline, never both on one box. */
const edge = (day: ForecastDayView) =>
  day.today ? 'inset-ring-2 inset-ring-date-today' : 'inset-ring inset-ring-hairline';
const profile = (entry: DayEntry) =>
  routeToHash({ screen: 'customer', id: entry.appointment.customerId });

/**
 * The words of a card under the pointer: its fill is lighter there (mockup `button.ap:hover`), and
 * --text-2 or orange on it falls under 4.5:1 (4.36 on the solid window, 3.55 over the brightest
 * glass), so they are --text, as `row-hover` lightens --text-3 of a row (review of PR 1842).
 */
const LIT = 'group-hover:text-fg';

/** A lịch as a card under its day; "Mở" grows it into the profile of its customer (VA7b). */
function Card({ entry }: { entry: DayEntry }) {
  const { appointment, role } = entry;
  const detail = joinParts([appointment.time, cardDetail(entry)]);
  return (
    <a
      href={profile(entry)}
      data-open
      data-open-key={appointment.id}
      data-role={role}
      className={`group press-card ${STAGE_CARD[entry.stage]} grid min-w-0 gap-px rounded-control-sm py-1.75 pr-2.25 pl-3 text-sm ${FOCUS}`}
    >
      <b className={`min-w-0 ${weight(entry)} ${LIT}`}>
        <CutName name={entry.name} />
      </b>
      {/* Cut short in a narrow window, as the RM in the list of a day: its title reads it whole (T-663). */}
      <span
        title={detail}
        className={`truncate tabular-nums ${role === 'missing' ? 'text-warn' : 'text-fg-2'} ${LIT}`}
      >
        {detail}
      </span>
    </a>
  );
}

/**
 * The lịch of one day, beside the day pressed (mockup `dayHtml`, `#ask` 5): hour, customer, stage,
 * RM, team, case size; a lịch khác reads its own number and where its customer is counted. A row
 * opens the profile of its customer, which goes back to Forecast.
 */
function DayList({ day, scope }: { day: ForecastDayView; scope: string }) {
  const { people, teams } = useTables();
  return (
    <>
      <h3 className="m-0 mx-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-md font-semibold">
        {dayText(day.date, formatDate(day.date))}
        <small className="text-sm font-normal text-fg-2">
          {joinParts([
            day.expected > 0 && t('forecast.list.expected', { amount: money(day.expected) }),
            t('forecast.ahead.count', { count: day.entries.length }),
            scope,
          ])}
        </small>
      </h3>
      {/* A busy day scrolls in the list, which stays in a window of 1 100 × 700. */}
      <ul className={ROWS}>
        {day.entries.map((entry) => {
          const { appointment, role } = entry;
          const [faded, note] = [weight(entry), otherNote(entry)];
          const rm = people.find((person) => person.id === appointment.rmId);
          const team = teams.find((one) => one.id === rm?.teamId);
          return (
            <li key={appointment.id}>
              <a
                href={profile(entry)}
                data-open
                data-open-key={appointment.id}
                className={`flex items-center gap-2.5 rounded-control-sm px-2 py-1.75 hover:bg-fill-1 ${FOCUS}`}
              >
                <span className="w-10.5 flex-none font-semibold">{appointment.time}</span>
                <span className="min-w-0 flex-1">
                  <span className={`flex items-center gap-1.5 ${faded}`}>
                    <CutName name={entry.name} />
                    {stageBadge(entry.stage)}
                  </span>
                  <small
                    title={joinParts([rm && personLabel(rm), team?.name])}
                    className="block truncate text-sm text-fg-2"
                  >
                    {rm && personLabel(rm)}
                    {team && (
                      <>
                        {` ${t('sep.dot')} `}
                        <TeamMark team={team} /> {team.name}
                      </>
                    )}
                  </small>
                </span>
                <span className={`flex-none text-right whitespace-nowrap ${faded}`}>
                  {role === 'missing' ? (
                    <span className={`${BADGE} text-warn`}>{t('forecast.card.missing')}</span>
                  ) : (
                    money(appointment.expectedCaseSize ?? 0)
                  )}
                  {note && <small className="block text-sm font-normal">{note}</small>}
                </span>
                <Mark of="next" className="size-3.5 flex-none text-fg-3" />
              </a>
            </li>
          );
        })}
      </ul>
      <p className="m-0 mx-1 mt-2 text-sm text-fg-2">{t('forecast.list.note')}</p>
    </>
  );
}

/** The one list of the card: the day it is open on, and what a press on a day does. */
interface DayListState {
  readonly open: boolean;
  readonly drawn: boolean;
  readonly layer: ReturnType<typeof useLayer>['layer'];
  readonly picked: CalendarDate | null;
  /** Opens the list under `button`, the day pressed, or closes the one that day has open. */
  press(day: CalendarDate, button: HTMLButtonElement): void;
  /** Closes the list as the screen scrolls; the focus goes back to its day, which stays put. */
  shut(): void;
}

interface OfDay {
  day: ForecastDayView;
  list: DayListState;
}

const isAt = ({ picked }: DayListState, day: ForecastDayView) =>
  picked !== null && compareDates(picked, day.date) === 0;

/** A day with lịch: pressed, it opens their list under it. */
function DayButton({
  day,
  list,
  className,
  children,
}: OfDay & { className: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={isAt(list, day) && list.open}
      title={t('forecast.day.open', { count: day.entries.length, date: dayText(day.date) })}
      onClick={(event) => list.press(day.date, event.currentTarget)}
      className={`${className} cursor-pointer ${FOCUS}`}
    >
      {children}
    </button>
  );
}

/** The head of a card of Forecast: its title, then what it is of and a hint, on one baseline. */
export const CARD_HEAD = 'flex flex-wrap items-baseline gap-x-2.5 gap-y-1';

/**
 * A list beside what opened it; its rows scroll in the room `useBeside` leaves it, the wheel past
 * their end not reaching the page, whose scroll would close the list (`overscroll-contain`).
 */
export const LIST =
  'pop motion-layer absolute top-full z-20 mt-1.5 flex w-108 flex-col rounded-pop px-3 pt-3.5 pb-2.5 text-md font-normal tabular-nums outline-none data-above:top-auto data-above:bottom-full data-above:mt-0 data-above:mb-1.5';
export const ROWS =
  'm-0 mt-2 grid max-h-90 min-h-0 list-none gap-0.5 overflow-y-auto overscroll-contain p-0';
/** Between a list and what opened it (`mt-1.5`), and from it to the edge of the window. */
const GAP = 6;
/** The least a list is given, were the window too short for more. */
const LEAST = 160;

/**
 * Stands a list beside what opened it, its box (mockup ui2.js `placeBeside`): under it where the
 * window has the room, else above it when there is more there. Never under the toolbar nor past
 * the foot of the window: its rows scroll in the room there is, so the page is never longer and
 * nothing moves under the pointer as it closes. Scrolling the screen closes it (ui2.js §19).
 */
export function useBeside(shown: boolean, close: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = panel.current;
    const of = box?.parentElement?.getBoundingClientRect();
    if (!box || !of) return;
    const bar = parseFloat(getComputedStyle(box).getPropertyValue('--toolbar-h')) || 0;
    const under = window.innerHeight - of.bottom - 2 * GAP;
    const over = of.top - bar - 2 * GAP;
    const above = box.offsetHeight > under && over > under;
    box.toggleAttribute('data-above', above);
    box.style.maxHeight = `${Math.max(LEAST, above ? over : under)}px`;
  }, [shown]);
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!shown) return;
    // Where the page stands, the list drawn: the switch turning under it as it opened (an ask of
    // "Lưu ý") may have moved the page then, by scroll anchoring, which is no scroll of the user's
    // (Neon on PR 1630). The scroll of the rows of the list does not reach the window (`ROWS`).
    const at = window.scrollY;
    const onScroll = () => {
      if (window.scrollY !== at) latest.current();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [shown]);
  return panel;
}

/**
 * The list of the day pressed, beside the button of its day in a box marked `data-day`: what is
 * outside that box is outside the list, which stands from the left half to the right
 * (`useBeside`). The focus goes in as it opens, on this day or moved from another.
 */
function DayPanel({ day, list, index, scope }: OfDay & { index: number; scope: string }) {
  const shown = isAt(list, day) && list.drawn;
  const panel = useBeside(shown, list.shut);
  const { open } = list;
  useEffect(() => {
    if (shown && open) panel.current?.focus({ preventScroll: true });
  }, [shown, open, panel]);
  if (!shown) return null;
  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={dayText(day.date, formatDate(day.date))}
      tabIndex={-1}
      {...list.layer}
      className={`${LIST} ${index < 3 ? 'left-0' : 'right-0'}`}
    >
      <DayList day={day} scope={scope} />
    </div>
  );
}

interface OfDays {
  list: DayListState;
  /** The góc nhìn as the toolbar names it. */
  scope: string;
}

/** Tuần này: six columns, the head of each its day and what it sums to, then a card a lịch. */
function Strip({ week, list, scope }: OfDays & { week: ForecastWeekRow }) {
  return (
    <span className="grid grid-cols-6 items-start gap-2">
      {week.days.map((day, index) => {
        const { words, weekday } = dayParts(day.date);
        const head = (
          <>
            {/* The words of `dayText`, its weekday in bold. On the stripes of a day gone by every
                word is --text (`hatch`). */}
            <span className={`text-sm whitespace-nowrap ${day.off ? '' : 'text-fg-2'}`}>
              {withNode(words, 'weekday', <b className="font-semibold text-fg">{weekday}</b>)}
            </span>
            <span
              className={`whitespace-nowrap tabular-nums ${day.off ? 'text-sm leading-5.5 font-medium' : 'text-title leading-tight font-semibold'}`}
            >
              {daySumText(day)}
            </span>
          </>
        );
        const look = `flex w-full flex-col items-start gap-px px-2.5 py-2 ${BOX} ${edge(day)}`;
        return (
          <div key={formatDayMonth(day.date)} className="flex min-w-0 flex-col gap-1.5">
            <span data-day className="relative block">
              {day.entries.length > 0 ? (
                // Under the pointer it takes a deeper fill (mockup `button.wk-h:hover`).
                <DayButton day={day} list={list} className={`${look} hover:bg-fill-2`}>
                  {head}
                </DayButton>
              ) : (
                <div className={`${look} ${day.off ? 'hatch' : ''}`}>{head}</div>
              )}
              <DayPanel day={day} list={list} index={index} scope={scope} />
            </span>
            {day.entries.map((entry) => (
              <Card key={entry.appointment.id} entry={entry} />
            ))}
          </div>
        );
      })}
    </span>
  );
}

const CELL = `relative flex min-h-14 w-full flex-col justify-end overflow-hidden px-2.25 py-1.5 ${BOX}`;
const SIDE = 'w-24 flex-none text-sm leading-snug whitespace-nowrap text-fg-2 max-xl:w-22';
const TOTAL = 'ml-auto w-19 flex-none text-right whitespace-nowrap max-xl:w-16.5';

/** A cell of the lưới: its day of the month in the corner, which a screen reader reads in full. */
function Cell({ day, children }: { day: ForecastDayView; children: ReactNode }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute top-1.25 right-2 text-xs ${day.entries.length > 0 || day.off ? '' : 'text-fg-2'}`}
      >
        {formatDayOfMonth(day.date)}
      </span>
      <span className="sr-only">{dayText(day.date)}</span>
      {children}
    </>
  );
}

/**
 * Tháng này: a row a week from the week of the switch, a cell a day, deeper the more it brings; a
 * day gone by or after the month is struck through and opens nothing; an orange dot marks a day
 * with a lịch thiếu case size (mockup `gridCard`, `#ask` 4, 7).
 */
function Grid({ weeks, list, scope }: OfDays & { weeks: readonly ForecastWeekRow[] }) {
  return (
    <span className="flex flex-col gap-1.5 tabular-nums">
      <span className="flex gap-1.5 text-sm font-semibold text-fg-3">
        <span className={SIDE} />
        {([1, 2, 3, 4, 5, 6] as const).map((weekday) => (
          <span key={weekday} className="min-w-0 flex-1 basis-0 text-center">
            {t(`weekdayLong.${weekday}`)}
          </span>
        ))}
        <span className={TOTAL}>{t('forecast.days.total')}</span>
      </span>
      {weeks.map((week) => {
        const [first, last] = [week.days[0]!.date, week.days.at(-1)!.date];
        return (
          <span key={formatDayMonth(first)} className="flex items-center gap-1.5">
            <span className={SIDE}>
              <b className="block font-semibold text-fg">{dayRange(first, last)}</b>
              {week.tag
                ? t(`forecast.row.${week.tag}`, { month: monthWord(last, 'short') })
                : '\u00a0'}
            </span>
            {week.days.map((day, index) => (
              <span key={day.date.day} data-day className="relative min-w-0 flex-1 basis-0">
                {day.entries.length > 0 ? (
                  <DayButton
                    day={day}
                    list={list}
                    // Under the pointer a cell takes the edge of a field, and no fill: its gold
                    // stays as it is (mockup `button.mc:hover`).
                    className={`${CELL} ${edge(day)} hover:inset-ring hover:inset-ring-border-control`}
                  >
                    <i aria-hidden="true" className={`absolute inset-0 ${HEAT[day.heat]}`} />
                    {day.missing && (
                      <i
                        aria-hidden="true"
                        className="absolute top-2 left-2.25 size-1.75 rounded-full bg-warn"
                      />
                    )}
                    <Cell day={day}>
                      <b className="relative text-md font-semibold whitespace-nowrap">
                        {daySumText(day)}
                      </b>
                      <small className="relative text-xs whitespace-nowrap">
                        {t('forecast.ahead.count', { count: day.entries.length })}
                        {/* What the orange dot says. */}
                        {day.missing && (
                          <span className="sr-only">{t('forecast.card.missing')}</span>
                        )}
                      </small>
                    </Cell>
                  </DayButton>
                ) : (
                  <span className={`${CELL} ${day.off ? 'hatch' : ''} ${edge(day)}`}>
                    <Cell day={day}>
                      {day.off ? (
                        <small className="text-xs whitespace-nowrap">{daySumText(day)}</small>
                      ) : (
                        <b className="text-md font-normal text-fg-3">{daySumText(day)}</b>
                      )}
                    </Cell>
                  </span>
                )}
                <DayPanel day={day} list={list} index={index} scope={scope} />
              </span>
            ))}
            <span className={`${TOTAL} ${week.total > 0 ? 'font-semibold' : 'text-fg-3'}`}>
              {week.total > 0 ? money(week.total) : t('forecast.day.none')}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * Forecast, part 2a (spec Phase 6 §6.3 D5a; mockup forecast.html `#days`): under the two cards,
 * the dải tuần on Tuần này and the lưới tháng on Tháng này. A day with lịch opens their list.
 */
export function ForecastDays({
  view,
  scope,
  today,
}: {
  view: ForecastView;
  /** The góc nhìn as the toolbar names it. */
  scope: string;
  today: CalendarDate;
}) {
  // Esc, a press outside the list and the focus going elsewhere close it, the focus back on its
  // day (`useLayer`, whose box is that of the day pressed); a press on another day moves it there.
  const { open, setOpen, close, root: boxRef, trigger: dayRef, drawn, layer } = useLayer();
  const [picked, setPicked] = useState<CalendarDate | null>(null);
  const list: DayListState = {
    open,
    drawn,
    layer,
    picked,
    press: (day, button) => {
      if (open && picked !== null && compareDates(picked, day) === 0) return close();
      dayRef.current = button;
      boxRef.current = button.closest<HTMLSpanElement>('[data-day]');
      setPicked(day);
      setOpen(true);
    },
    shut: () => {
      setOpen(false);
      dayRef.current?.focus({ preventScroll: true });
    },
  };
  const week = view.mode === 'week';
  return (
    <section aria-labelledby="forecast-days" className={`${CARD_SKIN} px-5.5 py-4.5`}>
      <div className={`${CARD_HEAD} mb-3.5`}>
        <h2 id="forecast-days" tabIndex={-1} className={HEADING}>
          {week
            ? t(view.sunday ? 'forecast.days.nextWeek' : 'forecast.days.week')
            : t('forecast.days.month', { month: monthWord(today, 'short') })}
        </h2>
        <span className="text-xs text-fg-3">
          {t(week ? 'forecast.days.week.meta' : 'forecast.days.month.meta')}
        </span>
      </div>
      {week ? (
        view.weeks[0] && <Strip week={view.weeks[0]} list={list} scope={scope} />
      ) : (
        <Grid weeks={view.weeks} list={list} scope={scope} />
      )}
    </section>
  );
}
