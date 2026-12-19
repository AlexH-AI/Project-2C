# packages/domain — quy tắc nghiệp vụ thuần

TypeScript thuần: định nghĩa chỉ số, vòng đời KH, KYC, kỳ báo cáo, tiền / số. Không I/O, không DB, không UI.

## Ranh giới

- **Không import package nào khác** (kể cả `node:*`, trình duyệt) — `dependency-cruiser` rule `domain-is-pure` (`pnpm lint:deps`). Test (`*.test.ts`) được import `vitest`.
- Package khác dùng domain qua `@p2c/domain` (`src/index.ts`): export mới thêm vào `index.ts`, trừ hàm chỉ dùng giữa các file của `src/`.
- Lọc nhiều bản ghi theo góc nhìn: dựng `scopeMatcher(people, scope)` một lần (`inScope` chỉ cho một bản ghi). Nhiều góc nhìn cùng kỳ: `periodMetricsByScope`, `appointmentCountsByScope`.
- Coverage ≥ 95% (`pnpm test:coverage` trong `pnpm verify`).

## File hay tìm

- Ngày / kỳ: `src/period.ts` (`CalendarDate` không giờ, không múi giờ; tuần Thứ Hai → Chủ Nhật). Không có `date.ts`.
- Tiền: `src/money.ts` (số nguyên đơn vị nhỏ nhất của tiền tệ; `formatMoney*` kiểu Excel, ô nhập `parseMoney`: ADR-0018 §4, §5) · số: `src/number.ts`.
- Chỉ số: `src/stats.ts` (ADR-0007) · thực thể: `src/model.ts`.
- Forecast: `src/forecast.ts` (`forecast(data, today)` trả hàm theo khoảng + góc nhìn; golden D, ADR-0007 phụ lục Forecast).
- Điểm nhấn: `src/highlights.ts` (bảng luật, spec Phase 6 phản hồi §8; câu do app ghép).
- Vòng đời KH: `src/customer-lifecycle.ts`, `src/pipeline-stage.ts` (N4 → N1).
- KYC: `src/kyc-catalog.ts` (danh mục, ngưỡng cổng), `src/kyc*.ts` (ADR-0008).
- Golden fixtures: `src/golden/*.fixture.ts` (spec ở `docs/golden/`). **Không sửa để "cho xanh"**; muốn đổi phải qua Owner (G2).

## Quy ước

- Tiền, ngày, chỉ số chỉ tính / parse / format ở đây; package khác không tự làm lại.
- Chỉ số mới hay đổi định nghĩa: theo `docs/design/phase-4-chi-so.md` và ADR-0007; đổi định nghĩa là G2.

## Bản đồ export

Phần dưới do `pnpm codemap` sinh (`tools/codemap.mjs`), không sửa tay; `pnpm verify` báo đỏ khi lệch code.

<!-- codemap:start -->
- `src/`
  - `appointment-counts.ts` — appointmentGroup, appointmentCounts, appointmentCountsByScope, appointmentCountsByMark; types AppointmentGroup, AppointmentCounts
  - `appointment-lifecycle.ts` — APPOINTMENT_ACTIONS, OUTCOME_STATUSES, isOutcomeStatus, appointmentActions, canAppointment; types AppointmentAction, OutcomeStatus
  - `compare.ts` — comparisonWindows, firstRecord, previousWithData, metricDeltas; types ComparisonWindows, MetricDeltas
  - `customer-lifecycle.ts` — assertValidTransition, isRfTransition, sortedByDate, stageAtEndOf
  - `date-words.ts` — formatMonthName, formatDateRead, formatDayMonthIn, formatPeriodIn
  - `evidence-level.ts` — EVIDENCE_LEVELS, evidenceLevel; types EvidenceLevel, EvidenceFact, Evidence
  - `forecast.ts` — FORECAST_STAGES, forecast, forecastWeek, forecastMonth, scopeTarget, formatWeeksLeft, monthProgress; types ForecastStage, ForecastAppointment, ForecastData, ForecastRole, ForecastEntry, ForecastDay, ForecastFigures, TargetData, MonthProgressData, TargetGap, MonthProgress
  - `highlights.ts` — teamStanding, highlights; types HighlightRule, HighlightTone, HighlightTarget, HighlightParams, Highlight, HighlightsData, TeamStanding
  - `index.ts` — re-exports ./pipeline-stage, ./period, ./kyc-catalog, ./kyc-fact, ./evidence-level, ./kyc, ./kyc-gate, ./customer-lifecycle, ./appointment-lifecycle, ./stats, ./compare, ./appointment-counts, ./stage-snapshot, ./forecast, ./highlights, ./name-order, ./text, ./language, ./date-words, ./money, ./number, ./model
  - `kyc-catalog.ts` — KYC_CATEGORIES, KYC_FIELDS, KYC_CATEGORY_SPECS, kycQuestions, GENDER_LABELS, PROFILE_NOTE_WORDS, KYC_GATE_STATES, KYC_GATE_THRESHOLDS, KYC_INSUFFICIENT_MESSAGE; types KycCategory, KycField, KycCategorySpec, KycGateState
  - `kyc-fact.ts` — KYC_FACT_STATUSES, kycFieldType, kycValueKey, normalizeKycValue; types KycFactStatus, KycValue, KycFieldType, KycFact
  - `kyc-gate.ts` — evaluateKycGate; types KycGateResult
  - `kyc.ts` — addNote, currentFacts, confirmFact, markConflict, resolveConflict, kycHash, isMaterialChange, nextKycVersion; types KycNote, KycProfile, KycFactInput, KycVersion
  - `language.ts` — LANGUAGES; types Language
  - `model.ts` — TEAM_COLORS, TEAM_ICONS, PERSON_ROLES, REVIEWER_ROLES, ROLES_WITH_TEAM, RM_ROLE, isRm, CLOSED_STAGES, APPOINTMENT_STATUSES; types TeamColor, TeamIcon, Team, PersonRole, Person, ClosedStage, CustomerStage, Customer, StageTransition, AppointmentStatus, Appointment, TeamTarget, Policy, Scope
  - `money.ts` — CURRENCY_CODES, CURRENCIES, maxFee, maxTarget, languageFor, addMoney, formatMoney, majorUnits, currencyLabel, formatMoneyNumber, formatMoneyCompact, compactMoneyParts, formatMoneyDelta, parseMoney, thousandsMeant; types CurrencyCode, Money, Currency, CompactMoneyParts, MoneyParseError, MoneyParseResult
  - `name-order.ts` — LATIN, asciiDigits, byName
  - `number.ts` — groupDigits, formatNumber, formatSignedNumber, formatPercentage, countFrame, formatBytes; types CountStep
  - `period.ts` — PERIOD_KINDS, MIN_YEAR, MAX_YEAR, calendarDate, addDays, fromLocalDate, formatDate, formatLocalDateTime, millisecondOf, formatLocalDayMonthTime, formatLocalTime, isTime, minuteOfDay, formatIsoDate, fromIsoDate, isIsoDate, formatIsoMonth, fromIsoMonth, isIsoMonth, localFileStamp, formatDayMonth, formatDayOfMonth, formatDatePart, weekdayOf, daysBetween, excelDate, sameDayYearBefore, compareDates, samePeriod, isInPeriod, parseDate, parseQuickDate, periodOf, customPeriod, APP_YEARS, customRangeMaxEnd, customRangeAllowed, shift, canShift, switchKind, todayPeriod, formatPeriodValue, periodsIn, chartMarks, reportMarks; types CalendarDate, PeriodKind, Period, Weekday, QuickDateError, QuickDateResult
  - `pipeline-stage.ts` — PIPELINE_STAGES, isPipelineStage; types PipelineStage
  - `stage-snapshot.ts` — snapshotDate, stageSnapshot, stageSnapshotByScope, stageSnapshotSeries; types StageCounts
  - `stats.ts` — scopeMatcher, markIndexer, inScope, policyMetrics, cancelledInPeriod, isRfAppointment, rfCount, closeRate, cancelRate, closeRatePercent, periodMetrics, sumMetrics, periodMetricsByMark, periodMetricsByScope; types PolicyMetrics, CancelledPolicy, Rate, CloseRate, CancelRate, PeriodMetrics, MetricsData
  - `text.ts` — isStorableText, normalizeText, LINE_BREAK, normalizeNote, stripDiacritics, searchText, collapseSpaces, toHex
- `src/golden/`
  - `appointments.fixture.ts` — APPOINTMENT_TODAY, APPOINTMENT_ROWS, APPOINTMENT_GOLDEN_CASES; types GoldenAppointmentRow, AppointmentGoldenCase
  - `forecast.fixture.ts` — FORECAST_TODAY, TEAM_TARGETS_D, CUSTOMER_ROWS_D, APPOINTMENT_ROWS_D, POLICIES_D, FORECAST_GOLDEN_CASES, FORECAST_PROGRESS_GOLDEN_CASES; types GoldenForecastCustomer, GoldenForecastRow, ForecastChange, ForecastGoldenCase, ForecastProgressGoldenCase
  - `kyc.fixture.ts` — KYC_GOLDEN_PROFILES; types ExpectedGate, KycGoldenProfile
  - `metrics.fixture.ts` — TEAMS, PEOPLE, CUSTOMERS, APPOINTMENTS, STAGE_TRANSITIONS, POLICIES, EXPECTED_RF_APPOINTMENT_IDS, MTD_VIEWING_DATE, GOLDEN_CASES, CUSTOMERS_B, APPOINTMENTS_B, STAGE_TRANSITIONS_B, EXPECTED_RF_APPOINTMENT_IDS_B, POLICY_ROWS_B, HD_18_CANCELLATION, GOLDEN_B_CASES; types ExpectedMetrics, GoldenCase, GoldenPolicyRow, PolicyCancellation, GoldenBCase
  - `so-va-tien-te.fixture.ts` — CURRENCY_GOLDEN_ROWS, FULL_GOLDEN_ROWS, COMPACT_GOLDEN_ROWS, DELTA_GOLDEN_ROWS, NUMBER_GOLDEN_ROWS, INPUT_GOLDEN_ROWS, REFUSED_GOLDEN_ROWS, CAP_GOLDEN_ROWS, DATE_GOLDEN_ROWS; types CurrencyGoldenRow, FullGoldenRow, CompactGoldenRow, NumberGoldenRow, GoldenLanguage, InputGoldenRow, RefusedGoldenRow, CapGoldenRow, DateGoldenRow
  - `stage-snapshot.fixture.ts` — SNAPSHOT_TODAY, SNAPSHOT_CUSTOMERS, SNAPSHOT_GOLDEN_CASES, CHART_GOLDEN_PERIOD, CHART_GOLDEN_CASES, REPORT_MARKS_GOLDEN_CASES; types GoldenCustomerRow, SnapshotGoldenCase, ChartGoldenCase, MarksGoldenCase
<!-- codemap:end -->
