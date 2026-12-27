XONG — gói B lượt 7, 17:22 26/12/2026

## 1. Phiên

- Bên: Claude (`CLR7`), gói B (File, Rust, thiết lập, Cài đặt, Thùng rác).
- SHA: `406060ee9cb264219a04444530c53a6ef6f37b00`, worktree `C:\workspace\Project-2C-review-2`, detached.
- `git status --short` đầu phiên: rỗng. Bắt đầu 16:56 26/12/2026.
- Model: Claude Opus 5.6 (`claude-opus-5-6`), Claude Code trong app desktop; không subagent, không Workflow.
- Công cụ: Vitest và Playwright của repo, cấu hình và probe ở `C:\workspace\dr7\claude\B\`; bản web cổng 4373 (`e2e/serve.mjs`, neo 15/09/2026); harness Rust ngoài repo. Không chạy exe, không gọi AI hay mạng ngoài.

## 2. Phát hiện

### CLR7-B2

ID: CLR7-B2
Mức · trục: Medium · D
Vị trí: `apps/desktop/src-tauri/src/lib.rs:199` (`run`), cùng `apps/desktop/src/shell/CloseGuard.tsx:52`
Tình trạng: PLAUSIBLE. Đọc thẳng mã nguồn các bản thư viện mà `Cargo.lock` ghim; chưa chạy trên Mac (phiên này chỉ có Windows)
Mô tả: trên macOS, thoát app bằng ⌘Q (hay Quit ở menu app, ở Dock) không qua bước lưu khi đóng. App tắt ngay: không chờ lần lưu đang chạy, không chờ Nạp lại / Nhập backup / Dọn sạch / Thiết lập lại (S2-6, K13), và khi lần lưu gần nhất lỗi thì không hỏi "Chưa lưu được thay đổi" mà bỏ luôn mọi thay đổi chưa ghi. ⌘Q là cách thoát thường dùng trên Mac.
Tái hiện (đọc mã, `~/.cargo/registry`, đúng bản trong `Cargo.lock`: tauri 2.11.6, tauri-runtime-wry 2.11.4, tao 0.35.3, muda 0.19.3):
  1. `lib.rs:199` gọi `Builder::default()….run(context)`: không tự dựng menu, không nghe `RunEvent`. `tauri/src/app.rs:2245` gắn menu mặc định của macOS; `tauri/src/menu/menu.rs:194` có mục `quit`.
  2. `muda/src/platform_impl/macos/mod.rs:994`: mục đó gửi `terminate:` cho NSApp (phím ⌘Q ở `items/predefined.rs:339`).
  3. `tao/src/platform_impl/macos/app_delegate.rs:63,131` chỉ có `applicationWillTerminate:` → `AppState::exit()` → `LoopDestroyed`. `grep -rn applicationShouldTerminate` trong tao, tauri, tauri-runtime-wry, wry: không chỗ nào, nên AppKit cho thoát ngay.
  4. `tauri-runtime-wry/src/lib.rs:4185` đổi `LoopDestroyed` thành `RunEvent::Exit`. Sự kiện `CloseRequested` mà `CloseGuard` nghe chỉ phát ở `:4307` (nút đóng, ⌘W) và khi gọi `window.close()`.
  Thử trên Mac để chốt, khoảng 2 phút: làm `project2c.db` chỉ đọc (Get Info → Locked), sửa một KH cho dải "Chưa lưu được dữ liệu vào file" hiện, nhấn ⌘Q. Theo mã thì app tắt ngay, không hộp nào, mở lại mất sửa đổi; bấm nút đỏ thì có hộp hỏi. Ca không có lỗi lưu: nhấn ⌘Q trong lúc đang ghi (156 ms ở 1×, ≈ 0,8 s ở 5×, `baseline.md`, ADR-0020) thì mất thay đổi cuối.
  Trái với: spec Phase 6 §4.1 S2-6; `docs/user-guide/01-bat-dau.md:179` ("Nếu bạn đóng app lúc còn thay đổi chưa lưu được, app hiện hộp"). NT-MAC-08, NT-MAC-39 thoát bằng ⌘Q nhưng không có lỗi lưu, nên vẫn đạt; không dòng NT-MAC nào thử đóng app khi chưa lưu được.
Cùng mẫu: `rg -n "onCloseRequested|CloseRequested|ExitRequested|RunEvent|enable_macos_default_menu|menu\(" apps`: chỉ `CloseGuard.tsx:11,53` và ca hợp đồng `tauri-contract.test.ts:424`. Windows: X, Alt+F4, đóng từ taskbar đều là `WM_CLOSE` → `CloseRequested`, không dính. Tắt máy hay đăng xuất lúc còn lỗi lưu: không nền tảng nào hỏi (tao trên Windows cũng chưa xử lý `WM_QUERYENDSESSION`, `event_loop.rs:2382`); chưa xét kỹ.
Chặn phát hành: có (Medium; trục D)
Hướng sửa: trên macOS dựng lại menu mặc định với mục Quit của app (phím ⌘Q) gọi `window.close()`, để đi đúng đường `CloseRequested` → `CloseGuard` → `destroy`. Trang lỗi và thiết lập ban đầu không có `CloseGuard` thì cửa sổ đóng như thường. Quit ở Dock và đăng xuất vẫn đi `terminate:`: cần thêm `applicationShouldTerminate:` hoặc ghi là giới hạn. Ước 30–40 dòng Rust, một ca kiểm menu, một dòng NT-MAC.

### CLR7-B1

ID: CLR7-B1
Mức · trục: Low · D
Vị trí: `apps/desktop/src-tauri/src/storage.rs:267` (`copy_to_backups`), cùng `:586` (`prune_backups`)
Tình trạng: CONFIRMED ở lớp Rust (harness ngoài repo biên dịch thẳng `storage.rs` của app)
Mô tả: bản backup làm trước một lần thay dữ liệu có thể bị xóa ngay lần mở app sau. Khi file đang dùng giống hệt một bản cũ trong `backups\`, app không chép bản mới mà dùng lại bản đó, nhưng giữ số thứ tự cũ của nó; lần chép kế tiếp tỉa theo số nhỏ nhất nên bỏ đúng bản vừa được hứa là "Backup: …". Gặp khi người dùng khôi phục một bản cũ bằng cách app và hướng dẫn chỉ (chép bản trong `backups\` thành `project2c.db`), mở ra xem, chưa sửa gì, rồi bấm Nạp lại / Nhập backup / Thiết lập lại / Dọn sạch.
Tái hiện: `B\rust` (`cargo run --offline`), mười bản backup, chép `s00000001` thành `project2c.db`, mở, thay dữ liệu, mở lại:

    start on the restored file: backup = project2c-s00000001-…, latest shown = Some("project2c-s00000010-…")
    replace: the notice says Backup: project2c-s00000001-20261201-080000.db
    next start: backup = project2c-s00000011-…; project2c-s00000001-20261201-080000.db still there: false
    the data replaced is still in some file: false

  Với bản cũ thứ k trong mười bản thì nó mất sau k lần chép, thay vì mười. Cùng lúc, Cài đặt → Dữ liệu ghi "mới nhất s00000010", không phải bản của dữ liệu đang mở; câu `settings.backup.exportTooLarge` ("bản mới nhất là dữ liệu lúc mở app, hay ngay trước lần thay dữ liệu gần nhất") cũng sai ở ca này.
Cùng mẫu: `rg -n "find_copy|prune_backups|latest_backup|next_seq" apps/desktop/src-tauri/src`: một nơi chép (`copy_to_backups`), một nơi đọc bản mới nhất (`latest_backup`); mọi lệnh thay dữ liệu đi qua `storage.backup()` nên cùng dính.
Chặn phát hành: có, theo K48 (Low ở trục D). Cần đúng chuỗi hiếm trên.
Hướng sửa: khi dùng lại một bản không phải bản mới nhất thì đổi tên nó sang số kế tiếp (`rename`, không tốn chỗ), trả tên mới; bản mới nhất thì giữ như nay. Ước 6–10 dòng sản phẩm, 25 dòng test.

### CLR7-B3

ID: CLR7-B3
Mức · trục: Low · T
Vị trí: `apps/desktop/src/data/app-data.ts:685` (`back` của `startOver`), cùng `apps/desktop/src/setup/SetupScreen.tsx:388`
Tình trạng: CONFIRMED (đột biến)
Mô tả: không ca nào giữ luật "Quay về không chạy trong lúc Bắt đầu đang ghi". Code hiện đúng ở cả hai lớp. Nếu luật mất, dữ liệu cũ nhận lại lệnh ghi trong lúc file bị thay bằng bộ mới.
Tái hiện: `B\mut`, đột biến A6 đổi `if (!waiting || writing) return;` thành `if (!waiting) return;`: 133 / 133 ca đã chạy của `app-data.test.ts` vẫn xanh (bỏ hai ca nạp cả bộ mẫu, không đụng `startOver`). `rg -n "Quay về dữ liệu|Back to my current data" e2e`: chỉ hai lần bấm lúc rảnh (`setup.spec.ts:664`, `:703`), không ca nào xem nút tắt khi đang ghi.
Cùng mẫu: 33 đột biến khác ở vùng này: 32 bị bắt; A3 (bỏ `current = before` của `firstData`) sống nhưng tương đương, vì DB vừa hỏng đã đóng và lần `finish` sau đặt lại `current`.
Chặn phát hành: không (Low, trục T)
Hướng sửa: một ca ở `app-data.test.ts` giữ `storage.save`, gọi `back()` giữa chừng, đòi `replacing()` vẫn đúng và bộ mới mở được; ≈ 15 dòng test, 0 dòng sản phẩm.

## 3. Kịch bản đã thử

- Phép thử ngẫu nhiên ở lớp `apps/desktop/src/data` + `@p2c/db` (`B\unit\fuzz.test.ts`): 25 loại lệnh, thêm Dọn sạch, Nhập backup, Thiết lập lại (quay về / xong), đóng mở lại, lưu lỗi và backup lỗi chèn ngẫu nhiên, đồng hồ đứng / lùi vài giờ. Sau mỗi 5 bước so file trên "đĩa" với dữ liệu, xuất rồi nhập lại, `blocked` của Thùng rác với lệnh khôi phục, số của hộp dọn sạch với số đã dọn, tên hai nút khôi phục bất kỳ. 12 lượt × 300 bước: không lệch.
  (Lượt đầu cho đồng hồ lùi tới 2 ngày thì backup bị luật nhập 10 từ chối: ngày sau "hôm nay" của máy; đúng luật, không phải phát hiện.)
- Bản web ở chế độ exe giả, giữ file (`B\e2e\chain.spec.ts`): thiết lập ban đầu (VN, VNĐ, dữ liệu mẫu) → tạo KH, ghi chú KYC → xóa KH → Dọn sạch → xuất backup → Thiết lập lại sang English, USD, trắng → nhập backup VNĐ (10b, đủ hai tiền tệ, có nút) → Thiết lập lại từ hộp 10b, English, VNĐ, file backup → đổi về Tiếng Việt: đúng ở mọi bước, thứ tự `backup` rồi `save` đúng, mỗi lần thay một lần ghi (dọn: hai, một sau VACUUM), không lỗi console.
- Đang đọc file backup chậm thì sang mục Ngôn ngữ bấm English: app tải lại ngay, việc đọc bị bỏ mà không báo. ADR-0018 (phụ lục 13/12) chỉ kê phân tích AI, xuất Excel, sao lưu; không mất dữ liệu, chọn lại file là xong. Không ghi thành phát hiện.
- Fuzz dài: 140 lượt × 400 bước (56 000 bước; 8 331 lần khôi phục, 4 352 lần xóa lịch, 289 lần dọn sạch, 229 lần nhập backup, 71 lần Thiết lập lại xong, 70 lần Quay về, 290 lần đóng mở lại): không lệch. Thêm 12 × 300 bước ở English + USD, cả hai chế độ che tên: không lệch, không câu nào còn `{ô}` hay `undefined`, không hai nút khôi phục trùng tên.
- Đột biến lúc nạp file (`B\mut`, không sửa repo): 34 chỗ ở `app-data.ts`, `persist-queue.ts`, `trash-view.ts`, `setup-view.ts`, `language.ts`, `demo-snapshot.ts`, `tauri-storage.ts`.
  32 bị bắt, 2 sống (B3 và một chỗ tương đương).
- `storage.rs` thật, ngoài Tauri (`B\rust`): mười bản backup, khôi phục bản cũ nhất, thay dữ liệu, mở lại: ra B1.
- Ước cỡ backup của T-694: `leastBackupBytes` ≤ số byte thật ở VND và USD, có nháy, `\`, xuống dòng, emoji (0,993 lần): không từ chối nhầm file mà luật đúng byte cho qua.
- Windows, Ctrl+bấm hay bấm giữa vào link: đọc `wry` 0.55.1 (`webview2/mod.rs`), không có handler thì `SetHandled(true)`, không mở cửa sổ thứ hai.
- Đối chiếu dòng nghiệm thu NT-CD và NT-TR với chữ trong `vi.ts` và code: không thấy dòng nào sai. NT-DB, NT-EX, NT-MAC chỉ đọc lướt phần đầu mỗi dòng, chưa đối chiếu đủ.

## 4. File không đọc kỹ

- `app-data.test.ts`, `trash-view.test.ts`, `persist-queue.test.ts`, `setup-view.test.ts` và các test khác của gói: chỉ đọc tên ca, phần dựng và các ca liên quan; kiểm bằng đột biến thay vì đọc từng dòng.
- `src-tauri/src/ai.rs`: chỉ 18 dòng mới; phần cũ thuộc lượt trước, nội dung AI thuộc gói C.
- Test Rust trong `storage.rs`, `platform/mod.rs`: đọc một phần diff, không chạy lại (CI xanh ở code này).
- Phần macOS (`platform/macos.rs`, `tauri.macos.conf.json`): đọc hết nhưng không chạy được trên Windows.
- Mockup của vùng (`ngon-ngu-tien-te.html`, `settings-data.html`, `trash.html`): không mở; trục C đối chiếu theo spec §4.1, §4.2, ADR-0018 §7 và phụ lục, dòng nghiệm thu.
- `common\data-chain.md`: không đọc, đó là phần của chủ đề J.

## 5. Trục đã xét mà không thấy gì

- **S:** quyền Tauri, CSP, tên file xuất, đường dẫn Explorer / `open`, thư mục portable và link treo, mã lỗi Rust ↔ JS: đọc hết, không thấy lỗ.
- **G:** gói không có guardrail riêng; chỉ kiểm lần chạy AI chờ hay bị bỏ khi thay dữ liệu, bằng đọc code.
- **C, E:** (không so từng nét với mockup) thiết lập ban đầu, đổi ngôn ngữ, Thùng rác, Dọn sạch, nhập / xuất: hai fuzz, chuỗi trình duyệt ở mục 3.
- **P:** không đo lại; `baseline.md` cho mọi thao tác của gói đạt ngưỡng.
- **A:** không hai nút khôi phục trùng tên ở hai ngôn ngữ, bật hay tắt che tên; không đo cỡ chữ hay độ rộng (chủ đề K).

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |

## 7. Cuối phiên

- `git status --short`: rỗng; HEAD `406060ee9cb264219a04444530c53a6ef6f37b00`.
- Giữa phiên, một lần chạy Vitest với reporter JSON tạo `.vitest/json/output.json` trong worktree; đã xem rồi xóa ngay. `apps/desktop/dist` (gitignore) được build lại.
- Xong lúc 17:22 26/12/2026.
