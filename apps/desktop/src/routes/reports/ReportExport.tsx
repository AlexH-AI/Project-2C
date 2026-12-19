import { useState, useSyncExternalStore } from 'react';
import type { Period, Scope } from '@p2c/domain';
import { Button } from '@p2c/ui';
import { useAppData } from '../../data/AppDataContext';
import type { AppData } from '../../data/app-data';
import { t } from '../../i18n';
import { useJobs, type BackgroundJobs } from '../../shell/background-jobs';
import { resolveScope, scopeName } from '../../shell/scope';
import { OpenFolderButton } from '../SettingsDataFile';
import { exportForecast } from '../forecast/forecast-file';
import { viewingText } from '../overview/overview-view';
import { samePeriodScope, type PeriodScope } from '../period-scope';
import { failReason, writtenName } from './report-export-view';
import {
  exportFailedHelp,
  exportReport,
  type ExportOutcome,
  type ExportStep,
} from './report-workbook';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type ExportNotice =
  | {
      readonly kind: 'exported';
      readonly sheets: number;
      readonly where: string;
      /** False in web mode: the browser's downloads are no folder the app can open. */
      readonly inFolder: boolean;
    }
  | { readonly kind: 'failed'; readonly step: ExportStep; readonly inFolder: boolean };

/** What Xuất Excel exports: Báo cáo of a period and scope, or Forecast of a scope (E6b). */
export type ExportAsk =
  | { readonly file: 'report'; readonly period: Period; readonly scope: Scope }
  | { readonly file: 'forecast'; readonly scope: Scope };

/** The job of each file on "Lưu ý", its key and kind: one of each runs at a time. */
const JOB = { report: 'export', forecast: 'forecast' } as const;

/** The line of Báo cáo after an export, the Báo cáo shown then, the revision the file was made from. */
interface LastExport {
  readonly notice: ExportNotice;
  readonly for: PeriodScope;
  readonly revision: number;
}

/**
 * The line of Báo cáo after its last export, kept by the app (E6b) as its "Lưu ý" keeps the job:
 * one for each app, by its jobs, so that an app opened on new data in the page (web mode's Thiết lập
 * lại) starts without the line of the one before (T-630). Each change of it comes just before one of
 * the jobs, which tells the screens.
 */
const lastExports = new WeakMap<BackgroundJobs, LastExport>();

/**
 * Exports `ask` from the data and the day of now, unless one of its file runs. Its failure, pressed
 * on "Lưu ý", runs it again from the data and the day of then (E6b): the period and scope asked
 * for are kept, a team or RM gone since giving way as the góc nhìn does (`resolveScope`).
 */
async function runExport(data: AppData, jobs: BackgroundJobs, ask: ExportAsk): Promise<void> {
  if (jobs.busy(JOB[ask.file])) return;
  const tables = data.tables();
  const revision = data.revision();
  const today = data.today();
  const madeAt = data.db().clockNow();
  const { kind } = ask.scope;
  const id = kind === 'team' ? ask.scope.teamId : kind === 'rm' ? ask.scope.rmId : undefined;
  const scope = resolveScope({ kind, id }, tables.teams, tables.people);
  if (ask.file === 'report') lastExports.delete(jobs);
  // Its time is not measured: the bar of "Lưu ý" has no percent.
  const job = jobs.start(JOB[ask.file], JOB[ask.file]);
  const again = () => void runExport(data, jobs, ask);
  const write = async (name: string, bytes: Uint8Array<ArrayBuffer>) => {
    const path = await data.exportFile(name, bytes);
    if (path === undefined) download(name, bytes);
    return path;
  };
  try {
    let outcome: ExportOutcome;
    if (ask.file === 'forecast') {
      const named = scopeName(scope, tables.teams, tables.people);
      outcome = await exportForecast(
        { data: tables, scope, scopeName: named, today, madeAt },
        write,
      );
    } else {
      const shown = { period: ask.period, scope };
      const viewing = viewingText(shown, today, tables.people, tables.teams);
      const report = { ...shown, data: tables, viewing, today, madeAt };
      const exported = await exportReport(report, write);
      outcome = exported;
      const notice: ExportNotice =
        exported.kind === 'failed'
          ? { kind: 'failed', step: exported.step, inFolder: data.hasFile }
          : {
              kind: 'exported',
              sheets: exported.sheets,
              where: exported.path ?? exported.name,
              inFolder: exported.path !== undefined,
            };
      lastExports.set(jobs, { notice, for: shown, revision });
    }
    if (outcome.kind === 'failed')
      job.fail(again, t(`jobs.reason.${failReason(outcome.step, data.hasFile)}`));
    else job.done(writtenName(outcome));
  } catch (error) {
    // A bug: the job ends, so Xuất Excel is not off until the app is opened again.
    job.fail(again);
    throw error;
  }
}

/** Xuất Excel of a file of Báo cáo or Forecast: `start` runs nothing while one of it runs. */
export function useExport(file: ExportAsk['file']) {
  const data = useAppData();
  const jobs = useJobs();
  const busy = useSyncExternalStore(jobs.subscribe, () => jobs.busy(JOB[file]));
  return { busy, start: (ask: ExportAsk) => void runExport(data, jobs, ask) };
}

/**
 * Xuất Excel (mockup reports.html 2f): the exe writes the file into `exports\`, web mode downloads
 * it, a job in the background on "Lưu ý" (VA9b-a), so Báo cáo stays in use, also left meanwhile.
 * A failure only says so, until the next export, whatever is picked meanwhile, as "Lưu ý" keeps
 * it until Thử lại (review of PR 1410); the data in the app is untouched. The notice of a file is for its
 * period and the scope on screen when it was asked for, and goes once another is picked: the
 * numbers shown are no longer those of the file it names. Back on that period and scope, it shows
 * again, unless the data changed since the file was made (review of PR 1766). `told`: the failure
 * was told already, by this screen or as it opened (the pill told it), and is not told again.
 */
export function useReportExport(shown: PeriodScope) {
  const { busy, start } = useExport('report');
  const jobs = useJobs();
  const data = useAppData();
  const kept = useSyncExternalStore(jobs.subscribe, () => lastExports.get(jobs) ?? null);
  const revision = useSyncExternalStore(data.subscribe, data.revision);
  const [opened] = useState(() => lastExports.get(jobs) ?? null);
  // By value: the same period and scope picked again are new objects.
  const notice =
    kept &&
    (kept.notice.kind === 'failed' ||
      (samePeriodScope(kept.for, shown) && kept.revision === revision))
      ? kept.notice
      : null;
  // The command bar exports this month as it puts it on screen, a period not shown yet.
  const run = (period: Period) => start({ file: 'report', period, scope: shown.scope });
  return { busy, notice, told: kept === opened, run };
}

/**
 * Xuất Excel of Báo cáo and Forecast, the main button of the screen: off by `aria-disabled` while
 * its file is written, which keeps the focus on it (DR6-186).
 */
export function ExportButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <Button variant="primary" aria-disabled={busy || undefined} onClick={onClick}>
      {busy ? t('reports.exporting') : t('reports.export')}
    </Button>
  );
}

/**
 * The line over the tables after an export (mockup reports.html 2f). A failure is an alert as it
 * comes; shown again as Báo cáo opens, it is not read out as new (review of PR 1766).
 */
export function ExportNoticeLine({ notice, told }: { notice: ExportNotice; told: boolean }) {
  if (notice.kind === 'failed') {
    return (
      <p role={told ? 'status' : 'alert'} className="m-0 flex flex-col text-sm">
        <b className="text-danger">{t('reports.exportFailed')}</b>
        <span className="text-fg-2">{exportFailedHelp(notice.step, notice.inFolder)}</span>
      </p>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      {/* A long exe path wraps anywhere, so the button stays beside it. */}
      <p role="status" className="m-0 min-w-0 flex-1 break-all text-ok tabular-nums">
        {t('reports.exported', { sheets: notice.sheets, where: notice.where })}
      </p>
      {notice.inFolder && <OpenFolderButton folder="exports" />}
    </div>
  );
}

/** Hands the file to the browser's downloads (web mode has no `exports\` folder). */
function download(name: string, bytes: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([bytes], { type: XLSX_TYPE }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Revoked later: the download may start only after `click` returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
