import { useSyncExternalStore } from 'react';
import type { Period, Scope } from '@p2c/domain';
import { useAppData } from '../../data/AppDataContext';
import type { AppData } from '../../data/app-data';
import { t } from '../../i18n';
import { useJobs, type BackgroundJobs } from '../../shell/background-jobs';
import { resolveScope, scopeName } from '../../shell/scope';
import { OpenFolderButton } from '../SettingsDataFile';
import { exportForecast } from '../forecast/forecast-file';
import { viewingText } from '../overview/overview-view';
import { samePeriodScope, type PeriodScope } from '../period-scope';
import {
  exportFailedHelp,
  exportReport,
  reportSheetCount,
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

/**
 * The line of Báo cáo after its last export, kept by the app, not by a screen: a failure pressed
 * on "Lưu ý" says how it went on the Báo cáo shown then (E6b). Each change of it comes just
 * before one of the jobs, which tells the screens.
 */
let last: { readonly notice: ExportNotice; readonly for: PeriodScope } | null = null;

/**
 * Exports `ask` from the data and the day of now, every table read before the first `await`. A
 * failure stays on "Lưu ý" until pressed, which exports it again from the data and the day of
 * then (E6b), as a backup or an AI analysis run again: the period and scope asked for are kept,
 * a team or RM gone since giving way as the góc nhìn of the screens does (`resolveScope`).
 */
async function runExport(app: AppData, jobs: BackgroundJobs, ask: ExportAsk): Promise<void> {
  const data = app.tables();
  const today = app.today();
  const madeAt = app.db().clockNow();
  const { kind } = ask.scope;
  const id = kind === 'team' ? ask.scope.teamId : kind === 'rm' ? ask.scope.rmId : undefined;
  const scope = resolveScope({ kind, id }, data.teams, data.people);
  if (ask.file === 'report') last = null;
  // Its time is not measured: the bar of "Lưu ý" has no percent.
  const job = jobs.start(JOB[ask.file], JOB[ask.file]);
  const again = () => void runExport(app, jobs, ask);
  const write = async (name: string, bytes: Uint8Array<ArrayBuffer>) => {
    const path = await app.exportFile(name, bytes);
    if (path === undefined) download(name, bytes);
    return path;
  };
  try {
    let outcome: ExportOutcome;
    if (ask.file === 'forecast') {
      const named = scopeName(scope, data.teams, data.people);
      outcome = await exportForecast({ data, scope, scopeName: named, today, madeAt }, write);
    } else {
      const shown = { period: ask.period, scope };
      const viewing = viewingText(shown, today, data.people, data.teams);
      const report = { ...shown, data, viewing, today, madeAt };
      const sheets = reportSheetCount(report);
      outcome = await exportReport(report, write);
      const notice: ExportNotice =
        outcome.kind === 'failed'
          ? { kind: 'failed', step: outcome.step, inFolder: app.hasFile }
          : {
              kind: 'exported',
              sheets,
              where: outcome.path ?? outcome.name,
              inFolder: outcome.path !== undefined,
            };
      last = { notice, for: shown };
    }
    if (outcome.kind === 'failed') job.fail(again);
    else job.done(outcome.name);
  } catch (error) {
    // A bug: the job ends, so Xuất Excel is not off until the app is opened again.
    job.fail(again);
    throw error;
  }
}

/** Xuất Excel of a file of Báo cáo or Forecast: `start` runs nothing while one of it runs. */
export function useExport(file: ExportAsk['file']) {
  const app = useAppData();
  const jobs = useJobs();
  const busy = useSyncExternalStore(jobs.subscribe, () => jobs.busy(JOB[file]));
  const start = (ask: ExportAsk) => {
    if (!jobs.busy(JOB[ask.file])) void runExport(app, jobs, ask);
  };
  return { busy, start };
}

/**
 * Xuất Excel (mockup reports.html 2f): the exe writes the file into `exports\`, web mode downloads
 * it, a job in the background on "Lưu ý" (VA9b-a), so Báo cáo stays in use, also left meanwhile.
 * A failure only says so, until the next export, whatever is picked meanwhile, as "Lưu ý" keeps
 * it until Thử lại (review of PR 1410); the data in the app is untouched. The notice of a file is for its
 * period and the scope on screen when it was asked for, and goes once another is picked: the
 * numbers shown are no longer those of the file it names. Back on that period and scope, it shows
 * again.
 */
export function useReportExport(shown: PeriodScope) {
  const { busy, start } = useExport('report');
  const { subscribe } = useJobs();
  const kept = useSyncExternalStore(subscribe, () => last);
  // By value: the same period and scope picked again are new objects.
  const notice =
    kept && (kept.notice.kind === 'failed' || samePeriodScope(kept.for, shown))
      ? kept.notice
      : null;
  // The command bar exports this month as it puts it on screen, a period not shown yet.
  const run = (period: Period) => start({ file: 'report', period, scope: shown.scope });
  return { busy, notice, run };
}

/** The line over the tables after an export (mockup reports.html 2f). */
export function ExportNoticeLine({ notice }: { notice: ExportNotice }) {
  if (notice.kind === 'failed') {
    return (
      <p role="alert" className="m-0 flex flex-col text-sm">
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
