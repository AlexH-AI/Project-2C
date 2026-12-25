import { useState, useSyncExternalStore } from 'react';
import { formatDate } from '@p2c/domain';
import { Button, NavIcon } from '@p2c/ui';
import { useAppData, useToday } from '../data/AppDataContext';
import { isUnsavedChangesError, type AppData } from '../data/app-data';
import { notify } from '../data/listeners';
import { t } from '../i18n';
import { CARD_SKIN, FOCUS, HEADING, RED_BLOCK, SETTINGS_SECTION } from './classes';
import { useCommand } from '../shell/palette-commands';
import type { SettingsSection } from '../shell/routes';
import { ConfirmWordDialog } from './ConfirmWordDialog';
import { AiSection } from './SettingsAi';
import {
  BackupSection,
  useDataBusy,
  type BackupNotice,
  type DataNoticeProps,
} from './SettingsBackup';
import { CurrencySection, DataFileSection, StartOverDialog } from './SettingsDataFile';
import { LanguageName, LanguageSection } from './SettingsLanguage';
import { currencyName } from './money-view';
import { TrashSection } from './SettingsTrash';

/** What Nạp lại came to, or the sentence of a Nạp lại or Thiết lập lại refused. */
type Outcome =
  | { readonly ok: true; readonly anchor: string; readonly backup: string | undefined }
  | { readonly ok: false; readonly message: string };

const SECTIONS = ['language', 'data', 'ai', 'trash'] as const;

type Section = (typeof SECTIONS)[number];

/** The colour of the tile of each section (Kiểu A): a colour of the theme that only decorates. */
const TILE = {
  language: 'tile-submitted',
  data: 'tile-info',
  ai: 'tile-n2',
  trash: 'tile-n4',
} as const satisfies Record<Section, string>;

// Rounded as the mockup's `.set-i`: concentric with the card, its radius less the card's padding,
// times --r-k. That is `rounded-control-sm` on macOS, and square on Windows 11, whose card radius
// is the padding.
const NAV_ITEM = `flex items-center gap-3 rounded-control-sm win:rounded-none px-2.25 py-2 text-left text-sm font-control transition-colors duration-(--t-1) ${FOCUS}`;

/**
 * Settings, with its sections side by side (mockup settings-data, ai.html 1a), Dữ liệu open first.
 * Ngôn ngữ / Language (G-16b), also `#/settings/language`, where a change of language comes back to.
 * Dữ liệu: the data file (T-070), its currency (G-09a), backup files (T-052), then what replaces all
 * the data: Nạp lại (T-045), Thiết lập lại từ đầu (G-09a). AI: Settings → AI (T-167), also
 * `#/settings/ai`, where "Cài đặt → AI" of an AI error goes (mockup ai.html 2f). Thùng rác: the
 * deleted records (spec Phase 6 §4.2), also `#/settings/trash`. Each section is named by its words,
 * its icon on a tile of its colour beside them, the chosen one on a fill (app-shell.html `.set-i`,
 * F1).
 */
export function Settings({ section: linked }: { section?: SettingsSection }) {
  const [section, setSection] = useState<Section>(linked ?? 'data');
  // "Sao lưu ngay" of the command bar runs in Dữ liệu (`BackupSection`), shown for it.
  useCommand('backup', () => setSection('data'), true);
  return (
    // The columns of the mockup's `.set` (ngon-ngu-tien-te.html): the sections narrower in a window
    // under `xl`, as the mockup's under 1300 wide.
    <div className="flex max-w-245 items-start gap-5">
      <nav
        aria-label={t('settings.nav.label')}
        className={`${CARD_SKIN} flex w-52.5 shrink-0 flex-col gap-0.5 p-2 xl:w-62.5`}
      >
        {SECTIONS.map((item) => (
          <button
            key={item}
            type="button"
            aria-current={item === section ? 'page' : undefined}
            onClick={() => setSection(item)}
            className={`${NAV_ITEM} ${item === section ? 'bg-fill-2 forced-colors:chosen-system' : 'hover:bg-fill-1'}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-7.5 flex-none place-items-center ${TILE[item]}`}
            >
              <NavIcon name={item} />
            </span>
            {item === 'language' ? <LanguageName /> : t(`settings.nav.${item}`)}
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {section === 'language' ? (
          <LanguageSection />
        ) : section === 'data' ? (
          <DataSections />
        ) : section === 'ai' ? (
          <AiSection />
        ) : (
          <TrashSection />
        )}
      </div>
    </div>
  );
}

/** The notice of each section of Dữ liệu that has one. */
interface DataNotices {
  readonly backup: BackupNotice;
  readonly replace: Outcome;
}

/** The one notice of Dữ liệu, and the section it belongs to. */
type Shown = {
  readonly [From in keyof DataNotices]: { readonly from: From; readonly notice: DataNotices[From] };
}[keyof DataNotices];

/**
 * The notice of Dữ liệu, kept by the app while Dữ liệu is gone (another section, another screen):
 * shown again, it finds it, with that of a backup that ended meanwhile, which Thử lại of "Lưu ý"
 * may have run from anywhere. It is for the data it was shown on (`generation`): data that replaced
 * it since starts without it (DR6-45), the data of Thiết lập lại too, which web mode opens in the
 * page, this module kept (T-630).
 */
let shown: { readonly generation: number; readonly notice: Shown } | null = null;
const watchers = new Set<() => void>();
const watchShown = (listener: () => void) => {
  watchers.add(listener);
  return () => {
    watchers.delete(listener);
  };
};

/** The notice of Dữ liệu on `data`: none once other data replaced the one it was shown on. */
const shownOn = (data: AppData) => (shown?.generation === data.generation() ? shown.notice : null);

/** Shows `notice` of section `from` in place of any other one; `null` drops that section's own. */
function showNotice<From extends keyof DataNotices>(
  data: AppData,
  from: From,
  notice: DataNotices[From] | null,
) {
  const current = shownOn(data);
  const next =
    notice !== null ? ({ from, notice } as Shown) : current?.from === from ? null : current;
  shown = next && { generation: data.generation(), notice: next };
  notify(watchers, console.error);
}

/**
 * Dữ liệu has one notice, that of the last backup, reload or Thiết lập lại refused: a notice about
 * data replaced since never stays beside it (DR6-45). It is busy as one page too: "Nạp lại…" waits
 * while a backup is exported or read, so 10c never opens under the 10a / 10b the read opens
 * (DR6-200). Both are the app's (`shown`, `useDataBusy`), so Dữ liệu drawn again finds them.
 */
function DataSections() {
  const data = useAppData();
  const current = useSyncExternalStore(watchShown, () => shownOn(data));
  const [opened] = useState(() => shownOn(data));
  const busy = useDataBusy();
  // Typed by the section it is for (review of PR 825). Only section `from` sets a notice under
  // `from`, so its notice is of that section's type, which the compiler cannot follow through
  // `shown`: the casts say so here and nowhere else.
  const noticeOf = <From extends keyof DataNotices>(
    from: From,
  ): DataNoticeProps<DataNotices[From]> => ({
    notice: current?.from === from ? (current.notice as DataNotices[From]) : null,
    told: current !== null && current === opened,
    onNotice: (notice) => showNotice(data, from, notice),
  });
  return (
    <>
      <DataFileSection />
      <CurrencySection />
      <BackupSection {...noticeOf('backup')} />
      <ReplaceSection {...noticeOf('replace')} busy={busy !== null} />
    </>
  );
}

interface ReplaceSectionProps extends DataNoticeProps<Outcome> {
  /** Another section of Dữ liệu runs (DR6-200). */
  readonly busy: boolean;
}

/**
 * "Thay toàn bộ dữ liệu" (mockup ngon-ngu-tien-te.html `#opt-place`, A): Nạp lại dữ liệu giả lập,
 * then Thiết lập lại từ đầu, on a red edge.
 */
function ReplaceSection({ notice: outcome, told, onNotice, busy }: ReplaceSectionProps) {
  const [confirming, setConfirming] = useState<'reload' | 'startOver' | null>(null);
  const { hasFile, currency } = useAppData();

  return (
    <section
      aria-labelledby="replace-data-title"
      className={`${SETTINGS_SECTION} border border-danger/35`}
    >
      <h2 id="replace-data-title" className={`${HEADING} mb-1`}>
        {t('settings.replace.title')}
      </h2>
      <div className="flex items-center gap-3 border-b border-border py-2 text-sm">
        <div className="flex-1">
          <b className="block text-md">{t('settings.demo.reload')}</b>
          <span className="text-fg-2">
            {t('settings.demo.reloadHelp', { currency: currencyName(currency) })}{' '}
            {hasFile && t('settings.demo.reloadHelpBackup')}
          </span>
        </div>
        {/* Off by `aria-disabled` while a backup runs, as `BackupSection`: it keeps the focus
            (DR6-186). */}
        <Button
          variant="danger"
          size="sm"
          aria-disabled={busy || undefined}
          onClick={() => setConfirming('reload')}
        >
          {t('settings.demo.reloadOpen')}
        </Button>
      </div>
      <div className="flex items-center gap-3 py-2 text-sm">
        <div className="flex-1">
          <b className="block text-md">{t('settings.startOver.title')}</b>
          <span className="text-fg-2">
            {t(hasFile ? 'settings.startOver.help' : 'settings.startOver.helpWeb')}
          </span>
        </div>
        <Button
          variant="danger"
          size="sm"
          aria-disabled={busy || undefined}
          onClick={() => setConfirming('startOver')}
        >
          {t('settings.startOver.open')}
        </Button>
      </div>
      {outcome?.ok && (
        <p role="status" className="m-0 py-1 text-sm text-ok">
          {t('settings.demo.done', { date: outcome.anchor })}{' '}
          {outcome.backup && t('settings.demo.doneBackup', { file: outcome.backup })}
        </p>
      )}
      {outcome?.ok === false && (
        <p role={told ? 'status' : 'alert'} className={`m-0 text-sm text-danger ${RED_BLOCK}`}>
          {outcome.message}
        </p>
      )}
      {confirming === 'reload' && (
        <ReloadDialog
          onClose={(result) => {
            setConfirming(null);
            if (result) onNotice(result);
          }}
        />
      )}
      {confirming === 'startOver' && (
        <StartOverDialog
          onClose={(message) => {
            setConfirming(null);
            if (message) onNotice({ ok: false, message });
          }}
        />
      )}
    </section>
  );
}

/**
 * Mockup 10c: what is replaced, type the confirmation word, then back up (exe) and reload. The data
 * is counted once, when the dialog opens: the new data swapped in before it closes is not what
 * the sentence names.
 */
function ReloadDialog({ onClose }: { onClose: (outcome?: Outcome) => void }) {
  const data = useAppData();
  const [counts] = useState(() => data.counts());
  // Follows the day while the dialog stays open past midnight (DR-30).
  const anchor = formatDate(useToday());

  const reload = async () => {
    try {
      // The day the data was really anchored on: the backup may have run past midnight.
      const reloaded = await data.reloadDemoData();
      onClose({ ok: true, anchor: formatDate(reloaded.anchor), backup: reloaded.backup });
    } catch (error) {
      const unsaved = isUnsavedChangesError(error);
      onClose({
        ok: false,
        message: t(unsaved ? 'settings.demo.failedUnsaved' : 'settings.demo.failed'),
      });
    }
  };

  return (
    <ConfirmWordDialog
      title={t('settings.demo.confirmTitle')}
      word={t('settings.demo.confirmWord')}
      confirmLabel={t(data.hasFile ? 'settings.demo.confirmWithBackup' : 'settings.demo.confirm')}
      runningLabel={t('settings.demo.running')}
      run={reload}
      onClose={() => onClose()}
    >
      <p className="m-0">
        {t('settings.demo.confirmBody', {
          customers: counts.customers,
          appointments: counts.appointments,
          policies: counts.policies,
          date: anchor,
        })}
      </p>
      <p className="m-0 text-fg-2">
        {t(data.hasFile ? 'settings.demo.confirmBackup' : 'settings.demo.confirmWeb')}
      </p>
    </ConfirmWordDialog>
  );
}
