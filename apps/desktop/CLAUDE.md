# apps/desktop — app Tauri 2 + React UI

Vỏ Tauri (`src-tauri/`, Rust: lệnh đọc / ghi file, ADR-0016; lệnh AI `ai_complete`, `ai_key_*` giữ key và gọi OpenCode, ADR-0009 D-1) và UI React (`src/`). Chạy web không cần Tauri: `pnpm dev:web` (DB trong bộ nhớ, seed mỗi lần mở). Bản web mở dữ liệu mẫu của tiền tệ khác VND (giao diện English) khi địa chỉ có `?demo=<mã>` trước dấu `#`, một trong bảy mã của `CURRENCY_CODES` (vd. `http://localhost:1420/?demo=USD#/overview`; e2e: `gotoDemo` của `e2e/support.ts`); mã lạ thì mở VND, exe bỏ qua tham số (`demoCurrencyOf` của `src/data/demo-snapshot.ts`). Địa chỉ có `?setup` thì bản web bắt đầu ở thiết lập ban đầu, như exe chưa có file (ADR-0018 §7, G-08b; `startAppData` trả `setup`, dữ liệu xong thì ở trong bộ nhớ của trang; e2e: `gotoSetup`, `setup.spec.ts`; exe bỏ qua, `setupAskedOf`). Bản build của e2e (ngày ghim) ở chế độ exe (`asExe`) mở thẳng dữ liệu giả lập như exe trước G-08b, chỉ vào thiết lập khi có `?setup` (`main.tsx`).

Thư mục dữ liệu của app (`platform::data_dir`, module `src-tauri/src/platform/`; ADR-0019 §2), chọn một lần mỗi lần chạy: bản debug (`pnpm dev`) `Project2C-data` cạnh file chạy, trên cả hai nền tảng; Windows bản cài `%LOCALAPPDATA%\com.heritas.lcrm\`, chế độ portable khi có thư mục `Project2C-data\` cạnh exe thì dùng nó; macOS `~/Library/Application Support/com.heritas.lcrm/`. Cùng tên file và thư mục con.

## Ranh giới

- Dùng `@p2c/domain`, `@p2c/db`, `@p2c/ui` qua `index.ts` của từng package; package không được import app.
- Sửa `src-tauri/**`, `vite.config.ts`, `tauri.conf.json`, `package.json` → PR gắn cả hai nhãn `build-exe` và `build-mac` lúc tạo (`merge-pr` chặn khi thiếu nhãn nào); sửa Rust thì chạy `pnpm verify:rust`.

## File hay tìm

- Màn hình: `src/routes/` (không có `src/screens/`); màn lớn có thư mục con; route → màn: `node tools/codemap.mjs desktop`, chọn màn ở `src/routes/Screen.tsx`, hash / thứ tự sidebar ở `src/shell/routes.ts`.
- Logic thuần của màn (có unit test): `*-view.ts`, `*-form.ts` cạnh component.
- Thiết lập ban đầu (G-08b): `src/setup/SetupScreen.tsx` (ba màn, đứng ngoài `App` như trang lỗi khởi động; `main.tsx` vẽ khi `startAppData` trả `setup`) + `setup-view.ts`; chữ theo ngôn ngữ của bước 1 qua `tIn` của `src/i18n/index.ts`.
- Vỏ: `src/shell/` (`AppShell`, `Sidebar`, góc nhìn `scope.ts` + `ScopeContext`, `ErrorBoundary`, `CloseGuard`).
- Dữ liệu: `src/data/app-data.ts` (mở DB lúc khởi động), `AppDataContext.tsx`, `persist-queue.ts` (hàng đợi ghi), `tauri-storage.ts`. AI: `ai-analysis.ts` (`AppAi`: runner chung, cấu hình `ai` trong bảng `settings`, adapter theo provider / gói; phân tích, ChatGPT web và trích xuất theo ngôn ngữ giao diện và tiền tệ của dữ liệu đọc lúc bấm, A8 §1.1), `ai-tauri.ts` (lệnh Rust `ai_complete`, `ai_key_*`; bản web không có).
- i18n: `src/i18n/vi.ts` (mọi khóa, chữ tiếng Việt) + `src/i18n/index.ts` (`t()`, dịch `DbError`); `src/i18n/en.ts` (English của mọi khóa; thiếu một khóa là typecheck đỏ); `src/i18n/message.ts` (`messageIn`: tra khóa, số nhiều, ô đếm, ô nền tảng; không import `@p2c/db`); `src/i18n/language.ts` (ngôn ngữ của lần chạy, `changeLanguage`; ADR-0018 §1). Đổi ngôn ngữ: `src/routes/SettingsLanguage.tsx`; việc chạy nền mới mà tải lại sẽ bỏ dở phải có trong `runningWork` (`settings-language-view.ts`).
- E2E: `e2e/*.spec.ts` ở gốc repo (Playwright trên bản build web).

## Quy ước

- Không chuỗi UI cứng: thêm key vào `vi.ts` kèm English ở `en.ts` theo bảng thuật ngữ của `CONTEXT.md`, gọi `t()`; luật đủ ở `.claude/rules/i18n-ui.md`. Tiền / ngày / chỉ số format bằng `@p2c/domain`.
- Style chỉ qua token của `@p2c/ui` (`pnpm lint:tokens` quét `src/`).
- Màn mới theo mockup đã duyệt ở `docs/design/mockups/` (G3).

## Bản đồ route và export

Trước khi viết màn, component hay hàm mới, xem đã có chưa: `node tools/codemap.mjs desktop` in bảng route → màn → file `*-view.ts` mà màn import trực tiếp, rồi mọi file và export, đọc thẳng từ code.
