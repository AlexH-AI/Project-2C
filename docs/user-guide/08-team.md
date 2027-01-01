# 8. Team & nhân sự

[← Mục lục](README.md)

Màn **Team & nhân sự** (nhóm Quản lý ở sidebar) quản lý các team và mọi người trong app. Đầu màn đếm, ví dụ "3 team · 3 TL · 30 RM · 3 người hỗ trợ".

![Team & nhân sự, team Bình Minh](img/08-team.png)

## Vai trò

| Vai trò | Là ai | Thuộc team | Có chỉ số |
|---|---|---|---|
| **RM** | Người tư vấn: phụ trách KH, ghi lịch hẹn, kết quả, HĐ | Có, bắt buộc | Có |
| **TL** | Trưởng team, mỗi team một TL | Có, bắt buộc | Không |
| **IS**, **BD**, **BDM** | Người hỗ trợ dùng chung cho mọi team | Không | Không |

Chỉ RM có chỉ số. TL, IS, BD, BDM là **người phối hợp** trong lịch hẹn và có thể là **người đánh giá kết quả** cuộc gặp (xem [3. Lịch hẹn](03-lich-hen.md)); họ không phụ trách KH. Nghĩa đầy đủ ở [11. Thuật ngữ](11-thuat-ngu.md#người-và-góc-nhìn).

## Xem team

- Ô **Tìm RM** đầu màn: gõ tên RM, không cần dấu; danh sách dưới ô ghi tên các RM khớp kèm team. Bấm một RM (hoặc ↑ ↓ rồi Enter) để mở [trang của RM đó](#trang-rm).
- Khung **Team** bên trái liệt kê các team, mỗi team có icon của team và ghi "TL · … RM" hoặc "chưa có TL · … RM". Bấm một team để xem bên phải.
- Khung **Người hỗ trợ** liệt kê IS / BD / BDM, mỗi người có nút **Sửa**.
- Bên phải, đầu team: icon và tên team theo màu chữ và icon của team, TL (kèm **Sửa**) hoặc "chưa có TL" kèm **+ Thêm TL**; nút **Sửa team** và **Xóa team**.
- Dưới tên team là ba số của team: **Doanh số** và **Số HĐ** của tháng đang chạy tới hôm nay, và **Forecast tuần**, doanh số dự kiến từ hôm nay tới hết Thứ Bảy tuần này (hôm nay Chủ Nhật thì là tuần sau), kèm khoảng ngày. Màn này không có bộ chọn kỳ nên ba số không đổi theo kỳ. Cách tính Forecast: [12. Forecast](12-forecast.md).
- Bấm tên một RM trong bảng để mở [trang của RM đó](#trang-rm).

Bảng thành viên chỉ liệt kê RM của team. Bấm tiêu đề cột để sắp xếp; chọn team khác, bảng vẫn sắp theo cột đã chọn:

| Cột | Đếm gì |
|---|---|
| **Họ tên**, **Vai trò** | |
| **KH đang mở** | KH RM đang phụ trách ở nhóm N4–N1 |
| **Lịch hẹn 30 ngày** | Lịch hẹn của RM trong 30 ngày tính tới hôm nay (kể cả hôm nay) |
| **HĐ năm …** | HĐ của RM phát hành trong năm nay |

Mỗi dòng có **Sửa**. Team có hơn 100 RM thì bảng có nút "Hiện thêm … người" ở cuối.

## Trang RM

![Trang RM](img/08-trang-rm.png)

Trang của một RM mở từ tên RM trong bảng thành viên, từ ô **Tìm RM** hay từ [ô lệnh](01-bat-dau.md#ô-lệnh). Sidebar vẫn chọn **Team & nhân sự**; **← Team & nhân sự** đưa về màn đó.

- Đầu trang: tên RM, team, TL, số KH đang mở và đã đóng, nút **Sửa nhân sự**.
- Năm ô số: **Doanh số**, **Tổng số HĐ**, **Tỷ lệ hủy**, **Tỷ lệ chốt** của kỳ trên viên kỳ (thanh công cụ), rồi **Forecast tuần**. Ô **Forecast tuần** là doanh số dự kiến từ hôm nay tới hết Thứ Bảy (hôm nay Chủ Nhật thì là tuần sau), dù viên kỳ đang ở kỳ nào; dưới số là khoảng ngày và số lịch thiếu case size của tuần, nếu có.
- **Khách hàng phụ trách**: KH mà hồ sơ ghi RM này, chọn **Đang mở** hay **Đã đóng**. Cột **Nhịp gặp · 8 tuần** có một ô cho mỗi tuần (đã gặp; đã qua, chưa ghi kết quả; có lịch, chưa tới ngày; có hẹn nhưng không diễn ra; không có lịch), rồi **Gặp gần nhất**, **Lịch hẹn sắp tới**, **Số HĐ**. Mặc định KH lâu chưa gặp nhất lên đầu; bấm tiêu đề cột để sắp xếp, bấm một KH để mở hồ sơ.

## Tạo, sửa, xóa team

**Tạo team:** bấm **+ Team**. Hộp **Team mới** có ô **Tên team** (bắt buộc), **Màu chữ của tên team** và **Icon** (tùy chọn; đầu hộp xem trước đầu team), rồi ô KPI tháng; bấm **Tạo team**. Tên trùng một team đang có thì hộp báo "Đã có team "…"." và không lưu. Không chọn màu, icon thì team dùng kiểu mặc định (tên màu chữ thường, icon team chung).

**Sửa team:** chọn team, bấm **Sửa team**. Hộp **Sửa team** sửa được tên, màu chữ, icon và KPI tháng; bấm **Lưu**.

![Hộp Sửa team](img/08-sua-team.png)

**KPI tháng:** hộp **Team mới** và hộp **Sửa team** có ô **KPI tháng mm/yyyy** ở cuối: mục tiêu Doanh số của team cho tháng của hôm nay, gõ như `1.5 tỷ` (lớn hơn 0, tối đa 1,000 tỷ đồng), cùng luật gõ và nút gợi ý như ô [Case size dự kiến](03-lich-hen.md#đặt-lịch-hẹn). Mỗi tháng một KPI: đặt KPI tháng này không đổi KPI các tháng trước. Ô mở sẵn KPI của tháng này; tháng chưa có KPI thì ô mở sẵn KPI của tháng liền trước làm gợi ý (dòng dưới ô nói rõ), bấm **Lưu** là đặt số đó cho tháng này. Để trống ô rồi **Lưu** là xóa KPI của tháng này. KPI toàn bộ là tổng KPI các team, không nhập riêng; RM không có KPI.

**Xóa team:**

1. Chọn team, bấm **Xóa team**.
2. Hộp **Xóa team …?** ghi "Team được xóa mềm: ẩn khỏi danh sách, dữ liệu cũ vẫn giữ; khôi phục ở Cài đặt → Thùng rác."
3. Bấm **Xóa**.

Team còn người thì không xóa được: hộp báo "Team còn nhân sự: chuyển hoặc xóa hết nhân sự trước khi xóa team." Bấm **Đóng**, chuyển từng người sang team khác (Sửa) hoặc xóa họ, rồi xóa team.

## Thêm người

![Hộp Nhân sự mới](img/08-nhan-su-moi.png)

1. Bấm **+ Nhân sự** (hoặc **+ Thêm TL** ở team chưa có TL: vai trò chọn sẵn TL).
2. **Họ tên**.
3. **Vai trò**: RM, TL, IS, BD hoặc BDM.
4. **Team**: bắt buộc với RM và TL (mặc định team đang chọn); IS, BD, BDM chọn "Không thuộc team".
5. Bấm **Thêm**.

Mỗi team chỉ một TL: thêm TL thứ hai, hộp báo "Team này đã có TL: …".

## Sửa người

Bấm **Sửa** cạnh người đó. Hộp **Sửa nhân sự** sửa được họ tên, vai trò, team; bấm **Lưu**.

- *Đổi team của RM*: chỉ số cũ của RM đi theo team mới (app không lưu lịch sử chuyển team). Lịch hẹn và HĐ vẫn tính cho đúng RM đó.
- *Đổi vai trò của RM* không được khi RM còn KH, lịch hẹn hoặc HĐ, kể cả của KH đã xóa (khôi phục KH cần RM này). Chuyển KH sang RM khác bằng **Sửa hồ sơ** KH trước; lịch hẹn và HĐ cũ vẫn giữ RM đã ghi, nên RM đã có hoạt động thường giữ nguyên vai trò.
- *Đổi người hỗ trợ thành RM* không được khi họ còn là người phối hợp hay người đánh giá kết quả của một lịch hẹn chưa xóa, vì RM không phối hợp, không đánh giá. Bỏ họ khỏi người phối hợp / người đánh giá của các lịch đó trước.

## Xóa người

1. Bấm **Sửa** cạnh người đó, rồi **Xóa nhân sự**. Nếu đã sửa họ tên, vai trò hay team mà chưa lưu, hộp hỏi trước: "Có thay đổi chưa lưu: Lưu để giữ, hoặc bỏ thay đổi để xóa nhân sự." Bấm **Lưu**, hoặc **Bỏ thay đổi và xóa nhân sự** để đi tiếp.
2. Hộp **Xóa …?** ghi vai trò và team.
3. Người không còn dữ liệu: hộp ghi "Nhân sự được xóa mềm: ẩn khỏi danh sách, dữ liệu cũ vẫn giữ; khôi phục ở Cài đặt → Thùng rác." Bấm **Xóa**.

Người còn dữ liệu thì nút Xóa tắt và hộp ghi "Chưa xóa được — … còn dữ liệu", kèm số KH đang phụ trách, số lịch hẹn và HĐ ghi cho RM này, số lịch hẹn là người phối hợp, số lịch hẹn là người đánh giá kết quả. RM đã có lịch hẹn hay HĐ thì không xóa được, vì các bản ghi đó giữ tên RM; cân nhắc giữ lại thay vì xóa. Khi có bản ghi trong số đó thuộc KH đã xóa, hộp ghi thêm tên các KH đó, dù người này còn bản ghi khác hay không, và hai cách gỡ:

- **Dọn sạch Thùng rác** xóa hẳn các bản ghi đó (xem [9. Cài đặt → Dọn sạch Thùng rác](09-cai-dat.md#dọn-sạch-thùng-rác)). Nếu mọi bản ghi của người này đều thuộc KH đã xóa, họ xóa được sau khi dọn.
- **Khôi phục KH** (ở Cài đặt → Thùng rác) chỉ gỡ được một phần. RM: đổi RM phụ trách của KH vừa khôi phục chỉ chuyển lịch hẹn **Dự kiến** (xem [4. Khách hàng](04-khach-hang.md#sửa-hồ-sơ-kh)); cuộc gặp đã có kết quả, lịch đã qua chưa ghi kết quả và HĐ vẫn giữ RM đã ghi. Người hỗ trợ: sửa được lịch đã có kết quả ở **Sửa kết quả**; người phối hợp của lịch Dự kiến / Dời lịch không đổi được, chỉ dọn sạch mới gỡ.

Xóa team hay xóa người xong, thông báo "Đã chuyển team vào Thùng rác" / "Đã chuyển nhân sự vào Thùng rác" hiện khoảng 4 giây ở giữa mép dưới cửa sổ, kèm nút **Hoàn tác**: bấm là team / người đó trở lại ngay, không hỏi lại. Sau đó, người và team đã xóa khôi phục ở [Cài đặt → Thùng rác](09-cai-dat.md#cài-đặt--thùng-rác).

[← 7. Báo cáo](07-bao-cao.md) · [9. Cài đặt →](09-cai-dat.md)
