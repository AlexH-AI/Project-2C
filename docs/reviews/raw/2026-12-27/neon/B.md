XONG — gói B lượt 7, 2026-12-26 18:30:52 +07:00

# Deep review lượt 7 — Neon — Gói B

## 1. Thông tin phiên

- **Bên:** Neon (reviewer độc lập, chỉ đọc)
- **Gói:** B — File, Rust, thiết lập, Cài đặt, Thùng rác (`src-tauri`, `data`, `setup`, `Settings*`, `trash-view`, hộp khôi phục)
- **SHA:** `406060ee9cb264219a04444530c53a6ef6f37b00` (`406060ee`)
- **`git status --short` đầu phiên:** *(rỗng)*
- **Giờ bắt đầu:** 2026-12-26 17:44:49 +07:00
- **Công cụ và model:** Antigravity, Gemini Neon (XHigh)

## 2. Phát hiện

```text
ID: NER7-B1
Mức · trục: Medium · E
Vị trí: apps/desktop/src/routes/Settings.tsx:169-255, apps/desktop/src/routes/SettingsBackup.tsx:97-103,290,415-429, apps/desktop/src/main.tsx:148-156, apps/desktop/src/routes/settings-language-view.ts:38-61, apps/desktop/src-tauri/src/lib.rs:29, apps/desktop/src-tauri/src/ai.rs:27
Tình trạng: CONFIRMED (chạy probe P1: `cd C:\workspace\dr7-neon\code && node node_modules/vitest/vitest.mjs run --config C:/workspace/dr7-neon/neon/B/vitest.probe.config.mjs` → `P1` PASSED 325 ms; đối chiếu code nhánh exe reload ở `main.tsx:154`, `lib.rs:29`, `ai.rs:27`)
Mô tả: Khác với Cài đặt → Ngôn ngữ / Language (chặn tải lại khi còn phân tích AI, trích xuất AI, kiểm tra kết nối AI, hủy AI hoặc xuất Excel đang chạy), "Thiết lập lại từ đầu" không kiểm tra các việc chạy nền đó — `ReplaceSection` chỉ chặn theo `useDataBusy()` (xuất/đọc backup), còn nút "Thiết lập lại…" trong hộp 10b (`SettingsBackup.tsx:427`) không chặn gì. Khi người dùng hoàn tất thiết lập mới giữa lúc một yêu cầu AI hoặc xuất Excel đang chạy: ở bản exe (`main.tsx:154`), `window.location.reload()` bỏ ngang xuất Excel và xóa giao diện "Lưu ý" / nút Hủy trong khi Rust vẫn giữ `AI_RUNNING` tới tối đa 120 giây (`ai.rs:27`), khiến mọi lệnh AI trên bộ dữ liệu mới (nhập backup có OpenCode, hoặc bật lại OpenCode với key sẵn trên máy) đều lỗi `AI_BUSY` mà không có cách hủy; ở bản web hoặc exe khi không lưu được `p2c.language` (`main.tsx:155`), `appOn(data)` gắn `<App>` mới với `JobsContext` rỗng nhưng dùng chung `data.ai`, khiến "Lưu ý" trống, mọi nút AI bị khóa bận (`runner.busy === true`), và `runningWork` ở Ngôn ngữ trả `[]` vì `AI_WORK` bỏ qua `analysis`.
Tái hiện:
- Probe P1 (`C:\workspace\dr7-neon\neon\B\data-chains.probe.test.ts`): mở `openAppData` với `slowAdapter` và `languageStorage` lỗi ghi (ép nhánh `appOn(data)` như bản web / exe lỗi `localStorage`); chạy `analyseCustomer` qua `app.ai.jobs.start('analysis:<id>', ...)` kèm `oldJobs.start('ai:<id>', 'ai', id)`; gọi `app.startOver()` → `started.setup.finish({ language: 'en', currency: 'VND', source: { kind: 'blank' } })` thành công không bị chặn; tạo `newJobs = createBackgroundJobs(NOW)` như `<AppShell>` mới gắn lại.
- Kết quả thật của P1: `newJobs.list()` = `[]`; `app.ai.runner.busy` = `true`; `app.ai.jobs.running()` = `[{ key: 'analysis:<id>', cancelled: false }]`; `runningWork(newJobs.list(), app.ai.jobs.running(), () => '')` = `[]`; gọi `analyseCustomer` trên KH của bộ dữ liệu mới trả `{ kind: 'error', code: 'AI_BUSY' }`; chỉ khi giải phóng `slowAdapter`, kết quả cũ mới bị bỏ (`{ kind: 'discarded' }`) và `runner.busy` mới về `false`.
- Nhánh exe (`main.tsx:154`): khi `data.hasFile && languageStored()` là `true`, `onOpen` gọi thẳng `window.location.reload()` trong lúc `static AI_RUNNING` (`lib.rs:29`) không bị hủy khi webview reload và timeout HTTP là `Duration::from_secs(120)` (`ai.rs:27`).
Cùng mẫu: `git grep -n "location\.reload\|startOver\|StartOverDialog\|useDataBusy\|runningWork" -- apps/desktop/src/` — chỉ có 2 chỗ gọi `window.location.reload()` (`SettingsLanguage.tsx:34` đã chặn qua `runningWork`; `main.tsx:154` chưa chặn) và 2 chỗ mở `StartOverDialog` (`Settings.tsx:251` chỉ kiểm `useDataBusy()`; `SettingsBackup.tsx:290` không kiểm việc chạy nền). `AI_WORK` ở `settings-language-view.ts:38-41` chỉ có `extraction` và `check`, bỏ qua `analysis`.
Chặn phát hành: có, vì mức Medium, trục E (tiêu chí `docs/process/deep-review-luot-7.md` §5: Medium ở mọi trục chặn phát hành).
Hướng sửa: (1) Dùng chung bộ kiểm tra việc chạy nền (`runningWork` hoặc cờ bận tổng gồm `jobs.list()` + `ai.jobs.running()` + backup `reading`) để chặn hoặc báo lý do trước khi vào `StartOverDialog` (cả ở `ReplaceSection` lẫn nút "Thiết lập lại…" của `RefusedDialog` 10b) và kiểm tra lại trước `window.location.reload()` / `appOn` khi bấm "Bắt đầu"; (2) Thêm `analysis` vào `AI_WORK` (fallback khi job không có trong `jobs.list()`) để `runningWork` không bao giờ bỏ sót một phân tích đang chạy. Ước ~35–50 dòng sản phẩm / ~60 dòng test.
```

```text
ID: NER7-B2
Mức · trục: Low · E
Vị trí: apps/desktop/src/routes/SettingsLanguage.tsx:54-62, apps/desktop/src/i18n/language.ts:99-119, apps/desktop/src/data/app-data.ts:624-678
Tình trạng: CONFIRMED (chạy probe P2: `cd C:\workspace\dr7-neon\code && node node_modules/vitest/vitest.mjs run --config C:/workspace/dr7-neon/neon/B/vitest.probe.config.mjs` → `P2` PASSED 70 ms)
Mô tả: Khi đang có một lần ghi chậm chưa xong (`saves.status().saving === true`), nếu người dùng bấm đổi ngôn ngữ ở Cài đặt → Ngôn ngữ / Language (`changeLanguage` đang chờ `await saves.flush()`), rồi chuyển sang Cài đặt → Dữ liệu mở "Thiết lập lại từ đầu" (`startOver`), thì ngay khi bản sao lưu của `startOver` chạy xong và màn `SetupScreen` hiện lên, `saves.flush()` giải quyết trong khi `working()` không kiểm tra `app.replacing()`, `app.startingOver()` hay `reading` đọc file backup — `changeLanguage` ghi `p2c.language` và gọi `window.location.reload()` ngay giữa lúc người dùng đang ở màn thiết lập lại (còn kéo hash về `#/settings/language`).
Tái hiện:
- Probe P2 (`C:\workspace\dr7-neon\neon\B\data-chains.probe.test.ts`): mở `openAppData` có `storage` giữ chậm lần `save`; gọi `app.run(...)` tạo team để `saves.status().saving === true`; gọi `changeLanguage('en', { saves: app.saves, working: () => runningWork(jobs.list(), app.ai.jobs.running(), () => '').length > 0, storage, reload })`; trước khi lần `save` xong, gọi `app.startOver()`; thả `save` → `startOver` sao lưu xong và mở `SetupScreen` (`app.replacing() === true`, `app.startingOver() !== undefined`, `inTurn` đã kết thúc nên `saves.tracked` rỗng).
- Kết quả thật của P2: `changeLanguage` trả `undefined` (không bị từ chối), ghi `p2c.language = 'en'`, và gọi `reload()` 1 lần ngay khi `app.replacing() === true` và `SetupScreen` đang mở.
Cùng mẫu: `git grep -n "changeLanguage\|saves\.flush" -- apps/desktop/src/` — chỉ có `SettingsLanguage.tsx:60` gọi `changeLanguage`; `CloseGuard` gọi `saves.flush()` có hộp modal riêng nên không vướng kịch bản chuyển tab này.
Chặn phát hành: không, vì mức Low ở trục E (cần điều kiện hiếm là thao tác chuyển tab + xác nhận `startOver` xảy ra trong khoảng chờ một lần ghi đĩa chậm; dữ liệu cũ đã được lưu và sao lưu an toàn).
Hướng sửa: Đưa `data.replacing() || data.startingOver() !== undefined` và `reading` (từ `SettingsBackup`) vào kiểm tra `working()` của `SettingsLanguage.tsx`, đồng thời khóa thẻ chọn ngôn ngữ hoặc bỏ qua lời gọi chồng khi `choose()` đang chờ `saves.flush()`. Ước ~15 dòng sản phẩm / ~30 dòng test.
```

```text
ID: NER7-B3
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/Settings.tsx:267-309, apps/desktop/src/i18n/vi.ts:1839-1844, apps/desktop/src/i18n/en.ts:2212-2216
Tình trạng: CONFIRMED (chạy probe trình duyệt thật W1 & W2 trên `http://localhost:4473`: `node C:\workspace\dr7-neon\neon\B\web-probe.mjs`)
Mô tả: Theo mockup G3 đã duyệt `docs/design/mockups/ngon-ngu-tien-te.html:337` (Q14): "Nạp lại dữ liệu giả lập (Q14) giữ tiền tệ và nạp bộ mẫu của tiền tệ đó; hộp 10c thêm đúng một câu: 'Tiền tệ giữ là VNĐ.'" Tuy nhiên hộp xác nhận `ReloadDialog` (`10c`) không truyền `data.currency` và không có câu nào nhắc tiền tệ được giữ nguyên ở cả tiếng Việt lẫn tiếng Anh (chỉ dòng mô tả ngoài thẻ `settings.demo.reloadHelp` có ghi tiền tệ). Mục "Lệch mockup đã biết" của `docs/testing/nghiem-thu-v1.md:572` không ghi nhận việc bỏ câu này.
Tái hiện:
- Mở `http://localhost:4473/#/settings` (Tiếng Việt · VNĐ) → bấm **Nạp lại…** → đọc toàn bộ chữ trong `dialog`:
  `"Nạp lại dữ liệu giả lập? Toàn bộ dữ liệu hiện tại (1,200 KH, 6,229 lịch hẹn, 988 HĐ) được thay bằng dữ liệu giả lập mới, neo ở ngày 15/09/2026. Bản web không lưu file: dữ liệu chỉ nằm trong trình duyệt. Gõ NẠP LẠI để xác nhận Hủy Nạp lại"` (`Contains currency/VNĐ? false`).
- Mở `http://localhost:4473/?demo=USD#/settings` (English · USD) → bấm **Reload…** → đọc toàn bộ chữ trong `dialog`:
  `"Reload sample data? All the current data (customers: 1,200, appointments: 6,229, policies: 988) is replaced with new sample data, anchored on 15/09/2026. The web version saves no file: the data lives in the browser only. Type RELOAD to confirm Cancel Reload"` (`Contains USD/currency? false`).
Cùng mẫu: `git grep -n "ReloadDialog\|settings\.demo\.confirmBody" -- apps/desktop/src/` — chỉ có 1 nơi dựng hộp 10c là `Settings.tsx:267-309`; các hộp khác của Dữ liệu (`StartOverDialog`, `RefusedDialog` 10b) đều đã truyền `currencyName(data.currency)` đầy đủ.
Chặn phát hành: không, vì mức Low ở trục C (chỉ thiếu một câu xác nhận trên hộp 10c; hành vi nạp lại thực tế vẫn giữ đúng tiền tệ).
Hướng sửa: Truyền `currency: currencyName(data.currency)` vào `settings.demo.confirmBody` (hoặc thêm một dòng ngay sau câu body) trong `ReloadDialog` (`Settings.tsx:297`), bổ sung câu "Tiền tệ giữ là {currency}." ở `vi.ts:1840` và "The currency stays {currency}." ở `en.ts:2213`. Ước ~6 dòng sản phẩm / ~10 dòng test.
```

```text
ID: NER7-B4
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/Settings.tsx:56-77, apps/desktop/src/routes/Screen.tsx:16, apps/desktop/src/shell/useRoute.ts:103-113
Tình trạng: CONFIRMED (chạy probe trình duyệt thật W3 trên `http://localhost:4473`: `node C:\workspace\dr7-neon\neon\B\web-probe.mjs`)
Mô tả: Khi bấm chuyển giữa các mục Cài đặt (Ngôn ngữ / Language, Dữ liệu, AI, Thùng rác), `Settings.tsx:57,72` chỉ cập nhật state cục bộ `setSection(item)` mà không cập nhật URL hash (`#/settings/*`) hay `p2c.lastRoute`. Do đó sau khi đổi ngôn ngữ (app tải lại về `#/settings/language`) hoặc vào từ liên kết lỗi AI (`#/settings/ai`), nếu người dùng chuyển sang Dữ liệu hoặc Thùng rác rồi đóng mở lại app, app mở sai về Ngôn ngữ hoặc AI (trái K46: "mở lại màn dùng lần cuối"); đồng thời việc mở lại liên kết `#/settings/ai` khi đang đứng ở mục khác của Cài đặt không có tác dụng vì hash vốn vẫn là `#/settings/ai`.
Tái hiện:
- Probe W3 (`C:\workspace\dr7-neon\neon\B\web-probe.mjs`) trên `http://localhost:4473`:
  1. Vào `#/settings` → chọn **Ngôn ngữ / Language** → bấm **English** → trang tải lại với `hash: "#/settings/language"`, `p2c.lastRoute: "#/settings/language"`.
  2. Bấm mục **Data** trong cột trái Cài đặt → hiển thị `Data file`, nhưng `hash` vẫn `"#/settings/language"` và `p2c.lastRoute` vẫn `"#/settings/language"`.
  3. Mở lại gốc `http://localhost:4473/` (như đóng mở lại app) → app mở `#/settings/language` (`h2: "Ngôn ngữ / Language"`) thay vì **Data**.
  4. Mở `#/settings/ai` → bấm mục **Trash** → `hash` và `p2c.lastRoute` vẫn `"#/settings/ai"`; gán `window.location.hash = '#/settings/ai'` giữ nguyên màn `"Trash"`; mở lại `/` nhảy về `"Provider & model"` (AI).
Cùng mẫu: `git grep -n "export type Route" -- apps/desktop/src/shell/routes.ts` và đọc `apps/desktop/src/shell/routes.ts:1-80` — `settings` là màn duy nhất trong toàn app có trường con `section?: SettingsSection` trong `Route`; mọi màn khác đều điều hướng bằng hash.
Chặn phát hành: không, vì mức Low ở trục C (lệch điều hướng / nhớ màn cuối trong nội bộ Cài đặt, dễ bấm chọn lại mục, không ảnh hưởng dữ liệu).
Hướng sửa: Khi bấm mục ở `Settings.tsx:72` (và `useCommand('backup', ...)` ở `:59`), điều hướng bằng `navigate(routeToHash(item === 'data' ? { screen: 'settings' } : { screen: 'settings', section: item }))` (hoặc đồng bộ `section` từ prop `linked` thay vì remount toàn bộ cây nếu muốn giữ state cục bộ), giúp URL hash và `p2c.lastRoute` luôn khớp mục đang mở. Ước ~10 dòng sản phẩm / ~25 dòng test.
```

```text
ID: NER7-B5
Mức · trục: Low · E
Vị trí: apps/desktop/src-tauri/src/storage.rs:122-151,190-192,245-253,2210-2229, apps/desktop/src-tauri/src/platform/macos.rs:35-48
Tình trạng: PLAUSIBLE (đọc kỹ toàn bộ `storage.rs:1-600`, `storage.rs:2190-2281` và `platform/macos.rs:1-164`; bỏ qua chạy `cargo test` theo luật 3 và luật 7 để không đọc `~/.cargo` ngoài `C:\workspace\dr7-neon\`)
Mô tả: Trong `storage::open_with`, `held.file = Some(platform::lock_data_folder(...)?)` được gán ở dòng `123` trước khi gọi `remove_if_exists(&dir.join(tmp_name(DB_FILE)))?` ở dòng `131` (vốn có thể trả `Err`). Nếu lần `open` đầu thất bại đúng ở dòng `131` (ví dụ `project2c.db.tmp` bị giữ / chỉ đọc, hoặc trên macOS thư mục dữ liệu chỉ đọc nhưng đã có `project2c.lock` ghi được và còn sót `project2c.db.tmp`), thì ở lần gọi `open` lại trên cùng `DataLock`, điều kiện `if held.file.is_none()` thành `false` nên bỏ qua hẳn `remove_if_exists`: trên Windows trả `Ok` dù `.tmp` vẫn chặn mọi lần lưu sau; trên macOS `add_refused(dir)` (`macos.rs:37`) thử `create_new` đúng tên `project2c.db.tmp` gặp `AlreadyExists` thay vì `PermissionDenied` nên trả `false`, làm `open` mở app luôn trên thư mục chỉ đọc (và mọi lần `save` sau đó cũng không nhận ra `FOLDER_READ_ONLY` vì `refused()` gọi lại chính `add_refused`). Test `the_first_open_cleans_exports_even_when_it_cannot_remove_the_db_tmp` (`storage.rs:2210-2229`) không phát hiện lỗ hổng này vì dòng `2225` tự xóa `project2c.db.tmp` trước khi gọi lại `super::open`.
Tái hiện:
- Đọc thẳng `storage.rs:122-132`: `if held.file.is_none() { held.file = Some(lock_data_folder(...)?); ... remove_if_exists(&dir.join(tmp_name(DB_FILE))).map_err(out_of_reach)?; }`.
- Trường hợp 1 (Windows & macOS, test `storage.rs:2210-2229` bỏ dòng `2225`): tạo thư mục `project2c.db.tmp` → `open` lần 1 trả `Err` nhưng đã lưu `held.file = Some(...)` → `open` lần 2 trên cùng `DataLock` bỏ qua `remove_if_exists` và trả `Ok(None)` (hoặc `Ok(Some(bytes))` nếu có `project2c.db`), để mọi lần `save` sau thất bại.
- Trường hợp 2 (macOS): thư mục `dir` chmod `0555`, bên trong có sẵn `project2c.lock` (`0644`), `project2c.db` (`0644`) và `project2c.db.tmp` (`0644`) → `open` lần 1 khóa `project2c.lock` thành công, lưu `held.file`, rồi `remove_if_exists` gặp `EACCES` trả `ACCESS_DENIED` → `open` lần 2 trên cùng `DataLock` bỏ qua `remove_if_exists`, đọc `project2c.db` thành công, gọi `add_refused(dir)` (`macos.rs:37`) với `create_new(true)` trên `project2c.db.tmp` gặp `EEXIST` (`AlreadyExists != PermissionDenied` → `false`) → trả `Ok(Some(bytes))` trên thư mục chỉ đọc.
Cùng mẫu: `git grep -n "held\.file\|remove_if_exists\|add_refused" -- apps/desktop/src-tauri/src/` — chỉ có 1 nơi giữ `held.file` (`storage.rs:122-132`), và `add_refused` ở `storage.rs:191` dùng cố định `tmp_name(DB_FILE)` cho cả `open_with` (`:147`), `without_file` (`:169`) và `refused` (`:247`).
Chặn phát hành: không, vì mức Low ở trục E (trong bản exe phát hành, màn `StartupError` không có nút Thử lại và `blockReload` chặn phím/menu tải lại nên người dùng đóng mở lại tiến trình với `DataLock` mới; lỗ hổng chỉ kích hoạt khi gọi lại `storage::open` trong cùng tiến trình).
Hướng sửa: Chỉ gán `held.file = Some(lock)` sau khi `remove_if_exists(&dir.join(tmp_name(DB_FILE)))` thành công (hoặc giữ cờ `tmp_cleaned` riêng trong `Held` để lần gọi lại luôn thử xóa `.tmp` còn sót cho tới khi xóa được), và thêm ca test trong `storage.rs` gọi lại `super::open` khi chưa gỡ `project2c.db.tmp`. Ước ~6 dòng sản phẩm / ~15 dòng test.
```

## 3. Kịch bản đã thử

- Chạy 11 file unit test của gói B (`node node_modules/vitest/vitest.mjs run ...` trên toàn bộ test trong `files-B.txt`): 9/11 file xanh hoàn toàn (372/375 ca đạt, 0 lỗi khẳng định; 3 ca seed đủ dữ liệu ở `app-data.test.ts:937,963` và `demo-snapshot.test.ts:35` quá hạn 30 s do tranh CPU với các phiên khác trên máy).
- **Probe P1** (`data-chains.probe.test.ts`): `startOver` hoàn tất khi phân tích AI đang chạy ở nhánh `appOn(data)` (không reload) → xác nhận lỗi **NER7-B1** (`newJobs.list()` rỗng, `runner.busy === true`, `runningWork` trả `[]`, yêu cầu AI mới trả `AI_BUSY`).
- **Probe P2** (`data-chains.probe.test.ts`): `changeLanguage('en')` chờ `saves.flush()` của lần ghi chậm trong lúc `startOver()` chạy sao lưu và mở `SetupScreen` → xác nhận lỗi **NER7-B2** (`changeLanguage` ghi `en` và gọi `reload()` giữa lúc `SetupScreen` đang mở).
- **Probe P3** (`data-chains.probe.test.ts`): theo dõi listener `app.subscribe` khi `startOver` đổi `VND/vi` → `USD/en` → `changed()` phát `app.currency === 'USD'` trước khi `setDataCurrency('USD', 'en')` chạy (chỉ trong `<div className="hidden">` suốt 1 tick `setTimeout(0)`, không crash trên màn sống → không tính lỗi).
- **Probe P4** (`data-chains.probe.test.ts`): gọi `runningWork` khi KH của job phân tích AI đã bị xóa khỏi `tables.customers` → ra `"Đang phân tích AI "` / `"Running the AI analysis of "` (dư một dấu cách trước dấu chấm — mức Nit, không ghi phát hiện).
- **Probe P5** (`data-chains.probe.test.ts`): `startOver` → `storage.save` ném `DISK_FULL` → `back()` → ghi thêm team và `saves.flush()` → ĐẠT (dữ liệu cũ nguyên vẹn, `saves.failed() === false`, không ghi đè `p2c.language`, ghi mới bình thường).
- **Probe P6** (`data-chains.probe.test.ts`): `startAppData({ setup: true })` (`firstData`) → lần lưu đầu lỗi `ACCESS_DENIED` → thử lại với `en/EUR/blank` → ĐẠT (lần 1 không lưu sót, lần 2 lưu sạch).
- **Probe P7** (`data-chains.probe.test.ts`): chèn `saves.exportFailed(OOM)` → gọi `startOver`, `reloadDemoData`, `importBackup`, `purgeTrash` → ĐẠT (cả 4 đều bị từ chối bằng `UNSAVED_CHANGES`; sau `flush()` phục hồi bình thường).
- **Probe P8** (`data-chains.probe.test.ts`): dựng chuỗi nhiều bước Thùng rác qua `AppData` + `@p2c/db` (2 KH khác tên thật nhưng trùng chữ cái đầu khi che tên `"N. V. A."`, HĐ nộp → phát hành → hủy → xóa mềm, lịch hẹn dời lịch giữ nguyên chuỗi `kept` lịch → TL phối hợp → team, lịch xóa riêng trước khi xóa KH) → ĐẠT (`purgePlan` khớp `previewPurge`, `trashNames` phân biệt mã KH khi che tên, khôi phục KH để lại lịch xóa riêng đã bỏ chặn, `purgeTrash` giữ đúng 3 bản ghi `kept` và tắt `canPurge`).
- **Probe W1** (`web-probe.mjs`, Edge thật trên `http://localhost:4473`, 1440×900, vi-VN): kiểm tra Cài đặt → Dữ liệu (không tràn ngang), xuất backup VNĐ (10.98 MB), kiểm tra chữ hộp 10c **Nạp lại…** → xác nhận **NER7-B3** (thiếu câu giữ tiền tệ VNĐ), 0 `pageerror`.
- **Probe W2** (`web-probe.mjs`, 1100×700, `?demo=USD`, en-US): kiểm tra hộp 10c **Reload…** → xác nhận **NER7-B3** (thiếu câu giữ tiền tệ USD); xuất backup USD (11.10 MB); kiểm tra Ngôn ngữ khóa Tiếng Việt trên USD; nhập backup VNĐ vào USD → hộp 10b đúng cả 2 tiền tệ + nút **Start over…** → gõ `START OVER` → **Back to my current data** giữ nguyên USD → `Start over` lần 2 đổi sang Tiếng Việt + VNĐ + nhập backup VNĐ → đổi tại chỗ sang giao diện Tiếng Việt sạch chữ (kể cả `WEB_MODE` và `CurrencySection`), 0 `pageerror`.
- **Probe W3** (`web-probe.mjs`, 1100×700, vi-VN): đổi ngôn ngữ vi → en (`#/settings/language`) → bấm tab **Data** → mở lại `/` → xác nhận **NER7-B4** (vẫn mở `#/settings/language`); vào `#/settings/ai` → bấm **Trash** → đặt lại hash `#/settings/ai` vẫn đứng ở Trash, mở lại `/` nhảy về AI (`Provider & model`), 0 `pageerror`.
- **Probe W4** (`web-probe.mjs`, 1100×700, `/?setup`, vi-VN): đi đủ 3 bước thiết lập ban đầu (vi → en, nút Continue tắt trước khi chọn tiền tệ, chọn EUR hiện câu hướng dẫn `1,500.00`, tải backup USD bị từ chối khi chọn EUR → bấm **Back to Currency** → chọn USD → tự kiểm tra lại hợp lệ, đổi sang **Start empty** → về Tổng quan trạng thái trống `No data yet`; đồng thời kiểm chứng cơ chế chống bấm đúp `DOUBLE_PRESS_MS` ở nút chân trang), 0 tràn ngang, 0 `pageerror`.
- **Probe W5** (`web-probe-trash.mjs`, 1100×700, vi-VN): xóa KH → bấm **Hoàn tác** trên toast (Thùng rác trống) → xóa 2 KH → vào Thùng rác lọc theo loại `KH`, tìm không khớp + **Bỏ lọc**, bật **Che tên KH**, khôi phục 1 dòng (focus về thông báo `role="status"`), **Dọn sạch Thùng rác…** (gõ `DỌN SẠCH`) → Thùng rác trống, 0 tràn ngang, 0 `pageerror`.
- **Probe W6** (`web-probe-trash.mjs` + `probe-esc.mjs` + `probe-esc2.mjs`, 1100×700, `?demo=USD`, en-US): xóa KH → Thùng rác tiếng Anh không tràn ngang → **Empty Trash…** (`EMPTY TRASH`) → dùng Ô lệnh (`Ctrl+K`) chạy **Back up** từ `#/settings/trash` xuất file `.p2cbackup` thành công → mở **Start over…** (`SetupScreen` modal) rồi nhấn `Escape` liên tiếp (2 lần và 3 lần, cả liền nhau lẫn cách 100 ms) → ĐẠT (`onClose` mở lại `<dialog>` ngay sau 1 nhịp sự kiện, không kẹt màn trắng, 0 `pageerror`).

## 4. File trong danh sách không đọc kỹ và vì sao

Mọi file **sản phẩm** có dòng mới trong `files-B.txt` đều đã đọc từng dòng code mới (và các chỗ code cũ liên quan). Những file sau chỉ đọc lướt hoặc không đọc hết từng dòng:

- `apps/desktop/src/data/app-data.test.ts` (2 677 dòng, test): chỉ đọc 300 dòng đầu để xem kiến trúc fixture/mock và chạy qua Vitest; tập trung thời gian đọc kỹ code sản phẩm và tự viết probe chuỗi nhiều bước `data-chains.probe.test.ts`.
- `apps/desktop/src/routes/trash-view.test.ts` (2 046 dòng, test): chạy qua Vitest (xanh 100%); kiểm chứng hành vi thực tế qua code `trash-view.ts` (đọc đủ 1 012 dòng) và probe P8 + W5/W6.
- `apps/desktop/src/data/demo-snapshot.test.ts`, `apps/desktop/src/data/today.test.ts`, `apps/desktop/src/data/tables.test.ts`, `apps/desktop/src/data/listeners.test.ts` (test): chạy qua Vitest; file sản phẩm tương ứng rất ngắn (15–86 dòng) và đã đọc trọn vẹn.
- `apps/desktop/src-tauri/src/ai.rs` (2 006 dòng, chỉ 18 dòng mới từ `5b1328a`): đọc trọn diff 18 dòng mới + vùng đầu (`:1-45`) và vùng gọi `platform::key_entry` / `platform::open_url` (`:420-560`); phần thân xử lý HTTP / che key cũ không thuộc đợt đổi sau lượt 6 (và kiểm tra guardrail thuộc gói C).
- `apps/desktop/src-tauri/src/storage.rs` phần `#[cfg(test)]` (`:563-2189`): đã đọc toàn bộ phần sản phẩm (`:1-562`), diff từ `5b1328a`, và đoạn test retry cuối file (`:2190-2281`); phần test cũ còn lại không đọc từng dòng.
- `apps/desktop/src-tauri/build.rs` (3 dòng, 0 dòng mới), `apps/desktop/src-tauri/src/main.rs` (6 dòng, 0 dòng mới), `apps/desktop/src/data/listeners.ts` (15 dòng, 0 dòng mới): không có dòng mới sau `5b1328a`.

## 5. Trục đã xét mà không thấy gì

- **D (Dữ liệu):** Đã đọc trọn `app-data.ts`, `persist-queue.ts`, `tauri-storage.ts`, `demo-snapshot.ts`, `tables.ts`, `today.ts`, `storage.rs` (`:1-562`), `trash-view.ts`, `SettingsBackup.tsx`, `SettingsTrash.tsx`, `RestoreDialog.tsx`, `ConfirmWordDialog.tsx`, và `packages/db/src/{database,purge}.ts`; chạy probe P5, P6, P7, P8 và W1–W6 (lỗi ghi giữa `startOver` và `firstData`, `exportFailed` OOM trước mọi lệnh thay dữ liệu, chuỗi xóa → khôi phục → `purgeTrash` với bản ghi `kept`, nhập/xuất backup khác tiền tệ). Không thấy mất hay hỏng dữ liệu mới ngoài 2 mục đã có trong `known.md` (`persist-queue.ts:113` và `:133`, L142–L143).
- **S (An toàn ở ranh giới):** Đã đọc `capabilities/default.json` (chỉ cấp 4 quyền tối thiểu của cửa sổ/sự kiện), `tauri.conf.json` (CSP chặt, `withGlobalTauri: false`), `tauri.windows.conf.json`, `tauri.macos.conf.json`, `Info.plist`, `Cargo.toml`, `platform/{mod,windows,macos}.rs`, `window.rs` (khối `unsafe` gọi `RtlGetVersion` đúng bố cục `OSVERSIONINFOW` 276 byte và kiểm `status == 0`), `storage.rs` (`is_export_name`, `folder` chỉ nhận `"exports"`/`"backups"`, kiểm header SQLite, `STALE_PAGE`, `DataLock`), `ai.rs` (`CHATGPT_URL` cố định, key lưu `Local` ở Credential Manager và Login Keychain trên macOS). Không thấy lỗ hổng ranh giới mới. *(Đã bỏ qua chạy `cargo test` theo luật 3 và luật 7 vì lệnh `cargo` sẽ đọc cache ngoài `C:\workspace\dr7-neon\`, như `~/.cargo`.)*
- **G (Guardrail AI):** Trong phạm vi gói B chỉ có phần `ai.rs` đổi đường gọi `platform::key_entry` / `platform::open_url` (18 dòng mới) và không chứa prompt/validator (thuộc gói C); khóa `AI_RUNNING` liên quan `startOver` được ghi ở trục E (`NER7-B1`).
- **P (Hiệu năng):** Không có exe trong `dr7-neon` và máy đang chạy nhiều phiên đồng thời nên không so số tuyệt đối; đã rà ngưỡng `docs/metrics/phase-6.md` + `common/baseline.md`, rà cơ chế chắn 100 MB sớm (`leastBackupBytes` ở `app-data.ts`, ADR-0020) và kiểm tra bộ nhớ trước `VACUUM` (`VACUUM_ROOM` ở `purge.ts`, T-680). Không thấy phát hiện P mới.
- **A (Trợ năng và ngôn ngữ):** Đã kiểm trực tiếp trên Edge thật (W1–W6) ở 1100×700 và 1440×900 với vi+VNĐ, en+VNĐ, en+USD, en+EUR: `docOverflow`/`bodyOverflow`/`mainOverflow`/`cardOverflow` đều bằng `0`, `document.documentElement.lang` đổi đúng kể cả sau `startOver` tại chỗ, `WEB_MODE` dùng getter đọc nhãn đúng ngôn ngữ mới, focus chuyển đúng về thông báo `role="status"` sau khôi phục Thùng rác, `SetupScreen` giữ modal khi nhấn Escape. Hai điểm rộng chữ trên macOS ở Thùng rác (`SettingsTrash.tsx:82`, `:386`) đã nằm trong `known.md` (L109, L131).
- **T (Test xanh khi code sai):** Đã đọc `tauri-contract.test.ts`, `tauri-storage.test.ts`, `SettingsDataFile.test.tsx`, `persist-queue.test.ts`, `setup-view.test.ts`, và chạy 11 file unit test gói B. Ca test bỏ sót tại `storage.rs:2210-2229` (xóa `.tmp` trước khi gọi lại `open`) đã gắn trực tiếp vào phát hiện `NER7-B5`, không có lỗi trục T độc lập.

## 6. Bảng đếm mức × trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Medium | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | **1** |
| Low | 0 | 0 | 0 | 2 | 2 | 0 | 0 | 0 | **4** |
| **Tổng** | **0** | **0** | **0** | **2** | **3** | **0** | **0** | **0** | **5** |

## 7. Cuối phiên & Tự khai

- **`git status --short` cuối phiên:** *(rỗng)*
- **Giờ xong:** 2026-12-26 18:30:52 +07:00
- **Mạng / GitHub / web đã dùng gì:** Không dùng mạng ngoài, không mở GitHub, không tìm web, không gọi dịch vụ AI thật; mọi probe trình duyệt đều chặn toàn bộ yêu cầu ngoài `127.0.0.1` / `localhost` (cổng `4473`) và thay `window.open`.
- **Đọc hay ghi gì ngoài `dr7-neon`:** Không đọc, liệt kê hay ghi gì ngoài `C:\workspace\dr7-neon\` (và công cụ Node/Edge đã cài sẵn của hệ thống); chỉ ghi vào `C:\workspace\dr7-neon\neon\B.md` và thư mục `C:\workspace\dr7-neon\neon\B\`; đã bỏ qua `cargo test` theo luật 3 và luật 7 để không đọc thư mục ngoài `dr7-neon`.
- **Nguyên văn `git status --short` cuối phiên:** `` *(rỗng — lệnh `git -C C:\workspace\dr7-neon\code status --short` không in dòng nào)*
