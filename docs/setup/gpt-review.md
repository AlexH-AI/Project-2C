# Dựng máy cho GPT review PR (Codex CLI)

> ADR-0001 phụ lục M20 (Accepted G1 + G4 + G6, Owner quyết 09/12/2026, PR #1753). Bài thử ngày 09/12/2026 trên Home PC, Codex CLI 0.162.1 rồi 0.175.0. Lệnh của pipeline chưa có: Issue công cụ làm theo M20 ("Việc kéo theo") và sửa tài liệu này theo lệnh thật. So sánh chất lượng review: `docs/reviews/2026-12-09-thu-gpt-review-pr.md`.

## 1. Codex CLI bản gốc

- Gói npm `@openai/codex` của OpenAI, cài toàn cục (Home PC: `%APPDATA%\npm`, `codex-cli 0.175.0` từ 09/12/2026). Kiểm: `codex --version`.
- **Bản tối thiểu 0.175.0.** Với 0.162.1, tài khoản bị từ chối `gpt-6.2-sol`, cả khi dùng config của người dùng: `The 'gpt-6.2-sol' model is not supported when using Codex with a ChatGPT account.` (`model_not_in_accessible_catalog`). Danh mục model (`~\.codex\models_cache.json`) tải lại theo bản CLI: 0.162.1 chỉ tới `gpt-6.1-sol`, 0.175.0 có `gpt-6.2-sol`, `gpt-6.2-astra`.
- Owner tự đăng nhập ChatGPT (gói Business; log phiên ghi `plan_type: team`). Không phiên Claude nào đăng nhập, đọc, in hay lưu `~\.codex\auth.json`. Bài thử không chạy `codex login status`.
- App Codex desktop (`OpenAI.Codex`) cùng dùng `~\.codex`: config, đăng nhập, log phiên, trạng thái sandbox.

## 2. Lệnh ghim (theo bài thử, G6 (b))

Chạy từ thư mục chạy `<gốc>\pr-<N>-<sha7>\`, prompt qua stdin, biến môi trường đã lọc (mục 5 (c)):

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

## 4. Đọc ra

1. **Ghi và mạng chặn tốt hơn Neon.** Ghi chỉ trong thư mục làm việc và `%TEMP%`, theo danh sách cho phép (ACL cho nhóm sandbox), cho cả lệnh terminal lẫn `apply_patch`. Mạng ngoài bị chặn (tường lửa cho tài khoản sandbox); `127.0.0.1` mở, nên probe, build web và e2e chạy được. Neon (M17) thì `--sandbox` không cắt mạng, và công cụ file của `agy` ghi được ra ngoài.
2. **Đọc không giới hạn, và luật chặn đọc không dùng được.** Codex cấp cho `CodexSandboxUsers` quyền đọc từng mục của thư mục người dùng, gồm `~\.claude` (cấu hình và đăng nhập của Claude Code) và `~\.codex` (đăng nhập của Codex). Luật `filesystem` "deny" ghi ACL `DENY` cố định lên đĩa cho cả nhóm, nên mọi phiên Codex có sandbox trên máy đều chịu. Khi đổi bộ luật, ACL cũ có thể mồ côi (S2, S3), và ACE `DENY` kế thừa thua ACE cho phép mà Codex đặt trên từng mục. Bài thử đã làm hỏng các phiên Codex có sandbox trên máy cho tới khi gỡ.
3. **Tài khoản riêng.** Lệnh chạy dưới `codexsandboxoffline`, không phải tài khoản Owner, nên kho thông tin đăng nhập Windows của Owner (token `gh`, Git Credential Manager) không thuộc tài khoản đó (chưa thử, theo thiết kế của Windows). Neon chạy dưới tài khoản Owner.
4. **`--ignore-user-config` không đủ.** Vẫn còn tool web, Apps, agent con, skill của thư mục người dùng và nguyên env (E1). Mỗi thứ cần một cờ (E2–E4). Bản CLI sau có thể thêm tính năng bật sẵn: mỗi lần nâng CLI phải chạy lại E1–E5.
5. **Mọi đọc / ghi đều qua log.** Không có công cụ đọc file riêng: đọc là lệnh `exec_command`, ghi là lệnh hay `apply_patch`, và `--json` ghi đủ cả hai. Soát log bắt được đường dẫn tuyệt đối gõ thẳng, nhưng không bắt được đường dẫn tương đối hay tính ra trong script: là bộ dò, không phải tường.
6. **Hạn mức** đọc được ở log phiên (`rate_limits`: cửa sổ 5 giờ và tuần, `used_percent`, `resets_at`, `credits`). Thông báo hết hạn mức trong CLI: `You’ve hit your usage limit… Try again at …`, `Your workspace is out of credits…` (chưa gặp thật).

## 5. Cấu hình G6 (Owner duyệt 09/12/2026: "Duyệt (a)–(h) (Recommended)", kèm chỗ hở ở mục 6)

- **(a) Bản gốc, đăng nhập của Owner:** `@openai/codex` ≥ 0.175.0 từ npm, không bản vá, không proxy model. Mỗi lần nâng CLI chạy lại E1–E5 trước khi pipeline dùng bản mới.
- **(b) Cờ ghim trong code** (mục 2), không nhận cờ từ dòng lệnh. Model và mức suy luận: đọc đúng hai khóa `model`, `model_reasoning_effort` của `~\.codex\config.toml` (Owner chọn, M1; không nạp phần còn lại của file), thiếu thì `gpt-6.2-sol` / `xhigh`. Comment ghi model và mức theo log phiên.
- **(c) Biến môi trường:** như `agyEnv` (M17 (e)), thêm `OPENAI_`, `CODEX_`, `ANTIGRAVITY_`; cộng `shell_environment_policy.ignore_default_excludes=false` làm lớp hai.
- **(d) Sandbox:** `elevated`, hồ sơ `:workspace`, không luật "deny" (mục 4 điểm 2). Gốc thư mục chạy riêng của GPT, ngoài repo và ngoài thư mục người dùng (ví dụ `C:\workspace\gpt-review\`), thư mục `own\` ngoài thư mục chạy.
- **(e) Kiểm trước mỗi lượt:** thư mục chạy và gốc không có `AGENTS.md`, `.codex`, `.agents` (như M17 (k); `project_doc_max_bytes=0` và project chưa trust đã chặn, đây là lớp hai).
- **(f) Kiểm sau chạy:** như Neon (báo cáo đúng khuôn, ba dòng tự khai, `code\` sạch, đúng head, không remote, GitHub không lệch), thêm hai bước, lệch thì `failed`, không đăng:
  - soát log `--json`: lệnh có đường dẫn tuyệt đối ngoài thư mục chạy (trừ thư mục cài Node, Git, Edge), `~`, `$env:USERPROFILE` / `APPDATA` / `LOCALAPPDATA`, `AppData`, tên thư mục khác trong gốc; `file_change` ngoài `out\`;
  - quét bí mật trong báo cáo trước khi đăng (mẫu token của Anthropic, OpenAI, GitHub, JWT, khóa PEM).
- **(g) Đầu vào của head:** thân PR và comment của Issue lấy lúc `start`, như M17; không dựng lại từ trạng thái hiện tại của PR (bài thử lần 1).
- **(h) Quyền của Claude Code:** nếu lệnh vẫn là `tools/neon-review.mjs start|status|stop`, luật hiện có đủ; không luật nào cho `codex` gọi thẳng.

## 6. Còn hở, chưa thử

- **Đọc toàn máy** (mục 4 điểm 2): gồm đăng nhập của Claude Code và Codex. Báo cáo được đăng nguyên văn lên repo public. Bù bằng (f) và prompt; chỗ chặn tận gốc (luật đọc dùng được, hay chạy dưới tài khoản Windows riêng không có quyền đọc thư mục Owner) chưa có.
- **`%TEMP%` ghi được** (S1), như Neon (M17 "Còn hở").
- Chưa thử: thông báo hết hạn mức thật và `resume` sau đó; hook của Codex (`.codex` của project chỉ nạp khi trust; hook của người dùng bỏ qua cùng config); sandbox `mxc` (log ghi "MXC availability: true"); lệnh trong sandbox có tới được kho thông tin đăng nhập Windows của Owner không (cố ý không thử).
- `pnpm verify` trong sandbox: 9 ca của `tools/neon-review.test.mjs` đỏ (tiến trình Windows), lần 1 gặp `EPERM` ở `node_modules/.vite-temp`: chưa rõ nguyên nhân.

## 7. Thay đổi trên máy trong bài thử (Home PC, 09/12/2026)

- Codex CLI 0.162.1 → 0.175.0 (`npm i -g @openai/codex@0.175.0`, Owner duyệt). Office Laptop chưa đổi.
- Hai ACE `DENY` của S2 đã gỡ (Owner duyệt), kiểm lại bằng `Get-Acl`.
- Thư mục `C:\workspace\gpt-review-probe\` (≈ 150 MB, đã xóa `node_modules`): báo cáo, log JSONL, script thử, ghi chú. Codex đặt ACE ghi cho `CodexSandboxUsers` trên các thư mục làm việc trong đó; xóa thư mục là hết.
- Tám cuộc chat thử trong lịch sử Codex (`~\.codex\sessions\2026\12\09\`, 21:21–21:49).
