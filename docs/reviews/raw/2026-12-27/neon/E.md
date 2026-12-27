XONG — gói E lượt 7, 2026-12-26 23:45:11 +07:00

# Deep review lượt 7 — Gói E (Vỏ app và phần dùng chung)

## 1. Thông tin phiên

- **Bên:** Neon (reviewer độc lập)
- **Gói:** E — Vỏ app và phần dùng chung (`apps/desktop/src/shell/*`, file chung của `apps/desktop/src/routes/*`, file gốc `apps/desktop/`)
- **SHA:** `406060ee9cb264219a04444530c53a6ef6f37b00` (`406060ee`)
- **`git status --short` đầu phiên:** *(rỗng)*
- **Giờ bắt đầu:** 2026-12-26 23:20:48 +07:00
- **Công cụ và model:** Antigravity, Gemini Neon (High), chạy local trên Windows (`C:\workspace\dr7-neon`), Vitest CLI (`node node_modules/vitest/vitest.mjs`), Playwright (Microsoft Edge) trên bản web cục bộ cổng `4473` (`VITE_DEMO_ANCHOR=15/09/2026`)

## 2. Phát hiện

```
ID: NER7-E1
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/settings-language-view.ts:49-61 (`runningWork`), apps/desktop/src/routes/SettingsLanguage.tsx:57
Tình trạng: CONFIRMED (chạy probe Playwright `C:\workspace\dr7-neon\neon\E\probe4.mjs` Probe 13 trên bản web cổng 4473: `{"readingBtn":1,"navResult":"RELOADED","langAfter":"en","refusalAlert":[],"errors":[]}`)
Mô tả: `runningWork` không kiểm tra trạng thái đang đọc file backup (`reading` của `SettingsBackup.tsx`). Nếu người dùng chọn đọc một file backup ở Cài đặt → Dữ liệu, chuyển sang Cài đặt → Ngôn ngữ / Language trong lúc app còn hiện "Đang đọc file…" rồi bấm thẻ đổi ngôn ngữ, app tải lại giao diện ngay thay vì từ chối bằng khối "Chưa đổi được ngôn ngữ", làm bỏ dở lần đọc file backup đó (trái quy tắc ở `apps/desktop/CLAUDE.md` và `.claude/rules/i18n-ui.md`: mọi việc chạy nền mà tải lại sẽ bỏ dở phải có trong `runningWork`).
Tái hiện:
1. Mở `#/settings` (mục Dữ liệu), chọn đọc một file `.p2cbackup` đang treo ở `File.prototype.text()` / `data.readBackup(...)` (nút hiện "Đang đọc file…", `reading === true` cấp app).
2. Bấm mục **Ngôn ngữ / Language** ở cột trái của Cài đặt rồi bấm thẻ **English**.
3. Kết quả thật (`probe4.mjs` Probe 13): `readingBtn: 1`, `navResult: "RELOADED"`, `langAfter: "en"`, `refusalAlert: []` — trang tải lại ngay, không chặn, lần đọc file backup bị bỏ dở.
Cùng mẫu: Đã rà toàn bộ các tác vụ nền bất đồng bộ trong `apps/desktop/src/`:
- `useJobs` (`background-jobs.ts`: `export`, `forecast`, `backup`, `ai`) — đã có trong `runningWork`;
- `ai.jobs` (`ai-jobs.ts`: `extraction`, `check`, mọi tác vụ đang `cancelled`) — đã có trong `runningWork`;
- `reloadDemoData` / `importBackup` / `purgeTrash` / `startOver` — chạy qua `saves.track(...)` nên `changeLanguage` chờ qua `saves.flush()` và đang khóa bằng hộp thoại;
- `KycWebSession` — unmount khi rời Hồ sơ KH;
- `SettingsBackup.tsx:58-66` (`reading`, được giữ cấp app để còn nguyên khi sang mục khác và đã có `useDataBusy()` cùng `jobs.busy.read`) — **duy nhất chỗ này bị sót** khỏi `runningWork`.
Chặn phát hành: không, vì mức Low ở trục C (cần thao tác đổi mục sang Ngôn ngữ đúng trong khoảng thời gian đọc file backup, và không mất dữ liệu vì chưa xác nhận nhập ở hộp 10a).
Hướng sửa: Export trạng thái đang đọc file backup (hoặc dùng `useDataBusy() === 'read'`) từ `SettingsBackup.tsx` vào `SettingsLanguage.tsx` và `runningWork` kèm một khóa i18n ngắn (vd. `settings.language.readingBackup`); ước ~12 dòng sản phẩm + i18n / ~15 dòng test.
```

```
ID: NER7-E2
Mức · trục: Low · E
Vị trí: apps/desktop/src/shell/Toasts.tsx:76-82,158,307 (`topModal`, `ToastRegion`), apps/desktop/src/main.tsx:120-127 (`withApp`, `startOverOn`)
Tình trạng: CONFIRMED (chạy probe Playwright `C:\workspace\dr7-neon\neon\E\probe2.mjs` Probe 2B trên bản web cổng 4473: `popoverInSetup: [{"open":true,"text":"Bản ghi không còn ở Thùng rác nên không hoàn tác được.","rect":{"x":477.95,"y":836,"width":484.09,"height":42}}]` và sau khi đổi bước 1 sang English `popoverAfterEn: [{"open":true,"text":"Bản ghi không còn ở Thùng rác nên không hoàn tác được."}]`)
Mô tả: Khi mở **Thiết lập lại từ đầu** (`startOverOn`), `main.tsx` giữ `<App>` ẩn trong `<div className="hidden">` bên dưới `<SetupScreen>` (một `<dialog>` toàn màn mở bằng `showModal()`). `ToastRegion` trong `<App>` ẩn vẫn theo dõi `document.body`, nhận `<dialog>` của `SetupScreen` làm `host = topModal()`, và portal thông báo nổi cũ (nhất là thông báo lỗi đỏ không tự tắt) đè lên trên màn Thiết lập lại từ đầu; khi người dùng chọn English ở bước 1, thông báo lỗi tiếng Việt cũ vẫn nổi phía dưới màn tiếng Anh.
Tái hiện:
1. Tạo một thông báo lỗi đỏ không tự tắt (vd. xóa một team trống, khôi phục team đó trong Thùng rác rồi bấm **Hoàn tác** trên thông báo nổi -> hiện thông báo đỏ "Bản ghi không còn ở Thùng rác nên không hoàn tác được.").
2. Vào **Cài đặt → Dữ liệu → Thiết lập lại…**, gõ `THIẾT LẬP LẠI` rồi bấm **Thiết lập lại**.
3. Màn **Thiết lập lại từ đầu** mở ra với thông báo lỗi đỏ cũ nổi ở mép dưới (`:popover-open = true`); bấm thẻ **English** ở bước 1, màn chuyển sang tiếng Anh nhưng thông báo lỗi tiếng Việt cũ vẫn giữ nguyên ở đó.
Cùng mẫu: Đã quét toàn repo mọi `<dialog>` mở bằng `showModal()`: `packages/ui/src/components/Dialog.tsx`, `apps/desktop/src/shell/CommandPalette.tsx` (cả hai thuộc `<App>`, nằm cùng vòng đời với `ToastRegion`) và `apps/desktop/src/setup/SetupScreen.tsx:100-108` (`layer`, đứng ngoài `<App>` trong `startOverOn`). Chỉ `SetupScreen` gặp mẫu này vì `topModal()` chọn mọi `dialog:modal` trên toàn `document` mà không loại dialog ngoài `<App>` hoặc khi `ToastRegion` đang nằm trong nhánh bị ẩn.
Chặn phát hành: không, vì mức Low ở trục E (cần còn thông báo lỗi đỏ chưa đóng ngay trước khi mở Thiết lập lại từ đầu; chỉ sai hiển thị và vẫn đóng được bằng nút `×`).
Hướng sửa: Đánh dấu `<dialog>` của `SetupScreen` (vd. `data-setup`) và loại khỏi `topModal()` trong `Toasts.tsx` (hoặc bỏ qua mọi `dialog:modal` không nằm trong cùng khung `<App>` / đóng toast khi `startOverOn` mở); ước ~5 dòng sản phẩm / ~15 dòng test.
```

```
ID: NER7-E3
Mức · trục: Low · A
Vị trí: apps/desktop/src/shell/command-palette.ts:50-51 (`commandTitle`)
Tình trạng: CONFIRMED (chạy probe Playwright `C:\workspace\dr7-neon\neon\E\probe.mjs` Probe 3 trên bản web `?demo=USD` cổng 4473: gõ `"export"` ra `["Export Reports of 09/2026 to Excel\nCommand ↵","Export Forecast to Excel\nCommand"]`; gõ `"september"` ra `[]`)
Mô tả: Lệnh xuất Excel Báo cáo tháng hiện tại trong Ô lệnh gọi `formatPeriodValue(periodOf('month', today))` (luôn trả dạng số `mm/yyyy`), nên ở giao diện English ô lệnh hiện `"Export Reports of 09/2026 to Excel"` thay vì dùng tên tháng (`September 2026` / `Sep 2026` theo golden `docs/golden/so-va-tien-te.md` §7 Y10), đồng thời gõ tên tháng tiếng Anh (`"september"` / `"sep"`) không tìm ra lệnh này.
Tái hiện:
1. Mở bản web ở dữ liệu USD (`http://localhost:4473/?demo=USD#/overview`, ngày neo `15/09/2026`).
2. Nhấn `Ctrl+K`, gõ `export`: lệnh hiện `"Export Reports of 09/2026 to Excel"`.
3. Xóa và gõ `september`: danh sách trả rỗng (`[]`).
Cùng mẫu: Đã chạy script quét mọi chỗ gọi `formatPeriodValue` trong `apps/desktop/src/`:
- `apps/desktop/src/shell/command-palette.ts:51` — **sai** (dòng lệnh rộng 620 px ở English hiện `09/2026`);
- `apps/desktop/src/routes/team/team-view.ts:242,246` — **cùng mẫu (thuộc gói F)** (`monthLabel: formatPeriodValue(month)` / `before`, làm các nhãn/câu English `team.target*` hiện `Monthly target (KPI) 09/2026`, `opened with the target of 08/2026`);
- `apps/desktop/src/routes/reports/brief-view.ts:343,382` — khoảng ngày/nhãn hẹp trong bảng/chú thích Bản tin, không cùng lỗi.
Chặn phát hành: không, vì mức Low ở trục A (chỉ sai cách viết tháng ở English và không khớp tìm theo tên tháng; lệnh vẫn hoạt động và tìm được qua `"export"` / `"reports"` / `"09/2026"`).
Hướng sửa: Thay `formatPeriodValue(periodOf('month', today))` bằng `periodText(periodOf('month', today), 'wide')` (và tương ứng điều chỉnh khóa `vi.ts` `palette.command.export` để tránh lặp chữ `tháng` thành `Xuất Excel Báo cáo {month}`, cùng hướng cho `team-view.ts`); ước ~10 dòng sản phẩm + i18n / ~15 dòng test.
```

```
ID: NER7-E4
Mức · trục: Low · A
Vị trí: apps/desktop/src/main.tsx:136-154 (`startOverOn`), apps/desktop/src/setup/SetupScreen.tsx:89-91
Tình trạng: CONFIRMED (chạy probe Playwright `C:\workspace\dr7-neon\neon\E\probe2.mjs` Probe 1B trên bản web cổng 4473: `titleVi: "Cài đặt · Heritas L-CRM"`, sau khi bấm chọn English ở bước 1 `langEn: "en"` nhưng `titleEn: "Cài đặt · Heritas L-CRM"`)
Mô tả: Khi mở **Thiết lập lại từ đầu** từ Cài đặt, tiêu đề trang (`document.title`) và tiêu đề cửa sổ exe (`appWindow.setTitle`, hiển thị trên thanh tiêu đề gốc Windows 11) vẫn giữ nguyên `"Cài đặt · Heritas L-CRM"` suốt cả 3 bước wizard, kể cả khi người dùng đã chuyển bước 1 sang English (toàn màn là tiếng Anh `"Starting over"` nhưng thanh tiêu đề cửa sổ vẫn là tiếng Việt).
Tái hiện:
1. Mở `#/settings` (giao diện tiếng Việt, `document.title === "Cài đặt · Heritas L-CRM"`).
2. Vào **Thiết lập lại…**, gõ `THIẾT LẬP LẠI`, bấm **Thiết lập lại**.
3. Ở bước 1 của `SetupScreen`, chọn **English**: `document.documentElement.lang` đổi thành `"en"`, toàn màn chuyển sang `"Starting over / Which data..."`, nhưng `document.title` vẫn là `"Cài đặt · Heritas L-CRM"` cho tới khi bấm **Get started**.
Cùng mẫu: Đã kiểm toàn bộ nơi đặt `document.title` và `setTitle` trong `apps/desktop/src/`: chỉ `AppShell.tsx:86-88` (`useScreenFocus`) đặt tiêu đề cửa sổ; `SetupScreen` (cả lúc mở lần đầu lẫn khi `startOverOn` đè lên `<App>`) không cập nhật tiêu đề theo màn và ngôn ngữ đang chọn.
Chặn phát hành: không, vì mức Low ở trục A (chỉ sai tiêu đề cửa sổ trong lúc wizard Thiết lập lại từ đầu đang mở; khi bấm Quay về hay Bắt đầu thì tiêu đề cập nhật lại đúng).
Hướng sửa: Đặt `document.title` và `appWindow?.setTitle` trong `SetupScreen` theo ngôn ngữ bước 1 (vd. `joinParts([say('setup.restart.title'), say('app.title')])` hoặc `say('app.title')`), và khôi phục tiêu đề cũ khi `onBack` chạy; ước ~10 dòng sản phẩm / ~10 dòng test.
```

## 3. Kịch bản đã thử

- Chạy toàn bộ 40 file unit test của gói E (`node node_modules/vitest/vitest.mjs run ...`): **40/40 file, 390/390 test xanh** (7.99s).
- **Probe 1 & 1B (`probe.mjs`, `probe2.mjs`) — Chuỗi Thiết lập lại từ đầu (`startOverOn`) trên `<App>` ẩn:** mở từ `#/settings`, nhấn `Ctrl+K` (không mở Ô lệnh nhờ `<dialog>` modal chặn: `paletteOpen = 0`), đổi bước 1 sang English (ghi nhận `NER7-E4`: `document.title` giữ `"Cài đặt · Heritas L-CRM"`), bấm Quay về (khôi phục `lang="vi"` sạch), rồi chạy hết luồng English + USD + Sample data → Get started (mở `#/overview` bằng English + USD, `toolbarSub` đúng chuẩn Y07/Y10, không sót chữ tiếng Việt ở sidebar/toolbar, 0 lỗi console).
- **Probe 2B (`probe2.mjs`) — Chuỗi xóa team → khôi phục ở Thùng rác → bấm Hoàn tác tạo thông báo đỏ → mở Thiết lập lại từ đầu:** xác nhận `NER7-E2` (thông báo lỗi đỏ tiếng Việt bị portal lên trên `<dialog>` của `SetupScreen` và vẫn ở đó khi chọn English ở bước 1).
- **Probe 3 (`probe.mjs`) — English + USD ở cửa sổ hẹp `1100 × 700`:** kiểm tra Ô lệnh (xác nhận `NER7-E3`: `"Export Reports of 09/2026 to Excel"`, gõ `"september"` ra `[]`), kiểm tra viên Heads-up & TodayPanel, và quét tràn ngang (`scrollWidth > clientWidth`) trên cả 7 màn chính (`overview`, `appointments`, `customers`, `forecast`, `reports`, `team`, `settings`) — **0 tràn ngang, 0 lỗi console**.
- **Probe 4 (`probe.mjs`) — `MoneyField` (`formRefusal` / `meantOffer`) với các ca số 0 lỗi định dạng ở VND và EUR (`0,0`, `0.00`, `0.000`, `0 Mil`, `0 tr`, `0,000`, `1.500`):** khớp đúng quyết định Owner 19/12/2026 và `money-view.test.ts` (không gợi ý cách viết ra 0; câu lỗi tự đủ nghĩa; EUR hiện guide và `"If you meant €1,500.00:"`).
- **Probe 5 (`probe.mjs`) — Chuỗi "Mở" (View Transitions, bật chuyển động `reducedMotion: 'no-preference'`) 2 tầng + nhấp đúp nhanh (`dblclick`):** `Team & nhân sự` → `dblclick` RM → `Trang RM` → KH → `Hồ sơ KH` → `dblclick` quay lại `Trang RM` → quay lại `Team & nhân sự` — chuyển cảnh sạch, không kẹt `data-open` trên `<html>`, không mất đường quay lại, 0 lỗi console.
- **Probe 6 (`probe.mjs`) — Ô lệnh chạy "Sao lưu ngay" từ `#/settings/language`:** nhấn `Ctrl+K`, gõ `sao luu`, Enter → chuyển về `#/settings` (tab Dữ liệu) và tự tải file `project2c-20261226-2335.p2cbackup` đúng 1 lần, 0 lỗi console.
- **Probe 7 & 7B (`probe.mjs`, `probe2.mjs`) — Viên Heads-up ở English + USD (lịch không giờ và hết lịch hôm nay):** xác nhận `"today, no time set"` và `"No more appointments today · next Wed 16/09 08:30"` (khớp Y03 chỗ hẹp giữ số).
- **Probe 8 (`probe2.mjs`) — Viên "Lưu ý" + Che tên KH + điều hướng Cần làm:** bật che tên, mở bảng Hôm nay (mọi tên KH và `title` đều ở dạng chữ cái đầu, 0 tên lọt); bấm `"n buổi chưa ghi kết quả"` (sang `#/appointments`); bấm `"n lịch tuần này thiếu case size"` (sang `#/forecast` mở sẵn danh sách lịch thiếu, `missingDialogOpen: 1`).
- **Probe 9 (`probe3.mjs`) — Chuỗi `ScopePicker` + `RmPicker` qua nhiều màn:** chọn `Cả team Bình Minh` ở Lịch hẹn → thu hẹp sang `Bùi Kim Hùng` ở dải RM → sang Tổng quan (vẫn là `Team Bình Minh`, không bị thu hẹp ngầm theo RM) → quay lại Lịch hẹn (giữ nguyên `Team Bình Minh → Bùi Kim Hùng`).
- **Probe 10 (`probe3.mjs`) — Ô lệnh ở English + USD khi bật Che tên KH:** gõ tên thật `"Mia"` tìm đúng KH, hiển thị và `title` đều che (`M. A. B.`), không tô `<mark>` tên; gõ chuỗi không khớp `"NoSuchCustomerName"` ra `•••` kèm `sr-only` `"hidden"`, không lọt chuỗi tìm vào DOM trạng thái trống.
- **Probe 11 (`probe3.mjs`) — Đổi ngôn ngữ 2 chiều (`vi` → `en` → `vi`) trên dữ liệu VND:** tải lại đều quay đúng `#/settings/language`, `document.documentElement.lang` và `localStorage['p2c.language']` khớp, 0 lỗi console.
- **Probe 13 (`probe4.mjs`) — Đổi ngôn ngữ khi `Settings → Data` đang đọc file backup:** xác nhận `NER7-E1` (trang tải lại ngay sang English mà không chặn bằng `"Chưa đổi được ngôn ngữ"`).

## 4. File trong danh sách không đọc kỹ và vì sao

- **Toàn bộ 55/55 file sản phẩm** trong `files-E.txt` (cả file mới sau `5b1328a` lẫn 6 file cũ 0 dòng mới) đều đã đọc từng dòng.
- **File test (40 file trong `files-E.txt`):** đã đọc chi tiết 13 file test gắn với vùng rủi ro cao / PR một bên review (`heads-up.test.ts`, `HeadsUp.test.tsx`, `background-jobs.test.ts`, `toast-queue.test.ts`, `trash-undo.test.ts`, `command-palette.test.ts`, `scope.test.ts`, `CloseGuard.test.tsx`, `money-view.test.ts`, `MoneyField.test.tsx`, `settings-language-view.test.ts`, `date-range.test.ts`, `date-text.test.ts`); 27 file test còn lại (`name-mask.test.ts`, `backup-file-view.test.ts`, `ui-datatable.test.tsx`, `scope-menu.test.ts`, `ui-period-panel.test.tsx`, `platform.test.ts`, `ui-state-note.test.tsx`, `startup-error.test.ts`, `routes.test.ts`, `block-reload.test.ts`, `ui-menu.test.tsx`, `period-labels.test.ts`, `team-rm-table.test.ts`, `period-scope.test.ts`, `StartupError.test.tsx`, `ui-toast.test.tsx`, `classes.test.ts`, `ui-button.test.tsx`, `screen-bar.test.ts`, `i18n-node.test.ts`, `open-link.test.ts`, `search-rank.test.ts`, `SaveWarning.test.tsx`, `Sidebar.test.tsx`, `close-guard.test.ts`, `screen-error.test.ts`, `ui-choices.test.tsx`) chỉ chạy toàn bộ qua Vitest CLI (xanh 100%) thay vì đọc từng dòng vì đã đọc thẳng từng dòng file sản phẩm tương ứng và không thấy nghi vấn logic hay test hở ở các vùng đó.

## 5. Trục đã xét mà không thấy gì

- **D (Dữ liệu):** Đã đọc toàn bộ luồng `CloseGuard.tsx` / `close-guard.ts`, `SaveWarning.tsx`, `StartupError.tsx` / `startup-error.ts`, `trash-undo.ts`, `backup-file-view.ts`, `main.tsx` (`startOverOn`, `appOn`) đối chiếu với `persist-queue.ts`, `app-data.ts` và `trash-view.ts` (`restoreRow`). Không thấy đường mất dữ liệu, hỏng file hay bỏ qua lỗi lưu khi đóng cửa sổ / hoàn tác.
- **S (An toàn ở ranh giới):** Đã kiểm `block-reload.ts` (chặn F5/Ctrl+R/⌘R/Back/Forward/contextmenu ngoài ô nhập), `NameMask.tsx` / `name-mask.ts` (không lọt tên KH hay chuỗi tự gõ vào DOM / `title` / `aria-label` ở `HeadsUp`, `CommandPalette`, `trash-undo`, `SettingsLanguage`), `backup-file-view.ts` (chặn file vượt trần `MAX_BACKUP_BYTES` trước khi đọc), `i18n-node.ts` và `toast-queue.ts` (`boldSlot` tách slot trước khi điền giá trị), `routes.ts` (`decodeURIComponent` bắt lỗi, chỉ nhận route hợp lệ). Không phát hiện lỗ hổng vượt ranh giới hay rò tên khi bật che tên.
- **G (Guardrail AI):** Không thuộc trọng tâm gói E; đã kiểm tương tác giữa `background-jobs.ts` / `HeadsUp.tsx` / `settings-language-view.ts` với `ai-jobs.ts` và `packages/ai/src/run.ts` (hủy phân tích AI thả job `HeadsUp` ngay khi `Promise.race` trả `cancelled`, `ai.jobs` giữ `cancelled: true` cho đến khi runner rảnh nên không lặp dòng trong `runningWork`, không gọi AI khi bị khóa). Không thấy lỗi.
- **P (Hiệu năng):** Đã kiểm `HeadsUp.tsx` (`useOpenAppointments` chỉ đọc `listOpenAppointments` theo ngày và chỉ tính `missingCaseSize` khi bảng Hôm nay mở; `useMinute` giữ nguyên object `Date` trong cùng phút), `CommandPalette.tsx` (`useMemo` cho `customerIndex`), và xác nhận toàn bộ 390 unit test chạy trong 7.99s. Không đo thấy bất thường hiệu năng mới.
- **T (Test xanh khi code sai):** Đã rà 13 file test lõi của gói E (không tính mục `HeadsUp.tsx:91` đã có trong `known.md`). Các ca test cho `toast-queue`, `background-jobs`, `trash-undo`, `money-view`, `MoneyField`, `CloseGuard`, `scope`, `settings-language-view`, `heads-up` đều phủ sát hợp đồng hành vi; không thấy lỗi test hở mới đáng ghi.

## 6. Bảng đếm mức × trục

| Mức \ Trục | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Low | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 0 | **4** |
| **Tổng** | **0** | **0** | **0** | **1** | **1** | **0** | **2** | **0** | **4** |

## 7. Kết thúc phiên & Tự khai

- **`git status --short` cuối phiên:** *(rỗng)*
- **Giờ xong:** 2026-12-26 23:45:11 +07:00

**Tự khai:**
- Mạng / GitHub / web đã dùng: không dùng mạng ngoài, không tìm web, không mở GitHub, không chạy `gh` hay lệnh `git` có mạng; chỉ dùng `http://localhost:4473` nội bộ cho bản web probe với `context.route` chặn mọi request ngoài `localhost` / `127.0.0.1` và thay `window.open`.
- Đọc hay ghi ngoài `C:\workspace\dr7-neon`: không đọc và không ghi bất kỳ file nào ngoài `C:\workspace\dr7-neon` (và runtime Node / Microsoft Edge cài sẵn); chỉ ghi `C:\workspace\dr7-neon\neon\E.md` và các script probe tạm trong `C:\workspace\dr7-neon\neon\E\`.
- Nguyên văn `git status --short` cuối phiên: *(rỗng — không có dòng xuất nào)*
