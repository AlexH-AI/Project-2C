# 5. Hồ sơ KH

[← Mục lục](README.md)

Hồ sơ KH gom mọi thứ về một KH: KYC, dòng thời gian, hợp đồng, lịch hẹn và phân tích AI. Mở từ màn Khách hàng (bấm thẻ hoặc tên), từ chi tiết lịch hẹn (**Hồ sơ KH →**), hoặc từ Thùng rác sau khi khôi phục. **← Khách hàng** quay lại danh sách.

![Hồ sơ KH](img/05-ho-so-kh.png)

Cửa sổ rộng từ 1 440 px (cỡ mặc định của app) chia hồ sơ ba cột: **Dữ kiện KYC** và **Hợp đồng** · **Dòng thời gian** và **Lịch hẹn** · **KYC Intelligence**. Cửa sổ hẹp hơn còn hai cột, KYC Intelligence xuống cuối hồ sơ.

Đầu hồ sơ: họ tên, nhóm hiện tại và ngày vào nhóm; dòng dưới là mã KH, giới tính, ngày sinh (tuổi), RM, team, "Đã có HĐ (…)" hoặc "Chưa có HĐ" (không tính HĐ đã hủy). Các nút:

| Nút | Làm gì | Xem |
|---|---|---|
| **Sửa hồ sơ** | Sửa họ tên, RM, ngày sinh, giới tính; xóa KH | [4. Khách hàng](04-khach-hang.md#sửa-hồ-sơ-kh) |
| **Chuyển nhóm** | Đổi nhóm ngoài cuộc gặp, đóng / mở lại KH | [4. Khách hàng](04-khach-hang.md#chuyển-nhóm-tay) |
| **+ Lịch hẹn** | Đặt lịch hẹn, KH điền sẵn | [3. Lịch hẹn](03-lich-hen.md#đặt-lịch-hẹn) |
| **+ Ghi chú KYC** | Ghi điều mới biết về KH, kèm dữ kiện | [Ghi chú KYC](#ghi-chú-kyc) |

Khi đang [che tên KH](01-bat-dau.md#che-tên-kh-khi-chiếu-màn-hình), đầu hồ sơ và tiêu đề các hộp thoại ghi chữ cái đầu của tên; ghi chú, mô tả trigger, dữ kiện KYC dạng chữ, câu của KYC Intelligence và đề xuất AI trích xuất hiện "•••". Số con, năm sinh, số tiền (chữ ở ô số tiền mà app không đọc ra số, như "Vay mua nhà", thì cũng hiện "•••"), câu trả lời Có / Không và ghi chú hệ thống "Hồ sơ KH: …" vẫn hiện.

## Dữ kiện KYC

![Thẻ Dữ kiện KYC](img/05-du-kien-kyc.png)

KYC của KH gồm **ghi chú** (RM viết, chỉ thêm, không sửa / xóa; chỉ mất khi [dọn sạch Thùng rác](09-cai-dat.md#dọn-sạch-thùng-rác) xóa hẳn KH đã xóa) và **dữ kiện** (giá trị có cấu trúc RM đã xác nhận, trỏ về ghi chú nguồn). Thẻ **Dữ kiện KYC** hiện các dữ kiện còn hiệu lực:

- Dòng đầu: số hạng mục đã có trên 8 và phiên bản KYC hiện tại (ví dụ "8/8 hạng mục · v15").
- **Cổng KYC**: trạng thái cho biết KH đã đủ thông tin để phân tích AI chưa, kèm một câu giải thích:

  | Trạng thái | Câu trên màn |
  |---|---|
  | `CONFLICT_RESOLUTION` | Có mâu thuẫn ở trường cốt lõi: cần làm rõ trước khi phân tích. |
  | `KYC_INSUFFICIENT` | Cần chăm sóc, KYC thêm thông tin khách hàng |
  | `PROFILE_DISCOVERY` | Đủ thông tin tối thiểu; nên khám phá thêm các hạng mục còn thiếu. |
  | `PAIN_POINT_ANALYSIS` | Đủ dữ kiện để phân tích nhu cầu. |

- 8 hạng mục: Danh tính / tuổi, Gia đình, Nghề nghiệp / nguồn thu, Tài sản / AUM, Mục tiêu & mốc thời gian, Khẩu vị rủi ro, Bảo vệ hiện có, Mối quan tâm. Mỗi hạng mục ghi "đã có" (✓) hoặc "thiếu" (○).
- Mỗi dữ kiện ghi trường, giá trị, **mã F** (F1, F2…) và ngày xác nhận. Mã F là tên ngắn của dữ kiện, phân tích AI dùng nó để trỏ về bằng chứng (xem [6. KYC Intelligence](06-ai.md#bằng-chứng-và-mức-bằng-chứng)).
- Năm sinh và giới tính có chữ "sửa ở hồ sơ KH": hai trường này lấy từ hồ sơ, chỉ sửa bằng **Sửa hồ sơ**.
- **Câu hỏi gợi ý**: bấm để mở các câu nên hỏi KH cho hạng mục còn thiếu.

## Ghi chú KYC

![Hộp Ghi chú KYC](img/05-ghi-chu-kyc.png)

1. Bấm **+ Ghi chú KYC**.
2. **Ghi chú**: điều mới biết về KH. Không sửa được sau khi lưu.
3. **Ngày ghi nhận**: mặc định hôm nay.
4. **Dữ kiện từ ghi chú này** (không bắt buộc): chọn **Trường** (thay cho "Chọn trường"), điền **Giá trị**, bấm **Thêm dữ kiện**. Thêm được nhiều dữ kiện; **Bỏ** để gỡ một dữ kiện chưa lưu.
5. Nếu trường đã có giá trị, chọn ở **Trường đã có giá trị**:
   - **Cập nhật**: giá trị mới thay giá trị đang có (giá trị cũ thành cũ).
   - **Đánh dấu mâu thuẫn**: chưa rõ giá trị nào đúng, giữ mọi giá trị tới khi [giải quyết](#mâu-thuẫn).
6. Cuối hộp cho biết kết quả: "Sau khi lưu: KYC v…" (dữ kiện đổi → phiên bản KYC mới) hoặc "Chỉ thêm ghi chú, không tạo phiên bản KYC." Đổi trường cốt lõi (năm sinh, tình trạng hôn nhân, số con, tổng tài sản, mục tiêu chính) tự đánh dấu "thay đổi quan trọng"; trường khác thì bạn tự chọn **Đánh dấu là thay đổi quan trọng — nên phân tích AI lại** khi cần.
7. Bấm **Lưu ghi chú**.

Ghi chú lưu xong hiện ở Dòng thời gian, có nút **AI trích xuất** để AI đề xuất dữ kiện từ chữ của ghi chú (xem [6. KYC Intelligence](06-ai.md#ai-trích-xuất)).

Từ hộp Kết quả cuộc gặp, **+ Ghi chú KYC từ cuộc gặp này** mở hộp này với chữ và ngày của cuộc gặp điền sẵn.

## Mâu thuẫn

Mâu thuẫn là hai dữ kiện đã xác nhận cùng trường, khác giá trị, đều còn hiệu lực. Thẻ Dữ kiện KYC ghi **Mâu thuẫn cốt lõi** (ở trường cốt lõi, chặn phân tích AI, cổng KYC là `CONFLICT_RESOLUTION`) hoặc **Mâu thuẫn phụ** (chỉ cảnh báo, AI vẫn chạy).

Để giải quyết:

1. Bấm **Giải quyết** cạnh trường mâu thuẫn.
2. Ở hộp **Giải quyết · …**, chọn **Giá trị đúng**. Giá trị còn lại thành cũ; ghi chú gốc giữ nguyên.
3. Hộp cho biết phiên bản KYC và cổng KYC sau khi lưu. Bấm **Giải quyết**.

Không giá trị nào đúng? Thêm ghi chú KYC mới với giá trị đúng (chọn **Cập nhật**): xác nhận giá trị mới cũng giải quyết mâu thuẫn.

## Dòng thời gian

Thẻ **Dòng thời gian** xếp mọi việc của KH, mới nhất ở trên. Nút **Tất cả / KYC / Lịch hẹn** ở đầu thẻ lọc theo loại: **KYC** chỉ còn ghi chú và phiên bản KYC, **Lịch hẹn** chỉ còn lịch hẹn; chuyển nhóm chỉ hiện ở **Tất cả**.

- **Lịch hẹn lần …**: ngày giờ và trạng thái, ghi chú cuộc gặp, việc tiếp theo; người phối hợp (vai trò) nếu có. **Hẹn tiếp →** đặt lần gặp kế tiếp (xem [3. Lịch hẹn](03-lich-hen.md#hẹn-tiếp)).
- Chuyển nhóm: nhóm cũ → nhóm mới, ghi "tạo KH", "chuyển tay · không tính RF", "sau cuộc gặp · tính 1 RF" (cuộc gặp đưa KH từ N4 / N3 lên N2 / N1) hoặc "sau cuộc gặp · không tính RF" (các lần chuyển khác sau cuộc gặp, ví dụ N4 → N3, N2 → N1).
- **Cập nhật KYC** *ngày*: một ghi chú cùng phiên bản KYC mà dữ kiện của nó tạo ra trong ngày ghi chú, với dòng "+ F3, F4 · kyc v2" (mã F của các dữ kiện, như ở thẻ Dữ kiện KYC). Phiên bản có thay đổi quan trọng (đổi trường cốt lõi hoặc được đánh dấu) có nhãn "thay đổi quan trọng"; kyc v1 luôn có nhãn này. Mỗi lần lưu dữ kiện riêng trong ngày đó (ví dụ **Xác nhận** đề xuất của AI trích xuất) thêm một dòng "+ F… · kyc v…".
- **Ghi chú KYC** (ghi chú không tạo phiên bản) và **Ghi chú hệ thống** (ghi chú app tự ghi từ hồ sơ KH mà không tạo phiên bản, ví dụ đổi ngày sinh nhưng cùng năm; có tạo phiên bản thì ghi chú "Hồ sơ KH: …" nằm ở dòng **Cập nhật KYC**). Ghi chú do bạn ghi, có dữ kiện hay không, đều có nút **AI trích xuất**; ghi chú hệ thống thì không.
- **Cập nhật KYC** không kèm ghi chú: phiên bản lưu ngoài ngày của ghi chú, như khi giải quyết mâu thuẫn ("kyc v…") hay khi xác nhận hôm nay đề xuất của AI cho một ghi chú cũ ("+ F… · kyc v…").

## Hợp đồng

Thẻ **Hợp đồng** liệt kê HĐ của KH. Mỗi HĐ có hai bước: **Đã nộp** (KH đã đóng phí, có FYP nộp) → **Đã phát hành** (có ngày phát hành, FYP phát hành). HĐ đã phát hành mà KH hủy thì ghi thêm [ngày hủy](#hủy-hđ): dòng của HĐ ghi **Đã hủy** kèm ngày, FYP phát hành gạch ngang, và đầu thẻ đếm riêng, ví dụ "1 HĐ · 1 đã hủy".

### Ghi HĐ nộp

![Hộp Hợp đồng mới · đã nộp](img/05-hop-dong-moi.png)

1. Bấm **+ Hợp đồng**.
2. **RM · HĐ tính cho RM này**: mặc định RM phụ trách KH; chỉ chọn được lúc tạo HĐ.
3. **Ngày nộp** và **FYP nộp** (phí năm đầu; gõ như `800tr`, `1.2 tỷ`; luật dấu như ô case size ở [3. Lịch hẹn](03-lich-hen.md#ghi-kết-quả-cuộc-gặp)). FYP tối đa 100 tỷ đồng. Hộp nhắc case size dự kiến của cuộc gặp gần nhất để tham khảo, không tự điền.
4. Bấm **Lưu HĐ**.

### Phát hành HĐ

1. Ở dòng HĐ đã nộp, bấm **Phát hành**.
2. **Ngày phát hành** (không trước ngày nộp). **FYP phát hành** mặc định bằng FYP nộp, sửa tay được.
3. Bấm **Phát hành**.

HĐ nộp tháng này mà phát hành tháng sau thì vẫn tính nộp vào tháng nộp, tính phát hành (Doanh số) vào tháng phát hành; hộp ghi rõ điều này.

### Hủy HĐ

Chỉ HĐ đã phát hành mới có nút **Hủy HĐ**.

1. Ở dòng HĐ, bấm **Hủy HĐ**.
2. **Ngày hủy**: mặc định hôm nay; không trước ngày phát hành, không sau hôm nay. **FYP hủy** luôn bằng FYP phát hành, không nhập riêng.
3. Khung **Ảnh hưởng chỉ số** cho biết Doanh số của tháng có ngày hủy giảm bao nhiêu và "+1 HĐ hủy". Số HĐ phát hành và FYP phát hành của tháng phát hành không đổi.
4. Bấm **Hủy HĐ**. Thông báo "Đã hủy HĐ" hiện ở giữa mép dưới cửa sổ.

Hủy nhầm hay sai ngày: bấm **Sửa** ở dòng HĐ đã hủy, sửa **Ngày hủy** hoặc bấm **Bỏ hủy**, rồi **Lưu**. Bỏ hủy thì HĐ trở lại Đã phát hành, app không giữ dấu vết của lần hủy. Nhóm của KH không đổi khi hủy hay bỏ hủy.

### Sửa, xóa HĐ

- Bấm **Sửa** ở dòng HĐ. Hộp **Sửa HĐ · …** cho sửa ngày nộp, FYP nộp và, với HĐ đã phát hành, ngày phát hành, FYP phát hành (RM của HĐ không đổi được). Khung **Ảnh hưởng chỉ số** cho biết FYP nộp / FYP phát hành của tháng nào tăng / giảm bao nhiêu. Dời ngày nộp hay ngày phát hành sang tháng khác thì HĐ chuyển sang tháng mới: FYP rời tháng cũ, và khung thêm một dòng số HĐ, ví dụ "tháng 08/2026: −1 HĐ nộp · tháng 09/2026: +1 HĐ nộp". Bấm **Lưu**.
- Muốn xóa: trong hộp Sửa HĐ bấm **Xóa HĐ…**, rồi **Xóa HĐ**. HĐ không còn tính vào FYP nộp / phát hành của RM; nhóm của KH không đổi. Thông báo "Đã chuyển HĐ vào Thùng rác" có nút **Hoàn tác** trong khoảng 4 giây: bấm là HĐ trở lại ngay. Xóa mềm: sau đó khôi phục ở **Cài đặt → Thùng rác** (xem [9. Cài đặt](09-cai-dat.md#cài-đặt--thùng-rác)).

## Lịch hẹn của KH

Thẻ **Lịch hẹn** liệt kê mọi lịch của KH. Mỗi lịch hôm nay hoặc đã qua có nút **Hẹn tiếp** (tạo lịch hẹn tiếp theo, điền sẵn từ lịch đó). Lịch của năm khác ghi đủ ngày, giờ ở dòng dưới. Cột Kết quả ghi chuyển nhóm của cuộc gặp, "RF" tô màu nhấn khi cuộc gặp tính RF (ví dụ "N3 → N2 · RF"), nhóm giữ nguyên ("Giữ N3") hoặc trạng thái. Ghi chú dài bị cắt một dòng; người phối hợp xem ở Dòng thời gian.

## KYC Intelligence

Thẻ **KYC Intelligence** (cột phải; cửa sổ hẹp hơn 1 440 px thì ở cuối hồ sơ) chạy và hiện phân tích AI của KH. Cách dùng ở [6. KYC Intelligence](06-ai.md).

[← 4. Khách hàng](04-khach-hang.md) · [6. KYC Intelligence →](06-ai.md)
