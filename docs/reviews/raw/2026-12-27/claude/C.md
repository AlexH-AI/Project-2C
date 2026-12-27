XONG — gói C lượt 7, 18:52 26/12/2026

## 1. Phiên

- Bên: Claude. Gói: C. Model: Claude Opus 5.6. Công cụ: Claude Code (Read, Grep, Bash, Node 24, Playwright với Edge).
- SHA: `406060ee9cb264219a04444530c53a6ef6f37b00`. `git status --short` đầu phiên: rỗng. Bắt đầu 18:35.

## 2. Phát hiện

```
ID: CLR7-C1
Mức · trục: Nit · C (ghi vì làm sai `docs/testing/nghiem-thu-v1.md`)
Vị trí: docs/testing/nghiem-thu-v1.md:252 (NT-AI-11)
Tình trạng: CONFIRMED (chạy bản web, C/probe/nt.spec.ts, kết quả ở C/probe/NT.log)
Mô tả: dòng nghiệm thu đòi câu "Câu trả lời dài quá 20.000 ký tự — …", còn app viết "20,000". App đúng: số đếm nhóm hàng nghìn bằng dấu phẩy (ADR-0018 §4). Người nghiệm thu so từng chữ sẽ thấy lệch.
Tái hiện: hồ sơ KH có đủ dữ kiện → Phân tích bằng ChatGPT web → dán 20.001 chữ "a" → Kiểm tra và lưu. Thật: "Câu trả lời dài quá 20,000 ký tự — kiểm tra đã copy đúng câu trả lời chưa.", vẫn "Lần thử 1 / 2".
Cùng mẫu: node C/nt2.mjs so 839 đoạn trong ngoặc kép của file nghiệm thu (dòng 86–541) với mọi câu của vi.ts, en.ts; rg '\d{1,3}\.\d{3}' trên file đó. Chỉ dòng 252 sai; các số khác có dấu chấm là chữ người dùng gõ để thử. docs/user-guide/06-ai.md:117 đã viết "20,000". docs/design/mockups/ai.html:958 còn "20.000" (mockup cũ hơn ADR-0018).
Chặn phát hành: không (Nit)
Hướng sửa: đổi "20.000 ký tự" trong câu mong đợi của NT-AI-11 thành "20,000 ký tự"; 1 dòng tài liệu, 0 dòng sản phẩm, 0 test.
```

Không có phát hiện nào khác ở gói này. Các chỗ hở đã gặp lại khi đọc (Mock trích xuất tiếng Việt và tiếng Anh, `call-language.test.ts`, `validator-english.test.ts`) đều đã có trong `known.md`, không thấy hậu quả nặng hơn.

## 3. Kịch bản đã thử

- Từ điển: 1.961 khóa đọc từng cặp Việt / Anh (`C/pairs.txt`, script `C/pairs.mjs`). Câu English thiếu ô của câu Việt: 2 khóa (`date.read`, `appointmentForm.dateRead`, bỏ `{weekday}`). Câu một ô đếm không có dạng số nhiều: 17 khóa, không câu nào sai ngữ pháp.
- Unit test của gói (34 file, 3.052 ca): xanh, 5 giây.
- Chuỗi trên bản web cổng 4273 (`C/probe/chain.spec.ts`, log `C/probe/A.log` … `E.log`). A, B, D, E đóng vai exe với một file dữ liệu giữ qua các lần tải lại, không lỗi console; C là bản web thường, không ghi lỗi console:
  - A. KH VNĐ tạo và phân tích ở tiếng Việt → English → sửa tên, ngày sinh cùng năm (KYC giữ v2, phân tích giữ CURRENT) → đổi giới tính (v3, STALE, nhắc "minor") → về tiếng Việt: đúng.
  - B. English + VNĐ, OpenCode giả: lần 1 "likely", "70%", lần 2 "nhiều khả năng mua AIA" → bị loại, message thử lại tiếng Anh, `currency: "VND"`, chi tiết từng lần đúng; lỗi HTTP 418 rồi về tiếng Việt: đúng.
  - C. Phiên ChatGPT web tiếng Việt, dán dòng khung tiếng Anh: tính là một lần thử (đúng A8 §2.7, phiên tiếng Việt chỉ biết dòng của nó).
  - D. AI trích xuất ở English, ghi chú có dấu nháy cong, NBSP, xuống dòng: giữ đúng ba đề xuất, bỏ bốn (trích dẫn sai, sai kiểu, giới tính); đánh dấu mâu thuẫn "Married" với "Đã kết hôn" → khóa phân tích: đúng.
  - E. Thiết lập lại từ đầu khi AI đang chạy → AI trả lời lúc đang ở thiết lập → Quay về: dòng phân tích lưu đủ.
- Bộ lọc tiếng Anh: 61 dòng của A8 §3.3–§3.6 trùng `ENGLISH_ROWS` từng chữ và kiểu; đọc `\b` và dấu cách bằng một cách viết khác rồi chạy trên 3.113 chuỗi (câu của A8 và mọi câu của `en.ts`): cùng kết quả ở 12.452 / 12.452 lượt (`C/mut/probe.test.ts`, `probe.txt`).
- Thời gian validator, một output 30 phần tử toàn chuỗi xấu nhất: tiếng Việt ≤ 15 ms, tiếng Anh ≤ 98 ms (đo liền nhau, một lần).
- 46 đột biến ở code mới của `packages/ai`, `i18n`, `ai-analysis`, `ai-jobs`, `ai-panel-view` (`C/mut`, mỗi lần chạy các test của vùng đó): 42 làm test đỏ; 4 sống sót, không đổi hành vi thấy được (phần tử `extractionPromptEn` của `mock-adapter.ts`; `provider` thay `model === null`; hai cách gọi `t()` không nơi nào dùng).
- Từ điển: mọi nhãn trong ngoặc kép và đường "Cài đặt → …" của câu English đều có thật; không còn chữ tiếng Việt trong `en.ts` ngoài "VNĐ"; con số trong câu khớp nhau.
- Chuỗi vòng 2 (`C/probe/chain2.spec.ts`, log `F.log` … `I.log`), không lỗi console:
  - F. Phân tích lỗi (hết 2 phút) → mở phiên ChatGPT web của cùng KH → bấm "thử lại" trên viên Lưu ý: bị từ chối, không gọi AI lần nữa; dán câu trả lời → CURRENT: đúng.
  - G. Đổi ngôn ngữ khi lần lưu còn chậm, bấm hai lần, đổi model trong lúc chờ: chờ đủ, model mới còn sau khi tải lại: đúng.
  - H. Kiểm tra kết nối đang chạy → đổi ngôn ngữ bị từ chối, nêu đúng việc; quay lại mục AI vẫn "Đang kiểm tra…"; xong thì đổi được: đúng.
  - I. Che tên, AI trả câu có tên KH ở English: không chỗ nào của trang (chữ, tên truy cập, tiêu đề) lộ tên: đúng.
  - J. Thiết lập lại từ đầu ngay trong trang, tiếng Việt + VNĐ → English + USD + dữ liệu mẫu, rồi ChatGPT web và Phân tích (`C/probe/start.spec.ts`, bản web và vai exe): tin nhắn tiếng Anh, `"currency":"USD"`, `analysis-en@1`, hồ sơ không còn chữ tiếng Việt: đúng.
- NT-AI-11, NT-AI-17 (kèm ba ca Mock của L4), NT-AI-19 chạy trên bản web: đúng, trừ con số ở CLR7-C1.
- Tìm lời gọi `t()` lúc nạp module (parser TypeScript, 160 file của app): chỉ `main.tsx`, có chủ ý.

## 4. File không đọc kỹ

- **Đọc hết:** `blocklists.ts`, `text-match.ts`, `validator.ts`, `web.ts`, `run.ts`, `mock-extraction-en.ts`, `ai-analysis.ts`, `ai-jobs.ts`, `use-ai-job.ts`, `ai-tauri.ts`, `ai-panel-view.ts`, `KycIntelligence.tsx`, `KycExtraction.tsx`, `extraction-view.ts`, `KycWebSession.tsx`, `ai-error-view.ts`, `language.ts`, `message.ts`, `i18n/index.ts`, và các file test của `i18n` (riêng `language.test.ts` chỉ đọc phần cuối). `vi.ts`, `en.ts` đọc dưới dạng cặp câu, không đọc chú thích.
- **Chỉ đọc phần mới (diff):** `schema.ts`, `analysis-steps.ts`, `attempts.ts`, `input.ts`, `mock-adapter.ts`, `mock-extraction.ts`, `prompts/retry.ts`, `SettingsAi.tsx`, `settings-ai-view.ts`, `AppointmentAi.tsx`, `KycHistory.tsx`.
- **Chữ prompt** (`analysis.ts`, `discovery.ts`, `extraction.ts`): không tự so từng chữ; dựa vào `prompts.test.ts` (so nguyên văn với hai tài liệu G5), đã chạy, xanh. Trong code chỉ đọc một phần của `analysis.ts`.
- **Không mở, vì không có dòng mới:** `adapter.ts`, `code-points.ts`, `errors.ts`, `extract-json.ts`, `index.ts` và `models.ts` của `packages/ai`, `prompts/connection.ts`, `raw.d.ts`, `settings.ts`, `appointment-ai-view.ts`.
- **Test:** đọc `mock-extraction-en.test.ts` (gần hết) và phần mới của `ai-analysis`, `ai-jobs`, `input`, `schema`, `run`, `prompts`, một phần của `web`. Các file test còn lại của gói chỉ chạy và thử bằng đột biến, không đọc từng ca.
- Ngoài gói, đọc để kiểm hợp đồng: `packages/db/src/ai-analyses.ts`, `kyc-fact.ts`, `persist-queue.ts`, `settings-language-view.ts`, `SettingsLanguage.tsx`.

## 5. Trục đã xét mà không thấy gì

- **D:** chuỗi A, D, E, F, G; dòng phân tích lưu đúng phiên bản KYC, ngôn ngữ, tiền tệ; không mất lần lưu khi đổi ngôn ngữ.
- **S:** đọc ranh giới Rust phía webview (`ai-tauri.ts`), câu lỗi, tin nhắn web, chữ AI trả về (hiện dạng chữ, không thành HTML). Phần Rust thuộc gói B, không xét.
- **G:** bộ lọc so với spec (mục 3), V7, thử lại, bị loại, che tên. Không gọi AI thật, nên không có kết quả mới về câu của model thật.
- **C:** mọi thuật ngữ của `CONTEXT.md` đọc cạnh `en.ts`; panel, trích xuất, phiên web, Cài đặt → AI chạy trên bản web. Chưa so hình với mockup.
- **E:** trống, quá dài, ký tự lạ, hai thao tác chồng nhau, lỗi giữa chừng. Không thử nửa đêm và cuối tháng ở gói này.
- **P:** chỉ đo validator. Không đo trên exe.
- **A:** nhãn và thông báo của trình đọc màn hình ở panel đọc trong code; không chạy trình đọc màn hình thật.
- **T:** 46 đột biến (mục 3).
- Mọi thứ chạy trên Edge với bản web hay vai exe của e2e; chưa chạy trên exe thật hay macOS.

## 6. Đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---|---|---|---|---|---|---|---|
| Critical, High, Medium, Low | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Nit | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

## 7. Cuối phiên

- `git rev-parse HEAD`: `406060ee9cb264219a04444530c53a6ef6f37b00`. `git status --short`: rỗng. Không patch file nào trong repo. Máy chủ cổng 4273 đã tắt; `apps/desktop/dist` (git bỏ qua) là bản build của lần chạy này.
- Một lần lỡ gọi `python` khi sửa probe: lệnh đứng chờ, đã dừng, không tạo hay sửa gì.
- Xong 18:52 26/12/2026.
