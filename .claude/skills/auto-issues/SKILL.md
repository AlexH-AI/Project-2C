---
name: auto-issues
description: Run the Project-2C Issue queue unattended (ADR-0001 appendices M11, M15, M17, M18, M20). An orchestrating session kept going by /goal opens three child sessions (coding-ses in the main checkout, review-ses in the review worktree, docs-ses for the pipeline's docs PRs), gives each Issue to the cleared coding-ses, has the cleared review-ses run review-pr on each new head while CI and a second review run (Neon, or GPT once Neon's quota is out for long), waits for both reviews of the head and has review-ses check the second reviewer's findings into a final REVIEW, sends CHANGES and red CI back to coding-ses (in one message when both) until a final PASS with green CI, merges at any risk, has docs-ses write the review notes PR, then has docs-ses propose Issues from the OPEN notes and stops for the Owner. Use when the Owner's /goal or message names auto-issues.
---

# Pipeline auto-issues (ADR-0001 phụ lục M11, M15, M17, M18, M20)

Một **phiên điều phối** chạy hàng đợi Issue, mỗi lần một Issue, qua **3 phiên con** thật trong sidebar: `coding-ses`, `review-ses`, `docs-ses` (Owner quyết 05/12/2026, M18; trước đó 4 phiên `coding-ses1/2`, `review-1/2`). Phiên điều phối không viết code, không review, không sửa file. Nó giao việc, chờ, đọc trạng thái từ GitHub, merge và hỏi Owner.

Review chạy song song với CI (Owner quyết 25/11/2026, M15): mỗi head mới được giao review ngay, không chờ CI xanh. Phiên con vẫn chạy lần lượt: không bao giờ hai phiên con cùng chạy, nên phiên code không push khi review đang chạy. Chỉ CI chạy song song với phiên con.

Người review thứ hai review song song mỗi head của PR code (Owner quyết 01–02/12/2026, M17; GPT thay Neon khi Neon hết hạn mức lâu, 09/12/2026, M20): phiên điều phối giao người review thứ hai (`tools/neon-review.mjs`) cùng lúc với review của Claude và CI, rồi luôn chờ đủ `REVIEW:` của Claude và báo cáo của người review thứ hai cho cùng head (`REVIEW-NEON:` hay `REVIEW-GPT:`). Báo cáo có phát hiện thì phiên review đã đăng REVIEW đó kiểm từng mục trên code và đăng **REVIEW cuối**. Phiên điều phối chỉ quyết bước tiếp (gửi sửa, chờ CI, merge) trên REVIEW cuối. Người review thứ hai là tiến trình nền, không phải phiên con: nó chạy cả khi một phiên con đang chạy. PR chỉ docs và PR sổ không có người review thứ hai.

**Người review thứ hai: Neon hay GPT** (M20). Mọi luật của M17 giữ nguyên cho cả hai; "Neon" trong bảng bước và brief đọc là người review thứ hai của head, trừ khi câu nêu riêng.
- Mặc định Neon. Owner chọn GPT cho cả đợt bằng câu "Người review thứ hai: GPT." trong `/goal`.
- **Chuyển sang GPT:** lần chạy Neon của head hết hạn mức, giờ mở lại cách hiện tại quá 2 phút (Owner quyết 12/12/2026, comment trên #1759, thay 30 phút của M20). Biên ở trong code: `SWITCH_AFTER_MS` của `tools/auto-wait-core.mjs`; đúng 2 phút thì vẫn chờ Neon. Khi đó `auto-wait neon` ra mã 4, phiên điều phối dừng lần chạy Neon và chạy GPT cho cùng head (hàng "Chuyển GPT" của §2). Phần còn lại của đợt dùng GPT; đợt sau về Neon. Phiên điều phối không tự tính giờ. Nó thấy mã 4 ở nhịp đọc `neon <N> --once` hay khi lệnh chờ `neon <N>` xong; lúc phiên review của `H` đang chạy, lệnh chờ là `review <N>` (mỗi lúc một lệnh chờ), nên việc chuyển tới ở nhịp kế: khi REVIEW đăng hay lệnh đó hết 15 phút.
- GPT hết hạn mức thì chờ, không trần, như Neon ở M17: lần chạy tự chờ rồi tiếp tục cùng cuộc chat.
- **Người review cho head mới** (nhớ qua nén context: không giữ trong hội thoại, suy ra từ máy). Hai luật, luật đầu thắng:
  1. Lần `start` đầu tiên của một đợt (đợt bắt đầu ở §1, lượt Owner gõ `/goal`) dùng Neon, trừ khi `/goal` ghi GPT.
  2. Từ đó về sau trong đợt, ở mọi nhịp, kể cả nhịp chạy tiếp sau khi context bị nén: người review của lần chạy mới nhất trên máy, ở cả hai gốc, theo `startedAt`, không tính lần `--dry-run` (lần thử tay). `neon <N> --once` ra mã 3 thì dòng ra nêu lần chạy đó: ``no Neon run for @<sha7>; newest run on this machine: GPT #<P> @<sha7>, started <giờ>`` (hay `none`). Sau khi chuyển, lần chạy mới nhất là của GPT.

  Riêng lần chạy lại theo quyết định Owner (§5, "Người review thứ hai lỗi"): người review là tên ghi trong comment quyết định.

  Chỗ hở chấp nhận: context bị nén sau §1 mà trước lần `start` đầu của đợt (thường là lúc phiên code mở PR đầu tiên của đợt) thì phiên điều phối không phân biệt được đợt mới, và đi theo luật 2. Lần chạy mới nhất của đợt trước là GPT thì đợt mới có thể dùng GPT tới hết đợt. GPT vẫn là người review hợp lệ (M20), nên không sai luật merge, chỉ tốn hạn mức của gói ChatGPT thay cho Neon.

Pipeline có hai quyền riêng (Owner quyết 01/11/2026):
- merge PR mọi mức risk do pipeline làm ra (`merge-pr --owner`);
- lặp review tới PASS, không trần.

Mọi quy tắc khác của `CLAUDE.md` giữ nguyên: quy trình một task, review phiên sạch bằng `review-pr`, merge qua `tools/merge-pr.mjs`, cổng G1–G7.

**Rào "không tự sửa"** (Owner mở rộng ngày 02/11/2026). Pipeline merge PR mà Owner không xem, nên nó không tự sửa chính nó, cổng merge, cổng review hay luật chung của các cổng đó. Issue hay PR chạm một file dưới đây do Owner làm, review và merge theo cách thường (§1, §4):
- pipeline: `.claude/skills/auto-issues/**`, `tools/auto-wait*`, `tools/neon-review*` (người review thứ hai của mỗi PR, Neon hay GPT, ADR-0001 phụ lục M17, M20; khuôn prompt `tools/neon-review-prompt.txt` cũng thuộc rào), `tools/git-files*` (`gitEnv`, môi trường của mọi lệnh `git` của `neon-review`, gồm bước kiểm `code\` sau chạy);
- cổng merge, tức công cụ phiên điều phối chạy cùng các module chúng import: `tools/merge-pr*`, `tools/pr-status*`, `tools/pr-core*`, `tools/session-core*`, `tools/session-io*`;
- cổng review, tức những gì phiên review chạy hay đọc làm luật: `.claude/skills/review-pr/**`, `docs/process/REVIEW-CHECKLIST.md`, `.claude/rules/*.md` (Claude Code tự nạp khi phiên đọc file khớp `paths:` của chúng; Owner thêm ngày 02/11/2026, T-338), `tools/notes-for*`, `tools/notes-core*`, hook `.claude/hooks/review-pr-hint.mjs` và `tools/review-hint-core*`;
- luật chung mọi phiên nạp: `CLAUDE.md` ở gốc repo, nơi ghi mức review và luật merge (`CLAUDE.md` của package không tính); `.claude/settings.json`, nơi đăng ký hook ở trên.

`.github/workflows/**` cố ý nằm ngoài rào: kết quả CI phụ thuộc cả chuỗi build, nên rào riêng file workflow không bảo đảm gì. Review vẫn xét các diff đó, và `review-pr` nâng PR chạm `.github/workflows/**` lên mức med.

| Phiên | Thư mục | Việc |
|---|---|---|
| điều phối (Owner mở) | `C:\workspace\Project-2C` | giao việc, chờ, merge, hỏi Owner |
| `coding-ses` | `C:\workspace\Project-2C` (checkout chính) | làm Issue, sửa theo CI đỏ / `REVIEW: CHANGES` / `main` đi trước, test, push PR (§3.1, §3.3, §3.4, §3.4b, §3.8) |
| `review-ses` | `C:\workspace\Project-2C-review` | `review-pr` mỗi head, kiểm báo cáo của người review thứ hai (Neon hay GPT) thành REVIEW cuối (§3.2, §3.2b) |
| `docs-ses` | `C:\workspace\Project-2C`, không đổi nhánh, không commit ở đó; mỗi PR docs trong worktree riêng | PR sổ, đề xuất gom sổ, tạo Issue, PR gắn nhãn sổ (§3.5, §3.6, §3.7) |

Mỗi loại việc chỉ có một phiên, nên việc mới luôn `/clear` đúng phiên của loại đó (§2, "Chọn và `/clear` phiên con"). Issue trong hàng đợi, kể cả Issue chỉ sửa docs, là việc của `coding-ses`; `docs-ses` chỉ làm các PR docs và Issue của chính pipeline (§3.5–§3.7). Pipeline không dùng worktree `Project-2C-review-2`.

Phiên điều phối chạy `tools/auto-wait.mjs`, `tools/pr-status.mjs`, `tools/merge-pr.mjs` và `tools/neon-review.mjs` từ worktree riêng `C:\workspace\Project-2C-auto`. Worktree này detached ở `origin/main` và chỉ đọc, như worktree review. Lý do:
- phiên code sửa file ngay trên checkout chính, kể cả `tools/`;
- lúc merge, checkout chính còn ở nhánh của PR. Chạy `merge-pr` từ đó thì cổng merge là bản chưa merge của chính PR.

`merge-pr` vẫn dọn đúng checkout chính, vì nó lấy checkout chính từ `git worktree list`. Bốn công cụ chỉ dùng module có sẵn của Node, nên worktree này không cần `pnpm install` (`neon-review` cài dependency trong thư mục chạy của nó, ngoài repo).

## Owner chạy thế nào

1. Lưu trữ các phiên con cũ: `coding-ses`, `review-ses`, `docs-ses`, và `coding-ses1`, `coding-ses2`, `review-1`, `review-2` của các đợt trước M18 nếu còn. Pipeline tự mở 3 phiên con mới, vì app chỉ cho `/clear` phiên do chính phiên điều phối mở.
2. Mở một phiên mới ở `C:\workspace\Project-2C`, chế độ quyền **auto**; phiên con theo chế độ của phiên này. Checkout chính phải sạch và ở `main`. Trong lúc pipeline chạy, không phiên nào khác làm ở checkout chính hay ở worktree review `Project-2C-review`. Chỉ chạy ở máy đã dựng cả Neon theo `docs/setup/neon-review.md` (M17) lẫn Codex theo `docs/setup/gpt-review.md` (M20 "Máy"; Home PC), không chạy ở máy chưa dựng.
3. Gõ đúng một dòng:

   ```text
   /goal Dùng skill auto-issues chạy hàng đợi Issue. Điều kiện xong: ở cuối một lượt, Claude tự in dòng "AUTO: XONG" ngay sau bảng tóm tắt các PR đã merge trong đợt, hoặc dòng "AUTO: DỪNG — " kèm lý do cụ thể. Chữ mẫu trong file skill không tính.
   ```

   Muốn chọn Issue thì thêm "Hàng đợi: #932 #933." vào câu. Muốn GPT làm người review thứ hai từ đầu đợt (M20) thì thêm "Người review thứ hai: GPT." vào câu.
4. Theo dõi bằng cách mở phiên con trong sidebar. Pipeline hỏi anh bằng thông báo đẩy và câu hỏi trong phiên điều phối. Đừng ghim phiên con, và đừng để nó mở trên màn hình lúc nó sắp nhận việc mới: app không cho `/clear` phiên đang mở, và mỗi loại việc chỉ có một phiên nên pipeline dừng hỏi anh.
5. Chạy tiếp sau khi dừng, hoặc khi `/goal` dừng sớm vì đọc nhầm dòng mốc: gõ lại `/goal …` **trong cùng phiên điều phối**. Pipeline dừng giữa một PR thì checkout chính còn ở nhánh của PR đó: để nguyên, kiểm đầu nhận nhánh này (§1). Không chạy tiếp mà làm tay PR đó: §5, "PR của pipeline làm tay".

## 1. Lượt đầu

Chỉ lượt Owner gõ `/goal` được mở phiên con. Lượt do lệnh nền, tin báo của phiên con hay nhắc của `/goal` khởi động thì app từ chối mở phiên.

1. **Kiểm đầu.** Điều nào sai thì in `AUTO: DỪNG — <lý do>`.
   - `git -C C:/workspace/Project-2C status --porcelain` rỗng, và nhánh là `main` hoặc nhánh của một PR mà pipeline dừng giữa chừng: `gh pr list --head <nhánh> --state open --json number,body` ra đúng một PR, thân có dòng `Phiên code: … (auto-issues)`. Ở `main` thì `git -C C:/workspace/Project-2C pull --ff-only`. Ở nhánh PR thì chỉ `git -C C:/workspace/Project-2C fetch origin`: phiên code về nhánh của PR khi nhận việc (§3.3, §3.4, §3.4b, §3.8), và §3.1 về `main` khi làm Issue mới.
   - `C:/workspace/Project-2C-review`: `status --porcelain` rỗng.
   - `C:/workspace/Project-2C-auto`: chưa có thì `git -C C:/workspace/Project-2C worktree add --detach ../Project-2C-auto origin/main`, có rồi thì `git -C C:/workspace/Project-2C-auto checkout --detach origin/main`.
   - `gh auth status` thành công.
   - Máy đã dựng Neon và Codex (M17, M20 "Máy": pipeline chỉ chạy ở máy đã dựng cả hai): `command -v agy` và `command -v codex` đều ra một đường dẫn (chỉ tìm, không chạy `agy` hay `codex`, kể cả `--version`: pipeline không gọi hai lệnh đó trực tiếp; bản của `codex` do `start --reviewer gpt` kiểm), và trong `C:/workspace/Project-2C-auto`, `node tools/neon-review.mjs status <P>` ra mã 0, 1, 2 hay 4, với `<P>` là PR mới nhất đã merge (`gh pr list --state merged --limit 1 --json number`). Mã 3 là đọc lỗi, mã 64 là lệnh sai.
   - Không còn lần chạy dở của người review thứ hai từ đợt trước, ở cả hai gốc: `grep -lE '"status": "(starting|running|quota)"' C:/workspace/neon-review/own/pr-*.json C:/workspace/gpt-review/own/pr-*.json | grep -E '[/\\]pr-[0-9]+-[0-9a-f]{7}\.json$'` (gốc khác khi máy đặt `NEON_REVIEW_ROOT`, `GPT_REVIEW_ROOT`) không ra file nào; thư mục chưa có cũng là sạch. Mỗi file ra là một lần chạy chưa do tiến trình nền của nó kết thúc, `pr-<P>-<sha7>.json`. Lệnh chỉ đếm file tên đó, như `neon-review stop` (T-557). File của lần chạy đã dời (`pr-<P>-<sha7>-<k>.json`) có thể còn ghi `running` sau khi tiến trình nền của nó chết. Nhưng `start` chỉ dời một lần chạy khi nó không còn chạy, và `stop` không gỡ được file đó. Lần chạy của đúng head hiện tại của PR mà pipeline làm tiếp (kiểm đầu ở nhánh của PR đó) và `node tools/neon-review.mjs status <P>` ra mã 2 thì giữ: đó là lần chạy của head đang dở. Còn lại hỏi Owner (§5): "Dừng các lần chạy đó (`node tools/neon-review.mjs stop <P>`) rồi chạy tiếp" / "Dừng pipeline". Không hỏi được thì `AUTO: DỪNG — còn lần chạy dở của người review thứ hai: <file>`.
2. **Hàng đợi.**
   - Lệnh `/goal` có danh sách thì dùng danh sách đó. Không có thì lấy các Issue mở có nhãn `type:task` và `ready-for-agent` của milestone đang mở, xếp theo số. Có nhiều milestone thì hỏi Owner.
   - Một Issue chỉ tới lượt khi mọi Issue trong ô "Bị chặn bởi" của nó đã đóng. Issue bị chặn bởi một Issue khác trong hàng thì lùi xuống sau Issue kế. Issue bị chặn bởi một Issue còn mở nằm ngoài hàng thì bỏ khỏi hàng và báo Owner: pipeline không làm Issue ngoài hàng, nên Issue đó không bao giờ tới lượt.
   - Bỏ khỏi hàng và báo Owner mọi Issue có "File / thư mục được phép sửa" chạm một file trong rào "không tự sửa" (đầu skill), kể cả khi Issue cho sửa cả thư mục chứa file đó. Owner làm Issue đó theo cách thường.
   - Kiểm đầu thấy checkout chính ở nhánh của PR `P`: Issue mà `P` đóng lên đầu hàng, để §2 làm tiếp PR đó trước.
   - Hỏi Owner một câu (§5): "Chạy hàng đợi #a → #b → …?". Phương án: Chạy / Dừng; Owner sửa hàng đợi qua "Other".
3. **Phiên con.**
   - `list_sessions {"linked": true}`. Có đủ 3 phiên `coding-ses`, `review-ses`, `docs-ses` chưa lưu trữ thì dùng lại. Phiên con tên cũ (`coding-ses1`, `coding-ses2`, `review-1`, `review-2`) không dùng.
   - Thiếu phiên nào thì mở bằng `start_session` (nạp bằng ToolSearch nếu chưa có):
     - tham số chung: `initiation: "user_asked"`, `context: "fresh"`; `title` và `name` là tên phiên; `prompt` là brief chờ (§3.0); `background` là đoạn chung (§3.0). Không đặt `model`, `effort`, `permission_mode`, để phiên con theo phiên điều phối;
     - `coding-ses`, `docs-ses`: `use_worktree: false`;
     - `review-ses`: `cwd: "C:\\workspace\\Project-2C-review"`, `use_worktree: false`.
   - App từ chối mở thì in `AUTO: DỪNG — không mở được phiên con <tên>: <lý do>`.
   - `docs-ses` có dòng `AUTO-CHILD` cuối mang thẻ `[Sổ]` là kết quả của đợt trước: `/clear` phiên đó ngay, để §6 của đợt này không đọc nhầm (bị từ chối thì làm như §2).
4. Làm nhịp đầu (§2) ngay trong lượt này. Từ đây tới lần `start` đầu tiên của đợt, người review cho head mới là Neon, hay GPT khi `/goal` ghi vậy (luật 1 của "Người review thứ hai", đầu skill).

## 2. Mỗi nhịp: đọc, làm một bước, chờ

Mỗi lượt của phiên điều phối là một **nhịp**, dù lượt đó do gì khởi động: lượt `/goal`, lệnh chờ xong, tin báo của phiên con (`<side-sessions-event>`), nhắc của `/goal`, hay câu trả lời của Owner.

Một nhịp gồm: đọc trạng thái → làm **đúng một bước** trong bảng → đặt lệnh chờ → kết thúc lượt. Không dựa vào trí nhớ: mỗi nhịp đọc lại từ GitHub và từ phiên con.

Nhịp thừa là chuyện thường: lệnh chờ cũ xong muộn, nhắc của `/goal`, tin báo đến cùng lúc với lệnh chờ. Nhịp thừa không làm sai, vì bảng có ba cách giữ:
- phiên con đang chạy thì chỉ chờ;
- hàng giao việc chỉ khớp khi việc đó chưa được giao: thẻ ở dòng `AUTO-CHILD` cuối của phiên con cho biết việc nào nó đã nhận (§3.0);
- sau dòng kết thúc thì không làm nhịp nữa (§7).

**Đọc trạng thái:**

1. **Issue đang làm** là Issue đầu hàng chưa xong. Một Issue xong khi đủ cả ba:
   - Issue đã đóng;
   - PR của nó đã merge;
   - PR sổ của PR đó đã merge, hoặc PR có comment `Sổ ghi chú: không đổi … (auto-issues)`.
2. **PR của Issue:** `gh issue view <I> --json state,closedByPullRequestsReferences` cho số PR `N`, dù PR còn mở hay đã merge.
3. **Trạng thái PR** (khi có `N`), chạy trong `C:/workspace/Project-2C-auto`:
   - `node tools/pr-status.mjs <N>`: trạng thái, head `H`, REVIEW mới nhất kèm SHA, mức, dòng `second` (báo cáo của người review thứ hai cho `H`, `REVIEW-NEON` hay `REVIEW-GPT`, và REVIEW cuối), dòng `files` (`docs-only yes` là **PR chỉ docs**: không người review thứ hai, M17; còn lại là **PR code**);
   - `node tools/auto-wait.mjs review <N> --once`: REVIEW cho `H`. Mã 0 là PASS @`H`, mã 1 là CHANGES @`H`, mã 2 là **chưa có REVIEW hợp lệ cho `H`**: chưa có REVIEW nào, REVIEW mới nhất của head khác, hoặc có comment `XIN XEM LẠI` cho `H` mới hơn REVIEW mới nhất (§3.4);
   - `node tools/auto-wait.mjs review <N> --final --once`: **REVIEW cuối** của `H` (M17, M20). Mã 0 là PASS cuối, mã 1 là CHANGES cuối, mã 2 là chưa có REVIEW cuối. REVIEW cuối là REVIEW hợp lệ mới nhất của `H` khi một trong ba điều đúng:
     - PR chỉ docs;
     - REVIEW đó có dòng ``<tên>: đã kiểm <nhãn> `<sha7 của H>` …`` nêu đúng tên và nhãn của báo cáo của `H` (``Neon: đã kiểm REVIEW-NEON …`` hay ``GPT: đã kiểm REVIEW-GPT …``), và đăng sau báo cáo đó (Owner quyết 05/12/2026, G1 của T-557: REVIEW ghi `đã kiểm` trước khi báo cáo tới, hay nêu head khác, chưa là REVIEW cuối). Dòng `Neon: đã kiểm` không tính cho một báo cáo `REVIEW-GPT:`, và ngược lại;
     - báo cáo của `H` ghi `Phát hiện: 0`, của người review nào cũng vậy.

     **Báo cáo của `H`** là comment mới nhất của người có quyền ghi mà dòng đầu là `REVIEW-NEON:` hay `REVIEW-GPT:` và dòng hai nêu head `H`. Head chuyển sang GPT sau khi REVIEW đã ghi `Neon: chưa có báo cáo` thì REVIEW đó vẫn chờ báo cáo `REVIEW-GPT:`: tên trong dòng `chưa có báo cáo` không tính;
   - PR code: `node tools/auto-wait.mjs neon <N> --once`: lần chạy của người review thứ hai cho `H` (Neon hay GPT; lần chạy mới nhất của `H` ở cả hai gốc quyết định), đọc qua `node tools/neon-review.mjs status` (file trạng thái quyết định: khi máy có lần chạy của `H`, chỉ comment do chính lần chạy đó đăng mới tính). Dòng ra nêu tên người review của lần chạy (`@<sha7> Neon …`, `@<sha7> GPT …`). Mã 0 là **người review thứ hai xong**: báo cáo của `H` đã đăng (dòng ra nêu nhãn và số phát hiện); mã 1 là **người review thứ hai lỗi**: lần chạy lỗi, đã dừng, hay head đã đổi khi nó xong; mã 2 là **người review thứ hai đang chạy** hay chờ hạn mức; mã 3 với dòng `no Neon run for @<sha7>` là **`H` chưa có lần chạy** (dòng ra nêu thêm lần chạy mới nhất trên máy, luật 2 của "Người review thứ hai"), mã 3 dòng khác là lần đọc lỗi (đọc lại một lần); mã 4 là **chuyển GPT**: lần chạy Neon của `H` chờ hạn mức mở lại cách hiện tại quá 2 phút;
   - PR code, `neon --once` mã 1: Owner đã chọn chạy lại lần lỗi đó chưa (§5 "Người review thứ hai lỗi", bước 3). Lệnh đầu đọc comment quyết định mới nhất cho `H` (rỗng khi chưa có), lệnh sau đọc giờ bắt đầu của lần chạy lỗi ở gốc của người review mà dòng ra nêu: `neon-review` cho Neon, `gpt-review` cho GPT (gốc khác khi máy đặt `NEON_REVIEW_ROOT`, `GPT_REVIEW_ROOT`):

     ```bash
     gh pr view <N> --json comments --jq '[.comments[] | select((.authorAssociation | IN("OWNER","MEMBER","COLLABORATOR")) and ((.body | split("\n"))[0] | startswith("Quyết định Owner (") and test("\\): Chạy lại (Neon|GPT) cho head `<sha7>`")))] | last | if . == null then "" else "\(.createdAt) \((.body | split("\n"))[0])" end'
     node -p "require('C:/workspace/<neon-review|gpt-review>/own/pr-<N>-<sha7>.json').startedAt"
     ```

     Owner **đã chọn chạy lại** khi giờ của comment muộn hơn giờ bắt đầu (so như thời điểm, không so chữ); người review chạy lại là tên trong dòng đầu của comment (`Chạy lại Neon …`, `Chạy lại GPT …`). Lần chạy lại mà `start` chạy được thì bắt đầu sau comment, nên quyết định không áp cho lần lỗi sau;
   - `node tools/auto-wait.mjs ci <N> --once`: CI của `H`. Mã 0 là **xanh** (mọi check xong, kể cả job có check đến muộn như exe); mã 1 là **đỏ**, tức đã có một check đỏ, dù check khác còn chạy (head đó không merge được nữa); mã 2 là **đang chạy** (gồm cả chưa có check nào);
   - PR đã merge: `node tools/auto-wait.mjs title "record the notes of the PR <N> review" --once` cho PR sổ: chưa có (mã 2), hoặc số `L` và trạng thái (đang mở / đã merge);
   - PR đã merge, chưa có PR sổ: `gh pr view <N> --json comments --jq '[.comments[].body] | {ds: ([.[] | select(startswith("REVIEW:"))] | last // "" | contains("đích: DS mới")), decided: any(.[]; split("\n")[0] | startswith("Quyết định Owner (") and contains("): DS mới cho review PR #<N>"))}'` cho hai điều kiện của hàng `đích: DS mới` trong bảng bước: `ds` là REVIEW mới nhất có dòng `đích: DS mới`, `decided` là đã có comment quyết định (§5, "DS mới lúc merge").
4. **Phiên con:**
   - `list_sessions {"linked": true}`: phiên đang chạy hay rảnh, `lastActivityAt`;
   - phiên rảnh: `list_events` (limit 6) để đọc dòng `AUTO-CHILD:` cuối, gồm thẻ việc và kết quả.
   - Phiên code của PR là phiên ghi trong dòng `Phiên code: …` của thân PR: `coding-ses`, khi nó giữ `I` ("Chọn và `/clear` phiên con"). Khác vậy (PR mở trước M18 ghi `coding-ses1` hay `coding-ses2`, PR của một đợt trước, hay `coding-ses` đã bị `/clear` từ đó) thì phiên đó không còn (cùng mục, gạch "Việc tiếp của cùng PR").
   - Phiên review của REVIEW @`H` (nhận §3.2b) là phiên ghi trong câu `Phiên review: …` của REVIEW mới nhất @`H`: `review-ses`, khi dòng `AUTO-CHILD` cuối của nó vẫn là REVIEW @`H` của PR này. Khác vậy (REVIEW do phiên của đợt trước viết, hay `review-ses` đã bị `/clear` từ đó) thì phiên đó không còn.

**Điều phối người review thứ hai** (M17, M20), ngay sau khi đọc trạng thái, trước bảng bước. Việc này không tính là bước của nhịp và không giao việc cho phiên con, nên vẫn làm khi một phiên review đang chạy: người review thứ hai chạy song song với review của Claude. Làm khi đủ ba điều:
- Issue đang làm có PR `N` mở, là PR code, head `H`;
- `neon <N> --once` ra mã 3 `no Neon run for @<sha7 của H>`: `H` chưa có lần chạy;
- không phiên code nào đang chạy việc của `N`, và dòng `AUTO-CHILD` cuối của phiên code giữ `N` không phải `CẦN OWNER` / `KHÔNG ĐỒNG Ý` còn chờ câu trả lời (sau dòng đó chưa có tin nào của phiên điều phối). Phiên code ghi thân PR và comment trong lượt của nó, trước dòng `AUTO-CHILD` (§3.0). Một lần ghi sau lúc `start` (thân PR, comment ngoài REVIEW, `XIN XEM LẠI`, quyết định Owner) làm bước kiểm sau chạy thấy GitHub lệch, và lần chạy lỗi.

Người review cho `H` theo hai luật của "Người review thứ hai" (đầu skill): lần `start` đầu của đợt là Neon (GPT khi `/goal` ghi vậy); sau đó là người review của lần chạy mới nhất trên máy mà dòng ra của `neon --once` nêu (`newest run on this machine: …`; `none` thì Neon).

Làm, trong `C:/workspace/Project-2C-auto`: `node tools/neon-review.mjs stop <N>` (dừng lần chạy của head cũ của cùng PR nếu còn; `H` chưa có lần chạy nên không mất gì), rồi `node tools/neon-review.mjs start <N>` cho Neon, hay `node tools/neon-review.mjs start <N> --reviewer gpt` cho GPT. Không `stop <N>` khi lần chạy của `H` đang chạy hay chờ hạn mức (`neon --once` mã 2) hay đã xong (mã 0): lệnh dừng mọi lần chạy dở của PR, kể cả của `H`. Chỉ `stop` khi `H` chưa có lần chạy, khi lần chạy của `H` đã lỗi (§5 "Người review thứ hai lỗi"), hay khi chuyển sang GPT (mã 4, hàng "Chuyển GPT" của bảng).
- `start` mã 0 (`started`): người review thứ hai của `H` đã giao; bảng bước của nhịp này coi `neon --once` là mã 2. Lần chạy tự dựng thư mục, cài dependency, chạy `agy` hay `codex`, chờ hạn mức nếu hết, kiểm sau chạy và đăng `REVIEW-NEON:` hay `REVIEW-GPT:` lên PR.
- `start` mã 3 với dòng `busy: #<P> @… still running` (lần chạy Neon) hay `busy: GPT #<P> @… still running` (lần chạy GPT): lần chạy của PR khác chưa xong (mỗi lúc một lần trên máy, cả hai người review chung một khóa): `H` chờ lượt (hàng "Chờ lượt" của bảng). Pipeline chạy một Issue mỗi lúc nên việc này hiếm.
- `start` mã 3 với lý do khác, hay mã 64: người review thứ hai lỗi, hỏi Owner như §5 "Người review thứ hai lỗi".

Mã của `neon-review` khác mã của `auto-wait neon`: `status` ra 0 xong, 1 lỗi / head đã đổi / đã dừng, 2 đang chạy hay chờ hạn mức, 3 đọc lỗi, 4 chưa có lần chạy; `start` ra 0 đã chạy, 3 bận hay từ chối. `auto-wait neon` ra 0 xong, 1 lỗi, 2 đang chạy hay chờ hạn mức (với `--once`), 3 chưa có lần chạy hay đọc lỗi, 4 chuyển GPT. Bảng bước chỉ đọc `auto-wait neon`.

**Luật review song song với CI và người review thứ hai** (M15, bản M17, M20; head `H`; ví dụ thứ tự sự kiện ở dưới bảng):

1. Chưa có REVIEW hợp lệ cho `H` và không phiên review nào đang review `H` → giao review ngay, dù CI đang chạy, xanh hay đỏ, và dù người review thứ hai của `H` đang chạy hay đã xong.
2. Chỉ quyết bước tiếp trên **REVIEW cuối** của `H`, rồi đi theo CI. REVIEW của Claude chưa qua bước kiểm báo cáo của người review thứ hai thì chưa làm gì: `PASS` chưa merge, `CHANGES` chưa gửi phiên code, CI đỏ cũng chờ REVIEW cuối. PR code: chờ tới khi có cả REVIEW của Claude lẫn báo cáo của người review thứ hai cho `H` (không trần thời gian); báo cáo có phát hiện thì phiên review đã đăng REVIEW đó kiểm và đăng REVIEW cuối (§3.2b). Trên REVIEW cuối:
   - PASS, CI xanh → merge (§4);
   - PASS, CI đang chạy → chờ CI;
   - PASS, CI đỏ → §3.3. Phiên code push head mới, PASS @`H` hết giá trị, luật 1 giao review lại ở phiên sạch (và người review thứ hai chạy cho head mới);
   - CHANGES, CI xanh hay đang chạy → §3.4 ngay, không chờ CI;
   - CHANGES, CI đỏ → một tin gộp §3.4b.
3. CI đỏ mà review của `H` còn chạy, hay REVIEW của `H` chưa là REVIEW cuối → chờ REVIEW cuối rồi gửi một tin theo luật 2. Không giao gì cho phiên code khi review đang chạy, nên nó không push giữa lúc review.
4. Mục chặn không cần đổi file (chỉ ở thân PR, hay Owner bác mục chặn) → phiên code sửa thân PR, comment `XIN XEM LẠI`, không commit rỗng; luật 1 giao review lại cùng `H` ở phiên sạch (§3.4, §5). Người review thứ hai không chạy lại (code không đổi, Owner quyết 02/12/2026): phiên review sạch kiểm báo cáo sẵn có của `H`.
5. Cổng merge: `merge-pr` tự kiểm CI xanh trên head và SHA của `REVIEW: PASS` mới nhất trùng head; với PR code của pipeline (thân có dòng `Phiên code: … (auto-issues)`), nó còn chặn khi PASS đó chưa là REVIEW cuối (M17, M20).
6. Người review thứ hai lỗi (`neon --once` mã 1) → hỏi Owner trước mọi bước khác của PR đó (§5 "Người review thứ hai lỗi"): lỗi không tự hết, như bước kiểm sau chạy thấy GitHub lệch, có thể là dấu người review thứ hai đã ghi lên GitHub. Hết hạn mức không phải lỗi: lần chạy tự chờ rồi chạy tiếp; riêng Neon hết hạn mức với giờ mở lại cách quá 2 phút thì chuyển GPT (mã 4). Owner đã chọn chạy lại lần lỗi đó → `stop` + `start` lại với người review ghi trong quyết định, `busy` thì chờ lượt, không hỏi lại (hàng "Chạy lại chờ lượt"; Owner quyết 05/12/2026, G1 của T-557).

**Bảng bước** (làm theo hàng đầu tiên khớp; `I` = Issue, `N` = PR, `H` = head):

| Trạng thái | Bước | Lệnh chờ (`auto-wait`) |
|---|---|---|
| Đợt này đã in dòng kết thúc | Không làm nhịp: in lại đúng dòng đó (§7) | — |
| Phiên con rảnh; dòng `AUTO-CHILD` cuối là `CẦN OWNER` hoặc `KHÔNG ĐỒNG Ý`; sau dòng đó chưa có tin nhắn nào của phiên điều phối | Hỏi Owner (§5), gửi câu trả lời về phiên đó | giữ lệnh đang chạy |
| PR mở, PR code; **người review thứ hai lỗi** (`neon --once` mã 1), Owner đã chọn chạy lại lần lỗi đó (đọc trạng thái, bước 3): **Chạy lại chờ lượt** | `stop <N>`, rồi `start <N>` (Neon) hay `start <N> --reviewer gpt` (GPT), theo tên trong comment quyết định (§5 "Người review thứ hai lỗi", bước 3), dù phiên con đang chạy: không giao việc cho phiên con. `started`: người review thứ hai của `H` đã giao. `busy`: không giao gì, không hỏi lại Owner. Từ chối vì lý do khác: hỏi Owner (§5, "Người review thứ hai lỗi") | `started`: `neon <N> --timeout 15`; `busy`: `sleep --timeout 5` |
| PR mở, PR code; **người review thứ hai lỗi** (`neon --once` mã 1) mà Owner chưa chọn chạy lại lần lỗi đó, hay `start` của điều phối từ chối vì lý do khác `busy` | Hỏi Owner (§5, "Người review thứ hai lỗi"), dù phiên con đang chạy: hỏi không giao việc cho phiên con | giữ lệnh đang chạy |
| PR mở, PR code; **Chuyển GPT** (`neon --once` mã 4: lần chạy Neon của `H` chờ hạn mức mở lại cách hiện tại quá 2 phút, M20); không phiên code nào đang chạy việc của `N`, và dòng `AUTO-CHILD` cuối của phiên code giữ `N` không phải `CẦN OWNER` / `KHÔNG ĐỒNG Ý` còn chờ câu trả lời (như điều phối) | Trong `C:/workspace/Project-2C-auto`, đúng một lệnh Bash: `node tools/neon-review.mjs stop <N> && node tools/neon-review.mjs start <N> --reviewer gpt`, dù phiên con đang chạy: không giao việc cho phiên con. Một lệnh, để nhịp không dừng giữa hai bước: sau `stop`, lần chạy mới nhất của `H` là lần Neon `stopped`, `neon --once` ra mã 1. `started`: GPT của `H` đã giao, phần còn lại của đợt dùng GPT. `start` từ chối (`busy` hay lý do khác): hỏi Owner ngay (§5 "Người review thứ hai lỗi"), trích dòng của `start`, phương án "Chạy lại GPT cho head này" / "Dừng pipeline" | `started`: `neon <N> --timeout 15`; từ chối: giữ lệnh đang chạy |
| Một phiên con đang chạy | Không giao gì. Hàng này giữ phiên con chạy lần lượt: CI đỏ trong lúc review của `H` còn chạy thì chờ review xong, rồi gửi một tin (luật 3, ví dụ V4) | giữ lệnh đang chạy. Không có thì đặt lệnh của việc đó ("Chờ", bên dưới). Lệnh đó (trừ `sleep`) chạy với `--once` mà ra khác 2 thì nó sẽ xong ngay, thường vì kết quả đã lên GitHub mà phiên con chưa xong lượt: đặt `sleep --timeout 1` thay cho nó |
| Phiên con rảnh; dòng cuối không phải `AUTO-CHILD`; việc gần nhất của nó chưa có kết quả trên GitHub | Nhắc một lần: "Kết thúc lượt bằng đúng một dòng AUTO-CHILD theo brief". Đã nhắc mà vẫn vậy thì hỏi Owner | lệnh của việc đó |
| Phiên con rảnh; dòng `AUTO-CHILD` cuối báo một kết quả (PR, head mới, `XIN XEM LẠI`, REVIEW, PR sổ) mà GitHub chưa thấy. GitHub đã thấy khi: có PR đóng `I`; head của PR là `X` hay đã đổi tiếp; có comment `XIN XEM LẠI` cho `H`, kể cả khi đã có REVIEW mới hơn nó (V7); có REVIEW nêu SHA đó; có PR sổ | Không giao lại. Lần đầu chỉ chờ. Lần sau vẫn chưa thấy thì tìm nguyên nhân (PR thiếu `Closes #<I>`, push chưa lên, comment `XIN XEM LẠI` thiếu hay sai dòng đầu, tiêu đề PR sổ sai) và nhắc phiên con sửa; vẫn không được thì hỏi Owner. Riêng head mới (`ĐÃ PUSH @<X>`) mà head của PR vẫn là `H`: `node tools/auto-wait.mjs fix <N> --not <H> --once` ra `branch at <X>` là nhánh đã ở `X` mà PR chưa theo. Nguyên nhân này không nhắc phiên con: lệnh chờ tự ra mã 3 `PR head stale` sau 3 phút, rồi làm theo §4 (head của PR kẹt) | head mới, `XIN XEM LẠI`: `fix <N> --not <H> --timeout 15`, giữ lệnh đang chạy nếu đúng là lệnh này (đặt lại thì đếm 3 phút từ đầu); kết quả khác: `sleep --timeout 1` |
| Chưa có PR; `coding-ses` không giữ `I` | `/clear` `coding-ses`, gửi §3.1 | `pr <I> --timeout 15` |
| PR mở, chưa có REVIEW hợp lệ cho `H` (`review --once` mã 2) | `/clear` `review-ses`, gửi §3.2 với tên người review của lần chạy của `H` lúc giao (dòng ra của `neon --once`; chưa có lần chạy thì người review mà điều phối vừa `start`). CI đang chạy, xanh hay đỏ, người review thứ hai đang chạy hay đã xong, đều giao (luật 1) | `review <N> --timeout 15` |
| PR mở, PR code; **người review thứ hai đang chạy** hay chờ hạn mức (`neon --once` mã 2) | Không giao gì: chờ đủ hai kết quả (M17, M20), dù REVIEW của `H` là `PASS` hay `CHANGES` và CI đỏ hay xanh (luật 2, 3) | `neon <N> --timeout 15` |
| PR mở, PR code; `H` chưa có lần chạy (`neon --once` mã 3, `no Neon run`): **Chờ lượt**, vì `start` của điều phối báo `busy` | Không giao gì | `sleep --timeout 5` |
| PR mở, PR code; REVIEW hợp lệ @`H` chưa là REVIEW cuối (`review --once` mã 0 hay 1, `review --final --once` mã 2); người review thứ hai xong (`neon --once` mã 0): báo cáo của `H` có phát hiện, hay số phát hiện không đọc được | Gửi §3.2b cho phiên review của REVIEW @`H` (`review-ses`), không `/clear`. Phiên đó không còn (đọc trạng thái, bước 4): `/clear` `review-ses` và giao review lại theo §3.2, nó tự kiểm báo cáo. Phiên đó đã nhận §3.2b cho `H` mà REVIEW mới nhất vẫn chưa là REVIEW cuối: nhắc một lần ("REVIEW cuối cần dòng ``<tên>: đã kiểm <nhãn> `<sha7>` …`` theo tên và nhãn của báo cáo, ở đoạn mở đầu, đăng sau báo cáo"), vẫn vậy thì hỏi Owner | `review <N> --final --timeout 15` |
| PR mở, REVIEW cuối là PASS @`H` (`review --final --once` mã 0), CI xanh | Merge (§4). Merge xong thì làm tiếp nhịp ngay. `merge-pr` từ chối thì làm theo §4 rồi kết thúc nhịp: head chỉ đổi khi phiên code push, và PR mở lại vẫn giữ check cũ đã xong, nên đọc lại ngay sẽ ra hàng này lần nữa | `merge-pr` từ chối: lệnh §4 nêu (`fix <N> --not <H>`, `ci <N> --since <T>` hoặc `sleep --timeout 1`); merge xong: — |
| PR mở, REVIEW cuối là PASS @`H`, CI đang chạy | Không giao gì: chờ CI (luật 2) | `ci <N> --timeout 15` |
| PR mở, REVIEW cuối là PASS @`H`, CI đỏ | Gửi §3.3 cho phiên code của PR (`coding-ses`, không `/clear`; phiên đó không còn thì theo gạch "Việc tiếp của cùng PR"). Head mới làm PASS @`H` mất giá trị: hàng "chưa có REVIEW hợp lệ" sẽ giao review lại ở phiên sạch | `fix <N> --not <H> --timeout 15` |
| PR mở, REVIEW cuối là CHANGES @`H` (`review --final --once` mã 1), CI đỏ | Gửi tin gộp §3.4b cho phiên code của PR (`coding-ses`, không `/clear`; phiên đó không còn thì theo gạch "Việc tiếp của cùng PR"; luật 2) | `fix <N> --not <H> --timeout 15` |
| PR mở, REVIEW cuối là CHANGES @`H`, CI xanh hay đang chạy | Gửi §3.4 cho phiên code của PR (`coding-ses`, không `/clear`; phiên đó không còn thì theo gạch "Việc tiếp của cùng PR") ngay, không chờ CI (luật 2) | `fix <N> --not <H> --timeout 15` |
| PR đã merge; chưa có PR sổ; comment REVIEW mới nhất của `N` có dòng `đích: DS mới`; trên `N` chưa có comment `Quyết định Owner (…): DS mới cho review PR #<N>` | Hỏi Owner tên DS mới (§5, "DS mới lúc merge"), đăng comment quyết định (Owner chọn dừng thì không đăng), rồi làm tiếp nhịp ngay: hàng dưới gửi §3.5 kèm quyết định | — |
| PR đã merge; chưa có PR sổ; dòng `AUTO-CHILD` cuối của `docs-ses` không phải kết quả của §3.5 cho `N` | `/clear` `docs-ses`, gửi §3.5, kèm quyết định DS mới nếu có (comment `Quyết định Owner (…): DS mới cho review PR #<N>`) | `title "record the notes of the PR <N> review" --timeout 15` |
| PR sổ đang mở | Merge PR sổ (§4) | — |
| PR sổ đã merge, hoặc `docs-ses` báo `[PR #<N>] SỔ KHÔNG ĐỔI` | Issue xong. Khi `SỔ KHÔNG ĐỔI`, comment lên PR: `Sổ ghi chú: không đổi sau review @<H> (auto-issues).` Sang Issue kế: `git -C C:/workspace/Project-2C fetch origin`, `git -C C:/workspace/Project-2C-auto checkout --detach origin/main` | — |
| Hết hàng đợi | Làm theo bảng ở §6 | |

Các hàng giao việc theo PR (review, PASS + CI đỏ, CHANGES) không cần điều kiện "chưa giao" riêng. Việc đã giao thì phiên nhận việc hoặc đang chạy, hoặc dòng cuối của nó đã khớp một trong các hàng phía trên. Hàng review không giao hai lần cho cùng `H`: review đang chạy thì hàng "Một phiên con đang chạy" khớp trước; review xong thì `review --once` ra mã 0 hay 1. Comment `XIN XEM LẠI` chỉ làm `H` cần review lại khi nó mới hơn REVIEW mới nhất, nên CHANGES của lần review lại (mới hơn comment đó) không gây review thêm lần nữa.

Các hàng PASS / CHANGES chỉ khớp trên REVIEW cuối. Với PR code, các hàng của người review thứ hai ở trên chúng giữ cho chúng chỉ khớp khi lần chạy của `H` đã xong (`neon --once` mã 0), nên một comment `REVIEW-NEON:` hay `REVIEW-GPT:` không do lần chạy của máy này đăng không mở đường merge: khi máy chưa có lần chạy của `H`, `neon --once` ra mã 3 `no Neon run` dù PR đã có comment đó, và điều phối chạy người review thứ hai cho `H` (T-556). Các hàng của người review thứ hai (đang chạy, chờ lượt, gửi §3.2b, chạy lại chờ lượt, lỗi, chuyển GPT) không khớp với PR chỉ docs: với PR đó, REVIEW cuối là REVIEW hợp lệ mới nhất, và bảng chạy như M15.

**Ví dụ thứ tự sự kiện** (phút tính từ lúc push `H`; CI mỗi head 25–40 phút, review 15–25 phút, Neon 15–18 phút, GPT 10–12 phút):

- **V1, review xong trước, PASS (luật 1, 2):** phút 0, phiên code rảnh với `PR #<N> @H` → giao review. Phút 20 `REVIEW: PASS` @`H`, `ci --once` mã 2 → hàng "PASS, CI đang chạy", đặt `ci <N>`. Phút 35 CI xanh → merge.
- **V2, CI xong trước, PASS:** phút 0 giao review. Phút 30 CI xanh, review còn chạy → hàng "Một phiên con đang chạy", không làm gì. Phút 32 PASS → merge ngay.
- **V3, review xong trước, CHANGES (luật 2):** phút 20 `REVIEW: CHANGES` @`H`, CI còn chạy → gửi §3.4 ngay, đặt `fix <N> --not <H>`. Phút 32 phiên code push `H2` (run `ci.yml` của `H` bị hủy) và rảnh → `H2` chưa có REVIEW → giao review `H2`, song song với CI của `H2`.
- **V4, CI đỏ trước, review còn chạy (luật 3):** phút 22 Verify đỏ, review còn chạy → không giao gì. Phút 25 `REVIEW: CHANGES` → tin gộp §3.4b; nếu là PASS → §3.3.
- **V5, PASS trước, CI đỏ sau (luật 2):** phút 20 PASS, chờ CI. Phút 24 một check đỏ (`ci` báo đỏ ngay, không chờ check khác) → §3.3. Phiên code push `H2` → PASS @`H` hết giá trị → giao review `H2` ở phiên sạch.
- **V6, CHANGES, CI đỏ khi phiên code đang sửa:** phút 20 CHANGES, CI còn chạy → §3.4. Phút 23 Verify đỏ, phiên code đang chạy → không giao gì. Trước khi push, phiên code đọc lại check của `H` (§3.4) và sửa luôn check đỏ trong cùng lần push.
- **V7, mục chặn chỉ ở thân PR (luật 4):** phút 20 CHANGES @`H`, chỉ cần sửa thân PR. Phiên code sửa thân, đăng comment `XIN XEM LẠI` cho `H` (§3.4), rảnh với `XIN XEM LẠI @H` → `review --once` mã 2 → giao review lại `H` ở phiên sạch. CI của `H` đã xanh nên PASS là merge ngay, không chạy CI lại.

V1–V7 là thứ tự của M15. Với PR code, mỗi hàng PASS / CHANGES ở trên chỉ tới khi REVIEW đó là REVIEW cuối; các ví dụ dưới là phần Neon (M17):

- **V12, Neon xong trước review:** phút 0 phiên code rảnh với `PR #<N> @H` → điều phối Neon `start`, rồi bảng giao review. Phút 17 `REVIEW-NEON:` @`H`, 4 phát hiện; review còn chạy → "Một phiên con đang chạy". Phút 22 phiên review tự kết luận xong, thấy báo cáo đã có, kiểm 4 mục và đăng một REVIEW cuối (`Neon: đã kiểm …`, §3.2) → hàng PASS / CHANGES theo CI.
- **V13, review xong trước, Neon có phát hiện:** phút 20 `REVIEW: CHANGES` @`H` với `Neon: chưa có báo cáo`; `neon --once` mã 2 → hàng "Neon đang chạy", đặt `neon <N>`. Phút 25 `REVIEW-NEON:` 5 phát hiện → `review --final --once` mã 2 → gửi §3.2b cho phiên review đó, đặt `review <N> --final`. Phút 33 REVIEW cuối CHANGES (mục của Claude và mục Neon đã kiểm) → §3.4, một vòng sửa nhận cả hai.
- **V14, CHANGES chờ Neon:** như V13, nhưng CI đỏ ở phút 22. Phút 20–25 không gửi gì cho phiên code: CHANGES chưa là REVIEW cuối (luật 2, 3). Phút 33 REVIEW cuối CHANGES, CI đỏ → một tin gộp §3.4b.
- **V15, PASS và CI xanh chờ Neon:** phút 20 PASS @`H` (`Neon: chưa có báo cáo`), phút 30 CI xanh, Neon còn chạy → không merge, chờ `neon <N>`. Phút 34 `REVIEW-NEON: PASS`, `Phát hiện: 0` → PASS của Claude là REVIEW cuối → merge. Báo cáo có phát hiện thì đi như V13.
- **V16, Neon hết hạn mức ngắn giữa chừng:** phút 12 lần chạy hết hạn mức, mở lại sau 1 phút 30 giây (cách hiện tại không quá 2 phút): `neon --once` mã 2 với dòng `@<sha7> Neon quota: mở lại lúc …`. Hàng "người review thứ hai đang chạy" giữ lệnh `neon <N> --timeout 15`; thời gian này không tính vào "Chờ lâu" (M17: không trần). Hạn mức mở lại thì lần chạy tự tiếp tục cùng cuộc chat rồi đăng báo cáo. Mở lại xa hơn 2 phút: V19.
- **V17, `XIN XEM LẠI` cùng head:** REVIEW cuối CHANGES @`H` (đã kiểm Neon), mục chặn chỉ ở thân PR → phiên code sửa thân, đăng `XIN XEM LẠI` (Neon của `H` đã xong nên không lần chạy nào thấy lần ghi này) → `review --once` mã 2 → giao review lại ở phiên sạch. Điều phối Neon không `start` (`H` đã có lần chạy, `neon --once` mã 0). Phiên review sạch tự kết luận rồi kiểm báo cáo sẵn có của `H`, đăng REVIEW với `Neon: đã kiểm` → REVIEW cuối → merge khi CI xanh.
- **V18, head mới khi Neon của head cũ còn chạy:** Neon của `H` đang chạy thì head đổi sang `H2` (Owner push lên nhánh, PR mở lại sau head kẹt ở §4). Nhịp kế: `neon --once` cho `H2` mã 3, phiên code rảnh → `stop <N>` dừng lần chạy của `H`, `start <N>` cho `H2`; bảng giao review `H2`. Lần chạy của `H` nếu kịp xong trước `stop` thì thấy head đã đổi, ra `stale`, không đăng gì. Trong luồng thường phiên code không push khi Neon của head nó còn chạy, vì nó chỉ nhận việc sửa sau REVIEW cuối.

Các ví dụ dưới là phần GPT (M20; ngưỡng 2 phút, Owner quyết 12/12/2026):

- **V19, Neon hết hạn mức 13 phút → chuyển:** phút 12 lần chạy Neon của `H` hết hạn mức, mở lại sau 13 phút. Lệnh `neon <N>` đang chạy ra mã 4 (`… more than 2 min from now: switch to GPT`) → hàng "Chuyển GPT": một lệnh `stop <N> && start <N> --reviewer gpt` → `GPT #<N> @<sha7>: started`, đặt `neon <N>`. REVIEW của Claude đăng trước đó với `Neon: chưa có báo cáo` vẫn chờ báo cáo: `review --final --once` mã 2 tới khi có `REVIEW-GPT:` của `H`. Phút 25 `REVIEW-GPT:` 3 phát hiện → §3.2b với nhãn `REVIEW-GPT` → REVIEW cuối với `GPT: đã kiểm REVIEW-GPT …` (V23). Hết hạn mức 3 giờ cũng đi đúng đường này.
- **V20, head sau trong cùng đợt, sau khi context bị nén:** sau V19, PR merge; Issue kế có PR `#<M> @H2`. Context của phiên điều phối bị nén giữa hai Issue. Nhịp chạy tiếp đọc lại skill; `neon <M> --once` mã 3 nêu `newest run on this machine: GPT #<N> @<sha7>, …` → luật 2: `start <M> --reviewer gpt`. Mọi head sau của đợt cũng vậy.
- **V21, `/goal` chọn GPT:** câu `/goal` có "Người review thứ hai: GPT." → lần `start` đầu tiên của đợt là `start <N> --reviewer gpt` (luật 1); từ đó luật 2 giữ GPT tới hết đợt.
- **V22, GPT hết hạn mức giữa chừng:** lần chạy GPT ra `quota: mở lại lúc …` 3 giờ sau → `neon --once` mã 2 (`@<sha7> GPT quota: …`), không bao giờ mã 4 → hàng "người review thứ hai đang chạy", chờ không trần (M20, như V16). Hạn mức mở lại thì lần chạy tự tiếp tục cùng cuộc chat (tiến trình nền của `neon-review` làm việc này) rồi đăng `REVIEW-GPT:`.
- **V23, `REVIEW-GPT:` có phát hiện:** như V13 với GPT: `review --final --once` mã 2 → §3.2b nêu `REVIEW-GPT`, mã `GPT-<N>-<k>` → REVIEW cuối có dòng ``GPT: đã kiểm REVIEW-GPT `<sha7>` …``, mục đúng ghi `nguồn: GPT (GPT-<N>-<k>)` → PASS cuối + CI xanh → merge. Một REVIEW ghi `Neon: đã kiểm REVIEW-NEON` không là REVIEW cuối cho báo cáo này: `merge-pr` cũng chặn.
- **V24, đợt mới sau một đợt dùng GPT:** Owner gõ lại `/goal` không có câu GPT → §1, đợt mới; lần `start` đầu là Neon (luật 1), dù lần chạy mới nhất trên máy là GPT. Từ đó luật 2 đọc lần chạy Neon đó. PR chỉ docs ở đợt nào cũng không có người review thứ hai.

**Ví dụ DS mới lúc merge** (§5; phát lại các PR thật, như thể REVIEW đã ghi theo dạng `đích: DS mới` của `review-pr` §4):

- **V8, PR #1511:** CHANGES rồi PASS cùng head, cả hai vòng đề xuất DS mới loại "e2e đọc đúng lúc". Merge xong, REVIEW mới nhất (PASS) có `đích: DS mới — e2e đọc đúng lúc; thay: [T-507 #1501]` → số kế tiếp 15 → hỏi "DS-15 mới (đề xuất)" / "[T-507 #1501]" → Owner chọn DS-15 → comment quyết định → §3.5 mang quyết định, phiên sổ ghi bốn mục [DS-15] mà không dừng.
- **V9, PR #1513:** hai PASS (head mới chỉ là commit rỗng chạy lại CI), hai vòng viết loại khác chữ. Chỉ PASS mới nhất tính, nên một loại, một câu hỏi: "DS-16 mới (đề xuất)" / "[Mac-8]".
- **V10, PR #1507:** ba vòng REVIEW. Vòng `c6cb4d7` không đề xuất DS mới nào; năm mục `đích: DS mới` cùng loại có từ vòng `665b2c8`, và PASS `fe0d02a` ghi lại cả năm. Đọc REVIEW mới nhất là đủ: một loại, một câu → DS-14.
- **V11, PR #1469:** REVIEW đề xuất DS mới, không nêu `thay`. Từ nay phiên điều phối vẫn hỏi (dòng `đích: DS mới` có trong REVIEW): "DS-13 mới (đề xuất)" / "Dừng pipeline". Owner chọn DS-13, nhưng phiên sổ thấy `[đóng phase]` cùng loại theo bậc 2 (mục không có phần `thay`), nên gắn `[đóng phase]` như PR sổ #1470, không thêm DS-13 vào danh sách tên đích, ghi lý do ở thân PR sổ (§3.5). Ở V8, Owner chọn DS-15 chứ không chọn `[T-507 #1501]` ở phần `thay` của mục, nên phiên sổ không gắn `[T-507 #1501]`.

**Chọn và `/clear` phiên con:**

- **Một phiên cho mỗi loại việc** (M18): Issue và việc sửa PR task → `coding-ses`; review và kiểm báo cáo của người review thứ hai → `review-ses`; PR sổ, đề xuất gom sổ, tạo Issue và PR gắn nhãn sổ → `docs-ses`. Không chọn giữa hai phiên cùng loại. Phiên con chạy lần lượt, và Issue kế chỉ bắt đầu khi Issue trước xong (kể cả PR sổ), nên phiên nhận việc mới không giữ việc dở. Việc trước của phiên đó mất khỏi context khi `/clear`; kết quả của nó vẫn ở PR, comment REVIEW và PR sổ trên GitHub.
- **`coding-ses` giữ `I`** khi nó đang chạy việc của Issue này, hoặc có dòng `AUTO-CHILD` cuối mang thẻ `[Issue #<I>]` hay `[PR #<N>]` (`N` là PR của `I`). Nó giữ Issue cho tới khi Issue xong, kể cả lúc đang rảnh; "giữ" không có nghĩa là "đang chạy".
- **`/clear` trước mỗi việc mới** bằng `clear_session`. Phiên chưa nhận việc nào (transcript chỉ có brief chờ và dòng `SẴN SÀNG`) thì không cần. Bị từ chối thì hỏi Owner (§5): "anh đóng màn hình / bỏ ghim phiên <tên> rồi chọn Tiếp".
- **Việc tiếp của cùng PR** (CI đỏ, CHANGES, tin gộp, `main` đi trước, câu trả lời của Owner, kiểm báo cáo của người review thứ hai §3.2b) không `/clear`: gửi về đúng phiên đang giữ context. Tạo Issue đã duyệt (§3.7) cũng không `/clear`: gửi về `docs-ses` đã viết đề xuất (§3.6).
  - Phiên code của PR không còn (PR do người khác mở hay do phiên con của đợt trước, `coding-ses` đã bị `/clear` từ đó): `/clear` `coding-ses`, và brief thêm câu "đọc Issue, PR và comment REVIEW trước khi làm".
  - Phiên review của REVIEW @`H` không còn (đọc trạng thái, bước 4): theo hàng §3.2b của bảng bước, `/clear` `review-ses` rồi giao review lại theo §3.2. Brief không thêm câu đọc REVIEW: phiên review sạch tự kết luận trước khi đọc comment review cũ (`review-pr` §0).

**Chờ:**

- **Cách đặt lệnh chờ:** Bash với `run_in_background: true`: `cd C:/workspace/Project-2C-auto && node tools/auto-wait.mjs <kiểu> …`. Lệnh xong thì app đánh thức phiên này bằng một lượt mới, kèm dòng `AUTO-WAIT …`.
- **Mỗi nhịp phải để lại một lệnh chờ**, trừ khi bước kế làm ngay trong lượt. Không có việc nền thì `/goal` chạy lượt kế ngay lập tức; lặp vài lượt không gọi công cụ thì nó tự dừng.
- **Mỗi lúc chỉ một lệnh chờ.** Trước khi đặt lệnh mới, `TaskStop` lệnh cũ nếu nó còn chạy và mình biết id. Lệnh cũ xong muộn chỉ sinh một nhịp thừa.
- **Lệnh chờ là tín hiệu đánh thức chính.** Tin báo của phiên con (`<side-sessions-event>`) có thể bị app giữ: sau nhiều lượt tự động liền nhau mà Owner không nhắn, app không đánh thức phiên này khi phiên con xong lượt, và tin báo chờ tới lượt sau (đợt 05–06/11: tin báo của PR #1076, #1077, #1078, #1084 chỉ đến khi Owner nhắn). `SendMessage` với `notify_when_idle` không dùng được với phiên con của app desktop. Vì vậy mọi lệnh chờ có trần ngắn: 15 phút với việc theo GitHub, `sleep` 5 phút với việc không để dấu trên GitHub (§6). Mỗi lần lệnh xong là một nhịp như thường: phiên con đã rảnh thì nhịp đó đọc dòng `AUTO-CHILD` mới của nó và làm tiếp.
- **Lệnh chờ theo việc đang chạy:**
  - phiên con đang trả lời brief chờ (ngay sau khi mở ở §1): `sleep --timeout 1`;
  - phiên code làm Issue `I`, chưa có PR: `pr <I> --timeout 15`;
  - phiên code sửa PR `N` (CI đỏ, CHANGES, tin gộp, `main` đi trước, câu trả lời của Owner): `fix <N> --not <H> --timeout 15`. Lệnh xong khi phiên code push (head khác `H`) hoặc comment `XIN XEM LẠI` cho `H`, để review bắt đầu ngay, không chờ CI của head mới. Không dùng `ci <N> --not <H>`: lệnh đó chỉ xong khi CI của head mới cũng xong;
  - phiên review review PR `N`: `review <N> --timeout 15`. Lúc review chạy, kết quả CI không đổi bước kế (luật 3), nên không cần chờ CI cùng lúc. Lệnh xong ở REVIEW đầu tiên của `H`, dù đã là REVIEW cuối hay chưa: nhịp sau đọc người review thứ hai;
  - REVIEW của `H` đã có, người review thứ hai của `H` đang chạy hay chờ hạn mức (không phiên con nào chạy): `neon <N> --timeout 15`. Lệnh xong khi báo cáo đã đăng (0), khi lần chạy lỗi (1), khi `H` không có lần chạy (3, head vừa đổi), hay khi Neon hết hạn mức với giờ mở lại cách quá 2 phút (4, chuyển GPT);
  - chờ lượt, chạy lại chờ lượt (`start` báo `busy`): `sleep --timeout 5`;
  - phiên review kiểm báo cáo của người review thứ hai (§3.2b): `review <N> --final --timeout 15`;
  - REVIEW cuối là PASS @`H`, chờ CI (không phiên con nào chạy): `ci <N> --timeout 15`. Lệnh xong ngay khi có một check đỏ, không chờ các check còn lại;
  - `docs-ses` viết PR sổ cho `N`: `title "record the notes of the PR <N> review" --timeout 15`;
  - việc của §6: `sleep --timeout 5`.
- **Mã thoát `AUTO-WAIT`:**
  - 0 / 1: làm nhịp như thường;
  - 2 (hết giờ): làm nhịp như thường, rồi xét luật chờ lâu ở dưới;
  - 3: đọc lý do. Rõ cách xử lý thì làm (ví dụ PR đã merge thì đi tiếp theo bảng; `PR head stale: branch at <sha7>` của `fix --not` hay `ci --not` thì làm theo §4, head của PR kẹt; `no Neon run for @<sha7>` của `neon` thì điều phối người review thứ hai ở nhịp đó), không rõ thì hỏi Owner. Với `--once`, mã 3 còn có nghĩa là lần đọc lỗi: đọc lại một lần trước khi kết luận;
  - 4 (chỉ `neon`): chuyển GPT, làm nhịp như thường: hàng "Chuyển GPT" của bảng.
- **Chờ lâu cho cùng một việc:** cộng `--timeout` của các lệnh chờ liền nhau cho cùng một việc mà sau đó không có gì đổi (điều lệnh chờ của việc đó đợi chưa tới, phiên con chưa có dòng `AUTO-CHILD` mới cho việc đó). Việc là cái lệnh chờ nêu: review của `H`, REVIEW cuối của `H`, người review thứ hai của `H`, CI của `H`, việc sửa sau `H`, PR của `I`. CI xong trong lúc review của `H` còn chạy không đặt lại bộ đếm của review; sau PASS, bộ đếm của CI bắt đầu từ 0. Tính lệnh hết giờ (mã 2) và **mọi lệnh `sleep`**: `sleep --timeout 1` của hàng "Một phiên con đang chạy" (lệnh của việc sẽ xong ngay, phiên con vẫn chạy), `sleep` chờ nhãn `build-mac` của §4, `sleep` của hàng "Chờ lượt" và hàng "Chạy lại chờ lượt", và `sleep` của §6. **Không tính chờ người review thứ hai** khi lần chạy của `H` đang chạy hay chờ hạn mức (`neon --once` mã 2): M17, M20 không đặt trần; lần chạy treo tự lỗi (`agy` hay mỗi lượt `codex` chạy tối đa 120 phút, tiến trình nền im 10 phút là mất), và lần chạy lỗi thì hỏi Owner. Tổng tới 60 phút thì hỏi Owner (Tiếp tục chờ / Dừng), dù phiên con còn chạy hay đã rảnh; Owner chọn chờ tiếp thì đếm lại từ 0. Luật tính theo tổng thời gian, không theo số lần hết giờ: trần ngắn là để nhịp sớm gặp phiên con đã rảnh, không để hỏi Owner sớm. Trước khi hỏi, kiểm và nêu trong câu hỏi:
  - PR có `Closes #<I>` không;
  - `mergeable` của PR: có xung đột thì workflow `pull_request` không chạy;
  - check nào treo;
  - phiên con có đang chờ duyệt quyền hay đang treo không (`list_events`).
- **Nhắc của `/goal`** (sau 30 phút chờ): làm một nhịp như thường.

## 3. Brief cho phiên con

Brief gửi bằng `SendMessage`, với `to` là id `local_…` của phiên con lấy từ `list_sessions`. Mỗi brief phải tự đủ nghĩa, vì phiên con không thấy hội thoại của phiên điều phối. Thay mọi `<…>` bằng giá trị thật.

### 3.0 Đoạn chung và brief chờ

Đoạn chung đứng đầu mỗi brief việc mới, và cũng là `background` khi mở phiên:

```text
Bạn là phiên con `<tên>` của pipeline auto-issues (ADR-0001 phụ lục M11, `.claude/skills/auto-issues/SKILL.md` §3). Không có Owner ngồi ở phiên này: phiên điều phối giao việc qua tin nhắn và đọc dòng cuối của bạn.
- Không gọi AskUserQuestion, không chờ ai trả lời. Cần Owner quyết (cổng G1–G7 của CLAUDE.md, spec mâu thuẫn, test chấp nhận không làm được) → dừng việc đó, không đoán; kết thúc lượt bằng `AUTO-CHILD: <thẻ> CẦN OWNER — <câu hỏi>; phương án: <a> / <b>; đề xuất: <x>`.
- Không merge, không /handoff, không bật Auto-fix hay auto-merge, không đổi nhánh của worktree review.
- Phiên `docs-ses` không đổi nhánh, không sửa file, không commit ở checkout chính `C:\workspace\Project-2C` (ngoài lệnh brief nêu); mỗi PR docs của nó làm trong worktree riêng mà brief nêu.
- Không sửa file trong rào "không tự sửa" của pipeline: `CLAUDE.md` ở gốc repo (`CLAUDE.md` của package không tính), `.claude/settings.json`, `.claude/skills/auto-issues/**`, `.claude/skills/review-pr/**`, `.claude/hooks/review-pr-hint.mjs`, `.claude/rules/*.md`, `docs/process/REVIEW-CHECKLIST.md`, `tools/{auto-wait,neon-review,git-files,merge-pr,pr-status,pr-core,session-core,session-io,notes-for,notes-core,review-hint-core}*`. Việc cần sửa một file trong đó thì dừng và báo `CẦN OWNER` như trên.
- Mọi lần ghi lên PR và Issue (thân, nhãn, comment) nằm trong lượt được giao, trước dòng `AUTO-CHILD`; sau dòng đó không ghi gì tới tin giao việc kế. Người review thứ hai (Neon hay GPT) review head mới ngay sau dòng đó (ADR-0001 phụ lục M17, M20), và bước kiểm sau khi nó chạy coi mọi lần ghi khác lúc đó là GitHub lệch.
- Dòng cuối cùng của mỗi lượt là đúng một dòng `AUTO-CHILD: <thẻ> <kết quả>` theo việc được giao. `<thẻ>` chép đúng thẻ ở dòng `[auto-issues]` của tin nhắn giao việc: `[Issue #<số>]`, `[PR #<số>]` hoặc `[Sổ]`.
```

Brief chờ, là `prompt` khi mở phiên: đoạn chung, rồi `Chưa có việc: trả lời đúng một dòng AUTO-CHILD: SẴN SÀNG rồi dừng.` Dòng này không có thẻ.

Mỗi brief việc mở đầu bằng thẻ của việc đó. Phiên điều phối đọc thẻ ở dòng `AUTO-CHILD` cuối của phiên con để biết nó đã nhận việc nào (§2). Tin nhắn chuyển câu trả lời của Owner cũng mang thẻ của việc đang dở.

### 3.1 Làm một Issue (phiên code, sau `/clear`)

```text
[auto-issues] [Issue #<I>] Làm task, mở PR.
<đoạn chung>
Làm Issue #<I> theo CLAUDE.md "Quy trình một task", ở checkout chính `C:\workspace\Project-2C`:
1. `git switch main`, `git pull --ff-only`, tạo nhánh `task/T-<số>-<slug>`; gắn nhãn `status:in-progress` cho Issue.
2. `node tools/notes-for.mjs <I>`; đọc "Tài liệu cần đọc"; TDD; `pnpm verify` xanh (chạy pnpm từ PowerShell); commit theo pathspec; push.
3. Mở PR theo mẫu: `Closes #<I>`; mục "Ghi chú OPEN liên quan" theo `node tools/notes-for.mjs --diff`; nhãn risk của Issue; nhãn `build-exe` và `build-mac` khi CLAUDE.md đòi (gắn lúc tạo). Thân PR có dòng `Phiên code: <tên> (auto-issues)` đứng riêng một dòng, ngoài khối code: không gạch đầu dòng, không in đậm, không dấu chấm cuối.
4. Không chờ CI, không review.
Dòng cuối: `AUTO-CHILD: [Issue #<I>] PR #<N> @<sha7>` hoặc `AUTO-CHILD: [Issue #<I>] CẦN OWNER — …`.
```

### 3.2 Review (phiên review, sau `/clear`)

Dòng đầu là `review PR #<N>`, để hook gợi ý `review-pr`. Với tin có `[auto-issues]`, hook chỉ gợi ý khi tin có một dòng đúng như vậy (`tools/review-hint-core.mjs`), nên các brief khác và tin chuyển quyết định Owner không bị gợi ý review nhầm. Hook cũng bỏ các khối app chép vào lượt (`<system-reminder>`, `<task-notification>`, `<side-sessions-event>`), nên báo cáo của phiên con, ghi chú `Linked sessions now` và tin lệnh chờ xong không gây gợi ý ở phiên điều phối (#952).

```text
review PR #<N>
[auto-issues] [PR #<N>] Review head <sha7>.
<đoạn chung>
Bạn ở worktree `C:\workspace\Project-2C-review`, context sạch. Chạy skill `review-pr` cho PR #<N> tới hết §4 (đăng một comment REVIEW). Khác với skill (xem review-pr §5, đoạn auto-issues):
- Không merge, kể cả risk:low: phiên điều phối merge.
- Đoạn mở đầu của comment thêm câu `Phiên review: <tên phiên> (auto-issues).`
- Chỗ skill bảo dừng, hỏi Owner (nhãn risk thiếu hoặc lệch, PR đã đóng, diff rỗng): không đăng REVIEW, kết thúc bằng `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
- Trước khi kết luận, đọc các comment `Quyết định Owner (…)` trên PR và Issue. Mục Owner đã quyết là không chặn thì không tính là chặn. Đó là quyết định của Owner, không phải comment review cũ, nên quy tắc ở §0 của skill (không đọc comment review cũ trước khi có kết luận) không cấm việc này.
- CI của head có thể còn chạy hay đã đỏ: review chạy song song với CI (ADR-0001 phụ lục M15). Không chờ CI, không chạy lại `pnpm verify`; CI đỏ không phải mục chặn, CI xanh không phải lý do PASS (review-pr §3, §B). Đọc lại trạng thái CI ngay trước khi đăng comment và ghi vào đoạn mở đầu.
- Head đã có REVIEW và một comment `XIN XEM LẠI` mới hơn (phiên code chỉ sửa thân PR, hay theo quyết định Owner): vẫn review đầy đủ như thường, đăng REVIEW mới nêu đúng head đó.
- Người review thứ hai (ADR-0001 phụ lục M17, M20; review-pr §5, đoạn "Kiểm báo cáo của người review thứ hai"): PR code có <Neon | GPT> review song song. Tự kết luận xong ba trục trước, rồi mới đọc báo cáo của người review thứ hai cho head (`REVIEW-NEON:` hay `REVIEW-GPT:`, comment mới nhất nêu head). Đã có báo cáo thì kiểm nó ngay và đăng một REVIEW cuối, không đăng hai lần; đoạn mở đầu có dòng ``<tên>: đã kiểm <nhãn> `<sha7>` …`` theo tên và nhãn của báo cáo đó. Chưa có thì đăng REVIEW như thường với dòng "<Neon | GPT>: chưa có báo cáo cho `<sha7>`": phiên điều phối gửi báo cáo cho bạn khi nó có. PR chỉ docs: dòng `Neon: không áp dụng (PR chỉ docs)`.
Dòng cuối: `AUTO-CHILD: [PR #<N>] REVIEW PASS @<sha7>`, `AUTO-CHILD: [PR #<N>] REVIEW CHANGES @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.2b Kiểm báo cáo của người review thứ hai (phiên review của REVIEW @`H`, không `/clear`)

Gửi khi REVIEW hợp lệ @`H` chưa là REVIEW cuối và người review thứ hai của `H` đã xong với phát hiện (bảng ở §2). Không có dòng `review PR #<N>`: đây không phải một review mới, nên hook không gợi ý `review-pr` lại. `<tên>`, `<nhãn>`, `<mã>` là `Neon`, `REVIEW-NEON`, `NEON` hay `GPT`, `REVIEW-GPT`, `GPT`, theo nhãn của báo cáo của `H` (dòng ra của `neon --once` mã 0).

```text
[auto-issues] [PR #<N>] Kiểm báo cáo <tên> @<sha7> (<link comment <nhãn>>).
Bạn đã đăng REVIEW @<sha7> của PR này (<link comment REVIEW>); báo cáo của người review thứ hai cho cùng head vừa có: <nhãn>, <n> phát hiện, mã `<mã>-<N>-<k>`. Làm theo review-pr §5, đoạn "Kiểm báo cáo của người review thứ hai", ở worktree `C:\workspace\Project-2C-review`: `git rev-parse HEAD` phải là `<sha40>`, khác thì `git fetch origin` và `git checkout --detach <sha40>`. Đọc thân báo cáo, không chỉ dòng `Phát hiện:` (bộ đếm có thể hụt). Đăng REVIEW cuối cho head đó: một comment REVIEW đầy đủ (mọi mục của REVIEW trước của bạn, cùng các mục <tên> đã kiểm), đoạn mở đầu có câu `Phiên review: <tên phiên> (auto-issues).` và dòng ``<tên>: đã kiểm <nhãn> `<sha7>` …``, kể cả khi REVIEW trước của bạn ghi một tên khác ở dòng `chưa có báo cáo` (head đã chuyển sang GPT). Không gỡ mục chặn nào của mình; CHANGES khi còn ít nhất một mục chặn. Đọc lại trạng thái CI ngay trước khi đăng. Không merge, không sửa file, không commit.
Dòng cuối: `AUTO-CHILD: [PR #<N>] REVIEW PASS @<sha7>`, `AUTO-CHILD: [PR #<N>] REVIEW CHANGES @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.3 CI đỏ (phiên code của PR, không `/clear`)

Gửi khi REVIEW cuối là PASS @`H` và CI đỏ (luật 2). Head mới làm PASS hết giá trị, nên head đó được review lại ở phiên sạch, song song với CI của nó.

```text
[auto-issues] [PR #<N>] CI đỏ @<sha7> ở <tên check>. Ở checkout chính, `gh pr checkout <N>` (về nhánh của PR, kéo head mới nhất). Đọc log (`gh pr checks <N>` cho link của run đỏ, rồi `gh run view <id> --log-failed`), tìm nguyên nhân (superpowers:systematic-debugging), sửa, `pnpm verify`. Check khác của @<sha7> có thể còn chạy: trước khi push, `gh pr checks <N>` lần nữa, check nào vừa đỏ thì sửa luôn trong cùng lần push; check còn chạy thì không chờ. Push. Nếu log cho thấy rõ là lỗi chập chờn: commit rỗng `chore: re-run CI (<lý do>)` rồi push. Không dùng `gh run rerun`: head không đổi thì phiên điều phối không chờ được.
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.4 REVIEW CHANGES (phiên code của PR, không `/clear`)

Gửi ngay khi REVIEW cuối là CHANGES @`H` mà CI xanh hay đang chạy (luật 2), không chờ CI.

```text
[auto-issues] [PR #<N>] `REVIEW: CHANGES` @<sha7> (<link comment>). Ở checkout chính, `gh pr checkout <N>` (về nhánh của PR, kéo head mới nhất). Đọc comment đó. Với mỗi mục [chặn]: kiểm trên code xem mục đó có đúng không, rồi mới sửa. Mục [không chặn] không bắt buộc. Mục chặn mà bạn có bằng chứng là sai: không sửa, ghi lý do kèm bằng chứng trong một comment trên PR. `pnpm verify` xanh; cập nhật thân PR nếu mục "Ghi chú OPEN liên quan" hay phần kiểm tra đổi. PR sửa phát hiện (Issue có mục "Ngân sách"): cập nhật cả ba mục "Test đỏ khi gỡ phần sửa", "Quét cùng mẫu", "Cỡ so ngân sách" theo head mới. Mục chặn vì cỡ vượt 1,5 lần ngân sách: không sửa vặt rồi push (chỉ tách PR hay câu Owner đồng ý mới gỡ được), kết thúc bằng `CẦN OWNER — tách PR hay Owner đồng ý cỡ`.
CI của @<sha7> có thể còn chạy. Trước khi push, `gh pr checks <N>`: check nào đã đỏ thì đọc log (`gh run view <id> --log-failed`) và sửa luôn trong cùng lần push; check còn chạy thì không chờ. Rồi push.
Không file nào phải đổi (mọi mục chặn còn lại chỉ ở thân PR, và không check nào đỏ): sửa thân PR, không commit, không commit rỗng, không push. Đăng một comment trên PR mà dòng đầu đúng như sau, SHA trong dấu backtick:
XIN XEM LẠI: head `<sha7>` (auto-issues).
rồi lý do (đã sửa thân PR theo <link comment REVIEW>). Ghi comment ra file rồi `gh pr comment <N> --body-file <file>`: trong `--body "…"` của Git Bash, cặp backtick quanh SHA thành lệnh con và SHA mất. Phiên review sạch sẽ review lại cùng head; CI không phải chạy lại.
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>`, `AUTO-CHILD: [PR #<N>] XIN XEM LẠI @<sha7>` (head không đổi), `AUTO-CHILD: [PR #<N>] KHÔNG ĐỒNG Ý — <mục>: <lý do>` (khi có mục chặn không sửa; phần sửa được vẫn push), hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.4b CHANGES và CI đỏ: tin gộp (phiên code của PR, không `/clear`)

Gửi khi REVIEW cuối là CHANGES @`H` và CI đỏ (luật 2), kể cả khi CI đỏ lúc review còn chạy hay REVIEW của `H` chưa là REVIEW cuối, và phiên điều phối đã chờ REVIEW cuối (luật 3). Một tin, một lần push:

```text
[auto-issues] [PR #<N>] `REVIEW: CHANGES` @<sha7> (<link comment>) và CI đỏ @<sha7> ở <tên check>. Sửa cả hai, rồi push một lần.
<thân §3.3 từ "Ở checkout chính" tới hết câu "Không dùng `gh run rerun` …": bỏ phần thẻ và "CI đỏ @<sha7> ở <tên check>." ở đầu, bỏ dòng "Dòng cuối">
<thân §3.4 từ "Đọc comment đó." tới hết câu "Rồi push.": bỏ phần thẻ và câu "Ở checkout chính …" ở đầu (đã có ở trên), bỏ đoạn "Không file nào phải đổi … CI không phải chạy lại." và dòng "Dòng cuối">
CI đỏ nên head phải đổi: không dùng `XIN XEM LẠI` ở tin này. Mục chặn chỉ ở thân PR và CI chỉ chập chờn (không file nào đổi): sửa thân PR, rồi commit rỗng `chore: re-run CI (<lý do>)` và push.
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>`, `AUTO-CHILD: [PR #<N>] KHÔNG ĐỒNG Ý — <mục>: <lý do>`, hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.5 PR sổ (`docs-ses`, sau `/clear`)

```text
[auto-issues] [PR #<N>] Viết PR sổ cho review của PR #<N>.
<đoạn chung>
PR #<N> của Issue #<I> (T-<số>) đã merge (`<sha7>` trên `main`). Viết PR sổ cho review của PR này, như PR #940:
- Đọc mọi comment REVIEW của PR #<N> trên GitHub, mọi vòng (`gh pr view <N> --json comments`; bạn không viết REVIEW nào). Lấy ghi chú không chặn của tất cả, như sổ đã ghi cho nhóm review #917, kể cả mục ghi `nguồn: Neon (NEON-<N>-<k>)` hay `nguồn: GPT (GPT-<N>-<k>)` của REVIEW cuối (ADR-0001 phụ lục M17, M20): ghi như mọi ghi chú, nhãn đích theo đề xuất của REVIEW. Dòng của mục "## Neon" hay "## GPT" (phát hiện sai hay không kiểm được) không vào sổ. Comment `REVIEW-NEON:` hay `REVIEW-GPT:` không phải REVIEW: không lấy mục từ nó.
- Worktree riêng: `git -C C:/workspace/Project-2C fetch origin`, rồi `git -C C:/workspace/Project-2C worktree add ../Project-2C-notes-<N> -b docs/T-<số>-review-notes-<N> origin/main`. Làm trong đó, không làm ở worktree review hay checkout chính.
- Chỉ sửa `docs/state/review-notes.md`, theo đoạn đầu của sổ:
  - ghi chú không chặn mới vào OPEN. Đối chiếu sổ trước khi ghi một mục là MỚI; mỗi mục nêu ít nhất một đường dẫn file trong backtick. Gắn nhãn đích theo đề xuất của comment REVIEW (skill `review-pr` §4; luật ở đầu mục OPEN của sổ, ADR-0001 phụ lục M14). Comment thiếu đề xuất thì tự chọn theo ba bậc của `review-pr` §4: Issue đang mở phụ trách file đó → `[T-… #…]`; việc dự kiến cùng loại trong spec → `[<tên việc>]`; Issue dọn sổ cùng loại → `[DS-…]`;
  - <khi có comment `Quyết định Owner (…): DS mới cho review PR #<N>`: dòng "Quyết định Owner về DS mới: <trích nguyên văn> (<link comment>). Mục `đích: DS mới` của comment REVIEW: Owner chọn nhãn có sẵn (phần `thay` của mục đó) thì gắn đúng nhãn đó. Owner chọn DS mới thì vẫn xét ba bậc của `review-pr` §4 trước, như PR sổ #1470: bậc nào cho một nhãn có sẵn khác phần `thay` của mục (như `[đóng phase]` của #1469) thì gắn nhãn đó, không thêm tên DS vào danh sách tên đích, và ghi lý do ở thân PR sổ; nhãn ở phần `thay` thì không gắn, vì Owner đã không chọn nó. Không bậc nào cho nhãn thì gắn tên DS Owner chọn và thêm tên đó vào danh sách tên đích ở đầu mục OPEN của sổ, như DS-15 (loại, ngày, câu Owner chọn, link comment)."; không có thì bỏ gạch này>
  - mục mà không DS nào cùng loại và quyết định trên không phủ (ghi chú của vòng review trước, hay đề xuất không theo dạng `đích: DS mới`) → `CẦN OWNER` (đề xuất một DS mới, nêu loại);
  - mục thân PR #<N> ghi "đã sửa" chuyển sang RESOLVED.
- PR: tiêu đề `docs: record the notes of the PR <N> review (T-<số>)`; thân `Refs #<I>` và các phần như #940; nhãn `type:task`, `risk:low`. Không merge.
- Không có gì để ghi thì không mở PR.
Dòng cuối: `AUTO-CHILD: [PR #<N>] PR SỔ #<L>`, `AUTO-CHILD: [PR #<N>] SỔ KHÔNG ĐỔI` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.6 Đề xuất gom sổ (`docs-ses`, sau `/clear`)

```text
[auto-issues] [Sổ] Hàng đợi đã xong; đề xuất gom sổ.
<đoạn chung>
`git -C C:/workspace/Project-2C pull --ff-only`, rồi đọc mục OPEN của `docs/state/review-notes.md` và đề xuất gom thành Issue, như đợt 01/11 (Issue #930…#935, PR #936). Gom theo nhãn đích (đầu mục OPEN của sổ): mục nhãn `[T-… #…]` của Issue đang mở đã có chỗ; mục mang nhãn một việc dự kiến của spec (`[A6]`, `[G-02]`, `[vỏ app]`…, ngoài DS) nằm trong việc đó, làm khi Owner bảo ra Issue của việc đó; còn lại (nhãn `[DS-…]`, hay nhãn của Issue đã đóng) đề xuất gom thành Issue theo nhãn. Không còn mục nào cần Issue mới thì coi là sổ trống. Đề xuất gồm:
- nhóm theo vùng file và cỡ (mỗi Issue ≤ ~400 dòng code sản phẩm, ≤ ~800 dòng tổng diff); thứ tự, "Bị chặn bởi", nhãn risk;
- chỉ ra mục nên đề nghị Owner chọn không sửa (ACCEPTED), và mục chạm cổng G1–G7.
Chưa tạo Issue, chưa sửa file. Trả lời bằng một bảng, mỗi Issue một hàng: tiêu đề, các mục sổ theo số dòng, file, cỡ ước lượng, risk.
Dòng cuối: `AUTO-CHILD: [Sổ] ĐỀ XUẤT <n> ISSUE`, `AUTO-CHILD: [Sổ] SỔ TRỐNG` hoặc `AUTO-CHILD: [Sổ] CẦN OWNER — …`.
```

### 3.7 Tạo Issue đã duyệt (`docs-ses`, cùng phiên với 3.6, không `/clear`)

```text
[auto-issues] [Sổ] Owner duyệt đề xuất<; sửa: …>. Tạo các Issue theo `docs/agents/issue-tracker.md` (mẫu Task, skill `to-tickets`; milestone đang mở; nhãn `type:task`, `risk:*`, `ready-for-agent`; số T- kế tiếp). Rồi mở PR gắn nhãn sổ như PR #936: worktree riêng `Project-2C-notes-tags` từ `origin/main`; chỉ sửa `docs/state/review-notes.md`; tiêu đề theo kiểu PR #936 (`docs: tag the … review notes with T-<a> to T-<b>`); nhãn `type:task`, `risk:low`. Không merge.
Dòng cuối: `AUTO-CHILD: [Sổ] PR NHÃN #<L>; Issue #<a>…#<b>` hoặc `AUTO-CHILD: [Sổ] CẦN OWNER — …`.
```

### 3.8 `main` đi trước (phiên code của PR, không `/clear`)

Gửi khi `merge-pr` từ chối vì `main` có commit code sau bản CI đã test (§4). Không dùng `gh pr update-branch`: lệnh đó thêm merge commit vào nhánh trên GitHub, còn nhánh local trong checkout chính vẫn ở head cũ, nên lần merge sau `merge-pr` giữ nhánh local và báo dọn chưa xong.

```text
[auto-issues] [PR #<N>] `main` có commit code sau bản CI đã test, nên `merge-pr` từ chối. Ở checkout chính: `gh pr checkout <N>` (về nhánh của PR, kéo head mới nhất), `git fetch origin`, `git merge --no-edit origin/main` (không rebase, không force-push), sửa xung đột nếu có, `pnpm verify` xanh (chạy pnpm từ PowerShell), push; chạy lại `node tools/notes-for.mjs --diff`, cập nhật mục "Ghi chú OPEN liên quan" của thân PR nếu đổi. Không dùng `gh pr update-branch`: nhánh local phải trùng head trên GitHub thì `merge-pr` mới dọn được nhánh sau khi merge.
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

## 4. Merge

Chỉ phiên điều phối merge, luôn bằng `node tools/merge-pr.mjs`. Lệnh chạy từ `C:/workspace/Project-2C-auto`, sau khi đưa worktree đó về `origin/main` mới nhất: `git -C C:/workspace/Project-2C fetch origin`, rồi `git -C C:/workspace/Project-2C-auto checkout --detach origin/main`. Như vậy cổng merge là bản đã duyệt trên `main`. Trước khi merge, phiên code của PR phải đang rảnh, tức không còn push.

- **PR chạm file trong rào "không tự sửa"** (đầu skill; xem bằng `gh pr diff <N> --name-only`): không merge, hỏi Owner (§5). Owner review và merge theo cách thường.
- **PR task:** chỉ trên REVIEW cuối PASS của head (§2; PR code: người review thứ hai đã xong), `node tools/merge-pr.mjs <N>`, thêm `--owner` khi mức là med / high (theo nhãn `risk:*`, hoặc mức đã nâng trong REVIEW). `--owner` dùng quyền pipeline của M11, và để lại comment "Merged on Owner request". Với PR code của pipeline, `merge-pr` tự chặn khi `REVIEW: PASS` mới nhất chưa là REVIEW cuối (M17, M20); dòng `second` của `pr-status` nêu báo cáo của người review thứ hai cho head (`REVIEW-NEON` hay `REVIEW-GPT`) và REVIEW cuối.
- **PR chỉ sửa `docs/state/review-notes.md`** (PR sổ, PR gắn nhãn sổ): merge ngay bằng `node tools/merge-pr.mjs <L>`, không cần REVIEW (T-215). PR đó sửa thêm file khác thì không merge, hỏi Owner.
- **`merge-pr` từ chối:**
  - `main` có commit code sau bản CI đã test: gửi §3.8 cho phiên code của PR (`coding-ses`, không `/clear`; phiên đó không còn thì theo gạch "Việc tiếp của cùng PR"), lệnh chờ `fix <N> --not <H> --timeout 15`. Head đổi, nên bảng ở §2 giao review lại ở phiên sạch, song song với CI của head mới.
  - Thiếu nhãn `build-exe`: `gh pr edit <N> --add-label build-exe`, rồi đóng, mở lại PR và chờ CI như dưới. Head không đổi nên PASS vẫn còn giá trị.
  - Thiếu nhãn `build-mac`: `gh pr edit <N> --add-label build-mac`. Gắn nhãn là `macos.yml` build ngay, không đóng / mở lại PR; head không đổi nên PASS vẫn còn giá trị. Lệnh chờ: `sleep --timeout 1`, để GitHub kịp tạo run của nhãn (`ci` đặt ngay có thể báo xanh theo các check cũ). Nhịp sau, check Mac đang chạy trên head nên bảng ở §2 ra hàng "PASS, CI đang chạy" (`ci <N>` không `--since` chờ mọi run của head xong, kể cả run `macos.yml`), rồi hàng merge. Không dùng `ci --since`: nó chỉ nhận run của `ci.yml`. Thiếu cả hai nhãn: gắn cả hai, rồi làm như dòng `build-exe` (`ci --since` vẫn chờ run `macos.yml` đang chạy).
  - Head chưa có check Mac (`no Build macOS app (Apple chip) check`): GitHub chưa tạo run của nhãn, chờ `sleep --timeout 1` như dòng trên. Run Mac của head chỉ có bản bị bỏ qua (`was only skipped`): `gh pr edit <N> --remove-label build-mac`, rồi `gh pr edit <N> --add-label build-mac`, và chờ như dòng trên. Đóng / mở lại PR không build bản Mac.
  - CI không ghi notice `Tested base`: đóng, mở lại PR và chờ CI như dưới.
  - `REVIEW chưa qua bước kiểm của người review thứ hai (ADR-0001 M17, M20, M22)`: bảng ở §2 lẽ ra chưa ra hàng merge. Đọc lại trạng thái một lần; vẫn vậy thì hỏi Owner.
  - Đóng, mở lại PR và chờ CI: `gh pr close <N>`; `gh pr view <N> --json closedAt --jq .closedAt` cho mốc `T`, giờ của GitHub (đọc trước khi mở lại); `gh pr reopen <N>`; rồi lệnh nền `node tools/auto-wait.mjs ci <N> --since <T> --timeout 15`. PR mở lại vẫn giữ các check cũ đã xong tới khi GitHub tạo workflow run mới; `--since` chờ một run tạo từ mốc `T` trở đi, nên `ci` không báo xong theo run cũ.
  - Lý do khác: hỏi Owner.
- **Head của PR kẹt:** `fix <N> --not <H>` (hay `ci <N> --not <H>`) ra mã 3 `PR head stale: branch at <X>` khi nhánh của PR trên GitHub đã ở `X` được 3 phút mà head của PR vẫn là `H`. GitHub đã lỡ sự kiện push (`synchronize`), nên head không đổi và CI không chạy cho tới khi PR được mở lại (PR #1070). `gh pr close <N>`, rồi `gh pr reopen <N>`; lệnh chờ `sleep --timeout 1`. Mở lại thì head của PR thành `X`, chưa có check nào của lần trước, nên nhịp sau bảng ở §2 giao review `X` ở phiên sạch, song song với CI của `X`.
- `merge-pr` tự dọn: về `main`, xóa nhánh, gỡ worktree `Project-2C-notes-<N>`. Dọn báo lỗi thì hỏi Owner.
- **Không bao giờ:** `--no-verify`; merge khi CI chưa xanh; bật auto-merge; merge PR chạm file trong rào "không tự sửa".

## 5. Hỏi Owner

**Khi nào hỏi:**
- phiên con báo `CẦN OWNER` hoặc `KHÔNG ĐỒNG Ý`;
- PR tới bước merge mà chạm file trong rào "không tự sửa" (§4);
- `merge-pr` từ chối vì lý do ngoài §4; lệnh chờ ra mã 3 mà không rõ cách xử lý;
- `/clear` bị từ chối (§2, "Chọn và `/clear` phiên con");
- phiên con dừng hai lần không có dòng `AUTO-CHILD`; kết quả phiên con báo mà GitHub vẫn không thấy sau khi đã nhắc;
- chờ cho cùng một việc tới 60 phút mà không có gì đổi (§2, "Chờ");
- xác nhận hàng đợi ở lượt đầu; duyệt đề xuất gom sổ (§6);
- PR task vừa merge mà comment REVIEW mới nhất đề xuất DS mới (§2, "DS mới lúc merge" ở dưới);
- người review thứ hai lỗi (ở dưới); còn lần chạy dở của người review thứ hai ở kiểm đầu (§1).

**Người review thứ hai lỗi** (M17, M20: lỗi không tự hết thì dừng, hỏi Owner): `neon --once` mã 1 cho head `H` của PR code, hay `start` từ chối vì lý do khác `busy`, hay `start --reviewer gpt` của hàng "Chuyển GPT" từ chối (kể cả `busy`).

1. Câu hỏi trích nguyên văn dòng của `node tools/neon-review.mjs status <N>` (như `NEON #<N> @<sha7>: failed: GitHub lệch: …`, `GPT #<N> @<sha7>: failed: soát log: …`, `failed: tự khai thiếu hay sai: …`, `failed: agy exit 1: …`) hay dòng của `start`, và nêu thư mục của lần chạy ở gốc của người review đó: `C:\workspace\neon-review\pr-<N>-<sha7>\` hay `C:\workspace\gpt-review\pr-<N>-<sha7>\` (báo cáo, probe ở `out\`), log ở `own\pr-<N>-<sha7>.worker\` của cùng gốc.
2. Phương án: "Chạy lại <tên> cho head này" / "Dừng pipeline", với `<tên>` là người review của lần chạy lỗi (đầu dòng `status`: `NEON` là Neon, `GPT` là GPT). Hai trường hợp `<tên>` là GPT dù dòng nêu Neon: `start --reviewer gpt` của hàng "Chuyển GPT" từ chối, và dòng `NEON #<N> @<sha7>: stopped` của head hiện tại (lần chạy Neon đã dừng để chuyển mà GPT chưa chạy được; pipeline chỉ dừng lần chạy Neon của head hiện tại để chuyển). Lý do là `GitHub lệch` hay `soát log` (có thể người review thứ hai đã ghi lên GitHub dưới tài khoản Owner, hay đọc ngoài thư mục chạy): "Dừng pipeline" là phương án đề xuất, câu hỏi nói rõ điều đó; lý do khác: "Chạy lại" là đề xuất.
3. Owner chọn chạy lại:
   - Đăng comment quyết định như "Cách hỏi". Dòng đầu đúng là ``Quyết định Owner (<dd/mm/yyyy>): Chạy lại <tên> cho head `<sha7>` ``, `<tên>` là `Neon` hay `GPT` như phương án, rồi câu trả lời nguyên văn. Bước kiểm sau chạy bỏ qua comment `Quyết định Owner (…)`.
   - Trong `C:/workspace/Project-2C-auto`: `node tools/neon-review.mjs stop <N>`. Lần chạy mà tiến trình nền đã chết vẫn ghi `running` trong file trạng thái, và `agy` hay `codex` của nó có thể còn chạy: không dừng thì `start` báo `busy` vì chính nó.
   - Rồi `node tools/neon-review.mjs start <N>` (Neon) hay `node tools/neon-review.mjs start <N> --reviewer gpt` (GPT), theo `<tên>` của comment. Lần chạy lỗi của cùng head, cùng gốc, được dời sang `pr-<N>-<sha7>-<k>`, giữ để xem. Lệnh chờ: `neon <N> --timeout 15`.
   - `start` báo `busy` vì PR khác: không hỏi lại. Lần chạy lỗi chưa được dời, nên `neon --once` vẫn ra mã 1. Comment quyết định làm hàng "Chạy lại chờ lượt" của §2 khớp trước hàng "người review thứ hai lỗi": mỗi nhịp `stop` + `start` lại, `busy` thì chờ `sleep --timeout 5` (Owner quyết 05/12/2026, G1 của T-557).
   - Quyết định chỉ áp cho lần lỗi nó trả lời. Khi `start` chạy được, lần chạy mới bắt đầu sau comment, nên nó lỗi thì hỏi lại. `start` từ chối vì lý do khác thì hỏi lại với dòng mới.

**PR của pipeline làm tay** (Owner quyết 05/12/2026, G1 của T-557 #1671: "Chờ báo cáo rồi đăng"; M20 "Phạm vi" gồm cả các PR này). Pipeline dừng giữa một PR code mà Owner không gõ lại `/goal` (như #1630 ngày 30/11): Owner làm tiếp PR đó ở phiên thường, khi pipeline không chạy. `merge-pr` vẫn chặn PR có dòng `Phiên code: … (auto-issues)` tới khi có REVIEW cuối (M17, M20), không nới.

1. Người review thứ hai cho head `H` của PR, trong `C:/workspace/Project-2C-auto` đã về `origin/main` (như §4), ở máy đã dựng Neon và Codex (§1). Người review của mỗi head mới là Neon, trừ khi Owner chọn GPT; Neon hết hạn mức lâu thì mã 4 của `auto-wait` ở gạch mã 2 dưới chuyển sang GPT. Không suy người review của head mới từ `status <N>`: lệnh chỉ đọc lần chạy của head hiện tại, nên head mới của PR đã chuyển GPT ở head trước vẫn ra `NEON #<N> @<sha7>: none`. Xem `node tools/neon-review.mjs status <N>`:
   - mã 4 (`none`, `H` chưa có lần chạy trên máy, kể cả head mới sau mỗi lần push): `stop <N>` (lần chạy của head cũ nếu còn), rồi `start <N>` (Neon), hay `start <N> --reviewer gpt` khi Owner chọn GPT. `start` báo `busy`: chờ lần chạy kia xong, rồi chạy lại;
   - mã 2 (đang chạy hay chờ hạn mức): để nó chạy, trừ khi `node tools/auto-wait.mjs neon <N> --once` ra mã 4 (Neon chờ hạn mức mở lại cách quá 2 phút): khi đó `stop <N> && start <N> --reviewer gpt` trong một lệnh; mã 0 (báo cáo đã đăng): không chạy lại.
2. Trong lúc người review thứ hai của head chạy, không ai ghi lên PR hay Issue (thân, nhãn, comment). Bước kiểm sau chạy coi đó là GitHub lệch, trừ `XIN XEM LẠI` và `Quyết định Owner (…)`.
3. Review ở phiên sạch theo `review-pr` §5, đoạn "PR của pipeline làm tay". Phiên review đăng một REVIEW sau khi báo cáo của người review thứ hai cho head đã có và đã được kiểm. Không cần dòng `Phiên review: … (auto-issues)`.
4. Người review thứ hai lỗi (`node tools/neon-review.mjs status <N>` ra `failed`): Owner chọn chạy lại (bước 1) hay thôi.
5. Merge khi Owner bảo: `node tools/merge-pr.mjs <N> --owner`.

**DS mới lúc merge** (Owner quyết 26/11/2026, T-513 #1520). Trước đây phiên viết PR sổ đọc hết REVIEW rồi mới dừng `CẦN OWNER` để hỏi tên DS (đợt 25/11: PR #1511, #1513). Nay phiên điều phối hỏi ngay sau khi merge, trước khi giao §3.5:

1. Đọc comment REVIEW mới nhất của `N`: `gh pr view <N> --json comments --jq '[.comments[] | select(.body | startswith("REVIEW:"))] | last | .body'`. Lấy mọi dòng có `đích: DS mới — <loại>` (dạng cố định của `review-pr` §4), cùng phần `thay: [<nhãn>]` nếu có. Chỉ REVIEW mới nhất tính. Ghi chú còn đúng ở head thường được REVIEW đó tìm lại (PR #1507: năm mục DS mới của vòng `665b2c8` có lại ở PASS `fe0d02a`); mục chỉ có ở vòng trước thì §3.5 vẫn để `CẦN OWNER`.
2. Số kế tiếp: trong `C:/workspace/Project-2C-auto` (đã về `origin/main` lúc merge), số lớn nhất của `DS-<n>` ở dòng danh sách tên đích đầu mục OPEN của `docs/state/review-notes.md`, cộng 1. Đề xuất cùng loại thì chung một số; khác loại thì số liền nhau.
3. Hỏi một lần, mỗi loại một câu trong cùng `AskUserQuestion` (cách hỏi ở dưới): trích dòng của REVIEW kèm link; phương án "DS-<n> mới — <loại> (đề xuất)", "<nhãn thay>" khi REVIEW nêu, "Dừng pipeline".
4. Owner chọn một nhãn ở mọi câu: đăng comment lên `N` mà dòng đầu đúng là `Quyết định Owner (<dd/mm/yyyy>): DS mới cho review PR #<N>`, rồi câu trả lời nguyên văn. Comment này chặn hàng của §2 khớp lần nữa (nhịp thừa, sau nén context). Owner chọn "Dừng pipeline", dù chỉ ở một câu: không đăng comment này, làm theo bước 4 của "Cách hỏi"; lần chạy sau hàng của §2 khớp lại và hỏi lại.
5. Làm tiếp nhịp: §3.5 mang quyết định.

**Cách hỏi:**

1. `PushNotification` một dòng nói việc cần quyết, ví dụ "auto-issues: PR #945 cần anh quyết, spec mâu thuẫn ở §2". Anh đang xem thì app tự bỏ qua.
2. `AskUserQuestion`:
   - câu hỏi tự đủ nghĩa: Issue / PR, câu hỏi của phiên con trích nguyên văn, link comment;
   - 2–4 phương án, phương án đề xuất đứng đầu;
   - luôn có phương án "Dừng pipeline".
3. Khi Owner trả lời:
   - đăng comment `Quyết định Owner (<dd/mm/yyyy>): …` lên PR (chưa có PR thì lên Issue), trích nguyên văn câu trả lời, như các comment trên PR #939;
   - gửi câu trả lời về phiên con bằng `SendMessage`, mở đầu bằng `[auto-issues] <thẻ của việc đang dở> Quyết định Owner: …`;
   - nếu Owner bác một mục chặn của `REVIEW: CHANGES`, và từ lần review đó tới giờ head chưa đổi: tin gửi phiên code thêm yêu cầu sửa các mục chặn còn lại rồi push; không còn file nào phải đổi thì không commit rỗng, mà đăng comment `XIN XEM LẠI` như §3.4, bằng `--body-file` (lý do: link comment quyết định), và trả lời `AUTO-CHILD: [PR #<N>] XIN XEM LẠI @<sha7>`. Lệnh chờ `fix <N> --not <H> --timeout 15`. Head mới hay comment đó đều làm `H` cần review lại, nên bảng ở §2 giao review ở phiên sạch, song song với CI. Không có cả hai thì nhịp sau lại gửi §3.4 trên cùng CHANGES;
   - làm tiếp nhịp.
4. Owner chọn dừng: `TaskStop` lệnh chờ đang chạy, rồi in `AUTO: DỪNG — Owner dừng ở <bước>` (§7).

## 6. Hết hàng đợi: sổ → Issue

Bảng này nối tiếp hàng "Hết hàng đợi" của §2. Các hàng đầu của §2 vẫn áp dụng trước: đã in dòng kết thúc, `CẦN OWNER`, phiên con đang chạy, nhắc khi thiếu dòng `AUTO-CHILD`.

| Trạng thái | Bước | Lệnh chờ |
|---|---|---|
| `docs-ses` không có dòng `AUTO-CHILD` cuối mang thẻ `[Sổ]` | `/clear` `docs-ses`, gửi §3.6 | `sleep --timeout 5` |
| `[Sổ] SỔ TRỐNG` | §7, dòng kết thúc XONG | — |
| `[Sổ] ĐỀ XUẤT <n> ISSUE`, sau dòng đó chưa có tin nhắn nào của phiên điều phối | Hỏi Owner (§5) như dưới; duyệt thì gửi §3.7 cho cùng phiên, không `/clear` | `sleep --timeout 5` |
| `[Sổ] PR NHÃN #<L>`, PR `<L>` đang mở | Kiểm rồi merge (§4), như dưới | — |
| `[Sổ] PR NHÃN #<L>`, PR `<L>` đã merge | §7, dòng kết thúc XONG | — |

- **Câu hỏi duyệt đề xuất:**
  - nội dung: tóm tắt số Issue, tên ngắn, cỡ; nói rõ đề xuất đầy đủ nằm ở phiên `docs-ses`;
  - phương án: Duyệt / Dừng; Owner sửa qua "Other".
- **Lấy số PR gắn nhãn:** `<L>` lấy từ dòng `AUTO-CHILD`, không chờ theo tiêu đề. PR gắn nhãn của các đợt trước có cùng kiểu tiêu đề và đã merge, nên `title` sẽ ra ngay bằng PR cũ.
- **Kiểm trước khi merge:** `node tools/pr-status.mjs <L>` phải cho thấy PR đang mở và chỉ sửa `docs/state/review-notes.md`.
- Việc của §6 không để dấu trên GitHub trước khi có PR gắn nhãn. Vì vậy lệnh chờ là `sleep --timeout 5`, không trông vào tin báo của phiên con: app có thể giữ tin đó (§2, "Chờ"). Mỗi lần `sleep` xong là một nhịp như thường: đọc `list_sessions` / `list_events`, thấy dòng `AUTO-CHILD` mới thì làm tiếp; phiên con còn chạy thì đặt lại `sleep --timeout 5`.

## 7. Kết thúc và chạy tiếp

- **Xong §6:** in bảng tóm tắt đợt chạy:
  - mỗi Issue: PR, số vòng review, mức, PR sổ;
  - các Issue mới tạo;
  - quyết định Owner trong đợt.

  Rồi in dòng `AUTO: XONG` ở cuối lượt.
- **In `AUTO: DỪNG — <lý do>`** khi: kiểm đầu sai, Owner chọn dừng, không mở được phiên con, hoặc gặp lỗi không tự xử được.
- **Trước khi in một trong hai dòng kết thúc**, ở bất kỳ chỗ nào: `TaskStop` lệnh chờ đang chạy. Lượt kết thúc mà còn việc nền thì `/goal` không đánh giá lượt đó, và khi việc nền xong, app mở một lượt mới.
- **Sau dòng kết thúc:** lượt nào tới sau đó trong cùng đợt (lệnh nền xong muộn, nhắc của `/goal`, tin của phiên con) không làm nhịp, chỉ in lại đúng dòng kết thúc đó. `/goal` mới do Owner gõ, kể cả ngay sau dòng kết thúc, là một đợt mới: làm lại từ §1.
- **Chỉ in hai dòng mốc này khi thật sự kết thúc.** Khi cần nhắc tới chúng, viết khác đi (ví dụ "dòng kết thúc"), để `/goal` không dừng nhầm.
- **Chạy tiếp** sau khi context bị nén, phiên được mở lại, hay Owner gõ lại `/goal`: đọc lại file skill này, rồi làm một nhịp như thường. Người review cho head mới theo hai luật của "Người review thứ hai" (đầu skill): `/goal` do Owner gõ là đợt mới (luật 1); nhịp tự động sau khi nén context đi theo luật 2.
  - Thiếu phiên con: lượt do Owner gõ thì mở lại theo §1 bước 3; lượt tự động thì in `AUTO: DỪNG — thiếu phiên con <tên>, gõ lại /goal`.
  - Không dùng phiên con của một phiên điều phối khác, vì không `/clear` được.

## 8. Phiên điều phối không làm

- Không sửa file, không commit, không review. Không chạy `pnpm` ở checkout chính khi phiên code đang làm việc ở đó.
- Không gọi `agy` hay `codex` trực tiếp (kể cả `codex --version`: §1 chỉ tìm đường dẫn), không đọc log của Codex, không đọc hay kiểm phát hiện của người review thứ hai: Neon và GPT chỉ qua `node tools/neon-review.mjs start|status|stop` (M17, M20), phát hiện do phiên review kiểm (§3.2, §3.2b).
- Không đổi nhánh của checkout chính; `merge-pr` làm phần đó sau khi merge.
- Không mở phiên con nào ngoài 3 phiên trên (`coding-ses`, `review-ses`, `docs-ses`). Không lưu trữ hay xóa phiên con.
- Không ghi HANDOFF; Owner chạy `/handoff` khi rời máy. Quyết định Owner nằm ở comment trên PR / Issue.
