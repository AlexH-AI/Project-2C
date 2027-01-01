# 10. Khi có lỗi

[← Mục lục](README.md)

Mục này gom các thông báo lỗi và cách xử lý. Phần lớn lỗi về file chỉ có ở bản máy tính. Khi một lỗi lặp lại, chụp màn hình kèm dòng "Chi tiết kỹ thuật:" (nếu có) gửi người hỗ trợ.

Thư mục dữ liệu nói ở mục này là thư mục theo nền tảng và chế độ ở [1. Bắt đầu → Nơi để dữ liệu](01-bat-dau.md#nơi-để-dữ-liệu-bản-máy-tính): Windows bản cài `%LOCALAPPDATA%\com.heritas.lcrm\`, chế độ portable `Project2C-data\` cạnh exe, macOS `~/Library/Application Support/com.heritas.lcrm/`. Trang lỗi lúc mở app ghi đường dẫn thật của thư mục dữ liệu; chỉ khi app chưa xác định được thư mục đó, trang mới ghi cả ba đường dẫn này.

## Lỗi lúc mở app (bản máy tính)

Lúc mở, app đọc file dữ liệu, kiểm tra file không hỏng, rồi sao lưu vào thư mục `backups` của thư mục dữ liệu trước khi ghi gì vào file. Gặp lỗi, app không vào màn chính mà hiện một trang báo lỗi:

| Tiêu đề trên màn | Nghĩa | Làm gì |
|---|---|---|
| **Heritas L-CRM đang mở ở một cửa sổ khác** | Thư mục dữ liệu này đang được một cửa sổ app khác dùng | Dùng cửa sổ đó, đóng cửa sổ này. App không đọc, không ghi gì ở cửa sổ này. Cửa sổ đó đang báo lỗi mở dữ liệu thì đóng cả hai cửa sổ rồi mở lại app |
| **File dữ liệu đang bị chương trình khác giữ** | Một chương trình khác (phần mềm sao lưu, đồng bộ, diệt virus hay công cụ mở file SQLite) đang mở file trong thư mục dữ liệu của app. File dữ liệu không hỏng | Đóng chương trình đó, rồi đóng cửa sổ báo lỗi và mở lại app. **Không** chép backup đè lên file: file đang dùng được, bản backup thiếu các thay đổi gần nhất |
| **App không có quyền ghi vào thư mục dữ liệu** | Hệ điều hành không cho app ghi vào thư mục dữ liệu: thư mục hay file trong đó (kể cả chính `project2c.db`) chỉ đọc hay bị khóa, tài khoản người dùng của máy không có quyền tạo, ghi hay xóa file trong đó, hoặc exe của chế độ portable chạy từ ổ chỉ đọc hay thư mục cần quyền quản trị như `Program Files`. File dữ liệu không hỏng | Bỏ chỉ đọc ở thư mục dữ liệu và các file trong đó (Windows: chuột phải → `Properties` → bỏ chọn `Read-only`; macOS: Finder → `Get Info` → bỏ chọn `Locked`), kiểm quyền ghi và xóa của tài khoản đang dùng; exe portable chạy từ ổ chỉ đọc hay `Program Files` thì chép cả thư mục của exe (exe cùng `Project2C-data`) sang chỗ khác. Rồi đóng cửa sổ báo lỗi và mở lại app. **Không** chép backup đè lên file |
| **Không truy cập được thư mục dữ liệu Project2C-data** | Bản Windows chạy portable: `Project2C-data` cạnh exe là một link (junction) tới thư mục app không tới được: ổ chứa thư mục đó (USB, ổ mạng) đã rút ra hay ngắt kết nối, ổ còn trong máy mà chưa sẵn sàng (thẻ nhớ đã rút khỏi đầu đọc thẻ, mạng không tới ổ mạng), hoặc thư mục đó đã bị xóa hay đổi tên. File dữ liệu không hỏng | Cắm hay nối lại ổ đó (cắm lại thẻ nhớ vào đầu đọc), hoặc sửa link cho trỏ tới đúng thư mục dữ liệu, rồi đóng cửa sổ báo lỗi và mở lại app. **Không** chép backup đè lên file |
| **Không sao lưu được file dữ liệu** | App không chép được bản sao lưu trước khi mở, hoặc không đọc được thư mục `backups` để đánh số bản mới. File dữ liệu không bị đổi | Kiểm tra ổ đĩa còn chỗ trống, thư mục `backups` không chỉ đọc hay bị chương trình khác giữ và tài khoản người dùng của máy được quyền đọc, ghi thư mục đó, rồi đóng cửa sổ báo lỗi và mở lại app |
| **Ổ đĩa đã đầy, không sao lưu được file dữ liệu** | Ổ chứa thư mục dữ liệu hết chỗ. File dữ liệu không bị đổi | Xóa bớt file trên ổ đó (ví dụ file cũ trong thư mục `exports` của thư mục dữ liệu), rồi đóng cửa sổ báo lỗi và mở lại app |
| **Máy không đủ bộ nhớ để mở file dữ liệu** | Máy hết bộ nhớ (RAM) đúng lúc app mở file. File dữ liệu không bị đổi. Hiếm khi, một file hỏng bên trong cũng ra trang này | Đóng bớt chương trình khác hoặc khởi động lại máy, rồi đóng cửa sổ báo lỗi và mở lại app. **Chưa** chép backup đè lên file: file thường vẫn dùng được, bản backup thiếu các thay đổi gần nhất. Đã khởi động lại máy mà vẫn gặp trang này thì file có thể đã hỏng: đổi tên `project2c.db` để giữ lại, rồi [mở lại từ backup](#mở-lại-từ-backup) |
| **File dữ liệu do bản app mới hơn tạo** | File đã được bản app mới hơn mở và nâng cấp | Đóng cửa sổ báo lỗi rồi dùng bản app mới hơn. App này không đổi gì trong file |
| **File dữ liệu bị hỏng** | File mở được nhưng hỏng bên trong (lúc mở app kiểm tra toàn bộ file). App không chép file hỏng vào `backups` | [Mở lại từ backup](#mở-lại-từ-backup); bản mới nhất vẫn báo lỗi thì chép bản liền trước. App chưa ghi gì vào file |
| **Không mở được file dữ liệu** | File dữ liệu rỗng hoặc hỏng tới mức không mở được, không phải file của app, hoặc bị mất trong khi `backups` vẫn còn bản sao hay app không đọc được `backups` | [Mở lại từ backup](#mở-lại-từ-backup); không mở được thư mục `backups` thì nhờ người quản trị máy cấp lại quyền đọc thư mục đó trước. App chưa ghi gì vào file |

### Mở lại từ backup

App giữ 10 bản sao lưu mới nhất trong thư mục `backups` của thư mục dữ liệu, tên dạng `project2c-s00000012-20260915-093000.db`: số sau `s` càng lớn là bản càng mới, phần sau là ngày giờ sao lưu. Mở lại từ một bản cũ thì bản đó được đổi sang số lớn nhất, ngày giờ giữ nguyên. Vì vậy bản có số lớn nhất là dữ liệu lúc app mở được gần nhất, hay ngay trước lần thay dữ liệu gần nhất; ngày giờ cho biết nội dung đó được sao lưu từ lúc nào.

1. Đóng app.
2. Mở thư mục `backups` của thư mục dữ liệu (Windows: File Explorer; macOS: Finder, bấm ⇧⌘G rồi dán đường dẫn), chọn bản cần lấy:
   - App báo lỗi lúc mở: bản có **số lớn nhất**.
   - Vừa mở thử một bản cũ, nay muốn về dữ liệu mới nhất: bản có **ngày giờ mới nhất**. Số lớn nhất lúc này là chính bản cũ vừa mở.
   - Lấy lại dữ liệu trước một lần **Nhập backup**, **Nạp lại** dữ liệu giả lập, **Thiết lập lại từ đầu** hay **Dọn sạch Thùng rác**: bản app nêu tên lúc làm việc đó, ở thông báo khi xong ("Backup: …"), riêng Thiết lập lại thì ở dải nhắc đầu màn ("… đã có bản sao lưu … trong thư mục backups"). Nên ghi lại tên đó trước khi đóng app, riêng Thiết lập lại thì **trước khi bấm Bắt đầu**, vì app tự mở lại ngay sau đó và dải nhắc mất: mở lại app thì số lớn nhất là dữ liệu mới.
3. Chép bản đó ra thư mục dữ liệu (cạnh thư mục `backups`), đổi tên thành `project2c.db` (thay file đang lỗi; nếu muốn giữ file lỗi để gửi người hỗ trợ, đổi tên nó trước).
4. Mở app.

Lúc mở, app chỉ chép file vào `backups` khi đã đọc được và kiểm tra không hỏng, nên bản mới nhất thường dùng được. Bản đó vẫn báo lỗi thì lặp lại với bản liền trước, rồi các bản cũ hơn, bỏ qua bản đã thử. Mỗi bản thiếu các thay đổi làm sau lúc nó được chép.

Định mở thử nhiều bản cũ thì chép riêng bản mới nhất ra chỗ khác trước, vì app chỉ giữ 10 bản.

## Chưa lưu được vào file (bản máy tính)

Dải cảnh báo "Chưa lưu được dữ liệu vào file…" ở đầu màn (chân sidebar ghi "Chưa lưu được vào file") và hộp **Chưa lưu được thay đổi** khi đóng app: xem [1. Bắt đầu → Khi app chưa lưu được](01-bat-dau.md#khi-app-chưa-lưu-được-bản-máy-tính). Câu trên dải và trong hộp cho biết nguyên nhân:

| Câu ghi | Nghĩa | Làm gì |
|---|---|---|
| "…chương trình khác…" | Một chương trình khác (diệt virus, đồng bộ đám mây, công cụ mở file SQLite) đang giữ `project2c.db` | Đóng chương trình đó |
| "…ổ đĩa chứa thư mục dữ liệu đã đầy…" | Ổ chứa thư mục dữ liệu hết chỗ | Xóa bớt file trên ổ đó (ví dụ file cũ trong thư mục `exports` của thư mục dữ liệu) |
| "…file dữ liệu (Cài đặt → Dữ liệu → Vị trí) đang ở chế độ chỉ đọc hay bị khóa, hoặc tài khoản người dùng của máy đang dùng không có quyền ghi / xóa file đó…" | File chuyển sang chỉ đọc hay bị khóa lúc app chạy, hoặc quyền của tài khoản bị rút | Windows: chuột phải file → `Properties` → bỏ chọn `Read-only`. macOS: chọn file trong Finder → `Get Info` → bỏ chọn `Locked`, cho quyền `Read & Write`. Hoặc nhờ người quản trị máy cấp lại quyền |
| "…thư mục dữ liệu (đường dẫn ở Cài đặt → Dữ liệu) không cho tài khoản người dùng của máy đang dùng tạo file mới trong đó…" | Quyền của tài khoản trên thư mục bị rút lúc app chạy. Mỗi lần lưu, app ghi một file mới rồi mới thay file cũ, nên không lưu được dù `project2c.db` không chỉ đọc | Nhờ người quản trị máy cấp lại quyền ghi vào thư mục dữ liệu |

Cả bốn trường hợp: dữ liệu vẫn còn trong app, dải cảnh báo tự mất khi lưu được. Xử lý xong thì bấm **Thử lại** ở cuối dải để lưu ngay. Nếu file đã chỉ đọc, hay file hoặc thư mục đã bị rút quyền từ trước khi mở app, app không vào màn chính mà hiện trang "App không có quyền ghi vào thư mục dữ liệu" (xem [Lỗi lúc mở app](#lỗi-lúc-mở-app-bản-máy-tính)).

## Một màn không hiện được

Màn ghi **Màn này gặp lỗi và không hiển thị được**: dữ liệu đã lưu không bị ảnh hưởng. Chọn màn khác ở sidebar để làm tiếp. Lỗi lặp lại thì bôi chọn dòng chi tiết kỹ thuật trong khung dưới câu báo, chép và gửi cho người hỗ trợ.

## Đang thay toàn bộ dữ liệu

Trong lúc **Nhập backup** hoặc **Nạp lại** dữ liệu giả lập, app không nhận thay đổi khác. Lưu trong lúc đó báo "Đang thay toàn bộ dữ liệu (Nạp lại / Nhập backup). Thay đổi này chưa được ghi — thử lại khi xong." Chờ việc thay xong rồi lưu lại. Khôi phục trong Thùng rác cũng vậy.

## Lỗi khi lưu trong hộp

Hộp không lưu được thì báo ngay trong hộp, dữ liệu không đổi. Thường gặp:

| Thông báo | Làm gì |
|---|---|
| "Chưa lưu được — … ô cần sửa" | Sửa các ô có chữ đỏ |
| "… không còn trong dữ liệu (có thể đã bị xóa)." | Bản ghi vừa bị xóa (ví dụ ở Thùng rác hay khi nhập backup). Đóng hộp, xem lại danh sách |
| "Ngày này sau hôm nay: chỉ ghi việc đã xảy ra, từ hôm nay trở về trước." | Kết quả, HĐ, chuyển nhóm chỉ ghi cho ngày đã qua hoặc hôm nay |
| "Chưa lưu được thay đổi. Dữ liệu không bị đổi." | Thử lại; lặp lại thì đóng và mở lại app |

Lỗi riêng của từng việc giải thích ở mục đó: lịch hẹn ([3](03-lich-hen.md)), KH ([4](04-khach-hang.md)), KYC và HĐ ([5](05-ho-so-kh.md)), team và nhân sự ([8](08-team.md)), nhập backup và Thùng rác ([9](09-cai-dat.md)).

## Lỗi xuất file

- **Xuất backup**: "Chưa xuất được backup. Kiểm tra ổ đĩa và quyền ghi thư mục exports của thư mục dữ liệu rồi thử lại."
- **Xuất Excel**: **Không xuất được báo cáo**, xem [7. Báo cáo → Xuất Excel](07-bao-cao.md#xuất-excel).

Dữ liệu trong app không bị ảnh hưởng.

## Lỗi AI thường gặp

Lỗi khi gọi AI hiện trong thẻ KYC Intelligence (hoặc dưới ghi chú khi AI trích xuất, hoặc ở Kiểm tra kết nối), kèm **Thử lại**. Lỗi không lưu gì và không tính là một lần thử.

| Thông báo | Làm gì |
|---|---|
| "Chưa có API key OpenCode — nhập ở Cài đặt → AI." | Nhập key ở [Cài đặt → AI](09-cai-dat.md#api-key-opencode-bản-máy-tính) |
| "Key không hợp lệ hoặc hết hạn. Gói Go đã hết hạn → chọn gói Credit ở Cài đặt → AI." | Kiểm tra key; gói Go hết hạn thì chọn **Credit** ở **Gói OpenCode**, hoặc gia hạn gói |
| "Đã chạm giới hạn gói Go hoặc hết credit OpenCode — thử lại sau, hoặc đổi gói / nạp credit." | Chờ rồi thử lại, đổi gói, hoặc nạp credit trên dashboard OpenCode |
| "AI không trả lời trong 2 phút." | Thử lại; lặp lại thì chọn model khác hoặc mức suy luận thấp hơn |
| "Không kết nối được OpenCode." | Kiểm tra mạng, rồi thử lại |
| "OpenCode báo lỗi (HTTP …)…" | Lỗi từ phía OpenCode: thử lại sau; lặp lại thì đổi model |
| "Trả lời của OpenCode không đọc được." | Thử lại |
| "Đang có một yêu cầu AI khác — chờ xong rồi thử lại." | Mỗi lúc chỉ một yêu cầu AI; chờ yêu cầu đang chạy (có thể ở KH khác) |
| "Không đọc / ghi được key trong kho key của máy." | Mở lại app rồi thử lại. macOS: sau một bản app mới, macOS hỏi mật khẩu đăng nhập để app dùng key trong Keychain; đã từ chối thì thử lại và cho phép (xem [1. Bắt đầu → Keychain hỏi mật khẩu sau mỗi bản mới](01-bat-dau.md#keychain-hỏi-mật-khẩu-sau-mỗi-bản-mới)). Vẫn lỗi thì kiểm tra kho key: Windows Credential Manager trên Windows, Keychain trên macOS |
| "Dữ liệu gửi AI quá lớn (quá 200,000 ký tự) — rút gọn ghi chú hoặc dữ kiện rồi thử lại." | Thường gặp ở AI trích xuất với ghi chú rất dài |
| "Có lỗi trong app khi gọi AI — thử lại; nếu lặp lại, báo cho người hỗ trợ." | Thử lại; lặp lại thì báo người hỗ trợ |

Lần phân tích **bị loại** (AI trả lời nhưng không đạt kiểm tra) không phải lỗi kết nối: xem [6. KYC Intelligence → Lần phân tích bị loại](06-ai.md#lần-phân-tích-bị-loại).

Bản web không có OpenCode: dùng Mock hoặc ChatGPT web.

## Bản web mất dữ liệu

Bản web giữ dữ liệu trong trình duyệt và **mất khi tải lại trang** (F5 hay Ctrl+R trên Windows, ⌘R trên macOS, đóng tab): mỗi lần mở là dữ liệu giả lập mới. Đây không phải lỗi. Muốn giữ dữ liệu đã nhập ở bản web, **Xuất backup** trước khi tải lại rồi **Nhập backup** sau.

[← 9. Cài đặt](09-cai-dat.md) · [11. Thuật ngữ →](11-thuat-ngu.md)
