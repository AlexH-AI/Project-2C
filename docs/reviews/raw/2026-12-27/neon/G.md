XONG — gói G lượt 7, 2026-12-27 12:38:23

# Báo cáo Deep Review Lượt 7 — Gói G (Tổng quan và Forecast)

## 1. Thông tin phiên

- **Bên:** Neon (độc lập, chỉ đọc)
- **Gói:** G — Tổng quan và Forecast (`apps/desktop/src/routes/Overview.tsx`, `apps/desktop/src/routes/overview/*`, `apps/desktop/src/routes/forecast/*`, cùng diff PR #2122 `406060ee..2bcf2737` ở ngoài gói G)
- **SHA ghim:** `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6` (`2bcf2737`, bản ghim thứ hai sau PR #2122 T-699)
- **`git status --short` đầu phiên:** *(rỗng)*
- **Giờ bắt đầu:** 2026-12-27 01:13:17 (+07:00)
- **Giờ xong:** 2026-12-27 12:38:23 (+07:00)
- **Công cụ và model:** Antigravity, Gemini Neon (High)

---

## 2. Phát hiện

*(Xếp từ nặng tới nhẹ. Không có phát hiện mức Critical, High hay Medium; ba phát hiện mức Low ở trục A và C.)*

### NER7-G1

- **ID:** `NER7-G1`
- **Mức · trục:** Low · A
- **Vị trí:** `apps/desktop/src/routes/forecast/ForecastDays.tsx:397-403`
- **Tình trạng:** CONFIRMED — chạy probe Playwright trên bản web cổng `4473` (`C:\workspace\dr7-neon\neon\G\probe-g5.mjs` và `probe-g2.mjs`):
  - `node C:\workspace\dr7-neon\neon\G\probe-g5.mjs` trên `http://localhost:4473/?demo=USD#/forecast` trả về nút ô ngày đầu tiên: `textContent: "15Tuesday 15/09$98.73K12 appointmentsno case size"`, `innerText: "15 Tuesday 15/09 $98.73K 12 appointments no case size"`.
  - Ở bản Tiếng Việt (`probe-g2.mjs`), bộ chọn Playwright `getByRole('button', { name: /lịch thiếu case size/ })` khớp nhầm cả 11 nút ô ngày trên lưới tháng (ví dụ nút `Thứ Ba 15/09 140 tr 4 lịch thiếu case size`), vì `<span class="sr-only">{t('forecast.card.missing')}</span>` đứng liền ngay sau `{t('forecast.ahead.count', { count: day.entries.length })}` không có dấu ngăn.
- **Mô tả:** Trên lưới tháng của màn Forecast, chấm cam báo ngày có lịch thiếu case size gắn `<span class="sr-only">{t('forecast.card.missing')}</span>` ngay sau số tổng lịch của ngày mà không có dấu cách hay dấu ngăn, và dùng lại chuỗi của một thẻ đơn (`"thiếu case size"` / `"no case size"`). Trình đọc màn hình đọc liền `"4 lịch thiếu case size"` / `"12 appointments no case size"` (DOM `textContent` dính chữ `"12 appointmentsno case size"`), khiến người dùng khiếm thị hiểu nhầm cả 12 lịch của ngày đó đều thiếu case size trong khi ô đang hiện tổng tiền (`140 tr` / `$98.73K`).
- **Tái hiện:** Mở `http://localhost:4473/?demo=USD#/forecast` (hoặc `/#/forecast`), xem lưới tháng và đọc tên truy cập (`textContent` / `innerText` / accessibility tree) của ô ngày `15/09` có chấm cam: nghe `"Tuesday 15/09 $98.73K 12 appointments no case size"` (`textContent`: `"12 appointmentsno case size"`).
- **Cùng mẫu:** Chạy `git grep -n "sr-only" apps/desktop/src/routes/overview/ apps/desktop/src/routes/forecast/` → 3 chỗ (`ForecastDays.tsx:343`, `ForecastDays.tsx:401`, `ForecastMissing.tsx:99`). Hai chỗ còn lại (`ForecastDays.tsx:343` đứng riêng như phần tử con của nút cạnh `<b>`, `ForecastMissing.tsx:99` là nhãn riêng của `MoneyField`) không dính chữ và không lệch nghĩa; chỉ `ForecastDays.tsx:401` sai.
- **Chặn phát hành:** không, vì mức Low ở trục A (theo kế hoạch §5: vào sổ ghi chú).
- **Hướng sửa:** Thêm một khóa i18n riêng cho dấu chấm cam trên ô ngày (ví dụ `forecast.day.hasMissing`: `' · có lịch thiếu case size'` / `' · some missing case size'`, có khoảng trắng/dấu ngăn đầu chuỗi hoặc đặt trước bằng `{' · '}` trong `<span className="sr-only">`). Ước: ~4 dòng sản phẩm (`ForecastDays.tsx`, `vi.ts`, `en.ts`) / ~5 dòng test.

---

### NER7-G2

- **ID:** `NER7-G2`
- **Mức · trục:** Low · A
- **Vị trí:** `apps/desktop/src/routes/overview/cumulative-view.ts:136-138` và `apps/desktop/src/routes/reports/forecast-workbook.ts:144` (được `apps/desktop/src/routes/forecast/forecast-file.ts:141` gọi) cùng `apps/desktop/src/i18n/en.ts:258`
- **Tình trạng:** CONFIRMED — chạy probe Playwright trên bản web cổng `4473`:
  - `node C:\workspace\dr7-neon\neon\G\probe-g5.mjs` trên `http://localhost:4473/?demo=USD#/overview` chuyển kỳ sang `Year` (`2026`): nhãn SVG và mô tả ẩn của biểu đồ lũy kế ghi `"Forecast by the end of 09/2026"` (`chartDesc: ["This year · $7.63 Mil, Forecast by the end of 09/2026 · $9.28 Mil"]`), dùng tháng dạng số `09/2026` trong câu tiếng Anh thay vì tên tháng ngắn `Sep 2026` (golden `docs/golden/so-va-tien-te.md` §7 Y10/Y13).
  - `node C:\workspace\dr7-neon\neon\G\probe-excel-en.mjs` bấm `Export to Excel` trên `http://localhost:4473/?demo=USD#/forecast`, tải `forecast_all_2026-09-15.xlsx` và đọc bằng ExcelJS: hàng 3 dải tiêu đề sheet `Forecast` ghi nguyên văn `'Month 9 · 15/09 – 30/09'` thay vì `'Sep · 15/09 – 30/09'` (dù màn Forecast đã đổi sang `monthWord(today, 'short')` ở T-659 PR #2018).
- **Mô tả:** Ở giao diện English, nhãn điểm cuối đường dự kiến kỳ Năm trên Tổng quan ghi `"Forecast by the end of 09/2026"` và dải tiêu đề tháng trên sheet `Forecast` của file Excel Forecast ghi `"Month 9 · 15/09 – 30/09"`, còn sót cách viết tháng bằng số kiểu tiếng Việt so với quy ước tên tháng tiếng Anh của golden `so-va-tien-te.md` §7 (Y10, Y13) và phần còn lại của màn Forecast sau T-659.
- **Tái hiện:**
  1. Mở `http://localhost:4473/?demo=USD#/overview` → bấm viên kỳ → chọn `Year` → `2026` → xem nhãn điểm cuối nét đứt trên biểu đồ Doanh số: `"Forecast by the end of 09/2026"`.
  2. Mở `http://localhost:4473/?demo=USD#/forecast` → bấm `Export to Excel` → mở sheet `Forecast`, ô `F3:J3` ghi `"Month 9 · 15/09 – 30/09"`.
- **Cùng mẫu:** Chạy `git grep -n "Month {" apps/desktop/src/i18n/en.ts` và `git grep -n "\.month\b" apps/desktop/src/routes/`:
  - Trong gói G: `apps/desktop/src/routes/overview/cumulative-view.ts:137` (dùng `formatPeriodValue` thay `periodText(..., 'narrow')`) và `apps/desktop/src/routes/forecast/forecast-file.ts:141` (gọi `addForecastSheet`).
  - Ngoài gói G (cùng mẫu `Month {month}` / `month {month}` tiếng Anh): `apps/desktop/src/routes/reports/forecast-workbook.ts:144` (`en.ts:258`), `apps/desktop/src/routes/reports/reports-view.ts:236` (`en.ts:2000` `'reports.mark.month': 'Month {month}'`), `apps/desktop/src/routes/team/TeamScreen.tsx:398` (`en.ts:801` `'team.brief.when': 'month {month}, up to {date}'`), và `apps/desktop/src/i18n/en.ts:167` (`'period.monthName': 'Month {value}'`).
- **Chặn phát hành:** không, vì mức Low ở trục A (theo kế hoạch §5: vào sổ ghi chú).
- **Hướng sửa:** Dùng `periodText(periodOf('month', range.end), 'narrow')` ở `cumulative-view.ts:137` (VN vẫn ra `09/2026`, EN ra `Sep 2026`); dùng `monthWord(today, 'short')` (hoặc `monthWord(mark.start, 'short')`) cho các khóa `reports.excel.forecast.month` (`'{month} · {range}'` ở `en.ts`), `reports.mark.month` (`'{month}'`), và `team.brief.when` (`'{month}, up to {date}'`). Ước: ~10 dòng sản phẩm / ~12 dòng test.

---

### NER7-G3

- **ID:** `NER7-G3`
- **Mức · trục:** Low · C
- **Vị trí:** `apps/desktop/src/routes/forecast/ForecastScreen.tsx:287-293`
- **Tình trạng:** CONFIRMED — chạy probe Playwright trên bản web cổng `4473` (`C:\workspace\dr7-neon\neon\G\probe-g3.mjs`, log `task-158.log`):
  - Tạo team `Bằng KPI` với KPI tháng `500 tr`, 1 RM, 1 KH `N1` có 1 lịch dự kiến ngày `16/09/2026` case size `500 tr` (đã đạt `0 VNĐ`, dự kiến tháng `500 tr` ⇒ về đích `500 tr` = đúng `100%` KPI).
  - Mở Forecast cho team `Bằng KPI`: tiêu đề đường băng hiện nguyên văn `"về đích 500 tr · 100% KPI · vượt 0 VNĐ"`.
  - Mở Tổng quan cho cùng team `Bằng KPI`: thẻ Điểm nhấn (`highlight-text.ts:115-119`) hiện nguyên văn `"Đã đạt 0% mục tiêu tháng · 0 VNĐ / 500 tr · dự kiến về đích 500 tr"` (không ghi `"vượt 0 VNĐ"`).
- **Mô tả:** Khi số "về đích" của tháng đúng bằng KPI (`landing === target`, tức `gap = { kind: 'over', amount: 0 }`), đường băng màn Forecast vẫn in cụm `"· vượt 0 VNĐ"` (tiếng Anh: `"· over by $0.00"` / `"· over by 0 VNĐ"`), trái nghĩa thường và không nhất quán với câu Điểm nhấn trên Tổng quan cho cùng dữ liệu (`highlight-text.ts:115` đã ẩn vế vượt/thiếu khi `gap === 0`). *(Ghi chú nguồn: `docs/design/mockups/forecast.html:757` và `docs/golden/forecast.md` cũng viết `land >= kpi ? 'vượt ...'` mà chưa tách riêng ca `gap === 0`, trong khi điều kiện biên (c) của Điểm nhấn đã chốt ẩn vế này khi bằng mục tiêu.)*
- **Tái hiện:** Trên bản web cổng `4473`, tạo team có KPI tháng `500 tr`, thêm 1 RM và 1 KH `N1`, đặt 1 lịch ngày `16/09/2026` với case size `500 tr`, rồi chọn góc nhìn team đó trên Forecast → thấy `"về đích 500 tr · 100% KPI · vượt 0 VNĐ"`.
- **Cùng mẫu:** Chạy `git grep -n "forecast\.gap\." apps/desktop/src/`:
  - `apps/desktop/src/routes/forecast/ForecastScreen.tsx:291`: không kiểm tra `gap.amount > 0` → in `"vượt 0 VNĐ"`.
  - `apps/desktop/src/routes/overview/highlight-text.ts:116`: có `gap !== 0 && ...` → đúng.
  - `apps/desktop/src/routes/overview/highlight-text.ts:137`: có `gap !== 0 && ...` → đúng.
- **Chặn phát hành:** không, vì mức Low ở trục C (chỉ xảy ra khi `về đích === KPI` đúng tới đồng, chỉ là hiển thị).
- **Hướng sửa:** Ở `ForecastScreen.tsx:290-291`, chỉ vẽ vế `· vượt / còn thiếu` khi `gap.amount > 0` (hoặc hiện nhãn riêng khi `gap.amount === 0` nếu muốn). Ước: ~3 dòng sản phẩm / ~6 dòng test.

---

## 3. Kịch bản đã thử

1. **Kiểm tra nền git và diff PR #2122 (`406060ee..2bcf2737`):** `git rev-parse HEAD` đúng `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`, `git status --short` rỗng; đọc toàn bộ diff 24 file ngoài gói G và quét `git grep` mọi ký hiệu đã xóa (`BarChart`, `type: 'bar'`, `{today|`, `stage-chart`, khóa `overview.stages.*` cũ) — không màn nào khác bị gãy; `eachMark` tách sang `reports/each-mark.ts` sạch; `chartMarks` còn export và dùng trong `period.ts` / test domain đúng ghi chú `known.md`.
2. **Chạy toàn bộ unit test vùng gói G + domain liên quan (Vitest):** `node node_modules/vitest/vitest.mjs run apps/desktop/src/routes/overview apps/desktop/src/routes/forecast apps/desktop/src/routes/reports/each-mark.test.ts packages/domain/src/stage-snapshot.test.ts packages/domain/src/golden/stage-snapshot.fixture.test.ts packages/domain/src/highlights.test.ts packages/domain/src/forecast.test.ts` → **15 file, 464/464 test xanh** (6,36 s).
3. **Bố cục `StageBlock` (PR #2122) trên app chạy thật — VI & EN+USD, 1440×900 & 1100×700 (`probe-g.mjs`):** kiểm tra chiều rộng bảng (`table-fixed`), chữ trong thanh %, tràn ngang trang, xuống dòng ô bảng ở cả kỳ đang chạy (`09/2026`) và kỳ chưa bắt đầu (`10/2026`) → 0 tràn, 0 cắt chữ, 0 lỗi console/page, 0 chữ tiếng Việt lọt trên màn Tổng quan EN+USD.
4. **Chuỗi tạo KH `N4` → nhảy thẳng `N4 → N1` → đặt lịch `300 tr` → bàn giao RM từ Team Sao Mai sang Team Bình Minh → kiểm tra Tổng quan & Forecast (`probe-g4.mjs`):** `StageBlock` của Sao Mai giữ nguyên (`296 ▼ 2`), Bình Minh tăng `+1` (`314 =` → `315 ▲ 1`), cột ẩn `N4 → N1` xuất hiện với `1` ở Bình Minh; đường băng Forecast của Sao Mai giữ nguyên (`2.91 tỷ`), Bình Minh tăng đúng `+300 tr` (`2.74 tỷ` → `3.04 tỷ`).
5. **Chuỗi tạo KH → nhảy `N4 → N1` → xóa mềm KH → kiểm tra `StageBlock` → khôi phục từ Thùng rác → kiểm tra `StageBlock` (`probe-g4.mjs`, `probe-g6.mjs`):** sau xóa mềm, tổng KH và bảng `StageBlock` trở về đúng số trước khi tạo và ô `N4 → N1` ẩn lại; sau khôi phục từ Thùng rác, tổng tăng lại `+1` (`884 ▼ 6` → `885 ▼ 5`), 0 lỗi console.
6. **Chuỗi tạo team chưa có RM (`Trống`) → xem Tổng quan & Forecast ở cả góc nhìn Team và Toàn bộ (`probe-g2.mjs`):** ở Tổng quan góc nhìn Team hiện đúng trạng thái trống `"Team Trống chưa có RM"` + nút `Xem Toàn bộ`; ở Forecast góc nhìn Team hiện trạng thái trống; ở Forecast Toàn bộ hiện đúng cảnh F34 `"Chưa đủ KPI · Trống chưa đặt KPI tháng 9"`; bảng `So sánh team` khi bấm team 0 RM bật `aria-expanded="true"` (không có dòng con, không lỗi).
7. **Chuỗi Forecast tương tác bảng nổi ngày (`DayPanel`) & điền case size tại chỗ (`ForecastMissing`) (`probe-g2.mjs`):** bấm ngày `15/09` mở bảng nổi → bấm sang ngày `16/09` khi bảng đang mở → chuyển mượt sang `16/09` (không bị đóng nhầm), `Esc` đóng sạch; điền `ForecastMissing` thử rỗng / `0` / `100,000,000,001` (vượt trần 100 tỷ) đều chặn đúng và hiện câu lỗi tại chỗ, nhập `120tr` lưu xong giảm ngay số đếm thiếu từ `16` xuống `15`.
8. **Chuỗi `về đích === KPI` (`500 tr === 500 tr`) đối chiếu Forecast Runway và Tổng quan Điểm nhấn (`probe-g3.mjs`):** xác nhận **NER7-G3** (Forecast in `"vượt 0 VNĐ"`, Điểm nhấn bỏ vế này).
9. **Chuỗi bấm liên kết Điểm nhấn trên Tổng quan sang Forecast và Báo cáo (`probe-g2.mjs`, `probe-g4.mjs`):** luật 3 (`thiếu case size`) mở Forecast ở `Tuần này` với bảng nổi `ForecastMissing` mở sẵn; luật 6 ở góc nhìn Team Sao Mai kỳ quá khứ `08/2026` mở Báo cáo ở góc nhìn `Toàn bộ` đúng spec.
10. **Kiểm tra English + USD trên biểu đồ lũy kế kỳ Năm, lưới tháng Forecast và xuất file Excel Forecast (`probe-g5.mjs`, `probe-excel-en.mjs`):** xác nhận **NER7-G1** (`"12 appointmentsno case size"` ở ô ngày có chấm cam) và **NER7-G2** (`"Forecast by the end of 09/2026"` ở biểu đồ kỳ Năm; `"Month 9 · 15/09 – 30/09"` ở dải tiêu đề sheet `Forecast` của file `forecast_all_2026-09-15.xlsx`).
11. **Đo thời gian đổi kỳ trên Tổng quan sau PR #2122 (`probe-g2.mjs`, bản web cổng `4473`, 5 lượt liên tiếp `09/2026 ↔ 08/2026`):** `prevMs`: 87, 60, 66, 51, 53 ms (trung vị 60 ms); `nextMs`: 59, 55, 63, 50, 45 ms (trung vị 55 ms) — mượt, dưới xa ngưỡng 200 ms.

---

## 4. File trong danh sách không đọc kỹ và vì sao

Mọi file sản phẩm trong `files-G.txt` (20/20 file) và toàn bộ diff PR #2122 ngoài gói G đều đã đọc từng dòng. Hai file test sau chỉ đọc chọn lọc:

- `apps/desktop/src/routes/overview/overview-view.test.ts` (dòng 1–449): chỉ đọc kỹ nửa sau (dòng 450–860, phần code mới T-659, English, `isBlankData`, `leadNumber`, `comparedText`), nửa đầu là bộ ca golden B/C từ các đợt trước; toàn bộ 51 ca test đã chạy qua Vitest và xanh.
- `e2e/overview.spec.ts` (phần giữa diff PR #2122): đọc đầu và cuối diff (hàm `stageTable`, kiểm tra lỗi biểu đồ, đổi góc nhìn); toàn bộ e2e đã xanh trên CI ở `2bcf2737` và các kịch bản `StageBlock` đã được kiểm trực tiếp bằng probe Playwright trên bản web cổng `4473`.

---

## 5. Trục đã xét mà không thấy gì

- **D (Dữ liệu):** đã đọc toàn bộ đường đọc/ghi của gói G (`ForecastMissing.tsx` → `setExpectedCaseSize`, `ForecastScreen.tsx` → `TeamDialog`, `Overview.tsx` → `isBlankData`, `stage-view.ts` → `stageSnapshotSeries`/`stageMovesUp`, `cumulative-view.ts`, `team-compare-view.ts`, `forecast-file.ts`) và chạy các chuỗi tạo/nhảy nhóm/bàn giao/xóa/khôi phục + điền case size trên bản web; không thấy mất dữ liệu, ghi sai hay lệch công thức giữa Tổng quan và Forecast.
- **S (An toàn ở ranh giới):** đã kiểm tra escape HTML trong tooltip ECharts (`cumulative-chart.ts:86,96` dùng `encodeHtml` cho `names.current`/`names.previous`, không đưa tên KH/team/RM từ DB vào chuỗi HTML), `cellText` trong Excel (`forecast-file.ts` và `forecast-workbook.ts` lọc ký tự ngoài XML 1.0 và escape `_xHHHH_`), che tên KH (`CutName`, `CustomerName`, `useApartLabels`, `masked.name` trong `ForecastDays`, `ForecastTable`, `ForecastMissing`; Điểm nhấn không chứa tên KH), và khóa xuất Excel đồng thời (`useExport`). Không thấy lỗ hổng.
- **G (Guardrail AI):** gói G không gọi AI hay chứa prompt/guardrail (`Điểm nhấn` thuần luật cố định trong `packages/domain/src/highlights.ts`, Forecast không dùng AI theo D-e).
- **E (Ca biên):** đã rà và thử các ca rỗng (`isBlankData`, team 0 RM, phạm vi không có lịch, tổng KH mở = 0), kỳ chưa bắt đầu, kỳ trước bản ghi đầu (`openingDate`, `previousWithData`), ngày Chủ Nhật (`forecastWeek` sang tuần sau, `switchLine`, `cumulativeView`), tuần vắt qua hai tháng và hai năm (`30/04–05/05`, `28/12–02/01`), biên năm `1900` và `2100-12-31`, giá trị tiền 0 và vượt trần 100 tỷ ở `ForecastMissing`, và `addMoney` chống tràn số nguyên an toàn. Không thấy lỗi crash hay tính sai.
- **P (Hiệu năng):** đo 5 lượt chuyển kỳ liên tiếp trên Tổng quan sau PR #2122 ở bản web (`probe-g2.mjs`: trung vị 55–60 ms), đọc code `stageSnapshotSeries` (một lượt duyệt cho `[opening, date]`) và `periodMetricsByScope`/`namedBy` (chỉ duyệt một lần mỗi lần tính). Không thấy điểm nghẽn.
- **T (Test xanh khi code sai):** đã đọc 9/10 file test của gói G và đối chiếu với `known.md` (lỗ hổng test `stage-view.test.ts:180` không có chuyển nhóm sau hôm nay và `e2e/overview.spec.ts:591` chưa đọc cột Chuyển lên đã được ghi nhận sẵn ở `known.md`, không ghi lặp). Không thấy test hở mới đáng kể ngoài các điểm đã biết.

---

## 6. Bảng đếm mức × trục

| Mức \ Trục | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Critical** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **High** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **Medium** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **Low** | 0 | 0 | 0 | 1 | 0 | 0 | 2 | 0 | **3** |
| **Tổng** | **0** | **0** | **0** | **1** | **0** | **0** | **2** | **0** | **3** |

---

## 7. Kết thúc phiên & Tự khai

- **Giờ xong:** 2026-12-27 12:38:23 (+07:00)
- **Mạng / GitHub / web đã dùng:** Không dùng mạng ngoài, không tìm web, không mở GitHub, không gọi `gh`/`git fetch`/`pull`/`clone`, không cài/tải gói; probe trình duyệt chỉ truy cập `http://localhost:4473` và chặn mọi yêu cầu ngoài `localhost`/`127.0.0.1` cùng thay `window.open`.
- **Đọc hay ghi gì ngoài `C:\workspace\dr7-neon\`:** Chỉ đọc trong `C:\workspace\dr7-neon\` (và runtime Node/Edge đã cài sẵn của hệ thống để chạy CLI/Playwright); chỉ ghi vào `C:\workspace\dr7-neon\neon\G.md` và `C:\workspace\dr7-neon\neon\G\`; không mở hay liệt kê bất kỳ thư mục cấm nào.
- **Nguyên văn `git status --short` cuối phiên:** *(rỗng)*
