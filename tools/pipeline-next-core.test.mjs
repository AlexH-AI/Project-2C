import { describe, expect, it } from 'vitest';
import {
  endedStep,
  fenceHits,
  formatStep,
  ledgerStep,
  nextStep,
  parseArgs,
  parseChild,
  remember,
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
  issueState: 'OPEN',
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

const step = (s) => nextStep(s).step;
/**
 * The steps of beat after beat, each given what the one before says to pass back. The child a step
 * wakes runs for one beat, then is idle again as `after` leaves it.
 */
function beats(s, after, count = 12) {
  const steps = [];
  let last = s.last ?? [];
  let running = null;
  while (steps.length < count) {
    const children = { ...s.children };
    for (const role of Object.keys(after)) children[role] = after[role];
    if (running) children[running] = { ...children[running], running: true };
    const given = nextStep({ ...s, children, last });
    steps.push(given.step);
    if (given.step.startsWith('ask-')) break;
    ({ last } = given);
    const wakes = { 'coding-ses': 'coding', 'review-ses': 'review' }[given.child];
    running = running ? null : (wakes ?? null);
  }
  return steps;
}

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
      state: 'OPEN',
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

  it('takes a comment as auto-wait does: its first line, its head, accents typed either way', () => {
    const with_ = (body) => ({ pr: { ...facts.pr, comments: [comment(body)] } });
    const again = `[PR #9] XIN XEM LẠI @${H7}`;
    const line = `XIN XEM LẠI: head \`${H7}\` (auto-issues).`;
    expect(seen(again, with_(line.normalize('NFD')))).toBe(true);
    expect(seen(again.normalize('NFD'), with_(line))).toBe(true);
    expect(seen(again, with_(`XIN XEM LẠI: đã sửa thân PR\nhead \`${H7}\``))).toBe(false);
    expect(seen(`[PR #9] REVIEW PASS @${H7}`, with_(`REVIEW: PASS\n\n\`${H7}\``))).toBe(false);
  });

  it('a PR reported is not the one closed before it', () => {
    const closed = { pr: { ...facts.pr, state: 'CLOSED' } };
    expect(seen(`[Issue #5] PR #11 @${H7}`, closed)).toBe(false);
    expect(seen(`[Issue #5] PR #9 @${H7}`, closed)).toBe(true);
    // Another one took its place.
    expect(seen(`[Issue #5] PR #8 @${H7}`)).toBe(true);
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

  it('goes back to a child silent after the answer of the Owner, before a review or a merge', () => {
    const line = '[PR #9] KHÔNG ĐỒNG Ý — mục 2: x';
    const last = ['fix-review', 'answer-coding'];
    const heads = [
      // It pushed, before the answer or after it: only the line may be left to wait for.
      [{ ...fresh, last }, 'sleep --timeout 1'],
      [{ last }, `fix 9 --not ${H7} --timeout 15`], // PASS, CI green
    ];
    for (const [head, wait] of heads)
      for (const coding of [says(line, { answered: true }), child({ line: '' })]) {
        const s = state({ ...head, coding });
        expect(nextStep(s)).toMatchObject({
          step: 'nudge',
          child: 'coding-ses',
          before: null,
          wait,
        });
        expect(step({ ...s, last: nextStep(s).last })).toBe('ask-silent');
      }
    // Without what the beat before remembers, --answered says it.
    const told = child({ line: '', answered: true });
    expect(step(state({ ...fresh, coding: told }))).toBe('nudge');
    expect(step(state({ reviewer: told }))).toBe('nudge');
    expect(step(state({ docs: told }))).toBe('nudge');
  });

  it('remembers whom the Owner answers, with a new turn for that child to end', () => {
    const s = { reviewer: says('[PR #9] CẦN OWNER — x'), last: ['check-report', 'nudge'] };
    const { last } = nextStep(state(s));
    expect(last).toEqual(['check-report', 'answer-review']);
    // Its REVIEW is there, still not final: the report was given to it already.
    expect(step(state({ final: null, last }))).toBe('nudge-final');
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
      do: expect.stringContaining('Chờ lượt'),
      wait: 'sleep --timeout 5',
    });
    expect(step({ ...s, secondStart: 'refused' })).toBe('ask-second');
  });

  it('names GPT when it did not start: Neon was stopped for it, whatever start said', () => {
    // After `stop` the run of the head reads "NEON … stopped": failed, no switch any more.
    const stopped = second('failed', { text: '@abc1234 Neon stopped', stopped: true });
    for (const secondStart of [null, 'refused']) {
      const s = nextStep(state({ final: null, second: stopped, secondStart }));
      expect(s.step).toBe('ask-second');
      expect(s.do).toContain('"Chạy lại GPT cho head này"');
    }
    for (const [reviewer, name] of [
      ['neon', 'Neon'],
      ['gpt', 'GPT'],
    ]) {
      const failed = state({ final: null, second: second('failed', { reviewer }) });
      expect(nextStep(failed).do).toContain(`"Chạy lại ${name} cho head này"`);
    }
  });

  it('names the reviewer that start refused for a head with no run', () => {
    const refused = { ...fresh, secondStart: 'refused' };
    expect(nextStep(state({ ...refused, newest: 'gpt' })).do).toContain('Chạy lại GPT');
    expect(nextStep(state({ ...refused, newest: 'gpt', first: 'neon' })).do).toContain(
      'Chạy lại Neon',
    );
  });

  it('switches to GPT when the quota of Neon reopens too far on (V19), in one command', () => {
    const s = state({ review: 'pass', final: null, second: second('switch') });
    expect(nextStep(s)).toMatchObject({
      step: 'switch-gpt',
      run: 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9 --reviewer gpt',
      wait: 'neon 9 --timeout 15',
    });
    // `stop` itself refused: Neon still holds the head.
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

  it('waits for the fix of a head with no REVIEW when the child works on an answer of the Owner', () => {
    const answered = says('[PR #9] CẦN OWNER — x', { answered: true, running: true });
    const s = state({ ...fresh, second: second('running'), coding: answered });
    expect(nextStep(s).wait).toBe(`fix 9 --not ${H7} --timeout 15`);
    // XIN XEM LẠI is there: that wait would end at once.
    expect(nextStep({ ...s, again: true }).wait).toBe('sleep --timeout 1');
  });

  it('never waits on a PR that is over: that wait would end at once', () => {
    const over = { review: null, final: null, second: null, ci: null };
    const waits = (prState, issueState, role) => {
      const s = state({ ...over, issueState, pr: pr({ state: prState }) });
      s.children[role] = child({ running: true });
      return nextStep(s).wait;
    };
    expect(waits('MERGED', 'CLOSED', 'review')).toBe('sleep --timeout 1');
    expect(waits('MERGED', 'CLOSED', 'coding')).toBe('sleep --timeout 1');
    // The Owner had the Issue done again: the next PR of it.
    expect(waits('CLOSED', 'OPEN', 'coding')).toBe('pr 5 --timeout 15');
    expect(waits('MERGED', 'OPEN', 'coding')).toBe('pr 5 --timeout 15');
  });

  it('waits once for a result GitHub does not show, then looks for the cause, then asks', () => {
    const s = state({ ...noPr, coding: says(`[Issue #5] PR #9 @${H7}`, { seen: false }) });
    expect(nextStep(s)).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    const posted = { seen: false };
    const review = state({ reviewer: says(`[PR #9] REVIEW PASS @${H7}`, posted) });
    expect(nextStep(review)).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    expect(step({ ...s, last: ['wait-github'] })).toBe('find-cause');
    expect(step({ ...s, last: ['wait-github', 'find-cause'] })).toBe('ask-unseen');
  });

  it('a push that never reached the branch: finds the cause, then asks', () => {
    const coding = says('[PR #9] ĐÃ PUSH @fffffff', { seen: false });
    const s = state({ review: 'changes', final: 'changes', last: ['fix-review'] });
    expect(beats(s, { coding })).toEqual(['wait-github', 'find-cause', 'wait-child', 'ask-unseen']);
    const cause = nextStep({ ...s, children: { ...s.children, coding }, last: ['wait-github'] });
    expect(cause.do).toContain('push chưa lên');
  });

  it('a push on the branch that the PR does not follow: only waits, the wait says the head is stale', () => {
    const s = state({
      coding: says('[PR #9] ĐÃ PUSH @fffffff', { seen: false }),
      final: 'changes',
      branchAhead: true,
    });
    for (const last of [[], ['wait-github'], ['wait-github', 'find-cause']])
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
    // The one that has the head is named, not the one that would come next.
    const gpt = nextStep(state({ ...fresh, second: second('running', { reviewer: 'gpt' }) }));
    expect(gpt.do).toContain('Người review thứ hai: GPT.');
    // The coding session opened the PR and forgot its line: what it was told to do is there.
    const forgot = nextStep(
      state({ ...fresh, coding: child({ line: '' }), last: ['assign-issue'] }),
    );
    expect(forgot).toMatchObject({ step: 'assign-review', before: expect.any(String) });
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

  it('a final REVIEW does not go past the second reviewer: running, not started, waiting its turn (T-556)', () => {
    for (const verdict of ['pass', 'changes']) {
      const final = { review: verdict, final: verdict };
      expect(step(state({ ...final, second: second('running') }))).toBe('wait-second');
      // The REVIEW-NEON on the PR is of no run of this machine: the head gets its run.
      expect(nextStep(state({ ...final, second: second('none') }))).toMatchObject({
        before: 'node tools/neon-review.mjs stop 9 && node tools/neon-review.mjs start 9',
        step: 'wait-second',
      });
      const busy = { ...final, second: second('none'), secondStart: 'busy' };
      expect(step(state(busy))).toBe('wait-turn');
    }
  });

  it('merges a code PR in one state only, and sends a fix in one more', () => {
    const verdicts = [null, 'pass', 'changes'];
    const seconds = ['done', 'failed', 'running', 'none', 'switch'];
    for (const make of [state, agy])
      for (const review of verdicts)
        for (const final of [null, review])
          for (const code of seconds)
            for (const ci of ['green', 'red', 'running'])
              for (const secondStart of [null, 'busy', 'refused']) {
                const s = { review, final, second: second(code), ci, secondStart };
                const given = step(make(s));
                const judged = code === 'done' && final !== null;
                expect([s, given === 'merge']).toEqual([
                  s,
                  judged && final === 'pass' && ci === 'green',
                ]);
                expect([s, given.startsWith('fix-')]).toEqual([
                  s,
                  judged && (final === 'changes' || ci === 'red'),
                ]);
              }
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
    expect(step({ ...s, last: ['check-report'] })).toBe('nudge-final');
    expect(step({ ...s, last: ['check-report', 'nudge-final'] })).toBe('ask-final');
  });

  it('reaches the Owner over the beats a running child puts in between', () => {
    const report = state({ final: null, last: ['assign-review'] });
    expect(beats(report, { review: reviewed('PASS') })).toEqual([
      ...['check-report', 'wait-child', 'nudge-final', 'wait-child', 'ask-final'],
    ]);
    const silent = { review: child({ line: '' }) };
    expect(beats(report, silent)).toEqual(['nudge', 'wait-child', 'ask-silent']);
    // A silent child is nudged once for its review, once for the report it checks.
    expect(beats({ ...report, last: ['check-report'] }, silent)).toEqual([
      ...['nudge', 'wait-child', 'ask-silent'],
    ]);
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
      expect(nextStep(s)).toMatchObject({
        step: 'assign-review',
        clear: true,
        brief: '§3.2',
        // The head has a REVIEW: without --final the wait would end at once.
        wait: 'review 9 --final --timeout 15',
      });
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

  it('the coding session keeps the PR from one fix to the next', () => {
    const coding = says(`[PR #9] ĐÃ PUSH @${H7}`);
    expect(nextStep(state({ ci: 'red', coding }))).toMatchObject({ step: 'fix-ci', clear: false });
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

  it('main moved past what CI tested: gives §3.8, and does not merge again before its result', () => {
    const s = state({ behind: true, last: ['merge'] });
    const given = nextStep(s);
    expect(given).toMatchObject({
      step: 'sync-main',
      child: 'coding-ses',
      clear: false,
      brief: '§3.8',
      wait: `fix 9 --not ${H7} --timeout 15`,
      last: ['sync-main'],
    });
    const silent = state({ coding: child({ line: '' }), last: given.last });
    expect(step(silent)).toBe('nudge');
    expect(step({ ...silent, last: nextStep(silent).last })).toBe('ask-silent');
    expect(step({ ...silent, ...fresh })).toBe('assign-review');
  });

  it('a fix with no push and no line is not done, though CI turned green meanwhile', () => {
    expect(step(state({ coding: child({ line: '' }), last: ['fix-ci'] }))).toBe('nudge');
  });

  it('asks the Owner about what it cannot judge: no risk level, a REVIEW neither PASS nor CHANGES', () => {
    expect(nextStep(state({ pr: pr({ risk: null }) }))).toMatchObject({
      step: 'ask-risk',
      run: null,
    });
    const odd = { review: 'odd', final: 'odd' };
    expect(step(state(odd))).toBe('ask-verdict');
    expect(step(state({ review: 'odd', final: null }))).toBe('ask-verdict');
    // Its session may still be at it; `review 9` would end at once.
    expect(nextStep(state({ ...odd, reviewer: child({ running: true }) })).wait).toBe(
      'sleep --timeout 1',
    );
  });

  it('never merges a PR that touches the fence: the Owner does', () => {
    const s = nextStep(state({ pr: pr({ fence: ['tools/merge-pr.mjs'] }) }));
    expect(s).toMatchObject({ step: 'ask-fence', run: null });
    expect(s.do).toContain('tools/merge-pr.mjs');
  });

  it('a merged PR ends the Issue; one closed unmerged goes to the Owner', () => {
    const over = { review: null, final: null, second: null, ci: null, issueState: 'CLOSED' };
    expect(nextStep(state({ ...over, pr: pr({ state: 'MERGED' }) }))).toMatchObject({
      step: 'next-issue',
      run: expect.stringMatching(/fetch origin && git .* origin\/main$/),
    });
    expect(step(state({ ...over, pr: pr({ state: 'CLOSED' }) }))).toBe('ask-closed');
    // Closed by hand: nothing to give out.
    expect(step(state({ ...noPr, coding: child(), issueState: 'CLOSED' }))).toBe('ask-closed');
  });

  it('an Issue open after its PR merged is not done: GitHub closes it, or the Owner is asked', () => {
    const over = { review: null, final: null, second: null, ci: null };
    const s = state({ ...over, pr: pr({ state: 'MERGED' }), last: ['merge'] });
    expect(nextStep(s)).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    expect(step({ ...s, last: ['merge', 'wait-github'] })).toBe('ask-reopened');
  });

  it('several open PRs of the Issue: the Owner says which', () => {
    const s = nextStep(state({ ...noPr, severalPrs: [9, 11] }));
    expect(s).toMatchObject({ step: 'ask-several', wait: null });
    expect(s.do).toContain('#9, #11');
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

  it('a PR of the coding session that no longer closes the Issue: finds the cause, no new work', () => {
    const coding = says(`[PR #9] ĐÃ PUSH @${H7}`);
    const s = state({ ...noPr, coding, unlinkedPr: 9, last: ['fix-review'] });
    expect(nextStep(s)).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    const cause = nextStep({ ...s, last: ['fix-review', 'wait-github'] });
    expect(cause).toMatchObject({ step: 'find-cause', child: 'coding-ses', clear: false });
    expect(cause.do).toContain('Closes #5');
    expect(cause.why).toContain('PR #9');
    expect(step({ ...s, last: cause.last })).toBe('ask-unseen');
  });

  it('nudges a child that ended without its line instead of giving the same work again, then asks', () => {
    const s = state({ ...noPr, coding: child({ line: '' }) });
    expect(nextStep(s)).toMatchObject({ step: 'nudge', child: 'coding-ses', clear: false });
    expect(step({ ...s, last: ['nudge'] })).toBe('ask-silent');
    // Silent, but its result is on GitHub and the next work is another session's.
    expect(step(state({ coding: child({ line: '' }) }))).toBe('merge');
  });

  it('waits a minute for the line alone, else for the result the nudge brings', () => {
    const wait = (over) => {
      const given = nextStep(state(over));
      expect(given.step).toBe('nudge');
      return given.wait;
    };
    const silent = child({ line: '' });
    // Its REVIEW is there; `review 9 --final` waits for the check it is not asked for yet.
    const posted = { final: null, reviewer: silent };
    expect(wait({ ...posted, last: ['assign-review'] })).toBe('sleep --timeout 1');
    expect(wait({ ...posted, last: ['assign-review', 'answer-review'] })).toBe('sleep --timeout 1');
    const FINAL = 'review 9 --final --timeout 15';
    expect(wait({ ...posted, last: ['check-report'] })).toBe(FINAL);
    expect(wait({ ...posted, last: ['check-report', 'answer-review'] })).toBe(FINAL);
    expect(wait({ ...fresh, reviewer: silent, last: ['assign-review'] })).toBe(
      'review 9 --timeout 15',
    );
    expect(wait({ ...noPr, coding: silent, last: ['assign-issue'] })).toBe('pr 5 --timeout 15');
  });

  it('gives new work to a child silent about work that is over', () => {
    const silent = child({ line: '' });
    // It posted CHANGES, the coding session fixed them: a new head to review.
    expect(step(state({ ...fresh, reviewer: silent, last: ['fix-review'] }))).toBe('assign-review');
    expect(step(state({ ...fresh, reviewer: silent, last: ['assign-review'] }))).toBe('nudge');
    // It opened the PR, then the review asked for changes.
    const changes = { review: 'changes', final: 'changes', coding: silent };
    expect(step(state({ ...changes, last: ['assign-review'] }))).toBe('fix-review');
    expect(step(state({ ...changes, last: ['fix-review'] }))).toBe('nudge');
    expect(step(state({ ...noPr, coding: silent, last: ['merge'] }))).toBe('assign-issue');
  });
});

describe('remember: what one beat passes to the next', () => {
  it('starts again at each piece of work, keeps what was tried, passes over waits and questions', () => {
    expect(remember(['fix-review', 'nudge'], 'assign-review')).toEqual(['assign-review']);
    expect(remember(['assign-review'], 'nudge')).toEqual(['assign-review', 'nudge']);
    expect(remember(['assign-review', 'nudge'], 'nudge')).toEqual(['assign-review', 'nudge']);
    for (const step of ['wait-child', 'wait-second', 'ask-second', 'rerun-second', 'next-issue'])
      expect(remember(['assign-review', 'nudge'], step)).toEqual(['assign-review', 'nudge']);
  });

  it('is printed as the option it goes back in', () => {
    const s = state({ reviewer: child({ running: true }), last: ['assign-review', 'nudge'] });
    const printed = formatStep(nextStep(s), 'x').split('\n').at(-1);
    expect(printed).toBe('nhịp sau: --last assign-review,nudge');
    const [flag, value] = printed.replace('nhịp sau: ', '').split(' ');
    expect(parseArgs(['auto', '5', flag, value]).last).toEqual(['assign-review', 'nudge']);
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

  it('is not started while GitHub lacks what the coding session reported: more writes come', () => {
    for (const [text, last] of [
      ['ĐÃ PUSH @fffffff', []],
      ['ĐÃ PUSH @fffffff', ['wait-github']],
      [`XIN XEM LẠI @${H7}`, ['wait-github']],
    ]) {
      const coding = says(`[PR #9] ${text}`, { seen: false });
      const s = nextStep(state({ ...fresh, coding, last }));
      expect(s).toMatchObject({ step: last.length ? 'find-cause' : 'wait-github', before: null });
    }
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
    // Above a GPT that failed.
    const failed = { second: second('failed', { reviewer: 'gpt' }) };
    expect(step(agy({ ...failed, quota: 'waiting' }))).toBe('wait-quota');
    expect(step(agy({ ...failed, quota: 'open' }))).toBe('resume-run');
  });

  it('names GPT to the review when another PR holds the machine', () => {
    expect(nextStep(agy({ ...fresh, secondStart: 'busy' })).do).toContain(
      'Người review thứ hai: GPT.',
    );
  });

  it('asks the Owner when agy -p failed for another reason', () => {
    expect(step(agy({ runFailed: true }))).toBe('ask-run');
  });

  it('starts no GPT under a run of coding-agy that was cut, by the quota or an error', () => {
    const steps = [
      [{ quota: 'waiting' }, 'wait-quota'],
      [{ quota: 'open' }, 'resume-run'],
      [{ runFailed: true }, 'ask-run'],
    ];
    const cut = [
      { coding: child({ line: '' }) },
      { coding: opened, last: ['fix-review'] }, // the line of its run before
      { coding: opened, last: ['fix-review', 'answer-coding'] },
    ];
    for (const [over, expected] of steps) {
      for (const coding of cut)
        expect(nextStep(agy({ ...fresh, ...coding, ...over }))).toMatchObject({
          step: expected,
          before: null,
        });
      // The run cut is the review's: the coding session is done with the PR.
      const reviewing = agy({ ...fresh, ...over, last: ['assign-review'] });
      expect(nextStep(reviewing).before).toContain('--reviewer gpt');
    }
  });

  it('prints what its shell and its state file take', () => {
    const over = { review: null, final: null, second: null, ci: null, issueState: 'CLOSED' };
    const next = nextStep(agy({ ...over, pr: pr({ state: 'MERGED' }) }));
    // Windows PowerShell 5.1, its shell on a machine with no PowerShell 7, has no &&.
    expect(next.run).toMatch(/fetch origin; if \(\$\?\) \{ git .* origin\/main \}$/);
    const lost = says('[PR #9] ĐÃ PUSH @fffffff', { seen: false });
    const cause = nextStep(agy({ coding: lost, last: ['fix-review', 'wait-github'] }));
    expect(cause).toMatchObject({ step: 'find-cause', wait: null });
  });

  it('brings the worktree of the gates to main before it merges, in the words of each shell', () => {
    const auto = nextStep(state());
    expect(auto).toMatchObject({ step: 'merge', run: 'node tools/merge-pr.mjs 9 --owner' });
    expect(auto.before).toMatch(/fetch origin && git .* origin\/main$/);
    expect(nextStep(agy()).before).toMatch(/fetch origin; if \(\$\?\) \{ git .* origin\/main \}$/);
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

describe('ledgerStep: the end of a batch (V25, V26, M23)', () => {
  const batch = (docs, over = {}) => ({
    pipeline: 'auto',
    collect: 'left',
    ledger: null,
    openLedger: null,
    children: { coding: child(), review: child(), docs },
    ...over,
  });
  const at = (s) => ledgerStep(s).step;

  it('collects, asks about the Issues proposed, merges the ledger PR, ends (V25, V26)', () => {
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

  it('ends with what each pipeline still has to clear', () => {
    const end = (pipeline) => ledgerStep(batch(child(), { pipeline, collect: 'clear' })).do;
    expect(end('agy')).toMatch(/docsBatchConversationIds.*docsProposal/);
    expect(end('auto')).not.toMatch(/docsBatch|docsProposal/);
  });

  it('asks when the ledger PR merged and notes are still left, or it was closed', () => {
    const done = says('[Sổ] PR SỔ #12');
    for (const collect of ['left', 'bad'])
      expect(at(batch(done, { ledger: { number: 12, state: 'MERGED' }, collect }))).toBe(
        'ask-ledger-left',
      );
    expect(at(batch(done, { ledger: { number: 12, state: 'CLOSED' } }))).toBe('ask-closed');
  });

  it('waits once for a ledger PR GitHub does not show, looks for the cause, asks', () => {
    const s = batch(says('[Sổ] PR SỔ #12', { seen: false }));
    expect(ledgerStep(s)).toMatchObject({ step: 'wait-github', wait: 'sleep --timeout 1' });
    expect(ledgerStep(s).do).not.toContain('PR head stale');
    expect(at({ ...s, last: ['gather', 'wait-github'] })).toBe('find-cause');
    expect(at({ ...s, last: ['gather', 'wait-github', 'find-cause'] })).toBe('ask-unseen');
  });

  it('reads what the ledger PR changes before it merges it: that PR has no REVIEW', () => {
    for (const pipeline of ['auto', 'agy']) {
      const { before, run } = ledgerStep(batch(child(), { pipeline, openLedger: 11 }));
      expect(before).toMatch(/origin\/main.*node tools\/pr-status\.mjs 11/);
      expect(run).toBe('node tools/merge-pr.mjs 11');
    }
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
    expect(at({ ...batch(child({ line: '' })), last: ['nudge'] })).toBe('ask-silent');
    const coding = child({ running: true });
    expect(
      ledgerStep(batch(child(), { children: { ...batch(child()).children, coding } })),
    ).toEqual(expect.objectContaining({ step: 'wait-child', wait: 'sleep --timeout 5' }));
  });

  it('keeps the rows of agy-issues about its own runs: the quota, a run that failed', () => {
    const s = (over, docs = child()) => at(batch(docs, { pipeline: 'agy', ...over }));
    for (const docs of [child(), child({ line: '' })]) {
      expect(s({ quota: 'waiting' }, docs)).toBe('wait-quota');
      expect(s({ quota: 'open' }, docs)).toBe('resume-run');
      expect(s({ runFailed: true }, docs)).toBe('ask-run');
    }
    expect(s({ runFailed: true }, child({ running: true }))).toBe('wait-child');
    expect(s({})).toBe('gather');
  });
});

describe('endedStep: the batch printed its last line (V27)', () => {
  it('gives nothing to do but that line', () => {
    expect(endedStep()).toMatchObject({ step: 'ended', run: null, before: null, wait: null });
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

  it('reads accents typed either way', () => {
    const body = chose('GPT').normalize('NFD');
    expect(rerunOf([at(body, '2026-12-23T10:30:00Z')], H, started)).toBe('gpt');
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
      'CLAUDE.local.md',
      '.claude/CLAUDE.md',
      '.claude/settings.json',
      '.claude/settings.local.json',
      '.claude/skills/auto-issues/SKILL.md',
      '.claude/skills/auto-issues/references/giao-viec.md',
      '.claude/skills/review-pr/SKILL.md',
      '.claude/skills/code-review/SKILL.md',
      '.claude/skills/code-review/references/a.md',
      '.claude/skills/code-review', // a link of that name
      '.claude/commands/code-review.md',
      'packages/db/.claude/skills/code-review/SKILL.md',
      'packages/db/.claude/skills/review-pr/SKILL.md',
      '.claude/skills/tdd/.claude-plugin/plugin.json',
      'REVIEW.md',
      '.agents/skills/agy-issues/references/chay-agy.md',
      '.claude/rules/ci.md',
      '.claude/rules/frontend/forms.md',
      '.claude/rules/shared', // a link to a folder of rules
      '.claude/hooks/review-pr-hint.mjs',
      '.claude/hooks/handoff-context.mjs',
      '.claude/hooks/lib/new-hook.mjs',
      '.claude/agents', // a link of that name
      '.claude/agents/x.md',
      '.mcp.json',
      'docs/process/REVIEW-CHECKLIST.md',
      'tools/auto-wait-io.mjs',
      'tools/pipeline-next-core.mjs',
      'tools/merge-pr.mjs',
      'tools/notes-collect-core.mjs',
      'tools/neon-review-prompt.txt',
      'tools/size-report-core.mjs',
      'tools/handoff.mjs',
    ];
    const free = [
      'packages/ai/CLAUDE.md',
      'packages/ai/CLAUDE.local.md',
      'packages/ai/REVIEW.md',
      '.claude/commands/handoff.md',
      '.claude/skills/tdd/SKILL.md',
      '.claude/skills/code-review-notes/SKILL.md',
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

  it('takes a path in any letter case, as Windows opens it, and gives it back as written', () => {
    const both = [
      'Claude.local.md',
      '.Claude/Rules/a.md',
      '.Claude/Skills/Code-Review/SKILL.md',
      'Tools/Merge-pr.mjs',
    ];
    expect(fenceHits([...both, 'Agents.md'], 'auto')).toEqual(both);
    expect(fenceHits([...both, 'Agents.md'], 'agy')).toEqual([...both, 'Agents.md']);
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
        'fix-review,nudge',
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
      last: ['fix-review', 'nudge'],
      first: 'gpt',
      secondStart: 'busy',
      quota: null,
      runFailed: false,
      behind: false,
      ended: false,
    });
    expect(parseArgs(['auto', '5', '--behind', '--last', 'merge,answer-docs'])).toMatchObject({
      behind: true,
      last: ['merge', 'answer-docs'],
    });
    expect(parseArgs(['agy', 'so', '--quota', 'open', '--run-failed', '--ended'])).toMatchObject({
      target: 'so',
      last: [],
      quota: 'open',
      runFailed: true,
      ended: true,
    });
  });

  it('takes - for a line that is no AUTO-CHILD line, never the option after a lost empty text', () => {
    const { lines } = parseArgs(['agy', '5', '--coding', '-', '--run-failed']);
    expect(lines.coding).toBe('-');
    expect(parseChild(lines.coding)).toEqual({ tag: null, result: 'silent' });
    // --coding '' as Windows PowerShell 5.1 passes it on.
    for (const next of [['--run-failed'], ['--last', 'assign-issue'], ['--review', '-']])
      expect(parseArgs(['agy', '5', '--coding', ...next])).toEqual({
        error: '--coding: no value',
      });
    expect(parseArgs(['auto', '5', '--behing', '--last', 'merge'])).toEqual({
      error: 'unknown option --behing',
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
    [['auto', '5', '--last', 'wait-child']],
    [['auto', '5', '--last', 'nudge,ask-second']],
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
      'nhịp sau: --last assign-review',
    ]);
    expect(formatStep(nextStep(state({ ci: 'running' })), 'x')).not.toContain('nhịp sau');
  });
});
