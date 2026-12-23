import { describe, expect, it } from 'vitest';
import {
  STEPS,
  fenceHits,
  formatStep,
  ledgerStep,
  nextStep,
  parseArgs,
  parseChild,
  rerunOf,
  resultSeen,
} from './pipeline-next-core.mjs';

const H = 'abc1234def5678900000000000000000000000ff';
const H7 = 'abc1234';
const OLD = '0000000aaa111100000000000000000000000000';

const child = (over = {}) => ({ line: null, running: false, answered: false, seen: true, ...over });
const says = (text, over = {}) => child({ line: `AUTO-CHILD: ${text}`, ...over });
/** The review session just posted REVIEW `verdict` of the head. */
const reviewed = (verdict) => says(`[PR #9] REVIEW ${verdict} @${H7}`);
const opened = says(`[Issue #5] PR #9 @${H7}`);

const second = (code, over = {}) => ({ code, reviewer: 'neon', text: `line of ${code}`, ...over });
const pr = (over = {}) => ({
  number: 9,
  state: 'OPEN',
  head: H,
  code: true,
  risk: 'med',
  fence: [],
  ...over,
});
/** Issue 5 with its code PR 9 open: reviewed PASS and final, Neon done, CI green, all idle. */
const state = ({ coding, reviewer, docs, ...over } = {}) => ({
  pipeline: 'auto',
  issue: 5,
  pr: pr(),
  review: 'pass',
  final: 'pass',
  second: second('done'),
  ci: 'green',
  newest: 'neon',
  children: {
    coding: coding ?? opened,
    review: reviewer ?? reviewed('PASS'),
    docs: docs ?? child(),
  },
  ...over,
});
const agy = (over = {}) =>
  state({ pipeline: 'agy', second: second('done', { reviewer: 'gpt' }), newest: 'gpt', ...over });
const noPr = { pr: null, review: null, final: null, second: null, ci: null };
const fresh = { review: null, final: null, second: second('none'), ci: 'running' };

/** The step, one `--last` takes back. */
const step = (s) => {
  const given = nextStep(s).step;
  expect(STEPS).toContain(given);
  return given;
};

describe('parseChild: the last line of a child session', () => {
  it.each([
    ['AUTO-CHILD: SẴN SÀNG', { tag: null, result: 'ready' }],
    [
      `AUTO-CHILD: [Issue #5] PR #9 @${H7}`,
      { tag: { kind: 'issue', number: 5 }, result: 'pr', number: 9, sha: H7 },
    ],
    [
      `AUTO-CHILD: [PR #9] ĐÃ PUSH @${H7}`,
      { tag: { kind: 'pr', number: 9 }, result: 'pushed', sha: H7 },
    ],
    [
      `AUTO-CHILD: [PR #9] XIN XEM LẠI @${H7}`,
      { tag: { kind: 'pr', number: 9 }, result: 'again', sha: H7 },
    ],
    [
      `AUTO-CHILD: [PR #9] REVIEW CHANGES @${H7}`,
      { tag: { kind: 'pr', number: 9 }, result: 'review', sha: H7 },
    ],
    [
      'AUTO-CHILD: [PR #9] CẦN OWNER — spec mâu thuẫn; phương án: a / b; đề xuất: a',
      { tag: { kind: 'pr', number: 9 }, result: 'owner' },
    ],
    [
      'AUTO-CHILD: [PR #9] KHÔNG ĐỒNG Ý — mục 2: lý do',
      { tag: { kind: 'pr', number: 9 }, result: 'disagree' },
    ],
    ['AUTO-CHILD: [Sổ] ĐỀ XUẤT 2 ISSUE', { tag: { kind: 'ledger' }, result: 'proposal' }],
    [
      'AUTO-CHILD: [Sổ] PR SỔ #12; Issue #13…#14',
      { tag: { kind: 'ledger' }, result: 'ledger', number: 12 },
    ],
    ['AUTO-CHILD: [PR #9] xong rồi', { tag: { kind: 'pr', number: 9 }, result: 'unknown' }],
  ])('%s', (line, expected) => {
    expect(parseChild(line)).toEqual(expected);
  });

  it('tells a session with no job yet from one that ended without the line', () => {
    expect(parseChild(null)).toEqual({ tag: null, result: 'ready' });
    expect(parseChild('')).toEqual({ tag: null, result: 'silent' });
    expect(parseChild('Đã xong, PR ở trên.')).toEqual({ tag: null, result: 'silent' });
  });
});

describe('resultSeen: GitHub shows what a child session reported', () => {
  const comment = (body) => ({ body, authorAssociation: 'OWNER' });
  const facts = {
    issue: 5,
    pr: {
      number: 9,
      commits: [OLD, H],
      comments: [comment(`REVIEW: PASS\n\nPR #9, head \`${H7}\``)],
    },
  };
  const seen = (text, over = {}) =>
    resultSeen(parseChild(`AUTO-CHILD: ${text}`), { ...facts, ...over });

  it('a PR of the Issue, a push still on the branch, a REVIEW of that head', () => {
    expect(seen(`[Issue #5] PR #9 @${H7}`)).toBe(true);
    expect(seen(`[Issue #5] PR #9 @${H7}`, { pr: null })).toBe(false);
    expect(seen('[PR #9] ĐÃ PUSH @0000000')).toBe(true);
    expect(seen('[PR #9] ĐÃ PUSH @fffffff')).toBe(false);
    expect(seen(`[PR #9] REVIEW PASS @${H7}`)).toBe(true);
    expect(seen('[PR #9] REVIEW PASS @0000000')).toBe(false);
  });

  it('XIN XEM LẠI counts once posted, even with a newer REVIEW (V7), and only for its head', () => {
    const comments = [comment(`XIN XEM LẠI: head \`${H7}\` (auto-issues).`), ...facts.pr.comments];
    const withAgain = { pr: { ...facts.pr, comments } };
    expect(seen(`[PR #9] XIN XEM LẠI @${H7}`, withAgain)).toBe(true);
    expect(seen(`[PR #9] XIN XEM LẠI @${H7}`)).toBe(false);
    expect(seen('[PR #9] XIN XEM LẠI @0000000', withAgain)).toBe(false);
    const stranger = [{ ...comments[0], authorAssociation: 'NONE' }];
    expect(seen(`[PR #9] XIN XEM LẠI @${H7}`, { pr: { ...facts.pr, comments: stranger } })).toBe(
      false,
    );
  });

  it('the last job of another PR or Issue is over: nothing to look for', () => {
    expect(seen('[PR #8] ĐÃ PUSH @fffffff')).toBe(true);
    expect(seen('[Issue #4] PR #8 @fffffff', { pr: null })).toBe(true);
    expect(seen('[PR #9] CẦN OWNER — x')).toBe(true);
  });
});

describe('nextStep, rows before the PR is judged', () => {
  it('asks the Owner for a child that needs him, before anything else', () => {
    for (const text of ['CẦN OWNER — x', 'KHÔNG ĐỒNG Ý — x']) {
      const s = state({ coding: says(`[PR #9] ${text}`), second: second('failed') });
      expect(step(s)).toBe('ask-child');
    }
  });

  it('goes on once the answer was sent: the child runs, or ended its turn silent', () => {
    const line = '[PR #9] CẦN OWNER — x';
    const running = state({
      coding: says(line, { answered: true, running: true }),
      final: 'changes',
    });
    expect(step(running)).toBe('wait-child');
    const silent = state({ coding: says(line, { answered: true }), final: 'changes' });
    expect(step(silent)).toBe('nudge');
  });

  it('asks the Owner when the second review failed, even with a child running', () => {
    const s = state({ reviewer: child({ running: true }), second: second('failed') });
    expect(nextStep(s)).toMatchObject({ step: 'ask-second', wait: null });
    expect(nextStep(s).do).toContain('line of failed');
  });

  it('runs the failed second review again once the Owner chose to, waits its turn when busy', () => {
    const s = state({ second: second('failed'), rerun: 'gpt' });
    expect(nextStep(s)).toMatchObject({
      step: 'rerun-second',
      run: 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9 --reviewer gpt',
      wait: 'neon 9 --timeout 15',
    });
    expect(nextStep({ ...s, secondStart: 'busy' })).toMatchObject({
      step: 'rerun-second',
      run: null,
      wait: 'sleep --timeout 5',
    });
    expect(step({ ...s, secondStart: 'refused' })).toBe('ask-second');
  });

  it('switches to GPT when the quota of Neon reopens too far on (V19), in one command', () => {
    const s = state({ review: 'pass', final: null, second: second('switch') });
    expect(nextStep(s)).toMatchObject({
      step: 'switch-gpt',
      run: 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9 --reviewer gpt',
      wait: 'neon 9 --timeout 15',
    });
    // Any refusal, busy too: Neon is stopped by then, so nothing runs for the head.
    for (const secondStart of ['busy', 'refused'])
      expect(step({ ...s, secondStart })).toBe('ask-second');
    // The coding session may still write to the PR: not before it is idle.
    expect(step({ ...s, children: { ...s.children, coding: child({ running: true }) } })).toBe(
      'wait-child',
    );
  });

  it('gives no work while a child runs, CI red or not (V2, V4, V6)', () => {
    const reviewing = { ...fresh, second: second('running'), ci: 'red' };
    const s = state(reviewing);
    s.children.review = child({ running: true });
    expect(nextStep(s)).toMatchObject({ step: 'wait-child', wait: 'review 9 --timeout 15' });
  });

  it('waits for what the running child will leave on GitHub, briefly once it is there', () => {
    const waits = (over, role) => {
      const s = state(over);
      s.children[role] = child({ running: true });
      return nextStep(s).wait;
    };
    expect(waits(noPr, 'coding')).toBe('pr 5 --timeout 15');
    expect(waits({ final: 'changes', review: 'changes' }, 'coding')).toBe(
      `fix 9 --not ${H7} --timeout 15`,
    );
    // Pushed already, the turn is about to end: no REVIEW of this head yet.
    expect(waits({ ...fresh, second: second('running') }, 'coding')).toBe('sleep --timeout 1');
    expect(waits({ final: null }, 'review')).toBe('review 9 --final --timeout 15');
    expect(waits({}, 'review')).toBe('sleep --timeout 1');
    expect(waits({}, 'docs')).toBe('sleep --timeout 5');
  });

  it('waits once for a result GitHub does not show, then looks for the cause, then asks', () => {
    const s = state({ ...noPr, coding: says(`[Issue #5] PR #9 @${H7}`, { seen: false }) });
    expect(nextStep(s)).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    expect(step({ ...s, last: 'wait-github' })).toBe('find-cause');
    expect(step({ ...s, last: 'find-cause' })).toBe('ask-unseen');
  });

  it('keeps waiting for a push GitHub missed: the wait itself says the head is stale', () => {
    const s = state({
      coding: says('[PR #9] ĐÃ PUSH @fffffff', { seen: false }),
      final: 'changes',
    });
    for (const last of [null, 'wait-github'])
      expect(nextStep({ ...s, last })).toMatchObject({
        step: 'wait-github',
        wait: `fix 9 --not ${H7} --timeout 15`,
      });
  });
});

describe('nextStep, one row per state of the PR', () => {
  it('no PR yet: clears the coding session and gives it the Issue', () => {
    const s = state({ ...noPr, coding: says(`[PR #8] ĐÃ PUSH @${H7}`) });
    expect(nextStep(s)).toMatchObject({
      step: 'assign-issue',
      child: 'coding-ses',
      clear: true,
      brief: '§3.1',
      wait: 'pr 5 --timeout 15',
    });
    expect(step(state({ ...noPr, coding: child() }))).toBe('assign-issue');
  });

  it('no REVIEW of the head: starts the second reviewer and gives the review, whatever CI says', () => {
    for (const ci of ['running', 'green', 'red']) {
      expect(nextStep(state({ ...fresh, ci }))).toMatchObject({
        before: 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9',
        step: 'assign-review',
        child: 'review-ses',
        clear: true,
        brief: '§3.2',
        wait: 'review 9 --timeout 15',
      });
    }
    // The second reviewer done or running already: the review is given all the same (law 1).
    for (const code of ['running', 'done']) {
      const s = nextStep(state({ ...fresh, second: second(code) }));
      expect(s).toMatchObject({ step: 'assign-review', before: null });
    }
  });

  it('a head reviewed, the second reviewer still running: waits, PASS or CHANGES, CI red or green (V13–V16, V22)', () => {
    for (const verdict of ['pass', 'changes'])
      for (const ci of ['green', 'red', 'running'])
        expect(
          nextStep(state({ review: verdict, final: null, ci, second: second('running') })),
        ).toMatchObject({ step: 'wait-second', wait: 'neon 9 --timeout 15' });
  });

  it('another run holds the machine: the head waits its turn', () => {
    const s = state({ final: null, second: second('none'), secondStart: 'busy' });
    expect(nextStep(s)).toMatchObject({
      step: 'wait-turn',
      before: null,
      wait: 'sleep --timeout 5',
    });
    expect(step({ ...s, secondStart: 'refused' })).toBe('ask-second');
    // Busy does not hold back the review of the head.
    expect(step({ ...s, review: null })).toBe('assign-review');
  });

  it('a report not checked yet: the session of that REVIEW checks it, not cleared (V13, V23)', () => {
    const s = state({ final: null });
    expect(nextStep(s)).toMatchObject({
      step: 'check-report',
      child: 'review-ses',
      clear: false,
      brief: '§3.2b',
      wait: 'review 9 --final --timeout 15',
    });
    expect(step({ ...s, last: 'check-report' })).toBe('nudge-final');
    expect(step({ ...s, last: 'nudge-final' })).toBe('ask-final');
  });

  it('that session gone: the review is given again, to a cleared one', () => {
    const gone = [
      child(),
      says('[PR #9] REVIEW PASS @0000000'),
      says('[PR #8] REVIEW PASS @abc1234'),
    ];
    for (const review of gone) {
      const s = state({ final: null });
      s.children.review = review;
      expect(nextStep(s)).toMatchObject({ step: 'assign-review', clear: true, brief: '§3.2' });
    }
  });

  it('final PASS follows CI: merge, wait, fix (V1, V2, V5, V12, V15)', () => {
    expect(nextStep(state())).toMatchObject({
      step: 'merge',
      run: 'node tools/merge-pr.mjs 9 --owner',
    });
    expect(nextStep(state({ pr: pr({ risk: 'low' }) })).run).toBe('node tools/merge-pr.mjs 9');
    expect(nextStep(state({ ci: 'running' }))).toMatchObject({
      step: 'wait-ci',
      wait: 'ci 9 --timeout 15',
    });
    expect(nextStep(state({ ci: 'red' }))).toMatchObject({
      step: 'fix-ci',
      child: 'coding-ses',
      clear: false,
      brief: '§3.3',
      wait: `fix 9 --not ${H7} --timeout 15`,
    });
  });

  it('final CHANGES goes back at once, with a red CI in the same message (V3, V4, V14)', () => {
    const changes = { review: 'changes', final: 'changes' };
    for (const ci of ['green', 'running'])
      expect(nextStep(state({ ...changes, ci }))).toMatchObject({
        step: 'fix-review',
        clear: false,
        brief: '§3.4',
      });
    expect(nextStep(state({ ...changes, ci: 'red' }))).toMatchObject({
      step: 'fix-both',
      brief: '§3.4b',
    });
  });

  it('the coding session of the PR gone: a cleared one, told to read first', () => {
    const s = nextStep(state({ ci: 'red', coding: says(`[Issue #4] PR #8 @${H7}`) }));
    expect(s).toMatchObject({ step: 'fix-ci', clear: true });
    expect(s.do).toContain('đọc Issue, PR và comment REVIEW trước khi làm');
  });

  it('XIN XEM LẠI makes the same head need a review, the second reviewer not run again (V7, V17)', () => {
    const s = state({ review: null, final: null, coding: says(`[PR #9] XIN XEM LẠI @${H7}`) });
    expect(nextStep(s)).toMatchObject({ step: 'assign-review', before: null });
  });

  it('never merges a PR that touches the fence: the Owner does', () => {
    const s = nextStep(state({ pr: pr({ fence: ['tools/merge-pr.mjs'] }) }));
    expect(s).toMatchObject({ step: 'ask-fence', run: null });
    expect(s.do).toContain('tools/merge-pr.mjs');
  });

  it('a merged PR ends the Issue; one closed unmerged goes to the Owner', () => {
    const over = { review: null, final: null, second: null, ci: null };
    expect(step(state({ ...over, pr: pr({ state: 'MERGED' }) }))).toBe('next-issue');
    expect(step(state({ ...over, pr: pr({ state: 'CLOSED' }) }))).toBe('ask-closed');
  });

  it('a docs-only PR never waits for a second reviewer', () => {
    const docs = { pr: pr({ code: false }), second: null };
    expect(nextStep(state({ ...docs, review: null, final: null }))).toMatchObject({
      step: 'assign-review',
      before: null,
    });
    expect(step(state(docs))).toBe('merge');
    expect(step(state({ ...docs, review: 'changes', final: 'changes' }))).toBe('fix-review');
  });

  it('nudges a child that ended without its line instead of giving the same work again, then asks', () => {
    const s = state({ ...noPr, coding: child({ line: '' }) });
    expect(nextStep(s)).toMatchObject({ step: 'nudge', child: 'coding-ses', clear: false });
    expect(step({ ...s, last: 'nudge' })).toBe('ask-silent');
    // Silent, but its result is on GitHub and the next work is another session's.
    expect(step(state({ coding: child({ line: '' }) }))).toBe('merge');
  });
});

describe('the reviewer of a new head (M20, V20, V21, V24)', () => {
  const start = (over) => nextStep(state({ ...fresh, ...over })).before;
  const GPT =
    'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9 --reviewer gpt';
  const NEON = 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9';

  it('goes on with the newest run on the machine, Neon when there is none', () => {
    expect(start({ newest: 'gpt' })).toBe(GPT);
    expect(start({ newest: 'neon' })).toBe(NEON);
    expect(start({ newest: null })).toBe(NEON);
  });

  it('at the first start of a batch takes what /goal says, whatever ran last', () => {
    expect(start({ newest: 'gpt', first: 'neon' })).toBe(NEON);
    expect(start({ newest: 'neon', first: 'gpt' })).toBe(GPT);
  });

  it('is not started while the coding session may still write to the PR', () => {
    const s = state(fresh);
    s.children.coding = child({ running: true });
    expect(nextStep(s)).toMatchObject({ step: 'wait-child', before: null });
    const asked = state({ ...fresh, coding: says('[PR #9] CẦN OWNER — x') });
    expect(nextStep(asked)).toMatchObject({ step: 'ask-child', before: null });
  });

  it('is started beside a review that runs already (V18: a new head under it)', () => {
    const s = state(fresh);
    s.children.review = child({ running: true });
    expect(nextStep(s)).toMatchObject({ step: 'wait-child', before: NEON });
  });
});

describe('nextStep for agy-issues (M19, M22)', () => {
  it('names its conversations, always starts GPT, and waits by the command it runs', () => {
    expect(nextStep(agy({ ...fresh, newest: 'neon' }))).toMatchObject({
      before: expect.stringContaining('--reviewer gpt'),
      step: 'assign-review',
      child: 'review-agy',
      wait: null,
    });
  });

  it('gives no work while an agy -p runs, before it asks about a failed GPT', () => {
    const s = agy({ second: second('failed', { reviewer: 'gpt' }) });
    expect(step(s)).toBe('ask-second');
    s.children.review = child({ running: true });
    expect(nextStep(s)).toMatchObject({ step: 'wait-child', wait: null });
  });

  it('takes a run of Neon as a failure, not as a switch', () => {
    expect(step(agy({ final: null, second: second('switch') }))).toBe('ask-second');
    expect(nextStep(agy({ final: null, second: second('switch'), rerun: 'gpt' })).run).toContain(
      '--reviewer gpt',
    );
  });

  it('waits for the quota of Google, then resumes the same conversation', () => {
    expect(nextStep(agy({ quota: 'waiting' }))).toMatchObject({ step: 'wait-quota' });
    expect(nextStep(agy({ quota: 'open' }))).toMatchObject({ step: 'resume-run' });
  });

  it('asks the Owner when agy -p failed for another reason', () => {
    expect(step(agy({ runFailed: true }))).toBe('ask-run');
  });

  it('judges the PR as auto-issues does', () => {
    expect(step(agy())).toBe('merge');
    expect(step(agy({ ci: 'red' }))).toBe('fix-ci');
    expect(step(agy({ review: 'changes', final: 'changes', ci: 'red' }))).toBe('fix-both');
    expect(step(agy({ final: null, second: second('running', { reviewer: 'gpt' }) }))).toBe(
      'wait-second',
    );
  });
});

describe('ledgerStep: the end of a batch (V25–V27, M23)', () => {
  const batch = (docs, over = {}) => ({
    pipeline: 'auto',
    collect: 'left',
    ledger: null,
    openLedger: null,
    children: { coding: child(), review: child(), docs },
    ...over,
  });
  const at = (s) => ledgerStep(s).step;

  it('collects, asks about the Issues proposed, merges the ledger PR, ends', () => {
    expect(ledgerStep(batch(child()))).toMatchObject({
      step: 'gather',
      child: 'docs-ses',
      clear: true,
      brief: '§3.6',
      wait: 'sleep --timeout 5',
    });
    expect(at(batch(says('[Sổ] ĐỀ XUẤT 1 ISSUE')))).toBe('ask-proposal');
    expect(at(batch(says('[Sổ] ĐỀ XUẤT 1 ISSUE', { answered: true })))).toBe('nudge');
    const done = says('[Sổ] PR SỔ #12; Issue #13');
    expect(ledgerStep(batch(done, { ledger: { number: 12, state: 'OPEN' } }))).toMatchObject({
      step: 'merge-ledger',
      run: 'node tools/merge-pr.mjs 12',
    });
    expect(at(batch(done, { ledger: { number: 12, state: 'MERGED' }, collect: 'clear' }))).toBe(
      'end',
    );
  });

  it('asks when the ledger PR merged and notes are still left, or it was closed', () => {
    const done = says('[Sổ] PR SỔ #12');
    for (const collect of ['left', 'bad'])
      expect(at(batch(done, { ledger: { number: 12, state: 'MERGED' }, collect }))).toBe(
        'ask-ledger-left',
      );
    expect(at(batch(done, { ledger: { number: 12, state: 'CLOSED' } }))).toBe('ask-closed');
    expect(at(batch(done, { ledger: null }))).toBe('wait-github');
  });

  it('finishes a ledger PR an earlier batch left open before writing another', () => {
    expect(ledgerStep(batch(child(), { openLedger: 11 }))).toMatchObject({
      step: 'merge-ledger',
      run: 'node tools/merge-pr.mjs 11',
    });
  });

  it('keeps the first rows: the Owner, a running child, a silent one', () => {
    expect(at(batch(says('[Sổ] CẦN OWNER — x')))).toBe('ask-child');
    expect(ledgerStep(batch(child({ running: true })))).toMatchObject({
      step: 'wait-child',
      wait: 'sleep --timeout 5',
    });
    expect(at(batch(child({ line: '' })))).toBe('nudge');
    expect(at({ ...batch(child({ line: '' })), last: 'nudge' })).toBe('ask-silent');
  });
});

describe('rerunOf: the Owner chose to run the failed second review again', () => {
  const at = (body, createdAt, authorAssociation = 'OWNER') => ({
    body,
    createdAt,
    authorAssociation,
  });
  const chose = (name, sha = H7) =>
    `Quyết định Owner (23/12/2026): Chạy lại ${name} cho head \`${sha}\`\n\n"chạy lại"`;
  const started = '2026-12-23T10:00:00Z';

  it('by a comment newer than the start of that run, for that head', () => {
    expect(rerunOf([at(chose('GPT'), '2026-12-23T10:30:00Z')], H, started)).toBe('gpt');
    expect(rerunOf([at(chose('Neon'), '2026-12-23T17:30:00+07:00')], H, started)).toBe('neon');
    expect(rerunOf([at(chose('GPT'), '2026-12-23T09:59:59Z')], H, started)).toBeNull();
    expect(rerunOf([at(chose('GPT', '0000000'), '2026-12-23T10:30:00Z')], H, started)).toBeNull();
    expect(rerunOf([at(chose('GPT'), '2026-12-23T10:30:00Z', 'NONE')], H, started)).toBeNull();
  });

  it('takes the newest choice, and none when the start of the run is unknown', () => {
    const both = [
      at(chose('Neon'), '2026-12-23T10:10:00Z'),
      at(chose('GPT'), '2026-12-23T10:20:00Z'),
    ];
    expect(rerunOf(both, H, started)).toBe('gpt');
    expect(rerunOf(both, H, null)).toBeNull();
  });
});

describe('fenceHits: files no pipeline merges a change of', () => {
  it('lists the pipeline, the gates and the root rules, not the files of a package', () => {
    const fenced = [
      'CLAUDE.md',
      '.claude/settings.json',
      '.claude/skills/auto-issues/SKILL.md',
      '.claude/skills/auto-issues/references/giao-viec.md',
      '.claude/skills/review-pr/SKILL.md',
      '.claude/rules/ci.md',
      '.claude/hooks/review-pr-hint.mjs',
      'docs/process/REVIEW-CHECKLIST.md',
      'tools/auto-wait-io.mjs',
      'tools/pipeline-next-core.mjs',
      'tools/merge-pr.mjs',
      'tools/notes-collect-core.mjs',
      'tools/neon-review-prompt.txt',
    ];
    const free = [
      'packages/ai/CLAUDE.md',
      'tools/codemap.mjs',
      '.github/workflows/ci.yml',
      'docs/a.md',
    ];
    expect(fenceHits([...free, ...fenced], 'auto')).toEqual(fenced);
    expect(fenceHits([...free, ...fenced], 'agy')).toEqual(fenced);
  });

  it('adds the files agy loads for agy-issues', () => {
    const own = ['AGENTS.md', 'GEMINI.md', '.agents/skills/agy-issues/SKILL.md', '_agent/x.md'];
    expect(fenceHits(own, 'agy')).toEqual(own);
  });
});

describe('parseArgs and formatStep', () => {
  it('reads the sessions the script cannot see', () => {
    const line = `AUTO-CHILD: [Issue #5] PR #9 @${H7}`;
    expect(
      parseArgs([
        'auto',
        '5',
        '--coding',
        line,
        '--review',
        '',
        '--running',
        'docs',
        '--answered',
        'coding',
        '--last',
        'nudge',
        '--first',
        'gpt',
        '--second',
        'busy',
      ]),
    ).toEqual({
      pipeline: 'auto',
      target: 5,
      lines: { coding: line, review: '', docs: null },
      running: 'docs',
      answered: 'coding',
      last: 'nudge',
      first: 'gpt',
      secondStart: 'busy',
      quota: null,
      runFailed: false,
    });
    expect(parseArgs(['agy', 'so', '--quota', 'open', '--run-failed'])).toMatchObject({
      target: 'so',
      quota: 'open',
      runFailed: true,
    });
  });

  it.each([
    [[]],
    [['auto']],
    [['neon', '5']],
    [['auto', 'x']],
    [['auto', '5', '--running', 'x']],
    [['auto', '5', '--coding']],
    [['auto', '5', '--second', 'maybe']],
    [['auto', '5', '--last', 'x']],
    [['auto', '5', '--what', 'x']],
  ])('refuses %j', (argv) => {
    expect(parseArgs(argv)).toEqual({ error: expect.any(String) });
  });

  it('prints one step, what to do before it, and the wait', () => {
    const text = formatStep(nextStep(state(fresh)), 'PR #9 @abc1234');
    expect(text.split('\n')).toEqual([
      'BƯỚC: assign-review',
      'trạng thái: PR #9 @abc1234',
      'trước đó: node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9',
      expect.stringMatching(/^làm: \/clear review-ses, gửi mẫu §3\.2\. .*Neon/),
      'chờ: node tools/auto-wait.mjs review 9 --timeout 15',
      expect.stringMatching(/^vì: /),
    ]);
  });
});
