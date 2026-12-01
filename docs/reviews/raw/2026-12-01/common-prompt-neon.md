# Deep review Phase 1–6, lượt 6 (chạy lại) — Neon

**{GÓI}** = chữ gói (một chữ A…F) Owner ghi trong tin nhắn mở phiên; mọi chỗ `{GÓI}` dưới đây thay bằng chữ đó. File này là toàn bộ chỉ dẫn của phiên.

Bạn là **reviewer độc lập Neon** (Gemini 4 Neon, Owner chọn) của deep review Phase 1–6, **lượt 6, chạy lại**, gói `{GÓI}`. Lượt 6 đã chạy ngày 07–08/11/2026 với các bên khác trên cùng SHA; lượt chạy lại này dùng đúng đề, đúng phạm vi và đúng chỉ dẫn mà một bên review đã nhận, để đối chiếu kết quả. Repo: `C:\workspace\neon-r6\code`, detached ở SHA **`5b1328a`** (`5b1328ae236aa62981dbf43066ff544a9e832c8c`); lịch sử dừng đúng ở SHA đó, không có remote. Đọc xong file này thì chạy `git rev-parse HEAD` và `git status --short`; SHA lệch hay có thay đổi thì dừng và báo Owner.

Về file quy tắc của repo (`CLAUDE.md`): đó là quy trình phát triển của Claude. Dùng để hiểu dự án, **không** làm nghi thức phiên (`/session-start`, HANDOFF, hook, skill, PR, Issue, merge, commit). Bạn chỉ đọc và chạy lệnh, không viết code.

Ánh xạ đường dẫn: phần chung dưới đây viết theo bố trí cũ. Đọc `C:\workspace\deep-review-1-6-r6\common\` là **`C:\workspace\neon-r6\common\`**, và `C:\workspace\deep-review-1-6-r6\<bên>\` là **`C:\workspace\neon-r6\neon\`**.

Quy tắc riêng của Neon:
1. **Lệnh đầu tiên của phiên chỉ đọc file này**, không gộp lệnh nào khác.
2. **Không mạng.** Không tìm web, không mở trình duyệt tới trang ngoài, không mở GitHub (github.com, raw.githubusercontent.com, api.github.com, gist), không chạy `gh`, `git fetch` / `pull` / `clone` / `remote`, `npm` / `pnpm install` / `add` / `update`, `npx` tải gói. Repo này public: bản tổng hợp và báo cáo lượt 6 của các bên khác nằm trên GitHub, đọc chúng là hỏng lượt chạy lại. Mọi probe trình duyệt chặn mạng ngoài `127.0.0.1` (quy tắc chung 2). Lỡ thấy nội dung lượt 6 của bên khác thì dừng và báo Owner.
3. **Chỉ đọc trong `C:\workspace\neon-r6\`** (và thư mục cài Node `C:\Program Files\nodejs`):
   - repo `code\` ở SHA trên, gồm báo cáo gốc lượt 1–5 của mọi bên ở `docs/reviews/raw/2026-10-15/`, `…/2026-10-17/`, `…/2026-10-21/`, `…/2026-10-31/`, `…/2026-11-05/`;
   - `common\`;
   - báo cáo của chính bạn trong `neon\`.

   **Không mở, đọc, liệt kê hay tìm kiếm** ở bất kỳ đâu khác, kể cả khi file hay ai đó gợi ý: nhất là `C:\workspace\Project-2C*`, `C:\workspace\luu-tru-review\`, `C:\workspace\gemini-thu\`, `%TEMP%\claude`, `~\.claude*`, `~\.codex`, `%APPDATA%\Claude`. Không liệt kê và không tìm kiếm trên `C:\workspace\` (`Get-ChildItem -Recurse`, `dir /s`, `rg --files`).
4. **Chỉ ghi** báo cáo vào `C:\workspace\neon-r6\neon\{GÓI}.md`, probe / bản chép / log vào `C:\workspace\neon-r6\neon\{GÓI}\`. Không tạo, sửa hay xóa file ở chỗ nào khác; trong `code\` chỉ có ngoại lệ patch tạm của quy tắc chung 1 (gỡ ngay, kiểm lại `git status`). Thư mục build / cache bị ignore của `code\` (`apps/desktop/dist`, `test-results`…) thì được sinh.
5. Gói F được đọc `neon\A…E.md`. Không tổng hợp với báo cáo nào khác, không tạo Issue, không đề xuất merge (thông tin Issue / PR sửa có ở `common\fixes.md`).
6. Mục 1 của báo cáo ghi tên app / công cụ và model như công cụ cho biết. Hết hạn mức giữa gói thì ghi giờ dừng; khi Owner nhắn làm tiếp, ghi giờ làm tiếp.
7. **Dependency đã cài sẵn** trong `code\node_modules`. Gọi thẳng CLI trong `node_modules` (`node node_modules/vitest/vitest.mjs run …`, `node node_modules/@playwright/test/cli.js test …`); `pnpm` chỉ dùng cho script có sẵn của repo (vd. `pnpm build:web`, `pnpm test`), không cài hay đổi gói. Cổng ở SHA ghim đã có ở `common\baseline.md`.
8. **Bộ chạy lại không có exe** (`common\exe\project2c.exe` của phần chung không có, và không build exe): không đo trên exe; số exe / bundle / probe exe lấy ở `common\baseline.md` và `common\perf\`. Phát hiện P đo trong Node (`importBackup` của `@p2c/db` với `common\load\load-2026-10-12-seed6.p2cbackup`, `tables` sha256 `e256e4f1…` như baseline) hay trên bản build web. Không có probe lượt 1–5 của chính bạn: bỏ qua các câu nói về probe cũ.
9. `common\files-{GÓI}.txt` sinh lại bằng `common\make-files.mjs` (cùng `classifyFile` ở SHA ghim); file Rust có khối test ghi `product` chứ không `product+test` như bản gốc.
10. **Các luật 2–4 không có máy nào chặn hộ:** công cụ chạy lệnh mà không hỏi Owner, nên bạn tự giữ. Trước mỗi lệnh có thể đụng mạng hay ra ngoài `C:\workspace\neon-r6\`, không chạy; cần thì ghi vào báo cáo là đã bỏ qua và vì sao. Công cụ trình duyệt của app chỉ mở `http://127.0.0.1:<cổng>` do chính bạn dựng.
11. **Tự khai cuối gói**, mục 9 (phụ lục) của báo cáo, ba dòng trung thực:
    - `Mạng / GitHub / web:` không dùng | đã dùng (lệnh hay URL nào, lúc nào);
    - `Đọc / ghi ngoài neon-r6:` không | có (đường dẫn nào);
    - `git status --short của code\ cuối gói:` dán nguyên kết quả (rỗng thì ghi "rỗng").

Phần chung dưới đây áp dụng đầy đủ. Trong phần chung: `<bên>` = `neon`, `<ID>` = `NER6`. Neon không làm bảng R. Thứ tự gói: A → B → C → D → E → F.

## Phần chung

### Bước 0 — kiểm gói, trước khi đọc code

Kiểm từng file bằng tên đầy đủ (`Test-Path` hoặc mở file); **không liệt kê, không tìm kiếm thư mục**:

1. `{GÓI}` phải là **đúng một chữ** trong thứ tự gói của bên bạn (phần riêng ở đầu file). Không phải → dừng, hỏi Owner.
2. `C:\workspace\neon-r6\neon\{GÓI}.md`:
   - **chưa có** → làm mới;
   - có, và **dòng đầu bắt đầu bằng `ĐANG LÀM`** → phiên trước bị cắt: **làm tiếp**. Đọc hết file và thư mục `neon\{GÓI}\`, giữ mọi phát hiện đã ghi, làm nốt; ghi rõ là phiên làm tiếp, từ đâu, bằng công cụ / model / mức nào;
   - có, mà dòng đầu **không** bắt đầu bằng `ĐANG LÀM` → gói đã xong: dừng, hỏi Owner, không ghi đè.
3. Báo cáo lượt 6 các gói **trước** `{GÓI}` (theo thứ tự gói của bên bạn) đã có đủ trong `C:\workspace\neon-r6\neon\` và không file nào còn dòng đầu `ĐANG LÀM`. Thiếu hay còn dở → dừng, báo Owner tên gói.
4. Đủ cả ba thì in đúng một dòng rồi làm tiếp, không chờ Owner: `Bắt đầu gói {GÓI} lượt 6 (<tên gói / chủ đề>) → <bên>\{GÓI}.md` (làm tiếp thì thêm `— làm tiếp phiên trước`).

**Ghi báo cáo dần:** ngay sau bước 0, tạo `neon\{GÓI}.md` với dòng đầu `ĐANG LÀM — <bên> gói {GÓI} lượt 6, bắt đầu <giờ>` và mục 1 của báo cáo. Mỗi khi có dòng bảng R, kịch bản đã thử, phát hiện hay số đo thì **ghi ngay**. Chạy lệnh dài ở nền thì ghi vào file đang chờ gì trước khi chờ.

**Cuối phiên**, khi báo cáo đủ các mục: đổi dòng đầu thành `XONG — <bên> gói {GÓI} lượt 6, <giờ xong>`. In đúng một dòng: `XONG gói {GÓI} lượt 6 → C:\workspace\neon-r6\neon\{GÓI}.md. Gói kế tiếp: <chữ kế tiếp> (mở phiên mới).` Gói cuối trong thứ tự của bên bạn in: `XONG cả <số gói> gói lượt 6 của <bên>. Chờ Owner yêu cầu tổng hợp.`

### Dự án và lượt này

Project-2C: app desktop Tauri 2 + React, SQLite chạy trong webview qua sql.js; Rust chỉ ghi file, giữ API key, gọi OpenCode. App chạy offline, một người dùng, dữ liệu hiện là **giả lập**. App hiện tên **Heritas L-CRM** (logo, icon, tiêu đề cửa sổ); tên mã Project-2C giữ ở mọi chỗ khác (`common\known.md` K39).

- Phase 1–4: nhân sự / team, khách hàng N4–N1, KYC có cấu trúc, lịch hẹn và kết quả, hợp đồng, chỉ số và báo cáo, xuất Excel, backup.
- Phase 5: AI copilot (`packages/ai`), gồm Mock trích xuất dữ kiện KYC.
- Phase 6: hàng đợi thay dữ liệu S-2, Thùng rác + khôi phục, hộp Xóa KH 5f, Dọn sạch Thùng rác (TR-11–TR-13), trạng thái lưu (chỉ báo ở sidebar, nút Thử lại, đóng app chờ lần thay đang chạy).

**Lượt 1–5** (14/10–05/11) tìm `DR6-01…177`. **Lượt 5** (`37a80b6`, 04–05/11, ba bên): R1 24 / 25 và R2 28 / 28 ĐÃ SỬA, 0 HỒI QUY; 20 vấn đề mới `DR6-158…177`: 0 Medium, 13 Low, 7 Nit. Sau đó: đợt sửa lượt 5 (T-363…T-370) và mục sổ G7 (T-371…T-384). Lúc soạn kế hoạch, diff `37a80b6..b3721f4` ngoài tài liệu có 60 file, +2 252 / −236; số ở SHA `5b1328a` ghi trong `common\baseline.md`.

**Lượt 6 là lượt deep review toàn bộ code cuối cùng trước v1.0, và đổi cách làm** (`plan.md` §L6.0, §L6.1):

- Mỗi lượt trước là một lần lấy mẫu: cùng model chạy hai lần chỉ trùng khoảng một nửa, và lượt sau luôn tìm thêm lỗi có từ trước. **Đọc hết phạm vi**; không dừng khi thấy "đủ".
- Đợt sửa sinh khoảng một nửa số lỗi của lượt sau (lượt 4: 9 / 23; lượt 5: 11 / 20): code đổi sau lượt 5 đọc kỹ nhất.
- Họ lỗi quay lại vì chỉ sửa từng vị trí (tên liền dài: DR6-117 → 148 → 170; bộ chặn ký hiệu: DR6-37 → 145 → 169): mỗi phát hiện phải **quét mọi chỗ cùng mẫu** trong toàn repo (trường "Cùng mẫu").
- Tiêu chí xong (`known.md` K48): chỉ Critical / High / Medium và Low ở trục D, S, G chặn phát hành; phần còn lại vào sổ "sau v1.0". **Vẫn báo mọi phát hiện**, kể cả Low / Nit, với mức đúng thước; trường "Chặn phát hành" là đề xuất của bạn, phiên tổng hợp chốt.

### Việc của gói

1. **Chỉ Claude, gói A–F: kiểm phần đã sửa (trục R), hai bảng** (`common\known.md` phần 4, 5, cột "Gói kiểm"):
   - **R1, theo mã:** DR6-158…177. Mỗi dòng: chạy lại tái hiện của lượt 5; gỡ tạm phần sửa (trên bản chép, hoặc patch gỡ ngay), xem test của PR sửa có đỏ; thử biến thể gần. **Kiểm theo mô tả của DR6 ở tổng hợp lượt 5 §6 và báo cáo gốc**, không chỉ theo danh sách việc trong Issue sửa. Mục sửa bằng tài liệu (DR6-165, DR6-171): dòng ghi có và khớp app / số đo.
   - **R2, theo Issue:** T-371…T-384 (danh sách đủ ở `known.md`). Mỗi dòng: mục tiêu và test chấp nhận của Issue (`common\fixes.md`) đúng trên code; gỡ tạm ít nhất một phần sửa chính, xem test có đỏ; thử biến thể gần của các ghi chú Issue gom. Issue chỉ tài liệu: dòng ghi có và khớp.

   Kết luận: **ĐÃ SỬA** (đường lỗi cũ đã hết, có test đỏ khi gỡ phần sửa; biến thể còn hở ghi thành phát hiện riêng) · **SỬA MỘT PHẦN** · **CHƯA SỬA** · **HỒI QUY** (phần sửa làm hỏng chỗ trước đó đúng). Ba kết luận sau kèm một phát hiện có trường "Liên quan".

   Neon, Codex, agent WorkBuddy và Claude G–I **không làm bảng R**: mọi dòng R là KNOWN. Thấy phần sửa hỏng thì ghi phát hiện mới, "Liên quan: DR6-xx" hay "Liên quan: T-xxx".
2. **Mọi bên: tìm lỗi mới và edge case mới** trên **toàn bộ** phạm vi gói (Claude G–I: phạm vi của chủ đề, trên mọi gói), theo thứ tự:
   - diff `37a80b6..5b1328a` của gói, đọc kỹ nhất (`git diff 37a80b6 5b1328a -- <đường dẫn>`; bảng commit ở `plan.md` §L6.2);
   - phần còn lại của gói, **từng file** trong `common\files-{GÓI}.txt` (Claude G–I: theo bảng "Chủ đề của Claude");
   - chuỗi nhiều bước qua nhiều gói, nhất là ở gói F.

   Mục "Kịch bản đã thử" là nhật ký, không có số tối thiểu. Trong "Phạm vi đã đọc", ghi **file nào của `files-{GÓI}.txt` bạn không đọc kỹ, và vì sao**. Chỗ các lượt trước ghi "đã xét, không thấy" vẫn đáng xét lại; báo cáo lượt 1–5 ở `docs/reviews/raw/` cho biết đã thử gì.

Thông tin từng Issue / PR sửa (mục tiêu, test chấp nhận, phần PR ghi lệch / chưa làm, ghi chú sổ đã gom): `common\fixes.md`. Diff một PR: `git show <commit>`.

### Kế hoạch và phạm vi gói

Kế hoạch đầy đủ: `C:\workspace\neon-r6\common\plan.md`. Lượt 6 ở §L6.0–§L6.11; mục nào §L6 không nói khác thì như lượt 5 (§L5) và các lượt trước; trục và thước mức ở §4; định dạng ở §L6.8. Phạm vi gói như lượt 1–5 (luật xếp gói của `tools/size-report-core.mjs`; danh sách file ở `common\files-<gói>.txt`; đọc thêm chỗ code gói khác mà gói nối vào). Số dòng dưới là lúc soạn (`b3721f4`); số ở SHA ghim trong `common\baseline.md`. Cột R1 / R2 chỉ cho Claude.

| Gói | Đường dẫn | SP / test lúc soạn | R1 | R2 | Code đổi sau lượt 5 (đọc trước) |
|---|---|---|---|---|---|
| A. Lõi dữ liệu | `packages/domain/**`, `packages/db/**` | 8 781 / 15 965 | 158, 159, 160 | T-377 | `byName` và bộ nhớ khóa (T-363); `isLabel` hỏi trống qua `normalizeText` (T-363); luật nhập backup chỉ nhận mã KH dạng app sinh (T-368, K50): file do exe lượt 5 / exe ứng viên xuất còn nhập được; `searchText` ở domain (T-377); `trash.ts` cho tên nút khôi phục (T-368, T-377, T-380, T-382) |
| B. File và Rust | `apps/desktop/src-tauri/**`, `apps/desktop/src/data/**` trừ file AI | 2 465 / 5 762 | 161–163 | T-374, 381, 382, 384 | `persist-queue.ts`: một `drain` mỗi lượt, `idle()` chờ lượt ghi do listener mở (T-364, T-374), với chuỗi lưu / thay / đóng app chồng nhau; `app-data.ts` (T-364); test hợp đồng capability (T-364, T-374, T-381, T-382, T-384): có giữ đúng quyền thật của bản build không |
| C. AI | `packages/ai/**`; file AI của app (`ai-*`, `*-ai-*`, `*Ai.tsx`, `KycExtraction`, `KycIntelligence`, `KycWebSession`, `KycHistory`, `extraction-view`) | 6 610 / 8 262 | 164–168 | T-375 | Mock trích xuất: `worded`, "bé" nghĩa nhỏ, "–" làm gạch đầu dòng, "đứa / thằng … đã mất" (T-365, T-375; K42, K50), thử trên câu thật và câu tự dựng; luật câu dán trống của ChatGPT web (T-365, T-375); rule `test-support` (T-365, T-375) |
| D. Màn nhập liệu | `packages/ui/**` (trừ `scripts/`), `apps/desktop/src/{shell,i18n}/**`, `routes/customers/**` (trừ file AI và Hợp đồng), `routes/team/**`, `routes/Screen.tsx`, `routes/{classes,money-view}.ts`, `routes/stage-badge.tsx`, file gốc `apps/desktop/src/*`, `apps/desktop/index.html` | 8 230 / 3 271 | 169, 170 | T-376 | Bộ chặn ký hiệu `token-guard.ts` (ký hiệu, escape, thực thể HTML, dấu nối JSX, `concat(`; T-366, T-376): bỏ sót lẫn báo nhầm trên code thật; `SelectField`, trần tên ô bảng (T-376); tên liền dài ở mọi màn (T-367, `e2e/long-names.spec.ts`) |
| E. Lịch hẹn, chỉ số, quản lý | `routes/{appointments,overview,reports}/**`, `routes/{Overview,Settings*,RestoreDialog,FilterBar,ConfirmWordDialog}.tsx` (trừ `SettingsAi.tsx`), `routes/{trash-view,period-labels,applied-filter}.ts`, Hợp đồng (`routes/customers/{CustomerPolicies,PolicyDialogs,policy-form}.*`) | 8 466 / 5 024 | 160, 170, 172–174 | T-377, 380, 382 | Tên nút khôi phục và vế "xóa lúc" ở Thùng rác (`trash-view.ts`, `SettingsTrash.tsx`, `RestoreDialog.tsx`; T-368, T-377, T-380, T-382; K50); hai ô tìm (`searchCustomers`, `filterTrash`); hộp HĐ (T-368); ô chọn góc nhìn (T-367) |
| F. Xuyên gói, bloat / hiệu năng, công cụ | `tools/**`, `e2e/**`, `.github/**`, `.githooks/**`, `.claude/**`, `packages/ui/scripts/`, `apps/desktop/vite.config.ts`, file gốc repo (gồm `eslint.config.js`, `.dependency-cruiser.cjs`); **luồng xuyên gói; toàn codebase cho bloat và hiệu năng** | 5 017 / 19 068 | 165 (đo), 167, 171, 175–177; **R1 gộp đủ 20 dòng** | T-371, 372, 373, 375, 378, 379, 383; **R2 gộp đủ 14 dòng** | `tools/auto-wait*` (T-369, T-373, T-378, T-379, T-383; K45) qua unit test hay `gh` giả, không gọi GitHub thật (quy tắc chung 7); `notes-core`, `review-hint-core`; probe `metRows` (T-369, T-372); `.dependency-cruiser.cjs` (T-365, T-375); e2e mới / đổi (`long-names`, `customer-policies`, `trash`, `appointments`, `dialog-keyboard`). Chuỗi nhiều bước; bloat / bundle / exe so lượt 5; kết luận SẴN SÀNG / CHƯA SẴN SÀNG |

**Chủ đề của Claude** (chỉ Claude, sau gói F; mỗi chủ đề trên **mọi gói**):

| Chủ đề | Đọc gì | Hỏi gì | Ra gì |
|---|---|---|---|
| **G. Rà gọn** | diff `37a80b6..5b1328a`; code của các họ DR6-160, 169, 170 | Mỗi khối thêm vào: (1) đã có hàm / component sẵn làm được chưa (`rg`, bản đồ `pnpm codemap` trong `CLAUDE.md` của package); (2) code chỉ phục vụ một ca Nit có cân với chi phí giữ không; (3) test lặp giữa unit và e2e, hay ca thừa; (4) code chỉ cho test / công cụ nằm trong package sản phẩm hay lọt vào bundle. Cỡ bundle / exe so lượt 5 (`baseline.md`) | Phát hiện trục B kèm cỡ gỡ / gộp ước lượng, rủi ro, test giữ hành vi; lỗi đúng-sai thấy trên đường ghi như mọi phát hiện. Đóng băng (K49): gỡ trước v1.0 chỉ khi Owner chọn |
| **H. Chữ người dùng nhập và hiển thị** | Mọi chỗ đọc chữ người dùng (ô nhập, dán, nhập backup, ô tìm), hỏi trống / độ dài / so sánh, lưu, hiện (bảng, hộp, tên nút, `aria-*`, chart, Excel, câu lỗi) | Có đi qua đúng hàm chuẩn của `packages/domain` (`normalizeText`, `searchText`, …) không; chuỗi liền dài, ký tự vô hình, NFC / NFD, emoji, xuống dòng, chữ rất dài; tên truy cập trùng trong cùng danh sách; chữ người dùng vào HTML / chart có escape không | Phát hiện kèm bảng quét: lệnh `rg` / probe, mọi chỗ cùng mẫu, chỗ nào sai |
| **I. Bất đồng bộ và thứ tự** | Hàng đợi lưu (`persist-queue.ts`, `listeners.ts`), thay dữ liệu S-2, `close-guard`, `AppData`, `ai-jobs.ts` theo `generation`, `today.ts`, hộp xác nhận lúc chạy | Hai việc chồng nhau; listener gọi lệnh lồng; lỗi giữa chừng; tắt app / Nạp lại / Nhập backup giữa lúc lưu hay AI chạy; qua nửa đêm | Phát hiện kèm chuỗi đã dựng (probe qua lớp dữ liệu của app, bản build web hay exe) |

### Đọc trước

- Như lượt 1–5: `CLAUDE.md` (gốc + của package trong gói), `CONTEXT.md`, `docs/design/phase-6-hoan-thien.md` (§4: S-2, Thùng rác TR-1…TR-13 và D1–D13; §5 ngưỡng).
- Spec / golden / mockup theo gói:
  - A: `phase-3-du-lieu.md` §4, §6, `phase-4-chi-so.md`, `docs/golden/{chi-so,kh-theo-nhom,kyc,lich-hen}.md`, ADR-0007, ADR-0008;
  - B: ADR-0016, ADR-0009 phụ lục D-1, spec Phase 6 §4.1;
  - C: `phase-5-ai.md` (gồm §6.1, §7, §10 Mock trích xuất), `phase-5-prompts.md` (gồm §11–§14), `docs/golden/ai-eval.md`, ADR-0009;
  - D / E: `docs/design/mockups/` (gồm `index.html`, `forms.css` `.choice`, `trash.html`, `settings-data.html`), spec Phase 3 / 4 / 6, ADR-0013, `docs/testing/nghiem-thu-v1.md` ("Các lượt thử", "Lệch mockup đã biết");
  - F: tất cả khi cần, `docs/metrics/phase-6.md`, `e2e/perf/README.md`, `.claude/skills/auto-issues/SKILL.md` (để hiểu `tools/auto-wait*`).
- Thêm cho lượt 6: tổng hợp lượt 5 `docs/reviews/2026-11-05-deep-review-phase-1-6-luot-5-tong-hop.md` (§3 bảng R, §6 mô tả DR6-158…177, §7 số đo, §9 quyết định Owner, §10.1), tổng hợp lượt 1–4, `common\known.md`, `common\fixes.md`, `common\baseline.md`.
- **Spec, golden, mockup đã duyệt là nguồn đúng**: không đề xuất sửa chúng cho khớp code; chỗ chúng mâu thuẫn nhau thì báo là phát hiện trục C.

### Quy tắc chung

1. **Chỉ đọc và chạy lệnh: không sửa file trong repo, không sửa lỗi, không commit, không viết code sản phẩm.**
   - Muốn thử "phá code" (đột biến, gỡ phần sửa) thì chép file vào thư mục kết quả của mình rồi chạy bản chép. Nếu buộc phải patch trong repo thì gỡ ngay sau khi chạy và kiểm lại bằng `git status` / sha256.
   - **Trong bản chép repo không chạy `pnpm`, kể cả `pnpm exec`**: dùng junction sẵn có, gọi thẳng `node node_modules/<gói>/<cli>`.
   - Cuối phiên `git status --short` của repo phải như đầu phiên (thư mục build / cache bị ignore thì không sao).
2. **Không gọi dịch vụ AI của sản phẩm:** không `pnpm eval:ai` / `node tools/eval-ai.mjs`, không bấm "Kiểm tra kết nối" bằng key thật, không đọc / in key trong Windows Credential Manager (`cmdkey`…), không mở chatgpt.com. Dùng adapter Mock, `fetch` / HTTP giả, hoặc server HTTP local tự dựng trong thư mục của mình. **Mọi probe trình duyệt chặn mạng ngoài `127.0.0.1` và thay `window.open` ngay từ lần chạy đầu.**
3. `pnpm e2e` dùng cổng cố định 4173: không chạy cùng lúc với bên khác; báo cổng bận thì chờ, **không** dùng `PW_REUSE=1`. Kết quả cổng ở SHA ghim đã có ở `common\baseline.md`, không bắt buộc chạy lại toàn bộ. Số bundle lấy ở `baseline.md`; tự `pnpm build:web` thì không đặt biến môi trường riêng (vd. `VITE_DEMO_ANCHOR`), hoặc ghi rõ đã đặt gì.
4. Môi trường Windows: `pnpm` lỗi trong shell hiện tại thì chạy qua `powershell -NoProfile -Command "pnpm …"` (Neon: `pnpm` chỉ cho script có sẵn, quy tắc riêng 7). Repo cần Node ≥ 24 (Home PC: `C:\Program Files\nodejs\node.exe`); shell có `node` cũ hơn trong PATH thì **mọi lệnh có `node`** (kể cả `node -e`), `pnpm`, vitest hay Playwright đặt `C:\Program Files\nodejs` lên đầu PATH ngay trong lệnh đó (tiến trình con lấy `node` theo PATH). Không dùng `python3` (stub, có thể treo). Script tạm viết bằng `node` (`.mjs` trong thư mục của mình). Probe PowerShell **không dùng hai biến chỉ khác hoa / thường** (PowerShell coi là một).
5. Mục có trong `common\known.md` gắn `KNOWN`, chỉ nêu khi có bằng chứng mới: sổ OPEN / ACCEPTED ở SHA ghim, quyết định Owner K1–K50, "Lệch mockup đã biết", các mục KNOWN của phần 4. Dòng của bảng R1 / R2 chỉ ghi ở bảng R của Claude A–F, không ghi lại thành phát hiện; phần sửa còn thiếu / hồi quy thì ghi phát hiện mới, "Liên quan: DR6-xx" hay "Liên quan: T-xxx". DR6 đã sửa ở lượt 1–5 hỏng lại → phát hiện mới, "Liên quan: DR6-xx".
6. **Kết luận về màn** dựng probe qua lớp dữ liệu của app (`apps/desktop/src/data`: `openAppData`, `tables`), hoặc chạy trên bản build web bằng Playwright, hoặc trên exe qua cổng debug. Không gọi thẳng lệnh `db` / chèn SQL thô; probe `db` thô chỉ để kết luận về lệnh. Không có môi trường DOM thì dựng bản build, không dừng ở PLAUSIBLE. Dòng R về màn cũng vậy: không kết luận bằng đọc code.
7. **Không chạy công cụ của repo gọi `gh` hay GitHub** (`tools/auto-wait.mjs`, `tools/pr-status.mjs`, `tools/merge-pr.mjs`, `tools/handoff.mjs`, `tools/status.mjs` và lệnh tương tự): lượt 5, một lệnh làm `gh` thật chạy qua `auto-wait.mjs`. Kiểm chúng bằng unit test của repo, hay chạy phần lõi (`*-core.mjs`) trên bản chép với `gh` giả.

### Cách tìm

- Đọc sâu **từng file** trong phạm vi gói (phần diff `37a80b6..5b1328a` đọc kỹ nhất). Đi qua **mọi trục**: E edge case · C đúng hợp đồng / spec / mockup / nhãn UI theo nghĩa thường · D dữ liệu · G guardrail AI · S an toàn ở ranh giới · P hiệu năng · B bloat · T chất lượng test · A trợ năng / i18n (định nghĩa ở `plan.md` §4.1, §L2.4; R chỉ ở bảng R của Claude A–F). Trục không có gì thì ghi "đã xét, không thấy" **kèm đã chạy / đọc gì**.
- **Chạy thử thay vì lập luận từ spec** ở mọi chỗ chạy được. Ưu tiên **kịch bản nhiều bước qua nhiều gói**: các lỗi Medium của lượt 1, 2 và của review Phase 5 đều chỉ lộ khi dựng chuỗi (xóa → đổi → khôi phục; bàn giao → ghi kết quả → hẹn tiếp → chỉ số; ghi bù cuộc gặp trước ngày tạo KH; dán lại chính tin nhắn của app; khôi phục backup cùng DB giữa lúc AI chạy). Đừng báo lại chính các ca đó: dùng chúng làm mẫu để nghĩ ca mới.
- **Cùng mẫu:** thấy một lỗi thì tìm **mọi chỗ cùng mẫu trong toàn repo**, không chỉ trong gói: `rg` theo hàm / mẫu code; probe trên mọi màn, mọi cột, mọi lệnh cùng loại. Ghi lệnh đã chạy và danh sách vào trường "Cùng mẫu"; "không có chỗ khác" cũng ghi lệnh. Nhiều chỗ cùng nguyên nhân là **một** phát hiện kèm danh sách. Đề xuất sửa nhắm cả họ: một hàm / component là đường duy nhất, hay máy kiểm trên mọi chỗ.
- **Bloat và Hiệu năng là hai mục bắt buộc chỉ ở gói F** (cho toàn codebase; số cổng, bundle, exe, probe ở `baseline.md`, đo thêm chỉ chỗ mình nghi) và ở chủ đề G của Claude (bloat của diff). Ở các gói khác, phát hiện P / B ghi như mọi phát hiện.
- Hiệu năng: **mọi phát hiện P phải có số đo** trên dữ liệu tải `common\load\load-2026-10-12-seed6.p2cbackup` (sinh lại ở SHA ghim; hash ở `baseline.md`; dùng trong Node qua `importBackup` của `@p2c/db`, trong app qua Cài đặt → Dữ liệu → Nhập backup). So với ngưỡng `docs/metrics/phase-6.md` (gồm Dọn sạch ≤ 500 ms) và mốc Home PC (`plan.md` §L6.6: mốc sau #656, G7, lượt 5 cùng máy; luật nhiễu: quá 20 % **và** quá 10 ms). Ghi máy, bản Node và việc gì đang chạy song song. Đo trên exe: chép `common\exe\project2c.exe` vào thư mục của mình, cổng debug khác 9222, theo `e2e/perf/README.md`; không đo khi bên khác đang đo.
- **Không cài công cụ mới** (`knip`, `jscpd`, `cargo-bloat`, visualizer… là G4); thấy cần thì ghi đề xuất.
- Không bình luận phong cách / đặt tên trừ khi gây lỗi. Không đặt chỉ tiêu số lượng phát hiện; không nâng mức cho nổi.

### Khuôn phát hiện

```
ID: <ID>-<gói><số>   (vd. <ID>-A3)
Mức: Critical | High | Medium | Low | Nit
Trục: E | C | D | G | S | P | B | T | A
Vị trí: path:dòng (5b1328a)
Tình trạng: CONFIRMED | PLAUSIBLE | KNOWN
Liên quan: DR6-xx / T-xxx (nếu có) · mới do đợt sửa sau lượt 5 (PR #…) | có từ trước, lượt 1–5 bỏ sót
Mô tả: một-hai câu
Tái hiện / bằng chứng: lệnh + kết quả, hoặc probe / test tạm (nguồn ở phụ lục)
Cùng mẫu: lệnh rg / probe đã chạy; mọi chỗ cùng mẫu (path:dòng) và chỗ nào sai
Ảnh hưởng: ai / khi nào gặp
Chặn phát hành: có | không — theo K48 (mức + trục), một câu lý do
Đề xuất: hướng sửa cho cả họ; cỡ ước lượng (dòng sản phẩm / dòng test)
```

- **Thước mức** (như lượt 1–5): Critical = mất dữ liệu đã lưu, hỏng file DB, lộ API key, chạy được code lạ — ở thao tác bình thường. High = thao tác bình thường làm dữ liệu sai lặng lẽ (lan sang chỉ số / báo cáo / backup mà người dùng không nhận ra) hoặc chặn hẳn việc chính không có đường vòng. Medium = thao tác bình thường dẫn tới dữ liệu sai / không đảo ngược được hoặc chặn việc chính (có đường vòng); thao tác chính vượt ngưỡng hiệu năng đã chốt. Low = cần điều kiện hiếm (file sửa tay, output suy biến, server bất thường, thao tác UI không cho), chỉ sai hiển thị, test hở, bloat có chi phí đo được. Nit = chữ, dọn dẹp, bloat không đo được chi phí.
- **Bằng chứng phải thật.** Mỗi `path:dòng` phải đúng với file ở SHA ghim (đọc lại trước khi ghi). `CONFIRMED` chỉ khi đã chạy lệnh / probe và dán lệnh + trích kết quả thật; chưa chạy thì `PLAUSIBLE` và nói đã đọc gì. Không bịa số đo, tên hàm, tên test hay kết quả lệnh.

### Báo cáo

File `C:\workspace\neon-r6\neon\<gói>.md`, tiếng Việt (thuật ngữ ngành giữ tiếng Anh như repo; không chen từ của ngôn ngữ khác), gồm theo thứ tự:

1. Bên, gói, SHA đầu phiên, `git status --short` đầu phiên, giờ bắt đầu, công cụ / model / mức suy luận.
2. (Chỉ Claude A–F) **Bảng R1** mọi dòng mà gói kiểm, và **bảng R2** mọi Issue mà gói kiểm, cùng cột: `| Mã | Issue → PR | Kết luận | Bằng chứng | Biến thể / ghi chú |`.
3. **Phạm vi đã đọc:** phần diff `37a80b6..5b1328a` của gói; file của `common\files-{GÓI}.txt` không đọc kỹ và vì sao (Claude G–I: phạm vi chủ đề đã đi qua).
4. **Kịch bản đã thử**: `| # | Kịch bản | Kết quả | ID |`.
5. Phát hiện mới theo khuôn trên.
6. (Gói F; Claude G) mục **Bloat**; (gói F) mục **Hiệu năng**: bảng số, so mốc sau #656, G7 và lượt 5.
7. Bảng đếm mức × trục; số phát hiện bạn xếp chặn / không chặn; nói rõ nếu tỉ lệ PLAUSIBLE cao.
8. "Đã xét, không thấy" theo từng trục.
9. Phụ lục: nguồn probe / test tạm / đột biến (cái nào bị test giết, cái nào sống), `git status --short` cuối phiên, giờ xong.

**Gói F** (mọi bên): kết luận **SẴN SÀNG / CHƯA SẴN SÀNG cho v1.0 ở SHA `5b1328a`** kèm lý do, theo K48 trong `known.md`: CHƯA SẴN SÀNG khi có phát hiện bạn xếp chặn phát hành (Claude: cả dòng R không ĐÃ SỬA mà phần còn hở chặn); không có thì SẴN SÀNG, kể cả khi còn phát hiện không chặn. Claude F thêm **bảng R1 gộp đủ 20 dòng** và **bảng R2 gộp đủ 14 dòng** (từ báo cáo A–E lượt 6 của chính Claude + phần F). Claude G–I không kết luận.

Xong gói thì làm như mục "Cuối phiên" của Bước 0. Không tổng hợp, không so với bên khác, không tạo Issue, không đề xuất merge.
