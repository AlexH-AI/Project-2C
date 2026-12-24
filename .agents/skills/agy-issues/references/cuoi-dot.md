# §6. Hết hàng đợi: sổ → Issue, và mẫu §3.5–§3.7 (`agy-issues`)

Đọc khi `pipeline-next` của Issue cuối ra `next-issue`, trước khi gọi `pipeline-next agy so`. "§2", "§4", "§5", "§7" là mục của `SKILL.md`; "§0.1", "§0.3" ở [chay-agy.md](chay-agy.md); `<đoạn chung §3.0>` ở [giao-viec.md](giao-viec.md).

## 6. Các bước cuối đợt

Mỗi nhịp gọi `pipeline-next agy so` thay cho số Issue (§2). Hạn mức, lượt `agy -p` lỗi, `CẦN OWNER`, conversation đang chạy và nhắc khi thiếu dòng `AUTO-CHILD` vẫn đi trước các bước dưới. Lệnh tự chạy `node tools/notes-collect.mjs` và nêu mã của nó ở dòng `trạng thái`: `0` là không còn PR nào chưa vào sổ, `2` là còn, `1` là có dòng không đọc được, `docs-agy` ghi tay mục đó (§3.5) nên coi như mã `2`.

| Bước lệnh ra | Làm |
|---|---|
| `gather` | Kiểm rào `Project-2C` (§0.1), chạy `agy -p` mới với §3.6, lưu `docsConversationId` |
| `ask-proposal` | Lưu bảng đề xuất vào `docsProposal`, trình bảng ngắn và hỏi Owner bằng `ask_question` (`(Recommended) Duyệt` / `Dừng pipeline`; sửa qua `Other`). Duyệt → kiểm rào (§0.1), gửi §3.7 cho cùng `docsConversationId` bằng `--conversation` |
| `merge-ledger` | Kiểm `pr-status` như dòng `trước đó` in: PR đang mở và chỉ sửa `docs/state/review-notes.md`. Merge (§4), đưa `Project-2C-auto` về `origin/main`, rồi làm tiếp nhịp ngay |
| `ask-ledger-left` | PR sổ thiếu một PR hay chưa đổi dòng mốc: hỏi Owner (§5), trích dòng đầu của `notes-collect`. Phương án: `(Recommended) Gom tiếp` (xóa `docsProposal` và `lastLines.docs`, chạy lại §3.6 ở conversation mới, thêm một PR sổ) / `Dừng pipeline` |
| `end` | Dọn `docsBatchConversationIds` nếu có (§0.3); xóa `docsConversationId`, `docsProposal`, `lastLines.docs` trong `state.json`, để đợt sau không đọc nhầm kết quả của đợt này → §7 (dòng kết thúc XONG) |

- **PR sổ của đợt trước còn mở** (đợt dừng khi `merge-pr` từ chối nó, hay Owner chọn dừng): lệnh tìm PR đang mở ở nhánh `docs/review-notes-*` trước khi ra `gather`, và ra `merge-ledger` cho PR đó. Xong nó rồi mới gom tiếp: gom khi nó còn mở là viết lại cùng ghi chú từ cùng dòng mốc. `merge-pr` vẫn từ chối thì hỏi Owner.
- **Điều kiện kết thúc đợt** (M23, luật 5): `notes-collect` mã `0`. Đợt dừng giữa chừng không mất ghi chú nào: chúng vẫn ở comment REVIEW, và lần gom sau lấy từ dòng mốc của sổ.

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
