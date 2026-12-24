# §5. Hỏi Owner (`auto-issues`)

Đọc trước lần hỏi Owner đầu tiên của đợt (hay sau khi context bị nén), và khi Owner làm tay một PR của pipeline. "§1"–"§7" là mục của `SKILL.md`.

**Khi nào hỏi:**
- `pipeline-next` ra một bước `ask-…`: dòng `làm` nêu câu phải trích và phương án. Gồm phiên con báo `CẦN OWNER` hoặc `KHÔNG ĐỒNG Ý`;
- PR tới bước merge mà chạm file trong rào "không tự sửa" (§4);
- `merge-pr` từ chối vì lý do ngoài §4; lệnh chờ ra mã 3 mà không rõ cách xử lý;
- `/clear` bị từ chối (§2, "Chọn và `/clear` phiên con");
- phiên con dừng hai lần không có dòng `AUTO-CHILD`; kết quả phiên con báo mà GitHub vẫn không thấy sau khi đã nhắc;
- chờ cho cùng một việc tới 60 phút mà không có gì đổi (§2, "Chờ");
- xác nhận hàng đợi ở lượt đầu; duyệt đề xuất gom sổ (§6);
- người review thứ hai lỗi (ở dưới); còn lần chạy dở của người review thứ hai ở kiểm đầu (§1).

**Người review thứ hai lỗi** (bước `ask-second`; M17, M20: lỗi không tự hết thì dừng, hỏi Owner): `neon --once` mã 1 cho head `H` của PR code, hay `start` từ chối vì lý do khác `busy`, hay `start --reviewer gpt` của bước `switch-gpt` từ chối (kể cả `busy`).

1. Câu hỏi trích nguyên văn dòng của `node tools/neon-review.mjs status <N>` (như `NEON #<N> @<sha7>: failed: GitHub lệch: …`, `GPT #<N> @<sha7>: failed: soát log: …`, `failed: tự khai thiếu hay sai: …`, `failed: agy exit 1: …`) hay dòng của `start`, và nêu thư mục của lần chạy ở gốc của người review đó: `C:\workspace\neon-review\pr-<N>-<sha7>\` hay `C:\workspace\gpt-review\pr-<N>-<sha7>\` (báo cáo, probe ở `out\`), log ở `own\pr-<N>-<sha7>.worker\` của cùng gốc.
2. Phương án: "Chạy lại <tên> cho head này" / "Dừng pipeline", với `<tên>` là người review của lần chạy lỗi (đầu dòng `status`: `NEON` là Neon, `GPT` là GPT). Hai trường hợp `<tên>` là GPT dù dòng nêu Neon: `start --reviewer gpt` của bước `switch-gpt` từ chối, và dòng `NEON #<N> @<sha7>: stopped` của head hiện tại (lần chạy Neon đã dừng để chuyển mà GPT chưa chạy được; pipeline chỉ dừng lần chạy Neon của head hiện tại để chuyển). Lý do là `GitHub lệch` hay `soát log` (có thể người review thứ hai đã ghi lên GitHub dưới tài khoản Owner, hay đọc ngoài thư mục chạy): "Dừng pipeline" là phương án đề xuất, câu hỏi nói rõ điều đó; lý do khác: "Chạy lại" là đề xuất.
3. Owner chọn chạy lại:
   - Đăng comment quyết định như "Cách hỏi". Dòng đầu đúng là ``Quyết định Owner (<dd/mm/yyyy>): Chạy lại <tên> cho head `<sha7>` ``, `<tên>` là `Neon` hay `GPT` như phương án, rồi câu trả lời nguyên văn. Bước kiểm sau chạy bỏ qua comment `Quyết định Owner (…)`.
   - Làm tiếp nhịp: `pipeline-next` đọc comment đó và ra `rerun-second`, dòng `chạy` là `stop <N>` rồi `start` với người review của comment, lệnh chờ `neon <N> --timeout 15`. `stop` đứng trước vì lần chạy mà tiến trình nền đã chết vẫn ghi `running` trong file trạng thái, và `agy` hay `codex` của nó có thể còn chạy: không dừng thì `start` báo `busy` vì chính nó.
   - Lần chạy lỗi của cùng head, cùng gốc, được dời sang `pr-<N>-<sha7>-<k>`, giữ để xem.
   - `start` báo `busy` vì PR khác: không hỏi lại. Gọi lại `pipeline-next` với `--second busy`, lệnh ra lệnh chờ `sleep --timeout 5`; mỗi nhịp sau, lệnh ra `rerun-second` để `stop` + `start` lại (Owner quyết 05/12/2026, G1 của T-557).
   - Quyết định chỉ áp cho lần lỗi nó trả lời. Khi `start` chạy được, lần chạy mới bắt đầu sau comment, nên nó lỗi thì hỏi lại. `start` từ chối vì lý do khác (`--second refused`) thì hỏi lại với dòng mới.

Mã của `neon-review` khác mã của `auto-wait neon`: `status` ra 0 xong, 1 lỗi / head đã đổi / đã dừng, 2 đang chạy hay chờ hạn mức, 3 đọc lỗi, 4 chưa có lần chạy; `start` ra 0 đã chạy, 3 bận hay từ chối. `auto-wait neon` ra 0 xong, 1 lỗi, 2 đang chạy hay chờ hạn mức (với `--once`), 3 chưa có lần chạy hay đọc lỗi, 4 chuyển GPT. `pipeline-next` đọc `auto-wait neon`.

**Lần chạy dở ở kiểm đầu** (§1): mỗi file mà lệnh `grep` ra là một lần chạy chưa do tiến trình nền của nó kết thúc, `pr-<P>-<sha7>.json`. File của lần chạy đã dời (`pr-<P>-<sha7>-<k>.json`) không tính, dù có thể còn ghi `running`: `start` chỉ dời một lần chạy khi nó không còn chạy, và `stop` không gỡ được file đó. Lần chạy của đúng head hiện tại của PR mà pipeline làm tiếp (kiểm đầu ở nhánh của PR đó) và `node tools/neon-review.mjs status <P>` ra mã 2 thì giữ: đó là lần chạy của head đang dở. Còn lại hỏi Owner: "Dừng các lần chạy đó (`node tools/neon-review.mjs stop <P>`) rồi chạy tiếp" / "Dừng pipeline". Không hỏi được thì `AUTO: DỪNG — còn lần chạy dở của người review thứ hai: <file>`.

**PR của pipeline làm tay** (Owner quyết 05/12/2026, G1 của T-557 #1671: "Chờ báo cáo rồi đăng"; M20 "Phạm vi" gồm cả các PR này). Pipeline dừng giữa một PR code mà Owner không gõ lại `/goal` (như #1630 ngày 30/11): Owner làm tiếp PR đó ở phiên thường, khi pipeline không chạy. `merge-pr` vẫn chặn PR có dòng `Phiên code: … (auto-issues)` tới khi có REVIEW cuối (M17, M20), không nới.

1. Người review thứ hai cho head `H` của PR, trong `C:/workspace/Project-2C-auto` đã về `origin/main` (như §4), ở máy đã dựng Neon và Codex (§1). Người review của mỗi head mới là Neon, trừ khi Owner chọn GPT; Neon hết hạn mức lâu thì mã 4 của `auto-wait` ở gạch mã 2 dưới chuyển sang GPT. Không suy người review của head mới từ `status <N>`: lệnh chỉ đọc lần chạy của head hiện tại, nên head mới của PR đã chuyển GPT ở head trước vẫn ra `NEON #<N> @<sha7>: none`. Xem `node tools/neon-review.mjs status <N>`:
   - mã 4 (`none`, `H` chưa có lần chạy trên máy, kể cả head mới sau mỗi lần push): `stop <N>` (lần chạy của head cũ nếu còn), rồi `start <N>` (Neon), hay `start <N> --reviewer gpt` khi Owner chọn GPT. `start` báo `busy`: chờ lần chạy kia xong, rồi chạy lại;
   - mã 2 (đang chạy hay chờ hạn mức): để nó chạy, trừ khi `node tools/auto-wait.mjs neon <N> --once` ra mã 4 (Neon chờ hạn mức mở lại cách quá 2 phút): khi đó `stop <N> && start <N> --reviewer gpt` trong một lệnh; mã 0 (báo cáo đã đăng): không chạy lại.
2. Trong lúc người review thứ hai của head chạy, không ai ghi lên PR hay Issue (thân, nhãn, comment). Bước kiểm sau chạy coi đó là GitHub lệch, trừ `XIN XEM LẠI` và `Quyết định Owner (…)`.
3. Review ở phiên sạch theo `review-pr` §5, đoạn "PR của pipeline làm tay". Phiên review đăng một REVIEW sau khi báo cáo của người review thứ hai cho head đã có và đã được kiểm. Không cần dòng `Phiên review: … (auto-issues)`.
4. Người review thứ hai lỗi (`node tools/neon-review.mjs status <N>` ra `failed`): Owner chọn chạy lại (bước 1) hay thôi.
5. Merge khi Owner bảo: `node tools/merge-pr.mjs <N> --owner`.

**Cách hỏi:**

1. `PushNotification` một dòng nói việc cần quyết, ví dụ "auto-issues: PR #945 cần anh quyết, spec mâu thuẫn ở §2". Anh đang xem thì app tự bỏ qua.
2. `AskUserQuestion`:
   - câu hỏi tự đủ nghĩa: Issue / PR, câu hỏi của phiên con trích nguyên văn, link comment;
   - 2–4 phương án, phương án đề xuất đứng đầu;
   - luôn có phương án "Dừng pipeline".
3. Khi Owner trả lời:
   - đăng comment `Quyết định Owner (<dd/mm/yyyy>): …` lên PR (chưa có PR thì lên Issue; duyệt đề xuất gom sổ thì lên PR merge cuối của đợt), trích nguyên văn câu trả lời, như các comment trên PR #939;
   - gửi câu trả lời về phiên con bằng `SendMessage`, mở đầu bằng `[auto-issues] <thẻ của việc đang dở> Quyết định Owner: …`. Từ đó gọi `pipeline-next` với `--answered <vai>` (§2);
   - nếu Owner bác một mục chặn của `REVIEW: CHANGES`, và từ lần review đó tới giờ head chưa đổi: tin gửi phiên code thêm yêu cầu sửa các mục chặn còn lại rồi push; không còn file nào phải đổi thì không commit rỗng, mà đăng comment `XIN XEM LẠI` như §3.4, bằng `--body-file` (lý do: link comment quyết định), và trả lời `AUTO-CHILD: [PR #<N>] XIN XEM LẠI @<sha7>`. Lệnh chờ `fix <N> --not <H> --timeout 15`. Head mới hay comment đó đều làm `H` cần review lại, nên `pipeline-next` giao review ở phiên sạch, song song với CI. Không có cả hai thì nhịp sau lại gửi §3.4 trên cùng CHANGES;
   - làm tiếp nhịp.
4. Owner chọn dừng: `TaskStop` lệnh chờ đang chạy, rồi in `AUTO: DỪNG — Owner dừng ở <bước>` (§7).
