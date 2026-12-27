XONG — gói A lượt 7, 2026-12-26T17:18:59.6778903+07:00
## 1. Phạm vi

GPT độc lập · Gói A, lõi dữ liệu · lượt 7. HEAD `406060ee9cb264219a04444530c53a6ef6f37b00`, so với `5b1328a`. Đầu phiên 17:02:16 +07 ngày 26/12/2026, `git -c safe.directory=* -C code status --short` rỗng. Codex (GPT-6), PowerShell 7.6.11, Git, rg, Node 24.20.0.

## 2. Phát hiện

### GPR7-A1 · Mốc ghi trùng hoặc đảo thứ tự sau khi mở lại DB

ID: GPR7-A1  
Mức · trục: Low · D  
Vị trí: `packages/db/src/database.ts:144,254–257`, `packages/db/src/appointments.ts:335–336,467`, `packages/db/src/backup-validation.ts:351–352`, `packages/domain/src/forecast.ts:126`  
Tình trạng: CONFIRMED · `node out/A/clock.mjs` từ thư mục gốc, Node nạp mã gốc qua `out/A/lib.mjs`.  
Mô tả: Sau khi mở lại, `steadyClock` khởi tạo lại từ âm vô cùng. Nếu giờ máy quay về đúng mili giây từng rút lần chuyển nhóm, xóa lịch đã hủy khiến chính backup vừa xuất bị từ chối theo quy tắc 4. Đồng hồ lùi còn có thể làm dự báo lấy số cũ của cùng khách.  
Tái hiện: Tạo khách N3, hẹn 12/09, ghi đã gặp lên N2 rồi sửa thành hủy. Mở lại từ byte DB, giả lập giờ trùng thời điểm sửa, xóa mềm lịch, xuất rồi nhập ngay. Bộ kiểm tra ghép nhầm lần rút cũ với lần xóa lịch dù kết quả đã là hủy. Đối chứng cùng DB, chỉ tăng 1 ms. Ở ca độc lập, hẹn cùng khách ngày 16 với giá trị 100 và ngày 17 để trống, lùi giờ một tiếng, điền 200 cho ngày 17. Dự báo tuần ngày 15/09 lấy 200 nếu giữ phiên, lấy 100 nếu mở lại trước khi điền.

```text
edit 2026-09-15T05:01:00.000Z
delete 2026-09-15T05:01:00.000Z
import BACKUP_INVALID { rule: 4 }
delete 2026-09-15T05:01:00.001Z
import OK
reopen false 200 [ '2026-09-15T05:00:00.008Z', '2026-09-15T05:00:00.012Z' ]
reopen true 100 [ '2026-09-15T05:00:00.008Z', '2026-09-15T04:00:00.000Z' ]
```

Cùng mẫu: `rg -n 'steadyClock|ownInstant|stampDeleted\(|transitionWithdrawnAt\(|withdrawAppointmentTransition\(|withdrawalRule\(|byDeletion =|compareCarrying\(|function stampedSize' code -g '*.ts'`. Đội, nhân sự, khách và hợp đồng cũng đóng dấu xóa. Riêng lịch dùng dấu trùng để ghép lần rút khi kiểm tra và khôi phục. Dự báo so mốc ghi giá trị từ các đường tạo, dời và sửa lịch. Đã đối chiếu sổ #1145 (đọc làm đồng hồ tiến trong một phiên) và ca rút muộn hơn lần xóa. Hậu quả mới xảy ra giữa hai phiên khi trùng hoặc đảo mốc.  
Chặn phát hành: có, theo K48 với Low · D. Điều kiện hiếm, phải lùi giờ hoặc lặp đúng mốc. Chưa thấy mất dữ liệu gốc.  
Hướng sửa: Khi ghi, tránh tái sử dụng mốc rút trên cùng lịch và bảo đảm mốc nhập giá trị mới đứng sau mốc cũ của cùng khách kể cả sau mở lại. Giữ giờ lịch thực cho ngày nghiệp vụ và giữ kiểm tra quy tắc 4. Ước 30–50 dòng sản phẩm và 50–80 dòng test cho hai nhánh và các đối chứng.

### GPR7-A2 · Điểm nhấn Toàn bộ không tính được với danh sách đội rất lớn

ID: GPR7-A2  
Mức · trục: Low · E  
Vị trí: `packages/domain/src/highlights.ts:281,293`  
Tình trạng: CONFIRMED · `node out/A/large.mjs`  
Mô tả: Khi xếp đội dẫn đầu, `teamStanding` truyền mỗi doanh số thành một đối số của `Math.max`. Với 150.000 đội, DB nhập được nhưng hàm `highlights` cho góc Toàn bộ ném ngoại lệ trước khi trả danh sách.  
Tái hiện: Tạo đội, RM, khách và một hợp đồng đã phát hành, xuất JSON, thêm đội trống với tên và id riêng đến đủ 150.000, nhập qua `importBackup` rồi gọi hàm cho tháng 09/2026. Đối chứng bằng 1.000 đội đầu và bằng góc một đội trên cùng dữ liệu. Kết quả Node 24, ngưỡng cụ thể tùy máy chạy JavaScript.

```text
bytes 23929189 104857600
teams 150000
1000 all [ 'teamLead' ]
1000 team [ 'teamRank' ]
150000 all RangeError Maximum call stack size exceeded at teamStanding (highlights.ts:281:24)
150000 team [ 'teamRank' ]
```

Cùng mẫu: `rg -n 'Math\.(min|max)\(\.\.\.' code -g '*.ts' -g '*.tsx' -g '!*.test.*'` và tìm thêm JavaScript. Trong mã sản phẩm, hai chỗ khác là vị trí hộp bị che trong Toasts và cỡ chữ của các đoạn trong paper-workbook, chưa thấy lỗi ở đó. Chỉ phép tìm doanh số lớn nhất trải toàn bộ danh sách đội. `teamStanding` dùng trực tiếp ở brief-view và qua `highlights` ở Overview, BriefPages, report-workbook. Probe xác nhận lỗi ở hàm tính, chưa thử giao diện.  
Chặn phát hành: không, Low · E, quy mô giả lập rất hiếm.  
Hướng sửa: Duyệt lấy cực đại bằng vòng lặp hoặc `reduce`, giữ nguyên nhánh đồng hạng và điều kiện doanh số dương. Ước 2–4 dòng sản phẩm và 12–20 dòng test với nhiều đội trống và một đội có doanh số.

## 3. Kịch bản

- `node out/A/clock.mjs` · Đã gặp → hủy → mở lại → xóa → xuất → nhập. Trùng mốc bị từ chối, thêm 1 ms thành công (A1).
- Cùng probe · Hai lịch của một khách → lùi một giờ → nhập giá trị mới → tính tuần. Giữ phiên ra 200, mở lại ra 100 (A1).

- `node out/A/seed.mjs` · Tạo mẫu có Thùng rác, 1 đội × 2 RM × 10 khách, 5–6 ngày hẹn mỗi tuần, VND và USD, mốc 15 và 20/09, 28/02 và 31/12/2026, 29/02/2028. Xuất → nhập → xuất trùng từng bảng 10/10 lần, 0 lịch Chủ nhật trong 4.488 lịch.
- `node out/A/money.mjs` · Bảy tiền tệ, VND ở cả hai ngôn ngữ. Đọc lại đúng 16.240/16.240 chuỗi có hoặc không có ký hiệu, gồm sát trần KPI và giới hạn số nguyên an toàn. Cả 908 gợi ý sinh ra từ tập chuỗi thử đều đọc được.
- `node out/A/flow.mjs` · USD, bàn giao 2 lịch → ghi kết quả lịch cũ → hủy ngày 01/09 hợp đồng phát hành 31/08. Doanh số theo cent tháng 8, tháng 9 và năm lần lượt 4,501, −4,501 và 0. RM cũ giữ 1 RF và khoản hủy, RM mới nhận dự báo 10,000. Về đích 5,499 trên KPI 50,000. Tổng hai RM và các mốc báo cáo khớp phép tính trực tiếp.
- Cùng probe · KYC từ hồ sơ English → ghi mâu thuẫn bằng tiếng Việt → chọn dữ kiện RM bị chặn `KYC_FIELD_FROM_PROFILE` → chọn dữ kiện hồ sơ thành công. Sau nhập lại, Female còn hiệu lực, Nam đã bị thay.
- Cùng probe · Xóa lịch đã chuyển nhóm → xóa khách → không còn lịch hay hợp đồng hiển thị qua API → xuất nhập → khôi phục khách và lịch. Các số trên giữ nguyên. Xóa khách lần nữa → dọn sạch → xuất nhập, còn 0 khách, 0 lịch, 0 hợp đồng, 0 chuyển nhóm.
- `node out/A/check.mjs` · Hai cuộc gặp liên tiếp, lần đầu chuyển N2, lần sau giữ N2. Xóa lần đầu bị chặn `STAGE_KEPT_BY_MEETING`. Xóa theo thứ tự ngược rồi khôi phục lần giữ trước bị chặn `STAGE_NOT_ON_DAY`. Khôi phục đúng thứ tự về N2, backup nhập được.
- Cùng probe · Tám biến thể JSON sai bị từ chối (thiếu mốc giá trị, tháng và số tiền KPI sai, tên nhân sự trùng sau chuẩn hóa, giờ sai, nhóm sau gặp sai, có năm sinh thiếu dữ kiện, ngày chuyển nhóm lệch). Yêu cầu USD cho bản VND trả `BACKUP_CURRENCY_MISMATCH`. Bảng DB gốc giữ nguyên, so riêng các bảng vì mỗi lượt xuất đóng dấu mới.
- Cùng probe · Dữ liệu thuần của domain, 16 và 625 hợp đồng phát hành ở hai kỳ. Chênh tỷ lệ hủy +0,95 và −0,95 điểm phần trăm cho luật 1 và 7, ±0,94 đều không sinh câu.
- `node out/A/large.mjs` · Nhập thành công 150.000 đội, tệp 23.929.189 byte. Điểm nhấn Toàn bộ ném RangeError, góc một đội và bộ 1.000 đội cho kết quả (A2).
- `node out/A/legacy.mjs` · Dựng bản schema 13 theo cấu trúc cũ từ bản xuất có KYC, lịch và hợp đồng. Nhập lên 23 đúng VND, RE → RM, giữ liên kết ba bảng, giá trị 40.000 có mốc bằng updated_at. Xuất và nhập lần nữa khớp dữ liệu nghiệp vụ.
- Cùng probe · Mẫu VND và USD mỗi bộ 7 phân tích giả lập. Nhập bản gốc và bản discovery có phần web cùng ngôn ngữ đều thành công. Chỉ đổi ngôn ngữ phần web, cả hai bị từ chối theo quy tắc 12.

## 4. Phần chưa đọc kỹ

Trong 130 mục, đã rà phần thêm của 103 file, ưu tiên file nhiều dòng mới và đối chiếu PR một bên review với Phụ lục C của kế hoạch. Tính cả migration 0017 với một câu lệnh không có xuống dòng cuối. Với phần cũ, chỉ lần theo những chỗ liên quan đến hợp đồng đã đổi. 27 file sau không có dòng mới, chưa đọc kỹ toàn bộ.

- `packages/db` · `drizzle.config.ts` và các tệp SQL từ 0000 đến 0012 trong `migrations` (13 tệp). Tập trung vào đường nâng cấp từ schema 13, ràng buộc có liên quan và nhập lại dữ liệu.
- `packages/db/src` · `backup-engine.test.ts`, `counts.ts`, `ids.test.ts`, `ids.ts`, `sql-raw.d.ts`. Chỉ xét phần cần cho việc nạp SQL, định danh, đếm và backup.
- `packages/domain/src` · `customer-lifecycle.test.ts`, `customer-lifecycle.ts`, `evidence-level.test.ts`, `golden/kyc.fixture.test.ts`, `golden/kyc.fixture.ts`, `name-order.test.ts`, `pipeline-stage.test.ts`, `pipeline-stage.ts`. Tập trung vào giao điểm của vòng đời, quy tắc chuyển nhóm và KYC với lệnh mới.

## 5. Các trục đã xét và giới hạn

- D và E có kết quả ở mục 2. Ngoài hai ca này, các chuỗi ở mục 3 chưa cho thấy sai lệch nào khác.
- S · Thử tệp nhập đúng, sai từng trường và sai quan hệ, đối chiếu đơn vị tiền, phiên bản cũ, dữ liệu sau khôi phục và sau dọn sạch. Chưa thấy lỗi riêng về ranh giới tệp tại lớp DB.
- G · Đọc kiểm tra bản ghi AI, phiên bản prompt và ràng buộc KYC, dùng phân tích mẫu ở hai ngôn ngữ. Phạm vi gói A kết thúc ở dữ liệu lưu và nhập lại. Không gọi dịch vụ AI, không chạy eval.
- C · Đối chiếu ADR-0007, ADR-0018, phần liên quan của golden, thiết kế hủy hợp đồng, Forecast và Điểm nhấn với fixture, lệnh và phép tính. Chưa thấy sai khác riêng ở phân bổ RM, doanh số âm, mốc báo cáo, KPI, ngưỡng ±0,95.
- A · Kiểm tra tiếng Việt và English trong dữ liệu mẫu, giới tính KYC, định dạng và nhập tiền. Chưa thấy lỗi mới ở các ca này. Không kiểm trợ năng giao diện.
- T · Đọc các ca kiểm đồng hồ trong một phiên, đổi lịch, hủy, migration, dữ liệu lỗi và đối chiếu với probe độc lập. Hai trường hợp A1 và A2 chưa được các ca đã đọc phát hiện, đã tính theo trục chính.
- P · Không đo thời gian hai bản liền nhau, không kết luận hiệu năng. A2 là ngoại lệ khi tính toán.
- Các lệnh Node chạy riêng từ gốc qua `out/A/lib.mjs`, dùng mã gốc và sql.js, dữ liệu giả lập trong bộ nhớ. Không chèn SQL thủ công, không chạy cả bộ test, web hay exe. Các kết quả chỉ áp dụng cho API DB và domain. Lỗi nạp SQL, đầu vào ngày và tên hàm trong lúc dựng probe đã xử lý trong thư mục báo cáo. Lần ghi bằng apply_patch thất bại, đã ghi và kiểm lại bằng PowerShell.

## 6. Đếm theo trục chính

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 2 |
| Tổng | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 2 |

## 7. Kết thúc

Hoàn tất 2026-12-26T17:18:59.6778903+07:00. Trạng thái cuối phiên ghi ở dòng cuối, giữa hai dấu ngoặc kép.

Mạng / GitHub / web: không sử dụng, kể cả localhost.  
Ngoài dr7-gpt: chỉ dùng các công cụ cài sẵn và metadata Git của repo qua lệnh Git được phép, không ghi ra ngoài.  
git -c safe.directory=* -C code status --short: ""
