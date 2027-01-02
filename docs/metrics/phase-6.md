# Chỉ số Phase 6 — Hoàn thiện & phát hành v1.0

Theo bảng chỉ số của `docs/COMPARISON.md` (mẫu từ `phase-5.md`), thêm phần đánh giá cuối dự án (thay `FINAL.md`, `docs/metrics/README.md`). Số đóng phase đo ngày 02/01/2027 trên bản để phát hành `2cb457d2`. Số chỉ Owner biết (điểm UI/UX, số phiên, hạn mức, can thiệp ngoài cổng) ghi "Owner điền ở G7"; Claude không tự ước. Đối chiếu từng điều kiện phát hành ở mục [Điều kiện phát hành v1.0](#điều-kiện-phát-hành-v10).

- **Milestone:** "Phase 6 — Hoàn thiện & phát hành" — **521 Issue**, 0 mở (#488 → #2158; 520 làm xong, #2113 bỏ). **1.132 PR merge** từ #515 tới #2161, chưa tính PR đóng phase này
- **Bắt đầu:** 2026-10-11 (spec G1 #515) · **Task code cuối merge:** 2027-01-01 (PR #2154, T-713, `main` `2cb457d2`; PR #2159, T-714, sau đó chỉ đổi probe đo tốc độ và tài liệu) · **Đóng milestone:** _G7_
- **Máy:** Home PC (`DESKTOP-KDURKJP`) là chính; Office Laptop (`D13_THINKPAD`) cho số đo nền và lượt thử hai máy ngày 30/11/2026; MacBook của Owner để thử bản Mac
- **Spec:** `docs/design/phase-6-hoan-thien.md` (G1 #515; G2 / G3 Owner duyệt 11/10)

## Task

Không chép lại 521 Issue: danh sách ở milestone trên GitHub. Các đợt theo thứ tự:

| Đợt | Thời gian | Việc | Ghi ở đâu |
|---|---|---|---|
| 6A, 6B | 11 – 13/10/2026 | Việc còn lại của Phase 5, khóa lúc thay dữ liệu (S-2), Thùng rác, hướng dẫn sử dụng | spec `docs/design/phase-6-hoan-thien.md` §3, §4 |
| 6C | từ 13/10 | Số đo nền, probe đo tốc độ, kịch bản trọn vòng, danh sách nghiệm thu | §5; mục "Số đo nền" dưới |
| 6D | 15/10 – 08/11 | Deep review lượt 1 tới 6 và các đợt sửa | mục "Review đóng phase" dưới |
| Phản hồi dùng thử (A – G) | 10/11 – 25/12 | Giao diện mới, Forecast, HĐ hủy, Báo cáo Bản tin, tiếng Anh, EUR / USD, thiết lập ban đầu | `docs/design/phase-6-phan-hoi-dung-thu.md`, `docs/design/phan-hoi/` |
| Bản Mac, bản cài Windows | 12/11 – 02/01/2027 | `.dmg`, Keychain, e2e WebKit, file cài NSIS | ADR-0019 |
| Lượt 7 và đợt sửa | 26 – 29/12 | Deep review trước nghiệm thu, review lại vùng | `docs/process/deep-review-luot-7.md` |
| Nghiệm thu L6 – L8 | 01 – 02/01/2027 | Windows và Mac, cùng code `2cb457d2` | `docs/testing/nghiem-thu-v1.md` |

## Chỉ số

| Nhóm | Chỉ số | Giá trị |
|---|---|---|
| Chất lượng | % test chấp nhận pass lần đầu | PR có code hoặc test: **306/398 (77%)** PASS ở review vòng đầu. Phase 5: 32/38 (84%); Phase 4: 51/55 (93%); Phase 3: 62/75 (83%). 12 PR bị `CHANGES` từ ba lần trở lên, nhiều nhất năm lần (#1785). Từ tháng 12 mỗi PR code của pipeline có thêm người review thứ hai (Neon hay GPT), và pipeline lặp review tới khi PASS |
| Chất lượng | Lỗi Owner phát hiện khi duyệt | Nghiệm thu L8 (Owner, 02/01/2027): **0**. Ba dòng từng trượt do Claude chạy thử thấy, đều đã sửa và thử lại đạt: NT-TR-07 (#1001), NT-HD-01 (#1019), NT-CH-02 (#2153) |
| Chất lượng | Lỗi sau merge | Do review tìm: bảy lượt deep review ra **248** vấn đề DR6, 0 Critical / High, **5 Medium** (đều đã sửa). Còn lại lúc đóng phase: 137 mục (132 Low, 5 Nit), không mục nào Medium trở lên hay Low ở trục dữ liệu, an toàn, guardrail AI. Owner nhận 134 mục, ba mục chờ xem trên Mac |
| Chất lượng | Coverage | `packages/domain` **100%**, `packages/ai` **100%**; `packages/db/src` 99,62 / 97,98 / 100 / 99,83; toàn bộ **99,01 / 97,49 / 98,63 / 99,19** (statements / branches / functions / lines). Phase 5: 98,9 / 97,44 / 98,87 / 99,15 |
| Chất lượng | Số test | **8.329** test / 212 file (Phase 5: 2.220 / 103). e2e Edge **748/748**, 0 flaky, 19,3 phút trên runner CI (Phase 5: 190). e2e WebKit trên macOS: 732 đạt, 1 flaky (qua ở lần chạy lại), 13 bỏ qua. Rust **157** trên Windows, **140** trên macOS (Phase 5: 90) |
| Chất lượng | Eval AI thật | Tiếng Việt 15/11/2026 (`analysis@7`, `discovery@7`, `extraction@2`): A1 20/20, X 5/5, R1 0 vi phạm. Tiếng Anh 25/12/2026 (`…-en@1`): A1 20/20, X 4/5, R1 và R8 0 vi phạm. Đều đạt ngưỡng; version prompt không đổi từ đó |
| UI/UX | Điểm Owner (1–10): thẩm mỹ dark mode / độ rõ số liệu / tốc độ nhập liệu | _Owner điền ở G7_ (Phase 5: 8 / 8 / 8) |
| Tiến độ | Ngày bắt đầu / kết thúc | 11/10/2026 → code xong 01/01/2027, nghiệm thu xong 02/01/2027. Kế hoạch ban đầu chỉ có hai lượt review; phase kéo dài vì năm lượt review thêm, đợt phản hồi dùng thử và bản Mac, đều do Owner quyết |
| Tiến độ | Số phiên làm việc | _Owner điền ở G7_. Tham khảo: 1.132 PR merge, 398 PR có code hoặc test, 733 PR chỉ sửa tài liệu |
| Chi phí | Mức dùng hạn mức Claude; credit OpenCode, WorkBuddy | _Owner điền ở G7_ (Phase 5: ~2 tuần hạn mức) |
| Công sức Owner | Can thiệp ngoài cổng G1–G8 | _Owner điền ở G7_ (Phase 5: ~2 lần) |
| Kỹ thuật | Kích thước exe | `project2c.exe` **5.926.912 byte** (artifact CI run `53103677535`; Phase 5: 5.395.968 byte). Bảng đủ và lý do tăng: mục "Số đo G7, nghiệm thu L7" |
| Kỹ thuật | Thời gian khởi động | Home PC, dữ liệu tải: mở lại **796 ms** tới Tổng quan (ngưỡng ≤ 1 s); mở lần đầu ≈ **4,0 s**, gần hết là sinh dữ liệu mẫu (ngưỡng 4,7 s) |
| Kỹ thuật | Tốc độ thao tác | 40 thao tác của probe đều trong ngưỡng; `appointments.next-year` sát ngưỡng (trung vị 1 146 / 1 300 ms) |
| Kỹ thuật | Vi phạm ranh giới module | 0 (`pnpm lint:deps`: 524 module, 2.718 phụ thuộc; Phase 5: 299 / 1.171) |
| Kỹ thuật | Dependency mới của app | Một: `apple-native-keyring-store` (Keychain, chỉ bản Mac; ADR-0019 §4) |
| Kỹ thuật | Dòng code sản phẩm / test | 74.608 / 115.455 (đầu phase, 13/10: 32.216 / 37.991) |

## Số đo nền (T-219, 13/10/2026)

Mốc để lượt 2 của deep review Phase 1–6 so "không xấu đi" (spec §5.1, §6.3).

- **Máy:** Office Laptop `D13_THINKPAD` (cùng máy đo Phase 4; Owner quyết đo ở đây 13/10). Office Laptop yếu hơn Home PC.
- **Code:** `main` `b139d8a` (sau T-216 #566, T-217 #568, T-218 #572, T-226 #570). Exe build release tại máy (`pnpm build:exe`), chép ra thư mục riêng `C:\perf-exe\`.
- **Dữ liệu tải:** `node tools/load-data.mjs`, mặc định mốc `2026-10-12`, seed `6` → `load-2026-10-12-seed6.p2cbackup` (15,3 MB). `tables` sha256 `1e69a97f664708d91932a1158c3a9ddd4e4d4aebb689f9c912ac3c4d0962e3fd`. Số dòng: `customers` 1 496, `appointments` 10 414, `appointment_coordinators` 1 510, `policies` 1 697, `people` 54, `teams` 5, `kyc_notes` 5 672, `kyc_versions` 13 114, `kyc_facts` 13 833, `stage_transitions` 4 941, `ai_analyses` 103, `settings` 0. Sau khi nhập, Cài đặt → Dữ liệu ghi "4 team · 51 nhân sự · 1.481 KH · 10.252 lịch hẹn · 1.674 HĐ" (không tính dòng ở Thùng rác).
- **Cách đo:** probe T-218 (`e2e/perf/README.md`), `PERF_RUNS=5`, cửa sổ exe ở trên cùng, không dùng máy trong lúc đo (2,5 phút). Mở app lần đầu / mở lại: Owner bấm giờ, 3 lần mỗi loại. Lần đầu dùng 3 bản exe ở 3 thư mục chưa có `Project2C-data\`; mở lại dùng `C:\perf-exe\` đã có dữ liệu tải.
- **So với Phase 4:** số Phase 4 lấy từ `docs/metrics/phase-4.md` mục "Đo đầu-cuối" (exe `3e84ce8`, cùng máy, bộ dữ liệu tải của deep review Phase 1–4 cùng cỡ: 1 496 KH, 10 434 lịch hẹn) và dòng "Thời gian khởi động". Probe Phase 4 khác probe T-218, nên chỉ so được các thao tác giống nhau. Ở đây "xấu hơn" tính theo luật nhiễu của probe (Owner chốt 13/10): trung vị lớn hơn **quá 20 % và quá 10 ms**. Với khoảng Phase 4 (min–max) thì so với max. Theo luật này, chỉ có **mở app lần đầu** xấu hơn Phase 4 → #574. Đo lại hai exe trên cùng máy thì không có chậm đi thật: số ≈ 2 s của Phase 4 là bấm giờ ước chừng (mục "Mở app lần đầu, đo lại" dưới).
- **File JSON:** `docs/metrics/phase-6-baseline/perf.json` (probe), `docs/metrics/phase-6-baseline/size.json` (kích thước). Lượt 2 so bằng `PERF_BASE=docs/metrics/phase-6-baseline/perf.json` khi chạy probe, và `node tools/size-report.mjs --compare docs/metrics/phase-6-baseline/size.json`. So mỗi file với chính nó: Δ 0 ở mọi dòng (probe: 35 thao tác qua `compareRuns` của `e2e/perf/stats.ts`; kích thước: mọi cột Δ = 0).

### Thời gian thao tác

Trung vị (min–max) của 5 lần, trừ khi ghi khác. Cột Ngưỡng: `< 200 ms` là Nhóm C của deep review Phase 1–4 (thao tác màn), probe đã kiểm; ngưỡng ghi "Owner chốt 13/10" là ngưỡng mới T-219 đề xuất, Owner chốt trên PR #575. Ngưỡng Dọn sạch Thùng rác (dòng cuối) Owner chốt 21/10 (tổng hợp lượt 3 §9 Q6 (a)).

| Thao tác | Tên probe | Phase 4 `3e84ce8` | Phase 6 `b139d8a` | Ngưỡng | So Phase 4 |
|---|---|---|---|---|---|
| Mở app lần đầu (Owner bấm giờ, 3 lần) | — | ≈ 2 s (bấm giờ ước chừng; đo lại exe này: như Phase 6) | ≈ 3 s (3 / 3 / 3 s) | Không chậm hơn exe Phase 4 đo cùng cách, cùng máy (Owner chấp nhận 13/10, #574) | ≈ (đo lại, mục dưới) |
| Mở app lại, dữ liệu tải (Owner bấm giờ, 3 lần) | — | ≈ 1 s | ≈ 0,5 s (0,5 / 0,5 / 0,5 s) | ≤ 1 s (Owner chốt 13/10) | tốt hơn |
| Mở app: trang bắt đầu → mở xong dữ liệu (1 lần, mở lại) | `app.open-data` | ≈ 0,5–0,6 s (mở exe, 06/10) | 251 ms | ≤ 600 ms (Owner chốt 13/10) | tốt hơn |
| Màn đầu sau tải lại: Tổng quan | `reload.overview` | 318 ms | 338 ms (335–409) | < 500 ms (Owner chốt 13/10) | ≈ (+6 %) |
| Màn đầu sau tải lại: Lịch hẹn | `reload.appointments` | 310 ms | 330 ms (327–351) | < 500 ms (Owner chốt 13/10) | ≈ (+6 %) |
| Màn đầu sau tải lại: Khách hàng | `reload.customers` | 237 ms | 245 ms (245–247) | < 500 ms (Owner chốt 13/10) | ≈ (+3 %) |
| Màn đầu sau tải lại: Báo cáo | `reload.reports` | 309 ms | 314 ms (308–324) | < 500 ms (Owner chốt 13/10) | ≈ (+2 %) |
| Màn đầu sau tải lại: Team & nhân sự | `reload.team` | 284 ms | 293 ms (289–312) | < 500 ms (Owner chốt 13/10) | ≈ (+3 %) |
| Màn đầu sau tải lại: Cài đặt | `reload.settings` | 194 ms | 206 ms (202–218) | < 500 ms (Owner chốt 13/10) | ≈ (+6 %) |
| Lịch hẹn, kỳ Ngày | `appointments.period-day` | 13 ms | 10 ms (8–11) | < 200 ms ✅ | ≈ |
| Lịch hẹn, kỳ Tuần | `appointments.period-week` | 14 ms | 15 ms (14–15) | < 200 ms ✅ | ≈ |
| Lịch hẹn, kỳ Tháng | `appointments.period-month` | 14 ms | 15 ms (13–16) | < 200 ms ✅ | ≈ |
| Lịch hẹn, kỳ Năm | `appointments.period-year` | 14 ms | 18 ms (18–20) | < 200 ms ✅ | ≈ (+4 ms) |
| Lịch hẹn kỳ Năm, sắp cột Ngày tăng / giảm | `appointments.sort-date-asc` / `-desc` | 6 / 20 ms (2 lần, không ghi chiều) | 20 ms (19–21) / 12 ms (11–13) | < 200 ms ✅ | ≈ (lần chậm hơn: 20 / 20 ms) |
| Lịch hẹn kỳ Năm, chọn một dòng | `appointments.select-row-year` | 4–7 ms | 7 ms (6–9) | < 200 ms ✅ | ≈ |
| Lịch hẹn kỳ Tháng, bấm một ngày | `appointments.select-day-month` | 10–11 ms (Toàn bộ) | 9 ms (7–9) | < 200 ms ✅ | ≈ |
| Lịch hẹn kỳ Tháng, chọn một lịch | `appointments.select-row-month` | 7–9 ms | 6 ms (6–7) | < 200 ms ✅ | ≈ |
| Khách hàng → Bảng | `customers.view-table` | 23 ms | 19 ms (16–20) | < 200 ms ✅ | ≈ |
| Khách hàng, sắp Họ tên | `customers.sort-name` | 13–19 ms | 19 ms (14–23) | < 200 ms ✅ | ≈ |
| Hồ sơ KH có panel AI | `customer.open-ai` | — | 24 ms (23–24) | < 200 ms (Nhóm C) (Owner chốt 13/10) | mới |
| Bấm một lần trong Lịch sử phân tích | `customer.ai-history` | — | 3 ms (2–18) | < 200 ms (Nhóm C) (Owner chốt 13/10) | mới |
| Tổng quan, Lọc kỳ Năm | `overview.filter-year` | 18–24 ms (Toàn bộ) / 32–36 ms (Team) | 17 ms (17–21) | < 200 ms ✅ | ≈ |
| Tổng quan, Lọc kỳ Tháng | `overview.filter-month` | (như trên) | 16 ms (15–17) | < 200 ms ✅ | ≈ |
| Báo cáo, Lọc kỳ Năm | `reports.filter-year` | 9–14 ms | 10 ms (10–11) | < 200 ms ✅ | ≈ |
| Báo cáo, Lọc kỳ Tháng | `reports.filter-month` | 9–14 ms | 9 ms (8–10) | < 200 ms ✅ | ≈ |
| Báo cáo, bảng Theo RE | `reports.table-re` | — | 17 ms (15–17) | < 200 ms ✅; không còn đo từ T-654, bảng này không còn trên app ([Owner 22/12](https://github.com/AlexH-AI/Project-2C/issues/1984#issuecomment-7948306162)) | mới |
| Thùng rác, mở | `trash.open` | — | 89 ms (85–97) | < 200 ms (Nhóm C) (Owner chốt 13/10) | mới |
| Thùng rác, lọc Lịch hẹn | `trash.kind-appointments` | — | 8 ms (7–22) | < 200 ms (Nhóm C) (Owner chốt 13/10) | mới |
| Nhập backup: chọn file → hộp xác nhận (không debugger) | `backup.read` | 1 197–1 241 ms | 1 035 ms (1 006–1 496) | ≤ 2 000 ms (Owner chốt 13/10) | tốt hơn |
| Nhập backup: xác nhận → báo đã nhập (không debugger) | `backup.import` | — | 50 ms (42–53) | ≤ 500 ms (Owner chốt 13/10) | mới |
| Xuất backup (không debugger) | `backup.export` | — | 481 ms (467–486) | ≤ 1 000 ms (Owner chốt 13/10) | mới |
| Xuất Excel ở Báo cáo (không debugger) | `reports.export-excel` | — | 35 ms (34–86) | ≤ 500 ms (Owner chốt 13/10) | mới |
| Tạo lịch hẹn tiếp theo, chọn ở kỳ Tháng (không debugger) | `appointments.next-month` | 211–217 ms | 116 ms (113–118) | ≤ 300 ms (Owner chốt 13/10) | tốt hơn |
| Tạo lịch hẹn tiếp theo, chọn ở kỳ Năm (không debugger) | `appointments.next-year` | 177–206 ms | 134 ms (120–141) | ≤ 1 300 ms ✅ ([Owner chốt 22/12](https://github.com/AlexH-AI/Project-2C/issues/1984#issuecomment-7949125857): "≤ 1.300 ms"; luật Năm không chậm hơn Tháng quá 50 ms: "Bỏ luật"), thay hai luật Owner chốt 13/10 (Năm − Tháng ≤ 50 ms; ≤ 300 ms). Theo hướng (a) [Owner chọn 20/12](https://github.com/AlexH-AI/Project-2C/pull/1974#issuecomment-7889995157): giữ luật vẽ tới dòng đang chọn, đổi ngưỡng theo số đo exe (mục "Đặt lịch khi danh sách vẽ tới dòng đang chọn") | tốt hơn |
| Lưu file DB (15 lần: 5 lần nhập backup + 10 lần tạo lịch hẹn) | `db.save` | — | 162 ms (157–210) | ≤ 400 ms (Owner chốt 13/10) | mới |
| Dọn sạch Thùng rác: bấm "Backup rồi dọn sạch" → thông báo 11j (exe, dữ liệu tải, đo tay) | — | — | — (chưa có ở `b139d8a`; lượt 3 Home PC ≈ 150 ms, mục "Số đo deep review lượt 3") | ≤ 500 ms (Owner chốt 21/10) | mới |

Cách đặt ngưỡng mới: thao tác màn mới (panel AI, lịch sử phân tích, Thùng rác) dùng luôn Nhóm C (< 200 ms). Các thao tác còn lại lấy khoảng gấp đôi số đo trên Office Laptop rồi làm tròn, để lượt 2 không báo đỏ vì nhiễu. Hai ngưỡng mở app giữ bằng số Phase 4; ngưỡng mở lần đầu đổi sau khi đo lại (mục dưới).

#### Mở app lần đầu, đo lại (T-227, 13/10/2026)

Đo lại vì số Phase 6 (≈ 3 s) chậm hơn số Phase 4 (≈ 2 s) (#574). Cách đo: Home PC `DESKTOP-KDURKJP`; hai exe build release tại máy, exe Phase 4 `3e84ce8` và exe của `main` `b0f2f50` (code app giống `b139d8a`); mỗi exe 3 lần. Mỗi lần chép exe vào một thư mục mới (chưa có `Project2C-data\`, app sinh seed demo), mở với cổng debug WebView2, chờ 12 s rồi mới nối CDP đọc mốc trong trang. Nối muộn để debugger không làm chậm lúc mở. Lúc gọi exe ghi bằng `Date.now()` ngoài exe, so với `performance.timeOrigin` của trang. "Màn đầu có số liệu" là mốc vẽ nội dung lớn nhất (LCP).

| Mốc (min–max của 3 lần) | Phase 4 `3e84ce8` | Phase 6 (`b0f2f50`) |
|---|---|---|
| Gọi exe → trang bắt đầu | 581–585 ms | 621–679 ms |
| Sinh seed demo (`p2c:demo-seed`) | 2 960–3 072 ms | 3 016–3 046 ms |
| Trang bắt đầu → mở xong dữ liệu (`p2c:data-open`) | (chưa có mốc) | 3 185–3 216 ms |
| Lưu file DB lần đầu (`p2c:db-save`, chạy song song lúc vẽ màn) | (chưa có mốc) | 171–187 ms |
| **Gọi exe → màn đầu có số liệu** | **3 822–3 937 ms** | **3 989–4 019 ms** |
| File `project2c.db` | 9 306 112 byte | 9 580 544 byte |

- **Không có chậm đi thật:** chênh ≈ 0,1 s (≈ +3 %), trong luật nhiễu (quá 20 % và quá 10 ms mới là xấu hơn). Gần hết thời gian là sinh seed, và seed Phase 4 cũng mất ≈ 3 s. Trong Node (Vitest, cùng máy), một lần seed mất ≈ 3,6 s ở cả hai mốc. Số ≈ 2 s ghi ở Phase 4 là bấm giờ ước chừng, đo lại exe Phase 4 không ra số đó.
- **Office Laptop** (exe `b139d8a`, mục trên): `p2c:data-open` 3 140 ms, Owner bấm giờ ≈ 3 s; chưa đo riêng sinh seed / lưu file ở máy này. Code mở lần đầu giống Home PC nên phần sinh seed cũng chiếm gần hết.
- **Seed tốn thời gian ở đâu** (profile V8 một lần seed trong Node): khoảng 40 % là drizzle dựng câu SQL ở mỗi lần gọi lệnh (riêng hàm `is()` của drizzle ≈ 0,75 s trên 4,2 s). Muốn nhanh hơn thì phải sửa các lệnh ở `packages/db` (dựng sẵn câu SQL), không sửa ở seed được vì seed phải chạy qua lệnh. Việc này không làm.
- **Owner quyết 13/10 (#574):** chấp nhận số mới. Ngưỡng mở lần đầu là "không chậm hơn exe Phase 4 đo cùng cách, cùng máy", không phải ≤ 2 s.
- **Số tham chiếu cho lượt 2** (khỏi build lại exe `3e84ce8`): đo trên Home PC theo cách trên, mốc "gọi exe → màn đầu có số liệu" (LCP), Phase 4 max **3 937 ms**. Lượt 2 đo exe mới cùng cách, cùng máy, 3 lần; xấu hơn khi trung vị quá 3 937 ms thêm **quá 20 % và quá 10 ms** (tức > 4 724 ms). Owner quyết 17/10 (ADR-0001 phụ lục M7): đo trên Home PC thì so với số này; đo trên Office Laptop thì so với số T-219 ở trên, không build lại exe Phase 4. Lượt 2 đo ở Home PC: 3 526 ms, không xấu hơn (mục "Mốc Home PC sau deep review lượt 2" dưới).

Không đo lại ở đây: các thao tác Phase 4 không có trong §5.2 ("Đổi tên team", "Vào Tổng quan / Báo cáo / Team" bằng sidebar khi không tải lại). Bảng hàm thuần trong Node của Phase 4 (`importBackup` ≤ 1,1 s, `listAppointments` ≤ 65 ms, `teamCompare` / `reportRows` ≤ 15 ms, `monthGrid` ≤ 2 ms, `countRecords` ≤ 15 ms) cũng không đo lại: đó là probe Vitest riêng của deep review, nằm ngoài repo, không phải thao tác trên exe. Gói F của lượt 1 (T-222) quyết định có đo lại hay không.

### Bộ nhớ webview

| Chỉ số | Tên probe | Phase 4 | Phase 6 `b139d8a` | Ngưỡng |
|---|---|---|---|---|
| JS heap của webview sau khi đi hết các màn (sau GC; không gồm bộ nhớ WebAssembly của sql.js, nơi giữ DB) | `memory.js-heap` | chưa đo | 16,4 MB (1 lần) | ≤ 21 MB (nền + 5 MB; luật ⚠️ của probe đòi thêm hơn 20 % nền, nên chỉ trùng khi nền ≤ 25 MB) (Owner chốt 13/10) |

### Kích thước

`node tools/size-report.mjs` sau `pnpm build:exe` (build web nằm trong đó) ở `b139d8a`, cùng máy.

Bundle web (`apps/desktop/dist`):

| File | Thô (byte) | Gzip (byte) |
|---|---:|---:|
| `assets/index.js` | 891 942 | 262 010 |
| `assets/exceljs.min.js` | 929 569 | 255 572 |
| `assets/chart.js` | 513 302 | 172 450 |
| `assets/index.css` | 28 364 | 6 412 |
| `assets/rolldown-runtime.js` | 1 106 | 627 |
| **Tổng JS / CSS** | **2 364 283** | **697 071** |
| Tệp khác (15 file: wasm, font, ảnh…) | 849 196 | — |

Exe:

| File | Phase 4 `3e84ce8` | Phase 5 `2b4f43d` | Phase 6 `b139d8a` |
|---|---:|---:|---:|
| `project2c.exe` (release, build tại máy) | 4 179 968 byte (3,99 MB) | 5 395 968 byte (5,15 MB) | **5 414 400 byte (5,16 MB)** |

Dòng code theo gói review (spec §6.2; file git theo dõi; test gồm `*.test.*`, `e2e/`, `test-support.ts`, fixture, golden, `#[cfg(test)]` của Rust; sinh tự động: migration, `pnpm-lock.yaml`):

| Gói | Sản phẩm | Test | Sinh tự động | File |
|---|---:|---:|---:|---:|
| A. Lõi dữ liệu | 7 473 | 11 847 | 289 | 93 |
| B. File và Rust | 2 001 | 3 968 | 0 | 19 |
| C. AI | 5 129 | 5 985 | 0 | 60 |
| D. Màn nhập liệu | 6 820 | 1 748 | 0 | 73 |
| E. Lịch hẹn, chỉ số, quản lý | 7 032 | 3 545 | 0 | 51 |
| F. Xuyên gói / công cụ | 3 761 | 10 898 | 4 628 | 83 |
| **Tổng** | **32 216** | **37 991** | **4 917** | **379** |

Không đếm 278 file tài liệu / dữ liệu / ảnh / font / lockfile (`.md` 169, `.png` 34, `.json` 29…; danh sách đủ trong output của lệnh).

### Mốc Home PC sau deep review lượt 2 (T-225, 17/10/2026)

Mốc Home PC ở `4217ed4`, thay `perf-ref` lượt 1 Home PC (DR6-98). G7 so với mốc sau #656 (mục dưới). Từ #620 (DR6-06), mỗi lần mở dữ liệu có file chạy `quick_check`, nên so với số cũ thì `app.open-data` và `reload.*` luôn báo ⚠️.

- **Máy:** Home PC `DESKTOP-KDURKJP`.
- **Code:** `4217ed4`. Exe release build tại máy: 5 404 672 byte (Δ −9 728 so `b139d8a`: phiên bản, `crate-type`).
- **Dữ liệu tải:** `load-2026-10-12-seed6.p2cbackup` sinh ở SHA đó, `tables` sha256 `1c306cfb8203409337a5fa33c48306694581cb70355eb5526e4cf4f543589591`. Sau khi nhập, `project2c.db` 14 069 760 byte (+4,6 %, ba chỉ mục 0009).
- **Cách đo:** probe T-218, `PERF_RUNS=5`, gắn DevTools như mọi lần. Mở lại exe trên dữ liệu tải rồi nối probe ngay. Lần chạy ngay sau mở lần đầu bị bỏ, vì khi đó `app.open-data` đo lúc sinh seed (3 070 ms).
- **File JSON:** `docs/metrics/phase-6-baseline/perf-home-pc-luot-2.json` → so bằng `PERF_BASE=docs/metrics/phase-6-baseline/perf-home-pc-luot-2.json`.
- **Bảng đủ 35 thao tác:** `docs/reviews/raw/2026-10-17/common-baseline.md`. Phân tích: tổng hợp lượt 2 §7.

| Thao tác | Lượt 1 Home PC `8855345` | Lượt 2 `4217ed4` | Ngưỡng |
|---|---|---|---|
| `app.open-data` | 189 ms | 301 ms ⚠️ | ≤ 600 ms ✅ |
| `reload.*` (6 màn) | 180–293 ms | 247–355 ms ⚠️ (+62…+67 ms) | < 500 ms ✅ |
| `trash.open` | 80 ms | 73 ms | < 200 ms ✅ |
| Các thao tác màn còn lại (trừ `customer.ai-history`) | 6–22 ms | 5–22 ms | < 200 ms ✅ |
| `backup.read` / `backup.import` / `backup.export` | 794 / 49 / 424 ms | 814 / 43 / 422 ms | ≤ 2 000 / 500 / 1 000 ms ✅ |
| `reports.export-excel` | 24 ms | 27 ms | ≤ 500 ms ✅ |
| `appointments.next-month` / `next-year` | 102 / 106 ms | 99 / 106 ms | ≤ 300 ms; Năm − Tháng ≤ 50 ms ✅ |
| `db.save` | 140 ms | 147 ms | ≤ 400 ms ✅ |
| `memory.js-heap` | 16,4 MB | 16,5 MB | ≤ 21 MB ✅ |
| Gọi exe → màn đầu có số liệu (LCP, 3 lần, cách T-227) | — | 3 526 ms (3 505–3 597) | xấu hơn khi > 4 724 ms ✅ |

- **Bảy dòng ⚠️ là chi phí có chủ ý.** `quick_check` lúc mở tốn 60–68 ms, hai bên đo độc lập. Cộng thêm file lớn hơn 4,6 %. Riêng `app.open-data` (1 mẫu) còn phụ thuộc trạng thái profile WebView2: profile mới ≈ 406 ms, mở lại 301 ms.
- **`trash.open` khi gắn DevTools chậm ×2,4–3,3**, vì thao tác chạy nhiều câu SQL. Exe không gắn DevTools: 31,6 / 48,3 / 87,6 / 138,3 ms ở 113 / 263 / 713 / 1 313 dòng, tức ≈ 0,09 ms / dòng, chạm 200 ms ở ≈ 2 000 dòng (DR6-84). Probe sẽ đo `trash.open` khi không gắn DevTools ở #660 (T-256). Thùng rác lớn được xử lý bằng chức năng "Dọn sạch Thùng rác" ở #662 (T-258).
- **Đã đo lại sau #656** (T-252 đổi `quick_check` → `integrity_check`): mục dưới, mốc cho G7.

### Mốc Home PC sau #656 (T-264, 18/10/2026)

Mốc Home PC từ 18/10/2026 tới 01/01/2027, thay mốc lượt 2 ở trên; từ 01/01/2027 thay bằng mốc L7 (mục "Số đo G7, nghiệm thu L7"). Từ #656 (T-252, DR6-73), mỗi lần mở dữ liệu có file chạy `integrity_check` thay `quick_check`.

- **Máy:** Home PC `DESKTOP-KDURKJP`.
- **Code:** `main` `dae9df3` (#694). Exe release build tại máy: 5 408 768 byte (Δ +4 096 so `4217ed4`).
- **Dữ liệu tải:** sinh lại ở `dae9df3`, `tables` sha256 `1c306cfb…589591`, bằng lượt 2. Sau khi nhập, `project2c.db` 14 069 760 byte (bằng lượt 2); Cài đặt → Dữ liệu ghi "4 team · 51 nhân sự · 1.481 KH · 10.255 lịch hẹn · 1.674 HĐ".
- **Cách đo:** như mốc lượt 2. Probe T-218, `PERF_RUNS=5`, gắn DevTools. Nhập dữ liệu tải, đóng exe, mở lại cùng thư mục rồi nối probe ngay. Mở lần đầu: cách T-227, 3 lần.
- **Đối chứng cùng ngày:** chạy lại cùng probe, cùng dữ liệu trên exe lượt 2 (`4217ed4`, sha256 `E2C421…4504`) ngay sau đó, để tách phần do code khỏi phần do máy hôm nay. Thêm `app.open-data` 5 lần mỗi exe, mở xen kẽ: script đọc mốc `p2c:data-open` như probe, cùng profile WebView2.
- **File JSON:** `docs/metrics/phase-6-baseline/perf-home-pc-sau-656.json` → so bằng `PERF_BASE=docs/metrics/phase-6-baseline/perf-home-pc-sau-656.json`.

Trung vị (min–max của 5 lần ở cột mốc mới). ⚠️ = xấu hơn lượt 2 theo luật nhiễu (quá 20 % và quá 10 ms).

| Thao tác | Lượt 2 `4217ed4` (17/10) | `4217ed4` đo lại (18/10) | **`dae9df3`, mốc mới** | Ngưỡng |
|---|---|---|---|---|
| `app.open-data` (probe, 1 mẫu) | 301 ms | 321 ms | 387 ms ⚠️ | ≤ 600 ms ✅ |
| `app.open-data` (5 lần mở xen kẽ) | — | 308 ms (301–317) | 351 ms (335–354) | ≤ 600 ms ✅ |
| `reload.overview` | 355 ms | 368 ms | 398 ms (394–462) | < 500 ms ✅ |
| `reload.appointments` | 349 ms | 355 ms | 391 ms (384–410) | < 500 ms ✅ |
| `reload.customers` | 272 ms | 281 ms | 336 ms (318–342) ⚠️ | < 500 ms ✅ |
| `reload.reports` | 328 ms | 341 ms | 376 ms (371–391) | < 500 ms ✅ |
| `reload.team` | 311 ms | 325 ms | 355 ms (348–376) | < 500 ms ✅ |
| `reload.settings` | 247 ms | 256 ms | 283 ms (277–308) | < 500 ms ✅ |
| `trash.open` | 73 ms (gắn DevTools) | 34 ms | 34 ms (33–37) | < 200 ms ✅ |
| Các thao tác màn còn lại (19, gồm `customer.ai-history`) | 2–22 ms | 2–24 ms | 2–23 ms | < 200 ms ✅ |
| `backup.read` / `backup.import` / `backup.export` | 814 / 43 / 422 ms | 836 / 42 / 425 ms | 835 / 43 / 438 ms | ≤ 2 000 / 500 / 1 000 ms ✅ |
| `reports.export-excel` | 27 ms | 28 ms | 20 ms | ≤ 500 ms ✅ |
| `appointments.next-month` / `next-year` | 99 / 106 ms | 100 / 108 ms | 101 / 107 ms | ≤ 300 ms; Năm − Tháng ≤ 50 ms ✅ (+7 ms) |
| `db.save` | 147 ms | 149 ms | 151 ms | ≤ 400 ms ✅ |
| `memory.js-heap` | 16,5 MB | 16,5 MB | 16,5 MB | ≤ 21 MB ✅ |
| Gọi exe → màn đầu có số liệu (LCP, 3 lần, cách T-227) | 3 526 ms (3 505–3 597) | — | 3 663 ms (3 656–3 746) | xấu hơn khi > 4 724 ms ✅ |

- **Máy hôm nay gần như hôm đo lượt 2.** Cùng exe `4217ed4`, không dòng nào ⚠️; `app.open-data` và `reload.*` lệch +6…+20 ms (≤ 7 %).
- **Phần do code** (`dae9df3` trừ `4217ed4`, cùng ngày):
  - Năm màn `reload.*` tăng +27…+35 ms, khớp chi phí `integrity_check` (PR #674: +31 ms trong Node, +34 ms trên exe).
  - `app.open-data` 5 lần mở xen kẽ: +43 ms. Số 387 ms của probe chỉ là 1 mẫu, cao hơn cả 5 lần mở (335–354 ms). Như ghi ở mốc lượt 2, số này phụ thuộc trạng thái profile WebView2.
- **Hai dòng ⚠️:**
  - `app.open-data` là chi phí có chủ ý (DR6-73, Q3 (a), Owner 17/10).
  - `reload.customers` tăng +55 ms, hơn chi phí `integrity_check` ≈ 20 ms. Phần dư này chưa rõ nguyên nhân: từ `4217ed4`, màn danh sách Khách hàng (`CustomersScreen.tsx`, `customers-view.ts`) không đổi. Màn vẫn còn cách ngưỡng 164 ms.
- **`trash.open`** đo khi đã ngắt DevTools từ T-256 (#660): 34 ms ở cả hai exe. Số 73 ms của lượt 2 đo khi gắn DevTools nên không so được.
- **Mở lần đầu:** LCP +137 ms (+4 %) so lượt 2, trong luật nhiễu. Lần mở đầu chưa có file nên không chạy `integrity_check`. Các mốc khác:
  - sinh seed 3 060 ms (3 038–3 090);
  - `p2c:data-open` 3 240 ms (3 239–3 275);
  - `p2c:db-save` 119 ms;
  - `project2c.db` 9 949 184 byte, bằng lượt 2.

### Số đo deep review lượt 3 (T-267, 20–21/10/2026)

Không thay mốc sau #656: G7 vẫn so với mốc đó. Phân tích: tổng hợp lượt 3 §7; bảng đủ: `docs/reviews/raw/2026-10-21/common-baseline.md`.

- **Máy:** Home PC `DESKTOP-KDURKJP`. **Code:** `119e2e4`, exe release 5 408 768 byte (bằng exe mốc sau #656).
- **Dữ liệu tải:** sinh ở `119e2e4`, `tables` sha256 `1c0a43fb…746d003f` (khác `1c306cfb…589591` của mốc sau #656, cùng số dòng). Script nạp vào exe qua cổng debug, đúng thao tác `e2e/perf/README.md` bước 3 (Owner cho phép 20/10); Cài đặt → Dữ liệu ghi như mốc sau #656.
- **So mốc sau #656: không dòng nào ⚠️**, mọi thao tác trong ngưỡng:
  - `app.open-data` 373 ms (mốc 387); `reload.*` 280–392 ms; `trash.open` 38 ms; 19 thao tác màn còn lại (gồm `customer.ai-history`) 2–22 ms;
  - `backup.read` / `backup.import` / `backup.export` 827 / 47 / 425 ms; `db.save` 146 ms; JS heap 16,6 MB;
  - mở lần đầu (LCP, 3 lần) 3 614 ms (mốc 3 663).
- **Dọn sạch Thùng rác** (mới, đo lần đầu):
  - exe, bấm "Backup rồi dọn sạch" → khung hình đầu có thông báo 11j: **151,8 ms** ở dữ liệu tải (113 dòng Thùng rác), 148–154 ms ở Thùng rác 1 313 dòng. Ngưỡng ≤ 500 ms (Owner chốt 21/10, ≈ 3× số đo); G7 đo tay như lượt này;
  - `trash.open` trên exe trước → sau khi dọn: 38,9 → 9,6 ms (113 dòng), 151,9 → 3,7 ms (1 313 dòng);
  - Node `purgeTrash` cả `VACUUM`: 93,8 ms (113 dòng), 109,8 ms (1 313 dòng); cỡ file −4,7 % / −89,5 %.
- **`integrity_check` theo cỡ file:** ≈ 7,5 ms / MB trong Node. Trên exe, `p2c:data-open` 366 / 453 / 546 ms ở file 14,1 / 20,0 / 25,4 MB (dữ liệu tải, rồi ×2 / ×3 KH mỗi RE); ngoại suy ≈ 16 ms / MB thì chạm 600 ms ở ≈ 28–29 MB, tức ≈ 2× cỡ file dữ liệu tải. Ngưỡng `app.open-data` ≤ 600 ms chỉ áp cho dữ liệu tải.
- **Hàm thuần trong Node:** không hàm nào xấu hơn lượt 2 cùng máy theo luật nhiễu. `listTrash` +4–6 ms là bước gốc của `KEPT_APPOINTMENTS` trong `keptRecords` mới (KNOWN #709, CL3-A29).

### Số đo deep review lượt 4 (T-318, 29–30/10/2026)

Không thay mốc sau #656: G7 vẫn so với mốc đó. Phân tích: tổng hợp lượt 4 §7; bảng đủ: `docs/reviews/raw/2026-10-31/common-baseline.md`.

- **Máy:** Home PC `DESKTOP-KDURKJP`. **Code:** `2e51e25`, exe release 5 649 408 byte (+240 640 so lượt 3; riêng `icon.ico` +71 343).
- **Dữ liệu tải:** sinh ở `2e51e25`, `tables` sha256 `ad82051b…` (khác lượt 3 chỉ ở cột `prompt_version`, cùng số dòng). Script nạp vào exe qua cổng debug như lượt 3.
- **So mốc sau #656 và so lượt 3: không dòng nào ⚠️**, mọi thao tác trong ngưỡng:
  - `app.open-data` 370 ms (mốc 387); `reload.*` 279–405 ms; `trash.open` 32 ms; các thao tác màn còn lại 2–24 ms;
  - `backup.read` / `backup.import` / `backup.export` 977 / 47 / 436 ms; `db.save` 149 ms; JS heap 16,6 MB;
  - mở lần đầu (LCP, 3 lần) 3 521 ms (mốc 3 663).
- **`backup.read` +142 ms (+17 %) so mốc**, dưới luật nhiễu. Đo theo cặp cùng lúc (exe lượt 3 ↔ lượt 4) thì +55 ms (+6,9 %): chi phí có chủ ý của luật nhập 7 (tính lại hash phiên bản KYC, K33).
- **Dọn sạch Thùng rác:** bấm "Backup rồi dọn sạch" → thông báo 11j 123,3 ms (≤ 500 ms; lượt 3: 151,8); `trash.open` trước → sau 34,1 → 2,0 ms; Node `purgeTrash` cả `VACUUM` 85,2 / 129,8 ms (113 / 1 313 dòng).
- **Bundle:** JS / CSS 2 358 427 B (−41 966 so lượt 3); `index.js` 884 698 B (−43 234: `zod/mini`); tệp khác +172 925 B (font Playfair, ba ảnh logo, favicon PNG).
- **Phát hiện P:** chỉ DR6-136. `byName` làm sắp bảng Lịch hẹn 10 255 dòng theo KH chậm từ 9,4 lên 65,2 ms trong Node (54–60 ms trên bản web): vượt luật nhiễu, dưới ngưỡng < 200 ms.

### Số đo G7, NT-HN-01 (T-348, 03/11/2026)

Lần đo nghiệm thu NT-HN-01 (`docs/testing/nghiem-thu-v1.md`) trên Home PC, so với mốc sau #656 (mốc không đổi). Lần đo trước cùng ngày, trên exe `eaa83c3`, dừng ở `appointments.select-day-month`: probe chỉ chọn lịch Đã gặp trong tháng hiện tại, mà tháng 11 chưa có. T-345…T-347 sửa probe (#984, #988, #992); lần này đo lại đủ.

- **Máy:** Home PC `DESKTOP-KDURKJP`. **Code:** `main` `233c77e` (#993). Exe release build tại máy: 5 649 408 byte (bằng lượt 4), sha256 `94443F07…68115`.
- **Dữ liệu tải:** `node tools/load-data.mjs` mặc định (neo 12/10/2026, seed 6), sinh ở `233c77e`. `tables` sha256 `e256e4f1…b345a2`, cùng số dòng như lượt 4 (lượt 4: `ad82051b…`; sau đó prompt lên `analysis@5` / `discovery@5`, #913). Sau khi nhập, Cài đặt → Dữ liệu ghi "4 team · 51 nhân sự · 1.481 KH · 10.255 lịch hẹn · 1.674 HĐ"; `project2c.db` 14 102 528 byte.
- **Cách đo:** như lượt 4, thêm bước 3 (mở lại 3 lần; lượt 4 không đo mở lại), một script chạy liền 23:02–23:08, máy rảnh, cửa sổ exe ở trên cùng:
  1. mở lần đầu 3 lần, cách T-227;
  2. thư mục mới: mở exe, nhập dữ liệu tải qua cổng debug (`e2e/perf/README.md` bước 3), đóng;
  3. mở lại trên dữ liệu tải 3 lần: chờ 12 s rồi nối CDP, đọc mốc như mở lần đầu;
  4. mở lại lần nữa, nối probe ngay: probe sau T-347, `PERF_RUNS=5`, `PERF_BASE=docs/metrics/phase-6-baseline/perf-home-pc-sau-656.json`. Kỳ Năm dùng năm 2026 (`Lịch năm 2026, 0 back: 79 met`), kỳ Tháng dùng tháng 10/2026 (`Lịch tháng 10/2026, 1 back: 10 days met`);
  5. Dọn sạch Thùng rác một lần trên cùng exe, đo tay như lượt 3, lượt 4: nút được đánh dấu, trang tự bấm sau khi đã ngắt CDP.
- **File JSON của probe, log:** giữ ngoài repo trên Home PC (`C:\workspace\g7-home-pc\lan-2\`), như lượt 3, lượt 4.

**Kết quả: không dòng nào ⚠️ so mốc sau #656, mọi thao tác trong ngưỡng.**

Bảng probe in ra, cột Nền là mốc sau #656 (`dae9df3`). Cột Ngưỡng theo bảng "Thời gian thao tác" và "Bộ nhớ webview" ở trên:

| Thao tác | Lần | Trung vị | Min | Max | Nền | Δ (⚠️ = xấu hơn theo luật nhiễu) | Ngưỡng |
|---|---|---|---|---|---|---|---|
| `app.open-data` | 1 | 320 ms | 320 ms | 320 ms | 387 ms | −67 ms (−17%) | ≤ 600 ms ✅ |
| `backup.read` | 5 | 975 ms | 962 ms | 987 ms | 835 ms | +140 ms (+17%) | ≤ 2 000 ms ✅ |
| `backup.import` | 5 | 44 ms | 37 ms | 50 ms | 43 ms | +2 ms (+4%) | ≤ 500 ms ✅ |
| `db.save` | 15 | 148 ms | 144 ms | 154 ms | 151 ms | −3 ms (−2%) | ≤ 400 ms ✅ |
| `reload.overview` | 5 | 395 ms | 391 ms | 450 ms | 398 ms | −3 ms (−1%) | < 500 ms ✅ |
| `reload.appointments` | 5 | 385 ms | 385 ms | 388 ms | 391 ms | −5 ms (−1%) | < 500 ms ✅ |
| `reload.customers` | 5 | 308 ms | 307 ms | 320 ms | 336 ms | −28 ms (−8%) | < 500 ms ✅ |
| `reload.reports` | 5 | 367 ms | 364 ms | 379 ms | 376 ms | −10 ms (−3%) | < 500 ms ✅ |
| `reload.team` | 5 | 350 ms | 350 ms | 379 ms | 355 ms | −4 ms (−1%) | < 500 ms ✅ |
| `reload.settings` | 5 | 280 ms | 276 ms | 292 ms | 283 ms | −3 ms (−1%) | < 500 ms ✅ |
| `appointments.period-day` | 5 | 6 ms | 6 ms | 14 ms | 8 ms | −2 ms (−28%) | < 200 ms ✅ |
| `appointments.period-week` | 5 | 11 ms | 11 ms | 13 ms | 12 ms | −1 ms (−6%) | < 200 ms ✅ |
| `appointments.period-month` | 5 | 5 ms | 5 ms | 5 ms | 13 ms | −9 ms (−65%) | < 200 ms ✅ |
| `appointments.period-year` | 5 | 10 ms | 10 ms | 12 ms | 17 ms | −7 ms (−40%) | < 200 ms ✅ |
| `appointments.sort-date-asc` | 5 | 18 ms | 17 ms | 20 ms | 17 ms | +0 ms (+2%) | < 200 ms ✅ |
| `appointments.sort-date-desc` | 5 | 12 ms | 11 ms | 12 ms | 11 ms | +0 ms (+1%) | < 200 ms ✅ |
| `appointments.select-row-year` | 5 | 6 ms | 6 ms | 8 ms | 6 ms | +0 ms (+5%) | < 200 ms ✅ |
| `appointments.select-day-month` | 5 | 7 ms | 3 ms | 7 ms | 9 ms | −2 ms (−26%) | < 200 ms ✅ |
| `appointments.select-row-month` | 5 | 5 ms | 5 ms | 6 ms | 7 ms | −2 ms (−35%) | < 200 ms ✅ |
| `customers.view-table` | 5 | 20 ms | 19 ms | 24 ms | 20 ms | +0 ms (+0%) | < 200 ms ✅ |
| `customers.sort-name` | 5 | 23 ms | 14 ms | 25 ms | 23 ms | 0 ms (−1%) | < 200 ms ✅ |
| `customer.open-ai` | 5 | 20 ms | 19 ms | 23 ms | 19 ms | +1 ms (+5%) | < 200 ms ✅ |
| `customer.ai-history` | 5 | 2 ms | 2 ms | 8 ms | 2 ms | 0 ms (−5%) | < 200 ms ✅ |
| `overview.filter-year` | 5 | 17 ms | 16 ms | 21 ms | 16 ms | +1 ms (+8%) | < 200 ms ✅ |
| `overview.filter-month` | 5 | 14 ms | 13 ms | 15 ms | 14 ms | 0 ms (−1%) | < 200 ms ✅ |
| `reports.filter-year` | 5 | 10 ms | 10 ms | 14 ms | 10 ms | +0 ms (+0%) | < 200 ms ✅ |
| `reports.filter-month` | 5 | 10 ms | 10 ms | 11 ms | 10 ms | +0 ms (+3%) | < 200 ms ✅ |
| `reports.table-re` | 5 | 17 ms | 17 ms | 22 ms | 17 ms | +0 ms (+1%) | < 200 ms ✅ |
| `trash.kind-appointments` | 5 | 9 ms | 7 ms | 12 ms | 6 ms | +3 ms (+46%) | < 200 ms ✅ |
| `memory.js-heap` | 1 | 16,7 MB | 16,7 MB | 16,7 MB | 16,5 MB | +0,2 MB (+1%) | ≤ 21 MB ✅ |
| `trash.open` | 5 | 33 ms | 31 ms | 44 ms | 34 ms | −1 ms (−4%) | < 200 ms ✅ |
| `reports.export-excel` | 5 | 25 ms | 22 ms | 74 ms | 20 ms | +5 ms (+25%) | ≤ 500 ms ✅ |
| `backup.export` | 5 | 435 ms | 425 ms | 451 ms | 438 ms | −3 ms (−1%) | ≤ 1 000 ms ✅ |
| `appointments.next-month` | 5 | 112 ms | 110 ms | 114 ms | 101 ms | +11 ms (+11%) | ≤ 300 ms ✅ |
| `appointments.next-year` | 5 | 109 ms | 106 ms | 111 ms | 107 ms | +2 ms (+1%) | ≤ 300 ms ✅; Năm − Tháng −3 ms ≤ 50 ms ✅ |

Đo ngoài probe (trung vị, min–max của 3 lần, trừ khi ghi khác):

| Thao tác | G7 `233c77e` | Mốc sau #656 `dae9df3` | Ngưỡng |
|---|---|---|---|
| Mở lần đầu: gọi exe → màn đầu có số liệu (LCP, cách T-227) | 3 420 ms (3 408–3 462) | 3 663 ms (3 656–3 746) | xấu hơn khi > 4 724 ms ✅ |
| Mở lần đầu: sinh seed / `p2c:data-open` / `p2c:db-save` | 2 847 / 2 994 / 123 ms | 3 060 / 3 240 / 119 ms | — |
| Mở lại trên dữ liệu tải: gọi exe → màn đầu có số liệu (LCP) | 617 ms (605–625) | — (chưa đo cách này) | ≤ 1 s ✅ |
| Mở lại: `p2c:data-open` | 317 ms (316–326) | 351 ms (335–354; 5 lần mở xen kẽ) | ≤ 600 ms ✅ |
| Dọn sạch Thùng rác: bấm "Backup rồi dọn sạch" → thông báo 11j (1 lần) | 130,5 ms (lưu file 150,4 ms) | — (lượt 4: 123,3 ms) | ≤ 500 ms ✅ |
| `trash.open` trước → sau khi dọn (3 lần mỗi bên) | 30,6 → 1,9 ms | — (lượt 4: 34,1 → 2,0 ms) | < 200 ms ✅ |

- **`backup.read` +140 ms (+17 %)**, dưới luật nhiễu. Bằng mức lượt 4 (+142 ms): chi phí có chủ ý của luật nhập 7 (tính lại hash phiên bản KYC, K33).
- **Các dòng tăng khác đều dưới luật nhiễu** (phải quá 20 % **và** quá 10 ms). Tăng nhiều nhất: `appointments.next-month` +11 ms (+11 %), `reports.export-excel` +5 ms (+25 %), `trash.kind-appointments` +3 ms (+46 %).
- **`app.open-data` 320 ms** chỉ là 1 mẫu (mốc 387 ms). Như ghi ở mốc lượt 2, số này phụ thuộc trạng thái profile WebView2; 3 lần mở lại ở bảng trên ra 317 ms.
- **Mở lại** tính từ lúc gọi exe, như mở lần đầu, nên gồm cả lúc khởi động tiến trình và tạo cửa sổ. Ngưỡng ≤ 1 s là ngưỡng "Mở app lại" của bảng "Thời gian thao tác" (Owner bấm giờ ở `b139d8a`).
- **Dọn sạch** xóa hẳn 113 dòng Thùng rác của dữ liệu tải: 15 KH (kèm 83 lịch hẹn · 5 HĐ · 49 ghi chú KYC · 1 phân tích AI) · 76 lịch hẹn · 18 HĐ · 3 nhân sự · 1 team. Thêm một file backup mới; `project2c.db` 14 102 528 → 13 438 976 byte; Nội dung ở Cài đặt → Dữ liệu trước / sau không đổi.

Kích thước (`node tools/size-report.mjs --compare docs/metrics/phase-6-baseline/size.json` sau `pnpm build:exe`, cùng máy):

| Mục | `b139d8a` (mốc) | Lượt 4 `2e51e25` | **G7 `233c77e`** |
|---|---:|---:|---:|
| `project2c.exe` (byte) | 5 414 400 | 5 649 408 | 5 649 408 |
| Bundle JS / CSS, thô (byte) | 2 364 283 | 2 358 427 | 2 366 449 |
| — `assets/index.js` | 891 942 | 884 698 | 892 177 |
| — `assets/index.css` | 28 364 | 29 752 | 30 295 |
| Tệp khác: wasm, font, ảnh… (byte) | 849 196 | 1 022 121 | 1 022 121 |
| Dòng code sản phẩm / test | 32 216 / 37 991 | 37 766 / 52 911 | 39 055 / 55 734 |

- **So lượt 4:** exe và tệp khác giữ nguyên cỡ. Bundle JS / CSS +8 022 B (`index.js` +7 479, `index.css` +543), sản phẩm +1 289 dòng, test +2 823 dòng: đợt sửa lượt 4 (T-319…T-328), đợt sửa sổ OPEN (T-329…T-342) và phần sửa probe (T-345…T-347, chỉ test). Không file CSS nào đổi: `index.css` tăng vì lớp Tailwind mới của các phần sửa giao diện (vd. tên dài xuống dòng, T-325, T-331).
- **So `b139d8a`:** exe +235 008 B là phần tăng của lượt 4 (+240 640 so lượt 3, trong đó `icon.ico` +71 343) trừ 5 632 B exe lượt 3 nhỏ hơn `b139d8a`; tệp khác +172 925 B là font Playfair, ba ảnh logo, favicon PNG. Cả hai đã ghi ở mục "Số đo deep review lượt 4".

### Số đo deep review lượt 5 (T-362, 04–05/11/2026)

Không thay mốc sau #656: G7 vẫn so với mốc đó. Phân tích: tổng hợp lượt 5 §7; bảng đủ: `docs/reviews/raw/2026-11-05/common-baseline.md`.

- **Máy:** Home PC `DESKTOP-KDURKJP`. **Code:** `37a80b6` (code trùng exe ứng viên L3 `3d237b0`), exe release build tại máy 5 649 408 byte (bằng lượt 4 và G7).
- **Dữ liệu tải:** sinh ở `37a80b6`, `tables` sha256 `e256e4f1…` = G7. So `2e51e25` chỉ khác `ai_analyses.prompt_version` (`@4` → `@5`, #913).
- **Cách đo:** script của G7, một lượt liền, như mục "Số đo G7, NT-HN-01": mở lần đầu 3 lần, nhập dữ liệu tải, mở lại 3 lần, probe (`PERF_RUNS=5`, kỳ Năm 2026, kỳ Tháng 10/2026), Dọn sạch một lần.
- **So mốc sau #656, so G7 và so lượt 4: không dòng nào ⚠️**, mọi thao tác trong ngưỡng:
  - `app.open-data` 330 ms; `reload.*` 285–407 ms; `trash.open` 33 ms; các thao tác màn còn lại 2–24 ms;
  - `backup.read` / `backup.import` / `backup.export` 983 / 50 / 438 ms; `db.save` 150 ms; JS heap 16,7 MB;
  - `appointments.next-month` / `next-year` 111 / 108 ms;
  - mở lần đầu (LCP) 3 535 ms (mốc 3 663, G7 3 420); mở lại (LCP) 710 ms (G7 617; luật nhiễu > 740).
- **Lần lưu DB đầu của lần mở đầu** 150 ms (mốc 119, G7 123): quá luật nhiễu ở mốc phụ này. Đo xen kẽ exe lượt 4 ↔ exe `37a80b6` cùng lúc: 188,5 / 185,1 ms. Chênh là do máy / thư mục lúc đo, không do code; đường lưu không đổi từ G7.
- **Dọn sạch Thùng rác:** bấm "Backup rồi dọn sạch" → thông báo 11j 128,0 ms (≤ 500 ms; lượt 4: 123,3; G7: 130,5); `trash.open` trước → sau 30,1 → 2,0 ms; Node `purgeTrash` cả `VACUUM` 88,5 / 117,5 ms (113 / 1 313 dòng).
- **Bundle:** JS / CSS 2 366 456 B (+8 029 so lượt 4, +7 so G7); `index.js` 892 184 B, trong đó `packages/ai` +5 607 B (Mock trích xuất, G5 `@5`); `index.css` 30 295 B (+543); tệp khác 1 022 121 B (=). Mọi chunk dependency trùng từng byte lượt 4.
- **`byName` (DR6-136 đã sửa):** sắp 10 255 lịch hẹn theo KH trong Node 11,2–12,2 ms (lượt 4: 65,2; trước #828: 9,4).
- **Phát hiện P:** chỉ DR6-165. Mock trích xuất sau T-330 / T-336 chậm hơn `2e51e25` quá luật nhiễu, dưới ngưỡng < 200 ms: lần gọi đầu của tiến trình 9,2 → 28,5 ms; cả bộ 3 551 ghi chú thật 62,2 → 103,5 ms; lần bấm AI trích xuất đầu trên màn 31 → 53 ms.

#### Mốc Mock trích xuất (DR6-165, T-370)

Owner 05/11 chọn Q2 (a) của tổng hợp lượt 5: chấp nhận chi phí, không đổi code. Lần bấm AI trích xuất đầu của mỗi phiên app thêm ≈ 20 ms trên thao tác ≈ 30–50 ms; các lần sau ≈ +0,01 ms. Mock chỉ cho demo, e2e và máy chưa có key.

Ba số dưới là **mốc so cho lần đo sau**: xấu hơn khi quá luật nhiễu so với mốc này (quá 20 % **và** quá 10 ms). Ngưỡng thao tác màn < 200 ms giữ nguyên.

| Thao tác | Mốc (`37a80b6`) | `2e51e25` | Ngưỡng |
|---|---|---|---|
| Lần gọi đầu của tiến trình: ghi chú RE dài nhất của dữ liệu tải (173 ký tự), mỗi lần một tiến trình mới, 9 tiến trình mỗi bản, xen kẽ | 28,5 ms | 9,2 ms | < 200 ms ✅ |
| Cả bộ 3 551 ghi chú RE của dữ liệu tải (cộng seed 3 ngày neo), cùng tiến trình, 7 vòng xen kẽ | 103,5 ms (≈ 0,03 ms / ghi chú) | 62,2 ms | < 200 ms mỗi ghi chú ✅ |
| Lần bấm AI trích xuất đầu trên màn (Edge, bản dựng web, ghi chú 4 503 ký tự) | 53 ms | 31 ms (lượt 4, cùng máy) | < 200 ms ✅ |

- **Máy:** Home PC `DESKTOP-KDURKJP`, Node v24.20.0. **Nguồn:** `docs/reviews/raw/2026-11-05/claude/C.md` §6.2 (CLR5-C2).
- **Số tuyệt đối đổi giữa các lần chạy** (cả bộ, cùng code `packages/ai`: 103,5 ms ở lượt 5, 73,7 ms ở thân PR #1066 cùng máy). Hai dòng Node nên đo bản mới xen kẽ với `37a80b6` trong cùng lần chạy, rồi áp luật nhiễu lên cặp đó (như tổng hợp lượt 5 §7.2).
- **Sau mốc:** T-365 (#1066) sửa Mock ("nhỏ bé" của con đã mất, gạch "–"). Thân PR đo xen kẽ trước / sau, trong luật nhiễu: lần gọi đầu 28,47 → 28,49 ms, cả bộ 73,69 → 75,10 ms.

### Số đo deep review lượt 6 (T-389, 07/11/2026)

Không thay mốc sau #656. Phân tích: tổng hợp lượt 6 §7; bảng đủ: `docs/reviews/raw/2026-11-08/common-baseline.md`.

- **Máy:** Home PC `DESKTOP-KDURKJP`. **Code:** `5b1328a` (SHA ghim lượt 6, đóng băng K49), exe release build tại máy 5 649 408 byte (bằng lượt 5, lượt 4, G7).
- **Dữ liệu tải:** sinh ở `5b1328a`, `tables` sha256 = lượt 5 / G7.
- **So mốc sau #656, so G7 và so lượt 5: không dòng nào ⚠️**, mọi thao tác trong ngưỡng:
  - `app.open-data` 364 ms; `reload.*` 281–406 ms; các thao tác màn còn lại 4–33 ms;
  - `backup.read` / `backup.import` / `backup.export` 979 / 44 / 427 ms; `db.save` 147 ms; JS heap 16,8 MB;
  - `appointments.next-month` / `next-year` 109 / 107 ms;
  - mở lần đầu (LCP) 3 612 ms (mốc 3 663, G7 3 420, lượt 5 3 535); mở lại (LCP) 688 ms (G7 617; luật nhiễu > 740).
- **Dọn sạch Thùng rác:** bấm → thông báo 11j 120,5 ms (≤ 500 ms; lượt 5: 128,0).
- **Bundle:** JS / CSS 2 369 229 B (+2 773 so lượt 5, +0,12 %); `index.js` 894 865 B, ≈ 2 / 3 phần tăng là tên nút / dòng lý do của Thùng rác (họ DR6-160); `index.css` 30 387 B (+92); tệp khác 1 022 121 B (=). Mọi chunk dependency trùng từng byte lượt 5.
- **Hàm thuần trong Node** (A/B xen kẽ với `37a80b6`): `searchText` (T-377) làm mỗi phím ở ô KH của 6b và ô tìm của Thùng rác chậm ≈ 1,7×, ≤ 12,8 ms ở ca xấu nhất; DR6-165 trên màn trung vị 49 ms (mốc 53). Không dòng nào > 20 % và > 10 ms.
- **Phát hiện P:** không.

### Số đo G7, nghiệm thu L4 (T-401, 09/11/2026)

Lần đo của nghiệm thu L4 (`docs/testing/nghiem-thu-v1.md`, Issue #1172) trên **chính exe phát hành v1.0**, so mốc sau #656 (mốc không đổi). Các lần đo trước dùng exe build tại máy.

- **Máy:** Home PC `DESKTOP-KDURKJP`. **Exe:** artifact CI run 42500990001 của `a1e6a20` (code cuối của `main`; sau đó chỉ đổi tài liệu), 5 652 992 byte, sha256 `F5AA5A6B…C1A8`.
- **Dữ liệu tải:** `node tools/load-data.mjs` mặc định (neo 12/10/2026, seed 6), sinh ở `ceab9ad` (code trùng `a1e6a20`). `tables` sha256 `360d59f8…f4d195`, cùng số dòng như G7. Khác lượt 6 vì `ai_analyses.prompt_version` nay là `analysis@6` / `discovery@6` (T-392). Sau khi nhập, Cài đặt → Dữ liệu ghi "4 team · 51 nhân sự · 1.481 KH · 10.255 lịch hẹn · 1.674 HĐ"; `project2c.db` 14 102 528 byte (bằng G7).
- **Cách đo:** script của G7 (`run-exe.ps1`), một lượt liền 00:50–00:56, máy rảnh, cửa sổ exe ở trên cùng: mở lần đầu 3 lần; nhập dữ liệu tải; mở lại 3 lần; probe `PERF_RUNS=5`, `PERF_BASE` mốc sau #656, kỳ Năm 2026 (`Lịch năm 2026, 0 back: 79 met`), kỳ Tháng 10/2026 (`Lịch tháng 10/2026, 1 back: 10 days met`); Dọn sạch một lần.
- **Kích thước:** `pnpm build:exe` rồi `node tools/size-report.mjs --compare docs/metrics/phase-6-baseline/size.json` ở `ceab9ad`. Exe build tại máy cùng cỡ exe CI (5 652 992 byte), khác sha256.
- **File JSON của probe, log:** giữ ngoài repo trên Home PC (`C:\workspace\g7-home-pc\l4\`), như các lần trước.

**Kết quả: không dòng nào ⚠️ so mốc sau #656, mọi thao tác trong ngưỡng.**

Bảng probe in ra, cột Nền là mốc sau #656 (`dae9df3`). Cột Ngưỡng theo bảng "Thời gian thao tác" và "Bộ nhớ webview" ở trên:

| Thao tác | Lần | Trung vị | Min | Max | Nền | Δ (⚠️ = xấu hơn theo luật nhiễu) | Ngưỡng |
|---|---|---|---|---|---|---|---|
| `app.open-data` | 1 | 369 ms | 369 ms | 369 ms | 387 ms | −18 ms (−5%) | ≤ 600 ms ✅ |
| `backup.read` | 5 | 994 ms | 985 ms | 1028 ms | 835 ms | +159 ms (+19%) | ≤ 2 000 ms ✅ |
| `backup.import` | 5 | 51 ms | 41 ms | 54 ms | 43 ms | +8 ms (+19%) | ≤ 500 ms ✅ |
| `db.save` | 15 | 151 ms | 149 ms | 162 ms | 151 ms | 0 ms (+0%) | ≤ 400 ms ✅ |
| `reload.overview` | 5 | 406 ms | 403 ms | 473 ms | 398 ms | +8 ms (+2%) | < 500 ms ✅ |
| `reload.appointments` | 5 | 394 ms | 388 ms | 403 ms | 391 ms | +3 ms (+1%) | < 500 ms ✅ |
| `reload.customers` | 5 | 317 ms | 316 ms | 327 ms | 336 ms | −19 ms (−6%) | < 500 ms ✅ |
| `reload.reports` | 5 | 373 ms | 372 ms | 388 ms | 376 ms | −3 ms (−1%) | < 500 ms ✅ |
| `reload.team` | 5 | 357 ms | 356 ms | 370 ms | 355 ms | +2 ms (+1%) | < 500 ms ✅ |
| `reload.settings` | 5 | 285 ms | 283 ms | 305 ms | 283 ms | +2 ms (+1%) | < 500 ms ✅ |
| `appointments.period-day` | 5 | 5 ms | 4 ms | 7 ms | 8 ms | −4 ms (−45%) | < 200 ms ✅ |
| `appointments.period-week` | 5 | 16 ms | 5 ms | 17 ms | 12 ms | +4 ms (+37%) | < 200 ms ✅ |
| `appointments.period-month` | 5 | 17 ms | 12 ms | 17 ms | 13 ms | +3 ms (+26%) | < 200 ms ✅ |
| `appointments.period-year` | 5 | 10 ms | 10 ms | 13 ms | 17 ms | −7 ms (−39%) | < 200 ms ✅ |
| `appointments.sort-date-asc` | 5 | 18 ms | 17 ms | 22 ms | 17 ms | +1 ms (+3%) | < 200 ms ✅ |
| `appointments.sort-date-desc` | 5 | 13 ms | 12 ms | 13 ms | 11 ms | +1 ms (+11%) | < 200 ms ✅ |
| `appointments.select-row-year` | 5 | 6 ms | 6 ms | 9 ms | 6 ms | +1 ms (+8%) | < 200 ms ✅ |
| `appointments.select-day-month` | 5 | 7 ms | 3 ms | 7 ms | 9 ms | −2 ms (−26%) | < 200 ms ✅ |
| `appointments.select-row-month` | 5 | 5 ms | 5 ms | 5 ms | 7 ms | −2 ms (−33%) | < 200 ms ✅ |
| `customers.view-table` | 5 | 20 ms | 14 ms | 21 ms | 20 ms | +0 ms (+1%) | < 200 ms ✅ |
| `customers.sort-name` | 5 | 23 ms | 22 ms | 24 ms | 23 ms | +0 ms (+1%) | < 200 ms ✅ |
| `customer.open-ai` | 5 | 21 ms | 19 ms | 23 ms | 19 ms | +2 ms (+8%) | < 200 ms ✅ |
| `customer.ai-history` | 5 | 9 ms | 2 ms | 11 ms | 2 ms | +7 ms (+330%) | < 200 ms ✅ |
| `overview.filter-year` | 5 | 17 ms | 16 ms | 21 ms | 16 ms | +2 ms (+10%) | < 200 ms ✅ |
| `overview.filter-month` | 5 | 15 ms | 14 ms | 16 ms | 14 ms | +1 ms (+5%) | < 200 ms ✅ |
| `reports.filter-year` | 5 | 9 ms | 9 ms | 10 ms | 10 ms | −1 ms (−6%) | < 200 ms ✅ |
| `reports.filter-month` | 5 | 10 ms | 9 ms | 10 ms | 10 ms | 0 ms (−1%) | < 200 ms ✅ |
| `reports.table-re` | 5 | 17 ms | 17 ms | 18 ms | 17 ms | +0 ms (+0%) | < 200 ms ✅ |
| `trash.kind-appointments` | 5 | 6 ms | 6 ms | 17 ms | 6 ms | +0 ms (+7%) | < 200 ms ✅ |
| `memory.js-heap` | 1 | 16,8 MB | 16,8 MB | 16,8 MB | 16,5 MB | +0,3 MB (+2%) | ≤ 21 MB ✅ |
| `trash.open` | 5 | 33 ms | 33 ms | 36 ms | 34 ms | −1 ms (−3%) | < 200 ms ✅ |
| `reports.export-excel` | 5 | 27 ms | 17 ms | 78 ms | 20 ms | +7 ms (+37%) | ≤ 500 ms ✅ |
| `backup.export` | 5 | 457 ms | 445 ms | 471 ms | 438 ms | +19 ms (+4%) | ≤ 1 000 ms ✅ |
| `appointments.next-month` | 5 | 115 ms | 112 ms | 116 ms | 101 ms | +14 ms (+14%) | ≤ 300 ms ✅ |
| `appointments.next-year` | 5 | 112 ms | 111 ms | 117 ms | 107 ms | +5 ms (+5%) | ≤ 300 ms ✅; Năm − Tháng −3 ms ≤ 50 ms ✅ |

Đo ngoài probe (trung vị, min–max của 3 lần, trừ khi ghi khác):

| Thao tác | L4 `a1e6a20` (exe CI) | G7 `233c77e` | Mốc sau #656 `dae9df3` | Ngưỡng |
|---|---|---|---|---|
| Mở lần đầu: gọi exe → màn đầu có số liệu (LCP, cách T-227) | 3 645 ms (3 622–3 654) | 3 420 ms | 3 663 ms | xấu hơn khi > 4 724 ms ✅ |
| Mở lần đầu: sinh seed / `p2c:data-open` / `p2c:db-save` | 3 039 / 3 223 / 123 ms | 2 847 / 2 994 / 123 ms | 3 060 / 3 240 / 119 ms | — |
| Mở lại trên dữ liệu tải: gọi exe → màn đầu có số liệu (LCP) | 717 ms (710–739) | 617 ms (605–625) | — | ≤ 1 s ✅ |
| Mở lại: `p2c:data-open` | 375 ms (375–380) | 317 ms (316–326) | 351 ms (335–354; 5 lần mở xen kẽ) | ≤ 600 ms ✅ |
| Dọn sạch Thùng rác: bấm "Backup rồi dọn sạch" → thông báo 11j (1 lần) | 124,0 ms (lưu file 152,7 ms) | 130,5 ms | — | ≤ 500 ms ✅ |
| `trash.open` trước → sau khi dọn (3 lần mỗi bên) | 34,1 → 2,0 ms | 30,6 → 1,9 ms | — | < 200 ms ✅ |

- **`backup.read` +159 ms (+19 %)**, dưới luật nhiễu, cùng mức G7 (+140 ms) và lượt 4 (+142 ms): chi phí có chủ ý của luật nhập 7 (tính lại hash phiên bản KYC, K33).
- **Mở lại chậm hơn G7** (LCP +100 ms, +16 %; `p2c:data-open` +58 ms, +18 %), dưới luật nhiễu, ngang lượt 5 (LCP 710 ms) và lượt 6 (688 ms). So mốc sau #656, `p2c:data-open` +24 ms (+7 %).
- **Các dòng tăng khác của probe đều dưới luật nhiễu** (phải quá 20 % **và** quá 10 ms). Tăng nhiều nhất: `backup.export` +19 ms (+4 %), `appointments.next-month` +14 ms (+14 %), `reports.export-excel` +7 ms (+37 %), `customer.ai-history` +7 ms (+330 %, từ 2 ms).
- **Dọn sạch** xóa hẳn 113 dòng Thùng rác của dữ liệu tải như G7; `project2c.db` 14 102 528 → 13 438 976 byte (bằng G7); Nội dung ở Cài đặt → Dữ liệu trước / sau không đổi.

Kích thước (cùng máy):

| Mục | `b139d8a` (mốc) | G7 `233c77e` | Lượt 6 `5b1328a` | **L4 `a1e6a20`** |
|---|---:|---:|---:|---:|
| `project2c.exe` (byte) | 5 414 400 | 5 649 408 | 5 649 408 | 5 652 992 |
| Bundle JS / CSS, thô (byte) | 2 364 283 | 2 366 449 | 2 369 229 | 2 370 258 |
| — `assets/index.js` | 891 942 | 892 177 | 894 865 | 895 894 |
| — `assets/index.css` | 28 364 | 30 295 | 30 387 | 30 387 |
| Tệp khác: wasm, font, ảnh… (byte) | 849 196 | 1 022 121 | 1 022 121 | 1 022 121 |
| Dòng code sản phẩm / test | 32 216 / 37 991 | 39 055 / 55 734 | — | 39 604 / 57 484 |

- **So lượt 6:** exe +3 584 B; bundle JS / CSS +1 029 B, nằm cả ở `index.js` (đợt sửa lượt 6, T-390…T-399); `index.css` và tệp khác giữ nguyên.
- **So `b139d8a`:** exe +238 592 B, bundle +5 975 B, tệp khác +172 925 B (font Playfair, ba ảnh logo, favicon PNG, đã ghi ở mục "Số đo deep review lượt 4").

### Số đo dữ liệu 5× / 10× (T-485, 21/11/2026)

Số đo để Owner quyết có viết ADR lưu trữ cho dữ liệu lớn trước B1a (#1441) hay không (`docs/PROJECT-STATE.md` mục 2026-11-12, điểm 4–5; ngày 21/11 Owner chọn "Đo trước, rồi ADR"). Cách lưu hiện nay theo ADR-0016: cả DB nằm trong bộ nhớ WebAssembly của sql.js trong webview, mỗi lần ghi thì ghi cả file qua Rust.

- **Máy:** Home PC `DESKTOP-KDURKJP` (i9-12900K, 32 GB RAM, Windows 11 Pro 26200). Đo một lượt liền 20:45–21:10 theo thứ tự 1×, 5×, 10×, rồi 1× lần nữa (số 1× trong các bảng dưới là của lần sau), máy rảnh, không phiên Claude nào khác chạy. Cửa sổ exe được đặt luôn ở trên cùng khi probe chạy.
- **Exe:** build release tại máy (`pnpm build:exe`) ở `75b7e14`, code app trùng `3a34861` (T-482). File 5 536 256 byte, sha256 `DD14DE17…C32E`. Exe chạy portable ở `C:\perf-scale\` (có `Project2C-data\`). Cả ba cỡ dùng chung một exe.
- **Dữ liệu:** `node tools/load-data.mjs --scale <n>` (neo 12/10/2026, seed 6). `--scale` nhân **số team**; mỗi team giữ như 1×: 11 RM, mỗi RM 34 KH và gặp 4 ngày một tuần, lịch sử 365 ngày.
  - Vì sao nhân số team: lịch hẹn của một RM đến từ số ngày gặp trong tuần, không từ số KH. Nhân số KH mỗi RM thì KH lên 5× mà lịch hẹn vẫn ≈ 1×.
  - `--scale 1` cho đúng hash `tables` như `main` lúc đó (`7abd010f…`). `--scale 20` vẫn sinh được (244 s, file ≈ 321 MB), nhưng không đo trên exe.
  - Hash `7abd010f…` và mọi số 1× / 5× / 10× của mục này thuộc dữ liệu tải trước PR #1495 (T-500): ngày neo mặc định của lệnh dữ liệu tải có lịch sử bắt đầu Chủ Nhật, nên từ T-500 tuần gặp dời một ngày và dữ liệu đổi; sau đó dữ liệu giả lập còn đổi thêm (vd. bảng `team_targets`, `settings` mới có dòng). Dữ liệu 1× sinh lại ở `main` `a78b7fe` (T-523, mục "Mở lại trên exe của `main`" dưới): `tables` sha256 `42e6e6e2…2a0215`, file 16 437 916 byte.
- **Cách nạp:**
  - 1× và 5×: Nhập backup.
  - 10×: file backup 160,7 MB, quá trần nhập 100 MB (`MAX_BACKUP_BYTES`), nên nạp bằng `project2c.db` như câu báo `settings.backup.exportTooLarge` của app chỉ. Đóng exe, chép file DB cùng mốc, seed và cỡ vào `Project2C-data\`, rồi mở lại.
  - File DB 10× sinh bằng `.local/make-db.mjs` (không commit; mã ở cuối mục). Hash bảng của nó trùng file backup 10× (`32e7f36f…`).
  - File DB sinh thẳng như vậy lớn hơn file DB sau khi nhập ≈ 3 %: ở 5× là 71 974 912 so với 69 992 448 byte.
- **Cách đo:**
  - Mỗi cỡ: nạp dữ liệu → mở lạnh 3 lần (cách T-227: chờ rồi mới nối CDP, đọc `p2c:data-open` và LCP) → mở lại exe → probe T-218 `PERF_RUNS=5`.
  - Kỳ đo: Năm 2026, Tháng 10/2026 (`1 back`) ở cả ba cỡ.
  - Ở 10×, probe bỏ `backup.read`, `backup.import`, `backup.export` (file quá trần), nên `db.save` chỉ có 10 lần lưu khi tạo lịch hẹn. Hai lời từ chối backup ở 10× đo riêng một lần, bằng script nối CDP như probe.
  - Probe chọn file backup theo đường dẫn qua lệnh CDP `DOM.setFileInputFiles`, vì `setInputFiles` của Playwright từ chối file trên 50 MB. Đo lại 1× sau khi đổi: `backup.read` 973 ms, lần trước bằng `setInputFiles` 972 ms.
- **File JSON:** `docs/metrics/phase-6-scale/perf-x1.json`, `perf-x5.json`, `perf-x10.json` (probe); `scale.json` (số dòng, cỡ file, mở lạnh, lời từ chối ở 10×, chuyển màn bằng sidebar, số `.dmg`).

**Kết quả: thao tác màn của probe vẫn dưới 200 ms ở cả 10×. Riêng chuyển sang Team & nhân sự (đo thêm, bảng dưới) tăng gần bình phương và vượt 200 ms ở 10×. Mọi việc đụng tới cả file DB (mở, màn đầu sau tải lại, lưu, nhập / xuất backup) vượt ngưỡng ngay từ 5×. Từ ≈ 6,5× thì backup không nhập, không xuất được.**

Dữ liệu và file:

| Mục | 1× | 5× | 10× |
|---|---:|---:|---:|
| KH / lịch hẹn / HĐ trong file (gồm Thùng rác) | 1 496 / 10 414 / 1 697 | 7 480 / 51 923 / 8 641 | 14 960 / 103 939 / 17 675 |
| Nhân sự / team trong file | 54 / 5 | 246 / 21 | 486 / 41 |
| Cài đặt → Dữ liệu → Nội dung (chữ app hiện) | 4 team · 51 nhân sự · 1,481 KH · 10,255 lịch hẹn · 1,674 HĐ | 20 team · 243 nhân sự · 7,405 KH · 51,135 lịch hẹn · 8,493 HĐ | 40 team · 483 nhân sự · 14,810 KH · 102,181 lịch hẹn · 17,329 HĐ |
| File backup `.p2cbackup` (byte) | 16 034 598 | 80 175 289 | 160 675 566 (quá trần 104 857 600) |
| `project2c.db` (byte) | 14 102 528 | 69 992 448 | 144 723 968 (sinh thẳng) |
| Sinh dữ liệu trong Node (`load-data.mjs`) | 6,3 s | 33,6 s | 89,5 s |

Bảng probe: trung vị, min–max trong ngoặc (5 lần; `db.save` 15 lần ở 1× / 5×, 10 lần ở 10×; `app.open-data` và `memory.*` 1 lần). **Đậm ❌** là vượt ngưỡng của bảng "Thời gian thao tác" và "Bộ nhớ webview" ở trên (Owner chốt 13/10). Hai dòng `memory.webview-*` là số đo mới (T-485), chưa có ngưỡng. Riêng 1× và 5×, probe nhập backup 5 lần trước khi đo bộ nhớ; bộ nhớ WebAssembly không co lại sau lần nhập, nên số renderer ở hai cỡ này gồm cả đỉnh lúc nhập.

| Thao tác | Đơn vị | Ngưỡng | 1× | 5× | 10× |
|---|---|---|---:|---:|---:|
| `app.open-data` | ms | ≤ 600 | 315 | **1 093** ❌ | **2 137** ❌ |
| `backup.read` | ms | ≤ 2 000 | 973 (954–983) | **5 385** ❌ (5 021–5 621) | — (từ chối, bảng dưới) |
| `backup.import` | ms | ≤ 500 | 49 (39–57) | 182 (150–191) | — (từ chối) |
| `db.save` | ms | ≤ 400 | 151 (148–166) | **807** ❌ (763–1 113) | **1 527** ❌ (1 507–1 727) |
| `reload.overview` | ms | < 500 | 388 (382–445) | **1 667** ❌ (1 651–1 717) | **3 214** ❌ (3 167–3 231) |
| `reload.appointments` | ms | < 500 | 379 (374–397) | **1 577** ❌ (1 537–1 649) | **2 957** ❌ (2 927–2 975) |
| `reload.customers` | ms | < 500 | 313 (312–351) | **1 277** ❌ (1 267–1 318) | **2 504** ❌ (2 482–2 524) |
| `reload.reports` | ms | < 500 | 383 (381–387) | **1 611** ❌ (1 605–1 619) | **3 188** ❌ (3 149–3 200) |
| `reload.team` | ms | < 500 | 366 (364–384) | **1 569** ❌ (1 536–1 582) | **3 656** ❌ (3 611–3 724) |
| `reload.settings` | ms | < 500 | 294 (292–317) | **1 117** ❌ (1 105–1 147) | **2 208** ❌ (2 176–2 221) |
| `appointments.period-day` | ms | < 200 | 16 (6–18) | 20 (14–33) | 20 (19–22) |
| `appointments.period-week` | ms | < 200 | 7 (6–9) | 13 (11–19) | 19 (18–21) |
| `appointments.period-month` | ms | < 200 | 15 (14–16) | 22 (21–25) | 28 (27–29) |
| `appointments.period-year` | ms | < 200 | 16 (14–18) | 33 (29–38) | 55 (50–55) |
| `appointments.sort-date-asc` | ms | < 200 | 22 (18–23) | 37 (27–41) | 61 (39–66) |
| `appointments.sort-date-desc` | ms | < 200 | 20 (19–21) | 16 (16–23) | 28 (20–31) |
| `appointments.select-row-year` | ms | < 200 | 16 (15–17) | 15 (11–21) | 13 (12–16) |
| `appointments.select-day-month` | ms | < 200 | 10 (5–13) | 20 (13–22) | 30 (18–31) |
| `appointments.select-row-month` | ms | < 200 | 7 (6–8) | 9 (7–16) | 9 (9–17) |
| `customers.view-table` | ms | < 200 | 15 (15–25) | 23 (21–33) | 24 (23–25) |
| `customers.sort-name` | ms | < 200 | 15 (14–20) | 33 (33–34) | 55 (51–57) |
| `customer.open-ai` | ms | < 200 | 20 (20–23) | 59 (56–67) | 105 (101–131) |
| `customer.ai-history` | ms | < 200 | 6 (5–15) | 11 (7–14) | 13 (4–15) |
| `overview.filter-year` | ms | < 200 | 20 (19–27) | 64 (61–79) | 94 (92–107) |
| `overview.filter-month` | ms | < 200 | 19 (17–20) | 49 (44–57) | 74 (74–102) |
| `reports.filter-year` | ms | < 200 | 10 (10–11) | 43 (38–59) | 73 (72–86) |
| `reports.filter-month` | ms | < 200 | 10 (9–11) | 37 (30–39) | 59 (58–62) |
| `reports.table-re` | ms | < 200 | 11 (11–12) | 36 (34–41) | 60 (58–62) |
| `trash.kind-appointments` | ms | < 200 | 9 (8–14) | 17 (13–19) | 14 (14–18) |
| `memory.js-heap` | MB | — (≤ 21 MB là luật so mốc 1×, không dùng cho cỡ khác) | 17,2 | 30,1 | 45,0 |
| `memory.webview-private` | MB | — | 632,9 | 721,6 | 823,0 |
| `memory.webview-renderer` | MB | — | 239,3 | 352,9 | 442,9 |
| `trash.open` | ms | < 200 | 34 (32–38) | 115 (108–125) | 177 (175–190) |
| `reports.export-excel` | ms | ≤ 500 | 31 (25–76) | 39 (27–102) | 46 (34–92) |
| `backup.export` | ms | ≤ 1 000 | 427 (415–439) | **2 420** ❌ (2 378–2 544) | — (từ chối, bảng dưới) |
| `appointments.next-month` | ms | ≤ 300 | 113 (109–130) | **547** ❌ (526–553) | **1 021** ❌ (999–1 036) |
| `appointments.next-year` | ms | ≤ 300 | 109 (108–116) | **605** ❌ (544–651) | **1 072** ❌ (1 057–1 103) |

Đo ngoài probe (trung vị, min–max của 3 lần, trừ khi ghi khác):

| Thao tác | 1× | 5× | 10× | Ngưỡng |
|---|---|---|---|---|
| Mở lạnh: `p2c:data-open` | 314 ms (314–323) | **1 095 ms** ❌ (1 090–1 134) | **2 175 ms** ❌ (2 145–2 196) | ≤ 600 ms |
| Mở lạnh: gọi exe → màn đầu có số liệu (LCP, cách T-227) | 1 093 ms ⚠️ (1 090–1 134; ghi chú LCP dưới) | **1 896 ms** ❌ (1 891–1 967) | **3 975 ms** ❌ (3 906–4 017) | ≤ 1 s (ngưỡng bấm giờ mở lại; LCP là số gần đúng) |
| Nhập backup 10×: chọn file → hộp 10b (1 lần) | — | — | 10 ms, từ chối: "File lớn hơn 100 MB, app không đọc" | — |
| Xuất backup 10×: bấm → câu báo (1 lần, đã ngắt debugger) | — | — | 3 260 ms, từ chối: "Chưa xuất backup: dữ liệu lớn hơn 100 MB…"; sau đó tiến trình WebView2 của exe giữ 1 451 MB | — |

- **LCP ở 1× chậm hơn mốc L4:** gọi exe → LCP ở 1× hôm nay ≈ 1,09 s, trong khi nghiệm thu L4 (09/11, exe `a1e6a20`) đo 717 ms. `p2c:data-open` thì nhanh hơn (314 so với 375 ms). Nghĩa là phần chậm thêm nằm sau lúc mở xong dữ liệu. Chưa tìm nguyên nhân; có thể là chuyển động của VA7 ("Đếm số lớn") dời mốc LCP. Việc này ngoài T-485, cần kiểm riêng trước khi dùng số này so với ngưỡng "mở lại ≤ 1 s". Đo lại ở T-523 (27/11): mục "Mở lại trên exe của `main`" dưới; không Đạt cả khi tắt chuyển động, "Hiện" dời LCP ≈ 420 ms và lần vẽ đầu sau `p2c:data-open` chậm hơn 09/11 ≈ 150 ms. Sau T-525 (27/11): 873 ms ở Tổng quan, 791 ms ở Cài đặt, Đạt theo mốc mới của Owner "≤ 1 s mọi màn"; mục "Mở lại sau khi bỏ "Hiện" ở màn đầu" dưới.

Chuyển màn bằng sidebar (đo thêm ngày 22/11, sau khi Owner thấy Team & nhân sự chậm trên Mac). Probe không đo việc này, chỉ đo màn đầu sau tải lại. Cách đo:
- Cùng exe, cùng máy. Bấm link của màn ở sidebar, tính tới khung hình sau khi màn hiện nội dung chính: bảng "So sánh team" và biểu đồ của Tổng quan; bảng "Danh sách lịch hẹn"; cột N4; bảng "Theo team"; bảng "Thành viên team…"; mục "File dữ liệu".
- Đi từ Cài đặt (riêng Cài đặt thì từ Tổng quan), mỗi màn 5 lần. Đo khi đã ngắt debugger, như probe đo lệnh ghi.
- 1× đo trên dữ liệu vừa qua probe; 5× nhập backup rồi mở lại exe; 10× là `project2c.db` 10× vừa mở.

| Bấm ở sidebar (trung vị, min–max) | 1× | 5× | 10× | Ngưỡng |
|---|---:|---:|---:|---|
| Tổng quan | 25 ms (23–33) | 52 ms (49–585) | 86 ms (83–1 125) | < 200 ms |
| Lịch hẹn | 26 ms (26–28) | 48 ms (44–63) | 72 ms (69–91) | < 200 ms |
| Khách hàng | 12 ms (7–15) | 17 ms (16–24) | 28 ms (28–34) | < 200 ms |
| Báo cáo | 17 ms (13–18) | 36 ms (33–45) | 68 ms (66–78) | < 200 ms |
| **Team & nhân sự** | 15 ms (10–18) | 79 ms (78–85) | **293 ms** ❌ (287–297) | < 200 ms |
| Cài đặt | 17 ms (10–18) | 34 ms (34–35) | 87 ms (86–88) | < 200 ms |

- **Lần đầu vào Tổng quan sau khi mở exe** (số max ở 5× / 10×): 585 ms ở 5×, 1 125 ms ở 10×. Các lần sau nhanh như các màn khác. Ở 1×, lần đầu không nằm trong 5 lần đo (đã vào Tổng quan trước đó).
- **Team & nhân sự tăng gần bình phương:** 15 → 79 → 293 ms (×5,3 từ 1× lên 5×, ×3,7 từ 5× lên 10×). Theo đà này, màn vượt 200 ms ở khoảng 8× trên máy này. Mac ở 10×: ≈ 2 s (dưới). Màn chỉ đọc dữ liệu đã có trong bộ nhớ, nên chỗ chậm nằm ở phần tính của màn, không do cách lưu: ADR lưu trữ không sửa được việc này. Chưa tìm nguyên nhân.
- **Đo lại sau T-502 (#1459, 22/11/2026):** chỗ chậm là hàm tính ba cột số của RM (`staffMetrics`): hàm lọc lại cả danh sách KH, lịch hẹn và HĐ cho từng RM. T-502 đổi thành một lượt qua mỗi danh sách. Cùng máy, cùng dữ liệu 10× (`project2c.db` sinh thẳng), cùng cách đo trên. Exe cũ (`DD14DE17…`, như các bảng trên) và exe build tại máy ở `5f4ab86` (sha256 `1634AC79…`, code app là `3a34861` thêm phần sửa của T-502), mỗi exe một thư mục portable riêng, đo liền nhau khi máy rảnh:

  | Bấm ở sidebar, 10× (trung vị, min–max) | Exe cũ, đo lại | Sau T-502 | Ngưỡng |
  |---|---:|---:|---|
  | **Team & nhân sự** | **292 ms** ❌ (291–298) | 17 ms (15–21) | < 200 ms |
  | Năm màn còn lại | 30–86 ms | 29–87 ms | < 200 ms |

  - Bảng "Thành viên team…" của cả 40 team (440 RM) giống hệt nhau trên hai exe.
  - Mac chưa đo lại.

- **Bản `.dmg` trên MacBook** (Owner bấm giờ ngày 22/11/2026, dữ liệu 10× nạp bằng `project2c.db`). Bản build: artifact `Heritas-L-CRM-macos-20275b6…` của run `macos.yml` 44876312076, code app trùng `main`. Máy: MacBook Pro 16" M5 Pro, macOS Golden Gate 27.2.1 (Owner ghi). Số do Owner ghi:

  | Việc (Owner bấm giờ, 10×) | MacBook | Windows, Home PC, 10× (cùng mục này) |
  |---|---|---|
  | Mở app: nhấp mở → Tổng quan có số liệu; giữa hai lần thoát hẳn bằng ⌘Q | ≈ 2–2,3 s | gọi exe → LCP 3 975 ms (3 906–4 017) |
  | Lưu một lịch hẹn: bấm lưu → hộp đóng, lịch hiện | ≈ 1 s | `appointments.next-*` 1 021–1 072 ms |
  | Mở Tổng quan từ màn khác ở sidebar | ≈ 0,3–0,5 s ("rất nhanh") | 86 ms |
  | Bấm Team & nhân sự từ bất kỳ màn nào (Owner ghi thêm) | ≈ 2 s | 293 ms |

  - Mở app trên Mac nhanh hơn Windows. Lưu ngang Windows (≈ 1 s, ngưỡng 300 ms cho tạo lịch hẹn / 400 ms cho lưu file).
  - Tổng quan "rất nhanh" (số bấm tay gồm cả thời gian phản xạ).
  - Team & nhân sự chậm hơn Windows gần 7 lần, dù M5 Pro không yếu hơn i9-12900K. Vậy khác biệt nhiều khả năng nằm ở WKWebView chạy phần tính của màn này, không ở máy (chưa đo trong WKWebView để chắc).

**Kết luận cho Owner:**

- **Thao tác màn phần lớn chịu được cỡ lớn, trừ màn Team & nhân sự.**
  - Đổi kỳ, sắp, chọn, lọc, mở hồ sơ, Thùng rác và chuyển sang các màn khác: mọi số dưới 200 ms ở cả 10× trên Windows. Chậm nhất là `trash.open` 177 ms, rồi `customer.open-ai` 105 ms.
  - Riêng chuyển sang Team & nhân sự tăng gần bình phương: 15 → 79 → 293 ms trên Windows, ≈ 2 s trên Mac ở 10×. Đây là phần tính của màn, không do cách lưu; cần một việc riêng, ngoài ADR lưu trữ.
- **Vượt ngưỡng là những việc đụng tới cả file DB.** Các số này tăng gần tuyến tính theo cỡ file, đúng với cách lưu đọc và ghi cả file.
  - Ở 5×: mở dữ liệu 1,1 s (ngưỡng 600 ms); màn đầu sau tải lại 1,1–1,7 s (ngưỡng 500 ms); mỗi lần lưu 0,8 s (ngưỡng 400 ms); tạo lịch hẹn 0,55–0,6 s (ngưỡng 300 ms); nhập backup 5,4 s; xuất backup 2,4 s.
  - Ở 10×: gọi exe tới màn đầu ≈ 4 s, mỗi lần lưu 1,5 s, tạo lịch hẹn ≈ 1,05 s.
  - Nội suy giữa 1× và 5×, ngưỡng bắt đầu vượt ở các cỡ sau: màn đầu sau tải lại ≈ 1,4–2×; nhập backup ≈ 1,9×; xuất backup ≈ 2,2×; mở dữ liệu và lưu ≈ 2,5×; tạo lịch hẹn ≈ 2,5–2,7×.
- **Backup vấp giới hạn từ ≈ 6,5×** (mỗi 1× ≈ 16 MB). Ở 10× không nhập, không xuất được backup; app chỉ người dùng chép file `.db`. Khi nhập, hộp báo còn khuyên "kiểm tra lại file đã chọn", mà đây là backup thật của dữ liệu lớn. Xuất cũng mất 3,3 s rồi mới từ chối, và đẩy bộ nhớ WebView2 lên 1,45 GB.
- **Bộ nhớ:** renderer 239 → 353 → 443 MB; cả nhóm tiến trình WebView2 633 → 722 → 823 MB. Máy 32 GB không thành vấn đề; máy 8 GB sẽ chật ở 10×.
- **Về câu hỏi "cần SQLite hay nền tảng tương tự" (Owner 12/11):** app đã dùng SQLite. sql.js chính là SQLite dịch sang WebAssembly. Chỗ vượt ngưỡng không do bản thân SQLite, mà do cách dùng: đọc cả file vào bộ nhớ của webview khi mở, và ghi lại cả file sau mỗi lần lưu. Đổi sang SQLite ghi thẳng xuống đĩa từng transaction (vd. chạy trong tiến trình Rust) thì vẫn là SQLite, vẫn schema, migration và lệnh Drizzle đó. Vì vậy các Issue chỉ thêm cột, lệnh hay migration giữ nguyên được khi đổi cách lưu.
- **Cỡ một người dùng thật có thể đạt:** dữ liệu 1× là 44 RM với lịch sử 1 năm, nên một năm dùng của 44 RM ≈ 1×; một tổ chức 30 RE (`docs/PROJECT-PLAN.md`) ≈ 0,7× mỗi năm.
  - Ngưỡng mở / lưu (≈ 2,5×) tới sau khoảng 2,5 năm dùng với 44 RM, hay 3,5 năm với 30 RE; ngưỡng màn đầu sau tải lại tới sớm hơn, ≈ 1,5–3 năm.
  - Giới hạn backup (≈ 6,5×) tới sau khoảng 6,5 năm với 44 RM, hay 9 năm với 30 RE.
  - Dữ liệu thật có ghi chú dài hơn và nhiều phân tích AI hơn dữ liệu giả lập (103 phân tích mỗi 1×), nên có thể tới các mốc này sớm hơn.
  - `--scale` làm dữ liệu "rộng" ra (thêm team, mỗi RM vẫn 1 năm), còn người dùng thật làm dữ liệu "sâu" thêm (mỗi RM, mỗi KH thêm năm). Phép đổi "N năm ≈ N×" đúng cho các việc tính theo cỡ file (mở, lưu, tải lại, backup). Riêng câu "thao tác màn chịu được" mới chỉ được kiểm trên dữ liệu rộng, chưa kiểm trên lịch sử nhiều năm của cùng một KH.
  - Mọi số đo trên i9-12900K. Máy yếu hơn (như Office Laptop, Phase 4 / T-219) sẽ vượt ngưỡng ở cỡ nhỏ hơn.
- **Đề xuất của Claude:**
  - Viết ADR lưu trữ dữ liệu lớn: chọn cách lưu không phải đọc / ghi cả file mỗi lần (vd. SQLite chạy trong tiến trình Rust, ghi từng transaction), định dạng backup cho dữ liệu trên 100 MB, và mốc đo để biết lúc chuyển.
  - **Không chặn B1a / D1.** Theo thân #1441, #1455, hai Issue này thêm cột / bảng (migration do drizzle-kit sinh), lệnh, luật Thùng rác, luật nhập backup và dữ liệu giả lập. Không Issue nào đụng đường lưu file (lớp dữ liệu của app, Rust). Phần đó giữ nguyên khi đổi cách lưu. Chỉ phần định dạng backup JSON của B1a phải làm lại nếu ADR đổi định dạng backup, và đó là phần nhỏ.
  - Làm ADR như một việc riêng, sau đợt 5, trước khi dữ liệu thật tới ≈ 2×.
  - Lý do không chặn: v1.0 bắt đầu từ dữ liệu trống. Với 1 năm dữ liệu của 44 RM, mọi thao tác còn trong ngưỡng.
  - Số `.dmg` (22/11) không đổi hướng này: Mac mở nhanh hơn Windows, nhưng ở 10× mỗi lần lưu vẫn ≈ 1 s.
  - Owner quyết (G1) một trong ba: viết ADR và không chặn (đề xuất: gỡ nhãn `gate` của #1441, #1455, tạo Issue ADR riêng); viết ADR trước B1a (thêm Issue ADR vào "Bị chặn bởi" của #1441, #1455 trước khi PR của T-485 merge); hoặc chưa viết ADR (gỡ `gate`, đo lại khi dữ liệu thật tới ≈ 2×).
- **Owner chọn ngày 21/11/2026:** "ADR, không chặn". ADR lưu trữ là T-501 (#1458), làm sau đợt 5. #1441 và #1455 đã gỡ nhãn `gate`.

Mã `.local/make-db.mjs` (sinh `project2c.db` cho dữ liệu quá 100 MB; chạy `node .local/make-db.mjs 10 .local/load-data/project2c-x10.db` từ gốc repo):

```js
/* global process, console */
import '../tools/ts-hooks.mjs';
import { writeFileSync } from 'node:fs';

const { exportBackup, openDatabase, seedDemoData } = await import('../packages/db/src/index.ts');
const { fromIsoDate } = await import('../packages/domain/src/period.ts');
const { LOAD_ANCHOR, LOAD_SEED, loadScale, tablesHash } = await import('../tools/load-data-core.mjs');

const [scale, out] = [Number(process.argv[2]), process.argv[3]];
const db = await openDatabase();
seedDemoData(db, { anchorDate: fromIsoDate(LOAD_ANCHOR), seed: LOAD_SEED, scale: loadScale(scale), trash: true });
const bytes = db.sqlite.export();
writeFileSync(out, bytes);
console.log(`${out}  ${bytes.length} bytes`);
console.log(`tables sha256  ${tablesHash(JSON.parse(exportBackup(db)).tables)}`);
```

### Mở lại trên exe của `main` (T-523, 27/11/2026)

Bấm giờ lại "mở lại ≤ 1 s" trên exe của `main` (DS-12; ghi chú Medium của review #1457, gạch "LCP ở 1× chậm hơn mốc L4" ở trên), tách từng mốc, có và không có chuyển động, bằng script mới `e2e/perf/reopen.mts` (cách T-227, `e2e/perf/README.md`).

- **Máy:** Home PC `DESKTOP-KDURKJP`, đo 01:40–02:30 ngày 27/11; máy rảnh (chỉ phiên điều phối `auto-issues` đang chờ), cửa sổ exe luôn ở trên cùng (script đặt).
- **Exe:** build release tại máy ở `main` `a78b7fe` (PR của T-523 chỉ đổi `e2e/perf/**`, chú thích `tools/` và docs: code app trùng). 5 560 320 byte, sha256 `64834ECF…A274`, portable ở `C:\perf-t523\`.
- **Dữ liệu:** `node tools/load-data.mjs` ở `a78b7fe` (neo 12/10/2026, seed 6): `tables` sha256 `42e6e6e2…2a0215`, file 16 437 916 byte. Nhập ở Cài đặt → Dữ liệu: "4 team · 51 nhân sự · 1,481 KH · 10,240 lịch hẹn · 1,765 HĐ"; `project2c.db` 14 147 584 byte.
- **Tắt chuyển động:** cờ WebView2 không bật "Giảm chuyển động" cho trang (`--force-prefers-reduced-motion`, `--blink-settings`: `prefers-reduced-motion` vẫn là không), còn cài đặt hiệu ứng của Windows là cài đặt của máy, không đổi khi không có Owner. Nên dùng exe tạm build ở `a78b7fe` với hai chỗ đọc "Giảm chuyển động" ép bật (`calmMotion` của `packages/ui`, khối `prefers-reduced-motion` của `theme.css`; không commit, sha256 `AF316107…E53B`), cùng dữ liệu. Kiểm trên exe đó: phần `[data-rise]` có `animation-name: none`.
- **Màn:** app mở lại màn cuối cùng (`p2c.lastRoute`, chung mọi `project2c.exe`). G7, L4, T-485 không ghi màn. Đo cả Tổng quan và Cài đặt.
- **Exe trước VA7 và T-442:** exe dùng thử `5215b2e` (09/11) chép ra thư mục mới, so với exe `main`, mỗi exe trên seed demo do chính nó sinh (neo 27/11): exe cũ không mở được dữ liệu tải của `main`.
- **File JSON:** `docs/metrics/phase-6-scale/reopen.json`: mọi lần, mọi ứng viên LCP; khối `diagnostics` giữ các lần đọc thêm bằng script không commit (mở với cờ, long-animation-frame, `animation-name`).

**Kết quả: không Đạt, cả khi tắt chuyển động.** "Đạt" (Issue #1563) là trung vị gọi exe → LCP ≤ 1 s và không quá mốc G7 617 ms theo luật nhiễu, tức ≤ 740 ms.

| Dữ liệu tải 1×, trung vị từng cột (ms) | Màn | Gọi exe → trang bắt đầu | Trang bắt đầu → `p2c:data-open` | Trang bắt đầu → LCP | Gọi exe → LCP (min–max) | Phần tử LCP |
|---|---|---|---|---|---|---|
| `main` `a78b7fe` | Tổng quan | 274 | 307 | 1 056 | **1 330** ❌ (1 316–1 334) | dòng phụ "Tháng 11/2026 · …" |
| `main` `a78b7fe` | Cài đặt | 262 | 310 | 924 | **1 186** ❌ (1 182–1 193) | dòng "Mỗi lần mở app · giữ 10 bản…" |
| tắt chuyển động (exe tạm) | Tổng quan | 266 | 308 | 632 | **898** ❌ (890–912) | dòng phụ "Tháng 11/2026 · …" |
| tắt chuyển động (exe tạm) | Cài đặt | 259 | 308 | 512 | **772** ❌ (767–785) | khối "Nạp lại dữ liệu giả lập…" |
| tắt chuyển động, nạp `App` từ đầu như trước T-442 (exe tạm `FF57D243…05FC`) | Tổng quan | 276 | 312 | 608 | 884 (857–896) | dòng phụ "Tháng 11/2026 · …" |
| như trên | Cài đặt | 280 | 313 | 484 | 764 (750–832) | khối "Nạp lại dữ liệu giả lập…" |
| Mốc G7 (T-348, 03/11) | — | — | — | — | 617 (605–625) | — |
| Mốc L4 (T-401, 09/11, exe `a1e6a20`) | — | — | 375 | — | 717 (710–739) | — |
| T-485 (21/11, exe `75b7e14`) | — | — | 314 | 840–880 (min–max) | 1 093 (1 090–1 134) | — |

| Gọi exe → LCP, seed demo của chính exe | Tổng quan | Cài đặt |
|---|---|---|
| dùng thử `5215b2e` (09/11) | 723 ms (718–773) | 595 ms (587–604) |
| `main` `a78b7fe` | 1 231 ms (1 219–1 254) | 1 108 ms (1 094–1 153) |

- **Phần trước `p2c:data-open` không đổi:** gọi exe → trang bắt đầu 260–290 ms, trang bắt đầu → `p2c:data-open` 307–313 ms ở mọi exe trên dữ liệu tải. Phần chậm nằm sau đó.
- **"Hiện" (VA7a, 20/11) dời LCP ≈ 420 ms.** Ở exe `main`, vỏ app (logo, viên "Không có lịch hẹn sắp tới") vẽ lúc ≈ 620 ms từ trang bắt đầu; tiêu đề "Tổng quan" được tính lúc ≈ 1 000 ms, dòng phụ "Tháng 11/2026 · …" (phần tử LCP) lúc ≈ 1 050 ms. Hai dòng này hiện dần từ trong suốt trong `--t-3` = 400 ms (dòng phụ trễ 40 ms), và LCP tính chúng lúc chuyển động xong. Exe tắt chuyển động vẽ dòng phụ ngay lúc ≈ 632 ms. Cài đặt cũng vậy: dòng "Mỗi lần mở app · giữ 10 bản…" ≈ 924 ms, tắt chuyển động thì khối "Nạp lại dữ liệu giả lập…" ≈ 512 ms.
- **Mốc LCP này đo cách Chromium tính phần đang hiện dần, không đo lúc màn hiện ra.** Exe `main` mở với cờ `--force-prefers-reduced-motion`: "Hiện" vẫn chạy (`animation-name: rise`), mà LCP ghi dòng phụ ngay lúc ≈ 616–644 ms.
- **Lần vẽ đầu sau `p2c:data-open` chậm hơn 09/11 ≈ 150 ms, không do T-442.** Từ `p2c:data-open` tới khung hình đầu có màn: exe `5215b2e` ≈ 135 ms ở Tổng quan, ≈ 60 ms ở Cài đặt (seed); exe `main` ≈ 280 ms (vỏ app, seed), ≈ 320 ms / ≈ 205 ms khi tắt chuyển động (dữ liệu tải). Long-animation-frame đọc trong trang (không gắn debugger lúc mở; Tổng quan, tắt chuyển động): chunk `App` và `chart` tải lúc 306–316 ms, rồi một tác vụ React (`MessagePort.onmessage` của `index.js`) chạy liền 224–227 ms, khung hình đầu ≈ 620 ms (3 lần). Nạp `App` từ đầu như trước T-442 chỉ bớt ≈ 10–15 ms. Phần còn lại là chính lần vẽ đầu của vỏ app và màn; chưa tách theo component (bundle release đã rút gọn tên hàm).
- **Mốc cũ có lẽ đo ở màn khác nhau:** G7 617 ms gần Cài đặt của exe `5215b2e` (595 ms), L4 717 ms gần Tổng quan (723 ms). T-485 1 093 ms (trang bắt đầu → LCP 840–880 ms) khớp Cài đặt có chuyển động.
- **Lối ra (c)** của Issue #1563: không Đạt cả khi tắt chuyển động. T-523 không sửa code app; dừng `CẦN OWNER` (27/11) kèm số trên và đề xuất một Issue sửa: không chạy "Hiện" cho màn đầu lúc mở app, và tìm phần chậm của lần vẽ đầu bằng profile trên bản build giữ tên hàm. Owner chọn "a) PR ghi (c) + Issue sửa" (27/11, https://github.com/AlexH-AI/Project-2C/issues/1563#issuecomment-7211037317; không chọn "b) Owner đặt mốc đo mới"): ngưỡng và NT-HN-01 giữ nguyên, Issue sửa chưa tạo, Owner tạo khi bảo. Issue sửa là T-525 (#1569): mục "Mở lại sau khi bỏ "Hiện" ở màn đầu" dưới.

### Mở lại sau khi bỏ "Hiện" ở màn đầu (T-525, 27/11/2026)

Bấm giờ lại "mở lại ≤ 1 s" sau phần sửa của DS-23 (Issue #1569; ghi chú Medium của review #1457): màn đầu lúc mở app không chạy "Hiện", biểu đồ vẽ sau khung hình đầu. Cùng cách T-523 (`e2e/perf/reopen.mts`, 3 lần mỗi màn sau một lần không đo).

- **Máy:** Home PC `DESKTOP-KDURKJP`, đo 22:55–23:30 ngày 27/11; máy rảnh (chỉ phiên điều phối `auto-issues` đang chờ), cửa sổ exe luôn ở trên cùng, "Giảm chuyển động" của máy tắt (`calm: false` ở mọi lần).
- **Exe:** build release tại máy ở `329c637` (nhánh của T-525), 5 560 832 byte, sha256 `76C4AC65…0FDE`, portable ở `C:\perf-t525\`.
- **Dữ liệu:** `node tools/load-data.mjs` ở `329c637`: `tables` sha256 `42e6e6e2…2a0215`, file 16 437 916 byte, như T-523. Nhập vào thư mục mới: "4 team · 51 nhân sự · 1,481 KH · 10,240 lịch hẹn · 1,765 HĐ", `project2c.db` 14 147 584 byte.
- **Exe tạm (không commit), trên bản chép `project2c.db` của T-523:** "chỉ bỏ Hiện" (`5A9DAD30…5675`); "trần" (`5DA49ECC…D6F9`): thêm biểu đồ không vẽ, viên "Lưu ý" không đọc bảng nào. "Trần" là giới hạn của hai phần chậm profile chỉ ra, không phải phần sửa.
- **File JSON:** `docs/metrics/phase-6-scale/reopen-t525.json` (mọi lần, mọi ứng viên LCP).

**Kết quả: Đạt theo mốc mới của Owner, "≤ 1 s mọi màn"** (27/11, cuối mục): 873 / 791 ms. Theo mốc cũ của Issue (≤ 740 ms: G7 617 ms cộng luật nhiễu) thì không Đạt ở màn nào, lối ra (b).

| Dữ liệu tải 1×, trung vị từng cột (ms) | Màn | Gọi exe → trang bắt đầu | Trang bắt đầu → `p2c:data-open` | Trang bắt đầu → LCP | Gọi exe → LCP (min–max) | Phần tử LCP |
|---|---|---|---|---|---|---|
| `329c637` (T-525) | Tổng quan | 293 | 321 | 580 | **873** ✅ (842–874) | dòng phụ "Tháng 11/2026 · …" |
| `329c637` (T-525) | Cài đặt | 275 | 313 | 520 | **791** ✅ (787–809) | khối "Nạp lại dữ liệu giả lập…" |
| chỉ bỏ "Hiện" (exe tạm) | Tổng quan | 285 | 319 | 640 | 925 (895–949) | dòng phụ "Tháng 11/2026 · …" |
| chỉ bỏ "Hiện" (exe tạm) | Cài đặt | 277 | 315 | 512 | 790 (777–793) | khối "Nạp lại dữ liệu giả lập…" |
| "trần" (exe tạm) | Tổng quan | 281 | 314 | 572 | 865 (817–871) | dòng phụ "Tháng 11/2026 · …" |
| "trần" (exe tạm) | Cài đặt | 271 | 314 | 436 | 713 (701–715) | khối "Nạp lại dữ liệu giả lập…" |
| T-523, `main` `a78b7fe` | Tổng quan / Cài đặt | 274 / 262 | 307 / 310 | 1 056 / 924 | 1 330 / 1 186 | — |
| Mốc G7 (T-348) / L4 (T-401) | — | — | — | — | 617 / 717 | — |

- **Profile, bản build giữ tên hàm** (`vite build --minify false`, rồi `tauri build --no-bundle` với `beforeBuildCommand` thay qua `-c`; không đổi `vite.config.*`, không commit; cây "chỉ bỏ Hiện", sha256 `D0F23F02…AD51`). CPU profile qua CDP của lần mở lạnh, nối ngay khi cổng debug trả lời (profile từ ≈ 10 ms sau trang bắt đầu; debugger làm chậm, chỉ đọc tỷ lệ). Tổng quan, sau `p2c:data-open` (≈ 349 ms):
  - vẽ 392–511 ms (≈ 120 ms): `HeadsUp` (viên "Lưu ý", VA9) 76 ms, gần hết là đọc cả bảng lịch hẹn (`listAppointments` 63 ms) và KH (11 ms); `Overview` 40 ms (`stageBlock` 20; đọc bảng giai đoạn 11, HĐ 11);
  - commit 512–639 ms (≈ 127 ms): effect của `Chart` chạy **trước** khung hình đầu. `init` của ECharts 62 ms (trong đó `getSize` ép tính bố cục 60 ms), `setOption` 47 ms. Thanh công cụ nhận chỗ của dòng phụ và nút qua ref là state (`setSub`, `setActions` của `Toolbar`), nên commit đầu sinh một lần vẽ đồng bộ, và React chạy hết effect còn chờ trước lần vẽ đó;
  - Cài đặt: vẽ ≈ 95 ms, `HeadsUp` 76 ms (lịch hẹn 63, KH 9), `DataFileSection` 6 ms.
- **Long-animation-frame không gắn debugger** (tải lại trang trên bản giữ tên hàm): một tác vụ React (`MessagePort.onmessage` → `performWorkUntilDeadline`) 119 ms ở Tổng quan, 92 ms ở Cài đặt.
- **Phần đã sửa (vòng 1):**
  - "Hiện" (`useRise` của AppShell.tsx): màn đầu không trồi. Gọi exe → LCP 1 330 → 925 ms ở Tổng quan, 1 186 → 790 ms ở Cài đặt; trang bắt đầu → LCP về mức tắt chuyển động của T-523 (632 / 512 ms).
  - Biểu đồ (`Chart` của packages/ui): vẽ sau khung hình có ô của nó (`requestAnimationFrame` rồi một tác vụ; trang ở nền không vẽ khung hình thì hẹn giờ, 200 ms ở exe đo, 1 000 ms ở head của PR: chỉ đổi đường của trang ở nền). Trang bắt đầu → khung hình đầu (cũng là LCP: dòng phụ vẽ cùng khung hình) ở Tổng quan 640 → 580 ms, gọi exe → LCP 925 → 873 ms; Cài đặt không có biểu đồ (790 → 791 ms). Đây là dời việc ra sau khung hình đầu, không bớt việc; phần tử LCP không đổi. `reload.overview` của probe chờ `main svg`, nên từ nay tính thêm khoảng một khung hình.
- **Phần còn lại theo profile:** đọc cả bảng ở lần vẽ đầu. `Overview` cần bốn bảng (lịch hẹn, KH, giai đoạn, HĐ); `HeadsUp` chỉ cần lịch hẹn hôm nay, lịch kế tiếp và số lịch quá giờ chưa ghi, mà đọc cả bảng lịch hẹn. Bớt việc đó cần một câu đọc hẹp ở packages/db, ngoài các file Issue cho sửa. Bản "trần" cho biết trần của cả hai: Cài đặt 713 ms (dưới 740 ms), Tổng quan 865 ms (vẫn trên 740 ms).
- **Tổng quan và mốc 740 ms:** gọi exe → trang bắt đầu ≈ 280 ms và `p2c:data-open` ≈ 315 ms chỉ để lại ≈ 140 ms cho vẽ, bố cục và khung hình đầu, trong khi chỉ đọc bốn bảng của màn đã ≈ 100 ms khi gắn debugger. Mốc G7 617 ms gần Cài đặt của exe `5215b2e`, L4 717 ms gần Tổng quan (mục T-523), mà luật ≤ 740 ms đặt một mốc cho cả hai màn.
- **Lối ra (b)** của Issue #1569: đã bỏ "Hiện" ở màn đầu và sửa một phần chậm profile chỉ ra, vẫn không Đạt mốc 740 ms ở cả hai màn. Dừng `CẦN OWNER` (27/11). Owner chọn "b) Mốc mới + Issue đọc hẹp (đề xuất)", mốc "Đạt" mới của thời gian mở lại app là "≤ 1 s mọi màn" (trung vị gọi exe → LCP của mọi màn, cả Tổng quan và Cài đặt, ≤ 1 000 ms, thay mốc 740 ms; 27/11, https://github.com/AlexH-AI/Project-2C/issues/1569#issuecomment-7223800230; không chọn "a) PR ghi số và phần sửa"). Theo mốc đó T-525 Đạt. Câu đọc hẹp của viên "Lưu ý" làm ở T-695 (#2110): mục "Mở lại khi viên "Lưu ý" chỉ đọc lịch hẹn nó cần" dưới.

### Đặt lịch khi danh sách vẽ tới dòng đang chọn (T-636, 20/12/2026)

Từ T-623 (PR #1915), danh sách Lịch hẹn vẽ tới trăm dòng chứa lịch vừa đặt khi lịch đó nằm ngoài các dòng đang hiện. Ghi chú [DS-90] của sổ (review PR #1919) hỏi chi phí vẽ thêm đó; Owner 19/12 chọn đo trên dữ liệu tải 1×, ghi số ở đây và giữ luật (Issue #1933).

- **Máy:** Home PC `DESKTOP-KDURKJP` (i9-12900K, 32 GB RAM, Windows 11 Pro 26300), 20/12. Các phiên `auto-issues` khác vẫn mở, máy không rảnh hẳn.
- **Bản đo:** bản web (`vite build`) của nhánh T-636 (`main` `a8a5db9` cộng T-636), Edge 159 headless qua Playwright, cửa sổ 1 440 × 900, "Giảm chuyển động", ngày ghim 12/10/2026 (`VITE_DEMO_ANCHOR`). Hai bản cùng code: **bật** (luật như `main`) và **tắt** (bản tạm, không commit: `DataTable` không đưa dòng đang chọn vào phép đếm, danh sách giữ trăm dòng như trước T-623). Không đo trên exe: probe exe cần cửa sổ ở trên cùng suốt lần đo.
- **Dữ liệu:** `node tools/load-data.mjs` ở nhánh này (neo 12/10/2026, seed 6, `tables` sha256 `01e25902…80cd8ad`), Nhập backup ở Cài đặt, Góc nhìn Toàn bộ: tháng 10/2026 có 814 lịch, năm 2026 có 8 106 trước lần đặt đầu; mỗi lần đặt thêm một.
- **Cách đo:** như `appointments.next-*` của probe (`e2e/perf/README.md`): trong trang, từ lần bấm "Tạo lịch hẹn" của hộp "Lịch hẹn mới" tới khung hình sau khi hộp đóng và phần chi tiết hiện lịch vừa đặt (cùng lần vẽ đó vẽ danh sách). Trước mỗi lần, màn Lịch hẹn mở lại (trăm dòng đầu, mới nhất trước); mỗi lần một KH khác, trigger "Hội thảo / sự kiện", không giờ. 5 lần mỗi ô, trung vị (min–max).

| Ca | Lịch vừa đặt ở dòng / tổng | Dòng vẽ khi bật | Bật | Tắt | Ngưỡng |
|---|---:|---:|---:|---:|---|
| Tháng 10/2026, đặt 01/10 | 814 / 815–819 | hết | 217 ms (214–221) | 105 ms (104–113) | ≤ 300 ms (`appointments.next-month`) ✅ |
| Tháng 10/2026, đặt 31/10 | 31 / 820–824 | 100 | 106 ms (102–107) | 103 ms (103–108) | ≤ 300 ms ✅ |
| Năm 2026, cũ nhất trước, đặt 12/10 (hôm nay) | 7 473 / 8 107–8 111 | 7 500 | **1 520 ms** ❌ (1 275–1 584) | 118 ms (116–125) | ≤ 300 ms (`appointments.next-year`) |
| Năm 2026, mới nhất trước, đặt 01/01 | 8 111 / 8 112–8 116 | hết | **1 497 ms** ❌ (1 281–1 710) | 114 ms (110–117) | ≤ 300 ms |

- **Kỳ Tháng:** đặt lịch đầu tháng hiện tại vẽ cả tháng (≈ 815 dòng), gấp đôi thời gian (+112 ms), vẫn dưới ngưỡng. Lịch nằm trong trăm dòng đầu thì hai bản như nhau.
- **Kỳ Năm vượt ngưỡng ≈ 5 lần:** lịch vừa đặt nằm gần cuối danh sách năm (cũ nhất trước mà đặt hôm nay, hay mới nhất trước mà đặt đầu năm), nên bảng vẽ 7 500–8 100 dòng, 1,3–1,7 s mỗi lần đặt; bản tắt 114–118 ms. Probe exe đo `appointments.next-year` gần như cách thứ nhất ("Tạo lịch hẹn tiếp theo" ở danh sách năm cũ nhất trước, đặt vào hôm nay của máy, sau mọi lịch của dữ liệu tải), nên lịch đó cũng nằm cuối danh sách và lần chạy probe sau trên exe dự kiến vượt ngưỡng này; chưa đo trên exe.
- **Luật giữ nguyên** theo lựa chọn của Owner 19/12; T-636 chỉ đo. Đổi cách đưa lịch đó vào tầm nhìn cho tốn ít dòng hơn (vd. ở kỳ Năm) là quyết định của Owner.

**Sau T-654, trên bản web (22/12/2026).** T-654 (#1984) bỏ việc dựng phần mở rộng của bảng hai lần ở lượt vẽ mở rộng. Đo lại cùng máy, cùng dữ liệu tải (cùng sha256), cùng cách và bốn ca trên, ở nhánh T-654 (`4337c6f1`), hai bản cùng code: **một lần** (T-654) và **hai lần** (bản tạm, không commit: lượt đó dựng theo số dòng mới như trước T-654). 5 lần mỗi ô, trung vị (min–max).

| Ca | Dòng vẽ | Dựng một lần | Dựng hai lần |
|---|---:|---:|---:|
| Tháng 10/2026, đặt 01/10 | hết (815–819) | 217 ms (215–222) | 216 ms (211–227) |
| Tháng 10/2026, đặt 31/10 | 100 | 107 ms (104–108) | 105 ms (104–107) |
| Năm 2026, cũ nhất trước, đặt 12/10 | 7 500 | 1 474 ms (1 199–1 581) | 1 400 ms (1 262–1 559) |
| Năm 2026, mới nhất trước, đặt 01/01 | hết (8 112–8 116) | 1 373 ms (1 266–1 506) | 1 474 ms (1 438–1 562) |

Hai ca kỳ Năm chênh trái dấu (+74 / −101 ms), nhỏ hơn khoảng min–max: phép đo này không thấy T-654 nhanh hơn. Kỳ Năm vẫn ≈ 1,4–1,5 s, vì bảng vẫn vẽ 7 500–8 100 dòng.

**Sau T-654, trên exe (22/12/2026).** Cùng máy, exe release build ở `4337c6f1` (5 917 184 byte), cửa sổ 1 440 × 900 giữ trên cùng, profile WebView2 riêng, cùng dữ liệu tải. Probe `e2e/perf` ở `e0cc3c8b` (bỏ `reports.table-re`), 5 lần; trong lúc đo không chạy việc nặng khác, các phiên `auto-issues` vẫn mở.

| Thao tác | Từng lần | Trung vị (min–max) | Ngưỡng |
|---|---|---:|---|
| `appointments.next-month` | 121 · 111 · 106 · 110 · 108 ms | 110 ms (106–121) | ≤ 300 ms ✅ |
| `appointments.next-year` | 1 208 · 542 · 540 · 537 · 540 ms | 540 ms (537–1 208) | ≤ 1 300 ms ✅ (Owner chốt 22/12 theo số này; hai luật 13/10 không đạt: ≤ 300 ms, Năm − Tháng +430 ms) |

- **Năm lần không cùng một việc.** Đếm số dòng quanh mỗi lần đặt (cùng exe, làm lại đúng các bước của probe): lần đầu bảng mở từ 100 lên ≈ 8 100 dòng; từ lần thứ hai màn vẫn mở, danh sách vẫn sắp cũ nhất trước, nên đổi sang kỳ Năm đã vẽ sẵn ≈ 8 100 dòng (không đo) và lần đặt chỉ cập nhật bảng đó. Trung vị là số của việc sau. Mở lại màn Lịch hẹn rồi đặt thì lần nào cũng mở từ 100 dòng, như lần đầu.
- Các thao tác màn khác của lần chạy đều dưới 200 ms (Nhóm C).

### Mở lại khi viên "Lưu ý" chỉ đọc lịch hẹn nó cần (T-695, 26/12/2026)

Từ T-695 (#2110), viên "Lưu ý" đọc lịch còn Dự kiến và lịch hôm nay (`listOpenAppointments`), không đọc cả bảng lịch hẹn. Bấm giờ mở lại bằng `e2e/perf/reopen.mts`, exe của `main` và exe của nhánh trong cùng buổi.

- **Máy:** Home PC `DESKTOP-KDURKJP` (i9-12900K, 32 GB RAM, Windows 11 Pro 26300), 00:50–01:07 ngày 26/12. Không ai dùng máy trong lúc đo, cửa sổ exe ở trên cùng, "Giảm chuyển động" tắt (`calm: false` ở mọi lần). Các phiên `auto-issues` đang chờ; Antigravity IDE chạy nền tốn khoảng một luồng CPU, cho cả hai exe.
- **Exe:** `pnpm build:exe` tại máy, mỗi file 5 933 568 byte, portable ở `C:\perf-t695\`. `main` `03cd7800`: sha256 `B0D8C088…8AD3`. Nhánh `769a15b6`: sha256 `29C87F29…6B34`.
- **Dữ liệu tải 1×:** `node tools/load-data.mjs` ở `8febb865` (`tables` sha256 `01e25902…80cd8ad`). `project2c.db` 14 147 584 byte do `importBackup` đọc từ file đó trong Node, cùng một file chép cho hai exe.
- **Cách đo:** hai vòng xen kẽ hai exe, mỗi vòng 3 lần mỗi màn sau một lần không đo. Bảng là trung vị (min–max) của 6 lần.
- **File JSON:** `docs/metrics/phase-6-scale/reopen-t695.json` (mọi lần, mọi ứng viên LCP).

| Trung vị từng cột (ms) | Màn | Gọi exe → trang bắt đầu | Trang bắt đầu → `p2c:data-open` | Trang bắt đầu → LCP | Gọi exe → LCP (min–max) |
|---|---|---:|---:|---:|---:|
| `main` | Cài đặt | 276 | 349 | 544 | 822 (809–833) |
| nhánh T-695 | Cài đặt | 278 | 351 | 486 | **760** ✅ (753–775) |
| `main` | Tổng quan | 277 | 353 | 596 | 874 (865–886) |
| nhánh T-695 | Tổng quan | 282 | 350 | 608 | **889** ✅ (874–912) |

**Kết quả: Đạt** cả ba điều của Issue.

- Hai màn đều dưới mốc "≤ 1 s mọi màn" (Owner 27/11).
- Cài đặt nhanh hơn 62 ms; lần chậm nhất của nhánh (775 ms) vẫn nhanh hơn lần nhanh nhất của `main` (809 ms).
- Tổng quan chậm hơn khoảng 15 ms (1,8 %). Theo luật so (quá 20 % **và** quá 10 ms) thì chưa phải xấu hơn. Màn này tự đọc cả bảng cho số của nó, nên câu đọc hẹp ở đó chỉ thêm việc.
- **Buổi đo trước, 00:21–00:34**, cùng cách, exe `8febb865` (khác `769a15b6` một dòng: tính ngày của viên ở mỗi lần vẽ): Cài đặt 784 → 726 ms, Tổng quan 830 → 840 ms. Cả hai exe buổi đó nhanh hơn khoảng 35–50 ms, chưa rõ vì sao; chênh lệch giữa hai exe gần như nhau.
- Riêng câu đọc, trong Node trên cùng file DB: 53 ms (10 240 lịch) còn 4,6 ms (637 lịch).

### Số đo G7, nghiệm thu L7 (01/01/2027)

Lần đo của NT-HN-01, 02, 03 (`docs/testing/nghiem-thu-v1.md`) trên exe ứng viên phát hành. Từ lần này, số của nó là **mốc Home PC**: Owner chốt 01/01/2027 (https://github.com/AlexH-AI/Project-2C/pull/2157#issuecomment-8283568420), thay mốc sau #656 đo ngày 18/10/2026, trước các đợt đổi giao diện.

- **Máy:** Home PC `DESKTOP-KDURKJP` (i9-12900K, AMD Radeon RX 6900 XT, màn hình 2560 × 1080 ở 60 Hz, Windows 11 Pro 26300, WebView2 159.0.4402.78), ngày 01/01/2027: 19:03–19:23, rồi đo lại tốc độ của probe và khung hình 23:41–23:51 (T-714). Không ai dùng máy, trừ một lần chạm chuột hay phím lúc 23:46, giữa lượt khung hình trên dữ liệu tải; Chrome, Steam và phần mềm giám sát máy mở nền, CPU khoảng 5 %.
- **Exe:** artifact CI run 53103677535 của `2cb457d2`, 5 926 912 byte, sha256 `D066D9DD…BF1E`, portable, profile WebView2 riêng, cửa sổ 1 440 × 900 luôn ở trên cùng.
- **Dữ liệu tải:** `node tools/load-data.mjs` ở `5f988d91` (neo 12/10/2026, seed 6), `tables` sha256 `01e25902…80cd8ad`, như T-654 và T-695. Cài đặt → Dữ liệu ghi "4 team · 51 nhân sự · 1,481 KH · 10,240 lịch hẹn · 1,765 HĐ"; `project2c.db` 14 147 584 byte.
- **File JSON của probe:** `docs/metrics/phase-6-baseline/perf-home-pc-2cb457d2.json` → lần sau so bằng `PERF_BASE=docs/metrics/phase-6-baseline/perf-home-pc-2cb457d2.json`. Log, JSON khung hình và script giữ ngoài repo ở Home PC (`C:\nghiem-thu\cong-cu\hn\`; lần đo lại: `t714\`, `script-t714\`).

**Tốc độ (NT-HN-01): mọi thao tác trong ngưỡng.** Probe `e2e/perf` của T-714, `PERF_RUNS=5`, 23:41–23:44; app chạy ở ngày 12/10/2026, ngày neo của dữ liệu tải, nên kỳ nào cũng có số (kỳ Năm 2026: 77 lịch Đã gặp trong trăm dòng đầu; kỳ Tháng 10/2026: 9 ngày có lịch Đã gặp). ⚠️ là xấu hơn cột đó theo luật nhiễu (quá 20 % **và** quá 10 ms; bộ nhớ: quá 20 % và quá 5 MB).

| Thao tác | Lần | Trung vị | Min | Max | T-654 (22/12/2026) | Mốc sau #656 (18/10/2026) | Ngưỡng |
|---|---|---|---|---|---|---|---|
| `app.open-data` | 1 | 317 ms | 317 ms | 317 ms | 333 ms | 387 ms | ≤ 600 ms ✅ |
| `backup.read` | 5 | 865 ms | 847 ms | 921 ms | 941 ms | 835 ms | ≤ 2 000 ms ✅ |
| `backup.import` | 5 | 61 ms | 55 ms | 63 ms | 113 ms | 43 ms ⚠️ | ≤ 500 ms ✅ |
| `db.save` | 15 | 155 ms | 148 ms | 170 ms | 163 ms | 151 ms | ≤ 400 ms ✅ |
| `reload.overview` | 5 | 398 ms | 385 ms | 440 ms | 393 ms | 398 ms | < 500 ms ✅ |
| `reload.appointments` | 5 | 390 ms | 377 ms | 403 ms | 367 ms | 391 ms | < 500 ms ✅ |
| `reload.customers` | 5 | 309 ms | 308 ms | 313 ms | 371 ms | 336 ms | < 500 ms ✅ |
| `reload.reports` | 5 | 391 ms | 388 ms | 408 ms | 388 ms | 376 ms | < 500 ms ✅ |
| `reload.team` | 5 | 353 ms | 350 ms | 398 ms | 358 ms | 355 ms | < 500 ms ✅ |
| `reload.settings` | 5 | 288 ms | 286 ms | 298 ms | 348 ms | 283 ms | < 500 ms ✅ |
| `appointments.period-day` | 5 | 12 ms | 10 ms | 15 ms | 12 ms | 8 ms | < 200 ms ✅ |
| `appointments.period-week` | 5 | 16 ms | 15 ms | 19 ms | 9 ms | 12 ms | < 200 ms ✅ |
| `appointments.period-month` | 5 | 18 ms | 17 ms | 18 ms | 10 ms | 13 ms | < 200 ms ✅ |
| `appointments.period-year` | 5 | 35 ms | 35 ms | 38 ms | 35 ms | 17 ms ⚠️ | < 200 ms ✅ |
| `appointments.sort-date-asc` | 5 | 22 ms | 22 ms | 25 ms | 21 ms | 17 ms | < 200 ms ✅ |
| `appointments.sort-date-desc` | 5 | 20 ms | 19 ms | 20 ms | 19 ms | 11 ms | < 200 ms ✅ |
| `appointments.select-row-year` | 5 | 15 ms | 12 ms | 16 ms | 16 ms | 6 ms | < 200 ms ✅ |
| `appointments.select-day-month` | 5 | 19 ms | 9 ms | 21 ms | 10 ms | 9 ms | < 200 ms ✅ |
| `appointments.select-row-month` | 5 | 71 ms | 57 ms | 74 ms | 70 ms | 7 ms ⚠️ | < 200 ms ✅ |
| `customers.view-table` | 5 | 16 ms | 15 ms | 19 ms | 16 ms | 20 ms | < 200 ms ✅ |
| `customers.sort-name` | 5 | 16 ms | 15 ms | 22 ms | 24 ms | 23 ms | < 200 ms ✅ |
| `customers.search-lit` | 5 | 93 ms | 87 ms | 96 ms | 94 ms | — | — |
| `customers.search-key` | 5 | 13 ms | 11 ms | 18 ms | 15 ms | — | < 200 ms ✅ |
| `customer.open-ai` | 5 | 22 ms | 21 ms | 23 ms | 23 ms | 19 ms | < 200 ms ✅ |
| `customer.ai-history` | 5 | 11 ms | 5 ms | 13 ms | 9 ms | 2 ms | < 200 ms ✅ |
| `overview.filter-year` | 5 | 31 ms | 31 ms | 40 ms | 40 ms | 16 ms ⚠️ | < 200 ms ✅ |
| `overview.filter-month` | 5 | 27 ms | 25 ms | 29 ms | 32 ms | 14 ms ⚠️ | < 200 ms ✅ |
| `reports.bulletin-year` | 5 | 27 ms | 26 ms | 29 ms | 29 ms | — | < 200 ms ✅ |
| `reports.bulletin-month` | 5 | 26 ms | 26 ms | 27 ms | 24 ms | — | < 200 ms ✅ |
| `reports.filter-year` | 5 | 15 ms | 14 ms | 15 ms | — | 10 ms | < 200 ms ✅ |
| `reports.filter-month` | 5 | 11 ms | 10 ms | 11 ms | — | 10 ms | < 200 ms ✅ |
| `trash.kind-appointments` | 5 | 16 ms | 8 ms | 17 ms | 11 ms | 6 ms | < 200 ms ✅ |
| `memory.js-heap` | 1 | 20,5 MB | 20,5 MB | 20,5 MB | 20,0 MB | 16,5 MB | ≤ 21 MB ✅ |
| `memory.webview-private` | 1 | 788,8 MB | 788,8 MB | 788,8 MB | 732,5 MB | — | — |
| `memory.webview-renderer` | 1 | 306,2 MB | 306,2 MB | 306,2 MB | 262,1 MB | — | — |
| `trash.open` | 5 | 34 ms | 32 ms | 37 ms | 33 ms | 34 ms | < 200 ms ✅ |
| `reports.export-excel` | 5 | 72 ms | 70 ms | 105 ms | 71 ms | 20 ms ⚠️ | ≤ 500 ms ✅ |
| `backup.export` | 5 | 461 ms | 454 ms | 501 ms | 440 ms | 438 ms | ≤ 1 000 ms ✅ |
| `appointments.next-month` | 5 | 158 ms | 152 ms | 162 ms | 110 ms ⚠️ | 101 ms ⚠️ | ≤ 300 ms ✅ |
| `appointments.next-year` | 5 | 1 146 ms | 1 107 ms | 1 392 ms | 540 ms ⚠️ | 107 ms ⚠️ | ≤ 1 300 ms ✅ |

- **Bảng này thay lần đo 19:03 cùng ngày** (PR #2157). Lần đó app chạy ở ngày của máy, 01/01/2027, mà dữ liệu tải dừng ở 05/11/2026, nên mọi thao tác đổi kỳ vẽ kỳ trống: kỳ Năm của Lịch hẹn 10 ms, nay 35 ms với cả năm 2026. Các thao tác không theo kỳ ra gần như nhau ở hai lần.
- **So T-654** (cùng máy, cùng dữ liệu): các thao tác kỳ Năm vẽ cùng số liệu, không thao tác nào chậm hơn quá luật nhiễu. Ngày 22/12 kỳ Ngày, Tuần, Tháng còn trống; nay có số, vẫn không quá luật nhiễu. Hai dấu ⚠️ là hai việc khác T-654:
  - `appointments.next-month`: lịch đặt ngày 12/10 nay nằm trong tháng đang xem, nên danh sách vẽ thêm tới dòng đó; trên bản web, T-636 đo 106 tới 217 ms tùy dòng.
  - `appointments.next-year`: cả năm lần đều vẽ từ 100 dòng tới lịch vừa đặt. Ở T-654 chỉ lần đầu là việc này (1 208 ms), bốn lần sau đặt vào bảng đã vẽ sẵn.
- **`appointments.next-year` sát ngưỡng:** trung vị 1 146 ms, hai trong năm lần vượt 1 300 ms (1 392 và 1 355 ms).
- **So mốc sau #656:** tám dấu ⚠️. Sáu thao tác (`backup.import`, `appointments.period-year`, `appointments.select-row-month`, `overview.filter-year`, `overview.filter-month`, `reports.export-excel`) chậm hơn 13–64 ms, đã có ở T-654, đến từ các đợt đổi giao diện sau 18/10 và còn cách ngưỡng xa. Hai thao tác đặt lịch chậm hơn vì từ T-623 danh sách vẽ tới lịch vừa đặt. Owner lấy số của exe này làm mốc.
- **`reports.filter-*` nay đo Sổ số**, như lúc đặt tên; Bản tin là `reports.bulletin-*`. Cột T-654 của Bản tin lấy số T-654 ghi dưới tên `reports.filter-*`, khi probe đo Bản tin.
- **`memory.js-heap` 20,5 MB** sát trần 21 MB (T-654: 20,0 MB). Probe nay mở thêm Sổ số và các kỳ có số trước khi đọc bộ nhớ.

Đo ngoài probe, không gắn debugger, 19:12–19:18 (trung vị, min–max của 3 lần, trừ khi ghi khác):

| Thao tác | L7 `2cb457d2` | Lần trước | Ngưỡng |
|---|---|---|---|
| Mở lại, Tổng quan: gọi exe → LCP (`reopen.mts`) | 796 ms (753–853) | 889 ms (T-695) | ≤ 1 s ✅ |
| Mở lại, Cài đặt: gọi exe → LCP | 645 ms (638–648) | 760 ms (T-695) | ≤ 1 s ✅ |
| Mở lại: trang bắt đầu → `p2c:data-open` | 327 / 316 ms (Tổng quan / Cài đặt) | 350 / 351 ms (T-695) | ≤ 600 ms ✅ |
| Mở lần đầu: gọi exe → màn Chọn ngôn ngữ | 441 ms (434–445) | — | — |
| Mở lần đầu: bấm **Bắt đầu** (Dữ liệu mẫu) → Tổng quan có số liệu | 3 523 ms (3 499–3 573), trong đó sinh seed 3 172 ms | — | — |
| Mở lần đầu, cộng hai phần trên | ≈ 3 964 ms | 3 645 ms (L4, chưa có thiết lập ban đầu) | xấu hơn khi > 4 724 ms ✅ |
| Dọn sạch Thùng rác, 114 bản ghi: bấm → thông báo (1 lần) | 198 ms | 124 ms (L4, 113 bản ghi) | ≤ 500 ms ✅ |

Từ khi có thiết lập ban đầu, mở lần đầu gồm hai phần, giữa hai phần là lúc người dùng chọn; thời gian chọn không tính.

Mở lại ở trên vẽ Tổng quan của tháng 01/2027, một tháng trống. Tháng có số không chậm hơn đáng kể: `reload.overview` 396 ms khi trống, 398 ms ở tháng 10/2026.

Kích thước (`node tools/size-report.mjs --compare docs/metrics/phase-6-baseline/size.json`, exe của CI, bundle build tại máy ở `5f988d91`):

| Mục | `b139d8a` (mốc) | L4 `a1e6a20` | **L7 `2cb457d2`** |
|---|---:|---:|---:|
| `project2c.exe` (byte) | 5 414 400 | 5 652 992 | 5 926 912 |
| Bundle JS / CSS, thô (byte) | 2 364 283 | 2 370 258 | 3 113 916 |
| Tệp khác: wasm, font, ảnh… (byte) | 849 196 | 1 022 121 | 1 008 776 |
| Dòng code sản phẩm / test | 32 216 / 37 991 | 39 604 / 57 484 | 74 608 / 115 455 |

Exe tăng 273 920 byte so L4, bundle tăng 743 658 byte: phần lớn là code của đợt phản hồi dùng thử (giao diện mới, Forecast, hai ngôn ngữ, thiết lập ban đầu) và hai ảnh logo nhúng trong JS (`heritas-tree.js`, `heritas-wordmark.js`: 182 800 byte).

**Độ mượt (NT-HN-02, NT-HN-03): khung hình đều 16,7 ms, chỉ hụt lúc màn mới được dàn.** "Giảm chuyển động" tắt. Đo trên exe phát hành thay cho bản debug: đọc sự kiện `PipelineReporter` của trình duyệt qua CDP (cùng nhóm trace với bảng Frames của DevTools, không phải cùng sự kiện), bấm bằng chuột qua CDP. Dữ liệu tải đo ở ngày 12/10/2026 như probe, nên màn nào cũng có số; dữ liệu giả lập neo 01/01/2027 đo ở ngày của máy.

Mỗi số là khoảng giữa hai khung hình hiện ra, từ khung đầu sau khi bấm tới lúc hết chuyển động. Thời gian từ lúc bấm tới khung đầu (0–33 ms) không tính. Có hai cách đếm:

- **Khung hiện ra:** mọi khung lên màn hình. Chuyển động do bộ dựng hình tự chạy (nở, trượt, mờ dần, cuộn) đi tiếp ở đây dù trang đang bận.
- **Khung đủ nội dung:** chỉ khung có cả phần trang vẽ. Trang bận thì khoảng này dài ra, nên đây là cách đếm chặt hơn, và là cách thấy được chỗ số đang chạy bị khựng.

| Thao tác | Lần | Khung hiện ra: dài nhất · số lần hụt | Khung đủ nội dung: dài nhất · số lần hụt |
|---|---|---|---|
| **Dữ liệu tải (NT-HN-02)** | | | |
| Thanh bên → Lịch hẹn | 5 | 33 ms · 3 | 50 ms · 5 |
| Thanh bên → Tổng quan | 10 | 33 ms · 1 | 50 ms · 3 |
| Thanh bên → năm màn khác | 25 | — · 0 | 33 ms · 3 |
| Tổng quan kỳ Năm, ‹ và › | 10 | — · 0 | 50 ms · 6 |
| Mở / đóng menu góc nhìn | 10 | — · 0 | — · 0 |
| Mở / đóng hộp Khách hàng mới | 10 | — · 0 | — · 0 |
| Mở hồ sơ KH nhiều lịch và HĐ | 5 | 50 ms · 5 | 50 ms · 5 |
| Hồ sơ → ← Khách hàng | 5 | 34 ms · 5 | 34 ms · 5 |
| **Dữ liệu giả lập đầy, 900 KH đang mở (NT-HN-03)** | | | |
| Thẻ Kanban → hồ sơ | 5 | 33 ms · 4 | 33 ms · 4 |
| Hồ sơ → ← Khách hàng (Kanban) | 5 | — · 0 | — · 0 |
| "+ … KH · xem dạng bảng", "Hiện thêm … khách hàng" tới 500 dòng | 25 | 33 ms · 11 | 50 ms · 12 |
| Cuộn bảng 500 dòng | 5 | — · 0 | 34 ms, đều suốt lúc cuộn |
| Dòng bảng → hồ sơ | 5 | 50 ms · 5 | 50 ms · 5 |
| Hồ sơ → ← Khách hàng (bảng 500 dòng) | 5 | 84 ms · 5 | 84 ms · 5 |
| Tổng quan kỳ Năm, ‹ và › | 10 | 34 ms · 5 | 50 ms · 6 |

- **Trừ cuộn bảng, mỗi lần bấm hụt nhiều nhất một chỗ,** bắt đầu trong 60 ms đầu: đó là lúc màn mới được dàn. Sau đó, tới hết chuyển động, không khoảng nào quá 20 ms theo cả hai cách đếm.
- **Cuộn bảng 500 dòng:** bảng trôi đều 16,7 ms; gần như mỗi lần bánh xe lăn (12 lần, cách nhau 50–60 ms) phần trang vẽ chậm hơn một khung.
- **Mắt nhìn:** Owner, 01/01/2027: "Mượt, không giật" (https://github.com/AlexH-AI/Project-2C/pull/2157#issuecomment-8283568420).
- **Kiểm bộ đo:** trước và sau mỗi lượt, cố ý giữ luồng chính 0, 25, 60 ms, mỗi mức ba lần. Cách đếm "đủ nội dung" ra đúng cả 36 lần: không hụt; 33 ms; 67 ms (một lần 84 ms). Cách đếm "hiện ra" chỉ thấy 6 trong 24 lần giữ: viên "Lưu ý" có chấm nhấp nháy khi hôm nay có lịch, bộ dựng hình tự chạy chấm đó, nên màn hình vẫn có khung mới trong lúc trang bận.
- **Lần đo 19:09–19:21 cùng ngày** chỉ có cách đếm thứ nhất, và vì vậy phép kiểm của nó có lúc không thấy ca giữ 25, 60 ms. Phép kiểm đầu lượt dữ liệu tải còn đầy khoảng 20,8 ms dù không giữ gì, chưa rõ vì sao; lần này chuyển màn vài lần trước khi kiểm thì không có. Trên dữ liệu tải lúc đó Lịch hẹn, Tổng quan và Báo cáo mở ở một tháng trống. Số của nó không dùng nữa; hai chỗ 33 ms giữa chừng nó ghi (Báo cáo, thu hồ sơ về bảng) không gặp lại, kể cả ở ba lần bấm riêng mỗi chỗ có đọc trạng thái từng khung (`t714\state.log`).
- Dữ liệu mẫu neo 01/01/2027 có 900 KH đang mở, không phải 884 như dữ liệu neo 15/09/2026 mà mockup và dòng nghiệm thu ghi.
- Trên macOS không có số đo khung hình: Owner xem trên MacBook và chốt đạt ở lượt L8 (02/01/2027, cùng NT-MAC-27, NT-MAC-28).

## Kiểm tra trên `main`

Bản để phát hành là `2cb457d2`. Run CI trên `main` ở SHA này chỉ build exe; `pnpm verify` và e2e chạy ở head của PR #2154 (`09bb2f9`), có cùng cây file với `2cb457d2` (`git rev-parse <sha>^{tree}` ở cả hai: `8358e06f…`). Từ đó tới `2b4a5c59` không file nào của `apps/`, `packages/` đổi.

| Lệnh | Kết quả trên code của `2cb457d2` |
|---|---|
| `pnpm verify` | ✅ run `53098584429`, job Verify: lint, typecheck, ranh giới module, 8.329 test |
| `pnpm e2e` (Edge) | ✅ cùng job: 748/748, 0 flaky; có ca trọn vòng `e2e/full-cycle.spec.ts` |
| `pnpm verify:rust` | ✅ run `53103677535`, job Build portable exe: fmt, clippy, 157/157 test |
| Bản Windows | ✅ cùng run: artifact có exe và file cài, giữ tới 01/04/2027 |
| Bản Mac | ✅ run `53107756143` của `macos.yml`: `.dmg`, 140/140 test Rust, e2e WebKit 732 đạt, 1 flaky, 13 bỏ qua; giữ tới 01/04/2027 |
| `main` sau đó | ✅ CI của PR #2159 (test, probe) và run `53177461609` trên `0fac87c0` |

## Kích thước PR vượt ngưỡng

Tới 03/11/2026 (T-342): 324 PR merge vào `main` sau PR đóng Phase 5 (#514), từ #515 tới #974; 112 PR trong đó có code hoặc test. T-307 đếm tới 27/10 (#515 tới #858: 241 PR, 87 có code hoặc test); T-342 đếm tiếp #859 tới #974 (83 PR, 25 có code hoặc test). PR merge sau #974: mục "Từ #975 tới #2161" ở cuối. Lệnh đếm và lệnh rà: thân PR của T-307 (#859), trừ một chỗ khi ghi thêm PR. `count.mjs` ở đó đọc phía cũ của file (vùng `#[cfg(test)]`, khối codemap) ở `git merge-base origin/main <head>`; với PR xếp chồng merge bằng `--merge` (#709, #845), lệnh này trả về chính head. Phía cũ lấy theo `base.sha` của PR (`gh api repos/AlexH-AI/Project-2C/pulls/<n> --jq .base.sha`): đọc ở `git merge-base <base.sha> <head>`, đúng cả với PR xếp chồng merge bằng `--merge`. Đếm lại #709, #845 theo `base.sha` ra cùng số ở bảng. Phần đếm tiếp của T-342: lệnh và output ở thân PR #975, phía cũ đã đọc theo `base.sha`.

Ngưỡng ADR-0001 phụ lục: ≤ ~400 dòng code sản phẩm (SP), ≤ ~800 dòng tổng diff. Luật đếm:

- **Nguồn:** `additions` / `deletions` của từng file theo `gh api repos/AlexH-AI/Project-2C/pulls/<n>/files --paginate`. SP và tổng đều cộng dòng thêm với dòng xóa, như sổ đã làm với #801, #833.
- **Phân loại** theo `classifyFile` của `tools/size-report-core.mjs` (spec §6.2). Test: `*.test.*`, `*.spec.*`, `e2e/**`, `test-support.ts`, `fixtures/**`, golden, `playwright*.config.ts` và `vitest.config.ts` ở gốc repo, và phần từ dòng `#[cfg(test)]` trở đi của file Rust. Code còn lại là SP, kể cả `tools/*.mjs` (như #474 ở `phase-5.md`) và migration tự viết (mở đầu `-- Custom SQL migration file`). File mà `classifyFile` không đếm (tài liệu, `.json`, `.toml`) chỉ cộng vào tổng.
- **Không tính** (ADR-0001 phụ lục): lockfile; SQL, snapshot và journal do drizzle-kit sinh; bảng dữ liệu tĩnh của seed (`packages/db/src/seed-data.ts`); khối codemap trong `CLAUDE.md` của các package; `src-tauri/icons/*`.
- **Không xét** PR không đổi dòng code hay test nào. Sáu PR loại này vượt 800 dòng: kết quả eval #518, báo cáo gốc #609, #651, #718, kế hoạch lượt 4 #863, báo cáo gốc lượt 4 #894.
- **Bảng phụ "ở biên":** PR vượt không quá 6 % (SP 401–424, tổng 801–848) và không vượt ngưỡng kia quá 6 %. Vượt quá 6 % ở một ngưỡng thì vào bảng chính.

| PR | Task | Code sản phẩm | Tổng diff | Lý do nêu trong PR |
|---|---|---|---|---|
| #526 | T-201 | 582 (+260 / −322) | 762 (test 172) | không nêu |
| #539 | T-208 | 497 (+442 / −55) | 958 (test 461) | có: hàm kiểm chung và `listTrash` phải đi cùng nhau thì test trùng lỗi mới có nghĩa |
| #543 | T-210 | 433 (+427 / −6) | 915 (test 482) | có: Issue đã là nửa của B4; phần dôi là chuỗi `vi.ts` và fixture test bị Prettier ngắt dòng |
| #545 | T-211 | 457 (+443 / −14) | 828 (test 371) | có: hộp khôi phục cho đủ 5 loại |
| #572 | T-218 | 9 (+8 / −1) | 925 (test 829: probe, `stats.ts`) | có: probe là một luồng chạy liền |
| #669 | T-250 | 298 (+178 / −120) | 946 (test 641) | có: 6 mục test chấp nhận, 4 mục là e2e dựng dữ liệu qua màn |
| #709 | T-258 PR 1/2 | 287 (+281 / −6; gồm migration 0011 tự viết, 28) | 860 (test 573) | có: test D1–D11 dựng Thùng rác đủ năm loại; đây là đường mất dữ liệu duy nhất của app |
| #710 | T-258 PR 2/2 | 477 (+405 / −72) | 1 081 (test 533) | có: hàng đợi, hộp 11i, thông báo 11j và màn đi cùng nhau; task đã tách hai PR |
| #801 | T-286 | 432 (+205 / −227) | 785 (test 353) | có: mỗi lời gọi đổi tên tính một dòng − và một dòng +; Prettier bẻ import dài |
| #805 | T-287 | 418 (+282 / −136) | 930 (test 510) | có: 8 mục và 18 ghi chú sổ trong một Issue |
| #812 | T-288 | 666 (+376 / −290) | 900 (test 220) | có: ≈ 130 dòng dời nguyên văn tính hai lần; 8 mục của Issue cùng 5 ghi chú Mock của review #809 |
| #828 | T-291 | 549 (+405 / −144) | 1 294 (test 733) | có: Issue gom 12 mục; G5 §13.5 kê nhiều ca nhập |
| #833 | T-296 | 527 (+337 / −190) | 878 (test 342) | có: Issue gom 11 mục sổ của 5 review; 190 dòng xóa là hai khung hộp gõ chữ gom về một chỗ |
| #835 | T-297 | 753 (+567 / −186) | 1 578 (test 796) | có: Issue gom 19 mục sổ, thêm hàm đọc `db` Owner duyệt trong phiên |
| #845 | T-301 PR 1/2 | 791 (+385 / −406) | 1 103 (test 312) | có: ≈ 30 màn đổi dòng import, `PLAIN_SLOTS` dời sang test, 17 cột báo cáo viết lại; Owner đã tách task thành hai PR |
| #917 | T-322 | 465 (+387 / −78) | 938 (test 465) | có: phần vượt chủ yếu là test của các mục review và 29 ca Owner đồng ý viết lại; Owner chấp nhận cỡ (31/10) |
| #937 | T-329 | 1 451 (+735 / −716) | 3 428 (test 1 977) | có: tách Mock trích xuất sang file mới, không đổi hành vi; so cả PR thì ≈ 720 dòng dời nguyên văn tính hai lần, `mock-adapter.ts` còn lại nên git không ghép đổi tên; theo từng commit với `-M`: +323 / −288 |
| #939 | T-330 | 441 (+328 / −113) | 690 (test 232) | có: SP quá ~400 một chút, trong khoảng ~400–550 Issue ước lượng |
| #944 | T-335 | 394 (+389 / −5) | 1 297 (test 503) | có: Owner chấp nhận cỡ ngày 01/11, lúc PR còn 1 078 dòng; ngoài code công cụ (trong ngưỡng) và test là skill 334, tài liệu 66 |

Ở biên:

| PR | Task | Code sản phẩm | Tổng diff | Lý do nêu trong PR |
|---|---|---|---|---|
| #566 | T-216 | 287 (+272 / −15) | 833 (test 546) | có: thụt lề `describe.each`, bỏ thụt lề còn ≈ 560 |
| #568 | T-217 | 406 (+406 / −0) | 705 (test 299) | có: SP sát ~400, tính cả comment và dòng trống |
| #616 | T-232 | 423 (+364 / −59) | 768 (test 323) | không nêu |
| #817 | T-294 | 298 (+210 / −88) | 820 (test 473) | có: Issue gộp 6 mục sổ và ba quyết định Owner trong phiên |

- **Số trong bảng thay số của sổ và thân PR**, vì đếm theo cùng một luật: SP cộng cả dòng xóa (sổ ghi #539, #543, #545 theo dòng thêm); khối codemap bỏ, chữ viết tay của `CLAUDE.md` vẫn tính (#828: 1 294, sổ ghi 1 292); `seed-data.ts` không tính (#526: SP 582, không phải 621). #566 (tổng 833) và #817 (820) sổ ghi là vượt, nhưng chỉ vượt tổng ≤ 6 % nên ở bảng phụ.
- **23 / 112 PR có code vượt ngưỡng**, 19 ở bảng chính.
  - Tới #858: 19 / 87, 15 ở bảng chính. 8 PR là của đợt sửa sổ OPEN trước v1.0 (T-283…T-304), nơi mỗi Issue gom nhiều mục sổ; 5 PR của Thùng rác (T-208, T-210, T-211, hai PR của T-258). Hai PR không nêu lý do: #526, và #616 ở biên.
  - Từ #859 tới #974: 4 / 25, cả bốn ở bảng chính, không PR nào ở biên. Ba PR của Mock trích xuất `packages/ai` (#917 của đợt sửa lượt 4, #937 và #939 của đợt sửa sổ OPEN ở G7), một PR của pipeline `auto-issues` (#944). Cả bốn nêu lý do.

### Từ #975 tới #2161 (đếm lúc đóng phase, 02/01/2027)

Cùng luật đếm, nhưng đọc thẳng từ git: diff của commit merge so với cha thứ nhất, khớp số dòng GitHub ghi ở cả 1.132 PR. Chạy lại trên #515 – #974 ra đúng bảng trên: 112 PR có code, 19 ở bảng chính, 4 ở biên. Script ở thân PR đóng phase.

- **286 PR có code hoặc test, 77 vượt ngưỡng:** 68 vượt quá 6 %, 9 ở biên. Cả phase: **100 / 398 (25 %)**, 87 vượt quá 6 %. Trung vị của PR có code: 129 dòng sản phẩm, 398 dòng tổng.
- 21 trong 68 PR chỉ vượt tổng diff vì test hay tài liệu; code sản phẩm trong ngưỡng.
- Nhiều nhất là các màn mới của đợt phản hồi dùng thử (Tổng quan, Forecast, Báo cáo, thiết lập ban đầu) và công cụ pipeline. Lý do nêu ở từng PR không rà lại.

Vượt quá 6 %, ghi "PR sản phẩm / tổng":

#1285 286 / 1 224 · #1287 1 028 / 2 765 · #1289 0 / 966 · #1299 452 / 1 054 · #1301 407 / 1 043 · #1303 524 / 993 · #1338 446 / 620 · #1398 447 / 897 · #1400 469 / 1 137 · #1402 410 / 1 097 · #1406 591 / 927 · #1408 596 / 1 001 · #1410 493 / 1 239 · #1411 540 / 1 520 · #1420 727 / 1 439 · #1422 742 / 1 642 · #1457 42 / 1 692 · #1469 307 / 1 018 · #1471 696 / 1 091 · #1473 443 / 1 058 · #1477 531 / 988 · #1483 435 / 860 · #1485 763 / 1 281 · #1487 608 / 1 009 · #1489 682 / 1 371 · #1491 870 / 1 328 · #1493 661 / 1 256 · #1495 387 / 1 075 · #1505 488 / 853 · #1507 494 / 858 · #1566 5 / 1 446 · #1574 92 / 930 · #1615 229 / 1 194 · #1619 440 / 1 028 · #1624 596 / 913 · #1626 665 / 1 109 · #1628 1 090 / 1 537 · #1630 425 / 690 · #1651 1 112 / 2 830 · #1653 335 / 1 032 · #1662 1 122 / 2 311 · #1664 1 015 / 1 915 · #1666 503 / 961 · #1726 465 / 819 · #1735 532 / 728 · #1744 908 / 1 684 · #1748 414 / 866 · #1750 637 / 1 429 · #1752 636 / 1 163 · #1785 543 / 1 274 · #1788 840 / 1 376 · #1803 401 / 1 268 · #1826 427 / 680 · #1879 274 / 886 · #1885 1 171 / 1 937 · #1887 438 / 1 214 · #1889 857 / 1 402 · #1903 423 / 955 · #2042 432 / 2 106 · #2068 436 / 1 029 · #2070 305 / 888 · #2081 1 263 / 2 744 · #2087 21 / 967 · #2093 466 / 993 · #2098 187 / 1 027 · #2106 419 / 1 133 · #2115 77 / 1 203 · #2122 820 / 2 194

Ở biên: #1348 327 / 807 · #1404 359 / 836 · #1416 377 / 836 · #1418 247 / 807 · #1475 402 / 727 · #1644 342 / 838 · #1829 406 / 650 · #1891 340 / 801 · #2084 2 / 811

## Review đóng phase

Deep review Phase 1–6 (6D, kế hoạch `docs/process/deep-review-phase-1-6.md`), gói A–F; báo cáo gốc ở `docs/reviews/raw/<ngày>/`.

- **Lượt 1 (15/10, `8855345`):**
  - Reviewer: Claude, Codex, Muse Spark 1.3. Office Laptop chính thức, Home PC tham khảo.
  - Tổng hợp: `docs/reviews/2026-10-15-deep-review-phase-1-6-luot-1-tong-hop.md`.
  - **67** vấn đề DR6-01…67: **2 Medium**, 48 Low, 17 Nit. Hai Medium: khôi phục cuộc gặp giữ nhóm; bàn giao KH.
  - Owner chọn Phương án 2: 16 Issue #592–#607.
- **Lượt 2 (17/10, `4217ed4`):**
  - Reviewer: Claude, Codex; một đợt trên Home PC (ADR-0001 M7).
  - Tổng hợp: `docs/reviews/2026-10-17-deep-review-phase-1-6-luot-2-tong-hop.md`.
  - 59 DR6 có Issue: 52 đã sửa, 4 sửa một phần, 3 hồi quy.
  - 57 phát hiện mới → **36** vấn đề DR6-68…103: **1 Medium** (DR6-68, hồi quy do #616), 23 Low, 12 Nit. 0 bị bác.
  - Kết luận: chưa sẵn sàng ở `4217ed4`.
  - Owner chọn Phương án 3 (sửa hết): 12 Issue #652–#663. Lúc đó Owner quyết không có lượt 3; 19/10 đổi, thêm lượt 3 trước G7 (ADR-0001 M9).
- **Lượt 3 (20–21/10, `119e2e4`):**
  - Reviewer: Claude, Codex; một đợt trên Home PC. Phía Claude mỗi gói một phiên sạch như lượt 2 (Owner đổi 20/10, thay Workflow).
  - Tổng hợp: `docs/reviews/2026-10-21-deep-review-phase-1-6-luot-3-tong-hop.md`.
  - Kết quả đợt sửa lượt 2, 39 DR6: 38 đã sửa, 1 sửa một phần (DR6-69), 0 hồi quy.
  - 54 phát hiện mới → **31** vấn đề DR6-104…134: **0 Medium**, 21 Low, 10 Nit; thêm 3 mục KNOWN có bằng chứng mới. 0 bị bác.
  - Kết luận: chưa sẵn sàng ở `119e2e4`, chỉ vì Owner đã quyết sửa hết trước G7.
  - Owner 21/10 đồng ý cả 6 đề xuất của §9: 11 Issue #719–#729.
- **Đợt sửa lượt 3 (21–23/10):** 11 Issue #719–#729 (T-268…T-278) cho DR6-104…134, cùng #735 (T-280, thanh trên cùng che phần tử nhận focus: mục KNOWN của lượt 3, Owner 21/10 cho làm trước G7) và #752 (T-281: ca review #750 thấy phần sửa DR6-120 còn sót). Đóng hết 23/10.
- **Đợt sửa sổ OPEN trước v1.0 (23–26/10):** Owner 23/10 quyết sửa hết sổ ghi chú review trước v1.0 (#771): 22 Issue T-283…T-304 (#772–#790, #793, #797, #831). Đóng hết 26/10 (PR cuối #846).
- **Đợt sửa mục OPEN trước lượt 4 (28/10):** T-310…T-317 (#865–#868, #876, #880, #884, #889). Sổ OPEN rỗng từ #892 (điều kiện B2).
- **Lượt 4 (29–30/10, `2e51e25`):**
  - Reviewer: Claude, Codex (đợt 1, 29/10) và DeepSeek V4.1 Flash trong app WorkBuddy (đợt 2, 30/10), trên Home PC (ADR-0001 M10). Kế hoạch: T-309 #854.
  - Tổng hợp: `docs/reviews/2026-10-31-deep-review-phase-1-6-luot-4-tong-hop.md`.
  - Kiểm phần đã sửa của các đợt sửa từ sau lượt 3: bảng R1 37 dòng, 36 đã sửa, 1 sửa một phần (DR6-37), 0 hồi quy; bảng R2 32 Issue, đều đã sửa.
  - 34 phát hiện mới → **23** vấn đề DR6-135…157: **0 Medium**, 17 Low, 6 Nit; thêm 1 mục KNOWN có bằng chứng mới. 0 bị bác.
  - Kết luận: chưa sẵn sàng ở `2e51e25`, vì Owner đã quyết sửa hết trước G7 và DR6-37 còn một phần.
  - Owner 31/10 đồng ý cả 4 đề xuất của §9: 10 Issue #896–#905 (T-319…T-328).
- **Đợt sửa lượt 4, mục sổ [G7] và G7 (31/10–04/11):** T-319…T-356, bảng ở kế hoạch §L5.2. Code cuối ở `3d237b0` (T-350); sau đó chỉ tài liệu.
- **Lượt 5 (04–05/11, `37a80b6`):**
  - Reviewer: Claude Opus 5.5, Codex GPT Sol 6.1 (đợt 1, 04–05/11) và DeepSeek V4.1 Flash trong app WorkBuddy (đợt 2, 05/11), trên Home PC (ADR-0001 M12). Kế hoạch: T-357 #1025.
  - Tổng hợp: `docs/reviews/2026-11-05-deep-review-phase-1-6-luot-5-tong-hop.md`.
  - Kiểm phần đã sửa của ba đợt trên: bảng R1 25 dòng, 24 đã sửa, 1 sửa một phần (DR6-145), 0 hồi quy; bảng R2 28 Issue, đều đã sửa.
  - 41 phát hiện mới → **20** vấn đề DR6-158…177: **0 Medium**, 13 Low, 7 Nit. 1 bị bác.
  - Kết luận: chưa sẵn sàng ở `37a80b6`, vì Owner đã quyết sửa hết trước G7 (K47) và DR6-145 còn một phần.
  - Owner 05/11 đồng ý cả 4 đề xuất của §9: 8 Issue #1045–#1052 (T-363…T-370).
- **Đợt sửa lượt 5 và mục sổ G7 (05–06/11):** T-363…T-384, bảng ở kế hoạch §L6.2. Rồi T-386…T-388 (cách làm lượt 6).
- **Lượt 6 (07–08/11, `5b1328a`), lượt toàn bộ code cuối trước G7:**
  - Reviewer: Claude Opus 5.5 (9 phiên: gói A–F, chủ đề G rà gọn, H chữ người dùng, I bất đồng bộ), Codex GPT Sol 6.1 (đợt 1, 07/11) và agent WorkBuddy (đợt 2, 07–08/11; theo log: gói A Hy4, B–F DeepSeek V4.1 Flash), trên Home PC (ADR-0001 M13). Kế hoạch: T-385 #1117. Tiêu chí xong chốt trước (K48), đóng băng code (K49).
  - Tổng hợp: `docs/reviews/2026-11-08-deep-review-phase-1-6-luot-6-tong-hop.md` (T-389 #1131).
  - Bảng R1 20 dòng, R2 14 Issue: đều đã sửa, 0 hồi quy.
  - 103 phát hiện mới → **35** vấn đề DR6-178…212: **0 Medium**; **5 chặn phát hành** theo K48 (4 Low trục D, 1 Low trục G); 30 không chặn (25 Low, 5 Nit) → sổ [sau v1.0]. 0 bị bác.
  - Kết luận: chưa sẵn sàng ở `5b1328a` vì còn 5 vấn đề chặn; sau đợt sửa thì G7, không cần review lại vùng (không có Medium).
  - Owner 08/11 đồng ý cả 7 đề xuất của §9: 5 Issue #1134–#1138 (T-390…T-394). Cùng ngày đổi Q7: giảm dòng code của DR6-211 làm trước G7 (ngoại lệ K49): 3 Issue #1140–#1142 (T-395…T-397); CLR6-G4 vẫn [sau v1.0].
- **Lượt 7 (26–27/12, `406060ee` và `2bcf2737`), trước nghiệm thu v1.0:**
  - Reviewer: Claude Opus 5.6 (gói A–H, chủ đề I một con số, J dữ liệu không mất, K English), Neon (A–H), GPT `gpt-6.3-astra` qua Codex CLI (A–H), trên Home PC (ADR-0001 M26). Kế hoạch: `docs/process/deep-review-luot-7.md`.
  - Tổng hợp: `docs/reviews/2026-12-27-deep-review-luot-7-tong-hop.md` (T-698 #2120).
  - 93 phát hiện → **35** vấn đề DR6-213…246 và DR6-248: **2 Medium**; **7 chặn phát hành** (5 trục D, 2 trục S), 1 Owner chấp nhận (DR6-219), 27 không chặn (26 Low, 1 Nit) → sổ [khi sửa file]. 10 phát hiện hạ xuống Nit, không ghi. Thêm DR6-247 (Low · D, tắt máy Windows) khi sửa theo review của PR #2123: Owner chấp nhận.
  - Hiệu năng: mọi thao tác đã đo đều đạt ngưỡng trên exe `89a61ea5`. Mở app lại đo riêng ở T-695 cùng ngày, đạt. Chưa đo lại: mở app lần đầu, Dọn sạch Thùng rác (code đổi ở T-548, T-680 sau lần đo cuối), và khối "Khách hàng theo nhóm" mới trên exe. Bảng: `docs/reviews/raw/2026-12-27/common-baseline.md`.
  - Kết luận: chưa sẵn sàng nghiệm thu ở `2bcf2737`. Owner 27/12 đồng ý cả bốn đề xuất của §9, xếp DR6-248 thành vấn đề chặn và kéo thêm DR6-222, DR6-223: 8 Issue #2124–#2128 (T-700…T-704), #2130 (T-706), #2131 (T-707), #2132 (T-708), rồi #2129 (T-705) review lại vùng của hai Medium; không có lượt 8.
- **Đợt sửa lượt 7 và review lại vùng (27–29/12):** sửa hết các vấn đề chặn, kể cả DR6-248, cùng DR6-222, DR6-223, DR6-224. Review lại vùng của hai Medium (`docs/reviews/2026-12-29-review-lai-vung-luot-7-tong-hop.md`): không có Medium; CLR7-V1 sửa trước khi build (T-712, PR #2152). Owner 29/12: không review lại vùng nữa.
- **Cộng bảy lượt:** DR6-01…248, 0 Critical, 0 High, 5 Medium (lượt 1: 2, lượt 2: 1, lượt 7: 2), đều đã sửa. Owner chấp nhận hai Low ở trục dữ liệu: DR6-219 (đồng hồ máy bị vặn lùi), DR6-247 (tắt máy Windows khi còn thay đổi chưa lưu).

## Điều hướng (riêng 2C, `docs/metrics/README.md`)

`node tools/retro.mjs` trên Home PC, 30 phiên gần nhất (22/12/2026 → 02/01/2027).

| Chỉ số | Mục tiêu | Phase 5 (đầu) | Phase 6 (cuối) |
|---|---|---|---|
| Số lệnh dò trước lần sửa đầu (trung vị phiên task) | **≤ 5** | 12 | **12** (✗ chưa đạt; 11 phiên task, từ 2 tới 159) |
| Context ở lượt 3 | theo dõi | 72,7k (task), 75,5k (review) | **109,6k** (task), **111,9k** (review) |
| Dò sai đường | → 0 | trung vị 0 | trung vị **0** (4 phiên có 1 lần) |
| Số lần nạp HANDOFF mỗi phiên | **1** | trung vị 1 | trung vị **2** (task), 1 (review) |
| Độ dài HANDOFF | < 10.000 ký tự | 3.865 | **5.846** |
| PR chỉ để sửa HANDOFF | **0** | 0 | **0** |

Nhận xét: context lúc mở phiên tăng khoảng 37 nghìn token so với Phase 5, dù `CLAUDE.md` đã có trần từ M24. **566 trong 1.132 PR** chỉ sửa `docs/state/`, gần hết là PR sổ ghi chú; từ 22/12 mỗi đợt chỉ còn một PR sổ (M23).

## Điều kiện phát hành v1.0

Theo spec `docs/design/phase-6-hoan-thien.md` §1. Trạng thái ngày 02/01/2027, trên `2cb457d2`.

| # | Điều kiện | Trạng thái | Bằng chứng |
|---|---|---|---|
| 1 | Milestone Phase 6 đóng hết Issue | ✅ Đạt | 521 Issue, 0 mở |
| 2a | Kịch bản trọn vòng e2e xanh | ✅ Đạt | `e2e/full-cycle.spec.ts` ở run `53098584429` |
| 2b | Danh sách nghiệm thu của Owner đạt | ✅ Đạt, còn một dòng mới | 365 / 367 dòng đạt (L6, L7, L8); NT-EX-03, NT-DB-16 Owner đã bỏ (#1198). NT-MAC-41 (Thùng rác tiếng Anh trên Mac) thêm lúc đóng phase, **chưa thử** |
| 2c | Hiệu năng trên dữ liệu tải đạt ngưỡng §5.2 | ✅ Đạt | mục "Số đo G7, nghiệm thu L7"; đo trên Home PC |
| 2d | Exe chạy được trên hai máy | ⚠️ Đạt với bản cũ hơn | Home PC: `2cb457d2`. Office Laptop: bản cài ngày 30/11/2026 (NT-EX-02, 10, 11, 12); **bản để phát hành chưa chạy trên máy này** |
| 2e | Exe chạy được trên một máy Windows sạch | ❌ Chưa thử | NT-EX-03: Owner bỏ dòng này ngày 09/11/2026 (#1198) |
| 2f | Nâng từ exe Phase 5 không mất dữ liệu | ✅ Đạt | NT-EX-08, NT-EX-09 ở L7: `3d6c7fc` → `2cb457d2` |
| 3a | Các lượt deep review xong, Medium trở lên đã sửa; Low ở trục dữ liệu, an toàn, guardrail AI cũng vậy | ✅ Đạt | bảy lượt, 5 Medium đã sửa; DR6-219, DR6-247 Owner chấp nhận |
| 3b | Phần còn lại Owner đã quyết | ⏳ Còn ba mục Low | 134 mục (129 Low, 5 Nit) Owner nhận ngày 02/01/2027, không sửa cho v1.0: https://github.com/AlexH-AI/Project-2C/pull/2162#issuecomment-8309510085. Còn ở OPEN: tên nút của hộp Keychain trong hướng dẫn, và hai mục về Thùng rác tiếng Anh trên Mac (NT-MAC-41) |
| 4a | `pnpm verify`, `pnpm verify:rust`, `pnpm e2e` xanh trên SHA phát hành | ✅ Đạt | mục "Kiểm tra trên `main`" |
| 4b | Eval AI thật đạt ngưỡng sau đợt G5 | ✅ Đạt | `docs/metrics/ai-eval-2026-11-15.md`, `docs/metrics/ai-eval-2026-12-25-en.md` |
| 5a | Hướng dẫn sử dụng tiếng Việt có trong repo | ✅ Đạt | `docs/user-guide/`, 12 chương; đối chiếu với exe ở NT-HD-01 (L7, L8) |
| 5b | Hướng dẫn có trong bản phát hành | ⏳ Làm ở G7 | đính vào GitHub Release |
| + | Bản Mac build cùng SHA, thử trên Mac thật (ADR-0019 §8, §9) | ✅ Đạt | NT-MAC-01…40 ở L8 |

## Đánh giá cuối dự án

Thay `FINAL.md` (spec §7). Số của Phase 1–5 lấy từ `phase-1.md` … `phase-5.md`; Issue và PR đếm lại trên GitHub ngày 02/01/2027, PR chia theo lúc đóng milestone.

| Chỉ số | Phase 1 | Phase 2 | Phase 3 | Phase 4 | Phase 5 | Phase 6 |
|---|---:|---:|---:|---:|---:|---:|
| Thời gian | 26 – 28/09 | 26/09 | 26/09 – 02/10 | 02 – 07/10 | 07 – 11/10 | 11/10 – 02/01 |
| Issue của milestone | 10 | 10 | 57 | 65 | 41 | 521 |
| PR merge | \* | \* | 165 (cả Phase 1–3) | 83 | 67 | 1.132 |
| PR code PASS vòng đầu | 100% | 100% | 83% | 93% | 84% | 77% |
| Test unit | — | — | 782 | 1.630 | 2.220 | 8.329 |
| Test e2e (Edge) | — | — | 114 | 163 | 190 | 748 |
| Test Rust | — | — | 36 | 50 | 90 | 157 |
| Coverage toàn bộ, statements | — | — | 99,49% | 98,79% | 98,9% | 99,01% |
| Exe (byte) | 3.848.192 | — | 3.933.184 | 4.179.968 | 5.395.968 | 5.926.912 |
| Mở lại app | 1–2 s (ước) | — | ~1 s | ~1 s | ~1 s | 0,8 s (đo) |
| Điểm Owner | 8 | — | 8 / 8 / 8 | 8 / 8 / 8 | 8 / 8 / 8 | _Owner điền ở G7_ |
| Hạn mức Claude | không ghi | 100% một kỳ | ~2 tuần | ~3 tuần | ~2 tuần | _Owner điền ở G7_ |

Cả dự án tới nay: 704 Issue trong sáu milestone, 1.448 PR merge, 26/09/2026 → 02/01/2027.

- **Đạt mục tiêu của v1.0:** dùng được cả vòng việc hằng ngày (khách hàng, KYC, lịch hẹn, hợp đồng, báo cáo, Forecast, AI), bản Windows và bản Mac cùng code. Hai điều của mục tiêu chưa có bằng chứng trên đúng bản phát hành: máy thứ hai và máy Windows sạch (2d, 2e ở trên).
- **Dữ liệu không mất:** phần được kiểm kỹ nhất. Năm Medium của bảy lượt review đều đã sửa. Giới hạn đã nhận: tắt máy Windows khi app chưa lưu xong thì mất phần đang ghi (DR6-247).
- **Chất lượng giữ được khi code tăng hơn hai lần:** coverage không giảm, không lỗi Critical / High nào. Tỉ lệ PASS vòng đầu giảm còn 77 %; chưa tách được phần do PR lớn hơn và phần do review chặt hơn.
- **Cái giá:** Phase 6 dài gần ba tháng, năm phase trước cộng lại 16 ngày. Một nửa số PR chỉ để ghi sổ. Nếu làm tiếp: giữ một PR sổ mỗi đợt (M23), chốt số lượt review trước khi bắt đầu.
- **Chỗ mỏng nhất:** trong 137 mục còn lại, 19 mục là của Mock trích xuất (chỉ gặp khi dùng Mock, không phải AI thật), 37 mục là ca test chưa bắt được mọi lỗi; ngoài ra là tương phản cao của Windows và cửa sổ hẹp ở tiếng Anh.

## Việc hoãn sau v1.0

- **134 ghi chú Owner đã nhận** (`docs/state/review-notes.md`, phần ACCEPTED, nhóm "Đóng Phase 6"). Dễ gặp nhất khi dùng hằng ngày là sáu mục ★ trong bảng ở PR #2162; muốn sửa thì mở Issue.
- **Dữ liệu lớn:** ADR-0020, đo phân rã khi `project2c.db` ≈ 21 MB.
- **Đồng bộ hai máy:** `Project-2C-data`, S-1, gộp backup và xung đột (Owner 11/10/2026), xét cùng backup cloud.
- **Dữ liệu khách hàng thật:** xét lại luật "dữ liệu là giả lập" của `CLAUDE.md` và gỡ đóng băng code K49.
- **Đợt G5 kế:** các ghi nhận R2, R6, R7 của eval, bộ lọc tiếng Anh chặn nhầm vài câu nghiệp vụ (Owner 25/12/2026).

## Ghi chú

- **PASS vòng đầu** đếm theo comment `REVIEW:` đầu tiên của mỗi PR có code hoặc test, không tính `REVIEW-GPT:`. Phase 3–5 đếm PR code của task sản phẩm; Phase 6 đếm cả PR công cụ, nên hai bên không cùng mẫu hoàn toàn.
- **Số đo của Home PC và Office Laptop không so trực tiếp được.** Bản để phát hành chỉ đo trên Home PC.
- Trên Mac không có số đo tốc độ hay khung hình; Owner xem và chốt đạt (L8).
