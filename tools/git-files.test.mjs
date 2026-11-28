/* global process */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { filesOnDisk, gitEnv, scratchRepo } from './git-files.mjs';

/** Runs `run` with `vars` in the environment of this process, then puts the old values back. */
function withEnv(vars, run) {
  const before = Object.keys(vars).map((name) => [name, process.env[name]]);
  Object.assign(process.env, vars);
  try {
    return run();
  } finally {
    for (const [name, value] of before) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

describe('filesOnDisk', () => {
  let repo;
  beforeAll(() => {
    repo = scratchRepo();
  });
  afterAll(() => repo && rmSync(repo, { recursive: true, force: true }));

  // Without both, a listing that lost `-z` or the filter would still pass the cases below and
  // those of the listings that use it.
  it('runs on a repo where a plain listing quotes a name outside ASCII and has a deleted file', () => {
    const options = { cwd: repo, encoding: 'utf8', env: gitEnv() };
    const plain = execFileSync('git', ['ls-files'], options).split('\n');
    expect(plain).toContain('"e2e/ghi-ch\\303\\272.spec.ts"');
    expect(plain).toContain('e2e/gone.spec.ts');
  });

  it('lists the index as on disk: a name outside ASCII as it is, no file deleted', () => {
    expect(filesOnDisk(repo)).toEqual([
      'a.ts',
      'e2e/README.md',
      'e2e/ghi-chú.spec.ts',
      'e2e/support.ts',
    ]);
  });

  it('passes options and pathspecs on to git', () => {
    expect(filesOnDisk(repo, ['--others', '--exclude-standard'])).toEqual(['e2e/new.ts']);
    expect(filesOnDisk(repo, ['--', 'e2e/*.spec.ts'])).toEqual(['e2e/ghi-chú.spec.ts']);
  });

  // A test run from a git hook has GIT_DIR and the like of the repo of the hook (review #1594).
  describe('the git of a repo a test makes', () => {
    let dir;
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'p2c-git-env-'));
    });
    afterEach(() => rmSync(dir, { recursive: true, force: true }));

    it('gitEnv copies the environment without the variables that name a repo, in any case', () => {
      const listed = execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' });
      const names = listed.trim().split(/\s+/);
      expect(names).toEqual(expect.arrayContaining(['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']));
      const set = names.map((name, at) => [at % 2 ? name.toLowerCase() : name, 'x']);
      withEnv({ ...Object.fromEntries(set), GIT_CONFIG_GLOBAL: 'kept' }, () => {
        const before = { ...process.env };
        const others = Object.keys(before).filter((name) => !names.includes(name.toUpperCase()));
        expect(others.length).toBe(Object.keys(before).length - names.length);
        expect(others.map((name) => name.toUpperCase())).toContain('PATH');
        expect(Object.keys(gitEnv())).toEqual(others);
        expect(gitEnv().GIT_CONFIG_GLOBAL).toBe('kept');
        expect({ ...process.env }).toEqual(before);
      });
    });

    it('scratchRepo makes its repo and leaves the repo of GIT_DIR as it was', () => {
      const git = (...args) => execFileSync('git', args, { cwd: dir, env: gitEnv() });
      git('init', '--quiet');
      writeFileSync(join(dir, 'kept.txt'), '');
      git('add', 'kept.txt');
      const state = () => ['config', 'index'].map((file) => readFileSync(join(dir, '.git', file)));
      const before = state();
      const local = { GIT_DIR: join(dir, '.git'), GIT_WORK_TREE: dir };
      const made = withEnv({ ...local, GIT_INDEX_FILE: join(dir, '.git', 'index') }, scratchRepo);
      try {
        expect(filesOnDisk(made)).toEqual(filesOnDisk(repo));
        expect(filesOnDisk(made, ['--others'])).toEqual(['e2e/new.ts']);
      } finally {
        rmSync(made, { recursive: true, force: true });
      }
      expect(state()).toEqual(before);
    });

    it('scratchRepo removes its folder when a step fails', () => {
      writeFileSync(join(dir, 'broken.gitconfig'), '[broken\n');
      const temp = mkdtempSync(join(dir, 'temp-'));
      const env = { GIT_CONFIG_GLOBAL: join(dir, 'broken.gitconfig') };
      const run = () => withEnv({ ...env, TEMP: temp, TMP: temp, TMPDIR: temp }, scratchRepo);
      expect(run).toThrow(/bad config/);
      expect(readdirSync(temp)).toEqual([]);
    });
  });
});
