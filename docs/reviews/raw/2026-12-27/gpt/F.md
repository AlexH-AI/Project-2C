XONG — gói F lượt 7, 2026-12-27 01:17:40 +07:00

## 1. Phạm vi

GPT · F · lượt 7 · 406060ee9cb264219a04444530c53a6ef6f37b00 (HEAD rời). Bắt đầu 26/12/2026 20:33:55 +07:00. `git -c safe.directory=* -C code status --short` đầu phiên rỗng. Codex GPT-6, PowerShell, Git, rg, Node v24.20.0.

## 2. Phát hiện

### GPR7-F1 — Lưu KH đầu tiên từ trang RM chỉ đóng hộp

ID: GPR7-F1  
Mức · trục: Medium · D  
Vị trí: `apps/desktop/src/routes/team/RmPage.tsx:397,420`, `apps/desktop/src/routes/customers/CustomerDialogs.tsx:271,273`, `e2e/team.spec.ts:1081`  
Tình trạng: CONFIRMED — `node out/F/run.mjs create` từ gốc. Probe gọi component thật qua bộ giả lập hook React với `openAppData` trong bộ nhớ, không dựng DOM.

Mô tả: RM mới chưa có KH → “+ Khách hàng” → nhập hồ sơ hợp lệ → Lưu. Hộp đóng như thành công, hồ sơ vừa nhập biến mất. Lời gọi tạo nằm trong đối số của `onCreated?.(...)`, nên thiếu callback thì JavaScript bỏ qua luôn lệnh ghi.

Tái hiện: Tạo team và RM An, lấy props từ chính nút trạng thái trống của `RmPageBody`, điền “Khách Mới”, giữ RM mặc định, gọi submit. Kết quả `RM form [ 'defaultRmId', 'onClose' ] true`, `closed: true, created: false, write: 0, customers: 0`. Đối chứng cùng hồ sơ thêm callback như màn Khách hàng được `closed: true, created: true, write: 1, customers: 1`. `write` là chênh lệch revision trước/sau, số KH lấy từ `app.tables()`. E2E hiện dừng ở kiểm RM chọn sẵn.

Cùng mẫu: `rg -n '<CustomerFormDialog|onCreated\?\.\(|\?\.\((app|data)\.run\(' code`. Chỉ một chỗ đặt lệnh ghi trong lời gọi tùy chọn. Trong ba nơi dùng, CustomersScreen truyền callback, CustomerProfile sửa KH đã có và đi nhánh ghi riêng, RmPage tạo mới thiếu callback.

Chặn phát hành: có, Medium · D. Chặn tạo từ trang RM và phải nhập lại ở màn Khách hàng, chưa mất bản ghi đã lưu.  
Hướng sửa: Luôn chạy lệnh tạo rồi mới gọi callback tùy chọn với kết quả. Nối dài E2E RM trống qua Lưu, kiểm dòng mới trên trang RM và mở lại đúng hồ sơ từ Khách hàng. Ước 2 dòng sản phẩm / 10–15 dòng test.

### GPR7-F2 — Hai thẻ KH đang mở trùng tên truy cập khi che tên

ID: GPR7-F2  
Mức · trục: Low · A  
Vị trí: `apps/desktop/src/routes/customers/CustomersScreen.tsx:217,354,420,427`  
Tình trạng: CONFIRMED — `node out/F/run.mjs cards` (AppData, giả lập hook của màn, React DOM Server kết xuất chính các thẻ).

Mô tả: Hai KH cùng nhóm, cùng RM, thiếu thông tin phụ và trùng chữ cái đầu cho hai liên kết không phân biệt được khi bật che tên. Cùng họ DR6-184, tên truy cập thiếu mã KH ở thẻ đang mở.

Tái hiện: Tạo Phan Gia Lộc và Phạm Gia Long, cùng N4 của RM An, chưa có HĐ, không ghi giới tính và năm sinh. Khi hiện tên được `distinct urls 2 same markup except href false`. Khi che được `distinct urls 2 same markup except href true [ 'P. G. L. RM An', 'P. G. L. RM An' ]`. So HTML trừ href, không đo trình đọc màn hình.

Cùng mẫu: `rg -n 'profileHref\(|CARD_TELLS' code` cho ba liên kết. Bảng và dòng KH đã đóng dùng `named` để thêm mã khi cần, chỉ Card bỏ qua. `rg -n 'useApartLabels\(|<CutName |<CustomerName ' code -g '*.tsx'` cũng thấy trang RM đã dùng nhãn phân biệt. E2E name-mask kiểm hai KH tên giống nhau ở Bảng.

Chặn phát hành: không, Low · A.  
Hướng sửa: Cho thẻ mở dùng cùng phép phân biệt theo tên đang hiển thị, thêm mã KH khi trùng bằng chữ chỉ dành cho trình đọc, giữ nguyên nội dung phụ và trạng thái che. Kiểm cả Kanban mở, đóng và Bảng trước/sau khi che. Ước 6–10 dòng sản phẩm / 15–25 dòng test.

### GPR7-F3 — Trở về từ hồ sơ làm mất thẻ vừa tìm trên Kanban

ID: GPR7-F3  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/routes/customers/CustomersScreen.tsx:51,63,221,340,421`, `apps/desktop/src/shell/AppShell.tsx:198`, `docs/design/mockups/chuyen-dong.html:435`  
Tình trạng: CONFIRMED — `node out/F/run.mjs back` (AppData, giả lập hook, gọi `returnTo` và dựng lại CustomersScreen, không đo chuyển động).

Mô tả: Tìm một KH nằm sau sáu thẻ đầu, bấm thẻ vừa sáng rồi quay lại ngay. Mặc dù hồ sơ không đổi, ô tìm trống và thẻ lại bị ẩn. G3 yêu cầu màn trở về như lúc rời, có đúng thẻ đã bấm nếu dữ liệu và bộ lọc không đổi.

Tái hiện: Tạo Lan 1…9 ở N4. Gõ Lan 7, mở **thẻ** có `data-open`, không chọn gợi ý, quay lại bằng liên kết trong hồ sơ. Probe lấy href thật từ thẻ, mô phỏng rời màn và gọi đường về của shell. Kết quả `before Lan 7 true true` (đúng KH, có data-open), `back "" target present false count 6`. Chỉ kiểu xem và trạng thái bảng được giữ.

Cùng mẫu: `rg -n 'isReturning\(\)|\breturnTo\(\(\)' code -g '*.tsx'` cho AppShell và ba màn nhận trạng thái. RmPage giữ kỳ, nhóm mở/đóng và bảng. TeamScreen giữ team và bảng, RmSearch cũng khởi tạo lại chuỗi trống khi đi bằng dòng RM nhưng tìm RM không thay danh sách thành viên. Chỉ Kanban đã xác nhận mất thẻ do mất truy vấn.

Chặn phát hành: không, Low · C.  
Hướng sửa: Giữ truy vấn cùng trạng thái quay lại của màn nguồn khi mở thẻ/dòng, tính lại kết quả theo dữ liệu hiện hành, xóa khi vào mới hoặc thay bộ dữ liệu. Test mở KH ngoài sáu thẻ, quay lại kiểm ô tìm, thẻ và tiêu điểm. Ước 10–20 dòng sản phẩm / 20–30 dòng test.

### GPR7-F4 — Hộp đặt lịch báo sẽ vào Forecast cả khi lịch bị loại

ID: GPR7-F4  
Mức · trục: Low · C  
Vị trí: `apps/desktop/src/routes/appointments/AppointmentDialog.tsx:227`, `apps/desktop/src/i18n/vi.ts:1049`, `apps/desktop/src/i18n/en.ts:779`, `docs/design/mockups/forecast.html:401`, `docs/golden/forecast.md:13,19`  
Tình trạng: CONFIRMED — `node out/F/run.mjs booking` (handler thật của 6a, giả lập hook, mở AppData và đọc Forecast tháng sau từng lệnh).

Mô tả: Đặt lịch cho KH N4, nhập bù ngày đã qua hoặc đặt Chủ Nhật, ô tiền luôn nói “Số này vào Forecast của ngày hẹn. Để trống thì lịch nằm trong "Lịch thiếu case size".” Thực tế cả hai vế đều sai cho các lịch đó. Câu đúng với cảnh mẫu của G3 và NT-LH-38 nhưng áp dụng vô điều kiện trái với D-c, D-e. Số thực tính đúng.

Tái hiện: Hôm nay 15/09/2026. Mỗi ca dùng KH riêng, lần lượt gõ 45 tr và bỏ trống. N4 ngày 16, N3 ngày 20 (Chủ Nhật), N3 ngày 14 đều trả `carrying false missing false` cả hai lần. Đối chứng N3 ngày 16 trả `true false` rồi `false true`. Tám lần cùng một câu hướng dẫn (`Set(1)`).

Cùng mẫu: `rg -n 'Số này vào Forecast|Để trống thì lịch|appointmentForm.caseSizeHelp' code`. Một chỗ dùng chung cho 6a và 6h, cả hai bản dịch nói chắc chắn. Hộp dời 6e đã xét điều kiện qua `rescheduleForecast`. E2E appointments và kiểm thử MoneyField có câu mẫu, NT-LH-38 và mockup cũng có.

Chặn phát hành: không, Low · C.  
Hướng sửa: Dùng điều kiện nhận lịch của domain cho cả hai đường đặt lịch. Giữ câu mẫu cho lịch đủ điều kiện, báo lý do loại khi đã chọn KH và ngày, vẫn cho lưu. Test ngày cũ, Chủ Nhật, N4, ngày thường hai ngôn ngữ. Ước 12–24 dòng sản phẩm / 25–40 dòng test.

## 3. Kịch bản

- Tạo KH từ RM trống → Lưu → đọc bảng KH, 0 bản ghi. Đối chứng có callback được 1 bản ghi (F1).
- Hai KH N4 của cùng RM → bật/tắt che tên → so hai liên kết Kanban. Khi che, chỉ href khác nhau (F2).
- Tìm KH thứ bảy → mở thẻ → quay lại không sửa gì. Không còn thẻ trong danh sách hiển thị (F3).

Các ca dưới đây qua `node out/F/run.mjs chain`, ngày 15/09/2026. Cả ba lượt VND/vi, USD/en và EUR/en đều đạt. Đã chạy lại sau khi bổ sung bước đặt tiền tệ của giao diện như main.tsx vào probe (lần đầu thiếu bước này, giao diện giữ vi).

- KH N3 có một lịch cũ, hai lịch Dự kiến và HĐ đã phát hành → bàn giao khác team. Đúng 2 lịch chuyển, lịch quá ngày và HĐ giữ RM cũ, tìm không dấu thấy KH ngoài góc nhìn cũ.
- Ghi kết quả lịch cũ N3 → N2 kèm hẹn tiếp. RF của RM cũ, hẹn mới cho RM mới. Ngày gặp gần nhất tính buổi cũ, nhịp 8 tuần RM mới không lấy buổi của RM cũ.
- Hai lịch có case size → dời giữ số → dời tiếp đổi số sang tuần sau. Lần đầu giữ mốc nhập, lần sau số chuyển khỏi Forecast tuần này. Xóa rồi khôi phục lịch mới nhất, số tuần này quay về đúng lịch còn lại rồi về 0.
- HĐ phát hành tháng 8, hủy tháng 9 sau bàn giao. Team cũ giảm đúng FYP và 1 HĐ, RM mới không có doanh số đó. Thẻ KH còn 0 HĐ. Mở 8d qua năm mới giữ nguyên ngày hủy.
- Sửa FYP tăng một đơn vị nhỏ nhất đồng thời dời hủy về tháng 8. Dự báo chênh lệch tháng 9 đúng, số thuần tháng 9 về 0.
- Xóa HĐ đã hủy → xóa KH → khôi phục KH → khôi phục HĐ → bỏ hủy. Không khôi phục dây chuyền, số HĐ trên thẻ từ 0 về 1 sau bỏ hủy, tháng 8 RM cũ nhận đúng FYP mới.
- KPI tháng trước → gợi ý ở tháng này → lưu → đọc lại → xóa KPI tháng này. Lưu số cũ không đòi ghi lại, KPI tháng trước vẫn còn.
- Đặt lịch có số / bỏ trống theo ngày và nhóm KH, 8 trường hợp. Sáu lịch bị loại đúng nhưng hướng dẫn vẫn nói sẽ tính (F4).
- `node out/F/run.mjs kyc` — ghi nơi ở Huế → xác nhận lại → Hà Nội → Huế. Mã F1 trỏ F2, hết hiệu lực rồi trỏ F4. Bốn ghi chú tạo ba phiên bản, lần xác nhận lại không tạo phiên bản.
- Cùng probe, gặp chuyển N3 → N2 ngày 14/09 → gặp giữ nhóm ngày 15/09 → xóa buổi đầu. Hàm của hộp kết quả xác định đúng buổi giữ nhóm qua `outcomeLock`, lệnh trả `STAGE_KEPT_BY_MEETING`, lịch sử không đổi. Xóa từ buổi sau về trước trả N3 và giữ nguyên mục KYC. Khôi phục theo thứ tự thời gian trả N2, khóa và toàn bộ dòng thời gian như cũ.

## 4. Phạm vi đọc và giới hạn

Không bỏ qua file nào có dòng mới trong `common/files-F.txt`. Đã đọc các dòng thêm theo diff `5b1328a..406060ee` và đối chiếu lịch sử từng file với Phụ lục C, gồm `f1ed1f54` (#1411). Danh sách có 35 file sản phẩm (4.384 dòng thêm), 14 file test (2.247 dòng thêm). `git diff --shortstat` giới hạn theo đúng danh sách trả 48 file thay đổi và 6.631 dòng thêm. File còn lại là `DateSuggestion.test.tsx`, đã đọc cả 37 dòng dù không có thay đổi.

Với phần cũ, tập trung đọc hàm được gọi, hợp đồng dữ liệu, đường mở/đóng hộp và đường quay lại. Không đọc lại mọi dòng cũ không liên quan. Đối chiếu ba tài liệu phản hồi A/B/C, các cảnh mockup, golden và tiêu chí nghiệm thu liên quan. Các file AI nằm cùng thư mục nhưng thuộc gói C theo quy tắc chia gói không nằm trong số 49 file này.

## 5. Kiểm tra bổ sung và các trục chưa có phát hiện riêng

Chạy lại từ gốc bằng PowerShell, cả sáu lệnh thoát mã 0. Bốn probe đầu in kết quả thực tế để đối chiếu ở mục 2, hai probe cuối kiểm bằng `node:assert`.

```powershell
foreach ($p in 'create','cards','back','booking','chain','kyc') {
  node out/F/run.mjs $p
  if ($LASTEXITCODE -ne 0) { throw $p }
}
```

- **S** — Kiểm HTML thẻ khi che tên. Không thấy tên đầy đủ của hai KH mẫu trong nhãn đã che. F2 là lỗi phân biệt liên kết. Không kiểm quyền Tauri hay file nhập trong gói này.
- **G** — Kiểm đường từ mã dữ kiện cũ đến dữ kiện đang có hiệu lực khi xác nhận lại, thay giá trị và đổi về giá trị cũ. Không thấy trỏ nhầm ở các bước đã thử. Không gọi AI hay đánh giá bộ lọc đầu ra AI.
- **E** — Đã xét RM trống, trùng chữ viết tắt, danh sách vượt sáu thẻ, ngày đã qua, Chủ Nhật, qua năm, thay đổi một đơn vị tiền nhỏ nhất, xóa sai thứ tự và khôi phục. Các lỗi đã ghi theo trục tác động chính, không đếm lại.
- **P** — Không đo so sánh hai bản liền nhau, không kết luận về ngưỡng hiệu năng.
- **T** — E2E RM trống kiểm chọn sẵn RM rồi dừng trước bước ghi, đã gộp khoảng trống này vào F1. Không có phát hiện T độc lập.

Các probe dùng `openAppData` và sql.js trong bộ nhớ với ngày cố định, ghi qua lệnh ứng dụng. Phần giao diện dùng hook mô phỏng và kết xuất tĩnh khi cần. Không chạy trình duyệt, exe, bộ E2E hay toàn bộ unit test. Chưa xác minh bố cục, tiêu điểm thực, trình đọc màn hình và lưu qua lần khởi động lại.

## 6. Thống kê theo mức và trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Low | 0 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 3 |
| Tổng | 1 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 4 |

## 7. Kết phiên

Hoàn tất 2026-12-27 01:17:40 +07:00. HEAD giữ nguyên. Lệnh git -c safe.directory=* -C code status --short trả mã 0.

- Mạng / GitHub / web: không dùng, không mở máy chủ cục bộ.
- Ngoài dr7-gpt: chỉ dùng công cụ đã cài và đọc metadata qua Git. Không ghi bên ngoài. Chỉ ghi out/F.md và out/F/.
- git status --short cuối phiên: "" (stdout rỗng, 0 dòng).
