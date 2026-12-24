/* global process, URL */
// What tools/auto-wait.mjs and tools/pipeline-next.mjs read (ADR-0001 M11, T-685): the PR and its
// workflow runs from GitHub, the runs of the second reviewer from this machine. The pure part that
// judges them: auto-wait-core.mjs.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newestRealRun, statusLine } from './auto-wait-core.mjs';
import { runName, runRoots } from './neon-review-core.mjs';
import { run } from './session-io.mjs';

export const gh = (args) => JSON.parse(run('gh', args, { timeout: 30000 }));

// The command that reads a run of the second reviewer (ADR-0001 M17, M20), next to this script:
// its state file decides.
const NEON_REVIEW = fileURLToPath(new URL('./neon-review.mjs', import.meta.url));

/**
 * One `node tools/neon-review.mjs status <N> --sha <sha>`: its exit code, and the reviewer and the
 * state its last line gives ("NEON #<N> @<sha7>: <state>", "GPT #…"; statusLine). A run that did
 * not end (timed out) has no code: -1.
 */
export const secondReviewStatus = (number) => (sha) => {
  const r = spawnSync(process.execPath, [NEON_REVIEW, 'status', String(number), '--sha', sha], {
    encoding: 'utf8',
    timeout: 120000,
    windowsHide: true,
  });
  const { reviewer, state } = statusLine(r.stdout ?? '');
  return {
    code: r.status ?? -1,
    reviewer,
    text: state || r.error?.message || r.stderr?.trim() || 'no output',
  };
};

const roots = () =>
  runRoots({ env: process.env, win: process.platform === 'win32', home: homedir() });

/** When the run of `reviewer` for that head started (ISO), or null when its state file says none. */
export function startedAt(reviewer, number, sha) {
  try {
    const file = join(roots()[reviewer], 'own', `${runName(number, sha)}.json`);
    return JSON.parse(readFileSync(file, 'utf8')).startedAt ?? null;
  } catch {
    return null;
  }
}

/**
 * The newest run on this machine that is not a dry run (newestRealRun): the state files
 * `own\pr-<N>-<sha7>.json` of the roots of both reviewers, as `neon-review` lists its runs. A file
 * it cannot read is left out.
 */
export const newestOnMachine = () => {
  const states = Object.entries(roots()).flatMap(([reviewer, root]) => {
    const own = join(root, 'own');
    if (!existsSync(own)) return [];
    return readdirSync(own)
      .filter((file) => /^pr-\d+-[0-9a-f]{7}\.json$/.test(file))
      .map((file) => {
        try {
          return { ...JSON.parse(readFileSync(join(own, file), 'utf8')), reviewer };
        } catch {
          return null;
        }
      });
  });
  return newestRealRun(states);
};

// What ciState / reviewState read. Not pr-status's loadPr: it also reads stacked PRs, the base CI
// tested and main's commits since, 5 + k gh calls a read where one does (review #944).
const PR_FIELDS =
  'number,state,body,headRefOid,headRefName,statusCheckRollup,comments,changedFiles';

/** The PR as ciState / reviewState read it; ciState reads the files itself, when it needs them. */
export const readPr = (number, more = '') =>
  gh(['pr', 'view', String(number), '--json', PR_FIELDS + more]);

/**
 * The workflow runs of a commit: CI is over only when they all ended, and with --since the verdict
 * is that of the PR's own run (see ciState).
 */
export const runsOf = (sha) =>
  gh([
    'api',
    `repos/{owner}/{repo}/actions/runs?head_sha=${sha}&per_page=100`,
    '--jq',
    '[.workflow_runs[] | {id, name, path, event, head_branch, status, conclusion, created_at}]',
  ]);

/**
 * The SHA of a branch on GitHub: ahead of the PR's head when GitHub missed a push (ciState). A
 * branch GitHub does not have fails with gh's "(HTTP 404)", which ciState takes for no news.
 */
export const branchSha = (name) =>
  gh([
    'api',
    `repos/{owner}/{repo}/git/ref/heads/${name.split('/').map(encodeURIComponent).join('/')}`,
  ]).object.sha;
