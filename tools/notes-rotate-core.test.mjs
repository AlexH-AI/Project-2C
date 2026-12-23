import { Buffer } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import {
  LEDGER,
  archivePathOf,
  checkRotation,
  notesRotateMain,
  rotate,
  splitLedger,
} from './notes-rotate-core.mjs';

const SHA = 'abcdef1234567890abcdef1234567890abcdef12';
const SHA_NEXT = '1234567890abcdef1234567890abcdef12345678';

/** The ledger from its first line through the blank line under `## RESOLVED`. */
const HEAD = [
  '# Sổ ghi chú review',
  '',
  '> Đầu sổ.',
  '',
  '## OPEN',
  '',
  '- **[DS-1]** `a.ts:1`: còn mở.',
  '',
  '## RESOLVED',
  '',
  '',
].join('\n');

/** The pointer of the first rotation (T-640), the shape the ledger has today. */
const OLD_POINTER =
  '> Các mục RESOLVED tới @`bb40b282` (19/12/2026) nằm nguyên văn ở ' +
  '`docs/state/archive/review-notes-resolved-2026-12-19.md` (T-640 #1939). ' +
  'Mục đã sửa mới vẫn ghi ở đây, dưới đoạn này, mới nhất trên cùng.\n';

/** Two top-level entries with sub-items and a blank line between them. */
const ENTRIES = [
  '- Ghi chú review PR #20 — T-2 (#2, PR #21).',
  '  - #20, `b.ts:3`: đã sửa.',
  '  - #20, `c.ts:4`: đã sửa.',
  '',
  '- Ghi chú review PR #10 — T-1 (#1, PR #11).',
  '  - #10, `a.ts:1`: đã sửa.',
  '',
].join('\n');

/** From the blank line above `## ACCEPTED` to the end of the ledger. */
const TAIL = '\n## ACCEPTED\n\n- `d.ts:2`: chấp nhận.\n';

const ledger = (entries = ENTRIES, pointer = OLD_POINTER) =>
  Buffer.from(entries ? `${HEAD}${pointer}\n${entries}${TAIL}` : `${HEAD}${pointer}${TAIL}`);

const NO_ENTRIES = 'không có mục RESOLVED nào để dời';

/** The archive's bytes below its `---` line. */
function bodyOf(archive) {
  const text = archive.toString('utf8');
  const cut = text.indexOf('\n---\n');
  expect(cut).toBeGreaterThan(0);
  return text.slice(cut + '\n---\n'.length);
}

/** The new ledger's pointer: the `>` lines between the head and the tail. */
const pointerOf = (newLedger) => newLedger.toString('utf8').slice(HEAD.length, -TAIL.length);

describe('rotate', () => {
  it('moves only the entries below the old pointer, and leaves one pointer naming the new file', () => {
    const { ledger: next, archive, path } = rotate(ledger(), { sha: SHA, date: '2026-12-20' });

    expect(path).toBe('docs/state/archive/review-notes-resolved-2026-12-20.md');
    expect(bodyOf(archive)).toBe(ENTRIES);
    expect(archive.toString('utf8')).not.toContain('bb40b282');

    const text = next.toString('utf8');
    expect(text.startsWith(HEAD)).toBe(true);
    expect(text.endsWith(TAIL)).toBe(true);
    const pointer = pointerOf(next);
    expect(pointer).toMatch(/^> [^\n]+\n$/);
    expect(pointer).toContain('`docs/state/archive/`');
    expect(pointer).toContain('`docs/state/archive/review-notes-resolved-2026-12-20.md`');
    expect(pointer).toContain('@`abcdef12`');
    expect(pointer).toContain('mới nhất trên cùng');
    expect(pointer).toContain('Review đóng phase');
    expect(text).not.toContain('bb40b282');
    expect(text).not.toContain('Ghi chú review PR #');
  });

  it('puts back the old ledger: head + old pointer + blank + archive body + tail', () => {
    const old = ledger();
    const { ledger: next, archive } = rotate(old, { sha: SHA, date: '2026-12-20' });
    const pointer = pointerOf(next);
    const text = next.toString('utf8');
    const [head, tail] = [text.slice(0, HEAD.length), text.slice(HEAD.length + pointer.length)];

    expect(Buffer.from(`${head}${OLD_POINTER}\n${bodyOf(archive)}${tail}`).equals(old)).toBe(true);
  });

  it('writes a header with the 8-character source SHA, the line range and the check to run', () => {
    const old = ledger();
    const { archive } = rotate(old, { sha: SHA, date: '2026-12-20' });
    const header = archive.toString('utf8').split('\n---\n')[0];

    expect(header).toMatch(/^# .*RESOLVED.* 20\/12\/2026/);
    expect(header).toContain('@`abcdef12`');
    expect(header).toContain('Không sửa file này sau khi merge');
    // The archive is write-once: the range it states must be the entries, line for line.
    const [, first, last] = header.match(/dòng (\d+)–(\d+)/).map(Number);
    const lines = old.toString('utf8').split('\n');
    expect(`${lines.slice(first - 1, last).join('\n')}\n`).toBe(ENTRIES);
    expect(header).toContain(
      `\`cmp <(git show abcdef12:docs/state/review-notes.md | sed -n '${first},${last}p') ` +
        "<(sed '1,/^---$/d' docs/state/archive/review-notes-resolved-2026-12-20.md)`",
    );
    // A blank line, the `---` line, and the first entry on the very next line.
    expect(archive.toString('utf8')).toContain('\n\n---\n- Ghi chú review PR #20');
  });

  it('rotates again: the new ledger has nothing to move, then moves what is added under it', () => {
    const { ledger: next } = rotate(ledger(), { sha: SHA, date: '2026-12-20' });
    expect(rotate(next, { sha: SHA_NEXT, date: '2026-12-27' })).toBeNull();

    const added = '- Ghi chú review PR #30 — T-3 (#3, PR #31).\n  - #30, `e.ts:5`: đã sửa.\n';
    const later = ledger(added, pointerOf(next));
    const again = rotate(later, { sha: SHA_NEXT, date: '2026-12-27' });

    expect(bodyOf(again.archive)).toBe(added);
    const pointer = pointerOf(again.ledger);
    expect(pointer).toContain('review-notes-resolved-2026-12-27.md');
    expect(pointer).toContain('@`12345678`');
    expect(pointer).not.toContain('2026-12-20');
  });
});

describe('splitLedger', () => {
  it('counts the top-level entries and their bytes', () => {
    const split = splitLedger(ledger());
    expect(split.items).toBe(2);
    expect(split.entries.toString('utf8')).toBe(ENTRIES);
    expect(split.entries.length).toBe(Buffer.byteLength(ENTRIES));
  });

  it('finds no entries when the blank line under the pointer is the one above `## ACCEPTED`', () => {
    const split = splitLedger(ledger(''));
    expect(split.items).toBe(0);
    expect(split.entries.length).toBe(0);
    expect(rotate(ledger(''), { sha: SHA, date: '2026-12-20' })).toBeNull();
  });

  it.each([
    ['no `## RESOLVED`', ledger().toString('utf8').replace('## RESOLVED\n', '## RESOLVE\n')],
    ['two `## ACCEPTED`', `${ledger().toString('utf8')}\n## ACCEPTED\n`],
    ['two `## RESOLVED`', ledger().toString('utf8').replace('## OPEN\n', '## RESOLVED\n')],
    ['`## ACCEPTED` before `## RESOLVED`', `## ACCEPTED\n\n${HEAD}${OLD_POINTER}\n${ENTRIES}`],
    [
      'no blank line under the heading',
      ledger().toString('utf8').replace('## RESOLVED\n\n', '## RESOLVED\n'),
    ],
    ['no pointer under the blank line', `${HEAD}${ENTRIES}${TAIL}`],
    ['no blank line under the pointer', `${HEAD}${OLD_POINTER}${ENTRIES}${TAIL}`],
    ['a blank line before the first entry', `${HEAD}${OLD_POINTER}\n\n${ENTRIES}${TAIL}`],
    ['an extra blank line after the last entry', `${HEAD}${OLD_POINTER}\n${ENTRIES}\n${TAIL}`],
    ['two blank lines and no entries', '# Sổ\n\n## RESOLVED\n\n> ptr\n\n\n## ACCEPTED\n\n'],
    ['three blank lines and no entries', '# Sổ\n\n## RESOLVED\n\n> ptr\n\n\n\n## ACCEPTED\n\n'],
    ['no blank line above `## ACCEPTED`', `${HEAD}${OLD_POINTER}\n${ENTRIES}${TAIL.slice(1)}`],
    ['another heading among the entries', `${HEAD}${OLD_POINTER}\n${ENTRIES}\n## KHÁC\n${TAIL}`],
  ])('refuses a ledger with %s', (_, text) => {
    expect(() => splitLedger(Buffer.from(text))).toThrow(/sổ/);
  });

  it('names the exact blank-line cause for leading, trailing, and empty-body errors', () => {
    expect(() => splitLedger(Buffer.from(`${HEAD}${OLD_POINTER}\n\n${ENTRIES}${TAIL}`))).toThrow(
      /mục đầu tiên/,
    );
    expect(() => splitLedger(Buffer.from(`${HEAD}${OLD_POINTER}\n${ENTRIES}\n${TAIL}`))).toThrow(
      /dòng trống thừa trên "## ACCEPTED"/,
    );
    expect(() =>
      splitLedger(Buffer.from('# Sổ\n\n## RESOLVED\n\n> ptr\n\n\n## ACCEPTED\n\n')),
    ).toThrow(/hơn một dòng trống/);
    expect(() =>
      splitLedger(Buffer.from('# Sổ\n\n## RESOLVED\n\n> ptr\n\n\n\n## ACCEPTED\n\n')),
    ).toThrow(/hơn một dòng trống/);
    expect(splitLedger(Buffer.from('# Sổ\n\n## RESOLVED\n\n> ptr\n\n## ACCEPTED\n\n')).items).toBe(
      0,
    );
  });
});

describe('checkRotation', () => {
  const rotated = (date = '2026-12-20') => {
    const { ledger: next, archive } = rotate(ledger(), { sha: SHA, date });
    return { source: ledger(), ledger: next, archive, sha: SHA, date };
  };

  it('passes the five conditions on what rotate wrote', () => {
    const checks = checkRotation(rotated());
    expect(checks).toHaveLength(5);
    expect(checks.every((check) => check.ok)).toBe(true);
  });

  it('fails the archive body when a blank line follows `---` (PR #1942 at f162284)', () => {
    const input = rotated();
    const archive = Buffer.from(input.archive.toString('utf8').replace('\n---\n', '\n---\n\n'));
    const checks = checkRotation({ ...input, archive });
    expect(checks.filter((check) => !check.ok).map((check) => check.label)).toEqual([
      checks[0].label,
    ]);
    expect(checks[0].label).toMatch(/thân file lưu trữ/);
  });

  it('fails the archive body when the file has no `---` line, or is missing', () => {
    const input = rotated();
    const archive = Buffer.from(input.archive.toString('utf8').replace('\n---\n', '\n'));
    expect(checkRotation({ ...input, archive })[0].ok).toBe(false);
    expect(checkRotation({ ...input, archive: null })[0].ok).toBe(false);
    expect(checkRotation({ ...input, archive: null })[4].ok).toBe(false);
  });

  it('fails the archive header when it is missing, replaced, names another SHA, or lacks the blank line before `---`', () => {
    const one = ledger('- entry 1\n');
    const { ledger: next, archive } = rotate(one, { sha: SHA, date: '2026-12-20' });
    const base = { source: one, ledger: next, sha: SHA, date: '2026-12-20' };

    const bare = checkRotation({ ...base, archive: Buffer.from('---\n- entry 1\n') });
    expect(bare[0].ok).toBe(false);
    expect(bare[4].ok).toBe(false);
    expect(bare[4].label).toMatch(/phần đầu file lưu trữ/);

    const fake = checkRotation({ ...base, archive: Buffer.from('# anything\n\n---\n- entry 1\n') });
    expect(fake.filter((c) => !c.ok).map((c) => c.label)).toEqual([fake[4].label]);

    // One character of the SHA for another: the `---` line and the body stay in place.
    const other = Buffer.from(archive.toString('utf8').replace('@`abcdef12`', '@`abcdef13`'));
    expect(other).toHaveLength(archive.length);
    const renamed = checkRotation({ ...base, archive: other });
    expect(renamed.filter((c) => !c.ok).map((c) => c.label)).toEqual([renamed[4].label]);

    const tight = Buffer.from(archive.toString('utf8').replace('\n\n---\n', '\n---\n'));
    expect(checkRotation({ ...base, archive: tight })[4].ok).toBe(false);
  });

  it('fails only the part of the ledger that changed', () => {
    const input = rotated();
    const text = input.ledger.toString('utf8');
    const failed = (next) =>
      checkRotation({ ...input, ledger: Buffer.from(next) }).flatMap((check, i) =>
        check.ok ? [] : [i],
      );

    // One letter for another of the same UTF-8 length, so the other parts stay in place.
    expect(failed(text.replace('còn mở', 'còn mờ'))).toEqual([1]);
    expect(failed(text.replace('chấp nhận', 'chấp nhặn'))).toEqual([2]);
    expect(failed(text.replace('trên cùng', 'trên cũng'))).toEqual([3]);
    // The old pointer left in place as well as the new one.
    expect(failed(`${HEAD}${OLD_POINTER}${text.slice(HEAD.length)}`)).toEqual([3]);
    expect(failed(text.replace(`${pointerOf(input.ledger)}`, ''))).toEqual([3]);
    expect(checkRotation({ ...input, ledger: null }).map((check) => check.ok)).toEqual([
      true,
      false,
      false,
      false,
      true,
    ]);
  });
});

/** An in-memory repo: commits by full SHA, HEAD, and the files of the working tree. */
function repo({ head = SHA, commits = { [SHA]: ledger() }, files } = {}) {
  const tree = { [LEDGER]: commits[head], ...files };
  const writes = [];
  const out = [];
  const io = {
    resolve(rev) {
      const sha = rev === 'HEAD' ? head : Object.keys(commits).find((s) => s.startsWith(rev));
      if (!sha) throw new Error(`unknown revision ${rev}`);
      return sha;
    },
    show: (sha) => commits[sha],
    read: (path) => tree[path] ?? null,
    write(path, bytes) {
      writes.push(path);
      tree[path] = bytes;
    },
  };
  const run = (...argv) => notesRotateMain({ argv, io, log: (line) => out.push(line) });
  return { run, tree, writes, out };
}

describe('notesRotateMain', () => {
  it('--dry-run prints the top-level entries and bytes, and writes nothing', () => {
    const r = repo();
    expect(r.run('--dry-run')).toBe(0);
    expect(r.writes).toEqual([]);
    const text = r.out.join('\n');
    expect(text).toContain('abcdef12');
    expect(text).toContain('2 mục cấp 1');
    expect(text).toContain(`${Buffer.byteLength(ENTRIES)} byte`);
  });

  it('with no entries: --dry-run says so, and a date writes nothing and exits 0', () => {
    const r = repo({ commits: { [SHA]: ledger('') } });
    expect(r.run('--dry-run')).toBe(0);
    expect(r.out.join('\n')).toContain(NO_ENTRIES);
    expect(r.run('2026-12-20')).toBe(0);
    expect(r.out.at(-1)).toContain(NO_ENTRIES);
    expect(r.writes).toEqual([]);
  });

  it('writes the archive and the ledger of HEAD, then passes --check', () => {
    const r = repo();
    expect(r.run('2026-12-20')).toBe(0);
    expect(r.writes).toEqual([archivePathOf('2026-12-20'), LEDGER]);
    expect(bodyOf(r.tree[archivePathOf('2026-12-20')])).toBe(ENTRIES);
    expect(r.out.filter((line) => line.startsWith('OK '))).toHaveLength(5);

    r.out.length = 0;
    expect(r.run('--check', 'abcdef1', '2026-12-20')).toBe(0);
    expect(r.out.filter((line) => line.startsWith('OK '))).toHaveLength(5);
    expect(r.out.some((line) => line.startsWith('FAIL'))).toBe(false);
  });

  it('--check fails, exit 1, on the archive of PR #1942 at f162284 (blank line after `---`)', () => {
    const r = repo();
    r.run('2026-12-20');
    const path = archivePathOf('2026-12-20');
    r.tree[path] = Buffer.from(r.tree[path].toString('utf8').replace('\n---\n', '\n---\n\n'));
    r.out.length = 0;
    expect(r.run('--check', SHA, '2026-12-20')).toBe(1);
    expect(r.out.filter((line) => line.startsWith('FAIL'))).toEqual([
      expect.stringMatching(/thân file lưu trữ/),
    ]);
  });

  it('--check fails, exit 1, when the archive header does not match', () => {
    const r = repo();
    r.run('2026-12-20');
    r.tree[archivePathOf('2026-12-20')] = Buffer.from(`# anything\n\n---\n${ENTRIES}`);
    r.out.length = 0;
    expect(r.run('--check', SHA, '2026-12-20')).toBe(1);
    expect(r.out.filter((line) => line.startsWith('FAIL'))).toEqual([
      expect.stringMatching(/phần đầu file lưu trữ/),
    ]);
  });

  it('--check fails, exit 1, at a SHA with no entry to move', () => {
    const r = repo({ commits: { [SHA]: ledger('') } });
    expect(r.run('--check', SHA, '2026-12-20')).toBe(1);
    expect(r.out.join('\n')).toContain(NO_ENTRIES);
  });

  it('refuses to overwrite an archive of the same name', () => {
    const path = archivePathOf('2026-12-19');
    const r = repo({ files: { [path]: Buffer.from('# lưu trữ cũ\n') } });
    expect(r.run('2026-12-19')).toBe(1);
    expect(r.writes).toEqual([]);
    expect(r.out.join('\n')).toContain(path);
  });

  it('refuses when the ledger on disk differs from HEAD', () => {
    const r = repo({ files: { [LEDGER]: Buffer.from(`${ledger().toString('utf8')}\n`) } });
    expect(r.run('2026-12-20')).toBe(1);
    expect(r.writes).toEqual([]);
  });

  it('reports a ledger of the wrong shape and writes nothing', () => {
    const bad = Buffer.from(`${HEAD}${ENTRIES}${TAIL}`);
    const r = repo({ commits: { [SHA]: bad } });
    expect(r.run('--dry-run')).toBe(1);
    expect(r.run('2026-12-20')).toBe(1);
    expect(r.writes).toEqual([]);
    expect(r.out.join('\n')).toMatch(/sổ/);
  });

  it.each([
    [[]],
    [['--check']],
    [['--check', SHA]],
    [['--dry-run', 'x']],
    [['20/12/2026']],
    [['2026-02-30']],
    [['2026-13-01']],
    [['--check', SHA, '2026-2-3']],
  ])('prints the usage and exits 2 for %j', (argv) => {
    const r = repo();
    expect(r.run(...argv)).toBe(2);
    expect(r.writes).toEqual([]);
    expect(r.out.join('\n')).toContain('node tools/notes-rotate.mjs');
  });

  it('takes 29 February of a leap year', () => {
    const r = repo();
    expect(r.run('2028-02-29')).toBe(0);
    expect(r.writes).toContain(archivePathOf('2028-02-29'));
  });
});
