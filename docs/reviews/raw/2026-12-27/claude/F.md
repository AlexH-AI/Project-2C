XONG — gói F lượt 7, 18:42 26/12/2026

## 1. Phiên

- Bên: Claude, model Opus 5.6. Gói F (`apps/desktop/src/routes/{customers,appointments,team}`).
- SHA `406060ee9cb264219a04444530c53a6ef6f37b00`, worktree `C:\workspace\Project-2C-review-2`, detached.
- `git status --short` đầu phiên: rỗng. Bắt đầu 18:22 26/12/2026.
- Công cụ: đọc code và `git log` / `git diff 5b1328a..406060ee`; bản web `e2e/serve.mjs` ở cổng 4373 (ngày neo 15/09/2026); Playwright trên Edge, chặn mạng ngoài localhost, thay `window.open`; Vitest với cấu hình riêng. Mọi probe ở `C:\workspace\dr7\claude\F\probe\`, không ghi gì vào repo.
- Lệch prompt, nói rõ: (a) một lần chạy `gh pr view 1483 --json comments` (chỉ đọc) để xem đã ai bàn việc tìm KH ở dạng Bảng chưa; sau đó không gọi GitHub nữa. (b) một lần gõ nhầm `python` (stub), lệnh treo, đã dừng đúng tác vụ đó; không ảnh hưởng gì.

## 2. Phát hiện

```
ID: CLR7-F1
Mức · trục: Medium · D
Vị trí: apps/desktop/src/routes/customers/CustomerDialogs.tsx:271 (hàm save của CustomerFormDialog);
        lộ ra ở apps/desktop/src/routes/team/RmPage.tsx:420
Tình trạng: CONFIRMED
```

**Mô tả.** Tạo khách hàng từ trang RM thì KH **không được lưu**, mà app không báo gì. Ở trang của một RM chưa có KH, bấm **+ Khách hàng**, điền, bấm **Lưu KH**: hộp đóng lại y như lưu thành công, nhưng không có KH nào được tạo và những gì vừa gõ mất hết. Lần nào cũng vậy.

**Nguyên nhân.** Dòng 271 viết `onCreated?.(data.run((db) => createCustomer(...)))`. Khi nơi gọi không truyền `onCreated`, JavaScript bỏ qua cả lời gọi **lẫn tham số**, nên `data.run(createCustomer)` không chạy; dòng 273 vẫn gọi `onClose()`. `onCreated` là prop tùy chọn nên typecheck không thấy. Dòng này có từ PR #636, lúc nơi tạo KH duy nhất có truyền prop; trang RM (PR #1485, chỉ có Claude review) là nơi đầu tiên không truyền.

**Tái hiện** (`probe/e2e/rmnew.spec.ts`, hai tên khác nhau, 2/2 lần):

1. Team & nhân sự → **+ Nhân sự** → RM "Probe RM Mới" → bấm tên RM.
2. **+ Khách hàng** trong bảng trống. RM chọn sẵn đúng "Probe RM Mới · Bình Minh". Gõ họ tên, **Lưu KH**.
3. Kết quả thật: hộp đóng, không có câu lỗi. Trang vẫn ghi "0 KH đang mở" và "RM Probe RM Mới chưa phụ trách KH nào". Sang Khách hàng, tìm đúng tên vừa gõ: "Không có KH nào khớp".

Đối chứng: cùng hộp đó mở từ màn Khách hàng, hay bằng ô lệnh, thì KH được tạo (`probe/e2e/entry.spec.ts`, `a.spec.ts`).

**Vì sao chưa ai thấy.** `e2e/team.spec.ts:1065` mở hộp, kiểm RM chọn sẵn rồi dừng, không bấm Lưu. NT-TM-20 (b) cũng ghi "bấm **+ Khách hàng** trong bảng rồi Hủy", nên nghiệm thu theo danh sách hiện nay sẽ không bắt được.

**Mức.** Thao tác bình thường, hỏng mọi lần, mất dữ liệu vừa nhập. Để Medium chứ không High vì có đường vòng (tạo ở màn Khách hàng), trang ngay phía sau vẫn nói RM chưa có KH, và không mất dữ liệu đã lưu.

**Cùng mẫu.** `grep -rnP "\?\.\((?!\s*\))" apps/desktop/src packages/*/src` (bỏ test): 16 lời gọi tùy chọn có tham số; chỉ dòng 271 có tham số mang tác dụng phụ cần thiết. Tôi cũng đọc mọi chỗ gọi `app.run(` / `data.run(` trong `apps/desktop/src`: các chỗ khác lồng trong `onShow(...)`, `onSaved(...)` đều dùng prop bắt buộc. Ba nơi dùng `CustomerFormDialog`: `CustomersScreen.tsx:282` (có truyền, đúng), `CustomerProfile.tsx:299` (nhánh sửa, đúng), `RmPage.tsx:420` (sai).

**Chặn phát hành:** có, Medium và trục D.

**Hướng sửa.** Tách lệnh khỏi lời gọi: `const created = data.run(...); onCreated?.(created);`. Khoảng 2 dòng sản phẩm. Test: kéo dài ca `e2e/team.spec.ts:1065` tới bấm **Lưu KH** và thấy KH trong bảng của RM, khoảng 6 dòng. Sửa NT-TM-20 (b) thành lưu thật thay vì Hủy.

```
ID: CLR7-F2
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/customers/CustomersScreen.tsx:313 (nhánh view === 'table')
Tình trạng: CONFIRMED
```

**Mô tả.** Ở cách xem **Bảng**, gõ vào ô "Tìm KH theo tên hoặc mã" không đổi gì trên bảng: không lọc, không sáng dòng khớp, không có "n khớp". Ở Kanban thì thẻ khớp sáng và lên đầu cột. Khi rời ô tìm, danh sách gợi ý đóng lại, chữ vẫn nằm trong ô và bảng vẫn là mọi KH, nên dễ đọc nhầm bảng là kết quả tìm. Cũng ô đó, khi không ai khớp thì cả bảng biến mất và thay bằng "Không có KH nào khớp", nên hai trường hợp không nhất quán.

**Tái hiện** (`probe/e2e/a.spec.ts`, ca "tim KH", ảnh `probe/shots/tim-bang.png`): góc nhìn Team Bình Minh, gõ "nguyen van", chuyển sang **Bảng**. Kết quả thật: vẫn 100 dòng đầu của cả team, dòng đầu là "Lý Thu Thắng".

**Spec nói gì.** `c-tim-kiem.md` §5 và mockup `search-rm-team.html` `#customers` chỉ vẽ Kanban, không nói Bảng thì sao; NT-KH-18 cũng chỉ thử ở Kanban. Đây là chỗ spec để trống, không phải code trái một câu đã duyệt.

**Cùng mẫu.** `grep -rn "customerMatches\|rmMatches" apps/desktop/src` (bỏ test): ô tìm RM ở Team & nhân sự chỉ mở danh sách gợi ý, không hứa gì ở bảng; không có chỗ thứ hai.

**Chặn phát hành:** không (Low, trục C).

**Hướng sửa.** Khi đang tìm, bảng chỉ hiện dòng khớp trong góc nhìn (dùng lại `lit`), khoảng 3 dòng sản phẩm, 15 dòng test. Vì là hành vi mới nên cần Owner chọn, và có thể để sau v1.0.

```
ID: CLR7-F3
Mức · trục: Low · T
Vị trí: apps/desktop/src/routes/appointments/appointments-view.ts:376 (rescheduleForecast)
Tình trạng: CONFIRMED ở unit; ở e2e là đọc code
```

**Mô tả.** Code đúng, nhưng không test nào giữ dòng loại lịch đang dời khỏi danh sách lịch của KH. Nếu dòng này hỏng, dời một lịch có case size sang ngày **sớm hơn** thì hộp Dời lịch mất câu "… chuyển sang ngày dd/mm của Forecast", mà mọi test vẫn xanh.

**Tái hiện** (`probe/mut/run.mjs`, đột biến số 22): thay `appointments.filter((a) => a.id !== old.id)` bằng `appointments` → 67/67 ca của `appointments-view.test.ts` vẫn đạt. `e2e/appointments.spec.ts:1366` trở đi chỉ dời tới ngày muộn hơn (30/09 → 02/10 → 05/10).

**Cùng mẫu.** 36 đột biến trên code mới của gói, 9 cái sống. Ba cái nữa cùng loại, chỉ ảnh hưởng câu chữ hay cách bày, unit không bắt: `rm-view.ts` (`sooner`: lịch không giờ đứng trước lịch có giờ cùng ngày), `policy-form.ts` (`namesMonth`, nhánh `count`, tháng cũ), `appointments-view.ts` (`monthGrid`: kỳ Tùy chọn kết thúc đúng ngày cuối tháng là Chủ Nhật). Năm cái còn lại tương đương, không tới được, hoặc đã có e2e giữ.

**Chặn phát hành:** không (Low, trục T).

**Hướng sửa.** Thêm bốn ca unit, khoảng 25 dòng test, không đổi sản phẩm.

## 3. Kịch bản đã thử

Fuzz ở lớp dữ liệu, so điều hộp thoại báo trước với điều lệnh thật sự ghi (`probe/*.test.ts`):

- Hộp Sửa HĐ và Hủy HĐ, 4 000 HĐ ngẫu nhiên: các dòng "Ảnh hưởng chỉ số" cộng lại bằng đúng chênh lệch của `policyMetrics` theo từng tháng; không lần nào form cho lưu mà lệnh từ chối. Đạt.
- Ghi kết quả, sửa kết quả, xóa lịch, trộn chuyển nhóm tay: 4 hạt giống, 1 158 lần ghi, 1 057 lần sửa, 493 lần xóa. Nhóm bị giữ, chuyển nhóm báo trước, câu "hủy chuyển nhóm", khóa D7 đều khớp lệnh; Hoàn tác sau khi xóa đưa mọi bảng về y như trước. Đạt.
- Dời lịch, 1 422 lần: câu "rời khỏi Forecast" và "chuyển sang ngày" khớp `forecast` sau lệnh; case size điền sẵn là số nhập gần nhất. Đạt.
- Trang RM, đầu team, bảng RM, lịch tháng, lịch năm ở ba ngày neo (15/09, 30/11, 01/03), sau bàn giao, xóa KH, hủy và xóa HĐ: khớp phép đếm viết riêng từ bảng thô. Đạt.

Trên bản web (`probe/e2e/*.spec.ts`):

- Nộp → phát hành → hủy HĐ (thử ngày trước phát hành, đúng ngày phát hành, ngày mai, trống, chữ) → sửa → dời ngày phát hành sau ngày hủy → Bỏ hủy → Hoàn lại → xóa → Hoàn tác: chữ và số đúng; đầu team 832 → 352 tr, trang RM 165 → -315 tr, Tỷ lệ hủy 0 → 33.3%.
- Bàn giao KH có lịch đã qua, hôm nay và sắp tới sang RM team khác: hộp báo 2 lịch, đúng 2 lịch chuyển; KH rời trang RM cũ, có ở trang RM mới. Đúng K19.
- Tạo KH từ trang RM: **hỏng, CLR7-F1**.
- Tìm KH: không dấu, nhóm "Ngoài góc nhìn", phím ↑ Enter Esc, không ai khớp: đúng ở Kanban; ở Bảng: **CLR7-F2**.
- Lịch hôm nay → dời ở hộp kết quả → theo "Dời từ" / "Dời sang" → xóa lịch con → Hoàn tác: đúng, tiêu điểm về khung Chi tiết.
- Hộp kết quả → ghi chú KYC lồng → lưu → hẹn tiếp → dòng thời gian: đúng thứ tự.
- Ô lệnh: tạo KH, team, lịch từ màn khác; **+ Thêm TL**: đều lưu.
- Đổi team, đổi vai trò của RM ngay trên trang RM: trang cập nhật; thành IS thì về Team & nhân sự.
- Mở trang RM qua nửa đêm 30/09 → 01/10: Forecast tuần và đầu team sang ngày mới, viên kỳ giữ tháng đã chọn.
- Bấm đúp nút Lưu KH khi có chuyển động: một KH, không trùng.
- Che tên: mọi hộp và thông báo nổi của gói; tên thật chỉ còn ở ô Họ tên của hộp Sửa hồ sơ, là ô để sửa.
- English với USD và EUR: hộp HĐ, hộp hủy, thông báo, đầu team, trang RM: số đúng kiểu; "1.500" ở EUR đọc €1.50 kèm gợi ý, đúng thiết kế.
- Tên liền dài ở 1 100 × 700: hộp team, màn Team, gợi ý RM, trang RM không đẩy ngang cửa sổ. Các bước sau đó của ca này (hộp HĐ, thông báo hủy) **không chạy tới**, vì ca dừng ở CLR7-F1; `long-names.spec.ts` có sẵn ca cho hộp 8d.
- Monkey test: 6 hạt giống, 11 751 bước ngẫu nhiên ở Khách hàng, Team, Lịch hẹn: 0 lỗi trang, 0 màn lỗi, 0 lỗi console.

## 4. File không đọc kỹ

- Đọc hết: mọi file sản phẩm trong `files-F.txt`, trừ hai file dưới.
- `KycDialogs.tsx`, `CustomerKyc.tsx`: chỉ đọc phần đổi từ `5b1328a`; phần cũ không đọc lại, vì code mới không đổi hợp đồng của nó.
- Các file `*.test.ts(x)`: không đọc từng dòng. Thay vào đó xét bằng 36 đột biến ở mười file sản phẩm và đọc đoạn liên quan khi có đột biến sống. `DateSuggestion.test.tsx`, `MetFields.test.ts`, `RmPage.test.tsx`, `CustomersScreen.test.tsx` không mở.
- Mockup: đọc `search-rm-team.html` và `huy-hd.html` (chữ, không so từng điểm ảnh); các mockup cũ hơn chỉ tra khi cần.

## 5. Trục đã xét mà không thấy gì

- **S:** ô tìm và tên hiển thị qua React, không dựng HTML từ chuỗi; không có đường dẫn, file hay quyền Tauri trong gói. Không thấy gì.
- **G:** gói chỉ gọi khối AI của gói C, không đổi nội dung AI. Không thấy gì.
- **E:** cuối tháng, giao thừa, ngày 01/01/1900 và 31/12/2100, chữ vô hình, tên 200 ký tự, số vượt trần (fuzz và monkey). Không thấy gì ngoài CLR7-F3 về test.
- **P:** trung vị 6 lần trên bản web, dữ liệu mẫu: chọn team 9 ms, mở trang RM 20 ms (lần đầu 303 ms), đổi kỳ trang RM 10 ms, Đang mở / Đã đóng 18 ms, gõ một chữ ở ô tìm KH 68 ms. Đều dưới 200 ms. Chưa đo trên exe hay dữ liệu tải.
- **A:** tên nút, tiêu điểm sau khi lưu / xóa, dải nhịp gặp đọc thành câu: đúng ở các ca đã chạy. Chưa thử bằng trình đọc màn hình thật, WebKit hay macOS.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Low | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 2 |
| Tổng | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 3 |

## 7. Cuối phiên

- `git status --short`: rỗng. HEAD vẫn `406060ee`.
- Máy chủ web cổng 4373 đã tắt.
- Xong 18:42 26/12/2026.
