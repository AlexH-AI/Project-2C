XONG — gói B lượt 7, 2026-12-26T17:36:13.3981914+07:00

## 1. Phạm vi

GPT (Codex, GPT-6), gói B — File, Rust, thiết lập, Cài đặt, Thùng rác. Bắt đầu ngày 26/12/2026 lúc 17:19 (+07). HEAD theo `git -c safe.directory=* -C code show -s --format=%H HEAD` là `406060ee9cb264219a04444530c53a6ef6f37b00`. Lệnh `git -c safe.directory=* -C code status --short` đầu phiên trả về rỗng. Công cụ dùng gồm PowerShell, Git, rg và Node v24.20.0.

## 2. Phát hiện

### GPR7-B1 — Bản sao được hứa giữ lại biến mất ngay sau Thiết lập lại

- ID: GPR7-B1
- Mức · trục: Low · D. Phải có đủ 10 bản và dùng lại đúng nội dung bản cũ nhất.
- Vị trí: `apps/desktop/src-tauri/src/storage.rs:267–271`, `apps/desktop/src/data/app-data.ts:640,861`, `apps/desktop/src/main.tsx:154`. Đối chiếu ADR-0018 §7 và `docs/user-guide/09-cai-dat.md:115`.
- Tình trạng: PLAUSIBLE. Đã đọc luồng Rust từ find_copy tới prune_backups và lệnh tải lại của main. Probe chạy AppData thật, mô phỏng nhánh ghi thành công của Rust bằng Map, chưa chạy trên exe.
- Mô tả: Sau khi chép bản s1 trong 10 bản trở lại làm dữ liệu chính, người dùng chọn Thiết lập lại ngay. Dải nhắc chỉ tới s1. Vừa hoàn tất thiết lập thì bản máy tính tự mở lại, xóa chính s1 để lấy chỗ cho bản của dữ liệu mới. Khi đó không còn bản đã hứa để quay về.
- Tái hiện: `node out/B/cycle.mjs` từ gốc workspace. Tạo lần lượt 10 team, mở lại sau mỗi lần để có 10 bản, phục hồi s1, không sửa, thiết lập lại với dữ liệu trống và lưu được ngôn ngữ. Kết quả `restored teams 1 announced 1 latest 10`, sau finish còn 1…10, sau khi mở lại còn 2…11, `kept false teams 0`. Dùng lại bản giống hệt là đúng spec Phase 3 §5. Vấn đề xảy ra ở lần dọn kế tiếp do thứ tự bản đó vẫn cũ.
- Cùng mẫu: `rg -n 'copy_to_backups\(|find_copy\(|prune_backups\(|latest_backup\(|languageStored\(' code -g '*.ts*' -g '*.rs'`. Một đường đánh số dùng chung. Nạp lại, Nhập và Dọn cũng có thể mất bản dùng lại khi mở lần sau nếu file mới khác mọi bản. Thiết lập lại tự kích hoạt ngay. latest_backup vẫn trả s10 khi vừa khôi phục s1, nên đóng rồi mở lại chưa chắc tạo bản số lớn nhất của dữ liệu hiện tại.
- Chặn phát hành: có theo Low · D.
- Hướng sửa: Khi gặp bản trùng nhưng đứng sau bản khác về thứ tự mới nhất, đưa nội dung đó lên số kế bằng thao tác nguyên tử trước khi dọn, trả đúng tên mới. Nếu bản trùng đã mới nhất thì giữ nguyên. Kiểm tra lần mở kế tiếp và lỗi đổi tên. Ước 20–35 dòng sản phẩm, 45–65 dòng test.

### GPR7-B2 — Lưu thành công nhưng còn giờ và dung lượng của bộ dữ liệu cũ

- ID: GPR7-B2
- Mức · trục: Low · E.
- Vị trí: `apps/desktop/src/data/app-data.ts:667`, `apps/desktop/src/data/persist-queue.ts:157`, `apps/desktop/src/routes/SettingsDataFile.tsx:93–94`, `apps/desktop/src/shell/Sidebar.tsx:123`.
- Tình trạng: CONFIRMED qua AppData. `node out/B/cycle.mjs` → `clock moved back 11:00 208896 actual 10:58 180224`.
- Mô tả: Nếu đồng hồ máy lùi sau lần lưu trước và WebView từ chối lưu ngôn ngữ, Thiết lập lại mở bộ mới trong trang nhưng mục Lưu lần cuối và chân thanh bên vẫn dùng thông tin cũ. File mới đã ghi đủ.
- Tái hiện: Lưu lúc 11:00, đưa đồng hồ về 10:58, làm cho setItem báo lỗi, thiết lập lại với USD trống. Trạng thái lưu còn 208.896 byte của DB cũ thay vì 180.224 byte vừa ghi. T-647 yêu cầu giờ và cỡ của lần ghi mới khi mở trong trang. Test hiện giữ quy tắc bỏ dấu giờ nhỏ hơn, dù lần ghi thực tế diễn ra sau.
- Cùng mẫu: `rg -n 'recordSave\(|lastSave\.' code -g '*.ts*' -g '*.rs'`. Chỉ startOver gọi recordSave ngoài test. drain nhận lần ghi theo thứ tự hoàn tất. Hai chỗ hiển thị cùng đọc lastSave.
- Chặn phát hành: không, Low · E, chỉ sai hiển thị trong hai điều kiện hiếm cùng lúc.
- Hướng sửa: Dùng thứ tự ghi để nhận diện lần ghi cũ, hoặc ghi nhận trực tiếp lần đã chờ hàng đợi rảnh và khóa ghi. Thêm ca đồng hồ lùi, giữ kiểm tra bản đến muộn bằng thứ tự. Ước 5–12 dòng sản phẩm, 20–30 dòng test.

### GPR7-B3 — Nhập cả byte UTF-8 hỏng rồi lưu ký tự thay thế

- ID: GPR7-B3
- Mức · trục: Low · D. Cần file sai mã hóa ở phần văn bản mà phần còn lại vẫn là JSON hợp lệ.
- Vị trí: `apps/desktop/src/setup/SetupScreen.tsx:160`, `apps/desktop/src/routes/SettingsBackup.tsx:182`. Spec `docs/design/phase-3-du-lieu.md:216` quy định JSON UTF-8.
- Tình trạng: CONFIRMED qua File và AppData. `node out/B/bytes.mjs` → `{"strict":"ok","settings":"Sao Mai","setup":"Sao Mai","exportedAgain":false}`, sau khi làm hỏng một byte → `{"strict":"error","settings":"S�o Mai","setup":"S�o Mai","exportedAgain":true}`.
- Mô tả: Cả hai nơi chọn file đều dùng File.text(), tự thay chuỗi byte UTF-8 hỏng bằng U+FFFD trước khi kiểm bản sao. Người dùng xác nhận nhập xong mới thấy tên team sai, xuất lại cũng mang tên sai.
- Tái hiện: Xuất team Sao Mai qua AppData, thay một byte giữa tên bằng 0xFF trong bản thử. Dùng File.text() như hai hàm readFile, gọi readBackup → importBackup và checkBackup → finish. Hai nhánh nhận hết, dù bộ giải mã UTF-8 nghiêm ngặt từ chối.
- Cùng mẫu: `rg -n 'file\.text\(|FileReader|TextDecoder|readAsText|\.arrayBuffer\(' code -g '*.ts*' -g '*.mjs' -g '!*.test.*'`. Chỉ hai chỗ trên đọc file backup người dùng. demo-snapshot đọc nhị phân, e2e/support đọc bản xuất trong test.
- Chặn phát hành: có theo Low · D.
- Hướng sửa: Dùng chung hàm đọc sau kiểm tra cỡ file, giải mã bằng TextDecoder UTF-8 với fatal bật, chuyển lỗi giải mã thành BACKUP_INVALID. Giữ nguyên trường hợp người dùng thật sự gõ U+FFFD trong file hợp lệ. Ước 12–20 dòng sản phẩm, 30–45 dòng test.

### GPR7-B4 — Không phân biệt được hai team trùng cả tên và thời điểm xóa

- ID: GPR7-B4
- Mức · trục: Low · A.
- Vị trí: `apps/desktop/src/routes/trash-view.ts:318–321,378,424`, `apps/desktop/src/routes/SettingsTrash.tsx:173`.
- Tình trạng: CONFIRMED. `node out/B/trash.mjs` → `distinct IDs 2`, cả hai nút đều là “Khôi phục team Mây · xóa lúc 15/09/2026 11:23:45 (678 ms)”, hai hộp đều ghi “Team · xóa lúc 15/09/2026 11:23:45 (678 ms)”.
- Mô tả: Với hai team cùng tên trùng thời điểm xóa tới mili giây, cả dòng, tên truy cập của nút và hộp xác nhận đều hết thông tin để chọn đúng team. Khôi phục một team làm team còn lại bị chặn vì trùng tên.
- Tái hiện: Dùng AppData tạo rồi xóa team, mở lại sau khi đồng hồ lùi, tạo lại cùng tên và xóa đúng giờ lần trước. Xuất và nhập lại qua AppData, đọc listTrash, restoreLabel và restoreView. Cả hai đều được phép khôi phục. Sau lần đầu probe in `restored true blocked left TEAM_NAME_TAKEN`.
- Cùng mẫu: `rg -n 'apartDepth\(|namesApart\(|byDeletion\(|restoreLabel\(' code -g '*.ts*' -g '!*.test.*'`. byDeletion dùng độ sâu, bỏ số thứ tự mà hàm apart tính sau mức mili giây. Cùng đường cho team, nhân sự, lịch hẹn và HĐ. team-view dùng apartDepth với mã KH duy nhất. Các chỗ dùng namesApart trong NameMask, KycHistory, CustomerPolicies, customers-view và kyc-view có số cuối.
- Chặn phát hành: không, Low · A.
- Hướng sửa: Với các dòng còn trùng sau mức mili giây, thêm số phân biệt ổn định theo ID vào cùng thông tin dùng cho dòng, nút, hộp và lý do chặn. Ước 15–30 dòng sản phẩm, 30–50 dòng test.

## 3. Kịch bản đã thử

- `node out/B/trash.mjs` — trùng mốc xóa sau mở lại → xuất → nhập → khôi phục → dọn. Nhãn trùng (B4), sau dọn còn 0 dòng rác, 1 team đang dùng, backup xuất tiếp đọc được.

- `node out/B/bytes.mjs` — file đúng đi qua cả hai nhánh, file hỏng mã hóa cũng được chấp nhận, xem B3.

- `node out/B/cycle.mjs` — tạo 10 bản, khôi phục bản đầu, thiết lập trống, mở lại qua AppData với kho mô phỏng. Mất bản số 1 trong mô hình, xem B1.
- Cùng probe — lưu, lùi đồng hồ, đổi tiền tệ khi máy từ chối lưu ngôn ngữ. Giờ và cỡ cũ còn trong status, xem B2.
- Trong `code` chạy `node node_modules/vitest/vitest.mjs run apps/desktop/src/data/app-data.test.ts apps/desktop/src/data/persist-queue.test.ts apps/desktop/src/routes/trash-view.test.ts apps/desktop/src/setup/setup-view.test.ts --config ../out/B/vitest.config.mjs --no-cache -t "startOver|lastSave|backup.*currency|currency.*backup|file.*refuse|namesake|deletion|millisecond|purgeTrash|while.*replace|while.*sav|out of memory|exportFailed"` — 4 file đạt, 61 ca đạt, 253 ca ngoài bộ lọc, 46,87 giây. Các ca hiện có không phủ đủ điều kiện của B1–B4.
- `node out/B/flow.mjs` — thiết lập USD trống với lần lưu đầu báo đầy đĩa. Không có file, thử lại thành công.
- Cùng probe — xóa một lịch, giữ một lịch, bàn giao, khôi phục lịch đã xóa, ghi Đã gặp. Lịch còn chuyển sang RM mới, lịch khôi phục giữ RM cũ, KH tới N2, đúng Phase 3 §4 (K19 nói gọn, chỉ chuyển lịch Dự kiến chưa xóa).
- Cùng probe — nộp, phát hành, hủy, xóa riêng HĐ, xóa KH, xuất, nhập. Bị chặn CUSTOMER_NOT_FOUND cho đến khi khôi phục KH, vẫn phải khôi phục riêng HĐ. Hộp cho đúng $1,200.50 nộp và $1,000.00 phát hành, giữ ngày hủy 15/09/2026.
- Cùng probe — thiết lập lại EUR ghi lỗi → Quay về giữ USD và generation → backup dọn lỗi mở lại khóa ghi → ghi team lỗi → Nạp lại bị từ chối → thử lưu, mở lại đủ 2 team, 2 nhân sự, 1 KH, 2 lịch, 1 HĐ.
- Cùng probe — gọi Nạp lại, Nhập, flush liền nhau lúc 23:59:58, sang 00:00:02. Lệnh xen bị từ chối, neo 16/09/2026, mở lại đủ bộ vừa nhập. Toàn chuỗi tới đây ghi thành công 9 lần, backup 6 lần.
- Cùng probe — thiết lập lại VNĐ, đọc bản USD bị từ chối vì khác tiền tệ, dữ liệu vẫn trống.

## 4. Độ phủ danh sách file

Đã đối chiếu 38 file trong `common/files-B.txt` với mốc `5b1328a..406060ee`, xem lịch sử theo đường dẫn và so số PR với Phụ lục C để ưu tiên phần chỉ được một bên duyệt. Đã đọc phần thêm mới của 34 file có thay đổi. Bốn file không đổi đã đọc là `src-tauri/build.rs`, `src-tauri/src/main.rs`, `src/data/listeners.ts` và `src/data/listeners.test.ts` trong `apps/desktop`. Không bỏ trọn file nào.

Các phần cũ chỉ đọc chọn lọc trong `apps/desktop` gồm

- `src-tauri/src/ai.rs` — tập trung chỗ chọn kho khóa theo nền tảng và nơi gọi. Không duyệt lại toàn bộ giao tiếp với nhà cung cấp AI.
- `src-tauri/src/storage.rs` — lần theo mở, khóa, ghi, sao lưu và dọn. Không soát lại từng ca kiểm thử Rust cũ độc lập với thay đổi.
- `src/data/app-data.test.ts`, `src/data/persist-queue.test.ts`, `src/data/tauri-contract.test.ts`, `src/routes/trash-view.test.ts` — đối chiếu các ca cũ liên quan đến hợp đồng thay đổi, bỏ qua các ca cũ không đi qua luồng đang xét.
- Với mã cũ của các màn và lớp dữ liệu, chỉ lần theo đường gọi và các điều kiện có thể bị thay đổi mới phá vỡ, gồm xác nhận, khóa ghi, đổi bộ dữ liệu và nhãn khôi phục.

## 5. Các trục chưa có phát hiện riêng

- **S** — đọc giới hạn file, đường nhận dữ liệu, hợp đồng TypeScript ↔ Rust, quyền Tauri, cấu hình theo nền tảng và ranh giới kho khóa. Probe file hỏng xác nhận sai nội dung ở B3, tính một lần ở D. Chưa kiểm chứng trên hệ điều hành đích bằng bản cài.
- **G** — xét trong phạm vi gói B ở chỗ thay phiên dữ liệu, trạng thái bận và ranh giới lưu khóa. Không gọi AI thật, không đánh giá chất lượng nội dung AI.
- **C** — đối chiếu thiết lập, đổi tiền tệ, nhãn, khôi phục, bàn giao và ghi kết quả với ADR, spec và các quyết định đã ghi. Với TR-11 dùng quyết định đã cập nhật ở K27. Các ca khôi phục lịch và HĐ ở mục 3 cho đúng kết quả.
- **P** — không có cặp đo hai bản liền nhau trên cùng máy. Thời gian Vitest ở mục 3 chỉ là thời gian chạy test, không dùng để kết luận về ngưỡng hiệu năng.
- **T** — so các ca trong diff với 61 test chọn lọc và bốn probe. Điều kiện còn thiếu ghi chung với B1–B4, không tách thành phát hiện thứ hai cho cùng hậu quả.

Kiểm tra hành vi qua lớp dữ liệu và hàm tạo nội dung hiển thị. Không chạy trình duyệt, exe, kiểm thử Rust hoặc bản macOS. B1 cần xác minh lại trên kho file thật, B4 xác nhận chuỗi nhãn chứ chưa thử bằng trình đọc màn hình.

## 6. Số phát hiện theo mức và trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 2 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 4 |
| Tổng | 2 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 4 |

Gồm 3 CONFIRMED và 1 PLAUSIBLE.
 
## 7. Cuối phiên

Hoàn tất lúc 2026-12-26T17:36:13.3981914+07:00. Lệnh git -c safe.directory=* -C code status --short trả mã 0, không in dòng nào.

Mạng / GitHub / web — Không dùng mạng, GitHub, máy chủ web hay dịch vụ AI.  
Ngoài dr7-gpt — Dùng công cụ cài sẵn và để Git đọc metadata của repo theo chỉ dẫn. Không chủ động mở dữ liệu khác hay ghi file ngoài gốc.  
Nguyên văn git status --short cuối phiên (đầu ra rỗng)
~~~
~~~
