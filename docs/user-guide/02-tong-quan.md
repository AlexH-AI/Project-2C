# 2. Tổng quan

[← Mục lục](README.md)

Màn này cho biết Doanh số của một kỳ, vài câu **Điểm nhấn** app viết từ số của kỳ, 6 chỉ số chính, số lịch hẹn, KH theo nhóm và so sánh giữa các team. Từ trên xuống: **Doanh số** (số lớn nhất màn, kèm đường lũy kế theo ngày) cạnh thẻ Điểm nhấn; một hàng 6 ô chỉ số; ô Lịch hẹn cạnh Khách hàng theo nhóm; cuối là bảng So sánh team. Cửa sổ hẹp thì Điểm nhấn xuống dưới Doanh số và 6 ô xếp ba cột. Lần mở app đầu tiên trên một máy vào màn này; các lần sau app mở lại màn dùng lần cuối (xem [1. Bắt đầu](01-bat-dau.md#mở-app-bản-máy-tính)).

![Tổng quan, kỳ Tháng 09/2026, góc nhìn Toàn bộ](img/02-tong-quan.png)

Màn này không ghi tên KH, nên khi đang [che tên KH](01-bat-dau.md#che-tên-kh-khi-chiếu-màn-hình) mọi ô, bảng và chart vẫn như khi không che.

## Chọn kỳ và góc nhìn

Viên **kỳ** trên thanh công cụ, cạnh viên góc nhìn, ghi kỳ đang xem (lúc mở màn là tháng hiện tại):

1. Dùng hai nút mũi tên ‹ › (**Kỳ trước** / **Kỳ sau**) ở hai đầu viên để lùi / tiến một kỳ.
2. Bấm tên kỳ ở giữa viên để mở bảng **Chọn kỳ**. Chọn loại kỳ: **Ngày**, **Tuần** (Thứ Hai → Chủ Nhật), **Tháng**, **Năm** hoặc **Tùy chọn**. Đổi loại kỳ giữ ngày đang xem: đang ở tháng có hôm nay, chọn **Tuần** là ra tuần này.
3. Dưới hàng loại kỳ là các kỳ của loại đó, bấm một kỳ là xem kỳ đó và bảng đóng:
   - **Tháng**: 12 tháng của một năm; hai nút ‹ › cạnh số năm lật sang năm khác.
   - **Tuần**: các tuần của một tháng, ghi "dd/mm – dd/mm"; **Ngày**: lịch của một tháng. Hai nút ‹ › cạnh "Tháng mm/yyyy" lật sang tháng khác.
   - **Năm**: danh sách năm, cuộn để tìm năm khác.

   Kỳ đang xem có nền vàng nhạt; kỳ chứa hôm nay có viền xanh. ‹ › trong bảng chỉ lật trang của bảng, kỳ chưa đổi cho tới khi bấm một kỳ. Bằng bàn phím: Tab tới kỳ đang chọn, phím mũi tên đi giữa các kỳ, Enter chọn.
4. Với **Tùy chọn**: gõ **Từ ngày** và **Đến ngày** dạng dd/mm/yyyy. Khoảng ngày được nhận khi bấm Enter hoặc khi rời cả hai ô; Tab từ ô này sang ô kia chưa báo lỗi. Kỳ Tùy chọn dài tối đa 3 tháng, không so với kỳ trước và không có phần dự kiến.
5. **Hôm nay** trong bảng đưa về kỳ chứa hôm nay và đóng bảng. Đóng bảng mà không đổi kỳ: bấm ra ngoài hoặc nhấn Esc.
6. Chọn góc nhìn ở viên **góc nhìn** bên cạnh: **Toàn bộ**, một team hay một RM (xem [1. Bắt đầu](01-bat-dau.md#sidebar-và-góc-nhìn)).

Đổi kỳ hay góc nhìn là số trên màn đổi ngay, không có nút nào phải bấm thêm.

Dòng dưới tên màn cho biết số trên màn thuộc kỳ và góc nhìn nào, ví dụ "Tháng 09/2026 · 01/09 – 15/09/2026 (MTD) · Toàn bộ". Tháng đang diễn ra có chữ **(MTD)** (từ ngày 1 tới hôm nay) sau khoảng ngày được tính; tuần hay năm đang diễn ra ghi "tới hôm nay dd/mm"; kỳ đã hết ghi "kỳ đã qua", kỳ chưa tới ghi "chưa bắt đầu".

Chọn một team thì mọi số trên màn là của riêng team đó, và bảng cuối màn liệt kê các RM của team. Team chưa có RM thì màn chỉ ghi "Team … chưa có RM", kèm nút **Team & nhân sự** (để thêm RM) và **Xem Toàn bộ**.

Nút **+ Lịch hẹn** ở cuối thanh công cụ chuyển sang màn Lịch hẹn và mở hộp đặt lịch (xem [3. Lịch hẹn](03-lich-hen.md)).

## Điểm nhấn

Thẻ **Điểm nhấn** cạnh Doanh số có tối đa 4 câu, app viết từ số của kỳ và góc nhìn đang xem theo luật cố định (không dùng AI), việc cần xử lý đứng trước:

| Câu, ví dụ | Hiện khi | Bấm vào thì mở |
|---|---|---|
| "Tỷ lệ hủy 3%, tăng 3 điểm %" (đỏ); "… giảm …" (xanh lá) | Tỷ lệ hủy chênh từ 1 điểm % so với kỳ trước (khi khoảng đem so bắt đầu từ ngày có bản ghi đầu trở về sau); hoặc kỳ có HĐ hủy mà chưa có HĐ phát hành | Báo cáo → **Sổ số** · danh sách **HĐ hủy**, cùng kỳ và góc nhìn |
| "12 buổi hẹn đã qua chưa ghi kết quả" | Trong kỳ có lịch đã qua ngày mà chưa ghi kết quả | Lịch hẹn ở kỳ đó, danh sách chỉ còn các lịch **Chưa ghi kết quả** (bấm **Bỏ lọc** để xem mọi lịch) |
| "2 lịch hẹn tuần này thiếu case size" | Kỳ đang diễn ra, từ hôm nay tới Thứ Bảy có lịch của KH N3 / N2 / N1 chưa có case size dự kiến | [Forecast](12-forecast.md), bảng lịch thiếu case size mở sẵn |
| "Đã đạt 46% mục tiêu tháng" | Kỳ Tháng, góc nhìn Toàn bộ hay một team đã có KPI tháng | Forecast, **Tháng này**; tháng đã qua: Báo cáo → **Bản tin** của tháng đó, cuộn tới dòng **KPI tháng** ở trang 1 |
| "Tuần này dự kiến 555 tr" | Kỳ đang diễn ra, Forecast tuần lớn hơn 0 | Forecast, **Tuần này** |
| "Sao Mai dẫn đầu doanh số: 620 tr"; một team: "… đứng thứ 1 / 3 về doanh số" | Góc nhìn Toàn bộ hay một team, có từ 2 team | Báo cáo → **Sổ số** · bảng **Kết quả** theo team (cột **Doanh số** được tô), cùng kỳ. Ở góc nhìn một team, app chuyển góc nhìn dùng chung sang **Toàn bộ** để thấy các team (khi quay lại Tổng quan, góc nhìn cũng ở **Toàn bộ**) |

Kỳ đã qua chỉ có các câu về số đã đạt. Không luật nào khớp thì thẻ ghi "Kỳ này không có điểm nào cần lưu ý"; kỳ chưa bắt đầu thì ghi "Kỳ chưa bắt đầu". Câu không ghi tên KH.

## Ô Lịch hẹn

Ô **Lịch hẹn**, cạnh tiêu đề ghi kỳ (ví dụ "cả tháng"), bên trái Khách hàng theo nhóm, đếm **mọi lịch hẹn trong cả kỳ**, kể cả lịch sau hôm nay. Số lớn là "đã gặp / tổng lịch". Bên dưới chia 4 nhóm:

| Nhóm | Gồm |
|---|---|
| **Đã gặp** | Lịch đã ghi kết quả Đã gặp |
| **Dời lịch / hủy / không đến** | Lịch đã dời, KH hủy hoặc không đến |
| **Chưa ghi kết quả** | Lịch còn Dự kiến mà ngày hẹn **trước** hôm nay: cần ghi kết quả (xem [3. Lịch hẹn](03-lich-hen.md#ghi-kết-quả-cuộc-gặp)) |
| **Dự kiến** | Lịch từ hôm nay trở đi, chưa có kết quả |

Một lịch dời là hai bản ghi: lịch cũ tính ở nhóm Dời lịch, lịch mới tính ở ngày mới.

## Doanh số và 6 chỉ số của kỳ

**Doanh số** là số chủ đạo, đầu màn: tiêu đề ghi góc nhìn và kỳ kèm một nhãn (**MTD**, "hôm nay", "tới hôm nay", "kỳ đã qua", "chưa bắt đầu"). Dưới nó là hàng 6 ô chỉ số. Dưới mỗi số là một dòng nhỏ ghi phép tính của số đó, hoặc số đó đếm gì:

| Ô | Nghĩa | Dòng nhỏ, ví dụ |
|---|---|---|
| **Doanh số** | FYP phát hành − FYP hủy trong kỳ; có thể âm | "FYP phát hành 1.38 tỷ − FYP hủy 50 tr" |
| **Tổng số HĐ** | HĐ phát hành − HĐ hủy trong kỳ; có thể âm | "33 phát hành − 1 hủy" |
| **Tỷ lệ hủy** | HĐ hủy ÷ HĐ phát hành trong cùng kỳ; có thể vượt 100%. Kỳ không có HĐ phát hành thì hiện "—" | "1 hủy ÷ 33 phát hành" |
| **Tỷ lệ chốt** | HĐ phát hành ÷ Chuyển RF trong cùng kỳ, không trừ HĐ hủy. Kỳ không có RF thì hiện "—" | "33 HĐ phát hành ÷ 25 RF" |
| **Chuyển RF** | Số cuộc gặp đưa KH từ N4 / N3 lên N2 / N1, tính vào ngày gặp | "từ 40 buổi đã gặp" |
| **HĐ nộp** | Số HĐ có ngày nộp trong kỳ | "HĐ có ngày nộp trong kỳ" |
| **Case size** | Tổng FYP nộp của các HĐ nộp trong kỳ | "FYP nộp của 12 HĐ" |

HĐ hủy tính vào kỳ chứa **ngày hủy**, không phải kỳ phát hành. Vì vậy một kỳ ngắn có thể ra Tổng số HĐ hay Doanh số âm (ghi "-1", "-50 tr", chữ đỏ), hoặc Tỷ lệ hủy trên 100%. Tỷ lệ "—" vẫn có dòng phép chia (ví dụ "1 hủy ÷ 0 phát hành") để thấy vì sao.

Với kỳ chưa hết, các chỉ số tính **tới hôm nay**.

Dòng nhỏ dưới Doanh số và cuối mỗi ô so với kỳ trước. Kỳ đang diễn ra so **cùng số ngày**: ví dụ hôm nay 15/09, Tháng 09 (MTD) so với 01/08 – 15/08; dưới Doanh số câu ghi đủ "so với 01/08 – 15/08, cùng số ngày của tháng trước" (kỳ Ngày: "so với hôm qua 14/09"), chênh lệch nằm trong một viên màu. Kỳ đã qua so với **cả** kỳ liền trước ("so với cả Tháng 08/2026"). ▲ là tăng, ▼ là giảm, "=" là bằng; chữ xanh là tốt hơn, chữ đỏ là kém đi, nên **Tỷ lệ hủy tăng là đỏ**. Hai tỷ lệ so bằng **điểm %**. Kỳ trước bắt đầu trước ngày có bản ghi đầu tiên của app (ví dụ xem Năm 2026 khi dữ liệu chỉ có từ cuối 2025) thì không so: Doanh số và cả 6 ô ghi "Không so với kỳ trước: chưa có dữ liệu của kỳ đó", như ở Báo cáo. Cũng không so khi kỳ là Tùy chọn, kỳ chưa bắt đầu, hoặc khi một tỷ lệ không có số để chia ở kỳ này hay kỳ trước (0 RF với Tỷ lệ chốt, 0 HĐ phát hành với Tỷ lệ hủy): dòng nhỏ ghi "không so".

Kỳ chưa bắt đầu: Doanh số và 6 ô ghi "—", dưới Doanh số có nút **Về kỳ đang chạy**; ô Lịch hẹn vẫn đếm lịch đã đặt trong kỳ.

Bấm một ô để mở [Báo cáo](07-bao-cao.md) ở mặt **Sổ số**, đúng kỳ và góc nhìn đang xem, mở sẵn bảng có cột đó và tô nền cột: **Tổng số HĐ**, **Tỷ lệ hủy** tới bảng **Kết quả**; **Tỷ lệ chốt**, **Chuyển RF**, **HĐ nộp**, **Case size** tới bảng **Chuyển đổi**. Số của Báo cáo bằng số của ô.

### Đường lũy kế của Doanh số

Dưới số Doanh số là biểu đồ Doanh số **cộng dồn theo ngày** của kỳ, có tối đa ba nét (chú giải ở góc phải của thẻ):

| Nét | Nghĩa |
|---|---|
| Nét liền, màu champagne ("Tháng này") | Kỳ đang xem, cộng dồn tới hôm nay; chấm đặc là hôm nay. Ngày có HĐ hủy thì đường đi xuống |
| Nét chấm ("Dự kiến (Forecast)") | Từ số đã đạt hôm nay, cộng dần case size dự kiến của các lịch hẹn sắp tới (xem [12. Forecast](12-forecast.md)). Chấm rỗng ở cuối có nhãn, ví dụ "Dự kiến cuối tháng 2.7 tỷ" |
| Nét mờ ("Tháng trước") | Kỳ liền trước, vẽ cả kỳ để thấy kỳ trước về đâu. Không có nét này khi kỳ trước chưa có dữ liệu (đoạn so kỳ trước ở trên) |

Nét chấm theo loại kỳ: **Tuần** tới hết Thứ Bảy (bằng Forecast tuần), **Tháng** tới cuối tháng (bằng Forecast tháng), **Năm** chỉ tới hết tháng đang chạy. Kỳ đã qua không có nét chấm; kỳ **Tùy chọn** chỉ có nét liền; kỳ **Ngày** không vẽ đường (chỉ có một điểm); kỳ **Tùy chọn** chỉ một ngày cũng vậy, thẻ ghi "Kỳ chỉ có một ngày nên không vẽ đường lũy kế.". Không có lịch nào có case size dự kiến thì cũng không có nét chấm. Rê chuột lên biểu đồ để đọc số của từng ngày.

Biểu đồ không vẽ được thì chỉ thẻ đó báo lỗi kèm nút **Thử lại**; các phần khác của màn vẫn dùng được.

Định nghĩa đầy đủ các chỉ số ở [11. Thuật ngữ](11-thuat-ngu.md#hợp-đồng-và-chỉ-số).

## Khách hàng theo nhóm

Số lớn là **tổng KH đang mở** (bốn nhóm N4 đến N1) vào **cuối ngày cuối kỳ** (kỳ chưa hết: hôm nay), ghi rõ "ảnh chụp cuối ngày …". Viên ▲ / ▼ cạnh đó so với cuối ngày liền trước kỳ: tháng này so với ngày cuối tháng trước. Dữ liệu chưa có gì trước kỳ thì không so. KH đã đóng (Tạm hoãn, Mất cơ hội) không nằm trong khối này; xem ở màn Khách hàng hoặc Báo cáo.

Thanh ngang chia theo nhóm; số trong mỗi đoạn là **% của nhóm trên tổng KH đang mở**. Các số đã làm tròn nên có khi cộng lại ra 99.9% hay 100.1%.

Bảng bên dưới, mỗi nhóm một dòng:

| Cột | Cho biết |
|---|---|
| **Số KH** | Số KH của nhóm ở cuối ngày đó |
| **Tăng / giảm** | So với cuối ngày liền trước kỳ. Gồm cả KH mới, KH hạ nhóm, KH đóng và mở lại |
| **Chuyển lên trong kỳ** | Số lượt chuyển từ nhóm này lên nhóm cao hơn trong kỳ. "→ N2 28" ở dòng N3: 28 lượt từ N3 lên N2 |

Chuyển lên đếm theo **lượt**: KH đi N4 → N3 rồi N3 → N2 tính một lượt ở mỗi bước, KH bị hạ rồi lên lại thì tính thêm. Tính cả lần chuyển ở buổi hẹn lẫn lần đổi nhóm bằng tay, nên có thể khác ô **Chuyển RF** (chỉ tính buổi đã gặp). Dòng N4 chỉ có "→ N1" khi có KH nhảy thẳng từ N4 lên N1.

## So sánh team

![Bảng So sánh team](img/02-tong-quan-so-sanh-team.png)

Bảng **So sánh team** (góc nhìn Toàn bộ) đặt các team cạnh nhau, chín cột số: Đã gặp, Chuyển RF, HĐ nộp, Case size, HĐ phát hành, HĐ hủy, Doanh số, Tỷ lệ chốt, Tỷ lệ hủy; dòng **Tổng** cộng mọi team (hai tỷ lệ của dòng Tổng tính từ tổng: tổng HĐ phát hành ÷ tổng RF, tổng HĐ hủy ÷ tổng HĐ phát hành, không lấy trung bình). Số 0 viết nhạt; Doanh số âm viết đỏ, trong một viên nền đỏ sẫm; thanh mờ sau Doanh số của mỗi team cho thấy team đó so với team cao nhất.

Bấm một team để xem các RM của team ngay bên dưới; bấm lại để thu. Bảng không so với kỳ trước.

Ở góc nhìn một team, bảng đổi thành **RM của team …**: mỗi RM của team một dòng, cùng chín cột, dòng **Tổng** là số của team. Góc nhìn RM không có bảng này.

[← 1. Bắt đầu](01-bat-dau.md) · [3. Lịch hẹn →](03-lich-hen.md)
