# Phần A — Đổi RE → RM

> Trích nguyên văn từ spec đợt phản hồi dùng thử (T-684 #2075): §3. Số mục là của spec chung; mục khác ở file nào: bảng tra ở `docs/design/phase-6-phan-hoi-dung-thu.md`.

## 3. Phần A — Đổi RE → RM (Owner duyệt 10/11/2026)

### 3.1 Quyết định

- "RE" đổi thành **"RM" (Relationship Manager)** ở mọi nơi: giao diện, file Excel, prompt AI, hướng dẫn sử dụng, mockup, từ điển, và **cả code lẫn dữ liệu lưu**. Claude đề xuất giữ tên trong code; Owner chọn "Đổi cả tên trong code", rồi "Duyệt phần A".
- Nghĩa không đổi: RM là người tư vấn, phụ trách KH, cuộc hẹn và HĐ; chỉ RM có chỉ số (ADR-0007). TL / IS / BD / BDM giữ nguyên.

### 3.2 Đổi gì

| Lớp | Đổi | Issue |
|---|---|---|
| Chữ giao diện | Mọi chuỗi trong `vi.ts` có "RE" thành "RM" (≈ 50 chuỗi: góc nhìn, cột, "RM phụ trách", "Theo RM", "3 team × 10 RM", câu lỗi, câu Thùng rác…). File Excel lấy chữ từ `vi.ts` nên đổi theo. | A1 |
| Vai trò lưu | Giá trị vai trò `RE` → `RM` (bảng nhân sự); nguồn ghi chú KYC `RE` → `RM`. Màn Team & nhân sự, hộp nhân sự và danh sách người phối hợp in thẳng giá trị này, nên chữ "RM" ở các chỗ đó hiện từ A2. | A2 |
| Trường, cột | `reId` → `rmId` (KH, cuộc hẹn, HĐ, góc nhìn); cột `re_id` → `rm_id`. | A3 |
| Tên khác trong code | Loại góc nhìn `re` → `rm`; tên hàm, kiểu, component, file (vd. `RePicker` → `RmPicker`, `reOptions`, `teamRes`, `pickRe`); khóa chuỗi i18n; mã lỗi `RE_REQUIRED` → `RM_REQUIRED`; tên test; chú thích; phần chữ và khối codemap của `CLAUDE.md` các package. | A4 |
| Tài liệu | `CONTEXT.md`, `docs/agents/domain.md`, hướng dẫn sử dụng (chữ; ảnh chụp lại ở HD1, Owner 14/11/2026, §8.1), mockup (chỉ nhãn), golden docs trừ `ai-eval.md` (chữ), danh sách nghiệm thu (chỉ thuật ngữ, giữ mã dòng), `e2e/perf/README.md`, phụ lục ADR-0004 / ADR-0007, `docs/README.md`. Dòng "RE" của `.claude/rules/i18n-ui.md`, `.claude/rules/tests.md`, `docs/process/REVIEW-CHECKLIST.md` (rào "không tự sửa" của `auto-issues`): AG-rào (§10.1). | A5 |
| AI (G5) | 3 prompt (phân tích, tìm hiểu, trích xuất) đổi "RE (chuyên viên quan hệ khách hàng)" và mọi chữ "RE" khác thành "RM", lên phiên bản mới; bộ lọc chặn V6 ("luật <Tên>") nhận "RM" thay "RE"; chú thích trong `packages/ai`; tài liệu G5 và `docs/golden/ai-eval.md`; chỗ ghi phiên bản prompt ở test của app và ở tài liệu. | A6 |
| Eval AI | Chạy lại eval AI thật (dòng nghiệm thu NT-EV-01) trên prompt mới; tốn credit, Owner bấm (G4). | A7 |

### 3.3 Nâng cấp dữ liệu

- Hai migration mới, do drizzle-kit sinh như các migration trước:
  - **A2:** dựng lại `people` (giá trị vai trò và ba ràng buộc `people_role`, `people_team_required`, `people_team_none`) và `kyc_notes` (giá trị nguồn và ràng buộc `kyc_notes_source`), như 0010. `kyc_notes` chỉ thêm, không sửa / xóa (ADR-0008): bản dựng lại giữ mọi trigger của bảng ở phiên bản trước, như 0008 đã làm cho `ai_analyses`.
  - **A3:** đổi tên cột `re_id` ở `customers`, `appointments`, `policies`.
- File dữ liệu cạnh exe tự nâng ở lần mở đầu tiên, như mọi migration. Backup cũ vẫn nhập được: lệnh nhập dựng DB ở phiên bản của file rồi chạy các migration còn thiếu (`packages/db/src/backup.ts`), nên không cần mã riêng cho định dạng cũ. Exe cũ không mở được file đã nâng (file của app mới hơn), như mọi lần nâng trước.
- Không sửa migration 0000–0012.

### 3.4 Không đổi

- Tài liệu lịch sử: thân ADR, spec các phase (`docs/design/phase-*.md`, trừ file này), báo cáo review, file metrics. "RE" trong các tài liệu đó nghĩa là RM; `CONTEXT.md` ghi rõ. ADR-0004 (Q16) và ADR-0007 thêm phụ lục ngày 10/11/2026.
- Số liệu: golden fixtures chỉ đổi tên trường và giá trị vai trò, **không đổi con số nào** (Owner duyệt G2 cùng phần A).
- Bố cục mockup: chỉ đổi nhãn (Owner duyệt G3 cùng phần A).
- JSON đầu vào / đầu ra đã lưu của các phân tích AI cũ: là lịch sử, không sửa.

### 3.5 Cỡ PR: ngoại lệ cho đổi tên bằng script

A2, A3, A4 là đổi tên hàng loạt theo cùng một mẫu; mỗi PR có thể vượt trần ≈ 800 dòng của một Issue (A3 ước ≈ 900–1 000 dòng). Owner duyệt ngoại lệ cùng phần A:

- Phần đổi tên chạy bằng script Node. Thân PR chép nguyên script và lệnh chạy.
- Phiên review chạy lại script trên base của PR để so với diff.
- Trần cỡ chỉ tính phần viết tay: migration, test của migration, những chỗ script không làm được.

### 3.6 Bảng Issue

| Issue | Nội dung | Rủi ro | Bị chặn bởi |
|---|---|---|---|
| A1 | Chữ giao diện và Excel; test e2e đổi chữ theo | low | — |
| A2 | Vai trò `RM`, nguồn ghi chú KYC `RM`, migration | med | A1 |
| A3 | `rmId` / `rm_id`, migration | med | A2 |
| A4 | Các tên còn lại trong code, codemap | low | A3 |
| A5 | Tài liệu, chữ của hướng dẫn sử dụng (ảnh chụp lại một lần ở HD1 sau E: Owner 14/11/2026, §8.1 câu 5) | low | A4 |
| A6 | Prompt, bộ lọc chặn, tài liệu G5 / eval | med | #1309 (T-444, ghi quyết định 15/11/2026; đợt 2, §10.1). Chỉ đụng `packages/ai`, tài liệu G5 / eval, chỗ ghi phiên bản prompt |
| A7 | Eval AI thật NT-EV-01 trên prompt mới | low | A6 |
| A8 (thêm 15/11/2026) | AI trả lời tiếng Anh khi app ở English (ADR-0018 §10, phụ lục 15/11/2026): thiết kế G5 (prompt tiếng Anh riêng, bộ lọc chặn tiếng Anh, eval tiếng Anh; nơi chốn và tiền tệ trong prompt tiếng Anh) rồi Issue code; không đổi chữ prompt tiếng Việt; trước G-16. Từ 13/12/2026 (ra Issue đợt 7, §10.1): thiết kế G5 là **A8-TK · #1825 (T-616)**, làm tay ở phiên thường; AI giả lập (Mock) tiếng Anh và phân tích AI mẫu của bộ mẫu tiếng Anh thuộc A8, không ở G-06 (Owner: "Chuyển sang A8 (khuyên)"). Owner duyệt G5 đủ chín điểm cùng ngày (`docs/design/phase-6-ai-tieng-anh.md`, PR #1827, #1832); Issue code: A8-rào #2053, A8a … A8h #2054 … #2061 (§8 của thiết kế), trước G-16b | high (Claude đề xuất, chốt ở thiết kế G5 của A8) | G-14: cần nhãn KYC / AI tiếng Anh của lượt dịch đó (Claude đề xuất, chốt ở thiết kế G5 của A8) |

**A8, AI tiếng Anh (Owner 15/11/2026).** Khi ra Issue đợt 2, Claude hỏi trong hộp câu hỏi; Owner chọn phương án đề xuất, nhãn nguyên văn "Tách ra A8 (Recommended)". ADR-0018 §10 trước đó gộp "AI trả lời theo ngôn ngữ của app" vào A6 (phụ lục 15/11/2026 của ADR ghi quyết định này):

- **A6 chỉ làm prompt tiếng Việt:** RE → RM và các mục sổ của A6. Prompt giữ câu "tại Việt Nam" và không báo tiền tệ cho AI: giao diện tiếng Việt chỉ đi với VND (ADR-0018 §1), nên prompt tiếng Việt chỉ chạy với dữ liệu VND.
- **A8 là việc mới:** AI trả lời tiếng Anh khi app ở English. Bộ lọc chặn V3–V6 hôm nay chỉ bắt chữ Việt ("Article 5", "likely to buy", "Law on …" đều lọt), nên A8 cần prompt tiếng Anh riêng, bộ lọc chặn tiếng Anh và eval tiếng Anh. Viết thiết kế G5 trước (tài liệu, Owner duyệt G5), rồi Issue code.
- **Eval:** A8 không đổi chữ prompt tiếng Việt, nên eval của A7 vẫn là eval cuối của prompt tiếng Việt (G7 đòi NT-EV-01 với version cuối). A8 tốn thêm một eval tiếng Anh.
- **Thứ tự:** A8 xếp trước G-16, Issue mở lựa chọn English (§11.7).
- **Claude đề xuất, chốt ở thiết kế G5 của A8:** rủi ro high; model Fable (§10.1); A8 cần nhãn KYC / AI tiếng Anh của G-14.

Kiểm chung của phần A, ở A5 (sau A1–A4):

- Tìm cả từ "RE" (`rg -n -w RE`) và các tên `reId`, `re_id`, `RePicker`… trên `apps/`, `packages/`, `e2e/`, `tools/`: không còn, trừ migration 0000–0012 và chỗ có lý do ghi trong PR (vd. test migration nạp dữ liệu cũ có `RE`).
- File dữ liệu và một file backup tạo bằng exe `5215b2e`, mở / nhập bằng bản mới: đủ nhân sự, KH, lịch hẹn, HĐ, ghi chú KYC; vai trò hiện "RM"; chỉ số Tổng quan của một kỳ bất kỳ không đổi.
