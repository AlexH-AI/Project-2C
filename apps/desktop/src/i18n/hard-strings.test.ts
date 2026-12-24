/**
 * ADR-0018 §9, G-10: no Vietnamese written into the code, outside the words of `vi.ts` and the
 * tables that hold both languages. Every string, template and JSX text of the source (tests and
 * their helpers left out) of the app, `ui`, `domain` and `db` is read with the parser of
 * TypeScript; one with a Vietnamese letter outside the paths below fails, with its path and line.
 * `packages/ai` stays out: its prompts, block lists, reasons and Mock are written in both languages,
 * by that of the call (design A8, `phase-6-ai-tieng-anh.md`).
 */
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../../', import.meta.url);
const SOURCES = ['apps/desktop/src', 'packages/ui/src', 'packages/domain/src', 'packages/db/src'];

/** Where Vietnamese is written on purpose, by path from the root (a folder ends in `/`). */
const ALLOWED: Readonly<Record<string, string>> = {
  'apps/desktop/src/i18n/vi.ts': 'the words of the interface (ADR-0018 §9)',
  'apps/desktop/src/i18n/en.ts': '"VNĐ", the name of the currency in both languages (ADR-0018 §2)',
  'packages/db/src/seed-data.ts': 'the Vietnamese sample set: data, not words of the app (§9)',
  'packages/domain/src/money.ts': 'the units and sign of VND: words of formatting (§9)',
  'packages/domain/src/kyc-catalog.ts':
    'the words of KYC in both languages (G-10); KYC_INSUFFICIENT_MESSAGE, the exact sentence of ADR-0008 Q9; the app shows kyc.gateHelp (G-14b)',
  'packages/domain/src/golden/': 'golden fixtures: data the Owner approved (G2)',
};

/** A letter of the Vietnamese alphabet with a mark, or a mark NFC leaves apart, as e2e reads it. */
const VIETNAMESE = /[ăâêôơưđàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/iu;
const MARK = /[\u0300-\u0303\u0306\u0309\u031b\u0323]/u;

/** The lines of a `.ts` / `.tsx` file where a string, a template or JSX text is in Vietnamese. */
function vietnameseLines(name: string, text: string): number[] {
  const kind = name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, kind);
  const lines: number[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) &&
      (VIETNAMESE.test(node.text) || MARK.test(node.text))
    ) {
      // JSX text starts at the end of the tag before it: the line is that of its first letter.
      const start = node.getStart(source) + Math.max(0, node.getText(source).search(/\S/));
      lines.push(source.getLineAndCharacterOfPosition(start).line + 1);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lines;
}

/** The source files, by path from the root, with their text. */
const sources = SOURCES.flatMap((folder) =>
  readdirSync(new URL(`${folder}/`, ROOT), { recursive: true, encoding: 'utf8' })
    .map((file) => `${folder}/${file.replaceAll('\\', '/')}`)
    .filter(
      (path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$|\.d\.ts$|\/test-support\.ts$/.test(path),
    )
    .map((path) => ({
      path,
      lines: vietnameseLines(path, readFileSync(new URL(path, ROOT), 'utf8')),
    })),
);

const allowedBy = (path: string) =>
  Object.keys(ALLOWED).find((allowed) =>
    allowed.endsWith('/') ? path.startsWith(allowed) : path === allowed,
  );

describe('Vietnamese written in the code', () => {
  it('is found in a string, a template, an attribute and JSX text, not in a comment', () => {
    const text = [
      "const a = 'Xin chào';",
      'const b = `Cập nhật ${a}`;',
      '// Ghi chú',
      'const c = <p title="Tiêu đề" />;',
      'const d = <p>',
      '  Lưu</p>;',
      "const e = ['Save', `x${'đ'}`, 'Ho so'];",
      // A mark typed apart (NFD).
      "const f = 'Ho\u0302';",
    ].join('\n');
    expect(vietnameseLines('x.tsx', text)).toEqual([1, 2, 4, 6, 7, 8]);
  });

  it('is nowhere but in the allowed paths: words of the interface go in vi.ts, with en.ts', () => {
    const found = sources.flatMap(({ path, lines }) =>
      allowedBy(path) ? [] : lines.map((line) => `${path}:${line}`),
    );
    expect(found).toEqual([]);
  });

  it('is allowed in a file by its whole path, in a folder by what starts with it', () => {
    expect(allowedBy('packages/domain/src/money.ts')).toBe('packages/domain/src/money.ts');
    expect(allowedBy('packages/domain/src/money.tsx')).toBeUndefined();
    expect(allowedBy('apps/desktop/src/i18n/vi.ts.bak')).toBeUndefined();
    expect(allowedBy('packages/domain/src/golden/kyc.fixture.ts')).toBe(
      'packages/domain/src/golden/',
    );
  });

  it('is in every allowed path still, so the list allows nothing more than it must', () => {
    const used = Object.keys(ALLOWED).filter((allowed) =>
      sources.some(({ path, lines }) => allowedBy(path) === allowed && lines.length > 0),
    );
    expect(used).toEqual(Object.keys(ALLOWED));
  });
});
