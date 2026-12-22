/* global process */
// Which OPEN notes of the review notes ledger name the files a task changes (T-261,
// CLAUDE.md § "Quy trình một task"):
//
//   node tools/notes-for.mjs <issue>                  the Issue's "File / thư mục được phép sửa"
//   node tools/notes-for.mjs --diff [--base <ref>]    files this branch changed, committed or not,
//                                                     since <ref> (default origin/main)
//   node tools/notes-for.mjs --pr <N>                 the PR's files
//   node tools/notes-for.mjs --files <path|glob>...   while writing an Issue
//
// Reads the ledger of the checkout it runs in, then from GitHub the notes of the PRs merged since
// that the ledger does not hold yet (T-667, notes-collect-core.mjs); without GitHub it says that part
// is missing and lists the rest. The PR answers each "Trùng file" note in its "Ghi chú OPEN liên
// quan" section; review-pr checks that with --pr. Pure part: notes-core.mjs.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { errorLine, loadUncollected, markOf, pendingNotes } from './notes-collect-core.mjs';
import {
  allowedPatterns,
  formatRelated,
  hintFor,
  labelledNotes,
  openNotes,
  relatedNotes,
  targetPatterns,
} from './notes-core.mjs';
import { REVIEW_NOTES } from './pr-core.mjs';
import { run } from './session-io.mjs';

const USAGE =
  'usage: node tools/notes-for.mjs <issue> | --diff [--base <ref>] | --pr <N> | --files <path|glob>...';

const lines = (text) => text.split(/\r?\n/).filter(Boolean);
// Paths with Vietnamese letters stay readable instead of quoted octal escapes.
const git = (args, cwd) => run('git', ['-c', 'core.quotePath=false', ...args], { cwd });
const gh = (args) => run('gh', args, { timeout: 30000 });

const isNumber = (value) => /^\d+$/.test(value ?? '');

/**
 * The files to look for, how the first output line names them, the hint to end with (`hintFor`),
 * and the Issue whose labelled notes to list too.
 */
function targetsOf(argv, root, files) {
  const [mode, ...rest] = argv;
  if (isNumber(mode)) {
    const body = gh(['issue', 'view', mode, '--json', 'body', '--jq', '.body']);
    const targets = allowedPatterns(body, files);
    const source = `Issue #${mode} (${targets.length} đường dẫn / glob)`;
    return { targets, source, hint: hintFor('issue', mode), issue: mode };
  }
  if (mode === '--pr' && isNumber(rest[0])) {
    // A renamed file counts under its old name too: a note may name it so.
    const path = `repos/{owner}/{repo}/pulls/${rest[0]}/files?per_page=100`;
    const jq = '.[] | .filename, (.previous_filename // empty)';
    const targets = [...new Set(lines(gh(['api', '--paginate', path, '--jq', jq])))];
    return { targets, source: `PR #${rest[0]} (${targets.length} file)`, hint: hintFor('pr') };
  }
  if (mode === '--diff' && (rest.length === 0 || (rest[0] === '--base' && rest.length === 2))) {
    const base = rest[1] ?? 'origin/main';
    // --no-renames: a renamed file is listed under its old name as well as its new one.
    const changed = [
      ...lines(git(['diff', '--name-only', '--no-renames', `${base}...HEAD`], root)),
      ...lines(git(['diff', '--name-only', '--no-renames', 'HEAD'], root)),
      ...lines(git(['ls-files', '--others', '--exclude-standard'], root)),
    ];
    const targets = [...new Set(changed)];
    return {
      targets,
      source: `nhánh này so với ${base} (${targets.length} file, kể cả chưa commit)`,
      hint: hintFor('diff'),
    };
  }
  if (mode === '--files' && rest.length) {
    const targets = targetPatterns(rest, files);
    const source = `--files (${targets.length} đường dẫn / glob)`;
    return { targets, source, hint: hintFor('files') };
  }
  return null;
}

/**
 * The notes of the PRs merged after the ledger's mark, as `openNotes` gives the ledger's, and what
 * of them is missing: all, without GitHub or a mark, or the lines that cannot be read.
 */
function uncollected(ledger, files) {
  try {
    const mark = markOf(ledger);
    const collected = loadUncollected({ mark, gh: (args) => JSON.parse(gh(args)) });
    const missing = collected.flatMap((c) => c.errors.map((e) => errorLine(c, e)));
    return { notes: pendingNotes(collected, files), missing };
  } catch (error) {
    const missing = [`không đọc được ghi chú của PR chưa vào sổ (${error.message}).`];
    return { notes: [], missing };
  }
}

function main() {
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const files = lines(git(['ls-files'], root));
  const asked = targetsOf(process.argv.slice(2), root, files);
  if (!asked) {
    process.stderr.write(`${USAGE}\n`);
    process.exit(2);
  }
  const ledger = readFileSync(join(root, REVIEW_NOTES), 'utf8');
  const pending = uncollected(ledger, files);
  const notes = [...openNotes(ledger, files), ...pending.notes];
  const commit = git(['rev-parse', '--short', 'HEAD'], root).trim();
  const head = `Ghi chú OPEN của ${REVIEW_NOTES} @ ${commit} và của PR chưa vào sổ, theo ${asked.source}.`;
  const related = relatedNotes(notes, asked.targets);
  const labelled = asked.issue ? labelledNotes(notes, asked.issue) : [];
  process.stdout.write(`${formatRelated({ ...related, labelled }, head, asked.hint)}\n`);
  if (pending.missing.length)
    process.stdout.write(`\nDANH SÁCH THIẾU:\n${pending.missing.join('\n')}\n`);
}

main();
