XONG — gói D lượt 7, 2026-12-26 20:19:21 +07:00

## 1. Phạm vi

GPT độc lập · D · packages/ui · 406060ee9cb264219a04444530c53a6ef6f37b00 · bắt đầu 26/12/2026 20:06:27 +07:00. Đầu phiên `git -c safe.directory=* -C code status --short` rỗng. Codex GPT-6, PowerShell 7, Git, rg, Node 24.20.0.

## 2. Phát hiện

### GPR7-D1 · Thanh Đường băng khi đổi góc nhìn

ID: GPR7-D1  
Mức · trục: Low · C  
Vị trí: `packages/ui/src/theme.css:1082–1088`, `apps/desktop/src/routes/forecast/ForecastScreen.tsx:79–82,331`, `apps/desktop/src/shell/AppShell.tsx:146–150`.  
Tình trạng: PLAUSIBLE. Đã lần từ dữ liệu app tới CSS và đọc ADR-0013 phụ lục 14/11 mục 5 cùng `docs/design/mockups/chuyen-dong.html:542,639`. Chưa xem chuyển động trên trình duyệt.  
Mô tả: Khi đổi góc nhìn trên Forecast đang mở, thanh Đã đạt và Dự kiến có thể nhảy thẳng tới tỷ lệ mới trong lúc số đếm chuyển dần. Mockup yêu cầu thanh đổi độ dài trong 600 ms với lò xo êm.  
Tái hiện: Bật chuyển động, vào Forecast, đợi hơn một giây rồi chọn team đầu tiên. Probe review-D ở mục 3 cho thấy cả năm đoạn giữ khóa và đổi số. Bars chỉ thay flex. Animation grow đòi tổ tiên có data-rise, dấu này bị gỡ sau Hiện và useRise không chạy lại theo góc nhìn.  
Cùng mẫu: `rg -n 'data-bar|@keyframes grow|spring-smooth|\.animate\(' code -g '*.css' -g '*.tsx' -g '*.ts' -g '!**/docs/**' -g '!*.test.*'` chỉ thấy Forecast gắn data-bar ở mã sản phẩm. Cả thanh phân nhóm và đường băng đi qua Bars, yêu cầu rõ nhất ở đường băng. Thanh theo team của Tổng quan (`apps/desktop/src/routes/overview/TeamCompare.tsx:41–42`) cũng chỉ đổi flex, không gắn data-bar. Bảng đổi ngay theo #where, chưa quy thêm lỗi riêng cho bảng. Chart chỉ làm mờ dần.  
Chặn phát hành: không, Low · C, chỉ liên quan chuyển động.  
Hướng sửa: Tách chuyển động khi đổi độ dài khỏi Hiện lúc vào màn, dùng transform từ tỷ lệ cũ tới mới, xử lý đoạn thêm, mất, giá trị 0 và Giảm chuyển động. Kiểm thử đổi góc nhìn sau Hiện và đổi lần nữa khi đang chạy. Ước 35–60 dòng sản phẩm và 35–50 dòng test.

### GPR7-D2 · Kiểm tra độ dài bỏ qua số âm

ID: GPR7-D2  
Mức · trục: Low · T  
Vị trí: `packages/ui/scripts/token-guard.ts:25`, `packages/ui/scripts/check-tokens.ts:30`, `packages/ui/scripts/token-guard.test.ts:59–65`.  
Tình trạng: CONFIRMED. `node out/D/style.mjs` từ thư mục gốc, trên bản chép.  
Mô tả: Luật raw-length loại dấu trừ ngay trước chữ số, khiến năm đơn vị hiện kiểm được đều lọt khi số âm. Chưa thấy trang nào đang dùng các giá trị sai này.  
Tái hiện: Probe lần lượt thêm một khai báo margin-top vào index.css và gọi `node packages/ui/scripts/check-tokens.ts apps/desktop/src packages/ui/src/components`. Cả -13px, -0.5rem, -2em, -9vh, -8vw đều qua như bản gốc, in “Design tokens: no styling that bypasses the tokens”. Bỏ dấu âm thì cả năm đều trả mã 1, raw-length ở dòng 23.  
Cùng mẫu: `rg -n 'raw-length|function findTokenViolations' code -g '*.ts'` có một luật trong script UI, test chỉ đưa số dương. `rg -n -g '*.css' -g '*.ts' -g '*.tsx' -- '-\d*\.?\d+(px|rem|em|vh|vw)\b' code/apps/desktop/src code/packages/ui/src/components` rỗng.  
Chặn phát hành: không, Low · T.  
Hướng sửa: Đọc dấu âm tùy chọn như một phần của số sau khi kiểm tra biên trái, giữ ngoại lệ cho tên lớp. Ước 1–3 dòng sản phẩm và 10–15 dòng test.

### GPR7-D3 · Phép so khối B bỏ sót khai báo đè trong cùng quy tắc CSS

ID: GPR7-D3  
Mức · trục: Low · T  
Vị trí: `packages/ui/scripts/tokens.test.ts:44–47`, đối chứng ở `packages/ui/src/tokens.css:155`.  
Tình trạng: CONFIRMED. `node out/D/style.mjs` chạy `node node_modules/vitest/vitest.mjs run packages/ui/scripts/tokens.test.ts --no-cache` trên bản chép, cả 5/5 test vẫn xanh.  
Mô tả: Test khối B chỉ đòi danh sách chứa khai báo đúng. Nếu cùng khối khai báo lại thuộc tính ở dưới, CSS dùng giá trị cuối và test vẫn đạt.  
Tái hiện: Thêm `--t-4: 6s;` ngay sau `--t-4: 600ms;` trong cùng :root ở bản chép. Thời lượng hiệu lực gấp 10 lần. Probe khôi phục file sau khi chạy. Kết luận chỉ cho test này.  
Cùng mẫu: `rg -n 'arrayContaining\(approved\)' code -g '*.ts'` có hai vị trí. Phần giấy ở `packages/ui/scripts/tokens.test.ts:103–112` so thêm Map theo tên và giá trị cuối nên chặn kiểu ghi đè này, phần 53 khai báo khối B thì không.  
Chặn phát hành: không, Low · T.  
Hướng sửa: Kiểm trùng trong từng khối và so giá trị hiệu lực theo hệ điều hành, tách điều kiện @supports và @media hợp lệ. Ước 0 dòng sản phẩm, 20–30 dòng test.

### GPR7-D4 · Qua nửa đêm, thứ tự cột Trạng thái vẫn theo nhãn hôm trước

ID: GPR7-D4  
Mức · trục: Low · E  
Vị trí: `packages/ui/src/components/DataTable.tsx:130–136,184`, `apps/desktop/src/routes/appointments/AppointmentsScreen.tsx:167–170,180,263–267,465`, `apps/desktop/src/routes/appointments/appointments-view.ts:433`.  
Tình trạng: CONFIRMED tại DataTable với dữ liệu qua openAppData. Trong `out/D/web`, `node node_modules/vitest/vitest.mjs run apps/desktop/src/midnight-D.test.tsx --no-cache` đỏ, “expected 238 to be -1”. Probe giữ cùng trạng thái React khi dựng lại HTML, dùng hai cột Trạng thái và Ngày, cho hiện cả tháng. Chưa thao tác trên cửa sổ thật.  
Mô tả: Lịch hẹn đang sắp Trạng thái tăng dần, không lọc nhóm. Khi sang ngày mới, lịch hôm qua đổi từ Dự kiến thành Chưa ghi kết quả nhưng vẫn ở giữa các lịch Dự kiến. Tiêu đề vẫn báo tăng dần.  
Tái hiện: Demo 15/09/2026, Toàn bộ, tháng 9, sắp theo Trạng thái, giữ màn sang ngày 16, không ghi dữ liệu. Trên 471 dòng, dòng 238 là “Dự kiến” 16/09, ngay sau là “Chưa ghi kết quả” 15/09. Mở mới ở ngày 16 hoặc chép mảng khi đổi ngày đều không có cặp nghịch. rowsOfGroup trả nguyên mảng khi không lọc. TanStack 9.2.4 giữ mô hình dòng theo tham chiếu data và thứ tự theo mô hình đó cùng sorting. Giá trị đọc qua getValue được giữ theo cột trong khi ô hiển thị gọi lại statusLabel.  
Cùng mẫu: `rg -n -g '*.tsx' 'value: .*today|<DataTable\s*$' code` cho bảy nơi dùng trong app. Cột Kết quả của hồ sơ KH ở `apps/desktop/src/routes/customers/CustomerAppointments.tsx:86–92,122–125` cũng phụ thuộc hôm nay trên mảng nhớ theo lịch và chuyển nhóm, có cùng rủi ro nếu có nhiều lịch và sắp cột đó, chưa chạy riêng. Cột bản ghi ở `apps/desktop/src/routes/SettingsTrash.tsx:142–143` không sắp được. Bốn bảng khác không thấy cùng mẫu.  
Chặn phát hành: không, Low · E. Phải giữ bảng qua ngày. Nhãn từng lịch đúng, dữ liệu lưu không đổi.  
Hướng sửa: Khi ngày đổi, cấp tham chiếu rows mới cho hai bảng có khóa sắp xếp phụ thuộc ngày. Giữ mảng ổn định trong ngày và giữ lựa chọn, mức Hiện thêm, chiều sắp. Ước 5–12 dòng sản phẩm, 30–45 dòng test.

## 3. Kịch bản

- Dựng bản web trên bản chép trong `out/D/web` bằng `$env:E2E_PORT='4573'; $env:VITE_DEMO_ANCHOR='15/09/2026'; $env:npm_config_offline='true'; node e2e/serve.mjs` bị chặn. `pnpm build:web` tự tìm metadata pnpm@12.6.0 từ registry.npmjs.org, lỗi ERR_PNPM_BAD_CONFIG_DEP, socket 10013. Bỏ qua web, không thử đường vòng.
- Vitest 5.0.1 ở `out/D/web` với Node trực tiếp, thêm đủ script của UI và ui2.css rồi chạy lại `node node_modules/vitest/vitest.mjs run packages/ui/src/components/motion.test.ts packages/ui/src/components/period-panel.test.ts packages/ui/src/components/table-view.test.ts packages/ui/scripts/tokens.test.ts packages/ui/scripts/token-guard.test.ts apps/desktop/src/ui-period-panel.test.tsx apps/desktop/src/ui-datatable.test.tsx --no-cache` đạt 115/115 trong 7 tệp. Bao gồm chuyển động, lưới kỳ, chọn dòng, kiểm style và dựng HTML tĩnh.
- Probe `out/D/web/apps/desktop/src/review-D.test.tsx` qua openAppData với demo VND ngày 15/09/2026, không SQL tay. Sau khi sửa lệnh đóng DB của probe thành `app.db().sqlite.close()`, chạy `node node_modules/vitest/vitest.mjs run apps/desktop/src/review-D.test.tsx --no-cache` tại out/D/web đạt 1/1.
- Lịch hẹn → năm 2026 → sắp ngày, giờ tăng → chọn cuối danh sách. 4.528 lịch, shownRows mở đến 4.600, DataTable dựng HTML cho 4.528 dòng, đúng một dòng aria-current.
- Chọn kỳ → Tổng quan với tuần giao năm 28/12/2026 – 03/01/2027, tuần chót 27/12 – 31/12/2100 và ngày nhuận 29/02/2028. Mỗi bảng đúng một ô chọn, nhãn ứng với dòng kỳ Tổng quan. Năm 2026 → Tùy chọn ra 01/01 – 31/03/2026, không có ô chọn trong lưới.
- Forecast tháng → Toàn bộ → team đầu tiên. Cả hai lần cùng năm đoạn, giá trị Đã đạt lần lượt 1.733.000.000 và 832.000.000 VNĐ. Đây là số từ forecastView và runwayBar, chưa đo khung hình.
- Hai phép đột biến CSS trong `node out/D/style.mjs`, chỉ trong bản chép và tự hoàn nguyên, cho kết quả D2 và D3.
- Lịch hẹn → tháng 9 → sắp Trạng thái → chuyển ngày 15 sang 16/09 không ghi. Đối chứng mở mới và đổi mảng đều đúng, giữ mảng sai thứ tự ở chỉ số 238, xem D4. Test hồi quy cố ý để đỏ trên bản chép.
- `node node_modules/vitest/vitest.mjs run apps/desktop/src/cycle-D.test.tsx --no-cache` tại out/D/web đạt 1/1. Qua AppData.run tạo team có dấu & và chữ trong ngoặc nhọn → MenuRows mã hóa HTML → xuất backup trong bộ nhớ → đổi tên → xóa mềm → nhập lại. HTML menu và lựa chọn theo ID trùng trước khi đổi.
- Cùng probe, Thiết lập lại với English/VND từ backup → English/EUR trống → tiếng Việt/VND từ backup. Viên kỳ đổi Sep 2026 → Sep 2026 → Tháng 09/2026, ô tháng đổi theo. EUR từ chối backup VND với BACKUP_CURRENCY_MISMATCH. Dữ liệu biểu đồ nhóm KH tháng 9 có 30 mốc, 15 mốc tương lai rỗng cả ba lần.
- `node node_modules/vitest/vitest.mjs run packages/ui/src/components/Chart.test.ts packages/ui/src/components/chart-theme.test.ts packages/ui/src/components/dialog-focus.test.ts packages/ui/src/components/button-press.test.ts packages/ui/src/components/menu-keys.test.ts apps/desktop/src/routes/overview/stage-chart.test.ts apps/desktop/src/routes/overview/cumulative-chart.test.ts apps/desktop/src/ui-button.test.tsx --no-cache` trong out/D/web đạt 63/63 ở 8 tệp. Có kiểm chuỗi HTML trong tooltip, thứ tự gọi vẽ, hủy lịch vẽ, nhánh trả tiêu điểm, nút tắt và phím di chuyển menu.
- Chạy lại cùng lúc cả ba probe Vitest với `--reporter=verbose` cho đúng hai ca đạt, một ca đỏ D4 như lần đầu.

Để tái lập, từ gốc `dr7-gpt` chạy các lệnh dưới. Đã dọn bản chép và bộ nhớ đệm tạm sau khi thử. Năm tệp ở `out/D` dựng lại bản chép và dùng các dependency có sẵn. Không cần dựng web để chạy các probe này.

```powershell
$env:TEMP=$env:TMP=(Resolve-Path out/D).Path
node out/D/setup.cjs
node out/D/style.mjs
Set-Location -LiteralPath out/D/web
node node_modules/vitest/vitest.mjs run apps/desktop/src/midnight-D.test.tsx apps/desktop/src/review-D.test.tsx apps/desktop/src/cycle-D.test.tsx --no-cache --reporter=verbose
```

## 4. Phạm vi đọc

Không có tệp trong danh sách bị bỏ qua. Đã đọc các dòng mới của 52 tệp có thay đổi, gồm 4.382 dòng sản phẩm theo files-D.txt, và đọc cả bốn tệp cũ về so sánh ô và Hiện thêm. Đã tra log từng tệp từ 5b1328a và đối chiếu Phụ lục C, gồm f1ed1f54 (#1411). Đọc kỹ phần khung, chuyển động, hộp thoại, menu, nút, bảng và kiểm style của các PR #1398–1422 liên quan, cùng các bổ sung Forecast và bản in. Đối chiếu baseline, CLAUDE.md gốc và UI, ADR-0013, components.html, chuyen-dong.html, các mục liên quan ADR-0018, golden ngày và bảng K1–K50. Tra riêng tên file và hàm trong known.md trước khi ghi phát hiện.

## 5. Các trục còn lại và giới hạn

- D chưa thấy mất hoặc sai dữ liệu lưu trong chuỗi thử qua AppData. D4 sai thứ tự hiển thị. Chưa thử lưu đĩa trên exe.
- S chưa thấy chèn HTML qua nhãn menu hoặc tiêu đề tooltip trong các ca thử. Đã lần hai nơi dùng Chart và đường encodeHtml. Gói UI không trực tiếp đọc file nhập, quản lý khóa hay gọi Tauri.
- G đã xét ranh giới component trình bày. Không có luồng gọi AI hoặc kiểm đầu ra AI thuộc gói D. Không gọi dịch vụ thật.
- A chưa thấy lỗi mới qua kiểm nhãn Việt và Anh, aria-current, mô tả trường, phím menu và hàm trả tiêu điểm. Chưa chạy trình đọc màn hình, Edge, WebKit, macOS hoặc kiểm trực quan chuyển động, tương phản và in.
- P đã xem mốc phase 6 trong baseline và đường dựng bảng lớn, không đo hiệu năng mới. Không lấy thời gian test Node làm thời gian giao diện.
- C, E, T có các mục ở trên. D1 là suy luận từ thay đổi dữ liệu và mã CSS. D2–D3 là các ca đột biến. D4 tái hiện ở component với dữ liệu qua lớp app, chưa kiểm toàn màn.

## 6. Đếm theo mức và trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 2 | 4 |
| Tổng | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 2 | 4 |

## 7. Kết phiên

Hoàn tất 2026-12-26 20:19:21 +07:00. Ba dòng tự khai cuối phiên.

Mạng / GitHub / web — pnpm do e2e/serve.mjs gọi tự thử truy cập registry.npmjs.org và bị chặn. Không tải gói, không GitHub, không mở web, không gọi AI.  
Ngoài dr7-gpt — chỉ dùng công cụ cài sẵn và metadata Git chỉ đọc của worktree qua lệnh Git. Không chủ động mở tệp khác hay ghi ngoài dr7-gpt.  
Nguyên văn `git status --short` cuối phiên (rỗng, 0 dòng)
