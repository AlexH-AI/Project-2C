# Checklist review (Project-2C)

Review chạy trong **phiên Claude hay conversation Neon mới, context sạch** (ADR-0001 M19), không phải phiên đã làm task. Đầu vào duy nhất: Issue (spec + test chấp nhận) và diff của PR. Không đọc lịch sử phiên làm task.

Ghi kết quả thành comment trên PR: `REVIEW: PASS` hoặc `REVIEW: CHANGES` + danh sách mục, mỗi mục trỏ `file:line`.

Quy trình đầy đủ nằm ở skill `review-pr` (ADR-0017): xác định mức theo nhãn `risk:*`, rồi chạy 3 trục Spec / Standards / Correctness. Checklist này là **trục Standards** ở mọi mức. Owner chỉ cần gõ "review PR #N".

## 1. Đúng spec

- [ ] Mọi test chấp nhận trong Issue đều có test tương ứng và pass.
- [ ] Không làm ngoài phạm vi; chỉ sửa các file được phép trong Issue. File ngoài danh sách phải được PR liệt kê kèm lý do (P-2).
- [ ] Code sản phẩm ≤ ~400 dòng, tổng diff kể cả test ≤ ~800 dòng (không tính lockfile, migration SQL, snapshot, fixture / dữ liệu seed tĩnh sinh tự động — PR phải liệt kê).
- [ ] PR sửa phát hiện (Issue có mục "Ngân sách", T-386): thân PR có ba mục "Test đỏ khi gỡ phần sửa", "Quét cùng mẫu", "Cỡ so ngân sách", khớp diff; dòng sản phẩm và dòng test, mỗi loại, không vượt 1,5 lần ngân sách của Issue, trừ khi thân PR trích câu Owner đồng ý (skill `review-pr` §3.A).
- [ ] Nhãn đích của sổ ghi chú (ADR-0001 phụ lục M14, M23), kể cả ghi chú "chưa vào sổ" mà `notes-for` in: PR gộp mọi mục mang nhãn của Issue (`[T-… #<issue>]`), hoặc thân PR nêu nhãn đích mới cùng loại cho mục vượt cỡ / cần cổng; mục "Trùng file" mang nhãn `[khi sửa file]` đã sửa, hoặc để lại kèm lý do; mục mang nhãn việc khác ghi "để lại → <nhãn>".

## 2. Kiểm thử

- [ ] Có test cho nhánh lỗi / biên (ngày không hợp lệ, số âm, danh sách rỗng, năm giao thừa…).
- [ ] Test kiểm hành vi bên ngoài, không kiểm chi tiết cài đặt.
- [ ] Code `packages/domain` giữ coverage ≥ 95%.
- [ ] Golden examples (nếu liên quan) vẫn pass, không bị sửa để "cho xanh".

## 3. Kiến trúc

- [ ] Không vi phạm ranh giới module (`pnpm lint:deps` xanh); `domain` không import package khác.
- [ ] Tiền / ngày / chỉ số dùng hàm chuẩn của `domain`.
- [ ] Không thêm dependency ngoài ADR-0005 (nếu có → G4).

## 4. UI

- [ ] Không chuỗi UI cứng; mọi chuỗi qua i18n.
- [ ] Chỉ dùng component/tokens của `packages/ui`; không màu/khoảng cách tùy tiện.
- [ ] Số liệu `tabular-nums`; tương phản đạt WCAG AA.
- [ ] Chart ECharts: chuỗi từ DB (tên team, RM, KH…) trong `tooltip.formatter`, `label.formatter` hoặc chỗ khác ECharts render thành HTML phải escape bằng `echarts.format.encodeHTML`, hoặc chỉ dùng tooltip mặc định. Không tự ghép HTML từ dữ liệu — DB có thể đến từ file backup (F-18, review đóng Phase 3).

## 5. AI (khi chạm `packages/ai`)

- [ ] Output đi qua zod schema + validator; không đường tắt.
- [ ] Không có hành động nào do AI tự kích hoạt (gửi, đặt lịch…).
- [ ] Prompt thay đổi → tăng `prompt_version`; thay đổi guardrail → G5.

## 6. Vệ sinh

- [ ] Không bí mật, key, dữ liệu thật trong diff.
- [ ] Không code chết, `console.log` gỡ lỗi, TODO không có Issue.
- [ ] Commit message theo Conventional Commits.
- [ ] PR sửa file trong `.claude/skills/` (trừ skill 2C tự viết: `review-pr`, `auto-issues`) cập nhật bảng "Sửa cục bộ" trong `.claude/skills/README.md` (ADR-0012 phụ lục 03/10).
- [ ] Script (`.ps1`, shell): mọi lệnh native có tác dụng phụ đều kiểm exit code; không in "thành công" khi một bước trước đó có thể đã lỗi.
