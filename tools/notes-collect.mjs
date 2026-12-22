/* global process */
// The non-blocking notes of merged PRs that the review notes ledger does not hold yet, read from
// their REVIEW comments (ADR-0001 appendix M23, rules 5 to 7; T-667 #2038):
//
//   node tools/notes-collect.mjs            PRs merged after the ledger's mark ("Đã vào sổ tới PR")
//   node tools/notes-collect.mjs <N>...     the PRs named, merged or not, whatever the mark
//
// Prints each note as the ledger holds it, for the one ledger PR at the end of a pipeline batch.
// Exit 0 no PR left to record (the batch may end), 1 a line or comment it cannot read (each printed
// with its PR, REVIEW and line; the other notes are printed too) or GitHub not read, 2 PRs left (not
// for PRs named), 64 usage. Reads the ledger of the checkout it runs in. Pure part: notes-collect-core.mjs.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXIT, collectReport, loadUncollected, markOf } from './notes-collect-core.mjs';
import { REVIEW_NOTES } from './pr-core.mjs';
import { run } from './session-io.mjs';

const gh = (args) => JSON.parse(run('gh', args, { timeout: 30000 }));

const named = process.argv.slice(2);
if (!named.every((arg) => /^[1-9]\d*$/.test(arg))) {
  process.stderr.write('usage: node tools/notes-collect.mjs [<PR number>...]\n');
  process.exit(EXIT.usage);
}
try {
  const root = run('git', ['rev-parse', '--show-toplevel']).trim();
  const mark = named.length ? null : markOf(readFileSync(join(root, REVIEW_NOTES), 'utf8'));
  const prs = named.length ? named.map(Number) : undefined;
  const { text, code } = collectReport({ mark, collected: loadUncollected({ mark, prs, gh }) });
  process.stdout.write(`${text}\n`);
  process.exitCode = code;
} catch (error) {
  process.stderr.write(`notes-collect: ${error.message}\n`);
  process.exitCode = EXIT.error;
}
