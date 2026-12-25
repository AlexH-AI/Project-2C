# §3. Brief cho conversation con (`agy-issues`)

Đọc ở §1 trước lần giao việc đầu tiên của đợt, và trước lần gửi mẫu kế sau khi context bị nén. Số mục giữ như trong `SKILL.md`; `pipeline-next` gọi mẫu theo số đó. Mẫu gom sổ (§3.5–§3.7): [cuoi-dot.md](cuoi-dot.md). Lệnh chạy: [chay-agy.md](chay-agy.md).

Mỗi brief phải tự đủ nghĩa. Thay mọi `<…>` bằng giá trị thật. Với mỗi lần tạo conversation mới (§3.1, §3.2, §3.6), dòng mở đầu của prompt `-p` luôn có mã chạy duy nhất `<runId>` (dạng `YYYYMMDDTHHMMSS`, ví dụ `[agy-issues] [PR #123] [20261207T021500] ...`) để nhận diện duy nhất trong `agy conversations list` kể cả khi cùng một head được review lại sau `XIN XEM LẠI`. Với brief dài, ghi ra file trong `C:\workspace\agy-issues\runs\` rồi truyền prompt ngắn mở đầu bằng thẻ đó và bảo đọc file brief (tránh lỗi độ dài dòng lệnh Windows).

### 3.0 Đoạn chung (đứng đầu mọi brief việc mới)

```text
Bạn là conversation con `<tên>` của pipeline agy-issues (ADR-0001 phụ lục M19, `.agents/skills/agy-issues/SKILL.md` §3). Không có Owner ngồi ở phiên này: phiên điều phối giao việc qua `agy -p` và đọc dòng cuối trong câu trả lời của bạn.
- BẮT BUỘC đọc `CLAUDE.md` ở gốc repo trước khi làm bất kỳ việc gì (`agy -p` không tự nạp `CLAUDE.md` hay `.claude/rules/*.md` hay HANDOFF). Nếu việc cần ngữ cảnh phiên, chạy `node tools/handoff.mjs read`. Trước khi sửa hoặc review bất kỳ vùng nào, tự đọc các file khớp trong `.claude/rules/*.md` (`ci.md`, `i18n-ui.md`, `mockups.md`, `tests.md`) và `CLAUDE.md` của từng package liên quan.
- Không gọi ask_question, không chờ ai trả lời. Cần Owner quyết (cổng G1–G7 của `CLAUDE.md`, spec mâu thuẫn, test chấp nhận không làm được) → dừng việc đó, không đoán; kết thúc lượt bằng `AUTO-CHILD: <thẻ> CẦN OWNER — <câu hỏi>; phương án: <a> / <b>; đề xuất: <x>`.
- Không merge (`gh pr merge` hay `tools/merge-pr.mjs`), không `/handoff`, không bật auto-merge, không `--no-verify`, không tắt `.githooks`, không đổi nhánh của worktree review.
- Vai trò `docs-agy` không đổi nhánh, không sửa file, không commit ở checkout chính `C:\workspace\Project-2C` (ngoài các lệnh git tạo worktree mà brief nêu); PR sổ làm trong worktree riêng.
- Không sửa hay tạo file trong rào "không tự sửa" của `agy-issues`: `CLAUDE.md`, `CLAUDE.local.md` ở gốc repo, `.claude/CLAUDE.md` (`CLAUDE.md` của package không tính), `AGENTS.md`, `GEMINI.md`, `.agent/**`, `.agents/**`, `_agent/**`, `_agents/**`, `.claude/settings.json`, `.claude/settings.local.json`, `.claude/skills/auto-issues/**`, `.claude/skills/review-pr/**` và `.claude/skills/code-review/**` (cả ở thư mục con, như `packages/db/.claude/skills/…`), `.claude/skills/*/.claude-plugin/**`, `.claude/commands/code-review.md`, `REVIEW.md` ở gốc repo, `.claude/hooks/**`, `.claude/agents/**`, `.mcp.json` ở gốc repo, `.claude/rules/**`, `docs/process/REVIEW-CHECKLIST.md`, `tools/{auto-wait,pipeline-next,neon-review,git-files,merge-pr,pr-status,pr-core,session-core,session-io,notes-for,notes-core,notes-collect,review-hint-core,size-report,handoff}*`. Việc cần chạm file trong đó thì dừng và báo `CẦN OWNER`.
- Không đăng nhập, không đọc, in hay lưu token của `gh` hay `agy`.
- Dòng cuối cùng của câu trả lời PHẢI là đúng một dòng `AUTO-CHILD: <thẻ> <kết quả>` theo việc được giao. `<thẻ>` chép đúng thẻ ở dòng `[agy-issues]` của brief: `[Issue #<số>]`, `[PR #<số>]` hoặc `[Sổ]`.
```

### 3.1 Làm một Issue (`coding-agy`, conversation mới, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [Issue #<I>] [<runId>] Làm task, mở PR.
<đoạn chung §3.0>
Làm Issue #<I> theo `CLAUDE.md` mục "Quy trình một task" và `.claude/skills/tdd/SKILL.md`, ở checkout chính `C:\workspace\Project-2C`:
1. `git switch main`, `git pull --ff-only`, tạo nhánh `task/T-<số>-<slug>`; gắn nhãn `status:in-progress` cho Issue.
2. Đọc Issue `#<I>` (`gh issue view <I> --comments`), chạy `node tools/notes-for.mjs <I>`, đọc hết "Tài liệu cần đọc", đọc `.claude/rules/*.md` khớp vùng file được sửa và `CLAUDE.md` của các package chạm tới.
3. TDD theo `.claude/skills/tdd/SKILL.md` (test đỏ → code → test xanh, refactor khi test xanh). Chạy `pnpm verify` xanh từ PowerShell trước khi commit. Commit theo pathspec (không `git add -A`), Conventional Commits. Push nhánh.
4. Mở PR theo mẫu (ghi thân PR ra file tạm rồi `--body-file`):
   - `Closes #<I>`;
   - mục "Ghi chú OPEN liên quan" theo `node tools/notes-for.mjs --diff`;
   - nếu Issue có mục "Ngân sách" (PR sửa phát hiện, T-386): đủ 3 mục "Test đỏ khi gỡ phần sửa", "Quét cùng mẫu", "Cỡ so ngân sách";
   - nhãn `risk:*` của Issue (và `type:task`); nhãn `build-exe` và `build-mac` khi `CLAUDE.md` đòi (gắn lúc tạo);
   - thân PR có dòng `Phiên code: coding-agy (agy-issues)` đứng riêng một dòng, ngoài khối code: không gạch đầu dòng, không in đậm, không dấu chấm cuối. TUYỆT ĐỐI KHÔNG viết `(auto-issues)`.
5. Không chờ CI, không tự review, không merge.
Dòng cuối: `AUTO-CHILD: [Issue #<I>] PR #<N> @<sha7>` hoặc `AUTO-CHILD: [Issue #<I>] CẦN OWNER — …`.
```

### 3.2 Review (`review-agy`, conversation mới mỗi head, `cwd = C:\workspace\Project-2C-review`)

```text
[agy-issues] [PR #<N>] [<runId>] Review head <sha7>.
<đoạn chung §3.0>
Bạn đang ở worktree `C:\workspace\Project-2C-review` (đã detached ở đúng head `<sha40>`), context sạch, CHỈ ĐỌC (không sửa file trong worktree, không commit, không đổi nhánh checkout chính). Đọc `.claude/skills/review-pr/SKILL.md` và `docs/process/REVIEW-CHECKLIST.md`, rồi review PR #<N> tới hết §4 (đăng đúng một comment REVIEW bằng `gh pr comment <N> --body-file <file tạm trong %TEMP%>`), với các điểm riêng của `agy-issues` (ADR-0001 M19):
1. Độc lập (§0 `review-pr`): KHÔNG đọc comment review cũ trước khi tự kết luận xong. Nhưng TRƯỚC khi kết luận, đọc các comment `Quyết định Owner (…)` trên PR và Issue: mục Owner đã quyết là không chặn thì không tính là chặn.
2. Thu thập & chốt mức (§1–§2 `review-pr`): đọc PR, Issue, diff; chọn mức theo nhãn `risk:*` (chỉ nâng, không hạ). Thiếu/lệch nhãn risk, PR đã đóng/draft, diff rỗng → không đăng REVIEW, kết thúc bằng `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`. Kiểm `git rev-parse HEAD` trùng `<sha40>` trước khi đăng comment.
3. Chạy đủ 3 trục theo mức:
   - A. Spec (`review-pr` §3.A): đối chiếu spec, test chấp nhận, file được phép sửa, `node tools/notes-for.mjs --pr <N>`, mục mang nhãn của Issue (nhóm "Mang nhãn của Issue" của `node tools/notes-for.mjs <I>`), và 3 mục PR sửa phát hiện nếu Issue có "Ngân sách".
   - B. Standards (`docs/process/REVIEW-CHECKLIST.md`, `.claude/rules/*.md` khớp vùng) + B'. Mùi code (không chặn: med 4 mùi, high 12 mùi). Không chạy lại cả `pnpm verify` trong worktree review; CI đỏ không phải mục chặn, CI xanh không phải lý do PASS.
   - C. Correctness (thay cho skill `code-review` của Claude Code): tự rà lỗi đúng / sai trên diff và code gọi liên quan, sâu theo mức:
     * PR chỉ sửa docs (không thuộc `CODE_DOCS` của `tools/pr-core.mjs`): bỏ trục này, ghi `Correctness: bỏ: PR chỉ sửa docs`.
     * `low`: chỉ báo các lỗi chắc chắn.
     * `med`: thêm các lỗi có thể xảy ra, mỗi lỗi kèm kịch bản cụ thể.
     * `high`: mọi phát hiện; khi cần bằng chứng thì tái hiện ở thư mục tạm `%TEMP%` hoặc worktree riêng, không sửa `Project-2C-review`.
4. THƯỚC CHẶN CHẶT (M19): một mục `[chặn]` BẮT BUỘC có kịch bản lỗi cụ thể trên code (`đầu vào → kết quả sai`) HOẶC vi phạm rõ một luật có ghi trong repo (spec của Issue, `CLAUDE.md`, `REVIEW-CHECKLIST.md`, `.claude/rules/*.md`, ADR). Không đẩy lo ngại mơ hồ, gợi ý cải thiện, mùi code hay Nit lên thành `[chặn]`: mọi mục còn lại là `[không chặn]` kèm mức (`Critical`/`High`/`Medium`/`Low`/`Nit`), trục (`E, C, D, G, S, P, B, T, A`) và đề xuất nhãn đích (`review-pr` §4, ADR-0001 M14).
5. Khuôn comment REVIEW (`review-pr` §4, M22):
   - Dòng đầu đúng là `REVIEW: PASS` hoặc `REVIEW: CHANGES` (có ≥ 1 mục `[chặn]` → `CHANGES`, ngược lại → `PASS`).
   - Đoạn mở đầu ghi `PR #<N>, head \`<sha7>\`, mức \`<risk>\` …`, trạng thái CI đọc ngay trước khi đăng, `Correctness: rà nội tại Neon/Helium mức <low|med|high> (agy-issues)` (hoặc `bỏ: PR chỉ sửa docs`), và câu `Phiên review: review-agy (agy-issues).`.
   - **Người review thứ hai GPT (M22, `review-pr` §5 "Kiểm báo cáo của người review thứ hai"):**
     * PR chỉ docs: ghi `GPT: không áp dụng (PR chỉ docs)`.
     * PR code: tự kết luận xong 3 trục trước, rồi mới tìm báo cáo `REVIEW-GPT:` của head `<sha7>`. Đã có thì kiểm từng phát hiện trên code và đăng một **REVIEW cuối** với dòng ``GPT: đã kiểm REVIEW-GPT `<sha7>` (<link>), thêm <k> mục, <j> mục sai / không kiểm được`` (mục đúng vào trục kèm `nguồn: GPT (GPT-<N>-<k>)`; mục sai / không kiểm được vào `## GPT`; không gỡ mục chặn của mình). Chưa có thì đăng dòng ``GPT: chưa có báo cáo cho `<sha7>` `` (phiên điều phối sẽ gửi §3.2b khi GPT xong).
   - KHÔNG ghi dòng `Neon:` và KHÔNG ghi mục `## Neon`.
   - Giữ đủ các mục `## Spec`, `## Standards`, `## Correctness`, `## Tóm tắt` (và `## GPT` chỉ khi đã kiểm báo cáo và có mục sai / không kiểm được).
6. Không merge, kể cả `risk:low`.
Dòng cuối: `AUTO-CHILD: [PR #<N>] REVIEW PASS @<sha7>`, `AUTO-CHILD: [PR #<N>] REVIEW CHANGES @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.2b Kiểm báo cáo `REVIEW-GPT:` (`review-agy`, `--conversation <reviewConversationId>`, `cwd = C:\workspace\Project-2C-review`)

```text
[agy-issues] [PR #<N>] Kiểm báo cáo GPT @<sha7> (<link comment REVIEW-GPT>).
Bạn đã đăng REVIEW @<sha7> của PR này (<link comment REVIEW>); báo cáo GPT cho cùng head vừa có: `REVIEW-GPT`, <n> phát hiện, mã `GPT-<N>-<k>`. Làm theo `review-pr` §5, đoạn "Kiểm báo cáo của người review thứ hai", ở worktree `C:\workspace\Project-2C-review` (chỉ đọc, không sửa file, không commit): kiểm `git rev-parse HEAD` trùng `<sha40>`. Đọc toàn bộ thân báo cáo (bộ đếm `Phát hiện:` có thể hụt). Đăng **REVIEW cuối** cho head đó: một comment REVIEW đầy đủ (mọi mục của REVIEW trước của bạn cùng các mục GPT đã kiểm), đoạn mở đầu có `Correctness: rà nội tại Neon/Helium mức <low|med|high> (agy-issues)`, câu `Phiên review: review-agy (agy-issues).`, và dòng ``GPT: đã kiểm REVIEW-GPT `<sha7>` (<link comment REVIEW-GPT>), thêm <k> mục, <j> mục sai / không kiểm được``. Không gỡ mục chặn nào của mình; CHANGES khi còn ≥ 1 mục chặn. Đọc lại trạng thái CI ngay trước khi đăng. Không merge, không ghi dòng `Neon:` hay mục `## Neon`.
Dòng cuối: `AUTO-CHILD: [PR #<N>] REVIEW PASS @<sha7>`, `AUTO-CHILD: [PR #<N>] REVIEW CHANGES @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.3 CI đỏ (`coding-agy`, `--conversation <id>`, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [PR #<N>] CI đỏ @<sha7> ở <tên check>. Ở checkout chính `C:\workspace\Project-2C`, chạy `gh pr checkout <N>` (về nhánh PR, kéo head mới nhất). Đọc log (`gh pr checks <N>` lấy id run đỏ, rồi `gh run view <id> --log-failed`), tìm nguyên nhân, sửa, chạy `pnpm verify` xanh từ PowerShell. Trước khi push, chạy `gh pr checks <N>` lần nữa: check nào vừa đỏ thì sửa luôn trong cùng lần push; check còn chạy thì không chờ. Commit theo pathspec và push. Nếu log chứng minh rõ là lỗi chập chờn: commit rỗng `chore: re-run CI (<lý do>)` rồi push. Không dùng `gh run rerun` (head không đổi).
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.4 `REVIEW: CHANGES` (`coding-agy`, `--conversation <id>`, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [PR #<N>] `REVIEW: CHANGES` @<sha7> (<link comment>). Ở checkout chính `C:\workspace\Project-2C`, chạy `gh pr checkout <N>`. Đọc comment REVIEW đó. Với mỗi mục `[chặn]`: kiểm lại trên code xem có đúng không rồi mới sửa. Mục `[không chặn]` không bắt buộc. Mục `[chặn]` mà bạn có bằng chứng cụ thể là sai: KHÔNG sửa, đăng một comment trên PR nêu lý do kèm bằng chứng. Chạy `pnpm verify` xanh từ PowerShell; cập nhật thân PR nếu mục "Ghi chú OPEN liên quan" hay phần kiểm tra đổi (với PR sửa phát hiện có "Ngân sách": cập nhật đủ 3 mục "Test đỏ khi gỡ phần sửa", "Quét cùng mẫu", "Cỡ so ngân sách"). Mục chặn vì cỡ vượt 1,5 lần ngân sách: không sửa vặt rồi push, kết thúc bằng `CẦN OWNER — tách PR hay Owner đồng ý cỡ`.
Trước khi push, chạy `gh pr checks <N>`: check nào đã đỏ thì đọc log (`gh run view <id> --log-failed`) và sửa luôn trong cùng lần push; check còn chạy thì không chờ. Commit theo pathspec và push.
Nếu KHÔNG file nào phải đổi (mọi mục chặn chỉ ở thân PR và không check nào đỏ): sửa thân PR, không commit rỗng, không push; ghi comment ra file tạm rồi `gh pr comment <N> --body-file <file>` với dòng đầu đúng là:
XIN XEM LẠI: head `<sha7>` (agy-issues).
kèm lý do (đã sửa thân PR theo <link comment REVIEW>).
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>`, `AUTO-CHILD: [PR #<N>] XIN XEM LẠI @<sha7>`, `AUTO-CHILD: [PR #<N>] KHÔNG ĐỒNG Ý — <mục>: <lý do>` (phần sửa được vẫn push), hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

### 3.4b `CHANGES` và CI đỏ: tin gộp (`coding-agy`, `--conversation <id>`, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [PR #<N>] `REVIEW: CHANGES` @<sha7> (<link comment>) và CI đỏ @<sha7> ở <tên check>. Sửa cả hai rồi push một lần.
<thân §3.3 từ "Ở checkout chính" tới hết câu "Không dùng `gh run rerun` (head không đổi).">
<thân §3.4 từ "Đọc comment REVIEW đó." tới hết câu "Commit theo pathspec và push.">
CI đỏ nên head phải đổi: không dùng `XIN XEM LẠI` ở lượt này. Nếu mục chặn chỉ ở thân PR và CI chỉ chập chờn: sửa thân PR, commit rỗng `chore: re-run CI (<lý do>)` rồi push.
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>`, `AUTO-CHILD: [PR #<N>] KHÔNG ĐỒNG Ý — <mục>: <lý do>`, hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

*(Nếu `codingConversationId` không còn khi gửi §3.3 / §3.4 / §3.4b / §3.8: chạy `agy -p` mới kèm `<đoạn chung §3.0>` và câu "Đọc Issue #<I>, thân PR #<N> và các comment REVIEW trước khi làm.")*

### 3.8 `main` đi trước (`coding-agy`, `--conversation <id>`, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [PR #<N>] `main` có commit code sau bản CI đã test, nên `merge-pr` từ chối. Ở checkout chính `C:\workspace\Project-2C`: `gh pr checkout <N>`, `git fetch origin`, `git merge --no-edit origin/main` (không rebase, không force-push), sửa xung đột nếu có, `pnpm verify` xanh từ PowerShell, push; chạy lại `node tools/notes-for.mjs --diff` và cập nhật mục "Ghi chú OPEN liên quan" của thân PR nếu đổi. Không dùng `gh pr update-branch` (nhánh local phải trùng head trên GitHub thì `merge-pr` mới dọn được nhánh).
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```
