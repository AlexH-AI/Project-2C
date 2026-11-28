import { useMemo, useState, type ReactNode } from 'react';
import {
  FORECAST_STAGES,
  closeRatePercent,
  formatDate,
  formatDayMonth,
  formatPercentage,
  formatPeriodValue,
  periodOf,
  weekdayOf,
  type CalendarDate,
  type Money,
} from '@p2c/domain';
import { Button, Count, Segmented, StateNote } from '@p2c/ui';
import { useTables, useToday } from '../../data/AppDataContext';
import { joinParts, t } from '../../i18n';
import { askCommand } from '../../shell/palette-commands';
import { routeToHash } from '../../shell/routes';
import { scopeName } from '../../shell/scope';
import { useScopeState } from '../../shell/ScopeContext';
import { ScreenBar } from '../../shell/ScreenBar';
import { navigate } from '../../shell/useRoute';
import { CARD_SKIN, HEADING } from '../classes';
import { formatAmountCompact } from '../money-view';
import { KPI_STEP, kpiText } from '../overview/overview-view';
import { Boundary } from '../team/Boundary';
import {
  forecastMode,
  forecastView,
  openForecastAt,
  runwayBar,
  weekLabel,
  type ForecastMode,
  type ForecastView,
  type RunwayPart,
} from './forecast-view';

const LABEL = 'text-sm font-control text-fg-2';
const SUB = 'block truncate text-xs text-fg-3';
const STRONG = 'font-semibold text-fg';
const KEYS = 'm-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-sm text-fg-2';
/** The colour of each part of a bar, and of its key under it (mockup `.run-bar`, `.run-keys`). */
const FILL: Record<RunwayPart['key'], string> = {
  achieved: 'bg-accent',
  N1: 'bg-n1',
  N2: 'bg-n2',
  N3: 'bg-n3',
  rest: 'bg-accent/24',
};

/** A share of a KPI as the screen writes it: never below 0% (đã đạt may be). */
const percentOf = (numerator: Money, denominator: Money) =>
  formatPercentage(Math.max(0, closeRatePercent({ numerator, denominator })));

const range = (from: CalendarDate, to: CalendarDate, year = false) =>
  t('sep.range', { from: formatDayMonth(from), to: year ? formatDate(to) : formatDayMonth(to) });

/** A number that runs to its new value ("Đếm"), its unit set smaller beside it. */
function Amount({ value, unit }: { value: Money; unit: string }) {
  return (
    <Count
      value={value}
      step={KPI_STEP.money}
      write={(amount) => {
        const text = kpiText('money', amount);
        return (
          <>
            {text.value}
            <small className={unit}>{text.unitSpaced ? ` ${text.unit}` : text.unit}</small>
          </>
        );
      }}
    />
  );
}

/** A square of the colour of a part, its name and its amount. */
function Key({ fill, label, amount }: { fill: string; label: string; amount: Money }) {
  return (
    <li className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <i aria-hidden="true" className={`size-2.5 rounded-control-sm ${fill}`} />
      {label} <b className={STRONG}>{formatAmountCompact(amount)}</b>
    </li>
  );
}

/**
 * The parts of a bar, each as long as its amount. They grow one after the other as the screen
 * opens, 40 ms apart (`data-bar` holds the place of each; chuyen-dong.html `#hien`).
 */
function Parts({ parts }: { parts: readonly RunwayPart[] }) {
  return parts.map((part, index) => (
    <i key={part.key} data-bar={index} className={FILL[part.key]} style={{ flex: part.amount }} />
  ));
}

/** Dự kiến of the side of the switch, large, and its N1 / N2 / N3 (mockup `leadCard`). */
function Lead({ view, today }: { view: ForecastView; today: CalendarDate }) {
  const { lead } = view;
  const side = view.mode === 'month' ? 'month' : view.sunday ? 'nextWeek' : 'week';
  const label = t(`forecast.lead.${side}`, { month: today.month });
  const stages = FORECAST_STAGES.map((key) => ({ key, amount: lead.byStage[key] }));
  const listed = lead.carrying + lead.missing + lead.other;
  return (
    <section aria-label={label} className={`${CARD_SKIN} flex flex-col items-start px-5.5 py-5`}>
      <h2 className={`m-0 ${LABEL}`}>
        {label}{' '}
        <span className="label-fill rounded-chip px-2 text-xs font-normal">
          {t(`forecast.lead.chip.${side}`)}
        </span>
      </h2>
      <p className="lead-number m-0 mt-1 text-accent tabular-nums">
        <Amount value={lead.expected} unit="text-fg-2" />
      </p>
      <p className="m-0 mt-2 text-md text-fg-2 tabular-nums">
        {joinParts([
          range(view.range.start, view.range.end, true),
          t('forecast.lead.carrying', { count: lead.carrying }),
          lead.other > 0 && t('forecast.lead.other', { count: lead.other }),
        ])}
      </p>
      <div
        role="img"
        aria-label={t('forecast.lead.stages')}
        className="mt-4 flex h-2.5 gap-0.5 self-stretch overflow-hidden rounded-control-sm bg-fill-1"
      >
        <Parts parts={stages.filter((stage) => stage.amount > 0)} />
      </div>
      <ul className={`${KEYS} mt-2.5 tabular-nums`}>
        {stages.map(({ key, amount }) => (
          <Key key={key} fill={FILL[key]} label={t(`stage.${key}`)} amount={amount} />
        ))}
      </ul>
      <p className="m-0 mt-2.5 text-sm text-fg-3">{t('forecast.lead.law')}</p>
      {/* D5b turns the count into the button that lists them, to fill in place. */}
      <p
        className={`m-0 mt-3.5 text-sm tabular-nums ${lead.missing > 0 ? 'text-warn' : 'text-fg-2'}`}
      >
        {lead.missing > 0
          ? t('forecast.lead.missing', { count: lead.missing })
          : t(listed > 0 ? 'forecast.lead.complete' : 'forecast.lead.none')}
      </p>
    </section>
  );
}

/** One of the three numbers side by side (mockup `.trio`). */
function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-l border-hairline px-4 first:border-l-0 first:pl-0">
      <span className={`block whitespace-nowrap ${LABEL}`}>{label}</span>
      {children}
    </div>
  );
}

const NUMBER = 'block text-2xl leading-tight font-semibold whitespace-nowrap tabular-nums';
const WORDS = 'block text-lg leading-8 font-control text-fg-2';

/** What stands at "KPI tháng": the KPI, or why the góc nhìn has none (mockup `#kpi`). */
function Kpi({ view, scope, month }: { view: ForecastView; scope: string; month: number }) {
  const { kpi, progress } = view;
  if (kpi.kind === 'set') {
    return (
      <>
        <b className={NUMBER}>
          <Amount value={kpi.amount} unit="text-md font-medium text-fg-2" />
        </b>
        <span className={`${SUB} tabular-nums`}>
          {joinParts([
            kpi.teams === null ? scope : t('forecast.kpi.teams', { teams: kpi.teams }),
            t('forecast.kpi.achieved', { value: percentOf(progress.achieved, kpi.amount) }),
          ])}
        </span>
      </>
    );
  }
  return (
    <>
      <b className={WORDS}>{t(`forecast.kpi.${kpi.kind}`)}</b>
      {kpi.kind === 'rm' && <span className={SUB}>{t('forecast.kpi.byTeam')}</span>}
      {kpi.kind === 'incomplete' && (
        <span className={SUB}>
          {t('forecast.kpi.missing', { name: kpi.missing.join(t('sep.list')), month })}
        </span>
      )}
    </>
  );
}

/** The line under the đường băng: the nhịp and its sum, or why there is none. */
function Pace({ view }: { view: ForecastView }) {
  const { pace } = view;
  if (!pace) return null;
  return (
    <p className="m-0 mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-hairline pt-2.5 text-sm text-fg-2 tabular-nums">
      {pace.kind === 'pace' ? (
        <>
          <span>
            {t('forecast.pace')} <b className={STRONG}>{formatAmountCompact(pace.perWeek)}</b>
          </span>
          <span>{pace.formula}</span>
          <span>
            {t('sep.dot')} {t(view.sunday ? 'forecast.pace.nextWeek' : 'forecast.pace.week')}{' '}
            <b className={STRONG}>{formatAmountCompact(pace.weekExpected)}</b>
          </span>
          <span className={pace.under > 0 ? 'text-danger' : 'text-ok'}>
            {pace.under > 0
              ? t('forecast.pace.under', { amount: formatAmountCompact(pace.under) })
              : t('forecast.pace.enough')}
          </span>
        </>
      ) : (
        t(`forecast.pace.${pace.kind}`, pace.kind === 'shortMonth' ? { count: pace.days } : {})
      )}
    </p>
  );
}

/** Đường băng of the month: đã đạt, then what is expected, against the KPI (mockup `runCard`). */
function Runway({
  view,
  today,
  scope,
}: {
  view: ForecastView;
  today: CalendarDate;
  scope: string;
}) {
  const { progress, monthRange } = view;
  const { achieved, forecastMonth: ahead, landing, target, percent, gap } = progress;
  const bar = runwayBar(view);
  const reached = gap?.kind === 'over';
  const money = formatAmountCompact;
  return (
    <section aria-labelledby="forecast-runway" className={`${CARD_SKIN} px-5.5 py-4.5`}>
      <div className="mb-3.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h2 id="forecast-runway" className={HEADING}>
          {t('forecast.runway', { month: formatPeriodValue(periodOf('month', today)) })}
        </h2>
        <span className="text-xs text-fg-3">{t('forecast.runway.meta')}</span>
        <span className="ml-auto text-sm text-fg-2 tabular-nums">
          {t('forecast.landing')}{' '}
          <b className="text-title font-semibold text-accent">{money(landing)}</b>
          {target !== null && percent !== null && gap && (
            <>
              {` ${t('sep.dot')} `}
              <b className={reached ? 'font-semibold text-ok' : STRONG}>
                {t('forecast.ofKpi', { value: formatPercentage(Math.max(0, percent)) })}
              </b>
              {` ${t('sep.dot')} `}
              <b className={reached ? 'font-semibold text-ok' : STRONG}>
                {t(`forecast.gap.${gap.kind}`, { amount: money(gap.amount) })}
              </b>
            </>
          )}
        </span>
      </div>
      <div className="grid grid-cols-3">
        <Figure label={t('forecast.achieved')}>
          <b className={`${NUMBER} ${achieved < 0 ? 'text-danger' : ''}`}>
            <Amount value={achieved} unit="text-md font-medium text-fg-2" />
          </b>
          <span className={`${SUB} tabular-nums`}>
            {t('forecast.achieved.sub', {
              range: range(periodOf('month', today).start, today),
            })}
          </span>
        </Figure>
        <Figure label={t('forecast.ahead')}>
          <b className={NUMBER}>
            <Amount value={ahead} unit="text-md font-medium text-fg-2" />
          </b>
          <span className={`${SUB} tabular-nums`}>
            {joinParts([
              range(monthRange.start, monthRange.end),
              t('forecast.ahead.count', { count: view.monthCarrying }),
            ])}
          </span>
        </Figure>
        <Figure label={t('forecast.kpi')}>
          <Kpi view={view} scope={scope} month={today.month} />
        </Figure>
      </div>
      <div className="relative pt-6">
        <div
          role="img"
          aria-label={t(target === null ? 'forecast.bar' : 'forecast.bar.kpi', {
            amount: money(achieved),
            expected: money(ahead),
            max: target === null ? '' : money(target),
          })}
          className="flex h-6 gap-0.5 overflow-hidden rounded-control-sm bg-fill-1 inset-ring inset-ring-hairline"
        >
          <Parts parts={bar.parts} />
          {bar.gap > 0 && <i style={{ flex: bar.gap }} />}
        </div>
        {bar.mark && target !== null && (
          // The mark of the KPI: the edge between two shares, as far along as the KPI is.
          <div aria-hidden="true" className="absolute inset-x-0 top-1.5 -bottom-1.25 flex">
            <span className="relative border-r-2 border-fg" style={{ flex: bar.mark.before }}>
              <b
                className={`absolute top-0 -translate-y-1.5 text-xs leading-tight font-semibold whitespace-nowrap tabular-nums ${
                  // Too near the start for its words to stand before it: they stand after.
                  bar.mark.before * 4 < bar.mark.after ? 'left-full ml-1.75' : 'right-1.75'
                }`}
              >
                {t('forecast.kpi.mark', { amount: money(target) })}
              </b>
            </span>
            <span style={{ flex: bar.mark.after }} />
          </div>
        )}
      </div>
      <ul className={`${KEYS} mt-3 tabular-nums`}>
        <Key fill={FILL.achieved} label={t('forecast.achieved')} amount={achieved} />
        {FORECAST_STAGES.map((stage) => (
          <Key
            key={stage}
            fill={FILL[stage]}
            // The first names the week the three are of; on a Sunday, no week is "this" one.
            label={
              stage === 'N1' && !view.sunday
                ? t('forecast.key.thisWeek', { stage: t(`stage.${stage}`) })
                : t(`stage.${stage}`)
            }
            amount={view.inWeek[stage]}
          />
        ))}
        <Key fill={FILL.rest} label={t('forecast.key.rest')} amount={view.rest} />
      </ul>
      <Pace view={view} />
    </section>
  );
}

/** The whole screen failed (mockup `#states`): its own words, and the way to draw it again. */
function Failed({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <StateNote
      size="screen"
      tone="error"
      icon="alert"
      heading={2}
      title={t('forecast.error.title')}
      next={t('forecast.error.help')}
      action={<Button onClick={retry}>{t('jobs.retry')}</Button>}
      detail={{ label: t('storage.technicalDetail'), text: String(error) }}
    />
  );
}

/**
 * Forecast, part 1 (spec Phase 6 §6.3 D4; mockup forecast.html `#runway`, `#kpi`, `#states`): for
 * the góc nhìn picked, Dự kiến of the week or of the month from hôm nay, by the switch, and the
 * đường băng of the month against its KPI. Always the current week and month: no period to pick.
 */
export function ForecastScreen() {
  return (
    <Boundary fallback={(error, retry) => <Failed error={error} retry={retry} />}>
      <ForecastBody />
    </Boundary>
  );
}

function ForecastBody() {
  const data = useTables();
  const today = useToday();
  const { picked } = useScopeState();
  const [mode, setMode] = useState<ForecastMode>(forecastMode);
  const view = useMemo(() => forecastView(data, picked, mode, today), [data, picked, mode, today]);
  const scope = scopeName(picked, data.teams, data.people);
  const day = (date: CalendarDate, text: string) =>
    t('forecast.day', { weekday: t(`weekdayLong.${weekdayOf(date)}`), date: text });
  const { start, end } = view.range;

  return (
    <>
      <ScreenBar
        sub={
          <span aria-live="polite">
            {joinParts([t('forecast.today', { date: day(today, formatDate(today)) }), scope])}
          </span>
        }
      />
      <div data-part className="flex min-h-8.5 items-center gap-3">
        <Segmented
          label={t('forecast.switch')}
          options={[
            { value: 'week', label: weekLabel(view.sunday) },
            { value: 'month', label: t('forecast.thisMonth') },
          ]}
          value={mode}
          onChange={(next) => {
            openForecastAt(next);
            setMode(next);
          }}
        />
        <span className="text-sm text-fg-2 tabular-nums max-xl:hidden">
          {joinParts([
            joinParts([day(start, formatDayMonth(start)), day(end, formatDate(end))], 'arrow'),
            t(`forecast.note.${mode}`),
          ])}
        </span>
      </div>
      {/* Side by side from 1 280 px (mockup @container 1240), stacked under it. */}
      <div className="grid grid-cols-12 gap-4 *:col-span-12 xl:*:first:col-span-4 xl:*:last:col-span-8">
        <Lead view={view} today={today} />
        <Runway view={view} today={today} scope={scope} />
      </div>
      {view.empty && (
        <section className={CARD_SKIN}>
          <StateNote
            size="screen"
            icon="calendar"
            heading={2}
            title={t('forecast.empty', { date: formatDate(view.monthRange.end) })}
            next={t('forecast.empty.next')}
            action={
              <Button
                variant="primary"
                onClick={() => {
                  navigate(routeToHash({ screen: 'appointments' }));
                  askCommand('appointment');
                }}
              >
                {t('appointments.new')}
              </Button>
            }
          />
        </section>
      )}
    </>
  );
}
