import { formatNumber, type AppointmentCounts, type Period, type PeriodKind } from '@p2c/domain';
import { Count } from '@p2c/ui';
import type { ReactNode, Ref } from 'react';
import { t } from '../../i18n';
import { isPlainPress, routeToHash } from '../../shell/routes';
import { APPOINTMENT_GROUPS } from '../appointments/appointments-view';
import { CARD_SKIN, FOCUS, ROOMY } from '../classes';
import { KpiFigure } from '../KpiFigure';
import { CumulativeKey, CumulativeLine } from './CumulativeLine';
import type { CumulativeView } from './cumulative-view';
import { KPI_STEP, kpiText, strongParts, type KpiTile } from './overview-view';

const TILE = `${CARD_SKIN} flex flex-col gap-2 ${ROOMY}`;
const LABEL = 'text-sm text-fg-2';
const VALUE = 'text-2xl leading-tight font-semibold tabular-nums';
const UNIT = 'text-md font-medium text-fg-3';
const FOOT = 'text-xs text-fg-3 tabular-nums';
/** The colour of a change: the better, the worse, none. Bản tin writes its changes so too. */
export const CHANGE_TONE = { good: 'text-ok', bad: 'text-danger', same: 'text-fg-2' } as const;
/**
 * A change in a small pill (mockup `.delta`), the lead number's and those of Bản tin: its fill is
 * its own colour mixed into --bg-0 (`label-fill`), which reads 4.5:1 where a tint let through to
 * the card does not.
 */
export const CHANGE_PILL =
  'label-fill inline-flex h-5.5 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap win:rounded-chip';

/** `text`, its pieces `strong` bold (`strongParts`): the lead number, the sentences of Bản tin. */
export function Strong({
  text,
  strong,
  className = 'font-semibold text-fg',
}: {
  text: string;
  strong: readonly string[];
  className?: string;
}) {
  return strongParts(text, strong).map((part, index) =>
    part.strong ? (
      <b key={index} className={className}>
        {part.text}
      </b>
    ) : (
      part.text
    ),
  );
}
/**
 * The link of a tile covers the whole of it (out of the flow, over the card, which is `relative`),
 * so a press anywhere on the tile opens it, and it takes no room of its own there (review of PR 1473); its focus
 * ring goes round the tile.
 */
const OPEN = 'absolute inset-0 rounded-card focus-visible:outline-2 focus-visible:outline-accent';
const GO = 'absolute top-4.5 right-5 text-md text-fg-3';
const REPORTS = routeToHash({ screen: 'reports' });

/**
 * "Lịch hẹn": met of all, a bar of the four groups and their counts (mockup overview.html 1a). The
 * number met runs to a new value ("Đếm", VA7b); the bar, a share of four, and the counts change at once.
 */
export function AppointmentsTile({
  counts,
  kind,
}: {
  counts: AppointmentCounts;
  kind: PeriodKind;
}) {
  const label = t(`overview.appointments.${kind}`);
  return (
    <section aria-label={label} className={TILE}>
      <h2 className={`m-0 font-normal ${LABEL}`}>{label}</h2>
      <p className={`m-0 ${VALUE}`}>
        <Count value={counts.met} step="whole" write={formatNumber} />{' '}
        <small className={UNIT}>{t('overview.ofTotal', { total: counts.total })}</small>
      </p>
      <p className={`m-0 -mt-1.5 ${FOOT}`}>{t('overview.appointments.foot')}</p>
      {counts.total === 0 ? (
        // An empty bar says so (mockup 1e), as the months of the Lịch hẹn year grid do.
        <p className="m-0 grid h-5 place-items-center rounded-control-sm bg-surface-3 text-xs font-medium text-fg-3">
          {t('appointments.monthEmpty')}
        </p>
      ) : (
        <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-surface-3">
          {APPOINTMENT_GROUPS.map(
            (group) =>
              counts[group.key] > 0 && (
                <span key={group.key} className={group.fill} style={{ flex: counts[group.key] }} />
              ),
          )}
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm tabular-nums">
        {APPOINTMENT_GROUPS.map((group) => (
          <li key={group.key} className="flex items-center gap-2 text-fg-2">
            <i aria-hidden="true" className={`inline-block size-2 rounded-full ${group.dot}`} />
            {t(group.label)}
            <b className="ml-auto font-semibold text-fg">{formatNumber(counts[group.key])}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The change against the period before, green for the better and red for the worse, or why none. */
function Change({ tile, className, pill }: { tile: KpiTile; className: string; pill?: boolean }) {
  const tone = tile.delta?.tone ?? 'same';
  return (
    <p className={`m-0 ${className}`}>
      {tile.delta && pill && (
        <span className={`${CHANGE_PILL} mr-2 ${CHANGE_TONE[tone]}`}>{tile.delta.text}</span>
      )}
      {tile.delta && !pill && <span className={CHANGE_TONE[tone]}>{tile.delta.text} </span>}
      {tile.note}
    </p>
  );
}

/**
 * The lead number (mockup tong-quan.html `#hero`): Doanh số of the scope and period named in
 * `title`, the largest number of the screen, red below 0; `flag` says where the period stands
 * (MTD, kỳ đã qua…). Under it "FYP phát hành − FYP hủy", its two amounts bold, then its change
 * against the period before, a pill. Before the period starts it is "—" over `notStarted`. Under
 * them the cumulative line of its days (`lines`), its key at the far end of the numbers; a day,
 * one point, says it has no line. `heading` takes the focus when a button of the screen went with
 * its press.
 */
export function LeadNumber({
  tile,
  title,
  flag,
  notStarted,
  heading,
  lines,
  period,
}: {
  tile: KpiTile;
  title: string;
  flag: string;
  notStarted: ReactNode;
  heading: Ref<HTMLHeadingElement>;
  lines: CumulativeView | null;
  period: Period;
}) {
  const look = tile.amount === null ? 'text-fg-3' : tile.negative ? 'text-danger' : 'text-accent';
  return (
    <section aria-label={tile.label} className={`${CARD_SKIN} flex flex-col px-5.5 py-5`}>
      <div className="flex items-start gap-4">
        <div className="min-w-0">
          <LeadFigures tile={tile} title={title} flag={flag} heading={heading} look={look} />
        </div>
        {lines && <CumulativeKey view={lines} />}
      </div>
      {tile.amount === null && notStarted}
      {lines && <CumulativeLine view={lines} period={period} />}
      {tile.amount !== null && !lines && (
        <p className="m-0 mt-3 text-sm text-fg-3">{t('overview.cumulative.day')}</p>
      )}
    </section>
  );
}

function LeadFigures({
  tile,
  title,
  flag,
  heading,
  look,
}: {
  tile: KpiTile;
  title: string;
  flag: string;
  heading: Ref<HTMLHeadingElement>;
  look: string;
}) {
  return (
    <>
      <h2
        ref={heading}
        tabIndex={-1}
        className={`m-0 rounded-control-sm text-sm font-control wrap-anywhere text-fg-2 ${FOCUS}`}
      >
        {title} <span className="label-fill rounded-chip px-2 text-xs font-normal">{flag}</span>
      </h2>
      <p className={`lead-number m-0 mt-1 tabular-nums ${look}`}>
        <Count
          value={tile.amount}
          step={KPI_STEP[tile.kind]}
          write={(amount) => {
            const { value, unit, unitSpaced } = kpiText(tile.kind, amount);
            return (
              <>
                {value}
                {unit && <small className="text-fg-2">{unitSpaced ? ` ${unit}` : unit}</small>}
              </>
            );
          }}
        />
      </p>
      {tile.formula && (
        <p className="m-0 mt-2 text-md text-fg-2 tabular-nums">
          <Strong text={tile.formula} strong={tile.strong ?? []} />
        </p>
      )}
      {tile.amount !== null && (
        <Change tile={tile} className="mt-2.5 text-sm text-fg-2 tabular-nums" pill />
      )}
    </>
  );
}

/**
 * One KPI (mockup tong-quan.html `#tiles`, `#states`): under its number how it is worked out or
 * what it counts, then its change against the previous window, or why there is none. The number
 * and how it is worked out are `KpiFigure`, as on the page of an RM; the line of the change under
 * them changes at once. The whole tile opens Báo cáo at the period, scope, table and column of
 * that metric (`onOpen` keeps the period and target; the scope is shared).
 */
export function KpiCard({ tile, onOpen }: { tile: KpiTile; onOpen: () => void }) {
  return (
    <section aria-label={tile.label} className={TILE}>
      <KpiFigure figure={tile} />
      <Change tile={tile} className={FOOT} />
      <a
        href={REPORTS}
        onClick={(event) => {
          // Only a plain press goes to Báo cáo here: the period must not wait for a later visit.
          if (isPlainPress(event)) onOpen();
        }}
        aria-label={t('overview.kpiOpen', { label: tile.label })}
        className={OPEN}
      >
        <span aria-hidden="true" className={GO}>
          {t('sep.arrow')}
        </span>
      </a>
    </section>
  );
}
