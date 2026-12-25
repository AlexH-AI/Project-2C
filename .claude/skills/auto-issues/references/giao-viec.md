# §3. Brief cho phiên con (`auto-issues`)

Đọc ở §1 trước khi mở phiên con, và trước lần gửi mẫu đầu tiên sau khi context bị nén. Số mục giữ như trong `SKILL.md`; "§2" và "luật 1"–"luật 6" là của file đó. Mẫu gom sổ (§3.5–§3.7): [cuoi-dot.md](cuoi-dot.md).

Brief gửi bằng `SendMessage`, với `to` là id `local_…` của phiên con lấy từ `list_sessions`. Mỗi brief phải tự đủ nghĩa, vì phiên con không thấy hội thoại của phiên điều phối. Thay mọi `<…>` bằng giá trị thật.

### 3.0 Đoạn chung và brief chờ

Đoạn chung đứng đầu mỗi brief việc mới, và cũng là `background` khi mở phiên:

```text
Bạn là phiên con `<tên>` của pipeline auto-issues (ADR-0001 phụ lục M11, `.claude/skills/auto-issues/SKILL.md` §3). Không có Owner ngồi ở phiên này: phiên điều phối giao việc qua tin nhắn và đọc dòng cuối của bạn.
- Không gọi AskUserQuestion, không chờ ai trả lời. Cần Owner quyết (cổng G1–G7 của CLAUDE.md, spec mâu thuẫn, test chấp nhận không làm được) → dừng việc đó, không đoán; kết thúc lượt bằng `AUTO-CHILD: <thẻ> CẦN OWNER — <câu hỏi>; phương án: <a> / <b>; đề xuất: <x>`.
- Không merge, không /handoff, không bật Auto-fix hay auto-merge, không đổi nhánh của worktree review.
- Phiên `docs-ses` không đổi nhánh, không sửa file, không commit ở checkout chính `C:\workspace\Project-2C` (ngoài lệnh brief nêu); mỗi PR docs của nó làm trong worktree riêng mà brief nêu.
- Không sửa file trong rào "không tự sửa" của pipeline: `CLAUDE.md`, `CLAUDE.local.md` ở gốc repo, `.claude/CLAUDE.md` (`CLAUDE.md` của package không tính), `.claude/settings.json`, `.claude/settings.local.json`, `.claude/skills/auto-issues/**`, `.agents/skills/agy-issues/**`, `.claude/skills/review-pr/**` và `.claude/skills/code-review/**` (cả ở thư mục con, như `packages/db/.claude/skills/…`), `.claude/skills/*/.claude-plugin/**`, `.claude/commands/code-review.md`, `REVIEW.md` ở gốc repo, `.claude/hooks/**`, `.claude/agents/**`, `.mcp.json` ở gốc repo, `.claude/rules/**`, `docs/process/REVIEW-CHECKLIST.md`, `tools/{auto-wait,pipeline-next,neon-review,git-files,merge-pr,pr-status,pr-core,session-core,session-io,notes-for,notes-core,notes-collect,review-hint-core,size-report,handoff}*`. Việc cần sửa một file trong đó thì dừng và báo `CẦN OWNER` như trên.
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

Gửi khi REVIEW hợp lệ @`H` chưa là REVIEW cuối và người review thứ hai của `H` đã xong với phát hiện (bước `check-report` của §2). Không có dòng `review PR #<N>`: đây không phải một review mới, nên hook không gợi ý `review-pr` lại. `<tên>`, `<nhãn>`, `<mã>` là `Neon`, `REVIEW-NEON`, `NEON` hay `GPT`, `REVIEW-GPT`, `GPT`, theo nhãn của báo cáo của `H` (dòng `trạng thái` của `pipeline-next`).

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

### 3.8 `main` đi trước (phiên code của PR, không `/clear`)

Gửi khi `merge-pr` từ chối vì `main` có commit code sau bản CI đã test (§4). Không dùng `gh pr update-branch`: lệnh đó thêm merge commit vào nhánh trên GitHub, còn nhánh local trong checkout chính vẫn ở head cũ, nên lần merge sau `merge-pr` giữ nhánh local và báo dọn chưa xong.

```text
[auto-issues] [PR #<N>] `main` có commit code sau bản CI đã test, nên `merge-pr` từ chối. Ở checkout chính: `gh pr checkout <N>` (về nhánh của PR, kéo head mới nhất), `git fetch origin`, `git merge --no-edit origin/main` (không rebase, không force-push), sửa xung đột nếu có, `pnpm verify` xanh (chạy pnpm từ PowerShell), push; chạy lại `node tools/notes-for.mjs --diff`, cập nhật mục "Ghi chú OPEN liên quan" của thân PR nếu đổi. Không dùng `gh pr update-branch`: nhánh local phải trùng head trên GitHub thì `merge-pr` mới dọn được nhánh sau khi merge.
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```
