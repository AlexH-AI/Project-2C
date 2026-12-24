# §5. Hỏi Owner (`agy-issues`)

Đọc trước lần hỏi Owner đầu tiên của đợt (trừ câu hàng đợi ở §1), và sau khi context bị nén. "§1"–"§7" là mục của `SKILL.md`; "§0.1" ở [chay-agy.md](chay-agy.md).

**Khi nào hỏi:**
- `pipeline-next` ra một bước `ask-…`: dòng `làm` nêu câu phải trích và phương án;
- xác nhận hàng đợi ở lượt đầu (§1); duyệt đề xuất gom sổ (§6);
- một trong các bước kiểm rào (§0.1) không đạt, hoặc PR tới bước merge chạm rào (§4);
- conversation con báo `CẦN OWNER` hoặc `KHÔNG ĐỒNG Ý`, hoặc `agy -p` lỗi ngoài hạn mức;
- **GPT lỗi / mã `4` bất thường** (bước `ask-second`: `neon --once` mã `1`, mã `4` cho mọi lần chạy Neon trên PR `(agy-issues)` dù `running`/`quota`/`done`/`failed`, hoặc `start --reviewer gpt` từ chối ngoài `busy`): trích dòng trạng thái và đường dẫn log ở đúng gốc (`<NEON_REVIEW_ROOT>\own\` cho mã `4` / lần chạy `Neon`, `<GPT_REVIEW_ROOT>\own\` cho lần chạy `GPT`). Phương án: với lỗi `GPT`, `(Recommended) Chạy lại GPT cho head <sha7>` / `Dừng pipeline`; với mã `4` bất thường (`Neon`), `(Recommended) Dừng lần chạy Neon và chạy GPT cho head <sha7>` / `Dừng pipeline`. Riêng lý do `GitHub lệch` hay `soát log`, ở lần chạy nào cũng vậy (có thể người review thứ hai đã ghi lên GitHub dưới tài khoản Owner, hay đọc ngoài thư mục chạy): `(Recommended) Dừng pipeline` đứng đầu, câu hỏi nói rõ điều đó. Nếu Owner đồng ý chạy GPT, đăng comment có dòng đầu đúng là ``Quyết định Owner (<dd/mm/yyyy>): Chạy lại GPT cho head `<sha7>` `` (như `auto-issues` §5) để `pipeline-next` nhận diện theo giờ ở đúng gốc và ra `rerun-second`: chạy khối `stop <N>` + `start <N> --reviewer gpt` + `Wait-Process` ([chay-gpt.md](chay-gpt.md)). `start` báo `busy`: không hỏi lại Owner, gọi lại với `--second busy`, chờ `sleep --timeout 5`;
- conversation con dừng hai lần không có dòng `AUTO-CHILD`, hoặc kết quả báo mà GitHub vẫn không thấy sau khi nhắc;
- `merge-pr` từ chối vì lý do ngoài §4, hoặc `auto-wait` ra mã 3 không rõ cách xử lý;
- chờ cùng một việc tới 60 phút mà không đổi (không tính thời gian chờ hạn mức, và lúc lần chạy GPT của `H` đang chạy, §2 "Chờ lâu 60 phút").

**Cách hỏi:**
1. Gọi `ask_question` với câu hỏi tự đủ nghĩa (Issue / PR, câu hỏi nguyên văn của conversation con, link comment), 2–4 phương án (phương án đề xuất đứng đầu gắn tiền tố `(Recommended)`), luôn có phương án `Dừng pipeline`. *(Antigravity không có tool `PushNotification` riêng; bật System Notifications trong Settings của Antigravity để nhận báo khi phiên chờ trả lời.)*
2. Khi Owner trả lời:
   - đăng comment `Quyết định Owner (<dd/mm/yyyy>): …` lên PR (chưa có PR thì lên Issue; duyệt đề xuất gom sổ thì lên PR merge cuối của đợt), trích nguyên văn câu trả lời;
   - nếu là câu trả lời cho conversation con: kiểm rào (§0.1), gửi về đúng `conversationId` bằng `--conversation` mở đầu `[agy-issues] <thẻ> Quyết định Owner: …`. Từ đó gọi `pipeline-next` với `--answered <vai>` (§2);
   - nếu Owner bác mục chặn của `REVIEW: CHANGES` và head chưa đổi: tin gửi `coding-agy` yêu cầu sửa mục chặn còn lại rồi push; không còn file nào phải đổi thì đăng `XIN XEM LẠI: head \`<sha7>\` (agy-issues).` (bằng `--body-file`, lý do: link comment quyết định) và kết thúc `AUTO-CHILD: [PR #<N>] XIN XEM LẠI @<sha7>`.
3. Owner chọn dừng: `manage_task` (`kill`) mọi lệnh chờ nền đang chạy, rồi in `AUTO: DỪNG — Owner dừng ở <bước>` (§7).

**Lần chạy dở ở kiểm đầu** (§1): mỗi file mà kiểm đầu thấy là một lần chạy chưa do tiến trình nền của nó kết thúc. File của lần chạy đã dời, dạng `pr-<P>-<sha7>-<k>.json`, không tính (T-557). **Ngoại lệ chạy tiếp:** file trong `own\` của gốc GPT khớp đúng head hiện tại của PR `(agy-issues)` đang dở ở checkout chính và `node tools/neon-review.mjs status <P>` ra mã `2` thì giữ nguyên (đó là lần chạy GPT của head đang dở). Trường hợp khác (PR khác hoặc lần chạy Neon) thì hỏi Owner trước khi chạy để không đụng `auto-issues`.
