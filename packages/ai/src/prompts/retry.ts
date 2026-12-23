/**
 * The retry message (prompts G5 §5, Owner 07/10/2026), the same for the three modes: the 4th
 * message, after the wrong answer, with one validator issue a line. Word for word from
 * `docs/design/phase-5-prompts.md`; changing a word goes through G5. When it is sent: `attempts.ts`.
 */
import type { Language } from '@p2c/domain';
import type { ValidationIssue } from '../validator';

export const RETRY_TEMPLATE = `Kết quả vừa rồi chưa đạt kiểm tra tự động với các lỗi sau:
{issues}
Hãy trả lại toàn bộ kết quả dưới dạng đúng một khối JSON theo định dạng đã yêu cầu, sửa hết các lỗi trên và vẫn tuân thủ mọi quy tắc bắt buộc. Không thêm lời giải thích.`;

/** The message in the language of the call; the English one word for word from the English G5 §2.6. */
export const RETRY_TEMPLATES = {
  vi: RETRY_TEMPLATE,
  en: `The last result did not pass the automatic check, with these issues:
{issues}
Return the whole result again as exactly one JSON block in the required format, fix every issue above and still follow all the mandatory rules. Do not add any explanation.`,
} as const satisfies Record<Language, string>;

/**
 * The message for `issues`, Vietnamese when no language is given. A line of an issue is worded in
 * Vietnamese in both languages until A8c (T-674).
 */
export function retryMessage(
  issues: readonly ValidationIssue[],
  language: Language = 'vi',
): string {
  const lines = issues.map(({ code, path, detail }) => `- ${code} tại ${path}: ${detail}`);
  // A function, so a `$` in a detail is not read as a replacement pattern.
  return RETRY_TEMPLATES[language].replace('{issues}', () => lines.join('\n'));
}
