/* global Buffer */
// Pure part of tools/notes-rotate.mjs: rotate the RESOLVED entries of the review notes ledger into a
// new write-once archive (ADR-0001 appendix M21, rule 3; T-643 #1946). Bytes in, bytes out: the
// command does the git, the reads and the writes, through `io`.
//
// The ledger's shape around RESOLVED, as the first rotation (T-640 #1939) left it:
//
//   ## RESOLVED
//   <blank>
//   > pointer line(s) to the archives
//   <blank>
//   - entries, newest first, blank lines between groups   <- moved out verbatim
//   <blank>
//   ## ACCEPTED

export const LEDGER = 'docs/state/review-notes.md';
const ARCHIVE_DIR = 'docs/state/archive/';

/** The archive a rotation on `date` (yyyy-mm-dd) writes. */
export const archivePathOf = (date) => `${ARCHIVE_DIR}review-notes-resolved-${date}.md`;

const NO_ENTRIES = 'không có mục RESOLVED nào để dời';
const USAGE = [
  'usage:',
  '  node tools/notes-rotate.mjs --dry-run                  số mục sẽ dời, không ghi gì',
  '  node tools/notes-rotate.mjs <yyyy-mm-dd>               dời các mục RESOLVED của sổ @HEAD',
  '  node tools/notes-rotate.mjs --check <sha> <yyyy-mm-dd> kiểm sổ và file lưu trữ trên đĩa',
].join('\n');

/** A ledger whose RESOLVED part is not in the shape above: nothing is written. */
class LedgerShapeError extends Error {}

const shapeError = (what) =>
  new LedgerShapeError(`sổ ${LEDGER} không đúng khuôn quanh RESOLVED: ${what}. Không ghi gì.`);

const NL = 0x0a;

/** The byte offset each line starts at, then the end: lines are split on LF only. */
function lineStarts(bytes) {
  const starts = [0];
  for (let i = bytes.indexOf(NL); i >= 0; i = bytes.indexOf(NL, i + 1)) starts.push(i + 1);
  if (starts.at(-1) !== bytes.length) starts.push(bytes.length);
  return starts;
}

/** The index of the one line equal to `heading`; throws when there is none or more than one. */
function headingLine(lines, heading) {
  const found = lines.flatMap((line, i) => (line === heading ? [i] : []));
  if (found.length !== 1) {
    throw shapeError(found.length ? `${found.length} dòng "${heading}"` : `thiếu "${heading}"`);
  }
  return found[0];
}

/**
 * The ledger cut around its RESOLVED entries: `head` through the blank line under `## RESOLVED`,
 * `pointer` the `>` lines under it, `entries` the lines after the blank line under the pointer up
 * to the blank line above `## ACCEPTED`, `tail` from that blank line to the end. `first` and `last`
 * are the 1-based lines of the entries, `items` the number of top-level ones. Throws on any other
 * shape.
 * @param {Buffer} bytes
 */
export function splitLedger(bytes) {
  const starts = lineStarts(bytes);
  const lines = starts.slice(0, -1).map((start, i) => {
    const end = starts[i + 1];
    return bytes.toString('utf8', start, bytes[end - 1] === NL ? end - 1 : end);
  });
  const resolved = headingLine(lines, '## RESOLVED');
  const accepted = headingLine(lines, '## ACCEPTED');
  if (accepted < resolved) throw shapeError('"## ACCEPTED" đứng trước "## RESOLVED"');
  if (lines[resolved + 1] !== '') throw shapeError('không có dòng trống dưới "## RESOLVED"');
  let blank = resolved + 2;
  while (blank < accepted && lines[blank].startsWith('>')) blank += 1;
  if (blank === resolved + 2) throw shapeError('không có đoạn trỏ ("> …") dưới dòng trống đó');
  if (lines[blank] !== '') throw shapeError('không có dòng trống dưới đoạn trỏ');
  if (lines[accepted - 1] !== '') throw shapeError('không có dòng trống trên "## ACCEPTED"');
  const body = lines.slice(blank + 1, accepted - 1);
  if (body.every((line) => line === '')) {
    if (blank !== accepted - 1) {
      throw shapeError('không có mục nào mà có hơn một dòng trống giữa đoạn trỏ và "## ACCEPTED"');
    }
  } else if (!body[0].startsWith('- ')) {
    throw shapeError('mục đầu tiên phải ở ngay dòng sau dòng trống dưới đoạn trỏ');
  } else if (body.at(-1) === '') {
    throw shapeError('có dòng trống thừa trên "## ACCEPTED"');
  }
  if (body.some((line) => line.startsWith('## '))) {
    throw shapeError('có tiêu đề khác giữa "## RESOLVED" và "## ACCEPTED"');
  }
  return {
    head: bytes.subarray(0, starts[resolved + 2]),
    pointer: bytes.subarray(starts[resolved + 2], starts[blank]),
    entries: bytes.subarray(starts[blank + 1], starts[accepted - 1]),
    tail: bytes.subarray(starts[accepted - 1]),
    first: blank + 2,
    last: blank + 1 + body.length,
    items: body.filter((line) => line.startsWith('- ')).length,
  };
}

const short = (sha) => sha.slice(0, 8);
const dayOf = (date) => date.split('-').reverse().join('/');

/** The one-line pointer that replaces the old one under `## RESOLVED`. */
function pointerFor({ sha, date }) {
  return Buffer.from(
    `> Các mục RESOLVED đã dời nằm nguyên văn ở \`${ARCHIVE_DIR}\`, mỗi lần dời một file ` +
      '(ADR-0001 phụ lục M21, luật 3). ' +
      `File mới nhất: \`${archivePathOf(date)}\`, các mục tới @\`${short(sha)}\` (${dayOf(date)}). ` +
      'Mục đã sửa mới vẫn ghi ở đây, dưới đoạn này, mới nhất trên cùng. ' +
      `Review đóng phase đọc cả phần này lẫn mọi file trong \`${ARCHIVE_DIR}\`.\n`,
  );
}

/** The archive's header through its `---` line: the first entry is on the line after it. */
function headerFor({ sha, date, first, last }) {
  const path = archivePathOf(date);
  const check =
    `cmp <(git show ${short(sha)}:${LEDGER} | sed -n '${first},${last}p') ` +
    `<(sed '1,/^---$/d' ${path})`;
  return Buffer.from(
    `# Sổ ghi chú review: các mục RESOLVED tới ${dayOf(date)} (lưu trữ)\n\n` +
      `> Nguyên văn các mục RESOLVED của \`${LEDGER}\` @\`${short(sha)}\` ` +
      `(dòng ${first}–${last} của sổ ở SHA đó), dời ra bằng \`node tools/notes-rotate.mjs\` ` +
      '(ADR-0001 phụ lục M21, luật 3). Không sửa file này sau khi merge. ' +
      'Số `L` trong các mục chỉ dòng của sổ, không phải dòng của file này. ' +
      'Mục đã sửa mới ghi ở phần RESOLVED của sổ; ' +
      `các lần dời trước nằm ở các file khác của \`${ARCHIVE_DIR}\`.\n\n` +
      'Kiểm lại (Bash, ở thư mục gốc của repo), lệnh không in gì khi phần dưới dòng `---` ' +
      `bằng đúng byte các dòng đó: \`${check}\`\n\n` +
      '---\n',
  );
}

/**
 * The new ledger and archive of a rotation of `bytes`, the ledger at `sha`, on `date`; null when
 * there is no entry to move.
 * @param {Buffer} bytes
 * @param {{ sha: string, date: string }} at
 */
export function rotate(bytes, { sha, date }) {
  const split = splitLedger(bytes);
  if (!split.entries.length) return null;
  return {
    split,
    path: archivePathOf(date),
    ledger: Buffer.concat([split.head, pointerFor({ sha, date }), split.tail]),
    archive: Buffer.concat([headerFor({ sha, date, ...split }), split.entries]),
  };
}

/** The bytes after the archive's first `---` line below a header; null without one. */
function bodyBelowRule(archive) {
  // latin1 gives one character per byte, so an index is a byte offset.
  const at = archive.toString('latin1').indexOf('\n---\n');
  return at < 0 ? null : archive.subarray(at + '\n---\n'.length);
}

/**
 * The five conditions of a rotation of `source`, the ledger at `sha`, on `date`, checked on the
 * `ledger` and `archive` read from disk (null when missing).
 * @param {{ source: Buffer, ledger: Buffer | null, archive: Buffer | null, sha: string, date: string }} input
 * @returns {{ label: string, ok: boolean }[]}
 */
export function checkRotation({ source, ledger, archive, sha, date }) {
  const { head, tail, entries, first, last } = splitLedger(source);
  const body = archive && bodyBelowRule(archive);
  const header = headerFor({ sha, date, first, last });
  const fits = Boolean(ledger) && ledger.length >= head.length + tail.length;
  const middle = fits ? ledger.subarray(head.length, ledger.length - tail.length) : null;
  return [
    {
      label: `thân file lưu trữ (dưới dòng ---) = các mục RESOLVED của sổ @${short(sha)}`,
      ok: Boolean(body) && body.equals(entries),
    },
    {
      label: 'sổ giữ đúng byte phần đầu (tới hết dòng trống dưới "## RESOLVED")',
      ok: fits && ledger.subarray(0, head.length).equals(head),
    },
    {
      label: 'sổ giữ đúng byte phần đuôi (dòng trống trên "## ACCEPTED" tới hết sổ)',
      ok: fits && ledger.subarray(ledger.length - tail.length).equals(tail),
    },
    {
      label: 'giữa hai phần chỉ có một đoạn trỏ, nêu file lưu trữ mới',
      ok: fits && middle.equals(pointerFor({ sha, date })),
    },
    {
      label: `phần đầu file lưu trữ (tới hết dòng ---) đúng khuôn của sổ @${short(sha)}`,
      ok: Boolean(archive) && archive.subarray(0, header.length).equals(header),
    },
  ];
}

/** yyyy-mm-dd of a day that exists. */
function isDate(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const at = new Date(Date.UTC(year, month, day));
  return at.getUTCFullYear() === year && at.getUTCMonth() === month && at.getUTCDate() === day;
}

function parse(argv) {
  const [first, ...rest] = argv;
  if (first === '--dry-run' && !rest.length) return { mode: 'dry-run' };
  if (first === '--check' && rest.length === 2 && rest[0] && isDate(rest[1])) {
    return { mode: 'check', rev: rest[0], date: rest[1] };
  }
  if (first && !rest.length && isDate(first)) return { mode: 'write', date: first };
  return null;
}

/** One line per condition, `OK` or `FAIL`; 1 when one failed. */
function report(checks, log) {
  for (const { label, ok } of checks) log(`${ok ? 'OK  ' : 'FAIL'} ${label}`);
  return checks.every((check) => check.ok) ? 0 : 1;
}

function check({ rev, date }, io, log) {
  const sha = io.resolve(rev);
  const source = io.show(sha);
  if (!splitLedger(source).entries.length) {
    log(`Sổ @${short(sha)}: ${NO_ENTRIES}, nên không có lần dời nào để kiểm.`);
    return 1;
  }
  const path = archivePathOf(date);
  log(`Kiểm ${LEDGER} và ${path} trên đĩa, so với sổ @${short(sha)}:`);
  const input = { source, ledger: io.read(LEDGER), archive: io.read(path), sha, date };
  return report(checkRotation(input), log);
}

function move({ mode, date }, io, log) {
  const sha = io.resolve('HEAD');
  const source = io.show(sha);
  const { entries, items, first, last } = splitLedger(source);
  if (!entries.length) {
    log(`Sổ @${short(sha)}: ${NO_ENTRIES}.`);
    return 0;
  }
  const what = `${items} mục cấp 1, ${entries.length} byte (dòng ${first}–${last})`;
  if (mode === 'dry-run') {
    log(`Sổ @${short(sha)}: ${what} dưới đoạn trỏ, sẽ dời. Không ghi gì.`);
    return 0;
  }
  const working = io.read(LEDGER);
  if (!working || !working.equals(source)) {
    log(`${LEDGER} trên đĩa khác sổ @${short(sha)} (HEAD): commit hay bỏ thay đổi đó trước.`);
    return 1;
  }
  const out = rotate(source, { sha, date });
  if (io.read(out.path) !== null) {
    log(`${out.path} đã có: file lưu trữ chỉ ghi một lần. Không ghi gì.`);
    return 1;
  }
  io.write(out.path, out.archive);
  io.write(LEDGER, out.ledger);
  log(`Sổ @${short(sha)}: đã dời ${what}.`);
  log(`Đã ghi ${out.path} (${out.archive.length} byte).`);
  log(`Đã ghi ${LEDGER} (${source.length} → ${out.ledger.length} byte).`);
  return check({ rev: sha, date }, io, log);
}

/**
 * The command, which returns its exit code. `io.resolve(rev)` gives the full SHA of a revision,
 * `io.show(sha)` the ledger at it, `io.read(path)` a file of the working tree (null when missing),
 * `io.write(path, bytes)` writes one.
 */
export function notesRotateMain({ argv, io, log }) {
  const asked = parse(argv);
  if (!asked) {
    log(USAGE);
    return 2;
  }
  try {
    return asked.mode === 'check' ? check(asked, io, log) : move(asked, io, log);
  } catch (error) {
    if (!(error instanceof LedgerShapeError)) throw error;
    log(error.message);
    return 1;
  }
}
