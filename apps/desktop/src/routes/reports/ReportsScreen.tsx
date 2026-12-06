import { useEffect, useMemo, useState } from 'react';
import { periodOf, type Period } from '@p2c/domain';
import { Button, Segmented, StateNote } from '@p2c/ui';
import { useDatabase, useTables, useToday } from '../../data/AppDataContext';
import { t } from '../../i18n';
import { useCommand } from '../../shell/palette-commands';
import { useScopeState } from '../../shell/ScopeContext';
import { useToast } from '../../shell/Toasts';
import { HEADING, PANEL } from '../classes';
import { ViewingBar } from '../ViewingBar';
import { viewingText } from '../overview/overview-view';
import { Boundary } from '../team/Boundary';
import { BriefPages } from './BriefPages';
import { briefPageCount } from './brief-view';
import { ExportNoticeLine, useReportExport } from './ReportExport';
import { ReportTable, type ReportLead } from './ReportTable';
import {
  reportOpened,
  reportPeriod,
  reportRows,
  summaryMeta,
  type ReportRow,
  type ReportRows,
} from './reports-view';

type TableKey = 'byTeam' | 'byRm' | 'byMark';
/** The two faces of the screen (mockup bao-cao.html, G3 đợt e điểm 1, "A · Công tắc"). */
type Face = 'brief' | 'ledger';
/** The face turned to has risen by then, as the parts of a screen opened (`RISE_MS` of the shell). */
const RISE_MS = 1_000;

/**
 * Báo cáo (mockup bao-cao.html, G3 đợt e): a switch between Bản tin, which it opens on (`BriefPages`),
 * and Sổ số; for the period of its pill and the scope picked, the current month at first. Sổ số is,
 * until E3a, the screen of spec Phase 4 §4.4: Tổng hợp always, and one of Theo team / Theo RM / Theo
 * mốc under it, a table that would repeat Tổng hợp left out. Another period or scope keeps the face.
 * Xuất Excel exports the period and scope on screen, from either face. A tile of Tổng quan opens it
 * at the period of Tổng quan (`openReportAt`); the scope is the one picked, shared by both screens.
 * A screen that fails to draw says so in its own words (mockup `#states`), with **Thử lại**.
 */
export function ReportsScreen() {
  return (
    <Boundary
      fallback={(error, retry) => (
        <StateNote
          size="screen"
          tone="error"
          icon="alert"
          heading={2}
          title={t('reports.error.title')}
          next={t('screen.error.help')}
          action={<Button onClick={retry}>{t('jobs.retry')}</Button>}
          detail={{ label: t('storage.technicalDetail'), text: String(error) }}
        />
      )}
    >
      <ReportsBody />
    </Boundary>
  );
}

function ReportsBody() {
  const today = useToday();
  const { picked } = useScopeState();
  const data = useTables();
  const [period, setPeriod] = useState(() => reportPeriod(today));
  // Once drawn: the period a tile asked for is not the one of the next visit.
  useEffect(() => reportOpened(), []);
  const selection = useMemo(() => ({ period, scope: picked }), [period, picked]);
  const [chosenTable, setTable] = useState<TableKey>('byTeam');
  // Always Bản tin at first; E3b opens a face of its own here (`openReportAt`).
  const [face, setFace] = useState<Face>('brief');
  // Bản tin is drawn up as it opens, and again on a new day, which draws its pages anew: the hour
  // of its letterhead (mockup `#brief`, "Giờ lập"). `today` keeps its object all the day.
  const db = useDatabase();
  const [made, setMade] = useState(() => ({ day: today, at: db.clockNow() }));
  if (made.day !== today) setMade({ day: today, at: db.clockNow() });
  const [switched, setSwitched] = useState(false);
  const turn = (next: Face) => {
    if (next === face) return;
    setFace(next);
    setSwitched(true);
    if (next === 'brief') setMade({ day: today, at: db.clockNow() });
  };
  // The rise is taken off once over, under reduced motion too, where no animation ends.
  useEffect(() => {
    if (!switched) return;
    const settled = setTimeout(() => setSwitched(false), RISE_MS);
    return () => clearTimeout(settled);
  }, [switched, face]);
  const exporter = useReportExport(selection);
  const toast = useToast();

  const viewingAt = (at: Period) =>
    viewingText({ period: at, scope: picked }, today, data.people, data.teams);
  const viewing = viewingAt(period);
  // The tables of Sổ số, only on that face: Bản tin counts its own (`ledgerRows`).
  const rows = useMemo(
    () => (face === 'ledger' ? reportRows(data, period, picked, today) : null),
    [face, data, period, picked, today],
  );
  const tables = (['byTeam', 'byRm', 'byMark'] as const).filter((key) => rows?.[key]);
  // Theo mốc is always there, so the list is never empty.
  const shown = tables.includes(chosenTable) ? chosenTable : (tables[0] ?? 'byMark');
  const summary = t('reports.summary');
  const exportAt = (at: Period, atRows: ReportRows) => {
    if (!exporter.busy)
      void exporter.run({ rows: atRows, period: at, viewing: viewingAt(at), today });
  };
  // "Xuất Excel Báo cáo tháng này" of the command bar: the month of today on screen, and its file.
  // While an export runs, it says so and changes nothing (review of PR 1491).
  useCommand('export', () => {
    if (exporter.busy) return toast.show({ text: t('jobs.busy.export'), tone: 'info' });
    const month = periodOf('month', today);
    setPeriod(month);
    exportAt(month, reportRows(data, month, picked, today));
  });
  const table = rows && tableOf(rows, shown);

  return (
    <>
      {/* Xuất Excel, the main button of the screen, is on the toolbar (app-shell.html #toolbar). */}
      <ViewingBar
        period={period}
        onPeriod={setPeriod}
        today={today}
        viewing={viewing}
        actions={
          // Off by `aria-disabled` while it writes, which keeps the focus on it (DR6-186).
          <Button
            variant="primary"
            aria-disabled={exporter.busy || undefined}
            onClick={() => exportAt(period, rows ?? reportRows(data, period, picked, today))}
          >
            {exporter.busy ? t('reports.exporting') : t('reports.export')}
          </Button>
        }
      />
      {exporter.notice && <ExportNoticeLine notice={exporter.notice} />}
      <div data-part className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Segmented
          label={t('reports.face')}
          options={(['brief', 'ledger'] as const).map((key) => ({
            value: key,
            label: t(`reports.face.${key}`),
          }))}
          value={face}
          onChange={turn}
        />
        {face === 'brief' && (
          <span className="text-sm text-fg-2">
            {t('reports.face.briefNote', { count: briefPageCount(period, picked, today) })}
          </span>
        )}
      </div>
      {/* The face turned to rises once (chuyen-dong.html `#where`: "nội dung: Hiện một nhịp"); a
          period or scope picked changes it at once. */}
      <div key={face} data-rise={switched ? '' : undefined} className="flex flex-col gap-4">
        {face === 'brief' || !rows || !table ? (
          <BriefPages data={data} period={period} scope={picked} today={today} madeAt={made.at} />
        ) : (
          <>
            <section aria-label={summary} className={PANEL}>
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className={HEADING}>{summary}</h2>
                {/* A long team or RM name breaks on its line rather than push the page (DR6-170). */}
                <span className="min-w-0 text-xs wrap-anywhere text-fg-3">
                  {summaryMeta(picked, data.people, data.teams)}
                </span>
              </div>
              <ReportTable label={summary} lead="scope" rows={[rows.summary]} />
            </section>
            <section aria-label={t(`reports.${shown}`)} className={PANEL}>
              {/* A heading of its own, read only: the list of headings has the table shown, not
            "Tổng hợp" alone (DR6-187). */}
              <h2 className="sr-only">{t(`reports.${shown}`)}</h2>
              <div className="flex flex-wrap items-center gap-2.5">
                <Segmented
                  label={t('reports.tables')}
                  options={tables.map((key) => ({ value: key, label: t(`reports.${key}`) }))}
                  value={shown}
                  onChange={setTable}
                />
                <span className="text-xs text-fg-3">{table.meta}</span>
              </div>
              <ReportTable
                label={t(`reports.${shown}`)}
                lead={table.lead}
                rows={table.rows}
                total={table.total}
              />
            </section>
          </>
        )}
      </div>
    </>
  );
}

interface ShownTable {
  readonly lead: ReportLead;
  readonly rows: readonly ReportRow[];
  readonly total?: ReportRow;
  readonly meta: string;
}

function tableOf(rows: ReportRows, shown: TableKey): ShownTable {
  if (shown === 'byMark') {
    const marks = rows.byMark;
    return { lead: 'mark', rows: marks, meta: t('reports.byMarkMeta', { count: marks.length }) };
  }
  // Only a table the scope has is ever shown.
  const table = rows[shown]!;
  return shown === 'byTeam'
    ? { lead: 'team', ...table, meta: t('reports.byTeamMeta', { teams: table.rows.length }) }
    : { lead: 'rm', ...table, meta: t('reports.byRmMeta', { rm: table.rows.length }) };
}
