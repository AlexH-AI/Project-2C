import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listTrash, type Database } from '@p2c/db';
import { appointmentCounts, formatDate, highlights, periodOf, todayPeriod } from '@p2c/domain';
import { Button, NavIcon, StateNote } from '@p2c/ui';
import { useQuery, useTables, useToday } from '../data/AppDataContext';
import { joinParts, t } from '../i18n';
import { askCommand } from '../shell/palette-commands';
import { routeToHash } from '../shell/routes';
import { teamRms } from '../shell/scope';
import { useScopeState } from '../shell/ScopeContext';
import { navigate } from '../shell/useRoute';
import { CARD_SKIN } from './classes';
import { samePeriodScope, type PeriodScope } from './period-scope';
import { ViewingBar } from './ViewingBar';
import { cumulativeView } from './overview/cumulative-view';
import { KPI_REPORT_TARGET } from './overview/highlight-links';
import { Highlights } from './overview/Highlights';
import { AppointmentsTile, KpiCard, LeadNumber } from './overview/OverviewTiles';
import { StageBlock } from './overview/StageBlock';
import { TeamCompare } from './overview/TeamCompare';
import { Boundary } from './team/Boundary';
import {
  isBlankData,
  kpiTiles,
  overviewViewing,
  periodFlag,
  periodLongName,
} from './overview/overview-view';
import { stageBlock } from './overview/stage-view';
import { teamCompare } from './overview/team-compare-view';
import { openReportAt } from './reports/reports-view';

const TEAM = routeToHash({ screen: 'team' });

/**
 * Tổng quan (mockup tong-quan.html, G3 đợt c): the lead number, Doanh số, beside Điểm nhấn; the
 * six tiles of `#tiles`; appointments beside customers by stage; So sánh team last, the RM of the
 * team at the scope of one. Under the lead number the cumulative line of its days. All for the
 * period of its pill and the scope picked, everyone, a team or an RM; it opens on the current
 * month. A tile opens Báo cáo at the period viewed, a sentence of Điểm nhấn the screen it points
 * to; the scope picked is shared. "+ Lịch hẹn" books on Lịch hẹn, as the command bar does. A
 * screen that fails to draw says so in its own words (mockup `#states`, "Lỗi đọc dữ liệu: cả
 * màn"), in place of the note of the shell; **Thử lại** draws it again, and so does another scope
 * picked, as the shell does for the other screens.
 */
export function Overview() {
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
          title={t('overview.error.title')}
          next={t('screen.error.help')}
          action={<Button onClick={retry}>{t('jobs.retry')}</Button>}
          detail={{ label: t('storage.technicalDetail'), text: String(error) }}
        />
      )}
    >
      <OverviewBody />
    </Boundary>
  );
}

/**
 * How many times the period or the scope viewed changed since the screen opened, 0 as it opens:
 * the cumulative line fades in for each (mockup chuyen-dong.html `#where`, "Đổi góc nhìn, đổi
 * kỳ"), not as the screen opens nor for a write.
 */
function useChanges(viewed: PeriodScope): number {
  const [seen, setSeen] = useState({ viewed, changes: 0 });
  if (samePeriodScope(seen.viewed, viewed)) return seen.changes;
  const changed = { viewed, changes: seen.changes + 1 };
  setSeen(changed);
  return changed.changes;
}

function OverviewBody() {
  const today = useToday();
  const { picked, showAll } = useScopeState();
  const data = useTables();
  const [period, setPeriod] = useState(() => periodOf('month', today));
  // "Về kỳ đang chạy" and "Xem Toàn bộ" go with their press: the focus, left on nothing, is
  // handed to the heading of the lead number, which says the period and scope now shown.
  const leadHeading = useRef<HTMLHeadingElement>(null);
  const [handed, setHanded] = useState(0);
  useEffect(() => {
    if (handed > 0) leadHeading.current?.focus();
  }, [handed]);
  const thenLead = (act: () => void) => () => {
    act();
    setHanded((count) => count + 1);
  };

  const viewing = overviewViewing({ period, scope: picked }, today, data.people, data.teams);
  const changes = useChanges({ period, scope: picked });
  const counts = useMemo(
    () => appointmentCounts(data.appointments, period, picked, data.people, today),
    [data, period, picked, today],
  );
  const stages = useMemo(
    () => stageBlock(data, period, picked, today),
    [data, period, picked, today],
  );
  const compare = useMemo(
    () => teamCompare(data, period, today, picked),
    [data, period, picked, today],
  );
  const lines = useMemo(
    () => cumulativeView(data, period, picked, today),
    [data, period, picked, today],
  );
  const [lead, ...tiles] = useMemo(
    () => kpiTiles(data, period, picked, today),
    [data, period, picked, today],
  );
  const blank = useQuery(
    useCallback((db: Database) => isBlankData(data, () => listTrash(db).length), [data]),
  );
  const notes = useMemo(
    () => highlights({ ...data, targets: data.teamTargets }, period, picked, today),
    [data, period, picked, today],
  );
  const bar = (
    <ViewingBar
      period={period}
      onPeriod={setPeriod}
      today={today}
      viewing={viewing}
      actions={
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
  );

  // Blank data, as the setup's "Trắng" opens it (`isBlankData`): the screen shows the way to
  // the first thing to do (mockup ngon-ngu-tien-te.html `#states`), "Tạo team đầu tiên"
  // opening Team mới.
  if (blank) {
    return (
      <section className={CARD_SKIN}>
        <StateNote
          size="screen"
          icon="people"
          heading={2}
          title={t('overview.empty.title')}
          next={t('overview.empty.next')}
          action={
            <>
              <Button
                variant="primary"
                onClick={() => {
                  navigate(TEAM);
                  askCommand('team');
                }}
              >
                <NavIcon name="plus" className="size-4" />
                {t('overview.empty.team')}
              </Button>
              <Button variant="quiet" onClick={() => navigate(routeToHash({ screen: 'settings' }))}>
                {t('overview.empty.demo')}
              </Button>
            </>
          }
        />
      </section>
    );
  }

  // A team with no RM has nothing to count: the screen gives way to saying so (mockup `#states`).
  if (picked.kind === 'team' && teamRms(data.people, picked.teamId).length === 0) {
    return (
      <>
        {bar}
        <section className={CARD_SKIN}>
          <StateNote
            size="screen"
            icon="people"
            heading={2}
            title={t('overview.noRm', { team: viewing.scope })}
            next={t('overview.noRmNext')}
            action={
              <>
                <Button onClick={() => navigate(TEAM)}>
                  <NavIcon name="team" className="size-4" />
                  {t('screen.team')}
                </Button>
                <Button variant="quiet" onClick={thenLead(showAll)}>
                  {t('overview.noRm.all')}
                </Button>
              </>
            }
          />
        </section>
      </>
    );
  }

  return (
    <>
      {bar}
      {/* Side by side from 1 280 px (mockup @container 1240), stacked under it. */}
      <div className="grid grid-cols-12 gap-4 *:col-span-12 xl:*:first:col-span-8 xl:*:last:col-span-4">
        <LeadNumber
          heading={leadHeading}
          tile={lead}
          title={joinParts([lead.label, viewing.scope, periodLongName(period)])}
          flag={periodFlag(period, today)}
          lines={lines}
          period={period}
          changes={changes}
          notStarted={
            <StateNote
              size="card"
              icon="calendar"
              title={t('overview.stages.notStarted')}
              next={t('overview.lead.notStartedNext', {
                period: periodLongName(period),
                date: formatDate(period.start),
              })}
              action={
                <Button size="sm" onClick={thenLead(() => setPeriod(todayPeriod(period, today)))}>
                  {t('overview.lead.toRunning')}
                </Button>
              }
            />
          }
        />
        <Highlights list={notes} view={{ period, teams: data.teams, people: data.people }} />
      </div>
      <section
        aria-label={t('overview.kpis')}
        className="grid grid-cols-6 gap-4 max-xl:grid-cols-3 max-xl:gap-3"
      >
        {/* A heading of their own, read only: in the list of headings the six KPI stand under it,
            not under the block before them (DR6-187). */}
        <h2 className="sr-only">{t('overview.kpis')}</h2>
        {tiles.map((tile) => (
          <KpiCard
            key={tile.key}
            tile={tile}
            onOpen={() => openReportAt(period, KPI_REPORT_TARGET[tile.key])}
          />
        ))}
      </section>
      <div className="grid grid-cols-12 gap-4 *:first:col-span-4 *:last:col-span-8 max-xl:*:first:col-span-5 max-xl:*:last:col-span-7">
        <AppointmentsTile counts={counts} kind={period.kind} />
        <StageBlock block={stages} />
      </div>
      {compare && <TeamCompare view={compare} mtd={viewing.mtd} />}
    </>
  );
}
