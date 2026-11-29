# 12. Forecast

[← Mục lục](README.md)

Màn **Forecast** cho biết doanh số **dự kiến** của tuần này và của phần còn lại của tháng, tính từ các lịch hẹn đã đặt. Màn luôn là tuần hiện tại và tháng hiện tại, tính từ hôm nay: không có viên kỳ.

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

## Khi chưa có lịch

Góc nhìn không có lịch nào tính được từ hôm nay tới cuối tháng thì số dự kiến là "0 VNĐ" và dưới thẻ có khối "Chưa có lịch hẹn nào từ hôm nay tới …". Bấm **+ Lịch hẹn** trong khối đó để sang màn Lịch hẹn và mở hộp đặt lịch.

## Khi màn báo lỗi

Màn hiện "Không đọc được dữ liệu để tính Forecast" thì bấm **Thử lại**. Dữ liệu đã lưu không bị ảnh hưởng. Nếu lỗi lặp lại, gửi phần **Chi tiết kỹ thuật** cho người hỗ trợ (xem [10. Khi có lỗi](10-su-co.md)).

[← 11. Thuật ngữ](11-thuat-ngu.md) · [Mục lục](README.md)
