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
- `src/appointment-counts.ts` — type AppointmentGroup, appointmentGroup, type AppointmentCounts, appointmentCounts, appointmentCountsByScope, appointmentCountsByMark
- `src/appointment-lifecycle.ts` — APPOINTMENT_ACTIONS, type AppointmentAction, OUTCOME_STATUSES, type OutcomeStatus, isOutcomeStatus, appointmentActions, canAppointment
- `src/compare.ts` — type ComparisonWindows, comparisonWindows, firstRecord, previousWithData, type MetricDeltas, metricDeltas
- `src/customer-lifecycle.ts` — assertValidTransition, isRfTransition, sortedByDate, stageAtEndOf
- `src/evidence-level.ts` — EVIDENCE_LEVELS, type EvidenceLevel, type EvidenceFact, type Evidence, evidenceLevel
- `src/forecast.ts` — FORECAST_STAGES, type ForecastStage, type ForecastAppointment, type ForecastData, type ForecastRole, type ForecastEntry, type ForecastDay, type ForecastFigures, forecast, forecastWeek, forecastMonth, type TargetData, scopeTarget, type MonthProgressData, type TargetGap, type MonthProgress, formatWeeksLeft, monthProgress
- `src/golden/appointments.fixture.ts` — APPOINTMENT_TODAY, type GoldenAppointmentRow, APPOINTMENT_ROWS, type AppointmentGoldenCase, APPOINTMENT_GOLDEN_CASES
- `src/golden/forecast.fixture.ts` — FORECAST_TODAY, TEAM_TARGETS_D, type GoldenForecastCustomer, CUSTOMER_ROWS_D, type GoldenForecastRow, APPOINTMENT_ROWS_D, POLICIES_D, type ForecastChange, type ForecastGoldenCase, FORECAST_GOLDEN_CASES, type ForecastProgressGoldenCase, FORECAST_PROGRESS_GOLDEN_CASES
- `src/golden/kyc.fixture.ts` — type ExpectedGate, type KycGoldenProfile, KYC_GOLDEN_PROFILES
- `src/golden/metrics.fixture.ts` — TEAMS, PEOPLE, CUSTOMERS, APPOINTMENTS, STAGE_TRANSITIONS, POLICIES, EXPECTED_RF_APPOINTMENT_IDS, type ExpectedMetrics, type GoldenCase, MTD_VIEWING_DATE, GOLDEN_CASES, CUSTOMERS_B, APPOINTMENTS_B, STAGE_TRANSITIONS_B, EXPECTED_RF_APPOINTMENT_IDS_B, type GoldenPolicyRow, POLICY_ROWS_B, type PolicyCancellation, HD_18_CANCELLATION, type GoldenBCase, GOLDEN_B_CASES
- `src/golden/so-va-tien-te.fixture.ts` — type CurrencyGoldenRow, CURRENCY_GOLDEN_ROWS, type FullGoldenRow, FULL_GOLDEN_ROWS, type CompactGoldenRow, COMPACT_GOLDEN_ROWS, DELTA_GOLDEN_ROWS, type NumberGoldenRow, NUMBER_GOLDEN_ROWS, type GoldenLanguage, type InputGoldenRow, INPUT_GOLDEN_ROWS, type RefusedGoldenRow, REFUSED_GOLDEN_ROWS, type CapGoldenRow, CAP_GOLDEN_ROWS
- `src/golden/stage-snapshot.fixture.ts` — SNAPSHOT_TODAY, type GoldenCustomerRow, SNAPSHOT_CUSTOMERS, type SnapshotGoldenCase, SNAPSHOT_GOLDEN_CASES, CHART_GOLDEN_PERIOD, type ChartGoldenCase, CHART_GOLDEN_CASES, type MarksGoldenCase, REPORT_MARKS_GOLDEN_CASES
- `src/highlights.ts` — type HighlightRule, type HighlightTone, type HighlightTarget, type HighlightParams, type Highlight, type HighlightsData, type TeamStanding, teamStanding, highlights
- `src/index.ts` — re-exports ./pipeline-stage, ./period, ./kyc-catalog, ./kyc-fact, ./evidence-level, ./kyc, ./kyc-gate, ./customer-lifecycle, ./appointment-lifecycle, ./stats, ./compare, ./appointment-counts, ./stage-snapshot, ./forecast, ./highlights, ./name-order, ./text, ./language, ./money, ./number, ./model
- `src/kyc-catalog.ts` — KYC_CATEGORIES, type KycCategory, KYC_FIELDS, type KycField, type KycCategorySpec, KYC_CATEGORY_SPECS, KYC_GATE_STATES, type KycGateState, KYC_GATE_THRESHOLDS, KYC_INSUFFICIENT_MESSAGE
- `src/kyc-fact.ts` — KYC_FACT_STATUSES, type KycFactStatus, type KycValue, type KycFieldType, kycFieldType, normalizeKycValue, type KycFact
- `src/kyc-gate.ts` — type KycSuggestedQuestions, type KycGateResult, evaluateKycGate
- `src/kyc.ts` — type KycNote, type KycProfile, type KycFactInput, type KycVersion, addNote, currentFacts, confirmFact, markConflict, resolveConflict, kycHash, isMaterialChange, nextKycVersion
- `src/language.ts` — LANGUAGES, type Language
- `src/model.ts` — TEAM_COLORS, type TeamColor, TEAM_ICONS, type TeamIcon, type Team, PERSON_ROLES, type PersonRole, REVIEWER_ROLES, ROLES_WITH_TEAM, type Person, RM_ROLE, isRm, CLOSED_STAGES, type ClosedStage, type CustomerStage, type Customer, type StageTransition, APPOINTMENT_STATUSES, type AppointmentStatus, type Appointment, type TeamTarget, type Policy, type Scope
- `src/money.ts` — CURRENCY_CODES, type CurrencyCode, type Money, type Currency, CURRENCIES, maxFee, languageFor, addMoney, formatMoney, majorUnits, currencyLabel, formatMoneyCompact, type CompactMoneyParts, compactMoneyParts, formatMoneyDelta, type MoneyParseError, type MoneyParseResult, parseMoney
- `src/name-order.ts` — LATIN, asciiDigits, byName
- `src/number.ts` — groupDigits, formatNumber, formatSignedNumber, formatPercentage, type CountStep, countFrame, formatBytes
- `src/period.ts` — type CalendarDate, PERIOD_KINDS, type PeriodKind, type Period, MIN_YEAR, MAX_YEAR, calendarDate, addDays, fromLocalDate, formatDate, formatLocalDateTime, formatLocalDayMonthTime, formatLocalTime, isTime, minuteOfDay, formatIsoDate, fromIsoDate, isIsoDate, formatIsoMonth, fromIsoMonth, isIsoMonth, localFileStamp, formatDayMonth, formatDayOfMonth, formatDatePart, type Weekday, weekdayOf, daysBetween, excelDate, sameDayYearBefore, compareDates, samePeriod, isInPeriod, parseDate, type QuickDateError, type QuickDateResult, parseQuickDate, periodOf, customPeriod, APP_YEARS, customRangeMaxEnd, customRangeAllowed, shift, canShift, switchKind, todayPeriod, formatPeriodValue, periodsIn, chartMarks, reportMarks
- `src/pipeline-stage.ts` — PIPELINE_STAGES, type PipelineStage, isPipelineStage
- `src/stage-snapshot.ts` — snapshotDate, type StageCounts, stageSnapshot, stageSnapshotByScope, stageSnapshotSeries
- `src/stats.ts` — type PolicyMetrics, scopeMatcher, markIndexer, inScope, policyMetrics, type CancelledPolicy, cancelledInPeriod, isRfAppointment, rfCount, type Rate, type CloseRate, type CancelRate, closeRate, cancelRate, closeRatePercent, type PeriodMetrics, type MetricsData, periodMetrics, sumMetrics, periodMetricsByMark, periodMetricsByScope
- `src/text.ts` — isStorableText, normalizeText, LINE_BREAK, normalizeNote, stripDiacritics, searchText, collapseSpaces, toHex
<!-- codemap:end -->
