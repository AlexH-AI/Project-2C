import { useMemo, useState } from 'react';
import {
  FORECAST_STAGES,
  formatDate,
  formatDayMonth,
  weekdayOf,
  type CalendarDate,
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
import { CARD_SKIN } from '../classes';
import { formatAmountCompact } from '../money-view';
import { KPI_STEP, kpiText } from '../overview/overview-view';
import { Boundary } from '../team/Boundary';
import {
  forecastMode,
  forecastView,
  openForecastAt,
  weekLabel,
  type ForecastMode,
  type ForecastView,
} from './forecast-view';

/** The colour of each nhóm, on the bar and on its key under it (mockup `.run-bar`, `.run-keys`). */
const FILL = { N1: 'bg-n1', N2: 'bg-n2', N3: 'bg-n3' };

/** Dự kiến of the side of the switch, large, and its N1 / N2 / N3 (mockup `leadCard`). */
function Lead({ view, today }: { view: ForecastView; today: CalendarDate }) {
  const { lead, range } = view;
  const side = view.mode === 'month' ? 'month' : view.sunday ? 'nextWeek' : 'week';
  const label = t(`forecast.lead.${side}`, { month: today.month });
  const stages = FORECAST_STAGES.map((key) => ({ key, amount: lead.byStage[key] }));
  const listed = lead.carrying + lead.missing + lead.other;
  return (
    <section aria-label={label} className={`${CARD_SKIN} flex flex-col items-start px-5.5 py-5`}>
      <h2 className="m-0 text-sm font-control text-fg-2">
        {label}{' '}
        <span className="label-fill rounded-chip px-2 text-xs font-normal">
          {t(`forecast.lead.chip.${side}`)}
        </span>
      </h2>
      <p className="lead-number m-0 mt-1 text-accent tabular-nums">
        {/* The number runs to its new value ("Đếm"), its unit set smaller beside it. */}
        <Count
          value={lead.expected}
          step={KPI_STEP.money}
          write={(amount) => {
            const text = kpiText('money', amount);
            return (
              <>
                {text.value}
                <small className="text-fg-2">{text.unitSpaced ? ` ${text.unit}` : text.unit}</small>
              </>
            );
          }}
        />
      </p>
      <p className="m-0 mt-2 text-md text-fg-2 tabular-nums">
        {joinParts([
          t('sep.range', { from: formatDayMonth(range.start), to: formatDate(range.end) }),
          t('forecast.lead.carrying', { count: lead.carrying }),
          lead.other > 0 && t('forecast.lead.other', { count: lead.other }),
        ])}
      </p>
      <div
        role="img"
        aria-label={t('forecast.lead.stages')}
        className="mt-4 flex h-2.5 gap-0.5 self-stretch overflow-hidden rounded-control-sm bg-fill-1"
      >
        {stages.map(
          ({ key, amount }) =>
            amount > 0 && <i key={key} data-bar className={FILL[key]} style={{ flex: amount }} />,
        )}
      </div>
      <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-sm text-fg-2 tabular-nums">
        {stages.map(({ key, amount }) => (
          <li key={key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <i aria-hidden="true" className={`size-2.5 rounded-control-sm ${FILL[key]}`} />
            {t(`stage.${key}`)}{' '}
            <b className="font-semibold text-fg">{formatAmountCompact(amount)}</b>
          </li>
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

/**
 * Forecast, part 1 (spec Phase 6 §6.3 D4; mockup forecast.html `leadCard`, `#states`): for the góc
 * nhìn picked, Dự kiến of the week or of the month from hôm nay, by the switch. Always the current
 * week and month: no period to pick.
 */
export function ForecastScreen() {
  return (
    <Boundary
      fallback={(error, retry) => (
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
      )}
    >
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
  const day = (date: CalendarDate, text: string) =>
    t('forecast.day', { weekday: t(`weekdayLong.${weekdayOf(date)}`), date: text });
  const { start, end } = view.range;

  return (
    <>
      <ScreenBar
        sub={
          <span aria-live="polite">
            {joinParts([
              t('forecast.today', { date: day(today, formatDate(today)) }),
              scopeName(picked, data.teams, data.people),
            ])}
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
      {/* A third of the row from 1 280 px (mockup @container 1240): the đường băng stands beside. */}
      <div className="grid grid-cols-12 gap-4 *:col-span-12 xl:*:col-span-4">
        <Lead view={view} today={today} />
      </div>
      {view.empty && (
        <section className={CARD_SKIN}>
          <StateNote
            size="screen"
            icon="calendar"
            heading={2}
            title={t('forecast.empty', { date: formatDate(view.monthEnd) })}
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
