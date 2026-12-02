# Dựng máy cho Neon review PR (`tools/neon-review.mjs`)

> ADR-0001 phụ lục M17; Issue #1648 (T-550, DS-29a). Neon (Gemini 4 Neon qua Antigravity CLI `agy`) review song song mỗi PR code của `auto-issues`; pipeline chỉ chạy ở máy đã dựng theo tài liệu này (Home PC). Cách nối vào pipeline: Issue #1649 (T-551, DS-29b).

## 1. `agy` bản gốc

- Cài Antigravity CLI bản gốc của Google. Home PC: `agy` 1.5.20 ở `%LOCALAPPDATA%\agy\bin\agy.exe`, tự cập nhật. Không cài công cụ vá `agy` (như `free-antigravity-cli`, gói vá `agy.exe` để đi qua proxy): điều khoản chỉ cho chạy bản gốc (M17).
- Owner tự đăng nhập (gói Google AI Pro). Không phiên Claude nào đăng nhập, đọc, in hay lưu token của `agy` hay `gh`, và không mở thư mục dữ liệu của `agy`.
- Model và mức suy luận: mặc định của `agy` trên máy (Owner chọn, ADR-0001 M1). Lệnh không nhận cờ `agy` từ dòng lệnh: mọi cờ ghim ở `agyArgs` của `tools/neon-review-core.mjs` (`--sandbox --dangerously-skip-permissions --project neon-review --print-timeout 120m --output-format json`).
- Kiểm: `agy --version`.

## 2. Project `neon-review` và luật deny

- Project Antigravity tên `neon-review` (Home PC: id `47e5fbd2-7024-42bc-94ec-0611695695b0`), luật ở phạm vi Project, sửa bằng `/permissions` của `agy`. Ba luật deny hiện có (dạng `regex:`): `gh pr|issue comment|review|merge|close|reopen|edit|create`, `gh api`, `git push`.
- Lệnh luôn chạy với `--project neon-review`, nên luật của project áp ở mọi lần chạy. Ba luật deny Owner duyệt ở G6 (mục 6 (a)) không cần thêm vào project: chúng ghim trong code, truyền bằng `--settings` mỗi lần chạy, cộng với luật của project.

## 3. Luật quyền của Claude Code

Ở `.claude/settings.local.json` của máy, do Owner thêm (Claude không tự nới quyền của mình), theo G6 (mục 6 (b)):

```text
PowerShell(node tools/neon-review.mjs start *)
PowerShell(node tools/neon-review.mjs status *)
PowerShell(node tools/neon-review.mjs stop *)
Bash(node tools/neon-review.mjs start *)
Bash(node tools/neon-review.mjs status *)
Bash(node tools/neon-review.mjs stop *)
```

Không thêm luật cho `worker` (lệnh nội bộ). Luật `PowerShell(agy -p * --sandbox *)` của bài thử gỡ sau lần chạy thật `--dry-run`.

## 4. Thư mục gốc và một lần chạy

- Gốc: `C:\workspace\neon-review\` (biến môi trường `NEON_REVIEW_ROOT` để đổi; test dùng thư mục tạm). Lệnh từ chối khi gốc nằm trong một worktree của repo.
- Một lần chạy cho head `H` của PR `N`:
  - `pr-<N>-<sha7>\code\`: repo tới đúng `H` (fetch từ checkout chính, không remote), `pnpm install --frozen-lockfile` do tiến trình nền chạy trước `agy`;
  - `pr-<N>-<sha7>\inputs\`: `meta.md`, `issue.md`, `issue-comments.md` (chỉ comment của OWNER / MEMBER / COLLABORATOR), `pr-body.md`, `diff.patch`, `diff-stat.txt`;
  - `pr-<N>-<sha7>\PROMPT.md` từ khuôn `tools/neon-review-prompt.txt`; `pr-<N>-<sha7>\out\`: báo cáo `report.md`, probe, log `agy-<k>.out.txt` / `.err.txt`, thân comment `comment.md`;
  - file trạng thái `pr-<N>-<sha7>.json` **bên cạnh** thư mục, không ở trong: `--sandbox` chỉ chặn ghi ra ngoài thư mục chạy, nên mọi thứ dùng để phán xét hay dừng lần chạy (head, mốc GitHub lúc `start`, pid, id cuộc chat) nằm ngoài tầm ghi của Neon.
- Lần chạy cũ của cùng head (lỗi, đã dừng, dry-run) được dời sang `pr-<N>-<sha7>-<k>` khi `start` lại. Mỗi lần chạy có `node_modules` riêng: dọn tay các thư mục cũ khi cần chỗ.
- Mỗi lúc một lần chạy trên máy (hạn mức): `start` ra mã 3 khi còn lần chạy dở; `stop <N>` dừng tiến trình nền và cây tiến trình `agy` của PR đó.

## 5. Thử nhanh

```powershell
node tools/neon-review.mjs start 1645 --dry-run
node tools/neon-review.mjs status 1645
```

- `start` in `NEON #1645 @<sha7>: started` (mã 0) rồi thoát; tiến trình nền chạy tiếp.
- `status`: mã 2 `running (lần k)` hay `quota: mở lại lúc …` khi đang chạy; mã 0 `done (dry-run): …\out\comment.md` khi xong; mã 1 kèm lý do khi lỗi. Bản dry-run không đăng gì lên PR.
- Dừng giữa chừng: `node tools/neon-review.mjs stop 1645`.

## 6. Đề xuất G6 (Owner duyệt 02/12/2026)

Owner quyết ngày 02/12/2026 siết cấu hình chạy Neon là G6 (ADR-0001 M17, mục "Siết cấu hình…"), rồi duyệt đề xuất dưới đây cùng ngày: "Duyệt như đề xuất" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7350944421). Claude thử trên Home PC ngày 02/12/2026, `agy` 1.5.20, mọi lần đều `--sandbox --dangerously-skip-permissions --project neon-review`, chạy từ một thư mục tạm; luật thêm chỉ truyền qua `--settings` (chỉ cho lần chạy đó, không lưu). Lệnh thử chỉ in help, phiên bản hay mã HTTP; không lệnh nào in token.

### Kết quả thử

| Lần | Luật thêm | Bước | Kết quả |
|---|---|---|---|
| A | không | `gh issue delete --help`, `gh auth --help`, `gh release --help` | chạy: không luật nào của project khớp |
| B | không | `gh pr view 1645 --repo … --json number` | chạy, nhưng `gh` không đọc được `AppData\Roaming\GitHub CLI\config.yml` ("Access is denied") |
| B | không | `curl.exe https://example.com`; `git ls-remote https://github.com/…` | `000`; `SEC_E_UNTRUSTED_ROOT` |
| C | `command(gh)`, `command(regex:gh( .*)?)`, `read_url(*)` | `gh pr view …`, `gh --version` | **chặn** ("Matches user-configured deny rule") |
| C | như trên | `cmd /c gh --version`; `echo x; gh --version` | **lọt luật**: chạy, `gh` chỉ hỏng vì không đọc được cấu hình |
| C | như trên | `git push --help` (luật của project, không có trong `--settings`) | chặn: luật của `--settings` cộng với luật của project |
| C | như trên | `curl.exe http://example.com`; `node` mở và đọc `http://127.0.0.1:8765` | `000`; `EACCES 127.0.0.1` |
| D | không | loopback 127.0.0.1; `curl.exe http://example.com`; `search_web` | chạy; `200`; 8 kết quả |
| E | `read_url(example.com)` | loopback; `http://example.com`; `http://neverssl.com`; `search_web` | chạy; `200`; `200`; 8 kết quả |
| E | `command(gh)`, `command(regex:gh( .*)?)`, `read_url(*)` | `search_web` | chạy, 5 kết quả |
| F | không | `curl.exe -k https://example.com`; `curl.exe https://example.com` | `200`; `SEC_E_UNTRUSTED_ROOT` |
| G | bộ luật (a) dưới đây, JSON trong dòng lệnh, sinh từ `spawn` của node như `agyArgs` | `gh --version`; `git -C . credential` | **chặn** cả hai |
| G | như trên | `git -C . status --short` | chạy (luật không chặn nhầm `git` khác) |
| G | như trên | `$env:GH_CONFIG_DIR = '<thư mục rỗng>'; gh pr view 1645 …` | lọt luật (lệnh ghép), `gh` chạy nhưng không có token: chỉ báo cần `GH_TOKEN` |

Đọc ra:

1. Luật `command(…)` so với nguyên dòng lệnh: dạng trực tiếp bị chặn, dạng bọc (`cmd /c …`) hay ghép (`echo x; …`) lọt. Luật deny là chốt chặn cho lệnh thẳng, không phải tường.
2. Chặn `gh` thật sự, ở các dạng đã thử: trong `--sandbox`, `gh` không khởi động được vì sandbox chặn đọc `AppData\Roaming` (changelog của `agy`: mặc định từ các bản gần đây, vì chương trình khác giữ cấu hình và token ở đó); trỏ `GH_CONFIG_DIR` sang thư mục khác thì `gh` chạy nhưng không có token (lần G). Máy không có biến môi trường `GH_TOKEN` / `GITHUB_TOKEN` (chỉ kiểm có / không). Chưa thử mọi dạng (xem "Còn hở").
3. Sandbox không cắt mạng: HTTP thường đi được, HTTPS qua proxy chặn chứng chỉ (lỗi chứng chỉ, nhưng `curl -k` qua được). Câu "`--sandbox` … **không chặn mạng** (đã thử)" của M17 đúng về kết luận. Bài thử 01/12 ghi `HTTP/1.1 200 OK` mà lệnh thoát mã 1; Claude đoán đó là dòng của proxy, chưa kiểm lại.
4. `read_url(*)` cắt mọi mạng của lệnh trong sandbox, **kể cả 127.0.0.1**: Neon không còn dựng được web build để probe / e2e, phần đem lại phần lớn phát hiện CONFIRMED của bài thử. `read_url(<miền>)` không ảnh hưởng lệnh trong sandbox; `read_url(*)` không chặn `search_web`.
5. `--settings` nhận luật deny, cả đường dẫn file (lần C, E) lẫn JSON trong dòng lệnh (lần G), và cộng với luật của project.

### Đề xuất

- **(a) Luật deny** (thêm, giữ ba luật hiện có của project):
  - `command(gh)` và `command(regex:gh( .*)?)`: mọi lệnh `gh` gõ thẳng, kể cả `gh auth`;
  - `command(regex:git( .*)? (push|credential)( .*)?)`: `git push` và `git credential` (Git Credential Manager giữ token GitHub) ở mọi dạng `git -C … <verb>` (đã thử ở lần G);
  - không thêm `read_url(*)` (lý do ở điểm 4). Mạng và `search_web` chỉ cấm bằng prompt và kiểm bằng dòng tự khai, như bài thử.
- **(b) Luật quyền Claude Code** (`.claude/settings.local.json` của máy, Owner thêm): `PowerShell(node tools/neon-review.mjs start *)`, `PowerShell(node tools/neon-review.mjs status *)`, `PowerShell(node tools/neon-review.mjs stop *)` và ba luật `Bash(…)` cùng dạng (phiên điều phối chạy lệnh bằng Bash từ `C:\workspace\Project-2C-auto`). Không cho `worker` (lệnh nội bộ, tự từ chối khi `start` chưa đăng ký lần chạy). Sau lần chạy thật `--dry-run`: gỡ `PowerShell(agy -p * --sandbox *)`: không gì trong pipeline gọi `agy` trực tiếp nữa, và luật đó không đòi `--project neon-review`.
- **(c) `--settings`**: đã thử, dùng được. Ghim luật deny của (a) vào lệnh `agy` bằng `--settings '<JSON>'` trong `agyArgs` (đã làm: `DENY` của `tools/neon-review-core.mjs`) (đi cùng code, qua review của PR, áp ở mọi máy), giữ luật của project làm lớp thứ hai. Không dùng file riêng: danh sách file Issue cho sửa không có, và JSON trong code ghim cùng các cờ khác.
- **(d) Comment đầu vào**: đã làm trong code: `issue-comments.md` chỉ có comment của OWNER / MEMBER / COLLABORATOR (`inputFiles`, có test).

### Còn hở sau đề xuất

- Lệnh bọc / ghép lọt luật `command(…)` (điểm 1); HTTP và HTTPS `-k` đi được (điểm 3); `search_web` không chặn được bằng luật: Neon có thể tìm comment REVIEW của PR trên web (mất độc lập). Chỉ có prompt và dòng tự khai.
- `git credential fill` trong sandbox có trả token của Git Credential Manager không: **cố ý không thử** (lệnh in token). Luật (a) chỉ chặn dạng gõ thẳng.
- Kiểm sau chạy số 4 so comment / review / nhãn / thân của PR và Issue với mốc lúc `start`, nhưng không phân biệt được comment Neon giả đúng dòng đầu của pipeline (`REVIEW:` có câu `Phiên review: … (auto-issues)`, `XIN XEM LẠI:`, `Quyết định Owner (`) với comment thật. Vì vậy (a) vẫn đáng có dù không phải tường.
- Cách chặn tận gốc (chưa đề xuất, nặng): chạy `agy` dưới một tài khoản Windows riêng không có đăng nhập GitHub.
