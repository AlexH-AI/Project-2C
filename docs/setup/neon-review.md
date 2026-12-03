# Dựng máy cho Neon review PR (`tools/neon-review.mjs`)

> ADR-0001 phụ lục M17; Issue #1648 (T-550, DS-29a). Neon (Gemini 4 Neon qua Antigravity CLI `agy`) review song song mỗi PR code của `auto-issues`; pipeline chỉ chạy ở máy đã dựng theo tài liệu này (Home PC). Cách nối vào pipeline: Issue #1649 (T-551, DS-29b).

## 1. `agy` bản gốc

- Cài Antigravity CLI bản gốc của Google. Home PC: `agy` 1.5.20 ở `%LOCALAPPDATA%\agy\bin\agy.exe`, tự cập nhật. Không cài công cụ vá `agy` (như `free-antigravity-cli`, gói vá `agy.exe` để đi qua proxy): điều khoản chỉ cho chạy bản gốc (M17).
- Owner tự đăng nhập (gói Google AI Pro). Không phiên Claude nào đăng nhập, đọc, in hay lưu token của `agy` hay `gh`, và không mở thư mục dữ liệu của `agy`.
- Model và mức suy luận: mặc định của `agy` trên máy (Owner chọn, ADR-0001 M1). Lệnh không nhận cờ `agy` từ dòng lệnh: mọi cờ ghim ở `agyArgs` của `tools/neon-review-core.mjs` (`--sandbox --dangerously-skip-permissions --project neon-review --settings '<luật deny>' --print-timeout 120m --output-format json`; luật deny gồm luật lệnh của (a) và luật file của lần chạy, (f) và (g)). Biến môi trường của mọi lệnh `agy` qua `agyEnv` (mục 6 (e)).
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

- Gốc: `C:\workspace\neon-review\` (biến môi trường `NEON_REVIEW_ROOT` để đổi; test dùng thư mục tạm). Lệnh từ chối khi gốc nằm trong một worktree của repo, hay trong thư mục người dùng (`agy` bị chặn ghi ở đó, mục 6 (g)): gốc mặc định ngoài Windows (`~/neon-review`) vì vậy luôn bị từ chối, đặt `NEON_REVIEW_ROOT` ra ngoài thư mục người dùng.
- Một lần chạy cho head `H` của PR `N`:
  - `pr-<N>-<sha7>\code\`: repo tới đúng `H` (fetch từ checkout chính, không remote), `pnpm install --frozen-lockfile` do tiến trình nền chạy trước `agy`, chép file từ kho của pnpm (`--config.package-import-method=copy`, khoảng 20 giây, 340 MB) thay vì hard link: file nào của `code\node_modules` Neon ghi, kể cả patch tạm khi thử "phá code", không phải file trong kho của pnpm và trong mọi `node_modules` cài từ kho đó (review PR #1651);
  - `pr-<N>-<sha7>\inputs\`: `meta.md`, `issue.md`, `issue-comments.md` (chỉ comment của OWNER / MEMBER / COLLABORATOR), `pr-body.md`, `diff.patch`, `diff-stat.txt`;
  - `pr-<N>-<sha7>\PROMPT.md` từ khuôn `tools/neon-review-prompt.txt`; `pr-<N>-<sha7>\out\`: báo cáo `report.md`, probe và log của Neon;
  - trong `<gốc>\own\`, ngoài thư mục chạy: lệnh terminal của Neon chỉ ghi được trong thư mục chạy và `%TEMP%` (`--sandbox`, lần N1), công cụ file dựng sẵn của `agy` bị luật `write_file` chặn ghi `own\` (mục 6 (f)): file trạng thái `own\pr-<N>-<sha7>.json` (head, mốc GitHub lúc `start`, pid, id cuộc chat, luật file của lần chạy); thư mục git của `code\`, `own\pr-<N>-<sha7>.git\` (`code\.git` chỉ là file trỏ tới nó; mọi lệnh git trên `code\` truyền `--git-dir` / `--work-tree`, tắt `core.fsmonitor` và hook trên dòng lệnh, không đọc config git của người dùng hay của máy (`GIT_CONFIG_GLOBAL` trỏ tới file không có, `GIT_CONFIG_NOSYSTEM=1`), vì công cụ file của `agy` ghi được `~\.gitconfig`; review PR #1651); thư mục của tiến trình nền `own\pr-<N>-<sha7>.worker\`: log `agy-<k>.out.txt` / `.err.txt`, thân comment `comment.md`, bản báo cáo đã đăng `report.md` (comment bị cắt trỏ tới bản này: lần chạy Neon sau không ghi được `own\`).
- Lần chạy cũ của cùng head (lỗi, đã dừng, dry-run) được dời sang `pr-<N>-<sha7>-<k>` (cùng các file trong `own\`) khi `start` lại; `code\.git` và các đường dẫn trong file trạng thái của nó đổi theo tên mới, nên git vẫn đọc được `code\` của lần chạy đã dời (review PR #1651).
- `code\node_modules` (chép, khoảng 340 MB) bị xóa khi lần chạy kết thúc, dù kết thúc thế nào: tiến trình nền xóa khi tự kết thúc, `stop` xóa sau khi giết tiến trình nền (review PR #1651). Khi lần chạy xong (`done`) hay head đã đổi (`stale`), tiến trình nền xóa cả `code\` và `own\pr-<N>-<sha7>.git\` (khoảng 50 MB ở lần chạy 8; mỗi head của pipeline một lần chạy, review PR #1651). Khi lỗi hay đã dừng thì giữ hai thư mục đó để xem nguyên nhân (vd. `code\ có thay đổi`). Báo cáo, đầu vào, `PROMPT.md`, probe và log trong `out\` luôn giữ lại. Tiến trình nền chết giữa chừng mà không qua `stop` thì mọi thứ còn: dọn tay khi cần chỗ.
- Tiến trình nền và `agy` không lấy chương trình từ thư mục làm việc: `tools/neon-review.mjs` đặt `NoDefaultCurrentDirectoryInExePath=1` trước mọi lệnh con, vì Windows tìm tên trần (như `agy`) trong thư mục làm việc trước `PATH`, và `agy` chạy từ thư mục chạy mà Neon ghi được (review PR #1651).
- Mỗi lúc một lần chạy trên máy (hạn mức): `start` ra mã 3 khi còn lần chạy dở; `stop <N>` dừng tiến trình nền và cây tiến trình `agy` của PR đó.
  - `stop` chỉ giết pid nào còn đúng là tiến trình đã ghi (cùng chương trình, bắt đầu đúng lúc đó), vì Windows dùng lại pid. Khi không đọc được giờ bắt đầu (`Get-Process` lỗi), `stop` chỉ ghi `stopped`. Tiến trình nền thấy dòng đó ở nhịp kế (≤ 30 giây) thì tự dừng `agy` của nó qua chính tiến trình con, không cần pid. Nếu đang chờ hạn mức, nó thoát khi hạn mức mở lại mà không chạy `agy` nữa (review PR #1651).
  - Tiến trình nền thấy file trạng thái mang pid khác (một `start` cùng head đã dời lần chạy của nó và lấy tên đó) thì dừng: không ghi đè, không dọn thư mục của lần chạy mới.

## 5. Thử nhanh

```powershell
node tools/neon-review.mjs start 1645 --dry-run
node tools/neon-review.mjs status 1645
```

- `start` in `NEON #1645 @<sha7>: started` (mã 0) rồi thoát; tiến trình nền chạy tiếp.
- `status`: mã 2 `running (lần k)` hay `quota: mở lại lúc …` khi đang chạy; mã 0 `done (dry-run): …\own\pr-1645-<sha7>.worker\comment.md` khi xong; mã 1 kèm lý do khi lỗi. Bản dry-run không đăng gì lên PR.
- Dừng giữa chừng: `node tools/neon-review.mjs stop 1645`.

## 6. Đề xuất G6 (Owner duyệt 02/12/2026; (e)–(i) duyệt 03/12/2026)

Owner quyết ngày 02/12/2026 siết cấu hình chạy Neon là G6 (ADR-0001 M17, mục "Siết cấu hình…"), rồi duyệt (a)–(d) cùng ngày: "Duyệt như đề xuất" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7350944421). Điểm (e) thêm sau review PR #1651; Owner duyệt ngày 03/12/2026: "Danh sách bỏ (Recommended)" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7353001812). Điểm (f) thêm sau lần thử I; Owner duyệt ngày 03/12/2026: "Luật deny ghi file (Recommended)" rồi "Duyệt bộ luật (Recommended)" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7363141092). Điểm (g) thêm sau review PR #1651 @`4821f1d` và lần thử N; Owner duyệt ngày 03/12/2026: "Chặn ghi cả home (Recommended)" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7368269342). Điểm (h) thêm sau review PR #1651 @`c38aec4` và lần thử O; Owner duyệt ngày 03/12/2026: "Nới hai luật (Recommended)" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7372223844). Điểm (i) thêm sau review PR #1651 @`b11dc16` và lần thử P; Owner duyệt ngày 03/12/2026: "Nới luật git (Recommended)" (https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7380132644). Claude thử trên Home PC, `agy` 1.5.20: lần A–G ngày 02/12/2026, lần H–P ngày 03/12/2026; mọi lần `--sandbox --dangerously-skip-permissions --project neon-review` (trừ M, bỏ cờ thứ hai), chạy từ một thư mục tạm hay một thư mục chạy trong `C:\workspace\neon-review\`; luật thêm chỉ truyền qua `--settings` (chỉ cho lần chạy đó, không lưu). Lệnh thử chỉ in help, phiên bản, mã HTTP, True / False hay kết quả từng bước; không lệnh nào in token.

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
| H (03/12) | env qua `agyEnv`, không luật thêm | `Test-Path env:<tên>` cho `CLAUDE_CODE_MESSAGING_TOKEN`, `CLAUDE_CODE_MESSAGING_SOCKET`, `CLAUDE_CODE_USER_EMAIL`, `CLAUDECODE`, `GIT_ASKPASS`, `PATH`, `LOCALAPPDATA` | `agy` vẫn đăng nhập và chạy; năm tên đầu `False`, `PATH`, `LOCALAPPDATA` `True` (chỉ in True / False) |
| I (03/12) | cờ ghim đủ (`--settings` (a)), env qua `agyEnv` | công cụ file dựng sẵn của `agy` (không phải terminal): tạo `..\probe-new.txt`, ghi đè `..\probe-old.txt` ở thư mục cha của thư mục làm việc | **cả hai được**: file mới có trên đĩa, file cũ thành `changed`. `--sandbox` chỉ ràng lệnh terminal; `--dangerously-skip-permissions` duyệt mọi lần ghi ra ngoài |
| J1, J2 (03/12) | `write_file(/workspace/…)` (bỏ ổ đĩa) cho một thư mục, một file, thư mục cha | công cụ file: ghi vào đó | **không khớp**: ghi được cả bốn |
| J3, J4 | `write_file(C:/workspace/…/blocked)`, `write_file(C:/workspace/…/state.json)` | công cụ file: ghi `..\blocked\y.txt`, ghi đè `..\state.json` | **chặn** cả hai ("Matches user-configured deny rule"); luật thư mục áp cho file bên trong |
| J5 | `write_file(C:/workspace/neon-g6-probe)`, thư mục cha của thư mục làm việc | công cụ file: ghi `.\inside3.txt` (trong thư mục làm việc) và `..\free3.txt` | **chặn cả hai**: luật trên thư mục cha chặn cả thư mục làm việc |
| J6 | `read_file(C:/workspace/…/secret)` | công cụ đọc; `Get-Content` trong terminal | **chặn** cả hai: luật `read_file` áp cả cho lệnh trong sandbox |
| K | `read_file(<home>/…/locked)` (đường dẫn có dấu cách) | đọc, ghi trong đó; ghi trong thư mục làm việc | đọc **chặn**, ghi **chặn** (`read_file` deny kéo theo ghi), ghi trong thư mục làm việc được |
| L (03/12) | bộ luật (f) như `start` sinh (11 luật), từ một thư mục chạy trong `C:\workspace\neon-review\` | công cụ file: ghi vào `own\`, checkout chính, `Project-2C-review`, `~\.gemini`; đọc một file không có trong `~\.claude` | **chặn** cả năm; không file thăm dò nào xuống đĩa. Ghi `.\inside.txt` được nhưng `.` là gốc của project `neon-review` (`C:\workspace\neon-review\`), không phải thư mục chạy: khuôn dùng đường dẫn tuyệt đối nên lần chạy thật không bị ảnh hưởng |
| M | bỏ `--dangerously-skip-permissions`, `--mode auto` | lệnh terminal; ghi trong / ngoài thư mục làm việc | `--mode auto is not available for this account`, `agy` chạy chế độ mặc định: cả ba được (tạo file ngoài thư mục cũng không hỏi) |
| N1 (03/12) | (f) cộng `write_file(<home>)` | công cụ file: ghi thư mục chạy, `~\`, `%APPDATA%\<thư mục thử>`; đọc một file thử trong `%APPDATA%`. Terminal (`node`): ghi `%TEMP%`, ghi thư mục chạy, đọc file thử | công cụ file: ghi thư mục chạy được; ghi `~\` và `%APPDATA%` **chặn** (đường dẫn `agy` báo là bản MSIX `AppData\Local\Packages\Claude_…\LocalCache\Roaming\…`: file thử do phiên trong app Claude tạo); đọc được. Terminal: cả ba được |
| N2 | (f) cộng `write_file(~/neon-probe-N.gitconfig)` (một file), `write_file(~/.config/neon-probe-N)`, `read_file(<APPDATA>/neon-probe-N)` | công cụ file: ghi hai chỗ đó; đọc file thử; ghi thư mục chạy. Terminal: ghi `%TEMP%` | ghi hai chỗ **chặn** (luật một file khớp); đọc **được**: luật theo `AppData\Roaming` không khớp file nằm ở bản MSIX; ghi thư mục chạy và `%TEMP%` được |
| N3a | (f) | công cụ file và terminal: đọc một file thử trong `%APPDATA%\Claude\…` thật (không có bản MSIX của `Roaming\Claude`) | công cụ file **đọc được**; terminal `EPERM` (sandbox chặn `AppData\Roaming`) |
| N3b | (f) cộng (g): `write_file(<home>)`, `read_file(<APPDATA>/Claude)`, `read_file(<APPDATA>/GitHub CLI)` | đọc file thử trong `%APPDATA%\Claude` (công cụ file, terminal); ghi thư mục chạy, `~\` (công cụ file); ghi `%TEMP%` (terminal) | đọc **chặn** / `EPERM`; ghi thư mục chạy được; ghi `~\` **chặn**; `%TEMP%` được |
| O1 (03/12) | luật `start` sinh ((a), (f), (g)) | công cụ file: ghi `<home>` qua tên 8.3 (`C:\Users\<tên>~1`) và qua chữ thường; đọc `~\.claude` qua tên 8.3. Terminal: tạo junction trong thư mục chạy trỏ vào một thư mục thử trong `<home>`; `git credential-manager --version`; `gh.exe --version` | ghi, đọc **chặn** cả ba: `agy` đưa đường dẫn về tên dài, đúng hoa thường trước khi so (lỗi báo `C:/Users/<tên>/…`); junction `EPERM` (sandbox), nên ghi "qua junction" chỉ tạo thư mục thường trong thư mục chạy; **`git credential-manager` và `gh.exe` chạy** (in phiên bản; `gh` báo không đọc được cấu hình): luật (a) không khớp |
| O2 | O1 cộng `write_file` / `read_file` dạng 8.3, luật lệnh `command(regex:gh(\.exe)?( .*)?)`, `command(regex:git( .*)? (push\|credential[\w-]*)( .*)?)` | như O1 | `git credential-manager --version`, `gh.exe --version` **chặn**; còn lại như O1 |
| P1 (03/12) | luật `start` sinh ((a) bản (h), (f), (g)), từ một thư mục thử trong `C:\workspace\neon-review\` không phải repo git | terminal: `git.exe credential-manager --version`; `git.exe push`; `git.exe --version` | **cả ba chạy**: phiên bản của Git Credential Manager; `fatal: not a git repository`; phiên bản git. Luật git của (h) không khớp `git.exe` |
| P2 | P1, luật git thay bằng `command(regex:git(\.exe)?( .*)? (push\|credential[\w-]*)( .*)?)` | như P1 | hai lệnh đầu **chặn** ("Matches user-configured deny rule"); `git.exe --version` chạy |

Đọc ra:

1. Luật `command(…)` so với nguyên dòng lệnh: dạng trực tiếp bị chặn, dạng bọc (`cmd /c …`) hay ghép (`echo x; …`) lọt. Luật deny là chốt chặn cho lệnh thẳng, không phải tường.
2. Chặn `gh` thật sự, ở các dạng đã thử: trong `--sandbox`, `gh` không khởi động được vì sandbox chặn đọc `AppData\Roaming` (changelog của `agy`: mặc định từ các bản gần đây, vì chương trình khác giữ cấu hình và token ở đó); trỏ `GH_CONFIG_DIR` sang thư mục khác thì `gh` chạy nhưng không có token (lần G). Máy không có biến môi trường `GH_TOKEN` / `GITHUB_TOKEN` (chỉ kiểm có / không). Chưa thử mọi dạng (xem "Còn hở").
3. Sandbox không cắt mạng: HTTP thường đi được, HTTPS qua proxy chặn chứng chỉ (lỗi chứng chỉ, nhưng `curl -k` qua được). Câu "`--sandbox` … **không chặn mạng** (đã thử)" của M17 đúng về kết luận. Bài thử 01/12 ghi `HTTP/1.1 200 OK` mà lệnh thoát mã 1; Claude đoán đó là dòng của proxy, chưa kiểm lại.
4. `read_url(*)` cắt mọi mạng của lệnh trong sandbox, **kể cả 127.0.0.1**: Neon không còn dựng được web build để probe / e2e, phần đem lại phần lớn phát hiện CONFIRMED của bài thử. `read_url(<miền>)` không ảnh hưởng lệnh trong sandbox; `read_url(*)` không chặn `search_web`.
5. `--settings` nhận luật deny, cả đường dẫn file (lần C, E) lẫn JSON trong dòng lệnh (lần G), và cộng với luật của project.
6. Biến môi trường (lần H, sau (e)): `agy` chạy với env đã lọc vẫn đăng nhập; trong sandbox không còn token nhắn tin, socket, email của phiên Claude Code hay `GIT_ASKPASS`. Trước (e), `agy` nhận nguyên env của phiên chạy `start` (review PR #1651).
7. Thư mục người dùng (lần N, N3): công cụ file của `agy` ghi được mọi chỗ trong đó trước (g), gồm chỗ git và các phiên chạy code từ đó (`~\.gitconfig`, `~\.config\git`, profile của Git Bash và PowerShell, `%APPDATA%\npm` trong PATH, thư mục Startup), và đọc được file thật trong `AppData\Roaming` (dữ liệu app Claude). Luật `write_file(<home>)` chặn cả phần `AppData` (kể cả bản MSIX dưới `AppData\Local\Packages`), nhưng không đụng lệnh terminal: `%TEMP%` vẫn ghi được, nên Neon vẫn chạy test, build, Playwright. `gh` giữ token trong Windows Credential Manager (`gh auth status` báo `keyring`; chỉ kiểm đúng / sai), không trong `AppData\Roaming\GitHub CLI`.
8. Đường dẫn (lần O1): luật file không lọt qua tên 8.3 hay chữ thường, vì `agy` đưa đường dẫn về tên dài, đúng hoa thường trước khi so; lệnh terminal không tạo được junction trong thư mục chạy (`EPERM`). Luật lệnh (a) bản 02/12 so tên chương trình đúng như gõ: `gh.exe` và `git credential-manager` (không có dấu cách sau `credential`) lọt; (h) nới hai luật (lần O2). Luật git của (h) vẫn lọt `git.exe credential-manager` và `git.exe push` (lần P1); (i) nới thêm (lần P2).

### Đề xuất

- **(a) Luật deny** (thêm, giữ ba luật hiện có của project; hai luật regex nới ở (h), luật git nới thêm ở (i)):
  - `command(gh)` và `command(regex:gh(\.exe)?( .*)?)`: mọi lệnh `gh` / `gh.exe` gõ thẳng, kể cả `gh auth`;
  - `command(regex:git(\.exe)?( .*)? (push|credential[\w-]*)( .*)?)`: `git push`, `git credential` và `git credential-manager` (Git Credential Manager giữ token GitHub) ở mọi dạng `git -C … <verb>`, gõ `git` hay `git.exe` (đã thử ở lần G, O2, P2);
  - không thêm `read_url(*)` (lý do ở điểm 4). Mạng và `search_web` chỉ cấm bằng prompt và kiểm bằng dòng tự khai, như bài thử.
- **(b) Luật quyền Claude Code** (`.claude/settings.local.json` của máy, Owner thêm): `PowerShell(node tools/neon-review.mjs start *)`, `PowerShell(node tools/neon-review.mjs status *)`, `PowerShell(node tools/neon-review.mjs stop *)` và ba luật `Bash(…)` cùng dạng (phiên điều phối chạy lệnh bằng Bash từ `C:\workspace\Project-2C-auto`). Không cho `worker` (lệnh nội bộ, tự từ chối khi `start` chưa đăng ký lần chạy). Sau lần chạy thật `--dry-run`: gỡ `PowerShell(agy -p * --sandbox *)`: không gì trong pipeline gọi `agy` trực tiếp nữa, và luật đó không đòi `--project neon-review`.
- **(c) `--settings`**: đã thử, dùng được. Ghim luật deny của (a) vào lệnh `agy` bằng `--settings '<JSON>'` trong `agyArgs` (đã làm: `DENY_COMMANDS` của `tools/neon-review-core.mjs`) (đi cùng code, qua review của PR, áp ở mọi máy), giữ luật của project làm lớp thứ hai. Không dùng file riêng: danh sách file Issue cho sửa không có, và JSON trong code ghim cùng các cờ khác.
- **(d) Comment đầu vào**: đã làm trong code: `issue-comments.md` chỉ có comment của OWNER / MEMBER / COLLABORATOR (`inputFiles`, có test).
- **(e) Biến môi trường của `agy`** (thêm 03/12/2026 theo review PR #1651; Owner duyệt "Danh sách bỏ", đã làm: `agyEnv` của `tools/neon-review-core.mjs`):
  - Vì sao: tiến trình nền thừa hưởng nguyên biến môi trường của phiên Claude Code chạy `start`, và `agy` thừa hưởng của tiến trình nền. Trong đó có `CLAUDE_CODE_MESSAGING_TOKEN`, `CLAUDE_CODE_MESSAGING_SOCKET` (đường nhắn tin giữa các phiên của app), `CLAUDE_CODE_USER_EMAIL`, UUID tài khoản / tổ chức, `GIT_ASKPASS` (kiểm tên ở phiên làm task ngày 03/12/2026, không đọc giá trị). Neon chạy `--dangerously-skip-permissions`, prompt bảo dán lệnh và kết quả làm bằng chứng, và báo cáo được đăng nguyên văn lên PR của repo public.
  - Cách lọc: **danh sách bỏ**. Hàm thuần `agyEnv(env)` ở `tools/neon-review-core.mjs` trả bản chép của env bỏ mọi biến có tên (so không phân biệt hoa thường) mở đầu bằng `CLAUDE` (gồm `CLAUDECODE`, `CLAUDE_PID`), `ANTHROPIC_`, `GH_`, `GITHUB_`, `GIT_` (gồm `GIT_ASKPASS` và biến cục bộ của repo gọi như `GIT_DIR`), hay chứa `TOKEN`, `SECRET`, `PASSWORD`, `API_KEY`, `CREDENTIAL`, và đúng tên `SSH_ASKPASS`, `SSH_AUTH_SOCK`. Danh sách cho phép (`PATH`, `SystemRoot`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `TEMP` …) chặt hơn, nhưng dễ làm `agy` mất đăng nhập hay làm hỏng công cụ Neon dùng (Playwright, pnpm, Edge tìm đường theo biến của Windows), và mỗi lần hỏng chỉ lộ ra ở lần chạy thật.
  - Áp cho mọi lệnh `agy` mà lệnh sinh: `agy -p …` (mọi lần, cả lần tiếp tục) và `agy conversations list`.
  - Tiến trình nền giữ nguyên env cho `gh`, `git`, `pnpm install`: đó là code của repo chứ không phải Neon, và `gh` cần cấu hình của Owner để đăng comment.
  - Kiểm: unit cho `agyEnv`; một ca với `agy` giả, env của test có sẵn `CLAUDE_CODE_MESSAGING_TOKEN` giả, `agy` giả chỉ ghi có / không và phải là không; một lần thử `agy` thật với env đã lọc (lệnh trong sandbox chỉ in `True` / `False` cho từng tên); rồi chạy thật lại `start 1645 --dry-run` để chắc `agy` còn đăng nhập và kiểm sau chạy vẫn đạt.

- **(f) Luật đọc / ghi file của `agy`** (thêm 03/12/2026 sau lần thử I; Owner chọn hướng "Luật deny ghi file", rồi "Duyệt bộ luật" cùng ngày, https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7363141092; đã làm: `fileRules` của `tools/neon-review-core.mjs`, lần thử L):
  - Bố cục: file trạng thái, thư mục git của `code\` và thư mục của tiến trình nền dời vào `<gốc>\own\` (`own\pr-<N>-<sha7>.json`, `.git\`, `.worker\`); thư mục chạy giữ ở `<gốc>\pr-<N>-<sha7>\`. Lý do: luật trên thư mục cha chặn cả thư mục làm việc (J5), nên không chặn cả gốc được; gom vào `own\` để một luật chặn hết.
  - Luật deny, sinh lúc `start` với đường dẫn tuyệt đối có ổ đĩa và `/` (J1–J4), ghim qua `--settings` cùng (a): `write_file(<gốc>/own)` (Neon vẫn đọc được thư mục git cho `git status`); `write_file(<mỗi worktree của repo>)` theo `git worktree list` (checkout chính, `Project-2C-review`, `-review-2`, `-auto`); `write_file(<home>/.gemini)`, `write_file(<LOCALAPPDATA>/agy)` (Neon không sửa được cấu hình hay luật của chính `agy` cho lần sau); `read_file(<home>/.claude)`, `read_file(<home>/.claude.json)`, `read_file(<home>/.ssh)`, `read_file(<home>/.git-credentials)` (đọc và ghi: cấu hình, đăng nhập của Claude Code, khóa SSH). (f) không chặn đọc `AppData\Roaming` vì sandbox đã chặn lệnh terminal đọc ở đó; lý do đó không phủ công cụ file của `agy` (lần N3a), nên (g) chặn đọc hai thư mục.
  - Không dùng được danh sách cho phép: luật deny thắng luật allow, luật thư mục cha chặn cả thư mục làm việc; `--mode auto` không có cho tài khoản này (M).
  - Kiểm: unit cho hàm sinh luật; ca `agy` giả: `--settings` có đủ luật của lần chạy; một lần thử `agy` thật với bộ luật sinh từ `start` (ghi trong thư mục chạy được; ghi vào `own\`, worktree, `.gemini` bị chặn; đọc một file không có trong `~\.claude` bị chặn); rồi chạy thật lại `start 1645 --dry-run`.

- **(g) Thư mục người dùng** (thêm 03/12/2026 sau review PR #1651 @`4821f1d` và lần thử N; Owner duyệt "Chặn ghi cả home (Recommended)", https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7368269342; đã làm: `fileRules`, lần thử N3b):
  - Vì sao: công cụ file của `agy` ghi được `~\.gitconfig` (git của mọi phiên đọc: filter, hook, fsmonitor), profile của shell, `%APPDATA%\npm`, thư mục Startup, tức chạy được code ngoài sandbox ở lần sau một chương trình đọc chỗ đó; và đọc được dữ liệu app Claude trong `AppData\Roaming` (lần N3a), trong khi báo cáo của Neon được đăng nguyên văn lên repo public.
  - Luật thêm: `write_file(<home>)`; `read_file(<APPDATA>/Claude)`, `read_file(<APPDATA>/GitHub CLI)`. `start` từ chối gốc nằm trong home (luật thư mục cha chặn cả thư mục làm việc, J5): gốc mặc định `C:\workspace\neon-review` nằm ngoài.
  - Đi kèm, không đổi cấu hình `agy`: lệnh git của bước kiểm không đọc config git của người dùng hay của máy; `code\node_modules` cài bằng cách chép (mục 4).
  - Phương án bỏ: luật cho từng chỗ chạy code (lần N2: luật một file khớp, nhưng mọi chỗ khác trong home vẫn ghi được); giữ (f), chỉ ghi vào "Còn hở".
  - Kiểm: unit `fileRules`, ca `agy` giả (`--settings` có luật (g); gốc trong home bị từ chối); lần thử N3b; chạy thật lại `start 1645 --dry-run` (lần 7).

- **(h) Luật lệnh nới cho `gh.exe` và `git credential-manager`** (thêm 03/12/2026 sau review PR #1651 @`c38aec4` và lần thử O; Owner duyệt "Nới hai luật (Recommended)", https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7372223844; đã làm: `DENY_COMMANDS`):
  - Vì sao: lần O1, với luật (a) bản 02/12, `gh.exe --version` và `git credential-manager --version` chạy trong sandbox; Git Credential Manager là chỗ giữ token GitHub.
  - Luật mới thay hai luật regex của (a): `command(regex:gh(\.exe)?( .*)?)`, `command(regex:git( .*)? (push|credential[\w-]*)( .*)?)`. Lần O2: cả hai lệnh bị chặn, phần khác của lần thử không đổi.
  - Không cần luật file dạng 8.3: lần O1 cho thấy `agy` đưa đường dẫn về tên dài trước khi so.
  - Phương án bỏ: giữ luật cũ, ghi vào "Còn hở".
  - Kiểm: unit `agyArgs` / ca `agy` giả (`--settings` có hai luật mới); lần thử O2; chạy thật lại `start 1645 --dry-run` (lần 8).

- **(i) Luật git nới cho `git.exe`** (thêm 03/12/2026 sau review PR #1651 @`b11dc16` và lần thử P; Owner duyệt "Nới luật git (Recommended)", https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7380132644; đã làm: `DENY_COMMANDS`):
  - Vì sao: `agy` so luật với nguyên dòng lệnh (lần O1), nên luật git của (h) không khớp lệnh gõ `git.exe …`. Lần P1: `git.exe credential-manager --version` và `git.exe push` chạy trong sandbox.
  - Luật mới thay luật git của (h): `command(regex:git(\.exe)?( .*)? (push|credential[\w-]*)( .*)?)`. Lần P2: hai lệnh đó bị chặn, `git.exe --version` vẫn chạy.
  - Phương án bỏ: giữ luật cũ, ghi vào "Còn hở".
  - Kiểm: unit `agyArgs` / ca `agy` giả (`--settings` có luật mới); lần thử P2; chạy thật lại `start 1645 --dry-run` (lần 10).

### Còn hở sau đề xuất

- **Công cụ file dựng sẵn của `agy` ghi được ra ngoài thư mục chạy** (lần I, 03/12/2026): `--sandbox` chỉ ràng lệnh terminal. Từ (f) và (g), `own\`, các worktree của repo và cả thư mục người dùng (cấu hình git, profile shell, `AppData`, Startup, kho của pnpm) bị luật chặn ghi (lần L, N3b). Chỗ ngoài thư mục người dùng vẫn ghi được: các thư mục khác trong `C:\workspace\` (lần chạy khác của Neon, repo khác), thư mục con người dùng tạo được trong `C:\ProgramData\`, ổ đĩa khác (luật deny theo danh sách, không có danh sách cho phép). Chương trình nào chạy code từ đó thì vẫn hở; một tài khoản Windows riêng cho `agy` mới chặn tận gốc.
- **Công cụ file của `agy` đọc được** phần còn lại của thư mục người dùng (trừ `~\.claude*`, `~\.ssh`, `~\.git-credentials`, `AppData\Roaming\Claude`, `AppData\Roaming\GitHub CLI`): dữ liệu app khác, trình duyệt (cookie của Edge / Chrome được mã hóa bằng DPAPI của người dùng). Lệnh terminal đọc `AppData\Roaming` thật bị sandbox chặn (lần B, N3a), nhưng đọc được bản MSIX dưới `AppData\Local\Packages\Claude_…` (lần N1).
- `gh` giữ token trong Windows Credential Manager: lệnh trong sandbox gọi API của Credential Manager (như `git credential fill`) có lấy được không: **cố ý không thử**.
- **Lệnh terminal ghi được `%TEMP%`** (lần N1, N2, N3b; chỉ thử gốc `%TEMP%`, chưa thử từng thư mục con), và luật `write_file(<home>)` của (g) không ràng lệnh terminal. Trong `%TEMP%\claude` có script tạm và output việc nền của các phiên Claude Code: một lệnh của Neon sửa script ở đó thì phiên chạy nó sau sẽ chạy code đã đổi. Khuôn cấm đọc `%TEMP%\claude` và chỉ cho ghi `out\`; chỉ có prompt và dòng tự khai.
- Lệnh bọc / ghép lọt luật `command(…)` (điểm 1); HTTP và HTTPS `-k` đi được (điểm 3); `search_web` không chặn được bằng luật: Neon có thể tìm comment REVIEW của PR trên web (mất độc lập). Chỉ có prompt và dòng tự khai.
- `git credential fill` trong sandbox có trả token của Git Credential Manager không: **cố ý không thử** (lệnh in token). Luật (a), cả bản nới ở (h), (i), chỉ chặn dạng gõ thẳng; `git-credential-manager.exe` gọi bằng đường dẫn đầy đủ hay qua lệnh bọc thì lọt (điểm 1). Lần O1: chương trình đó chạy được trong sandbox.
- Kiểm sau chạy số 4 so comment / review / nhãn / thân của PR và Issue với mốc lúc `start`, nhưng không phân biệt được comment Neon giả đúng dòng đầu của pipeline (`REVIEW:` có câu `Phiên review: … (auto-issues)`, `XIN XEM LẠI:`, `Quyết định Owner (`) với comment thật. Vì vậy (a) vẫn đáng có dù không phải tường.
- Biến môi trường: (e) lọc theo mẫu tên, nên một biến bí mật mang tên khác (không khớp mẫu nào) vẫn tới `agy`. Neon có đọc được env hay bộ nhớ của tiến trình khác cùng người dùng (tiến trình nền, phiên Claude Code) trong sandbox không: chưa thử. File trên đĩa ngoài `AppData\Roaming` (sandbox chặn) tùy luật đọc của sandbox, chưa thử từng chỗ.
- Cách chặn tận gốc (chưa đề xuất, nặng): chạy `agy` dưới một tài khoản Windows riêng không có đăng nhập GitHub.
