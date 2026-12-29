XONG — GPT review vùng, 10:39:25 29/12/2026 +07:00

## 1. Phiên review

- HEAD `14cec5e2`, đối chiếu từ `2bcf2737`. Đầu phiên `git -c safe.directory=* status --short` không in dòng nào.
- GPT-6 (Codex), PowerShell, Git.
- Node v24.20.0, Vitest, Playwright + Edge, bản web neo 15/09/2026, Tauri giả lập của repo. Chạy e2e/serve.mjs qua Node, cổng 4573. Để chạy offline, thay lệnh pnpm của script bằng shim cục bộ trong probe gọi thẳng tsc --noEmit và vite build đã cài.
- Đối chiếu #2129, các Issue và PR bên dưới trong inputs, §4 và §8 tổng hợp lượt 7, §5, §9 và A.4 kế hoạch, OPEN và ACCEPTED của sổ được cấp. Chỉ xét phần sửa và chuỗi gọi liên quan. Chưa chạy Rust, exe hay macOS. Kiểm menu qua mã nguồn và đột biến, đóng cửa sổ qua lớp JS Tauri thật với IPC giả. Mô hình tên file dùng hệ thống file Windows trong probe.

## 2. Kết luận từng PR

| PR | Kết luận trong phạm vi |
|---|---|
| #2134 · T-700 | Đạt. Lệnh tạo chạy trước callback tùy chọn. Nhánh sửa hồ sơ vẫn gọi lệnh riêng. Khi nút thêm mất, tiêu điểm về tiêu đề bảng, kể cả khi đang xem Đã đóng. Đổi RM thì nút còn và nhận lại tiêu điểm. |
| #2135 · T-701 | Đạt qua các phép kiểm có thể chạy tại đây. Menu riêng cho Mac thay mục cuối bằng Cmd+Q, hiện lại main rồi gọi close. Mỗi trang đăng ký một lần, chỉ đổi hàm xử lý. Trang lỗi nghe cả khi kiểu tải được báo là navigate. NT-MAC-40 và NT-DB-27 vẫn cần nghiệm thu trên bản thật. |
| #2136 · T-702 | DR6-215 đạt với chuỗi tên do app tạo bình thường. Còn rủi ro ghi đè khi nâng số vào tên đã có, GPR7-V2. |
| #2137 · T-703 | DR6-217 đạt ở hai màn. DR6-216 đạt khi đọc JSON ngoài và các lỗi SQLite đã thử, còn quy sai lỗi máy cho file ở JSON trong từng ô, GPR7-V1. |
| #2138 · T-704 | Đạt. Khi che tên, `shownIssue` che từ dấu nháy đầu đến dấu cuối cho V3–V6, kể cả có nháy bên trong hoặc dấu $. Dòng kết quả, phần thử lại và chi tiết lịch sử dùng chữ đã che. Bộ lọc Thùng rác che phần nhắc lại từ tìm, giữ ô nhập. |
| #2139 · T-707 | Đạt. Ba chỗ cảnh báo ở cả VI và EN nói rõ chữ tự do trong KYC có thể chứa tên, khớp với `buildAnalysisInput` và `sentValue`. Thử luồng bằng Mock. |
| #2140 · T-708 | Đạt. Cột Dời – hủy – không đến tính cả mốc chưa tới. Đã đối chiếu bảng, tổng, Excel và Bản tin. Hai cột Đã gặp và Chưa ghi kết quả vẫn hiện dấu gạch ở mốc chưa tới. |
| #2141 · T-706 | Đạt. `amount('target', …)` giữ phép cộng mặc định. I11 dùng `=I5+I8` khi đủ KPI team và tổng khớp số hiển thị. Đối chiếu cả thiếu team, thiếu KPI, từng RM và KPI riêng của team trên đường dùng chung của báo cáo và dự báo. |
| #2142 · T-709 | Đạt ở hai phạm vi và hai năm đã thử bằng PDF từ Edge. Thay khoảng cách khi in A4. Giới hạn bố cục đã ghi OPEN giữ nguyên. |
| #2145 · T-710 | Đạt trong các ca đã thử. Chặn địa chỉ 0 khi bind, kiểm trước khi exec, dọn cache và cho phép mở giao dịch tiếp sau rollback. Thử cả lệnh trực tiếp và Drizzle. |
| #2148 · T-711 | Đạt trong các ca đã thử. Xét lỗi muộn cả đường dùng lại statement và đường giải phóng, mã 7 và bẫy WebAssembly, kiểm toàn vẹn và phiên bản. Lỗi bị bắt trong thân giao dịch vẫn ngăn ghi. |

## 3. Tương tác giữa các PR

- **Tạo khách hàng và lưu.** Theo cả ba nơi dựng hộp ở RmPage, CustomersScreen (gồm mở qua bảng lệnh) và CustomerProfile (sửa). Quét các lệnh qua app/data, kể cả đối số của lời gọi tùy chọn. Không thấy lệnh ghi khác bị bỏ theo callback. Hai chỗ gọi `onShow` và chỗ gọi `onSaved` có hàm bắt buộc. `persist?.(exportBytes())` chủ ý bỏ xuất byte khi chạy web không có nơi lưu. Đã thử lỗi dữ liệu rồi sửa và lưu, kiểm bản ghi cùng tiêu điểm. Probe giao dịch bên dưới kiểm thêm đường tạo kèm lịch khi thiếu bộ nhớ.
- **Đóng cửa sổ.** Đối chiếu menu Rust, JS của Tauri và `pageWindow`/`CloseGuard`. Cmd+Q gọi đóng cửa sổ chính sau khi bỏ thu nhỏ. Chỉ thoát trực tiếp khi thiếu main. Tauri đợi handler và tự hủy nếu sự kiện chưa bị chặn. Khi guard đang hoạt động, mỗi yêu cầu đều bị chặn kể cả lúc đang chờ hay đang hỏi. Chỉ một lượt xử lý được tiếp tục. Trang giữ một đăng ký, thay hàm nhận, dọn hàm cũ không xóa hàm mới. Đã thử cả mở lần đầu, tải lại, điều hướng bị báo khác kiểu, trang lỗi, thiết lập và hộp hỏi. Không thấy hủy hai lần. Chưa xác minh việc hệ điều hành phát sự kiện menu trên Mac.
- **#2135 × #2136 × #2137.** Đọc file và dựng bản xem trước chưa thay dữ liệu. Khi xác nhận, `inTurn` được `saves.track` theo dõi, `backUp` chờ lượt lưu và dừng nếu lỗi, Rust khóa thao tác backup. Khi đã thay qua `swapIn`, đóng phải chờ lưu. Giữ từng khâu và bấm đóng lặp cho thứ tự backup → lưu → hủy đúng một lần. Lỗi sao lưu ngăn thay. Lỗi lưu sau thay cho hỏi lại. Thiết lập lại cũng chờ ghi khi bấm Bắt đầu. Mở lại và thay liên tiếp dùng chung cách chọn số. Hai lần nâng số bình thường giữ được cả hai bản. GPR7-V2 xảy ra ngay khi đổi tên, trước bước tỉa.
- **#2137 × #2145 × #2148.** Từ chối byte sai hoặc lỗi đọc ở bước xem trước rồi đóng không phát sinh lượt thay dữ liệu. Từ chối cấp bộ nhớ ở sql.js và lỗi khi đọc kết quả muộn không để sót nửa giao dịch trong probe. Tuy nhiên có lỗi bị đổi thành kết luận về file ngay trong bước kiểm giá trị, trước khi tới bộ lọc lỗi mới của #2137.
- **#2138–#2142.** Cảnh báo gửi KYC và che chữ khi hiển thị phục vụ hai việc riêng. Thử bật tắt mắt và đối chiếu bản sao chữ. Cột Dời và KPI đi qua bảng dùng chung, đối chiếu tổng, công thức và bản in sau cả ba PR báo cáo.
- Đối chiếu OPEN và ACCEPTED. Không lặp các mục về đổi ngôn ngữ hay Thiết lập lại chen ngang công việc, file sai khuôn rất nhiều dòng, các bản cũ bị khóa khi tỉa, hay tranh tên lúc xuất file.

## 4. Phát hiện

**Chưa đủ điều kiện build bản nghiệm thu v1.0.** Hai Low · D chặn theo §5, trong đó một rủi ro cần xác minh trên Rust. Không có phát hiện mới không chặn. Không phát hiện Medium trở lên.

### GPR7-V1 — Báo nhầm backup tốt bị hỏng khi không đọc được JSON trong ô

- ID: GPR7-V1
- Mức · trục: Low · D
- Vị trí: `packages/db/src/backup.ts:150–158,177–192`, `packages/db/src/backup-validation.ts:76–77,186–192,598–599,615–617,623–629`, `packages/db/src/ai-analyses.ts:264,283,298–304`.
- Tình trạng: CONFIRMED bằng tiêm lỗi một lần vào `JSON.parse` đúng phép thử #2127. Đã chạy đường nhập thật và giao diện Cài đặt. Không đo được tần suất máy thật cạn bộ nhớ ngay tại phép đọc này.
- Mô tả: Với file tốt, lỗi máy ở JSON bên trong vẫn dẫn tới “File hỏng hoặc không phải backup Heritas L-CRM”. Dữ liệu đang mở giữ nguyên nhưng người dùng có thể bỏ bản khôi phục tốt.
- Tái hiện: Xuất dữ liệu mẫu. Giữ nguyên file, cho `JSON.parse` ném `RangeError('Out of memory')` đúng một lần nếu chuỗi trùng mục đang thử. Với cả file, giao diện báo đúng “Chưa nhập được backup”. Lần lượt chọn `kyc_facts.value_json` rồi `ai_analyses.input_json`, `output_json`, `validator_json`. Cả bốn lần đều ra hộp “Không nhập được file” với câu “File hỏng…”. Bỏ lỗi, nhập lại cùng file thành công. Probe riêng dùng `recordKycNote` tạo giá trị nghề nghiệp một triệu ký tự hợp lệ để kiểm giả định một ô luôn nhỏ.
- Cùng mẫu: Chạy `rg -n 'JSON\.parse\(' -g '*.ts' -g '*.tsx' -g '!*.test.*' .` và `rg -n 'JSON\.parse\(|importBackup\(|readBackup\(|checkBackup\(' apps packages -g '!*.test.*'`. Cả Cài đặt và Thiết lập về cùng `importBackup`. `parse` ngoài chỉ đổi SyntaxError, đúng. Bên trong `fromFile`, `validKycValue` trả false, `parsed` và `jsonOf` trả undefined cho cả lỗi máy. Nhánh KYC ném BACKUP_INVALID, hai nhánh AI làm trượt luật 13, kể cả `jsonOf` dùng cho cả kết quả nhận và từ chối. Các lần đọc KYC khác trong backup-validation không bắt lỗi này. Đường đọc bản ghi trong kyc và ai-analyses, thiết lập AI, lấy JSON từ câu trả lời và đọc cấu hình trong app-data không phân loại file nhập. Đây là phần kiểm từng ô #2127 để nguyên. Mục OPEN về zod xử lý file sai khuôn rất lớn có chiều phân loại ngược lại.
- Chặn phát hành: có, Low · D như DR6-216. Cần lỗi hiếm ở đúng bước kiểm, ảnh hưởng quyết định giữ hay bỏ bản khôi phục.
- Hướng sửa: Ở ba chỗ đọc JSON trong ô, chỉ chuyển SyntaxError sang kết quả sai định dạng như cũ. Ném lại nguyên đối tượng với lỗi khác. Giữ riêng luật kiểm giá trị sau parse. Thử cả cú pháp sai, lỗi gốc theo từng cột và nhập lại ở hai màn. Ước 8–16 dòng sản phẩm và 30–60 dòng test.

```text
node node_modules/vitest/vitest.mjs run .scratch/gpt-vung/probe/memory.test.ts --config .scratch/gpt-vung/probe/vitest.ts --reporter verbose --silent=false
target 1000002 same error false code BACKUP_INVALID retry OK
& ./.scratch/gpt-vung/probe/run.ps1 nested.spec.ts
```

Vitest 3/3, Playwright 1/1. Hai probe về JSON kiểm rằng lỗi báo sai xuất hiện. Trên Edge, độ dài chuỗi lần lượt 10984384, 4, 1086, 831 và 27. Nhật ký `['save','backup','save']` gồm một lượt lưu lúc mở và hai sự kiện của lần nhập thành công.

### GPR7-V2 — Đổi số bản cũ có thể ghi đè một file khác trong backups

- ID: GPR7-V2
- Mức · trục: Low · D
- Vị trí: `apps/desktop/src-tauri/src/storage.rs:267–274,455,477–483,496–501,517–527,569–576,600–609`.
- Tình trạng: PLAUSIBLE cho app Rust. Đọc `backup_seq`, `next_seq`, `backup_names`, `find_copy`, `as_newest`, `copy_to_backups`, `prune_backups` và `write_atomic_with`. Chạy mô hình Node dùng file thật trên Windows, dữ liệu chữ phân biệt A, B, C. Probe kiểm các đoạn nguồn liên quan và mô phỏng tập tên dưới đây, chưa chạy binary Rust.
- Mô tả: Khi dùng lại bản A cũ, tên đích để nâng số có thể đã thuộc file C. Nếu đổi tên thay được đích, người dùng mất C dù chỉ có ba file và app vẫn có thể báo đã sao lưu A.
- Tái hiện: Dùng thư mục tạm với A và B lần lượt tên `project2c-s00000001-20260915-093000.db` và `project2c-s00000002-20260915-093000.db`. Đặt thêm C có nội dung khác theo một trong hai cách dưới đây. Lấy nội dung A làm dữ liệu cần backup. Chỉ có một tiến trình, không khóa file, không cần đua với tiến trình khác.
  1. Trên ổ không phân biệt hoa thường, đặt C là `PROJECT2C-S00000003-20260915-093000.DB`. Bộ lọc tên phân biệt hoa thường bỏ qua C, nên chọn số 3. Tên chữ thường và C chỉ cùng một đích trên ổ này.
  2. Đặt C là `project2c-s18446744073709551615-20260915-093000.db`. Tên được nhận, số là u64 tối đa. `saturating_add(1)` trả chính số đó. Vì giữ phần ngày giờ của A nên đích trùng C chính xác. Đây còn là bản mới nhất ngay trước thao tác.
- Cùng mẫu: `rg -n 'fs::rename\(|next_seq\(|saturating_add\(1\)|claim_export_name\(' -g '*.rs' .`. Toàn bộ kết quả ở storage.rs. Hai chỗ dùng số kế tiếp trong sản phẩm là nâng số và chép mới, gồm chép dự phòng khi đổi tên thất bại. Đường sau cũng có thể trùng nếu giờ chép trùng. Hai chỗ đổi tên là `as_newest` mới của #2136 và bước cuối của `write_atomic_with`. Ghi file dữ liệu chủ ý thay đích, xuất file có `claim_export_name` riêng. Bước tỉa chừa hai bản mới không bảo vệ được đích đã bị thay. Trước #2136, dùng lại A giữ tên cũ nên không có lần đổi tên này.
- Chặn phát hành: có, Low · D. Cần tên bất thường đã được đặt sẵn ngoài chuỗi do app tự tạo, khác với ACCEPTED về nhiều file bị khóa hoặc chương trình ngoài tạo file trong lúc xuất. Trường hợp u64 tối đa vi phạm ngay luật #2126 không bỏ bản khác khi có tối đa mười bản.
- Hướng sửa: Dùng chung cách chọn tên an toàn cho nâng số và chép mới. Cộng có kiểm tra tràn, báo lỗi trước khi tỉa nếu hết số. Bỏ qua tên đã có theo cách hệ thống file hiểu, kể cả khác hoa thường. Khi ghi backup, dùng thao tác không thay đích đã có. Phân biệt lỗi chọn tên với lỗi bản nguồn bị giữ để vẫn cho chép dự phòng. Thêm test Rust cho cả hai cách trùng, cả hai đường ghi, kiểm đủ nội dung C và tên mới nhất, giữ ca nguồn bị khóa. Ước 20–40 dòng sản phẩm và 40–70 dòng test.

```text
node .scratch/gpt-vung/probe/native.mjs
menu source OK; killed 14
repeat project2c-s00000011-20260915-093000.db project2c-s00000012-20260915-093000.db 10
case project2c-s00000003-20260915-093000.db C now: old A left: 2
max project2c-s18446744073709551615-20260915-093000.db C now: old A left: 2
```

Ở hai dòng cuối, đọc lại đúng đường dẫn C trả chữ của A. `left` đếm các tên khớp mẫu sau đổi. Chỉ phép đổi tên dùng `fs.renameSync` trong mô hình chứng minh được kết quả trên ổ này. Cần test Rust tái hiện trước khi kết luận trên từng nền tảng.

## 5. Kịch bản đã thử

**Vitest.** 603/603 qua 10 file đã chọn. Chạy riêng ba probe trong `memory.test.ts` theo lệnh ở GPR7-V1, cả ba đạt điều kiện kiểm tra.

```text
node node_modules/vitest/vitest.mjs run packages/db/src/database.test.ts packages/db/src/backup.test.ts apps/desktop/src/shell/close-guard.test.ts apps/desktop/src/data/tauri-contract.test.ts apps/desktop/src/routes/backup-file-view.test.ts apps/desktop/src/routes/customers/KycWebSession.test.tsx apps/desktop/src/routes/customers/ai-panel-view.test.ts apps/desktop/src/routes/trash-view.test.ts apps/desktop/src/routes/reports/ledger-view.test.ts apps/desktop/src/routes/reports/report-workbook.test.ts
```

- Guard, hợp đồng Tauri và thay hàm nhận đóng trên cùng trang → đạt.
- File backup, lỗi máy, ràng buộc dữ liệu, đọc byte và ký tự thay thế thật → các test có sẵn đạt.
- KYC web, bảng AI, Thùng rác, bảng Sổ số và workbook → các test có sẵn đạt.
- Thiếu bộ nhớ, statement dùng lại, bind/get/reset/free và lỗi muộn → các test database đã chạy đạt.
- Probe SQLite chặn tăng bộ nhớ WebAssembly, chừa 0/1/2/4/8/16/32/50 khối, ghi khách và lịch trong một giao dịch với 100/5000/24000 chữ Đ và emoji → 18 lần từ chối sạch, 6 thành công ngay. Sau thử lại ca lỗi, mỗi ca lưu một lần, mở lại có một khách, đúng ghi chú lịch, kiểm toàn vẹn không báo lỗi.
- Probe đọc muộn `CAST(zeroblob(9000) AS TEXT)`, ép hết chỗ sau step, gọi get rồi get với tham số, bắt lỗi và tiếp tục thêm team → cả hai lần thêm bị hoàn tác, không lưu. Ghi lại thành công.
- Probe ô KYC dài → xác nhận GPR7-V1, nhập lại cùng nội dung thành công.
- Probe nguồn menu với 14 thay đổi độc lập trong bộ nhớ, gồm điều kiện macOS, nối menu, mục và phím, ID, cửa sổ chính, bỏ thu nhỏ, đóng thay vì hủy, thoát khi thiếu cửa sổ → bắt 14/14 thay đổi. Đây là kiểm cấu trúc mã, không chạy AppKit.
- Mô hình 10 bản, dùng lại số 1 rồi số 2 rồi lặp số 2 và chép 8 nội dung mới → số 11 và 12 còn đúng dữ liệu, có 10 bản.
- Mô hình đích khác hoa thường → C bị thay bằng A, GPR7-V2.
- Mô hình đích ở số tối đa → C bị thay bằng A, GPR7-V2.

**Playwright trên Edge.** Dùng `.scratch/gpt-vung/probe/run.ps1`, cấu hình `pw.ts`, bản chép spec đã chỉnh đường import và fixture mạng. Hai nhóm chọn bằng `-g` đạt 15 và 7 ca. `nested.spec.ts` đạt 1 ca tái hiện lỗi. Các ca dùng `asExe` giả lập lệnh và ghi nhận sự kiện qua IPC.

- RM chưa có khách, nhập ký tự lỗi rồi sửa và lưu → báo lỗi trước, sau đó đúng một khách N4, Chưa gặp, Chưa hẹn, tiêu điểm về tiêu đề, hồ sơ đúng RM.
- Từ trang RM giao khách cho RM khác → trang cũ giữ nguyên, tiêu điểm về nút thêm, tìm được khách cho RM đã chọn.
- RM ở Đã đóng, bấm Hủy rồi mở lại → tiêu điểm về nút thêm.
- Cùng bộ lọc, Escape rồi mở lại → tiêu điểm về nút thêm.
- Lưu bằng Enter ở Đã đóng → bộ lọc giữ nguyên, tiêu điểm về tiêu đề, chuyển Đang mở thấy một khách.
- Kanban tạo N4 rồi chuyển tay sang N2 → đạt.
- Tạo cho RM ngoài phạm vi → có thông báo và liên kết đúng.
- Sửa hồ sơ, kiểm mã và ngày sinh → đạt.
- Mở hộp bằng bảng lệnh từ màn khác và tại chỗ → đạt.
- Đóng khi lưu thường → chờ lưu, hiện Đang lưu.
- Đóng khi Nạp lại → chờ ghi dữ liệu mới.
- Đổi ngôn ngữ, ép `db_open` bị từ chối và kiểu tải là navigate → trang lỗi đóng đúng một lần.
- Đổi ngôn ngữ, giữ `db_open` → trang đang mở dữ liệu đóng đúng một lần.
- Đổi ngôn ngữ hai lần, giữ lưu, bấm đóng → nhả lưu mới có save rồi destroy một lần.
- Thiết lập ở lần tải đầu → hệ thống đóng, ghi nhận closed.
- Cài đặt nhận byte UTF-8 sai và UTF-16 → từ chối, giữ dữ liệu hiện tại.
- Thiết lập tiếng Anh nhận byte UTF-8 sai → từ chối, chưa thể bắt đầu.
- Bật mắt che tên ở kết quả AI bị từ chối → ba vị trí che ngay, bản sao để sửa giữ chữ.
- Che tên khi xóa và khôi phục khách, lịch, hợp đồng → không lộ tên đầy đủ ở các chỗ kiểm tra.
- Cài đặt AI bản web → chỉ Mock, câu cảnh báo đúng.
- Khám phá và phân tích bằng Mock, thay KYC, kiểm xung đột → đạt.
- Báo cáo tháng theo mốc, đổi tab, team, RM, kỳ chưa bắt đầu → đạt.
- Dời lịch từ 22/09 sang 29/09 → mốc cũ tăng một lần Dời, tổng khớp.
- In Năm 2025 và 2026 qua PDF trong bộ nhớ → Hoàng Văn Nam 3 trang, Bình Minh 4 trang mỗi năm.
- Lỗi parse ở JSON ngoài của file tốt → đúng câu lỗi máy.
- Lỗi parse ở bốn cột JSON bên trong rồi chọn lại nguyên file → bốn lần báo sai, lần sau nhập được, GPR7-V1.

**Chuỗi đóng app.** `& ./.scratch/gpt-vung/probe/run.ps1 chain.spec.ts --output .scratch/gpt-vung/probe/check-final --timeout 90000` đạt 8/8. Ở các lượt trước, probe có lúc đọc sessionStorage trước khi đăng ký, mất ngữ cảnh lúc tải lại hoặc hết 6 giây khi còn “Đang mở dữ liệu…”. Đã sửa riêng probe để chờ một đăng ký, đọc lại qua điều hướng và cho tối đa 60 giây chờ sự kiện lưu đầu. Giữ nguyên các kiểm tra thứ tự và số lần hủy.

- Lần mở đầu, lưu lỗi, đóng lặp, Escape, đóng lại rồi Thử lại → một hộp hỏi, bỏ hỏi chưa hủy, sau thử lại save → destroy.
- Cùng tình huống nhưng chọn bỏ thay đổi chưa lưu → một destroy, không ghi.
- Tải lại vào Thiết lập → một destroy.
- Nhập byte sai, đóng khi đang báo từ chối → chỉ destroy.
- Nhập hợp lệ, giữ backup rồi giữ save, đóng lặp ở cả hai khâu → không hủy sớm, backup → save → destroy.
- Nhập hợp lệ, ghi thất bại, đóng lặp rồi Thử lại → một hộp hỏi, backup → save → destroy.
- Cho `db_backup` báo DISK_FULL, đóng sau khi báo lỗi → chỉ destroy sau mốc mở xong, không lưu dữ liệu thay thế.
- Thiết lập lại, chọn mẫu, giữ ghi lúc Bắt đầu rồi đóng lặp → khi giữ chỉ có backup, sau nhả ghi nhận backup → save → destroy qua lần tải lại.

## 6. File trong diff không đọc kỹ

Không có. Đã đọc mọi dòng thay đổi của 50 file trong `git -c safe.directory=* diff 2bcf2737..14cec5e2 -- apps packages e2e` (1.654 dòng thêm, 164 dòng xóa), cùng nơi gọi và nơi được gọi liên quan. Chỉ chạy test chọn lọc. Giới hạn kiểm chứng trực tiếp là Rust, exe, macOS và máy in thật.

## 7. Trạng thái cuối phiên và tự khai

`git -c safe.directory=* status --short` kết thúc với mã 0, không có thay đổi hiển thị. Đã dừng tiến trình máy chủ tự mở.

- Mạng / GitHub / web: chỉ bản web cục bộ `http://localhost:4573/` qua Edge. Chặn yêu cầu ngoài localhost và 127.0.0.1 trong Playwright, thay `window.open`. Không dùng GitHub, tìm web, tải gói, gọi AI thật hay đọc khóa.
- Đọc / ghi ngoài thư mục này: chỉ dùng công cụ đã cài Node, Git, Edge và PowerShell. Không chủ động đọc hay ghi tệp công việc ngoài workspace. Đặt TEMP và TMP của lần chạy Playwright trong probe. Chỉ ghi báo cáo, probe và đầu ra tự sinh của build/test.
- Nguyên văn stdout của `status --short` (rỗng, 0 dòng)

```text
```

VÙNG: CHẶN — 2 vấn đề
