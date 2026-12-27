# Tổng hợp deep review lượt 7 — Claude, Neon, GPT (trước nghiệm thu v1.0)

- **Issue:** #2120 (T-698). Kế hoạch: `docs/process/deep-review-luot-7.md`. Luật: ADR-0001 phụ lục M26.
- **Hai SHA ghim:** gói A–F và H ở `406060ee`; gói G và chủ đề I, J, K ở `2bcf2737` (`406060ee` cộng đúng PR #2122, khối "Khách hàng theo nhóm" mới). Mọi vị trí trong file này theo `2bcf2737`.
- **Báo cáo gốc:** `docs/reviews/raw/2026-12-27/{claude,neon,gpt}/`. Probe và log ở `C:\workspace\dr7*` trên Home PC, giữ tới phát hành v1.0.
- **Bên review:** Claude Opus 5.6 (11 phiên), Neon (8 cuộc chat trong Antigravity), GPT `gpt-6.3-astra` mức `high` qua Codex CLI 0.177.3 (8 gói). Đủ 27 báo cáo `XONG`.

## 1. Kết luận

**CHƯA SẴN SÀNG nghiệm thu v1.0** ở `2bcf2737`, theo §5 của kế hoạch: còn **7 vấn đề chặn phát hành**. Không có Critical, không có High. Owner duyệt cả bốn đề xuất ngày 27/12/2026 và trả lời thêm bốn câu (§9); Issue sửa ở §10.

| DR6 | Người dùng gặp gì | Mức · trục | Từ |
|---|---|---|---|
| DR6-213 | Tạo khách hàng từ trang của một RM: bấm Lưu, hộp đóng như đã lưu, nhưng KH **không được lưu** và chữ vừa gõ mất. Lần nào cũng vậy | Medium · D | Claude F, GPT F |
| DR6-214 | Trên Mac, thoát bằng ⌘Q thì app tắt ngay: không chờ lưu xong, không hỏi khi còn thay đổi chưa lưu được | Medium · D | Claude B |
| DR6-215 | Khôi phục một bản backup cũ rồi thay dữ liệu: bản app vừa hứa "Backup: …" có thể bị xóa ngay ở lần mở app kế tiếp | Low · D | Claude B, GPT B |
| DR6-216 | Nhập một backup còn tốt lúc máy hết bộ nhớ: app nói "File hỏng", nên người dùng có thể bỏ bản còn tốt | Low · D | Claude A |
| DR6-217 | Nhập một backup bị hỏng mã hóa chữ: app nhận, và tên có dấu thành ký tự lạ mà không báo | Low · D | GPT B |
| DR6-218 | Đang che tên KH mà lý do loại một phân tích AI vẫn trích nguyên câu của AI, kể cả tên người | Low · S | GPT C, GPT E |
| DR6-248 | Cạnh nút phân tích AI, app hứa "Không gửi tên, mã KH, ghi chú", trong khi chữ RM tự gõ trong dữ kiện KYC được gửi nguyên văn, kể cả tên người | Low · S | GPT C |

- **93 phát hiện** (Claude 31, Neon 27, GPT 35) → **35 vấn đề** DR6-213…246 và DR6-248: 7 chặn, 1 Owner chấp nhận (DR6-219), 27 không chặn (26 Low, 1 Nit). DR6-248 là phần GPR7-C4 tách khỏi DR6-240, vì Owner xếp nó thành vấn đề chặn (§9 Q6). 10 phát hiện hạ xuống Nit, không ghi (§6). 0 phát hiện sai sự kiện. Thêm DR6-247 khi sửa theo review của PR này (§5): báo cáo Claude B chỉ nhắc trong phần quét, không đếm thành phát hiện; Owner chấp nhận.
- **Số liệu và dữ liệu:** chủ đề I so 3,5 triệu con số giữa mọi màn, file Excel và một phép tính viết riêng: không con số nào sai. Chủ đề J tắt cứng, giữ file, chặn ghi, giả hết bộ nhớ trên exe thật: file luôn là bộ trước hoặc bộ sau, đủ.
- **Sau file này:** 8 Issue sửa (§10): sáu cho bảy vấn đề chặn, hai cho hai vấn đề không chặn làm trượt dòng nghiệm thu (DR6-222, 223) → một phiên sạch review lại vùng của DR6-213, DR6-214 (vì có Medium) → build bản mới cho Windows và Mac → nghiệm thu đầy đủ. Không có lượt 8.

## 2. Số liệu và so ba bên

### 2.1 Theo báo cáo (mức do bên đó gán)

| Bên | A | B | C | D | E | F | G | H | I | J | K | Cộng | High | Medium | Low | Nit |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Claude | 3 | 3 | 1 | 4 | 3 | 3 | 2 | 3 | 1 | 1 | 7 | **31** | 0 | 2 | 27 | 2 |
| Neon | 3 | 5 | 1 | 4 | 4 | 3 | 3 | 4 | — | — | — | **27** | 1 | 2 | 24 | 0 |
| GPT | 2 | 4 | 4 | 4 | 7 | 4 | 5 | 5 | — | — | — | **35** | 0 | 1 | 32 | 2 |
| **Cộng** | | | | | | | | | | | | **93** | 1 | 5 | 83 | 4 |

GPT chạy gói G hai lần. Bản đầu trên `406060ee` (`gpt/G-ban-1.md`, 5 phát hiện) không tính vào bảng: ba cái trùng bản sau, một cái mới gộp vào DR6-239, một cái chốt Nit (§6).

### 2.2 Theo vấn đề đã gộp

| | Claude | Neon | GPT |
|---|---:|---:|---:|
| Vấn đề chạm tới (trong 35) | 18 | 13 | 20 |
| Chỉ bên này thấy | 6 | 6 | 9 |
| Vấn đề chặn tìm được (trong 7) | 4 | 0 | 5 |
| Chặn mà chỉ bên này thấy | 2 (⌘Q; "File hỏng" khi hết bộ nhớ) | 0 | 3 (mã hóa chữ; che tên; câu "Không gửi tên") |
| Đề xuất chặn / được giữ | 3 / 3 | 4 / 0 | 7 / 4, thêm 1 Owner chấp nhận; DR6-248 thì GPT không đề xuất chặn |
| Thời gian một gói A–H | 17–97 phút | 18–46 phút khi chạy liền (C, G có quãng nghỉ) | 13–17 phút khi chạy liền (C, F, H chờ hạn mức) |

- Hai vấn đề được cả ba bên cùng thấy: DR6-222, DR6-226. Bảy vấn đề Claude và GPT cùng thấy, ba vấn đề Claude và Neon, hai vấn đề Neon và GPT.
- Neon hay xếp mức cao: một High, hai Medium đều về Low (§6). Neon mạnh ở màn hình thật: phần lớn vấn đề chỉ Neon thấy nằm ở giao diện hay file Excel.
- GPT không mở app ở bảy gói A–F, H: gói D, E thử dựng bản web và bị sandbox chặn (`pnpm build:web` cần mạng), năm gói kia không thử. Phần màn hình của GPT được thử lại ở bước tổng hợp.

## 3. Cách kiểm

Phiên tổng hợp (Claude Opus 5.6, phiên chính, không subagent) đọc đủ 27 báo cáo và bản G đầu của GPT, rồi kiểm trên checkout chính ở `2bcf2737`:

- **Mọi đề xuất chặn (14)** và mọi vấn đề ở §4: đọc code, chạy lại probe do phiên này viết hay chép sang, và quét lại cùng mẫu. DR6-214 chỉ kiểm được trên mã nguồn thư viện, vì không có Mac; DR6-248 chỉ đọc code, phần chạy là probe của GPT C.
- **Phát hiện của Neon và GPT:** chạy lại trên lớp dữ liệu, hàm của màn, hay bản web ở Edge. Phát hiện nào probe gốc dừng giữa chừng thì đọc code và lấy phần kết quả đã in.
- **Phát hiện không chặn của Claude:** đọc code ở vị trí nêu; chạy lại DR6-224, 225, 227, 228 (phần Kanban), 229, 230 và 233.
- **Phát hiện "test hở" (trục T):** chạy lại 18 đột biến lúc Vite nạp file; cả 18 vẫn xanh. Riêng CLR7-B3 chạy 34 ca có chữ "start" của `app-data.test.ts`, không chạy cả file. GPR7-D2, D3 đọc code. Ba chỗ nữa của CLR7-A2, A3 (`brief-view.ts:325`, `:353`, `backup-validation.ts:245`) do lượt kiểm chéo chạy, cũng vẫn xanh.
- **Không có gì trong repo bị sửa khi kiểm.** Probe ở thư mục tạm của phiên.

## 4. Vấn đề chặn phát hành

Ngân sách ở mục này là ước lượng lúc tổng hợp. Cỡ của từng Issue đo lại trên bản dựng thử, ở §10.

### DR6-213 — Tạo KH từ trang RM không lưu (CLR7-F1, GPR7-F1)

- **Vị trí:** `apps/desktop/src/routes/customers/CustomerDialogs.tsx:271`; lộ ở `apps/desktop/src/routes/team/RmPage.tsx:420`.
- **Nguyên nhân:** `onCreated?.(data.run(…))`. Nơi gọi không truyền `onCreated` thì JavaScript bỏ qua cả lời gọi lẫn tham số, nên lệnh ghi không chạy; `onClose()` vẫn chạy.
- **Kiểm:** bản web, RM mới → **+ Khách hàng** → **Lưu KH**: hộp đóng, trang vẫn ghi "chưa phụ trách KH nào", màn Khách hàng tìm không ra. Cùng hộp mở từ màn Khách hàng thì lưu được.
- **Vì sao Medium, không High:** có đường vòng (tạo ở màn Khách hàng), trang phía sau vẫn nói RM chưa có KH, dữ liệu đã lưu không mất.
- **Vì sao lọt:** `e2e/team.spec.ts` dừng trước nút Lưu; dòng nghiệm thu NT-TM-20 (b) cũng bảo bấm **Hủy**.
- **Sửa:** chạy lệnh ghi trước, rồi mới gọi `onCreated?.(created)`. Kéo dài ca e2e tới khi thấy KH trong bảng của RM. Đổi NT-TM-20 (b) thành lưu thật.
- **Quét cùng mẫu:** `git grep -nP '\?\.\((?!\s*\))' -- apps/desktop/src packages ':!*.test.*'` ra 16 chỗ có tham số: sáu ở `apps/desktop/src`, mười ở `packages/db` và `packages/ui`; chỉ `CustomerDialogs.tsx:271` có lệnh ghi trong tham số. Ba nơi dùng `CustomerFormDialog`: `CustomersScreen.tsx:282` và `CustomerProfile.tsx:299` đúng, `RmPage.tsx:420` sai.
- **Ngân sách:** 2–4 dòng sản phẩm, 6–15 dòng test.

### DR6-214 — ⌘Q trên macOS bỏ qua bước lưu khi đóng (CLR7-B2)

- **Vị trí:** `apps/desktop/src-tauri/src/lib.rs` (`run`, không dựng menu, không nghe sự kiện thoát); `apps/desktop/src/shell/CloseGuard.tsx:53` chỉ nghe yêu cầu đóng cửa sổ.
- **Cơ chế, đọc trên bản thư viện mà `Cargo.lock` ghim:** Tauri 2.11.6 gắn menu mặc định có mục Quit → muda 0.19.3 gửi `terminate:` → tao 0.35.3 không cài `applicationShouldTerminate` nên macOS cho thoát ngay. Sự kiện mà `CloseGuard` chờ không phát ra. Nút đỏ và ⌘W thì đi đúng đường.
- **Hậu quả:** mất thay đổi nếu thoát lúc đang ghi (0,15 giây ở dữ liệu 1×), lúc đang Nạp lại / Nhập / Thiết lập lại; và mất mọi thay đổi chưa ghi được khi app đang báo "Chưa lưu được dữ liệu vào file". Trái S2-6 của spec Phase 6 và chương 1 của hướng dẫn sử dụng.
- **Vì sao Medium:** ⌘Q là cách thoát thường dùng trên Mac và phần mất không lấy lại được, dù chỉ xảy ra khi còn thay đổi chưa ghi. Mức này cũng đòi một phiên review lại vùng, cần cho phần macOS vì không test tự động nào chạy được nó.
- **Chưa thử trên Mac.** Cách thử, khoảng 2 phút: trong Finder khóa file `project2c.db` (Get Info → Locked), sửa một KH cho dải "Chưa lưu được…" hiện, nhấn ⌘Q. Theo mã thì app tắt ngay; bấm nút đỏ thì có hộp hỏi.
- **Sửa:** §9 Q2. Thêm một dòng nghiệm thu NT-MAC thử ⌘Q khi chưa lưu được.
- **Quét cùng mẫu:** `git grep -nE 'onCloseRequested|CloseRequested|ExitRequested|RunEvent|enable_macos_default_menu|\.menu\(' -- apps`: `CloseGuard.tsx:11`, `:53` và một chú thích của `tauri-contract.test.ts:424`. Windows không dính: X, Alt+F4 và đóng từ taskbar đều là yêu cầu đóng cửa sổ.
- **Ngân sách (Q2 a):** 30–45 dòng sản phẩm (Rust), 10–25 dòng test.

### DR6-215 — Bản backup vừa hứa bị xóa ở lần mở kế tiếp (CLR7-B1, GPR7-B1)

- **Vị trí:** `apps/desktop/src-tauri/src/storage.rs:267` (`copy_to_backups`), `:586` (`prune_backups`), `:532` (`latest_backup`).
- **Cơ chế:** app giữ mười bản, bỏ bản có số nhỏ nhất. File đang dùng giống hệt một bản cũ thì app dùng lại bản đó nhưng giữ số cũ, nên bản cũ thứ k trong mười bản mất sau k lần chép, và bản cũ nhất mất ngay lần kế tiếp. Gặp khi: chép một bản trong `backups\` thành `project2c.db`, mở ra, chưa sửa gì, rồi Nạp lại / Nhập / Thiết lập lại / Dọn sạch. Thiết lập lại tự mở lại app nên mất ngay.
- **Kiểm:** biên dịch thẳng `storage.rs` ngoài repo: thông báo ghi `project2c-s00000001-…`, mở lại thì file đó không còn và không bản nào còn dữ liệu cũ. Cài đặt → Dữ liệu cũng ghi sai "mới nhất".
- **Sửa:** khi dùng lại một bản không phải bản mới nhất thì đổi tên nó sang số kế tiếp rồi trả tên mới.
- **Quét cùng mẫu:** `git grep -nE 'copy_to_backups\(|find_copy\(|prune_backups\(|latest_backup\(' -- apps/desktop/src-tauri/src`: một đường chép duy nhất; mọi lệnh thay dữ liệu đi qua nó.
- **Ngân sách:** 10–25 dòng sản phẩm, 25–60 dòng test.

### DR6-216 — Hết bộ nhớ khi nhập backup bị báo là "File hỏng" (CLR7-A1)

- **Vị trí:** `packages/db/src/backup.ts:177` (`fromFile` đổi mọi lỗi thành `BACKUP_INVALID`); màn đọc ở `apps/desktop/src/routes/SettingsBackup.tsx:186` và `apps/desktop/src/setup/setup-view.ts:218`.
- **Kiểm:** backup 11 MB, từ chối cấp bộ nhớ ở 30 thời điểm: 24 lần ra "file hỏng", 6 lần ra đúng lỗi của máy. Đủ bộ nhớ thì chính file đó nhập được.
- **Vì sao trục D:** Claude A ghi trục E và để phiên tổng hợp quyết. Câu sai này nói về chính bản backup, và người tin nó sẽ bỏ một bản còn tốt.
- **Sửa:** `fromFile` cho lỗi của máy đi qua nguyên vẹn, chỉ đổi lỗi ràng buộc và migration. Hai màn đã có sẵn câu cho lỗi của máy.
- **Quét cùng mẫu:** `git grep -n 'instanceof DbError' -- packages apps/desktop/src ':!*.test.*'`: 17 chỗ của sản phẩm, chỉ `backup.ts:177` biến lỗi lạ thành kết luận về file.
- **Ngân sách:** 3–8 dòng sản phẩm, 20–30 dòng test.

### DR6-217 — Nhập backup nhận chữ hỏng mã hóa (GPR7-B3)

- **Vị trí:** `apps/desktop/src/routes/SettingsBackup.tsx:182`, `apps/desktop/src/setup/SetupScreen.tsx:160` (cả hai dùng `file.text()`).
- **Cơ chế:** `file.text()` tự thay byte UTF-8 sai bằng ký tự `�` trước khi app kiểm file. Phần còn lại vẫn là JSON đúng nên app nhận, và tên có dấu bị lưu sai. Gặp khi file hỏng một phần, hay từng được mở rồi lưu bằng chương trình khác ở bảng mã khác.
- **Kiểm:** đổi một byte trong "Sao Mai": app nhập xong, team thành `S�o Mai`; bộ giải mã nghiêm ngặt thì từ chối.
- **Sửa:** một hàm đọc chung cho hai màn, giải mã bằng `TextDecoder('utf-8', { fatal: true })`, lỗi thì là `BACKUP_INVALID`. File thật sự chứa `�` do người dùng gõ vẫn nhập được.
- **Quét cùng mẫu:** `git grep -nE '\.text\(\)|FileReader|TextDecoder|readAsText|\.arrayBuffer\(' -- apps packages ':!*.test.*'`: ba chỗ; `demo-snapshot.ts:28` đọc nhị phân, đúng.
- **Ngân sách:** 12–20 dòng sản phẩm, 30–45 dòng test.

### DR6-218 — Che tên không che lý do loại phân tích AI (GPR7-C1, GPR7-E5)

- **Vị trí:** `issueText` ở `apps/desktop/src/routes/customers/KycWebSession.tsx:20`, dùng ở `:98`, `KycIntelligence.tsx:609`, `KycHistory.tsx:152`. Cùng họ: `apps/desktop/src/routes/SettingsTrash.tsx:447`.
- **Cơ chế:** lý do loại trích nguyên cụm chữ của AI. VA6a (Owner 17/11/2026) quyết chữ AI hiện thành "•••" khi che tên. Tên người lọt vào khi RM đã ghi tên đó trong một dữ kiện KYC.
- **Kiểm:** bật che tên, dán câu trả lời vi phạm hai lần: tên KH ở đầu hồ sơ là "J. M.", còn lý do ghi `contains "Brief Jane Morgan on the Insurance Act"` ở cả ba nơi, và vẫn vậy sau khi xuất rồi nhập backup.
- **Phần cùng họ, tự nó là Low · C:** câu "Đang lọc: Tên có …" của Thùng rác nhắc lại tên vừa gõ khi đang che; ô lệnh và ô tìm KH đã che câu này.
- **Sửa:** cả ba nơi đọc trạng thái che, ẩn phần trích, giữ mã luật và vị trí; câu của Thùng rác dùng cách che của ô lệnh. Không đổi bản lưu, prompt hay yêu cầu sửa gửi AI.
- **Quét cùng mẫu:** `git grep -nE 'issueText\(|query\.trim\(|filterParts\(' -- apps/desktop/src ':!*.test.*'`: ba nơi gọi `issueText` và một nơi của Thùng rác sai (câu của Thùng rác dựng ở `trash-view.ts:88`, `:91`); `CustomersScreen.tsx:307`, `CommandPalette.tsx:292` đúng; `RmSearch.tsx:92` tìm RM, không thuộc diện che.
- **Ngân sách:** 20–35 dòng sản phẩm, 55–80 dòng test.

### DR6-248 — App hứa không gửi tên, nhưng chữ RM gõ được gửi nguyên văn (GPR7-C4)

- **Vị trí:** ba câu: cạnh nút phân tích ở `apps/desktop/src/i18n/vi.ts:258` (`en.ts:1865`), và hai câu của Cài đặt → AI ở `:666`, `:671` (`en.ts:2283`, `:2288`).
- **Cơ chế:** app bỏ tên, mã KH và ghi chú của hồ sơ, đúng spec Phase 5 §6.1, và cũng theo spec đó gửi nguyên văn giá trị dữ kiện (`packages/ai/src/schema.ts:371`). Tên người RM gõ trong một dữ kiện vì vậy được gửi tới OpenCode, hay nằm trong tin nhắn dán vào ChatGPT. Câu chữ hứa quá điều app làm.
- **Kiểm:** đọc `sentValue` và hai nơi hiện câu; probe của GPT C cho thấy tin nhắn copy chứa tên đã gõ.
- **Vì sao trục S:** trục này gồm "dữ liệu gửi đi tối thiểu", và lời hứa nằm ngay cạnh nút. GPT ghi Low · C; Owner chốt Low · S, sửa trước v1.0 (§9 Q6).
- **Sửa:** chỉ câu chữ, hai ngôn ngữ: nói rõ app bỏ gì của hồ sơ, và chữ RM gõ thì gửi nguyên văn. Dữ liệu gửi đi không đổi. Cùng sửa spec §9.3, hướng dẫn chương 6 và bốn dòng nghiệm thu (NT-AI-01, NT-AI-10, NT-AI-26 (d), NT-CA-08).
- **Quét cùng mẫu:** `git grep -nE "[Kk]hông(\*\*)? gửi(\*\*)? tên|không(\*\*)? có tên(, mã| hay mã)|No names?, customer|no name, no customer" -- apps e2e docs/user-guide docs/design/phase-5-ai.md docs/design/mockups docs/testing docs/golden`: 24 chỗ. Sáu câu của app, bốn chỗ e2e và tám chỗ tài liệu phải sửa, cùng ảnh `docs/user-guide/img/09-cai-dat-ai.png` mà lệnh quét không thấy; `e2e/customer-ai.spec.ts:66`, §6.1 của spec và golden đúng; ba chỗ của mockup `ai.html` ghi vào "Lệch mockup đã biết".
- **Ngân sách:** 12–14 dòng sản phẩm, 8–20 dòng test.

## 5. Owner chấp nhận và không chặn

### DR6-219 — Đồng hồ máy bị chỉnh lùi giữa hai lần mở app (GPR7-A1) · Low · D

Mốc thời gian của app chỉ tăng đều trong một lần mở (`packages/db/src/database.ts:254`), đúng phạm vi Owner chọn ngày 08/11/2026 (lượt 6, Q1 a; luật nhập 16 của spec Phase 3). GPT nêu hai hậu quả khi đồng hồ lùi giữa hai lần mở:

- **Forecast lấy số cũ.** Một KH có hai lịch hẹn cùng mang case size: số gõ sau khi đồng hồ lùi bị coi là cũ hơn. Đã chạy lại: lùi một giờ thì Forecast tuần lấy 100 thay vì 200.
- **Backup vừa xuất bị từ chối**, chỉ khi hai lệnh ở hai lần mở trùng đúng một phần nghìn giây. Không đáng kể.

Theo §5 thì Low ở trục D là chặn. Nhưng đây là giới hạn đã biết của một quyết định Owner, nên để Owner chọn. **Owner 27/12/2026: chấp nhận** (§9 Q3), vào phần ACCEPTED của sổ.

### DR6-247 — Tắt máy hay đăng xuất Windows khi còn thay đổi chưa lưu (nhắc ở phần quét của CLR7-B2) · Low · D

- **Cơ chế, đọc trên tao 0.35.3** (`event_loop.rs:2382`): thư viện chưa xử lý câu Windows hỏi trước khi tắt (`WM_QUERYENDSESSION`); tới `WM_ENDSESSION` thì vòng lặp của app dừng luôn, `CloseGuard` không được hỏi. Chưa thử tắt máy thật.
- **Hậu quả:** cùng loại DR6-214. Mất thay đổi đang ghi dở (0,15 giây ở dữ liệu 1×), và mọi thay đổi chưa ghi được khi app đang báo "Chưa lưu được dữ liệu vào file". File trên đĩa vẫn là bộ trước hoặc bộ sau, đủ (chủ đề J).
- **Vì sao Low, không Medium như DR6-214:** ⌘Q là cách thoát thường ngày trên Mac; tắt máy đúng lúc còn thay đổi chưa lưu thì hiếm hơn nhiều, và khi chưa lưu được thì app đang báo sẵn trên màn.
- Theo §5 thì vẫn chặn, như DR6-219. Sửa phải tự nối vào Windows. **Owner 27/12/2026: chấp nhận** (§9 Q5), cùng giới hạn với Quit ở Dock và đăng xuất trên Mac; vào phần ACCEPTED của sổ.

### Không chặn: vào sổ, nhãn `[khi sửa file]`

Vị trí và cách sửa từng mục ở `docs/state/review-notes.md`, nhóm "Deep review lượt 7". Lệnh quét của từng họ ở phần "Cùng mẫu" của phát hiện, trong báo cáo gốc. DR6-222 và DR6-223 có Issue riêng (§10), vì để nguyên thì NT-BC-06 và NT-BC-25 (a) không đạt.

| DR6 | Vấn đề | Phát hiện | Mức · trục |
|---|---|---|---|
| 220 | Thiết lập lại từ đầu không xét việc đang chạy: AI báo bận tới 2 phút sau khi đổi bộ dữ liệu; đổi ngôn ngữ bỏ ngang việc đọc file backup hay màn Thiết lập lại | NER7-B1, B2, E1 | Low · E |
| 221 | Sau khi app tự tải lại mà mở dữ liệu lỗi, nút X không đóng được cửa sổ; phải tắt bằng Task Manager. Trên Windows, tiến trình của trang chết thì X cũng không đóng được tới khi bấm Refresh. Dữ liệu nguyên | CLR7-J1 | Low · E |
| 222 | Báo cáo · Lịch hẹn: ở mốc hay kỳ chưa bắt đầu, lịch đã dời hay hủy hiện "—" nhưng vẫn cộng vào Tổng; file Excel cũng vậy. NT-BC-06 (Tổng bằng tổng các mốc) không đạt khi gặp | CLR7-I1, NER7-H1, GPR7-H4 | Low · C |
| 223 | Excel, sheet Forecast: KPI tháng ở dòng Tổng là số cứng, sửa KPI một team thì Tổng không đổi. NT-BC-25 (a) sẽ không đạt ở điểm này | NER7-H2 | Low · C |
| 224 | In Bản tin kỳ Năm của một RM hay một team ra 5 tờ thay vì 3 hay 4 | CLR7-H1, K7 | Low · C |
| 225 | Bản in ghi giờ mở Bản tin, không phải giờ in | CLR7-H3, GPR7-H1 | Low · C |
| 226 | Quay lại không về đúng chỗ cũ: Báo cáo, ô tìm KH ở Kanban, mục của Cài đặt | CLR7-H2, NER7-B4, GPR7-F3 | Low · C |
| 227 | English ghi tháng bằng số: "Month 9", "09/2026" | CLR7-K2, NER7-E3, F3, G2, H3 | Low · C |
| 228 | English: ở cửa sổ hẹp, tên trên thẻ KH còn 0–3 chữ, số đếm ra ngoài thẻ, tên team gãy giữa từ; hộp "Empty Trash?" gãy chữ ở mọi cỡ cửa sổ | CLR7-K1, K3, K4, K5 | Low · C |
| 229 | Khách hàng dạng Bảng: gõ vào ô tìm mà bảng không lọc | CLR7-F2, NER7-F2 | Low · C |
| 230 | Thanh công cụ hẹp cắt tên màn trước viên "Lưu ý"; viên chỉ ghi "trong ngày", hay bỏ năm của lịch ở năm khác | CLR7-E1, E2; GPR7-E7 | Low · C |
| 231 | Hồ sơ KH ghi phí dạng gọn: $12,345.67 thành "$12.35K"; golden và mockup nói hai cách | CLR7-K6 | Low · C |
| 232 | Hai thứ trùng tên không phân biệt được: ô điền case size, thẻ KH khi che tên, báo cáo của hai RM cùng tên | GPR7-F2, G1, E4 | Low · E |
| 233 | Nút con mắt, kính lúp: trình đọc màn hình đọc tên hai lần | CLR7-D3, NER7-D3 | Low · A |
| 234 | Chế độ tương phản cao của Windows: thẻ khóa giống thẻ mở; thẻ đang chọn chỉ còn dấu ✓, nút che tên đang bật chỉ còn icon và chữ, vì nền, viền và vòng vàng đều mất | NER7-D1 | Low · A |
| 235 | Forecast: trình đọc màn hình đọc "12 lịch thiếu case size" cho ngày có 12 lịch mà chỉ vài lịch thiếu | NER7-G1 | Low · A |
| 236 | Vài chuyển động và lớp sáng nền đã duyệt ở mockup chưa có trong app | CLR7-D2, D4; GPR7-D1 | Low · C |
| 237 | Lớp chồng khi chuyển hộp thoại; thông báo cũ và tiêu đề cửa sổ cũ nằm trên màn Thiết lập lại | NER7-D4, E2, E4 | Low · E |
| 238 | Ô nhập: lỗi cũ của ô key không mất khi gõ lại; ô ngày Tùy chọn báo lỗi chỉ bằng màu; `1,500,000.000` không có gợi ý | NER7-C1, D2, A2 | Low · C |
| 239 | Câu nói sai điều sẽ xảy ra: case size "vào Forecast" cả khi lịch bị loại, nhóm bị khóa vẫn được chọn khi sửa kết quả, hộp Nạp lại thiếu câu giữ tiền tệ, "cùng số ngày" khi tháng trước ngắn hơn | GPR7-F4, NER7-F1, NER7-B3, GPT G bản 1 | Low · C |
| 240 | KYC Intelligence: đầu panel ghi nguồn của bản mới khi xem bản cũ; Mock giữ số con khi ghi chú nói không còn (phần thứ ba, GPR7-C4, tách thành DR6-248) | GPR7-C2, C3 | Low · C |
| 241 | Bảng nổi của Forecast bị cắt khi thu nhỏ cửa sổ; bảng điền case size làm trang dài ra, lăn ngoài bảng thì mất số đang gõ | GPR7-G3, G5 | Low · E |
| 242 | % về đích và % KPI khi số âm: màn ghi 0%, Excel ghi số âm; đúng bằng KPI thì ghi "vượt 0 VNĐ" | GPR7-G2, H3; NER7-G3 | Low · C |
| 243 | Để màn mở qua nửa đêm: bảng Lịch hẹn sắp theo trạng thái không xếp lại; câu "đã xuất" vẫn trỏ file của hôm trước | GPR7-D4, H2 | Low · E |
| 244 | "Lưu ý" giữ năm việc gần nhất theo giờ bắt đầu, nên việc vừa xong có thể biến mất | GPR7-E3 | Low · E |
| 245 | Chỗ code đúng mà không test nào giữ: 21 chỗ đã chạy đột biến vẫn xanh, ba nhánh nhỏ của CLR7-F3, và hai lỗ của bộ kiểm style | CLR7-A2, A3, B3, D1, E3, F3, G1; GPR7-D2, D3 | Low · T |
| 246 | Bốn dòng của danh sách nghiệm thu ghi sai điều app làm đúng: NT-AI-11, NT-FC-01, NT-CH-21, NT-TQ-33 | CLR7-C1, G2; GPR7-E6, G4 | Nit · C |

## 6. Mức và trục phiên tổng hợp đã đổi

Hạ xuống Nit khi thao tác thật ở v1.0 không đi tới được, hoặc chỉ sai một câu chữ. "Hiếm" thì vẫn là Low.

| Phát hiện | Bên ghi | Chốt | Lý do |
|---|---|---|---|
| NER7-H1 | High · C | Low · C | Tổng đúng, chỉ một ô hiện "—" thay vì số. Phần vẽ của mockup, NT-BC-06 và chú thích của code (PR #1750) chọn "—"; golden và chữ của mockup (`bao-cao.html:413`) nói vẫn đếm: tài liệu mâu thuẫn |
| NER7-H2 | Medium · C | Low · C | Số trong file đúng lúc xuất; chỉ sai khi người nhận sửa KPI trong Excel |
| NER7-B1 | Medium · E | Low · E | Cần Thiết lập lại đúng lúc AI đang chạy; tối đa 2 phút, có câu "Đang có một yêu cầu AI khác", không mất dữ liệu |
| CLR7-A1 | Low · E | Low · D | §4, DR6-216 |
| NER7-A1 | Low · D | Nit · E | Cần lần xuất file hỏng và cả bước mở lại kết nối, vốn không cần thêm bộ nhớ đáng kể, cũng hỏng. Đã chạy lại: file trên đĩa nguyên, trạng thái lưu ghi đúng lỗi gốc, mọi lệnh sau đều bị từ chối. Theo code, sửa như đề xuất thì app sẽ báo đã dọn xong trong khi chưa lưu được gì |
| GPR7-E1 | Low · D | Nit · E | Phải xóa cùng một bản ghi ở cả hai bộ dữ liệu, rồi giữ chuột hay tiêu điểm trên thông báo suốt lúc chọn file, đọc và xác nhận nhập; rời ra thì nó mất sau 4,2 giây. Nếu gặp thì chỉ khôi phục một dòng, có báo và xóa lại được |
| GPR7-E2 | Low · S | Nit · E | Hành vi đã chọn, có chú thích và ca test (`apps/desktop/src/shell/name-mask.test.ts:200`); cần bộ nhớ của WebView ném lỗi sau khi đã chạy được |
| NER7-A3, NER7-B5 | Low | Nit | Không đường nào của app hôm nay đi tới, như chính báo cáo ghi |
| NER7-H4, GPR7-A2, B2, B4, H5 | Low | Nit | Năm 1900; 150.000 team; đồng hồ lùi cùng lúc WebView không lưu được ngôn ngữ; hai team cùng tên xóa cùng một phần nghìn giây; tên dài 32.768 ký tự |

**Chỉ đổi trục, giữ mức:**

| Phát hiện | Bên ghi | Chốt | Lý do |
|---|---|---|---|
| NER7-E3, F3, G2, H3 | Low · A | Low · C | Câu English trái golden §7, ai đọc cũng gặp; không phải lỗi trợ năng |
| NER7-E1 | Low · C | Low · E | Cùng gốc với NER7-B1, B2: thao tác chồng nhau |
| NER7-E4 | Low · A | Low · E | Cùng gốc với NER7-E2: màn Thiết lập lại nằm trên app cũ |
| GPR7-E5 | Low · C | trong DR6-218, Low · S | Gộp theo họ "che tên"; tự nó vẫn là Low · C (§4) |
| GPR7-E6 | Nit · T | Nit · C | Dòng nghiệm thu ghi sai |
| GPR7-C4 | Low · C | Low · S | Owner chốt: §4, DR6-248 |

DR6-232 và DR6-239 gộp nhiều trục; bảng §5 ghi trục chung, sổ giữ trục riêng của GPR7-F2 (A), GPR7-E4 (C) và NER7-F1 (E).

**GPR7-C4 tách khỏi DR6-240 thành DR6-248, Low · S.** Phiên tổng hợp lúc đầu giữ Low · C, vì dữ liệu gửi đi đúng spec Phase 5 §6.1 và chỉ câu chữ hứa quá. Xếp S thì thành vấn đề chặn, nên đã hỏi Owner: Owner chốt Low · S, sửa câu chữ trước v1.0 (§4, §9 Q6).

GPT G bản 1 ghi "xuất Excel lấy tiền của bộ cũ theo đơn vị của bộ mới" là Low · D. Đã chạy lại ở lớp dữ liệu: đúng, 30.000.000 VNĐ thành $300,000. Chốt **Nit · E**: khoảng hở chỉ là lúc nạp thư viện Excel, dưới một giây, còn Thiết lập lại đòi gõ xác nhận, sao lưu và ba bước; exe lại tải lại trang ngay sau đó, nên thao tác thật không tới được.

## 7. Phần chưa được kiểm

- **macOS:** không bên nào có máy Mac. DR6-214 chưa thử trên máy thật; chữ English có thể chật hơn ở font của macOS.
- **Exe:** chỉ chủ đề J chạy exe thật. Excel thật, hộp in của exe, trình đọc màn hình thật: chưa ai thử.
- **Tắt máy, đăng xuất Windows:** chỉ đọc mã thư viện, chưa thử thật (DR6-247). Mất điện thật, rút USB giữa lúc ghi, ổ mạng: không thử.
- **Hiệu năng:** mọi thao tác đã đo đều đạt ngưỡng, đo ở exe `89a61ea5`. Mở app lại (≤ 1 giây) đã đo riêng cùng ngày 26/12 ở T-695, cùng code app: 760 ms ở Cài đặt, 889 ms ở Tổng quan. Hai dòng đo tay có ngưỡng thì chưa đo lại: mở app lần đầu, và Dọn sạch Thùng rác (≤ 500 ms). Dọn sạch cần đo nhất, vì code của nó đổi sau lần đo cuối (T-548 PR #1873, T-680 PR #2096). Khối "Khách hàng theo nhóm" mới chưa đo trên exe; chỉ có số trên bản web (đổi kỳ 55–60 ms, ngưỡng 200). Đo các phần này ở bản build sau đợt sửa.
- **Gói Claude chạy nhanh** (C, G, H, F, E: 17–21 phút; lượt 6 là 34–69): E, H ghi đã đọc hết file sản phẩm; F cũng vậy, trừ `KycDialogs.tsx` và `CustomerKyc.tsx` chỉ đọc phần mới. C đọc hết 21 file sản phẩm (`vi.ts`, `en.ts` bỏ chú thích), 11 file chỉ đọc phần mới, 10 file không mở vì không có dòng mới, ba file prompt không tự so từng chữ (dựa vào `prompts.test.ts`; `analysis.ts` chỉ đọc một phần). G không ghi đã đọc hết file sản phẩm hay chưa. File test của cả năm gói thì phần lớn chỉ thử bằng đột biến, không đọc từng dòng. Neon và GPT đọc cùng gói và không thấy vấn đề chặn nào mà Claude F, G, H bỏ sót; ở gói C, DR6-218 và DR6-248 chỉ GPT thấy.
- **"Thử nhanh" của Owner:** Owner báo đã cài xong bằng file cài trên Home PC; chưa có lỗi nào được báo.

## 8. Tuân thủ

- **Repo:** hai worktree review, `dr7-neon\code` sạch ở `2bcf2737`. Không chạy git trong `dr7-gpt\code`; báo cáo GPT và script ghi sạch.
- **Đầu vào:** `common\` của Neon và GPT khớp bản gốc, chỉ khác những chỗ #2120 đã nêu.
- **`secretScan` trên 27 báo cáo:** 0 chỗ. Tên người dùng Windows và email: 0 chỗ.
- **`check.txt` của GPT:** ba gói A, C, G báo nhầm (chữ trong mẫu tìm). Gói E thử liệt kê `C:\workspace\out\…`, thư mục không có, không đọc được gì; báo cáo có tự khai.
- **Mạng:** GPT D, E chạy `pnpm build:web`, lệnh này tự gọi registry và bị sandbox chặn. Claude F, I mỗi phiên một lần `gh pr view` chỉ đọc, đã tự khai.
- **Neon** tự khai không dùng mạng và không ra ngoài thư mục. Không có log để đối chiếu; chỉ kiểm được repo và đầu vào còn nguyên.

## 9. Câu hỏi cho Owner

**Owner trả lời 27/12/2026: "Duyệt cả"**, tức theo mọi đề xuất dưới đây: https://github.com/AlexH-AI/Project-2C/pull/2123#issuecomment-8114019588.

- **Q1 — Duyệt bảng Issue của đợt sửa** (5 Issue, độc lập nhau, chạy một đợt `auto-issues`), và một phiên sạch review lại vùng của Issue 1, 2 sau khi merge:

  | # | Việc | DR6 | Rủi ro | Ngân sách: sản phẩm / test |
  |---|---|---|---|---|
  | 1 | Tạo KH từ trang RM thì lưu thật; sửa NT-TM-20 và bốn dòng nghiệm thu ghi sai | 213, 246 | low | 2–4 / 6–15 |
  | 2 | ⌘Q trên Mac đi qua bước lưu như nút đóng | 214 | med | 30–45 / 10–25 |
  | 3 | Bản backup vừa hứa còn nguyên ở lần mở kế tiếp | 215 | med | 10–25 / 25–60 |
  | 4 | Nhập backup phân biệt lỗi của file và lỗi của máy | 216, 217 | med | 15–28 / 50–75 |
  | 5 | Che tên phủ lý do loại AI và câu lọc của Thùng rác | 218 | med | 20–35 / 55–80 |

  Mục của sổ trùng file được gộp theo luật sẵn có khi làm từng Issue (M23), như DR6-221 ở Issue 2 khi nó sửa `CloseGuard.tsx`.
- **Q2 — ⌘Q:** (a) **[đề xuất]** mục Quit của menu gọi đúng đường đóng cửa sổ như nút đỏ. Quit ở Dock và lúc đăng xuất máy vẫn tắt ngay; ghi thành giới hạn đã biết. (b) Chặn cả hai đường đó: phải tự nối vào macOS, thêm một thư viện trực tiếp (cổng G4), lâu hơn và khó thử.
- **Q3 — Đồng hồ máy bị chỉnh lùi (DR6-219):** (a) **[đề xuất]** chấp nhận, ghi vào ACCEPTED: cùng phạm vi anh đã chọn ở lượt 6, và xóa số ở lịch hẹn cũ là Forecast đúng ngay. (b) Sửa phần Forecast trong đợt này: số vừa gõ luôn được coi là mới nhất của KH đó, khoảng 10–20 dòng sản phẩm và 30–40 dòng test. Chọn (b) thì thêm Issue 6.
- **Q4 — Kéo vấn đề không chặn nào vào đợt sửa:** mặc định **không** (code đóng băng). Nếu kéo, nên xét ba mục dễ gặp lúc nghiệm thu: DR6-222 (dời một lịch tuần sau là gặp, sửa 1 dòng), DR6-224 (in kỳ Năm thừa tờ, khoảng 10 dòng), DR6-227 (tháng ở English, khoảng 10 dòng).

Bốn câu hỏi thêm khi sửa theo review của PR này; **Owner trả lời 27/12/2026** (Q5: https://github.com/AlexH-AI/Project-2C/pull/2123#issuecomment-8115127096; Q6, Q8: https://github.com/AlexH-AI/Project-2C/pull/2123#issuecomment-8116516817; Q7: https://github.com/AlexH-AI/Project-2C/pull/2123#issuecomment-8115706490):

- **Q5 — Tắt máy, đăng xuất Windows khi còn thay đổi chưa lưu (DR6-247):** chấp nhận, như đăng xuất trên Mac.
- **Q6 — Câu "Không gửi tên, mã KH, ghi chú" (DR6-248):** sửa trước v1.0, Low · S, thành vấn đề chặn thứ bảy; chỉ sửa câu chữ. Câu trả lời này thay gạch thứ hai của comment ở Q5 (để trong sổ).
- **Q7 — Kéo DR6-223 (KPI tháng ở dòng Tổng của sheet Forecast) vào đợt sửa:** có. Nó không chặn, nhưng để nguyên thì dòng nghiệm thu NT-BC-25 (a) không đạt; câu Q4 chưa nêu điều này.
- **Q8 — Kéo DR6-222 (cột Dời – hủy – không đến ở mốc chưa tới) vào đợt sửa:** có, cùng lý do: NT-BC-06 không đạt khi gặp. Mức giữ Low · C, không thành vấn đề chặn.

## 10. Issue đã tạo (27/12/2026)

Cỡ là dòng thêm cộng dòng xóa, kể cả chú thích, lấy từ bản dựng thử ngoài repo; phần test của #2125 và #2128 là ước lượng. Một lượt kiểm chéo đã đọc lại thân của #2124–#2128 và file này trên code.

| Issue | DR6 | Rủi ro | Ngân sách: sản phẩm / test | Khác ước lượng ở §4, §9 vì |
|---|---|---|---|---|
| #2124 T-700 | 213, 246 | low | 8–14 / 30–45 | lưu xong nút **+ Khách hàng** biến mất nên phải trả tiêu điểm bàn phím; thêm ca lệnh bị từ chối |
| #2125 T-701 | 214, 221 | med | 60–120 / 90–160 | thêm DR6-221 |
| #2126 T-702 | 215 | med | 15–30 / 90–140 | ca riêng cho file đang bị giữ (Windows) và bị khóa (macOS) |
| #2127 T-703 | 216, 217 | med | 45–75 / 95–140 | file thiếu tiền tệ và `JSON.parse` cũng phải tách lỗi của máy |
| #2128 T-704 | 218, một dòng của 228 | med | 45–80 / 90–140 | che lúc vẽ ở ba nơi để nút con mắt đổi ngay |
| #2130 T-706 | 223 | low | 2 / 5–25 | thêm sau, theo Q7 |
| #2131 T-707 | 248 | low | 12–14 / 8–20 | thêm sau, theo Q6 |
| #2132 T-708 | 222 | low | 2 cộng chú thích / 20–45 | thêm sau, theo Q8 |
| #2129 T-705 | review lại vùng 213, 214 | low, `gate` | — | sau khi tám Issue trên merge |

- **DR6-221 đi cùng ⌘Q** dù không chặn: khi ⌘Q đi chung đường với nút đóng thì ở trang lỗi sau lần tải lại, ⌘Q cũng sẽ không làm gì. Tách ra thì ở trang đó người dùng Mac chỉ còn Quit ở Dock và Force Quit.
- **Một thay đổi của Q2 (a) cần biết:** trang bị treo trên Mac thì ⌘Q sẽ không đóng được app, như nút đỏ; hôm nay thì được. Còn Quit ở Dock và Force Quit.
- **Mục khác của sổ trùng file** để lại, lý do ghi trong từng Issue: DR6-220, 237, 240, 245 (#2127), ca thứ hai của 221 (#2125), 227 (#2128, #2130, #2131), 242 (#2130, #2132).
- Hai lỗi Low thấy khi viết Issue vào sổ, cuối nhóm "Deep review lượt 7": tiêu đề bảng của Forecast không ngắt tên dài; trang RM không báo gì khi KH mới thuộc RM khác.
