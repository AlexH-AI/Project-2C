# 7. Báo cáo

[← Mục lục](README.md)

Màn Báo cáo có hai mặt, đổi bằng công tắc **Bản tin** / **Sổ số** đầu màn. Mở màn là thấy **Bản tin**: các trang có đầu thư để đọc và gửi. **Sổ số** để tra chi tiết: bốn số của góc nhìn trên cùng, rồi năm bảng (**Kết quả**, **Chuyển đổi**, **Lịch hẹn**, **Khách hàng**, **HĐ hủy**) xếp theo team (bấm team để mở các RM) hoặc theo từng mốc thời gian. Đổi kỳ hay góc nhìn thì màn giữ mặt đang xem. Nút **Xuất Excel** ở cả hai mặt.

![Báo cáo, mặt Bản tin, kỳ Tháng 09/2026, góc nhìn Toàn bộ](img/07-bao-cao.png)

## Chọn kỳ và góc nhìn

Viên **kỳ** và viên **góc nhìn** trên thanh công cụ dùng như ở Tổng quan (xem [2. Tổng quan](02-tong-quan.md#chọn-kỳ-và-góc-nhìn)): lùi / tiến kỳ bằng ‹ ›, bấm tên kỳ để mở bảng **Chọn kỳ** (chọn loại kỳ, rồi bấm một tháng, tuần, ngày hay năm trong bảng; **Hôm nay** về kỳ chứa hôm nay), bấm viên góc nhìn để chọn góc nhìn. Chọn xong là bảng đổi ngay. Dòng dưới tên màn cho biết bảng đang tính cho kỳ và góc nhìn nào.

Khác Tổng quan: ở Báo cáo, menu góc nhìn chọn được một team (**Cả team**), và bảng chỉ tính team đó.

Bấm một ô chỉ số hoặc câu Điểm nhấn ở [Tổng quan](02-tong-quan.md) là mở Báo cáo ở đúng chỗ tương ứng, cùng kỳ và góc nhìn: ô **Tổng số HĐ**, **Tỷ lệ hủy** tới Sổ số → **Kết quả** (cột đó được tô); ô **Tỷ lệ chốt**, **Chuyển RF**, **HĐ nộp**, **Case size** tới Sổ số → **Chuyển đổi** (cột đó được tô); câu **Tỷ lệ hủy** tới danh sách **HĐ hủy**; câu **team dẫn đầu / thứ hạng** tới **Kết quả** theo team với cột **Doanh số** được tô (từ góc nhìn một team thì chuyển góc nhìn dùng chung sang **Toàn bộ**); câu **mục tiêu tháng** của kỳ Tháng đã qua tới **Bản tin** của tháng đó, cuộn tới dòng **KPI tháng** ở trang 1. Mở Báo cáo từ sidebar luôn về **Bản tin** của tháng hiện tại và không tô cột.

## Bản tin

Trang 1 của Bản tin viết từ số của kỳ, theo khuôn cố định (không gọi AI):

- **Đầu thư:** logo, "Báo cáo kết quả kinh doanh", kỳ, các ngày được tính (kỳ đang chạy ghi "(MTD)" hay "(tới hôm nay)"), góc nhìn và giờ lập (lúc mở Bản tin).
- **Câu tóm tắt:** Doanh số và mức đổi so với kỳ trước, ví dụ "Doanh số 1.38 tỷ, tăng 50 tr so với 01/10 – 10/10.". Doanh số âm thì câu đỏ. Kỳ chưa có HĐ nào: "Kỳ này chưa có hợp đồng phát hành.".
- **Đoạn dẫn:** tối đa bốn câu ngắn: số HĐ sau khi trừ HĐ hủy, team dẫn đầu (góc nhìn một team: thứ hạng của team), Tỷ lệ hủy, Tỷ lệ chốt.
- **Bốn số:** Doanh số, Tổng số HĐ, Tỷ lệ chốt, Tỷ lệ hủy, mỗi số kèm phép tính và mức đổi so với kỳ trước.
  - Mức đổi ghi ▲ ▼ =, xanh là tốt hơn, đỏ là kém hơn; Tỷ lệ hủy tăng là kém hơn.
  - Dòng dưới bốn số ghi khoảng đem so: kỳ đang chạy so với cùng số ngày của kỳ trước, kỳ đã xong so với cả kỳ liền trước.
  - Kỳ Tùy chọn, hay kỳ trước chưa có dữ liệu, thì ghi "không so".
- **KPI tháng:** ở kỳ Tháng, góc nhìn Toàn bộ (khi mọi team đã đặt KPI tháng) hay một team.
  - Dòng này ghi phần đã đạt kèm một thanh.
  - Tháng đang chạy ghi "còn …", tháng đã qua ghi "thiếu …"; đã tới KPI thì "vượt …" hay "đúng KPI".
  - Không ghi số dự kiến.

Kỳ chưa bắt đầu thì trang chỉ có đầu thư và một câu cho biết kỳ bắt đầu ngày nào.

Dưới bốn số:

- **Doanh số theo team:** mỗi team một thanh, phần giữ màu vàng và phần HĐ hủy đã trừ gạch chéo đỏ. Góc nhìn một team: theo RM (tối đa sáu RM có HĐ, nhiều Doanh số trước); góc nhìn một RM: theo từng mốc của kỳ.
- **Nhận xét:** đúng các câu Điểm nhấn của [Tổng quan](02-tong-quan.md) cùng kỳ và góc nhìn, tối đa bốn câu; trên trang không bấm được.
- **Kết quả theo team:** HĐ phát hành, HĐ hủy, Tổng số HĐ, Doanh số, hai tỷ lệ, kỳ Tháng thêm KPI tháng · đạt; góc nhìn một team hay RM: theo mốc.

Trang 2 ghi kết quả từng RM, xếp dưới team của mình, rồi 5 HĐ hủy gần nhất trong kỳ; đủ danh sách ở Sổ số và file Excel. Khi bật che tên, tên KH ở danh sách HĐ hủy thành chữ cái đầu.

Trang 3 (**Hoạt động**) gồm ba bảng (Toàn bộ: theo team; một team: theo RM; một RM: theo từng mốc của kỳ, gộp ngay dưới danh sách HĐ hủy ở trang 2):

- **Lịch hẹn trong kỳ:** bốn nhóm lịch hẹn (Đã gặp, Dời – hủy – không đến, Chưa ghi kết quả, Dự kiến) và Tổng lịch.
- **Từ buổi gặp tới hợp đồng:** Đã gặp, Chuyển RF, HĐ nộp, Case size, HĐ phát hành, Tỷ lệ chốt.
- **Khách hàng theo nhóm:** ảnh chụp cuối kỳ (kỳ đang chạy: cuối ngày hôm nay) với N4, N3, N2, N1, KH đang mở, Tạm hoãn, Mất cơ hội.

Trang 4 (**Xu hướng và định nghĩa**; là trang 3 ở góc nhìn một RM):

- **Xu hướng:** tối đa sáu kỳ gần nhất cùng loại (kỳ Tuần, Tháng, Năm, khi dữ liệu có ít nhất hai kỳ): sáu cột Doanh số (cột đậm là kỳ đang xem, kỳ đang chạy ghi "tới hôm nay") và bảng sáu dòng (kỳ Tháng và góc nhìn không phải RM có thêm cột **KPI tháng · đạt**). Kỳ Ngày và kỳ Tùy chọn không có phần Xu hướng, trang cuối chỉ còn định nghĩa.
- **Định nghĩa chỉ số:** giải thích ngắn tám chỉ số chính (Tổng số HĐ, Doanh số, Tỷ lệ hủy, Tỷ lệ chốt, Chuyển RF, Case size, KPI tháng, Kỳ so sánh) để người nhận không phải hỏi lại.

Bản tin gồm bốn trang với góc nhìn Toàn bộ hoặc một team, ba trang với góc nhìn một RM (trang 2 gộp HĐ hủy và hoạt động), và một trang khi kỳ chưa bắt đầu. Mỗi trang có chân trang "Trang n / N".

### Xem bản in và In…

Ở mặt **Bản tin**, bên phải thanh công tắc có hai nút:

- **Xem bản in:** bật để xem ngay các trang Bản tin trên nền giấy sáng (nền trắng, chữ navy, vạch và nhấn champagne đậm, phần hủy và số âm đỏ giấy) mà không mở cửa sổ mới; bấm lại để quay về giao diện tối.
- **In…:** mở hộp in của hệ điều hành (Windows 11 hoặc macOS). Từ hộp in chọn máy in hoặc `Lưu thành PDF` (macOS: `PDF` → `Save as PDF…`).

Bản in luôn dùng bảng màu giấy sáng kể cả khi **Xem bản in** đang tắt, khổ A4 dọc, lề 12 mm, chỉ in các trang Bản tin (không in thanh bên, thanh công cụ hay các nút điều khiển), mỗi trang một tờ và tự lặp dòng tiêu đề nếu bảng dài sang tờ tiếp theo. Khi đang [che tên KH](01-bat-dau.md#che-tên-kh-khi-chiếu-màn-hình), tên KH ở danh sách HĐ hủy trên màn tối thành chữ cái đầu; khi bật **Xem bản in** và khi in / lưu PDF, tên KH luôn ghi đầy đủ.

## Sổ số

![Sổ số, bảng Kết quả theo team](img/07-bao-cao-so-so.png)

Bấm **Sổ số** ở công tắc đầu màn. Trên cùng là **bốn số** của góc nhìn đang chọn (**Doanh số**, **Tổng số HĐ**, **Tỷ lệ chốt**, **Tỷ lệ hủy**) kèm phép tính và mức đổi so với kỳ trước (như Bản tin); kỳ chưa bắt đầu thì thay bằng thông báo và nút **Về kỳ đang chạy**. Bên dưới là **năm bảng** chọn bằng thanh viên; các bảng không có cột so sánh kỳ trước:

| Bảng | Cột | Ghi chú |
|---|---|---|
| **Kết quả** | HĐ phát hành · HĐ hủy · Tổng số HĐ · FYP phát hành · FYP hủy · Doanh số · Tỷ lệ hủy · Tỷ lệ chốt (kỳ Tháng thêm **KPI tháng · đạt** ở dòng team và dòng Tổng) | Doanh số = FYP phát hành − FYP hủy; số âm màu đỏ, có dấu "-" đứng đầu. Kỳ chưa bắt đầu ghi "—" |
| **Chuyển đổi** | Đã gặp · Chuyển RF · HĐ nộp · Case size · HĐ phát hành · Tỷ lệ chốt | Mỗi cột đếm việc xảy ra trong kỳ; Case size là tổng FYP nộp |
| **Lịch hẹn** | Đã gặp · Dời – hủy – không đến · Chưa ghi kết quả · Dự kiến · Tổng lịch | Bốn nhóm như ô Lịch hẹn của [Tổng quan](02-tong-quan.md#ô-lịch-hẹn); kỳ / mốc sau hôm nay vẫn đếm lịch Dự kiến và lịch đã dời hay hủy trước ngày hẹn |
| **Khách hàng** | N4 · N3 · N2 · N1 · KH đang mở · Tạm hoãn · Mất cơ hội | Ảnh chụp cuối kỳ (kỳ đang chạy: cuối ngày hôm nay); KH đang mở = N4 + N3 + N2 + N1 |
| **HĐ hủy** | Ngày hủy · Khách hàng · RM · Team · Ngày phát hành · FYP hủy | Danh sách mọi HĐ có ngày hủy trong kỳ, mới nhất trước; bấm tên KH mở hồ sơ KH; dòng Tổng ghi số HĐ và tổng FYP hủy. Kỳ không có HĐ hủy hiện khuôn trống trong bảng |

Dòng **Tổng** kẻ trên, cộng các dòng; hai tỷ lệ của dòng Tổng tính từ tổng, không lấy trung bình: Tỷ lệ chốt = tổng HĐ phát hành ÷ tổng RF, Tỷ lệ hủy = tổng HĐ hủy ÷ tổng HĐ phát hành. Ô 0 và "—" viết nhạt (riêng tỷ lệ `0%` giữ màu chữ thường).

### Theo team và Theo mốc

Với bốn bảng số, công tắc **Dòng** ở góc phải chọn **Theo team** hoặc **Theo mốc**:

- **Theo team** (mặc định): ở góc nhìn **Toàn bộ**, mỗi team một dòng theo tên — bấm vào một team để mở các RM của team ngay bên dưới, bấm lại để thu gọn. Ở góc nhìn một team, bảng liệt kê thẳng các RM của team.
- **Theo mốc**: mỗi mốc thời gian của kỳ một dòng, cho góc nhìn đang xem. Góc nhìn một RM chỉ có cách xếp này.

![Bảng Kết quả theo mốc của kỳ Tháng 09/2026](img/07-bao-cao-theo-moc.png)

| Loại kỳ | Mỗi mốc là |
|---|---|
| Ngày | Chính ngày đó (một dòng) |
| Tuần | Một ngày |
| Tháng | Một tuần Thứ Hai → Chủ Nhật, cắt ở đầu và cuối tháng (ví dụ "01–06/09 (T3–CN)") |
| Năm | Một tháng |
| Tùy chọn | Một ngày (kỳ tới 31 ngày) hoặc một tháng (kỳ dài hơn) |

Mốc có hôm nay được đánh dấu và ghi "tới …" (ví dụ "14–20/09 (tới 15/09)"): kết quả của mốc đó tính tới hôm nay. Mốc sau hôm nay chỉ có ba cột của bảng Lịch hẹn: Dời – hủy – không đến, Dự kiến và Tổng lịch; các cột còn lại hiện "—".

## Xuất Excel

1. Chọn kỳ và góc nhìn: file xuất đúng kỳ và góc nhìn đang xem.
2. Bấm **Xuất Excel** (bên phải thanh công cụ). Nút ghi "Đang xuất…" trong lúc tạo file.

File `.xlsx` có tới bảy sheet: **Tóm tắt**, **Team – RM**, **Theo mốc**, **HĐ hủy**, **Xu hướng**, **Forecast**, **Định nghĩa**. Kỳ Ngày, kỳ Tùy chọn và kỳ chưa có đủ hai kỳ dữ liệu (kỳ đang xem và kỳ liền trước) không có Xu hướng; kỳ đã qua không có Forecast. **Tóm tắt** là trang 1 của Bản tin cùng kỳ và góc nhìn: câu tóm tắt và đoạn dẫn, bốn số chính kèm phép tính và mức đổi so với kỳ trước, dòng KPI tháng (kỳ Tháng, trừ góc nhìn một RM), bảng kết quả theo team (góc nhìn một team hay một RM: theo mốc; kỳ Tháng, góc nhìn Toàn bộ có thêm **KPI tháng** và **Đạt KPI**) và nhận xét; in vừa một tờ A4 ngang. Mức đổi của mỗi số ghi đủ trong ô của nó, ví dụ "▼ giảm 108.5 tr so với 01/08 – 15/08" hay "Không đổi so với 01/08 – 15/08"; hai tỷ lệ đổi theo %, ví dụ "▲ tăng 2.5% so với 01/08 – 15/08"; kỳ không so với kỳ trước thì một dòng dưới bốn số ghi lý do, như Bản tin. Rồi hai sheet sổ: **Team – RM** (mỗi team một dòng, các RM của team nằm dưới, gập / mở bằng nút +/− của Excel ở mép trái; góc nhìn một team: các RM; góc nhìn một RM: một dòng) và **Theo mốc** (mỗi mốc của kỳ một dòng). Mỗi dòng có đủ 23 cột số của Sổ số, chia bốn nhóm Kết quả, Chuyển đổi, Lịch hẹn, Khách hàng cuối kỳ; kỳ Tháng thêm **KPI tháng** và **Đạt KPI** ở dòng team và dòng Tổng của sheet Team – RM. Nhóm Kết quả để **Doanh số** sau hai tỷ lệ, cạnh KPI tháng, để dễ so (trên màn Sổ số, Doanh số đứng trước hai tỷ lệ). Đầu mỗi sheet có logo, rồi tên báo cáo, kỳ, góc nhìn và giờ lập file. Ô giữ số thật (tiền theo tiền tệ của dữ liệu, số âm chữ đỏ, hai tỷ lệ dạng %); Tổng số HĐ, Doanh số, hai tỷ lệ, Đạt KPI, dòng team và dòng Tổng là công thức, nên sửa một số của RM thì dòng team và dòng Tổng tính lại. Cột Doanh số có thanh dữ liệu; dòng tiêu đề và cột tên đứng yên khi cuộn; hai sheet sổ in ra A4 ngang, vừa chiều ngang tờ giấy.

**HĐ hủy** ghi mọi HĐ có ngày hủy trong kỳ, mới nhất trước: ngày hủy, khách hàng, RM, team, ngày phát hành, FYP hủy; dòng Tổng cộng FYP hủy bằng công thức. Kỳ không có HĐ hủy: chỉ có dòng tiêu đề. **Xu hướng** là bảng sáu kỳ gần nhất cùng loại của trang cuối Bản tin (kỳ đang chạy ghi "tới hôm nay"), mỗi kỳ có ngày đầu, ngày cuối đã tính và các cột Kết quả, Doanh số có thanh dữ liệu; kỳ Tháng, góc nhìn không phải một RM có thêm **KPI tháng** và **Đạt KPI** của từng tháng. **Forecast** là bảng Team → RM của màn [Forecast](12-forecast.md) cùng góc nhìn, tính tới hôm nay: Forecast tuần theo N1, N2, N3, dự kiến tới cuối tháng, đã đạt, về đích, KPI tháng, % về đích, số lịch có và thiếu case size. **Định nghĩa** ghi cách tính các chỉ số, cùng chữ với trang cuối của Bản tin, thêm Forecast, Đã đạt, Về đích.

Khi đang [che tên KH](01-bat-dau.md#che-tên-kh-khi-chiếu-màn-hình), tên KH ở danh sách HĐ hủy trên màn thành chữ cái đầu; file Excel vẫn ghi tên đầy đủ, như khi không che.

- (bản máy tính) File lưu vào thư mục `exports` của thư mục dữ liệu (xem [1. Bắt đầu → Nơi để dữ liệu](01-bat-dau.md#nơi-để-dữ-liệu-bản-máy-tính)), tên dạng `bao-cao_<kỳ>_<góc nhìn>_<ngày xuất>.xlsx`, ví dụ `bao-cao_2026-10_toan-bo_2026-10-15.xlsx`. App báo "Đã xuất báo cáo · 7 sheet: …" (hay số sheet của file đó) kèm đường dẫn và nút **Mở thư mục**.
- Bản web: file tải về thư mục tải xuống của trình duyệt.

Không xuất được (ổ đĩa đầy, không có quyền ghi): app báo **Không xuất được báo cáo** kèm lý do, và viên "Lưu ý" trên thanh công cụ đỏ "Xuất Excel Báo cáo không xong · <lý do> · bấm để thử lại" tới khi bấm (lý do: "không ghi được file" hay "không lập được file"), cả khi sang màn khác. Dữ liệu trong app không bị ảnh hưởng. Sửa lỗi rồi bấm viên: file xuất lại cho kỳ và góc nhìn của lần bấm đầu, với số và ngày của lúc bấm lại (đã sửa số hay nạp lại dữ liệu giữa hai lần thì file mang số mới; team hay RM của lần bấm đầu không còn thì file là của team hay RM đầu tiên, như góc nhìn trên màn); kết quả hiện ở màn Báo cáo đang mở.

Thông báo xuất gắn với kỳ và góc nhìn lúc bấm: đổi sang kỳ hay góc nhìn khác thì thông báo ẩn đi (số trên màn không còn là số của file đó), quay về đúng kỳ và góc nhìn đã xuất thì thông báo hiện lại, cả khi đã rời Báo cáo rồi quay lại, trừ khi dữ liệu đã đổi từ lúc xuất (sửa số, nạp lại dữ liệu, nhập backup).

[← 6. KYC Intelligence](06-ai.md) · [8. Team & nhân sự →](08-team.md)
