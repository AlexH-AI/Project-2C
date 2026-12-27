XONG — gói G lượt 7, 2026-12-27 12:58:57 +07:00

## 1. Phạm vi

GPT độc lập, gói G, lượt 7. HEAD `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`, bắt đầu 27/12/2026 12:42:30 +07. `git -c safe.directory=* -C code status --short` đầu phiên không có ký tự nào trên stdout. Codex GPT-6, PowerShell 7.6.11, Git, rg, Node 24.20.0, Playwright, Edge 159.0.4402.78 và ExcelJS. Đối chiếu baseline, K1–K50, spec đợt c/d và Phase 4, mockup, golden, nghiệm thu và sổ theo tên.
 
Đọc theo `common/files-G.txt`. Đối chiếu `git -c safe.directory=* -C code log --format='%h %s' 5b1328a..2bcf2737 -- <file>` với Phụ lục C. Các PR cần chú ý ở 30 file chính gồm #1282, #1283, #1285, #1287, #1299, #1400, #1402, #1410, #1411, #1422, #1467, #1469, #1473, #1477, #1513, #1622, #1624, #1626, #1628, #1630, #1645 và #1746. Xét riêng tác động #2122 trên các file dùng chung từ 406060ee.

## 2. Phát hiện

### GPR7-G1 · Hai lịch khác khách nhưng ô nhập tiền giống hệt nhau

- ID: GPR7-G1
- Mức · trục: Low · E. Cần hai KH trùng tên, cùng nhóm, cùng RM, lịch cùng ngày và cùng giờ hoặc đều không ghi giờ.
- Vị trí: `apps/desktop/src/routes/forecast/ForecastMissing.tsx:58`, `:67`, `:87`, `:100–104` (Row), `apps/desktop/src/routes/forecast/ForecastDays.tsx:72`, `:122` (Card, DayList).
- Tình trạng: CONFIRMED. `node out/G/duplicate.cjs` trên Edge. Đã tra known.md theo tên file, Row, CutName, scheduleTells, setExpectedCaseSize và trùng tên.
- Mô tả: Không có cách phân biệt hai khách ngay trong bảng điền tiền, kể cả rê chuột và dùng trình đọc. Chọn nhầm dòng có thể ghi tiền cho KH kia. Lệnh lưu ghi đúng ID của dòng đã chọn.
- Tái hiện: Ở RM Bùi Kim Hùng tạo hai KH “An Kiểm Tra” sinh 1984 và 1991, chuyển cả hai lên N1, đặt hai lịch 17/09 không giờ, để trống số. Forecast → Tuần này → điền ngay. Hai dòng đều ghi “An Kiểm Tra N1 T5 17/09 · RM Bùi Kim Hùng”, cùng hai tooltip và cùng tên textbox “Case size dự kiến của lịch 17/09 · An Kiểm Tra”. Điền 45 tr dòng đầu, Enter. Bảng RM cho thấy K-KGGB (1984) 45 tr, K-AFWC (1991) vẫn thiếu, số lịch thiếu 3 → 2. Mã sinh lại mỗi lần.
- Cùng mẫu: `rg -n 'setExpectedCaseSize\(|scheduleTells\(|forecast.missing.field|<CutName\b|useApartLabels' code -g '*.{ts,tsx}'`. Trong UI chỉ Row điền trực tiếp. Hai thẻ tuần và hai liên kết trong bảng ngày cũng giống nhau. Schedule của ForecastTable phân biệt được bằng mã trong aria-label, chữ nhìn thấy vẫn cùng tên. Khách hàng, Lịch hẹn, trang RM và Sổ số có dùng useApartLabels. Nơi gọi lệnh còn lại ngoài test là seed.
- Chặn phát hành: không, Low/E. Không thấy ghi sai ID tự động.
- Hướng sửa: dùng cùng bộ phân biệt theo tên đang hiện, ngày giờ, mã KH và số thứ tự khi cần. Hiện mã khi trùng ngay tại dòng nhập, cả nhãn ô và các danh sách đối chiếu, giữ che tên. Ước 30–45 dòng sản phẩm / 45–65 dòng test, thử cả bật che tên.

### GPR7-G2 · Về đích âm hiện 0% KPI trên Forecast, khác cả hai file Excel

- ID: GPR7-G2
- Mức · trục: Low · C. Chỉ sai hiển thị khi tiền hủy vượt cả phát hành cộng dự kiến.
- Vị trí: `apps/desktop/src/routes/forecast/forecast-view.ts:593` (kpiShare), `ForecastScreen.tsx:290` (Runway), `ForecastTable.tsx:103` (kpiCell) cùng thư mục. Đối chiếu `packages/domain/src/forecast.ts:337`, `apps/desktop/src/routes/reports/forecast-workbook.ts:86–88`.
- Tình trạng: CONFIRMED. `node out/G/negative.cjs`, Edge và ExcelJS đọc công thức cùng kết quả lưu trong hai file tải từ app. Tra known.md theo các file, kpiShare, kpiCell, Runway, forecastColumns, pct, % về đích.
- Mô tả: `docs/golden/forecast.md:24`, `docs/user-guide/12-forecast.md:71,73,163` và chữ trong `docs/design/mockups/forecast.html:309` định nghĩa % về đích = Về đích ÷ KPI. Mã mockup cùng file ở dòng 707, 757, 822 và màn thật lại chặn dưới ở 0% như với % đã đạt, khiến số về đích trên màn và file khác nhau về tỷ lệ.
- Tái hiện: Chọn RM Bùi Kim Hùng, tạo KH, nhập HĐ nộp 20/08, phát hành 25/08 cùng 3 tỷ, hủy 15/09. Forecast → Team Bình Minh hiện “về đích -263 tr · 0% KPI · còn thiếu 1.36 tỷ”, Tổng “1.1 tỷ 0%”. Xuất Excel ở Forecast và ở Báo cáo. Cả hai sheet Forecast dòng Tổng có F15 = 1,905,000,000, G15 = -2,168,000,000, H15 = -263,000,000, I15 = 1,100,000,000. J15 `IFERROR(H15/I15,"")` trả -0.2390909090909091 với định dạng `0.0%;[Red]-0.0%`, tức -23.9%.
- Cùng mẫu: `rg -n 'kpiShare|Math.max\(0, (percent|.*landing|.*achieved)|landing / target|forecast\.ofKpi|forecast.table.ofKpi' code -g '*.{ts,tsx}'`. Hai chỗ hiển thị % về đích trên Forecast mất dấu. Phần đã đạt tại forecast-view.ts dòng 557, Đạt KPI trong ledger-view và Điểm nhấn là chỉ số khác. Test forecast-view.test.ts dòng 553 chốt hàm chung cắt số âm, chưa bảo vệ riêng tỷ lệ về đích.
- Chặn phát hành: không, Low/C. Các số tiền, phép chia trong domain và file vẫn đúng.
- Hướng sửa: định dạng có dấu cho % về đích ở cả đầu thẻ và bảng, giữ quy tắc 0% của Đã đạt. Đồng bộ hàm hiển thị trong mockup. Ước 4–8 dòng sản phẩm / 25–40 dòng test đối chiếu tỷ lệ âm, 0 và dương với sheet.

### GPR7-G3 · Bảng nổi Forecast bị cắt sau khi thu nhỏ cửa sổ

- ID: GPR7-G3
- Mức · trục: Low · E.
- Vị trí: `apps/desktop/src/routes/forecast/ForecastDays.tsx:220–232,243–248,259` (useBeside, DayPanel), `apps/desktop/src/routes/forecast/ForecastMissing.tsx:164`. Đối chiếu `docs/testing/nghiem-thu-v1.md:539–540` (NT-FC-08a, NT-FC-09).
- Tình trạng: CONFIRMED. `node out/G/resize.cjs` và `node out/G/size.cjs`. Tra known.md theo hai file, useBeside, DayPanel, resize, bảng nổi. Dòng 533 nêu giới hạn chiều cao tối thiểu 160 px khi cửa sổ rất thấp. Ở đây phía trên còn hơn 475 px cho bảng ngày.
- Mô tả: Bảng chỉ đo chỗ trống khi mở. Đổi kích thước có thể đẩy các dòng và nút ra ngoài tầm nhìn dù còn đủ chỗ phía trên. Cuộn trang để xem tiếp thì bảng đóng.
- Tái hiện: Tháng này, 1440 × 1200, mở ô 15/09 có 12 lịch. Hạ xuống 1440 × 700. Ô ngày vẫn ở y = 555–611 px. Bảng giữ y = 617–1076 px, trang cao 1076 px. Lăn ngoài bảng 180 px thì đóng. Về đầu trang, mở lại, bảng lên trên ô ở y = 91–549 px, trang cao 1060 px. Lặp với “37 lịch thiếu case size · điền ngay”, mép dưới ở 906 px, mở lại ở 408 px. Đổi cả chiều rộng 1440 × 1000 → 1100 × 700 cũng cắt bảng ngày ở y = 786 px.
- Cùng mẫu: `rg -n 'useBeside|data-above|placeBeside|window\.innerHeight - ' code -g '*.{ts,tsx,js}'`. Trong sản phẩm có đúng hai nơi dùng hook, đều gặp. DayPanel dùng chung cho dải tuần và lưới tháng. placeBeside thuộc mockup.
- Chặn phát hành: không, Low/E. Đóng rồi mở lại được.
- Hướng sửa: đo lại cả phía và chiều cao khi resize trong lúc bảng đang mở, bỏ giới hạn cũ trước khi đo, giữ nguyên nội dung người dùng đang nhập. Ước 15–25 dòng sản phẩm / 30–45 dòng test kiểm tra hai bảng khi chuyển cỡ cửa sổ.

### GPR7-G5 · Bảng điền case size tạo vùng cuộn thừa, có thể làm rơi số đang nhập

- ID: GPR7-G5
- Mức · trục: Low · E. Chỉ mất chữ chưa lưu.
- Vị trí: `apps/desktop/src/routes/forecast/ForecastMissing.tsx:54,99,164,213` (Row, ForecastMissing), `apps/desktop/src/routes/forecast/ForecastDays.tsx:207–208,217,242–247` (ROWS, useBeside).
- Tình trạng: CONFIRMED. `node out/G/draft.cjs`, `node out/G/height.cjs`, `node out/G/labels.cjs`. Tra known.md theo hai file, forecast.spec.ts, Row, ROWS, useBeside, sr-only, scrollHeight.
- Mô tả: Ngay cả khi trang vừa cửa sổ và bảng nằm gọn bên trong, nhãn ẩn của các ô tiền vẫn kéo dài vùng cuộn của trang. Lăn ngoài bảng có thể đóng bảng trên một trang vốn không cuộn được, làm người dùng phải nhập lại. Không cần thay đổi kích thước như GPR7-G3.
- Tái hiện: 1440 × 1200, Tháng này, Toàn bộ. Nội dung chính kết thúc ở 1060 px, trang cao 1200 px. Mở 37 lịch thiếu → bảng kết thúc ở 906 px, trang cao 2514 px. Gõ 45 tr ở dòng đầu, chưa lưu → trang cao 2534 px, bằng mép dưới nhãn ẩn cuối. Lăn xuống 160 px ở (1300, 900) → bảng đóng, trang cao lại 1200 px, vị trí cuộn về 0. Mở lại thấy chuỗi rỗng. Tại 1100 × 700, mở bảng cũng tăng chiều cao trang 1296 → 2466 px.
- Cùng mẫu: `rg -n 'className="sr-only"|className=\{ROWS\}|function useBeside' code -g '*.tsx'`. Chỉ hai danh sách dùng ROWS. DayList không có nhãn tiền, trang giữ 1296 px. Ở Row, nhãn absolute lấy bảng nổi làm mốc thay vì dòng trong danh sách cuộn. Lăn bên trong vẫn đúng. `e2e/forecast.spec.ts:242–248,703–715` kiểm chiều cao trang ở bảng ngày, còn với bảng điền tiền chỉ kiểm cuộn trong và vị trí trang.
- Chặn phát hành: không, Low/E. Cần bảng dài và lăn bên ngoài. Không mất dữ liệu đã lưu.
- Hướng sửa: đặt mốc định vị cho nhãn ẩn ngay trong dòng hoặc trên danh sách cuộn. Kiểm tra chiều cao trang trước và sau mở, nhập và báo lỗi ở cả hai bảng. Ước 1–2 dòng sản phẩm / 12–20 dòng test.

### GPR7-G4 · Tiêu chí NT-TQ-33 thiếu số đã đạt của tuần khi đối chiếu nhãn cuối đường

- ID: GPR7-G4
- Mức · trục: Nit · C, ghi vì ảnh hưởng trực tiếp cách chấm nghiệm thu.
- Vị trí: `docs/testing/nghiem-thu-v1.md:135` (NT-TQ-33), đối chiếu `docs/design/phan-hoi/tong-quan.md:9`, `docs/design/mockups/tong-quan.html:311`, `apps/desktop/src/routes/overview/cumulative-view.ts:87–89,124,144`.
- Tình trạng: CONFIRMED. `node out/G/weekly.cjs`, Edge. Đã tra known.md theo NT-TQ-33, các file, cumulativeView và expectedFrom.
- Mô tả: Ngay sau nhãn “Dự kiến hết Thứ Bảy dd/mm”, NT-TQ-33 ghi “bằng Forecast → Tuần này”. Số bằng Forecast tuần là **phần tăng thêm**. So trực tiếp nhãn theo câu này sẽ đánh trượt một biểu đồ đúng khi doanh số tuần khác 0.
- Tái hiện: Toàn bộ → Tổng quan → Tuần 14–20/09. Doanh số 292 tr. Nhãn cuối 19/09 là 2.52 tỷ, Điểm nhấn và Forecast → Tuần này đều 2.23 tỷ. Số ở nhãn khớp tổng sau làm tròn.
- Cùng mẫu: `rg -n 'NT-TQ-33|bằng Forecast →|bằng Forecast tuần|bằng Forecast tháng|Dự kiến hết Thứ Bảy|doanh số đã đạt \+ case size|expectedFrom\(' code -g '*.{md,ts,tsx,html}'`. NT-TQ-33 phần tháng ghi đủ phép cộng. Hướng dẫn 02-tong-quan dòng 97 và spec đợt c dòng 37 cũng viết tắt, nhưng đã giải nghĩa nét cộng dồn ở trên. Ca tuần F01 trong cumulative-view.test.ts dùng số đã đạt [0, 0] nên hai cách đọc cho cùng kết quả.
- Chặn phát hành: không, Nit/C. App tính đúng ý 14.
- Hướng sửa: ghi ở tiêu chí tuần “số cuối = Doanh số tuần tới hôm nay + Forecast tuần”, đối chiếu trước làm tròn. Ước 0 dòng sản phẩm / 1 dòng nghiệm thu và 8–12 dòng test với doanh số tuần khác 0.

## 3. Kịch bản

- Kiểm tra tĩnh Forecast theo F01–F41. Trên nhánh chọn tuần qua tháng, phần dự kiến của tuần lấy cả ngày tháng sau, thanh tiến độ tháng cắt ở cuối tháng. Danh sách RM và số lịch thiếu trong bảng tính theo tháng. Chủ Nhật chuyển sang tuần sau.
- Edge 159.0.4402.78, Playwright, `node out/G/base.cjs`, 1100 × 700, hôm nay 15/09/2026. Tổng quan tháng có 884 KH, 361 + 219 + 134 + 170, giảm 6 = −4 −12 +4 +6, các lượt liền nhóm 7, 20, 14. Bảng team có 177 đã gặp và 20 RF, trùng hai ô trên.
- Cùng probe, Tổng quan → Forecast, doanh số 1.73 tỷ + dự kiến 6.59 tỷ, về đích 8.32 tỷ khớp nhãn đường lũy kế và Điểm nhấn. Tuần 2.23 tỷ, 13 lịch thiếu. Tháng 37 lịch thiếu = 16 + 10 + 11.
- Rà #2122 với `rg -n 'BarChart|BarSeriesOption|<Chart\b|\{today\||stageChart|overview.stages.(chart|hidden|weekMark|total|error)|eachMark\(|chartMarks\(|stageSnapshotSeries\(' code --glob '*.{ts,tsx,mjs}'`. Chỉ CumulativeLine dùng Chart, không còn người gọi BarChart hay rich.today. eachMark giữ thân hàm, reports-view đổi import, period chỉ đổi chú thích. Đối chiếu các số U, V với golden KH theo nhóm khớp.
- `node out/G/layout.cjs`, 7 tiền tệ, Forecast tháng ở 1100, 1280, 1440 px. Ở 1100 với English, chữ “12 appointments” rộng 82 px trong vùng nội dung 77 px nhưng còn đệm của ô, “Whole week” rộng 69 so với 66 px. Chưa thấy mất chữ vì thế. Không dùng số đo riêng của phần tử text SVG để kết luận tràn.
- `node out/G/create.cjs`, RM Bùi Kim Hùng, tạo KH N4 → N1 → N4 → N1 cùng ngày → đặt hai lịch trống → Tổng quan. Tổng 34 → 35, N1 7 → 8, ô N4 → N1 từ ẩn thành 2, RF vẫn 1. Forecast tuần 40 tr và 3 lịch thiếu.
- `node out/G/names.cjs` và `node out/G/duplicate.cjs` tạo hai KH trùng tên khác năm sinh → cùng ngày hẹn → điền một dòng → đối chiếu bảng RM, xem GPR7-G1.
- `node out/G/negative.cjs`, nhập bù → phát hành tháng trước → hủy tháng này → Forecast → Tổng quan → Báo cáo. Đường lũy kế, Điểm nhấn, hai sheet và Forecast đều có về đích -263 tr. Tỷ lệ khác nhau ở GPR7-G2.
- `node out/G/size.cjs`, `node out/G/resize.cjs`, mở bảng → đổi chiều cao hoặc cả chiều rộng → cuộn → mở lại. Cả hai bảng bị cắt sau resize, xem GPR7-G3.
- `node out/G/give.cjs`, thêm KH N4 → N1 và lịch 50 tr ngày 16/09 ở Bùi Kim Hùng → bàn giao Bùi Bảo Việt. RM cũ về 34 KH, dự kiến 40 tr. Sao Mai từ 296 lên 297, N1 từ 54 lên 55, thêm 1 lượt N4 → N1. Mở hồ sơ từ Forecast → xóa KH → Tổng quan → Forecast → hoàn tác. Số KH 297 → 296 → 297, lượt nhảy nhóm mất rồi hiện lại, N1 tuần 555 → 505 → 555 tr, RF giữ 8.
- `node out/G/save.cjs`, từ Điểm nhấn sang Forecast điền tại chỗ. Trống, 0, 150 tỷ bị từ chối, tuần giữ 2.23 tỷ. Nhập 1 tỷ → tuần 3.23 tỷ, 51 → 52 lịch có số, Điểm nhấn còn 12 lịch thiếu, đường lũy kế và chữ về đích cùng tăng 8.32 → 9.32 tỷ.
- `node out/G/period.cjs`, Toàn bộ → tháng sau toàn gạch ở bảng nhóm → tháng 8 tổng 890 = 365 + 231 + 130 + 164, tăng 49, không vẽ dự kiến → năm 2026 tổng 884, tăng 424 = 156 + 91 + 51 + 126 so với 31/12/2025, lũy kế 30.58 + 6.59 = 37.17 tỷ.
- `node out/G/report.cjs`, Tổng quan → Báo cáo → Sổ số → Khách hàng → Theo mốc. Sau tách eachMark, hai tuần đầu lần lượt 891, 885. Tuần đang chạy và Tổng khớp từng ô N4–N1 với Tổng quan, cùng 884 đang mở. Hai mốc tương lai đều gạch.
- `node out/G/rf.cjs`, N4 → N3 bằng tay, hẹn hôm nay 50 tr → bàn giao từ Bình Minh sang Sao Mai → ghi Đã gặp, lên N2. Sao Mai có 297 KH, N4 → N3 = 2 và N3 → N2 = 9, RF tăng 8 → 9. RM cũ giữ 1 RF. Toàn bộ 885 KH, 178 buổi đã gặp, RF 21. Lịch vừa gặp rời Forecast, tuần Sao Mai còn 1.02 tỷ.
- `node out/G/mask.cjs`, lưu 50 tr → bật che tên ngay khi thông báo còn hiện → mở lại bảng → nhập 90 tr. Thông báo cũ biến mất, không còn tên đầy đủ của KH vừa lưu trong chữ và cây truy cập, ô mới và thông báo mới cùng ghi L. B. M., tuần lên 2.37 tỷ.
- `node out/G/kpi.cjs`, xóa KPI tháng 9 của Sao Mai từ bảng Forecast. Toàn bộ ghi thiếu đúng team, không còn tỷ lệ hay Điểm nhấn KPI. Đặt lại 100 tr → Toàn bộ 2.3 tỷ, Sao Mai ghi đã đạt 489%, ngừng nhịp. Tổng quan ghi vượt đúng team, tháng 8 vẫn dùng 1.6 tỷ.
- `node out/G/weekly.cjs`, Tuần hiện tại → Forecast tuần, đối chiếu Điểm nhấn và nhãn đường cộng dồn. App đúng phép cộng, NT-TQ-33 dễ chấm sai, xem GPR7-G4.
- `node out/G/bars.cjs`, 18 trường hợp gồm Việt, Anh (USD) × tháng 9, năm 2026, năm 2025 × rộng 1100, 1280, 1440 px. Chênh tung độ hai thanh Lịch hẹn và KH theo nhóm 0 px trong từng ca. Không ô bảng hoặc đoạn % nào đo được tràn ngang trên 1 px.
- `node out/G/take.cjs`, một KH N2, hẹn 16/09 có 100 tr → 22/09 có 75 tr → 17/09 trống. Dù 22/09 ngoài tuần, 16/09 không cộng. Điền 30 tr vào 17/09, tháng giảm 155 → 110 tr, tuần tăng 40 → 70 tr. Cả hai lịch cũ trỏ về 17/09. Chuyển KH về N4, cả ba lịch rời Forecast, Tổng quan giữ lượt N4 → N2.
- `node out/G/height.cjs`, `labels.cjs`, `end.cjs`, `draft.cjs` cùng thư mục. Đối chứng bảng ngày, Tab, lăn bên trong, End và lăn ngoài sau khi gõ. Trong hai bảng, chỉ bảng điền tiền làm trang dài thêm ở cỡ cố định, xem GPR7-G5.

## 4. File trong danh sách không đọc kỹ

Không có. Đã đọc các dòng thay đổi của 30 file chính so với 5b1328a, theo thứ tự ưu tiên số dòng mới, và của 24 file bổ sung so với 406060ee theo yêu cầu riêng của #2122, kể cả phần gỡ bỏ. Với mã cũ ngoài diff, đọc theo chỗ gọi và hợp đồng dùng chung.

## 5. Kiểm tra bổ sung và giới hạn

- **D** — Chưa thấy sai dữ liệu lưu hoặc sai cách cộng nhóm sau các chuỗi ở mục 3. Phân biệt lượt chuyển lên của KH với chuyển RF của cuộc gặp. Đối chiếu cả lịch, KH và chỉ số khi đổi RM, hoàn tác và thay lịch mang số. Chưa kiểm độ bền qua khởi động lại bản desktop.
- **S** — Đọc đường xuất tên file qua slug, ghi chuỗi qua cellText, tách khỏi ô công thức, tooltip biểu đồ qua encodeHtml và đường che tên. Đọc lại hai file tải bằng ExcelJS, chưa mở Excel bản cài. Không thấy phát hiện riêng ở ranh giới này.
- **G** — Điểm nhấn lấy câu từ luật và số liệu. Không thấy luồng gọi mô hình trong phần đổi của hai màn. Không gọi AI.
- **C, E, A** — Đã thử trên bản web dựng sẵn bằng Playwright với Edge, giảm chuyển động, thao tác qua giao diện trên dữ liệu mẫu. Đã kiểm tên truy cập, Tab, Enter, Esc, tên trùng, che tên, các cỡ cửa sổ và tiền tệ. Không thấy lỗi A độc lập ngoài phần nhãn trùng của G1. Không dùng trình đọc màn hình thực, exe hoặc WebKit. Các mốc Chủ Nhật và tuần qua tháng được xét qua mã, golden và test của repo.
- **P** — Đọc vòng lặp và đường tính lại dữ liệu. Không có cặp đo hiệu năng hai bản liền nhau, không kết luận về ngưỡng. Các số px trong báo cáo là đo bố cục.
- **T** — Đọc test của gói và diff test ngoài gói, đối chiếu nhánh âm, số tuần khác 0, bảng dài, thay đổi cửa sổ với các probe. Không tính lại mục sổ về stage-view.test.ts thiếu chuyển nhóm sau hôm nay. Không có phát hiện T độc lập. Không chạy lại Vitest, cả bộ e2e, verify hay build. Probe nằm trong `out/G/`, chạy từ thư mục gốc. Không sửa mã và không chèn SQL.

## 6. Đếm mức × trục

Mỗi ID tính một lần theo trục chính. G4 là ngoại lệ Nit do NT-TQ-33.

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 1 | 3 | 0 | 0 | 0 | 4 |
| Nit | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| **Tổng** | **0** | **0** | **0** | **2** | **3** | **0** | **0** | **0** | **5** |

## 7. Kết phiên

Hoàn tất lúc 2026-12-27 12:58:57 +07:00. Lệnh cuối kiểm repo là `git -c safe.directory=* -C code status --short`, mã thoát 0.

- Mạng / GitHub / web — chỉ dùng bản web có sẵn tại `http://localhost:4573`. Chặn yêu cầu ra ngoài localhost và 127.0.0.1, chặn WebSocket và service worker, thay window.open. Không dùng GitHub hay mạng ngoài.
- Ngoài dr7-gpt — chỉ dùng công cụ cài sẵn và Git đọc metadata của worktree ở ngoài gốc. Không mở dữ liệu bên ngoài khác, không chủ động ghi ngoài gốc. Báo cáo và tệp dò nằm trong `out/G.md` và `out/G/`.
- Nguyên văn `git status --short` cuối phiên (stdout trống, 0 dòng)

```text
```
