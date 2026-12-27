XONG — gói E lượt 7, 19:18

# Deep review lượt 7 — Claude — gói E (vỏ app và phần dùng chung)

## 1. Phiên

- Bên: Claude (CLR7) · Gói: E · SHA: `406060ee9cb264219a04444530c53a6ef6f37b00` (detached)
- `git status --short` đầu phiên: rỗng
- Bắt đầu 26/12/2026 18:57, xong 19:18 (giờ máy) · Home PC, Node v24.20.0
- Model: Claude Opus 5.6 (Claude Code). Công cụ: bản web dựng bằng `e2e/serve.mjs` ở cổng 4273 (`VITE_DEMO_ANCHOR=15/09/2026`), Playwright của repo với Edge có sẵn, Vitest của repo. Các probe `p*.mjs` chặn mạng ngoài localhost và thay `window.open`; bốn ca X1–X4 chạy bằng spec riêng, không có lớp chặn đó, không gọi AI hay mở link ngoài.
- Probe, log và ảnh: `C:\workspace\dr7\claude\E\probe\`

## 2. Phát hiện

Ba phát hiện, đều Low, không cái nào chặn phát hành.

```
ID: CLR7-E1
Mức · trục: Low · C
Vị trí: apps/desktop/src/shell/ScreenBar.tsx:99 (`min-w-20 shrink-1000`, một khung bọc cả h1 ở :104 và dòng dưới tên màn ở :113)
Tình trạng: CONFIRMED
Mô tả: ở cửa sổ hẹp, tên màn ngắn bị cắt ("Khách hàng" → "Khá…", "Báo cáo" → "Báo …", "Appointments" → "App…") trong khi viên "Lưu ý" còn nguyên hay gần nguyên chữ. Thứ tự đã ghi là cắt dòng dưới tên màn, rồi tên KH ở viên, rồi chữ của viên (chú thích ScreenBar.tsx:94-98; dòng "Lưu ý" của "Lệch mockup đã biết"); mức giữ 80 px ở đó là cho tên RM, team rất dài. Hai dòng chung một khung co, nên tên màn bị cắt cùng lúc với dòng dưới, trước viên. Rê chuột lên tên màn không có chú thích (dòng dưới thì có).
Tái hiện: `node p9.mjs on` — góc nhìn một RM, che tên bật, màn Khách hàng:
  1.100 px: tên thiếu 58 px; viên "Hết lịch hôm nay" 108/108, "kế tiếp T4 16/09 08:30" 91/142
  1.150 px: tên thiếu 58 px; "kế tiếp …" 141/142
  1.200 px: tên thiếu 10 px; viên đủ 142/142
  `node p9.mjs off` (không che tên): 1.100 px tên thiếu 16 px, viên đủ.
  `node p8.mjs <VND|USD> <on|off>`: 6 màn × 3 góc nhìn × 1.100 / 1.200 / 1.300 / 1.440 px, số chỗ tên bị cắt hơn 1 px:
  VND che tên 15, không che 6; USD (English) che tên 17, không che 9. Ở 1.440 px: 0 ở cả bốn lần.
  Ảnh: bar-VND-on-customers.png, bar-USD-off-appointments.png, app-failed-mask-1100.png.
Cùng mẫu: `rg "min-w-20\b|shrink-1000\b" apps packages/ui/src -g '*.tsx'` → chỉ một chỗ dùng, ScreenBar.tsx:99 (hai dòng khác là chú thích).
Chặn phát hành: không (Low, trục C)
Hướng sửa: để dòng dưới co trước, tên màn chỉ co khi viên đã hết chỗ hay khi tên dài hơn một mức; thêm `title` cho tên màn khi bị cắt, như dòng dưới. Ước 10–20 dòng sản phẩm, một ca e2e (góc nhìn RM + che tên ở 1.100 px).
```

```
ID: CLR7-E2
Mức · trục: Low · C
Vị trí: apps/desktop/src/shell/heads-up.ts:214-218 (`pillText`, nhánh lịch kế tiếp trong hôm nay)
Tình trạng: CONFIRMED
Mô tả: khi lịch kế tiếp của hôm nay không có giờ và cửa sổ dưới 1.240 px, viên "Lưu ý" chỉ còn hai chữ "trong ngày", không nói cái gì trong ngày. Tên truy cập cũng chỉ là "Lưu ý: trong ngày", rê chuột không có chú thích. Luật cửa sổ hẹp là "bỏ tên KH, giữ giờ và thời gian còn lại"; lịch không giờ thì không còn gì để giữ.
Tái hiện: `node p13.mjs`, seed 15/09/2026 lúc 21:00, góc nhìn Toàn bộ:
  1.440 và 1.240 px: "Hoàng Quốc Bình · trong ngày"
  1.239 và 1.100 px: "trong ngày", `title` null, cả khi rê chuột
  Seed có 35 / 388 lịch Dự kiến không giờ; chúng đứng sau mọi lịch có giờ, nên gặp khi các lịch có giờ của ngày đã qua.
Cùng mẫu: `rg "headsUp\.allDay" apps/desktop/src` → hai nơi dùng: heads-up.ts:217 (sai ở cửa sổ hẹp) và HeadsUp.tsx:484 (bảng hôm nay, cạnh tên KH: đúng). Hai nhánh khác của `pillText` ("Hết lịch hôm nay …", "Không có lịch hẹn sắp tới") giữ đủ câu ở cửa sổ hẹp.
Chặn phát hành: không (Low, trục C)
Hướng sửa: ở cửa sổ hẹp, lịch không giờ giữ tên KH, hay một câu tự đủ nghĩa. Ước 2–5 dòng sản phẩm, một ca unit.
```

```
ID: CLR7-E3
Mức · trục: Low · T
Vị trí: apps/desktop/src/shell/scope-menu.ts:36 (`checked` của dòng "Cả team"); test: scope-menu.test.ts, e2e/navigation.spec.ts:362
Tình trạng: CONFIRMED với unit test (đã chạy đột biến); phần e2e chỉ đọc
Mô tả: code hiện đúng. Nhưng nếu dòng "Cả team" của team khác bị đánh dấu là đang chọn khi mở team đó trong menu góc nhìn, không unit test nào của vỏ app đỏ.
Tái hiện: đổi `scope.kind === 'team' && scope.teamId === team.id` thành `scope.kind === 'team'` (qua Vite transform, không sửa file) → mọi unit test của `shell/`, 12 file test chung của `routes/` và `src/*.test.tsx` vẫn xanh (`FULL=1 node runmut.mjs 20 21`). Ở e2e, ba chỗ kiểm `checked: true` của menu (navigation.spec.ts:336, 401, 414) chỉ xem team của góc nhìn đang chọn.
Cùng mẫu: `rg "checked:" apps/desktop/src` → menu dựng bằng `MenuRow` chỉ có ở scope-menu.ts; dòng RM (:43) so đúng id nên không cùng lỗ.
Chặn phát hành: không (Low, trục T)
Hướng sửa: một ca unit: góc nhìn team A, mở team B → "Cả team" của B không được chọn. Khoảng 8 dòng test.
```

## 3. Kịch bản đã thử

| Kịch bản | Kết quả |
|---|---|
| Thanh công cụ và viên "Lưu ý" ở 7 màn × 1.440 / 1.240 / 1.100 px; thêm che tên + góc nhìn RM ở 1.100 px, tiếng Việt và English + USD (p1, p7) | Không tràn ngang, không nút nào đè nhau; tên màn bị cắt: E1 |
| Team → RM → KH bằng "Mở", xóa KH, Hoàn tác; ô lệnh sang KH khác khi đang ở trang mở bằng "Mở" (p2) | Đạt; link về đúng màn |
| Như trên có chuyển động: bấm đúp, về từng bước (đúng chỗ cuộn và focus), Ctrl+K giữa lúc đang mở, đổi 6 màn liên tiếp, hai link trong một nhịp (p6) | Đạt |
| Ô lệnh mở trên bảng Lưu ý, menu góc nhìn, bảng kỳ; ba lệnh mở hộp; Ctrl+K khi hộp đang mở (p3) | Đạt; không mở trên hộp, Esc trả focus |
| Đồng hồ của viên: còn 30 phút → đến giờ → lịch kế; bảng và hộp 6c mở qua nửa đêm (p4) | Đạt |
| Chủ Nhật, tối Thứ Bảy, 23:58 ngày 31/12, 01/01, năm sau không còn lịch; nút "thiếu case size" sang Forecast (p12) | Đạt; số trên nút bằng số ở Forecast; tối Thứ Bảy ở 1.100 px lộ E2 |
| Che tên: quét mọi tên KH và chữ tự gõ của file backup ở 23 chỗ (chữ, thuộc tính, tiêu đề): Tổng quan 4 kỳ, bảng Lưu ý, 6c, ô lệnh, hồ sơ, Forecast tháng và tuần, danh sách thiếu case size và thông báo sau khi điền, Lịch hẹn 4 kỳ, Bản tin, 5 bảng Sổ số, Xem bản in (p5, p5c) | Không lộ. "Xem bản in" hiện tên đầy đủ, đúng `bao-cao.html` `#mask`. Đối chứng: không che thì phép quét thấy 64 tên ở Forecast |
| Hoàn tác xóa team khi đã có team cùng tên (p10) | Bị từ chối, nói tên team, không khôi phục |
| Xuất backup trước khi xóa và sau Hoàn tác, so từng dòng: KH (32 lịch, 15 HĐ), HĐ, lịch Đã gặp có đổi nhóm, lịch Dự kiến (p15) | Chỉ khác `updated_at` |
| Thiết lập lại phủ app: Ctrl+K, Esc, Quay về; đi tới cuối bằng English + USD (p11, p14) | Đạt; ngôn ngữ và focus trả đúng. Ô lệnh và thanh công cụ của Lịch hẹn, Báo cáo, Forecast là English; quét chữ Việt sót chỉ làm ở Forecast: không có |
| Giả lập exe: lưu lỗi, ô lệnh đang mở, bấm X; Thử lại vẫn lỗi; Esc; hết lỗi rồi bấm X (X1) | Đạt |
| Giả lập exe: Thiết lập lại, Bắt đầu lỗi ổ đầy, Quay về, ghi tiếp, bấm X (X2) | Đạt; lần ghi lỗi không để lại gì chờ ghi |
| Giả lập exe: đổi ngôn ngữ khi đang sao lưu; sao lưu lỗi rồi đổi lại (X3) | Từ chối và nói tên việc; sau đó đổi được |
| Giả lập exe: xóa KH khi lưu lỗi, Hoàn tác, Thử lại, mở lại file (X4) | Số KH của file mở lại đúng như trước khi xóa |
| Hình thật của ô lệnh (câu không có kết quả), bảng Lưu ý, viên lỗi so với `search-rm-team.html` | Không thấy lệch mới ngoài các điểm đã ghi |

## 4. File không đọc kỹ, vì sao

- File sản phẩm trong danh sách: đã đọc hết, kể cả phần cũ.
- File test: chỉ đọc một phần `heads-up.test.ts`, `command-palette.test.ts`, `scope-menu.test.ts`. Các file test còn lại không đọc từng dòng; thay bằng 42 đột biến trên 21 module của gói.
- Chưa thử trên exe thật (dành cho chủ đề J) và trên WebKit / macOS. Phần cho macOS của `platform.ts`, `block-reload.ts`, `ScreenBar.tsx`, `Sidebar.tsx` chỉ đọc code.
- Hoàn tác xóa nhân sự: chưa so dữ liệu trước và sau (người chọn để thử còn lịch hẹn nên app không cho xóa).

## 5. Trục đã xét mà không thấy gì

- **D:** Hoàn tác, lưu lỗi rồi đóng, Thiết lập lại rồi Quay về: p10, p15, X1, X2, X4. Đã theo giả thuyết hộp hỏi lúc đóng app bị giấu dưới màn Thiết lập lại: đọc `startOver` và `persist-queue.ts` thì không tới được, vì khi đó mọi lệnh ghi bị khóa và file mới không ghi qua hàng đợi lưu.
- **S:** tên KH và chữ tự gõ khi che tên (p5, p5c). `parseHash` chỉ nhận màn và mục đã biết, id giải mã có bắt lỗi (đọc code). Ctrl / chuột giữa lên link: lượt 6 đã kiểm, không thử lại.
- **G:** gói không có code guardrail; chỉ đọc phần việc AI hiện trên viên "Lưu ý".
- **E:** nửa đêm, cuối năm, Chủ Nhật, không có lịch, thao tác chồng nhau: p3, p4, p6, p12.
- **P:** dữ liệu 1×, 6 lượt: ô lệnh mở 10–22 ms, gõ chữ đầu 4–8 ms, gõ "nguyen van" 3–8 ms. Chưa đo ở dữ liệu lớn hơn.
- **A:** focus sau ô lệnh, menu, hộp, Thiết lập lại; tên truy cập của viên: p2, p3, p6, p14. Không chạy công cụ quét trợ năng riêng.
- **T:** 42 đột biến: 37 đỏ, 5 sống. Một cái thành E3. Bốn cái không ghi: `background-jobs.ts` (bỏ việc trùng khóa đang chạy) không tới được từ nơi gọi hiện nay; `trash-undo.ts` (bỏ so loại bản ghi) tương đương vì id không trùng giữa các loại; ô lệnh tìm theo góc nhìn là đột biến nhân tạo (component không nhận góc nhìn); đổi hạng giữa tên lệnh chứa chữ đã gõ và từ phụ của lệnh thì mockup và spec tôi đọc không quy định. Trừ `trash-undo.ts`, các cái sống đã chạy lại với bộ test rộng hơn và vẫn sống.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---|---|---|---|---|---|---|---|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 1 |

## 7. Cuối phiên

- `git status --short`: rỗng, HEAD vẫn `406060ee`. Không sửa file nào của repo; bản dựng web nằm ở `apps/desktop/dist` (git bỏ qua).
- Máy chủ cổng 4273 đã tắt.
- Xong: 26/12/2026 19:18
