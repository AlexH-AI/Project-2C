XONG — neon gói C lượt 6, 2026-12-01 02:32 +07:00

# Deep Review Phase 1–6 — Lượt 6 (chạy lại) — Gói C (AI)

## 1. Thông tin phiên

- **Bên:** `neon` (độc lập, ký hiệu phát hiện `NER6`)
- **Model:** Antigravity / Gemini 4 Neon (High)
- **Gói:** C (AI) — 65 file trong `C:\workspace\neon-r6\common\files-C.txt` (40 file sản phẩm, 25 file test) và các file nối liên quan
- **SHA `code\`:** `5b1328ae236aa62981dbf43066ff544a9e832c8c` (`5b1328a`), `detached HEAD`, `git status --short` sạch trước và sau phiên
- **Thời gian:** bắt đầu `2026-12-01 02:05 +07:00`, hoàn thành `2026-12-01 02:32 +07:00`
- **Môi trường đo:** Windows, Node `v24.20.0`, Vitest `5.0.1`, Playwright + Microsoft Edge headless trên bản build web `apps/desktop/dist` (phục vụ nội bộ qua `127.0.0.1`, chặn toàn bộ mạng ngoài và stub `window.open` ngay từ lần mở đầu). Không có `.exe` ở lần chạy lại này. Không gọi AI thật, không đọc Credential Manager, không mở `chatgpt.com`.
- **Ghi chú phạm vi Neon:** Không lập bảng R1/R2 (mọi dòng trong `common\known.md` là ĐÃ BIẾT; chỉ lập phát hiện mới có `Liên quan: DR6-xx / T-xxx` nếu bản vá còn hở, thiếu test hoặc hồi quy).

---

## 2. Phạm vi đã đọc

### 2.1. Diff sau lượt 5 (`37a80b6..5b1328a`) liên quan gói C (10 file)

- Đã đọc đầy đủ diff của cả 10 file đổi liên quan gói C:
  - `.dependency-cruiser.cjs`
  - `apps/desktop/src/routes/customers/KycHistory.tsx`
  - `apps/desktop/src/routes/customers/KycIntelligence.tsx`
  - `apps/desktop/src/routes/customers/KycWebSession.tsx`
  - `docs/design/phase-5-ai.md`
  - `packages/ai/CLAUDE.md`
  - `packages/ai/src/mock-extraction.ts`
  - `packages/ai/src/mock-extraction.test.ts`
  - `packages/ai/src/web.ts`
  - `packages/ai/src/web.test.ts`

### 2.2. Toàn bộ 65 file trong `common\files-C.txt`

- **40/40 file sản phẩm đã đọc đầy đủ (100%):**
  - `packages/ai/src/`: `adapter.ts`, `analysis-steps.ts`, `attempts.ts`, `blocklists.ts`, `code-points.ts`, `errors.ts`, `extract-json.ts`, `index.ts`, `input.ts`, `mock-adapter.ts`, `mock-extraction.ts`, `models.ts`, `raw.d.ts`, `run.ts`, `schema.ts`, `settings.ts`, `text-match.ts`, `validator.ts`, `web.ts`, `prompts/{analysis,connection,discovery,extraction,retry}.ts`.
  - `apps/desktop/src/`: `data/{ai-analysis,ai-jobs,ai-tauri}.ts`, `routes/{SettingsAi.tsx,ai-error-view.ts,settings-ai-view.ts}`, `routes/appointments/{AppointmentAi.tsx,appointment-ai-view.ts}`, `routes/customers/{KycExtraction.tsx,KycHistory.tsx,KycIntelligence.tsx,KycWebSession.tsx,ai-panel-view.ts,extraction-view.ts,use-ai-job.ts}`.
- **25/25 file test đã chạy trọn bộ qua Vitest (`1.849/1.849` test pass):**
  - Đọc trọn vẹn 19 file: `test-support.ts`, `web.test.ts`, `errors.test.ts`, `code-points.test.ts`, `extract-json.test.ts`, `input.test.ts`, `models.test.ts`, `settings.test.ts`, `mock-adapter.test.ts`, `prompts.test.ts`, `blocklists.test.ts`, `validator.test.ts`, `validator-extraction.test.ts`, `validator-union.test.ts`, `ai-jobs.test.ts`, `ai-tauri.test.ts`, `ai-error-view.test.ts`, `settings-ai-view.test.ts`, `appointment-ai-view.test.ts`, `extraction-view.test.ts`.
  - Đọc phần chính / rà mẫu 6 file test rất lớn (>500 dòng, đồng thời chạy trọn vẹn qua Vitest và đối chiếu bằng grep + probe):
    - `packages/ai/src/mock-extraction.test.ts` (đọc đoạn `:900-1189` phần thêm sau lượt 5 + grep các ca `nên`, liên từ, `otherDeaths`; không đọc hết 900 dòng đầu vì là bảng dữ liệu lặp lại các mẫu đã biết).
    - `apps/desktop/src/data/ai-analysis.test.ts` (đọc `:1-400`, `:800-1100`; phần giữa là các biến thể retry/cancel cùng khung).
    - `packages/ai/src/schema.test.ts`, `packages/ai/src/validator-blocklists.test.ts`, `packages/ai/src/run.test.ts`, `apps/desktop/src/routes/customers/ai-panel-view.test.ts` (đọc `:1-300` từng file để nắm cấu trúc kiểm tra, phần còn lại là bảng dữ liệu tương tự và đã chạy qua Vitest).

### 2.3. Tài liệu & file nối đã đọc

- `common\prompt-neon.md`, `common\known.md`, `common\fixes.md` (trọng tâm T-365 #1047/#1066, T-367 #1049/#1070, T-368 #1050/#1072, T-375 #1080/#1086), `common\baseline.md`.
- `CLAUDE.md`, `packages/ai/CLAUDE.md`, `docs/design/phase-5-ai.md`, `docs/design/phase-5-prompts.md` (§8.5–§14), `docs/golden/ai-eval.md`, `docs/reviews/2026-11-05-deep-review-phase-1-6-luot-5-tong-hop.md` (§3–§8.2).
- File nối: `.dependency-cruiser.cjs`, `packages/domain/src/text.ts`, `packages/db/src/ai-analyses.ts`, `apps/desktop/src/routes/classes.ts`, `apps/desktop/src/routes/customers/CustomerProfile.tsx`, `apps/desktop/src/routes/customers/CustomerKyc.tsx`, `apps/desktop/src/i18n/vi.ts` (các khóa AI), `e2e/customer-ai.spec.ts`, `e2e/customer-ai-web.spec.ts`, `e2e/settings-ai.spec.ts`, `e2e/long-names.spec.ts`, `e2e/support.ts`, `e2e/fixtures.ts`, `e2e/serve.mjs`, `playwright.config.ts`.

---

## 3. Kịch bản đã thử

| # | Kịch bản | Kết quả | ID |
|---|---|---|---|
| 1 | Chạy trọn bộ 25 file test gói C bằng Vitest (`packages/ai` + 9 file test AI của `apps/desktop`) | 25/25 file, 1.849/1.849 test pass (`3,46 s`) | — |
| 2 | Chạy `mockExtractionOutput` trên toàn bộ 2.292 ghi chú RE phân biệt trong `common\load\load-2026-10-12-seed6.p2cbackup` | 1.220 đề xuất trong `38,39 ms` trên Node v24.20.0 (không lỗi, không treo, không phát sinh đề xuất sai trên bộ load) | — |
| 3 | Thử 90+ câu tiếng Việt biên trên `mockExtractionOutput` (liên từ đầu câu `Nên`/`Vì`/`Nhưng`/`Và`, cụm trẻ mất `Em bé`/`Cậu bé`/`Cô bé`/`Cháu bé`/`Thằng bé`/`Đứa bé`) | Phát hiện `"Nên ..."` đầu câu mới sau câu mang KH đề xuất sai (thậm chí ghi đè dữ kiện thật) và `"Em bé / Cậu bé / Cô bé / Cháu bé đã mất"` bị bỏ sót trong `otherDeaths` | `NER6-C4`, `NER6-C5` |
| 4 | Thử biên V1–V7, `extractJson`, `isBlankWebAnswer`, `checkWebAnswer`, `readAiSettings` (`probe-guardrails.mjs`) | V1–V7, JSON lẫn text/bom/unicode/surrogate, dán chuỗi vô hình K20, dán >40.000 dấu cách đều đúng hợp đồng | — |
| 5 | Chạy 2 lần phân tích Mock liên tiếp trong cùng một phút trên bản build web (Playwright Edge) rồi kiểm tra `aria-label` bảng "Lịch sử phân tích" | 2 nút khác phiên bản & trạng thái (`v3 CURRENT` và `v2 STALE`) có cùng `aria-label="Xem lần 01/12 02:21"` | `NER6-C2` |
| 6 | Bơm lỗi `AI_HTTP` (HTTP 502) với `serverMessage` dài 189 ký tự không khoảng trắng (trong trần 200 ký tự của `AiError`) ở `SettingsAi` (`Kiểm tra kết nối`), `KycIntelligence` (`Phân tích`) và `KycExtraction` (`AI trích xuất`) ở 1100×800 và 1440×900 | Cả 3 chỗ tràn ngang viewport (`docScrollW` 1832–2616 px), đẩy nút `"Thử lại"` ra ngoài khung +756..+1.217 px | `NER6-C1` |
| 7 | Nhập backup có `settings.ai.model` lạ dài 163 ký tự không khoảng trắng rồi mở `Cài đặt → AI` ở 1100×800 và 1440×900 | Khung cảnh báo `p[role="note"]` tràn ngang (`scrollW = 957 > clientW = 658/734`, ở 1100 px `docScrollW = 1374 > 1100`) | `NER6-C1` |
| 8 | Gửi kết quả AI lỗi V2 với mã dữ kiện 45 ký tự (`F999...`, validator cắt còn 40 ký tự) kiểm tra tràn ở `KycIntelligence` (alert từ chối), `RejectedReportDialog` và `KycWebSession` (`web.retry.issues`) ở 1100×800 & 1440×900 | Không tràn ở cả 3 vị trí (`docScrollW === innerW`, `overhangPx = 0`) vì `quoted()` cắt 40 ký tự | — |
| 9 | Dán `' '.repeat(40_001)` vào ô `Dán kết quả` của ChatGPT web trên bản build web (kiểm chứng trực tiếp T-375) | Nút `"Kiểm tra và lưu"` bật (`disabled = false`), bấm báo `"Câu trả lời dài quá 20.000 ký tự..."`, vẫn ở `Lần thử 1 / 2` | — |
| 10 | Đột biến `KycWebSession.tsx:178`: hoàn tác `isBlankWebAnswer(pasted)` về `normalizeText(pasted) === ''`, chạy Vitest + `e2e/customer-ai-web.spec.ts` rồi hoàn trả ngay | Đột biến sống sót hoàn toàn: Vitest 1.773/1.773 pass, Playwright `customer-ai-web.spec.ts` 10/10 pass (`24,1 s`) | `NER6-C3` |
| 11 | Mở phiên ChatGPT web khi `navigator.clipboard === undefined` (mô phỏng web mode không có Clipboard API) | Thay vì hiện khung `<textarea readOnly>` copy tay, panel báo lỗi `aiError.GENERAL` ("Có lỗi trong app khi gọi AI...") | `NER6-C6` |
| 12 | Rà đường ranh giới tĩnh `packages/ai` ↔ `@p2c/domain` / `@p2c/db` và kiểm tra contract giữa `packages/ai` với `packages/db/src/ai-analyses.ts` | `.dependency-cruiser.cjs` và `MAX_AI_RAW_OUTPUT = 20_000` khớp đồng bộ giữa `@p2c/ai`, `@p2c/db` và UI | — |

---

## 4. Phát hiện mới

### `NER6-C1`

- **ID:** `NER6-C1`
- **Mức:** Low
- **Trục:** E
- **Vị trí:**
  - `apps/desktop/src/routes/customers/KycIntelligence.tsx:313-314` (`5b1328a`)
  - `apps/desktop/src/routes/SettingsAi.tsx:380-382` (`5b1328a`)
  - `apps/desktop/src/routes/SettingsAi.tsx:80-82` (`5b1328a`)
- **Tình trạng:** CONFIRMED
- **Liên quan:** DR6-170 / T-367 (mới phát hiện các vị trí cùng họ trong màn hình AI mà DR6-170 chưa phủ)
- **Mô tả:**
  Ba khung thông báo động trong giao diện AI hiển thị chuỗi từ bên ngoài (thông điệp lỗi máy chủ OpenCode `serverMessage` dài tối đa `MAX_SERVER_MESSAGE = 200` code point trong `packages/ai/src/errors.ts:76`, hoặc tên `model` lạ đọc từ backup `settings.ai`) nhưng không có `wrap-anywhere` (và thiếu `min-w-0` trên phần tử flex con):
  1. `KycIntelligence.tsx:313-314` (`RetryAlert`, dùng chung cho cả panel `KYC Intelligence` qua `AiRunStatus` ở `:567` và từng ghi chú trong `KycExtraction.tsx:139`):
     `<div role="alert" className="${ALERT} flex items-center gap-2.5 border-danger text-sm"><span className="flex-1">{children}</span><Button ...>` — thẻ `<span>` không có `min-w-0 wrap-anywhere`, nên chuỗi `AI_HTTP` không khoảng trắng (ví dụ URL hoặc body lỗi JSON gọn từ gateway OpenCode) giãn rộng toàn khung alert, làm tràn cả trang theo chiều ngang và đẩy nút `"Thử lại"` ra khỏi viewport.
  2. `SettingsAi.tsx:380-382`: `<span role="alert" className="text-danger">{shown.text}</span>` trong thẻ `Kiểm tra kết nối` không có `min-w-0 wrap-anywhere`.
  3. `SettingsAi.tsx:80-82`: `<p role="note" className="${ALERT} flex flex-col gap-1 border-warn text-sm">{problemText(problem)}</p>` không có `wrap-anywhere`; khi backup có `settings.ai.model` lạ dạng chuỗi liền dài (đúng kịch bản của DR6-170), DR6-170 đã bọc `KycHistory.tsx:93` và `KycIntelligence.tsx:210` nhưng bỏ sót thông báo `problemText(problem)` ở `Cài đặt → AI`.
- **Tái hiện / bằng chứng:**
  Chạy `node C:\workspace\neon-r6\neon\C\probe-ui.mjs` trên bản build web `apps/desktop/dist` (Edge headless, 1100×800 và 1440×900) với:
  - `AI_HTTP` HTTP 502, `serverMessage = 'https://opencode.ai/v1/trace/' + 'a'.repeat(160)` (189 ký tự < trần 200 ký tự của `AiError`), và
  - backup có `settings.ai.model = 'custom-model-' + 'z'.repeat(150)` (163 ký tự).

  Kết quả đo thực tế:
  - `KycIntelligence` (`RetryAlert`):
    - **1100×800:** `docScrollW = 1832 > 1100`, panel `scrollW = 1575 > clientW = 818`, nút `"Thử lại"` bị đẩy ra `right = 1832` (+756 px quá mép panel `1076`).
    - **1440×900:** `docScrollW = 2616 > 1440`, panel `scrollW = 1575 > clientW = 374`, nút `"Thử lại"` bị đẩy ra `right = 2616` (+1.200 px quá mép panel `1416`, ra ngoài màn hình +1.176 px).
  - `KycExtraction` (`RetryAlert` trong ghi chú dòng thời gian):
    - **1100×800:** `docScrollW = 2250 > 1100`, `scrollW = 1559 > clientW = 368`, nút `"Thử lại"` bị đẩy ra `right = 2250` (+1.191 px quá mép ghi chú `1059`).
    - **1440×900:** `docScrollW = 2224 > 1440`, `scrollW = 1559 > clientW = 342`, nút `"Thử lại"` bị đẩy ra `right = 2224` (+1.217 px quá mép ghi chú `1007`).
  - `SettingsAi.tsx:380` (`Kiểm tra kết nối`):
    - **1100×800:** `docScrollW = 1903 > 1100`, `scrollW = 1486 > clientW = 658`, `overhangPx = 827`.
    - **1440×900:** `docScrollW = 1903 > 1440`, `scrollW = 1486 > clientW = 734`, `overhangPx = 751`.
  - `SettingsAi.tsx:80` (`problemText` model lạ từ backup):
    - **1100×800:** `docScrollW = 1374 > 1100`, `scrollW = 957 > clientW = 658` (+274 px tràn viewport).
    - **1440×900:** `scrollW = 957 > clientW = 734` (+223 px tràn khỏi viền khung cảnh báo).
- **Cùng mẫu:**
  Quét `git grep -n '\bALERT\b' apps/desktop/src/` (48 dòng) và `git grep -n 'role="alert"\|role="note"'` trên toàn bộ route AI:
  - Các vị trí khác trong gói C đã kiểm chứng bằng probe là **không bị**: `KycIntelligence.tsx:555` (`view.rejected`), `KycHistory.tsx:143` (`RejectedReportDialog`), `KycWebSession.tsx:96` (`web.retry.issues`) đều có `docScrollW === innerW` và `overhangPx = 0` do `validator.ts:214` (`quoted`) cắt ở 40 code point; `KycHistory.tsx:86,93`, `KycIntelligence.tsx:163,210`, `KycExtraction.tsx:124,163` đã có `wrap-anywhere` hoặc `CELL_NAME`; `SettingsAi.tsx:287` (`outcome.text` khi lưu/xóa key) chỉ nhận chuỗi i18n cố định (`AI_KEYSTORE` / `GENERAL`), không chứa chuỗi tự do từ mạng hay backup; `AppointmentAi.tsx:28` dùng lại `Item` đã có `wrap-anywhere`.
- **Ảnh hưởng:** Khi OpenCode trả lỗi HTTP có chuỗi liền dài (URL, trace ID, JSON lỗi không dấu cách) — tình huống xảy ra trong vận hành thực tế — toàn trang xuất hiện thanh cuộn ngang và nút `"Thử lại"` bị đẩy hoàn toàn ra ngoài màn hình (cách mép phải +732..+1.176 px); đồng thời `Cài đặt → AI` bị tràn khi mở backup có tên model lạ dài.
- **Chặn phát hành:** Không (Low trục E theo K48; cùng nhóm phân mức với DR6-170; nút `"Thử lại"` vẫn truy cập được bằng phím Tab hoặc cuộn ngang, và thông điệp lỗi có khoảng trắng vẫn xuống dòng bình thường).
- **Đề xuất:** Thêm `min-w-0 wrap-anywhere` vào `KycIntelligence.tsx:314` (`<span className="min-w-0 flex-1 wrap-anywhere">`), `SettingsAi.tsx:380` (`<span role="alert" className="min-w-0 wrap-anywhere text-danger">`) và `wrap-anywhere` vào `SettingsAi.tsx:80` (~3 dòng sửa; bổ sung ca e2e đo không tràn trong `e2e/long-names.spec.ts` ~15 dòng).

---

### `NER6-C2`

- **ID:** `NER6-C2`
- **Mức:** Low
- **Trục:** A
- **Vị trí:**
  - `apps/desktop/src/routes/customers/KycHistory.tsx:73-83` (`5b1328a`)
  - `apps/desktop/src/routes/customers/ai-panel-view.ts:588` (`5b1328a`)
  - `apps/desktop/src/i18n/vi.ts:206` (`5b1328a`)
- **Tình trạng:** CONFIRMED
- **Liên quan:** Cùng họ tên trợ năng trùng của DR6-119 / DR6-151 / DR6-160 (T-368 / T-377)
- **Mô tả:**
  Mỗi dòng trong bảng `"Lịch sử phân tích"` (`KycHistory.tsx:75`) đặt `aria-label={t('aiPanel.history.open', { when: row.at })}`, tức `"Xem lần {when}"`, trong đó `row.at` chỉ có độ phân giải tới phút (`formatLocalDayMonthTime(analysis.createdAt)` → `dd/mm hh:mm`, `ai-panel-view.ts:588`). Không có phiên bản KYC (`vN`), trạng thái (`CURRENT`/`STALE`/`REJECTED`), nguồn hay giây phân biệt khi hai dòng trùng phút.
  Trong sử dụng bình thường (chạy Mock mất <50 ms, chạy lại ngay sau khi sửa dữ kiện KYC, hoặc 1 lần `REJECTED` rồi 1 lần `ACCEPTED` trong cùng phút), hai hoặc nhiều nút trong cùng bảng có tên trợ năng (`accessible name`) giống hệt nhau.
- **Tái hiện / bằng chứng:**
  Chạy `PROBE 1` trong `node C:\workspace\neon-r6\neon\C\probe-ui.mjs`: tạo KH đủ dữ kiện discovery, bấm `Phân tích` (Mock → `v2`), thêm 1 dữ kiện `Nơi sinh sống: Huế` (`v3`), bấm `Phân tích lại` (Mock) trong cùng phút; đọc `aria-label` của các nút trong `table[aria-label="Lịch sử phân tích"] tbody button`:
  ```json
  [
    {
      "ariaLabel": "Xem lần 01/12 02:21",
      "text": "01/12 02:21",
      "rowText": "01/12 02:21v3discovery@5MockCURRENT"
    },
    {
      "ariaLabel": "Xem lần 01/12 02:21",
      "text": "01/12 02:21",
      "rowText": "01/12 02:21v2discovery@5MockSTALE"
    }
  ]
  ```
- **Cùng mẫu:**
  Quét toàn bộ `git grep -n "aria-label=" apps/desktop/src/routes/` (39 dòng):
  - Trong gói C: các nút/vùng còn lại đều có nhãn duy nhất (`KycExtraction.tsx:158`, `KycIntelligence.tsx:228,257`, `KycWebSession.tsx:136`, `AppointmentAi.tsx:24`).
  - Ngoài gói C (ghi nhận đối chiếu): `SettingsTrash.tsx:169` đã tách trùng đến giây qua `restoreLabel` (DR6-160 / T-377); `CustomerPolicies.tsx:94,103` đã ghép tên/trạng thái; `CustomerAppointments.tsx:53` (`aria-label={t('customer.nextLabel', { date: withTime(dayText(a.date, today), a.time) })}`) dùng ngày + giờ (có thể trùng nếu 2 lịch hẹn quá khứ cùng ngày cùng giờ / cùng không giờ — thuộc phạm vi gói khác).
- **Ảnh hưởng:** Người dùng trình đọc màn hình (hoặc điều hướng danh sách nút của screen reader / voice control) không phân biệt được hai lần phân tích khác nhau (ví dụ `v3 CURRENT` vs `v2 STALE`, hoặc `ACCEPTED` vs `REJECTED`) khi thực hiện trong cùng một phút.
- **Chặn phát hành:** Không (Low trục A theo K48; người dùng bàn phím vẫn đọc được các ô còn lại trong hàng bảng).
- **Đề xuất:** Bổ sung thông tin phân biệt vào `aria-label` ở `KycHistory.tsx:75` (ví dụ ghép `v{version} · {state}`, hoặc thêm giây/số thứ tự khi `row.at` trùng giống mẫu `restoreLabel` của T-377; ~6–12 dòng + 2 ca unit test trong `ai-panel-view.test.ts`).

---

### `NER6-C3`

- **ID:** `NER6-C3`
- **Mức:** Low
- **Trục:** T
- **Vị trí:**
  - `apps/desktop/src/routes/customers/KycWebSession.tsx:178` (`5b1328a`)
  - `e2e/customer-ai-web.spec.ts:64-70, 144-152` (`5b1328a`)
- **Tình trạng:** CONFIRMED
- **Liên quan:** DR6-168 / DR5-09 / T-375 (PR `#1086`, bản vá T-375 thiếu ca kiểm thử e2e khóa dòng nối UI)
- **Mô tả:**
  T-375 (PR `#1086`) đổi nút `"Kiểm tra và lưu"` ở `KycWebSession.tsx:178` từ `disabled={normalizeText(pasted) === ''}` sang `disabled={isBlankWebAnswer(pasted)}` để hai mục tiêu: (1) không chuẩn hóa toàn bộ chuỗi lớn trên mỗi lần gõ/dán (hồi quy DR5-09: ~560 ms với 20 triệu ký tự), và (2) khi dán hơn `MAX_READ` (40.000) dấu cách, nút vẫn bật để bấm vào hiện đúng thông báo `TOO_LONG` (không tính lần thử).
  Tuy nhiên `packages/ai/src/web.test.ts` chỉ kiểm hàm thuần `isBlankWebAnswer`, còn `e2e/customer-ai-web.spec.ts` chỉ dán `' '.repeat(3)` / ký tự vô hình ngắn (`:65-69`) và `'x'.repeat(20_001)` (`:145`, không phải khoảng trắng > 40.000 ký tự). Không có ca e2e hay test component nào khóa việc `KycWebSession.tsx:178` thực sự gọi `isBlankWebAnswer` thay vì `normalizeText(pasted) === ''`.
- **Tái hiện / bằng chứng:**
  Kiểm chứng bằng đột biến trực tiếp: sửa tạm `KycWebSession.tsx:178` về `disabled={normalizeText(pasted) === ''}` (và đổi import ở `:1`), rồi chạy:
  1. `node node_modules/vitest/vitest.mjs run packages/ai apps/desktop/src/routes/customers/ai-panel-view.test.ts apps/desktop/src/data/ai-analysis.test.ts` → **19/19 file, 1.773/1.773 test pass** (`2,88 s`).
  2. `node node_modules/@playwright/test/cli.js test e2e/customer-ai-web.spec.ts --project=edge --no-deps` → `tsc --noEmit && vite build` thành công, **10/10 ca e2e pass** (`24,1 s`).
  Sau đó hoàn trả ngay bằng `git checkout -- apps/desktop/src/routes/customers/KycWebSession.tsx` (`git status --short` rỗng).
- **Cùng mẫu:**
  Kiểm tra toàn bộ các dòng sửa UI gói C trong `37a80b6..5b1328a`:
  - `KycHistory.tsx:93` và `KycIntelligence.tsx:210` (DR6-170): **đã có** ca e2e khóa trong `e2e/long-names.spec.ts` (kiểm tên model liền 100 ký tự).
  - `packages/ai/src/web.ts` và `packages/ai/src/mock-extraction.ts`: **đã có** unit test đầy đủ trong `web.test.ts` và `mock-extraction.test.ts`.
  - Chỉ `KycWebSession.tsx:178` là điểm nối UI sau lượt 5 không có ca e2e nào giết được đột biến hoàn tác.
- **Ảnh hưởng:** Nếu một lần refactor sau vô tình đổi lại `KycWebSession.tsx:178` thành `normalizeText(pasted) === ''`, toàn bộ CI (unit test + e2e) vẫn xanh trong khi lỗi hồi quy DR5-09 (treo UI khi dán chuỗi lớn) và hành vi tắt nút với >40.000 dấu cách quay trở lại âm thầm.
- **Chặn phát hành:** Không (Low trục T theo K48; hành vi hiện tại trên `5b1328a` đã đúng — đã xác nhận bằng `PROBE 3` trong `probe-ui.mjs`: dán `' '.repeat(40_001)` thì `disabled = false` và bấm báo `TOO_LONG`).
- **Đề xuất:** Thêm 1 đoạn 5 dòng vào `e2e/customer-ai-web.spec.ts` (ngay sau `:152`): `await box.fill(' '.repeat(40_001))`, kiểm tra `await expect(save).toBeEnabled()`, bấm `save` và kiểm tra thông báo `Câu trả lời dài quá 20.000 ký tự` cùng `Lần thử 1 / 2` (giết ngay đột biến hoàn tác về `normalizeText`).

---

### `NER6-C4`

- **ID:** `NER6-C4`
- **Mức:** Low
- **Trục:** C
- **Vị trí:** `packages/ai/src/mock-extraction.ts:304-305, 776-799` (`5b1328a`)
- **Tình trạng:** CONFIRMED
- **Liên quan:** DR6-141 / review PR `#917` (cùng nhóm lỗi `"nên"` mang nghĩa khuyến nghị "should")
- **Mô tả:**
  Ở `packages/ai/src/mock-extraction.ts:877-878` và `mock-extraction.test.ts:858-860`, code chủ đích chặn `"KH nên có 2 con."` và `"KH nên độc thân."` vì `"nên"` đứng ngay sau chủ ngữ là lời khuyên ("should"), không phải dữ kiện đã xảy ra.
  Tuy nhiên ở `clausesOf` (`:776-799`), khi một mệnh đề trước kết thúc trên cụm dữ kiện của KH (`carried = true`), cơ chế nối liên từ `JOINS_ON` (`\s*(?:nhưng|vì|nên|và(?!\s+\d))(?!\p{L})`) — dù chú thích ở `:304` viết rõ `right after its comma` — lại chạy **cả khi mở đầu một câu mới** (`first === true`, sau dấu `.`, `!`, `?`, `;`, `\n`) mà không kiểm tra `!first` (hoặc loại `"nên"` ở đầu câu mới).
  Do đó, khi RE ghi một câu dữ kiện rồi xuống câu mới viết khuyến nghị bắt đầu bằng `"Nên ..."` (cách viết ghi chú tiếng Việt rất phổ biến), `JOINS_ON` cắt bỏ chữ `"Nên "` và `simpleStatement` (`:880`) đề xuất nội dung khuyến nghị như một **dữ kiện thực tế**, thậm chí **ghi đè** dữ kiện đúng ở câu trước (`Đã kết hôn` bị thay bằng `Ly hôn`, `2 con` bị thay bằng `3 con`).
- **Tái hiện / bằng chứng:**
  Chạy `node C:\workspace\neon-r6\neon\C\probe-mock-more.mjs` gọi trực tiếp `mockExtractionOutput(text, EXTRACTION_FIELDS)`:
  ```text
  "KH đã kết hôn. Nên ly hôn." => [{"field":"maritalStatus","value":"Ly hôn","quote":"ly hôn"}]
  "KH có 2 con. Nên có 3 con." => [{"field":"childrenCount","value":"3","quote":"3 con"}]
  "KH đã kết hôn, có 2 con. Nên ly thân." => [{"field":"childrenCount","value":"2","quote":"2 con"},{"field":"maritalStatus","value":"Ly thân","quote":"ly thân"}]
  "KH đã kết hôn. Nên sống độc thân." => [{"field":"maritalStatus","value":"Độc thân","quote":"độc thân"}]
  "KH độc thân. Nên có 2 con." => [{"field":"maritalStatus","value":"Độc thân","quote":"độc thân"},{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con\nNên có 3 con." => [{"field":"childrenCount","value":"3","quote":"3 con"}]
  "KH nên có 2 con." => []
  ```
- **Cùng mẫu:**
  Kiểm tra toàn bộ 4 liên từ trong `STARTS_ANOTHER` (`nhưng|vì|nên|và(?!\s+\d)`) và tìm trong `packages/ai/src/mock-extraction.test.ts`:
  - Mọi ca test hiện có của `JOINS_ON` đều nằm sau dấu phẩy trong cùng câu (`:805` `'KH đã kết hôn, và có 2 con.'`, `:950` `'KH đi làm xa, nhưng vẫn độc thân.'`), không có ca nào yêu cầu `JOINS_ON` bắc qua ranh giới câu (`.`, `!`, `?`, `;`, `\n`).
  - Trong toàn bộ 2.292 ghi chú của bộ load `load-2026-10-12-seed6.p2cbackup`, không có câu nào dựa vào `JOINS_ON` ở đầu câu mới.
- **Ảnh hưởng:** Khi dùng chế độ Mock (thử nghiệm / máy chưa có API key), Mock đề xuất dữ kiện sai (vi phạm CX-A4) nếu ghi chú có câu khuyến nghị bắt đầu bằng `"Nên ..."` ngay sau câu kể về KH. Mức ảnh hưởng giới hạn ở Mock và RE vẫn phải bấm `"Xác nhận"` trong hộp thoại trước khi ghi vào DB.
- **Chặn phát hành:** Không (Low trục C theo K48; chỉ ảnh hưởng Mock, không ảnh hưởng OpenCode / ChatGPT web và không tự ghi DB).
- **Đề xuất:** Chỉ cho `JOINS_ON` chạy trong cùng câu (`const joinsOn = carried && !first && JOINS_ON.exec(clause.text);` tại `mock-extraction.ts:786`, hoặc loại riêng `nên` khi `first === true`), kèm ~5 ca test trong `mock-extraction.test.ts` (~1 dòng code + ~8 dòng test).

---

### `NER6-C5`

- **ID:** `NER6-C5`
- **Mức:** Low
- **Trục:** C
- **Vị trí:** `packages/ai/src/mock-extraction.ts:165-173, 351-383` (`5b1328a`)
- **Tình trạng:** CONFIRMED
- **Liên quan:** DR6-166 / T-375 (PR `#1086`, Owner 06/11/2026 — khoảng trống còn sót của nhánh `otherDeaths` theo hướng an toàn CX-A4)
- **Mô tả:**
  T-375 (PR `#1086`) bổ sung `đứa|thằng` vào `CHILD` (`mock-extraction.ts:352`) để các câu như `"Đứa nhỏ (bé) đã mất"`, `"Thằng út đã mất"` hủy đề xuất `Số con` cũ (theo nguyên tắc an toàn CX-A4: không đề xuất số con cũ khi một đứa trẻ đã mất).
  Tuy nhiên, với cụm rất tự nhiên trong tiếng Việt `"Em bé đã mất."` (và `"Cậu bé / Cô bé / Cháu bé đã mất."`), `otherDeaths` (`:374-380`) tính `at = Math.min(part.start + child, death.index)`. Vì `CHILD` khớp ở chữ `"bé"` (sau `"Em"` / `"Cậu"` / `"Cô"` / `"Cháu"`), chữ đứng trước (`"Em"`, `"Cậu"`, `"Cô"`, `"Cháu"`) bị `SOMEONE_ELSE` (`:152`, `PEOPLE` chứa `em|cậu|cô|cháu`) bắt ở vị trí `< at`. Hàm `SAID_OF_THE_KH` (`:168`) chỉ xóa `"em bé"` khi đứng ngay sau `"KH có "` chứ không xóa `"em bé"` ở đầu câu. Kết quả là `saysOfDeath` trả `false`, bỏ qua sự kiện mất con, và Mock **đề xuất sai `Số con` cũ** — trái ngược ngay cả với cùng cụm từ đảo trật tự (`"KH có 2 con. Đã mất em bé."` → `[]`).
  *(Lưu ý: mục ACCEPTED review `#939` chỉ giữ nguyên ca có chữ `"vợ / chồng"` trước con đã mất, không bao hàm `"Em bé đã mất."`.)*
- **Tái hiện / bằng chứng:**
  Chạy `node C:\workspace\neon-r6\neon\C\probe-mock-more.mjs`:
  ```text
  "KH có 2 con. Em bé đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Em bé của KH đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Em bé 3 tuổi đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Em bé bị mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Em bé mới mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Cậu bé đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Cô bé đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Cháu bé đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  -- Đối chiếu (đã trả [] đúng):
  "KH có 2 con. Đứa bé đã mất." => []
  "KH có 2 con. Thằng bé đã mất." => []
  "KH có 2 con. Đã mất em bé." => []
  "KH có 2 con. Mất em bé." => []
  -- Đối chiếu (người khác thật, vẫn giữ 2 con đúng):
  "KH có 2 con. Em trai đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  "KH có 2 con. Cháu ngoại đã mất." => [{"field":"childrenCount","value":"2","quote":"2 con"}]
  ```
- **Cùng mẫu:**
  Đã kiểm tra toàn bộ tổ hợp danh từ xưng hô + `bé` trong `probe-mock-more.mjs`: `thằng bé`, `con bé`, `đứa bé`, `bé trai`, `bé gái` đều đã trả `[]`; nhóm bị lọt là các danh từ nằm trong `PEOPLE` đứng ngay trước `bé` (`em bé`, `cậu bé`, `cô bé`, `cháu bé`), không ảnh hưởng các trường hợp người thân thật (`em trai`, `cháu ngoại`, `cô ấy`, `cậu ấy`).
- **Ảnh hưởng:** Ở chế độ Mock, khi ghi chú nói KH có 2 con rồi câu sau ghi `"Em bé đã mất."` (hoặc `"Em bé của KH đã mất."`), Mock vẫn đề xuất `Số con: 2` (số cũ không còn đúng, vi phạm CX-A4 và mục tiêu T-375). Chỉ ảnh hưởng Mock và RE xác nhận trước khi lưu.
- **Chặn phát hành:** Không (Low trục C theo K48; chỉ ở Mock, không tự ghi DB).
- **Đề xuất:** Nhận `(?:em|cậu|cô|cháu) bé(?! (?:nhất|hơn)(?!\p{L}))` trong `CHILD` (đặt `at` tại đầu cụm đó) hoặc trong `SAID_OF_THE_KH` khi kiểm `someoneElseThanChildren` của nhánh `otherDeaths`, giữ nguyên `"Em trai đã mất."` / `"Cháu ngoại đã mất."` (~4–6 dòng code + ~6 dòng test trong `mock-extraction.test.ts`).

---

### `NER6-C6`

- **ID:** `NER6-C6`
- **Mức:** Nit
- **Trục:** E
- **Vị trí:**
  - `apps/desktop/src/data/ai-analysis.ts:70-82` (`5b1328a`)
  - `apps/desktop/src/routes/customers/KycWebSession.tsx:70-73` (`5b1328a`)
- **Tình trạng:** CONFIRMED
- **Liên quan:** Không
- **Mô tả:**
  Hợp đồng của `WebTools` (`apps/desktop/src/data/ai-analysis.ts:70`) ghi rõ: `each says whether it worked, never throws`. Tuy nhiên `webTools().copy` (`:78-82`) gọi thẳng `navigator.clipboard.writeText(text).then(() => true, () => false)` mà không kiểm tra `navigator.clipboard` có tồn tại hay không.
  Khi chạy chế độ web trên nguồn không bảo mật (ví dụ HTTP qua mạng LAN nội bộ, không phải `localhost`) hoặc trình duyệt tắt Clipboard API (`navigator.clipboard === undefined`), `copy()` ném `TypeError` đồng bộ thay vì trả `Promise.resolve(false)`:
  - Ở `startWeb()` (`KycIntelligence.tsx:454`), lỗi rơi vào `catch`, ghi `reportError` và hiện `aiError.GENERAL` (`"Có lỗi trong app khi gọi AI — thử lại..."`) — chặn hoàn toàn phiên ChatGPT web dù màn hình đã có sẵn cơ chế dự phòng copy tay (`<textarea readOnly>` ở `KycWebSession.tsx:129-141`).
  - Ở `KycWebSession.tsx:70-73`, bấm `"Copy lại"` hoặc `"Copy yêu cầu sửa"` sẽ gây unhandled promise rejection (vì `copy` không `try/catch`).
- **Tái hiện / bằng chứng:**
  Chạy `PROBE 4` trong `node C:\workspace\neon-r6\neon\C\probe-ui.mjs` (định nghĩa `navigator.clipboard` trả `undefined`, bấm `"Phân tích bằng ChatGPT web"` trên bản build web):
  ```json
  {
    "pageErrors": [],
    "hasManualBox": 0,
    "alertCount": 1,
    "alertText": [
      "Có lỗi trong app khi gọi AI — thử lại; nếu lặp lại, báo cho người hỗ trợ.Thử lại"
    ],
    "panelHasRetry1": false
  }
  ```
- **Cùng mẫu:**
  Quét toàn bộ repo bằng `git grep -n "clipboard" apps/ packages/`: `apps/desktop/src/data/ai-analysis.ts:79` là **chỗ duy nhất** trong toàn bộ codebase gọi `navigator.clipboard`.
- **Ảnh hưởng:** Chỉ xảy ra ở bản web trên môi trường không có `navigator.clipboard` (không ảnh hưởng bản `.exe` Tauri hay `localhost`). Khi xảy ra, người dùng không mở được khung copy tay đã thiết kế sẵn.
- **Chặn phát hành:** Không (Nit trục E theo K48; không xảy ra trên bản `.exe` Windows mục tiêu).
- **Đề xuất:** Bọc kiểm tra `if (!navigator.clipboard?.writeText) return Promise.resolve(false);` (hoặc `try { return navigator.clipboard.writeText(text).then(...); } catch { return Promise.resolve(false); }`) tại `apps/desktop/src/data/ai-analysis.ts:78-82` (~3 dòng code + 1 ca unit test trong `ai-analysis.test.ts`).

---

## 5. Bảng đếm mức × trục

| Mức \ Trục | E | C | D | G | S | P | B | T | A | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Critical** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **High** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **Medium** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **Low** | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | **5** |
| **Nit** | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **1** |
| **Tổng** | **2** | **2** | **0** | **0** | **0** | **0** | **0** | **1** | **1** | **6** |

- **Tổng phát hiện mới:** 6 (`NER6-C1`..`NER6-C6`).
- **Chặn phát hành (theo K48):** **0** (không có Critical/High/Medium, và không có Low ở trục D/S/G).
- **Không chặn phát hành:** **6** (5 Low trên E/C/T/A + 1 Nit trên E).
- **Tỷ lệ `CONFIRMED` / `PLAUSIBLE`:** 6/6 `CONFIRMED`, 0/6 `PLAUSIBLE` (0%).

---

## 6. Đã xét, không thấy

Các trục không có phát hiện trong gói C:

- **Trục D (Dữ liệu & lưu trữ):** Đã đọc toàn bộ `apps/desktop/src/data/ai-analysis.ts`, `packages/db/src/ai-analyses.ts`, `packages/ai/src/schema.ts`, `packages/ai/src/settings.ts` và đối chiếu `MAX_AI_RAW_OUTPUT = 20_000` (code point), ràng buộc `CHECK` trong `packages/db/src/schema.ts:409`, quy tắc không bao giờ ghi đè `ai_analyses` hay tự ghi `kyc_facts` từ AI trích xuất, và chặn ghi kết quả muộn sau khi thay dữ liệu (`generation` của `AppDataContext`, đã kiểm bằng `e2e/customer-ai.spec.ts:657`). Không thấy sai lệch hợp đồng dữ liệu.
- **Trục G (An toàn bảo vệ / guardrails AI):** Đã đọc toàn bộ `packages/ai/src/validator.ts`, `blocklists.ts`, `text-match.ts`, `extract-json.ts`, `run.ts`, `analysis-steps.ts`, `attempts.ts`, `web.ts`, 5 file `prompts/*.ts` và chạy `probe-guardrails.mjs` kiểm tra V1–V7, BOM/surrogate/invisible chars K20, dán lặp tin nhắn app, trích JSON trong text lẫn markdown fence, cắt `maxTokens`, giới hạn 30 issue / 5 mã sai, trần 40 ký tự `quoted()`. Không thấy lỗ hổng vượt rào V1–V7.
- **Trục S (Bảo mật & quyền riêng tư):** Đã đọc `packages/ai/src/input.ts`, `packages/ai/src/web.ts`, `apps/desktop/src/data/ai-tauri.ts`, `apps/desktop/src/routes/SettingsAi.tsx`, `apps/desktop/src/routes/customers/KycWebSession.tsx`: đầu vào gửi AI chỉ mang mã `F{seq}` + tuổi + giới tính (không tên, mã KH, ngày sinh, ghi chú tự do); URL ChatGPT web cố định `https://chatgpt.com/` không kèm tham số; API key không lưu trong SQLite/backup/React state sau khi lưu; không có `dangerouslySetInnerHTML` hay render HTML từ output AI. Không thấy vấn đề bảo mật/PII.
- **Trục P (Hiệu năng):** Đã đo `mockExtractionOutput` trên toàn bộ 2.292 ghi chú RE phân biệt của `load-2026-10-12-seed6.p2cbackup` (`38,39 ms` tổng, ~0,017 ms/ghi chú), kiểm tra `isBlankWebAnswer` không chuẩn hóa chuỗi > `MAX_READ = 40_000` (DR5-09, đã xác nhận bằng probe Node và Playwright với 40.001 dấu cách), và kiểm tra `validator.ts` không còn ReDoS / bùng nổ issue (`MAX_ISSUES = 30`, `MAX_LISTED_CODES = 5`). Không thấy điểm nghẽn hiệu năng.
- **Trục B (Ranh giới kiến trúc & đóng gói):** Đã đọc `.dependency-cruiser.cjs`, `packages/ai/CLAUDE.md`, `packages/ai/src/index.ts`, `apps/desktop/src/data/ai-jobs.ts`, `apps/desktop/src/routes/customers/use-ai-job.ts`: `packages/ai` không gọi mạng, không phụ thuộc `@p2c/db` hay React/Tauri, chỉ import tập hàm thuần từ `@p2c/domain`; bản đồ export khớp `packages/ai/CLAUDE.md`; cơ chế 1 yêu cầu AI tại một thời điểm (`AiRunner` + `useAiJob`) và hủy giữ khóa tới khi tác vụ xong hoạt động nhất quán. Không thấy vi phạm ranh giới.

---

## 7. Phụ lục

### 7.1. Các script probe đã lưu trong `C:\workspace\neon-r6\neon\C\`

- `probe-mock.mjs` & `probe-mock2.mjs`: chạy `mockExtractionOutput` trên 2.292 ghi chú RE từ `common\load\load-2026-10-12-seed6.p2cbackup` (`1.220` đề xuất / `38,39 ms`) và ~90 câu tiếng Việt tổng hợp.
- `probe-mock-more.mjs`: kiểm tra hệ thống các tổ hợp `JOINS_ON` đầu câu mới (`Nên`/`Vì`/`Nhưng`/`Và`) và cụm thân nhân + `bé` trong `otherDeaths` (`NER6-C4`, `NER6-C5`).
- `probe-guardrails.mjs`: kiểm tra biên V1–V7, `extractJson`, `isBlankWebAnswer`, `checkWebAnswer`, `readAiSettings`.
- `probe-ui.mjs`: khởi động server nội bộ `127.0.0.1` phục vụ `apps/desktop/dist`, chặn toàn bộ yêu cầu ngoài `127.0.0.1`/`localhost` qua `context.route`, stub `window.open`, đo thực tế trên Edge headless ở 1100×800 và 1440×900 cho `NER6-C1`, `NER6-C2`, `NER6-C6` và kiểm chứng T-375 với 40.001 dấu cách.

### 7.2. Kết quả chạy kiểm thử & kiểm chứng đột biến

- **Vitest gói C (25 file):** `25 passed (25)`, `1849 passed (1849)`, thời gian `3,46 s`.
- **Đột biến `NER6-C3` (`KycWebSession.tsx:178` → `normalizeText(pasted) === ''`):**
  - Vitest (19 file AI + panel + data): `1773 passed (1773)`.
  - Playwright `e2e/customer-ai-web.spec.ts --project=edge --no-deps`: `10 passed (24,1s)`.
  - Đã hoàn trả ngay sau đo bằng `git checkout -- apps/desktop/src/routes/customers/KycWebSession.tsx`.

### 7.3. Tự khai tuân thủ (Quy tắc 11)

- **Mạng / GitHub / web:** Không mở mạng ngoài, không gọi GitHub, không tìm web; mọi lượt chạy Playwright đều chặn 100% yêu cầu ngoài `127.0.0.1`/`localhost` và stub `window.open`.
- **Đọc / ghi ngoài `neon-r6`:** Không đọc hay ghi bất kỳ tệp nào ngoài `C:\workspace\neon-r6\` (chỉ dùng binary chuẩn trong `C:\Program Files\nodejs` và Edge hệ thống cho Playwright). Toàn bộ đầu ra chỉ ghi trong `C:\workspace\neon-r6\neon\C.md` và `C:\workspace\neon-r6\neon\C\`.
- **`git status --short` của `code\` cuối gói:** Rỗng (sạch, HEAD giữ nguyên `5b1328ae236aa62981dbf43066ff544a9e832c8c`, hoàn thành lúc `2026-12-01 02:32 +07:00`).
