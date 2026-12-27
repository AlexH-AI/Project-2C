XONG — gói G lượt 7, 21:09 26/12/2026

## 1. Phiên

- Bên: Claude. Gói G, Tổng quan và Forecast (`routes/{overview,forecast}`, `Overview.tsx`), thêm các file PR #2122 đổi ở gói khác.
- SHA `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`, detached. `git status --short` đầu phiên: rỗng.
- Bắt đầu 20:50 26/12/2026. Model: Claude Opus 5.6. Không subagent, không Workflow.
- Công cụ: Read / Grep; Node 24 với `runnerImport` của Vite (nạp thẳng code của màn, ngoài repo); Vitest với đột biến lúc nạp (không sửa file trong repo); Playwright trên Edge với bản web ở cổng 4273, chặn mạng ngoài `127.0.0.1` / `localhost`. Script và ảnh: `C:\workspace\dr7\claude\G\`.

## 2. Phát hiện

```
ID: CLR7-G1
Mức · trục: Low · T
Vị trí: apps/desktop/src/routes/forecast/forecast-view.ts:304, :322, :423, :515, :571, :602, :637; apps/desktop/src/routes/forecast/forecast-file.ts:136
Tình trạng: CONFIRMED
Mô tả: Tám nhánh của màn Forecast bị làm sai mà unit test của màn và e2e đã chạy vẫn xanh. Code ở 2bcf2737 đúng; người dùng chỉ thấy lỗi nếu một lần sửa sau làm hỏng các nhánh này. Nặng nhất là :304: bỏ nhánh đó thì Forecast lỗi cả màn vào Chủ Nhật là ngày cuối tháng (31/01/2027, 28/02/2027).
Tái hiện: G/mk.mjs sinh đột biến, G/runmut.sh chạy unit của thư mục forecast (92 test), G/build-mut.mjs build bản web có cả tám đột biến cùng lúc rồi chạy e2e.
  :304  `compareDates(weekRange.start, weekEnd) > 0` → false       (Chủ Nhật cuối tháng: customPeriod(01/02, 31/01) ném RangeError)
  :322  chỉ còn `one.carrying === 0`                               (chỉ có lịch thiếu case size thì màn hiện khối trống, mất nút điền)
  :423  bỏ phép so giờ                                             (lịch trong ngày xếp theo tên, không theo giờ)
  :515  toast tính theo Toàn bộ thay vì góc nhìn
  :571  góc nhìn một team: "Đặt KPI" mở team đầu tiên còn thiếu, không phải team đang xem
  :602  `>=` → `>`                                                (đã đạt đúng bằng KPI: ghi "Tháng còn n ngày…" thay vì "Đã đạt KPI tháng")
  :637  bỏ Math.max(…, 0)                                          (đã đạt âm, có KPI: vạch KPI và khoảng trống của đường băng lệch)
  forecast-file.ts:136 `===` → `!==`                               (file Excel góc nhìn RM mất tên RM ở sheet Forecast)
  Unit: 92 passed ở từng đột biến. E2e với cả tám: forecast, english, name-mask-screens, full-cycle, navigation = 76 passed.
Cùng mẫu: 36 đột biến ở overview-view, stage-view, cumulative-view, cumulative-chart, highlight-text, highlight-links, team-compare-view (22) và forecast-view, forecast-file (14). 25 đỏ ở unit. 11 xanh: 2 tương đương (overview-view "met" đếm cả kỳ, vì buổi Đã gặp không có ở tương lai; team-compare-view `Math.max(0, …)`), 1 do e2e bắt (:322 `[month, lead]` → `[lead]`, forecast.spec.ts:142), 8 ở trên. Tổng quan không có chỗ hở nào ngoài chỗ đã biết (stage-view.ts, known.md). Chưa chạy e2e của reports, team, overview với tám đột biến.
Chặn phát hành: không, Low ở trục T.
Hướng sửa: thêm ca unit vào forecast-view.test.ts và forecast-file.test.ts, dữ liệu có sẵn ở fixture kịch bản D (F40 cho :637, KH chỉ có fc-08 cho :322, hai lịch cùng ngày khác giờ cho :423). 0 dòng sản phẩm, khoảng 60–80 dòng test.
```

```
ID: CLR7-G2
Mức · trục: Nit · C (ghi vì làm sai nghiem-thu-v1.md)
Vị trí: docs/testing/nghiem-thu-v1.md:532 (NT-FC-01, cột kết quả, bước (a))
Tình trạng: CONFIRMED
Mô tả: Dòng nghiệm thu đòi cuối thẻ là "n lịch thiếu case size" (màu cam). App vẽ nút "n lịch thiếu case size · điền ngay", chữ màu --text. Owner làm theo dòng này sẽ đánh "không đạt" cho phần đang đúng.
Tái hiện: bản web 15/09/2026, #/forecast: nút đọc "37 lịch thiếu case size · điền ngay", color rgb(232, 237, 244) = --text #e8edf4; --warn là #f0a04b. App khớp NT-FC-09, docs/user-guide/12-forecast.md:36 và mục "Lệch mockup đã biết" (số đếm là chữ của nút, không phải viên cam). NT-FC-01 còn chữ của D4a, trước khi D5b đổi thành nút.
Cùng mẫu: `grep -n "thiếu case size"` rồi lọc "màu cam" trong nghiem-thu-v1.md: chỉ dòng 532. NT-MAC-33 trỏ về NT-FC-01 nên theo cùng.
Chặn phát hành: không.
Hướng sửa: sửa chữ của dòng 532 thành nút "n lịch thiếu case size · điền ngay". 1 dòng tài liệu.
```

## 3. Kịch bản đã thử

So với phép tính độc lập viết từ bảng SQL thô theo golden và `phase-4-chi-so.md` (`G/oracle-lib.mjs`, `G/check.mjs`): số chủ đạo, sáu ô, chênh lệch, KH theo nhóm (tổng, %, tăng / giảm, chuyển lên), So sánh team, ba nét của đường lũy kế, bảy luật Điểm nhấn, mọi số của Forecast; 9 góc nhìn, 21 kỳ mỗi ngày neo.

- Dữ liệu mẫu ở 7 ngày neo (giữa tháng, cuối tháng, Chủ Nhật, Chủ Nhật cuối tháng, 01/01, 29/02): 61.238 phép so, 0 lệch.
- 10 chuỗi lệnh ngẫu nhiên qua `packages/db`, so lại sau mỗi 60 lệnh (xóa / khôi phục KH và lịch, bàn giao, RM đổi team, đặt / dời / điền số / ghi kết quả, nộp / phát hành / hủy / xóa HĐ, KPI, team, sang ngày): 0 lệch. Bốn chuỗi đầu không ghi được buổi Đã gặp (thiếu tham số trong probe); sáu chuỗi sau có.
- Biên miền năm: hôm nay 01/01/1900 … 31/12/2100, mọi loại kỳ: 1.782 lần gọi, không lần nào ném lỗi.
- Bản web, màn đang mở qua nửa đêm: Thứ Bảy 19/09 → Chủ Nhật 20/09 → 30/09 → 01/10: kỳ, "Tuần sau", KPI tháng 10 "Chưa đặt KPI" đúng.
- Bấm từng câu Điểm nhấn ở Toàn bộ, một team, một RM: đúng màn, kỳ, góc nhìn; số ở nơi tới bằng số trong câu với các câu đã đọc được số (luật 1, 2, 3, 5).
- Lịch thiếu case size: 0, chữ, số âm, 100.5 tỷ, 21 chữ số bị từ chối tại chỗ; bấm đúp Lưu chỉ lưu một dòng; Enter lưu; mở từ "Lưu ý" khi màn đã cuộn ở 1100 × 700: danh sách nằm trong cửa sổ.
- KH hai lịch: đặt lịch mới 70 tr → dời lịch cũ giữ số → dời lịch cũ đổi 90 tr → xóa → Hoàn tác → sang 18/09: lịch mang số và tổng đúng ở mọi bước.
- Hủy HĐ → xóa KH → Hoàn tác: Doanh số, Tổng số HĐ, Tỷ lệ hủy, KH theo nhóm, dòng Tổng đúng.
- KPI: đổi, xóa từ bảng Forecast; câu luật 4 của Tổng quan đổi theo; thiếu một team thì không có KPI toàn bộ.
- NT-TQ-20 trên màn: N3 → N2 → N3 → N2 trong một ngày: Chuyển lên 1, 1, 2; Chuyển RF không đổi.
- File Excel Forecast, 3 góc nhìn × 15/09 và 30/09: sheet Lịch hẹn khớp từng dòng, dòng Tổng khớp.
- PR #2122 ở gói khác: không còn nơi nào dùng BarChart, nhãn `{today|…}`, `stage-chart`; `eachMark` chuyển file, hành vi giữ; `BLOCK_VALUE`, `BLOCK_FOOT` chỉ hai thẻ dùng; khóa i18n bỏ đi không còn ai gọi (typecheck và CI xanh). Không thấy chỗ đổi nào làm sai Báo cáo hay màn khác.
- Ảnh 1440 và 1100, tiếng Việt và English + USD của hai màn: không tràn, không lỗi console.

## 4. File không đọc kỹ

- Các file `*.test.ts(x)` của gói: chỉ đọc hết phần chính của `stage-view.test.ts`, còn lại đọc tên ca và đoạn liên quan; thay bằng đột biến ở mục 2.
- `e2e/overview.spec.ts`, `e2e/chart.spec.ts` và các spec khác PR #2122 đổi: đọc diff hoặc các ca của khối mới, không đọc cả file.
- `packages/domain/src/golden/stage-snapshot.fixture*.ts`: không đọc từng dòng; luật được so bằng phép tính độc lập, không so lại từng dòng U, V của golden với fixture.
- `docs/design/mockups/forecast.html`: chỉ dùng qua spec và mục "Lệch mockup đã biết". `tong-quan.html`: đọc `#blocks`, `#states`, `khCard`, `cmpCard`.

## 5. Trục đã xét mà không thấy gì

- **D:** hai lệnh ghi của gói (`setExpectedCaseSize`, KPI qua Sửa team) và số sau xóa / khôi phục: mục 3.
- **S:** tooltip biểu đồ escape chữ; tên KH ghi ra Excel là chuỗi. Không có đường dẫn, key hay quyền Tauri trong gói.
- **G:** Điểm nhấn là luật cố định, không gọi AI, không chứa tên KH.
- **C, E:** mục 3; mới trên bản web, chưa trên exe hay macOS.
- **P:** dữ liệu mẫu 1.200 KH, 6.229 lịch: `stageBlock` 1,8–2,0 ms, các hàm còn lại của hai màn mỗi hàm dưới 3,3 ms (trung vị 40 lần). Không đo được bản cũ để so (hàm cũ cần tham số khác), chưa đo trên exe.
- **A:** đọc nhãn, vai trò, tiêu điểm trong code; không chạy công cụ trợ năng.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical / High / Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Nit (làm sai nghiệm thu) | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

## 7. Cuối phiên

- `git status --short`: rỗng; HEAD `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`.
- Xong 21:09 26/12/2026.
