---
name: agy-issues
description: >-
  Chạy hàng đợi GitHub Issue của Project-2C không cần Owner ngồi trực bằng Neon/Helium trong Antigravity (ADR-0001 phụ lục M19, M22, M23, M25). Một phiên điều phối do Owner mở hỏi tools/pipeline-next.mjs bước kế của mỗi nhịp, giao việc cho các conversation con `agy -p` headless chạy lần lượt (code, review phiên sạch), chạy người review thứ hai GPT song song với CI, merge mọi mức khi REVIEW cuối PASS và CI xanh, cuối đợt gom ghi chú review vào một PR sổ và đề xuất Issue. Dùng khi Owner gõ /goal hoặc yêu cầu chạy skill agy-issues.
---

# Pipeline `agy-issues` (ADR-0001 phụ lục M11, M15, M18, M19, M22, M23, M25)

Một **phiên điều phối** (một conversation Antigravity do Owner mở cho mỗi đợt tại `C:\workspace\Project-2C`) chạy hàng đợi Issue, mỗi lần một Issue, qua các **conversation con `agy -p` headless** chạy nền. Nó kiểm rào, giao việc, chờ, đọc trạng thái từ GitHub và `state.json`, merge và hỏi Owner; không viết code, không review, không sửa file trong repo. Bước của mỗi nhịp do `node tools/pipeline-next.mjs agy` quyết (M25; §2).

| Vai trò (tên ghi trên PR / REVIEW) | Thư mục làm việc (`cwd`) | Việc |
|---|---|---|
| điều phối (Owner mở) | `C:\workspace\Project-2C` | kiểm rào, gọi `agy -p`, chạy GPT, chờ, merge, dọn conversation, hỏi Owner |
| `coding-agy` | `C:\workspace\Project-2C` (checkout chính) | làm Issue, sửa theo CI đỏ / `REVIEW: CHANGES` / `main` đi trước, test, push PR |
| `review-agy` | `C:\workspace\Project-2C-review` (detached ở đúng head, chỉ đọc) | review mỗi head mới theo `review-pr`; kiểm báo cáo `REVIEW-GPT:` thành REVIEW cuối |
| `docs-agy` | `C:\workspace\Project-2C` (không đổi nhánh, không commit ở đó; PR sổ làm trong worktree riêng) | chỉ cuối đợt: gom sổ, đề xuất và tạo Issue, một PR sổ |

- **Mỗi việc mới** (làm Issue, review một head, gom sổ) là một lần `agy -p` mới, context sạch, thay cho `/clear`. **Việc tiếp của cùng PR** (sửa, câu trả lời của Owner) hay của cùng lần gom sổ là `agy -p --conversation <id>` của conversation đang giữ việc đó.
- **Mỗi lúc chỉ một `agy -p` con chạy** (M17: hai lần song song hết hạn mức Google AI Pro sau ~12 phút). CI và GPT chạy song song với nó.
- **Worktree `C:\workspace\Project-2C-auto`**, detached ở `origin/main`, chỉ đọc: phiên điều phối chạy mọi `tools/*.mjs` từ đây, để cổng merge và runner GPT luôn là bản đã duyệt trên `main`, không phải bản chưa merge của checkout chính.
- **Người review thứ hai là GPT** (M22) trên mọi PR code, không phải Neon, không fallback sang Neon; PR chỉ docs và PR sổ không có. Nó là tiến trình nền riêng dùng hạn mức ChatGPT, model và effort đọc từ `~\.codex\config.toml` (M1).
- **REVIEW cuối** của head `H` là REVIEW hợp lệ mới nhất của `H` khi: PR chỉ docs; báo cáo `REVIEW-GPT:` của `H` ghi `Phát hiện: 0`; hoặc REVIEW có dòng ``GPT: đã kiểm REVIEW-GPT `<sha7>` …`` đăng sau báo cáo đó. Có `XIN XEM LẠI` cho `H` mới hơn thì REVIEW đó hết hợp lệ.
- **Trạng thái ngoài repo** ở `C:\workspace\agy-issues\` (không đặt trong hai gốc của người review thứ hai, `C:\workspace\neon-review\` và `C:\workspace\gpt-review\`): `state.json` (các trường: `docs/setup/agy-issues.md` §2.2) và `runs\`.

Dựng máy, bảng đối chiếu cơ chế, kết quả thử: `docs/setup/agy-issues.md`. Owner chuẩn bị, gõ `/goal`, chạy tiếp sau khi dừng: [owner-chay.md](references/owner-chay.md).

## Quyền và rào

Pipeline có hai quyền riêng (ADR-0001 phụ lục M11, M19):
- merge PR mọi mức risk do pipeline làm ra (`merge-pr --owner` khi `risk:med` / `risk:high`);
- lặp review tới PASS, không trần.

Mọi quy tắc khác của `CLAUDE.md` giữ nguyên: quy trình một task, review ở conversation sạch theo `review-pr`, merge qua `tools/merge-pr.mjs`, cổng G1–G7, dừng khi spec mâu thuẫn hoặc khi phiên code báo `KHÔNG ĐỒNG Ý` / `CẦN OWNER`. **Không chạy cùng lúc với pipeline `auto-issues` của Claude, hay với bất kỳ phiên nào khác ở checkout chính `C:\workspace\Project-2C` hoặc `C:\workspace\Project-2C-review`.**

**Rào "không tự sửa" của `agy-issues`.** Pipeline merge PR mà Owner không xem, nên không tự sửa chính nó, cổng merge, cổng review, hay các file quy tắc / hook mà `agy` và Claude Code nạp. Issue hay PR chạm một đường dẫn dưới đây do Owner làm, review và merge theo cách thường (§1, §4). Danh sách trong code: `FENCE`, `AGY_FENCE` của `tools/pipeline-next-core.mjs`; đổi thì đổi cả code, §0.1, §0.2, §3.0, `docs/setup/agy-issues.md` và rào của `auto-issues`. So đường dẫn không phân biệt hoa thường.

- pipeline `auto-issues` và công cụ nền: `.claude/skills/auto-issues/**`, `tools/auto-wait*`, `tools/pipeline-next*`, `tools/neon-review*`, `tools/git-files*`;
- cổng merge và các module import: `tools/merge-pr*`, `tools/pr-status*`, `tools/pr-core*`, `tools/session-core*`, `tools/session-io*`;
- cổng review: `.claude/skills/review-pr/**`, `.claude/skills/code-review/**`, `.claude/commands/code-review.md`, `docs/process/REVIEW-CHECKLIST.md`, `.claude/rules/**`, `tools/notes-for*`, `tools/notes-core*`, `tools/notes-collect*`, `tools/review-hint-core*`, `tools/size-report*`;
- luật chung và cài đặt Claude Code: `CLAUDE.md`, `CLAUDE.local.md` ở gốc repo, `.claude/CLAUDE.md` (`CLAUDE.md` của từng package **không** tính), `.claude/settings.json`, `.claude/settings.local.json`, `.claude/hooks/**` và `tools/handoff*` (hook gọi), `.claude/agents/**`, `.mcp.json` ở gốc repo;
- phần riêng của `agy-issues` và file `agy` tự nạp lúc khởi động (M19; `docs/setup/neon-review.md` lần Q2, Q5, Q8; tài liệu `agy-customizations/SKILL.md`): `AGENTS.md`, `GEMINI.md`, `.agent/**`, `.agents/**`, `_agent/**`, `_agents/**` ở gốc repo (gồm chính `.agents/skills/agy-issues/**`).

`.github/workflows/**` cố ý nằm ngoài rào (như `auto-issues`); `review-pr` nâng PR chạm workflow lên ít nhất mức `med`.

## 0. Chạy `agy -p`

Lệnh kiểm rào (§0.1), cờ, luật deny, môi trường, đọc kết quả và hạn mức (§0.2), dọn conversation (§0.3) ở [chay-agy.md](references/chay-agy.md). Chạy đúng chữ của file đó, không viết lại theo trí nhớ: context bị nén mà file không còn nguyên văn thì đọc lại trước lần chạy kế.

- **Kiểm rào (§0.1) trước MỌI lần chạy `agy -p`**, mới hay `--conversation`, kể cả khi dòng `làm` của `pipeline-next` không nhắc: gửi câu trả lời của Owner (`ask-child`, `ask-proposal`), nhắc (`nudge`, `find-cause`) và chạy tiếp sau hạn mức cũng là một lần `agy -p`. `agy -p` nạp `AGENTS.md`, `GEMINI.md` và hook của thư mục làm việc ngay lúc khởi động, nên nhánh vừa sửa chúng là chạy theo bản đã sửa. Một bước không đạt → **KHÔNG chạy `agy -p`**, hỏi Owner (§5).
- Mọi lần chạy có đủ cờ, luật deny sinh mới cho đúng vai và thư mục, và biến môi trường đã lọc (§0.2).

## 1. Lượt đầu

1. **Kiểm đầu.** Điều nào sai thì in `AUTO: DỪNG — <lý do>`.
   - `git -C C:/workspace/Project-2C status --porcelain` rỗng, và nhánh là `main` hoặc nhánh của một PR mở mà `agy-issues` dừng giữa chừng: `gh pr list --head <nhánh> --state open --json number,body` ra đúng một PR, thân có dòng `Phiên code: coding-agy (agy-issues)` đứng riêng. Ở `main` thì `git -C C:/workspace/Project-2C pull --ff-only`. Ở nhánh PR thì chỉ `git -C C:/workspace/Project-2C fetch origin`.
   - `C:/workspace/Project-2C-review`: `git -C C:/workspace/Project-2C-review status --porcelain` rỗng.
   - `C:/workspace/Project-2C-auto`: chưa có thì `git -C C:/workspace/Project-2C worktree add --detach ../Project-2C-auto origin/main`, có rồi thì `git -C C:/workspace/Project-2C-auto checkout --detach origin/main`.
   - `gh auth status` thành công; `agy --version` thành công (bản gốc); `Get-Command codex` (hoặc `command -v codex`) tìm thấy bản cài (chỉ tìm, không chạy `codex`; bản CLI và `config.toml` do `start --reviewer gpt` kiểm), và từ `C:/workspace/Project-2C-auto`, `node tools/neon-review.mjs status <P>` (với `<P>` là PR mới nhất đã merge) ra mã `0`, `1`, `2` hay `4`.
   - Không có lần chạy nào của người review thứ hai (Neon M17, GPT M20/M22) đang chạy dở trên máy: trong `own\` của cả hai gốc (`$env:NEON_REVIEW_ROOT`, mặc định `C:\workspace\neon-review`; `$env:GPT_REVIEW_ROOT`, mặc định `C:\workspace\gpt-review`; thư mục chưa có cũng là sạch), không file nào khớp đúng tên `^pr-[0-9]+-[0-9a-f]{7}\.json$` ghi `"status": "starting"|"running"|"quota"`. Có file như vậy thì đọc [hoi-owner.md](references/hoi-owner.md), "Lần chạy dở ở kiểm đầu".
   - Tạo thư mục `C:\workspace\agy-issues\runs\` nếu chưa có; kiểm `C:\workspace\agy-issues\` không chứa `AGENTS.md`, `GEMINI.md`, `.agent`, `.agents`, `_agent`, `_agents`.
   - Chạy kiểm rào (§0.1) trên `C:\workspace\Project-2C` (nếu đang ở `main` hoặc nhánh PR dở): phải sạch.
2. **Hàng đợi.**
   - Nếu lệnh `/goal` có danh sách (`Hàng đợi: #a #b …`) → dùng danh sách đó.
   - Không có thì đọc HANDOFF (`node tools/handoff.mjs read`), mục "Bước kế tiếp chính xác", dòng có chữ "Hàng đợi:": có danh sách Issue mở ở đó → đề xuất danh sách đó.
   - HANDOFF cũng không có → lấy các Issue mở có nhãn `type:task` và `ready-for-agent` của milestone đang mở, xếp theo số (nhiều milestone mở thì hỏi Owner).
   - Một Issue chỉ tới lượt khi mọi Issue trong ô "Bị chặn bởi" của nó đã đóng: bị chặn bởi Issue khác trong hàng → lùi xuống sau Issue đó; bởi Issue còn mở nằm ngoài hàng → bỏ khỏi hàng và báo Owner.
   - Lọc rào "không tự sửa": bỏ khỏi hàng và báo Owner mọi Issue có mục "File / thư mục được phép sửa" chạm bất kỳ đường dẫn nào trong rào (kể cả khi Issue cho sửa cả thư mục chứa file đó).
   - Nếu checkout chính đang ở nhánh của PR `P` mở có dấu `(agy-issues)`: đưa Issue mà `P` đóng lên đầu hàng để làm tiếp trước.
   - Ghi hàng đợi vào `C:\workspace\agy-issues\state.json` (giữ lại `conversationIds` / `codingConversationId` / `reviewConversationId` / `reviewHead` / `lastLines.coding` / `lastLines.review` / `answered` / `last` / `activeRun` của PR dở nếu `state.json` cũ còn khớp PR đó: mất `lastLines` thì `pipeline-next` coi conversation đang giữ PR là không còn. Không khớp thì dọn `conversationIds` theo §0.3 trước, rồi xóa các trường đó). Kết quả gom sổ của đợt trước không mang sang: xóa `docsConversationId`, `docsProposal`, `lastLines.docs` (giữ `docsBatchConversationIds` để dọn cuối đợt); PR sổ mà đợt trước để mở thì §6 tìm theo nhánh.
   - Hỏi Owner một câu bằng `ask_question` (§5): "Chạy hàng đợi #a → #b → …?" với phương án `(Recommended) Chạy` / `Dừng pipeline` (Owner sửa danh sách qua `Other`).
3. Đọc [chay-agy.md](references/chay-agy.md) và [giao-viec.md](references/giao-viec.md), rồi làm nhịp đầu (§2) ngay sau khi Owner duyệt hàng đợi.

## 2. Mỗi nhịp: hỏi lệnh, làm một bước, chờ

Mỗi lượt của phiên điều phối là một **nhịp**: lượt `/goal`, lượt tự đánh thức khi `run_command` nền hoặc `schedule` xong, lượt sau câu trả lời của Owner. Không dựa vào trí nhớ: nhịp nào cũng đọc lại `state.json`, `manage_task` và gọi lệnh.

1. **Conversation con** từ `manage_task` (`Action: "list"`) và `state.json`. Task nền giữ `Wait-Process` của GPT không phải `agy -p`: không tính là đang chạy. Lượt `agy -p` vừa kết thúc thì đọc `.out.json` / `.err.txt` theo §0.2 và ghi vào `state.json`:
   - id vào `codingConversationId`, `reviewConversationId` (kèm `reviewHead = H`) hay `docsConversationId`, và vào danh sách để dọn: `conversationIds` của Issue, `docsBatchConversationIds` của §6;
   - `lastLines.<coding|review|docs>`: dòng `AUTO-CHILD` cuối, nguyên văn; lượt xong mà không có dòng đó thì ghi `-`. Lượt hết hạn mức hay lỗi khác thì giữ dòng cũ.
2. **Issue đang làm** `I` là Issue đầu tiên trong `state.json.queue` chưa xong. Xong là Issue đã đóng và PR của nó đã merge.
3. **Gọi lệnh** ở `C:\workspace\Project-2C-auto` (hết hàng thì `so` thay cho `<I>`, §6):

   ```powershell
   node tools/pipeline-next.mjs agy <I> --coding '<dòng cuối>' --review '<dòng cuối>' --docs '<dòng cuối>'
   ```

   - Dòng cuối lấy từ `lastLines`, luôn trong **ngoặc đơn**: trong ngoặc kép, PowerShell coi backtick là ký tự thoát. Dòng `CẦN OWNER` hay `KHÔNG ĐỒNG Ý` chỉ truyền **tới đúng cụm đó**, bỏ phần sau: `--coding 'AUTO-CHILD: [PR #9] CẦN OWNER'`. Không có dòng `AUTO-CHILD` thì truyền `-`, không truyền `''`: Windows PowerShell 5.1 làm mất chuỗi rỗng, các tham số sau bị lệch. Vai chưa nhận việc nào, hay đang chạy, thì bỏ tham số của nó.
   - `--running <coding|review|docs>`: vai có lệnh `agy -p` nền đang chạy. `--answered <coding|review|docs>`: vai đã nhận câu trả lời của Owner, cho tới khi nó xong một lượt với dòng `AUTO-CHILD` mới (giữ ở `state.json.answered`).
   - `--quota waiting` / `open`: `activeRun` chờ hạn mức, `quotaResetsAt` ở tương lai / đã tới giờ. `--run-failed`: lượt `agy -p` gần nhất lỗi ngoài hạn mức, tới khi Owner trả lời.
   - `--last …`: chép nguyên văn từ dòng `nhịp sau` của lần gọi trước, kể cả khi sang Issue kế hay sang `so`; giữ ở `state.json.last`, ghi khi làm bước đó.
   - `--second busy` / `refused`: khối GPT vừa chạy báo `busy: …` / từ chối vì lý do khác. Gọi lại ngay với tham số này, trước khi làm dòng `làm`. `--behind`: `merge-pr` vừa từ chối vì `main` có commit code sau bản CI đã test. Hai tham số này chỉ dùng cho đúng một lần gọi, với `--last` như lần gọi vừa rồi.
4. **Làm đúng bước lệnh in**, theo thứ tự `trước đó`, `chạy`, `làm`; không tự chọn bước khác. Bước trái một luật dưới đây thì không làm, hỏi Owner.
   - Mã 3 (`ĐỌC LỖI`): chưa có bước nào, chạy lại; vẫn lỗi thì hỏi Owner.
   - **Giao việc:** kiểm rào (§0.1), rồi `agy -p` nền theo §0.2 với mẫu lệnh nêu (§3). "conversation mới" là `agy -p` mới; "cùng conversation" là `--conversation` với id của vai đó. Link và tên check cho mẫu: dòng `trạng thái`, `node tools/pr-status.mjs <N>`, `gh pr view <N> --json comments`. Id không còn: §3.3, §3.4, §3.4b, §3.8 theo câu cuối của §3.4b; §3.2b thì chạy §3.2 ở conversation mới. Lượt `review-agy` nào cũng đưa `Project-2C-review` về đúng `H` sau bước 0 của §0.1.
   - **"khối lệnh GPT của skill":** [chay-gpt.md](references/chay-gpt.md), chạy trước dòng `làm`, trong task nền riêng. Khi GPT chạy, không ghi gì lên PR hay Issue ngoài `Quyết định Owner (…)`.
   - `next-issue`: dọn `conversationIds` (§0.3), xóa trạng thái của `I` trong `state.json` (các trường của PR dở nêu ở §1 bước 2), chỉ giữ `last`.
   - `wait-quota`, `resume-run`: §0.2, đoạn hết hạn mức. `ask-…`: §5.
5. **Chờ**, rồi kết thúc lượt (không gọi thêm tool, để hệ thống tự đánh thức). Dòng `chờ` là `—`: đã chạy `agy -p` nền thì chính lệnh đó đánh thức; `merge`, `merge-ledger`, `next-issue` thì làm tiếp nhịp ngay.

**Luật không được phá** (M15, M22; `pipeline-next` đã áp; dòng `vì` gọi chúng bằng số):

1. Head `H` chưa có REVIEW hợp lệ và không `agy -p` nào đang chạy: giao `review-agy` mới ngay, dù CI đang chạy, xanh hay đỏ, và dù GPT đang chạy hay đã xong.
2. Chỉ quyết bước tiếp trên **REVIEW cuối** của `H`, rồi theo CI. PASS: CI xanh thì merge, đang chạy thì chờ, đỏ thì §3.3. CHANGES: CI đỏ thì tin gộp §3.4b, còn lại §3.4 ngay, không chờ CI. Head mới làm PASS và báo cáo GPT cũ mất giá trị.
3. CI đỏ khi `review-agy` đang chạy hoặc `H` chưa có REVIEW cuối: chờ, rồi gửi một tin theo luật 2.
4. Mục chặn không cần đổi file: `coding-agy` sửa thân PR, đăng `XIN XEM LẠI`, không commit rỗng; review lại cùng `H` ở conversation sạch, GPT không chạy lại.
5. `merge-pr` chặn PR code `(agy-issues)` khi `REVIEW: PASS` mới nhất chưa là REVIEW cuối: lệnh từ chối thì theo §4, không tìm cách khác để merge.
6. GPT lỗi, hay còn lần chạy Neon trên PR: hỏi Owner trước mọi bước khác của PR đó. GPT hết hạn mức không phải lỗi: lần chạy tự chờ, không trần, rồi `resume` cùng thread.

**Chờ:**

- Lệnh ở dòng `chờ` chạy nền từ `C:\workspace\Project-2C-auto`. Bước `wait-second` mà task `Wait-Process` của GPT còn trong `manage_task list` thì chờ task đó, không đặt thêm `auto-wait neon`. Dừng lệnh chờ cũ bằng `manage_task` (`Action: "kill"`) trước khi đặt lệnh mới.
- **Mã thoát `auto-wait`:** `0`, `1`, `4` làm nhịp như thường; `2` (hết giờ) làm nhịp và cộng thời gian chờ; `3` đọc lý do: `PR head stale` theo §4, còn lại làm nhịp, vẫn không rõ → hỏi Owner.
- **Chờ lâu 60 phút:** cộng tổng thời gian chờ liên tục cho cùng một việc (CI, head kẹt, `sleep`) mà không có gì đổi; **không tính thời gian chờ hạn mức Google AI Pro (`quotaResetsAt`), và không tính lúc lần chạy GPT của `H` đang chạy hay chờ hạn mức** (lượt `codex` quá 120 phút tự ra `failed`). Tới 60 phút → hỏi Owner (kiểm trước `Closes #<I>`, `mergeable`, check treo).

## 3. Brief cho conversation con

Mẫu ở [giao-viec.md](references/giao-viec.md): §3.0 đoạn chung, §3.1 làm Issue, §3.2 review, §3.2b kiểm báo cáo GPT, §3.3 CI đỏ, §3.4 CHANGES, §3.4b tin gộp, §3.8 `main` đi trước. Mẫu §3.5–§3.7 (sổ) ở [cuoi-dot.md](references/cuoi-dot.md). Gửi đúng chữ của mẫu, chỉ thay `<…>`.

## 4. Merge

Chỉ phiên điều phối merge, khi lệnh ra `merge` hay `merge-ledger`, luôn bằng `node tools/merge-pr.mjs`, chạy từ `C:\workspace\Project-2C-auto` sau khi đưa worktree đó về `origin/main`:

```powershell
git -C C:/workspace/Project-2C fetch origin
if ($LASTEXITCODE -ne 0) { throw "git fetch failed ($LASTEXITCODE)" }
git -C C:/workspace/Project-2C-auto checkout --detach origin/main
if ($LASTEXITCODE -ne 0) { throw "git checkout failed ($LASTEXITCODE)" }
```

- **Kiểm rào trước khi merge:** `gh pr diff <N> --name-only` — chạm bất kỳ đường dẫn nào trong rào "không tự sửa" → **không merge**, hỏi Owner (§5).
- **PR đầu tiên của đợt:** chạy lệnh merge với `--dry-run` trước, để xác nhận `merge-pr` nhận đúng dấu `(agy-issues)` và kiểm REVIEW cuối (M22).
- **PR task:** `--owner` khi mức là `med` hoặc `high` (lệnh in sẵn). **PR sổ** chỉ sửa `docs/state/review-notes.md`: không cần REVIEW (T-215); sửa thêm file khác → không merge, hỏi Owner.
- **`merge-pr` từ chối, dọn báo lỗi, hay lệnh chờ ra `PR head stale`:** đọc [merge-bi-tu-choi.md](references/merge-bi-tu-choi.md) trước khi làm gì tiếp.
- **Không bao giờ:** `--no-verify`; merge khi CI chưa xanh; bật auto-merge; merge PR chạm rào "không tự sửa".

## 5. Hỏi Owner

Đọc [hoi-owner.md](references/hoi-owner.md) trước khi hỏi (trừ câu hàng đợi ở §1): cách hỏi bằng `ask_question`, comment `Quyết định Owner (<dd/mm/yyyy>): …`, câu gửi về conversation con, GPT lỗi. Hỏi khi lệnh ra `ask-…`, kiểm rào không đạt, `merge-pr` từ chối vì lý do ngoài §4, `auto-wait` hay `pipeline-next` lỗi mà không rõ cách xử lý, chờ lâu tới 60 phút. Câu nào cũng có phương án `Dừng pipeline`.

## 6. Hết hàng đợi: sổ → Issue

Đọc [cuoi-dot.md](references/cuoi-dot.md), rồi làm nhịp với `so` tới khi lệnh ra `end`. PR sổ mà đợt trước để mở (nhánh `docs/review-notes-*`) được tìm và xong trước: chỉ chạy §3.6 khi lệnh ra `gather`.

## 7. Kết thúc và chạy tiếp

- **Xong §6:** in bảng tóm tắt đợt chạy (mỗi Issue: PR, số vòng review, mức; PR sổ của đợt, số ghi chú vào sổ, các Issue mới tạo; các quyết định Owner trong đợt; xác nhận đã dọn sạch các conversation con), rồi in dòng `AUTO: XONG` ở cuối lượt.
- **Dừng:** in `AUTO: DỪNG — <lý do>` khi kiểm đầu sai, Owner chọn dừng, kiểm rào không đạt hoặc gặp lỗi không tự xử được.
- **Trước khi in dòng kết thúc:** `manage_task` (`Action: "kill"`) mọi tác vụ nền đang chạy.
- **Sau dòng kết thúc:** lượt nào tới sau trong cùng đợt chỉ in lại đúng dòng kết thúc đó. `/goal` mới do Owner gõ là một đợt mới (làm lại từ §1).
- **Chạy tiếp sau khi ngắt / nén context:** đọc lại file skill này, đọc `C:\workspace\agy-issues\state.json`, rồi làm một nhịp §2 như thường.

## 8. Phiên điều phối không làm

- Không sửa file trong repo, không commit, không review, không chạy `pnpm` ở checkout chính khi `coding-agy` đang làm việc ở đó.
- Không gọi `tools/neon-review.mjs` ngoài `start <N> --reviewer gpt`, `status <N>`, `stop <N>` (kèm khối `Wait-Process`, [chay-gpt.md](references/chay-gpt.md)); không bao giờ chạy `start` thiếu `--reviewer gpt`, không sửa trực tiếp file trong hai gốc của người review thứ hai. Conversation con vẫn bị chặn ghi cả hai gốc.
- Không đổi nhánh checkout chính (`merge-pr` làm sau khi merge).
- Không ghi HANDOFF (Owner tự cập nhật khi rời máy).
- Không chạy `agy conversations clean` thiếu id hay kèm `--older-than` / `--min-size` / `--keep-recent`.
- Không đăng nhập, đọc, in hay lưu token của `gh` hay `agy`.
