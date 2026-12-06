# Prompt cho Neon: dựng skill `agy-issues` (ADR-0001 phụ lục M19)

> Owner quyết ngày 06–07/12/2026 (ADR-0001 phụ lục M19, PR #1733): Project-2C không còn "chỉ Claude Code", Neon làm việc như Claude, và Neon có pipeline riêng chạy hàng đợi Issue. Claude soạn prompt dưới đây; Neon dựng skill, tài liệu dựng máy và bảng thử trong một PR riêng.

## Owner chạy thế nào

1. Mở Antigravity ở `C:\workspace\Project-2C`, một conversation mới với Gemini 4 Neon, chế độ cho chạy lệnh không hỏi. Checkout chính sạch, ở `main`; không phiên Claude nào chạy ở checkout chính hay `C:\workspace\Project-2C-review`.
2. Dán nguyên khối dưới.
3. Neon trình kế hoạch và các chỗ cần anh quyết trước khi viết (mục "Cách làm" của prompt).

## Prompt

```text
Bạn là Gemini 4 Neon trong Antigravity, làm việc ở repo Project-2C (`C:\workspace\Project-2C`, GitHub `AlexH-AI/Project-2C`). Trả lời Owner bằng tiếng Việt, gọi là "anh".

## Bối cảnh
- Owner quyết ngày 06–07/12/2026 (ADR-0001 phụ lục M19, PR #1733): Project-2C không còn "chỉ Claude Code". Claude Code và Neon cùng làm spec, code, test, review, tài liệu theo cùng luật. PR #1733 chưa merge thì `main` vẫn ghi luật cũ: đọc phụ lục M19 trên nhánh của PR đó (`gh pr diff 1733`); đó là quyết định có hiệu lực.
- Claude hết hạn mức khoảng 3 ngày (tới khoảng 09–10/12/2026). Anh muốn Neon tự chạy hàng đợi Issue như pipeline `auto-issues` của Claude. Hàng đợi đang chờ nằm ở HANDOFF (`node tools/handoff.mjs read`, mục "Bước kế tiếp chính xác", dòng có chữ "Hàng đợi:").
- Luật chung của repo ở `CLAUDE.md`: tên vậy nhưng áp cho cả Neon. Quy ước theo vùng ở `.claude/rules/*.md` (Claude Code tự nạp theo `paths:`; bạn phải tự đọc file khớp trước khi sửa vùng đó) và `CLAUDE.md` của từng package. Quyết định: `docs/decisions/` (ADR-0001 phụ lục M11, M15, M17, M18, M19).

## Việc
Dựng skill `agy-issues` của Neon: chạy hàng đợi Issue không cần Owner ngồi trực, cùng quy trình với `.claude/skills/auto-issues/SKILL.md`. Đọc hết file đó và các file nó dựa vào: `.claude/skills/review-pr/SKILL.md`, `docs/process/REVIEW-CHECKLIST.md`, `.claude/skills/tdd/`, `tools/auto-wait.mjs`, `tools/merge-pr.mjs`, `tools/pr-status.mjs`, `tools/pr-core.mjs`, `tools/session-core.mjs`, `docs/agents/issue-tracker.md`. Giữ nguyên quy trình, trừ hai điểm khác dưới đây và những gì chúng kéo theo.

### Khác 1: chỉ Neon review
- Không có Claude. Bỏ hẳn: `tools/neon-review.mjs` (start / status / stop), `auto-wait neon`, `auto-wait review --final`, "REVIEW cuối", brief §3.2b, dòng `Neon:` trong REVIEW. Không sửa các file đó.
- Mỗi head một conversation Neon MỚI để review, không bao giờ là conversation đã viết code. Nó làm trong worktree `C:\workspace\Project-2C-review` (detached ở đúng head, chỉ đọc, không commit) theo `review-pr`: chọn mức theo nhãn `risk:*`, spec, checklist, ba trục, không đọc comment review cũ trước khi tự kết luận (§0 của skill đó).
- Skill `code-review` có sẵn của Claude Code không có ở Neon. Thay bằng một lượt rà lỗi đúng / sai của chính Neon, sâu theo mức: low chỉ các lỗi chắc chắn; med thêm lỗi có thể xảy ra, mỗi lỗi kèm kịch bản; high mọi phát hiện. PR chỉ docs không có lượt này, như `review-pr`.
- Thước chặn: bài thử M17 cho thấy Neon xếp chặn quá tay (7 mục khi Claude xếp 1; `CHANGES` sai ở PR #1630). Mục chặn phải có kịch bản lỗi cụ thể trên code (đầu vào → kết quả sai) hoặc vi phạm một luật có ghi trong repo. Còn lại là ghi chú không chặn, kèm mức, trục và nhãn đích (`review-pr` §4, ADR-0001 M14).
- Comment REVIEW đúng khuôn của `review-pr` §4 mà `tools/session-core.mjs` đọc (dòng đầu `REVIEW: PASS` hay `REVIEW: CHANGES`, SHA của head); đoạn mở đầu có câu `Phiên review: review-agy (agy-issues).` Kiểm bằng `node tools/auto-wait.mjs review <N> --once`: mã 0 là PASS, 1 là CHANGES, ở đúng head.
- Vòng review: lặp tới PASS, không trần, như M11 (Owner quyết M19). Thước chặn ở trên là thứ giữ cho vòng lặp không kéo dài vì mục chặn sai; phiên code vẫn báo `KHÔNG ĐỒNG Ý` kèm bằng chứng khi mục chặn sai, và phiên điều phối hỏi Owner như `auto-issues`.

### Khác 2: không có /clear, /new — giữ sidebar gọn
Claude đề xuất cơ chế dưới, nhưng chưa thử. Thử từng bước trên máy trước khi skill dựa vào nó, và ghi kết quả vào tài liệu dựng máy:
- Phiên điều phối: một conversation do Owner mở cho mỗi đợt. Việc con không mở conversation trong IDE.
- Mỗi việc mới (làm một Issue, review một head, PR sổ, đề xuất gom sổ) là một lần `agy -p` headless mới: context sạch, thay cho `/clear`. Chạy nền, ghi output JSON ra file. Việc tiếp của cùng PR (sửa theo `CHANGES`, CI đỏ, `main` đi trước, câu trả lời của Owner) là `agy -p --conversation <id>` của conversation code đang giữ PR đó: thay cho `SendMessage` không `/clear`.
- Id của mọi conversation con ghi vào một file trạng thái ngoài repo, ví dụ `C:\workspace\agy-issues\state.json`. Không đặt trong `C:\workspace\neon-review\` (thư mục của Neon review M17).
- Khi một Issue xong (PR đã merge, và PR sổ đã merge hay "sổ không đổi"): `agy conversations clean <id…> --yes` với đúng các id của Issue đó. Không bao giờ chạy `clean` không kèm id, không dùng `--older-than`, `--min-size`, `--keep-recent`: các cờ đó xóa cả conversation của Owner và của Neon review M17.
- Thử trước tiên: tạo một conversation bỏ đi bằng `agy -p`, xem nó có hiện ở sidebar của IDE không; rồi `agy conversations clean <id> --yes` và xem nó có mất khỏi `agy conversations list` và khỏi sidebar không. Thử `--project`: conversation con nên nằm dưới một project riêng (ví dụ `agy-issues`), không lẫn với conversation của Owner. Phiên điều phối cuối đợt cũng dọn được.
- `tools/neon-review-core.mjs` đã có cách lấy id conversation từ output JSON của `agy -p` và chạy tiếp sau khi hết hạn mức (`--conversation`): đọc để học, không sửa.
- Hạn mức: mỗi lúc chỉ một `agy -p` con chạy (bài thử M17: hai lần chạy song song hết hạn mức Google AI Pro sau khoảng 12 phút). Hết hạn mức thì chờ tới giờ mở lại rồi chạy tiếp bằng `--conversation`, không tính là lỗi.

### Bảng đối chiếu cơ chế
`auto-issues` dựa vào cơ chế của app Claude. Với mỗi cơ chế, ghi cái tương đương ở Antigravity / `agy` đã thử, hoặc ghi "không có" kèm cách thay:
- `/goal` và hai dòng kết thúc `AUTO: XONG` / `AUTO: DỪNG — …`; lượt tự đánh thức khi lệnh nền xong;
- `start_session`, `clear_session`, `SendMessage`, `list_sessions`, `list_events` (đọc dòng `AUTO-CHILD` cuối của phiên con; ở đây đọc từ output của `agy -p`);
- lệnh chờ nền `node tools/auto-wait.mjs … --timeout 15`, `TaskStop`; không polling dày;
- `AskUserQuestion`, `PushNotification` (Owner có thể không ngồi xem);
- hook gợi ý `review-pr`; `.claude/rules` và `CLAUDE.md` của package tự nạp;
- `code-review` theo mức.
Phiên điều phối phải chạy tiếp được sau khi bị ngắt: mỗi nhịp đọc lại GitHub và file trạng thái, không dựa vào trí nhớ (§2 "Mỗi nhịp" của `auto-issues`).

### Giữ nguyên như auto-issues
- Kiểm đầu; hàng đợi (theo "Bị chặn bởi"); định nghĩa Issue xong; brief §3.1, §3.3, §3.4, §3.4b, §3.5–§3.8 (đổi tên phiên); PR sổ sau mỗi merge; đề xuất gom sổ khi hết hàng; dừng hỏi Owner ở G1–G7, spec mâu thuẫn, `CẦN OWNER`, `KHÔNG ĐỒNG Ý`.
- Merge chỉ bằng `node tools/merge-pr.mjs`, chạy từ worktree `C:\workspace\Project-2C-auto` (detached ở `origin/main`). Mọi mức risk (Owner quyết M19: như M11), thêm `--owner` khi `risk:med` / `risk:high`. CI xanh và `REVIEW: PASS` đúng head là bắt buộc. Không `--no-verify`, không bật auto-merge.
- Dấu PR: thân PR có dòng `Phiên code: coding-agy (agy-issues)` đứng riêng. KHÔNG dùng `(auto-issues)`: `PIPELINE_LINE` của `tools/pr-core.mjs` khớp đúng chữ đó, và `merge-pr` sẽ đòi báo cáo Neon M17 không bao giờ tới. Ở PR đầu tiên, chạy `node tools/merge-pr.mjs <N> --dry-run` để chắc.
- Phiên code làm ở checkout chính `C:\workspace\Project-2C`: commit theo pathspec, không `git add -A`; chạy pnpm từ PowerShell; `pnpm verify` xanh trước commit; TDD theo skill `tdd`.
- Không chạy cùng lúc với pipeline `auto-issues` của Claude, hay với bất kỳ phiên nào khác ở checkout chính / `Project-2C-review`.

### Quyền và luật chặn (G6, Owner duyệt "kèm luật chặn" 06–07/12/2026)
- Conversation con chạy không `--sandbox` (cần `gh` và `git push` bằng tài khoản Owner), với `--dangerously-skip-permissions`, kèm luật deny ghim bằng `--settings` ở mọi lần `agy -p`:
  - cấm `gh pr merge` gõ thẳng: chỉ phiên điều phối merge, qua `merge-pr`;
  - cấm ghi file trong rào "không tự sửa" (dưới);
  - push lên `main` đã bị ruleset `protect-main` và hook `.githooks/pre-push` chặn; không tắt hook.
- Thử từng luật như bảng ở `docs/setup/neon-review.md` mục 6 (dạng `command(regex:…)`, `write_file(<đường dẫn tuyệt đối có ổ đĩa, dấu />)`), ghi kết quả. Nhớ: luật `command(…)` chỉ chặn lệnh gõ thẳng, không chặn lệnh bọc (`cmd /c …`) hay ghép.
- Bảng thử đó chạy mọi lần với `--sandbox` (`docs/setup/neon-review.md` mục 6, đoạn mở đầu), nên kết quả "luật `write_file` ràng cả lệnh terminal" (lần Q4, Q6) chỉ đúng trong sandbox. Thử lại khi không `--sandbox`: lệnh terminal gõ thẳng, bọc (`cmd /c …`) và ghép có ghi được vào một đường dẫn trong rào không. Luật không ràng terminal thì ghi rõ trong tài liệu dựng máy và thân PR skill, để Owner duyệt G6 với đúng chỗ hở.
- Không đăng nhập, không đọc, in hay lưu token của `gh` hay `agy`. `agy` phải là bản gốc.

### Rào "không tự sửa" của agy-issues
Pipeline merge mà Owner không xem, nên không tự sửa: rào của `auto-issues` (đầu skill đó: `CLAUDE.md` ở gốc, `.claude/settings.json`, `.claude/skills/auto-issues/**`, `.claude/skills/review-pr/**`, `.claude/rules/*.md`, `.claude/hooks/review-pr-hint.mjs`, `docs/process/REVIEW-CHECKLIST.md`, `tools/{auto-wait,neon-review,git-files,merge-pr,pr-status,pr-core,session-core,session-io,notes-for,notes-core,review-hint-core}*`), cộng thư mục skill của chính `agy-issues`, và `AGENTS.md`, `GEMINI.md`, `.agent/**`, `.agents/**` ở gốc repo. Lý do phần cộng thêm: `agy` nạp quy tắc và hook từ thư mục làm việc, và hook chạy ngoài sandbox (`docs/setup/neon-review.md`, lần Q2, Q5, Q8). Issue chạm các file này thì bỏ khỏi hàng và báo Owner.

Lọc ở hàng đợi và ở bước merge là chưa đủ: `agy -p` nạp `AGENTS.md`, `GEMINI.md` và hook ở `.agent\` / `.agents\` của thư mục làm việc ngay lúc khởi động (lần Q2, Q6, Q7a), và hook chạy ngoài luật deny (lần Q5). Vậy trước mỗi `agy -p` chạy ở thư mục có thay đổi của PR (review một head ở `Project-2C-review`, chạy tiếp conversation code ở checkout chính bằng `--conversation`), phiên điều phối so `gh pr diff <N> --name-only` với rào. Chạm rào thì không chạy, dừng hỏi Owner.

## Sản phẩm
1. Skill `agy-issues` ở chỗ Antigravity nạp skill của workspace. Tra `agy help`, `agy changelog` hay tài liệu Antigravity cho đường dẫn đúng của bản đang cài (1.5.25 ngày 07/12/2026), ghi nguồn. Viết tiếng Việt như `auto-issues`, tự đủ nghĩa, kèm câu Owner gõ để chạy, để chạy tiếp sau khi dừng, và để chọn hàng đợi.
2. `docs/setup/agy-issues.md`: dựng máy (project, luật deny, file trạng thái, cách dọn conversation), bảng đối chiếu cơ chế, kết quả từng lần thử, những gì chưa thử được.
3. Một PR từ nhánh `task/agy-issues-skill`, thân PR nêu M19, bảng thử, chỗ chưa thử. PR này nằm trong rào: không tự merge, không chạy skill từ nhánh. Owner chọn người review (phiên Claude sạch hay một conversation Neon mới theo `review-pr`), rồi bảo merge bằng `node tools/merge-pr.mjs <N> --owner`.
4. Sau khi merge: chạy thử trên một Issue nhỏ do Owner chọn trước khi chạy cả hàng đợi.

## Cách làm
- Đọc trước, hỏi trước: đọc các file trên, rồi trình anh một kế hoạch ngắn (cơ chế nào thay cơ chế nào, thử gì) và những chỗ cần anh quyết. Chỉ viết khi anh đồng ý.
- Mỗi cơ chế phải thử trên máy trước khi skill dựa vào nó. Không đoán hành vi của `agy`; điều chưa thử thì ghi "chưa thử".
- Không sửa file nào ngoài thư mục skill mới và `docs/setup/agy-issues.md`. Cần sửa file khác (kể cả `tools/`, `docs/README.md`) thì hỏi anh trước.
```
