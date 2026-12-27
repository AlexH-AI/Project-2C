XONG — gói C lượt 7, 2026-12-26 20:06:02 +07:00
 
## 1. Phạm vi

GPT · Gói C · lượt 7 · GPR7 · AI và chữ hai ngôn ngữ. Bắt đầu 26/12/2026 17:37:04 +07:00. HEAD detached 406060ee9cb264219a04444530c53a6ef6f37b00, git status --short đầu phiên rỗng. Codex GPT-6, PowerShell, Git, Node v24.20.0. Đã đọc baseline, quy ước repo và hai package, K1–K50. Lấy diff -U0 và log --name-only của 80 đường dẫn từ 5b1328a tới 406060ee. Đối chiếu Phụ lục C được 54 commit, gồm #1149, #1280, #1293, #1315, #1411, #1416, #1491, #1505.

## 2. Phát hiện
Các lệnh Vitest dưới đây chạy từ `code`. Probe và cấu hình nằm ở `out/C/`. Dò cùng mẫu bằng Node trên toàn cây mã nguồn với `node ../out/C/scan.cjs` (bỏ dependency, thư mục sinh và liên kết). Đã tìm tên file và hàm trong known.md trước khi ghi.

### Che tên còn hiện chữ AI trong lý do loại

ID: GPR7-C1  
Mức · trục: Low · S  
Vị trí: apps/desktop/src/routes/customers/KycWebSession.tsx:20–25,98 · KycIntelligence.tsx:609 · KycHistory.tsx:152 (cùng thư mục) · packages/ai/src/validator.ts:348–358  
Tình trạng: CONFIRMED — `node node_modules/vitest/vitest.mjs run --config ../out/C/vitest.config.mjs --configLoader runner --no-cache --silent=false --reporter=verbose flow` → 1 passed.  
Mô tả: Khi chiếu màn hình với Che tên, đoạn trích của validator có thể hiện nguyên tên trong câu AI viết. VA6a (phan-hoi/vo-app.md, #1391) yêu cầu che chữ AI. Ngoại lệ #1416 chỉ dành cho ô copy tay khi copy lỗi.  
Tái hiện: flow.test.ts tạo KH giả Jane Morgan bằng AppData, mở phiên web English với clipboard và trình duyệt giả trả thành công. Tên chỉ có trong hồ sơ và ghi chú thì thông điệp không chứa tên (`name sent false`). Xác nhận thêm dữ kiện Người phụ thuộc “Jane Morgan supports two children”, mở lại phiên → `name in confirmed fact and message true`. Dán câu trả lời hợp lệ về cấu trúc với Next Best Actions “Brief Jane Morgan on the Insurance Act”. E6-5 bắt cả câu. Lần 1 in `retry V6 · Next Best Actions #1: contains "Brief Jane Morgan on the Insurance Act"`. Lặp lại → saved REJECTED. Khi mask true, tên rút còn J. M. nhưng cả reason và history vẫn chứa Jane Morgan, kể cả sau xuất → nhập backup → đổi sang tiếng Việt. Đã chạy qua data và hàm tạo chữ thật, không gọi ChatGPT.  
Cùng mẫu: scan.cjs tìm `issueText(` và `phraseIssues(`. Cả ba nơi gọi issueText (dán lần đầu, lý do trên hồ sơ, hộp lịch sử) đều đưa detail ra thẳng. Phần nội dung ACCEPTED dùng TypedText, lịch hẹn dùng chung Item, trích xuất che quote.  
Chặn phát hành: có theo K48, Low/S. Cần câu AI chứa tên nằm trong phần khớp, nhưng sau đó chỉ mở hồ sơ đã hiện.  
Hướng sửa: cho cả ba nơi cùng đọc trạng thái che, ẩn phần chi tiết có thể chứa chữ AI, giữ mã và vị trí. Không đổi bản lưu, prompt hay yêu cầu sửa. Khoảng 15–25 dòng sản phẩm / 40–60 dòng test (cả bật sau khi đã lưu).

### Xem bản cũ nhưng đầu panel ghi nguồn của bản mới

ID: GPR7-C2  
Mức · trục: Low · C  
Vị trí: apps/desktop/src/routes/customers/KycIntelligence.tsx:498,569–570,661–667 và ai-panel-view.ts:105–119, ai-panel-view.test.ts:298 (cùng thư mục)  
Tình trạng: CONFIRMED — `node node_modules/vitest/vitest.mjs run --config ../out/C/vitest.config.mjs --configLoader runner --no-cache --silent=false --reporter=verbose flow` → `head CURRENT { badge: 'MOCK' } picked STALE { badge: 'CHATGPT_WEB' }`.  
Mô tả: Xem phân tích ChatGPT web cũ trong lịch sử, đầu panel gắn Mock và CURRENT trong khi chip của nội dung ghi ChatGPT web và dải Đang xem ghi STALE. Mockup ai.html 2j, 4i quy định nội dung đã chọn thay bản mới và badge đầu panel chỉ nguồn.  
Tái hiện: tiếp tục flow.test.ts, lưu một câu trả lời web đạt, đổi nghề → STALE, phân tích lại bằng Mock → ACCEPTED, chọn dòng web cũ. Probe lấy badge và nguồn theo đúng hai biểu thức JSX trên kết quả aiPanelView và analysisContent. Test hiện tại ghim CURRENT của bản mới, chưa kiểm cặp nguồn khác nhau.  
Cùng mẫu: scan.cjs tìm `<SourceBadge` và `view.badge`. Lịch sử lấy theo từng hàng và Lịch hẹn lấy bản ACCEPTED mới nhất, chỉ đầu KycIntelligence lấy khác bản đang xem.  
Chặn phát hành: không, Low/C, nhầm nhãn hiển thị, bản lưu đúng.  
Hướng sửa: dùng cùng bản đã chọn cho nguồn và trạng thái của nội dung, giữ riêng cổng, phiên web và điều kiện nút phân tích. Khoảng 8–15 dòng sản phẩm / 20–30 dòng test hai chiều Mock ↔ web.

### Mock giữ số con dù ghi chú nói cả hai đã mất

ID: GPR7-C3  
Mức · trục: Low · C  
Vị trí: packages/ai/src/mock-extraction-en.ts:164–171,288–292 · docs/design/phase-5-ai.md:386  
Tình trạng: CONFIRMED — `node node_modules/vitest/vitest.mjs run --config ../out/C/vitest.config.mjs --configLoader runner --no-cache --silent=false --reporter=verbose notes` với notes.test.ts → 1 passed, dòng `The customer has 2 children. Neither child is alive. [2]`.  
Mô tả: Mock đề xuất 2 khi câu sau xác định không còn con nào sống. Theo §10, con đã mất diễn đạt ngoài mẫu trừ trực tiếp thì bỏ đề xuất Số con. Đây là câu xác định về con, không phải câu đoán hay hỏi lại ở K42.  
Tái hiện: notes.test.ts gọi extractFromNote với Mock. Cùng câu đầu, “Neither survived.” cũng ra [2], “Her son has died.” ra [], “One child has died.” ra [1]. V7 giữ trích dẫn ở câu đầu vì có thật.  
Cùng mẫu: scan.cjs tìm `const DEATH`, `const COUNTED` và `mockExtractionOutputEn(`. Hai bộ luật ở mock-extraction.ts và mock-extraction-en.ts. Nhánh Anh không nhận neither … alive / survived. Nhánh Việt có quy tắc riêng cho mất / qua đời.  
Chặn phát hành: không, Low/C. Mock chỉ đề xuất, RM còn phải xác nhận.  
Hướng sửa: nhận hẹp cách nói không còn sống gắn với con, chỉ bỏ số cũ, không tự suy ra 0. Kiểm thêm đối chứng khi nói về người khác. Khoảng 8–15 dòng sản phẩm / 12–20 dòng test.

### Lời giải thích trước khi phân tích dễ khiến RM hiểu rằng dữ kiện đã được ẩn danh

ID: GPR7-C4  
Mức · trục: Low · C  
Vị trí: apps/desktop/src/i18n/vi.ts:258,666,671 và en.ts:1868,2286,2291 cùng thư mục · apps/desktop/src/routes/customers/KycIntelligence.tsx:286 và apps/desktop/src/routes/SettingsAi.tsx:452,459 · packages/ai/src/schema.ts:371–374,404 · docs/design/phase-5-ai.md:199,358  
Tình trạng: CONFIRMED — `node node_modules/vitest/vitest.mjs run --config ../out/C/vitest.config.mjs --configLoader runner --no-cache --silent=false --reporter=verbose flow` → `name sent false` rồi `name in confirmed fact and message true`, 1 passed.  
Mô tả: Cài đặt ghi tin nhắn ChatGPT web “không có tên, mã KH”, nhưng giá trị dữ kiện chữ đã xác nhận được giữ nguyên, kể cả tên do RM gõ. §6.1 yêu cầu giữ nguyên giá trị, còn câu tại §9.3 về ChatGPT web không giới hạn cam kết vào các trường định danh của hồ sơ.  
Tái hiện: hai lần mở phiên đầu trong flow.test.ts, trước khi dán câu trả lời hay bật Che tên. Lần đầu tên chỉ có trong hồ sơ và ghi chú. Lần sau thêm dữ kiện như C1, thông điệp để copy chứa tên. App không tự lấy trường tên và không tự gửi tới ChatGPT. Probe chỉ kiểm nội dung tạo ra, dùng clipboard giả.  
Cùng mẫu: `node ../out/C/scan.cjs` dò các câu trên, ba khóa aiPanel.help.private, settingsAi.sentAnalysis, settingsAi.sentChatgpt và hàm sentValue, buildAnalysisInput. Cả hai ngôn ngữ đều có ở HelpLine và hai dòng Cài đặt. Câu về trích xuất đã nói rõ gửi nguyên văn. Hướng dẫn docs/user-guide/06-ai.md:38,106,141 lặp lại cách nói trên. docs/design/phan-hoi/vo-app.md:38 nêu rõ tên có thể nằm trong dữ kiện chữ.  
Chặn phát hành: không, Low/C. Sai ở phạm vi lời giải thích. Dữ liệu tạo ra đúng quy tắc lấy giá trị đã xác nhận.  
Hướng sửa: nêu rõ app bỏ trường tên, mã và ghi chú của hồ sơ, vẫn giữ chữ RM nhập trong dữ kiện. Nhắc kiểm tra trước khi phân tích hoặc dán. Đồng bộ hai ngôn ngữ, đặc tả và hướng dẫn, giữ nguyên giá trị. Khoảng 6–12 dòng sản phẩm / 12–20 dòng test đối chứng.

## 3. Kịch bản và kết quả

- Mở phiên web giả → bật Che tên → dán sai V6 hai lần → tên còn trong trích dẫn ở lý do và lịch sử (C1).
- Xuất backup sau REJECTED → nhập lại bằng AppData → chuyển ngôn ngữ hiển thị sang vi → giữ nguyên chi tiết tiếng Anh, lỗi che tên còn (C1).
- Lưu web hợp lệ → đổi nghề → chạy lại Mock → chọn dòng web cũ → bản cũ STALE, bản mới CURRENT, nguồn đầu panel lệch (C2).
- Mock qua extractFromNote, 55 ghi chú Anh/Việt → xác nhận phủ định, từ nối, dòng trường, câu hỏi, cập nhật và cách diễn đạt con đã mất. Có C3.
- Kiểm HEAD và status khi tiếp tục lúc 20:00:46 +07:00 → vẫn đúng SHA và rỗng. Chạy lại nhóm test sau khi tiếp tục vì chưa thu được kết quả lượt trước.
- Vitest 5.0.1 từ code, 20:00:55 → 14/14 file, 2.125/2.125 test đạt. Lệnh dưới đây kiểm prompt, blocklist, lý do và trích dẫn V7, Mock hai thứ tiếng, phiên web, lớp data, panel và chữ giao diện.

```powershell
node node_modules/vitest/vitest.mjs run --config ../out/C/focused.config.mjs --configLoader runner --no-cache packages/ai/src/call-language.test.ts packages/ai/src/blocklists.test.ts packages/ai/src/validator-english.test.ts packages/ai/src/validator-extraction.test.ts packages/ai/src/prompts/prompts.test.ts packages/ai/src/web.test.ts packages/ai/src/mock-extraction-en.test.ts packages/ai/src/mock-extraction.test.ts apps/desktop/src/data/ai-analysis.test.ts apps/desktop/src/routes/customers/ai-panel-view.test.ts apps/desktop/src/i18n/index.test.ts apps/desktop/src/i18n/en.test.ts apps/desktop/src/i18n/language.test.ts apps/desktop/src/i18n/message.test.ts
```

- Bổ sung lúc 20:03:31, kiểm các mẫu cấm, retry sát giới hạn, trường đầu vào và tiền tệ, hủy tác vụ đang chạy, ngôn ngữ khi khởi động → 5/5 file, 605/605 test đạt. Cộng hai nhóm 19 file, 2.730 test của repo.

```powershell
node node_modules/vitest/vitest.mjs run --config ../out/C/focused.config.mjs --configLoader runner --no-cache packages/ai/src/validator-blocklists.test.ts packages/ai/src/run.test.ts packages/ai/src/input.test.ts apps/desktop/src/data/ai-jobs.test.ts apps/desktop/src/i18n/startup.test.ts
```

- Đối chứng lần chạy 20:04:04 với cùng hồ sơ và ghi chú, thêm tên vào giá trị đã xác nhận → thông điệp web giả mới có tên (C4). Kiểm tra tự động trong flow khẳng định lại C1 và C2. Lúc 20:04:07 chạy riêng notes, so kết quả in ra cho C3. Hai probe nằm ngoài số test repo.

## 4. Phần chưa đọc kỹ

Đã rà phần thêm của 62 file có dòng mới trong danh sách 80 file, đối chiếu cặp khóa Anh và Việt. Với file có cả mã cũ, tập trung vào phần thay đổi, nơi gọi và hợp đồng liên quan. Chưa so từng dòng test cũ với từng dòng sản phẩm, chưa kiểm từng câu trong từ điển ở mọi màn hình. Trong 18 file không có dòng thêm, đã xem kỹ `packages/ai/src/text-match.ts` vì ảnh hưởng cách bắt cụm. Các file sau chỉ tra cứu khi lần theo luồng hoặc chưa đọc sâu.

| Thư mục | File chưa đọc kỹ | Lý do |
|---|---|---|
| apps/desktop/src/data | ai-tauri.test.ts | Dùng Mock và cổng web giả, không thử IPC thật. |
| apps/desktop/src/routes | ai-error-view.ts, ai-error-view.test.ts | Chỉ đối chiếu thông điệp, liên kết tới Cài đặt và nơi hiển thị lỗi. |
| apps/desktop/src/routes/appointments | appointment-ai-view.ts, appointment-ai-view.test.ts | Đối chiếu nguồn hiển thị với hồ sơ. Màn này không chọn lịch sử. |
| packages/ai/src | adapter.ts, errors.ts, errors.test.ts, models.ts, models.test.ts, settings.ts, settings.test.ts, prompts/connection.ts | Xem hợp đồng dùng trong lần gọi, không rà riêng toàn bộ cấu hình, danh mục model hay kiểm tra kết nối. |
| packages/ai/src | code-points.ts, extract-json.ts | Tập trung vào cách validator, retry và phiên web xử lý chuỗi, không kiểm lại toàn bộ thuật toán cũ. |
| packages/ai/src | index.ts, raw.d.ts | Xuất lại API và khai báo kiểu. |

## 5. Trục đã xét chưa có phát hiện riêng

- **D** · Kiểm trạng thái REJECTED, ACCEPTED và STALE, xuất rồi nhập backup qua AppData, đọc lại lịch sử và đổi dữ kiện. Các hàng và quan hệ với phiên bản KYC trong chuỗi thử vẫn đúng.
- **G** · So prompt và khung web với G5, chạy test đổi ngôn ngữ lần gọi, đối chiếu mã bằng chứng, mẫu cấm, lý do V6 và trích dẫn V7. C1 xảy ra sau khi validator đã bắt đúng. C3 thuộc luật đề xuất của Mock.
- **E** · Test có dán rỗng, ký tự vô hình, giới hạn lần thử lại, chuyển ngôn ngữ lúc chờ lưu, lỗi lưu, hủy khi tác vụ còn chạy. Không thấy lỗi mới trong các ca đã chạy.
- **A** · Kiểm khóa, biến thay thế, số ít và nhiều, đơn vị tiền, tiếng Anh khi máy lưu tiếng Việt nhưng dữ liệu USD, nhãn khi khởi động. Chưa kiểm bố cục bằng trình duyệt hay dùng trình đọc màn hình.
- **T** · Đối chiếu test với các ca chạy riêng. Phần chưa kiểm nguồn chéo đã ghi cùng C2, không đếm hai lần. Không thử đột biến.
- **P** · Chỉ xét đường xử lý chuỗi và giới hạn đầu vào. Không có cặp số đo hai bản liền nhau, không kết luận về ngưỡng hiệu năng.

## 6. Đếm theo mức và trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 1 | 0 | 3 | 0 | 0 | 0 | 0 | 4 |
| **Tổng** | 0 | 1 | 0 | 3 | 0 | 0 | 0 | 0 | **4** |

## 7. Kết thúc

Hoàn tất 2026-12-26 20:06:02 +07:00. HEAD vẫn ở 406060ee9cb264219a04444530c53a6ef6f37b00. Lệnh git -c safe.directory=* -C code status --short thành công và không trả dòng nào.

Mạng / GitHub / web — Không dùng mạng, GitHub, máy chủ web hay trình duyệt. Dùng Mock và giả lập thao tác copy, mở ChatGPT. Không gọi AI thật.  
Ngoài dr7-gpt — Dùng Node, Git, PowerShell cài sẵn và Git đọc thư mục quản lý worktree ngoài gốc. Get-Command từng trả đường dẫn rg ngoài gốc, không chạy hay mở file đó. Không chủ động ghi ngoài gốc.  
git status --short cuối phiên — "" (đầu ra rỗng, 0 dòng).
