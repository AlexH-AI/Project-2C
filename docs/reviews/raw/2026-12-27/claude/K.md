XONG — gói K lượt 7, 22:11 26/12/2026

# Deep review lượt 7 — Claude — chủ đề K (English và tiền tệ khác VNĐ)

## 1. Phiên

- Bên: Claude (CLR7). Chủ đề K. Model: Claude Opus 5.6 (Claude Code). Không subagent, không Workflow.
- SHA `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`, worktree `C:\workspace\Project-2C-review`, detached. `git status --short` đầu phiên: rỗng. Bắt đầu 21:54.
- Công cụ: bản web `e2e/serve.mjs` ở cổng 4273 (`VITE_DEMO_ANCHOR=15/09/2026`), Playwright của repo với Edge, chặn mạng ngoài localhost, thay `window.open`; bản giả của exe (`asExe` của `e2e/support.ts`); ExcelJS của repo để đọc lại file xuất. Chưa chạy exe thật, chưa có WebKit hay macOS.
- Script, log, ảnh: `C:\workspace\dr7\claude\K\` (`lib.mjs` là bộ đọc màn chung; ảnh ở `shots\`, chữ từng màn ở `out\`, file xuất ở `data\`).
- Đã đọc báo cáo A–H của Claude, ADR-0018, `g-song-ngu-tien-te.md`, golden `so-va-tien-te.md`, bảng thuật ngữ của `CONTEXT.md`, bảng K1–K50.

## 2. Phát hiện

Không có Critical, High, Medium. Bảy phát hiện Low, đều trục C, không cái nào chặn phát hành. K1, K3, K4, K5 cùng một họ: chữ English dài hơn chữ Việt ở chỗ bề rộng tính theo chữ Việt.

```
ID: CLR7-K1
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/customers/CustomersScreen.tsx:426 (tên, `min-w-0`), :431 (nhãn số HĐ, không co)
Tình trạng: CONFIRMED (bản web)
Mô tả: ở English, cửa sổ 1.100 tới khoảng 1.200 px, thẻ KH có HĐ trên Kanban chỉ còn 0–3 chữ của tên, vì nhãn "1 policy" / "15 policies" chiếm gần hết dòng và không co. Cột N1, nơi gần như mọi KH có HĐ, không nhận ra ai nếu không rê chuột. Tên RM ở dòng dưới cũng chỉ còn "R".
Tái hiện: `node widths.mjs` (dữ liệu mẫu; số thẻ có tên hiện dưới 4 chữ / số thẻ có HĐ):
  1.100 px: Việt 7/7 ("Pha…", "Hồ …"), English VNĐ 7/7 ("…"), English USD 8/8 ("J…", "…")
  1.130 px: Việt 3/7, English VNĐ 7/7, USD 8/8
  1.160 px: Việt 0/7, English VNĐ 7/7, USD 8/8
  1.200 px: Việt 0/7, English VNĐ 2/7, USD 3/8; từ 1.240 px: 0 ở cả ba.
  Ảnh: en-VND-1100-customers.png, en-VND-1100-customers-rm.png (thẻ "15 policies" không còn chữ nào của tên).
Cùng mẫu: bộ đọc màn ghi mọi chữ bị cắt ở 1.100 px trên mọi màn và hộp thoại của mục 3. Tên bị cắt xuống dưới 4 chữ chỉ có ở thẻ này; các chỗ khác cắt phần sau của tên hay tên RM và đều có chú thích nổi. T-663 (#2046) chỉ thêm chú thích nổi, không đổi bề rộng.
Chặn phát hành: không (Low, trục C)
Hướng sửa: ở cột hẹp cho nhãn số HĐ xuống dòng dưới (chỗ của tên RM), hay chỉ ghi số kèm icon và đọc đủ chữ cho trình đọc màn hình. Khoảng 5–10 dòng sản phẩm, một ca e2e English ở 1.100 px.
```

```
ID: CLR7-K2
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/reports/reports-view.ts:236; apps/desktop/src/routes/team/TeamScreen.tsx:398; apps/desktop/src/routes/reports/forecast-workbook.ts:144 (khóa ở apps/desktop/src/i18n/en.ts:2000, :801, :258)
Tình trạng: CONFIRMED (bản web và file Excel đọc lại)
Mô tả: English ghi tháng bằng số: "Month 1" … "Month 12", "Month 9 (up to 15/09)" ở Báo cáo kỳ Năm (thanh "Total FYP by month", các bảng theo tháng của Bản tin một RM, Sổ số theo mốc); "month 9, up to 15/09" ở đầu team; "Month 9 · 15/09 – 30/09" và cột Month của Excel. Golden §7 Y13 viết "Sep". Màn Forecast đã sửa đúng lỗi này ở T-659 bằng `monthWord` (date-text.ts:48), ba chỗ này chưa dùng. Bản tin và Excel là thứ gửi ra ngoài.
Tái hiện: `node rep.mjs USD 1440`, `node rep2.mjs USD 1100 700`, `node xl.mjs data/en-USD-1440-all-Year.xlsx`. Ảnh en-USD-1100-led-Year-Results-By_interval.png, en-USD-1100-rep-rm-Year-brief.png, en-USD-1100-dlg-team-kpi-toast.png.
Cùng mẫu: `rg -n "month: [a-zA-Z.]*\.month\b" apps/desktop/src -g '!*.test.*'` ra đúng ba chỗ trên (hai dòng của policy-form.ts là dữ liệu, không phải chữ). Chú thích en.ts:1993 còn ghi "Month 10" như các nhãn tháng khác, viết trước T-659. Bốn chỗ khác ghi tháng kiểu "09/2026" trong câu English (policy-form.ts:445, team-view.ts:242, cumulative-view.ts:137, command-palette.ts:51): đọc được, e2e đang giữ, tôi không tính là sai.
Chặn phát hành: không (Low, trục C)
Hướng sửa: ba chỗ dùng `monthWord(..., 'short')`, ba câu English bỏ chữ "Month" / "month". Khoảng 8 dòng sản phẩm, 15 dòng test (thêm Báo cáo kỳ Năm và Team vào ca "names a month short" của e2e/english.spec.ts).
```

```
ID: CLR7-K3
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/SettingsTrash.tsx:318 (`w-20 shrink-0` của cột nhãn)
Tình trạng: CONFIRMED
Mô tả: hộp "Empty Trash?" ở English luôn gãy chữ "Appointment" thành "Appointmen" / "t", ở mọi cỡ cửa sổ, ngay trong hộp hỏi trước một việc không hoàn tác được.
Tái hiện: xóa một KH và một lịch → Settings → Trash → Empty Trash… (`node dlg.mjs USD 1100 700 d`). Ảnh en-USD-1100-dlg-trash-empty.png.
Cùng mẫu: `wrap.mjs` tìm mọi từ bị ngắt giữa chừng trên mọi màn, hộp thoại của mục 3 (USD và VNĐ ở 1.100 px, USD ở 1.440 px; VNĐ ở 1.440 px chỉ phần KH và Cài đặt): với dữ liệu mẫu chỉ có chỗ này. Các cột nhãn khác rộng `w-24`, `w-28` (AppointmentsScreen.tsx:863, DeleteAppointmentDialog.tsx:129, CustomerDialogs.tsx:450, SettingsBackup.tsx:387, SettingsDataFile.tsx:114, SetupScreen.tsx:623) không gãy.
Chặn phát hành: không (Low, trục C)
Hướng sửa: `w-20` → `w-24`. 1 dòng sản phẩm, một dòng kiểm trong ca English của Thùng rác.
```

```
ID: CLR7-K4
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/customers/CustomersScreen.tsx:399 ("n matches"), :403 (số đếm)
Tình trạng: CONFIRMED
Mô tả: khi đang tìm KH ở Kanban, English, cửa sổ 1.100–1.130 px, số đếm của bốn cột N4–N1 vẽ ra ngoài mép thẻ và chạm cột bên cạnh; "134 matches" gãy hai dòng.
Tái hiện: `node widths.mjs`, `node zoom.mjs`: số đếm quá mép thẻ 13–15 px ở 1.100, 6–7 px ở 1.130, chạm mép ở 1.160, vừa từ 1.200. Tiếng Việt ("123 khớp") còn trong thẻ 1–3 px ở 1.100. Ảnh z-kan-en-USD-1100.png cạnh z-kan-vi-VND-1100.png.
Cùng mẫu: `StageHead` dùng ở cột Kanban và khối đã đóng; khối đã đóng rộng hơn, vừa. Bộ đọc màn không thấy chữ nào khác ra ngoài thẻ của nó ở English.
Chặn phát hành: không (Low, trục C)
Hướng sửa: khi đang tìm, ghi "134 / 361", hay cho dòng đầu cột xuống dòng. Khoảng 3 dòng sản phẩm, một dòng e2e. Làm chung với K1.
```

```
ID: CLR7-K5
Mức · trục: Low · C
Vị trí: apps/desktop/src/routes/forecast/ForecastTable.tsx:73 (ô tên của `Row`), :175 (bảng)
Tình trạng: CONFIRMED
Mô tả: ở 1.100 px, tiền có cent, số tiền của team từ hàng triệu trở lên ("$4.71 Mil") thì bảng "Team → RM" của Forecast thiếu chỗ và gãy tên team giữa từ: "Horizo" / "n", "Sunris" / "e".
Tái hiện: `node fctable.mjs`: bộ mẫu USD với mọi phí nhân 37 (KPI team $10.18 Mil), nhập qua Import backup. Ở 1.100 px cả ba team hai dòng; từ 1.200 px một dòng. Bộ mẫu nguyên bản: chỉ "North Star" xuống dòng ở dấu cách. VNĐ nhân 11 (KPI 12.51 Bil): không gãy giữa từ, cả hai ngôn ngữ. Ảnh z-fct-USD-en-37.png.
Cùng mẫu: `node big.mjs AUD 1100` và `VND 1100` (phí nhân 1.713 và 11) trên Tổng quan, Forecast, Team, trang RM, Bản tin, Sổ số, hồ sơ KH: chỉ bảng này gãy chữ. Ở "Whole week" của lưới tháng Forecast, số lấn khoảng trống bên cạnh 8 px, không đè chữ nào.
Chặn phát hành: không (Low, trục C; cần số lớn và cửa sổ nhỏ nhất)
Hướng sửa: tiêu đề "Monthly target (KPI) · progress" ngắn lại ở cửa sổ hẹp, hay ô tên có bề rộng tối thiểu theo từ dài nhất. Khoảng 3–5 dòng sản phẩm, một ca e2e.
```

```
ID: CLR7-K6
Mức · trục: Low · C (tài liệu đã duyệt mâu thuẫn nhau)
Vị trí: apps/desktop/src/routes/customers/CustomerPolicies.tsx:52, :59, :115; cùng cách viết ở PolicyDialogs.tsx:202, :412, :536
Tình trạng: CONFIRMED
Mô tả: golden `so-va-tien-te.md` §2 và ADR-0018 §4 xếp "hồ sơ" vào chỗ ghi số đầy đủ; app ghi dạng gọn ở các dòng HĐ của hồ sơ KH, như mockup `huy-hd.html:476` (vẽ bằng VNĐ). Với tiền có cent, dạng gọn làm mất số thật: HĐ nộp $12,345.67, phát hành $12,350.00 hiện "Submitted 01/09 · $12.35K", "Issued 03/09 · $12.35K", như thể bằng nhau. Không có chú thích nổi; muốn thấy số thật phải bấm Edit.
Tái hiện: `node usdrow.mjs`. Trên bộ mẫu USD: $12,480.50 hiện "$12.48K", $19,850.75 hiện "$19.85K", $3,725.25 hiện "$3.73K". Tên đọc cho trình đọc màn hình của nút Edit thì ghi đủ.
Cùng mẫu: `rg -n "formatAmountCompact" apps/desktop/src/routes/customers -g '!*.test.*'`. Thùng rác (trash-view.ts:131) và Sổ số · Policies cancelled (LedgerView.tsx:469) đã ghi số đầy đủ. e2e/english.spec.ts:736 đang giữ "$1.5K".
Chặn phát hành: không (Low, trục C); số lưu, chỉ số và Excel đều đúng.
Hướng sửa: Owner chọn: (a) hồ sơ ghi số đầy đủ theo golden, ít nhất với tiền có cent, khoảng 6 dòng sản phẩm; hay (b) sửa chữ "hồ sơ" của golden và ADR, 0 dòng code.
```

```
ID: CLR7-K7
Mức · trục: Low · C (cùng họ CLR7-H1, thêm phạm vi)
Vị trí: packages/ui/src/theme.css:1342 (chiều cao một tờ); trang 1 của Bản tin
Tình trạng: CONFIRMED (bản web, Edge, A4)
Mô tả: in Bản tin của một team ở kỳ Năm cũng ra 5 tờ trong khi chân trang ghi "/ 4". CLR7-H1 ghi góc nhìn team đúng số tờ; phép đo đó để khung rộng 1.440 px, còn ở bề rộng khi in, câu của trang 1 xuống thêm dòng.
Tái hiện: `node sheets.mjs`, số tờ của file PDF: Bình Minh 5, Hừng Đông 5, Sao Mai 4 (Việt, VNĐ); Horizon 5, North Star 4, Sunrise 4 (English, USD). `node sheets2.mjs`: trang 1 của Bình Minh cao 1.024 px ở khung 1.440, 1.051 px ở 794 trở xuống; một tờ chứa khoảng 1.032 px.
Cùng mẫu: `node print.mjs` với Toàn bộ, một team, một RM × Tháng, Năm, Tuần, Ngày, ở English USD, English VNĐ, Việt VNĐ (36 lần in): chỉ sai ở team · Năm (5 / 4) và RM · Năm (5 / 3), giống nhau ở cả ba. English không làm thừa tờ nào.
Chặn phát hành: không (Low, trục C)
Hướng sửa: sửa cùng H1; ca e2e nên đếm trang của PDF, không đo chiều cao ở khung màn hình.
```

Thấy nhưng không ghi thành phát hiện vì là Nit: menu góc nhìn ghi "10 RM" trong khi mọi chỗ khác ghi "10 RMs" (en.ts:35).

## 3. Kịch bản đã thử

| Kịch bản | Kết quả |
|---|---|
| Sáu màn, bốn mục Cài đặt, bảng kỳ, menu góc nhìn, Lưu ý, ô lệnh; English + VNĐ và English + USD, 1.440 và 1.100 px; góc nhìn Toàn bộ, team, RM (`crawl1.mjs`, 124 lần đọc) | K1; không tràn ngang, không lỗi console |
| Bản tin và Sổ số: 3 góc nhìn × Tháng, Năm, Tuần, Ngày, kỳ chưa tới, kỳ đã qua; năm bảng theo team và theo mốc; Xem bản in (`rep.mjs`, `rep2.mjs`) | K2 |
| Mọi hộp thoại và trạng thái lỗi của Lịch hẹn, KH, HĐ, KYC, AI (Mock, ChatGPT web), Team, nhân sự, Forecast, Thùng rác, backup, Nạp lại, Thiết lập lại (`dlg.mjs`, 195 lần đọc ở 1.100 px, thêm 1.440) | K3, K4 |
| Tìm chữ Việt sót: mọi chữ, mọi thuộc tính, mọi giá trị ô nhập trong DOM, cả phần ẩn, ở English + USD (`fullscan.mjs`); English + VNĐ sau khi trừ chữ của dữ liệu | Không còn, trừ bước chọn ngôn ngữ của thiết lập, viết hai thứ tiếng theo thiết kế |
| Số ít / số nhiều, đơn vị "tr", "tỷ", "₫", thứ kiểu "T2", số không nhóm hàng nghìn, "undefined", ô `{…}` sót: quét mọi màn trên | Không thấy, trừ Nit "10 RM" |
| Đọc cả 1.960 câu English theo khóa, đối chiếu bảng thuật ngữ | Không có câu trái nghĩa |
| File Excel ở USD, VNĐ, AUD, bảy sheet: tên sheet, tiêu đề, định dạng số, câu Tóm tắt | "($)", "(VNĐ)", "($ AUD)" đúng; K2 |
| Thiết lập ban đầu bằng English: USD, EUR, GBP, AUD, CAD, VNĐ; trắng, dữ liệu mẫu, file backup, file khác tiền tệ; bộ trắng qua mọi màn, rồi một team một RM (`setup.mjs`) | Đạt |
| Đổi ngôn ngữ: khi đang che tên, bấm hai thẻ liên tiếp, Back sau khi đổi, tab khác đổi lựa chọn, USD khi máy lưu Tiếng Việt, giá trị lạ trong bộ nhớ (`lang.mjs`) | Đạt |
| Bản giả của exe ở English: năm lỗi khởi động (trang "đĩa đầy" lúc khởi động không dựng tới được), bốn lỗi lưu và hộp đóng app, Dữ liệu, Thiết lập lại, AI với năm lỗi của OpenCode (`pw\exe.spec.ts`, 12 ca) | Không chữ Việt sót, không tràn ở 1.100 × 700 |
| Số tiền dài nhất: phí nhân lên rồi nhập lại (`big.mjs`, `fctable.mjs`) | K5 |
| Che tên ở English + USD, 17 chỗ gồm ô lệnh, hộp kết quả, Forecast, Sổ số (`mask.mjs`) | Không lộ tên |
| In ra PDF 36 lần (`print.mjs`, `sheets.mjs`) | K7 |

## 4. Không làm, không đọc kỹ

- Chủ đề K không có danh sách file. Code chỉ đọc ở chỗ có phát hiện và phần đổi ngôn ngữ (`language.ts`, `SettingsLanguage.tsx`, `settings-language-view.ts`).
- Đổi ngôn ngữ khi AI, xuất Excel, sao lưu đang chạy: không chạy lại; `e2e/settings-language.spec.ts` và chuỗi của gói C, E đã có.
- Chưa thử trên exe thật, WebView2, WebKit, macOS (font rộng hơn, nên K1, K3, K4, K5 có thể nặng hơn ở đó), và chưa mở file bằng Excel thật.
- Chất lượng câu AI tiếng Anh của model thật: không gọi. Bộ lọc tiếng Anh: thuộc gói C và mục ACCEPTED của sổ.
- CAD chỉ đi bộ trắng, SGD chỉ xem ở thẻ chọn tiền tệ; hai tiền tệ này dùng cùng cách viết với AUD.

## 5. Trục đã xét mà không thấy gì

- **D:** đổi ngôn ngữ, nhập backup cùng và khác tiền tệ, Nạp lại, Dọn sạch ở English: không thấy mất hay sai dữ liệu.
- **S:** che tên không lộ; không thấy đường mới nào ở English.
- **G:** chỉ chạy Mock và câu trả lời hỏng của ChatGPT web; bị loại đúng.
- **E:** bộ trắng, một RM, kỳ chưa tới, số vượt trần, cách gõ sai của tiền: đúng ở phần chữ và số.
- **P:** không đo.
- **A:** tên truy cập, tiêu đề, chỗ gợi ý đều English; không chạy trình đọc màn hình thật.
- **T:** không thử đột biến ở chủ đề này.

## 6. Bảng đếm

| Mức | D | S | G | C | E | P | A | T |
|---|---|---|---|---|---|---|---|---|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 |

## 7. Cuối phiên

- `git status --short`: rỗng. HEAD `2bcf2737da5f91cfd0ceafbce3a4c6430ab7e6e6`. Không sửa file nào trong repo; `apps/desktop/dist` (git bỏ qua) là bản build của phiên này.
- Máy chủ cổng 4273 do phiên này mở đã tắt.
- Một lần gõ nhầm `python3 --version` (stub, chạy nền), không tạo hay sửa gì.
- Xong 22:11 26/12/2026.
