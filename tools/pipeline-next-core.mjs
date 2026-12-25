// Which step an orchestrating session of auto-issues or agy-issues takes next (T-685 #2076): the
// step tables of the two skills as code. Pure: tools/pipeline-next.mjs reads GitHub and the state
// files; the session itself says what its child sessions do, which no script can read.
//
// The rules: ADR-0001 M11 and M19 (the pipelines), M15 (review beside CI), M17, M20, M22 (the
// second reviewer, the final REVIEW), M18 (three children), M23 (one ledger PR at the end). "§3.x"
// is a brief of the skill, sent as it is.

import { short } from './neon-review-core.mjs';
import { prList } from './pr-core.mjs';
import { REVIEWERS, askedAgain, escape, latestReview, sameSha } from './session-core.mjs';

const ROLES = ['coding', 'review', 'docs'];
const NAMES = {
  auto: { coding: 'coding-ses', review: 'review-ses', docs: 'docs-ses' },
  agy: { coding: 'coding-agy', review: 'review-agy', docs: 'docs-agy' },
};
const PIPELINES = Object.keys(NAMES);

const RESULTS = [
  ['ready', /^SẴN SÀNG\b/u],
  ['owner', /^CẦN OWNER/u],
  ['disagree', /^KHÔNG ĐỒNG Ý/u],
  ['pr', /^PR #(?<number>\d+) @(?<sha>[0-9a-f]{7,40})/],
  ['pushed', /^ĐÃ PUSH @(?<sha>[0-9a-f]{7,40})/u],
  ['again', /^XIN XEM LẠI @(?<sha>[0-9a-f]{7,40})/u],
  ['review', /^REVIEW (?:PASS|CHANGES) @(?<sha>[0-9a-f]{7,40})/],
  ['proposal', /^ĐỀ XUẤT \d+ ISSUE/u],
  ['ledger', /^PR SỔ #(?<number>\d+)/u],
];

/**
 * The last line of a child session: the work it names (`tag`) and how that ended (`result`).
 * `null` is a session with no work yet (ready); any other line, '-' too, is a turn that ended
 * without the line its brief asks for (silent).
 */
export function parseChild(line) {
  if (line === null) return { tag: null, result: 'ready' };
  const said = /^AUTO-CHILD: (?:\[(Issue|PR) #(\d+)\] |\[(Sổ)\] )?(.*)$/u.exec(
    line.normalize('NFC').trim(),
  );
  if (!said) return { tag: null, result: 'silent' };
  const [, kind, number, ledger, text] = said;
  let tag = null;
  if (ledger) tag = { kind: 'ledger' };
  else if (kind) tag = { kind: kind === 'PR' ? 'pr' : 'issue', number: Number(number) };
  for (const [result, form] of RESULTS) {
    const { number: n, sha } = form.exec(text)?.groups ?? {};
    if (form.test(text))
      return { tag, result, ...(n && { number: Number(n) }), ...(sha && { sha }) };
  }
  return { tag, result: 'unknown' };
}

/**
 * Whether GitHub shows what a child reported (parseChild) of the Issue at work, or of its PR
 * (`commits`: every SHA on its branch), a comment read as auto-wait reads it. Work of another Issue
 * or PR is over: nothing to look for.
 */
export function resultSeen({ tag, result, number, sha }, { issue, pr }) {
  if (tag?.kind === 'issue' && tag.number === issue && result === 'pr')
    return pr !== null && (pr.state !== 'CLOSED' || pr.number === number);
  if (tag?.kind !== 'pr' || tag.number !== pr?.number) return true;
  if (result === 'pushed') return pr.commits.some((c) => sameSha(c, sha));
  if (result === 'again') return pr.comments.some((c) => askedAgain([c], sha));
  if (result === 'review')
    return pr.comments.some((c) => sameSha(latestReview([c])?.sha ?? 'none', sha));
  return true;
}

/**
 * The reviewer ('neon' | 'gpt') the Owner chose to run again for this failed run of `head`: a
 * comment "Quyết định Owner (…): Chạy lại <tên> cho head …" newer than the start of that run, so a
 * later failure is asked about again (T-557). Null when there is none.
 */
export function rerunOf(comments, head, startedAt) {
  const form = new RegExp(
    `^Quyết định Owner \\(.*\\): Chạy lại (Neon|GPT) cho head \`${escape(short(head))}`,
    'u',
  );
  const chosen = comments
    .filter((c) => REVIEWERS.has(c.authorAssociation))
    .map(({ body, createdAt }) => ({ createdAt, name: form.exec(body.normalize('NFC'))?.[1] }))
    .findLast(({ name }) => name);
  if (!chosen || !(Date.parse(chosen.createdAt) > Date.parse(startedAt))) return null;
  return chosen.name.toLowerCase();
}

// The files a pipeline never merges a change of: it merges PRs the Owner does not see, so it does
// not change itself, the gates or the rules all of them load (the lists of the two skills).
const FENCE = [
  /^(?:CLAUDE|CLAUDE\.local|\.claude\/CLAUDE)\.md$/i, // Claude Code loads all three at the root
  /^\.claude\/settings(?:\.local)?\.json$/i,
  /^\.claude\/skills\/(?:auto-issues|review-pr)\//i,
  /(?:^|\/)\.claude\/skills\/(?:code-review|review-pr)(?:\/|$)/i, // loaded from a package too
  /^\.claude\/commands\/code-review\.md$/i, // review-pr calls it
  /^\.claude\/skills\/[^/]+\/\.claude-plugin(?:\/|$)/i, // makes the skill a plugin, with hooks
  /^REVIEW\.md$/i, // the built-in /code-review follows it
  /^\.agents\/skills\/agy-issues\//i,
  /^\.claude\/(?:rules|hooks|agents)(?:\/|$)/i, // Claude Code loads these in a folder of it too
  /^\.mcp\.json$/i,
  /^docs\/process\/REVIEW-CHECKLIST\.md$/i,
  /^tools\/(?:auto-wait|pipeline-next|neon-review|git-files|merge-pr|pr-status|pr-core|session-core|session-io|notes-for|notes-core|notes-collect|review-hint-core|size-report|handoff)/i,
];
const AGY_FENCE = [/^(?:AGENTS|GEMINI)\.md$/i, /^[._]agents?(?:\/|$)/i];

export const fenceHits = (paths, pipeline) => {
  const fence = pipeline === 'agy' ? [...FENCE, ...AGY_FENCE] : FENCE;
  return paths.filter((path) => fence.some((form) => form.test(path)));
};

/**
 * What starts the second reviewer: `stop` first, for a run of an older head. agy-issues runs its own
 * block, which holds the Windows job object open (T-658).
 */
const start = (pipeline, number, reviewer) => {
  const gpt = reviewer === 'gpt' ? ' --reviewer gpt' : '';
  return pipeline === 'agy'
    ? `khối lệnh GPT của skill (stop ${number}, start ${number}${gpt}, Wait-Process)`
    : `node tools/neon-review.mjs stop ${number} && node tools/neon-review.mjs start ${number}${gpt}`;
};
const TITLE = { neon: 'Neon', gpt: 'GPT' };
/** Who reviews a head with no run yet (laws 1 and 2 of "Người review thứ hai"; M22: agy only GPT). */
const nextReviewer = ({ pipeline, first, newest }) =>
  pipeline === 'agy' ? 'gpt' : (first ?? newest ?? 'neon');
const LOST = 'Phiên cũ không còn: thêm câu "đọc Issue, PR và comment REVIEW trước khi làm".';

// What a later beat has to know: the work given last, by the step that gave it, with the child it
// went to; then what was tried since, each once. The other steps are left out: a beat in between,
// while a child runs, forgets nothing.
const FIXES = ['fix-ci', 'fix-review', 'fix-both', 'sync-main'];
const WORK = {
  'assign-issue': 'coding',
  ...Object.fromEntries(FIXES.map((step) => [step, 'coding'])),
  'assign-review': 'review',
  'check-report': 'review',
  merge: null,
  gather: 'docs',
  'ask-proposal': 'docs',
};
// The answer of the Owner to a child (ask-child): work on top of the work it asked about.
const ANSWERS = Object.fromEntries(ROLES.map((role) => [`answer-${role}`, role]));
// Tried for one turn of a child, or (nudge-final) for one report.
const TURN = ['nudge', 'wait-github', 'find-cause'];
const TRIES = [...TURN, 'nudge-final'];
const KEPT = [...Object.keys({ ...WORK, ...ANSWERS }), ...TRIES];

/** `last` for the next beat, once this one printed `step`. */
export function remember(last, step) {
  if (Object.hasOwn(WORK, step)) return [step];
  if (Object.hasOwn(ANSWERS, step))
    return [...last.filter((s) => !TURN.includes(s) && !Object.hasOwn(ANSWERS, s)), step];
  return TRIES.includes(step) && !last.includes(step) ? [...last, step] : last;
}

/** What the rows of one read share: the children as parsed, the names, the waits. */
function context(state) {
  const names = NAMES[state.pipeline];
  const auto = state.pipeline === 'auto';
  const children = Object.fromEntries(
    ROLES.map((role) => {
      const c = state.children[role];
      return [role, { ...c, ...parseChild(c.line) }];
    }),
  );
  const idle = (role) => !children[role].running;
  const asks = (role) =>
    idle(role) && ['owner', 'disagree'].includes(children[role].result) && !children[role].answered;
  // Ended without its line, or with one the Owner's answer already went past.
  const silent = (role) =>
    idle(role) &&
    (['silent', 'unknown'].includes(children[role].result) ||
      (children[role].answered &&
        ['owner', 'disagree', 'proposal'].includes(children[role].result)));
  // auto-issues waits by a background auto-wait; agy-issues by the agy -p it runs, which wakes it.
  const childWait = (wait) => (auto ? wait : null);
  const send = (role, brief, { step, clear, wait, why, more = '' }) => ({
    step,
    child: names[role],
    role,
    clear,
    brief,
    do: `${auto ? `${clear ? '/clear' : 'không /clear'} ${names[role]}, ` : `${clear ? 'conversation mới' : 'cùng conversation'} ${names[role]} (kiểm rào trước), `}gửi mẫu ${brief}. ${more}`.trim(),
    wait: childWait(wait),
    why,
  });
  const last = state.last ?? [];
  const tried = (step) => last.includes(step);
  const work = last.findLast((step) => Object.hasOwn({ ...WORK, ...ANSWERS }, step));
  const answering = (role) => children[role].answered || ANSWERS[work] === role;
  return { names, auto, children, idle, asks, silent, childWait, send, tried, work, answering };
}

const ask = (step, what, why) => ({ step, do: `Hỏi Owner: ${what}`, wait: null, why });

/** The first rows of both tables: the Owner, a running child. */
function askChild({ asks, names }) {
  const role = ROLES.find(asks);
  if (!role) return null;
  const what = `trích nguyên văn dòng cuối của ${names[role]}, rồi gửi câu trả lời về đúng phiên đó`;
  return { ...ask('ask-child', what, `${names[role]} cần Owner`), keep: `answer-${role}` };
}

/** What a running child will leave on GitHub; a minute when it is there, so that wait ends at once. */
function runningWait(role, state, { answering }) {
  const { pr, issue, review, final, second } = state;
  if (role === 'docs' || !issue) return 'sleep --timeout 5';
  if (pr?.state !== 'OPEN') {
    const over = pr?.state === 'MERGED' && state.issueState === 'CLOSED';
    return role === 'coding' && !over ? `pr ${issue} --timeout 15` : 'sleep --timeout 1';
  }
  // No REVIEW of this head: pushed (or asked again) in this turn, about to end; unless the child
  // works on an answer of the Owner, which may come before any REVIEW.
  if (role === 'coding')
    return review || (answering(role) && !state.again)
      ? `fix ${pr.number} --not ${short(pr.head)} --timeout 15`
      : 'sleep --timeout 1';
  if (!review) return `review ${pr.number} --timeout 15`;
  return !final && second?.code === 'done'
    ? `review ${pr.number} --final --timeout 15`
    : 'sleep --timeout 1';
}

function waitChild(state, ctx) {
  const { idle, names, childWait, answering } = ctx;
  const role = ROLES.find((r) => !idle(r));
  if (!role) return null;
  return {
    step: 'wait-child',
    do: `Không giao gì: ${names[role]} đang chạy.`,
    wait: childWait(runningWait(role, state, ctx)),
    why: `mỗi lúc một phiên con${answering(role) ? '; câu trả lời của Owner đã gửi' : ''}`,
  };
}

/**
 * The child that ended its last turn without its line while GitHub shows no result of its last
 * work. An answer of the Owner shows nowhere but in that line. A fix shows as a head with no REVIEW
 * yet (a push, or XIN XEM LẠI). Any other work does not show while the next step, `next`, is that
 * child's again; with no work remembered, that alone tells.
 */
function owing(state, { silent, work, answering }, next) {
  const answered = ROLES.find((role) => silent(role) && answering(role));
  if (answered) return answered;
  if (FIXES.includes(work) && silent('coding') && state.pr?.state === 'OPEN' && state.review)
    return 'coding';
  return next.role && silent(next.role) && (!work || WORK[work] === next.role) ? next.role : null;
}

/**
 * The wait after a nudge: a minute when GitHub may have the result already and only the line is to
 * come, else the wait of that work.
 */
function nudgeWait(role, state, ctx) {
  const { pr, review } = state;
  const there =
    pr?.state === 'OPEN' &&
    ((role === 'coding' && !review) || (role === 'review' && review && !ctx.tried('check-report')));
  return there ? 'sleep --timeout 1' : runningWait(role, state, ctx);
}

/** That child is nudged once, before any other work, then the Owner is asked. */
function nudged(next, state, ctx) {
  const role = owing(state, ctx, next);
  if (!role) return next;
  const name = ctx.names[role];
  const why = `${name} dừng mà không có dòng AUTO-CHILD, và kết quả chưa có trên GitHub`;
  if (ctx.tried('nudge')) return ask('ask-silent', `${why}; đã nhắc một lần`, why);
  return {
    step: 'nudge',
    child: name,
    clear: false,
    do: `Nhắc ${name} một lần: "Kết thúc lượt bằng đúng một dòng AUTO-CHILD theo brief".`,
    wait: ctx.childWait(nudgeWait(role, state, ctx)),
    why,
  };
}

/**
 * The second reviewer, before the table: started for a head with no run (M17, M20, M22), once the
 * coding session writes nothing more to the PR: a write while it runs fails the run ("GitHub lệch").
 */
function dispatch(state, { idle, asks, silent, children, work, answering }) {
  const { pr, second, secondStart } = state;
  if (pr?.state !== 'OPEN' || !pr.code || second?.code !== 'none' || secondStart) return null;
  if (!idle('coding') || asks('coding') || !children.coding.seen) return null;
  if (silent('coding') && answering('coding')) return null;
  // agy: a run of the coding conversation was cut, its line is none or that of the run before.
  const cut = state.quota || state.runFailed;
  if (cut && (silent('coding') || { ...WORK, ...ANSWERS }[work] === 'coding')) return null;
  const reviewer = nextReviewer(state);
  return { reviewer, command: start(state.pipeline, pr.number, reviewer) };
}

function secondRows(state, ctx) {
  const { pr, second, rerun, secondStart } = state;
  if (pr?.state !== 'OPEN' || !second) return null;
  const refused = secondStart === 'refused';
  const switching = ctx.auto && second.code === 'switch';
  const failed = second.code === 'failed' || (!ctx.auto && second.code === 'switch');
  const askSecond = (name) =>
    ask(
      'ask-second',
      `trích dòng "${second.text}"${refused ? ' và dòng mà `start` vừa in' : ''}. Phương án: "Chạy lại ${name} cho head này" / "Dừng pipeline"; lý do là GitHub lệch hay soát log thì đề xuất dừng`,
      'người review thứ hai lỗi, lỗi không tự hết',
    );
  if (failed && rerun && !refused)
    return {
      step: 'rerun-second',
      run: secondStart === 'busy' ? null : start(state.pipeline, pr.number, rerun),
      do:
        secondStart === 'busy'
          ? 'Chờ lượt: lần chạy của PR khác chưa xong. Không hỏi lại Owner.'
          : `Chạy lại ${TITLE[rerun]} như Owner chọn. \`start\` từ chối thì gọi lại lệnh này với --second busy hay --second refused.`,
      wait: secondStart === 'busy' ? 'sleep --timeout 5' : `neon ${pr.number} --timeout 15`,
      why: 'Owner đã chọn chạy lại lần lỗi này',
    };
  if (refused && second.code === 'none') return askSecond(TITLE[nextReviewer(state)]);
  // The pipeline stops Neon on the head at work only to switch: it is GPT that did not start (§5).
  if (failed)
    return askSecond(ctx.auto && !second.stopped ? (TITLE[second.reviewer] ?? 'Neon') : 'GPT');
  if (!switching || !ctx.idle('coding')) return null;
  // `stop` itself was refused: Neon still holds the head.
  if (secondStart) return askSecond('GPT');
  return {
    step: 'switch-gpt',
    run: start(state.pipeline, pr.number, 'gpt'),
    do: 'Chuyển sang GPT cho head này và phần còn lại của đợt, đúng một lệnh Bash. `start` từ chối, kể cả busy, thì gọi lại lệnh này với --second refused.',
    wait: `neon ${pr.number} --timeout 15`,
    why: 'Neon hết hạn mức, mở lại cách quá 2 phút (M20)',
  };
}

/** Why GitHub may not show a result, by its kind (RESULTS). */
const CAUSES = {
  pr: (issue) => `PR thiếu \`Closes #${issue}\``,
  pushed: () => 'push chưa lên nhánh',
  again: () => 'comment `XIN XEM LẠI` thiếu hay sai dòng đầu',
  review: () => 'comment `REVIEW` thiếu hay nêu head khác',
  ledger: () => 'PR sổ chưa mở hay sai số',
};

/**
 * A result reported that GitHub does not show, or a PR that no longer closes the Issue (its body
 * lost the line): wait once, look for the cause, ask.
 */
function unseen(state, { children, idle, names, tried, childWait }) {
  const { pr, issue, unlinkedPr } = state;
  const role = ROLES.find((r) => idle(r) && (!children[r].seen || (r === 'coding' && unlinkedPr)));
  if (!role) return null;
  const { line } = children[role];
  const lost = role === 'coding' && unlinkedPr;
  const result = lost ? 'pr' : children[role].result;
  const why = lost
    ? `PR #${unlinkedPr} của ${names[role]} đang mở mà không đóng Issue #${issue}`
    : `${names[role]} báo "${line}" mà GitHub chưa thấy`;
  const fix = pr?.state === 'OPEN' && ['pushed', 'again'].includes(result);
  const wait = fix ? `fix ${pr.number} --not ${short(pr.head)} --timeout 15` : 'sleep --timeout 1';
  const stale = ' Lệnh chờ ra mã 3 `PR head stale` thì đóng, mở lại PR (§4, head của PR kẹt).';
  // The branch has the push, the PR does not follow: nothing for the child to do. The wait itself
  // ends with "PR head stale", then §4 reopens the PR.
  if ((result === 'pushed' && state.branchAhead) || !tried('wait-github'))
    return {
      step: 'wait-github',
      do: `Không giao lại, chờ GitHub.${fix ? stale : ''}`,
      wait,
      why,
    };
  if (!tried('find-cause'))
    return {
      step: 'find-cause',
      child: names[role],
      clear: false,
      do: `Tìm nguyên nhân (thường là ${CAUSES[result](issue)}), nhắc ${names[role]} sửa.`,
      wait: childWait(wait),
      why,
    };
  return ask('ask-unseen', `${why}, đã nhắc`, why);
}

function several({ issue, severalPrs }) {
  return severalPrs
    ? ask(
        'ask-several',
        `${prList(severalPrs)} đang mở và cùng đóng Issue #${issue}: giữ PR nào`,
        'không rõ PR nào là của Issue',
      )
    : null;
}

function noPr({ issue, issueState, pr }, { send }) {
  if (pr) return null;
  if (issueState === 'CLOSED')
    return ask('ask-closed', `Issue #${issue} đã đóng mà không có PR nào`, 'không có việc để giao');
  return send('coding', '§3.1', {
    step: 'assign-issue',
    clear: true,
    wait: `pr ${issue} --timeout 15`,
    why: `Issue #${issue} chưa có PR`,
  });
}

const TO_MAIN = [
  'git -C C:/workspace/Project-2C fetch origin',
  'git -C C:/workspace/Project-2C-auto checkout --detach origin/main',
];
/** Brings the worktree of the gates to main, so a merge runs the merge-pr of main. */
const toMain = (auto) =>
  // agy runs it in Windows PowerShell 5.1 on a machine with no PowerShell 7: it has no &&.
  auto ? TO_MAIN.join(' && ') : `${TO_MAIN[0]}; if ($?) { ${TO_MAIN[1]} }`;

function closed({ issue, issueState, pr }, { auto, tried }) {
  if (pr.state === 'MERGED' && issueState === 'OPEN') {
    const why = `PR #${pr.number} đã merge mà Issue #${issue} còn mở: chưa xong (§2)`;
    return tried('wait-github')
      ? ask('ask-reopened', `${why}. Mở lại để làm thêm, hay đóng Issue`, why)
      : {
          step: 'wait-github',
          do: 'Không giao gì, chờ GitHub đóng Issue theo PR vừa merge.',
          wait: 'sleep --timeout 1',
          why,
        };
  }
  if (pr.state === 'MERGED')
    return {
      step: 'next-issue',
      run: toMain(auto),
      do: `Issue #${issue} xong${auto ? '' : ', dọn conversation và trạng thái của nó'}. Làm tiếp nhịp cho Issue kế; hết hàng thì gọi lệnh này với \`so\`.`,
      wait: null,
      why: `PR #${pr.number} đã merge`,
    };
  if (pr.state === 'CLOSED')
    return ask('ask-closed', `PR #${pr.number} đóng mà chưa merge`, 'không hàng nào của bảng nêu');
  return null;
}

/** An open PR: its review, the second reviewer, then the final REVIEW with CI (laws 1 to 3). */
function openPr(state, ctx, started) {
  const { pr, review, final, second, ci } = state;
  const { names, children, send, tried } = ctx;
  const n = pr.number;
  const at = `@${short(pr.head)}`;
  const running = started ? 'running' : second?.code;
  // `status` names Neon for a head with no run, whoever comes next.
  const reviewer = (running !== 'none' && (started ?? second)?.reviewer) || nextReviewer(state);
  const giveReview = (why) =>
    send('review', '§3.2', {
      step: 'assign-review',
      clear: true,
      wait: review ? `review ${n} --final --timeout 15` : `review ${n} --timeout 15`,
      why,
      more: pr.code
        ? `Người review thứ hai: ${TITLE[reviewer]}.`
        : 'PR chỉ docs: không có người review thứ hai.',
    });
  if (review === 'odd')
    return ask(
      'ask-verdict',
      `trích dòng đầu của REVIEW ${at}: không phải PASS hay CHANGES`,
      'không rõ kết luận của REVIEW',
    );
  if (!review) return giveReview(`chưa có REVIEW hợp lệ cho ${at}; không chờ CI (luật 1)`);

  // Before the final REVIEW is looked at: the report it checked counts only once the run of this
  // machine is done (T-556).
  if (running === 'running')
    return {
      step: 'wait-second',
      do: 'Không giao gì: chờ đủ hai kết quả, dù REVIEW là gì và CI ra sao. Không tính vào "chờ lâu".',
      wait: `neon ${n} --timeout 15`,
      why: `${TITLE[reviewer]} đang chạy hay chờ hạn mức cho ${at} (luật 2, 3)`,
    };
  if (running === 'none')
    return {
      step: 'wait-turn',
      do: 'Không giao gì: lần chạy của PR khác giữ máy.',
      wait: 'sleep --timeout 5',
      why: `người review thứ hai của ${at} chờ lượt`,
    };
  if (!final) {
    const why = `báo cáo của người review thứ hai ${at} chưa được kiểm`;
    const { tag, result, sha } = children.review;
    if (tag?.number !== n || result !== 'review' || !sameSha(pr.head, sha))
      return giveReview(`${why}; phiên của REVIEW đó không còn, phiên sạch tự kiểm`);
    if (tried('nudge-final'))
      return ask(
        'ask-final',
        `${names.review} đã được nhắc mà REVIEW vẫn chưa là REVIEW cuối`,
        why,
      );
    const nudge = tried('check-report');
    return send('review', '§3.2b', {
      step: nudge ? 'nudge-final' : 'check-report',
      clear: false,
      wait: `review ${n} --final --timeout 15`,
      why,
      more: nudge
        ? 'Chỉ nhắc: REVIEW cuối cần dòng `<tên>: đã kiểm <nhãn> …` theo báo cáo, ở đoạn mở đầu, đăng sau báo cáo.'
        : '',
    });
  }

  const fix = (step, brief, why) => {
    const { tag } = children.coding;
    const holds =
      (tag?.kind === 'pr' && tag.number === n) ||
      (tag?.kind === 'issue' && tag.number === state.issue);
    return send('coding', brief, {
      step,
      clear: !holds,
      wait: `fix ${n} --not ${short(pr.head)} --timeout 15`,
      why,
      more: holds ? '' : LOST,
    });
  };
  if (final === 'changes')
    return ci === 'red'
      ? fix('fix-both', '§3.4b', `REVIEW cuối CHANGES ${at}, CI đỏ: một tin gộp`)
      : fix('fix-review', '§3.4', `REVIEW cuối CHANGES ${at}: gửi ngay, không chờ CI`);
  if (ci === 'red')
    return fix('fix-ci', '§3.3', `REVIEW cuối PASS ${at}, CI đỏ: head mới sẽ được review lại`);
  if (ci === 'running')
    return {
      step: 'wait-ci',
      do: 'Không giao gì: chờ CI.',
      wait: `ci ${n} --timeout 15`,
      why: `REVIEW cuối PASS ${at}, CI đang chạy`,
    };
  if (pr.fence.length)
    return {
      ...ask(
        'ask-fence',
        `PR chạm rào "không tự sửa": ${pr.fence.join(', ')}. Owner review và merge theo cách thường`,
        'pipeline không merge thay đổi của chính nó và các cổng',
      ),
      run: null,
    };
  if (!pr.risk)
    return ask(
      'ask-risk',
      `PR #${n} không có nhãn \`risk:*\`, REVIEW cũng không ghi mức: mức nào`,
      '`--owner` chỉ dùng khi biết mức là med hay high (§4)',
    );
  if (state.behind)
    return fix('sync-main', '§3.8', '`merge-pr` từ chối: `main` có commit code sau bản CI đã test');
  return {
    step: 'merge',
    before: toMain(ctx.auto),
    run: `node tools/merge-pr.mjs ${n}${pr.risk === 'low' ? '' : ' --owner'}`,
    do: 'Merge xong thì làm tiếp nhịp ngay (§4). `merge-pr` từ chối vì `main` có commit code mới thì gọi lại lệnh này với --behind; lý do khác thì theo §4.',
    wait: null,
    why: `REVIEW cuối PASS ${at}, CI xanh`,
  };
}

/** The rows of agy-issues about its own `agy -p` runs, which auto-issues has none of. */
function agyRun({ pipeline, quota, runFailed }, when) {
  if (pipeline !== 'agy') return null;
  if (when === 'first' && quota === 'waiting')
    return {
      step: 'wait-quota',
      do: 'Chờ tới `quotaResetsAt` (`schedule`, hay `auto-wait sleep`). Không tính vào "chờ lâu".',
      wait: null,
      why: 'agy hết hạn mức',
    };
  if (when === 'first' && quota === 'open')
    return {
      step: 'resume-run',
      do: 'Kiểm rào (§0.1), chạy tiếp `agy -p --conversation <id>` của `activeRun` (§0.2).',
      wait: null,
      why: 'hạn mức đã mở lại',
    };
  if (when === 'failed' && runFailed)
    return ask('ask-run', 'trích lỗi của lượt `agy -p` và đường dẫn log', 'lỗi ngoài hạn mức');
  return null;
}

const done = ({ keep, ...step }, { last }, before = null) => ({
  child: null,
  clear: null,
  brief: null,
  run: null,
  before,
  last: remember(last ?? [], keep ?? step.step),
  ...step,
});

const firstOf = (rows) => rows.reduce((found, row) => found ?? row(), null);

/** The first rows of the two tables, for the Issue at work and for the ledger. */
const early = (state, ctx) =>
  firstOf(
    ctx.auto
      ? [
          () => askChild(ctx),
          () => several(state),
          () => secondRows(state, ctx),
          () => waitChild(state, ctx),
        ]
      : [
          () => agyRun(state, 'first'),
          () => waitChild(state, ctx),
          () => several(state),
          () => secondRows(state, ctx),
          () => agyRun(state, 'failed'),
          () => askChild(ctx),
        ],
  );

/** The row above all others: the batch printed the line that ends it, done or stopped halfway. */
export const endedStep = () =>
  done(
    {
      step: 'ended',
      do: 'Không làm nhịp: in lại đúng dòng kết thúc của đợt (§7).',
      wait: null,
      why: 'đợt đã kết thúc; ghi chú chưa vào sổ còn ở comment REVIEW cho lần gom sau (M23)',
    },
    {},
  );

/**
 * The one step of this beat for the Issue at work: the first row that fits. `state`:
 * `pipeline`, `issue`, `issueState`; `pr` null or { number, state, head, code, risk, fence },
 * `severalPrs` the numbers when more than one is open, `unlinkedPr` the open one the coding session
 * named that does not close the Issue; `review`, `final` ('pass' | 'changes' | 'odd' | null) and
 * `ci` ('green' | 'red' | 'running') of its head, `again` a XIN XEM LẠI for it after its REVIEW,
 * `branchAhead` its branch at another SHA, `behind` when merge-pr refused it for main; `second` null (a docs-only PR) or { code: 'done' |
 * 'failed' | 'running' | 'none' | 'switch', reviewer, text, stopped } as secondReviewState reads it;
 * `newest` the reviewer of the newest run on the machine, `first` the one of the batch until its
 * first start; `rerun` (rerunOf); `secondStart` 'busy' or 'refused' when the command this printed
 * last could not start; `children` by role { line, running, answered, seen }; `last` (remember) as
 * the beat before gave it; agy: `quota`, `runFailed`. `before` is the command to run first, beside
 * the step.
 */
export function nextStep(state) {
  const ctx = context(state);
  const started = dispatch(state, ctx);
  const rows = () =>
    firstOf([
      () => unseen(state, ctx),
      () => noPr(state, ctx),
      () => closed(state, ctx),
      () => openPr(state, ctx, started),
    ]);
  return done(early(state, ctx) ?? nudged(rows(), state, ctx), state, started?.command);
}

/**
 * The step at the end of the queue (§6, M23), after the first rows of the table: `collect` is how
 * `notes-collect` ends ('clear': every merged PR is in the ledger; 'left'; 'bad': a line it cannot
 * read), `ledger` the PR the docs session named, { number, state } (null: that child is not `seen`),
 * `openLedger` an open ledger PR of an earlier batch.
 */
export function ledgerStep(state) {
  const ctx = context(state);
  const rows = () => unseen(state, ctx) ?? ledgerRow(state, ctx);
  return done(early(state, ctx) ?? nudged(rows(), state, ctx), state);
}

function ledgerRow({ collect, ledger, openLedger }, { children, send, auto }) {
  const { docs } = children;
  const merge = (number, why) => ({
    step: 'merge-ledger',
    before: `${toMain(auto)}; rồi \`node tools/pr-status.mjs ${number}\`: PR phải đang mở và chỉ sửa docs/state/review-notes.md, khác thì không merge, hỏi Owner`,
    run: `node tools/merge-pr.mjs ${number}`,
    do: 'Merge xong thì đưa Project-2C-auto về origin/main lần nữa, rồi làm tiếp nhịp ngay. `merge-pr` từ chối: hỏi Owner.',
    wait: null,
    why,
  });
  if (docs.result === 'ledger' && ledger.state === 'OPEN')
    return merge(ledger.number, 'PR sổ của đợt đang mở');
  if (docs.result === 'ledger' && ledger.state === 'CLOSED')
    return ask('ask-closed', `PR sổ #${ledger.number} đóng mà chưa merge`, 'sổ chưa cập nhật');
  if (collect === 'clear')
    return {
      step: 'end',
      do: `${auto ? '' : 'Dọn `docsBatchConversationIds` (§0.3), xóa `docsProposal` trong state.json. '}In bảng tóm tắt đợt, rồi dòng kết thúc (§7).`,
      wait: null,
      why: 'mọi PR đã merge đều vào sổ',
    };
  if (docs.result === 'ledger')
    return ask(
      'ask-ledger-left',
      `PR sổ #${ledger.number} đã merge mà \`notes-collect\` còn báo thiếu; trích dòng đầu. Phương án: "Gom tiếp" / "Dừng pipeline"`,
      'PR sổ thiếu một PR hay chưa đổi dòng mốc',
    );
  if (docs.result === 'proposal')
    return ask(
      'ask-proposal',
      'tóm tắt số Issue, tên, cỡ; đề xuất đầy đủ ở phiên docs. Duyệt thì gửi mẫu §3.7 cho cùng phiên, không /clear',
      'có mục phải có Issue',
    );
  if (openLedger)
    return merge(openLedger, 'PR sổ của đợt trước còn mở: xong nó trước khi gom tiếp');
  return send('docs', '§3.6', {
    step: 'gather',
    clear: true,
    wait: 'sleep --timeout 5',
    why: 'còn PR chưa vào sổ',
  });
}

export const USAGE = `Usage: node tools/pipeline-next.mjs <auto|agy> <issue|so> [options]
  --coding|--review|--docs <line>   last line of that child, - when it is no AUTO-CHILD line (not
                                    '': Windows PowerShell 5.1 drops it); left out: no work yet.
                                    In single quotes, cut after CẦN OWNER or KHÔNG ĐỒNG Ý: the
                                    rest is not read, and a shell would run what it has in backticks
  --running <coding|review|docs>    the child that runs now
  --answered <coding|review|docs>   the child that got the Owner's answer, until it ends a turn
                                    with a new AUTO-CHILD line
  --last <step>[,<step>]            word for word what the line "nhịp sau" of the last output says,
                                    for the next Issue and for so too
  --first <neon|gpt>                until the first start of the batch: neon, or gpt when /goal
                                    chooses GPT; never left out before that start
  --second <busy|refused>           the start this printed last did not run
  --behind                          the merge-pr this printed last refused: main has code commits
                                    newer than what CI tested
  --quota <waiting|open>            agy: activeRun waits for its quota, or may go on
  --run-failed                      agy: the last agy -p failed for another reason
  --ended                           the batch printed the line that ends it (done, or stopped)`;

const CHOICES = {
  '--running': ['running', ROLES],
  '--answered': ['answered', ROLES],
  '--first': ['first', ['neon', 'gpt']],
  '--second': ['secondStart', ['busy', 'refused']],
  '--quota': ['quota', ['waiting', 'open']],
};
const SWITCHES = { '--behind': 'behind', '--run-failed': 'runFailed', '--ended': 'ended' };

export function parseArgs(argv) {
  const [pipeline, target, ...rest] = argv;
  if (!PIPELINES.includes(pipeline)) return { error: 'pipeline: auto or agy' };
  if (target !== 'so' && !/^\d+$/.test(target ?? '')) return { error: 'target: an Issue, or so' };
  const options = {
    pipeline,
    target: target === 'so' ? 'so' : Number(target),
    lines: { coding: null, review: null, docs: null },
    running: null,
    answered: null,
    last: [],
    first: null,
    secondStart: null,
    quota: null,
    runFailed: false,
    behind: false,
    ended: false,
  };
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]];
    if (Object.hasOwn(SWITCHES, flag)) {
      options[SWITCHES[flag]] = true;
      i -= 1;
      continue;
    }
    const role = ROLES.find((r) => flag === `--${r}`);
    if (!role && flag !== '--last' && !CHOICES[flag]) return { error: `unknown option ${flag}` };
    if (value === undefined || value.startsWith('--')) return { error: `${flag}: no value` };
    if (role) options.lines[role] = value;
    else if (flag === '--last') {
      options.last = value.split(',');
      if (!options.last.every((step) => KEPT.includes(step)))
        return { error: `--last: some of ${KEPT.join(', ')}` };
    } else if (!CHOICES[flag][1].includes(value))
      return { error: `${flag}: one of ${CHOICES[flag][1].join(', ')}` };
    else options[CHOICES[flag][0]] = value;
  }
  return options;
}

/** The step as the session reads it; `facts` is one line of what was read. */
export function formatStep(step, facts) {
  return [
    `BƯỚC: ${step.step}`,
    `trạng thái: ${facts}`,
    step.before && `trước đó: ${step.before}`,
    step.run && `chạy: ${step.run}`,
    `làm: ${step.do}`,
    `chờ: ${step.wait ? `node tools/auto-wait.mjs ${step.wait}` : '—'}`,
    `vì: ${step.why}`,
    step.last.length && `nhịp sau: --last ${step.last.join(',')}`,
  ]
    .filter(Boolean)
    .join('\n');
}
