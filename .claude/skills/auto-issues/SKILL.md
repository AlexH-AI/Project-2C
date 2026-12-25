---
name: auto-issues
description: Run the Project-2C Issue queue unattended (ADR-0001 M11, M15, M17, M18, M20, M23, M25). An orchestrating session kept going by /goal opens three child sessions (coding-ses, review-ses, docs-ses), asks tools/pipeline-next.mjs for the one next step of each beat, gives Issues, reviews and fixes to the children while CI and a second reviewer (Neon or GPT) run beside them, merges at any risk on a final REVIEW PASS with green CI, and ends the batch with one review notes PR and the Issues the Owner approves. Use when the Owner's /goal or message names auto-issues.
---

# Pipeline auto-issues (ADR-0001 phụ lục M11, M15, M17, M18, M20, M23, M25)

Một **phiên điều phối** chạy hàng đợi Issue, mỗi lần một Issue, qua **3 phiên con** thật trong sidebar (M18). Nó giao việc, chờ, đọc trạng thái từ GitHub, merge và hỏi Owner; không viết code, không review, không sửa file. Bước của mỗi nhịp do `node tools/pipeline-next.mjs auto` quyết (M25; §2).

| Phiên | Thư mục | Việc |
|---|---|---|
| điều phối (Owner mở) | `C:\workspace\Project-2C` | giao việc, chờ, merge, hỏi Owner |
| `coding-ses` | `C:\workspace\Project-2C` (checkout chính) | làm Issue (kể cả Issue chỉ sửa docs), sửa theo CI đỏ / `REVIEW: CHANGES` / `main` đi trước, test, push PR |
| `review-ses` | `C:\workspace\Project-2C-review` | `review-pr` mỗi head, kiểm báo cáo của người review thứ hai thành REVIEW cuối |
| `docs-ses` | `C:\workspace\Project-2C`, không đổi nhánh, không commit ở đó; PR sổ làm trong worktree riêng | chỉ cuối đợt: gom sổ, đề xuất và tạo Issue, một PR sổ |

- Phiên con chạy lần lượt, không bao giờ hai phiên cùng chạy. CI và người review thứ hai (tiến trình nền) chạy song song với phiên con. Pipeline không dùng worktree `Project-2C-review-2`.
- **Worktree `C:\workspace\Project-2C-auto`**, detached ở `origin/main`, chỉ đọc, không cần `pnpm install`: phiên điều phối chạy mọi `tools/*.mjs` từ đây. Checkout chính có thể đang bị phiên code sửa, và lúc merge còn ở nhánh của PR: chạy `merge-pr` từ đó thì cổng merge là bản chưa merge của chính PR.
- **Người review thứ hai** (M17, M20) là lần chạy `tools/neon-review.mjs` cho mỗi head của PR code; PR chỉ docs và PR sổ không có. Mặc định Neon; GPT cho cả đợt khi `/goal` có câu "Người review thứ hai: GPT.". Neon hết hạn mức mà mở lại cách quá 2 phút thì lệnh ra `switch-gpt`: head đó và phần còn lại của đợt dùng GPT, đợt sau về Neon. GPT hết hạn mức thì chờ, không trần. "Neon" trong mẫu giao việc đọc là người review thứ hai của head, trừ khi câu nêu riêng.
- **REVIEW cuối** của head `H` là REVIEW hợp lệ mới nhất của `H` khi một trong ba điều đúng: PR chỉ docs; báo cáo của `H` (`REVIEW-NEON:` hay `REVIEW-GPT:`) ghi `Phát hiện: 0`; REVIEW đó đăng sau báo cáo và có dòng ``<tên>: đã kiểm <nhãn> `<sha7 của H>` …`` đúng tên, nhãn của báo cáo. Có `XIN XEM LẠI` cho `H` mới hơn thì REVIEW đó hết hợp lệ.

Owner chuẩn bị, gõ `/goal`, chạy tiếp sau khi dừng: [owner-chay.md](references/owner-chay.md).

## Quyền và rào

Pipeline có hai quyền riêng (M11):
- merge PR mọi mức risk do pipeline làm ra (`merge-pr --owner`);
- lặp review tới PASS, không trần.

Mọi quy tắc khác của `CLAUDE.md` giữ nguyên: quy trình một task, review phiên sạch bằng `review-pr`, merge qua `tools/merge-pr.mjs`, cổng G1–G7.

**Rào "không tự sửa".** Pipeline merge PR mà Owner không xem, nên nó không tự sửa chính nó, cổng merge, cổng review hay luật chung của các cổng đó. Issue hay PR chạm một file dưới đây do Owner làm, review và merge theo cách thường (§1, §4). Danh sách trong code: `FENCE` của `tools/pipeline-next-core.mjs`; đổi thì đổi cả hai nơi, §3.0 và rào của `agy-issues`. So đường dẫn không phân biệt hoa thường, như Windows mở file.
- pipeline: `.claude/skills/auto-issues/**`, `.agents/skills/agy-issues/**` (pipeline của Neon), `tools/auto-wait*`, `tools/pipeline-next*`, `tools/neon-review*` (gồm khuôn prompt `tools/neon-review-prompt.txt`), `tools/git-files*` (`gitEnv`, môi trường của mọi lệnh `git` của `neon-review`);
- cổng merge, tức công cụ phiên điều phối chạy cùng các module chúng import: `tools/merge-pr*`, `tools/pr-status*`, `tools/pr-core*`, `tools/session-core*`, `tools/session-io*`;
- cổng review, tức những gì phiên review chạy hay đọc làm luật: `.claude/skills/review-pr/**`, `.claude/skills/code-review/**` (cả hai ở mọi thư mục con, như `packages/db/.claude/skills/…`: Claude Code nạp khi đọc file ở đó) và `.claude/commands/code-review.md` (`review-pr` gọi `code-review`; skill cùng tên trong repo chạy thay skill có sẵn), `REVIEW.md` ở gốc repo (`/code-review` có sẵn làm theo), `docs/process/REVIEW-CHECKLIST.md`, `.claude/rules/**` (cả thư mục con: Claude Code tự nạp), `tools/notes-for*`, `tools/notes-core*`, `tools/notes-collect*`, `tools/review-hint-core*` (hook gợi ý review gọi), `tools/size-report*` (`classifyFile`, thước đo cỡ PR sửa phát hiện);
- luật chung và cấu hình mọi phiên nạp: `CLAUDE.md`, `CLAUDE.local.md` ở gốc repo, `.claude/CLAUDE.md` (`CLAUDE.md` của package không tính); `.claude/settings.json`, nơi đăng ký hook, và `.claude/settings.local.json`; mọi hook `.claude/hooks/**`, và `tools/handoff*` mà hook nạp HANDOFF gọi; `.claude/agents/**`; `.claude/skills/*/.claude-plugin/**` (biến skill thành plugin, có hook, agent và MCP riêng); `.mcp.json` ở gốc repo.

`.github/workflows/**` cố ý nằm ngoài rào: kết quả CI phụ thuộc cả chuỗi build, nên rào riêng file workflow không bảo đảm gì. Review vẫn xét các diff đó, và `review-pr` nâng PR chạm `.github/workflows/**` lên mức med.

## 1. Lượt đầu

Chỉ lượt Owner gõ `/goal` được mở phiên con; app từ chối ở lượt do lệnh nền, tin báo của phiên con hay nhắc của `/goal` khởi động.

1. **Kiểm đầu.** Điều nào sai thì in `AUTO: DỪNG — <lý do>`.
   - `git -C C:/workspace/Project-2C status --porcelain` rỗng, và nhánh là `main` hoặc nhánh của một PR mà pipeline dừng giữa chừng: `gh pr list --head <nhánh> --state open --json number,body` ra đúng một PR, thân có dòng `Phiên code: … (auto-issues)`. Ở `main` thì `git -C C:/workspace/Project-2C pull --ff-only`. Ở nhánh PR thì chỉ `git -C C:/workspace/Project-2C fetch origin`: phiên code tự về đúng nhánh khi nhận việc.
   - `C:/workspace/Project-2C-review`: `status --porcelain` rỗng.
   - `C:/workspace/Project-2C-auto`: chưa có thì `git -C C:/workspace/Project-2C worktree add --detach ../Project-2C-auto origin/main`, có rồi thì `git -C C:/workspace/Project-2C-auto checkout --detach origin/main`.
   - `gh auth status` thành công.
   - Máy đã dựng Neon và Codex: `command -v agy` và `command -v codex` đều ra một đường dẫn (chỉ tìm, không chạy, kể cả `--version`), và trong `C:/workspace/Project-2C-auto`, `node tools/neon-review.mjs status <P>` ra mã 0, 1, 2 hay 4, với `<P>` là PR mới nhất đã merge (`gh pr list --state merged --limit 1 --json number`). Mã 3 là đọc lỗi, mã 64 là lệnh sai.
   - Không còn lần chạy dở của người review thứ hai, ở cả hai gốc: `grep -lE '"status": "(starting|running|quota)"' C:/workspace/neon-review/own/pr-*.json C:/workspace/gpt-review/own/pr-*.json | grep -E '[/\\]pr-[0-9]+-[0-9a-f]{7}\.json$'` không ra file nào (gốc khác khi máy đặt `NEON_REVIEW_ROOT`, `GPT_REVIEW_ROOT`; thư mục chưa có cũng là sạch). Ra file nào thì đọc [hoi-owner.md](references/hoi-owner.md), "Lần chạy dở ở kiểm đầu".
2. **Hàng đợi.**
   - Lệnh `/goal` có danh sách thì dùng danh sách đó. Không có thì lấy các Issue mở có nhãn `type:task` và `ready-for-agent` của milestone đang mở, xếp theo số. Có nhiều milestone thì hỏi Owner.
   - Một Issue chỉ tới lượt khi mọi Issue trong ô "Bị chặn bởi" của nó đã đóng: bị chặn bởi Issue khác trong hàng thì lùi xuống sau Issue kế; bị chặn bởi Issue còn mở nằm ngoài hàng thì bỏ khỏi hàng và báo Owner.
   - Bỏ khỏi hàng và báo Owner mọi Issue có "File / thư mục được phép sửa" chạm một file trong rào, kể cả khi Issue cho sửa cả thư mục chứa file đó.
   - Checkout chính ở nhánh của PR `P` (kiểm đầu): Issue mà `P` đóng lên đầu hàng.
   - Hỏi Owner một câu bằng `AskUserQuestion`: "Chạy hàng đợi #a → #b → …?". Phương án: Chạy / Dừng; Owner sửa hàng đợi qua "Other".
3. **Phiên con.** Đọc [giao-viec.md](references/giao-viec.md) (§3).
   - `list_sessions {"linked": true}`. Có đủ `coding-ses`, `review-ses`, `docs-ses` chưa lưu trữ thì dùng lại; phiên con tên cũ (`coding-ses1`, `coding-ses2`, `review-1`, `review-2`) không dùng.
   - Thiếu phiên nào thì mở bằng `start_session` (nạp bằng ToolSearch nếu chưa có): `initiation: "user_asked"`, `context: "fresh"`, `use_worktree: false`; `title` và `name` là tên phiên; `prompt` là brief chờ, `background` là đoạn chung (§3.0); `review-ses` thêm `cwd: "C:\\workspace\\Project-2C-review"`. Không đặt `model`, `effort`, `permission_mode`: phiên con theo phiên điều phối. Lệnh chờ sau khi mở: `sleep --timeout 1`.
   - App từ chối mở thì in `AUTO: DỪNG — không mở được phiên con <tên>: <lý do>`.
   - `docs-ses` có dòng `AUTO-CHILD` cuối mang thẻ `[Sổ]` là kết quả của đợt trước: `/clear` phiên đó ngay, để §6 không đọc nhầm (bị từ chối thì làm như §2). PR sổ mà đợt trước để mở không mất: §6 tìm nó theo nhánh.
4. Làm nhịp đầu (§2) ngay trong lượt này.

## 2. Mỗi nhịp: hỏi lệnh, làm một bước, chờ

Mỗi lượt của phiên điều phối là một **nhịp**, dù do gì khởi động: lượt `/goal`, lệnh chờ xong, tin báo của phiên con (`<side-sessions-event>`), nhắc của `/goal`, hay câu trả lời của Owner. Không dựa vào trí nhớ: nhịp nào cũng đọc lại phiên con và gọi lệnh. Nhịp thừa không hại gì.

1. **Phiên con:** `list_sessions {"linked": true}` cho biết phiên nào đang chạy; phiên rảnh thì `list_events` (limit 6) cho dòng cuối của nó.
2. **Issue đang làm** `I` là Issue đầu hàng chưa xong. Xong là Issue đã đóng và PR của nó đã merge.
3. **Gọi lệnh** trong `C:/workspace/Project-2C-auto` (hết hàng thì `so` thay cho `<I>`, §6):

   ```bash
   node tools/pipeline-next.mjs auto <I> --coding '<dòng cuối>' --review '<dòng cuối>' --docs '<dòng cuối>'
   ```

   - Dòng cuối của phiên con luôn trong **ngoặc đơn**: trong ngoặc kép, Git Bash chạy phần nằm giữa hai backtick như một lệnh. Dòng `CẦN OWNER` hay `KHÔNG ĐỒNG Ý` chỉ truyền **tới đúng cụm đó**, bỏ phần sau: `--coding 'AUTO-CHILD: [PR #9] CẦN OWNER'`. Dòng cuối không phải `AUTO-CHILD` thì truyền `-`. Phiên chưa nhận việc nào, hay đang chạy, thì bỏ tham số của nó.
   - `--running <coding|review|docs>`: phiên đang chạy. `--answered <coding|review|docs>`: phiên đã nhận câu trả lời của Owner, cho tới khi nó xong một lượt với dòng `AUTO-CHILD` mới.
   - `--last …`: chép nguyên văn từ dòng `nhịp sau` của lần gọi trước, kể cả khi sang Issue kế hay sang `so`.
   - `--first neon` (`gpt` khi `/goal` chọn GPT): ở mọi lần gọi, từ §1 tới lần `start` đầu tiên của đợt; sau đó bỏ, lệnh tự theo lần chạy mới nhất trên máy.
   - `--second busy` / `refused`: lệnh `start` vừa in báo `busy: …` / từ chối vì lý do khác. Gọi lại ngay với tham số này, trước khi làm dòng `làm`. `--behind`: `merge-pr` vừa từ chối vì `main` có commit code sau bản CI đã test. Hai tham số này chỉ dùng cho đúng một lần gọi.
4. **Làm đúng bước lệnh in**, theo thứ tự `trước đó`, `chạy`, `làm`; không tự chọn bước khác. Bước trái một luật dưới đây thì không làm, hỏi Owner.
   - Mã 3 (`ĐỌC LỖI`): chưa có bước nào, chạy lại; vẫn lỗi thì hỏi Owner.
   - Mẫu giao việc ở §3. Link và tên check cho mẫu: dòng `trạng thái`, `node tools/pr-status.mjs <N>`, `gh pr view <N> --json comments`.
   - Người review thứ hai: chỉ chạy `stop` / `start` mà lệnh in. `stop <N>` dừng mọi lần chạy dở của PR, kể cả của head đang review. Khi nó chạy, không ghi gì lên PR hay Issue ngoài `Quyết định Owner (…)`: bước kiểm sau chạy coi mọi lần ghi khác (thân, nhãn, comment) là GitHub lệch, và lần chạy lỗi.
   - Bước `ask-…`: §5. Gửi câu trả lời cho phiên con xong thì gọi lại lệnh (`--answered`, `--running`) để lấy lệnh chờ.
5. **Đặt lệnh chờ** ở dòng `chờ`, rồi kết thúc lượt. Dòng đó là `—` sau khi merge hay xong Issue: làm tiếp nhịp ngay.

**Luật không được phá** (M15, M17, M20; `pipeline-next` đã áp; dòng `vì` và §3 gọi chúng bằng số):

1. Head `H` chưa có REVIEW hợp lệ: giao review ngay ở phiên sạch, dù CI và người review thứ hai đang chạy hay đã xong.
2. Chỉ quyết bước tiếp trên **REVIEW cuối** của `H`, rồi theo CI. PASS: CI xanh thì merge, đang chạy thì chờ, đỏ thì §3.3. CHANGES: CI đỏ thì tin gộp §3.4b, còn lại §3.4 ngay, không chờ CI. Head mới làm PASS hết giá trị.
3. CI đỏ mà `H` chưa có REVIEW cuối: chờ, rồi gửi một tin theo luật 2. Không giao gì cho phiên code khi review đang chạy.
4. Mục chặn không cần đổi file: phiên code sửa thân PR, đăng `XIN XEM LẠI`, không commit rỗng; review lại cùng `H` ở phiên sạch, người review thứ hai không chạy lại.
5. `merge-pr` tự kiểm CI xanh, SHA của PASS trùng head, và REVIEW cuối: lệnh từ chối thì theo §4, không tìm cách khác để merge.
6. Người review thứ hai lỗi: hỏi Owner trước mọi bước khác của PR đó, vì có thể là dấu nó đã ghi lên GitHub. Hết hạn mức không phải lỗi.

**Chọn và `/clear` phiên con:** `clear_session` khi dòng `làm` ghi `/clear` (phiên mới chỉ có `SẴN SÀNG` thì không cần). Bị từ chối thì hỏi Owner: "anh đóng màn hình / bỏ ghim phiên <tên> rồi chọn Tiếp". Dòng `làm` không ghi `/clear` thì gửi thẳng: phiên đó đang giữ context của PR.

**Chờ:**

- **Cách đặt:** Bash với `run_in_background: true`: `cd C:/workspace/Project-2C-auto && node tools/auto-wait.mjs <kiểu> …`. Lệnh xong thì app đánh thức phiên này, kèm dòng `AUTO-WAIT …`.
- **Mỗi nhịp để lại đúng một lệnh chờ**, trừ khi bước kế làm ngay trong lượt: không có việc nền thì `/goal` chạy lượt kế ngay, lặp vài lượt thì tự dừng. Lệnh đang chạy đúng là lệnh cần đặt thì giữ nó (đặt lại `fix --not` là đếm lại 3 phút của head kẹt từ đầu); khác thì `TaskStop` lệnh cũ rồi đặt lệnh mới.
- **Lệnh chờ là tín hiệu đánh thức chính.** App có thể giữ tin báo của phiên con tới khi Owner nhắn, và `notify_when_idle` không dùng được với phiên con. Vì vậy giữ trần ngắn mà lệnh in (15 phút, `sleep` 5 phút).
- **Mã của `AUTO-WAIT`:** 0, 1, 4 thì làm nhịp như thường. 2 là hết giờ: làm nhịp, rồi xét "Chờ lâu". 3 thì đọc lý do: `PR head stale` theo §4; còn lại làm nhịp, lệnh đọc lại GitHub; vẫn không rõ thì hỏi Owner.
- **Chờ lâu:** cộng `--timeout` của các lệnh chờ liền nhau (lệnh hết giờ và mọi `sleep`) cho cùng một việc mà không có gì đổi (điều đang đợi chưa tới, phiên con chưa có dòng `AUTO-CHILD` mới): review của `H`, REVIEW cuối của `H`, CI của `H`, việc sửa sau `H`, PR của `I`, chờ lượt, việc của §6. CI xong khi review còn chạy không đặt lại bộ đếm của review; sau PASS, bộ đếm của CI bắt đầu từ 0. Không tính lúc chờ người review thứ hai đang chạy hay hết hạn mức: lần chạy treo tự lỗi. Tổng tới 60 phút thì hỏi Owner (Tiếp tục chờ / Dừng), dù phiên con còn chạy; chờ tiếp thì đếm lại từ 0. Nêu trong câu hỏi: PR có `Closes #<I>` không, `mergeable` (có xung đột thì CI không chạy), check nào treo, phiên con có đang chờ duyệt quyền hay treo không (`list_events`).

## 3. Brief cho phiên con

Mẫu ở [giao-viec.md](references/giao-viec.md): §3.0 đoạn chung và brief chờ, §3.1 làm Issue, §3.2 review, §3.2b kiểm báo cáo, §3.3 CI đỏ, §3.4 CHANGES, §3.4b tin gộp, §3.8 `main` đi trước. Mẫu §3.5–§3.7 (sổ) ở [cuoi-dot.md](references/cuoi-dot.md). Gửi đúng chữ của mẫu, chỉ thay `<…>`: context bị nén mà mẫu không còn nguyên văn thì đọc lại file trước khi gửi.

## 4. Merge

Chỉ phiên điều phối merge, khi lệnh ra `merge` hay `merge-ledger`, luôn bằng `node tools/merge-pr.mjs`, từ `C:/workspace/Project-2C-auto` vừa đưa về `origin/main`: `git -C C:/workspace/Project-2C fetch origin && git -C C:/workspace/Project-2C-auto checkout --detach origin/main`.

- **PR task:** `--owner` khi mức là med / high (lệnh in sẵn), theo quyền M11. **PR sổ** chỉ sửa `docs/state/review-notes.md`: không cần REVIEW; sửa thêm file khác thì không merge, hỏi Owner.
- `merge-pr` tự về `main`, xóa nhánh, gỡ worktree của PR sổ.
- **`merge-pr` từ chối, dọn báo lỗi, hay lệnh chờ ra `PR head stale`:** đọc [merge-bi-tu-choi.md](references/merge-bi-tu-choi.md) trước khi làm gì tiếp.
- **Không bao giờ:** `--no-verify`; merge khi CI chưa xanh; bật auto-merge; merge PR chạm file trong rào "không tự sửa".

## 5. Hỏi Owner

Đọc [hoi-owner.md](references/hoi-owner.md) trước khi hỏi (trừ câu hàng đợi ở §1): cách hỏi, comment `Quyết định Owner (<dd/mm/yyyy>): …`, câu gửi về phiên con. Ở đó có các đoạn "Người review thứ hai lỗi", "Lần chạy dở ở kiểm đầu" và "PR của pipeline làm tay" (Owner làm tiếp một PR khi pipeline không chạy).

Hỏi khi lệnh ra `ask-…`, và khi `merge-pr` từ chối vì lý do ngoài §4, `/clear` bị từ chối, lệnh chờ hay `pipeline-next` lỗi mà không rõ cách xử lý, chờ lâu tới 60 phút. Câu nào cũng có phương án "Dừng pipeline".

## 6. Hết hàng đợi: sổ → Issue

Đọc [cuoi-dot.md](references/cuoi-dot.md), rồi làm nhịp với `so` tới khi lệnh ra `end`. PR sổ mà đợt trước để mở (nhánh `docs/review-notes-*`) được tìm và xong trước: chỉ giao §3.6 khi lệnh ra `gather`.

## 7. Kết thúc và chạy tiếp

- **Xong §6** (`end`): in bảng tóm tắt đợt chạy (mỗi Issue: PR, số vòng review, mức; PR sổ của đợt, số ghi chú vào sổ, các Issue mới tạo; quyết định Owner trong đợt), rồi in dòng `AUTO: XONG` ở cuối lượt.
- **In `AUTO: DỪNG — <lý do>`** khi: kiểm đầu sai, Owner chọn dừng, không mở được phiên con, hoặc gặp lỗi không tự xử được. Đợt dừng giữa chừng không mở PR sổ: ghi chú vẫn ở comment REVIEW, lần gom sau lấy (M23).
- **Trước khi in một trong hai dòng kết thúc:** `TaskStop` lệnh chờ đang chạy. Còn việc nền thì `/goal` không đánh giá lượt đó, và việc nền xong lại mở một lượt mới.
- **Sau dòng kết thúc:** lượt nào tới sau đó trong cùng đợt không làm nhịp, chỉ in lại đúng dòng đó. `/goal` mới do Owner gõ, kể cả ngay sau dòng kết thúc, là một đợt mới: làm lại từ §1.
- **Chỉ in hai dòng mốc này khi thật sự kết thúc.** Khi cần nhắc tới chúng, viết khác đi (ví dụ "dòng kết thúc"), để `/goal` không dừng nhầm.
- **Chạy tiếp** sau khi context bị nén, phiên được mở lại, hay Owner gõ lại `/goal`: đọc lại file này, rồi làm một nhịp như thường (đợt mới thì §1). Không còn dòng `nhịp sau` thì bỏ `--last`. Không rõ đợt đã có lần `start` nào chưa thì bỏ `--first`: đợt có thể dùng tiếp GPT của đợt trước, vẫn đúng luật merge (M20).
  - Thiếu phiên con: lượt do Owner gõ thì mở lại theo §1 bước 3; lượt tự động thì in `AUTO: DỪNG — thiếu phiên con <tên>, gõ lại /goal`.
  - Không dùng phiên con của một phiên điều phối khác, vì không `/clear` được.

## 8. Phiên điều phối không làm

- Không sửa file, không commit, không review. Không chạy `pnpm` ở checkout chính khi phiên code đang làm việc ở đó.
- Không gọi `agy` hay `codex` trực tiếp (kể cả `--version`), không đọc log của Codex, không đọc hay kiểm phát hiện của người review thứ hai: chỉ qua `node tools/neon-review.mjs start|status|stop`, phát hiện do phiên review kiểm (§3.2, §3.2b).
- Không đổi nhánh của checkout chính; `merge-pr` làm phần đó sau khi merge.
- Không mở phiên con nào ngoài 3 phiên trên. Không lưu trữ hay xóa phiên con.
- Không ghi HANDOFF; Owner chạy `/handoff` khi rời máy. Quyết định Owner nằm ở comment trên PR / Issue.
