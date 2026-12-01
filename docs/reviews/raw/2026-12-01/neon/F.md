XONG — neon gói F lượt 6, 2026-12-01 09:24 +07:00

# Deep Review Phase 1–6 (lượt 6, chạy lại) — Gói F (Xuyên gói, bloat / hiệu năng, công cụ)

## 1. Thông tin phiên

- **Bên:** `neon` (mã phát hiện: `NER6-F<n>`)
- **Gói:** F — Xuyên gói, bloat / hiệu năng, công cụ
- **SHA đầu phiên:** `5b1328ae236aa62981dbf43066ff544a9e832c8c` (`5b1328a`)
- **`git status --short` đầu phiên:** rỗng (HEAD tách ở `5b1328a`)
- **Giờ bắt đầu:** `2026-12-01 09:00 +07:00`
- **Công cụ / model / effort:** Antigravity / Gemini 4 Neon / High
- **Ghi chú quy tắc bảng R:** Theo `common\prompt-neon.md` (quy tắc riêng 2), bên `neon` không làm bảng R1 / R2; các mục trong R1 / R2 được xem như `KNOWN` trừ khi phát hiện hồi quy hoặc khe hở mới (mục 5 bên dưới có nêu rõ `Liên quan`).

---

## 2. Phạm vi đã đọc

### 2.1. Tài liệu chung & tổng hợp ngữ cảnh xuyên gói
- Đã đọc đầy đủ: `common\prompt-neon.md`, `common\files-F.txt` (99 file; cộng 1 file sinh `e2e\guide\screenshots\` không liệt kê trong txt = 100 file của gói F theo `size-report`), `common\baseline.md`, `common\known.md` (OPEN 5 mục `[sau v1.0]`, ACCEPTED, K1–K50, Lệch mockup đã biết, R1 20 dòng, R2 14 dòng), `common\fixes.md` (các mục T-365, T-369, T-371, T-372, T-373, T-375, T-378, T-379, T-383, T-386), `common\plan.md` (§1–§11 và §L6.0–§L6.7), `code\docs\metrics\phase-6.md`, `code\e2e\perf\README.md`, `code\.claude\skills\auto-issues\SKILL.md`.
- Đã đọc toàn bộ 5 báo cáo trước của `neon`: `neon\A.md`, `neon\B.md`, `neon\C.md`, `neon\D.md`, `neon\E.md` để đối chiếu liên gói và kết luận phát hành v1.0 theo K48.

### 2.2. Diff sửa của gói F (`git diff 37a80b6 5b1328a`)
- Đã đọc trọn dòng-theo-dòng toàn bộ 14 file code/test/config gói F đổi trong diff ngoài `docs/` và `*.md` (+176/−28 SP trên 4 file; +665/−24 test trên 10 file), cộng 3 file markdown/skill của quy trình PR:
  - `.dependency-cruiser.cjs`, `.github/ISSUE_TEMPLATE/task.yml`, `tools/auto-wait-core.mjs`, `tools/auto-wait.mjs`, `tools/auto-wait-core.test.mjs`, `tools/notes-core.test.mjs`, `tools/review-hint-core.test.mjs`, `e2e/perf/probe.perf.ts`, `e2e/long-names.spec.ts`, `e2e/appointments.spec.ts`, `e2e/customer-ai-web.spec.ts`, `e2e/customer-policies.spec.ts`, `e2e/dialog-keyboard.spec.ts`, `e2e/trash.spec.ts`, `.claude/skills/auto-issues/SKILL.md`, `.claude/skills/review-pr/SKILL.md`, `.github/pull_request_template.md`.

### 2.3. Các file trong `common\files-F.txt` (99 file)
- **Đã đọc trọn từng dòng (44 file — toàn bộ file sản phẩm, cấu hình, công cụ, hook, script và các file lõi `e2e/`):**
  - Cấu hình & hook & CI (15): `.claude/hooks/handoff-context.mjs`, `.claude/hooks/review-pr-hint.mjs`, `.dependency-cruiser.cjs`, `.githooks/pre-push`, `.github/ISSUE_TEMPLATE/config.yml`, `.github/ISSUE_TEMPLATE/task.yml`, `.github/workflows/ci.yml`, `apps/desktop/vite.config.ts`, `eslint.config.js`, `package.json`, `packages/ui/scripts/check-tokens.ts`, `playwright.config.ts`, `playwright.guide.config.ts`, `playwright.perf.config.ts`, `pnpm-workspace.yaml`, `vitest.config.ts`.
  - Công cụ trong `tools/` (27 file sản phẩm + `tools/auto-wait-core.test.mjs`): `auto-wait-core.mjs`, `auto-wait.mjs`, `auto-wait-core.test.mjs`, `bootstrap.ps1`, `codemap-core.mjs`, `codemap.mjs`, `eval-ai-core.mjs`, `eval-ai.mjs`, `handoff.mjs`, `load-data-core.mjs`, `load-data.mjs`, `merge-pr.mjs`, `notes-core.mjs`, `notes-for.mjs`, `pr-core.mjs`, `pr-status.mjs`, `retro-core.mjs`, `retro.mjs`, `review-hint-core.mjs`, `session-core.mjs`, `session-end.ps1`, `session-io.mjs`, `session-start.ps1`, `size-report-core.mjs`, `size-report.mjs`, `status.mjs`, `ts-hooks-core.mjs`, `ts-hooks.mjs`.
  - Lõi E2E & perf & guide (10): `e2e/anchor.ts`, `e2e/fixtures.ts`, `e2e/guide/check.guide.ts`, `e2e/guide/links.ts`, `e2e/perf/probe.perf.ts`, `e2e/perf/stats.ts`, `e2e/seeded-snapshot.ts`, `e2e/serve.mjs`, `e2e/support.ts`, cùng `e2e/long-names.spec.ts`, `e2e/full-cycle.spec.ts`, `e2e/chart.spec.ts`.
- **Chưa đọc từng dòng (và lý do):**
  - 12 file unit test còn lại trong `tools/*.test.mjs` (đã chạy toàn bộ bằng Vitest: 12/13 file `403/403` xanh, riêng `tools/session-end.test.mjs` chỉ lỗi `git clone` trong sandbox Windows; `common\baseline.md` xác nhận `130/130` file / `4 493` test xanh ngoài sandbox).
  - 30 file `e2e/*.spec.ts` còn lại không nằm trong diff lượt 6 (đã kiểm tổng thể bằng `git grep` tìm `.skip`/`.fixme`/`.only`/`waitForTimeout`/`machineClock`/`toBeTruthy`, kiểm `e2e/demo-data.spec.ts:65-105` quanh `waitForTimeout(6_000)` — có chủ đích chứng minh nút `Hủy` không kích hoạt nạp lại ngầm — và đọc các phần chạm diff ở `appointments.spec.ts`, `customer-ai-web.spec.ts`, `customer-policies.spec.ts`, `dialog-keyboard.spec.ts`, `trash.spec.ts`).

---

## 3. Kịch bản đã thử

| # | Kịch bản | Kết quả | ID |
|---|---|---|---|
| 1 | **Chuỗi xuyên gói 1** (`neon\F\probe-cross-chains.mjs`): mở `openAppData` với `StoragePort` giả lập → mở phiên ChatGPT web (`startChatGptWeb`) → thay DB bằng `importBackup` giữa chừng → dán kết quả hợp lệ từ phiên web cũ (`saveChatGptAnswer`) → xóa mềm KH → giữ `save` treo → gọi `purgeTrash` + `closeAfterSaving` đồng thời | `saveChatGptAnswer` trả `discarded` (0 bản ghi AI lọt sang DB mới); `closeAfterSaving` chờ xong toàn bộ `purgeTrash` + `save` rồi mới gọi `port.close()` (`backup -> backup -> save -> save -> backup -> save -> save -> destroy`). Đạt. | — |
| 2 | **Chuỗi xuyên gói 2** (`neon\F\probe-cross-chains.mjs`): tạo team/RE/IS có tên bắt đầu bằng `=HYPERLINK(...)`, `+`, `-`, `@`, `\t=` → tạo KH → ghi `MET` lùi ngày trước `created_at` (giữ nhóm N4) → ghi `MET` N4→N2 (RF) → tạo lịch `Dự kiến` tương lai → nộp & phát hành HĐ tháng 9 rồi sửa 8d lùi sang tháng 8 → bàn giao KH sang RE2 → xóa mềm → `exportBackup` → `importBackup` → `restoreCustomer` → đối chiếu `kpiTiles` / `teamCompare` / `reportRows` tháng 8 & 9 + xuất `.xlsx` kiểm mọi ô | Chỉ số khớp 100% giữa 3 màn (`Sep RF=1`, `Sep issued=0`, `Aug issued=1 / 380M`); lịch tương lai chuyển RE2, lịch `MET`/HĐ cũ giữ RE1 sau vòng backup/restore; 4 sheet `.xlsx` có **0 ô `Formula`** (ExcelJS ghi kiểu `String` `<c t="s">`). Đạt. | — |
| 3 | **Chuỗi xuyên gói 3** (`neon\F\probe-cross-chains.mjs`): ghi chú KYC → `mockExtractionOutput` → xác nhận 3 dữ kiện → chạy `analyseCustomer` (`ACCEPTED`) → thêm ghi chú mâu thuẫn (`markKycConflict`) → `analyseCustomer` bị chặn `CONFLICT_RESOLUTION` → `resolveKycConflict(..., material: true)` → bản phân tích cũ chuyển `STALE` → chạy lại AI (`CURRENT` + `STALE`) → `exportBackup` → `importBackup` | Toàn chuỗi khớp hợp đồng `domain` ↔ `db` ↔ `ai` ↔ `app-data`; cả 2 bản ghi AI sống sót qua vòng backup. Đạt. | — |
| 4 | **Chuỗi xuyên gói 4** (`neon\F\probe-cross-chains.mjs`): tạo lịch hẹn → `rescheduleAppointment` tạo lịch con `a2` → xóa mềm lịch cũ `a1` → `previewPurge` & `purgeTrash` → xóa mềm `a2` → `previewPurge` & `purgeTrash` → `exportBackup` → `importBackup` → so `countRecords` với `readTables` | `a1` được giữ trong `kept` (`by.kind='rescheduled'`) khi `a2` còn sống; sau khi xóa `a2` cả 2 lịch được dọn sạch; `countRecords === readTables` qua vòng backup. Đạt. | — |
| 5 | **Kiểm sống `metRows()` của DR6-177 trên giao diện thật** (`neon\F\probe-cross-ui.mjs`, Playwright + Edge headless phục vụ `apps/desktop/dist` qua `127.0.0.1`, chặn mọi request ngoài `127.0.0.1` và stub `window.open`): tạo KH tên `"Nguyễn Đã gặp"`, đặt lịch `Dự kiến` hôm nay → so bộ chọn cũ `hasText: 'Đã gặp'` với bộ chọn mới ở `e2e/perf/probe.perf.ts:210-215` | Bộ chọn cũ đếm nhầm (`oldCount: 1, falseHitInOld: 1`); bộ chọn mới theo `cellIndex = 6` (`Trạng thái`) bỏ qua chính xác (`newCount: 0, falseHitInNew: 0`) trong khi hàng KH đang hiển thị (`custRowCount: 1`). Đạt. | — |
| 6 | **Kiểm `tools/pr-core.mjs` sau `gh pr close` + `gh pr reopen`** (`neon\F\probe-tools-and-contracts.mjs` H1a/H1b/H1c): dựng `statusCheckRollup` gồm `[oldVerify(job 1001), oldExe(SKIPPED), freshVerify(job 2001), freshExe(SUCCESS)]` và biến thể `[oldVerify, oldE2e(FAILURE), freshVerify, freshExe(SUCCESS)]`, so sánh `verifyRunId`, `mergeBlockers` với `auto-wait-core.mjs` (`ciState(..., { since })`) | `auto-wait --since` báo `CI green`, nhưng `verifyRunId` trả job cũ `1001`, và `mergeBlockers` vẫn chặn `"Build portable exe was skipped…"` (H1b) hoặc `"CI not green…: 1 failed, 0 pending"` (H1c). | **NER6-F1** |
| 7 | **Kiểm biên `tools/auto-wait-core.mjs`** (`neon\F\probe-tools-and-contracts.mjs` H2a/H2b/H2c): (a) `statusCheckRollup` rỗng (hoặc chỉ có check `SKIPPED`) kèm workflow run `pull_request` kết thúc `startup_failure` / `failure`; (b) hai run `pull_request` cùng giây `created_at` với `id: 10` (`failure`) đứng trước `id: 11` (`success`) | (a) `ciState` trả sớm `{ done: false, text: 'no checks yet' }` mà không gọi `runs()`, treo tới hết timeout kể cả khi truyền `--since`; (b) `newestRunOfPr` chọn nhầm run cũ `id: 10` và báo `CI red` theo thứ tự mảng. | **NER6-F2** |
| 8 | **Kiểm quy tắc `.dependency-cruiser.cjs` & `eslint.config.js`** (`neon\F\probe-deps-and-eslint.mjs`): chạy `cruise()` thật toàn repo (0 vi phạm, 354 module / 1 582 cạnh), gọi `validateDependency()` với các cạnh giả định `packages/db`, `packages/ui`, `apps/desktop/src` → `node_modules/vitest` và `apps/desktop/src` → `packages/domain/src/golden/kyc.fixture.ts`; kiểm ESLint với `import * as pw from '@playwright/test'` | ESLint chặn đúng `import * as pw` (`no-restricted-imports`); nhưng `.dependency-cruiser.cjs` cho qua (`valid: true`) cả 4 cạnh sản phẩm → `vitest` / `*.fixture.ts` trái với hợp đồng ghi ở dòng 4–5. | **NER6-F3** |
| 9 | **Kiểm `e2e/perf/stats.ts`** (`neon\F\probe-tools-and-contracts.mjs` H4): gọi `compareRuns(base, next)` và `markdownTable(next, base)` khi `base.ops` có thao tác `dropped.op` bị thiếu ở `next.ops` | `compareRuns` giữ `dropped.op` (2 phần tử), nhưng `markdownTable` chỉ lặp `run.ops` nên `dropped.op` biến mất im lặng khỏi bảng Markdown. | **NER6-F4** |
| 10 | **Kiểm bloat toàn repo** (`neon\F\probe-bloat.mjs`, `tools/size-report.mjs`, `tools/codemap.mjs --check`, `check-tokens.ts`, `tsc --noEmit --noUnusedLocals --noUnusedParameters` trên cả 6 project): quét export không dùng, biến/tham số thừa, dependency npm & crate Rust, CSS token, rò rỉ trong `apps/desktop/dist/assets/index-*.js` | 0 lỗi `tsc --noUnused*`, 0 vi phạm `codemap`/`check-tokens`/`depcruise`, 0 dep npm/Rust thừa, 0 CSS token thừa, 0 rò rỉ `vitest`/`test-support`/`zod/v4/classic`/`load-data` trong bundle. 4 hằng runtime chỉ dùng nội bộ file định nghĩa (`AI_MODES`, `AI_OPENCODE_PLANS`, `AI_ANALYSIS_MODES`, `EVIDENCE_LEVELS`) và ~93 export kiểu (đã ghi nhận các lượt trước — xem mục 6.1). | — |
| 11 | **Đo hiệu năng độc lập trong Node v24.20.0 trên `load-2026-10-12-seed6.p2cbackup`** (`neon\F\probe-perf.mjs` + `neon\F\probe-mock-cold.mjs`) & đối chiếu toàn bộ số exe trong `common\baseline.md` với mốc `#656`, `G7`, lượt 5 và ngưỡng `docs/metrics/phase-6.md` | Mọi thao tác trên exe trong `baseline.md` đạt ngưỡng `phase-6.md` (0 ô ❌, 0 dòng ⚠️); trong Node: `mockExtractionOutput` chạy nguội lần đầu (173 ký tự, 9 tiến trình Node mới) **27,53 ms** (baseline DR6-165: 28,5 ms), toàn bộ 2 292 ghi chú RE **23,35 ms** (1 220 đề xuất); `purgeTrash` 113 dòng **90,65 ms**, 1 313 dòng **120,37 ms** (≤ 500 ms). | — |

---

## 4. Phát hiện mới

### `NER6-F1`

- **ID:** `NER6-F1`
- **Mức:** Low
- **Trục:** C
- **Vị trí:** `tools/pr-core.mjs:86-89, 163, 202-209`, `tools/session-core.mjs:101-113`
- **Tình trạng:** `CONFIRMED`
- **Liên quan:** DR6-176 / T-369 (`#1056`) / quy trình `gh pr close` + `gh pr reopen` trong `.claude/skills/auto-issues/SKILL.md` · có từ trước, lộ rõ sau T-369
- **Mô tả:** `merge-pr` (`tools/pr-core.mjs:170, 196, 207, 221`) và `auto-issues` §4 hướng dẫn chạy `gh pr close` + `gh pr reopen` để kích lại CI trên cùng một head SHA (khi thêm muộn nhãn `build-exe`, thiếu chú thích `Tested base`, đổi base sang `main`, hoặc chạy lại sau lỗi tạm). Khi đóng/mở lại trên cùng head, `statusCheckRollup` của GitHub giữ cả các check của run cũ lẫn check của run mới (`[...oldChecks, ...freshChecks]`, đúng như mô hình test của chính repo tại `tools/auto-wait-core.test.mjs:294, 346`). Tuy nhiên trong khi `auto-wait-core.mjs` đã được T-369 sửa để lọc theo run mới nhất (`runOf(c) === String(own.id)`), thì `pr-core.mjs` vẫn đọc toàn bộ mảng bằng `.find(...)` và `checkCounts(rollup)`:
  1. `verifyRunId(rollup)` (`tools/pr-core.mjs:87`) trả về job id của check `Verify` **đầu tiên** (run cũ), khiến `loadTestedBase` (`tools/pr-status.mjs:48`) đọc annotations của run cũ (thiếu hoặc lạc hậu `Tested base`);
  2. `mergeBlockers` (`tools/pr-core.mjs:203-208`) dùng `rollup.find((c) => c.name === EXE_CHECK)` nên dính check `Build portable exe` cũ có `conclusion: 'SKIPPED'` thay vì check mới `SUCCESS`, tiếp tục chặn `"Build portable exe was skipped: push again, or gh pr close + gh pr reopen, so CI builds it."` dù vừa làm đúng lệnh đó và `auto-wait ci --since` vừa trả `CI green`;
  3. `checkCounts(rollup)` (`tools/pr-core.mjs:163`, `tools/session-core.mjs:101-113`) cộng cả check `FAILURE` từ run cũ trước khi đóng/mở lại, nên `mergeBlockers` tiếp tục chặn `"CI not green on head ...: 1 failed, 0 pending."` ngay sau khi `auto-wait ci --since` đã báo xanh.
- **Tái hiện / bằng chứng:** Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\F\probe-tools-and-contracts.mjs` (mục H1a/H1b/H1c):
  - `H1a`: `verifyRunId([oldVerify(job 1001), oldExe(SKIPPED), freshVerify(job 2001), freshExe(SUCCESS)])` → `'1001'` (lẽ ra `'2001'`).
  - `H1b`: trên cùng PR có nhãn `build-exe`, `ciState(basePr, { since, runs })` trả `{ done: true, code: 0, text: 'CI green @abc1234' }`, nhưng `mergeBlockers(basePr, ctx)` trả `['Build portable exe was skipped: push again, or gh pr close + gh pr reopen, so CI builds it.']`.
  - `H1c`: trên PR từng đỏ `e2e` ở run cũ `100` rồi đóng/mở lại xanh ở run `200`, `ciState(..., { since })` trả `{ done: true, code: 0, text: 'CI green @abc1234' }`, nhưng `mergeBlockers` trả `['CI not green on head abc1234: 1 failed, 0 pending.']`.
- **Cùng mẫu:** Đã `git grep -n "statusCheckRollup" tools/`. `tools/auto-wait-core.mjs` đã lọc theo run mới khi có `--since`; các nơi còn lại cùng dùng toàn bộ `statusCheckRollup` không gom theo run mới nhất là `tools/pr-core.mjs:87, 163, 203`, `tools/pr-status.mjs:48, 161` và `tools/status.mjs:41`.
- **Ảnh hưởng:** Khi quy trình tự động hoặc người dùng làm đúng thông báo lỗi của `merge-pr` (`gh pr close` + `gh pr reopen`), `auto-wait ci --since` báo xanh nhưng `merge-pr` / `pr-status` vẫn bị kẹt bởi check cũ của cùng head, buộc phải đẩy commit rỗng mới đổi được head SHA. Chỉ ảnh hưởng công cụ phát triển trong `tools/`, không ảnh hưởng sản phẩm desktop.
- **Chặn phát hành:** Không (Low trục C ở công cụ repo theo K48; đề xuất vào sổ `[sau v1.0]`).
- **Đề xuất:** Lọc `statusCheckRollup` lấy các check thuộc run id lớn nhất (hoặc kiểm theo run `pull_request` mới nhất của head giống `auto-wait-core.mjs`, hoặc gom theo `name` giữ phần tử có job id lớn nhất) trước khi gọi `checkCounts`, `verifyRunId` và kiểm tra `EXE_CHECK` trong `pr-core.mjs` / `pr-status.mjs`. Cỡ ước lượng: ≈ 20 dòng SP / ≈ 40 dòng test.

---

### `NER6-F2`

- **ID:** `NER6-F2`
- **Mức:** Low
- **Trục:** E
- **Vị trí:** `tools/auto-wait-core.mjs:128-137, 180-185`
- **Tình trạng:** `CONFIRMED`
- **Liên quan:** DR6-176 / T-369 (`#1056`) / T-373 (`#1061`) / T-378 (`#1103`) · mới / còn sót sau đợt sửa `auto-wait-core.mjs`
- **Mô tả:** Hai khe hở biên còn lại trong `ciState` và `newestRunOfPr`:
  1. **Treo tới timeout khi workflow lỗi trước khi tạo check (`tools/auto-wait-core.mjs:180-185`):** Khi `checkCounts(rollup)` ra `pass + fail + pending === 0` (tức `statusCheckRollup` rỗng, hoặc chỉ chứa check `SKIPPED` cũ), `ciState` kiểm tra `docsOnly` rồi trả sớm `{ done: false, text: 'no checks yet @<head>' }` mà **không gọi `runs()`**. Nếu PR code làm hỏng cú pháp `.github/workflows/ci.yml` (`conclusion: 'startup_failure'`) hoặc run `pull_request` kết thúc `failure`/`cancelled` trước khi bất kỳ job nào đăng check run, `auto-wait ci` (cả khi có lẫn không có `--since`) không bao giờ đọc thấy run đã kết thúc và chờ vô ích tới hết timeout (30 phút mặc định), phá mục đích của T-373 (*"A run that failed is red even with no red check of it on the head yet: waiting for one could last until the timeout"*).
  2. **So sánh cùng giây phụ thuộc thứ tự mảng (`tools/auto-wait-core.mjs:136`):** `newestRunOfPr` chọn run mới nhất bằng `Date.parse(a.created_at) >= Date.parse(b.created_at)`. Vì trường `created_at` của GitHub Actions API có độ phân giải 1 giây (ISO giây nguyên), nếu hai run `pull_request` cùng nhánh được tạo trong cùng một giây UTC (vd. hủy + chạy lại tức thì), `reduce` luôn giữ phần tử đứng trước trong mảng mà không so sánh `id`, nên thứ tự mảng đổi ngược kết quả xanh/đỏ.
- **Tái hiện / bằng chứng:** Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\F\probe-tools-and-contracts.mjs` (mục H2a/H2b/H2c):
  - `H2a`: `ciState(emptyRollupPr, { files, runs: () => [startupFailRun] })` → `{ done: false, text: 'no checks yet @abc1234' }` (cả với `since` và với `conclusion: 'failure'`).
  - `H2c`: `statusCheckRollup` chỉ có `Build portable exe: SKIPPED` → `checkCounts` ra `{ pass: 0, fail: 0, pending: 0 }`, `ciState` trả `{ done: false, text: 'no checks yet @abc1234' }` bỏ qua `startup_failure`.
  - `H2b`: với `sameSecOld(id:10, failure)` và `sameSecNew(id:11, success)` cùng `created_at: '2026-11-05T10:01:00Z'`, mảng `[old, new]` cho `{ done: true, code: 1, text: 'CI red @abc1234' }`, trong khi mảng `[new, old]` cho `{ done: true, code: 0, text: 'CI green @abc1234' }`.
- **Cùng mẫu:** `tools/auto-wait-core.mjs` là nơi duy nhất gọi `newestRunOfPr` và duyệt Actions runs cho `auto-wait`.
- **Ảnh hưởng:** Khi một PR sửa workflow bị `startup_failure`, phiên chờ CI treo 30 phút thay vì dừng ngay với mã thoát `EXIT.look` / `EXIT.bad`. Trường hợp 2 hiếm gặp hơn nhưng bất định nếu API trả thứ tự tăng dần. Chỉ ảnh hưởng công cụ CI trong `tools/`.
- **Chặn phát hành:** Không (Low trục E ở công cụ repo theo K48; đề xuất vào sổ `[sau v1.0]`).
- **Đề xuất:** (1) Ở nhánh `pass + fail + pending === 0` khi không phải `docsOnly`, đọc `runs()` kiểm tra `newestRunOfPr(pr, all, since)`: nếu đã `completed` với `conclusion` lỗi (`failure`, `startup_failure`, `cancelled`…), dừng ngay với `EXIT.bad` / `EXIT.look` thay vì trả `no checks yet`; (2) trong `newestRunOfPr` thêm khóa phụ `a.id > b.id` khi `Date.parse(a.created_at) === Date.parse(b.created_at)`. Cỡ ước lượng: ≈ 12 dòng SP / ≈ 30 dòng test.

---

### `NER6-F3`

- **ID:** `NER6-F3`
- **Mức:** Low
- **Trục:** T
- **Vị trí:** `.dependency-cruiser.cjs:3-7, 34-63`
- **Tình trạng:** `CONFIRMED`
- **Liên quan:** DR6-167 / T-365 (`#1066`) / T-375 (`#1086`) · mới sau đợt sửa gần đây
- **Mô tả:** Chú thích đầu file `.dependency-cruiser.cjs:4-5` ghi rõ hợp đồng cổng `pnpm lint:deps`:
  > *"Test files, wherever they are: tests, and the test-support modules only tests import. They may use vitest; no other file may."*
  Tuy nhiên, trong toàn bộ 9 rule `forbidden` của `.dependency-cruiser.cjs`, **không có rule nào cấm file sản phẩm import trực tiếp `vitest`** (hoặc thư viện test nói chung):
  - `packages/domain` và `packages/ai` chỉ được bảo vệ gián tiếp nhờ hai rule danh sách trắng (`domain-is-pure` và `ai-only-on-domain-and-zod`);
  - `packages/db`, `packages/ui`, và `apps/desktop/src` chỉ bị chặn import `TEST_FILES` (`*.test.ts(x)` và `*/test-support.ts`), hoàn toàn **không bị chặn** nếu một file sản phẩm import trực tiếp `'vitest'`;
  - Ngoài ra `TEST_FILES` (`.dependency-cruiser.cjs:7`) chỉ khớp `(\.test\.tsx?|/test-support\.ts)$`, không chặn file sản phẩm import `*.fixture.ts` (như `packages/domain/src/golden/kyc.fixture.ts`, vốn được `tools/size-report-core.mjs` xếp là `test`).
  Hiện tại ở `5b1328a`, chưa có file sản phẩm nào vi phạm (`git grep "from 'vitest'"` trả 0 file sản phẩm và `dist/assets/index-*.js` không chứa `vitest`), nhưng cổng `pnpm lint:deps` không thực thi đúng hợp đồng đã ghi.
- **Tái hiện / bằng chứng:** Chạy `node C:\workspace\neon-r6\neon\F\probe-deps-and-eslint.mjs` dùng trực tiếp `validateDependency` của `dependency-cruiser` trên bộ rule đã chuẩn hóa từ `.dependency-cruiser.cjs`:
  - `packages/db/src/customers.ts` → `node_modules/vitest/dist/index.js`: `valid=true`, `rules=[]`
  - `packages/ui/src/components/Button.tsx` → `node_modules/vitest/dist/index.js`: `valid=true`, `rules=[]`
  - `apps/desktop/src/App.tsx` → `node_modules/vitest/dist/index.js`: `valid=true`, `rules=[]`
  - `apps/desktop/src/App.tsx` → `packages/domain/src/golden/kyc.fixture.ts`: `valid=true`, `rules=[]`
  - Đối chứng: `apps/desktop/src/App.tsx` → `packages/ai/src/test-support.ts` bị chặn đúng (`valid=false`, `['test-files-only-in-tests']`).
- **Cùng mẫu:** Đã kiểm toàn bộ `.dependency-cruiser.cjs` và `eslint.config.js` (riêng `eslint.config.js` đã chặn `@playwright/test` đúng cho cả `import * as` lẫn named import).
- **Ảnh hưởng:** Nếu về sau một PR kéo nhầm `import { ... } from 'vitest'` vào `packages/db`, `packages/ui` hoặc `apps/desktop/src` (hay import file `*.fixture.ts` vào `apps/desktop`), `pnpm lint:deps` vẫn xanh và có thể kéo phụ thuộc test vào bundle web hoặc làm gãy build.
- **Chặn phát hành:** Không (Low trục T theo K48; hiện 0 file sản phẩm vi phạm; đề xuất vào sổ `[sau v1.0]`).
- **Đề xuất:** Thêm rule `no-vitest-in-product` (`from: { pathNot: TEST_FILES }`, `to: { path: '(^|/)node_modules/vitest/' }`) và bổ sung `\.fixture\.ts` vào `TEST_FILES` (hoặc chặn riêng `\.fixture\.ts$` từ file không phải test) trong `.dependency-cruiser.cjs`. Cỡ ước lượng: ≈ 10 dòng cấu hình.

---

### `NER6-F4`

- **ID:** `NER6-F4`
- **Mức:** Nit
- **Trục:** C
- **Vị trí:** `e2e/perf/stats.ts:102-119, 139-170`
- **Tình trạng:** `CONFIRMED`
- **Liên quan:** có từ trước (T-218), lượt 1–5 chưa nêu
- **Mô tả:** `compareRuns(base, next)` (`e2e/perf/stats.ts:115-117`) chủ đích giữ lại cả những thao tác chỉ tồn tại ở `base.ops` mà không còn trong `next.ops` (`{ name, unit, base, worse: false }`). Nhưng `markdownTable(run, base)` (`e2e/perf/stats.ts:143`) chỉ duyệt `Object.entries(run.ops)`, nên mọi thao tác nền bị thiếu hoặc đổi tên trong lần đo mới biến mất im lặng khỏi bảng Markdown so sánh mà không có dòng nào báo thiếu.
- **Tái hiện / bằng chứng:** Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\F\probe-tools-and-contracts.mjs` (mục H4): `compareRuns(rBase, rNext)` trả 2 phần tử `['a', 'dropped.op']`, nhưng `markdownTable(rNext, rBase).includes('dropped.op')` trả `false`.
- **Cùng mẫu:** `e2e/perf/stats.ts` là nơi duy nhất dựng bảng so sánh perf.
- **Ảnh hưởng:** Rất nhỏ — nếu một thay đổi ở `e2e/perf/probe.perf.ts` vô tình bỏ hoặc đổi tên một thao tác đo, bảng Markdown tổng kết không lộ dòng bị rớt (dù người xem kỹ số dòng có thể nhận ra).
- **Chặn phát hành:** Không (Nit trục C theo K48; đề xuất vào sổ `[sau v1.0]`).
- **Đề xuất:** Khi có `base`, nối thêm các dòng chỉ có trong `base.ops` vào `rows` trong `markdownTable` với các cột lần chạy mới là `—` (giống đúng ý đồ của `compareRuns`). Cỡ ước lượng: ≈ 8 dòng SP / ≈ 12 dòng test.

---

## 5. Phân tích Bloat & Hiệu năng (toàn codebase ở SHA `5b1328a`)

### 5.1. Bloat (toàn codebase)

#### A. Bức tranh quy mô mã nguồn (`size-report.mjs --compare docs/metrics/phase-6-baseline/size.json` & `baseline.md`)
| Gói | SP (`5b1328a`) | Δ so `37a80b6` (L5) | Δ so `b139d8a` | Test (`5b1328a`) | Δ so L5 | Sinh | Tổng file |
|---|---:|---:|---:|---:|---:|---:|---:|
| A. Lõi dữ liệu | 8 781 | +33 | +778 | 15 965 | +160 | 341 | 104 |
| B. File và Rust | 2 465 | +8 | +480 | 5 762 | +162 | 0 | 21 |
| C. AI | 6 610 | +30 | +1 890 | 8 262 | +60 | 0 | 65 |
| D. Màn nhập liệu | 8 230 | +96 | +993 | 3 271 | +177 | 0 | 89 |
| E. Lịch hẹn, chỉ số, quản lý | 8 466 | +194 | +1 102 | 5 024 | +324 | 0 | 52 |
| F. Xuyên gói, bloat/perf, công cụ | 5 034 | +148 | +2 127 | 19 068 | +641 | 4 628 | 100 |
| **Tổng** | **39 586** | **+509 (+1,30%)** | **+7 370** | **57 352** | **+1 524 (+2,73%)** | **4 969** | **431 (0 chưa xếp)** |

#### B. Kiểm tra phình / mã thừa / phụ thuộc / bundle (`probe-bloat.mjs`, `tsc`, `check-tokens`, `codemap`)
| Hạng mục kiểm | Công cụ / Probe | Kết quả ở `5b1328a` | Nhận xét |
|---|---|---|---|
| Biến cục bộ & tham số không dùng | `tsc --noEmit --noUnusedLocals --noUnusedParameters` trên cả 6 `tsconfig.json` (`domain`, `db`, `ai`, `ui`, `desktop`, `e2e`) | **0 lỗi** (6/6 exit 0) | Sạch hoàn toàn |
| Export không được import ngoài file định nghĩa | `neon\F\probe-bloat.mjs` + `git grep` toàn repo | **97** export chưa có file khác import: **93 là TS type/interface** (xóa hết khi biên dịch), **4 là hằng runtime** (`packages/ai/src/schema.ts:29 AI_MODES`, `packages/ai/src/settings.ts:17 AI_OPENCODE_PLANS`, `packages/db/src/schema.ts:330 AI_ANALYSIS_MODES`, `packages/domain/src/evidence-level.ts:7 EVIDENCE_LEVELS`) — **cả 4 đều dùng ngay trong file của mình** để sinh kiểu/enum (`typeof ...[number]`) và đã được ghi nhận các lượt trước | Không có hàm / hằng chết mới nào ở lượt 6 |
| Export sản phẩm chỉ test dùng | `neon\F\probe-bloat.mjs` | **52** export ở file sản phẩm không thuộc `tools/` (34 giá trị, 18 kiểu) — chủ yếu là seam test / hàm tham chiếu golden (`stageSnapshot`, `policyMetrics`, `isMaterialChange`, `customRangeMaxEnd`…) đã được kiểm qua các lượt trước | Không phát sinh seam thừa đáng kể ở diff lượt 6 |
| Bản đồ export (`CLAUDE.md`) | `node tools/codemap.mjs --check` | `Export maps are up to date.` (exit 0) | Khớp 100% |
| Ranh giới phụ thuộc & vòng lặp | `dependency-cruiser` (`.dependency-cruiser.cjs`) | **0 vi phạm** (354 module, 1 582 dependency) | Lưu ý khe hở rule `vitest` đã nêu ở `NER6-F3` |
| Phụ thuộc npm & crate Rust | `neon\F\probe-bloat.mjs` rà toàn bộ 5 `package.json` và `Cargo.toml` | **0** gói npm hoặc crate Rust không dùng | Gọn; `exceljs` và `echarts` đều tách chunk động |
| CSS token & token-guard | `neon\F\probe-bloat.mjs` + `check-tokens.ts` | `tokens.css`: **0/48** chưa dùng; `theme.css`: **0/46** chưa dùng; `check-tokens.ts`: **0 vi phạm** | Sạch hoàn toàn |
| Rò rỉ trong bundle web | `neon\F\probe-bloat.mjs` quét `apps/desktop/dist/assets/index-*.js` | Không thấy `vitest`, `test-support`, `zod/v4/classic`, `load-data` | Tree-shaking sạch |
| Cỡ bundle web & exe (`baseline.md`) | `pnpm build:exe` & `size-report.mjs` | Tổng JS/CSS: **2 369 229 B** (gzip **700 524 B**), tăng **+2 773 B (+0,12%)** thô / **+763 B (+0,11%)** gzip so lượt 5 (`index.js` +2 681 B, `index.css` +92 B; `chart.js`, `exceljs.min.js`, `rolldown-runtime.js` và 19 asset khác +0 B). File `project2c.exe`: **5 649 408 B** (**+0 B** so lượt 5 và G7) | Tăng rất nhỏ, tương xứng với diff sửa |

#### C. Đánh giá bloat của diff sửa lượt 6 (`37a80b6..5b1328a`)
- Tổng diff code + test + config ngoài `docs/` và `*.md`: **61 file, +2 269 / −236** (`baseline.md`); tính thêm 6 file `*.md` ngoài `docs/` (skills, PR template, `CLAUDE.md`) là **67 file, +2 345 / −268**.
- Các cụm tăng lớn nhất đều nằm đúng phạm vi sửa có chủ đích:
  1. `apps/desktop/src/routes/trash-view.ts` (+177/−25) + `trash-view.test.ts` (+314/−9) + `SettingsTrash.tsx` (+61/−21): sửa DR6-160 (phân biệt nút `Khôi phục…` khi trùng tên KH/lịch/HĐ) và T-380 (`ownerParts` kèm ngày xóa). Tỉ lệ lớn nhất trong diff SP, nhưng logic thuần gọn, chia hàm rõ (`toldApart`, `ownerParts`, `rowTitle`, `disambiguate`).
  2. `tools/auto-wait-core.mjs` (+117/−12) + `auto-wait.mjs` (+34/−6) + `auto-wait-core.test.mjs` (+266/−22): sửa DR6-176 / T-373 / T-378 (`--since` theo dõi run mới nhất sau close/reopen).
  3. `packages/ui/src/token-guard.ts` (+82/−19) + `token-guard.test.ts` (+177) và `e2e/long-names.spec.ts` (+234/−10): sửa DR6-169 / DR6-170 / T-376.
- **Kết luận Bloat:** **Không có phát hiện Bloat chặn phát hành hay phình bất thường mới ở `5b1328a`.**

---

### 5.2. Hiệu năng (toàn codebase)

#### A. Đánh giá toàn bộ số đo trên exe thật (`common\baseline.md`, Home PC `DESKTOP-KDURKJP`, `5b1328a`)
Đối chiếu toàn bộ 35 thao tác của `e2e/perf`, mở lần đầu, mở lại và Dọn sạch Thùng rác trong `common\baseline.md` với 3 mốc cùng máy (`#656`, `G7`, lượt 5 `37a80b6`) và ngưỡng trong `docs/metrics/phase-6.md`:

| Nhóm đo (exe `5b1328a`) | Số đo trung vị (`5b1328a`) | Mốc `#656` | Mốc `G7` | Lượt 5 `37a80b6` | Ngưỡng `phase-6.md` | Đánh giá |
|---|---:|---:|---:|---:|---|---|
| Mở lần đầu → LCP (`first-open`, n=3) | **3 612 ms** | 3 663 ms | 3 420 ms | 3 535 ms | Không chậm hơn Phase 4 (`≤ 4 724 ms`) | ✅ Đạt (+2% so L5, trong luật nhiễu) |
| — trong đó `p2c:demo-seed` | **2 892 ms** | 3 060 ms | 2 847 ms | 2 800 ms | — | ✅ Ổn định (+3% so L5) |
| — trong đó `p2c:db-save` lần đầu | **151 ms** | 119 ms | 123 ms | 150 ms | — | Ghi chú: giữ nguyên so L5 (+1 ms); chênh so `#656`/`G7` (+28–32 ms) đã biết từ L5, `db.save` trong probe vẫn 147 ms ≤ 400 ms |
| Mở lại trên dữ liệu tải → LCP (`reopen`, n=3) | **688 ms** | — | 617 ms | 710 ms | Trong luật nhiễu G7 (`≤ 740 ms`) | ✅ Đạt (−22 ms so L5) |
| `app.open-data` (dữ liệu tải 14,1 MB) | **364 ms** | 387 ms | 320 ms | 330 ms | ≤ 600 ms | ✅ Đạt (0 ⚠️) |
| `backup.read` (16 MB JSON) | **979 ms** | 835 ms | 975 ms | 983 ms | ≤ 2 000 ms | ✅ Đạt (−4 ms so L5; +4 ms so G7) |
| `backup.import` | **44 ms** | 43 ms | 44 ms | 50 ms | ≤ 500 ms | ✅ Đạt |
| `backup.export` | **427 ms** | 438 ms | 435 ms | 438 ms | ≤ 1 000 ms | ✅ Đạt |
| `db.save` (n=15) | **147 ms** | 151 ms | 148 ms | 150 ms | ≤ 400 ms | ✅ Đạt |
| 6 màn `reload.*` (`overview`..`settings`) | **281–406 ms** | 283–398 ms | 280–395 ms | 285–407 ms | < 500 ms | ✅ Đạt cả 6 màn (đều ≤ L5) |
| 19 thao tác tương tác UI (`appointments.*`, `customers.*`, `customer.*`, `overview.*`, `reports.*`, `trash.*`) | **4–33 ms** | 2–34 ms | 2–33 ms | 2–33 ms | < 200 ms | ✅ Đạt cả 19 thao tác (0 ⚠️) |
| `reports.export-excel` | **27 ms** | 20 ms | 25 ms | 21 ms | ≤ 500 ms | ✅ Đạt (trong giới hạn +10 ms nhiễu) |
| `appointments.next-month` / `next-year` | **109 / 107 ms** | 101 / 107 ms | 112 / 109 ms | 111 / 108 ms | ≤ 300 ms; `Năm − Tháng ≤ 50 ms` | ✅ Đạt (`Năm − Tháng = −2 ms`) |
| `memory.js-heap` | **16,8 MB** | 16,5 MB | 16,7 MB | 16,7 MB | ≤ 21 MB | ✅ Đạt (+0,1 MB so L5) |
| Dọn sạch Thùng rác trên exe (113 dòng, 11i→11j) | **120,5 ms** | — | 130,5 ms | 128,0 ms | ≤ 500 ms (K30) | ✅ Đạt (nhanh hơn cả G7 và L5; DB thu gọn 14,10 → 13,44 MB) |

- **Lưu ý nhỏ không phải lỗi:** `customer.ai-history` trung vị 10 ms (min 2, max 11) so với 2 ms ở L5/G7, nhưng độ chênh tuyệt đối chỉ +8 ms (< 10 ms theo luật nhiễu `e2e/perf/stats.ts:95`) và thấp gấp 20 lần ngưỡng 200 ms. Tổng cộng **0 ô ❌ và 0 dòng ⚠️** trên cả 3 bảng so sánh.

#### B. Đo độc lập trong Node (`v24.20.0`, `neon\F\probe-perf.mjs` & `neon\F\probe-mock-cold.mjs`)
Điều kiện đo: chạy trên `C:\workspace\neon-r6\common\load\load-2026-10-12-seed6.p2cbackup` (`tables` sha256 `e256e4f18699f4a4e494b59a92ef46865eb4d2c9887f4ff1e7a6b872b4b345a2`, trùng khớp tuyệt đối baseline), Node `v24.20.0`, không chạy tác vụ nặng song song ngoài phiên review.

| Thao tác đo trong Node (`5b1328a`) | Số lần | Trung vị | Min – Max | Tham chiếu / Ngưỡng |
|---|---:|---:|---:|---|
| `importBackup` (16 MB JSON → sql.js) | 5 | **817,1 ms** | 803,8 – 909,6 ms | — |
| `exportBackup` (14,1 MB DB → JSON) | 5 | **177,2 ms** | 175,7 – 178,7 ms | — |
| `readTables` (đủ 6 bảng, đọc nguội) | 5 | **71,36 ms** | 67,7 – 78,4 ms | — |
| `listAppointments` (10 255 lịch sống) | 5 | **45,33 ms** | 44,5 – 47,8 ms | — |
| `countRecords` | 11 | **4,78 ms** | 4,7 – 5,3 ms | — |
| `byName` sắp 10 255 lịch hẹn (sau T-363 `LATIN`) | 11 | **12,56 ms** | 12,5 – 12,6 ms | Không suy giảm sau DR6-158 |
| `periodMetrics` (Năm 2026) | 11 | **1,22 ms** | 1,1 – 1,5 ms | — |
| `teamCompare` (Năm 2026) | 11 | **2,71 ms** | 2,6 – 3,3 ms | — |
| `reportRows` (Năm 2026 / Tháng 10) | 11 | **7,73 / 6,00 ms** | — | — |
| `appointmentRows` (10 255 lịch) | 11 | **2,44 ms** | 2,3 – 3,0 ms | — |
| `monthGrid` (10/2026) / `yearGrid` (2026) | 21 | **0,56 / 0,25 ms** | — | — |
| `listAiAnalyses` (2 bản ghi) | 21 | **0,09 ms** | — | — |
| `mockExtractionOutput` toàn bộ 2 292 ghi chú RE (1 220 đề xuất) | 7 | **23,35 ms** | 21,9 – 25,1 ms | ~0,010 ms/ghi chú |
| `mockExtractionOutput` **lần đầu nguội** (ghi chú dài nhất 173 ký tự, 9 tiến trình Node mới — đo DR6-165 / R1) | 9 | **27,53 ms** | 27,07 – 28,33 ms | Baseline DR6-165: 28,5 ms ✅ |
| `buildReportWorkbook` (Năm 2026, ấm) | 5 | **7,52 ms** | — | — |
| Thùng rác 113 dòng: `listTrash` / `previewPurge` / `purgeTrash` (cả `VACUUM`) / `listTrash` sau | 5 | **23,84 / 0,94 / 90,65 / 1,10 ms** | `purge`: 88,9 – 95,2 ms | `baseline.md`: 24,1 / 0,9 / 86,2 / 2,1 ms; ≤ 500 ms ✅ |
| Thùng rác 1 313 dòng (+1 200 KH xóa): `listTrash` / `previewPurge` / `purgeTrash` (cả `VACUUM`) / `listTrash` sau | 5 | **135,09 / 6,45 / 120,37 / 0,60 ms** | `purge`: 119,3 – 123,7 ms | `baseline.md`: 135,7 / 6,2 / 117,6 / 0,6 ms; ≤ 500 ms ✅ |

- **Kết luận Hiệu năng:** **Đạt 100% các ngưỡng trong `docs/metrics/phase-6.md` và không có suy giảm nào so với `#656`, `G7`, lượt 5.**

---

## 6. Bảng đếm mức × trục & Kết luận phát hành v1.0

### 6.1. Bảng đếm riêng gói F

| Mức \ Trục | E | C | D | G | S | P | B | T | A | Tổng | Chặn (K48) | Không chặn |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** | 0 | 0 |
| Low | 1 (`F2`) | 1 (`F1`) | 0 | 0 | 0 | 0 | 0 | 1 (`F3`) | 0 | **3** | 0 | 3 |
| Nit | 0 | 1 (`F4`) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **1** | 0 | 1 |
| **Tổng F** | **1** | **2** | **0** | **0** | **0** | **0** | **0** | **1** | **0** | **4** | **0** | **4** |

- **Chặn phát hành ở gói F (theo K48):** **0** · **Không chặn:** **4** (`NER6-F1` Low/C, `NER6-F2` Low/E, `NER6-F3` Low/T, `NER6-F4` Nit/C).
- **Tỉ lệ `PLAUSIBLE` gói F:** **0 / 4 (0%)** — 4/4 `CONFIRMED`.

### 6.2. Tổng hợp toàn bộ 6 gói của `neon` (A–F ở SHA `5b1328a`)

| Gói | Critical | High | Medium | Low | Nit | Tổng | Chặn phát hành (K48) | Không chặn | `PLAUSIBLE` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| A. Lõi dữ liệu | 0 | 0 | 1 | 6 | 0 | **7** | **4** (`A1` Low/D, `A2` Med/D, `A5` Low/D, `A6` Low/S) | 3 | 0 |
| B. File và Rust | 0 | 0 | 0 | 2 | 1 | **3** | **0** | 3 | 0 |
| C. AI | 0 | 0 | 0 | 5 | 1 | **6** | **0** | 6 | 0 |
| D. Màn nhập liệu | 0 | 0 | 0 | 3 | 0 | **3** | **0** | 3 | 0 |
| E. Lịch hẹn, chỉ số, quản lý | 0 | 0 | 2 | 4 | 0 | **6** | **2** (`E1` Med/E, `E2` Med/E) | 4 | 0 |
| F. Xuyên gói, bloat/perf, công cụ | 0 | 0 | 0 | 3 | 1 | **4** | **0** | 4 | 0 |
| **Tổng 6 gói (A–F)** | **0** | **0** | **3** | **23** | **3** | **29** | **6** | **23** | **0 / 29 (0%)** |

Phân bố theo trục trên cả 6 gói (A–F): `E: 10 · C: 9 · D: 3 · G: 0 · S: 1 · P: 0 · B: 0 · T: 4 · A: 2` (tổng 29; ghi chú: `NER6-D1` Low/E và `NER6-E2` Medium/E có phần giao nhau ở nhóm lỗi tràn ngang tên dài trên hộp thoại/banner).

### 6.3. Kết luận phát hành v1.0 ở SHA `5b1328a`

- **Kết luận: `CHƯA SẴN SÀNG` cho phát hành v1.0 ở SHA `5b1328a`.**
- **Căn cứ theo K48:** Dù gói B, C, D, F cùng toàn bộ chỉ số hiệu năng, bloat, build exe và cổng tự động đều sạch không có điểm chặn phát hành, `neon` vẫn còn **6 phát hiện đề xuất chặn phát hành** đã `CONFIRMED` bằng tái hiện thực tế ở gói A và gói E:
  1. `NER6-A2` (Medium / D): `changeStageManually` cho phép tạo chuyển nhóm lùi ngày trước `MET` giữ nhóm khi đồng hồ lùi, làm DB hỏng bất biến Rule 4 vĩnh viễn không nhập lại được backup.
  2. `NER6-A1` (Low / D): `importBackup` chấp nhận KH `birth_date/gender = null` kèm mâu thuẫn `RE` trên `birthYear`/`gender`, dẫn tới bế tắc không thể giải quyết ở hộp 7d và khóa AI.
  3. `NER6-A5` (Low / D): `markKycConflict` và `importBackup` cho lọt giá trị ngoài miền (`birthYear: 0 / 999999 / 1800`, `gender: "Khác"`).
  4. `NER6-A6` (Low / S): trigger append-only trên `kyc_notes`, `kyc_facts`, `ai_analyses` bị qua mặt bởi `INSERT OR REPLACE` khi bản ghi thuộc KH đang xóa mềm rồi khôi phục lại.
  5. `NER6-E1` (Medium / E): Lịch tháng kỳ `Tùy chọn` nhiều tháng bị khóa kẹt ở tháng đầu khi ranh giới tháng rơi vào Chủ Nhật → Thứ Hai.
  6. `NER6-E2` (Medium / E): Chuỗi dài không khoảng trắng nhập hợp lệ qua UI vẫn làm tràn ngang trang/main (+292 đến +898 px), tràn ngang thân `<Dialog>` (+569 đến +829 px) và ép méo khung `Trong ngày`.

---

## 7. "Đã xét, không thấy" theo từng trục

- **Trục E (Edge cases):** Ngoài `NER6-F2`, đã chạy 4 chuỗi xuyên gói (`probe-cross-chains.mjs` gồm `importBackup` giữa phiên ChatGPT web + `purgeTrash` + `closeAfterSaving`, `MET` lùi ngày + sửa HĐ 8d xuyên tháng + bàn giao RE 5c + xóa/backup/restore, vòng lặp KYC conflict → STALE → backup, giữ lịch `RESCHEDULED` còn con sống khi dọn rác) và kiểm biên `tools/notes-core.mjs`, `tools/review-hint-core.mjs`, `tools/codemap-core.mjs`, `tools/size-report-core.mjs`, `tools/load-data-core.mjs`, `tools/ts-hooks-core.mjs`, `e2e/serve.mjs`, `e2e/anchor.ts`. Không thấy lỗi thêm.
- **Trục C (Hợp đồng / spec):** Ngoài `NER6-F1` và `NER6-F4`, đã đối chiếu hợp đồng giữa `packages/domain`, `packages/db`, `packages/ai`, `apps/desktop/src`, `e2e/perf/probe.perf.ts` (đặc biệt DR6-177 `metRows()` xác nhận sống bằng Edge headless), `.github/workflows/ci.yml`, `.githooks/pre-push`, `.github/ISSUE_TEMPLATE/task.yml` (T-386), và `tools/size-report-core.mjs` (đếm đủ 431 file, 0 chưa xếp). Không thấy sai lệch hợp đồng mới.
- **Trục D (Dữ liệu xuyên gói):** Đã kiểm tính nhất quán dữ liệu xuyên vòng `domain` → `db` → `app-data` → `backup` → `restore` → `reports/overview/excel` qua 4 chuỗi tự động và đối chiếu sha256 dữ liệu tải `seed6` (`e256e4f1…`). Không thấy hỏng hay mất dữ liệu ở mức nối gói (các lỗi dữ liệu nằm ở lõi gói A đã ghi nhận riêng).
- **Trục G (Guardrail AI xuyên gói):** Đã kiểm nối dây `mockExtractionOutput` → xác nhận dữ kiện → cổng KYC → `analyseCustomer` → chặn khi có mâu thuẫn → đánh dấu `STALE` sau giải quyết mâu thuẫn → từ chối lưu phiên ChatGPT web cũ sau `importBackup` (`generation`). Không thấy lỗ hổng xuyên gói.
- **Trục S (An toàn ở ranh giới):** Đã kiểm cấu hình build `apps/desktop/vite.config.ts`, `eslint.config.js` (chặn `@playwright/test` cả namespace lẫn named import), `e2e/serve.mjs` (chống path traversal, chỉ nghe `127.0.0.1`), `e2e/guide/links.ts`, `.github/workflows/ci.yml` (không lộ secret, ghim action), xuất Excel 4 sheet với chuỗi bắt đầu bằng `=HYPERLINK`/`+`/`-`/`@`/`\t=` (0 ô `Formula`). Không thấy lỗ hổng mới.
- **Trục P (Hiệu năng):** Đã đối chiếu toàn bộ bảng exe trong `common\baseline.md` với 3 mốc `#656`, `G7`, lượt 5 và ngưỡng `docs/metrics/phase-6.md` (0 ❌, 0 ⚠️) và đo lại 17 thao tác cốt lõi trong Node `v24.20.0` (gồm `mockExtractionOutput` nguội 27,53 ms và `purgeTrash` 113 / 1 313 dòng đều ≪ 500 ms). Không thấy điểm nghẽn hay suy giảm hiệu năng.
- **Trục B (Bloat):** Đã kiểm `tsc --noUnusedLocals --noUnusedParameters` (6/6 project 0 lỗi), `codemap:check`, `check-tokens`, `size-report`, quét export/dep npm/crate Rust/CSS token/bundle leak (`probe-bloat.mjs`) và rà diff 67 file lượt 6. Không thấy mã chết, phụ thuộc thừa hay phình bất thường mới.
- **Trục T (Chất lượng test & công cụ kiểm):** Ngoài `NER6-F3`, đã chạy 12/13 bộ test `tools/` (403/403 pass trong sandbox; `session-end.test.mjs` chỉ vướng `git clone` sandbox Windows và đã xanh trong `baseline.md`), quét `e2e/*.spec.ts` (0 `.skip`/`.fixme`/`.only`, `machineClock` chỉ dùng đúng ở 2 spec đo thời gian/snapshot, `waitForTimeout(6_000)` ở `demo-data.spec.ts:83` có chủ đích hợp lệ), kiểm `eslint` và `e2e/perf/probe.perf.ts` DR6-177. Không thấy lỗ hở cổng kiểm khác.
- **Trục A (Trợ năng / i18n):** Gói F là công cụ, cấu hình, E2E và xuyên gói; đã kiểm `e2e/guide/check.guide.ts`, `e2e/long-names.spec.ts` và các file `tools/` (không chạm chuỗi UI sản phẩm). Không thấy vấn đề mới ở gói F.

---

## 8. Phụ lục

### 8.1. Nguồn probe đã tạo và chạy (trong `C:\workspace\neon-r6\neon\F\`)
- `probe-bloat.mjs` — quét toàn codebase về export chưa dùng, export chỉ test dùng, npm deps, crate Rust, CSS tokens (`tokens.css`, `theme.css`) và rò rỉ trong `apps/desktop/dist/assets/index-*.js`.
- `probe-tools-and-contracts.mjs` — tái hiện `NER6-F1` (`pr-core.mjs` + `session-core.mjs`), `NER6-F2` (`auto-wait-core.mjs`), và `NER6-F4` (`e2e/perf/stats.ts`).
- `probe-deps-and-eslint.mjs` — chạy `dependency-cruiser` thật toàn repo (0 vi phạm) và tái hiện `NER6-F3` bằng `validateDependency` + kiểm chứng rule ESLint chặn `@playwright/test`.
- `probe-perf.mjs` — benchmark 16 thao tác lõi (`importBackup`, `exportBackup`, `readTables`, `listAppointments`, `countRecords`, `byName`, `periodMetrics`, `teamCompare`, `reportRows`, `appointmentRows`, `monthGrid`, `yearGrid`, `listAiAnalyses`, `mockExtractionOutput` 2 292 ghi chú, `buildReportWorkbook`, `purgeTrash` 113 & 1 313 dòng) trong Node `v24.20.0` trên `common\load\load-2026-10-12-seed6.p2cbackup`.
- `probe-mock-cold.mjs` — đo thời gian gọi lần đầu nguội của `mockExtractionOutput` trên 9 tiến trình Node độc lập (trung vị **27,53 ms**).
- `probe-cross-chains.mjs` — chạy 4 chuỗi kiểm tra tích hợp xuyên gói (`domain` ↔ `db` ↔ `ai` ↔ `app-data` ↔ `views` ↔ `exceljs` ↔ `close-guard`), 4/4 đạt.
- `probe-cross-ui.mjs` — chạy Playwright + Microsoft Edge headless trên bản build `apps/desktop/dist` phục vụ nội bộ `127.0.0.1` (chặn toàn bộ request ngoài `127.0.0.1` qua `context.route`, stub `window.open`), kiểm chứng sống `metRows()` của DR6-177 với KH `"Nguyễn Đã gặp"`.

### 8.2. Cổng & lệnh đã chạy trực tiếp trên `code\` (không sửa file nào trong `code\`)
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` trên 6 `tsconfig.json`: 6/6 exit 0.
- `node tools/size-report.mjs --compare docs/metrics/phase-6-baseline/size.json`: exit 0 (431 file, 0 chưa xếp).
- `node tools/codemap.mjs --check`: exit 0 (`Export maps are up to date.`).
- `node packages/ui/scripts/check-tokens.ts apps/desktop/src packages/ui/src/components`: exit 0 (0 vi phạm).
- `vitest run tools/`: 12/13 file (`403/403` test) xanh trong sandbox; `tools/session-end.test.mjs` (2 test) không chạy được `git clone` trong sandbox Windows (đã xanh ở `common\baseline.md`: 130/130 file, 4 493 test).

### 8.3. Tự khai cuối gói (quy tắc riêng 11)
- `Mạng / GitHub / web:` không dùng
- `Đọc / ghi ngoài neon-r6:` không
- `git status --short của code\ cuối gói:` rỗng
- **Giờ xong:** `2026-12-01 09:24 +07:00`
