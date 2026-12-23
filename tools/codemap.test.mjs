/* global URL, process */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CODEMAP_PACKAGES } from './codemap-core.mjs';

const script = fileURLToPath(new URL('./codemap.mjs', import.meta.url));
let repo;

const put = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const codemap = (...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
    cwd: repo,
    encoding: 'utf8',
  });
  return { status, stdout, stderr };
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'codemap-'));
  for (const pkg of CODEMAP_PACKAGES) put(`${pkg}/CLAUDE.md`, '# Guide\n');
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe('node tools/codemap.mjs <package>', () => {
  it('prints every export of the package, however many, and writes nothing', () => {
    const names = Array.from({ length: 900 }, (_, i) => `someExport${i}`);
    put('packages/ai/src/a.ts', names.map((name) => `export const ${name} = 1;`).join('\n'));
    put('packages/ai/src/a.test.ts', 'export const inTest = 1;');
    const { status, stdout, stderr } = codemap('ai');
    expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
    expect(stdout).toBe(`## packages/ai\n\n- \`src/\`\n  - \`a.ts\` — ${names.join(', ')}\n`);
    expect(readFileSync(join(repo, 'packages/ai/CLAUDE.md'), 'utf8')).toBe('# Guide\n');
  });

  it('prints the packages in the order named, the app with its route table first', () => {
    put('packages/db/src/b.ts', 'export const b = 1;');
    put('apps/desktop/src/shell/routes.ts', "export const SECTIONS = ['home'] as const;");
    put('apps/desktop/src/routes/home-view.ts', 'export const rows = 1;');
    put(
      'apps/desktop/src/routes/Home.tsx',
      "import { rows } from './home-view';\nexport const Home = () => <p>{rows}</p>;",
    );
    put(
      'apps/desktop/src/routes/Screen.tsx',
      "import { Home } from './Home';\nexport function Screen({ route }) {\n  if (route.screen === 'home') return <Home />;\n}",
    );
    const { status, stdout } = codemap('desktop', 'db');
    expect(status).toBe(0);
    expect(stdout).toBe(
      [
        '## apps/desktop',
        '',
        '| route | screen | view |',
        '|---|---|---|',
        '| `home` | `src/routes/Home.tsx` | `src/routes/home-view.ts` |',
        '',
        '- `src/routes/`',
        '  - `Home.tsx` — Home',
        '  - `Screen.tsx` — Screen',
        '  - `home-view.ts` — rows',
        '- `src/shell/`',
        '  - `routes.ts` — SECTIONS',
        '',
        '## packages/db',
        '',
        '- `src/`',
        '  - `b.ts` — b',
        '',
      ].join('\n'),
    );
  });

  it.each([[[]], [['nope']], [['ai', 'nope']], [['--check', 'ai']], [['constructor']]])(
    'refuses %j with the usage, and prints no map',
    (args) => {
      put('packages/ai/src/a.ts', 'export const a = 1;');
      const { status, stdout, stderr } = codemap(...args);
      expect({ status, stdout }).toEqual({ status: 2, stdout: '' });
      expect(stderr).toContain('node tools/codemap.mjs <domain|db|ai|ui|desktop>');
    },
  );
});

describe('node tools/codemap.mjs --check', () => {
  it('passes while every package CLAUDE.md is within the limit, whatever the code exports', () => {
    put('packages/ai/src/a.ts', 'export const a = 1;');
    expect(codemap('--check').status).toBe(0);
  });

  it('fails naming each file over the limit and its length', () => {
    put('packages/ui/CLAUDE.md', 'x'.repeat(8001));
    const { status, stderr } = codemap('--check');
    expect(status).toBe(1);
    expect(stderr).toContain('packages/ui/CLAUDE.md: 8001 characters (max 8000)');
    expect(stderr).not.toContain('packages/db');
  });
});

describe('the CLAUDE.md files of this repo', () => {
  const guide = (pkg) =>
    readFileSync(fileURLToPath(new URL(`../${pkg}/CLAUDE.md`, import.meta.url)), 'utf8');

  it.each(CODEMAP_PACKAGES)('%s names the command and holds no generated map', (pkg) => {
    const name = pkg.slice(pkg.indexOf('/') + 1);
    expect(guide(pkg)).toContain(`node tools/codemap.mjs ${name}`);
    expect(guide(pkg)).not.toContain('codemap:start');
  });
});
