# Mốc — deep review lượt 7, bản ghim thứ hai (G, I, J, K)

Dựng ở bước chuẩn bị (kế hoạch `docs/process/deep-review-luot-7.md` §6), 26/12/2026, Home PC `DESKTOP-KDURKJP` (i9-12900K, 32 GB RAM, Windows 11 Pro 26300, Node 24.20.0). Issue theo dõi: #2120 (T-698).

## SHA ghim

- `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6` (`main`, 26/12/2026) cho gói G và ba chủ đề I, J, K. Bảy gói A–F, H đã chạy ở `406060ee9cb264219a04444530c53a6ef6f37b00`.
- Khác nhau đúng một commit: PR #2122 (T-699 #2121), 37 file. Không đổi `packages/db`, `packages/ai`, `src-tauri`, lockfile hay dependency.
- Vì sao ghim lại: Owner đổi khối "Khách hàng theo nhóm" của Tổng quan và muốn khối mới được deep review (quyết định 26/12/2026 ở #2121; việc hoãn G, I, J, K ở #2120).
- Mốc so "code mới": `5b1328a` (SHA ghim lượt 6, 07/11/2026), như bản đầu.

## CI xanh ở code này (cổng; không chạy lại `pnpm verify` hay `pnpm e2e` ở local)

| Việc | Run | Kết quả |
|---|---|---|
| `pnpm verify` và e2e trên Edge | [51943269072](https://github.com/AlexH-AI/Project-2C/actions/runs/51943269072), head PR #2122 `4f4e37d`, cây file giống hệt `2bcf2737` | xanh |
| macOS: e2e WebKit, build `.app` | [51943269057](https://github.com/AlexH-AI/Project-2C/actions/runs/51943269057), cùng head | xanh |
| Rust fmt, clippy, test; build exe và file cài | [51949842785](https://github.com/AlexH-AI/Project-2C/actions/runs/51949842785), `main` `2bcf2737` | xanh; 151 test Rust đạt |

## Exe (chủ đề J)

- `project2c.exe` của run 51949842785 (artifact `Project-2C-2bcf2737…`): 5 925 888 byte, SHA256 `a5857a63c456627aa2c1f6bdd58aceefb22829999855a86d0eddcd4d5e64cae4`. Chưa chạy thử lần nào.
- Bản chép ở `C:\workspace\dr7\common-2\exe\`. Gói G, chủ đề I và K không cần exe.

## Kích thước (đo ở `406060ee`, chưa đo lại ở `2bcf2737`)

- Tổng code: sản phẩm 74 452 dòng, test 114 213, sinh tự động 5 107, 639 file (gồm cả `tools/`; bảng xếp gói của lượt 7 là `files-A.txt` … `files-H.txt`).
- Bundle web: JS và CSS 3 133 345 byte thô, 1 006 553 gzip. File lớn: `exceljs.min.js` 929 569, `index.js` 893 325, `chart.js` 540 967, `App.js` 480 189. Tệp khác (19 file: wasm, font, ảnh) 1 008 776 byte.

## Hiệu năng trên exe (probe `e2e/perf`, 26/12/2026, một lần chạy, 5 lượt mỗi thao tác)

**Đo ở exe `89a61ea5`, trước PR #2122; chưa đo lại.** Các dòng của Tổng quan (`reload.overview`, `overview.filter-*`) không tính cho khối mới: muốn kết luận trục P ở đó thì đo hai bản liền nhau.

Exe CI của run 51882821572, thư mục portable và profile WebView2 riêng, cửa sổ 1 440 × 900 trên cùng, dữ liệu tải 1× (1 481 KH, 10 240 lịch hẹn, 1 765 HĐ). JSON: `perf-luot-7.json` cạnh file này. "Mốc 18/10" là `docs/metrics/phase-6-baseline/perf-home-pc-sau-656.json`. Ngưỡng: `docs/metrics/phase-6.md`.

**Mọi thao tác có ngưỡng đều đạt.** Cột ⚠️ là chậm hơn mốc quá 20 % và quá 10 ms; màn đã đổi nhiều từ mốc đó, nên tự nó không phải phát hiện.

| Thao tác | Trung vị (min–max) | Mốc 18/10 | Ngưỡng |
|---|---:|---:|---|
| `app.open-data` (1 lần) | 443 ms | 387 | — |
| `reload.*` sáu màn | 300–395 ms (lớn nhất 496) | 283–398 | < 500 ✅ |
| `appointments.select-row-month` | 68 ms (60–69) | 7 ⚠️ | < 200 ✅ |
| `customers.search-lit` | 91 ms (87–94) | — | — |
| `overview.filter-year` / `-month` | 40 / 32 ms | 16 / 14 ⚠️ | < 200 ✅ |
| `reports.filter-year` / `-month` (nay đo Bản tin, không so được với mốc; sổ, PR #1726) | 29 / 23 ms | 10 / 10 ⚠️ | < 200 ✅ |
| `appointments.period-year` | 35 ms (33–36) | 17 ⚠️ | < 200 ✅ |
| Các thao tác màn khác (gồm `trash.open` 34 ms) | 7–34 ms | 2–34 | < 200 ✅ |
| `backup.read` / `backup.import` / `backup.export` | 945 / 60 / 469 ms | 835 / 43 / 438 | ≤ 2 000 / 500 / 1 000 ✅ |
| `reports.export-excel` | 67 ms (61–134) | 20 ⚠️ | ≤ 500 ✅ |
| `db.save` | 156 ms (145–254) | 151 | ≤ 400 ✅ |
| `appointments.next-month` / `next-year` | 116 / 533 ms (lần đầu của kỳ Năm 1 416) | 101 / 107 ⚠️ | ≤ 300 / ≤ 1 300 theo trung vị ✅ (Owner 22/12) |
| `memory.js-heap` | 20,3 MB | 16,5 | ≤ 21 MB ✅ |
| `memory.webview-private` / `-renderer` | 755 / 293 MB | — | — |

## `known.md`: dòng K sửa thêm ngoài kế hoạch §7

Phiên điều phối đối chiếu các dòng K còn lại với spec, ADR đang hiệu lực. Dòng sửa thêm:

| Dòng | Sửa | Căn cứ |
|---|---|---|
| K10 | Thêm: Thiết lập lại từ đầu không giữ Cài đặt → AI, key ở lại | ADR-0018 §7 |
| K13 | Đóng app chờ cả lần Thiết lập lại | ADR-0018 §7; `apps/desktop/src/data/app-data.ts` (`startOver`) |
| K14 | Nút Hoàn tác trên thông báo nổi khôi phục không hỏi; màn Thùng rác vẫn hỏi | spec Phase 6 §4.2 TR-8 (Owner 17/11, VA3b) |
| K16 | Hướng dẫn tiếng Anh để sau v1.0 | ADR-0018 |
| K17 | Gọn lại theo ADR-0001 hiện hành (M14–M26) | ADR-0001 |
| K21 | `parseVnd` nay là `parseMoney` | `packages/domain/src/money.ts` |
| K27 | Trigger chặn xóa: chỉ cho đi dòng của KH đã bị xóa hẳn trong lần dọn, không còn "đã xóa mềm" | ADR-0008 phụ lục 15/12/2026, migration `0022` |
| K37 | File quyền cửa sổ có thêm ba quyền (in, kéo cửa sổ, phóng to trên macOS) | `apps/desktop/src-tauri/capabilities/default.json`, #1704 |
| K41, K42 | Luật Mock trích xuất theo spec hiện hành, gồm bộ tiếng Anh | spec Phase 5 §10, T-676 |

Các dòng K còn lại: không thấy lệch với phần spec, ADR đã đổi từ lượt 6. Chưa đối chiếu từng chữ với code: thấy lệch thì theo spec và ghi một câu trong báo cáo.
