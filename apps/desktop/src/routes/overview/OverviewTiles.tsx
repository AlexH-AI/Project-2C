import { formatNumber, type AppointmentCounts, type Period, type PeriodKind } from '@p2c/domain';
import { Count } from '@p2c/ui';
import type { ReactNode, Ref } from 'react';
import { t } from '../../i18n';
import { isPlainPress, routeToHash } from '../../shell/routes';
import { APPOINTMENT_GROUPS } from '../appointments/appointments-view';
import { CARD_SKIN, CHANGE_PILL, FLAG, FOCUS, PANEL, ROOMY } from '../classes';
import { KpiFigure } from '../KpiFigure';
import { CumulativeKey, CumulativeLine } from './CumulativeLine';
import type { CumulativeView } from './cumulative-view';
import { KPI_STEP, kpiText, strongParts, type KpiTile } from './overview-view';

const TILE = `${CARD_SKIN} flex flex-col gap-2 ${ROOMY}`;
const VALUE = 'text-2xl leading-tight font-semibold tabular-nums';
const UNIT = 'text-lg font-medium text-fg-2';
const FOOT = 'text-xs text-fg-3 tabular-nums';
/**
 * The head of a block of Tổng quan as the mockup draws a card's (tong-quan.html `#blocks`,
 * ui2.css `.card-head`): its title in the colour of text, bold, then what it is of, small and grey.
 */
export const BLOCK_HEAD = 'flex flex-wrap items-baseline gap-x-2.5';
export const BLOCK_TITLE = 'm-0 text-md font-semibold text-fg';
export const BLOCK_NOTE = 'text-sm text-fg-3 tabular-nums';
/** The colour of a change: the better, the worse, none. Bản tin writes its changes so too. */
export const CHANGE_TONE = { good: 'text-ok', bad: 'text-danger', same: 'text-fg-2' } as const;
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
 * "Lịch hẹn" (mockup tong-quan.html `#blocks`): its title, the span of the period beside it; met of
 * all, a bar of the four groups in parts apart, and their counts, each by a square of its colour.
 * The number met runs to a new value ("Đếm", VA7b); the bar, a share of four, and the counts change
 * at once. With no appointment the bar stays, empty, and says so under it.
 */
export function AppointmentsTile({
  counts,
  kind,
}: {
  counts: AppointmentCounts;
  kind: PeriodKind;
}) {
  const span = t(`overview.appointments.${kind}`);
  return (
    <section aria-label={t('overview.appointments.label', { period: span })} className={PANEL}>
      <div className={BLOCK_HEAD}>
        <h2 className={BLOCK_TITLE}>{t('overview.appointments.title')}</h2>
        <span className={BLOCK_NOTE}>{span}</span>
      </div>
      <p className={`m-0 ${VALUE}`}>
        <Count value={counts.met} step="whole" write={formatNumber} />{' '}
        <small className={UNIT}>{t('overview.ofTotal', { total: counts.total })}</small>
      </p>
      <p className="m-0 -mt-2.5 text-sm text-fg-3">{t('overview.appointments.foot')}</p>
      <div aria-hidden="true" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-fill-2">
        {APPOINTMENT_GROUPS.map(
          (group) =>
            counts[group.key] > 0 && (
              <span
                key={group.key}
                className={`min-w-0.75 ${group.fill}`}
                style={{ flex: counts[group.key] }}
              />
            ),
        )}
      </div>
      {counts.total === 0 && (
        <p className="m-0 -mt-1.5 text-sm text-fg-3">{t('appointments.monthEmpty')}</p>
      )}
      <ul className="m-0 flex list-none flex-col gap-1.75 p-0 text-sm tabular-nums">
        {APPOINTMENT_GROUPS.map((group) => (
          <li key={group.key} className="flex items-center gap-2 text-fg-2">
            <i aria-hidden="true" className={`inline-block size-2 flex-none ${group.fill}`} />
            {t(group.label)}
            <b className="ml-auto font-semibold text-fg">{formatNumber(counts[group.key])}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The change against the period before in its pill (mockup `.delta`), green for the better and red
 * for the worse, then what it is compared with, or why there is none. A space after the pill keeps
 * the two apart in the words of the line, copied or read aloud.
 */
function Change({ tile, className }: { tile: KpiTile; className: string }) {
  return (
    <p className={`m-0 ${className}`}>
      {tile.delta && (
        <>
          <span className={`${CHANGE_PILL} mr-1 ${CHANGE_TONE[tile.delta.tone]}`}>
            {tile.delta.text}
          </span>{' '}
        </>
      )}
      {tile.note}
    </p>
  );
}

/**
 * The lead number (mockup tong-quan.html `#hero`): Doanh số of the scope and period named in
 * `title`, the largest number of the screen, red below 0; `flag` says where the period stands
 * (MTD, kỳ đã qua…). Under it "FYP phát hành − FYP hủy", its two amounts bold, then its change
 * against the period before, a pill. Before the period starts it is "—" over `notStarted`. Under
 * them the cumulative line of its days (`lines`), its key at the far end of the numbers; a period
 * of one day, one point, says it has no line; the line fades in for each of the `changes` of period
 * or scope. `heading` takes the focus when a button of the screen went with its press.
 */
export function LeadNumber({
  tile,
  title,
  flag,
  notStarted,
  heading,
  lines,
  period,
  changes,
}: {
  tile: KpiTile;
  title: string;
  flag: string;
  notStarted: ReactNode;
  heading: Ref<HTMLHeadingElement>;
  lines: CumulativeView | null;
  period: Period;
  changes: number;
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
      {lines && <CumulativeLine view={lines} period={period} changes={changes} />}
      {tile.amount !== null && !lines && (
        <p className="m-0 mt-3 text-sm text-fg-3">
          {t(period.kind === 'day' ? 'overview.cumulative.day' : 'overview.cumulative.oneDay')}
        </p>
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
        {title} <span className={FLAG}>{flag}</span>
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
        <Change tile={tile} className="mt-2.5 text-sm text-fg-2 tabular-nums" />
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
