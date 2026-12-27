XONG — gói J lượt 7, 22:00 26/12/2026

## 1. Phiên

- Bên: Claude (Claude Code, model Opus 5.6). Chủ đề J "Dữ liệu không mất" (kế hoạch §4). Không ultracode, không Workflow, không subagent.
- SHA: `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`; `git status --short` đầu phiên: rỗng. Bắt đầu 21:28 26/12/2026. Đầu phiên không có `project2c.exe` nào đang chạy.
- Exe: chép từ `common-2\exe` (SHA256 `a5857a63…4cae4`) vào `J\<lần>\`, tạo `Project2C-data\` trước lần chạy đầu; profile WebView2 riêng trong từng thư mục (`WEBVIEW2_USER_DATA_FOLDER`), cổng debug 9333. "Vị trí" ở Cài đặt → Dữ liệu là `C:\workspace\dr7\claude\J\01\Project2C-data\project2c.db`, kiểm trước khi thử lỗi. Không chạy file cài, không đụng `%LOCALAPPDATA%\com.heritas.lcrm\`, không lưu key, provider để mặc định.
- Công cụ: `J\harness\` (Playwright nối CDP, tắt cứng tiến trình do phiên mở, `dump.mjs` so mọi bảng của file bằng sql.js); `J\unit\` (Vitest ngoài repo, chạy thẳng `startAppData`, `closeAfterSaving`, `@p2c/db`). Ổ đầy: trả lỗi ở lớp IPC của trang. Hết bộ nhớ: `Uint8Array` của trang từ chối mảng lớn. Không làm đầy ổ hay bộ nhớ thật.
- Đã đọc: `common-2\data-chain.md` (sáu Issue và sáu PR), K1–K50, báo cáo gói A, B; phát hiện của C–H đọc lướt.

## 2. Phát hiện

### CLR7-J1

ID: CLR7-J1
Mức · trục: Low · E (việc bị chặn là đóng app; dữ liệu trên đĩa nguyên)
Vị trí: apps/desktop/src/main.tsx:173 (`failed`, trang lỗi khởi động không nghe nút đóng), cùng apps/desktop/src/shell/CloseGuard.tsx:53 (nơi duy nhất nghe, gỡ trong cleanup của React). Nơi tải lại trang: apps/desktop/src/routes/SettingsLanguage.tsx:34, apps/desktop/src/main.tsx:154
Tình trạng: CONFIRMED trên exe
Mô tả: sau khi app tự tải lại trang (đổi ngôn ngữ, hay "Bắt đầu" của Thiết lập lại từ đầu) mà lần mở dữ liệu ngay sau đó lỗi, trang lỗi bảo "đóng cửa sổ này và mở lại app" nhưng nút X không làm gì. F5 bị app chặn, menu chuột phải cũng vậy (đọc `block-reload.ts`); mở cửa sổ thứ hai thì nó bảo "hãy đóng cả hai cửa sổ rồi mở lại app". Chỉ còn cách tắt bằng Task Manager.
Nguyên nhân: Tauri giữ danh sách "trang có nghe close-requested" ở phía Rust và chặn việc đóng khi danh sách còn dòng (`tauri-2.11.6/src/manager/window.rs:171`). Tải lại trang không chạy cleanup của React nên dòng của trang cũ còn đó, còn trang mới chưa có ai trả lời.
Tái hiện (`J\harness`):
  - `t13-lang-held.mjs`: Cài đặt → Ngôn ngữ, giữ `project2c.db` bằng `[IO.File]::Open(…,'None')`, bấm thẻ ngôn ngữ kia. Trang "File dữ liệu đang bị chương trình khác giữ"; F5 không đổi gì; thả file ra; cửa sổ thứ hai: "Heritas L-CRM đang mở ở một cửa sổ khác … hãy đóng cả hai cửa sổ rồi mở lại app"; X ở cửa sổ đầu: 4 s sau vẫn còn.
  - `t12-reload-error.mjs`: `backups` bị chặn, trang tải lại → "Không sao lưu được file dữ liệu"; bấm X hai lần, 8 s sau vẫn còn. Cùng các lỗi đó ở lần mở đầu của tiến trình thì X đóng ngay (`t16-start.mjs`, `t22-folder.mjs`), vì chưa có trang nào trước đó.
  - `t27-x-in-reload.mjs`: tải lại thành công thì cú bấm X rơi vào lúc "Đang mở dữ liệu…" bị nuốt, phải bấm lại (dữ liệu mẫu và dữ liệu 10×).
  - `t10-crash.mjs`: cùng luật của Tauri, tiến trình trang chết (như khi hết bộ nhớ) thì WebView2 hiện "This page is having a problem"; X không đóng được (thử 9 s) cho tới khi bấm Refresh hay F5.
Cùng mẫu: `git grep -nE "onCloseRequested|\.listen\(" -- apps/desktop/src ':!*.test.*'`: chỉ `CloseGuard.tsx`. `git grep -n "location.reload" -- apps`: hai nơi tải lại trên exe như trên (`language.ts:104` là giá trị mặc định của `changeLanguage`). Có từ #1889 (T-606) và #2106 (T-615), trước đó app không tự tải lại. `known.md` không có mục nào.
Chặn phát hành: không (Low, trục E). Cần lần mở lỗi đúng ngay sau một lần tải lại.
Hướng sửa: trên exe, trang lỗi (và trang lúc đang tải) nghe `onCloseRequested` không chặn: hàm của `@tauri-apps/api` khi đó tự gọi `destroy`, quyền đã có. Đã thử trên exe bằng cách đăng ký từ trong trang lỗi: X đóng ngay (`t26-fix-idea.mjs`). Khoảng 3–6 dòng sản phẩm, 15 dòng test, một dòng nghiệm thu. Ca trang chết cần một lối ở Rust; để sau v1.0 cũng được, vì Refresh đưa app về đúng dữ liệu.

## 3. Kịch bản đã thử

Trên exe:

1. Lần đầu mở, Tiếng Việt · VNĐ · Dữ liệu mẫu: trước "Bắt đầu" chỉ có `project2c.lock`; sau đó một file đủ. X lúc đang tạo và tắt cứng lúc `.tmp` vừa xuất hiện: chưa có file dữ liệu, lần sau lại vào thiết lập. Lưu lỗi vì ổ đầy: báo lỗi, không file nào, bấm lại thì xong. Đạt.
2. Ghi khi file bị giữ, chỉ đọc, thư mục cấm tạo file, ổ đầy: dải nêu đúng nguyên nhân, file trên đĩa nguyên, "Thử lại" sau khi hết lỗi thì đủ. Đạt.
3. X khi chưa lưu được: hỏi; Escape ở lại; "Thử lại" lưu rồi đóng. X 50 ms sau một lệnh ghi: file có đủ. Đạt.
4. Tắt cứng 0–350 ms sau "Tạo team", 12 lần: file là bộ trước (10) hoặc bộ sau (2). `.tmp` còn sót được lần mở sau dọn. Đạt.
5. Tắt cứng khi Nhập backup / Nạp lại: 27 lần theo giờ (phần lớn rơi trước lúc ghi) và 6 lần đúng lúc `project2c.db.tmp` xuất hiện (+0…60 ms); 3 lần đúng lúc bản sao lưu đang ghi: luôn là một bộ đủ, `integrity_check` ok, khóa ngoại đủ. Đạt.
6. Nhập backup khi không sao lưu được: từ chối, dữ liệu và file cũ nguyên, lệnh ghi kế tiếp lưu được. Khi sao lưu được mà lưu thì không: bộ mới trong app, file còn bộ cũ, có cảnh báo, Nạp lại bị từ chối đúng lý do, "Thử lại" ra bộ mới đủ. Đạt.
7. Thiết lập lại từ đầu: X khi màn thiết lập đang mở → file nguyên; "Bắt đầu" lỗi → chưa ghi gì; Quay về rồi ghi → lưu được; thử lại (English, USD, trắng) → file mới, app mở lại đúng ngôn ngữ. Đạt.
8. X trong lúc Nhập backup, Nạp lại, sao lưu, "Bắt đầu" (0–1.500 ms): cửa sổ chờ 0,3–3,4 s rồi đóng, file là bộ mới đủ (ca chỉ sao lưu: bộ cũ). Lưu bộ mới lỗi thì hỏi; bỏ → bộ cũ đủ; "Thử lại" → bộ mới đủ. Đạt.
9. Hai cửa sổ một thư mục: cửa sổ thứ hai không đọc ghi gì, cửa sổ đầu vẫn ghi được, cả hai đóng bằng X. Đạt.
10. Hết bộ nhớ trên WebView2, file 14,1 MB (T-670, T-680, T-681 trước đây chưa thử trên WebView2 của exe): ghi thiếu chỗ cho file, thiếu chỗ cho journal; Nhập backup ở 0,14× / 1,06× / 1,3× cỡ file; Nạp lại ở 0,14× / 1×; Dọn sạch ở 0,14× (từ chối), 1,02× (dọn, không thu gọn), 5× (dọn và thu gọn). Từ chối thì dữ liệu nguyên, đủ chỗ lại thì mọi lệnh kế tiếp lưu đủ. Đạt.
11. Xuất → Nạp lại → Nhập, và thiết lập ban đầu ở thư mục mới từ chính file vừa xuất (15,7 MB; tên có nháy, `\`, emoji): mọi bảng giống hệt, chỉ giờ chạy migration khác. `exports` bị chặn: báo đúng. Tắt cứng lúc đang xuất: chỉ còn `.claim`, `.tmp`, lần sau dọn. Đạt.
12. Mở trên file hỏng đầu, hỏng giữa, cắt cụt, rỗng, mất file mà còn `backups\`, thư mục cấm ghi: đúng trang lỗi, file không đổi, không thêm backup, X đóng được. Đạt.
13. File schema 17 của dữ liệu 5× (72 MB) và 10× (144,7 MB): sao lưu bản cũ trước, nâng lên schema 23, đủ 7.480 / 14.960 KH; X hay tắt cứng ngay sau đó vẫn là một file đủ; ở 10×, tạo team rồi X ngay thì đóng sau 2,2 s, có đủ. Bộ nhớ trang cao nhất khi nâng schema bản 10×: 1,3 GB. Đạt. (Gắn Playwright từ đầu ở 10× thì trang chết lúc lưu; không gắn thì không, nên coi là do bộ dò.)
14. Trang chết 20 / 120 / 220 / 300 ms sau "Tạo team" rồi F5: màn hiện đúng những gì có trong file, lệnh ghi kế tiếp lưu được. Đạt; riêng nút X: J1.
15. Đổi ngôn ngữ, bình thường: đạt. Lần mở sau đó lỗi: J1.

Ở lớp dữ liệu (Node):

16. `oomfuzz.test.ts`, 189 lượt × 150 bước (≈ 28.000): lệnh ghi, Dọn sạch, Nạp lại, Nhập từ file vừa xuất, Thiết lập lại (xong, bị từ chối, quay về), Thử lại, đóng, mở lại; ≈ 5.200 bước có cấp phát bị từ chối, ≈ 4.300 bước lưu lỗi, ≈ 1.860 lần "Bắt đầu" bị từ chối. Bị từ chối thì dữ liệu đúng như trước; app nói đã lưu thì file giống dữ liệu đang hiện. Không lệch.
17. `overlap.test.ts`, 210 lượt × 60 bước, các lệnh chồng nhau trong lúc lưu chậm và có lỗi: 781 lần đóng, 638 lần mở lại, 3.796 lần soi file giữa chừng. File luôn là một trạng thái đủ, không cũ hơn lần app nói đã lưu; không bao giờ hai lần ghi cùng lúc. Không lệch.
18. Độ nhạy của 16 và 17 (sửa lúc Vite nạp, không đụng repo): phá hàng rào của T-668, T-670, T-681, `current = before` của Thiết lập lại, phép từ chối khi lần lưu trước lỗi, `after === failedExports`: cả sáu bị bắt. Không bắt được: bỏ `cache_spill = OFF`, bỏ lần thử chỗ trước `VACUUM` (file thử quá nhỏ; thân PR #2096, #2097 ghi test của repo giữ hai chỗ này), bỏ vòng chờ đầu của `flush()` (vòng cuối làm cùng việc).
19. Bộ nhớ sau 24 lần Nhập backup liền (file 10 MB): 31,6 → 30,7 MB mảng, không giữ lại DB cũ.

## 4. Không đọc kỹ, không thử

- Chủ đề J không có danh sách file. Đọc hết: `app-data.ts`, `persist-queue.ts`, `tauri-storage.ts`, `database.ts`, phần sản phẩm của `storage.rs`, `lib.rs`, `window.rs`, `platform/windows.rs`, `main.tsx`, `CloseGuard.tsx`, `close-guard.ts`, `SaveWarning.tsx`, `startup-error.ts`, `StartupError.tsx`, `block-reload.ts`, `SettingsDataFile.tsx`, `SettingsLanguage.tsx`, `language.ts`, `ConfirmWordDialog.tsx`. Đọc một phần: `purge.ts`, `backup.ts`, `ai-analysis.ts`, `SettingsBackup.tsx`, `SetupScreen.tsx`, `setup-view.ts`, `SettingsTrash.tsx`, `platform/mod.rs`. Không đọc `backup-validation.ts` và test của các file này: gói A, B đã đọc và thử đột biến.
- macOS: không có máy. Mọi kết luận trên là của Windows.
- Mất điện thật, đăng xuất hay tắt Windows khi app đang mở, rút USB giữa lúc ghi, ổ mạng: không thử.
- Ổ đầy thật (NT-DB-16) và link treo (NT-DB-26): không thử; ổ đầy chỉ giả ở lớp IPC.
- Lần chạy AI kết thúc đúng lúc thay dữ liệu: chỉ đọc code.
- Không dựng lại CLR7-A1, CLR7-B1, CLR7-B2 dù cùng luồng.

## 5. Trục đã xét mà không thấy gì

- **D:** toàn bộ mục 3. Sau mỗi lỗi đã chèn, file là bộ trước hoặc bộ sau, đủ; lệnh ghi kế tiếp chạy; backup vừa xuất nhập lại được.
- **S:** thư mục portable, khóa thư mục, trang cũ không ghi đè sau khi tải lại, `exports` không ghi đè: đọc `storage.rs`, `lib.rs` và thử như trên.
- **C:** câu báo của mỗi lỗi khớp việc đã xảy ra. Đối chiếu bằng app các dòng NT-DB-01…05, 07…09, 13, 14 (phần backup), 17, 19, 22…25: không dòng nào sai.
- **P:** không đo để so ngưỡng; các số giờ ở trên chỉ để biết cửa sổ có chờ hay không.
- **T:** J1 không có test nào giữ (e2e giả lập exe không có luật "còn người nghe thì chặn đóng" của Tauri).
- **G, A:** ngoài chủ đề, không xét.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |

## 7. Cuối phiên

- `git status --short`: rỗng; HEAD `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`.
- Không còn `project2c.exe` nào do phiên mở. Quyền cấm và thuộc tính chỉ đọc đặt ở thư mục thử đã gỡ. Đã xóa hai thư mục thử lớn của chính phiên (`J\06`, `J\08`: bản chép dữ liệu 5×, 10×).
- Xong lúc 22:00 26/12/2026.
