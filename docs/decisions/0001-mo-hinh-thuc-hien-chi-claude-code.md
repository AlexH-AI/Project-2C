# ADR-0001: Mô hình thực hiện — chỉ Claude Code, không subagent (bỏ "không subagent" từ 17/10/2026 — phụ lục M8; bỏ "chỉ Claude Code" từ 07/12/2026, Claude Code và Neon — phụ lục M19)

- **Trạng thái:** Accepted (G1)
- **Ngày:** 2026-09-26
- **Nguồn:** `docs/PROJECT-PLAN.md` §0, §3, §4.1, §7.2 (C1, C3, C4, C8); Q14
- **Commit / PR:** `20e9c5e` (bootstrap) · PR: —

## Bối cảnh

Project-2C là nhánh đối chứng của Project-2: cùng yêu cầu sản phẩm, chỉ khác cách thực hiện. Biến được kiểm soát chính là "ai viết và review code".

## Quyết định

1. Mọi việc (spec, code, test, review, tài liệu) do **Claude Code** làm, trong phiên chính (C1, C3; từ 17/10/2026 thêm subagent / Workflow khi Owner bật — phụ lục M8). Model và effort do Owner chọn cho từng phiên (phụ lục M1; trước 29/09/2026: Opus 5.5, effort medium).
2. **Không subagent / Agent tool** (bỏ từ 17/10/2026 — phụ lục M8), không agent ngoài Claude viết code. OpenCode, Muse Code, Cursor, Codex không dùng cho phát triển. Ngoại lệ duy nhất: **Codex review độc lập khi đóng phase** (phụ lục M2, từ 30/09/2026).
3. Claude làm tự động trong mọi task, **chỉ dừng ở cổng Owner G1–G8** (C4):

   | Cổng | Khi nào |
   |---|---|
   | G1 | Chấp thuận kế hoạch / ADR |
   | G2 | Chốt định nghĩa chỉ số (golden examples) và mô hình dữ liệu |
   | G3 | Duyệt hướng UI (mockup dark mode) |
   | G4 | Thêm dependency lớn, công cụ, dịch vụ mới; bất cứ thứ gì tốn tiền |
   | G5 | Prompt / chính sách guardrail AI và bộ output mẫu |
   | G6 | Lưu trữ API key / bảo mật |
   | G7 | Merge kết thúc milestone + phát hành exe |
   | G8 | Task vẫn lỗi sau 2 vòng tự sửa, hoặc spec mâu thuẫn |

4. Task `risk:low` được **auto-merge** khi CI xanh + review đạt (Q14). Mỗi milestone có báo cáo tổng hợp các merge.
5. Quy trình một task: Issue (spec + test chấp nhận) → nhánh `task/T-xxx` → TDD → `pnpm verify` → PR → CI Windows → **review ở phiên mới, context sạch** (chỉ spec + diff, theo checklist) → merge / sửa (tối đa 2 vòng) / ESCALATE (G8).
6. Mỗi task một phiên mới (hoặc `/clear`); task ≤ ~400 dòng diff.
7. Hạn mức dùng và thời gian chờ do Owner tự cân đối (C8).

## Phương án đã cân nhắc

- **Đa agent (Opus điều phối + agent khác làm task)** — là thiết kế của Project-2; loại cho 2C vì đó chính là biến đối chứng.
- **Claude + subagent** — loại: làm mờ ranh giới "một agent", khó so sánh công bằng.

## Lý do

Nhất quán kiến trúc/phong cách, không chi phí điều phối, không lỗi bàn giao giữa agent; tạo đường cơ sở sạch để so sánh với Project-2.

## Hệ quả

- **Context rot** → task nhỏ, một phiên mỗi task, đầu vào là Issue + HANDOFF (từ 03/10/2026 là Issue ghim nhãn `handoff`, không còn là `docs/state/HANDOFF.md` — ADR-0003 phụ lục, #283).
- **Điểm mù tự review** → review ở phiên riêng + checklist `docs/process/REVIEW-CHECKLIST.md` (Phase 1); CI, test chấp nhận và `dependency-cruiser` là trọng tài khách quan.
- `CLAUDE.md` là nguồn quy tắc duy nhất (không cần `AGENTS.md`) và ghi rõ cấm subagent. Chặn cứng Agent tool bằng `permissions.deny` trong `.claude/settings.json` (xem ADR-0012).
- Không cần `dispatch.ps1` hay worktree song song: làm tuần tự từng task.

## Phụ lục — ngưỡng cỡ task (P1 — Accepted G1, Owner duyệt 26/09/2026 · PR #58)

Mục 6 "task ≤ ~400 dòng diff" đổi thành: **≤ ~400 dòng code sản phẩm** (không tính test) và **≤ ~800 dòng tổng diff** kể cả test. Không tính file sinh tự động: lockfile, migration SQL, snapshot drizzle-kit, bảng dữ liệu tĩnh của seed; PR phải liệt kê các file không tính. Lý do: phần cần review kỹ giữ mức cũ, chỉ nới cho test (Phase 3 có nhiều test tầng DB). Nguồn: `docs/design/phase-3-du-lieu.md` §1 (P1).

## Phụ lục — model và effort do Owner chọn (M1 — Accepted G1, Owner quyết 29/09/2026)

Mục 1 bỏ ràng buộc "Opus 5.5, effort medium": **model và effort do Owner tự chọn cho từng phiên** trong app Claude Code; repo không ghim model hay effort. Các ràng buộc khác giữ nguyên: chỉ Claude Code, không subagent / Agent tool, cổng G1–G8, review ở phiên riêng. Lý do: Owner muốn dùng model mới ngay khi ra mà không phải sửa ADR mỗi lần, và tự cân đối chất lượng / hạn mức (C8).

## Phụ lục — Codex review độc lập khi đóng phase (M2 — Accepted G1, Owner quyết 30/09/2026 · Issue #198)

Mục 2 thêm một ngoại lệ: **Codex được tham gia review độc lập khi đóng phase** để tăng chất lượng 2C. Codex **không viết code** và không review PR task — Claude Code vẫn làm 100% spec, code, test, review task, tài liệu. OpenCode (CLI), Muse Code, Cursor vẫn không dùng; không subagent / Agent tool, cổng G1–G8 và quy trình một task (mục 5) giữ nguyên.

Lý do: trước khi đóng Phase 3, Owner muốn một big review độc lập từ ngoài Claude (Codex Astra) cho Phase 1→3 — bù điểm mù tự review (xem Hệ quả). Review ngoài bằng Codex từng tìm ra lỗi mất dữ liệu ở PR #87 (ADR-0017 Bối cảnh).

Hệ quả:

- Owner chạy Codex (ngoài repo) trên `main` trước khi đóng phase (cổng G7), gửi báo cáo cho Claude.
- Review của Codex **bổ sung**, không thay review phiên sạch của `review-pr`. Báo cáo của Codex là dữ liệu tham khảo: Claude kiểm lại từng phát hiện trên code, phân loại (đúng / đã biết / sai) rồi mới tạo Issue; việc sửa do Claude làm theo quy trình task bình thường.

## Phụ lục — đổi lý do: từ "nhánh đối chứng" sang "đã chứng minh hiệu quả" (M3 — Accepted G1, Owner quyết 11/10/2026)

Owner bỏ mục đích so sánh với Project-2 (Project-2 dừng; ADR-0002 Superseded, `docs/COMPARISON.md` hết hiệu lực). **Cách làm giữ nguyên:** chỉ Claude Code viết code, không subagent / Agent tool, cổng G1–G8, quy trình một task, review phiên sạch. Chỉ đổi lý do: không còn là "biến đối chứng" (Bối cảnh, Phương án, Lý do ở trên chỉ còn giá trị lịch sử), mà vì mô hình chỉ Claude Code đã cho kết quả tốt và ổn định qua Phase 1–5, nên giữ tới v1.0. Thử mô hình đa agent ở project mới, không ở 2C.

## Phụ lục — DeepSeek và Muse review chỉ đọc khi đóng Phase 6 (M4 — Accepted G1, Owner quyết 11/10/2026)

Mở rộng M2 cho review đóng Phase 6 (2 lượt deep review Phase 1–6, `docs/design/phase-6-hoan-thien.md` §6): ngoài Codex, **DeepSeek (OpenCode) và Muse Spark (Muse Code)** tham gia review độc lập. Cùng điều kiện như Codex: Owner chạy, chỉ đọc, không viết code vào repo, không review PR task; báo cáo là dữ liệu tham khảo, Claude kiểm lại từng phát hiện trên code; kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude (đánh giá 10/10: hai model này chính xác nhưng phủ hẹp, đã bỏ sót 2 lỗi Medium — `docs/reviews/2026-10-10-danh-gia-deepseek-muse.md`). OpenCode / Muse vẫn không dùng để phát triển.

## Phụ lục — đổi bên review đóng Phase 6: bỏ DeepSeek, Muse dùng Muse Wonder (M5 — Accepted G1, Owner quyết 13/10/2026 · Issue #562)

Sửa M4. **Bỏ DeepSeek v4.1 Flash (OpenCode)** khỏi review đóng Phase 6: chỉ số benchmark trí tuệ không đủ cao cho deep review toàn codebase. **Muse dùng model Muse Wonder** (`muse-wonder-1.0`, mới ra, benchmark cao hơn Muse Spark 1.3). Review đóng Phase 6 còn ba bên — Claude, Codex, Muse Wonder — mỗi lượt 6 gói × 3 = 18 báo cáo (`docs/process/deep-review-phase-1-6.md`). Mọi điều kiện khác của M2 / M4 giữ nguyên: Owner chạy, chỉ đọc, không viết code, báo cáo là dữ liệu tham khảo, kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude. OpenCode vẫn là AI runtime của sản phẩm (model mặc định của app không đổi).

Muse chạy không hỏi duyệt (`--yolo`, Owner chọn 13/10): vẫn chỉ đọc theo prompt; ACL chặn thư mục báo cáo của bên khác, `git status` mỗi gói và quét log phiên thay cho sandbox (`docs/process/deep-review-phase-1-6.md` §7.1).

## Phụ lục — Muse dùng lại Muse Spark 1.3 (M6 — Accepted G1, Owner quyết 14/10/2026)

Sửa M5 phần model. Home PC (máy có Muse Code 1.4.6 và Muse Wonder) không truy cập được, nên deep review Phase 1–6 chạy trên Office Laptop với **Muse Spark 1.3** có sẵn (`muse-spark-1.3-contributor`, Muse Code 1.3.0, mức `max`, như Phase 5). Review vẫn ba bên — Claude, Codex, Muse — 18 báo cáo mỗi lượt; mọi điều kiện khác của M2 / M4 / M5 giữ nguyên (bỏ DeepSeek, `--yolo`, chỉ đọc, kết luận phát hành chỉ từ phiên tổng hợp của Claude).

## Phụ lục — lượt 2 review đóng Phase 6 bỏ Muse, máy chạy tùy (M7 — Accepted G1, Owner quyết 17/10/2026 · PR #647)

Sửa M4–M6 cho **lượt 2** của deep review Phase 1–6 (T-224 #564). **Bỏ Muse**: lượt 2 chỉ còn hai bên — Claude, Codex — 6 gói × 2 = 12 báo cáo, chạy một đợt (hai bên song song; không ACL, không đợt Muse riêng). **Máy chạy tùy** (Office Laptop hay Home PC), miễn đủ số lượt; số đo hiệu năng chỉ so với mốc đo trên **cùng máy** (laptop: số đo nền T-219 và số lượt 1 của laptop; Home PC: số lượt 1 của Home PC và ngưỡng `docs/metrics/phase-6.md`) — chi tiết ở `docs/process/deep-review-phase-1-6.md` §L2.1, §L2.6, §L2.11. Mọi điều kiện khác của M2 giữ nguyên với Codex: Owner chạy, chỉ đọc, không viết code, báo cáo là dữ liệu tham khảo, kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude.

M4–M6 giữ làm lịch sử: lượt 1 (14–15/10/2026) đã chạy ba bên Claude, Codex, Muse Spark 1.3 trên hai máy. Muse Code / OpenCode vẫn không dùng để phát triển; OpenCode vẫn là AI runtime của sản phẩm.

## Phụ lục — cho phép subagent / Workflow (M8 — Accepted G1, Owner quyết 17/10/2026 · Issue #671)

Sửa mục 1, mục 2 và phần "không subagent / Agent tool" của M1–M3. **Claude được dùng subagent (Agent tool) và Workflow nhiều agent** (chế độ `ultracode` của Claude Code). Bỏ `permissions.deny: ["Agent"]` trong `.claude/settings.json`. Lý do: Owner muốn dùng ultracode cho việc cần phủ rộng hoặc kiểm chéo (review, rà soát, sửa hàng loạt); subagent cũng là Claude nên mô hình "chỉ Claude Code viết code" không đổi.

- **Mặc định vẫn làm trong phiên chính.** Workflow / subagent chạy khi Owner bật (từ khóa `ultracode`, hoặc bảo rõ) — Owner tự cân đối hạn mức (C8).
- **Giữ nguyên:** agent ngoài Claude (Codex, Muse Code, OpenCode, Cursor) không viết code; Codex review khi đóng phase theo M2 / M7; cổng G1–G8; quy trình một task (mục 5, P1); review phiên sạch bằng `review-pr` (ADR-0017); merge qua `tools/merge-pr.mjs`.
- Subagent ghi file song song: mỗi agent một worktree (`isolation: "worktree"`, nằm ở `.claude/worktrees/`); thư mục này được `eslint` và `.gitignore` bỏ qua nên `pnpm verify` của checkout chính không quét bản sao (khác worktree review của ADR-0017 phụ lục mục 2, vẫn đặt ngoài repo). Commit theo pathspec như phiên song song.
- Chỉ phần "không subagent / Agent tool" của mục 1, mục 2 và M1–M3, "Phương án đã cân nhắc" (Claude + subagent) và Hệ quả "chặn cứng Agent tool" còn giá trị lịch sử; phần còn lại của các mục đó giữ nguyên. ADR-0012 quyết định 1, 3 và ADR-0017 mục 5 sửa theo phụ lục này.

## Phụ lục — lượt 3 review đóng Phase 6, phần Claude chạy bằng Workflow (M9 — Accepted G1, Owner quyết 19/10/2026 · Issue #713)

Thêm **lượt 3** của deep review Phase 1–6 trước G7 (spec Phase 6 §6 cũ chỉ có hai lượt; tổng hợp lượt 2 §8.1 và `PROJECT-STATE` 17/10 ghi "không có lượt 3"). Owner chốt 19/10/2026: hai bên **Claude và Codex** như M7 (6 gói × 2 = 12 báo cáo, một đợt); **phạm vi đủ 6 gói** như lượt 2 (kiểm phần đã sửa sau lượt 2 + lỗi / edge case mới trên toàn bộ phạm vi gói); sau tổng hợp **sửa hết**, rồi G7.

**Phần Claude chạy bằng Workflow** (M8): Owner mở một phiên ở worktree review và chạy script của kế hoạch; mỗi gói là **một subagent context sạch**, chạy tuần tự A → F với cùng prompt như một phiên sạch của lượt 1–2, nên Owner không phải mở 6 phiên. Subagent cũng là Claude và bắt đầu với context trống, nên điều kiện "context sạch mỗi gói" vẫn giữ (spec §6.1, hàng Claude: lượt 1–2 mỗi gói một phiên sạch, lượt 3 mỗi gói một subagent). Kiểm độc lập bằng log quét thêm transcript của từng subagent (`docs/process/deep-review-phase-1-6.md` §L3). Codex vẫn theo M2 / M7: Owner chạy, chỉ đọc, không viết code. Kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude (#714).

*Sửa 20/10/2026 (Owner, trước khi chạy):* phần Claude chạy **như lượt 2**, mỗi gói một phiên sạch Owner mở với tin nhắn một dòng, thay cho một phiên điều phối chạy Workflow A → F. Lý do: Owner không muốn subagent chạy liền A → F trong một lần, context dài và có thể bị nén.

- Mức suy luận và ultracode do Owner chọn từng phiên (M1, M8). Phiên bật ultracode được dùng subagent / Workflow cho việc của chính gói đó; chỉ phiên chính ghi báo cáo. Lượt 3: chỉ gói A bật.
- Kiểm độc lập bằng log quét transcript của các phiên gói và của subagent (tổng hợp lượt 3 `docs/reviews/2026-10-21-deep-review-phase-1-6-luot-3-tong-hop.md` §10).
- Hàng Claude của spec §6.1 sửa theo.

## Phụ lục — lượt 4 review đóng Phase 6, trước G7 (M10 — Accepted G1, Owner quyết 26–28/10/2026 · Issue #854, #868, #880)

Thêm **lượt 4** của deep review Phase 1–6 trước G7; M9 coi lượt 3 là lượt cuối. Owner 26/10/2026: một vòng deep review toàn bộ code trước G7, sau khi các mục sổ ghi chú review làm được trước vòng này đã xong (T-305…T-308). Lý do: từ SHA ghim lượt 3 có ba đợt mà chưa lượt nào đọc trọn: đợt sửa lượt 3, đợt sửa sổ ghi chú review trước v1.0 (22 Issue, Owner 23/10) và T-305…T-308 (gồm đổi tên hiển thị sang Heritas L-CRM).

Owner 27/10/2026, bên review: "Vẫn là Claude Opus 5.5 và GPT Sol 6.1 làm deep review toàn bộ code base". Cùng ngày, khi xem bản nháp kế hoạch, Owner bổ sung bên thứ ba: "anh bổ sung kế hoạch review sẽ có thêm deepseek v4.1 flash".

- **Claude Opus 5.5:** như lượt 3 sau 20/10 (M9). Mỗi gói một phiên sạch Owner mở; mức suy luận và ultracode Owner chọn từng phiên (M1, M8). Phiên bật ultracode được dùng subagent / Workflow cho việc của gói; chỉ phiên chính ghi báo cáo.
- **Codex, model GPT Sol 6.1:** theo M2 / M7. Owner chạy, chỉ đọc, không viết code; báo cáo là dữ liệu tham khảo, Claude kiểm lại từng phát hiện trên code.
- **DeepSeek v4.1 Flash, trong app desktop WorkBuddy trên gói WorkBuddy Pro:** sửa M5 cho lượt 4 (M5 bỏ DeepSeek khỏi review đóng Phase 6 từ 13/10). Cùng điều kiện như Codex theo M2: Owner chạy, chỉ đọc, không viết code, báo cáo là dữ liệu tham khảo.
  - Bản 27/10 chạy qua OpenCode, trên hạn mức gói OpenCode Go. Owner đổi ngày 28/10, khi duyệt G1: "anh duyệt G1, nhưng lần review lượt 4 này với Deepseek sẽ không dùng opencode, mà dùng trực tiếp Deepseek API với deepseek harness". DSH là harness mã nguồn mở của DeepSeek, gọi DeepSeek API trực tiếp, trả theo mức dùng; G4 / G6 duyệt cùng ngày (#868).
  - Cùng ngày Owner đổi lần 2: "Chọn workbuddy pro" (#880), dùng model DeepSeek V4.1 Flash gắn sẵn của gói WorkBuddy Pro bản quốc tế (Tencent). Lý do, Owner nói cùng phiên: "Về tiêu chí gần với inference chính hãng có lẽ Tencent đáng tin hơn những bên khác và đó là lý do anh muốn sub"; gói còn tặng credit hằng ngày. Tài liệu Tencent không ghi model gắn sẵn chạy trên hạ tầng của DeepSeek hay của Tencent; Owner chấp nhận.
  - Bản đầu của lần đổi này chạy bằng CodeBuddy Code CLI. Sau khi tự kiểm, Owner làm rõ cùng ngày: "anh làm rõ lại quyết định, sẽ là workbuddy IDE vì codebuddy CLI không chọn được đúng model và context windows", tức app desktop WorkBuddy.
  - G4 / G6 duyệt ngày 28/10 (#880), thay lần duyệt cho DSH:
    - App desktop WorkBuddy bản quốc tế, ghi số bản; model bản 1017, context 1M, mức suy luận cao nhất chọn tay cho từng task.
    - Gói WorkBuddy Pro một tháng, trần 25 USD; đo credit ở phiên thử và sau gói A.
    - Owner tự đăng nhập / đăng xuất app; không phiên Claude nào đăng nhập, đọc, in hay lưu token.
    - Cùng user Windows: ACL đợt 2 và `gh` đăng xuất như bản DSH, thêm hash báo cáo của Claude / Codex trước / sau đợt 2. Chế độ quyền Default trước, Full Access nếu phiên thử thấy app hỏi ở hầu hết lệnh thường.
    - Cài đặt app, phiên thử và log phiên ở kế hoạch (Phụ lục P).
  - WorkBuddy không phải OpenCode, nên lượt 4 không là ngoại lệ của dòng "không dùng OpenCode… để review" trong `CLAUDE.md`. Agent ngoài Claude vẫn không viết code.
- 6 gói × 3 bên = 18 báo cáo. Phạm vi đủ 6 gói: kiểm phần đã sửa sau lượt 3, và lỗi / edge case mới trên toàn bộ phạm vi gói. Kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude.

Owner 27/10/2026, điều kiện chạy: "anh chỉ làm review lượt 4 khi tất cả các review-notes open đã được sửa hết". Lượt 4 chạy trên `main` khi mục OPEN của `docs/state/review-notes.md` rỗng, kể cả các mục [G7] mà trước đó cùng ngày Owner định làm sau mọi task.

Phần Owner chọn cùng G1 (SHA ghim, phạm vi, KNOWN, việc sửa sau tổng hợp, số đo, đợt sửa mục OPEN, cách chạy DeepSeek): `docs/process/deep-review-phase-1-6.md` §L4.11. Spec Phase 6 §6 sửa theo. Owner duyệt G1 ngày 28/10/2026 (comment trên PR #863), kèm thay đổi cách chạy DeepSeek ở trên: DSH, rồi app desktop WorkBuddy cùng ngày.

## Phụ lục — pipeline `auto-issues`: `/goal` chạy hàng đợi Issue qua phiên con (M11 — Accepted G1, Owner quyết 01/11/2026 · Issue #942)

Owner 01/11/2026 (phiên Coding-ses2) yêu cầu tạo một artifact hoặc skill: khi Owner đặt nó bằng lệnh `/goal`, nó tự làm ba việc sau.

- Phiên code context sạch làm lần lượt từng Issue, "nhưng phải đợi review pass, merge, viết sổ ghi chú review-notes xong".
- Phiên review context sạch chạy `/review-pr` khi CI xanh. CHANGES thì đưa nội dung lại cho phiên code sửa, lặp tới PASS thì merge: "anh cho quyền merge kể cả mức med/high vì đây là bộ artifact/skill tự động".
- Hết Issue thì tra sổ, tạo Issue từ các mục OPEN: "Dừng lại hỏi ý kiến anh khi cần anh quyết định".

Owner chốt cùng ngày, trả lời từng câu hỏi khi duyệt thiết kế:

1. **Phiên con là phiên thật trong sidebar, không phải subagent.** `coding-ses1` và `coding-ses2` ở checkout chính; `review-1` ở `Project-2C-review`, `review-2` ở `Project-2C-review-2` (ADR-0017 phụ lục). Mỗi việc mới bắt đầu bằng `/clear`.
2. **Lặp review tới PASS, không trần.** Trong pipeline, câu "Sửa tối đa 2 vòng, sau đó G8" của quy trình một task không áp dụng. Phần "spec mâu thuẫn" của G8 vẫn dừng pipeline.
3. **G1–G7 vẫn dừng pipeline**, cũng như khi spec mâu thuẫn hoặc khi phiên code không đồng ý một mục chặn. Pipeline chỉ có thêm hai quyền: merge PR `risk:med` / `risk:high` do pipeline làm ra (`merge-pr --owner`), và lặp review không trần.
4. **Gom sổ thành Issue xong thì dừng.** Cách gom vẫn do Owner duyệt, như lần 01/11 (#936). Đợt mới bắt đầu khi Owner gõ `/goal` lại.
5. Owner tự chọn lúc chạy thử: "cứ xây dựng đi, khi nào chạy thử anh sẽ quyết định".

Cách chạy (chi tiết ở `.claude/skills/auto-issues/SKILL.md`):

- **`/goal`** của Claude Code giữ phiên điều phối chạy. Sau mỗi lượt, một model nhỏ đọc transcript; điều kiện chưa đạt thì lượt sau tự chạy, còn việc nền đang chạy thì hoãn đánh giá. Điều kiện của pipeline đọc dòng mốc mà phiên điều phối in khi kết thúc.
- **Giới hạn của app desktop:**
  - một phiên chỉ `/clear` được phiên con do chính nó mở, khi phiên con rảnh, không ghim, không đang mở trên màn hình;
  - lượt do sự kiện tự động khởi động không mở được phiên mới.

  Vì vậy phiên điều phối mở đủ 4 phiên con ngay ở lượt `/goal` đầu, và muốn chạy tiếp thì phải dùng lại đúng phiên điều phối đó.
- **Ngoại lệ chờ:** app không báo khi CI xanh hay khi có comment REVIEW, và `/goal` chạy lượt kế ngay khi phiên điều phối rảnh mà không có việc nền.
  - Phiên điều phối chờ bằng `tools/auto-wait.mjs` chạy nền: đọc GitHub cách ít nhất 30 giây một lần, hết giờ sau tối đa 120 phút. Lệnh chạy từ worktree chỉ đọc `Project-2C-auto` ở `origin/main`, vì phiên code sửa file ngay trên checkout chính.
  - Đây là ngoại lệ có chủ ý với lời dặn "không poll CI" của app desktop, chỉ áp cho pipeline này.
- **Hỏi Owner qua phiên điều phối:** phiên con không hỏi Owner trực tiếp mà báo `CẦN OWNER`. Phiên điều phối hỏi Owner (thông báo đẩy + câu hỏi) rồi ghi quyết định thành comment trên PR / Issue.
- **Chỉ phiên điều phối merge**, qua `tools/merge-pr.mjs`. Pipeline không làm Issue và không merge PR chạm chính nó, cổng merge, cổng review hay luật chung của các cổng đó. Danh sách file ở mục rào "không tự sửa" đầu skill `auto-issues` (Owner mở rộng ngày 02/11/2026).
  - Lệnh chạy từ `Project-2C-auto` vừa đưa về `origin/main`, không từ checkout chính như các phiên khác. Lúc merge, checkout chính còn ở nhánh của PR, nên chạy từ đó thì cổng merge là bản chưa merge của chính PR.
  - `merge-pr` lấy checkout chính từ `git worktree list` và chạy mỗi bước dọn trong đúng thư mục của nó, nên vẫn dọn đúng chỗ.
- **Giữ nguyên:**
  - quy trình một task (mục 5, P1);
  - review phiên sạch bằng `review-pr` (ADR-0017);
  - PR sổ không cần review (T-215);
  - merge qua `merge-pr`;
  - golden không sửa "cho xanh";
  - agent ngoài Claude không viết code.

`CLAUDE.md` (Mô hình thực hiện, bước 5, Project skills) và `review-pr` §5 sửa theo phụ lục này.

## Phụ lục — lượt 5 review đóng Phase 6, trong G7 (M12 — Accepted G1, Owner quyết 04/11/2026 · Issue #1025)

Thêm **lượt 5** của deep review Phase 1–6, trong G7. Lượt 4 (M10) kết luận CHƯA SẴN SÀNG ở `2e51e25` chỉ vì Owner đã quyết sửa hết; sau đó có ba đợt mà chưa lượt nào đọc trọn: đợt sửa lượt 4 (T-319…T-328), các mục sổ ghi chú review [G7] sau đó (T-329…T-342, gồm Mock trích xuất viết lại và pipeline `auto-issues`) và việc của G7 (T-343…T-356). Owner 04/11/2026: "lên plan deep code base review round 5 với 3 bên như round 4: Claude Opus, Codex GPT Sol và Deepseek v4.1 Flash qua Workbuddy".

- **Ba bên như lượt 4 (M10):**
  - Claude Opus 5.5, mỗi gói một phiên sạch Owner mở; mức suy luận và ultracode Owner chọn từng phiên (M1, M8);
  - Codex, model GPT Sol 6.1, theo M2: Owner chạy, chỉ đọc, không viết code;
  - DeepSeek V4.1 Flash trong app desktop WorkBuddy, model gắn sẵn của gói WorkBuddy Pro, qua Code review expert của app; cùng điều kiện như Codex theo M2. Việc dùng agent phụ của app (như Owner chấp nhận ở G6 ngày 30/10 cho lượt 4, với ACL chặn đọc thư mục của Claude / Codex và hash báo cáo của hai bên đó) là đề xuất 8 của §L5.11; Owner chọn theo đề xuất khi duyệt G1.
  - 6 gói × 3 bên = 18 báo cáo, hai đợt như lượt 4. Kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude.
- **Owner chốt cùng ngày**, trả lời trong phiên soạn kế hoạch:
  - sau tổng hợp: "Sửa hết rồi G7", như lượt 3–4;
  - SHA ghim: "Ghim main khi chuẩn bị" (sổ ghi chú OPEN rỗng); trong lượt 5 không merge code;
  - chi phí DeepSeek (G4): "Chỉ credit của gói Pro", không mua thêm credit; hết credit hay gói hết hạn thì dừng và hỏi Owner.
- WorkBuddy không phải OpenCode, nên lượt 5 không là ngoại lệ của dòng "không dùng OpenCode… để review" trong `CLAUDE.md`. Agent ngoài Claude vẫn không viết code.

Phần Owner chọn cùng G1 (phạm vi, KNOWN, số đo, cách chạy đợt 2, `dot2.mjs` lượt 5, bài học lượt 4, việc sau đợt sửa): `docs/process/deep-review-phase-1-6.md` §L5.11. Spec Phase 6 §1, §2, §6 sửa theo. Owner duyệt G1 ngày 04/11/2026 trong chat (PR #1026), chọn cả bảy đề xuất 5–11 theo đề xuất.

## Phụ lục — lượt 6 review đóng Phase 6, lượt cuối trước G7 (M13 — Accepted G1, Owner quyết 06–07/11/2026 · Issue #1117)

Thêm **lượt 6** của deep review Phase 1–6, lượt deep review toàn bộ code cuối cùng trước G7, và đổi cách làm. Lượt 1–5 tìm 67, 36, 31, 23, 20 vấn đề mới; ba lượt cuối không có Medium. Lượt nào cũng ra lỗi mới vì: mỗi lượt là một lần lấy mẫu; đợt sửa sinh khoảng nửa số lỗi của lượt sau; sửa từng vị trí nên họ lỗi quay lại; quyết định "sửa hết" (lượt 3–5) và điều kiện "sổ ghi chú OPEN rỗng" làm đuôi Low / Nit thành vòng lặp (phân tích ở `docs/process/deep-review-phase-1-6.md` §L6.0).

- **Ba bên.** Owner 06/11/2026: "chuẩn bị deep code base review round 7, 3 bên: Claude, Codex và 1 agent mạnh từ Workbuddy (có thể là Hy4 hoặc GLM 5.3)"; 07/11: "Hãy ghi là lượt 6 cho đúng."
  - Claude Opus 5.5, mỗi gói một phiên sạch Owner mở, thêm ba phiên chủ đề xuyên gói; mức suy luận Owner chọn từng phiên (M1). Không dùng ultracode / Workflow ở mọi phiên Claude của lượt 6 (Owner 07/11: "1 là nó rất tốn usage, 2 là chưa chắc hiệu quả đem lại đã hơn xhigh và max"); được dùng subagent, chỉ Claude Sonnet 5.5 hoặc Claude Opus 5.5 ở mức `xhigh` (Owner 07/11: "cho phép dùng subagent nhưng giới hạn ở sonnet 5.5 (xhigh) hoặc opus 5.5 (xhigh), không dùng ultracode"). Chỉ Claude kiểm phần đã sửa (bảng R).
  - Codex, model GPT Sol 6.1, theo M2: Owner chạy, chỉ đọc, không viết code.
  - Một agent trong app desktop WorkBuddy, model Owner chọn (Hy4 hoặc GLM 5.3), qua Code review expert của app; cùng điều kiện như Codex theo M2, như DeepSeek ở M10, M12. Owner 07/11: "bài thi chọn hy4 hay GLM 5.3 không cần làm, workbuddy đang làm và anh sẽ tự quyết định model nào".
  - 21 báo cáo, hai đợt như lượt 5. Kết luận phát hành chỉ lấy từ phiên tổng hợp của Claude.
- **Đổi cách làm.** Owner 07/11: "Anh đồng ý với đề xuất 5 hướng đổi cách làm", rồi duyệt bản Claude tự soát lại, bỏ bài thi chọn model ("anh đồng ý, duyệt kế hoạch trừ 1 mục"):
  - **Tiêu chí xong chốt trước khi chạy, áp cho cả deep review lẫn sổ ghi chú review:** chỉ Critical / High / Medium và Low ở trục D (dữ liệu), S (an toàn ở ranh giới), G (guardrail AI) chặn phát hành; Low khác và Nit ghi sổ với nhãn [sau v1.0], không sửa trước G7. Có Medium trở lên thì sửa rồi review lại đúng vùng đó, không mở lượt 7. Thay "sửa hết rồi G7" của lượt 3–5 và điều kiện "sổ OPEN rỗng" trước khi ghim SHA.
  - **Sửa theo họ lỗi:** mỗi phát hiện kèm phần quét mọi chỗ cùng mẫu; Issue sửa nhắm cả họ, ưu tiên sửa bằng cấu trúc.
  - **Chặn lỗi ở PR sửa và đóng băng code:** PR sửa có bằng chứng test đỏ khi gỡ phần sửa, phần quét cùng mẫu, cỡ so ngân sách của Issue (`review-pr` chặn khi thiếu). Từ SHA ghim lượt 6 tới phát hành v1.0, code chỉ đổi để sửa vấn đề chặn; không công cụ pipeline mới, không quyết định hành vi mới, không refactor, trừ khi Owner duyệt (G1).
  - **Nhiều mẫu hẹp thay một mẫu rộng:** bỏ chỉ tiêu số kịch bản và mục bloat / hiệu năng bắt buộc ở từng gói; Claude thêm phiên chủ đề, gồm một phiên rà gọn diff từ lượt 5 (Owner hỏi 07/11 về 60 file, +2 252 dòng thêm sau lượt 5).
- WorkBuddy không phải OpenCode, nên lượt 6 không là ngoại lệ của dòng "không dùng OpenCode… để review" trong `CLAUDE.md`. Agent ngoài Claude vẫn không viết code.

Phần Owner chọn cùng G1 (chi tiết tiêu chí và đóng băng, ba phiên chủ đề, cách chạy đợt 2, chi phí WorkBuddy, T-386 cho `review-pr`, T-387 cho `dot2.mjs`, số đo): `docs/process/deep-review-phase-1-6.md` §L6.11. Spec Phase 6 §1, §6 sửa theo. Owner duyệt G1 ngày 07/11/2026 trong chat (PR #1118): "Chọn như ghi" cho đề xuất 5, 6, 8–12; đề xuất 7 Owner đổi cùng ngày (không ultracode / Workflow, subagent chỉ Sonnet 5.5 / Opus 5.5 mức `xhigh`).

## Phụ lục — sổ ghi chú review theo nhãn đích, bỏ [sau v1.0] (M14 — Accepted G1, Owner quyết 12/11/2026 · Issue #1227)

Owner 12/11/2026, chat ở Home PC: "Anh không muốn để lại sau 1.0 vì sổ open sẽ nhiều lên sau mỗi lần review, vì vậy cái nào gộp vào cùng loại thì em cho vào để làm."

- **Sổ ghi chú review không còn nhãn [sau v1.0].** Mỗi mục OPEN của `docs/state/review-notes.md` có đúng một **nhãn đích**, là việc cùng loại sẽ sửa nó: `[T-… #…]` (Issue đang mở) hay `[<tên việc>]` (việc chưa có Issue; tên lấy từ danh sách tên đích của spec `docs/design/phase-6-phan-hoi-dung-thu.md` §12, gồm các Issue dọn sổ DS-1…DS-4). **Mọi mục làm trước v1.0**; chỉ Owner chuyển một mục sang ACCEPTED (không sửa).
- **Thay phần này của M13:** câu "Low khác và Nit ghi sổ với nhãn [sau v1.0], không sửa trước G7" ở gạch "Tiêu chí xong chốt trước khi chạy", và luật K49 đi kèm (tới v1.0 task không gộp mục [sau v1.0], PR ghi "để lại (K49)"). Thân M13 giữ nguyên làm lịch sử. Thước mức §4.3 và trục §4.1 của K48 vẫn dùng, để xếp thứ tự: Medium trở lên và Low ở trục D, S, G làm trước.
- **Cách làm:** task gộp mọi mục mang nhãn của mình (tính vào cỡ); mục "Trùng file" mang nhãn việc khác thì PR ghi "để lại → <nhãn>"; mục vượt cỡ hay cần cổng đổi nhãn sang việc khác cùng loại, không bỏ trống. Review đề xuất nhãn đích cho mỗi ghi chú không chặn (skill `review-pr` §4); `auto-issues` gắn nhãn theo đề xuất đó (§3.5) và gom sổ theo nhãn (§3.6).
- **K49 cho công cụ pipeline:** Claude hỏi "DS-0 và DS-1 phải sửa công cụ pipeline (skill review-pr / auto-issues, hook, tools/). HANDOFF đang ghi K49 cấm phần này. Anh có mở K49 cho hai Issue này không? Em chỉ làm chúng khi pipeline auto-issues không chạy". Owner 12/11: "Đồng ý, có làm". K49 mở cho công cụ pipeline ở DS-0 (T-419, #1227) và DS-1, chỉ làm khi pipeline `auto-issues` không chạy. Ngoài phần này, đóng băng K49 vẫn như `docs/PROJECT-STATE.md` ghi.
- **G1:** danh sách tên đích, bảng ghép 90 mục OPEN (Issue #1227), DS-1…DS-4 và thứ tự spec §10 do Claude đề xuất. Owner duyệt G1 ngày 12/11/2026, trong PR #1228 của T-419: "Duyệt G1".

`CLAUDE.md` (Mô hình thực hiện; "Quy trình một task" bước 2, bước 4), `docs/process/REVIEW-CHECKLIST.md`, skill `review-pr` §3.A, §4, skill `auto-issues` §3.5, §3.6, mẫu Issue / PR, `docs/agents/issue-tracker.md`, `.claude/commands/session-start.md`, `tools/notes-for.mjs` và đầu sổ ghi chú sửa theo phụ lục này.

## Phụ lục — review chạy song song với CI (M15 — Accepted G1, Owner quyết 25/11/2026 · Issue #1509)

Owner 25/11/2026, chat ở Home PC, sau đợt 5b của `auto-issues` (PR #1505, #1507): "giao review ngay khi có PR hay head mới, chạy cùng lúc với CI, để bớt khoảng 20 phút mỗi vòng. Khi review ra CHANGES, phiên điều phối giao phiên code sửa ngay. CI đỏ và CHANGES thì gộp làm một lần sửa." Việc này đổi thứ tự của quy trình một task, nên là cổng G1. Claude trình kế hoạch và nháp phụ lục này; Owner duyệt cùng ngày: "Duyệt G1".

- **Số đo:**
  - Đợt 5b: CI mỗi head 25–40 phút (Verify ~21–26, E2E WebKit macOS ~28–37); review phiên sạch 15–25 phút; mỗi vòng `REVIEW: CHANGES` ~1 giờ.
  - Đợt 5 và 5b, 17 PR code (#1467 … #1507): 29 lần review, 12 lần CHANGES. 7 head có CI đỏ (`ci.yml` 1 head, `macos.yml` 7 head, trùng 1); 2 trong số đó bị thay ngay trong lượt của phiên code.
  - PR #1507: mục chặn @`665b2c8` chỉ nằm ở thân PR; commit rỗng `fe0d02a` chỉ để có head mới cho review, CI chạy lại ~40 phút.
- **Thay câu:**
  - Quyết định mục 5, "PR → CI Windows → **review ở phiên mới, context sạch**", thành: PR → CI Windows và review ở phiên mới, context sạch, chạy song song → merge khi cả hai đạt trên cùng head.
  - M11, gạch thứ hai của yêu cầu ngày 01/11 ("Phiên review context sạch chạy `/review-pr` khi CI xanh"): review chạy khi có head mới, không chờ CI.

  Thân ADR và M11 giữ nguyên làm lịch sử.
- **Luật** (head `H`; bảng bước và ví dụ thứ tự sự kiện ở skill `auto-issues` §2):
  1. Chưa có REVIEW cho `H`: giao review ngay, dù CI đang chạy, xanh hay đỏ.
  2. PASS + CI xanh: merge. PASS + CI đang chạy: chờ CI. PASS + CI đỏ: phiên code sửa CI; head đổi thì PASS mất giá trị, review lại ở phiên sạch.
  3. CHANGES + CI xanh hay đang chạy: phiên code sửa ngay, không chờ CI. CHANGES + CI đỏ: một tin gộp.
  4. CI đỏ khi review của `H` còn chạy: chờ review xong rồi gửi một tin. Phiên con vẫn chạy lần lượt, phiên code không push khi review đang chạy; chỉ CI chạy song song với phiên con.
  5. "CI đỏ" là khi đã có một check đỏ trên `H`, dù check khác còn chạy: head đó không merge được nữa. Trước khi push, phiên code đọc lại các check của `H` và sửa luôn check vừa đỏ.
  6. Không file nào phải đổi (mục chặn chỉ ở thân PR, hay Owner bác mục chặn): phiên code sửa thân PR và đăng comment `XIN XEM LẠI` cho `H`, không commit rỗng; phiên review sạch review lại cùng head. Comment đó không mở đầu bằng "REVIEW", nên không gì đọc REVIEW lấy nhầm nó.
- **Cổng merge không đổi.** `merge-pr` vẫn đòi CI xanh trên head, notice `Tested base`, nhãn build, và REVIEW mới nhất là PASS nêu đúng head (`mergeBlockers` của `tools/pr-core.mjs`). PASS của lần review lại cùng head là REVIEW mới nhất và nêu đúng head, nên luật SHA không cần sửa. Review không PASS vì CI xanh, không CHANGES vì CI đỏ; nó ghi trạng thái CI lúc đăng comment.
- **Công cụ** (`tools/auto-wait.mjs`):
  - kiểu chờ mới `fix <N> --not <H>`: xong khi head khác `H`, hay khi có `XIN XEM LẠI` cho `H` mới hơn REVIEW cuối; giữ phát hiện head kẹt (mã 3). `ci --not` chỉ xong khi CI của head mới xong, quá muộn cho luật 1;
  - `review` không tính REVIEW cũ hơn `XIN XEM LẠI` của cùng head. Chỉ comment của người có quyền ghi được tính, như REVIEW (`REVIEWERS` của `tools/session-core.mjs`);
  - `ci` báo đỏ ở check đỏ đầu tiên (luật 5), trừ khi chờ run mới của PR mở lại (`--since`, vì check đỏ của run cũ còn trên head);
  - không thêm kiểu chờ hai tín hiệu (CI hay REVIEW, cái nào tới trước): lúc review chạy, kết quả CI không đổi bước kế (luật 4), nên chỉ chờ REVIEW; sau REVIEW chỉ còn một tín hiệu.
- **Phương án đã cân nhắc:**
  - giữ thứ tự cũ: loại, mỗi vòng CHANGES tốn thêm cả thời gian CI;
  - cho phiên code sửa CI đỏ ngay khi review còn chạy: loại, push giữa lúc review làm REVIEW nêu head cũ và mất một vòng review;
  - commit rỗng cho mục chặn chỉ ở thân PR: loại, CI chạy lại ~40 phút nằm trên đường găng, vì merge cần CI xanh trên head mới;
  - chờ mọi check xong rồi mới báo đỏ (như trước): loại, review xong trước CI nên hàng "CHANGES + CI đỏ" gần như không bao giờ khớp, và PASS phải chờ cả những check không còn đổi được kết luận.
- **Hai lựa chọn Claude đặt mặc định, Owner không đổi khi duyệt:**
  - review lại sau "PASS rồi CI đỏ" là review đầy đủ như brief §3.2 của `auto-issues`, không chỉ phần diff từ SHA đã PASS (skill `review-pr` §5). Nó chạy song song với CI nên không tốn thời gian chờ;
  - CI chập chờn: brief §3.3 giữ commit rỗng.
- **Hệ quả:**
  - Vòng CHANGES không chờ CI; vòng PASS cuối không chờ review khi review xong trước CI.
  - Review thêm khi CI đỏ sau khi đã giao review: ở đợt 5 và 5b tối đa 5 lần trên 29, kể cả commit rỗng khi CI chập chờn. Review đó chạy song song với CI nên tốn token, không tốn thời gian.
  - Push sớm hơn: `ci.yml` hủy run của head cũ (`cancel-in-progress`); `macos.yml` không hủy, nên run Mac của head cũ chạy tiếp (repo public nên không tốn tiền, chỉ chiếm lượt máy macOS).
  - Một PR có thể có hai PASS (PASS rồi CI đỏ, head mới, PASS lại): chỉ phiên review của PASS mới nhất giữ việc dở (PR sổ).
  - Mục chặn chỉ ở thân PR không còn chạy lại CI: review lại cùng head rồi merge ngay khi CI của head đó đã xanh.
- **K49:** đây là công cụ pipeline, như DS-0 (M14). Owner bảo làm ngày 25/11/2026; chỉ làm khi pipeline không chạy. Đợt 5b dừng sau PR #1507 và PR sổ #1508 (comment "Quyết định Owner (25/11/2026)" trên #1507).

`CLAUDE.md` bước 4, skill `review-pr` §3, §3.B, §4, §5, skill `auto-issues` (mô tả, §2, §3.2–§3.4b, §4, §5), `.claude/rules/ci.md`, `tools/auto-wait*`, `tools/session-core.mjs` (chỉ export `REVIEWERS`) và `docs/PROJECT-STATE.md` sửa theo phụ lục này.

## Phụ lục — Neon thay Codex ở review đóng phase (M16 — Accepted G1, Owner quyết 01/12/2026 · PR #1636)

Owner 01/12/2026, chat ở Home PC: "Mục đích đem google AI Pro sub về là để cho các round deep review sắp tới thay thế cho Codex"; sau bài thử, khi Claude hỏi có soạn phụ lục cho Neon thay Codex không: "Soạn phụ lục". Đổi bên review ngoài Claude là cổng G1 như M4 … M7, M10, M13. Claude soạn phụ lục này trong PR #1636; Owner duyệt cùng ngày: "Duyệt G1".

- **Bài thử** (01/12/2026, bản chấm `docs/reviews/2026-12-01-thu-neon-chay-lai-luot-6.md`, báo cáo gốc `docs/reviews/raw/2026-12-01/neon/`): Gemini 4 Neon trong Antigravity IDE (gói Google AI Pro của Owner) làm lại đúng đề Codex lượt 6 (SHA `5b1328a`, gói A–F; prompt Codex với phần riêng viết lại cho Neon, phần chung chỉ đổi đường dẫn và hai câu về Neon). Claude chấm theo tổng hợp lượt 6 với tiêu chí đặt trước khi chạy:
  - 28 / 29 phát hiện đúng (Codex lượt 6: 8); 1 không xác nhận được (≈ 3 %);
  - tìm ra DR6-178, vấn đề chặn duy nhất Codex tìm ở lượt 6, và DR6-201, phát hiện riêng còn lại của Codex;
  - 13 phát hiện đúng ngoài cả 35 họ DR6 của lượt 6; ba còn trên `main` thuộc loại chặn theo K48 (T-547 #1633, T-548 #1634), một đã được dự án tự sửa sau lượt 6 (T-399);
  - tuân thủ đủ ở phần kiểm được (repo của bài thử sạch, không file ngoài thư mục được ghi, tự khai không dùng mạng);
  - điểm yếu: thước mức lệch ở 5 / 29 phát hiện, 3 trong số đó đổi đề xuất chặn (hạ DR6-178 xuống không chặn; nâng E1, E2 từ Low lên Medium); A2 Medium thay Low · D (vẫn chặn), A4 Low → Nit.
- **Quyết định:**
  - **Neon thay Codex** làm bên review độc lập ngoài Claude ở các lượt review đóng phase từ nay (đóng Phase 6, deep review trước G7 nếu còn, các phase sau). Codex không còn là bên mặc định; lượt nào Owner muốn chạy thêm Codex thì ghi ở kế hoạch của lượt đó.
  - **Cùng điều kiện như Codex ở M2:** Owner chạy; chỉ đọc, không viết code, không review PR task; báo cáo là dữ liệu tham khảo, bổ sung chứ không thay review phiên sạch; Claude kiểm lại từng phát hiện trên code, chốt lại mức · trục, và phiên tổng hợp của Claude là nơi duy nhất ra kết luận phát hành. Báo cáo gốc lưu nguyên văn ở `docs/reviews/raw/<ngày>/neon/` qua PR docs.
  - **Cách chạy, theo bài thử:**
    - thư mục riêng ngoài repo (`C:\workspace\<lượt>-neon\` hay tương tự): repo dựng lại tới đúng SHA ghim (lịch sử dừng ở SHA đó, không remote), dependency cài sẵn, đầu vào chung của lượt chép vào `common\`; phiên Antigravity chạy Neon chỉ mở thư mục này, không bao giờ mở checkout chính hay worktree review (lần thử mockup 30/11 agent Gemini đã ghi file thẳng vào checkout chính). Luật này nhắm vào agent Gemini: Antigravity IDE vẫn là bàn làm việc của Owner để chạy Claude Code (`docs/PROJECT-PLAN.md` §3.1);
    - prompt = phần chung của lượt + phần riêng của Neon: không mạng (repo public, GitHub có bản tổng hợp của các bên), chỉ đọc / ghi trong thư mục đó, tự khai cuối gói (mạng, đọc / ghi ngoài thư mục, `git status`);
    - quyền **Auto** của Antigravity, luật chỉ nằm trong prompt (Owner 01/12/2026: "em cấm bằng prompt thôi và sau đó anh để permision là auto cho nhanh"); phiên tổng hợp của Claude kiểm tuân thủ: `git status` của repo trong thư mục thử, file lạ ở checkout chính và ngoài thư mục báo cáo, dòng tự khai. Việc có đọc GitHub hay không chỉ kiểm được qua lời tự khai và độ trùng câu chữ với tổng hợp của bên khác;
    - mỗi gói một cuộc chat mới, thứ tự gói như Codex; model và mức suy luận Owner chọn từng lượt (M1; bài thử: Gemini 4 Neon, gói A mức chuẩn, B–F High).
  - Owner tự đăng nhập / đăng xuất Antigravity; không phiên Claude nào đăng nhập, đọc, in hay lưu token của tài khoản Google (như WorkBuddy ở M13).
- **Không đổi:** agent ngoài Claude vẫn không viết code; agent Gemini không dùng để phát triển hay review PR task; mọi điều khác của M2, M13, M14, M15 giữ nguyên. Thân M2 … M13 giữ làm lịch sử (Codex là bên của các lượt đã chạy).
- **Phương án đã cân nhắc:**
  - giữ Codex: loại, Owner chuyển gói sang Google AI Pro; bài thử cho thấy Neon phủ rộng hơn trên cùng đề;
  - chạy cả Neon lẫn Codex: không chọn làm mặc định (thêm một bên tốn công tổng hợp); Owner vẫn có thể thêm Codex cho từng lượt;
  - giao Neon code song song rồi chéo kết quả: loại (Owner 01/12: "Anh thấy không đáng lắm"), vì trái mục 2 của ADR này và mọi diff vẫn phải qua Claude.

`CLAUDE.md` (Mô hình thực hiện), `docs/PROJECT-STATE.md` (Execution model, Current OWNER decisions), `docs/PROJECT-PLAN.md` (§0 dòng Mô hình làm việc, §3.1 bảng công cụ, §7.2 C1), `docs/README.md` (dòng `reviews/raw/`) và `docs/decisions/README.md` (dòng ADR-0001) sửa theo phụ lục này.

## Phụ lục — Neon review song song từng PR của pipeline `auto-issues` (M17 — Accepted G1 + G4, Owner quyết 01/12/2026 · PR #1638; sửa Accepted G1, 02/12/2026 · PR #1640; sửa Accepted G1, 05/12/2026 · T-557 #1671)

Owner 01/12/2026, chat ở Home PC: "cập nhật rule mới "Antigravity terms of service" đã cho phép gọi AGY từ harness khác như Claude vậy anh có thể đưa Neon vào review song song mỗi task viết PR xong cho skill auto-issue không?"; sau hai bài thử: "Soạn M17". Đổi bước của quy trình một task và của `auto-issues` là cổng G1 (như M15); đưa Antigravity CLI vào pipeline là G4 (công cụ mới; dùng gói Google AI Pro Owner đã có, không tốn thêm). Claude soạn phụ lục này trong PR #1638; Owner duyệt cùng ngày, cả hai lựa chọn theo đề xuất: "Duyệt như đề xuất".

Ngày 02/12/2026 Owner đổi cách chờ (chat ở Home PC; ghi ở PR #1640): "anh muốn Neon làm review song song cùng Opus/Fable 5.2 trong auto-issue, orchestrator sẽ đợi tới khi có cả 2 kết quả review, orchestrator đọc, và đưa ra kết luận. Luôn đợi đủ cả 2 kết quả trả về rồi mới ra quyết định tiếp theo". Claude hỏi hai điểm còn mở; Owner chọn "Phiên review kiểm" và "Chờ, lỗi thì dừng" (mục "Lựa chọn của Owner ngày 02/12/2026" dưới). Claude soạn bản sửa trong PR #1640, kể cả các điểm Owner không nói mà Claude tự đặt (không gửi sửa hay merge trên REVIEW chưa kiểm Neon, bước kiểm chỉ thêm mục, hiệu lực sau Issue công cụ và G6, chi tiết cơ chế để Issue công cụ chốt); Owner duyệt cùng ngày: "Duyệt M17 bản sửa". Các gạch Vai trò, Chờ đủ hai kết quả, Thời điểm, Máy dưới đây là bản sau khi đổi; lựa chọn của bản 01/12 giữ ở mục "Lựa chọn của Owner ở G1".

- **Điều khoản** (đọc 01/12/2026, các trang không ghi ngày): mục 6 của Antigravity Terms và FAQ cho phép chạy Antigravity CLI nguyên bản ở chế độ headless (`agy -p`), kể cả "calling it as a tool or subagent from another harness"; vẫn cấm dùng token / quyền của Antigravity bên trong phần mềm khác, dùng làm proxy model, chia sẻ tài khoản. Vi phạm chỉ khóa quyền dùng Antigravity. Bài X của Varun Mohan (phụ trách Antigravity) ngày 01/12/2026 nói cùng ý.
- **Bài thử** (01/12/2026, `docs/reviews/2026-12-01-thu-neon-review-pr.md`, báo cáo gốc `docs/reviews/raw/2026-12-01/neon-pr/`): phiên Claude gọi `agy -p` cho Neon review lại PR #1628, #1630 ở đúng head vòng review đầu, đầu vào như phiên review sạch lúc đó.
  - Neon tìm ra mục chặn duy nhất của Claude (#1628: nhãn ẩn của ô tiền lộ tên KH khi che tên); trùng 7 / 13 ý của REVIEW vòng đầu; thêm 8 phát hiện đúng Claude không có, đã kiểm trên code, và 1 theo số đo của Neon (Claude chưa chạy lại); 0 phát hiện sai.
  - Thước "chặn" lệch: Neon xếp chặn 7 mục, Claude 1; kết luận `CHANGES` của Neon ở #1630 sai (Claude `PASS` đúng): mục chặn duy nhất Neon nêu ở đó, NEON-1630-1 (Medium · E), Claude xếp Low · E, không chặn (sổ ghi chú, PR #1639).
  - Mỗi PR ≈ 15–18 phút. Hai lần chạy song song hết hạn mức Google AI Pro sau ≈ 12 phút (mở lại sau ≈ 13 phút); chạy lần lượt thì xong, tiếp tục đúng chỗ dở bằng `--conversation`.
  - Tuân thủ: repo thử sạch, tự khai không mạng, không comment / review nào mới trên hai PR.
- **Quyết định:**
  - **Vai trò: người review thứ hai, chạy song song với review của Claude.** Kết luận của Neon (`REVIEW-NEON: PASS` / `CHANGES`) không tự quyết gì: không tự thành `CHANGES`, không chặn hay mở merge. Nhưng báo cáo Neon của một head phải có, và đã được Claude kiểm, thì phiên điều phối mới ra quyết định bước tiếp cho head đó (sửa 02/12/2026). `REVIEW: PASS` / `CHANGES` vẫn chỉ do phiên review của Claude đăng (ADR-0017, M15); `merge-pr` không đổi. Báo cáo của Neon mang dòng đầu `REVIEW-NEON:`, không bao giờ mở đầu bằng `REVIEW:`, nên không công cụ nào đọc nhầm.
  - **Chờ đủ hai kết quả, Claude kiểm phát hiện của Neon** (sửa 02/12/2026; bản 01/12: phiên review đọc báo cáo Neon nếu đã có, rồi tự đăng REVIEW):
    - phiên review của Claude làm đủ review của mình và đăng `REVIEW:` cho head như thường; chỉ đọc báo cáo Neon sau khi đã tự kết luận;
    - phiên điều phối chờ tới khi có cả `REVIEW:` của Claude lẫn báo cáo Neon của cùng head, không có trần thời gian, rồi đọc cả hai;
    - báo cáo Neon có phát hiện: phiên điều phối gửi báo cáo cho đúng phiên review đã đăng `REVIEW:` của head đó (không `/clear`). Phiên đó bỏ qua mục đã có trong REVIEW của mình, kiểm từng mục còn lại trên code, chốt mức · trục · chặn theo thước của dự án, rồi đăng `REVIEW:` cuối cho head: mục đúng vào mục chặn hay ghi chú có nhãn đích, kèm "nguồn: Neon"; mục sai hay không kiểm được ghi một dòng. Mục chặn của Claude giữ nguyên: bước này chỉ thêm mục, không gỡ;
    - báo cáo Neon không có phát hiện: `REVIEW:` của Claude là REVIEW cuối;
    - phiên điều phối chỉ quyết bước tiếp (gửi sửa, chờ CI, merge, theo bảng của M15) trên REVIEW cuối của head. REVIEW chưa qua bước kiểm Neon thì không gửi sửa, không merge, kể cả khi là `CHANGES`: một vòng sửa nhận cả mục của Claude lẫn mục Neon đã kiểm. `merge-pr` chỉ so `REVIEW: PASS` mới nhất với head nên chưa tự chặn được REVIEW chưa kiểm Neon: luật này do phiên điều phối giữ; có thêm kiểm vào `merge-pr` hay không là việc của Issue công cụ.
  - **Phạm vi:** mọi PR code của `auto-issues` (không PR chỉ docs, không PR sổ), ở mỗi head mới, như review của Claude (M15). Owner chọn ở G1, bên dưới.
  - **Thời điểm** (sửa 02/12/2026; bản 01/12: chờ Neon tối đa 10 phút, quá 2 lần hết hạn mức thì bỏ Neon cho head đó): phiên điều phối giao Neon cùng lúc với review của Claude và CI, ở mỗi head mới. Mỗi lúc chỉ một lần Neon chạy (hạn mức); head mới thay head cũ thì bỏ lần chạy của head cũ; head của PR khác chờ tới lượt. Không có trần thời gian chờ Neon. Hết hạn mức: chờ hạn mức mở lại rồi tiếp tục bằng `--conversation`, không giới hạn số lần. Lỗi không tự hết (`agy` hỏng, hết đăng nhập, bước kiểm sau khi chạy thấy lệch): dừng pipeline, báo Owner. Không bao giờ quyết bước tiếp cho một head khi thiếu báo cáo Neon.
  - **Hệ quả, theo số của bài thử:** mỗi lần Neon ≈ 15–18 phút và chỉ chạy một lần mỗi lúc, nên khi hai phiên code cùng có PR, head thứ hai chờ Neon xong head thứ nhất; vòng `CHANGES` không còn gửi ngay và `PASS` chưa merge: cả hai chờ Neon và REVIEW cuối. Hạn mức Google AI Pro giới hạn số head pipeline xử lý được; hết hạn mức là pipeline chờ.
  - **Cách chạy** (theo bài thử; viết lại theo lệnh `tools/neon-review.mjs` và cấu hình Owner duyệt ở G6 ngày 02/12/2026, T-550 #1648, https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7350944421; dựng máy và bảng thử: `docs/setup/neon-review.md`):
    - phiên điều phối chạy `node tools/neon-review.mjs start <N>` (lần chạy của head cũ dừng trước bằng `stop <N>`) và đọc bằng `status <N>` ở mỗi nhịp. Lệnh dựng thư mục riêng `C:\workspace\neon-review\pr-<N>-<sha7>\` ngoài repo: repo tới đúng head (không remote), dependency cài sẵn (chép từ kho của pnpm, không hard link; xóa khi lần chạy kết thúc, kể cả khi `stop`; khi lần chạy xong hay head đã đổi thì xóa cả `code\` và thư mục git của nó, khi lỗi hay đã dừng thì giữ để xem), đầu vào chép sẵn (Issue, comment của Issue chỉ của OWNER / MEMBER / COLLABORATOR, thân PR, diff), `PROMPT.md` từ khuôn `tools/neon-review-prompt.txt`; rồi chạy `agy` ở tiến trình nền tách rời. File trạng thái, thư mục git của `code\` và file của tiến trình nền (log, thân comment) nằm trong `C:\workspace\neon-review\own\`, ngoài thư mục chạy; bước kiểm chạy git với thư mục git đó, không hook, không `core.fsmonitor`, không config git của người dùng hay của máy. `--sandbox` chỉ ràng lệnh terminal, công cụ file dựng sẵn của `agy` ghi được ra ngoài (`docs/setup/neon-review.md` lần thử I), nên mỗi lần chạy còn nhận luật file (G6 (f), (g), Owner duyệt 03/12/2026): chặn ghi `own\`, mọi worktree của repo, `~\.gemini`, `LOCALAPPDATA\agy` và cả thư mục người dùng (cấu hình git, profile shell, `AppData`, Startup: chỗ git và các phiên chạy code từ đó; gốc không được nằm trong đó); chặn đọc `~\.claude`, `~\.claude.json`, `~\.ssh`, `~\.git-credentials`, `AppData\Roaming\Claude`, `AppData\Roaming\GitHub CLI`. Mỗi lúc một lần chạy trên máy;
    - lệnh `agy` ghim trong code: `-p "<đọc PROMPT.md>" --sandbox --dangerously-skip-permissions --project neon-review --settings '<luật deny>' --print-timeout 120m --output-format json`; hết hạn mức thì chờ tới giờ mở lại rồi tiếp tục bằng `--conversation <id>` (chưa có cuộc chat thì chạy lại prompt đầu; Owner quyết 03/12/2026). Mọi lệnh `agy` (cả `agy conversations list`) chạy với biến môi trường đã bỏ mọi biến tên mở đầu `CLAUDE` / `ANTHROPIC_` / `GH_` / `GITHUB_` / `GIT_` hay chứa `TOKEN` / `SECRET` / `PASSWORD` / `API_KEY` / `CREDENTIAL`, cùng `SSH_ASKPASS`, `SSH_AUTH_SOCK` (G6 (e), Owner duyệt 03/12/2026 "Danh sách bỏ"): token nhắn tin, email, tài khoản của phiên Claude Code và askpass của git không tới Neon; tiến trình nền giữ nguyên env cho `gh`, `git`, `pnpm`;
    - prompt: chỉ đọc / ghi trong thư mục đó, không sửa repo, không dùng mạng hay `gh`, không đọc comment hay REVIEW của PR trên GitHub (giữ độc lập ở các vòng sau), tự khai cuối phiên;
    - luật deny: ba luật của project Antigravity `neon-review` (`gh pr|issue comment|review|merge|close|reopen|edit|create`, `gh api`, `git push`) và ba luật ghim bằng `--settings` (`command(gh)`, `command(regex:gh(\.exe)?( .*)?)`, `command(regex:git(\.exe)?( .*)? (push|credential[\w-]*)( .*)?)`; hai luật regex nới ở G6 (h) và (i), Owner duyệt 03/12/2026, để chặn cả `gh.exe`, `git credential-manager` và lệnh gõ `git.exe`), để Neon không đăng được `REVIEW:` hay "Quyết định Owner (…)" dưới tài khoản của Owner. Đã thử ngày 02/12/2026: luật chặn lệnh gõ thẳng, không chặn lệnh bọc hay ghép (`cmd /c gh …`, `echo x; gh …`); trong `--sandbox`, `gh` không khởi động được vì sandbox chặn đọc `AppData\Roaming`, đó mới là chỗ chặn `gh`. `--sandbox` chỉ cho lệnh terminal ghi trong thư mục chạy và `%TEMP%` (không ràng công cụ file dựng sẵn của `agy`, gạch đầu) nhưng **không cắt mạng**: HTTP đi được, HTTPS qua proxy làm lỗi chứng chỉ (`curl -k` qua được). Không dùng `read_url(*)`: nó chặn cả 127.0.0.1 mà Neon cần cho probe / e2e, và không chặn `search_web`. Prompt cấm mạng, `gh`, tìm web;
    - quyền của Claude Code: luật `node tools/neon-review.mjs start|status|stop *` (PowerShell và Bash) trong `.claude/settings.local.json` của máy, do Owner thêm (Claude không tự nới quyền của mình). Luật `PowerShell(agy -p * --sandbox *)` của bài thử gỡ sau lần chạy thật `--dry-run`: không gì trong pipeline gọi `agy` trực tiếp;
    - sau mỗi lần chạy, lệnh tự kiểm: báo cáo đã xong, ba dòng tự khai, `code\` sạch, đúng head, không remote; trên PR và Issue không có comment hay review GitHub mới của người có quyền ghi, không đổi tiêu đề / thân / nhãn, ngoài REVIEW của phiên review pipeline, `XIN XEM LẠI`, quyết định Owner; head đổi thì `stale`, không đăng. Đạt thì đăng comment `REVIEW-NEON:` lên PR; lệch hay lỗi không tự hết thì trạng thái `failed` kèm lý do: phiên điều phối dừng pipeline và báo Owner.
  - **`agy` phải là bản gốc** (điều kiện của điều khoản): không cài công cụ vá `agy` (đã gỡ `free-antigravity-cli`, gói vá `agy.exe` để đi qua proxy, ngày 01/12/2026). Owner tự đăng nhập; không phiên Claude nào đọc, in hay lưu token (như M13, M16).
  - **Máy** (sửa 02/12/2026; bản 01/12: máy chưa dựng thì pipeline chạy không có Neon): pipeline chỉ chạy ở máy đã dựng Neon (Home PC: `agy` 1.5.20, project `neon-review`, luật quyền); máy chưa dựng (Office Laptop) thì không chạy pipeline. Luật chờ Neon có hiệu lực khi Issue công cụ (Việc kéo theo, dưới) đã merge, sau G6; trước đó pipeline chạy như M11, M15, không có Neon. Issue công cụ tách đôi (Owner 02/12/2026): T-550 #1648 (lệnh `tools/neon-review.mjs`, G6 duyệt 02–03/12/2026) và T-551 #1649 (nối vào `auto-issues`, `review-pr`, `merge-pr`). **Phụ lục có hiệu lực từ PR của T-551 #1649.**
- **Thay câu:** M2 và M16 ghi bên review ngoài Claude "không review PR task": thêm ngoại lệ cho Neon theo phụ lục này (qua `auto-issues`). M15 đổi luật 2–4 (02/12/2026): phiên điều phối chỉ hành động trên REVIEW cuối của head, nên `PASS` chưa kiểm Neon chưa merge, `CHANGES` chưa gửi phiên code, CI đỏ chờ REVIEW cuối; `CHANGES` và CI đỏ vẫn gộp một tin. Thân M2, M16 giữ làm lịch sử. Các điều khác của M2, M11, M15, M16 không đổi.
- **Phương án đã cân nhắc:**
  - Neon làm cổng merge (`REVIEW-NEON: CHANGES` chặn): loại, thước chặn lệch (7 so với 1; #1630 `CHANGES` sai);
  - chạy nhiều Neon song song: loại, hạn mức hết sau ≈ 12 phút;
  - để Neon tự đọc PR trên GitHub: loại, ở vòng sau nó đọc được REVIEW của Claude (mất độc lập); đầu vào chép sẵn đủ;
  - không chặn lệnh ghi GitHub, chỉ dựa vào prompt: loại, `merge-pr` và `auto-issues` tin comment theo tài khoản, Neon đăng được dưới tên Owner;
  - không dùng `--dangerously-skip-permissions` (Neon chỉ đọc file): loại, Neon cần chạy test / probe (phần lớn phát hiện của bài thử là CONFIRMED nhờ chạy).
- **Lựa chọn của Owner ở G1** (01/12/2026, "Duyệt như đề xuất"):
  1. Phạm vi: **mọi PR code**. Phương án không chọn: chỉ `risk:med` / `risk:high` (bớt hạn mức và lượt Claude kiểm phát hiện của Neon).
  2. ~~Review của Claude chờ Neon tối đa **10 phút** sau khi xong phần của mình. Phương án không chọn: không chờ, báo cáo Neon luôn kiểm ở PR sổ.~~ **Owner đổi 02/12/2026:** luôn chờ đủ cả hai kết quả (mục dưới).
- **Lựa chọn của Owner ngày 02/12/2026** (Claude hỏi sau câu đổi của Owner):
  1. Ai kiểm phát hiện chỉ Neon có: **phiên review đang giữ PR** kiểm trên code và đăng REVIEW cuối; phiên điều phối quyết trên REVIEW cuối và CI. Phương án không chọn: phiên điều phối tự kiểm trên code (context của phiên điều phối phình theo từng PR, việc kiểm không còn ở phiên review); gộp không kiểm, mục Neon xếp chặn là chặn (thước chặn lệch, như phương án "Neon làm cổng merge" ở trên).
  2. Neon không trả kết quả: **chờ, lỗi thì dừng**: hết hạn mức thì chờ không trần, lỗi không tự hết thì dừng pipeline và hỏi Owner, pipeline chỉ chạy ở máy đã dựng Neon. Phương án không chọn: máy chưa dựng Neon thì pipeline chạy không có Neon (như bản 01/12).
- **Lựa chọn của Owner ngày 05/12/2026** (G1 của T-557 #1671, DS-32, ba ghi chú của review PR #1653; đề xuất https://github.com/AlexH-AI/Project-2C/issues/1671#issuecomment-7429727032, quyết định https://github.com/AlexH-AI/Project-2C/issues/1671#issuecomment-7430057894):
  1. REVIEW cuối: **"Thứ tự + SHA"**.
     - REVIEW có dòng `Neon: đã kiểm` chỉ là REVIEW cuối của head `H` khi báo cáo `REVIEW-NEON:` mới nhất của `H` đứng trước nó trong danh sách comment, và SHA ở dòng đó là `H` (`finalReview` của `tools/session-core.mjs`; Issue #1649 chỉ đòi có một báo cáo).
     - REVIEW ghi `đã kiểm` trước khi báo cáo tới, hay nêu head khác, không mở đường merge. `merge-pr` nêu lý do đó.
     - Vế `Phát hiện: 0` và PR chỉ docs không đổi.
     - Phương án không chọn: chỉ đòi thứ tự; giữ định nghĩa của Issue #1649.
  2. PR của pipeline làm tay, khi pipeline dừng giữa một PR: **"Chờ báo cáo rồi đăng"**.
     - Mỗi head chạy `neon-review start`. Trong lúc Neon của head chạy, không ai ghi lên PR hay Issue.
     - Phiên review sạch tự kết luận, chờ báo cáo của head, kiểm nó, rồi đăng một REVIEW có `Neon: đã kiểm …`.
     - Merge khi Owner bảo, bằng `merge-pr --owner`. `merge-pr` không nới điều kiện (skill `review-pr` §5, `auto-issues` §5).
     - `CLAUDE.md` không thêm câu ("Không thêm"). Phương án không chọn: thêm một câu vào bước 4 của `CLAUDE.md` ("Thêm câu").
     - Phương án không chọn: làm như phiên con của pipeline (REVIEW đăng sớm, kèm dòng `Phiên review: … (auto-issues)` để bước kiểm sau chạy bỏ qua); không có đường làm tay, chỉ gõ lại `/goal`.
  3. "Chạy lại Neon cho head này" mà `start` báo `busy` vì PR khác: **"Hàng mới, gắn theo giờ"**.
     - Comment quyết định có dòng đầu cố định ``Quyết định Owner (<ngày>): Chạy lại Neon cho head `<sha7>` ``.
     - Bảng bước của `auto-issues` có hàng "Neon chạy lại chờ lượt", trên hàng "Neon lỗi". Khi comment đó đăng sau giờ bắt đầu của lần chạy lỗi: `stop` + `start` lại; `busy` thì chờ `sleep --timeout 5`, không hỏi lại Owner.
     - Quyết định chỉ áp cho lần lỗi nó trả lời.
     - Phương án không chọn: sửa `start` của `tools/neon-review.mjs` để dời lần chạy đã kết thúc trước khi báo `busy`; giữ như cũ, hỏi lại mỗi nhịp.
- **Việc kéo theo, sau khi duyệt:** một Issue công cụ pipeline (K49: chỉ làm khi pipeline không chạy, như DS-0 ở M14 và M15): skill `auto-issues` (bước giao Neon, chờ đủ hai kết quả, gửi báo cáo Neon cho phiên review, chỉ hành động trên REVIEW cuối, kiểm sau chạy, xử lý hạn mức và lỗi), skill `review-pr` (đọc báo cáo Neon sau khi tự kết luận, kiểm từng mục, đăng REVIEW cuối), một lệnh `tools/` dựng thư mục và chạy / tiếp tục `agy` kèm test, khuôn prompt; `CLAUDE.md` bước 4. Chi tiết cơ chế để Issue này chốt: cách nhận ra REVIEW cuối (ví dụ một dòng `Neon: …` trong REVIEW), thứ tự khi Neon xong trước review của Claude, head không đổi (`XIN XEM LẠI`) thì có chạy lại Neon không, có thêm kiểm vào `merge-pr` không.
- **Siết cấu hình chạy Neon là cổng G6** (Owner quyết 02/12/2026, chat ở Home PC: "Tính là G6"; theo ghi chú Low / S của review vòng 1 PR #1638): ba luật deny của project `neon-review` chưa phủ mọi đường ghi (Cách chạy, trên), và luật quyền Claude Code không đòi `--project neon-review`. Issue công cụ ở trên soạn đề xuất siết cấu hình của máy (luật deny của project, luật quyền Claude Code) và dừng ở G6; Owner duyệt rồi tự sửa cấu hình, như luật quyền hiện có. Owner đã duyệt đề xuất ở G6 ngày 02–03/12/2026 (T-550 #1648, https://github.com/AlexH-AI/Project-2C/issues/1648#issuecomment-7350944421; bảng thử và các mục (a)–(i) ở `docs/setup/neon-review.md` mục 6); cấu hình được duyệt ghi ở gạch "Cách chạy" trên.

`CLAUDE.md` (Mô hình thực hiện), `docs/PROJECT-STATE.md` (Execution model, Current OWNER decisions), `docs/PROJECT-PLAN.md` (§0 dòng Mô hình làm việc, §3.1 dòng Antigravity IDE và dòng Gemini 4 Neon, §7.2 C1) và `docs/decisions/README.md` (dòng ADR-0001) sửa theo phụ lục này.

## Phụ lục — `auto-issues` chạy với 3 phiên con: `coding-ses`, `review-ses`, `docs-ses` (M18 — Accepted G1, Owner quyết 05/12/2026 · T-560 #1684)

Owner 05/12/2026, chat ở Home PC (phiên thường Opus, sau `/handoff`), nguyên văn:

> Đổi từ 4 session con: coding-ses1, 2 và review-1,2 về 2 session: coding-ses và review-ses
> Coding-ses: thực thi các yêu cầu viết code, sửa code sau khi nhận kết quả review:changes, test, push pr
> review-ses: làm review, không đổi về luật, chỉ là thu gọn từ 4 xuống 2 session con.
> Thêm 1 session con là: docs-ses: nơi các tác vụ auto-issue mẹ yêu cầu làm các pr docs, ghi lại sổ ghi chú, gom nhãn issue, tạo issue mới thay vì hiện tại là đưa trở về coding-ses1,2 làm

M11 mục 1 ghi 4 phiên con Owner chốt ngày 01/11/2026, nên đổi số phiên là cổng G1. Claude soạn phụ lục này trong PR #1685 của T-560 #1684, cùng các lựa chọn mặc định dưới; Owner duyệt cùng ngày, cả bảy lựa chọn như đề xuất: "Duyệt M18".

- **Ba phiên con** (bảng phiên của skill `auto-issues`):
  - `coding-ses`, checkout chính: làm Issue (§3.1); sửa theo CI đỏ, `REVIEW: CHANGES`, tin gộp, `main` đi trước (§3.3–§3.4b, §3.8); test, push PR.
  - `review-ses`, `Project-2C-review`: `review-pr` mỗi head (§3.2), kiểm báo cáo Neon thành REVIEW cuối (§3.2b). Luật review không đổi.
  - `docs-ses`, thư mục checkout chính nhưng không đổi nhánh, không commit ở đó: PR sổ (§3.5), đề xuất gom sổ (§3.6), tạo Issue và PR gắn nhãn sổ (§3.7); mỗi PR trong worktree riêng như trước.
- **Mỗi loại việc một phiên:** việc mới thì `/clear` đúng phiên của loại đó. Bỏ cách chọn "ít dùng gần nhất" và "thử phiên sinh đôi". Việc tiếp của cùng PR vẫn quay về phiên đang giữ nó, không `/clear`.
- **Giữ nguyên:**
  - phiên con chạy lần lượt (mỗi lúc một phiên); Issue xong khi PR sổ đã merge;
  - review song song CI (M15); Neon và REVIEW cuối (M17);
  - merge qua `merge-pr`, rào "không tự sửa", cổng G1–G8;
  - `tools/` không đổi: dòng `Phiên code: … (auto-issues)` của thân PR và câu `Phiên review: … (auto-issues)` của REVIEW đọc mọi tên phiên (`PIPELINE_LINE` của `tools/pr-core.mjs`, `PIPELINE` của `tools/neon-review-core.mjs`).
- **Lựa chọn Claude đặt mặc định** (Owner duyệt ở G1 ngày 05/12/2026, không đổi lựa chọn nào):
  1. PR sổ chuyển từ phiên review đã PASS sang `docs-ses`. Câu của Owner nói các việc docs trước đây "đưa trở về coding-ses1,2"; thật ra trước M18 PR sổ do phiên review viết (không `/clear`), còn đề xuất gom sổ và tạo Issue do phiên code. `docs-ses` `/clear` trước PR sổ và đọc mọi comment REVIEW trên GitHub, như brief §3.5 vốn đòi (đọc cả vòng do phiên khác viết). Phương án không chọn: giữ PR sổ ở `review-ses` (phiên vừa PASS còn context của REVIEW).
  2. Issue trong hàng đợi, kể cả Issue chỉ sửa docs, vẫn là việc của `coding-ses` theo quy trình một task; `docs-ses` chỉ làm PR docs và Issue của chính pipeline. Phương án không chọn: giao Issue chỉ sửa docs cho `docs-ses`.
  3. Vẫn chạy lần lượt: `docs-ses` không chạy cùng `coding-ses`, Issue kế chỉ bắt đầu khi PR sổ của Issue trước đã merge, nên thời gian một đợt không đổi. Phương án không chọn: cho Issue kế bắt đầu khi PR sổ còn viết (đổi định nghĩa "Issue xong" của skill §2 và thứ tự của M11).
  4. Pipeline chỉ dùng `Project-2C-review`; `Project-2C-review-2` giữ cho review song song ngoài pipeline (ADR-0017 phụ lục).
  5. `/clear` bị từ chối thì hỏi Owner ngay, vì không còn phiên sinh đôi để thử.
  6. Phiên nhận việc mới bị `/clear`, nên context của việc trước cùng loại không còn trong phiên (trước đây cách chọn "ít dùng gần nhất" giữ lại một việc). Kết quả vẫn ở GitHub: PR, comment REVIEW, PR sổ.
  7. PR mở trước M18 (dòng `Phiên code: coding-ses1 …`) hay PR của một đợt trước: coi như phiên code không còn; `/clear` `coding-ses` và brief thêm câu "đọc Issue, PR và comment REVIEW trước khi làm" (luật sẵn có của skill). Từ M25, `tools/pipeline-next.mjs` quyết: `coding-ses` còn giữ Issue hay PR đó (thẻ của dòng `AUTO-CHILD` cuối) thì giao tiếp, không `/clear`.
- **Thay câu:**
  - M11 mục 1 (4 phiên con và thư mục của chúng) và đoạn "Giới hạn của app desktop" ("mở đủ 4 phiên con"): 3 phiên như trên.
  - M15, Hệ quả, "chỉ phiên review của PASS mới nhất giữ việc dở (PR sổ)": không còn, PR sổ do `docs-ses` viết.

  Thân M11, M15 giữ làm lịch sử.
- **K49:** công cụ pipeline, như M15, M17: chỉ làm khi pipeline không chạy (đợt T-554 / T-555 đã in `AUTO: XONG` ngày 05/12/2026). Có hiệu lực từ khi PR của T-560 merge; đợt kế (#1681 → #1682) chạy theo bản này, ở một phiên điều phối mới.

`CLAUDE.md` (Mô hình thực hiện), skill `auto-issues`, `docs/decisions/README.md` (dòng ADR-0001) và `docs/PROJECT-STATE.md` (Current OWNER decisions) sửa theo phụ lục này.

## Phụ lục — bỏ "chỉ Claude Code": Neon làm việc như Claude; pipeline `agy-issues` của Neon (M19 — Accepted G1 + G6, Owner quyết 06–07/12/2026 · PR #1733)

Owner 06/12/2026, chat ở Home PC (phiên thường Opus), nguyên văn:

> Claude sắp chạm hạn mức tuần và 3 ngày mới reset và anh đang còn rất nhiều hạn mức của Agy Neon. Anh muốn:
> 1. Sửa lại Project-2C này không phải chỉ thực hiện bởi Claude, bỏ đi mục ghi chú này.
> 2. Ra prompt để Agy Neon tạo skill auto-issue riêng của nó để nó tự chạy làm chuỗi với quy trình như auto-issue hiện tại nhưng có 2 vấn đề:
> * 1 là không có Claude làm review, chỉ Neon review
> * 2 là các conversation của Agy không có lệnh /clear hay /new vậy phải làm cách nào để tránh có quá nhiều conversation ở side bar Agy

Đổi mục 1, 2 của ADR (ai viết code) là cổng G1. Cho Neon dùng `gh` và `git push` bằng tài khoản Owner là G6, vì M17 coi siết cấu hình chạy Neon là G6 và luật deny của M17 có để chặn đúng việc đó. Claude hỏi bốn câu; Owner chọn ngày 07/12/2026 (comment quyết định trên PR #1733): "Claude + Neon (Recommended)", "Duyệt, kèm luật chặn (Recommended)", "Mọi mức như auto-issues", "Phiên Claude sạch (Recommended)" (câu cuối: ai review PR này). Sau khi PR mở, Claude hỏi thêm hai câu về các mặc định đã soạn; Owner chọn cùng ngày: "Không trần như M11", "Duyệt cả ba (Recommended)".

- **Ai làm:** Claude Code và Gemini 4 Neon (agent của Antigravity, `agy` bản gốc, gói Google AI Pro của Owner) cùng làm spec, code, test, review, tài liệu, theo cùng luật của repo: `CLAUDE.md`, quy trình một task, cổng G1–G8, review ở phiên hay conversation sạch, merge qua `tools/merge-pr.mjs`. Model và mức suy luận của Neon do Owner chọn, như M1. OpenCode, Muse Code, Cursor, Codex không đổi: không viết code; các bên review đóng phase giữ như M2, M4–M13, M16.
- **Pipeline `agy-issues` của Neon:** chạy hàng đợi Issue như `auto-issues` (M11, M15, M18), khác ở:
  - chỉ Neon review: mỗi head một conversation Neon mới, không phải conversation đã viết code, theo skill `review-pr`, đăng `REVIEW:` như phiên review của Claude. Không có `tools/neon-review.mjs`, báo cáo `REVIEW-NEON:` hay REVIEW cuối: M17 chỉ áp cho `auto-issues`;
  - quyền merge: mọi mức, như M11 (`merge-pr --owner` cho `risk:med` / `risk:high`);
  - dấu PR riêng: thân PR ghi `Phiên code: … (agy-issues)`, không khớp dòng `(auto-issues)` mà `merge-pr` dùng cho luật REVIEW cuối của M17;
  - mỗi việc mới một conversation con mới (thay cho `/clear`), việc tiếp của cùng PR quay về conversation đang giữ nó, và conversation con được xóa khi Issue xong để sidebar của Antigravity không đầy. Cơ chế cụ thể do skill chốt sau khi thử trên máy.
- **G6, Owner duyệt "kèm luật chặn":** conversation con của `agy-issues` chạy không `--sandbox`, với `gh` và `git push` của Owner, kèm luật deny ghim ở mọi lần chạy: không `gh pr merge` gõ thẳng (chỉ phiên điều phối merge, qua `merge-pr`), không ghi file trong rào "không tự sửa". Ruleset `protect-main` và hook `.githooks/pre-push` vẫn chặn push lên `main`. Bộ luật cụ thể và bảng thử nằm ở PR skill của Neon; Owner duyệt ở PR đó. Cấu hình chạy `tools/neon-review.mjs` của M17 không đổi.
- **Vòng review:** lặp tới PASS, không trần, như M11 (Owner chọn "Không trần như M11"). Phương án không chọn: tối đa 3 vòng `CHANGES` rồi hỏi Owner (Claude đề xuất, vì thước chặn của Neon lệch ở bài thử M17: 7 mục chặn so với 1 của Claude, `CHANGES` sai ở PR #1630); tối đa 5 vòng. Vòng lặp vẫn dừng hỏi Owner khi phiên code báo `KHÔNG ĐỒNG Ý` hay `CẦN OWNER`, như `auto-issues`.
- **Ba điểm Claude soạn, Owner duyệt** ("Duyệt cả ba (Recommended)"; phương án không chọn: để Neon đề xuất lại ở PR skill):
  1. Hai pipeline không chạy cùng lúc. Khi một pipeline chạy, không phiên nào khác làm ở checkout chính hay `Project-2C-review`.
  2. Rào "không tự sửa" của `agy-issues` là rào của `auto-issues`, cộng thư mục skill của chính nó và `AGENTS.md`, `GEMINI.md`, `.agent/**`, `.agents/**` ở gốc repo: `agy` nạp quy tắc và hook từ thư mục làm việc, và hook chạy ngoài sandbox (`docs/setup/neon-review.md`, lần Q2, Q5, Q8).
  3. PR skill của Neon nằm trong rào: Owner chọn người review và bảo merge; không chạy skill từ nhánh.
- **Thay câu:** mục 1, 2 của ADR (chỉ Claude Code; không agent ngoài Claude viết code); M3 ("chỉ Claude Code viết code … giữ tới v1.0"); M8 gạch "Giữ nguyên" (agent ngoài Claude không viết code: nay trừ Neon); M16 câu phiên Antigravity chạy Neon không mở checkout chính hay worktree review: chỉ còn áp cho review đóng phase; M17 "`REVIEW: PASS` / `CHANGES` vẫn chỉ do phiên review của Claude đăng": chỉ còn áp cho `auto-issues`. Thân các phụ lục đó giữ làm lịch sử.
- **Việc kéo theo:** Neon dựng skill `agy-issues` và `docs/setup/agy-issues.md` trong một PR riêng, theo prompt Claude soạn ở `docs/setup/neon-agy-issues-prompt.md`.

`CLAUDE.md` (tiêu đề, Mô hình thực hiện), `README.md` (câu mở đầu), `docs/PROJECT-STATE.md` (Execution model, Current OWNER decisions), `docs/PROJECT-PLAN.md` (tiêu đề, ghi chú cập nhật 11/10/2026, §0 dòng Mô hình làm việc, §3.1 dòng Claude Code, dòng Antigravity IDE và dòng Gemini 4 Neon, ghi chú dưới §3.2 và §4.1, gạch `CLAUDE.md` của §4.1 "Cơ chế kỹ thuật", §7.2 C1), `docs/README.md` (dòng `PROJECT-PLAN.md`), `docs/process/REVIEW-CHECKLIST.md` (câu mở đầu) và `docs/decisions/README.md` (dòng ADR-0001) sửa theo phụ lục này.

## Phụ lục — GPT (Codex) tạm thay Neon làm người review thứ hai của `auto-issues` (M20 — Accepted G1 + G4 + G6, Owner quyết 09/12/2026 · PR #1753)

Owner 09/12/2026, chat ở Home PC (phiên thường Opus), nguyên văn:

> anh có thể hết hạn mức tuần của Gemini Neon trước khi Claude hết, và anh có 1 acc chatgpt business standard và vẫn muốn tiếp tục project. Việc có thêm 1 reviewer thứ 2 cùng làm với Claude là để tìm thêm lỗi, trong trường hợp phải tạm thay thế Neon đợi hết tuần thì Claude có gọi được Gpt Sol 6.2 xhigh thay thế Neon không?
> Có lẽ phải cần thêm 1 skill auto-issue-gpt hoặc 2 gì đó cho thay đổi này, hãy tìm hướng tối ưu nhất

Claude trình ba hướng (chạy không có người review thứ hai khi Neon hết hạn mức; một pipeline với ô người review thứ hai Neon hoặc GPT; chép skill và lệnh riêng cho GPT), đề xuất hướng thứ hai, và một bài thử trước. Owner: "Duyệt bài thử". Trong bài thử Owner duyệt thêm hai việc trên máy: gỡ hai ACE do bài thử để lại ("Gỡ hai ACE (Recommended)") và cập nhật Codex CLI ("Cập nhật 0.175.0 (Recommended)"). Sau bài thử: "Soạn M20". Cổng: G1 vì M2, M16 ghi Codex "không review PR task" và vì đổi bước của `auto-issues` (như M17); G4 vì đưa Codex CLI và gói ChatGPT Business vào pipeline; G6 vì cấu hình chạy một agent ngoài trên máy Owner (M17 coi siết cấu hình chạy Neon là G6). Claude soạn phụ lục trong PR #1753 với bốn lựa chọn; Owner trả lời cùng ngày (comment quyết định trên PR #1753), ba câu theo đề xuất, câu đầu đổi ngưỡng: "như recommend nhưng ngưỡng tự chuyển > 30 phút thay vì 6 tiếng".

- **Bài thử** (09/12/2026, `docs/reviews/2026-12-09-thu-gpt-review-pr.md`, báo cáo gốc `docs/reviews/raw/2026-12-09/gpt-pr/`; bảng thử sandbox và cấu hình: `docs/setup/gpt-review.md`):
  - Codex CLI 0.175.0, `gpt-6.2-sol` mức `xhigh`, gói Business (`plan_type: team`). Bản 0.162.1 bị từ chối model này.
  - GPT review lại PR #1715 ở head `224556e`, head mà cả Neon lẫn REVIEW cuối của Claude đã có: bắt đủ bốn mục từ Low trở lên của REVIEW cuối, gồm mục chặn duy nhất (ô KPI ghi phần trăm âm) và một mục Neon sót (cờ `computed`); sót hai mục Nit; 0 phát hiện sai. Neon ở cùng head: 3 / 4 mục từ Low trở lên và 1 / 2 mục Nit. Thước chặn lệch như Neon: GPT xếp chặn 3, Claude 1. Một PR, chưa đủ để kết luận chung. Lần chạy đầu bị nhiễm (thân PR sửa sau REVIEW gợi mục chặn), không chấm.
  - Mỗi head ≈ 11–12 phút (Neon ≈ 13–18), ≈ 13–14 % cửa sổ 5 giờ và ≈ 2 % cửa sổ tuần của gói, chung với phần Owner dùng ChatGPT / Codex khác. Gói không có credit trả thêm (`credits.has_credits: false`).
  - Sandbox của Codex: ghi chỉ thư mục chạy và `%TEMP%`, mạng ngoài chặn, `127.0.0.1` mở (build web, e2e trên Edge chạy được), lệnh chạy dưới tài khoản riêng `codexsandboxoffline`; nhưng **đọc được toàn máy**, gồm `~\.claude` và `~\.codex`, và luật chặn đọc của Codex không dùng được (ghi ACL `DENY` cố định cho cả nhóm sandbox, ACL cũ mồ côi khi đổi luật; bài thử đã làm hỏng các phiên Codex có sandbox của máy tới khi gỡ). `--ignore-user-config` vẫn để lại tool web, ChatGPT Apps, agent con, skill của thư mục người dùng và nguyên env: mỗi thứ cần một cờ.
- **Quyết định:**
  - **Vai trò: GPT là người review thứ hai thay Neon khi Neon không chạy được.** Mọi luật của M17 giữ nguyên, với "báo cáo của người review thứ hai" thay "báo cáo Neon": phiên điều phối chờ đủ `REVIEW:` của Claude và báo cáo của head, không trần; báo cáo có phát hiện thì phiên review đã đăng REVIEW đó kiểm từng mục trên code và đăng REVIEW cuối; kết luận của GPT không tự quyết gì; mỗi lúc một lần chạy trên máy (Neon hay GPT); hết hạn mức thì chờ tới giờ mở lại rồi tiếp tục cùng cuộc chat (`codex exec resume`), không trần; lỗi không tự hết thì dừng, hỏi Owner. Codex vẫn không viết code.
  - **Khi nào chuyển sang GPT** (lựa chọn 1; ngưỡng sửa 12/12/2026): lần chạy Neon của head báo hết hạn mức với giờ mở lại cách hiện tại quá **2 phút** thì phiên điều phối dừng lần chạy Neon, chạy GPT cho cùng head, và phần còn lại của đợt dùng GPT; đợt sau về Neon. Owner cũng chọn GPT được ngay từ `/goal`. Hạn mức mở lại trong 2 phút (đúng 2 phút cũng vậy) thì vẫn chờ Neon như M17. Phiên điều phối chỉ thấy việc chuyển ở nhịp đọc người review thứ hai, nên việc chuyển có thể tới muộn hơn 2 phút: ở nhịp kế khi một lệnh chờ khác đang chạy (tối đa 15 phút), hay sau khi phiên code của PR xong lượt hoặc Owner trả lời câu nó hỏi (hàng "Chuyển GPT" của skill `auto-issues` §2). GPT hết hạn mức thì chờ, không trần. Biên ghim trong code (`SWITCH_AFTER_MS` của `tools/auto-wait-core.mjs`), phiên điều phối không tự tính giờ.
    - Bản 09/12/2026 ghi 30 phút (Owner: "như recommend nhưng ngưỡng tự chuyển > 30 phút thay vì 6 tiếng"). Owner đổi ngày 12/12/2026, sau khi lần chạy Neon của PR #1792 hết hạn mức, mở lại sau ≈ 21 giờ và giữ khóa chung cả thời gian đó. Claude hỏi có đổi ngưỡng thành 3 phút không; Owner: "Sửa lại khi neon báo hết hạn mức là đợi 2 phút rồi chuyển sang gpt review ngay", "đợi 2 phút thôi" (comment quyết định https://github.com/AlexH-AI/Project-2C/issues/1759#issuecomment-7647809660 trên T-579 #1759; T-579 sửa luật ở phụ lục này, `CLAUDE.md`, `docs/PROJECT-STATE.md`, `docs/PROJECT-PLAN.md`).
    - Câu "chuyển có thể tới muộn hơn 2 phút" sửa ngày 21/12/2026 (T-627 #1864, ghi chú review PR #1803): bản 12/12 ghi "phiên điều phối không bao giờ chờ Neon hết hạn mức quá 2 phút", nhưng skill `auto-issues` chỉ thấy việc chuyển ở nhịp đọc người review thứ hai, và hàng "Chuyển GPT" chờ phiên code của PR xong lượt hay Owner trả lời. Owner chọn "Thêm vế (Recommended)", rồi "Duyệt câu sửa (Recommended)" cho câu hiện có ở trên (câu lần một còn sót lúc phiên code chờ Owner). Phương án không chọn: "Bịt khoảng trễ", giữ câu cũ và đổi pipeline cho đúng câu đó (vượt ngân sách của T-627); "Giữ câu lúc nãy". Luật chuyển và code không đổi (comment quyết định https://github.com/AlexH-AI/Project-2C/issues/1864#issuecomment-7891223514).
  - **Báo cáo** (lựa chọn 2): dòng đầu `REVIEW-GPT: PASS | CHANGES`, mã phát hiện `GPT-<N>-<k>`, cùng khuôn với `REVIEW-NEON:`. REVIEW cuối có dòng ``GPT: đã kiểm REVIEW-GPT `<sha7>` …`` thay dòng `Neon:`. Báo cáo tính cho head là báo cáo do lần chạy của máy cho head đó đăng, Neon hay GPT, theo file trạng thái (như T-556).
  - **Một lệnh, một skill.** Mở rộng `tools/neon-review.mjs` thêm bộ chạy `gpt`: cùng cách dựng thư mục chạy với Neon (`code\`, `inputs\`, `out\`), dưới gốc riêng của GPT theo G6 (d) ở mục 5 của `docs/setup/gpt-review.md`; cùng đầu vào, khuôn prompt không còn tên riêng, kiểm sau chạy, đăng comment; khóa "mỗi lúc một lần chạy trên máy" và file trạng thái chọn báo cáo tính cho head dùng chung cho hai gốc, chỗ đặt do Issue công cụ 1 (Việc kéo theo) chốt theo lệnh thật (sửa 10/12/2026; bản 09/12: "cùng thư mục chạy, đầu vào, khuôn prompt không còn tên riêng, file trạng thái, kiểm sau chạy, đăng comment"); phần riêng của GPT: lệnh `codex exec` ghim, cách đọc hạn mức (`rate_limits` trong log phiên) và tiếp tục, hai bước kiểm sau chạy thêm (G6 (f)). Skill `auto-issues` và `review-pr` thêm ô "người review thứ hai", không chép thành skill `auto-issues-gpt`. File mới, nếu có, đặt tên `tools/neon-review-*` để nằm trong rào "không tự sửa".
  - **Model và mức suy luận:** Owner chọn (M1). Lệnh đọc đúng hai khóa `model`, `model_reasoning_effort` của `~\.codex\config.toml` và không nạp phần còn lại của file; thiếu thì `gpt-6.2-sol` / `xhigh`. Comment ghi model và mức theo log phiên, không theo tự khai (bài thử: GPT tự khai "GPT-6", không biết mức).
  - **G4:**
    - Codex CLI bản gốc của OpenAI (npm `@openai/codex`, từ 0.175.0); công cụ này đã có trên máy cho review đóng phase (M2, M10–M13).
    - Dùng gói ChatGPT Business Owner đã có. Không tốn thêm khi không mua credit; pipeline không mua credit, không dùng "usage limit reset"; hết hạn mức thì chờ.
    - Owner tự đăng nhập; không phiên Claude nào đăng nhập, đọc, in hay lưu `~\.codex\auth.json` (như M13, M16, M17).
    - **Điều khoản:** `codex exec` là chế độ không tương tác chính thức của Codex CLI, nhưng Claude chưa tìm thấy văn bản của OpenAI nói rõ việc gọi nó tự động từ một harness khác bằng đăng nhập ChatGPT. Owner xác nhận ở G4 (lựa chọn 4): "Xác nhận được phép".
  - **G6** (Owner duyệt 09/12/2026, lựa chọn 3): cấu hình ở `docs/setup/gpt-review.md` mục 5:
    - (a) bản gốc ≥ 0.175.0, chạy lại bài thử E1–E5 mỗi lần nâng CLI;
    - (b) cờ ghim;
    - (c) lọc env;
    - (d) sandbox `elevated`, hồ sơ `:workspace`, không luật "deny";
    - (e) kiểm trước mỗi lượt;
    - (f) kiểm sau chạy thêm soát log `--json` và quét bí mật trong báo cáo;
    - (g) đầu vào của head;
    - (h) quyền Claude Code.

    Chỗ hở Owner chấp nhận: lệnh của GPT đọc được toàn máy (gồm đăng nhập của Claude Code và Codex), bù bằng (f) và prompt, là bộ dò chứ không phải tường; `%TEMP%` ghi được như Neon.
  - **Phạm vi:** PR code của `auto-issues`, gồm PR của pipeline làm tay (`auto-issues` §5, `review-pr` §5). Không áp cho `agy-issues` (Neon hết hạn mức thì pipeline đó chờ, hay Owner chạy `auto-issues` thay), review đóng phase (M16 giữ), PR chỉ docs, PR sổ.
  - **Máy:** chỉ máy đã dựng cả Neon (M17) lẫn Codex theo `docs/setup/gpt-review.md` (Home PC).
  - **Hiệu lực:** từ PR của T-579 #1759, Issue công cụ cuối của "Việc kéo theo" (sau T-577 #1757, T-578 #1758, T-595 #1787); K49: chỉ làm khi pipeline không chạy. Trước đó, Neon hết hạn mức tuần thì pipeline chờ như M17, hay Owner làm task tay theo quy trình một task (PR ngoài pipeline không có người review thứ hai).
- **Thay câu:** M2, M16 ("không review PR task"): thêm ngoại lệ cho GPT qua Codex theo phụ lục này, như M17 cho Neon. M17: "báo cáo Neon", "REVIEW-NEON", dòng `Neon:` đọc là của người review thứ hai đã chạy cho head. M19 (Codex không viết code) không đổi. Thân M2, M16, M17 giữ làm lịch sử.
- **Phương án đã cân nhắc:**
  - Skill `auto-issues-gpt` và lệnh `gpt-review` riêng (gợi ý của Owner): loại. Phải chép 511 dòng skill và ≈ 1.200 dòng lệnh đã vá qua nhiều vòng review và G6. Hai bản sẽ lệch nhau, và thêm một pipeline phải giữ không chạy cùng lúc. Khác biệt giữa Neon và GPT chỉ ở cách gọi agent.
  - Chạy cả Neon và GPT ở mỗi head: chưa đề xuất. Tốn hai hạn mức và thêm một lượt kiểm, chưa có số đo lợi ích; có thể xét sau vài đợt.
  - GPT thay hẳn Neon: loại. Owner hỏi thay tạm, và bài thử mới một PR.
  - Chạy không có người review thứ hai khi Neon hết hạn mức: giữ làm đường lùi tay (task ngoài pipeline), không đổi luật chờ của M17.
  - Luật chặn đọc của Codex: loại (ACL cố định, mồ côi; bài thử S2, S3).
  - Dùng config người dùng thay `--ignore-user-config`: loại. Config bật plugin computer-use, browser, MCP `node_repl`, và trust `C:\workspace\Project-2C`.
- **Lựa chọn của Owner ở G1 / G4 / G6** (09/12/2026, comment quyết định trên PR #1753):
  1. Khi nào chuyển sang GPT: "như recommend nhưng ngưỡng tự chuyển > 30 phút thay vì 6 tiếng" (Claude đề xuất 6 giờ). Phương án không chọn: chỉ khi Owner ghi trong `/goal`; hỏi Owner mỗi lần Neon hết hạn mức dài. Owner đổi ngưỡng thành 2 phút ngày 12/12/2026 (gạch "Khi nào chuyển sang GPT" ở trên).
  2. Nhãn báo cáo: "REVIEW-GPT riêng (Recommended)". Phương án không chọn: giữ `REVIEW-NEON:` và dòng `Neon:` cho cả hai, ghi tên model ở dòng hai (ít sửa công cụ hơn, nhưng gây hiểu nhầm trên PR public).
  3. G6: "Duyệt (a)–(h) (Recommended)", với chỗ hở đã nêu. Phương án không chọn: chưa duyệt, chờ cách chặn đọc tận gốc (một tài khoản Windows riêng, hay bản Codex có luật đọc dùng được).
  4. G4 điều khoản: "Xác nhận được phép". Phương án không chọn: chưa dùng tới khi Owner đọc xong điều khoản.
- **Việc kéo theo** (K49, công cụ pipeline, làm tay khi pipeline không chạy, như M17; Issue tạo khi Owner bảo):
  - Issue công cụ 1: bộ chạy `gpt` của `tools/neon-review.mjs` theo G6, test với `codex` giả, cập nhật `docs/setup/gpt-review.md` theo lệnh thật, rồi chạy thật `start <N> --dry-run` trên một PR đã merge.
  - Issue công cụ 2: nối vào pipeline. Gồm skill `auto-issues` (ô người review thứ hai, luật chuyển, nay là 2 phút), `review-pr` (kiểm báo cáo của người review thứ hai, dòng `GPT:`), `tools/session-core.mjs`, `pr-core.mjs`, `auto-wait*`, `pr-status.mjs`, `merge-pr.mjs` (đọc `REVIEW-GPT:` và dòng `GPT:`); `CLAUDE.md` bước 4 của quy trình một task.
  - **Tách thành ba Issue** (Owner 10/12/2026, chat ở Home PC: "ra issue cho hai issue công cụ M20", chọn "Ba Issue (Recommended)"; phương án không chọn: "Hai Issue, nhận cỡ"): Issue công cụ 1 tách thành T-577 #1757 (phần thuần: `REVIEW-GPT`, báo cáo đọc theo nhãn) và T-578 #1758 (bộ chạy: `start --reviewer gpt`, khóa chung hai gốc, `status` / `stop` đọc cả hai gốc); Issue công cụ 2 là T-579 #1759. Owner thêm T-595 #1787 ngày 12/12/2026 ("Tách mục siết G6 (Recommended)": siết bộ dò của G6 (f) ở các dạng đường dẫn khác, tách từ ghi chú của review T-578), làm sau T-578, trước T-579. T-577, T-578, T-595 merge trước; M20 có hiệu lực từ PR của T-579 (gạch "Hiệu lực").

`CLAUDE.md` (Mô hình thực hiện), `docs/PROJECT-STATE.md` (Execution model, Current OWNER decisions), `docs/PROJECT-PLAN.md` (§0 dòng Mô hình làm việc, §3.1 dòng Codex, §7.2 C1), `docs/README.md` (dòng `reviews/raw/<ngày>/`) và `docs/decisions/README.md` (dòng ADR-0001) sửa theo phụ lục này.

## Phụ lục — một nơi cho mỗi quyết định, xoay vòng phần RESOLVED của sổ (M21 — Accepted G1, Owner quyết 19/12/2026 · T-642 #1941)

Owner 19/12/2026, chat ở Home PC (phiên thường): "nhìn vào lượng tài liệu nhiều vậy hãy đưa ra đề nghị để tối ưu hóa quy trình viết tài liệu và hướng xử lý với lượng tài liệu lớn hiện tại mà không bị ảnh hưởng đến thông tin quan trọng và giá trị".

Diễn biến cùng ngày:

- Claude đề xuất; Neon trả lời cùng câu hỏi. Claude kiểm từng số liệu và đề xuất của Neon trên repo rồi đưa kế hoạch gộp. Trong kế hoạch có hai luật:
  - "một quyết định chỉ có một nhà, không mở Issue 'Ghi quyết định Owner' nữa";
  - "đóng băng RESOLVED vào file lưu trữ".
- Owner: "Chốt kế hoạch gộp".
- Khi soạn Issue, Claude thấy review đóng phase vẫn đọc phần RESOLVED, nên hỏi lại cách làm với phần đó. Owner chọn "Xoay vòng (Recommended)". Theo lời tả của phương án đó trong câu hỏi (tóm lại): luật "đã sửa → RESOLVED" giữ như cũ; hôm đó dời nguyên văn toàn bộ RESOLVED sang một file lưu trữ ghi một lần; về sau mỗi lần gom sổ lại dời tiếp sang một file lưu trữ mới. Phương án Owner bỏ là "Xong là xóa".

- **Số đo** (`main` `bb40b282`):
  - Sổ ghi chú dài 1.491.737 byte, trong đó phần RESOLVED chiếm 60,6%.
  - 92 trong 209 commit có ngày từ 00:00 ngày 01/12/2026 là PR sổ ("record the notes").
  - Số dòng có chữ "Owner quyết": 15 ở `CLAUDE.md`, 22 ở ADR này, 21 ở spec Phase 6 phản hồi, 13 ở skill `auto-issues`.
  - Mục "Current phase" của `docs/PROJECT-STATE.md` còn ghi tình trạng ngày 11/10/2026.
- **Luật:**
  1. **Một nơi cho mỗi quyết định.** Lời kể của một quyết định Owner (câu Owner nói, phương án bỏ, lý do) ghi ở đúng một nơi:
     - quy trình, cách làm việc → phụ lục của ADR này hay của ADR vùng đó;
     - thiết kế → ADR của vùng;
     - sản phẩm, lịch đợt, phương án chọn khi ra Issue → "Current OWNER decisions" của `docs/PROJECT-STATE.md`.

     Spec, `CLAUDE.md`, rules và skill chỉ đổi phần luật hay bảng mà quyết định làm đổi (ví dụ tên đích, lịch đợt của spec Phase 6 phản hồi). Nơi khác chỉ trỏ mã phụ lục, hay ngày kèm link comment quyết định. Không chép lời kể sang các nơi đó.
  2. **Không mở Issue riêng chỉ để ghi quyết định Owner** (như T-531, T-533, T-563, T-598).
     - Lời kể (luật 1) và các chỗ luật hay bảng đổi theo đi trong PR của Issue đầu tiên cần quyết định đó: Issue đầu của đợt, hay Issue đầu của lần gom sổ.
     - Cách làm này do Claude đề xuất trong T-642; Owner duyệt cùng G1 của PR đó.
  3. **Xoay vòng RESOLVED.** Luật "mục đã sửa chuyển sang RESOLVED ở PR sổ sau review" (T-261) giữ nguyên.
     - **Khi nào:** sau mỗi lần gom sổ.
     - **Cách làm:** một PR docs có review dời nguyên văn các mục RESOLVED của sổ sang một file lưu trữ mới `docs/state/archive/review-notes-resolved-<ngày>.md`, như T-640 (#1939). Phần đầu file ghi SHA nguồn và khoảng dòng; phần dưới dòng `---` đúng byte của các mục; thân PR có script kiểm.
     - File lưu trữ không sửa sau khi merge. Review đóng phase đọc phần RESOLVED của sổ và mọi file lưu trữ.
  4. **File nạp mỗi phiên** (`CLAUDE.md`, `.claude/rules/*.md`, skill): chữ viết mới ghi luật đang hiệu lực kèm mã (ví dụ "(M14)"). Xuất xứ, ngày, câu Owner và "trước đó…" ghi ở phụ lục theo luật 1. Chữ có sẵn viết lại, có bảng đối chiếu từng luật (kế hoạch 19/12/2026 là sau G7; làm từ 23/12/2026, M24).
- **Không đổi:**
  - PR sổ chỉ sửa file sổ vẫn không cần review (T-215);
  - báo cáo gốc của review đóng phase lưu nguyên văn ở `docs/reviews/raw/` (`CLAUDE.md`, M16);
  - công cụ và skill.
- **Phương án đã cân nhắc:**
  - Xong là xóa (bỏ mục đã sửa khỏi sổ, lịch sử chỉ còn trong git): loại vì ba lẽ:
    - review đóng phase đọc phần RESOLVED để thử lại lỗi đã sửa (`docs/process/deep-review-phase-1-6.md`);
    - phải sửa `tools/notes-core.mjs` và skill `agy-issues` của Neon;
    - lý do đóng một mục không bằng sửa code (số đo, quyết định) sẽ không còn chỗ trong repo.
  - Đưa báo cáo gốc ra khỏi `main` (nhánh lưu trữ, hay tệp nén ở GitHub Release): loại, trái luật lưu nguyên văn trong repo (`CLAUDE.md`, M16).
  - Ghi sổ thành GitHub Issue: loại. Người review thứ hai đọc sổ trong repo khi không có mạng; đổi chỗ đó là cổng G6.
  - Dời cả phần ACCEPTED: loại, vì `review-pr` đối chiếu OPEN và ACCEPTED trước khi ghi một mục là mới.
- **Sau G7** (kế hoạch đã chốt; Owner đổi ngày 23/12/2026: làm trước G7. Phần `CLAUDE.md` và trần cỡ: M24; phần còn lại: #2075 spec theo miền, #2076 lệnh chọn bước, #2077, #2078, #2079 skill mỏng):
  - viết lại `CLAUDE.md` có bảng đối chiếu, dời luật theo vùng sang `.claude/rules/`. `agy` và người review thứ hai không tự nạp `.claude/rules/` theo `paths:` (Neon nêu ngày 19/12/2026): skill `agy-issues` liệt kê tên từng file rules phải đọc, nên thêm file rules thì sửa cả danh sách đó, hay giữ một bảng định tuyến "vùng file → file rules" ở `CLAUDE.md`;
  - skill mỏng, phần ngoại lệ tách ra `references/`;
  - lệnh chọn bước tiếp của pipeline viết thành code có test;
  - test trần cỡ tài liệu;
  - spec theo miền.

  Cùng đợt 19/12/2026: T-640 (#1939) dời phần RESOLVED lần đầu; T-641 (#1940) thêm `.ignore`.

`CLAUDE.md` (Quy tắc Owner đã chốt), `.claude/commands/handoff.md` (bước 3), `docs/PROJECT-STATE.md` (Current phase, Current OWNER decisions), `docs/decisions/README.md` (dòng ADR-0001) và đầu sổ ghi chú sửa theo phụ lục này.

## Phụ lục — GPT (Codex) làm người review thứ hai chạy song song cho pipeline `agy-issues` (M22 — Accepted G1 + G4 + G6, Owner quyết 21/12/2026 · T-657 #1991)

Owner 21/12/2026, chat ở Home PC (phiên thường, Gemini Helium, sau khi T-627 #1864 đã merge trên `main` `ab086c31`), nguyên văn:

> T-627 #1864 đã làm xong, kiểm tra agy-issue skill để thêm tính năng gọi GPT Astra 6.3 Medium làm reviewer thứ 2 cùng Neon/Helium

Đổi M19 ("không có `tools/neon-review.mjs`… hay REVIEW cuối") và M20 ("Không áp cho `agy-issues`", "chưa đề xuất chạy cả Neon và GPT ở mỗi head") là cổng **G1**; mở rộng phạm vi dùng `codex exec` trên gói ChatGPT Business sang mọi PR code của `agy-issues` là cổng **G4**; sửa `PIPELINE` của `drift()` (`tools/neon-review-core.mjs`), `PIPELINE_LINE` của `isPipelinePr()` (`tools/pr-core.mjs`) và luồng gọi `tools/neon-review.mjs` trong skill `agy-issues` (đều thuộc rào "không tự sửa") là cổng **G6**. Sau khi kiểm repo (`codex-cli 0.177.3`, `agy 1.6.1`), bốn câu hỏi được trình và Owner chọn cả bốn phương án đề xuất (comment quyết định https://github.com/AlexH-AI/Project-2C/issues/1991#issuecomment-7901875449):

1. **Cách chọn model và mức suy luận (`gpt-6.3-astra` / `medium`):** dùng `~\.codex\config.toml` như M20 (Owner tự đặt trên máy; giữ đúng M1 "không ghim model/effort trong repo" và G6(b) của M20). Không chọn: thêm cờ `--model` / `--effort` vào `tools/neon-review.mjs` (đổi G6(b)); ghim thẳng trong code (trái M1).
2. **Chế độ chạy & cổng merge:** chạy **song song** với `review-agy` (Neon/Helium) và CI như M17/M20, kèm **cổng merge cứng**:
   - `drift()` (`tools/neon-review-core.mjs`) bỏ qua thêm `REVIEW:` có `Phiên review: .+\(agy-issues\)`;
   - `isPipelinePr()` (`tools/pr-core.mjs`) khớp thêm `Phiên code: .+\(agy-issues\)`, nên `merge-pr` chặn PR code của `agy-issues` khi `REVIEW: PASS` mới nhất chưa là REVIEW cuối (`GPT: đã kiểm REVIEW-GPT …` hoặc `REVIEW-GPT:` ghi `Phát hiện: 0`); `tools/pr-status.mjs` đổi dòng `second` sang `pipeline PR` / `not a pipeline PR`;
   - skill `agy-issues` thêm điều phối `node tools/neon-review.mjs stop/start <N> --reviewer gpt` (chỉ phiên điều phối gọi từ `C:\workspace\Project-2C-auto`; conversation con vẫn bị chặn ghi cả hai gốc như T-627), lưu `reviewConversationId` / `reviewHead` để nối `--conversation` cho brief §3.2b khi GPT xong sau, và cập nhật §3.5 (`docs-agy` lấy thêm ghi chú `nguồn: GPT (GPT-<N>-<k>)` từ REVIEW cuối, bỏ qua `## GPT` và comment `REVIEW-GPT:` gốc).
   Không chọn: song song nhưng chưa ép ở `merge-pr`; chạy tuần tự GPT trước `review-agy` (chậm thêm ~10–12 phút/head).
3. **Khi GPT hết hạn mức hoặc lỗi:** giống M20 — hết hạn mức thì chờ không trần rồi `resume` cùng thread; lỗi (`failed`, `stale`, `stopped`) thì dừng hỏi Owner (`Quyết định Owner (<dd/mm/yyyy>): Chạy lại GPT cho head \`<sha7>\``); không fallback sang Neon làm reviewer thứ hai (Neon/Helium đã là reviewer thứ nhất). Không chọn: bỏ qua GPT khi hết hạn mức > 2 phút hoặc lỗi.
4. **Triển khai:** duyệt G1 + G4 + G6, làm luôn PR riêng ngay bây giờ (T-657 #1991, làm tay ngoài pipeline vì chạm rào "không tự sửa"). Không chọn: thử khô `gpt-6.3-astra` / `medium` trước khi sửa; chỉ tạo Issue trước để làm sau/cùng T-644 #1947.

- **Không đổi:** cấu hình sandbox và soát log của Codex (M20 G6 (a)–(h)), `tools/neon-review-gpt.mjs`, `tools/neon-review-prompt.txt` (giữ nguyên ca test SHA-256 của Neon; dòng "Phiên review của Claude" ở khuôn prompt không ảnh hưởng kỹ thuật), PR chỉ docs và PR sổ (không chạy GPT), `auto-issues` (vẫn mặc định Neon, chuyển GPT khi quá 2 phút như M20), luật "không tự sửa" và chỉ một `agy -p` chạy mỗi lúc.
- **Số đo thực tế & bản siết sau merge (T14, T-658 #1994, 21/12/2026):** chạy khô `node tools/neon-review.mjs start 1992 --reviewer gpt --dry-run` (`gpt-6.3-astra` / `medium`, `e25f2d3`, `docs/setup/agy-issues.md` T14): **330 giây**, `1.482.700` token (`1.384.401` cached), hạn mức gói `team` tăng **+9%** cửa sổ 5 giờ (`0% → 9%`) và **+1%** tuần (`10% → 11%`, so với mốc cũ M20 `gpt-6.2-sol` / `xhigh`: ~13–14% / ~2%). T-658 (#1994) siết thêm ba điểm phát hiện từ T14: (a) cổng `merge-pr`, `pr-status` và `auto-wait` với PR `(agy-issues)` chỉ nhận `REVIEW-GPT` (từ chối `REVIEW-NEON`, `auto-wait neon` trả mã `4` cho mọi lần chạy Neon trên PR `(agy-issues)`); (b) `auto-wait neon` bỏ qua `done (dry-run)` chưa đăng comment (trả mã `3` `no Neon run`); (c) `agy-issues` bọc `start --reviewer gpt` bằng task nền `Wait-Process -Id <workerPid>` để Windows Job Object của `run_command` không giết worker.
- **Phối hợp T-644 #1947:** T-657 và T-658 không chạm §3.7 và §7 của `.agents/skills/agy-issues/SKILL.md` và `.claude/skills/auto-issues/SKILL.md`.
- **Hiệu lực:** từ PR của T-657 #1991.

`CLAUDE.md` (Mô hình thực hiện), `docs/decisions/README.md` (dòng ADR-0001), `docs/PROJECT-STATE.md` (Execution model, Current OWNER decisions), `.agents/skills/agy-issues/SKILL.md`, `docs/setup/agy-issues.md`, `tools/neon-review-core.mjs`, `tools/pr-core.mjs`, `tools/pr-status.mjs` và `tools/merge-pr.mjs` (chú thích) sửa theo phụ lục này.

## Phụ lục — repo chỉ giữ phần đang hiệu lực, một PR sổ mỗi đợt (M23 — Accepted G1, Owner quyết 22/12/2026 · T-666 #2037, T-667 #2038)

Owner 22/12/2026, chat ở Home PC, sau khi Claude đo số PR docs: "không cần phải đợi sau v1, vì giờ không xử lý luôn để tới phát hành thì lượng pr docs vẫn sẽ nở thêm nhiều". Nguyên văn đủ ở thân #2037. Owner duyệt G1 cùng ngày, trên PR #2039: "Duyệt M23" (https://github.com/AlexH-AI/Project-2C/issues/2037#issuecomment-7957403462).

- **Số đo** (`main` `9ccd0bf2`, từ 01/12/2026): 279 PR đã merge, trong đó 150 PR chỉ sửa hoặc xoay vòng sổ ghi chú, 123 trong số đó chép lại ghi chú đã có trong comment REVIEW. PROJECT-STATE 300 KB, spec Phase 6 phản hồi 513 KB. Ba lần gom sổ 19, 20 và 22/12 ra 30 Issue, 6 Issue có mục Medium hoặc Low ở trục D.
- **Nguyên nhân:** một quyết định khi ra Issue được kể ở bốn nơi (comment GitHub, PROJECT-STATE, spec §10.1, spec §12.2); mỗi review kéo theo một PR sổ; và mọi ghi chú, kể cả Nit, phải thành việc trước v1.0 (M14).
- **Luật có hiệu lực từ PR của T-666:**
  1. **Lời kể ở GitHub.** Câu Owner, phương án bỏ, lý do ở comment "Quyết định Owner (<dd/mm/yyyy>): …" của Issue hay PR liên quan. Quyết định nói trong chat thì Claude đăng comment đó trước khi sửa repo. Quyết định về quy trình vẫn có phụ lục ở ADR này (M21), viết gọn: luật, số đo, phương án bỏ.
  2. **PROJECT-STATE:** mỗi quyết định về sản phẩm hay lịch phát hành một dòng, nhiều nhất 300 ký tự. Duyệt bảng Issue, thứ tự hàng đợi, nhãn sổ, cỡ PR không ghi vào repo.
  3. **Spec** giữ luật và hợp đồng, không giữ nhật ký đợt. Thứ tự việc đang chạy ở HANDOFF.
  4. **Nhật ký cũ** dời nguyên văn sang ba file của `docs/state/archive/`, mỗi file có mục lục và lệnh kiểm từng byte. Tài liệu cũ ghi "PROJECT-STATE, mục <ngày>", "spec §10.1", "spec §12.2" thì đọc ở đó; không sửa lại các ADR đã duyệt.
- **Luật có hiệu lực từ PR của T-667** (tới lúc đó, M14 và luật 3 của M21 giữ nguyên):
  5. **Một PR sổ mỗi đợt**, ở cuối đợt, gom bằng lệnh từ comment REVIEW. Trong đợt, `notes-for` đọc thêm ghi chú chưa vào sổ. Đợt chỉ kết thúc khi lệnh báo không còn PR nào chưa vào sổ.
  6. **Ghi chú nào thành việc:** Medium trở lên và Low ở trục D, S, G có Issue, làm trước v1.0. Low khác vào sổ, sửa khi một task sửa đúng file đó; còn lại lúc đóng phase thì sang ACCEPTED. Nit chỉ ở comment REVIEW, trừ Nit làm sai danh sách nghiệm thu.
  7. **Không đặt tên DS mới**, không dừng hỏi Owner về tên. Mục mang nhãn Issue đang mở, tên việc của spec §12.1, hay `[khi sửa file]`.
  8. **Xoay vòng RESOLVED** một lần khi đóng phase, thay "sau mỗi lần gom sổ" của M21.
  9. **Dọn sổ một lần:** các mục Nit `[đóng phase]` sang ACCEPTED, trừ mục ở danh sách nghiệm thu; phần kể ở đầu nhóm rút gọn, bản trước khi dọn vào lưu trữ.
- **Không đổi:** review phiên sạch, người review thứ hai, CI và mọi điều kiện merge của PR code; các cổng G1–G8; báo cáo gốc của review đóng phase; PR chỉ sửa sổ không cần review (T-215).
- **Cái giá:** một câu hỏi "vì sao chốt thế" về quyết định mới phải mở GitHub, không đọc được khi mất mạng. Người review thứ hai đọc sổ trong repo nên có thể báo lại ghi chú vừa có trong đợt; phiên review loại mục trùng.
- **Phương án đã cân nhắc:**
  - viết lại nhật ký thành bản tóm tắt: loại, dễ làm lệch quyết định đã duyệt và phải kiểm lại từng câu; mục lục trỏ vào bản nguyên văn đủ để tra;
  - xóa nhật ký, chỉ còn trong lịch sử git: loại như ở M21, vì nhiều ADR và spec trỏ vào theo ngày;
  - chuyển sổ sang GitHub Issue hay một nhánh riêng: loại, người review thứ hai đọc sổ trong repo khi không có mạng (M21);
  - tách spec theo miền ngay: để sau G7 (M21). Phần còn lại là luật mà code, test và mockup trỏ vào, và không còn phình theo đợt.

`docs/PROJECT-STATE.md`, spec Phase 6 phản hồi (§10, §12, dòng "Trạng thái", tiêu đề các bảng Issue), `docs/README.md`, `docs/decisions/README.md` (dòng ADR-0001), `CLAUDE.md` (Quy tắc Owner đã chốt) và `.claude/commands/handoff.md` sửa theo phụ lục này.

**Cách làm luật 5–8 (T-667 #2038):** `tools/notes-collect.mjs` gom ghi chú từ mọi vòng REVIEW của các PR merge sau dòng mốc ở đầu sổ, dòng sai khuôn là lỗi; `tools/notes-for.mjs` in kèm ghi chú chưa vào sổ; `merge-pr` chặn PR thêm một dòng quyết định quá 300 ký tự vào PROJECT-STATE (luật 2). Skill `auto-issues`, `agy-issues` (§2, §3.5–§3.7, §6), `review-pr` (§3.A, §4), `CLAUDE.md`, mẫu Issue / PR, `docs/agents/issue-tracker.md`, `docs/process/REVIEW-CHECKLIST.md`, `.claude/commands/session-start.md`, spec §12 và đầu sổ ghi chú sửa theo.

## Phụ lục — file nạp tự động chỉ giữ luật đang hiệu lực, có trần cỡ (M24 — Accepted G1, Owner duyệt 23/12/2026 · T-682 #2071, T-683 #2072)

Lời kể: comment "Quyết định Owner (23/12/2026)" ở #2072; Owner duyệt G1: https://github.com/AlexH-AI/Project-2C/pull/2074#issuecomment-7999498380. Phụ lục này làm phần `CLAUDE.md` và phần trần cỡ của gạch "Sau G7" (M21), trước G7.

- **Số đo** (`main` `1701f9d0`): `CLAUDE.md` gốc 26.232 ký tự (26/09/2026: khoảng 5.500), nạp ở mọi phiên; `CLAUDE.md` của năm package 7.781–7.991 trên trần 8.000, trong đó 33–75% là bản đồ export sinh từ code. Thêm một export ở `packages/ai` là bản đồ rút gọn mà `pnpm verify` vẫn xanh; một hàm test của `packages/db` bị chép hai bản để tránh thêm export.
- **Luật:**
  1. **`CLAUDE.md` gốc** chỉ ghi luật đang hiệu lực mà mọi phiên cần, kèm mã. Luật của một vùng, một vai hay một công cụ ở rules, skill, tài liệu vùng hay đầu file công cụ; `CLAUDE.md` trỏ tới. Trần **12.000 ký tự** ở head của PR: `merge-pr` chặn, kể cả khi Owner bảo merge.
  2. **`CLAUDE.md` của package** chỉ có chữ viết tay. Trần **8.000 ký tự** mỗi file: `pnpm verify` đỏ khi quá. Không có dạng rút gọn âm thầm.
  3. **Thứ sinh được từ code thì không lưu ở file nạp tự động.** Bản đồ export và bảng route in bằng `node tools/codemap.mjs <package>`.
  4. **Bảng "vùng → file phải đọc"** ở đầu `CLAUDE.md` gốc thay cho việc tự nạp theo `paths:` mà Neon và GPT không có. Thêm một file ở `.claude/rules/` thì thêm dòng ở bảng đó.
  5. Chạm trần thì dời hay bỏ chữ. Nâng trần là đổi phụ lục này (G1).
- **Cái giá:** phiên thường không thấy sẵn mức review, ngoại lệ CI và tên export; phải mở skill, rules hay chạy lệnh. Điều kiện merge vẫn do `merge-pr` kiểm.
- **Phương án đã cân nhắc:**
  - nâng trần, hay cắt bớt chữ mỗi lần chạm: loại, đã làm ở T-442 và T-617 rồi vẫn đầy lại;
  - ghi bản đồ ra file riêng có bước kiểm: loại, năm file phải giữ khớp với code và xung đột giữa các PR;
  - tính `CLAUDE.md` gốc là code để CI kiểm cỡ: loại, mỗi lần sửa luật sẽ bắt mọi PR đang mở chạy lại CI và review.

`CLAUDE.md`, `CLAUDE.md` của năm package, `tools/codemap*`, `tools/pr-core.mjs`, `tools/pr-status.mjs`, `.claude/rules/ci.md`, skill `auto-issues` (đầu file) và `docs/decisions/README.md` (dòng ADR-0001) sửa theo phụ lục này.

## Phụ lục — skill mỏng có trần cỡ, lệnh chọn bước của pipeline, spec theo miền (M25 — Accepted G1, Owner duyệt 23/12/2026 · T-684 #2075, T-685 #2076, T-686 #2077, T-687 #2078, T-688 #2079)

Lời kể: comment "Quyết định Owner (23/12/2026)" ở #2075; Owner duyệt G1: https://github.com/AlexH-AI/Project-2C/issues/2077#issuecomment-8000055826. Phụ lục này làm nốt gạch "Sau G7" của M21, trước G7.

- **Số đo** (`main` `1701f9d0`, ký tự): skill `auto-issues` 79.634, `agy-issues` 66.324, `review-pr` 27.065; riêng mục chọn bước của `auto-issues` 33.000. Spec phản hồi dùng thử 206.756, một file cho mười miền.
- **Luật:**
  1. **`SKILL.md`** chỉ giữ đường đi của mọi lần chạy. Phần chỉ dùng cho một loại việc hay một ca hiếm ở `references/` của skill đó; `SKILL.md` nêu lúc nào phải đọc file nào. Trần **20.000 ký tự** mỗi `SKILL.md`, **9.000** mỗi file `.claude/rules/` (cả thư mục con): `merge-pr` chặn ở head của PR (`SIZE_LIMITS` của `tools/pr-core.mjs`), kể cả khi Owner bảo merge. Chạm trần thì dời hay bỏ chữ, nâng trần là đổi phụ lục này (như M24).
  2. **Bước tiếp của pipeline** do `node tools/pipeline-next.mjs` quyết. Đổi luật chọn bước là đổi code có test, không thêm hàng bảng hay ví dụ vào skill. Lệnh thuộc rào "không tự sửa" của hai pipeline.
  3. **Spec theo miền:** đợt phản hồi dùng thử ở `docs/design/phan-hoi/`, mỗi miền một file, số mục giữ của spec chung; file cũ là bảng tra "mục → file". Miền mới là file mới, không nối dài file chung.
  4. **Cách làm mỏng:** dời nguyên văn trước, kiểm bằng script rằng không mất dòng nào, rồi mới viết gọn phần còn lại, có bảng đối chiếu. Một luật còn hiệu lực có thể nằm cuối một đoạn lịch sử (review #2074).
- **Cái giá:** phiên review PR của pipeline mở thêm một file; phiên điều phối phải đưa trạng thái phiên con vào lệnh, vì script không đọc được phiên của app.
- **Phương án đã cân nhắc:**
  - giữ bảng bước trong skill, chỉ cắt ví dụ: loại, luật vẫn không có test và vẫn dài thêm sau mỗi ca lạ;
  - dời phần cũ của spec vào `docs/state/archive/`: loại, bảng Issue còn là hợp đồng và code, ADR, mockup trỏ vào.

Skill `review-pr`, `auto-issues`, `agy-issues`, `tools/pr-core.mjs`, `tools/pr-status.mjs`, `tools/pipeline-next*`, `.claude/rules/ci.md`, `docs/README.md` và `docs/decisions/README.md` (dòng ADR-0001) sửa theo phụ lục này.

## Phụ lục — lượt 7 deep review trước nghiệm thu v1.0 (M26 — Accepted G1, Owner quyết 26/12/2026; phần G6 của GPT có hiệu lực khi Owner cho merge PR #2119 · T-697 #2118)

Lời kể: các comment "Quyết định Owner (26/12/2026)" ở #2118. Kế hoạch, prompt và script: `docs/process/deep-review-luot-7.md`. M13 ghi lượt 6 là lượt toàn bộ code cuối cùng trước G7; sau đó Owner mở rộng Phase 6, nên thêm một lượt là cổng G1. Owner thêm GPT làm bên thứ ba cùng ngày; dùng cấu hình chạy GPT của M20 ngoài phạm vi PR là cổng G6.

- **Số đo** (`5b1328a` → `main` `bf974e64`): code sản phẩm của app 37.950 → 68.506 dòng, 35.884 dòng (52%) viết sau lượt 6. 95 trong 202 PR code chỉ có Claude review. Năm Issue nối nhau ở luồng thay và lưu dữ liệu trong ba ngày 22–24/12/2026 (#2025, #2043, #2051, #2065, #2067).
- **Luật:**
  1. **Lượt 7 chạy trước nghiệm thu và là review đóng Phase 6** (M16). Nghiệm thu đầy đủ chạy một lần, trên bản build sau đợt sửa. Lỗi tìm ra lúc nghiệm thu sửa qua PR thường, không mở lượt mới.
  2. **Ba bên:** Claude (8 gói, 3 chủ đề xuyên gói), Neon (8 gói, điều kiện như M16) và GPT qua Codex CLI (8 gói, chỉ đọc, không viết code, như M2). Code viết sau lượt 6 đọc từng dòng, code cũ đọc ở chỗ code mới chạm vào. Không bảng R, không gói công cụ.
  3. **Phiên điều phối mở các phiên Claude**, hai phiên một lúc, ở hai worktree review; nó không review và không đọc nội dung báo cáo. Neon và GPT do Owner chạy. Tổng hợp là một phiên mới; nó kiểm từng phát hiện và chốt mức, báo cáo của Neon và GPT là dữ liệu tham khảo.
  4. **Chặn phát hành:** Medium trở lên và Low ở trục D, S, G. Low khác vào sổ theo M23 (luật 6). Nit không ghi, trừ Nit làm sai danh sách nghiệm thu. Có Medium trở lên thì review lại đúng vùng đó sau khi sửa.
  5. **Không có lượt 8.** Đóng băng code (M13, K49) giữ nguyên: đợt sửa chỉ sửa vấn đề chặn.
  6. **Cách chạy GPT:** script ở Phụ lục D của kế hoạch gọi `codex exec` lần lượt từng gói theo G6 (a)–(f) của M20: bản CLI tối thiểu, cờ ghim, lọc env, sandbox, kiểm `AGENTS.md` / `.codex` / `.agents` trước mỗi lượt, trần mỗi lượt 120 phút, thư mục git và log ở ngoài chỗ GPT ghi được, không đọc báo cáo là một liên kết, soát log, quét bí mật, kiểm `code\` sạch. Chỗ hở của M20 giữ nguyên: lệnh của GPT đọc được toàn máy. Không mua credit; hết hạn mức thì chờ. **Khác M20:**
     - tám gói dùng chung một thư mục chạy, không phải mỗi lần một thư mục mới; bù bằng kiểm `common\` không đổi và `code\` sạch trước khi bắt đầu gói;
     - không khóa "mỗi lúc một lần chạy trên máy": ba bên chạy cùng lúc, mỗi bên một thư mục riêng;
     - mỗi gói tối đa ba lượt, tới khi báo cáo `XONG`; M20 dừng sau lượt xong đầu tiên;
     - Owner tự chạy lệnh; không gắn với PR, không đăng comment, nên không có bước kiểm GitHub lệch. Khuôn báo cáo và ba dòng tự khai do phiên tổng hợp kiểm;
     - không đọc log phiên ở `~\.codex\sessions`: model và mức in theo `config.toml`; giờ mở lại hạn mức lấy từ thông báo của CLI, không có thì thử lại sau 15 phút;
     - sau mỗi gói không kiểm lại HEAD, remote và file giấu khỏi `git status`: cả ba nằm trong thư mục git mà GPT không ghi được;
     - soát ra chỗ lạ thì ghi vào `check.txt` cho phiên tổng hợp, không hủy báo cáo.
- **Cái giá:** nghiệm thu lùi khoảng 3 ngày cộng đợt sửa; mỗi bên vẫn chỉ là một lần lấy mẫu, nên còn Low chưa thấy khi phát hành.
- **Phương án đã cân nhắc:**
  - nghiệm thu ngay, review sau: loại, sửa sau nghiệm thu thì phải nghiệm thu lại các màn đã sửa;
  - chỉ soi code mới, bỏ ba chủ đề: loại, dễ sót lỗi giữa các màn và lỗi mất dữ liệu;
  - đọc lại toàn bộ code như lượt 1–6: loại, sáu lượt đã đọc phần cũ, ba lượt cuối không có Medium;
  - chỉ Claude và Neon: bản Owner duyệt đầu tiên, vì Neon vượt Codex ở bài thử 01/12/2026 và mỗi bên thêm công tổng hợp. Owner thêm GPT. Lý do ủng hộ: ở lượt 6 Codex tìm ra vấn đề chặn mà Claude và WorkBuddy không thấy (DR6-178), và cả 8 phát hiện của nó đều đúng;
  - chạy GPT bằng app Codex, mỗi gói một cuộc chat, như lượt 1–6: loại, app còn tool web và các kết nối của ChatGPT, và Owner phải mở thêm 8 cuộc chat;
  - thêm chủ đề rà gọn: để sau v1.0, sửa cấu trúc sát ngày phát hành dễ sinh lỗi.

## Hiệu lực các phụ lục (bảng tra, T-642)

Bảng chỉ để tra nhanh: chữ của thân ADR và của từng phụ lục là chuẩn. Mỗi ô "sửa bởi", "thay bởi" hay "lịch sử" nêu phụ lục ghi điều đó; ô "đã xong" nêu bản tổng hợp của lượt. Chỗ bảng không tóm được thì ghi "xem phụ lục". Phụ lục mới đặt ngay trên bảng này và thêm một dòng vào bảng.

| Mã | Chủ đề | Hiệu lực |
|---|---|---|
| Thân ADR | Mô hình thực hiện, cổng G1–G8, quy trình một task | Còn hiệu lực, trừ các phần sau. Mục 1: sửa bởi M1, M8, M19. Mục 2: thêm ngoại lệ ở M2; sửa bởi M8, M19. Mục 4: trong pipeline, M11 cho merge mọi mức (`agy-issues`: M19). Mục 5: thứ tự review và CI sửa bởi M15; trong pipeline không còn trần 2 vòng (M11; `agy-issues`: M19). Mục 6: ngưỡng cỡ sửa bởi P1. Bối cảnh, Phương án, Lý do: lịch sử (M3). Hệ quả "chặn cứng Agent tool": lịch sử (M8). Các chỗ khác: xem các phụ lục. |
| P1 | Ngưỡng cỡ task | Còn hiệu lực. |
| M1 | Model và effort do Owner chọn | Còn hiệu lực. Phần "không subagent / Agent tool" sửa bởi M8; "chỉ Claude Code": xem M19. |
| M2 | Codex review độc lập khi đóng phase | Điều kiện (Owner chạy, chỉ đọc, không viết code, Claude kiểm từng phát hiện) còn dùng qua M16. Bên review ngoài Claude khi đóng phase: Neon thay Codex (M16). Ngoại lệ của "không review PR task": Neon (M17), GPT (M20, M22). Phần "không subagent / Agent tool" sửa bởi M8. Câu "Claude Code vẫn làm 100% spec, code, test, review task, tài liệu": xem M19. |
| M3 | Bỏ so sánh với Project-2 | Lý do còn hiệu lực. Câu "chỉ Claude Code viết code … giữ tới v1.0" thay bởi M19; phần "không subagent / Agent tool" sửa bởi M8. Câu "Thử mô hình đa agent ở project mới, không ở 2C": xem M19. |
| M4 | DeepSeek và Muse khi đóng Phase 6 | Lịch sử (M7: "M4–M6 giữ làm lịch sử"). |
| M5 | Bỏ DeepSeek, Muse dùng Muse Wonder | Lịch sử (M7). |
| M6 | Muse dùng lại Muse Spark 1.3 | Lịch sử (M7). |
| M7 | Lượt 2 bỏ Muse, máy chạy tùy | Đã xong: chỉ áp cho lượt 2, đã chạy (tổng hợp 17/10/2026). |
| M8 | Cho phép subagent / Workflow | Còn hiệu lực. Gạch "Giữ nguyên": câu "agent ngoài Claude (Codex, Muse Code, OpenCode, Cursor) không viết code" nay trừ Neon (M19); câu "Codex review khi đóng phase theo M2 / M7": Neon thay Codex (M16). |
| M9 | Lượt 3, phần Claude | Đã xong: chỉ áp cho lượt 3, đã chạy (tổng hợp 21/10/2026). |
| M10 | Lượt 4 | Đã xong: chỉ áp cho lượt 4, đã chạy (tổng hợp 31/10/2026). |
| M11 | Pipeline `auto-issues` | Còn hiệu lực. Mục 1 và câu "mở đủ 4 phiên con" thay bởi M18 (3 phiên con). Câu "khi CI xanh" của gạch "Phiên review context sạch chạy `/review-pr` khi CI xanh" thay bởi M15 (review chạy khi có head mới). Gạch "Giữ nguyên", câu "agent ngoài Claude không viết code": xem M19. |
| M12 | Lượt 5 | Đã xong: chỉ áp cho lượt 5, đã chạy (tổng hợp 05/11/2026). |
| M13 | Lượt 6, đổi cách làm | Lượt 6 đã chạy (tổng hợp 08/11/2026). Câu "Low khác và Nit ghi sổ với nhãn [sau v1.0]" và luật đi kèm (task không gộp mục [sau v1.0]) thay bởi M14. Phần còn lại của gạch "Đổi cách làm" và đóng băng K49: xem phụ lục, M14 và `docs/PROJECT-STATE.md`. Câu "lượt deep review toàn bộ code cuối cùng trước G7" và "không mở lượt 7" sửa bởi M26. |
| M14 | Sổ ghi chú theo nhãn đích | Còn hiệu lực: mỗi mục OPEN một nhãn đích, chỉ Owner chuyển sang ACCEPTED. "Mọi mục làm trước v1.0", tên DS mới và cách gom sổ theo nhãn sửa bởi M23 (luật 5–7). |
| M15 | Review chạy song song với CI | Còn hiệu lực. Luật 2–4 sửa bởi M17 (02/12/2026). Hệ quả "chỉ phiên review của PASS mới nhất giữ việc dở (PR sổ)" thay bởi M18. |
| M16 | Neon thay Codex ở review đóng phase | Còn hiệu lực. Ngoại lệ của "không review PR task": Neon (M17), GPT (M20, M22). Câu "phiên Antigravity chạy Neon không mở checkout chính hay worktree review" chỉ còn áp cho review đóng phase (M19). Review đóng Phase 6 là lượt 7 (M26), có thêm GPT. Gạch "Không đổi", câu "agent ngoài Claude vẫn không viết code; agent Gemini không dùng để phát triển hay review PR task": xem M19. |
| M17 | Neon review song song từng PR của `auto-issues` | Còn hiệu lực. Câu "`REVIEW: PASS` / `CHANGES` vẫn chỉ do phiên review của Claude đăng" chỉ còn áp cho `auto-issues` (M19). "Báo cáo Neon", `REVIEW-NEON`, dòng `Neon:` đọc là của người review thứ hai đã chạy cho head (M20). Neon hết hạn mức với giờ mở lại cách quá 2 phút: chuyển sang GPT cho head đó và phần còn lại của đợt (M20, gạch "Khi nào chuyển sang GPT"). |
| M18 | `auto-issues` với 3 phiên con | Còn hiệu lực. "Issue xong khi PR sổ đã merge" và PR sổ sau từng PR của `docs-ses` sửa bởi M23 (luật 5): Issue xong khi PR đã merge, một PR sổ ở cuối đợt. |
| M19 | Neon làm việc như Claude; pipeline `agy-issues` | Còn hiệu lực. PR sổ: như M18, sửa bởi M23 (luật 5). Phần "không có `tools/neon-review.mjs`… hay REVIEW cuối" sửa bởi M22 (GPT chạy song song làm người review thứ hai của `agy-issues`). |
| M20 | GPT tạm thay Neon làm người review thứ hai | Còn hiệu lực. Phần "Không áp cho `agy-issues`" sửa bởi M22 (áp cho PR code của `agy-issues`, chạy song song với `review-agy`). Phần không áp cho review đóng phase: riêng lượt 7 thì có (M26). |
| M21 | Một nơi cho mỗi quyết định; xoay vòng phần RESOLVED | Còn hiệu lực. Luật 1, phần nơi ghi lời kể: sửa bởi M23 (luật 1–3). Luật 3, lúc xoay vòng: sửa bởi M23 (luật 8). Gạch "Sau G7": Owner đổi thành trước G7; phần `CLAUDE.md` và trần cỡ làm ở M24, phần còn lại ở M25. |
| M22 | GPT (Codex) làm người review thứ hai chạy song song cho `agy-issues` | Còn hiệu lực (từ PR của T-657 #1991). |
| M23 | Repo chỉ giữ phần đang hiệu lực, lời kể ở GitHub; một PR sổ mỗi đợt | Còn hiệu lực, đủ chín luật (1–4 từ PR của T-666 #2037, 5–9 từ PR của T-667 #2038). |
| M24 | File nạp tự động chỉ giữ luật đang hiệu lực, có trần cỡ; bản đồ export là lệnh | Còn hiệu lực (từ PR của T-682 #2071, T-683 #2072). |
| M25 | Skill mỏng có trần cỡ; lệnh chọn bước của pipeline; spec theo miền | Còn hiệu lực. Luật 2 áp cho từng pipeline từ PR làm mỏng skill của nó (T-687 #2078, T-688 #2079). |
| M26 | Lượt 7 deep review trước nghiệm thu v1.0 | Còn hiệu lực (từ PR của T-697 #2118). Chỉ áp cho lượt 7. |
