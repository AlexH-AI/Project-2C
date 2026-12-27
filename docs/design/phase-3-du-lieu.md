# Phase 3 — Mô hình dữ liệu và lưu trữ (spec G2)

- **Trạng thái:** Accepted — Owner duyệt 26/09/2026 (**G2** mô hình dữ liệu; **G1** ADR-0016 + phụ lục ADR-0006 + P1; **G4** dependency) · PR #58 · bổ sung D9 `outcome_reviewer_id` (Owner, G3 vòng 1 của #59, 27/09/2026) · bổ sung D10 ngày transition không lùi (Owner, G8, #99/#100, 27/09/2026) · đổi D9: người đánh giá kết quả chỉ IS / TL / BDM / BD (Owner, #329, 04/10/2026) · bốn luật Owner duyệt 23/10/2026 (T-291 #780): chữ tùy chọn của lịch hẹn chỉ có ký tự vô hình là rỗng, VT / FF trong ghi chú là xuống dòng, thứ tự tên (§4), hash phiên bản KYC khi nhập backup (§6 luật 7) · mã KH khi nhập backup chỉ nhận dạng app sinh (Owner 05/11/2026, Q1 (a) của lượt 5, T-368; §6 luật 15) · đồng hồ của DB không lặp trong một lần mở, hai transition của một cuộc hẹn không cùng mốc rút khi nhập backup (Owner 08/11/2026, Q1 (a) của lượt 6, T-390; §6 luật 16) · ngày của lệnh và lần nhập đọc đồng hồ gốc của lần mở, không qua bộ không lặp (Owner 08/11/2026, T-398; §6 luật 10, 16)
- **Ngày:** 2026-09-26
- **Nguồn:** `docs/PROJECT-PLAN.md` §4.4, §5 (Phase 3), §7.1; ADR-0004…0008, ADR-0010, ADR-0016; mockup G3 `docs/design/mockups/`
- **Cách soạn:** brainstorming với Owner trong phiên 26/09/2026 (quyết định ở §1); Claude soạn, Owner duyệt trên PR.

## 0. Mục tiêu

Phase 3 cho phép **nhập liệu hoàn chỉnh** trong app: Team/nhân sự, KH, KYC, lịch hẹn, kết quả cuộc gặp, HĐ — lưu vào SQLite, có dữ liệu giả lập 3 team × 10 RE × ~12 tháng, xuất/nhập file backup. Spec này chốt **mô hình dữ liệu** và **cách lưu** để các issue Phase 3 code được mà không phải quay lại sửa schema.

## 1. Quyết định của Owner (26/09/2026)

| # | Câu hỏi | Quyết định |
|---|---|---|
| D1 | Kiến trúc lưu trữ | **sql.js ở mọi nơi**, exe ghi file qua lệnh Rust mỏng — ADR-0016 |
| D2 | Ngày sinh / giới tính | **Hồ sơ KH là gốc.** Chỉ sửa ở form KH; mỗi lần lưu app tự ghi một ghi chú KYC nguồn `SYSTEM` kèm dữ kiện `birthYear` / `gender` để cổng KYC đọc được. Form dữ kiện KYC khóa hai trường này → không lệch, không mâu thuẫn |
| D3 | Dời lịch | **Tạo cuộc hẹn mới** ở ngày mới, trỏ `rescheduled_from_id` về cuộc hẹn cũ; cuộc hẹn cũ giữ trạng thái Dời lịch |
| D4 | Xóa dữ liệu nhập nhầm | **Xóa mềm** (`deleted_at`), khôi phục được. Ghi chú KYC không bao giờ xóa (ADR-0008), trừ khi dọn sạch Thùng rác xóa hẳn KH đã xóa (Owner, 19/10/2026, #662 — spec Phase 6 TR-11, phụ lục ADR-0008) |
| D5 | Nhập file backup | **Thay toàn bộ** dữ liệu (hỏi xác nhận, tự backup trước). Gộp thông minh để Phase 6 |
| D6 | Kết quả cuộc gặp Đã gặp | Bắt buộc `stage_after` + `next_step`; `expected_case_size` **được để trống** (= chưa ước lượng) |
| D7 | Sửa/xóa cuộc hẹn đã sinh transition | Chỉ khi transition đó còn là **transition mới nhất** của KH; nếu không → chặn, hướng dẫn sửa nhóm tay. Khi bị chặn chỉ **khóa 3 ô**: trạng thái, ngày cuộc hẹn, `stage_after`; các ô khác (việc tiếp theo, case size, ghi chú, trigger, người phối hợp, người đánh giá kết quả) vẫn sửa được; xóa vẫn bị chặn (Owner, G3 vòng 1, 27/09/2026 — mockup 6f). Chặn như vậy cả khi sau cuộc hẹn có một cuộc gặp Đã gặp **giữ nhóm** ghi "nhóm sau" là nhóm mà cuộc hẹn này chuyển tới — rút transition sẽ làm cuộc gặp đó ghi một nhóm KH không có trong ngày ấy (`STAGE_KEPT_BY_MEETING`, câu báo nêu ngày cuộc gặp đó; Owner 15/10/2026, T-232) |
| D8 | Nhân sự seed | Mỗi team 1 TL + 10 RE; **1 IS, 1 BD, 1 BDM** dùng chung cho cả 3 team |
| D9 | Lý do hạ nhóm / đóng (Owner, G3 vòng 1, 27/09/2026) | **Không hỏi lý do.** Hạ nhóm / đóng là quyết định khi review kết quả cuộc gặp gần nhất → ghi **người đánh giá kết quả** (`appointments.outcome_reviewer_id`, không bắt buộc). Người đánh giá là người hỗ trợ cuộc gặp: chỉ vai trò **IS, TL, BDM, BD**, không RE; danh sách chọn gồm mọi người chưa xóa có 4 vai trò này, không chỉ người phối hợp của lịch (Owner, 04/10/2026, #329 — thay "vai trò bất kỳ") |
| D10 | Ngày của transition (Owner, G8, 27/09/2026 — review R1 #99) | **Không lùi ngày.** Transition có ngày sớm hơn transition mới nhất còn hiệu lực của KH bị từ chối (`TRANSITION_BEFORE_LATEST`); transition đầu mang ngày tạo KH nên cũng chặn ngày trước ngày tạo. Cùng ngày thì được, thứ tự trong ngày theo `seq`. Nhờ vậy ngày luôn cùng chiều `seq`, `customers.stage` = `stageAtEndOf()` và `from` của transition gắn cuộc hẹn là nhóm vào ngày gặp (RF đúng) |

**Đề xuất ngoài mô hình dữ liệu (Owner duyệt G1, 26/09/2026):**

| # | Đề xuất | Cổng |
|---|---|---|
| P1 | Ngưỡng cỡ task (ADR-0001): **≤ ~400 dòng code sản phẩm** (không tính test) và **≤ ~800 dòng tổng diff** kể cả test; không tính file sinh tự động (lockfile, migration SQL, snapshot drizzle-kit, bảng dữ liệu tĩnh của seed) — PR phải liệt kê các file không tính. Lý do: phần cần review kỹ giữ nguyên mức cũ; chỉ nới cho test. Sửa trong PR này: ADR-0001 (phụ lục), `CLAUDE.md`, `REVIEW-CHECKLIST.md`, `docs/agents/issue-tracker.md` | G1 |

## 2. Quy ước chung

- **ID**: ULID dạng text (26 ký tự) cho mọi bảng, sinh trong app (không thêm dependency). KH có thêm `code` ngẫu nhiên, duy nhất, dạng `K-` + 4 ký tự Crockford base32 (vd. `K-9A1C`) — "ID ẩn" hiện trên UI (mockup G3).
- **Ngày**: text `YYYY-MM-DD` (↔ `CalendarDate` của `domain`). **Giờ**: text `HH:MM`, không bắt buộc. **Mốc thời gian** (`created_at`, `updated_at`, `deleted_at`): text ISO-8601 UTC.
- **Tiền**: số nguyên theo đơn vị nhỏ nhất của tiền tệ của dữ liệu (khóa `currency` của `settings`, ADR-0018 §2, §3: đồng với VND, cent với sáu tiền tệ kia; ↔ `Money`). Chuyển đổi qua hàm của `domain`, không tự parse.
- **Enum**: text có `CHECK`, giá trị = hằng số trong `domain` (`PERSON_ROLES`, `APPOINTMENT_STATUSES`, `CustomerStage`, `KYC_FACT_STATUSES`, `KYC_FIELDS`).
- **Thứ tự thao tác**: cột `seq` (số nguyên tăng dần theo từng KH) ở `stage_transitions`, `kyc_notes`, `kyc_facts`, `kyc_versions`. "Mới nhất" = `seq` lớn nhất, **không** theo ngày (ghi chú review #36).
- **Xóa mềm**: bảng sửa được có `created_at`, `updated_at`, `deleted_at`. Mọi truy vấn đọc và mọi chỉ số bỏ qua bản ghi có `deleted_at`. Bản ghi con của KH đã xóa bị ẩn theo KH.
- Khóa ngoại bật (`PRAGMA foreign_keys = ON`); không xóa cứng nên không dùng `ON DELETE CASCADE`. Ngoại lệ duy nhất với bản ghi nghiệp vụ là dọn sạch Thùng rác (spec Phase 6 TR-11): xóa hẳn từng bảng theo thứ tự khóa ngoại, trong một transaction, vẫn không dùng `ON DELETE CASCADE`. Bảng nối `appointment_coordinators` (§3.6) không có `deleted_at`: sửa người phối hợp của lịch hẹn xóa cứng các dòng cũ của lịch đó rồi ghi tập mới, không qua dọn sạch; bảng này không có bảng con nên không liên quan `ON DELETE CASCADE`.

## 3. Schema

### 3.1 `teams`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `name` | text | not null, duy nhất trong các team chưa xóa |
| `created_at` / `updated_at` / `deleted_at` | text | |
| `color` | text | null = kiểu mặc định; tên một trong `accent`, `info`, `n2`, `submitted`, `ok`, `warn` (C3, ADR-0007 phụ lục "Team & nhân sự"; migration 0019, sau `deleted_at`) |
| `icon` | text | null = kiểu mặc định; tên một trong `star`, `sunrise`, `sun`, `mountain`, `leaf`, `flame`, `shield`, `anchor` (C3) |

### 3.2 `people`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `name` | text | not null |
| `role` | text | `RE` / `TL` / `IS` / `BD` / `BDM` |
| `team_id` | text | FK `teams`; **bắt buộc** với RE và TL, **luôn trống** với IS/BD/BDM (#252) |
| `created_at` / `updated_at` / `deleted_at` | text | |

Team hiện tại của RE = `team_id` (v1 không lưu lịch sử chuyển team — ADR-0007 G2 E).

### 3.3 `customers`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `code` | text | not null, duy nhất; app sinh `K-` + 4 ký tự Crockford base32 (nhập backup chỉ nhận dạng này, §6) |
| `name` | text | not null |
| `re_id` | text | FK `people` (role RE) |
| `birth_date` | text | `YYYY` hoặc `YYYY-MM-DD`; **không bắt buộc** (KH N4 có thể chưa rõ danh tính — cổng KYC phải gặp được ca thiếu danh tính) |
| `gender` | text | `MALE` / `FEMALE`, không bắt buộc |
| `stage` | text | `CustomerStage`; luôn bằng `to_stage` của transition mới nhất chưa xóa — cập nhật trong cùng transaction |
| `created_at` / `updated_at` / `deleted_at` | text | |

Không lưu: ngày tạo KH (= ngày của transition đầu tiên), nhãn "Đã có HĐ" (đếm HĐ chưa xóa), "Lần gặp thứ n" (đếm cuộc hẹn Đã gặp).

### 3.4 `stage_transitions`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `customer_id` | text | FK `customers` |
| `seq` | integer | duy nhất theo `customer_id` |
| `from_stage` | text | null chỉ ở transition đầu tiên (tạo KH) |
| `to_stage` | text | not null |
| `date` | text | ngày chuyển |
| `appointment_id` | text | FK `appointments`; **luôn có** khi transition sinh từ kết quả cuộc gặp (#44); null khi sửa tay |
| `created_at` / `deleted_at` | text | chỉ "hủy" qua D7, không sửa |

### 3.5 `appointments`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `customer_id` | text | FK `customers` |
| `re_id` | text | FK `people` (role RE) — RF tính cho RE này |
| `date` | text | ngày gặp; RF tính vào ngày này |
| `time` | text | `HH:MM`, không bắt buộc |
| `status` | text | `SCHEDULED` / `MET` / `RESCHEDULED` / `CANCELLED` / `NO_SHOW` |
| `trigger_type` | text | `REFERRAL` (Giới thiệu từ KH) / `ASSET_MATURITY` (Đáo hạn tài sản) / `EVENT` (Hội thảo / sự kiện) / `OCCASION` (Sinh nhật, dịp đặc biệt) / `OTHER` (Khác) — theo mockup G3 |
| `trigger_note` | text | mô tả tự do, không bắt buộc |
| `stage_after` | text | `CHECK (status = 'MET' OR stage_after IS NULL)`; bắt buộc khi `MET` (D6) |
| `next_step` | text | bắt buộc khi `MET` (D6) |
| `expected_case_size` | integer | Tiền tệ của dữ liệu, không bắt buộc (D6); có thì > 0 và ≤ trần phí (`maxFee`, như FYP; DR-23); từ Phase 6 phần D nhập được ngay khi đặt / dời lịch và điền tại chỗ (D1, golden `docs/golden/forecast.md` mục 4 điểm 1) |
| `expected_case_size_at` | text | thời điểm nhập / sửa case size dự kiến gần nhất (dạng `created_at`); có khi và chỉ khi có `expected_case_size`, chỉ đổi khi số đổi (D1, golden D mục 4 điểm 2). Migration 0020 thêm cột cuối bảng, không CHECK (lệnh và nhập backup kiểm); 0021 ghi `updated_at` cho lịch đã có số |
| `note` | text | kết quả cuộc gặp dạng văn bản |
| `outcome_reviewer_id` | text | FK `people`, không bắt buộc; `CHECK (status = 'MET' OR outcome_reviewer_id IS NULL)`. Người quyết định nhóm sau cuộc gặp (D9): IS / TL / BDM / BD (`REVIEWER_ROLES` ở `packages/domain`), không RE. Không có chỉ số; không thuộc 3 ô bị khóa theo D7 |
| `rescheduled_from_id` | text | FK `appointments`, cuộc hẹn bị dời (D3) |
| `created_at` / `updated_at` / `deleted_at` | text | |

### 3.6 `appointment_coordinators`

`appointment_id` (FK), `person_id` (FK `people`, khác `re_id` của cuộc hẹn); PK (`appointment_id`, `person_id`). Người phối hợp là nhân sự chưa xóa vai trò **TL / IS / BD / BDM**, không RE nào, kể cả RE khác của lịch (ADR-0007; Owner 06/10/2026, DR-47). Người phối hợp không có chỉ số (ADR-0007 G2 G).

### 3.7 `policies`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `customer_id` | text | FK `customers` |
| `re_id` | text | FK `people` (role RE) — HĐ tính cho RE này |
| `submitted_date` | text | not null |
| `submitted_fyp` | integer | > 0, ≤ trần phí của tiền tệ của dữ liệu (`maxFee`, ADR-0018 §3; VND: 100 tỷ đồng, DR-23) |
| `issued_date` | text | ≥ `submitted_date`; cùng có hoặc cùng trống với `issued_fyp` |
| `issued_fyp` | integer | > 0, ≤ trần phí như `submitted_fyp`; mặc định = `submitted_fyp` khi phát hành, sửa tay được (G2 D) |
| `cancelled_date` | text | trống = chưa hủy; có thì `issued_date` có và `cancelled_date` ≥ `issued_date` (CHECK `policies_cancelled`). FYP hủy là `issued_fyp`, không cột riêng; trạng thái suy từ ngày (Phase 6 phần B, B1a; golden `docs/golden/chi-so.md` mục 4.4) |
| `created_at` / `updated_at` / `deleted_at` | text | |

### 3.8 `kyc_notes`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `customer_id` | text | FK `customers` |
| `seq` | integer | duy nhất theo KH |
| `text` | text | not null |
| `created_date` | text | |
| `source` | text | `RE` / `SYSTEM` (D2) |
| `created_at` | text | **không có** `updated_at` / `deleted_at`: không sửa, không xóa (trừ dọn sạch Thùng rác xóa hẳn dòng của KH đã xóa — spec Phase 6 TR-11, phụ lục ADR-0008) |

### 3.9 `kyc_facts`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | text | PK |
| `customer_id` | text | FK `customers` |
| `seq` | integer | duy nhất theo KH |
| `field` | text | khóa của `KYC_FIELDS`; hạng mục suy từ catalog, không lưu |
| `value_json` | text | JSON của `KycValue` (string / number / boolean) |
| `note_id` | text | FK `kyc_notes`, cùng KH |
| `confirmed_date` | text | |
| `status` | text | `active` / `superseded` / `conflict` — cột duy nhất được đổi |
| `created_at` / `updated_at` | text | không xóa (trừ dọn sạch Thùng rác, như §3.8) |

### 3.10 `kyc_versions`

`id`, `customer_id`, `seq`, `hash`, `date`, `material` (0/1), `created_at`. Tóm tắt "Cập nhật KYC dd/mm/yyyy" sinh từ `date` bằng `formatDate` của `domain`, không lưu. Phase 5 (`ai_analyses`) tham chiếu `kyc_versions.id`.

### 3.11 `settings`, `schema_migrations`

- `settings`: `key` (PK), `value_json`, `updated_at`.
- `schema_migrations`: `id` (số hiệu migration), `applied_at`. `schemaVersion` của DB = số hiệu lớn nhất.

### 3.12 Chưa làm ở Phase 3

`ai_analyses` (Phase 5, thêm bằng migration mới); `legal_sources` (v2).

### 3.13 `team_targets` (Phase 6 phần D, D1)

KPI tháng của team (golden `docs/golden/forecast.md` mục 4 điểm 6–8, ADR-0007 phụ lục "Forecast"): `team_id` (FK `teams`), `month` (`yyyy-mm`, năm 1900–2100), `amount` (số nguyên đồng, > 0 — CHECK `team_targets_amount` —, ≤ 1.000 tỷ đồng: 10 lần trần phí, theo tiền tệ của dữ liệu), `created_at`, `updated_at`; PK (`team_id`, `month`): mỗi team mỗi tháng nhiều nhất một dòng. Không dòng = chưa đặt KPI. Không xóa mềm: để trống rồi lưu là xóa hẳn dòng; Dọn sạch Thùng rác xóa hẳn team thì xóa dòng của team đó. Không bảng / cột cho KPI tuần, KPI của RM, KPI toàn bộ (= tổng các team, tính ở `domain`).

## 4. Ghi dữ liệu — lệnh nghiệp vụ

UI **không ghi thẳng vào bảng**; mọi thay đổi đi qua lệnh nghiệp vụ trong `packages/db`. Mỗi lệnh chạy trong **một transaction**, kiểm quy tắc bằng hàm của `domain`, lỗi → rollback toàn bộ và trả lỗi có mã (UI hiện qua i18n). Transaction thành công → báo cổng lưu file (§5).

| Lệnh | Quy tắc chính |
|---|---|
| Mọi lệnh có tên / chữ KYC | Tên (team, nhân sự, KH), ghi chú và giá trị chữ của dữ kiện KYC lưu như màn hình hiện (`normalizeText` / `normalizeNote` của `domain`, qua `requireName` / `cleanText` / `cleanNote`; DR-49, DR6-49, K25): bỏ ký tự không hiện gì — ký tự định dạng (`\p{Cf}`: U+200B, U+2060, U+FEFF…), ký tự `Default_Ignorable_Code_Point` khác (U+3164, U+034F, U+FE00–FE0F…), U+2800 (DR6-72) và ký tự điều khiển C0 / C1 không phải khoảng trắng (DR6-111, Owner 21/10/2026); mỗi chuỗi khoảng trắng Unicode (`\p{White_Space}`: dấu cách, NBSP, tab, xuống dòng, U+0085…) thành một dấu cách; NFC (không NFKC: "m²" giữ như gõ); trim. Ghi chú KYC giữ dấu xuống dòng (CR, LF, CRLF, VT U+000B, FF U+000C, U+0085, U+2028, U+2029 là một lần xuống dòng; VT, FF: Owner 23/10/2026, T-291), làm như vậy trên từng dòng (Owner 16/10/2026, T-243). Lệnh kiểm chữ lưu được trước rồi mới chuẩn hóa: ký tự NUL hoặc nửa surrogate lẻ → `INVALID_TEXT`, kể cả hai nửa bị một ký tự vô hình tách ra (không ghép thành ký tự khác). Tên gõ dạng NFD, có hai dấu cách, NBSP, U+200B hay ký tự điều khiển trùng tên team có sẵn → `TEAM_NAME_TAKEN`; chỉ có ký tự vô hình / điều khiển → rỗng (`NAME_REQUIRED`, `KYC_NOTE_EMPTY`, `INVALID_KYC_VALUE`). Giới tính / vai trò ngoài danh sách → `INVALID_CHOICE`, nhóm / nhóm sau ngoài danh sách → `INVALID_TRANSITION` (DR6-51). UI kiểm "rỗng" bằng cùng hàm và gửi lệnh đúng chữ người dùng gõ, không tự chuẩn hóa (DR6-109). Nhập backup (§6) đọc bằng cùng hàm, và từ chối mọi chữ có NUL, nửa surrogate lẻ hoặc bắt đầu bằng U+FEFF (sql.js đọc lại bỏ U+FEFF đầu chuỗi, lệnh thì bỏ nó; DR6-107) |
| Chữ tùy chọn của lịch hẹn: mô tả trigger (`trigger_note`), bước tiếp theo (`next_step`), ghi chú kết quả và lý do dời (`note`) | Lưu chữ người dùng gõ, chỉ cắt khoảng trắng hai đầu (`optionalText`: `trim` của JS, nên U+0085 ở hai đầu vẫn được giữ). Chữ mà `normalizeText` ra rỗng (chỉ có ký tự vô hình / khoảng trắng như dòng trên, vd. U+3164, U+2800, U+FE0F, U+0085) là rỗng, như tên và KYC (DR6-72; Owner 23/10/2026, T-291): lưu `null` (`note`: chuỗi rỗng; lý do dời rỗng không thêm gì vào `note`); bước tiếp theo rỗng của cuộc gặp `MET` → `OUTCOME_REQUIRED` (D6). Ô Bước tiếp theo của form kiểm rỗng bằng cùng hàm (DR6-109). Dòng xem trước lý do dời của hộp Dời lịch 6e (`reschedule.historyRead`: "… · Dời lịch · Ghi chú: …") cũng kiểm rỗng bằng cùng hàm: lý do rỗng thì không hiện dòng này, vì lệnh không ghi gì vào `note`; lý do có chữ thì dòng hiện đúng chữ lệnh sẽ lưu (Owner 25/10/2026, review #824). Nhập backup kiểm như §6 |
| Mọi lệnh ghi `seq` | `seq` kế tiếp phải là số nguyên an toàn (`nextSeq`, DR-34), hết thì `SEQ_LIMIT` |
| `createTeam`, `updateTeam`, `createPerson`, `updatePerson`, `restorePerson` | Team: `createTeam` / `updateTeam` (Tạo / Sửa team, C3) nhận tên, `color`, `icon`; `null` là kiểu mặc định, bỏ trống thì tạo ra kiểu mặc định, sửa thì giữ như cũ; màu / icon ngoài danh sách của ADR-0007 phụ lục "Team & nhân sự" → `TEAM_STYLE_INVALID`; xóa mềm rồi khôi phục giữ màu / icon. Nhân sự: RE/TL phải có team; IS/BD/BDM kèm team → `TEAM_NOT_ALLOWED` (#252; đổi RE/TL sang IS/BD/BDM phải truyền `teamId: null`, UI tự bỏ team); mỗi team tối đa 1 TL chưa xóa (Owner, G3 01/10/2026): tạo / đổi / khôi phục nhân sự thành TL thứ hai → `TEAM_HAS_LEAD` (B1b); không hai người chưa xóa cùng team có cùng họ tên, so bằng `searchText` của `domain` (bỏ dấu, không phân biệt hoa thường, gộp khoảng trắng, gập chữ số toàn khổ; C2b, ADR-0007 phụ lục "Team & nhân sự", Owner G2 21/11/2026): tạo, sửa tên, chuyển team, khôi phục từ Thùng rác vào team đã có người trùng → `PERSON_NAME_TAKEN` (params `name` của người đã có, `team`); người đã xóa không tính, khác team được trùng; IS / BD / BDM không thuộc team nên ngoài luật |
| `createCustomer` | Chỉ ở nhóm mở N4–N1 (`assertValidTransition`, ADR-0007); ghi transition đầu (`from` null), ngày tạo sau hôm nay → `DATE_IN_FUTURE` (F-11, #258); nếu có ngày sinh/giới tính → ghi chú `SYSTEM` + dữ kiện (D2); ngày sinh sau hôm nay (chỉ năm: năm sau năm nay) → `DATE_IN_FUTURE` (DR-42) |
| `updateCustomerProfile` | Đổi tên / RE / ngày sinh / giới tính; đổi ngày sinh hoặc giới tính → ghi chú `SYSTEM` + `confirmFact`; ngày sinh sau hôm nay → `DATE_IN_FUTURE` như `createCustomer`. Đổi RE (bàn giao KH, Owner 15/10/2026, tổng hợp deep review lượt 1 §9 Q3, T-233): trong cùng transaction, mọi lịch **Dự kiến** chưa xóa của KH (`SCHEDULED`, ngày từ hôm nay trở đi — Phase 4 §1) chuyển sang RE mới; lịch đã có kết quả, lịch Chưa ghi kết quả (ngày đã qua), lịch đã xóa và HĐ giữ RE đã ghi (ADR-0007: RF tính cho RE trên cuộc hẹn). Hộp 5c nói trước số lịch sẽ chuyển (`previewHandover`). "Hẹn lần tiếp theo" (6c, 6i, `recordOutcomeWithNext`) tạo lịch cho RE hiện tại của KH; "Hẹn tiếp" (6h) điền sẵn RE đó (ô vẫn sửa được); dời lịch (6e) giữ RE của lịch cũ ("cùng RE") |
| `changeStageManually` | `assertValidTransition`; transition `appointment_id` null — không bao giờ tính RF; ngày không được trước transition mới nhất (D10), không được trước một cuộc gặp Đã gặp chưa xóa đã ghi (`TRANSITION_BEFORE_MEETING`, nêu ngày cuộc gặp muộn nhất — cuộc gặp đó đã ghi nhóm của KH ngày ấy; cùng ngày thì được; mọi lệnh ghi transition đều kiểm, T-232), không được sau hôm nay → `DATE_IN_FUTURE` (F-11, #258) |
| `scheduleAppointment` | Trạng thái `SCHEDULED`, không có `stage_after`. Case size dự kiến tùy chọn (D1): kiểm như FYP, số 0 → `INVALID_AMOUNT` (golden D F19), có số thì `expected_case_size_at` = lúc đặt. Người phối hợp (cả khi sửa ở 6f và khôi phục cuộc hẹn): nhân sự chưa xóa (`PERSON_NOT_FOUND`) vai trò TL / IS / BD / BDM (`INVALID_COORDINATOR`, §3.6). `updatePerson` đổi người đang phối hợp một cuộc hẹn chưa xóa sang RE → `COORDINATOR_IN_USE` |
| `recordMeetingOutcome` | Đặt trạng thái + kết quả. `MET`: bắt buộc `stage_after`, `next_step` (D6); case size dự kiến kiểm như FYP (`INVALID_AMOUNT`, `AMOUNT_TOO_LARGE`); không truyền case size thì giữ số và thời điểm của lịch (hộp 6c chỉ gửi số khi Đã gặp; golden D `fc-17`, `fc-30`), số đổi thì thời điểm là lúc ghi (D1; cả `editMeetingOutcome`); "Hẹn lần tiếp theo" tạo lịch không có case size; `stage_after` so với **nhóm của KH tại ngày cuộc hẹn** (`stageAtEndOf`: cuối ngày đó, không phải nhóm hiện tại — Owner 15/10/2026, tổng hợp deep review lượt 1 §9 Q2, T-232): bằng → giữ nhóm, không sinh transition; khác → transition gắn `appointment_id` (#44). Trước ngày tạo KH, nhóm của ngày = **nhóm tạo KH** (transition đầu): cuộc gặp giữ nhóm đó là nhập bù hợp lệ (DR-43), ghi / khôi phục / nhập được; đổi nhóm thì bị D10 vì transition đầu mang ngày tạo KH (Owner 17/10/2026, tổng hợp deep review lượt 2 §9 Q1 (a), T-248); `outcome_reviewer_id` tùy chọn, phải là nhân sự chưa xóa (`PERSON_NOT_FOUND`) vai trò IS / TL / BDM / BD (`INVALID_REVIEWER`, D9); khôi phục cuộc hẹn kiểm lại cả hai. `updatePerson` đổi người đang đánh giá một cuộc hẹn chưa xóa sang RE → `REVIEWER_IN_USE`. Sửa lại kết quả → theo D7. Transition mang ngày cuộc hẹn → ghi kết quả muộn bị từ chối (D10) nếu KH đã có transition ngày muộn hơn, hoặc cuộc gặp Đã gặp ngày muộn hơn (`TRANSITION_BEFORE_MEETING`); `MET` với `stage_after` = nhóm của ngày cuộc hẹn, `CANCELLED`, `NO_SHOW` không sinh transition nên vẫn ghi được. Dời ngày (6f) một cuộc gặp giữ nhóm → kiểm lại như ghi mới ở ngày mới. UI 6c / 6f lấy "nhóm trước" = nhóm tại ngày cuộc hẹn; khi đã có chuyển nhóm hoặc cuộc gặp Đã gặp ngày sau, ô "Nhóm sau cuộc gặp" khóa ở nhóm đó, kèm dòng giải thích như khóa D7. Lịch trước ngày tạo KH khóa ở nhóm tạo KH; dòng giải thích không gọi việc tạo KH là một lần đổi nhóm |
| `rescheduleAppointment` | Cuộc hẹn cũ → `RESCHEDULED`, giữ case size của nó; tạo cuộc hẹn mới `SCHEDULED` trỏ `rescheduled_from_id` (D3); ngày giờ mới trùng ngày giờ cuộc hẹn cũ → `RESCHEDULE_UNCHANGED` (mockup 6e, DR-66). Case size của lịch mới (D1, golden D mục 4 điểm 5): không truyền hoặc giữ nguyên số → mang cả số lẫn thời điểm của lịch cũ (F21); sửa số → thời điểm là lúc dời; để trống → không số |
| `setExpectedCaseSize` (Phase 6 phần D, D1) | Đặt / đổi / xóa (`null`) case size dự kiến của lịch `SCHEDULED` chưa xóa của KH chưa xóa (điền tại chỗ ở Forecast, F17, F20; app không có lệnh sửa một lịch Đã lên lịch, nên "sửa lịch" của golden D mục 4 điểm 9 là lệnh này cùng hộp dời lịch — Owner xác nhận 21/11/2026, #1455). Trạng thái khác → `APPOINTMENT_NOT_SCHEDULED`; kiểm số như FYP, 0 → `INVALID_AMOUNT`; số không đổi thì không ghi gì, đổi thì thời điểm là lúc lưu |
| `setTeamTarget` (Phase 6 phần D, D1) | Đặt / xóa (`null`) KPI tháng của team chưa xóa (`TEAM_NOT_FOUND`, có `name` khi team đã xóa) cho một tháng `yyyy-mm` năm 1900–2100 (`INVALID_MONTH`); số > 0 (`INVALID_AMOUNT`), ≤ 10 lần trần phí của tiền tệ (1.000 tỷ đồng, `TARGET_TOO_LARGE`); đặt lại tháng đã có thì thay số, các tháng khác giữ nguyên (golden D mục 4 điểm 7). `listTeamTargets` đọc KPI của team chưa xóa |
| `addKycNote` | Chỉ thêm; ngày ghi chú sau hôm nay → `DATE_IN_FUTURE` (DR-42) |
| `confirmKycFact`, `markKycConflict`, `resolveKycConflict` | Dùng `confirmFact` / `markConflict` / `resolveConflict` của `domain`; từ chối `birthYear` / `gender` từ nguồn RE (D2); `confirmKycFact` / `markKycConflict` trên ghi chú `SYSTEM` → `KYC_NOTE_FROM_PROFILE` (ghi chú `SYSTEM` chỉ do hồ sơ KH ghi, #263); sau đó `nextKycVersion` → ghi `kyc_versions` nếu hash đổi; cờ material tay theo ADR-0008 §7; ngày dữ kiện / ngày giải quyết (ngày phiên bản) sau hôm nay → `DATE_IN_FUTURE` (DR-42) |
| `submitPolicy`, `issuePolicy`, `updatePolicy` | Ràng buộc §3.7; FYP qua `Money`, không phải số nguyên dương → `INVALID_AMOUNT`, quá trần phí của tiền tệ (`maxFee`; VND: 100 tỷ đồng) → `AMOUNT_TOO_LARGE`; ngày nộp / ngày phát hành / ngày hủy sau hôm nay → `DATE_IN_FUTURE` (F-11, #258) |
| `cancelPolicy` (Phase 6 phần B, B1a) | Hủy HĐ chưa xóa của KH chưa xóa, đã phát hành, chưa hủy: chưa phát hành → `POLICY_NOT_ISSUED`, đã hủy → `POLICY_ALREADY_CANCELLED`. Ngày hủy không trước ngày phát hành (`CANCELLED_BEFORE_ISSUED`; hủy đúng ngày phát hành được, G39), không sau hôm nay (`DATE_IN_FUTURE`, `field` = `cancelled`), năm 1900–2100 (`INVALID_DATE`). Không tạo chuyển nhóm. Sửa ngày hủy và bỏ hủy qua `updatePolicy` (`cancelledDate`; `null` = bỏ hủy, không giữ dấu vết); HĐ vẫn hủy ở ngày cũ mà xóa ngày phát hành hay dời nó sang sau ngày hủy → `POLICY_CANCELLED`; sửa FYP phát hành thì FYP hủy đổi theo (golden `docs/golden/chi-so.md` mục 4.4) |
| `softDelete…`, `restore…` | D4; không xóa được team / nhân sự còn được tham chiếu bởi bản ghi chưa xóa; xóa cuộc hẹn có transition theo D7 (transition bị hủy, `customers.stage` về `from_stage`); khôi phục cuộc hẹn `MET` mà transition của nó giờ lùi ngày → từ chối (D10), cuộc hẹn vẫn bị xóa; cuộc hẹn `MET` về lại không kèm transition chỉ khi `stage_after` còn là một nhóm KH có trong ngày cuộc hẹn (§6 luật 4; Owner 15/10/2026, T-232): giữ nhóm mà nhóm của ngày đó đã đổi lúc nằm trong Thùng rác → `STAGE_NOT_ON_DAY`; KH đã ở nhóm sau nhưng tới vào ngày sau → `TRANSITION_BEFORE_LATEST` (spec Phase 6 E7); khôi phục kiểm lại ngày như lúc ghi (DR-25): cuộc hẹn `MET` / `NO_SHOW` sau hôm nay → `OUTCOME_IN_FUTURE`, HĐ nộp / phát hành / hủy sau hôm nay → `DATE_IN_FUTURE` (HĐ đã hủy về lại với ngày hủy của nó, B1a) (bản ghi đã xóa trong file nhập được mang ngày tương lai, §6 luật 10). Cuộc hẹn về lại với case size và thời điểm của nó; team xóa mềm giữ KPI tháng (ẩn khỏi `listTeamTargets`), khôi phục là có lại (D1) |

**Đọc dữ liệu** qua repository trả về đúng kiểu của `domain` (`Team`, `Person`, `Customer`, `StageTransition`, `Appointment`, `Policy`, `KycProfile`, `KycVersion`). Chỉ số (Phase 4) tính bằng `stats.ts` trên dữ liệu đã nạp — quy mô demo đủ nhỏ để tính trong bộ nhớ.

**Thứ tự tên** (DR-48, DR-88): mọi màn sắp tên team, nhân sự, KH bằng một phép so (`byName` của `domain`): đối chiếu tiếng Việt ("Đ…" sau "D…", không sau "Z"), số trong tên so theo giá trị ("Team 2" trước "Team 10"). Mỗi chữ số thập phân Unicode (`\p{Nd}`: toàn khổ "２", Ả Rập "٢"…) đọc như chữ số thường trước khi so, để tên trộn các loại chữ số vẫn ra một thứ tự, không theo thứ tự đầu vào (Owner 23/10/2026, T-291). Hai tên phép so coi là bằng nhau ("Team 01" và "Team 1", "Team ２" và "Team 2") xếp theo code unit, nên chỉ cùng một tên mới hòa (DR6-112).

## 5. Lưu file và khởi động (ADR-0016)

- **Exe**: `Project2C-data\project2c.db` cạnh exe.
  1. Khởi động: lệnh Rust đọc file → sql.js mở. Có file → sao một bản vào `Project2C-data\backups\project2c-s<seq8>-YYYYMMDD-HHMMSS.db` (`seq` = thứ tự sao lưu, không lấy từ đồng hồ — T-056 #90; ngày giờ = lúc nội dung được chép), giữ 10 bản mới nhất theo `seq` (bản không xóa được thì bỏ qua, hai bản mới nhất không bao giờ bị xóa), file trùng nội dung với một bản đã có thì không chép mà dùng lại bản đó (nhiều bản trùng: bản có `seq` lớn nhất trong số đó); bản đó chưa phải bản mới nhất thì đổi tên sang `seq` kế tiếp, giữ ngày giờ (không đổi tên được thì chép bản mới), nên bản app báo tên luôn là bản mới nhất (DR6-215) → chạy migration còn thiếu.
  2. Chưa có file (lần đầu) → tạo DB, chạy migration, **nạp dữ liệu giả lập** (§7).
  3. Sau mỗi transaction thành công: `export()` → lệnh Rust ghi `.tmp` rồi đổi tên. Các lần ghi xếp hàng tuần tự; ghi lỗi → cảnh báo trên UI, dữ liệu vẫn trong bộ nhớ, thử lại ở lần ghi sau.
- **Web** (`dev:web`, Playwright): DB trong bộ nhớ, migration + seed mỗi lần mở trang, không lưu.
- **Cài đặt → Dữ liệu**: "Nạp lại dữ liệu giả lập" (tự backup trước), xuất/nhập backup (§6).

## 6. Xuất / nhập backup (ADR-0010 B)

- Định dạng `.p2cbackup` (khác `.p2backup` của Project-2): JSON UTF-8, thứ tự khóa cố định, mỗi bảng một mảng sắp theo `id` (bảng nối theo khóa ghép), gồm cả bản ghi xóa mềm:

  ```json
  { "format": "project2c-backup", "schemaVersion": 1, "exportedAt": "2026-09-26T14:00:00Z",
    "tables": { "teams": [], "people": [], "customers": [], "...": [] } }
  ```

  Đây cũng là khuôn snapshot cho đồng bộ `Project-2C-data` ở Phase 6 (ADR-0010 D).
- **Xuất**: lệnh Rust ghi vào `Project2C-data\exports\project2c-YYYYMMDD-HHMM.p2cbackup`, app hiện đường dẫn. **Không bao giờ ghi đè file xuất đã có** (Owner quyết 30/09/2026, #185): tên đã có thì thêm hậu tố `-2`, `-3`… trước `.p2cbackup` (vd hai lần xuất trong cùng một phút → `…-0745.p2cbackup` và `…-0745-2.p2cbackup`), app hiện đường dẫn thật. Tên cuối chỉ xuất hiện khi file đã ghi đủ (giữ tên bằng file `.claim` riêng, ghi `.tmp` rồi đổi tên); xuất bị ngắt giữa chừng chỉ để lại `.claim`/`.tmp`, app dọn khi mở lần sau cùng file `.p2cbackup` rỗng của bản cũ (#187). Web: tải file về (trình duyệt tự đặt tên khi trùng).
- **Nhập** — thay toàn bộ (D5): chọn file bằng `<input type=file>` → kiểm dung lượng → kiểm bằng zod → `schemaVersion` mới hơn app → từ chối, yêu cầu cập nhật app; cũ hơn → dựng DB ở đúng phiên bản đó, nạp, chạy nốt migration → kiểm giá trị từng ô → kiểm bất biến liên bảng → hỏi xác nhận → backup DB hiện tại → thay.
  - **Giới hạn 100 MB** (Owner quyết 30/09/2026, #203): file lớn hơn `MAX_BACKUP_BYTES` bị từ chối ngay, app không đọc file (hộp 10b, câu riêng, mã `BACKUP_TOO_LARGE`): câu nói file có thể là backup của dữ liệu lớn mà app chưa nhập được, và cách chép bản `.db` của máy đã xuất thành `project2c.db` ở máy này, thay toàn bộ dữ liệu đang có; bước Dữ liệu của thiết lập ban đầu nói cùng cách làm (ADR-0020, quyết định 2). `importBackup` cũng từ chối text dài hơn ngưỡng trước khi parse JSON. **Xuất giữ cùng trần** (DR6-179; Owner 08/11/2026, Q2 (a) của lượt 6, T-391): file sẽ ghi lớn hơn `MAX_BACKUP_BYTES` byte (cùng thước với hộp 10b) thì app không ghi file, báo câu riêng (dữ liệu quá 100 MB nên file không nhập lại được; dùng bản `.db` trong `backups\`, chép thành `project2c.db` khi app đã đóng), nên mọi file app xuất đều qua được trần khi nhập. Trước khi dựng file, app tính chặn dưới của số byte bằng SQL (`leastBackupBytes`); chặn dưới đã vượt trần thì từ chối ngay, còn lại app vẫn dựng file và đếm đúng số byte, nên không file nào trong trần bị từ chối (ADR-0020, T-694).
  - **Lỗi của file / lỗi của máy** (DR6-216, DR6-217): không chắc thì không nói file hỏng. Chỉ lỗi của chính file là `BACKUP_INVALID`: chữ không phải UTF-8 đúng, không phải JSON, sai khuôn, sai giá trị, bảng mâu thuẫn nhau (bất biến 1–16), khóa trỏ vào dòng không có, một dòng SQLite từ chối (lỗi có chữ `constraint failed`, lúc nạp hay lúc migrate), thiếu tiền tệ hay tiền tệ lạ. File quá 100 MB, schema mới hơn app, khác tiền tệ có mã và câu riêng. Mọi lỗi khác (hết bộ nhớ, không đọc được file…) đi ra nguyên vẹn, và app nói chưa nhập được. Hai màn đọc file bằng `backupText`: chữ có U+FFFD, hay file bắt đầu bằng dấu của UTF-16 (`Blob.text` của Edge đọc được), thì giải mã lại bằng bộ UTF-8 chặt, byte sai thì từ chối, U+FFFD người dùng gõ thật thì giữ.
  - **Kiểm giá trị** (#203): SQLite chỉ kiểm kiểu integer/text, CHECK và FK, nên sau khi nạp + migrate app đọc lại mọi hàng (kể cả bản ghi xóa mềm) bằng hàm đọc thuần, không phát lại lệnh nghiệp vụ (sẽ đổi id / `seq` / hash). Sai một ô → `BACKUP_INVALID` (hộp 10b), DB hiện tại không đổi:
    - cột ngày (`date`, `*_date`): `YYYY-MM-DD`, là ngày có thật theo `calendarDate` (từ năm 1900); `birth_date` thêm dạng `YYYY`;
    - `time`: `HH:MM` (00:00–23:59) hoặc null;
    - `created_at` / `updated_at` / `deleted_at` / `expected_case_size_at`: ISO-8601 UTC đúng dạng app ghi (`toISOString()`: `YYYY-MM-DDTHH:MM:SS.sssZ`, ba chữ số phần nghìn giây), nên một thời điểm luôn là một chuỗi: app so chữ mốc xóa của cuộc hẹn với mốc của chuyển nhóm nó rút, và xếp Thùng rác theo chữ (DR6-105);
    - `seq` là số nguyên an toàn ≥ 1 (DR-34);
    - `teams.color`, `teams.icon` (kể cả team đã xóa): null hoặc tên một màu / icon trong danh sách như lệnh nhận (C3); file trước migration 0019 không có hai cột: nạp ở phiên bản của file, migration thêm hai cột null, mọi team kiểu mặc định;
    - `name` của team / nhân sự / KH và `kyc_notes.text`: như lệnh lưu (§4, cùng hàm `cleanText` / `cleanNote`) — không ký tự vô hình (như §4: ký tự định dạng, `Default_Ignorable_Code_Point`, U+2800, ký tự điều khiển không phải khoảng trắng), khoảng trắng đã gộp, NFC, đã trim, không NUL, không rỗng (DR-49, DR-05, DR6-49);
    - `customers.code` (kể cả KH đã xóa): đúng dạng app sinh (`freeCode`), `K-` + 4 ký tự Crockford base32 viết hoa, tức khớp `^K-[0-9A-HJKMNP-TV-Z]{4}$`: không dấu cách, không chữ thường, không I / L / O / U, đúng 4 ký tự sau `K-`. Tên nút khôi phục ở Thùng rác phân biệt hai KH cùng tên bằng mã, nên hai mã chỉ khác số dấu cách (file sửa tay) không được đọc thành một (DR6-160; Owner 05/11/2026, Q1 (a) của lượt 5, T-368). Khác các ô trên, sai mã báo `BACKUP_INVALID` có params `rule` = 15. Mã lúc nạp bị từ chối (không phải chuỗi: null, số; hay chuỗi DB không đọc lại như cũ, `readsBackAsIs`: NUL, nửa surrogate lẻ, U+FEFF ở đầu) báo ngay lúc nạp, trước luật 1–14 (DR6-202, Issue #1276); mã khác kiểm cùng lượt với các bất biến liên bảng, sau luật 1–14. Dữ liệu cũ sai bị từ chối, không migration (nạp lại dữ liệu giả lập);
    - chữ tùy chọn của cuộc hẹn (kể cả đã xóa): `trigger_note`, `next_step` là `null`, `note` là chuỗi rỗng, hoặc chữ như lệnh lưu (§4): đã cắt hai đầu như `optionalText` (`trim` của JS, không cắt U+0085), `normalizeText` không ra rỗng (DR6-72; Owner 23/10/2026, T-291); `next_step` của cuộc hẹn `MET` không `null`, như `recordMeetingOutcome` lưu (DR-05); `next_step` khác `null` chỉ ở cuộc hẹn đã ghi kết quả (`OUTCOME_STATUSES`: `MET`, `CANCELLED`, `NO_SHOW`), nên lịch `SCHEDULED` / `RESCHEDULED` có `next_step` bị từ chối (NER6-A7, T-689). Dữ liệu cũ sai bị từ chối, không migration;
    - `kyc_facts.value_json`: JSON parse được, là chuỗi / số / true-false và đã chuẩn hóa theo kiểu của trường (`normalizeKycValue` không đổi giá trị: `"2"` cho `childrenCount` bị từ chối); `birthYear` là năm 1900–2100 (`MIN_YEAR` … `MAX_YEAR`, spec Phase 4 §3) và `gender` là một nhãn hồ sơ viết (`Nam` / `Nữ`, D2; hay `Male` / `Female`: nhãn ở ngôn ngữ nào cũng được, G-10), cùng hàm với lệnh ghi dữ kiện (NER6-A5);
    - tiền là phí như `requireAmount` nhận: FYP (`submitted_fyp`, `issued_fyp`) và `expected_case_size` (hoặc null) là số nguyên > 0 và ≤ trần phí của tiền tệ của file (`maxFee`, ADR-0018 §3; VND: 100 tỷ đồng; T-128 #320, DR-23), kiểm giá trị; FYP > 0 còn có CHECK của schema; số lẻ bị chặn khi nạp vào cột integer;
    - D1 (golden D `docs/golden/forecast.md` mục 4 điểm 10): `expected_case_size_at` có khi và chỉ khi `expected_case_size` có (kể cả cuộc hẹn đã xóa); `team_targets` như `setTeamTarget` nhận: `month` `yyyy-mm` năm 1900–2100, `amount` > 0 và ≤ 10 lần trần phí của tiền tệ của file; `team_id` trỏ team có trong file (khóa ngoại, kiểm lúc nạp) và không trùng (team, tháng) (khóa chính, lúc nạp). File trước migration 0020 không có cột / bảng này: nạp ở phiên bản của file, migration 0021 ghi `updated_at` làm thời điểm cho lịch đã có số, không KPI.
    - khóa `currency` của `settings` (ADR-0018 §2, §7; file trước migration 0016 chưa có khóa: migration ghi `"VND"`): thiếu khóa, hay giá trị không phải một trong bảy mã của `CURRENCY_CODES` → `BACKUP_INVALID`; phí và KPI kiểm theo trần của tiền tệ này. File hợp lệ mà khác tiền tệ mong đợi (của dữ liệu đang mở ở Cài đặt → Dữ liệu, hay tiền tệ vừa chọn ở thiết lập ban đầu) → `BACKUP_CURRENCY_MISMATCH` (params `file`, `expected`: hai tiền tệ), kiểm sau mọi luật khác (cả bất biến liên bảng), DB hiện tại không đổi.
  - **Kiểm bất biến liên bảng** (#204, `validateBackupInvariants`, chạy sau kiểm giá trị; Phase 6 kéo snapshot dùng lại): các giá trị đều hợp lệ nhưng bảng mâu thuẫn nhau → `BACKUP_INVALID` với params `rule` = số của bất biến bị vi phạm đầu tiên mà bộ kiểm gặp (để chẩn đoán; hộp 10b không đổi), DB hiện tại không đổi. Thứ tự kiểm: luật 1–3 theo từng KH, mỗi KH qua luật 1, rồi 3, rồi 2 (KH phạm cả 3 lẫn 2 báo 3; KH đầu phạm 3, KH sau phạm 1 cũng báo 3); nhóm KYC kiểm luật 6 và 8 theo từng fact (fact đầu phạm 8, fact sau phạm 6 báo 8), rồi luật 8 trên mọi KH, rồi luật 7 (file phạm cả 7 lẫn 8 báo 8); các luật khác theo số. Cũng là hàm đọc thuần trên DB tạm. Quy tắc nói về dữ liệu sống chỉ đọc bản ghi chưa xóa, nên bản ghi xóa mềm / khôi phục theo lệnh nghiệp vụ (D7) vẫn nhận:
    1. Mỗi KH (kể cả đã xóa) có transition đầu là `seq` nhỏ nhất, chưa xóa, `from_stage` null, `appointment_id` null (tạo KH không do cuộc hẹn; `withdrawAppointmentTransition` gặp transition gắn cuộc hẹn mà `from_stage` null → `INVALID_TRANSITION`), `to_stage` là nhóm mở N4–N1; không transition nào khác có `from_stage` null. Transition đã rút (`deleted_at` khác null) có `appointment_id`: app chỉ rút transition do cuộc hẹn gây ra (`withdrawAppointmentTransition`), không rút lần chuyển nhóm bằng tay (NER6-A7, T-689). Dữ liệu cũ sai bị từ chối, không migration. `seq` duy nhất theo KH: UNIQUE của schema.
    2. `customers.stage` = `to_stage` của transition chưa xóa có `seq` lớn nhất.
    3. Theo `seq`, transition chưa xóa: ngày không giảm (D10), `from_stage` = `to_stage` của transition chưa xóa trước nó, mỗi bước qua `assertValidTransition`.
    4. Transition có `appointment_id`, kể cả đã rút, cùng KH với cuộc hẹn đó (khôi phục cuộc hẹn đưa transition đã rút lại cho KH của nó, DR6-71). Transition đã rút có `appointment_id` là thứ lệnh rút được (T-692): (1) cuộc hẹn có trạng thái kết quả (`MET`, `CANCELLED`, `NO_SHOW`); (2) rút đúng mốc xóa của cuộc hẹn (cùng `deleted_at`) thì cuộc hẹn là `MET`, `stage_after` = `to_stage`, cùng ngày; (3) `from_stage` → `to_stage` qua `assertValidTransition`. Rút trước lúc xóa, hay cuộc hẹn chưa xóa, thì chỉ (1) và (3): kết quả được sửa sau khi rút, nên nhóm và ngày có thể khác. Transition chưa xóa có `appointment_id` → cuộc hẹn chưa xóa (xóa cuộc hẹn luôn rút transition, D7), `MET`, `stage_after` = `to_stage`, cùng ngày; mỗi cuộc hẹn tối đa một transition chưa xóa. Cuộc hẹn chưa xóa `MET` không có transition chưa xóa (giữ nhóm): `stage_after` là một nhóm KH có trong ngày cuộc hẹn — nhóm đầu ngày (trước ngày tạo KH: nhóm tạo KH, DR-43), hoặc sau một transition chưa xóa cùng ngày (`stagesOfDay`, cùng hàm với lệnh và hộp 6c / 6f, DR6-134; Owner 15/10/2026, T-232; 17/10/2026, T-248). Dữ liệu cũ sai bị từ chối, không migration (nạp lại).
    5. `re_id` của KH / cuộc hẹn / HĐ **chưa xóa** là người **chưa xóa** vai trò RE (RE đổi vai trò hay bị xóa được khi bản ghi của họ đã xóa, §3.3); RE/TL có team: CHECK của schema; người phối hợp ≠ `re_id` của cuộc hẹn, và người phối hợp của cuộc hẹn **chưa xóa** là người **chưa xóa** vai trò TL / IS / BD / BDM (§3.6, ADR-0007; cuộc hẹn đã xóa thì người phối hợp được đã đổi sang RE hay đã xóa — khôi phục sẽ bị từ chối); `outcome_reviewer_id` của cuộc hẹn **chưa xóa** là người **chưa xóa**, không phải RE (D9, Owner 04/10/2026; cuộc hẹn đã xóa thì như người phối hợp) (DR-04); `rescheduled_from_id` trỏ cuộc hẹn cùng KH, status `RESCHEDULED`; mỗi cuộc hẹn có tối đa một cuộc hẹn dời từ nó, không cuộc hẹn nào dời từ chính nó hay (qua nhiều lần dời) từ một cuộc hẹn dời từ nó — tính cả bản ghi xóa mềm, vì chuỗi dời lịch giữ chúng (D3, DR-06).
    6. `kyc_facts.note_id` là ghi chú cùng KH. `seq` ghi chú / dữ kiện / phiên bản duy nhất theo KH: UNIQUE của schema.
    7. Mỗi trường KYC có dữ kiện của một KH: đúng một fact `active` và không `conflict`, hoặc ≥ 2 fact `conflict` và không `active`, mỗi fact `conflict` một giá trị khác nhau (so giá trị đã đọc, không so chữ JSON: `2.0` là `2`; giới tính so theo nghĩa: `Nữ` và `Female` là một giá trị, G-10), như `markConflict` nhận (DR6-50). Phiên bản KYC (S-1; Owner 23/10/2026, T-291): KH có dữ kiện đang hiệu lực (`active`, `conflict`) thì có phiên bản, và ngược lại; `hash` của phiên bản mới nhất (`seq` lớn nhất) bằng `kycHash` của `domain` tính lại trên các dữ kiện đó, vì lệnh KYC ghi phiên bản sau mỗi lần hash đổi và lệnh sau so với hash này; hai phiên bản liền nhau (theo `seq`) khác hash; `hash` của mọi phiên bản đúng dạng `kycHash` ghi: 14 chữ số hex thường (Owner 25/10/2026, review #824). Hash của phiên bản cũ hơn không tính lại được (trạng thái dữ kiện lúc đó không lưu), nên chỉ kiểm dạng. Phiên bản đầu (`seq` nhỏ nhất) của mỗi KH có `material` = 1 (ADR-0008 điểm 7; NER6-A7, T-689); cờ của phiên bản sau không kiểm lại được, cùng lý do. Dữ liệu cũ sai bị từ chối, không migration.
    8. Fact `birthYear` / `gender` đang `active` đến từ ghi chú nguồn `SYSTEM` và khớp `customers.birth_date` (năm) / `gender` (D2; giới tính so theo nghĩa, như luật 7). Fact `birthYear` / `gender` đang `conflict` từ ghi chú `SYSTEM` cũng khớp hồ sơ (fact `conflict` từ ghi chú khác giữ quy tắc 7); `resolveKycConflict` chọn fact `SYSTEM` lệch hồ sơ → `KYC_FIELD_FROM_PROFILE`. Mọi fact (mọi trạng thái, kể cả `superseded`) từ ghi chú `SYSTEM` là `birthYear` / `gender` (#263). Chiều ngược lại (DR-07): KH (kể cả đã xóa) có `birth_date` / `gender` thì trường đó có fact từ ghi chú `SYSTEM` khớp hồ sơ, đang `active` hoặc `conflict` (lưu hồ sơ luôn ghi fact đó; lưu lại cùng giá trị không ghi gì nên không tự sửa được). Trường `birthYear` / `gender` có fact đang hiệu lực (`active` hay `conflict`, từ ghi chú bất kỳ) thì hồ sơ có giá trị và có fact `SYSTEM` khớp như trên: chỉ giá trị hồ sơ giải được mâu thuẫn của hai trường này, nên KH chưa có năm sinh mà có mâu thuẫn năm sinh chỉ từ ghi chú bị từ chối (NER6-A1).
    9. Nhân sự (#252, Owner 02/10/2026): (i) mỗi team chưa xóa có tối đa 1 TL chưa xóa (#223); (ii) IS / BD / BDM có `team_id` null, kể cả người đã xóa — CHECK `people_team_none` của schema từ T-243 (DR6-52), nên file sai bị từ chối ngay lúc nạp, không mang `rule`; (iii) người chưa xóa có `team_id` → team chưa xóa; (iv) không hai người chưa xóa cùng `team_id` có cùng `searchText` của họ tên (C2b, như lệnh nhân sự §4; khác team được trùng). Dữ liệu cũ sai bị từ chối, không migration (dữ liệu hiện có là giả lập: nạp lại seed).
    10. Việc đã xảy ra không sau hôm nay (ngày theo đồng hồ lúc nhập — đồng hồ của DB app, nên khớp ngày app kể cả khi ngày bị ghim: `readBackup` truyền `now` như lệnh, DR-86; F-11, #258, Owner 04/10/2026. Ngày của lệnh và của lần nhập đọc đồng hồ gốc của lần mở, như máy hay `now` đưa, không qua bộ không lặp của luật 16: đồng hồ máy chỉnh lùi qua nửa đêm lúc app mở thì lệnh, màn hình và lần nhập vẫn cùng ngày; Owner 08/11/2026, T-398): transition chưa xóa (kể cả transition đầu = ngày tạo KH, cả KH đã xóa), ngày nộp / ngày phát hành / ngày hủy của HĐ chưa xóa (ngày hủy: B1a; ngày hủy chỉ có khi đã phát hành và không trước ngày phát hành là CHECK của bảng, áp cho mọi HĐ, cả đã xóa; file trước cột này nhập thành HĐ chưa hủy), cuộc hẹn chưa xóa MET / NO_SHOW, ngày ghi chú / dữ kiện / phiên bản KYC, ngày sinh (`YYYY` so như chuỗi: năm nay vẫn nhận) của mọi KH (DR-42). Cuộc hẹn SCHEDULED / CANCELLED được ở tương lai. Dữ liệu cũ sai bị từ chối, không migration.

    Sau luật 10 là luật 11–14 (spec Phase 5 §7.3, phân tích AI), luật 15 (mã KH, ở "Kiểm giá trị" trên), rồi:

    16. Hai transition của cùng một cuộc hẹn (`appointment_id`) không cùng `deleted_at` (DR6-178; Owner 08/11/2026, Q1 (a) của lượt 6, T-390). Khôi phục cuộc hẹn tìm transition mà lần xóa đã rút bằng mốc xóa (`transitionWithdrawnAt`), nên hai lần rút cùng một mốc thì không biết lần xóa rút transition nào: khôi phục có thể ghi lại chuyển nhóm không thuộc lần xóa, hay chặn nhầm `TRANSITION_BEFORE_LATEST`. App không ghi ra hai mốc trùng: mốc thời gian của DB (`created_at`, `updated_at`, `deleted_at`, id) không lặp, không lùi trong một lần mở (mỗi lần đọc trả mốc sau mốc trước; đồng hồ máy đứng / lùi → mốc trước + 1 ms). Bộ không lặp chỉ cho mốc thời gian, không cho ngày (luật 10, T-398). Một transition cùng mốc với lần xóa cuộc hẹn của nó thì đọc là transition lần xóa đó rút, không phải lỗi. Dữ liệu cũ sai bị từ chối, không migration (nạp lại dữ liệu giả lập).

## 7. Dữ liệu giả lập (seed)

- **Nhân sự**: 3 team theo mockup (Sao Mai, Bình Minh, Hừng Đông), mỗi team 1 TL + 10 RE; 1 IS, 1 BD, 1 BDM dùng chung (D8). Tên tiếng Việt từ danh sách tĩnh.
- **KH**: ~40 KH mỗi RE (~1.200), phân bố đủ N4–N1, có hạ nhóm, Tạm hoãn / Mất cơ hội rồi mở lại về N3.
- **Lịch hẹn**: 12 tháng lùi từ **ngày neo** + 2–4 tuần sắp tới; 3–6 cuộc/RE/tuần (~6.000), đủ 5 trạng thái, có dời lịch, có người phối hợp, đủ 5 loại trigger. Không lịch Chủ Nhật (Phase 6 D-c): lịch dời vào Chủ Nhật trước ngày neo đặt vào Thứ Bảy trước đó (kết quả vẫn ghi vào Chủ Nhật, để phần còn lại của dữ liệu không đổi), từ ngày neo thì vào Thứ Hai sau.
- **Forecast** (Phase 6 D1): khoảng 85% lịch `SCHEDULED` từ ngày neo của KH đang ở N3 / N2 / N1 có case size dự kiến, còn lại để thiếu; mỗi team có KPI tháng của tháng ngày neo và ba tháng trước. Luồng ngẫu nhiên và đồng hồ riêng (sau lần đặt lịch cuối), như hủy HĐ.
- **HĐ**: ~1.000, có HĐ nộp tháng này phát hành tháng sau, có FYP phát hành sửa tay.
- **KYC**: 1–5 ghi chú/KH, dữ kiện đủ 4 trạng thái cổng (có mâu thuẫn cốt lõi và phụ).
- **Deterministic**: PRNG có seed cố định; cùng ngày neo → dữ liệu giống hệt trên 2 máy. e2e dùng ngày neo cố định; app dùng ngày hôm nay.
- Seed ghi **qua chính các lệnh nghiệp vụ** ở §4 → seed cũng là một bài kiểm tra lớn cho quy tắc. Mã seed nằm trong `packages/db` (app cần gọi được ở lần chạy đầu); `tools/` chỉ có lệnh bọc `pnpm seed` nếu cần.

## 8. Kiểm thử

- **Seam chính**: lệnh nghiệp vụ + repository của `packages/db`, chạy Vitest trên sql.js trong bộ nhớ: mở DB → migration → gọi lệnh → đọc lại → so với kết quả mong đợi. Không test chi tiết SQL. Coverage `packages/db` ≥ 90%.
- **Golden qua DB**: nạp nguyên fixture golden G01–G22 (`metrics.fixture.ts`) và K01–K15 (`kyc.fixture.ts`) vào DB bằng lệnh nghiệp vụ, đọc lại, chạy `stats.ts` / `evaluateKycGate` → phải khớp golden. Fixture **không sửa**.
- **Migration**: DB rỗng → phiên bản mới nhất; schema khớp Drizzle.
- **Backup**: seed → xuất → nhập → xuất lại giống hệt từng byte; file phiên bản mới hơn / hỏng / cũ hơn cần migrate.
- **Bất biến**: `customers.stage` = transition mới nhất chưa xóa; ngày transition không giảm theo `seq` (D10), nên `stageAtEndOf(ngày neo)` = `customers.stage`; transition từ cuộc gặp luôn có `appointment_id`; bản ghi xóa mềm không vào chỉ số.
- **e2e** (Playwright, web): luồng nhập chính trên seed với ngày neo cố định.
- **Lớp Rust**: `cargo fmt --check`, `clippy -D warnings`, `cargo test` chạy trong job `build-exe` (T-054), job này chạy khi PR có nhãn `build-exe` — bắt buộc với PR đụng `src-tauri`/Cargo (ADR-0015 phụ lục "Tiết kiệm phút Actions"); local: `pnpm verify:rust`. Hành vi chỉ có trên exe (Explorer, hai process, file khóa) Owner kiểm tay khi đóng phase.

## 9. Lộ trình Phase 3 (dự kiến — tách issue sau khi duyệt spec)

| # | Việc | Cổng | Bị chặn bởi |
|---|---|---|---|
| 1 | Spec này + ADR-0016 + phụ lục ADR-0006 (+ P1) | G1/G2/G4 | — |
| 2 | Mockup màn nhập liệu: form KH, lịch hẹn, ghi kết quả, ghi chú + xác nhận KYC, HĐ, Team & nhân sự, Cài đặt → Dữ liệu | G3 | 1 |
| 3a | Nền `packages/db`: sql.js + Drizzle + bộ chạy migration + teams/people | — | 1 |
| 3b | KH + transition + lịch hẹn + HĐ: schema, lệnh, golden G01–G22 qua DB | — | 3a |
| 3c | KYC: notes, facts, versions, lệnh, golden K01–K15 qua DB | — | 3b |
| 4 | Lưu file trong exe + backup khi khởi động; app mở DB lúc khởi động (web: bộ nhớ) | — | 3a |
| 5 | Seed 3 × 10, nạp khi chạy lần đầu | — | 3c |
| 6 | Màn Team & nhân sự | — | 2, 4, 5 |
| 7 | Khách hàng: danh sách / kanban từ DB, tạo / sửa, sửa nhóm tay | — | 2, 4, 5 |
| 8 | Hồ sơ KH — KYC: ghi chú, xác nhận / mâu thuẫn / giải quyết, phiên bản, dòng thời gian | — | 7 |
| 9 | Lịch hẹn: tạo, dời lịch, bảng trong ngày từ DB | — | 7 |
| 10 | Ghi kết quả cuộc gặp → transition gắn `appointmentId`; **migration mới** thêm `outcome_reviewer_id` (D9 — bảng `appointments` đã có từ migration 0001, không sửa migration cũ) | — | 9 |
| 11 | Hợp đồng: nộp, phát hành, sửa FYP phát hành | — | 7 |
| 12 | Xuất / nhập backup `.p2cbackup` | — | 4 |
| 13 | Đóng phase: `docs/metrics/phase-3.md`, review đóng | G7 | tất cả |

## 10. Ngoài phạm vi Phase 3

- Màn "Thùng rác" khôi phục bản ghi xóa mềm (dữ liệu đã hỗ trợ; UI để sau).
- Gộp backup / phát hiện xung đột, đồng bộ repo `Project-2C-data` (Phase 6).
- Nhập dữ liệu cũ (KH đã mất từ trước) — ADR-0007 để quyết riêng.
- Lịch sử chuyển team của RE (ADR-0007 G2 E).
- `ai_analyses`, AI trích xuất dữ kiện (Phase 5).
- Chỉ số "số lịch dự kiến / đã gặp" và cách đếm cuộc hẹn dời lịch — định nghĩa ở Phase 4 (golden mới, G2).
