XONG — gói F lượt 7, 2026-12-27 00:09:47 +07:00

## 1. Thông tin phiên

- **Bên:** Neon (reviewer độc lập, chỉ đọc)
- **Gói:** F — Khách hàng, HĐ, lịch hẹn, Team (`apps/desktop/src/routes/{customers,appointments,team}/`, 49 file trong `common/files-F.txt`)
- **SHA:** `406060ee9cb264219a04444530c53a6ef6f37b00` (`406060ee`)
- **`git status --short` đầu phiên:** *(rỗng)*
- **Bắt đầu:** 2026-12-26 23:51:27 +07:00
- **Công cụ và model:** Antigravity, Gemini Neon (High)

## 2. Phát hiện

### NER7-F1

- **ID:** NER7-F1
- **Mức · trục:** Low · E (kèm C)
- **Vị trí:** `apps/desktop/src/routes/appointments/EditOutcomeDialog.tsx:103-107` (và `apps/desktop/src/routes/appointments/MetFields.tsx:66-86`)
- **Tình trạng:** CONFIRMED — chạy trực tiếp trên bản web cổng `4473` bằng script `C:\workspace\dr7-neon\neon\F\probe.mjs` (kịch bản `S4-EditOutcome-DisabledStageSelected`):
  ```text
  [FIND] S4-EditOutcome-DisabledStageSelected: After moving date 05/09->12/09 past 10/09 N4->ON_HOLD: N4 checked=true, disabled=true, stageRead=["Tạm hoãn\n→\nN4\nngày 12/09/2026\n· không tính RF — RF chỉ khi N4 / N3 lên N2 / N1"], saveAlerts=["Không chuyển được sang nhóm này. Nhóm mới phải khác nhóm hiện tại; KH đã đóng chỉ mở lại về N3."], errors=0
  ```
- **Mô tả:** Trong hộp "Sửa kết quả" (`6f`), khi người dùng đổi ngày của một cuộc gặp `Đã gặp` chưa bị khóa (giữ nhóm ở ngày cũ, vd. `05/09` giữ `N4`) sang một ngày sau một lần chuyển nhóm sang trạng thái đóng (`10/09: N4 → Tạm hoãn` hoặc `Mất cơ hội`), ô radio "Nhóm sau cuộc gặp" vẫn giữ chọn `N4` dù radio đó đã bị vô hiệu hóa (`disabled=true`), đồng thời dòng đọc trước bên dưới hiện phép chuyển trái luật ADR-0007 (`Tạm hoãn → N4 ngày 12/09/2026 · không tính RF`). Chỉ khi bấm Lưu, tầng DB mới chặn với lỗi `INVALID_STAGE_TRANSITION`.
- **Tái hiện:**
  1. Tạo KH mới ngày `01/09/2026` ở `N4`; đặt lịch hẹn ngày `05/09/2026` và ghi kết quả `Đã gặp`, giữ nhóm `N4`.
  2. Vào Hồ sơ KH, chuyển nhóm tay `N4 → Tạm hoãn` ngày `10/09/2026`.
  3. Vào Lịch hẹn, mở "Sửa kết quả" (`6f`) của cuộc hẹn `05/09/2026`, sửa Ngày hẹn thành `12/09/2026`.
  4. Kết quả thật: radio `N4` có `checked=true` và `disabled=true`; dòng đọc trước hiện `Tạm hoãn → N4 ngày 12/09/2026 · không tính RF`; bấm Lưu bị DB từ chối với hộp báo đỏ.
- **Cùng mẫu:** Đã kiểm mọi hộp đổi nhóm / kết quả (`OutcomeDialog.tsx`, `EditOutcomeDialog.tsx`, `CustomerDialogs.tsx` `ChangeStageDialog`). `OutcomeDialog` không cho sửa ngày hẹn nên `from` cố định; `ChangeStageDialog` mở với `to = null` và `from` cố định. Chỉ `EditOutcomeDialog.tsx` cho đổi ngày hẹn làm đổi `from` truyền vào `MetFields`.
- **Chặn phát hành:** không, vì mức Low ở trục E/C (cần điều kiện dời ngày cuộc gặp mở khóa vượt mốc đóng KH; tầng DB vẫn chặn nên không hỏng dữ liệu).
- **Hướng sửa:** Ở `EditOutcomeDialog.tsx`, khi `!locked && !holding`, kiểm tra `metDraft.stageAfter` có nằm trong các lựa chọn hợp lệ của `stageAfterChoices(from)` không (`stageAfter === from || allowedStages(from).includes(stageAfter)`); nếu không thì coi `draft.stageAfter` là `null` để không giữ radio đã vô hiệu hóa và không vẽ `StageRead` sai luật. Ước ~4 dòng sản phẩm / ~15 dòng test.

---

### NER7-F2

- **ID:** NER7-F2
- **Mức · trục:** Low · C
- **Vị trí:** `apps/desktop/src/routes/customers/CustomersScreen.tsx:300-325`
- **Tình trạng:** CONFIRMED — chạy trực tiếp trên bản web cổng `4473` bằng script `C:\workspace\dr7-neon\neon\F\probe.mjs` (kịch bản `S2-CustomersScreen-Table-Search`):
  ```text
  [FIND] S2-CustomersScreen-Table-Search: initialRows=100, query='Nguyễn': dropdownOpts=8, tableRows=100 (unfiltered!); query='zzzzzznotfound999': tableCount=0, noMatchNote=1 (errors=0)
  ```
- **Mô tả:** Trên màn Khách hàng ở chế độ **Bảng** (`view === 'table'`), ô "Tìm khách hàng" không lọc hay làm sáng các dòng trong bảng khi có kết quả (`lit.size > 0`): danh sách thả xuống chỉ hiện tối đa 8 gợi ý, còn bảng bên dưới vẫn hiện nguyên toàn bộ KH trong góc nhìn; ngược lại khi gõ chuỗi không khớp ai (`lit.size === 0`), cả bảng biến mất và hiện trạng thái trống `"Không có KH nào khớp ..."`.
- **Tái hiện:**
  1. Mở `#/customers`, chuyển công tắc sang **Bảng** (100 dòng đầu hiện trên bảng).
  2. Gõ `Nguyễn` vào ô `Tìm khách hàng`: danh sách thả xuống hiện 8 dòng, bảng bên dưới vẫn giữ nguyên toàn bộ 100 dòng đầu không lọc, không sáng.
  3. Gõ `zzzzzznotfound999`: cả bảng biến mất, thay bằng khung `"Không có KH nào khớp \"zzzzzznotfound999\""` kèm nút `Bỏ tìm`.
- **Cùng mẫu:** Đã kiểm `RmSearch.tsx` trên `TeamScreen.tsx` (chỉ là combobox nhảy thẳng sang trang RM, không thay thế bảng thành viên khi không khớp). `CustomerSearch.tsx` chỉ dùng ở `CustomersScreen.tsx`.
- **Chặn phát hành:** không, vì mức Low ở trục C (người dùng vẫn mở được tối đa 8 KH khớp từ danh sách thả xuống hoặc chuyển sang Kanban để thấy đủ thẻ sáng, không mất hay sai dữ liệu).
- **Hướng sửa:** Ở `CustomersScreen.tsx`, khi `view === 'table'` và có `lit`, truyền `rows` đã lọc theo `lit` (khớp nghĩa với việc `lit.size === 0` thay bảng bằng trạng thái không khớp và cho phép xem đủ khi có hơn 8 KH khớp), hoặc chỉ giữ hành vi lọc/không lọc nhất quán với chế độ Bảng. Ước ~6 dòng sản phẩm / ~15 dòng test.

---

### NER7-F3

- **ID:** NER7-F3
- **Mức · trục:** Low · A (kèm C)
- **Vị trí:** `apps/desktop/src/routes/team/TeamScreen.tsx:398` và `apps/desktop/src/i18n/en.ts:804`
- **Tình trạng:** CONFIRMED — chạy trực tiếp trên bản web cổng `4473` ở `/?demo=USD#/team` (English) bằng script `C:\workspace\dr7-neon\neon\F\probe.mjs` (kịch bản `S1-TeamScreen-EN-USD-brief`):
  ```text
  [FIND] S1-TeamScreen-EN-USD-brief: brief text: Total FYP | $102.96K | month 9, up to 15/09 | Policies | 14 | month 9, up to 15/09 | Weekly forecast | $127.25K | 15/09 – 19/09 (errors=0)
  ```
- **Mô tả:** Trên màn Team & nhân sự ở giao diện **English**, dòng mốc thời gian dưới hai số `Total FYP` và `Policies` của đầu team hiển thị **`month 9, up to 15/09`** (viết tháng bằng số `"month 9"` thay vì tên tháng tiếng Anh theo `docs/golden/so-va-tien-te.md` §7 Y10/Y13 và helper `monthWord` ở `apps/desktop/src/routes/date-text.ts:48`).
- **Tái hiện:**
  1. Mở `http://localhost:4473/?demo=USD#/team` (giao diện English, ngày neo `15/09/2026`).
  2. Đọc khối ba số đầu team dưới tên team: hai số đầu ghi `month 9, up to 15/09`.
- **Cùng mẫu:** Đã quét toàn bộ `apps/desktop/src/routes/` với mẫu `/\.month\b|monthWord|formatDayMonth|dayMonthText/`. Mọi chỗ ở Forecast (`ForecastScreen.tsx`, `ForecastDays.tsx`, `forecast-view.ts`), Lịch hẹn (`appointments-view.ts:511,523`), Tổng quan (`overview-view.ts:171,458`) đã dùng `monthWord` / `dayMonthText`. Còn 3 chỗ vẫn truyền số tháng thô vào chuỗi English:
  - `apps/desktop/src/routes/team/TeamScreen.tsx:398` + `en.ts:804` (`'team.brief.when': 'month {month}, up to {date}'`) — **sai, trong gói F**
  - `apps/desktop/src/routes/reports/reports-view.ts:236` + `en.ts:2003` (`'reports.mark.month': 'Month {month}'`) — **sai, cùng mẫu (ngoài gói F)**
  - `apps/desktop/src/routes/reports/forecast-workbook.ts:144` + `en.ts:258` (`'reports.excel.forecast.month': 'Month {month} · {range}'`) — **sai, cùng mẫu (ngoài gói F)**
- **Chặn phát hành:** không, vì mức Low ở trục A (chỉ sai cách viết tên tháng ở bản English, không ảnh hưởng dữ liệu hay con số).
- **Hướng sửa:** Dùng `monthWord(today, 'long')` (hoặc `'short'`) ở `TeamScreen.tsx:398` và sửa `en.ts:804` thành `'{month}, up to {date}'` (đồng thời áp cùng mẫu cho `reports-view.ts:236` và `forecast-workbook.ts:144` với `en.ts:2003,258`). Ước ~6 dòng sản phẩm / ~6 dòng test.

## 3. Kịch bản đã thử

- `Vitest gói F` (`node node_modules/vitest/vitest.mjs run apps/desktop/src/routes/team apps/desktop/src/routes/customers apps/desktop/src/routes/appointments`): 18 file test, 448/448 ca đạt (2.79 s).
- `S1-TeamScreen-EN-USD-brief` (`/?demo=USD#/team`, English): **Phát hiện NER7-F3** — đầu team hiện `month 9, up to 15/09` thay vì tên tháng tiếng Anh; không có lỗi console.
- `S2-CustomersScreen-Table-Search` (`/#/customers`, chế độ Bảng + ô Tìm KH): **Phát hiện NER7-F2** — gõ `Nguyễn` ra 8 gợi ý nhưng bảng giữ nguyên 100 dòng không lọc/không sáng; gõ `zzzzzznotfound999` ẩn cả bảng.
- `S3a-RmPage-ClosedHeader` (`/#/team` → trang RM → chuyển Đang mở / Đã đóng): đạt (5 số hiển thị đúng, bảng Đã đóng hiện đúng 6 KH; dòng meta giữ tổng KH đang mở đúng như mockup `search-rm-team.html:865`).
- `S3b-RmPage-RoleChange-Redirect` (Tạo RM mới 0 KH → tìm bằng `RmSearch` → mở trang RM trạng thái trống → Sửa nhân sự đổi vai trò `RM → IS`): đạt — tự chuyển gọn về `#/team`, không crash hay trắng màn hình.
- `S4-EditOutcome-DisabledStageSelected` (Tạo KH `N4` 01/09 → lịch `Đã gặp` giữ `N4` 05/09 → chuyển tay `N4 → Tạm hoãn` 10/09 → Sửa kết quả đổi ngày `05/09 → 12/09`): **Phát hiện NER7-F1** — radio `N4` bị vô hiệu hóa nhưng vẫn `checked=true` và dòng đọc trước hiện sai luật `Tạm hoãn → N4`; DB vẫn chặn khi bấm Lưu.
- `S5-Policy-EUR-Cancel-Undo` (`/?demo=EUR#/customers`, English + EUR: hướng dẫn EUR, gợi ý `1.500 → 1,500`, nộp HĐ €5,000 → Phát hành → Hủy HĐ → kiểm nhãn đỏ & gạch ngang FYP → Sửa → Bỏ hủy): đạt, khối ảnh hưởng chỉ số và trạng thái dòng khớp spec & golden B.
- `S6-NameMask-LeakCheck` (Bật che tên KH → đi qua Khách hàng, Hồ sơ KH, hộp Hợp đồng mới, Lịch hẹn): đạt — không lộ tên thật KH ở màn hay hộp thoại đã kiểm.
- `S7-Team-And-RmPage-Stats` (So khối ba số đầu team và 5 số trang RM ở ngày neo `15/09/2026`): đạt — định dạng tiền, số HĐ, tỷ lệ hủy/chốt, Forecast tuần và đếm lịch thiếu case size khớp công thức.
- `S8-Handover-And-Kyc-Conflict-Resolve` (Tạo KH → đặt lịch tương lai 20/09 100 tr → Sửa hồ sơ bàn giao sang RM khác → kiểm báo trước 1 lịch Dự kiến và kiểm trên Lịch hẹn lịch đã đổi sang RM mới → ghi 2 ghi chú KYC có `annualIncome` mâu thuẫn → Giải quyết mâu thuẫn): đạt.
- `S9-Team-KpiCap-DupName-DeleteRefused` (Tạo team với KPI `2,000 tỷ` vượt trần 1,000 tỷ → bị từ chối → lưu `500 tr` → thêm 2 RM trùng tên bỏ dấu/khoảng trắng trong cùng team → bị từ chối `PERSON_NAME_TAKEN` → xóa team còn RM → bị từ chối `TEAM_HAS_MEMBERS`): đạt.
- `S10-Policy-CrossMonth-Cancel-EditFyp` (Nộp 10/08 → Phát hành 15/08 100 tr → Hủy 10/09 khác tháng → Sửa FYP phát hành lên 150 tr → kiểm đủ 4 dòng ảnh hưởng chỉ số cho tháng 08 & 09 không trùng React key → thử dời ngày phát hành sau ngày hủy `12/09` → bị chặn `afterCancelled`): đạt.
- `S11-English-USD-VietnameseLeakSweep` (`/?demo=USD`, đi qua Khách hàng, Lịch hẹn, Team, trang RM, Hồ sơ KH quét chữ tiếng Việt có dấu còn sót): đạt — 0 dòng tiếng Việt sót, 0 lỗi console.
- `S12-RmPage-BackState` (Trang RM chuyển `Đã đóng` → mở Hồ sơ KH → bấm quay lại trang RM): đạt — giữ nguyên tab `Đã đóng` và trạng thái bảng.
- `S13-Reschedule-MultiAppt-Forecast-And-DeleteUndo` (KH `N2` có 2 lịch 16/09 100 tr và 18/09 200 tr nhập sau → Dời lịch 16/09 sang 17/09 giữ nguyên 100 tr không báo chuyển Forecast, đổi thành 150 tr thì báo chuyển `150 tr` sang 17/09 → lưu → Xóa lịch 17/09 → bấm Hoàn tác trên thông báo nổi): đạt.

## 4. File trong danh sách không đọc kỹ và vì sao

Đọc toàn bộ 31 file sản phẩm trong `common/files-F.txt` (mỗi dòng code mới và phần code cũ liên quan). Các file **test** dài không đọc từng dòng mà chỉ chạy toàn bộ qua Vitest và đọc có chọn lọc chỗ nghi ngờ (tập trung thời lượng cho code sản phẩm và chuỗi chạy thật):
- `appointments-view.test.ts` (1 009 dòng), `kyc-view.test.ts` (913), `policy-form.test.ts` (547), `team-view.test.ts` (546), `outcome-form.test.ts` (516), `customers-view.test.ts` (488), `rm-view.test.ts` (377): đã chạy xanh đủ 448 test; đọc kỹ các ca biên của `appointment-form.test.ts`, `customer-search.test.ts`, `rm-search.test.ts`, `RmPage.test.tsx`, `CustomersScreen.test.tsx`, `MetFields.test.ts`, `DateSuggestion.test.tsx`.

## 5. Trục đã xét mà không thấy gì, đã chạy gì

- **D (Dữ liệu):** Không thấy lỗi mất hay sai dữ liệu. Đã đọc toàn bộ luồng lưu/sửa/xóa/bỏ hủy HĐ (`PolicyDialogs.tsx`, `policy-form.ts`), bàn giao KH (`CustomerDialogs.tsx`), ghi/sửa/dời/xóa lịch hẹn (`AppointmentDialog.tsx`, `RescheduleDialog.tsx`, `OutcomeDialog.tsx`, `EditOutcomeDialog.tsx`, `DeleteAppointmentDialog.tsx`), ghi chú/mâu thuẫn KYC (`KycDialogs.tsx`, `kyc-view.ts`), tạo/sửa/xóa team & KPI tháng (`TeamDialogs.tsx`, `PersonDialogs.tsx`, `team-view.ts`, `rm-view.ts`) đối chiếu với `packages/db/{appointments,team}.ts`, golden B (`chi-so.md` §4) và golden D (`forecast.md`); chạy chuỗi thật S3b–S10, S13 trên bản web cổng `4473`.
- **S (An toàn ở ranh giới):** Không thấy lỗi an toàn. Không có `dangerouslySetInnerHTML`, không mở URL ngoài; tên/ghi chú KH đều đi qua `NameMask` (`CustomerName`, `CutName`, `TypedText`, `ReadDots`, `masked.name`/`masked.text`) đã kiểm ở S6; text không lưu được (`\0`, surrogate lẻ) bị tầng DB chặn (`INVALID_TEXT`). (Ghi chú nhỏ không nâng mức: `RescheduleDialog.tsx` không gọi `unstorableField` trước khi gọi DB như `OutcomeDialog.tsx`, nhưng DB vẫn chặn và hiện `FailureAlert`.)
- **G (Guardrail AI):** Ngoài phạm vi chính của gói F (code AI ở gói C); chỉ kiểm tích hợp ở `CustomerProfile.tsx` / `CustomerKyc.tsx` / `KycDialogs.tsx` (`ConfirmFactDialog`, `webOpen` khóa nút trích xuất, `factCodeTarget`) — không thấy lỗi.
- **P (Hiệu năng):** Không thấy hồi quy hiệu năng mới trong phạm vi gói F (`staffMetrics`, `customerIndex` + `useDeferredValue`, `appointmentsByCustomer`, `appointmentRows` dùng `Map` 1 lượt duyệt); số đo mốc trong `baseline.md` đều đạt ngưỡng.
- **T (Test xanh khi code sai):** Đã chạy toàn bộ 18 file test của gói F (448 ca đạt) và đọc các test thành phần (`RmPage.test.tsx`, `CustomersScreen.test.tsx`, `MetFields.test.ts`, `DateSuggestion.test.tsx`, `customer-search.test.ts`, `rm-search.test.ts`, `appointment-form.test.ts`) — không thấy test giả hay assertion rỗng.

## 6. Bảng đếm mức × trục

| Mức \ Trục | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 3 |
| **Tổng** | **0** | **0** | **0** | **1** | **1** | **0** | **1** | **0** | **3** |

*(Ghi chú phân bổ theo trục chính: `NER7-F1` tính vào E, `NER7-F2` tính vào C, `NER7-F3` tính vào A.)*

## 7. Kết phiên và tự khai

- **`git status --short` cuối phiên:** *(rỗng)*
- **Giờ xong:** 2026-12-27 00:09:47 +07:00

**Tự khai cuối phiên:**
- Mạng / GitHub / web đã dùng gì: Không dùng mạng ngoài, không mở GitHub, không tìm web, không gọi `gh` hay `git fetch/pull/clone`; chỉ chạy bản web cục bộ ở `http://localhost:4473` (Playwright chặn mọi request ngoài `localhost`/`127.0.0.1` và vô hiệu hóa `window.open`).
- Đọc hay ghi gì ngoài `dr7-neon`: Không đọc, liệt kê hay ghi bất kỳ file nào ngoài `C:\workspace\dr7-neon\` (chỉ chạy binary Node/Edge có sẵn của hệ thống và ghi `C:\workspace\dr7-neon\neon\F.md` cùng các script probe trong `C:\workspace\dr7-neon\neon\F\`).
- Nguyên văn `git status --short` cuối phiên: `` (rỗng)
