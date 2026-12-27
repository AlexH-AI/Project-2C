// The contract between `tauri-storage.ts` and the Rust commands (DR-55): each side is otherwise
// tested only against its own copy, and a renamed command or argument shows only in the exe.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { AI_MODELS } from '@p2c/ai';
import { describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { tauriOpenCode } from './ai-tauri';
import {
  ACCESS_DENIED,
  ALREADY_OPEN,
  DATA_DIR_UNREACHABLE,
  DISK_FULL,
  FILE_IN_USE,
  FOLDER_READ_ONLY,
  READ_ONLY,
  dataPaths,
  tauriStorage,
} from './tauri-storage';

const rust = (file: string) =>
  readFileSync(new URL(`../../src-tauri/src/${file}`, import.meta.url), 'utf8');
const lib = rust('lib.rs');
const storage = rust('storage.rs');
const ai = rust('ai.rs');

/**
 * The AI commands (spec Phase 5 §5.1, §5.4) and the camelCase arguments the webview sends.
 */
const AI_COMMANDS: Record<string, string[]> = {
  ai_complete: ['sessionId', 'plan', 'model', 'reasoning', 'messages', 'maxTokens'],
  ai_key_set: ['key'],
  ai_key_delete: [],
  ai_key_status: [],
  open_chatgpt: [],
};

interface Call {
  command: string;
  args: unknown;
  headers: Record<string, string>;
}

/** Every command the app invokes, one call per storage port method. */
async function calls(): Promise<Call[]> {
  const invoke = vi.fn().mockResolvedValue(new ArrayBuffer(0));
  const port = tauriStorage(invoke, () => 0, 'page-1');
  await port.load();
  await port.save(new Uint8Array([1]));
  await port.backup();
  await port.writeExport('a.xlsx', new Uint8Array([1]));
  await port.latestBackup();
  await port.openFolder('exports');
  await port.dataFolder();
  return invoke.mock.calls.map(([command, args, options]) => ({
    command: command as string,
    args,
    headers: (options as { headers?: Record<string, string> } | undefined)?.headers ?? {},
  }));
}

/** The registered commands, in `generate_handler!`. */
const handlers = () =>
  /generate_handler!\[([^\]]*)\]/
    .exec(lib)![1]!
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

/** The source of a command, from its `fn` to the closing brace at the start of a line. */
const commandSource = (command: string) =>
  new RegExp(`fn ${command}\\(.*?\\n\\}`, 's').exec(lib)?.[0];

/** Splits at the commas outside `<…>`, `(…)` and `[…]`, so a type like `(u8, u8)` stays whole. */
const splitTopLevel = (list: string) => {
  const parts = [''];
  let depth = 0;
  for (const char of list) {
    if ('<(['.includes(char)) depth++;
    if ('>)]'.includes(char)) depth--;
    if (char === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
};

/** The parameters of a command with their types: everything between `fn name(` and `) ->`. */
const parameters = (command: string) =>
  splitTopLevel(new RegExp(`fn ${command}\\((.*?)\\)\\s*->`, 's').exec(lib)![1]!).map(
    (parameter) => {
      const colon = parameter.indexOf(':');
      return { name: parameter.slice(0, colon).trim(), type: parameter.slice(colon + 1).trim() };
    },
  );

const camel = (snake: string) =>
  snake.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

/** The value of a `&str` constant in a Rust file. */
const rustString = (source: string, name: string) =>
  new RegExp(`const ${name}: &str = "([^"]*)";`).exec(source)?.[1];

describe('the JS ↔ Rust storage contract', () => {
  it('invokes exactly the commands Rust registers', async () => {
    const invoked = (await calls()).map(({ command }) => command);
    const fileCommands = handlers().filter((command) => !(command in AI_COMMANDS));
    expect(fileCommands).toHaveLength(7);
    expect([...invoked].sort()).toEqual([...fileCommands].sort());
    for (const command of invoked) {
      expect(lib, command).toMatch(
        new RegExp(`#\\[tauri::command[^\\]]*\\]\\s*(async )?fn ${command}\\(`),
      );
    }
  });

  it('sends JSON arguments under the camelCase names of the Rust parameters', async () => {
    for (const { command, args } of await calls()) {
      const expected = parameters(command).map(({ name }) => camel(name));
      if (args instanceof Uint8Array) {
        // A raw body: the command reads the request itself.
        expect(parameters(command), command).toEqual([{ name: 'request', type: "Request<'_>" }]);
      } else {
        expect(Object.keys(args ?? {}).sort(), command).toEqual(expected.sort());
      }
    }
  });

  it('sends each header under the name the command reads', async () => {
    const headers = new Map(
      [...lib.matchAll(/const (\w+_HEADER): &str = "([^"]*)";/g)].map(([, name, value]) => [
        value!,
        name!,
      ]),
    );
    const sent = (await calls()).filter((call) => Object.keys(call.headers).length > 0);
    expect(sent.map(({ command }) => command).sort()).toEqual(['db_save', 'export_write']);
    for (const { command, headers: sentHeaders } of sent) {
      for (const header of Object.keys(sentHeaders)) {
        const constant = headers.get(header);
        expect(constant, `${command}: ${header}`).toBeDefined();
        expect(commandSource(command), `${command}: ${header}`).toContain(
          `header(&request, ${constant})`,
        );
      }
    }
  });

  it('matches the error messages Rust sends', () => {
    expect(rustString(storage, 'ALREADY_OPEN')).toBe(ALREADY_OPEN);
    expect(rustString(storage, 'DISK_FULL')).toBe(DISK_FULL);
    expect(rustString(storage, 'FILE_IN_USE')).toBe(FILE_IN_USE);
    expect(rustString(storage, 'ACCESS_DENIED')).toBe(ACCESS_DENIED);
    expect(rustString(storage, 'READ_ONLY')).toBe(READ_ONLY);
    expect(rustString(storage, 'FOLDER_READ_ONLY')).toBe(FOLDER_READ_ONLY);
    expect(rustString(storage, 'DATA_DIR_UNREACHABLE')).toBe(DATA_DIR_UNREACHABLE);
  });

  it('gives the startup page the errors of the data folder it tells apart (review of PR 1348)', () => {
    expect(commandSource('db_open')).toContain('let dir = opened_dir(platform::data_dir())?;');
  });

  it('gives the startup page the storage of the exe, which names the data folder (review of PR 1362)', () => {
    const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
    expect(main).toContain('const storage = isTauri() ? tauriStorage(invoke) : undefined;');
    expect(main).toContain('render(await startupErrorPage(error, storage))');
  });

  it('reads an empty reply of db_open as a first start, which Rust sends for no file', () => {
    expect(commandSource('db_open')).toContain('Response::new(bytes.unwrap_or_default())');
  });

  it('names the file and the backups folder in the data folder as Rust does', () => {
    expect(dataPaths('D:\\data')).toEqual({
      file: `D:\\data\\${rustString(storage, 'DB_FILE')}`,
      backups: `D:\\data\\${rustString(storage, 'BACKUP_DIR')}\\`,
    });
  });
});

/** Every AI command the app invokes, one call per client method. */
async function aiCalls(): Promise<{ command: string; args: unknown }[]> {
  const invoke = vi.fn().mockResolvedValue(null);
  const client = tauriOpenCode(invoke);
  await client.keyStatus();
  await client.setKey('sk-1');
  await client.deleteKey();
  await client.openChatGpt();
  await client
    .adapter('GO')
    .complete({ sessionId: 's-1', model: 'glm-5.3', reasoning: null, messages: [], maxTokens: 1 });
  return invoke.mock.calls.map(([command, args]) => ({ command: command as string, args }));
}

describe('the JS ↔ Rust AI contract', () => {
  it('invokes the AI commands under the camelCase names of their Rust parameters', async () => {
    const calls = await aiCalls();
    expect(calls.map(({ command }) => command).sort()).toEqual(Object.keys(AI_COMMANDS).sort());
    for (const { command, args } of calls) {
      expect(Object.keys(args ?? {}).sort(), command).toEqual([...AI_COMMANDS[command]!].sort());
    }
  });

  it('registers each AI command with the arguments of spec §5.1', () => {
    for (const [command, args] of Object.entries(AI_COMMANDS)) {
      expect(handlers(), command).toContain(command);
      expect(lib, command).toMatch(
        new RegExp(`#\\[tauri::command[^\\]]*\\]\\s*(async )?fn ${command}\\(`),
      );
      expect(
        parameters(command).map(({ name }) => camel(name)),
        command,
      ).toEqual(args);
    }
  });

  it('sends the error codes packages/ai knows, plus the ChatGPT web one', () => {
    const errors = readFileSync(
      new URL('../../../../packages/ai/src/errors.ts', import.meta.url),
      'utf8',
    );
    const known = [.../AI_ERROR_CODES = \[([^\]]*)\]/.exec(errors)![1]!.matchAll(/'(\w+)'/g)].map(
      ([, code]) => code!,
    );
    const sent = [...ai.matchAll(/const (AI_\w+): &str = "([^"]*)";/g)].map(([, name, code]) => {
      expect(code).toBe(name);
      return code!;
    });
    // `open_chatgpt` fails only with `AI_OPEN_BROWSER`: the panel shows its message for any failure.
    expect(sent.sort()).toEqual([...known, 'AI_OPEN_BROWSER'].sort());
  });

  // The URL is picked here only: the Rust cases of each platform pass `CHATGPT_URL` in themselves.
  it('opens chatgpt.com, the fixed URL of open_chatgpt', () => {
    expect(commandSource('open_chatgpt')).toContain('platform::open_url(ai::CHATGPT_URL)');
  });

  // A ceiling moved on one side only shows in the exe: `AI_BAD_REQUEST` for every call (DR6-61).
  it('asks no more max_tokens than Rust takes, and counts the messages to the ceiling Rust has', () => {
    const number = (source: string, pattern: RegExp) =>
      Number(pattern.exec(source)![1]!.replaceAll('_', ''));
    const prompts = new URL('../../../../packages/ai/src/prompts/', import.meta.url);
    const maxTokens = readdirSync(prompts)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .flatMap((file) => [
        ...readFileSync(new URL(file, prompts), 'utf8').matchAll(/maxTokens: ([\d_]+),/g),
      ])
      .map(([, value]) => Number(value!.replaceAll('_', '')));
    // analysis, discovery, extraction and Kiểm tra kết nối.
    expect(maxTokens).toHaveLength(4);
    expect(Math.max(...maxTokens)).toBeLessThanOrEqual(
      number(ai, /const MAX_TOKENS: \w+ = ([\d_]+);/),
    );
    const run = readFileSync(
      new URL('../../../../packages/ai/src/run.ts', import.meta.url),
      'utf8',
    );
    expect(number(run, /const MAX_MESSAGE_CHARS = ([\d_]+);/)).toBe(
      number(ai, /const MAX_MESSAGE_CHARS: \w+ = ([\d_]+);/),
    );
  });

  // A model Rust refuses by name fails every call in the exe only: `AI_BAD_REQUEST` (DR6-88).
  it('names every model of Settings → AI as Rust takes it', () => {
    // `check` in ai.rs: 1 to MAX_MODEL_CHARS ASCII letters, digits and the bytes of one `b"…"`.
    const max = /const MAX_MODEL_CHARS: \w+ = ([\d_]+);/.exec(ai)![1]!.replaceAll('_', '');
    const modelBytes =
      /\.model\s*\.bytes\(\)\s*\.all\(\|byte\| byte\.is_ascii_alphanumeric\(\) \|\| b"([^"]*)"/;
    const others = modelBytes.exec(ai)![1]!.replace(/[\\\]^-]/g, '\\$&');
    const rule = new RegExp(`^[A-Za-z0-9${others}]{1,${max}}$`);
    expect(AI_MODELS.length).toBeGreaterThan(0);
    for (const { id } of AI_MODELS) expect(id, id).toMatch(rule);
    expect('qwen3.5+').not.toMatch(rule);
  });

  it('types the answer of ai_complete as Rust sends it, null where Rust has an Option', () => {
    const adapter = readFileSync(
      new URL('../../../../packages/ai/src/adapter.ts', import.meta.url),
      'utf8',
    );
    const rustFields = [
      .../pub struct Completion \{([^}]*)\}/.exec(ai)![1]!.matchAll(/pub (\w+): ([^,]+),/g),
    ].map(([, name, type]) => [camel(name!), type!.startsWith('Option<')]);
    const tsFields = [
      .../interface AiCompletion \{([^}]*)\}/
        .exec(adapter)![1]!
        .matchAll(/readonly (\w+)\??: ([^;]+);/g),
    ].map(([, name, type]) => [name, type!.includes('| null')]);
    expect(tsFields).toEqual(rustFields);
    expect(rustFields).toEqual([
      ['content', false],
      ['promptTokens', true],
      ['completionTokens', true],
      ['finishReason', true],
    ]);
  });
});

const desktop = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const tauriConf = () =>
  JSON.parse(desktop('src-tauri/tauri.conf.json')) as {
    productName: string;
    version: string;
    identifier: string;
    app: {
      windows: { label: string; title: string }[];
      security: { csp: string };
      macOSPrivateApi?: boolean;
    };
  };

/** Every value the webview imports from `@tauri-apps/api`, as `module: name`, type imports aside. */
function tauriImports(): string[] {
  const src = new URL('../', import.meta.url);
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
  );
  // Each mention of `@tauri-apps/` is an import of that form, a type one too: `import * as`, a
  // default or dynamic import, double quotes would be one this does not read (WBR6-B2).
  const code = (file: string) => {
    const text = readFileSync(new URL(file.replaceAll('\\', '/'), src), 'utf8');
    const read = text.match(/^import (?:type )?\{[^}]*\} from '@tauri-apps\/api\/\w+';/gm);
    expect(text.split('@tauri-apps/').length - 1, file).toBe(read?.length ?? 0);
    return text;
  };
  return files.flatMap((file) =>
    [...code(file).matchAll(/^import \{([^}]*)\} from '@tauri-apps\/api\/(\w+)';/gm)].flatMap(
      ([, names, module]) =>
        names!
          .split(',')
          .map((name) => name.trim())
          .filter((name) => name && !name.startsWith('type '))
          .map((name) => `${module}: ${name}`),
    ),
  );
}

/** A release version, 1.0.0 or later; a pre-release (`-rc.1`) or build (`+…`) suffix is semver too. */
const RELEASE = /^[1-9]\d*\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

describe('the release configuration (DR6-12…14)', () => {
  it('gives package.json, tauri.conf.json and Cargo.toml one version, 1.0.0 or later', () => {
    const { version } = JSON.parse(desktop('package.json')) as { version: string };
    const cargo = /^\[package\][^[]*^version = "([^"]+)"$/m.exec(desktop('src-tauri/Cargo.toml'));
    expect([tauriConf().version, cargo?.[1]]).toEqual([version, version]);
    // All three back at the 0.1.0 of the template would still agree (DR6-12, DR6-88).
    expect(version).toMatch(RELEASE);
  });

  it('takes a pre-release of 1.0.0 or later as a release version, not one before 1.0.0', () => {
    for (const version of ['1.0.0', '1.1.0-rc.1', '2.0.0-beta.2+build.5', '1.0.1+20261025']) {
      expect(version).toMatch(RELEASE);
    }
    for (const version of ['0.1.0', '0.9.0-rc.1', '1.0', '1.0.0-', '01.0.0', 'v1.0.0']) {
      expect(version).not.toMatch(RELEASE);
    }
  });

  // The exe's name and its window's first title show only in the exe, where e2e does not run, and
  // `<title>` only until the first screen names the page: a rename that misses one of them would
  // stay green (review of PR 861).
  it('names the app as the sidebar does: the exe, its window, the page and the crate', () => {
    const name = t('app.title');
    const { productName, app } = tauriConf();
    expect(productName).toBe(name);
    expect(app.windows.map(({ title }) => title)).toEqual([name]);
    expect(/<title>([^<]*)<\/title>/.exec(desktop('index.html'))?.[1]).toBe(name);
    expect(/^description = "([^"]*)"$/m.exec(desktop('src-tauri/Cargo.toml'))?.[1]).toContain(name);
  });

  it('builds the Rust library only as the rlib the exe links', () => {
    expect(desktop('src-tauri/Cargo.toml')).toMatch(/^crate-type = \["rlib"\]$/m);
  });

  // What the exe grants the webview is checked on the build itself, in CI after the build of each
  // platform (tools/check-capabilities.mjs; DR6-204). This case keeps what no build shows: the
  // imports that need a permission, the files a build reads, the Rust code.
  it('allows the webview only the Tauri commands it uses', () => {
    // A new import may need a new permission in capabilities/default.json.
    expect([...new Set(tauriImports())].sort()).toEqual([
      'core: invoke',
      'core: isTauri',
      'window: getCurrentWindow',
    ]);
    // The exe grants the webview each capability file under capabilities/, or instead those
    // `app.security.capabilities` lists. The web build e2e runs has no ACL (DR6-161).
    const src = new URL('../../src-tauri/', import.meta.url);
    const files = (dir: URL) => readdirSync(dir, { recursive: true, encoding: 'utf8' });
    expect(files(new URL('capabilities/', src))).toEqual(['default.json']);
    expect(tauriConf().app.security).not.toHaveProperty('capabilities');
    // Nor does the build script (build.rs: Cargo.toml names no other) read them from another
    // folder, `capabilities_path_pattern` of tauri-build, nor does the app take them from another
    // config or list, `generate_context!` with an argument, nor add one while it runs,
    // `Manager::add_capability` (feature `dynamic-acl`, on by default).
    expect(desktop('src-tauri/Cargo.toml')).not.toMatch(/^build\s*=/m);
    expect(desktop('src-tauri/build.rs')).not.toContain('capabilities_path_pattern');
    // Nor does a Cargo config hand the build a config to merge, `TAURI_CONFIG` in `[env]`. Cargo
    // reads `.cargo/config.toml` and `.cargo/config` from where it runs (src-tauri for `tauri
    // build`) up, and on Windows records a lower-case `tauri_config` with no value, so the CI
    // check reads none though the build takes it (review of PR 1342). Any case, the whole file.
    const repo = new URL('../../../../', import.meta.url);
    const folders = ['apps/desktop/src-tauri/', 'apps/desktop/', 'apps/', ''].map(
      (path) => new URL(path, repo),
    );
    expect(folders[0]!.href).toBe(src.href);
    for (const config of folders.flatMap((dir) =>
      ['config.toml', 'config'].map((file) => new URL(`.cargo/${file}`, dir)),
    )) {
      if (existsSync(config)) {
        expect(readFileSync(config, 'utf8'), config.href).not.toMatch(/tauri_config/i);
      }
    }
    const code = files(new URL('src/', src))
      .filter((file) => file.endsWith('.rs'))
      .map((file) => rust(file.replaceAll('\\', '/')));
    const contexts = code.flatMap((file) =>
      [...file.matchAll(/generate_context!\s*\(([^)]*)\)/g)].map(([, args]) => args),
    );
    expect(contexts).toEqual(['']);
    for (const file of code) {
      expect(file).not.toContain('add_capability');
    }
    // Tauri gives a capability to the windows it names, by label: the one window of the app.
    expect(tauriConf().app.windows.map(({ label }) => label)).toEqual(['main']);
    // Its whole object: `remote` would open it to web pages, another window would get it too.
    // CloseGuard: `onCloseRequested` listens for the close event (`pageWindow`, which never stops:
    // `allow-unlisten` is the other half of that call), then `destroy`.
    // AppShell: `setTitle` names the window after the screen. The drag regions of macOS (VA5:
    // `data-tauri-drag-region`, Tauri's own script): `start_dragging` moves the window,
    // `internal_toggle_maximize` zooms it on a double click. Briefing print (E4, Issue 1704): on macOS
    // Tauri's `webview` plugin shims `window.print()` via `plugin:webview|print`, which needs
    // `core:webview:allow-print`. The app's own commands need none.
    expect(JSON.parse(desktop('src-tauri/capabilities/default.json'))).toEqual({
      $schema: expect.any(String),
      identifier: 'default',
      description: expect.any(String),
      windows: ['main'],
      permissions: [
        'core:event:allow-listen',
        'core:event:allow-unlisten',
        'core:webview:allow-print',
        'core:window:allow-destroy',
        'core:window:allow-set-title',
        'core:window:allow-start-dragging',
        'core:window:allow-internal-toggle-maximize',
      ],
    });
  });

  // ⌘Q on macOS (DR6-214). No Rust test can touch the menu (menu.rs says why), CI opens no app, and
  // Tauri drops a shortcut it cannot read without a word.
  it('has Quit in the macOS menu close the main window, as its red button does', () => {
    const code = (file: string) => rust(file).replace(/^\s*\/\/.*$/gm, '');
    // Windows would show a menu bar in the window: each mention in lib.rs is for macOS.
    const lines = code('lib.rs').split('\n');
    const above = lines.flatMap((line, i) => (/\bmenu\b/.test(line) ? [lines[i - 1]?.trim()] : []));
    expect(above).toEqual(['#[cfg(target_os = "macos")]', '#[cfg(target_os = "macos")]']);
    const menu = code('menu.rs');
    expect(menu).toContain('Some("Cmd+Q")');
    expect(menu).toMatch(/let Some\(window\) = app\.get_webview_window\("main"\) else/);
    expect(menu).toContain('window.close()');
    expect(menu).not.toContain('destroy()');
  });

  // The window of each system (VA5, ADR-0013 appendix 11/11/2026 §2, §3), in tauri.conf.json, as
  // a platform's file only packs the app: the system's dark material under a page that lets it
  // through, glass on macOS, Mica on Windows 11 (each system takes the first effect it has). macOS:
  // the title bar over the page, no title, its three buttons inside the sidebar's pane; a
  // transparent window there is a private API, fine outside the Mac App Store only
  // (docs/design/nen-tang-mac-va-thuong-mai-hoa.md §7). Windows keeps its own title bar (kiểu B):
  // Snap Layouts on a drawn maximize button needs the app's own Win32 hit test.
  it('draws the window on the material of its system', () => {
    const { app } = tauriConf();
    expect(app.macOSPrivateApi).toBe(true);
    expect(desktop('src-tauri/Cargo.toml')).toMatch(
      /^tauri = \{ version = "2", features = \["macos-private-api"\] \}$/m,
    );
    expect(app.windows[0]).toMatchObject({
      theme: 'Dark',
      transparent: true,
      windowEffects: { effects: ['sidebar', 'micaDark'], state: 'followsWindowActiveState' },
      titleBarStyle: 'Overlay',
      hiddenTitle: true,
      trafficLightPosition: { x: 20, y: 24 },
    });
    expect(app.windows[0]).not.toHaveProperty('decorations');
  });

  // The installer and its uninstaller speak the language of Windows, Vietnamese or English (the
  // first for any other), and Windows names the publisher "Heritas" in its list of apps (review of PR 1340,
  // Owner 17/11/2026), not "heritas" taken from the identifier.
  it('gives the Windows installer Vietnamese and English, and the publisher Heritas', () => {
    const { bundle } = JSON.parse(desktop('src-tauri/tauri.windows.conf.json')) as {
      bundle: { publisher?: string; windows: { nsis: { languages?: string[] } } };
    };
    expect(bundle.publisher).toBe('Heritas');
    expect(bundle.windows.nsis.languages).toEqual(['Vietnamese', 'English']);
  });

  // Tauri merges the platform's file into tauri.conf.json (JSON merge patch), and the cases here
  // read tauri.conf.json alone: `app` (CSP, windows, capabilities), `identifier` or `version` in a
  // platform file would give that platform another app while they stay green (review of PR 1342).
  // So each file named like a Tauri config, in any case or format, is a platform's JSON that only
  // packs the app: the `.dmg` on macOS, the NSIS installer on Windows (ADR-0019 §5).
  it('lets the config of a platform only pack the app', () => {
    const platforms = readdirSync(new URL('../../src-tauri/', import.meta.url)).filter(
      (file) => /^tauri\b.*\.(?:json5?|toml)$/i.test(file) && file !== 'tauri.conf.json',
    );
    expect(platforms).toEqual(
      expect.arrayContaining(['tauri.macos.conf.json', 'tauri.windows.conf.json']),
    );
    for (const file of platforms) {
      expect(file).toMatch(/^tauri\.[a-z]+\.conf\.json$/);
      expect(Object.keys(JSON.parse(desktop(`src-tauri/${file}`))), file).toEqual([
        '$schema',
        'bundle',
      ]);
    }
  });

  // Tauri puts the CSP in the exe only: the web build e2e runs has none, so this is its one check.
  // Every directive is listed, as a looser script, image or font source, or a new directive, would
  // open the exe as much as another host would (DR6-138).
  it('keeps the CSP closed: no other host, no base URL, no form posted anywhere', () => {
    const directives = tauriConf()
      .app.security.csp.split(';')
      .map((directive) => directive.trim());
    expect(directives.sort()).toEqual([
      "base-uri 'none'",
      "connect-src 'self' ipc: http://ipc.localhost",
      "default-src 'self'",
      "font-src 'self' data:",
      "form-action 'none'",
      "img-src 'self' data:",
      "script-src 'self' 'wasm-unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
    ]);
  });

  // `com.heritas.lcrm` since Mac-2 (ADR-0019 §2): it names the data folder of the installed app and
  // of the macOS app, and WebView2's profile folder. A new one would start without what the webview
  // kept in the old, and leave the data in the old folder (DR6-138).
  it('keeps the identifier of the build', () => {
    expect(tauriConf().identifier).toBe('com.heritas.lcrm');
  });
});
