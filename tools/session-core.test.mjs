import { describe, expect, it } from 'vitest';
import { SECOND_REVIEWER, commentBody } from './neon-review-core.mjs';
import {
  HOOK_LIMIT,
  baseAfterWrite,
  checkBody,
  checkWrite,
  checksSummary,
  finalReview,
  fitOutput,
  escape,
  labelOf,
  latestReview,
  nameOf,
  pickHandoffIssue,
  SECOND_NAMES,
  secondReport,
} from './session-core.mjs';

const issue = (number, updatedAt = '2026-10-03T01:00:00Z') => ({
  number,
  title: 'HANDOFF',
  body: 'body',
  updatedAt,
});

describe('pickHandoffIssue', () => {
  it('returns the only open handoff issue', () => {
    expect(pickHandoffIssue([issue(7)]).number).toBe(7);
  });

  it('fails when there is none', () => {
    expect(() => pickHandoffIssue([])).toThrow(/no open issue labelled "handoff"/);
  });

  it('fails when there are several, naming them', () => {
    expect(() => pickHandoffIssue([issue(7), issue(9)])).toThrow(/#7, #9/);
  });
});

describe('checkBody', () => {
  it('accepts a short body', () => {
    expect(checkBody('a'.repeat(8000))).toEqual({ error: null, warning: null });
  });

  it('warns above 8,000 characters', () => {
    const result = checkBody('a'.repeat(8001));
    expect(result.error).toBeNull();
    expect(result.warning).toMatch(/8001/);
  });

  it('accepts exactly 9,000 characters, with a warning', () => {
    const result = checkBody('a'.repeat(9000));
    expect(result.error).toBeNull();
    expect(result.warning).toMatch(/9000/);
  });

  it('refuses above 9,000 characters', () => {
    expect(checkBody('a'.repeat(9001)).error).toMatch(/9001/);
  });

  it('refuses an empty body', () => {
    expect(checkBody(' \n ').error).toMatch(/empty/);
  });
});

describe('checkWrite', () => {
  // The base version saved next to the file by `read --out`.
  const base = { number: 7, updatedAt: '2026-10-03T01:00:00Z' };

  it('allows a write when the issue is unchanged since the file was saved', () => {
    expect(checkWrite(base, issue(7))).toBeNull();
  });

  it('refuses a file that was not saved by read --out (no base version)', () => {
    expect(checkWrite(null, issue(7))).toMatch(/read --out/);
  });

  it('refuses when the issue changed since the file was saved', () => {
    expect(checkWrite(base, issue(7, '2026-10-03T02:00:00Z'))).toMatch(/changed since/);
  });

  it('refuses when the file was saved from another issue', () => {
    expect(checkWrite(base, issue(9))).toMatch(/#7.*#9/);
  });
});

describe('baseAfterWrite', () => {
  const written = { number: 7, body: 'mine\n' };
  const fetched = (over = {}) => ({
    ...issue(7, '2026-10-03T02:00:00Z'),
    body: 'mine\n',
    ...over,
  });

  it('is the version fetched after the edit when it holds the body just sent', () => {
    expect(baseAfterWrite(written, fetched())).toEqual({
      number: 7,
      updatedAt: '2026-10-03T02:00:00Z',
    });
  });

  it('ignores line endings and trailing blank space', () => {
    const sent = { number: 7, body: 'a\r\nb\r\n' };
    expect(baseAfterWrite(sent, fetched({ body: 'a\nb' }))).not.toBeNull();
  });

  it('is null when the other machine wrote between the edit and the fetch', () => {
    expect(baseAfterWrite(written, fetched({ body: 'theirs\n' }))).toBeNull();
  });

  it('is null when the handoff issue is another one', () => {
    expect(baseAfterWrite(written, fetched({ number: 8 }))).toBeNull();
  });
});

describe('fitOutput', () => {
  it('keeps short output unchanged', () => {
    expect(fitOutput('head\n', 'body')).toBe('head\nbody');
  });

  it('cuts long output below the hook limit with a marker', () => {
    const out = fitOutput('head\n', 'x'.repeat(20000));
    expect(out.length).toBeLessThan(HOOK_LIMIT);
    expect(HOOK_LIMIT).toBeLessThan(10000);
    expect(out).toMatch(/\[cut here/);
  });

  it('cuts to the room left after a long header (DR6-64 S9)', () => {
    const out = fitOutput(`${'h'.repeat(199)}\n`, 'x'.repeat(9400));
    expect(out.length).toBeLessThanOrEqual(HOOK_LIMIT);
    expect(out).toMatch(/\[cut here/);
  });
});

describe('latestReview', () => {
  const comment = (body, authorAssociation = 'OWNER') => ({ body, authorAssociation });

  it('returns the last REVIEW comment with its verdict, head SHA and level', () => {
    const review = latestReview([
      comment('REVIEW: CHANGES\nPR #5, head `aaaaaaa`, mức `low`.'),
      comment('looks fine'),
      comment('REVIEW: PASS (kèm ghi chú)\nPR #5, head `b37132d`, mức `low`.'),
    ]);
    expect(review).toEqual({
      verdict: 'PASS (kèm ghi chú)',
      sha: 'b37132d',
      level: 'low',
      second: null,
    });
  });

  it('returns null when nobody reviewed yet', () => {
    expect(latestReview([comment('hi')])).toBeNull();
  });

  it('keeps a review without a SHA', () => {
    expect(latestReview([comment('REVIEW: PASS')])).toEqual({
      verdict: 'PASS',
      sha: null,
      level: null,
      second: null,
    });
  });

  it('reads the Neon line of the opening paragraph (ADR-0001 M17)', () => {
    const neon = (line) =>
      latestReview([comment(`REVIEW: PASS\n\nPR #5, head \`b37132d\`, mức \`low\`.\n${line}`)])
        .second?.state ?? null;
    expect(neon('Neon: đã kiểm REVIEW-NEON `b37132d` (link), thêm 2 mục, 1 mục sai.')).toBe(
      'checked',
    );
    expect(neon('Neon: chưa có báo cáo cho `b37132d`.')).toBe('pending');
    expect(neon('Neon: không áp dụng (PR chỉ docs).')).toBeNull();
    expect(neon('')).toBeNull();
    // However its accents were typed.
    expect(neon('Neon: đã kiểm REVIEW-NEON `b37132d`.'.normalize('NFD'))).toBe('checked');
    // Only a line that opens with it, and only above the first section.
    expect(neon('Ghi chú. Neon: đã kiểm REVIEW-NEON `b37132d`.')).toBeNull();
    expect(neon('\n## Correctness\nNeon: đã kiểm REVIEW-NEON `b37132d`.')).toBeNull();
    // The first Neon line counts.
    expect(neon('Neon: chưa có báo cáo cho `b37132d`.\nNeon: đã kiểm REVIEW-NEON `b37132d`.')).toBe(
      'pending',
    );
  });

  it('never takes a REVIEW-NEON report for a REVIEW (ADR-0001 M17)', () => {
    const reviewed = [comment('REVIEW: CHANGES\nPR #5, head `b37132d`, mức `low`.')];
    const neon = comment(
      'REVIEW-NEON: PASS\nPR #5, head `b37132d`. Phát hiện: 0 (Neon xếp chặn: 0).',
    );
    expect(latestReview([...reviewed, neon])).toEqual(latestReview(reviewed));
    expect(latestReview([neon])).toBeNull();
  });

  it('reads the line of the second reviewer, Neon or GPT: name, state, label and head (ADR-0001 M20)', () => {
    const second = (line) =>
      latestReview([comment(`REVIEW: PASS\n\nPR #5, head \`b37132d\`, mức \`low\`.\n${line}`)])
        .second;
    expect(second('GPT: đã kiểm REVIEW-GPT `b37132d` (link), thêm 2 mục, 1 mục sai.')).toEqual({
      name: 'GPT',
      state: 'checked',
      label: 'REVIEW-GPT',
      sha: 'b37132d',
    });
    expect(second('GPT: chưa có báo cáo cho `b37132d`.')).toEqual({
      name: 'GPT',
      state: 'pending',
      label: null,
      sha: null,
    });
    expect(second('Neon: đã kiểm REVIEW-NEON `b37132d` (link), thêm 2 mục.')).toEqual({
      name: 'Neon',
      state: 'checked',
      label: 'REVIEW-NEON',
      sha: 'b37132d',
    });
    // As written: a label it does not know, none, or no head.
    expect(second('GPT: đã kiểm REVIEW-NEON `b37132d`.')).toMatchObject({ label: 'REVIEW-NEON' });
    expect(second('GPT: đã kiểm REVIEW-GPTX `b37132d`.')).toMatchObject({ label: null });
    expect(second('GPT: đã kiểm báo cáo `b37132d`.')).toMatchObject({
      label: null,
      sha: 'b37132d',
    });
    expect(second('GPT: đã kiểm REVIEW-GPT (link).')).toMatchObject({
      label: 'REVIEW-GPT',
      sha: null,
    });
    // The first line of either name counts; a name it does not know is no line.
    expect(second('GPT: chưa có báo cáo.\nNeon: đã kiểm REVIEW-NEON `b37132d`.')).toMatchObject({
      name: 'GPT',
      state: 'pending',
    });
    expect(second('Codex: đã kiểm REVIEW-CODEX `b37132d`.')).toBeNull();
    expect(second('GPT: không áp dụng (PR chỉ docs).')).toBeNull();
  });

  it('never takes a REVIEW-GPT report for a REVIEW, a newer one changes nothing (ADR-0001 M20)', () => {
    const reviewed = [
      comment(
        'REVIEW: CHANGES\nPR #5, head `b37132d`, mức `low`.\nGPT: chưa có báo cáo cho `b37132d`.',
      ),
    ];
    const gpt = comment('REVIEW-GPT: PASS\nPR #5, head `b37132d`. Phát hiện: 0 (GPT xếp chặn: 0).');
    expect(latestReview([...reviewed, gpt])).toEqual(latestReview(reviewed));
    expect(latestReview([...reviewed, gpt]).second).toMatchObject({
      name: 'GPT',
      state: 'pending',
    });
    expect(latestReview([gpt])).toBeNull();
  });

  it('takes no SHA of fewer than 7 hex characters: it would match many heads (DR6-64 S3)', () => {
    for (const sha of ['a', 'b37132', 'b37132G']) {
      expect(latestReview([comment(`REVIEW: PASS\nPR #5, head \`${sha}\`.`)]).sha, sha).toBeNull();
    }
  });

  it('reads a SHA of up to 40 hex characters, none longer (CLR6-F6)', () => {
    const full = 'b37132d'.padEnd(40, 'a');
    expect(latestReview([comment(`REVIEW: PASS\nPR #5, head \`${full}\`.`)]).sha).toBe(full);
    expect(latestReview([comment(`REVIEW: PASS\nPR #5, head \`${full}a\`.`)]).sha).toBeNull();
  });

  it('takes only a comment that opens with REVIEW:, from a member too (CLR6-F6)', () => {
    const review = latestReview([
      comment('REVIEW: PASS\nPR #5, head `aaaaaaa`, mức `low`.', 'MEMBER'),
      comment('Anh xem: REVIEW: CHANGES ở trên là của head cũ `bbbbbbb`.'),
    ]);
    expect(review).toEqual({ verdict: 'PASS', sha: 'aaaaaaa', level: 'low', second: null });
  });

  it('reads a level written as risk:<level>', () => {
    const review = latestReview([
      comment('REVIEW: PASS\nPR #5, head `b37132d`, mức `risk:med` (nâng từ low).'),
    ]);
    expect(review.level).toBe('med');
  });

  it('ignores REVIEW comments from anyone without write access', () => {
    const review = latestReview([
      comment('REVIEW: CHANGES\nPR #5, head `aaaaaaa`, mức `low`.', 'COLLABORATOR'),
      comment('REVIEW: PASS\nPR #5, head `bbbbbbb`, mức `low`.', 'CONTRIBUTOR'),
      comment('REVIEW: PASS\nPR #5, head `ccccccc`, mức `low`.', 'NONE'),
      { body: 'REVIEW: PASS\nPR #5, head `ddddddd`, mức `low`.' },
    ]);
    expect(review).toEqual({ verdict: 'CHANGES', sha: 'aaaaaaa', level: 'low', second: null });
  });
});

// A head and a REVIEW / REVIEW-NEON / XIN XEM LẠI of the auto-issues pipeline (ADR-0001 M17).
const H = 'abc1234def5678abc1234def5678abc1234def56';
const OLD = '0110000aaaa1111bbbb2222cccc3333dddd44444';
const say = (body, authorAssociation = 'OWNER', url = 'https://github.com/o/r/pull/9#c') => ({
  body,
  authorAssociation,
  url,
});
const reviewOf = (verdict, sha, neon = null) =>
  say(
    `REVIEW: ${verdict}\n\nPR #9, head \`${sha.slice(0, 7)}\`, mức \`high\`.` +
      (neon ? `\n${neon}` : ''),
  );
const PENDING = 'Neon: chưa có báo cáo cho `abc1234`.';
const CHECKED = 'Neon: đã kiểm REVIEW-NEON `abc1234` (link), thêm 1 mục, 0 mục sai.';
const neonOf = (verdict, sha, findings, who = 'OWNER', url = 'https://github.com/o/r/pull/9#n') =>
  say(
    `REVIEW-NEON: ${verdict}\nPR #9, head \`${sha.slice(0, 7)}\`. Phát hiện: ${findings} ` +
      `(Neon xếp chặn: 0). Thư mục: C:\\workspace\\neon-review\\pr-9-${sha.slice(0, 7)}.\n\n# Báo cáo`,
    who,
    url,
  );
const gptOf = (verdict, sha, findings, url = 'https://github.com/o/r/pull/9#g', who = 'OWNER') =>
  say(
    `REVIEW-GPT: ${verdict}\nPR #9, head \`${sha.slice(0, 7)}\`. Phát hiện: ${findings} ` +
      `(GPT xếp chặn: 1).\nModel: gpt-6.2-sol, mức xhigh (theo log phiên)\n\n# Báo cáo`,
    who,
    url,
  );
const againOf = (sha) =>
  say(`XIN XEM LẠI: head \`${sha.slice(0, 7)}\` (auto-issues). Thân PR đã sửa.`);

describe('secondReport', () => {
  it('takes the newest REVIEW-NEON of the head: verdict, findings of line two, SHA, link', () => {
    const comments = [
      neonOf('CHANGES', H, 3, 'OWNER', 'u1'),
      neonOf('PASS', H, 2, 'MEMBER', 'u2'),
      reviewOf('PASS', H),
    ];
    expect(secondReport(comments, H)).toEqual({
      verdict: 'PASS',
      findings: 2,
      sha: 'abc1234',
      url: 'u2',
      label: 'REVIEW-NEON',
    });
    expect(secondReport(comments, 'abc1234')).toMatchObject({ url: 'u2' });
  });

  it('counts only a report of someone with write access, of that head, opening the comment', () => {
    for (const comments of [
      [],
      [neonOf('PASS', H, 0, 'NONE')],
      [neonOf('PASS', H, 0, 'CONTRIBUTOR')],
      [neonOf('PASS', OLD, 0)],
      [say(`Anh xem báo cáo:\n${neonOf('PASS', H, 0).body}`)],
      [say('REVIEW-NEON: MAYBE\nPR #9, head `abc1234`. Phát hiện: 0.')],
      // The head only further down: line two names it.
      [say('REVIEW-NEON: PASS\nPR #9.\nhead `abc1234`. Phát hiện: 0.')],
    ]) {
      expect(secondReport(comments, H), JSON.stringify(comments)).toBeNull();
    }
  });

  it('gives no count when line two has none', () => {
    const comments = [say('REVIEW-NEON: CHANGES\nPR #9, head `abc1234`.')];
    expect(secondReport(comments, H)).toMatchObject({ verdict: 'CHANGES', findings: null });
  });

  it('reads the report of the label asked for, REVIEW-GPT too, never the other one (ADR-0001 M20)', () => {
    const comments = [
      gptOf('CHANGES', H, 4, 'g1'),
      neonOf('PASS', H, 0, 'OWNER', 'n1'),
      gptOf('PASS', OLD, 1, 'g-old'),
    ];
    expect(secondReport(comments, H, 'REVIEW-GPT')).toEqual({
      verdict: 'CHANGES',
      findings: 4,
      sha: 'abc1234',
      url: 'g1',
      label: 'REVIEW-GPT',
    });
    expect(secondReport(comments, H)).toMatchObject({ verdict: 'PASS', url: 'n1' });
    expect(secondReport(comments, H, 'REVIEW-NEON')).toMatchObject({ url: 'n1' });
    // With no label it reads either (T-579): see the case below.
    expect(secondReport([gptOf('PASS', H, 0, 'g')], H)).toMatchObject({ label: 'REVIEW-GPT' });
    expect(secondReport([neonOf('PASS', H, 0)], H, 'REVIEW-GPT')).toBeNull();
    expect(secondReport([gptOf('PASS', H, 0, 'g')], H, 'REVIEW')).toBeNull();
  });

  it('with no label, takes the newest report of the head by either reviewer (ADR-0001 M20)', () => {
    // Neon's run stopped for the quota posted nothing, GPT's did.
    expect(secondReport([gptOf('CHANGES', H, 2, 'g1')], H)).toEqual({
      verdict: 'CHANGES',
      findings: 2,
      sha: 'abc1234',
      url: 'g1',
      label: 'REVIEW-GPT',
    });
    // The newer one wins, whoever wrote it; a report of an older head never counts.
    const both = [neonOf('PASS', H, 0, 'OWNER', 'n1'), gptOf('CHANGES', H, 2, 'g1')];
    expect(secondReport(both, H)).toMatchObject({ label: 'REVIEW-GPT', url: 'g1' });
    expect(secondReport([...both].reverse(), H)).toMatchObject({ label: 'REVIEW-NEON', url: 'n1' });
    expect(secondReport([gptOf('PASS', OLD, 0, 'g0')], H)).toBeNull();
    // Only the two labels: not a label made up with the same shape.
    expect(
      secondReport([say('REVIEW-CODEX: PASS\nPR #9, head `abc1234`. Phát hiện: 0.')], H),
    ).toBeNull();
    expect(secondReport([gptOf('PASS', H, 0, 'g', 'NONE')], H)).toBeNull();
  });

  it('reads the comment tools/neon-review.mjs posts', () => {
    const body = commentBody({
      pr: 9,
      head: H,
      dir: 'C:\\workspace\\neon-review\\pr-9-abc1234',
      full: 'C:\\workspace\\neon-review\\own\\pr-9-abc1234.worker\\report.md',
      text: 'REVIEW-NEON: CHANGES\n\n### NEON-9-1\nChặn: có\n',
      summary: { verdict: 'CHANGES', findings: 1, blocking: 1 },
    });
    expect(secondReport([say(body, 'OWNER', 'u')], H)).toEqual({
      verdict: 'CHANGES',
      findings: 1,
      sha: 'abc1234',
      url: 'u',
      label: 'REVIEW-NEON',
    });
  });
});

describe('the second reviewers (ADR-0001 M17, M20)', () => {
  it('names the same reviewers, with the same labels, as SECOND_REVIEWER of neon-review-core', () => {
    const profiles = Object.values(SECOND_REVIEWER);
    expect(SECOND_NAMES).toEqual(profiles.map((p) => p.name));
    for (const { name, label } of profiles) {
      expect(labelOf(name)).toBe(label);
      expect(nameOf(label)).toBe(name);
    }
    expect(nameOf('REVIEW')).toBeUndefined();
    expect(nameOf('REVIEW-CODEX')).toBeUndefined();
  });

  it('escape: a text read word for word in a regular expression', () => {
    for (const text of ['a.b*c', '(x)|[y]', '^$', 'C:\\x\\y', '{1,2}?+']) {
      expect(new RegExp(`^${escape(text)}$`).test(text), text).toBe(true);
    }
    expect(new RegExp(escape('a.c')).test('abc')).toBe(false);
  });
});

describe('finalReview', () => {
  it('takes the latest REVIEW of the head of a docs-only PR, with no Neon (M17 scope)', () => {
    for (const neon of [null, 'Neon: không áp dụng (PR chỉ docs).']) {
      const comments = [reviewOf('PASS', H, neon)];
      expect(finalReview(comments, H, { docsOnly: true })).toEqual(latestReview(comments));
    }
    expect(finalReview([reviewOf('PASS', OLD)], H, { docsOnly: true })).toBeNull();
    expect(finalReview([], H, { docsOnly: true })).toBeNull();
  });

  it('waits for the report of the head and its check, a REVIEW of Claude alone is not final', () => {
    // (1) The review session posted first, Neon still runs.
    const first = [reviewOf('CHANGES', H, PENDING)];
    expect(finalReview(first, H)).toBeNull();
    // (2) The report has no finding: the REVIEW of Claude is the final one.
    const none = [...first, neonOf('PASS', H, 0)];
    expect(finalReview(none, H)).toEqual(latestReview(none));
    // (3) It has findings, not checked yet.
    const some = [...first, neonOf('CHANGES', H, 3)];
    expect(finalReview(some, H)).toBeNull();
    // (4) The review session checked them and posted again.
    const checked = [...some, reviewOf('CHANGES', H, CHECKED)];
    expect(finalReview(checked, H)).toEqual(latestReview(checked));
    expect(finalReview(checked, H.slice(0, 7))).toEqual(latestReview(checked));
  });

  it('takes a REVIEW that checked the report when the report came first', () => {
    const comments = [neonOf('PASS', H, 2), reviewOf('PASS', H, CHECKED)];
    expect(finalReview(comments, H)).toEqual(latestReview(comments));
  });

  it('takes "đã kiểm" only after the report it checked, of this head (T-557, Owner G1)', () => {
    // Posted before the report came: nobody checked its findings.
    expect(finalReview([reviewOf('PASS', H, CHECKED), neonOf('CHANGES', H, 3)], H)).toBeNull();
    // Its Neon line names the report of another head, or no head.
    for (const line of [
      'Neon: đã kiểm REVIEW-NEON `0110000` (link), thêm 1 mục, 0 mục sai.',
      'Neon: đã kiểm REVIEW-NEON (link), thêm 1 mục, 0 mục sai.',
    ]) {
      expect(finalReview([neonOf('CHANGES', H, 3), reviewOf('PASS', H, line)], H), line).toBeNull();
    }
    // A newer report of the head came after it (a run again by hand): that one is not checked.
    const rerun = [neonOf('CHANGES', H, 3), reviewOf('PASS', H, CHECKED), neonOf('CHANGES', H, 2)];
    expect(finalReview(rerun, H)).toBeNull();
    // After the report, naming the head by 7 characters or all 40: final.
    for (const line of [CHECKED, `Neon: đã kiểm REVIEW-NEON \`${H}\` (link), thêm 1 mục.`]) {
      const comments = [neonOf('CHANGES', H, 3), reviewOf('PASS', H, line)];
      expect(finalReview(comments, H), line).toEqual(latestReview(comments));
    }
  });

  it('keeps nothing of an older head, or of a head asked to be reviewed again', () => {
    const checked = [neonOf('PASS', OLD, 1), reviewOf('PASS', OLD, CHECKED)];
    // (5) A new head: the REVIEW and the report of the old one are spent.
    expect(finalReview(checked, H)).toBeNull();
    expect(finalReview([...checked, neonOf('PASS', H, 0)], H)).toBeNull();
    // (6) XIN XEM LẠI of the same head, after its final REVIEW: none until a new REVIEW of it.
    const again = [neonOf('PASS', H, 1), reviewOf('CHANGES', H, CHECKED), againOf(H)];
    expect(finalReview(again, H)).toBeNull();
    const reviewed = [...again, reviewOf('PASS', H, CHECKED)];
    expect(finalReview(reviewed, H)).toEqual(latestReview(reviewed));
  });

  describe('with GPT as the second reviewer (ADR-0001 M20, T-579)', () => {
    const G_PENDING = 'GPT: chưa có báo cáo cho `abc1234`.';
    const G_CHECKED = 'GPT: đã kiểm REVIEW-GPT `abc1234` (link), thêm 1 mục, 0 mục sai.';

    it('(1) a report with no finding makes the REVIEW of the head final', () => {
      const comments = [gptOf('PASS', H, 0), reviewOf('PASS', H, G_PENDING)];
      expect(finalReview(comments, H)).toEqual(latestReview(comments));
    });

    it('(2) a report with findings, the REVIEW still pending: none', () => {
      expect(finalReview([reviewOf('PASS', H, G_PENDING), gptOf('CHANGES', H, 3)], H)).toBeNull();
    });

    it('(3) then a REVIEW that checked it, after it: final', () => {
      const comments = [
        reviewOf('PASS', H, G_PENDING),
        gptOf('CHANGES', H, 3),
        reviewOf('CHANGES', H, G_CHECKED),
      ];
      expect(finalReview(comments, H)).toEqual(latestReview(comments));
      // Before the report it is not.
      expect(finalReview([reviewOf('PASS', H, G_CHECKED), gptOf('CHANGES', H, 3)], H)).toBeNull();
    });

    it('(4) "Neon: đã kiểm REVIEW-NEON" does not check a REVIEW-GPT, nor the other way', () => {
      expect(finalReview([gptOf('CHANGES', H, 3), reviewOf('PASS', H, CHECKED)], H)).toBeNull();
      expect(finalReview([neonOf('CHANGES', H, 3), reviewOf('PASS', H, G_CHECKED)], H)).toBeNull();
      // A name and a label that do not go together, a label missing: fail closed.
      for (const line of [
        'GPT: đã kiểm REVIEW-NEON `abc1234` (link), thêm 1 mục.',
        'Neon: đã kiểm REVIEW-GPT `abc1234` (link), thêm 1 mục.',
        'GPT: đã kiểm `abc1234` (link), thêm 1 mục.',
        'GPT: đã kiểm báo cáo `abc1234` (link), thêm 1 mục.',
      ]) {
        for (const report of [gptOf('CHANGES', H, 3), neonOf('CHANGES', H, 3)]) {
          expect(finalReview([report, reviewOf('PASS', H, line)], H), line).toBeNull();
        }
      }
    });

    it('(5) a Neon run stopped with nothing posted, then REVIEW-GPT of the head: that is the report', () => {
      const comments = [gptOf('CHANGES', H, 2), reviewOf('PASS', H, G_CHECKED)];
      expect(finalReview(comments, H)).toEqual(latestReview(comments));
    });

    it('(6) switched midway: a REVIEW "Neon: chưa có báo cáo", then REVIEW-GPT with no finding', () => {
      const comments = [reviewOf('PASS', H, PENDING), gptOf('PASS', H, 0)];
      expect(finalReview(comments, H)).toEqual(latestReview(comments));
    });

    it('(7) as (6) with findings: none until a REVIEW "GPT: đã kiểm REVIEW-GPT" after the report', () => {
      const waiting = [reviewOf('CHANGES', H, PENDING), gptOf('CHANGES', H, 2)];
      expect(finalReview(waiting, H)).toBeNull();
      expect(finalReview([...waiting, reviewOf('CHANGES', H, CHECKED)], H)).toBeNull();
      const checked = [...waiting, reviewOf('CHANGES', H, G_CHECKED)];
      expect(finalReview(checked, H)).toEqual(latestReview(checked));
      // The newest report of the head is GPT's even when Neon's of the head came first.
      const both = [
        neonOf('CHANGES', H, 1),
        reviewOf('CHANGES', H, PENDING),
        gptOf('CHANGES', H, 2),
      ];
      expect(finalReview([...both, reviewOf('CHANGES', H, CHECKED)], H)).toBeNull();
      const done = [...both, reviewOf('CHANGES', H, G_CHECKED)];
      expect(finalReview(done, H)).toEqual(latestReview(done));
    });

    it('keeps the M17 rules: another head, XIN XEM LẠI, a report without write access', () => {
      expect(finalReview([gptOf('PASS', OLD, 1), reviewOf('PASS', OLD, G_CHECKED)], H)).toBeNull();
      const again = [gptOf('PASS', H, 1), reviewOf('PASS', H, G_CHECKED), againOf(H)];
      expect(finalReview(again, H)).toBeNull();
      expect(
        finalReview([reviewOf('PASS', H, G_PENDING), gptOf('PASS', H, 0, 'u', 'NONE')], H),
      ).toBeNull();
      const named = 'GPT: đã kiểm REVIEW-GPT `0110000` (link), thêm 1 mục.';
      expect(finalReview([gptOf('CHANGES', H, 3), reviewOf('PASS', H, named)], H)).toBeNull();
    });

    it('restricts finalReview to the required label when passed (ADR-0001 M22, T-658)', () => {
      const onlyGpt = { label: 'REVIEW-GPT' };
      expect(
        finalReview([reviewOf('PASS', H, G_PENDING), neonOf('PASS', H, 0)], H, onlyGpt),
      ).toBeNull();
      expect(
        finalReview([neonOf('CHANGES', H, 1), reviewOf('PASS', H, CHECKED)], H, onlyGpt),
      ).toBeNull();
      expect(
        finalReview(
          [reviewOf('PASS', H, G_PENDING), gptOf('CHANGES', H, 2), neonOf('PASS', H, 0)],
          H,
          onlyGpt,
        ),
      ).toBeNull();
      expect(
        finalReview([reviewOf('PASS', H, G_PENDING), gptOf('PASS', H, 0)], H, onlyGpt),
      ).toEqual(latestReview([reviewOf('PASS', H, G_PENDING), gptOf('PASS', H, 0)]));
      const checked = [
        reviewOf('PASS', H, G_PENDING),
        gptOf('CHANGES', H, 2),
        reviewOf('PASS', H, G_CHECKED),
      ];
      expect(finalReview(checked, H, onlyGpt)).toEqual(latestReview(checked));
    });

    it('restricts finalReview to the required label when passed (ADR-0001 M22, T-658)', () => {
      const onlyGpt = { label: 'REVIEW-GPT' };
      expect(finalReview([reviewOf('PASS', H, G_PENDING), neonOf('PASS', H, 0)], H, onlyGpt)).toBeNull();
      expect(finalReview([neonOf('CHANGES', H, 1), reviewOf('PASS', H, CHECKED)], H, onlyGpt)).toBeNull();
      expect(
        finalReview([reviewOf('PASS', H, G_PENDING), gptOf('CHANGES', H, 2), neonOf('PASS', H, 0)], H, onlyGpt),
      ).toBeNull();
      expect(finalReview([reviewOf('PASS', H, G_PENDING), gptOf('PASS', H, 0)], H, onlyGpt)).toEqual(
        latestReview([reviewOf('PASS', H, G_PENDING), gptOf('PASS', H, 0)]),
      );
      const checked = [reviewOf('PASS', H, G_PENDING), gptOf('CHANGES', H, 2), reviewOf('PASS', H, G_CHECKED)];
      expect(finalReview(checked, H, onlyGpt)).toEqual(latestReview(checked));
    });
  });

  it('fails closed: "checked" with no report of the head, a count it cannot read', () => {
    expect(finalReview([reviewOf('PASS', H, CHECKED)], H)).toBeNull();
    const unread = say('REVIEW-NEON: PASS\nPR #9, head `abc1234`.');
    expect(finalReview([unread, reviewOf('PASS', H, PENDING)], H)).toBeNull();
    // A report by someone without write access is no report.
    expect(finalReview([reviewOf('PASS', H), neonOf('PASS', H, 0, 'NONE')], H)).toBeNull();
  });
});

describe('checksSummary', () => {
  it('counts passing, failing and pending checks', () => {
    expect(
      checksSummary([
        { status: 'COMPLETED', conclusion: 'SUCCESS' },
        { status: 'COMPLETED', conclusion: 'SKIPPED' },
        { status: 'COMPLETED', conclusion: 'FAILURE' },
        { status: 'IN_PROGRESS', conclusion: '' },
        { state: 'SUCCESS' },
      ]),
    ).toBe('CI 2 pass, 1 fail, 1 pending');
  });

  it('counts any other finished result as a failure, skipped and neutral as none', () => {
    expect(
      checksSummary([
        { status: 'COMPLETED', conclusion: 'SUCCESS' },
        { status: 'COMPLETED', conclusion: 'STARTUP_FAILURE' },
        { status: 'COMPLETED', conclusion: 'STALE' },
        { status: 'COMPLETED', conclusion: 'NEUTRAL' },
        { state: 'ERROR' },
      ]),
    ).toBe('CI 1 pass, 3 fail, 0 pending');
  });

  it('counts a required check that has not reported yet (EXPECTED) as pending', () => {
    expect(
      checksSummary([{ status: 'COMPLETED', conclusion: 'SUCCESS' }, { state: 'EXPECTED' }]),
    ).toBe('CI 1 pass, 0 fail, 1 pending');
  });

  it('says when there are no checks', () => {
    expect(checksSummary([])).toBe('CI none');
  });
});
