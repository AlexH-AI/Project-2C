import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { periodOf, type Period, type Scope } from '@p2c/domain';
import { Button, Segmented, StateNote } from '@p2c/ui';
import { useDatabase, useTables, useToday } from '../../data/AppDataContext';
import { t } from '../../i18n';
import { useCommand } from '../../shell/palette-commands';
import { useScopeState } from '../../shell/ScopeContext';
import { useToast } from '../../shell/Toasts';
import { ViewingBar } from '../ViewingBar';
import { viewingText } from '../overview/overview-view';
import { Boundary } from '../team/Boundary';
import { BriefPages } from './BriefPages';
import { briefPageCount } from './brief-view';
import { initialLedgerState, type LedgerState } from './ledger-view';
import { LedgerView } from './LedgerView';
import { printBrief } from './print-brief';
import { ExportNoticeLine, useReportExport } from './ReportExport';
import { reportOpened, reportOpening, reportRows } from './reports-view';

/** The two faces of the screen (mockup bao-cao.html, G3 đợt e điểm 1, "A · Công tắc"). */
type Face = 'brief' | 'ledger';
/** The face turned to has risen by then, as the parts of a screen opened (`RISE_MS` of the shell). */
const RISE_MS = 1_000;

const scopeKey = (scope: Scope): string =>
  scope.kind === 'all'
    ? 'all'
    : `${scope.kind}:${scope.kind === 'team' ? scope.teamId : scope.rmId}`;

/**
 * Báo cáo (mockup bao-cao.html, G3 đợt e): a switch between Bản tin, which it opens on (`BriefPages`),
 * and Sổ số (`LedgerView`: four headline numbers and five tables); for the period of its pill and
 * the scope picked, the current month at first. Another period or scope keeps the face. Xuất Excel
 * exports the period and scope on screen, from either face. A tile of Tổng quan opens it at the
 * period of Tổng quan (`openReportAt`); the scope is the one picked, shared by both screens.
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
  const { picked, showAll } = useScopeState();
  const data = useTables();
  const [opening] = useState(() => reportOpening(today));
  const needsAll = opening.target.face === 'ledger' && opening.target.scope === 'all';
  const [period, setPeriod] = useState(opening.period);
  // Once drawn: the period and target Tổng quan asked for are not those of the next visit.
  useEffect(() => reportOpened(), []);
  // Luật 6 opened from a Team scope widens to Toàn bộ so every team is listed (`#arrive`).
  useLayoutEffect(() => {
    if (needsAll) showAll();
  }, [needsAll, showAll]);
  const selection = useMemo(() => ({ period, scope: picked }), [period, picked]);
  const [ledger, setLedger] = useState<LedgerState>(() =>
    opening.target.face === 'ledger'
      ? { ...initialLedgerState(), table: opening.target.table, column: opening.target.column }
      : initialLedgerState(),
  );
  const [face, setFace] = useState<Face>(opening.target.face === 'ledger' ? 'ledger' : 'brief');
  const [paperLight, setPaperLight] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [anchor, setAnchor] = useState<'monthTarget' | undefined>(
    opening.target.face === 'bulletin' ? opening.target.anchor : undefined,
  );
  // Clear arrival highlights when the user changes scope (not on the initial `showAll` of luật 6).
  const currentScope = scopeKey(picked);
  const prevScope = useRef(currentScope);
  const expectingAll = useRef(needsAll && picked.kind !== 'all');
  useEffect(() => {
    if (prevScope.current === currentScope) return;
    prevScope.current = currentScope;
    if (expectingAll.current && picked.kind === 'all') {
      expectingAll.current = false;
      return;
    }
    expectingAll.current = false;
    setLedger((current) => (current.column ? { ...current, column: undefined } : current));
    setAnchor(undefined);
  }, [currentScope, picked.kind]);
  const clearArrival = () => {
    setLedger((current) => (current.column ? { ...current, column: undefined } : current));
    setAnchor(undefined);
  };
  const changePeriod = (next: Period) => {
    setPeriod(next);
    clearArrival();
  };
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
    clearArrival();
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
  const printingRef = useRef(false);
  const onPrint = async () => {
    if (printingRef.current) return;
    printingRef.current = true;
    setPrinting(true);
    try {
      const result = await printBrief();
      if (!result.ok) {
        toast.show({
          text: t('reports.brief.printFailed'),
          detail: t('reports.brief.printFailedHelp'),
          tone: 'error',
        });
      }
    } finally {
      printingRef.current = false;
      setPrinting(false);
    }
  };

  const viewingAt = (at: Period) =>
    viewingText({ period: at, scope: picked }, today, data.people, data.teams);
  const viewing = viewingAt(period);
  const exportAt = (at: Period) => {
    if (!exporter.busy) {
      const atRows = reportRows(data, at, picked, today);
      void exporter.run({ rows: atRows, period: at, viewing: viewingAt(at), today });
    }
  };
  // "Xuất Excel Báo cáo tháng này" of the command bar: the month of today on screen, and its file.
  // While an export runs, it says so and changes nothing (review of PR 1491).
  useCommand('export', () => {
    if (exporter.busy) return toast.show({ text: t('jobs.busy.export'), tone: 'info' });
    const month = periodOf('month', today);
    changePeriod(month);
    exportAt(month);
  });

  return (
    <>
      {/* Xuất Excel, the main button of the screen, is on the toolbar (app-shell.html #toolbar). */}
      <ViewingBar
        period={period}
        onPeriod={changePeriod}
        today={today}
        viewing={viewing}
        actions={
          // Off by `aria-disabled` while it writes, which keeps the focus on it (DR6-186).
          <Button
            variant="primary"
            aria-disabled={exporter.busy || undefined}
            onClick={() => exportAt(period)}
          >
            {exporter.busy ? t('reports.exporting') : t('reports.export')}
          </Button>
        }
      />
      {exporter.notice && (
        <div data-print-hide>
          <ExportNoticeLine notice={exporter.notice} />
        </div>
      )}
      <div data-part data-print-hide className="flex flex-wrap items-center gap-x-3 gap-y-2">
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
          <>
            <span className="text-sm text-fg-2">
              {t('reports.face.briefNote', { count: briefPageCount(period, picked, today) })}
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                size="sm"
                variant={paperLight ? 'quiet' : 'default'}
                aria-pressed={paperLight}
                className={
                  paperLight ? 'bg-accent-soft text-accent inset-ring inset-ring-accent' : undefined
                }
                onClick={() => setPaperLight((on) => !on)}
              >
                {t('reports.brief.printPreview')}
              </Button>
              {/* Off by `aria-disabled` while printing, which keeps the focus on it (DR6-186). */}
              <Button
                size="sm"
                aria-disabled={printing || undefined}
                onClick={() => void onPrint()}
              >
                {printing ? t('reports.brief.printing') : t('reports.brief.print')}
              </Button>
            </div>
          </>
        )}
      </div>
      {/* The face turned to rises once (chuyen-dong.html `#where`: "nội dung: Hiện một nhịp"); a
          period or scope picked changes it at once. */}
      <div
        key={face}
        data-rise={switched ? '' : undefined}
        className={
          face === 'brief' && paperLight ? 'paper-stage flex flex-col gap-5' : 'flex flex-col gap-4'
        }
      >
        {face === 'brief' ? (
          <BriefPages
            data={data}
            period={period}
            scope={picked}
            today={today}
            madeAt={made.at}
            anchor={anchor}
            paperLight={paperLight}
          />
        ) : (
          <LedgerView
            data={data}
            period={period}
            scope={picked}
            today={today}
            state={ledger}
            onChange={setLedger}
            onCurrentPeriod={() =>
              changePeriod(periodOf(period.kind === 'custom' ? 'month' : period.kind, today))
            }
          />
        )}
      </div>
    </>
  );
}
