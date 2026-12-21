// Pure helpers shared by tools/handoff.mjs, tools/status.mjs and the SessionStart hook.
// No I/O here, so they are unit-tested in session-core.test.mjs.

// Claude Code keeps at most 10,000 characters of hook output; stay below it.
export const HOOK_LIMIT = 9500;
export const BODY_TARGET = 8000;
export const BODY_MAX = 9000;

/** The single open issue labelled "handoff" (the pinned HANDOFF). */
export function pickHandoffIssue(issues) {
  if (issues.length === 0) {
    throw new Error('There is no open issue labelled "handoff": create and pin one.');
  }
  if (issues.length > 1) {
    const numbers = issues.map((i) => `#${i.number}`).join(', ');
    throw new Error(`Several open issues are labelled "handoff" (${numbers}): keep only one.`);
  }
  return issues[0];
}

/** Length rules for a new HANDOFF body: error refuses the write, warning is printed. */
export function checkBody(body) {
  const length = body.length;
  if (body.trim() === '') return { error: 'The new HANDOFF body is empty.', warning: null };
  if (length > BODY_MAX) {
    return {
      error: `HANDOFF is ${length} characters (max ${BODY_MAX}): move details to their own files.`,
      warning: null,
    };
  }
  const warning =
    length > BODY_TARGET ? `HANDOFF is ${length} characters (target <= ${BODY_TARGET}).` : null;
  return { error: null, warning };
}

/**
 * A write is safe only if the issue is still the version the edited file was saved from
 * (`base`, written next to it by `read --out`), so a session never overwrites a handoff
 * written meanwhile by the other machine, even if another session read it since.
 */
export function checkWrite(base, current) {
  if (!base) {
    return 'No base version for this file: save HANDOFF with node tools/handoff.mjs read --out <file>, edit it, then write.';
  }
  if (base.number !== current.number) {
    return `The file was saved from #${base.number} but the handoff issue is now #${current.number}: read --out again.`;
  }
  if (base.updatedAt !== current.updatedAt) {
    return (
      `HANDOFF #${current.number} changed since this file was saved (${base.updatedAt} -> ${current.updatedAt}): ` +
      'read --out again, merge your changes, then write.'
    );
  }
  return null;
}

const sameBody = (a, b) =>
  a.replace(/\r\n/g, '\n').trimEnd() === b.replace(/\r\n/g, '\n').trimEnd();

/**
 * The base to save after a write: the version fetched right after the edit, but only when it
 * still holds the body just sent. Otherwise the other machine wrote in between, and taking its
 * version as base would let the next write overwrite a handoff never read (DR-28): null.
 */
export function baseAfterWrite(written, fetched) {
  if (fetched.number !== written.number || !sameBody(written.body, fetched.body)) return null;
  return { number: fetched.number, updatedAt: fetched.updatedAt };
}

/** Header + body, cut so the whole output stays below HOOK_LIMIT. */
export function fitOutput(header, body, limit = HOOK_LIMIT) {
  const room = limit - header.length;
  if (body.length <= room) return header + body;
  return `${header}${body.slice(0, room - 120)}\n\n[cut here: run node tools/handoff.mjs read for the rest]\n`;
}

// Only people with write access may post the REVIEW that gates a merge: the repo is
// public, so anyone else can comment "REVIEW: PASS" (gh's authorAssociation). The same goes
// for a request to review a head again and for the report of a second reviewer (REVIEW-NEON or
// REVIEW-GPT).
export const REVIEWERS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

/** A REVIEW comment names 7 or more digits of a SHA, gh gives all 40: one is a prefix of the other. */
export const sameSha = (a, b) => a.startsWith(b) || b.startsWith(a);

/** `text` in a regular expression, word for word. */
export const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The lines of a comment, its accents in one form however they were typed.
const linesOf = (body) => body.normalize('NFC').split(/\r?\n/);

// The second reviewers of a PR (ADR-0001 M17, M20), by the name their line of a REVIEW opens with.
// The report of each opens with its label, REVIEW-<NAME>: SECOND_REVIEWER of neon-review-core.mjs
// (which imports this module) says the same, a test checks.
export const SECOND_NAMES = ['Neon', 'GPT'];
/** The label the report of the second reviewer `name` opens with: REVIEW-NEON, REVIEW-GPT. */
export const labelOf = (name) => `REVIEW-${name.toUpperCase()}`;
const LABELS = SECOND_NAMES.map(labelOf);
/** The name of the second reviewer whose report opens with `label`; undefined for any other. */
export const nameOf = (label) => SECOND_NAMES.find((name) => labelOf(name) === label);

const LINE_NAME = new RegExp(`^(${SECOND_NAMES.join('|')}):`);
// A label as a word of its own: not REVIEW-NEONX, not X-REVIEW-GPT.
const LABEL_WORD = new RegExp(`(?<![\\w-])(${LABELS.join('|')})(?![\\w-])`);

/**
 * What the line of the second reviewer in a REVIEW's opening paragraph says (ADR-0001 M17, M20,
 * skill review-pr §4): the first line above the first section that opens with "Neon:" or "GPT:".
 * `checked` once the review session checked the head's report, with the label and the head the
 * line names (the first label, and the first code span, after "đã kiểm"; null when it names none);
 * `pending` while it had none, whatever name it gives. Null for no such line, or another one
 * ("Neon: không áp dụng (PR chỉ docs)").
 */
function secondLine(body) {
  const lines = linesOf(body);
  const end = lines.findIndex((l) => l.startsWith('## '));
  const line = lines.slice(0, end < 0 ? lines.length : end).find((l) => LINE_NAME.test(l));
  if (!line) return null;
  const name = LINE_NAME.exec(line)[1];
  const rest = line.slice(name.length + 1);
  if (rest.startsWith(' chưa có báo cáo'))
    return { name, state: 'pending', label: null, sha: null };
  if (!rest.startsWith(' đã kiểm')) return null;
  const [, before, sha = null] = /^([^`]*)(?:`([0-9a-f]{7,40})`)?/u.exec(
    rest.slice(' đã kiểm'.length),
  );
  return { name, state: 'checked', label: LABEL_WORD.exec(before)?.[1] ?? null, sha };
}

const isReview = (c) => c.body.startsWith('REVIEW:') && REVIEWERS.has(c.authorAssociation);

/**
 * The last "REVIEW: …" comment of a PR written by a REVIEWER: verdict line, the head SHA
 * it names, the review level ("mức `risk:med`", skill review-pr §4) and the line of its second
 * reviewer (secondLine), null when not written. A "REVIEW-NEON:" or "REVIEW-GPT:" report never
 * opens with "REVIEW:".
 */
export function latestReview(comments) {
  const reviews = comments.filter(isReview);
  if (reviews.length === 0) return null;
  const body = reviews[reviews.length - 1].body;
  const verdict = body.split('\n')[0].slice('REVIEW:'.length).trim();
  const sha = body.match(/head `([0-9a-f]{7,40})`/)?.[1] ?? null;
  const level = body.match(/mức `(?:risk:)?(low|med|high)`/)?.[1] ?? null;
  return { verdict, sha, level, second: secondLine(body) };
}

// The first line of the comment that asks a clean session to review the same head again, once
// the coding session had nothing but the PR body to change, or the Owner overruled what blocked
// (ADR-0001 M15, auto-issues §3.4, §5): `XIN XEM LẠI: head \`<sha7>\` …`. It does not open with
// "REVIEW", so nothing that reads REVIEW comments takes it for one.
export const REVIEW_AGAIN = 'XIN XEM LẠI:';
const AGAIN_LINE = new RegExp(`^${REVIEW_AGAIN}.*\\bhead \`([0-9a-f]{7,40})\``, 'u');

/**
 * True when a XIN XEM LẠI for `sha` by someone with write access came after the latest REVIEW
 * (any head) by such a person: the review of that head is to be done again in a clean session.
 * gh lists comments oldest first.
 */
export function askedAgain(comments, sha) {
  let review = -1;
  let asked = -1;
  comments.forEach((c, i) => {
    if (!REVIEWERS.has(c.authorAssociation)) return;
    const [first] = linesOf(c.body);
    if (first.startsWith('REVIEW:')) review = i;
    const named = AGAIN_LINE.exec(first)?.[1];
    if (named && sameSha(named, sha)) asked = i;
  });
  return asked > review;
}

/**
 * The newest report of head `sha` by a second reviewer (ADR-0001 M17, M20): of the one whose
 * `label` is given (`REVIEW-NEON`, `REVIEW-GPT`), else of either. The report of the head is the
 * newest of either: a Neon run stopped for the quota, then GPT's of the same head, gives GPT's. A
 * comment by a REVIEWER whose first line is `<label>: PASS | CHANGES` and whose second names the
 * head, as tools/neon-review.mjs posts it (commentBody of neon-review-core.mjs): verdict, the count
 * of its "Phát hiện: <n>" (null when it has none), the SHA, the comment's link and its label; null
 * when there is none.
 */
export function secondReport(comments, sha, label) {
  const labels = label === undefined ? LABELS : [label];
  const top = new RegExp(`^(${labels.map(escape).join('|')}): (PASS|CHANGES)\\b`);
  let found = null;
  for (const c of comments) {
    if (!REVIEWERS.has(c.authorAssociation)) continue;
    const [first, second = ''] = linesOf(c.body);
    const [, opens, verdict] = top.exec(first) ?? [];
    const named = /head `([0-9a-f]{7,40})`/.exec(second)?.[1];
    if (!verdict || !named || !sameSha(named, sha)) continue;
    const findings = /Phát hiện: (\d+)/.exec(second)?.[1];
    found = {
      verdict,
      findings: findings === undefined ? null : Number(findings),
      sha: named,
      url: c.url ?? null,
      label: opens,
    };
  }
  return found;
}

/**
 * The final REVIEW of `head` (ADR-0001 M17, M20, M22), the one the pipeline acts on, or null. The
 * latest REVIEW must name the head, with no XIN XEM LẠI of it after (askedAgain). A docs-only PR
 * gets no second review (M17 scope), so that REVIEW is final. Otherwise the head needs the report
 * of its second reviewer too (secondReport, Neon's or GPT's; when `label` is given, only that
 * label counts — `agy-issues` requires `REVIEW-GPT`, M22/T-658), and the REVIEW is final when the
 * report has no finding, or once its line says it checked that report: the newest report of the
 * head came before it, and the line `<name>: đã kiểm <label> \`<sha>\`` names the head and that
 * report's label, with the name of that label (Owner, G1 of T-557; M20). The name in a line
 * "chưa có báo cáo" does not count. Fails closed: "checked" with no report of the head, posted
 * before it, naming another head or none, another label or none; a count it cannot read.
 */
export function finalReview(comments, head, { docsOnly = false, label } = {}) {
  const review = latestReview(comments);
  if (!review?.sha || !sameSha(review.sha, head) || askedAgain(comments, head)) return null;
  if (docsOnly) return review;
  const report = secondReport(comments, head, label);
  if (!report) return null;
  if (report.findings === 0) return review;
  const reviewAt = comments.findLastIndex(isReview);
  const reportAt = comments.findLastIndex((c) => secondReport([c], head, label));
  const line = review.second;
  const checked =
    line?.state === 'checked' &&
    line.label === report.label &&
    labelOf(line.name) === line.label &&
    line.sha !== null &&
    sameSha(line.sha, head);
  return checked && reportAt < reviewAt ? review : null;
}

/**
 * Pass / fail / pending counts of gh's statusCheckRollup. Skipped and neutral checks count
 * as none; any other finished result (FAILURE, STARTUP_FAILURE, STALE…) is a failure.
 */
export function checkCounts(rollup) {
  let pass = 0;
  let fail = 0;
  let pending = 0;
  for (const check of rollup) {
    const result = check.conclusion || check.state || '';
    if (check.status && check.status !== 'COMPLETED') pending++;
    else if (result === 'SUCCESS') pass++;
    else if (result === 'PENDING' || result === 'EXPECTED') pending++;
    else if (result !== 'SKIPPED' && result !== 'NEUTRAL') fail++;
  }
  return { pass, fail, pending };
}

/** One-line CI state from gh's statusCheckRollup (check runs and commit statuses). */
export function checksSummary(rollup) {
  const { pass, fail, pending } = checkCounts(rollup);
  if (pass + fail + pending === 0) return 'CI none';
  return `CI ${pass} pass, ${fail} fail, ${pending} pending`;
}
