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

Trước khi viết hàm hay kiểu mới, xem đã có chưa: `node tools/codemap.mjs domain` in mọi file và export của package, đọc thẳng từ code.
