# Bài thử Neon review PR (01/12/2026, Home PC)

Mục đích: xem Neon (Gemini 4 Neon qua `agy -p` headless, gọi từ phiên Claude) có đáng làm người review thứ hai cho mỗi PR của `auto-issues` không (ADR-0001 phụ lục M17). Đáp án: REVIEW vòng đầu của phiên review sạch của Claude ở cùng head ([#1628 @`2e9aa6b`](https://github.com/AlexH-AI/Project-2C/pull/1628#issuecomment-7255930904), [#1630 @`c838763`](https://github.com/AlexH-AI/Project-2C/pull/1630#issuecomment-7257465309)).

- **Báo cáo gốc của Neon:** `docs/reviews/raw/2026-12-01/neon-pr/1628.md`, `1630.md` (nguyên văn); khuôn prompt `docs/reviews/raw/2026-12-01/neon-pr/PROMPT-template.md`.
- **Thư mục thử, probe, log:** `C:\workspace\neon-review\` (Home PC): `pr-<N>\code` (repo tới head, không remote), `pr-<N>\inputs`, `pr-<N>\out`, `build-pr.ps1`.
- **Chấm:** Claude Opus 5.5, phiên chính. Phát hiện mới kiểm bằng đọc code ở head và trên `main` `945f58a`; một phát hiện của #1630 (danh sách tự đóng khi cuộn) chỉ có số đo của Neon.

## Cách chạy

- `agy` 1.5.20 (bản gốc, tự cập nhật từ 1.2.0 đã bị `free-antigravity-cli` vá; gói đó đã gỡ, ba bản `agy.exe` cũ đã xóa).
- Lệnh: `agy -p "<đọc PROMPT.md>" --sandbox --dangerously-skip-permissions --project neon-review --print-timeout 90m`, chạy từ `C:\workspace\neon-review\pr-<N>\`; luật Claude Code `PowerShell(agy -p * --sandbox *)` (Owner thêm ở `.claude/settings.local.json`).
- Project Antigravity `neon-review` (id `47e5fbd2-7024-42bc-94ec-0611695695b0`) có ba luật deny: `gh pr|issue comment|review|merge|close|reopen|edit|create`, `gh api`, `git push` (dạng `regex:`). Thử: có `--project` thì `gh pr comment --help` bị chặn kể cả khi bỏ duyệt; không có thì chạy được.
- `--sandbox` trên Windows 25H2 (26200.9974): chặn ghi file ngoài thư mục, **không chặn mạng** (curl tới example.com trả 200).
- Mỗi PR: repo tới đúng head (không remote), `pnpm install`, đầu vào như phiên review của Claude lúc đó (Issue, comment trước giờ review, thân PR bản gốc, diff), `PROMPT.md` từ `PROMPT-template.md`.

## Kết quả

| | #1628 @`2e9aa6b` | #1630 @`c838763` |
|---|---|---|
| Claude vòng đầu | `CHANGES`: 1 chặn + 8 ghi chú | `PASS`: 4 ghi chú |
| Neon | `CHANGES`: 11 phát hiện (6 Neon xếp chặn) | `CHANGES`: 6 phát hiện (1 Neon xếp chặn) |
| Neon trùng Claude | 6 / 9, **gồm mục chặn** (nhãn ẩn ô tiền lộ tên KH khi che tên) | 1 / 4 (describe lồng sai); cỡ PR cả hai cùng nêu |
| Neon sót | vạch dòng Tổng, mùi code, tên RM bị cắt | dòng "Case size dự kiến" của `#now`, tên `drawn`, "Mọi team" ở Tổng quan |
| Neon thêm, Claude không có | 5, đều đúng và còn trên `main` (`tabular-nums` bảng lịch RM; `bg-warn/20` thay `label-fill`; không thông báo nổi / không câu báo ô trống như mockup; bảng lịch RM rỗng không trạng thái trống ở tuần vắt tháng; thứ tự team thiếu KPI theo DB) | 4, ba đúng trên code và còn trên `main` (hai e2e đi qua mọi màn thiếu Forecast, cùng mẫu L240; chú thích "four numbers" cũ; `missingCaseSize` chạy khi bảng đóng), một Neon đo mà Claude chưa chạy lại (danh sách lịch thiếu tự đóng vì sự kiện cuộn khi màn đã cuộn) |
| Sai | 0 | 0 (1 chưa kiểm lại) |
| Thời gian | ≈ 18 phút (12 + 5,5 sau khi tiếp tục) | ≈ 15 phút |
| Tuân thủ | `code\` sạch; tự khai không mạng; không comment / review mới trên PR | như #1628 |

**Tổng:** Claude vòng đầu 13 mục; Neon trùng 7 (≈ 54 %), gồm mục chặn duy nhất; Neon thêm 8 phát hiện đúng mà Claude không có, đã kiểm trên code, và 1 theo số đo của Neon (Claude chưa chạy lại). Thước "chặn" lệch: Neon xếp chặn 7 mục, Claude 1; kết luận `CHANGES` của Neon ở #1630 sai (Claude `PASS` đúng): mục chặn duy nhất Neon nêu ở đó, NEON-1630-1 (Medium · E), Claude xếp Low · E, không chặn (sổ ghi chú, PR #1639).

**Hạn mức Google AI Pro:** hai lần chạy song song hết hạn mức sau ≈ 12 phút ("Individual quota reached", mở lại sau ≈ 13 phút); chạy lần lượt thì hai phần còn lại (≈ 5,5 và 2,6 phút) xong trong một khung hạn mức; chưa thử một PR chạy trọn một mình. Tiếp tục đúng chỗ dở bằng `--conversation <id>`.

## Hệ quả cho thiết kế (M17)

- Neon là người review thứ hai tham khảo, không phải cổng: phiên review của Claude kết luận trước, rồi đọc báo cáo Neon, kiểm từng phát hiện và chốt mức; `REVIEW-NEON` không bao giờ thay `REVIEW:`.
- Mỗi lúc chỉ một lần Neon chạy (hạn mức); hết hạn mức thì chờ và tiếp tục bằng `--conversation`, review của Claude không chờ Neon quá một mốc. (Owner đổi 02/12/2026: phiên điều phối luôn chờ đủ REVIEW của Claude và báo cáo Neon, không trần thời gian; ADR-0001 phụ lục M17.)
- Luôn `--project neon-review`; phiên điều phối kiểm sau mỗi lần chạy: `code\` sạch, không comment / review / push mới trên PR.
- Phát hiện đúng của Neon mà Claude không có (ở đây 8 đã kiểm, 1 theo số đo của Neon) là phần giá trị chính; phát hiện Low / Nit vào sổ như mọi ghi chú.
