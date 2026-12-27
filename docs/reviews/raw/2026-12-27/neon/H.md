XONG — gói H lượt 7, 2026-12-27 00:55

## 1. Thông tin phiên

- **Bên:** Neon
- **Gói:** H — Báo cáo và Excel (`apps/desktop/src/routes/reports/`)
- **SHA:** `406060ee9cb264219a04444530c53a6ef6f37b00` (`406060ee`)
- **`git status --short` đầu phiên:** *(rỗng)*
- **Giờ bắt đầu:** 2026-12-27 00:37 (+07:00)
- **Công cụ & model:** Antigravity, Gemini Neon (High)

## 2. Phát hiện

```
ID: NER7-H1
Mức · trục: High · C
Vị trí: apps/desktop/src/routes/reports/ledger-view.ts:196,266-271 (hệ quả nối tiếp ở apps/desktop/src/routes/reports/report-workbook.ts:365-372,412-431)
Tình trạng: CONFIRMED (chạy probe Playwright trên app web cổng 4473, script C:\workspace\dr7-neon\neon\H\probe.mjs mục P1)
Mô tả: Khi người dùng hủy hoặc dời một lịch hẹn ở ngày tương lai (thao tác bình thường được hỗ trợ ở NT-LH-27, NT-LH-28), bảng Lịch hẹn của Báo cáo (Sổ số, Bản tin góc nhìn RM, và hai sheet Excel Team – RM / Theo mốc) ẩn cột "Dời – hủy – không đến" thành "—" (ô trống trong Excel) nhưng vẫn cộng lịch đó vào cột "Tổng lịch". Kết quả: số trên hàng không tự cộng ra Tổng lịch, cột Theo mốc cộng dọc lệch dòng Tổng, Excel phải bỏ công thức SUM, và ở kỳ chưa bắt đầu Báo cáo mâu thuẫn trực tiếp với Tổng quan (NT-BC-03, golden lich-hen.md).
Tái hiện:
  1. Mở app web (`VITE_DEMO_ANCHOR=15/09/2026`), vào Lịch hẹn → tạo lịch Dự kiến ngày 22/09/2026 (mốc tương lai 21–27/09) và ngày 05/10/2026 (kỳ tương lai Tháng 10/2026), rồi Ghi kết quả → Hủy cả hai lịch.
  2. Vào Tổng quan → Tháng 10/2026: ô Lịch hẹn hiện `0 / 141 · Đã gặp 0 · Dời lịch / hủy / không đến 1 · Chưa ghi kết quả 0 · Dự kiến 140`.
  3. Vào Báo cáo → Sổ số → Lịch hẹn → Tháng 09/2026 · Theo mốc:
     - Hàng `21–27/09`: `["—", "—", "—", "108", "109"]` (Dự kiến 108 nhưng Tổng lịch 109; Dời – hủy – không đến bị che thành "—").
     - Cột Dời – hủy – không đến cộng dọc = 15 + 27 + 4 = 46, nhưng dòng Tổng ghi `47`.
     - File Excel sheet `Theo mốc`: hàng `21–27/09` có `missed=null, planned=108, total=109` (mất công thức `SUM`); dòng Tổng có `missed=47` (mất công thức `SUM(N5:N9)`).
  4. Chuyển sang Tháng 10/2026 · Theo team (và Theo mốc):
     - Hàng `Sao Mai`: `["—", "—", "—", "47", "48"]`; dòng `Tổng`: `["—", "—", "—", "140", "141"]` (lệch Tổng quan vốn ghi 1 Dời/hủy).
     - File Excel sheet `Team – RM` dòng Tổng: `missed=null, planned=140, total=141` (mất công thức).
Cùng mẫu: Quét toàn bộ `apps/` và `packages/` với `Select-String -Pattern 'BEGUN_ONLY'`: chỉ có một chỗ duy nhất là `apps/desktop/src/routes/reports/ledger-view.ts:196,266-271` (`BEGUN_ONLY = new Set(['met', 'missed', 'unrecorded'])`). Tổng quan (`overview-view.ts`) và Lịch hẹn đều đọc thẳng `appointmentCounts` không ẩn `missed`, nên không bị lỗi.
Chặn phát hành: có, vì mức High và trục C (lệch golden `lich-hen.md` "Tổng = Cộng 4 nhóm" và NT-BC-03 "Khớp Tổng quan" trên thao tác bình thường).
Hướng sửa: Bỏ `'missed'` khỏi `BEGUN_ONLY` trong `apps/desktop/src/routes/reports/ledger-view.ts:196` (vì lịch Dời/Hủy có thể xảy ra ở ngày sau hôm nay; chỉ `met` và `unrecorded` chắc chắn chưa phát sinh trước ngày đó); đồng thời trong `report-workbook.ts:412-431` cho phép công thức `SUM` ở dòng chưa bắt đầu với cột `total` (cộng `missed` và `planned`) hoặc dùng công thức `SUM` chuẩn cho các cột lịch hẹn của dòng Tổng (bỏ nhánh workaround `skip` cho `missed`). Ước lượng: ~10 dòng sản phẩm / ~25 dòng test (`ledger-view.test.ts`, `report-workbook.test.ts`).
```

```
ID: NER7-H2
Mức · trục: Medium · C
Vị trí: apps/desktop/src/routes/reports/forecast-workbook.ts:81,181-191
Tình trạng: CONFIRMED (chạy probe Playwright trên app web cổng 4473, script C:\workspace\dr7-neon\neon\H\probe.mjs mục P2; kiểm trên cả file Excel Báo cáo lẫn file Excel Forecast)
Mô tả: Trên sheet `Forecast` của cả file Excel Báo cáo và file Excel màn Forecast, ô `KPI tháng` ở dòng `Tổng` (góc nhìn Toàn bộ khi mọi team đã đặt KPI) được ghi là số cứng thay vì công thức cộng các dòng team. Khi người nhận mở file bằng Excel và sửa KPI của một team, dòng `Tổng` không cập nhật cả `KPI tháng` lẫn `% về đích` — trái ADR-0011 phụ lục đợt e ("KPI của dòng Tổng là tổng các team") và NT-BC-25 ("dòng team và dòng Tổng là công thức"), và khác hai sheet `Tóm tắt` / `Team – RM` trong cùng file.
Tái hiện:
  1. Mở Báo cáo (Tháng 09/2026, Toàn bộ) → Xuất Excel → đọc workbook bằng ExcelJS:
     - `Tóm tắt!J18`: `{ formula: "SUM(J15:J17)", result: 3300000000 }`
     - `Team – RM!J38`: `{ formula: "J5+J16+J27", result: 3300000000 }`
     - `Forecast!I38`: `3300000000` (số cứng, không có `formula`), trong khi `G38` là `G5+G16+G27`, `H38` là `F38+G38`, `J38` là `IFERROR(H38/I38,"")`.
  2. Vào Forecast (Toàn bộ) → Xuất Excel → đọc `Forecast!I38`: `3300000000` (cùng số cứng, không có `formula`).
Cùng mẫu: Quét tất cả file dựng Excel (`apps/desktop/src/routes/reports/*.ts`, `apps/desktop/src/routes/forecast/forecast-file.ts`) với `Select-String -Pattern "setFigure|sumOver|sumOf|noKpi|amount\('target'"`:
  - `report-workbook.ts:378` (`Tóm tắt`): dòng Tổng có `SUM` cho `kpi` (đúng).
  - `report-workbook.ts:392` (`Team – RM`): dòng Tổng có `J5+J16+J27` cho `kpi`, dòng team bỏ `noKpi` (đúng).
  - `forecast-workbook.ts:81` (`Forecast`): truyền `{}` ghi đè mặc định `{ sum: true }` của `amount(...)`, làm dòng Tổng mất công thức `sumOf` (sai).
Chặn phát hành: có, vì mức Medium và trục C (trái hợp đồng công thức Excel ở ADR-0011 phụ lục đợt e & NT-BC-25; sửa KPI team trong Excel làm `Tổng` và `% về đích` sai âm thầm).
Hướng sửa: Đổi `amount('target', t('reports.excel.kpi'), {})` ở `apps/desktop/src/routes/reports/forecast-workbook.ts:81` thành `amount('target', t('reports.excel.kpi'))` (giữ `sum: true`). Nhờ điều kiện `shown === value` sẵn có ở dòng 187–188: dòng team (các RM có `target = null` → `shown = 0 !== value`) và góc nhìn một team vẫn giữ số nhập, trường hợp thiếu KPI team (`value = null`) vẫn để trống, còn dòng Tổng của Toàn bộ khi đủ KPI tự sinh công thức `I5+I16+I27`. Ước lượng: 1 dòng sản phẩm / ~5 dòng test (`report-workbook.test.ts:1699` thêm kiểm tra `I11`).
```

```
ID: NER7-H3
Mức · trục: Low · A
Vị trí: apps/desktop/src/routes/reports/reports-view.ts:235 + apps/desktop/src/i18n/en.ts:2003; apps/desktop/src/routes/reports/forecast-workbook.ts:144 + apps/desktop/src/i18n/en.ts:258; apps/desktop/src/routes/reports/brief-view.ts:381-382
Tình trạng: CONFIRMED (chạy probe Playwright trên `http://localhost:4473/?demo=USD#/reports`, script C:\workspace\dr7-neon\neon\H\probe.mjs mục P3)
Mô tả: Ở giao diện tiếng Anh (USD/AUD), các nhãn tháng trong Báo cáo và sheet Forecast của file Excel vẫn hiển thị kiểu đánh số (`Month 1`…`Month 12`, `Month 9 · 15/09 – 30/09`, `04/2026`…`09/2026`) thay vì tên tháng tiếng Anh (`Jan`…`Dec` / `September` / `Apr 2026`…`Sep 2026`) theo golden `docs/golden/so-va-tien-te.md` §7 (Y10, Y13) và các màn khác sau T-631 (#1957).
Tái hiện:
  1. Mở `http://localhost:4473/?demo=USD#/reports` (Tháng 09/2026):
     - Bản tin trang 4 (`Trends · last 6 periods`): nhãn cột biểu đồ là `["04/2026", "05/2026", "06/2026", "07/2026", "08/2026", "09/2026\nto today"]`, trong khi bảng ngay bên dưới ghi `["Apr 2026", "May 2026", ..., "Sep 2026 · to today"]`.
  2. Chuyển sang kỳ Năm (2026) → Ledger → By interval:
     - Cột đầu bảng trên màn và cột A của sheet Excel `By interval` (và `Summary` góc nhìn Team/RM) đều ghi `["Month 1", "Month 2", ..., "Month 9 (up to 15/09)", ..., "Month 12"]`.
  3. Xuất Excel ở USD → sheet `Forecast`: dải cột F3:J3 ghi `"Month 9 · 15/09 – 30/09"`.
Cùng mẫu: Quét toàn repo với `Select-String -Pattern 'Month \{|formatPeriodValue\('`:
  - Trong `en.ts`, các chỗ dùng `Month {…}` còn sót là `reports.mark.month` (`:2003`), `reports.excel.forecast.month` (`:258`) và `period.monthName` (`:167`, chỉ làm fallback khi `monthCell` không đặt; `period-labels.ts:36` đã gán `monthCell` dùng `formatMonthName` nên lịch chọn kỳ không bị).
  - Trong `brief-view.ts:382`, `trendShortLabel` gọi `formatPeriodValue(period)` thay vì `periodText(period, 'narrow')` nên không đổi sang `Apr 2026`…`Sep 2026` ở tiếng Anh. (Các chỗ gọi `formatPeriodValue` khác ở `overview/` và `team/` nằm ngoài gói H.)
Chặn phát hành: không, vì mức Low ở trục A (chỉ sai hiển thị nhãn tiếng Anh, vào sổ ghi chú `[khi sửa file]` theo §5).
Hướng sửa: Dùng `monthWord(mark.start, 'long')` (hoặc `'short'`) ở `reports-view.ts:235` với `en.ts` `'reports.mark.month': '{month}'`; dùng `monthWord(today, 'short')` ở `forecast-workbook.ts:144` với `en.ts` `'reports.excel.forecast.month': '{month} · {range}'`; và dùng `periodText(period, 'narrow')` trong `trendShortLabel` ở `brief-view.ts:382`. Ước lượng: ~6 dòng sản phẩm / ~12 dòng test (`reports-view.test.ts`, `brief-view.test.ts`, `report-workbook.test.ts`).
```

```
ID: NER7-H4
Mức · trục: Low · E
Vị trí: apps/desktop/src/routes/reports/brief-view.ts:222-226
Tình trạng: CONFIRMED (chạy probe Playwright trên app web cổng 4473, script C:\workspace\dr7-neon\neon\H\probe.mjs mục P4b)
Mô tả: Khi xem kỳ nằm ở biên đầu của miền năm 1900–2100 (ví dụ Năm 1900, Tháng 01/1900 hoặc Ngày 01/01/1900), dòng giải thích không so sánh dưới bốn số của Báo cáo (Bản tin, Sổ số và sheet Excel Tóm tắt) ghi "Không so với kỳ trước: chưa có dữ liệu của kỳ đó" thay vì nêu đúng lý do "kỳ trước ngoài miền 1900–2100 · không so" như màn Tổng quan (`overview-view.ts:235`).
Tái hiện:
  1. Mở Tổng quan → chọn kỳ Năm → `1900`: ô Doanh số ghi `kỳ trước ngoài miền 1900–2100 · không so`.
  2. Mở Báo cáo → chọn kỳ Năm → `1900`: Bản tin và Sổ số ghi `Không so với kỳ trước: chưa có dữ liệu của kỳ đó`.
Cùng mẫu: Quét `notCompared\.outOfRange|comparedLine` trên toàn repo: `overview-view.ts:235` kiểm `windows === null` để trả `overview.notCompared.outOfRange`; chỉ `brief-view.ts:222-226` (dùng bởi `BriefPages.tsx:387`, `LedgerView.tsx:213`, `report-workbook.ts:189`) bỏ sót nhánh `canShift(period, -1) === false`.
Chặn phát hành: không, vì mức Low ở trục E (điều kiện biên hiếm — năm 1900, chỉ khác câu giải thích).
Hướng sửa: Trong `comparedLine` (`brief-view.ts:222-226`), khi `period.kind !== 'custom'` và `!canShift(period, -1)`, trả `t('overview.notCompared.outOfRange', { from: MIN_YEAR, to: MAX_YEAR })` giống `overview-view.ts:235`. Ước lượng: 3 dòng sản phẩm / 4 dòng test (`brief-view.test.ts`).
```

## 3. Kịch bản đã thử

- Chạy toàn bộ unit test của gói H (`node node_modules/vitest/vitest.mjs run apps/desktop/src/routes/reports/`): 7 file, 196/196 ca đạt (5.07s).
- Dựng lịch hẹn tương lai (22/09/2026 và 05/10/2026) rồi hủy → so Tổng quan vs Báo cáo Sổ số (Theo mốc / Theo team) vs Excel (`Theo mốc` / `Team – RM`): **phát hiện NER7-H1**.
- Xuất Excel Báo cáo (Tháng 09/2026, Toàn bộ) và Excel màn Forecast (Toàn bộ) → kiểm công thức dòng Tổng của `Tóm tắt`, `Team – RM`, `Forecast`: **phát hiện NER7-H2** (`Forecast!I38` là số cứng `3300000000`, thiếu công thức).
- Mở Báo cáo ở English + USD (`/?demo=USD#/reports`): kiểm Bản tin 4 trang, kỳ Ngày, kỳ Năm · By interval, Xu hướng, cửa sổ 1100 × 700 (Win & Mac, mở team), `emulateMedia print` (4 trang PDF), xuất Excel: không tràn ngang/cắt chữ, 0 lỗi console; **phát hiện NER7-H3** (`Month 1`…`Month 12`, `Month 9 · 15/09 – 30/09`, `04/2026`…`09/2026`).
- Mở Báo cáo ở English + AUD (`/?demo=AUD#/reports`) tại 1100 × 700 (Win & Mac, mở team) và xuất Excel 7 sheet: `winOverflow=0`, `scroll=0`, `past=0`, `clipped=false`, 0 lỗi console.
- Chuỗi tạo KH → nộp & phát hành HĐ tháng 08 → hủy ngày 15/09 → kiểm Bản tin trang 2, Sổ số `HĐ hủy`, Excel `HĐ hủy` tháng 09 và tháng 08: khớp hoàn toàn (có ở tháng 09, không có ở tháng 08).
- Xóa KPI tháng 09 của một team (`Bình Minh`) → kiểm Bản tin, Sổ số và Excel (`Tóm tắt`, `Team – RM`, `Forecast`): dòng KPI ẩn trên Bản tin, mọi ô KPI và % dòng Tổng trên cả 3 sheet đều trống (`null`), không lỗi `#DIV/0!`.
- Thiết lập dữ liệu Trắng (`?setup` → Trắng, 0 team, 0 RM) → mở Bản tin (4 trang), Sổ số (1 dòng Tổng), xuất Excel (6 sheet, không có `Xu hướng` do 0 dữ liệu trước): 0 lỗi console, không vỡ công thức hay `dataBar`.
- Kỳ Tùy chọn > 31 ngày (`20/07/2026 – 15/09/2026`): Bản tin 4 trang (trang 4 không có Xu hướng), Sổ số Theo mốc chia 3 mốc tháng (`20–31/07`, `01–31/08`, `01–15/09`), Excel 6 sheet (có `Forecast`, không có `Xu hướng`).
- Từ kỳ Năm 2025 bấm `Ctrl+K` → `Xuất Excel Báo cáo`: đổi kỳ về `Tháng 09/2026` và xuất đúng `bao-cao_2026-09_toan-bo_2026-09-15.xlsx`.
- Biên Năm 1900 trên Tổng quan vs Báo cáo: **phát hiện NER7-H4**.
- Đo nhanh 2 lượt liền nhau trên bản web cổng 4473 (Tháng 09/2026, Toàn bộ): chuyển Bản tin → Sổ số `38 / 62 ms`, Sổ số → Bản tin `68 / 62 ms`, Xuất Excel `196 / 99 ms` (không vượt ngưỡng).

## 4. File trong danh sách không đọc kỹ

- `apps/desktop/src/routes/reports/report-workbook.test.ts` (1.824 dòng; chỉ đọc kỹ phần từ dòng 1200–1824 gồm `HĐ hủy`, `Xu hướng`, English/AUD, `addForecastSheet`, và chạy toàn bộ 63 ca): 1.199 dòng đầu là test đã xanh cho `Tóm tắt` / `Team – RM` / `Theo mốc` đã đối chiếu trực tiếp qua code sản phẩm và probe.
- `apps/desktop/src/routes/reports/ledger-view.test.ts` (720 dòng), `brief-view.test.ts` (657 dòng), `reports-view.test.ts` (515 dòng): mỗi file đọc kỹ 300 dòng đầu và chạy đủ toàn bộ 109 ca unit test; không đọc hết nửa sau của các file test vì đã đọc từng dòng toàn bộ 13 file sản phẩm của gói H.
- `apps/desktop/src/routes/reports/test-support.ts` (14 dòng): chỉ là helper `dayCell` / `excelDay` cho test.

## 5. Trục đã xét không thấy lỗi

- **D (dữ liệu):** Đã đọc toàn bộ `reports-view.ts`, `ledger-view.ts`, `brief-view.ts`, `trend-view.ts`, `ReportExport.tsx`, `report-workbook.ts`, `paper-workbook.ts`, `forecast-workbook.ts`, đối chiếu với `packages/domain/src/{stats,appointment-counts,stage-snapshot,highlights,compare,period}.ts` và `packages/db/src/team.ts`; chạy chuỗi tạo/hủy HĐ khác tháng, xóa KPI team, dữ liệu trắng, dữ liệu thay đổi khi đang xuất (`revision` guard trong `ReportExport.tsx`). Không thấy mất/hỏng dữ liệu lưu hay tính sai chỉ số Doanh số / HĐ / Tỷ lệ chốt / Tỷ lệ hủy / KH theo nhóm.
- **S (an toàn ở ranh giới):** Đã kiểm tra `cellText` (lọc XML 1.0 + escape `_xHHHH_`) ở mọi chỗ ghi chữ trong `paper-workbook.ts`, `report-workbook.ts`, `forecast-workbook.ts`, `forecast-file.ts`; kiểm tra `slug` + giới hạn độ dài `reportFileName` / `forecastFileName`; kiểm tra che tên KH (`PaperCustomerName`, `CustomerName`, bản in/Excel luôn ghi tên đầy đủ); kiểm tra `writePaperWorkbook` chỉnh thứ tự `<outlinePr>` / `<pageSetUpPr>`. Không thấy lỗ hổng tiêm XML/đường dẫn/rò tên che trên màn tối.
- **G (guardrail AI):** Không áp dụng cho gói H (Báo cáo không gọi AI; câu tóm tắt, đoạn dẫn và Nhận xét đều theo luật cố định).
- **P (hiệu năng):** Đã đo 2 lượt liền nhau trên bản web cổng 4473 (Bản tin ↔ Sổ số 38–68 ms, Xuất Excel 99–196 ms) và đối chiếu `baseline.md` (`reports.export-excel` trung vị 67 ms ≤ 500 ms). Không có thao tác chậm bất thường.
- **T (test xanh khi code sai):** Đã chạy 196 ca unit test của gói H và rà `report-workbook.test.ts`, `e2e/reports.spec.ts`. (Các khoảng trống test cho `I11` ở `addForecastSheet` và `missed` tương lai đã gắn thẳng vào hướng sửa của NER7-H1 và NER7-H2, không tách thành phát hiện riêng.)

## 6. Bảng đếm mức × trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | **1** |
| Medium | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | **1** |
| Low | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | **2** |
| **Tổng** | **0** | **0** | **0** | **2** | **1** | **0** | **1** | **0** | **4** |

## 7. Kết thúc phiên & tự khai

- **`git status --short` cuối phiên:** *(rỗng)*
- **Giờ xong:** 2026-12-27 00:55 (+07:00)

Tự khai:
- Mạng / GitHub / web đã dùng: không dùng mạng ngoài, không mở GitHub, không chạy `gh` hay `search_web`; chỉ chạy bản web cục bộ ở `http://localhost:4473` và chặn mọi mạng ngoài `127.0.0.1` / `localhost` trong probe Playwright.
- Đọc hay ghi ngoài `C:\workspace\dr7-neon\`: không đọc và không ghi gì ngoài `C:\workspace\dr7-neon\` (chỉ chạy Node/Edge sẵn có của máy, chỉ ghi `C:\workspace\dr7-neon\neon\H.md` và thư mục `C:\workspace\dr7-neon\neon\H\`).
- Nguyên văn `git status --short` cuối phiên: `` (rỗng).
