import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  FORECAST_STAGES,
  formatDate,
  formatDayMonth,
  formatPeriodValue,
  periodOf,
  type CalendarDate,
  type Money,
} from '@p2c/domain';
import { Button, Count, DialogFocusFallback, Mark, Segmented, StateNote } from '@p2c/ui';
import { useTables, useToday } from '../../data/AppDataContext';
import { joinParts, t } from '../../i18n';
import { askCommand, useCommand } from '../../shell/palette-commands';
import { routeToHash } from '../../shell/routes';
import { scopeName } from '../../shell/scope';
import { useScopeState } from '../../shell/ScopeContext';
import { ScreenBar } from '../../shell/ScreenBar';
import { useToast } from '../../shell/Toasts';
import { navigate } from '../../shell/useRoute';
import { CARD_SKIN, CHANGE_PILL, FLAG, HEADING } from '../classes';
import { dayRange } from '../date-range';
import { dateRead } from '../date-text';
import { formatAmountCompact } from '../money-view';
import { KPI_STEP, kpiText } from '../overview/overview-view';
import { ExportButton, useExport } from '../reports/ReportExport';
import { Boundary } from '../team/Boundary';
import { TeamDialog } from '../team/TeamDialogs';
import { groupByTeam } from '../team/team-view';
import { CARD_HEAD, ForecastDays } from './ForecastDays';
import { ForecastMissing, type ListAsks } from './ForecastMissing';
import { ForecastTable } from './ForecastTable';
import {
  forecastMode,
  forecastView,
  kpiMissingNote,
  kpiShare,
  onForecastAsk,
  openForecastAt,
  runwayBar,
  switchLine,
  takeMissingAsk,
  weekLabel,
  type ForecastView,
  type RunwayPart,
} from './forecast-view';

const LABEL = 'text-sm font-control text-fg-2';
const SUB = 'block truncate text-xs text-fg-3 tabular-nums';
const STRONG = 'font-semibold text-fg';
const KEYS = 'm-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-sm text-fg-2 tabular-nums';
/**
 * The colour of each part of a bar, and of its key under it (mockup `.run-bar`, `.run-keys`); the
 * weeks to come are struck through.
 */
const FILL: Record<RunwayPart['key'], string> = {
  achieved: 'bg-accent',
  N1: 'bg-n1',
  N2: 'bg-n2',
  N3: 'bg-n3',
  rest: 'hatch bg-accent/24',
};

/** A number that runs to its new value ("Đếm"), its unit set smaller beside it. */
function Amount({ value, unitLook }: { value: Money; unitLook: string }) {
  return (
    <Count
      value={value}
      step={KPI_STEP.money}
      write={(amount) => {
        const text = kpiText('money', amount);
        return (
          <>
            {text.value}
            <small className={unitLook}>{text.unitSpaced ? ` ${text.unit}` : text.unit}</small>
          </>
        );
      }}
    />
  );
}

/**
 * The parts of a bar, each as long as its amount. As the screen opens they grow one after the
 * other, 40 ms apart: `data-bar` holds the place of each (theme.css; chuyen-dong.html `#hien`).
 */
function Bars({ parts }: { parts: readonly RunwayPart[] }) {
  return parts.map((part, index) => (
    <i key={part.key} data-bar={index} className={FILL[part.key]} style={{ flex: part.amount }} />
  ));
}

/** A square of the colour of a part, its name and its amount. */
function Key({ part, label, amount }: { part: RunwayPart['key']; label: string; amount: Money }) {
  return (
    <li className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <i aria-hidden="true" className={`size-2.5 rounded-control-sm ${FILL[part]}`} />
      {label} <b className={STRONG}>{formatAmountCompact(amount)}</b>
    </li>
  );
}

/** Dự kiến of the side of the switch, large, and its N1 / N2 / N3 (mockup `leadCard`). */
function Lead({
  view,
  today,
  listAsks,
}: {
  view: ForecastView;
  today: CalendarDate;
  listAsks: ListAsks;
}) {
  const { lead, range } = view;
  const side = view.mode === 'month' ? 'month' : view.sunday ? 'nextWeek' : 'week';
  const label = t(`forecast.lead.${side}`, { month: today.month });
  const stages = FORECAST_STAGES.map((key) => ({ key, amount: lead.byStage[key] }));
  const listed = lead.carrying + lead.missing + lead.other;
  // The last lịch thiếu filled in: its list went with the focus in it, which this line takes. Not
  // so when the count falls to 0 as the switch or the góc nhìn turns: no row was saved.
  const foot = useRef<HTMLParagraphElement>(null);
  const had = useRef(lead.missing);
  const saved = useRef(false);
  useEffect(() => {
    const emptied = had.current > 0 && lead.missing === 0;
    had.current = lead.missing;
    if (emptied && saved.current && document.activeElement === document.body) {
      foot.current?.focus();
    }
    saved.current = false;
  }, [lead.missing]);
  return (
    <section aria-label={label} className={`${CARD_SKIN} flex flex-col items-start px-5.5 py-5`}>
      <h2 className={`m-0 ${LABEL}`}>
        {label} <span className={FLAG}>{t(`forecast.lead.chip.${side}`)}</span>
      </h2>
      <p className="lead-number m-0 mt-1 text-accent tabular-nums">
        <Amount value={lead.expected} unitLook="text-fg-2" />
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
        <Bars parts={stages.filter((stage) => stage.amount > 0)} />
      </div>
      <ul className={`${KEYS} mt-2.5`}>
        {stages.map(({ key, amount }) => (
          <Key key={key} part={key} label={t(`stage.${key}`)} amount={amount} />
        ))}
      </ul>
      <p className="m-0 mt-2.5 text-sm text-fg-3">{t('forecast.lead.law')}</p>
      {/* At the foot of the card, which is as tall as the đường băng beside it. */}
      <div className="mt-auto pt-3.5">
        {lead.missing > 0 ? (
          <ForecastMissing
            view={view}
            asks={listAsks}
            range={dayRange(range)}
            onSaved={() => {
              saved.current = true;
            }}
          />
        ) : (
          <p
            ref={foot}
            tabIndex={-1}
            className="m-0 flex items-center gap-1.5 text-sm text-fg-2 outline-none"
          >
            <Mark of="check" className="size-3.5 flex-none text-ok" />
            {t(listed > 0 ? 'forecast.lead.complete' : 'forecast.lead.none')}
          </p>
        )}
      </div>
    </section>
  );
}

/** One of the three numbers side by side (mockup `.trio`): its label, then what stands under it. */
function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-l border-hairline px-4 first:border-l-0 first:pl-0">
      <span className={`block whitespace-nowrap ${LABEL}`}>{label}</span>
      {children}
    </div>
  );
}

const NUMBER = 'block text-2xl leading-tight font-semibold whitespace-nowrap tabular-nums';
const UNIT = 'text-md font-medium text-fg-2';

interface OfKpi {
  view: ForecastView;
  /** Opens Sửa team, where the KPI tháng of the team is entered (mockup `#ask` 10). */
  onKpi: (teamId: string) => void;
}

/**
 * What stands at "KPI tháng": the KPI, or why the góc nhìn has none and the button that sets the
 * one missing (mockup `#kpi`).
 */
function Kpi({ view, scope, month, onKpi }: OfKpi & { scope: string; month: number }) {
  const { kpi } = view;
  if (kpi.kind === 'set') {
    return (
      <>
        <b className={NUMBER}>
          <Amount value={kpi.amount} unitLook={UNIT} />
        </b>
        <span className={SUB}>
          {joinParts([
            kpi.teams === null ? scope : t('forecast.kpi.teams', { teams: kpi.teams }),
            t('forecast.kpi.achieved', { value: kpi.done }),
          ])}
        </span>
      </>
    );
  }
  const { setAt } = kpi.kind === 'rm' ? { setAt: null } : kpi;
  const missing = kpiMissingNote(kpi, month);
  return (
    <>
      <b className="block text-lg leading-8 font-control text-fg-2">
        {t(`forecast.kpi.${kpi.kind}`)}
      </b>
      {kpi.kind === 'rm' && <span className={SUB}>{t('forecast.kpi.byTeam')}</span>}
      {missing && <span className={SUB}>{missing}</span>}
      {setAt && (
        <Button size="sm" className="mt-1" onClick={() => onKpi(setAt)}>
          {kpi.kind === 'unset' ? t('forecast.kpi.set', { month }) : t('forecast.table.setKpi')}
        </Button>
      )}
    </>
  );
}

/** The line under the đường băng: the nhịp and its sum, or why there is none. */
function Pace({ view: { pace, sunday } }: { view: ForecastView }) {
  if (!pace) return null;
  const money = formatAmountCompact;
  return (
    <p className="m-0 mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-hairline pt-2.5 text-sm text-fg-2 tabular-nums">
      {pace.kind === 'pace' ? (
        <>
          <span>
            {t('forecast.pace')} <b className={STRONG}>{money(pace.perWeek)}</b>
          </span>
          <span>{pace.formula}</span>
          <span>
            {t('sep.dot')} {t(sunday ? 'forecast.pace.nextWeek' : 'forecast.pace.week')}{' '}
            <b className={STRONG}>{money(pace.weekExpected)}</b>
          </span>
          {/* Below or on the nhịp, in its pill (mockup `.delta`): red reads 4.5:1 only so. */}
          <span className={`${CHANGE_PILL} ${pace.under > 0 ? 'text-danger' : 'text-ok'}`}>
            {pace.under > 0
              ? t('forecast.pace.under', { amount: money(pace.under) })
              : t('forecast.pace.enough')}
          </span>
        </>
      ) : (
        <>
          {pace.kind === 'reached' && <Mark of="check" className="size-3.5 flex-none text-ok" />}
          {t(`forecast.pace.${pace.kind}`, pace.kind === 'shortMonth' ? { count: pace.days } : {})}
        </>
      )}
    </p>
  );
}

/** Đường băng of the month: đã đạt, then what is expected, against the KPI (mockup `runCard`). */
function Runway({ view, today, scope, onKpi }: OfKpi & { today: CalendarDate; scope: string }) {
  const { achieved, forecastMonth: ahead, landing, target, percent, gap } = view.progress;
  const bar = runwayBar(view);
  const month = periodOf('month', today);
  const money = formatAmountCompact;
  const over = gap?.kind === 'over' ? 'font-semibold text-ok' : STRONG;
  return (
    <section aria-labelledby="forecast-runway" className={`${CARD_SKIN} px-5.5 py-4.5`}>
      <div className={`${CARD_HEAD} mb-3.5`}>
        <h2 id="forecast-runway" tabIndex={-1} className={HEADING}>
          {t('forecast.runway', { month: formatPeriodValue(month) })}
        </h2>
        <span className="text-xs text-fg-3">{t('forecast.runway.meta')}</span>
        <span className="ml-auto text-sm text-fg-2 tabular-nums">
          {t('forecast.landing')}{' '}
          <b className="text-title font-semibold text-accent">{money(landing)}</b>
          {percent !== null && gap && (
            <>
              {` ${t('sep.dot')} `}
              <b className={over}>{t('forecast.ofKpi', { value: kpiShare(percent) })}</b>
              {` ${t('sep.dot')} `}
              <b className={over}>{t(`forecast.gap.${gap.kind}`, { amount: money(gap.amount) })}</b>
            </>
          )}
        </span>
      </div>
      <div className="grid grid-cols-3">
        <Figure label={t('forecast.achieved')}>
          <b className={`${NUMBER} ${achieved < 0 ? 'text-danger' : ''}`}>
            <Amount value={achieved} unitLook={UNIT} />
          </b>
          <span className={SUB}>
            {t('forecast.achieved.sub', { range: dayRange(month.start, today) })}
          </span>
        </Figure>
        <Figure label={t('forecast.ahead')}>
          <b className={NUMBER}>
            <Amount value={ahead} unitLook={UNIT} />
          </b>
          <span className={SUB}>
            {joinParts([
              dayRange(today, view.monthEnd),
              t('forecast.ahead.count', { count: view.monthCarrying }),
            ])}
          </span>
        </Figure>
        <Figure label={t('forecast.kpi')}>
          <Kpi view={view} scope={scope} month={today.month} onKpi={onKpi} />
        </Figure>
      </div>
      <div className="relative pt-6">
        <div
          role="img"
          aria-label={t(target === null ? 'forecast.bar' : 'forecast.bar.kpi', {
            amount: money(achieved),
            expected: money(ahead),
            kpi: target === null ? '' : money(target),
          })}
          className="flex h-6 gap-0.5 overflow-hidden rounded-control-sm bg-fill-1 inset-ring inset-ring-hairline"
        >
          <Bars parts={bar.parts} />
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
      <ul className={`${KEYS} mt-3`}>
        <Key part="achieved" label={t('forecast.achieved')} amount={achieved} />
        {FORECAST_STAGES.map((stage) => (
          <Key
            key={stage}
            part={stage}
            // The first names the week the three are of; on a Sunday, no week is "this" one.
            label={
              stage === 'N1' && !view.sunday
                ? t('forecast.key.thisWeek', { stage: t(`stage.${stage}`) })
                : t(`stage.${stage}`)
            }
            amount={view.inWeek[stage]}
          />
        ))}
        <Key part="rest" label={t('forecast.key.rest')} amount={view.rest} />
      </ul>
      <Pace view={view} />
    </section>
  );
}

/**
 * Forecast (spec Phase 6 §6.3 D4, D5a, D5b; mockup forecast.html `leadCard`, `runCard`, `#kpi`,
 * `#days`, `#table`, `#states`): for the góc nhìn picked, Dự kiến of the week or of the month
 * from hôm nay, by the switch, the đường băng of the month against its KPI, the days of the week or
 * of the month (`ForecastDays`), then the bảng Team → RM (`ForecastTable`). Always the current
 * week and month: no period to pick.
 */
export function ForecastScreen() {
  // Another scope draws a screen that failed again, as the shell does for the other screens.
  const { picked } = useScopeState();
  return (
    <Boundary
      resetKey={picked}
      fallback={(error, retry) => (
        <StateNote
          size="screen"
          tone="error"
          icon="alert"
          heading={2}
          title={t('forecast.error.title')}
          next={t('screen.error.help')}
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
  const { picked, showAll } = useScopeState();
  // Xem Toàn bộ of the block with no lịch took its button away: the focus goes to the days now
  // in its place (as `thenLead` of Tổng quan), or to the đường băng when Toàn bộ has none either.
  const [allShown, setAllShown] = useState(0);
  useEffect(() => {
    if (allShown === 0) return;
    (
      document.getElementById('forecast-days') ?? document.getElementById('forecast-runway')
    )?.focus();
  }, [allShown]);
  // The side of the switch is the one last asked for, by the switch or by another screen.
  const mode = useSyncExternalStore(onForecastAsk, forecastMode);
  const view = useMemo(() => forecastView(data, picked, mode, today), [data, picked, mode, today]);
  // The list of lịch thiếu case size is asked for before coming here, or with the screen shown
  // (`openForecastAt`). The asks are taken here, where there is always someone to take them, and
  // each holds for one drawing, while `handled` is behind `taken`: the list opens with it, or the
  // side shown has no lịch thiếu and the ask ends there, never kept for a góc nhìn picked later.
  const [taken, setTaken] = useState(0);
  const handled = useRef(0);
  useEffect(() => {
    const take = () => {
      if (takeMissingAsk()) setTaken((count) => count + 1);
    };
    take();
    return onForecastAsk(take);
  }, []);
  useEffect(() => {
    handled.current = taken;
  }, [taken]);
  const [kpiTeam, setKpiTeam] = useState<string | null>(null);
  const edited = groupByTeam(data.teams, data.people).teams.find((one) => one.team.id === kpiTeam);
  const closeKpi = () => setKpiTeam(null);
  const scope = scopeName(picked, data.teams, data.people);
  const exporter = useExport('forecast');
  const exportFile = () => exporter.start({ file: 'forecast', scope: picked });
  // "Xuất Excel Forecast" of the command bar (mockup forecast.html): the file of the góc nhìn; while
  // one runs, it says so and runs nothing, as on Báo cáo.
  const toast = useToast();
  useCommand('exportForecast', () =>
    exporter.busy ? toast.show({ text: t('jobs.busy.forecast'), tone: 'info' }) : exportFile(),
  );

  return (
    <>
      <ScreenBar
        sub={
          <span aria-live="polite">
            {joinParts([t('forecast.today', { date: dateRead(today) }), scope])}
          </span>
        }
        // Xuất Excel, the main button (D-f; mockup forecast.html): the file of the góc nhìn, on
        // "Lưu ý".
        actions={<ExportButton busy={exporter.busy} onClick={exportFile} />}
      />
      <div data-part className="flex min-h-8.5 items-center gap-3">
        <Segmented
          label={t('forecast.switch')}
          options={[
            { value: 'week', label: weekLabel(view.sunday) },
            { value: 'month', label: t('forecast.thisMonth') },
          ]}
          value={mode}
          onChange={(next) => openForecastAt(next)}
        />
        <span className="text-sm text-fg-2 tabular-nums max-xl:hidden">
          {switchLine(mode, today)}
        </span>
      </div>
      {/* Side by side from 1 280 px (mockup @container 1240), stacked under it. */}
      <div className="grid grid-cols-12 gap-4 *:col-span-12 xl:*:first:col-span-4 xl:*:last:col-span-8">
        <Lead view={view} today={today} listAsks={{ taken, handled }} />
        <Runway view={view} today={today} scope={scope} onKpi={setKpiTeam} />
      </div>
      {view.empty ? (
        <section className={CARD_SKIN}>
          <StateNote
            size="screen"
            icon="forecast"
            heading={2}
            title={t('forecast.empty', { date: formatDate(view.monthEnd) })}
            next={t('forecast.empty.next')}
            action={
              <>
                <Button
                  variant="primary"
                  onClick={() => {
                    navigate(routeToHash({ screen: 'appointments' }));
                    askCommand('appointment');
                  }}
                >
                  {t('appointments.new')}
                </Button>
                {/* A team or an RM with no lịch (mockup `#states`): the whole may have some. */}
                {picked.kind !== 'all' && (
                  <Button
                    variant="quiet"
                    onClick={() => {
                      showAll();
                      setAllShown((count) => count + 1);
                    }}
                  >
                    {t('overview.noRm.all')}
                  </Button>
                )}
              </>
            }
          />
        </section>
      ) : (
        <>
          {/* Its list of a day closes as the switch turns: each side has its own days. */}
          <ForecastDays key={mode} view={view} scope={scope} month={today.month} />
          <ForecastTable view={view} whole={picked.kind === 'all'} onKpi={setKpiTeam} />
        </>
      )}
      {/* A KPI just set took its button "Đặt KPI" away: the focus goes to the đường băng. */}
      <DialogFocusFallback value={() => document.getElementById('forecast-runway')}>
        {edited && (
          <TeamDialog
            team={edited.team}
            lead={edited.lead?.name}
            rm={edited.rm}
            onClose={closeKpi}
            onSaved={closeKpi}
          />
        )}
      </DialogFocusFallback>
    </>
  );
}
