XONG — neon gói A lượt 6, 2026-12-01 01:44 +07:00

# Báo cáo Deep Review Phase 1–6, lượt 6 (chạy lại) — Neon · Gói A (Lõi dữ liệu)

## 1. Thông tin phiên

- **Bên:** `neon` (`NER6`, reviewer độc lập)
- **Gói:** A — Lõi dữ liệu (`packages/domain/**`, `packages/db/**`)
- **SHA đầu phiên:** `5b1328ae236aa62981dbf43066ff544a9e832c8c` (`5b1328a`, detached)
- **`git status --short` đầu phiên:** rỗng
- **Giờ bắt đầu:** `2026-12-01 01:18 +07:00`
- **Môi trường / công cụ / model:** Antigravity IDE agent · Gemini 4 Neon (suy luận chuẩn) · Windows, Node `v24.20.0` (`C:\Program Files\nodejs`)

## 2. Bảng R1 / R2

Neon không làm bảng R1 / R2 theo quy tắc phiên (mọi mục R1/R2 ở `common\known.md` phần 4–5 được coi là `KNOWN`; chỉ báo mới khi phần sửa còn thiếu hoặc hồi quy).

## 3. Phạm vi đã đọc

### 3.1. Tài liệu nền & thiết kế đã đọc
- `common\prompt-neon.md`, `common\files-A.txt`, `common\known.md`, `common\fixes.md`, `common\baseline.md`.
- `code\CONTEXT.md`, `packages/domain/CLAUDE.md`, `packages/db/CLAUDE.md`.
- `docs/design/phase-3-du-lieu.md`, `docs/design/phase-4-chi-so.md`, `docs/design/phase-6-hoan-thien.md` (§1–§5).
- `docs/golden/{chi-so,kh-theo-nhom,kyc,lich-hen}.md`, `docs/decisions/0007-dinh-nghia-chi-so-va-vong-doi.md`, `docs/decisions/0008-kyc-du-kien-co-cau-truc-va-cong-deterministic.md`.
- `docs/reviews/2026-11-05-deep-review-phase-1-6-luot-5-tong-hop.md` (§1–§6.3).

### 3.2. Phần diff `37a80b6..5b1328a` của gói A (đọc toàn bộ 14/14 file, +224 / −31 dòng)
- **T-377 (`searchText`):** `packages/domain/src/text.ts`, `text.test.ts`, `index.ts`, `CLAUDE.md`.
- **T-363 (`DR6-158`, `DR6-159`):** `packages/domain/src/name-order.test.ts`, `packages/db/src/common.ts`, `common.test.ts`, `ai-analyses.test.ts`.
- **T-368 (`DR6-160a`, `DR6-160c`):** `packages/db/src/backup-validation.ts`, `backup-invariants.test.ts`, `backup.test.ts`, `customers.ts`, `trash.ts`, `trash.test.ts`.

### 3.3. Toàn bộ file sản phẩm trong `common\files-A.txt` (đọc đủ 42/42 file)
- **`packages/domain/src/` (18/18):** `appointment-counts.ts`, `compare.ts`, `customer-lifecycle.ts`, `evidence-level.ts`, `index.ts`, `kyc-catalog.ts`, `kyc-fact.ts`, `kyc-gate.ts`, `kyc.ts`, `model.ts`, `money.ts`, `name-order.ts`, `number.ts`, `period.ts`, `pipeline-stage.ts`, `stage-snapshot.ts`, `stats.ts`, `text.ts`.
- **`packages/db/` (24/24):** `drizzle.config.ts`, `src/ai-analyses.ts`, `src/appointments.ts`, `src/backup-validation.ts`, `src/backup.ts`, `src/common.ts`, `src/counts.ts`, `src/customers.ts`, `src/database.ts`, `src/errors.ts`, `src/ids.ts`, `src/index.ts`, `src/kyc.ts`, `src/migrations.ts`, `src/person-references.ts`, `src/policies.ts`, `src/purge.ts`, `src/schema.ts`, `src/seed-data.ts`, `src/seed.ts`, `src/settings.ts`, `src/sql-raw.d.ts`, `src/team.ts`, `src/trash.ts`.
- **Migrations & màn nối vào đọc thêm:** `packages/db/migrations/{0003_kyc_append_only,0008_ai_analyses_append_only_rebuilt,0010_people_team_none,0011_trash_purge,0012_trash_lookups}.sql`; `apps/desktop/src/routes/trash-view.ts`, `apps/desktop/src/routes/customers/{ai-panel-view.ts,KycHistory.tsx,KycDialogs.tsx,kyc-view.ts}`.

### 3.4. File test / fixture trong `common\files-A.txt` (49 file)
- **Đã đọc kỹ (15 file):** `packages/domain/src/{name-order,text}.test.ts`; `packages/db/src/{common,trash,purge,backup,database,ai-analyses,backup-invariants,kyc,appointments,customers,policies,seed-invariants}.test.ts` (đọc đủ phần lõi + diff) và `test-support.ts`.
- **Chạy toàn bộ nhưng không đọc từng dòng (34 file):** các file `*.test.ts` và `golden/*.fixture.ts` còn lại của `packages/domain` (`appointment-counts`, `compare`, `customer-lifecycle`, `evidence-level`, `kyc-catalog`, `kyc-fact`, `kyc-gate`, `kyc`, `money`, `number`, `period`, `pipeline-stage`, `stage-snapshot`, `stats`, bộ golden fixtures) và `packages/db` (`backup-engine`, `counts`, `golden-metrics`, `ids`, `person-references`, `reads`, `restore-roundtrip`, `seed`, `settings`, `team`). Lý do: toàn bộ 42 file sản phẩm đã được đọc kỹ trực tiếp và toàn bộ suite đã chạy xanh 100% (`44/44` file, `1503/1503` test) kèm các probe độc lập tự dựng trong `neon\A\`.

## 4. Kịch bản đã thử

| # | Kịch bản | Kết quả | ID |
|---|---|---|---|
| 1 | Chạy toàn bộ unit test gói A: `node C:\workspace\neon-r6\code\node_modules\vitest\vitest.mjs run --root C:\workspace\neon-r6\code packages/domain packages/db` | **44/44 file xanh, 1503/1503 test xanh** (64,96 s) | — |
| 2 | `probe-diff-and-domain.mjs`: quét toàn bộ 770 code point Unicode `\p{Nd}` (gồm 40 khối astral như `U+1D7CE..1D7D7`) qua `byName`; thử `searchText`, `isLabel`, `parseVnd`, `formatPercent`, `formatFileSize`, `parseQuickDate`, `customRangeMaxEnd`, `shift` | 0 lệch trên 770 ký tự `\p{Nd}`; `searchText` chuẩn hóa Đ/đ, NFD, `\u200B`, `\u00A0`, `\u2800`; `isLabel` từ chối ký tự vô hình, NUL, U+FEFF; `formatFileSize(-1)` ném `RangeError` đúng | — |
| 3 | `probe-backup-and-kyc.mjs`: nhập backup có KH `birth_date = null` (và `gender = null`) kèm 2 dữ kiện `conflict` trường `birthYear` (và `gender`) đều từ ghi chú `RE` (không có ghi chú `SYSTEM`), khớp `kycHash` → gọi `evaluateKycGate`, `resolveKycOptions` (hộp 7d) và `resolveKycConflict` | `importBackup` **CHẤP NHẬN** cả 2 ca; cổng vào `CONFLICT_RESOLUTION`; `resolveKycOptions` trả mọi lựa chọn `disabled: true`; `resolveKycConflict` ném `KYC_FIELD_FROM_PROFILE` cho mọi dữ kiện | **NER6-A1** |
| 4 | `probe-commands-and-db.mjs` + `probe-confirm.mjs`: ghi kết quả `MET` giữ nhóm (`N3 -> N3`) vào ngày `26/09/2026`, lùi đồng hồ về `25/09/2026`, gọi `changeStageManually(to: 'N2', date: 25/09/2026)` → xuất backup → nhập lại ở cả ngày `25/09` lẫn ngày `27/09` | `changeStageManually` **THÀNH CÔNG** (bỏ qua `TRANSITION_BEFORE_MEETING`), DB hỏng bất biến vĩnh viễn: `importBackup` ở ngày `27/09` (sau khi đồng hồ bình thường trở lại) vẫn từ chối `BACKUP_INVALID { rule: 4 }` | **NER6-A2** |
| 5 | `probe-commands-3b.mjs`: trên cùng mốc đồng hồ `T`, ghi `MET` `N3→N2` (seq 2), sửa sang `NO_SHOW` (rút seq 2 lúc `T`), chuyển tay cùng ngày `N3→N4` (seq 3), ghi lại `MET` `N4→N2` (seq 4), xóa mềm lịch hẹn lúc `T` (rút seq 4 lúc `T`) → gọi `restoreAppointment` | `restoreAppointment` **BỊ CHẶN NHẦM** với `TRANSITION_BEFORE_LATEST { date: '10/09/2026', sameDay: 1 }` do `transitionWithdrawnAt` lấy seq 2 thay vì seq 4 | **NER6-A3** |
| 6 | `probe-commands-and-db.mjs`: truyền ngày lịch không tồn tại `{ year: 2026, month: 2, day: 30 }` vào `recordOutcomeWithNext`, `rescheduleAppointment` (lịch cũ `02/03/2026`), `issuePolicy`, `updatePolicy` (ngày nộp `05/03/2026`), `changeStageManually`, `editMeetingOutcome` | 4 lệnh đầu trả sai mã lỗi (`NEXT_APPOINTMENT_PAST`, `RESCHEDULE_UNCHANGED`, `ISSUED_BEFORE_SUBMITTED`, `ISSUED_BEFORE_SUBMITTED`) thay vì `INVALID_DATE`; 2 lệnh sau trả đúng `INVALID_DATE` | **NER6-A4** |
| 7 | `probe-backup-and-kyc.mjs` + `probe-confirm.mjs`: gọi `markKycConflict` với `birthYear: 0`, `999999`, `1800` và `gender: "Khác"` → `exportBackup` → `importBackup` | Cả `markKycConflict` lẫn `importBackup` đều **CHẤP NHẬN** và lưu lại nguyên giá trị ngoài miền | **NER6-A5** |
| 8 | `probe-commands-and-db.mjs`: xóa mềm KH có `kyc_notes`, `kyc_facts`, `ai_analyses`, chạy `UPDATE` (bị chặn) rồi `INSERT OR REPLACE` trên cả 3 bảng → `restoreCustomer` | `UPDATE` bị chặn `append-only`, nhưng `INSERT OR REPLACE` **THÀNH CÔNG** cả 3 bảng; sau `restoreCustomer`, nội dung ghi chú, dữ kiện và output AI bị sửa hoàn toàn tồn tại lại trên KH sống | **NER6-A6** |
| 9 | `probe-backup-and-kyc.mjs`: nhập backup chứa (a) `stage_transitions` rút tay (`appointment_id: null, deleted_at != null`), (b) `kyc_versions` đầu tiên `material: 0`, (c) lịch `SCHEDULED`/`CANCELLED` có `expected_case_size` hoặc `next_step`, (d) dữ kiện thường trên note `SYSTEM`, (e) 2 dữ kiện `conflict` trùng giá trị, (f) chuỗi `from_stage` gãy, (g) `code` sai dạng (Rule 15) | (a), (b), (c) **CHẤP NHẬN**; (d) chặn Rule 8, (e) chặn Rule 7, (f) chặn Rule 3, (g) chặn Rule 15 đúng (`K-9A1C\n`, `k-9a1c`, `K-9AIC`, `K-9AOC` đều bị chặn) | **NER6-A7** |
| 10 | `probe-commands-and-db.mjs` + `probe-commands-3b.mjs`: `purgeTrash` + `VACUUM` trên DB bộ nhớ (không `persist`) sau khi đã làm nóng `cacheStatements`; xóa mềm lịch `RESCHEDULED` còn lịch con sống rồi `previewPurge`/`purgeTrash` | Sau `VACUUM`, `foreign_keys=1`, `recursive_triggers=1`, statement cache chạy sạch; lịch `RESCHEDULED` còn lịch con sống được `purgeTrash` giữ lại trong `kept` đúng hợp đồng | — |
| 11 | `probe-extra.mjs`: `parseQuickDate('29/02')` ở 2097–2100 và đầu năm 1900 / cuối năm 2100; `comparisonWindows` ở biên 1900 và năm nhuận 2028; `customRangeMaxEnd` ở `29/02/2028`; trùng tên team NFC/NFD/2 dấu cách/khôi phục; `recordKycNote` trùng trường trong cùng đợt và rollback khi gửi `birthYear`; backup `settings` sai, `birth_date` tương lai, transition rút trỏ KH khác | Mọi ca xử lý chuẩn xác, không lỗi | — |
| 12 | `probe-load-data.mjs`: nhập `common\load\load-2026-10-12-seed6.p2cbackup`, kiểm sha256 `tables`, đo `importBackup`, `listTrash` + kiểm `owner.customer.code` trên 94 mục lịch hẹn/HĐ, đối chiếu chéo `periodMetrics` / `appointmentCounts` / `stageSnapshot` (All vs ByScope vs ByMark vs Series) trên Năm 2026 và Tháng 10/2026, đo `byName` trên 10 255 lịch hẹn, đo `previewPurge` + `purgeTrash` + vòng `exportBackup` → `importBackup` | sha256 khớp `e256e4f18699f4a4e494b59a92ef46865eb4d2c9887f4ff1e7a6b872b4b345a2`; 100% chỉ số khớp chéo; 94/94 mã KH trong `TrashOwner` hợp lệ; `listTrash` 35,3 ms, `byName` (10 255 mục) 11,2 ms median, `previewPurge` 1,3 ms, `purgeTrash` 115,3 ms (≤ 500 ms), tái nhập sau dọn sạch thành công | — |

## 5. Phát hiện mới

### NER6-A1

```
ID: NER6-A1
Mức: Low
Trục: D
Vị trí: packages/db/src/backup-validation.ts:367-382 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: Luật 8 kiểm nhập backup (`kycRule`) chỉ kiểm nguồn `SYSTEM` khi `fact.status === 'active' || system`, và chỉ báo thiếu dữ kiện hồ sơ khi `profileFactValue !== null`. Do đó, file backup có KH với `birth_date = null` (hoặc `gender = null`) kèm ≥ 2 dữ kiện `conflict` trường `birthYear` (hoặc `gender`) hoàn toàn từ ghi chú `RE` vẫn lọt qua `importBackup`, đẩy KH vào `CONFLICT_RESOLUTION` mà hộp 7d khóa cứng mọi lựa chọn và `resolveKycConflict` từ chối mọi dữ kiện với `KYC_FIELD_FROM_PROFILE`.
Tái hiện / bằng chứng: Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\A\probe-backup-and-kyc.mjs`:
  [ACCEPTED] CANDIDATE A (birth_date=null + 2 RE conflict birthYear) {
    gateState: 'CONFLICT_RESOLUTION',
    uiOptions: [
      { value: 1972, disabled: true, source: 'NOTE' },
      { value: 1974, disabled: true, source: 'NOTE' }
    ],
    resolveErrors: [ 'KYC_FIELD_FROM_PROFILE', 'KYC_FIELD_FROM_PROFILE' ]
  }
  [ACCEPTED] CANDIDATE A2 (gender=null + 2 RE conflict gender) {
    uiOptions: [
      { value: 'Nam', disabled: true, source: 'NOTE' },
      { value: 'Nữ', disabled: true, source: 'NOTE' }
    ]
  }
Cùng mẫu: `git -C C:\workspace\neon-r6\code grep -n "fromProfile\|PROFILE_FIELDS" packages/ apps/desktop/src/`:
  - `packages/db/src/kyc.ts:252-258` (`resolveKycConflict`): chặn đúng khi `!system`.
  - `packages/db/src/kyc.ts:415-425` (`applyFact`): chỉ cho `markKycConflict` khi đã có dữ kiện hiện hành (buộc phải có `SYSTEM` trước).
  - `apps/desktop/src/routes/customers/kyc-view.ts:389` (`resolveKycOptions`): khóa đúng mọi option `!system`.
  - `packages/ai/src/validator.ts:153,201`: lọc đúng `!fromProfile`.
  - Duy nhất `packages/db/src/backup-validation.ts:367-382` bỏ sót ca `profileField && !system && status === 'conflict'` khi `profileFactValue === null`.
Ảnh hưởng: Người dùng nhập file backup sửa tay hoặc xuất từ nguồn ngoài có mâu thuẫn `birthYear`/`gender` không kèm dữ kiện `SYSTEM` sẽ bị kẹt cổng `CONFLICT_RESOLUTION` (chặn AI, mọi radio ở hộp 7d đều `disabled`), chỉ thoát được bằng cách điền cưỡng bức năm sinh/giới tính vào hồ sơ KH (mà D2 lại cấm xóa trống về sau).
Chặn phát hành: có — theo K48 (Low + trục D), bộ kiểm nhập backup cho lọt trạng thái mâu thuẫn cốt lõi không giải được qua luồng 7d và chặn AI.
Đề xuất: Trong `kycRule` (`packages/db/src/backup-validation.ts:367-382`), mọi khóa `birthYear` / `gender` có dữ kiện còn hiệu lực (`counts.has(key)`) bắt buộc phải nằm trong `fromProfile` (tức phải có dữ kiện `SYSTEM` khớp hồ sơ KH, suy ra `profileFactValue !== null`); nếu không thì trả lỗi `8`. Cỡ ước lượng: ~4 dòng sản phẩm / ~25 dòng test (`backup-invariants.test.ts`).
```

### NER6-A2

```
ID: NER6-A2
Mức: Medium
Trục: D
Vị trí: packages/db/src/customers.ts:313-323 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: `checkTransition` bọc truy vấn `TRANSITION_BEFORE_MEETING` trong nhánh `if (compareDates(date, today(db)) < 0)` với giả định không bao giờ có cuộc gặp `MET` mang ngày sau `today(db)`. Khi ngày máy tính lùi lại (vd. đổi múi giờ UTC+9 → UTC+7 qua nửa đêm trên laptop, hoặc NTP/BIOS lùi 1 ngày) sau khi đã ghi một cuộc gặp `MET` giữ nguyên nhóm (không sinh transition), lệnh `changeStageManually` với ngày mặc định `today` bỏ qua kiểm tra này, ghi transition trước ngày cuộc gặp `MET`, làm hỏng bất biến Rule 4 vĩnh viễn khiến mọi bản backup xuất ra sau đó đều bị `importBackup` từ chối (`BACKUP_INVALID rule 4`), kể cả sau khi đồng hồ tiến lại bình thường.
Tái hiện / bằng chứng: Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\A\probe-confirm.mjs`:
  (1) `clock = 26/09/2026`: ghi `MET` `stageAfter = 'N3'` (giữ nhóm `N3`) ngày `26/09/2026`.
  (2) `clock = 25/09/2026`: gọi `changeStageManually(db, c.id, { to: 'N2', date: 25/09/2026 })` → thành công (không ném `TRANSITION_BEFORE_MEETING`).
  (3) `clock = 27/09/2026`: `importBackup(exportBackup(db), { now: 27/09/2026 })` →
  `[F2 reimport @ 27/09] PERMANENTLY CORRUPTED: { code: 'BACKUP_INVALID', params: { rule: 4 } }`
Cùng mẫu: `git -C C:\workspace\neon-r6\code grep -n "TRANSITION_BEFORE_MEETING\|latestMeetingAfter\|compareDates(" packages/ apps/desktop/src/`:
  - `apps/desktop/src/routes/appointments/outcome-form.ts:122`: kiểm `compareDates(m.date, day) > 0` trực tiếp không có nhánh `< today` (an toàn).
  - `packages/db/src/customers.ts:431` (`meetingKeepingMove`): kiểm `compareDates(m.date, move.date) >= 0` không có nhánh `< today` (an toàn).
  - Duy nhất `packages/db/src/customers.ts:313` có nhánh tối ưu `if (compareDates(date, today(db)) < 0)` bỏ qua kiểm tra.
Ảnh hưởng: Người dùng mở app trên máy có ngày hệ thống lùi qua nửa đêm (du lịch đổi múi giờ, chỉnh đồng hồ/NTP) rồi đổi nhóm KH bằng tay ngày hôm nay sẽ tự làm hỏng DB cục bộ một cách âm thầm; mọi file backup xuất về sau không còn nhập lại được sang máy khác hay phục hồi được.
Chặn phát hành: có — theo K48 (Medium + trục D), thao tác UI bình thường trên ngày mặc định có thể tự sinh dữ liệu hỏng bất biến Rule 4 không đảo ngược được, trong khi cách sửa chỉ cần gỡ 1 điều kiện `if`.
Đề xuất: Gỡ nhánh `if (compareDates(date, today(db)) < 0)` ở `packages/db/src/customers.ts:313`, luôn chạy truy vấn `SELECT MAX(date) FROM appointments WHERE customer_id = ? AND status = 'MET' AND deleted_at IS NULL AND date > ?` (đã có index `appointments_customer`, chỉ chạy khi ghi chuyển nhóm nên chi phí không đáng kể). Cỡ ước lượng: −2 dòng sản phẩm / ~20 dòng test (`customers.test.ts`).
```

### NER6-A3

```
ID: NER6-A3
Mức: Low
Trục: E
Vị trí: packages/db/src/customers.ts:465-481 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: `transitionWithdrawnAt` truy vấn chuyển nhóm bị rút theo `(appointment_id, customer_id, deleted_at)` nhưng không có `.orderBy(desc(stageTransitions.seq))`. Khi một lịch hẹn có ≥ 2 chuyển nhóm cùng bị rút ở cùng mốc `deleted_at` (vd. sửa kết quả rồi xóa mềm trong cùng 1 mili giây hoặc file backup trùng mốc giờ), SQLite trả về dòng `seq` cũ hơn thay vì dòng `seq` mới nhất vừa bị rút khi xóa, làm `checkRestoreAppointment` truyền `afterSeq` quá nhỏ sang `checkTransition` (E20) và chặn nhầm khôi phục bằng `TRANSITION_BEFORE_LATEST (sameDay: 1)`, hoặc làm `reinstateTransition` bỏ sót khôi phục dòng cũ và chèn thêm dòng trùng.
Tái hiện / bằng chứng: Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\A\probe-commands-3b.mjs`:
  [H2] transitions before restore: [
    [ 1, null, 'N3', null, null ],
    [ 2, 'N3', 'N2', '01M3ESC9G0W3A079WTSKMH8EP4', '2026-09-26T12:00:00.000Z' ],
    [ 3, 'N3', 'N4', null, null ],
    [ 4, 'N4', 'N2', '01M3ESC9G0W3A079WTSKMH8EP4', '2026-09-26T12:00:00.000Z' ]
  ]
  [H2] restoreAppointment WRONGLY BLOCKED! {
    code: 'TRANSITION_BEFORE_LATEST',
    params: { date: '10/09/2026', sameDay: 1 }
  }
Cùng mẫu: `git -C C:\workspace\neon-r6\code grep -n "\.get(" packages/db/src/` — đã rà toàn bộ truy vấn `.get()` trong `packages/db/src/`:
  - `customers.ts:380` (`withdrawAppointmentTransition`): lọc `deleted_at IS NULL`, có unique partial index đảm bảo tối đa 1 dòng.
  - `customers.ts:521` (`latestTransition`): đã có `.orderBy(desc(stageTransitions.seq))`.
  - `kyc.ts:316,486`, `common.ts:318`: đã có `ORDER BY seq DESC` / `MAX(seq)`.
  - `team.ts:178,302,334`: chỉ kiểm tồn tại (và tối đa 1 TL sống/team).
  - Duy nhất `packages/db/src/customers.ts:470-480` (`transitionWithdrawnAt`) chọn 1 dòng từ khóa không duy nhất mà thiếu `.orderBy(desc(stageTransitions.seq))`.
Ảnh hưởng: Xảy ra nếu một lịch hẹn vừa bị rút chuyển nhóm khi sửa kết quả vừa bị xóa mềm trong cùng mili giây (đồng hồ thô / chuỗi lệnh tự động / file backup cùng mốc `deleted_at`): lịch hẹn bị khóa khôi phục sai trong Thùng rác và `restoreAppointment`.
Chặn phát hành: không — theo K48 (Low + trục E), cần trùng đúng mili giây giữa hai thao tác người dùng, rất hiếm trong sử dụng tương tác.
Đề xuất: Thêm `.orderBy(desc(stageTransitions.seq))` vào `transitionWithdrawnAt` (`packages/db/src/customers.ts:479`). Cỡ ước lượng: +1 dòng sản phẩm / ~20 dòng test (`appointments.test.ts`).
```

### NER6-A4

```
ID: NER6-A4
Mức: Low
Trục: C
Vị trí: packages/db/src/appointments.ts:179, packages/db/src/appointments.ts:238, packages/db/src/policies.ts:113 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: 4 lệnh ghi (`recordOutcomeWithNext`, `rescheduleAppointment`, `issuePolicy`, `updatePolicy`) gọi `compareDates` trên `CalendarDate` đầu vào trước khi kiểm tính hợp lệ qua `storedDate`/`storedPastDate`. Vì `compareDates` quy đổi qua `Date.UTC` không kiểm lịch thật, ngày không tồn tại như `{ year: 2026, month: 2, day: 30 }` bị cuộn âm thầm thành `2026-03-02` và ném sai mã lỗi nghiệp vụ (`NEXT_APPOINTMENT_PAST`, `RESCHEDULE_UNCHANGED`, `ISSUED_BEFORE_SUBMITTED`) thay vì `INVALID_DATE`.
Tái hiện / bằng chứng: Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\A\probe-commands-and-db.mjs`:
  [C1 recordOutcomeWithNext 2026-02-30] threw: NEXT_APPOINTMENT_PAST (expected INVALID_DATE)
  [C2 rescheduleAppointment 2026-02-30 vs 2026-03-02] threw: RESCHEDULE_UNCHANGED (expected INVALID_DATE)
  [C3 issuePolicy 2026-02-30 vs submitted 2026-03-05] threw: ISSUED_BEFORE_SUBMITTED (expected INVALID_DATE)
  [C4 updatePolicy 2026-02-30 vs submitted 2026-03-05] threw: ISSUED_BEFORE_SUBMITTED (expected INVALID_DATE)
Cùng mẫu: `git -C C:\workspace\neon-r6\code grep -n "compareDates(" packages/ apps/desktop/src/`:
  - `packages/db/src/common.ts:134-135` (`storedPastDate`): gọi `storedDate(date)` trước → đúng.
  - `packages/db/src/customers.ts:114,199`: gọi `storedPastDate` trước `checkTransition` → đúng.
  - `packages/db/src/appointments.ts:210-211,495-496` (`editMeetingOutcome`, `requireOutcomeDay`): gọi `storedDate`/`fromIsoDate` trước → đúng.
  - Sai ở đúng 3 chỗ (4 lệnh xuất): `appointments.ts:179`, `appointments.ts:238`, `policies.ts:113`.
Ảnh hưởng: Người dùng qua UI không gặp vì các form đã phân tích ngày bằng `parseQuickDate`/`parseDate`; chỉ ảnh hưởng caller gọi thẳng API `@p2c/db` với object `CalendarDate` chưa qua `calendarDate(...)`.
Chặn phát hành: không — theo K48 (Low + trục C), chỉ là sai mã lỗi ở lớp lệnh khi truyền trực tiếp ngày không hợp lệ mà UI không tạo ra được.
Đề xuất: Gọi `storedDate(...)` / `storedPastDate(...)` trước mọi lời gọi `compareDates(...)` trên đầu vào ở cả 3 vị trí (`appointments.ts:179`, `appointments.ts:238`, `policies.ts:113`). Cỡ ước lượng: ~6 dòng sản phẩm / ~25 dòng test (`appointments.test.ts`, `policies.test.ts`).
```

### NER6-A5

```
ID: NER6-A5
Mức: Low
Trục: D
Vị trí: packages/domain/src/kyc-fact.ts:24-28,50-59 và packages/db/src/kyc.ts:415-426 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: `normalizeKycValue` chỉ kiểm `birthYear` là số nguyên không âm (`>= 0`) và `gender` là chuỗi bất kỳ khác rỗng, không khóa miền năm `1900..2100` (`MIN_YEAR..MAX_YEAR` của ADR-0007) cũng như miền giới tính `'Nam' | 'Nữ'`. Vì `markKycConflict` cho phép RE gắn mâu thuẫn trên hai trường hồ sơ này và `backup-validation.ts` dùng chung `normalizeKycValue`, cả lệnh DB lẫn `importBackup` đều nhận các giá trị vô nghĩa như `birthYear = 0`, `999999`, `1800` hay `gender = "Khác"`.
Tái hiện / bằng chứng: Chạy `probe-backup-and-kyc.mjs` và `probe-confirm.mjs`:
  [CANDIDATE B] markKycConflict(birthYear, 0) ACCEPTED -> fact.value=0
  [CANDIDATE B] markKycConflict(birthYear, 999999) ACCEPTED -> fact.value=999999
  [CANDIDATE B] markKycConflict(birthYear, 1800) ACCEPTED -> fact.value=1800
  [CANDIDATE B] markKycConflict(gender, "Khác") ACCEPTED -> fact.value="Khác"
  [F5 export->import with birthYear=0, 999999 & gender="Khác"] ACCEPTED!
Cùng mẫu: `git -C C:\workspace\neon-r6\code grep -n "birthYear\|normalizeKycValue" packages/ apps/desktop/src/`:
  - `packages/db/src/customers.ts` (`storedBirthDate`): kiểm `birthDate` trong `1900..2100` và `<= today` → chặt.
  - `packages/db/src/customers.ts` (`requireChoice(GENDERS, ...)`): chỉ nhận `'MALE' | 'FEMALE'` → chặt.
  - `apps/desktop/src/routes/customers/KycDialogs.tsx:47`: UI ẩn trường `fromProfile` ở hộp 7a/7c nên RE không nhập trực tiếp từ UI được.
  - `packages/domain/src/kyc-fact.ts:50-59`: là hàm chuẩn hóa duy nhất cho cả `kyc.ts` và `backup-validation.ts`, chưa siết miền `birthYear` và `gender`.
Ảnh hưởng: Dữ kiện mâu thuẫn `gender` tùy ý (trường không cốt lõi) đi thẳng vào `conflictWarnings` gửi AI; `birthYear` ngoài miền `1900..2100` (vd. `0`, `999999`) lọt qua lệnh `markKycConflict` và `importBackup` rồi hiển thị trên timeline KYC / hộp 7d.
Chặn phát hành: có — theo K48 (Low + trục D), dữ kiện cấu trúc KYC của hai trường hồ sơ không giữ đúng miền giá trị của chính mô hình dữ liệu (`1900..2100` và `'Nam' | 'Nữ'`) khi đi qua `markKycConflict` hoặc `importBackup`.
Đề xuất: Trong `normalizeKycValue` (`packages/domain/src/kyc-fact.ts`), siết riêng `birthYear` trong `MIN_YEAR..MAX_YEAR` (`1900..2100`) và `gender` chỉ nhận `'Nam' | 'Nữ'` — tự động áp dụng đồng nhất cho `markKycConflict`, `confirmKycFact` và `validateBackupValues`. Cỡ ước lượng: ~5 dòng sản phẩm / ~20 dòng test (`kyc-fact.test.ts`, `kyc.test.ts`, `backup-invariants.test.ts`).
```

### NER6-A6

```
ID: NER6-A6
Mức: Low
Trục: S
Vị trí: packages/db/migrations/0011_trash_purge.sql:8-28 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: DR6-113 (PR #742, #805) · có từ trước (phần còn hở sau DR6-113)
Mô tả: ADR-0008 phụ lục (19/10/2026) và chú thích `0011_trash_purge.sql:4-5` quy định trigger chặn sửa giữ nguyên: *"dòng của KH đã xóa cũng không sửa được"*. Tuy nhiên, DR6-113 bật `PRAGMA recursive_triggers = ON` chỉ chặn được `INSERT OR REPLACE` trên KH **đang sống**; với KH **đã xóa mềm**, trigger `BEFORE DELETE` của `0011_trash_purge.sql` cho phép xóa (để `purgeTrash` dọn) và không có trigger `BEFORE INSERT` chặn chèn lại, nên `INSERT OR REPLACE` trên `kyc_notes`, `kyc_facts`, `ai_analyses` sửa được nội dung bản ghi của KH đã xóa mềm, rồi `restoreCustomer` mang toàn bộ dữ liệu đã bị sửa trở lại thành KH sống.
Tái hiện / bằng chứng: Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\A\probe-commands-and-db.mjs`:
  [E2 INSERT OR REPLACE on soft-deleted customer] {
    results: {
      'UPDATE kyc_notes (deleted cust)': 'BLOCKED: kyc_notes is append-only',
      'INSERT OR REPLACE kyc_notes (deleted cust)': 'SUCCEEDED!',
      'INSERT OR REPLACE kyc_facts (deleted cust)': 'SUCCEEDED!',
      'INSERT OR REPLACE ai_analyses (deleted cust)': 'SUCCEEDED!'
    },
    restoredNoteText: 'ĐÃ SỬA QUA REPLACE',
    restoredFactValue: 'Đã sửa',
    restoredAiOutput: { tampered: true }
  }
Cùng mẫu: Đã kiểm đủ cả 3 bảng chỉ thêm có trigger trong `0011_trash_purge.sql` (`kyc_notes`, `kyc_facts`, `ai_analyses`); cả 3 đều dính cùng lỗ hổng khi KH có `deleted_at IS NOT NULL`. Không có bảng chỉ thêm nào khác (`kyc_versions` không có trigger theo ADR-0008).
Ảnh hưởng: Chỉ xảy ra nếu có mã chạy SQL thô `INSERT OR REPLACE` / `REPLACE INTO` trực tiếp lên SQLite (mọi lệnh app trong `packages/db` đều gọi `liveCustomer` nên không ghi vào KH đã xóa mềm). Mất lớp phòng thủ tầng DB cho KH đang nằm trong Thùng rác trước khi được khôi phục.
Chặn phát hành: có — theo chữ K48 (Low + trục S); lưu ý cho phiên tổng hợp rằng kịch bản đòi hỏi chạy SQL thô và nếu thêm trigger `BEFORE INSERT` chặn KH có `deleted_at IS NOT NULL` cần chú ý không làm vỡ bước `load()` của `importBackup` (vốn nạp `customers` đã xóa mềm trước `kyc_notes`/`kyc_facts`/`ai_analyses`).
Đề xuất: Nếu muốn đóng triệt để ở tầng trigger, thêm `BEFORE INSERT` chặn chèn vào 3 bảng khi `customers.deleted_at IS NOT NULL` và trong `backup.ts:load()` tạm nạp `customers` với `deleted_at = NULL` rồi cập nhật `deleted_at` sau, hoặc ghi nhận giới hạn SQLite này vào ADR-0008 phụ lục vì mọi đường ghi hợp lệ đều chặn qua `liveCustomer`. Cỡ ước lượng: ~35 dòng (migration + `backup.ts`) / ~20 dòng test (`purge.test.ts`).
```

### NER6-A7

```
ID: NER6-A7
Mức: Low
Trục: C
Vị trí: packages/db/src/backup-validation.ts:205-226 và packages/db/src/backup-validation.ts:402-421 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: `validateBackupInvariants` bỏ sót hai bất biến đã nêu rõ trong spec / chú thích code: (1) `transitionRule` chú thích ở dòng 209 *"only an appointment's transition is ever withdrawn, never the first"* nhưng không kiểm các dòng sau `first`, nên chấp nhận một transition chuyển tay (`appointment_id IS NULL`) có `deleted_at IS NOT NULL`; (2) `versionsFit` không kiểm ADR-0008 §7 (*"Phiên bản đầu tiên (chưa có phiên bản trước) luôn material"*), nên chấp nhận `kyc_versions` đầu tiên của KH có `material = 0`. (Ngoài ra, lịch `SCHEDULED`/`CANCELLED` trong backup cũng được nhận khi mang `expected_case_size` hoặc `next_step` dù lệnh/UI chỉ dành chúng cho kết quả phù hợp.)
Tái hiện / bằng chứng: Chạy `node --import file:///C:/workspace/neon-r6/code/tools/ts-hooks.mjs C:\workspace\neon-r6\neon\A\probe-backup-and-kyc.mjs`:
  [ACCEPTED] CANDIDATE G1 (withdrawn manual transition, appointment_id=null) { liveTransitions: 1, totalRows: 2 }
  [ACCEPTED] CANDIDATE G2 (first kyc_version material=0) [
    { id: '01TESTVER00000000000000021', hash: '03338c7764b5f7', material: false, seq: 1 }
  ]
  [ACCEPTED] CANDIDATE G9 (SCHEDULED with expected_case_size)
  [ACCEPTED] CANDIDATE G9 (SCHEDULED with next_step)
  [ACCEPTED] CANDIDATE G10 (CANCELLED with expected_case_size)
Cùng mẫu: Đã rà toàn bộ 15 luật trong `packages/db/src/backup-validation.ts` (`transitionRule`, `meetingRule`, `ownerRule`, `kycRule`, `versionsFit`, `staffRule`, `futureRule`, `aiRule`, `codeRule`) đối chiếu với `packages/db/src/seed-invariants.test.ts` (dòng 201 kiểm `versions[0].material === true`, dòng 214–225 kiểm withdrawn transition đều gắn `appointment_id`) và `ADR-0008` §7. Các luật còn lại (luật 2, 3, 5, 6, 9, 10, 11–15) đều chặn đúng trên mọi ca thử.
Ảnh hưởng: Chỉ ảnh hưởng khi nhập file backup đã chỉnh tay; không gây lỗi chạy hay lệch chỉ số vì `listStageTransitions` lọc `deleted_at IS NULL` và `listAiAnalyses` chỉ đọc `material` của các phiên bản *sau* lần phân tích.
Chặn phát hành: không — theo K48 (Low + trục C), không tạo trạng thái hỏng hay chặn luồng chính của người dùng.
Đề xuất: (1) Trong `transitionRule` (`backup-validation.ts:217`), thêm `later.some((t) => t.deleted_at !== null && t.appointment_id === null)` (trả Rule 1 hoặc 4); (2) trong `versionsFit` (`backup-validation.ts:404,415`), đọc thêm cột `material` và kiểm `list[0]!.material === 1` (trả Rule 7). Cỡ ước lượng: ~6 dòng sản phẩm / ~20 dòng test (`backup-invariants.test.ts`).
```

## 7. Tổng hợp đếm mức × trục

| Mức \ Trục | E | C | D | G | S | P | B | T | A | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Medium | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | **1** |
| Low | 1 | 2 | 2 | 0 | 1 | 0 | 0 | 0 | 0 | **6** |
| Nit | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **Tổng** | **1** | **2** | **3** | **0** | **1** | **0** | **0** | **0** | **0** | **7** |

- **Đề xuất chặn phát hành (theo K48):** **4** (`NER6-A1` Low/D, `NER6-A2` Medium/D, `NER6-A5` Low/D, `NER6-A6` Low/S) · **Không chặn:** **3** (`NER6-A3` Low/E, `NER6-A4` Low/C, `NER6-A7` Low/C).
- **Tỉ lệ `PLAUSIBLE`:** **0 / 7 (0%)** — toàn bộ 7/7 phát hiện đều `CONFIRMED` bằng probe chạy thật trên SHA `5b1328a`.

## 8. "Đã xét, không thấy" theo từng trục

- **Trục E (Edge case):** Đã thử toàn bộ 770 ký tự Unicode `\p{Nd}` (gồm 40 khối astral) trên `byName`; `parseQuickDate` biên `29/02` ở 2097–2100 và đầu năm 1900 / cuối 2100; `comparisonWindows` và `customRangeMaxEnd` ở năm nhuận 2028 và biên 1900; `parseVnd` / `formatFileSize` / `searchText` với ký tự vô hình, NFD/NFC, khoảng trắng lạ; `recordKycNote` trùng trường trong cùng batch và rollback nguyên tử; `purgeTrash` + `VACUUM` + statement cache. Không thấy thêm lỗi ngoài `NER6-A3`.
- **Trục C (Đúng hợp đồng / spec / golden):** Đã đối chiếu `docs/golden/{chi-so,kh-theo-nhom,kyc,lich-hen}.md`, `ADR-0007`, `ADR-0008`, `docs/design/phase-3-du-lieu.md`, `phase-4-chi-so.md`, `phase-6-hoan-thien.md` với toàn bộ 42 file sản phẩm và kiểm chéo `periodMetrics` / `appointmentCounts` / `stageSnapshot` (All vs ByScope vs ByMark vs Series) trên dữ liệu tải `seed6` (khớp 100%). Không thấy lệch ngoài `NER6-A4`, `NER6-A7`.
- **Trục D (Dữ liệu):** Đã đọc toàn bộ schema, 5 migration trọng yếu, `backup.ts`, `backup-validation.ts`, `trash.ts`, `purge.ts`, `customers.ts`, `appointments.ts`, `policies.ts`, `kyc.ts`, `ai-analyses.ts`, `team.ts`; kiểm vòng `exportBackup` → `importBackup` sau `purgeTrash` trên dữ liệu tải `seed6` và xác nhận 94/94 mục lịch hẹn/HĐ trong Thùng rác có `owner.customer.code` đúng chuẩn T-368. Không thấy lỗi khác ngoài `NER6-A1`, `NER6-A2`, `NER6-A5`.
- **Trục G (Guardrail AI):** Đã đọc `kyc-gate.ts`, `kyc-catalog.ts`, `evidence-level.ts`, `ai-analyses.ts` (ràng buộc `mode`/`gateState`, `analysisLabelsFit`, `analysisContentFits`, `isLabel` sau DR6-159, `MAX_AI_RAW_OUTPUT`, `STALE` reminder). Không thấy lỗ hổng guardrail ở tầng lõi dữ liệu (trừ việc `gender` conflict không chuẩn ở `NER6-A5` đi vào cảnh báo AI).
- **Trục S (An toàn ở ranh giới):** Đã kiểm `isStorableText` / `readsBackAsIs` (chặn NUL, lone surrogate, `U+FEFF` đầu chuỗi), `isLabel` (sau DR6-159), `codeRule` Rule 15 (sau DR6-160c), `MAX_BACKUP_BYTES`, `PRAGMA foreign_keys = ON` và `PRAGMA recursive_triggers = ON` sau mở/xuất/`VACUUM`, truy vấn Drizzle parameterized (không nối chuỗi giá trị người dùng vào SQL ngoài danh sách hằng `sqlTexts`). Không thấy lỗi ngoài `NER6-A6`.
- **Trục P (Hiệu năng):** Đã đo trong Node (`v24.20.0`, máy chạy cục bộ, không tác vụ nền nặng) trên dữ liệu tải `common\load\load-2026-10-12-seed6.p2cbackup` (sha256 `tables` khớp baseline `e256e4f1…`): `importBackup` 905–940 ms, `listTrash` 35,3 ms (113 mục), `byName` sort 10 255 tên lịch hẹn 11,2 ms median, `previewPurge` 1,3 ms, `purgeTrash` 115,3 ms (dưới ngưỡng 500 ms của `docs/metrics/phase-6.md`). Không thấy thoái lui hiệu năng.
- **Trục B (Bloat):** Đã đọc toàn bộ diff `37a80b6..5b1328a` của gói A (`+224 / −31` dòng, 14 file) và kiểm hàm dùng chung (`searchText` trong `domain/text.ts`, `isLabel` trong `db/common.ts`, `CUSTOMER_CODE` trong `backup-validation.ts`, `TrashOwner.customer.code` trong `trash.ts`). Không thấy code thừa hay trùng lặp đáng kể ở gói A.
- **Trục T (Chất lượng test):** Đã đọc kỹ diff test của T-363 (`name-order.test.ts`, `common.test.ts`, `ai-analyses.test.ts`), T-368 (`backup-invariants.test.ts`, `backup.test.ts`, `trash.test.ts`), T-377 (`text.test.ts`) và các file test lõi của `packages/db`. Mọi mục trong diff đều có test phủ cả ca dương lẫn ca âm biên (như ký tự vô hình `U+200B/2060/0085/3164/180E`, Crockford base32 loại `I/L/O/U`, mã KH của KH đã xóa mềm, `newSession()` + spy `LATIN.test`). Các ca chưa có test tương ứng trực tiếp với 7 phát hiện ở mục 5.
- **Trục A (Trợ năng / i18n):** Gói A không chứa component UI; đã kiểm các chuỗi hiển thị sinh từ domain/db (`formatDate`, `formatVndCompact`, `formatPercent`, `formatFileSize`, `kyc-catalog.ts` câu hỏi gợi ý & nhãn, ghi chú `SYSTEM` "Hồ sơ KH: …", `TrashOwner.customer.code` hỗ trợ tên nút khôi phục phân biệt KH trùng tên). Không thấy lỗi.

## 9. Phụ lục

### Nguồn probe đã tạo và chạy (trong `C:\workspace\neon-r6\neon\A\`)
- `probe-diff-and-domain.mjs` — kiểm toàn bộ 770 `\p{Nd}` trên `byName`, `searchText`, `isLabel`, `parseVnd`, `formatPercent`, `formatFileSize`, `parseQuickDate`, `customRangeMaxEnd`, `shift`.
- `probe-backup-and-kyc.mjs` — tái hiện `NER6-A1`, `NER6-A5`, `NER6-A7`, kiểm Rule 3/7/8/15.
- `probe-commands-and-db.mjs` — tái hiện `NER6-A2`, `NER6-A4`, `NER6-A6`, kiểm `purgeTrash` + `VACUUM` + statement cache, kiểm `softDeleteAppointment` trên `RESCHEDULED`.
- `probe-commands-3b.mjs` — tái hiện `NER6-A3`, kiểm `purgeTrash` giữ `RESCHEDULED` còn lịch con sống.
- `probe-confirm.mjs` — xác nhận `NER6-A2` hỏng vĩnh viễn Rule 4 kể cả khi đồng hồ tiến sang ngày sau và `NER6-A5` lọt vòng `exportBackup` → `importBackup`.
- `probe-extra.mjs` — kiểm biên 1900/2100/2028 của `parseQuickDate`, `comparisonWindows`, `customRangeMaxEnd`, trùng tên `team`, `recordKycNote` batch/rollback, `editMeetingOutcome` ngày sai, backup `settings`/tương lai/KH khác.
- `probe-load-data.mjs` — kiểm dữ liệu tải `seed6` (sha256, đối chiếu chéo chỉ số, `TrashOwner.customer.code`, `byName` 10 255 mục, `purgeTrash` + tái nhập).

### Tự khai cuối gói
- `Mạng / GitHub / web:` không dùng
- `Đọc / ghi ngoài neon-r6:` không
- `git status --short của code\ cuối gói:` rỗng
- **Giờ xong:** `2026-12-01 01:44 +07:00`
