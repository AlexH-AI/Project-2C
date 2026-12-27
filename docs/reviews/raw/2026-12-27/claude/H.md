XONG — gói H lượt 7, 19:02 26/12/2026

## 1. Phiên

- Bên: Claude, model Claude Opus 5.6. Gói H, Báo cáo và Excel (`apps/desktop/src/routes/reports`).
- SHA `406060ee9cb264219a04444530c53a6ef6f37b00`, worktree `C:\workspace\Project-2C-review-2`, detached. `git status --short` đầu phiên: rỗng.
- Bắt đầu 18:43, 26/12/2026.
- Công cụ: Vitest và ExcelJS của repo, Playwright + Edge trên bản web cổng 4373 (`VITE_DEMO_ANCHOR=15/09/2026`). Không chạy exe, không gọi AI. Probe ở `C:\workspace\dr7\claude\H\probe\` (hàm thuần) và `H\pw\` (màn hình); kết quả ở `H\probe\*.txt`, `H\pw\out\`.
- `node e2e/serve.mjs` dựng lại `apps/desktop/dist` (git bỏ qua thư mục này).

## 2. Phát hiện

Không có Critical, High, Medium. Ba phát hiện Low, đều ở trục C.

```
ID: CLR7-H1
Mức · trục: Low · C
Vị trí: packages/ui/src/theme.css:1342 (chiều cao một tờ); apps/desktop/src/routes/reports/brief-view.ts:271 (mỗi mốc một thanh); apps/desktop/src/routes/reports/BriefPages.tsx:441 (khoảng cách thanh)
Tình trạng: CONFIRMED (bản web, Edge, khổ A4; chưa thử trên exe và Mac)
Mô tả: In Bản tin của một RM ở kỳ Năm ra 5 tờ thay vì 3. Tờ 2 chỉ có "Tháng 12", dòng Tổng và chân trang "Trang 1 / 3"; tờ 4 chỉ có dòng Tổng và "Trang 2 / 3". Mockup #print (bao-cao.html:360): "mỗi trang của Bản tin là một tờ"; sang tờ mới chỉ dành cho góc nhìn có rất nhiều RM.
Tái hiện: Báo cáo → góc nhìn một RM → kỳ Năm → In… (probe: page.pdf, H\pw\rmyear.spec.ts, file H\pw\out\rm-year.pdf).
  Chiều cao trang khi in, một tờ chứa được 1.032 px (H\pw\heights.spec.ts):
  9 RM đã đo, kỳ Năm: trang 1 luôn 1.060 px; trang 2 từ 1.035 tới 1.091 px; trang 3 1.024 px. Cả 9 đều tràn hai trang.
  Cùng 9 RM đó, kỳ Tháng: 1.024 / 1.024 / 1.024, đúng 3 tờ.
Cùng mẫu: đo thêm ba team ở Năm, Tháng, Tuần; Toàn bộ ở Ngày, Tuần, Tháng, Năm; một RM ở Tuần; USD Toàn bộ kỳ Năm: đều đúng số tờ. RM ở kỳ Tùy chọn 31 ngày ra 6 tờ, nhưng đó là bảng dài thật (31 dòng), mockup cho phép. Năm đã qua có 12 thanh thay vì 9 nên trang 1 sẽ tràn nhiều hơn (suy ra, chưa đo).
  E2e chỉ đo RM ở kỳ Tháng (e2e/reports.spec.ts:1475), nên không thấy.
Chặn phát hành: không (Low, trục C)
Hướng sửa: khi in, giảm khoảng cách các thanh ở trang 1 và lề của các mục ở trang 2; thêm ca e2e RM · Năm = 3 tờ, thử cả năm đã qua. Khoảng 10 dòng CSS, 10 dòng test.
```

```
ID: CLR7-H2
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/reports/reports-view.ts:132 (reportOpening), :140; apps/desktop/src/routes/reports/ReportsScreen.tsx:64, :68; liên kết ở apps/desktop/src/routes/reports/LedgerView.tsx:454
Tình trạng: CONFIRMED
Mô tả: Đang xem Sổ số · HĐ hủy của kỳ Năm, bấm tên một KH rồi bấm "← Báo cáo" ở hồ sơ: app về Bản tin của tháng hiện tại, không về danh sách. Muốn xem HĐ kế tiếp phải chọn lại kỳ, mặt Sổ số và bảng HĐ hủy.
Tái hiện: H\pw\back.spec.ts, bản web, dữ liệu 15/09/2026:
  Báo cáo: HĐ hủy · Năm 2026 → KH → ← Báo cáo: về "Bản tin", "Tháng 09/2026", focus ở tiêu đề màn
  Trang RM: Năm 2026 → KH → ← RM: vẫn "Năm 2026", focus ở dòng vừa bấm
  Khách hàng: Bảng → KH → ← Khách hàng: vẫn "Bảng", focus ở dòng vừa bấm
Căn cứ: mockup chuyen-dong.html:410 "quay lại thì thu về đúng chỗ cũ"; apps/desktop/src/shell/useRoute.ts:48 "that screen comes back as it was left". Sổ số có gắn data-open và data-open-key cho việc này nhưng màn không giữ gì để dùng. Chú thích ở forecast-view.ts:56 cho thấy tác giả biết Báo cáo không giữ chỗ; tôi không thấy quyết định nào của Owner về điều đó trong repo. nghiem-thu-v1.md:99 chỉ nói Tổng quan mở lại ở tháng hiện tại.
Cùng mẫu: tìm "data-open=" và "isReturning" trên apps/desktop/src. Năm màn có liên kết "Mở": Khách hàng, Trang RM, Team dùng isReturning; Forecast giữ mặt đang xem bằng cách riêng; chỉ Báo cáo không giữ.
Chặn phát hành: không (Low, trục C)
Hướng sửa: giữ kỳ, mặt, bảng, team đang mở khi rời màn và chỉ dùng lại khi isReturning(), như RmPage.tsx:274; mở từ thanh bên vẫn về Bản tin tháng này. Khoảng 15 dòng sản phẩm, 20 dòng test.
```

```
ID: CLR7-H3
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/reports/ReportsScreen.tsx:111 (giờ lập), :129 (onPrint không cập nhật)
Tình trạng: CONFIRMED
Mô tả: Bản in ghi giờ mở Bản tin, không phải giờ in. Số trên trang thì vẫn đổi khi người dùng ghi kết quả ở viên "Lưu ý", nên tờ in có thể ghi "Lập lúc 09:30" mà chứa số của 12:30. Mockup #brief (bao-cao.html:325): giờ lập trên màn là lúc mở Bản tin, "file Excel và bản in ghi giờ xuất / in".
Tái hiện:
  H\pw\print.spec.ts: mở lúc 09:30, tiến đồng hồ 3 giờ, bấm In…: chân trang lúc window.print chạy vẫn là "Lập lúc 09:30 ngày 15/09/2026".
  H\pw\outcome.spec.ts: mở lúc 09:30; lúc 12:30 ghi một lịch là Không đến từ viên "Lưu ý". Dòng Tổng trang 3 đổi từ 46 / 248 sang 47 / 247 (Dời – hủy – không đến / Dự kiến), giờ lập vẫn 09:30.
Cùng mẫu: tìm "clockNow()" trên apps/desktop/src. File Excel (ReportExport.tsx:66) lấy giờ lúc bấm, đúng. Chỉ Bản tin sai.
Chặn phát hành: không (Low, trục C)
Hướng sửa: lấy lại giờ ngay trước khi in (cả Ctrl+P, qua sự kiện beforeprint) và khi dữ liệu đổi. Khoảng 8 dòng sản phẩm, 15 dòng test. Hướng dẫn chương 7 dòng 21 đang ghi "lúc mở Bản tin", đúng cho màn hình, cần thêm vế bản in.
```

## 3. Kịch bản đã thử

- S1. Số liệu ngẫu nhiên: 48 bộ dữ liệu (0–4 team, team không RM, HĐ hủy khác kỳ, thiếu KPI), 7 ngày "hôm nay" (cuối tháng, 29/02, 01/01, 31/12), 16 kỳ, tới 4 góc nhìn, VND và USD, 2.496 ca mỗi tiền tệ. Dòng Tổng, tổng các mốc và danh sách HĐ hủy khớp phép đếm riêng. File .xlsx đọc lại ở 26 / 48 bộ: mọi công thức tính ra đúng kết quả ghi sẵn.
- S2. Chuỗi lệnh trên dữ liệu mẫu qua lớp DB: hủy HĐ → sửa ngày hủy sang tháng trước → đổi FYP → bỏ hủy → xóa → khôi phục → xóa và khôi phục KH, buổi gặp chuyển RF → đổi team của RM → Dọn sạch Thùng rác → xuất và nhập lại backup. Tháng 8, tháng 9 và Năm 2026 đúng sau từng bước; Xu hướng không đổi sau khi nhập (`H\probe\chain.txt`).
- S3. Tổng quan, góc nhìn team, tháng trước → câu luật 6: sang Toàn bộ, Sổ số của tháng trước. Đúng.
- S4. Lùi ba bước ở kỳ Ngày, Tuần, Tháng, Năm, góc nhìn RM: không lỗi console. Để Bản tin mở qua nửa đêm 30/09: kỳ, câu tóm tắt và giờ lập đổi đúng sang 01/10.
- S5. Kỳ chưa bắt đầu (tháng 11): Bản tin một trang, Sổ số ghi "—", nút Về kỳ đang chạy đúng. Kỳ Tùy chọn chứa hôm nay: mốc hôm nay ghi đúng.
- S6. Xuất Excel kỳ Năm: bảy sheet, số và câu của Tóm tắt trùng trang 1 của Bản tin.
- S7. Bản giả của exe: xuất hỏng ở kỳ Tuần → đổi sang Năm → thử lại ở "Lưu ý": file ra đúng tuần đã bấm, màn Năm không nhận nhầm câu xong. Giữ lần ghi, đổi kỳ rồi sang màn khác: file vẫn của tháng đã bấm.
- S8. Ô lệnh "Xuất Excel Báo cáo tháng 09/2026" khi đang xem kỳ Năm: đổi màn về tháng 9 và xuất đúng tháng 9.
- S9. Hộp in bị từ chối: có thông báo, nút trở lại "In…".
- S10. In ra PDF: bật hay tắt Xem bản in cho cùng số tờ và cùng số hình vẽ; bảng dài lặp dòng tiêu đề. Thấy H1.
- S11. Team tên 60 ký tự: Bản tin không tràn ở 1.440 và 1.100 px; Sổ số cuộn ngang trong thẻ, đúng NT-BC-11. USD ở 1.100 px: năm bảng Sổ số không tràn.
- S12. Che tên KH: danh sách HĐ hủy của Bản tin ghi chữ cái đầu.
- S13. Mở KH từ Sổ số rồi quay lại: thấy H2. Để Bản tin mở ba giờ rồi in: thấy H3.

Ba điều thấy khi thử mà tôi không ghi thành phát hiện:

- Bản web in ra lề 12 mm màu gần đen (`rgb(18, 18, 18)`), kể cả khi tắt in nền, vì `:root { color-scheme: dark }` (`packages/ui/src/tokens.css:4`) thắng luật `html` của `@media print`. Exe luôn có `data-backdrop` nên không bị: gắn thuộc tính đó vào bản web thì lề trắng (`H\pw\out\dark.txt`). Chỉ người in từ bản web, như khi thử trước, gặp.
- Thêm một team mới thì KPI của Toàn bộ ở các tháng đã qua thành "—" cho tới khi team đó có KPI của các tháng ấy. Đúng golden Forecast mục 4 điểm 8 (Owner duyệt "Chỉ khi đủ mọi team").
- Kỳ chưa bắt đầu: file Excel vẫn có sheet Xu hướng, còn Bản tin thì không. Mockup `sheetsOf` cũng vẽ như vậy.

## 4. File không đọc kỹ

- Sáu file test (`report-workbook`, `ledger-view`, `brief-view`, `trend-view`, `reports-view`, `print-brief`): chỉ đọc phần đầu và tên các ca của `report-workbook.test.ts`; năm file kia chưa đọc nội dung. Thay vào đó tôi thử 24 đột biến (mục 5).
- `report-export-view.test.ts`: không đọc; code của nó dài 15 dòng, đã đọc.
- Mọi file sản phẩm trong danh sách đã đọc hết. Đọc thêm `forecast-file.ts`, `overview-view.ts` (tới dòng 470), `stats.ts`, `compare.ts`, `stage-snapshot.ts`, `appointment-counts.ts`, phần in của `theme.css`.

## 5. Trục đã xét mà không thấy gì

- **D:** S1, S2. Báo cáo chỉ đọc, không ghi dữ liệu.
- **S:** tên KH, RM, team vào ô Excel là chữ, không thành công thức; ký tự XML cấm và `_xHHHH_` được xử lý ở mọi sheet (đọc code). Tên file chỉ có chữ, số ASCII, `-`, `_` ở mọi ca S1.
- **G:** gói không gọi AI; câu của Bản tin viết từ khuôn cố định.
- **E:** không team, team không RM, kỳ chưa bắt đầu, 29/02, tuần vắt năm, số âm, qua nửa đêm, xuất hỏng giữa chừng (S1, S4, S5, S7).
- **P:** không đo lại; `baseline.md` có `reports.filter-*` 23–29 ms và `reports.export-excel` 67 ms, đều đạt ngưỡng.
- **A:** chỉ xem tràn chữ ở USD 1.100 px và focus khi quay lại. Chữ English để chủ đề K.
- **T:** 24 đột biến trên bảy file của gói, chạy test của `reports` và `forecast` (bản gốc 288 ca đạt): 21 bị bắt, 3 sống. Hai cái gần như cho cùng kết quả: `trend-view.ts:65` (hàm KPI đã trả rỗng cho RM) và vế `column.snapshot` ở `report-workbook.ts:371`. Cái thứ ba bỏ `cellText` ở sheet HĐ hủy (`report-workbook.ts:605`): không ca nào thử tên có ký tự lạ ở sheet này. Code đang đúng và lớp dữ liệu đã bỏ ký tự điều khiển khỏi tên, nên tôi không ghi thành phát hiện.

Chưa kiểm: mở file bằng Excel thật, hộp in của exe và của macOS, WebKit.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---|---|---|---|---|---|---|---|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 |

## 7. Cuối phiên

- `git status --short`: rỗng; HEAD vẫn `406060ee9cb264219a04444530c53a6ef6f37b00`. Server cổng 4373 do phiên này mở đã tắt.
- Xong lúc 19:02, 26/12/2026.
