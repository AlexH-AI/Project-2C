import { useRef, useState, useSyncExternalStore } from 'react';
import { DbError, LATEST_SCHEMA_VERSION } from '@p2c/db';
import { formatBytes, formatLocalDateTime } from '@p2c/domain';
import { Button, Dialog } from '@p2c/ui';
import { useAppData } from '../data/AppDataContext';
import { isUnsavedChangesError, type AppData, type BackupPreview } from '../data/app-data';
import { notify } from '../data/listeners';
import { t } from '../i18n';
import { useJobs, type BackgroundJobs, type RetryBlock } from '../shell/background-jobs';
import { useCommand } from '../shell/palette-commands';
import { useToast } from '../shell/Toasts';
import { ALERT, HEADING, RED_BLOCK, SETTINGS_SECTION } from './classes';
import {
  backupBlock,
  backupText,
  exportFailedText,
  oversized,
  refusedDialog,
} from './backup-file-view';
import { ConfirmButton } from './ConfirmWordDialog';
import { currencyName } from './money-view';
import { countsText, OpenFolderButton, StartOverDialog } from './SettingsDataFile';

export type BackupNotice =
  | {
      readonly kind: 'exported';
      readonly where: string;
      readonly size: number;
      /** False in web mode: the browser's downloads are no folder the app can open. */
      readonly inFolder: boolean;
    }
  | { readonly kind: 'imported'; readonly exportedAt: string; readonly backup: string | undefined }
  | { readonly kind: 'failed'; readonly message: string };

interface Chosen {
  readonly name: string;
  readonly preview: BackupPreview;
}

interface Refused {
  readonly name: string;
  readonly error: DbError;
}

/**
 * A section of Settings → Data with a notice, which Data shows one of (DR6-45): `notice` is this
 * section's while it is the one shown. `onNotice` shows a new one in place of any other section's;
 * `null` drops this section's own. `told`: the notice was there as Data was drawn, read out then,
 * so a failure in it is no alert again (as the line of Báo cáo, review of PR 1766).
 */
export interface DataNoticeProps<N> {
  readonly notice: N | null;
  readonly told: boolean;
  readonly onNotice: (notice: N | null) => void;
}

/**
 * What Settings → Data is busy with: a backup export or read, which `useDataBusy` reads. Data
 * drawn again finds it, and "Nạp lại…" waits for it, so 10c never opens under the 10a / 10b a read
 * opens (DR6-200). A new task of Data that goes on past an `await` and opens a dialog or replaces
 * the data adds a flag of the app to `useDataBusy`, as `reading`; the replaces themselves run
 * inside modal dialogs (10a, 10c).
 */
export type DataBusy = 'export' | 'read' | null;

/**
 * Whether a backup file is read: the app's, not a render's, so that Data drawn again after another
 * section and Thử lại of "Lưu ý" see the read as it is (review of PR 1507).
 */
let reading = false;
const readers = new Set<() => void>();
const watchReading = (listener: () => void) => {
  readers.add(listener);
  return () => {
    readers.delete(listener);
  };
};
const setReading = (on: boolean) => {
  reading = on;
  notify(readers, console.error);
};

/** What a read of a file came to: the file chosen (10a) or refused (10b). */
type ReadOutcome = { readonly chosen: Chosen } | { readonly refused: Refused };

/**
 * What the last read came to, until its dialog closes: the app's too, so that Data drawn again
 * after another section, the read over meanwhile, opens that dialog (T-630). It is for the data it
 * was read against (`generation`): no dialog of it opens over data that replaced that one.
 */
let lastRead: { readonly generation: number; readonly outcome: ReadOutcome } | null = null;
const setRead = (data: AppData, outcome: ReadOutcome | null) => {
  lastRead = outcome && { generation: data.generation(), outcome };
  notify(readers, console.error);
};
const readOn = (data: Pick<AppData, 'generation'>) =>
  lastRead?.generation === data.generation() ? lastRead.outcome : null;

/**
 * What Data is busy with now: a file read (or its dialog still pending, DS-102), or the backup job
 * of "Lưu ý", which Xuất backup, "Sao lưu ngay" or Thử lại runs and which goes on while Data is gone.
 */
export function useDataBusy(): DataBusy {
  const data = useAppData();
  const jobs = useJobs();
  const read = useSyncExternalStore(watchReading, () => reading || readOn(data) !== null);
  const exporting = useSyncExternalStore(jobs.subscribe, () => jobs.busy('backup'));
  return read ? 'read' : exporting ? 'export' : null;
}

type BackupNoticeOf = DataNoticeProps<BackupNotice>['onNotice'];

/**
 * Xuất backup, unless Data is busy: then what it waits for, which "Sao lưu ngay" and Thử lại say in
 * a toast. It reads the state of now, never a render's, since Thử lại of "Lưu ý" may run once Data
 * is gone or drawn anew; its notice goes to `onNotice`, which Data keeps meanwhile.
 */
function backupNow(
  data: Pick<AppData, 'exportBackup' | 'generation'>,
  jobs: BackgroundJobs,
  onNotice: BackupNoticeOf,
): RetryBlock | undefined {
  const block = backupBlock(reading, readOn(data) !== null, jobs.busy('backup'));
  if (block) return block;
  void runBackup(data, jobs, onNotice);
  return undefined;
}

/**
 * A backup export, a job of "Lưu ý" (VA9b-a). Its time is not measured: the bar has no percent.
 * Drops its notice when the open data was replaced while it ran (DS-102).
 */
export async function runBackup(
  data: Pick<AppData, 'exportBackup' | 'generation'>,
  jobs: BackgroundJobs,
  onNotice: BackupNoticeOf,
) {
  onNotice(null);
  const job = jobs.start('backup', 'backup');
  const generation = data.generation();
  try {
    const exported = await data.exportBackup();
    if (exported.path === undefined) download(exported.name, exported.text);
    job.done();
    if (data.generation() !== generation) return;
    onNotice({
      kind: 'exported',
      where: exported.path ?? exported.name,
      size: exported.size,
      inFolder: exported.path !== undefined,
    });
  } catch (error) {
    job.fail(() => backupNow(data, jobs, onNotice));
    if (data.generation() !== generation) return;
    onNotice({ kind: 'failed', message: exportFailedText(error) });
  }
}

/**
 * Settings → Data, "Xuất / nhập backup" (mockup settings-data, 10a, 10b; spec §6). An export is
 * a job in the background on "Lưu ý" (VA9b-a), busy also once Data is left and shown again.
 */
export function BackupSection({ notice, told, onNotice }: DataNoticeProps<BackupNotice>) {
  const data = useAppData();
  const jobs = useJobs();
  const toast = useToast();
  const busy = useDataBusy();
  const readingFile = useSyncExternalStore(watchReading, () => reading);
  const input = useRef<HTMLInputElement>(null);
  const outcome = useSyncExternalStore(watchReading, () => readOn(data));
  const chosen = outcome && 'chosen' in outcome ? outcome.chosen : null;
  const refused = outcome && 'refused' in outcome ? outcome.refused : null;
  // Thiết lập lại… of 10b, for a file in another currency.
  const [startingOver, setStartingOver] = useState(false);

  // "Sao lưu ngay" of the command bar: Xuất backup; while Data is busy, it says so (review of PR 1491).
  useCommand('backup', () => {
    const block = backupNow(data, jobs, onNotice);
    if (block) toast.show({ text: t(`jobs.busy.${block}`), tone: 'info' });
  });

  const readFile = async (file: File) => {
    onNotice(null);
    const tooLarge = oversized(file);
    if (tooLarge) return setRead(data, { refused: { name: file.name, error: tooLarge } });
    setReading(true);
    try {
      const preview = await data.readBackup(await backupText(file));
      setRead(data, { chosen: { name: file.name, preview } });
    } catch (error) {
      // Only the file's own faults are refused (10b); a failing engine or read is not the file's.
      if (error instanceof DbError) setRead(data, { refused: { name: file.name, error } });
      else onNotice({ kind: 'failed', message: t('settings.backup.failed') });
    } finally {
      setReading(false);
    }
  };

  return (
    <section aria-labelledby="backup-title" className={SETTINGS_SECTION}>
      <div className="mb-1 flex items-baseline gap-2">
        <h2 id="backup-title" className={HEADING}>
          {t('settings.backup.title')}
        </h2>
        <span className="text-xs text-fg-3">{t('settings.backup.meta')}</span>
      </div>
      <div className="flex items-center gap-3 border-b border-border py-2 text-sm">
        <div className="flex-1">
          <b className="block text-md">{t('settings.backup.export')}</b>
          <span className="text-fg-2">
            {t(data.hasFile ? 'settings.backup.exportHelp' : 'settings.backup.exportHelpWeb')}
          </span>
        </div>
        {/* Off by `aria-disabled` while Data is busy, which keeps the focus on it (DR6-186). */}
        <Button
          aria-disabled={busy !== null || undefined}
          onClick={() => backupNow(data, jobs, onNotice)}
        >
          {busy === 'export' ? t('settings.backup.exporting') : t('settings.backup.export')}
        </Button>
      </div>
      <div className="flex items-center gap-3 py-2 text-sm">
        <div className="flex-1">
          <b className="block text-md">{t('settings.backup.import')}</b>
          <span className="text-fg-2">
            {t('settings.backup.importHelp', { currency: currencyName(data.currency) })}{' '}
            {data.hasFile && t('settings.backup.importHelpBackup')}
          </span>
        </div>
        <input
          ref={input}
          type="file"
          accept=".p2cbackup"
          hidden
          aria-label={t('settings.backup.import')}
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Cleared so that choosing the same file again reads it again.
            event.target.value = '';
            if (file) void readFile(file);
          }}
        />
        {/* Off by `aria-disabled` while it reads, as `ConfirmButton`, so it keeps the focus: the
            dialog the read opens gives it back here (review of PR 924, as DR6-83). */}
        <Button
          disabled={busy === 'export'}
          aria-disabled={busy === 'read' || undefined}
          onClick={() => input.current?.click()}
        >
          {readingFile ? t('settings.backup.reading') : t('settings.backup.importOpen')}
        </Button>
      </div>
      {notice?.kind === 'exported' && (
        <div className="flex items-center gap-3 py-1 text-sm">
          {/* A long exe path wraps anywhere, so the button stays beside it (mockup). */}
          <p role="status" className="m-0 min-w-0 flex-1 break-all text-ok tabular-nums">
            {t('settings.backup.exported', {
              where: notice.where,
              size: formatBytes(notice.size),
            })}
          </p>
          {notice.inFolder && <OpenFolderButton folder="exports" />}
        </div>
      )}
      {notice?.kind === 'imported' && (
        <p role="status" className="m-0 py-1 text-sm text-ok">
          {t('settings.backup.done', { date: formatLocalDateTime(new Date(notice.exportedAt)) })}{' '}
          {notice.backup && t('settings.demo.doneBackup', { file: notice.backup })}
        </p>
      )}
      {notice?.kind === 'failed' && (
        <p role={told ? 'status' : 'alert'} className={`m-0 text-sm text-danger ${RED_BLOCK}`}>
          {notice.message}
        </p>
      )}
      {chosen && (
        <ImportDialog
          chosen={chosen}
          onClose={(result) => {
            setRead(data, null);
            if (result) onNotice(result);
          }}
        />
      )}
      {refused && (
        <RefusedDialog
          refused={refused}
          onClose={() => setRead(data, null)}
          onStartOver={() => {
            setRead(data, null);
            setStartingOver(true);
          }}
        />
      )}
      {startingOver && (
        <StartOverDialog
          onClose={(message) => {
            setStartingOver(false);
            if (message) onNotice({ kind: 'failed', message });
          }}
        />
      )}
    </section>
  );
}

/** Hands the file to the browser's downloads (web mode has no `exports\` folder). */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Revoked later: the download may start only after `click` returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Mockup 10a: what the file holds against the current data, then back up (exe) and replace. */
function ImportDialog({
  chosen,
  onClose,
}: {
  chosen: Chosen;
  onClose: (notice?: BackupNotice) => void;
}) {
  const data = useAppData();
  const [running, setRunning] = useState(false);
  // The current data, counted once as the dialog opens: the read may have ended a while before.
  const [current] = useState(() => data.counts());
  const { preview } = chosen;
  const exportedAt = formatLocalDateTime(new Date(preview.exportedAt));
  const version = { version: preview.schemaVersion, supported: LATEST_SCHEMA_VERSION };

  const replace = async () => {
    setRunning(true);
    try {
      const backup = await data.importBackup(preview);
      onClose({ kind: 'imported', exportedAt: preview.exportedAt, backup });
    } catch (error) {
      onClose({
        kind: 'failed',
        message: t(
          isUnsavedChangesError(error) ? 'settings.backup.failedUnsaved' : 'settings.backup.failed',
        ),
      });
    }
  };

  const facts: [string, string][] = [
    [t('settings.backup.exportedAt'), exportedAt],
    [
      t('settings.backup.version'),
      t(
        preview.schemaVersion < LATEST_SCHEMA_VERSION
          ? 'settings.backup.versionOlder'
          : 'settings.backup.versionSame',
        version,
      ),
    ],
    [t('settings.backup.inFile'), countsText(preview.counts)],
    [t('settings.backup.current'), countsText(current)],
  ];

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      size="confirm"
      title={t('settings.backup.confirmTitle')}
      subtitle={chosen.name}
      // Nothing may close the dialog while the import runs.
      onClose={running ? undefined : () => onClose()}
      onSubmit={() => {
        if (!running) void replace();
      }}
      actions={
        <>
          <Button disabled={running} onClick={() => onClose()}>
            {t('settings.backup.cancel')}
          </Button>
          <ConfirmButton
            label={t(
              data.hasFile ? 'settings.backup.confirmWithBackup' : 'settings.backup.confirm',
            )}
            runningLabel={t('settings.backup.running')}
            running={running}
          />
        </>
      }
    >
      <dl className="m-0 flex flex-col gap-1.5 tabular-nums">
        {facts.map(([term, value]) => (
          <div key={term} className="flex gap-3">
            <dt className="w-24 shrink-0 text-fg-3">{term}</dt>
            <dd className="m-0">{value}</dd>
          </div>
        ))}
      </dl>
      <div role="note" className={`${ALERT} flex flex-col gap-1 border-warn`}>
        <b>{t('settings.backup.lossWarning', { date: exportedAt })}</b>
        <span className="text-fg-2">
          {t(data.hasFile ? 'settings.backup.confirmBackup' : 'settings.backup.confirmWeb')}
        </span>
      </div>
    </Dialog>
  );
}

/**
 * Mockup 10b: the file cannot be used; the current data is untouched. A file in another currency
 * offers Thiết lập lại… (ngon-ngu-tien-te.html `mismatchHtml`).
 */
function RefusedDialog({
  refused,
  onClose,
  onStartOver,
}: {
  refused: Refused;
  onClose: () => void;
  onStartOver: () => void;
}) {
  const { message, help, params, startOver } = refusedDialog(refused.error);
  return (
    <Dialog
      closeLabel={t('dialog.close')}
      size="confirm"
      title={t('settings.backup.refusedTitle')}
      subtitle={refused.name}
      onClose={onClose}
      onSubmit={onClose}
      actions={
        <>
          <Button type="submit">{t('settings.backup.close')}</Button>
          {startOver && <Button onClick={onStartOver}>{t('settings.startOver.open')}</Button>}
        </>
      }
    >
      <div role="alert" className={`${ALERT} flex flex-col gap-1 border-danger`}>
        <b className="text-danger">{t(message, params)}</b>
        <span className="text-fg-2">{t(help, params)}</span>
      </div>
    </Dialog>
  );
}
