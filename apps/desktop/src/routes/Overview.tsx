import { useMemo, useState } from 'react';
import { appointmentCounts, formatDate, highlights, periodOf, todayPeriod } from '@p2c/domain';
import { Button, StateNote } from '@p2c/ui';
import { useTables, useToday } from '../data/AppDataContext';
import { joinParts, t } from '../i18n';
import { askCommand } from '../shell/palette-commands';
import { routeToHash } from '../shell/routes';
import { teamRms } from '../shell/scope';
import { useScopeState } from '../shell/ScopeContext';
import { navigate } from '../shell/useRoute';
import { CARD_SKIN } from './classes';
import { FilterBar } from './FilterBar';
import { Highlights } from './overview/Highlights';
import { AppointmentsTile, KpiCard, LeadNumber } from './overview/OverviewTiles';
import { StageBlock } from './overview/StageBlock';
import { TeamCompare } from './overview/TeamCompare';
import { kpiTiles, overviewViewing, periodFlag, periodLongName } from './overview/overview-view';
import { stageBlock } from './overview/stage-view';
import { teamCompare } from './overview/team-compare-view';
import { openReportAt } from './reports/reports-view';

const TEAM = routeToHash({ screen: 'team' });

/**
 * Tổng quan (mockup tong-quan.html, G3 đợt c): the lead number, Doanh số, beside Điểm nhấn; the
 * six tiles of `#tiles`; appointments beside customers by stage; So sánh team last. All for the
 * period of its pill and the scope picked, everyone, a team or an RM; it opens on the current
 * month. A tile opens Báo cáo at the period viewed, a sentence of Điểm nhấn the screen it points
 * to; the scope picked is shared. "+ Lịch hẹn" books on Lịch hẹn, as the command bar does.
 */
export function Overview() {
  const today = useToday();
  const { picked, showAll } = useScopeState();
  const data = useTables();
  const [period, setPeriod] = useState(() => periodOf('month', today));

  const viewing = overviewViewing({ period, scope: picked }, today, data.people, data.teams);
  const counts = useMemo(
    () => appointmentCounts(data.appointments, period, picked, data.people, today),
    [data, period, picked, today],
  );
  const stages = useMemo(
    () => stageBlock(data, period, picked, today),
    [data, period, picked, today],
  );
  const compare = useMemo(
    () => (picked.kind === 'rm' ? null : teamCompare(data, period, today)),
    [data, period, picked.kind, today],
  );
  const [lead, ...tiles] = useMemo(
    () => kpiTiles(data, period, picked, today),
    [data, period, picked, today],
  );
  const notes = useMemo(
    () => highlights({ ...data, targets: data.teamTargets }, period, picked, today),
    [data, period, picked, today],
  );
  const bar = (
    <FilterBar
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
                <Button onClick={() => navigate(TEAM)}>{t('screen.team')}</Button>
                <Button variant="quiet" onClick={showAll}>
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
          tile={lead}
          title={joinParts([lead.label, viewing.scope, periodLongName(period)])}
          flag={periodFlag(period, today)}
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
                <Button size="sm" onClick={() => setPeriod(todayPeriod(period, today))}>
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
          <KpiCard key={tile.key} tile={tile} onOpen={() => openReportAt(period)} />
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
