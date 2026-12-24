import { describe, expect, it } from 'vitest';
import {
  EXIT,
  STALE_HEAD_MS,
  SWITCH_AFTER_MS,
  ciState,
  fixState,
  heldFor,
  newestRealRun,
  parseArgs,
  prForIssue,
  reopensAt,
  report,
  reviewState,
  secondReviewState,
  statusLine,
  titleState,
  waitFor,
} from './auto-wait-core.mjs';
import { statusOf } from './neon-review-core.mjs';

const HEAD = 'abc1234def5678abc1234def5678abc1234def56';
const OLD = '0110000aaaa1111bbbb2222cccc3333dddd44444';

const check = (name, conclusion, status = 'COMPLETED') => ({ name, status, conclusion });
const review = (verdict, sha, who = 'OWNER') => ({
  authorAssociation: who,
  body: `REVIEW: ${verdict}\n\nPR #941, head \`${sha}\`, mức \`low\`.`,
});
// The coding session asks for a review of the same head: nothing but the PR body had to change.
const again = (sha, who = 'OWNER') => ({
  authorAssociation: who,
  body: `XIN XEM LẠI: head \`${sha}\` (auto-issues). Thân PR đã sửa theo REVIEW @${sha}.`,
});
const BRANCH = 'task/T-941-wait';
const pr = (overrides = {}) => ({
  number: 941,
  state: 'OPEN',
  headRefOid: HEAD,
  headRefName: BRANCH,
  statusCheckRollup: [check('Verify', 'SUCCESS'), check('e2e', 'SUCCESS')],
  comments: [],
  changedFiles: 1,
  ...overrides,
});

describe('parseArgs', () => {
  it('reads each mode with the defaults', () => {
    expect(parseArgs(['ci', '941'])).toEqual({
      mode: 'ci',
      target: 941,
      timeoutMin: 45,
      everySec: 60,
      not: null,
      sha: null,
    });
    expect(parseArgs(['pr', '932']).target).toBe(932);
    expect(parseArgs(['review', '941']).mode).toBe('review');
    expect(parseArgs(['title', 'record the notes of the PR 939 review']).target).toBe(
      'record the notes of the PR 939 review',
    );
    expect(parseArgs(['sleep']).target).toBeNull();
  });

  it('reads the flags, lower-casing SHAs', () => {
    expect(
      parseArgs(['ci', '941', '--not', 'ABC1234', '--timeout', '120', '--every', '30']),
    ).toEqual({
      mode: 'ci',
      target: 941,
      timeoutMin: 120,
      everySec: 30,
      not: 'abc1234',
      sha: null,
    });
    expect(parseArgs(['review', '941', '--sha', HEAD]).sha).toBe(HEAD);
    expect(parseArgs(['sleep', '--timeout', '30']).timeoutMin).toBe(30);
  });

  it('reads fix, which needs the head to move past (--not)', () => {
    expect(parseArgs(['fix', '941', '--not', 'ABC1234', '--timeout', '15'])).toEqual({
      mode: 'fix',
      target: 941,
      timeoutMin: 15,
      everySec: 60,
      not: 'abc1234',
      sha: null,
    });
    expect(parseArgs(['fix', '941', '--not', 'abc1234', '--once']).timeoutMin).toBe(0);
    for (const argv of [
      ['fix'],
      ['fix', '941'],
      ['fix', '941', '--once'],
      ['fix', '941', '--not'],
      ['fix', '941', '--not', 'abc1234', '--sha', 'abc1234'],
      ['fix', '941', '--not', 'abc1234', '--since', '2026-11-02T10:56:33Z'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toMatch(/\S/);
    }
  });

  it('reads --since, a UTC time, for ci only', () => {
    expect(parseArgs(['ci', '941', '--since', '2026-11-02T10:56:33Z']).since).toBe(
      '2026-11-02T10:56:33Z',
    );
    expect(parseArgs(['ci', '941', '--since', '2028-02-29T10:56:33.250Z']).error).toBeUndefined();
    for (const argv of [
      ['ci', '1', '--since'],
      ['ci', '1', '--since', 'yesterday'],
      ['ci', '1', '--since', '2026-11-02 10:56:33'],
      ['ci', '1', '--since', '2026-11-02T10:56:33+07:00'],
      ['ci', '1', '--since', '2026-13-02T10:56:33Z'],
      // Days and hours that do not exist: Date.parse rolls them over (30/02 → 02/03).
      ['ci', '1', '--since', '2026-02-30T10:56:33Z'],
      ['ci', '1', '--since', '2026-11-31T10:00:00Z'],
      ['ci', '1', '--since', '2026-11-02T24:00:00Z'],
      ['review', '1', '--since', '2026-11-02T10:56:33Z'],
      ['sleep', '--since', '2026-11-02T10:56:33Z'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toMatch(/\S/);
    }
  });

  it('refuses a missing, unknown or extra argument', () => {
    for (const argv of [
      [],
      ['wait'],
      ['ci'],
      ['ci', 'x'],
      ['ci', '0'],
      ['ci', '1', '2'],
      ['sleep', '5'],
      ['title', ''],
      ['title', '   '],
      ['ci', '1', '--bogus'],
      ['ci', '1', '--timeout'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toMatch(/\S/);
    }
  });

  it('keeps the limits and the flags of each mode', () => {
    for (const argv of [
      ['ci', '1', '--timeout', '0'],
      ['ci', '1', '--timeout', '121'],
      ['ci', '1', '--timeout', '1.5'],
      ['ci', '1', '--every', '29'],
      ['ci', '1', '--every', '601'],
      ['ci', '1', '--not', 'abc12'],
      ['ci', '1', '--not', 'xyz1234'],
      ['ci', '1', '--sha', 'abc1234'],
      ['review', '1', '--not', 'abc1234'],
      ['pr', '1', '--sha', 'abc1234'],
      ['sleep', '--once'],
      ['ci', '1', '--once', '--timeout', '5'],
      ['ci', '1', '--timeout', '5', '--once'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toMatch(/\S/);
    }
  });

  it('reads once with --once: no time to wait', () => {
    expect(parseArgs(['review', '941', '--once'])).toMatchObject({ mode: 'review', timeoutMin: 0 });
    expect(parseArgs(['title', 'x', '--once', '--every', '30']).timeoutMin).toBe(0);
  });

  it('reads review --final, a flag of review only (ADR-0001 M17)', () => {
    expect(parseArgs(['review', '941', '--final'])).toEqual({
      mode: 'review',
      target: 941,
      timeoutMin: 45,
      everySec: 60,
      not: null,
      sha: null,
      final: true,
    });
    expect(parseArgs(['review', '941', '--final', '--once', '--sha', HEAD])).toMatchObject({
      final: true,
      timeoutMin: 0,
      sha: HEAD,
    });
    expect(parseArgs(['review', '941']).final).toBeUndefined();
    for (const argv of [
      ['ci', '941', '--final'],
      ['fix', '941', '--not', 'abc1234', '--final'],
      ['neon', '941', '--final'],
      ['pr', '941', '--final'],
      ['review', '941', '--final', '942'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toMatch(/\S/);
    }
  });

  it('reads neon, with --sha and --once only (ADR-0001 M17)', () => {
    expect(parseArgs(['neon', '941'])).toEqual({
      mode: 'neon',
      target: 941,
      timeoutMin: 45,
      everySec: 60,
      not: null,
      sha: null,
    });
    expect(parseArgs(['neon', '941', '--sha', 'ABC1234']).sha).toBe('abc1234');
    expect(parseArgs(['neon', '941', '--once']).timeoutMin).toBe(0);
    expect(parseArgs(['neon', '941', '--timeout', '15']).timeoutMin).toBe(15);
    for (const argv of [
      ['neon'],
      ['neon', 'x'],
      ['neon', '941', '--not', 'abc1234'],
      ['neon', '941', '--since', '2026-11-02T10:56:33Z'],
      ['neon', '941', '--sha'],
    ]) {
      expect(parseArgs(argv).error, argv.join(' ')).toMatch(/\S/);
    }
  });
});

describe('ciState', () => {
  it('is done and good when every check passed, skipped ones counting as none', () => {
    const state = ciState(
      pr({ statusCheckRollup: [check('Verify', 'SUCCESS'), check('exe', 'SKIPPED')] }),
    );
    expect(state).toMatchObject({ done: true, code: EXIT.done });
    expect(state.text).toBe('CI green @abc1234: 1 pass');
  });

  it('is done and bad once every check finished and one failed, naming it', () => {
    const state = ciState(
      pr({
        statusCheckRollup: [
          check('Verify', 'SUCCESS'),
          check('e2e', 'FAILURE'),
          { context: 'ci/legacy', state: 'ERROR' },
        ],
      }),
    );
    expect(state).toMatchObject({ done: true, code: EXIT.bad });
    expect(state.text).toBe('CI red @abc1234: e2e, ci/legacy');
  });

  it('is red at the first red check, while others still run (ADR-0001 M15)', () => {
    // One red check and the head can no longer merge: the review runs beside CI, and the fix of
    // both goes in one push.
    const state = ciState(
      pr({
        statusCheckRollup: [
          check('Verify', 'FAILURE'),
          check('e2e', null, 'IN_PROGRESS'),
          check('exe', 'SUCCESS'),
        ],
      }),
    );
    expect(state).toEqual({
      done: true,
      code: EXIT.bad,
      text: 'CI red @abc1234: Verify; 1 still running',
    });
  });

  it('waits while checks run and none is red', () => {
    const state = ciState(
      pr({ statusCheckRollup: [check('Verify', 'SUCCESS'), check('e2e', null, 'IN_PROGRESS')] }),
    );
    expect(state).toEqual({ done: false, text: 'CI 1 pass, 0 fail, 1 pending @abc1234' });
  });

  it('waits for the first check of a code PR', () => {
    const files = () => [{ path: 'tools/x.mjs' }];
    expect(ciState(pr({ statusCheckRollup: [] }), { files })).toEqual({
      done: false,
      text: 'no checks yet @abc1234',
    });
  });

  it('waits until every workflow run of the head ended (a job that needs another checks in late)', () => {
    const verified = pr({ statusCheckRollup: [check('Verify', 'SUCCESS')] });
    const going = [
      { name: 'CI', status: 'in_progress' },
      { name: 'Pages', status: 'completed' },
    ];
    expect(ciState(verified, { runs: () => going })).toEqual({
      done: false,
      text: 'CI 1 pass, 0 fail, 0 pending @abc1234, still running: CI',
    });
    const ended = going.map((run) => ({ ...run, status: 'completed' }));
    expect(ciState(verified, { runs: () => ended })).toMatchObject({ done: true, code: EXIT.done });
    // A red check is red at once: the jobs still to come cannot make the head green (M15).
    const failed = pr({ statusCheckRollup: [check('Verify', 'FAILURE')] });
    expect(ciState(failed, { runs: () => going })).toEqual({
      done: true,
      code: EXIT.bad,
      text: 'CI red @abc1234: Verify',
    });
  });

  it('reads the workflow runs only once every check ended', () => {
    const runs = () => {
      throw new Error('runs read too early');
    };
    const running = pr({ statusCheckRollup: [check('Verify', null, 'IN_PROGRESS')] });
    expect(ciState(running, { runs }).done).toBe(false);
    expect(ciState(pr({ statusCheckRollup: [] }), { runs }).done).toBe(false);
    expect(ciState(pr(), { not: 'abc1234', runs }).done).toBe(false);
    const red = pr({ statusCheckRollup: [check('Verify', 'FAILURE'), check('e2e', 'SUCCESS')] });
    expect(ciState(red, { runs }).code).toBe(EXIT.bad);
    expect(ciState(pr({ state: 'MERGED' }), { runs }).code).toBe(EXIT.look);
  });

  it('reads the files only while CI has no check', () => {
    const files = () => {
      throw new Error('files read with checks there');
    };
    expect(ciState(pr(), { files })).toMatchObject({ done: true, code: EXIT.done });
    const running = pr({ statusCheckRollup: [check('Verify', null, 'IN_PROGRESS')] });
    expect(ciState(running, { files }).done).toBe(false);
    expect(ciState(pr({ statusCheckRollup: [] }), { not: 'abc1234', files }).done).toBe(false);
  });

  // A check of a workflow run, as gh gives it: its details URL names the run.
  const ranIn = (id, name, conclusion, status) => ({
    ...check(name, conclusion, status),
    detailsUrl: `https://github.com/AlexH-AI/Project-2C/actions/runs/${id}/job/${id}7`,
  });
  const run = (id, created_at, overrides = {}) => ({
    id,
    name: 'CI',
    path: '.github/workflows/ci.yml',
    event: 'pull_request',
    head_branch: BRANCH,
    status: 'completed',
    conclusion: 'success',
    created_at,
    ...overrides,
  });

  describe('without since (a push after a fix)', () => {
    const not = OLD.slice(0, 7);
    const greenOf = (id) => [ranIn(id, 'Verify', 'SUCCESS'), ranIn(id, 'e2e', 'SUCCESS')];

    it('calls the newest pull_request run of the head red when it failed with no red check yet', () => {
      // gh reads the checks before the runs: the exe build, which needs Verify, failed in between.
      const failed = run(2, '2026-11-02T10:57:10Z', { conclusion: 'failure' });
      for (const rollup of [greenOf(2), pr().statusCheckRollup]) {
        expect(ciState(pr({ statusCheckRollup: rollup }), { not, runs: () => [failed] })).toEqual({
          done: true,
          code: EXIT.bad,
          text: 'CI red @abc1234: run 2 failed, no red check of it yet',
        });
      }
    });

    it('does not take a failed run of another event on the head for the PR', () => {
      const prRun = run(2, '2026-11-02T10:57:10Z');
      for (const created_at of ['2026-11-02T10:57:05Z', '2026-11-02T10:58:00Z']) {
        const pushed = run(3, created_at, { event: 'push', conclusion: 'failure' });
        expect(
          ciState(pr({ statusCheckRollup: greenOf(2) }), { not, runs: () => [prRun, pushed] }),
          created_at,
        ).toEqual({ done: true, code: EXIT.done, text: 'CI green @abc1234: 2 pass' });
      }
    });

    it('goes by the newest pull_request run, not an older one that failed', () => {
      const older = run(1, '2026-11-02T09:12:00Z', { conclusion: 'failure' });
      const newest = run(2, '2026-11-02T10:57:10Z');
      for (const runs of [() => [older, newest], () => [newest, older]]) {
        expect(ciState(pr({ statusCheckRollup: greenOf(2) }), { not, runs })).toEqual({
          done: true,
          code: EXIT.done,
          text: 'CI green @abc1234: 2 pass',
        });
      }
    });

    it('does not take a run of another workflow for the run of CI (macos.yml, T-428)', () => {
      // macos.yml makes a pull_request run for every push and label of every PR, its job skipped
      // without build-mac: newer than CI's run, or made in the same second and listed first.
      const failed = run(2, '2026-11-02T10:57:10Z', { conclusion: 'failure' });
      const mac = (created_at) =>
        run(3, created_at, {
          name: 'macOS',
          path: '.github/workflows/macos.yml',
          conclusion: 'skipped',
        });
      for (const runs of [
        () => [failed, mac('2026-11-02T10:57:11Z')],
        () => [mac(failed.created_at), failed],
      ]) {
        expect(ciState(pr({ statusCheckRollup: greenOf(2).slice(0, 1) }), { not, runs })).toEqual({
          done: true,
          code: EXIT.bad,
          text: 'CI red @abc1234: run 2 failed, no red check of it yet',
        });
      }
    });

    it('goes by the checks when the newest pull_request run was cancelled or failed to start', () => {
      // Only a run that failed sets the floor (#1083): one that ended any other way says nothing.
      for (const conclusion of ['cancelled', 'startup_failure']) {
        const ended = run(2, '2026-11-02T10:57:10Z', { conclusion });
        expect(ciState(pr({ statusCheckRollup: greenOf(2) }), { runs: () => [ended] })).toEqual({
          done: true,
          code: EXIT.done,
          text: 'CI green @abc1234: 2 pass',
        });
      }
    });
  });

  describe('with since (a reopened PR)', () => {
    const since = '2026-11-02T10:56:33Z';
    // Before gh pr close: run 1, all ended green; the checks it left stay on the head.
    const old = run(1, '2026-11-02T09:12:00Z');
    const oldChecks = [ranIn(1, 'Verify', 'SUCCESS'), ranIn(1, 'e2e', 'SUCCESS')];
    // The run of gh pr reopen, made after the PR's closedAt, and its checks.
    const fresh = run(2, '2026-11-02T10:57:10Z');
    const freshChecks = [ranIn(2, 'Verify', 'SUCCESS'), ranIn(2, 'e2e', 'SUCCESS')];
    const waitingFor = `CI 2 pass, 0 fail, 0 pending @abc1234, no pull_request run of PR #941 since ${since} yet`;

    it('waits for a pull_request run of the PR made at or after it', () => {
      const reopened = pr({ statusCheckRollup: oldChecks });
      expect(ciState(reopened, { since, runs: () => [old] })).toEqual({
        done: false,
        text: waitingFor,
      });
      const both = pr({ statusCheckRollup: [...oldChecks, ...freshChecks] });
      for (const made of [fresh, run(2, since)]) {
        expect(ciState(both, { since, runs: () => [old, made] })).toEqual({
          done: true,
          code: EXIT.done,
          text: 'CI green @abc1234: 2 pass',
        });
      }
      const going = { ...fresh, status: 'in_progress', conclusion: null };
      expect(ciState(reopened, { since, runs: () => [old, going] }).done).toBe(false);
      // Without since, the ended checks on the head are the answer.
      expect(ciState(reopened, { runs: () => [old] })).toMatchObject({
        done: true,
        code: EXIT.done,
      });
    });

    it('does not take a run of another event or branch for the run of the PR', () => {
      const reopened = pr({ statusCheckRollup: oldChecks });
      for (const other of [
        run(3, fresh.created_at, { event: 'workflow_dispatch' }),
        run(3, fresh.created_at, { event: 'push' }),
        run(3, fresh.created_at, { head_branch: 'task/T-942-other' }),
      ]) {
        expect(ciState(reopened, { since, runs: () => [old, other] }), other.event).toEqual({
          done: false,
          text: waitingFor,
        });
      }
    });

    it('does not take a run of another workflow made since then for the run of CI (T-428)', () => {
      // A label added after the mark makes a macos.yml run, its job skipped without build-mac.
      const mac = run(3, '2026-11-02T10:58:00Z', {
        name: 'macOS',
        path: '.github/workflows/macos.yml',
        conclusion: 'skipped',
      });
      const reopened = pr({ statusCheckRollup: oldChecks });
      expect(ciState(reopened, { since, runs: () => [old, mac] })).toEqual({
        done: false,
        text: waitingFor,
      });
      const both = pr({ statusCheckRollup: [...oldChecks, ...freshChecks] });
      expect(ciState(both, { since, runs: () => [old, fresh, mac] })).toEqual({
        done: true,
        code: EXIT.done,
        text: 'CI green @abc1234: 2 pass',
      });
    });

    it('does not call CI green on a run of the PR that was cancelled', () => {
      const reopened = pr({ statusCheckRollup: oldChecks });
      const cancelled = { ...fresh, conclusion: 'cancelled' };
      expect(ciState(reopened, { since, runs: () => [old, cancelled] })).toEqual({
        done: true,
        code: EXIT.look,
        text: 'CI run 2 of PR #941 ended cancelled @abc1234',
      });
      const failedToStart = { ...fresh, conclusion: 'startup_failure' };
      expect(ciState(reopened, { since, runs: () => [failedToStart] }).code).toBe(EXIT.look);
      // Closed and reopened once more: the newest run of the PR decides.
      const again = run(4, '2026-11-02T11:20:00Z');
      const rollup = [...oldChecks, ranIn(4, 'Verify', 'SUCCESS')];
      expect(
        ciState(pr({ statusCheckRollup: rollup }), { since, runs: () => [cancelled, again] }),
      ).toEqual({ done: true, code: EXIT.done, text: 'CI green @abc1234: 1 pass' });
    });

    it('reads only the checks of that run, not the ones left from before', () => {
      const failedBefore = [ranIn(1, 'Verify', 'SUCCESS'), ranIn(1, 'e2e', 'FAILURE')];
      expect(
        ciState(pr({ statusCheckRollup: [...failedBefore, ...freshChecks] }), {
          since,
          runs: () => [old, fresh],
        }),
      ).toEqual({ done: true, code: EXIT.done, text: 'CI green @abc1234: 2 pass' });
      const failedNow = [ranIn(2, 'Verify', 'SUCCESS'), ranIn(2, 'e2e', 'FAILURE')];
      expect(
        ciState(pr({ statusCheckRollup: [...oldChecks, ...failedNow] }), {
          since,
          runs: () => [old, { ...fresh, conclusion: 'failure' }],
        }),
      ).toEqual({ done: true, code: EXIT.bad, text: 'CI red @abc1234: e2e' });
      // The run ended, but the head shows only the checks from before it.
      expect(ciState(pr({ statusCheckRollup: oldChecks }), { since, runs: () => [fresh] })).toEqual(
        { done: false, text: 'CI 2 pass, 0 fail, 0 pending @abc1234, no check of run 2 yet' },
      );
    });

    it('waits for its own run when a red check left from before shares the head with it', () => {
      // A red check of the run before the reopen says nothing of the reopened PR: no early red.
      const failedBefore = [ranIn(1, 'Verify', 'SUCCESS'), ranIn(1, 'e2e', 'FAILURE')];
      const going = [ranIn(2, 'Verify', null, 'IN_PROGRESS')];
      expect(
        ciState(pr({ statusCheckRollup: [...failedBefore, ...going] }), {
          since,
          runs: () => [old, { ...fresh, status: 'in_progress', conclusion: null }],
        }),
      ).toEqual({ done: false, text: 'CI 1 pass, 1 fail, 1 pending @abc1234' });
    });

    it('calls a failed run red even when the head shows no red check of it yet', () => {
      // gh reads the checks before the runs, so the Actions API can already say the run failed.
      const failed = { ...fresh, conclusion: 'failure' };
      for (const rollup of [freshChecks, [...oldChecks, ...freshChecks], oldChecks]) {
        expect(
          ciState(pr({ statusCheckRollup: rollup }), { since, runs: () => [old, failed] }),
        ).toEqual({
          done: true,
          code: EXIT.bad,
          text: 'CI red @abc1234: run 2 failed, no red check of it yet',
        });
      }
    });
  });

  it('is done at once for a docs-only PR, which CI skips', () => {
    const files = () => [{ path: 'docs/state/review-notes.md' }];
    expect(ciState(pr({ statusCheckRollup: [] }), { files })).toEqual({
      done: true,
      code: EXIT.done,
      text: 'docs-only @abc1234: CI not needed',
    });
  });

  it('does not take a PR for docs-only when not every file was read', () => {
    const partly = pr({ statusCheckRollup: [], changedFiles: 2 });
    expect(ciState(partly, { files: () => [{ path: 'docs/a.md' }] }).done).toBe(false);
  });

  it('waits for a new head first when told which one to move past', () => {
    expect(ciState(pr(), { not: 'abc1234' })).toEqual({
      done: false,
      text: 'head still abc1234: waiting for a push',
    });
    expect(ciState(pr(), { not: OLD.slice(0, 7) })).toMatchObject({ done: true, code: EXIT.done });
  });

  describe('with not, the branch ahead of the head (GitHub missed the push, PR #1070)', () => {
    const not = 'abc1234';
    const PUSHED = 'fedcba9876543210fedcba9876543210fedcba98';
    // The PR's branch on GitHub, and how long this wait has seen it at that SHA.
    const branchAt = (sha, forMs) => () => ({ sha, forMs });

    it('stops once the branch has stayed at another SHA past the threshold', () => {
      for (const forMs of [STALE_HEAD_MS, STALE_HEAD_MS + 60000]) {
        expect(ciState(pr(), { not, branch: branchAt(PUSHED, forMs) }), String(forMs)).toEqual({
          done: true,
          code: EXIT.look,
          text: 'PR head stale: branch at fedcba9, head still abc1234 (GitHub missed the push)',
        });
      }
    });

    it('waits while the branch has been at another SHA for less than that', () => {
      for (const forMs of [0, STALE_HEAD_MS - 1]) {
        expect(ciState(pr(), { not, branch: branchAt(PUSHED, forMs) }), String(forMs)).toEqual({
          done: false,
          text: 'head still abc1234, branch at fedcba9: waiting for the PR to follow',
        });
      }
    });

    it('waits for a push while the branch is at the head, however long', () => {
      expect(ciState(pr(), { not, branch: branchAt(HEAD, 60 * 60000) })).toEqual({
        done: false,
        text: 'head still abc1234: waiting for a push',
      });
    });

    // How tools/session-io.mjs's run reports a gh call that failed.
    const failing = (reason) => () => {
      throw new Error(`gh api repos/{owner}/{repo}/git/ref/heads/${BRANCH} failed: ${reason}`);
    };

    it('waits for a push when GitHub has no such branch (a PR from a fork), as before PR #1104', () => {
      expect(ciState(pr(), { not, branch: failing('gh: Not Found (HTTP 404)') })).toEqual({
        done: false,
        text: 'head still abc1234: waiting for a push',
      });
    });

    it('lets any other failed read of the branch through, for the wait to count', () => {
      for (const reason of ['connect ETIMEDOUT', 'gh: Server Error (HTTP 500)']) {
        expect(() => ciState(pr(), { not, branch: failing(reason) }), reason).toThrow(reason);
      }
    });

    it('reads the branch only while the head is still the one to move past', () => {
      const branch = () => {
        throw new Error('branch read with the head moved on');
      };
      expect(ciState(pr(), { not: OLD.slice(0, 7), branch })).toMatchObject({
        done: true,
        code: EXIT.done,
      });
      expect(ciState(pr(), { branch })).toMatchObject({ done: true, code: EXIT.done });
      expect(ciState(pr({ state: 'MERGED' }), { not, branch }).code).toBe(EXIT.look);
    });
  });

  it('stops for a PR that is no longer open', () => {
    expect(ciState(pr({ state: 'MERGED' }))).toEqual({
      done: true,
      code: EXIT.look,
      text: 'PR #941 is MERGED',
    });
    expect(ciState(pr({ state: 'CLOSED' })).code).toBe(EXIT.look);
  });
});

describe('fixState', () => {
  const not = 'abc1234';
  const PUSHED = 'fedcba9876543210fedcba9876543210fedcba98';
  const waiting = { done: false, text: 'head still abc1234: waiting for a push or XIN XEM LẠI' };

  it('is done once the head moved past the one given', () => {
    expect(fixState(pr(), { not: OLD.slice(0, 7) })).toEqual({
      done: true,
      code: EXIT.done,
      text: 'head moved past 0110000 to abc1234',
    });
  });

  it('is done on a XIN XEM LẠI for the head that follows its latest REVIEW', () => {
    const asked = {
      done: true,
      code: EXIT.done,
      text: 'XIN XEM LẠI @abc1234: review the same head',
    };
    for (const comments of [
      [review('CHANGES', 'abc1234'), again('abc1234')],
      [review('CHANGES', OLD), review('CHANGES', 'abc1234'), again(HEAD)],
      // A review that has not landed yet: the request still stands.
      [again('abc1234')],
    ]) {
      expect(fixState(pr({ comments }), { not })).toEqual(asked);
    }
  });

  it('reads the marker whatever form its accents take', () => {
    const decomposed = { ...again('abc1234'), body: again('abc1234').body.normalize('NFD') };
    expect(
      fixState(pr({ comments: [review('CHANGES', 'abc1234'), decomposed] }), { not }).done,
    ).toBe(true);
  });

  it('waits while no push came and no XIN XEM LẠI stands for the head', () => {
    for (const comments of [
      [],
      [review('CHANGES', 'abc1234')],
      // Asked, then reviewed again: that request is spent.
      [review('CHANGES', 'abc1234'), again('abc1234'), review('CHANGES', 'abc1234')],
      [review('CHANGES', 'abc1234'), again(OLD.slice(0, 7))],
      // The repo is public: only people with write access ask (as for REVIEW).
      [review('CHANGES', 'abc1234'), again('abc1234', 'NONE')],
      // Only a first line that opens with the marker counts.
      [
        review('CHANGES', 'abc1234'),
        { authorAssociation: 'OWNER', body: 'Xin xem lại head `abc1234`' },
      ],
      [
        review('CHANGES', 'abc1234'),
        { authorAssociation: 'OWNER', body: `Ghi chú.\n${again('abc1234').body}` },
      ],
    ]) {
      expect(fixState(pr({ comments }), { not }), JSON.stringify(comments)).toEqual(waiting);
    }
  });

  it('stops on a head stale behind its branch, as ci --not does', () => {
    expect(fixState(pr(), { not, branch: () => ({ sha: PUSHED, forMs: STALE_HEAD_MS }) })).toEqual({
      done: true,
      code: EXIT.look,
      text: 'PR head stale: branch at fedcba9, head still abc1234 (GitHub missed the push)',
    });
    expect(
      fixState(pr(), { not, branch: () => ({ sha: PUSHED, forMs: STALE_HEAD_MS - 1 }) }),
    ).toEqual({
      done: false,
      text: 'head still abc1234, branch at fedcba9: waiting for the PR to follow',
    });
    const gone = () => {
      throw new Error('gh api … failed: gh: Not Found (HTTP 404)');
    };
    expect(fixState(pr(), { not, branch: gone })).toEqual(waiting);
  });

  it('stops for a PR that is no longer open', () => {
    expect(fixState(pr({ state: 'MERGED' }), { not })).toEqual({
      done: true,
      code: EXIT.look,
      text: 'PR #941 is MERGED',
    });
  });
});

describe('reviewState', () => {
  it('waits for a new REVIEW once a XIN XEM LẠI follows the latest REVIEW of the head', () => {
    expect(reviewState(pr({ comments: [review('CHANGES', 'abc1234'), again('abc1234')] }))).toEqual(
      { done: false, text: 'XIN XEM LẠI @abc1234 after the latest REVIEW: waiting for a new one' },
    );
    expect(
      reviewState(
        pr({ comments: [review('CHANGES', 'abc1234'), again('abc1234'), review('PASS', HEAD)] }),
      ),
    ).toEqual({ done: true, code: EXIT.done, text: `REVIEW PASS @${HEAD}, level low` });
    expect(
      reviewState(pr({ comments: [review('CHANGES', 'abc1234'), again('abc1234', 'NONE')] })).code,
    ).toBe(EXIT.bad);
  });

  it('is done on the latest REVIEW of the head: PASS good, CHANGES bad', () => {
    expect(reviewState(pr({ comments: [review('PASS', 'abc1234')] }))).toEqual({
      done: true,
      code: EXIT.done,
      text: 'REVIEW PASS @abc1234, level low',
    });
    expect(reviewState(pr({ comments: [review('PASS kèm ghi chú', 'abc1234')] })).code).toBe(
      EXIT.done,
    );
    expect(
      reviewState(pr({ comments: [review('PASS', OLD), review('CHANGES', 'abc1234')] })),
    ).toMatchObject({ done: true, code: EXIT.bad });
  });

  it('waits while the latest REVIEW names another head or none', () => {
    expect(reviewState(pr({ comments: [review('PASS', OLD.slice(0, 7))] }))).toEqual({
      done: false,
      text: `latest REVIEW is for ${OLD.slice(0, 7)}, waiting for abc1234`,
    });
    expect(reviewState(pr())).toEqual({ done: false, text: 'no REVIEW yet' });
    const noSha = { authorAssociation: 'OWNER', body: 'REVIEW: PASS\n\nno head here' };
    expect(reviewState(pr({ comments: [noSha] })).done).toBe(false);
  });

  it('reads only REVIEW comments of the repo owner side', () => {
    expect(reviewState(pr({ comments: [review('PASS', 'abc1234', 'NONE')] })).done).toBe(false);
  });

  it('matches SHAs by prefix, both ways', () => {
    expect(reviewState(pr({ comments: [review('PASS', HEAD)] })).done).toBe(true);
    expect(reviewState(pr({ comments: [review('PASS', 'abc1235')] })).done).toBe(false);
    expect(
      reviewState(pr({ comments: [review('PASS', OLD)] }), { sha: OLD.slice(0, 7) }).code,
    ).toBe(EXIT.done);
  });

  it('stops on a verdict it cannot read or a PR no longer open', () => {
    expect(reviewState(pr({ comments: [review('MAYBE', 'abc1234')] })).code).toBe(EXIT.look);
    expect(reviewState(pr({ state: 'MERGED' })).code).toBe(EXIT.look);
  });
});

// A REVIEW of the pipeline with its Neon line, and a Neon report (ADR-0001 M17).
const reviewWith = (verdict, neon) => ({
  authorAssociation: 'OWNER',
  body: `REVIEW: ${verdict}\n\nPR #941, head \`abc1234\`, mức \`low\`.\n${neon}`,
});
const PENDING = 'Neon: chưa có báo cáo cho `abc1234`.';
const CHECKED = 'Neon: đã kiểm REVIEW-NEON `abc1234` (link), thêm 1 mục, 0 mục sai.';
const neonOf = (findings, sha = 'abc1234') => ({
  authorAssociation: 'OWNER',
  url: 'https://github.com/o/r/pull/941#issuecomment-9',
  body: `REVIEW-NEON: CHANGES\nPR #941, head \`${sha}\`. Phát hiện: ${findings} (Neon xếp chặn: 1). Thư mục: x.\n\n# Báo cáo`,
});

describe('reviewState --final (ADR-0001 M17)', () => {
  const code = { files: () => [{ path: 'tools/a.mjs' }] };
  const final = (comments, more = {}) =>
    reviewState(pr({ comments }), { final: true, ...code, ...more });

  it('waits while the REVIEW of the head is not the final one', () => {
    expect(final([reviewWith('CHANGES', PENDING)])).toEqual({
      done: false,
      text: 'REVIEW CHANGES @abc1234 is not final: no REVIEW-NEON or REVIEW-GPT of the head yet',
    });
    expect(final([reviewWith('PASS', PENDING), neonOf(3)])).toEqual({
      done: false,
      text: 'REVIEW PASS @abc1234 is not final: REVIEW-NEON has 3 finding(s), not checked yet',
    });
    // Without --final, the same REVIEW is done as before.
    expect(reviewState(pr({ comments: [reviewWith('PASS', PENDING)] })).code).toBe(EXIT.done);
  });

  it('is done on the final REVIEW: PASS good, CHANGES bad', () => {
    expect(final([reviewWith('PASS', PENDING), neonOf(0)])).toEqual({
      done: true,
      code: EXIT.done,
      text: 'REVIEW PASS @abc1234, level low, final',
    });
    expect(final([neonOf(3), reviewWith('CHANGES', CHECKED)])).toMatchObject({
      done: true,
      code: EXIT.bad,
    });
  });

  it('takes the latest REVIEW of a docs-only PR, reading the files only then', () => {
    let reads = 0;
    const files = () => {
      reads += 1;
      return [{ path: 'docs/a.md' }];
    };
    const docs = [reviewWith('PASS', 'Neon: không áp dụng (PR chỉ docs).')];
    expect(final(docs, { files })).toMatchObject({ done: true, code: EXIT.done });
    expect(reads).toBe(1);
    expect(final([reviewWith('PASS', PENDING), neonOf(0)], { files })).toMatchObject({
      done: true,
    });
    expect(reads).toBe(1);
  });

  it('reads the REVIEW-GPT of the head and its check the same way (ADR-0001 M20)', () => {
    const gpt = (findings) => ({
      authorAssociation: 'OWNER',
      url: 'https://github.com/o/r/pull/941#issuecomment-10',
      body: `REVIEW-GPT: CHANGES\nPR #941, head \`abc1234\`. Phát hiện: ${findings} (GPT xếp chặn: 1). Thư mục: x.`,
    });
    const gChecked = 'GPT: đã kiểm REVIEW-GPT `abc1234` (link), thêm 1 mục, 0 mục sai.';
    expect(final([reviewWith('PASS', PENDING), gpt(2)])).toEqual({
      done: false,
      text: 'REVIEW PASS @abc1234 is not final: REVIEW-GPT has 2 finding(s), not checked yet',
    });
    expect(final([reviewWith('PASS', PENDING), gpt(2), reviewWith('PASS', CHECKED)]).done).toBe(
      false,
    );
    expect(final([reviewWith('PASS', PENDING), gpt(2), reviewWith('PASS', gChecked)])).toEqual({
      done: true,
      code: EXIT.done,
      text: 'REVIEW PASS @abc1234, level low, final',
    });
    expect(final([reviewWith('CHANGES', PENDING), gpt(0)])).toMatchObject({
      done: true,
      code: EXIT.bad,
    });
  });

  it('requires REVIEW-GPT on an agy-issues PR (ADR-0001 M22, T-658)', () => {
    const agyBody = 'Closes #1\n\nPhiên code: coding-agy (agy-issues)\n';
    const gpt = (findings) => ({
      authorAssociation: 'OWNER',
      url: 'https://github.com/o/r/pull/941#issuecomment-10',
      body: `REVIEW-GPT: CHANGES\nPR #941, head \`abc1234\`. Phát hiện: ${findings} (GPT xếp chặn: 1). Thư mục: x.`,
    });
    const gPending = 'GPT: chưa có báo cáo cho `abc1234`.';
    const gChecked = 'GPT: đã kiểm REVIEW-GPT `abc1234` (link), thêm 1 mục, 0 mục sai.';
    const finalAgy = (comments) =>
      reviewState(pr({ body: agyBody, comments }), { final: true, ...code });
    expect(finalAgy([reviewWith('PASS', gPending), neonOf(0)])).toEqual({
      done: false,
      text: 'REVIEW PASS @abc1234 is not final: no REVIEW-GPT of the head yet',
    });
    expect(finalAgy([neonOf(1), reviewWith('PASS', CHECKED)])).toEqual({
      done: false,
      text: 'REVIEW PASS @abc1234 is not final: no REVIEW-GPT of the head yet',
    });
    expect(finalAgy([reviewWith('PASS', gPending), gpt(2), neonOf(0)])).toEqual({
      done: false,
      text: 'REVIEW PASS @abc1234 is not final: REVIEW-GPT has 2 finding(s), not checked yet',
    });
    expect(finalAgy([reviewWith('PASS', gPending), gpt(2), reviewWith('PASS', gChecked)])).toEqual({
      done: true,
      code: EXIT.done,
      text: 'REVIEW PASS @abc1234, level low, final',
    });
    expect(finalAgy([reviewWith('PASS', gPending), gpt(0)])).toMatchObject({
      done: true,
      code: EXIT.done,
    });
  });

  it('keeps the other waits of review', () => {
    expect(final([])).toEqual({ done: false, text: 'no REVIEW yet' });
    expect(final([neonOf(0), reviewWith('PASS', CHECKED), again('abc1234')]).done).toBe(false);
  });
});

describe('secondReviewState (ADR-0001 M17)', () => {
  // What `node tools/neon-review.mjs status <N> --sha <sha>` gives: exit code and state.
  const status = (code, text) => (sha) => {
    status.asked = sha;
    return { code, text };
  };

  it('is done and good once the REVIEW-NEON of the head is on the PR', () => {
    const url = 'https://github.com/o/r/pull/941#issuecomment-9';
    expect(
      secondReviewState(pr({ comments: [neonOf(2)] }), {
        status: status(0, `done CHANGES ${url}`),
      }),
    ).toEqual({
      done: true,
      code: EXIT.done,
      text: `REVIEW-NEON CHANGES @abc1234, 2 finding(s): ${url}`,
    });
    expect(status.asked).toBe(HEAD);
    // The comment not read yet: what the status says.
    expect(secondReviewState(pr(), { status: status(0, `done PASS ${url}`) })).toEqual({
      done: true,
      code: EXIT.done,
      text: `@abc1234 done PASS ${url}`,
    });
  });

  it('is done and bad when the run of the head failed, went stale or was stopped', () => {
    for (const text of ['failed: GitHub lệch: …', 'stale: head moved to 1234567', 'stopped']) {
      expect(secondReviewState(pr(), { status: status(1, text) })).toEqual({
        done: true,
        code: EXIT.bad,
        text: `@abc1234 ${text}`,
      });
    }
  });

  it('waits while the run goes on or waits for the quota', () => {
    for (const text of ['running (lần 1)', 'quota: mở lại lúc 2026-12-03T10:00:00.000Z']) {
      expect(secondReviewState(pr(), { status: status(2, text) })).toEqual({
        done: false,
        text: `@abc1234 ${text}`,
      });
    }
  });

  it('says to look when the head has no run', () => {
    expect(secondReviewState(pr(), { status: status(4, 'none') })).toEqual({
      done: true,
      code: EXIT.look,
      text: 'no Neon run for @abc1234',
    });
  });

  it('takes a status it cannot read for a failed read, for waitFor to count', () => {
    expect(() => secondReviewState(pr(), { status: status(3, 'error: gh failed') })).toThrow(
      'neon-review status: exit 3: error: gh failed',
    );
  });

  describe('with GPT as the second reviewer (ADR-0001 M20, T-579)', () => {
    const NOW = Date.parse('2026-12-13T10:00:00.000Z');
    const now = () => NOW;
    const of = (reviewer, code, text) => () => ({ code, text, reviewer });
    const quota = (reviewer, ms) =>
      of(reviewer, 2, `quota: mở lại lúc ${new Date(NOW + ms).toISOString()}`);
    const gptOf = (findings) => ({
      authorAssociation: 'OWNER',
      url: 'https://github.com/o/r/pull/941#issuecomment-10',
      body: `REVIEW-GPT: CHANGES\nPR #941, head \`abc1234\`. Phát hiện: ${findings} (GPT xếp chặn: 1). Thư mục: x.\nModel: gpt-6.2-sol, mức xhigh (theo log phiên)\n\n# Báo cáo`,
    });

    it('switches when Neon waits for a quota that reopens more than 2 minutes on (Owner 12/12/2026)', () => {
      expect(SWITCH_AFTER_MS).toBe(2 * 60000);
      for (const ms of [SWITCH_AFTER_MS, SWITCH_AFTER_MS - 1000, 0, -60000]) {
        expect(
          secondReviewState(pr(), { status: quota('neon', ms), now }),
          String(ms),
        ).toMatchObject({
          done: false,
        });
      }
      for (const ms of [SWITCH_AFTER_MS + 1000, 13 * 60000, 3 * 3600000]) {
        expect(secondReviewState(pr(), { status: quota('neon', ms), now }), String(ms)).toEqual({
          done: true,
          code: EXIT.switch,
          text: `@abc1234 Neon quota: mở lại lúc ${new Date(NOW + ms).toISOString()}, more than 2 min from now: switch to GPT`,
        });
      }
    });

    it('waits for the quota of GPT however long, and for a run of either that goes on', () => {
      expect(secondReviewState(pr(), { status: quota('gpt', 3 * 3600000), now })).toEqual({
        done: false,
        text: `@abc1234 GPT quota: mở lại lúc ${new Date(NOW + 3 * 3600000).toISOString()}`,
      });
      for (const reviewer of ['neon', 'gpt']) {
        expect(
          secondReviewState(pr(), { status: of(reviewer, 2, 'running (lần 2)'), now }),
        ).toMatchObject({
          done: false,
        });
      }
    });

    it('asks to look at a Neon quota whose time it cannot read', () => {
      for (const text of [
        'quota: mở lại lúc undefined',
        'quota: mở lại lúc 2026-13-45T99:00:00Z',
      ]) {
        expect(secondReviewState(pr(), { status: of('neon', 2, text), now })).toEqual({
          done: true,
          code: EXIT.look,
          text: `@abc1234 Neon ${text}: no time it reopens`,
        });
      }
    });

    it('is done on the REVIEW-GPT of the head, bad when the GPT run failed, look when none', () => {
      const url = 'https://github.com/o/r/pull/941#issuecomment-10';
      expect(
        secondReviewState(pr({ comments: [neonOf(1), gptOf(3)] }), {
          status: of('gpt', 0, `done CHANGES ${url}`),
          now,
        }),
      ).toEqual({
        done: true,
        code: EXIT.done,
        text: `REVIEW-GPT CHANGES @abc1234, 3 finding(s): ${url}`,
      });
      // A run of Neon reads its own report, not a newer REVIEW-GPT.
      expect(
        secondReviewState(pr({ comments: [neonOf(1), gptOf(3)] }), {
          status: of('neon', 0, 'done CHANGES x'),
          now,
        }).text,
      ).toMatch(/^REVIEW-NEON CHANGES @abc1234, 1 finding/);
      expect(secondReviewState(pr(), { status: of('gpt', 1, 'failed: soát log: …'), now })).toEqual(
        {
          done: true,
          code: EXIT.bad,
          text: '@abc1234 GPT failed: soát log: …',
        },
      );
      expect(secondReviewState(pr(), { status: of('neon', 4, 'none'), now })).toMatchObject({
        done: true,
        code: EXIT.look,
      });
    });

    it('names the newest run on this machine when the head has none, for the reviewer to start', () => {
      const newest = () => ({
        reviewer: 'gpt',
        pr: 1790,
        head: 'def5678',
        startedAt: '2026-12-12T08:10:10.626Z',
      });
      expect(secondReviewState(pr(), { status: of('neon', 4, 'none'), now, newest })).toEqual({
        done: true,
        code: EXIT.look,
        text: 'no Neon run for @abc1234; newest run on this machine: GPT #1790 @def5678, started 2026-12-12T08:10:10.626Z',
      });
      expect(
        secondReviewState(pr(), { status: of('neon', 4, 'none'), now, newest: () => null }).text,
      ).toBe('no Neon run for @abc1234; newest run on this machine: none');
    });

    it('treats done (dry-run) without a posted comment as no real run (GPT-1992-2, T-658)', () => {
      const dryRunText =
        'done (dry-run): C:\\workspace\\gpt-review\\own\\pr-941-abc1234.worker\\comment.md';
      for (const reviewer of ['gpt', 'neon']) {
        expect(
          secondReviewState(pr(), { status: of(reviewer, 0, dryRunText), now }),
          reviewer,
        ).toEqual({
          done: true,
          code: EXIT.look,
          text: 'no Neon run for @abc1234',
        });
      }
      const newest = () => ({
        reviewer: 'gpt',
        pr: 1790,
        head: 'def5678',
        startedAt: '2026-12-12T08:10:10.626Z',
      });
      expect(secondReviewState(pr(), { status: of('gpt', 0, dryRunText), now, newest })).toEqual({
        done: true,
        code: EXIT.look,
        text: 'no Neon run for @abc1234; newest run on this machine: GPT #1790 @def5678, started 2026-12-12T08:10:10.626Z',
      });
    });

    it('returns EXIT.switch for any Neon run on an agy-issues PR, keeping EXIT.look for none (GPT-1992-1, T-658)', () => {
      const agyPr = pr({ body: 'Closes #1\n\nPhiên code: coding-agy (agy-issues)\n' });
      for (const [code, text] of [
        [0, 'done PASS https://github.com/o/r/pull/941#issuecomment-9'],
        [1, 'failed: GitHub lệch'],
        [2, 'running (lần 1)'],
      ]) {
        expect(
          secondReviewState(agyPr, { status: of('neon', code, text), now }),
          String(code),
        ).toEqual({
          done: true,
          code: EXIT.switch,
          text: `@abc1234 Neon ${text}: agy-issues needs GPT, not Neon`,
        });
      }
      expect(secondReviewState(agyPr, { status: of('neon', 4, 'none'), now })).toEqual({
        done: true,
        code: EXIT.look,
        text: 'no Neon run for @abc1234',
      });
      expect(() =>
        secondReviewState(agyPr, { status: of('neon', 3, 'error: gh failed'), now }),
      ).toThrow('neon-review status: exit 3: error: gh failed');
      expect(() => secondReviewState(agyPr, { status: of('neon', -1, 'timed out'), now })).toThrow(
        'neon-review status: exit -1: timed out',
      );
    });
  });

  it('asks of the SHA given, and stops for a PR no longer open', () => {
    secondReviewState(pr(), { sha: OLD.slice(0, 7), status: status(2, 'running (lần 1)') });
    expect(status.asked).toBe(OLD.slice(0, 7));
    const never = () => {
      throw new Error('not asked');
    };
    expect(secondReviewState(pr({ state: 'MERGED' }), { status: never })).toEqual({
      done: true,
      code: EXIT.look,
      text: 'PR #941 is MERGED',
    });
  });
});

describe('statusLine (ADR-0001 M20, T-579)', () => {
  it('reads the reviewer and the state of the last line of neon-review status, GPT as NEON', () => {
    const url = 'https://github.com/o/r/pull/941#issuecomment-10';
    for (const [name, reviewer] of [
      ['NEON', 'neon'],
      ['GPT', 'gpt'],
    ]) {
      for (const state of [
        `done CHANGES ${url}`,
        'quota: mở lại lúc 2026-12-13T10:05:00.000Z',
        'failed: soát log: lệnh có đường dẫn ngoài thư mục chạy',
        'running (lần 1)',
        'none',
      ]) {
        expect(statusLine(`noise\n${name} #941 @abc1234: ${state}\n`)).toEqual({ reviewer, state });
      }
      expect(statusLine(`${name} #941: no run to stop`)).toEqual({
        reviewer,
        state: 'no run to stop',
      });
    }
  });

  it('gives no reviewer for a line of no known reviewer, and keeps the line', () => {
    for (const line of ['CODEX #941 @abc1234: done', 'Error: boom', 'neon #941 @abc1234: none']) {
      expect(statusLine(`${line}\r\n`)).toEqual({ reviewer: null, state: line });
    }
    expect(statusLine('')).toEqual({ reviewer: null, state: '' });
  });

  it('reads what statusOf of neon-review-core writes for a quota', () => {
    const at = '2026-12-13T10:05:00.000Z';
    const { text } = statusOf(
      { status: 'quota', resetsAt: at, beatAt: '2026-12-13T10:00:00.000Z', pid: 1 },
      { now: Date.parse('2026-12-13T10:00:30.000Z'), alive: true },
    );
    expect(reopensAt(text)).toBe(Date.parse(at));
    expect(reopensAt('running (lần 1)')).toBeNull();
    expect(reopensAt('quota: mở lại lúc soon')).toBeNaN();
  });
});

describe('newestRealRun (ADR-0001 M20, T-579)', () => {
  const run = (reviewer, pr, head, startedAt, more = {}) => ({
    reviewer,
    pr,
    head,
    startedAt,
    ...more,
  });

  it('takes the run started last in either root, a dry run never', () => {
    const states = [
      run('neon', 1792, 'd90cdd1', '2026-12-12T03:22:34.804Z', { status: 'stopped' }),
      run('gpt', 1766, '1cfb167', '2026-12-12T08:10:10.626Z', { dryRun: true }),
      run('neon', 1790, '0871dbf', '2026-12-11T21:30:24.949Z'),
    ];
    expect(newestRealRun(states)).toEqual({
      reviewer: 'neon',
      pr: 1792,
      head: 'd90cdd1',
      startedAt: '2026-12-12T03:22:34.804Z',
    });
    expect(
      newestRealRun([...states, run('gpt', 1793, 'aaaaaaa', '2026-12-13T01:00:00.000Z')]),
    ).toMatchObject({
      reviewer: 'gpt',
      pr: 1793,
    });
  });

  it('gives null when there is no run but dry runs, or none at all; skips a time it cannot read', () => {
    expect(newestRealRun([])).toBeNull();
    expect(
      newestRealRun([run('gpt', 1766, '1cfb167', '2026-12-12T08:10:10.626Z', { dryRun: true })]),
    ).toBeNull();
    expect(
      newestRealRun([
        run('gpt', 1, 'aaaaaaa', 'soon'),
        run('neon', 2, 'bbbbbbb', '2026-12-01T00:00:00Z'),
      ]),
    ).toMatchObject({
      pr: 2,
    });
  });
});

describe('prForIssue', () => {
  const open = (number, issues) => ({
    number,
    headRefOid: HEAD,
    closingIssuesReferences: issues.map((n) => ({ number: n })),
  });

  it('finds the one open PR that closes the Issue', () => {
    expect(prForIssue([open(940, [931]), open(941, [932])], 932)).toEqual({
      done: true,
      code: EXIT.done,
      text: 'PR #941 @abc1234 closes #932',
    });
  });

  it('waits while none does', () => {
    expect(prForIssue([open(940, [931]), { number: 7, headRefOid: HEAD }], 932)).toEqual({
      done: false,
      text: 'no open PR closes #932 yet',
    });
  });

  it('takes no PR from a fork for the one of the Issue', () => {
    const fork = { ...open(945, [932]), isCrossRepository: true };
    expect(prForIssue([fork], 932)).toMatchObject({ done: false });
    expect(prForIssue([open(941, [932]), fork], 932).text).toBe('PR #941 @abc1234 closes #932');
  });

  it('stops when several do', () => {
    expect(prForIssue([open(941, [932]), open(945, [932, 933])], 932)).toEqual({
      done: true,
      code: EXIT.look,
      text: 'several open PRs close #932: #941, #945',
    });
  });
});

describe('titleState', () => {
  const found = (number, state, title) => ({ number, state, title });
  const TEXT = 'record the notes of the PR 939 review';

  it('finds an open or merged PR whose title holds the text', () => {
    expect(
      titleState(
        [found(940, 'MERGED', 'docs: record the notes of the PR 939 review (T-330)')],
        TEXT,
      ),
    ).toEqual({
      done: true,
      code: EXIT.done,
      text: 'PR #940 (MERGED): docs: record the notes of the PR 939 review (T-330)',
    });
    expect(
      titleState([found(950, 'OPEN', 'Docs: Record the notes of the PR 939 review')], TEXT).done,
    ).toBe(true);
  });

  it('does not take a longer number for the PR asked for', () => {
    const other = [found(990, 'OPEN', 'docs: record the notes of the PR 9390 review')];
    expect(titleState(other, 'record the notes of the PR 939').done).toBe(false);
    expect(titleState(other, TEXT).done).toBe(false);
    // Nor one glued before it (review lượt 5, W13b).
    const before = [found(1940, 'OPEN', 'docs: record the notes of the PR 1939 review')];
    expect(titleState(before, '939').done).toBe(false);
    expect(titleState(before, 'PR 1939').done).toBe(true);
  });

  it('skips PRs closed without merging and picks the newest of the rest', () => {
    const list = [
      found(951, 'CLOSED', `docs: ${TEXT}`),
      found(944, 'MERGED', `docs: ${TEXT}`),
      found(948, 'OPEN', `docs: ${TEXT} (again)`),
    ];
    expect(titleState(list, TEXT).text).toBe(`PR #948 (OPEN): docs: ${TEXT} (again)`);
    expect(titleState([found(951, 'CLOSED', `docs: ${TEXT}`)], TEXT)).toEqual({
      done: false,
      text: `no open or merged PR titled "${TEXT}" yet`,
    });
  });
});

describe('heldFor', () => {
  it('counts from the first read that gave a value, and again from 0 once it changes', () => {
    let now = 1000;
    const held = heldFor(() => now);
    expect(held('a')).toBe(0);
    now += 5000;
    expect(held('a')).toBe(5000);
    now += 1000;
    expect(held('b')).toBe(0);
    now += 2000;
    expect(held('b')).toBe(2000);
    // Back to a value seen before: a new stretch, not the old one.
    expect(held('a')).toBe(0);
  });

  it('keeps one count per wait', () => {
    let now = 0;
    const first = heldFor(() => now);
    first('a');
    now += 4000;
    expect(heldFor(() => now)('a')).toBe(0);
    expect(first('a')).toBe(4000);
  });
});

describe('waitFor', () => {
  const clock = () => {
    let now = 0;
    const slept = [];
    return {
      now: () => now,
      sleep: async (ms) => {
        slept.push(ms);
        now += ms;
      },
      pass: (ms) => {
        now += ms;
      },
      slept,
    };
  };
  // A read that takes `ms`, as a gh call does, noting when each read started.
  const slowReads = (c, ms, verdict) => {
    const at = [];
    const read = () => {
      at.push(c.now());
      c.pass(ms);
      return verdict;
    };
    return { read, at };
  };
  const reads = (...results) => {
    let i = 0;
    return () => {
      const result = results[Math.min(i++, results.length - 1)];
      if (result instanceof Error) throw result;
      return result;
    };
  };
  const waiting = { done: false, text: 'CI 1 pass, 0 fail, 1 pending @abc1234' };
  const green = { done: true, code: EXIT.done, text: 'CI green @abc1234: 2 pass' };

  it('returns the first verdict that is done, polling every interval', async () => {
    const c = clock();
    const verdict = await waitFor(reads(waiting, waiting, green), {
      timeoutMs: 600000,
      everyMs: 60000,
      ...c,
    });
    expect(verdict).toBe(green);
    expect(c.slept).toEqual([60000, 60000]);
  });

  it('times out with the last thing it read', async () => {
    const c = clock();
    const verdict = await waitFor(reads(waiting), { timeoutMs: 60000, everyMs: 30000, ...c });
    expect(verdict).toEqual({
      done: true,
      code: EXIT.timeout,
      text: `timed out after 1 min; last: ${waiting.text}`,
    });
    expect(c.slept).toEqual([30000, 30000]);
  });

  it('waits the whole timeout when it equals the interval, reading again at the deadline', async () => {
    const c = clock();
    const { read, at } = slowReads(c, 1000, waiting);
    const verdict = await waitFor(read, { timeoutMs: 60000, everyMs: 60000, ...c });
    expect(verdict).toEqual({
      done: true,
      code: EXIT.timeout,
      text: `timed out after 1 min; last: ${waiting.text}`,
    });
    expect(at).toEqual([0, 60000]);
    expect(c.slept).toEqual([59000]);
  });

  it('makes the last read at the deadline when reads take time', async () => {
    const c = clock();
    const { read, at } = slowReads(c, 1000, waiting);
    await waitFor(read, { timeoutMs: 180000, everyMs: 60000, ...c });
    expect(at).toEqual([0, 61000, 122000, 180000]);
    expect(c.slept).toEqual([60000, 60000, 57000]);
  });

  it('keeps 30 s between reads, so the last read may fall after the deadline', async () => {
    const c = clock();
    const { read, at } = slowReads(c, 1000, waiting);
    await waitFor(read, { timeoutMs: 90000, everyMs: 60000, ...c });
    expect(at).toEqual([0, 61000, 92000]);
    expect(c.slept).toEqual([60000, 30000]);
  });

  it('retries a failed read and stops after five in a row', async () => {
    const boom = new Error('gh pr view failed: HTTP 502');
    const c = clock();
    expect(
      await waitFor(reads(boom, boom, green), { timeoutMs: 600000, everyMs: 30000, ...c }),
    ).toBe(green);
    const verdict = await waitFor(reads(boom), { timeoutMs: 600000, everyMs: 30000, ...clock() });
    expect(verdict).toEqual({
      done: true,
      code: EXIT.look,
      text: '5 reads failed in a row; last: gh pr view failed: HTTP 502',
    });
  });

  it('counts only failed reads in a row: a good read between them starts the count again', async () => {
    const boom = new Error('gh pr view failed: HTTP 502');
    const flaky = [boom, waiting, boom, waiting, boom, waiting, boom, waiting, boom, waiting];
    const c = clock();
    expect(await waitFor(reads(...flaky, green), { timeoutMs: 600000, everyMs: 30000, ...c })).toBe(
      green,
    );
    expect(c.slept).toHaveLength(10);
  });

  it('names a failed read as the last thing seen when time runs out', async () => {
    const verdict = await waitFor(reads(waiting, new Error('timeout')), {
      timeoutMs: 30000,
      everyMs: 30000,
      ...clock(),
    });
    expect(verdict.text).toBe('timed out after 0.5 min; last: read failed: timeout');
  });

  it('reads once when there is no time, saying "not yet" instead of timed out', async () => {
    const c = clock();
    expect(await waitFor(reads(waiting), { timeoutMs: 0, everyMs: 60000, ...c })).toEqual({
      done: true,
      code: EXIT.timeout,
      text: `not yet: ${waiting.text}`,
    });
    expect(c.slept).toEqual([]);
    expect(await waitFor(reads(green), { timeoutMs: 0, everyMs: 60000, ...clock() })).toBe(green);
  });

  it('says a single read that failed is something to look at, not "not yet"', async () => {
    const boom = new Error('gh pr view failed: HTTP 502');
    expect(await waitFor(reads(boom), { timeoutMs: 0, everyMs: 60000, ...clock() })).toEqual({
      done: true,
      code: EXIT.look,
      text: 'read failed: gh pr view failed: HTTP 502',
    });
  });
});

describe('report', () => {
  it('prints one line naming the mode and target', () => {
    const verdict = { code: EXIT.done, text: 'CI green @abc1234: 2 pass' };
    expect(report(parseArgs(['ci', '941']), verdict)).toBe(
      'AUTO-WAIT ci #941: CI green @abc1234: 2 pass',
    );
    expect(report(parseArgs(['pr', '932']), { text: 'x' })).toBe('AUTO-WAIT pr #932: x');
    expect(report(parseArgs(['title', 'notes of the PR 9']), { text: 'x' })).toBe(
      'AUTO-WAIT title "notes of the PR 9": x',
    );
    expect(report(parseArgs(['sleep']), { text: '45 min passed' })).toBe(
      'AUTO-WAIT sleep: 45 min passed',
    );
  });

  it('keeps a gh error that runs over two lines on the one line', () => {
    // What gh prints when it cannot reach GitHub, as session-io's run() passes it on.
    const text =
      'read failed: gh pr view failed: error connecting to api.github.com\n' +
      'check your internet connection or https://githubstatus.com\n';
    expect(report(parseArgs(['ci', '941']), { code: EXIT.look, text })).toBe(
      'AUTO-WAIT ci #941: read failed: gh pr view failed: error connecting to api.github.com' +
        ' check your internet connection or https://githubstatus.com',
    );
  });
});
