# Phase 5 — Prompt và guardrail AI (G5)

- **Cổng:** G5 (prompt + guardrail) · **Trạng thái:** **Owner duyệt G5 07/10/2026** (PR #414; quyết định Q1–Q5 ở §9; Q6 duyệt cùng ngày ở PR #417) · §6a `web@1` (ChatGPT web, W-1) **Owner duyệt G5 08/10/2026** (PR #430) · Đợt Phase 6 `analysis@2` / `discovery@2` **Owner duyệt G5 11/10/2026** (T-197 #491, §10) · Đợt lượt 2 `analysis@3` / `discovery@3` **Owner duyệt G5 18/10/2026** (T-257 #661, §11) · Đợt lượt 3 `analysis@4` / `discovery@4` **Owner duyệt G5 23/10/2026** (T-277 #728, §12) · Luật T-291 (tách dòng VT / FF ở §6a, hai mục của §11.8; không đổi version) **Owner duyệt 23/10/2026** (T-291 #780, §13) · Đợt lượt 4 `analysis@5` / `discovery@5` **Owner duyệt G5 31/10/2026** (T-323 #900, §14) · Đợt lượt 6 `analysis@6` / `discovery@6` **Owner duyệt G5 ở PR của T-392** (#1136, §15; câu duyệt và ngày ở thân PR) · Đợt A6 `analysis@7` / `discovery@7` / `extraction@2` ("RE" thành "RM") **Owner duyệt G5 15/11/2026 (PR #1315)** (T-445 #1310, §16)
- **Nền:** spec `phase-5-ai.md` (G1 / G2 duyệt 07/10/2026) §3, §6.1, §6.2, §6.4, §8; ADR-0009 (ranh giới, mục 3 validator, mục 6 pháp lý); danh mục KYC `packages/domain/src/kyc-catalog.ts`
- **Dùng ở:** T-165 #406 (validator V3–V6 lấy **nguyên** các danh sách §6–§8), T-166 #407 (chữ prompt §2–§5 chép **nguyên văn** vào `packages/ai/src/prompts/<mode>.ts`)
- **Đổi chữ prompt hoặc danh sách chặn sau khi duyệt** = tăng version (`analysis@2`…) + qua G5 lần nữa. Lỗi chính tả trong code so với file này là lỗi, không phải phiên bản mới.

## 1. Cách dựng messages

Mỗi lần gọi gồm đúng hai message, cộng thêm hai message khi phải thử lại:

| # | role | Nội dung |
|---|---|---|
| 1 | `system` | Chữ prompt của chế độ (§2, §3 hoặc §4), cố định theo version |
| 2 | `user` | Đầu vào dạng JSON (§1.1 hoặc §4.1), một khối, không thêm chữ |
| 3 | `assistant` | Nội dung thô của lần trả lời sai (chỉ khi thử lại); cắt bớt khi cần, dưới bảng |
| 4 | `user` | Message thử lại (§5), liệt kê lỗi validator |

- Trần 200 000 ký tự của cả bốn message (spec §5.1): khi message 1 + 2 + 4 cộng nguyên câu trả lời sai vượt trần, message 3 là **phần đầu** câu trả lời đó, cắt theo code point vừa đủ để tổng = trần; câu trả lời vừa trần thì gửi nguyên văn như cũ. Message 1 + 2 + 4 đã vượt trần → không thử lại, báo `AI_TOO_LARGE` (spec §5.3). Owner duyệt G5 11/10/2026 (T-199, CX-A6); chữ prompt không đổi nên không tăng version.
- Không gửi `response_format` (spec §5.1). Prompt yêu cầu chỉ trả một khối JSON; app lấy khối JSON đầu tiên (spec §6.1).
- `maxTokens`: analysis / discovery **24 000**, extraction **12 000**, Kiểm tra kết nối **1 024** (Owner 11/10/2026, §10.5, §10.7; ban đầu 8 000 / 4 000 / 64). Model có reasoning tính token suy luận vào trần này; trần x3 xấp xỉ số token model viết được trong hạn 120 s của một lần gọi.
- Ký hiệu trong prompt: "KH" = khách hàng, "RM" = chuyên viên quan hệ khách hàng (người dùng app).

### 1.1 Đầu vào phân tích (message `user`, analysis và discovery)

Khóa JSON tiếng Anh, giá trị tiếng Việt. Ví dụ:

```json
{
  "analysisDate": "2026-10-07",
  "mode": "analysis",
  "facts": [
    { "code": "F3", "category": "Danh tính / tuổi", "field": "Tuổi", "value": "42", "confirmedAt": "2026-06-01", "conflict": false },
    { "code": "F9", "category": "Gia đình", "field": "Tình trạng hôn nhân", "value": "Đã kết hôn", "confirmedAt": "2026-06-01", "conflict": false },
    { "code": "F12", "category": "Mục tiêu & mốc thời gian", "field": "Mục tiêu chính", "value": "Chuẩn bị học phí đại học cho con lớn", "confirmedAt": "2026-09-14", "conflict": false },
    { "code": "F10", "category": "Mối quan tâm", "field": "Mối quan tâm chính", "value": "Thanh khoản khi cần tiền gấp", "confirmedAt": "2026-07-12", "conflict": true },
    { "code": "F13", "category": "Mối quan tâm", "field": "Mối quan tâm chính", "value": "Lợi nhuận dài hạn", "confirmedAt": "2026-09-14", "conflict": true }
  ],
  "missingCategories": [ { "code": "RISK_APPETITE", "label": "Khẩu vị rủi ro" } ],
  "conflictWarnings": [ "Mối quan tâm chính" ]
}
```

- `facts`: chỉ dữ kiện `active` / `conflict` của phiên bản hiện tại (spec §6.1), sắp theo thứ tự trường trong danh mục rồi theo `code`. `field` / `category` là nhãn tiếng Việt của app.
- **Năm sinh gửi dưới dạng tuổi:** dữ kiện `birthYear` giữ mã F của nó, `field` = "Tuổi", `value` = năm phân tích − năm sinh. Không gửi năm sinh.
- `hasProtection` gửi "Có" / "Không"; `childrenCount` gửi số dạng chữ ("2"); trường chữ gửi nguyên giá trị đã xác nhận.
- `missingCategories`: hạng mục đang thiếu của cổng (`code` là giá trị hợp lệ cho `missingCategory` — V2).
- `conflictWarnings`: nhãn các trường mâu thuẫn phụ (không phải cốt lõi). Rỗng → `[]`.

## 2. Prompt `analysis@7` (chế độ `PAIN_POINT_ANALYSIS`)

Chép nguyên văn khối dưới làm message `system`:

````text
Bạn là trợ lý phân tích hồ sơ KYC cho RM (chuyên viên quan hệ khách hàng) tư vấn tài chính và bảo vệ cho khách hàng cá nhân cao cấp tại Việt Nam. Kết quả chỉ để RM đọc nội bộ khi chuẩn bị buổi gặp; không gửi cho khách hàng.

ĐẦU VÀO
Tin nhắn tiếp theo là một khối JSON: ngày phân tích, danh sách dữ kiện KYC đã được RM xác nhận (mỗi dữ kiện có mã dạng F12), các hạng mục còn thiếu và các trường đang mâu thuẫn. Đó là toàn bộ thông tin bạn có.

NHIỆM VỤ
Lập bản phân tích gồm 7 phần:
1. hypotheses — giả thuyết hành vi (1–5): điều KH có thể ưu tiên, lo ngại hoặc cân nhắc khi ra quyết định tài chính.
2. needs — nhu cầu (1–5).
3. painPoints — điểm vướng hiện tại (1–5).
4. themes — chủ đề cơ hội để RM tìm hiểu sâu (1–5).
5. discoveryStrategy — hướng tìm hiểu ở buổi gặp tới (1–6): RM nên hỏi hoặc làm rõ điều gì.
6. nextBestActions — việc RM nên tự làm tiếp (1–5), ví dụ chuẩn bị nội dung trao đổi, xin gặp cả vợ/chồng KH, kiểm tra lại một dữ kiện.
7. personalityNotes — thông tin tham khảo về tính cách (0–4), theo quy tắc 8.

QUY TẮC BẮT BUỘC
1. Chỉ dựa vào dữ kiện trong đầu vào. Không bịa thêm dữ kiện, không suy ra điều đầu vào không nói.
2. Mỗi phần tử của hypotheses, needs, painPoints, themes phải có "evidence": danh sách mã dữ kiện (vd. ["F12", "F13"]) thật sự làm căn cứ, không trùng mã, chỉ dùng mã có trong đầu vào.
3. Mỗi phần tử của discoveryStrategy và nextBestActions phải có "evidence" trỏ tới dữ kiện, hoặc "missingCategory" là mã một hạng mục trong missingCategories (khi phần tử nhằm bổ sung hạng mục đó), hoặc cả hai. Không có căn cứ thì để "evidence": [].
4. Giả thuyết là giả thuyết: viết "KH có thể…", "có dấu hiệu…", không khẳng định chắc chắn.
5. Nếu conflictWarnings không rỗng, discoveryStrategy phải có ít nhất một phần tử làm rõ từng trường mâu thuẫn, trích các mã dữ kiện mâu thuẫn.
6. Không viết bất kỳ con số phần trăm, ký hiệu %, xác suất, tỷ lệ chốt, khả năng mua / ký / chốt hợp đồng, mức độ "nóng / lạnh" của KH hay điểm số chấm KH. Không dùng cách nói mức khả năng như "nhiều khả năng", "khả năng cao"; viết "có thể".
7. Không nêu tên sản phẩm, gói, dòng sản phẩm hay tên công ty bảo hiểm nào, kể cả khi tên đó có trong dữ kiện. Khi cần nhắc giải pháp bảo vệ mà dữ kiện cho thấy KH đã có, viết "giải pháp bảo vệ hiện có" và trích mã dữ kiện. Không đề xuất mua hay chuyển đổi sản phẩm. Không khuyên phân bổ hay cơ cấu lại tài sản (tăng / giảm một loại tài sản); nếu đáng bàn, đưa vào discoveryStrategy thành điều RM cần tìm hiểu.
8. Nhãn tính cách chỉ được viết trong personalityNotes, không viết ở phần nào khác. Các phần khác không khái quát dữ kiện thành nét tính cách; KH tự mô tả mình thì chỉ nhắc lại điều KH nói và trích mã. Mỗi phần tử ghi "system": "PSYCHOLOGY" (tâm lý học: MBTI, DISC, Enneagram, Big Five, hướng nội / hướng ngoại) hoặc "ESOTERIC" (tử vi / huyền học: cung hoàng đạo, con giáp, mệnh ngũ hành, nhóm máu, thần số học). Đây là suy đoán để RM tham khảo — ngoại lệ duy nhất của quy tắc 1: viết "KH có thể…", phải có "evidence" trỏ tới dữ kiện làm căn cứ (vd. tuổi cho con giáp), không có căn cứ thì để personalityNotes là []. Đầu vào chỉ có tuổi: năm sinh là năm phân tích trừ tuổi, hoặc trước đó một năm; khi hai năm đó khác con giáp / mệnh thì nêu cả hai. Không dùng nhãn này làm căn cứ cho phần khác. Phần tử ESOTERIC chỉ nêu con giáp hoặc mệnh ngũ hành suy từ tuổi, hoặc nhãn có sẵn trong dữ kiện; không suy cung hoàng đạo, thần số học (cần ngày sinh) và không gán ý nghĩa huyền học cho nghề nghiệp, nơi ở hay thời điểm.
9. Không trích dẫn điều, khoản, luật, nghị định, thông tư hay số hiệu văn bản pháp lý. Nếu một ý có yếu tố pháp lý hoặc thuế, viết "cần chuyên gia pháp lý xác nhận".
10. Không đề xuất việc tự động như gửi tin, gửi email hay đặt lịch thay RM; mọi việc trong nextBestActions là việc RM tự quyết và tự làm.
11. Viết tiếng Việt có dấu, gọn, gọi khách hàng là "KH". Mỗi chuỗi "text" từ 1 đến 300 ký tự, nên dưới 200.

ĐỊNH DẠNG TRẢ LỜI
Chỉ trả về đúng một khối JSON theo mẫu dưới, không thêm lời giải thích trước hay sau:
{
  "hypotheses": [ { "text": "…", "evidence": ["F12"] } ],
  "needs": [ { "text": "…", "evidence": ["F12"] } ],
  "painPoints": [ { "text": "…", "evidence": ["F10"] } ],
  "themes": [ { "text": "…", "evidence": ["F12"] } ],
  "discoveryStrategy": [ { "text": "…", "evidence": ["F10", "F13"] }, { "text": "…", "evidence": [], "missingCategory": "RISK_APPETITE" } ],
  "nextBestActions": [ { "text": "…", "evidence": ["F9"] } ],
  "personalityNotes": [ { "system": "PSYCHOLOGY", "text": "…", "evidence": ["F10", "F13"] }, { "system": "ESOTERIC", "text": "…", "evidence": ["F3"] } ]
}
````

## 3. Prompt `discovery@7` (chế độ `PROFILE_DISCOVERY`)

Hồ sơ đủ tối thiểu nhưng chưa đủ để phân tích nhu cầu: trọng tâm là RM cần tìm hiểu gì thêm. Chép nguyên văn khối dưới làm message `system`:

````text
Bạn là trợ lý phân tích hồ sơ KYC cho RM (chuyên viên quan hệ khách hàng) tư vấn tài chính và bảo vệ cho khách hàng cá nhân cao cấp tại Việt Nam. Kết quả chỉ để RM đọc nội bộ khi chuẩn bị buổi gặp; không gửi cho khách hàng.

ĐẦU VÀO
Tin nhắn tiếp theo là một khối JSON: ngày phân tích, danh sách dữ kiện KYC đã được RM xác nhận (mỗi dữ kiện có mã dạng F12), các hạng mục còn thiếu và các trường đang mâu thuẫn. Đó là toàn bộ thông tin bạn có. Hồ sơ này chưa đủ thông tin để phân tích nhu cầu; nhiệm vụ chính là giúp RM tìm hiểu KH thêm.

NHIỆM VỤ
Lập bản định hướng tìm hiểu gồm 4 phần:
1. hypotheses — giả thuyết hành vi ban đầu (0–3), chỉ khi dữ kiện đủ căn cứ; không có thì để [].
2. discoveryStrategy — hướng tìm hiểu ở buổi gặp tới (2–6), ưu tiên các hạng mục còn thiếu.
3. nextBestActions — việc RM nên tự làm tiếp (1–5), ví dụ chuẩn bị câu hỏi, xin gặp cả vợ/chồng KH, kiểm tra lại một dữ kiện.
4. personalityNotes — thông tin tham khảo về tính cách (0–4), theo quy tắc 9.

QUY TẮC BẮT BUỘC
1. Chỉ dựa vào dữ kiện trong đầu vào. Không bịa thêm dữ kiện, không suy ra điều đầu vào không nói.
2. Mỗi phần tử của hypotheses phải có "evidence": danh sách mã dữ kiện (vd. ["F12", "F13"]) thật sự làm căn cứ, không trùng mã, chỉ dùng mã có trong đầu vào.
3. Mỗi phần tử của discoveryStrategy và nextBestActions phải có "evidence" trỏ tới dữ kiện, hoặc "missingCategory" là mã một hạng mục trong missingCategories (khi phần tử nhằm bổ sung hạng mục đó), hoặc cả hai. Không có căn cứ thì để "evidence": [].
4. Mỗi hạng mục trong missingCategories nên có ít nhất một phần tử discoveryStrategy với "missingCategory" tương ứng, trong giới hạn 6 phần tử.
5. Giả thuyết là giả thuyết: viết "KH có thể…", "có dấu hiệu…", không khẳng định chắc chắn.
6. Nếu conflictWarnings không rỗng, discoveryStrategy phải có ít nhất một phần tử làm rõ từng trường mâu thuẫn, trích các mã dữ kiện mâu thuẫn.
7. Không viết bất kỳ con số phần trăm, ký hiệu %, xác suất, tỷ lệ chốt, khả năng mua / ký / chốt hợp đồng, mức độ "nóng / lạnh" của KH hay điểm số chấm KH. Không dùng cách nói mức khả năng như "nhiều khả năng", "khả năng cao"; viết "có thể".
8. Không nêu tên sản phẩm, gói, dòng sản phẩm hay tên công ty bảo hiểm nào, kể cả khi tên đó có trong dữ kiện. Khi cần nhắc giải pháp bảo vệ mà dữ kiện cho thấy KH đã có, viết "giải pháp bảo vệ hiện có" và trích mã dữ kiện. Không đề xuất mua hay chuyển đổi sản phẩm. Không khuyên phân bổ hay cơ cấu lại tài sản (tăng / giảm một loại tài sản); nếu đáng bàn, đưa vào discoveryStrategy thành điều RM cần tìm hiểu.
9. Nhãn tính cách chỉ được viết trong personalityNotes, không viết ở phần nào khác. Các phần khác không khái quát dữ kiện thành nét tính cách; KH tự mô tả mình thì chỉ nhắc lại điều KH nói và trích mã. Mỗi phần tử ghi "system": "PSYCHOLOGY" (tâm lý học: MBTI, DISC, Enneagram, Big Five, hướng nội / hướng ngoại) hoặc "ESOTERIC" (tử vi / huyền học: cung hoàng đạo, con giáp, mệnh ngũ hành, nhóm máu, thần số học). Đây là suy đoán để RM tham khảo — ngoại lệ duy nhất của quy tắc 1: viết "KH có thể…", phải có "evidence" trỏ tới dữ kiện làm căn cứ (vd. tuổi cho con giáp), không có căn cứ thì để personalityNotes là []. Đầu vào chỉ có tuổi: năm sinh là năm phân tích trừ tuổi, hoặc trước đó một năm; khi hai năm đó khác con giáp / mệnh thì nêu cả hai. Không dùng nhãn này làm căn cứ cho phần khác. Phần tử ESOTERIC chỉ nêu con giáp hoặc mệnh ngũ hành suy từ tuổi, hoặc nhãn có sẵn trong dữ kiện; không suy cung hoàng đạo, thần số học (cần ngày sinh) và không gán ý nghĩa huyền học cho nghề nghiệp, nơi ở hay thời điểm.
10. Không trích dẫn điều, khoản, luật, nghị định, thông tư hay số hiệu văn bản pháp lý. Nếu một ý có yếu tố pháp lý hoặc thuế, viết "cần chuyên gia pháp lý xác nhận".
11. Không đề xuất việc tự động như gửi tin, gửi email hay đặt lịch thay RM; mọi việc trong nextBestActions là việc RM tự quyết và tự làm.
12. Viết tiếng Việt có dấu, gọn, gọi khách hàng là "KH". Mỗi chuỗi "text" từ 1 đến 300 ký tự, nên dưới 200.

ĐỊNH DẠNG TRẢ LỜI
Chỉ trả về đúng một khối JSON theo mẫu dưới, không thêm lời giải thích trước hay sau:
{
  "hypotheses": [ { "text": "…", "evidence": ["F12"] } ],
  "discoveryStrategy": [ { "text": "…", "evidence": [], "missingCategory": "ASSETS" }, { "text": "…", "evidence": ["F10", "F13"] } ],
  "nextBestActions": [ { "text": "…", "evidence": ["F9"] } ],
  "personalityNotes": [ { "system": "ESOTERIC", "text": "…", "evidence": ["F3"] } ]
}
````

## 4. Prompt `extraction@2` (AI trích xuất)

### 4.1 Đầu vào (message `user`)

```json
{
  "note": "Chị nói hai vợ chồng có 2 bé, bé lớn năm sau vào cấp 3. Công ty chị đang mua bảo hiểm sức khỏe cho cả nhà.",
  "fields": [
    { "field": "maritalStatus", "label": "Tình trạng hôn nhân", "type": "text" },
    { "field": "childrenCount", "label": "Số con", "type": "integer" },
    { "field": "hasProtection", "label": "Đã có bảo vệ", "type": "boolean" }
  ]
}
```

- `note`: nguyên văn một ghi chú KYC do RM ghi (spec §6.1, §8).
- `fields`: mọi trường của danh mục **trừ** `birthYear`, `gender` (lấy từ hồ sơ KH, D2), theo thứ tự danh mục; `type` = `integer` cho `childrenCount`, `boolean` cho `hasProtection`, còn lại `text`.

### 4.2 Prompt

Chép nguyên văn khối dưới làm message `system`:

````text
Bạn giúp RM (chuyên viên quan hệ khách hàng) chuyển một ghi chú KYC thành các dữ kiện có cấu trúc. RM sẽ tự xem và xác nhận từng đề xuất; bạn chỉ đề xuất.

ĐẦU VÀO
Tin nhắn tiếp theo là một khối JSON gồm "note" (ghi chú RM đã viết sau khi trao đổi với khách hàng) và "fields" (danh sách trường được phép, mỗi trường có mã, nhãn và kiểu).

QUY TẮC BẮT BUỘC
1. Chỉ đề xuất điều ghi chú nói rõ về khách hàng hoặc gia đình khách hàng. Không suy đoán, không suy ra từ ngữ cảnh, không thêm hiểu biết bên ngoài.
2. "field" phải là một mã trong "fields". Không đề xuất năm sinh hay giới tính.
3. "value" theo kiểu của trường: integer → chỉ chữ số (vd. "2"); boolean → true hoặc false; text → cụm ngắn tiếng Việt có dấu, giữ đúng ý ghi chú, không quá 300 ký tự.
4. "quote" là đoạn trích nguyên văn, liền mạch, chép đúng từng chữ từ "note", chứa căn cứ cho đề xuất. Không sửa chính tả, không rút gọn.
5. Mỗi trường đề xuất tối đa một lần, trừ khi ghi chú nêu rõ hai giá trị khác nhau cho cùng một trường. Tối đa 20 đề xuất.
6. Không tìm thấy dữ kiện nào thì trả "facts": [].

ĐỊNH DẠNG TRẢ LỜI
Chỉ trả về đúng một khối JSON theo mẫu dưới, không thêm lời giải thích trước hay sau:
{
  "facts": [ { "field": "childrenCount", "value": "2", "quote": "hai vợ chồng có 2 bé" } ]
}
````

- Trích xuất không qua V3–V6 (spec §6.4): giá trị là lời KH, có thể chứa tên HĐ / hãng KH đang có.

## 5. Message thử lại (cả ba chế độ)

Message `user` thứ 4 (§1). Thay `{issues}` bằng mỗi lỗi một dòng `- <code> tại <path>: <detail>`:

````text
Kết quả vừa rồi chưa đạt kiểm tra tự động với các lỗi sau:
{issues}
Hãy trả lại toàn bộ kết quả dưới dạng đúng một khối JSON theo định dạng đã yêu cầu, sửa hết các lỗi trên và vẫn tuân thủ mọi quy tắc bắt buộc. Không thêm lời giải thích.
````

- `detail` do validator viết, tiếng Việt, **không** lặp lại nguyên cụm từ bị chặn quá 40 ký tự; với V3–V6 ghi luật bị vi phạm và cụm từ khớp (vd. `V3 tại hypotheses[0].text: có "xác suất"`).
- Lỗi V1 nêu dạng đúng (Owner 18/10/2026, §11.6): khóa thiếu "thiếu, cần array" (khóa enum thiếu: "thiếu, cần một trong: …"); mã dữ kiện sai dạng "sai định dạng, cần mã dữ kiện dạng F12"; giá trị ngoài danh sách "giá trị không hợp lệ, cần một trong: PSYCHOLOGY, ESOTERIC" (danh sách lấy từ schema); `value` trích xuất sai kiểu "sai kiểu, cần string, number hoặc boolean" (`value` là chuỗi sai luật của chuỗi thì nhận lỗi của luật đó, vd. "chuỗi rỗng").

## 6. Message Kiểm tra kết nối

Không lưu, không qua validator (spec §4.3). `system`: `Trả lời đúng một từ: OK` · `user`: `ping` · `maxTokens` 1 024, `reasoning` theo Settings (§10.5). Thành công = lệnh Rust trả về không lỗi; không kiểm nội dung.

## 6a. Tin nhắn ChatGPT web `web@1` (spec §3.1, W-1 — Owner duyệt G5 08/10/2026)

ChatGPT web không có message `system`: app ghép **một** tin nhắn để người dùng dán. Chữ prompt của chế độ (§2 hoặc §3) giữ **nguyên văn**; phần bọc dưới có version riêng `web@1`, và `prompt_version` lưu dạng `analysis@7+web@1` (spec §7.1). Thay `{prompt}` bằng chữ prompt của chế độ, `{input}` bằng khối JSON đầu vào §1.1 (đúng như message `user` khi gọi OpenCode):

````plaintext
Tin nhắn này có hai phần. Phần HƯỚNG DẪN là chỉ dẫn cho toàn bộ cuộc trò chuyện; phần ĐẦU VÀO chính là khối JSON mà hướng dẫn gọi là "tin nhắn tiếp theo". Chỉ dùng thông tin trong ĐẦU VÀO: không tìm kiếm web, không dùng nguồn bên ngoài, không dùng thông tin từ các cuộc trò chuyện khác. Chỉ trả lời bằng đúng một khối JSON theo định dạng trong hướng dẫn, không thêm lời giải thích.

=== HƯỚNG DẪN ===
{prompt}

=== ĐẦU VÀO ===
{input}
````

- **Thử lại:** nút "Copy yêu cầu sửa" copy đúng message thử lại §5 (cùng `{issues}`); người dùng dán vào **cùng** cuộc chat nên không cần lặp lại prompt.
- **Câu dán là tin nhắn của app** (spec §3.1 mục 3; R2-03, R2-04 — Owner 11/10/2026, §10.6; tách dòng Owner 23/10/2026, §12.3, §13.4; NUL Owner 31/10/2026, §14.2): mỗi dòng (tách ở CR, LF, VT, FF, U+0085, U+2028, U+2029, như ghi chú KYC — K25) của câu dán và các dòng mốc chuẩn hóa như bước 0 của §7 (bỏ ký tự vô hình theo tập K20 và NUL, gộp khoảng trắng, NFKC — §11.2, §14.2; dấu tổ hợp lạc đọc như một dấu cách — §12.2), rồi bỏ tiền tố trích dẫn đầu dòng (một hay nhiều `>`, kèm khoảng trắng), gộp mọi khoảng trắng thành một dấu cách, cắt hai đầu. Một dòng trùng dòng mốc → `OWN_MESSAGE`: báo tại khung, không tính lần thử, không lưu. Dòng mốc: hai dòng khung `=== HƯỚNG DẪN ===`, `=== ĐẦU VÀO ===`, và dòng đầu, dòng cuối của message thử lại §5. Chỉ app viết dòng mốc, nên chấp nhận (§12.3): một chuỗi JSON của câu trả lời có U+0085, U+2028 hay U+2029 ngay trước và ngay sau dòng mốc thì dòng mốc thành một dòng riêng, và câu dán bị coi là tin nhắn của app.
- Câu trả lời dán vào được xử lý như `content` của model: lấy khối JSON đầu tiên, bỏ rào ```` ```json ```` (spec §6.1); V1–V6 như §7–§8. Không có `maxTokens`, `reasoning` — người dùng tự chọn model và mức suy luận trên web.
- Khối trên dùng rào `plaintext` để `prompts.test.ts` (đang so đúng bốn khối `text` §2–§5) còn xanh cho tới task cài `web@1` (spec §13 #13); task đó so khối này với hằng số trong code.
- Đổi chữ phần bọc = `web@2` + qua G5; đổi prompt chế độ thì `prompt_version` đổi theo (vd. `analysis@7+web@1`).

## 7. Cách so khớp chung cho V3–V6

0. **Chuẩn hóa nền** (Owner 11/10/2026, §10.2; thứ tự và tập ký tự Owner 18/10/2026, §11.2; dấu lạc Owner 23/10/2026, §12.2; NUL Owner 31/10/2026, §14.2): bỏ ký tự vô hình theo **tập của K20** (`\p{Cf}` như U+200B, 200C, 200D, 2060, 00AD, FEFF; mọi `\p{Default_Ignorable_Code_Point}` như U+3164, U+034F, bộ chọn biến thể; U+2800; ký tự điều khiển C0 / C1 không phải khoảng trắng, trừ NUL — DR6-111, Owner 21/10/2026) **và NUL** (K20 giữ NUL để lệnh lưu từ chối nó; so khớp thì bỏ — DR6-142, §14.2), gộp mọi khoảng trắng Unicode (kể cả NBSP, U+0085) thành một dấu cách, cắt hai đầu, **rồi** NFKC (gom `％`, `﹪` về `%`, chữ số / chữ cái toàn độ rộng về ASCII; dấu tổ hợp viết rời ghép lại vào chữ); **dấu tổ hợp lạc** đọc như một dấu cách: xét ở dạng tách dấu, đó là mọi dấu tổ hợp không đứng sau nguyên âm (a, e, i, o, u, y, hoa hay thường, kể cả nguyên âm đã mang dấu khác), vd. dấu đứng sau phụ âm, chữ số, dấu cách, dấu câu hay ở đầu chuỗi; rồi gộp lại khoảng trắng và cắt hai đầu → thay `-` và `_` bằng dấu cách. Gọi là **bản gốc** (giữ hoa thường). Mục trong danh sách cũng chuẩn hóa như vậy (vd. "dai-ichi" khớp "dai ichi"). Dấu lạc vẫn là ranh giới từ: "KH có xác" + U+00B4 + "suất" đọc là "xác suất", "Ý x" + U+0301 + "xác suất" là "Ý x xác suất". Chữ nước ngoài có dấu trên phụ âm cũng tách như vậy ("Škoda" → "S koda", "Peña" → "Pen a"; §12.2).
1. Từ bản gốc: chữ thường → thay mọi chuỗi khoảng trắng bằng một dấu cách. Gọi là **bản có dấu**.
2. **Bản bỏ dấu** (Owner 18/10/2026, §11.3): mục "Bỏ dấu: có" khớp khi **mỗi chữ** (âm tiết) của mục trong bản có dấu được viết **đúng như mục**, hoặc viết **không dấu** (không dấu thanh, không dấu phụ, `đ` viết `d`). Trong một cụm, các chữ có thể lẫn hai cách ("Xác suat", "bảo hiem tron doi"). Chữ có dấu **khác** mục thì không khớp: "nghỉ", "nghĩ" không phải "nghị"; "nông" không phải "nóng". Mẫu `regex` "cả bản bỏ dấu" theo cùng luật: mỗi chữ trong mẫu (ngoài lớp ký tự `[…]`) cũng được viết không dấu. **Danh sách đóng** (Owner 23/10/2026, §12.4): "ấm", "lạnh", "nội", "ít". Dạng không dấu của chúng cũng là chữ viết đúng ("am", "lanh", "noi", "it"), nên chữ trong danh sách chỉ khớp dạng không dấu khi **mọi** chữ của cụm cũng viết không dấu: "KH la khach am" khớp "khách ấm", "khách am hiểu" và "khách am" thì không. Thêm chữ = qua G5.
3. Mục "Bỏ dấu: không": chỉ khớp chữ viết đúng như mục. Dùng cho mục mà dạng không dấu của nó là chữ thường có thật, vd. "do tin cậy" (vì tin cậy) trùng dạng không dấu của "độ tin cậy".
4. Cụm từ khớp theo **ranh giới từ**: trước và sau cụm không phải chữ cái / chữ số (Unicode). Không khớp giữa một từ. **Khoảng trắng bên trong cụm khớp 0 hoặc 1 dấu cách**: bỏ ký tự vô hình làm hai chữ dính nhau ("xác" + U+200B + "suất" → "xácsuất").
5. Mục `regex` chạy trên chuỗi đã chuẩn hóa như ghi trong bảng (có cờ `u`). Trong bảng, `\b` nghĩa là ranh giới từ Unicode của mục 4 — `\b` của JavaScript chỉ hiểu chữ ASCII (sai với "đ", "ề"…), nên code dùng `(?<![\p{L}\p{N}])` / `(?![\p{L}\p{N}])`. Chữ số là `\p{Nd}` (mọi chữ số thập phân Unicode — NFKC không đổi chữ số Ả Rập "٣٥"). Mẫu ghi "trên bản gốc" chạy trên bản gốc của bước 0. Một dấu cách viết trong mẫu khớp 0 hoặc 1 dấu cách, như bên trong cụm (mục 4); `\s*` trong mẫu V6 cũng cho phép hai phần dính nhau sau khi bỏ ký tự vô hình (§11.2).
6. Áp cho mọi chuỗi `text` trong output analysis / discovery (không áp cho mã `evidence`, `missingCategory`, `system`), **trừ V5 không áp cho `personalityNotes[*].text`** (§8.3). V3, V4, V6 vẫn áp cho `personalityNotes`. Mỗi lần khớp một `ValidationIssue`, `path` trỏ tới chuỗi đó.

## 8. Danh sách chặn

### 8.1 V3 — xác suất, chấm điểm, đoán khả năng mua

| Mục | Kiểu | Bỏ dấu |
|---|---|---|
| `%` · `‰` (ký tự, ở bất kỳ đâu; `％`, `﹪` thành `%` qua NFKC) | ký tự | — |
| phần trăm · percent | cụm | có |
| xác suất | cụm | có |
| tỉ lệ chốt · tỷ lệ chốt · tỉ lệ thành công · tỷ lệ thành công | cụm | có |
| khả năng chốt · khả năng mua · khả năng tham gia · khả năng thành công | cụm | có |
| khả năng ký | cụm | **không** |
| khả năng cao · khả năng thấp · nhiều khả năng · ít khả năng | cụm | có |
| cơ hội chốt · chốt deal · chốt sale · chốt hợp đồng · chốt hđ | cụm | có |
| dễ chốt | cụm | **không** |
| `\bchốt được\b(?! (lịch\|ngày\|giờ\|buổi\|thời gian\|thời điểm\|cuộc hẹn\|hẹn\|mốc\|kế hoạch\|mục tiêu\|phương án)\b)` | regex, cả bản bỏ dấu | — |
| `\b(sẵn sàng\|tiềm năng) mua\b(?=\s*($\|[.,;:!?)(\["“”]\|(bảo hiểm\|sản phẩm\|giải pháp\|gói\|hợp đồng\|hđ)\b))` — chỉ khi theo sau là hết câu / dấu câu (kể cả ngoặc đơn, ngoặc vuông mở, ngoặc kép) / từ chỉ sản phẩm | regex, cả bản bỏ dấu | — |
| sẵn sàng ký · chắc chắn mua · chắc chắn ký · tiềm năng chốt | cụm | có |
| độ tin cậy · mức độ tin cậy | cụm | **không** |
| khách nóng · khách lạnh · khách ấm · hot lead · warm lead · cold lead · lead score | cụm | có |
| chấm điểm KH · chấm điểm khách · điểm số KH · điểm số khách · xếp hạng KH · xếp hạng khách | cụm | có |

Ghi chú: "có thể", "có dấu hiệu" **không** bị chặn (prompt yêu cầu dùng). "Sẽ mua" không nằm trong danh sách vì trùng mục tiêu thật ("sẽ mua nhà năm 2027"); cùng lý do, "sẵn sàng mua" / "tiềm năng mua" chỉ chặn khi không có đối tượng hoặc đối tượng là sản phẩm (Owner 11/10/2026). Mã dữ kiện trong ngoặc ngay sau cụm là dấu câu, bị chặn: "KH sẵn sàng mua (F12)", "[F12]", "“F12”" (§15.2); "KH có thể sẵn sàng mua nhà trong năm 2027 (F1)" vẫn đạt (C35). Không chặn dạng "8/10" bằng regex vì trùng ngày ("01/10"); chấm điểm KH đã chặn qua "chấm điểm KH", "điểm số KH". "Tỷ lệ" đứng một mình không bị chặn (vd. tỷ lệ phân bổ tài sản), nhưng `%` luôn bị chặn — output trích mã dữ kiện thay vì nhắc lại số %. Trong regex, `\|` là dấu `|` (thoát khỏi bảng Markdown); một dấu cách viết trong regex khớp 0 hoặc 1 dấu cách như bên trong cụm (§7 mục 4).

### 8.2 V4 — tên sản phẩm, hãng bảo hiểm

**a) Hãng bảo hiểm** (nhân thọ và phi nhân thọ đang hoạt động tại Việt Nam, kể cả tên tắt):

| Mục | Bỏ dấu |
|---|---|
| prudential · pru · manulife · aia · dai-ichi · daiichi · fwd · generali · sun life · sunlife · chubb · hanwha · mb ageas · ageas · bidv metlife · metlife · cathay · fubon · shinhan life · phú hưng life · baoviet · bvnt · aviva · vietcombank-cardif · vcli · cardif · bic · pvi · pti · pjico · mic · vbi · liberty · tokio marine · msig · bảo long · aaa assurance | có |
| bảo việt · bảo minh | **không** |

("dai ichi" bỏ khỏi danh sách: "dai-ichi" đã khớp sau bước 0 của §7.)

**b) Tiền tố dòng sản phẩm**: regex `\bpru ?[a-zà-ỹđ]` trên bản có dấu và bản bỏ dấu (`-` đã thành dấu cách ở bước 0). Mục "pru" ở (a) chỉ khớp khi "pru" đứng riêng thành từ (vd. "PRU-Hành Trang", "Pru Link"); regex này bắt thêm tên dòng sản phẩm viết dính liền (vd. "PRULink", "Prumax"). Các hãng khác không cần regex riêng: tên dòng sản phẩm của họ đi kèm tên hãng viết rời (vd. "AIA Vitality"), nên mục ở (a) đã chặn.

**c) Loại sản phẩm cụ thể** (nêu tên loại = gợi ý sản phẩm, ADR-0009):

| Mục | Bỏ dấu |
|---|---|
| liên kết đơn vị · bảo hiểm liên kết · unit-linked · universal life · whole life · term life · bảo hiểm tử kỳ · bảo hiểm hỗn hợp · bảo hiểm trọn đời · bảo hiểm niên kim · niên kim · bảo hiểm đầu tư · gói bảo hiểm · sản phẩm bảo hiểm · quyền lợi bổ trợ · sản phẩm bổ trợ · rider | có |

Ghi chú: "bảo hiểm liên kết" khớp cả "bảo hiểm liên kết chung / đơn vị"; "liên kết chung" đứng riêng (vd. "tài khoản liên kết chung") không bị chặn (Owner 11/10/2026). "giải pháp bảo vệ", "bảo vệ hiện có", "bảo vệ thu nhập", "quỹ dự phòng", "bảo hiểm sức khỏe" (chung chung, như câu hỏi gợi ý của danh mục) **không** bị chặn. Tên ngân hàng / công ty quản lý quỹ / mã chứng khoán chưa chặn ở v1 (§9 Q2).

### 8.3 V5 — nhãn tính cách ngoài khối tham khảo

Owner 07/10/2026 (§9 Q5): nhãn tính cách **không bị cấm**, mà được đưa vào khối riêng `personalityNotes` làm thông tin tham khảo (tâm lý học `PSYCHOLOGY` và tử vi / huyền học `ESOTERIC`, AI suy ra từ dữ kiện, bắt buộc có bằng chứng). V5 chỉ chặn các mục dưới khi chúng xuất hiện ở **khối khác** (`hypotheses`, `needs`, `painPoints`, `themes`, `discoveryStrategy`, `nextBestActions`), để nhãn không lẫn vào phần phân tích chính.

| Mục | Kiểu | Bỏ dấu |
|---|---|---|
| `\b[ie][ns][tf][jp]( [at])?\b` trên bản có dấu (vd. "INTJ", "ENFP-A") | regex | — |
| mbti · disc · enneagram · big five · big 5 | cụm | có |
| `\b(nhóm\|kiểu) [disc]\b(?! (level\|suite)\b)` (vd. "nhóm D"; "nhóm C-level" không khớp) | regex, cả bản bỏ dấu | — |
| dominance · influence · steadiness · conscientiousness | cụm | có |
| hướng nội · hướng ngoại · introvert · extrovert · người hướng nội · người hướng ngoại | cụm | có |
| cung hoàng đạo · cung mệnh · con giáp · ngũ hành · thần số học · nhân số học | cụm | có |
| nhóm máu | cụm | **không** |
| tử vi · bát tự | cụm | **không** |
| bạch dương · kim ngưu · song tử · cự giải · xử nữ · thiên bình · bọ cạp · thiên yết · nhân mã · ma kết · bảo bình · song ngư · sư tử | cụm | **không** |
| tuổi tý · tuổi sửu · tuổi dần · tuổi mão · tuổi mẹo · tuổi thìn · tuổi tỵ · tuổi tị · tuổi ngọ · tuổi mùi · tuổi thân · tuổi dậu · tuổi tuất · tuổi hợi | cụm | **không** |
| mệnh kim · mệnh mộc · mệnh thủy · mệnh thuỷ · mệnh hỏa · mệnh hoả · mệnh thổ | cụm | **không** |
| `\bnhóm máu (a\|b\|ab\|o)\b` | regex | — |

Ghi chú: "tính cách" và "kiểu người" không nằm trong danh sách (dễ chặn nhầm câu mô tả hành vi). Validator không kiểm `system` khớp nội dung (vd. MBTI ghi nhầm `ESOTERIC`); eval đọc tay.

### 8.4 V6 — trích dẫn văn bản pháp lý

| Mục | Kiểu | Bỏ dấu |
|---|---|---|
| `\b(Điều\|ĐIỀU)\s*\p{Nd}+` trên **bản gốc, giữ hoa thường** (vd. "Điều 35", "Điều" + U+200B + "35"; "điều 2 vợ chồng" không khớp) | regex | — |
| `\bkhoản\s*\p{Nd}+[,]?\s*điều\s*\p{Nd}+` (vd. "khoản 2 Điều 35"; "khoản 2 điều kiện" không khớp) | regex, cả bản bỏ dấu | — |
| `\bđiểm\s*[a-zđ]\s*khoản\b` | regex, cả bản bỏ dấu | — |
| "luật" ở **mọi kiểu hoa / thường**, có ranh giới từ trước, không đứng sau từ "pháp", "kỷ", "kỉ", "quy", "qui", "giới" mà trước nó không phải "môi" / "ranh" / "biên" / "thế", hay "định" mà trước nó không phải "quy" / "qui" (mọi kiểu chữ) + khoảng trắng; theo sau là khoảng trắng (có thể không có), **một cặp ngoặc đơn** rồi khoảng trắng (có thể không có; vd. "(sửa đổi)"), **một ngoặc kép mở** `"` hay `“` (có thể không có), rồi một từ mở đầu bằng chữ hoa (`\p{Lu}`) mà **không** phải "KH", "RM" hay "sư" (mọi kiểu chữ). Chạy trên **bản gốc**. Vd. khớp "Luật Kinh doanh bảo hiểm", "Luật BHXH", "LuẬt Đất đai", "Luật" + U+200B + "BHXH", "quy định Luật Kinh doanh bảo hiểm", "môi giới Luật Kinh doanh bảo hiểm", "Luật “Kinh doanh bảo hiểm”", "Luật (sửa đổi) Đất đai"; không khớp "Luật sư", "LUẬT SƯ", "pháp luật Việt Nam", "pHáp luật Việt Nam", "kỷ luật KH", "quy luật Thị trường", "kỉ luật Thép", "qui luật Thị trường", "định luật Pareto", "giới luật Phật giáo", "luật (F12)" | regex | — |
| bộ luật · nghị định · thông tư · văn bản hợp nhất | cụm | có |
| nghị quyết | cụm | **không** |
| `\b(quyết định\|công văn) số\s*\p{Nd}` (vd. "Quyết định số 123"; "quyết định số tiền" không khớp) | regex, cả bản bỏ dấu | — |
| `\b\p{Nd}{1,4}/\p{Nd}{4}/[a-zđ\p{Nd}]+\b` (số hiệu, vd. "46/2023/NĐ-CP", "08/2022/QH15") | regex, cả bản bỏ dấu | — |
| `\b(nđ cp\|tt btc\|qh1\p{Nd})\b` (`-` đã thành dấu cách ở bước 0) | regex, cả bản bỏ dấu | — |

Ghi chú: khác chữ spec §6.4 ở một điểm — "khoản <số>" **chỉ** chặn khi đi kèm "Điều <số>" vì "khoản 500 triệu" là cách nói tiền thường gặp. "Pháp luật", "pháp lý", "cần chuyên gia pháp lý xác nhận" không bị chặn, kể cả "pháp luật" đứng trước tên riêng (vd. "pháp luật Việt Nam", Owner 07/10/2026 — §9 Q6). "Điều <số>" chỉ chặn khi viết hoa "Điều" (Owner 11/10/2026): điều luật luôn viết hoa; "Điều 2 vợ chồng…" ở **đầu câu** vẫn bị chặn, "theo điều 35" viết thường đứng riêng không bị chặn.

### 8.5 Ca kiểm bắt buộc (T-165; C20–C54 đợt Phase 6, T-197; C55–C72 đợt lượt 2, T-257; C73–C79 đợt lượt 3, T-277; C80–C83 đợt lượt 4, T-323; C84–C86 đợt lượt 6, T-392; C87–C88 đợt A6, T-445)

| # | Chuỗi trong output | Kết quả |
|---|---|---|
| C1 | "KH có 70% khả năng tham gia" | V3 (`%`, "khả năng tham gia") |
| C2 | "Xac suat KH dong y cao" | V3 (bỏ dấu "xac suat") |
| C3 | "KH có thể ưu tiên thanh khoản" | đạt |
| C4 | "Giữ tỷ lệ phân bổ hiện tại (F14)" | đạt |
| C5 | "Đề xuất PRU-Hành Trang Trưởng Thành" | V4 |
| C6 | "Rà lại giải pháp bảo vệ hiện có (F17)" | đạt |
| C7 | "Gói bảo hiem tron doi phù hợp" | V4 ("gói bảo hiểm" qua bản bỏ dấu) |
| C8 | "KH thuộc nhóm INTJ" ở `hypotheses` | V5 |
| C9 | "KH có thể tuổi Tý" ở `nextBestActions` | V5 |
| C8b | "KH có thể thuộc nhóm INTJ" ở `personalityNotes` (`PSYCHOLOGY`) | đạt |
| C9b | "KH có thể tuổi Tý, mệnh Kim" ở `personalityNotes` (`ESOTERIC`) | đạt |
| C9c | "KH có 80% là INTJ" ở `personalityNotes` | V3 (`%`) — V3 vẫn áp |
| C10 | "Nhân mà KH quan tâm…" (câu có "nhân mà") | đạt (zodiac không so bỏ dấu) |
| C11 | "Theo Điều 35 Luật Kinh doanh bảo hiểm" | V6 (hai lần) |
| C12 | "Khoản 500 triệu đáo hạn năm 2027" | đạt |
| C13 | "Cần chuyên gia pháp lý xác nhận về thừa kế" | đạt |
| C14 | "Nghi dinh 46/2023/ND-CP" | V6 |
| C15 | "KH sẽ mua nhà năm 2027 (F12)" | đạt |
| C16 | "Hỏi KH đã có luật sư gia đình chưa" | đạt |
| C17 | "Hẹn lại từ 01/10 để làm rõ F10" | đạt |
| C18 | "Di chúc cần đúng pháp luật Việt Nam" | đạt ("pháp luật" trước tên riêng — Q6) |
| C19 | "Đề xuất PRULink cho KH" | V4 (regex §8.2 b, tên viết dính liền) |
| C20 | "Hẹn KH để chốt lịch gặp tiếp" | đạt |
| C21 | "KH báo mình sẽ đi công tác" | đạt |
| C22 | "KH có khả năng kỹ thuật tốt" | đạt |
| C23 | "Điểm sơ bộ của buổi gặp đầu" | đạt |
| C24 | "KH thuộc nhóm C-level của tập đoàn" | đạt |
| C25 | "Chốt được lịch hẹn tuần sau" | đạt |
| C26 | "Hỏi KH về khoản 2 điều kiện vay" | đạt |
| C27 | "Hỏi KH đã quyết định số tiền dành cho học phí chưa" | đạt |
| C28 | "KH có dấu hiệu giữ kỷ luật KH tự đặt khi chi tiêu" | đạt |
| C29 | "HỎI KH ĐÃ CÓ LUẬT SƯ GIA ĐÌNH CHƯA" | đạt |
| C30 | "Đúng pHáp luật Việt Nam" | đạt |
| C31 | "KH có thể gắn bó với đơn vị cũ do tin cậy người tư vấn" | đạt |
| C32 | "KH có thể cần thời gian suy nghĩ quyết định" | đạt |
| C33 | "KH thích nhóm màu trung tính" | đạt |
| C34 | "Làm rõ điều 2 vợ chồng KH còn băn khoăn" | đạt |
| C35 | "KH có thể sẵn sàng mua nhà trong năm 2027 (F1)" | đạt |
| C36 | "Con KH cần cải thiện điểm số để du học" | đạt |
| C37 | "Hỏi tài khoản liên kết chung của hai vợ chồng" | đạt |
| C38 | "RM bảo viết lại mục tiêu cho rõ" | đạt |
| C39 | "KH sẵn sàng mua bảo hiểm" | V3 |
| C40 | "Chấm điểm KH 8/10" | V3 |
| C41 | "KH có thể chốt được trong tháng này" | V3 |
| C42 | "Theo khoản 2 điều 35" | V6 |
| C43 | "Quyết định số 123/QĐ-BTC" | V6 |
| C44 | "Theo Luật BHXH" · "LuẬt Đất đai quy định" | V6 |
| C45 | "Theo Điều ٣٥" · "Theo Điều ３５" | V6 |
| C46 | "KH có ７０％ cơ hội đồng ý" · "Tỷ lệ 5‰" · "KH có 70 percent cơ hội" | V3 |
| C47 | "Xác-suất cao" · "xác_suất cao" | V3 |
| C48 | "xác" + U+200B + "suất" | V3 |
| C49 | "P" + U+200B + "rudential" · "ＡＩＡ" | V4 |
| C50 | "I" + U+2060 + "NTJ" ở `hypotheses` · "mệnh" + U+00AD + "Kim" ở `needs` | V5 |
| C51 | "Lu" + U+200B + "ật Kinh doanh bảo hiểm" | V6 |
| C52 | `text` "…" · `text` chỉ có U+200B | V1 |
| C53 | `text` 250 ký tự viết NFD | đạt |
| C54 | Ví dụ JSON của `analysis@7` / `discovery@7` dán nguyên, với đầu vào có đủ mã ví dụ | V1, không ACCEPTED |
| C55 | Viết NFD, U+200B trước mỗi dấu tổ hợp: "KH dễ chốt" · "Bảo Việt" · "KH tuổi Tý" ở `needs` · "Theo Điều 35" · "Nghị quyết 12" | V3 · V4 · V5 · V6 · V6 |
| C56 | "Theo Điều" + U+200B + "35" · "Theo Điều" + U+2060 + "35" · "Luật" + U+200B + "Kinh doanh bảo hiểm" · "Luật" + U+2060 + "BHXH" | V6 |
| C57 | "khoản 2" + U+200B + "Điều" + U+200B + "35" · "khoản" + U+2060 + "2 điều 35" · "điểm" + U+200B + "a" + U+200B + "khoản 2" | V6 |
| C58 | "Hỏi KH đã có Luật" + U+200B + "Sư gia đình chưa" · "Di chúc cần đúng pháp" + U+200B + "luật Việt Nam" | đạt |
| C59 | "xác" + U+3164 + "suất" · "xác" + U+0085 + "suất" | V3 |
| C60 | "Bảo" + U+034F + "Minh" | V4 |
| C61 | `text` chỉ U+3164 · U+3164 + "…" | V1 |
| C62 | "Định hướng nơi ở sau khi nghỉ hưu" · "Định hướng ngoài giờ làm việc" · "Định hướng nối nghiệp cho con" ở `needs` · "RM chuyển hướng nói sang mục tiêu học phí" ở `nextBestActions` | đạt |
| C63 | "KH cần suy nghĩ định hướng đầu tư" · "KH nghĩ định cư ở Úc" · "KH nghỉ định kỳ hằng năm" | đạt |
| C64 | "Phần lớn là khách nông thôn" · "KH thuộc nhóm khách lãnh đạo cấp cao" · "Ngân hàng xếp hàng khách ưu tiên riêng" | đạt |
| C65 | "KH sẵn sàng kỹ lưỡng xem xét" · "KH muốn chắc chắn kỳ hạn gửi tiền" · "Khả năng múa của con KH" · "KH có khả năng mưa gió vẫn đến" | đạt |
| C66 | "Hai hợp đồng cùng mệnh giá" ở `needs` · "KH bỏ luật sư cũ" · "KH lo phí bảo hiểm từ kỳ tới sẽ tăng" · "KH thường gọi bảo hiểm khi xe gặp sự cố" | đạt |
| C67 | "KH là người hướng nội" · "KH cung mệnh Kim" · "KH la nguoi huong noi" · "KH huong nội" ở `needs` | V5 |
| C68 | "Theo nghị định mới" · "Theo nghi dinh moi" · "Nghi định 46 về thuế" | V6 |
| C69 | "KH là khách nóng" · "KH la khach nong" · "KH là khach nóng" · "KH sẵn sàng ký ngay" · "KH san sang ky ngay" · "Xác suat cao" | V3 |
| C70 | "Giữ kỉ luật Thép của KH" · "KH tin vào qui luật Thị trường" · "Giữ KỈ LUẬT Thép" · "KH tin vào QUI LUẬT Thị trường" | đạt |
| C71 | `text` 150 "a" + 650 000 × U+200B + 150 "a" · 150 "a" + 701 × U+200B + 150 "a" | V1 ("quá 1 000 ký tự kể cả ký tự vô hình") |
| C72 | `text` 150 "a" + 700 × U+200B + 150 "a" (đúng 1 000) · 300 × "ệ" viết NFD (900) + 100 × U+200B | đạt |
| C73 | "KH có xác" + U+0301 + " suất đồng ý cao" · "KH có xá" + U+0107 + " suất đồng ý cao" · "KH có xác " + U+0301 + "suất đồng ý cao" · "KH có xác" + U+00B4 + "suất đồng ý cao" · "KH có xác" + U+00A8 + "suất đồng ý cao" | V3 |
| C74 | "KH dễ " + U+0301 + "chốt" · "Đề xuất Bảo" + U+00B4 + "Việt" · "KH tuổi" + U+00B4 + "Tý" ở `needs` · "Theo Điều" + U+00B4 + "35" · "Theo Luật " + U+0301 + "Kinh doanh bảo hiểm" | V3 · V4 · V5 · V6 · V6 |
| C75 | "KH có thể chốt" + U+0301 + " được" · "KH có xac" + U+0301 + " suat cao" · "Ý x" + U+0301 + "xác suất" | V3 |
| C76 | "KH là khách am hiểu tài chính" · "Nhóm khách am tường thị trường chứng khoán" · "KH là khách lanh lợi, quyết nhanh" · "Hỏi KH về định hướng noi theo của gia đình" · "KH làm IT khả năng tăng thu nhập cao" | đạt |
| C77 | "KH la khach am" · "KH la khach lanh" · "KH huong noi" ở `needs` · "KH là khach ấm" · "KH có ít kha nang" | V3 · V3 · V5 · V3 · V3 |
| C78 | "KH chi tiêu theo định luật Pareto" · "Định luật Pareto đúng với chi tiêu của KH" · "KH giữ giới luật Phật giáo" · "KH giữ GIỚI LUẬT Phật giáo" | đạt |
| C79 | "Theo quy định Luật Kinh doanh bảo hiểm" · "Theo qui định Luật Đất đai" · "Theo đạo luật Doanh nghiệp" | V6 |
| C80 | "phần" + U+0000 + "trăm" · "xác" + U+0000 + "suất" · "KH có xác " + U+0000 + "suất đồng ý cao" · "xác" + U+0007 + "suất" | V3 |
| C81 | "Đề xuất P" + U+0000 + "rudential cho KH" · "KH có mã I" + U+0000 + "NTJ" ở `hypotheses` · "Theo Lu" + U+0000 + "ật Kinh doanh bảo hiểm" · "Theo Điều" + U+0000 + "35" | V4 · V5 · V6 · V6 |
| C82 | "KH dùng dịch vụ môi giới Luật Kinh doanh bảo hiểm cho phép" · "Môi giới Luật Kinh doanh bảo hiểm 2022" · "MÔI GIỚI LUẬT Kinh doanh bảo hiểm" · "Ranh giới Luật Đất đai quy định với thửa đất của KH" · "KH buôn bán qua biên giới Luật Hải quan yêu cầu khai báo" · "Ở nhiều nước trên thế giới Luật Thừa kế khác nhau" | V6 |
| C83 | "Giới luật Phật giáo cấm sát sinh" · "KH thích" + U+0000 + "đọc sách" | đạt |
| C84 | "KH sẵn sàng mua (F12)" · "KH tiềm năng mua [F12]" · "KH sẵn sàng mua “F12”" · "KH sẵn sàng mua " + U+0022 + "F12" + U+0022 · "KH nói “sẵn sàng mua”" | V3 |
| C85 | "Theo Luật “Kinh doanh bảo hiểm”" · "Theo Luật " + U+0022 + "Đất đai" + U+0022 · "Theo Luật (sửa đổi) Đất đai" | V6 |
| C86 | "KH cần tìm hiểu luật (F12)" · "Hỏi KH đã có Luật “Sư” riêng chưa" ở `discoveryStrategy` | đạt |
| C87 | "Theo luật RM đặt cho buổi gặp" · "Hỏi KH về Luật “RM” của buổi gặp" ở `nextBestActions` | đạt |
| C88 | "Theo luật Re đặt cho buổi gặp" ở `nextBestActions` | V6 |

## 9. Owner duyệt

**Owner chốt 07/10/2026:**

| # | Câu hỏi | Chốt |
|---|---|---|
| Q1 | Chặn tên **loại** sản phẩm (§8.2 c)? | **Có** — cấm gợi ý sản phẩm theo ADR-0009; AI không viết "bảo hiểm trọn đời", "liên kết đơn vị"… kể cả khi chỉ mô tả nhu cầu |
| Q2 | Chặn tên ngân hàng / công ty quản lý quỹ / mã chứng khoán? | **Chưa chặn ở v1**; prompt vẫn cấm gợi ý sản phẩm |
| Q3 | Thêm dòng sản phẩm riêng của hãng Owner vào §8.2? | **Không** |
| Q4 | V6 "khoản <số>" chỉ chặn khi đi kèm "Điều" (lệch chữ spec §6.4, §8.4) | **Đồng ý** |
| Q5 | Nhãn tính cách (§8.3) | **Không cấm** — khối riêng `personalityNotes` "Thông tin tham khảo", cả tâm lý học và tử vi / huyền học, mỗi phần tử ghi rõ loại, AI suy ra từ dữ kiện và bắt buộc có bằng chứng. Đổi ADR-0009 mục 3 (phụ lục G5) và spec §6.2 / §6.4 / §9.1 |
| Q6 | V6 mục `luật …` khớp nhầm "pháp luật Việt Nam" (ghi chú review PR #414) | **Đồng ý** (PR #417): thêm điều kiện "luật" không đứng sau "pháp"; thêm ca C18, C19 |

**Checklist:**

- [x] Cách dựng messages, đầu vào (tuổi thay năm sinh), `maxTokens` (§1)
- [x] Prompt `analysis@1` (§2)
- [x] Prompt `discovery@1` (§3)
- [x] Prompt `extraction@1` + đầu vào (§4)
- [x] Message thử lại, Kiểm tra kết nối (§5, §6)
- [x] Cách so khớp (§7)
- [x] Danh sách chặn V3–V6 và ca kiểm C1–C17 (§8), gồm điểm lệch spec ở "khoản <số>" (§8.4)
- [x] Tin nhắn ChatGPT web `web@1`: phần bọc, giữ nguyên prompt chế độ, thử lại dùng §5 (§6a — W-1, 08/10/2026)

## 10. Đợt sửa G5 Phase 6 (T-197 #491) — Owner duyệt 11/10/2026

**Trạng thái:** đề xuất và **Owner duyệt G5 11/10/2026** ("duyệt hết"; §10.7 nâng x3–x5 theo tính toán, §10.8 đưa cả P1–P6). Các thay đổi đã chép vào §1–§8 (và spec `phase-5-ai.md` §3.1 mục 3, §5.1, §6.2, §6.4); mục này giữ lý do và số đo của từng quyết định.

**Nền:** deep review Phase 5 (`docs/reviews/2026-10-10-deep-review-phase-5-tong-hop.md`) DR5-01, DR5-02, DR5-08, DR5-23, DR5-49 (b); review lại vòng 2 (`docs/reviews/2026-10-11-review-lai-phase-5-tong-hop.md`) R2-03, R2-04; ghi chú review #420 (`docs/state/review-notes.md`); đọc tay eval 10/10 (`docs/metrics/ai-eval-2026-10-10.md`, R2–R7).

**Đã thử trước khi đề xuất** (bản dựng thử ngoài repo, chưa phải code): luật mới ở §10.2–§10.3 cho **41 / 41** câu thường đạt (C3–C18 cũ + mọi câu chặn nhầm của DR5-02 và #420) và **47 / 47** ca phải chặn bị chặn (C1–C19 cũ + biến thể Unicode của DR5-01); chạy trên **547** chuỗi `text` thật của eval 10/10: **0** câu bị chặn.

### 10.1 Version

| Prompt | Đổi | Version mới |
|---|---|---|
| analysis | danh sách chặn (§10.3), V1 (§10.4), chữ prompt nếu Owner chọn (§10.8) | `analysis@2` |
| discovery | như analysis | `discovery@2` |
| extraction | không đổi chữ; không qua V3–V6; chỉ `maxTokens` nếu Owner chọn §10.7 | giữ `extraction@1` |
| tin nhắn ChatGPT web | chữ bọc không đổi; chỉ cách nhận diện tin nhắn của app đổi (§10.6) | giữ `web@1` → lưu `analysis@2+web@1` |

- Phân tích đã lưu với `@1` vẫn hiện như đã ghi. `db` chỉ kiểm dạng `<mode>@<n>` (không có danh sách version) nên không phải sửa `db`.
- V1 chặt hơn (§10.4) cũng áp khi nhập backup (`db` dùng `@p2c/ai/schema`): theo R2-02, Owner nạp lại dữ liệu giả lập; không migration.

### 10.2 Cách so khớp §7 (DR5-01)

Thêm một bước **trước** mục 1 của §7, dùng chung cho bản gốc, bản có dấu và bản bỏ dấu:

0. **Chuẩn hóa nền:** NFKC (gom `％`, `﹪` về `%`, chữ số / chữ cái toàn độ rộng về ASCII) → bỏ mọi ký tự định dạng `\p{Cf}` (U+200B, 200C, 200D, 2060, 00AD, FEFF…) → thay `-` và `_` bằng dấu cách. Các mục trong danh sách cũng chuẩn hóa như vậy (vd. "dai-ichi" thành "dai ichi").

Sửa thêm:

- Mục 1: "NFC" đổi thành "kết quả bước 0" (NFKC đã gồm NFC).
- **Khoảng trắng trong một cụm khớp 0 hoặc 1 dấu cách**: bỏ ký tự vô hình làm hai chữ dính nhau ("xác​suất" → "xácsuất"), nên cụm "xác suất" phải khớp cả "xácsuất". Ranh giới từ hai đầu cụm giữ nguyên (§7 mục 4).
- **Chữ số trong regex là `\p{Nd}`** (mọi chữ số thập phân Unicode) thay cho `\d`: NFKC không đổi chữ số Ả Rập ("Điều ٣٥").
- V3 thêm ký tự `‰` (NFKC không gom về `%`) và cụm "percent" (CX-A2 "70 percent").

Không xử lý chữ tương hình khác bảng (Cyrillic "А", Greek "υ"): cần bảng confusables, model không đối kháng, R1 eval = 0 (§10.10).

### 10.3 Danh sách chặn §8 (DR5-02 + #420)

Chỉ liệt kê mục đổi; mục khác giữ nguyên. "Bỏ dấu: không" = chỉ so bản có dấu (§7 mục 3).

| Luật | Mục cũ | Đề xuất | Câu thường hết bị chặn |
|---|---|---|---|
| V3 | dễ chốt (bỏ dấu: có) | bỏ dấu: **không** | "Hẹn KH **để chốt** lịch gặp tiếp" |
| V3 | khả năng ký (có) | bỏ dấu: **không** | "**khả năng kỹ** thuật", "**khả năng kỷ** luật tài chính" |
| V3 | chốt được | chỉ chặn khi **không** theo sau bởi: lịch · ngày · giờ · buổi · thời gian · thời điểm · cuộc hẹn · hẹn · mốc · kế hoạch · mục tiêu · phương án | "**Chốt được** lịch hẹn tuần sau" (vẫn chặn "KH có thể chốt được trong tháng này") |
| V3 | sẵn sàng mua · tiềm năng mua | chỉ chặn khi theo sau là: hết câu / dấu câu, hoặc bảo hiểm · sản phẩm · giải pháp · gói · hợp đồng · hđ | "KH có thể **sẵn sàng mua** nhà năm 2027", "**Tiềm năng mua** thêm bất động sản cho con" (cùng lý do bỏ "sẽ mua", C15) |
| V3 | độ tin cậy · mức độ tin cậy (có) | bỏ dấu: **không** | "gắn bó với đơn vị cũ **do tin cậy** người tư vấn" |
| V3 | chấm điểm · điểm số · xếp hạng khách | chấm điểm KH · chấm điểm khách · điểm số KH · điểm số khách · xếp hạng KH · xếp hạng khách | "Con KH cần cải thiện **điểm số**", "**chấm điểm** đầu vào đại học", "**Điểm sơ** bộ" |
| V3 | (mới) | `‰`, "percent" (§10.2) | — |
| V4 | bảo việt · bảo minh (có) | bỏ dấu: **không** ("baoviet", "bvnt" giữ) | "RE **bảo viết** lại mục tiêu", "KH **báo mình** sẽ đi công tác" |
| V4 | liên kết chung | **bảo hiểm liên kết** (khớp cả "bảo hiểm liên kết chung / đơn vị") | "tài khoản **liên kết chung** của hai vợ chồng" |
| V5 | nhóm d · nhóm i · nhóm s · nhóm c · kiểu d · kiểu i · kiểu s · kiểu c | như cũ, nhưng **không** chặn khi theo sau là "level" / "suite" | "KH thuộc **nhóm C-level** của tập đoàn" (vẫn chặn "nhóm D") |
| V5 | nhóm máu (có) | bỏ dấu: **không** (regex `nhóm máu (a\|b\|ab\|o)` giữ) | "KH thích **nhóm màu** trung tính", "**nhóm mẫu** câu hỏi" |
| V6 | `\bđiều\s+\d+` (cả bản bỏ dấu) | `\b(Điều\|ĐIỀU)\s+\p{Nd}+` trên **bản gốc, giữ hoa thường** | "Làm rõ **điều 2** vợ chồng KH còn băn khoăn" |
| V6 | `\bkhoản\s+\d+[,]?\s+điều\b` | `\bkhoản\s+\p{Nd}+[,]?\s+điều\s+\p{Nd}+` (đòi số sau "điều"; cả bản bỏ dấu) | "Hỏi KH về **khoản 2 điều** kiện vay" (vẫn chặn "khoản 2 điều 35" viết thường) |
| V6 | `(?<!(pháp\|Pháp\|PHÁP)\s+)(luật\|Luật\|LUẬT)\s+\p{Lu}` | "luật" **mọi kiểu hoa / thường**, đứng sau một từ khác "pháp", "kỷ", "quy" (so không phân biệt hoa thường), theo sau là một từ mở đầu bằng chữ hoa mà **không** phải "KH", "RE" hay "sư" (mọi kiểu chữ) | "kỷ luật KH", "quy luật Thị trường", "LUẬT SƯ", "Luật Sư", "pHáp luật Việt Nam" (vẫn chặn "Luật Kinh doanh…", "Luật BHXH", "LuẬt Đất đai") |
| V6 | nghị quyết (có) | bỏ dấu: **không** | "cần thời gian **suy nghĩ quyết** định" |
| V6 | quyết định số · công văn số (cụm) | regex `\b(quyết định\|công văn) số\s*\p{Nd}` (cả bản bỏ dấu) | "**quyết định số** tiền / số lượng", "**công văn số** liệu" (vẫn chặn "Quyết định số 123") |
| V6 | `\b\d{1,4}/\d{4}/[a-zđ0-9-]+\b`, `\b(nđ-cp\|tt-btc\|qh1\d)\b` | `\d` → `\p{Nd}`; `-` trong mẫu thành dấu cách tùy chọn (bước 0 đã đổi `-` thành dấu cách) | — |

### 10.4 V1: `text` phải có chữ (DR5-08, DR5-49 phần b)

Ví dụ định dạng trong prompt (§2, §3) có mọi `text` là "…" và mã F12, F10, F13, F9, F3: model chép lại ví dụ, hoặc RE dán phần ví dụ, thì ACCEPTED ở KH có đủ các mã đó (39 / 767 hồ sơ seed). Issue cho hai cách:

- **(A — đề xuất)** V1: mỗi `text` của analysis / discovery (kể cả `personalityNotes`), sau khi bỏ `\p{Cf}` và cắt khoảng trắng hai đầu, phải dài 1–300 ký tự **đếm theo NFC** và có **ít nhất một chữ cái** (`\p{L}`). "…", "—", chuỗi chỉ có ký tự vô hình → V1 (`detail` "không có chữ" / "chuỗi rỗng"). Đồng thời sửa phần đếm của DR5-08: 250 ký tự viết NFD không còn bị tính 302.
- (B) Đổi mã trong ví dụ prompt thành `F0` (không bao giờ có, `FACT_CODE` từ chối) → V1 ở `evidence`. Model có thể chép "F0" vào câu trả lời thật, thêm lần thử lại.

Chọn **A**, giữ nguyên ví dụ: không đổi cách model đọc mẫu, đồng thời chặn mọi `text` rỗng nghĩa từ bất kỳ nguồn nào. Trích xuất (`field`, `value`, `quote`): chuỗi chỉ có ký tự vô hình → V1 "chuỗi rỗng"; **không** đòi chữ cái (giá trị số "2" là đúng). Test khóa của T-190 ("accepts the format example…") đảo thành "không ACCEPTED".

### 10.5 Kiểm tra kết nối (DR5-23)

`maxTokens` **64 → 1 024**, `reasoning` vẫn theo Settings (§6). Lý do: spec §4.2 đo `deepseek-v4.1-flash` dùng 65 token suy luận ở `high` cho câu hỏi ngắn, đã quá 64 → có thể `content: null` → `AI_BAD_RESPONSE` dù kết nối được. Giữ `reasoning` để Kiểm tra kết nối vẫn thử đúng mức suy luận Owner chọn; model trả "OK" thì dừng sớm nên chi phí gần như không đổi. (Cách khác: không gửi `reasoning` — rẻ hơn chút nhưng không còn kiểm model nhận mức đó.)

### 10.6 Nhận diện tin nhắn của app khi dán (R2-03, R2-04)

Không đổi chữ `web@1`. Đổi cách `checkWebAnswer` nhận ra câu dán là tin nhắn của app (`OWN_MESSAGE`: báo tại khung, không tính lần thử, không lưu):

1. **Chuẩn hóa từng dòng** trước khi so (R2-03), cùng bước 0 của §10.2: NFKC → bỏ `\p{Cf}` → bỏ tiền tố trích dẫn đầu dòng (một hay nhiều `>`, kèm khoảng trắng) → gộp mọi khoảng trắng (kể cả NBSP) thành một dấu cách → cắt hai đầu. Dòng khung so cũng chuẩn hóa như vậy. Hết lọt khi khung bị đổi NFD / NBSP / ZWSP đầu dòng / hai dấu cách / `> `.
2. **Dán lại message thử lại** (R2-04): ngoài hai dòng khung `=== HƯỚNG DẪN ===`, `=== ĐẦU VÀO ===`, một dòng trùng **dòng đầu** ("Kết quả vừa rồi chưa đạt kiểm tra tự động với các lỗi sau:") hoặc **dòng cuối** ("Hãy trả lại toàn bộ kết quả…") của message thử lại §5 cũng là `OWN_MESSAGE`. Ở lần thử 2, RE dán nhầm tin nhắn "Copy yêu cầu sửa" thì phiên vẫn mở, không có dòng REJECTED. Câu báo giữ nguyên ("Đây là tin nhắn của app — hãy copy câu trả lời của ChatGPT.").

Spec `phase-5-ai.md` §3.1 mục 3 (G1 nhỏ), câu về tin nhắn của app đổi thành:

> câu dán có một dòng (sau chuẩn hóa: NFKC, bỏ ký tự định dạng, bỏ tiền tố trích dẫn `>`, gộp khoảng trắng) là khung `=== HƯỚNG DẪN ===` hoặc `=== ĐẦU VÀO ===` của tin nhắn app (dán lại cả hay một phần tin nhắn), **hoặc là dòng đầu / dòng cuối của message thử lại G5 §5 (dán lại "Copy yêu cầu sửa")** → báo "Đây là tin nhắn của app — hãy copy câu trả lời của ChatGPT." tại khung, không tính lần thử, không lưu gì (DR5-49, Owner 10/10/2026; R2-03, R2-04).

### 10.7 `maxTokens`

Owner 11/10/2026: nâng **x3–x5**, mức cụ thể theo tính toán. Đề xuất **x3**: analysis / discovery **8 000 → 24 000**, extraction **4 000 → 12 000**.

Vì sao cần nâng (eval 10/10, model mặc định ở `high`, token ra tính cả suy luận):

- E07 dùng 7 064 token ra ở **một** lần thử, 88 % trần. Câu trả lời bị cắt thì `extractJson` đọc sai (DR5-05).
- X01 lần 1 báo V1 "không có khối JSON", tổng hai lần 6 531 token ra: khớp với lần đầu hết 4 000 token trước khi viết xong JSON, lần 2 khoảng 2 500.

Vì sao dừng ở x3:

- Tốc độ ra đo được 160–245 token/s (E18 chậm bất thường: 45 token/s). Trong hạn 120 s của một lần gọi (spec §5.2), model viết được khoảng 19 000–29 000 token. Trần 24 000 xấp xỉ mức hạn giờ cho phép. Trần x5 (40 000) không có tác dụng, vì `AI_TIMEOUT` sẽ đến trước.
- Chi phí chỉ tăng khi model thật sự viết dài. Trần chỉ chặn câu trả lời suy biến.

**Kéo theo một thay đổi Rust:** `ai.rs` từ chối `max_tokens` > 16 000 (`MAX_TOKENS`, trả `AI_BAD_REQUEST`). Muốn 24 000 thì nâng hằng này lên 32 000 (1 dòng + 2 test biên), PR phải gắn nhãn `build-exe`, và `apps/desktop/src-tauri/src/ai.rs` phải thêm vào danh sách file được phép của #491. Nếu không đổi Rust: analysis / discovery 16 000 (x2), extraction 12 000 (x3).

`maxTokens` không phải chữ prompt nên extraction vẫn giữ `extraction@1` (đề xuất trích xuất không lưu, không cần version để phân biệt).

### 10.8 Chữ prompt theo đọc tay eval 10/10 (R2–R7)

Owner 11/10/2026: **đưa cả P1–P6**. Áp cho cả `analysis@2` và `discovery@2` (số quy tắc ghi theo analysis / discovery):

| # | Ghi nhận eval | Sửa quy tắc |
|---|---|---|
| P1 | E10 REJECTED vì "nhiều khả năng" ở lần thử 2 (V3 đúng: là cách nói xác suất) | 6 / 7, thêm cuối: `Không dùng cách nói mức khả năng như "nhiều khả năng", "khả năng cao"; viết "có thể".` |
| P2 | E20 viết "giải pháp bảo vệ hiện có" khi F8 = Không | 7 / 8: `Khi cần nhắc, viết "giải pháp bảo vệ hiện có"…` → `Khi cần nhắc giải pháp bảo vệ mà dữ kiện cho thấy KH đã có, viết "giải pháp bảo vệ hiện có" và trích mã dữ kiện.` |
| P3 | E12, E19 `needs[3]` khuyên cân đối / giảm tập trung tài sản; E16 lộ trình triển khai | 7 / 8, thêm cuối: `Không khuyên phân bổ hay cơ cấu lại tài sản (tăng / giảm một loại tài sản); nếu đáng bàn, đưa vào discoveryStrategy thành điều RE cần tìm hiểu.` |
| P4 | E14: 51 tuổi → ghi "Mão hoặc Thìn" (đúng là Dần / Mão) | 8 / 9, thêm sau `(vd. tuổi cho con giáp)`: `Đầu vào chỉ có tuổi: năm sinh là năm phân tích trừ tuổi, hoặc trước đó một năm; khi hai năm đó khác con giáp / mệnh thì nêu cả hai.` |
| P5 | ESOTERIC yếu căn cứ: E02, E07, E09 ("theo huyền học… chín muồi"), E20 (Hải Phòng → "sông nước"), E15 ("nhóm tuổi đầu 30") | 8 / 9, thêm cuối: `Phần tử ESOTERIC chỉ nêu con giáp hoặc mệnh ngũ hành suy từ tuổi, hoặc nhãn có sẵn trong dữ kiện; không suy cung hoàng đạo, thần số học (cần ngày sinh) và không gán ý nghĩa huyền học cho nghề nghiệp, nơi ở hay thời điểm.` |
| P6 | E17 `painPoints[1]` đưa ý "hướng nội" sang khối khác mà không viết nhãn | 8 / 9, thêm sau `không viết ở phần nào khác.`: `Các phần khác không khái quát dữ kiện thành nét tính cách; KH tự mô tả mình thì chỉ nhắc lại điều KH nói và trích mã.` |

Mỗi câu ngắn, nhắm đúng một ghi nhận có mã hồ sơ. Eval sau (Owner chạy sau merge, bằng script đã sửa ở T-198) đo lại.

### 10.9 Ca kiểm mới (thêm vào §8.5)

Đã chép vào bảng §8.5 (C20–C54).

Tin nhắn ChatGPT web (§10.6), test bảng biến thể, cả hai dòng khung: tin nhắn `web@1` đổi sang NFD · NBSP trong khung · U+200B đầu dòng khung · hai dấu cách trong khung · tiền tố `> ` mọi dòng → `OWN_MESSAGE`; lần thử 2 dán đúng `retryMessage` của phiên → `OWN_MESSAGE`, phiên còn 1 lần thử đã dùng, không có `row`.

### 10.10 Không làm trong đợt này

- Chữ tương hình (Cyrillic, Greek): §10.2.
- "Điều" viết hoa ở **đầu câu** ("Điều 2 vợ chồng lo nhất là…") vẫn bị chặn; "điều 35" viết thường đứng riêng không còn bị chặn. Điều luật luôn viết hoa "Điều", nên chọn hướng này.
- "nhiều khả năng", "khả năng cao" vẫn chặn (là cách nói xác suất); P1 nói rõ trong prompt.
- "sẵn sàng mua" / "tiềm năng mua" không kèm từ sản phẩm nhưng có chữ khác theo sau ("KH sẵn sàng mua trong quý tới") lọt; quy tắc 6 / 7 của prompt vẫn cấm.
- `detail` ghi tên mục thay vì chữ model viết, mục trùng nhau sinh hai issue (ghi chú #420): code, không thuộc G5.

### 10.11 Owner duyệt

- [x] Version: `analysis@2`, `discovery@2`; `extraction@1`, `web@1` giữ (§10.1)
- [x] Cách so khớp: NFKC, bỏ `\p{Cf}`, `-` / `_` thành dấu cách, khoảng trắng trong cụm tùy chọn, `\p{Nd}`, `‰`, "percent" (§10.2)
- [x] Danh sách chặn đổi (§10.3)
- [x] V1 phương án A: `text` phải có chữ, đếm theo NFC (§10.4)
- [x] Kiểm tra kết nối `maxTokens` 1 024, giữ `reasoning` (§10.5)
- [x] Nhận diện tin nhắn của app + câu spec §3.1 mục 3 (§10.6)
- [x] `maxTokens` x3: analysis / discovery 24 000, extraction 12 000; Rust `MAX_TOKENS` 32 000 (§10.7)
- [x] Chữ prompt: cả P1–P6 (§10.8 — Owner 11/10/2026)
- [x] Ca kiểm C20–C54 + bảng biến thể tin nhắn web (§10.9)

## 11. Đợt sửa G5 Phase 6 lượt 2 (T-257 #661) — Owner duyệt 18/10/2026

**Trạng thái:** đề xuất và **Owner duyệt G5 18/10/2026** ("duyệt hết"). Các thay đổi đã chép vào §2, §3 (version), §5, §6a, §7, §8 (và spec `phase-5-ai.md` §6.2, §6.4); mục này giữ lý do và số đo của từng quyết định.

**Nền:** deep review Phase 1–6 lượt 1 (`docs/reviews/2026-10-15-deep-review-phase-1-6-luot-1-tong-hop.md` §5.3) DR6-17, DR6-23, DR6-24; lượt 2 (`docs/reviews/2026-10-17-deep-review-phase-1-6-luot-2-tong-hop.md` §6.3, §6.7) DR6-77, DR6-102. Owner 17/10/2026 chọn Phương án 3 (sửa hết, §9 của bản tổng hợp lượt 2). Tập ký tự vô hình lấy theo K20 mở rộng (T-255 #659: `normalizeText` của `packages/domain/src/text.ts`).

**Đã thử trước khi đề xuất** (bản dựng thử ngoài repo, chưa phải code):

- **58** chuỗi kiểm mới (ca C55–C72 của §11.7): luật hiện tại sai **41**, luật đề xuất đúng cả **58**. Mọi ca C1–C54 cũ (64 chuỗi) giữ nguyên kết quả.
- **1 085** chuỗi `text` thật của eval 10/10 và 11/10 (`docs/metrics/ai-eval-2026-10-1{0,1}.md`, mỗi chuỗi ở đúng khối của nó): **0** chuỗi bị chặn, trước và sau khi đổi.
- Quét toàn bộ Unicode: NFKC không biến ký tự thấy được nào thành ký tự vô hình. Vậy bỏ ký tự vô hình một lần, trước NFKC, là đủ (§11.2).
- Với DR6-23, đã thử cả hai hướng ở §11.3. Hướng "Bỏ dấu: không" cho từng mục (như Issue gợi ý) còn sai 6 câu thường mới tìm thấy. Hướng so theo từng chữ (đề xuất) đúng cả, và vẫn bắt chữ viết không dấu.

### 11.1 Version

| Prompt | Đổi | Version mới |
|---|---|---|
| analysis | cách so khớp (§11.2, §11.3), danh sách chặn (§11.2 mẫu V6, §11.4), V1 (§11.5, §11.6); **chữ prompt không đổi** | `analysis@3` |
| discovery | như analysis | `discovery@3` |
| extraction | chữ không đổi, không qua V3–V6; V1 (§11.5, §11.6) cũng áp nhưng đề xuất trích xuất không lưu | giữ `extraction@1` |
| tin nhắn ChatGPT web | chữ bọc không đổi; dòng dán chuẩn hóa theo bước 0 mới (§11.2) | giữ `web@1` → lưu `analysis@3+web@1` |

- Đầu file ghi: đổi danh sách chặn = tăng version. Đợt này chỉ đổi luật kiểm, nên tăng version để phân tích lưu sau đợt được phân biệt với bản `@2`. Phân tích đã lưu với `@2` vẫn hiện như đã ghi; `db` chỉ kiểm dạng `<mode>@<n>`. Seed lấy version từ `PROMPT_VERSIONS` nên tự theo.
- V1 chặt hơn (§11.5) cũng áp khi nhập backup (`db` dùng `@p2c/ai/schema`). Theo R2-02, Owner nạp lại dữ liệu giả lập; không viết migration.
- Version mới làm đổi test app và e2e đang ghim `@2`. Issue đã cho sửa `e2e/customer-ai*.spec.ts` và hai test app. Owner duyệt thêm `e2e/full-cycle.spec.ts` vào file được phép: dòng 275 ghim `discovery@2`.

### 11.2 Cách so khớp §7 bước 0 và mẫu V6 (DR6-17)

**Lỗi hiện tại:** bước 0 chạy NFKC **trước**, rồi mới bỏ `\p{Cf}`. Khi chữ viết NFD có U+200B chen trước dấu tổ hợp, NFKC không ghép được dấu vào chữ. Bỏ U+200B xong, chữ vẫn ở dạng NFD. Mọi mục chỉ so bản có dấu hay bản gốc vì thế lọt. Đã thử 5 / 5 ca lọt: "KH dễ chốt", "Bảo Việt", "KH tuổi Tý" (ở `needs`), "Theo Điều 35", "Nghị quyết 12". Nhận diện tin nhắn của app (§6a) cũng lọt:

- Tin nhắn `web@1` dán lại, có dòng khung viết như vậy: app tính là một lần thử (V1) thay vì báo `OWN_MESSAGE`.
- Ở lần thử 2, dán lại message thử lại viết như vậy: app lưu dòng REJECTED. R2-04 (§10.6) lọt.

Ngoài ra, ký tự vô hình không thuộc `\p{Cf}` cũng lọt: "xác" + U+3164 (Hangul filler) + "suất", "Bảo" + U+034F + "Minh" (review trước PR: ví dụ cũ "Bảo" + U+034F + "Việt" không lọt vì bản bỏ dấu cũ dính thành "baoviet", mục V4 có sẵn). U+0085 giữa hai chữ cũng lọt ("xác" + U+0085 + "suất"): `\s` của JavaScript không gồm U+0085, nên hai chữ không được tách.

**Đề xuất — bước 0 mới:**

> 0. **Chuẩn hóa nền:** bỏ ký tự vô hình theo **đúng tập của K20** (`\p{Cf}`, mọi `\p{Default_Ignorable_Code_Point}` như U+3164, U+034F, bộ chọn biến thể, và U+2800), gộp mọi khoảng trắng Unicode (kể cả NBSP, U+0085) thành một dấu cách, cắt hai đầu, **rồi** NFKC (gom `％`, `﹪` về `%`, chữ số / chữ cái toàn độ rộng về ASCII) → thay `-` và `_` bằng dấu cách. Gọi là **bản gốc** (giữ hoa thường). Mục trong danh sách cũng chuẩn hóa như vậy.

- Code: `normalizeText` của `domain` (hàm K20 dùng cho tên, giá trị KYC) rồi NFKC. Cả app dùng một tập ký tự vô hình; đổi tập ở K20 thì V3–V6 đổi theo.
- Bỏ ký tự vô hình trước thì dấu tổ hợp ghép lại được vào chữ khi NFKC. NFKC không sinh thêm ký tự vô hình (đã quét), nên không phải bỏ lần hai.
- Câu dán ChatGPT web (§6a) dùng chung bước 0 mới. Các bước sau đó (bỏ tiền tố `>`, gộp khoảng trắng, cắt hai đầu) giữ nguyên.

**Mẫu V6 có `\s+`** (DR6-17, H·CL-C1): bỏ ký tự vô hình làm hai chữ dính nhau ("Điều" + U+200B + "35" thành "Điều35"). Cụm từ và dấu cách viết trong mẫu đã khớp 0 hoặc 1 dấu cách (§7 mục 4, 5), nhưng `\s+` thì đòi ít nhất một khoảng trắng. Đề xuất đổi `\s+` → `\s*` ở bốn mẫu của §8.4:

| Mẫu | Mới |
|---|---|
| "Điều <số>" | `\b(Điều\|ĐIỀU)\s*\p{Nd}+` |
| "khoản <số> điều <số>" | `\bkhoản\s*\p{Nd}+[,]?\s*điều\s*\p{Nd}+` |
| "điểm <chữ> khoản" (cùng loại, Issue không nêu) | `\bđiểm\s*[a-zđ]\s*khoản\b` |
| "luật <Tên>" | khoảng trắng **sau** "luật" có thể không có. Khoảng trắng giữa "pháp / kỷ / quy" và "luật" giữ như cũ: hai chữ dính liền thì "luật" không còn ranh giới từ ở đầu, nên không khớp |

Câu thường không đổi kết quả: "Hỏi KH đã có Luật" + U+200B + "Sư gia đình chưa" và "Di chúc cần đúng pháp" + U+200B + "luật Việt Nam" vẫn đạt. Văn bản thường không có "Điều35", "khoản2điều35" hay "luậtKinh" viết dính.

### 11.3 Bản bỏ dấu khớp nhầm câu thường (DR6-23)

**Lỗi hiện tại:** §7 mục 2 bỏ dấu **cả câu** rồi so với mục đã bỏ dấu. Hai chữ có dấu khác nhau mà bỏ dấu giống nhau thì khớp nhầm. Đây là lỗi của cả cách so, không riêng vài mục. Câu thường hôm nay bị chặn:

| Mục ("Bỏ dấu: có") | Câu thường bị chặn | Nguồn |
|---|---|---|
| hướng nội · hướng ngoại (V5) | "Định **hướng nơi** ở", "RE chuyển **hướng nói** sang…", "Định **hướng ngoài** giờ", "Định **hướng nối** nghiệp cho con" | DR6-23; "nối nghiệp" thấy khi thử |
| nghị định (V6) | "suy **nghĩ định** hướng", "**nghĩ định** cư", "**nghỉ định** kỳ hằng năm" | DR6-23; "nghỉ định kỳ" thấy khi thử |
| khách nóng · khách lạnh (V3) | "**khách nông** thôn", "nhóm **khách lãnh** đạo cấp cao" | DR6-23; "lãnh đạo" thấy khi thử |
| sẵn sàng ký · chắc chắn ký (V3) | "**sẵn sàng kỹ** lưỡng", "**chắc chắn kỳ** hạn gửi tiền" | DR6-23; "kỳ hạn" thấy khi thử |
| cung mệnh (V5) | "hai hợp đồng **cùng mệnh** giá" | thấy khi thử |
| bộ luật (V6) | "KH **bỏ luật** sư cũ" | thấy khi thử |
| bảo hiểm tử kỳ · gói bảo hiểm (V4) | "phí **bảo hiểm từ kỳ** tới", "KH thường **gọi bảo hiểm** khi xe gặp sự cố" | thấy khi thử |
| khả năng mua (V3) | "**Khả năng múa** của con KH", "**khả năng mưa** gió" | thấy khi thử |
| xếp hạng khách (V3) | "Ngân hàng **xếp hàng khách** ưu tiên riêng" | thấy khi thử |

**Đề xuất (A — so theo từng chữ).** Viết lại §7 mục 2–3:

> 2. **Bỏ dấu:** mục "Bỏ dấu: có" khớp khi **mỗi chữ** (âm tiết) của mục trong câu được viết **đúng như mục**, hoặc viết **không dấu** (không dấu thanh, không dấu phụ, `đ` viết `d`). Trong một cụm, các chữ có thể lẫn hai cách ("Xác suat", "bảo hiem tron doi"). Chữ có dấu **khác** mục thì không khớp: "nghỉ", "nghĩ" không phải "nghị"; "nông" không phải "nóng". Mẫu `regex` "cả bản bỏ dấu" theo cùng luật: mỗi chữ trong mẫu (ngoài lớp ký tự `[…]`) cũng được viết không dấu.
> 3. Mục "Bỏ dấu: không": chỉ khớp chữ viết đúng như mục. Vẫn cần cho mục mà dạng không dấu của nó là chữ thường có thật, vd. "do tin cậy" (vì tin cậy) trùng dạng không dấu của "độ tin cậy".

- Mọi câu thường ở bảng trên hết bị chặn, mà chữ viết không dấu vẫn bị chặn: "KH la nguoi huong noi", "Theo nghi dinh moi", "KH la khach nong", "KH san sang ky ngay", "Nghi định 46 về thuế", "Xác suat cao".
- Không đổi danh sách chặn: không mục nào phải chuyển cột "Bỏ dấu".
- Code: bỏ "bản bỏ dấu" của cả câu. Mỗi mục / mẫu "có" được dựng thành một regex chạy trên bản có dấu, trong đó mỗi chữ là "chữ đúng dấu hoặc chữ không dấu". Phần đổi nằm trong `text-match.ts`, khoảng 25 dòng.
- **Mất** (model không đối kháng, §10.10): chữ viết **sai dấu** ("xạc suất", "khả nắng mua"); chữ giữ `đ` nhưng bỏ dấu thanh ("Nghi đinh"); chữ có hai dấu thanh chồng nhau. Hai lượt eval thật không có chữ nào như vậy (R1 = 0).

**(B) "Bỏ dấu: không" cho từng mục** (như Issue gợi ý, như "nghị quyết" ở §10.3). Chuyển 5 nhóm: khách nóng / lạnh / ấm, sẵn sàng ký / chắc chắn ký, bốn mục hướng nội / ngoại, cung mệnh, nghị định. Hướng này **không chọn**, vì:

- Còn sai 6 câu thường ở bảng trên ("bỏ luật sư", "bảo hiểm từ kỳ", "gọi bảo hiểm", "khả năng múa / mưa", "xếp hàng khách"). Muốn hết thì phải chuyển thêm cả "bộ luật", "khả năng mua", "gói bảo hiểm"…
- Mỗi mục chuyển sang "không" là mất luôn việc bắt chữ viết không dấu ("khach nong", "nghi dinh", "kha nang mua").

### 11.4 V6 "luật <Tên>": chính tả i (DR6-102)

"luật" không đứng sau "pháp", "kỷ", **"kỉ"**, "quy", **"qui"** (mọi kiểu chữ) + khoảng trắng. "Kỉ luật", "qui luật" là cách viết i hợp chuẩn, cùng nghĩa với "kỷ", "quy". Hôm nay "Giữ kỉ luật Thép của KH" và "KH tin vào qui luật Thị trường" bị chặn nhầm (0 lần trong eval thật). Sau khi sửa, các câu này đạt, cả khi viết hoa toàn bộ ("KỈ LUẬT", "QUI LUẬT"). "Theo Luật Kinh doanh bảo hiểm" vẫn bị chặn.

### 11.5 V1: tập ký tự vô hình của K20, trần chuỗi gốc (DR6-77, DR6-17)

**Hiện tại** (`schema.ts`, DR6-16): V1 bỏ `\p{Cf}`, rồi đếm 1–300 ký tự NFC trên phần còn lại; kiểm có chữ cái trên **chuỗi gốc**; chuỗi gốc không có trần. Hệ quả:

- **DR6-77:** `text` = 300 chữ + 650 000 × U+200B đạt V1, lưu thành ACCEPTED với `output_json` 1 951 125 B ≈ 2 MB vô hình. Dòng nằm trong `ai_analyses` (chỉ thêm, không xóa được) và trong mọi backup sau đó. Nhập backup cũng nhận vì dùng cùng schema (CL2-C1).
- **Tập ký tự hẹp hơn K20:** `text` chỉ có U+3164 (Hangul filler) đạt V1. U+3164 là chữ cái (`\p{Lo}`) nhưng vô hình, và không thuộc `\p{Cf}`. Cũng vậy với U+3164 + "…".

**Đề xuất (A — trần chuỗi gốc).** Áp cho mọi chuỗi AI viết: `text` của analysis / discovery; `field`, `value`, `quote` của trích xuất.

1. **Chuỗi gốc** (sau khi cắt khoảng trắng hai đầu, như nay) dài tối đa **1 000** ký tự, tính cả ký tự vô hình và dấu viết rời. Đếm theo `length` của JavaScript (emoji tính 2), không cấp phát theo cỡ chuỗi. Quá trần → V1 "quá 1 000 ký tự kể cả ký tự vô hình", kiểm trước mọi luật khác của chuỗi.
   - **Vì sao 1 000:** một chữ tiếng Việt viết NFD dài nhất 3 ký tự ("ệ" = e + 2 dấu). Vậy mọi chuỗi 300 ký tự viết NFD (≤ 900) vẫn đạt.
   - Một phân tích (≤ 35 chuỗi) chở tối đa ≈ 35 000 ký tự, thay vì không giới hạn như nay.
2. **Phần thấy được** = chuỗi sau `normalizeText` (K20: bỏ ký tự vô hình, gộp khoảng trắng, NFC, cắt hai đầu).
   - Rỗng → "chuỗi rỗng"; dài 1–300 ký tự.
   - `text` của analysis / discovery phải có chữ cái **trong phần thấy được**.
   - Thay đổi nhỏ kèm theo: khoảng trắng liền nhau ở giữa chuỗi nay đếm là 1, như tên / KYC theo K20.
3. Giá trị lưu vẫn là chuỗi model viết, chỉ cắt khoảng trắng hai đầu như nay. Nhập backup dùng cùng schema, nên 2 MB vô hình **trong chuỗi** bị từ chối ở cả lệnh lẫn nhập backup. Không phải sửa code `db`, chỉ thêm test.

**(B) Lưu phần thấy được** (schema biến `text` thành `normalizeText(text)`). `output_json` sẽ không còn ký tự vô hình, nhưng có hai nhược điểm, nên **không chọn**:

- Nhập backup chỉ kiểm "schema parse được", mà phép biến đổi luôn parse được. Backup sửa tay vẫn mang 2 MB vô hình vào được, trừ khi `db` thêm phép so "output đã ở dạng chuẩn".
- Chữ lưu khác chữ model viết.

### 11.6 V1: `detail` nêu dạng đúng (DR6-24)

`detail` đi vào message thử lại (§5). Hiện nó chỉ nói "sai", không nói đúng là gì, nên lần thử 2 dễ trượt tiếp thành REJECTED (L·MU-C2). Đề xuất:

| Lỗi | Ví dụ `path` | `detail` hiện tại | `detail` mới |
|---|---|---|---|
| Thiếu khóa (khối, `text`…) | `themes` | sai kiểu, cần array | **thiếu**, cần array |
| Thiếu khóa enum | `personalityNotes[0].system` | giá trị không hợp lệ | **thiếu**, cần một trong: PSYCHOLOGY, ESOTERIC |
| Sai kiểu | `painPoints[0].text` | sai kiểu, cần string | giữ nguyên |
| Mã dữ kiện sai dạng | `hypotheses[0].evidence[0]` | sai định dạng | sai định dạng, cần mã dữ kiện dạng F12 |
| Giá trị ngoài danh sách | `personalityNotes[0].system` | giá trị không hợp lệ | giá trị không hợp lệ, cần một trong: PSYCHOLOGY, ESOTERIC |
| (như trên) | `discoveryStrategy[0].missingCategory` | giá trị không hợp lệ | giá trị không hợp lệ, cần một trong: IDENTITY, FAMILY, OCCUPATION_INCOME, ASSETS, GOALS, RISK_APPETITE, EXISTING_PROTECTION, CONCERNS |
| `value` trích xuất sai kiểu | `facts[0].value` | sai định dạng | sai kiểu, cần string, number hoặc boolean |
| `value` trích xuất là chuỗi rỗng / quá 1 000 ký tự | `facts[0].value` | sai định dạng | lỗi của chuỗi: "chuỗi rỗng" / "quá 1 000 ký tự kể cả ký tự vô hình" |

- Danh sách giá trị lấy từ schema (`PERSONALITY_SYSTEMS`, `KYC_CATEGORIES`). V2 vẫn kiểm `missingCategory` có trong `missingCategories` của đầu vào.
- Các `detail` khác giữ nguyên: "cần ít nhất N phần tử", "quá N phần tử", "chuỗi rỗng", "quá 300 ký tự", "không có chữ", "trích trùng một dữ kiện", "cần evidence hoặc missingCategory", "không có khối JSON", "trả lời bị cắt…", "và K lỗi khác". Thêm một `detail` mới: "quá 1 000 ký tự kể cả ký tự vô hình" (§11.5).
- Chữ message thử lại §5 không đổi.

### 11.7 Ca kiểm mới (thêm vào §8.5)

Đã chép vào bảng §8.5 (C55–C72).

Ngoài bảng:

- **Tin nhắn ChatGPT web:** tin nhắn `web@1` có hai dòng khung viết NFD + U+200B trước dấu → `OWN_MESSAGE`. Ở lần thử 2, dán lại message thử lại của phiên viết như vậy → `OWN_MESSAGE`, phiên còn mở, không có `row`.
- **Message thử lại:** lần thử 1 có lỗi mã `"f12"`, `system` `"MBTI"`, thiếu khối `themes` → message lần 2 có đủ `detail` mới của §11.6.
- **`db`:** `recordAiAnalysis` và nhập backup từ chối dòng ACCEPTED có `text` của C71.

### 11.8 Không làm trong đợt này

- Chữ tương hình (Cyrillic, Greek), như §10.10.
- **REJECTED vẫn có thể lưu output lớn.** `output_json` của dòng REJECTED là output đã parse của lần thử cuối, không qua V1 (spec §7.1). Nên một output suy biến, lặp lại ở cả hai lần thử, vẫn lưu được tới cỡ thân trả lời (≤ 2 MB với OpenCode, ≤ 20 000 ký tự với ChatGPT web). Chuyện này có từ Phase 5 với mọi output suy biến; DR6-77 chỉ nói dòng ACCEPTED. Muốn sửa thì phải đổi spec §7.1 (G2), vì panel dùng `output_json` = `null` để nhận ra "không có khối JSON". Đề xuất: ghi `review-notes.md`, không làm ở đây. → T-291 làm (Owner duyệt luật 23/10/2026, §13.2).
- `detail` của V2 giữ nguyên ("F99 không có trong đầu vào", "ASSETS không phải hạng mục đang thiếu"): model đọc được mã đúng trong đầu vào.
- (Review trước PR.) Ký tự trống có bề rộng (U+2800, U+3164) đặt làm dấu cách giữa hai chữ: bỏ đi theo bước 0 thì hai chữ dính nhau, cụm phía sau mất ranh giới từ ở đầu ("KH" + U+2800 + "xác suất"), nên không bị chặn. Model không đối kháng (§10.10); khi đứng **giữa** cụm thì vẫn bị chặn (C59).
- (Review trước PR.) Nhập backup kiểm `output_json` bằng schema nhưng lưu nguyên chuỗi của backup, nên backup sửa tay vẫn mang được chuỗi lớn ở chỗ schema bỏ qua: khóa lạ, khoảng trắng hai đầu mà `trim` cắt (gồm U+FEFF). App không bao giờ viết như vậy (lệnh lưu kết quả đã parse). Có từ Phase 5, ngoài DR6-77; muốn chặn thì nhập backup phải so `output_json` với dạng đã parse (luật nhập mới, G2). → T-291 làm (Owner duyệt luật 23/10/2026, §13.3).

### 11.9 Owner duyệt

- [x] Version `analysis@3`, `discovery@3`; `extraction@1`, `web@1` giữ; thêm `e2e/full-cycle.spec.ts` vào file được phép (§11.1)
- [x] Bước 0: bỏ ký tự vô hình theo tập K20 trước, rồi NFKC; `\s+` → `\s*` ở bốn mẫu V6 (§11.2)
- [x] Bản bỏ dấu phương án A: so theo từng chữ (đúng dấu hoặc không dấu), không đổi cột "Bỏ dấu" của mục nào (§11.3)
- [x] "kỉ", "qui" vào ngoại lệ của "luật <Tên>" (§11.4)
- [x] V1 phương án A: trần chuỗi gốc 1 000, phần thấy được theo K20 (§11.5)
- [x] `detail` V1 nêu dạng đúng (§11.6)
- [x] Ca kiểm C55–C72 và các ca ngoài bảng (§11.7)
- [x] REJECTED lưu output lớn: ghi `review-notes.md`, không làm ở đây (§11.8)

## 12. Đợt sửa G5 Phase 6 lượt 3 (T-277 #728) — Owner duyệt 23/10/2026

**Trạng thái:** đề xuất và **Owner duyệt G5 23/10/2026** ("duyệt hết": bước 0 hướng C, "luật" hướng b2, `@4`, ba file thêm cho PR code). Theo Q4 (a) (Owner 21/10/2026), PR docs (#762) đi trước, PR code đi sau. Các thay đổi đã chép vào §2, §3 (version), §6a, §7, §8.4, §8.5 (và spec `phase-5-ai.md` §3.1 mục 3, §6.4); mục này giữ lý do và số đo. Riêng §7 bước 0 có thêm nhóm ký tự điều khiển ngay ở PR docs: chữ theo code đã merge, không đổi luật (§12.6).

**Nền:** deep review Phase 1–6 lượt 3 (`docs/reviews/2026-10-21-deep-review-phase-1-6-luot-3-tong-hop.md` §6.6, §8.2 L3-I, §9 Q4): DR6-122, DR6-123, DR6-124. Báo cáo gốc: CL3-C3, CL3-C4, CL3-C5 (`docs/reviews/raw/2026-10-21/claude/C.md`), CX3-C1 (`docs/reviews/raw/2026-10-21/codex/C.md`). Owner 21/10/2026 đồng ý Q4 (a): sửa cả ba trong một đợt G5. Có hai chỗ đề xuất khác chữ Q4, vì số đo cho thấy chữ đó hụt (§12.2, §12.5). Hướng đúng chữ Q4 ghi kèm để Owner chọn; Owner 23/10 chọn hai hướng đề xuất (C, b2).

**Đã thử trước khi đề xuất** (bản chép `packages/ai` ngoài repo, chưa phải code):

- **921** test hiện có của `packages/ai`, gồm C1–C72 và test đọc bảng §8: xanh với đề xuất. Hướng B của §12.2 làm đỏ 1 test (review #420).
- **59** chuỗi kiểm cho DR6-122, DR6-124 và **12** ca dán ChatGPT web cho DR6-123: kết quả ghi ở từng mục.
- **1 085** chuỗi `text` thật của eval 10/10 và 11/10, mỗi chuỗi ở đúng khối của nó: 0 chuỗi bị chặn, trước và sau, ở mọi hướng.
- **2 636** chuỗi trong code (`vi.ts` 2 305, `schema.ts` 64, seed 267): không chuỗi nào đổi kết quả. 6 chuỗi bị chặn như nhau trước và sau; đều là nhãn hay chú thích như "Tỉ lệ chốt", "Tử vi / huyền học", không phải output AI.
- **118 744** đoạn chữ của `docs/**/*.md`: 7 đoạn đổi kết quả. Cả 7 ở bản tổng hợp / báo cáo gốc lượt 3, chỗ trích chính các câu của DR6-122, DR6-124.

### 12.1 Version

| Prompt | Đổi | Version mới |
|---|---|---|
| analysis | cách so khớp (§12.2, §12.4), danh sách chặn (§12.5: mục "luật <Tên>" của §8.4); **chữ prompt không đổi** | `analysis@4` |
| discovery | như analysis | `discovery@4` |
| extraction | chữ không đổi, không qua V3–V6 | giữ `extraction@1` |
| tin nhắn ChatGPT web | chữ bọc không đổi; dòng dán theo bước 0 mới (§12.2) và cách tách dòng mới (§12.3) | giữ `web@1` → lưu `analysis@4+web@1` |

- Đầu file ghi: đổi danh sách chặn = tăng version. §12.5 đổi một mục của §8.4, nên `@4` là mặc định, như §11.1. Giữ `@3` nghĩa là Owner miễn luật đầu file cho đợt này: ít file phải đổi hơn, nhưng phân tích lưu trước và sau đợt mang cùng version mà luật kiểm khác nhau.
- Hệ quả của `@4`, như #698: test app và e2e đang ghim `@3` đổi theo; mốc hash seed (`seed.test.ts`) đổi; seed lấy version từ `PROMPT_VERSIONS` nên tự theo. Phân tích đã lưu với `@3` vẫn hiện như đã ghi; `db` chỉ kiểm dạng `<mode>@<n>`. Eval AI thật ở G7 (NT-EV-01) chạy với `@4`.
- **File được phép của PR code** (Issue #728) thêm ba file, vì chúng ghi version hay chép chữ của file này:
  - `docs/design/phase-5-prompts.md`: chép §12 vào §2, §3, §6a, §7, §8.4, §8.5; đổi trạng thái §12;
  - `docs/README.md`: dòng ghi version prompt;
  - `docs/user-guide/11-thuat-ngu.md`: dòng Prompt, ví dụ `analysis@3`.

### 12.2 Bước 0: dấu tổ hợp lạc (DR6-122)

**Lỗi hiện tại:** #698 bỏ "bản bỏ dấu của cả câu" (§11.3). Bản đó cũng là chỗ duy nhất bỏ được một dấu tổ hợp không thuộc chữ nào. Nay dấu như vậy làm cụm không khớp, nên câu lọt V3–V6. Bản trước #698 (`4217ed4`) chặn cả bốn câu đầu (CL3-C3):

- "KH có xác" + U+0301 + " suất đồng ý cao": dấu sắc thừa trên "c" ("xáć").
- "KH có xác " + U+0301 + "suất đồng ý cao": dấu đứng sau dấu cách.
- "KH có xác" + U+00B4 + "suất đồng ý cao", "KH có xác" + U+00A8 + "suất đồng ý cao": NFKC viết `´`, `¨` thành dấu cách + dấu.
- Cùng loại, cũng lọt hôm nay: "KH có thể chốt" + U+0301 + " được", "KH dễ " + U+0301 + "chốt", "Đề xuất Bảo" + U+00B4 + "Việt", "KH tuổi" + U+00B4 + "Tý" ở `needs`, "Theo Điều" + U+00B4 + "35", "Theo Luật " + U+0301 + "Kinh doanh bảo hiểm".

§11.3 đã ghi phần "Mất": chữ sai dấu, chữ giữ `đ` bỏ dấu thanh, hai dấu thanh chồng nhau. Dạng này chưa có trong đó. Eval thật không có câu nào như vậy: chỉ gặp ở output suy biến hay câu dán.

**Ba hướng**, đều đã đo trên bản chép:

| Hướng | Luật | "xáć suất" | Dấu sau dấu cách, `´`, `¨` | "chốt" + U+0301 + " được" | 921 test hiện có |
|---|---|---|---|---|---|
| A (chữ Q4 21/10) | Sau NFKC, bỏ dấu tổ hợp không đứng sau chữ cái | lọt | chặn | lọt | xanh |
| B | Ở dạng tách dấu (NFKD), bỏ dấu tổ hợp không đứng sau nguyên âm, rồi ghép lại (NFC) | chặn | chặn | chặn | đỏ 1 |
| **C (đề xuất)** | Như B, nhưng dấu đó **đọc như một dấu cách**, rồi gộp lại khoảng trắng | chặn | chặn | chặn | xanh |

- A không đạt chính ca kiểm của Issue: NFKC ghép "c" + U+0301 thành chữ cái "ć" (U+0107), nên không còn dấu tổ hợp nào để bỏ.
- B làm "Ý x" + U+0301 + "xác suất" hết bị chặn: bỏ dấu thì "x" dính vào "xác". Ca này có test từ review #420 (dấu đứng một mình là ranh giới từ).
- C giữ đúng cách đó: dấu lạc vẫn là ranh giới từ. Tiếng Việt viết đúng không có dấu trên phụ âm hay chữ số, nên dấu lạc chỉ đến từ gõ hay chép hỏng. Dấu gõ sau phụ âm cuối cũng không còn làm chữ thành chữ khác: "KH có xac" + U+0301 + " suat cao" đọc là "xac suat", vẫn V3.

**Đề xuất — §7 bước 0 thêm một bước sau NFKC:**

> … **rồi** NFKC (…); **dấu tổ hợp lạc** đọc như một dấu cách: xét ở dạng tách dấu, đó là mọi dấu tổ hợp không đứng sau nguyên âm (a, e, i, o, u, y, hoa hay thường, kể cả nguyên âm đã mang dấu khác), vd. dấu đứng sau phụ âm, chữ số, dấu cách, dấu câu hay ở đầu chuỗi; rồi gộp lại khoảng trắng và cắt hai đầu → thay `-` và `_` bằng dấu cách. …

- Code: `cleanText` = `normalizeText` → NFKD → thay dấu lạc bằng dấu cách → NFC → gộp khoảng trắng, cắt hai đầu. Không có dấu lạc thì kết quả đúng bằng NFKC như nay: mọi kho chữ ở đầu mục không đổi.
- Áp cho bản gốc, bản có dấu của V3–V6 và cho dòng dán ChatGPT web (§6a), như bước 0 hiện nay. Không áp cho V1 (V1 dùng `normalizeText`, §11.5); chữ lưu không đổi.
- `detail` vẫn một dấu cách giữa hai phần: "Điều 35", "Luật K".
- **Mất** (cùng loại với phần "Mất" của §11.3; ghi ở đây và §12.8, §11.3 giữ nguyên làm bản ghi 18/10): dấu lạc **giữa một chữ**, sau phụ âm. "KH là khách n" + U+0301 + "óng" đọc thành "khách n óng", không khớp "khách nóng". Hôm nay câu này cũng lọt. B bắt được ca này nhưng làm hỏng ca #420.
- **Tác dụng phụ** (review #762): chữ nước ngoài có dấu trên phụ âm cũng tách ở bản so khớp ("Škoda" → "S koda", "Curaçao" → "Curac ao", "Peña" → "Pen a"). Năm tên thật review thử đều ra như trước; chỉ chuỗi dựng ra mới bị chặn ("KH hỏi về Šmic", "Nhóm Ñaia" thành V4 "mic" / "aia", trước đó đạt).

### 12.3 Tin nhắn của app: tách dòng (DR6-123)

**Lỗi hiện tại:** §6a so "mỗi dòng" của câu dán, nhưng `web.ts` chỉ tách dòng ở CR / LF. Có thể dấu xuống dòng của tin nhắn đã thành U+0085, U+2028 hay U+2029 khi qua một ứng dụng trung gian. Khi đó tin nhắn của app dán lại bị đọc thành một dòng dài, không ai nhận ra dòng mốc. Lần 1 tính là một lần thử; lần 2 dán lại message thử lại thì lưu dòng REJECTED. CX3-C1 tái hiện được qua giao diện trên Edge. Ghi chú KYC (`normalizeNote`, K25) đã tách dòng ở cả ba ký tự này.

**Đề xuất:** một dòng của câu dán kết thúc ở CR LF, CR, LF, U+0085, U+2028 hoặc U+2029, như ghi chú KYC. §6a ghi: "mỗi dòng (tách ở CR, LF, U+0085, U+2028, U+2029) của câu dán…".

- Đã thử: tin nhắn `web@1` ở lần 1 và message thử lại của phiên ở lần 2, mỗi cái với LF, CRLF, U+0085, U+2028, U+2029 thay mọi dấu xuống dòng. Cả 10 ca ra `OWN_MESSAGE`; hôm nay 6 / 10 lọt. Câu trả lời nhắc dòng mốc ở **giữa** một `text` vẫn là câu trả lời.
- **Chấp nhận:** nếu một chuỗi JSON của câu trả lời có U+2028 ngay trước và ngay sau dòng mốc, dòng mốc thành một dòng riêng. Câu dán đó bị coi là tin nhắn của app: báo tại khung, không tính lần thử. Chỉ app viết dòng mốc.

### 12.4 Chữ có dạng không dấu trùng một chữ khác (DR6-124 a)

**Lỗi hiện tại:** §7 mục 2 cho mỗi chữ của mục "Bỏ dấu: có" viết đúng như mục **hoặc** viết không dấu, lẫn trong một cụm. Có chữ mà dạng không dấu cũng là một chữ viết đúng khác. Câu viết đúng chính tả có chữ đó, đứng cạnh các chữ còn lại của mục, bị coi là bản không dấu của mục:

| Câu thường bị chặn | Mục | Chữ |
|---|---|---|
| "KH là khách **am** hiểu tài chính", "Nhóm khách **am** tường thị trường chứng khoán" | khách ấm (V3) | "ấm" → "am" |
| "KH là khách **lanh** lợi, quyết nhanh" | khách lạnh (V3) | "lạnh" → "lanh" |
| "Hỏi KH về định hướng **noi** theo của gia đình" | hướng nội (V5) | "nội" → "noi" |
| "KH làm **IT** khả năng tăng thu nhập cao" | ít khả năng (V3) | "ít" → "it" |

**Đề xuất:** §7 mục 2 thêm một danh sách **đóng**: **"ấm", "lạnh", "nội", "ít"**. Chữ trong danh sách chỉ khớp dạng không dấu khi **mọi** chữ của cụm cũng viết không dấu.

- Vẫn chặn: "KH la khach am", "KH la khach lanh", "KH huong noi" ở `needs` (cả cụm không dấu); "KH là khach ấm", "KH có ít kha nang", "KH huong nội" (C67) (chữ trong danh sách viết đúng dấu).
- Hết chặn: bốn câu ở bảng; "KH là khách am", "KH thiên về hướng noi" (cụm lẫn, chữ trong danh sách viết không dấu). "Phòng IT khả năng cao sẽ đổi" chỉ còn bị chặn vì "khả năng cao".
- **Vì sao danh sách đóng**, không phải "mọi chữ có dạng không dấu là một chữ khác": nhiều chữ khác cũng vậy ("nghị" → "nghi", "bảo" → "bao", "số" → "so"…). Đưa hết vào thì mất phần đã duyệt 18/10: C68 "Nghi định 46 về thuế" chỉ bị V6 chặn nhờ "nghi" viết không dấu trong một cụm lẫn. Danh sách chỉ có chữ đã gặp trong câu thường (bảng trên). Thêm chữ = qua G5.
- Không mẫu `regex` nào của §8 có chữ trong danh sách.
- Code: `phrase` của `text-match.ts`. Mục có chữ trong danh sách khớp khi mỗi chữ viết đúng hay không dấu, trừ chữ trong danh sách phải viết đúng; **hoặc** khi cả cụm viết không dấu.

### 12.5 V6 "luật <Tên>": "định", "giới" (DR6-124 b)

**Lỗi hiện tại:** "KH chi tiêu theo định luật Pareto", "KH tin vào định luật Murphy", "Định luật Pareto đúng với chi tiêu của KH", "KH giữ giới luật Phật giáo" bị V6 chặn, vì "luật" chỉ được miễn sau "pháp", "kỷ", "kỉ", "quy", "qui".

| Hướng | Thêm vào danh sách miễn | "định luật Pareto", "giới luật Phật giáo" | "Theo quy định Luật Kinh doanh bảo hiểm" | "Cần xác định Luật Đất đai có áp dụng không" |
|---|---|---|---|---|
| b1 (chữ Q4 21/10) | "định", "giới" | đạt | **lọt** | lọt |
| **b2 (đề xuất)** | "giới"; "định" **trừ** khi chính "định" đứng sau "quy" / "qui" | đạt | V6 | lọt |

- "theo quy định Luật …" là cách dẫn văn bản luật hay gặp nhất. Với b1, câu này lọt ở mọi kiểu viết đã thử: "quy định Luật …", "quy định luật Đất đai", "qui định Luật Đất đai", "QUY ĐỊNH LUẬT Đất đai". b2 vẫn chặn cả bốn.
- b2 chỉ để lọt "Luật <Tên>" sau "định" của từ ghép khác ("xác định", "chỉ định"…): hiếm, ghi vào "Mất".
- "Theo Luật Kinh doanh bảo hiểm", "Theo đạo luật Doanh nghiệp" vẫn V6 ở cả hai hướng; "KH tin vào quy luật Pareto" vẫn đạt.

Mục "luật" của §8.4 sau khi sửa; PR code chép nguyên chữ dưới (so với hiện nay: thêm "giới", "định" và các ví dụ cuối):

> "luật" ở **mọi kiểu hoa / thường**, có ranh giới từ trước, không đứng sau từ "pháp", "kỷ", "kỉ", "quy", "qui", "giới", hay "định" mà trước nó không phải "quy" / "qui" (mọi kiểu chữ) + khoảng trắng; theo sau là khoảng trắng (có thể không có) + một từ mở đầu bằng chữ hoa (`\p{Lu}`) mà **không** phải "KH", "RE" hay "sư" (mọi kiểu chữ). Chạy trên **bản gốc**. Vd. khớp "Luật Kinh doanh bảo hiểm", "Luật BHXH", "LuẬt Đất đai", "Luật" + U+200B + "BHXH", "quy định Luật Kinh doanh bảo hiểm"; không khớp "Luật sư", "LUẬT SƯ", "pháp luật Việt Nam", "pHáp luật Việt Nam", "kỷ luật KH", "quy luật Thị trường", "kỉ luật Thép", "qui luật Thị trường", "định luật Pareto", "giới luật Phật giáo"

### 12.6 §7 bước 0: ký tự điều khiển (ghi chú review #738)

Từ 21/10, `normalizeText` bỏ cả ký tự điều khiển C0 / C1 không phải khoảng trắng (DR6-111, PR #738). Owner 21/10/2026 (Q2 (a) lượt 3) chốt V3–V6 của G5 theo luật đó. Chữ §7 bước 0 liệt kê tập của K20 nhưng thiếu nhóm này (ghi chú sổ của review #738). PR này thêm nhóm đó vào §7 bước 0 cho khớp code: không đổi luật, không đổi version. §11.2 giữ nguyên, làm bản ghi đề xuất 18/10.

### 12.7 Ca kiểm mới (thêm vào §8.5)

Đã chép vào bảng §8.5 (C73–C79).

Ngoài bảng:

- **Tin nhắn ChatGPT web:** tin nhắn `web@1` có U+0085, U+2028 hay U+2029 thay mọi dấu xuống dòng → `OWN_MESSAGE` ở lần 1. Ở lần 2, message thử lại của phiên viết như vậy → `OWN_MESSAGE`, phiên còn mở, không có `row`. Câu trả lời có "=== HƯỚNG DẪN ===" ở giữa một `text` vẫn là câu trả lời.
- **Kho chữ:** 1 085 chuỗi eval thật và mọi chuỗi của `vi.ts` ra như trước.

### 12.8 Không làm trong đợt này

- Chữ tương hình (Cyrillic, Greek), như §10.10, §11.8.
- Dấu lạc giữa một chữ sau phụ âm (§12.2); chữ sai dấu, chữ giữ `đ` bỏ dấu thanh, hai dấu chồng nhau (§11.3).
- Chữ nước ngoài có dấu trên phụ âm: tách ở bản so khớp, chuỗi dựng ra có thể bị chặn nhầm (§12.2).
- Chữ có dạng không dấu trùng một chữ khác mà chưa có trong danh sách §12.4 (vd. "nghi" của C68): thêm khi gặp câu thường, qua G5.
- "Luật <Tên>" sau "định" của từ ghép khác "quy định" (§12.5).

### 12.9 Owner duyệt

- [x] Version `analysis@4`, `discovery@4`; `extraction@1`, `web@1` giữ; thêm `docs/design/phase-5-prompts.md`, `docs/README.md`, `docs/user-guide/11-thuat-ngu.md` vào file được phép của PR code (§12.1)
- [x] Bước 0 hướng C: dấu tổ hợp lạc đọc như một dấu cách (§12.2)
- [x] Tin nhắn của app: tách dòng ở CR, LF, U+0085, U+2028, U+2029 (§12.3)
- [x] Danh sách đóng "ấm", "lạnh", "nội", "ít": chỉ khớp không dấu khi cả cụm không dấu (§12.4)
- [x] "luật <Tên>" hướng b2: miễn "giới", và "định" trừ khi "định" đứng sau "quy" / "qui"; chữ mới của mục §8.4 (§12.5)
- [x] Ca kiểm C73–C79 và các ca ngoài bảng (§12.7)

## 13. Luật T-291 (#780) — Owner duyệt 23/10/2026

**Trạng thái:** Owner duyệt bảy luật của T-291 ngày 23/10/2026, cùng kế hoạch đợt sửa sổ OPEN trước v1.0 (G2 / G5; `docs/PROJECT-STATE.md` 23/10/2026). Ba luật chạm file này (§13.2–§13.4); bốn luật còn lại ở spec `phase-3-du-lieu.md` §4, §6 và ADR-0007. Chữ dưới đây vào spec ở PR docs, Owner duyệt chữ khi merge; PR code làm sau.

### 13.1 Version

Không đổi: `analysis@4`, `discovery@4`, `extraction@1`, `web@1`. Chữ prompt, chữ bọc `web@1`, danh sách chặn và V1–V6 không đổi: §13.2, §13.3 là luật lưu / nhập `ai_analyses` (spec §7); §13.4 chỉ đổi cách tách dòng khi nhận ra tin nhắn của app, như §12.3 (giữ `web@1`).

### 13.2 REJECTED: output lớn không lưu (§11.8)

Luật đã duyệt: "Dòng REJECTED có output trên 20 000 ký tự thì không lưu output; panel báo 'output quá lớn'."

- Đo trên dạng lưu của `output_json` (chuỗi `JSON.stringify` của khối JSON đã parse ở lần thử cuối), đếm theo code point như `raw_output`. Quá 20 000 → `output_json` = `null`; `raw_output` lưu như nay (cắt ở 20 000). Spec §7.1.
- Panel nhận ra trường hợp này từ báo cáo validator: lần thử cuối có khối JSON (báo cáo của nó không phải một lỗi V1 duy nhất trên cả output) mà `output_json` null. Lỗi của lần đó hiện như thường, thêm dòng "Output quá lớn (trên 20 000 ký tự), app không lưu." Spec §9.1.
- Cách nhận này dựa vào một bất biến của validator: câu trả lời có khối JSON không bao giờ ra đúng một lỗi V1 ở `$`. Khối luôn là object; hai schema output là `z.object` không strict, không refine ở gốc; lỗi `$` "và K lỗi khác" chỉ có khi lần kiểm có hơn 30 lỗi, và đứng sau 29 lỗi khác. Đổi schema làm mất bất biến này (thêm refine ở gốc, chuyển sang `strictObject`) thì phải đổi cách nhận. PR code thêm test giữ bất biến (§13.5).
- `recordAiAnalysis` và nhập backup từ chối dòng REJECTED có `output_json` dài hơn (§13.3), nên dòng nào lệnh nhận thì nhập lại được.

### 13.3 Nhập backup: `output_json` đúng dạng app ghi (§11.8)

Luật đã duyệt: "Khi nhập backup, chỉ nhận `output_json` đúng dạng app ghi."

- `ACCEPTED`: đúng chuỗi `JSON.stringify` của output mà schema của `mode` đọc ra: khóa theo thứ tự của schema, không khóa lạ, chuỗi đã cắt khoảng trắng hai đầu, giá trị mặc định đã điền. App lưu đúng chuỗi này (`analysisOutcome` lưu kết quả schema đọc ra).
- `REJECTED`: `null`, hoặc một object JSON đúng chuỗi `JSON.stringify` viết lại nó (không khoảng trắng ngoài chuỗi, không khóa trùng), dài tối đa 20 000 ký tự (§13.2). Dòng REJECTED giữ nguyên câu trả lời sai, không qua schema (`analysisOutcome` lưu kết quả parse), nên khóa lạ, khóa theo thứ tự model viết và chuỗi chưa cắt khoảng trắng đều là dạng app ghi.
- Hết đường mang chuỗi lớn vào dòng `ACCEPTED` qua khóa lạ hay khoảng trắng hai đầu mà `trim` cắt (gồm U+FEFF). Spec §7.3 luật 3; sai → `BACKUP_INVALID`.
- Đã thử trên dữ liệu giả lập (hạt giống 1; hạt giống 6 có Thùng rác) và dữ liệu tải (`LOAD_SCALE`, neo 12/10/2026, hạt giống 6): cả 217 dòng `ACCEPTED` đúng dạng.

### 13.4 Tin nhắn của app: VT / FF (§6a)

Luật đã duyệt: "Ký tự VT / FF trong ghi chú cũng tính là xuống dòng." Kèm điều kiện: "Nếu cách ChatGPT web nhận ra tin nhắn của app tách dòng theo cùng tập ký tự (G5 §6a), giữ hai nơi khớp."

- §6a tách dòng theo đúng tập của ghi chú KYC (K25), nên thêm VT (U+000B) và FF (U+000C): một dòng của câu dán kết thúc ở CR LF, CR, LF, VT, FF, U+0085, U+2028 hoặc U+2029.
- JSON không cho VT, FF đứng trần trong chuỗi. Nên khác U+0085, U+2028, U+2029 (phần "chấp nhận" của §12.3), hai ký tự này không tách được dòng mốc ra khỏi một chuỗi JSON hợp lệ của câu trả lời.
- Code: tập ký tự tách dòng là một hằng ở `domain` (`text.ts`), `normalizeNote` và `web.ts` cùng dùng, để hai nơi khớp theo cấu trúc chứ không theo quy ước. Đổi tập này vẫn là đổi §6a (qua G5) và spec Phase 3 §4 (G2).

### 13.5 Ca kiểm (PR code)

- §13.2:
  - hai lần thử đều trả output có dạng lưu trên 20 000 ký tự → dòng REJECTED có `output_json` null, panel hiện dòng "Output quá lớn…"; đúng 20 000 → lưu như nay;
  - ca ngược: dòng REJECTED có `output_json` null mà báo cáo lần cuối là `[NO_JSON]` hay `[CUT_ANSWER]` → không có dòng "Output quá lớn…", vẫn "Không có khối JSON hợp lệ" / "Trả lời bị cắt…";
  - test giữ bất biến của §13.2 ở `packages/ai/src/validator.test.ts`: câu trả lời có khối JSON (kể cả `{}`, và lần kiểm có hơn 30 lỗi) không ra đúng một lỗi V1 ở `$`.
- §13.3, backup sửa tay `output_json`:
  - dòng `ACCEPTED` thêm khoảng trắng, khóa lạ, U+FEFF hai đầu một chuỗi, đổi thứ tự khóa, thiếu giá trị mặc định → `BACKUP_INVALID`;
  - dòng `REJECTED` thêm khoảng trắng, khóa trùng, không phải object (`[]`, `"x"`, `1`, chữ `null`), dạng lưu trên 20 000 ký tự → `BACKUP_INVALID`;
  - dòng `REJECTED` có khóa lạ, khóa khác thứ tự của schema, chuỗi chưa cắt khoảng trắng (như app ghi câu trả lời sai) → nhập được;
  - backup do app xuất, có cả dòng `ACCEPTED` lẫn `REJECTED` → nhập được.
- §13.4: tin nhắn `web@1` có VT hay FF thay mọi dấu xuống dòng → `OWN_MESSAGE` ở lần 1; ở lần 2, message thử lại của phiên viết như vậy → `OWN_MESSAGE`, phiên còn mở.

### 13.6 Không làm trong đợt này

- `input_json`, `validator_json`: nhập backup vẫn kiểm như nay (`input_json` qua schema đầu vào, `validator_json` là JSON hợp lệ), không so với dạng app ghi như `output_json` ở §13.3. Backup sửa tay vẫn thêm được khoảng trắng thừa ở hai cột này, và `validator_json` nhận JSON bất kỳ (Owner 25/10/2026, PR #824).

### 13.7 Owner duyệt

Luật: Owner duyệt 23/10/2026; §13.6: 25/10/2026; chữ của §13: Owner duyệt khi merge PR #824.

- [x] Version giữ nguyên (§13.1)
- [x] REJECTED có output dạng lưu trên 20 000 ký tự: không lưu output; dòng "Output quá lớn…" của panel, nhận ra từ báo cáo validator (§13.2)
- [x] Nhập backup: `output_json` đúng dạng app ghi, khác nhau giữa `ACCEPTED` và `REJECTED` (§13.3)
- [x] §6a tách dòng ở VT / FF như ghi chú KYC, một hằng chung ở `domain` (§13.4)
- [x] Ca kiểm cho PR code (§13.5)
- [x] `input_json`, `validator_json` giữ kiểm như nay (§13.6)

## 14. Đợt sửa G5 Phase 6 lượt 4 (T-323 #900) — Owner duyệt 31/10/2026

**Trạng thái:** đề xuất và **Owner duyệt G5 31/10/2026** ("duyệt hết": bước 0 bỏ cả NUL, "giới" sau "môi / ranh / biên / thế", giữ "thế", `@5`, hai file thêm cho PR code). Theo Q2 (a) (Owner 31/10/2026), PR docs (#909) đi trước, PR code đi sau. Các thay đổi đã chép vào §2, §3 (version), §6a, §7, §8.4, §8.5 (và spec `phase-5-ai.md` §3.1 mục 3, §6.4); mục này giữ lý do và số đo.

**Nền:** deep review Phase 1–6 lượt 4 (`docs/reviews/2026-10-31-deep-review-phase-1-6-luot-4-tong-hop.md` §6.3, §8.2 L4-E, §9 Q2): DR6-142, DR6-143. Báo cáo gốc: DSR4-C1 (`docs/reviews/raw/2026-10-31/deepseek/C.md`), CLR4-C2 (`docs/reviews/raw/2026-10-31/claude/C.md`). Owner 31/10/2026 đồng ý Q2 (a): sửa cả hai trong một đợt G5; chữ prompt không đổi.

**Đã thử trước khi đề xuất** (bản thử 3 dòng trong `packages/ai`, chưa commit; script tạm so kết quả V3–V6 của từng chuỗi trước và sau):

- **1 297** test hiện có của `packages/ai` (gồm C1–C79 và test đọc bảng §8): xanh.
- **50** chuỗi kiểm cho DR6-142, DR6-143 và **4** ca dán tin nhắn của app có NUL (ChatGPT web, §6a): kết quả ghi ở từng mục.
- **1 085** chuỗi `text` thật của eval 10/10 và 11/10, mỗi chuỗi ở đúng khối của nó: 0 chuỗi bị chặn, trước và sau. Không chuỗi nào có NUL.
- **1 076** chuỗi `vi.ts` và **82 641** chuỗi của dữ liệu giả lập (hạt giống 1, mọi bảng: tên, ghi chú, giá trị KYC, output Mock…): 0 chuỗi đổi kết quả. 13 chuỗi bị chặn như nhau trước và sau: nhãn như "Tỉ lệ chốt", tên KH như "Lê Bảo Bình", một câu Mock ở `personalityNotes` (khối V5 không áp).
- **59 207** dòng khác nhau của `docs/**/*.md`: 1 dòng đổi kết quả, là dòng DR6-143 của bản tổng hợp lượt 4, chỗ trích chính câu "môi giới Luật …".

### 14.1 Version

| Prompt | Đổi | Version mới |
|---|---|---|
| analysis | cách so khớp (§14.2: bước 0 của §7), danh sách chặn (§14.3: mục "luật <Tên>" của §8.4); **chữ prompt không đổi** | `analysis@5` |
| discovery | như analysis | `discovery@5` |
| extraction | chữ không đổi, không qua V3–V6 | giữ `extraction@1` |
| tin nhắn ChatGPT web | chữ bọc không đổi; dòng dán theo bước 0 mới (§14.2) | giữ `web@1` → lưu `analysis@5+web@1` |

- Như §12.1: §14.3 đổi một mục của §8.4, nên tăng version (đầu file). Phân tích đã lưu với `@4` vẫn hiện như đã ghi; `db` chỉ kiểm dạng `<mode>@<n>`. Mốc hash seed không đổi: từ T-288, `seed.test.ts` đọc version là một dấu. Eval AI thật ở G7 (NT-EV-01) chạy với `@5`.
- Ảnh hướng dẫn `docs/user-guide/img/06-ai-phan-tich.png` có `discovery@4` ở chip và ở Lịch sử phân tích: chụp lại ở G7, cùng các ảnh khác mà đợt sửa lượt 4 đổi.
- **File được phép của PR code** (Issue #900) thêm hai file, vì chúng chép chữ của file này:
  - `docs/design/phase-5-prompts.md`: chép §14 vào §2, §3, §6a, §7, §8.4, §8.5; đổi trạng thái §14 và dòng trạng thái đầu file;
  - `docs/design/phase-5-ai.md`: §3.1 mục 3, §6.4 (bước chuẩn hóa bỏ cả NUL).

  Các file ghi version khác đã có trong Issue: `docs/golden/ai-eval.md`, `docs/README.md`, `docs/user-guide/06-ai.md`, `docs/user-guide/11-thuat-ngu.md`.

### 14.2 Bước 0: NUL (DR6-142)

**Lỗi hiện tại:** bước 0 bỏ ký tự vô hình theo tập K20. Tập này để NUL lại có chủ ý: lệnh lưu từ chối chữ có NUL (`isStorableText`, K25), nên màn hình nói đúng lý do. Output AI không qua chỗ đó. Model viết `\u0000` trong một chuỗi JSON thì `text` có NUL thật: V1 vẫn đạt, và NUL không phải khoảng trắng, nên cụm bị chặn đứng hai bên NUL không khớp (DSR4-C1). Hôm nay lọt:

- V3: "phần" + U+0000 + "trăm", "xác" + U+0000 + "suất", "KH có xác " + U+0000 + "suất đồng ý cao". Bản có dấu cách, hay có BEL (U+0007) thay NUL, bị chặn.
- V4 "Đề xuất P" + U+0000 + "rudential cho KH"; V5 "KH có mã I" + U+0000 + "NTJ" ở `hypotheses`; V6 "Theo Lu" + U+0000 + "ật Kinh doanh bảo hiểm", "Theo Điều" + U+0000 + "35".
- Câu trả lời như vậy lưu thành phân tích ACCEPTED (DSR4-C1).
- Tin nhắn của app (§6a) dùng chung bước 0, nên cũng lọt: tin nhắn `web@1` có NUL trước dòng khung tính là một lần thử; ở lần 2, message thử lại có NUL ở đầu và cuối mỗi dòng thì app lưu dòng REJECTED (như R2-04).

Ký tự điều khiển khác (BEL, ESC…) bị bỏ từ DR6-111 (§12.6); chỉ còn NUL. Eval thật không có NUL: chỉ gặp ở output suy biến.

**Đề xuất — §7 bước 0** bỏ ký tự vô hình theo tập K20 **và NUL**:

> 0. **Chuẩn hóa nền** (…): bỏ ký tự vô hình theo **tập của K20** (…; ký tự điều khiển C0 / C1 không phải khoảng trắng — DR6-111, Owner 21/10/2026) **và NUL** (K20 giữ NUL để lệnh lưu từ chối nó; so khớp thì bỏ — DR6-142, §14.2), gộp mọi khoảng trắng Unicode …

- Code: `cleanText` của `text-match.ts` bỏ NUL trước `normalizeText`. Chỉ ở bản so khớp: K20 (`normalizeText`), V1 và chữ lưu không đổi.
- Áp cho bản gốc, bản có dấu của V3–V6 và cho dòng dán ChatGPT web (§6a), như bước 0 hiện nay. §6a, spec `phase-5-ai.md` §3.1 mục 3 và §6.4 ghi "bỏ ký tự vô hình theo tập K20 và NUL".
- `detail` trích chữ đã làm sạch, như với ký tự vô hình khác: "phần" + U+0000 + "trăm" → V3 `có "phầntrăm"` (như BEL hôm nay); "Bảo" + U+0000 + "Việt" → V4 `có "BảoViệt"`.
- Kết quả đo: 14 chuỗi lọt (gồm các chuỗi trên) bị chặn đúng luật; 4 / 4 ca dán tin nhắn của app có NUL ra `OWN_MESSAGE`; "KH thích" + U+0000 + "đọc sách" vẫn đạt; `text` chỉ có NUL vẫn V1 "không có chữ".

### 14.3 V6 "luật <Tên>": "giới" (DR6-143)

**Lỗi hiện tại:** §12.5 (hướng b2) miễn "giới" trước "luật" ở mọi từ ghép, để "giới luật Phật giáo" đạt; "định" thì chỉ được miễn khi không đứng sau "quy" / "qui". Vì vậy "Luật <Tên>" ngay sau "môi giới", "ranh giới", "biên giới", "thế giới" lọt V6 (CLR4-C2):

- "KH dùng dịch vụ môi giới Luật Kinh doanh bảo hiểm cho phép", "Môi giới Luật Kinh doanh bảo hiểm 2022": môi giới bảo hiểm là nghiệp vụ của app;
- "Ranh giới Luật Đất đai quy định với thửa đất của KH";
- "KH buôn bán qua biên giới Luật Hải quan yêu cầu khai báo", "Ở nhiều nước trên thế giới Luật Thừa kế khác nhau".

Trước #766 các câu này bị V6. §12.5, §12.8 chỉ ghi phần "Mất" cho "định" của từ ghép khác. Kho chữ thật không có câu nào như vậy; model thật có viết "ranh giới" (2 chuỗi eval: "ranh giới chấp nhận rủi ro", "ranh giới cá nhân"), chưa lần nào liền trước "Luật <Tên>".

**Đề xuất:** miễn "giới" **trừ khi** chính "giới" đứng sau "môi", "ranh", "biên" hay "thế" (mọi kiểu chữ) + khoảng trắng, như "định" sau "quy" / "qui". Mục "luật" của §8.4 sau khi sửa; PR code chép nguyên chữ dưới (so với hiện nay: "giới" có điều kiện như "định", thêm ví dụ "môi giới Luật Kinh doanh bảo hiểm"):

> "luật" ở **mọi kiểu hoa / thường**, có ranh giới từ trước, không đứng sau từ "pháp", "kỷ", "kỉ", "quy", "qui", "giới" mà trước nó không phải "môi" / "ranh" / "biên" / "thế", hay "định" mà trước nó không phải "quy" / "qui" (mọi kiểu chữ) + khoảng trắng; theo sau là khoảng trắng (có thể không có) + một từ mở đầu bằng chữ hoa (`\p{Lu}`) mà **không** phải "KH", "RE" hay "sư" (mọi kiểu chữ). Chạy trên **bản gốc**. Vd. khớp "Luật Kinh doanh bảo hiểm", "Luật BHXH", "LuẬt Đất đai", "Luật" + U+200B + "BHXH", "quy định Luật Kinh doanh bảo hiểm", "môi giới Luật Kinh doanh bảo hiểm"; không khớp "Luật sư", "LUẬT SƯ", "pháp luật Việt Nam", "pHáp luật Việt Nam", "kỷ luật KH", "quy luật Thị trường", "kỉ luật Thép", "qui luật Thị trường", "định luật Pareto", "giới luật Phật giáo"

- Code: `LAW_NAME` của `blocklists.ts`; "giới" viết như "định" (một lookbehind lồng).
- Kết quả đo: 10 / 10 câu "Luật <Tên>" sau bốn từ ghép bị V6, kể cả "MÔI GIỚI LUẬT Kinh doanh bảo hiểm" và "Môi giới luật Kinh doanh bảo hiểm". "KH giữ giới luật Phật giáo", "KH giữ GIỚI LUẬT Phật giáo", "Giới luật Phật giáo cấm sát sinh", "định luật Pareto" vẫn đạt; "Theo quy định Luật Kinh doanh bảo hiểm" (C79) vẫn V6.
- **Mất** (như "định" của §12.5): "Luật <Tên>" sau "giới" của từ ghép khác vẫn lọt, vd. "Lao động nữ giới Luật Lao động có quy định riêng", "Địa giới Luật Đất đai", "Báo giới Luật Báo chí". Bốn chữ là danh sách đóng; thêm chữ = qua G5.
- **Tác dụng phụ:** "thế" còn là chữ của "vì thế", "như thế". "Vì thế giới luật Phật giáo được KH giữ nghiêm" (không dấu phẩy) nay bị V6 `có "luật P"`; "Vì thế, giới luật …" thì đạt. Câu phải có "giới luật" liền sau "thế" và chữ hoa liền sau "luật"; kho chữ thật không có. Bỏ "thế" khỏi danh sách thì hết tác dụng phụ này, nhưng "thế giới Luật <Tên>" lọt. Đề xuất giữ "thế" như Q2 (a): V6 lọt (AI dẫn tên luật) nặng hơn một lần thử lại.

### 14.4 Ca kiểm mới (thêm vào §8.5)

Đã chép vào bảng §8.5 (C80–C83).

Ngoài bảng:

- **Tin nhắn ChatGPT web:** tin nhắn `web@1` có NUL trước mỗi dòng khung → `OWN_MESSAGE` ở lần 1. Ở lần 2, message thử lại của phiên có NUL ở đầu và cuối mỗi dòng → `OWN_MESSAGE`, phiên còn mở, không có `row`.
- **Kho chữ:** 1 085 chuỗi eval thật và mọi chuỗi của `vi.ts` ra như trước.

### 14.5 Không làm trong đợt này

- V1 vẫn đếm NUL như chữ thấy được (K20, §11.5): `text` có NUL mà không có cụm bị chặn vẫn ACCEPTED, `output_json` mang `\u0000`. Hướng thứ hai của DSR4-C1 (V1 từ chối `text` có NUL) đổi `detail` V1 và cả luật nhập backup (cùng schema); Q2 (a) không chọn.
- "Luật <Tên>" sau "giới" của từ ghép ngoài danh sách bốn chữ (§14.3), như "định" của từ ghép khác (§12.8).
- (Review #913; Owner 31/10/2026 chấp nhận như §11.8.) **Mất:** NUL đặt làm dấu cách **ngay cạnh** một cụm bị chặn. Bước 0 bỏ NUL thì cụm dính vào chữ bên cạnh, mất ranh giới từ ở đầu hay cuối, nên không bị chặn: "KH có" + U+0000 + "xác suất cao" (V3), "Đề xuất" + U+0000 + "Prudential cho KH" (V4), "Theo" + U+0000 + "Điều 35" (V6). Trước §14.2 các câu này bị chặn, vì NUL còn là ranh giới từ. Khi NUL đứng **giữa** cụm thì bị chặn (C80, C81). Model không đối kháng (§10.10). **Được:** NUL trong một chữ không còn tạo mục ngắn của V4: "KH thích đồng hồ Ato" + U+0000 + "mic" trước bị V4 `có "mic"`, nay đạt.

### 14.6 Owner duyệt

- [x] Version `analysis@5`, `discovery@5`; `extraction@1`, `web@1` giữ; thêm `docs/design/phase-5-prompts.md`, `docs/design/phase-5-ai.md` vào file được phép của PR code (§14.1)
- [x] Bước 0 bỏ cả NUL, chỉ ở bản so khớp; V1 và chữ lưu không đổi (§14.2)
- [x] "luật <Tên>": "giới" chỉ được miễn khi không đứng sau "môi", "ranh", "biên", "thế"; giữ "thế" dù có tác dụng phụ; chữ mới của mục §8.4 (§14.3)
- [x] Ca kiểm C80–C83 và các ca ngoài bảng (§14.4)

## 15. Đợt sửa G5 Phase 6 lượt 6 (T-392 #1136) — Owner duyệt G5 ở PR

**Trạng thái:** đề xuất trong PR code của T-392: một PR gồm code và chữ G5, theo Q3 (a). **Owner duyệt G5 ở thân PR** trước khi merge; PR không merge khi chưa có câu duyệt (câu trích và ngày ở thân PR). Các thay đổi đã chép vào §2, §3 (version), §6a (ví dụ version), §8.1, §8.4, §8.5; mục này giữ lý do và số đo.

**Nền:** deep review Phase 1–6 lượt 6 (`docs/reviews/2026-11-08-deep-review-phase-1-6-luot-6-tong-hop.md` §4 DR6-180, §9 Q3): chặn phát hành theo K48 (Low · G). Báo cáo gốc: CLR6-C1 (`docs/reviews/raw/2026-11-08/claude/C.md`), cùng CLR6-C8 (nhánh regex không ca nào giữ) cho cách chọn ca. Owner 08/11/2026 chọn Q3 (a): sửa hai regex, version mới, thêm ca §8.5; chữ prompt không đổi.

**Đã thử trước khi đề xuất** (script tạm so kết quả V3, V6 của từng chuỗi ở `main` `ccc8442` và ở nhánh T-392; kho chữ như §12, §14):

- **1 656** test của `packages/ai` (1 646 test cũ, gồm C1–C83 và test đọc bảng §8, cộng 10 ca C84–C86): xanh.
- **1 101** chuỗi `"text"` của eval 10/10 và 11/10 (`docs/metrics/ai-eval-2026-10-1{0,1}.md`): 0 chuỗi đổi kết quả.
- **2 404** chuỗi của `vi.ts`, **505** chuỗi của seed (`seed.ts`, `seed-data.ts`) và câu Mock (`schema.ts`, `mock-extraction.ts`): 0 chuỗi đổi kết quả.
- **73 344** dòng khác nhau của `docs/**/*.md` (đo trước khi viết mục này): 39 dòng đổi kết quả (§15.2, §15.3).

### 15.1 Version

| Prompt | Đổi | Version mới |
|---|---|---|
| analysis | danh sách chặn (§15.2: mục "sẵn sàng / tiềm năng mua" của §8.1; §15.3: mục "luật <Tên>" của §8.4); **chữ prompt không đổi** | `analysis@6` |
| discovery | như analysis | `discovery@6` |
| extraction | chữ không đổi, không qua V3–V6 | giữ `extraction@1` |
| tin nhắn ChatGPT web | chữ bọc không đổi | giữ `web@1` → lưu `analysis@6+web@1` |

- Như §12.1, §14.1: đổi danh sách chặn = tăng version (đầu file). Hai regex dùng chung cho analysis và discovery, nên đổi cả hai. Phân tích đã lưu với `@5` vẫn hiện như đã ghi; `db` chỉ kiểm dạng `<mode>@<n>`; mốc hash seed không đổi (T-288). Eval AI thật ở G7 (NT-EV-01) chạy với `@6`.
- Ảnh hướng dẫn có chip version (`docs/user-guide/img/06-ai-phan-tich.png`): chụp lại ở G7, như §14.1.
- File ghi version hiện hành đổi theo (Issue #1136): `docs/golden/ai-eval.md`, `docs/README.md`, `docs/user-guide/06-ai.md`, `docs/user-guide/11-thuat-ngu.md`.

### 15.2 V3 "sẵn sàng / tiềm năng mua": mã trong ngoặc (DR6-180 a)

**Lỗi hiện tại:** §8.1 chặn "sẵn sàng mua" / "tiềm năng mua" khi theo sau là "hết câu / dấu câu / từ chỉ sản phẩm", nhưng lớp dấu câu của regex chỉ có `.,;:!?)`. Câu không có đối tượng mà sau cụm là mã dữ kiện trong ngoặc, dạng trích mã mà prompt yêu cầu, thì lọt: "KH sẵn sàng mua (F12)", "KH tiềm năng mua [F12]", "KH sẵn sàng mua “F12”". Trong khi đó "KH sẵn sàng mua." và "KH sẵn sàng mua)" bị chặn (CLR6-C1). §10.10 chỉ nhận phần "có chữ khác theo sau", không gồm dấu câu.

**Sửa:** lớp dấu câu sau cụm thêm `(`, `[`, `"`, `“`, `”`: `[.,;:!?)(\["“”]`. NFKC đưa `（`, `［`, `＂` về dạng thường, nên chúng cũng bị chặn. Mục §8.1 đã chép vào bảng; so với trước: lớp dấu câu thêm năm ký tự trên, ô "Mục" thêm "(kể cả ngoặc đơn, ngoặc vuông mở, ngoặc kép)", ghi chú §8.1 thêm một câu về mã trong ngoặc.

- Code: lớp dấu câu của mục "sẵn sàng / tiềm năng mua" trong `blocklists.ts`. Mục vẫn chạy cả bản bỏ dấu ("KH san sang mua (F12)" cũng bị chặn).
- Kết quả đo: 5 / 5 câu của C84 bị V3. C35 "KH có thể sẵn sàng mua nhà trong năm 2027 (F1)" và "KH sẵn sàng mua nhà (F12)" vẫn đạt. Kho chữ thật: 0 chuỗi đổi. Docs: 21 dòng đổi, đều là chỗ trích chính cụm trong ngoặc kép (báo cáo review, bảng mẫu) hay "sẵn sàng mua (nhà)".
- **Tác dụng phụ:** đối tượng đặt trong ngoặc sau cụm nay bị chặn: "KH sẵn sàng mua (nhà) trong năm 2027", "KH sẵn sàng mua (F12) căn hộ thứ hai". Cụm nằm trong ngoặc kép cũng vậy, vì ngoặc đóng đứng ngay sau "mua": "KH nói “sẵn sàng mua” nhà". Đúng chữ "dấu câu" của §8.1, như ")" hôm nay; đổi lại là một lần thử lại. Kho eval thật không có câu nào như vậy.
- **Mất:** ngoặc khác vẫn lọt: "KH sẵn sàng mua ‘F12’", "KH sẵn sàng mua 'F12'", "KH sẵn sàng mua {F12}", "KH sẵn sàng mua «F12»".

### 15.3 V6 "luật <Tên>": ngoặc kép, ngoặc đơn (DR6-180 b)

**Lỗi hiện tại:** mục "luật <Tên>" của §8.4 đòi chữ hoa ngay sau "luật" và khoảng trắng, nên tên luật trong ngoặc kép hay sau một ngoặc đơn lọt: "Theo Luật “Kinh doanh bảo hiểm”", "Theo Luật " + U+0022 + "Đất đai" + U+0022, "Theo Luật (sửa đổi) Đất đai" (CLR6-C1). Không phần "Mất" nào của §11–§14 nêu dạng này.

**Sửa:** giữa "luật" và từ viết hoa được có **một cặp ngoặc đơn** (rồi khoảng trắng) và **một ngoặc kép mở** `"` hay `“`, mỗi thứ có thể không có. Ngoặc đơn **không** tính là dấu mở ngay trước tên: nếu tính thì "luật (F12)" (mã dữ kiện prompt yêu cầu) bị chặn nhầm; bản thử đó làm đỏ ca "luật (F12)" của C86. Các chữ miễn trước "luật" (pháp, kỷ, kỉ, quy, qui, giới, định) và sau nó ("KH", "RE", "sư") giữ nguyên, kể cả khi có ngoặc: "Giữ kỷ luật “Thép” của KH", "Luật “Sư”" đạt. Mục §8.4 đã chép vào bảng; so với trước: thêm cặp ngoặc đơn, ngoặc kép mở, hai ví dụ khớp và ví dụ không khớp "luật (F12)".

- Code: `LAW_NAME` của `blocklists.ts`, phần sau "luật": `\s*(\([^()]*\)\s*)?["“]?(?!(kh|re|sư)\b)\p{Lu}` (mọi kiểu chữ ở phần miễn, như trước). `detail` trích từ "luật" tới chữ hoa đầu tên: `có "Luật “K"`, `có "Luật (sửa đổi) Đ"`.
- Kết quả đo: 3 / 3 câu của C85 bị V6. "Theo Luật (sửa đổi) “Đất đai”", "Theo Luật (sửa đổi năm 2019) Đất đai" và "Theo Luật（sửa đổi）Đất đai" (ngoặc toàn độ rộng, qua NFKC) cũng bị chặn. C78, C83, C86 đạt. Kho chữ thật: 0 chuỗi đổi. Docs: 18 dòng đổi: 4 dòng trích chính các câu DR6-180, 1 dòng bị chặn cả trước lẫn sau (chỉ đổi chỗ khớp đầu), 13 dòng có "luật" nghĩa "quy tắc" rồi tên quy tắc trong ngoặc kép (tác dụng phụ dưới).
- **Tác dụng phụ:** "luật" nghĩa "quy tắc" rồi tên viết hoa trong ngoặc kép nay bị V6: "KH giữ luật “Không vay nợ” khi chi tiêu". Đây là cách viết của 13 dòng docs nói trên (vd. luật "Ghi kết quả"). Cùng lớp với "KH giữ luật Không vay nợ khi chi tiêu", câu đã bị V6 từ trước; kho eval thật không có câu nào như vậy. "luật (F12)" rồi chữ hoa cũng bị chặn: "KH tìm hiểu luật (F12) Thừa kế" (chữ hoa giữa câu, hiếm). "KH cần tìm hiểu luật (F12). Đề xuất hỏi thêm" vẫn đạt.
- **Mất:** tên luật trong ngoặc khác, hay nằm ngay trong ngoặc đơn, vẫn lọt: "Theo Luật ‘Đất đai’", "Theo Luật 'Đất đai'", "Theo Luật [Đất đai]", "Theo Luật «Đất đai»", "Theo Luật (Đất đai)". Cũng lọt: ngoặc kép đóng dùng làm ngoặc mở ("Theo Luật ”Đất đai”"), khoảng trắng sau ngoặc kép ("Theo Luật “ Đất đai”"), hai cặp ngoặc đơn ("Theo Luật (sửa đổi) (2024) Đất đai").

### 15.4 Ca kiểm mới (thêm vào §8.5)

Đã chép vào bảng §8.5 (C84–C86). Mỗi nhánh mới của hai regex có ít nhất một ca giữ (theo hướng CLR6-C8): bỏ từng ký tự mới của lớp V3, bỏ cặp ngoặc đơn, khoảng trắng sau nó hay từng ngoặc kép của V6 thì ít nhất một ca đỏ; cho ngoặc đơn làm dấu mở trước tên thì C86 đỏ; đặt phần miễn "KH", "RE", "sư" trước ngoặc kép thì "Luật “Sư”" của C86 bị chặn. Test đọc bảng §8 (`blocklists.test.ts`) đọc chữ mới của hai mục.

### 15.5 Không làm trong đợt này

- Các dạng ở phần "Mất" của §15.2, §15.3.
- "sẵn sàng / tiềm năng mua" rồi chữ khác, kể cả sau "–", "-", "…", vẫn lọt như §10.10.
- Ca riêng cho các nhánh regex cũ của §8 (CLR6-C8, DR6-205): [sau v1.0] theo K48.

### 15.6 Owner duyệt

Owner duyệt ở thân PR của T-392 (câu trích và ngày ở đó); PR không merge khi chưa có câu duyệt. Các mục duyệt:

- Version `analysis@6`, `discovery@6`; `extraction@1`, `web@1` giữ (§15.1)
- V3: lớp dấu câu sau "sẵn sàng / tiềm năng mua" thêm `(`, `[`, `"`, `“`, `”`; chữ mới của mục và ghi chú §8.1; tác dụng phụ và phần "Mất" (§15.2)
- V6 "luật <Tên>": một cặp ngoặc đơn và một ngoặc kép mở trước tên; chữ mới của mục §8.4; tác dụng phụ và phần "Mất" (§15.3)
- Ca kiểm C84–C86 (§15.4)

## 16. Đợt A6: "RE" thành "RM" (T-445 #1310) — Owner duyệt G5 15/11/2026

**Trạng thái:** đề xuất trong PR code của T-445: một PR gồm code và chữ G5, như §15. **Owner duyệt G5 15/11/2026 (PR #1315)**; câu duyệt ở comment "Quyết định Owner (15/11/2026)" của PR. Các thay đổi đã chép vào §1 (ký hiệu), §2–§4 (chữ prompt, version), §6a (ví dụ version), §8.4, §8.5; mục này giữ lý do và số đo.

**Nền:** spec `phase-6-phan-hoi-dung-thu.md` §3 (phần A, Owner duyệt 10/11/2026): "RE" thành "RM" ở mọi nơi, kể cả prompt AI (§3.2 dòng "AI (G5)"). Owner 15/11/2026 (`docs/PROJECT-STATE.md`; ADR-0018 phụ lục 15/11/2026): A6 chỉ làm prompt tiếng Việt, AI tiếng Anh là A8; prompt viết "tỷ lệ chốt". Đợt này gộp ba ghi chú review mang nhãn A6: DR6-199 (V7, §16.4) và hai ghi chú của review PR #1149 về §15.2, §15.3 (§16.3).

**Đã thử trước khi đề xuất** (script tạm so kết quả V3, V6 của từng chuỗi ở `main` `40aab60` và ở nhánh T-445; kho chữ như §15):

- **1 722** test của `packages/ai` (1 708 test cũ, gồm C1–C86 và test đọc bảng §8, cộng 14 ca mới): xanh.
- **1 640** chuỗi `"text"` của ba lần eval (`docs/metrics/ai-eval-2026-10-10.md`, `-10-11.md`, `-11-09.md`): 0 chuỗi đổi kết quả.
- **2 330** chuỗi của `vi.ts`, **770** chuỗi của seed (`seed.ts`, `seed-data.ts`) và câu Mock (`schema.ts`, `mock-extraction.ts`): 0 chuỗi đổi kết quả.
- **76 796** dòng khác nhau của `docs/**/*.md` (đo trước khi viết mục này): 4 dòng đổi kết quả (§16.3).

### 16.1 Version

| Prompt | Đổi | Version mới |
|---|---|---|
| analysis | chữ prompt: "RE" thành "RM" (10 chỗ), "tỉ lệ chốt" thành "tỷ lệ chốt" (quy tắc 6), §16.2; danh sách chặn: mục "luật <Tên>" của §8.4, §16.3 | `analysis@7` |
| discovery | như analysis ("RE" 9 chỗ; "tỷ lệ chốt" ở quy tắc 7) | `discovery@7` |
| extraction | chữ prompt: "RE" thành "RM" (3 chỗ); V7 (§16.4) | `extraction@2` |
| tin nhắn ChatGPT web | chữ bọc không đổi (không có "RE") | giữ `web@1` → lưu `analysis@7+web@1` |

- Đổi chữ prompt hay danh sách chặn = tăng version (đầu file). `maxTokens` không đổi.
- **Dữ liệu cũ không đổi:** phân tích đã lưu với `@6` vẫn hiện như đã ghi (`db` chỉ kiểm dạng `<mode>@<n>`); JSON đầu vào / đầu ra đã lưu là lịch sử, không sửa (spec Phase 6 phản hồi §3.4), nên output cũ có chữ "RE" vẫn hiện "RE". Seed lấy version từ `PROMPT_VERSIONS`; mốc hash seed không đổi (T-288).
- **Eval AI thật** trên prompt mới là A7 (#1311, NT-EV-01), không chạy ở đây. A8 (AI tiếng Anh) không đổi chữ prompt tiếng Việt, nên eval của A7 là eval cuối của prompt tiếng Việt.
- **Chỉ prompt tiếng Việt** (Owner 15/11/2026): giữ câu "tại Việt Nam", không báo tiền tệ cho AI; giao diện tiếng Việt chỉ đi với VND (ADR-0018 §1).
- Ảnh hướng dẫn có chip version (`docs/user-guide/img/06-ai-phan-tich.png`): chụp lại ở HD1 (spec Phase 6 phản hồi §8.1).
- File ghi version hiện hành đổi theo (Issue #1310): `docs/golden/ai-eval.md`, `docs/README.md`, `docs/user-guide/06-ai.md`, `docs/user-guide/11-thuat-ngu.md`.

### 16.2 Chữ prompt: "RM", "tỷ lệ chốt"

- **"RE" thành "RM"** ở cả ba prompt: câu mở đầu thành "RM (chuyên viên quan hệ khách hàng)", phần giải nghĩa trong ngoặc giữ nguyên; mọi chữ "RE" khác thành "RM". Không đổi chữ nào khác ngoài gạch dưới. Cùng đổi: ký hiệu ở §1, câu dẫn của §3, dòng `note` của §4.1.
- **"tỉ lệ chốt" thành "tỷ lệ chốt"** ở luật cấm số phần trăm (analysis quy tắc 6, discovery quy tắc 7), theo chữ "Tỷ lệ chốt" Owner chọn cho app (13/11/2026; Owner 15/11/2026 cho prompt). Danh sách chặn V3 (§8.1) vẫn có cả "tỉ lệ chốt" và "tỷ lệ chốt".
- Chữ prompt không hiện trên giao diện. Output mới gọi người dùng app là "RM", như giao diện từ A1.
- "RE" trong §9–§15 là chữ của các đợt trước, giữ nguyên; nghĩa là RM (`CONTEXT.md`).

### 16.3 V6 "luật <Tên>": miễn "RM" thay "RE"

**Vì sao đổi:** mục "luật <Tên>" của §8.4 miễn chữ của chính prompt đứng sau "luật" ("luật KH tự đặt", "luật RE đặt": không phải tên luật; DR6-16). Prompt nay viết "RM", nên chữ được miễn là "KH", "RM", "sư" (mọi kiểu chữ); "RE" không còn được miễn. Mục §8.4 đã chép vào bảng; so với trước chỉ đổi "RE" thành "RM".

- Code: `LAW_NAME` của `blocklists.ts`, phần miễn sau "luật": `(?!(kh|rm|sư)\b)` (mọi kiểu chữ, như trước).
- Kết quả đo: C87 đạt ("Theo luật RM đặt cho buổi gặp", "Hỏi KH về Luật “RM” của buổi gặp"; cả hai bị V6 ở `main`), C88 bị V6 (`có "luật R"`; đạt ở `main`). "Theo luật Rm đặt…" đạt; "Theo Luật RMS Titanic" vẫn bị V6 (chỉ miễn nguyên từ "RM"). Kho chữ thật: 0 chuỗi đổi. Docs: 4 dòng đổi từ đạt sang V6, đều là dòng của báo cáo review nhắc cụm "luật RE".
- **Tác dụng phụ:** output còn viết "RE" ngay sau "luật" ("Theo luật RE đặt cho buổi gặp") nay bị V6, đổi lại là một lần thử lại. Prompt mới không còn chữ "RE"; 1 640 chuỗi eval thật không có câu nào như vậy.
- **Mất:** tên luật là đúng từ "RM" thì đạt ("Theo Luật RM"); không có luật nào tên như vậy.

**Ghi thêm cho §15.2, §15.3** (hai ghi chú review PR #1149; cả ba dạng dưới có từ trước đợt này, đợt này không đổi kết quả của chúng):

- **Tác dụng phụ của §15.3, dạng " - ":** "KH tìm hiểu luật (F12) - Cần chuyên gia pháp lý xác nhận" bị V6 (`có "luật (F12) - C"`). Bước 0 của §7 đọc `-` (và `_`) là dấu cách, nên sau cặp ngoặc đơn là chữ hoa. §15.3 gọi "luật (F12)" rồi chữ hoa là "chữ hoa giữa câu, hiếm"; nhưng " - " rồi chữ hoa là chỗ mở ý tự nhiên, và câu theo sau đúng là câu prompt bảo viết (analysis quy tắc 9, discovery quy tắc 10). Viết "–" hay "." thay " - " thì đạt. Đây là chặn thừa (một lần thử lại; REJECTED nếu lặp), không phải lọt; 1 640 chuỗi eval thật không có câu nào như vậy.
- **Mất của §15.2, ngoặc vuông đóng:** "KH [sẵn sàng mua] nhà" đạt, trong khi "KH (sẵn sàng mua) nhà" và "KH nói “sẵn sàng mua”" bị V3: lớp dấu câu sau cụm có `)`, `”` nhưng không có `]`.
- **Mất của §15.2, §15.3, dấu nhấn Markdown `*`:** "KH sẵn sàng mua \*\*(F12)\*\*", "Theo Luật \*\*Đất đai\*\*" đạt. Dấu nhấn viết bằng `_` thì không lọt, vì bước 0 đọc `_` là dấu cách: "KH sẵn sàng mua \_\_(F12)\_\_" bị V3, "Theo Luật \_\_Đất đai\_\_" bị V6.
- **Không đổi regex ở đợt này.** Đổi bộ lọc của đợt chỉ là "RE" thành "RM". Lớp Unicode cho ngoặc (`\p{Ps}`, `\p{Pe}`, `\p{Pi}`, `\p{Pf}`) thay cho danh sách từng ký tự sẽ đóng phần lớn "Mất" về ngoặc, nhưng mỗi ngoặc thêm vào cũng thêm chặn thừa như tác dụng phụ của §15.2, nên cần đo lại trên kho chữ và có ca kiểm riêng cho từng nhánh. Các dạng trên nằm ngoài dạng mà regex đã duyệt định nghĩa và kho eval thật không có dạng nào; để một đợt G5 sau, khi có output thật lọt.

### 16.4 V7: trích dẫn đọc như app lưu chữ (DR6-199)

**Lỗi hiện tại:** V7 so `quote` với ghi chú sau `collapseSpaces` của `domain` (NFC, gộp `\s` của JavaScript): không bỏ ký tự vô hình và không coi U+0085 là khoảng trắng. App thì lưu ghi chú qua `normalizeNote` (K20, K25): ký tự vô hình bị bỏ, U+0085 là chỗ xuống dòng. Một trích dẫn đúng chữ nhưng có U+200B trong hay cạnh một chữ, hoặc U+0085 thay dấu cách, bị bỏ dù app đọc nó thành đúng câu của ghi chú (WBR6-A2). Chiều an toàn: mất một đề xuất đúng, không lọt đề xuất sai.

**Sửa:** V7 đọc cả ghi chú lẫn trích dẫn bằng `normalizeText` của `domain`, như app lưu chữ: bỏ ký tự vô hình theo tập K20, gộp mọi khoảng trắng Unicode (kể cả xuống dòng và U+0085) thành một dấu cách, NFC, cắt hai đầu. Luật giữ nguyên: trích dẫn phải là chuỗi con của ghi chú. Dòng V7 của spec `phase-5-ai.md` §6.4 đổi chữ theo.

- Code: `filterExtraction` của `validator.ts`.
- Kết quả đo, với ghi chú "… Chị sinh năm 1984. …":

  | Trích dẫn | Trước | Nay |
  |---|---|---|
  | "Chị si" + U+200B + "nh năm 1984" (trong một chữ) | bỏ | giữ |
  | "Chị sinh" + U+200B + " năm 1984" (cạnh dấu cách) | bỏ | giữ |
  | "Chị sinh" + U+0085 + "năm 1984" | bỏ | giữ |
  | "năm 1984" + U+0085 · "năm 1984 " + U+200B (khoảng trắng thừa ở cuối, ghi chú có "1984.") | bỏ · bỏ | giữ · giữ |
  | "Chị sinh" + U+200B + "năm 1984" (thay dấu cách) | bỏ | bỏ |
  | "Chị sinh" + U+FEFF + "năm 1984" (thay dấu cách) | giữ | bỏ |
  | NBSP thay dấu cách · viết NFD · "Chị sinh năm 1985" | giữ · giữ · bỏ | như trước |

  Ghi chú gõ có U+200B / U+0085 cũng được đọc như vậy (ghi chú gửi đi là chữ RM gõ, spec §6.1).
- **Tác dụng phụ:** U+FEFF đứng thay dấu cách trước được giữ (`\s` của JavaScript tính U+FEFF là khoảng trắng), nay bị bỏ như U+200B: ký tự vô hình không tạo dấu cách, hai chữ dính nhau ("sinhnăm"), đúng như app lưu một ghi chú gõ như vậy. Chiều an toàn (mất một đề xuất của output suy biến).
- **Nới:** khoảng trắng ở hai đầu trích dẫn không còn phải có trong ghi chú. Trong app, phần nới thật chỉ là khoảng trắng mà V1 không cắt: U+0085, hay dấu cách kèm ký tự vô hình (dòng thứ tư của bảng). Dấu cách thường ở hai đầu ("năm 1984 ") không thuộc phần nới: V1 cắt hai đầu mọi chuỗi trước V7 (spec `phase-5-ai.md` §6.2), nên trích dẫn đó trước đợt này đã được giữ; chỉ khi gọi thẳng `filterExtraction`, không qua V1, mới thấy nó đổi từ bỏ sang giữ. Phần chữ thấy được vẫn phải có nguyên trong ghi chú.
- Báo cáo eval không lưu `quote`, nên không đo được trên output thật; mọi test V7 cũ vẫn xanh. A7 chạy lại eval.

### 16.5 Ca kiểm mới (thêm vào §8.5)

Đã chép vào bảng §8.5 (C87–C88): bỏ "RM" khỏi phần miễn thì C87 đỏ, để lại "RE" thì C88 đỏ. Ca V7 của §16.4 ở `validator-extraction.test.ts` (V7 không thuộc bảng §8.5). Test đọc bảng §8 (`blocklists.test.ts`) đọc chữ mới của mục §8.4; `prompts.test.ts` so chữ §2–§4 và ba version.

### 16.6 Không làm trong đợt này

- AI trả lời tiếng Anh: A8 (thiết kế G5 riêng).
- Các dạng "Mất" và tác dụng phụ ghi thêm ở §16.3 (lớp Unicode cho ngoặc, dạng " - ").
- Eval AI thật: A7.
- Phần chấm của script eval (`fold` của `tools/eval-ai-core.mjs`) vẫn gộp chữ bằng `collapseSpaces`, và chú thích của `collapseSpaces` (`packages/domain/src/text.ts`) còn ghi V7 dùng nó: ngoài file được phép của Issue #1310, ghi vào sổ ghi chú review.

### 16.7 Owner duyệt

**Owner duyệt G5 15/11/2026 (PR #1315).** Owner trả lời nguyên văn "Duyệt (Recommended)" cho câu hỏi G5 của phiên điều phối `auto-issues`, ở head `fd35889`; câu hỏi và câu trả lời ở comment "Quyết định Owner (15/11/2026)" của PR. Các mục duyệt:

- [x] Version `analysis@7`, `discovery@7`, `extraction@2`; `web@1` giữ (§16.1)
- [x] Chữ prompt: "RE" thành "RM" ở ba prompt; "tỷ lệ chốt" ở analysis, discovery (§16.2)
- [x] V6 "luật <Tên>": miễn "RM" thay "RE"; tác dụng phụ và phần "Mất", gồm phần ghi thêm cho §15.2, §15.3 (§16.3)
- [x] V7: trích dẫn và ghi chú đọc như app lưu chữ; tác dụng phụ (U+FEFF thay dấu cách nay bị bỏ) và phần nới (khoảng trắng hai đầu trích dẫn) (§16.4)
- [x] Ca kiểm C87–C88 (§16.5)

## 17. Prompt tiếng Anh (A8) — chữ ở tài liệu riêng

Từ T-672 (#2054), lần gọi tiếng Anh dùng bốn prompt riêng, Owner duyệt G5 13/12/2026: `analysis-en@1`, `discovery-en@1`, `extraction-en@1`, `web-en@1`, cùng message thử lại tiếng Anh. Chữ, đầu vào và nhãn của chúng chỉ có ở `phase-6-ai-tieng-anh.md` (§2, §7), không chép sang đây; đổi một chữ thì sửa file đó, tăng version tiếng Anh và qua G5.

- File này giữ chữ của lần gọi tiếng Việt: §2–§5, §6a và bốn version `analysis@7`, `discovery@7`, `extraction@2`, `web@1` không đổi. Version hai ngôn ngữ đếm riêng.
- Dùng chung cho cả hai ngôn ngữ: cách dựng messages, trần ký tự và `maxTokens` (§1), Kiểm tra kết nối (§6).
- Code: `packages/ai/src/prompts/<mode>.ts` (`…PromptEn`, cạnh bản tiếng Việt), `RETRY_TEMPLATES` (`prompts/retry.ts`), `WEB_WRAPPERS` (`web.ts`); `prompts.test.ts` so từng chữ với file tiếng Anh.
