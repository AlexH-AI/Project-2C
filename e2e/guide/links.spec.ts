import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '../fixtures';
import { brokenLinks, headingIds, linkTargets, orphanImages } from './links';

// The pure part of the guide's link check (check.guide.ts, which runs with the guide's own config);
// this test runs with `pnpm e2e`.

test('linkTargets reads inline links, images, reference definitions and img tags', () => {
  const text =
    '[a](01-bat-dau.md) ![b](<img/x.png> "t")\n[c]: 02-tong-quan.md\n<img src="img/y.png">';
  expect(linkTargets(text)).toEqual(['01-bat-dau.md', 'img/x.png', '02-tong-quan.md', 'img/y.png']);
});

test('linkTargets leaves out what is in code: a block, or a span of any number of backticks', () => {
  const text = [
    '```',
    '[a](fenced.md)',
    '```',
    'Gõ `[b](one.md)`, ``[c](two.md) có ` bên trong``, ```[d](three.md)``` rồi [e](kept.md).',
    // Backticks with no closing run of their length are text, not code.
    '``[f](also-kept.md)`',
  ].join('\n');
  expect(linkTargets(text)).toEqual(['kept.md', 'also-kept.md']);
});

// GitHub shows the guide: it tells case apart and takes an anchor to the id of a heading (CLR6-F7).
test('brokenLinks finds a missing file, a missing anchor and a name in the wrong case', () => {
  const root = mkdtempSync(join(tmpdir(), 'guide-'));
  try {
    const guide = join(root, 'guide');
    mkdirSync(join(guide, 'img'), { recursive: true });
    writeFileSync(join(guide, 'img', 'Anh.png'), '');
    writeFileSync(join(guide, 'b.md'), '## Mục hai\n\n```\n## Trong code\n```\n');
    const links = [
      'b.md#mục-hai',
      'b.md#m%E1%BB%A5c-hai',
      '#cài-đặt--dữ-liệu',
      '#team--nhân-sự',
      '#thư-mục-project2c-data-bản-exe',
      '#lặp-1',
      '#hello-world',
      '#press-ctrl-now',
      '#tom--jerry',
      '#xem-mục-hai-trước',
      '#cài-đặt',
      'img/Anh.png',
      'https://example.com/#x',
      'b.md#không-có',
      'b.md#trong-code',
      '#không-có',
      'img/anh.png',
      'B.md',
      'c.md',
    ];
    writeFileSync(
      join(guide, 'a.md'),
      [
        '# Bắt đầu',
        '## Cài đặt → Dữ liệu',
        '## Team & nhân sự',
        '## Thư mục `Project2C-data\\` (bản exe)',
        '## Lặp',
        '## Lặp',
        // As GitHub shows them (review #1261): emphasis, a tag, an entity, a reference link, setext.
        '## Hello _world_',
        '## Press <kbd>Ctrl</kbd> now',
        '## Tom &amp; Jerry',
        '## Xem [mục hai][r] trước',
        'Cài đặt',
        '---',
        '[r]: b.md#mục-hai',
        ...links.map((link) => `[x](${link})`),
      ].join('\n'),
    );
    expect(brokenLinks(guide, root)).toEqual([
      'a.md: b.md#không-có',
      'a.md: b.md#trong-code',
      'a.md: #không-có',
      'a.md: img/anh.png',
      'a.md: B.md',
      'a.md: c.md',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Each image of the guide is in the table of README.md and in a chapter (spec Phase 6 §4.3, HD1).
test('orphanImages finds an image no chapter shows or the README does not list', () => {
  const root = mkdtempSync(join(tmpdir(), 'guide-'));
  try {
    mkdirSync(join(root, 'img'));
    for (const name of ['both.png', 'only-readme.png', 'only-chapter.png', 'none.png', 'x.txt']) {
      writeFileSync(join(root, 'img', name), '');
    }
    writeFileSync(
      join(root, 'README.md'),
      '| Màn | Ảnh |\n|---|---|\n| A | [both](img/both.png), [r](img/only-readme.png) |\n',
    );
    writeFileSync(
      join(root, '01-a.md'),
      // In code, a link shows nothing; a link to the README's own anchor is no image.
      '![A](img/both.png)\n`![B](img/none.png)`\n[c](<img/only-chapter.png> "c")\n[r](README.md#a)\n',
    );
    expect(orphanImages(root)).toEqual([
      'img/none.png: in no chapter',
      'img/none.png: not in README.md',
      'img/only-chapter.png: not in README.md',
      'img/only-readme.png: in no chapter',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('headingIds takes each heading in order, ATX or setext, from the text GitHub shows', () => {
  const text = [
    '## Hello _world_',
    '## my_var và `__init__` &lt;b&gt;',
    'Cài đặt',
    '---',
    '## Cài đặt',
    'Báo **cáo**',
    '===',
    '- Không phải tiêu đề',
    '---',
    '**Lưu ý**',
    '---',
    '',
    '---',
  ].join('\n');
  expect([...headingIds(text)]).toEqual([
    'hello-world',
    'my_var-và-__init__-b',
    'cài-đặt',
    'cài-đặt-1',
    'báo-cáo',
    'lưu-ý',
  ]);
});

// One form a line (two notes of review #1280): the id GitHub gives it, or none where GitHub
// makes no heading of it.
test('headingIds reads each form as GitHub does', () => {
  const forms: [string, string[]][] = [
    ['## Lệnh [`pnpm verify`](x.md) chạy gì', ['lệnh-pnpm-verify-chạy-gì']],
    [
      '## Xem <https://example.com/a_b> hay <ho.tro@example.com>',
      ['xem-httpsexamplecoma_b-hay-hotroexamplecom'],
    ],
    // Past U+10FFFF, U+FFFD (CommonMark); with 8 digits, no entity.
    ['## Ký tự &#1114112; lạ\n## Số &#12345678; dài', ['ký-tự--lạ', 'số-12345678-dài']],
    ['## file__name__v2', ['file__name__v2']],
    ['## Mục một\r\n## Mục hai\r\n', ['mục-một', 'mục-hai']],
    ['<!-- ghi chú -->\n---', []],
    ['***\n---', []],
    ['- mục\nnối tiếp\n---', []],
    ['---\ntitle: x\n---\n# Tiêu đề', ['tiêu-đề']],
    ['Dòng một\nDòng hai\n===', []],
    ['## Lỗi &constructor; lạ', ['lỗi-constructor-lạ']],
  ];
  for (const [markdown, ids] of forms) {
    expect([...headingIds(markdown)], markdown).toEqual(ids);
  }
});
