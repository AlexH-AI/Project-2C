# 7. Báo cáo

[← Mục lục](README.md)

Màn Báo cáo có hai mặt, đổi bằng công tắc **Bản tin** / **Sổ số** đầu màn. Mở màn là thấy **Bản tin**: các trang có đầu thư để đọc và gửi. **Sổ số** đặt số liệu của kỳ thành bảng: lịch hẹn, kết quả (các chỉ số của Tổng quan và các số của HĐ hủy) và KH theo nhóm, chia theo team, theo RM hoặc theo từng mốc thời gian. Đổi kỳ hay góc nhìn thì màn giữ mặt đang xem. Nút **Xuất Excel** ở cả hai mặt.

![Báo cáo, kỳ Tháng 09/2026, góc nhìn Toàn bộ](img/07-bao-cao.png)

## Chọn kỳ và góc nhìn

Viên **kỳ** và viên **góc nhìn** trên thanh công cụ dùng như ở Tổng quan (xem [2. Tổng quan](02-tong-quan.md#chọn-kỳ-và-góc-nhìn)): lùi / tiến kỳ bằng ‹ ›, bấm tên kỳ để mở bảng **Chọn kỳ** (chọn loại kỳ, rồi bấm một tháng, tuần, ngày hay năm trong bảng; **Hôm nay** về kỳ chứa hôm nay), bấm viên góc nhìn để chọn góc nhìn. Chọn xong là bảng đổi ngay. Dòng dưới tên màn cho biết bảng đang tính cho kỳ và góc nhìn nào.

Khác Tổng quan: ở Báo cáo, menu góc nhìn chọn được một team (**Cả team**), và bảng chỉ tính team đó.

Bấm một ô chỉ số ở [Tổng quan](02-tong-quan.md#doanh-số-và-6-chỉ-số-của-kỳ) là mở Báo cáo ở cùng kỳ và góc nhìn của Tổng quan. Mở Báo cáo từ sidebar thì vẫn là tháng hiện tại.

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

## Sổ số

Bấm **Sổ số** ở công tắc đầu màn. Các mục dưới đây là bảng của Sổ số.

## Các cột

Mọi bảng có cùng ba nhóm cột:

| Nhóm cột | Cột | Tính thế nào |
|---|---|---|
| **Lịch hẹn · cả kỳ** | Đã gặp · Dời – hủy – không đến · Chưa ghi kết quả · Dự kiến · Tổng | Mọi lịch hẹn trong cả kỳ, kể cả lịch sau hôm nay; 4 nhóm như ô Lịch hẹn của [Tổng quan](02-tong-quan.md#ô-lịch-hẹn) |
| **Kết quả · tới hôm nay** | Chuyển RF · HĐ nộp · Case size · HĐ phát hành · HĐ hủy · Tổng số HĐ · FYP phát hành · FYP hủy · Doanh số · Tỷ lệ hủy · Tỷ lệ chốt | Như các ô của [Tổng quan](02-tong-quan.md#doanh-số-và-6-chỉ-số-của-kỳ), tính tới hôm nay; thêm HĐ phát hành, HĐ hủy (HĐ có ngày hủy trong kỳ), FYP phát hành và FYP hủy. Doanh số = FYP phát hành − FYP hủy |
| **KH cuối kỳ** | N4 · N3 · N2 · N1 · Tạm hoãn · Mất cơ hội | Số KH ở mỗi nhóm vào cuối ngày cuối kỳ (kỳ chưa hết: hôm nay), kể cả nhóm đã đóng |

Kỳ chưa bắt đầu thì Kết quả và KH cuối kỳ hiện "—". Tỷ lệ chốt hiện "—" khi không có RF, Tỷ lệ hủy khi không có HĐ phát hành. Tổng số HĐ và Doanh số âm (hủy nhiều hơn phát hành trong kỳ) ghi dấu "-" đứng đầu, chữ đỏ.

## Tổng hợp

Bảng **Tổng hợp** luôn ở trên: một dòng cho cả góc nhìn đang xem (ví dụ "Toàn bộ · 30 RM").

## Theo team, Theo RM, Theo mốc

Bảng thứ hai chọn bằng ô **Theo team** / **Theo RM** / **Theo mốc**:

- **Theo team**: mỗi team một dòng, xếp theo tên, dòng **Tổng** ở cuối.
- **Theo RM**: mỗi RM một dòng (cột Team, RM), xếp theo team rồi tên, dòng **Tổng** ở cuối.
- **Theo mốc**: mỗi mốc thời gian của kỳ một dòng, cho góc nhìn đang xem. Không có dòng Tổng: cộng các mốc ra đúng bảng Tổng hợp.

Dòng **Tổng** cộng các dòng trên; hai tỷ lệ của dòng Tổng tính từ tổng, không lấy trung bình: Tỷ lệ chốt = tổng HĐ phát hành ÷ tổng RF, Tỷ lệ hủy = tổng HĐ hủy ÷ tổng HĐ phát hành.

Bảng nào trùng Tổng hợp thì không có: góc nhìn Team không có Theo team; góc nhìn RM chỉ có Theo mốc.

### Theo mốc

![Bảng Theo mốc của kỳ Tháng 09/2026](img/07-bao-cao-theo-moc.png)

| Loại kỳ | Mỗi mốc là |
|---|---|
| Ngày | Chính ngày đó (một dòng) |
| Tuần | Một ngày |
| Tháng | Một tuần Thứ Hai → Chủ nhật, cắt ở đầu và cuối tháng (ví dụ "01–06/09 (T3–CN)") |
| Năm | Một tháng |
| Tùy chọn | Một ngày (kỳ tới 31 ngày) hoặc một tháng (kỳ dài hơn) |

Mốc có hôm nay được đánh dấu và ghi "tới …" (ví dụ "14–20/09 (tới 15/09)"): kết quả của mốc đó tính tới hôm nay. Mốc sau hôm nay chỉ có lịch hẹn Dự kiến; Kết quả và KH cuối kỳ hiện "—".

## Xuất Excel

1. Chọn kỳ và góc nhìn: file xuất đúng kỳ và góc nhìn đang xem.
2. Bấm **Xuất Excel** (bên phải thanh công cụ). Nút ghi "Đang xuất…" trong lúc tạo file.

File `.xlsx` có mỗi bảng đang có một sheet (Tổng hợp, rồi các bảng của góc nhìn): Toàn bộ 4 sheet, Team 3 sheet, RM 2 sheet. Dòng đầu mỗi sheet ghi tên bảng, kỳ, góc nhìn và ngày xuất. Ô giữ số thật (tiền theo đồng, số âm vẫn là số âm, hai tỷ lệ dạng %) để tính tiếp trong Excel.

Khi đang [che tên KH](01-bat-dau.md#che-tên-kh-khi-chiếu-màn-hình), file vẫn ghi tên đầy đủ, như khi không che. Bảng báo cáo trên màn không ghi tên KH.

- (bản máy tính) File lưu vào thư mục `exports` của thư mục dữ liệu (xem [1. Bắt đầu → Nơi để dữ liệu](01-bat-dau.md#nơi-để-dữ-liệu-bản-máy-tính)), tên dạng `bao-cao_<kỳ>_<góc nhìn>_<ngày xuất>.xlsx`, ví dụ `bao-cao_2026-10_toan-bo_2026-10-15.xlsx`. App báo "Đã xuất báo cáo · 4 sheet: …" kèm đường dẫn và nút **Mở thư mục**.
- Bản web: file tải về thư mục tải xuống của trình duyệt.

Không xuất được (ổ đĩa đầy, không có quyền ghi): app báo **Không xuất được báo cáo** kèm lý do. Dữ liệu trong app không bị ảnh hưởng; sửa lỗi rồi bấm lại.

Thông báo xuất gắn với kỳ và góc nhìn lúc bấm: đổi sang kỳ hay góc nhìn khác thì thông báo ẩn đi (số trên màn không còn là số của file đó), quay về đúng kỳ và góc nhìn đã xuất thì thông báo hiện lại.

[← 6. KYC Intelligence](06-ai.md) · [8. Team & nhân sự →](08-team.md)
