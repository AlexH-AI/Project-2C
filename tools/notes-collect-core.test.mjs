import { describe, expect, it } from 'vitest';
import {
  EXIT,
  afterMark,
  collectPr,
  collectReport,
  loadUncollected,
  markOf,
  pendingNotes,
} from './notes-collect-core.mjs';

const A = 'aaaaaaa';
const B = 'bbbbbbb';

/** A REVIEW comment as review-pr §4 writes it, with the given lines under its axes. */
const review = ({
  sha = B,
  verdict = 'PASS',
  spec = ['Không có phát hiện.'],
  standards = ['Không có phát hiện.'],
  correctness = ['Không có phát hiện.'],
  second = [],
  author = 'OWNER',
} = {}) => ({
  authorAssociation: author,
  url: `https://github.com/o/r/pull/9#${sha}`,
  body: [
    `REVIEW: ${verdict}`,
    '',
    `PR #9, head \`${sha}\`, mức \`low\`.`,
    '',
    '## Spec',
    ...spec,
    '',
    '## Standards',
    ...standards,
    '',
    '## Correctness',
    ...correctness,
    ...second,
    '',
    '## Tóm tắt',
    'Spec: 0 · Standards: 0 · Correctness: 0',
  ].join('\n'),
});

const pr = (comments, over = {}) => ({
  number: 9,
  mergeSha: 'c0ffee00c0ffee00',
  files: ['tools/a.mjs'],
  comments,
  ...over,
});

const LOW = '- [không chặn · Low / E · đích: [khi sửa file]] `tools/a.mjs:12`: sai. Sửa: đúng.';

describe('markOf', () => {
  it('reads the PR number of the one mark line of the ledger', () => {
    expect(markOf('# Sổ\r\n\r\n> Đã vào sổ tới PR #2039 (thứ tự merge).\r\n')).toBe(2039);
  });

  it('refuses a ledger with no mark line, or with two', () => {
    expect(() => markOf('# Sổ\n\nĐã vào sổ tới PR #2039\n')).toThrow(/0 dòng/);
    expect(() => markOf('> Đã vào sổ tới PR #1\n> Đã vào sổ tới PR #2\n')).toThrow(/2 dòng/);
  });
});

describe('afterMark', () => {
  const pull = (number, mergedAt) => ({ number, mergedAt });

  it('takes the PRs merged after the marked one, in merge order, whatever their numbers', () => {
    const late = pull(2010, '2026-12-22T17:00:00Z');
    const next = pull(2042, '2026-12-22T16:30:00Z');
    const pulls = [
      pull(2050, null),
      late,
      next,
      next,
      pull(2039, '2026-12-22T15:56:33Z'),
      pull(2038, '2026-12-22T15:00:00Z'),
    ];
    expect(afterMark(pulls, pull(2039, '2026-12-22T15:56:33Z'))).toEqual([next, late]);
  });

  it('goes by number within one second, so the last PR of a batch can be the mark', () => {
    const [first, last] = [pull(2038, '2026-12-22T15:56:33Z'), pull(2040, '2026-12-22T15:56:33Z')];
    expect(afterMark([last, first], pull(2039, '2026-12-22T15:56:33Z'))).toEqual([last]);
    expect(afterMark([last, first], last)).toEqual([]);
  });
});

describe('collectPr', () => {
  const notesOf = (...lines) => collectPr(pr([review({ correctness: lines })]));

  it('reads every form of a non-blocking line that review-pr §4 gives', () => {
    const { notes, leftOut, errors } = notesOf(
      LOW,
      '- [không chặn · Low / D · đích: [T-659 #2010]] `packages/db/src/a.ts:1`–`:3`: mất dữ liệu.',
      '- [không chặn · Medium / C · nguồn: Neon (NEON-9-2) · đích: [A8]] `packages/ai/src/a.ts:5`: sai.',
      '- [không chặn · Low / T · nguồn: GPT (GPT-9-1) · đích: [đóng phase]] `e2e/a.spec.ts:5`: lỏng.',
      '- [không chặn · Nit / C] `tools/a.mjs:1`: chú thích cũ.',
      '- [không chặn · Nit / C] `docs/testing/nghiem-thu-v1.md:82` (NT-CH-12): dòng này không đạt được.',
      '- [không chặn · Low / C · không vào sổ: chỉ là thân PR] mục "Cỡ" thiếu số.',
      '- [chặn] `tools/a.mjs:2`: hỏng.',
    );
    expect(errors).toEqual([]);
    expect(notes.map(({ label, level, source }) => [label, level, source])).toEqual([
      ['khi sửa file', 'Low / E', null],
      ['T-659 #2010', 'Low / D', null],
      ['A8', 'Medium / C', 'Neon (NEON-9-2)'],
      ['đóng phase', 'Low / T', 'GPT (GPT-9-1)'],
      ['khi sửa file', 'Nit / C', null],
    ]);
    expect(notes[0].text).toBe('`tools/a.mjs:12`: sai. Sửa: đúng.');
    expect(notes[4].text).toMatch(/nghiem-thu-v1/);
    expect(leftOut).toEqual({ nit: 1, body: 1 });
  });

  it('marks the notes that need an Issue: Medium or higher, and Low of D, S or G', () => {
    const line = (level) =>
      `- [không chặn · ${level} · đích: [khi sửa file]] \`tools/a.mjs:1\`: x.`;
    const levels = ['High / T', 'Medium / B', 'Low / D', 'Low / S', 'Low / G', 'Low / E'];
    const { notes } = notesOf(...levels.map(line));
    expect(notes.map((note) => note.needsIssue)).toEqual([true, true, true, true, true, false]);
  });

  it('reads the lines set in under a note into the note, as one line', () => {
    const { notes } = notesOf(
      LOW,
      '  - Tái hiện: mở màn.',
      '',
      '    ```ts',
      '    - [không chặn · x',
      '    ```',
      '  Không nặng hơn.',
      'Câu của mục khác.',
      '  thụt vào, không thuộc mục.',
    );
    expect(notes).toHaveLength(1);
    expect(notes[0].text).toBe(
      '`tools/a.mjs:12`: sai. Sửa: đúng. Tái hiện: mở màn. ```ts [không chặn · x ``` Không nặng hơn.',
    );
  });

  it('takes the files of a note from the lines under it, and asks none of a Nit', () => {
    const { notes, leftOut, errors } = notesOf(
      '- [không chặn · Low / C · đích: [A8]] Ba chỗ chép:',
      '  - `tools/a.mjs:1`;',
      '- [không chặn · Nit / C] Có thể là *Duplicated Code*.',
    );
    expect(errors).toEqual([]);
    expect(notes.map((note) => note.text)).toEqual(['Ba chỗ chép: `tools/a.mjs:1`;']);
    expect(leftOut.nit).toBe(1);
  });

  it('gives an error, with the review and the line, for each non-blocking line in another form', () => {
    const wrong = [
      '- [không chặn] `tools/a.mjs:1`: không mức.',
      '- [không chặn · Low · đích: [A8]] `tools/a.mjs:1`: không trục.',
      '- [không chặn · Low / X · đích: [A8]] `tools/a.mjs:1`: trục lạ.',
      '- [không chặn · Low / E] `tools/a.mjs:1`: không nhãn đích.',
      '- [không chặn · Low / E · đích: [A8] `tools/a.mjs:1`: thiếu ngoặc.',
      '- [không chặn · Low / E · đích: [A8]] không nêu file nào.',
      '- [không chặn · Low / E · đích: [A8]] `REACHABLE` không phải một file.',
      '  - [không chặn · Low / E · đích: [A8]] `tools/a.mjs:1`: thụt vào.',
      '1. [không chặn · Low / E · đích: [A8]] `tools/a.mjs:1`: đánh số.',
      '- **[không chặn · Low / E · đích: [A8]]** `tools/a.mjs:1`: in đậm.',
      '- Không chặn: ca giảm chưa có test.',
      // PR #1505, then other places for the bracket (review #2042).
      '- Có thể là *Duplicated Code* [không chặn · Nit / B · đích: [A8]] `tools/a.mjs:1`: lặp.',
      '- `tools/a.mjs:1` [không chặn · Low / D · đích: [A8]]: mất dữ liệu.',
      '**[không chặn · Low / D · đích: [A8]]** `tools/a.mjs:1`: mất dữ liệu.',
      '### [không chặn · Low / D · đích: [A8]] `tools/a.mjs:1`',
      '> - [không chặn · Low / D · đích: [A8]] `tools/a.mjs:1`: mất dữ liệu.',
    ];
    for (const line of wrong) {
      const { notes, errors } = notesOf('Không có gì khác.', line);
      expect(notes, line).toEqual([]);
      expect(errors, line).toEqual([
        { sha: B, url: `https://github.com/o/r/pull/9#${B}`, line: 13, what: line.trim() },
      ]);
    }
  });

  it('does not swallow a note set in under another one, but reads why that one does not block', () => {
    const { notes, errors } = notesOf(LOW, '  - Không chặn: hiếm gặp.', `  ${LOW}`);
    expect(notes.map((note) => note.text)).toEqual([
      '`tools/a.mjs:12`: sai. Sửa: đúng. Không chặn: hiếm gặp.',
    ]);
    expect(errors).toEqual([expect.objectContaining({ line: 14, what: LOW })]);
  });

  it('takes the form quoted in a code span for no note', () => {
    const { notes, errors } = notesOf('Hai mục `[không chặn]` của vòng trước đã sửa.', LOW);
    expect([notes.length, errors]).toEqual([1, []]);
  });

  it('reads a comment typed with CRLF, or with its accents apart', () => {
    const comment = review({ correctness: [LOW] });
    for (const body of [comment.body.replaceAll('\n', '\r\n'), comment.body.normalize('NFD')]) {
      const { notes, errors } = collectPr(pr([{ ...comment, body }]));
      expect([notes.map((note) => note.text), errors]).toEqual([
        ['`tools/a.mjs:12`: sai. Sửa: đúng.'],
        [],
      ]);
    }
  });

  it('leaves out what the second reviewer got wrong, and lines quoted in a fence', () => {
    const second = ['', '## Neon', '- [không chặn · sai khuôn', '- NEON-9-1: sai — đã có.'];
    const gpt = ['', '## GPT', LOW];
    const quoted = ['```', LOW, '## Neon', '```', LOW.replace('sai', 'thật')];
    const comments = [
      review({ correctness: quoted, second }),
      review({ correctness: quoted, second: gpt }),
    ];
    const { notes, errors } = collectPr(pr(comments));
    expect(errors).toEqual([]);
    expect(notes.map((note) => note.text)).toEqual(['`tools/a.mjs:12`: thật. Sửa: đúng.']);
  });

  it('keeps the notes of an earlier round the last REVIEW does not repeat, naming its head', () => {
    const only = LOW.replace('sai.', 'chỉ vòng đầu.');
    const words = 'một lỗi có tên dài để hai vòng viết khác nhau ở phần sau của mục này';
    const [first, again] = ['cũ', 'mới'].map((end) => LOW.replace('sai', `${words}, ${end}`));
    const comments = [
      review({ sha: A, verdict: 'CHANGES', correctness: [LOW, only, first] }),
      review({ sha: A, verdict: 'CHANGES', correctness: [LOW, only, first] }),
      review({ sha: B, correctness: [LOW.replace(':12', ':14'), again] }),
    ];
    const { notes } = collectPr(pr(comments));
    expect(notes.map(({ text, earlier }) => [text, earlier])).toEqual([
      ['`tools/a.mjs:14`: sai. Sửa: đúng.', null],
      [`\`tools/a.mjs:12\`: ${words}, mới. Sửa: đúng.`, null],
      ['`tools/a.mjs:12`: chỉ vòng đầu. Sửa: đúng.', A],
    ]);
  });

  it('gives the errors of every round, and counts what only concerns the body in the last', () => {
    const body = '- [không chặn · Nit / C · không vào sổ: chỉ là thân PR] thiếu số.';
    const { errors, leftOut } = collectPr(
      pr([
        review({ sha: A, correctness: ['- [không chặn] x', body, body] }),
        review({ correctness: [body] }),
      ]),
    );
    expect(errors).toEqual([expect.objectContaining({ sha: A, what: '- [không chặn] x' })]);
    expect(leftOut.body).toBe(1);
  });

  it('gives an error for a REVIEW it cannot read whole', () => {
    const cut = (change) => {
      const comment = review({ correctness: [LOW] });
      return { ...comment, body: change(comment.body) };
    };
    const cases = [
      [(b) => b.replace(/head `\w+`/, 'head'), /không nêu head/],
      [(b) => b.slice(0, b.indexOf('## Tóm tắt')), /thiếu mục "## Tóm tắt"/],
      [(b) => b.replace('## Standards', '### Standards'), /thiếu mục "## Standards"/],
      [(b) => `${b}\n\`\`\`\n`, /khối code không đóng/],
    ];
    for (const [change, what] of cases) {
      const { errors } = collectPr(pr([cut(change)]));
      expect(errors, String(what)).toEqual([expect.objectContaining({ what: expect.any(String) })]);
      expect(errors[0].what).toMatch(what);
    }
  });

  it('reads no comment but a REVIEW by someone with write access', () => {
    const comments = [
      review({ author: 'NONE', correctness: [LOW] }),
      { authorAssociation: 'OWNER', body: `REVIEW-GPT: PASS\n${LOW}` },
      review(),
    ];
    expect(collectPr(pr(comments)).notes).toEqual([]);
  });

  it('skips a ledger PR, and gives an error for any other PR without a REVIEW', () => {
    expect(collectPr(pr([], { files: ['docs/state/review-notes.md'] }))).toBeNull();
    expect(collectPr(pr([])).errors).toEqual([
      { sha: null, url: null, line: null, what: 'không có comment REVIEW nào' },
    ]);
  });
});

describe('collectReport', () => {
  const collected = [
    collectPr(
      pr([
        review({ sha: A, correctness: [LOW.replace('sai.', 'cũ.')] }),
        review({
          standards: ['- [không chặn · Nit / B] `tools/a.mjs:1`: tên.'],
          correctness: [
            '- [không chặn · Low / D · nguồn: GPT (GPT-9-1) · đích: [T-1 #2]] `tools/a.mjs:3`: mất.',
          ],
        }),
      ]),
    ),
    collectPr(pr([review()], { number: 11 })),
  ];

  it('prints the notes as the ledger holds them, what stays on GitHub, and the next mark', () => {
    const { text, code } = collectReport({ mark: 7, collected });
    expect(code).toBe(EXIT.pending);
    expect(text).toContain('Chưa vào sổ: 2 PR (#9, #11), sau mốc PR #7.');
    expect(text).toContain(
      [
        '- PR #9, REVIEW @`bbbbbbb`, `main` `c0ffee00`:',
        '  - **[T-1 #2]** Low / D · `tools/a.mjs:3`: mất. (GPT-9-1)',
        '  - **[khi sửa file]** Low / E · `tools/a.mjs:12`: cũ. Sửa: đúng. (REVIEW trước @`aaaaaaa`, REVIEW cuối không nhắc lại: kiểm trên code)',
      ].join('\n'),
    );
    expect(text).toContain('Chỉ ở comment REVIEW: #9 (1 Nit, 0 mục "không vào sổ").');
    expect(text).toContain('Phải có Issue (Medium trở lên, Low / D, S, G): 1 mục, ở PR #9.');
    expect(text).toContain('> Đã vào sổ tới PR #11 (thứ tự merge)');
  });

  it('ends well only when no PR is left', () => {
    expect(collectReport({ mark: 7, collected: [] })).toEqual({
      text: 'Không còn PR nào chưa vào sổ (mốc PR #7).',
      code: EXIT.done,
    });
  });

  it('prints each error with its PR, review and line, and fails', () => {
    const bad = collectPr(pr([review({ correctness: ['- [không chặn] x'] })]));
    const { text, code } = collectReport({ mark: 7, collected: [...collected, bad] });
    expect(code).toBe(EXIT.error);
    expect(text).toContain(
      `LỖI PR #9, REVIEW @\`bbbbbbb\` dòng 12 (https://github.com/o/r/pull/9#${B}): - [không chặn] x`,
    );
    expect(text).toContain('**[T-1 #2]**');
  });

  it('says nothing of the ledger for PRs named by hand', () => {
    const { text, code } = collectReport({ mark: null, collected });
    expect(text.split('\n')[0]).toBe('Ghi chú của 2 PR (#9, #11):');
    expect(text).not.toContain('vào sổ tới');
    expect(code).toBe(EXIT.done);
    expect(collectReport({ mark: null, collected: [] }).text).toBe(
      'PR đã nêu chỉ sửa sổ: không có REVIEW để đọc.',
    );
  });
});

describe('pendingNotes', () => {
  it('says which note comes from an earlier round, so may be fixed already (review #2042)', () => {
    const gone = LOW.replace('sai.', 'chỉ vòng đầu.');
    const rounds = [review({ sha: A, correctness: [gone] }), review({ correctness: [LOW] })];
    const lines = pendingNotes([collectPr(pr(rounds))], []).map((note) => note.line);
    expect(lines).toEqual([
      'chưa vào sổ, PR #9 (mục 1)',
      'chưa vào sổ, PR #9 (mục 2, chỉ ở REVIEW trước @`aaaaaaa`: có thể đã sửa, kiểm trên code)',
    ]);
  });

  it('gives the notes as notes-for reads those of the ledger, named by their PR', () => {
    const collected = [
      collectPr(pr([review()], { number: 8 })),
      collectPr(pr([review({ correctness: [LOW, LOW.replace('sai', 'x')] })])),
    ];
    expect(pendingNotes(collected, ['tools/a.mjs'])).toEqual([
      {
        line: 'chưa vào sổ, PR #9 (mục 1)',
        text: '**[khi sửa file]** Low / E · `tools/a.mjs:12`: sai. Sửa: đúng.',
        paths: ['tools/a.mjs'],
      },
      expect.objectContaining({ line: 'chưa vào sổ, PR #9 (mục 2)' }),
    ]);
  });
});

describe('loadUncollected', () => {
  // As the command's --jq gives a PR.
  const merged = (number, at) => ({ number, mergedAt: at, updatedAt: at });

  /** GitHub with `pulls`, newest update first, 100 a page, and one REVIEW on each PR but `bare`. */
  const github = (pulls, bare = []) => {
    const asked = [];
    const gh = (args) => {
      asked.push(args.join(' '));
      const path = args[0] === 'api' ? args[1] : '';
      const one = /\/pulls\/(\d+)$/.exec(path);
      if (one) return pulls.find((p) => p.number === Number(one[1]));
      if (path.includes('/pulls?')) {
        expect(path).toContain('state=closed&sort=updated&direction=desc&per_page=100');
        const page = Number(/&page=(\d+)/.exec(path)[1]);
        return pulls.slice((page - 1) * 100, page * 100);
      }
      const number = Number(args[2]);
      const none = bare.includes(number);
      return {
        comments: none ? [] : [review({ correctness: [LOW] })],
        mergeCommit: { oid: 'c0ffee00c0ffee00' },
        files: [{ path: none ? 'docs/state/review-notes.md' : 'tools/a.mjs' }],
      };
    };
    return { gh, asked };
  };

  it('reads pages of closed PRs back to the mark, then the PRs merged since', () => {
    const at = (n) => new Date(Date.UTC(2026, 11, 22) + n * 60000).toISOString();
    const newer = Array.from({ length: 150 }, (_, i) => merged(400 - i, at(400 - i)));
    const older = Array.from({ length: 100 }, (_, i) => merged(250 - i, at(250 - i)));
    const { gh, asked } = github([...newer, ...older], [399]);
    const collected = loadUncollected({ mark: 397, gh });
    expect(collected.map((c) => c.number)).toEqual([398, 400]);
    expect(asked.filter((a) => a.includes('&page='))).toHaveLength(1);
    const further = loadUncollected({ mark: 290, gh });
    expect(further).toHaveLength(109);
    expect(asked.filter((a) => a.includes('&page='))).toHaveLength(3);
  });

  it('refuses a mark that is no merged PR', () => {
    const { gh } = github([{ ...merged(7, null), updatedAt: '2026-12-22T00:00:00Z' }]);
    expect(() => loadUncollected({ mark: 7, gh })).toThrow(/PR #7 .* chưa merge/);
  });

  it('reads the PRs named by hand, merged or not, and no mark', () => {
    const { gh, asked } = github([merged(5, '2026-12-22T00:00:00Z')]);
    expect(loadUncollected({ prs: [5], gh }).map((c) => c.number)).toEqual([5]);
    expect(asked.some((a) => a.includes('&page='))).toBe(false);
  });
});
