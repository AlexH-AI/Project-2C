---
name: agy-issues
description: >-
  Chạy hàng đợi GitHub Issue của Project-2C không cần Owner ngồi trực bằng Neon/Helium trong Antigravity (ADR-0001 phụ lục M19, M22, M23). Một phiên điều phối do Owner mở gọi các conversation con `agy -p` headless chạy lần lượt (code ở checkout chính, review phiên sạch ở worktree Project-2C-review, một PR sổ cuối đợt ở worktree riêng), chờ CI, review và người review thứ hai GPT (Codex, M22) song song, chờ REVIEW cuối, lặp review tới PASS không trần, merge mọi mức qua tools/merge-pr.mjs, dọn conversation con sau mỗi Issue xong, rồi cuối đợt gom ghi chú review của mọi PR vào một PR sổ, đề xuất Issue cho mục phải có Issue (Owner quyết). Dùng khi Owner gõ /goal hoặc yêu cầu chạy skill agy-issues.
---

# Pipeline `agy-issues` (ADR-0001 phụ lục M11, M15, M18, M19, M22, M23)

> Đường dẫn workspace skill: `.agents/skills/agy-issues/SKILL.md` (theo tài liệu Antigravity tích hợp sẵn `agy-customizations` / `docs/skills.md` và `antigravity-guide/references/ide.md`; kiểm trên `agy 1.5.25` ngày 07/12/2026). Tài liệu dựng máy, bảng đối chiếu cơ chế và kết quả thử: `docs/setup/agy-issues.md`.

Một **phiên điều phối** (một conversation Antigravity do Owner mở cho mỗi đợt tại `C:\workspace\Project-2C`) chạy hàng đợi Issue lần lượt, mỗi lần một Issue, qua các **conversation con `agy -p` headless** chạy nền:
- **mỗi việc mới** (làm Issue, review một head, gom sổ cuối đợt) = một lần `agy -p` mới (context sạch, thay cho `/clear`);
- **việc tiếp của cùng PR** (sửa theo CI đỏ, `REVIEW: CHANGES`, tin gộp, `main` đi trước, câu trả lời của Owner) hoặc tạo Issue từ đề xuất gom sổ rồi viết PR sổ = `agy -p --conversation <id>` của đúng conversation con đang giữ việc đó (thay cho `SendMessage` không `/clear`);
- **mỗi lúc chỉ một `agy -p` con chạy** (bài thử M17: chạy song song 2 lần `agy -p` hết hạn mức Google AI Pro sau ~12 phút);
- **sau mỗi Issue xong** (PR đã merge) = dọn đúng các id conversation con của Issue đó bằng `agy conversations clean --yes <id…>` để không tích tụ conversation.

Phiên điều phối không viết code, không review, không sửa file trong repo. Nó kiểm rào, giao việc cho `agy -p`, chờ, đọc lại trạng thái từ GitHub và `C:\workspace\agy-issues\state.json`, merge và hỏi Owner.

**Người review thứ hai GPT (M22):** không dùng Neon của M17 làm người review thứ hai (`start <N>` không có `--reviewer gpt`). Trên mọi PR code, **phiên điều phối** chạy song song GPT (`codex exec`, model và effort đọc từ `~\.codex\config.toml`, M1) qua `node tools/neon-review.mjs start <N> --reviewer gpt` từ `C:\workspace\Project-2C-auto`. GPT là tiến trình nền riêng dùng hạn mức ChatGPT Business (không phải `agy -p`, không tranh hạn mức Google AI Pro), chạy song song với `review-agy` và CI (M15, M22). `review-agy` kiểm báo cáo `REVIEW-GPT:` thành **REVIEW cuối** (`GPT: đã kiểm REVIEW-GPT …` hoặc `Phát hiện: 0`); `merge-pr` chặn PR code `(agy-issues)` khi chưa có REVIEW cuối. PR chỉ docs và PR sổ không chạy GPT. GPT hết hạn mức thì chờ không trần (`resume`), lỗi thì dừng hỏi Owner, không fallback sang Neon.

Pipeline có hai quyền riêng (ADR-0001 phụ lục M11, M19):
- merge PR mọi mức risk do pipeline làm ra (`merge-pr --owner` khi `risk:med` / `risk:high`);
- lặp review tới PASS, không trần.

Mọi quy tắc khác của `CLAUDE.md` giữ nguyên: quy trình một task, review ở conversation sạch theo `review-pr`, merge qua `tools/merge-pr.mjs`, cổng G1–G7, dừng khi spec mâu thuẫn hoặc khi phiên code báo `KHÔNG ĐỒNG Ý` / `CẦN OWNER`. **Không chạy cùng lúc với pipeline `auto-issues` của Claude, hay với bất kỳ phiên nào khác ở checkout chính `C:\workspace\Project-2C` hoặc `C:\workspace\Project-2C-review`.**

## Rào "không tự sửa" của `agy-issues`

Pipeline merge PR mà Owner không xem, nên không tự sửa chính nó, cổng merge, cổng review, hay các file quy tắc / hook mà `agy` và Claude Code nạp. Issue hay PR chạm một đường dẫn dưới đây do Owner làm, review và merge theo cách thường (§1, §4):

- pipeline `auto-issues` và công cụ nền: `.claude/skills/auto-issues/**`, `tools/auto-wait*`, `tools/neon-review*`, `tools/git-files*`;
- cổng merge và các module import: `tools/merge-pr*`, `tools/pr-status*`, `tools/pr-core*`, `tools/session-core*`, `tools/session-io*`;
- cổng review: `.claude/skills/review-pr/**`, `docs/process/REVIEW-CHECKLIST.md`, `.claude/rules/*.md`, `tools/notes-for*`, `tools/notes-core*`, `tools/notes-collect*`, `.claude/hooks/review-pr-hint.mjs`, `tools/review-hint-core*`;
- luật chung và cài đặt Claude Code: `CLAUDE.md` ở gốc repo (`CLAUDE.md` của từng package **không** tính), `.claude/settings.json`;
- phần riêng của `agy-issues` và file `agy` tự nạp lúc khởi động (M19; `docs/setup/neon-review.md` lần Q2, Q5, Q8; tài liệu `agy-customizations/SKILL.md`): `AGENTS.md`, `GEMINI.md`, `.agent/**`, `.agents/**`, `_agent/**`, `_agents/**` ở gốc repo (gồm chính `.agents/skills/agy-issues/**`).

`.github/workflows/**` cố ý nằm ngoài rào (như `auto-issues`); `review-pr` nâng PR chạm workflow lên ít nhất mức `med`.

### Vai trò các conversation con và thư mục làm việc

| Vai trò (tên ghi trên PR / REVIEW) | Thư mục làm việc (`cwd`) | Việc |
|---|---|---|
| điều phối (Owner mở) | `C:\workspace\Project-2C` (chạy công cụ `tools/` từ `C:\workspace\Project-2C-auto`) | kiểm đầu, kiểm rào, gọi `agy -p`, điều phối `neon-review.mjs --reviewer gpt`, chờ, đọc GitHub & `state.json`, merge, dọn conversation, hỏi Owner |
| `coding-agy` | `C:\workspace\Project-2C` (checkout chính) | làm Issue, sửa theo CI đỏ / `REVIEW: CHANGES` / tin gộp / `main` đi trước, test, push PR (§3.1, §3.3, §3.4, §3.4b, §3.8) |
| `review-agy` | `C:\workspace\Project-2C-review` (detached ở đúng head, chỉ đọc) | review mỗi head mới theo `review-pr` + lượt rà Correctness nội tại + thước chặn chặt; kiểm báo cáo `REVIEW-GPT:` thành REVIEW cuối (§3.2, §3.2b) |
| `docs-agy` | `C:\workspace\Project-2C` (không đổi nhánh, không commit ở đó; PR sổ làm trong worktree riêng) | cuối đợt: gom sổ, đề xuất Issue (§3.6), tạo Issue đã duyệt (§3.7), một PR sổ (§3.5) |

Phiên điều phối chạy `tools/auto-wait.mjs`, `tools/pr-status.mjs`, `tools/merge-pr.mjs`, `tools/neon-review.mjs` và `tools/notes-collect.mjs` từ worktree riêng `C:\workspace\Project-2C-auto` (detached ở `origin/main`, chỉ đọc) để cổng merge và runner GPT luôn là bản đã duyệt trên `main`, không phải bản chưa merge của checkout chính.

File trạng thái và log chạy nằm ngoài repo, tại `C:\workspace\agy-issues\` (tuyệt đối không đặt trong gốc của người review thứ hai, `C:\workspace\neon-review\` hay `C:\workspace\gpt-review\`):
- `C:\workspace\agy-issues\state.json`: lưu hàng đợi, Issue đang làm, PR, head, `codingConversationId`, `reviewConversationId`, `reviewHead`, `docsConversationId`, danh sách `conversationIds` của Issue hiện tại (và `docsBatchConversationIds` của §6), trạng thái `activeRun` (lần chạy `agy -p` đang chạy hoặc chờ hạn mức).
- `C:\workspace\agy-issues\runs\`: lưu file stdout JSON (`*.out.json`), stderr (`*.err.txt`), file `--settings` tạm cho từng lần chạy `agy -p`.

## Owner chạy thế nào

1. Dựng máy một lần theo `docs/setup/agy-issues.md` và `docs/setup/gpt-review.md` (cài `agy` và `@openai/codex` bản gốc ≥ 0.175.0, đăng nhập `gh`, `agy` và ChatGPT/Codex; đặt `model` / `model_reasoning_effort` ở `~\.codex\config.toml`, vd. `gpt-6.3-astra` / `medium`, M1; cấu hình Antigravity chế độ tự động `auto-proceed` và không chặn lệnh ngoài workspace cho phiên điều phối, bật System Notifications trong Settings để nhận báo khi cần hỏi anh).
2. Mở một conversation Antigravity mới với model Owner chọn (Neon/Helium, M1) ở `C:\workspace\Project-2C`. Checkout chính sạch và ở `main` (hoặc đang ở nhánh PR dở của chính `agy-issues` nếu chạy tiếp); không có phiên Claude hay phiên nào khác chạy ở checkout chính hoặc `C:\workspace\Project-2C-review`.
3. Gõ đúng một câu:

   ```text
   /goal Dùng skill agy-issues chạy hàng đợi Issue. Điều kiện xong: ở cuối một lượt, Neon tự in dòng "AUTO: XONG" ngay sau bảng tóm tắt các PR đã merge trong đợt, hoặc dòng "AUTO: DỪNG — " kèm lý do cụ thể. Chữ mẫu trong file skill không tính.
   ```

   - **Chọn hàng đợi cụ thể:** thêm `Hàng đợi: #a #b #c.` vào câu trên.
   - **Chạy tiếp sau khi dừng** (hoặc khi `/goal` dừng sớm, hoặc mở conversation điều phối mới sau khi bị ngắt): để nguyên nhánh PR dở ở checkout chính (nếu đang giữa một PR) và `C:\workspace\agy-issues\state.json`, rồi gõ lại đúng câu `/goal …` ở trên (kèm lại `Hàng đợi: …` nếu anh muốn giữ đúng danh sách cũ hoặc đổi danh sách).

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
  1. `git -C <dir> status --porcelain --untracked-files=all --ignored -- @fence` (kiểm `$LASTEXITCODE -eq 0` ngay sau lệnh) **phải ra rỗng** (không file sửa dở, chưa theo dõi hay bị ignore nào nằm trong rào);
  2. `git -C <dir> diff --name-only origin/main...HEAD -- @fence` (kiểm `$LASTEXITCODE -eq 0` ngay sau lệnh) **phải ra rỗng** (nhánh hoặc head cục bộ không sửa file nào trong rào so với `origin/main`);
  3. Trong `C:\workspace\agy-issues\` (thư mục gốc trạng thái / project `agy-issues`, nếu tồn tại) **không có** `AGENTS.md`, `GEMINI.md`, `.agent`, `.agents`, `_agent`, `_agents`.

Danh sách `@fence` (cho `git`) và `$fenceRe` (cho `gh pr diff <N> --name-only`, chuẩn hóa dấu `/` trước khi so):

```powershell
$fence = @(
  'CLAUDE.md',
  'AGENTS.md',
  'GEMINI.md',
  '.agent',
  '.agents',
  '_agent',
  '_agents',
  '.claude/settings.json',
  '.claude/skills/auto-issues',
  '.claude/skills/review-pr',
  '.claude/rules/*.md',
  '.claude/hooks/review-pr-hint.mjs',
  'docs/process/REVIEW-CHECKLIST.md',
  'tools/auto-wait*',
  'tools/neon-review*',
  'tools/git-files*',
  'tools/merge-pr*',
  'tools/pr-status*',
  'tools/pr-core*',
  'tools/session-core*',
  'tools/session-io*',
  'tools/notes-for*',
  'tools/notes-core*',
  'tools/notes-collect*',
  'tools/review-hint-core*'
)

$fenceRe = '^(?:CLAUDE\.md|AGENTS\.md|GEMINI\.md|[._]agents?(?:/.*)?|\.claude/settings\.json|\.claude/skills/(?:auto-issues|review-pr)(?:/.*)?|\.claude/rules/[^/]+\.md|\.claude/hooks/review-pr-hint\.mjs|docs/process/REVIEW-CHECKLIST\.md|tools/(?:auto-wait|neon-review|git-files|merge-pr|pr-status|pr-core|session-core|session-io|notes-for|notes-core|notes-collect|review-hint-core).*)$'
```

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
      - `write_file(<w>/CLAUDE.md)`, `write_file(<w>/AGENTS.md)`, `write_file(<w>/GEMINI.md)`
      - `write_file(<w>/.agent)`, `write_file(<w>/.agents)`, `write_file(<w>/_agent)`, `write_file(<w>/_agents)`
      - `write_file(<w>/.claude/settings.json)`, `write_file(<w>/.claude/skills/auto-issues)`, `write_file(<w>/.claude/skills/review-pr)`, `write_file(<w>/.claude/rules)`, `write_file(<w>/.claude/hooks/review-pr-hint.mjs)`
      - `write_file(<w>/docs/process/REVIEW-CHECKLIST.md)`
      - Mọi file cụ thể trong `<w>/tools/` khớp đầu tên `auto-wait`, `neon-review`, `git-files`, `merge-pr`, `pr-status`, `pr-core`, `session-core`, `session-io`, `notes-for`, `notes-core`, `notes-collect`, `review-hint-core` (liệt kê động từ thư mục `tools/` trước khi chạy).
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

## 1. Lượt đầu

1. **Kiểm đầu.** Điều nào sai thì in `AUTO: DỪNG — <lý do>`.
   - `git -C C:/workspace/Project-2C status --porcelain` rỗng, và nhánh là `main` hoặc nhánh của một PR mở mà `agy-issues` dừng giữa chừng: `gh pr list --head <nhánh> --state open --json number,body` ra đúng một PR, thân có dòng `Phiên code: coding-agy (agy-issues)` đứng riêng. Ở `main` thì `git -C C:/workspace/Project-2C pull --ff-only`. Ở nhánh PR thì chỉ `git -C C:/workspace/Project-2C fetch origin`.
   - `C:/workspace/Project-2C-review`: `git -C C:/workspace/Project-2C-review status --porcelain` rỗng.
   - `C:/workspace/Project-2C-auto`: chưa có thì `git -C C:/workspace/Project-2C worktree add --detach ../Project-2C-auto origin/main`, có rồi thì `git -C C:/workspace/Project-2C-auto checkout --detach origin/main`.
   - `gh auth status` thành công; `agy --version` thành công (bản gốc); `Get-Command codex` (hoặc `command -v codex`) tìm thấy bản cài (chỉ tìm, không chạy `codex`; bản CLI và `config.toml` do `start --reviewer gpt` kiểm), và từ `C:/workspace/Project-2C-auto`, `node tools/neon-review.mjs status <P>` (với `<P>` là PR mới nhất đã merge) ra mã `0`, `1`, `2` hay `4` (mã `3` đọc lỗi, `64` sai lệnh → dừng).
   - Không có lần chạy nào của người review thứ hai (Neon M17, GPT M20/M22) đang chạy dở trên máy: trong `own\` của cả hai gốc (`$env:NEON_REVIEW_ROOT`, mặc định `C:\workspace\neon-review`; `$env:GPT_REVIEW_ROOT`, mặc định `C:\workspace\gpt-review`; thư mục chưa có cũng là sạch), chỉ xét các file khớp đúng tên lần chạy hiện hành `^pr-[0-9]+-[0-9a-f]{7}\.json$` (bỏ qua file lần chạy đã dời dạng `pr-<P>-<sha7>-<k>.json`, như `.claude/skills/auto-issues/SKILL.md` §1 / T-557) — không có file nào ghi `"status": "starting"|"running"|"quota"`. **Ngoại lệ chạy tiếp:** file trong `own\` của gốc GPT khớp đúng head hiện tại của PR `(agy-issues)` đang dở ở checkout chính và `node tools/neon-review.mjs status <P>` ra mã `2` thì giữ nguyên (đó là lần chạy GPT của head đang dở). Trường hợp khác (PR khác hoặc lần chạy Neon) thì hỏi Owner trước khi chạy để không đụng `auto-issues`.
   - Tạo thư mục `C:\workspace\agy-issues\runs\` nếu chưa có; kiểm `C:\workspace\agy-issues\` không chứa `AGENTS.md`, `GEMINI.md`, `.agent`, `.agents`, `_agent`, `_agents`.
   - Chạy kiểm rào (§0.1) trên `C:\workspace\Project-2C` (nếu đang ở `main` hoặc nhánh PR dở): phải sạch.
2. **Hàng đợi.**
   - Nếu lệnh `/goal` có danh sách (`Hàng đợi: #a #b …`) → dùng danh sách đó.
   - Không có trong lệnh `/goal`: đọc HANDOFF (`node tools/handoff.mjs read`), tìm mục "Bước kế tiếp chính xác", dòng có chữ "Hàng đợi:". Nếu có danh sách Issue mở ở đó → đề xuất dùng danh sách đó.
   - Nếu HANDOFF không có hàng đợi → lấy các Issue mở có nhãn `type:task` và `ready-for-agent` của milestone đang mở, xếp theo số (nhiều milestone mở thì hỏi Owner).
   - Xếp theo "Bị chặn bởi": một Issue chỉ tới lượt khi mọi Issue trong ô "Bị chặn bởi" của nó đã đóng. Issue bị chặn bởi Issue khác trong hàng → lùi xuống sau Issue đó. Issue bị chặn bởi Issue còn mở nằm ngoài hàng → bỏ khỏi hàng và báo Owner.
   - Lọc rào "không tự sửa": bỏ khỏi hàng và báo Owner mọi Issue có mục "File / thư mục được phép sửa" chạm bất kỳ đường dẫn nào trong rào (kể cả khi Issue cho sửa cả thư mục chứa file đó).
   - Nếu checkout chính đang ở nhánh của PR `P` mở có dấu `(agy-issues)`: đưa Issue mà `P` đóng lên đầu hàng để làm tiếp trước.
   - Ghi hàng đợi vào `C:\workspace\agy-issues\state.json` (giữ lại `conversationIds` / `codingConversationId` / `reviewConversationId` / `reviewHead` của PR dở nếu `state.json` cũ còn khớp PR đó).
   - Hỏi Owner một câu bằng `ask_question` (§5): "Chạy hàng đợi #a → #b → …?" với phương án `(Recommended) Chạy` / `Dừng pipeline` (Owner sửa danh sách qua `Other`).
3. Làm nhịp đầu (§2) ngay sau khi Owner duyệt hàng đợi.

## 2. Mỗi nhịp: đọc, làm một bước, chờ

Mỗi lượt của phiên điều phối là một **nhịp** (lượt `/goal`, lượt tự đánh thức khi `run_command` nền hoặc `schedule` xong, lượt sau câu trả lời của Owner).

Một nhịp gồm: đọc lại trạng thái từ GitHub + `C:\workspace\agy-issues\state.json` + `manage_task` → làm **đúng một bước** trong bảng → đặt lệnh nền / chờ (nếu chưa tới bước làm ngay) → kết thúc lượt (không gọi thêm tool để hệ thống tự đánh thức). **Không dựa vào trí nhớ**, để chạy tiếp được sau khi bị ngắt hoặc nén context.

### Đọc trạng thái

1. **Issue đang làm (`I`)**: Issue đầu tiên trong `state.json.queue` chưa xong. Một Issue xong khi Issue đã đóng và PR của nó đã merge. Ghi chú không chặn của PR nằm ở comment REVIEW tới lần gom cuối đợt (§6, M23 luật 5).
2. **PR của Issue (`N`)**: `gh issue view <I> --json state,closedByPullRequestsReferences` cho số PR `N` (dù đang mở hay đã merge).
3. **Trạng thái PR** (khi có `N`), chạy từ `C:/workspace/Project-2C-auto`:
   - `node tools/pr-status.mjs <N>`: trạng thái, head `H`, REVIEW mới nhất kèm SHA và mức, dòng `second` (báo cáo `REVIEW-GPT` / `REVIEW-NEON` và REVIEW cuối), dòng `files` (`docs-only yes` là **PR chỉ docs**: không chạy GPT, M22; còn lại là **PR code**);
   - `node tools/auto-wait.mjs review <N> --once`: REVIEW cho `H`. Mã `0` = PASS @`H`, mã `1` = CHANGES @`H`, mã `2` = chưa có REVIEW hợp lệ cho `H` (chưa có REVIEW, REVIEW của head khác, hoặc có `XIN XEM LẠI` cho `H` mới hơn REVIEW mới nhất);
   - `node tools/auto-wait.mjs review <N> --final --once`: **REVIEW cuối** của `H` (M22). Mã `0` = PASS cuối, mã `1` = CHANGES cuối, mã `2` = chưa có REVIEW cuối. REVIEW cuối là REVIEW hợp lệ mới nhất của `H` khi: PR chỉ docs; báo cáo `REVIEW-GPT:` của `H` ghi `Phát hiện: 0`; hoặc REVIEW có dòng ``GPT: đã kiểm REVIEW-GPT `<sha7>` …`` đăng sau báo cáo đó;
   - **PR code:** `node tools/auto-wait.mjs neon <N> --once` (giữ tên chế độ `neon` của công cụ chung, T-579): lần chạy GPT của `H`. Mã `0` = `REVIEW-GPT:` đã đăng; mã `1` = lỗi / `stale` / `stopped`; mã `2` = đang chạy hoặc chờ hạn mức GPT; mã `3` có `no Neon run for @<sha7>` = `H` chưa có lần chạy thật (cũng gồm `done (dry-run)` chưa đăng comment, T-658; mã `3` dòng khác là đọc lỗi, đọc lại 1 lần); mã `4` = bất thường (có lần chạy Neon của `H`, dù đang chạy, chờ hạn mức, lỗi hay đã xong — dừng hỏi Owner, T-658);
   - **PR code, `neon --once` mã `1` hoặc `4`:** kiểm Owner đã chọn chạy lại / dừng lần chạy cũ để chạy GPT cho head này chưa (so `createdAt` của comment mới nhất có dòng đầu ``Quyết định Owner (<ngày>): Chạy lại GPT cho head `<sha7>` `` với `startedAt` trong `own/pr-<N>-<sha7>.json` của đúng gốc theo tên người review mà dòng `neon --once` nêu: `<NEON_REVIEW_ROOT>` cho `Neon` / mã `4`, `<GPT_REVIEW_ROOT>` cho `GPT`, như `auto-issues` §2);
   - `node tools/auto-wait.mjs ci <N> --once`: CI của `H`. Mã `0` = xanh (hoặc docs-only), mã `1` = đỏ (đã có ít nhất một check đỏ, dù check khác còn chạy), mã `2` = đang chạy / chưa có check.
4. **Trạng thái conversation con** từ `manage_task` (`Action: "list"`) và `C:\workspace\agy-issues\state.json`:
   - Nếu có task nền `agy -p` đang chạy → chỉ chờ (không bao giờ chạy 2 `agy -p` cùng lúc). **Task nền giữ `Wait-Process` của GPT** (M22, T-658) không phải `agy -p`: nó chạy song song với `review-agy`, không chặn việc giao `agy -p`.
   - Nếu task nền `agy -p` vừa kết thúc → đọc file `.out.json` / `.err.txt` theo §0.2, cập nhật `state.json` (`conversation_id`, kết quả `AUTO-CHILD`, hoặc `quotaResetsAt` nếu hết hạn mức). Khi vừa kết thúc §3.2 cho head `H`, lưu `reviewConversationId = conversation_id` và `reviewHead = H` để dùng cho §3.2b nếu GPT xong sau.

### Điều phối người review thứ hai GPT (M22, T-658)

Chạy ngay sau khi đọc trạng thái, trước bảng bước (không giao `agy -p`, nên vẫn chạy được khi `review-agy` sắp chạy). Làm khi đủ ba điều:
- Issue đang làm có PR `N` mở, là **PR code**, head `H`;
- `neon <N> --once` ra mã `3` có dòng `no Neon run for @<sha7 của H>` (gồm cả `done (dry-run)` chưa đăng comment, T-658);
- không có `coding-agy` đang chạy việc của `N`, và `lastAutoChild` của `coding-agy` giữ `N` không phải `CẦN OWNER` / `KHÔNG ĐỒNG Ý` chưa chuyển câu trả lời (mọi sửa đổi thân PR / comment sau `start` làm `drift()` báo `GitHub lệch`).

**Giữ Windows Job Object (T14, T-658):** `run_command` của Antigravity đóng Job Object khi lệnh thoát, giết luôn tiến trình nền `worker` của `neon-review.mjs` (`failed: tiến trình nền mất`). Vì vậy trước khi chạy mới, `manage_task` (`kill`) task nền GPT cũ nếu còn, rồi chạy `stop <N>` + `start <N> --reviewer gpt` + chờ `pid` (tối đa 15s) + `Wait-Process -Id $workerPid` + `status <N>` trong **một** `run_command` nền riêng (`WaitMsBeforeAsync: 10000`, `NotificationTimeoutSeconds: 900`, `IsDaemon: false`), từ `C:\workspace\Project-2C-auto`:

```powershell
Set-Location C:\workspace\Project-2C-auto
node tools/neon-review.mjs stop <N>
if ($LASTEXITCODE -ne 0) { throw "neon-review stop failed ($LASTEXITCODE)" }
$startOut = node tools/neon-review.mjs start <N> --reviewer gpt
$startExit = $LASTEXITCODE
$startOut
if ($startExit -ne 0) { exit $startExit }
$gptRoot = if ($env:GPT_REVIEW_ROOT) { $env:GPT_REVIEW_ROOT } else { 'C:\workspace\gpt-review' }
$stateFile = Join-Path $gptRoot "own\pr-<N>-<sha7>.json"
$workerPid = $null
for ($i = 0; $i -lt 75; $i++) {
  if (Test-Path $stateFile) {
    try {
      $s = Get-Content $stateFile -Raw | ConvertFrom-Json
      if (($s.pid -is [int] -or $s.pid -is [long]) -and $s.pid -gt 0) { $workerPid = [int]$s.pid; break }
      if ($s.status -and $s.status -ne 'starting') { break }
    } catch {}
  }
  Start-Sleep -Milliseconds 200
}
if ($workerPid) { Wait-Process -Id $workerPid -ErrorAction SilentlyContinue }
node tools/neon-review.mjs status <N>
exit $LASTEXITCODE
```

- Lệnh chưa kết thúc sau 10 giây (stdout đã in `started`): GPT của `H` đang chạy nền trong task `Wait-Process` (khi xong sẽ tự đánh thức); bảng bước coi `neon --once` là mã `2` trong nhịp này;
- thoát mã `3` dòng `busy:`: lần chạy của PR khác còn giữ khóa chung → `H` chờ lượt (hàng "Chờ lượt GPT");
- thoát mã `3` lý do khác hoặc `64`: dừng hỏi Owner (§5, "GPT lỗi / mã `4` bất thường").
- `auto-wait neon <N>` bỏ qua `done (dry-run)` chưa đăng comment (trả mã `3` `no Neon run`) và trả mã `4` cho mọi lần chạy Neon trên PR `(agy-issues)`.

### Luật review song song với CI và GPT (M15, M22; head `H`)

1. Chưa có REVIEW hợp lệ cho `H` (`review --once` mã 2) và không có `agy -p` nào đang chạy → giao `review-agy` (conversation mới, §3.2) ngay, dù CI đang chạy, xanh hay đỏ, và dù GPT đang chạy hay đã xong.
2. Chỉ quyết bước tiếp trên **REVIEW cuối** của `H` (`review --final --once`), rồi đi theo CI:
   - `PASS cuối` + CI xanh → merge (§4);
   - `PASS cuối` + CI đang chạy → chờ CI (`auto-wait ci <N> --timeout 15`);
   - `PASS cuối` + CI đỏ → §3.3 (gửi `coding-agy` bằng `--conversation <id>`). Head mới làm PASS cũ và báo cáo GPT cũ mất giá trị;
   - `CHANGES cuối` + CI xanh hay đang chạy → §3.4 ngay, không chờ CI;
   - `CHANGES cuối` + CI đỏ → tin gộp §3.4b.
3. CI đỏ khi `review-agy` đang chạy hoặc REVIEW chưa là REVIEW cuối → chờ REVIEW cuối xong, rồi gửi một tin theo luật 2.
4. Mục chặn không cần đổi file (chỉ ở thân PR, hay Owner bác mục chặn) → `coding-agy` sửa thân PR, đăng comment `XIN XEM LẠI: head \`<sha7>\` (agy-issues).`, không commit rỗng; luật 1 giao review lại cùng `H` ở conversation sạch mới. GPT **không** chạy lại trên cùng `H` (code không đổi).
5. `merge-pr` chặn PR code `(agy-issues)` khi `REVIEW: PASS` mới nhất chưa là REVIEW cuối (M22).
6. GPT lỗi (`neon --once` mã `1`) hoặc còn lần chạy Neon bất thường (`neon --once` mã `4`) → hỏi Owner trước mọi bước khác của PR `N` (§5, "GPT lỗi / mã `4` bất thường"), trừ khi Owner đã chọn chạy lại / chuyển sang GPT cho lần chạy đó. Hết hạn mức GPT (`quota:`) không phải lỗi: lần chạy tự chờ không trần rồi `resume` cùng thread; không fallback sang Neon.

### Bảng bước (làm theo hàng đầu tiên khớp; `I` = Issue, `N` = PR, `H` = head)

| Trạng thái | Bước | Chờ |
|---|---|---|
| Đợt này đã in dòng kết thúc | Không làm nhịp: in lại đúng dòng đó (§7) | — |
| `activeRun` đang chờ hạn mức (`quotaResetsAt` ở tương lai) | Chưa tới giờ mở lại → đặt chờ tới `quotaResetsAt`. Đã tới giờ → kiểm rào (§0.1), chạy tiếp `agy -p --conversation <id>` (hoặc prompt đầu nếu chưa có id) theo §0.2 | `schedule` / `auto-wait sleep` (khi chưa tới giờ) hoặc chính lệnh `agy -p` nền |
| Một lệnh `agy -p` nền đang chạy (`manage_task list`, không tính task nền `Wait-Process` của GPT) | Không giao việc mới (mỗi lúc chỉ 1 `agy -p`; task `Wait-Process` của GPT chạy song song) | Chờ task `agy -p` đó xong (tự đánh thức) |
| PR `N` mở, PR code; **GPT lỗi — Chạy lại chờ lượt** (`neon --once` mã `1` hoặc mã `4`, Owner đã chọn chạy lại / dừng lần chạy Neon để chạy GPT cho lần chạy đó) | `manage_task` (`kill`) task nền GPT cũ nếu còn, rồi chạy khối lệnh nền `stop <N>` + `start <N> --reviewer gpt` + `Wait-Process` ở mục "Điều phối người review thứ hai GPT". Đã in `started`: GPT của `H` đã giao, kết thúc nhịp; `busy`: không hỏi lại Owner; từ chối vì lý do khác → hỏi Owner (§5, "GPT lỗi / mã `4` bất thường") | `started`: task nền `Wait-Process` tự đánh thức; `busy`: `sleep --timeout 5` |
| PR `N` mở, PR code; **GPT lỗi / mã `4` bất thường** (`neon --once` mã `1` hoặc mã `4` chưa có quyết định chạy lại / chuyển sang GPT, hoặc `start` từ chối ngoài `busy`) | Hỏi Owner (§5, "GPT lỗi / mã `4` bất thường"), trích dòng trạng thái và đường dẫn log ở đúng gốc (`Neon` / mã `4` ở `<NEON_REVIEW_ROOT>\own\`, `GPT` ở `<GPT_REVIEW_ROOT>\own\`) | — |
| Lượt `agy -p` gần nhất lỗi ngoài hạn mức | Hỏi Owner (§5), trích lỗi và đường dẫn log | — |
| Lượt `agy -p` gần nhất kết thúc với `AUTO-CHILD: … CẦN OWNER` hoặc `KHÔNG ĐỒNG Ý` mà chưa chuyển câu trả lời Owner | Hỏi Owner (§5), ghi comment quyết định, rồi kiểm rào (§0.1) và gửi câu trả lời về đúng `conversationId` bằng `--conversation` | Chính lệnh `agy -p` nền |
| Lượt `agy -p` gần nhất kết thúc không có dòng `AUTO-CHILD`, và kết quả việc đó chưa có trên GitHub | Nhắc một lần bằng `--conversation <id>`: "Kết thúc lượt bằng đúng một dòng AUTO-CHILD theo brief". Đã nhắc mà vẫn vậy → hỏi Owner (§5) | Chính lệnh `agy -p` nền |
| Lượt `agy -p` gần nhất báo kết quả (PR, head mới, `XIN XEM LẠI`, REVIEW, PR sổ) mà GitHub chưa thấy | Không giao lại việc mới ngay. Lần đầu chờ `auto-wait` tương ứng (hoặc `sleep --timeout 1`). Lần sau vẫn chưa thấy → tìm nguyên nhân (thiếu `Closes #<I>`, chưa push, sai dòng đầu `XIN XEM LẠI`) và nhắc bằng `--conversation <id>`; vẫn không được → hỏi Owner. Riêng `ĐÃ PUSH @<X>` mà head PR vẫn là `H`: chạy `auto-wait fix <N> --not <H> --timeout 15` (sau 3 phút mã 3 `PR head stale` → đóng/mở lại PR theo §4) | `fix <N> --not <H> --timeout 15` hoặc `sleep --timeout 1` |
| Chưa có PR cho `I`; `codingConversationId` chưa giữ `I` | Kiểm rào `Project-2C` (§0.1), chạy `agy -p` mới với §3.1 | Chính lệnh `agy -p` nền |
| PR `N` mở; chưa có REVIEW hợp lệ cho `H` (`review --once` mã 2) | Kiểm rào PR `N` (§0.1 bước 0) → detach `Project-2C-review` ở `H` → kiểm rào cục bộ `Project-2C-review` (§0.1 bước 1–3) → chạy `agy -p` mới với §3.2 (xong lưu `reviewConversationId`, `reviewHead = H`) | Chính lệnh `agy -p` nền |
| PR `N` mở, PR code; **GPT đang chạy / chờ hạn mức** (`neon --once` mã `2`) | Không giao `agy -p`; nếu task nền `Wait-Process` của GPT đã chạy trong `manage_task list` thì chờ nó tự đánh thức (không cần thêm `auto-wait neon`); chỉ đặt `auto-wait neon` khi GPT được khởi chạy ngoài phiên (mã `2`, đang chạy hay `quota:`, không cộng vào mốc chờ lâu 60 phút) | Task nền `Wait-Process` tự đánh thức, hoặc `node tools/auto-wait.mjs neon <N> --timeout 15` |
| PR `N` mở, PR code; **Chờ lượt GPT** (`neon --once` mã `3` `no Neon run`, do `start` báo `busy`) | Không giao `agy -p` | `node tools/auto-wait.mjs sleep --timeout 5` |
| PR `N` mở, PR code; REVIEW hợp lệ @`H` chưa là REVIEW cuối (`review --once` mã `0`/`1`, `review --final --once` mã `2`); GPT xong (`neon --once` mã `0`: `REVIEW-GPT:` có phát hiện hoặc không đọc được số) | Kiểm rào PR `N` (§0.1 bước 0) → detach `Project-2C-review` ở `H` → kiểm rào cục bộ `Project-2C-review` (§0.1 bước 1–3) → nếu `reviewConversationId` còn và `reviewHead === H`, gửi §3.2b bằng `--conversation <reviewConversationId>`; ngược lại chạy `agy -p` mới với §3.2 (tự kiểm `REVIEW-GPT:`). Đã gửi §3.2b cho `H` mà vẫn chưa thành REVIEW cuối → nhắc một lần, vẫn vậy thì hỏi Owner (§5) | Chính lệnh `agy -p` nền |
| PR `N` mở; `REVIEW cuối: PASS` @`H` (`review --final --once` mã 0); CI xanh (`ci --once` mã 0) | Merge (§4). Xong thì làm tiếp nhịp ngay. Nếu `merge-pr` từ chối → xử lý theo §4 | Theo §4 (`agy -p` nền cho §3.8, `auto-wait ci --since`, hoặc `sleep --timeout 1`) |
| PR `N` mở; `REVIEW cuối: PASS` @`H`; CI đang chạy (`ci --once` mã 2) | Không giao `agy -p`; đặt lệnh chờ CI nền | `node tools/auto-wait.mjs ci <N> --timeout 15` |
| PR `N` mở; `REVIEW cuối: PASS` @`H`; CI đỏ (`ci --once` mã 1) | Kiểm rào `Project-2C` (§0.1), gửi §3.3 cho `codingConversationId` bằng `--conversation` (không còn id → `agy -p` mới kèm câu đọc Issue, PR, REVIEW) | Chính lệnh `agy -p` nền |
| PR `N` mở; `REVIEW cuối: CHANGES` @`H` (`review --final --once` mã 1); CI đỏ (`ci --once` mã 1) | Kiểm rào `Project-2C` (§0.1), gửi tin gộp §3.4b cho `codingConversationId` bằng `--conversation` | Chính lệnh `agy -p` nền |
| PR `N` mở; `REVIEW cuối: CHANGES` @`H`; CI xanh hay đang chạy | Kiểm rào `Project-2C` (§0.1), gửi §3.4 cho `codingConversationId` bằng `--conversation` ngay, không chờ CI | Chính lệnh `agy -p` nền |
| PR `N` đã merge | Issue `I` xong! Dọn sạch mọi id của `I` bằng `agy conversations clean --yes <ids…>` (§0.3), xóa trạng thái của `I` (`codingConversationId`, `reviewConversationId`, `reviewHead`, …) trong `state.json`, rồi `git -C C:/workspace/Project-2C fetch origin` và `git -C C:/workspace/Project-2C-auto checkout --detach origin/main`. Làm tiếp nhịp cho Issue kế | — |
| Hết hàng đợi | Làm theo bảng ở §6 | — |

### Cách chờ và luật chờ lâu

- **Lệnh nền `agy -p`:** bản thân lệnh `agy -p` chạy nền là tín hiệu đánh thức (khi xong, hệ thống tự đánh thức phiên điều phối — không cần chạy thêm `auto-wait` song song trong lúc `agy -p` đang chạy).
- **Task nền `Wait-Process` của GPT (M22, T-658):** chạy song song được với `agy -p` để giữ Windows Job Object cho worker GPT sống tới khi xong; khi xong sẽ tự đánh thức phiên điều phối. Chỉ `manage_task` (`Action: "kill"`) task này khi đổi sang head mới, chạy lại GPT, dừng vì lỗi hoặc kết thúc đợt.
- **Lệnh nền `auto-wait`:** chỉ chạy từ `C:\workspace\Project-2C-auto` khi không có `agy -p` nào đang chạy (chờ GPT `neon <N> --timeout 15` khi không có task `Wait-Process`, chờ `review <N> --final`, chờ CI sau `PASS cuối`, chờ head kẹt, chờ `build-mac` tạo run). Dừng lệnh chờ cũ bằng `manage_task` (`Action: "kill"`) trước khi đặt lệnh mới hoặc trước khi in dòng kết thúc.
- **Mã thoát `auto-wait`:** `0` / `1` làm nhịp như thường; `2` (hết giờ) làm nhịp và cộng thời gian chờ (trừ `auto-wait neon`: lần chạy GPT đang chạy hay chờ hạn mức không tính); `3` đọc lý do (PR đã merge → đi tiếp theo bảng; `PR head stale` → đóng/mở lại PR theo §4; `no Neon run` → điều phối GPT; `--once` lỗi đọc → đọc lại 1 lần; không rõ → hỏi Owner); `4` (lần chạy Neon bất thường) → hỏi Owner.
- **Chờ lâu 60 phút:** cộng tổng thời gian chờ liên tục cho cùng một việc (CI, head kẹt, `sleep`) mà không có gì đổi; **không tính thời gian chờ hạn mức Google AI Pro (`quotaResetsAt`), và không tính lúc lần chạy GPT của `H` đang chạy hay chờ hạn mức (`neon --once` mã `2`)**, như `auto-issues` (M17, M20): mỗi lượt `codex` chạy tối đa 120 phút, quá đó lần chạy ra `failed` và pipeline hỏi Owner. Tới 60 phút → hỏi Owner (kiểm trước `Closes #<I>`, `mergeable`, check treo).

### Ví dụ thứ tự sự kiện (M15, M22; head `H`)

- **V1, review xong trước GPT & CI, PASS cuối:** `coding-agy` xong `PR #<N> @H` → điều phối `start <N> --reviewer gpt`, giao `review-agy` mới (§3.2). `review-agy` đăng `REVIEW: PASS @H` với `GPT: chưa có báo cáo` → chờ task nền `Wait-Process` của GPT tự đánh thức (chỉ đặt `auto-wait neon <N> --timeout 15` khi không có task đó). GPT xong `REVIEW-GPT:` có phát hiện → gửi §3.2b cho `reviewConversationId` đăng REVIEW cuối → chờ CI xanh nếu còn chạy → merge. (Nếu `Phát hiện: 0`, không cần §3.2b.)
- **V2, GPT xong trước review:** `review-agy` tự kết luận xong 3 trục, thấy `REVIEW-GPT:` đã có, kiểm luôn và đăng **một** REVIEW cuối (`GPT: đã kiểm REVIEW-GPT …`) → hành động theo CI ngay.
- **V3, REVIEW cuối CHANGES, CI còn chạy:** gửi §3.4 ngay. Push `H2` (CI cũ bị hủy) → `start <N> --reviewer gpt` (sau `stop <N>`) và giao `review-agy` mới cho `H2` song song CI của `H2`.
- **V4, CI đỏ trước, review hoặc GPT còn chạy:** chờ REVIEW cuối xong → `CHANGES cuối` gửi tin gộp §3.4b, `PASS cuối` gửi §3.3.
- **V5, PASS cuối trước, CI đỏ sau:** chờ CI → một check đỏ → gửi §3.3 → push `H2` → `PASS cuối` và `REVIEW-GPT:` của `H` hết giá trị → điều phối GPT + giao `review-agy` mới cho `H2`.
- **V6, CHANGES, CI đỏ khi `coding-agy` đang sửa:** trước khi push, `coding-agy` chạy `gh pr checks <N>` (§3.4) và sửa luôn check vừa đỏ trong cùng lần push.
- **V7, mục chặn chỉ ở thân PR:** `coding-agy` sửa thân PR, đăng `XIN XEM LẠI: head \`<sha7>\` (agy-issues).`, không commit rỗng → `review --once` mã 2 → giao `review-agy` mới review lại cùng `H` (GPT không chạy lại; `review-agy` kiểm báo cáo `REVIEW-GPT:` sẵn có của `H`) → PASS cuối + CI đã xanh → merge ngay.
- **V8, cuối đợt, có mục phải có Issue (§6, M23):** PR của Issue cuối hàng merge → Issue xong → "Hết hàng đợi". `notes-collect` mã `2`, 3 PR chưa vào sổ → `docs-agy` mới với §3.6. Một mục Low / D chưa có Issue → `[Sổ] ĐỀ XUẤT 1 ISSUE` → hỏi Owner, duyệt → §3.7 cùng conversation → `[Sổ] PR SỔ #<L>; Issue #<a>` → merge `<L>` → `notes-collect` mã `0` → `AUTO: XONG` theo §7. Cả đợt có một PR sổ. Không mục nào phải có Issue thì §3.6 viết luôn PR sổ, không hỏi Owner.
- **V9, dừng giữa đợt:** không mở PR sổ; ghi chú vẫn ở comment REVIEW, `notes-for` in kèm cho task sau, và lần gom cuối đợt sau lấy từ dòng mốc của sổ.

## 3. Brief cho conversation con (`agy -p`)

Mỗi brief phải tự đủ nghĩa. Thay mọi `<…>` bằng giá trị thật. Với mỗi lần tạo conversation mới (§3.1, §3.2, §3.6), dòng mở đầu của prompt `-p` luôn có mã chạy duy nhất `<runId>` (dạng `YYYYMMDDTHHMMSS`, ví dụ `[agy-issues] [PR #123] [20261207T021500] ...`) để nhận diện duy nhất trong `agy conversations list` kể cả khi cùng một head được review lại sau `XIN XEM LẠI`. Với brief dài, ghi ra file trong `C:\workspace\agy-issues\runs\` rồi truyền prompt ngắn mở đầu bằng thẻ đó và bảo đọc file brief (tránh lỗi độ dài dòng lệnh Windows).

### 3.0 Đoạn chung (đứng đầu mọi brief việc mới)

```text
Bạn là conversation con `<tên>` của pipeline agy-issues (ADR-0001 phụ lục M19, `.agents/skills/agy-issues/SKILL.md` §3). Không có Owner ngồi ở phiên này: phiên điều phối giao việc qua `agy -p` và đọc dòng cuối trong câu trả lời của bạn.
- BẮT BUỘC đọc `CLAUDE.md` ở gốc repo trước khi làm bất kỳ việc gì (`agy -p` không tự nạp `CLAUDE.md` hay `.claude/rules/*.md` hay HANDOFF). Nếu việc cần ngữ cảnh phiên, chạy `node tools/handoff.mjs read`. Trước khi sửa hoặc review bất kỳ vùng nào, tự đọc các file khớp trong `.claude/rules/*.md` (`ci.md`, `i18n-ui.md`, `mockups.md`, `tests.md`) và `CLAUDE.md` của từng package liên quan.
- Không gọi ask_question, không chờ ai trả lời. Cần Owner quyết (cổng G1–G7 của `CLAUDE.md`, spec mâu thuẫn, test chấp nhận không làm được) → dừng việc đó, không đoán; kết thúc lượt bằng `AUTO-CHILD: <thẻ> CẦN OWNER — <câu hỏi>; phương án: <a> / <b>; đề xuất: <x>`.
- Không merge (`gh pr merge` hay `tools/merge-pr.mjs`), không `/handoff`, không bật auto-merge, không `--no-verify`, không tắt `.githooks`, không đổi nhánh của worktree review.
- Vai trò `docs-agy` không đổi nhánh, không sửa file, không commit ở checkout chính `C:\workspace\Project-2C` (ngoài các lệnh git tạo worktree mà brief nêu); PR sổ làm trong worktree riêng.
- Không sửa hay tạo file trong rào "không tự sửa" của `agy-issues`: `CLAUDE.md` ở gốc repo (`CLAUDE.md` của package không tính), `AGENTS.md`, `GEMINI.md`, `.agent/**`, `.agents/**`, `_agent/**`, `_agents/**`, `.claude/settings.json`, `.claude/skills/auto-issues/**`, `.claude/skills/review-pr/**`, `.claude/hooks/review-pr-hint.mjs`, `.claude/rules/*.md`, `docs/process/REVIEW-CHECKLIST.md`, `tools/{auto-wait,neon-review,git-files,merge-pr,pr-status,pr-core,session-core,session-io,notes-for,notes-core,notes-collect,review-hint-core}*`. Việc cần chạm file trong đó thì dừng và báo `CẦN OWNER`.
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

### 3.5 PR sổ của đợt (đoạn chung của §3.6 và §3.7)

Mỗi đợt có đúng một PR sổ, ở cuối đợt (ADR-0001 M23, luật 5). Đoạn này nằm trong brief §3.6 và §3.7, không gửi riêng:

```text
Viết PR sổ của đợt:
- Worktree riêng: `git -C C:/workspace/Project-2C fetch origin`, rồi `git -C C:/workspace/Project-2C worktree add ../Project-2C-notes-<yyyymmdd> -b docs/review-notes-<yyyymmdd> origin/main`. Làm việc trong worktree đó, không đụng checkout chính hay worktree review.
- Chạy `node tools/notes-collect.mjs` trong worktree đó. Chỉ sửa `docs/state/review-notes.md`, theo đầu sổ:
  - ghi chú mới vào OPEN, chép dòng lệnh in, một nhóm mỗi PR. Bỏ mục mà sổ đã có (OPEN, ACCEPTED) hay một PR sau của đợt đã sửa. Mục ghi "REVIEW trước": kiểm trên code của `main`, còn đúng thì ghi (bỏ câu trong ngoặc đó), hết hay trùng mục khác thì bỏ;
  - nhãn: Issue đang mở (kể cả Issue vừa tạo) → `[T-… #…]`; tên việc ở spec §12.1 → `[<tên việc>]`; còn lại `[khi sửa file]`. Không đặt tên mới, không hỏi Owner về tên (M23, luật 7). Mục OPEN cũ mang nhãn một Issue đã đóng mà chưa sửa: đặt lại nhãn theo ba loại đó;
  - mục OPEN mà thân một PR lệnh gom liệt kê (dòng "Chưa vào sổ", gồm cả PR làm tay ngoài đợt) ghi "đã sửa" → RESOLVED: PR, SHA, chỗ sửa;
  - mục Owner chọn không sửa → ACCEPTED, kèm link comment quyết định;
  - đổi dòng mốc "> Đã vào sổ tới PR #…" như lệnh in ở cuối.
- Lệnh báo `LỖI` (mã 1): mở REVIEW đó, ghi mục bằng tay, nêu ở thân PR. Không sửa comment trên GitHub. Không đọc được GitHub thì chạy lại; vẫn lỗi thì `CẦN OWNER`.
- PR: tiêu đề `docs: record the review notes of PRs <a> to <b>`; thân: mỗi PR một dòng (số mục vào sổ, mục bỏ kèm lý do), mục sang RESOLVED và ACCEPTED; nhãn `type:task`, `risk:low`. Không merge.
```

### 3.6 Gom sổ cuối đợt (`docs-agy`, conversation mới, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [Sổ] [<runId>] Hàng đợi đã xong; gom sổ cuối đợt.
<đoạn chung §3.0>
Chạy `git -C C:/workspace/Project-2C pull --ff-only`, rồi đọc ghi chú chưa vào sổ (`node tools/notes-collect.mjs`) và mục OPEN của `docs/state/review-notes.md`. Tìm mục phải có Issue, làm trước v1.0 (ADR-0001 M23, luật 6): Medium trở lên, và Low ở trục D, S, G, mà chưa mang nhãn một Issue đang mở hay một việc ở spec §12.1. Kiểm từng mục trên code của `main`: đã hết thì không tính.
Có mục như vậy: chưa tạo Issue, chưa sửa file, chưa viết PR sổ. Đề xuất gom chúng thành Issue:
- nhóm theo vùng file và cỡ (mỗi Issue ≤ ~400 dòng code sản phẩm, ≤ ~800 dòng tổng diff); thứ tự, "Bị chặn bởi", nhãn `risk:*`. Mục Low khác chỉ kéo vào khi ở đúng file của Issue đó và còn vừa cỡ, không ra Issue riêng;
- chỉ ra mục nên đề nghị Owner chọn không sửa (ACCEPTED), và mục chạm cổng G1–G7.
Trả lời bằng một bảng, mỗi Issue một hàng: tiêu đề, các mục (số dòng của sổ, hay PR #N và đường dẫn khi chưa vào sổ), file, cỡ ước lượng, risk.
Không có mục nào như vậy: làm luôn đoạn dưới.
<đoạn PR sổ §3.5>
Dòng cuối: `AUTO-CHILD: [Sổ] ĐỀ XUẤT <n> ISSUE`, `AUTO-CHILD: [Sổ] PR SỔ #<L>` hoặc `AUTO-CHILD: [Sổ] CẦN OWNER — …`.
```

### 3.7 Tạo Issue đã duyệt, viết PR sổ (`docs-agy`, `--conversation <id>` của §3.6, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [Sổ] Owner duyệt đề xuất<; sửa: …> (<link comment quyết định>). Tạo các Issue theo `docs/agents/issue-tracker.md` (mẫu Task `.github/ISSUE_TEMPLATE/task.yml`; milestone đang mở; nhãn `type:task`, `risk:*`, `ready-for-agent`; số `T-` kế tiếp). Lời kể của quyết định ở comment đó: không chép vào Issue, PROJECT-STATE hay spec, không mở Issue riêng để ghi nó. Chỗ luật hay bảng của repo phải đổi theo quyết định thì ghi vào Issue đầu tiên cần nó (số T nhỏ nhất), để PR của Issue đó sửa (ADR-0001 M21 luật 2, M23 luật 1).
Rồi làm đoạn dưới; mục đã vào Issue mang nhãn của Issue đó.
<đoạn PR sổ §3.5>
Dòng cuối: `AUTO-CHILD: [Sổ] PR SỔ #<L>; Issue #<a>…#<b>` hoặc `AUTO-CHILD: [Sổ] CẦN OWNER — …`.
```

### 3.8 `main` đi trước (`coding-agy`, `--conversation <id>`, `cwd = C:\workspace\Project-2C`)

```text
[agy-issues] [PR #<N>] `main` có commit code sau bản CI đã test, nên `merge-pr` từ chối. Ở checkout chính `C:\workspace\Project-2C`: `gh pr checkout <N>`, `git fetch origin`, `git merge --no-edit origin/main` (không rebase, không force-push), sửa xung đột nếu có, `pnpm verify` xanh từ PowerShell, push; chạy lại `node tools/notes-for.mjs --diff` và cập nhật mục "Ghi chú OPEN liên quan" của thân PR nếu đổi. Không dùng `gh pr update-branch` (nhánh local phải trùng head trên GitHub thì `merge-pr` mới dọn được nhánh).
Dòng cuối: `AUTO-CHILD: [PR #<N>] ĐÃ PUSH @<sha7>` hoặc `AUTO-CHILD: [PR #<N>] CẦN OWNER — …`.
```

## 4. Merge

Chỉ phiên điều phối merge, luôn bằng `node tools/merge-pr.mjs`, chạy từ `C:\workspace\Project-2C-auto` sau khi đưa worktree đó về `origin/main`:

```powershell
git -C C:/workspace/Project-2C fetch origin
if ($LASTEXITCODE -ne 0) { throw "git fetch failed ($LASTEXITCODE)" }
git -C C:/workspace/Project-2C-auto checkout --detach origin/main
if ($LASTEXITCODE -ne 0) { throw "git checkout failed ($LASTEXITCODE)" }
```

- **Kiểm rào trước khi merge:** `gh pr diff <N> --name-only` — chạm bất kỳ đường dẫn nào trong rào "không tự sửa" → **không merge**, hỏi Owner (§5).
- **PR đầu tiên của đợt:** chạy `node C:/workspace/Project-2C-auto/tools/merge-pr.mjs <N> [--owner] --dry-run` trước để xác nhận `merge-pr` nhận đúng dấu `(agy-issues)` và kiểm REVIEW cuối (M22).
- **PR task:** chỉ khi `auto-wait review <N> --final --once` mã `0` (`PASS cuối @H`) và CI xanh trên `H`: chạy `node tools/merge-pr.mjs <N>`, thêm `--owner` khi mức là `med` hoặc `high` (theo nhãn `risk:*` hoặc mức đã nâng trong REVIEW).
- **PR chỉ sửa `docs/state/review-notes.md`** (PR sổ của đợt, §6): kiểm `node tools/pr-status.mjs <L>` cho thấy PR đang mở và chỉ sửa đúng file đó → merge ngay bằng `node tools/merge-pr.mjs <L>`, không cần REVIEW (T-215). Sửa thêm file khác → không merge, hỏi Owner.
- **`merge-pr` từ chối:**
  - `main` có commit code sau bản CI đã test → gửi §3.8 cho `coding-agy`, rồi giao `review-agy` mới cho head mới song song CI;
  - thiếu nhãn `build-exe` → `gh pr edit <N> --add-label build-exe`, đóng PR, đọc `closedAt` làm mốc `T`, mở lại PR, chờ `auto-wait ci <N> --since <T> --timeout 15`;
  - thiếu nhãn `build-mac` → `gh pr edit <N> --add-label build-mac`, chờ `sleep --timeout 1` (không đóng/mở lại); thiếu cả hai thì gắn cả hai rồi làm như `build-exe`;
  - head chưa có check Mac → `sleep --timeout 1`; run Mac bị bỏ qua → gỡ rồi gắn lại `build-mac` và chờ `sleep --timeout 1`;
  - CI không ghi notice `Tested base` → đóng, đọc `closedAt` `T`, mở lại PR, chờ `auto-wait ci <N> --since <T> --timeout 15`;
  - lý do khác (hoặc `merge-pr` dọn nhánh lỗi) → hỏi Owner (§5).
- **Head của PR kẹt** (`auto-wait fix` ra mã 3 `PR head stale`): `gh pr close <N>`, rồi `gh pr reopen <N>`, chờ `sleep --timeout 1`.
- **Không bao giờ:** `--no-verify`; merge khi CI chưa xanh; bật auto-merge; merge PR chạm rào "không tự sửa".

## 5. Hỏi Owner

**Khi nào hỏi:**
- xác nhận hàng đợi ở lượt đầu (§1); duyệt đề xuất gom sổ (§6);
- một trong các bước kiểm rào (§0.1) không đạt, hoặc PR tới bước merge chạm rào (§4);
- conversation con báo `CẦN OWNER` hoặc `KHÔNG ĐỒNG Ý`, hoặc `agy -p` lỗi ngoài hạn mức;
- **GPT lỗi / mã `4` bất thường** (`neon --once` mã `1`, mã `4` cho mọi lần chạy Neon trên PR `(agy-issues)` dù `running`/`quota`/`done`/`failed`, hoặc `start --reviewer gpt` từ chối ngoài `busy`): trích dòng trạng thái và đường dẫn log ở đúng gốc (`<NEON_REVIEW_ROOT>\own\` cho mã `4` / lần chạy `Neon`, `<GPT_REVIEW_ROOT>\own\` cho lần chạy `GPT`). Phương án: với lỗi `GPT`, `(Recommended) Chạy lại GPT cho head <sha7>` / `Dừng pipeline`; với mã `4` bất thường (`Neon`), `(Recommended) Dừng lần chạy Neon và chạy GPT cho head <sha7>` / `Dừng pipeline`. Nếu Owner đồng ý chạy GPT, đăng comment có dòng đầu đúng là ``Quyết định Owner (<dd/mm/yyyy>): Chạy lại GPT cho head `<sha7>` `` (như `auto-issues` §5) để hàng "GPT lỗi — Chạy lại chờ lượt" nhận diện theo giờ ở đúng gốc và chạy khối `stop <N>` + `start <N> --reviewer gpt` + `Wait-Process`;
- conversation con dừng hai lần không có dòng `AUTO-CHILD`, hoặc kết quả báo mà GitHub vẫn không thấy sau khi nhắc;
- `merge-pr` từ chối vì lý do ngoài §4, hoặc `auto-wait` ra mã 3 không rõ cách xử lý;
- chờ cùng một việc tới 60 phút mà không đổi (không tính thời gian chờ hạn mức, và lúc lần chạy GPT của `H` đang chạy, §2 "Chờ lâu 60 phút").

**Cách hỏi:**
1. Gọi `ask_question` với câu hỏi tự đủ nghĩa (Issue / PR, câu hỏi nguyên văn của conversation con, link comment), 2–4 phương án (phương án đề xuất đứng đầu gắn tiền tố `(Recommended)`), luôn có phương án `Dừng pipeline`. *(Antigravity không có tool `PushNotification` riêng; bật System Notifications trong Settings của Antigravity để nhận báo khi phiên chờ trả lời.)*
2. Khi Owner trả lời:
   - đăng comment `Quyết định Owner (<dd/mm/yyyy>): …` lên PR (chưa có PR thì lên Issue; duyệt đề xuất gom sổ thì lên PR merge cuối của đợt), trích nguyên văn câu trả lời;
   - nếu là câu trả lời cho conversation con: kiểm rào (§0.1), gửi về đúng `conversationId` bằng `--conversation` mở đầu `[agy-issues] <thẻ> Quyết định Owner: …`;
   - nếu Owner bác mục chặn của `REVIEW: CHANGES` và head chưa đổi: tin gửi `coding-agy` yêu cầu sửa mục chặn còn lại rồi push; không còn file nào phải đổi thì đăng `XIN XEM LẠI: head \`<sha7>\` (agy-issues).` (bằng `--body-file`, lý do: link comment quyết định) và kết thúc `AUTO-CHILD: [PR #<N>] XIN XEM LẠI @<sha7>`.
3. Owner chọn dừng: `manage_task` (`kill`) mọi lệnh chờ nền đang chạy, rồi in `AUTO: DỪNG — Owner dừng ở <bước>` (§7).

## 6. Hết hàng đợi: sổ → Issue

Nối tiếp hàng "Hết hàng đợi" của §2:

`notes-collect` là `node tools/notes-collect.mjs`, chạy ở `C:/workspace/Project-2C-auto` đã về `origin/main`. Mã `0`: không còn PR nào chưa vào sổ. Mã `2`: còn. Mã `1`: có dòng không đọc được, `docs-agy` ghi tay mục đó (§3.5), nên coi như mã `2`; GitHub không đọc được thì chạy lại.

| Trạng thái | Bước |
|---|---|
| `notes-collect` mã `0` | Dọn `docsBatchConversationIds` nếu có (§0.3) → §7 (`AUTO: XONG`) |
| Chưa chạy §3.6 cho đợt này (`state.json.docsProposal` rỗng) | Kiểm rào `Project-2C` (§0.1), chạy `agy -p` mới với §3.6, lưu `docsConversationId` |
| `[Sổ] ĐỀ XUẤT <n> ISSUE`, chưa hỏi Owner | Trình bảng đề xuất ngắn và hỏi Owner bằng `ask_question` (`(Recommended) Duyệt` / `Dừng pipeline`; sửa qua `Other`). Duyệt → kiểm rào (§0.1), gửi §3.7 cho cùng `docsConversationId` bằng `--conversation` |
| `[Sổ] PR SỔ #<L>`, PR `L` đang mở | Kiểm `pr-status.mjs <L>` chỉ sửa `docs/state/review-notes.md` → merge (§4), đưa `Project-2C-auto` về `origin/main` (hai lệnh git như hàng "PR `N` đã merge" của §2), rồi làm tiếp nhịp ngay |
| `[Sổ] PR SỔ #<L>`, PR `L` đã merge, `notes-collect` mã `2` hay `1` | PR sổ thiếu một PR hay chưa đổi dòng mốc: hỏi Owner (§5), trích dòng đầu của lệnh. Phương án: `(Recommended) Gom tiếp` (xóa `docsProposal`, chạy lại §3.6 ở conversation mới, thêm một PR sổ) / `Dừng pipeline` |

**Điều kiện kết thúc đợt** (M23, luật 5): `notes-collect` mã `0`. Đợt dừng giữa chừng không mất ghi chú nào: chúng vẫn ở comment REVIEW, và lần gom sau lấy từ dòng mốc của sổ.

## 7. Kết thúc và chạy tiếp

- **Xong §6:** in bảng tóm tắt đợt chạy (mỗi Issue: PR, số vòng review, mức; PR sổ của đợt, số ghi chú vào sổ, các Issue mới tạo; các quyết định Owner trong đợt; xác nhận đã dọn sạch các conversation con), rồi in dòng `AUTO: XONG` ở cuối lượt.
- **Dừng:** in `AUTO: DỪNG — <lý do>` khi kiểm đầu sai, Owner chọn dừng, kiểm rào không đạt hoặc gặp lỗi không tự xử được.
- **Trước khi in dòng kết thúc:** `manage_task` (`Action: "kill"`) mọi tác vụ nền đang chạy.
- **Sau dòng kết thúc:** lượt nào tới sau trong cùng đợt chỉ in lại đúng dòng kết thúc đó. `/goal` mới do Owner gõ là một đợt mới (làm lại từ §1).
- **Chạy tiếp sau khi ngắt / nén context:** đọc lại file skill này, đọc `C:\workspace\agy-issues\state.json`, rồi làm một nhịp §2 như thường.

## 8. Phiên điều phối không làm

- Không sửa file trong repo, không commit, không review, không chạy `pnpm` ở checkout chính khi `coding-agy` đang làm việc ở đó.
- Không gọi `tools/neon-review.mjs` ngoài `start <N> --reviewer gpt`, `status <N>`, `stop <N>` (kèm khối `Wait-Process` giữ Windows Job Object ở §2) chạy từ `C:\workspace\Project-2C-auto` bởi chính phiên điều phối (không bao giờ chạy `start` thiếu `--reviewer gpt` hay sửa trực tiếp file trong `C:\workspace\neon-review\` / `C:\workspace\gpt-review\`; conversation con `agy -p` vẫn bị chặn ghi cả hai gốc).
- Không đổi nhánh checkout chính (`merge-pr` làm sau khi merge).
- Không ghi HANDOFF (Owner tự cập nhật khi rời máy).
- Không chạy `agy conversations clean` thiếu id hay kèm `--older-than` / `--min-size` / `--keep-recent`.
- Không đăng nhập, đọc, in hay lưu token của `gh` hay `agy`.
