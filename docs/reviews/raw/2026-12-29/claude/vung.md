XONG — review lại vùng DR6-213, DR6-214 (T-705 #2129), 11:04 29/12/2026

## 1. Phiên

- **Bên:** Claude (Claude Code, Opus 5.6), phiên sạch, chỉ đọc. Owner bật ultracode: bảy tác tử chia theo vùng, rồi hai tác tử phản biện; phiên chính tự chạy exe thật và kiểm lại từng phát hiện.
- **SHA đã review:** `14cec5e2`. Phạm vi: `git diff 2bcf2737..14cec5e2 -- apps packages e2e`, 50 file, +1.654 / −164, cộng nơi gọi và nơi được gọi. Gồm chín PR của đợt sửa (#2134 … #2142) và hai PR sau đợt (#2145, #2148).
- **`git status --short` đầu phiên:** rỗng. Bắt đầu 10:13 29/12/2026.
- **Công cụ:** Vitest và Playwright (Edge) với cấu hình ngoài repo, đột biến lúc Vite nạp file; exe Windows build từ bản chép của mã Rust. Mọi file thử ở `C:\workspace\dr7\claude\vung\`.
- **Ba exe:** `head` là đúng `14cec5e2`; `quit` là `14cec5e2` bỏ hai dòng `#[cfg(target_os = "macos")]` ở `lib.rs` để menu hiện trên Windows, `menu.rs` y nguyên; `base` là `2bcf2737`. Cả ba là bản debug.
- **CI:** xanh trên `14cec5e2` (run 52365342444). Hai PR đổi mã Rust (#2135, #2136) có `.dmg` và e2e WebKit xanh. Chưa có bản Mac nào build ở `14cec5e2`.

**Kết luận ngắn.** Hai vùng Medium đạt: tạo khách hàng từ trang RM lưu thật, và ⌘Q đi đúng đường của nút đỏ. Mười một PR đều đạt, không PR nào gây lỗi mới. Còn một phát hiện Low · D có từ trước đợt sửa (CLR7-V1). Theo §5 của kế hoạch thì Low ở trục D là chặn, nên Owner cần chọn sửa hay chấp nhận.

## 2. Phát hiện

### CLR7-V1

ID: CLR7-V1
Mức · trục: Low · D
Vị trí: `apps/desktop/src/shell/startup-error.ts:74` (nhánh cuối của `startupMessage`); câu ở `apps/desktop/src/i18n/vi.ts:1628`, `apps/desktop/src/i18n/en.ts:658`; `docs/user-guide/10-su-co.md:23`
Tình trạng: CONFIRMED trên exe thật
Mô tả: máy hết bộ nhớ đúng lúc mở app thì trang lỗi bảo chép bản backup mới nhất đè lên `project2c.db`, dù file còn tốt. Làm theo thì mất mọi thay đổi từ lần mở app gần nhất. Chỉ cần đóng rồi mở lại app là đủ.
Tái hiện: `vung\exe\oom2.mjs`, làm đúng theo lời của trang.
  - **Lỗi ngay lần mở đầu của tiến trình** (cờ `--wasm-max-mem-pages=8` của WebView2 làm SQLite không cấp được bộ nhớ): tạo team "Việc Hôm Nay", đóng, mở lại → "Không mở được file dữ liệu … chép bản mới nhất thành project2c.db của thư mục dữ liệu để khôi phục", chi tiết "Out of memory: Cannot allocate Wasm memory for new instance". File trên đĩa vẫn có team đó.
  - Chép như trang bảo rồi mở app: team "Việc Hôm Nay" mất. Lấy lại file cũ rồi chỉ mở app: đủ.
  - **Lỗi ở lần tải lại sau khi đổi ngôn ngữ** (giả lập cùng lỗi trong trang): kết quả như trên, trang tiếng Anh cũng bảo "copy the newest one over project2c.db".
  - Bản `2bcf2737` ra y như vậy ở ca lần mở đầu: **có từ trước đợt sửa**.
Vì sao thuộc phạm vi: PR #2148 đổi đúng chỗ dẫn tới trang này. Hết bộ nhớ lúc kiểm file nay ra "Không mở được file dữ liệu" thay vì "File dữ liệu bị hỏng", nhưng câu hướng dẫn chép backup bên dưới vẫn như cũ.
Vì sao trục D, mức Low: làm theo lời app thì mất dữ liệu đã lưu, nhưng phải hết bộ nhớ đúng lúc mở app. Chặn hẳn việc nở thêm bộ nhớ khi mở file mẫu 10 MB thì app vẫn mở được, nên ca này hiếm. Hai tiền lệ cùng loại đều chốt Low · D: DR6-216 (backup tốt bị gọi là hỏng) và DS-6 (trang lỗi khuyên chép backup đè file tốt). Tiền lệ ngược: ghi chú "file lành bị báo hỏng" của PR #2145 xếp Low · E.
Cùng mẫu: `git grep -n "storage.openFailedHelp" -- apps`: hai nơi dùng, `startup-error.ts:67` và `:76`. Nhánh "File dữ liệu bị hỏng" đúng. Nhánh cuối nhận mọi lỗi lạ, nên sai khi lỗi là của máy. Cùng họ nhưng không mất gì, chỉ đoán sai nguyên nhân khi hết bộ nhớ: `vi.ts:1721` (Bắt đầu của thiết lập), `:1753` (xuất backup), `:1856` và `:1872` (dải cảnh báo và hộp hỏi lúc đóng).
Chặn phát hành: có, vì Low · D (§5).
Hướng sửa: lỗi hết bộ nhớ có câu riêng ở hai ngôn ngữ: file không hỏng, không cần khôi phục, đóng bớt chương trình rồi mở lại app. Nhận cả ba dạng: `out of memory` của SQLite, lỗi cấp bộ nhớ WebAssembly, `Array buffer allocation failed`. Thêm một dòng ở `10-su-co.md`. Ước lượng 8–12 dòng sản phẩm, 15–20 dòng test.

### CLR7-V2

ID: CLR7-V2
Mức · trục: Low · E
Vị trí: `apps/desktop/src/main.tsx:161` (Bắt đầu của Thiết lập lại), `apps/desktop/src/i18n/language.ts:117` (đổi ngôn ngữ), cùng `closeAfterSaving` ở `apps/desktop/src/shell/close-guard.ts:21`
Tình trạng: CONFIRMED trên exe thật
Mô tả: bấm X hay Quit đúng lúc app sắp tự tải lại trang thì yêu cầu đóng có thể bị mất: app hiện lại thay vì đóng. Bấm lần nữa thì đóng. Dữ liệu nguyên.
Tái hiện: `vung\exe\r1.mjs`, bấm X sau cú bấm một khoảng ngắn. Đổi ngôn ngữ: bản mới mất ở 0 và 20 ms trong sáu lần thử, `2bcf2737` mất ở 0, 20, 50 ms. Bắt đầu của Thiết lập lại: cả hai bản mất ở 40 ms trong năm lần. Lần nào X thứ hai cũng đóng được. **Có từ trước đợt sửa.**
Ghi thêm: mô phỏng trên Edge (tác tử) không thấy mất lần nào; chỉ exe thật mới lộ.
Cùng mẫu: `git grep -nE 'location\.reload\(' -- apps packages ':!*.test.*'`: hai nơi tải lại trên, và giá trị mặc định ở `language.ts:104`.
Chặn phát hành: không.
Hướng sửa: đang đóng thì không tải lại trang nữa. Khoảng 5–8 dòng sản phẩm, một ca e2e.

### CLR7-V3

ID: CLR7-V3
Mức · trục: Low · E
Vị trí: `apps/desktop/src/shell/HeadsUp.tsx:91`; vẽ ở `apps/desktop/src/shell/AppShell.tsx:273`, ngoài `ErrorBoundary` (`:297`)
Tình trạng: CONFIRMED trên bản web, hai probe độc lập
Mô tả: bộ nhớ SQLite gần cạn, một lệnh ghi xong nhưng viên "Lưu ý" không đọc lại được dữ liệu thì cả cửa sổ trắng, không câu báo. Thay đổi đã vào file, nút X vẫn đóng được.
Tái hiện: lấp đầy bộ nhớ, chừa 16–96 KB rồi thêm team: trang trắng, `["save"]`, X ra `["save","destroy"]`. Bản dựng của `2bcf2737` trắng ở cùng các mức đã thử. Bọc riêng `HeadsUp` trong `ErrorBoundary` thì hết trắng ở cả 10 mức.
Ghi thêm: nếu trước đó còn một lần lưu lỗi (hai lỗi cùng lúc) thì X đóng luôn mà không hỏi, vì `CloseGuard` đã mất cùng trang. `2bcf2737` cũng vậy.
Cùng mẫu: các chỗ của vỏ app đọc dữ liệu ngoài `ErrorBoundary`: `AppShell.tsx:225`, `CommandPalette.tsx:69`, `HeadsUp.tsx:91`, `:170`, `:402`.
Chặn phát hành: không.
Hướng sửa: bọc `HeadsUp` trong một `ErrorBoundary` riêng, 3–6 dòng.

### CLR7-V4

ID: CLR7-V4
Mức · trục: Low · E
Vị trí: `apps/desktop/src/routes/SettingsAi.tsx:71`
Tình trạng: CONFIRMED trên bản web, hai probe độc lập
Mô tả: Cài đặt → AI, hết bộ nhớ đúng lúc bấm chọn nhà cung cấp thì nút không đổi và không có câu báo nào. Không ghi gì, chọn lại là được.
Tái hiện: lấp đầy bộ nhớ rồi bấm OpenCode: không câu báo, không lần ghi, lỗi chỉ nằm ở console. `2bcf2737` y hệt. Đường dễ gặp hơn (đang Nạp lại) không tới được vì hộp thoại che.
Cùng mẫu: đọc mọi lời gọi ghi ngoài test (`.run(`, `ai.save`, các lệnh thay dữ liệu): chỉ chỗ này không bắt lỗi.
Chặn phát hành: không.
Hướng sửa: bắt lỗi và hiện `errorMessage`, 5–8 dòng.

### CLR7-V5

ID: CLR7-V5
Mức · trục: Low · T
Vị trí: `apps/desktop/src/shell/close-guard.ts:56`
Tình trạng: CONFIRMED
Mô tả: hộp "Chưa lưu được thay đổi" đang mở mà một lần lưu khác xong thì code trả lời `retry` để chờ lần lưu xếp sau. Đổi thành `discard` thì app đóng khi thay đổi cuối chưa ghi, mà không test nào đỏ. Hành vi hôm nay đúng.
Tái hiện: đột biến này: 47 / 47 ca unit xanh (phiên chính chạy lại), 32 ca e2e đóng app và lưu cũng xanh. Test riêng thì đỏ.
Cùng mẫu: `askWhileFailed` chỉ dùng ở `CloseGuard.tsx:58`. Ca ở `close-guard.test.ts:130` chỉ có một bản lưu, không có bản xếp sau. Có từ trước đợt.
Chặn phát hành: không.
Hướng sửa: thêm một bản lưu xếp sau vào ca đó, khoảng 5 dòng.

### CLR7-V6

ID: CLR7-V6
Mức · trục: Low · T
Vị trí: `apps/desktop/src/setup/SetupScreen.tsx:136`, `:163`
Tình trạng: CONFIRMED; phần `:136` đã có một nửa trong sổ (nhóm PR #2137)
Mô tả: không ca nào giữ việc màn thiết lập nói "Chưa đọc được file" khi lỗi là của máy. Nếu DR6-216 quay lại ở riêng màn này thì mọi test vẫn xanh. Hành vi hôm nay đúng.
Tái hiện: đổi lỗi của máy ở hai dòng này thành `BACKUP_INVALID`: cả 23 ca của `e2e/setup.spec.ts` xanh, màn hiện "File hỏng…" cho file tốt.
Cùng mẫu: phía Cài đặt có ca giữ (`e2e/backup.spec.ts:123`).
Chặn phát hành: không.
Hướng sửa: một ca e2e cho `Blob.text` ném lỗi một lần, khoảng 15 dòng.

### CLR7-V7

ID: CLR7-V7
Mức · trục: Low · C
Vị trí: `packages/ui/src/theme.css:1342`, `apps/desktop/src/routes/reports/BriefPages.tsx:443`
Tình trạng: KNOWN, có bằng chứng mới. Issue #2133 cố ý để lại kỳ 31 ngày của một RM
Mô tả: in Bản tin kỳ Tùy chọn dài thì ra nhiều tờ hơn số ở chân trang. Điều mới: bắt đầu từ 14 ngày với một RM (4–5 tờ, chân trang ghi 3), và có cả ở team từ khoảng 20 ngày (5 tờ, chân trang ghi 4).
Tái hiện: đếm trang của PDF in bằng Edge, hai probe độc lập. Tuần, Tháng, Năm: 48 / 48 lần khớp. `2bcf2737` nặng hơn: RM 13 ngày đã ra 5 tờ.
Chặn phát hành: không. NT-BC-24 và NT-MAC-34 chỉ in kỳ Tháng và Năm.
Hướng sửa: để sau v1.0; chân trang ghi số tờ in thật, hoặc gộp thanh của trang 1 khi kỳ dài hơn 12 mốc.

**Đã bác một phát hiện:** backup có JSON lồng rất sâu bị báo là lỗi máy. Chỉ xảy ra trong Node; trên Edge file đó đọc bình thường.

## 3. Hai vùng Medium: từng phần sửa thử lại

### DR6-213, tạo khách hàng từ trang RM — đạt

| Phần sửa | Thử bằng | Kết quả |
|---|---|---|
| Lệnh ghi chạy riêng, ngoài `onCreated?.(…)` | Đột biến: trả lại dạng cũ | 2 / 2 ca của `e2e/team.spec.ts` đỏ |
| Tiêu điểm về tiêu đề danh sách | Đột biến: bỏ chỗ trả tiêu điểm; bỏ `tabIndex` | mỗi cái 1 ca đỏ |
| Hộp đóng sau khi lưu | Đột biến: chỉ đóng khi có `onCreated` | 2 / 2 ca đỏ |
| Mọi nơi mở hộp | Probe: nút ở màn Khách hàng, Ctrl K từ chín nơi, trang RM trống; bản tiếng Anh ở trang RM | mỗi lần đúng một lần ghi, tải lại từ file thấy đúng một KH, đúng RM |
| Lệnh bị từ chối | Probe: ô trống, ngày sai, chữ hỏng, đang thay dữ liệu, 30 mức thiếu bộ nhớ | hộp ở lại, không ghi gì, bấm lại ra đúng một KH |
| Bấm đúp, giữ Enter | Probe | một KH |

Lệnh ghi trong một lời gọi có thể bị bỏ qua: đã đọc mọi lời gọi ghi của app, không còn chỗ nào. Ba chỗ còn đặt lệnh trong tham số (`OutcomeDialog.tsx:116`, `:127`; `PersonDialogs.tsx:83`; `SettingsTrash.tsx:298`) đều truyền cho hàm bắt buộc.

### DR6-214 và DR6-221, đóng app — đạt

| Phần sửa | Thử bằng | Kết quả |
|---|---|---|
| Mục Quit của `menu.rs` | exe thật, chọn mục Quit của menu | gửi đúng yêu cầu đóng; mục cuối ghi "Quit Heritas L-CRM" |
| Quit và X ở thiết lập ban đầu, khi đã lưu hết, ngay sau một lệnh ghi | exe thật, cả hai lối | đóng; mở lại có đủ |
| Quit và X khi file chỉ đọc | exe thật | một hộp hỏi dù bấm hai lần; Esc ở lại; hỏi lại được; **Thử lại** thì lưu rồi đóng; bỏ thay đổi thì đóng |
| Cửa sổ thu nhỏ | exe thật | Quit làm cửa sổ hiện lại cùng hộp hỏi. X từ taskbar thì không, đã có trong sổ |
| Trang lỗi, lần mở đầu và sau khi tải lại | exe thật (như NT-DB-27) | đóng |
| Sau ba lần tải lại, lần lưu lỗi | exe thật | vẫn hỏi, không đóng ngang |
| Một người nghe duy nhất | Đột biến: thêm người nghe thứ hai | 6 / 7 ca e2e đỏ |
| Trang tải lại nghe từ đầu; trang lỗi nghe; lần mở đầu không nghe | Đột biến từng cái | mỗi cái đỏ đúng ca của nó |
| `pageWindow`, `closeRequests`, `loadedAgain` | 19 đột biến của tác tử, bốn của phiên chính | đỏ, trừ CLR7-V5 và một đột biến tương đương |

Ai trả lời yêu cầu đóng: chưa nghe thì hệ thống đóng (lần mở đầu, thiết lập ban đầu); sau khi tải lại, trang tự đóng (đang mở, thiết lập, trang lỗi); app đã hiện, kể cả khi màn Thiết lập lại che lên, thì `CloseGuard` quyết. Không trạng thái nào có hai người trả lời.

## 4. Kết luận từng PR

| PR | Kết luận | Căn cứ chính |
|---|---|---|
| #2134 (DR6-213) | Đạt | mục 3 |
| #2135 (DR6-214, 221) | Đạt trên Windows và Edge; ⌘Q chưa thử trên Mac thật | mục 3 |
| #2136 (DR6-215) | Đạt | chạy ngẫu nhiên trên `storage.rs` thật: 47.773 lần backup, 4.641 lần đổi số, không lần nào sai lời hứa; gỡ phần sửa thì 5 ca đỏ |
| #2137 (DR6-216, 217) | Đạt | 41.678 backup bị làm hỏng: không file nào nhập được với dữ liệu đổi; hết bộ nhớ không lần nào thành "File hỏng" |
| #2138 (DR6-218) | Đạt | dán tên theo bảy mẫu rồi bật che: sạch ở cả ba nơi, kể cả thuộc tính và tiêu đề |
| #2139 (DR6-248) | Đạt | ba câu khớp dữ liệu gửi thật, hai ngôn ngữ cùng ý |
| #2140 (DR6-222) | Đạt | 25.900 phép so Tổng với các dòng, 609 file Excel, 0 sai |
| #2141 (DR6-223) | Đạt | 189 file có sheet Forecast: công thức đúng chỗ, số lưu bằng số tính lại |
| #2142 (DR6-224) | Đạt | 48 / 48 lần in khớp chân trang ở Tuần, Tháng, Năm; kỳ Tùy chọn: CLR7-V7 |
| #2145 (T-710) | Đạt | 21.000 bước lệnh ngẫu nhiên khi thiếu bộ nhớ: không lần nào báo xong mà dữ liệu sai; cùng bộ đo trên `2bcf2737` ra 13 lần kẹt transaction |
| #2148 (T-711) | Đạt | thiếu bộ nhớ kéo dài: không lần nào gọi file lành là hỏng; còn lại CLR7-V1 |

## 5. Tương tác giữa các PR

- **Đóng app khi đang nhập backup (#2135, #2137):** exe thật, Quit ở 0, 200, 700 ms: chờ xong rồi đóng, file là bộ mới đủ. Nạp lại ở 0, 400, 1.500 ms: như vậy. Ở lớp dữ liệu: 105 / 105 ca bấm X hai lần ở từng chặng của Nhập, Nạp lại, Dọn sạch, Thiết lập lại đều đóng đúng một lần.
- **Đóng khi mới chỉ đọc file:** đóng ngay, dữ liệu nguyên. Đúng, vì chưa có gì đổi.
- **Nhập bị từ chối rồi đóng (#2137, #2145):** file hỏng, khác tiền tệ, hết bộ nhớ, không sao lưu được: dữ liệu và file nguyên, không hỏi nhầm. Lưu không được thì X hỏi đúng một lần.
- **Bản backup vừa đổi số rồi thay dữ liệu lần nữa (#2136):** dữ liệu của mọi tên đã báo còn ở lần mở sau. Tên cũ chỉ đổi số khi chính dữ liệu đó được sao lưu lại, đúng thiết kế. Không chỗ nào trên màn hiện tên đã cũ.
- **Hết bộ nhớ giữa lúc thay dữ liệu (#2145, #2148 với #2135):** 432 lượt: bị từ chối thì dữ liệu, file và kết nối cũ còn nguyên; có lại bộ nhớ thì ghi, lưu, đóng được.
- **Chạy trộn ngẫu nhiên** (lỗi ổ đĩa, hết bộ nhớ, X, tải lại, mở lại): 19.600 bước, không vấn đề nào của app. Gỡ thử các phần sửa thì bộ đo báo đỏ.

## 6. Chưa thử được

- **macOS:** ⌘Q thật, Dock, cờ Locked, WKWebView, `rename` trên APFS. Phần này chờ NT-MAC-40. `menu.rs` mới chạy trên Windows.
- Exe là bản debug build ở máy này, không phải exe của CI.
- Thiếu bộ nhớ chỉ giả lập, phần lớn trong Node; không làm đầy bộ nhớ thật của máy.
- Excel thật, khổ Letter, hộp in của exe, ổ mạng, mất điện thật.
- Các hộp ghi khác (lịch hẹn, HĐ, KYC, team) chỉ đọc đường ghi, không thử bấm đúp từng hộp.

## 7. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical, High, Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 1 | 0 | 0 | 1 | 3 | 0 | 0 | 2 |

Chặn: 1 (CLR7-V1). Không chặn: 6. Không phát hiện nào do đợt sửa gây ra.

Đã xét mà không thấy gì: S (che tên, dữ liệu gửi đi, file nhập), P (đọc và ghi của `database.ts` ngang `2bcf2737` trong dao động của máy), A (tiêu điểm, chữ hai ngôn ngữ của phần đổi). G: không prompt hay guardrail nào đổi trong đợt.

## 8. Cuối phiên

- `git status --short` của worktree cuối phiên: rỗng. HEAD vẫn `14cec5e2`. Đọc thêm `C:\workspace\Project-2C-review-2` (ở `2bcf2737`) để build bản cũ, không ghi gì vào đó.
- GitHub: chỉ đọc Issue, PR, CI; một comment lên #2129 theo thân Issue.
- Cho Owner chọn về CLR7-V1: (a) **[đề xuất]** sửa trước khi build bản nghiệm thu, một Issue nhỏ `risk:low`; (b) chấp nhận như DR6-219 và DR6-247, vào phần ACCEPTED của sổ. Chọn (b) thì vùng này không còn gì chặn.

VÙNG: CHẶN — 1 vấn đề
