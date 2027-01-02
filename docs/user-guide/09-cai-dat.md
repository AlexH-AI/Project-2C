# 9. Cài đặt

[← Mục lục](README.md)

Màn **Cài đặt** (nhóm Quản lý ở sidebar) có bốn mục ở khung trái: **Ngôn ngữ / Language**, **Dữ liệu**, **AI**, **Thùng rác**. Mở màn là vào sẵn mục Dữ liệu.

## Cài đặt → Ngôn ngữ / Language

![Cài đặt → Ngôn ngữ / Language, bản web](img/09-cai-dat-ngon-ngu.png)

Chọn ngôn ngữ của giao diện: **Tiếng Việt** hay **English**. Tên mục viết bằng cả hai ngôn ngữ ở cả hai giao diện, nên lỡ chọn nhầm vẫn tìm thấy. Thẻ đang dùng có viền vàng, dấu tích và chữ "đang dùng".

Bấm thẻ kia là đổi ngay, không có nút Lưu: app ghi xong các thay đổi đang chờ, tải lại giao diện bằng ngôn ngữ mới rồi trở về mục này. Dữ liệu và tiền tệ không đổi: dữ liệu VNĐ ở giao diện English vẫn ghi "VNĐ", chỉ chữ đơn vị đổi (tỷ thành Bil, tr thành Mil). Phân tích AI làm sau đó theo ngôn ngữ mới, phân tích cũ giữ nguyên (xem [6. KYC Intelligence](06-ai.md)). Lựa chọn nhớ theo máy, không nằm trong file backup: nhập backup của máy khác không đổi ngôn ngữ của máy này.

Tiếng Việt chỉ đi với dữ liệu VNĐ. Dữ liệu dùng tiền tệ khác thì thẻ **Tiếng Việt** mờ, không bấm được, và ghi lý do.

App không đổi và hiện khối **Chưa đổi được ngôn ngữ** khi:

- **Còn việc đang chạy** (xuất Excel, sao lưu, phân tích AI, AI trích xuất, kiểm tra kết nối AI): tải lại lúc này thì việc bị bỏ dở. Khối báo nêu tên việc. Việc xong thì khối báo tự mất; bấm lại thẻ.
- **Còn thay đổi chưa ghi được vào file** (bản máy tính): bấm **Thử lại** ở dải cảnh báo đầu màn; khi chân thanh bên ghi "Đã lưu" thì bấm lại thẻ.
- **Máy không cho app lưu lựa chọn**: giao diện giữ như cũ.

Một lần **Phân tích bằng ChatGPT web** đang mở không chặn việc này: nó mất ngay khi rời hồ sơ KH.

Bản web không ghi file, nên đổi ngôn ngữ đưa dữ liệu về bộ mẫu.

## Cài đặt → Dữ liệu

![Cài đặt → Dữ liệu, bản web](img/09-cai-dat-du-lieu.png)

Ảnh chụp từ bản web. Bản máy tính có thêm vài dòng về file, ghi ở dưới.

### File dữ liệu

Thẻ **File dữ liệu** (kèm phiên bản schema của app):

- **Nội dung**: số team, nhân sự, KH, lịch hẹn, HĐ đang có (không tính bản ghi đã xóa).
- (bản máy tính) **Vị trí**: đường dẫn thật của file dữ liệu `project2c.db` trên máy này, theo nền tảng và chế độ. Ví dụ bản cài Windows: `C:\Users\<tên người dùng>\AppData\Local\com.heritas.lcrm\project2c.db`; chế độ portable: `…\Project2C-data\project2c.db` cạnh exe; macOS: `/Users/<tên người dùng>/Library/Application Support/com.heritas.lcrm/project2c.db`.
- (bản máy tính) **Lưu lần cuối**: giờ và cỡ file của lần lưu gần nhất ("—" khi chưa lưu lần nào từ lúc mở app).
- (bản máy tính) **Backup tự động**: "Mỗi lần mở app · giữ 10 bản mới nhất ở" kèm đường dẫn thật của thư mục `backups`, tên bản mới nhất và nút **Mở thư mục** (mở thư mục đó trong File Explorer trên Windows, Finder trên macOS).
- Bản web ghi "Bản web — dữ liệu chỉ trong trình duyệt, mất khi tải lại trang".

Thư mục dữ liệu theo từng nền tảng và chế độ giải thích ở [1. Bắt đầu → Nơi để dữ liệu](01-bat-dau.md#nơi-để-dữ-liệu-bản-máy-tính).

### Tiền tệ của dữ liệu

Thẻ **Tiền tệ của dữ liệu** chỉ để xem: mã tiền tệ (vd. VNĐ), tên ("Việt Nam Đồng") và cách app viết số tiền ("Cách viết: 3,000,000 VNĐ · 1.9 tỷ"). Tiền tệ được chọn một lần ở thiết lập ban đầu, không đổi được, và app không quy đổi tỷ giá. Muốn dùng tiền tệ khác: [Thiết lập lại từ đầu](#thiết-lập-lại-từ-đầu).

### Xuất backup

Bấm **Xuất backup**. App ghi toàn bộ dữ liệu, kể cả bản ghi đã xóa mềm (Thùng rác) và cài đặt AI, vào một file `.p2cbackup`:

- (bản máy tính) File nằm trong thư mục `exports` của thư mục dữ liệu. App báo "Đã xuất backup: … · …" (đường dẫn, cỡ file) kèm nút **Mở thư mục**.
- Bản web: file tải về thư mục tải xuống của trình duyệt.

Trong lúc xuất, nút ghi "Đang xuất…" và viên "Lưu ý" trên thanh công cụ ghi "Đang sao lưu". App vẫn dùng được, sang mục hay màn khác cũng được: **Chọn file…** và **Nạp lại…** chờ tới khi xuất xong, và kết quả hiện ở Dữ liệu khi bạn quay lại. Không xuất được: Dữ liệu ghi lý do, viên "Lưu ý" đỏ "Sao lưu không xong · bấm để thử lại"; sửa lỗi rồi bấm viên để xuất lại, hay bấm × **Bỏ qua** ngay sau viên (xem [1. Bắt đầu](01-bat-dau.md#sidebar-và-góc-nhìn)). Dữ liệu lớn hơn 100 MB thì app không xuất (file đó sẽ không nhập lại được) và chỉ tới bản `.db` trong thư mục `backups`: bản mới nhất là dữ liệu lúc mở app, hay ngay trước lần thay dữ liệu gần nhất (nhập backup, nạp lại, thiết lập lại từ đầu, dọn sạch Thùng rác), nên đóng rồi mở lại app để có bản của dữ liệu hiện tại; dùng bản đó bằng cách chép thành `project2c.db` của thư mục dữ liệu khi app đã đóng.

API key OpenCode không nằm trong backup.

### Nhập backup

Nhập backup **thay toàn bộ** dữ liệu hiện tại bằng dữ liệu trong file, không gộp.

1. Bấm **Chọn file…** ở dòng **Nhập backup**, chọn file `.p2cbackup`. Nút ghi "Đang đọc file…" trong lúc đọc.
2. Hộp **Thay toàn bộ dữ liệu?** cho so sánh:
   - **Xuất lúc**: thời điểm file được xuất.
   - **Phiên bản**: schema của file. File từ bản app cũ hơn vẫn nhập được: "app tự nâng cấp dữ liệu sau khi nhập".
   - **Trong file** và **Hiện tại**: số team, nhân sự, KH, lịch hẹn, HĐ.
   - Cảnh báo "Mọi thay đổi sau … sẽ mất khỏi app" (ngày giờ xuất của file).
3. (bản máy tính) Bấm **Backup rồi thay dữ liệu**: app chép dữ liệu hiện tại vào thư mục `backups` của thư mục dữ liệu trước, rồi mới thay. Bản web bấm **Thay dữ liệu**.
4. Xong, app báo "Đã nhập backup xuất lúc …", bản máy tính kèm tên file backup vừa tạo.

Bấm **Hủy** để thôi, dữ liệu không đổi.

App từ chối file không đúng, hộp **Không nhập được file** nêu lý do; dữ liệu hiện tại không bị đổi:

| Lý do | Làm gì |
|---|---|
| File tạo từ bản app mới hơn | Cập nhật app rồi nhập lại |
| File lớn hơn 100 MB, app không đọc | File có thể là backup của dữ liệu lớn mà app chưa nhập được từ file `.p2cbackup`. (bản máy tính) Chuyển dữ liệu đó bằng bản `.db`: ở máy đã xuất file, đóng rồi mở lại app để có bản của dữ liệu hiện tại, lấy bản mới nhất trong thư mục `backups` của thư mục dữ liệu; đóng app ở máy này, rồi chép bản đó thành `project2c.db` của thư mục dữ liệu ở máy này (các bước ở [10. Khi có lỗi → Mở lại từ backup](10-su-co.md#mở-lại-từ-backup)). Cách này **thay toàn bộ** dữ liệu đang có ở máy này, và app không sao lưu trước như khi nhập: muốn giữ `project2c.db` cũ thì đổi tên nó trước khi chép |
| File hỏng hoặc không phải backup Heritas L-CRM | Chỉ nhận file `.p2cbackup` do Heritas L-CRM xuất. File từng được mở rồi lưu lại bằng chương trình khác cũng có thể bị từ chối: hãy dùng file xuất gốc |
| File dùng tiền tệ khác dữ liệu đang mở (hộp nêu cả hai) | Một bộ dữ liệu chỉ có một tiền tệ. Bấm **Thiết lập lại…** ngay trong hộp ([Thiết lập lại từ đầu](#thiết-lập-lại-từ-đầu)), chọn tiền tệ của file ở bước Tiền tệ, rồi chọn file này ở bước Dữ liệu |

App báo "Chưa nhập được backup. Dữ liệu hiện tại không bị đổi." (ở thiết lập: "Chưa đọc được file") thì lỗi ở máy, không phải ở file: giữ file lại. Báo ngay sau khi chọn file: thường do máy thiếu bộ nhớ, hay file không đọc được nữa (đã xóa, ổ đã rút); đóng bớt chương trình rồi chọn lại file. (bản máy tính) Vẫn báo vậy thì đóng app, mở lại rồi thử lần nữa; báo sau khi bấm nút thay dữ liệu thì xem thêm ổ đĩa còn chỗ và thư mục `backups` có ghi được không. Ở thiết lập, thiếu bộ nhớ đúng lúc bấm **Bắt đầu** thì app báo "Chưa tạo được bộ dữ liệu", và dòng "Chi tiết kỹ thuật" ghi lỗi bộ nhớ (vd. `out of memory`), không phải lỗi ổ đĩa: đóng bớt chương trình rồi bấm lại.

Trong lúc đang nhập, app không nhận thay đổi khác (xem [10. Khi có lỗi](10-su-co.md#đang-thay-toàn-bộ-dữ-liệu)).

*Làm trên hai máy:* xuất ở máy đang dùng trước khi rời máy, nhập ở máy kia. *Bản nhập sau thắng*: nhập đè mất các thay đổi chưa xuất của máy bị nhập (bản máy tính vẫn còn bản trước khi nhập trong thư mục `backups`). Xem [Làm trên hai máy](README.md#làm-trên-hai-máy).

### Nạp lại dữ liệu giả lập

Thẻ **Thay toàn bộ dữ liệu** có hai dòng: **Nạp lại dữ liệu giả lập** và [Thiết lập lại từ đầu](#thiết-lập-lại-từ-đầu).

![Hộp Nạp lại dữ liệu giả lập?](img/09-nap-lai.png)

Xóa dữ liệu hiện tại và tạo lại dữ liệu giả lập: 3 team × 10 RM, khoảng 12 tháng tính tới hôm nay.

1. Bấm **Nạp lại…**.
2. Hộp **Nạp lại dữ liệu giả lập?** ghi số KH, lịch hẹn, HĐ sắp bị thay và ngày neo của dữ liệu mới. (bản máy tính) App backup file dữ liệu vào thư mục `backups` của thư mục dữ liệu trước.
3. Gõ đúng `NẠP LẠI` vào ô "Gõ NẠP LẠI để xác nhận".
4. (bản máy tính) Bấm **Backup rồi nạp lại**; bản web bấm **Nạp lại**.

Muốn lấy lại dữ liệu trước khi nạp lại (bản máy tính): đóng app, chép bản backup trong thư mục `backups` thành `project2c.db` của thư mục dữ liệu (cách làm ở [10. Khi có lỗi → Mở lại từ backup](10-su-co.md#mở-lại-từ-backup)).

### Thiết lập lại từ đầu

Bắt đầu lại như người dùng mới, với một bộ dữ liệu mới hoàn toàn: chọn lại ngôn ngữ, tiền tệ và dữ liệu (trắng, dữ liệu mẫu hay một file backup). Đây là cách duy nhất để đổi tiền tệ.

![Hộp Thiết lập lại từ đầu?, bản web](img/09-thiet-lap-lai.png)

1. Bấm **Thiết lập lại…** (dòng **Thiết lập lại từ đầu** của thẻ **Thay toàn bộ dữ liệu**, hay nút trong hộp **Không nhập được file** của một backup khác tiền tệ).
2. Hộp **Thiết lập lại từ đầu?** ghi số KH và tiền tệ của dữ liệu đang dùng, rồi bốn điều: (bản máy tính) app ghi xong các thay đổi đang chờ rồi sao lưu dữ liệu đang dùng vào thư mục `backups` trước; dữ liệu đang dùng còn nguyên cho tới khi thiết lập xong, thoát giữa chừng thì lần mở sau vẫn là dữ liệu này; bộ dữ liệu mới không mang theo cài đặt AI (nhà cung cấp, model); API key OpenCode nằm trong kho key của máy nên không bị xóa (muốn xóa: Cài đặt → AI).
3. Gõ đúng `THIẾT LẬP LẠI` (giao diện English: `START OVER`), bấm **Sao lưu rồi thiết lập lại** (bản web: **Thiết lập lại**).
4. App mở ba bước của [thiết lập ban đầu](01-bat-dau.md), bước 1 chọn sẵn ngôn ngữ đang dùng. Dải **Đang thiết lập lại từ đầu** ở đầu mọi bước nhắc dữ liệu đang dùng còn nguyên tới khi bấm **Bắt đầu**, kèm tên bản sao lưu vừa tạo (bản máy tính). Ghi lại tên đó **trước khi bấm Bắt đầu**, phòng khi cần lấy lại dữ liệu cũ: bấm rồi thì dải nhắc mất.
5. Bấm **Bắt đầu**: app thay file dữ liệu bằng bộ dữ liệu mới, rồi mở lại bằng ngôn ngữ đã chọn, ở Tổng quan.

Đổi ý trước khi bấm **Bắt đầu**: bấm **Quay về dữ liệu đang dùng** ở dải nhắc, app trở lại như trước, không gì thay đổi (ngoài bản sao lưu đã tạo).

Muốn lấy lại dữ liệu cũ sau khi đã bấm **Bắt đầu** (bản máy tính): bản sao lưu vẫn ở trong thư mục `backups`, làm theo [10. Khi có lỗi → Mở lại từ backup](10-su-co.md#mở-lại-từ-backup) với đúng bản đã ghi tên ở bước 4. Đừng chọn bản có số lớn nhất: app tự mở lại ngay sau khi thiết lập xong và sao lưu luôn dữ liệu mới, nên số lớn nhất là dữ liệu mới. Không ghi tên thì lấy bản có số ngay dưới số lớn nhất, nếu từ lúc đó chưa mở lại app lần nào. Nên làm sớm: app chỉ giữ 10 bản mới nhất.

Lần lưu gần nhất bị lỗi thì app không nhập backup, không nạp lại, không thiết lập lại ("…backup sẽ thiếu các thay đổi đó. Bấm "Thử lại" ở dải cảnh báo đầu màn…"). Xử lý lỗi lưu, bấm **Thử lại** ở dải cảnh báo, lưu được rồi thì làm lại (xem [1. Bắt đầu](01-bat-dau.md#khi-app-chưa-lưu-được-bản-máy-tính)).

## Cài đặt → AI

![Cài đặt → AI, bản web](img/09-cai-dat-ai.png)

### Provider & model

Thẻ **Provider & model** lưu ngay khi đổi và đi theo backup.

- **Provider**: **Mock** (câu mẫu cố định, không gọi mạng, chỉ để thử app) hoặc **OpenCode** (gọi model thật, chỉ có trong bản máy tính). Cách dùng AI ở [6. KYC Intelligence](06-ai.md).
- (bản máy tính) **Gói OpenCode** (chỉ hiện khi chọn OpenCode): **Gói Go** (trả theo tháng, có giới hạn dùng) hoặc **Credit** (trừ vào số dư credit, xem số dư trên dashboard OpenCode). Cùng một API key, cùng danh sách model.
- **Model**: chọn trong danh sách cố định của app; model mặc định ghi "· mặc định". Chỉ dùng khi chọn OpenCode.
- **Mức suy luận**: **Mặc định**, **Thấp**, **Vừa**, **Cao**. Model chưa được kiểm với mức suy luận thì app dùng Mặc định.

Cài đặt đã lưu không hợp lệ (ví dụ nhập backup có model không còn trong danh sách) thì thẻ báo đang dùng mặc định; chọn lại để lưu, kể cả bấm lại lựa chọn đang chọn (bản web chỉ có Mock).

### API key OpenCode (bản máy tính)

Bản web ghi "Chỉ có trong app trên máy tính."

1. Lấy key trên trang OpenCode.
2. Dán vào ô **Key** (đã có key thì ô **Key mới**, để thay key cũ).
3. Bấm **Lưu key**. App báo "Đã lưu key." Lưu không được thì app báo "Key chưa được lưu. Thử lại; nếu vẫn lỗi, kiểm tra …", với tên kho key của máy.

Key lưu trong kho key của hệ điều hành trên máy này: không vào file dữ liệu, không vào backup, không bao giờ hiện lại. Mỗi máy nhập key riêng. Đầu thẻ ghi **Đã có key** hoặc **Chưa có key**. Câu dưới ô key ghi tên kho theo nền tảng:

| Nền tảng | Kho key | Ghi chú |
|---|---|---|
| Windows | Windows Credential Manager | Theo người dùng Windows |
| macOS | Keychain của macOS: Keychain đăng nhập (login), mục `Project-2C`, tài khoản `opencode-go` | Sau mỗi bản app mới, lần đầu app đọc key thì macOS hỏi mật khẩu đăng nhập của máy (xem [1. Bắt đầu → Keychain hỏi mật khẩu sau mỗi bản mới](01-bat-dau.md#keychain-hỏi-mật-khẩu-sau-mỗi-bản-mới)). Ô tìm của Keychain Access trên macOS 27.2 không ra mục này; muốn xem mục có trong Keychain không, chạy trong Terminal `security find-generic-password -s "Project-2C"` (lệnh không in key) |

**Xóa key:** bấm **Xóa key…**. Hộp **Xóa API key OpenCode?** ("chỉ trên máy này") cho biết sau khi xóa, Phân tích và AI trích xuất với OpenCode báo chưa có key tới khi nhập key mới; lịch sử phân tích không đổi. Bấm **Xóa key**, hoặc **Hủy**.

### Kiểm tra kết nối

Bấm **Kiểm tra kết nối** để thử key và gói đang chọn. App chỉ gửi một tin thử cố định, không có dữ liệu KH. Được thì báo "Kết nối được" kèm gói và model; không được thì báo lỗi như ở [10. Khi có lỗi](10-su-co.md#lỗi-ai-thường-gặp). Đổi provider, gói hay model thì kết quả cũ mất; bấm kiểm tra lại. Với Mock: "Mock chạy trong app, không cần kết nối."

### Dữ liệu gửi đi

Thẻ cuối ghi rõ app gửi gì khi Phân tích, AI trích xuất, ChatGPT web và Kiểm tra kết nối (xem [6. KYC Intelligence](06-ai.md#dữ-liệu-gửi-đi)).

## Cài đặt → Thùng rác

![Cài đặt → Thùng rác với một lịch hẹn đã xóa](img/09-cai-dat-thung-rac.png)

KH, lịch hẹn, HĐ, nhân sự và team khi xóa là **xóa mềm**: ẩn khỏi danh sách và chỉ số nhưng vẫn còn trong dữ liệu. Thùng rác liệt kê các bản ghi đó để khôi phục. Thùng rác không tự dọn; nút **Dọn sạch Thùng rác…** xóa hẳn mọi bản ghi ở đây không còn được dùng (xem [Dọn sạch Thùng rác](#dọn-sạch-thùng-rác)). Xuất backup mang theo cả Thùng rác, nhập backup / nạp lại thay cả Thùng rác. Ghi chú KYC không xóa riêng được nên không nằm ở đây; dọn sạch xóa hẳn cả ghi chú KYC của KH đã xóa.

Thùng rác không theo góc nhìn: luôn hiện mọi bản ghi đã xóa.

Khi đang [che tên KH](01-bat-dau.md#che-tên-kh-khi-chiếu-màn-hình), tên KH ở cột Bản ghi, cột Thuộc, dòng "Khôi phục KH … trước.", hộp khôi phục và dòng "Đã khôi phục KH …" ghi chữ cái đầu; ô tìm vẫn tìm theo tên thật. Không có bản ghi khớp thì câu "Đang lọc" ghi "•••" thay cho tên vừa gõ.

### Tìm bản ghi

- Ô **Loại bản ghi**: **Tất cả**, **KH**, **Lịch hẹn**, **HĐ**, **Nhân sự**, **Team**, mỗi loại có số đếm.
- Ô "Tìm theo tên KH, nhân sự, team…": lịch hẹn và HĐ tìm theo tên KH.

Bảng **Bản ghi đã xóa**, mới xóa nhất ở trên:

| Cột | Ghi gì |
|---|---|
| **Loại** | KH, Lịch hẹn, HĐ, Nhân sự, Team |
| **Bản ghi** | KH: tên, nhóm, số bản ghi sẽ hiện lại ("khôi phục kèm … lịch hẹn · … HĐ · … ghi chú KYC"), thêm mã KH ở đầu dòng này khi Thùng rác còn một KH khác cùng tên, cùng nhóm, hoặc khi một lịch hẹn / HĐ trong Thùng rác nêu KH kèm mã (có KH khác trùng tên). Lịch hẹn: ngày giờ, trạng thái / kết quả. HĐ: "Nộp …" kèm FYP nộp và nhãn trạng thái ("Đã nộp", "Đã phát hành" hay "Đã hủy …"). Nhân sự: tên, vai trò. Team: tên |
| **Thuộc** | KH, RM, team của bản ghi; bản ghi cha cũng đã xóa thì ghi "(đã xóa)" |
| **Xóa lúc** | Ngày giờ xóa, tới giây khi các bản ghi trùng tên xóa trong cùng một phút |

Thùng rác trống thì bảng chỉ còn dòng tiêu đề cột, dưới ghi "Thùng rác trống". Lọc hay tìm mà không ra dòng nào thì bảng ghi "Không có bản ghi đã xóa nào khớp." kèm điều kiện đang lọc; bấm **Bỏ lọc** để thấy lại mọi bản ghi.

### Khôi phục

1. Bấm **Khôi phục…** ở dòng cần khôi phục.
2. Hộp **Khôi phục …?** cho biết điều sẽ xảy ra:
   - **KH**: nhóm, RM, và mục **Hiện lại cùng KH**: số lịch hẹn (đã gặp, lần tính RF), HĐ, ghi chú KYC, phân tích AI. Lịch hẹn / HĐ đã xóa riêng trước khi xóa KH vẫn ở Thùng rác, khôi phục riêng sau.
   - **Lịch hẹn** Đã gặp đã chuyển nhóm KH (lúc xóa, app hủy chuyển nhóm đó): kết quả và nhóm sau cuộc gặp, nhóm KH hiện tại, rồi một trong hai:
     - "Nhóm KH: … → … từ …": app ghi lại chuyển nhóm của cuộc gặp vào đúng ngày cuộc hẹn, và cho biết có tính RF không.
     - "Nhóm KH giữ …": KH đã ở nhóm sau cuộc gặp ngay trong ngày cuộc hẹn nên không ghi thêm chuyển nhóm; cuộc hẹn này không tính RF. KH tới nhóm đó vào ngày sau thì lịch không khôi phục được (nhóm KH đã đổi sau ngày cuộc hẹn).
   - **Lịch hẹn** Đã gặp giữ nguyên nhóm (hộp xóa đã ghi "Cuộc hẹn này không đổi nhóm KH"): kết quả và nhóm sau cuộc gặp, rồi "Không đổi nhóm KH". Lịch về đúng như lúc xóa, kể cả khi nhóm KH đã đổi sau đó. Chỉ bị chặn khi nhóm của chính ngày cuộc hẹn đã đổi trong lúc lịch nằm ở Thùng rác (vd. đã xóa một cuộc gặp trước đó có chuyển nhóm).
   - **Lịch hẹn** khác (Dự kiến, Hủy, Không đến…): "Không đổi nhóm KH". Lịch Dự kiến đã qua ngày hiện lại ở nhóm "Chưa ghi kết quả".
   - **HĐ**: ngày nộp, FYP nộp, ngày và FYP phát hành nếu có; HĐ đã hủy ghi thêm ngày hủy, khôi phục xong vẫn là đã hủy.
   - **Nhân sự**, **Team**: vai trò, team. Khôi phục team chưa kèm thành viên: khôi phục từng người sau.
3. Bấm **Khôi phục**.

Xong, dòng biến khỏi bảng và app báo "Đã khôi phục …" kèm nút **Mở hồ sơ** (KH, lịch hẹn, HĐ) hoặc **Mở Team & nhân sự** (nhân sự, team). Thùng rác còn bản ghi trùng tên thì câu này nêu thêm điều phân biệt: mã hay nhóm của KH, vai trò · team của nhân sự, lúc xóa của team.

Khôi phục không kéo theo bản ghi khác: mỗi bản ghi khôi phục riêng.

Ngay sau khi xóa một bản ghi ở màn của nó, thông báo "Đã chuyển … vào Thùng rác" có nút **Hoàn tác** trong khoảng 4 giây: bấm là bản ghi trở lại ngay, không qua hộp **Khôi phục …?**. Hết thông báo thì khôi phục ở đây, và app luôn hỏi trước như trên.

### Khi không khôi phục được

Khi bản ghi cần một bản ghi khác đã xóa hoặc đã đổi, nút **Khôi phục…** tắt và dòng ghi lý do, nêu tên bản ghi chặn và việc cần làm trước. Ví dụ:

| Lý do trên màn | Làm gì |
|---|---|
| "Khôi phục KH … trước." | Khôi phục KH (cũng trong Thùng rác), rồi khôi phục lịch hẹn / HĐ |
| "RM … đã xóa — khôi phục RM trước." | Khôi phục RM ở loại Nhân sự trước |
| "… nay là TL, không phụ trách KH được — đổi lại vai trò RM trước." | Đổi vai trò người đó về RM ở [Team & nhân sự](08-team.md#sửa-người) |
| "Người phối hợp … đã xóa — khôi phục trước." / "Người đánh giá … đã xóa — khôi phục trước." | Khôi phục người đó trước |
| "Nhóm KH đã đổi ngày …, sau ngày cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10)." | Không khôi phục được cuộc gặp này: nhóm KH đã đổi sau ngày gặp. Chỉ gặp với cuộc gặp đã chuyển nhóm KH |
| "Nhóm KH đã đổi ngày …, ghi sau lúc xóa cuộc hẹn này — không ghi chuyển nhóm lùi ngày (D10)." | Như dòng trên: nhóm KH đã đổi chính ngày gặp, nhưng ghi sau lúc xóa lịch |
| "KH đang Mất cơ hội, chỉ mở lại được về N3 — không chuyển sang N2." | Không khôi phục được cuộc gặp này khi KH đang ở nhóm đóng |
| "Khôi phục team … trước." | Khôi phục team trước, rồi khôi phục người |
| "Sao Mai đã có TL Nguyễn Thu Hà." | Team đã có TL khác: đổi vai trò một trong hai người trước |
| "Đã có team … — đổi tên team kia trước." | Đổi tên team đang dùng, rồi khôi phục |
| "Ngày nộp … sau hôm nay." / "Ngày phát hành … sau hôm nay." / "Ngày hủy … sau hôm nay." / "Kết quả ngày … sau hôm nay." | Bản ghi đến từ file nhập có ngày tương lai: chờ tới ngày đó |

Lý do được tính trước khi bấm; nếu dữ liệu vừa đổi, hộp khôi phục báo lỗi và không đổi gì.

### Dọn sạch Thùng rác

Nút **Dọn sạch Thùng rác…** ở đầu thẻ xóa hẳn mọi bản ghi trong Thùng rác không còn được dùng, không theo loại hay ô tìm đang chọn. App không có xóa hẳn từng dòng và không bao giờ tự dọn. Thùng rác từ 1,000 bản ghi trở lên mở chậm dần, nên dưới câu giới thiệu có câu nhắc dọn.

1. Bấm **Dọn sạch Thùng rác…**.
2. Hộp **Dọn sạch Thùng rác?** đếm những gì sẽ bị xóa hẳn:
   - KH, kèm lịch hẹn, HĐ, ghi chú KYC, phân tích AI của các KH đó;
   - lịch hẹn, HĐ đã xóa riêng;
   - nhân sự, team.

   Hộp nói rõ việc này không hoàn tác được, còn dữ liệu đang dùng và chỉ số không đổi.
3. Gõ **DỌN SẠCH** vào ô xác nhận, rồi bấm **Backup rồi dọn sạch** (bản máy tính) hoặc **Dọn sạch** (bản web). Trong lúc dọn, nút ghi "Đang dọn…" và hộp không đóng được.

Dọn xong, app báo "Đã dọn sạch Thùng rác", kèm số bản ghi đã xóa hẳn theo loại và tên file backup (bản máy tính).

- **Backup trước (bản máy tính):** app chờ lưu xong, rồi chép file dữ liệu vào thư mục `backups` của thư mục dữ liệu trước khi dọn. Muốn lấy lại dữ liệu như trước lúc dọn: đóng app, chép bản backup đó thành `project2c.db` của thư mục dữ liệu; các thay đổi sau lúc dọn sẽ mất. Bản web không lưu file nên không có backup.
- **Không dọn được:** có ba trường hợp, và cả ba đều để dữ liệu không đổi:
  - lần lưu gần nhất bị lỗi: app báo "Chưa dọn: lần lưu gần nhất bị lỗi…" kèm cách làm: bấm **Thử lại** ở dải cảnh báo đầu màn, lưu được rồi thì dọn lại;
  - backup lỗi;
  - lỗi giữa chừng.

  Hai trường hợp sau báo "Chưa dọn được Thùng rác.".
- **File nhỏ lại:** dọn xong, app thu gọn file dữ liệu. Nếu riêng bước thu gọn bị lỗi, dữ liệu vẫn đã được dọn và app vẫn báo dọn xong; file chỉ chưa nhỏ lại, chờ tới lần dọn sau.
- **Bản ghi được giữ lại:** bản ghi mà dữ liệu còn lại vẫn dùng tới thì không bị dọn. Dòng của nó ghi lý do, hiện cả trước khi dọn:

  | Lý do trên màn | Nghĩa |
  |---|---|
  | "Giữ lại khi dọn: lịch … dời từ lịch này." | Lịch Dời lịch đã xóa (chỉ có khi nhập từ file) mà lịch mới dời từ nó vẫn còn |
  | "Giữ lại khi dọn: lịch … còn ghi người này." | Nhân sự đã xóa, là RM, người phối hợp hoặc người đánh giá của một lịch được giữ |
  | "Giữ lại khi dọn: nhân sự … còn thuộc team này." | Team đã xóa của một nhân sự được giữ |

  Khi có bản ghi được giữ, hộp dọn sạch ghi "Giữ lại … bản ghi còn được dùng". Nếu mọi bản ghi còn lại đều được giữ thì nút **Dọn sạch Thùng rác…** tắt.
- Nhân sự chỉ còn dữ liệu của KH đã bị dọn thì xóa được (xem [8. Team & nhân sự](08-team.md#xóa-người)).

### Mở hộp xóa từ đâu

Mỗi hộp xóa ghi chỗ khôi phục ("… khôi phục ở Cài đặt → Thùng rác."):

| Xóa gì | Ở đâu |
|---|---|
| Lịch hẹn | [3. Lịch hẹn → Xóa lịch hẹn](03-lich-hen.md#xóa-lịch-hẹn) |
| KH | [4. Khách hàng → Xóa KH](04-khach-hang.md#xóa-kh) |
| HĐ | [5. Hồ sơ KH → Sửa, xóa HĐ](05-ho-so-kh.md#sửa-xóa-hđ) |
| Nhân sự, team | [8. Team & nhân sự](08-team.md#xóa-người) |

![Hộp Xóa lịch hẹn](img/09-xoa-lich-hen.png)

[← 8. Team & nhân sự](08-team.md) · [10. Khi có lỗi →](10-su-co.md)
