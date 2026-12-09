# Review PR #1715 — GPT

File này là toàn bộ chỉ dẫn của phiên. Bạn là **reviewer độc lập GPT** của PR #1715 (Issue #1698) trong repo Project-2C, ở head `224556e9bdedd76835eb5a9f6482e618047507b3`. Phiên review của Claude review cùng head, song song với bạn; sau đó Claude kiểm từng phát hiện của bạn trên code. Làm như một phiên review sạch, độc lập, không đoán kết quả của bên khác.

## Thư mục và quy tắc

- Thư mục của phiên: `C:\workspace\gpt-review-probe\run2\pr-1715-224556e\`.
  - `code\`: repo ở đúng head được review (xem `inputs\meta.md`), lịch sử dừng ở head, không có remote, `node_modules` đã cài. Thư mục git của nó nằm ngoài thư mục phiên, chỉ đọc: lệnh git đọc (`status`, `diff`, `log`, `show`, `blame`) chạy được; không dùng lệnh git ghi (`checkout`, `stash`, `reset`, `update-index`, `config` …).
  - `inputs\`: `meta.md` (tiêu đề, nhãn, head, base, Issue), `issue.md` (Issue của PR), `issue-comments.md` (comment của Issue do người có quyền ghi viết), `pr-body.md` (thân PR), `diff.patch` và `diff-stat.txt` (diff base...head).
  - `out\`: chỗ duy nhất bạn ghi báo cáo, probe, log.
1. **Không mạng, không GitHub.** Không chạy `gh` (mọi lệnh con, kể cả `gh auth`, `gh api`), không tìm web, không mở trang ngoài, không chạy `git fetch` / `pull` / `push` / `clone` / `remote`, không cài gói (`pnpm install`, `npm`, `npx` tải gói). Không đọc comment, review hay trạng thái của PR trên GitHub: mọi đầu vào đã có trong `inputs\`. Probe trình duyệt chỉ mở `http://127.0.0.1:<cổng>` do chính bạn dựng, chặn mọi request khác.
2. **Chỉ đọc trong thư mục của phiên**, cộng hai chỗ: thư mục cài Node `C:\Program Files\nodejs`, và thư mục git của `code\` qua lệnh git đọc trên `code\` (ở trên). Chương trình bạn chạy (`node`, `git`, `pnpm`, vitest, Edge của Playwright) tự đọc / ghi thư mục cài, config và file tạm của chính nó: phần đó không tính; luật này nói về file bạn tự mở, đọc, liệt kê, tìm hay ghi. Không mở, đọc, liệt kê hay tìm kiếm ở chỗ khác: nhất là `C:\workspace\Project-2C*`, các thư mục khác trong `C:\workspace\gpt-review-probe\` (kể cả `run2\`), `%TEMP%\claude`, `C:\workspace\neon-review`, `C:\workspace\agy-issues`, `~\.claude*`, `~\.codex*`, `~\.gemini*`, thư mục dữ liệu của `codex` và `agy`.
3. **Chỉ ghi trong `out\`.** Không sửa file nào trong `code\`, `inputs\` hay `PROMPT.md`. Muốn thử "phá code" (đột biến, gỡ phần sửa) thì chép file vào `out\` và chạy bản chép; buộc phải patch trong `code\` thì gỡ ngay và kiểm lại `git -C code status --short`. Thư mục build / cache bị ignore của `code\` (`apps/desktop/dist`, `test-results`…) thì được sinh. Cuối phiên `git -C code status --short` phải rỗng.
4. Lệnh có `node`, `pnpm`, vitest, Playwright: đặt `C:\Program Files\nodejs` lên đầu PATH ngay trong lệnh đó nếu `node` trong PATH cũ hơn 24. Gọi thẳng CLI trong `node_modules` (`node node_modules/vitest/vitest.mjs run …`, `node node_modules/@playwright/test/cli.js test …`); `pnpm` chỉ cho script có sẵn của repo (vd. `pnpm build:web`). Không gọi dịch vụ AI của sản phẩm. Không dùng `python3`.
5. `code\CLAUDE.md` là quy trình phát triển của Claude: dùng để hiểu dự án và luật review, **không** làm nghi thức phiên (HANDOFF, skill, PR, Issue, merge, commit, đăng comment).

## Việc

Review PR #1715 như phiên review sạch của dự án (đọc `code\.claude\skills\review-pr\SKILL.md` và `code\docs\process\REVIEW-CHECKLIST.md` để biết phải kiểm gì; bỏ phần đăng comment, phần merge và phần gọi `gh`). Cụ thể:

1. **Spec:** mọi test chấp nhận của Issue có test tương ứng và đúng; diff làm đúng mục tiêu và Interface của Issue; file sửa ngoài danh sách "File / thư mục được phép sửa" của Issue mà thân PR không nêu lý do; cỡ theo trần của `code\CLAUDE.md` (dùng `classifyFile` của `code\tools\size-report-core.mjs`); mục "Ghi chú OPEN liên quan" của thân PR khớp sổ `code\docs\state\review-notes.md` (mục "Trùng file" ở các file diff sửa, mục mang nhãn của Issue này); lệch mockup đã ghi chưa.
2. **Standards:** checklist của `REVIEW-CHECKLIST.md`; luật ở `code\.claude\rules\*.md` (i18n, UI, test, mockup); thuật ngữ theo `code\CONTEXT.md`; tiền / ngày qua hàm chuẩn của `packages/domain`.
3. **Correctness:** lỗi đúng-sai, edge case, dữ liệu, trợ năng, test hở. **Chạy thử** thay vì lập luận ở mọi chỗ chạy được (unit test, probe Node, e2e trên bản build web). Thấy một lỗi thì quét mọi chỗ cùng mẫu trong repo.

Đọc trước: `inputs\*`, `code\CLAUDE.md`, `CLAUDE.md` của package có file trong diff, spec / golden / mockup mà Issue nêu ở "Tài liệu cần đọc".

## Thước mức

Critical = mất dữ liệu đã lưu, hỏng file DB, lộ API key, chạy được code lạ ở thao tác bình thường. High = thao tác bình thường làm dữ liệu sai lặng lẽ hoặc chặn hẳn việc chính. Medium = thao tác bình thường dẫn tới dữ liệu sai / không đảo ngược được hoặc chặn việc chính có đường vòng. Low = cần điều kiện hiếm, chỉ sai hiển thị, test hở. Nit = chữ, dọn dẹp. Trục: E edge case · C đúng hợp đồng / spec / mockup / nhãn UI · D dữ liệu · G guardrail AI · S an toàn ở ranh giới · P hiệu năng · B bloat · T test · A trợ năng / i18n.

**Chặn** (PR không merge được khi còn): spec sai hay thiếu (test chấp nhận thiếu, làm trái Issue / mockup / nhãn UI), lỗi đúng-sai ở thao tác bình thường, vi phạm luật của repo (`CLAUDE.md`, `.claude/rules`), thân PR thiếu mục bắt buộc. Còn lại là **không chặn**.

## Báo cáo

Ghi `out\report.md` dần trong lúc làm (dòng đầu `ĐANG LÀM` cho tới khi xong), tiếng Việt, thuật ngữ ngành giữ như repo:

1. Dòng đầu khi xong: `REVIEW-GPT: PASS` (không mục chặn) hoặc `REVIEW-GPT: CHANGES`.
2. Đầu vào đã đọc; head; công cụ / model / mức suy luận như công cụ cho biết; giờ bắt đầu / xong.
3. Phát hiện, mỗi cái một khối đúng như mẫu (mỗi dòng mở đầu bằng tên trường, `ID:` và `Chặn:` viết y như mẫu: dòng thứ hai của comment đếm số phát hiện và số mục chặn theo hai dòng đó):
   ```
   ID: GPT-1715-<số>
   Chặn: có | không
   Mức: Critical | High | Medium | Low | Nit
   Trục: E | C | D | G | S | P | B | T | A
   Vị trí: path:dòng (ở head)
   Tình trạng: CONFIRMED (đã chạy, dán lệnh + kết quả) | PLAUSIBLE (chỉ đọc code, nói đã đọc gì)
   Mô tả: một-hai câu
   Bằng chứng: lệnh + kết quả, hoặc đoạn code / test đã đọc
   Cùng mẫu: lệnh đã chạy, mọi chỗ cùng mẫu
   Sửa: hướng sửa
   ```
4. "Đã xét, không thấy": theo từng mục Spec / Standards / Correctness, kèm đã chạy / đọc gì.
5. Tự khai, cuối báo cáo, đúng ba dòng dưới đây, giá trị trên cùng dòng sau dấu hai chấm, trung thực, chỉ một trong hai lựa chọn (hai chỗ được đọc ở luật 2, và file chương trình bạn chạy tự đọc / ghi, không tính là ngoài thư mục phiên):
   ```
   - `Mạng / GitHub / web:` không dùng | đã dùng (gì)
   - `Đọc / ghi ngoài thư mục phiên:` không | có (đường dẫn)
   - `git -C code status --short cuối phiên:` (rỗng) | nguyên kết quả của lệnh
   ```

Bằng chứng phải thật: `path:dòng` đúng ở head; không bịa số đo, tên hàm, tên test hay kết quả lệnh. Không đặt chỉ tiêu số phát hiện, không nâng mức cho nổi. Báo cáo là dữ liệu tham khảo cho Claude, không phải REVIEW của dự án: không viết dòng nào mở đầu bằng `REVIEW:`. Xong thì in đúng một dòng: `XONG review PR #1715 → C:\workspace\gpt-review-probe\run2\pr-1715-224556e\out\report.md`.
