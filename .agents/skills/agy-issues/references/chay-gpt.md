# Khối lệnh GPT (`agy-issues`; M22, T-658)

Đọc trước lần đầu `pipeline-next` in "khối lệnh GPT của skill (stop <N>, start <N> --reviewer gpt, Wait-Process)" ở dòng `trước đó` hay `chạy`, và sau khi context bị nén. Lệnh tự quyết lúc nào chạy: PR code, head `H` chưa có lần chạy thật, và `coding-agy` không còn ghi gì lên PR (mọi sửa đổi thân PR / comment sau `start` làm `drift()` báo `GitHub lệch`). Khối này không phải `agy -p`: không kiểm rào, chạy song song được với `review-agy`.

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

- Lệnh chưa kết thúc sau 10 giây (stdout đã in `started`): GPT của `H` đang chạy nền trong task `Wait-Process` (khi xong sẽ tự đánh thức); làm tiếp dòng `làm` của cùng lần gọi (nó đã tính GPT đang chạy); bước `rerun-second` thì kết thúc nhịp;
- thoát mã `3` dòng `busy:`: lần chạy của PR khác còn giữ khóa chung → gọi lại `pipeline-next` với `--second busy`, `H` chờ lượt;
- thoát mã `3` lý do khác hoặc `64`: gọi lại `pipeline-next` với `--second refused`, lệnh ra `ask-second`: hỏi Owner ([hoi-owner.md](hoi-owner.md), "GPT lỗi").
- `auto-wait neon <N>` bỏ qua `done (dry-run)` chưa đăng comment (trả mã `3` `no Neon run`) và trả mã `4` cho mọi lần chạy Neon trên PR `(agy-issues)`.

- **Task nền `Wait-Process`:** chạy song song được với `agy -p` để giữ Windows Job Object cho worker GPT sống tới khi xong; khi xong sẽ tự đánh thức phiên điều phối. Chỉ `manage_task` (`Action: "kill"`) task này khi đổi sang head mới, chạy lại GPT, dừng vì lỗi hoặc kết thúc đợt.
