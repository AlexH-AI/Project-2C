# packages/db — dữ liệu: schema, migration, lệnh đọc / ghi

Drizzle trên sql.js ở mọi nơi (ADR-0016): một DB SQLite trong bộ nhớ, `persist(bytes)` ghi cả file sau mỗi transaction thành công. Spec dữ liệu: `docs/design/phase-3-du-lieu.md`.

## Ranh giới

- Chỉ phụ thuộc `@p2c/domain` và đúng module schema của ai (`@p2c/ai/schema`, để kiểm output AI khi nhập backup — ADR-0006 phụ lục; rule `db-only-on-domain-and-ai-schema`); không import `ui`, `apps`, module khác của `ai`.
- Public API qua `src/index.ts` (`@p2c/db`); app không import file con.

## File hay tìm

- Schema: `src/schema.ts` → `pnpm db:generate` sinh `migrations/*.sql`. **Không sửa tay migration đã sinh**; thêm một dòng vào `src/migrations.ts` cho file mới (test so với journal của drizzle-kit). Ngoại lệ đã duyệt (lý do ở đầu file, không làm mẫu): `0013` (`CASE` khi chép), `0015` (bản sinh hỏng → `RENAME COLUMN`; snapshot giữ nó).
- Migration "dựng lại bảng" của drizzle-kit (copy → drop → rename, để thêm CHECK) chạy được trên DB có dữ liệu: `migrate()` tắt khóa ngoại trước BEGIN và chạy `foreign_key_check` sau mỗi migration, như nhập backup. Drop bảng cũ làm mất trigger của nó → thêm migration tự viết tạo lại trigger (mẫu: `0008` sau `0007`). Migration đổi schema nên có test mở DB cũ **có dữ liệu** (mẫu: "migrating a saved database" trong `src/database.test.ts`).
- Trigger `*_no_delete` của `kyc_notes`, `kyc_facts`, `ai_analyses` (`0022`) đọc bảng `customers`, nên migration "dựng lại bảng" `customers` hỏng ở RENAME ("no such table: main.customers"): migration tự viết trong cùng transaction phải DROP ba trigger trước rồi tạo lại sau (mẫu: `0022`).
- Mở DB: `src/database.ts` · lỗi: `src/errors.ts` (`DbError` + mã; UI dịch mã qua i18n).
- `openDatabase` bật `foreign_keys` và `recursive_triggers` mỗi lần mở và sau `export` (sql.js mở lại kết nối): thiếu `recursive_triggers`, `INSERT OR REPLACE` xóa dòng cũ mà không chạy trigger xóa (DR6-113).
- Cột trỏ tới nhân sự (`rm_id` của KH / lịch / HĐ, người phối hợp, người đánh giá): **một danh sách** `PERSON_REFERENCES` (`src/person-references.ts`), mà `personUsage` (hộp 9b, lệnh xóa / đổi vai trò), Thùng rác, Dọn sạch và luật nhập 5 đều đọc. Thêm cột: một kind ở đó và người nó trỏ tới (`POINTS_TO`: `ownsRecords`, luật 5 đọc), field đếm nó (`USAGE_FIELDS`, `src/team.ts`); kiểu và `src/person-references.test.ts` báo khi thiếu.
- Lệnh: mỗi thực thể một file; helper chung `common.ts`.
- Dữ liệu cho chỉ số: app đọc các bảng một lần mỗi revision (`apps/desktop/src/data/tables.ts`), chỉ số tính trong bộ nhớ bằng `domain`.
- Sao lưu `.p2cbackup`: `src/backup.ts` + kiểm khi nhập `src/backup-validation.ts`.
- Dữ liệu giả lập: `src/seed.ts`; danh sách, trọng số, bộ tiếng Việt (VND) ở `src/seed-data.ts`, bộ tiếng Anh (tiền có cent) ở `src/seed-data-en.ts`. Không có `tools/seed*`.

## Quy ước

- Mỗi lệnh là một transaction; từ chối thì ném `DbError` và DB không đổi.
- Xóa là xóa mềm (`deleted_at`), có `restore*`; chỉ Dọn sạch Thùng rác (`src/purge.ts`, spec Phase 6 TR-11) xóa hẳn. Ngày lưu dạng `yyyy-mm-dd`, tiền là số nguyên theo đơn vị nhỏ nhất của tiền tệ của DB (khóa `currency` của `settings`, `getCurrency`; ADR-0018 §2, §3) — chuyển đổi qua `common.ts` / `domain`.
- Dữ liệu là giả lập: luật chặt hơn thì từ chối / bỏ dữ liệu cũ không hợp lệ, không viết migration dữ liệu (quyết định 02/10). Ngoại lệ: `0013`; `0016` ghi `currency = "VND"` cho DB / backup cũ (ADR-0018 §7, Q12); `0021` (golden D mục 4 điểm 3).

## Bản đồ export

Phần dưới do `pnpm codemap` sinh (`tools/codemap.mjs`), không sửa tay; `pnpm verify` báo đỏ khi lệch code.

<!-- codemap:start -->
- `src/`
  - `ai-analyses.ts` — recordAiAnalysis, analysisLabelsFit, analysisContentFits, listAiAnalyses; types NewAiAnalysis, AiAnalysisRecord, AiAnalysisState, AiAnalysisReminder, AiAnalysisView, AnalysisFields
  - `appointments.ts` — listAppointments, scheduleAppointment, recordMeetingOutcome, recordOutcomeWithNext, editMeetingOutcome, rescheduleAppointment, setExpectedCaseSize, softDeleteAppointment, restoreAppointment, checkRestoreAppointment, restoreStageMove; types AppointmentTrigger, AppointmentRecord, NewAppointment, Rescheduling, MeetingOutcome, NextAppointment, AppointmentDetails
  - `backup-validation.ts` — validateBackupValues, validateBackupInvariants, checkCodeIsText, storedKycHash, dataTables
  - `backup.ts` — BACKUP_FORMAT, MAX_BACKUP_BYTES, MAX_BACKUP_MB, backupTooLarge, exportBackup, importBackup; types ImportedBackup, ImportBackupOptions
  - `common.ts` — cleanText, cleanNote, storable, requireChoice, requireName, optionalText, sqlTexts, readsBackAsIs, isLabel, stampDeleted, storedDate, today, storedPastDate, nextSeq, isFee, requireAmount, requireRm, selectRows, prepared, rowInsert, findRow, requireRow, liveRow, updateRow, liveCustomer, lastSeq
  - `counts.ts` — countRecords, countCustomerRecords; types RecordCounts, CustomerRecordCounts
  - `customers.ts` — listCustomers, getCustomer, listStageTransitions, createCustomer, updateCustomerProfile, previewHandover, previewCustomerProfile, changeStageManually, softDeleteCustomer, restoreCustomer, checkRestoreCustomer, appendTransition, checkTransition, requireStage, stagesOfDay, withdrawAppointmentTransition, meetingKeepingMove, transitionWithdrawnAt, reinstateTransition; types Gender, BirthDate, CustomerRecord, CustomerProfile, NewCustomer
  - `database.ts` — openDatabase, assertSupported, migrate; types OpenDatabaseOptions, Sources, Database
  - `errors.ts` — DB_ERROR_CODES, DbError; types DbErrorCode
  - `ids.ts` — cryptoFill, ulid, encodeBase32; types RandomFill
  - `index.ts` — re-exports ./database, ./migrations, ./backup, ./counts, ./errors, ./team, ./customers, ./appointments, ./policies, ./kyc, ./seed, ./schema, ./ai-analyses, ./trash, ./purge, ./settings
  - `kyc.ts` — getKycProfile, listKycVersions, listKycVersionFacts, listKycRecordingOrder, addKycNote, recordKycNote, confirmKycFact, markKycConflict, resolveKycConflict, recordProfileFacts, previewProfileFacts, profileFactValue, normalizeKycValue; types KycSource, KycNoteRecord, KycFactRecord, KycProfileRecord, KycVersionRecord, KycFactCommand, KycChange, KycNoteFact, ProfileFields, ProfileKycPreview
  - `migrations.ts` — MIGRATIONS, latestVersion, LATEST_SCHEMA_VERSION; types Migration
  - `person-references.ts` — PERSON_REFERENCE_KINDS, POINTS_TO, quotedKinds, PERSON_REFERENCES; types PersonReferenceKind
  - `policies.ts` — listPolicies, submitPolicy, issuePolicy, updatePolicy, cancelPolicy, softDeletePolicy, restorePolicy, checkRestorePolicy; types NewPolicy, PolicyChanges
  - `purge.ts` — previewPurge, purgeTrash, keptRecords; types KeptBy, KeptRecord, PurgeCounts, PurgePlan
  - `schema.ts` — teams, people, settings, schemaMigrations, CUSTOMER_STAGES, GENDERS, APPOINTMENT_TRIGGERS, customers, appointments, appointmentCoordinators, stageTransitions, policies, teamTargets, KYC_NOTE_SOURCES, kycNotes, kycFacts, kycVersions, AI_ANALYSIS_MODES, AI_ANALYSIS_GATES, AI_ANALYSIS_STATUSES, AI_ANALYSIS_PROVIDERS, AI_ANALYSIS_REASONING, aiAnalyses
  - `seed-data-en.ts` — ENGLISH_SAMPLE
  - `seed-data.ts` — STARTING_STAGES, BIRTH_DATE_KINDS, OUTCOMES, MOVES, TRIGGERS, TEAM_LOOKS, APPOINTMENT_TIMES, KYC_TOPICS, VIETNAMESE_SAMPLE; types Weighted, NoteField, SampleSet
  - `seed.ts` — seedDemoData; types SeedOptions, SeedScale
  - `settings.ts` — getSetting, putSetting, getCurrency, setCurrency
  - `team.ts` — listTeams, listPeople, personUsage, ownsRecords, isPersonInUse, createTeam, updateTeam, isTeamLook, softDeleteTeam, restoreTeam, checkRestoreTeam, listTeamTargets, setTeamTarget, isTargetMonth, checkTargetAmount, createPerson, updatePerson, softDeletePerson, restorePerson, checkRestorePerson; types PersonUsage, TeamInput, PersonInput
  - `test-support.ts` — setup, clockSetBack, errorOf, codeOf, d, byId, stageAtEndOfDay
  - `trash.ts` — listTrash; types TrashRef, TrashOwner, TrashEffect, TrashBlock, TrashRow
<!-- codemap:end -->
