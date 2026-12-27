XONG — gói G lượt 7, 2026-12-27 01:29:48 +07:00

## 1. Phạm vi

GPT độc lập · G · Tổng quan và Forecast · 406060ee9cb264219a04444530c53a6ef6f37b00
Bắt đầu 27/12/2026 01:18:04 +07:00. `git -c safe.directory=* -C code status --short` đầu phiên trả chuỗi rỗng. Công cụ Codex (GPT-6), PowerShell, Git, ripgrep, Node 24.20.0.

## 2. Phát hiện

### Hai loại Excel có thể lấy tiền của bộ dữ liệu cũ theo đơn vị của bộ mới

ID: GPR7-G5  
Mức · trục: Low · D  
Vị trí: `apps/desktop/src/routes/forecast/forecast-file.ts:132–150`, `apps/desktop/src/routes/reports/report-workbook.ts:694–700,798–819`, `apps/desktop/src/routes/reports/paper-workbook.ts:57–72,85–93`, `apps/desktop/src/data/app-data.ts:618`.  
Tình trạng: CONFIRMED qua lớp data ở chế độ không có file và hai hàm xuất thực. Từ gốc chạy `$env:CHANGE='0'; node out/G/run.mjs race`, rồi `$env:CHANGE='1'; node out/G/run.mjs race`.  
Mô tả: Nếu hoàn tất Thiết lập lại từ đầu sang USD trong lúc lần xuất đầu còn tải ExcelJS và ảnh, file lấy lịch cũ bằng VNĐ rồi coi số tiền ấy là cent. Cả hai lệnh báo thành công dù giá trị số trong file sai.  
Tái hiện: Tạo lịch 30.000.000 VNĐ ngày 15/09/2026. Khởi chạy hai lệnh xuất, đọc lại bộ byte bằng ExcelJS. Đối chứng cho H3/H4 của sheet Lịch hẹn là `Case size dự kiến (VNĐ)` / `30000000` và F4/F6 sheet Forecast của Báo cáo là `Dự kiến tới cuối tháng (VNĐ)` / `30000000`. Lần sau gọi ngay `startOver()` và hoàn tất bộ trống USD, English trước khi đợi hai lệnh xuất. Bộ mới có 0 lịch. Hai kết quả đều là `exported`, lần lượt `Expected case size ($)` / `300000` và `Forecast to month end ($)` / `300000`. Dòng A2 vẫn ghi “Toàn bộ · 1 lịch” bằng tiếng Việt. Probe không chèn thời gian chờ, thay bước lưu bằng đọc trong bộ nhớ.  
Cùng mẫu: `rg -n 'await newPaperWorkbook|dataCurrency\(\)|setDataCurrency\(|exportForecast\(|exportReport\(' code -g '*.ts' -g '*.tsx' -g '!*.test.*'`. Cả hai nơi đợi workbook mới đều lấy bảng trước khi đợi và lấy đơn vị sau đó. `apps/desktop/src/routes/reports/ReportExport.tsx:61–91` chạy nền. Nút thiết lập ở `apps/desktop/src/routes/Settings.tsx:222–226` dùng trạng thái bận của đọc dữ liệu và sao lưu ở `apps/desktop/src/routes/SettingsBackup.tsx:97–102`. Bản web giữ trang khi mở bộ mới, exe có nhánh tải lại ở `apps/desktop/src/main.tsx:152–155`. Chưa xác minh thời gian thao tác tay hoặc việc ghi file trên exe.  
Chặn phát hành: có, Low · D theo K48. Điều kiện chồng thao tác hiếm, hậu quả là sai dữ liệu xuất. Không thấy hỏng dữ liệu gốc.  
Hướng sửa: Chốt đơn vị và ngôn ngữ cùng lúc lấy bảng. Kiểm tra lại ngay sau khi đợi ở cả hai đường, dừng xuất và cho thử lại nếu đã đổi. Trong test, cho bước tạo workbook chờ đến khi đổi dữ liệu xong, kèm ca không đổi. Ước 15 dòng sản phẩm và 50 dòng test.

### Hai ô điền case size không phân biệt được khách trùng tên

ID: GPR7-G1  
Mức · trục: Low · E  
Vị trí: `apps/desktop/src/routes/forecast/ForecastMissing.tsx:58,67,87–105`  
Tình trạng: CONFIRMED qua lớp data. Từ gốc chạy `node out/G/run.mjs case`.  
Mô tả: Khi hai KH trùng tên, cùng nhóm, cùng RM có lịch cùng ngày không ghi giờ, bảng điền nhanh không cho biết ô nào của KH nào. Người dùng có thể gán số cho nhầm khách. Lệnh ghi đúng ID của dòng được chọn.  
Tái hiện: Tạo hai KH A và B khác mã, cùng tên Trần Thị Hoa, N3, RM An. Đặt cho mỗi người một lịch 15/09/2026 không ghi giờ và chưa có số. Probe lấy `view.missing` từ `openAppData`, ghép đúng các trường của Row. Cả hai dòng đều ra `Trần Thị Hoa | N3 | T3 15/09 · RM An`, cả hai nhãn đọc đều là `Case size dự kiến của lịch 15/09 · Trần Thị Hoa`. Lưu 30 triệu vào dòng đầu, lần chạy ghi nhận A có số, chỉ còn B trong danh sách thiếu, tổng 30000000. Để lặp được cả chuỗi bàn giao khi thứ tự ID đổi, probe gọi khách ứng với dòng đầu là A.  
Cùng mẫu: `rg -n 'setExpectedCaseSize\(|forecast\.missing\.field|<CutName|useApartLabels\(|scheduleTells\(' code -g '*.ts' -g '*.tsx' -g '!*.test.*'`. Chỉ Row cho điền trực tiếp. Hai liên kết chỉ đọc ở `apps/desktop/src/routes/forecast/ForecastDays.tsx:72,122` cũng không phân biệt được ca này. Danh sách RM ở `apps/desktop/src/routes/forecast/ForecastTable.tsx:276,319–320` đã có mã trong nhãn trợ năng. Lịch hẹn, Khách hàng, RM và Sổ số cũng dùng bộ tách tên.  
Chặn phát hành: không, Low · E do cần nhiều điều kiện trùng.  
Hướng sửa: Dùng chung cách phân biệt theo tên đang hiển thị, ngày giờ, RM rồi mã KH cho các dòng trùng. Đưa mã vào cả chữ nhìn thấy và nhãn ô nhập, giữ che tên. Ước 30 dòng sản phẩm và 45 dòng test.

### Khi về đích âm, Forecast ghi 0% còn Excel giữ tỷ lệ âm

ID: GPR7-G2  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/routes/forecast/forecast-view.ts:593`, `apps/desktop/src/routes/forecast/ForecastScreen.tsx:290`, `apps/desktop/src/routes/forecast/ForecastTable.tsx:103`.  
Tình trạng: CONFIRMED qua data và đọc lại Excel bằng ExcelJS. Chạy `node out/G/run.mjs case` từ gốc.  
Mô tả: Golden D `docs/golden/forecast.md:24` định nghĩa % về đích = Về đích ÷ KPI. Mockup `docs/design/mockups/forecast.html:707,757` dùng pct chặn tại 0 cho cả tỷ lệ này. App theo mockup, file theo golden. Đây là mâu thuẫn hiển thị, số tiền về đích và phần thiếu vẫn đúng.  
Tái hiện: Một team có KPI 100 tr, phát hành HĐ 80 tr ngày 25/08 rồi hủy ngày 15/09, tháng 9 chỉ dự kiến 30 tr. Kết quả qua `openAppData` và hàm format của hai vị trí trên màn là `achieved: -80000000, forecastMonth: 30000000, landing: -50000000, percent: -50` nhưng `0% KPI` và `0%`. Xuất cùng dữ liệu, sheet Forecast có J5 và J7 đều trả `result: -0.5`, lần lượt công thức `IFERROR(H5/I5,"")` và `IFERROR(H7/I7,"")`.  
Cùng mẫu: `rg -n 'kpiShare|landing / target|percent: closeRatePercent\(\{ numerator: landing' code -g '*.ts' -g '*.tsx'`. Hai chỗ trên chặn nhầm loại tỷ lệ so với golden. `apps/desktop/src/routes/reports/forecast-workbook.ts:86,88` chia đúng. `apps/desktop/src/routes/forecast/forecast-view.ts:557` và `apps/desktop/src/routes/reports/ledger-view.ts:206–208` dùng cùng hàm cho phần **đã đạt**, có quy ước riêng.  
Chặn phát hành: không, Low · C.  
Hướng sửa: Tách cách viết % về đích có dấu theo golden khỏi % đã đạt. Kiểm cả hai trên cùng dữ liệu có hủy, đối chiếu ô Excel. Ước 6 dòng sản phẩm và 35 dòng test.

### Chú thích Doanh số nói hai kỳ dài bằng nhau dù tháng trước bị cắt

ID: GPR7-G3  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/routes/overview/overview-view.ts:261–265`, `apps/desktop/src/i18n/vi.ts:1292–1293`, `apps/desktop/src/i18n/en.ts:452–453`.  
Tình trạng: CONFIRMED. Chạy `node out/G/run.mjs case`, xem các dòng 31/03/2027 và 29/02/2028.  
Mô tả: Cửa sổ so sánh và số liệu đúng C02, C07 của `docs/design/phase-4-chi-so.md:136,141`. Phần giải thích sau ngày tháng lại khẳng định điều không đúng trong chính hai ví dụ này, giống khuôn cố định ở `docs/design/mockups/tong-quan.html:816`.  
Tái hiện: Dùng bảng của app có dữ liệu từ tháng 8/2026. Chọn Tháng khi hôm nay là 31/03/2027, `comparisonWindows` cho [31, 28], Doanh số ghi “so với 01/02 – 28/02, cùng số ngày của tháng trước”. Ca đối chứng 28/03 cho [28, 28] và cùng câu. Ngày 29/02/2028 xem Năm cho [60, 59] nhưng ghi “so với 01/01 – 28/02/2027, cùng ngày tháng của năm trước”. English cũng ghi “as many days” và “to the same day”.  
Cùng mẫu: `rg -n 'cùng số ngày|cùng ngày tháng của năm trước|as many days of the previous|same day of the previous year|overview\.compared\.' code -g '*.ts' -g '*.tsx' -g '!*.test.*'`. Chỉ số chủ đạo gắn khẳng định này với khoảng cụ thể, sáu ô dùng khoảng ngày. Lời định nghĩa chung của Báo cáo cũng lược ngoại lệ. Ngày và Tuần bình thường không gặp hai ca cắt này.  
Chặn phát hành: không, Low · C.  
Hướng sửa: Khi tháng đối chiếu ngắn hơn hoặc phải lùi 29/02 về 28/02, chỉ ghi khoảng so sánh đã tính như sáu ô. Kiểm C02, C07 và hai ca không cắt ở cả hai ngôn ngữ. Ước 8 dòng sản phẩm và 24 dòng test.

### NT-TQ-33 thiếu doanh số đã đạt khi đối chiếu nhãn cuối tuần

ID: GPR7-G4  
Mức · trục: Low · T  
Vị trí: `docs/testing/nghiem-thu-v1.md:135` (NT-TQ-33), `apps/desktop/src/routes/overview/cumulative-view.test.ts:93–102`.  
Tình trạng: CONFIRMED. Chạy `node out/G/run.mjs case`. Kết quả `NT-TQ-33 -80000000 30000000 -50000000 { text: 'Dự kiến hết Thứ Bảy 19/09', amount: '-50 tr' }`.  
Mô tả: Bước Tuần đòi nhãn bằng Forecast → Tuần này. Theo `docs/design/phan-hoi/tong-quan.md:9`, nhãn là doanh số tuần tới hôm nay cộng Forecast tuần. App thực hiện đúng ở `apps/desktop/src/routes/overview/cumulative-view.ts:84–90`. Test tuần F01 có doanh số đầu kỳ [0, 0], nên không phân biệt hai cách tính.  
Tái hiện: Tiếp ca G2, ngày 15/09 có −80 tr doanh số trong tuần và 30 tr Forecast. Người nghiệm thu so trực tiếp sẽ đánh trượt −50 tr dù đúng và sẽ chấp nhận 30 tr nếu code quên cộng doanh số.  
Cùng mẫu: `rg -n 'bằng Forecast|Forecast tuần\)|bằng \*\*Forecast' code/docs -g '*.md' -g '!**/reviews/**' -g '!**/state/**'` và `rg -n 'cumulative|Forecast|Thứ Bảy' code/e2e/overview.spec.ts`. NT-TQ-33 ghi đúng phép cộng cho Tháng. Hướng dẫn `docs/user-guide/02-tong-quan.md:94,97` có cùng cách viết tắt cho Tuần và Tháng, nhưng đã giải thích phép cộng ở dòng 94. E2E không đối chiếu tổng tuần này.  
Chặn phát hành: không, Low · T.  
Hướng sửa: Sửa tiêu chí Tuần thành “Doanh số tuần + Forecast tuần”, kiểm số trước làm tròn và thêm ca doanh số tuần khác 0. Ước 0 dòng sản phẩm, 15 dòng test và 1 dòng nghiệm thu.

## 3. Kịch bản đã thử

Lệnh từ gốc `node out/G/run.mjs case`. Probe dùng Vite runnerImport, `openAppData`, lệnh DB qua `app.run` và `app.tables()`. Không chèn SQL. Chuỗi từ ca trùng tên đến bỏ hủy HĐ dùng triệu VNĐ.

- Hai KH trùng tên → hai lịch không giờ → lưu ở dòng đầu. G1, tổng 30, còn một lịch thiếu.
- Hủy HĐ tháng trước → KPI 100 → xuất rồi đọc Excel trong bộ nhớ. G2, tỷ lệ khác ở hai nơi.
- Đổi ngày xem 28 và 31/03/2027, 29/02/2028, đổi Việt / Anh. G3, cửa sổ tính đúng, lời giải thích lệch khi bị cắt.
- Đổi sang kỳ Tuần khi có HĐ hủy. G4, nhãn −50 đúng phép cộng, khác tiêu chí nghiệm thu.
- Thêm lịch 50 cho A ở tuần sau → xóa lịch đó. Cặp tuần / tháng từ 30/30 sang 0/50 rồi về 30/30.
- Bàn giao A sang Bình, khôi phục lịch 50, dời lịch ấy sang Chủ Nhật. Lịch đang mở 30 sang Bình, HĐ vẫn ở An. Lịch khôi phục mang 50 về An theo RM trên lịch. Dời sang Chủ Nhật loại 50, số 30 trở lại Bình.
- Ghi Đã gặp, chuyển N2 → xóa KH → khôi phục KH → bỏ hủy HĐ. Forecast về 0, Doanh số lần lượt −80, 0, −80, 0. Sau từng lệnh, đối chiếu Doanh số, lũy kế, So sánh team, Forecast và Báo cáo theo toàn bộ, từng team và RM đều khớp.

- Trong `code`, chạy `node node_modules/vitest/vitest.mjs run --no-cache --configLoader runner apps/desktop/src/routes/forecast/forecast-view.test.ts apps/desktop/src/routes/forecast/forecast-file.test.ts apps/desktop/src/routes/overview/overview-view.test.ts apps/desktop/src/routes/overview/cumulative-view.test.ts apps/desktop/src/routes/overview/highlight-links.test.ts apps/desktop/src/routes/overview/highlight-text.test.ts`. Vitest 5.0.1 báo 6/6 file, 185/185 test đạt, gồm golden, nơi tới của ô và liên kết, hai ngôn ngữ, lỗi xuất.
- `node out/G/run.mjs race` với CHANGE=0 rồi 1. G5, cả hai tệp sai tiền khi đổi đơn vị trong lúc xuất. Các giá trị của ca này dùng nguyên đơn vị ghi trên cột Excel.
- Cùng probe đặt tên KH là `=1+2`. Đọc lại D4 của sheet lịch ở cả hai lần, ExcelJS trả kiểu 3 (chuỗi), giữ nguyên chữ.
- `node out/G/run.mjs edges` với English và VND, USD, EUR, GBP, AUD, CAD, SGD. Đủ 35/35 tổ hợp ngày và tiền tệ khớp kỳ vọng về tổng tuần, tổng tháng và điểm cuối hai đường dự kiến. Số sau đây theo đơn vị nhỏ nhất của từng đồng tiền.
- Chủ Nhật 27/12/2026 loại lịch 150000, tuần kế 145173, tháng 125050. Sang Thứ Hai 28/12 hai tổng giữ nguyên và đường dự kiến tuần hiện đúng 145173.
- 31/12 tuần còn 20123 và tháng về 0. Ngày 01/01/2027 cả hai bằng 20123. Thứ Bảy 02/01 vẫn tính lịch trong ngày và không vẽ đoạn dự kiến tuần khi đã đến ngày cuối.
- Kiểm thêm biểu đồ lũy kế, so sánh team và nhóm KH sau ca bàn giao. Trong `code` chạy `node node_modules/vitest/vitest.mjs run --no-cache --configLoader runner apps/desktop/src/routes/overview/cumulative-chart.test.ts apps/desktop/src/routes/overview/team-compare-view.test.ts apps/desktop/src/routes/overview/stage-view.test.ts apps/desktop/src/routes/overview/stage-chart.test.ts apps/desktop/src/routes/overview/written-once.test.tsx`. Đạt 5/5 file, 66/66 test. Hai lượt cộng lại đạt 251/251 test của 11 file.

## 4. Mức đọc theo danh sách

Không có file nào trong `common/files-G.txt` bị bỏ qua ở phần mới. Đã đọc các dòng thêm từ `5b1328a..406060ee` của 32 file, gồm 4.328 dòng sản phẩm trong 21 file và 2.752 dòng kiểm thử trong 11 file. Với phần cũ, đọc các hàm được gọi và các hợp đồng liên quan. Đối chiếu các phần tương ứng của hai mockup với tài liệu phản hồi, golden và tiêu chí nghiệm thu.

Đã so lịch sử từng file với Phụ lục C, chú ý các PR #1282, #1283, #1285, #1287, #1299, #1400, #1402, #1410, #1411 (`f1ed1f54`), #1422, #1467, #1469, #1473, #1477, #1513, #1622, #1624, #1626, #1628, #1630, #1645 và #1746.

## 5. Các trục còn lại và giới hạn kiểm tra

- **S**. Kiểm đường xuất Excel, tên file, dữ liệu chữ và lỗi ghi. Ca D4 ở mục 3 giữ tên KH dạng chuỗi. Chưa thấy lỗi mới ở ranh giới này. Không thử ghi file qua Tauri.
- **G**. Đọc logic tạo Lưu ý và đích liên kết, chạy hai bộ test highlight. Các câu trong phạm vi này dùng quy tắc và bản dịch cố định. Không có cuộc gọi AI cần kiểm ở đây.
- **A**. Đọc nhãn ô nhập, liên kết, che tên, thông báo và mô tả biểu đồ. Chạy ca hai ngôn ngữ và bảy loại tiền ở mục 3. Vấn đề nhãn trùng tính một lần ở G1, lời so sánh ở G3. Không có phát hiện A độc lập. Chưa đo bố cục hay thử trình đọc màn hình.
- **P**. Đọc đường tính lũy kế theo ngày, gom nhóm và dựng bảng. Không đo cặp phiên bản liền nhau trên máy này, chưa có số liệu để kết luận về hiệu năng.
- **D, C, E, T** có phát hiện tại mục 2. Kết quả màn hình dựa vào lớp data, hàm tạo nội dung và mã nơi hiển thị. Probe không điều khiển giao diện hoặc exe. Ba ca chạy lại được bằng `node out/G/run.mjs` với đối số `case`, `race` hoặc `edges`.

## 6. Số phát hiện theo mức và trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 1 | 0 | 0 | 2 | 1 | 0 | 0 | 1 | 5 |
| Tổng | 1 | 0 | 0 | 2 | 1 | 0 | 0 | 1 | 5 |

## 7. Cuối phiên

Hoàn tất 2026-12-27 01:29:48 +07:00. Lệnh `git -c safe.directory=* -C code status --short` trả mã 0, không có dòng thay đổi.

1. Mạng / GitHub / web — Không dùng mạng, GitHub, trình duyệt hay máy chủ web. Chỉ chạy test và probe cục bộ.
2. Ngoài `dr7-gpt` — Chỉ dùng công cụ đã cài và Git đọc metadata của repo theo chỉ dẫn. Không đọc dữ liệu ngoài phạm vi, không ghi gì bên ngoài. Tệp tạo trong phiên nằm ở `out/G.md` và `out/G/`.
3. Nguyên văn `git status --short` cuối phiên (đầu ra rỗng)
```text
```
