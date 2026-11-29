# 12. Forecast

[← Mục lục](README.md)

Màn **Forecast** cho biết doanh số **dự kiến** của tuần này và của phần còn lại của tháng, tính từ các lịch hẹn đã đặt, và tháng này sẽ **về đích** ở đâu so với **KPI tháng**. Màn luôn là tuần hiện tại và tháng hiện tại, tính từ hôm nay: không có viên kỳ.

## Mở màn

Bấm **Forecast** ở thanh bên, ngay trên **Báo cáo**. Dòng dưới tên màn ghi hôm nay và góc nhìn, ví dụ "Hôm nay Thứ Ba 15/09/2026 · Toàn bộ".

Viên **góc nhìn** trên thanh công cụ dùng như ở các màn khác (xem [1. Bắt đầu](01-bat-dau.md)): **Toàn bộ**, **Cả team** của một team, hoặc một RM. Số của màn chỉ tính các lịch của RM trong góc nhìn.

## Tuần này / Tháng này

Công tắc đầu màn chọn khoảng của số dự kiến:

| Chọn | Khoảng |
|---|---|
| **Tuần này** | Từ hôm nay tới Thứ Bảy của tuần này. Ngày đã qua trong tuần không tính |
| **Tháng này** | Từ hôm nay tới ngày cuối tháng |

- Chủ Nhật là ngày nghỉ: lịch đặt vào Chủ Nhật không tính ở cả hai khoảng. Buổi hẹn ngoại lệ vào Chủ Nhật thì đặt ở Thứ Bảy của tuần đó.
- Hôm nay là Chủ Nhật thì công tắc ghi **Tuần sau**: khoảng là Thứ Hai → Thứ Bảy của tuần sau.
- Màn mở lần đầu ở **Tháng này**. Trong một lần mở app, màn nhớ phía bạn chọn: sang màn khác rồi quay lại vẫn thấy đúng phía đó.

## Số dự kiến

Thẻ **Dự kiến** ghi:

- **Số dự kiến** (số lớn): tổng **case size dự kiến** của các lịch trong khoảng. Số này cộng thẳng, không nhân hệ số.
- Khoảng ngày và số **lịch có case size** đã cộng vào số trên.
- Thanh ba màu và ba số **N1 / N2 / N3**: phần dự kiến chia theo nhóm hiện tại của KH.
- Dòng cuối: số **lịch thiếu case size**, hoặc "Mọi lịch trong khoảng đã có case size".

Một lịch được tính khi đủ các điều sau:

1. Lịch ở trạng thái **Dự kiến** (đã đặt, chưa ghi kết quả), ngày từ hôm nay trở đi và không phải Chủ Nhật.
2. KH của lịch đang ở nhóm **N3**, **N2** hoặc **N1**.
3. Lịch có **Case size dự kiến**. Ô này nằm trong hộp đặt lịch và hộp dời lịch (xem [3. Lịch hẹn](03-lich-hen.md)).

**Mỗi KH chỉ tính một lần.** KH có nhiều lịch có case size từ hôm nay trở đi thì app lấy số của lịch được nhập (hay sửa) số gần đây nhất, và tính số đó ở ngày của chính lịch ấy. Các lịch có case size còn lại của KH không cộng thêm; lịch nào nằm trong khoảng thì đếm ở "lịch khác của KH đã tính".

Lịch thiếu case size không cộng vào số dự kiến. Muốn số dự kiến đủ, mở lịch đó ở màn Lịch hẹn và điền **Case size dự kiến**.

## Đường băng tháng

Thẻ **Đường băng** đứng cạnh thẻ Dự kiến (dưới thẻ đó khi cửa sổ hẹp). Thẻ luôn là của tháng đang chạy, ở cả hai phía của công tắc, vì KPI chỉ đặt theo tháng.

Ba số cạnh nhau:

| Số | Nghĩa |
|---|---|
| **Đã đạt** | Doanh số (FYP phát hành − FYP hủy) từ ngày 1 của tháng tới hôm nay. Số này có thể âm, khi đó hiện màu đỏ |
| **+ Dự kiến tới cuối tháng** | Số dự kiến của **Tháng này**, kèm số lịch có case size |
| **KPI tháng** | Mục tiêu doanh số của tháng, kèm phần trăm KPI mà Đã đạt đã tới (Đã đạt âm thì ghi 0%) |

Đầu thẻ ghi **về đích** = Đã đạt + Dự kiến tới cuối tháng, rồi **% KPI** (về đích ÷ KPI) và **còn thiếu** bao nhiêu. Về đích từ KPI trở lên thì ghi "vượt …", màu xanh lá.

Thanh dưới ba số vẽ các phần đó theo đúng tỷ lệ:

- Đoạn màu champagne: đã đạt.
- Ba đoạn màu **N1 / N2 / N3**: phần dự kiến có ngày rơi vào tuần này (hôm nay là Chủ Nhật thì là tuần sau).
- Đoạn champagne nhạt có vạch chéo: phần dự kiến của các tuần còn lại trong tháng.
- Khoảng trống tới vạch **KPI**: số còn thiếu. Khi về đích vượt KPI, vạch nằm trong thanh.

## KPI tháng

KPI đặt theo **team**, theo từng tháng, ở ô **KPI tháng** của hộp sửa team (xem [8. Team & nhân sự](08-team.md)). Chỗ KPI của thẻ Đường băng tùy góc nhìn:

| Góc nhìn | Chỗ KPI ghi |
|---|---|
| **Cả team** của một team đã có KPI | KPI của team |
| **Toàn bộ**, mọi team đã có KPI | Tổng KPI các team ("tổng n team") |
| **Toàn bộ**, còn team chưa đặt | "Chưa đủ KPI" và tên các team chưa đặt. App không cộng một phần: con số đó sẽ thấp hơn KPI thật |
| Team chưa đặt, hoặc chưa team nào đặt | "Chưa đặt KPI" |
| Một RM | "Không có KPI riêng": KPI đặt theo team |

Khi góc nhìn chưa có KPI, thẻ vẫn hiện Đã đạt, Dự kiến và về đích; không có vạch KPI, % KPI, số còn thiếu và nhịp.

## Nhịp cần mỗi tuần

App chỉ có KPI tháng, không có KPI tuần. Để tuần này vẫn có một mốc so, dòng dưới thanh ghi **nhịp cần mỗi tuần** cùng phép tính:

> Nhịp cần mỗi tuần = (KPI − Đã đạt) ÷ số tuần còn lại

**Số tuần còn lại** là số ngày Thứ Hai → Thứ Bảy từ hôm nay tới cuối tháng, chia 6. Ví dụ còn 17 ngày là 2.8 tuần.

Cạnh đó là số dự kiến của tuần này và kết quả so: **đủ nhịp**, hoặc **dưới nhịp** kèm số còn thiếu của tuần. Hôm nay là Chủ Nhật thì so với tuần sau.

Dòng này không có nhịp trong hai trường hợp, và ghi rõ lý do:

- Đã đạt đã tới KPI: "Đã đạt KPI tháng".
- Tháng còn dưới 6 ngày Thứ Hai → Thứ Bảy: chưa đủ một tuần để chia.

Nhịp là mốc app tính ra, không phải một KPI bạn nhập.

## Tuần này theo ngày

Ở **Tuần này**, dưới hai thẻ đầu là sáu cột Thứ Hai → Thứ Bảy (không có Chủ Nhật). Đầu mỗi cột ghi ngày và số dự kiến của ngày đó; cột của ngày đã qua gạch chéo, ghi "đã qua"; cột hôm nay có viền xanh lá.

Dưới mỗi cột, mỗi lịch là một thẻ, xếp theo giờ:

| Thẻ | Nghĩa |
|---|---|
| Nền màu nhóm, ghi "giờ · số tiền" | Lịch mang số của KH: số này cộng vào ngày đó |
| Mờ (không nền, chữ nhạt), ghi "theo lịch T7 14/11" | KH có lịch khác mang số; lịch này không cộng thêm. Dòng chữ chỉ ngày của lịch mang số |
| Viền cam, ghi "thiếu case size" | Lịch chưa có case size dự kiến: đếm, không cộng |

Bấm một thẻ để mở hồ sơ KH; ở hồ sơ, bấm **← Forecast** để quay lại, màn vẫn ở phía bạn đang xem.

Tuần cuối tháng có thể chạy sang tháng sau: các ngày đó vẫn thuộc tuần này và có thẻ như mọi ngày khác.

## Tháng này theo tuần

Ở **Tháng này**, dưới hai thẻ đầu là một lưới: mỗi hàng một tuần Thứ Hai → Thứ Bảy, bắt đầu từ tuần này, mỗi ô một ngày. Cuối hàng là tổng của cả tuần.

- Ô ghi số ngày, số dự kiến của ngày và số lịch. Ô càng nhiều tiền thì càng đậm.
- **Chấm cam** ở góc ô: ngày đó có lịch thiếu case size.
- Ô gạch chéo ghi "đã qua" (ngày đã qua của tuần này) hoặc "tháng …" (ngày của tháng sau): không tính và không bấm được.

## Danh sách lịch của một ngày

Bấm tên một ngày ở dải tuần, hoặc một ô có lịch ở lưới tháng, để mở danh sách lịch của ngày đó ngay dưới chỗ bấm (phía trên, khi phía dưới hết chỗ). Mỗi dòng ghi giờ, KH, nhóm, RM, team và case size.

- Lịch thiếu case size có nhãn cam "thiếu case size".
- Lịch không mang số ghi số của chính nó, và dưới đó "tính ở … : …" là ngày và số mà KH được tính.

Bấm một dòng để mở hồ sơ KH (bấm **← Forecast** ở hồ sơ để quay lại). Bấm một ngày khác để chuyển danh sách sang ngày đó; nhấn Esc hoặc bấm ra ngoài danh sách để đóng.

Danh sách chỉ gồm lịch được tính trong Forecast: lịch **Dự kiến** từ hôm nay của KH đang ở N3, N2, N1. Lịch khác vẫn xem được ở màn Lịch hẹn.

Khi bật nút che tên KH trên thanh công cụ, thẻ lịch và danh sách chỉ hiện chữ cái đầu của tên KH.

## Khi chưa có lịch

Góc nhìn không có lịch nào tính được từ hôm nay tới cuối tháng thì số dự kiến là "0 VNĐ" và chỗ của dải tuần, lưới tháng là khối "Chưa có lịch hẹn nào từ hôm nay tới …". Riêng ở **Tuần này**, khi tuần chạy sang tháng sau và các ngày đó có lịch, dải tuần vẫn hiện. Bấm **+ Lịch hẹn** trong khối đó để sang màn Lịch hẹn và mở hộp đặt lịch.

## Khi màn báo lỗi

Màn hiện "Không đọc được dữ liệu để tính Forecast" thì bấm **Thử lại**. Dữ liệu đã lưu không bị ảnh hưởng. Nếu lỗi lặp lại, gửi phần **Chi tiết kỹ thuật** cho người hỗ trợ (xem [10. Khi có lỗi](10-su-co.md)).

[← 11. Thuật ngữ](11-thuat-ngu.md) · [Mục lục](README.md)
