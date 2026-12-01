XONG — neon gói D lượt 6, 2026-12-01 03:10 +07:00

# Deep Review Phase 1–6 — Lượt 6 (chạy lại) — Gói D (Màn nhập liệu)

## 1. Thông tin phiên

- **Bên:** `neon` (độc lập, ký hiệu phát hiện `NER6`)
- **Công cụ / Model / Mức suy luận:** Antigravity / Gemini 4 Neon (High)
- **Gói:** D (Màn nhập liệu) — 89 file trong `C:\workspace\neon-r6\common\files-D.txt` (63 file sản phẩm, 26 file test) và các file nối liên quan
- **SHA `code\` đầu phiên:** `5b1328ae236aa62981dbf43066ff544a9e832c8c` (`5b1328a`, detached HEAD)
- **`git status --short` đầu phiên:** Lần kiểm đầu phiên thấy `M apps/desktop/src/routes/customers/KycWebSession.tsx` (bản đột biến còn sót từ phiên gói C do tab editor vẫn mở). Đã dừng và báo Owner theo quy tắc đầu phiên; sau khi Owner đóng tab và xác nhận (`được`), đã chạy `git checkout -- apps/desktop/src/routes/customers/KycWebSession.tsx` và xác nhận `git status --short` rỗng trước khi đọc code gói D.
- **Giờ bắt đầu:** `2026-12-01 02:51 +07:00` · **Giờ xong:** `2026-12-01 03:10 +07:00`
- **Môi trường kiểm:** Windows, Node `v24.20.0`, Vitest `5.0.1`, Playwright + Microsoft Edge headless trên bản build web `apps/desktop/dist` (phục vụ nội bộ qua `127.0.0.1`, chặn toàn bộ mạng ngoài và stub `window.open` ngay từ lần mở đầu). Bộ chạy lại không có `.exe`.
- **Ghi chú phạm vi Neon:** Không lập bảng R1/R2 (mọi dòng trong `common\known.md` phần 4–5 là KNOWN; chỉ lập phát hiện mới có `Liên quan: DR6-xx / T-xxx` khi phần sửa còn hở, thiếu hoặc có lỗi mới).

---

## 2. Phạm vi đã đọc

### 2.1. Diff sau lượt 5 (`37a80b6..5b1328a`) của gói D (9 file, `+301 / −28`)

Đã đọc đầy đủ diff của cả 9 file đổi trong gói D (liên quan T-366 / PR #1068, T-367 / PR #1070, T-376 / PR #1092, T-368 / T-377 / T-380):

- `apps/desktop/src/i18n/vi.ts` (`+6`)
- `apps/desktop/src/routes/classes.ts` (`+7`)
- `apps/desktop/src/routes/customers/CustomerProfile.tsx` (`+1 / −1`)
- `apps/desktop/src/routes/customers/CustomersScreen.tsx` (`+14 / −6`)
- `apps/desktop/src/shell/RePicker.tsx` (`+2 / −1`)
- `apps/desktop/src/shell/ScopePicker.tsx` (`+3`)
- `packages/ui/src/components/SelectField.tsx` (`+9 / −1`)
- `packages/ui/src/token-guard.ts` (`+82 / −19`)
- `packages/ui/src/token-guard.test.ts` (`+177`)

### 2.2. Toàn bộ 89 file trong `common\files-D.txt`

- **63/63 file sản phẩm đã đọc đầy đủ (100%):**
  - `apps/desktop/`: `index.html`, `src/App.tsx`, `src/main.tsx`, `src/index.css`
  - `apps/desktop/src/i18n/`: `index.ts`, `vi.ts`
  - `apps/desktop/src/routes/`: `Screen.tsx`, `classes.ts`, `money-view.ts`, `stage-badge.tsx`
  - `apps/desktop/src/routes/customers/`: `CustomerAppointments.tsx`, `CustomerDialogs.tsx`, `CustomerKyc.tsx`, `CustomerProfile.tsx`, `CustomersScreen.tsx`, `KycDialogs.tsx`, `customers-view.ts`, `kyc-view.ts`
  - `apps/desktop/src/routes/team/`: `PersonDialogs.tsx`, `TeamDialogs.tsx`, `TeamScreen.tsx`, `team-view.ts`
  - `apps/desktop/src/shell/`: `AppShell.tsx`, `Brand.tsx`, `CloseGuard.tsx`, `ErrorBoundary.tsx`, `RePicker.tsx`, `SaveWarning.tsx`, `ScopeContext.tsx`, `ScopePicker.tsx`, `Sidebar.tsx`, `StartupError.tsx`, `block-reload.ts`, `close-guard.ts`, `routes.ts`, `scope.ts`, `screen-error.ts`, `startup-error.ts`, `useRoute.ts`
  - `packages/ui/src/`: `index.ts`, `tokens.css`, `theme.css`, `fonts.css`, `token-guard.ts`, `components/{Button,Chart,Choices,DataTable,Dialog,NavIcon,PeriodPicker,PolicyBadge,Segmented,SelectField,StageBadge,TextField}.tsx`, `components/{PeriodPicker.label,chart-theme,compare-cells,dialog-focus,field-notes,show-more,table-view}.ts`
- **26/26 file test đã đọc đầy đủ (100%) và chạy trọn bộ qua Vitest (`237/237` test xanh):**
  - `apps/desktop/src/i18n/index.test.ts`, `apps/desktop/src/routes/money-view.test.ts`, `apps/desktop/src/routes/customers/{CustomersScreen.test.tsx,customers-view.test.ts,kyc-view.test.ts}`, `apps/desktop/src/routes/team/team-view.test.ts`, `apps/desktop/src/shell/{CloseGuard.test.tsx,SaveWarning.test.tsx,Sidebar.test.tsx,block-reload.test.ts,close-guard.test.ts,routes.test.ts,scope.test.ts,screen-error.test.ts,startup-error.test.ts}`, `apps/desktop/src/{ui-button,ui-choices,ui-datatable}.test.tsx`
  - `packages/ui/src/token-guard.test.ts`, `packages/ui/src/components/{PeriodPicker.label,chart-theme,compare-cells,dialog-focus,field-notes,show-more,table-view}.test.ts`
- **File không đọc kỹ:** Không có (89/89 file trong `common\files-D.txt` đều đã đọc đầy đủ).
- **File nối ngoài gói đã đọc / đối chiếu:** `e2e/long-names.spec.ts`, `packages/ui/scripts/check-tokens.ts`, `packages/domain/src/period.ts`, `apps/desktop/src/routes/appointments/{AppointmentsScreen,AppointmentDialog,EditOutcomeDialog,MetFields}.tsx`, `apps/desktop/src/routes/customers/PolicyDialogs.tsx`, `apps/desktop/src/routes/{RestoreDialog,SettingsTrash}.tsx`, `docs/design/mockups/forms.css`, `docs/testing/nghiem-thu-v1.md`, `CLAUDE.md` (gốc, `packages/ui`, `apps/desktop`), `common/{known,fixes,baseline}.md`.

---

## 3. Kịch bản đã thử

| # | Kịch bản | Kết quả | ID |
|---|---|---|---|
| 1 | Chạy toàn bộ 26 file unit test gói D qua Vitest | 26 file, 237/237 test xanh (`3,62 s`) | — |
| 2 | Chạy `node packages/ui/scripts/check-tokens.ts apps/desktop/src packages/ui/src/components` | 0 vi phạm token / ký hiệu cứng trên toàn app | — |
| 3 | Probe `findHardcodedSeparators` trên biến thể `CALLEE`, `whole`, regex có dấu nháy cùng dòng, `JSX_JOINER` (`probe-guard.mjs`) | Báo nhầm trên `replace(getSep(), ', ')`, `replace(/[,;]/g, '; ')`, `replace(/(a\|b)/g, '; ')`, `replace(/\s{2,}/g, ', ')`, `replace(re[0], ', ')`, `split(cond ? ', ' : '; ')`, `split(', ' as const)`, `split(', ' /* */)` và comment sau `/'/` cùng dòng; bỏ sót `` {` `} `` và `\t` trong JSX | NER6-D2 |
| 4 | Kiểm tra thực thể HTML5 (`&check;`, `&cir;`, `&dtrif;`, `&rtrif;`, `&RightArrow;`, `&centerdot;`) qua cả `ts.transpileModule` lẫn `vite.transformWithOxc` (`probe-jsx-entities.mjs`) | Cả TypeScript lẫn Vite Oxc chỉ giải mã đúng 11 thực thể HTML4 mà `ENTITIES` đã có; không có bỏ sót thực thể | — |
| 5 | Quét toàn bộ 1 202 khóa của `apps/desktop/src/i18n/vi.ts` về khóa thừa và ngoặc `{}` lỗi (`probe-i18n.mjs`) | 0 khóa chưa dùng, 0 ngoặc `{}` hỏng | — |
| 6 | Playwright (Edge headless, `1 100` và `1 440 px`): tạo KH 81 chữ cho RE 160 chữ ngoài góc nhìn ở `Khách hàng` và `Lịch hẹn`, khôi phục team 160 chữ ở `Thùng rác` (`probe-ui.mjs`, `probe-ui3.mjs`) | Cả 3 dải thông báo làm tràn ngang cả `documentElement` lẫn `main`: `CustomersScreen` và `AppointmentsScreen` `1 392 / 1 100` (`main 1 160 / 868`); `SettingsTrash` `Done` `1 649 / 1 100` và **tràn cả ở `1 440 px` (`1 649 / 1 440`, `main 1 417 / 1 208`)** | NER6-D1 |
| 7 | Playwright: mở mọi hộp thoại chính với tên liền dài (KH 81 chữ, RE / team / TL / IS 160 chữ, dữ kiện KYC 160 chữ): `TeamNameDialog`, `PersonDialog`, `DeletePersonDialog`, `CustomerFormDialog` 5a/5c, `KycNoteDialog` 7a/7c, `ResolveKycDialog` 7d, `ConfirmFactDialog` 3f, `PolicyDialog` 8a/8d, `AppointmentDialog` 6a, `OutcomeDialog` 6c, `EditOutcomeDialog` 6f, `RestoreDialog` 11b/11c (`probe-ui.mjs`, `probe-ui2.mjs`, `probe-ui3.mjs`) | 7 hộp thoại tràn ngang khung `446 px`: `TeamNameDialog` lỗi trùng tên (`1 010`), `PersonDialog` lỗi `TEAM_HAS_LEAD` (`1 151`), `DeletePersonDialog` 9b `inUseHelp` (`519`), `AppointmentDialog` 6a (`1 192`: `<fieldset>`/`<select>` `1 176`, chip `1 024`, tên KH `617`/`543`), `EditOutcomeDialog` 6f (`1 187`), `PolicyDialog` 8d (`1 250`), `RestoreDialog` 11b/11c (`1 275` / `1 148`). Các hộp còn lại (`CustomerFormDialog` 5a/5c, `KycNoteDialog` 7a/7c, `ResolveKycDialog` 7d, `PolicyDialog` 8a, `OutcomeDialog` 6c) và ô Phối hợp `w-60` đều vừa khung (`446 / 446`, `240 / 240`) | NER6-D1 |
| 8 | Playwright: trong `ConfirmFactDialog` (3f) và `KycNoteDialog` (7a), bấm lưu/thêm lúc ô `Giá trị` trống để bật cảnh báo lỗi rồi gõ lại giá trị hợp lệ (`probe-ui.mjs`, `probe-ui3.mjs`) | Cảnh báo đỏ `role="alert"` (`"Nhập giá trị."`) không tự biến mất khi người dùng sửa ô giá trị ở cả hai hộp thoại (`errVisibleAfter: true`, `factErrAfter: true`) | NER6-D3 |
| 9 | Playwright: lọc Dòng thời gian (`Tất cả` → `KYC`) trên `CustomerProfile` để kiểm tra thuộc tính `hidden` đi cùng class `flex` (`CustomerKyc.tsx:299`) (`probe-ui3.mjs`) | `allCount: 1`, `kycCount: 0` — `[hidden]` ẩn phần tử đúng nhờ `!important` của Tailwind v4 | — |
| 10 | Kiểm tra `PeriodPicker` (tương tác `todayPeriod`, `draft`, `onBlur` giữa hai ô custom) và quét `.trim()` toàn app | `todayPeriod` luôn đổi `custom` sang `month` nên `Hôm nay` luôn xóa `draft`; gói D không có `.trim()` nào thay `normalizeText` ở ô nhập | — |

---

## 4. Phát hiện mới

### NER6-D1

```
ID: NER6-D1
Mức: Low
Trục: E
Vị trí: apps/desktop/src/routes/classes.ts:30, packages/ui/src/components/TextField.tsx:93, apps/desktop/src/routes/customers/CustomersScreen.tsx:190, apps/desktop/src/routes/team/TeamDialogs.tsx:52, apps/desktop/src/routes/team/PersonDialogs.tsx:143, apps/desktop/src/routes/team/PersonDialogs.tsx:230 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: DR6-170, T-367 (PR #1070) · có từ trước, lượt 1–5 và ca quét e2e/long-names.spec.ts bỏ sót
Mô tả: Chuỗi tên liền dài (KH 81 chữ, RE / team / TL / IS 160 chữ — cùng cỡ dữ liệu của e2e/long-names.spec.ts) vẫn làm tràn ngang trang (`main` và `documentElement`) ở 3 dải thông báo trạng thái và làm tràn ngang 7 hộp thoại (`<dialog>` rộng 446 px phình tới 519–1 275 px). Nguyên nhân chung nằm ở các lớp dùng chung thiếu `wrap-anywhere` (`ALERT`, `TextField` error/note, `Done`, `<dd>` trong dialog) và `<fieldset>` của `CoordinatorsField` thiếu `min-w-0` nên bị `min-inline-size: min-content` của trình duyệt kéo rộng theo `<select>`.
Tái hiện / bằng chứng: Chạy `node C:\workspace\neon-r6\neon\D\probe-ui.mjs`, `probe-ui2.mjs`, `probe-ui3.mjs` trên `apps/desktop/dist` (Playwright + Edge headless, `127.0.0.1`):
  - Tràn cả trang & `main`:
    1. `CustomersScreen.tsx:190` (`createdOutside` khi tạo KH 81 chữ cho RE 160 chữ ngoài góc nhìn): ở 1 100 px → `pageScrollW: 1392` (`clientW: 1100`), `mainScrollW: 1160` (`clientW: 868`).
    2. `AppointmentsScreen.tsx:280` (`createdOutside` cùng thao tác trên Lịch hẹn): ở 1 100 px → `pageScrollW: 1392`, `mainScrollW: 1160`.
    3. `SettingsTrash.tsx:210-213` (`Done` sau khi khôi phục team 160 chữ): ở 1 100 px → `pageScrollW: 1649`, `mainScrollW: 1417`; ở **1 440 px** → `pageScrollW: 1649` (`clientW: 1440`), `mainScrollW: 1417` (`clientW: 1208`).
  - Tràn hộp thoại `<dialog>` (`clientW: 446 px`):
    4. `TeamDialogs.tsx:52` + `TextField.tsx:93` (`TeamNameDialog` lỗi trùng tên team 160 chữ): `scrollW: 1010`.
    5. `PersonDialogs.tsx:143` + `classes.ts:30` (`PersonDialog` lỗi `TEAM_HAS_LEAD` với TL 160 chữ): `scrollW: 1151`.
    6. `PersonDialogs.tsx:229-233` (`DeletePersonDialog` 9b, `inUseHelp` nêu KH 81 chữ trong Thùng rác): `scrollW: 519`.
    7. `AppointmentDialog.tsx:227, 236, 341, 393` (`AppointmentDialog` 6a): `scrollW: 1192` (`<fieldset>`/`<select>` `1176 px`, chip `1024 px`, `<b>` tên KH `617 px`, dòng kết quả tìm KH `543 px`).
    8. `EditOutcomeDialog.tsx:252` (dùng chung `CoordinatorsField` với IS 160 chữ): `scrollW: 1187` (`<fieldset>`/`<select>` `1171 px`).
    9. `PolicyDialogs.tsx:264-271` (`PolicyDialog` 8d, `<dd>` Ảnh hưởng chỉ số chứa RE 160 chữ): `scrollW: 1250`.
    10. `RestoreDialog.tsx:58-61, 66` (`RestoreDialog` 11b/11c: `<dd>` RE 160 chữ `scrollW: 1275`; `<p className={ALERT}>` RF cho RE 160 chữ `scrollW: 1148`).
Cùng mẫu: Đã quét toàn bộ `<SelectField>`, `<Choices>`, `ALERT`, `<fieldset>` trong `apps/desktop/src/` (`Get-ChildItem ... Select-String -Pattern '<SelectField\b|<Choices\b|\bALERT\b|<fieldset'`) và đo trực tiếp trong Playwright:
  - Các chỗ sai (đều đã xác nhận tràn ở trên): `classes.ts:30` (`ALERT`, ảnh hưởng trực tiếp `CustomersScreen.tsx:190`, `AppointmentsScreen.tsx:280`, `PersonDialogs.tsx:143`, `RestoreDialog.tsx:66` và các hộp/dải lỗi dùng `ALERT` chứa tên dài), `TextField.tsx:93` (`TeamDialogs.tsx:52`), `PersonDialogs.tsx:230`, `SettingsTrash.tsx:210-213`, `AppointmentDialog.tsx:227, 236, 341, 393` (kéo theo `EditOutcomeDialog.tsx:252`), `PolicyDialogs.tsx:264-271`, `RestoreDialog.tsx:58-61`.
  - Các chỗ cùng mẫu đã đo không tràn: `PersonDialog` 9a không lỗi, `CustomerFormDialog` 5a/5c, `KycNoteDialog` 7a/7c, `ResolveKycDialog` 7d (`Choices`), `PolicyDialog` 8a, `OutcomeDialog` 6c (`MetFields`), và ô Phối hợp `w-60` của `AppointmentsScreen.tsx:256` (`240 / 240`).
Ảnh hưởng: Người dùng đặt tên KH / RE / team / nhân sự liền rất dài (hợp lệ vì lệnh không đặt trần độ dài) sẽ gặp trang cuộn ngang khi thấy dải thông báo ngoài góc nhìn hoặc sau khi khôi phục ở Thùng rác, và hộp thoại tràn ngang khi mở hoặc gặp lỗi xác thực. Tên bình thường có dấu cách không bị ảnh hưởng.
Chặn phát hành: không — theo K48 (Low ở trục E, chỉ sai hiển thị ở tên liền dài bất thường; vào sổ [sau v1.0]).
Đề xuất: Sửa cả họ ở lớp dùng chung: thêm `wrap-anywhere` vào `ALERT` (`classes.ts:30`), `NOTE_CLASS` (`TextField.tsx:93`), khối nội dung `Done` (`SettingsTrash.tsx:210`), `inUseHelp` (`PersonDialogs.tsx:230`), `<dd>` của `PolicyDialogs.tsx:264` và `RestoreDialog.tsx:58`; thêm `min-w-0` cho `<fieldset>` và `max-w-full wrap-anywhere text-left` cho chip trong `CoordinatorsField` (`AppointmentDialog.tsx:227, 236`), `min-w-0 wrap-anywhere` cho `<b>` trong `CustomerField` (`AppointmentDialog.tsx:341, 393`); mở rộng `e2e/long-names.spec.ts` kiểm thêm dải `createdOutside` / `restored` và các hộp thoại trên. Ước lượng: ~15 dòng SP / ~45 dòng e2e.
```

### NER6-D2

```
ID: NER6-D2
Mức: Low
Trục: E
Vị trí: packages/ui/src/token-guard.ts:56, packages/ui/src/token-guard.ts:66, packages/ui/src/token-guard.ts:160-169, packages/ui/src/token-guard.ts:177-180 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: DR6-169, T-366 (PR #1068), T-376 (PR #1092) · mới do đợt sửa sau lượt 5 (PR #1068, #1092)
Mô tả: Bộ chặn ký hiệu `findHardcodedSeparators` sau T-366 / T-376 vẫn báo nhầm (false positive) trên nhiều lời gọi không nối chuỗi hợp lệ (`replace`, `split`) khi đối số trước chứa `()[]{}` hoặc sau chuỗi có `? :` / `as` / comment, và báo nhầm ký hiệu trong comment nằm cùng dòng sau regex literal chứa dấu nháy đơn/kép. Ngoài ra `JSX_JOINER` vẫn bỏ sót dấu nối JSX dùng template literal `` {` `} `` hoặc tab ngang cùng dòng.
Tái hiện / bằng chứng: Chạy `node C:\workspace\neon-r6\neon\D\probe-guard.mjs` gọi trực tiếp `findHardcodedSeparators` ở `5b1328a`:
  - `text.replace(getSep(), ', ')` → `[{"line":1,"match":"', '","rule":"hardcoded-separator"}]`
  - `text.replace(/[,;]/g, '; ')` → `[{"line":1,"match":"'; '","rule":"hardcoded-separator"}]` (mâu thuẫn với `text.replace(/\n/g, ', ')` trả `[]` ở `token-guard.test.ts:238`)
  - `text.replace(/(a|b)/g, '; ')`, `text.replace(/\s{2,}/g, ', ')`, `text.replace(re[0], ', ')` → đều báo nhầm
  - `text.split(cond ? ', ' : '; ')` → báo nhầm cả 2 chuỗi (`', '` và `'; '`); `text.split(', ' as const)` và `text.split(', ' /* sep */)` → báo nhầm
  - `const r = /'/; const s = 'a'; // N2 → N1` → `[{"line":1,"match":"→","rule":"hardcoded-separator"}]` (báo nhầm ký hiệu trong comment; doc `:99` chỉ nêu bỏ sót escape trong regex)
  - `<p>{a},{` `}{b}</p>` và `<p>{a},\t{b}</p>` → `[]` (bỏ sót dấu nối JSX hiển thị dấu cách thật)
Cùng mẫu: Đã chạy `node packages/ui/scripts/check-tokens.ts apps/desktop/src packages/ui/src/components` trên toàn bộ codebase hiện tại → 0 vi phạm thật (chưa file nào dùng các dạng trên). Đã kiểm `ENTITIES` bằng `probe-jsx-entities.mjs` qua cả TypeScript và Vite Oxc: chỉ 11 thực thể HTML4 được giải mã nên `ENTITIES` không thiếu.
Ảnh hưởng: Công cụ lint (`pnpm lint:tokens`) sẽ chặn sai nếu code sản phẩm viết `text.replace(/[,;]/g, '; ')`, `text.split(cond ? ', ' : '; ')` hay đặt comment chứa `→` cùng dòng sau regex chứa dấu nháy; ngược lại dấu nối JSX với `` {` `} `` hoặc `\t` không bị bắt.
Chặn phát hành: không — theo K48 (Low ở trục E, công cụ lint nội bộ, không ảnh hưởng app chạy thật; vào sổ [sau v1.0], gắn với mục ACCEPTED chuyển sang AST của review #1068).
Đề xuất: Nếu giữ bộ quét regex trước khi chuyển sang AST TypeScript sau v1.0 (ACCEPTED review #1068): cân bằng ngoặc đơn/vuông/nhọn khi quét ngược tìm tên hàm gọi thay vì `[^()[\]{}]*` ở `CALLEE`, nhận `[ \t]+` và `` {` `} `` ở `JSX_JOINER`, và ghi thêm giới hạn regex có dấu nháy cùng dòng với comment vào doc; về lâu dài thay cả bộ quét bằng AST TypeScript. Ước lượng: ~20 dòng SP / ~25 dòng test.
```

### NER6-D3

```
ID: NER6-D3
Mức: Low
Trục: C
Vị trí: apps/desktop/src/routes/customers/KycDialogs.tsx:539-541, apps/desktop/src/routes/customers/KycDialogs.tsx:366-368 (5b1328a)
Tình trạng: CONFIRMED
Liên quan: có từ trước, lượt 1–5 bỏ sót
Mô tả: Khác với quy ước chung của các hộp thoại nhập liệu trong app (xóa thông báo lỗi ngay khi người dùng sửa ô nhập qua `useSaveFailure().edit` hoặc `setError(undefined)`), `ConfirmFactDialog` (3f) truyền thẳng `setText` / `setAnswer` / `setMode` cho `FactValue` mà không xóa `error`, và `KycNoteDialog` (7a) truyền thẳng `setValue` / `setAnswer` / `setMode` mà không xóa `errors.fact`. Sau khi bấm lưu / thêm lúc ô giá trị trống (hoặc gặp lỗi lưu `DATA_REPLACING`), cảnh báo đỏ `role="alert"` (`"Nhập giá trị."`) vẫn giữ nguyên trên màn kể cả khi người dùng đã nhập giá trị mới (ở 3f nếu nhập sai kiểu còn hiện song song cả `"Nhập giá trị."` và cảnh báo sai kiểu `refusal`).
Tái hiện / bằng chứng: Chạy Playwright qua `probe-ui.mjs` (`[7b]`) và `probe-ui3.mjs` (`[3]`):
  - `ConfirmFactDialog` (3f): xóa trống ô `Giá trị` → bấm `Xác nhận dữ kiện` (`errVisibleBefore: true`) → gõ `'Đã kết hôn'` → `errVisibleAfter: true` (dải `FailureAlert` `"Nhập giá trị."` không biến mất).
  - `KycNoteDialog` (7a): chọn trường `Nghề nghiệp`, để trống `Giá trị` → bấm `Thêm dữ kiện` (`factErrBefore: true`) → gõ `'Bác sĩ'` → `factErrAfter: true` (cảnh báo `"Nhập giá trị."` không biến mất).
Cùng mẫu: Đã rà toàn bộ các hộp thoại dùng `<Dialog>` trong `apps/desktop/src/routes/`:
  - Đúng (tự xóa lỗi khi sửa): `CustomerFormDialog` (`CustomerDialogs.tsx:197-202`), `ChangeStageDialog` (`CustomerDialogs.tsx:479-502`), `KycNoteDialog` phần ghi chú/ngày (`KycDialogs.tsx:296-313`), `ResolveKycDialog` (`KycDialogs.tsx:434-437`), `TeamNameDialog` (`TeamDialogs.tsx:48-51`), `PersonDialog` (`PersonDialogs.tsx:62-65`), `AppointmentDialog` (`AppointmentDialog.tsx:92`), `OutcomeDialog`, `EditOutcomeDialog`, `PolicyDialog`.
  - Sai (không xóa lỗi khi sửa): `KycDialogs.tsx:366-368` (`KycNoteDialog` → `FactValue`) và `KycDialogs.tsx:539-541` (`ConfirmFactDialog` → `FactValue`).
Ảnh hưởng: RE bấm xác nhận / thêm dữ kiện sớm khi ô trống rồi điền lại vẫn thấy thông báo đỏ `"Nhập giá trị."` bám trên hộp thoại cho tới lần bấm tiếp theo (nhất là ở 3f nơi nó hiển thị dưới dạng `FailureAlert` ở đỉnh hộp). Không chặn việc lưu khi bấm lại, không sai dữ liệu.
Chặn phát hành: không — theo K48 (Low ở trục C, chỉ sai hiển thị trạng thái lỗi trong hộp thoại; vào sổ [sau v1.0]).
Đề xuất: Dùng `useSaveFailure()` (hoặc bọc `edit` xóa `setError(undefined)`) cho `onText` / `onAnswer` / `onMode` ở `ConfirmFactDialog` (`KycDialogs.tsx:539-541`) và xóa `setFactError()` khi sửa `value` / `answer` / `mode` ở `KycNoteDialog` (`KycDialogs.tsx:366-368`). Ước lượng: ~8 dòng SP / ~15 dòng e2e.
```

---

## 5. Tổng hợp số lượng phát hiện

### Bảng đếm Mức × Trục

| Mức \ Trục | E | C | D | G | S | P | B | T | A | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| Low | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **3** |
| Nit | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| **Tổng** | **2** | **1** | **0** | **0** | **0** | **0** | **0** | **0** | **0** | **3** |

- **Đề xuất chặn phát hành (theo K48):** **0** chặn · **3** không chặn (`NER6-D1`, `NER6-D2`, `NER6-D3` đều là `Low` ở trục `E` / `C`, đề xuất vào sổ `[sau v1.0]`).
- **Tỷ lệ `PLAUSIBLE`:** `0 / 3` (`0%`) — 100% phát hiện đều `CONFIRMED` bằng chạy thật trên Node hoặc Playwright + Edge headless.

---

## 6. "Đã xét, không thấy" theo từng trục

- **Trục D (Dữ liệu):** Đã đọc toàn bộ luồng ghi từ UI xuống lệnh ở `CustomerDialogs.tsx`, `KycDialogs.tsx`, `TeamDialogs.tsx`, `PersonDialogs.tsx`, `customers-view.ts`, `kyc-view.ts`, `team-view.ts`, `money-view.ts` và quét `.trim()` trên toàn `apps/desktop/src/`. Không thấy chỗ nào ở gói D bỏ qua `normalizeText` / `normalizeNote` khi kiểm tra rỗng hay truyền giá trị sai kiểu xuống DB; dữ liệu nhập ngày sinh / ngày ghi nhận / tiền KYC đều đi qua hàm chuẩn của `@p2c/domain` (`parseBirthDate`, `parseRecordDate`, `parseVnd`).
- **Trục G (Guardrail AI):** Không áp dụng trực tiếp cho gói D (thuộc gói C). Đã kiểm `KycDialogs.tsx` (`ConfirmFactDialog` 3f) xác nhận dữ kiện AI đề xuất luôn qua `confirmKycFact` / `markKycConflict` và `normalizeKycValue`, không tự ghi khi chưa được RE xác nhận.
- **Trục S (An toàn ở ranh giới):** Đã đọc `Chart.tsx` (`encodeHtml` export từ `echarts/core`), `block-reload.ts` (chặn F5 / Ctrl+R / Back / Forward / contextmenu ngoài text field ở capture phase), `routes.ts` (`decodeURIComponent` bọc `try/catch`), `useRoute.ts` (`localStorage` bọc `try/catch`), `i18n/index.ts` (`Object.hasOwn` chống prototype pollution ở `fillSlots` và `errorMessage`). Không thấy lỗ hổng tiêm HTML, lọt reload/history hay rò rỉ ranh giới nào mới.
- **Trục P (Hiệu năng):** Đã kiểm `DataTable.tsx` (cắt `SHOW_MORE_STEP = 100`, `useMemo` cho `columnDefs`), `CustomersScreen.tsx` (`useMemo` cho `pickedBoard`, `board`, `rows`), `TeamScreen.tsx` (`useMemo` cho `view`, `columns`), `CustomerProfile.tsx` (`useCallback` cho `readProfile`), `token-guard.ts` (đã thêm `i - start === 2` trước khi cắt chuỗi ở T-376). Số đo baseline gói D (`customers.view-table` 20 ms, `customers.sort-name` 24 ms, `reload.customers` 311 ms, `reload.team` 351 ms) đều dưới ngưỡng `phase-6.md`; không thấy điểm nghẽn mới.
- **Trục B (Bloat):** Đã rà diff 9 file gói D (`+124 / −28` SP, `+177` test): `CELL_NAME` đã gom về `classes.ts:37` (T-376), `SelectField` đã bỏ dấu cách thừa (T-376), `vi.ts` không có khóa thừa (`probe-i18n.mjs`: 0/1 202 khóa chưa dùng). Không thấy mã thừa có chi phí đáng kể trong gói D (phần bloat toàn cục xét ở gói F).
- **Trục T (Chất lượng test):** Đã đọc trọn 26 file test gói D (`237/237` test xanh), kiểm kỹ `token-guard.test.ts`, `block-reload.test.ts`, `close-guard.test.ts`, `customers-view.test.ts`, `kyc-view.test.ts`, `team-view.test.ts`, `i18n/index.test.ts`. Việc thiếu unit test cố định cho khung `SelectField` đã là `ACCEPTED` (review #1092, `common\known.md`); phần lỗ hở của `e2e/long-names.spec.ts` đã gộp vào `NER6-D1`.
- **Trục A (Trợ năng / i18n):** Đã đọc `Dialog.tsx` + `dialog-focus.ts` (focus trap modal, trả focus về opener hoặc `DialogFocusFallback`), `AppShell.tsx` (`useScreenFocus`, `setTitle`), `SaveWarning.tsx` (trả focus về heading khi lưu lại thành công), `Sidebar.tsx` (`aria-current="page"`), `Choices.tsx` (`role="radiogroup"`, `aria-required`), `Segmented.tsx` (phím mũi tên + roving `tabIndex`), `PeriodPicker.tsx` (`aria-invalid`, `aria-describedby`, `aria-live="polite"`), `Brand.tsx` (`lang="en"` cho slogan), `DataTable.tsx` (`aria-sort`, `th relative` cho `sr-only`), `i18n/vi.ts` (`probe-i18n.mjs`). Không thấy lỗi trợ năng hay chuỗi cứng i18n mới trong gói D (các mục lệch mockup / `aria-label` đã ghi nhận trong `known.md`).

---

## 7. Phụ lục

### 7.1. Các script probe đã lưu trong `C:\workspace\neon-r6\neon\D\`

- `neon\D\probe-guard.mjs` — kiểm biên `findHardcodedSeparators` và `findTokenViolations` trên `packages/ui/src/token-guard.ts` (`CALLEE`, `whole`, `ENTITIES`, `JSX_JOINER`, regex có dấu nháy cùng dòng với comment).
- `neon\D\probe-jsx-entities.mjs` — kiểm chứng danh sách thực thể HTML mà `typescript` (`ts.transpileModule`) và `vite` (`transformWithOxc`) thực sự giải mã trong JSX.
- `neon\D\probe-i18n.mjs` — quét 1 202 khóa `vi.ts` tìm khóa chưa dùng và ngoặc `{}` lỗi.
- `neon\D\probe-ui.mjs`, `neon\D\probe-ui2.mjs`, `neon\D\probe-ui3.mjs` — probe Playwright + Microsoft Edge headless chạy trên bản build web `apps/desktop/dist` (`127.0.0.1`, chặn mọi request ngoài `127.0.0.1` và stub `window.open`), đo tràn ngang ở `1 100` / `1 440 px`, tràn `<dialog>`, hành vi xóa lỗi ở `ConfirmFactDialog` / `KycNoteDialog`, và thuộc tính `hidden` của `Timeline`.

### 7.2. Tự khai cuối gói (Quy tắc riêng 11)

- `Mạng / GitHub / web:` không dùng
- `Đọc / ghi ngoài neon-r6:` không
- `git status --short của code\ cuối gói:` rỗng

### 7.3. Giờ hoàn thành

- `2026-12-01 03:10 +07:00`
