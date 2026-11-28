import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { filesOnDisk, scratchRepo } from './git-files.mjs';

describe('filesOnDisk', () => {
  let repo;
  beforeAll(() => {
    repo = scratchRepo();
  });
  afterAll(() => rmSync(repo, { recursive: true, force: true }));

  // Without both, a listing that lost `-z` or the filter would still pass the cases below and
  // those of the listings that use it.
  it('runs on a repo where a plain listing quotes a name outside ASCII and has a deleted file', () => {
    const plain = execFileSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8' }).split('\n');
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
});
