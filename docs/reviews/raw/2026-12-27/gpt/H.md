XONG — gói H lượt 7, 2026-12-27 06:11:34 +07:00
 
## 1. Phiên
GPT · H (Báo cáo và Excel) · 406060ee9cb264219a04444530c53a6ef6f37b00 · bắt đầu 01:30:10 +07:00 ngày 27/12/2026. HEAD đúng mốc, `git -c safe.directory=* -C code status --short` đầu phiên không có đầu ra. Codex GPT-6, PowerShell 7.6.11, Git, rg, Node 24.20.0.

## 2. Phát hiện

### GPR7-H1 — Bản in giữ giờ mở Bản tin

- ID: GPR7-H1
- Mức · trục: Low · C
- Vị trí: `apps/desktop/src/routes/reports/ReportsScreen.tsx:111–112,119,129–132,228`, `apps/desktop/src/routes/reports/BriefPages.tsx:132,154,307`, `apps/desktop/src/routes/reports/print-brief.ts:24`. Đối chiếu `docs/design/mockups/bao-cao.html:325`.
- Tình trạng: CONFIRMED ở dữ liệu đưa đi in. Từ `code` chạy `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache out/H/probe.test.tsx --reporter verbose --silent=false -t "print time"`. Kết quả `print 10:25`, cả 5 chỗ đều `Lập lúc 09:05 ngày 15/09/2026`.
- Mô tả: Người nhận bản in thấy giờ mở Bản tin ở đầu thư và bốn chân trang. G3 quy định bản in ghi giờ in.
- Tái hiện: Qua `openAppData`, dựng `ReportsScreen` lúc 09:05, giữ nguyên mặt Bản tin rồi bấm In… lúc 10:25. Probe dùng React render tĩnh, lấy handler thật của nút và thay hộp in bằng hàm đọc đồng hồ. Chỉ trạng thái bận thay đổi khi bấm. Chưa mở hộp in hệ điều hành.
- Cùng mẫu: `rg -n 'beforeprint|afterprint|printBrief\(|window\.print\(|target\.print\(' . -g '!*.md' -g '!*.test.*'` chỉ có đường in trên, không có xử lý đổi giờ khi in. Excel lấy giờ riêng lúc xuất.
- Chặn phát hành: không, Low · C, sai hiển thị.
- Hướng sửa: Dùng chung một giờ in cho đầu thư và chân trang, cập nhật đồng bộ trước khi trình duyệt lấy nội dung in, gồm cả phím tắt. Giữ giờ mở trên màn. Ước 20–30 dòng sản phẩm / 30–45 dòng test.

### GPR7-H2 — Qua ngày, thông báo xuất thành công vẫn gắn với số cũ

- ID: GPR7-H2
- Mức · trục: Low · E
- Vị trí: `apps/desktop/src/routes/reports/ReportExport.tsx:65,102,136–144`, `apps/desktop/src/routes/reports/ReportsScreen.tsx:61,127,165–167,237`.
- Tình trạng: CONFIRMED. Từ `code` chạy `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache out/H/probe.test.tsx --reporter verbose --silent=false -t rollover`. Kết quả `file Q/R Q5+Q7 0 1 rev 11`, sau đó `unrecorded: 1, planned: 0, total: 1`, `rev 11`, `kind: 'exported'`, `where: 'bao-cao_2026-09_toan-bo_2026-09-15.xlsx'`, `after edit null`.
- Mô tả: Khi app mở qua đêm, số trên màn có thể đổi dù không ghi DB. Dòng thành công vẫn trỏ tới file có số khác, trái mục đích ẩn thông báo cũ của T-594 và NT-BC-14. File lúc xuất đúng, ngày cũ vẫn có trong tên file.
- Tái hiện: Đặt một lịch 15/09, chạy hook xuất thật của tháng 09 lúc 23:59 qua AppData, hứng file trong bộ nhớ. Sang 00:01, vẽ lại hook với cùng kho việc nền. Lịch đổi từ Dự kiến sang Chưa ghi kết quả, thông báo giữ nguyên tới khi sửa tên KH.
- Cùng mẫu: `rg -n 'lastExports|samePeriodScope\(|kept\.revision|useReportExport\(|exporter\.notice' . -g '*.tsx' -g '*.ts'`. Chỉ Báo cáo giữ thông báo file theo kỳ và phiên bản dữ liệu. Tổng quan dùng cùng phép so cho trạng thái màn, Forecast chỉ có lịch sử việc nền.
- Chặn phát hành: không, Low · E. Phải qua ngày và giữ nguyên dữ liệu.
- Hướng sửa: Lưu cả ngày của lần xuất, truyền ngày từ `useToday` vào hook và so theo giá trị khi hiện dòng thành công. Giữ luật riêng cho dòng lỗi. Ước 7–12 dòng sản phẩm / 18–30 dòng test.

### GPR7-H3 — Cùng một KPI được ghi 0% và −10% trên một sheet

- ID: GPR7-H3
- Mức · trục: Low · C
- Vị trí: `apps/desktop/src/routes/reports/ledger-view.ts:208,223,250–253`, `brief-view.ts:335`, `report-workbook.ts:194,261`, `forecast-workbook.ts:86–88`, `paper-workbook.ts:58` (cùng thư mục). Hợp đồng tự mâu thuẫn ở `docs/design/mockups/bao-cao.html:829,1008,1244,1337` đối chiếu `docs/decisions/0011-bao-cao-excel-va-ngon-ngu.md:52`.
- Tình trạng: CONFIRMED. Từ `code` chạy `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache out/H/probe.test.tsx --reporter verbose --silent=false -t "negative target"`. Đọc lại XLSX bằng ExcelJS. A12 ghi `KPI tháng 200 tr · đã đạt 0% · còn 220 tr`. K17 là `IFERROR(I17/J17,"")`, kết quả `-0.1`, định dạng `0.0%;[Red]-0.0%`.
- Mô tả: Khi FYP hủy vượt FYP phát hành, dòng chữ và ô Đạt KPI của chính Tóm tắt cho hai tỷ lệ khác nhau. Mockup chặn phần hiển thị ở 0% bằng cả `pct` và `pct1`, nhưng công thức trong mockup và ADR chia trực tiếp. Số tiền và phép chia trong file đúng.
- Tái hiện: Đặt hai KPI 100 tr. Phát hành HĐ 20 tr tháng 8, hủy tháng 9, không có số khác. Xuất tháng 9 và Forecast. Team – RM K9, Xu hướng M5 và Forecast J9 của cả hai file cũng có kết quả −0,1. Với Forecast, ở đây Về đích bằng Doanh số vì không có lịch.
- Cùng mẫu: `rg -n 'kpiShare\(|kpiPercent\(|landing / target|IFERROR\(|pct1\(' . -g '*.ts' -g '*.tsx' -g '!*.test.*' -g 'bao-cao.html'`. Cả hai mặt Báo cáo và màn Forecast chặn ở 0%, bốn sheet nêu trên dùng định dạng tỷ lệ có dấu. Tỷ lệ chốt và hủy không gặp trường hợp này vì tử số là số đếm không âm.
- Chặn phát hành: không, Low · C. Lệch quy ước hiển thị, đã kiểm cả giá trị gốc và công thức.
- Hướng sửa: Giữ phép chia và kết quả thật theo ADR. Dùng định dạng Excel riêng cho hai tỷ lệ KPI để phần âm hiện chữ cố định 0.0% như mockup, kiểm tra khi tính lại và thống nhất cách đọc với Owner. Ước 10–20 dòng sản phẩm / 25–40 dòng test.

### GPR7-H4 — Dời trước một lịch tương lai làm mất công thức Tổng của cột Dời

- ID: GPR7-H4
- Mức · trục: Low · C
- Vị trí: `apps/desktop/src/routes/reports/ledger-view.ts:196,266–270`, `apps/desktop/src/routes/reports/report-workbook.ts:368–372`, `apps/desktop/src/routes/reports/report-workbook.test.ts:750,763`. Đối chiếu `docs/testing/nghiem-thu-v1.md:280`, `docs/design/mockups/bao-cao.html:1029,1234`, `docs/design/phase-4-chi-so.md:29` và ADR-0011 phụ lục đợt e.
- Tình trạng: CONFIRMED. Từ `code` chạy `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache out/H/probe.test.tsx --reporter verbose --silent=false -t "later move"`. Kết quả tuần 21–27/09 là `— | — | — | 0 | 1`, tuần 28–30/09 là `— | — | — | 1 | 1`, Tổng `0 | 1 | 0 | 1 | 2`. Cột N của Theo mốc có N8 và N9 trống, N10 là số 1, P10 là `SUM(P5:P9)`.
- Mô tả: NT-BC-06 vừa yêu cầu ẩn Dời ở mốc sau hôm nay vừa yêu cầu Tổng bằng tổng các mốc. Lịch gốc vẫn phải tính một lần theo §1. Tổng lúc xuất đúng, nhưng người đọc không thể đối chiếu 1 lịch dời với các mốc và sửa số ở N5–N7 cũng không cập nhật N10.
- Tái hiện: Ngày 15/09/2026 đặt lịch 22/09 rồi dời sang 29/09. Xem Sổ số → Lịch hẹn → Theo mốc và xuất tháng 9. Hàm `sheetLines` chủ động bỏ SUM khi các ô nhìn thấy không cộng ra tổng. Test hiện hành kiểm chính số cố định này.
- Cùng mẫu: `rg -n 'BEGUN_ONLY|shown\(column\)' . -g '*.ts' -g '*.tsx' -g '!*.test.*'`. Cùng luật ẩn cho met, missed và unrecorded. Tái hiện được với missed, hai nhóm kia không phát sinh ở mốc tương lai của ca này. Tóm tắt theo mốc không có cột lịch, Team – RM của tháng đang chạy không chia tuần.
- Chặn phát hành: không, Low · C. Tổng ban đầu đúng, lỗi khi đối chiếu hoặc tính tiếp trong Excel.
- Hướng sửa: Làm rõ ngoại lệ mốc tương lai trong hợp đồng. Giữ cách đếm từng mắt xích, hiện số Dời đã biết khi khác 0 và để Tổng dùng SUM, hoặc nếu phải giữ dấu gạch thì ghi rõ phần ẩn và cộng phần đó trong công thức. Ước 12–22 dòng sản phẩm / 25–40 dòng test.

### GPR7-H5 — Xuất thành công dù tên vượt giới hạn một ô Excel

- ID: GPR7-H5
- Mức · trục: Low · E
- Vị trí: `apps/desktop/src/routes/reports/paper-workbook.ts:48–49`, `apps/desktop/src/routes/reports/report-workbook.ts:605`, `apps/desktop/src/routes/forecast/forecast-file.ts:115`. Đối chiếu `docs/decisions/0011-bao-cao-excel-va-ngon-ngu.md:59`.
- Tình trạng: CONFIRMED ở dữ liệu file. Từ `code` chạy `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache out/H/probe.test.tsx --reporter verbose --silent=false -t "cell length"`, được `length DB 32768 report B4 32768 forecast D4 32768 exported`. Chưa kiểm cách Excel thật xử lý ô vượt trần.
- Mô tả: Cả hai đường xuất báo thành công khi một ô chứa 32.768 ký tự, vượt giới hạn 32.767 ký tự của Excel. Không thể bảo đảm người nhận đọc đủ tên như ADR yêu cầu. Không có bằng chứng mất dữ liệu gốc.
- Tái hiện: Cho KH có cả HĐ hủy và lịch Forecast. Dùng lệnh cập nhật hồ sơ qua AppData đổi tên thành 32.768 chữ A, xuất hai file và đọc lại B4 của HĐ hủy và D4 của Lịch hẹn bằng ExcelJS.
- Cùng mẫu: `rg -n 'cellText\(|32767|32_767|new Excel\.Workbook\(' . -g '*.ts' -g '*.tsx' -g '!*.test.*'`. Hai file chung hàm lọc ký tự XML và escape, thiếu kiểm độ dài. Cũng cần kiểm tên team/RM ở các bảng số, tiêu đề phụ chứa góc nhìn và các đoạn ghép có tên trong Tóm tắt. Các tiêu đề cố định ngắn.
- Chặn phát hành: không, Low · E. Cần tên cực dài.
- Hướng sửa: Kiểm độ dài nội dung hiển thị của cả ô trước khi escape, kể cả ô ghép nhiều đoạn. Nếu vượt trần thì báo rõ ô cần xử lý, tránh âm thầm cắt tên. Ước 18–30 dòng sản phẩm / 25–40 dòng test.

## 3. Kịch bản
- Chạy 7 file test gói H cùng probe giờ in với `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache` từ `code`, Vitest 5.0.1 báo 8 file, 197 ca đạt. Probe in ghi quan sát, không đặt kỳ vọng giờ phải đúng.
- Bản tin Toàn bộ mở 09:05 → In… 10:25, cả năm nhãn giờ vẫn là 09:05 (GPR7-H1).
- Bàn giao An → Anh sau khi hủy HĐ tháng trước vào 15/09, xóa KH → khôi phục → bỏ hủy qua AppData. Lịch Dự kiến theo Anh, doanh số −20 tr và HĐ hủy ở An. Lúc xóa cả hai về 0, khôi phục trả đủ, bỏ hủy còn lịch ở Anh. Đúng K19.
- Xuất tháng 09 sau khôi phục được 7 sheet. HĐ hủy có tên bắt đầu bằng dấu bằng và chứa `_x0041_` đọc lại nguyên văn kiểu chuỗi, F5 = SUM(F4:F4) có kết quả 20,000,000. Tỷ lệ không có mẫu số ghi IFERROR, kết quả chuỗi rỗng.
- Tháng có doanh số −20 tr trên KPI 200 tr, Tóm tắt A12 ghi 0%, K17 ghi −0,1 (GPR7-H3).
- Xuất lúc 23:59 ngày 15/09 → 00:01 ngày 16/09 cùng kỳ và góc nhìn, không ghi DB. Q/R của dòng Tổng trong file vẫn 0/1, màn thành 1/0, thông báo chưa ẩn (GPR7-H2).
- Không có lịch dự kiến, Về đích = −20 tr. Cả hai file ghi −0,1 tại Forecast J9, cùng phép chia và cùng định dạng có dấu (GPR7-H3).
- Đặt 22/09 rồi dời sang 29/09 khi mới 15/09. Tổng đếm 2 lịch, trong đó có 1 lịch dời bị ẩn ở mốc gốc và Tổng cột đó mất công thức (GPR7-H4).
- Tên 32.768 chữ A đi qua lệnh sửa hồ sơ và được ghi nguyên vào một ô của mỗi file (GPR7-H5).
- Bấm xuất hai lần liền → giả lập lỗi ghi → bỏ hủy HĐ → thử lại ngày 01/10. Chỉ một lần ghi trước khi thử lại. Tổng 2 lần ghi, `bao-cao_2026-09_toan-bo_2026-10-01.xlsx` có 6 sheet, 0 dòng HĐ hủy, không có Forecast. Đúng E6b.
- Chạy lại sau khi thêm đủ probe, từ `code` dùng `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache --silent=false`. 8/8 file, 203/203 ca đạt, gồm 196 test có sẵn và 7 probe. Các probe ghi nhận hiện trạng nên có thể đạt khi tái hiện được lỗi.
- Chạy riêng `node node_modules/vitest/vitest.mjs run --config ../out/H/config.mjs --configLoader runner --no-cache out/H/probe.test.tsx --reporter verbose --silent=false`, 7/7 probe chạy xong, kết quả như trên. Dữ liệu tạo bằng lệnh qua `apps/desktop/src/data`, file được hứng trong bộ nhớ, kiểm ô qua ExcelJS và XML bên trong qua JSZip. Không chèn SQL.

## 4. Phạm vi đọc

Không có file nào trong `common/files-H.txt` bị bỏ qua. Đã so số dòng thêm trong diff với danh sách cho 21/21 file, đọc phần mới và các đoạn cũ liên quan. Đã tra lịch sử theo file từ `5b1328a` đến `406060ee` và đối chiếu Phụ lục C, kể cả `f1ed1f54` (#1411). Tập trung vào #1735, #1737, #1739, #1742, #1744, #1746, #1748 về các trang Bản tin, so kỳ, Sổ số, nơi tới từ Tổng quan và in. Đã xét các thay đổi trước đó về phạm vi RM, hủy HĐ, thanh công cụ và xuất nền còn hiệu lực ở SHA ghim.

Đối chiếu Phần E, ADR-0011, mockup `bao-cao.html`, các quy tắc kỳ và mốc của Phase 4, golden chỉ số, Forecast, số và tiền tệ, các dòng NT-BC và NT-FC liên quan. Đã đọc K1–K50 và tra theo file/hàm trong sổ. Loại các lệch đã duyệt như Tóm tắt in ngang, thứ tự cột Doanh số, cách viết mức đổi tỷ lệ và bỏ Số HĐ. Quy tắc khi RM biến mất trước lúc thử lại đã được nói rõ trong hướng dẫn sử dụng.

## 5. Các trục còn lại và giới hạn kiểm chứng

- D — Không thấy sai số gốc trong chuỗi bàn giao, hủy, xóa và khôi phục, thử lại sau lỗi ghi. Test gói chạy cả tổng theo team, RM và mốc, ảnh chụp cuối kỳ, mẫu số 0, kỳ chưa bắt đầu, biên năm, tỷ lệ trên 100%, KPI thiếu một team. GPR7-H3 và H4 phân biệt rõ số ban đầu với cách người nhận đọc hoặc sửa file.
- S — Không phát hiện công thức từ tên người dùng, chuỗi escape bị giải sai ở ca đã thử hoặc ký tự đường dẫn lọt vào tên file. Đã xem cách đặt tên, xử lý chuỗi XML, dữ liệu tên đầy đủ theo ADR và test ký tự đặc biệt. Giới hạn số ký tự mỗi ô ở H5.
- G — Đoạn dẫn và Nhận xét lấy từ hàm tính, mẫu câu và luật Điểm nhấn. Không có lời gọi AI trong luồng gói H. Không chạy đánh giá AI.
- A — Không ghi nhận lỗi riêng qua test nhãn trùng tên khi che, tên cột tiếng Anh, tiêu đề XLSX tiếng Việt/Anh và tiền VND, USD, AUD. Chưa đo trên máy đọc màn hình hay xác minh bố cục bằng trình duyệt.
- P — Đối chiếu mốc exe trong `common/baseline.md`, lọc năm/tháng 40/32 ms, xuất 67 ms, ngưỡng tương ứng dưới 200 ms và tối đa 500 ms. Không có exe trong phiên, không đo mới hoặc suy hiệu năng ứng dụng từ thời gian chạy test.
- T — Đã đọc và chạy 7 file test của vùng nghi vấn. Các khoảng thiếu về hợp đồng và ca biên nằm trong H1–H5, không đếm lặp. Không thử đột biến.
- C, E — Có các phát hiện trên. Giới hạn của kiểm chứng gồm React render tĩnh với đồng hồ giả, nút và hộp in thay thế, chưa thử PDF, WebView2, WKWebView hoặc Excel thật. Hai lỗi thiết lập ban đầu của probe liên quan đường dẫn React và snapshot phía máy chủ đã xử lý trong cấu hình của `out/H`. Không có bước bị chặn quyền.

## 6. Số phát hiện theo mức và trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 3 | 2 | 0 | 0 | 0 | 5 |
| Tổng | 0 | 0 | 0 | 3 | 2 | 0 | 0 | 0 | 5 |
 
## 7. Kết phiên

Hoàn tất 2026-12-27 06:11:34 +07:00. Kiểm lại HEAD và trạng thái sạch khi tiếp tục phiên. Thời gian bắt đầu và kết thúc gồm khoảng gián đoạn.

Mạng / GitHub / web: không dùng mạng, GitHub, máy chủ web hoặc trình duyệt. Chạy cục bộ với Node, Vitest và React.  
Ngoài dr7-gpt: dùng công cụ cài sẵn và Git đọc metadata của worktree theo cấu hình. Không chủ động đọc file nào khác hay ghi ngoài dr7-gpt. Chỉ ghi trong out/H và out/H.md.  
Nguyên văn đầu ra cuối phiên của `git -c safe.directory=* -C code status --short` là chuỗi rỗng (0 dòng).
