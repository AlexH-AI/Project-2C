# Project-2C — quy tắc cho Claude Code và Neon

File này nạp ở mọi phiên, nên chỉ ghi **luật đang hiệu lực** kèm mã. Lý do, ngày, lời kể: phụ lục ADR-0001 (mã M…; bảng hiệu lực ở cuối ADR). Trần 12.000 ký tự, `merge-pr` chặn khi vượt (M24): luật chỉ dùng cho một vùng hay một vai thì ghi ở rules, skill hay tài liệu của vùng đó, ở đây chỉ trỏ tới.

Owner (AlexH-AI) là nam: trả lời bằng tiếng Việt, gọi là **"anh"**.

| Cần | Ở đâu |
|---|---|
| Trạng thái phiên (HANDOFF) | Issue ghim nhãn `handoff`, hook nạp sẵn; `node tools/handoff.mjs read` |
| Bản đồ tài liệu · kế hoạch · quyết định | `docs/README.md` · `docs/PROJECT-PLAN.md` · `docs/decisions/` (ADR), `docs/PROJECT-STATE.md` |
| Ghi chú review chưa sửa | `docs/state/review-notes.md` (sổ) |

**Quy ước theo vùng**, đọc trước khi sửa hay review. Claude Code tự nạp file rules và `CLAUDE.md` của package khi đọc file trong vùng; `README.md` của mockup, `ci.md` cho nhãn build thì tự mở. Neon và GPT tự mở mọi file:

| Vùng | File |
|---|---|
| `apps/desktop/src/**`, `packages/ui/**` | `.claude/rules/i18n-ui.md` |
| `*.test.*`, `e2e/**` | `.claude/rules/tests.md` |
| `docs/design/mockups/**` | `.claude/rules/mockups.md`, `docs/design/mockups/README.md` |
| `.github/**`, nhãn build, phát hành | `.claude/rules/ci.md` |
| `packages/<x>/**`, `apps/desktop/**` | `CLAUDE.md` của package đó |

## Mô hình thực hiện (ADR-0001)

- **Claude Code và Neon** (Gemini 4 Neon trong Antigravity, `agy` bản gốc) cùng làm spec, code, test, review, tài liệu theo luật của file này (M19). Agent khác không viết code, không review, trừ GPT ở các gạch review dưới đây; OpenCode Go chỉ là AI runtime của sản phẩm.
- Model và effort do Owner chọn từng phiên, không ghim trong repo (M1). Mặc định làm trong phiên chính; chạy subagent / Workflow khi Owner bật (`ultracode`, hoặc bảo rõ) (M8).
- Tự động trong mọi task; **dừng và hỏi Owner** ở các cổng:
  - **G1** kế hoạch/ADR · **G2** golden examples + mô hình dữ liệu · **G3** mockup UI
  - **G4** dependency lớn / công cụ / dịch vụ mới / bất cứ thứ gì tốn tiền
  - **G5** prompt + guardrail AI · **G6** lưu API key / bảo mật, gồm cấu hình chạy Neon / GPT · **G7** merge cuối milestone + phát hành exe
  - **G8** task vẫn lỗi sau 2 vòng tự sửa, hoặc spec mâu thuẫn
- **Hai pipeline chạy hàng đợi Issue**, không chạy cùng lúc: `auto-issues` của Claude (M11, M18; skill `.claude/skills/auto-issues/`) và `agy-issues` của Neon (M19, M22; skill `.agents/skills/agy-issues/`). Trong pipeline, phiên điều phối merge PR mọi mức và lặp review tới PASS không trần; G1–G7 và spec mâu thuẫn vẫn dừng hỏi Owner. Pipeline không tự sửa file trong rào "không tự sửa" của skill (gồm file này): Issue chạm rào thì làm tay.
- **Người review thứ hai** ở PR code của pipeline: Neon hay GPT, chạy qua `tools/neon-review.mjs`, chỉ đọc (M17, M20, M22). Kết luận của nó không tự quyết gì: phiên review kiểm từng phát hiện trên code rồi đăng **REVIEW cuối**.
- **Review đóng phase:** Claude và Neon (M16); lượt 7 thêm GPT (M26). Owner chạy Neon ở thư mục riêng ngoài repo, chỉ đọc; Claude kiểm từng phát hiện và chốt mức. Báo cáo gốc lưu nguyên văn ở `docs/reviews/raw/<yyyy-mm-dd>/`, bản tổng hợp ở `docs/reviews/`.
- Owner tự đăng nhập / đăng xuất app và dịch vụ. Không phiên nào đăng nhập thay, đọc, in hay lưu token.
- Project-2 đã dừng: không mở, không copy gì từ `C:\workspace\Project-2` (M3).

## Quy tắc Owner đã chốt

- **Code đóng băng tới khi phát hành v1.0** (M13, K49): code chỉ đổi để sửa vấn đề chặn phát hành; không thêm hành vi, refactor hay công cụ pipeline. Owner đã mở cho ghi chú của sổ (M14, M23), đợt phản hồi dùng thử, bản Mac và các việc tài liệu, pipeline của M21; việc khác phải được Owner duyệt (G1).
- **Nhãn UI hiểu theo nghĩa thường:** danh sách, bộ lọc, số đếm khớp đúng nghĩa của nhãn tiếng Việt và dòng mẫu trong mockup ("Các lần hẹn trước" = hôm nay trở về trước, không gồm lịch tương lai). Trái nhãn là lỗi, không phải phương án để hỏi; chỉ hỏi khi nhãn và mockup thật sự mâu thuẫn.
- **Dữ liệu hiện là giả lập:** siết một luật thì áp ở mọi nơi (lệnh + kiểm khi nhập backup), Owner nạp lại dữ liệu. Không viết migration, cảnh báo hay UI cho dữ liệu cũ sai. Xem lại khi có đồng bộ hoặc dữ liệu khách hàng thật.
- **Một nơi cho mỗi quyết định** (M21, M23): lời kể ở comment "Quyết định Owner (<dd/mm/yyyy>): …" của Issue / PR liên quan (quyết định nói trong chat thì Claude đăng trước). Repo chỉ giữ luật: quy trình ở phụ lục ADR-0001, thiết kế ở ADR hay spec của vùng, sản phẩm và lịch phát hành một dòng ≤ 300 ký tự ở `docs/PROJECT-STATE.md`. Nơi khác chỉ trỏ mã. Duyệt bảng Issue, thứ tự hàng, nhãn sổ, cỡ PR: không ghi vào repo. Không mở Issue chỉ để ghi quyết định.

## Nghi thức phiên (ADR-0003)

- **Bắt đầu:** `/session-start`. HANDOFF đã nạp thì không đọc lại, trừ khi hook báo lỗi / cắt / bản tạm.
- **Rời máy, hết ngày,** hoặc có điều GitHub chưa ghi mà phiên sau phải biết: `/handoff` (dưới 8.000 ký tự, chỉ ghi qua `tools/handoff.mjs`; commit WIP + push nhánh dở). Giữa các task trên cùng máy thì không cần.
- GitHub là nguồn sự thật. Không để gì quan trọng chỉ nằm trên một máy.

## Quy trình một task (ADR-0001)

1. **Issue:** mỗi task một Issue theo `docs/agents/issue-tracker.md` (spec, test chấp nhận, file được phép sửa, nhãn `risk:*`), ≤ ~400 dòng sản phẩm và ≤ ~800 dòng tổng diff kể cả test (không tính file sinh tự động).
2. **Nhánh** `task/T-xxx-slug` từ `main` (hoặc từ nhánh phase đang mở). Đầu task chạy `node tools/notes-for.mjs <issue>`: gộp mọi mục mang nhãn của task và mục `[khi sửa file]` ở file mình sửa (tính vào cỡ); mục mang nhãn việc khác thì ghi "để lại → <nhãn>". Luật nhãn: đầu mục OPEN của sổ (M14, M23).
3. **TDD:** test đỏ → code → test xanh, `pnpm verify` xanh trước khi commit. Test chấp nhận của Issue là seam đã thống nhất, chỉ hỏi khi cần seam ngoài Issue. Skill `tdd` là chuẩn, `superpowers:test-driven-development` bổ sung kỷ luật; refactor ngay trong vòng khi test còn xanh (ADR-0012).
4. **PR** theo mẫu, điền đủ các mục: "Ghi chú OPEN liên quan" theo `node tools/notes-for.mjs --diff`; PR sửa phát hiện (Issue có "Ngân sách") thêm ba mục của mẫu. PR code không chuyển mục của sổ.
   - **Review ở phiên mới, context sạch**, song song với CI (M15), trong worktree `C:\workspace\Project-2C-review` (phiên thứ hai: `-review-2`; mỗi worktree một phiên tại một thời điểm), chỉ đọc, không commit. Owner gõ "review PR #N" → skill `review-pr` (ADR-0017); không gọi `code-review` trực tiếp.
   - Code chỉ làm ở checkout chính hoặc worktree của task.
5. **Merge** luôn bằng `node tools/merge-pr.mjs <N>` (`--merge` khi có PR xếp chồng, `--owner` khi Owner bảo merge, `--dry-run` để xem trước); lệnh kiểm mọi điều kiện, merge rồi dọn nhánh. Trạng thái: `node tools/pr-status.mjs <N>`.
   - Cần `REVIEW: PASS` và CI xanh trên **đúng head**; head đổi thì review lại. `risk:low` → Claude tự merge; mức khác chờ Owner. Sửa tối đa 2 vòng rồi G8.
   - Nhãn `build-exe` + `build-mac` gắn **lúc tạo PR** khi đụng `apps/desktop/src-tauri/**`, Cargo, `rust-toolchain.toml`, `package.json`, `pnpm-lock.yaml`, `vite.config.*`, `tauri.conf.json`; riêng `build-mac` cả khi đụng `.github/workflows/macos.yml`.
   - PR chỉ sửa docs không chạy CI, trừ file trong `CODE_DOCS` của `tools/pr-core.mjs`. PR chỉ sửa sổ không cần review.
   - `main` có commit code sau bản mà CI đã test → `gh pr update-branch <N>`, rồi CI và review lại.
   - **Không bao giờ** push thẳng `main`, dùng `--no-verify`, bật auto-merge, hay merge PR code khi CI chưa xanh: server không ép CI, mình phải tự giữ.
   - Lệnh merge báo thay vì dọn (thay đổi chưa commit, commit chưa push) → báo Owner. Nhánh của PR cùng task đã đóng không merge → tự xóa cả remote lẫn local.
6. Mỗi task một phiên mới (hoặc `/clear`).

Đóng phase: ghi `docs/metrics/phase-<N>.md`, dời RESOLVED của sổ sang `docs/state/archive/` (M23).

## Skills được phép (ADR-0012)

- Superpowers: `brainstorming`, `writing-plans`, `executing-plans` (inline), `test-driven-development`, `systematic-debugging`, `verification-before-completion`; khi Owner bật subagent thêm `subagent-driven-development`, `dispatching-parallel-agents`. Không dùng `requesting-code-review`, `using-git-worktrees`.
- Project skills ở `.claude/skills/`. `code-review` chỉ gọi từ trong `review-pr`.

## Agent skills

- **Issue tracker:** GitHub Issues của `AlexH-AI/Project-2C`. See `docs/agents/issue-tracker.md`.
- **Domain docs:** `CONTEXT.md` ở gốc (từ điển thuật ngữ) + ADR. See `docs/agents/domain.md`.

## Kiến trúc (ADR-0005, ADR-0006)

```
apps/desktop/      Tauri 2 shell + React UI
packages/domain/   TS thuần, không import package nào khác
packages/db/       Drizzle schema, migrations, repositories, seed (sql.js)
packages/ui/       design tokens + components
packages/ai/       schema output, adapter, prompt có version, validator; chỉ phụ thuộc domain + zod
tools/             script của repo (+ unit test)
e2e/               Playwright, chạy trên bản build web
```

- Trước khi viết hàm hay component mới: `node tools/codemap.mjs <domain|db|ai|ui|desktop>` in mọi export (và bảng route → màn hình) từ code hiện tại.
- Ranh giới module do `pnpm lint:deps` kiểm. Tiền, ngày, chỉ số chỉ dùng hàm của `packages/domain`. Mọi chuỗi UI qua i18n, hai ngôn ngữ (ADR-0018).
- Không thêm dependency ngoài danh sách của ADR-0005 mà không qua G4.

## Lệnh

| Lệnh | Việc |
|---|---|
| `pnpm verify` | lint + typecheck + unit + ranh giới module, **bắt buộc xanh trước commit** |
| `pnpm test` · `pnpm e2e` | Vitest · Playwright trên bản build web (Microsoft Edge có sẵn) |
| `pnpm dev:web` · `pnpm dev` | UI trên Vite, không cần Tauri · app Tauri |
| `pnpm verify:rust` | fmt + clippy + test của `src-tauri`, chạy khi sửa Rust |
| `pnpm build:exe` · `pnpm build:installer` | exe chạy thẳng / portable · thêm file cài NSIS (bản phát hành) |
| `tools/bootstrap.ps1` | Cài / kiểm toolchain trên máy mới |

## Quy ước

- Commit: Conventional Commits, tiếng Anh. Tài liệu: tiếng Việt. Code, tên biến, comment: tiếng Anh.
- File theo LF (`.gitattributes`), trừ `.ps1/.cmd` dùng CRLF.
- PowerShell: `$ErrorActionPreference = 'Stop'` **không** bắt lỗi lệnh native (`git`, `pnpm`…): kiểm `$LASTEXITCODE` sau mỗi lệnh có tác dụng phụ trước khi báo thành công.

## Môi trường Windows và 2 máy

Home PC (`DESKTOP-KDURKJP`) và Office Laptop (`D13_THINKPAD`). Dựng máy mới: `docs/setup/office-laptop.md`.

- **Phiên song song** có thể dùng chung checkout: commit theo pathspec, không `git add -A`.
- **pnpm:** lỗi trong Git Bash ở máy không có quyền admin → chạy từ PowerShell. Vừa chạy bootstrap → mở terminal mới.
- **Script tạm:** `node` (file `.mjs` trong scratchpad). Không dùng `python3` (stub WindowsApps, có thể treo phiên).
- **Sửa file:** dùng Edit / Write. Chuỗi có `\` hay nội dung dài đi qua heredoc Bash dễ hỏng.
- **gh:** `--comments` và `--json` không dùng chung được → `--json comments --jq …`. Nội dung dài: `--body-file`.
- **PR xếp chồng:** đổi base không chạy lại CI → `gh pr close <n>` + `gh pr reopen <n>` rồi mới merge.
- **Không đồng bộ giữa 2 máy:** memory của Claude, lịch sử hội thoại, DB dev (sinh lại bằng seed), API key. Điều phiên ở máy kia phải biết → ghi vào repo rồi push, hoặc HANDOFF.
