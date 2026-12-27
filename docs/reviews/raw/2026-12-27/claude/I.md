XONG — gói I lượt 7, 21:36 26/12/2026

# Chủ đề I. Một con số, một kết quả

## 1. Phiên

- Bên: Claude (CLR7), chủ đề I. Model: Claude Opus 5.6. Không subagent, không Workflow.
- SHA `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`, worktree `C:\workspace\Project-2C-review`, detached. `git status --short` đầu phiên: rỗng.
- Bắt đầu 21:09, xong 21:36, 26/12/2026.
- Công cụ: Node 24 với Vite nạp thẳng code của app; ExcelJS và Playwright của repo; Edge không cửa sổ, chặn mạng ngoài `localhost`, thay `window.open`; bản web cổng 4273. Mọi script, dữ liệu, log và ảnh ở `C:\workspace\dr7\claude\I\`. Bản web dựng bằng `pnpm build:web` nên `apps/desktop/dist` (git bỏ qua) là bản mới.
- Lệch prompt, nói rõ: một lần gọi `gh pr view 1742 --json comments` (chỉ đọc), kết quả bỏ đi, không dùng. Sau đó không gọi GitHub nữa.

## 2. Phát hiện

Một phát hiện, Low. Không có con số nào tính sai.

```
ID: CLR7-I1
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/reports/ledger-view.ts:196 (`BEGUN_ONLY` có `missed`), dùng ở :266 và :269
Tình trạng: CONFIRMED (bản web và file Excel)
```

**Mô tả.** Trong bảng Lịch hẹn của Báo cáo, mốc hay kỳ chưa bắt đầu ghi "—" ở cột "Dời – hủy – không đến", kể cả khi có lịch đã dời hay hủy trước ngày. Cột Tổng lịch vẫn đếm lịch đó, nên các cột không cộng ra Tổng. Cùng kỳ, cùng góc nhìn, ô Lịch hẹn của Tổng quan ghi đúng số. Chỉ cần dời một lịch của tuần sau hay tháng sau là gặp.

**Tái hiện** (`I/f1.mjs`, dữ liệu mẫu nguyên gốc 15/09/2026, thao tác trên màn):

| Bước | Tổng quan, Tháng 10 | Sổ số · Lịch hẹn, Tháng 10 |
|---|---|---|
| Trước | Dời 0, Dự kiến 140, tổng 140 | "—", 140, 140 |
| Dời một lịch 09/10 sang 07/10 | Dời **1**, Dự kiến 140, tổng 141 | **"—"**, 140, **141** |

Dời thêm một lịch 30/09 sang 08/10 rồi xem Tháng 09, Theo mốc (ảnh `I/shots/f1-moc.png`):

- Dòng 28–30/09: "—" · 54 · **55**.
- Cột Dời: các mốc hiện 15, 27, 4, "—", "—" (cộng 46), dòng Tổng ghi **47**.

File Excel cũng vậy (`I/f1x.mjs`): ô trống ở sheet Theo mốc (Toàn bộ và một RM) và Team – RM (Toàn bộ).

**Tài liệu nói hai cách:**

- Vẫn đếm: golden `docs/golden/lich-hen.md:11`, `:13` (Tổng = cộng 4 nhóm, mỗi lịch tính ở kỳ của ngày nó); `docs/design/phase-4-chi-so.md:192`; chữ của mockup `bao-cao.html:413`; và chú thích của chính bảng trên app, `apps/desktop/src/i18n/vi.ts:1458` ("Mốc sau hôm nay: lịch hẹn vẫn đếm, các cột khác ghi "—"").
- Ghi "—": code vẽ của mockup `bao-cao.html:1029`; `nghiem-thu-v1.md:280` (NT-BC-06, cùng dòng lại đòi "Tổng ở cuối bằng tổng các mốc") và `:284` (NT-BC-10); `docs/user-guide/07-bao-cao.md:98`. Dữ liệu mẫu nguyên gốc không có lịch nào sau hôm nay đã dời, nên chỗ lệch chỉ lộ khi dùng thật.

**Cùng mẫu.** `grep -rn "ledgerColumns(\|BEGUN_ONLY\|\.missed\b" apps/desktop/src packages/domain/src` (bỏ test). Một nguồn duy nhất, `ledger-view.ts:196`; ba nơi dùng cùng sai: `LedgerView.tsx:241` (Sổ số), `report-workbook.ts:311` (Excel), `BriefPages.tsx:706` (Bản tin, khi xếp theo mốc: đọc code, chưa chụp). Hai cột "Đã gặp" và "Chưa ghi kết quả" không dính, vì không thể khác 0 ở ngày sau hôm nay. Tổng quan và màn Lịch hẹn đúng.

**Chặn phát hành:** không (Low, trục C).

**Hướng sửa.** Bỏ `missed` khỏi `BEGUN_ONLY`: 1 dòng sản phẩm. Test khoảng 15 dòng: sửa kỳ vọng ở `ledger-view.test.ts:309`, thêm ca lịch tương lai đã dời cho Sổ số và Excel. Tài liệu: NT-BC-06, NT-BC-10, hướng dẫn chương 7 và một gạch "Lệch mockup đã biết".

### Khác nhau nhưng đúng quyết định, không ghi thành phát hiện

- Viên "Lưu ý" ghi "n buổi chưa ghi kết quả" có thể lớn hơn số "Chưa ghi kết quả" ở Tổng quan, vì đếm cả buổi hôm nay đã qua giờ. Đã ghi ở "Lệch mockup đã biết".
- Doanh số tháng âm: màn và câu chữ ghi đạt "0%" KPI, còn cột "Đạt KPI" của Excel ra số âm. Đúng ADR-0011: cột đó là công thức Doanh số ÷ KPI.
- Màn Team: "Số HĐ" ở đầu team là phát hành − hủy của tháng; "HĐ năm" trong bảng là HĐ phát hành, chưa trừ hủy. Đúng mockup và NT-TM-04.
- Danh sách HĐ hủy ở Sổ số viết tiền đủ số, Bản tin viết gọn. Đúng mockup.

## 3. Kịch bản đã thử

Dữ liệu là dữ liệu mẫu của app cộng khoảng 400 lệnh thật của `@p2c/db` (`I/make-data.mjs`):

- hủy HĐ khác kỳ phát hành và ở đúng biên kỳ, phát hành và hủy cùng ngày, bỏ hủy;
- KH, HĐ, lịch trong Thùng rác, một phần khôi phục lại;
- bàn giao KH, RM đổi team, lịch của RM khác team với KH, dời lịch qua tháng;
- team không có RM, RM không có dữ liệu, tháng thiếu KPI của một team.

Phép tính thứ ba (`I/oracle.mjs`) viết thẳng từ bảng SQL thô theo bốn golden, không dùng hàm nào của app.

| Kịch bản | Phạm vi | Phép so | Lệch |
|---|---|---:|---:|
| Mọi hàm số của các màn và file Excel (`view-check.mjs`) | 17 bộ ở 12 ngày neo, 27 kỳ đủ năm loại, Toàn bộ, mọi team, khoảng một phần ba số RM; VNĐ, USD, một bộ EUR; 1.122 file Excel | 3.527.794 | 0 |
| Chữ trên màn thật, bản in, file Excel tải từ nút (`ui-check.mjs`) | 5 ngày neo × VNĐ / USD × Toàn bộ, một team, một RM × 8 kỳ | 67.660 | 0 |
| Bốn chuỗi thao tác trên màn, xuất backup từ app rồi so lại mọi màn (`chains.mjs`) | xem dưới | 26.963 | 0 |
| Câu chữ và số lẻ (`ui2.mjs`) | 5 bộ | 1.298 | 0 |

- **Ngày neo:** 15/09/2026 (giữa tháng), 29/09 (tuần vắt hai tháng), 31/10 (Thứ Bảy cuối tháng), 01/11 (Chủ Nhật ngày 1), 31/12 (tuần vắt năm), 31/08, 01/01/2027, 28/02/2027 (Chủ Nhật cuối tháng), 31/05/2027, 29/02/2028. Hai bộ gần rỗng: 31/03/2026 (một KH, một HĐ) và 30/04/2026 (mọi KH trong Thùng rác).
- **Nơi đã so:** Tổng quan (số chủ đạo, sáu ô, mức đổi, ô Lịch hẹn, KH theo nhóm, So sánh team, đường lũy kế, Điểm nhấn); Bản tin bốn trang và bản in; Sổ số năm bảng, theo team và theo mốc; các sheet số của file Excel; Forecast và file của nó; Team & nhân sự; trang RM; Lịch hẹn; Khách hàng; viên "Lưu ý".
- **Chuỗi "huy":** hủy HĐ phát hành năm trước → dời một ngày hủy sang tháng trước → phát hành HĐ với FYP sửa tay → bỏ hủy → xóa KH rồi Hoàn tác → xóa KH thật. Đúng.
- **Chuỗi "ban-giao":** hai KH sang RM team khác → một RM đổi team → xóa team không RM nhưng có KPI → sửa KPI từ bảng Forecast. Đúng.
- **Chuỗi "lich":** ghi Đã gặp N4 → N2 → dời lịch có số sang tháng sau → xóa rồi Hoàn tác → xóa lịch khác → điền case size → KH có lịch mang số sang Tạm hoãn. Đúng.
- **Chuỗi "nua-dem":** app mở qua nửa đêm 31/10 → 01/11, không tải lại. Đúng.
- **Dọn sạch Thùng rác** và **xuất rồi nhập backup** ở 5 bộ: bản ghi sống giữ nguyên từng dòng.
- **Câu chữ:** Nhận xét của Bản tin, của Excel và Điểm nhấn của Tổng quan giống nhau; câu tóm tắt, đoạn dẫn, dòng KPI, lịch tháng, lịch năm, số HĐ từng KH ở trang RM, hộp xóa KH: đúng.
- **Độ nhạy của phép so:** sáu lỗi cố ý, áp lúc nạp code (`MUT=0` … `5`), cả sáu bị bắt.

Phép so kỳ vọng "—" ở đúng những ô của CLR7-I1 (theo mockup), nên phát hiện đó không nằm trong cột "Lệch"; nó thấy được khi đối chiếu kỳ vọng ấy với golden.

## 4. Không đọc kỹ, chưa kiểm

- Chủ đề này so kết quả, không đọc từng dòng theo gói. Đã đọc các file tính số: `stats`, `compare`, `appointment-counts`, `forecast`, `highlights` của `domain`; `overview-view`, `stage-view`, `team-compare-view`, `cumulative-view`, `reports-view`, `ledger-view`, `brief-view`, `trend-view`, `report-workbook`, `forecast-view`, `team-view`, `rm-view`, `heads-up` của app.
- `packages/db` và các component `.tsx`: chỉ đọc chỗ cần để dựng dữ liệu và đọc màn.
- Chưa kiểm: exe, macOS / WebKit, mở file bằng Excel thật, bốn tiền tệ còn lại. EUR chỉ so ở lớp hàm.
- Bản in so bằng nội dung bảng ở chế độ in của trình duyệt, không đọc file PDF.
- Thẻ hiện khi rê chuột trên đường lũy kế: chỉ so dãy số của hàm, không đọc thẻ trên màn.

## 5. Trục đã xét mà không thấy gì

- **D:** số sau xóa, khôi phục, Dọn sạch, xuất → nhập, bàn giao, đổi team đều đúng (mục 3).
- **C:** định nghĩa chỉ số trong app (`reports.def.*`, hai ngôn ngữ) khớp golden; ngoài CLR7-I1 không thấy gì.
- **E:** cuối tháng, Chủ Nhật, 29/02, đầu năm, tuần vắt tháng và vắt năm, gần rỗng, nửa đêm, số âm: không thấy gì.
- **T:** không đột biến test của repo; các gói A, F, G, H đã làm.
- **S, G, P, A:** không thuộc chủ đề, không xét.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

## 7. Cuối phiên

- `git status --short`: rỗng; HEAD `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`.
- Máy chủ cổng 4273 do phiên này mở đã tắt.
- Xong 21:36, 26/12/2026.
