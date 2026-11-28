/* global process */
// The files `git ls-files` lists, as they are on disk, for the size report and for the checks of
// tools/ tests that read every file of a kind; and the repo their cases run on (review #1557).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * The paths `git ls-files <args>` lists in the repo at `root`, from its root, as on disk: `-z`
 * keeps a name outside ASCII unquoted, and a tracked file deleted but not staged, which git still
 * lists, is left out (review #1513).
 */
export function filesOnDisk(root, args = []) {
  const options = { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 };
  return execFileSync('git', ['ls-files', '-z', ...args], options)
    .split('\0')
    .filter((path) => path && existsSync(join(root, path)));
}

let localVars;

/**
 * The environment for git on a repo a test makes: that of this process without the variables that
 * name the repo of the caller (`git rev-parse --local-env-vars`, in any letter case as Windows
 * reads them). With `GIT_DIR` set, as in a git hook, git would write to that repo (review #1594).
 */
export function gitEnv() {
  localVars ??= execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' })
    .toUpperCase()
    .split(/\s+/);
  const others = ([name]) => !localVars.includes(name.toUpperCase());
  return Object.fromEntries(Object.entries(process.env).filter(others));
}

/**
 * A git repo in a new folder under the system temp folder, for the cases of a listing (review
 * #1557): `a.ts`, `e2e/README.md`, `e2e/ghi-chú.spec.ts`, `e2e/support.ts` and `e2e/gone.spec.ts`
 * in the index, the last deleted from disk and not staged; `e2e/new.ts` not added. A clean
 * checkout, as on CI, has neither a deleted file nor a name outside ASCII. Git quotes that name
 * unless `-z`: `core.quotePath` is set here, whatever the machine sets. The caller removes the
 * folder; a step that fails removes it here.
 */
export function scratchRepo() {
  const root = mkdtempSync(join(tmpdir(), 'p2c-git-files-'));
  try {
    return fill(root);
  } catch (error) {
    rmSync(root, { recursive: true, force: true });
    throw error;
  }
}

function fill(root) {
  const git = (...args) => execFileSync('git', args, { cwd: root, env: gitEnv(), stdio: 'pipe' });
  git('init', '--quiet');
  git('config', 'core.quotePath', 'true');
  mkdirSync(join(root, 'e2e'));
  const added = [
    'a.ts',
    'e2e/README.md',
    'e2e/ghi-chú.spec.ts',
    'e2e/support.ts',
    'e2e/gone.spec.ts',
  ];
  for (const file of [...added, 'e2e/new.ts']) writeFileSync(join(root, file), '');
  git('add', '--', ...added);
  rmSync(join(root, 'e2e/gone.spec.ts'));
  return root;
}
