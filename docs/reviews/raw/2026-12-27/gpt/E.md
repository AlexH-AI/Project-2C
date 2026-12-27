XONG — gói E lượt 7, 2026-12-26 20:33:29 +07:00

## 1. Phạm vi

GPT (Codex, GPT-6) · Gói E, vỏ app và phần dùng chung · 406060ee9cb264219a04444530c53a6ef6f37b00 · bắt đầu 26/12/2026 20:19:46 +07:00. `git -c safe.directory=* -C code status --short` đầu phiên rỗng. PowerShell, Git, rg, Node 24.20.0, Vitest 5.0.1, React và ExcelJS. Đã đối chiếu lịch sử 5b1328a..406060ee của danh sách với Phụ lục C, gồm f1ed1f54 (#1411).

## 2. Phát hiện

Các probe dưới đây gọi AppData trên bản chép. Chạy từ `out/E/web` bằng lệnh P `node ../../../code/node_modules/vitest/vitest.mjs run --no-cache review-E.test.ts --reporter=verbose`. File ở `apps/desktop/src/review-E.test.ts` của bản chép. Kết quả CONFIRMED giới hạn ở hành vi đã chạy, chưa đo thao tác trong cửa sổ.

### GPR7-E1 — Hoàn tác nhầm lần xóa sau khi nhập backup

ID: GPR7-E1  
Mức · trục: Low · D  
Vị trí: `apps/desktop/src/shell/trash-undo.ts:23`, `apps/desktop/src/shell/Toasts.tsx:64`, `apps/desktop/src/shell/AppShell.tsx:217`  
Tình trạng: CONFIRMED qua lệnh P, ca `undo vs generation`.  
Mô tả: Nút Hoàn tác chỉ tìm loại và ID trong Thùng rác hiện tại. Nếu thông báo còn khi nhập xong bản khác có cùng ID đã xóa, nút cũ có thể khôi phục dòng của bản nhập mà không hỏi. TR-6 thay cả Thùng rác, ngoại lệ TR-8 chỉ dành cho lần vừa xóa.  
Tái hiện: Xóa An → xuất backup → khôi phục → đổi tên thành An moi → xóa tiếp và đưa thông báo vào hàng → đọc và nhập backup trước khi thông báo hết hạn → chạy Hoàn tác. Kết quả `before: 0, after: 1, trash: 1, remaining: 0, notice: 'Đã khôi phục KH An'`. Ca hiếm vì cần ID trùng và thông báo còn hiệu lực (4,2 giây, giữ được bằng chuột hoặc focus). Chưa kiểm tốc độ thao tác tay.  
Cùng mẫu: `rg -n 'useTrashUndo\(|deletedToast\(' . -g '!*.test.*' -g '!docs/**'` cho đúng một đường chung của CustomerDialogs, PolicyDialogs, DeleteAppointmentDialog, PersonDialogs, TeamDialogs. Cả năm thiếu kiểm phiên dữ liệu. Đã chạy với KH.  
Chặn phát hành: có, Low trục D theo K48.  
Hướng sửa: Chụp `app.generation()` lúc tạo thông báo, từ chối trước khi tìm dòng nếu đã đổi. Kiểm thêm xóa lần hai và lần nhập thất bại. Ước 5–10 dòng sản phẩm / 35–50 dòng test.

### GPR7-E2 — Mở lại có thể hiện tên khi WebView lỗi đọc

ID: GPR7-E2  
Mức · trục: Low · S  
Vị trí: `apps/desktop/src/shell/name-mask.ts:122`, `apps/desktop/src/shell/name-mask.ts:133`, `apps/desktop/src/shell/NameMask.tsx:119`  
Tình trạng: CONFIRMED qua lệnh P, ca `read fault after enabling mask`.  
Mô tả: Đã lưu bật che tên, lần mở tiếp theo đọc lỗi lại mặc định hiện tên. Người chiếu màn hình có thể để lộ tên trước khi kịp bật lại, trái mục #privacy và NT-KH-17.  
Tái hiện: Mở dữ liệu có 5 KH, bật che vào bộ nhớ thử, cho getItem ném SecurityError ở lần khởi tạo tiếp. Kết quả `customers 5 before true on read fault false`. Khi đọc được lại, cờ vẫn true. Test sẵn có chấp nhận khởi tạo không che nếu bộ nhớ ném lỗi, chưa xét lựa chọn đã lưu từ lần trước.  
Cùng mẫu: `rg -n '\.getItem\(|\.setItem\(' . -g '!*.test.*' -g '!docs/**'`. Ba nơi trong sản phẩm gồm useRoute, language và name-mask. Chỉ name-mask tác động trực tiếp tới ẩn tên. Cùng hàm cũng nuốt lỗi ghi nên người dùng không biết lựa chọn chỉ giữ trong phiên.  
Chặn phát hành: có, Low trục S theo K48, lỗi tại ranh giới lưu tùy chọn riêng tư.  
Hướng sửa: Phân biệt chưa chọn với đọc lỗi, che khi không đọc được và báo nếu không thể nhớ lựa chọn. Ước 15–25 dòng sản phẩm / 25–40 dòng test.

### GPR7-E3 — Lịch sử việc nền bỏ việc vừa xong

ID: GPR7-E3  
Mức · trục: Low · E  
Vị trí: `apps/desktop/src/shell/background-jobs.ts:85`, `apps/desktop/src/shell/background-jobs.ts:104`, `docs/testing/nghiem-thu-v1.md:558`  
Tình trạng: CONFIRMED qua lệnh P, ca `completion order vs start order`.  
Mô tả: Bảng giữ năm việc đã xong gần nhất theo thời điểm bắt đầu. Việc xong sau cùng có thể rơi khỏi danh sách ngay khi hết ba giây trên viên.  
Tái hiện: Giữ việc xuất đang chạy, báo xong lần lượt năm việc phân tích khác KH, cho qua ba giây, báo xuất xong. Kết quả `just finished [ 'ai', 'ai', 'ai', 'ai', 'ai', 'export' ]`. Sau ba giây `kept [ 'ai', 'ai', 'ai', 'ai', 'ai' ]`. Dùng đồng hồ giả và tín hiệu hoàn tất, không gọi AI.  
Cùng mẫu: `rg -n 'createBackgroundJobs\(|jobs\.start\(|background\.start\(' . -g '!*.test.*' -g '!docs/**'`. Hàng chung AppShell nhận Báo cáo, Forecast, sao lưu, phân tích. Cả bốn cùng cắt theo thứ tự thêm. Viên dùng changed nên vẫn chọn đúng. Hàng yêu cầu AI riêng không áp giới hạn này.  
Chặn phát hành: không, Low trục E, cần việc chạy chồng và kết thúc ngược thứ tự.  
Hướng sửa: Xếp các việc xong theo changed trước khi cắt, giữ việc lỗi và việc còn hiện. Ước 5–10 dòng sản phẩm / 20–30 dòng test.

### GPR7-E4 — Hai RM trùng tên cho hai báo cáo không phân biệt được người

ID: GPR7-E4  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/shell/scope.ts:104`, `apps/desktop/src/shell/scope-menu.ts:68`, `apps/desktop/src/routes/overview/overview-view.ts:435`, `apps/desktop/src/routes/reports/report-workbook.ts:817`  
Tình trạng: CONFIRMED qua lệnh P, ca `two RMs of the same name`, đọc lại hai workbook bằng ExcelJS trong bộ nhớ.  
Mô tả: ADR-0007 cho phép hai RM ở hai team trùng họ tên. Khi xuất báo cáo riêng cho từng người, nhãn góc nhìn và tên file đề nghị giống nhau. Trong ca không có HĐ hủy, không có ô nào trong 6 sheet cho biết team để nhận diện RM.  
Tái hiện: Tạo Test RM ở Test có 5 KH N3 và Test RM ở NordXYZ không có KH, xuất tháng 09/2026 cùng phút. Cùng tên đề nghị `bao-cao_2026-09_rm-test-rm_2026-09-15.xlsx`, A2 cùng ghi `RM Test RM`, teamCells cùng 0. Cột N3 ở dòng 5 sheet thứ hai lần lượt 5 và 0. Số tính đúng. Hậu tố tránh trùng file lúc ghi đĩa cũng không cho biết team.  
Cùng mẫu: `rg -n 'scope(Name|Label)\(|viewingTrail\(|reportFileName\(' . -g '!docs/**' -g '!*.test.*'`. Nhãn thiếu team dùng ở viên góc nhìn, Lưu ý, Khách hàng, Tổng quan, Báo cáo và Forecast, kể cả đầu file. Lịch hẹn có viewingTrail, summaryMeta và rmOptions cũng ghép team. Sheet lịch trong Forecast có cột team khi có dòng.  
Chặn phát hành: không, Low trục C, cần hai người trùng tên và chỉ sai ở khả năng phân biệt nhãn.  
Hướng sửa: Ghép team khi có RM trùng tên ở các nhãn đứng riêng và đầu file, dùng chung phép so tên, tránh lặp team ở chỗ đã có. Ước 15–25 dòng sản phẩm / 35–50 dòng test.

### GPR7-E5 — Khi đang che tên, Thùng rác vẫn nhắc lại tên đã tìm

ID: GPR7-E5  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/routes/SettingsTrash.tsx:447`, `apps/desktop/src/routes/trash-view.ts:91`. Đối chiếu `apps/desktop/src/shell/CommandPalette.tsx:292`.  
Tình trạng: CONFIRMED qua lệnh P, ca `masked trash filter and idle palette`.  
Mô tả: Câu giải thích khi lọc không ra dòng nào chép nguyên tên đã gõ ra ngoài ô nhập, trái VA6b. Hướng dẫn chương 1 cho phép hiện chữ trong ô đang sửa. Xếp C vì chính chữ người dùng đang gõ đã hiện sẵn trong ô đó.  
Tái hiện: Có một KH còn sống tên Lê Ánh Trúc, một KH khác đã xóa. Bật che, tìm Lê Ánh Trúc trong Thùng rác. Probe dựng TrashSection với AppData, cấp giá trị tìm qua trạng thái React, bỏ hết thẻ và thuộc tính input. Vẫn còn `masked true Đang lọc: Tên có "Lê Ánh Trúc"`. Ô lệnh không nhắc lại tên khi không có kết quả.  
Cùng mẫu: `rg -n 'query\.trim\(|filterParts\(' . -g '!docs/**' -g '!*.test.*'`. Ô lệnh và CustomersScreen đã che, RmSearch tìm nhân sự thuộc diện hiện. Chỉ câu của Thùng rác bỏ qua cờ.  
Chặn phát hành: không, Low trục C.  
Hướng sửa: Giữ chữ thật khi lọc, áp dụng useMasked và ReadDots ở câu hiển thị như ô lệnh. Ước 5–8 dòng sản phẩm / 15–20 dòng test.

### GPR7-E7 — Viên Lưu ý bỏ năm của lịch kế tiếp dù khác năm

ID: GPR7-E7  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/shell/heads-up.ts:181`, `apps/desktop/src/shell/heads-up.ts:213`, `docs/golden/so-va-tien-te.md:285`. Đối chiếu `apps/desktop/src/routes/appointments/appointment-form.ts:105`.  
Tình trạng: CONFIRMED qua lệnh P, ca `same pill across years`.  
Mô tả: Y03 dùng ngày/tháng khi ngữ cảnh đã rõ năm. Viên trên mọi màn tìm lịch không giới hạn năm nhưng không cho biết năm nào, kể cả câu đọc đủ.  
Tái hiện: Hôm nay 15/09/2026, đặt duy nhất một lịch 09:00 ngày 16/09/2027. Hàm dayText của hộp trả 16/09/2027, viên ghi `Hết lịch hôm nay · kế tiếp T5 16/09 09:00`. Thay năm bằng 2037 hay 2026 đều cho `Hết lịch hôm nay · kế tiếp T4 16/09 09:00`. Dữ liệu ngày vẫn đúng.  
Cùng mẫu: `rg -n 'formatDayMonth\((a|appointment)\.date\)|dayText\((a|appointment)\.date' . -g '!docs/**' -g '!*.test.*'`. CustomerAppointments, customers-view, RescheduleFields và AppointmentDialog truyền hôm nay để xét năm. ForecastMissing giới hạn theo kỳ Forecast. Chỉ thấy viên bỏ năm cho lịch xa không giới hạn.  
Chặn phát hành: không, Low trục C, sai hiển thị.  
Hướng sửa: Truyền ngày hiện tại từ pillText và dùng dayText của lịch hẹn cho phần ngày. Ước 4–7 dòng sản phẩm / 12–20 dòng test, gồm cả cửa sổ hẹp và câu đọc.

### GPR7-E6 — NT-CH-21 vẫn đòi sáu màn ở ô lệnh trống

ID: GPR7-E6  
Mức · trục: Nit · T, ngoại lệ liên quan trực tiếp nghiệm thu  
Vị trí: `docs/testing/nghiem-thu-v1.md:91`, `apps/desktop/src/shell/command-palette.ts:108`, `apps/desktop/src/shell/command-palette.test.ts:100`  
Tình trạng: CONFIRMED qua lệnh P, ca `masked trash filter and idle palette`.  
Mô tả: NT-CH-21(a) ghi sáu màn. Chương 1 hướng dẫn và test ô lệnh lấy mọi màn thanh bên, hiện có bảy kể cả Forecast. Làm đúng ứng dụng sẽ trượt tiêu chí đếm.  
Tái hiện: Render CommandPalette với AppData và ô trống. Đọc được Tổng quan, Lịch hẹn, Khách hàng, Forecast, Báo cáo, Team & nhân sự, Cài đặt và đúng ba lệnh đầu.  
Cùng mẫu: `rg -n 'sáu màn|6 màn' . -g '*.md'`. Trong nghiệm thu còn NT-DB-09 ghi ở ghi chú L4 và NT-MAC-17 yêu cầu mở sáu màn chính, cần phân biệt phạm vi cũ với việc kiểm đủ thanh bên hiện tại. Sáu phép đo reload ở tài liệu hiệu năng là tập đo riêng.  
Chặn phát hành: không, Nit trục T.  
Hướng sửa: Ghi “tất cả các màn của thanh bên, gồm Forecast” ở ca ô lệnh, rà phạm vi hai dòng kia. Ước 0 dòng sản phẩm / 1–3 dòng tài liệu test, giữ nguyên golden.

## 3. Kịch bản và kết quả
- Bản web trên bản chép `out/E/web` (để giữ repo chỉ đọc), `$env:E2E_PORT='4573'; $env:VITE_DEMO_ANCHOR='15/09/2026'; $env:npm_config_offline='true'; node e2e/serve.mjs` dừng trước khi dựng. `pnpm build:web` tự tìm metadata pnpm@12.6.0 trên registry.npmjs.org, sandbox chặn (10013, ERR_PNPM_BAD_CONFIG_DEP). Bỏ qua web và Playwright, không thử đường vòng.
- Đọc `appointmentRows` cùng `headsUp` cho chuỗi lọc theo RM → danh sách hôm nay → Ghi kết quả. Lớp ghép hàng với scope all và coordinator any giữ thứ tự, không thấy lệch chỉ số khi có giờ trùng.
- Chạy từ `out/E/web` bằng `node ../../../code/node_modules/vitest/vitest.mjs run --no-cache shell/trash-undo.test.ts shell/background-jobs.test.ts shell/name-mask.test.ts shell/heads-up.test.ts shell/toast-queue.test.ts`. Đạt 79/79, gồm đổi ngày, F24 Chủ nhật, lịch không giờ, xóa năm loại, trùng tên, giữ thông báo và việc lỗi.
- Xóa → backup → khôi phục → đổi tên → xóa → nhập → Hoàn tác làm số dòng rác sau nhập giảm 1 → 0 (E1).
- Bật che → đọc bộ nhớ lỗi → mở lại có cờ che false dù lựa chọn đã lưu là true (E2).
- Sáu việc nền xong khác thứ tự bắt đầu → việc xong cuối biến mất sau ba giây (E3).
- Đối chứng E1 bằng lệnh P. Nhập bản có KH đang sống → Hoàn tác báo lỗi, revision không đổi. Đọc file lỗi → Hoàn tác vẫn khôi phục đúng, đủ 5 KH.
- Xuất tháng 09/2026 hai RM trùng tên khác team → cả hai file đều có 6 sheet, tên đề nghị và phụ đề trùng, số ô chứa tên team bằng 0 trong cả hai.
- Đọc các giá trị N3 cuối kỳ của hai workbook bằng ExcelJS cho 5 và 0. Đối chứng viewingTrail cho hai chuỗi khác nhau nhờ có team (E4).
- Render Thùng rác với query không khớp khi đang che → tên hiện lại ngoài input, đối chứng ô lệnh không hiện (E5).
- Render ô lệnh trống trên AppData → 7 màn và 3 lệnh, khác NT-CH-21(a) ở số màn (E6).
- Đọc đường Thiết lập lại → Ctrl+K → Quay về. SetupScreen mở dialog modal nên usePaletteKey bỏ qua phím của lớp đang che app.
- Đổi góc nhìn sau lần xuất hỏng → Thử lại. Việc dùng RM đầu nếu RM trước đã mất được ghi rõ tại chương 7 và 12 hướng dẫn.
- Đối chứng ô lệnh, lọc góc nhìn, viên lịch, tiền, ngày, ngôn ngữ, backup và chặn đóng/reload. Chạy từ `out/E/web` bằng `node ../../../code/node_modules/vitest/vitest.mjs run --no-cache shell/command-palette.test.ts shell/scope-menu.test.ts shell/scope.test.ts shell/HeadsUp.test.tsx routes/money-view.test.ts routes/MoneyField.test.tsx routes/backup-file-view.test.ts routes/settings-language-view.test.ts routes/date-text.test.ts shell/CloseGuard.test.tsx shell/block-reload.test.ts shell/startup-error.test.ts` đạt 193/193 trên 12 file.
- Đặt lịch 10 giờ → bàn giao sang RM khác team → xem Lưu ý của mỗi RM → tìm An qua ô lệnh → ghi MET → xuất và nhập backup. Lịch chuyển sang đúng RM, tìm thấy RM mới, nhập lại chỉ RM mới có dòng đã gặp và không còn lịch chờ.
- Đặt riêng ba lịch 16/09 các năm 2026, 2027, 2037 → đọc listOpenAppointments → Lưu ý. Năm 2027 và 2037 đều mất phần năm, năm 2037 cho chữ giống hệt 2026.
- Lệnh P với Vitest 5.0.1 chạy đủ 8/8 ca, gồm các ca xác nhận hành vi lỗi. Hai ca giao diện E5, E6 dùng renderToStaticMarkup, gán query qua useState và dùng snapshot của store khi render như HeadsUp.test.tsx. Không thử bàn phím hay bố cục cửa sổ.
- Cảnh báo lưu, đóng khi ghi thất bại, liên kết ngoài, nền tảng, nhãn kỳ, ARIA của lựa chọn, thông báo và menu. Từ `out/E/web` chạy `node ../../../code/node_modules/vitest/vitest.mjs run --no-cache shell/close-guard.test.ts shell/Sidebar.test.tsx shell/SaveWarning.test.tsx shell/open-link.test.ts shell/platform.test.ts routes/period-labels.test.ts ui-choices.test.tsx ui-toast.test.tsx ui-menu.test.tsx` đạt 40/40 trên 9 file.

## 4. Độ phủ danh sách

Đã xét 95 file trong `common/files-E.txt`. Đối chiếu `git -c safe.directory=* diff --numstat 5b1328a..406060ee -- $paths` với danh sách, khớp 85 file thay đổi và 8.523 dòng thêm. Không bỏ file nào có dòng mới. Đọc phần thay đổi theo diff hoặc trong toàn file, rồi lần các chỗ dùng chung và hợp đồng liên quan. Đã xem cả 10 file không đổi.

Phần không đọc kỹ từng dòng là các ca test cũ nằm ngoài đoạn đổi và không liên quan chuỗi nghi vấn. Trong `apps/desktop/src` gồm `ui-datatable.test.tsx`, `ui-button.test.tsx`, `shell/scope.test.ts`, `shell/routes.test.ts`, `shell/startup-error.test.ts`, `shell/block-reload.test.ts`, `shell/CloseGuard.test.tsx`, `shell/SaveWarning.test.tsx`. Ưu tiên đối chiếu cách gọi thật và các test vừa thêm. Các chỗ tra sang gói khác chỉ xét theo đường gọi và mẫu liên quan.

## 5. Trục đã xét chưa có phát hiện mới

- **G** — Đọc đường nhận trạng thái chạy, hủy, báo lỗi, thử lại, thay dữ liệu và ẩn việc của KH không còn. Chạy test background-jobs, heads-up và mô phỏng kết thúc việc qua hàng chung. Không có phát hiện mới về vượt kiểm tra AI trong vỏ app. Không kiểm nội dung mô hình.
- **A** — Đối chiếu tên đọc, chữ khi che, thông báo, phím tắt, ngôn ngữ, nhãn kỳ, tiền và ngày. Test đích ở mục 3 không cho thấy lỗi trợ năng hay dịch riêng. E5 và E7 là nội dung hiển thị chung. Chưa thử trình đọc màn hình, bàn phím thật hay hai hệ điều hành.
- **P** — Rà đường đọc lịch theo ngày và thay đổi dữ liệu, chạy HeadsUp.test.tsx với chốt báo lỗi nếu đọc toàn bảng. Không có cặp đo thao tác trên app chạy thật vì bước dựng web bị chặn. Chưa đánh giá ngưỡng thời gian ở phase-6.
- Tổng cộng 312/312 test có sẵn của 26 file chạy đạt và 8 ca probe chạy xong. Không có kết quả e2e. Các ca xác nhận lỗi kiểm hành vi hiện hành hoặc in giá trị để đối chiếu với tài liệu.

## 6. Đếm theo mức và trục chính

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 1 | 1 | 0 | 3 | 1 | 0 | 0 | 0 | 6 |
| Nit | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |
| Tổng | 1 | 1 | 0 | 3 | 1 | 0 | 0 | 1 | 7 |

## 7. Cuối phiên

Xong lúc 2026-12-26 20:33:29 +07:00. Repo giữ nguyên, kết quả và bản chép thử ở `out/E.md` và `out/E/`.

Mạng / GitHub / web — Không dùng GitHub hay AI thật. Script web cổng 4573 gọi pnpm, yêu cầu metadata ra ngoài bị chặn. Không có phiên trình duyệt, không tải gói.  
Ngoài dr7-gpt — Dùng các công cụ được phép và metadata Git chỉ đọc. Một lệnh Get-ChildItem tính dư một cấp, thử liệt kê `C:\workspace\out\E\web\apps\desktop\dist` và báo không tìm thấy đường dẫn. Không đọc được nội dung ở đó, không ghi ra ngoài.  
`git -c safe.directory=* -C code status --short` cuối phiên — stdout nguyên văn `""` (rỗng, 0 dòng).
