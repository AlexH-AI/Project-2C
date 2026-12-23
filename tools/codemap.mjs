/* global process */
// Prints the export map of a package from the code as it is (#287, T-682): every file of its src/
// with what it exports, and for the app the route → screen → view table first.
//
//   node tools/codemap.mjs <domain|db|ai|ui|desktop>...
//   node tools/codemap.mjs --check   exits 1 when the CLAUDE.md of a package is over its size limit
//                                    (part of pnpm verify)
//
// The map is not kept in the CLAUDE.md files: it grows with the code and they are loaded whole.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import {
  CODEMAP_PACKAGES,
  GUIDE_MAX,
  PACKAGE_DIRS,
  listExports,
  longGuides,
  parseSource,
  renderExportMap,
  renderRouteTable,
  screenComponents,
  sectionsOf,
  viewImports,
} from './codemap-core.mjs';

const read = (path) => readFileSync(path, 'utf8');
const isSource = (name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$|\.d\.ts$/.test(name);

/** Source files of `<pkg>/src` (no tests, no .d.ts), as package-relative POSIX paths. */
function sourceFiles(pkg) {
  return readdirSync(join(pkg, 'src'), { recursive: true })
    .map((p) => posix.join('src', p.split('\\').join('/')))
    .filter(isSource);
}

/** `from` imported by `file` (both package-relative), resolved to an existing .ts/.tsx file. */
function resolve(pkg, file, from) {
  const base = posix.join(posix.dirname(file), from);
  const hit = ['.ts', '.tsx'].map((ext) => base + ext).find((p) => existsSync(join(pkg, p)));
  if (!hit) throw new Error(`${pkg}/${file}: cannot resolve import ${from}`);
  return hit;
}

function routeTable(pkg) {
  const parse = (file) => parseSource(file, read(join(pkg, file)));
  const screenFile = 'src/routes/Screen.tsx';
  const rows = screenComponents(parse(screenFile)).map(({ screen, from }) => {
    const file = resolve(pkg, screenFile, from);
    const views = viewImports(parse(file)).map((v) => resolve(pkg, file, v));
    return { screen, file, views };
  });
  return renderRouteTable(sectionsOf(parse('src/shell/routes.ts')), rows);
}

function codemap(pkg) {
  const files = sourceFiles(pkg).map((path) => ({
    path,
    ...listExports(parseSource(path, read(join(pkg, path)))),
  }));
  const routes = pkg === PACKAGE_DIRS.get('desktop') ? `${routeTable(pkg)}\n\n` : '';
  return `## ${pkg}\n\n${routes}${renderExportMap(files)}\n`;
}

function check() {
  const paths = CODEMAP_PACKAGES.map((pkg) => `${pkg}/CLAUDE.md`);
  const long = longGuides(paths.map((path) => ({ path, text: read(path) })));
  for (const { path, length } of long) {
    process.stderr.write(
      `${path}: ${length} characters (max ${GUIDE_MAX}). Keep rules and pointers; what a spec says goes to the spec, what one file does to its comment.\n`,
    );
  }
  return long.length ? 1 : 0;
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--check') {
  process.exitCode = check();
} else if (args.length && args.every((name) => PACKAGE_DIRS.has(name))) {
  process.stdout.write(args.map((name) => codemap(PACKAGE_DIRS.get(name))).join('\n'));
} else {
  const names = [...PACKAGE_DIRS.keys()].join('|');
  process.stderr.write(
    `Usage: node tools/codemap.mjs <${names}>...\n       node tools/codemap.mjs --check\n`,
  );
  process.exitCode = 2;
}
