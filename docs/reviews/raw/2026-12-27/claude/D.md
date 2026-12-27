XONG — gói D lượt 7, 18:12 26/12/2026

# Gói D — Bộ thành phần giao diện (`packages/ui`)

## 1. Phiên

- Bên: Claude. Gói: D. SHA: `406060ee9cb264219a04444530c53a6ef6f37b00` (detached, worktree `C:\workspace\Project-2C-review-2`).
- `git status --short` đầu phiên: rỗng.
- Bắt đầu 17:41, 26/12/2026. Model: Claude Opus 5.6. Không subagent, không Workflow.
- Công cụ: bản web `E2E_PORT=4373 VITE_DEMO_ANCHOR=15/09/2026 node e2e/serve.mjs`; Playwright 1.63 của repo với Microsoft Edge, không cửa sổ, chặn mạng ngoài, thay `window.open`; vitest của repo với cấu hình riêng cho đột biến. Script và log ở `C:\workspace\dr7\claude\D\`.
- Khác e2e của repo: mọi probe chạy với **chuyển động bật**. E2e chạy hầu hết dưới "Giảm chuyển động", còn máy người dùng mặc định có chuyển động.

## 2. Phát hiện

Không có Critical, High, Medium. Bốn Low, không mục nào ở trục D, S, G.

```
ID: CLR7-D4
Mức · trục: Low · C
Vị trí: packages/ui/src/theme.css:1021 (mục "Motion" không có động tác cho các chỗ dưới; `motion-turn` ở :1181 chỉ menu dùng). Nơi dùng: apps/desktop/src/routes/forecast/ForecastScreen.tsx:81, apps/desktop/src/routes/customers/CustomerPolicies.tsx:107, apps/desktop/src/shell/HeadsUp.tsx:108, apps/desktop/src/routes/forecast/ForecastTable.tsx:210, apps/desktop/src/routes/overview/TeamCompare.tsx:122, apps/desktop/src/routes/reports/LedgerView.tsx:363, apps/desktop/src/routes/team/TeamDialogs.tsx:77
Tình trạng: CONFIRMED (1), (2), (4) trên app chạy thật; PLAUSIBLE (3), (5): đọc code
Mô tả: năm chuyển động Owner duyệt G3 14/11/2026 (ADR-0013 phụ lục 14/11/2026; bảng `#where` của `chuyen-dong.html`) không có trong app; các chỗ này đổi ngay:
  (1) thanh đi kèm con số dài ra tới bề rộng mới trong 600 ms khi số đổi (§5 gạch cuối; "Đường băng tháng");
  (2) nhãn "Đã hủy {ngày}" vừa hủy đáp xuống bằng lò xo nảy (§6; `ui2.css` `.st.land`);
  (3) dấu ✓ của việc chạy nền vừa xong, lò xo nảy (§6);
  (4) mũi tên của hàng team quay khi mở / gập (§4): bảng Team → RM của Forecast, So sánh team, Sổ số;
  (5) mẫu màu, icon của hộp team phản hồi khi nhấn (`#where`, "Hộp team").
  Chú thích theme.css:406 ghi "one of its three places"; app chỉ có hai (thông báo nổi, ô đánh dấu).
Tái hiện: `node p20-where.mjs`: đổi góc nhìn ở Forecast, 40 khung hình sau đó chỉ có một bộ bề rộng, 0 chuyển động trên thanh; hủy một HĐ, chỉ thông báo nổi và hộp thoại chuyển động, nhãn "Đã hủy 15/09/2026" đứng yên. `node p21-turn.mjs`: mũi tên của Forecast nhảy `none` → `90deg` trong một khung, So sánh team và Sổ số đổi ký tự; mũi tên của menu góc nhìn đi qua 20 góc.
Cùng mẫu: đối chiếu bảng `#where` với `grep -rnE "motion-|animate-|data-rise|data-part|data-bar|spring-|transition" apps/desktop/src` và phần Motion của theme.css. `known.md` ("Lệch mockup đã biết" và sổ) không nêu chỗ nào trong năm chỗ.
Chặn phát hành: không (Low, trục C)
Hướng sửa: một câu ở "Lệch mockup đã biết" (0 dòng code), hoặc làm cả họ: ước 35 dòng sản phẩm, 30 dòng e2e.

ID: CLR7-D2
Mức · trục: Low · C
Vị trí: packages/ui/src/tokens.css:108 (`--mat-glow`). Nơi mockup vẽ ứng với packages/ui/src/theme.css:971 (`content-pane`, Windows), :940 (`html[data-backdrop]`), :1274 (`body`)
Tình trạng: CONFIRMED
Mô tả: lớp sáng rất nhạt sau nội dung (vàng ở góc trên trái, xanh ở góc trên phải) mà ADR-0013 phụ lục 11/11/2026 §2 và `ui2.css` (`.main`) duyệt cho mọi màn không vẽ ở màn nào; nền nội dung là `--bg-0` trơn. "Lệch mockup đã biết" chỉ ghi điều này cho màn Thiết lập ban đầu.
Tái hiện: `node p13-glow.mjs`: sáu màn × vỏ win / mac, token có giá trị, 0 phần tử (kể cả ::before, ::after) vẽ gradient đó. `grep -rn "mat-glow" packages/ui/src apps/desktop/src` chỉ ra dòng khai báo.
Cùng mẫu: quét mọi token của tokens.css; không nơi nào dùng: `--brand-outline` (chú thích nêu lý do), `--mat-glow`, `--paper-gold`, `--paper-red-soft`.
Chặn phát hành: không (Low, trục C)
Hướng sửa: một câu ở "Lệch mockup đã biết" (0 dòng code), hoặc vẽ lớp sáng (khoảng 3 dòng CSS) rồi đo lại 4,5 : 1 của chữ nằm trên nền ở hai góc sáng.

ID: CLR7-D3
Mức · trục: Low · A
Vị trí: packages/ui/src/components/Button.tsx:87 (`title={label}` của `IconButton`)
Tình trạng: CONFIRMED ở cây trợ năng của Edge; chưa nghe bằng trình đọc màn hình thật
Mô tả: `title` trùng `aria-label` thành mô tả của nút, nên nút kính lúp và nút con mắt (có ở mọi màn) có tên và mô tả giống hệt nhau. Menu.tsx:232 nêu đúng lỗi này (DR6-187) và chỉ đặt `title` khi con trỏ ở trên nút; `IconButton` thì không.
Tái hiện: `node p18-icon.mjs`: "Che tên khách hàng" và "Tìm hay chạy lệnh (Ctrl+K)" ra name = description; viên góc nhìn không có description.
Cùng mẫu: p17 quét nút, link, ô của 10 màn và 4 lớp mở: chỉ hai nút này. Đọc code: nút "Bỏ qua" của viên việc chạy nền lỗi, apps/desktop/src/shell/HeadsUp.tsx:310, cùng dạng.
Chặn phát hành: không (Low, trục A)
Hướng sửa: `IconButton` và nút "Bỏ qua" đặt `title` chỉ khi con trỏ ở trên nút, như `MenuButton`. Khoảng 10 dòng sản phẩm, 1 ca e2e.

ID: CLR7-D1
Mức · trục: Low · T
Vị trí: packages/ui/src/components/motion.ts:137 (`stop()` đầu hàm `to` của `counter`); ca test packages/ui/src/components/motion.test.ts:214
Tình trạng: CONFIRMED (đột biến; code hiện tại đúng)
Mô tả: bỏ dòng `stop()` đó thì 208 / 208 unit test của gói vẫn xanh, trong khi con số lớn (Doanh số, dự kiến, ô chỉ số) dừng ở giá trị CŨ khi kỳ hay góc nhìn đổi hai lần trong 0,4 giây. Ca test dừng ở 50 ms sau lần đổi thứ hai, không xem con số lúc nghỉ. Ca e2e của "Đếm" (`e2e/motion.spec.ts`) đổi từng lần rồi chờ 600 ms (đọc code, không chạy).
Tái hiện: `node run.mjs 4 5` trong D\mut: SURVIVED, 208 passed. `node sim-counter.mjs` (0 → 100, sau 150 ms → 10): code hiện tại nghỉ ở 10; bỏ `stop()` thì nghỉ ở 100.
Cùng mẫu: 47 đột biến trên các file thuần của gói; kết quả ở mục 5, trục T.
Chặn phát hành: không (Low, trục T)
Hướng sửa: ca đó chạy tiếp tới hết rồi so số cuối = 10 và `running()` = 0. 0 dòng sản phẩm, khoảng 5 dòng test.
```

## 3. Kịch bản đã thử (chuyển động bật)

| Probe | Kịch bản | Kết quả |
|---|---|---|
| p2 | Hộp Lịch hẹn mới: chọn, gõ, Esc; bản sao lúc đóng giữ đúng ô chọn và chữ, không id, `inert`; 12 lần mở / đóng nhanh; hai Esc liền | ĐẠT, không sót bản sao, tiêu điểm về nút mở |
| p3 | Viên kỳ: ‹×7 ›×7; ngày sai; mở lại; bấm ra ngoài khi đang gõ; gõ rồi bấm ‹; Tháng → lật năm → Tuần | ĐẠT, chữ của màn giống lúc đầu |
| p4 | "Mở": Ctrl K giữa lúc nở; lùi / tiến ×5; Enter lúc đang thu về | ĐẠT, không sót `view-transition-name`, `data-open` |
| p5 | "Đếm": 9 lần ‹, 6 lần ›, đổi góc nhìn, ›; so với bản "Giảm chuyển động" | ĐẠT, chữ Tổng quan giống hệt (2.109 ký tự), không khung NaN |
| p6 | Bảng 4.528 lịch: tám cột ↑ ↓ rồi bỏ, `aria-sort`, "Hiện thêm" | ĐẠT |
| p7, p8 | Lớp nổi của Forecast; menu góc nhìn, bảng kỳ: bấm chồng nhau, mũi tên / Home / End / Tab, chuột phải ra ngoài | ĐẠT |
| p9 | In Bản tin ra PDF: thường, ô lệnh mở, menu mở, team, một RM; vỏ win và mac | ĐẠT: 4, 4, 4, 4, 3 trang, đúng số tờ; không chữ nào ngoài tờ |
| p10 | Ô tiền của hộp HĐ mới, 9 cách gõ, VNĐ và USD | ĐẠT. VNĐ quá trần không báo lúc gõ, đúng golden §6 (lệnh ghi báo) |
| p11 | Bảng kỳ ở 1.100 × 700: win / mac, Việt / Anh, năm loại kỳ | ĐẠT, nằm trong cửa sổ, không chữ bị cắt |
| p12 | "Lưu ý" → Ghi kết quả → Esc, Hủy | ĐẠT, tiêu điểm về viên |
| p15 | Biểu đồ: ‹×15 ›×15 nhanh, ẩn bốn nhóm rồi hiện, rê chuột, đổi cỡ cửa sổ; bảng kỳ mở qua nửa đêm 30/09 → 01/10 | ĐẠT |
| p16 | Tương phản chữ trên giấy lúc in: toàn bộ, team, RM; VNĐ và USD | ĐẠT, thấp nhất 5,10 : 1 |
| p17 | Cây trợ năng của 10 màn và 4 lớp mở: id trùng, `aria-*` trỏ sai, nút thiếu tên | ĐẠT, trừ CLR7-D3 |
| p19 | Bấm và gõ ngẫu nhiên: 6 phiên × 42 giây, 1.808 thao tác, 149 lần kiểm lúc nghỉ; win / mac, hai cỡ cửa sổ, VNĐ và USD | ĐẠT, không lỗi console, không màn lỗi, không lớp hay hộp thoại kẹt |
| p13, p14, p18, p20, p21 | So màn chạy thật với ADR-0013 và mockup | CLR7-D2, D3, D4. Bóng `--shadow-3` của menu: đã biết, bỏ |

## 4. File không đọc kỹ

- Mọi file sản phẩm trong `files-D.txt` đã đọc.
- Đọc lướt: `NavIcon.tsx` (hình vẽ của icon; `NavIcon.test.ts` so 21 icon với chữ của mockup chép trong test), `brand-outline.ts` (chạy tay, không nằm trong app), `token-guard.test.ts` (test của công cụ kiểm).
- `theme.css`, phần `data-backdrop` / `content-pane` của cửa sổ exe (Mica, kính macOS): chỉ đọc code; bản web không có cửa sổ exe.
- Máy này không có WebKit của Playwright: các nhánh riêng của macOS (bấm chuột không đặt tiêu điểm vào nút) chỉ đọc code và unit test. Vỏ mac trong probe là `data-os="mac"` trên Edge.

## 5. Trục đã xét

- **D:** gói không ghi dữ liệu. Đã thử phần có thể làm mất chữ đang gõ (hộp thoại, ngày tùy chọn): không thấy gì.
- **S:** chuỗi vào biểu đồ đi qua `encodeHtml`, hàm định dạng số / ngày hay chữ i18n (đọc `cumulative-chart.ts`, `stage-chart.ts`); `grep innerHTML` trong `packages/ui/src` và `apps/desktop/src`: không có. Không thấy gì.
- **G:** không áp dụng.
- **C:** so component với `components.html`, `ui2.css` mục 5–13, `chuyen-dong.html` `#where`, `tong-quan.html` `periodBody`: CLR7-D2, D4.
- **E:** kỳ ở hai đầu 1900 / 2100 (đọc code và test sẵn có), nửa đêm, cuối tháng, thao tác chồng nhau: không thấy gì.
- **P:** không đo riêng; theo `baseline.md`, mọi thao tác có ngưỡng đều đạt.
- **A:** CLR7-D3. Ngoài gói: Bản tin có 6 bảng không có tên truy cập (p17; `apps/desktop/src/routes/reports/BriefPages.tsx:557` không có `aria-label`); ghi để đối chiếu với gói H, không tính là phát hiện.
- **T:** 47 đột biến: 40 bị bắt, 6 sống, 1 viết sai (không áp được). Sáu mục sống: `counter` bỏ `stop()` (CLR7-D1); `counter` bỏ `Math.max(0, …)`; `FOCUSABLE` ở `dialog-focus.ts:23` bỏ `select`; `compare-cells.ts:37` trả 0 thay 1 khi giờ lớn hơn (chỉ ảnh hưởng lúc sắp giảm dần); `period-panel.ts` `chosen` theo ngày đầu kỳ (tương đương với kỳ cùng loại); `token-guard.ts` ký tự thoát trong regex (công cụ, không nằm trong app). Năm mục sau không ghi thành phát hiện: tương đương, hoặc hậu quả nhỏ.
- Bảng K (`known.md`): không thấy dòng nào lệch với code của gói.

## 6. Đếm

| Mức | D | S | G | C | E | P | A | T | Cộng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 2 | 0 | 0 | 1 | 1 | 4 |

## 7. Cuối phiên

- `git status --short`: rỗng. HEAD `406060ee9cb264219a04444530c53a6ef6f37b00`. Bản web ở cổng 4373 đã tắt; không sửa file nào trong repo.
- Xong: 18:12 26/12/2026.
