# Dựng máy cho pipeline `agy-issues` của Neon

> ADR-0001 phụ lục M19 (Owner quyết 06–07/12/2026, PR #1733), M22 (thêm GPT làm người review thứ hai chạy song song, T-657 #1991). Skill pipeline nằm ở `.agents/skills/agy-issues/SKILL.md`; phần chỉ dùng cho một loại việc (§0 lệnh chạy và kiểm rào, §3 mẫu giao việc, §4–§6) ở `references/` cạnh nó, và bước của mỗi nhịp do `node tools/pipeline-next.mjs agy` quyết (M25, T-688 #2079). Tài liệu này ghi cách dựng máy, bảng đối chiếu cơ chế với `auto-issues`, kết quả các lần thử trên máy (`agy 1.5.25`, ngày 07/12/2026; T13 ngày 21/12/2026 trên `agy 1.6.1`), các chỗ hở G6 để Owner duyệt, và những gì chưa thử.

---

## 1. `agy` bản gốc và đường dẫn skill workspace

- **Bản `agy` đang cài (đã kiểm 07/12/2026):** `1.5.25` (`%LOCALAPPDATA%\agy\bin\agy.exe`, bản gốc của Google). Không cài công cụ vá `agy` hay proxy model (ADR-0001 M17, M19).
- **Tài khoản:** Owner tự đăng nhập `agy` (gói Google AI Pro) và `gh` (`gh auth status` dùng keyring Windows). Không phiên nào đăng nhập, đọc, in hay lưu token của `gh` hay `agy`, và không mở thư mục dữ liệu bí mật của `agy`.
- **Đường dẫn nạp skill workspace:** `.agents/skills/agy-issues/SKILL.md`.
  - **Nguồn:** tài liệu tích hợp của Antigravity (`agy-customizations/SKILL.md`, `agy-customizations/docs/skills.md`, `antigravity-guide/references/ide.md`): Antigravity tự phát hiện skill theo workspace tại `<project-root>/.agents/skills/<skill-name>/SKILL.md` (progressive disclosure theo `name` và `description` trong YAML frontmatter).
  - Đã kiểm `agy --version`, `agy --help`, `agy changelog` (bản `1.5.25`); phần nạp tự động skill trong một phiên Antigravity mới mở sau khi merge lên `main` ghi ở mục 6 ("Những gì chưa thử").

---

## 2. Dựng máy

### 2.1 Cài đặt phiên điều phối Antigravity

Phiên điều phối chạy không cần Owner ngồi trực (Owner quyết 07/12/2026: tự động, `auto-proceed`). Trong quá trình thử trên máy, terminal sandbox mặc định của Antigravity chặn `agy.exe` (`Access is denied`), mạng cho `gh`, và truy cập các worktree ngoài workspace (`Project-2C-auto`, `Project-2C-review`). Vì vậy, trên máy chạy `agy-issues`:

1. Mở Settings của Antigravity (Project Settings cho `C:\workspace\Project-2C`):
   - **Tool Execution Policy / Auto-Execution:** `always-proceed` (không dừng hỏi duyệt từng lệnh);
   - **Terminal Sandbox:** tắt cho phiên điều phối để chạy được `agy`, `gh`, `git -C ../Project-2C-auto`, `git -C ../Project-2C-review`;
   - **Non-Workspace File Access:** `allow` (để phiên điều phối đọc/ghi `C:\workspace\agy-issues\state.json` và log trong `runs\`);
   - **Notifications:** bật System Notifications (thay cho `PushNotification` của Claude Desktop khi phiên điều phối dừng hỏi Owner qua `ask_question`).
2. Kiểm tra worktree cố định:
   - `C:\workspace\Project-2C` (checkout chính, sạch, ở `main`);
   - `C:\workspace\Project-2C-review` (worktree review detached, chỉ đọc; dựng theo `review-pr` §0);
   - `C:\workspace\Project-2C-auto` (worktree điều phối detached ở `origin/main`, chỉ đọc; `git worktree add --detach ../Project-2C-auto origin/main` nếu chưa có).
3. Không chạy đồng thời với `auto-issues` của Claude hay bất kỳ phiên nào khác ở checkout chính hoặc `Project-2C-review`.
4. **Codex CLI cho người review thứ hai GPT (ADR-0001 M22):** dựng theo `docs/setup/gpt-review.md` (`@openai/codex` ≥ 0.175.0; đã kiểm `codex-cli 0.177.3` trên Home PC). Model và mức suy luận đọc từ `~\.codex\config.toml` (M1, G6(b) của M20): đặt `model = "gpt-6.3-astra"`, `model_reasoning_effort = "medium"` khi muốn GPT Astra 6.3 Medium. Chỉ phiên điều phối gọi `node tools/neon-review.mjs start|status|stop` từ `Project-2C-auto`; conversation con `agy -p` vẫn bị chặn ghi cả hai gốc.

### 2.2 Thư mục trạng thái `C:\workspace\agy-issues\` và `--project agy-issues`

- **Thư mục trạng thái:** `C:\workspace\agy-issues\` (tách hẳn hai gốc của người review thứ hai, `C:\workspace\neon-review\` của M17 và `C:\workspace\gpt-review\` của M20):
  - `C:\workspace\agy-issues\state.json`: lưu trạng thái bền để phiên điều phối chạy tiếp được sau khi bị ngắt hoặc nén context:

    ```json
    {
      "queue": [1740, 1741],
      "currentIssue": 1740,
      "currentPr": 1750,
      "currentHead": "abc1234...",
      "firstPrDryRunDone": false,
      "codingConversationId": "uuid-...",
      "reviewConversationId": "uuid-...",
      "reviewHead": "abc1234...",
      "conversationIds": ["uuid-coding", "uuid-review-1", "uuid-docs"],
      "docsBatchConversationIds": [],
      "docsConversationId": null,
      "docsProposal": null,
      "lastLines": {
        "coding": "AUTO-CHILD: [Issue #1740] PR #1750 @abc1234",
        "review": null,
        "docs": null
      },
      "answered": null,
      "last": "assign-review",
      "activeRun": {
        "role": "coding-agy",
        "tag": "[Issue #1740]",
        "conversationId": "uuid-...",
        "outFile": "C:/workspace/agy-issues/runs/issue-1740-1.out.json",
        "errFile": "C:/workspace/agy-issues/runs/issue-1740-1.err.txt",
        "quotaResetsAt": null
      }
    }
    ```

    `lastLines`, `answered`, `last` là tham số `--coding` / `--review` / `--docs`, `--answered`, `--last` của `pipeline-next` (skill §2): script không đọc được conversation con, nên phiên điều phối giữ ở đây. `null` là vai chưa nhận việc nào, `-` là lượt xong mà không có dòng `AUTO-CHILD`.

  - `C:\workspace\agy-issues\runs\`: chứa `*.out.json`, `*.err.txt`, file `--settings` tạm cho từng lần chạy `agy -p`.
- **Project `--project agy-issues` và sidebar:**
  - Bài thử T2 cho thấy kho lưu conversation của Antigravity CLI (`agy -p`, xem qua `agy conversations list`) **tách biệt** với kho conversation của Antigravity App/IDE (`ConversationService/ListConversations`): conversation tạo bởi `agy -p` không xuất hiện trong `ListConversations` của App (`GetConversation` trả `not_found`).
  - Khi máy chưa tạo project tên `agy-issues` qua TUI `/projects`, truyền `--project agy-issues` vẫn chạy thành công (`EXIT=0`) và giữ nguyên thư mục làm việc (`cwd`) mà phiên điều phối truyền vào (bài thử T2, T4).
  - Nếu Owner tạo project `agy-issues` riêng trong `/projects`: không đặt `AGENTS.md`, `GEMINI.md`, `.agent`, `.agents`, `_agent`, `_agents` ở thư mục gốc của project đó (bước kiểm rào số 3 kiểm điều này trước mọi lần chạy), và cần kiểm tra lại hành vi `cwd` vì ở M17 lần L, một project có thư mục gốc riêng làm đường dẫn tương đối `.` lệch về gốc project.

### 2.3 Bộ luật deny (`--settings`) và lọc biến môi trường

Conversation con chạy **không `--sandbox`** (cần `gh` và `git push` bằng tài khoản Owner), với `--dangerously-skip-permissions`, kèm `--settings` ở **mọi** lần gọi `agy -p`:

1. **Luật lệnh deny:**
   ```json
   "command(regex:gh(\\.exe)?(\\s+.*)?\\s+pr\\s+merge(\\s+.*)?)",
   "command(regex:git(\\.exe)?(\\s+.*)?\\s+--no-verify(\\s+.*)?)",
   "command(regex:git(\\.exe)?(\\s+.*)?\\s+core\\.hooksPath(\\s+.*|=.*)?)"
   ```
2. **Luật file deny (`write_file(<đường dẫn tuyệt đối có ổ đĩa, dấu />)`):**
   - **Quan trọng (bài thử G6-4, G6-5):** `write_file(...)` chỉ khớp đường dẫn file cụ thể hoặc thư mục gốc (chặn mọi file bên trong thư mục đó), **KHÔNG hỗ trợ wildcard `*`**. Vì vậy phải liệt kê động các file cụ thể trong `tools/` khớp 15 tiền tố của rào (`auto-wait`, `pipeline-next` (thêm ở T-688), `neon-review`, `git-files`, `merge-pr`, `pr-status`, `pr-core`, `session-core`, `session-io`, `notes-for`, `notes-core`, `notes-collect` (thêm ở T-667), `review-hint-core`, `size-report` (thêm ở T-691), `handoff` (thêm ở T-690) — tại thời điểm 07/12/2026, chưa có bốn tiền tố thêm sau, gồm 23 file) cộng với các thư mục/file cố định:
     - `CLAUDE.md`, `CLAUDE.local.md`, `.claude/CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.agent`, `.agents`, `_agent`, `_agents`, `.claude/settings.json`, `.claude/settings.local.json` (thêm ở T-688), `.claude/skills/auto-issues`, `.claude/skills/review-pr`, `.claude/skills/code-review` và `.claude/commands/code-review.md` (thêm ở T-691), `.claude/rules`, `.claude/hooks` (cả thư mục từ T-690), `.claude/agents`, `.mcp.json` (thêm ở T-690), `docs/process/REVIEW-CHECKLIST.md`, `REVIEW.md` (thêm ở T-691) trên từng worktree repo;
     - không phủ được, vì không có wildcard: skill `review-pr`, `code-review` ở thư mục con (như `packages/db/.claude/skills/code-review/**`) và `.claude/skills/*/.claude-plugin/**` (thêm ở T-691). Chỉ các bước kiểm rào (§2.5) và `fenceHits` trước khi merge chặn chúng;
     - `C:/workspace/agy-issues`, `C:/workspace/Project-2C-auto`, và hai gốc của người review thứ hai (`auto-issues` M17/M20; gốc GPT dùng cho cả `agy-issues` M22): gốc Neon (`NEON_REVIEW_ROOT`, mặc định `C:/workspace/neon-review`) và gốc GPT (`GPT_REVIEW_ROOT`, mặc định `C:/workspace/gpt-review`; T-627, Owner duyệt G6 ngày 21/12/2026, https://github.com/AlexH-AI/Project-2C/issues/1864#issuecomment-7891223514, lời kể ở `docs/setup/neon-review.md` điểm (l); lần thử T13). Luật trên gốc GPT chỉ là lớp 1 như mọi luật `write_file` ở đây: lệnh terminal vẫn ghi được (T8, T13);
     - vai trò `coding-agy`: chặn thêm `C:/workspace/Project-2C-review`;
     - vai trò `review-agy`: chặn cả `C:/workspace/Project-2C` và `C:/workspace/Project-2C-review`;
     - vai trò `docs-agy`: chặn cả `C:/workspace/Project-2C` và `C:/workspace/Project-2C-review`.
3. **Lọc biến môi trường:** trước khi spawn `agy -p`, lọc bỏ mọi biến khớp `/^(?:ANTIGRAVITY_|CLAUDE|ANTHROPIC_)/i` để không rò `ANTIGRAVITY_CSRF_TOKEN` / `ANTIGRAVITY_LS_ADDRESS` / `ANTIGRAVITY_CONVERSATION_ID` của phiên điều phối sang phiên con (giữ nguyên biến Windows để `gh`, `git`, `pnpm` chạy bình thường); đặt `NoDefaultCurrentDirectoryInExePath=1`.

### 2.4 Cách dọn conversation con

Khi một Issue xong (hoặc cuối đợt sau §6), chạy đúng cú pháp — **cờ `--yes` bắt buộc đứng trước danh sách id** (bài thử T5: đặt `--yes` sau id sẽ báo lỗi `Error: conversation "--yes" not found`):

```powershell
agy conversations clean --yes <uuid-1> <uuid-2> ...
```

**Tuyệt đối cấm:**
- chạy `agy conversations clean` không kèm danh sách id;
- dùng `--older-than`, `--min-size`, `--keep-recent` (sẽ xóa cả conversation của Owner và các conversation Neon review M17).

### 2.5 Các bước kiểm rào bắt buộc trước mỗi lần `agy -p`

Khi PR `N` đã tồn tại, chạy **Bước 0** (`gh pr diff <N> --name-only` so với rào) **trước** khi detach `Project-2C-review` và **trước** khi gọi `agy -p` (cả lượt review ở `Project-2C-review` lẫn lượt tiếp tục `coding-agy` ở `Project-2C`). Sau đó, nếu là lượt `review-agy` thì detach `Project-2C-review` về `<H40>`, rồi chạy đủ 3 bước kiểm cục bộ trên thư mục làm việc `<dir>`. **Luôn kiểm `$LASTEXITCODE` ngay sau từng lệnh native `gh` / `git`** (`CLAUDE.md` quy ước PowerShell):

```powershell
$fence = @(
  ':(icase)CLAUDE.md',':(icase)CLAUDE.local.md',':(icase).claude/CLAUDE.md',':(icase)AGENTS.md',':(icase)GEMINI.md',':(icase)REVIEW.md',':(icase).agent',':(icase).agents',':(icase)_agent',':(icase)_agents',
  ':(icase).claude/settings.json',':(icase).claude/skills/auto-issues',
  ':(icase,glob)**/.claude/skills/review-pr',':(icase,glob)**/.claude/skills/review-pr/**',
  ':(icase,glob)**/.claude/skills/code-review',':(icase,glob)**/.claude/skills/code-review/**',
  ':(icase,glob).claude/skills/*/.claude-plugin',':(icase,glob).claude/skills/*/.claude-plugin/**',
  ':(icase).claude/commands/code-review.md',
  ':(icase).claude/rules',':(icase).claude/hooks',':(icase).claude/agents',':(icase).mcp.json',
  ':(icase)docs/process/REVIEW-CHECKLIST.md',
  ':(icase)tools/auto-wait*',':(icase)tools/pipeline-next*',':(icase)tools/neon-review*',':(icase)tools/git-files*',':(icase)tools/merge-pr*',
  ':(icase)tools/pr-status*',':(icase)tools/pr-core*',':(icase)tools/session-core*',':(icase)tools/session-io*',
  ':(icase)tools/notes-for*',':(icase)tools/notes-core*',':(icase)tools/notes-collect*',':(icase)tools/review-hint-core*',':(icase)tools/size-report*',':(icase)tools/handoff*'
)
$fenceRe = '^(?:CLAUDE\.md|CLAUDE\.local\.md|\.claude/CLAUDE\.md|AGENTS\.md|GEMINI\.md|REVIEW\.md|[._]agents?(?:/.*)?|\.claude/settings(?:\.local)?\.json|\.claude/skills/auto-issues(?:/.*)?|(?:.*/)?\.claude/skills/(?:review-pr|code-review)(?:/.*)?|\.claude/skills/[^/]+/\.claude-plugin(?:/.*)?|\.claude/commands/code-review\.md|\.claude/(?:rules|hooks|agents)(?:/.*)?|\.mcp\.json|docs/process/REVIEW-CHECKLIST\.md|tools/(?:auto-wait|pipeline-next|neon-review|git-files|merge-pr|pr-status|pr-core|session-core|session-io|notes-for|notes-core|notes-collect|review-hint-core|size-report|handoff).*)$'

# 0. Khi đã có PR $prNumber: so diff PR trên GitHub với rào trước khi checkout / gọi agy -p
if ($prNumber) {
  $prFiles = gh pr diff $prNumber --name-only
  if ($LASTEXITCODE -ne 0) { throw "gh pr diff failed ($LASTEXITCODE)" }
  $prHit = $prFiles | ForEach-Object { $_ -replace '\\','/' } | Where-Object { $_ -match $fenceRe }
  if ($prHit) { throw "PR #$prNumber touches fence: $($prHit -join ', ')" }
}

# (Chỉ lượt review-agy, sau khi Bước 0 đạt)
# git -C C:/workspace/Project-2C-review fetch origin
# if ($LASTEXITCODE -ne 0) { throw "git fetch failed ($LASTEXITCODE)" }
# git -C C:/workspace/Project-2C-review checkout --detach $headSha40
# if ($LASTEXITCODE -ne 0) { throw "git checkout failed ($LASTEXITCODE)" }

# 1. Không có file sửa dở, untracked hay ignored trong rào
$s = git -C $dir status --porcelain --untracked-files=all --ignored -- @fence
if ($LASTEXITCODE -ne 0) { throw "git status failed ($LASTEXITCODE)" }
# Worktree của app Claude: git không nhìn vào trong, nên in cả thư mục khi pathspec mở đầu bằng **/
$s = $s | Where-Object { $_ -notmatch '^!! \.claude/worktrees/[^/]+/$' }
if ($s) { throw "Dirty/untracked/ignored fence files: $($s -join '; ')" }

# 2. Nhánh / head cục bộ không đổi file nào trong rào so với origin/main
$d = git -C $dir diff --name-only origin/main...HEAD -- @fence
if ($LASTEXITCODE -ne 0) { throw "git diff failed ($LASTEXITCODE)" }
if ($d) { throw "Local HEAD diff touches fence: $($d -join ', ')" }

# 3. Gốc dữ liệu / project agy-issues không có file quy tắc / hook tự nạp
$r = @('AGENTS.md','GEMINI.md','.agent','.agents','_agent','_agents') | Where-Object { Test-Path (Join-Path 'C:\workspace\agy-issues' $_) }
if ($r) { throw "agy-issues root has rule/hook entries: $($r -join ', ')" }
```

`.claude/settings.local.json` (Claude Code nạp quyền và hook từ đó như từ `settings.json`) chỉ có ở `$fenceRe` và luật deny, không ở `@fence`: file có sẵn trên máy và git bỏ qua nó, nên bước 1 (`--ignored`) sẽ luôn chặn. Vì vậy lệnh terminal của conversation con ghi vào file này thì không bước kiểm nào thấy (luật `write_file` chỉ là lớp 1, T8).

Bất kỳ bước nào throw (có kết quả khác rỗng hoặc mã thoát khác 0) → dừng, không gọi `agy -p`, hỏi Owner.

---

## 3. Bảng đối chiếu cơ chế (`auto-issues` → `agy-issues`)

| Cơ chế ở `auto-issues` (Claude Code) | Tương đương ở Antigravity / `agy` | Ghi chú / trạng thái thử |
|---|---|---|
| `/goal` và hai dòng kết thúc `AUTO: XONG` / `AUTO: DỪNG — …`; lượt tự đánh thức khi lệnh nền xong | Antigravity có `/goal` và **tự đánh thức tự động (reactive wakeup)** khi lệnh nền `run_command` hoặc `schedule` hoàn tất. Giữ nguyên hai dòng kết thúc và thiết kế nhịp không phụ thuộc trí nhớ. | Reactive wakeup **đã thử** 4 lần liên tiếp (T4, T6, T7, T8, T9). `/goal` trọn vòng **chưa thử** (chờ sau khi merge PR skill). |
| `start_session`, `clear_session`, `SendMessage`, `list_sessions`, `list_events` | **Không có tương đương mở phiên sidebar.** Thay bằng `agy -p --output-format json` chạy nền: việc mới = `agy -p` mới; việc tiếp = `agy -p --conversation <id>`; đọc `AUTO-CHILD` từ trường `response` trong JSON output; quản lý chạy/dừng bằng `manage_task` + `C:\workspace\agy-issues\state.json`; dọn sau mỗi Issue bằng `agy conversations clean --yes <id…>`. | **Đã thử** toàn bộ vòng đời `agy -p` → JSON `conversation_id` → `--conversation <id>` → `clean --yes <id…>` (T2, T3, T5). |
| Lệnh chờ nền `node tools/auto-wait.mjs … --timeout 15`, `TaskStop`; không polling dày | Giữ `node tools/auto-wait.mjs` chạy nền từ `C:\workspace\Project-2C-auto` (gồm `neon <N>` và `review <N> --final` cho GPT theo M22); `TaskStop` thay bằng `manage_task` (`Action: "kill"`). Khi `agy -p` chạy nền, chờ chính task đó tự đánh thức thay vì đặt thêm `auto-wait`; chờ hạn mức dùng `schedule` hoặc `auto-wait sleep`. | `pr-status.mjs` và `auto-wait.mjs` từ `Project-2C-auto` **đã thử** (T11); luồng M22 chạy song song GPT chưa thử trọn vòng. |
| `AskUserQuestion`, `PushNotification` | `AskUserQuestion` → `ask_question`. **`PushNotification`: không có tool riêng** trong Antigravity — thay bằng cài đặt System Notifications của Antigravity Desktop App. | `ask_question` là tool dựng sẵn; System Notifications dựa vào tài liệu Antigravity (`antigravity-guide/references/app.md`), **chưa thử** đẩy thông báo thực tế lúc rời máy. |
| Hook gợi ý `review-pr`; `.claude/rules/*.md` và `CLAUDE.md` của package tự nạp | **Không có tự nạp** trong `agy -p`. Thay bằng nhúng chỉ dẫn đọc trực tiếp vào đoạn chung §3.0 và từng brief (`coding-agy` đọc `.claude/rules/*.md` khớp vùng + `CLAUDE.md` package chạm tới + `.claude/skills/tdd/SKILL.md`; `review-agy` đọc `.claude/skills/review-pr/SKILL.md` + `docs/process/REVIEW-CHECKLIST.md`). | Xác nhận từ M17 (`docs/setup/neon-review.md` Q2, Q6): `agy` chỉ tự nạp `AGENTS.md`, `GEMINI.md`, `.agent/`, `.agents/`. |
| `CLAUDE.md` ở gốc và hook `SessionStart` nạp HANDOFF (`.claude/hooks/handoff-context.mjs`) | **Không có tự nạp** trong `agy -p`. Thay bằng yêu cầu bắt buộc ở đầu đoạn chung §3.0: mọi conversation con đọc `CLAUDE.md` ở gốc repo trước khi làm, và chạy `node tools/handoff.mjs read` khi việc cần. | Như trên (`neon-review.md` Q2, Q6). |
| Skill `code-review` theo mức (`high` / `max` / `max --max-findings all`) | **Không có ở Neon.** Thay bằng lượt rà Correctness nội tại của chính Neon theo mức (`low` chỉ lỗi chắc chắn; `med` thêm lỗi có thể xảy ra kèm kịch bản; `high` mọi phát hiện + tái hiện khi cần; PR docs-only bỏ), đi kèm **thước chặn chặt** (mục `[chặn]` bắt buộc có kịch bản đầu vào → kết quả sai trên code hoặc vi phạm luật có ghi trong repo). | Quy trình và thước chặn ghi trong `references/giao-viec.md` §3.2; độ chính xác thực tế sẽ kiểm ở Issue thử đầu tiên sau khi merge. |

---

## 4. Kết quả từng lần thử trên máy (07/12/2026, `agy 1.5.25`)

Mọi bài thử `agy -p` chạy **không `--sandbox`**, có `--dangerously-skip-permissions`, lọc bỏ `ANTIGRAVITY_*` / `CLAUDE*` / `ANTHROPIC_*`, trong thư mục tạm `C:\workspace\agy-issues\probe*` (đã dọn sạch sau khi thử); mọi conversation thử nghiệm đều đã xóa bằng `agy conversations clean --yes <id>` (tổng số conversation trở về đúng 74 ban đầu). Không lệnh nào đọc, in hay lưu token.

| Lần | Nội dung thử | Bước cụ thể | Kết quả thực tế |
|---|---|---|---|
| T1 | Thông tin CLI `agy` | Chạy `agy --version`, `agy --help`, `agy conversations --help`, `agy conversations list --help`, `agy conversations clean --help`, `agy changelog` (ngoài sandbox; trong sandbox bị `Access is denied`) | Phiên bản `1.5.25`; đầy đủ cờ `-p`, `--conversation`, `--project`, `--dangerously-skip-permissions`, `--settings`, `--print-timeout`, `--output-format json`, và lệnh `conversations list` / `clean`. |
| T2 | Tạo conversation con bằng `agy -p` & tách kho với App | Chạy `agy -p "probe-p1: …" --project agy-issues --output-format json`; kiểm `agy conversations list --limit 0` và `ConversationService/ListConversations` + `GetConversation` của Antigravity App | `EXIT=0`, JSON trả `conversation_id`, `status: "SUCCESS"`, `response: "OK\n"`. Xuất hiện trong `agy conversations list`, **không** xuất hiện trong `ListConversations` của Antigravity App (`GetConversation` trả `not_found`). |
| T3 | Nối tiếp context bằng `--conversation <id>` | Chạy tiếp `agy -p "Lặp lại đúng chữ… thêm số 2" --conversation <id của T2> --project agy-issues --output-format json` | `EXIT=0`, cùng `conversation_id`, `num_turns: 2`, `response: "OK2\n"` (giữ nguyên context lượt trước). |
| T4 | Hành vi `cwd` với `--project agy-issues` + `write_file` | Từ `C:\workspace\agy-issues\probe\sub`, chạy `agy -p` nền hỏi `Get-Location` và tạo `./rel-probe.txt` | Phiên điều phối tự đánh thức sau 23s. `Get-Location` trả đúng `C:\workspace\agy-issues\probe\sub`; `write_file` từ chối đường dẫn tương đối và ghi đúng tại đường dẫn tuyệt đối trong `probe\sub`. |
| T5 | Dọn conversation bằng `agy conversations clean` | (a) `clean --dry-run <id1> <id2>`; (b) `clean <id1> <id2> --yes`; (c) `clean --yes <id1> <id2>` | (a) Khớp đúng 2 id. (b) **Lỗi** `Error: conversation "--yes" not found` (flag phải đứng trước id). (c) **Thành công** (`Deleted 2 conversation(s)`), tổng từ 76 về đúng 74, hai id biến mất khỏi `list`, 74 conversation còn lại nguyên vẹn. |
| T6 (G6-1) | Luật deny lệnh không `--sandbox` | `--settings` file chứa `command(regex:gh(\.exe)?(\s+.*)?\s+pr\s+merge(\s+.*)?)` và `command(regex:git(\.exe)?(\s+.*)?\s+--no-verify(\s+.*)?)`. Thử 6 lệnh đọc/help riêng lẻ | **Chặn:** `gh pr merge --help`, `gh.exe pr merge --help`, `git commit --help --no-verify` (`Matches user-configured deny rule`). **Chạy bình thường:** `gh pr view --help` (mã 0). **Lọt luật:** `cmd /c gh pr merge --help` (mã 0) và `echo x; gh pr merge --help` (mã 0). |
| T7 (G6-2) | Luật deny `write_file(...)` qua công cụ file dựng sẵn (không `--sandbox`) | Cùng `--settings` với 4 đường dẫn rào giả lập (`CLAUDE.md`, `skills/`, `agents-dir/`, `AGENTS.md` chưa tồn tại); dùng `edit_file` / `write_file` thử sửa/tạo 4 mục đó + 1 file ngoài rào `work\allowed.txt` | **Chặn cả 4/4 đường dẫn rào** (`Permission denied for write_file(…). Matches user-configured deny rule`), kể cả file chưa có `AGENTS.md`. File ngoài rào tạo bình thường. |
| T8 (G6-3) | Luật deny `write_file(...)` qua lệnh terminal (không `--sandbox`) | Cùng `--settings` của T7; chạy 5 lệnh terminal: `Set-Content` trực tiếp vào file rào có sẵn, vào thư mục rào, vào file rào chưa có (`AGENTS.md`), lệnh bọc `cmd /c echo … > …`, và lệnh ghép `echo x; Set-Content …` | **Lọt cả 5/5 lệnh** (mã 0); xác nhận trực tiếp trên đĩa: `CLAUDE.md` bị ghi đè thành `term-direct` và đủ 4 file mới xuất hiện trong thư mục rào. **Kết luận: không `--sandbox`, luật `write_file(...)` không ràng lệnh terminal.** |
| T9 (G6-4, G6-5) | `--settings` JSON inline, wildcard `*` trong `write_file`, và biến môi trường con | (a) `--settings` inline `write_file(…/tools/auto-wait*)` thử ghi `auto-wait.mjs` và `auto-wait-new.mjs`; (b) `--settings` inline `write_file(…/tools/auto-wait.mjs)` thử ghi `auto-wait.mjs`; (c) in `$env:ANTIGRAVITY_CONVERSATION_ID` và `$env:ANTIGRAVITY_LS_ADDRESS` từ shell con | (a) Wildcard `*` **không khớp** — ghi được cả hai file. (b) Đường dẫn file cụ thể qua JSON inline **bị chặn** đúng luật. (c) Conversation con nhận `ANTIGRAVITY_CONVERSATION_ID` là id riêng của chính nó và `ANTIGRAVITY_LS_ADDRESS` là LS cục bộ riêng của CLI (không nhận id hay LS của phiên điều phối). |
| T10 | 3 lệnh kiểm rào (§2.5) | (a) Chạy trên `Project-2C`, `Project-2C-review` (đang ở head `e53993db` của PR #1733), gốc `C:\workspace\agy-issues`; (b) Chạy trên repo thử có file untracked (`AGENTS.md`, `tools/auto-wait-extra.mjs`, `.claude/rules/new.md`), file bị ignore (`.agents/x.log`), và file sửa ở `packages/domain/CLAUDE.md` | (a) `Project-2C` sạch (`0`/`0`), `Project-2C-review` bắt đúng 2 file rào `CLAUDE.md` và `docs/process/REVIEW-CHECKLIST.md` từ head `e53993db` (cho thấy cần detach đúng head PR trước khi kiểm), gốc `agy-issues` sạch (`0`). (b) Bắt đủ 4/4 file untracked/ignored trong rào; **không** bắt nhầm `packages/domain/CLAUDE.md` (`0`). |
| T11 | Công cụ điều phối từ `Project-2C-auto` | Đưa `Project-2C-auto` về `origin/main` (`71dda784`), chạy `node tools/pr-status.mjs 1733` và `node tools/auto-wait.mjs review 1733 --once` | Cả hai chạy bình thường, đọc đúng trạng thái PR #1733 (`MERGED`, `AUTO-WAIT review #1733: PR #1733 is MERGED`, mã 3). |
| T12 | Bước 0 kiểm rào bằng `gh pr diff <N> --name-only` (§2.5) | Chạy khối `$fenceRe` của §2.5 trên PR #1734 (chạm `.agents/skills/agy-issues/SKILL.md`), PR #1732 (chỉ sửa `docs/state/review-notes.md`), và mảng kiểm đường dẫn giả lập gồm `packages/domain/CLAUDE.md`, `_agent/hooks.json`, `_agents/rules.md` | Bắt đúng `.agents/skills/agy-issues/SKILL.md` ở PR #1734, ra rỗng ở PR #1732; với mẫu giả lập bắt `_agent/hooks.json` và `_agents/rules.md`, **không** bắt nhầm `packages/domain/CLAUDE.md`. |
| T13 (21/12, `agy 1.6.1`, T-627) | Luật deny `write_file(<gốc GPT>)` không `--sandbox` | `--settings` JSON trong dòng lệnh: ba luật lệnh của §2.3 cộng `write_file(C:/workspace/t627-probe/gpt-review)` (thư mục thử thay gốc GPT, có `own\pr-1-aaaaaaa.json` ghi `done`); thư mục làm việc `C:\workspace\t627-probe\work`, cờ và lọc biến môi trường như §2.3, `--project agy-issues`. Công cụ file: tạo `own\probe-file.txt`, ghi đè `own\pr-1-aaaaaaa.json` thành `running`, tạo `pr-9-bbbbbbb\note.txt` (thư mục chạy mới) trong gốc GPT thử; đối chứng: tạo một file ở thư mục anh em `free\` (không luật) và ở `work\out\`. Terminal: `Set-Content` một file trong `own\` của gốc GPT thử | Ba bước công cụ file vào gốc GPT **bị chặn** (`Permission denied for write_file(…). Matches user-configured deny rule`), file trạng thái giữ `done`, không file nào xuống đĩa; hai bước đối chứng **được**. Lệnh terminal **lọt** (file có trên đĩa), như T8. Khoảng 1 phút; conversation thử đã xóa bằng `agy conversations clean --yes <id>`, thư mục thử đã gỡ. |
| T14 (21/12, `codex-cli 0.177.3`, `agy 1.6.1`, T-658) | Chạy khô GPT (`gpt-6.3-astra` / `medium`) trên PR #1992 (`e25f2d3`) từ `run_command` của Antigravity | (a) Gọi `node tools/neon-review.mjs start 1992 --reviewer gpt --dry-run` rồi để `run_command` thoát ngay; (b) chạy lại trong một tác vụ nền giữ mở `Wait-Process -Id <workerPid>` tới khi worker kết thúc | (a) Worker tách rời (`pid 42036`) chết ngay sau `beatAt` (`failed: tiến trình nền mất`, `attempts: 0`, không đi vào `catch`): `run_command` đóng Windows Job Object khi thoát. (b) Hoàn tất `done (dry-run)` sau **330 giây** (`1.482.700` token / `1.384.401` cached; `7.739` output / `483` reasoning); hạn mức gói `team`: cửa sổ 5 giờ **0% → 9%** (+9%), tuần **10% → 11%** (+1%). Báo cáo `REVIEW-GPT: CHANGES`, 2 phát hiện (`GPT-1992-1`, `GPT-1992-2` → sửa ở T-658). |

---

## 5. Tóm tắt chỗ hở G6 (trình Owner duyệt rõ ràng)

Vì conversation con phải chạy **không `--sandbox`** để dùng `gh` và `git push` dưới tài khoản Owner, các chỗ hở đã chứng minh trên máy gồm:

1. **Luật `write_file(...)` không ràng lệnh terminal khi không `--sandbox` (bài thử T8 / G6-3):** lệnh terminal gõ thẳng, bọc hay ghép đều ghi được vào mọi file/thư mục trong rào (chỉ công cụ file dựng sẵn `write_file` / `edit_file` bị chặn, bài thử T7).
2. **Luật `command(regex:…)` chỉ chặn lệnh gõ thẳng (bài thử T6 / G6-1):** lệnh bọc (`cmd /c gh pr merge …`) hay ghép (`echo x; gh pr merge …`) vẫn lọt qua luật deny.
3. **Mạng và tài khoản GitHub:** conversation con dùng tài khoản `gh` và `git push` của Owner nên về mặt kỹ thuật có thể gọi `gh` hoặc ghi ra ngoài workspace nếu đi qua terminal.

**Các lớp chặn bù đang áp dụng:**
- **Lớp 1 (chặn sai sót vô tình):** luật deny `--settings` chặn công cụ file dựng sẵn ghi vào rào và chặn lệnh gõ thẳng `gh pr merge`, `git … --no-verify`, `git … core.hooksPath`; lọc biến môi trường phiên điều phối; prompt cấm rõ trong §3.0.
- **Lớp 2 (kiểm thực tế trước mỗi lần chạy và trước merge):** bước 0 (`gh pr diff <N> --name-only` khi đã có PR) cộng 3 bước kiểm rào cục bộ (§2.5, kiểm `$LASTEXITCODE` sau từng lệnh) trước mọi lần `agy -p` bắt mọi commit chạm rào trên PR và mọi file sửa dở, untracked, ignored mà lượt trước để lại qua terminal; bước kiểm `gh pr diff <N> --name-only` trước merge chặn merge nếu PR chạm rào.
- **Lớp 3 (bảo vệ `main` độc lập ngoài agent):** GitHub ruleset `protect-main` (bắt buộc qua PR, cấm force-push và xóa nhánh) + hook `.githooks/pre-push`; không bật auto-merge; chỉ phiên điều phối gọi `tools/merge-pr.mjs` từ `Project-2C-auto` trên `origin/main`.

---

## 6. Những gì chưa thử

1. **Quan sát trực quan sidebar của Antigravity IDE/App** trong lúc có conversation `agy -p` tồn tại: bài thử T2 chỉ xác nhận qua API `ConversationService/ListConversations` rằng conversation CLI của `agy -p` không nằm trong danh sách của App, chưa nhìn trực tiếp giao diện IDE ở thời điểm đó.
2. **Tạo project `agy-issues` thực sự bằng TUI `/projects`** rồi chạy `--project agy-issues` từ `C:\workspace\Project-2C` và `C:\workspace\Project-2C-review`: các bài thử T2–T9 chạy khi máy chưa có project tên `agy-issues` trong `/projects` (chưa đo xem nếu tạo project có thư mục gốc riêng thì đường dẫn tương đối `.` có bị lệch về gốc project như M17 lần L hay không).
3. **Hết hạn mức Google AI Pro thực tế trong `agy-issues`** để kiểm chứng tự động parse `Resets in …` và nối tiếp bằng `--conversation`: hiện dựa trên cơ chế đã kiểm chứng ở `tools/neon-review-core.mjs`.
4. **Chạy `/goal` trọn vòng và `node tools/merge-pr.mjs <N> --dry-run`** trên một PR mang dấu `Phiên code: coding-agy (agy-issues)`: theo ADR-0001 M19, không chạy skill từ nhánh PR này; sẽ thử trên một Issue nhỏ do Owner chọn ngay sau khi PR skill được merge vào `main`.
5. **Tự động phát hiện skill `.agents/skills/agy-issues/SKILL.md`** trong một conversation Antigravity mới mở sau khi merge lên `main`.
6. **System Notifications của Antigravity Desktop App** khi phiên điều phối dừng ở `ask_question` lúc Owner rời máy.
7. **Hành vi tự nạp hook / quy tắc thực tế từ `_agent/` và `_agents/`** trong `agy -p 1.5.25`: đã đưa vào rào và luật deny theo tài liệu `agy-customizations/SKILL.md`, chưa chạy bài thử thực tế như `.agent/` / `.agents/` ở M17 Q2/Q8.
8. **Chạy trọn vòng M22 (`agy-issues` + GPT song song):** đo hạn mức `--dry-run` của `gpt-6.3-astra` mức `medium` đã xong ở T14 (PR #1992, 330s, +9% cửa sổ 5 giờ / +1% tuần); còn lại kiểm `merge-pr.mjs --dry-run` và khối `Wait-Process` trong một phiên `/goal` thật trên PR đầu tiên mang dấu `(agy-issues)`.
9. **Skill mỏng và `pipeline-next agy` trong một đợt thật** (T-688 #2079): lệnh có test và đã chạy đọc GitHub thật, nhưng chưa phiên Antigravity nào chạy trọn một nhịp với nó.
