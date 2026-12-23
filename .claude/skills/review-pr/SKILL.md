---
name: review-pr
description: Review a Project-2C pull request by number, choosing the review tier from its risk label (risk:low / risk:med / risk:high). Use whenever the Owner asks to review a PR — "review PR #95", "review #95", "review lại PR 95", "PR 95 cần review" — instead of calling code-review directly.
---

# Review PR theo mức risk (ADR-0017)

Đầu vào: số PR. Kết quả: **một** comment `REVIEW: PASS` / `REVIEW: CHANGES` trên PR, rồi merge hoặc báo Owner theo CLAUDE.md. Mặc định làm inline trong phiên này; dùng subagent / Workflow khi Owner bật (`ultracode`; M8, mã M… là phụ lục của ADR-0001). Subagent chỉ đọc, kết quả của chúng là giả thuyết: phiên này tự xác nhận từng mục trên code rồi mới ghi vào comment.

## 0. Điều kiện phiên

- Review phải chạy ở phiên **context sạch**. Nếu chính phiên này đã viết code cho PR → báo Owner, đề nghị `/clear` hoặc mở phiên mới. Nếu Owner vẫn cho làm, ghi "không phải phiên sạch" trong comment.
- Không đọc comment review cũ trước khi tự kết luận xong. Với vòng review lại, chỉ đọc comment trước **sau khi** đã có kết luận, để đối chiếu các mục đã báo.

### Nơi review: worktree `Project-2C-review` (ADR-0017 phụ lục)

- Mọi review chạy trong worktree cố định `C:\workspace\Project-2C-review`, đặt **ngoài** checkout chính để `eslint .`, Prettier và `git status` của checkout chính không quét bản sao repo. Nếu phiên đang ở chỗ khác → chuyển thư mục phiên về đó trước. Phiên ở đây có memory Claude riêng (theo đường dẫn); vậy là đúng ý context sạch.
- Worktree này **chỉ để review**: luôn detached HEAD, không tạo nhánh, không commit, không sửa file. Code chỉ làm ở checkout chính `C:\workspace\Project-2C` hoặc worktree của task. Phiên review không bao giờ đổi nhánh của checkout chính (phiên khác có thể đang dùng).
- Đưa worktree về đúng code cần review (sau bước 1 khi đã có `headRefOid`). Mọi lệnh dưới chạy **bên trong** `C:\workspace\Project-2C-review`; `pnpm install` chạy nhầm ở checkout chính sẽ cài cho checkout chính:

  ```bash
  git fetch origin
  git checkout --detach <headRefOid>      # review PR
  git checkout --detach origin/main       # review theo vùng (R1–R4) hoặc review sau merge
  pnpm install --frozen-lockfile          # chỉ khi lockfile đổi
  ```

- Máy chưa có worktree này, hay đang có phiên review khác chạy (phiên thứ hai dùng `C:\workspace\Project-2C-review-2`, mỗi worktree một phiên một lúc): [references/worktree.md](references/worktree.md).
- Chốt chặn: trước khi đăng comment, chạy `git rev-parse HEAD` và so với `headRefOid`. Nếu khác, tức là có phiên khác đã đổi worktree. Khi đó đọc lại mọi file đã dùng làm bằng chứng bằng `git show <headRefOid>:<path>` rồi mới kết luận, và ghi việc này vào comment.
- Vòng sửa sau review:
  1. Phiên review chỉ đọc và đăng comment.
  2. Phiên code sửa ở checkout chính hoặc worktree của task, rồi push.
  3. Phiên review sạch mới: `git fetch origin` + `git checkout --detach <headRefOid mới>`.

  Worktree review không bao giờ giữ nhánh, nên không xung đột khi phiên code checkout nhánh PR.

## 1. Thu thập và chốt điểm so sánh

```bash
gh pr view <N> --json number,title,state,isDraft,baseRefName,headRefName,headRefOid,labels,closingIssuesReferences,files,additions,deletions,statusCheckRollup,body
gh issue view <issue> --json title,body,labels
git fetch origin <baseRefName> <headRefName>
git diff --stat origin/<baseRefName>...<headRefOid>
```

- PR đã đóng/merge, draft, ref không tồn tại, hoặc diff rỗng → dừng, báo Owner.
- Base là nhánh khác `main` (PR xếp chồng) → so với base đó, không so với `main`.
- Ghi SHA head vào comment. Review là của đúng SHA đó (P-1, review đóng Phase 3 F-16): `REVIEW: PASS` chỉ có giá trị cho SHA ghi trong comment.

## 2. Xác định mức (bắt buộc trước khi review)

1. Nhãn `risk:*` của Issue mà PR đóng (`closingIssuesReferences`). Nếu PR không đóng Issue nào thì lấy nhãn của PR.
2. Không có nhãn, hoặc nhãn Issue và PR khác nhau → **dừng, hỏi Owner**.
3. **Chỉ nâng mức, không bao giờ hạ.** Diff chạm một trong các mục dưới thì nâng lên ít nhất mức ghi bên cạnh, và ghi lý do vào comment:

| Diff chạm | Mức tối thiểu |
|---|---|
| `packages/db/migrations/**`, `packages/db/src/schema*` | high |
| `apps/desktop/src-tauri/**` (Rust, lưu file) | high |
| `packages/ai/**` (prompt, guardrail, validator) | high |
| golden: `packages/domain/src/golden/**`, `docs/golden/**`, `packages/db/src/golden-*` | high |
| `*.ps1`, `.githooks/**`, `.github/workflows/**`, `.claude/settings.json`, `.claude/hooks/**` | med |
| Vượt ngưỡng ~400 dòng code sản phẩm / ~800 dòng tổng diff (không tính file sinh tự động PR đã liệt kê) | med |

PR chỉ sửa docs (`docs/**`, `*.md`) → chạy mức `low`, bỏ trục Correctness (không gọi `code-review`). Ngoại lệ: file trong `CODE_DOCS` của `tools/pr-core.mjs` (đọc danh sách ở đó, không chép ra đây) tính là code — review như PR code, theo nhãn `risk:*` và bảng nâng mức trên.

## 3. Chạy theo mức

| Bước | low | med | high |
|---|---|---|---|
| A. Spec | ✓ | ✓ | ✓ |
| B. Standards — `docs/process/REVIEW-CHECKLIST.md` | ✓ | ✓ | ✓ |
| B'. Mùi code (không chặn) | — | 4 mùi | 12 mùi |
| C. Correctness: `code-review`, args ở §C | **high** | **max** | **max**, `--max-findings all` |
| Ghi trạng thái CI trên đúng SHA head, đọc ngay trước khi đăng comment (không chặn, xem §B) | ✓ | ✓ | ✓ |

Review chạy song song với CI (M15): không chờ CI xanh mới review. Merge cần cả hai trên đúng head, CI xanh và `REVIEW: PASS`; `merge-pr` kiểm CI, review không kiểm thay.

### A. Trục Spec (từ mattpocock `code-review`)

Đối chiếu diff với Issue (spec, test chấp nhận, file được phép sửa) và tài liệu Issue trỏ tới (ADR, `docs/design/**`, golden). Báo ba loại, mỗi mục **trích dòng spec**:

- (a) yêu cầu thiếu hoặc làm dở, gồm cả test chấp nhận không có test tương ứng;
- (b) làm ngoài phạm vi, hoặc sửa file không được phép;
- (c) có làm nhưng làm sai.

**Ghi chú OPEN liên quan** (T-261): trong worktree review (đã ở head, sổ là bản của PR) chạy `node tools/notes-for.mjs --pr <N>`. Lệnh in cả ghi chú của PR đã merge mà sổ chưa có, ghi "chưa vào sổ, PR #N" (M23): xét như mục của sổ. Cuối lệnh có "DANH SÁCH THIẾU" vì không đọc được GitHub thì chạy lại. Mỗi mục "Trùng file" phải có một dòng trong mục "Ghi chú OPEN liên quan" của thân PR (khớp theo `L<dòng>`, số PR hoặc đầu mục):

- thiếu dòng, kể cả khi thân PR không có mục này → **chặn**, loại (a);
- ghi "đã sửa" mà diff không sửa → **chặn**, loại (c);
- ghi "đã hết: PR #N" (một PR trước đã sửa, hay chính PR đó sửa sau vòng REVIEW có ghi chú; sổ chỉ cập nhật cuối đợt) → kiểm trên code ở head: hết thật thì đủ, còn lỗi thì **chặn**, loại (c);
- mục "chưa vào sổ" của một PR merge sau commit cuối của nhánh mà thân PR chưa có dòng → không chặn, ghi gợi ý;
- mục mang nhãn `[khi sửa file]` (M23) phải "đã sửa", hay "để lại" kèm lý do (vượt cỡ, cần cổng, khác hẳn phần code đang sửa). Không nêu lý do → **chặn**, loại (a); lý do yếu (mục nhỏ, vừa phạm vi) → không chặn, ghi gợi ý;
- mục mang nhãn đích của việc khác ghi "để lại → <nhãn>" → lý do đủ, không gợi ý gộp (luật nhãn đích: đầu mục OPEN của sổ, `CLAUDE.md` "Quy trình một task" bước 2, M14, M23);
- mục mang nhãn của chính Issue (`[T-… #<issue>]`) phải "đã sửa". Để lại mà không nêu nhãn đích mới cùng loại (vượt cỡ, cần cổng) → **chặn**, loại (a). Mục của Issue mà không trùng file: nhóm "Mang nhãn của Issue" của `node tools/notes-for.mjs <issue>`, áp cùng luật.

**PR sửa phát hiện** (T-386): PR đóng Issue có mục "Ngân sách" được điền. Đọc [references/pr-sua-phat-hien.md](references/pr-sua-phat-hien.md) và kiểm thêm ba mục của thân PR, cỡ so ngân sách: thiếu hay không khớp là **chặn**. Mục đó trống (`_No response_`, "Không", "—") hay không có → bỏ qua.

### B. Trục Standards

Đi hết `docs/process/REVIEW-CHECKLIST.md`. Quy chuẩn repo luôn thắng. Không review lại những gì tooling đã kiểm (`pnpm verify`: lint, typecheck, `lint:deps`, coverage), dù CI đang chạy, xanh hay đỏ:
- không chạy lại cả `pnpm verify` trong worktree review: phần đó là việc của CI, và `merge-pr` chặn khi CI chưa xanh trên head;
- CI đỏ không phải mục chặn của review, CI xanh không phải lý do PASS. Kết luận chỉ dựa trên ba trục. Check đỏ (nếu có) ghi vào đoạn mở đầu; phiên code sửa nó theo luồng CI đỏ, cùng lần với các mục chặn nếu có;
- vẫn chạy riêng test liên quan tới một phát hiện khi cần bằng chứng (§C).

### B'. Mùi code (Fowler, *Refactoring* ch.3), luôn là **không chặn**

- **med**, 4 mùi: *Mysterious Name* (tên không nói nó làm gì) · *Duplicated Code* (cùng một logic lặp ở nhiều hunk) · *Speculative Generality* (tham số/abstraction spec không cần) · *Primitive Obsession* (dùng số/chuỗi thô thay khái niệm domain, như tiền, ngày, chỉ số ngoài hàm chuẩn `packages/domain`).
- **high**, thêm 8 mùi: *Feature Envy* · *Data Clumps* · *Repeated Switches* · *Shotgun Surgery* · *Divergent Change* · *Message Chains* · *Middle Man* · *Refused Bequest*.

Mỗi mùi ghi là "có thể là <mùi>", kèm hunk và cách sửa gợi ý. Quy chuẩn repo cho phép thì bỏ qua.

### C. Trục Correctness

Mọi mức gọi Skill `code-review` (ADR-0017), với args:

| Mức review | args |
|---|---|
| low | `high <N> --max-findings default` |
| med | `max <N> --max-findings default` |
| high | `max <N> --max-findings all` |

- Luôn truyền cả mức effort lẫn `--max-findings`: thiếu cái nào thì `code-review` dùng lại giá trị của lần gọi trước.
- **Không** dùng `--comment`, `--fix`, `ultra`. Kết quả chỉ để đọc; việc đăng comment và sửa code do quy trình 2C làm (ADR-0017 mục 4).
- Coi kết quả là **giả thuyết**: đọc code để xác nhận từng mục trước khi đưa vào comment, bỏ mục không tái hiện được bằng lập luận hoặc test. Ở mức `max`, nhất là khi kèm `--max-findings all`, `code-review` báo cả những mục chưa chắc.
- Owner chưa bật subagent (M8) → vẫn chạy `code-review`, nó rà inline trong phiên này. Chỉ khi skill lỗi, hoặc đòi subagent mà không có đường inline → rà Correctness inline theo cùng mức, ghi "code-review không chạy được: <lý do>" vào comment.
- **high:** khi một phát hiện cần bằng chứng, tái hiện bằng test ở thư mục tạm hoặc worktree riêng. Không đổi nhánh của checkout chung (có thể có phiên khác đang dùng).

## 4. Kết luận và comment

- **Chặn** = sai spec (A), vi phạm checklist (B), bug được xác nhận (C). **Không chặn** = mùi code, NIT, gợi ý.
- **Mục không chặn** nằm ở comment này cho tới cuối đợt pipeline, rồi `node tools/notes-collect.mjs` gom từ mọi vòng REVIEW vào một PR sổ (M23). Lệnh đọc đúng khuôn của mẫu dưới, dòng sai khuôn là lỗi: mỗi mục một gạch đầu dòng không thụt, không đánh số, không in đậm phần trong ngoặc; chi tiết thụt vào dưới mục đó. Mỗi mục nêu ít nhất một đường dẫn file trong backtick để `notes-for` khớp nó với task sau. Trước khi ghi một mục là MỚI, đối chiếu sổ (OPEN / ACCEPTED) và các mục "chưa vào sổ" mà `notes-for` in.
- **Mức và trục** của mỗi mục không chặn: mức theo thước §4.3 của kế hoạch deep review `docs/process/deep-review-phase-1-6.md` (Critical / High / Medium / Low / Nit), trục chính theo §4.1 (E, C, D, G, S, P, B, T, A). Low có hậu quả lên dữ liệu đã lưu, backup, key hay output AI thì xếp D (dữ liệu) / S (an toàn ở ranh giới) / G (guardrail AI), dù trục khác cũng hợp. Mức quyết định mục đi đâu (M23, luật 6):
  - **Nit** chỉ ở comment này, không vào sổ, không cần nhãn đích. Trừ Nit làm sai danh sách nghiệm thu: mục nêu đường dẫn `docs/testing/nghiem-thu-v1.md` (lệnh gom nhận theo đường dẫn đó) và có nhãn đích;
  - **Low** ở trục khác D, S, G vào sổ, sửa khi một task sửa đúng file đó;
  - **Medium trở lên, và Low ở trục D, S, G** phải có Issue, làm trước v1.0. Lệnh gom tự đánh dấu theo mức, pipeline đề xuất Issue ở cuối đợt;
  - mục chỉ nói về thân PR, không có gì để sửa trong repo: `không vào sổ: <lý do>` thay cho `đích: …`.
- **Nhãn đích** cho mỗi mục từ Low trở lên (luật ở đầu mục OPEN của sổ), lấy bậc đầu tiên có:
  1. Issue đang mở phụ trách file đó → `[T-… #…]`;
  2. việc dự kiến cùng loại ở spec `docs/design/phase-6-phan-hoi-dung-thu.md` §12.1 → `[<tên việc>]`;
  3. còn lại → `[khi sửa file]`, kể cả mục phải có Issue mà chưa có. Không đặt tên việc mới.

  Chỉ Owner chuyển một mục sang ACCEPTED (không sửa). Nhãn không đổi kết luận PASS / CHANGES của PR.
- Có ít nhất một mục chặn → `REVIEW: CHANGES`. Ngược lại → `REVIEW: PASS` (có thể "kèm ghi chú").
- Không gộp và không xếp hạng lẫn nhau giữa các trục.

Mẫu comment (`gh pr comment <N> --body-file <file tạm>`):

```
REVIEW: PASS | CHANGES

PR #<N>, head `<sha7>`, mức `<risk>` (nâng từ `<nhãn>` vì …, nếu có). Đầu vào: Issue #<i>, diff `<base>...<sha7>`, <tài liệu đã đọc>. CI lúc đăng: <xanh | đang chạy (<n> check xong / <m>) | đỏ: <tên check>> trên `<sha7>`. Correctness: <code-review <args đã truyền> | bỏ: PR chỉ sửa docs | code-review không chạy được: …, rà inline>.

## Spec
- [chặn] `file:line`: … (spec: "…")

## Standards
- [chặn] `file:line`: … (checklist §…)
- [không chặn · Nit / C] `file:line`: … (checklist §…)

## Correctness
- [chặn] `file:line`: … (tái hiện: …)
- [không chặn · Low / D · đích: [T-… #…]] `file:line`: …
- [không chặn · Nit / C · không vào sổ: chỉ là thân PR] …

## Tóm tắt
Spec: n mục (nặng nhất: …) · Standards: n · Correctness: n
```

Trục nào không có mục thì ghi "Không có phát hiện". Mục không chặn ở trục nào cũng ghi mức / trục và nhãn đích (từ Low trở lên) như các dòng mẫu trên.

## 5. Sau comment

- `risk:low` (sau khi nâng mức vẫn là low) + `REVIEW: PASS` + CI xanh trên head → `node tools/merge-pr.mjs <N>` (`--merge` khi có PR xếp chồng): lệnh kiểm lại các điều kiện, merge và dọn nhánh theo CLAUDE.md. Lệnh đọc mức từ phần ``mức `<risk>` `` của comment (mẫu §4), nên mức đã nâng phải ghi đúng dạng đó.
- `REVIEW: PASS` mà CI trên head còn chạy: không chờ CI trong phiên review, không poll. Báo Owner "PASS, CI còn chạy". Khi CI xanh, Owner hay một phiên sau chạy `merge-pr` (lệnh tự kiểm CI và SHA của PASS).
- `REVIEW: PASS` mà CI trên head đỏ: báo Owner. Phiên code sửa CI và push; head mới làm PASS hết giá trị, nên head đó được review lại ở phiên sạch (dòng "Trước khi merge" ở dưới).
- Còn lại → báo Owner: kết luận, số mục mỗi trục, mục chặn nặng nhất.
- **PR của pipeline** (tin giao việc có dòng `[auto-issues]` / `[agy-issues]`, hay thân PR có dòng `Phiên code: … (auto-issues)` / `(agy-issues)`): đọc [references/pr-cua-pipeline.md](references/pr-cua-pipeline.md) **trước khi đăng comment**. Ở đó có dòng `Neon:` / `GPT:` của mẫu §4 mà `merge-pr` đòi, và ba đoạn "Phiên con của pipeline `auto-issues`", "PR của pipeline làm tay", "Kiểm báo cáo của người review thứ hai".
- **Phiên review không commit, không push, không sửa code** — kể cả sửa "nhỏ" cho mục vừa báo (P-1). Sửa là việc của phiên code; comment không bao giờ ghi "đã sửa trong PR" thay cho một vòng review mới.
- **Trước khi merge** (Claude tự merge hoặc Owner bảo merge): `headRefOid` phải trùng SHA trong comment `REVIEW: PASS` mới nhất (`node tools/pr-status.mjs <N>` in cả hai; `merge-pr.mjs` từ chối khi lệch). Head đã đổi sau PASS (thêm commit, rebase, cập nhật base) → **review lại** diff từ SHA đã PASS tới head mới, ở phiên sạch, rồi mới merge.
