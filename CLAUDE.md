# Project-2C — quy tắc cho Claude Code và Neon

Đây là nguồn quy tắc chung của repo; quy ước riêng từng vùng nằm ở `.claude/rules/*.md` (Claude Code tự nạp khi đụng file khớp `paths:`: mockup, test, UI / i18n, CI). Bản đồ tài liệu: `docs/README.md`; mockup: `docs/design/mockups/README.md`. Kế hoạch: `docs/PROJECT-PLAN.md`. Quyết định: `docs/decisions/` (ADR). Trạng thái phiên: HANDOFF ở Issue ghim nhãn `handoff` (hook nạp sẵn; `node tools/handoff.mjs read`). Quyết định Owner theo ngày: `docs/PROJECT-STATE.md`. Ghi chú review không chặn: `docs/state/review-notes.md`.

Owner (AlexH-AI) là nam — trả lời bằng tiếng Việt, gọi là **"anh"**.

## Mô hình thực hiện (ADR-0001)

- **Claude Code và Neon** (Owner quyết 06–07/12/2026, ADR-0001 phụ lục M19; trước đó chỉ Claude Code): cả hai làm spec, code, test, review, tài liệu theo cùng luật của file này. Neon là Gemini 4 Neon trong Antigravity, `agy` bản gốc. **Model và effort do Owner chọn từng phiên** (ADR-0001 phụ lục M1) — không ghim trong repo. **Subagent / Agent tool / Workflow được phép** (Owner quyết 17/10/2026, ADR-0001 phụ lục M8; trước đó bị chặn). Mặc định làm trong phiên chính; chạy Workflow / subagent khi Owner bật (`ultracode`, hoặc bảo rõ). Cổng G1–G8, quy trình một task, review phiên sạch giữ nguyên.
- Tự động trong mọi task; **dừng và hỏi Owner** ở các cổng:
  - **G1** kế hoạch/ADR · **G2** golden examples + mô hình dữ liệu · **G3** mockup UI
  - **G4** dependency lớn / công cụ / dịch vụ mới / bất cứ thứ gì tốn tiền
  - **G5** prompt + guardrail AI · **G6** lưu API key / bảo mật · **G7** merge cuối milestone + phát hành exe
  - **G8** task vẫn lỗi sau 2 vòng tự sửa, hoặc spec mâu thuẫn
- **Pipeline `auto-issues`** (Owner quyết 01/11/2026, ADR-0001 phụ lục M11): Owner gõ `/goal` ở một phiên điều phối mở tại checkout chính. Phiên này chạy hàng đợi Issue qua 3 phiên con thật (Owner quyết 05/12/2026, phụ lục M18; trước đó 4 phiên): `coding-ses` ở checkout chính (làm Issue, sửa theo CI / review, push PR), `review-ses` ở worktree `Project-2C-review` (review), `docs-ses` (cuối đợt: gom sổ, tạo Issue, một PR sổ trong worktree riêng, M23); mỗi việc mới bắt đầu ở context sạch, việc tiếp của cùng PR quay về phiên đang giữ nó. Trong pipeline, phiên điều phối merge PR mọi mức (`merge-pr --owner`) và lặp review tới PASS không trần. G1–G7 và spec mâu thuẫn vẫn dừng để hỏi Owner. Chi tiết: skill `.claude/skills/auto-issues/`.
- **Pipeline `agy-issues` của Neon** (ADR-0001 phụ lục M19, M22; G6 duyệt "kèm luật chặn"): chạy hàng đợi Issue như `auto-issues`, nhưng reviewer chính là conversation `review-agy` mới (không phải conversation đã viết code), đăng `REVIEW:`, và từ M22 (T-657 #1991) phiên điều phối chạy song song GPT qua `node tools/neon-review.mjs start <N> --reviewer gpt` (model/effort đọc từ `~\.codex\config.toml`, M1) làm người review thứ hai trên mọi PR code, chờ **REVIEW cuối** (`GPT: đã kiểm REVIEW-GPT …` hoặc `Phát hiện: 0`). Như M11, merge mọi mức và lặp review tới PASS không trần; thân PR ghi `Phiên code: … (agy-issues)`. Conversation con chạy không `--sandbox`, dùng `gh` / `git push` của Owner, kèm luật deny ghim ở mọi lần chạy (không `gh pr merge` gõ thẳng, không ghi file trong rào "không tự sửa", kể cả gốc Neon và gốc GPT). Hai pipeline không chạy cùng lúc. Skill và dựng máy: `.agents/skills/agy-issues/SKILL.md`, `docs/setup/agy-issues.md`.
- **Codex chỉ review độc lập khi đóng phase** (Owner quyết 30/09/2026, ADR-0001 phụ lục M2): Owner chạy, Codex không viết code, không review PR task (trừ GPT tạm thay Neon ở `auto-issues`, M20, và chạy song song làm người review thứ hai ở `agy-issues`, M22). Báo cáo của Codex là dữ liệu tham khảo, bổ sung chứ không thay review phiên sạch — Claude kiểm lại từng phát hiện trên code, phân loại rồi mới tạo Issue / sửa. Báo cáo gốc của mọi review đóng phase (Claude + Codex) lưu nguyên văn ở `docs/reviews/raw/<yyyy-mm-dd>/` qua PR docs, không để ngoài repo; bản tổng hợp ở `docs/reviews/`.
- **Neon thay Codex ở review đóng phase** (Owner quyết 01/12/2026, ADR-0001 phụ lục M16; bài thử chạy lại lượt 6: `docs/reviews/2026-12-01-thu-neon-chay-lai-luot-6.md`): Gemini 4 Neon trong Antigravity IDE, cùng điều kiện như Codex ở M2 (Owner chạy, chỉ đọc, Claude kiểm từng phát hiện và chốt mức, báo cáo gốc ở `docs/reviews/raw/<ngày>/neon/`). Chạy trong thư mục riêng ngoài repo (repo tới đúng SHA ghim, không remote), quyền Auto, luật không mạng / chỉ đọc nằm trong prompt, tự khai cuối gói. Phiên Antigravity chạy Neon review đóng phase không bao giờ mở checkout chính hay worktree review; Neon làm task (M19) thì làm ở đó theo cùng luật như Claude.
- **Neon review song song từng PR code của `auto-issues`** (Owner duyệt G1 + G4 ngày 01/12/2026, duyệt bản sửa 02/12/2026, ADR-0001 phụ lục M17; bài thử: `docs/reviews/2026-12-01-thu-neon-review-pr.md`; cấu hình chạy Owner duyệt ở G6 ngày 02–03/12/2026 trên #1648; **có hiệu lực từ PR của T-551 #1649**): ở mỗi head mới của PR code, phiên điều phối chạy `node tools/neon-review.mjs start|status|stop` (dựng máy: `docs/setup/neon-review.md`), mỗi lúc một lần chạy trên máy, cùng lúc với review của Claude và CI. Lệnh chạy `agy` bản gốc ở tiến trình nền, cờ và luật chặn ghim trong code, rồi đăng báo cáo `REVIEW-NEON:` lên PR; không gì trong pipeline gọi `agy` trực tiếp. PR chỉ docs và PR sổ không có Neon. **Phiên điều phối luôn chờ đủ `REVIEW:` của Claude và báo cáo `REVIEW-NEON:` của cùng head** (không trần; hết hạn mức thì chờ, lỗi không tự hết thì dừng, hỏi Owner; pipeline chỉ chạy ở máy đã dựng Neon). Báo cáo có phát hiện thì phiên review đã đăng REVIEW đó kiểm từng mục trên code, chốt mức và đăng **REVIEW cuối** (dòng `Neon: đã kiểm …`); phiên điều phối chỉ quyết bước tiếp trên REVIEW cuối. Kết luận của Neon không tự quyết gì; siết thêm cấu hình chạy Neon là cổng G6 (Owner quyết 02/12/2026); `agy` phải là bản gốc.
- **GPT làm người review thứ hai** (ADR-0001 phụ lục M20, hiệu lực từ T-579 #1759; M22, hiệu lực từ T-657 #1991): GPT qua `codex exec` của Codex CLI bản gốc (≥ 0.175.0, gói ChatGPT Business của Owner, không mua credit). Ở `auto-issues`, GPT tạm thay Neon khi lần chạy Neon của head báo hết hạn mức với giờ mở lại cách quá 2 phút (biên ghim trong `tools/auto-wait-core.mjs`), hoặc khi Owner chọn GPT từ `/goal`. Ở `agy-issues` (M22), phiên điều phối chạy GPT song song với `review-agy` trên mọi PR code (hết hạn mức chờ không trần, lỗi dừng hỏi Owner, không fallback sang Neon). Mọi luật của M17 giữ nguyên với báo cáo `REVIEW-GPT:` và dòng `GPT: đã kiểm …` của REVIEW cuối; `merge-pr` chặn PR code của cả hai pipeline (`(auto-issues)` và `(agy-issues)`) khi chưa có REVIEW cuối. Lệnh và cờ ghim trong `tools/neon-review*`; model và mức suy luận đọc từ `~\.codex\config.toml` của Owner (M1), thiếu thì `gpt-6.2-sol` / `xhigh`. Sandbox của Codex chặn ghi ngoài thư mục chạy và mạng ngoài nhưng đọc được toàn máy: không dùng luật chặn đọc của Codex, bù bằng soát log lệnh và quét bí mật trước khi đăng. Codex vẫn không viết code.
- Không dùng OpenCode/Muse/Cursor/Codex để viết code (Gemini chỉ qua Neon trong Antigravity, M19), không dùng OpenCode/Muse/Cursor để review. OpenCode Go chỉ là AI runtime của sản phẩm.
- **Muse (Muse Code) review chỉ đọc ở review đóng Phase 6** như Codex (Owner quyết 11/10/2026, ADR-0001 phụ lục M4; 13/10 bỏ DeepSeek — phụ lục M5; 14/10 Muse dùng Spark 1.3, chạy trên Office Laptop — phụ lục M6): Owner chạy, không viết code; Claude phiên tổng hợp kiểm từng phát hiện và là nơi duy nhất ra kết luận phát hành. Chỉ lượt 1: **lượt 2 bỏ Muse**, chỉ Claude + Codex, máy chạy tùy, số đo so với mốc cùng máy (Owner quyết 17/10/2026, phụ lục M7). **Lượt 3** trước G7 (Owner quyết 19/10/2026, phụ lục M9): Claude + Codex, phần Claude mỗi gói một phiên sạch như lượt 2 (Owner đổi 20/10, thay Workflow; ultracode do Owner chọn từng phiên), sau tổng hợp sửa hết. **Lượt 4** trước G7 (Owner quyết 26–28/10/2026, phụ lục M10): deep review toàn bộ code, chỉ chạy khi mọi ghi chú OPEN của sổ đã sửa hết; Claude Opus 5.5 + Codex (GPT Sol 6.1) như lượt 3, thêm DeepSeek v4.1 Flash trong app desktop WorkBuddy, model gắn sẵn của gói WorkBuddy Pro (chỉ đọc; Owner đổi 28/10, thay OpenCode rồi DeepSeek Harness). **Lượt 5** trong G7 (Owner quyết 04/11/2026, phụ lục M12): ba bên như lượt 4, SHA ghim `main` lúc chuẩn bị, sau tổng hợp sửa hết rồi G7; DeepSeek chỉ dùng credit của gói WorkBuddy Pro. **Lượt 6**, lượt toàn bộ code cuối trước G7 (Owner quyết 06–07/11/2026, phụ lục M13): Claude + Codex + một agent trong app WorkBuddy (model Owner chọn); tiêu chí xong chốt trước (chỉ Medium trở lên và Low dữ liệu / an toàn ở ranh giới / guardrail AI chặn phát hành, thay "sửa hết"; phần còn lại vào sổ ghi chú, từ 12/11/2026 với nhãn đích và làm trước v1.0, phụ lục M14), đóng băng code tới phát hành. Owner tự đăng nhập / đăng xuất app; không phiên Claude nào đăng nhập, đọc, in hay lưu token.
- **Không còn so sánh với Project-2** (Owner quyết 11/10/2026: Project-2 dừng; ADR-0002 Superseded, `docs/COMPARISON.md` hết hiệu lực). Cách làm chỉ Claude Code giữ tới 06/12/2026 (ADR-0001 phụ lục M3); từ 17/10/2026 Claude được dùng subagent / Workflow (M8); từ 07/12/2026 Neon làm cùng Claude (M19), agent khác vẫn không viết code. Vẫn không mở, không copy gì từ `C:\workspace\Project-2`.

## Quy tắc Owner đã chốt

Memory của Claude chỉ nằm trên từng máy, nên quy tắc dùng chung cho cả hai máy ghi ở đây.

- **Nhãn UI hiểu theo nghĩa thường** (PR #163, 29/09): danh sách / bộ lọc / số đếm phải khớp đúng nghĩa của nhãn tiếng Việt (trước / sau / đã qua / sắp tới / hôm nay…) và dòng mẫu trong mockup. Ví dụ "Các lần hẹn trước" = hôm nay trở về trước, không gồm lịch tương lai. Kết quả trái nhãn là lỗi, không phải phương án để hỏi Owner. Chỉ hỏi khi nhãn và mockup thật sự mâu thuẫn.
- **Dữ liệu hiện là giả lập** (R2-02, 02/10): khi siết một luật mà dữ liệu cũ có thể vi phạm, áp luật ở mọi nơi (lệnh + kiểm khi nhập backup) và để Owner nạp lại dữ liệu giả lập. Không viết migration, cảnh báo hay UI để hiện / sửa dữ liệu cũ sai. Xem lại quy tắc này khi có đồng bộ Phase 6 hoặc dữ liệu khách hàng thật.
- **Một nơi cho mỗi quyết định** (ADR-0001 M21, M23):
  - Lời kể của một quyết định Owner (câu Owner nói, phương án bỏ, lý do) ở comment "Quyết định Owner (<dd/mm/yyyy>): …" của Issue hay PR liên quan; quyết định nói trong chat thì Claude đăng comment đó trước. Repo chỉ giữ luật: quy trình ở phụ lục ADR-0001; thiết kế ở ADR hay spec của vùng; quyết định sản phẩm, lịch phát hành thêm một dòng (≤ 300 ký tự, kèm link) ở `docs/PROJECT-STATE.md`.
  - Duyệt bảng Issue, thứ tự hàng đợi, nhãn sổ, cỡ PR: không ghi vào repo. Spec không giữ nhật ký đợt.
  - Spec, `CLAUDE.md`, rules và skill chỉ đổi phần luật hay bảng mà quyết định làm đổi. Nơi khác chỉ trỏ mã phụ lục, hay ngày kèm link comment quyết định.
  - Chữ mới ở file nạp mỗi phiên ghi luật đang hiệu lực kèm mã, không kể xuất xứ.
  - Không mở Issue riêng chỉ để ghi quyết định Owner: chỗ luật hay bảng đổi theo đi trong PR của Issue đầu tiên cần quyết định đó.
  - Phần RESOLVED của sổ ghi chú dời nguyên văn sang một file lưu trữ mới ở `docs/state/archive/` một lần khi đóng phase (PR docs có review).

## Nghi thức phiên (ADR-0003)

- **HANDOFF** (ADR-0003 phụ lục, #283) là **Issue ghim nhãn `handoff`** trên GitHub, không phải file trong git. Ghi xong là máy kia thấy ngay, không cần PR / review. Chỉ đọc / ghi qua `tools/handoff.mjs`: `read --out <file>` ghi kèm mốc phiên bản (`<file>.base.json`), lệnh ghi từ chối khi Issue đã đổi so với mốc đó (không đè bản của máy kia, kể cả khi phiên khác vừa đọc lại). Mỗi lần đọc lưu bản tạm trong thư mục git chung, chỉ dùng khi mất mạng. **Dưới 8.000 ký tự** (hook giới hạn 10.000; lệnh ghi chặn ở 9.000).
- **Mở phiên:** hook `SessionStart` (`.claude/hooks/handoff-context.mjs`) nạp HANDOFF từ Issue. Không đọc lại khi hook đã nạp (trừ khi hook báo lỗi / cắt / dùng bản tạm).
- **Bắt đầu phiên:** `/session-start` — pull, rồi `tools/status.mjs` tự in PR mở (head, `REVIEW` mới nhất + SHA, CI), Issue mở của milestone, worktree; kiểm toolchain. (Không đặt tên `/resume` vì trùng lệnh có sẵn của Claude Code.)
- **Kết thúc phiên / trước khi rời máy:** `/handoff` — cập nhật HANDOFF (đang làm gì, bước kế tiếp chính xác, việc chờ Owner), commit WIP + push nhánh code còn dở.
- **Giữa các task trên cùng máy:** không cần `/handoff` — PR đã merge / Issue đã đóng trên GitHub là trạng thái thật. Cập nhật HANDOFF khi rời máy / hết ngày, hoặc khi có điều GitHub chưa ghi mà phiên sau phải biết (quyết định Owner, việc chờ Owner, đổi thứ tự làm). Ghi chú review không chặn không vào HANDOFF và không mở PR sổ sau từng review: chúng nằm ở comment REVIEW tới lần gom cuối đợt pipeline (ADR-0001 M23). PR chỉ sửa đúng `docs/state/review-notes.md` **không cần review** (T-215), `node tools/merge-pr.mjs <N>` merge ngay; thêm bất kỳ file nào khác thì review như thường.
- GitHub là nguồn sự thật. Không để gì quan trọng chỉ nằm trên một máy. DB dev sinh lại bằng seed; API key nhập riêng từng máy.

## Quy trình một task (ADR-0001)

1. Mỗi task = 1 GitHub Issue (spec + test chấp nhận + file được phép sửa + nhãn `risk:low|med|high`), ≤ ~400 dòng code sản phẩm và ≤ ~800 dòng tổng diff kể cả test (không tính file sinh tự động — ADR-0001 phụ lục).
2. Nhánh `task/T-xxx-slug` từ `main` (hoặc từ nhánh phase đang mở). Đầu task chạy `node tools/notes-for.mjs <issue>`: ghi chú OPEN của `docs/state/review-notes.md` ở các file Issue cho sửa (T-261). Lệnh in cả ghi chú của PR đã merge mà sổ chưa có ("chưa vào sổ, PR #N"): xét như mục của sổ. Mỗi mục mang một **nhãn đích** (ADR-0001 M14, M23): task gộp mọi mục mang nhãn của mình, `[T-… #<issue>]`, cả mục không trùng file, và mục "Trùng file" mang nhãn `[khi sửa file]` (đều tính vào cỡ); mục "Trùng file" mang nhãn việc khác thì PR ghi "để lại → <nhãn>". Mục vượt cỡ hay cần cổng: để lại, PR ghi lý do và nhãn đích. Medium trở lên, và Low ở trục D, S, G: có Issue, làm trước v1.0. Luật nhãn ở đầu mục OPEN của sổ; tên đích ở spec `docs/design/phase-6-phan-hoi-dung-thu.md` §12.
3. TDD: test đỏ → code → test xanh. Chạy `pnpm verify` trước khi commit. Test chấp nhận trong Issue là seam đã thống nhất với Owner — không cần hỏi lại seam (skill `tdd`); chỉ hỏi khi cần seam ngoài Issue.
   - Phân vai hai skill TDD (ADR-0012 phụ lục 03/10): `tdd` là chuẩn (seam = test chấp nhận của Issue); `superpowers:test-driven-development` bổ sung kỷ luật đỏ → xanh. Refactor ngay trong vòng khi test còn xanh (Owner quyết 03/10, khác dòng "Refactoring is not part of the loop" của `tdd`). `tdd` nhắc `codebase-design` → bỏ qua (không cài); nhắc `code-review` → đọc là `review-pr`.
4. PR → CI Windows và **review ở phiên mới, context sạch** chạy song song (Owner quyết 25/11/2026, ADR-0001 phụ lục M15): review không chờ CI xanh; merge cần cả hai trên đúng head (CI xanh và `REVIEW: PASS`). Review bằng skill `review-pr` (ADR-0017): Owner gõ "review PR #N" → skill đọc nhãn `risk:*`, chọn mức: Spec + checklist + `code-review` (low: `high` · med: `max` · high: `max --max-findings all`; Owner quyết 21/10/2026; PR chỉ sửa docs không gọi `code-review`). Không gọi `code-review` trực tiếp; không dùng `--comment`/`--fix`/`ultra`.
   - Thân PR có mục **"Ghi chú OPEN liên quan"** (mẫu PR) theo `node tools/notes-for.mjs --diff`: mỗi mục "Trùng file" một dòng — đã sửa, hoặc để lại → <nhãn đích> + lý do. Thiếu dòng là mục chặn của review (Owner quyết 17/10/2026, T-261). PR code không chuyển mục của sổ: **một PR sổ ở cuối đợt pipeline** (không cần review; ADR-0001 M23) gom ghi chú mới bằng `node tools/notes-collect.mjs` và chuyển các mục "đã sửa" sang RESOLVED. PR làm tay ngoài đợt chờ lần gom kế.
   - **PR sửa phát hiện** (Issue có mục "Ngân sách": vấn đề deep review `DR6-*`, ghi chú của sổ; T-386): thân PR có ba mục "Test đỏ khi gỡ phần sửa", "Quét cùng mẫu", "Cỡ so ngân sách". Thiếu mục, hay mục không khớp diff, là mục chặn; cỡ vượt 1,5 lần ngân sách thì `REVIEW: CHANGES`, trừ khi thân PR trích câu Owner đồng ý. Review ghi cho mỗi ghi chú không chặn mức, trục và nhãn đích (M14, M23) theo khuôn mà lệnh gom đọc; Nit chỉ ở comment REVIEW, trừ Nit làm sai danh sách nghiệm thu (skill `review-pr` §3.A, §4).
   - Review chạy trong worktree cố định `C:\workspace\Project-2C-review`, ngoài checkout chính (detached HEAD ở đúng SHA đang review, chỉ đọc, không commit). Code chỉ làm ở checkout chính hoặc worktree của task. Review hai PR song song → phiên thứ hai dùng `C:\workspace\Project-2C-review-2` (mỗi worktree review chỉ một phiên tại một thời điểm). Chi tiết: skill `review-pr` §0.
   - **PR code của pipeline `auto-issues` và `agy-issues`** (ADR-0001 phụ lục M17, hiệu lực từ T-551; M20, hiệu lực từ T-579; M22, hiệu lực từ T-657): người review thứ hai review mỗi head song song với review phiên sạch và CI — ở `auto-issues` là Neon (hay GPT khi Neon hết hạn mức quá 2 phút, hoặc khi Owner chọn GPT từ `/goal`), ở `agy-issues` là GPT (`--reviewer gpt`). REVIEW của phiên review pipeline có dòng `Neon:` hay `GPT:` ở đoạn mở đầu; merge cần **REVIEW cuối** của head: REVIEW ghi ``<tên>: đã kiểm <nhãn> …`` (`Neon: đã kiểm REVIEW-NEON …`, `GPT: đã kiểm REVIEW-GPT …`) sau khi kiểm báo cáo của head (`REVIEW-NEON:` hay `REVIEW-GPT:`, comment mới nhất), hay REVIEW của head khi báo cáo đó ghi `Phát hiện: 0`. `merge-pr` chặn PR có dòng `Phiên code: … (auto-issues)` hoặc `(agy-issues)` khi `REVIEW: PASS` mới nhất chưa là REVIEW cuối; `pr-status` có dòng `second`. PR ngoài pipeline, PR chỉ docs và PR sổ không đổi. Chi tiết: skill `auto-issues` §2, `agy-issues` §2, `review-pr` §4, §5.
5. `risk:low` + CI xanh + review đạt → Claude tự merge (squash; `--merge` khi có PR khác xếp chồng lên nhánh này, để giữ lịch sử commit). Ngược lại chờ Owner. Sửa tối đa 2 vòng, sau đó G8. Trong pipeline `auto-issues`: merge mọi mức, lặp review không trần (ADR-0001 M11).
   - **Merge luôn bằng `node tools/merge-pr.mjs <N>`** (`--merge` khi xếp chồng, `--owner` khi Owner bảo merge PR `risk:med`/`high`, `--dry-run` để xem trước): lệnh kiểm mọi điều kiện dưới, merge, rồi dọn nhánh. Xem nhanh trạng thái một PR: `node tools/pr-status.mjs <N>`.
   - Trước mọi lần merge: `headRefOid` của PR phải trùng SHA ghi trong `REVIEW: PASS` mới nhất; head đổi sau PASS → review lại ở phiên sạch. Ngoại lệ duy nhất: PR chỉ sửa `docs/state/review-notes.md` (không cần REVIEW, `merge-pr` tự nhận ra). Phiên review không commit (skill `review-pr` §5, P-1).
   - `main` được bảo vệ hai lớp: ruleset `protect-main` trên GitHub (bắt buộc qua PR, cấm force-push và xóa nhánh; không bắt buộc status check vì PR docs-only không chạy CI; bật 28/09/2026 khi repo đã public) và hook `.githooks/pre-push` chặn push thẳng lên `main` (bootstrap đặt `core.hooksPath`). Không bật auto-merge. Việc "CI xanh mới merge" không do server ép, nên Claude phải tự tuân thủ. **Không bao giờ** dùng `--no-verify` hay merge PR code khi CI chưa xanh.
   - **Dọn nhánh ngay sau mỗi lần merge** (Owner quyết định 28/09/2026), cả khi Claude merge lẫn khi Owner bảo merge, không cần hỏi lại: `merge-pr.mjs` tự làm (các bước chi tiết ở đầu file). Lệnh báo thay vì làm khi gặp thay đổi chưa commit, PR khác xếp chồng, hay nhánh / worktree không ở đúng SHA vừa merge (có thể có commit chưa push) → báo Owner. Nhánh của PR cùng task đã đóng không merge (hướng làm bị thay thế) → tự xóa cả remote lẫn local.
   - CI (`.github/workflows/ci.yml`, ADR-0015; chi tiết ở `.claude/rules/ci.md`): PR chỉ đụng `docs/**` / `**/*.md` không chạy CI và merge được không cần CI, trừ `CLAUDE.md` của các package (có khối codemap, `pnpm verify` kiểm), ba tài liệu G5 `docs/design/phase-5-prompts.md`, `docs/design/phase-6-ai-tieng-anh.md`, `docs/golden/ai-eval.md` (test so nguyên văn), `docs/design/mockups/ui2.css` (test so khối B với `tokens.css`) và `docs/design/mockups/ui2.js` (ca thẻ số dòng quét chú thích) tính là code (`CODE_DOCS` trong `tools/pr-core.mjs`); PR code chạy Verify + e2e. `merge-pr` chặn PR code khi `main` có commit code sau bản `main` mà CI đã test (notice `Tested base` của job Verify, Re-run giữ nguyên bản đó; danh sách commit đó đọc đủ mọi trang, đọc thiếu cũng chặn): `gh pr update-branch <N>` → CI và review lại head mới, song song (M15). CI không ghi notice này (chạy trước #642) → `gh pr close <N>` + `gh pr reopen <N>`.
     - Nhãn `build-exe` và `build-mac` **bắt buộc** khi PR đụng `apps/desktop/src-tauri/**`, Cargo, `rust-toolchain.toml`, `package.json`, `pnpm-lock.yaml` hoặc cấu hình build (`vite.config.*`, `tauri.conf.json`); riêng `build-mac` cả khi PR đụng `.github/workflows/macos.yml` (ADR-0019 §8). `merge-pr` suy từ danh sách file và chặn khi thiếu nhãn; PR có `build-mac` thì cần run `macos.yml` xanh trên đúng head (chỉ có run bị bỏ qua hay chưa có run thì chặn). Gắn lúc tạo (`gh pr create --label build-exe --label build-mac`); gắn `build-mac` sau thì `macos.yml` build ngay, còn gắn `build-exe` sau thì CI không chạy lại: push thêm hoặc `gh pr close` + `gh pr reopen` (đóng / mở lại không build lại bản Mac).
6. Mỗi task một phiên mới (hoặc `/clear`).

## Skills được phép (ADR-0012)

- Superpowers: `brainstorming`, `writing-plans`, `executing-plans` (inline), `test-driven-development`, `systematic-debugging`, `verification-before-completion`.
- Khi Owner bật subagent (ADR-0001 phụ lục M8): thêm `subagent-driven-development`, `dispatching-parallel-agents`; chưa bật thì skill gợi ý subagent → làm inline.
- Không dùng: `requesting-code-review` (review qua `review-pr`), `using-git-worktrees` (worktree theo quy ước ở mục Quy trình).
- Project skills (`.claude/skills/`): `grill-me`/`grilling`, `to-spec`, `to-tickets`, `tdd`, `setup-matt-pocock-skills`, `review-pr` (2C tự viết, ADR-0017), `auto-issues` (2C tự viết, ADR-0001 M11).
- `code-review` có sẵn của Claude Code: chỉ gọi từ trong `review-pr` (mọi mức, trừ PR chỉ sửa docs).

## Agent skills

### Issue tracker

GitHub Issues của `AlexH-AI/Project-2C`, theo mẫu Task, nhãn `type:task` + `risk:*`, milestone theo phase. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `CONTEXT.md` ở gốc (từ điển thuật ngữ nghiệp vụ) + ADR ở `docs/decisions/`. See `docs/agents/domain.md`.

## Kiến trúc (ADR-0005, ADR-0006)

```
apps/desktop/      Tauri 2 shell + React UI
packages/domain/   TS thuần — không import package nào khác
packages/db/       Drizzle schema, migrations, repositories; adapter Tauri SQLite + sql.js; seed
packages/ui/       design tokens + components
packages/ai/       zod schema output, adapter (Mock, OpenCode Go), prompt có version, validator — chỉ phụ thuộc domain + zod
tools/             bootstrap, session-start/end, status.mjs, handoff.mjs, notes-for.mjs (+ unit test)
e2e/               Playwright (chạy trên bản build web)
```

- Mốc hay tìm: mỗi package có `CLAUDE.md` riêng (tự nạp khi đọc file trong thư mục đó): vai trò, ranh giới, file hay tìm và **bản đồ export / route sinh tự động** (`pnpm codemap`; `pnpm verify` báo đỏ khi lệch code). Spec theo phase `docs/design/`, mockup `docs/design/mockups/`.

- Ranh giới module kiểm tra bằng `dependency-cruiser` (`pnpm lint:deps`). `domain` không phụ thuộc gì.
- Tiền, ngày, chỉ số: chỉ dùng hàm chuẩn trong `packages/domain`. Không tự parse/format rải rác.
- Mọi chuỗi UI qua i18n, hai ngôn ngữ (ADR-0018): khóa ở `vi.ts` kèm English ở `en.ts` theo bảng thuật ngữ của `CONTEXT.md` (thuật ngữ ngành giữ nguyên theo bảng đó). Không chuỗi UI cứng. Chi tiết: `.claude/rules/i18n-ui.md`.
- Không thêm dependency ngoài danh sách đã duyệt trong ADR-0005 mà không qua G4.

## Lệnh

| Lệnh | Việc |
|---|---|
| `pnpm install` | Cài dependency (pnpm qua corepack, phiên bản ghim trong `package.json`) |
| `pnpm verify` | lint + typecheck + unit + ranh giới module — **bắt buộc xanh trước commit** |
| `pnpm test` | Unit test (Vitest) |
| `pnpm e2e` | E2E Playwright trên bản build web, dùng Microsoft Edge có sẵn |
| `pnpm dev:web` | UI trên Vite, không cần Tauri |
| `pnpm dev` | App Tauri |
| `pnpm verify:rust` | `cargo fmt --check` + clippy (`-D warnings`) + `cargo test` của `src-tauri` — chạy khi sửa Rust (cần Rust; CI chạy trong job build exe) |
| `pnpm build:exe` | Build exe chạy thẳng `project2c.exe` (chế độ portable khi có `Project2C-data\` cạnh exe) |
| `pnpm build:installer` | Build exe và file cài NSIS theo người dùng, bản phát hành Windows (ADR-0019 §5); CI build bằng lệnh này |
| `tools/bootstrap.ps1` | Cài/kiểm tra toolchain trên máy mới (idempotent) |

## Quy ước

- Commit: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`), tiếng Anh.
- Tài liệu dự án: tiếng Việt. Code, tên biến, comment: tiếng Anh.
- File theo LF (`.gitattributes`), trừ `.ps1/.cmd` dùng CRLF.
- Script PowerShell: `$ErrorActionPreference = 'Stop'` **không** bắt lỗi lệnh native (`git`, `pnpm`, `rustup`, `winget`…). Sau mỗi lệnh native có tác dụng phụ phải kiểm `$LASTEXITCODE` (hoặc bọc qua hàm helper throw khi ≠ 0) trước khi báo thành công.
- Cuối mỗi phase ghi `docs/metrics/phase-<N>.md` theo `docs/metrics/README.md`.

## Môi trường Windows và 2 máy

Owner làm ở Home PC (`DESKTOP-KDURKJP`) và Office Laptop (`D13_THINKPAD`). Dựng máy mới: `docs/setup/office-laptop.md`.

- **Phiên song song** có thể chạy trên cùng checkout: commit theo pathspec, không `git add -A`.
- **pnpm:** ở máy không có quyền admin, shim nằm ở `%APPDATA%\npm` và lỗi trong Git Bash → chạy pnpm từ PowerShell. Terminal mở trước khi chạy bootstrap chưa có PATH mới → mở terminal mới.
- **Script tạm:** dùng `node` (`node -e` / file `.mjs` trong scratchpad). `python3` là stub WindowsApps (có thể treo phiên), không dùng.
- **Sửa file:** dùng công cụ Edit/Write. Chuỗi có `\` (đường dẫn Windows, regex) đi qua heredoc Bash dễ bị hỏng; heredoc dài dễ lỗi `unexpected EOF`.
- **gh:** `gh pr view <n> --comments` và `--json` không dùng chung được → `gh pr view <n> --json comments --jq …`. Nội dung dài (body PR / Issue / comment) ghi ra file rồi `--body-file`.
- **PR xếp chồng:** đổi base (`gh pr edit --base main`) **không** tự chạy lại CI (workflow nghe `opened/synchronize/reopened`) → `gh pr close <n>` + `gh pr reopen <n>` rồi mới merge.
- **Không đồng bộ giữa 2 máy:** memory của Claude, lịch sử hội thoại, DB dev (sinh lại bằng seed), API key. Điều gì phiên ở máy kia phải biết → ghi vào repo (`CLAUDE.md`, ADR, `docs/`) rồi push, hoặc vào HANDOFF (Issue ghim). Cả hai máy cần `gh` đã `gh auth login` (bootstrap kiểm).
