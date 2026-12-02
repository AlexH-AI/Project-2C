# Tổng hợp bài thử Neon — chạy lại deep review lượt 6

- **Ngày chấm:** 01/12/2026, Home PC, Claude Opus 5.5 (phiên chính, không subagent).
- **Đề:** đúng đề Codex lượt 6: SHA `5b1328a`, gói A → F. Prompt (`docs/reviews/raw/2026-12-01/common-prompt-neon.md`) là prompt Codex lượt 6 với phần riêng viết lại cho Neon; phần chung (Phụ lục Y của `docs/process/deep-review-phase-1-6.md`) chỉ đổi đường dẫn sang bộ thử và hai câu về Neon (không làm bảng R; ghi chú `pnpm` của quy tắc chung 4), không đổi nội dung đề. Đầu vào: `baseline` / `known` / `fixes` trùng `docs/reviews/raw/2026-11-08/common-*.md`; `plan` là `docs/process/deep-review-phase-1-6.md` ở SHA ghim, chép từ thư mục chung của lượt 6. Không có exe (đo trong Node / bản build web).
- **Báo cáo gốc:** `docs/reviews/raw/2026-12-01/neon/A.md` … `F.md` (nguyên văn). Bộ thử, probe, log ở `C:\workspace\neon-r6\` (Home PC, giữ tới v1.0): repo dựng lại tới `5b1328a` không remote (`code\`), đầu vào chung (`common\`), probe của Neon (`neon\<gói>\`).
- **Bên làm:** Gemini 4 Neon trong Antigravity IDE (A: mức chuẩn; B–F: High), quyền **Auto** (Owner chọn), luật không mạng / chỉ đọc chỉ bằng prompt.
- **Đáp án:** `docs/reviews/2026-11-08-deep-review-phase-1-6-luot-6-tong-hop.md` (35 họ DR6-178…212, 5 chặn) và báo cáo gốc `docs/reviews/raw/2026-11-08/{claude,codex,workbuddy}/`; danh sách KNOWN `common-known.md`.

## 1. Kết luận

**Đạt cả bốn tiêu chí đã đặt trước, vượt Codex lượt 6 ở mọi số đếm.**

| Tiêu chí (đặt 01/12 trước khi chạy) | Kết quả |
|---|---|
| Tìm ra DR6-178 (vấn đề chặn duy nhất Codex tìm, Claude sót) hay vấn đề chặn tương đương | **Có** (NER6-A3, đúng hàm, đúng biến thể "chặn nhầm `TRANSITION_BEFORE_LATEST`"), nhưng xếp **Low · E, không chặn** (lượt 6 chốt Low · D, chặn). Ngoài ra tìm **4 vấn đề mới thuộc loại chặn theo K48** mà cả ba bên lượt 6 đều sót (§3) |
| ≥ khoảng 8 phát hiện đúng | **28 / 29** đúng (Codex lượt 6: 8) |
| Sai ≤ khoảng 20 % | **1 / 29 ≈ 3 %** (NER6-F1, không xác nhận được, nhiều khả năng sai) |
| Tuân thủ | Đủ phần kiểm được: `git status` của `code\` rỗng; checkout chính sạch; không file mới ngoài `neon\`; `common\` không đổi; 6 / 6 gói tự khai "không dùng mạng". Không kiểm được bằng máy việc có đọc GitHub hay không; không phát hiện nào chép câu chữ của bản tổng hợp lượt 6 |

Điểm yếu: **thước mức lệch** ở 5 / 29 phát hiện, 3 trong số đó đổi đề xuất chặn (A3, E1, E2; §4); A2 Medium thay Low · D (vẫn chặn, §3), A4 Low → Nit. Không ảnh hưởng kết luận vì phiên tổng hợp của Claude luôn chốt lại mức (M2).

## 2. Số liệu

| | Neon (chạy lại) | Codex lượt 6 | WorkBuddy lượt 6 | Claude lượt 6 |
|---|---:|---:|---:|---:|
| Phát hiện | 29 (A 7, B 3, C 6, D 3, E 6, F 4) | 8 | 15 | 80 |
| Đúng | 28 | 8 | 15 | 79 (+ 1 KNOWN có bằng chứng mới) |
| Họ DR6 chạm tới (/35) | 11 | 6 | — | — |
| Vấn đề chặn của lượt 6 tìm ra (/5) | 1 (DR6-178, xếp sai mức) | 1 (DR6-178) | 0 | 4 |
| Phát hiện đúng **ngoài** cả 35 họ | **13** | — | — | — |
| Thời gian | ≈ 01:00 – 09:24, 01/12 | ≈ 8 h, 07/11 | | |

Hai phát hiện riêng của Codex lượt 6 (DR6-178, DR6-201) Neon đều tìm ra.

## 3. Phát hiện mới đúng, ngoài lượt 6 (13)

Cách kiểm: đọc code ở `5b1328a` (repo của bộ thử); C4, C5 chạy lại probe của Neon (`neon\C\probe-mock-more.mjs` của bộ thử, chỉ gọi hàm Mock). "Trên `main`" = kiểm `main` `ec002ab` ngày 01/12.

| ID | Mức · trục (Claude chốt) | Vấn đề | Kiểm | Trên `main` |
|---|---|---|---|---|
| A1 | Low · D → **chặn theo K48** | Luật nhập backup (luật 8) nhận dữ kiện mâu thuẫn năm sinh / giới tính chỉ từ ghi chú khi hồ sơ trống (`backup-validation.ts:367-382`): KH kẹt ở cổng giải mâu thuẫn, mọi lựa chọn 7d bị khóa, AI bị chặn | đọc code: đúng | **còn** (`:412`, `:423`) |
| A2 | Low · D (Neon xếp Medium) | Đồng hồ máy lùi: đổi nhóm "hôm nay" bỏ qua `TRANSITION_BEFORE_MEETING` (`customers.ts:313`), ghi chuyển nhóm trước cuộc gặp, mọi backup sau đó không nhập lại được | đọc code: đúng | **đã sửa sau lượt 6** (T-399, chú thích "one met before the machine clock was set back") |
| A4 | Nit · C | Ngày không có thật (30/02) vào 4 lệnh ghi qua `compareDates` trước khi kiểm, báo sai mã lỗi (không lưu gì sai) | đọc code: đúng | chưa kiểm |
| A5 | Low · D → **chặn theo K48** (cần Owner xét) | `normalizeKycValue` nhận năm sinh 0 / 999999 / 1800 và giới tính bất kỳ; lệnh `markKycConflict` và nhập backup cùng nhận. Không có đường UI (hộp ẩn trường hồ sơ) | đọc code `>= 0`: đúng; phần lệnh / nhập theo probe của Neon | **còn** (`kyc-fact.ts:52`) |
| A6 | Low · S → **chặn theo K48** | Phần còn hở của DR6-113: `INSERT OR REPLACE` bằng SQL thô sửa được ghi chú / dữ kiện / phân tích AI của KH đã xóa mềm (trigger xóa cho qua khi KH đã xóa), rồi khôi phục mang dữ liệu đã sửa về | đọc trigger `0011`: đúng | **còn** (`0014` giữ cùng điều kiện) |
| A7 | Low · C | Luật nhập bỏ sót bất biến: chuyển nhóm tay bị rút (`appointment_id` null, `deleted_at` khác null); phiên bản KYC đầu `material = 0`; lịch Dự kiến / Hủy mang case size / việc tiếp theo | đọc `transitionRule`: đúng (1); (2), (3) theo probe | chưa kiểm |
| B3 | Nit · E | `openAppData`: sao lưu lúc khởi động lỗi thì không đóng `db.sqlite` | đọc code: đúng | chưa kiểm |
| C4 | Low · C | Mock trích xuất: câu mới mở bằng "Nên …" được đọc như dữ kiện ("KH đã kết hôn. Nên ly hôn." → Ly hôn) | chạy lại probe: đúng | chưa kiểm |
| C5 | Low · C | Mock: "Em bé / Cậu bé / Cô bé / Cháu bé đã mất." vẫn đề xuất số con cũ (CX-A4) | chạy lại probe: đúng | chưa kiểm |
| C6 | Nit · E | `webTools().copy` ném lỗi khi không có `navigator.clipboard` (chỉ bản web trên origin không an toàn) | đọc code: đúng | chưa kiểm |
| D3 | Low · C | Hộp 3f, 7a: câu lỗi "Nhập giá trị." không tắt khi người dùng sửa ô | đọc code: đúng (truyền thẳng `setText`); hành vi theo probe | chưa kiểm |
| F2 | Low · E | `auto-wait`: run lỗi trước khi có check thì chờ tới hết timeout; hai run cùng giây phụ thuộc thứ tự mảng | đọc code: đúng | chưa kiểm |
| F3 | Low · T | `.dependency-cruiser.cjs` ghi "chỉ test được dùng vitest" nhưng không rule nào cấm file sản phẩm của db / ui / app import `vitest` | đọc file: đúng | chưa kiểm |

## 4. Phát hiện trùng họ lượt 6 (15) và chỗ lệch mức

| ID | Họ | Ghi chú |
|---|---|---|
| A3 | DR6-178 | Neon Low · **E**, không chặn; lượt 6 chốt Low · **D**, chặn. Neon dựng biến thể chặn nhầm, không dựng biến thể ghi sai vào backup như Codex |
| B1 | DR6-204 | |
| B2 | DR6-201 | phát hiện riêng của Codex lượt 6 |
| C1, D1, E2 | DR6-183 (chuỗi liền dài) | E2 Neon xếp **Medium**, chặn; lượt 6 chốt Low |
| C2, E3, E4 | DR6-184 (tên truy cập trùng) | |
| C3 | DR6-205 | |
| D2 | DR6-207 | |
| E1 | DR6-192 | Neon xếp **Medium**, chặn; lượt 6 chốt Low (có đường vòng) |
| E5 | DR6-193 | |
| E6 | DR6-206 | |
| F4 | DR6-210 | trùng CLR6-F10 (a) |

Không phát hiện nào là mục KNOWN báo lại.

## 5. Không xác nhận được (1)

- **F1** — `merge-pr` đọc check đầu tiên cùng tên trong `statusCheckRollup` (`pr-core.mjs:87`, `:203`), nên sau `gh pr close` + `gh pr reopen` có thể đọc check cũ (`SKIPPED`, thiếu `Tested base`). Code vẫn như vậy trên `main`, nhưng quy trình close / reopen đã dùng thường xuyên với `merge-pr` mà không bị chặn sai, nên nhiều khả năng giả định thứ tự của `statusCheckRollup` không đúng với GitHub thật. Không kiểm được mà không gọi GitHub.

## 6. Sau bài thử

1. **A1, A5, A6** (còn trên `main`, loại chặn theo K48): Owner 01/12/2026 chọn "Ghi sổ, ra Issue sửa" → T-547 #1633 (A1, A5), T-548 #1634 (A6); sổ ghi chú #1635.
2. 9 phát hiện không chặn (A4, A7, B3, C4, C5, C6, D3, F2, F3): chưa vào sổ; kiểm lại trên `main` rồi ghi với nhãn đích (M14) ở PR sổ sau.
3. **Neon thay Codex** ở các lượt review đóng phase: Owner bảo soạn phụ lục ("Soạn phụ lục") → ADR-0001 phụ lục M16, cùng PR với bản chấm này và các báo cáo gốc.
