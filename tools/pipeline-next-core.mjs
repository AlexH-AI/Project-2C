// Which step an orchestrating session of auto-issues or agy-issues takes next (T-685 #2076): the
// step tables of the two skills as code. Pure: tools/pipeline-next.mjs reads GitHub and the state
// files; the session itself says what its child sessions do, which no script can read.
//
// The rules: ADR-0001 M11 and M19 (the pipelines), M15 (review beside CI), M17, M20, M22 (the
// second reviewer, the final REVIEW), M18 (three children), M23 (one ledger PR at the end). "§3.x"
// is a brief of the skill, sent as it is.

import { short } from './neon-review-core.mjs';
import { REVIEWERS, REVIEW_AGAIN, escape, sameSha } from './session-core.mjs';

const ROLES = ['coding', 'review', 'docs'];
const NAMES = {
  auto: { coding: 'coding-ses', review: 'review-ses', docs: 'docs-ses' },
  agy: { coding: 'coding-agy', review: 'review-agy', docs: 'docs-agy' },
};
export const PIPELINES = Object.keys(NAMES);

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
 * `null` is a session with no work yet (ready); any other line, '' too, is a turn that ended
 * without the line its brief asks for (silent).
 */
export function parseChild(line) {
  if (line === null) return { tag: null, result: 'ready' };
  const said = /^AUTO-CHILD: (?:\[(Issue|PR) #(\d+)\] |\[(Sổ)\] )?(.*)$/u.exec(line.trim());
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

const byReviewer = (comments) => comments.filter((c) => REVIEWERS.has(c.authorAssociation));

/**
 * Whether GitHub shows what a child reported (parseChild) of the Issue at work, or of its PR
 * (`commits`: every SHA on its branch). Work of another Issue or PR is over: nothing to look for.
 */
export function resultSeen({ tag, result, sha }, { issue, pr }) {
  if (tag?.kind === 'issue' && tag.number === issue && result === 'pr') return pr !== null;
  if (tag?.kind !== 'pr' || tag.number !== pr?.number) return true;
  if (result === 'pushed') return pr.commits.some((c) => sameSha(c, sha));
  const names = (start) =>
    byReviewer(pr.comments).some(
      ({ body }) => body.startsWith(start) && body.includes(`\`${short(sha)}`),
    );
  if (result === 'again') return names(REVIEW_AGAIN);
  if (result === 'review') return names('REVIEW: ');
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
  const chosen = byReviewer(comments).findLast(({ body }) => form.test(body));
  if (!chosen || !(Date.parse(chosen.createdAt) > Date.parse(startedAt))) return null;
  return form.exec(chosen.body)[1].toLowerCase();
}

// The files a pipeline never merges a change of: it merges PRs the Owner does not see, so it does
// not change itself, the gates or the rules all of them load (the lists of the two skills).
const FENCE = [
  /^CLAUDE\.md$/,
  /^\.claude\/settings\.json$/,
  /^\.claude\/skills\/(?:auto-issues|review-pr)\//,
  /^\.claude\/rules\/[^/]+\.md$/,
  /^\.claude\/hooks\/review-pr-hint\.mjs$/,
  /^docs\/process\/REVIEW-CHECKLIST\.md$/,
  /^tools\/(?:auto-wait|pipeline-next|neon-review|git-files|merge-pr|pr-status|pr-core|session-core|session-io|notes-for|notes-core|notes-collect|review-hint-core)/,
];
const AGY_FENCE = [/^(?:AGENTS|GEMINI)\.md$/, /^[._]agents?(?:\/|$)/];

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
const LOST = 'Phiên cũ không còn: thêm câu "đọc Issue, PR và comment REVIEW trước khi làm".';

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
  return { names, auto, children, idle, asks, silent, childWait, send };
}

const ask = (step, what, why) => ({ step, do: `Hỏi Owner: ${what}`, wait: null, why });

/** The first rows of both tables: the Owner, a running child. */
function askChild({ asks, names }) {
  const role = ROLES.find(asks);
  return role
    ? ask(
        'ask-child',
        `trích nguyên văn dòng cuối của ${names[role]}, rồi gửi câu trả lời về đúng phiên đó`,
        `${names[role]} cần Owner`,
      )
    : null;
}

function waitChild(state, { children, idle, names, childWait }) {
  const role = ROLES.find((r) => !idle(r));
  if (!role) return null;
  const { pr, review, final, issue } = state;
  let wait = 'sleep --timeout 5';
  if (role === 'coding' && !pr) wait = `pr ${issue} --timeout 15`;
  // No REVIEW of this head yet: it was pushed (or asked again) in this turn, about to end.
  else if (role === 'coding')
    wait = review ? `fix ${pr.number} --not ${short(pr.head)} --timeout 15` : 'sleep --timeout 1';
  else if (role === 'review' && !pr) wait = 'sleep --timeout 1';
  else if (role === 'review' && !review) wait = `review ${pr.number} --timeout 15`;
  else if (role === 'review')
    wait =
      !final && state.second?.code === 'done'
        ? `review ${pr.number} --final --timeout 15`
        : 'sleep --timeout 1';
  return {
    step: 'wait-child',
    do: `Không giao gì: ${names[role]} đang chạy.`,
    wait: childWait(wait),
    why: `mỗi lúc một phiên con${children[role].answered ? '; câu trả lời của Owner đã gửi' : ''}`,
  };
}

/** The second reviewer, before the table: started for a head with no run (M17, M20, M22). */
function dispatch(state, { idle, asks, auto }) {
  const { pr, second, secondStart } = state;
  if (pr?.state !== 'OPEN' || !pr.code || second?.code !== 'none' || secondStart) return null;
  if (!idle('coding') || asks('coding')) return null;
  const reviewer = auto ? (state.first ?? state.newest ?? 'neon') : 'gpt';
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
  if (failed || (refused && second.code === 'none'))
    return askSecond(ctx.auto ? (TITLE[second.reviewer] ?? 'Neon') : 'GPT');
  if (!switching || !ctx.idle('coding')) return null;
  // Neon is stopped by the same command, so any refusal leaves the head with no run.
  if (secondStart) return askSecond('GPT');
  return {
    step: 'switch-gpt',
    run: start(state.pipeline, pr.number, 'gpt'),
    do: 'Chuyển sang GPT cho head này và phần còn lại của đợt, đúng một lệnh Bash. `start` từ chối, kể cả busy, thì gọi lại lệnh này với --second refused.',
    wait: `neon ${pr.number} --timeout 15`,
    why: 'Neon hết hạn mức, mở lại cách quá 2 phút (M20)',
  };
}

/** A result reported that GitHub does not show: wait once, look for the cause, ask. */
function unseen(state, { children, idle, names }) {
  const role = ROLES.find((r) => idle(r) && !children[r].seen);
  if (!role) return null;
  const { result } = children[role];
  const why = `${names[role]} báo "${children[role].line}" mà GitHub chưa thấy`;
  const fix = state.pr && ['pushed', 'again'].includes(result);
  // A push GitHub missed: the wait itself ends with "PR head stale", then §4 reopens the PR.
  if (result === 'pushed' || !['wait-github', 'find-cause', 'ask-unseen'].includes(state.last))
    return {
      step: 'wait-github',
      do: 'Không giao lại, chờ GitHub. Lệnh chờ ra mã 3 `PR head stale` thì đóng, mở lại PR (§4, head của PR kẹt).',
      wait: fix
        ? `fix ${state.pr.number} --not ${short(state.pr.head)} --timeout 15`
        : 'sleep --timeout 1',
      why,
    };
  if (state.last === 'wait-github')
    return {
      step: 'find-cause',
      do: `Tìm nguyên nhân (PR thiếu \`Closes #${state.issue}\`, push chưa lên, comment \`XIN XEM LẠI\` thiếu hay sai dòng đầu), nhắc ${names[role]} sửa.`,
      wait: 'sleep --timeout 1',
      why,
    };
  return ask('ask-unseen', `${why}, đã nhắc`, why);
}

function noPr({ issue, pr }, { send }) {
  if (pr) return null;
  return send('coding', '§3.1', {
    step: 'assign-issue',
    clear: true,
    wait: `pr ${issue} --timeout 15`,
    why: `Issue #${issue} chưa có PR`,
  });
}

function closed({ issue, pr }, { auto }) {
  if (pr.state === 'MERGED')
    return {
      step: 'next-issue',
      run: 'git -C C:/workspace/Project-2C fetch origin && git -C C:/workspace/Project-2C-auto checkout --detach origin/main',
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
  const { pr, review, final, second, ci, last } = state;
  const { names, children, send } = ctx;
  const n = pr.number;
  const at = `@${short(pr.head)}`;
  const running = started ? 'running' : second?.code;
  const reviewer = started?.reviewer ?? second?.reviewer ?? (ctx.auto ? 'neon' : 'gpt');
  const giveReview = (why) =>
    send('review', '§3.2', {
      step: 'assign-review',
      clear: true,
      wait: `review ${n} --timeout 15`,
      why,
      more: pr.code
        ? `Người review thứ hai: ${TITLE[reviewer]}.`
        : 'PR chỉ docs: không có người review thứ hai.',
    });
  if (!review) return giveReview(`chưa có REVIEW hợp lệ cho ${at}; không chờ CI (luật 1)`);

  if (!final && running === 'running')
    return {
      step: 'wait-second',
      do: 'Không giao gì: chờ đủ hai kết quả, dù REVIEW là gì và CI ra sao. Không tính vào "chờ lâu".',
      wait: `neon ${n} --timeout 15`,
      why: `REVIEW ${at} chưa là REVIEW cuối, ${TITLE[reviewer]} đang chạy hay chờ hạn mức (luật 2, 3)`,
    };
  if (!final && running === 'none')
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
    if (last === 'nudge-final')
      return ask(
        'ask-final',
        `${names.review} đã được nhắc mà REVIEW vẫn chưa là REVIEW cuối`,
        why,
      );
    const nudge = last === 'check-report';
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
  return {
    step: 'merge',
    run: `node tools/merge-pr.mjs ${n}${pr.risk === 'low' ? '' : ' --owner'}`,
    do: 'Merge từ C:/workspace/Project-2C-auto vừa đưa về origin/main (§4), rồi làm tiếp nhịp ngay. `merge-pr` từ chối thì theo §4.',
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

/**
 * Work about to go to a child that ended its last turn without its line: it is that turn's work,
 * so the child is nudged once instead, then the Owner is asked.
 */
function nudged(step, state, { silent, names, childWait }) {
  if (!step.role || !silent(step.role)) return step;
  const why = `${names[step.role]} dừng mà không có dòng AUTO-CHILD, và kết quả chưa có trên GitHub`;
  if (state.last === 'nudge') return ask('ask-silent', `${why}; đã nhắc một lần`, why);
  return {
    step: 'nudge',
    child: names[step.role],
    clear: false,
    do: `Nhắc ${names[step.role]} một lần: "Kết thúc lượt bằng đúng một dòng AUTO-CHILD theo brief".`,
    wait: childWait(step.wait ?? 'sleep --timeout 5'),
    why,
  };
}

const done = (step, before = null) => ({
  child: null,
  clear: null,
  brief: null,
  run: null,
  before,
  ...step,
});

/**
 * The one step of this beat for the Issue at work: the first row that fits. `state`:
 * `pipeline`, `issue`; `pr` null or { number, state, head, code, risk, fence }; `review`, `final`
 * ('pass' | 'changes' | null) and `ci` ('green' | 'red' | 'running') of its head; `second` null (a
 * docs-only PR) or { code: 'done' | 'failed' | 'running' | 'none' | 'switch', reviewer, text } as
 * secondReviewState reads it; `newest` the reviewer of the newest run on the machine, `first` the
 * one /goal names until the first start of the batch; `rerun` (rerunOf); `secondStart` 'busy' or
 * 'refused' when the command this printed last could not start; `children` by role
 * { line, running, answered, seen }; `last` the step this printed last; agy: `quota`, `runFailed`.
 * `before` is the command to run first, beside the step.
 */
export function nextStep(state) {
  const ctx = context(state);
  const started = dispatch(state, ctx);
  const own = (rows) => rows.reduce((found, row) => found ?? row(), null);
  const early = ctx.auto
    ? own([() => askChild(ctx), () => secondRows(state, ctx), () => waitChild(state, ctx)])
    : own([
        () => agyRun(state, 'first'),
        () => waitChild(state, ctx),
        () => secondRows(state, ctx),
        () => agyRun(state, 'failed'),
        () => askChild(ctx),
      ]);
  const step =
    early ??
    own([
      () => unseen(state, ctx),
      () => noPr(state, ctx),
      () => closed(state, ctx),
      () => openPr(state, ctx, started),
    ]);
  const ran = started && state.pr?.state === 'OPEN' ? started.command : null;
  return done(nudged(step, state, ctx), ran);
}

/**
 * The step at the end of the queue (§6, M23): `collect` is how `notes-collect` ends ('clear': every
 * merged PR is in the ledger; 'left'; 'bad': a line it cannot read), `ledger` the PR the docs
 * session named, { number, state }, `openLedger` an open ledger PR of an earlier batch.
 */
export function ledgerStep(state) {
  const ctx = context(state);
  const { collect, ledger, openLedger } = state;
  const docs = ctx.children.docs;
  const early = askChild(ctx) ?? waitChild({ ...state, pr: null, issue: null }, ctx);
  if (early) return done(early);
  const merge = (number, why) => ({
    step: 'merge-ledger',
    run: `node tools/merge-pr.mjs ${number}`,
    do: 'Kiểm bằng `pr-status`: đang mở, chỉ sửa docs/state/review-notes.md. Merge, đưa Project-2C-auto về origin/main, làm tiếp nhịp ngay. PR sửa thêm file khác, hay `merge-pr` từ chối: hỏi Owner.',
    wait: null,
    why,
  });
  if (docs.result === 'ledger') {
    if (!ledger)
      return done({
        step: 'wait-github',
        do: 'Không giao lại, chờ GitHub thấy PR sổ.',
        wait: 'sleep --timeout 1',
        why: `docs báo PR sổ #${docs.number} mà GitHub chưa thấy`,
      });
    if (ledger.state === 'OPEN') return done(merge(ledger.number, 'PR sổ của đợt đang mở'));
    if (ledger.state === 'CLOSED')
      return done(
        ask('ask-closed', `PR sổ #${ledger.number} đóng mà chưa merge`, 'sổ chưa cập nhật'),
      );
  }
  if (collect === 'clear')
    return done({
      step: 'end',
      do: 'In bảng tóm tắt đợt, rồi dòng kết thúc (§7). agy: xóa `docsProposal` trong state.json.',
      wait: null,
      why: 'mọi PR đã merge đều vào sổ',
    });
  if (docs.result === 'ledger')
    return done(
      ask(
        'ask-ledger-left',
        `PR sổ #${ledger.number} đã merge mà \`notes-collect\` còn báo thiếu; trích dòng đầu. Phương án: "Gom tiếp" / "Dừng pipeline"`,
        'PR sổ thiếu một PR hay chưa đổi dòng mốc',
      ),
    );
  if (docs.result === 'proposal' && !docs.answered)
    return done(
      ask(
        'ask-proposal',
        'tóm tắt số Issue, tên, cỡ; đề xuất đầy đủ ở phiên docs. Duyệt thì gửi mẫu §3.7 cho cùng phiên, không /clear',
        'có mục phải có Issue',
      ),
    );
  if (openLedger)
    return done(merge(openLedger, 'PR sổ của đợt trước còn mở: xong nó trước khi gom tiếp'));
  const gather = ctx.send('docs', '§3.6', {
    step: 'gather',
    clear: true,
    wait: 'sleep --timeout 5',
    why: 'còn PR chưa vào sổ',
  });
  return done(nudged(gather, state, ctx));
}

/** Every step a session may name as the last one it was given. */
export const STEPS = [
  ...['ask-child', 'wait-child', 'nudge', 'ask-silent', 'wait-github', 'find-cause', 'ask-unseen'],
  ...['ask-second', 'rerun-second', 'switch-gpt', 'wait-second', 'wait-turn'],
  ...['assign-issue', 'assign-review', 'check-report', 'nudge-final', 'ask-final'],
  ...[
    'merge',
    'ask-fence',
    'wait-ci',
    'fix-ci',
    'fix-review',
    'fix-both',
    'next-issue',
    'ask-closed',
  ],
  ...['wait-quota', 'resume-run', 'ask-run'],
  ...['gather', 'ask-proposal', 'merge-ledger', 'ask-ledger-left', 'end'],
];

export const USAGE = `Usage: node tools/pipeline-next.mjs <auto|agy> <issue|so> [options]
  --coding|--review|--docs <line>   last line of that child, "" when it is no AUTO-CHILD line;
                                    left out: no work yet
  --running <coding|review|docs>    the child that runs now
  --answered <coding|review|docs>   the child whose last line the Owner's answer already went to
  --last <step>                     the step this printed last, for the same work
  --first <neon|gpt>                until the first start of the batch: the reviewer /goal names
  --second <busy|refused>           the start this printed last did not run
  --quota <waiting|open>            agy: activeRun waits for its quota, or may go on
  --run-failed                      agy: the last agy -p failed for another reason`;

const CHOICES = {
  '--running': ['running', ROLES],
  '--answered': ['answered', ROLES],
  '--last': ['last', STEPS],
  '--first': ['first', ['neon', 'gpt']],
  '--second': ['secondStart', ['busy', 'refused']],
  '--quota': ['quota', ['waiting', 'open']],
};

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
    last: null,
    first: null,
    secondStart: null,
    quota: null,
    runFailed: false,
  };
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]];
    if (flag === '--run-failed') {
      options.runFailed = true;
      i -= 1;
      continue;
    }
    if (value === undefined) return { error: `${flag}: no value` };
    const role = ROLES.find((r) => flag === `--${r}`);
    if (role) options.lines[role] = value;
    else if (!CHOICES[flag]) return { error: `unknown option ${flag}` };
    else if (!CHOICES[flag][1].includes(value))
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
  ]
    .filter(Boolean)
    .join('\n');
}
