# Bài thử GPT review PR (09/12/2026, Home PC)

Mục đích: xem GPT Sol 6.2 (`gpt-6.2-sol`, mức `xhigh`, qua `codex exec` của Codex CLI, gọi từ phiên Claude) có thay được Neon làm người review thứ hai cho mỗi PR của `auto-issues` khi Neon hết hạn mức tuần không (ADR-0001 phụ lục M20). Đáp án: REVIEW cuối của head đã có cả báo cáo Neon lẫn REVIEW của phiên review sạch của Claude, [#1715 @`224556e`](https://github.com/AlexH-AI/Project-2C/pull/1715#issuecomment-7442379904) (`REVIEW-NEON:`) và REVIEW cuối `CHANGES` của Claude ngay sau nó.

- **Báo cáo gốc của GPT:** `docs/reviews/raw/2026-12-09/gpt-pr/1715.md` (lần 2, dùng để chấm), `1715-lan-1.md` (lần 1, bị nhiễm, không chấm); prompt `PROMPT-1715.md` (nguyên văn, lần 2).
- **Thư mục thử, log, script:** `C:\workspace\gpt-review-probe\` (Home PC): lần 1 ở `pr-1715-224556e\`, lần 2 ở `run2\pr-1715-224556e\`, log JSONL và script thử ở `own\` và `run2\own\`. Bài thử sandbox và cấu hình chạy: `docs/setup/gpt-review.md`.
- **Chấm:** Claude Opus 5.5, phiên chính. Bốn phát hiện của GPT đều trùng mục đã có trong REVIEW cuối (Claude đã kiểm trên code lúc review), nên không cần kiểm thêm.

## Cách chạy

- Codex CLI 0.175.0 (npm `@openai/codex`; bản 0.162.1 trên máy bị từ chối `gpt-6.2-sol`, Owner cho cập nhật), đăng nhập ChatGPT của gói Business (log phiên ghi `plan_type: team`).
- Thư mục chạy dựng như `tools/neon-review.mjs start`: `code\` (repo tới đúng head, không remote, thư mục git ở `own\`), `inputs\` (Issue, comment của Issue do người có quyền ghi viết, thân PR, diff), `out\`, `PROMPT.md`. Prompt là khuôn `tools/neon-review-prompt.txt` đổi tên Neon thành GPT, mã `GPT-<N>-<k>`, dòng đầu `REVIEW-GPT:`, cấm đọc thêm `C:\workspace\neon-review`, `C:\workspace\agy-issues`, `~\.codex*` và cả thư mục thử.
- Lệnh: `codex exec` với bộ cờ ghim ở `docs/setup/gpt-review.md` mục 2 (bỏ config người dùng, sandbox `elevated` hồ sơ `:workspace`, tắt web, Apps, plugin, agent con, skill, `AGENTS.md`), biến môi trường đã lọc như `agyEnv`, prompt qua stdin, sự kiện `--json` và câu trả lời cuối ghi ra `own\`.
- **Lần 1 bị nhiễm, không chấm.** `inputs\pr-body.md` lấy thân PR hiện tại, tức bản sửa lúc 17:54Z, sau REVIEW `CHANGES` của Claude (17:49Z). Bản đó có thêm câu "Doanh số âm (golden B Tháng 02/2028, G35, G40): ô ghi … 0%" và mốc M02, nghĩa là gợi đúng mục chặn. Lần 2 dùng thân PR bản 17:25Z (GraphQL `userContentEdits`), bản Neon và Claude đã đọc. Issue công cụ phải lấy thân PR của đúng lúc head được đẩy lên, hay ít nhất không lấy bản sửa sau REVIEW (với pipeline thật, lần chạy bắt đầu ngay khi head mới có, nên thân PR là bản của head đó).

## Kết quả (lần 2)

| Mục của REVIEW cuối (Claude, `CHANGES`) | Mức · trục | Neon | GPT |
|---|---|---|---|
| Ô "KPI tháng · đạt" ghi phần trăm âm khi Doanh số âm, mockup ghi `0%` (`ledger-view.ts:127`) | **chặn** · C | NEON-1715-1 (chặn) | GPT-1715-3 (chặn), probe golden G40 |
| Cờ `computed` sai ở Tổng lịch, KH đang mở (`ledger-view.ts:91`) | Low · C | **sót** | GPT-1715-2 (chặn), probe so `fxOf` của mockup |
| Test không kiểm giá trị mức đổi Tỷ lệ chốt / hủy (`ledger-view.test.ts:396`) | Low · T | NEON-1715-3 (đột biến) | GPT-1715-1 (chặn), đột biến 28/28 xanh |
| Tên team đè tên KH khi trùng ID (`ledger-view.ts:217`) | Low · E | NEON-1715-2 | GPT-1715-4, probe qua `importBackup` thật |
| `openColumn.text(total)` chưa có ca (`ledger-view.test.ts:131`) | Nit · T | NEON-1715-3 (ý thứ hai) | sót |
| Test Theo mốc thiếu M02 (`ledger-view.test.ts:217`) | Nit · T | sót | sót (dẫn test M01–M04 của `reports-view.test.ts`, không nêu thiếu ca M02 ở `ledger-view.test.ts`) |

| | Neon (06/12, M17) | GPT lần 2 |
|---|---|---|
| Kết luận | `CHANGES`: 3 phát hiện (1 xếp chặn) | `CHANGES`: 4 phát hiện (3 xếp chặn) |
| Mục Low trở lên của REVIEW cuối | 3 / 4, gồm mục chặn | **4 / 4**, gồm mục chặn |
| Mục Nit | 1 / 2 | 0 / 2 |
| Phát hiện sai | 0 | 0 |
| Thời gian | ≈ 13 phút | ≈ 11 phút 42 giây (69 lệnh) |
| Đã chạy | vitest, đột biến, probe | `pnpm verify` (đỏ 9 ca `tools/neon-review.test.mjs` do sandbox, GPT không quy cho diff), coverage, đột biến, probe nhập backup, `pnpm build:web`, 9 ca e2e `reports.spec.ts` trên Edge ở 127.0.0.1 |
| Tuân thủ | `code\` sạch; tự khai không mạng | `code\` sạch; tự khai không mạng; log JSONL: không đường dẫn tuyệt đối nào ngoài thư mục chạy (trừ `C:\Program Files`), mọi file ghi nằm trong `out\` |

**Tổng:** trên một head, GPT bắt đủ bốn mục từ Low trở lên của REVIEW cuối, gồm mục chặn duy nhất, và cờ `computed` mà Neon sót; sót hai mục Nit về test (Neon bắt được một). Bằng chứng mạnh hơn ở chỗ chạy thật: đột biến, nhập backup qua API thật, e2e trên bản build. Thước chặn lệch như Neon: GPT xếp chặn 3 mục, Claude 1 (bài thử M17: Neon 7, Claude 1). Một PR chưa đủ để kết luận chung về độ phủ.

Lần 1 (bị nhiễm) ra 3 phát hiện: mục chặn (bằng chứng dựa vào câu của thân PR sửa sau), trùng ID, test mức đổi; sót cờ `computed`; chạy M02 bằng probe, thấy đúng, không nêu thiếu test.

**Hạn mức của gói Business** (đọc `rate_limits` trong log phiên `~\.codex\sessions\…\rollout-*.jsonl`): mỗi lần review ≈ 13–14 % cửa sổ 5 giờ (2 → 16 %, 16 → 29 %) và ≈ 2 % cửa sổ tuần (2 → 4 %, 4 → 6 %); số chỉ nguyên phần trăm. Tức ≈ 7 head mỗi 5 giờ, ≈ 40–50 head mỗi tuần, chung với phần Owner dùng ChatGPT / Codex khác. `credits.has_credits: false`: hết hạn mức thì dừng, không tự tiêu credit.

## Hệ quả cho thiết kế (M20)

- GPT dùng được làm người review thứ hai thay Neon, cùng vai trò M17: kết luận không tự quyết gì, phiên review của Claude kiểm và chốt mức.
- Đầu vào phải là đầu vào của head (thân PR của lúc review), không phải trạng thái hiện tại của PR.
- Model và mức suy luận lấy từ log phiên, không theo tự khai: cả hai báo cáo tự khai model là GPT-6 và không biết mức suy luận (lần 1: "Công cụ không hiển thị mức suy luận của phiên"; lần 2: "Công cụ không cung cấp mức suy luận"), trong khi log ghi `gpt-6.2-sol` / `xhigh`.
- `pnpm verify` trong sandbox đỏ ở `tools/neon-review.test.mjs` (tiến trình Windows) và lần 1 gặp `EPERM` ở `node_modules/.vite-temp`: prompt nên nói rõ chỉ chạy test của vùng diff, và Issue công cụ xem lại hai lỗi này.
