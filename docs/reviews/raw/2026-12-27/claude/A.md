XONG — gói A lượt 7, 18:33 26/12/2026

## 1. Phiên

- Bên: Claude (CLR7) · gói A (Lõi dữ liệu: `packages/domain`, `packages/db`).
- SHA: `406060ee9cb264219a04444530c53a6ef6f37b00` (detached, worktree `C:\workspace\Project-2C-review`). `git status --short` đầu phiên: rỗng.
- Bắt đầu 16:56, 26/12/2026. Claude Code (app desktop), model Opus 5.6. Không subagent, không Workflow.
- Công cụ: Vitest, Playwright (Edge) và TypeScript có sẵn trong repo, chạy với cấu hình đặt ở `C:\workspace\dr7\claude\A\` (`probe\`, `mut\`). Đột biến áp lúc Vite nạp file, không ghi vào repo. Bản web để dò: cổng 4273, đã tắt.

## 2. Phát hiện

Không có Critical, High, Medium. Ba phát hiện Low.

ID: CLR7-A1
Mức · trục: Low · E (chạm D: một backup tốt bị gọi là hỏng)
Vị trí: packages/db/src/backup.ts:177 (`fromFile`); người dùng thấy ở apps/desktop/src/routes/SettingsBackup.tsx:186
Tình trạng: CONFIRMED (đã chạy ở tầng `@p2c/db` và trên bản web)
Mô tả: Nhập một file backup tốt mà hết bộ nhớ lúc nạp, nâng schema hay kiểm luật thì hộp 10b báo "File hỏng hoặc không phải backup Heritas L-CRM". `fromFile` đổi mọi lỗi không phải `DbError`, kể cả `RangeError: Array buffer allocation failed`, thành `BACKUP_INVALID`. Trái chú thích của chính hàm ("its failures reach the UI as they are") và của màn ("Only the file's own faults are refused (10b); a failing engine or read is not the file's"). Dữ liệu đang mở không đổi, nhưng người dùng có lý do để bỏ một backup còn tốt. Điều kiện hiếm: hết bộ nhớ, dễ gặp nhất với file gần trần 100 MB.
Tái hiện:
- `probe/importmem.test.ts`: backup demo 10.4 MB, một lần nhập có 29 lần cấp mảng ≥ 64 KB. Từ chối từ lần thứ k trở đi: k = 0, 1, 2, 27, 28 ra `RangeError` (đúng); 24 / 29 lần còn lại ra `DbError BACKUP_INVALID` không `rule`. Nhập lại chính file đó khi đủ bộ nhớ: được.
- `probe/web-import.mjs` (bản web 4273, Edge, xuất từ app rồi nhập lại 10.7 MB): từ chối từ lần cấp thứ 1 → "Chưa nhập được backup. Dữ liệu hiện tại không bị đổi." (đúng); từ lần thứ 9 và thứ 21 → "File hỏng hoặc không phải backup Heritas L-CRM"; đủ bộ nhớ → hộp "Thay toàn bộ dữ liệu?" với đủ 1,200 KH. Ảnh: `probe/web-import.png`.
Cùng mẫu: `rg -n "instanceof DbError" packages apps/desktop/src` và `rg -n "catch( \(\w+\))? \{" packages/db/src packages/domain/src -A3` (bỏ test). Chỗ đổi mọi lỗi thành một kết luận về dữ liệu: `backup.ts:177` (sai, mục này); `backup.ts:185` (chỉ bọc `JSON.parse`; ca hết bộ nhớ ở đây chưa thử); `database.ts:236` `integrityCheck` (mọi lỗi = file hỏng; đã thử `probe/integrity.test.ts` với file 9.5 MB, từ chối cả `Memory.grow` lẫn mảng ≥ 16 KB: vẫn trả `[]`, nên không sai); `customers.ts:340`, `kyc.ts:449`, `:468`, `common.ts:121`, `backup-validation.ts:158`, `:177`, `:190`, `:196`, `:311`, `:627` chỉ bọc hàm thuần, đúng. Bước Dữ liệu của thiết lập ban đầu (`setup-view.ts:218`) đọc cùng mã nên cùng sai.
Chặn phát hành: không, vì Low ở trục E; phiên tổng hợp xếp trục D thì có.
Hướng sửa: trong `fromFile` cho đi qua lỗi của máy (`RangeError` cấp mảng, "out of memory" của SQLite), chỉ đổi lỗi ràng buộc / migration thành `invalid()`; hai màn đã có sẵn câu cho lỗi không phải `DbError`. ≈ 5 dòng sản phẩm / ≈ 25 dòng test (từ chối cấp mảng ở `load`, `migrate`, bước kiểm; như ca của T-681).

ID: CLR7-A2
Mức · trục: Low · T
Vị trí: packages/domain/src/highlights.ts:334, :335, :297 (test: packages/domain/src/highlights.test.ts)
Tình trạng: CONFIRMED (đột biến trong bộ nhớ, test vẫn xanh)
Mô tả: Code đúng, nhưng không test nào giữ hai điều của "Điểm nhấn". (a) Xem kỳ đã qua thì chỉ đếm trong kỳ: không ca nào xem kỳ đã qua mà kỳ sau đã có HĐ, việc xảy ra mỗi khi xem lại tháng trước. (b) "% doanh số toàn bộ" bị bỏ khi Doanh số toàn bộ ≤ 0 mà team đầu > 0.
Tái hiện:
- Đổi `:335` thành luôn `customPeriod(period.start, today)`: mọi test `packages/domain`, và test overview / brief / highlight của app, vẫn xanh. `probe/over.test.ts` (tháng 10: Team A 120 tr, KPI 200 tr; tháng 11: Team B 900 tr; xem Tháng 10 vào 10/11): code ra 120 tr, 60 %, Team A dẫn đầu; bản đột biến ra 1,020 tr, 510 %, Team B dẫn đầu.
- `:334` đổi `> 0` thành `> 1` (ngày ngay sau kỳ): xanh.
- `:297` đổi `&&` thành `||`: xanh; `probe/share.test.ts` (Team A +100 tr, Team B −100 tr): `share` = Infinity, `formatPercentage` ném `RangeError`.
Cùng mẫu: `rg -n "customPeriod\([^)]*start, *today\)|start, today\)"` và `rg -n "compareDates\((today, *[a-z.]*end|[a-z.]*end, *today)\)"` trên `packages`, `apps/desktop/src` (bỏ test), rồi đột biến 13 chỗ của dòng mới: chỉ còn sống `apps/desktop/src/routes/reports/brief-view.ts:325` và `:353` (`>` thành `>=`: ngày cuối kỳ; cũng Low · T, thuộc gói H). `overview-view.ts:219`, `:225`, `:257`, `brief-view.ts:101`, `:218`, `cumulative-view.ts:122`, `:123`, `compare.ts:37`: có test giữ (`overview-view.ts:219` là dòng cũ, đột biến tay hai cách, cả hai bị bắt).
Chặn phát hành: không, vì Low ở trục T.
Hướng sửa: ba ca ở `highlights.test.ts` (kỳ đã qua có HĐ của kỳ sau; hôm nay = ngày cuối kỳ + 1; toàn bộ ≤ 0), hai ca ngày cuối kỳ ở `brief-view.test.ts`. 0 dòng sản phẩm / ≈ 40 dòng test.

ID: CLR7-A3
Mức · trục: Low · T
Vị trí: packages/db/src/trash.ts:138, packages/db/src/appointments.ts:431, packages/db/src/customers.ts:333, packages/db/src/backup-validation.ts:245
Tình trạng: CONFIRMED (đột biến trong bộ nhớ, test vẫn xanh; code ở head đúng)
Mô tả: Bốn chỗ của code mới hay vừa đổi mà không test nào của `packages/db` giữ. (a) `trash.ts:138`: KH đã xóa mà RM cũ nay là IS / BD / BDM (không còn team); bỏ nhánh `teamId === null` thì `listTrash` đọc một team không có, cả màn Thùng rác sẽ lỗi. (b) `appointments.ts:431`: ghi kết quả mà không truyền `note` thì giữ ghi chú cũ; đổi thành luôn ghi rỗng vẫn xanh (hai hộp của app hôm nay luôn gửi `note`, nên người dùng không gặp). (c) `customers.ts:333`: `afterToday` khi cuộc gặp đúng hôm nay; đổi `>` thành `>=` vẫn xanh, câu lỗi khi đó nói sai là cuộc gặp ở sau hôm nay. (d) `backup-validation.ts:245` (luật 16): bỏ `appointment_id` khỏi khóa so thì vẫn xanh, dù khi đó file có hai cuộc hẹn khác nhau cùng mốc rút, được phép theo spec, bị từ chối.
Tái hiện: `mut/gen.mjs` + `mut/run.mjs`: 204 đột biến ở `appointments`, `team`, `policies`, `purge`, `customers`, `kyc`, `common`, `trash`, `person-references`, chạy 13 file test nhanh của `packages/db`: 7 sống, trong đó 4 tương đương (`kyc.ts:176`, `:178`, `:271`, `policies.ts:112`) và ba chỗ (a), (b), (c); ba chỗ này còn sống cả khi chạy thêm `restore-roundtrip`, `app-data.test` và test trash / appointments / outcome / customers của app. (d): mẫu 50 trong 149 đột biến của `backup-validation.ts`, `backup.ts` với `backup-invariants.test.ts` + `backup.test.ts`: 4 sống, 3 chỗ kia tương đương hay chỉ là biên một byte (`backup-validation.ts:244`, `backup.ts:101`, `:135`). Trạng thái (a) có trong `probe/fuzz.test.ts` và `listTrash` chạy đúng.
Cùng mẫu: chính lượt đột biến trên, mọi dòng mới của chín file đó, và một phần ba của hai file nhập backup (99 đột biến còn lại chưa chạy, vì `backup-invariants.test.ts` chạy lâu). `settings.ts`, `ai-analyses.ts`: 9 / 9 bị bắt.
Chặn phát hành: không, vì Low ở trục T.
Hướng sửa: bốn ca test. 0 dòng sản phẩm / ≈ 40 dòng test.

## 3. Kịch bản đã thử

- Bàn thử: `C:\workspace\dr7\claude\A\probe\` (vitest của repo chạy với cấu hình ngoài repo, alias tới `packages/*/src`).
- `golden-md.test.ts`: đọc thẳng bảng của `docs/golden/so-va-tien-te.md`, chạy `formatMoney*`, `formatNumber`, `formatPercentage`, `formatBytes`, `parseMoney`: 192 ca (F, C, D, N, I, X, M), 0 lệch.
- `golden-fc.test.ts`: đọc thẳng bảng của `docs/golden/chi-so.md` (G01–G41, ba đường tính `periodMetrics`, `periodMetricsByScope`, `periodMetricsByMark`) và `forecast.md` (F01–F41): 82 dòng, 0 lệch.
- `fuzz.test.ts`: 250 hạt × 600 lệnh ngẫu nhiên qua API `@p2c/db` (đủ lệnh team, nhân sự, KH, KYC, lịch, HĐ, KPI, AI Mock, Dọn sạch; VND / USD / EUR; vi / en). Cứ 40 lệnh: xuất → nhập phải nhận và mọi bảng giống hệt; `integrity_check`; nhóm KH = ảnh chụp; Σ team = toàn bộ (chỉ số, Forecast); Forecast = phép tính thứ ba viết thẳng theo golden D; `listOpenAppointments`; Thùng rác nói đúng việc khôi phục; `previewPurge` / `previewHandover` / `previewCustomerProfile` khớp lệnh thật; lệnh bị từ chối không đổi dữ liệu. 250 / 250 đạt.
- `fuzzback.test.ts`: như trên, thêm đồng hồ máy lùi 1–40 giờ (xác suất 1 % mỗi lệnh), nhập bằng đồng hồ muộn nhất: 60 / 60 đạt. Nhập bằng đồng hồ đã lùi thì bị luật 10 từ chối, đúng spec Phase 3 §6 luật 10 (T-398).
- `seed.test.ts`: `seedDemoData` ở 11 cặp ngày neo × tiền tệ (cuối tháng, đầu năm, Chủ Nhật, 29/02, Thứ Hai; VND, USD, EUR): không lịch Chủ Nhật, không lịch Đã lên lịch trong quá khứ, HĐ hủy 4,9–5,1 %, không mốc case size nào sau giờ mở app, không trùng tên nhân sự, xuất → nhập giống hệt.
- `money.test.ts`: 400 000 chuỗi gõ kiểu cũ và mới: 82 772 chuỗi cả `parseVnd` cũ (`5b1328a`) và `parseMoney` cùng đọc được, 0 lần ra số khác; mọi gợi ý đều đọc được và không lệch cách đọc cũ; 200 000 số × 7 tiền tệ: chữ app viết ra (đủ, gọn) đọc lại đúng.
- `fuzzmem.test.ts`: chuỗi lệnh ngẫu nhiên, 25 % lệnh chạy khi mọi mảng ≥ 16 KB từ lần cấp thứ k bị từ chối: 40 hạt × 400 lệnh (476 lệnh báo hết bộ nhớ, 691 lần lưu hỏng): lệnh báo lỗi thì dữ liệu y nguyên, file đã đưa cho `persist` luôn bằng dữ liệu đang mở, lệnh kế chạy được, xuất → nhập được.
- `oldrun/make.test.ts` + `old.test.ts`: dựng dữ liệu bằng chính code `5b1328a` (schema 13, có Thùng rác), mở file và nhập backup đó bằng code hiện tại (schema 23): `integrity_check` sạch, chỉ số tháng 10/2026 giống hệt, 3 120 case size đều có mốc, tiền tệ VND, xuất lại rồi nhập được, Dọn sạch và đặt KPI chạy được.
- `ids.test.ts`: mã dòng của 5 golden (tiền, chỉ số, Forecast, lịch hẹn, KH theo nhóm) khớp fixture; fixture chỉ số có thêm `ap-21`…`ap-25`, năm cuộc gặp mà golden ghi ở cột của bảng KH: đúng.
- `fuzzmem.test.ts`, lần hai với Dọn sạch dày hơn: 30 hạt × 400 lệnh, 33 lần Dọn sạch hết bộ nhớ, dữ liệu y nguyên cả 33: đạt.
- `importmem.test.ts`, `web-import.mjs`: nhập backup khi hết bộ nhớ → CLR7-A1.
- `integrity.test.ts`: `integrity_check` file 9.5 MB khi không cấp thêm được bộ nhớ: vẫn báo file lành, đúng.
- `over.test.ts`, `share.test.ts`: "Điểm nhấn" của kỳ đã qua và khi Doanh số toàn bộ ≤ 0: code đúng, test hở → CLR7-A2.
- Đột biến `packages/domain`: 984 đột biến ở dòng mới của 17 file, 57 sống; đọc cả 57: các chỗ có nghĩa ở CLR7-A2, một chỗ nhỏ nữa là `forecast.ts:161` (hai lịch bằng nhau cả bốn bậc so, lấy lịch đứng sau: không test), 19 chỗ ở `model.ts` là danh sách hằng mà `packages/domain` không tự kiểm, còn lại tương đương hay lệch một đơn vị nhỏ nhất.
- Đột biến `packages/db`: xem CLR7-A3. `database.ts` không đột biến: phần đó đã có mục trong sổ (`known.md`), và `fuzzmem` đã thử hành vi.

## 4. File không đọc kỹ

- Các file `*.test.ts`: không đọc từng dòng; đọc `highlights.test.ts` (phần lớn), `restore-roundtrip.test.ts`, `test-support.ts`, phần còn lại soát bằng đột biến.
- `packages/domain/src/golden/*.fixture.ts`: không đọc từng dòng; so mã dòng với golden và chạy thẳng golden qua code. Riêng `kyc.fixture.ts`, `appointments.fixture.ts`, `stage-snapshot.fixture.ts` không so từng số (code cũ).
- `packages/db/migrations/0000`–`0010`, `drizzle.config.ts`, `sql-raw.d.ts`: code cũ, không đọc; migration đã chạy thật từ schema 13 tới 23 trên dữ liệu cũ, và từ 0 ở mọi probe.
- `packages/domain/src/index.ts`: chỉ là danh sách export, chỉ lướt.

## 5. Trục đã xét, không thấy lỗi khác

- **D:** 250 chuỗi × 600 lệnh (thêm 60 chuỗi có đồng hồ lùi, 70 chuỗi thiếu bộ nhớ), xuất → nhập, dữ liệu của lượt 6, Dọn sạch, khôi phục, KPI, case size, hủy / bỏ hủy HĐ: không mất, không sai.
- **S:** luật nhập backup đọc đối chiếu với spec Phase 3 §6 từng gạch; SQL chỉ ghép tên bảng / cột của schema và ngày của đồng hồ. Không thấy lỗi. File dựng tay cỡ lớn để làm chậm app chưa thử.
- **G:** gói này chỉ có chỗ lưu và nhập phân tích AI (`ai-analyses.ts`); chưa xét sâu hơn, thuộc gói C.
- **C:** 41 dòng G, 41 dòng F, 192 ca tiền của golden đọc thẳng từ file tài liệu đều khớp; bảng luật "Điểm nhấn", ADR-0007 và ADR-0018 đối chiếu bằng đọc.
- **E:** cuối tháng, Chủ Nhật, đầu năm, 29/02, đồng hồ lùi, tên trùng, số ở trần và quá trần, hết bộ nhớ: chỉ CLR7-A1.
- **P:** không đo; không thấy vòng lặp mới nào đáng ngờ khi đọc.
- **A:** chỉ xem chữ KYC tiếng Anh của `kyc-catalog.ts` với bảng thuật ngữ `CONTEXT.md`: khớp.
- **T:** CLR7-A2, CLR7-A3.
- Dòng K: không thấy dòng nào lệch spec ở phần của gói A.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 2 | 3 |

## 7. Kết thúc

- `git status --short` cuối phiên: rỗng; HEAD vẫn `406060ee`. Server 4273 đã tắt, không còn tiến trình nào của phiên.
- Giờ xong: 18:33, 26/12/2026.
