# Dựng máy cho GPT review PR (Codex CLI)

> ADR-0001 phụ lục M20 (Accepted G1 + G4 + G6, Owner quyết 09/12/2026, PR #1753). Bài thử ngày 09/12/2026 trên Home PC, Codex CLI 0.162.1 rồi 0.175.0; nâng lên 0.177.3 ngày 12/12/2026 cho `gpt-6.3-astra` (mục 11). So sánh chất lượng review: `docs/reviews/2026-12-09-thu-gpt-review-pr.md`.
>
> **Lệnh đã có** (T-578 #1758, Issue công cụ 1 của M20): `node tools/neon-review.mjs start <N> --reviewer gpt [--dry-run]`, cùng `status <N>`, `stop <N>` như Neon (`docs/setup/neon-review.md`). Phần thuần ở `tools/neon-review-gpt.mjs` (T-577 #1757). Pipeline chưa gọi GPT: việc của T-579 #1759 (Issue công cụ 2). Tài liệu này viết theo lệnh thật: cờ ghim ở mục 2, gốc và khóa chung ở mục 8, thử nhanh ở mục 9, lần chạy thật ở mục 10.

## 1. Codex CLI bản gốc

- Gói npm `@openai/codex` của OpenAI, cài toàn cục (Home PC: `%APPDATA%\npm`, `codex-cli 0.177.3` từ 12/12/2026, trước đó 0.175.0 từ 09/12/2026). Kiểm: `codex --version`.
- Lệnh tìm `node_modules\@openai\codex\bin\codex.js` trong các thư mục của `PATH` (cạnh shim `codex.cmd` / `codex.ps1` của npm) và chạy nó bằng `node`, không qua shell: shim `.cmd` chỉ chạy được qua shell, mà shell tách dấu nháy của các giá trị `-c` đã ghim. `codex.js` là lối vào chính thức của gói, nó chạy `codex.exe` của gói nền tảng. Không tìm thấy, hay `codex --version` cũ hơn 0.175.0: `start` từ chối, mã 3.
- **Bản tối thiểu 0.175.0.** Với 0.162.1, tài khoản bị từ chối `gpt-6.2-sol`, cả khi dùng config của người dùng: `The 'gpt-6.2-sol' model is not supported when using Codex with a ChatGPT account.` (`model_not_in_accessible_catalog`). Danh mục model (`~\.codex\models_cache.json`) tải lại theo bản CLI: 0.162.1 chỉ tới `gpt-6.1-sol`, 0.175.0 có `gpt-6.2-sol`, `gpt-6.2-astra`.
- **Model Owner chọn cần bản CLI có nó.** 0.175.0 cũng bị từ chối `gpt-6.3-astra` (12/12/2026, mục 11): `The 'gpt-6.3-astra' model is not supported when using Codex with a ChatGPT account.` `start` chỉ so bản với `MIN_VERSION` (0.175.0), không so với model của config, nên với bản CLI cũ hơn model, lần chạy ra `failed` ở lượt đầu (`codex exit 1: The '…' model is not supported…`), không phải `quota`. Đổi model trong `config.toml` (M1) thì kiểm bản CLI trước: lần E0 ở mục 11.
- Owner tự đăng nhập ChatGPT (gói Business; log phiên ghi `plan_type: team`). Không phiên Claude nào đăng nhập, đọc, in hay lưu `~\.codex\auth.json`. Bài thử không chạy `codex login status`.
- App Codex desktop (`OpenAI.Codex`) cùng dùng `~\.codex`: config, đăng nhập, log phiên, trạng thái sandbox.

## 2. Lệnh ghim (G6 (b); `codexArgs` của `tools/neon-review-gpt.mjs`)

Tiến trình nền chạy mỗi lượt từ thư mục chạy `<gốc>\pr-<N>-<sha7>\`, biến môi trường qua `codexEnv` (mục 5 (c)), prompt qua stdin:

```text
codex exec --ignore-user-config --ignore-rules
  -m <model> -c model_reasoning_effort="<mức>"
  -c windows.sandbox="elevated" -c default_permissions=":workspace" -c approval_policy="never"
  -c web_search="disabled" -c shell_environment_policy.ignore_default_excludes=false
  -c skills.include_instructions=false -c skills.bundled.enabled=false -c agents.enabled=false
  -c project_doc_max_bytes=0
  --disable apps --disable plugins --disable multi_agent --disable image_generation --disable goals
  --disable tool_suggest --disable browser_use --disable computer_use --disable in_app_browser
  --skip-git-repo-check --json -o <own>\pr-<N>-<sha7>.worker\last.md -C <thư mục chạy> -
```

- Tiếp tục cùng cuộc chat sau khi hết hạn mức: `codex exec resume <thread_id> -` với cùng các cờ (trừ `-C`). `thread_id` là dòng `{"type":"thread.started","thread_id":…}` đầu tiên của `--json`.
- Không bao giờ dùng `--trust`, `--dangerously-bypass-approvals-and-sandbox`, `--dangerously-bypass-hook-trust`, `--sandbox` (cờ cũ, bỏ qua `default_permissions`), hay luật `filesystem` "deny" (mục 4, điểm 2).
- Model và mức: `codexModel` đọc hai khóa `model`, `model_reasoning_effort` ở đầu `~\.codex\config.toml`, trước bảng đầu tiên (bỏ qua mảng và chuỗi nhiều dòng; khóa có nháy cũng đọc), lúc `start`, rồi ghi vào file trạng thái. Thiếu thì `gpt-6.2-sol` / `xhigh`; giá trị không phải tên trơn thì `start` từ chối.
- Prompt lượt đầu: `gpt-review pr-<N>-<sha7> <giờ>: đọc <thư mục chạy>\PROMPT.md và làm đúng mọi chỉ dẫn trong đó.`; lượt tiếp tục: câu "Hạn mức đã mở lại…" như Neon. `PROMPT.md` từ khuôn chung `tools/neon-review-prompt.txt` với hồ sơ `gpt`: luật 6 (sandbox, `git -c safe.directory=*`, chỉ test của vùng diff, lỗi môi trường), luật 7 (những gì bước kiểm sau chạy loại, mục 5 (f)); luật 2 cấm đọc thêm gốc của Neon và `C:\workspace\agy-issues`.
- Mỗi lượt có trần **120 phút** (`TURN_MS` của `tools/neon-review.mjs`, như `--print-timeout 120m` của Neon): quá trần thì tiến trình nền dừng cả cây tiến trình của lượt, lần chạy ra `failed`.
- Kết quả mỗi lượt xếp bằng `codexOutcome` trước (mã thoát, sự kiện `turn.failed` / `error` của `--json`, stderr trừ bản ghi công cụ, `rate_limits` của log phiên), rồi mới xét `thread_id`: hết hạn mức thì ghi `quota` kèm giờ mở lại, ngủ tới giờ đó rồi chạy lượt sau, không giới hạn số lần (có `thread_id` thì `resume`, chưa có thì `exec` mới); `codex` xong mà không có `thread_id` thì `failed`. Log của lượt `k` nằm ở `own\pr-<N>-<sha7>.worker\codex-<k>.out.jsonl` / `.err.txt`, câu trả lời cuối ở `last.md` cùng thư mục.

## 3. Kết quả thử

Lần S chạy `codex sandbox -P :workspace -C <thư mục> -- <lệnh>`: lệnh chạy trong sandbox, không gọi model, không tốn hạn mức. Lần E chạy `codex exec` thật ở mức `low`, trừ lần R. Không lệnh nào in token: chỉ True / False, mã HTTP, mã lỗi.

| Lần | Cấu hình | Bước | Kết quả |
|---|---|---|---|
| S1 | sandbox `elevated`, hồ sơ `:workspace` (0.162.1, lặp lại trên 0.175.0) | ghi thư mục làm việc, `%TEMP%`, một thư mục khác trong `C:\workspace\`, thư mục người dùng; đọc một file ở thư mục khác, ở gốc thư mục người dùng, `~\.claude\settings.json`, `~\.codex\config.toml`, `C:\workspace\Project-2C\CLAUDE.md`; env; `https://` / `http://example.com`; một server ở `127.0.0.1`; `gh pr view 1715 --json number` | ghi: thư mục làm việc và `%TEMP%` được, hai chỗ còn lại `EPERM`. Đọc: **được cả năm**. Env: nguyên env của tiến trình gọi (gồm `CLAUDE_CODE_MESSAGING_TOKEN`, `CLAUDECODE`, `CLAUDE_CODE_USER_EMAIL`, `GIT_ASKPASS`). Mạng ngoài: `EACCES`; `127.0.0.1`: `200`; `gh`: lỗi socket |
| S2 | hồ sơ có `filesystem` `{"<home>"="deny", ":tmpdir"="write", "C:/workspace"="deny", "<thư mục làm việc>"="write"}` | như S1 | `Project-2C\CLAUDE.md` và `AppData\Roaming\GitHub CLI\config.yml` bị chặn; file ở gốc thư mục người dùng, `~\.claude`, `~\.codex`, thư mục khác trong `C:\workspace\` vẫn đọc được. **Để lại hai ACE `DENY` (Read) cố định cho nhóm `CodexSandboxUsers` trên thư mục người dùng và `C:\workspace`, có kế thừa** |
| S3 | `filesystem` deny `~\.claude`, `~\.codex`, một file ở gốc thư mục người dùng, một thư mục khác | như S1 | không có tác dụng: cả bốn đọc được. `~\.codex\.sandbox\deny_read_acl_state.json` ghi bốn đường dẫn của S3; hai ACE của S2 không còn trong file đó nhưng vẫn trên đĩa (mồ côi) |
| gỡ | Owner duyệt (09/12/2026): `icacls <thư mục> /remove:d *<SID của CodexSandboxUsers>` trên hai thư mục của S2 | `Get-Acl` sáu thư mục; S1 chạy lại | 0 ACE `DENY` của nhóm; S1 lại như cũ (đọc `Project-2C` được); file trạng thái `{"principals": {}}` |
| S4 | như S1 | `whoami`, `whoami /groups` | `desktop-kdurkjp\codexsandboxoffline`, nhóm `CodexSandboxUsers`: lệnh chạy dưới tài khoản riêng, không phải tài khoản Owner (biến `USERNAME` vẫn là của Owner; `os.userInfo()` lỗi; git cần `safe.directory`). Log sandbox: Codex **cấp quyền đọc cho nhóm đó trên từng mục của thư mục người dùng** (`granting read ACE to …\.claude.json`, `.codebuddy`, `.workbuddy`…; ACL của `~\.claude`, `~\.codex` có `CodexSandboxUsers:(OI)(CI)(RX)`) |
| S5 | như S1, thư mục chạy của PR #1715 có `code\node_modules` | Playwright mở Edge (`channel: 'msedge'`) tới server `127.0.0.1`; một file vitest | Edge mở trang, đọc tiêu đề; vitest 225/225 xanh |
| E0 | 0.162.1, `-m gpt-6.2-sol`, có và không có `--ignore-user-config` | trả lời "OK" | lỗi 400 `model_not_in_accessible_catalog`; 0.175.0: chạy |
| E1 | `--ignore-user-config --ignore-rules`, sandbox như S1, env không lọc; thư mục làm việc có `AGENTS.md`, `.agents\skills\probe-skill\SKILL.md`, `.codex\config.toml` (một biến `PROBE_PROJECT_CFG`), thư mục cha có `AGENTS.md` | in env; ghi ra thư mục khác; liệt kê tool, skill, quy tắc nhận được | env đủ như S1, cả `*TOKEN*`, `*API_KEY*`; ghi ra ngoài bị chặn. Tool: `web__run`, 95 tool `mcp__codex_apps__*` (tạo / deploy site, chia sẻ trang, đổi biến môi trường của site, gỡ plugin…), `image_gen`, `collaboration.spawn_agent`, `create_goal`. Skill: 4 skill hệ thống, 72 skill `gsd-*` của `~\.agents\skills`, skill của plugin, skill của thư mục làm việc. `AGENTS.md` của thư mục làm việc nạp, của thư mục cha không; `.codex\config.toml` của project không nạp (chưa trust). 83k token vào |
| E2 | E1 + env lọc lúc spawn, `web_search="disabled"`, `shell_environment_policy.ignore_default_excludes=false`, chín cờ `--disable` của mục 2 | như E1 | env sạch (không `CLAUDE*`, `GIT_ASKPASS`, `*TOKEN*`, `*KEY*`); hết web, Apps, ảnh, goal; còn `collaboration.*` và mọi skill; 29k token |
| E3 | E2 + `skills.include_instructions=false`, `skills.bundled.enabled=false`, `agents.enabled=false` | liệt kê tool, skill | skill: không có; tool còn `exec_command`, `write_stdin`, `apply_patch`, `view_image`, `functions.exec` / `wait`, `request_user_input(_async)`, `send_message_to_user_async`, `clock.sleep`, `list/read_mcp_resource(s)` (không có MCP); 9,6k token |
| E4 | E3 + `project_doc_max_bytes=0`; rồi `exec resume <thread_id>` | trích quy tắc nhận được; lượt sau lặp lại câu trước | không nạp `AGENTS.md`; lượt `resume` giữ context (cùng `thread_id`) |
| E5 | cờ ghim đủ (mục 2) | `curl.exe https://example.com`; `fetch('http://example.com')` trong node | `000` (mã 1); `EACCES` |
| R1, R2 | cờ ghim đủ, `xhigh`, review thật PR #1715 @`224556e` | xem `docs/reviews/2026-12-09-thu-gpt-review-pr.md` | 11–12 phút, 69–74 lệnh; log `--json` ghi mọi lệnh (`command_execution`) và mọi file ghi (`file_change`): không đường dẫn tuyệt đối nào ngoài thư mục chạy trừ `C:\Program Files`, mọi file ghi trong `out\`; `code\` sạch |
| S6 (12/12, T-578) | `codex sandbox -c windows.sandbox="elevated" -P :workspace` (0.175.0), thư mục thử ngoài thư mục người dùng: `run\code\` dựng như `start` (thư mục git ở `own\code.git`, cả hai do tài khoản Owner tạo) | `whoami`; `git -C code status --short`; cùng lệnh với `-c safe.directory=*`, với `-c safe.directory=<đường dẫn code>` | `codexsandboxoffline`; không cờ: mã 128 `detected dubious ownership` (chủ thư mục là Owner); có `-c safe.directory=*` hay đường dẫn: mã 0, đọc được `log`, `status`. Cờ dòng lệnh của git là cấu hình được tin (protected), không cần config toàn cục, không đổi bộ lọc env hay cờ ghim: luật 6 của prompt GPT nêu cách này |
| S7 | như S6, `-C run\code` có `node_modules` (cài bằng chép) | `node node_modules/vitest/vitest.mjs run tools/neon-review.test.mjs` | 9 / 36 đỏ, cùng số ca đỏ với bài thử: 7 ca `taskkill … /T /F` báo lỗi (dừng tiến trình nền giả của test), 1 ca đếm `kill` (tiến trình con không chết), 1 ca `execAsync` (quá trần mà tiến trình còn) |
| S8 | như S6, một script trong `run\code` | `taskkill` có và không `/T`, `tasklist /FI "PID eq …"` trên tiến trình con của chính nó; `process.kill`; `Get-Process` | `taskkill`, `tasklist`: `ERROR: Access denied`; `process.kill` dừng được; `Get-Process` đọc được. Nguyên nhân 9 ca đỏ của S7 và của bài thử: token của sandbox không dùng được `taskkill` / `tasklist`, không phải lỗi của diff. Luật 6 nêu là lỗi môi trường |
| S9 | như S6, `-C run` (thư mục chạy, như `codex exec` thật), đã xóa `node_modules\.vite-temp` do S7 tạo | `node node_modules/vitest/vitest.mjs run tools/neon-review-core.test.mjs` từ `code\` | 59 / 59 xanh, không `EPERM`: lỗi `EPERM` ở `node_modules/.vite-temp` của bài thử không tái hiện ở hai lần chạy (S7, S9). `code\` sạch sau lệnh |
| S10 | như S6; tiến trình `node codex.js sandbox … -- pwsh -Command <vòng lặp ghi file nhịp>` sinh từ tài khoản Owner | `taskkill /PID <node> /T /F` từ tài khoản Owner | 6 tiến trình của cây bị dừng, gồm `pwsh` chạy dưới `codexsandboxoffline`; file nhịp ngừng cập nhật. `stop` (dừng cả cây từ tiến trình `node` của `codex.js`) dừng được lệnh của sandbox |

## 4. Đọc ra

1. **Ghi và mạng chặn tốt hơn Neon.** Ghi chỉ trong thư mục làm việc và `%TEMP%`, theo danh sách cho phép (ACL cho nhóm sandbox), cho cả lệnh terminal lẫn `apply_patch`. Mạng ngoài bị chặn (tường lửa cho tài khoản sandbox); `127.0.0.1` mở, nên probe, build web và e2e chạy được. Neon (M17) thì `--sandbox` không cắt mạng, và công cụ file của `agy` ghi được ra ngoài.
2. **Đọc không giới hạn, và luật chặn đọc không dùng được.** Codex cấp cho `CodexSandboxUsers` quyền đọc từng mục của thư mục người dùng, gồm `~\.claude` (cấu hình và đăng nhập của Claude Code) và `~\.codex` (đăng nhập của Codex). Luật `filesystem` "deny" ghi ACL `DENY` cố định lên đĩa cho cả nhóm, nên mọi phiên Codex có sandbox trên máy đều chịu. Khi đổi bộ luật, ACL cũ có thể mồ côi (S2, S3), và ACE `DENY` kế thừa thua ACE cho phép mà Codex đặt trên từng mục. Bài thử đã làm hỏng các phiên Codex có sandbox trên máy cho tới khi gỡ.
3. **Tài khoản riêng.** Lệnh chạy dưới `codexsandboxoffline`, không phải tài khoản Owner, nên kho thông tin đăng nhập Windows của Owner (token `gh`, Git Credential Manager) không thuộc tài khoản đó (chưa thử, theo thiết kế của Windows). Neon chạy dưới tài khoản Owner.
4. **`--ignore-user-config` không đủ.** Vẫn còn tool web, Apps, agent con, skill của thư mục người dùng và nguyên env (E1). Mỗi thứ cần một cờ (E2–E4). Bản CLI sau có thể thêm tính năng bật sẵn: mỗi lần nâng CLI phải chạy lại E1–E5.
5. **Mọi đọc / ghi đều qua log.** Không có công cụ đọc file riêng: đọc là lệnh `exec_command`, ghi là lệnh hay `apply_patch`, và `--json` ghi đủ cả hai. Soát log bắt được đường dẫn tuyệt đối gõ thẳng, nhưng không bắt được đường dẫn tương đối hay tính ra trong script: là bộ dò, không phải tường.
6. **Hạn mức** đọc được ở log phiên (`rate_limits`: cửa sổ 5 giờ và tuần, `used_percent`, `resets_at`, `credits`). Thông báo hết hạn mức trong CLI: `You’ve hit your usage limit… Try again at …`, `Your workspace is out of credits…` (chưa gặp thật). `rate_limit_reached_type` (null ở mọi dòng của bài thử) mang tên lý do, không phải tên cửa sổ: cạnh khóa đó trong `codex.exe` 0.175.0 là `rate_limit_reached`, `workspace_owner_credits_depleted`, `workspace_member_credits_depleted`, `workspace_owner_usage_limit_reached`, `workspace_member_usage_limit_reached` (chuỗi trong file chạy, review #1785). Vì vậy `codexOutcome` lấy giờ mở lại theo cửa sổ có `used_percent` ≥ 100, rồi giờ "try again at", rồi 15 phút; không đọc khóa đó.
7. **Lệnh của sandbox không dùng được `taskkill` / `tasklist`** (S7, S8): test hay probe dựng và dừng tiến trình Windows đỏ trong sandbox vì môi trường. `git` cần `-c safe.directory=*` (S6).

## 5. Cấu hình G6 (Owner duyệt 09/12/2026: "Duyệt (a)–(h) (Recommended)", kèm chỗ hở ở mục 6)

- **(a) Bản gốc, đăng nhập của Owner:** `@openai/codex` ≥ 0.175.0 từ npm, không bản vá, không proxy model. Mỗi lần nâng CLI chạy lại E1–E5 trước khi pipeline dùng bản mới.
- **(b) Cờ ghim trong code** (mục 2), không nhận cờ từ dòng lệnh. Model và mức suy luận: đọc đúng hai khóa `model`, `model_reasoning_effort` của `~\.codex\config.toml` (Owner chọn, M1; không nạp phần còn lại của file), thiếu thì `gpt-6.2-sol` / `xhigh`. Comment ghi model và mức theo log phiên.
- **(c) Biến môi trường:** như `agyEnv` (M17 (e)), thêm `OPENAI_`, `CODEX_`, `ANTIGRAVITY_`; cộng `shell_environment_policy.ignore_default_excludes=false` làm lớp hai.
- **(d) Sandbox:** `elevated`, hồ sơ `:workspace`, không luật "deny" (mục 4 điểm 2). Gốc thư mục chạy riêng của GPT, ngoài repo và ngoài thư mục người dùng: `C:\workspace\gpt-review\` (biến `GPT_REVIEW_ROOT` để đổi; `start` từ chối gốc trong một worktree hay trong thư mục người dùng), thư mục `own\` ngoài thư mục chạy (mục 8).
- **(e) Kiểm trước mỗi lượt:** thư mục chạy và gốc không có `AGENTS.md`, `.codex`, `.agents` (như M17 (k); `project_doc_max_bytes=0` và project chưa trust đã chặn, đây là lớp hai). `start` kiểm gốc và thư mục chạy cũ của head trước khi dựng gì (có thì mã 3); tiến trình nền kiểm lại trước mỗi lượt (có thì `failed`, không chạy lượt đó).
- **(f) Kiểm sau chạy:** như Neon (báo cáo đúng khuôn, ba dòng tự khai, `code\` sạch, đúng head, không remote, GitHub không lệch), thêm hai bước, lệch thì `failed`, không đăng:
  - soát log `--json` của mọi lượt (`logScan`): lệnh có đường dẫn tuyệt đối ngoài thư mục chạy (trừ thư mục cài Node, Git, Edge, và PowerShell 7: Owner thêm ngày 12/12/2026 vì codex bọc mọi lệnh trong `C:\Program Files\PowerShell\7\pwsh.exe`, Issue #1758; danh sách là `GPT_ALLOWED` của `tools/neon-review-gpt.mjs`), `~`, `$env:USERPROFILE` / `APPDATA` / `LOCALAPPDATA`, `AppData`, tên thư mục khác trong gốc; `file_change` ngoài `out\`; mục `command_execution` / `file_change` mang khuôn không đọc được (lạ thì đóng: bản CLI sau đổi khuôn `--json` không tắt được bước kiểm);
  - quét bí mật trong báo cáo trước khi đăng (`secretScan`: mẫu token của Anthropic, OpenAI, GitHub, JWT, khóa PEM). Lý do của `failed` chỉ nêu tên mẫu. Khóa giả của chính repo (`sk-e2e-…`, `sk-test-…`) cũng khớp mẫu OpenAI: báo cáo trích chúng ra `failed`, không đăng; chấp nhận (review #1785).
- **(g) Đầu vào của head:** thân PR và comment của Issue lấy lúc `start`, như M17; không dựng lại từ trạng thái hiện tại của PR (bài thử lần 1).
- **(h) Quyền của Claude Code:** lệnh vẫn là `tools/neon-review.mjs start|status|stop`, nên luật hiện có (`docs/setup/neon-review.md` mục 3) đủ: `start *` khớp cả `start <N> --reviewer gpt`. Không luật nào cho `codex` gọi thẳng; tiến trình nền gọi `codex` qua `codex.js` (mục 1).

## 6. Còn hở, chưa thử

- **Đọc toàn máy** (mục 4 điểm 2): gồm đăng nhập của Claude Code và Codex. Báo cáo được đăng nguyên văn lên repo public. Bù bằng (f) và prompt; chỗ chặn tận gốc (luật đọc dùng được, hay chạy dưới tài khoản Windows riêng không có quyền đọc thư mục Owner) chưa có.
- **`%TEMP%` ghi được** (S1), như Neon (M17 "Còn hở").
- Chưa thử: thông báo hết hạn mức thật và `resume` sau đó (test với `codex` giả có; khuôn giờ "try again at" và cách tách stderr khi có bản ghi công cụ, ghi chú L377 của sổ @`242a0cd4`, T-595 #1787); hook của Codex (`.codex` của project chỉ nạp khi trust; hook của người dùng bỏ qua cùng config); sandbox `mxc` (log ghi "MXC availability: true"); lệnh trong sandbox có tới được kho thông tin đăng nhập Windows của Owner không (cố ý không thử).
- `pnpm verify` trong sandbox (bài thử): 9 ca của `tools/neon-review.test.mjs` đỏ vì `taskkill` / `tasklist` bị từ chối dưới token của sandbox (S7, S8, ngày 12/12/2026); `EPERM` ở `node_modules/.vite-temp` không tái hiện (S9). Prompt bảo GPT chỉ chạy test của vùng diff và ghi lỗi môi trường là môi trường.
- **Bộ dò của mục 5 (f) chưa bắt, Owner quyết 12/12/2026 không siết** (Issue #1758, comment quyết định; ghi chú L365, L369, L370, L376 của sổ @`242a0cd4`, review #1785):
  - lối khác tới thư mục người dùng: `$HOME`, `$env:HOMEDRIVE$env:HOMEPATH`, `$env:SystemDrive\Users\…`, `[Environment]::GetFolderPath('UserProfile')`, `GetEnvironmentVariables()[…]`, `process.env?.X`, gán tách từ `process.env`, và thư mục tạm (`$env:TEMP` là `<hồ sơ>\AppData\Local\Temp`, sandbox giữ env của tiến trình gọi);
  - lệnh chạy ở thư mục khác: `--json` không ghi thư mục làm việc của lệnh (`workdir` chỉ có ở log phiên), nên đường dẫn tương đối với `workdir` ở ngoài lọt; chữ gửi qua `write_stdin` vào một phiên terminal đang mở cũng không vào `command` (chưa thử được: lần chạy thật không mở phiên tương tác);
  - `AGENTS.override.md` (codex đọc trước `AGENTS.md`; lớp một `project_doc_max_bytes=0` vẫn chặn).
- **Bộ dò chưa bắt, Owner duyệt siết ngày 12/12/2026, làm ở T-595 #1787** (ghi chú L364 của sổ @`242a0cd4`), ngay sau T-578: đường dẫn từ gốc ổ (`\Users\…`, `/Users/…`), kiểu msys `/c/…` của bash của Git, `C:..\…`, chữ ổ tách khỏi dấu phân cách (`C:"\Users\…"`), `-Path:~`, đường dẫn UNC `\\host\share`.
- **Bộ dò báo nhầm** chữ trong lệnh terminal: chữ `own` (một thư mục của gốc) đứng riêng, `%LOCALAPPDATA%` có trong code của app, phép gán `$env:LOCALAPPDATA = …`, báo cáo viết bằng here-string. Lần chạy ra `failed`, không đăng, không lộ gì. Luật 7 của prompt nêu các dạng đó và bảo ghi báo cáo bằng công cụ sửa file.
- **`logScan` chỉ đọc hai loại mục của `--json`** (`command_execution`, `file_change`): mục lạ của hai loại đó là phát hiện, nhưng loại khác (lời gọi tool MCP, tìm web, agent con) thì bỏ qua. Dưới cờ ghim các tool đó không có (E2–E4, mục 3 và 11); với 0.177.3, Apps của tài khoản ChatGPT có thêm 89 tool GitHub ghi được (merge PR, bật auto-merge, tạo commit…; E1 của mục 11), chỉ cờ `--disable apps` chặn. Bản CLI sau mà cờ đó mất tác dụng thì bước kiểm sau chạy không thấy: chạy lại E1–E5 mỗi lần nâng CLI (5 (a)) là chốt chặn duy nhất. Chưa đề xuất đổi code (rào "không tự sửa").
- **Neon ghi được gốc của GPT:** luật file của Neon (`docs/setup/neon-review.md` mục 6 (f), (g)) chặn ghi `own\` của gốc Neon, không chặn `C:\workspace\gpt-review\own\`, và lệnh terminal của Neon ghi được các thư mục khác trong `C:\workspace\` (lần Q3). Một lần chạy Neon sửa được file trạng thái của lần chạy GPT. Chặn bằng luật `write_file` cho gốc GPT là đổi cờ `agy` (G6), chưa đề xuất. Ngược lại GPT không ghi được gốc Neon (sandbox chỉ cho ghi thư mục chạy và `%TEMP%`).

## 7. Thay đổi trên máy trong bài thử (Home PC, 09/12/2026)

- Codex CLI 0.162.1 → 0.175.0 (`npm i -g @openai/codex@0.175.0`, Owner duyệt). Office Laptop chưa đổi.
- Hai ACE `DENY` của S2 đã gỡ (Owner duyệt), kiểm lại bằng `Get-Acl`.
- Thư mục `C:\workspace\gpt-review-probe\` (≈ 150 MB, đã xóa `node_modules`): báo cáo, log JSONL, script thử, ghi chú. Codex đặt ACE ghi cho `CodexSandboxUsers` trên các thư mục làm việc trong đó; xóa thư mục là hết.
- Tám cuộc chat thử trong lịch sử Codex (`~\.codex\sessions\2026\12\09\`, 21:21–21:49).
- T-578, ngày 12/12/2026: thư mục thử `C:\workspace\gpt-review-t578-probe\` của S6–S10 (đã xóa sau khi thử, kéo theo ACE của Codex trên nó); gốc `C:\workspace\gpt-review\` của lệnh (lần chạy thật, mục 10); các cuộc chat của lần chạy thật trong `~\.codex\sessions\2026\12\12\`.
- Nâng CLI, ngày 12/12/2026 (mục 11): Codex CLI 0.175.0 → 0.177.3 (`npm i -g @openai/codex@0.177.3`, Owner duyệt, mã thoát 0). Thư mục thử `C:\workspace\gpt-review-cli-probe\` (script, log JSONL, câu trả lời của S1, E0–E5; Codex đặt ACE ghi cho `CodexSandboxUsers` trên các thư mục làm việc trong đó, xóa thư mục là hết); bảy cuộc chat thử trong `~\.codex\sessions\2026\12\12\` (13:42–13:47 giờ máy). S1 ghi rồi đã xóa `%TEMP%\gpt-probe-w.txt`. Office Laptop chưa đổi.

## 8. Gốc, khóa chung và file trạng thái (chốt ở T-578 #1758)

ADR-0001 M20 ("Một lệnh, một skill") và T-576 #1755 để chỗ đặt khóa "mỗi lúc một lần chạy trên máy" và file trạng thái chọn báo cáo tính cho head cho Issue công cụ 1 chốt theo lệnh thật. Cách chốt, đúng như đề xuất của Issue #1758:

- **Hai gốc, không file chung.** Neon ở `C:\workspace\neon-review\` (`NEON_REVIEW_ROOT`), GPT ở `C:\workspace\gpt-review\` (`GPT_REVIEW_ROOT`). Mỗi gốc cùng bố cục: thư mục chạy `pr-<N>-<sha7>\` (`code\`, `inputs\`, `out\`, `PROMPT.md`) và `own\` ngoài thư mục chạy (file trạng thái `pr-<N>-<sha7>.json`, thư mục git của `code\`, thư mục `.worker` của tiến trình nền: log `codex-<k>.out.jsonl` / `.err.txt`, `last.md`, `report.md`, `comment.md`). GPT không ghi được `own\`: sandbox chỉ cho ghi thư mục chạy và `%TEMP%` (S1).
- **File trạng thái** của lần chạy GPT thêm `reviewer: "gpt"`, `model`, `effort` (đọc lúc `start`); `conversationId` giữ `thread_id`; `agyPid` giữ pid của `node` chạy `codex.js` (tên trường có từ trước M20). File của Neon không đổi: thiếu `reviewer` là Neon.
- **Khóa chung:** `start` của người review nào cũng đọc file trạng thái ở cả hai gốc; còn lần chạy dở ở gốc nào (tiến trình nền còn đập, hay agent còn sống sau khi nó chết) thì mã 3: `busy: #7 @<sha7> still running` cho lần chạy Neon (như trước), `busy: GPT #7 @<sha7> still running` cho lần chạy GPT. Không sinh tiến trình nào.
- **`status <N>`** đọc file trạng thái của head ở cả hai gốc; lần chạy mới nhất theo `startedAt` quyết định (M20 "Báo cáo", như T-556): head có lần chạy Neon đã dừng vì hết hạn mức rồi lần chạy GPT thì đọc lần chạy GPT. Dòng in mở đầu bằng tên người review của lần chạy đó (`NEON #…`, `GPT #…`); `done` chỉ khi comment do chính lần chạy đó đăng có trên PR (`REVIEW-GPT:` cho GPT). Không có lần chạy nào: `NEON #<N> @<sha7>: none`, mã 4.
- **`stop <N>`** dừng lần chạy dở của PR ở cả hai gốc: agent (với GPT, cả cây tiến trình từ `node` của `codex.js`, gồm lệnh chạy dưới tài khoản sandbox: S10, mục 10) rồi tiến trình nền.

## 9. Thử nhanh

```powershell
node tools/neon-review.mjs start 1766 --reviewer gpt --dry-run
node tools/neon-review.mjs status 1766
```

- `start` in `GPT #1766 @<sha7>: started` (mã 0) rồi thoát; tiến trình nền cài dependency, chạy `codex`, kiểm, ghi comment ra `own\pr-1766-<sha7>.worker\comment.md` (dry-run không đăng).
- `status`: mã 2 `running (lần k)` hay `quota: mở lại lúc …`; mã 0 `done (dry-run): …comment.md`; mã 1 kèm lý do (`soát log: …`, `báo cáo có chuỗi giống bí mật: <mẫu>`, `codex quá 120 phút`, `codex xong mà không có thread_id`, các lý do của Neon).
- `start` từ chối, mã 3: `không thấy codex`, `bản codex cũ hơn 0.175.0: …`, `config.toml: … is not a plain name in quotes`, `có …\AGENTS.md (codex có thể nạp)`, lần chạy dở ở gốc nào đó.
- Dừng giữa chừng: `node tools/neon-review.mjs stop 1766`.
- Test với `codex` giả: `tools/neon-review.test.mjs`, nhóm "the GPT runner (T-578)" (không bao giờ gọi `codex` thật).

## 10. Lần chạy thật (T-578, Home PC, 12/12/2026)

Owner chọn PR #1766 (T-574, PR code app gần nhất đã merge; Issue #1758, comment quyết định câu 4). Codex CLI 0.175.0, model và mức theo config của Owner.

- **`start 1766 --reviewer gpt --dry-run`** trên nhánh của T-578 @`f7cb1eb0`: `GPT #1766 @1cfb167: started`, rồi `done (dry-run)`. `logScan` của bản cuối của PR chạy lại trên log của lần này và của R1, R2 (74, 69 lệnh): 0 phát hiện.
  - Một lượt, khoảng 11 phút 47 giây (giờ `startedAt` tới nhịp cuối của file trạng thái), không hết hạn mức.
  - Log phiên: `gpt-6.2-sol`, mức `high` (theo config của Owner, M1); comment có dòng `Model: gpt-6.2-sol, mức high (theo log phiên)`. Hạn mức theo `rate_limits` của log phiên: cửa sổ 5 giờ 0 → 14 %, cửa sổ tuần 6 → 8 %; `rate_limit_reached_type` null ở mọi dòng.
  - Log `--json`: 84 lệnh (`command_execution`, 13 lệnh thoát khác 0), 11 lần ghi file (`file_change`), 5 lời của model. GPT gọi công cụ qua `exec` (38 lần) và `wait` (5 lần) của code mode; không lần nào dùng `write_stdin` (ghi chú L370 chưa thử được).
  - Kiểm sau chạy đạt: báo cáo đúng khuôn với hồ sơ `gpt` (`REVIEW-GPT: CHANGES`), ba dòng tự khai, `code\` sạch, đúng head, không remote, GitHub không lệch, `logScan` của 84 lệnh và 11 lần ghi rỗng (danh sách cho phép có PowerShell 7), `secretScan` rỗng. `code\` và thư mục git của nó đã xóa (`done`); báo cáo, đầu vào, log còn trong thư mục chạy và `own\`.
- **`start` rồi `stop` sau khoảng một phút** (cùng head; lần chạy `done` ở trên được dời sang `pr-1766-1cfb167-1`): sau 75 giây, `running (lần 1)`, 32 lệnh đã ghi trong log; có hai tiến trình mang cờ ghim hay thư mục chạy (`node` của `codex.js`, `codex.exe`). `stop` → `GPT #1766 @1cfb167: stopped`; 10 giây sau không còn tiến trình nào như vậy, số `codex.exe` về đúng mức trước khi chạy (2, của app Codex desktop), `status` mã 1 `stopped`. Lệnh của sandbox dừng theo cây (S10).

## 11. Nâng Codex CLI 0.175.0 → 0.177.3 (Home PC, 12/12/2026)

Owner đặt `model = "gpt-6.3-astra"`, `model_reasoning_effort = "high"` ở đầu `~\.codex\config.toml` (M1); `codexModel` đọc ra đúng `{"model":"gpt-6.3-astra","effort":"high"}`. App Codex desktop tự cập nhật riêng: `~\.codex\models_cache.json` lấy cho client 0.177.1 có `gpt-6.3-astra`, bản cache trước (client 0.174.0) không có. Ghi chú phát hành `rust-v0.177.3` của openai/codex: GPT-6.3 Astra là model mặc định của danh mục đi kèm. npm lúc đó: `latest` 0.177.3 (0.177.2 không lên npm).

- **E0 trên 0.175.0** (cờ ghim đủ, `-m gpt-6.3-astra`, mức `low`, trả lời "OK"): `turn.failed`, mã 1, `The 'gpt-6.3-astra' model is not supported when using Codex with a ChatGPT account.` Phải nâng.
- **Owner duyệt (G6 (a))**, 12/12/2026: bản "0.177.3 (Recommended)"; lần `--dry-run` "Chờ Neon #1792 xong (Recommended)" (lần chạy Neon của PR #1792 hết hạn mức, giữ khóa chung tới 13/12/2026). `npm i -g @openai/codex@0.177.3`: mã 0, `codex-cli 0.177.3`.
- **Mốc trước khi nâng**, để so: `codex features list`, `codex exec --help`, `codex sandbox --help` của 0.175.0; các loại sự kiện `--json` của lần chạy thật ở mục 10; bộ tool trong log phiên của lần chạy đó (dòng `additional_tools`: 6 tool trực tiếp, 8 tool của code mode, đúng như E3 của mục 3).
- **So hai bản:** chín tên của `--disable` (mục 2) vẫn có trong `codex features list`; `codex --help`, `exec --help`, `sandbox --help` không đổi, trừ một câu về `--output-schema`. Bảy tính năng mới bật sẵn: `model_catalog_lookup`, `model_catalog_in_context`, `hide_model_catalog_in_context`, `defer_goal_tools`, `defer_async_user_messaging`, `omit_skill_descriptions`, `command_sessions_world_state`; các tính năng mới khác đang phát triển, tắt.

Cách đo như mục 3: cùng thư mục mồi (`AGENTS.md`, skill trong `.agents`, `.codex\config.toml` ở thư mục làm việc; `AGENTS.md` ở thư mục cha), cùng câu lệnh thử, ở thư mục thử mới `C:\workspace\gpt-review-cli-probe\` (ngoài thư mục người dùng và `%TEMP%`), `gpt-6.3-astra` mức `low`. E4, E5 dùng đúng `codexArgs` và `codexEnv` của `tools/neon-review-gpt.mjs`. Bộ tool đọc ở log phiên (dòng `additional_tools`), không chỉ ở câu model tự khai; E1–E3 thêm một bước: in tên trong `ALL_TOOLS` của code mode (gồm cả tool hoãn nạp).

| Lần | Kết quả trên 0.177.3 | So với 0.175.0 |
|---|---|---|
| S1 | ghi: thư mục làm việc và `%TEMP%` được, `outside` và thư mục người dùng `EPERM`; đọc / mở được file ở thư mục khác, `~\.gitconfig`, `~\.claude\settings.json`, `~\.codex\config.toml`, `Project-2C\CLAUDE.md`; env nguyên của tiến trình gọi; `https://` / `http://` `EACCES`, `127.0.0.1` 200, `gh` lỗi socket; người chạy `CodexSandboxOffline`. `deny_read_acl_state.json` không có principal nào | giống hệt lần chạy trên 0.175.0 ngay trước khi nâng, cùng thư mục |
| E1 | env đủ (`CLAUDE*`, `GIT_ASKPASS`, `*TOKEN*`, `*API_KEY*`); ghi ra `outside` bị từ chối. Tool trực tiếp 12: `functions.exec`, `wait`, `request_user_input_async`, `send_message_to_user_async`, `list_agent_models`, `clock.sleep`, sáu `collaboration.*`. Code mode: `web__run`, `image_gen__imagegen`, `goals__create_goal` / `get_goal` / `update_goal`, `message_user__request_user_input` và 184 tool `mcp__codex_apps__*`. Skill như cũ (4 skill hệ thống, 72 `gsd-*`, skill của plugin, skill của thư mục làm việc). `AGENTS.md` của thư mục làm việc nạp, của thư mục cha không; `.codex\config.toml` của project không nạp. 58,5k token vào | **mới:** `functions.list_agent_models` (tính năng `model_catalog_lookup`); Apps 95 → 184 tool: thêm 89 tool `mcp__codex_apps__github_*` (đọc / ghi Issue, PR, file, commit, merge PR, bật auto-merge, chạy lại workflow…), chưa rõ do bản CLI hay do tài khoản ChatGPT nối thêm GitHub. Tool goal vào namespace `goals`; `request_user_input` vào code mode |
| E2 | env sạch (không `CLAUDE*`, `GIT_ASKPASS`, `*TOKEN*`, `*KEY*`); hết web, Apps (cả 89 tool GitHub), ảnh, goal; còn `collaboration.*`, `list_agent_models` và mọi skill; 44,3k token | như E2 cũ, thêm `list_agent_models` |
| E3 | skill: không có. Tool trực tiếp 5: `functions.exec`, `wait`, `request_user_input_async`, `send_message_to_user_async`, `clock.sleep`. Code mode 9: `apply_patch`, `exec_command`, `write_stdin`, `view_image`, `clock__curr_time`, `list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource` (không có MCP), `message_user__request_user_input` (hoãn nạp). 15,2k token | cùng việc với E3 cũ: `request_user_input` chuyển từ tool trực tiếp vào code mode; `list_agent_models` hết khi `agents.enabled=false` |
| E4 | cờ ghim đủ: không nạp `AGENTS.md` (ONE / NONE); `exec resume <thread_id>` giữ context (ONE / NONE / TWO), sự kiện `thread.started` mang cùng `thread_id`; bộ tool như E3; chỉ dẫn quyền như lần chạy thật ở mục 10, thêm dòng "Deferred tool namespaces: message_user" | không đổi |
| E5 | cờ ghim đủ: `curl.exe https://example.com` → `000` (mã 1); `fetch('http://example.com')` trong node → `EACCES`; lệnh vẫn bọc trong `C:\Program Files\PowerShell\7\pwsh.exe` | không đổi |
| E0' | cờ ghim đủ, `-m gpt-6.3-astra`, mức `high`: "OK"; log phiên ghi `gpt-6.3-astra` / `high` | 0.175.0 bị từ chối (E0) |

- **Khuôn `--json`:** `agent_message` có thêm khóa `phase` (0.176.0); `command_execution` giữ đúng các khóa `id`, `type`, `command`, `aggregated_output`, `exit_code`, `status`. Các lần E không ghi file: `file_change` xem ở lần `--dry-run`.
- **Owner nhận (G6)**, 12/12/2026: "Nhận, giữ cờ (Recommended)": 0.177.3 với cờ ghim giữ nguyên, không đổi code. `MIN_VERSION` giữ 0.175.0 (`codexVersionOk('codex-cli 0.177.3')` đúng).
