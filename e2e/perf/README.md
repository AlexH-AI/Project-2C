# Probe hiệu năng trên exe release (spec Phase 6 §5.2)

Đo các thao tác của spec Phase 6 §5.2 trên **exe release** đã nạp **dữ liệu tải** (§5.1), qua cổng debug WebView2. Chạy tay, không chạy trong CI, không nằm trong `pnpm e2e` (file `*.perf.ts`, cấu hình riêng `playwright.perf.config.ts`). Phần thuần (`stats.ts`: trung vị / min / max, bảng, so hai lần đo, kiểm dữ liệu tải) có unit test `stats.spec.ts`, chạy trong `pnpm e2e`.

## Các bước

1. **Dữ liệu tải** (một lần mỗi máy, ≈ 15 MB, không commit):

   ```powershell
   node tools/load-data.mjs
   ```

   Ghi `.local/load-data/load-2026-10-12-seed6.p2cbackup`. Dùng `--anchor` / `--seed` khác thì đặt `PERF_BACKUP` tới file đó ở bước 4. `--scale <n>` (1–20) cho dữ liệu gấp n lần: n lần số team, mỗi team như 1× (T-485); tên file thêm `-x<n>`, vd. `load-2026-10-12-seed6-x5.p2cbackup` (76,5 MB).

2. **Build exe release và mở với cổng debug.** Exe chỉ giữ dữ liệu ở `Project2C-data\` cạnh nó khi thư mục đó có sẵn (chế độ portable, ADR-0019 §2); không có thì dùng `%LOCALAPPDATA%\com.heritas.lcrm\`, dữ liệu của bản cài trên máy, mà probe sẽ thay. Vì vậy chép exe ra một thư mục riêng **và tạo `Project2C-data\` cạnh nó** trước lần mở đầu, rồi kiểm đường dẫn ở Cài đặt → Dữ liệu trước khi nhập.

   ```powershell
   pnpm build:exe
   New-Item -ItemType Directory -Force C:\perf-exe\Project2C-data
   Copy-Item apps\desktop\src-tauri\target\release\project2c.exe C:\perf-exe\
   $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9222'
   Start-Process C:\perf-exe\project2c.exe
   ```

   Biến môi trường chỉ có tác dụng với exe mở **từ chính cửa sổ PowerShell đó**. Kiểm: `http://127.0.0.1:9222/json/list` có một trang `http://tauri.localhost/…`. Probe báo "No WebView2 debug port" khi exe chưa chạy, hoặc chạy mà không có biến này. Cổng khác 9222 → đặt `PERF_CDP` (vd. `http://127.0.0.1:9333`).

3. **Nạp dữ liệu tải** trong exe: Cài đặt → Dữ liệu → Nhập backup → chọn file của bước 1 → Backup rồi thay dữ liệu. Probe kiểm dòng "Nội dung" ở Cài đặt → Dữ liệu (ít nhất 1 400 KH và 9 000 lịch hẹn; seed demo có 1 200 KH), in dòng đó, và dừng, báo số đang có, nếu không phải dữ liệu tải.

   Cỡ file ở README này, ở lệnh dữ liệu tải và ở đầu ra của probe tính MB = 1 024 × 1 024 byte, như trần 100 MB và dòng "Lưu lần cuối" của Cài đặt → Dữ liệu; số đo Phase 6 và ADR-0020 ghi cỡ file theo MB = 1 000 000 byte.

   **File quá 100 MB** (`MAX_BACKUP_BYTES` = 104 857 600 byte; từ khoảng 6,5×, 10× là 153 MB): app không nhập, không xuất backup cỡ đó. Nạp như câu báo của app chỉ: đóng exe, chép file DB của cùng mốc, seed và cỡ thành `Project2C-data\project2c.db`, mở lại (cách sinh file DB: `docs/metrics/phase-6.md`, mục "Số đo dữ liệu 5× / 10×"). Vẫn đặt `PERF_BACKUP` tới file backup cùng cỡ: probe chọn KH có phân tích AI từ đó, và với file quá trần thì bỏ `backup.read`, `backup.import`, `backup.export` (in lý do), mọi lần đo dùng dữ liệu exe mở lúc đầu.

4. **Chạy probe**, để cửa sổ exe **ở trên cùng, không thu nhỏ, không bị che**: WebView2 ngừng vẽ khung hình khi cửa sổ bị che, probe khi đó báo "no frame painted". Không dùng máy trong lúc đo (≈ 3–5 phút với 5 lần).

   ```powershell
   pnpm exec playwright test -c playwright.perf.config.ts
   ```

   | Biến | Mặc định | Việc |
   |---|---|---|
   | `PERF_RUNS` | `5` | Số lần mỗi thao tác |
   | `PERF_BACKUP` | `.local/load-data/load-2026-10-12-seed6.p2cbackup` | File dữ liệu tải exe đã nhập (probe nhập lại file này, và chọn KH có lịch sử phân tích AI từ đó) |
   | `PERF_OUT` | `.local/perf/perf-<thời điểm>.json` | File JSON kết quả |
   | `PERF_BASE` | — | File JSON của lần đo trước: bảng thêm cột Nền và Δ |
   | `PERF_NOTE` | — | Ghi chú vào JSON (máy, SHA của exe) |
   | `PERF_CDP` | `http://127.0.0.1:9222` | Cổng debug WebView2 |

Probe **thay dữ liệu** của exe: mỗi lần đo bắt đầu bằng Nhập backup lại file dữ liệu tải (có đo), nên mỗi lần đo trên dữ liệu như vừa sinh; cuối lần đo, lệnh ghi thêm vài lịch hẹn ở ngày neo. Mỗi lần nhập, app tự backup dữ liệu cũ vào `Project2C-data\backups\` (giữ 10 bản).

## Đo gì, đo thế nào

Thời gian tính **từ thao tác tới khung hình kế tiếp sau khi màn hiện kết quả** (như số đo Phase 4, `docs/metrics/phase-4.md` mục "Đo đầu-cuối"): đo trong trang bằng `performance.now()`, chờ `requestAnimationFrame` rồi một `setTimeout` để khung hình đã vẽ. Tên thao tác cố định, là khóa khi so hai lần đo — không đổi tên.

| Thao tác | Tên |
|---|---|
| Mở app: từ lúc trang bắt đầu tới khi mở xong dữ liệu (mốc `p2c:data-open`); chỉ có khi probe nối vào exe vừa mở, chưa tải lại | `app.open-data` |
| Màn đầu sau tải lại, từng màn ở sidebar | `reload.overview`, `reload.appointments`, `reload.customers`, `reload.reports`, `reload.team`, `reload.settings` |
| Lịch hẹn: đổi kỳ Ngày / Tuần / Tháng / Năm | `appointments.period-day` … `-year` |
| Lịch hẹn kỳ Năm: sắp cột Ngày (tăng, giảm), chọn một dòng (năm nào: đoạn dưới bảng) | `appointments.sort-date-asc`, `-desc`, `appointments.select-row-year` |
| Lịch hẹn kỳ Tháng: bấm một ngày có lịch Đã gặp, chọn một lịch trong ngày (tháng nào: đoạn dưới bảng) | `appointments.select-day-month`, `appointments.select-row-month` |
| Khách hàng: sang Bảng, sắp Họ tên | `customers.view-table`, `customers.sort-name` |
| Khách hàng ở Kanban: gõ "k" vào ô tìm (mọi mã KH bắt đầu "K-": gần mọi thẻ sáng), tới khi kanban sáng; rồi gõ "-", tới khung hình kế tiếp. Kanban sáng sau ô gõ (`useDeferredValue`), nên chỉ phím sau có ngưỡng (T-583) | `customers.search-lit`, `customers.search-key` |
| Hồ sơ KH có panel AI; bấm một lần trong Lịch sử phân tích | `customer.open-ai`, `customer.ai-history` |
| Tổng quan / Báo cáo: mở bảng chọn kỳ ở viên kỳ (không đo), chọn kỳ Năm rồi Tháng, số đổi ngay (từ VA4b không còn nút Lọc; tên số đo giữ `filter-…` để so với các lần đo trước, khi đó đo lần bấm Lọc). Báo cáo đo cả hai mặt: `reports.filter-…` là Sổ số, `reports.bulletin-…` là Bản tin | `overview.filter-year`, `-month`, `reports.filter-year`, `-month`, `reports.bulletin-year`, `-month` |
| Thùng rác: mở (đo khi đã ngắt debugger), lọc Lịch hẹn | `trash.open`, `trash.kind-appointments` |
| Bộ nhớ JS heap của webview sau khi đi hết các màn (sau GC; không gồm bộ nhớ WebAssembly của sql.js, nơi giữ DB) | `memory.js-heap` (MB) |
| Ngay sau đó, Private Bytes của các tiến trình WebView2 của exe probe đang nối: tiến trình browser (CDP `SystemInfo.getProcessInfo` cho số tiến trình) và các tiến trình con của nó, tổng và riêng tiến trình renderer (giữ trang và bộ nhớ WebAssembly của sql.js); đọc bằng `Get-CimInstance Win32_Process` + `Get-Process` (T-485). Không chọn theo tên exe: bản cài, exe dùng thử và `pnpm dev` cũng chạy dưới tên `project2c.exe` (T-523). Lệnh PowerShell lỗi thì probe in lý do, bỏ hai số này, đo tiếp | `memory.webview-private`, `memory.webview-renderer` (MB) |
| Nhập backup: từ lúc chọn file tới hộp xác nhận; bấm xác nhận tới khi báo đã nhập | `backup.read`, `backup.import` |
| Xuất Excel, Xuất backup (ghi vào `Project2C-data\exports\`, không có hộp chọn file) | `reports.export-excel`, `backup.export` |
| Tạo lịch hẹn tiếp theo từ lịch đã gặp, chọn ở kỳ Tháng / Năm (tháng / năm nào: đoạn dưới bảng) | `appointments.next-month`, `appointments.next-year` |
| Lưu file DB (mốc `p2c:db-save`) sau mỗi lần nhập backup và tạo lịch hẹn | `db.save` |

**App chạy ở ngày của dữ liệu tải (T-714).** Dữ liệu tải dừng ở ngày neo: lịch Đã gặp và HĐ chỉ có tới ngày đó, lịch sắp tới chỉ thêm 24 ngày. Để app theo ngày của máy thì càng xa ngày neo càng nhiều kỳ trống, và mỗi lần đo là một việc khác: từ 06/11/2026 ba kỳ Ngày, Tuần, Tháng trống, từ 01/01/2027 cả kỳ Năm. Vì vậy probe đọc ngày neo từ `PERF_BACKUP` (ngày của lần sửa mới nhất), tải lại trang một lần với đồng hồ lùi về ngày đó, cùng giờ trong ngày, và in `Ngày của app: 2026-10-12`. Chỉ `Date` của trang đổi; `performance.now()`, khung hình và timer, tức những gì dùng để bấm giờ, vẫn là thật (đồng hồ giả của Playwright thay cả những thứ đó nên không dùng). `app.open-data` đo trước lúc tải lại; đồng hồ của máy và tên bản backup tự động không đổi. Trang không ở ngày neo thì probe dừng, kể cả khi lần chạy vắt qua nửa đêm.

**Lịch hẹn kỳ Tháng đo ở tháng gần nhất có đủ ngày Đã gặp.** Lần đo thứ *i* bấm ngày có lịch Đã gặp thứ *i* trong lịch tháng, nên tháng đó cần ít nhất `PERF_RUNS` ngày như vậy. Dữ liệu neo 12/10/2026 có đủ ngay trong tháng 10; dữ liệu neo đầu tháng thì chưa. Vì vậy `appointments.select-day-month`, `appointments.select-row-month` và `appointments.next-month` đo ở **tháng gần nhất, từ tháng của ngày neo lùi về, có đủ `PERF_RUNS` ngày Đã gặp**: probe bấm "Kỳ trước" (không đo) tới tháng đó và in tháng đã dùng (vd. `Lịch tháng 10/2026, 0 back: 9 days met`). Lùi tối đa 12 kỳ. Mỗi lần tìm, trước khi lùi, probe kiểm lịch tháng đang ở tháng của ngày neo (đọc tiêu đề "Lịch tháng MM/YYYY", không bấm, không đo); không phải thì dừng ngay, nêu tháng đang hiện và tháng chờ đợi, thay vì lùi từ đó và đo một tháng khác mà không báo. Không tháng nào đủ thì probe dừng ngay, báo số ngày Đã gặp nhiều nhất tìm được: kiểm exe có đang giữ đúng file `PERF_BACKUP` không, hoặc giảm `PERF_RUNS`.

**Lịch hẹn kỳ Năm đo ở năm gần nhất có đủ lịch Đã gặp.** Lần đo thứ *i* của `appointments.next-year` chọn dòng Đã gặp thứ *i* của danh sách năm sắp tăng (100 dòng đầu), nên năm đó cần ít nhất `PERF_RUNS` dòng như vậy; dữ liệu neo đầu năm thì chưa có. Vì vậy `appointments.sort-date-asc`, `-desc`, `appointments.select-row-year` và `appointments.next-year` đo ở **năm gần nhất, từ năm của ngày neo lùi về, có đủ `PERF_RUNS` lịch Đã gặp**: probe bấm "Kỳ trước" (không đo) tới năm đó, và in năm đã dùng (vd. `Lịch năm 2026, 0 back: 79 met`). Lùi tối đa 1 kỳ: lịch sử của dữ liệu tải dài 365 ngày. Không năm nào đủ thì probe dừng ngay, như kỳ Tháng. Các thao tác đổi kỳ (cả `appointments.period-year`, Tổng quan, Báo cáo) ở kỳ chứa ngày neo.

**Tạo lịch hẹn tiếp theo đo trên màn vừa mở lại (T-714).** Trước mỗi lần, probe sang Tổng quan rồi mở lại Lịch hẹn, để danh sách về 100 dòng đầu. Ở kỳ Năm, cũ nhất trước, lịch vừa đặt nằm ở khoảng dòng 7 500, nên lần nào bảng cũng vẽ từ 100 dòng tới đó: đúng việc mà ngưỡng 1 300 ms được đặt cho (T-654). Trước T-714 chỉ lần đầu là việc đó, bốn lần sau đặt vào bảng đã vẽ sẵn, và trung vị là số của việc sau. Probe tự xét ngưỡng của hai thao tác này: 300 ms và 1 300 ms.

**Kiểm sớm.** Trước lần Nhập backup đầu tiên, probe tìm năm và tháng trên một lần (không đo) và dừng ngay khi không có, thay vì sau `PERF_RUNS` lần nhập và các `reload.*` (vài phút trên exe). Lần kiểm đọc dữ liệu exe đang giữ, tức file `PERF_BACKUP` đã nạp ở bước 3: mỗi lần nhập đưa lại đúng dữ liệu đó, và lịch hẹn probe tạo cuối lần đo không phải lịch Đã gặp. Kỳ Tháng tìm lại ở mỗi thao tác; kỳ Năm lùi đúng số kỳ của lần kiểm, vì muốn đếm dòng Đã gặp phải sắp danh sách, mà `appointments.sort-date-*` đo từ thứ tự lúc màn mở.

Ngưỡng: thao tác màn (đổi kỳ, sắp, chọn, mở hồ sơ, Thùng rác) **< 200 ms** theo trung vị — Nhóm C của deep review Phase 1–4 (`docs/process/deep-review-phase-1-4.md` §8, spec Phase 6 §5.2). Ngưỡng cho màn Phase 5 / 6 và cho phần còn lại đặt sau số đo nền (T-219).

**Debugger làm chậm lệnh ghi qua IPC** (bài học Phase 4): khi probe nối CDP, mỗi lần lưu file DB (≈ 13 MB) qua IPC chậm hẳn. Vì vậy Nhập backup (bước xác nhận), Xuất Excel, Xuất backup và Tạo lịch hẹn tiếp theo chạy **khi đã ngắt debugger**: probe đánh dấu nút, hẹn trong trang bấm sau 1 s, ngắt CDP, chờ, nối lại rồi đọc thời gian trang đã ghi. Các thao tác khác đo khi đang nối (chỉ đọc, không qua IPC), trừ `trash.open` ở đoạn dưới.

**DevTools cũng làm chậm thao tác chạy nhiều câu SQL** (deep review Phase 1–6 lượt 2, DR6-98). Đo trên exe, mở Thùng rác khi gắn DevTools chậm ×2,4–3,3 so với khi đã ngắt, lệch tăng theo số dòng Thùng rác. Vì vậy `trash.open` cũng đo khi đã ngắt, như lệnh ghi (từ T-256; số `trash.open` đo trước đó là số khi gắn, nên cao hơn). Probe đo nó sau `memory.js-heap`, vì mỗi lần nối lại để lại script của Playwright trong heap (≈ 0,5 MB) tới lần tải lại kế. Thao tác màn không chạy câu SQL mới chỉ lệch ±1 ms; mở dữ liệu khi tải lại màn (`reload.*`) chậm hơn ≈ 7 % khi gắn.

**Mở lại** (T-523) tính cả lúc khởi động tiến trình và tạo cửa sổ, trước khi trang bắt đầu, mà `app.open-data` không tính. Bấm giờ theo cách T-227 (`docs/metrics/phase-6.md`) bằng `reopen.mts`, trên thư mục portable của bước 2 đã nạp dữ liệu (exe đã đóng):

```powershell
node e2e/perf/reopen.mts C:\perf-exe --runs 3 --screen overview --out .local\perf\reopen-overview.json
```

- `--runs` là số nguyên ≥ 1 (như `PERF_RUNS` của probe); sai thì dừng trước khi mở exe.
- Mỗi lần: gọi exe với cổng debug 9222 (ghi lúc gọi), đặt cửa sổ luôn ở trên cùng, chờ 12 s rồi mới nối CDP (debugger làm chậm lúc mở), đọc trang bắt đầu (`performance.timeOrigin`), `p2c:data-open`, FCP và các ứng viên LCP (lúc vẽ, phần tử), rồi đóng exe như nút ✕ (sau khi Playwright đã nối, exe đôi khi không đóng: sau 30 s thì đóng ép, JSON ghi `forced`). Cửa sổ bị che thì dừng.
- Cửa sổ do một script PowerShell đặt lên trên cùng (Add-Type gọi `SetWindowPos`). Script đó lỗi (Add-Type bị chặn, không có cửa sổ), dừng hay im lặng quá hạn thì script đo dừng, in lý do (`pinned False: …`, hay dòng đầu stderr của PowerShell).
- Script không nối debugger lúc mở nên không đổi được ngày của app: màn đầu là kỳ Tháng của ngày trên máy, với dữ liệu neo 12/10/2026 thì từ 06/11/2026 là một tháng trống. So hai lần đo thì cả hai phải cùng như vậy; phần vẽ thêm khi tháng có số đọc ở `reload.<màn>` của probe.
- App mở lại màn cuối cùng (`p2c.lastRoute` trong profile WebView2 chung của mọi `project2c.exe`, cả bản cài): một lần mở không đo đặt `--screen` (mặc định `overview`, Tổng quan) cho các lần đo; lần cuối trả lại màn cũ. Lần đo mở màn khác `#/<--screen>` (gõ nhầm tên màn: app mở Tổng quan) thì dừng, báo màn đọc được. LCP khác theo màn: ghi màn khi so hai lần đo.
- Dừng giữa chừng vì bất cứ lỗi nào: script đóng ép exe đang mở, và khi `p2c.lastRoute` chưa về màn cũ thì in màn cũ để trả lại tay (mở exe, sang màn đó, đóng).
- In trung vị (min–max) của từng mốc, ghi JSON (`--out`, mặc định `.local/perf/reopen-<thời điểm>.json`). Mỗi lần ghi `calm`: "Giảm chuyển động" của máy, mà chuyển động của app theo. Cờ `--force-prefers-reduced-motion` của WebView2 không đổi `calm`, không tắt chuyển động, mà đổi lúc LCP tính phần đang hiện dần (T-523): không dùng khi đo. Đo khi tắt chuyển động theo một trong hai cách:
  - tắt "Animation effects" của Windows (Settings → Accessibility → Visual effects), cài đặt mà Chromium đọc cho "Giảm chuyển động". T-523 chưa thử cách này vì đó là cài đặt của máy. Chỉ dùng số khi JSON ghi `calm: true`;
  - như T-523: build một exe tạm có hai chỗ đọc "Giảm chuyển động" ép bật (`calmMotion` của `packages/ui`, khối `prefers-reduced-motion` của `theme.css`), rồi chạy script trên thư mục của exe đó (mục số đo "Mở lại trên exe của `main`").
- **Lần đầu** (thư mục `Project2C-data\` chưa có, app sinh seed demo) bấm giờ cùng cách, trên thư mục mới mỗi lần; script chỉ đo mở lại. Probe nối ngay sau khi mở exe thì có thêm `app.open-data`.

**Hộp chọn file:** không thao tác nào cần hộp chọn file native: nhập backup dùng ô chọn file của webview (probe đặt file qua CDP), xuất ghi thẳng vào `exports\`.

## Đọc kết quả

Cuối lần chạy, probe in bảng Markdown (thao tác, số lần, trung vị, min, max, ngưỡng ✅ / ❌) và đường dẫn file JSON. Với `PERF_BASE`, bảng thêm Nền (trung vị lần trước) và Δ; ⚠️ đánh dấu xấu hơn nền quá nhiễu (hơn 20 % **và** hơn 10 ms; bộ nhớ: hơn 20 % **và** hơn 5 MB). Thao tác chỉ có ở nền vẫn có dòng, ô Nền ghi trung vị cũ. Ô ngưỡng xét trung vị trước khi làm tròn (file JSON giữ kết quả đó ở `within`). Dán bảng vào PR / `docs/metrics/phase-6.md`; giữ file JSON để lượt sau so (T-219, spec §6.3).

Khi đo lại để so: cùng máy, cùng file dữ liệu tải, cùng `PERF_RUNS`, exe build release, cửa sổ cùng cỡ.
