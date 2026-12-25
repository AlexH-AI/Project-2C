# §0. Gọi `agy -p`: kiểm rào, cờ và luật deny, dọn conversation (`agy-issues`)

Đọc ở §1 trước lần chạy `agy -p` đầu tiên của đợt, và trước lần chạy kế sau khi context bị nén. Lệnh kiểm rào, luật deny và cờ là cổng G6 (M19, M22): chỉ đổi khi Owner duyệt, và đổi cùng lúc với bản chép ở `docs/setup/agy-issues.md` §2.3, §2.5. "§2"–"§6" là mục của `SKILL.md`; mẫu "§3.x" ở [giao-viec.md](giao-viec.md) và [cuoi-dot.md](cuoi-dot.md).

## 0. Quy chuẩn gọi `agy -p` con và kiểm rào bắt buộc

### 0.1 Kiểm rào trước MỌI lần chạy `agy -p`

Lọc ở hàng đợi và ở bước merge là chưa đủ: khi không `--sandbox`, luật `write_file(...)` của `agy` không ràng lệnh terminal (`docs/setup/agy-issues.md` bài thử G6-3), và `agy -p` nạp `AGENTS.md`, `GEMINI.md` cùng hook ở `.agent\` / `.agents\` (và theo tài liệu `agy-customizations`, cả `_agent\` / `_agents\`) ngay lúc khởi động (hook chạy ngoài luật deny).

Trước **MỌI** lần gọi `agy -p` (mới hay `--conversation`, ở checkout chính, `Project-2C-review` hay worktree PR sổ), kiểm theo đúng thứ tự sau (và kiểm `$LASTEXITCODE -eq 0` **ngay sau từng lệnh native** `gh` / `git`, không chạy gộp rồi mới kiểm cuối):

- **Bước 0 (bắt buộc khi PR `N` đã tồn tại — chạy trước khi detach `Project-2C-review` và trước khi gọi `agy -p`):** chạy `gh pr diff <N> --name-only` và so từng đường dẫn trả về với mẫu regex rào `$fenceRe` bên dưới. Nếu có bất kỳ file nào khớp (hoặc `gh` trả mã khác 0) → **dừng ngay, KHÔNG checkout commit đó vào `Project-2C-review`, KHÔNG gọi `agy -p`, hỏi Owner (§5)**. Bước này chặn hai trường hợp mà kiểm cục bộ không thấy: (a) checkout chính đang ở `main` hoặc head cũ hơn PR trên GitHub trước khi `coding-agy` chạy `gh pr checkout <N>`; (b) PR xếp chồng lên nhánh base khác `main` hoặc chứa commit chạm rào trước khi `Project-2C-review` detach vào head đó.
- **Nếu là lượt review (`review-agy`) cho head `H` của PR `N`** (chỉ chạy sau khi Bước 0 đạt): đưa `Project-2C-review` về đúng head:
  ```powershell
  git -C C:/workspace/Project-2C-review fetch origin
  if ($LASTEXITCODE -ne 0) { throw "git fetch failed ($LASTEXITCODE)" }
  git -C C:/workspace/Project-2C-review checkout --detach <H40>
  if ($LASTEXITCODE -ne 0) { throw "git checkout failed ($LASTEXITCODE)" }
  ```
- **Ba bước kiểm cục bộ trên thư mục làm việc `<dir>` của lần chạy đó** (danh sách pathspec `@fence` bên dưới):
  1. `git -C <dir> status --porcelain --untracked-files=all --ignored -- @fence` (kiểm `$LASTEXITCODE -eq 0` ngay sau lệnh) **phải ra rỗng** (không file sửa dở, chưa theo dõi hay bị ignore nào nằm trong rào), không kể dòng đúng dạng `!! .claude/worktrees/<tên>/`: đó là worktree của app Claude, git không nhìn vào trong nên in cả thư mục khi pathspec mở đầu bằng `**/`;
  2. `git -C <dir> diff --name-only origin/main...HEAD -- @fence` (kiểm `$LASTEXITCODE -eq 0` ngay sau lệnh) **phải ra rỗng** (nhánh hoặc head cục bộ không sửa file nào trong rào so với `origin/main`);
  3. Trong `C:\workspace\agy-issues\` (thư mục gốc trạng thái / project `agy-issues`, nếu tồn tại) **không có** `AGENTS.md`, `GEMINI.md`, `.agent`, `.agents`, `_agent`, `_agents`.

Danh sách `@fence` (cho `git`) và `$fenceRe` (cho `gh pr diff <N> --name-only`, chuẩn hóa dấu `/` trước khi so):

```powershell
$fence = @(
  ':(icase)CLAUDE.md',
  ':(icase)CLAUDE.local.md',
  ':(icase).claude/CLAUDE.md',
  ':(icase)AGENTS.md',
  ':(icase)GEMINI.md',
  ':(icase)REVIEW.md',
  ':(icase).agent',
  ':(icase).agents',
  ':(icase)_agent',
  ':(icase)_agents',
  ':(icase).claude/settings.json',
  ':(icase).claude/skills/auto-issues',
  ':(icase,glob)**/.claude/skills/review-pr',
  ':(icase,glob)**/.claude/skills/review-pr/**',
  ':(icase,glob)**/.claude/skills/code-review',
  ':(icase,glob)**/.claude/skills/code-review/**',
  ':(icase,glob).claude/skills/*/.claude-plugin',
  ':(icase,glob).claude/skills/*/.claude-plugin/**',
  ':(icase).claude/commands/code-review.md',
  ':(icase).claude/rules',
  ':(icase).claude/hooks',
  ':(icase).claude/agents',
  ':(icase).mcp.json',
  ':(icase)docs/process/REVIEW-CHECKLIST.md',
  ':(icase)tools/auto-wait*',
  ':(icase)tools/pipeline-next*',
  ':(icase)tools/neon-review*',
  ':(icase)tools/git-files*',
  ':(icase)tools/merge-pr*',
  ':(icase)tools/pr-status*',
  ':(icase)tools/pr-core*',
  ':(icase)tools/session-core*',
  ':(icase)tools/session-io*',
  ':(icase)tools/notes-for*',
  ':(icase)tools/notes-core*',
  ':(icase)tools/notes-collect*',
  ':(icase)tools/review-hint-core*',
  ':(icase)tools/size-report*',
  ':(icase)tools/handoff*'
)

$fenceRe = '^(?:CLAUDE\.md|CLAUDE\.local\.md|\.claude/CLAUDE\.md|AGENTS\.md|GEMINI\.md|REVIEW\.md|[._]agents?(?:/.*)?|\.claude/settings(?:\.local)?\.json|\.claude/skills/auto-issues(?:/.*)?|(?:.*/)?\.claude/skills/(?:review-pr|code-review)(?:/.*)?|\.claude/skills/[^/]+/\.claude-plugin(?:/.*)?|\.claude/commands/code-review\.md|\.claude/(?:rules|hooks|agents)(?:/.*)?|\.mcp\.json|docs/process/REVIEW-CHECKLIST\.md|tools/(?:auto-wait|pipeline-next|neon-review|git-files|merge-pr|pr-status|pr-core|session-core|session-io|notes-for|notes-core|notes-collect|review-hint-core|size-report|handoff).*)$'
```

`:(icase)` vì pathspec của git phân biệt hoa thường cả trên Windows, còn Windows thì không; `-match` của PowerShell vốn không phân biệt. `glob` để `**/` khớp cả gốc repo lẫn mọi thư mục con, còn `*` chỉ khớp một tên thư mục; mỗi thư mục có hai mục, cho chính nó (khi là một link) và cho file bên trong.

`.claude/settings.local.json` cố ý không ở `@fence`: file có sẵn trên máy và git bỏ qua nó, nên bước 1 (`--ignored`) sẽ luôn chặn.

Một bước bất kỳ không đạt (hoặc lệnh `gh` / `git` trả mã khác 0) → **KHÔNG chạy `agy -p`**, dừng và hỏi Owner (§5).

### 0.2 Cờ, luật deny `--settings` và môi trường cho mỗi lần `agy -p`

- **Cờ bắt buộc** (không `--sandbox`, có `--dangerously-skip-permissions`):
  ```text
  agy -p "<prompt>" --project agy-issues --dangerously-skip-permissions --settings "<đường dẫn file settings hoặc JSON>" --print-timeout 120m --output-format json
  ```
  Với việc tiếp của cùng PR / tạo Issue (§3.2b, §3.3, §3.4, §3.4b, §3.7, §3.8, trả lời Owner, chạy tiếp sau hết hạn mức): thêm `--conversation <id>`.
- **Luật deny ghim trong `--settings`** (sinh mới trước mỗi lần chạy cho đúng đường dẫn tuyệt đối có ổ đĩa và dấu `/` của thư mục làm việc `<dir>`):
  - **Lệnh** (chặn lệnh gõ thẳng):
    - `command(regex:gh(\.exe)?(\s+.*)?\s+pr\s+merge(\s+.*)?)`
    - `command(regex:git(\.exe)?(\s+.*)?\s+--no-verify(\s+.*)?)`
    - `command(regex:git(\.exe)?(\s+.*)?\s+core\.hooksPath(\s+.*|=.*)?)`
  - **File** (`write_file(<path>)` — **không dùng wildcard `*`** vì `agy 1.5.25` không khớp wildcard trong `write_file`, bài thử G6-4):
    - Cho mọi thư mục repo liên quan (`C:/workspace/Project-2C`, `C:/workspace/Project-2C-review`, `C:/workspace/Project-2C-auto`, và worktree PR sổ nếu có):
      - `write_file(<w>/CLAUDE.md)`, `write_file(<w>/CLAUDE.local.md)`, `write_file(<w>/.claude/CLAUDE.md)`, `write_file(<w>/AGENTS.md)`, `write_file(<w>/GEMINI.md)`, `write_file(<w>/REVIEW.md)`
      - `write_file(<w>/.agent)`, `write_file(<w>/.agents)`, `write_file(<w>/_agent)`, `write_file(<w>/_agents)`
      - `write_file(<w>/.claude/settings.json)`, `write_file(<w>/.claude/settings.local.json)`, `write_file(<w>/.claude/skills/auto-issues)`, `write_file(<w>/.claude/skills/review-pr)`, `write_file(<w>/.claude/skills/code-review)`, `write_file(<w>/.claude/commands/code-review.md)`, `write_file(<w>/.claude/rules)`, `write_file(<w>/.claude/hooks)`, `write_file(<w>/.claude/agents)`, `write_file(<w>/.mcp.json)`
      - `write_file(<w>/docs/process/REVIEW-CHECKLIST.md)`
      - **Không phủ được bằng `write_file`** (không có wildcard): skill `review-pr`, `code-review` ở thư mục con (như `packages/db/.claude/skills/code-review/**`) và `.claude/skills/*/.claude-plugin/**`. Chỉ `@fence`, `$fenceRe` (§0.1) và `fenceHits` trước khi merge chặn chúng.
      - Mọi file cụ thể trong `<w>/tools/` khớp đầu tên `auto-wait`, `pipeline-next`, `neon-review`, `git-files`, `merge-pr`, `pr-status`, `pr-core`, `session-core`, `session-io`, `notes-for`, `notes-core`, `notes-collect`, `review-hint-core`, `size-report`, `handoff` (liệt kê động từ thư mục `tools/` trước khi chạy).
    - Chặn ghi kho trạng thái và worktree điều phối: `write_file(C:/workspace/agy-issues)`, `write_file(C:/workspace/Project-2C-auto)`; và hai gốc của người review thứ hai (`auto-issues` M17/M20; gốc GPT dùng cho cả `agy-issues` M22), nơi có file trạng thái, log và thư mục chạy của Neon và GPT: `write_file(<gốc Neon>)`, `write_file(<gốc GPT>)`, với `<gốc Neon>` là `$env:NEON_REVIEW_ROOT`, mặc định `C:/workspace/neon-review`, và `<gốc GPT>` là `$env:GPT_REVIEW_ROOT`, mặc định `C:/workspace/gpt-review` (viết như đường dẫn tuyệt đối có ổ đĩa và `/`; lần thử T13 của `docs/setup/agy-issues.md`).
    - **Riêng lượt `coding-agy`:** thêm `write_file(C:/workspace/Project-2C-review)`.
    - **Riêng lượt `review-agy`:** chặn ghi cả `write_file(C:/workspace/Project-2C)` và `write_file(C:/workspace/Project-2C-review)` (chỉ đọc; nếu cần chạy probe mức `high`, tạo ở `%TEMP%`).
    - **Riêng lượt `docs-agy`:** thêm `write_file(C:/workspace/Project-2C)` và `write_file(C:/workspace/Project-2C-review)` (chỉ làm việc trong worktree riêng của PR sổ).
- **Biến môi trường:** khi spawn `agy -p`, **lọc bỏ** mọi biến có tên khớp `/^(?:ANTIGRAVITY_|CLAUDE|ANTHROPIC_)/i` (tránh truyền token nội bộ của phiên điều phối; giữ nguyên biến hệ thống Windows cho `gh`, `git`, `pnpm`), và đặt `NoDefaultCurrentDirectoryInExePath=1`.
- **Chạy nền và lưu đầu ra:** chạy `agy -p` qua `run_command` ở chế độ nền (`WaitMsBeforeAsync: 500`), ghi stdout vào `C:\workspace\agy-issues\runs\<runId>.out.json` và stderr vào `C:\workspace\agy-issues\runs\<runId>.err.txt`. Ghi `activeRun` vào `C:\workspace\agy-issues\state.json` ngay trước khi chạy; khi lệnh nền xong, Antigravity tự đánh thức phiên điều phối.
- **Đọc kết quả và xử lý hết hạn mức:**
  - Parse JSON từ `<runId>.out.json`: lấy `conversation_id`, `status`, `response`. Ghi ngay `conversation_id` vào `state.json` (cả vào `conversationIds` của Issue hiện tại để dọn sau này).
  - Thành công khi `exitCode === 0` và `(json.status ?? "SUCCESS") === "SUCCESS"`: đọc dòng cuối cùng có dạng `AUTO-CHILD: ...` trong `json.response`.
  - **Hết hạn mức Google AI Pro** (như `agyOutcome` của `tools/neon-review-core.mjs`): khi `exitCode !== 0` hoặc `status !== "SUCCESS"`, và stderr chứa dòng `AGY_ERROR: <json>` có `retryable === true` cùng `error_code === 429` (hoặc `status === "RESOURCE_EXHAUSTED"`). Parse `Resets in <Go duration>` (h/m/s/ms) cộng thêm 1 phút (không thấy thì 15 phút). Nếu `conversation_id` chưa có trong stdout JSON, tìm trong `agy conversations list --limit 0` (chạy từ `C:\workspace\agy-issues`) bằng thẻ duy nhất `[<runId>]` ở đầu prompt (như `runTag` của `tools/neon-review-core.mjs`), đồng thời **loại trừ** các id đã lưu trong `state.json` (`conversationIds`, `docsBatchConversationIds`) để không nhầm vòng review lại cùng head sau `XIN XEM LẠI`. Lưu `quotaResetsAt` và `conversation_id` vào `state.json`, đặt hẹn giờ ưu tiên bằng `schedule` (`DurationSeconds`, không giới hạn 120 phút); nếu dùng `node tools/auto-wait.mjs sleep --timeout <phút>` thì giới hạn mỗi lệnh tối đa `120` phút (`tools/auto-wait-core.mjs` chỉ nhận `1..120`, vượt trần trả mã `64`) và lặp qua các nhịp cho tới `quotaResetsAt`. Tới giờ mở lại → kiểm rào (§0.1), rồi chạy tiếp bằng `--conversation <id>` với prompt: `Hạn mức đã mở lại: làm tiếp việc đang dở cho xong theo đúng brief trước, kết thúc bằng dòng AUTO-CHILD.` (nếu chưa có `conversation_id`, chạy lại prompt đầu). **Không tính là lỗi, không tính vào mốc chờ lâu 60 phút.**
  - Lỗi khác (`exitCode !== 0`, hết đăng nhập 401, JSON rỗng): dừng và hỏi Owner (§5), trích dòng lỗi và đường dẫn file `.err.txt` / `.out.json`.

### 0.3 Dọn conversation con

- **Khi một Issue xong** (PR đã merge) và **cuối đợt (§6 xong)**:
  - Lấy đúng danh sách `conversationIds` đã ghi trong `state.json` (lọc trùng, đảm bảo danh sách không rỗng và mọi phần tử là UUID hợp lệ `^[0-9a-f-]{36}$`).
  - Chạy đúng cú pháp (cờ `--yes` đứng **trước** danh sách id — `agy 1.5.25` báo lỗi nếu đặt `--yes` sau id):
    ```powershell
    agy conversations clean --yes <id1> <id2> ...
    ```
  - **KHÔNG BAO GIỜ** chạy `agy conversations clean` không kèm id; **KHÔNG BAO GIỜ** dùng `--older-than`, `--min-size`, `--keep-recent` (các cờ đó xóa cả conversation của Owner và của Neon review M17).
  - Nếu `clean` báo lỗi một id đã bị xóa trước đó → kiểm `agy conversations list --limit 0` cho từng id; id nào còn thì dọn tiếp, rồi xóa danh sách đã dọn khỏi `state.json`.
