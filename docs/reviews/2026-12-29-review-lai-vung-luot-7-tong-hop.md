# Review lại vùng sau đợt sửa lượt 7 — tổng hợp Claude và GPT

- **Issue:** #2129 (T-705). Kế hoạch: `docs/process/deep-review-luot-7.md` §9 bước 3. Tổng hợp lượt 7: `docs/reviews/2026-12-27-deep-review-luot-7-tong-hop.md`.
- **SHA đã review:** `14cec5e2`, diff từ `2bcf2737` ở `apps`, `packages`, `e2e`: chín PR của đợt sửa (#2134 … #2142) và hai PR sau đợt (#2145, #2148).
- **Báo cáo gốc:** `docs/reviews/raw/2026-12-29/claude/vung.md`, `docs/reviews/raw/2026-12-29/gpt/vung.md`. Probe ở `C:\workspace\dr7\claude\vung\` trên Home PC, giữ tới phát hành v1.0.
- **Cách kiểm:** phiên Claude của báo cáo gốc đọc báo cáo GPT sau khi báo cáo của mình đã xong, rồi chạy lại từng phát hiện được đề xuất chặn trên code thật.

## 1. Kết luận

**CHẶN — 1 vấn đề: CLR7-V1**, sửa ở #2150 (T-712). Vấn đề này có từ trước đợt sửa. Merge xong #2150 thì đủ điều kiện build bản nghiệm thu.

Hai bên cùng kết luận:

- Cả 11 PR đạt.
- Hai vùng Medium đạt: tạo khách hàng từ trang RM (DR6-213), đóng app (DR6-214, DR6-221).
- Các chuỗi qua nhiều PR đạt: đóng app khi đang nhập backup, nhập bị từ chối rồi đóng, bản backup vừa đổi số rồi thay dữ liệu lần nữa.
- ⌘Q trên Mac thật chưa ai thử, chờ NT-MAC-40.

## 2. Ba phát hiện được đề xuất chặn

| Phát hiện | Bên ghi | Chốt | Người dùng thật có gặp không |
|---|---|---|---|
| CLR7-V1: hết bộ nhớ lúc mở app, trang lỗi bảo chép backup đè lên file còn tốt | Low · D, chặn | **Low · D, chặn** → #2150 | Có đường tới, rất hiếm |
| GPR7-V1: hết bộ nhớ khi đọc JSON trong từng ô, backup tốt bị gọi là "File hỏng" | Low · D, chặn | **Nit, không chặn** | Không thấy đường nào trên Windows |
| GPR7-V2: đổi số bản backup ghi đè một file khác | Low · D, chặn (PLAUSIBLE) | **Nit, không chặn**; vào sổ | Chỉ khi có người tự đặt đúng một tên bất thường |

Hạ xuống Nit theo cùng luật với bản tổng hợp lượt 7 (§6): thao tác thật ở v1.0 không đi tới được. "Hiếm" thì vẫn là Low.

### CLR7-V1

- Trên exe thật, ép lần mở dữ liệu hết bộ nhớ bằng cờ của engine: trang bảo chép backup, làm theo thì mất phần nhập từ lần mở app trước, còn chỉ mở lại app thì đủ.
- **Hiếm hơn báo cáo gốc ghi.** Giới hạn bộ nhớ thật của tiến trình trang trên exe 28 lần: app mở được, hoặc trang trắng hay chết; chưa lần nào ra trang lỗi này. Trên Node, cùng engine V8: 5 trong 12 mức ra lỗi mà app bắt được.
- Vẫn giữ Low · D, vì khi trang hiện ra thì lời khuyên chắc chắn sai và làm mất dữ liệu.

### GPR7-V1

- Đúng trên code: `packages/db/src/backup-validation.ts:190`, `:627` và `packages/db/src/ai-analyses.ts:302` nuốt mọi lỗi của `JSON.parse`.
- GPT phải thay `JSON.parse` bằng bản giả mới gặp. Thử bộ nhớ thiếu thật khi nhập một file tốt: Node ở 28 mức heap, Node ở 12 mức giới hạn của Windows, Edge ở 12 mức heap. Nhập xong đủ, hoặc engine chết; không lần nào ra "File hỏng".
- Trùng NEON-2137-4 của PR #2137. Issue #2127 đã xét đúng ba chỗ này và ghi "để nguyên". WKWebView chưa thử.

### GPR7-V2

- Chạy đúng `apps/desktop/src-tauri/src/storage.rs` của `14cec5e2`: cả hai ca của GPT đều ghi đè file kia. Bản `2bcf2737` thì không, nên đây là hành vi mới của PR #2136.
- Cần có sẵn một file mang đúng số kế tiếp, đúng ngày giờ tới giây của bản được dùng lại, và viết hoa; hoặc mang số 18446744073709551615. App không bao giờ đặt tên như vậy. Tên do app đặt, bản chép "- Copy" hay "(2)", và tên viết hoa lệch một giây đều không bị ghi đè.

## 3. Phát hiện không chặn

Sáu phát hiện Low của Claude (CLR7-V2 … V7) và GPR7-V2 vào `docs/state/review-notes.md`, nhóm "Review lại vùng sau đợt sửa lượt 7". GPT không có phát hiện nào ngoài hai mục ở trên. CLR7-V2 (bấm đóng đúng lúc trang tự tải lại thì yêu cầu có thể mất) chỉ lộ trên exe thật; cả hai bên mô phỏng trên Edge đều không thấy.

## 4. Quyết định Owner

29/12/2026: https://github.com/AlexH-AI/Project-2C/issues/2129#issuecomment-8175866147. Sửa CLR7-V1 trước khi build; không sửa hai mục của GPT trong đợt này; không thêm lượt review vùng.

## 5. Tuân thủ

- Hai worktree review sạch ở đầu và cuối, cả hai ở `14cec5e2`. GPT chạy trong `.scratch\` của `Project-2C-review-2`, thư mục git bỏ qua.
- `secretScan` của `tools/neon-review-gpt.mjs` trên hai báo cáo: 0 chỗ. Không có tên user Windows hay email.
- Claude dùng tác tử con vì Owner bật ultracode cho phiên; kế hoạch lượt 7 §2 mặc định không dùng.
