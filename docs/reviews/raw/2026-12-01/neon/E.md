XONG — neon gói E lượt 6, 2026-12-01 08:57 +07:00

# Deep Review Phase 1–6 — Lượt 6 (chạy lại) — Gói E (`Lịch hẹn, chỉ số, quản lý`)

## 1. Thông tin phiên

- **Bên review:** `neon` (mã phát hiện `NER6-E*`)
- **Gói:** `E` — Lịch hẹn, chỉ số (Tổng quan, Báo cáo, Excel), hợp đồng, Cài đặt (Dữ liệu, Backup, Thùng rác)
- **SHA mục tiêu:** `5b1328ae236aa62981dbf43066ff544a9e832c8c` (`5b1328a`, detached HEAD, `git status --short` sạch)
- **Diff sau lượt 5 (`37a80b6..5b1328a`) trong gói E:** 14 file thay đổi (+608 / −90 dòng)
- **Môi trường:** Windows, Node `v24.20.0`, Vitest `5.0.1`, Playwright (Microsoft Edge cục bộ, chặn toàn bộ mạng ngoài `localhost`/`127.0.0.1` và stub `window.open`); không có exe trong `common\exe\` nên đo hiệu năng trên Node với `common\load\load-2026-10-12-seed6.p2cbackup` và kiểm UI trên bản build web cục bộ.
- **Thời gian bắt đầu:** `2026-12-01 08:13 +07:00`

*(Bỏ qua mục 2 — bảng R1/R2 theo đúng quy ước `common\prompt-neon.md`: mọi dòng R1/R2 trong `common\known.md` được coi là `KNOWN`, chỉ báo khi bản sửa hỏng/thiếu/tái diễn.)*

---

## 3. Phạm vi đã đọc

### 3.1. Toàn bộ 52/52 file trong `common\files-E.txt` (đọc đủ 100%)

- **Sản phẩm (38 file):**
  - `apps/desktop/src/routes/ConfirmWordDialog.tsx`
  - `apps/desktop/src/routes/FilterBar.tsx`
  - `apps/desktop/src/routes/Overview.tsx`
  - `apps/desktop/src/routes/RestoreDialog.tsx`
  - `apps/desktop/src/routes/Settings.tsx`
  - `apps/desktop/src/routes/SettingsBackup.tsx`
  - `apps/desktop/src/routes/SettingsDataFile.tsx`
  - `apps/desktop/src/routes/SettingsTrash.tsx`
  - `apps/desktop/src/routes/applied-filter.ts`
  - `apps/desktop/src/routes/period-labels.ts`
  - `apps/desktop/src/routes/trash-view.ts`
  - `apps/desktop/src/routes/appointments/AppointmentDialog.tsx`
  - `apps/desktop/src/routes/appointments/AppointmentsScreen.tsx`
  - `apps/desktop/src/routes/appointments/DeleteAppointmentDialog.tsx`
  - `apps/desktop/src/routes/appointments/EditOutcomeDialog.tsx`
  - `apps/desktop/src/routes/appointments/MetFields.tsx`
  - `apps/desktop/src/routes/appointments/OutcomeDialog.tsx`
  - `apps/desktop/src/routes/appointments/RescheduleDialog.tsx`
  - `apps/desktop/src/routes/appointments/RescheduleFields.tsx`
  - `apps/desktop/src/routes/appointments/YearGrid.tsx`
  - `apps/desktop/src/routes/appointments/appointment-form.ts`
  - `apps/desktop/src/routes/appointments/appointments-view.ts`
  - `apps/desktop/src/routes/appointments/outcome-form.ts`
  - `apps/desktop/src/routes/customers/CustomerPolicies.tsx`
  - `apps/desktop/src/routes/customers/PolicyDialogs.tsx`
  - `apps/desktop/src/routes/customers/policy-form.ts`
  - `apps/desktop/src/routes/overview/OverviewTiles.tsx`
  - `apps/desktop/src/routes/overview/StageBlock.tsx`
  - `apps/desktop/src/routes/overview/TeamCompare.tsx`
  - `apps/desktop/src/routes/overview/overview-view.ts`
  - `apps/desktop/src/routes/overview/stage-chart.ts`
  - `apps/desktop/src/routes/overview/stage-view.ts`
  - `apps/desktop/src/routes/overview/team-compare-view.ts`
  - `apps/desktop/src/routes/reports/ReportExport.tsx`
  - `apps/desktop/src/routes/reports/ReportTable.tsx`
  - `apps/desktop/src/routes/reports/ReportsScreen.tsx`
  - `apps/desktop/src/routes/reports/report-workbook.ts`
  - `apps/desktop/src/routes/reports/reports-view.ts`
- **Test đơn vị (14 file):**
  - `apps/desktop/src/routes/applied-filter.test.ts`
  - `apps/desktop/src/routes/trash-view.test.ts`
  - `apps/desktop/src/routes/appointments/DateSuggestion.test.tsx`
  - `apps/desktop/src/routes/appointments/MetFields.test.ts`
  - `apps/desktop/src/routes/appointments/appointment-form.test.ts`
  - `apps/desktop/src/routes/appointments/appointments-view.test.ts`
  - `apps/desktop/src/routes/appointments/outcome-form.test.ts`
  - `apps/desktop/src/routes/customers/policy-form.test.ts`
  - `apps/desktop/src/routes/overview/overview-view.test.ts`
  - `apps/desktop/src/routes/overview/stage-chart.test.ts`
  - `apps/desktop/src/routes/overview/stage-view.test.ts`
  - `apps/desktop/src/routes/overview/team-compare-view.test.ts`
  - `apps/desktop/src/routes/reports/report-workbook.test.ts`
  - `apps/desktop/src/routes/reports/reports-view.test.ts`

### 3.2. Tài liệu nền & file liên đới đã đọc để đối chiếu

- `common/prompt-neon.md`, `common/files-E.txt`, `common/known.md`, `common/fixes.md`, `common/baseline.md`.
- `code/CLAUDE.md`, `code/CONTEXT.md`, `code/apps/desktop/CLAUDE.md`, `code/packages/db/CLAUDE.md`.
- `code/docs/design/phase-6-hoan-thien.md`, `code/docs/decisions/0007-dinh-nghia-chi-so-va-vong-doi.md`, `code/docs/testing/nghiem-thu-v1.md`, `code/docs/design/mockups/appointment-forms.html`, `code/docs/design/mockups/appointments.html`, `code/docs/design/mockups/phase-3-feedback.html`.
- `code/docs/reviews/2026-11-05-deep-review-phase-1-6-luot-5-tong-hop.md`, `code/docs/reviews/2026-10-21-deep-review-phase-1-6-luot-2-tong-hop.md` (§6.4 DR6-119).
- File liên đới kiểm tra nối dây & `Cùng mẫu`: `apps/desktop/src/shell/Screen.tsx`, `apps/desktop/src/data/tables.ts`, `apps/desktop/src/routes/customers/{CustomerProfile,CustomersScreen,CustomerDialogs,CustomerAppointments}.tsx`, `apps/desktop/src/routes/team/{PersonDialogs,TeamDialogs}.tsx`, `packages/ui/src/components/{Dialog,SelectField}.tsx`, `packages/db/src/{appointments,customers,policies,team,common,backup,database,index}.ts`, `packages/domain/src/{index,model,appointment-counts}.ts`, `e2e/{appointments,appointment-outcome,customer-policies,long-names,trash,fixtures,anchor,serve}.*`, `playwright.config.ts`, `vitest.config.ts`.

---

## 4. Kịch bản đã thử

| Kịch bản | Bước thực hiện | Kỳ vọng | Thực tế | Kết quả |
|---|---|---|---|---|
| **K1 (Node — `Probe 3a`):** Trùng `aria-label` nút `Khôi phục…` cho lịch hẹn & HĐ của cùng một KH (`trash-view.ts`) | Qua lệnh DB thật (`submitPolicy`, `issuePolicy`, `scheduleAppointment`, `recordMeetingOutcome`, `softDelete*`): tạo 4 cặp bản ghi của cùng KH `Nguyễn Văn An` (2 HĐ `Đã nộp` cùng ngày/FYP; 2 HĐ `Đã phát hành` khác ngày & FYP phát hành nhưng cùng ngày & FYP nộp; 2 lịch hẹn cùng ngày không giờ; 2 lịch `Đã gặp` cùng ngày/giờ khác `stageAfter`) → gọi `listTrash`, `toldApart`, `restoreLabel`. | Mỗi nút `Khôi phục…` có nhãn truy cập phân biệt. | Cả 4/4 cặp cho ra `restoreLabel` trùng hệt nhau 100% (`PROBE_3A_DUPLICATES` = 4 cặp). | **Phát hiện (`NER6-E3`)** |
| **K2 (Node — `Probe 3b`):** Mơ hồ ở `Thuộc` (`ownerParts`) và lý do chặn (`blockedReason`) khi có 2 KH hoặc 2 nhân sự trùng tên đã xóa (`trash-view.ts`, bản sao T-380) | Tạo 2 KH cùng tên `Nguyễn Văn An` khác mã `K-...`, 2 RE cùng tên `Vương Thị Mai` cùng team, 2 IS cùng tên `Trần Hỗ Trợ`; tạo lịch hẹn của KH 1 rồi xóa mềm toàn bộ cách nhau 5 phút → kiểm `restoreLabel`, `ownerParts`, `blockedReason`. | `ownerParts` và `blockedReason` chỉ rõ KH (kèm mã) / nhân sự (kèm mốc xóa) nào cần khôi phục trước, tương đương T-380 đã làm cho team trùng tên. | Lịch hẹn: `restoreLabel` có mã `(K-...)`, nhưng `ownerParts` chỉ ghi `KH Nguyễn Văn An (đã xóa)` và `blockedReason` là `"Khôi phục KH Nguyễn Văn An trước."` (thiếu mã). 2 KH bị chặn bởi 2 RE trùng tên đều có `ownerParts` và `blockedReason` giống hệt nhau `"RE Vương Thị Mai đã xóa — khôi phục RE trước."` (thiếu mốc xóa). | **Phát hiện (`NER6-E4`)** |
| **K3 (Node — `Probe 4a` + Playwright Edge — `UI Probe 4b`):** Gợi ý năm sau trong hộp `Kết quả cuộc gặp` (6c/6i — mục `Hẹn lần tiếp theo`) so với 6h (`Lịch hẹn tiếp theo`) | Node: gọi `readScheduleDate('5/1', 15/12/2026, 'fromToday')` và `readScheduleDate('29/02', 15/12/2027, 'fromToday')`. Playwright Edge (ngày neo `15/09/2026`): tạo lịch hôm nay → `Ghi kết quả` → `Không đến` → tick `Hẹn lần tiếp theo` → gõ `5/1`; sau đó lưu `Không đến` → mở `Tạo lịch hẹn tiếp theo` (6h) → gõ `5/1`. | Cả 6i và 6h đều dùng `fromToday` và hiện khung gợi ý + nút `Dùng 05/01/2027`. | 6i báo `"05/01/2026 đã qua. Lịch mới phải từ hôm nay (15/09/2026) trở đi."` với `0` nút `Dùng 05/01/2027`; trong khi 6h trên chính cuộc hẹn đó hiện đủ khung gợi ý `"05/01/2026 đã qua 253 ngày. Ý anh là 05/01/2027?"` + `1` nút `Dùng 05/01/2027`. | **Phát hiện (`NER6-E5`)** |
| **K4 (Playwright Edge — `UI Probe 1` & `UI Probe 1b`):** Chuỗi dài không khoảng trắng trên các màn/hộp thoại gói E ở cửa sổ `1100×900` và `1440×900` | Đổi tên team `Sao Mai` (160 ký tự), RE (160), IS (160), tạo KH (81), tạo lịch hẹn ngoài góc nhìn với `triggerNote` 160 ký tự không khoảng trắng, xem bảng Lịch hẹn, khung `Trong ngày`, hộp `Lịch hẹn mới`, `Kết quả cuộc gặp`, `Hợp đồng mới` (8a), `Sửa HĐ` (8d), xóa KH & tạo/xóa/khôi phục team 160 ký tự ở Thùng rác (`RestoreDialog` + dải `Done`); kiểm thêm dải `outside` ở `Khách hàng`. | `docOverflow = 0`, `mainOverflow = 0`, `dialog.overflow = 0`, hàng `Trong ngày` không bóp méo giờ/trạng thái. | Tràn ngang nặng ở: cột `Trigger` bảng Lịch hẹn (`+898 px` @1100, `+558 px` @1440); dải `Done` Thùng rác khi khôi phục team 160 ký tự (`+549 px` @1100, `+209 px` @1440; KH 81 ký tự cũng vượt khung `sw=633 > cw=624`); dải `outside` Lịch hẹn & Khách hàng (`+292 px` @1100); thân `<dialog>` ở `AppointmentDialog` (`+737 px` / `+569 px`), `PolicyDialogs` 8d (`+804 px`), `RestoreDialog` (`+829 px`); hàng `Trong ngày` ép `"Dự kiến"` xuống `23 px` và giờ `14:30` xuống `34 px`. (`SelectField` trong hộp thoại không tràn: `overflow = 0`.) | **Phát hiện (`NER6-E2`)** |
| **K5 (Playwright Edge — `UI Probe 2`):** Kỳ `Tùy chọn` nhiều tháng trên `Lịch hẹn` qua ranh giới Chủ Nhật → Thứ Hai (`01/05/2026 – 31/07/2026`) | Mở `/#/appointments`, chọn kỳ `Tùy chọn`, nhập `01/05/2026` → `31/07/2026`, Enter; kiểm các nút ngày trong `Lịch tháng`; bấm dòng lịch ngày `31/07/2026` ở bảng; bấm nút `Kỳ sau`. | Có đường chuyển `Lịch tháng` sang tháng 6 và tháng 7 trong cùng kỳ `01/05 – 31/07/2026`. | `Lịch tháng 05/2026` chỉ có `31` nút (toàn bộ tháng 5, `0` ô tháng 6/7); không có nút chuyển tháng trên lịch; bấm dòng `31/07/2026` vẫn kẹt `Lịch tháng 05/2026` và `Trong ngày 01/05/2026`; bấm `Kỳ sau` nhảy cả khoảng sang `01/08/2026 – 31/10/2026` (bỏ qua hoàn toàn tháng 6–7). | **Phát hiện (`NER6-E1`)** |
| **K6 (Mutation — `SettingsTrash.tsx:335`):** Vô hiệu hóa nối dây UI của T-380 (`teamsDeletedAt(rows, told)` → `teamsDeletedAt([], told)`) rồi chạy unit + e2e | Lưu SHA256 gốc (`385E9FAC...468CC92`), sửa 1 dòng tạm, chạy `vitest run apps/desktop/src/routes/trash-view.test.ts` và `playwright test e2e/trash.spec.ts --project=edge`, sau đó `git checkout --` và kiểm lại SHA256 + `git status --short`. | Ít nhất một test fail khi T-380 bị vô hiệu hóa ở màn Thùng rác và hộp Khôi phục. | `trash-view.test.ts` xanh **105/105**, `e2e/trash.spec.ts` xanh **14/14** (29,8 s). Mutant sống sót 100%. Đã hoàn nguyên khớp SHA256. | **Phát hiện (`NER6-E6`)** |
| **K7 (Node — `Probe 5`):** Đa bước liên gói (xóa mềm → khôi phục → bàn giao RE 5c) & đo hiệu năng dữ liệu tải 15 MB (`load-2026-10-12-seed6.p2cbackup`) | Tạo KH có lịch `Đã gặp` (RF), lịch `Dự kiến` tương lai và HĐ đã phát hành → xóa mềm KH → kiểm toàn bộ `kpiTiles`, `appointmentCounts` về 0 → khôi phục KH → kiểm khớp 100% trước xóa (`kpiTiles`, `teamCompare`, `reportRows`) → đổi RE phụ trách (5c) → kiểm lịch `Dự kiến` và `stageBlock` theo RE mới, lịch `Đã gặp`/RF/HĐ cũ giữ RE cũ. Nạp backup tải 15 MB (1.481 KH, 10.255 lịch, 1.674 HĐ) và đo thời gian mọi view gói E. | Bất biến chỉ số khớp tuyệt đối sau xóa/khôi phục/bàn giao; thời gian tính toán nhanh, không suy giảm. | Mọi assertion bất biến **đạt 100%**. Thời gian trên bộ tải 15 MB (Node): `importBackup` 876,9 ms, `readTables` 76,6 ms, `kpiTiles` (Năm) 3,85 ms, `stageBlock` (Năm) 4,72 ms, `teamCompare` (Năm) 4,52 ms, `reportRows` (Năm, cả 3 bảng) 10,68 ms, `appointmentRows` (10.255 dòng) 4,61 ms, `monthGrid` 1,37 ms, `dayBoard` 1,16 ms, `yearGrid` 0,77 ms, `listTrash+toldApart+teamsDeletedAt+filterTrash` 29,68 ms, `buildReportWorkbook` (lần đầu gồm tải động `exceljs`) 453,1 ms. | **Đạt** |

---

## 5. Phát hiện mới

### `NER6-E1` — `Lịch hẹn`: Kỳ `Tùy chọn` nhiều tháng bị kẹt ở một tháng khi ranh giới tháng rơi vào Chủ Nhật → Thứ Hai

- **Trạng thái:** `CONFIRMED`
- **Mức:** `Medium`
- **Trục:** `E`
- **Chặn phát hành:** `có` *(Medium theo K48; chức năng chọn ngày trên lịch tháng và khung `Trong ngày` bị khóa cứng cho toàn bộ tháng còn lại của kỳ Tùy chọn hợp lệ)*
- **Vị trí:**
  - `apps/desktop/src/routes/appointments/AppointmentsScreen.tsx:254` (`PeriodPicker`), `:376-439` (`MonthCalendar` không có nút chuyển tháng trước/sau), `:179-182` (chọn dòng trong bảng chỉ gọi `setSelectedId`, không chuyển `day`)
  - `apps/desktop/src/routes/appointments/appointments-view.ts:378-416` (`monthGrid` luôn cắt ở Chủ Nhật của tuần chứa ngày cuối tháng)
- **Bằng chứng / tái hiện:**
  - `monthGrid` sinh các tuần Thứ Hai → Chủ Nhật phủ đúng tháng của `day`. Khi ngày cuối tháng rơi vào Chủ Nhật (ví dụ `31/05/2026`, `31/01/2027`, `31/10/2027`), lưới tháng không có bất kỳ ô `otherMonth` nào thuộc tháng kế tiếp để bấm sang tháng sau; tương tự chiều ngược lại khi ngày mùng 1 rơi vào Thứ Hai (`01/06/2026`, `01/02/2027`, `01/11/2027`) thì lưới tháng sau không có ô nào của tháng trước.
  - Khác với mockup `docs/design/mockups/phase-3-feedback.html:990` (4d: ghi chú cho phép chuyển tháng trong kỳ Tùy chọn), `MonthCalendar` không có nút chuyển tháng nội bộ, còn nút `Kỳ trước` / `Kỳ sau` trên `PeriodPicker` dịch **cả khoảng Tùy chọn** theo đúng độ dài của nó.
  - Tái hiện trên bản build web qua Playwright Edge (`neon/E/probe-ui.spec.ts`, `UI Probe 2`):
    ```json
    UI_PROBE_2_RESULTS: {
      "heading": "Lịch tháng 05/2026",
      "calButtonCount": 31,
      "juneOrJulyInCalCount": 0,
      "firstRowDate": "31/07/2026",
      "headingAfterClick": "Lịch tháng 05/2026",
      "dayHeadingAfterClick": "Trong ngày 01/05/2026",
      "afterNextFrom": "01/08/2026",
      "afterNextTo": "31/10/2026",
      "afterNextCal": "Lịch tháng 09/2026"
    }
    ```
- **Tác động:** Người dùng chọn một khoảng `Tùy chọn` hợp lệ kéo dài 2–3 tháng (tối đa 3 tháng, ví dụ `01/05/2026 – 31/07/2026` hay `01/01/2027 – 15/02/2027`) hoàn toàn không thể xem lưới lịch hay bảng `Trong ngày` của tháng 6, tháng 7 (hoặc tháng 2) trong kỳ đó; bấm `Kỳ sau` lại nhảy thẳng sang `01/08 – 31/10`, bỏ qua luôn tháng 6–7.
- **Cùng mẫu:** Quét toàn repo với `Get-ChildItem -Path C:\workspace\neon-r6\code\apps\desktop\src -Recurse -Include *.tsx | Select-String -Pattern 'PeriodPicker'`: chỉ có 2 nơi dùng `PeriodPicker` là `AppointmentsScreen.tsx:254` và `FilterBar.tsx:56` (cho `Overview.tsx` và `ReportsScreen.tsx`). Hai màn sau không có lưới lịch tháng tương tác theo từng tháng nên không mắc lỗi này.
- **Gợi ý sửa:** Khi `period.kind === 'custom'` và `period.start` với `period.end` nằm khác tháng, thêm nút `Tháng trước` / `Tháng sau` (tắt ở tháng đầu/cuối của `period`) trên tiêu đề `MonthCalendar` (chọn ngày đầu tiên của tháng đó nằm trong `period`); cân nhắc thêm hoặc đồng bộ khi người dùng chọn một cuộc hẹn ở `Danh sách lịch hẹn` khác ngày `day`.

---

### `NER6-E2` — Chuỗi dài không khoảng trắng vẫn làm tràn ngang trang/main (+292 đến +898 px), tràn ngang thân `<Dialog>` (+569 đến +829 px) và ép méo khung `Trong ngày`

- **Trạng thái:** `CONFIRMED`
- **Mức:** `Medium`
- **Trục:** `E` *(liên đới `C`, `A`)*
- **Chặn phát hành:** `có` *(Medium theo K48; cùng nhóm lỗi tràn ngang `DR6-148` / `DR6-170` đã chặn ở các lượt trước, xảy ra với dữ liệu hợp lệ nhập trực tiếp qua UI)*
- **Liên quan:** `DR6-148`, `DR6-170`, `T-367`
- **Vị trí:**
  - `apps/desktop/src/routes/appointments/AppointmentsScreen.tsx:194` — cột `trigger` của `DataTable` hiển thị `triggerNote` tự do không bọc `CELL_NAME` (`block max-w-60 wrap-anywhere`)
  - `apps/desktop/src/routes/appointments/AppointmentsScreen.tsx:280` — dải `outside` (`role="status"`) hiển thị tên RE khi tạo lịch ngoài góc nhìn, thiếu `wrap-anywhere`
  - `apps/desktop/src/routes/appointments/AppointmentsScreen.tsx:573,581` — hàng `DayTable` (`Trong ngày`): ô giờ `w-11` thiếu `shrink-0` và ô trạng thái `ml-auto` thiếu `shrink-0 whitespace-nowrap`
  - `apps/desktop/src/routes/SettingsTrash.tsx:204-213` — dải `Done` (`role="status"`) sau khi khôi phục: `<div className="min-w-0 flex-1">` thiếu `wrap-anywhere` (và `Refused` ở `:256` cũng thiếu `wrap-anywhere`)
  - `packages/ui/src/components/Dialog.tsx:76-92` (nguyên nhân gốc của hộp thoại): dòng 84 chỉ bọc `wrap-anywhere` cho `title`/`subtitle`, không bọc `{children}`, kéo theo tràn ngang thân hộp thoại tại `apps/desktop/src/routes/RestoreDialog.tsx:58,68`, `apps/desktop/src/routes/customers/PolicyDialogs.tsx:266`, `apps/desktop/src/routes/appointments/AppointmentDialog.tsx:232,341,393`
- **Bằng chứng / tái hiện:**
  - Chạy Playwright Edge trên bản build web (`neon/E/probe-ui.spec.ts` `UI Probe 1` và `neon/E/probe-ui-1b.spec.ts` `UI Probe 1b`) với tên team 160 ký tự, RE 160 ký tự, IS 160 ký tự, KH 81 ký tự, `triggerNote` 160 ký tự không khoảng trắng ở viewport `1100×900` và `1440×900`:
    - **Bảng Lịch hẹn (cột `Trigger`, `AppointmentsScreen.tsx:194`):**
      - `1100×900`: `docOverflow: 898 px`, `mainOverflow: 898 px` (`table.scrollWidth = 1725 px`)
      - `1440×900`: `docOverflow: 558 px`, `mainOverflow: 558 px`
    - **Dải `outside` Lịch hẹn (`AppointmentsScreen.tsx:280`):**
      - `1100×900`: `docOverflow: 292 px`, `mainOverflow: 292 px` (`status.scrollWidth = 1135`, `clientWidth = 818`)
    - **Dải `Done` Thùng rác (`SettingsTrash.tsx:210-213`):**
      - Khôi phục team 160 ký tự — `1100×900`: `docOverflow: 549 px`, `mainOverflow: 549 px` (`doneBox.sw = 1215`, `cw = 624`); `1440×900`: `docOverflow: 209 px`, `mainOverflow: 209 px`.
      - Khôi phục KH 81 ký tự — `1100×900`: đã vượt khung `doneBox` (`sw = 633`, `cw = 624`).
    - **Thân `<dialog>` (`cw = 446 px`):**
      - `AppointmentDialog` tìm KH (`apptDlgSearch`): `sw = 1183` (**`+737 px`**)
      - `AppointmentDialog` đã chọn KH + chip người phối hợp (`apptDlgFilled`): `sw = 1015` (**`+569 px`**)
      - `PolicyDialogs` 8d dòng ảnh hưởng chỉ số (`policyEditOverflow`): `sw = 1250` (**`+804 px`**)
      - `RestoreDialog` dòng thuộc tính RE · Team (`restoreDlgOverflow`): `sw = 1275` (**`+829 px`**)
    - **Khung `Trong ngày` (`AppointmentsScreen.tsx:572-584`):**
      - `liWidth = 422`, `btnWidth = 341`, `timeWidth = 34` (bị co từ `44 px` của `w-11`), `statusWidth = 23` (nhãn `"Dự kiến"` bị ép bẹp còn 23 px, ngắt thành nhiều dòng dọc).
- **Tác động:** Thanh cuộn ngang xuất hiện ở cả toàn trang lẫn `main` tại kích thước cửa sổ nhỏ nhất (`1100`) và chuẩn (`1440`) của exe; hộp thoại bị tràn/cắt ngang +569 đến +829 px khiến nút `Đổi KH` và phần chữ bên phải bị đẩy ra ngoài khung hộp thoại; dòng `Trong ngày` ép nhãn trạng thái hẹp 23 px khó đọc. Đặc biệt `triggerNote` là ô ghi chú tự do nơi người dùng rất dễ dán URL hoặc mã sự kiện dài không khoảng trắng.
- **Cùng mẫu:**
  - Lệnh quét bảng `DataTable`: `Get-ChildItem -Path C:\workspace\neon-r6\code\apps\desktop\src -Recurse -Include *.tsx | Select-String -Pattern '<DataTable' -Context 0,3` → cả 4 bảng sản phẩm còn lại (`CustomerAppointments`, `CustomersScreen`, `TeamScreen`, `SettingsTrash`) đều đã bọc `CELL_NAME`/`wrap-anywhere` cho cột chữ người dùng; chỉ còn cột `trigger` ở `AppointmentsScreen.tsx:194`.
  - Lệnh quét dải trạng thái/cảnh báo: `Get-ChildItem -Path C:\workspace\neon-r6\code\apps\desktop\src -Recurse -Include *.ts,*.tsx | Select-String -Pattern 'role="status"|role="alert"|wrap-anywhere'` → phát hiện cùng mẫu ngoài gói E tại `apps/desktop/src/routes/customers/CustomersScreen.tsx:190` (`outside` tạo KH ngoài góc nhìn, đã đo xác nhận `docOverflow: 292 px`, `mainOverflow: 292 px` @1100 trong `UI Probe 1b`).
  - Lệnh quét `<Dialog>`: `Get-ChildItem -Path C:\workspace\neon-r6\code\apps\desktop\src -Recurse -Include *.tsx | Select-String -Pattern '<Dialog\b' -Context 0,3` → vì `Dialog.tsx:77` chưa đặt `wrap-anywhere` cho thân form (`{children}`), mọi dialog hiển thị tên người dùng trong thân (gói E: `RestoreDialog.tsx`, `PolicyDialogs.tsx`, `AppointmentDialog.tsx`; ngoài gói E: `PersonDialogs.tsx:207,239`, `TeamDialogs.tsx:95`, `CustomerDialogs.tsx:153`) đều chịu chung nguyên nhân gốc.
- **Gợi ý sửa:**
  1. `AppointmentsScreen.tsx:194`: thêm `cell: (r) => <span className={CELL_NAME}>{triggerText(r)}</span>`.
  2. `AppointmentsScreen.tsx:280`, `SettingsTrash.tsx:210,256` (và cùng mẫu `CustomersScreen.tsx:190`): thêm `wrap-anywhere`.
  3. `AppointmentsScreen.tsx:573,581`: thêm `shrink-0` cho ô giờ (`w-11 shrink-0`) và `shrink-0 whitespace-nowrap` cho ô trạng thái (`ml-auto shrink-0 whitespace-nowrap`).
  4. `packages/ui/src/components/Dialog.tsx:77` (hoặc từng khối thân dialog): thêm `wrap-anywhere` trên `<form>` (hoặc wrapper `{children}`) và `min-w-0` ở các flex container con (`RestoreDialog.tsx:58`, `PolicyDialogs.tsx:264`, `AppointmentDialog.tsx:232,340,390`); bổ sung các ca này vào `e2e/long-names.spec.ts`.

---

### `NER6-E3` — `Thùng rác`: hai lịch hẹn hoặc hai hợp đồng đã xóa của cùng một KH vẫn có `aria-label` nút `Khôi phục…` trùng hệt nhau

- **Trạng thái:** `CONFIRMED`
- **Mức:** `Low`
- **Trục:** `A`
- **Chặn phát hành:** `không` *(Low ở trục A không chặn phát hành v1.0 theo K48)*
- **Liên quan:** `DR6-119`, `DR6-151`, `DR6-160`, `T-377`
- **Vị trí:** `apps/desktop/src/routes/trash-view.ts:242-286` (`toldApart`), `:322-358` (`restoreLabel`)
- **Bằng chứng / tái hiện:**
  - `toldApart` hiện chỉ chạy `byDeletion` (phân biệt theo thời điểm xóa) cho `people` và `teams`, không chạy cho `appointments` và `policies`; với lịch hẹn và hợp đồng, `toldApart` chỉ gắn mã KH khi **hai KH trùng tên** có bản ghi cùng chữ.
  - Khi **cùng một KH** có 2 lịch hẹn cùng ngày (không giờ `time: null`, hoặc cùng giờ — kể cả khi khác `stageAfter` như `Giữ N3` vs `N3 → N2`), hoặc 2 hợp đồng nộp cùng ngày cùng FYP nộp và cùng trạng thái (kể cả khi 2 HĐ `Đã phát hành` khác ngày phát hành và khác FYP phát hành), tất cả đều tạo hợp lệ qua UI thường và cho ra `aria-label` trùng hệt nhau.
  - Tái hiện qua Node probe (`neon/E/probe-domain.test.ts`, `Probe 3a`, dùng lệnh DB thật):
    ```json
    PROBE_3A_DUPLICATES: [
      [
        "Khôi phục lịch hẹn 13/09/2026 09:00 · Đã gặp của KH Nguyễn Văn An",
        ["appointment:...", "appointment:..."]
      ],
      [
        "Khôi phục lịch hẹn 12/09/2026 · Chưa ghi kết quả của KH Nguyễn Văn An",
        ["appointment:...", "appointment:..."]
      ],
      [
        "Khôi phục HĐ Nộp 11/09/2026 · 50.000.000 ₫ · Đã phát hành của KH Nguyễn Văn An",
        ["policy:...", "policy:..."]
      ],
      [
        "Khôi phục HĐ Nộp 10/09/2026 · 24.000.000 ₫ · Đã nộp của KH Nguyễn Văn An",
        ["policy:...", "policy:..."]
      ]
    ]
    ```
- **Tác động:** Người dùng trình đọc màn hình duyệt danh sách nút trên `Thùng rác` nghe hai nút `Khôi phục…` có tên truy cập giống hệt nhau dù đại diện hai bản ghi khác nhau (thậm chí khác hẳn kết quả chuyển nhóm hoặc khác ngày/FYP phát hành đang hiện ngay ở cột `Bản ghi`).
- **Cùng mẫu:** Quét toàn bộ `aria-label=` trên repo (`Get-ChildItem -Path C:\workspace\neon-r6\code\apps\desktop\src -Recurse -Include *.ts,*.tsx | Select-String -Pattern 'aria-label='`):
  - Trong gói E: `apps/desktop/src/routes/customers/CustomerPolicies.tsx:75-108` (`policies.issueLabel` và `policies.editLabel`) cũng trùng nhãn khi cùng KH có 2 HĐ nộp cùng ngày, cùng FYP nộp, cùng trạng thái (kể cả 2 HĐ đã phát hành khác ngày/FYP phát hành).
  - Ngoài gói E: `apps/desktop/src/routes/customers/CustomerAppointments.tsx:53` (`customer.nextLabel` khi 2 lịch cùng ngày cùng giờ/không giờ) và `apps/desktop/src/routes/team/TeamScreen.tsx:63` (`person.editOf` khi 2 nhân sự trùng tên trong cùng team / nhóm hỗ trợ).
- **Gợi ý sửa:** Trong `trash-view.ts`, mở rộng `toldApart` chạy thêm bước `byDeletion` cho các nhóm `appointments` và `policies` vẫn còn trùng nhãn (kể cả cùng KH), và/hoặc đưa chi tiết phát hành / kết quả chuyển nhóm vào chuỗi phân biệt trước khi rơi về `xóa lúc …`; tương tự cho `CustomerPolicies.tsx` đưa ngày/FYP phát hành (hoặc số thứ tự) khi trùng khóa ngày nộp + FYP nộp + trạng thái.

---

### `NER6-E4` — `Thùng rác`: cột `Thuộc` (`ownerParts`) và dòng lý do chặn (`blockedReason`) không phân biệt bản ghi cha khi có hai KH hoặc hai nhân sự trùng tên đã xóa

- **Trạng thái:** `CONFIRMED`
- **Mức:** `Low`
- **Trục:** `C`
- **Chặn phát hành:** `không` *(Low ở trục C không chặn phát hành v1.0 theo K48)*
- **Liên quan:** `T-380` (#1094 / PR #1097)
- **Vị trí:**
  - `apps/desktop/src/routes/trash-view.ts:192-204` (`ownerParts`), `:292-304` (`teamsDeletedAt`), `:373-427` (`blockedReason` / `reasonSentence`)
  - `apps/desktop/src/routes/SettingsTrash.tsx:82,102,106,335`
  - `apps/desktop/src/routes/RestoreDialog.tsx:33`
- **Bằng chứng / tái hiện:**
  - T-380 đã giải quyết sự mơ hồ cho **hai team trùng tên đã xóa** bằng `teamsDeletedAt`, gắn `xóa lúc …` vào `ownerParts` (`Team X (đã xóa lúc …)`) và `blockedReason` (`TEAM_NOT_FOUND`: `"Khôi phục team X (xóa lúc …) trước."`) để khớp với tên nút khôi phục của team đó.
  - Tuy nhiên, đúng mẫu mơ hồ đó vẫn còn nguyên cho hai loại cha khác trong Thùng rác:
    1. **Hai KH trùng tên đã xóa** (`K-xxxx` khác nhau): nút khôi phục lịch hẹn / HĐ đã ghi mã KH `"... của KH Nguyễn Văn An (K-BV7G)"`, nhưng cột `Thuộc` chỉ ghi `"KH Nguyễn Văn An (đã xóa)"` và dòng chặn (`CUSTOMER_NOT_FOUND`) chỉ ghi `"Khôi phục KH Nguyễn Văn An trước."` — không có mã KH.
    2. **Hai nhân sự trùng tên đã xóa** (cùng team/vai trò xóa ở hai thời điểm khác nhau): hai dòng nhân sự đã được phân biệt bằng `xóa lúc …`, nhưng dòng KH / lịch hẹn / HĐ bị chặn bởi `PERSON_NOT_FOUND` (`re`, `coordinator`, `reviewer`) đều hiện `"RE Vương Thị Mai đã xóa — khôi phục RE trước."` và cột `Thuộc` hiện `"RE Vương Thị Mai (đã xóa)"` giống hệt nhau.
  - Tái hiện qua Node probe (`neon/E/probe-domain.test.ts`, `Probe 3b`):
    ```json
    {
      "kind": "customer",
      "ownerParts": [{ "text": "RE Vương Thị Mai", "deleted": true }, { "text": "Team Sao Mai", "deleted": false }],
      "blockedReason": "RE Vương Thị Mai đã xóa — khôi phục RE trước."
    },
    {
      "kind": "appointment",
      "restoreLabel": "Khôi phục lịch hẹn 10/09/2026 09:00 · Chưa ghi kết quả của KH Nguyễn Văn An (K-BV7G)",
      "ownerParts": [{ "text": "KH Nguyễn Văn An", "deleted": true }, { "text": "RE Vương Thị Mai", "deleted": true }],
      "blockedReason": "Khôi phục KH Nguyễn Văn An trước."
    }
    ```
- **Tác động:** Khi Thùng rác có 2 KH trùng tên đã xóa (dữ liệu seed sẵn có KH trùng tên) hoặc 2 nhân sự trùng tên đã xóa, người dùng nhìn vào dòng lý do chặn và cột `Thuộc` không biết phải khôi phục dòng KH hay dòng nhân sự nào trước để gỡ chặn cho bản ghi con (phải thử khôi phục lần lượt hoặc mở hộp thoại kiểm tra).
- **Cùng mẫu:** Quét `blockedReason` và `ownerParts` toàn repo: chỉ có tại `trash-view.ts`, `SettingsTrash.tsx`, `RestoreDialog.tsx`. Ảnh hưởng đủ cả 4 nhánh chặn cha trùng tên: `CUSTOMER_NOT_FOUND`, `PERSON_NOT_FOUND` (`re`, `coordinator`, `reviewer`) — ngoài `TEAM_NOT_FOUND` đã xử lý ở T-380.
- **Gợi ý sửa:** Tổng quát hóa `teamsDeletedAt` thành bản đồ nhãn phân biệt cho các bản ghi cha trùng tên trong `rows` (KH trùng tên → mã `code`; nhân sự trùng tên → vai trò / team / `xóa lúc …` như `toldApart` đã tính; team trùng tên → `xóa lúc …`) và áp thống nhất vào `ownerParts` + `blockedReason` (cần kèm `customerCode` hoặc `personId` trên `TrashBlock.params` cho `coordinator`/`reviewer` nếu chưa có trên `row.owner`).

---

### `NER6-E5` — Hộp `Kết quả cuộc gặp` (6c/6i — mục `Hẹn lần tiếp theo`): tính `nextDate.suggestion` nhưng không hiển thị `<DateSuggestion>` như hộp 6h

- **Trạng thái:** `CONFIRMED`
- **Mức:** `Low`
- **Trục:** `C`
- **Chặn phát hành:** `không` *(Low ở trục C không chặn phát hành v1.0 theo K48; người dùng vẫn gõ đủ năm `dd/mm/yyyy` được)*
- **Vị trí:** `apps/desktop/src/routes/appointments/OutcomeDialog.tsx:80,209-231`
- **Bằng chứng / tái hiện:**
  - Tại `OutcomeDialog.tsx:80`: `const nextDate = readScheduleDate(nextDateText, today, 'fromToday');` — dùng đúng chế độ `'fromToday'` như hộp 6h `AppointmentDialog.tsx:99`, trả về `suggestion` cho ngày đã qua > 60 ngày (ví dụ gõ `5/1` khi đang ở tháng 9–12 → gợi ý `05/01/2027`) và `29/02` năm trước năm nhuận (DR-39: ngày `15/12/2027` gõ `29/02` → gợi ý `29/02/2028`, đã xác nhận ở `Probe 4a`).
  - Tuy nhiên `OutcomeDialog.tsx:209-231` không hề import hay render `<DateSuggestion date={nextDate} onUse={edit(setNextDateText)} help={false} />`.
  - Lưu ý đối chiếu `ADR-0007` dòng 87: tài liệu chỉ miễn `<DateSuggestion>` cho hộp 6f (`EditOutcomeDialog`), không miễn cho ô `Hẹn lần tiếp theo` của 6c/6i.
  - Tái hiện trực tiếp trên bản build web qua Playwright Edge (`neon/E/probe-ui.spec.ts`, `UI Probe 4b`, ngày neo `15/09/2026`, cùng một cuộc hẹn):
    ```json
    UI_PROBE_4B_RESULTS: {
      "outcomeErrorText": "05/01/2026 đã qua. Lịch mới phải từ hôm nay (15/09/2026) trở đi.",
      "outcomeSuggestBtnCount": 0,
      "nextApptErrorText": "05/01/2026 đã qua. Lịch mới phải từ hôm nay (15/09/2026) trở đi.",
      "nextApptSuggestText": "05/01/2026 đã qua 253 ngày. Ý anh là 05/01/2027?Dùng 05/01/2027",
      "nextApptSuggestBtnCount": 1
    }
    ```
- **Tác động:** Cuối năm (tháng 11–12), khi RE vừa ghi kết quả vừa đánh dấu `Hẹn lần tiếp theo` cho đầu tháng 1 năm sau và gõ nhanh `5/1` (thói quen dùng xuyên suốt 6a/6e/6h), hộp 6c/6i chỉ báo lỗi mà không hiện nút 1 bấm `Dùng 05/01/2027` như 6h — hành vi không nhất quán giữa hai đường tạo cùng một loại lịch hẹn tiếp theo.
- **Cùng mẫu:** Quét toàn repo với `Get-ChildItem -Path C:\workspace\neon-r6\code\apps\desktop\src -Recurse -Include *.ts,*.tsx | Select-String -Pattern 'readScheduleDate|parseQuickDate|DateSuggestion'`:
  - `AppointmentDialog.tsx:187` (6a/6h): có `<DateSuggestion>`.
  - `RescheduleFields.tsx:108` (6e): có `<DateSuggestion>`.
  - `EditOutcomeDialog.tsx:76` (6f): cố ý không có theo `ADR-0007` dòng 87.
  - `OutcomeDialog.tsx:80` (6c/6i): **nơi duy nhất** tính `suggestion` qua `readScheduleDate(..., 'fromToday')` nhưng không render `<DateSuggestion>`.
- **Gợi ý sửa:** Import `DateSuggestion` từ `./AppointmentDialog` và render `<DateSuggestion date={nextDate} onUse={edit(setNextDateText)} help={false} />` ngay dưới cặp ô ngày/giờ hẹn tiếp ở `OutcomeDialog.tsx:229`, đồng thời bổ sung ca e2e trong `e2e/appointment-outcome.spec.ts`.

---

### `NER6-E6` — Khoảng trống kiểm thử cho nhánh nối dây giao diện của T-380 (`SettingsTrash.tsx` / `RestoreDialog.tsx`) và các bản sửa sau lượt 5 trong gói E

- **Trạng thái:** `CONFIRMED`
- **Mức:** `Low`
- **Trục:** `T`
- **Chặn phát hành:** `không` *(Low ở trục T không chặn phát hành v1.0 theo K48)*
- **Liên quan:** `T-380` (#1094 / PR #1097), `T-367`, `T-368`, `T-377`, `DR6-174`
- **Vị trí:**
  - `apps/desktop/src/routes/SettingsTrash.tsx:87,334-338,434`
  - `apps/desktop/src/routes/RestoreDialog.tsx:23,33`
  - `e2e/trash.spec.ts`, `e2e/long-names.spec.ts`, `e2e/customer-policies.spec.ts`
- **Bằng chứng / tái hiện:**
  - PR #1097 (T-380) chỉ thêm unit test cho hàm thuần `trash-view.ts`, không có test component hoặc e2e cho `SettingsTrash.tsx` và `RestoreDialog.tsx` (bản thân PR #1097 cũng ghi *"Không có test component cho màn này; kiểm bằng typecheck + đọc code"*).
  - Kiểm chứng bằng mutation trực tiếp trên `apps/desktop/src/routes/SettingsTrash.tsx:335`: thay `const teams = useMemo(() => teamsDeletedAt(rows, told), [rows, told]);` thành `const teams = useMemo(() => teamsDeletedAt([], told), [told]);` (vô hiệu hóa 100% hiển thị `đã xóa lúc …` ở `OwnerCell`, `RecordCell` và lỗi từ chối trong `RestoreDialog`):
    - `pnpm --dir C:\workspace\neon-r6\code exec vitest run apps/desktop/src/routes/trash-view.test.ts` → **105 passed (105)**
    - `pnpm --dir C:\workspace\neon-r6\code exec playwright test e2e/trash.spec.ts --project=edge` → **14 passed (29.8s)**
  - *(Đã hoàn nguyên ngay bằng `git checkout -- apps/desktop/src/routes/SettingsTrash.tsx` và đối chiếu SHA256 `385E9FAC627DE929C869AC497AEFC81245F3323E076F7858FCD929FBC468CC92`.)*
- **Tác động:** Hồi quy ở bước nối dây JSX (`SettingsTrash` truyền `shown` thay vì `rows`, quên truyền `teams` xuống `trashColumns` hoặc `RestoreDialog`) sẽ lọt qua toàn bộ CI (`typecheck`, `vitest`, `playwright`).
- **Cùng mẫu:** Quét `e2e/` (`Get-ChildItem -Path C:\workspace\neon-r6\code\e2e -Recurse -Include *.ts | Select-String -Pattern 'đã xóa lúc|DR6-160|DR6-172|DR6-173|T-380|T-377|T-367|T-368|keptBy|giữ lại'`) cho các sửa đổi sau lượt 5 trong gói E (`37a80b6..5b1328a`):
  1. `T-380` (`SettingsTrash.tsx:335`, `RestoreDialog.tsx:33`): 0 test e2e/component cho 2 team trùng tên bị xóa (cả khi lọc còn 1 loại bản ghi).
  2. `T-367` (`SettingsTrash.tsx:87` dòng `keptBy` có `wrap-anywhere`): `e2e/long-names.spec.ts` không kiểm ca `keptBy` với tên thành viên 160 ký tự.
  3. `T-368` (`DR6-172` ký tự vô hình trong ô tìm kiếm Thùng rác): `e2e/appointments.spec.ts:425` có test DR6-172 cho ô tìm KH, nhưng `e2e/trash.spec.ts` chưa có test DR6-172 cho ô tìm kiếm Thùng rác; tương tự `e2e/customer-policies.spec.ts:135,165` có test DR6-173 cho 8a và 8b nhưng chưa cho 8d (`Sửa HĐ`).
  4. `T-377` (`DR6-160`): `e2e/trash.spec.ts:663` chỉ kiểm 2 KH trùng tên trùng nhóm (DR6-151), chưa có ca e2e cho 2 nhân sự / 2 team trùng tên hoặc 2 lịch hẹn / HĐ của 2 KH trùng tên trên màn Thùng rác.
- **Gợi ý sửa:** Bổ sung 1 ca e2e trong `e2e/trash.spec.ts` kiểm 2 team trùng tên bị xóa + thành viên bị chặn bởi 1 trong 2 team (kể cả khi lọc riêng loại `Nhân sự` để đảm bảo `teams` lấy từ `rows` chứ không phải `shown`), và ca tìm kiếm chứa ký tự vô hình; thêm ca `keptBy` tên dài vào `e2e/long-names.spec.ts`.

---

## 7. Bảng đếm phát hiện

| Mức \ Trục | E | C | D | G | S | P | B | T | A | Tổng | Chặn phát hành (K48) | Không chặn |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Critical** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** | 0 | 0 |
| **High** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** | 0 | 0 |
| **Medium** | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **2** | 2 | 0 |
| **Low** | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | **4** | 0 | 4 |
| **Nit** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** | 0 | 0 |
| **Tổng** | **2** | **2** | **0** | **0** | **0** | **0** | **0** | **1** | **1** | **6** | **2** | **4** |

- **Danh sách chặn phát hành (2):** `NER6-E1` (Medium, E), `NER6-E2` (Medium, E).
- **Danh sách không chặn phát hành (4):** `NER6-E3` (Low, A), `NER6-E4` (Low, C), `NER6-E5` (Low, C), `NER6-E6` (Low, T).

---

## 8. Đã xét, không thấy

- **Trục E (Edge cases & UX):**
  - Chuyển mục con Cài đặt từ liên kết hash (`Settings.tsx` + `Screen.tsx:15`): `<Settings key={route.section} section={route.section} />` remount sạch khi đổi section.
  - Qua nửa đêm (`useToday()`): kiểm `Overview.tsx`, `ReportsScreen.tsx`, `AppointmentsScreen.tsx`, `SettingsTrash.tsx`, `RestoreDialog.tsx`, `CustomerProfile.tsx:81` (gọi `useToday()` nên các hộp thoại con `PolicyDialogs` cập nhật khi qua ngày mới) và luồng giữ năm đã điền sẵn `prefill` (`appointment-form.ts:116`, `policy-form.ts`).
  - Đổi kỳ / góc nhìn khi đang xuất Excel bất đồng bộ (`ReportExport.tsx`): `useReportExport` đối chiếu `sameSelection(last.for, applied)` nên không hiển thị thông báo cũ cho kỳ/góc nhìn mới.
  - Đổi vai trò người đánh giá hoặc người phối hợp sang RE (`MetFields.tsx`, `EditOutcomeDialog.tsx`): đã kiểm `packages/db/src/team.ts:227-236` (`updatePerson`), DB chặn đổi vai trò với `REVIEWER_IN_USE` / `COORDINATOR_IN_USE` / `PERSON_IN_USE` khi còn lịch hẹn sống tham chiếu — không phát sinh lịch sống có reviewer/coordinator là RE.
  - Preview `rescheduleReason` (`RescheduleFields.tsx`) so với `optionalText` ở DB: cả hai cùng kiểm `normalizeText(text) === ''` và dùng `.trim()`, khớp nhau.
  - Miền năm 1900–2100 trên `Overview`, `Reports`, `Appointments` (`YearGrid`, `monthGrid`, `overview-view`, `stage-view`, `reports-view`): không lỗi tràn biên; `monthGrid` trả ô `null` sau `31/12/2100`.
  - `SelectField` trong hộp thoại với tên 160 ký tự (`PersonDialogs`, `CustomerDialogs`, `OutcomeDialog`/`MetFields`, `PolicyDialogs` 8a): đã đo trực tiếp trên Edge (`UI Probe 1`), `dialog.overflow = 0`.
- **Trục C (Correctness & Consistency):**
  - Khớp chỉ số liên màn (`Probe 5`): xóa mềm KH → toàn bộ chỉ số (`kpiTiles`, `appointmentCounts`, `teamCompare`, `reportRows`) về 0; khôi phục KH → phục hồi nguyên trạng 100%; bàn giao RE (5c) → lịch `Dự kiến` tương lai và ảnh chụp nhóm KH (`stageBlock`) chuyển sang RE mới, lịch `Đã gặp`/RF/HĐ cũ giữ nguyên cho RE cũ.
  - Thứ tự biểu đồ theo team (`stage-view.ts`): `apps/desktop/src/data/tables.ts:46` đã sắp sẵn `teams` theo `byName`.
  - Hộp 6f (`EditOutcomeDialog.tsx`) không có `<DateSuggestion>`: cố ý theo `ADR-0007` dòng 87.
  - Hộp 8d (`PolicyDialogs.tsx:242`) chỉ hiện diff FYP khi đã phát hành: khớp mockup 8d và `nghiem-thu-v1.md`.
- **Trục D (Data Integrity & Durability):**
  - Không phát hiện lỗi ghi dở, sai thứ tự chuyển nhóm, mất dữ liệu khi xóa/khôi phục/dọn sạch ở lớp UI/view của gói E. `ConfirmWordDialog` chặn đóng (`onClose={running ? undefined : onClose}`), vô hiệu nút khi đang chạy, chỉ dọn khi khớp chính xác từ khóa chuẩn hóa.
  - `SettingsBackup.tsx` / `SettingsDataFile.tsx`: khóa nút khi đang thao tác hoặc lỗi lưu, không chạm dữ liệu đang mở khi nhập file hỏng.
- **Trục G (Security & Privacy):**
  - Xuất Excel (`report-workbook.ts`): đã đọc và đối chiếu test (`report-workbook.test.ts:195-213, 354-369`): giá trị bắt đầu bằng `=`, `+`, `-`, `@`, tab/CR đều được vô hiệu hóa chống formula injection; tên file xuất lọc ký tự không hợp lệ trên Windows và giới hạn độ dài; không rò rỉ dữ liệu ngoài kỳ/góc nhìn đang xem.
  - Không có `dangerouslySetInnerHTML`, không mở URL ngoài trong gói E.
- **Trục S (Stability & Resource):**
  - `StageBlock.tsx` (`echarts`): khởi tạo/cập nhật/huỷ sạch trong `useEffect`, resize observer dọn sạch khi unmount; không rò rỉ listener trong `AppointmentsScreen`, `SettingsTrash`, `ReportExport`.
- **Trục P (Performance):**
  - Đo thực nghiệm trên bộ dữ liệu tải 15 MB (`load-2026-10-12-seed6.p2cbackup` — 1.481 KH, 10.255 lịch hẹn, 1.674 HĐ, `Probe 5`): mọi phép tính view gói E hoàn tất trong `0,77–29,68 ms` (`kpiTiles` 3,85 ms, `stageBlock` 4,72 ms, `teamCompare` 4,52 ms, `reportRows` 10,68 ms, `appointmentRows` 4,61 ms, `listTrash+toldApart+teamsDeletedAt+filterTrash` 29,68 ms); xuất Excel cả năm kể cả tải động `exceljs` mất `453,1 ms`. Không có suy giảm hiệu năng sau các bản sửa lượt 5.
- **Trục B (Bloat / Code Quality):**
  - Đã rà soát toàn bộ 38 file sản phẩm gói E và diff `37a80b6..5b1328a`: không có mã chết, không có trùng lặp nặng; hàm mới (`teamsDeletedAt`, `goneText`, `searchText` dùng chung) gọn và tách lớp rõ giữa `*-view.ts` / `*-form.ts` với `.tsx`.
- **Trục T (Testability & Test Quality):**
  - Ngoài khoảng trống ở `NER6-E6`, 14 file unit test của gói E phủ rất kỹ logic thuần (`trash-view.test.ts` 105 test, `appointment-form.test.ts`, `outcome-form.test.ts`, `policy-form.test.ts`, `report-workbook.test.ts`, v.v.); các kịch bản chính của Lịch hẹn, Tổng quan, Báo cáo, Hợp đồng có e2e rõ ràng.
- **Trục A (Accessibility):**
  - Ngoài `NER6-E3` (nhãn nút lặp) và `NER6-E2` (tràn ngang/bóp cột): thứ tự tiêu đề, `aria-label` vùng (`region`/`complementary`), `aria-live`/`role="status"`/`role="alert"`, `aria-pressed` trên ô lịch và nút lọc nhóm N4–N1, trả tiêu điểm sau đóng hộp thoại (`DR6-83`) hoạt động nhất quán.

---

## 9. Phụ lục

### 9.1. Script & cấu hình probe đã lưu trong `C:\workspace\neon-r6\neon\E\`

- `C:\workspace\neon-r6\neon\E\vitest.probe.config.mjs` — cấu hình Vitest chạy probe Node ngoài thư mục `code\`.
- `C:\workspace\neon-r6\neon\E\probe-domain.test.ts` — Node probe (4 test pass): `Probe 3a` (trùng `restoreLabel`), `Probe 3b` (mơ hồ `ownerParts`/`blockedReason`), `Probe 4a` (`readScheduleDate` `'fromToday'`), `Probe 5` (bất biến xóa/khôi phục/bàn giao 5c + đo hiệu năng dữ liệu tải 15 MB).
- `C:\workspace\neon-r6\neon\E\playwright.probe.config.mjs` — cấu hình Playwright chạy Microsoft Edge cục bộ trên `http://localhost:4177` (`VITE_DEMO_ANCHOR=15/09/2026`).
- `C:\workspace\neon-r6\neon\E\probe-ui.spec.ts` — Playwright probe (chặn toàn bộ mạng ngoài `localhost`/`127.0.0.1` và stub `window.open`): `UI Probe 1` (tràn ngang chuỗi dài ở bảng Lịch hẹn, `outside`, `Trong ngày`, hộp thoại gói E, Thùng rác), `UI Probe 2` (kẹt lịch tháng kỳ `Tùy chọn` `01/05/2026 – 31/07/2026`), `UI Probe 4b` (so sánh 6i thiếu `<DateSuggestion>` với 6h).
- `C:\workspace\neon-r6\neon\E\probe-ui-1b.spec.ts` — Playwright probe đo tràn ngang dải `Done` Thùng rác khi khôi phục team 160 ký tự và dải `outside` ở màn `Khách hàng` (`Cùng mẫu`).

### 9.2. Tự khai tuân thủ phạm vi & kỷ luật phiên

- **Mạng / GitHub / web:** Không dùng mạng ngoài, không tìm web, không truy cập GitHub, không gọi `gh`, không cài gói (`npm`/`pnpm install`), không chạy `npx` tải gói; mọi probe trình duyệt chạy trên bản build web `localhost` và chặn mọi request ngoài `localhost`/`127.0.0.1` + stub `window.open`.
- **Đọc / ghi ngoài `C:\workspace\neon-r6\`:** Không đọc/liệt kê/tìm ngoài `C:\workspace\neon-r6\` (ngoài runtime Node sẵn có trên máy); chỉ ghi vào `C:\workspace\neon-r6\neon\E.md` và `C:\workspace\neon-r6\neon\E\` (1 sửa tạm trên `SettingsTrash.tsx` phục vụ mutation check đã hoàn nguyên ngay và đối chiếu khớp SHA256; không để lại sửa đổi nào trong `code\`).
- **`git -C C:\workspace\neon-r6\code status --short` cuối phiên:** *(rỗng — không có dòng nào)*
- **Thời gian hoàn tất:** `2026-12-01 08:57 +07:00`
