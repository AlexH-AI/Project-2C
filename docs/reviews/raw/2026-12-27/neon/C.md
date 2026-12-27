XONG — gói C lượt 7, 2026-12-26 22:58:00 +07:00

## 1. Thông tin phiên

- **Bên:** Neon (`ID`: `NER7`)
- **Gói:** C — AI và chữ hai ngôn ngữ (`files-C.txt`: 80 file — 41 file sản phẩm, 39 file test)
- **Repo & SHA:** `C:\workspace\dr7-neon\code`, detached HEAD ở `406060ee9cb264219a04444530c53a6ef6f37b00` (`406060ee`), không có remote
- **`git status --short` đầu phiên:** *(rỗng — 0 dòng)*
- **Giờ bắt đầu:** `2026-12-26 18:36:52 +07:00`
- **Công cụ & model:** Antigravity, Gemini Neon (High)

---

## 2. Phát hiện (nặng trước)

```
ID: NER7-C1
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/SettingsAi.tsx:271 (cùng :232 và :277 trong KeyCard)
Tình trạng: CONFIRMED (đã chạy `node C:\workspace\dr7-neon\neon\C\probe-s3.mjs` trên bản web dựng từ `e2e/serve.mjs` cổng 4473 với Tauri IPC giả lập trên Edge headless; kết quả: `PASS | S3.1 KeyCard fieldError after typing valid key: stuckAfterTyping=true, ariaInvalid=true`, `PASS | S3.3 KeyCard fieldError after Delete key: stuckAfterDelete=true`)
Mô tả: Ở Cài đặt → AI (bản máy tính), sau khi bấm Lưu key lúc ô trống hoặc key sai (như có dấu cách / ngoài ASCII) làm hiện lỗi đỏ dưới ô Key, lỗi đó và `aria-invalid="true"` không mất đi khi người dùng gõ hoặc dán key hợp lệ mới; lỗi chỉ mất khi bấm Lưu key lần nữa. Kể cả khi người dùng mở hộp Xóa key… và xóa key đang có, lỗi cũ của ô nhập vẫn còn nguyên dưới ô Key.
Tái hiện:
1. Mở Cài đặt → AI ở chế độ desktop (có `KeyCard`).
2. Để trống ô Key / Key mới, bấm Lưu key → dưới ô hiện lỗi đỏ `Chưa nhập key.` / `Enter a key.`.
3. Gõ hoặc dán một key hợp lệ (`sk-valid-test-key-123`) vào ô → dòng lỗi `Chưa nhập key.` / `Enter a key.` vẫn hiển thị và `<input>` vẫn giữ `aria-invalid="true"` (`probe-s3.mjs` S3.1: `stuckAfterTyping=true, ariaInvalid=true`).
4. Sau khi lưu key hợp lệ, gõ `bad key with space` vào ô Key mới → bấm Lưu key → hiện lỗi `NOT_ASCII` → bấm Xóa key… → xác nhận Xóa key → key đã bị xóa nhưng dòng lỗi đỏ của ô nhập vẫn còn nguyên (`probe-s3.mjs` S3.3: `stuckAfterDelete=true`), vì `deleteKey()` ở `:232` chỉ gọi `setOutcome(undefined)` mà không gọi `setFieldError(undefined)`.
Cùng mẫu: Đã quét toàn bộ thuộc tính `error={` trong `apps/desktop/src/**/*.tsx` (bỏ `*.test.tsx`, tổng 32 chỗ trên 17 file) bằng lệnh PowerShell `Get-ChildItem ... | Select-String -Pattern 'error=\{'`:
- Trong gói C: `KycWebSession.tsx:160-163` đã xóa `web.refused` ngay trong `onChange`; `SettingsAi.tsx:271` là chỗ duy nhất trong gói C để sót.
- Ngoài gói C: các form khác (`CustomerDialogs.tsx`, `KycDialogs.tsx` ô ghi chú và ngày, `PersonDialogs.tsx`, `TeamDialogs.tsx`, `AppointmentDialog.tsx`, `EditOutcomeDialog.tsx`, `OutcomeDialog.tsx`, `RescheduleFields.tsx`, `PolicyDialogs.tsx`, `MetFields.tsx`) đều xóa lỗi khi sửa hoặc tính lỗi trực tiếp từ giá trị hiện tại; chỉ còn `KycDialogs.tsx:390` (`FactValue` hộp 7a) cùng lỗi nhưng đã được ghi sẵn trong `known.md:158` (`NER6-D3, phần còn lại`, Low / C).
Chặn phát hành: không, vì mức Low · trục C (chỉ sai hiển thị phản hồi khi sửa ô, không mất dữ liệu hay chặn thao tác lưu; lần bấm Lưu key kế tiếp vẫn lưu đúng).
Hướng sửa: Ở `SettingsAi.tsx:271`, thay `onChange={setText}` bằng callback gọi `setText(next); setFieldError(undefined);` (và xóa `setFieldError(undefined)` trong `deleteKey()` ở `:232`, có thể thêm khi xóa luôn `outcome` ở `onChange` nếu muốn đồng bộ). Ước ~4 dòng sản phẩm, ~15 dòng test e2e (1 ca ở `e2e/settings-ai.spec.ts` kiểm lỗi biến mất khi gõ lại và sau khi Xóa key).
```

*(Ghi chú lọc `known.md` và Nit: Các điểm khác kiểm tra thấy trong vùng gói C đều đã có trong `known.md` — như `mock-extraction-en.ts:260` / `:269` / `:290`, `blocklists.ts` 5 câu nghiệp vụ mục ACCEPTED 25/12, `call-language.test.ts:102`, `validator-english.test.ts:211`, `KycIntelligence.tsx:319` `RetryAlert`, `KycWebSession.tsx:135` ô copy tay khi bật che tên, `vi.ts:1793` / `en.ts:2202` câu chỉ bản `.db` — hoặc chỉ là Nit nhỏ không vi phạm `docs/testing/nghiem-thu-v1.md`, như `en.ts:35` `scope.rmCount` dùng `'{rm} RM'` thay vì số nhiều, nên không ghi làm phát hiện.)*

---

## 3. Kịch bản đã thử

- **Unit tests toàn bộ gói C (`node node_modules/vitest/vitest.mjs run ...` trên 34 file test thuộc `packages/ai/src`, `apps/desktop/src/i18n`, `apps/desktop/src/data/ai-*.test.ts`, `apps/desktop/src/routes/**/*ai*.test.ts`, `extraction-view.test.ts`):** Đạt 34/34 file, 3.052/3.052 test xanh (6,35s).
- **Kiểm toán từ điển `vi.ts` / `en.ts` (`C:\workspace\dr7-neon\neon\C\audit-i18n.mjs`):** Đạt — 1.961/1.961 khóa khớp 1–1; 0 ký tự tiếng Việt lọt sang `en.ts` (ngoài chữ `VNĐ` có chủ đích); 0 chuỗi `"RE"`/`"RF"` lọt; khớp slot và plural (`date.read` và `appointmentForm.dateRead` bỏ `{weekday}` đúng thiết kế vì `formatDateRead` tự kèm thứ trong tiếng Anh).
- **Kiểm toán khớp slot `t()` / `tIn()` trên toàn `apps/desktop/src` (`C:\workspace\dr7-neon\neon\C\audit-slots.mjs`):** Đạt — quét 160 file nguồn, 0 lỗi thiếu/dư slot (10 vị trí truyền slot trễ đều xác nhận đi qua `withNode` / `boldSlot` / `OnSave`).
- **Kiểm toán biên regex `ENGLISH_ROWS` và `COUNT_SLOTS` (`C:\workspace\dr7-neon\neon\C\audit-deep.mjs`):** Đạt — cả 23 hàng regex trong `blocklists.ts` đều đóng biên đúng (`E3-3` có `\b` ngay sau negative lookbehind `(?<!\bat )`), mọi khóa đếm không chia số nhiều đều dùng đúng ngữ cảnh.
- **Đối chiếu bảng thuật ngữ `CONTEXT.md` với `en.ts` (`C:\workspace\dr7-neon\neon\C\audit-glossary.mjs`):** Đạt — 240/240 dòng thuật ngữ khớp với khóa bản tiếng Anh.
- **Thử Mock trích xuất và validator trên toàn bộ dữ liệu giả lập VNĐ & USD + ca biên (`C:\workspace\dr7-neon\neon\C\probe-guardrails.mjs`):** Đạt — trích xuất toàn bộ 2.892 ghi chú VNĐ và 2.892 ghi chú USD (1.372 ghi chú ra đề xuất mỗi bộ, 0 lần rớt V7); kiểm lại toàn bộ 63 bản phân tích AI VNĐ và 63 bản USD (0 lỗi validator); thử 30 câu tiếng Anh khó cho `mock-extraction-en.ts` và 32 ca V1–V6 (NUL, ký tự ẩn zero-width/bidi, NFKC, dấu phụ lạc, `E5-3`, `E6-5`, `E4-1b`, `personalityNotes`) đều phản ứng đúng spec.
- **Thử chống tự dán chéo ngôn ngữ `web.ts`, cấu hình `settings.ts` hỏng / prototype pollution, và vòng khép kín `recordAiAnalysis` → `exportBackup` → `importBackup` với `\u0000` và lone surrogate `\uD800` (`C:\workspace\dr7-neon\neon\C\probe-guardrails-2.mjs`):** Đạt — `storedRawOutput` thay `[\0\p{Cs}]` thành chuỗi rỗng trước khi lưu, backup/khôi phục cả bản ACCEPTED lẫn REJECTED qua trọn vẹn; `readAiSettings` không bị prototype pollution và rơi về mặc định an toàn.
- **Kịch bản E2E sống 1 — USD + giao diện English (`C:\workspace\dr7-neon\neon\C\probe-web.mjs`, cổng 4473, Edge headless, chặn mọi mạng ngoài `localhost` và thay `window.open`):** Đạt 21/21 bước (`S1.1`–`S1.20` + `S1.17b`): Settings→Language khóa Tiếng Việt, 0 chữ Việt lọt ở Settings→AI & KycIntelligence & hộp báo cáo REJECTED & AppointmentAi; trạng thái `KYC_INSUFFICIENT`; trích xuất AI tiếng Anh + xác nhận + chạy lại ẩn đề xuất trùng; Mock `discovery-en@1` → thêm trường cốt lõi thành `STALE` kèm nhắc lớn → phân tích lại thành `analysis-en@1`; xem lịch sử & quay lại bản mới nhất; phiên ChatGPT web `web-en@1` gửi `currency:USD`, không có tên KH, khóa nút AI; từ chối `OWN_MESSAGE` (tin EN, dòng khung VI, tin sửa lỗi lượt 2), `TOO_LONG` (>20.000 ký tự), chặn nút khi dán ký tự trắng + ký tự ẩn; hộp chi tiết REJECTED đủ lượt 1 & 2, không lộ `rawOutput` hay token; lưu JSON hợp lệ gắn huy hiệu `ChatGPT web` & `analysis-en@1+web-en@1`; bật `Hide names` che văn bản AI; `AppointmentAi` hiện đúng NBA + chiến lược khai thác; không tràn ngang ở 1100×700; 0 `pageerror`.
- **Kịch bản E2E sống 2 — VNĐ chéo ngôn ngữ VI ↔ EN (`C:\workspace\dr7-neon\neon\C\probe-s2-s3.mjs`, cổng 4473, Edge headless):** Đạt 8/8 bước (`S2.0a`, `S2.0b`, `S2.1`–`S2.5`): đổi VI → EN trên VNĐ nạp lại sang English và lưu `p2c.language=en`; mở KH `Vũ Kim Nam` có bản seed tiếng Việt `analysis@7` trên UI English → bấm mã `F1` nhảy đúng dữ kiện (`aria-current="true"`); bấm phân tích lại ra bản `-en@1` `CURRENT` trong khi bản `analysis@7` cũ lùi vào lịch sử; phiên ChatGPT web gửi wrapper English kèm `"currency":"VND"`; đổi EN → VI quay về Tiếng Việt và lưu `p2c.language=vi`; 0 `pageerror`.
- **Kịch bản E2E sống 3 — Giả lập desktop Tauri cho `Settings → AI` (`C:\workspace\dr7-neon\neon\C\probe-s3.mjs`, cổng 4473, Edge headless):** Xác nhận lỗi `NER7-C1` (`S3.1`: `stuckAfterTyping=true, ariaInvalid=true`; `S3.3`: `stuckAfterDelete=true`); xác nhận lưu key hợp lệ (`S3.2`), chuyển sang OpenCode và `Check connection` giả lập trả `OK` (`S3.4`), 0 `pageerror` (`S3.5`).

---

## 4. File trong danh sách (`files-C.txt`) không đọc kỹ từng dòng và vì sao

Tổng cộng 41/41 file sản phẩm và 9 file test trọng điểm đã được đọc (toàn file hoặc toàn bộ diff từ `5b1328a` + vùng gọi liên quan). Các file còn lại không đọc thủ công từng dòng gồm:

- **2 file từ điển sản phẩm lớn:** `apps/desktop/src/i18n/en.ts` (2.546 dòng) và `apps/desktop/src/i18n/vi.ts` (2.332 dòng) — đã đọc trực tiếp các cụm AI, KYC, Cài đặt AI/Ngôn ngữ, Lịch hẹn, đồng thời rà toàn bộ 1.961 khóa bằng 4 script kiểm toán tự động (`audit-i18n.mjs`, `audit-slots.mjs`, `audit-deep.mjs`, `audit-glossary.mjs`) thay vì đọc mắt toàn bộ 4.878 dòng chuỗi tĩnh.
- **1 file sản phẩm dài chủ yếu code cũ:** `packages/ai/src/mock-extraction.ts` (1.032 dòng, chỉ 109 dòng mới) — đã đọc hết toàn bộ `git diff 5b1328a..406060ee` và toàn bộ vùng xử lý câu/mất/phủ định (dòng 350–720), kết hợp chạy probe thực tế trên 2.892 ghi chú VNĐ.
- **30 file test không đọc hết từng dòng** (đã chạy toàn bộ bằng Vitest: 3.052/3.052 xanh; chỉ đọc có chọn lọc các file test cốt lõi về ngôn ngữ, guardrail tiếng Anh và luồng phân tích):
  - Test có diff mới nhưng đã phủ bằng chạy Vitest + đọc kỹ mã sản phẩm tương ứng: `packages/ai/src/blocklists.test.ts`, `packages/ai/src/mock-extraction-en.test.ts`, `packages/ai/src/mock-extraction.test.ts`, `packages/ai/src/mock-adapter.test.ts`, `packages/ai/src/web.test.ts`, `packages/ai/src/validator-extraction.test.ts`, `packages/ai/src/input.test.ts`, `packages/ai/src/validator-blocklists.test.ts`, `packages/ai/src/prompts/prompts.test.ts`, `packages/ai/src/schema.test.ts`, `packages/ai/src/validator.test.ts`, `packages/ai/src/run.test.ts`, `packages/ai/src/test-support.ts`, `packages/ai/src/extract-json.test.ts`, `packages/ai/src/code-points.test.ts`, `packages/ai/src/validator-union.test.ts`, `apps/desktop/src/data/ai-analysis.test.ts` (đọc một phần), `apps/desktop/src/data/ai-jobs.test.ts`, `apps/desktop/src/routes/customers/ai-panel-view.test.ts`, `apps/desktop/src/routes/customers/extraction-view.test.ts`, `apps/desktop/src/routes/settings-ai-view.test.ts`.
  - Test không có dòng mới từ lượt 6 (`new = 0`): `apps/desktop/src/data/ai-tauri.test.ts`, `apps/desktop/src/routes/ai-error-view.test.ts`, `apps/desktop/src/routes/appointments/appointment-ai-view.test.ts`, `packages/ai/src/errors.test.ts`, `packages/ai/src/models.test.ts`, `packages/ai/src/settings.test.ts` (và các file định nghĩa/export nhỏ không đổi `packages/ai/src/index.ts`, `packages/ai/src/raw.d.ts`).

---

## 5. Trục đã xét mà không thấy lỗi mới và đã chạy gì

- **D (Dữ liệu — lưu, backup, khôi phục, đổi ngôn ngữ):** Không thấy lỗi mới. Đã đọc `ai-analysis.ts`, `ai-jobs.ts`, `packages/db/src/ai-analyses.ts`, `language.ts`, `settings.ts`; đã chạy `probe-guardrails-2.mjs` kiểm vòng `recordAiAnalysis` → `exportBackup` → `importBackup` với `\u0000` và lone surrogate `\uD800` cho cả bản ACCEPTED và REJECTED, và kiểm chuyển đổi VI ↔ EN giữ nguyên dữ liệu lịch sử phân tích ở `probe-s2-s3.mjs`.
- **S (An toàn ở ranh giới — AI output, PII, key, Tauri IPC):** Không thấy lỗi mới. Đã đọc `ai-tauri.ts`, `SettingsAi.tsx`, `KycWebSession.tsx`, `KycIntelligence.tsx`, `input.ts`, `web.ts`, `extract-json.ts`, `settings.ts`; đã kiểm xác nhận bản tin ChatGPT web không chứa tên KH (`S1.10`), hộp báo cáo REJECTED không hiển thị `rawOutput` hay số token (`S1.16`), `Hide names` che nội dung AI (`S1.17b`), `readAiSettings` an toàn trước JSON lỗi / prototype pollution (`probe-guardrails-2.mjs`), và `tauriOpenCode` không nhận/trả key dạng chữ rõ.
- **G (Guardrail AI — V1–V7 tiếng Việt & tiếng Anh):** Không thấy lỗi mới ngoài các ca đã có trong `known.md`. Đã đọc từng dòng `blocklists.ts`, `validator.ts`, `schema.ts`, `text-match.ts`, `mock-extraction-en.ts`, `run.ts`, `attempts.ts`, `prompts/*.ts`; đã chạy 3.052 test Vitest, `audit-deep.mjs` trên 23 hàng `ENGLISH_ROWS`, và `probe-guardrails.mjs` trên 5.784 ghi chú seed, 126 bản phân tích seed, 30 câu trích xuất EN khó và 32 ca lách V1–V6 (NFKC, zero-width/bidi, NUL, dấu phụ).
- **E (Ca biên — rỗng, rất lớn, ký tự ẩn, chồng thao tác, chéo ngôn ngữ):** Không thấy lỗi mới ngoài `known.md`. Đã kiểm `ai-jobs.ts`, `use-ai-job.ts`, `KycIntelligence.tsx`, `KycExtraction.tsx`, `web.ts`; đã chạy `probe-web.mjs` kiểm dán >20.000 ký tự (`TOO_LONG`), dán ký tự trắng + ký tự ẩn, tự dán tin chéo ngôn ngữ (`OWN_MESSAGE`), khóa đồng thời các nút AI khi phiên ChatGPT web mở, và kiểm F-code trên bản tiếng Việt khi xem ở UI tiếng Anh (`probe-s2-s3.mjs`).
- **P (Hiệu năng):** Không thấy vấn đề mới trong vùng AI/i18n. Bộ 3.052 unit test chạy hết trong 6,35s; dựng web `build:web` hoàn tất trong ~0,5s; kiểm toán 5.784 ghi chú qua Mock trích xuất và 126 bản phân tích qua validator chạy tức thời trong `probe-guardrails.mjs`. (Không so mốc tuyệt đối vì máy chạy nhiều phiên.)
- **A (Trợ năng và ngôn ngữ):** Không thấy lỗi mới ngoài phần `aria-invalid` đi kèm `NER7-C1` và các mục đã biết trong `known.md`. Đã kiểm `audit-i18n.mjs`, `audit-slots.mjs`, `audit-glossary.mjs`, kiểm không rò tiếng Việt trong toàn bộ luồng USD/English và không tràn ngang ở 1100×700 (`probe-web.mjs` S1.1, S1.2, S1.6, S1.16, S1.18, S1.19), kiểm `aria-disabled` giữ tiêu điểm và `aria-live="polite"` trong `KycIntelligence.tsx` và `KycExtraction.tsx`.
- **T (Test xanh khi code sai):** Không thấy lỗ hổng mới ngoài các mục đã có trong `known.md` (`call-language.test.ts:102`, `validator-english.test.ts:211`, `mock-extraction.ts` / `mock-extraction-en.ts` test gaps, `settings-language.spec.ts:123`).

---

## 6. Bảng đếm mức × trục

| Mức | D | S | G | C | E | P | A | T | Tổng |
| --- | - | - | - | - | - | - | - | - | ---- |
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| **Tổng** | **0** | **0** | **0** | **1** | **0** | **0** | **0** | **0** | **1** |

---

## 7. Kết phiên & Tự khai

- **Giờ xong:** `2026-12-26 22:58:00 +07:00`
- **Mạng / GitHub / web đã dùng gì:** Không dùng mạng, không mở GitHub, không gọi AI thật hay `pnpm eval:ai`, không cài gói. Các probe trình duyệt (`probe-web.mjs`, `probe-s2-s3.mjs`, `probe-s3.mjs`) chạy nội bộ trên `http://localhost:4473`, chặn toàn bộ request ngoài `localhost`/`127.0.0.1`/`data:`/`blob:` và thay `window.open`.
- **Đọc hay ghi gì ngoài `dr7-neon`:** Chỉ đọc bên trong `C:\workspace\dr7-neon\` (cùng runtime Node và trình duyệt Microsoft Edge để chạy probe Playwright); chỉ ghi vào `C:\workspace\dr7-neon\neon\C.md` và thư mục `C:\workspace\dr7-neon\neon\C\`. Không đọc, liệt kê hay ghi bất kỳ file nào ngoài `C:\workspace\dr7-neon\`.
- **Nguyên văn `git status --short` cuối phiên:**

```text
```
*(trống — không có dòng output nào)*
