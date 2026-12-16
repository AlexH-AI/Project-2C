# Golden examples — Số, tiền tệ, ngày theo ngôn ngữ (G2)

> **Trạng thái: Owner duyệt G2 ngày 12/11/2026** ("Duyệt G1 và G2"; T-418, #1221, PR #1222). Các dòng theo câu trả lời Q1–Q15, Q17 của Owner cùng ngày (spec `docs/design/phase-6-phan-hoi-dung-thu.md` §11.3). Dòng nào ứng với một câu hỏi thì ghi số câu (vd. "Q3").
>
> **Sửa sau review PR #1222** (12/11/2026, Owner chọn "Sửa hết trên PR này"): X19 đổi ca, thêm I38, I39, luật `ambiguous` thêm điều kiện phần nguyên khác `0` (§6.2). Owner duyệt lại G2 các dòng này cùng ngày (chọn "Duyệt").
>
> **Sửa sau review `831ec95`** (12/11/2026): thêm I40, EUR "1.500" → €1.50, một quy chuẩn cho mọi tiền có cent như USD. Owner: "Đưa về 1 quy chuẩn như cách viết với USD. Khi người dùng sử dụng Euro thì khi nhập sẽ có báo cách nhập cho đúng." Câu hướng dẫn của ô tiền EUR chốt ở mockup và i18n, không ở golden. Owner duyệt lại G2 dòng I40 cùng ngày (chọn "Duyệt").
>
> **Thêm sau khi Owner duyệt G2 ngày 14/11/2026** (khi ra Issue đợt 1, chat ở Home PC; G-02b, T-439 #1273): dòng I41 và X35, theo hai nhãn Owner chọn: "Chỉ khi cách đọc cũ khác (Recommended)", luật `ambiguous` của §6.2 chỉ áp khi phần nguyên có 1–3 chữ số, không có `,` và không bắt đầu bằng 0; "Số đầy đủ (Recommended)", ba chữ số sau `.` không tận cùng bằng 0 thì gợi ý thứ nhất là số đầy đủ, không đơn vị (ADR-0018 §5).

Nguồn luật: ADR-0018 §3–§6. Sau khi Owner duyệt, bộ này thành fixture `packages/domain/src/golden/` (Issue G-02 của spec §11.7, khớp 1–1 theo mã dòng) và là test bắt buộc của hàm định dạng / đọc trong `packages/domain`. **Không sửa để "cho xanh"**: muốn đổi phải qua Owner.

Quy ước đọc bảng:

- **Số lưu** là số nguyên theo đơn vị nhỏ nhất: đồng với VND, cent với tiền có cent. Đây là hợp đồng của các Issue code. `125050` USD = $1,250.50.
- Cột **Tiếng Việt** chỉ có với VND (tiếng Việt chỉ đi với VND). "—" = không áp dụng.
- Dấu kiểu Excel ở mọi ngôn ngữ: `,` ngăn hàng nghìn, `.` cho phần lẻ.
- Golden chỉ số (`chi-so.md`) giữ tiền theo triệu đồng. Mọi số viết kiểu Việt của nó (phần trăm "66,7%", tiền theo triệu nhóm bằng `.` như "1.500") đổi cùng PR code của dấu kiểu Excel (Issue G-03); số lưu của fixture không đổi.

## 1. Bảng tiền tệ

| Mã | Số lẻ | Dạng đầy đủ | Dạng gọn | Trần phí (100 Billions đơn vị chính), số lưu | Số phí ở mức trần còn cộng chính xác |
|---|---|---|---|---|---|
| VND | 0 | `3,000,000 VNĐ`: "VNĐ" sau số, cách một dấu cách | không kèm chữ VNĐ | 100,000,000,000 | 90,071 |
| USD | 2 | `$1,250.50`: "$" trước số, viết liền | `$1.25K` | 10,000,000,000,000 | 900 |
| EUR | 2 | `€1,250.50` | `€1.25K` | 10,000,000,000,000 | 900 |
| GBP | 2 | `£1,250.50` | `£1.25K` | 10,000,000,000,000 | 900 |
| AUD | 2 | `$1,250.50 AUD`: "$" trước, mã sau số (Q1) | `$1.25K`, không kèm mã (Q1) | 10,000,000,000,000 | 900 |
| CAD | 2 | `$1,250.50 CAD` (Q1) | `$1.25K` (Q1) | 10,000,000,000,000 | 900 |
| SGD | 2 | `$1,250.50 SGD` (Q1) | `$1.25K` (Q1) | 10,000,000,000,000 | 900 |

Cột cuối = `Number.MAX_SAFE_INTEGER` (9,007,199,254,740,991) ÷ trần, bỏ phần lẻ. Quá số này thì phép cộng báo lỗi, không cộng sai.

## 2. Dạng đầy đủ

Ô số, bảng, hồ sơ, dòng đọc dưới ô nhập. Hai ngôn ngữ giống nhau. Tiền có cent luôn hai số lẻ (Q2). Số âm có dấu `-` đứng đầu (Q4).

| Mã | Số lưu | Tiền tệ | Kết quả | Ghi chú |
|---|---|---|---|---|
| F01 | `0` | VND | 0 VNĐ | số 0 |
| F02 | `999` | VND | 999 VNĐ | |
| F03 | `1000` | VND | 1,000 VNĐ | nhóm nghìn đầu tiên |
| F04 | `3000000` | VND | 3,000,000 VNĐ | ví dụ của Owner |
| F05 | `500000000` | VND | 500,000,000 VNĐ | hôm nay "500.000.000 ₫" |
| F06 | `1900000000` | VND | 1,900,000,000 VNĐ | |
| F07 | `100000000000` | VND | 100,000,000,000 VNĐ | trần phí VND |
| F08 | `-3000000` | VND | -3,000,000 VNĐ | số âm (Q4) |
| F09 | `0` | USD | $0.00 | số 0 (Q2) |
| F10 | `5` | USD | $0.05 | |
| F11 | `125050` | USD | $1,250.50 | |
| F12 | `125000` | USD | $1,250.00 | không bỏ ".00" (Q2) |
| F13 | `-125050` | USD | -$1,250.50 | (Q4) |
| F14 | `10000000000000` | USD | $100,000,000,000.00 | trần phí USD |
| F15 | `25000000` | EUR | €250,000.00 | |
| F16 | `9999` | GBP | £99.99 | |
| F17 | `125050` | AUD | $1,250.50 AUD | (Q1) |
| F18 | `125050` | CAD | $1,250.50 CAD | (Q1) |
| F19 | `125050` | SGD | $1,250.50 SGD | (Q1) |
| F20 | `-125050` | AUD | -$1,250.50 AUD | (Q1, Q4) |
| F21 | `0` | AUD | $0.00 AUD | |

## 3. Dạng gọn

Ô KPI, biểu đồ, cột hẹp.

- **Bậc:** English K / Mil / Bil / T. Tiếng Việt K / tr / tỷ (Q3), không có bậc nghìn tỷ.
- **Dấu cách:** K và T viết liền số; Mil, Bil, tr, tỷ cách một dấu cách (Q5).
- **Dưới 1,000 đơn vị chính:** hiện dạng đầy đủ.
- **Làm tròn:** tối đa hai số lẻ, bỏ số 0 cuối, làm tròn nửa xa số 0. Làm tròn chạm 1,000 của bậc thì lên bậc kế.
- **Ký hiệu:** VND không kèm chữ VNĐ. Tiền có cent kèm ký hiệu trước; AUD, CAD, SGD không kèm mã (Q1).

| Mã | Số lưu | Tiền tệ | Tiếng Việt | English | Ghi chú |
|---|---|---|---|---|---|
| C01 | `0` | VND | 0 VNĐ | 0 VNĐ | số 0: dạng đầy đủ |
| C02 | `950` | VND | 950 VNĐ | 950 VNĐ | dưới 1,000: dạng đầy đủ |
| C03 | `999` | VND | 999 VNĐ | 999 VNĐ | sát ranh giới, dưới |
| C04 | `1000` | VND | 1K | 1K | bậc K, cả tiếng Việt (Q3) |
| C05 | `750000` | VND | 750K | 750K | hôm nay "750.000 ₫" |
| C06 | `999994` | VND | 999.99K | 999.99K | sát ranh giới, chưa lên bậc |
| C07 | `999995` | VND | 1 tr | 1 Mil | làm tròn chạm 1,000K → lên bậc |
| C08 | `1000000` | VND | 1 tr | 1 Mil | |
| C09 | `1950000` | VND | 1.95 tr | 1.95 Mil | |
| C10 | `1955000` | VND | 1.96 tr | 1.96 Mil | làm tròn nửa lên |
| C11 | `500000000` | VND | 500 tr | 500 Mil | |
| C12 | `999994999` | VND | 999.99 tr | 999.99 Mil | sát ranh giới, chưa lên bậc |
| C13 | `999995000` | VND | 1 tỷ | 1 Bil | lên bậc tỷ / Bil |
| C14 | `1900000000` | VND | 1.9 tỷ | 1.9 Bil | ví dụ của Owner ("1.9 tỷ") |
| C15 | `1234567890` | VND | 1.23 tỷ | 1.23 Bil | cắt còn hai số lẻ |
| C16 | `100000000000` | VND | 100 tỷ | 100 Bil | trần phí |
| C17 | `999995000000` | VND | 1,000 tỷ | 1T | tổng; tiếng Việt không có bậc nghìn tỷ (Q3) |
| C18 | `1500000000000` | VND | 1,500 tỷ | 1.5T | tổng (hôm nay "1.500 tỷ") |
| C19 | `-1200000000` | VND | -1.2 tỷ | -1.2 Bil | số âm (Q4) |
| C20 | `0` | USD | — | $0.00 | số 0 |
| C21 | `95050` | USD | — | $950.50 | dưới 1,000: dạng đầy đủ |
| C22 | `99999` | USD | — | $999.99 | sát ranh giới, dưới |
| C23 | `100000` | USD | — | $1K | |
| C24 | `125050` | USD | — | $1.25K | |
| C25 | `25000000` | USD | — | $250K | |
| C26 | `99999500` | USD | — | $1 Mil | làm tròn chạm 1,000K → lên bậc |
| C27 | `120000000` | USD | — | $1.2 Mil | |
| C28 | `190000000000` | USD | — | $1.9 Bil | |
| C29 | `10000000000000` | USD | — | $100 Bil | trần phí |
| C30 | `250000000000000` | USD | — | $2.5T | tổng |
| C31 | `-125050` | USD | — | -$1.25K | (Q4) |
| C32 | `25000000` | EUR | — | €250K | mẫu của Issue |
| C33 | `120000000` | GBP | — | £1.2 Mil | |
| C34 | `25000000` | AUD | — | $250K | không kèm mã (Q1) |
| C35 | `120000000` | CAD | — | $1.2 Mil | (Q1) |
| C36 | `10000` | AUD | — | $100.00 AUD | dưới 1,000: dạng đầy đủ, có mã |

## 4. Chênh lệch (so kỳ trước)

Dạng gọn, có dấu "−" (U+2212) hoặc "+"; 0 thì không dấu.

| Mã | Số lưu | Tiền tệ | Tiếng Việt | English |
|---|---|---|---|---|
| D01 | `0` | VND | 0 VNĐ | 0 VNĐ |
| D02 | `200000000` | VND | +200 tr | +200 Mil |
| D03 | `-1200000000` | VND | −1.2 tỷ | −1.2 Bil |
| D04 | `0` | USD | — | $0.00 |
| D05 | `25000000` | USD | — | +$250K |
| D06 | `-125050` | USD | — | −$1.25K |
| D07 | `-125050` | AUD | — | −$1.25K |

## 5. Số đếm, phần trăm, cỡ file

Hai ngôn ngữ giống nhau. Phần trăm: hàm cho con số, giao diện thêm "%".

| Mã | Loại | Đầu vào | Kết quả | Ghi chú |
|---|---|---|---|---|
| N01 | Số đếm | `0` | 0 | |
| N02 | Số đếm | `1204` | 1,204 | hôm nay "1.204" |
| N03 | Số đếm | `1000000` | 1,000,000 | |
| N04 | Phần trăm | `66.6666` | 66.7% | hôm nay "66,7" |
| N05 | Phần trăm | `100` | 100% | không ghi ".0" |
| N06 | Phần trăm | `150` | 150% | tỷ lệ có thể vượt 100% |
| N07 | Phần trăm | `-2.44` | -2.4% | số âm |
| N08 | Phần trăm | `-0.04` | 0% | tròn về 0 thì không có "-0" |
| N09 | Phần trăm | `0.05` | 0.1% | làm tròn nửa lên |
| N10 | Phần trăm | `1234.56` | 1,234.6% | nhóm nghìn |
| N11 | Cỡ file | `0` | 0 B | |
| N12 | Cỡ file | `1023` | 1,023 B | |
| N13 | Cỡ file | `1024` | 1 KB | 1 KB = 1024 B |
| N14 | Cỡ file | `1536` | 1.5 KB | |
| N15 | Cỡ file | `1048524` | 1,023.9 KB | sát ranh giới, chưa lên MB |
| N16 | Cỡ file | `1048525` | 1 MB | làm tròn chạm 1,024 KB → lên MB |
| N17 | Cỡ file | `3250585` | 3.1 MB | hôm nay "3,1 MB" |

## 6. Đọc ô nhập tiền

Kết quả là số lưu. "Quá trần" nghĩa là đọc được nhưng không phải phí hợp lệ: lệnh ghi báo lỗi trần (`AMOUNT_TOO_LARGE`), giống hôm nay. Mã lỗi giữ như `parseVnd`: `empty`, `negative`, `format`, `fraction`, `too-large`; thêm `ambiguous` (§6.2, Q17).

**Đơn vị theo ngôn ngữ giao diện (Q6).**

- Tiếng Việt nhận nghìn / ngàn / k, triệu / tr, tỷ / tỉ (có dấu hay không dấu) và cách nói "1tr5", "1 tỷ 2" (Q7).
- English nhận K, Mil, Bil.
- Không ngôn ngữ nào nhận T, "m", "bn", "million".

Cột **Ngôn ngữ**: "vi" / "en" là chỉ ngôn ngữ đó; "cả hai" là đọc giống nhau ở hai ngôn ngữ. Tiền có cent chỉ đi với English.

### 6.1 Cách gõ đúng

| Mã | Gõ | Tiền tệ | Ngôn ngữ | Số lưu | Đọc thành | Ghi chú |
|---|---|---|---|---|---|---|
| I01 | `3000000` | VND | cả hai | `3000000` | 3,000,000 VNĐ | viết liền |
| I02 | `3,000,000` | VND | cả hai | `3000000` | 3,000,000 VNĐ | |
| I03 | `3,000,000 VNĐ` | VND | cả hai | `3000000` | 3,000,000 VNĐ | |
| I04 | `3,000,000 ₫` | VND | cả hai | `3000000` | 3,000,000 VNĐ | ô nhập vẫn nhận "₫" |
| I05 | `3,000,000đ` | VND | cả hai | `3000000` | 3,000,000 VNĐ | |
| I06 | `500tr` | VND | vi | `500000000` | 500,000,000 VNĐ | |
| I07 | `500 triệu` | VND | vi | `500000000` | 500,000,000 VNĐ | |
| I08 | `1.5 tỷ` | VND | vi | `1500000000` | 1,500,000,000 VNĐ | |
| I09 | `0.5 tỷ` | VND | vi | `500000000` | 500,000,000 VNĐ | |
| I10 | `1.25 tr` | VND | vi | `1250000` | 1,250,000 VNĐ | |
| I11 | `750k` | VND | cả hai | `750000` | 750,000 VNĐ | K có ở cả hai ngôn ngữ |
| I12 | `750 nghìn` | VND | vi | `750000` | 750,000 VNĐ | |
| I13 | `1.9 Bil` | VND | en | `1900000000` | 1,900,000,000 VNĐ | (Q6) |
| I14 | `500 Mil` | VND | en | `500000000` | 500,000,000 VNĐ | (Q6) |
| I15 | `1,500` | VND | cả hai | `1500` | 1,500 VNĐ | gợi ý của X05 |
| I16 | `2.05 tỷ` | VND | vi | `2050000000` | 2,050,000,000 VNĐ | phần lẻ không đủ 3 chữ số: không lẫn với nhóm nghìn |
| I17 | `1tr5` | VND | vi | `1500000` | 1,500,000 VNĐ | cách nói giữ nguyên (Q7) |
| I18 | `1 tỷ 2` | VND | vi | `1200000000` | 1,200,000,000 VNĐ | (Q7) |
| I19 | `1250.5` | USD | en | `125050` | $1,250.50 | |
| I20 | `1,250.50` | USD | en | `125050` | $1,250.50 | |
| I21 | `$1,250.50` | USD | en | `125050` | $1,250.50 | |
| I22 | `$ 1,250.50` | USD | en | `125050` | $1,250.50 | |
| I23 | `1,250.50 USD` | USD | en | `125050` | $1,250.50 | mã ISO sau số |
| I24 | `USD 1,250.50` | USD | en | `125050` | $1,250.50 | mã ISO trước số |
| I25 | `0.05` | USD | en | `5` | $0.05 | |
| I26 | `250K` | USD | en | `25000000` | $250,000.00 | |
| I27 | `$1.2 Mil` | USD | en | `120000000` | $1,200,000.00 | |
| I28 | `1.2345 Mil` | USD | en | `123450000` | $1,234,500.00 | có đơn vị: số lẻ dài được, miễn tròn cent |
| I29 | `1.5 Bil` | USD | en | `150000000000` | $1,500,000,000.00 | |
| I30 | `€250K` | EUR | en | `25000000` | €250,000.00 | |
| I31 | `250,000.00 EUR` | EUR | en | `25000000` | €250,000.00 | |
| I32 | `£1,250.5` | GBP | en | `125050` | £1,250.50 | |
| I33 | `$100` | AUD | en | `10000` | $100.00 AUD | (Q1) |
| I34 | `$100 AUD` | AUD | en | `10000` | $100.00 AUD | (Q1) |
| I35 | `1,000 CAD` | CAD | en | `100000` | $1,000.00 CAD | |
| I36 | `$99.90` | SGD | en | `9990` | $99.90 SGD | |
| I37 | `1.500 Mil` | USD | en | `150000000` | $1,500,000.00 | luật "một `.` + đúng 3 chữ số" chỉ áp cho VND (Q17) |
| I38 | `1.500` | USD | en | `150` | $1.50 | tiền có cent: `.` luôn là phần lẻ, kết quả tròn cent; khác X05 của VND (Owner 12/11, sau review) |
| I39 | `0.500 tr` | VND | vi | `500000` | 500,000 VNĐ | phần nguyên `0`: không nhập nhằng, hôm nay cũng đọc là 0.5 tr (Owner 12/11, sau review) |
| I40 | `1.500` | EUR | en | `150` | €1.50 | một quy chuẩn như USD (I38), dù kiểu châu Âu viết "1.500" cho 1500; ô nhập EUR có câu hướng dẫn cách nhập (Owner 12/11, sau review `831ec95`) |
| I41 | `1,234.567 tr` | VND | vi | `1234567000` | 1,234,567,000 VNĐ | phần nguyên có `,`: cách đọc hôm nay không ra số nào, nên không nhập nhằng (Owner 14/11, G2) |
| I42 | `500 trieu dong` | VND | vi | `500000000` | 500,000,000 VNĐ | "dong" không dấu gõ sau số, ở cả hai ngôn ngữ (Owner 13/12/2026, G2: "Nhận thêm "dong" (khuyên)") |
| I43 | `500tr dong` | VND | vi | `500000000` | 500,000,000 VNĐ | (Owner 13/12/2026, G2) |
| I44 | `3,000,000 dong` | VND | en | `3000000` | 3,000,000 VNĐ | (Owner 13/12/2026, G2) |

### 6.2 Cách gõ bị từ chối

Mỗi cách gõ bị từ chối hiện một trong hai thứ dưới ô:

- **Gợi ý viết lại** (cột "Gợi ý"). Có khi một cách đọc khác ra số hợp lệ: cách đọc cũ (`splitNumber` hôm nay, nhóm bằng dấu cách), hay đơn vị đổi sang ngôn ngữ đang dùng. App không tự áp gợi ý; người dùng bấm thì mới điền (Q11).
- **Câu lỗi theo mã lỗi, kèm ví dụ cách gõ đúng**, khi không có gợi ý viết lại (cột ghi "—").
  - `format`: gõ dạng "1,500,000" hay "1.5 tr" (VND tiếng Việt), "1,500,000" hay "1.5 Mil" (VND English), "1,250.50" hay "250K" (tiền có cent).
  - `fraction`: VND không có số lẻ; tiền có cent phải tròn cent ("1.50" hay "1.500" được, "1.505" thì không).
  - Câu chữ chốt ở mockup và i18n, không phải golden.

`ambiguous` là mã lỗi mới (Q17). Nó áp cho VND, ở cả hai ngôn ngữ: một dấu `.` theo sau đúng 3 chữ số rồi tới đơn vị, khi phần nguyên có 1–3 chữ số, không có `,` và không bắt đầu bằng `0` (Owner 14/11, G2). Hôm nay app đọc "1.500 tr" là 1,500 tr; luật dấu mới đọc thành 1.5 tr. Cả hai đều là phí hợp lệ, nên nhận lặng lẽ là đổi số gấp 1000 lần. App từ chối và đưa cả hai cách viết. Ngoài điều kiện đó cách đọc hôm nay không ra số nào khác, nên không nhập nhằng và được nhận: phần nguyên `0` (hôm nay "0.500 tr" cũng là 0.5 tr, I39), phần nguyên có `,` ("1,234.567 tr" là 1,234,567,000 VNĐ, I41).

| Mã | Gõ | Tiền tệ | Ngôn ngữ | Lỗi | Gợi ý | Ghi chú |
|---|---|---|---|---|---|---|
| X01 | `1,5 tỷ` | VND | vi | `format` | `1.5 tỷ` | `,` không đứng trước nhóm 3 chữ số |
| X02 | `0,5 tỷ` | VND | vi | `format` | `0.5 tỷ` | |
| X03 | `500.000.000` | VND | cả hai | `format` | `500,000,000` | `.` chỉ một lần, cho phần lẻ |
| X04 | `500.000.000 VNĐ` | VND | cả hai | `format` | `500,000,000 VNĐ` | gợi ý giữ chữ VNĐ như đã gõ |
| X05 | `1.500` | VND | cả hai | `fraction` | `1,500` | VND không có số lẻ |
| X06 | `1.234,5 tr` | VND | vi | `format` | `1,234.5 tr` | kiểu châu Âu |
| X07 | `500 000 000` | VND | cả hai | `format` | `500,000,000` | nhóm bằng dấu cách, hôm nay nhận (Q8) |
| X08 | `1,5` | VND | cả hai | `format` | — | cách đọc cũ (1.5 đồng) cũng không hợp lệ |
| X09 | `1,50` | VND | cả hai | `format` | — | |
| X10 | `12,34,567` | VND | cả hai | `format` | — | nhóm kiểu Ấn Độ |
| X11 | `,500` | VND | cả hai | `format` | — | |
| X12 | `1.0000000001 tỷ` | VND | vi | `fraction` | — | lẻ dưới 1 đồng |
| X13 | `1.5 T` | VND | cả hai | `format` | — | ô nhập không nhận T (Q6) |
| X14 | `1.5m` | VND | cả hai | `format` | — | không nhận "m" (Q6) |
| X15 | `$500` | VND | cả hai | `format` | — | dấu của tiền khác |
| X16 | `-500tr` | VND | vi | `negative` | — | phí không âm |
| X17 | (trống) | VND | cả hai | `empty` | — | |
| X18 | `99,999,999,999,999,999` | VND | cả hai | `too-large` | — | quá số nguyên an toàn |
| X19 | `1.505` | USD | en | `fraction` | `1,505` | không đơn vị, lẻ dưới 1 cent; cách đọc cũ là 1,505. "1.500" thì được nhận (I38) |
| X20 | `1,250.505` | USD | en | `fraction` | — | lẻ dưới 1 cent |
| X21 | `12,34` | USD | en | `format` | `12.34` | |
| X22 | `1.234,56` | USD | en | `format` | `1,234.56` | kiểu châu Âu |
| X23 | `1.234,56 €` | EUR | en | `format` | — | ký hiệu € đặt sau số không được nhận |
| X24 | `€100` | USD | en | `format` | — | dấu của tiền khác |
| X25 | `1.234567891 Mil` | USD | en | `fraction` | — | lẻ dưới 1 cent |
| X26 | `1.500 tr` | VND | vi | `ambiguous` | `1.5 tr` · `1,500 tr` | hôm nay đọc là 1,500 tr (Q17) |
| X27 | `1.500 tỷ` | VND | vi | `ambiguous` | `1.5 tỷ` · `1,500 tỷ` | gợi ý thứ hai quá trần (M04) (Q17) |
| X28 | `1.500k` | VND | cả hai | `ambiguous` | `1.5k` · `1,500k` | (Q17) |
| X29 | `1.500 Mil` | VND | en | `ambiguous` | `1.5 Mil` · `1,500 Mil` | luật áp cho VND ở cả hai ngôn ngữ (Q17) |
| X30 | `500 Mil` | VND | vi | `format` | `500 tr` | đơn vị của ngôn ngữ kia (Q6) |
| X31 | `500tr` | VND | en | `format` | `500 Mil` | (Q6) |
| X32 | `1tr5` | VND | en | `format` | — | cách nói "1tr5" chỉ có ở tiếng Việt (Q6, Q7) |
| X33 | `1.5 tr` | USD | en | `format` | `1.5 Mil` | (Q6) |
| X34 | `A$100` | AUD | en | `format` | — | AUD nhận "$" hay mã "AUD", không nhận "A$" (Q1) |
| X35 | `1.234 tr` | VND | vi | `ambiguous` | `1,234,000` · `1,234 tr` | không bỏ được số 0 cuối: gợi ý thứ nhất là số đầy đủ, không đơn vị (Owner 14/11, G2) |
| X36 | `1,500,000.00` | VND | vi | `fraction` | `1,500,000` | phần lẻ toàn số 0: vẫn từ chối, gợi ý bỏ phần lẻ (Owner 13/12/2026, G2: "Gợi ý bỏ .00 (khuyên)") |
| X37 | `500.0` | VND | vi | `fraction` | `500` | (Owner 13/12/2026, G2) |
| X38 | `1.500,00` | VND | vi | `format` | `1,500` | kiểu châu Âu, phần lẻ toàn số 0: cách đọc cũ là 1,500 (Owner 13/12/2026, G2) |

### 6.3 Trần phí (100 Billions)

| Mã | Gõ | Tiền tệ | Ngôn ngữ | Số lưu | Là phí? |
|---|---|---|---|---|---|
| M01 | `100 tỷ` | VND | vi | `100000000000` | Có: đúng trần |
| M02 | `100,000,000,001` | VND | cả hai | `100000000001` | Không: quá trần 1 đồng |
| M03 | `100.000000001 tỷ` | VND | vi | `100000000001` | Không: quá trần |
| M04 | `1,500 tỷ` | VND | vi | `1500000000000` | Không: đọc được (1,500 tỷ), quá trần |
| M05 | `100 Bil` | USD | en | `10000000000000` | Có: đúng trần |
| M06 | `100,000,000,000.01` | USD | en | `10000000000001` | Không: quá trần 1 cent |
| M07 | `100.01 Bil` | USD | en | `10001000000000` | Không: quá trần |

## 7. Ngày và kỳ

- **Nhập:** dd/mm/yyyy (và dd/mm gọn) ở cả hai ngôn ngữ, Owner chốt 12/11.
- **Ngày dùng làm ví dụ:** 12/11/2026 là Thứ Năm. Tuần tính từ Thứ Hai tới Chủ Nhật.
- **English ở chỗ rộng** (tiêu đề, dòng đọc ngày, ô kỳ) dùng tên tháng ngắn (Q9); danh sách chỗ rộng chốt ở mockup từng màn.

| Mã | Trường hợp | Đầu vào | Tiếng Việt | English | Ghi chú |
|---|---|---|---|---|---|
| Y01 | Ngày ở bảng, ô nhập | 2026-11-12 | 12/11/2026 | 12/11/2026 | giống nhau |
| Y02 | Dòng đọc ngày (chỗ rộng) | 2026-11-12 | Thứ Năm 12/11/2026 | Thu 12 Nov 2026 | tiếng Việt như hôm nay (Q9) |
| Y03 | Ngày–tháng, năm rõ từ ngữ cảnh | 2026-11-12 | 12/11 | 12/11 · chỗ rộng: 12 Nov | (Q9) |
| Y04 | Nhập đủ | `3/4/2027` | 03/04/2027 (3 tháng 4) | 03/04/2027 (3 April) | không bao giờ đọc thành 4 tháng 3 |
| Y05 | Nhập gọn, xem ngày 12/11/2026 | `11/12` | 11/12/2026 | 11/12/2026 (11 December) | `parseQuickDate`, như hôm nay |
| Y06 | Kỳ ngày | 2026-11-12 | 12/11/2026 | 12 Nov 2026 | |
| Y07 | Kỳ tuần trong một tháng | 2026-11-09 → 2026-11-15 | 09/11 – 15/11/2026 | 9 – 15 Nov 2026 | |
| Y08 | Kỳ tuần qua hai tháng | 2026-11-30 → 2026-12-06 | 30/11 – 06/12/2026 | 30 Nov – 6 Dec 2026 | |
| Y09 | Kỳ tuần qua hai năm | 2026-12-28 → 2027-01-03 | 28/12/2026 – 03/01/2027 | 28 Dec 2026 – 3 Jan 2027 | |
| Y10 | Kỳ tháng | tháng 11/2026 | Tháng 11/2026 | November 2026 · chỗ hẹp: Nov 2026 | tên tháng dạng dài |
| Y11 | Kỳ năm | 2026 | Năm 2026 | 2026 | |
| Y12 | Tên thứ ngắn (lịch) | Thứ Hai … Chủ Nhật | T2 … CN | Mon … Sun | |
| Y13 | Tên tháng ngắn | 1 … 12 | — | Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec | |
