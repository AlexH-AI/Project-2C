import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { FORECAST_STAGES, forecastMonth, forecastWeek, type Money } from '@p2c/domain';
import { DataTable, Mark, StateNote, type DataTableColumn } from '@p2c/ui';
import { useTables, useToday } from '../../data/AppDataContext';
import { joinParts, t, tableMore } from '../../i18n';
import { CustomerName, useApartLabels } from '../../shell/NameMask';
import { routeToHash } from '../../shell/routes';
import { BADGE, BELOW_ZERO, CARD_SKIN, FOCUS, HEADING, LINK } from '../classes';
import { dayRange } from '../date-range';
import { formatAmountCompact as money } from '../money-view';
import { stageBadge } from '../stage-badge';
import { TeamMark } from '../team/TeamLook';
import { CARD_HEAD } from './ForecastDays';
import { MissingCount } from './ForecastMissing';
import {
  inForecastNote,
  kpiMissingNote,
  kpiShare,
  shortDay,
  weekLabel,
  type DayEntry,
  type ForecastTable as Table,
  type ForecastTableRow,
  type ForecastView,
} from './forecast-view';

const CELL = 'border-b border-hairline px-2.5 py-2';
const FIGURE = `${CELL} text-right whitespace-nowrap`;
const NAME = `${CELL} text-left wrap-anywhere`;
const HEAD = `${CELL} align-bottom text-xs font-semibold text-fg-3`;
/** Tổng under a rule of its own, all of it of one weight (mockup `.tbl tr.total td`). */
const TOTAL = 'border-t-2 border-b-0 border-t-fg-3 font-bold';
const CARD = `${CARD_SKIN} px-5.5 py-4.5`;
const TOP = `${CARD_HEAD} mb-3`;
const META = 'text-xs text-fg-3 tabular-nums';
/** What a KPI is pressed at (mockup `.kpi-b`). */
const KPI = `-mx-1.5 cursor-pointer rounded-control-sm px-1.5 py-0.5 whitespace-nowrap hover:bg-fill-2 ${FOCUS}`;

/** An amount of a row: nothing is "—", fainter; below 0 red in its pill (mockup `.zero`, `.neg`). */
function Figure({ amount, look }: { amount: Money; look: string }) {
  return (
    <td
      className={`${FIGURE} ${amount === 0 ? 'text-fg-3' : amount < 0 ? 'text-danger' : ''} ${look}`}
    >
      {amount === 0 ? (
        t('forecast.day.none')
      ) : amount < 0 ? (
        <span className={BELOW_ZERO}>{money(amount)}</span>
      ) : (
        money(amount)
      )}
    </td>
  );
}

/** A row: its name, the orange count of its lịch thiếu case size, its numbers, then its KPI. */
function Row({
  row,
  kpi,
  look = '',
  cells = '',
  children = row.name,
}: {
  row: ForecastTableRow;
  kpi?: ReactNode;
  /** Of its name alone. */
  look?: string;
  /** Of each of its cells, the name too. */
  cells?: string;
  /** In place of the name alone: the button that opens a team. */
  children?: ReactNode;
}) {
  return (
    <>
      <th scope="row" className={`${NAME} ${look} ${cells}`}>
        <span className="inline-flex items-center gap-2">
          {children}
          {row.missing > 0 && (
            <MissingCount
              count={row.missing}
              title={t('forecast.table.missing', { count: row.missing })}
            />
          )}
        </span>
      </th>
      <Figure amount={row.week} look={cells} />
      {FORECAST_STAGES.map((stage) => (
        <Figure key={stage} amount={row.byStage[stage]} look={cells} />
      ))}
      <Figure amount={row.month} look={cells} />
      <Figure amount={row.achieved} look={cells} />
      <td className={`${FIGURE} ${kpi ? '' : 'text-fg-3'} ${cells}`}>
        {kpi ?? t('forecast.day.none')}
      </td>
    </>
  );
}

/** A KPI and how far về đích is of it, green once there (mockup `kpiText`). */
function kpiCell({ target, percent, landing }: ForecastTableRow): ReactNode {
  if (target === null || percent === null) return undefined;
  return (
    <>
      {money(target)}{' '}
      <b className={`font-semibold ${landing >= target ? 'text-ok' : ''}`}>
        {t('forecast.table.ofKpi', { value: kpiShare(percent) })}
      </b>
    </>
  );
}

interface TeamTableProps {
  view: ForecastView;
  table: Table;
  /** Toàn bộ: the teams, each opening its RM; else the RM of the one team. */
  whole: boolean;
  /** Opens Sửa team, where the KPI tháng of the team is entered. */
  onKpi: (teamId: string) => void;
}

/**
 * Bảng Team → RM (mockup forecast.html `tableCard`, `#ask` 8, 10): the week and its N1 / N2 / N3,
 * the month, đã đạt, then the KPI and về đích against it. An RM has no KPI; that of a team is
 * pressed to change it.
 */
function TeamTable({ view, table, whole, onKpi }: TeamTableProps) {
  const { teams } = useTables();
  const today = useToday();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((before) => {
      const after = new Set(before);
      if (!after.delete(id)) after.add(id);
      return after;
    });
  const teamKpi = (row: ForecastTableRow) => (
    <button
      type="button"
      title={t('forecast.table.editKpi', { team: row.name })}
      onClick={(event) => {
        event.stopPropagation();
        onKpi(row.id);
      }}
      className={`${KPI} ${row.target === null ? 'text-accent' : ''}`}
    >
      {kpiCell(row) ?? t('forecast.table.setKpi')}
    </button>
  );
  const rmRows = (rows: readonly ForecastTableRow[], look: string) =>
    rows.map((row) => (
      <tr key={row.id} className={look && 'text-fg-2'}>
        <Row row={row} look={`font-normal ${look}`} />
      </tr>
    ));
  const [only] = table.teams;
  const headers = [
    t(whole ? 'forecast.table.name' : 'appointments.rm'),
    weekLabel(view.sunday),
    ...FORECAST_STAGES.map((stage) => t(`stage.${stage}`)),
    t('forecast.thisMonth'),
    t('forecast.achieved'),
    t('forecast.table.kpi'),
  ];
  return (
    <section aria-labelledby="forecast-table" className={CARD}>
      <div className={TOP}>
        <h2 id="forecast-table" className={HEADING}>
          {whole
            ? t('forecast.table.title')
            : t('forecast.table.titleTeam', { team: only?.name ?? '' })}
        </h2>
        <span className={META}>
          {t('forecast.table.meta', {
            range: dayRange(forecastWeek(today)),
            month: dayRange(forecastMonth(today)),
          })}
        </span>
        <span className="ml-auto text-xs text-fg-3">
          {whole
            ? t('forecast.table.hint')
            : t('forecast.table.hintTeam', { count: only?.rms.length ?? 0 })}
        </span>
      </div>
      <table aria-labelledby="forecast-table" className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th
                key={header}
                scope="col"
                className={`${HEAD} ${index ? 'text-right' : 'text-left'}`}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {whole
            ? table.teams.map((team) => {
                const look = teams.find((one) => one.id === team.id);
                const shown = open.has(team.id);
                return (
                  <Fragment key={team.id}>
                    {/* Under the pointer --text-3 is a step lighter, a "—" at 4.5:1 (`row-hover`). */}
                    <tr onClick={() => toggle(team.id)} className="row-hover cursor-pointer">
                      <Row row={team} kpi={teamKpi(team)}>
                        <button
                          type="button"
                          aria-expanded={shown}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(team.id);
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-control-sm text-left font-semibold ${FOCUS}`}
                        >
                          <Mark
                            of="next"
                            className={`size-3.5 flex-none text-fg-3 ${shown ? 'rotate-90' : ''}`}
                          />
                          {look && <TeamMark team={look} />}
                          {team.name}
                        </button>
                      </Row>
                    </tr>
                    {shown && rmRows(team.rms, 'pl-8.5')}
                  </Fragment>
                );
              })
            : rmRows(only?.rms ?? [], '')}
          <tr>
            <Row
              row={table.total}
              cells={TOTAL}
              kpi={
                !whole && only ? (
                  teamKpi(only)
                ) : view.kpi.kind === 'set' ? (
                  kpiCell(table.total)
                ) : view.kpi.kind !== 'rm' ? (
                  <span title={kpiMissingNote(view.kpi, today.month)}>
                    {t(`forecast.kpi.${view.kpi.kind}`)}
                  </span>
                ) : undefined
              }
            />
          </tr>
        </tbody>
      </table>
    </section>
  );
}

const text = { kind: 'text', sortable: false } as const;
/** A column of figures, the day and the hour too: of even digits (`tabular-nums`). */
const figures = { ...text, cellClass: () => 'tabular-nums' } as const;

/** The columns of the list of an RM; `named` tells apart two links of one name (DR6-184). */
const scheduleColumns = (
  named: (entry: DayEntry) => string | undefined,
): ReadonlyArray<DataTableColumn<DayEntry>> => [
  {
    ...figures,
    id: 'day',
    header: t('appointments.date'),
    value: ({ appointment }) => shortDay(appointment.date),
  },
  {
    ...figures,
    id: 'time',
    header: t('appointments.time'),
    value: ({ appointment }) => appointment.time ?? '',
  },
  {
    ...text,
    id: 'customer',
    header: t('appointments.customer'),
    value: (entry) => entry.name,
    cell: (entry) => (
      // "Mở": the row grows into the profile, which goes back here (VA7b).
      <a
        href={routeToHash({ screen: 'customer', id: entry.appointment.customerId })}
        data-open="row"
        aria-label={named(entry)}
        className={LINK}
      >
        <CustomerName name={entry.name} />
      </a>
    ),
  },
  {
    ...text,
    id: 'stage',
    header: t('customers.colStage'),
    value: (entry) => entry.stage,
    cell: (entry) => stageBadge(entry.stage),
  },
  {
    ...figures,
    id: 'caseSize',
    header: t('forecast.schedule.caseSize'),
    align: 'end',
    value: ({ appointment }) => money(appointment.expectedCaseSize ?? 0),
    cell: ({ appointment: { expectedCaseSize: size } }) =>
      size === null ? (
        <span className={`${BADGE} text-warn`}>{t('forecast.schedule.none')}</span>
      ) : (
        money(size)
      ),
  },
  {
    ...text,
    id: 'inForecast',
    header: t('forecast.schedule.inForecast'),
    value: inForecastNote,
    cellClass: () => 'text-fg-2',
  },
];

const entryName = (entry: DayEntry) => entry.name;

/** For an RM: its lịch trong Forecast to the end of the month, by day (mockup `rmTable`). */
function Schedule({ view }: { view: ForecastView }) {
  const today = useToday();
  const { customers } = useTables();
  const rows = useMemo(() => [...view.schedule], [view.schedule]);
  // Two lịch of one customer: their day and hour, then the code of a namesake (DR6-184).
  const tells = useMemo(() => {
    const codes = new Map(customers.map((customer) => [customer.id, customer.code]));
    return [
      ({ appointment }: DayEntry) => joinParts([shortDay(appointment.date), appointment.time]),
      ({ appointment }: DayEntry) => codes.get(appointment.customerId) ?? '',
    ];
  }, [customers]);
  const named = useApartLabels(rows, entryName, tells);
  const columns = useMemo(() => scheduleColumns(named), [named]);
  const title = t('forecast.schedule.title');
  return (
    <section aria-labelledby="forecast-table" className={CARD}>
      <div className={TOP}>
        <h2 id="forecast-table" className={HEADING}>
          {title}
        </h2>
        <span className={META}>
          {joinParts([
            dayRange(forecastMonth(today)),
            t('forecast.schedule.meta', { count: rows.length }),
          ])}
        </span>
        <span className="ml-auto text-xs text-fg-3">{t('forecast.schedule.hint')}</span>
      </div>
      <DataTable
        label={title}
        columns={columns}
        rows={rows}
        getRowId={(entry) => entry.appointment.id}
        moreLabels={tableMore('appointments')}
        // The week may run into the next month (F27, F28): lịch then, none to the end of this one.
        empty={<StateNote size="table" icon="calendar" title={t('forecast.schedule.empty')} />}
      />
    </section>
  );
}

/** Last on the screen: the bảng Team → RM, or for an RM the list of its lịch (`#views`). */
export function ForecastTable(props: Omit<TeamTableProps, 'table'>) {
  const { table } = props.view;
  return table ? <TeamTable {...props} table={table} /> : <Schedule view={props.view} />;
}
