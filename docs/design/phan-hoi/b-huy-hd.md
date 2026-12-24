# Phần B — HĐ hủy, tỷ lệ hủy; mockup đợt f

> Trích nguyên văn từ spec đợt phản hồi dùng thử (T-684 #2075): §4 và gạch "đợt f" của §8 (hộp hủy HĐ; cả phần thiết lập ban đầu, ngôn ngữ, tiền tệ của phần G). Số mục là của spec chung; mục khác ở file nào: bảng tra ở `docs/design/phase-6-phan-hoi-dung-thu.md`.

## 4. Phần B — HĐ hủy, tỷ lệ hủy (nội dung Owner duyệt 10/11/2026)

### 4.1 Kỳ của một HĐ hủy

HĐ hủy tính vào kỳ chứa **ngày hủy** (Owner chọn "Ngày hủy" giữa hai cách). Ví dụ HĐ phát hành 03/11 (tuần 1), hủy 12/11 (tuần 2), FYP 200 tr: tuần 1 phát hành 1, doanh số +200 tr; tuần 2 hủy 1, doanh số −200 tr; tháng 11 phát hành 1, hủy 1, doanh số 0, tỷ lệ hủy 100%.

- Số của kỳ đã qua không đổi khi có HĐ hủy về sau; mỗi việc tính vào ngày nó xảy ra, như mọi chỉ số khác (ADR-0007).
- Hệ quả đã biết: kỳ ngắn có thể ra tỷ lệ hủy trên 100% hoặc doanh số âm.
- Cách bị bỏ: trừ vào kỳ của ngày phát hành (tỷ lệ luôn ≤ 100%, nhưng số của kỳ đã qua tự đổi về sau).

### 4.2 Trạng thái HĐ

- Đã nộp → Đã phát hành → **Đã hủy**. Chỉ HĐ đã phát hành mới hủy được.
- Ngày hủy không trước ngày phát hành; luật ngày khác như ngày phát hành. FYP hủy bằng FYP phát hành của HĐ, không nhập riêng.
- Bỏ hủy, sửa ngày hủy: trong hộp Sửa của HĐ. Xóa HĐ (xóa mềm) giữ như cũ.
  - Bỏ hủy = xóa ngày hủy: HĐ trở lại Đã phát hành, app không giữ dấu vết lần hủy. Đây là đề xuất của Claude, Owner duyệt cùng G2 ngày 13/11/2026. Các luật khác của mô hình dữ liệu: golden `docs/golden/chi-so.md` mục 4.4.
- Hủy không đổi nhóm KH. KH mà mọi HĐ đều đã hủy thì không còn nhãn "Đã có HĐ"; số HĐ trên thẻ KH không đếm HĐ hủy.

### 4.3 Chỉ số (G2)

Tên do Owner chốt: "Tổng số HĐ" (total policies), "Doanh số" (Total FYP).

| Chỉ số | Định nghĩa |
|---|---|
| HĐ phát hành | Giữ nguyên: HĐ có ngày phát hành trong kỳ, kể cả HĐ bị hủy sau đó |
| **HĐ hủy** (mới) | HĐ có ngày hủy trong kỳ |
| **Tổng số HĐ** (mới) | HĐ phát hành − HĐ hủy; có thể âm |
| **FYP phát hành** (mới, tách ra) | Σ FYP phát hành của HĐ phát hành trong kỳ (Total issued FYP; trước đây chính là Doanh số) |
| **FYP hủy** (mới) | Σ FYP phát hành của HĐ hủy trong kỳ (Total cancelled FYP) |
| **Doanh số** (đổi nghĩa) | FYP phát hành − FYP hủy (Total FYP); có thể âm |
| **Tỷ lệ hủy** (mới) | HĐ hủy ÷ HĐ phát hành; kỳ không có HĐ phát hành → "—"; có thể vượt 100%, như Tỷ lệ chốt (golden G11, 150%). Dòng Tổng = Σ hủy ÷ Σ phát hành, không lấy trung bình |
| Tỷ lệ chốt, HĐ nộp, Case size | Giữ nguyên. Tỷ lệ chốt vẫn = HĐ phát hành ÷ RF, chưa trừ hủy: nó đo hiệu quả chốt, Tỷ lệ hủy đo chất lượng |

Cách viết: **"Tỷ lệ hủy"** và **"Tỷ lệ chốt"**, một cách viết cho cả hai chỉ số. Owner chọn ngày 13/11/2026 (câu Q4 của PR #1236, T-421): "Tỷ". Việc đổi chữ "Tỉ lệ chốt" đang có trong app và tài liệu: §4.6.

### 4.4 Hiện ở đâu

- **Hồ sơ KH → Hợp đồng:** nút "Hủy HĐ" trên HĐ đã phát hành; hộp hủy hỏi ngày hủy và báo trước ảnh hưởng chỉ số (vd. "Doanh số tháng 11 của RM X giảm 200 tr"); HĐ hủy có nhãn "Đã hủy {ngày}". Hình và chi tiết: `docs/design/mockups/huy-hd.html`, Owner duyệt G3 ngày 13/11/2026 (§8, gạch "G3 đợt f").
- **Tổng quan:** ô KPI cho số hủy và Tỷ lệ hủy; ô Doanh số ghi FYP phát hành − FYP hủy; so với kỳ trước đảo màu cho chỉ số hủy (tăng là đỏ). Bộ ô cụ thể chốt ở mockup.
- **Báo cáo, Excel (bản hiện tại, trước E):** thêm cột HĐ hủy, Tổng số HĐ, FYP phát hành, FYP hủy, Tỷ lệ hủy; Doanh số thành số thuần. E trình bày lại toàn bộ.
- **Dữ liệu giả lập:** khoảng 5% HĐ phát hành bị hủy trong vòng 21 ngày.

### 4.5 Dữ liệu, golden, mockup

- Cột ngày hủy của `policies` + migration (sau hai migration của A); lệnh hủy / bỏ hủy; luật kiểm khi nhập backup (ngày hủy chỉ có khi đã phát hành, không trước ngày phát hành).
- Golden mới trong `docs/golden/chi-so.md`, Owner duyệt G2 trước khi code: tuần có 4 HĐ phát hành, 2 HĐ hủy → 50% (ví dụ của Owner); phát hành tuần 1, hủy tuần 2 (§4.1); tuần có 1 HĐ phát hành, 2 HĐ hủy → 200%; HĐ hủy rồi bỏ hủy; dòng Tổng của một team.
  - **Golden B** (T-421, #1234; Owner duyệt G2 ngày 13/11/2026, PR #1236: "Duyệt G2 cả ba"): `docs/golden/chi-so.md` mục 4, kịch bản riêng ở năm 2028, dòng G23–G41. Năm ca trên: G27 (4 / 2 → 50%); G23, G24, G25 (§4.1); G28 (1 / 2 → 200%); G36 → G37 (bỏ hủy); G30, G31 (dòng Tổng của team, kiểm cộng ở mục 4.3). Thêm: kỳ có hủy, 0 phát hành (G24, G35); FYP phát hành sửa tay (G28); hủy khác tháng phát hành (G34, G35); hủy rồi xóa mềm (G38); hủy đúng ngày phát hành (G39); Tỷ lệ chốt không trừ hủy (G29, G30, G33). G01–G22 giữ số; cột mới của chúng theo một luật (mục 4.2).
  - Mô hình dữ liệu HĐ hủy: golden mục 4.4 và phụ lục "HĐ hủy" của ADR-0007.
- Mockup G3: ô chỉ số ở `tong-quan.html` (đợt c, Owner duyệt 13/11/2026); nút "Hủy HĐ", hộp hủy, nhãn "Đã hủy {ngày}", hộp Sửa của HĐ đã hủy và số HĐ trên thẻ KH ở `huy-hd.html` (đợt f, T-425 #1250, Owner duyệt G3 13/11/2026; §8 gạch "G3 đợt f"). `policy-forms.html` (8a–8d, đã duyệt) giữ nguyên.
- Cập nhật `docs/design/state-machines.md` (máy trạng thái HĐ).

### 4.6 Bảng Issue

B1 dữ liệu và chỉ số (cột, migration, lệnh, luật backup, hàm chỉ số, golden, dữ liệu giả lập) · B2 hồ sơ KH (nút, hộp hủy, nhãn) · B3 Tổng quan, Báo cáo, Excel. Cả ba sau A4 (không đụng file đang đổi tên). Test bắt buộc của B1: G23–G41 và cột mới của G01–G22 (golden B, Owner duyệt G2 ngày 13/11/2026); fixture viết theo "Ghi chú cho B1" ở golden mục 4.4.

Đổi chữ "Tỉ lệ chốt" thành "Tỷ lệ chốt" (Owner chọn "Tỷ" ngày 13/11/2026, §4.3):

- **B3:** chuỗi `overview.kpi.closeRate` (`apps/desktop/src/i18n/vi.ts:987`; Tổng quan, Báo cáo, Excel lấy chữ từ đây), hai test đang so chữ (`e2e/overview.spec.ts:36`, `apps/desktop/src/routes/reports/report-workbook.test.ts:122`) và chú thích code.
- **A5**, cùng script đổi chữ của tài liệu: mockup, golden (cả chữ "Tỉ lệ > 100%" ở ô G11, G20 của `chi-so.md`), bảng thuật ngữ §11.6. `CONTEXT.md` và golden B đã viết "Tỷ" từ T-421. Tài liệu lịch sử (§3.4) và lời Owner nguyên văn giữ nguyên.
- **A6:** chữ prompt đổi theo (Owner 15/11/2026): hai prompt analysis, discovery viết "tỷ lệ chốt" ở luật cấm số phần trăm (`analysis@7`, `discovery@7`, G5 §16.2); danh sách chặn V3 giữ cả hai cách viết.

## §8 (trích) — đợt f

   - **Mockup đợt f (T-425 #1250, Owner duyệt G3 ngày 13/11/2026, xem gạch "G3 đợt f" dưới đây):** hai file, ghép từ bảng thành phần của đợt a và các thành phần của đợt b–e; thành phần mới thêm ở `ui2.css` mục 18 (dòng HĐ, khối "Ảnh hưởng chỉ số", viên gợi ý dưới ô tiền, dòng hướng dẫn EUR, thiết lập ban đầu, thẻ chọn), không đổi phần đã duyệt, không thêm token. Mỗi file một cửa sổ bấm được trên macOS và Windows 11.
     - **`docs/design/mockups/huy-hd.html` (phần B; ý 28; §4.2, §4.4):** hồ sơ KH → khối Hợp đồng giữ cách bày đang có trong app (mỗi HĐ một dòng), thêm nút "Hủy HĐ" trên HĐ Đã phát hành và nhãn "Đã hủy {ngày}". Hộp hủy: một ô Ngày hủy có dòng đọc lại (không trước ngày phát hành, không sau hôm nay), ô khóa FYP hủy, khối báo trước theo khuôn "Ảnh hưởng chỉ số" của hộp 8d ("Doanh số tháng 11/2026 của RM … giảm 60 tr", "tháng 11/2026: +1 HĐ hủy"), không bắt gõ chữ xác nhận. Hộp Sửa của HĐ đã hủy: thêm hàng Ngày hủy và nút "Bỏ hủy"; sửa ngày hủy sang tháng khác thì mỗi tháng một câu; ba luật của golden mục 4.4 điểm 5. Thẻ KH và mọi chỗ ghi số HĐ của KH không đếm HĐ hủy. Số khớp bảng ngày của đợt c, e: RM Hoàng Văn Tùng tháng 11 MTD 220 tr (270 tr phát hành − 50 tr hủy), sau khi hủy thêm HĐ 60 tr còn 160 tr; Toàn bộ 1.38 tỷ → 1.32 tỷ, Tỷ lệ hủy 3% → 6.1%. Chín điểm Owner quyết ở mục `#ask`; bốn điểm có hình hai phương án (báo trước nói gì, tên hai nút, dòng của HĐ đã hủy, cách bỏ hủy).
     - **`docs/design/mockups/ngon-ngu-tien-te.html` (phần G; §11.5):** thiết lập ban đầu ba bước (ngôn ngữ → tiền tệ → nguồn dữ liệu; Tiếng Việt chỉ có VNĐ; file backup khác tiền tệ bị từ chối; bản của "Thiết lập lại từ đầu"); Cài đặt có mục thứ tư "Ngôn ngữ / Language", Tiền tệ chỉ xem và nút "Thiết lập lại từ đầu" kèm hộp xác nhận gõ chữ; ô nhập tiền có chữ mẫu, tên tiền tệ cuối ô, viên gợi ý bấm để điền và bảng câu lỗi; câu hướng dẫn cách nhập của ô tiền EUR; hai màn tiếng Anh (VNĐ, USD) và danh sách chỗ rộng dùng tên tháng; đổi số của đợt a (`components.html`, `app-shell.html`: chỉ đổi cách viết). Ô gõ thử trong mockup đọc đúng mọi dòng I01–I40, X01–X34, M01–M07 của golden `so-va-tien-te.md`, và các số trên màn đúng các dòng F, C, D, N (kiểm bằng script đọc thẳng file golden). Mười bốn điểm Owner quyết ở mục `#ask`; ba điểm có hình hai phương án (bố cục thiết lập ban đầu, chỗ đặt Tiền tệ và nút Thiết lập lại, vị trí và lúc hiện của câu EUR).
     - Chưa kiểm trên Safari. Mục sổ ghi chú mang nhãn [đợt f] (chữ "Lúc này" ở `app-shell.html`) sửa trong PR của đợt này.
   - **G3 đợt f: Owner trả lời từng điểm `#ask` của hai mockup, 13/11/2026** (chat ở Home PC, PR #1251; Claude hỏi từng điểm bằng hộp câu hỏi, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn, hộp câu hỏi đánh dấu phương án đề xuất bằng chữ "(Recommended)" sau nhãn). Ở cả 23 điểm Owner chọn phương án đề xuất.

     Hộp hủy HĐ (`huy-hd.html#ask`), chín điểm:
     1. Hộp hủy (một ô Ngày hủy có dòng đọc lại; ô khóa FYP hủy; khối báo trước; không bắt gõ chữ xác nhận vì bỏ hủy được; lưu xong có thông báo nổi nhắc chỗ bỏ hủy): "Duyệt". Phương án bỏ: bỏ ô FYP hủy.
     2. Ngày hủy mở sẵn: "A · Hôm nay" (sửa được). Phương án bỏ: để trống, bắt buộc gõ.
     3. Báo trước ảnh hưởng chỉ số: "A · Hai câu như 8d" (một câu cho tiền theo khuôn "{chỉ số} tháng {tháng} của RM {RM} giảm {số tiền}", một câu cho số HĐ "tháng {tháng}: +1 HĐ hủy", và một dòng nhỏ nói điều không đổi). Phương án bỏ: bảng trước → sau cho RM, team, Toàn bộ.
     4. Tên hai nút của hộp hủy: "A · Đóng + Hủy HĐ" (nút phụ "Đóng", nút chính "Hủy HĐ" màu đỏ; tiếng Anh "Close" và "Cancel policy"). Phương án bỏ: "Không hủy" và "Hủy HĐ".
     5. Dòng của HĐ đã hủy trong hồ sơ KH: "A · Nhãn đỏ, dòng lùi" (nhãn "Đã hủy {ngày}" màu đỏ, chữ của dòng nhạt đi một bậc, FYP phát hành gạch ngang; dòng chỉ còn nút Sửa; đầu khối ghi "1 HĐ · 1 đã hủy"). Phương án bỏ: nhãn xám, dòng như thường.
     6. Bỏ hủy: "A · Nút cạnh ô ngày" (nút "Bỏ hủy" cạnh ô Ngày hủy của hộp Sửa; bấm thì ô trống đi và khối báo trước hiện số tăng lại, đổi ý thì "Hoàn lại"; chỉ ghi khi bấm Lưu). Phương án bỏ: nút "Bỏ hủy…" ở chân hộp, làm ngay sau một hộp hỏi lại.
     7. Hộp Sửa của HĐ đã hủy (thêm hàng Ngày hủy sửa được; sửa ngày hủy sang tháng khác thì mỗi tháng một câu và một dòng số HĐ; ba luật của golden mục 4.4 điểm 5): "Duyệt". Phương án bỏ: ô Ngày hủy chỉ để xem.
     8. Thẻ KH và số HĐ (không đếm HĐ hủy; KH mà mọi HĐ đều đã hủy không có nhãn và không khớp ô lọc "Đã có HĐ"): "Duyệt". Phương án bỏ: nhãn xám "HĐ đã hủy" cho KH đó.
     9. Trạng thái trống và lỗi (ba lỗi của ô ngày; lỗi ghi ở lại trong hộp; KH chưa có HĐ; KH mà mọi HĐ đều đã hủy ghi "0 HĐ · 1 đã hủy"): "Duyệt".

     Phần G (`ngon-ngu-tien-te.html#ask`), mười bốn điểm:
     1. Bố cục thiết lập ban đầu: "A · Mỗi bước một màn" (ba bước, có số bước và nút Quay lại). Phương án bỏ: một trang, ba khối.
     2. Bước ngôn ngữ chọn sẵn: "A · Theo máy" (máy tiếng Việt thì Tiếng Việt, còn lại English; tiêu đề và hai thẻ viết bằng cả hai ngôn ngữ). Phương án bỏ: không chọn sẵn.
     3. Bước tiền tệ (bảy thẻ, mỗi thẻ ghi cách viết số tiền; với Tiếng Việt sáu thẻ kia mờ kèm lý do; câu "chọn một lần" dưới tiêu đề; không có hộp hỏi lại): "Duyệt". Phương án bỏ: thêm hộp hỏi lại.
     4. Bước dữ liệu chọn sẵn: "A · Dữ liệu mẫu". Phương án bỏ: chọn sẵn "Trắng".
     5. File backup khác tiền tệ (thông báo nêu hai tiền tệ; nút "Chọn file khác" và "Quay lại bước Tiền tệ") và thiết lập lại (dải nhắc dữ liệu đang dùng còn nguyên; nút "Quay về dữ liệu đang dùng"): "Duyệt". Phương án bỏ: thiết lập lại không có nút quay về.
     6. Mục "Ngôn ngữ / Language" của Cài đặt (mục thứ tư, đứng đầu danh sách, icon quả địa cầu ô màu; hai thẻ): "Duyệt: bấm là đổi" (bấm một thẻ là đổi ngay và tải lại giao diện, không có nút Lưu). Phương án bỏ: nút "Áp dụng" riêng.
     7. Chỗ của Tiền tệ chỉ xem và nút "Thiết lập lại từ đầu": "A · Trong Dữ liệu" (Tiền tệ cạnh "File dữ liệu"; nút trong vùng viền đỏ cùng "Nạp lại dữ liệu giả lập"; mục Ngôn ngữ chỉ có một dòng nhắc tiền tệ). Phương án bỏ: mục "Ngôn ngữ & tiền tệ".
     8. Hộp xác nhận thiết lập lại (gõ "THIẾT LẬP LẠI", tiếng Anh "START OVER"; bốn điều của Q13) và hộp "Không nhập được file" có thêm ca khác tiền tệ kèm nút mở thiết lập lại: "Duyệt". Phương án bỏ: hộp xác nhận không bắt gõ chữ.
     9. Ô nhập tiền (chữ mẫu theo ngôn ngữ và tiền tệ; tên tiền tệ cuối ô; dòng đọc; câu lỗi kèm gợi ý): "Duyệt: viên bấm được" (gợi ý là viên có viền champagne, ghi cả số tiền nó ứng với; bấm thì mới điền). Phương án bỏ: dòng chữ gạch chân.
     10. Câu lỗi của ô tiền (bảng ở mục `#money` của mockup; tiếng Việt và bản dịch đề xuất): "Duyệt".
     11. Câu hướng dẫn của ô tiền EUR: "A · Luôn hiện dưới ô" (câu `"," separates thousands, "." is the decimal point: 1,500.00` dưới mọi ô tiền khi tiền tệ là EUR; gõ kiểu "1.500" thì dòng đọc ghi "€1.50" và thêm gợi ý "1,500"; bước tiền tệ nói một lần khi chọn EUR). Phương án bỏ: chỉ hiện khi ô đang được gõ.
     12. Màn tiếng Anh và danh sách chỗ rộng dùng tên tháng (dòng dưới tên màn, đầu bảng "Lưu ý", dòng đọc dưới ô ngày; viên kỳ dùng dạng hẹp; ô ngày và bảng giữ dd/mm/yyyy): "Duyệt". Phương án bỏ: English chỉ viết ngày bằng số.
     13. Đổi số của đợt a: "Duyệt: chỉ cách viết" (giữ giá trị của hình minh họa). Phương án bỏ: đổi cả giá trị cho bằng số của đợt c.
     14. Trạng thái trống và lỗi (file không phải backup của app; không ghi được khi bấm Bắt đầu; chưa đổi được ngôn ngữ; Tổng quan khi dữ liệu trắng): "Duyệt".

     Đợt f vậy là qua G3: `huy-hd.html` là hợp đồng giao diện của Issue code B2, `ngon-ngu-tien-te.html` của G-03 (ô nhập tiền), G-07 (chỗ rộng dùng tên tháng), G-08 (thiết lập ban đầu, câu EUR), G-09 (Cài đặt); phụ lục đợt f của ADR-0018 và gạch "Giao diện" của phụ lục HĐ hủy ở ADR-0007 có hiệu lực. Chưa kiểm trên Safari / máy Mac thật; vẫn chưa ra Issue code. Còn lại: g hệ chuyển động.
