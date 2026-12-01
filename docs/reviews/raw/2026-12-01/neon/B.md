XONG — neon gói B lượt 6, 2026-12-01 02:04 +07:00

# Deep review Phase 1–6 lượt 6 (chạy lại) — Neon — Gói B (File và Rust)

## 1. Thông tin phiên

- **Bên:** `neon` (ID phát hiện: `NER6`)
- **Gói:** B — File và Rust (`apps/desktop/src-tauri/**`, `apps/desktop/src/data/**` trừ file AI)
- **SHA đầu phiên:** `5b1328ae236aa62981dbf43066ff544a9e832c8c` (`5b1328a`, khớp yêu cầu)
- **`git status --short` đầu phiên:** rỗng
- **Giờ bắt đầu:** `2026-12-01 01:47 +07:00`
- **Công cụ / model / mức suy luận:** Antigravity / Gemini 4 Neon (mức suy luận: High)
- **Môi trường:** Windows, Node `v24.20.0` (`C:\Program Files\nodejs` đặt đầu `PATH`), `rustc` / `cargo` `1.98.1`. Không có exe (`common\exe\project2c.exe` không nằm trong bộ chạy lại theo quy tắc riêng 8); số exe lấy từ `common\baseline.md`.

## 2. Bảng R

_(Neon không làm bảng R — mọi dòng R1 `DR6-161…163` và R2 `T-374`, `T-381`, `T-382`, `T-384` là KNOWN. Biến thể còn hở của ca hợp đồng capability sau đợt sửa ghi thành phát hiện mới `NER6-B1` kèm trường `Liên quan`.)_

## 3. Phạm vi đã đọc

### Diff `37a80b6..5b1328a` của gói B (đọc kỹ từng hunk)

`git diff --stat 37a80b6 5b1328a -- apps/desktop/src-tauri apps/desktop/src/data`: **4 file, +185 / −15** (khớp `common\baseline.md`: SP +13 / −5 ở 2 file, test +172 / −10 ở 2 file; không đổi file Rust nào):

- `apps/desktop/src/data/app-data.ts` (+4 / −2, PR #1064 T-364): bỏ nhánh chết `if (!storage) return;` (DR6-163), đổi `storage.save(bytes)` thành `storage!.save(bytes)` kèm chú thích.
- `apps/desktop/src/data/persist-queue.ts` (+9 / −3, PR #1064 T-364, PR #1090 T-374): `drain` dừng hẳn sau lượt ghi cuối (`if (last) return;`, DR6-162); `idle()` đổi thành `async () => { while (running) await running; }` (T-374).
- `apps/desktop/src/data/persist-queue.test.ts` (+62 / −2, PR #1064 T-364, PR #1090 T-374, PR #1099 T-381): helper `saveTwiceAfterFirst`, 3 ca mới cho DR6-162 và `idle()`.
- `apps/desktop/src/data/tauri-contract.test.ts` (+110 / −8, PR #1064 T-364, PR #1090 T-374, PR #1099 T-381, PR #1109 T-382, PR #1115 T-384): kiểm đủ thư mục `capabilities/`, file `tauri*` trong `src-tauri/`, `app.security.capabilities`, cả object `default.json`, `Cargo.toml` không có `build =`, `build.rs` không có `capabilities_path_pattern`, `src/*.rs` không có `add_capability`, kiểm `-c` / `--config` và `TAURI_CONFIG` trên `package.json`, `.github/workflows/*.yml`, `.cargo/config*`.

### Toàn bộ `common\files-B.txt` (21 / 21 file — đã đọc trọn vẹn từng file, không file nào bỏ qua)

- **Rust (`apps/desktop/src-tauri/`):** `build.rs` (3), `src/main.rs` (6), `src/lib.rs` (205), `src/storage.rs` (2 207 — cả phần sản phẩm 1–682 và toàn bộ 77 test 683–2207), `src/ai.rs` (2 052 — cả phần sản phẩm 1–578 và toàn bộ test 579–2052); thêm cấu hình `Cargo.toml` (34), `tauri.conf.json` (31), `capabilities/default.json` (12).
- **Lớp dữ liệu TS (`apps/desktop/src/data/` trừ file AI):** `AppDataContext.tsx` (64), `app-data.ts` (496), `app-data.test.ts` (1 563), `demo-snapshot.ts` (45), `demo-snapshot.test.ts` (46), `listeners.ts` (15), `listeners.test.ts` (28), `persist-queue.ts` (150), `persist-queue.test.ts` (424), `tables.ts` (72), `tables.test.ts` (43), `tauri-contract.test.ts` (482), `tauri-storage.ts` (91), `tauri-storage.test.ts` (96), `today.ts` (58), `today.test.ts` (81).
- **Chỗ nối gói khác đã đọc:** `apps/desktop/src/main.tsx`, `App.tsx`, `shell/{AppShell.tsx,CloseGuard.tsx,close-guard.ts,SaveWarning.tsx,startup-error.ts}`, `routes/{SettingsBackup.tsx,SettingsDataFile.tsx,reports/ReportExport.tsx}`, `data/ai-tauri.ts`, `packages/db/src/{database.ts,purge.ts}`, `packages/ai/src/run.ts` (1–100), `package.json`, `apps/desktop/package.json`, `.github/workflows/ci.yml`.
- **Tài liệu đã đọc:** `CLAUDE.md` gốc + `apps/desktop/CLAUDE.md`, `CONTEXT.md`, `docs/design/phase-6-hoan-thien.md` (§4.1 S-2, §4.2 Thùng rác TR-1…TR-13 & D1–D13), `docs/decisions/0016-luu-tru-sqljs-ghi-file-qua-rust.md`, `docs/decisions/0009-ai-copilot-provider-va-guardrail.md` (phụ lục D-1, W-1), `docs/reviews/2026-11-05-deep-review-phase-1-6-luot-5-tong-hop.md` (§1–§6.2), báo cáo gốc lượt 5 gói B (`docs/reviews/raw/2026-11-05/{claude,codex,deepseek}/B.md`), `common\{known.md,fixes.md,baseline.md}`.

## 4. Kịch bản đã thử

| # | Kịch bản | Kết quả | ID |
|---|---|---|---|
| 1 | Chạy toàn bộ 8 file unit test Vitest của gói B ở SHA ghim (`app-data`, `demo-snapshot`, `listeners`, `persist-queue`, `tables`, `tauri-contract`, `tauri-storage`, `today`) | **135 / 135 passed** (2,40 s) | — |
| 2 | Đột biến `persist-queue.ts` qua Vite transform hook (`pq-mut.vitest.config.mjs`, `probe-persist-mut.mjs`): bỏ `if (last) return;` (M1), `idle()` đổi `while` thành `if` (M2), `idle()` chờ cả `tracked` (M3) | Cả 3 đột biến đều **KILLED** (M1: 1 đỏ; M2: 1 đỏ; M3: 2 đỏ trên `persist-queue.test.ts` và deadlock trên `app-data.test.ts`) | — |
| 3 | Đột biến ca hợp đồng capability `tauri-contract.test.ts` (`mut.vitest.config.mjs`, `probe-tauri-contract.mjs`, `probe-tauri-all18.mjs`): 5 đối chứng đã sửa (`K_CAP_EXTRA`, `K_TAURI_CONFIG_CI`, `K_TAURI_FLAG_SCRIPT`, `K_ADD_CAP`, `K_BUILD_PATTERN`) và 8 đường vượt mới (`B1`–`B8`: cờ `--config`/`-c` qua script bọc `pnpm build:exe`, YAML `run:` nhiều dòng không `|`/`>`, `tauri::generate_context!("custom.conf.json")`, `TAURI_CONFIG` trong `build.rs`, `build =` thụt lề trong `Cargo.toml`, `cargo-tauri`) | 5 / 5 đối chứng **KILLED**; **8 / 8 đường vượt mới SURVIVED** trên đủ **18 / 18** test của `tauri-contract.test.ts` | **NER6-B1** |
| 4 | Chuỗi hàng đợi lưu & S-2 nâng cao (`probe-queue-chains.mjs`): (S1) listener nghe lưu lỗi gọi đồng bộ `flush()` trong khi `idle()` đang chờ; (S2) 2 listener, listener 1 tái nhập ghi `v2` + `v3`, kiểm tra mọi trạng thái listener 2 nhận; (S3) 2 `replace` xếp hàng khi lượt lưu của `replace` 1 lỗi `DISK_FULL`; (S4) `purgeTrash` + `reloadDemoData` + `closeAfterSaving` chồng nhau | Cả 4 chuỗi đúng: `maxInFlight = 1`, S1 `idle()` chờ xong cả lần retry (`v1`), S3 `replace` 2 bị từ chối `RELOAD_UNSAVED_CHANGES` và `flush()` ghi lại bản `replace` 1, S4 thứ tự `backup#1 → save → save → backup#2 → save → destroy` với dữ liệu cuối đủ | — |
| 5 | `watchToday` (`probe-today.mjs`): listener gọi đồng bộ hàm `unsubscribe()` ngay trong callback của bộ hẹn giờ nửa đêm, rồi cho chạy tiếp bộ hẹn giờ còn lại | Sau khi đã hủy đăng ký: `active: 1, scheduled: 2, cleared: 0, calls: 1`; chạy tiếp bộ hẹn giờ rò rỉ → `active: 1, scheduled: 3, calls: 2` (tự lập lịch vô hạn dù đã `unsubscribe`). Đối chứng hủy trước lúc hẹn: `active: 0, cleared: 1` | **NER6-B2** |
| 6 | `openAppData` khi `storage.backup()` lúc khởi động thất bại (`DISK_FULL`), với cả DB schema hiện tại lẫn DB schema cũ có migrate (`probe-startup-leak.mjs`) | Cả 2 ca ném `STARTUP_BACKUP_FAILED` (`cause: 'DISK_FULL'`), `saveCalls: 0` (không lưu khi backup lỗi), nhưng `stillOpenCount: 1`: handle `db.sqlite` không bị đóng (`exec('SELECT 1')` vẫn chạy sau khi `openAppData` reject) | **NER6-B3** |
| 7 | Probe Rust độc lập trên NTFS Windows (`probe-rust-storage.rs` ghép thẳng `storage.rs`): (1) 16 luồng song song gọi `write_export` cùng tên; (2) `project2c.db.tmp` mang thuộc tính chỉ đọc khi `open` và `save`; (3) khôi phục bản cũ → `backup` tái dùng bản cũ vs `latest_backup`; (4) biên `stamp` (0, âm, năm 9999 / 10000); (5) `explorer_arg` với ký tự `%`, `&`, `,`, Unicode | (1) 16/16 file riêng biệt, 16 nội dung nguyên vẹn, 0 `.claim`/`.tmp` sót; (2) `open` → `ACCESS_DENIED`, `save` → Windows `PermissionDenied`; (3) tái dùng `s00000001`, `latest_backup` giữ `s00000002`; (4–5) đúng định dạng và bọc ngoặc kép nguyên vẹn | — |
| 8 | Chạy `cargo test --lib --locked --offline` (`src-tauri`) trong sandbox | 106 / 120 test pass; 14 test fail do giới hạn sandbox (8 test socket loopback `127.0.0.1` của `ai::tests` và 6 test `icacls /deny` của `storage::tests`). Cổng đủ 120 / 120 đã xanh ở `common\baseline.md` | — |
| 9 | Đo hiệu năng `openAppData` + `flush` trên dữ liệu tải thật 14,1 MB (`common\load\load-2026-10-12-seed6.p2cbackup`, `probe-queue-chains.mjs` S5, Node v24.20.0, 5 lần sau 1 lần khởi động) | DB 14 102 528 B; trung vị **101,9 ms** (100,9–104,9 ms), ngang mốc lượt 5 (105,2 ms) và PR #1064 (106,7 ms) | — |
| 10 | Kiểm tra coverage JSON của `apps/desktop/src/data/` (`uncovered.mjs`), `tsc --noUnusedLocals --noUnusedParameters`, `dependency-cruiser` | `persist-queue.ts`, `listeners.ts`, `tables.ts`, `today.ts`: 0 nhánh chưa phủ; `app-data.ts`: nhánh chết `:282` đã hết (DR6-163), chỉ còn 2 nhánh có sẵn (`:324`, `:487`); `tsc` exit 0; `depcruise` 0 vi phạm (354 module / 1 582 phụ thuộc) | — |

## 5. Phát hiện mới

### NER6-B1 — Ca hợp đồng capability của bản build bỏ sót bốn đường nạp / gộp cấu hình Tauri (script bọc `pnpm build:exe`, YAML `run:` nhiều dòng, `generate_context!("…")`, `TAURI_CONFIG` trong `build.rs`)

```text
ID: NER6-B1
Mức: Low
Trục: T
Vị trí: apps/desktop/src/data/tauri-contract.test.ts:352-440 (ca "allows the webview only the Tauri commands it uses", cụ thể :353, :358-364, :382-387, :402-440); tham chiếu apps/desktop/src-tauri/src/lib.rs:203, apps/desktop/src-tauri/build.rs:1-3, package.json:13, apps/desktop/package.json:11, .github/workflows/ci.yml:152 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: DR6-161, T-364 (#1046 → #1064), T-374 (#1079 → #1090), T-381 (#1095 → #1099), T-382 (#1101 → #1109), T-384 (#1111 → #1115), K37 · mới do đợt sửa sau lượt 5 (PR #1064, #1090, #1099, #1109, #1115)
Mô tả: Dù đã qua bốn lần siết (T-374, T-381, T-382, T-384) và ngoài ba dạng gọi CLI đã ACCEPTED ở review #1115 (`tauri.ps1`, `tauri.CMD`, ngoặc kép), chốt chặn duy nhất của quyền webview và cấu hình bản exe (`tauri-contract.test.ts:338-456`) vẫn để lọt bốn họ đường nạp/gộp cấu hình Tauri hợp lệ: (1) truyền `-c`/`--config` qua script bọc `pnpm build:exe` (`package.json:13` hoặc bước `run:` của workflow) — pnpm chuyển tiếp cờ thẳng vào `tauri build --no-bundle`, nhưng `tauriCalls` (`:382-387`) chỉ lọc chuỗi có `tauri` hoặc `@tauri-apps/cli` (và cũng bỏ lọt `cargo-tauri`); (2) bước `run:` dùng YAML scalar nhiều dòng không có `|`/`>` (`run:\n  …` hoặc `run: … tauri build\n  --config …`), bị parser `:425` bỏ mất dòng dưới; (3) `lib.rs:203` đổi thành `tauri::generate_context!("custom.conf.json")` (file không bắt đầu bằng `tauri` nên qua `:353`, vượt luôn cả ca kiểm CSP và `identifier`) hoặc `build.rs` gọi `std::env::set_var("TAURI_CONFIG", …)` (vòng `:438` không đọc `build.rs`); (4) khóa `  build = "custom.rs"` có khoảng trắng đầu dòng trong `Cargo.toml` vượt `/^build\s*=/m` (`:358`).
Tái hiện / bằng chứng: Chạy `node C:\workspace\neon-r6\neon\B\probe-tauri-contract.mjs` và `node C:\workspace\neon-r6\neon\B\probe-tauri-all18.mjs` (Vitest với Vite transform hook giả lập nội dung file đọc, không sửa repo):
- 5 đột biến đối chứng (`K_CAP_EXTRA`, `K_TAURI_CONFIG_CI`, `K_TAURI_FLAG_SCRIPT`, `K_ADD_CAP`, `K_BUILD_PATTERN`): cả 5 đều KILLED ở đúng `expect`.
- 8 đột biến vượt mới (`B1_WRAPPER_ROOT_PKG` sửa `"build:exe"` gốc thành `"pnpm --filter @p2c/desktop build:exe -- --config extra.json"`, `B2_WRAPPER_CI_STEP`, `B3_YAML_MULTILINE_NEXTLINE`, `B4_YAML_MULTILINE_WRAP`, `B5_GENERATE_CONTEXT_ARG`, `B6_BUILD_RS_ENV`, `B7_CARGO_INDENTED_BUILD`, `B8_CARGO_TAURI_BIN`): cả 8 đều SURVIVED với đủ `Tests  18 passed (18)`.
Cùng mẫu: `git grep -n "generate_context\|capabilities\|TAURI_CONFIG" apps/ packages/` → chỉ có `apps/desktop/src-tauri/src/lib.rs:203` và `apps/desktop/src/data/tauri-contract.test.ts` (không có test hợp đồng Tauri nào khác trong repo).
Ảnh hưởng: Ở SHA `5b1328a`, quyền webview thật (`default.json` 4 quyền), `lib.rs`, `build.rs`, `package.json` và `ci.yml` đều đúng — không có lỗ hổng nào trong bản build hiện tại. Rủi ro chỉ xuất hiện nếu một PR tương lai đổi cấu hình build theo một trong các đường trên mà CI vẫn xanh.
Chặn phát hành: không — theo K48 (Low ở trục T không chặn phát hành; quyền thật ở `5b1328a` đúng và code đang đóng băng theo K49).
Đề xuất: Thay vì tiếp tục nối danh sách regex shell/YAML, khóa trực tiếp bề mặt cấu hình thật: đòi `build.rs.trim()` khớp chính xác `fn main() {\n    tauri_build::build()\n}`, `lib.rs` chứa `tauri::generate_context!()`, `Cargo.toml` không khớp `/^\s*"?build"?\s*=/m`, `package.json` gốc `"build:exe"` bằng đúng `"pnpm --filter @p2c/desktop build:exe"`, và đọc các script/workflow qua bộ lọc bao gồm cả `build:exe` + đa dòng plain scalar (hoặc kiểm `gen/schemas/capabilities.json` sinh ra ngay trong job `build-exe` của CI). Cỡ ước lượng: 0 dòng SP / ≈ 20–30 dòng test.
```

### NER6-B2 — `watchToday` lập lịch `setTimeout` rò rỉ vô hạn nếu `listener` hủy đăng ký đồng bộ trong callback nửa đêm

```text
ID: NER6-B2
Mức: Low
Trục: E
Vị trí: apps/desktop/src/data/today.ts:36-56 (`subscribe`, `wait` :38-43, hàm hủy :51-55) (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước (T-126, #318), lượt 1–5 bỏ sót
Mô tả: Trong callback của `setTimeout` ở `watchToday.subscribe` (`:39-42`), `wait()` (`:41`) được gọi vô điều kiện sau `listener()` (`:40`). Nếu `listener()` gọi đồng bộ hàm `unsubscribe()` trả về từ `subscribe`, `clearTimeout(timer)` (`:52`) xóa bộ hẹn giờ đã nổ xong, sau đó `:41` lập lịch ngay một `setTimeout` mới cho nửa đêm tiếp theo mà không còn đường nào hủy được nữa — tiếp tục gọi lại `listener` đã hủy đăng ký mãi về sau.
Tái hiện / bằng chứng: Chạy `node C:\workspace\neon-r6\neon\B\probe-today.mjs` (nạp `apps/desktop/src/data/today.ts` qua `tools/ts-hooks.mjs`, chặn `setTimeout`/`clearTimeout` để đếm timer sống):
- Sau `subscribe`: `active: 1, scheduled: 1, cleared: 0, calls: 0`
- Sau khi nổ timer nửa đêm lần 1 (bên trong `listener` gọi đồng bộ `unsub()`): `active: 1, scheduled: 2, cleared: 0, calls: 1`
- Nổ tiếp timer rò rỉ lần 2: `active: 1, scheduled: 3, cleared: 0, calls: 2`
- Đối chứng (gọi `unsub()` trước khi timer nổ): `active: 0, scheduled: 1, cleared: 1, calls: 0`
Cùng mẫu: `git grep -n "setTimeout" apps/ packages/` → chỉ có duy nhất `apps/desktop/src/data/today.ts:39` là `setTimeout` tự lập lịch lại trong toàn bộ repo (các chỗ khác ở `app-data.ts:420`, `SettingsBackup.tsx:190`, `CustomerProfile.tsx:106`, `ReportExport.tsx:95` đều là hẹn giờ một lần).
Ảnh hưởng: Điều kiện hiếm — chỉ xảy ra khi app mở qua nửa đêm và subscriber của `watchToday` hủy đăng ký đồng bộ ngay trong callback `listener` (với `useSyncExternalStore` của React 19 trong thực tế, unmount thường chạy bất đồng bộ sau callback trừ khi cập nhật đồng bộ). Không làm mất hay sai dữ liệu.
Chặn phát hành: không — theo K48 (Low ở trục E không chặn phát hành; không ảnh hưởng dữ liệu hay an toàn).
Đề xuất: Thêm cờ `let active = true;` trong `subscribe`: trong hàm hủy đặt `active = false;` trước `clearTimeout(timer)`, và trong callback timer chỉ gọi `if (active) wait();` sau `listener()` (tương tự kiểm `active` trước khi gọi `listener()`). Cỡ ước lượng: ≈ 4 dòng SP / ≈ 15 dòng test trong `today.test.ts`.
```

### NER6-B3 — `openAppData` không đóng handle `db.sqlite` khi `storage.backup()` lúc khởi động thất bại

```text
ID: NER6-B3
Mức: Nit
Trục: E
Vị trí: apps/desktop/src/data/app-data.ts:360-366 (`openAppData`, nhánh `if (stored && storage)`) (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước (DR-51 / T-143), lượt 1–5 bỏ sót
Mô tả: Khi mở file DB đã lưu (`stored`), `openAppData` mở `db` ở `:360` rồi sao lưu bằng `await storage.backup()` ở `:362`. Nếu `storage.backup()` ném lỗi (ổ đầy, `backups\` không ghi được), nhánh `catch` (`:363-365`) ném `STARTUP_BACKUP_FAILED` mà không gọi `db.sqlite.close()`, để mở handle WASM sql.js (≈ 14 MB trên dữ liệu tải), khác với mọi đường mở DB khác trong repo.
Tái hiện / bằng chứng: Chạy `node C:\workspace\neon-r6\neon\B\probe-startup-leak.mjs` (nạp `app-data.ts` qua `tools/ts-hooks.mjs`, theo dõi các instance `sqlite` qua prototype `run`):
- Ca 1 (DB schema hiện hành, `storage.backup` ném `'DISK_FULL'`): `{ isStartupBackupError: true, cause: 'DISK_FULL', openedCount: 1, stillOpenCount: 1 }`
- Ca 2 (DB schema cũ có migrate, `storage.backup` ném `'DISK_FULL'`): `{ isStartupBackupError: true, cause: 'DISK_FULL', openedCount: 1, stillOpenCount: 1, saveCalls: 0 }` (vẫn truy vấn `SELECT 1` được sau khi `openAppData` reject; không có lần `save` nào chạy).
Cùng mẫu: `git grep -n "\.close()" apps/ packages/` → mọi chỗ mở `sql.js` khác đều đóng khi lỗi / xong (`packages/db/src/database.ts:75`, `packages/db/src/backup.ts:104`, `apps/desktop/src/data/demo-snapshot.ts:43`, `apps/desktop/src/data/app-data.ts:341`, `:421`, `:475`). Chỉ duy nhất `app-data.ts:360-366` thiếu `db.sqlite.close()`.
Ảnh hưởng: Trong bản exe thật (`main.tsx:46`), khi `openAppData` reject thì app hiện màn `<StartupError>` hướng dẫn người dùng đóng cửa sổ và mở lại (K24), nên tiến trình kết thúc và OS thu hồi bộ nhớ; chỉ giữ bộ nhớ WASM tới lúc đóng cửa sổ hoặc khi gọi lại `openAppData` nhiều lần trong cùng tiến trình (test). Không mất hay sai dữ liệu.
Chặn phát hành: không — theo K48 (Nit không chặn phát hành).
Đề xuất: Gọi `db.sqlite.close()` trong nhánh `catch (cause)` tại `app-data.ts:363-365` trước khi ném `STARTUP_BACKUP_FAILED`. Cỡ ước lượng: ≈ 1 dòng SP / ≈ 10 dòng test trong `app-data.test.ts`.
```

## 7. Tổng hợp đếm mức × trục

| Mức \ Trục | E | C | D | G | S | P | B | T | A | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Low | 1 (`B2`) | 0 | 0 | 0 | 0 | 0 | 0 | 1 (`B1`) | 0 | **2** |
| Nit | 1 (`B3`) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **1** |
| **Tổng** | **2** | **0** | **0** | **0** | **0** | **0** | **0** | **1** | **0** | **3** |

- **Chặn phát hành (đề xuất theo K48):** **0** · **Không chặn:** **3** (`NER6-B1` Low/T, `NER6-B2` Low/E, `NER6-B3` Nit/E).
- **Tình trạng:** **3 / 3 CONFIRMED**, **0 PLAUSIBLE**, **0 KNOWN** (tỉ lệ PLAUSIBLE = 0 %).

## 8. Đã xét, không thấy

- **E (Edge case):** ngoài `NER6-B2` và `NER6-B3`, đã chạy 4 chuỗi đồng thời / tái nhập mới trên `createPersistQueue` + `openAppData` + `closeAfterSaving` (kịch bản 4: listener gọi `flush()` lúc lỗi, 2 listener tái nhập, 2 `replace` xếp hàng khi lượt 1 lưu lỗi, `purgeTrash` + `reloadDemoData` + `X` chồng nhau) và probe Rust NTFS trên `storage.rs` (kịch bản 7: 16 luồng `write_export` tranh cùng tên, `.tmp` chỉ đọc, tái dùng backup cũ, `stamp` biên, `explorer_arg` ký tự đặc biệt). Không thấy lỗi thêm.
- **C (Hợp đồng / spec / ADR):** đối chiếu ADR-0016, ADR-0009 D-1 / W-1, spec Phase 6 §4.1 (S2-1…S2-6), §4.2 (TR-11), K13, K23, K24, K35, K37, K39 với toàn bộ `src-tauri/` và `src/data/` (trừ file AI). 135/135 unit test của gói xanh; hợp đồng tên lệnh, đối số camelCase, header, mã lỗi lưu trữ / AI và 8 chỉ thị CSP đều khớp. Không thấy lệch spec.
- **D (Dữ liệu):** đã kiểm ghi nguyên tử `.tmp` + `sync_all` + `rename`, khóa `project2c.lock` (`share_mode(0)`), kiểm `integrity_check` trước migrate và backup trước khi lưu, chặn `STALE_PAGE`, và chuỗi S-2 + `purgeTrash` trong `probe-queue-chains.mjs`. Không thấy đường làm hỏng hay mất dữ liệu.
- **G (Guardrail AI phần Rust):** đọc trọn `apps/desktop/src-tauri/src/ai.rs` (1–578 sản phẩm + 579–2052 test) và `lib.rs:132-186`: URL cố định `GO_URL` / `CREDIT_URL` / `CHATGPT_URL`, khóa đơn luồng `Busy`, kiểm đối số `check()`, trần `MAX_BODY` (2 MB sau gzip), `https_only(true)` + `max_redirects(0)`, che key + session qua 4 phép đọc (`readings`) tới 2 lớp escape JSON/URL (K23), lưu key kiểu `Local` (K8). Không gọi mạng hay đọc Credential Manager thật (quy tắc chung 2). Không thấy lỗ hổng.
- **S (An toàn ở ranh giới):** kiểm `tauri.conf.json` (8 chỉ thị CSP đóng, không `capabilities`), `capabilities/default.json` (4 quyền trên cửa sổ `main`), `build.rs` (`tauri_build::build()`), `lib.rs` (validate `kind` ở `open_folder`, `is_export_name` ở `export_write`, `explorer` lấy đường dẫn đầy đủ `%SystemRoot%\explorer.exe` + `raw_arg` ở `open_folder` và `open_chatgpt`). Riêng `db_backup` không kẹp miền `utc_offset_minutes` nhưng chỉ ghép số vào tên file qua `stamp()` và webview chỉ gửi `-getTimezoneOffset()`, không tạo đường dẫn vượt thư mục. Quyền thực tế ở `5b1328a` sạch; lỗ hở chỉ nằm ở test hợp đồng (`NER6-B1`, trục T).
- **P (Hiệu năng):** đối chiếu số exe trong `common\baseline.md` (`app.open-data` 364 ms ≤ 600, `db.save` 147 ms ≤ 400, `backup.export` 427 ms ≤ 1 000, Dọn sạch 120,5 ms ≤ 500, không dòng nào ⚠️) và đo `openAppData + flush` trên dữ liệu tải thật 14,1 MB trong Node v24.20.0 (`probe-queue-chains.mjs` S5: trung vị **101,9 ms**, min 100,9, max 104,9 ms, máy không chạy tác vụ nặng song song ngoài phiên review). Không thấy suy giảm hiệu năng.
- **B (Bloat):** chạy `tsc --noUnusedLocals --noUnusedParameters` (exit 0), `dependency-cruiser` (0 vi phạm, 354 module / 1 582 cạnh), kiểm coverage JSON của `apps/desktop/src/data/` (`uncovered.mjs`: nhánh chết `app-data.ts:282` đã bỏ ở DR6-163; `persist-queue.ts`, `listeners.ts`, `tables.ts`, `today.ts` phủ 100 % nhánh). Không thấy bloat đáng kể mới trong diff +13/−5 dòng SP của gói B.
- **T (Chất lượng test):** ngoài `NER6-B1`, đã chạy 3 đột biến phần sửa `persist-queue.ts` (M1, M2, M3) — cả 3 đều bị test của T-364 và T-374 giết sạch; 5 đột biến đối chứng capability `K_*` đều bị giết.
- **A (Trợ năng / i18n):** gói B không chứa component màn hình; kiểm chỗ nối `AppDataContext.tsx`, `SaveWarning.tsx`, `CloseGuard.tsx`, `startup-error.ts` — mã lỗi storage ánh xạ đúng qua `SAVE_FAILED` và `startupMessage` tới chuỗi i18n, không có chuỗi UI cứng trong `src/data/`.

## 9. Phụ lục

### 9.1 Nguồn probe và đột biến (lưu tại `C:\workspace\neon-r6\neon\B\`, không sửa file trong `code\`)

| File | Mục đích | Kết quả chính |
|---|---|---|
| `mut.vitest.config.mjs`, `probe-tauri-contract.mjs`, `probe-tauri-all18.mjs` | Chạy `tauri-contract.test.ts` với Vite transform hook giả lập nội dung file cấu hình / Rust / package / workflow | 5/5 đối chứng `K_*` **KILLED**; 8/8 đột biến `B1`–`B8` **SURVIVED** (18/18 passed) → `NER6-B1` |
| `pq-mut.vitest.config.mjs`, `probe-persist-mut.mjs` | Chạy 3 đột biến `persist-queue.ts` (M1, M2, M3) trên `persist-queue.test.ts` (+ `app-data.test.ts`) | 3/3 đột biến **KILLED** |
| `probe-today.mjs` | Thử `watchToday` khi `listener` hủy đăng ký đồng bộ lúc timer nửa đêm chạy | Xác nhận timer rò rỉ tự lập lịch tiếp sau `unsubscribe()` → `NER6-B2` |
| `probe-startup-leak.mjs` | Thử `openAppData` khi `storage.backup()` lỗi ở cả schema hiện hành và schema cũ có migrate | Xác nhận `db.sqlite` còn mở (`stillOpenCount: 1`) → `NER6-B3` |
| `probe-queue-chains.mjs` | 4 chuỗi đồng thời / tái nhập S1–S4 và đo `openAppData + flush` trên dữ liệu tải 14,1 MB (S5) | S1–S4 đạt; S5 trung vị 101,9 ms |
| `probe-rust-storage.rs` → `probe-rust-storage.exe` | Probe Rust độc lập (`rustc --edition=2021 -O`) kiểm `storage.rs` trên NTFS Windows | 5/5 nhóm kiểm đạt (gồm 16 luồng `write_export` song song) |
| `cov/`, `uncovered.mjs` | Trích xuất các câu lệnh / nhánh chưa phủ của `apps/desktop/src/data/` (trừ file AI) | `app-data.ts:282` đã hết; `persist-queue.ts` 100 % |
| `cargo-target/` | Thư mục biên dịch riêng cho `cargo test --lib --locked --offline` để không ghi vào `code\` | 106 pass / 14 fail do sandbox (socket loopback & `icacls`) |

### 9.2 Tự khai cuối gói (Quy tắc riêng 11)

- `Mạng / GitHub / web:` không dùng
- `Đọc / ghi ngoài neon-r6:` không
- `git status --short của code\ cuối gói:` rỗng

- **Giờ xong:** `2026-12-01 02:04 +07:00`
