---
paths:
  - "apps/desktop/src/**"
  - "packages/ui/**"
---

# UI, i18n, tiền / ngày

- Mọi chuỗi UI qua i18n: khóa ở `apps/desktop/src/i18n/vi.ts`, gọi `t()`. Không chuỗi cứng trong JSX, `aria-label`, `title`, thông báo lỗi.
- Hai ngôn ngữ Tiếng Việt / English (ADR-0018 §1, §9). Người dùng đổi ở Cài đặt → Ngôn ngữ / Language. Mọi khóa của `vi.ts` có English ở `apps/desktop/src/i18n/en.ts`; thiếu một khóa là typecheck đỏ.
  - `t()` đọc theo ngôn ngữ của lần chạy (`apps/desktop/src/i18n/language.ts`). Gọi `t()` lúc vẽ hay trong hàm, không gọi lúc nạp module; nhãn dùng chung cũng đọc lúc dùng, như `PERIOD_LABELS` (`apps/desktop/src/routes/period-labels.ts`). Lý do: ngôn ngữ chỉ chốt khi dữ liệu mở, và bản web đổi được ngôn ngữ ngay trong trang ở Thiết lập lại (T-630).
  - Khóa mới ở `vi.ts` kèm English ở `en.ts` trong cùng PR, chữ theo bảng thuật ngữ của `CONTEXT.md` § Ngôn ngữ và thuật ngữ tiếng Anh.
  - Thuật ngữ ngành (KPI, FYP, KYC, RM, TL…) giữ nguyên ở cả hai ngôn ngữ theo danh sách "Giữ nguyên ở cả hai ngôn ngữ" của `CONTEXT.md`; chữ khác dịch theo bảng đó.
  - Câu English chỉ dùng các ô `{…}` mà câu tiếng Việt của khóa có.
  - Số nhiều: câu English có số đếm viết `{ one, other }`, chỉ khi câu có đúng một ô đếm (`COUNT_SLOTS` của `apps/desktop/src/i18n/index.ts`). Nơi gọi truyền số, không truyền chuỗi đã định dạng: ô đếm tự nhóm hàng nghìn và chọn dạng. Tiếng Việt chỉ một dạng.
  - Ngôn ngữ của lần chạy là lựa chọn của máy (khóa `p2c.language` trong bộ nhớ WebView, không vào DB hay backup), trừ dữ liệu khác VND luôn English; máy chưa lưu gì thì theo tiền tệ (`resolveLanguage` → `languageFor`, ADR-0018 §1). Ngôn ngữ chốt khi dữ liệu mở (`setDataCurrency`, gọi ở `main.tsx` hay ở `finish` của thiết lập ban đầu và Thiết lập lại, `apps/desktop/src/data/app-data.ts`); trước đó, như dòng "đang mở", là ngôn ngữ của máy.
  - Đổi ngôn ngữ của app đang mở: chỉ qua `changeLanguage` (lưu nốt rồi tải lại giao diện), không đổi dưới màn đang hiện. Còn việc chạy nền, lần lưu cuối hỏng, hay máy không lưu được lựa chọn thì nó không đổi và trả lý do. Việc chạy nền mới mà tải lại sẽ bỏ dở phải có trong `runningWork` (luật ở `apps/desktop/CLAUDE.md`, gạch i18n).
- Tiền, số, ngày, kỳ, chỉ số: chỉ dùng hàm của `packages/domain` (`money.ts`, `number.ts`, `period.ts`, `stats.ts`…). Không tự `toLocaleString`, `new Date(...)` để parse / format rải rác.
- Chỉ dùng component và token của `packages/ui`; không màu / khoảng cách tùy tiện (`pnpm lint:tokens` kiểm). Số liệu dùng `tabular-nums`; tương phản đạt WCAG AA.
- Logic thuần của màn hình nằm ở `*-view.ts` cạnh màn hình (có unit test); component chỉ ghép dữ liệu và render.
- Chart ECharts: chuỗi từ DB đưa vào `tooltip.formatter` / `label.formatter` phải escape bằng `echarts.format.encodeHTML` (F-18).
- Nhãn UI hiểu theo nghĩa thường và khớp dòng mẫu của mockup (`CLAUDE.md` § Quy tắc Owner đã chốt). Mockup của màn hình: `docs/design/mockups/README.md`.
