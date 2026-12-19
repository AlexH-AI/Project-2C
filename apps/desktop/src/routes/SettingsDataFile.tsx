import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LATEST_SCHEMA_VERSION } from '@p2c/db';
import { formatBytes, formatLocalDateTime } from '@p2c/domain';
import { Button } from '@p2c/ui';
import { useAppData, useQuery, useSaveStatus } from '../data/AppDataContext';
import {
  countRecords,
  isUnsavedChangesError,
  type DataFolder,
  type RecordCounts,
} from '../data/app-data';
import { dataPaths } from '../data/tauri-storage';
import { t } from '../i18n';
import { appLanguage } from '../i18n/language';
import { WEB_MODE } from '../shell/Sidebar';
import { currencyCards } from '../setup/setup-view';
import { ALERT, HEADING, RED_PILL, SETTINGS_SECTION } from './classes';
import { ConfirmWordDialog } from './ConfirmWordDialog';
import { currencyName } from './money-view';

/** `3 team · 36 nhân sự · 1,204 KH · …`, the same sentence in the card and in dialog 10a. */
export const countsText = (counts: RecordCounts) =>
  t('settings.backup.counts', {
    teams: counts.teams,
    people: counts.people,
    customers: counts.customers,
    appointments: counts.appointments,
    policies: counts.policies,
  });

const PATH = 'font-mono text-fg-2';

/** Settings → Data, "File dữ liệu" (mockup settings-data; 10d in web mode). */
export function DataFileSection() {
  const data = useAppData();
  const counts = useQuery(countRecords);

  return (
    <section aria-labelledby="data-file-title" className={SETTINGS_SECTION}>
      <div className="mb-1 flex items-baseline gap-2">
        <h2 id="data-file-title" className={HEADING}>
          {t('settings.file.title')}
        </h2>
        <span className="text-xs text-fg-3 tabular-nums">
          {t('settings.file.schema', { version: LATEST_SCHEMA_VERSION })}
        </span>
      </div>
      <dl className="m-0 flex flex-col gap-1.5 py-2 text-sm tabular-nums">
        {data.folder !== undefined && <FileFacts folder={data.folder} />}
        <Fact term={t('settings.file.content')}>{countsText(counts)}</Fact>
      </dl>
      {!data.hasFile && (
        <p className={`m-0 flex items-center gap-2 py-1 text-sm ${WEB_MODE.tone}`}>
          <span aria-hidden className={`inline-block size-2 rounded-full ${WEB_MODE.dot}`} />
          {WEB_MODE.text}
        </p>
      )}
    </section>
  );
}

/**
 * What only the exe has: the file, its last save and the automatic backups, where they really are
 * (Mac-5a): the data folder depends on the platform and the mode (ADR-0019 §2).
 */
function FileFacts({ folder }: { folder: string }) {
  const data = useAppData();
  const { lastSave } = useSaveStatus();
  const revision = useSyncExternalStore(data.subscribe, data.revision, data.revision);
  const [latest, setLatest] = useState<string>();
  const paths = dataPaths(folder);

  // Asked again after every change: a reload or an import backs the file up first.
  useEffect(() => {
    let current = true;
    data.latestBackup().then(
      (name) => current && setLatest(name),
      () => current && setLatest(undefined),
    );
    return () => {
      current = false;
    };
  }, [data, revision]);

  return (
    <>
      <Fact term={t('settings.file.location')}>
        <span className={PATH}>{paths.file}</span>
      </Fact>
      <Fact term={t('settings.file.lastSave')}>
        {lastSave
          ? t('settings.file.lastSaveValue', {
              time: formatLocalDateTime(lastSave.at, { seconds: true }),
              size: formatBytes(lastSave.size),
            })
          : t('settings.file.notSaved')}
      </Fact>
      <Fact term={t('settings.file.autoBackup')}>
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {t('settings.file.autoBackupValue')} <span className={PATH}>{paths.backups}</span>{' '}
            {latest && t('settings.file.latest', { file: latest })}
          </span>
          <OpenFolderButton folder="backups" />
        </span>
      </Fact>
    </>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-fg-3">{term}</dt>
      <dd className="m-0">{children}</dd>
    </div>
  );
}

/**
 * Settings → Data, "Tiền tệ của dữ liệu" (mockup ngon-ngu-tien-te.html `#opt-place`, A): the currency
 * the data was set up in and how the app writes an amount in it, as the setup's card says, view only
 * (ADR-0018 §2, §7). The mockup's lock mark is not among the marks of `@p2c/ui`.
 */
export function CurrencySection() {
  const { currency } = useAppData();
  const card = currencyCards(appLanguage()).find((each) => each.code === currency)!;
  return (
    <section aria-labelledby="currency-title" className={SETTINGS_SECTION}>
      <h2 id="currency-title" className={`${HEADING} mb-1`}>
        {t('settings.currency.title')}
      </h2>
      <div className="flex items-center gap-3.5 py-2 text-sm">
        <span className="text-xl font-semibold whitespace-nowrap">{card.chip}</span>
        <div className="min-w-0 flex-1 text-fg-2">
          <b className="block text-md font-semibold text-fg">{t(card.name)}</b>
          <span className="tabular-nums">
            {t('settings.currency.writes', { amount: card.example.join(` ${t('sep.dot')} `) })}
          </span>
        </div>
      </div>
      <p className="m-0 pt-1 text-sm text-fg-2">{t('settings.currency.help')}</p>
    </section>
  );
}

/**
 * Thiết lập lại từ đầu (mockup ngon-ngu-tien-te.html, "Hộp xác nhận"; Q13): what it does and the
 * four things it keeps or drops, the word typed, then the backup. Once backed up the setup shows over
 * the app (`AppData.startOver`) and the dialog closes, the app kept as it is for Quay về;
 * `onClose` gets the sentence of a start over refused. The backup's file name is not known before it is made: the dialog names
 * its folder, as 10c does.
 */
export function StartOverDialog({ onClose }: { onClose: (failed?: string) => void }) {
  const data = useAppData();
  const [customers] = useState(() => data.counts().customers);
  const run = async () => {
    try {
      await data.startOver();
      onClose();
    } catch (error) {
      const unsaved = isUnsavedChangesError(error);
      onClose(t(unsaved ? 'settings.startOver.failedUnsaved' : 'settings.startOver.failed'));
    }
  };
  return (
    <ConfirmWordDialog
      title={t('settings.startOver.confirmTitle')}
      subtitle={t('settings.startOver.current', {
        customers,
        currency: currencyName(data.currency),
      })}
      word={t('settings.startOver.word')}
      confirmLabel={t(
        data.hasFile ? 'settings.startOver.confirmWithBackup' : 'settings.startOver.confirm',
      )}
      runningLabel={t('settings.startOver.running')}
      run={run}
      onClose={() => onClose()}
    >
      <p className="m-0">{t('settings.startOver.body')}</p>
      {data.hasFile ? (
        <div role="note" className={`${ALERT} flex flex-col gap-1 border-info`}>
          <b>{t('settings.startOver.backupTitle')}</b>
          <span className="text-fg-2">{t('settings.startOver.backup')}</span>
        </div>
      ) : (
        <p className="m-0 text-fg-2">{t('settings.demo.confirmWeb')}</p>
      )}
      <ul className="m-0 flex list-disc flex-col gap-1 pl-4.5 text-fg-2">
        {(['keeps', 'noAi', 'aiKey'] as const).map((point) => (
          <li key={point}>{t(`settings.startOver.${point}`)}</li>
        ))}
      </ul>
    </ConfirmWordDialog>
  );
}

/** Shows `exports\` or `backups\` in Explorer, in Finder on macOS (exe only). */
export function OpenFolderButton({ folder }: { folder: DataFolder }) {
  const data = useAppData();
  const [failed, setFailed] = useState(false);

  const open = async () => {
    setFailed(false);
    try {
      await data.openFolder(folder);
    } catch {
      setFailed(true);
    }
  };

  return (
    <span className="inline-flex shrink-0 items-center gap-2">
      <Button size="sm" onClick={() => void open()}>
        {t('settings.file.openFolder')}
      </Button>
      {failed && (
        <span role="alert" className={`text-danger ${RED_PILL}`}>
          {t('settings.file.openFailed')}
        </span>
      )}
    </span>
  );
}
