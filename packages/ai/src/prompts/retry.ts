/**
 * The retry message (prompts G5 §5, Owner 07/10/2026), the same for the three modes: the 4th
 * message, after the wrong answer, with one validator issue a line. By the language of the call,
 * word for word from `docs/design/phase-5-prompts.md` and the English G5 §2.6; changing a word goes
 * through G5. When it is sent: `attempts.ts`.
 */
import type { Language } from '@p2c/domain';
import type { ValidationIssue } from '../validator';

export const RETRY_TEMPLATES = {
  vi: `Kết quả vừa rồi chưa đạt kiểm tra tự động với các lỗi sau:
{issues}
Hãy trả lại toàn bộ kết quả dưới dạng đúng một khối JSON theo định dạng đã yêu cầu, sửa hết các lỗi trên và vẫn tuân thủ mọi quy tắc bắt buộc. Không thêm lời giải thích.`,
  en: `The last result did not pass the automatic check, with these issues:
{issues}
Return the whole result again as exactly one JSON block in the required format, fix every issue above and still follow all the mandatory rules. Do not add any explanation.`,
} as const satisfies Record<Language, string>;

/** Between the code of an issue and its path. */
const AT = { vi: 'tại', en: 'at' } as const satisfies Record<Language, string>;

/**
 * The message for `issues`, whose details are in `language` already; Vietnamese when left out,
 * until A8f.
 */
export function retryMessage(
  issues: readonly ValidationIssue[],
  language: Language = 'vi',
): string {
  const lines = issues.map(
    ({ code, path, detail }) => `- ${code} ${AT[language]} ${path}: ${detail}`,
  );
  // A function, so a `$` in a detail is not read as a replacement pattern.
  return RETRY_TEMPLATES[language].replace('{issues}', () => lines.join('\n'));
}
