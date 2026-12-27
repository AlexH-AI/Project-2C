import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { parseDate } from '@p2c/domain';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { tauriOpenCode } from './data/ai-tauri';
import {
  openAppData,
  startAppData,
  type AppData,
  type OpenAppDataOptions,
  type StartedApp,
  type StartOver,
} from './data/app-data';
import { demoCurrencyOf, fetchDemoSnapshot, setupAskedOf } from './data/demo-snapshot';
import { tauriStorage } from './data/tauri-storage';
import { t } from './i18n';
import { appLanguage, readStoredLanguage, setDataCurrency } from './i18n/language';
import { blockReload } from './shell/block-reload';
import { loadedAgain, pageWindow } from './shell/close-guard';
import { platformMark, windowBackdrop } from './shell/platform';
import { DEFAULT_ROUTE, routeToHash } from './shell/routes';
import { startupErrorPage } from './shell/StartupError';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');
const root = createRoot(rootElement);
const render = (node: ReactNode) => root.render(<StrictMode>{node}</StrictMode>);

// A new database gets simulated data anchored today; e2e builds pin the day (spec §7).
const pinnedDay = parseDate(String(import.meta.env.VITE_DEMO_ANCHOR ?? ''));
// Web mode opens the simulated data of another currency on request, `?demo=USD` (e2e,
// `pnpm dev:web`); the exe never does (ADR-0018 §7).
const demoCurrency = demoCurrencyOf(window.location.search, isTauri());
// The exe's first start waits for the setup of a new database (ADR-0018 §7, G-08b). e2e builds pin
// a day: there the exe's stand-in (`asExe` of e2e/support.ts) opens the simulated data at once, its
// first save queued, as the exe did before the setup, so the cases written for that start keep it.
const exeSetup = isTauri() && !pinnedDay;
// Web mode, and the stand-in, start at the setup on request, `?setup` (e2e of its screens: the
// stand-in's with its storage, whose save can fail); the exe ignores it.
const setup = setupAskedOf(window.location.search, exeSetup);

// The machine's language until the data opens (ADR-0018 §1); `index.html` says `vi`.
document.documentElement.lang = appLanguage();
// The system of the webview, set once before anything is drawn: the "loading" line, the screens
// and the startup error page all take the tokens of that system (VA1).
document.documentElement.dataset.os = platformMark();
// The exe's window is transparent over the material of its system (VA5): the page lets that
// through, or paints the whole window where there is none (Windows 10). Until the mark is set the
// page is solid, as in web mode, which has no window and no mark.
if (isTauri()) {
  void windowBackdrop().then((backdrop) => {
    document.documentElement.dataset.backdrop = backdrop;
  });
}

/** The exe's window; web mode has none. */
const appWindow = isTauri() ? pageWindow(getCurrentWindow()) : undefined;
// Loaded again, the page answers the window's X from here on. On the first load nothing listens
// until the app shows, so the system closes the window without waiting for the page.
if (loadedAgain(performance.getEntriesByType('navigation'))) appWindow?.listen();

render(<p className="px-6 py-8 text-sm text-fg-2">{t('startup.loading')}</p>);

if (isTauri()) blockReload(window);

// The exe keeps the database in the data folder of its platform and mode (ADR-0019 §2); web mode
// keeps it in memory (ADR-0016).
const storage = isTauri() ? tauriStorage(invoke) : undefined;

// Opened once, outside React: StrictMode would otherwise open (and back up) the file twice.
// The exe backs the file up once it opened, then saves (DR-51).
async function start(): Promise<ReactNode> {
  const options: OpenAppDataOptions = {
    storage,
    locateFile: () => wasmUrl,
    today: pinnedDay ? () => pinnedDay : undefined,
    demoCurrency,
    // e2e serves the pinned day's data already seeded (DR-79), in VND, USD and EUR; without the
    // file the app seeds. The exe's stand-in opens it too (T-481): seeding in the page now and then
    // fails on Playwright's WebKit (DS-10). Only e2e builds pin a day, so the exe itself seeds on
    // its first start.
    snapshot: pinnedDay ? (day, currency) => fetchDemoSnapshot(day, currency) : undefined,
    // OpenCode needs Rust; web mode runs the Mock only (spec Phase 5 §4.1).
    ai: isTauri() ? { opencode: tauriOpenCode(invoke) } : undefined,
    setup,
    onStartOver: (startOver) => void startOverOn(startOver).then(render, failed),
  };
  const started: StartedApp =
    setup || exeSetup
      ? await startAppData(options)
      : { kind: 'data', data: await openAppData(options) };
  if (started.kind === 'data') {
    // The language goes with the currency of the data (ADR-0018 §1).
    setDataCurrency(started.data.currency);
    return appOn(started.data);
  }
  // The setup's screens draw outside the app, as the startup error page does; `finish` sets the
  // language, then the app loads on the data it opened. A setup that fails stays on its screen.
  const { SetupScreen } = await import('./setup/SetupScreen');
  return (
    <SetupScreen
      setup={started.setup}
      stored={readStoredLanguage()}
      machine={navigator.language}
      onOpen={(data) => {
        toOverview();
        void appOn(data).then(render, failed);
      }}
    />
  );
}

/** The setup ends on Tổng quan (mockup #wizard), whatever screen this machine showed last. */
const toOverview = () => history.replaceState(history.state, '', routeToHash(DEFAULT_ROUTE));

/** The app on screen (`appOn`), and how many it opened: each new data gets an app of its own. */
let shown: ReactElement | undefined;
let opened = 0;

/**
 * The app, and over it the setup of Thiết lập lại while it shows: the app stays mounted under it,
 * hidden, so Quay về finds it as it was, its Góc nhìn and its jobs in the background included.
 */
const withApp = (cover?: ReactNode) => (
  <>
    <div key="app" className={cover ? 'hidden' : 'contents'}>
      {shown}
    </div>
    {cover}
  </>
);

/**
 * Thiết lập lại từ đầu (G-09a): its setup over the app, the language in use picked at its first
 * step. Quay về takes it away, the app as it was. Bắt đầu saved the new file: the exe opens it again,
 * as Settings → Language reloads (ADR-0018 §1); web mode, whose data lives in the page, opens a new
 * app on it. So does the exe when the language chosen could not be stored, which a reload would lose
 * (review of PR 1889). That app speaks the language of its data: labels are read as drawn, never as
 * a module loads, and what a module keeps of the app before stays with it (T-630).
 */
async function startOverOn({ setup, backup, back, languageStored }: StartOver): Promise<ReactNode> {
  const { SetupScreen } = await import('./setup/SetupScreen');
  return withApp(
    <SetupScreen
      setup={setup}
      stored={appLanguage()}
      machine={navigator.language}
      restart={{
        backup,
        onBack: () => {
          back();
          document.documentElement.lang = appLanguage();
          render(withApp());
        },
      }}
      onOpen={(data) => {
        toOverview();
        if (data.hasFile && languageStored()) window.location.reload();
        else void appOn(data).then(render, failed);
      }}
    />,
  );
}

async function appOn(data: AppData): Promise<ReactNode> {
  // Read by the perf probe (e2e/perf): opening the app, from the page's start to its data.
  performance.mark('p2c:data-open');
  // The screens load only now, once the language is set as the data opened (`setDataCurrency`, or
  // the setup's `finish`): their labels are read in it as they are drawn.
  document.documentElement.lang = appLanguage();
  const { App } = await import('./App');
  shown = <App key={++opened} data={data} appWindow={appWindow} />;
  return withApp();
}

// The page names the data folder Rust chose, when it could choose one (review of PR 1348).
const failed = async (error: unknown) => {
  // It tells to close the window, so it answers on any load (DR6-221).
  appWindow?.listen();
  render(await startupErrorPage(error, storage));
};
start().then(render, failed);
