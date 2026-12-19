/* global process */
// Rotate the RESOLVED entries of the review notes ledger into a new write-once archive
// (ADR-0001 appendix M21, rule 3; T-643 #1946):
//
//   node tools/notes-rotate.mjs --dry-run                    the entries and bytes it would move
//   node tools/notes-rotate.mjs <yyyy-mm-dd>                 write docs/state/archive/
//                                                            review-notes-resolved-<date>.md and
//                                                            the new ledger, then check them
//   node tools/notes-rotate.mjs --check <sha> <yyyy-mm-dd>   read only: OK / FAIL per condition
//
// Works on the checkout it runs in, from its root: the ledger of HEAD is the source, so run it in
// a worktree of its own at origin/main, with a clean ledger. Pure part: notes-rotate-core.mjs.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LEDGER, notesRotateMain } from './notes-rotate-core.mjs';

// The ledger was 1.5 MB before the first rotation: well over the 1 MiB default.
const git = (args, encoding) =>
  execFileSync('git', args, { cwd: root, encoding, maxBuffer: 256 * 1024 * 1024 });

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

process.exitCode = notesRotateMain({
  argv: process.argv.slice(2),
  io: {
    resolve: (rev) => git(['rev-parse', '--verify', `${rev}^{commit}`], 'utf8').trim(),
    // Bytes, not text: the archive must hold the entries exactly as git has them.
    show: (sha) => git(['show', `${sha}:${LEDGER}`]),
    read: (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path)) : null),
    write(path, bytes) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), bytes);
    },
  },
  log: (line) => process.stdout.write(`${line}\n`),
});
