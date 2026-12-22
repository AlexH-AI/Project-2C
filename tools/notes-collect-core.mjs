// Pure part of tools/notes-collect.mjs and of the last part of tools/notes-for.mjs (T-667 #2038,
// ADR-0001 appendix M23, rules 5 to 7): the non-blocking notes of merged PRs, read from their REVIEW
// comments in the form skill review-pr §4 gives, that the ledger does not hold yet. A line it cannot
// read is an error, never left out in silence. `gh(args)` gives the JSON of one gh call.

import { fences } from './neon-review-core.mjs';
import { openNotes } from './notes-core.mjs';
import { isNotesOnly } from './pr-core.mjs';
import { REVIEWERS } from './session-core.mjs';

/** Exit codes: no PR left to record, a line or comment that cannot be read, PRs left, usage. */
export const EXIT = { done: 0, error: 1, pending: 2, usage: 64 };

const MARK = /^> Đã vào sổ tới PR #(\d+)\b/gmu;
const markLine = (number) => `> Đã vào sổ tới PR #${number} (thứ tự merge)`;

/** The PR of the ledger's mark line, the last one recorded in merge order; throws unless one. */
export function markOf(ledger) {
  const found = [...ledger.matchAll(MARK)];
  if (found.length !== 1) {
    throw new Error(`sổ có ${found.length} dòng "> Đã vào sổ tới PR #…", phải có đúng một`);
  }
  return Number(found[0][1]);
}

// Merge order, by number within one second.
const byMerge = (a, b) => a.mergedAt.localeCompare(b.mergedAt) || a.number - b.number;

/** Of `pulls`, those merged after the marked one, once each, in merge order. */
export function afterMark(pulls, marked) {
  const since = pulls.filter((p) => p.mergedAt && byMerge(p, marked) > 0);
  return [...new Map(since.map((p) => [p.number, p])).values()].sort(byMerge);
}

const LEVEL = '(Critical|High|Medium|Low|Nit) / ([ECDGSPBTA])';
// `- [không chặn · Low / E · nguồn: Neon (NEON-9-1) · đích: [T-1 #2]] text`; a Nit needs no target.
const NOTE = new RegExp(
  `^- \\[không chặn · ${LEVEL}(?: · nguồn: ([^·]+?))?(?: · đích: (.+?))?\\] (.+)$`,
  'u',
);
// About the PR body alone, so nothing to fix in the repo.
const BODY_ONLY = /^- \[không chặn · .+? · không vào sổ: .+?\] ./u;
/**
 * Whether a line is meant as a non-blocking note, in whatever form: the bracket anywhere but in a
 * code span, which quotes it, or an item that opens with the words. Set in, those words only say why
 * the item above does not block.
 */
const likeNote = (line) =>
  /\[\s*không chặn/iu.test(line.replace(/`[^`]*`/g, '')) ||
  /^(?:[-*+]|\d+[.)])\s+\**không chặn/iu.test(line);
// A path, with or without its line: `tools/a.mjs:12`, `CLAUDE.md`.
const PATH = /`[^`\s]*[/.]\w[^`]*`/;
const HEADINGS = ['## Spec', '## Standards', '## Correctness', '## Tóm tắt'];
const ACCEPTANCE = 'nghiem-thu-v1.md';

/** The note of a line, null when its form is wrong. */
function noteOf(line) {
  const [, level, axis, source = null, target, text] = NOTE.exec(line) ?? [];
  if (!level || (level !== 'Nit' && !target)) return null;
  // `[T-1 #2]` without its brackets; a target the skill no longer gives (`DS mới — …`) as it is.
  const label = target ? target.replace(/^\[([^\]]*)\]$/, '$1') : 'khi sửa file';
  if (label.startsWith('[')) return null;
  const needsIssue =
    ['Critical', 'High', 'Medium'].includes(level) || (level === 'Low' && 'DSG'.includes(axis));
  return { label, level: `${level} / ${axis}`, source, text, needsIssue, nit: level === 'Nit' };
}

/** The notes and errors of one REVIEW comment, and how many notes only concern the PR body. */
function readReview({ body, url = null }) {
  const lines = body.normalize('NFC').split(/\r?\n/);
  const marks = fences(lines);
  const sha = /head `([0-9a-f]{7,40})`/.exec(body)?.[1] ?? null;
  const notes = [];
  const errors = [];
  const fail = (what, line = null) => errors.push({ sha, url, line, what });
  if (!sha) fail('comment REVIEW không nêu head');
  for (const heading of HEADINGS) {
    if (!lines.some((l, i) => l.startsWith(heading) && !marks[i].inside))
      fail(`comment REVIEW thiếu mục "${heading}"`);
  }
  if (marks.at(-1).inside && !marks.at(-1).fence) fail('comment REVIEW có khối code không đóng');
  let checked = false;
  let bodyOnly = 0;
  let open = null;
  lines.forEach((line, i) => {
    const code = marks[i].inside || marks[i].fence;
    const like = !code && likeNote(line);
    if (open && !like && (/^\s/.test(line) || line === '')) {
      open.text = `${open.text} ${line.trim().replace(/^[-*+] /, '')}`.trimEnd();
      return;
    }
    open = null;
    if (code) return;
    // The findings of the second reviewer that were wrong stay in the comment (review-pr §4).
    if (line.startsWith('## ')) checked = /^## (Neon|GPT)\b/.test(line);
    if (checked || !like) return;
    if (BODY_ONLY.test(line)) {
      bodyOnly += 1;
      return;
    }
    open = noteOf(line);
    if (open) notes.push(Object.assign(open, { line: i + 1 }));
    else fail(line.trim(), i + 1);
  });
  // A note of the ledger names a file, or notes-for never shows it to a task.
  const lost = (note) => !note.nit && !PATH.test(note.text);
  for (const { line } of notes.filter(lost)) fail(lines[line - 1], line);
  return { sha, notes: notes.filter((note) => !lost(note)), errors, bodyOnly };
}

/** A note as another round repeats it: its first file and first words, whatever lines it names. */
function keyOf({ text }) {
  const file = /`([^`]+)`/.exec(text)?.[1].replace(/:\d.*$/, '');
  const words = text.replace(/`[^`]*`/g, ' ').replace(/[^\p{L}]+/gu, ' ');
  return `${file} ${words.trim().slice(0, 60)}`;
}

/**
 * What the ledger takes from a merged PR: the notes of its last REVIEW, then those of the rounds
 * before that it does not repeat (`earlier`: their head). A Nit stays on GitHub, unless it names the
 * acceptance list. Null for a PR of the ledger alone, which needs no REVIEW.
 */
export function collectPr({ number, mergeSha, files, comments }) {
  const reviews = comments
    .filter((c) => c.body.startsWith('REVIEW:') && REVIEWERS.has(c.authorAssociation))
    .map(readReview)
    .reverse();
  if (!reviews.length && isNotesOnly(files)) return null;
  const all = [];
  for (const [round, { sha, notes }] of reviews.entries()) {
    // Against the later rounds only: two notes of one REVIEW in the same words are two notes.
    const seen = new Set(all.map(keyOf));
    const fresh = notes.filter((note) => !seen.has(keyOf(note)));
    all.push(...fresh.map((note) => ({ ...note, earlier: round ? sha : null })));
  }
  const notes = all.filter((note) => !note.nit || note.text.includes(ACCEPTANCE));
  const none = { sha: null, url: null, line: null, what: 'không có comment REVIEW nào' };
  return {
    number,
    mergeSha,
    sha: reviews[0]?.sha ?? null,
    notes,
    leftOut: { nit: all.length - notes.length, body: reviews[0]?.bodyOnly ?? 0 },
    errors: reviews.length ? reviews.flatMap((r) => r.errors) : [none],
  };
}

const noteLine = ({ label, level, text }) => `**[${label}]** ${level} · ${text}`;

/** The group of a PR as the ledger holds it: its number and SHAs, then one line a note. */
const groupOf = ({ number, sha, mergeSha, notes }) => [
  `- PR #${number}, REVIEW @\`${sha}\`, \`main\` \`${mergeSha?.slice(0, 8) ?? 'chưa merge'}\`:`,
  ...notes.map((note) => {
    const source = note.source
      ? ` (${/[A-Z]+-\d+-\d+/.exec(note.source)?.[0] ?? note.source})`
      : '';
    const earlier = note.earlier
      ? ` (REVIEW trước @\`${note.earlier}\`, REVIEW cuối không nhắc lại: kiểm trên code)`
      : '';
    return `  - ${noteLine(note)}${source}${earlier}`;
  }),
];

const numbers = (prs) => prs.map((p) => `#${p.number}`).join(', ');

/**
 * What the command prints for the PRs after the mark, and its exit code; `mark` is null for PRs named
 * by hand, which say nothing of what the ledger holds.
 */
export function collectReport({ mark, collected }) {
  const named = mark === null;
  if (!collected.length) {
    const text = named
      ? 'PR đã nêu chỉ sửa sổ: không có REVIEW để đọc.'
      : `Không còn PR nào chưa vào sổ (mốc PR #${mark}).`;
    return { text, code: EXIT.done };
  }
  const prs = `${collected.length} PR (${numbers(collected)})`;
  const out = [named ? `Ghi chú của ${prs}:` : `Chưa vào sổ: ${prs}, sau mốc PR #${mark}.`];
  for (const one of collected.filter((c) => c.notes.length)) out.push('', ...groupOf(one));
  out.push('');
  const left = collected.filter((c) => c.leftOut.nit || c.leftOut.body);
  if (left.length) {
    const each = left.map(
      ({ number, leftOut: { nit, body } }) => `#${number} (${nit} Nit, ${body} mục "không vào sổ")`,
    );
    out.push(`Chỉ ở comment REVIEW: ${each.join(', ')}.`);
  }
  const issues = collected.filter((c) => c.notes.some((n) => n.needsIssue));
  if (issues.length) {
    const count = issues.flatMap((c) => c.notes).filter((n) => n.needsIssue).length;
    out.push(
      `Phải có Issue (Medium trở lên, Low / D, S, G): ${count} mục, ở PR ${numbers(issues)}.`,
    );
  }
  if (!named)
    out.push(`PR sổ ghi xong thì đổi dòng mốc của sổ thành: ${markLine(collected.at(-1).number)}`);
  const errors = collected.flatMap((c) => c.errors.map((e) => errorLine(c, e)));
  if (errors.length) out.push('', ...errors);
  const read = named ? EXIT.done : EXIT.pending;
  return { text: out.join('\n'), code: errors.length ? EXIT.error : read };
}

/** An error with the place to look at. */
export function errorLine({ number }, { sha, url, line, what }) {
  const at = [`PR #${number}`, sha && `REVIEW @\`${sha}\`${line ? ` dòng ${line}` : ''}`];
  return `LỖI ${at.filter(Boolean).join(', ')}${url ? ` (${url})` : ''}: ${what}`;
}

/**
 * The notes as `openNotes` reads the ledger's, `line` naming their PR, and the head of a note only an
 * earlier REVIEW has: the PR may have fixed it before it merged.
 */
export function pendingNotes(collected, repoFiles) {
  const from = ({ earlier }) =>
    earlier ? `, chỉ ở REVIEW trước @\`${earlier}\`: có thể đã sửa, kiểm trên code` : '';
  return collected.flatMap((one) =>
    openNotes(['## OPEN', ...groupOf(one)].join('\n'), repoFiles)
      .filter(() => one.notes.length)
      .map((note, i) => ({
        ...note,
        text: noteLine(one.notes[i]),
        line: `chưa vào sổ, PR #${one.number} (mục ${i + 1}${from(one.notes[i])})`,
      })),
  );
}

const PULL = '{number, mergedAt: .merged_at, updatedAt: .updated_at}';
const PAGE = 100;
const FIELDS = 'comments,files,mergeCommit';

/**
 * The PRs merged after the one of `mark`, or those named in `prs`, each as `collectPr` reads it.
 * Closed PRs come newest update first and a merge updates its PR, so the pages end at the first
 * update before the mark: no search index to lag behind, and no PR lost for its low number.
 */
export function loadUncollected({ mark, prs, gh }) {
  const collect = (number) => {
    const pr = gh(['pr', 'view', String(number), '--json', FIELDS]);
    const files = pr.files.map((f) => f.path);
    return collectPr({ number, mergeSha: pr.mergeCommit?.oid, files, comments: pr.comments });
  };
  if (prs) return prs.map(collect).filter(Boolean);
  const marked = gh(['api', `repos/{owner}/{repo}/pulls/${mark}`, '--jq', PULL]);
  if (!marked.mergedAt) throw new Error(`PR #${mark} của dòng mốc chưa merge`);
  const pulls = [];
  for (let page = 1; ; page += 1) {
    const query = `state=closed&sort=updated&direction=desc&per_page=${PAGE}&page=${page}`;
    const read = gh(['api', `repos/{owner}/{repo}/pulls?${query}`, '--jq', `[.[] | ${PULL}]`]);
    pulls.push(...read);
    if (read.length < PAGE || read.at(-1).updatedAt < marked.mergedAt) break;
  }
  return afterMark(pulls, marked)
    .map((p) => collect(p.number))
    .filter(Boolean);
}
