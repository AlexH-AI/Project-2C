# §4. `merge-pr` từ chối, head của PR kẹt (`agy-issues`)

Đọc khi `merge-pr` từ chối hay báo dọn chưa xong, và khi lệnh chờ ra mã 3 `PR head stale`. "§2", "§3.8", "§5" là mục của `SKILL.md`. Xử xong thì kết thúc nhịp bằng lệnh chờ nêu ở đây: PR mở lại vẫn giữ check cũ đã xong, nên gọi lại `pipeline-next` ngay sẽ ra `merge` lần nữa.

- **`merge-pr` từ chối:**
  - `main` có commit code sau bản CI đã test → gọi lại `pipeline-next` với `--behind`, lệnh ra `sync-main`: gửi §3.8 cho `coding-agy`. Head đổi, nên nhịp sau lệnh giao `review-agy` mới song song CI;
  - thiếu nhãn `build-exe` → `gh pr edit <N> --add-label build-exe`, đóng PR, đọc `closedAt` làm mốc `T`, mở lại PR, chờ `auto-wait ci <N> --since <T> --timeout 15`;
  - thiếu nhãn `build-mac` → `gh pr edit <N> --add-label build-mac`, chờ `sleep --timeout 1` (không đóng/mở lại); thiếu cả hai thì gắn cả hai rồi làm như `build-exe`;
  - head chưa có check Mac → `sleep --timeout 1`; run Mac bị bỏ qua → gỡ rồi gắn lại `build-mac` và chờ `sleep --timeout 1`;
  - CI không ghi notice `Tested base` → đóng, đọc `closedAt` `T`, mở lại PR, chờ `auto-wait ci <N> --since <T> --timeout 15`;
  - lý do khác (hoặc `merge-pr` dọn nhánh lỗi) → hỏi Owner (§5).
- **Head của PR kẹt** (`auto-wait fix` ra mã 3 `PR head stale`): `gh pr close <N>`, rồi `gh pr reopen <N>`, chờ `sleep --timeout 1`.
