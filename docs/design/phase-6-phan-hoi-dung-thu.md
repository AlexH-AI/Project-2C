# Spec Phase 6 — Phản hồi dùng thử exe `5215b2e` (G1)

- **Trạng thái (22/12/2026):** nội dung mọi phần đã chốt; Issue code đã tạo và đóng, trừ A8, G-16b và Mac-8 (§10.1).
  - **Owner duyệt:** cách chia A–F và thứ tự (G1, 10/11/2026) · A (§3; G2, G3 cho phần đổi tên, đổi nhãn; chữ prompt ở PR của A6) · B (golden B, G2 13/11, T-421; hộp hủy HĐ, G3 13/11, T-425) · C (G3 đợt b 12/11, T-417) · D (D-a … D-f 11/11; golden D và mockup, G2, G3 13/11, T-423) · Tổng quan (G3 đợt c 13/11, T-422) · E (G3 13/11, T-424) · F (G3 đợt a) · G (ADR-0018 và golden, G1, G2 12/11, T-418; mockup, G3 13/11, T-425) · chuyển động (G3 đợt g 14/11, T-426) · các bảng Issue (G1 14/11, T-427) · macOS (ADR-0019, 12/11) · thiết kế A8 (G5 13/12, T-616).
  - **Các bảng Issue** ở §3.6, §4.6, §6.3, §7.1, §7.2, §8.1, §9.3, §11.7 viết lúc lập kế hoạch. Cột "Nội dung", "Hợp đồng" còn là hợp đồng của phần đó. Tên trước khi tách, số Issue ước lượng, cột "Mục sổ" và cột thứ tự là chữ lúc viết.
- **Soạn:** 10/11/2026, `main` `de9cde7` (code `5215b2e`). Nguồn: phản hồi dùng thử của Owner (§1), HANDOFF bước 0.

## 1. Phản hồi của Owner (nguyên văn)

Owner dùng thử exe `5215b2e` (`C:\heritas-dung-thu\`, Home PC) rồi gửi trong chat ngày 10/11/2026:

> feedback về việc chưa sẵn sàng cho v1.0:
>
> 1. Đổi tất cả RE (Relationship Expert) thành RM (Relationship Manager)
> 2. Không có tính năng, nút & icon tìm kiếm (search). Phải bổ sung tính năng cùng icon search 1 khách hàng bất kỳ trong mục “Khách hàng”. Khi gõ tên sẽ ra các kết quả gợi ý gần nhất. Ví dụ gõ: Nguyễn Văn Hu sẽ ra 1 hoặc nhiều hơn 1 khách hàng có tên như vậy, ví dụ: Nguyễn Văn Hùng – RM Hoàng Văn Tùng – Sao Mai (tên team). Tương tự như vậy, phải bổ sung tính năng search cùng icon khi muốn tìm kiếm 1 RM, gõ tên sẽ ra kết quả gợi ý gần nhất. Ví dụ: gõ Nguyễn Văn Hùng ra: RM Nguyễn Văn Hùng – Sao Mai (tên team).
> 3. Các bảng báo thuộc mục “Báo cáo” trình bày quá sơ sài, không chuyên nghiệp, đẳng cấp.
> 4. Cần thêm 1 mục mới ngay bên trên mục Báo cáo:
>
> a. Forecast FYP Tuần ( từ ngày thứ Hai tới hết thứ Bảy trong tuần). Tuần ở đây là tuần hiện tại so với ngày hiện tại.
>
> b. Forecast FYP Tháng. Tháng ở đây là tháng hiện tại.
>
> c. Mục Forecast lọc ra các lịch hẹn N3, N2, N1 của các team tính từ ngày hiện tại tới hết tuần, và từ thứ 2 tới thứ 7 các tuần kế tiếp trong tháng dựa trên lịch hẹn đã nhập liệu. Theo quy ước N3: khách hàng quan tâm => RM và IS nhập dựa trên các thông tin KYC của khách hàng đưa ra case size dự kiến (ví dụ 200 triệu đồng). N2 là đã gặp và trình bày giải pháp (ví dụ case size 200 triệu đồng) tới khách hàng. Forecast phải có doanh số dự kiến từ các cá nhân trong team (dựa trên lịch hẹn tương lai). Tổng doanh số Forecast của từng team trong tuần, tháng.
>
> 5. Thêm 1 mục/trường/cột: Hợp đồng hủy (cancelled policy): tổng số HĐ trong kỳ = số HĐ phát hành – số HĐ hủy. Tổng doanh số (FYP) trong 1 kỳ (tuần/tháng/năm) = tổng doanh số HĐ phát hành – doanh số HĐ hủy.
> 6. Thêm 1 mục/trường/cột: Tỷ lệ hủy. Tỷ lệ hủy = tổng số HĐ hủy / tổng số HĐ phát hành (trong kỳ). Ví dụ: trong 1 tuần tổng số HĐ phát hành là 4, có 2 HĐ hủy => tỷ lệ hủy = 2/4 = 50%.

Hai tin thêm cùng ngày, trong lúc chốt cách chia:

> Anh đồng ý, về phần báo cáo: cả báo cáo trên app và báo cáo trên excel phải được mockup trình bày lại cho anh duyệt, phong cách đẳng cấp, chuyên nghiệp.
> Trong mục "Team & nhân sự", tìm RM để có thể tìm nhanh 1 RM. Bên cạnh đó khi click vào 1 RM phải hiện ra danh sách KH mà RM đó đang quản lý (chính là danh sách KH mà RM đã đặt các lịch hẹn từ quá khứ tới hiện tại và các lịch tương lai). Danh sách KH đó cũng có thể click và tự nhảy sang trang thông tin chi tiết về KH đó.

> Ngoài ra trong Mục "Cài đặt" cần thêm icon cho 3 mục nhỏ: Dữ liệu, AI, Thùng rác.

Các câu trả lời khi chốt thiết kế, cùng ngày (câu hỏi ở mục tương ứng):

| Mục | Owner trả lời |
|---|---|
| Cách chia A–F, thứ tự (§2) | "Anh đồng ý" |
| A: đổi tên trong code (§3.1) | "Đổi cả tên trong code", rồi "Duyệt phần A" |
| B: HĐ hủy tính vào kỳ nào (§4.1) | "Ngày hủy" |
| B: tên chỉ số (§4.3) | "Đồng ý nhưng dùng từ Tổng số HĐ (total policies), tương tự Doanh số (Total FYP = Total issued FYP - total cancelled FYP)" |
| C: danh sách KH của một RM (§5) | "RM phụ trách" |
| D: case size của lịch hẹn tương lai (§6.1) | "Mục D anh đồng ý với 1 theo em đề xuất" |
| Kế hoạch, hướng phát triển (§8, §9) | "lên kế hoạch thôi nhé, chưa ra issue, anh sẽ cần sáng tạo, tìm thêm ý tưởng về UI/UX cũng như hướng phát triển app dự kiến sẽ đưa lên MacOS 1 bản song song với bản Windows 11" |
| Bản Mac: triết lý thiết kế, chọn nền tảng (§9) | "Ý tưởng của anh khi app đưa lên MacOS nó phải theo triết lý thiết kế của Mac và hệ sinh thái Apple: nhanh, mượt mà, animation mượt mà, UI/UX ấn tượng, đột phá"; rồi yêu cầu cân nhắc kỹ chung mã Tauri hay viết lại, desktop hay web (nguyên văn: `nen-tang-mac-va-thuong-mai-hoa.md` §0) |
| Phát hành, dữ liệu, bảng ý tưởng (§8, §9.2, §9.4) | "bản Mac phát hành cùng lúc với bản windows"; "chung vì các báo cáo nhập và xuất ra dạng excel, nên làm chung cho tiện"; "có soạn ý tưởng UI/UX" |
| Bảng ý tưởng, vòng 2 (§8) | "anh muốn em làm lại tất cả ý tưởng và mockup hoàn toàn mới vì em là Fable 5.2" |
| Concept của bảng vòng 2 làm nền cho mockup G3 (§8) | "Có nhưng có lẽ vẫn cần chỉn chu, mượt mà và cách trình bày đẳng cấp hơn nữa, anh vẫn chưa hoàn toàn hài lòng" |

## 2. Phạm vi, thứ tự, cổng

- Mọi ý ở §1 làm **trước v1.0**. Owner mở đóng băng code K49 cho đúng các việc này (`PROJECT-STATE.md`, mục 2026-11-10). Ghi chú OPEN của sổ ghi chú review cũng làm trước v1.0, mỗi mục ở việc mang nhãn đích của nó (Owner quyết 12/11/2026, §12).
- G7 chờ tới khi Owner dùng thử exe mới có đủ các phần dưới. Dòng nghiệm thu của màn / hành vi đổi được nghiệm thu lại (K46).
- Mỗi phần đi một vòng: thiết kế với Owner → mục spec trong file này → mockup / golden khi phần đó cần → Issue. Owner 10/11 dừng ở mức kế hoạch: Issue chỉ tạo khi Owner bảo, sau vòng ý tưởng UI/UX (§8). Thứ tự làm cả đợt: §10.

| Phần | Ý của Owner (§1) | Cổng | Thứ tự | Trạng thái 10/11 |
|---|---|---|---|---|
| **A.** Đổi RE → RM | 1 | G2, G3 (duyệt cùng phần A), G5 (PR của A6) | 1 | Đã duyệt (§3) |
| **B.** HĐ hủy, tỷ lệ hủy | 5, 6 | G2, G3 | 2 | Nội dung đã duyệt (§4); golden B và mô hình dữ liệu: G2 13/11/2026; ô chỉ số của Tổng quan: G3 đợt c 13/11/2026; mockup hộp hủy HĐ `huy-hd.html` (đợt f, T-425 #1250): G3 13/11/2026 |
| **C.** Tìm KH, tìm RM; danh sách KH của một RM | 2; tin thêm về "Team & nhân sự" | G3 | 3 | Nội dung đã chốt (§5); chờ mockup |
| **F.** Icon cho 3 mục của Cài đặt | tin thêm về "Cài đặt" | G3: mockup đợt a (vỏ app) | 3 | Owner duyệt G3 ở đợt a ngày 11/11 (§7.2) |
| **D.** Forecast | 4 | G2, G3 | 4 | Nguồn số tiền chốt 10/11 (§6.1); D-a … D-f chốt 11/11 (§6.2); mockup đợt d: G3 13/11/2026; golden D và mô hình dữ liệu: G2 13/11/2026 (T-423, #1242) |
| **E.** Làm lại Báo cáo trên app và file Excel | 3; tin thêm về "báo cáo" | G3: mockup cả màn Báo cáo lẫn file Excel | 5 | Mockup đợt e `bao-cao.html`: G3 13/11/2026 (T-424, #1247; §7.1) |
| **G.** Song ngữ Việt / Anh, tiền tệ chọn một lần, dấu kiểu Excel | ngoài §1: Owner 11–12/11 | G1, G2 (T-418), G3 (wizard, Cài đặt), G5 (prompt tiếng Việt ở A6; AI tiếng Anh ở A8: Owner 15/11/2026, §3.6) | sau A; dịch làm cuối | ADR-0018 và golden: Owner duyệt G1, G2 ngày 12/11 (§11); mockup `ngon-ngu-tien-te.html` (đợt f, T-425 #1250): G3 13/11/2026 |

E đi sau B vì bảng mới có cột HĐ hủy và tỷ lệ hủy, và dùng chung phong cách với màn Forecast của D.

Phần G không nằm trong sáu điểm của §1: Owner thêm ngày 11–12/11 và đưa vào v1.0 ("Đưa vào v1.0"). G chen giữa các phần: cơ chế và cách hiện số làm ngay sau A, các lượt dịch làm sau E (§11.4).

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
| A8 (thêm 15/11/2026) | AI trả lời tiếng Anh khi app ở English (ADR-0018 §10, phụ lục 15/11/2026): thiết kế G5 (prompt tiếng Anh riêng, bộ lọc chặn tiếng Anh, eval tiếng Anh; nơi chốn và tiền tệ trong prompt tiếng Anh) rồi Issue code; không đổi chữ prompt tiếng Việt; trước G-16. Từ 13/12/2026 (ra Issue đợt 7, §10.1): thiết kế G5 là **A8-TK · #1825 (T-616)**, làm tay ở phiên thường; AI giả lập (Mock) tiếng Anh và phân tích AI mẫu của bộ mẫu tiếng Anh thuộc A8, không ở G-06 (Owner: "Chuyển sang A8 (khuyên)"). Owner duyệt G5 đủ chín điểm cùng ngày (`docs/design/phase-6-ai-tieng-anh.md`, PR #1827, #1832); Issue code A8a … A8h (§8 của thiết kế) tạo khi Owner bảo "ra issue A8", trước G-16b | high (Claude đề xuất, chốt ở thiết kế G5 của A8) | G-14: cần nhãn KYC / AI tiếng Anh của lượt dịch đó (Claude đề xuất, chốt ở thiết kế G5 của A8) |

**A8, AI tiếng Anh (Owner 15/11/2026).** Khi ra Issue đợt 2, Claude hỏi trong hộp câu hỏi; Owner chọn phương án đề xuất, nhãn nguyên văn "Tách ra A8 (Recommended)". ADR-0018 §10 trước đó gộp "AI trả lời theo ngôn ngữ của app" vào A6 (phụ lục 15/11/2026 của ADR ghi quyết định này):

- **A6 chỉ làm prompt tiếng Việt:** RE → RM và các mục sổ của A6. Prompt giữ câu "tại Việt Nam" và không báo tiền tệ cho AI: giao diện tiếng Việt chỉ đi với VND (ADR-0018 §1), nên prompt tiếng Việt chỉ chạy với dữ liệu VND.
- **A8 là việc mới:** AI trả lời tiếng Anh khi app ở English. Bộ lọc chặn V3–V6 hôm nay chỉ bắt chữ Việt ("Article 5", "likely to buy", "Law on …" đều lọt), nên A8 cần prompt tiếng Anh riêng, bộ lọc chặn tiếng Anh và eval tiếng Anh. Viết thiết kế G5 trước (tài liệu, Owner duyệt G5), rồi Issue code.
- **Eval:** A8 không đổi chữ prompt tiếng Việt, nên eval của A7 vẫn là eval cuối của prompt tiếng Việt (G7 đòi NT-EV-01 với version cuối). A8 tốn thêm một eval tiếng Anh.
- **Thứ tự:** A8 xếp trước G-16, Issue mở lựa chọn English (§11.7).
- **Claude đề xuất, chốt ở thiết kế G5 của A8:** rủi ro high; model Fable (§10.1); A8 cần nhãn KYC / AI tiếng Anh của G-14.

Kiểm chung của phần A, ở A5 (sau A1–A4):

- Tìm cả từ "RE" (`rg -n -w RE`) và các tên `reId`, `re_id`, `RePicker`… trên `apps/`, `packages/`, `e2e/`, `tools/`: không còn, trừ migration 0000–0012 và chỗ có lý do ghi trong PR (vd. test migration nạp dữ liệu cũ có `RE`).
- File dữ liệu và một file backup tạo bằng exe `5215b2e`, mở / nhập bằng bản mới: đủ nhân sự, KH, lịch hẹn, HĐ, ghi chú KYC; vai trò hiện "RM"; chỉ số Tổng quan của một kỳ bất kỳ không đổi.

## 4. Phần B — HĐ hủy, tỷ lệ hủy (nội dung Owner duyệt 10/11/2026)

### 4.1 Kỳ của một HĐ hủy

HĐ hủy tính vào kỳ chứa **ngày hủy** (Owner chọn "Ngày hủy" giữa hai cách). Ví dụ HĐ phát hành 03/11 (tuần 1), hủy 12/11 (tuần 2), FYP 200 tr: tuần 1 phát hành 1, doanh số +200 tr; tuần 2 hủy 1, doanh số −200 tr; tháng 11 phát hành 1, hủy 1, doanh số 0, tỷ lệ hủy 100%.

- Số của kỳ đã qua không đổi khi có HĐ hủy về sau; mỗi việc tính vào ngày nó xảy ra, như mọi chỉ số khác (ADR-0007).
- Hệ quả đã biết: kỳ ngắn có thể ra tỷ lệ hủy trên 100% hoặc doanh số âm.
- Cách bị bỏ: trừ vào kỳ của ngày phát hành (tỷ lệ luôn ≤ 100%, nhưng số của kỳ đã qua tự đổi về sau).

### 4.2 Trạng thái HĐ

- Đã nộp → Đã phát hành → **Đã hủy**. Chỉ HĐ đã phát hành mới hủy được.
- Ngày hủy không trước ngày phát hành; luật ngày khác như ngày phát hành. FYP hủy bằng FYP phát hành của HĐ, không nhập riêng.
- Bỏ hủy, sửa ngày hủy: trong hộp Sửa của HĐ. Xóa HĐ (xóa mềm) giữ như cũ.
  - Bỏ hủy = xóa ngày hủy: HĐ trở lại Đã phát hành, app không giữ dấu vết lần hủy. Đây là đề xuất của Claude, Owner duyệt cùng G2 ngày 13/11/2026. Các luật khác của mô hình dữ liệu: golden `docs/golden/chi-so.md` mục 4.4.
- Hủy không đổi nhóm KH. KH mà mọi HĐ đều đã hủy thì không còn nhãn "Đã có HĐ"; số HĐ trên thẻ KH không đếm HĐ hủy.

### 4.3 Chỉ số (G2)

Tên do Owner chốt: "Tổng số HĐ" (total policies), "Doanh số" (Total FYP).

| Chỉ số | Định nghĩa |
|---|---|
| HĐ phát hành | Giữ nguyên: HĐ có ngày phát hành trong kỳ, kể cả HĐ bị hủy sau đó |
| **HĐ hủy** (mới) | HĐ có ngày hủy trong kỳ |
| **Tổng số HĐ** (mới) | HĐ phát hành − HĐ hủy; có thể âm |
| **FYP phát hành** (mới, tách ra) | Σ FYP phát hành của HĐ phát hành trong kỳ (Total issued FYP; trước đây chính là Doanh số) |
| **FYP hủy** (mới) | Σ FYP phát hành của HĐ hủy trong kỳ (Total cancelled FYP) |
| **Doanh số** (đổi nghĩa) | FYP phát hành − FYP hủy (Total FYP); có thể âm |
| **Tỷ lệ hủy** (mới) | HĐ hủy ÷ HĐ phát hành; kỳ không có HĐ phát hành → "—"; có thể vượt 100%, như Tỷ lệ chốt (golden G11, 150%). Dòng Tổng = Σ hủy ÷ Σ phát hành, không lấy trung bình |
| Tỷ lệ chốt, HĐ nộp, Case size | Giữ nguyên. Tỷ lệ chốt vẫn = HĐ phát hành ÷ RF, chưa trừ hủy: nó đo hiệu quả chốt, Tỷ lệ hủy đo chất lượng |

Cách viết: **"Tỷ lệ hủy"** và **"Tỷ lệ chốt"**, một cách viết cho cả hai chỉ số. Owner chọn ngày 13/11/2026 (câu Q4 của PR #1236, T-421): "Tỷ". Việc đổi chữ "Tỉ lệ chốt" đang có trong app và tài liệu: §4.6.

### 4.4 Hiện ở đâu

- **Hồ sơ KH → Hợp đồng:** nút "Hủy HĐ" trên HĐ đã phát hành; hộp hủy hỏi ngày hủy và báo trước ảnh hưởng chỉ số (vd. "Doanh số tháng 11 của RM X giảm 200 tr"); HĐ hủy có nhãn "Đã hủy {ngày}". Hình và chi tiết: `docs/design/mockups/huy-hd.html`, Owner duyệt G3 ngày 13/11/2026 (§8, gạch "G3 đợt f").
- **Tổng quan:** ô KPI cho số hủy và Tỷ lệ hủy; ô Doanh số ghi FYP phát hành − FYP hủy; so với kỳ trước đảo màu cho chỉ số hủy (tăng là đỏ). Bộ ô cụ thể chốt ở mockup.
- **Báo cáo, Excel (bản hiện tại, trước E):** thêm cột HĐ hủy, Tổng số HĐ, FYP phát hành, FYP hủy, Tỷ lệ hủy; Doanh số thành số thuần. E trình bày lại toàn bộ.
- **Dữ liệu giả lập:** khoảng 5% HĐ phát hành bị hủy trong vòng 21 ngày.

### 4.5 Dữ liệu, golden, mockup

- Cột ngày hủy của `policies` + migration (sau hai migration của A); lệnh hủy / bỏ hủy; luật kiểm khi nhập backup (ngày hủy chỉ có khi đã phát hành, không trước ngày phát hành).
- Golden mới trong `docs/golden/chi-so.md`, Owner duyệt G2 trước khi code: tuần có 4 HĐ phát hành, 2 HĐ hủy → 50% (ví dụ của Owner); phát hành tuần 1, hủy tuần 2 (§4.1); tuần có 1 HĐ phát hành, 2 HĐ hủy → 200%; HĐ hủy rồi bỏ hủy; dòng Tổng của một team.
  - **Golden B** (T-421, #1234; Owner duyệt G2 ngày 13/11/2026, PR #1236: "Duyệt G2 cả ba"): `docs/golden/chi-so.md` mục 4, kịch bản riêng ở năm 2028, dòng G23–G41. Năm ca trên: G27 (4 / 2 → 50%); G23, G24, G25 (§4.1); G28 (1 / 2 → 200%); G36 → G37 (bỏ hủy); G30, G31 (dòng Tổng của team, kiểm cộng ở mục 4.3). Thêm: kỳ có hủy, 0 phát hành (G24, G35); FYP phát hành sửa tay (G28); hủy khác tháng phát hành (G34, G35); hủy rồi xóa mềm (G38); hủy đúng ngày phát hành (G39); Tỷ lệ chốt không trừ hủy (G29, G30, G33). G01–G22 giữ số; cột mới của chúng theo một luật (mục 4.2).
  - Mô hình dữ liệu HĐ hủy: golden mục 4.4 và phụ lục "HĐ hủy" của ADR-0007.
- Mockup G3: ô chỉ số ở `tong-quan.html` (đợt c, Owner duyệt 13/11/2026); nút "Hủy HĐ", hộp hủy, nhãn "Đã hủy {ngày}", hộp Sửa của HĐ đã hủy và số HĐ trên thẻ KH ở `huy-hd.html` (đợt f, T-425 #1250, Owner duyệt G3 13/11/2026; §8 gạch "G3 đợt f"). `policy-forms.html` (8a–8d, đã duyệt) giữ nguyên.
- Cập nhật `docs/design/state-machines.md` (máy trạng thái HĐ).

### 4.6 Bảng Issue

B1 dữ liệu và chỉ số (cột, migration, lệnh, luật backup, hàm chỉ số, golden, dữ liệu giả lập) · B2 hồ sơ KH (nút, hộp hủy, nhãn) · B3 Tổng quan, Báo cáo, Excel. Cả ba sau A4 (không đụng file đang đổi tên). Test bắt buộc của B1: G23–G41 và cột mới của G01–G22 (golden B, Owner duyệt G2 ngày 13/11/2026); fixture viết theo "Ghi chú cho B1" ở golden mục 4.4.

Đổi chữ "Tỉ lệ chốt" thành "Tỷ lệ chốt" (Owner chọn "Tỷ" ngày 13/11/2026, §4.3):

- **B3:** chuỗi `overview.kpi.closeRate` (`apps/desktop/src/i18n/vi.ts:987`; Tổng quan, Báo cáo, Excel lấy chữ từ đây), hai test đang so chữ (`e2e/overview.spec.ts:36`, `apps/desktop/src/routes/reports/report-workbook.test.ts:122`) và chú thích code.
- **A5**, cùng script đổi chữ của tài liệu: mockup, golden (cả chữ "Tỉ lệ > 100%" ở ô G11, G20 của `chi-so.md`), bảng thuật ngữ §11.6. `CONTEXT.md` và golden B đã viết "Tỷ" từ T-421. Tài liệu lịch sử (§3.4) và lời Owner nguyên văn giữ nguyên.
- **A6:** chữ prompt đổi theo (Owner 15/11/2026): hai prompt analysis, discovery viết "tỷ lệ chốt" ở luật cấm số phần trăm (`analysis@7`, `discovery@7`, G5 §16.2); danh sách chặn V3 giữ cả hai cách viết.

## 5. Phần C — Tìm KH, tìm RM, danh sách KH của RM (nội dung chốt 10/11/2026)

- **Ô tìm KH** (icon kính lúp) trên màn Khách hàng. Gõ không cần dấu, không phân biệt hoa thường ("nguyen van hu" ra "Nguyễn Văn Hùng"), tìm cả mã KH. Tên bắt đầu bằng chữ đã gõ xếp trước; tối đa khoảng 8 gợi ý, mỗi dòng "Nguyễn Văn Hùng – RM Hoàng Văn Tùng – Sao Mai". Chọn gợi ý → hồ sơ KH. Tìm trong mọi KH, không giới hạn theo góc nhìn. Dùng lại cách so chữ đã có (`searchText` của `domain`).
- **Ô tìm RM** ở Team & nhân sự: gõ tên ra "RM Nguyễn Văn Hùng – Sao Mai". Chọn một RM (từ ô tìm, hoặc bấm tên RM trong danh sách team) → hiện **danh sách KH của RM**; bấm một KH → hồ sơ KH.
- **Danh sách KH của một RM** = KH do RM đó **phụ trách** (RM ghi trên hồ sơ KH), như màn Khách hàng ở góc nhìn RM đó (Owner chọn "RM phụ trách"). Cột: KH, nhóm, lần gặp gần nhất, lịch hẹn sắp tới, số HĐ. Cách bị bỏ: KH có lịch hẹn với RM (khác ở KH chưa có lịch, KH đã chuyển RM, buổi RM khác đi gặp thay).
- Bố cục (chỗ đặt ô tìm, khung danh sách KH của RM) chốt ở mockup G3 đợt b. Mockup đợt b (`docs/design/mockups/search-rm-team.html`, T-417 #1217, Owner duyệt G3 12/11/2026) vẽ phần này: ô tìm KH ở màn Khách hàng và ô lệnh ⌘K / Ctrl K, ô tìm RM ở Team & nhân sự, trang RM có danh sách KH phụ trách (gạch "Mockup đợt b" ở §8).
- Bảng Issue: C1 tìm KH · C2 tìm RM và danh sách KH của RM · C3 team có màu, icon tùy chọn và đầu team mới (ý 33: TL cùng dòng, cùng cỡ chữ với tên team; ba số đậm màu champagne; hộp Tạo / Sửa team), chạy sau C2; màu và icon là hai cột mới của `teams` (migration), qua G2 khi viết Issue (Owner thêm C3 ngày 14/11/2026, §8.1 câu 3); khuôn như bốn bảng (L89): mockup `search-rm-team.html` `#team`, file chính `teams` + migration, lệnh team, nhập backup, `TeamDialogs.tsx`, đầu team ở `TeamScreen.tsx`, rủi ro med (có migration, như A2, A3). Ô "Forecast tuần" của trang RM và đầu team thêm ở D6; ô lệnh và "Lưu ý" của đợt b là VA8, VA9 (§8.1).
- Issue tạo 21/11/2026 (đợt 5, §10.1): C1 #1449 (T-494); C2 tách theo trần cỡ thành C2a #1450 (T-495, trang RM) và C2b #1451 (T-496, ô tìm RM, nhịp gặp 8 tuần, cấm trùng họ tên trong một team); C3 #1452 (T-497). Hai luật G2 của phần C (tên trùng trong một team; màu, icon của team) Owner duyệt 21/11/2026: phụ lục "Team & nhân sự" của ADR-0007.

## 6. Phần D — Forecast

### 6.1 Đã chốt 10/11/2026

- Mục **"Forecast"** mới trên thanh bên, ngay trên Báo cáo; theo góc nhìn (Toàn bộ / Team / RM).
- **Forecast tuần:** lịch hẹn từ hôm nay tới hết thứ Bảy của tuần này (vd. hôm nay 10/11 → 10/11–14/11). **Forecast tháng:** từ hôm nay tới hết tháng, chỉ thứ Hai → thứ Bảy (tháng 11/2026 bỏ Chủ Nhật 15, 22, 29).
- Chỉ lịch hẹn Đã lên lịch, ngày từ hôm nay trở đi, của KH hiện ở N3 / N2 / N1.
- Số tiền là **case size dự kiến của từng lịch hẹn** (Owner chọn cách 1): hộp đặt lịch và hộp dời lịch thêm ô "Case size dự kiến", điền sẵn số gần nhất của KH, sửa được. Lịch đã có trong dữ liệu mà chưa có số thì Forecast đếm và chỉ ra để bổ sung.
- Cộng theo RM, theo team; tổng tuần và tổng tháng của từng team và của góc nhìn.
- Cách bị bỏ: lấy số của lần gặp gần nhất (KH lên N3 bằng sửa tay hay lần gặp để trống thì không có số); một ô case size trên hồ sơ KH (trùng ô ở kết quả cuộc gặp, mất lịch sử ước lượng).

### 6.2 Còn mở (chốt trong vòng ý tưởng / mockup, rồi golden G2)

| # | Câu hỏi | Đề xuất của Claude |
|---|---|---|
| D-a | KH có nhiều lịch trong cùng khoảng | **Đã chốt 11/11/2026**, Owner: "Tính 1 lần, doanh số FC dựa trên số gần nhất nhập liệu vì có thể đó là điều chỉnh theo nhu cầu của KH". Mỗi KH tính một lần; số tiền là case size dự kiến **được nhập (hay sửa) gần nhất** trong các lịch Đã lên lịch của KH đó nằm trong khoảng, không phải số của lịch có ngày muộn nhất (đề xuất cũ của Claude). Cách hiểu của Claude, xác nhận ở mockup Forecast và golden G2: so theo thời điểm nhập / sửa ô case size của từng lịch (cần lưu thời điểm này: dữ liệu, G2); số tiền nằm ở ngày của lịch mang số đó, các lịch còn lại của KH vẫn hiện kèm ghi chú; hai số nhập cùng lúc thì lấy lịch có ngày muộn hơn; lịch thiếu case size không tham gia so. **Owner 13/11/2026 (G2 golden D): "A · Một KH một số"**: lịch mang số chọn trên **mọi lịch Đã lên lịch từ hôm nay** của KH, không chỉ các lịch nằm trong khoảng đang xem; mỗi KH một số, nằm ở một ngày, và Forecast của một khoảng là tổng theo ngày (KH có lịch tuần này và lịch tuần sau với số nhập sau: tuần này không tính KH đó). Các cách hiểu còn lại của ô này Owner xác nhận cùng ngày ("Duyệt cả bảy"). |
| D-b | Chỉ phần dự kiến, hay thêm "đã đạt + dự kiến" (doanh số đã có từ đầu tuần / tháng cộng phần dự kiến) | **Đã chốt 11/11/2026**, Owner: "FC hiện dự kiến, đã đạt so với dự kiến, thêm cả chỉ tiêu (KPI) của tổng các team và từng team cũng có KPI riêng (tự nhập liệu số KPI đầu tháng)". Forecast hiện ba số cạnh nhau để so: **dự kiến**, **đã đạt**, **KPI**; KPI có ở cấp tổng các team và ở từng team, do người dùng nhập đầu tháng (khớp các quyết định về mục tiêu doanh số ở §8: theo team, toàn bộ = tổng các team, chỉ theo tháng). Bản thử: số lớn là phần dự kiến; đường băng tháng = đã đạt + dự kiến, có vạch KPI, phần trăm về đích, số còn thiếu; bảng Team → RM thêm cột "Đã đạt" và cột "KPI · về đích" (dòng RM không có KPI). Cách hiểu của Claude, xác nhận ở mockup Forecast: "đã đạt so với dự kiến" là đặt đã đạt cạnh dự kiến (và cộng lại thành số về đích), không phải so đã đạt với một bản Forecast chụp từ đầu kỳ. Thuật ngữ: Owner gọi mục tiêu doanh số là "chỉ tiêu (KPI)"; bảng dùng nhãn "KPI tháng". Trong code, chữ KPI hiện chỉ các ô chỉ số của Tổng quan (chú thích, không phải nhãn UI): khi ra Issue ghi nghĩa mới vào `CONTEXT.md`. Owner xác nhận cách hiểu "đã đạt đặt cạnh dự kiến" ngày 13/11/2026 ("Duyệt cả bảy"); nghĩa mới của KPI đã ghi vào `CONTEXT.md` (T-423). |
| D-c | Lịch hẹn Chủ Nhật; hôm nay là Chủ Nhật thì Forecast tuần là tuần nào | **Đã chốt 11/11/2026**, Owner: "CN là ngày nghỉ, có thể đưa vào lịch của tuần nhưng data giả lập sẽ không có lịch hẹn. Nếu có trường hợp ngoại lệ hẹn vào CN thì user/owner nhập bù vào thứ 7 tuần đó. Em có thể bỏ CN". Forecast không tính Chủ Nhật; dải tuần và lưới tháng chỉ có thứ Hai → thứ Bảy. Buổi hẹn ngoại lệ vào Chủ Nhật do người dùng nhập vào thứ Bảy của tuần đó; dữ liệu giả lập không có lịch Chủ Nhật. Hôm nay là Chủ Nhật thì Forecast tuần lấy tuần sau: đề xuất của Claude nằm trong câu hỏi, Owner không phản đối, xác nhận ở mockup Forecast. Owner xác nhận ngày 13/11/2026 ("Duyệt cả bảy"; mockup: "Duyệt cả hai"): hôm nay Chủ Nhật thì nhãn là "Tuần sau", và lịch đặt vào Chủ Nhật không tính. Chưa hỏi, không đổi ở đây: hộp đặt lịch có chặn hay nhắc khi chọn Chủ Nhật hay không (hiện không chặn). |
| D-d | Nhân trọng số theo nhóm (N1 dễ chốt hơn N3) | **Đã chốt 11/11/2026**, Owner: "Không nhân". Forecast cộng thẳng case size dự kiến của từng lịch, không nhân hệ số (tỷ lệ chốt ước tính của từng nhóm); màn hiện tách N3 / N2 / N1 để người xem tự cân. |
| D-e | Lịch thiếu case size | **Đã chốt 11/11/2026**, Owner: "case size FC là owner/user nhập, không dùng AI hay thuật toán tự tính tỉ lệ". Mọi số tiền trong Forecast là số người dùng nhập; app không dùng AI hay thuật toán để ước tính case size hay tỷ lệ. Lịch thiếu case size: đếm, liệt kê để người dùng điền (điền tại chỗ trong Forecast), không cộng vào tổng. Ô "Case size dự kiến" điền sẵn số gần nhất của KH trong hộp đặt / dời lịch (§6.1, Owner 10/11) giữ nguyên: đó là gợi ý người dùng thấy và sửa được trước khi lưu, không phải số app tự đưa vào Forecast. |
| D-f | Xuất Excel cho Forecast | **Đã chốt 11/11/2026**, Owner: "Có xuất Excel". Forecast có nút xuất Excel và một sheet "Forecast" trong file Excel mới của E, cùng phong cách và màu logo (§8, điểm 8); bố cục sheet duyệt ở mockup Báo cáo + Excel. |

**Mockup đợt d và golden D (T-423, #1242; Owner duyệt G3 và G2 ngày 13/11/2026).** Sáu điểm trên đã chốt; các chỗ ghi "cách hiểu của Claude" được vẽ ở `docs/design/mockups/forecast.html` và viết thành ví dụ tính tay ở `docs/golden/forecast.md` (kịch bản riêng, tháng 03/2029, F01–F41, kèm mô hình dữ liệu). Owner trả lời chín điểm G2 trong chat ngày 13/11/2026 (Claude hỏi từng điểm, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn):

1. KH có lịch ở hai tuần khác nhau (D-a mới nói về hai lịch trong cùng một khoảng): "A · Một KH một số". Mỗi KH một số, chọn trên mọi lịch Đã lên lịch từ hôm nay của KH, nằm ở ngày của lịch mang số; mọi khoảng là tổng theo ngày. Phương án bỏ: tính riêng trong từng khoảng đang xem.
2. Bảy cách hiểu của D-a, D-b, D-c (so theo thời điểm nhập / sửa số; cùng lúc thì lịch ngày muộn hơn; lịch thiếu số không tham gia so; số nằm ở ngày của lịch mang số và tính cho RM ghi trên lịch đó; "đã đạt" đặt cạnh dự kiến; hôm nay Chủ Nhật thì lấy tuần sau; lịch đặt vào Chủ Nhật không tính): "Duyệt cả bảy".
3. Nhịp cần mỗi tuần (§8, gạch "Mục tiêu doanh số"; không hiện khi đã đạt KPI hoặc khi tháng còn dưới 6 ngày Thứ Hai → Thứ Bảy): "A · Có, theo công thức". Phương án bỏ: không hiện nhịp.
4. Case size dự kiến bằng 0: "A · Không nhận 0". Giữ luật phí hiện có (lớn hơn 0 hoặc để trống); lịch chưa có số là "thiếu case size". Phương án bỏ: nhận 0.
5. KPI toàn bộ: "A · Chỉ khi đủ mọi team". Thiếu KPI của một team thì không có KPI toàn bộ, màn nói rõ team nào. Phương án bỏ: cộng các team đã có.
6. KPI lưu theo từng tháng, tháng đã qua vẫn hiện: "A · Mỗi tháng một KPI". Luật 4 của "Điểm nhấn" chạy thêm ở kỳ Tháng đã qua (bảng luật và "Luật chung" ở §8 đã sửa theo). Phương án bỏ: một con số cho tháng đang chạy.
7. Đã đạt vượt KPI ("còn thiếu" không âm, ghi "vượt …" màu xanh lá, đã đạt ≥ KPI thì hết nhịp) và ba điều kiện biên của bảng luật "Điểm nhấn" (ghi chú review PR #1240): "Duyệt". Ba dòng đã thêm vào "Luật chung" ở §8.
8. Dời lịch: "A · Mang cả thời điểm". Giữ nguyên số thì lịch mới mang cả số lẫn thời điểm nhập cũ; sửa số trong hộp dời thì tính là vừa nhập. Phương án bỏ: dời lịch là một lần nhập mới.
9. Kịch bản D, kết quả F01–F41 và mô hình dữ liệu (dùng lại cột `appointments.expected_case_size`, thêm cột thời điểm nhập số, thêm bảng KPI tháng theo team; golden D mục 4, phụ lục "Forecast" của ADR-0007): "Duyệt G2 cả ba".

Golden D và mô hình dữ liệu vậy là qua G2: F01–F41 là test bắt buộc của Issue code phần D.

### 6.3 Bảng Issue

Claude soạn (T-427, #1256), Owner duyệt G1 ngày 14/11/2026 (§8.1). Tên, khuôn bảng và luật chung của bốn bảng vỏ app, D, E, F: §8.1. D7, D8 (Tổng quan) nằm ở bảng này theo câu 2 của §8.1.

| Issue | Nội dung | Hợp đồng | File chính | Mục sổ | Rủi ro | Cổng | Bị chặn bởi / chỗ trong thứ tự |
|---|---|---|---|---|---|---|---|
| D1 | Dữ liệu của Forecast: cột `appointments.expected_case_size_at` và bảng `team_targets` (migration do drizzle-kit sinh); lệnh đặt / dời lịch nhận case size (dời mà giữ số thì mang cả thời điểm; app chưa có lệnh sửa một lịch Đã lên lịch, nên "sửa lịch" của golden D mục 4 điểm 1, 9 là lệnh đổi case size dưới đây), lệnh đặt / đổi / xóa case size của một lịch Đã lên lịch, lệnh đặt / xóa KPI tháng của một team; không nhận case size 0; luật nhập backup; xóa mềm, khôi phục, Dọn sạch Thùng rác xóa KPI của team; dữ liệu giả lập (case size cho phần lớn lịch tương lai của KH N3 / N2 / N1, vài lịch thiếu, không lịch Chủ Nhật, KPI tháng của các team) | golden D mục 4 điểm 1–11 · phụ lục "Forecast" của ADR-0007 | `packages/db` (schema, migration mới, repository lịch hẹn và team, `backup.ts`, seed), kiểu trong `packages/domain` | — | med | G2 đã duyệt 13/11/2026 | B1 (migration của D sau migration của B), DS-2 (`packages/db`); ADR lưu trữ nếu Owner nhận đề xuất "ADR lưu trữ trước Issue code B / D / E" (HANDOFF, chờ Owner). Có thể tách (KPI tháng riêng) |
| D2a · #1596 (T-534) | Hàm Forecast thuần trong `packages/domain`, phần dự kiến, nhận "hôm nay": số của mỗi KH chọn trên mọi lịch trong Forecast của KH (mọi RM, mọi ngày từ hôm nay) rồi mới chia theo góc nhìn ("A · Một KH một số"); khoảng tuần / tháng không Chủ Nhật (hôm nay Chủ Nhật thì tuần sau); N1 / N2 / N3 theo nhóm hiện tại của KH; lịch mang số, thiếu, khác; số theo ngày. Fixture kịch bản D khớp 1–1 golden D; F17, F19, F20, F21 đi qua lệnh thật ở `packages/db`. Đã đạt, về đích, KPI, nhịp là D2b. Sau Issue này app chưa hiện gì mới | golden D mục 1, 2.1: **F01–F28 là test bắt buộc** · golden D mục 3 ("Kiểm cộng"), mục 4 điểm 12, "Ghi chú cho Issue code D" | `packages/domain/src/forecast.ts` (mới, + test), `packages/domain/src/golden/forecast.fixture.ts` (mới), `packages/domain/src/model.ts`, `packages/db/src/appointments.ts` (chỉ khai báo `AppointmentRecord`), `packages/db/src/golden-forecast.test.ts` (mới) | L41 (test riêng cho hai bậc so cuối của "Lịch mang số", không thêm dòng golden), L228 (`expectedCaseSizeAt` của `AppointmentRecord` không còn `undefined`) | med | G2 đã duyệt | Không (D1 #1455 đã xong). Đợt 6, sau #1609 (T-545). Không nhãn build |
| D2b · #1597 (T-535) | Hàm Forecast thuần, phần đã đạt, về đích, KPI, nhịp: đã đạt = Doanh số (FYP phát hành − FYP hủy, golden B) từ ngày 1 của tháng tới hôm nay, có thể âm; về đích = đã đạt + Forecast tháng (D2a); KPI của team, của góc nhìn Toàn bộ chỉ khi đủ mọi team chưa xóa, RM không có KPI; % về đích, còn thiếu / vượt, nhịp cần mỗi tuần (không có khi đã đạt ≥ KPI hay tháng còn dưới 6 ngày Thứ Hai → Thứ Bảy); hàm export "KPI của một tháng bất kỳ" (D7 dùng cho luật 4 ở kỳ Tháng đã qua); cặp hàm đọc / viết khóa tháng `yyyy-mm` ở `period.ts` (L227); một hàm kiểm số KPI cho cả lệnh `setTeamTarget` và nhập backup (L229). Sau Issue này app chưa hiện gì mới | golden D mục 2.2: **F29–F41 là test bắt buộc** · golden D "Định nghĩa", mục 3, mục 4 điểm 6–8 | `packages/domain/src/forecast.ts`, `period.ts` (+ test), fixture kịch bản D, `packages/db/src/team.ts`, `seed.ts`, `backup-validation.ts` (chỉ chỗ đọc / viết khóa tháng và phép kiểm số KPI), `packages/db/src/golden-forecast.test.ts` | L227, L229 | med | G2 đã duyệt | #1596 (D2a). Không nhãn build |
| D3 · #1598 (T-536) | Hộp thoại: ô "Case size dự kiến" dưới Ngày – Giờ ở hộp đặt lịch (6a; điền sẵn số có thời điểm nhập gần nhất trong mọi cuộc hẹn chưa xóa của KH) và hộp dời lịch (6e; mở sẵn số của lịch đang dời); hộp kết quả cuộc gặp mở sẵn số của lịch, không còn ghi đè số bằng trống (L221); app không có hộp sửa một lịch Đã lên lịch (nút "Sửa" mở hộp 6f sửa kết quả), nên số của lịch Đã lên lịch đổi qua hộp dời lịch và điền tại chỗ ở Forecast (D5b); ô "KPI tháng" trong hộp Tạo / Sửa team (ghi rõ tháng, mở sẵn KPI tháng này, chưa có thì KPI tháng liền trước làm gợi ý, để trống rồi lưu là xóa); bảng KPI tháng (`listTeamTargets`) vào các bảng dùng chung của app (`Tables.teamTargets`), cho D4, D5b dùng | `forecast.html` mục hộp thoại (9, 10) · `appointment-forms.html` · golden D mục 4 điểm 1, 4–7 | `apps/desktop/src/routes/appointments/` (`AppointmentDialog`, `RescheduleDialog`, `OutcomeDialog`, `appointment-form.ts`, `outcome-form.ts`), `routes/team/TeamDialogs.tsx`, `routes/MoneyField.tsx`, `apps/desktop/src/data/tables.ts`, `packages/db/src/seed.ts` (chỉ đồng hồ của thời điểm số, L222), `vi.ts`, `en.ts`, `e2e/` | L40 (hộp dời 6e giữ dòng thứ ba "Khi lưu" của bản đã duyệt), L192, L194, L221, L222, L223, L224 | med | — | #1597 (D2b: hàm khóa tháng cho ô KPI); D1, DS-3, C3 đã xong. Nhãn `build-mac` |
| D4 · #1599 (T-537) | Màn Forecast, phần 1: route `#/forecast` và mục thanh bên ngay trên Báo cáo (icon của F1); thanh công cụ có góc nhìn; nút Xuất Excel của màn không vẽ ở đây: chỗ của nút để trống, một dòng ở "Lệch mockup đã biết" của tài liệu nghiệm thu, E6 (đợt 6b) thêm nút và bỏ dòng đó (28/11/2026, §10.1); công tắc Tuần này / Tháng này; số dự kiến tách N1 / N2 / N3; đường băng tháng (Đã đạt · Dự kiến · KPI tháng, vạch KPI, % về đích, còn thiếu / vượt, nhịp kèm phép tính); bốn cảnh KPI; hôm nay Chủ Nhật ("Tuần sau"); trống và lỗi; "Đếm" ở số dự kiến và ba số; một hàm "mở Forecast ở" (tuần / tháng), cùng kiểu `openReportAt` của Báo cáo; vùng nghiệm thu mới `NT-FC`, chương hướng dẫn mới `docs/user-guide/12-forecast.md` | ý 17, 32 · `forecast.html` (1, 2, 11, 12, 13) | route mới `apps/desktop/src/routes/forecast/` (`forecast-view.ts`), `shell/routes.ts`, `shell/Sidebar.tsx`, `packages/ui/src/theme.css` (nhịp 40 ms của `data-bar`), `vi.ts`, `en.ts`, `e2e/forecast.spec.ts` (mới), `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/12-forecast.md` (mới) | L38 (câu "nhịp cộng lại" không thành phép kiểm), L39 (số âm trong phép tính nhịp viết trong ngoặc), L155 (các thanh dài ra lần lượt, mỗi thanh sau 40 ms) | med | — | #1597 (D2b: KPI), #1598 (D3: bảng `teamTargets` của app); F1, VA7 đã xong. Nhãn `build-mac` |
| D5a · #1600 (T-538) | Màn Forecast, phần 2a, dưới hàng số dự kiến và đường băng của D4: dải tuần (sáu cột Thứ Hai → Thứ Bảy, mỗi lịch một thẻ; lịch không mang số của KH có hai lịch vẽ mờ kèm ghi chú); lưới tháng từ tuần này (ô đậm nhạt theo số tiền, ngày đã qua và ngoài tháng gạch chéo, không bấm được; chấm cam ở ngày có lịch thiếu); bảng nổi danh sách lịch của một ngày (giờ, KH, nhóm, RM, team, case size; bấm dòng mở hồ sơ KH, nút quay lại về Forecast) | ý 18, 19 · `forecast.html` (`#days`; 3–6 và chấm cam của 7) · golden D F15, F16 | `apps/desktop/src/routes/forecast/`, `packages/ui/src/theme.css` (lớp gạch chéo của ô không hoạt động), `vi.ts`, `en.ts`, `e2e/forecast.spec.ts` | L42 (chữ trên ô gạch chéo đạt 4.5 : 1 cả trên vạch, hoặc ô ghi rõ là phần không hoạt động) | med | — | #1599 (D4). Nhãn `build-mac` |
| D5b · #1601 (T-539) | Màn Forecast, phần 2b: bảng Team → RM (Tuần này, N1, N2, N3, Tháng này, Đã đạt, KPI tháng · về đích; dòng RM không có KPI; bấm ô KPI mở hộp Sửa team; số đếm lịch thiếu cạnh tên team / RM); góc nhìn RM là danh sách lịch của RM; nút gom lịch thiếu case size ở thẻ số dự kiến, điền tại chỗ trong bảng nổi, lưu là cộng ngay, lỗi lưu hiện tại chỗ; hàm "mở Forecast ở" của D4 nhận thêm lựa chọn mở sẵn danh sách lịch thiếu (D6, D8a gọi) | ý 20, 32 · `forecast.html` (`#table`, `#views`, `#states`; 7, 8) · golden D F03–F14, F17, F18, F29–F33 | `apps/desktop/src/routes/forecast/`, `routes/team/TeamDialogs.tsx` (chỉ cách mở hộp Sửa team từ ngoài màn Team), `packages/db/src/appointments.ts` (chỉ `setExpectedCaseSize`), `packages/domain/src/appointment-lifecycle.ts`, `vi.ts`, `en.ts`, `e2e/forecast.spec.ts` | L225 (`setExpectedCaseSize` không ghi file khi số không đổi), L226 (luật "đổi được case size dự kiến" vào bảng luật của `appointment-lifecycle.ts`) | med | — | #1600 (D5a), #1598 (D3: ô KPI mở hộp của D3; điền tại chỗ dùng lệnh của D1). Nhãn `build-mac` |
| D6 · #1602 (T-540) | Số Forecast ở chỗ khác: ô "Forecast tuần" của trang RM và của đầu team (C2, C3 làm hai chỗ đó khi chưa có số Forecast), dòng lịch thiếu case size của viên "Lưu ý" (đếm lịch thiếu từ hôm nay tới hết Thứ Bảy tuần này theo góc nhìn; bấm mở Forecast ở danh sách lịch thiếu của D5b); gộp tám ghi chú của sổ ở màn Team & nhân sự | `search-rm-team.html` (trang RM: "Forecast tuần luôn là tuần này"; đầu team: G3 đợt b điểm 11; `#now`) · bảng luật "Điểm nhấn" dòng 3 ("đúng con số của "Lưu ý"") · golden D F01, F03–F05, F07, F08 | `apps/desktop/src/routes/team/` (`RmPage`, `rm-view.ts`, `TeamScreen`, `team-view.ts`, `TeamLook`, `TeamDialogs`), `routes/overview/OverviewTiles.tsx` (chỉ phần số dùng chung với trang RM), `apps/desktop/src/shell/heads-up.ts`, `HeadsUp.tsx`, `vi.ts`, `en.ts`, `e2e/team.spec.ts`, `e2e/heads-up.spec.ts` | L204, L211 … L217 (màn Team & nhân sự: thành phần số dùng chung với `KpiCard`, mốc 1 280 px, ô icon và số đếm của đầu team, `TeamTop`, `teamBrief`, câu cũ của tài liệu nghiệm thu) | med (bảng duyệt 14/11/2026 ghi low; lên med khi ra Issue 28/11/2026: gộp 8 mục sổ và tách thành phần số dùng chung với Tổng quan) | — | #1601 (D5b: dòng "Lưu ý" mở danh sách lịch thiếu); C2, C3, VA9 đã xong. Nhãn `build-mac` |
| D7 · #1603 (T-541) | "Điểm nhấn": hàm thuần trong `packages/domain` theo bảng luật ở §8 (bảy dòng, thứ tự ưu tiên, tối đa 4 câu, không luật nào khớp, kỳ đã qua chỉ luật 1, 2, 6, 7 và luật 4 dạng câu kết quả, kỳ chưa bắt đầu, kỳ Tùy chọn, ba điều kiện biên); hàm trả luật, tham số và nơi tới, câu là chuỗi i18n có tham số ghép ở app bằng một hàm thuần (`domain` không import i18n). Dùng chung cho Tổng quan (D8a) và nhận xét của Bản tin (E2); Issue này chưa vẽ gì lên màn | ý 16 · bảng luật "Điểm nhấn" và "Luật chung" ở §8 (**G2 13/11/2026: test bắt buộc**) · `tong-quan.html#highlights` | `packages/domain/src/highlights.ts` (mới, + test), `apps/desktop/src/routes/overview/highlight-text.ts` (mới, + test), `vi.ts`, `en.ts` | — | med | G2 đã duyệt | #1597 (D2b: luật 3, 4, 5), #1602 (D6: luật 3 ra đúng số của "Lưu ý"); B1 (luật 1, 7) đã xong. Không nhãn build |
| D8a · #1604 (T-542) | Tổng quan theo đợt c, phần bố cục: bố cục mới (số chủ đạo cạnh Điểm nhấn, sáu ô chỉ số, Lịch hẹn + KH theo nhóm, So sánh team); số chủ đạo Doanh số kèm "FYP phát hành − FYP hủy" và chênh lệch so với kỳ trước (luật C01–C11 của `docs/design/phase-4-chi-so.md` §4.2); khối Điểm nhấn (câu của D7, tối đa 4) bấm tới nơi liên quan ở các màn hiện có, mỗi nơi qua một hàm "mở … ở" (Báo cáo: `openReportAt`; Lịch hẹn ở nhóm "Chưa ghi kết quả": hàm mới, luật 2; Forecast: hàm của D4 / D5b; nơi tới trong Báo cáo mới: E3); menu góc nhìn Toàn bộ / team / RM thay "Mọi team"; kỳ đã qua, kỳ chưa bắt đầu; số âm màu đỏ; nút "+ Lịch hẹn" trên thanh công cụ; trống và lỗi; "Đếm" | ý 14, 16 (ý 15, sáu ô: B3) · `tong-quan.html` (điểm 1, 4–6, 8, 10, 11 của G3 đợt c) | `apps/desktop/src/routes/Overview.tsx`, `routes/overview/`, `apps/desktop/src/shell/` (chỉ menu góc nhìn của Tổng quan và helper "bấm thường"), `routes/appointments/appointments-view.ts` (hàm "mở Lịch hẹn ở"), `routes/reports/reports-view.ts`, `packages/domain/src/number.ts`, `money.ts`, `vi.ts`, `en.ts`, `e2e/overview.spec.ts` | L65, L157, L176, L179, L181, L240 | med | — | #1603 (D7); B3 (sáu ô), VA4b (cụm góc nhìn + kỳ), VA7b ("Đếm") đã xong. Nhãn `build-mac` |
| D8b · #1605 (T-543) | Tổng quan, đường lũy kế và So sánh team: đường lũy kế của Doanh số theo ngày, ba nét (kỳ đang xem; phần dự kiến theo D2a theo loại kỳ: Tuần tới hết Thứ Bảy, Tháng tới cuối tháng, Năm chỉ tới hết tháng đang chạy; kỳ trước vẽ cả kỳ; Ngày không vẽ đường, Tùy chọn không có nét mờ và phần dự kiến, kỳ đã qua không có nét đứt); bảng So sánh team thêm hai cột HĐ hủy, Tỷ lệ hủy (chín cột số), kiểu bảng số của `components.html` mục 05, số âm của cột Doanh số màu đỏ; lỗi một thẻ biểu đồ thì chỉ thẻ đó báo lỗi, có nút Thử lại | ý 14 · `tong-quan.html` (điểm 2, 3, 9, 11 của G3 đợt c) · `components.html` mục 05 · golden B (`cancelRate`), golden D F29 | `apps/desktop/src/routes/overview/`, `routes/Overview.tsx`, `packages/ui/src/components/Chart.tsx`, `chart-theme.ts`, `vi.ts`, `en.ts`, `e2e/overview.spec.ts`, `e2e/chart.spec.ts` | L133, L137, L177, L249 | med | — | #1604 (D8a); phần dự kiến theo ngày của #1596 (D2a). Nhãn `build-mac` |
| D8c · #1606 (T-544; Issue mới 28/11/2026, Owner: "Sửa ở D8c (khuyên)", §10.1) | Bảng chọn kỳ theo mockup đã duyệt G3, trong lớp nổi mở khi bấm tên kỳ trên viên kỳ của Tổng quan và Báo cáo: năm loại kỳ, đổi loại kỳ giữ ngày đang xem; nội dung theo loại kỳ (lưới 12 tháng, danh sách năm, danh sách tuần, lịch ngày), ‹ › đổi năm / tháng trong bảng, viền của kỳ chứa hôm nay, Tùy chọn có nhãn "Từ ngày" / "Đến ngày"; nút Hôm nay trong bảng; chọn là số cập nhật ngay. Lịch hẹn giữ bộ chọn kỳ trong màn | `app-shell.html`, `tong-quan.html`, `bao-cao.html` (bảng chọn kỳ; G3 đợt c điểm 7) · `chuyen-dong.html` (`#where`: Trượt của lớp nổi) | `packages/ui/src/components/PeriodPicker.tsx`, `PeriodPill.tsx`, thành phần mới cho nội dung lớp "Chọn kỳ", `packages/domain/src/period.ts`, `apps/desktop/src/routes/FilterBar.tsx`, `applied-filter.ts`, `vi.ts`, `en.ts`, `e2e/period-picker.spec.ts` | L143 (nội dung bảng chọn kỳ; từng là mục đề nghị ACCEPTED), L144, L145 | med | — (mockup đã duyệt G3) | #1605 (D8b: cùng `Overview.tsx`). Cuối đợt 6. Nhãn `build-mac` |

Ngoài bảng: sheet "Forecast" của file Báo cáo và file Excel của màn Forecast (D-f) làm ở E6, vì dùng khuôn file của E. Cả D ước 8 Issue.

**Tách khi ra Issue đợt 6 (28/11/2026, §10.1).** D2 thành D2a, D2b; D5 thành D5a, D5b; D8 thành D8a, D8b, cùng Issue mới D8c cho mục sổ L143 (Owner chọn "Duyệt bảng (khuyên)" và "Sửa ở D8c (khuyên)"; T-533 #1595 ghi vào bảng), nên phần D nay 12 Issue: D1 (đợt 5, #1455) và 11 Issue code của đợt 6. Cột "Mục sổ" của các dòng có số Issue tính @`7cd2cee`; PR sổ #1607 đổi nhãn các mục đó. Nút Xuất Excel của màn Forecast không còn ở D4: E6 sang đợt 6b nên D4 để trống chỗ của nút, E6 thêm nút. Issue có màn (D3, D4, D5a, D5b, D6, D8a, D8b, D8c) gắn `build-mac` lúc tạo PR, để job `E2E (WebKit, macOS)` chạy; D2a, D2b, D7 không có màn, không nhãn build.

## 7. Phần E, F

### 7.1 E — Báo cáo trên app và file Excel

- Owner: trình bày lại "đẳng cấp, chuyên nghiệp"; duyệt mockup **cả** màn Báo cáo **lẫn** file Excel (G3) trước khi làm.
- Hiện trạng (rà trên bản web 10/11): hai bảng 17 cột, phải cuộn ngang; tiêu đề cột gãy 3–4 dòng; không biểu đồ, không ô số lớn.
- Bảng mới có các cột của B; dùng chung phong cách với màn Forecast của D.
- **Mockup đợt e (T-424, #1247; Owner duyệt G3 ngày 13/11/2026):** `docs/design/mockups/bao-cao.html`, thay `reports.html` (03/10/2026). Màn Báo cáo có hai mặt, đổi bằng một công tắc: **Bản tin** (bốn trang có đầu thư, xem được bản in giấy sáng) và **Sổ số** (năm bảng thay bảng 17 cột); file Excel bảy sheet màu logo, kèm file của nút Xuất Excel ở màn Forecast (D-f). Nội dung và câu trả lời 16 điểm: §8, gạch "Mockup đợt e" và "G3 đợt e". Phụ lục đợt e của ADR-0011 ghi cách chia sheet, luật của file, bản in và bảng màu của giấy.

**Bảng Issue (E).** Claude soạn (T-427, #1256), Owner duyệt G1 ngày 14/11/2026 (§8.1); tên, khuôn bảng và luật chung: §8.1.

| Issue | Nội dung | Hợp đồng | File chính | Mục sổ | Rủi ro | Cổng | Bị chặn bởi / chỗ trong thứ tự |
|---|---|---|---|---|---|---|---|
| E1a · #1698 (T-564) | Số của Sổ số (hàm thuần), phần đầu của E1: năm bảng Kết quả, Chuyển đổi, Lịch hẹn, Khách hàng, HĐ hủy, đúng thứ tự cột của `#ledger`; danh sách HĐ hủy, mỗi dòng một HĐ có ngày hủy trong kỳ (tới hôm nay) và trong góc nhìn, mới nhất trước: Ngày hủy, Khách hàng, RM, Team, Ngày phát hành, FYP hủy (không có cột "Số HĐ" của mockup: dữ liệu không có, Owner 05/12/2026 "Bỏ cột, ghi lệch mockup (khuyên)", §10.1); xếp Theo team (Toàn bộ: team ▸ RM; một team: các RM) hay Theo mốc (M01–M04), góc nhìn một RM chỉ Theo mốc; dòng Tổng cộng các dòng, hai tỷ lệ tính lại từ tổng; bốn số của góc nhìn (Doanh số, Tổng số HĐ, Tỷ lệ chốt, Tỷ lệ hủy) kèm phép tính, mức đổi so với kỳ trước và khoảng đem so; "KPI tháng · đạt" ở kỳ Tháng (dòng team và Tổng, RM không có; kỳ đang chạy chỉ phần đã đạt; tháng chưa đặt KPI: "—"). Sau Issue này app chưa hiện gì mới | ý 22 · `bao-cao.html` (`#ledger`, `#arrive`, `#views`; 7, 9) · luật C01–C11, M01–M04 của `docs/design/phase-4-chi-so.md` (§4.2, §4.4) · golden B · ADR-0011 phụ lục đợt e (KPI tháng) | `apps/desktop/src/routes/reports/` (`reports-view.ts`, file view mới, + test; không sửa `.tsx`, `report-workbook.ts`), hàm thuần mới ở `packages/domain` nếu cần, `vi.ts`, `en.ts` | — | med | — | Không (B3, D2b đã xong). Đợt 6b, sau #1697 (T-563). Không nhãn build |
| E1b · #1699 (T-565) | Số và chữ còn lại của Báo cáo (hàm thuần), phần sau của E1: Xu hướng 6 kỳ cùng loại, chỉ ở kỳ Tuần, Tháng, Năm (số của cả kỳ; kỳ đang chạy tới hôm nay, có cờ; cột theo bảng sáu dòng; "KPI tháng · đạt" chỉ ở kỳ Tháng và góc nhìn không phải RM; bỏ kỳ ngoài dữ liệu và ngoài 1900–2100); câu tóm tắt và đoạn dẫn của Bản tin theo bảng khuôn `#brief`, không gọi AI (có kỳ để so, không so được, Doanh số âm, chưa có gì, kỳ chưa bắt đầu; đoạn dẫn tối đa bốn câu, câu không có số thì bỏ). Sau Issue này app chưa hiện gì mới | ý 21, 35 · `bao-cao.html` (`#brief`, `#trend`; 3, 5, 9) · luật C01–C11 · golden B | `apps/desktop/src/routes/reports/` (file view mới, + test; không sửa `.tsx`, `report-workbook.ts`), hàm thuần mới ở `packages/domain` nếu cần, `vi.ts`, `en.ts` | — | med | — | #1698 (E1a: bốn số, mức đổi). Không nhãn build |
| E2a · #1700 (T-566) | Màn Báo cáo, Bản tin, phần 1: công tắc Bản tin / Sổ số đầu màn, mở ra là Bản tin (mặt Sổ số tạm là phần màn đang có, một gạch "Lệch mockup đã biết" tới E3a); thanh công cụ giữ như đang có; trang 1 (đầu thư, câu tóm tắt và đoạn dẫn của E1b, bốn số kèm phép tính và mức đổi, dòng KPI tháng, doanh số theo team có phần hủy, nhận xét = câu Điểm nhấn của D7 tối đa bốn, bảng kết quả theo team); trang 2 (kết quả từng RM dưới team, 5 HĐ hủy gần nhất, tên KH qua che tên); góc nhìn một team, một RM; trống và lỗi; cửa sổ 1 100 × 700 không tràn ngang; số âm viết bằng cùng lớp màu với các màn khác (L279 giữ `[DS-4]`, Owner 05/12/2026: "Bổ sung cả bốn") | ý 21 · `bao-cao.html` (`#brief`, `#views`, `#states`; 1, 2, 3, 4, 9, 10, 16) · ADR-0011 phụ lục đợt e | `apps/desktop/src/routes/reports/` (`ReportsScreen.tsx`, thành phần mới của Bản tin), `routes/overview/` (chỉ tách thành phần dùng chung), `packages/ui/src/theme.css`, `routes/classes.ts`, `vi.ts`, `en.ts`, `e2e/reports.spec.ts`, `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/07-bao-cao.md` | L268 (`viewingAt` ghi đè `scope` thừa) | med | — | #1699 (E1b); D7 đã xong. Nhãn `build-mac` |
| E2b · #1701 (T-567) | Màn Báo cáo, Bản tin, phần 2: trang 3 Hoạt động (lịch hẹn theo bốn nhóm, từ buổi gặp tới hợp đồng, KH theo nhóm cuối kỳ); trang 4 Xu hướng (sáu cột Doanh số và bảng sáu dòng của E1b; kỳ Ngày, Tùy chọn chỉ còn định nghĩa) và định nghĩa các chỉ số (chữ dùng chung với sheet Định nghĩa của E6a); góc nhìn một RM ba trang (trang 2 gộp HĐ hủy và hoạt động); trống như E2a | ý 35 · `bao-cao.html` (`#brief`, `#trend`, `#views`, `#states`; 2, 5, 9) · ADR-0007 và hai phụ lục HĐ hủy, Forecast · ADR-0011 phụ lục đợt e | `apps/desktop/src/routes/reports/`, `packages/ui/src/theme.css`, `vi.ts`, `en.ts`, `e2e/reports.spec.ts`, `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/07-bao-cao.md` | — | med | — | #1700 (E2a). Nhãn `build-mac` |
| E3a · #1702 (T-568) | Màn Báo cáo, Sổ số: bốn số trên cùng kèm mức đổi (E1a), rồi năm bảng chọn bằng viên (cột theo E1a, kỳ Tháng có "KPI tháng · đạt"), thay Tổng hợp và bảng 17 cột (`ReportTable`); Theo team / Theo mốc (Toàn bộ: bấm team mở các RM); kiểu bảng số (canh phải, tiêu đề một dòng, dòng Tổng kẻ trên, số âm đỏ bằng cùng lớp màu với các màn khác, ô 0 / "—" nhạt, cột tên đứng yên) và chỗ tô nền một cột (nơi tới của E3b); danh sách HĐ hủy không có cột "Số HĐ" (một gạch "Lệch mockup đã biết"); cửa sổ 1 100 × 700 không tràn ngang; bỏ gạch "Sổ số tạm" của E2a. L279 `[DS-4]` (số âm của bảng cũ) giữ nhãn: thân PR ghi chỗ viết số âm mới, PR sổ cập nhật đường dẫn | ý 22 · `bao-cao.html` (`#ledger`, `#views`, `#keep`, `#states`; 7, 15, 16) · `components.html` mục 05 | `apps/desktop/src/routes/reports/` (`ReportsScreen.tsx`, `ReportTable.tsx` thay / gỡ, thành phần mới của Sổ số), `packages/ui/src/theme.css`, `tokens.css` (chỉ chú thích, L122), `vi.ts`, `en.ts`, `e2e/reports.spec.ts`, `e2e/surfaces.spec.ts`, `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/07-bao-cao.md` | L121 (tiêu đề nhóm, dòng Tổng, số 0 của bảng cũ), L122 (`card-cover`), L127 (bảng tràn khung ở 1 100 px trên macOS) | med | — | #1700 (E2a: công tắc). Nhãn `build-mac` |
| E3b · #1703 (T-569) | Từ Tổng quan tới đúng chỗ của Báo cáo, cùng kỳ và góc nhìn: ô chỉ số mở Sổ số ở bảng có cột đó, cột được tô (Tổng số HĐ, Tỷ lệ hủy → Kết quả; Tỷ lệ chốt, Chuyển RF, HĐ nộp, Case size → Chuyển đổi); câu luật 1 / 7 mở danh sách HĐ hủy; câu luật 6 mở bảng Kết quả theo team, cột Doanh số được tô; câu luật 4 của tháng đã qua mở Bản tin của tháng đó ở dòng KPI tháng | `bao-cao.html` (`#arrive`; 8, 9) · bảng luật "Điểm nhấn" ở §8 (cột "Bấm tới") | `apps/desktop/src/routes/reports/` (`reports-view.ts`, `ReportsScreen.tsx`, phần đọc nơi tới), `routes/Overview.tsx`, `routes/overview/OverviewTiles.tsx`, `highlight-links.ts`, `vi.ts`, `en.ts`, `e2e/overview.spec.ts`, `e2e/reports.spec.ts`, `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/02-tong-quan.md`, `07-bao-cao.md` | — | med | — | #1702 (E3a: chỗ tô cột); D8a đã xong. Nhãn `build-mac` |
| E4 · #1704 (T-570) | Bản in giấy sáng của Bản tin: token `--paper-*` ở `packages/ui`; công tắc "Xem bản in" đổi các trang sang giấy sáng, không mở cửa sổ mới; CSS in A4 dọc, lề 12 mm, mỗi trang Bản tin một tờ, chân trang "Trang n / 4" (góc nhìn RM: "/ 3"), chỉ in các trang Bản tin, luôn ở bảng màu giấy; nút "In…" mở hộp in của hệ điều hành (Windows 11, macOS), app không sinh PDF, không thêm thư viện; nút tự tắt dùng `aria-disabled` (L161 `[DS-4]` cùng mẫu, Owner 05/12/2026: "Bổ sung cả bốn"); bản in luôn ghi tên KH đầy đủ. Bước dò đường: cách mở hộp in trong cửa sổ Tauri 2 (WebView2, WKWebView) | `bao-cao.html` (`#print`, `#mask`; 6, 12) · ADR-0011 phụ lục đợt e (bảng màu của giấy, "Không làm PDF ở v1") · ADR-0013 | `packages/ui/src/tokens.css`, `theme.css`, `packages/ui/scripts/` (nếu cần), `apps/desktop/src/routes/reports/`, `apps/desktop/src/index.css`, `vi.ts`, `en.ts`, `e2e/reports.spec.ts`; chỉ khi bước dò đường cần: `capabilities/default.json`, `src-tauri/src/**`, `tools/check-capabilities.mjs`; `docs/testing/nghiem-thu-v1.md` (`NT-BC`, `NT-MAC`), `docs/user-guide/07-bao-cao.md` | — | med | — (cần crate / plugin mới: G4, dừng; lệnh Rust hay quyền mới nêu trong PR) | #1701 (E2b: đủ trang). Nhãn `build-exe` + `build-mac` lúc tạo PR, dù không chạm `EXE_PATHS`. **Owner thử ở review:** phiên review dừng `CẦN OWNER` cho Owner thử In… trên exe Windows 11 và `.dmg` macOS của head |
| E5a · #1705 (T-571) | File Excel, phần 1: khuôn file mới cho mọi sheet (đầu sheet chữ navy và vạch champagne, ảnh logo thêm ở E5b; dòng tiêu đề nền navy chữ champagne; dòng team nền champagne rất nhạt; dòng Tổng kẻ đôi; số thật có `numFmt` theo tiền tệ, tỷ lệ `0.0%`, số âm đỏ; công thức kèm kết quả; đóng băng dòng tiêu đề và cột tên; khổ A4 ngang; ngôn ngữ theo app; tên file giữ luật đang có); một hàm ghi ô chữ (bỏ ký tự ngoài tập Char của XML 1.0, escape `_xHHHH_`); sheet Team – RM (23 cột, kỳ Tháng 25 với hai cột KPI ở dòng team và Tổng; RM là dòng nhóm gập; thanh dữ liệu ở Doanh số) và Theo mốc (23 cột). File còn hai sheet, thay bốn sheet cũ. `coverage.include` của `vitest.config.ts` theo mẫu `*-chart.ts`, `*-workbook.ts` (L270) | ý 23 · `bao-cao.html` (`#excel`, `#keep`, `#feasible`; 9, 11, 12, 14) · ADR-0011 phụ lục đợt e · ADR-0018 §4, §10 | `apps/desktop/src/routes/reports/` (`report-workbook.ts`, module khuôn file nếu tách, `ReportExport.tsx` chỉ số sheet và câu xong, + test), `vitest.config.ts` (chỉ `coverage.include`), `vi.ts`, `en.ts`, `e2e/reports.spec.ts`, `docs/testing/nghiem-thu-v1.md` (`NT-BC-12`, `-13`, `NT-MAC-10`), `docs/user-guide/07-bao-cao.md` | L18 (DR6-191, hàm ghi ô chữ), L155 (chú thích `buildReportWorkbook`); L270 @`9891c8b` (`coverage.include`, đổi từ `[DS-4]`, PR sổ #1710) | med | — (ExcelJS đã có; tính năng ExcelJS không làm được thì dừng `CẦN OWNER`) | #1698 (E1a); G-04 đã xong. Không nhãn build. **Owner thử ở review:** phiên review xuất file mẫu từ bản build web của head (ba cảnh), Owner mở bằng Excel thật |
| E5b · #1706 (T-572) | File Excel, phần 2: sheet Tóm tắt ở đầu file = trang 1 của Bản tin (câu tóm tắt và đoạn dẫn của E1b, bốn số kèm phép tính và mức đổi của E1a, dòng KPI tháng, bảng theo team (góc nhìn team: theo mốc) với hai cột KPI ở kỳ Tháng, nhận xét theo bảng luật Điểm nhấn), in vừa một tờ A4 dọc; ảnh logo ở đầu mọi sheet, lấy từ ảnh có sẵn trong repo, không vẽ ảnh mới. File có ba sheet | ý 23 · `bao-cao.html` (`#excel`, `#brief`; 3, 4, 9, 11, 12, 14) · ADR-0011 phụ lục đợt e (gạch "Tóm tắt", "KPI tháng trong file") | `apps/desktop/src/routes/reports/` (`report-workbook.ts`, module khuôn file, `ReportExport.tsx` chỉ số sheet và câu xong, + test), `apps/desktop/src/assets/brand/` (ảnh logo chép từ ảnh có sẵn), `vi.ts`, `en.ts`, `e2e/reports.spec.ts`, `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/07-bao-cao.md` | — | med | — (ảnh có sẵn không hợp giấy trắng thì dừng `CẦN OWNER`) | #1705 (E5a), #1699 (E1b). Không nhãn build. **Owner thử ở review:** như E5a |
| E6a · #1707 (T-573) | File Excel, phần 3: bốn sheet cuối của file Báo cáo, đủ bảy sheet: HĐ hủy (cột như danh sách HĐ hủy của Sổ số, không có Số HĐ; tên KH đầy đủ; dòng Tổng là công thức), Xu hướng (sáu kỳ của E1b, thanh dữ liệu ở Doanh số; hai cột KPI chỉ ở kỳ Tháng và góc nhìn không phải RM; kỳ Ngày, Tùy chọn không có sheet), Forecast (chỉ khi kỳ đang chạy, số theo hàm Forecast của D2a, D2b), Định nghĩa (cùng chữ với trang cuối của Bản tin, E2b); số sheet và câu xong theo kỳ | ý 23 · `bao-cao.html` (`#excel`; 5, 9, 11, 13, 14) · §6.2 D-f · ADR-0011 phụ lục đợt e · ADR-0007 và hai phụ lục | `apps/desktop/src/routes/reports/` (`report-workbook.ts`, module khuôn file, `ReportExport.tsx`, + test), `routes/forecast/forecast-view.ts` (chỉ dùng chung hàm số), `vi.ts`, `en.ts`, `e2e/reports.spec.ts`, `docs/testing/nghiem-thu-v1.md` (thêm dòng mở bảy sheet bằng Excel thật), `docs/user-guide/07-bao-cao.md` | L38 (hai cột KPI của sheet Xu hướng) | med | — | #1706 (E5b), #1701 (E2b: chữ định nghĩa dùng chung). Không nhãn build. Kiểm bằng Excel thật ở dòng nghiệm thu, không dừng ở review |
| E6b · #1708 (T-574) | File Excel của màn Forecast (D-f): nút Xuất Excel trên thanh công cụ của màn, đúng chỗ D4 để trống (bỏ gạch "Lệch mockup đã biết" của D4); file `forecast_<góc nhìn>_<ngày xuất>.xlsx`, ba sheet Forecast, Lịch hẹn (tên KH đầy đủ), Định nghĩa, theo khuôn và logo của E5a, E5b; xuất chạy nền, tiến độ ở viên "Lưu ý", nút tắt bằng `aria-disabled` khi đang xuất (L161 `[DS-4]` cùng mẫu); thử lại một lần xuất lỗi (Báo cáo lẫn Forecast) dựng lại file từ dữ liệu hiện thời, theo kỳ và góc nhìn của lần bấm đầu (L190), kết quả của lần thử lại hiện ở màn đang mở (vế ReportExport của L191 `[G-09]`; Owner 05/12/2026: "Bổ sung cả bốn") | ý 23 · `bao-cao.html` (`#excel`, `#states`; 13, 14, 16) · §6.2 D-f · `forecast.html` (thanh công cụ) · `search-rm-team.html` (`#now`) · ADR-0011 phụ lục đợt e | `apps/desktop/src/routes/forecast/` (`ForecastScreen.tsx`, file mới cho file Excel), `routes/reports/` (khuôn file, `ReportExport.tsx`, `ReportsScreen.tsx` chỉ phần thử lại), `apps/desktop/src/shell/background-jobs.ts`, `vi.ts`, `en.ts`, `e2e/forecast.spec.ts`, `e2e/reports.spec.ts`, `e2e/heads-up.spec.ts` (nếu cần), `docs/testing/nghiem-thu-v1.md`, `docs/user-guide/12-forecast.md`, `07-bao-cao.md` | L190 (thử lại ghi lại đúng số của lần bấm đầu); PR sổ #1712 (05/12/2026, sau khi tạo Issue) thêm L307 @`ee8d1f7` (ca e2e của viên "Lưu ý", review PR #1711) | med | — | #1707 (E6a); D5b, VA9b-a đã xong. Cuối đợt 6b. Nhãn `build-mac`. Kiểm ở dòng nghiệm thu |

B3 vẫn thêm các cột của B vào màn Báo cáo và file Excel đang có (§4.4), để trong khoảng giữa B và E app đã có số hủy ở Báo cáo; E thay cả hai. Cả E ước 11 Issue (bảng duyệt 14/11/2026 ước 6; tách ở đoạn dưới).

**Tách khi ra Issue đợt 6b (05/12/2026, §10.1).** E1 thành E1a, E1b; E2 thành E2a, E2b; E3 thành E3a, E3b; E5 thành E5a, E5b; E6 thành E6a, E6b; E4 giữ một Issue (Owner chọn "Duyệt 11 Issue (khuyên)"; T-563 #1697 ghi vào bảng), nên phần E nay 11 Issue code của đợt 6b. Cột "Mục sổ" tính @`e0004a02`, trừ hai mục ghi SHA riêng; PR sổ #1709 đổi nhãn tám mục `[E2]`, `[E3]`, `[E5]`, `[E6]`, PR sổ #1710 đổi L270 từ `[DS-4]` sang E5a. Danh sách HĐ hủy không có cột "Số HĐ" của mockup (Owner chọn "Bỏ cột, ghi lệch mockup (khuyên)"). Trạng thái giữa chừng: từ E2a tới E3a mặt Sổ số là phần màn cũ (Tổng hợp + bảng 17 cột), một gạch "Lệch mockup đã biết" do E2a ghi, E3a bỏ; file Excel đổi dần: E5a hai sheet, E5b ba, E6a đủ bảy. Issue có màn (E2a, E2b, E3a, E3b, E6b) gắn `build-mac` lúc tạo PR, để job `E2E (WebKit, macOS)` chạy; E4 gắn `build-exe` + `build-mac`; E1a, E1b, E5a, E5b, E6a không có màn, không nhãn build. Phiên review dừng cho Owner thử ở E4, E5a, E5b (Owner chọn "E4, E5a, E5b (khuyên)").

### 7.2 F — Icon cho Cài đặt

- Icon cho ba mục Dữ liệu, AI, Thùng rác, kèm icon cho mục Forecast trên thanh bên và icon ô tìm. Vẽ ở mockup đợt a (vỏ app, `docs/design/mockups/app-shell.html`), Owner duyệt G3 ngày 11/11/2026, chọn ô màu cho ba icon Cài đặt ("Kiểu A ô màu", §8 gạch "G3 đợt a"); C vẽ ở đợt b.

**Bảng Issue (F).** Claude soạn (T-427, #1256), Owner duyệt G1 ngày 14/11/2026 (§8.1); tên, khuôn bảng và luật chung: §8.1.

| Issue | Nội dung | Hợp đồng | File chính | Mục sổ | Rủi ro | Cổng | Bị chặn bởi / chỗ trong thứ tự |
|---|---|---|---|---|---|---|---|
| F1 | Icon ô màu (Kiểu A) cho ba mục Dữ liệu, AI, Thùng rác của Cài đặt; thêm hình Forecast và kính lúp vào bộ icon, cho mục Forecast (D4), ô tìm KH (C1) và ô lệnh (VA8). Mục "Ngôn ngữ / Language" (quả địa cầu, ô màu) thêm ở G-09 theo cùng khuôn | ý 29 · `app-shell.html` (G3 đợt a điểm 4) · ADR-0013 phụ lục 11/11/2026 §4 | `apps/desktop/src/routes/Settings.tsx`, `packages/ui/src/components/NavIcon.tsx` | — (sổ không có mục [F]) | low | — | VA4 (thanh bên, token). Cùng lượt C1 / C2 (§10), làm trước C1 |

## 8. Vòng ý tưởng UI/UX (đề xuất, trước mockup)

Owner 10/11: "anh sẽ cần sáng tạo, tìm thêm ý tưởng về UI/UX". Đề xuất cách làm:

1. **Bảng ý tưởng do Claude soạn:** mỗi ý một thẻ (chuyện hôm nay → ý tưởng → phác thảo nhỏ → công sức ước lượng), theo màn: Tổng quan, Forecast, Báo cáo (app và Excel), Khách hàng và tìm kiếm, hồ sơ KH, Lịch hẹn, Team & RM, Cài đặt; và chung cả app: ô tìm nhanh ở mọi màn (Ctrl / ⌘ + K), phím tắt, nhận diện Heritas, giao diện sáng / tối, cảm giác quen thuộc trên macOS. Tham khảo cách trình bày của các CRM và báo cáo ngân hàng / bảo hiểm (chỉ lấy ý, không chép).
   - Owner 10/11: "có soạn ý tưởng UI/UX". Bảng vòng 1 (39 ý, 5 demo, 16 ý ⭐; commit `fe4aef9` của PR #1211): Owner chưa chọn, cùng ngày yêu cầu làm lại từ đầu: "anh muốn em làm lại tất cả ý tưởng và mockup hoàn toàn mới vì em là Fable 5.2".
   - **Bảng vòng 2** thay bảng vòng 1, cùng đường dẫn: `docs/design/mockups/y-tuong-ui-ux.html` (kèm `.css`, `.js`). Không còn là các thẻ rời: một concept chung, xem bằng một cửa sổ app bấm được (9 màn; macOS và Windows 11; font hệ thống và Be Vietnam Pro; bản đầu có cả giao diện Sáng, nay chỉ Tối), rồi tới các ý đánh số (bản đầu 32 ý, 23 ý ⭐ là bộ Claude đề xuất cho v1.0; hai ý 33, 34 thêm theo ghi chú của Owner; sau các câu trả lời 11/11: 34 ý, 27 ý ⭐ (ý 08 "Bỏ nút Lọc" vào bộ ⭐ sau khi Owner chốt), ý 04, 30, 31 để sau v1.0), phiếu chọn, phòng thử chuyển động, mẫu file Excel 4 sheet. Concept: ba lớp Nền · Kính · Tiêu điểm; mỗi hệ điều hành một chất; bốn động tác chuyển động (Hiện, Mở, Trượt, Đếm). Các quyết định A–F (§3–§7) giữ nguyên; số trong bản thử theo đúng định nghĩa của B và D.
   - Mười điểm đổi hướng giao diện hoặc mở lại điều Owner đã duyệt nằm ở mục `#ask` của bảng (lấy concept làm nền cho G3; font hệ thống; giao diện Sáng; logo gọn trên thanh bên, mở lại G3 27/10; bỏ nút "Lọc", mở lại G3 03/10; token mới và phụ lục ADR-0013; luật "Điểm nhấn" (G2); màu file Excel; các màn đã duyệt G3 khác chỉ thay vỏ; 6 điểm mở của Forecast §6.2). Chưa phải G3. Owner đã chọn ý và trả lời từng điểm ngày 10 – 11/11/2026 (các mục dưới); mục `#ask` nay 14 điểm.
   - Owner 10/11, sau bản đầu của bảng vòng 2: nhận hướng concept ("Có") nhưng chưa hài lòng về độ hoàn thiện: "vẫn cần chỉn chu, mượt mà và cách trình bày đẳng cấp hơn nữa". Bảng được nâng chất ngay trong PR #1211: màn đầu là cửa sổ app trên nền desktop, không co giãn; thanh bên kính thấy nền; màn đổi tức thì (đo trong khung xem thử 60 Hz: không rớt khung khi đổi màn); chữ số lăn, nút và viên chọn trượt, thẻ nở thành trang rồi thu về; phần dưới trình bày kiểu bài giới thiệu. Mức này là mức tối thiểu cho mockup G3 và cho code sau này.
   - Owner 10/11, sau bản nâng chất: "Anh thấy là khá ổn rồi", kèm các ghi chú dưới đây (nguyên văn), đã đưa vào bảng (lúc đó 34 ý, 25 ý ⭐, mục `#ask` 13 điểm; số hiện nay ghi ở hai gạch phía trên):

     > * Trong mục "Team & nhân sự": tên team có thể customize khi tạo ví dụ chọn màu cho chữ, icon bên cạnh tên team. TL (team leader) cần được in đậm, ngang hàng, font chữ to tương tự với tên team (đây là team leader mà, phải có sự nổi bật cho người đứng đầu).
     > * Tương tự với các con số briefing ngay bên dưới như Doanh số - số HĐ - Forecast tuần cần được in đậm, có thể dùng màu champagne, nâng cỡ font size lên phù hợp
     > * Mục "Cài đặt" - AI: nhà cung cấp cần được mở rộng hơn với 1 số nền tảng ví dụ thêm Workbuddy. Model chọn, mức reasoning (cao).
     > * Mục "Báo cáo" cách trình bày đã ổn, tốt hơn nhưng cần chi tiết hơn và có thể lọc chọn báo cáo các kỳ: tuần/tháng hiện tại và các kỳ tuần/tháng/năm trước đây.
     > * Ở Mục "Forecast" khi click vào 1 ô ngày đang hiển thị doanh số FC và số lịch hiện tại chưa chuyển tới 1 trang cụ thể 2 lịch đó là gì, gặp KH nào của RM nào, và cũng có thể click vào KH đó để xem các thông tin.
     > * Còn lại các mục khác anh thấy ổn.
     > * Về spotlight background hình nền với các tông màu biến thể ví dụ ở 2 góc trái dưới và phải trên anh chưa thấy vừa ý lắm, cần đưa thêm ý tưởng để chọn cách trình bày.

     Hệ quả cho các phần, chốt ở mockup G3 và các cổng liên quan:
     - **Team (mở rộng phần C; ý 33):** team có màu và icon chọn khi tạo, sửa được; TL ngang hàng tên team, cùng cỡ chữ đậm; ba số tóm tắt (Doanh số, Số HĐ, Forecast tuần) đậm, màu champagne. Màu và icon là dữ liệu mới của team: **G2** (mô hình dữ liệu), thêm cột + migration khi ra Issue.
     - **Cài đặt → AI (ý 34):** nhiều nhà cung cấp (thêm WorkBuddy cạnh OpenCode), chọn model theo nhà cung cấp, mức suy luận Mặc định / Thấp / Vừa / Cao. Model và mức suy luận đã có ở mockup `ai.html` đã duyệt; nhà cung cấp mới là dịch vụ mới: **G4** (dịch vụ, chi phí), **G5** (chạy lại bộ đánh giá trên model đó), **G6** (nơi lưu key). Lúc ghi dòng này chưa kiểm WorkBuddy có API cho app ngoài gọi hay không; đã kiểm 11/11/2026 và Owner chốt WorkBuddy theo kiểu chép – dán, không qua G4 / G6 (xem điểm 13 bên dưới).
     - **Báo cáo (phần E; ý 21, 22):** Bản tin thành ba trang (tóm tắt; chi tiết từng RM và danh sách HĐ hủy; lịch hẹn, KH theo nhóm, định nghĩa); chọn kỳ tuần / tháng / năm, kỳ đang chạy và các kỳ trước, bằng bộ chọn kỳ dùng chung (ADR-0013 §4). Kỳ đang chạy so với cùng số ngày của kỳ trước; kỳ đã xong so với cả kỳ liền trước (cần xác nhận ở G2 của B).
     - **Forecast (phần D; ý 18, 19):** bấm một ngày (ô của lưới tháng, tên ngày của dải tuần) ra danh sách lịch của ngày đó: giờ, KH, nhóm, RM, team, case size; bấm một dòng mở hồ sơ KH, nút quay lại về Forecast.
     - **Nền của trang trình bày:** năm phương án ở thanh dưới cửa sổ (Hoàng hôn, Studio, Champagne, Lưới, Heritas); chỉ là nền của bảng và ảnh giới thiệu, không phải giao diện app. Lần đầu năm kiểu chỉ là năm chấm không nhãn trên thanh dưới nên Owner không tìm thấy; đã thêm mục "Nền" ngay dưới màn đầu, có tên và hình thử. **Owner chọn 11/11/2026:** "Anh chọn mẫu cuối: nền Heritas tree" (kiểu 5: cây của logo in chìm trên nền navy, ánh vàng nhẹ). Kiểu này là mặc định của bảng; bốn kiểu kia giữ lại để so.
     - Owner yêu cầu Claude tự rà "liệu có thể còn làm gì khác tốt hơn không" và nêu khuyến nghị: các khuyến nghị nêu trong chat cùng ngày; mục nào Owner nhận thì ghi vào đây.
   - **Các điểm `#ask` Owner đã chốt** (số theo mục `#ask` của bảng):
     - **1. Concept làm nền cho mockup G3:** nhận, 10/11/2026 ("Có …", rồi "Anh thấy là khá ổn rồi").
     - **2. Chữ giao diện:** 11/11/2026, "Font hệ thống". Chữ giao diện dùng font của từng nền tảng: SF Pro trên macOS, Segoe UI Variable trên Windows 11 (Segoe UI trên máy không có bản Variable); Playfair Display vẫn chỉ cho slogan. Đây là đổi ADR-0013 §2 (Be Vietnam Pro): phụ lục ADR-0013 soạn cùng mockup đợt đầu (vỏ app) để Owner duyệt. Khi ra Issue: bỏ file font Be Vietnam Pro nhúng trong app, kiểm dấu tiếng Việt và độ rộng cột số trên cả hai font.
     - **3. Giao diện Sáng:** 11/11/2026, "Giao diện sáng để sau v1.0, hiện tại chỉ cần Dark Mode." v1.0 chỉ có giao diện tối; công tắc Sáng đã bỏ khỏi bảng, ý 04 chuyển sang nhóm "Để sau v1.0". Bản in / PDF của Báo cáo dùng giấy sáng là đề xuất của Claude, Owner chưa nói riêng: chốt ở mockup Báo cáo. Owner chốt sau đó, 11/11/2026: "In giấy sáng" (gạch "Owner 11/11/2026, sau khi PR #1211 bỏ nháp" bên dưới).
     - **4. Logo trên thanh bên:** 11/11/2026, "Dùng logo gọn". Thanh bên dùng cụm logo ngang (cây + chữ Heritas), slogan chuyển xuống chân thanh bên; thay khối logo dọc đã duyệt G3 27/10/2026. Quyết định này chỉ nói về thanh bên; vẽ ở mockup vỏ app (đợt a) để Owner duyệt G3.
     - **5. Nút "Lọc":** 11/11/2026, "Bỏ nút Lọc". Đổi kỳ hay góc nhìn (Toàn bộ / team) là số cập nhật ngay, không còn nút "Lọc" để áp dụng; thay điều đã duyệt G3 03/10/2026. Vẽ ở các mockup có thanh chọn kỳ / góc nhìn (Tổng quan, Báo cáo, Forecast) để Owner duyệt G3.
     - **6. Token mới:** soạn ở mockup đợt a (T-416 #1212): khối B của `docs/design/mockups/ui2.css`, bảng ở `components.html#tokens`, phụ lục 11/11/2026 của ADR-0013 (font hệ thống, lớp chất liệu theo hệ điều hành, bo góc, bóng, token chuyển động, `--accent-fill`). Owner duyệt G3 ngày 11/11/2026 ("Duyệt", câu cuối của 16 điểm đợt a); chưa token nào vào app.
     - **7. "Điểm nhấn" và câu nhận xét của Bản tin:** 11/11/2026, "Làm, theo luật". App viết các câu từ số theo luật cố định, không gọi AI; mỗi câu bấm được để tới nơi liên quan. Bản thử có bốn luật (tỷ lệ hủy tăng / giảm so với kỳ trước; team dẫn đầu doanh số hoặc thứ hạng của team đang xem; buổi hẹn đã qua chưa ghi kết quả; Forecast tuần này). Claude đề xuất thêm hai (về đích so với mục tiêu tháng; lịch hẹn thiếu case size chưa tính vào Forecast). Bộ luật là nội dung mới (**G2**): từng luật, ngưỡng và câu mẫu viết ở mockup Tổng quan (đợt c) để Owner duyệt; Owner mới chốt việc làm và cách làm, chưa duyệt từng luật. Bộ luật: Owner duyệt G2 ngày 13/11/2026 (gạch "Bộ luật Điểm nhấn" và gạch "G3 đợt c" bên dưới).
     - **8. Màu file Excel:** 11/11/2026, "Dùng màu logo". File Excel dùng xanh navy và vàng champagne của logo trên nền trắng (dòng tiêu đề, dòng Tổng, đường kẻ nhấn, thanh dữ liệu), như mẫu ở mục "File Excel" của bảng. Mã màu cụ thể và bố cục từng sheet duyệt ở mockup Báo cáo + Excel (đợt e).
     - **9. Các màn đã duyệt G3 khác** (Lịch hẹn, hồ sơ KH, KYC, các hộp thoại): 11/11/2026, "Giữ bố cục". Bố cục và nội dung các mockup đã duyệt G3 giữ nguyên; các màn này chỉ nhận vỏ mới (chất liệu, chữ hệ thống, bo góc, chuyển động) qua token và bộ khung chung, không vẽ mockup riêng. Mockup vỏ app (đợt a) kèm một hình Lịch hẹn và một hộp thoại trong vỏ mới để Owner xem trước; màn nào không ổn trong vỏ mới thì nêu riêng màn đó.
     - **10. Forecast, D-a:** 11/11/2026, mỗi KH tính một lần theo số case size nhập gần nhất (nguyên văn và cách hiểu ở §6.2). **D-b:** 11/11/2026, Forecast hiện dự kiến, đã đạt và KPI của tổng các team và của từng team (§6.2). **D-c:** 11/11/2026, bỏ Chủ Nhật; buổi hẹn ngoại lệ vào Chủ Nhật nhập vào thứ Bảy tuần đó (§6.2). **D-d:** 11/11/2026, không nhân hệ số theo nhóm (§6.2). **D-e:** 11/11/2026, case size của Forecast do người dùng nhập, không AI hay thuật toán; lịch thiếu số không cộng (§6.2). **D-f:** 11/11/2026, có xuất Excel (§6.2). Cả sáu điểm D-a … D-f đã chốt; phần nào ghi "cách hiểu của Claude" thì xác nhận ở mockup Forecast, rồi golden G2.
     - **11. Nền của trang trình bày:** 11/11/2026, kiểu 5 "Heritas" (ghi ở trên).
     - **12. Team có màu và icon:** Owner làm rõ 11/11/2026: "Màu chữ tên team và icon là tùy chọn khi tạo, không phải bắt buộc. Baseline là đã ổn rồi." Team không chọn thì dùng kiểu mặc định (tên màu chữ thường, icon team chung); hai trường dữ liệu để trống được.
     - **13. Nhiều nhà cung cấp AI:** 11/11/2026, "Kiểm API trước": chưa vẽ mockup Cài đặt → AI; kiểm WorkBuddy có API cho app ngoài gọi hay không rồi mới quyết. **Kết quả tra cứu 11/11/2026 (Claude, tra web, chưa thử trên máy):** tài liệu chính thức `workbuddy.ai/docs` (mục Model Configuration, Subscription, Credits, Platform Integration) không có trang nào về developer API, API key do WorkBuddy cấp hay SDK; credit được mô tả là đơn vị tiêu dùng cho thao tác AI trong WorkBuddy. WorkBuddy là app *dùng* model: mục cấu hình model của nó nhận endpoint tương thích OpenAI của nhà cung cấp khác (tài liệu tích hợp của DeepSeek và Tencent Cloud). Đường duy nhất tìm thấy để app ngoài gọi là một proxy không chính thức trên PyPI (`workbuddy2api`) dùng lại phiên đăng nhập của người dùng, tự ghi "chỉ để học tập, nghiên cứu": không dùng được (điều khoản dịch vụ, G6, và quy tắc không phiên Claude nào đọc hay lưu token của app này). Chưa xem phần tài liệu IDE / CLI / Enterprise của WorkBuddy. Kết luận tạm: WorkBuddy không làm nhà cung cấp AI của app được; muốn dùng model như trong WorkBuddy thì nối thẳng API của hãng làm model (ví dụ DeepSeek) bằng key riêng, mỗi nhà cung cấp qua G4 / G5 / G6. **Owner chốt cùng ngày:** "Nếu không thích hợp được thì xử lý giống với ChatGPT, xuất prompt để user copy rồi paste vào workbuddy, rồi copy lại câu trả lời về app". WorkBuddy thành nhà cung cấp kiểu chép – dán như ChatGPT web (spec Phase 5 §3.1): app chép prompt, người dùng dán vào app WorkBuddy, rồi dán câu trả lời về; không có key, app không gọi dịch vụ nào; model và mức suy luận chọn trong WorkBuddy. Đánh giá của Claude, chốt khi ra Issue: không qua G4 / G6 (không dịch vụ, không key), vẫn qua G5 (câu trả lời dán về đi qua cùng bộ kiểm của ChatGPT web; chạy bộ đánh giá với model dùng trong WorkBuddy; lời nhắn "app không gửi gì ra ngoài, bạn tự dán dữ kiện KYC" áp dụng như ChatGPT web). Chọn model và mức suy luận trong app chỉ còn áp dụng cho nhà cung cấp gọi qua API (OpenCode).
   - **Danh sách ý Owner chọn (11/11/2026, "Lấy bộ ⭐"):** 27 ý có ⭐ của bảng là danh sách vẽ mockup G3: 01, 02, 03, 05, 06, 07, 08, 09, 11, 12, 14, 15, 16, 17, 18, 19, 20, 32, 21, 22, 23, 25, 27, 28, 33, 29, 34 (tên và nội dung từng ý ở mục "34 ý" của bảng). Ngoài danh sách: 10 (ô lệnh trả lời bằng số), 13 (menu và phím tắt của hệ điều hành), 24 (trình chiếu), 26 (xem nhanh bằng phím cách): để sau, không vẽ mockup ở vòng này; 04, 30, 31: sau v1.0. Claude xếp các ý vào bảy đợt mockup (mỗi đợt một Issue docs + một PR docs-only): **a** vỏ app hai nền tảng (01, 02, 03, 05, 12, 29, token mới của điểm 6 + phụ lục ADR-0013, kèm một hình Lịch hẹn và một hộp thoại trong vỏ mới) · **b** ô lệnh, tìm KH, trang RM, Team & nhân sự (09, 11, 25, 27, 33) · **c** Tổng quan (08, 14, 15, 16) · **d** Forecast (17, 18, 19, 20, 32) · **e** Báo cáo trong app và file Excel (21, 22, 23) · **f** hộp hủy HĐ + nhãn "Đã hủy" (28) · **g** hệ chuyển động (06, 07). Ý 34 (Cài đặt → AI) không nằm trong bảy đợt: khung đã có trong bảng, vẽ mockup khi Owner yêu cầu. Chưa tạo Issue code (Owner 10/11: "chưa ra issue").
   - **Mục tiêu doanh số (ý 32, vào phạm vi):** Owner 11/11/2026: "Mục tiêu doanh số là trường nhập thêm để FC có cột mốc so sánh". Bản thử: mỗi team một ô mục tiêu tháng trong hộp tạo / sửa team; đường băng của Forecast có vạch mục tiêu, phần trăm về đích, số còn thiếu; thẻ team ghi đã đạt bao nhiêu phần trăm. Dữ liệu mới: **G2**. Owner chốt cấp đặt mục tiêu 11/11/2026: "Mục tiêu doanh số là chỉ tiêu từng team và toàn bộ": mục tiêu có ở cấp team và cấp toàn bộ, không đặt tới từng RM (trang RM không có mốc riêng). Mục tiêu toàn bộ, Owner cùng ngày: "Tổng các team": bằng tổng mục tiêu các team, không có ô nhập riêng. Bản thử chỉ hiện mục tiêu toàn bộ khi mọi team đã có mục tiêu (đề xuất của Claude, chốt ở mockup Forecast). Kỳ của mục tiêu, Owner cùng ngày: "Chỉ theo tháng": chỉ nhập mục tiêu tháng, không có ô mục tiêu tuần. Bản thử ghi thêm "nhịp cần mỗi tuần" trên đường băng = (mục tiêu tháng − đã đạt) ÷ số tuần còn lại của tháng (tính theo ngày thứ Hai → thứ Bảy còn lại ÷ 6), cạnh Forecast tuần này; là đề xuất của Claude nêu trong câu hỏi, Owner duyệt ở mockup Forecast. Còn mở: kỳ chưa có mục tiêu thì Forecast hiện gì (bản thử: "chưa đặt mục tiêu"). Chốt 13/11/2026 (G3 đợt d và G2 golden D, gạch "G3 đợt d" dưới đây): tháng chưa có KPI hiện "Chưa đặt KPI" kèm nút đặt, vẫn có đã đạt, dự kiến, về đích; KPI toàn bộ chỉ hiện khi mọi team có KPI ("A · Chỉ khi đủ mọi team"); nhịp cần mỗi tuần được duyệt ("A · Có, theo công thức"); KPI lưu theo từng tháng ("A · Mỗi tháng một KPI").
   - **Owner 11/11/2026, sau khi PR #1211 bỏ nháp** (trả lời trong chat, nguyên văn trong ngoặc kép; ghi vào repo ở PR của T-416 #1212):
     - Bảng thành phần dùng chung trong đợt a: "Có, kèm bảng". Đợt a vẽ thêm một bảng thành phần (nút, ô nhập, ô chọn, thẻ, bảng số, hộp thoại, nhãn trạng thái, thông báo nổi) trên cả hai hệ điều hành; các mockup đợt b–g ghép từ bảng này.
     - Thử trên Safari / máy Mac thật: "Anh chưa có Macbook ở đây nên cứ làm trước, để bước thử đó sau". Mỗi mockup ghi "chưa kiểm trên Safari"; kiểm khi có bản build Mac (T-413).
     - Tổng quan đổi kỳ: "Kỳ đã qua thì chỉ hiện các chỉ số thực tế đã đạt về doanh số, số HĐ, tỉ lệ hủy, tỉ lệ chốt... không tính forecast vì forecast là cho tương lai". Kỳ đã qua không có phần dự kiến; vẽ ở đợt c.
     - Trạng thái trống và lỗi trong mỗi mockup: "Có, vẽ kèm". Kiểu chung của hai trạng thái nằm ở bảng thành phần; mỗi mockup vẽ trạng thái trống và lỗi của màn đó. Không vẽ trạng thái "đang tải".
     - Trang "Xu hướng" 6 kỳ gần nhất trong Bản tin của Báo cáo (ý mới 35): "Thêm vào Báo cáo". Vẽ ở đợt e.
     - Nút che tên KH khi chiếu màn hình (ý mới 36): "Làm trong v1.0". Claude đề xuất để sau v1.0; Owner chọn làm. Vẽ ở đợt a.
     - Bản in / PDF của Báo cáo: "In giấy sáng". Vẽ ở đợt e; app vẫn chỉ có giao diện tối.
   - **Hai ý thêm vào danh sách (11/11/2026):** **35** trang "Xu hướng" 6 kỳ gần nhất trong Bản tin của Báo cáo (đợt e); **36** nút che tên KH khi chiếu màn hình (đợt a). Danh sách vẽ mockup G3 nay 29 ý: 27 ý ⭐ của bảng và hai ý này (hai ý chưa có thẻ trên bảng ý tưởng). Đợt **a** nay gồm: 01, 02, 03, 05, 12, 29, 36, bảng thành phần, token mới + phụ lục ADR-0013, hai hình xem trước; đợt **e** thêm 35.
   - **Mockup đợt a (T-416 #1212, Owner duyệt G3 ngày 11/11/2026, xem gạch "G3 đợt a" dưới đây):** `docs/design/mockups/app-shell.html` (vỏ app trên macOS và Windows 11: cửa sổ bấm được, thanh bên logo gọn và slogan ở chân, icon cho mọi mục kể cả Forecast và ba mục Cài đặt, cụm góc nhìn + kỳ không có nút "Lọc", nút che tên KH, màn Lịch hẹn và hộp "Lịch hẹn mới" đã duyệt trong vỏ mới) và `components.html` (mười thành phần trên hai hệ điều hành, token mới, bảng tương phản); stylesheet chung của cả bảy đợt là `ui2.css` (+ `ui2.js`). Nút che tên (Owner duyệt ở điểm 6–8 của gạch "G3 đợt a" dưới đây): nút nằm trên thanh công cụ; tên KH hiện thành chữ cái đầu ("Nguyễn Văn Hùng" → "N. V. H."), mã KH giữ nguyên; chữ người dùng tự gõ có thể chứa tên (ghi chú, mô tả trigger) ẩn thành "•••"; trạng thái được nhớ qua lần mở app sau; file Excel, bản in và backup luôn ghi tên đầy đủ. Quy ước cho mockup các đợt sau: chỗ hiện tên KH viết `<span class="kh" data-kh="N. V. H.">…</span>`, chữ tự gõ có thể chứa tên viết `.kh-text`. Các điểm Owner quyết ở G3 nằm ở mục `#ask` của hai mockup (10 điểm của vỏ app, 6 điểm của bảng thành phần), trong đó hai lựa chọn có hình: thanh tiêu đề Windows 11 tự vẽ (ô tìm ở giữa) hay thanh gốc của Windows; icon ba mục Cài đặt dạng ô màu hay nét một màu.
   - **Owner 11/11/2026, khi xem bảng thành phần của đợt a:** "Duyệt, nhưng bo góc cong ở MacOS phải đúng theo tỉ lệ cong, style của Apple chứ anh không duyệt như mockup của MacOS như đang xem". Bộ mười thành phần được duyệt làm bộ dựng cho đợt b–g; bo góc macOS của bản đầu (cung tròn, nút nào cũng là viên, thẻ 20 px) bị bỏ. Vẽ lại ngay trong PR của đợt a theo ba quy tắc của Apple: góc cong liên tục, bo đồng tâm (cửa sổ 24 → tấm thanh bên 16 → mục thanh bên 8), hình viên chỉ cho nút cỡ lớn và viên của thanh công cụ (quy tắc thứ ba đổi ngay sau đó, xem gạch dưới). Hình và số ở `components.html#corners`; token và cách làm ở phụ lục 11/11/2026 của ADR-0013, mục 3. Số đo so lại với máy Mac thật khi có bản build (T-413).
   - **Owner 11/11/2026, khi xem bản vẽ lại:** "duyệt nhưng nút cỡ lớn 2 bên cong quá và không có đường thẳng dọc 2 bên, xem lại góc của nút cỡ lớn." Góc cong liên tục và bo đồng tâm được duyệt; nút 34 px hình viên bị bỏ. Nút và nút của thanh công cụ trên macOS thành chữ nhật bo có cạnh thẳng hai bên; hình viên chỉ còn ở viên chọn, nhãn, ô tìm và thông báo nổi. Số bo của nút: Owner chọn "A · Bo 10 px" (phương án B là 8 px), hình ở `components.html#btn-corner`.
   - **G3 đợt a: Owner trả lời từng điểm `#ask` của hai mockup trong chat, 11/11/2026** (Claude hỏi từng câu, kèm đề xuất). Vỏ app (`app-shell.html#ask`):
     1. Vỏ app hai nền tảng như cửa sổ đầu trang và mục "Một bố cục, hai hệ điều hành": "Duyệt".
     2. Thanh tiêu đề Windows 11, kiểu A tự vẽ có ô tìm ở giữa hay kiểu B thanh gốc: "Kiểu A tự vẽ". Điều kiện đi kèm khi hỏi: kiểm Snap Layouts và kéo cửa sổ trên máy thật, không đạt thì lùi về kiểu B.
     3. Thanh bên: logo gọn xếp ngang, Forecast trên Báo cáo, trạng thái lưu rồi slogan ở chân: "Duyệt".
     4. Icon ba mục Cài đặt, kiểu A ô màu hay kiểu B nét một màu: "Kiểu A ô màu".
     5. Cụm góc nhìn + kỳ (một viên mở menu, một viên kỳ có ‹ ›, bảng "Màn nào có gì trên thanh công cụ"): "Duyệt". Duyệt hình thức; nội dung menu của từng màn chốt ở mockup màn đó.
     6. Nút che tên KH trên thanh công cụ, tên hiện thành chữ cái đầu "N. V. H.", mã KH giữ nguyên: "Duyệt".
     7. Khi che tên, chữ người dùng tự gõ (ghi chú, mô tả trigger): "Ẩn thành •••".
     8. Che tên có nhớ qua lần mở app sau không: "Có nhớ".
     9. Hai hình xem trước (Lịch hẹn, hộp "Lịch hẹn mới") trong vỏ mới: "Duyệt". Các màn đã duyệt G3 khác nhận vỏ mới theo cùng cách, không vẽ lại.
     10. Phụ lục ADR-0013 (hỏi gộp với điểm 6 của bảng thành phần): "Duyệt".

     Bảng thành phần (`components.html#ask`):
     1. Bộ mười thành phần là bộ dựng cho mockup đợt b–g: duyệt, kèm lời về bo góc macOS ghi ở gạch trên.
     2. Bo góc theo hệ điều hành: duyệt sau hai lần vẽ lại phần macOS (hai gạch trên): góc cong liên tục, bo đồng tâm, nút chữ nhật bo 10 px (nút gọn 8 px), hình viên chỉ cho viên chọn, nhãn, ô tìm và thông báo nổi; Windows 11 bo 8 px và 4 px.
     3. Thẻ không viền, dùng chất liệu thay nền `--bg-2` + viền `--border`: "Duyệt".
     4. Trạng thái trống và lỗi theo một khuôn, ba cỡ: "Duyệt".
     5. Thông báo nổi ở giữa mép dưới cửa sổ, tự rời sau khoảng 4 giây, lỗi thì ở lại: "Duyệt".
     6. Bộ token mới và phụ lục ADR-0013 ngày 11/11/2026: "Duyệt". Bốn động tác chuyển động duyệt riêng ở đợt g.

     Đợt a vậy là qua G3. Chưa kiểm trên Safari / máy Mac thật; vẫn chưa ra Issue code.
   - **Mockup đợt b (T-417 #1217, Owner duyệt G3 ngày 12/11/2026, xem gạch "G3 đợt b" dưới đây):** `docs/design/mockups/search-rm-team.html`, ghép từ bảng thành phần của đợt a; thành phần mới thêm ở `ui2.css` mục 14 và `ui2.js` mục 9–15, không đổi phần đã duyệt. Một cửa sổ bấm được trên macOS và Windows 11: ô lệnh ⌘K / Ctrl K ở mọi màn, trên Windows mở từ ô của thanh tiêu đề (ý 09); viên "Lưu ý" giữa tên màn và cụm nút, hình chữ nhật bo như nút theo luật bo góc của đợt a, kèm bảng hôm nay và tiến độ của việc chạy nền (ý 11); ô tìm KH ở màn Khách hàng, thẻ khớp sáng lên và lên đầu cột, thẻ khác mờ còn 70% (ý 25); trang RM: năm số theo kỳ (Forecast tuần luôn là tuần này), danh sách KH phụ trách đúng các cột §5 và dải 8 tuần (ý 27); Team & nhân sự giữ bố cục đã duyệt, đầu team theo ý 33 (màu, icon tùy chọn; TL cùng dòng, cùng cỡ chữ; ba số đậm màu champagne), ô tìm RM, hộp Tạo / Sửa team; trạng thái trống và lỗi; nút che tên KH ở mọi chỗ mới. Số viết theo luật của T-418 (#1221): "1.38 tỷ", "16.7%". Mười hai điểm Owner quyết ở `#ask`, trong đó: KH khớp ngoài góc nhìn (đề xuất: nhóm "Ngoài góc nhìn" trong danh sách dưới ô), định nghĩa dải 8 tuần, cách bày màn Team (A giữ bố cục đã duyệt, đề xuất; B lưới thẻ như bảng ý tưởng); màu và icon của team là dữ liệu mới: G2 khi ra Issue. Chưa kiểm trên Safari.
   - **G3 đợt b: Owner trả lời từng điểm `#ask` của `search-rm-team.html`, 12/11/2026** (chat ở Home PC; Claude hỏi từng điểm, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn hoặc lời Owner gõ):
     1. Ô lệnh: mở bằng ⌘K / Ctrl K ở mọi màn; bốn nhóm Khách hàng (tối đa 8), RM (4), Đi tới (4), Lệnh (4); thứ tự tên bắt đầu bằng chữ đã gõ → một tiếng trong tên → giữa tên → mã KH; tìm mọi KH, kể cả KH đã đóng: "Duyệt".
     2. Sáu lệnh trong v1.0 (Lịch hẹn mới, Khách hàng mới, Team mới, Xuất Excel Báo cáo tháng này, Sao lưu ngay, Che / hiện tên KH): "Duyệt sáu lệnh".
     3. Viên "Lúc này" (ý 11): "Đồng ý với nội dung của Recommended. Nhưng sửa lại "Lúc này" thành "Lưu ý" và "Spotlight" hoặc "Attention" với bản tiếng Anh, em recommend anh từ phù hợp". Claude đề xuất "Heads-up": "Spotlight" là tên ô tìm kiếm của chính macOS (⌘ Space), bản Mac sẽ lẫn với nó và với ô lệnh ⌘K; "Attention" đọc như cảnh báo lỗi. Owner chọn "Heads-up". Tên trên giao diện: **"Lưu ý"**, bản tiếng Anh **"Heads-up"**.
     4. Việc chạy nền hiện ở "Lưu ý" (tên việc, thanh tiến độ, phần trăm; xong ghi "Đã xuất …" khoảng 3 giây; lỗi ở lại tới khi bấm thử lại): "Duyệt. Nhưng từ sẽ thay đổi từ câu trả lời trước."
     5. Tìm là sáng ở màn Khách hàng (thẻ khớp lên đầu cột, thẻ khác còn 70% độ đậm, giữ chỗ, chữ vẫn đạt AA): "Duyệt".
     6. KH khớp nằm ngoài góc nhìn: nhóm "Ngoài góc nhìn" trong danh sách dưới ô, bấm vẫn mở hồ sơ, kanban giữ góc nhìn. Owner chọn phương án này; hai phương án bỏ: tự về góc nhìn Toàn bộ, chỉ tìm trong góc nhìn (đổi §5).
     7. Trang RM, sắp xếp mặc định của danh sách KH phụ trách: "Lâu chưa gặp lên đầu" (KH chưa gặp lần nào xếp cuối); phương án bỏ: theo nhóm N1 → N4.
     8. Dải nhịp gặp (tuần Thứ Hai → Chủ Nhật, năm hình, tuần nhiều lịch theo thứ tự đã gặp > chưa ghi kết quả > có lịch > không diễn ra): "Duyệt 8 tuần" (phương án bỏ: 12 tuần).
     9. Màn Team & nhân sự: "Cách A. Nhưng nếu có hơn 3 team thì trình bày ra sao?" Claude trả lời: danh sách bên trái là danh sách dọc xếp theo tên, mỗi team thêm một dòng; từ khoảng 8 team thì khung danh sách cuộn bên trong, dòng đang chọn luôn trong tầm nhìn; bên phải luôn một team; mockup thêm hình 7 team. Owner: "Duyệt". Cách B (lưới thẻ của bảng ý tưởng) bỏ.
     10. Màu và icon của team (sáu màu có sẵn, tám icon, đều tùy chọn; "Đổi tên team" thành "Sửa team"): "Duyệt" (phương án bỏ: bộ màu riêng cho team, thêm token). Màu và icon là dữ liệu mới của team: G2 khi ra Issue code.
     11. Đầu team (TL cùng dòng, cùng cỡ chữ đậm với tên team; ba số Doanh số, Số HĐ của tháng đang chạy và Forecast tuần, đậm, màu champagne; màn Team không có bộ chọn kỳ): "Duyệt".
     12. Trạng thái trống và lỗi của đợt: "Duyệt".

     Đợt b vậy là qua G3. Chưa kiểm trên Safari / máy Mac thật; vẫn chưa ra Issue code. Còn lại: c Tổng quan, d Forecast, e Báo cáo + Excel, f hộp hủy HĐ, g hệ chuyển động.
   - **Mockup đợt c (T-422 #1238, Owner duyệt G3 ngày 13/11/2026, xem gạch "G3 đợt c" dưới đây):** `docs/design/mockups/tong-quan.html`, ghép từ bảng thành phần của đợt a và các thành phần của đợt b; thành phần mới thêm ở `ui2.css` mục 15 và `ui2.js` mục 16–18 (hai bảng của thanh công cụ, số chủ đạo kèm phép tính, đường lũy kế có phần dự kiến, ô chỉ số có phép tính, khối Điểm nhấn, động tác "Đếm"), không đổi phần đã duyệt. Mockup này thay phần 1a–1e của `overview.html` (duyệt 03/10/2026); màn Lịch hẹn 4 nhóm ở phần 2 của file đó giữ nguyên. Một cửa sổ bấm được trên macOS và Windows 11:
     - **Ý 08:** không có nút "Lọc", không còn dòng "Đang xem". Viên góc nhìn mở menu Toàn bộ / một team / một RM; viên kỳ có ‹ › và bảng chọn năm loại kỳ (Ngày, Tuần, Tháng, Năm, Tùy chọn), có nút Hôm nay. Chọn là số chạy tới giá trị mới; động tác "Đếm" chỉ minh họa, duyệt ở đợt g.
     - **Ý 14:** Doanh số là số lớn nhất màn, kèm "FYP phát hành − FYP hủy" và chênh lệch so với kỳ trước (giữ luật C01–C11 của `phase-4-chi-so.md` §4.2). Đường lũy kế theo ngày có ba nét: kỳ đang xem (liền), phần dự kiến tới cuối kỳ (đứt), kỳ trước (mờ, vẽ cả kỳ). Phần dự kiến = doanh số đã đạt + case size dự kiến của lịch hẹn Đã lên lịch từ hôm nay, theo D-a … D-e (§6.2); **cách tính chốt ở golden D (đợt d)**. Theo loại kỳ: Tuần tới hết Thứ Bảy, Tháng tới cuối tháng, Năm chỉ tới hết tháng đang chạy (Forecast chỉ định nghĩa cho tuần và tháng); Ngày không vẽ đường; Tùy chọn không có nét mờ và phần dự kiến.
     - **Ý 15:** sáu ô, mỗi ô ghi phép tính: Tổng số HĐ ("33 phát hành − 1 hủy"), Tỷ lệ hủy ("1 hủy ÷ 33 phát hành", tăng là đỏ), Tỷ lệ chốt ("33 HĐ ÷ 78 RF"), Chuyển RF, HĐ nộp, Case size; bấm một ô mở Báo cáo ở cùng kỳ và góc nhìn. Số theo định nghĩa của golden B. Hai ví dụ lấy từ dữ liệu mẫu của mockup: Team Hừng Đông, tuần 26/10 – 01/11/2026 (1 phát hành, 2 hủy: Tổng số HĐ -1, Doanh số -40 tr, Tỷ lệ hủy 200%); RM Hoàng Văn Tùng, tuần 09/11 – 15/11/2026 (0 phát hành, 1 hủy: -1, -50 tr, Tỷ lệ hủy "—"). Số âm viết có dấu "-" và đổi màu đỏ.
     - **Kỳ đã qua** (Owner 11/11): không nét đứt, không câu Điểm nhấn về Forecast, mục tiêu hay case size; mọi ô so với cả kỳ liền trước. Kỳ chưa bắt đầu: chỉ số kết quả ghi "—", lịch hẹn đã đặt vẫn đếm.
     - **Khối đã duyệt 03/10/2026:** giữ ô Lịch hẹn bốn nhóm, KH theo nhóm kèm chart (bấm ô để ẩn / hiện nhóm), bảng So sánh team bấm team → RM (thêm cột HĐ hủy và Tỷ lệ hủy). Đổi: ô Doanh số cũ thành số chủ đạo, ô HĐ phát hành cũ thành vế đầu của ô Tổng số HĐ; góc nhìn "Team = mọi team, mỗi team một chart" thành chọn một team. Bảng khối ↔ chỉ số cập nhật ở mục `#blocks` của mockup.
     - Viên "Lưu ý", ô lệnh, nút che tên KH như đợt a, b. Trạng thái trống (kỳ chưa có số liệu, kỳ chưa bắt đầu, team chưa có RM) và lỗi (đọc dữ liệu cả màn, lỗi trong một thẻ). Số của tháng 11/2026 khớp màn Team & nhân sự của đợt b (Doanh số 1.38 tỷ: Sao Mai 620 tr, Bình Minh 450 tr, Hừng Đông 310 tr). Số viết theo ADR-0018. Chưa kiểm trên Safari.
     - Mười một điểm Owner quyết ở G3 nằm ở mục `#ask` của mockup; bốn điểm có hình hai phương án (nét mờ, sáu hay tám ô, số câu tối đa, chỗ đặt Điểm nhấn).
   - **Bộ luật "Điểm nhấn" (điểm 7 ở trên; Claude đề xuất ở T-422 #1238, Owner duyệt G2 ngày 13/11/2026).** App viết câu từ số của kỳ và góc nhìn đang xem, theo luật cố định, không gọi AI. Thứ tự trong bảng là thứ tự ưu tiên. Luật 3 và 4 là hai luật Claude đề xuất thêm; các luật còn lại là bốn luật của bản thử (luật 1 và 7 là hai chiều của cùng một luật). "Kỳ trước" là cửa sổ so sánh của `phase-4-chi-so.md` §4.2: kỳ đang chạy so với cùng số ngày của kỳ trước, kỳ đã qua so với cả kỳ liền trước. Câu mẫu lấy từ dữ liệu mẫu của mockup (hôm nay 10/11/2026).

     | # | Luật | Hiện khi | Ngưỡng | Câu mẫu: dòng chính · dòng phụ | Bấm tới | Kỳ đã qua |
     |---|---|---|---|---|---|---|
     | 1 | **Tỷ lệ hủy tăng** (đỏ) | Tỷ lệ hủy của kỳ cao hơn kỳ trước; cả hai kỳ có HĐ phát hành; kỳ trước có dữ liệu: khoảng đem so bắt đầu từ ngày có bản ghi đầu trở về sau (Owner duyệt G2 06/12/2026, https://github.com/AlexH-AI/Project-2C/pull/1729#issuecomment-7460959893). Biến thể: kỳ có HĐ hủy mà không có HĐ phát hành (Tỷ lệ hủy "—"), không cần kỳ trước | tăng từ 1 điểm % | "Tỷ lệ hủy 3%, tăng 3 điểm %" · "1 hủy ÷ 33 phát hành · 01/10 – 10/10 là 0%". Biến thể: "1 HĐ hủy, kỳ này chưa có HĐ phát hành" · "Tỷ lệ hủy không tính được ("—") · Doanh số -50 tr" | Báo cáo, danh sách HĐ hủy, cùng kỳ và góc nhìn | có |
     | 2 | **Buổi hẹn đã qua chưa ghi kết quả** (cam) | Trong kỳ đang xem có lịch Đã lên lịch mà ngày đã qua; đúng con số "Chưa ghi kết quả" của ô Lịch hẹn | từ 1 buổi | "12 buổi hẹn đã qua chưa ghi kết quả" · "Sao Mai 5 · Hừng Đông 4 · Bình Minh 3". Dòng phụ ở góc nhìn team: ba RM có nhiều buổi nhất; ở góc nhìn RM: "Ghi kết quả để chỉ số của kỳ đủ" | Lịch hẹn, lọc "Chưa ghi kết quả", cùng kỳ và góc nhìn | có |
     | 3 | **Lịch hẹn thiếu case size** (cam; đề xuất thêm) | Kỳ đang chạy. Từ hôm nay tới hết Thứ Bảy tuần này có lịch Đã lên lịch của KH N3 / N2 / N1 chưa có case size dự kiến; đúng con số của "Lưu ý" | từ 1 lịch | "2 lịch hẹn tuần này thiếu case size" · "Chưa tính vào Forecast · điền case size dự kiến để tính" | Forecast, danh sách lịch thiếu case size | không |
     | 4 | **Về đích so với mục tiêu tháng** (champagne; xanh lá khi đã đạt hay đã vượt mục tiêu; đề xuất thêm) | Kỳ Tháng đang chạy, và kỳ Tháng đã qua dưới dạng câu kết quả (Owner 13/11/2026, đợt d). Góc nhìn Toàn bộ khi mọi team đã có mục tiêu (mục tiêu toàn bộ = tổng các team), hoặc góc nhìn một team đã có mục tiêu. Không có ở góc nhìn RM | không | "Đã đạt 46% mục tiêu tháng" · "1.38 tỷ / 3 tỷ · dự kiến về đích 2.7 tỷ, còn thiếu 300 tr". Khi dự kiến đạt mục tiêu: "Đã đạt 56.4% mục tiêu tháng" · "620 tr / 1.1 tỷ · dự kiến về đích 1.23 tỷ, vượt 130 tr". Khi đã đạt: "Đã vượt mục tiêu tháng: 1.15 tỷ / 1.1 tỷ" · "Dự kiến về đích 1.76 tỷ" (đúng bằng mục tiêu: "Đã đạt mục tiêu tháng: …"). Kỳ Tháng đã qua: "Đã đạt 109% mục tiêu tháng" · "3.27 tỷ / 3 tỷ · vượt 270 tr" (chưa tới mục tiêu: "… · thiếu …") | Forecast, đường băng tháng; kỳ Tháng đã qua: Báo cáo, Bản tin của tháng đó (dòng KPI tháng), cùng góc nhìn (Owner duyệt 13/11/2026, đợt e) | có, chỉ kỳ Tháng |
     | 5 | **Forecast tuần này** (xanh dương) | Kỳ đang chạy. Forecast tuần (hôm nay → Thứ Bảy, §6.1) lớn hơn 0 | lớn hơn 0 | "Tuần này dự kiến 555 tr" · "17 lịch có case size, từ hôm nay tới Thứ Bảy 14/11" | Forecast, Tuần này | không |
     | 6 | **Team dẫn đầu, hoặc thứ hạng của team** (champagne) | Toàn bộ: có từ 2 team và team đầu có doanh số lớn hơn 0; đồng hạng thì nêu cả hai. Một team: thứ hạng của team đó. Không có ở góc nhìn RM | không | "Sao Mai dẫn đầu doanh số: 620 tr" · "44.9% doanh số toàn bộ · Tỷ lệ chốt 51.7%". Một team: "Sao Mai đứng thứ 1 / 3 về doanh số" · "620 tr · 44.9% doanh số toàn bộ" | Báo cáo, bảng theo team, cùng kỳ | có |
     | 7 | **Tỷ lệ hủy giảm** (xanh lá) | Như luật 1 (kỳ trước có dữ liệu), theo chiều giảm | giảm từ 1 điểm % | "Tỷ lệ hủy 5.4%, giảm 3.2 điểm %" · "4 hủy ÷ 74 phát hành · cả Tháng 09/2026 là 8.6%" | như luật 1 | có |

     Luật chung:
     - **Số câu tối đa: 4**, lấy theo thứ tự ưu tiên của bảng: việc cần xử lý trước (hủy tăng, chưa ghi kết quả, thiếu case size), rồi tiến độ (mục tiêu, Forecast tuần), cuối cùng là thứ hạng và tin tốt.
     - **Không luật nào khớp:** thẻ Điểm nhấn giữ chỗ, ghi một dòng "Kỳ này không có điểm nào cần lưu ý".
     - **Kỳ đã qua:** chỉ các luật về số thực tế (1, 2, 6, 7), và luật 4 ở kỳ Tháng đã qua dưới dạng câu kết quả (đã đạt ÷ KPI của chính tháng đó, vượt hay thiếu; không có "dự kiến về đích"); luật 3, 5 nói về tương lai nên không hiện (Owner 11/11). Mục tiêu của tháng đã qua: Owner chốt ngày 13/11/2026 ở đợt d, "A · Mỗi tháng một KPI" (KPI lưu theo từng tháng: golden D mục 4). **Kỳ chưa bắt đầu:** không có câu nào. **Kỳ Tùy chọn:** không so kỳ trước, nên luật 1 và 7 không chạy, trừ biến thể "có hủy, không có phát hành".
     - Số trong câu là số đang hiện trên màn (cùng kỳ, cùng góc nhìn), viết theo ADR-0018. Câu không chứa tên KH. Đổi kỳ hay góc nhìn thì câu đổi ngay.
     - Câu là chuỗi i18n có tham số; bản tiếng Anh viết ở lượt dịch của phần G (§11).
     - **Ba điều kiện biên** (ghi chú review PR #1240; Owner duyệt ngày 13/11/2026 ở đợt d, "Duyệt"): (a) ngưỡng 1 điểm % của luật 1 và 7 so trên chênh lệch đã làm tròn một số lẻ, tức con số hiện trong câu (chênh 0.95 → "tăng 1 điểm %"; 0.94 → không nói); (b) luật 4 vẫn chạy khi Doanh số của tháng ≤ 0: phần trăm ghi 0%, dòng phụ ghi số thật (vd. "-50 tr / 1.1 tỷ"); (c) ở kỳ Tháng đang chạy, khi đã đạt đúng bằng mục tiêu, câu là "Đã đạt mục tiêu tháng: …", lớn hơn mục tiêu là "Đã vượt mục tiêu tháng: …", cả hai màu xanh lá. Kỳ Tháng đã qua luôn dùng câu "Đã đạt n% mục tiêu tháng"; đã đạt đúng bằng mục tiêu thì dòng phụ không ghi "vượt" hay "thiếu" (ghi rõ ở đợt e, Owner duyệt 13/11/2026 cùng điểm 9).
   - **G3 đợt c và G2 bộ luật "Điểm nhấn": Owner trả lời từng điểm `#ask` của `tong-quan.html`, 13/11/2026** (chat ở Home PC; Claude hỏi từng điểm, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn). G3:
     1. Bố cục màn (số chủ đạo cạnh Điểm nhấn, rồi sáu ô chỉ số, Lịch hẹn + KH theo nhóm, cuối là bảng So sánh team): "A · Cạnh số chủ đạo". Phương án bỏ: Điểm nhấn thành một dải ngang trên cùng.
     2. Nét mờ của đường lũy kế: "A · Vẽ cả kỳ trước". Phương án bỏ: chỉ vẽ tới cùng số ngày. Con số so sánh vẫn theo luật cùng số ngày đã duyệt 03/10 (C01–C11).
     3. Phần dự kiến ở từng loại kỳ (Tuần tới hết Thứ Bảy, Tháng tới cuối tháng, Ngày và Tùy chọn không có): "Năm: tới hết tháng này". Kỳ Năm vẽ nét đứt tới hết tháng đang chạy, bằng Forecast tháng. Phương án bỏ: kỳ Năm không vẽ phần dự kiến.
     4. Bộ ô chỉ số: "A · Sáu ô" (Tổng số HĐ, Tỷ lệ hủy, Tỷ lệ chốt, Chuyển RF, HĐ nộp, Case size; HĐ phát hành và HĐ hủy là hai vế của ô Tổng số HĐ). Phương án bỏ: tám ô, có ô HĐ phát hành và ô HĐ hủy riêng.
     5. Số âm: "Số âm màu đỏ" (số chủ đạo, ô Tổng số HĐ, cột Doanh số của bảng); bấm một ô chỉ số mở Báo cáo ở cùng kỳ và góc nhìn. Phương án bỏ: số âm giữ màu thường.
     6. Menu góc nhìn của Tổng quan: "Toàn bộ / team / RM". Thay cách "Team = mọi team, mỗi team một chart" đã duyệt G3 03/10/2026. Phương án bỏ: giữ thêm mục "Mọi team".
     7. Bộ chọn kỳ (năm loại kỳ như hiện có, đổi loại kỳ giữ ngày đang xem), chỗ của nút Hôm nay: "Trong bảng chọn kỳ". Phương án bỏ: trên thanh công cụ. Động tác "Đếm" chỉ minh họa, duyệt ở đợt g.
     8. Kỳ đã qua (không nét đứt, không câu về Forecast / mục tiêu / case size, so với cả kỳ liền trước, nhãn "kỳ đã qua"): "Duyệt". (Phần mục tiêu: Owner 13/11 ở đợt d thay, luật 4 chạy ở kỳ Tháng đã qua dưới dạng câu kết quả.)
     9. Các khối đã duyệt 03/10 (giữ ô Lịch hẹn, KH theo nhóm, So sánh team), cột của bảng So sánh team: "Thêm 2 cột" (HĐ hủy, Tỷ lệ hủy; chín cột số). Phương án bỏ: đủ năm cột mới của phần B. Tổng số HĐ, FYP phát hành, FYP hủy theo team xem ở Báo cáo.
     10. Hình thức thẻ Điểm nhấn (icon màu, dòng chính đậm, dòng phụ, mũi tên; bấm tới nơi liên quan): "Duyệt".
     11. Trạng thái trống và lỗi (kỳ chưa có số liệu, kỳ chưa bắt đầu, team chưa có RM, lỗi đọc dữ liệu cả màn, lỗi trong một thẻ): "Duyệt".

     G2, bộ luật "Điểm nhấn":
     1. Bộ luật (bốn luật của bản thử và hai luật Claude đề xuất thêm): "Cả sáu luật". Phương án bỏ: chỉ bốn luật của bản thử.
     2. Ngưỡng của luật Tỷ lệ hủy: "Từ 1 điểm %". Phương án bỏ: hễ có chênh là nói.
     3. Thứ tự ưu tiên (hủy tăng → chưa ghi kết quả → thiếu case size → mục tiêu tháng → Forecast tuần → team dẫn đầu → hủy giảm) và số câu: "A · Tối đa 4 câu". Phương án bỏ: hiện mọi luật khớp.
     4. Khi không luật nào khớp: "Giữ thẻ, một dòng". Phương án bỏ: ẩn cả thẻ.
     5. Bảng luật bảy dòng (điều kiện, câu mẫu, nơi tới; kỳ đã qua chỉ còn luật 1, 2, 6, 7; góc nhìn RM không có luật mục tiêu tháng và luật thứ hạng): "Duyệt G2". (Phần mục tiêu: Owner 13/11 ở đợt d thay, kỳ Tháng đã qua có thêm luật 4.)

     Đợt c vậy là qua G3, và bộ luật "Điểm nhấn" qua G2: bảng luật ở gạch trên là nội dung Issue code làm theo (câu chữ, ngưỡng, thứ tự, nơi tới). `tong-quan.html` thay phần 1a–1e của `overview.html`. Chưa kiểm trên Safari / máy Mac thật; vẫn chưa ra Issue code. Còn lại: d Forecast + golden D, e Báo cáo + Excel, f hộp hủy HĐ, g hệ chuyển động.
   - **Mockup đợt d (T-423 #1242, Owner duyệt G3 ngày 13/11/2026; golden D duyệt G2 cùng ngày, xem gạch "G3 đợt d" dưới đây):** `docs/design/mockups/forecast.html`, ghép từ bảng thành phần của đợt a và các thành phần của đợt b, c; thành phần mới thêm ở `ui2.css` mục 16 và `ui2.js` mục 19 (ba số cạnh nhau, đường băng tháng, dải tuần, lưới tháng, danh sách lịch của một ngày, ô điền case size tại chỗ, bảng nổi cạnh chỗ bấm), không đổi phần đã duyệt. Một cửa sổ bấm được trên macOS và Windows 11:
     - **Ý 17 + 32:** công tắc Tuần này / Tháng này (Forecast không có bộ chọn kỳ: luôn là kỳ hiện tại, §1 ý 4); số lớn nhất là phần dự kiến, tách N1 / N2 / N3; đường băng tháng có ba số cạnh nhau (Đã đạt, Dự kiến, KPI tháng), thanh đã đạt + tuần này theo nhóm + các tuần còn lại, vạch KPI, % về đích, còn thiếu hay vượt, nhịp cần mỗi tuần kèm phép tính.
     - **Ý 18, 19:** dải tuần Thứ Hai → Thứ Bảy (mỗi lịch một thẻ) và lưới tháng không có Chủ Nhật (ô đậm nhạt theo số tiền); ngày đã qua và ngày ngoài tháng gạch chéo; bấm một ngày ra danh sách lịch của ngày (giờ, KH, nhóm, RM, team, case size), bấm một dòng mở hồ sơ KH, nút quay lại về Forecast.
     - **Ý 20:** bảng Team → RM (Tuần này, N1, N2, N3, Tháng này, Đã đạt, KPI tháng · về đích; dòng RM không có KPI); góc nhìn RM đổi thành danh sách lịch của RM; KH có hai lịch: lịch không mang số vẽ mờ kèm ghi chú; nút gom "lịch thiếu case size", điền tại chỗ, lưu là cộng ngay.
     - **Hộp thoại:** ô "Case size dự kiến" ở hộp đặt lịch (6a) và hộp dời lịch (6e); ô "KPI tháng" ở hộp Tạo / Sửa team của đợt b; phần cũ của ba hộp giữ nguyên. Nút Xuất Excel là nút chính của thanh công cụ (D-f; sheet duyệt ở đợt e).
     - Các cảnh: Toàn bộ · Tháng, Team · Tuần, RM; hôm nay là Chủ Nhật; chưa đặt KPI; KPI toàn bộ thiếu một team; đã đạt vượt KPI; đã đạt âm; KPI của tháng đã qua (hai phương án); trạng thái trống và lỗi; che tên KH. Số khớp `tong-quan.html` và `search-rm-team.html`: tuần này 555 tr (Sao Mai 240, Bình Minh 185, Hừng Đông 130), 17 lịch có case size, 2 lịch thiếu; tới cuối tháng 1.32 tỷ; đã đạt 1.38 tỷ; về đích 2.7 tỷ trên KPI 3 tỷ. Chưa kiểm trên Safari.
     - Mười ba điểm Owner quyết ở G3 và chín điểm G2 nằm ở mục `#ask` của mockup (các điểm G2: §6.2); năm điểm có hình hai phương án (thứ tự của màn, lưới tháng, danh sách của ngày, KPI của tháng đã qua, KH có lịch ở hai tuần).
   - **G3 đợt d và G2 golden D: Owner trả lời từng điểm `#ask` của `forecast.html`, 13/11/2026** (chat ở Home PC; Claude hỏi từng điểm, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn). G3:
     1. Bố cục màn (công tắc Tuần này / Tháng này; số dự kiến cạnh đường băng, rồi dải tuần hoặc lưới tháng, cuối là bảng Team → RM; thanh công cụ chỉ có góc nhìn và nút Xuất Excel, không có bộ chọn kỳ): "A · Băng → ngày → bảng". Phương án bỏ: bảng lên trước ngày.
     2. Đường băng tháng (ba số Đã đạt · Dự kiến · KPI tháng; thanh đã đạt + tuần này theo nhóm + các tuần còn lại, vạch KPI; số lớn nhất của màn là phần dự kiến): "Duyệt". Phương án bỏ: số lớn nhất là "về đích".
     3. Dải tuần và lưới tháng: "A · Theo công tắc". Phương án bỏ: hiện cả hai trên một màn.
     4. Lưới tháng: "A · Từ tuần này"; ngày đã qua và ngày ngoài tháng là ô gạch chéo, không bấm được. Phương án bỏ: vẽ đủ cả tháng.
     5. Danh sách lịch của một ngày: "A · Bảng nổi" (cạnh ô ngày; bấm ngày khác thì bảng chuyển theo; bấm một dòng mở hồ sơ KH, nút quay lại về Forecast). Phương án bỏ: trang riêng của ngày.
     6. Thẻ của KH có hai lịch: "A · Vẽ mờ + ghi chú". Phương án bỏ: ẩn lịch không mang số.
     7. Lịch thiếu case size: "A · Nút gom + bảng nổi" (nút ở thẻ số dự kiến, chấm cam ở ô ngày, số đếm cam cạnh tên team / RM; điền trong bảng nổi, lưu là cộng ngay). Phương án bỏ: ô nhập ngay trên thẻ lịch.
     8. Bảng Team → RM (Tuần này, N1, N2, N3, Tháng này, Đã đạt, KPI tháng · về đích; dòng RM không có KPI; góc nhìn RM đổi thành danh sách lịch của RM): "Duyệt". Phương án bỏ: bỏ ba cột N1 / N2 / N3.
     9. Ô "Case size dự kiến" ở hộp đặt lịch và hộp dời lịch: "A · Dưới Ngày – Giờ". Phương án bỏ: ô cuối cùng của hộp.
     10. Nhập KPI tháng: "A · Ô trong hộp team" (ô "KPI tháng" của hộp Tạo / Sửa team, ghi rõ tháng; bấm ô KPI trong bảng Forecast cũng mở hộp đó). Phương án bỏ: thêm một hộp "KPI tháng" liệt kê mọi team.
     11. Bốn cảnh KPI (chưa đặt KPI; toàn bộ thiếu một team; đã đạt vượt KPI; đã đạt âm): "Duyệt".
     12. Hôm nay là Chủ Nhật (nhãn "Tuần sau", dải tuần là Thứ Hai → Thứ Bảy kế tiếp), hỏi chung với điểm 13: "Duyệt cả hai". Phương án bỏ: vẫn hiện tuần vừa qua.
     13. Trạng thái trống và lỗi (không có lịch nào tới cuối tháng; có lịch nhưng chưa có số; lỗi đọc dữ liệu cả màn; lỗi khi lưu một case size): "Duyệt cả hai".

     G2, chín điểm của golden D: câu trả lời ghi ở §6.2 ("A · Một KH một số"; "Duyệt cả bảy"; "A · Có, theo công thức"; "A · Không nhận 0"; "A · Chỉ khi đủ mọi team"; "A · Mỗi tháng một KPI"; "Duyệt"; "A · Mang cả thời điểm"; "Duyệt G2 cả ba").

     Đợt d vậy là qua G3, golden D và mô hình dữ liệu của phần D qua G2. Chưa kiểm trên Safari / máy Mac thật; vẫn chưa ra Issue code. Bảng luật ở `#highlights` của `tong-quan.html` là bản chép của bản gốc ở gạch "Bộ luật Điểm nhấn" phía trên; từ PR #1245 (13/11/2026) bản chép đã có luật 4 ở kỳ Tháng đã qua và ba điều kiện biên. Còn lại: e Báo cáo + Excel, f hộp hủy HĐ, g hệ chuyển động.
   - **Mockup đợt e (T-424 #1247, Owner duyệt G3 ngày 13/11/2026, xem gạch "G3 đợt e" dưới đây):** `docs/design/mockups/bao-cao.html`, ghép từ bảng thành phần của đợt a và các thành phần của đợt b, c, d; thành phần mới thêm ở `ui2.css` mục 17 (bảng màu của giấy, trang Bản tin và bản giấy sáng, thanh theo team, cột Xu hướng, cửa sổ Excel mẫu), không đổi phần đã duyệt. Mockup này thay `reports.html` (duyệt 03/10/2026). Một cửa sổ bấm được trên macOS và Windows 11; màn, trang in và các sheet vẽ từ cùng bảng số của đợt c và các lịch hẹn Forecast của đợt d:
     - **Bố cục:** công tắc Bản tin / Sổ số, mở ra là Bản tin; thanh công cụ có viên góc nhìn (Toàn bộ / team / RM), viên kỳ của đợt c (Ngày, Tuần, Tháng, Năm, Tùy chọn; kỳ đang chạy và mọi kỳ trước) và nút Xuất Excel; không có nút "Lọc".
     - **Ý 21, Bản tin:** bốn trang (góc nhìn một RM: ba). Trang 1: đầu thư, câu tóm tắt và đoạn dẫn viết từ số theo khuôn cố định (mức đổi viết bằng tiền; khuôn riêng cho Doanh số âm, kỳ chưa có HĐ, kỳ chưa bắt đầu), bốn số Doanh số / Tổng số HĐ / Tỷ lệ chốt / Tỷ lệ hủy kèm phép tính và mức đổi so với kỳ trước (luật C01–C11 của `phase-4-chi-so.md` §4.2), dòng KPI tháng (kỳ Tháng), doanh số theo team có phần hủy gạch chéo, nhận xét, bảng kết quả theo team. Trang 2: kết quả từng RM, danh sách HĐ hủy (5 HĐ gần nhất). Trang 3: lịch hẹn, từ buổi gặp tới hợp đồng, KH theo nhóm cuối kỳ. Trang 4: Xu hướng và định nghĩa chỉ số. **Nhận xét dùng lại đúng các câu của bảng luật "Điểm nhấn"** (G2 13/11/2026), tối đa bốn câu, không thêm luật.
     - **Ý 35, Xu hướng:** 6 kỳ gần nhất cùng loại, cột Doanh số và bảng sáu dòng; có ở kỳ Tuần / Tháng / Năm.
     - **Bản in giấy sáng** (Owner 11/11): công tắc "Xem bản in" đổi các trang sang giấy trắng với bảng màu `--paper-*` (navy, champagne đậm đạt 6.4 : 1 trên trắng); nút "In…" mở hộp in của hệ điều hành, lưu PDF từ hộp đó; A4 dọc; app không tự sinh PDF (ADR-0011 giữ). Lệnh in của cửa sổ app chưa kiểm trên máy thật.
     - **Ý 22, Sổ số:** bốn số của góc nhìn (thay bảng Tổng hợp một dòng), rồi năm bảng: Kết quả (HĐ phát hành, HĐ hủy, Tổng số HĐ, FYP phát hành, FYP hủy, Doanh số, Tỷ lệ hủy, Tỷ lệ chốt; kỳ Tháng thêm "KPI tháng · đạt"), Chuyển đổi (Đã gặp, Chuyển RF, HĐ nộp, Case size, HĐ phát hành, Tỷ lệ chốt), Lịch hẹn (năm cột), Khách hàng (N4 … N1, KH đang mở, Tạm hoãn, Mất cơ hội), HĐ hủy (danh sách). Xếp dòng Theo team (team mở ra RM) hoặc Theo mốc (luật M01–M04 giữ nguyên).
     - **Ý 23, file Excel:** bảy sheet: Tóm tắt (trang 1 của Bản tin, in một tờ A4 dọc), Team – RM và Theo mốc (23 cột số trong bốn nhóm cột có tên; ở kỳ Tháng sheet Team – RM có 25, thêm hai cột KPI ở cuối nhóm Kết quả; nhóm gập Team ▸ RM, dòng team và dòng Tổng là công thức, thanh dữ liệu), HĐ hủy, Xu hướng, Forecast (chỉ khi kỳ đang chạy), Định nghĩa. Số là số thật có `numFmt`; tên file giữ luật `bao-cao_<kỳ>_<góc nhìn>_<ngày xuất>.xlsx`. Nút Xuất Excel của màn Forecast (D-f) ghi file riêng `forecast_<góc nhìn>_<ngày xuất>.xlsx`: Forecast, Lịch hẹn, Định nghĩa.
     - **Từ Tổng quan:** ô chỉ số mở Sổ số ở bảng có cột đó (cột được tô); câu về Tỷ lệ hủy (luật 1, 7) mở danh sách HĐ hủy; câu team dẫn đầu (luật 6) mở bảng Kết quả theo team; câu mục tiêu của kỳ Tháng đã qua (luật 4) mở Bản tin của tháng đó, dòng KPI tháng (nơi tới này và việc Báo cáo của kỳ Tháng có KPI: Owner chọn ở điểm 9; ghi chú review PR #1243).
     - Các cảnh: Team · Tuần, RM, kỳ đã qua (Tháng 10/2026: 3.27 tỷ trên KPI 3 tỷ), kỳ Năm theo mốc, số âm (Hừng Đông, tuần 26/10 – 01/11/2026), cửa sổ hẹp nhất; trạng thái trống và lỗi; che tên KH (bản in và file Excel luôn ghi tên đầy đủ). Số viết theo ADR-0018. Chưa kiểm trên Safari.
     - Mười sáu điểm Owner quyết ở G3 nằm ở mục `#ask` của mockup; bốn điểm có hình hai phương án (bố cục màn, nhận xét lấy câu nào, KPI tháng trong Báo cáo, cách chia sheet). Các mục của sổ ghi chú mang nhãn [đợt e] gộp trong PR của đợt này.
   - **G3 đợt e: Owner trả lời từng điểm `#ask` của `bao-cao.html`, 13/11/2026** (chat ở Home PC; Claude hỏi từng điểm, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn):
     1. Bố cục màn Báo cáo: "A · Công tắc" (công tắc Bản tin / Sổ số, mở ra là Bản tin; thanh công cụ có góc nhìn, kỳ, Xuất Excel). Phương án bỏ: chỉ có Sổ số trên màn, Bản tin chỉ hiện ở "Xem bản in".
     2. Bản tin bốn trang (Tóm tắt; chi tiết từng RM và HĐ hủy; hoạt động; Xu hướng và định nghĩa; góc nhìn một RM còn ba trang): "Duyệt bốn trang". Phương án bỏ: ba trang, không có trang hoạt động.
     3. Câu tóm tắt và đoạn dẫn viết từ số theo khuôn cố định (bảng khuôn ở mục `#brief` của mockup: mức đổi viết bằng tiền; khuôn riêng cho Doanh số âm, kỳ chưa có HĐ, kỳ chưa bắt đầu; đoạn dẫn tối đa bốn câu): "Duyệt khuôn". Phương án bỏ: không có câu tóm tắt.
     4. Nhận xét của Bản tin: "A · Như Tổng quan" (đúng các câu Điểm nhấn của kỳ và góc nhìn đó, tối đa bốn, theo thứ tự ưu tiên của bảng luật; không thêm luật). Phương án bỏ: chỉ các câu về kết quả (luật 1, 4, 6, 7).
     5. Trang Xu hướng (6 kỳ gần nhất cùng loại; có ở kỳ Tuần / Tháng / Năm, không có ở kỳ Ngày và Tùy chọn): "Duyệt". Phương án bỏ: thêm cả kỳ Ngày.
     6. Bản in (công tắc "Xem bản in" giấy sáng; nút "In…" mở hộp in của hệ điều hành, lưu PDF từ hộp đó; A4 dọc; app không tự sinh PDF): "Duyệt". Phương án bỏ: v1.0 chưa có nút In. Lệnh in của cửa sổ app kiểm trên máy thật ở Issue code.
     7. Sổ số (bốn số của góc nhìn, rồi năm bảng Kết quả, Chuyển đổi, Lịch hẹn, Khách hàng, HĐ hủy; xếp dòng Theo team hoặc Theo mốc): "Duyệt năm bảng". Phương án bỏ: gộp Chuyển đổi vào Lịch hẹn.
     8. Từ Tổng quan tới Báo cáo (ô chỉ số mở Sổ số ở bảng có cột đó, cột được tô; câu về Tỷ lệ hủy mở danh sách HĐ hủy; câu team dẫn đầu mở bảng Kết quả theo team): "Duyệt". Phương án bỏ: mọi đường đều mở Bản tin.
     9. KPI tháng trong Báo cáo, và nơi tới của câu mục tiêu ở tháng đã qua: "A · Báo cáo có KPI". Báo cáo của kỳ Tháng có dòng "KPI tháng" ở Bản tin trang 1 và cột "KPI tháng · đạt" ở bảng Kết quả và trang Xu hướng (dòng team và dòng Tổng; RM không có KPI; kỳ đang chạy chỉ ghi phần đã đạt, không ghi "dự kiến về đích"). Trong file Excel: ở kỳ Tháng, bảng team của sheet Tóm tắt và sheet Team – RM có hai cột "KPI tháng (VNĐ)" và "Đạt KPI" (Doanh số ÷ KPI, là công thức) ở dòng team và dòng Tổng, dòng RM để trống; sheet Xu hướng có hai cột đó theo từng tháng; sheet Theo mốc không có. Chỗ này Claude hỏi lại sau phiên review của PR #1248, vì câu chữ của điểm 9 ("các sheet Excel có cột KPI ở dòng team") và của điểm 11 ("sheet sổ 23 cột") nói khác nhau và hình ban đầu vẽ không có cột KPI; Owner trả lời cùng ngày 13/11/2026: "1 · Có cột KPI". Phương án bỏ: sheet sổ không có KPI. Câu luật 4 của kỳ Tháng đã qua mở Bản tin của tháng đó. Cùng câu trả lời này Owner duyệt ba chỗ sửa chữ của bảng luật "Điểm nhấn" (ghi chú review PR #1243, không đổi luật), đã sửa ở bảng luật phía trên và ở bản chép của `tong-quan.html`; câu kết quả của luật 4 cũng đã vẽ vào cảnh "Tháng 10 · kỳ đã qua" của `tong-quan.html`. Phương án bỏ: Báo cáo không nói về KPI.
     10. Kỳ và góc nhìn của Báo cáo (năm loại kỳ như đang có; menu Toàn bộ / team / RM; đổi là áp dụng ngay; Xuất Excel theo kỳ và góc nhìn đang xem): "Duyệt". Phương án bỏ: chỉ kỳ Tuần / Tháng / Năm.
     11. File Excel chia sheet: "A · Bảy sheet" (Tóm tắt, Team – RM, Theo mốc, HĐ hủy, Xu hướng, Forecast, Định nghĩa; hai sheet sổ rộng có nhóm cột). Phương án bỏ: mỗi bảng của Sổ số một sheet.
     12. Bảng màu của giấy và kiểu của file Excel (nền trắng; navy `#16243A`, champagne `#E9CF9A` trên navy, champagne đậm `#7A5A12` trên trắng; đầu sheet có logo và vạch champagne; dòng tiêu đề nền navy chữ champagne; dòng Tổng kẻ đôi; số âm đỏ; không tô theo ngưỡng): "Duyệt". Phương án bỏ: dòng tiêu đề nền champagne nhạt chữ navy.
     13. Sheet Forecast và file của màn Forecast (file Báo cáo có sheet Forecast khi kỳ đang chạy; màn Forecast xuất file riêng: Forecast, Lịch hẹn, Định nghĩa): "Duyệt cả hai". Phương án bỏ: chỉ có file riêng.
     14. Luật của file (số thật có định dạng; công thức cho dòng team, dòng Tổng và các cột tính; nhóm gập Team ▸ RM; khổ in; tên file theo luật đang có; tên KH đầy đủ; ngôn ngữ theo app): "Duyệt". Phương án bỏ: mọi ô là giá trị.
     15. Giữ / đổi so với bản 03/10/2026 (bảng ở mục `#keep` của mockup): "Duyệt". `bao-cao.html` thay `reports.html`.
     16. Trạng thái trống và lỗi (kỳ chưa bắt đầu; kỳ chưa có số liệu; không có HĐ hủy; lỗi đọc dữ liệu cả màn; lỗi xuất Excel ở "Lưu ý"): "Duyệt".

     Đợt e vậy là qua G3: `bao-cao.html` là hợp đồng giao diện của màn Báo cáo và file Excel (phần E), phụ lục đợt e của ADR-0011 có hiệu lực. Chưa kiểm trên Safari / máy Mac thật; lệnh in và các tính năng ExcelJS (nhóm gập, thanh dữ liệu, công thức kèm kết quả, ảnh logo, khổ in) kiểm ở Issue code; vẫn chưa ra Issue code. Còn lại: f hộp hủy HĐ + mockup phần G, g hệ chuyển động.
   - **Mockup đợt f (T-425 #1250, Owner duyệt G3 ngày 13/11/2026, xem gạch "G3 đợt f" dưới đây):** hai file, ghép từ bảng thành phần của đợt a và các thành phần của đợt b–e; thành phần mới thêm ở `ui2.css` mục 18 (dòng HĐ, khối "Ảnh hưởng chỉ số", viên gợi ý dưới ô tiền, dòng hướng dẫn EUR, thiết lập ban đầu, thẻ chọn), không đổi phần đã duyệt, không thêm token. Mỗi file một cửa sổ bấm được trên macOS và Windows 11.
     - **`docs/design/mockups/huy-hd.html` (phần B; ý 28; §4.2, §4.4):** hồ sơ KH → khối Hợp đồng giữ cách bày đang có trong app (mỗi HĐ một dòng), thêm nút "Hủy HĐ" trên HĐ Đã phát hành và nhãn "Đã hủy {ngày}". Hộp hủy: một ô Ngày hủy có dòng đọc lại (không trước ngày phát hành, không sau hôm nay), ô khóa FYP hủy, khối báo trước theo khuôn "Ảnh hưởng chỉ số" của hộp 8d ("Doanh số tháng 11/2026 của RM … giảm 60 tr", "tháng 11/2026: +1 HĐ hủy"), không bắt gõ chữ xác nhận. Hộp Sửa của HĐ đã hủy: thêm hàng Ngày hủy và nút "Bỏ hủy"; sửa ngày hủy sang tháng khác thì mỗi tháng một câu; ba luật của golden mục 4.4 điểm 5. Thẻ KH và mọi chỗ ghi số HĐ của KH không đếm HĐ hủy. Số khớp bảng ngày của đợt c, e: RM Hoàng Văn Tùng tháng 11 MTD 220 tr (270 tr phát hành − 50 tr hủy), sau khi hủy thêm HĐ 60 tr còn 160 tr; Toàn bộ 1.38 tỷ → 1.32 tỷ, Tỷ lệ hủy 3% → 6.1%. Chín điểm Owner quyết ở mục `#ask`; bốn điểm có hình hai phương án (báo trước nói gì, tên hai nút, dòng của HĐ đã hủy, cách bỏ hủy).
     - **`docs/design/mockups/ngon-ngu-tien-te.html` (phần G; §11.5):** thiết lập ban đầu ba bước (ngôn ngữ → tiền tệ → nguồn dữ liệu; Tiếng Việt chỉ có VNĐ; file backup khác tiền tệ bị từ chối; bản của "Thiết lập lại từ đầu"); Cài đặt có mục thứ tư "Ngôn ngữ / Language", Tiền tệ chỉ xem và nút "Thiết lập lại từ đầu" kèm hộp xác nhận gõ chữ; ô nhập tiền có chữ mẫu, tên tiền tệ cuối ô, viên gợi ý bấm để điền và bảng câu lỗi; câu hướng dẫn cách nhập của ô tiền EUR; hai màn tiếng Anh (VNĐ, USD) và danh sách chỗ rộng dùng tên tháng; đổi số của đợt a (`components.html`, `app-shell.html`: chỉ đổi cách viết). Ô gõ thử trong mockup đọc đúng mọi dòng I01–I40, X01–X34, M01–M07 của golden `so-va-tien-te.md`, và các số trên màn đúng các dòng F, C, D, N (kiểm bằng script đọc thẳng file golden). Mười bốn điểm Owner quyết ở mục `#ask`; ba điểm có hình hai phương án (bố cục thiết lập ban đầu, chỗ đặt Tiền tệ và nút Thiết lập lại, vị trí và lúc hiện của câu EUR).
     - Chưa kiểm trên Safari. Mục sổ ghi chú mang nhãn [đợt f] (chữ "Lúc này" ở `app-shell.html`) sửa trong PR của đợt này.
   - **G3 đợt f: Owner trả lời từng điểm `#ask` của hai mockup, 13/11/2026** (chat ở Home PC, PR #1251; Claude hỏi từng điểm bằng hộp câu hỏi, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn, hộp câu hỏi đánh dấu phương án đề xuất bằng chữ "(Recommended)" sau nhãn). Ở cả 23 điểm Owner chọn phương án đề xuất.

     Hộp hủy HĐ (`huy-hd.html#ask`), chín điểm:
     1. Hộp hủy (một ô Ngày hủy có dòng đọc lại; ô khóa FYP hủy; khối báo trước; không bắt gõ chữ xác nhận vì bỏ hủy được; lưu xong có thông báo nổi nhắc chỗ bỏ hủy): "Duyệt". Phương án bỏ: bỏ ô FYP hủy.
     2. Ngày hủy mở sẵn: "A · Hôm nay" (sửa được). Phương án bỏ: để trống, bắt buộc gõ.
     3. Báo trước ảnh hưởng chỉ số: "A · Hai câu như 8d" (một câu cho tiền theo khuôn "{chỉ số} tháng {tháng} của RM {RM} giảm {số tiền}", một câu cho số HĐ "tháng {tháng}: +1 HĐ hủy", và một dòng nhỏ nói điều không đổi). Phương án bỏ: bảng trước → sau cho RM, team, Toàn bộ.
     4. Tên hai nút của hộp hủy: "A · Đóng + Hủy HĐ" (nút phụ "Đóng", nút chính "Hủy HĐ" màu đỏ; tiếng Anh "Close" và "Cancel policy"). Phương án bỏ: "Không hủy" và "Hủy HĐ".
     5. Dòng của HĐ đã hủy trong hồ sơ KH: "A · Nhãn đỏ, dòng lùi" (nhãn "Đã hủy {ngày}" màu đỏ, chữ của dòng nhạt đi một bậc, FYP phát hành gạch ngang; dòng chỉ còn nút Sửa; đầu khối ghi "1 HĐ · 1 đã hủy"). Phương án bỏ: nhãn xám, dòng như thường.
     6. Bỏ hủy: "A · Nút cạnh ô ngày" (nút "Bỏ hủy" cạnh ô Ngày hủy của hộp Sửa; bấm thì ô trống đi và khối báo trước hiện số tăng lại, đổi ý thì "Hoàn lại"; chỉ ghi khi bấm Lưu). Phương án bỏ: nút "Bỏ hủy…" ở chân hộp, làm ngay sau một hộp hỏi lại.
     7. Hộp Sửa của HĐ đã hủy (thêm hàng Ngày hủy sửa được; sửa ngày hủy sang tháng khác thì mỗi tháng một câu và một dòng số HĐ; ba luật của golden mục 4.4 điểm 5): "Duyệt". Phương án bỏ: ô Ngày hủy chỉ để xem.
     8. Thẻ KH và số HĐ (không đếm HĐ hủy; KH mà mọi HĐ đều đã hủy không có nhãn và không khớp ô lọc "Đã có HĐ"): "Duyệt". Phương án bỏ: nhãn xám "HĐ đã hủy" cho KH đó.
     9. Trạng thái trống và lỗi (ba lỗi của ô ngày; lỗi ghi ở lại trong hộp; KH chưa có HĐ; KH mà mọi HĐ đều đã hủy ghi "0 HĐ · 1 đã hủy"): "Duyệt".

     Phần G (`ngon-ngu-tien-te.html#ask`), mười bốn điểm:
     1. Bố cục thiết lập ban đầu: "A · Mỗi bước một màn" (ba bước, có số bước và nút Quay lại). Phương án bỏ: một trang, ba khối.
     2. Bước ngôn ngữ chọn sẵn: "A · Theo máy" (máy tiếng Việt thì Tiếng Việt, còn lại English; tiêu đề và hai thẻ viết bằng cả hai ngôn ngữ). Phương án bỏ: không chọn sẵn.
     3. Bước tiền tệ (bảy thẻ, mỗi thẻ ghi cách viết số tiền; với Tiếng Việt sáu thẻ kia mờ kèm lý do; câu "chọn một lần" dưới tiêu đề; không có hộp hỏi lại): "Duyệt". Phương án bỏ: thêm hộp hỏi lại.
     4. Bước dữ liệu chọn sẵn: "A · Dữ liệu mẫu". Phương án bỏ: chọn sẵn "Trắng".
     5. File backup khác tiền tệ (thông báo nêu hai tiền tệ; nút "Chọn file khác" và "Quay lại bước Tiền tệ") và thiết lập lại (dải nhắc dữ liệu đang dùng còn nguyên; nút "Quay về dữ liệu đang dùng"): "Duyệt". Phương án bỏ: thiết lập lại không có nút quay về.
     6. Mục "Ngôn ngữ / Language" của Cài đặt (mục thứ tư, đứng đầu danh sách, icon quả địa cầu ô màu; hai thẻ): "Duyệt: bấm là đổi" (bấm một thẻ là đổi ngay và tải lại giao diện, không có nút Lưu). Phương án bỏ: nút "Áp dụng" riêng.
     7. Chỗ của Tiền tệ chỉ xem và nút "Thiết lập lại từ đầu": "A · Trong Dữ liệu" (Tiền tệ cạnh "File dữ liệu"; nút trong vùng viền đỏ cùng "Nạp lại dữ liệu giả lập"; mục Ngôn ngữ chỉ có một dòng nhắc tiền tệ). Phương án bỏ: mục "Ngôn ngữ & tiền tệ".
     8. Hộp xác nhận thiết lập lại (gõ "THIẾT LẬP LẠI", tiếng Anh "START OVER"; bốn điều của Q13) và hộp "Không nhập được file" có thêm ca khác tiền tệ kèm nút mở thiết lập lại: "Duyệt". Phương án bỏ: hộp xác nhận không bắt gõ chữ.
     9. Ô nhập tiền (chữ mẫu theo ngôn ngữ và tiền tệ; tên tiền tệ cuối ô; dòng đọc; câu lỗi kèm gợi ý): "Duyệt: viên bấm được" (gợi ý là viên có viền champagne, ghi cả số tiền nó ứng với; bấm thì mới điền). Phương án bỏ: dòng chữ gạch chân.
     10. Câu lỗi của ô tiền (bảng ở mục `#money` của mockup; tiếng Việt và bản dịch đề xuất): "Duyệt".
     11. Câu hướng dẫn của ô tiền EUR: "A · Luôn hiện dưới ô" (câu `"," separates thousands, "." is the decimal point: 1,500.00` dưới mọi ô tiền khi tiền tệ là EUR; gõ kiểu "1.500" thì dòng đọc ghi "€1.50" và thêm gợi ý "1,500"; bước tiền tệ nói một lần khi chọn EUR). Phương án bỏ: chỉ hiện khi ô đang được gõ.
     12. Màn tiếng Anh và danh sách chỗ rộng dùng tên tháng (dòng dưới tên màn, đầu bảng "Lưu ý", dòng đọc dưới ô ngày; viên kỳ dùng dạng hẹp; ô ngày và bảng giữ dd/mm/yyyy): "Duyệt". Phương án bỏ: English chỉ viết ngày bằng số.
     13. Đổi số của đợt a: "Duyệt: chỉ cách viết" (giữ giá trị của hình minh họa). Phương án bỏ: đổi cả giá trị cho bằng số của đợt c.
     14. Trạng thái trống và lỗi (file không phải backup của app; không ghi được khi bấm Bắt đầu; chưa đổi được ngôn ngữ; Tổng quan khi dữ liệu trắng): "Duyệt".

     Đợt f vậy là qua G3: `huy-hd.html` là hợp đồng giao diện của Issue code B2, `ngon-ngu-tien-te.html` của G-03 (ô nhập tiền), G-07 (chỗ rộng dùng tên tháng), G-08 (thiết lập ban đầu, câu EUR), G-09 (Cài đặt); phụ lục đợt f của ADR-0018 và gạch "Giao diện" của phụ lục HĐ hủy ở ADR-0007 có hiệu lực. Chưa kiểm trên Safari / máy Mac thật; vẫn chưa ra Issue code. Còn lại: g hệ chuyển động.
   - **Mockup đợt g (T-426 #1253, Owner duyệt G3 ngày 14/11/2026, xem gạch "G3 đợt g" dưới đây):** `docs/design/mockups/chuyen-dong.html` (ý 06 "Bốn động tác, ba lò xo", ý 07 "Mở từ chỗ bấm"). Một cửa sổ bấm được trên macOS và Windows 11, vẽ gọn từ các màn đã duyệt đợt b–f (Tổng quan, Khách hàng, Forecast, Team & nhân sự, hồ sơ KH, trang RM, hộp hủy HĐ), có năm cảnh mẫu, nút chạy lại, chạy chậm 4× / 10× và nút xem bản "Giảm chuyển động". Thành phần mới thêm ở `ui2.css` mục 19 và `ui2.js` mục 20, không thêm token; bố cục và nội dung các màn đã duyệt giữ nguyên. Token chuyển động là bộ đã duyệt ở đợt a (điểm 6 của phụ lục 11/11/2026, ADR-0013). Bản chữ của mockup: phụ lục 14/11/2026 của ADR-0013. Nội dung:
     - **Luật chung:** chỉ đổi `transform` / `opacity` (ngoại lệ có tên: "Đếm" đổi chữ của con số); rê chuột chỉ đổi màu 120 ms; ra nhanh hơn vào; không chặn tay; mỗi thứ một động tác một lúc; số không dùng lò xo.
     - **Hiện** (đổi màn): màn cũ biến mất ngay; mỗi phần trồi 8 px trong 400 ms bằng lò xo nhanh, cách nhau 28 ms, tối đa 8 nhịp (xong trong 0.6 giây); dòng của bảng và thẻ KH không trồi riêng.
     - **Mở** (ý 07): thẻ KH → hồ sơ KH, dòng RM → trang RM, dòng KH của trang RM → hồ sơ KH; nở 400 ms bằng lò xo êm, thu về 220 ms; quay lại thì màn trước ở đúng chỗ đã cuộn và trang thu về đúng thẻ / dòng đã bấm; chỗ bấm nằm trong lớp nổi thì dùng Hiện. Làm bằng View Transitions của WebView (WebView2: Edge 111 trở lên; WKWebView: Safari 18 trở lên, macOS 26 có sẵn); không có API thì lui về Hiện.
     - **Trượt:** viên chọn của thanh bên và nút trượt của công tắc đi tới chỗ mới (400 ms, lò xo nhanh); lớp nổi đi 6–36 px ra từ nơi gọi nó, vào 220 / 400 ms, ra 120 ms; thông báo nổi dùng lò xo nảy 600 ms. Các số này là số đang có trong `ui2.css` đã duyệt ở đợt a–d.
     - **Đếm:** con số đang hiện chạy tới giá trị mới trong 400 ms, ease-out; mở một màn thì không đếm từ 0. Mỗi khung hình làm tròn về ba chữ số có nghĩa rồi viết bằng hàm dạng gọn của ADR-0018, nên đơn vị theo con số đang hiện (1.38 tỷ → 1.03 tỷ → 761 tr → 310 tr); khung đầu và khung cuối là giá trị thật. Chạy ở số lớn đứng riêng của Tổng quan, Forecast, trang RM; không chạy trong bảng, trong câu, trong Báo cáo. Đây là luật cho mục sổ ghi chú của review PR #1240 ("Đếm" hiện "1,231 tr").
     - **Ba lò xo:** êm cho Mở và các thanh; nhanh cho Hiện, Trượt, nút; nảy chỉ ở ba nơi (thông báo nổi, nhãn "Đã hủy {ngày}" lúc vừa hủy, dấu ✓).
     - **Bảng "động tác → nơi dùng"** của mọi màn đợt a–f và nơi không có chuyển động; **bản "Giảm chuyển động"** của từng động tác (app theo cài đặt của máy, không có công tắc riêng); **khả thi và hiệu năng** (đã đo trên bản mockup bằng Edge; chưa kiểm trên Safari / máy Mac thật, app thật trong Tauri, dữ liệu lớn).
     - Mười điểm Owner quyết ở mục `#ask`; bốn điểm có hình hai phương án (các phần tới lần lượt hay cùng lúc, lúc thu về, "Đếm" qua ranh giới tỷ ↔ tr, nơi dùng lò xo nảy).
     - Chưa kiểm trên Safari. Mục sổ ghi chú mang nhãn [đợt g] ("Đếm" ở `tong-quan.html`) sửa trong PR của đợt này, theo câu trả lời điểm 10.
   - **G3 đợt g: Owner trả lời từng điểm `#ask` của mockup, 14/11/2026** (chat ở Home PC, PR #1254; Claude hỏi từng điểm bằng hộp câu hỏi, mỗi điểm kèm phương án đề xuất và một phương án khác; trong ngoặc kép là nhãn Owner chọn, hộp câu hỏi đánh dấu phương án đề xuất bằng chữ "(Recommended)" sau nhãn). Ở cả 10 điểm Owner chọn phương án đề xuất.
     1. "Hiện", các phần của màn mới tới thế nào: "A · Lần lượt, 8 nhịp" (cách nhau 28 ms, tối đa 8 nhịp, xong trong 0.6 giây; màn cũ biến mất ngay; mỗi phần trồi 8 px trong 400 ms bằng lò xo nhanh; dòng của bảng và thẻ KH không trồi riêng). Phương án bỏ: cả màn trồi lên cùng lúc.
     2. "Mở từ chỗ bấm" (ba nơi: thẻ KH → hồ sơ KH, dòng RM → trang RM, dòng KH của trang RM → hồ sơ KH; nở 400 ms bằng lò xo êm; chỗ bấm nằm trong lớp nổi thì dùng Hiện; thẻ không còn ở chỗ cũ thì trang chỉ mờ đi): "Duyệt". Phương án bỏ: chỉ thẻ KH dùng Mở, dòng của bảng dùng Hiện.
     3. "Mở", lúc thu về: "A · 220 ms" (ra nhanh hơn vào). Phương án bỏ: 400 ms, bằng lúc nở.
     4. Khi WebView không có View Transitions: "A · Lui về Hiện". Phương án bỏ: app tự viết phép phóng.
     5. "Trượt" (viên chọn của thanh bên và nút trượt của công tắc đi tới chỗ mới, 400 ms, lò xo nhanh; lớp nổi đi 6–36 px ra từ nơi gọi nó và rời đi trong 120 ms; hộp thoại macOS rơi từ thanh công cụ, Windows 11 mở ở giữa; thông báo nổi dùng lò xo nảy): "Duyệt". Phương án bỏ: lớp nổi chỉ mờ / rõ, không dịch chuyển.
     6. "Đếm", số đi qua ranh giới tỷ ↔ tr: "A · Số chạy, đổi đơn vị" (số chạy 400 ms; mỗi khung hình làm tròn về ba chữ số có nghĩa rồi viết bằng hàm dạng gọn của ADR-0018, nên đơn vị theo con số đang hiện: 1.38 tỷ → 1.03 tỷ → 761 tr → 310 tr; khung đầu và khung cuối là giá trị thật). Phương án bỏ: lăn, số cũ lăn đi và số mới lăn vào.
     7. "Đếm" chạy ở đâu: "A · Số lớn đứng riêng" (số chủ đạo và sáu ô của Tổng quan, số dự kiến và ba số của Forecast, các ô số đầu trang RM; mở một màn thì không đếm từ 0; không chạy trong bảng, trong câu, trong Báo cáo, hộp thoại, thông báo nổi, số nhỏ trên nhãn và nút). Phương án bỏ: thêm các số lớn của trang Bản tin.
     8. Ba lò xo và nơi dùng lò xo nảy: "A · Nảy ở ba nơi" (êm cho Mở và các thanh; nhanh cho Hiện, Trượt, nút, icon của mục thanh bên đang chọn, mẫu màu team; nảy chỉ ở thông báo nổi, nhãn "Đã hủy {ngày}" lúc vừa hủy, dấu ✓; số không dùng lò xo). Phương án bỏ: giữ thêm icon thanh bên và mẫu màu team như đợt a, b.
     9. Bảng "động tác → nơi dùng" của mọi màn đợt a–f, kể cả nơi không có chuyển động (dòng của bảng, kết quả lọc / tìm / sắp xếp, ô nhập, cuộn, bản in, file Excel); chỗ nào mockup đợt a–f chuyển động khác bảng thì theo bảng: "Duyệt". Phương án bỏ: dòng của bảng cũng chuyển động khi sắp xếp, lọc.
     10. Sửa các mockup đã duyệt cho khớp luật mới: "A · Sửa". Đã sửa trong PR #1254, không đổi hình, bố cục, nội dung: chỗ gọi "Đếm" của `tong-quan.html` và `forecast.html` chuyển sang `ui2.run` (số đang chạy theo điểm 6); mục 19 của `ui2.css` đè ba luật chuyển động của mục 13, 4, 14 ("Hiện" tối đa 8 nhịp; icon của mục thanh bên và mẫu màu team dùng lò xo nhanh). Phương án bỏ: để nguyên các mockup đó, code làm theo `chuyen-dong.html`.

     Đợt g vậy là qua G3: `chuyen-dong.html` là hợp đồng chuyển động của Issue code "vỏ app" và của mọi Issue code có màn (B–G); phụ lục 14/11/2026 của ADR-0013 có hiệu lực. Bản "Giảm chuyển động" theo điều Owner đã chốt 10/11 (tắt hết), không hỏi lại. Chưa kiểm trên Safari / máy Mac thật, app thật trong Tauri, dữ liệu lớn; vẫn chưa ra Issue code. Cả bảy đợt mockup a–g đã qua G3; còn lại của bước 2 (§10): viết các bảng "Issue dự kiến" còn thiếu (vỏ app, D, E, F).
2. **Owner thêm và chọn ý.**
3. **Mockup G3** cho phần được chọn (gồm B, C, D, E, F); **golden G2** cho B và D.
4. **Ra Issue** khi Owner bảo, theo các mục "Issue dự kiến".

### 8.1 Bảng Issue của vỏ app

Bảng này và ba bảng D (§6.3), E (§7.1), F (§7.2) do Claude soạn ngày 14/11/2026 (T-427, #1256), sau khi bảy đợt mockup a–g qua G3. Owner duyệt G1 cùng ngày, cùng năm câu trả lời ở cuối mục này. Luật chung của bốn bảng:

- **Tên:** VA1 … VA9 (VA = vỏ app), D1 … D8, E1a … E6b (bảng 14/11/2026: E1 … E6; tách khi ra Issue đợt 6b ngày 05/12/2026, E4 giữ tên, §7.1), F1, cùng kiểu A1, B1, C1. Không lẫn với các dòng golden F01 – F41 (Forecast), D01 – D07 (số và tiền), hay các quyết định D-a … D-f. Mã C01 – C11 và M01 – M04 trong các bảng này là của `docs/design/phase-4-chi-so.md` (§4.2 cửa sổ so sánh, §4.4 mốc báo cáo), không phải các dòng cùng mã của golden `docs/golden/so-va-tien-te.md`.
- **Khuôn:** như bảng Mac (§9.3). "Hợp đồng" là mockup đã duyệt G3, golden đã duyệt G2 và phụ lục ADR mà Issue làm theo; số trong ngoặc là số điểm `#ask` ở gạch G3 của đợt đó trong §8. "Rủi ro" là nhãn `risk:*` dự kiến.
- **Mục sổ:** số dòng của `docs/state/review-notes.md` @`b798560`. T-427 đã đổi nhãn các mục trong sổ sang tên Issue dự kiến theo cột này (Owner 14/11/2026: "đưa vào các issue", §10.1); khi tạo Issue, PR sổ đổi nhãn thành `[T-… #…]` (khớp theo đường dẫn khi số dòng đổi).
- **Mỗi Issue có màn:** làm theo mockup trên cả macOS và Windows 11, kể cả trạng thái trống và lỗi; chỗ hiện tên KH dùng thành phần che tên của VA6; chuyển động theo bảng `#where` của `chuyen-dong.html` (VA7); chuỗi qua i18n, số và tiền qua hàm của `domain` (G-01 … G-04 làm trước; G-05 bỏ 14/11/2026). Chỗ mockup ghi "chưa kiểm trên Safari" kiểm cùng bản Mac (Mac-7, nghiệm thu Mac).
- **Nghiệm thu (K46):** Issue nào đổi màn hay hành vi thì sửa dòng của vùng đó trong `docs/testing/nghiem-thu-v1.md` ngay trong PR, cả bảng "Lệch mockup đã biết" và "Đối chiếu mockup → mã dòng": vỏ app `NT-CH`, Tổng quan `NT-TQ`, Forecast một vùng mới, Báo cáo `NT-BC`, Cài đặt `NT-CD` / `NT-CA` / `NT-TR`.
- **Cỡ:** ước theo trần một Issue (≈ 400 dòng code, ≈ 800 dòng tổng). "Có thể tách" đánh dấu chỗ dễ vượt trần; tách khi viết Issue.
- **Song song:** theo luật của §9.3 bước 3. Vỏ app chạm gần như mọi màn, nên VA1 … VA7 chạy lần lượt, không cùng lúc với Issue code nào khác của A–G. Mọi Issue sửa `apps/desktop/src/i18n/vi.ts` (gần như mọi Issue có màn) không chạy cùng Mac-5; cột cuối ghi thêm các Issue Mac khác không được chạy cùng.
- **Hướng dẫn sử dụng:** Issue nào đổi màn sửa chữ của chương tương ứng trong `docs/user-guide/` ngay trong PR; ảnh chụp lại một lần ở HD1 (câu 5 dưới).

| Issue | Nội dung | Hợp đồng | File chính | Mục sổ | Rủi ro | Cổng | Bị chặn bởi / chỗ trong thứ tự |
|---|---|---|---|---|---|---|---|
| VA1 · #1383 (T-467) | Token và chữ hệ thống: token của khối B `ui2.css` vào app (chất liệu ba lớp, bóng ba mức, `--accent-fill`, bộ `--r-*` thay `--corner-*`, token chuyển động và ba lò xo `linear()`); `--font-ui` thay `--font`, gỡ file font Be Vietnam Pro (Playfair Display vẫn cho slogan); dấu nền tảng (macOS / Windows) ở gốc trang để chọn bo góc và chất liệu; "Giảm độ trong suốt"; `pnpm lint:tokens` nhận token mới. Ba tên cũ `rounded-sm / md / lg` giữ làm bí danh tạm của bộ `--r-*` tới VA3a (17/11/2026). Kiểm dấu tiếng Việt và độ rộng cột số trên Segoe UI Variable (SF Pro khi có bản Mac) | ý 01, 02, 03 · `components.html` (`#tokens`, `#corners`, `#contrast`) · ADR-0013 phụ lục 11/11/2026 §1–§3, §6, §7 | `packages/ui/src/tokens.css`, `theme.css`, `fonts.css`, `fonts/`, `packages/ui/scripts/token-guard.ts`, `apps/desktop/src/index.css`, chỗ dùng `--corner-*` | L33 (DR6-207); L35 (nửa token-guard của CLR6-G4, thêm 14/11/2026, §12.2) | med | — (không thêm dependency) | G-04 (G-05 bỏ 14/11/2026; §10: vỏ app sau G-01 … G-04). Đầu đợt 4, sau #1382 (T-466); trước mọi VA khác. Nhãn `build-mac` |
| VA2 · #1384 (T-468) | Bảng thành phần, phần 1: nút (bo theo hệ điều hành, nút gọn, nút chính `--accent-fill`, nhấn thu 4%), ô nhập, ô chọn, viên chọn và công tắc (`Segmented`), nhãn trạng thái; rê chuột chỉ đổi màu. Ô chọn: vỏ mới cho ô khi đóng; danh sách mở vẫn là của hệ điều hành (trên macOS là menu gốc), khác "menu kính" tự vẽ của `components.html` mục 03 (Owner 17/11/2026: "Giữ ô chọn gốc (Recommended)", §10.1), ghi vào "Lệch mockup đã biết"; menu góc nhìn và bộ chọn kỳ của thanh công cụ (VA4b) vẫn tự vẽ như mockup | ý 01, 02 · `components.html` (mười thành phần, `#btn-corner`; G3 bảng thành phần điểm 1, 2) | `packages/ui/src/components/` (`Button`, `TextField`, `SelectField`, `Segmented`, `Choices`, `StageBadge`, `PolicyBadge`), `apps/desktop/src/routes/classes.ts` | L20 (DR6-187); L194; L32 (DR6-206, phần `packages/ui`, `classes.ts`, `shell/CloseGuard.tsx`; phần test của hộp thoại 9a, KYC, lịch hẹn, Thùng rác đổi nhãn sang DS-3 ở PR sổ #1395) | med | — | #1383 (VA1). Nhãn `build-mac` |
| VA3a · #1385 (T-469) | Bảng thành phần, phần 2a: thẻ không viền (chất liệu thay `--bg-2` + viền), bảng số (`DataTable` nhận dòng đang chọn; Lịch hẹn dùng cho dòng đang mở ở khung Chi tiết), hộp thoại lớp tiêu điểm (ba phần cố định; thân hộp ngắt chuỗi dài), khối báo và tooltip của biểu đồ ngắt chuỗi liền dài; chuyển mọi chỗ còn `rounded-sm / md / lg` sang tên mới và gỡ ba bí danh của VA1. Các màn đang có nhận vỏ mới, không đổi bố cục (Owner 11/11: "Giữ bố cục") | ý 01 · `components.html` mục 04, 05, 06 · chung cho VA3a, VA3b, VA3c: G3 bảng thành phần điểm 3, 4, 5; `app-shell.html` (hai hình xem trước, điểm 9) | `packages/ui/src/components/` (`DataTable`, `Dialog`, `Chart`, `chart-theme`), `packages/ui/src/theme.css`, `apps/desktop/src/routes/classes.ts`, chỗ dùng ở `apps/desktop/src/routes/`, `apps/desktop/src/shell/` | L16 (DR6-183), L21 (DR6-188), L125 | med | — | #1384 (VA2). Nhãn `build-mac` |
| VA3b · #1386 (T-470) | Thông báo nổi (mới, dùng chung mọi màn): một dòng, tối đa một nút, giữa mép dưới cửa sổ, tự rời sau khoảng 4 giây, lỗi ở lại. Nút **Hoàn tác** cho năm việc xóa vào Thùng rác (lịch hẹn, KH, HĐ, team, nhân sự): bấm trong khoảng 4 giây là khôi phục ngay, không hỏi, qua đúng lệnh khôi phục của Thùng rác; lệnh từ chối (dữ liệu vừa đổi) thì báo lỗi, bản ghi vẫn ở Thùng rác; khôi phục từ màn Thùng rác vẫn hỏi trước như TR-8 (Owner 17/11/2026: "Một bấm, TR-8 chỉ ở Thùng rác (Recommended)", §10.1; TR-8 của `docs/design/phase-6-hoan-thien.md`). "Đã tạo lịch hẹn · …" khi tạo lịch hẹn; mỗi dòng báo sau thao tác đang có chọn thông báo nổi hay giữ khối báo (thân PR kê). Lỗi lưu file giữ khối báo đầu màn (`SaveWarning`), nhận vỏ mới, khác dòng mẫu thông báo nổi đỏ "Chưa lưu được vào file · Thử lại" của mockup mục 08 (Owner 17/11/2026: "Giữ khối báo (Recommended)", §10.1), ghi vào "Lệch mockup đã biết"; dòng trạng thái ở chân thanh bên vẫn chuyển đỏ | ý 01 · `components.html` mục 08 · ADR-0013 phụ lục 14/11/2026 điểm 4 | `packages/ui/src/components/Toast.tsx` (mới), `apps/desktop/src/shell/` (vùng thông báo, `AppShell`, `SaveWarning`), hộp xóa và màn của `routes/appointments/`, `routes/customers/`, `routes/team/`, `routes/SettingsTrash.tsx`, `vi.ts`, `en.ts`, `docs/user-guide/` | — | med | — | #1385 (VA3a). Nhãn `build-mac` |
| VA3c · #1387 (T-471) | Trạng thái trống và lỗi theo một khuôn, ba cỡ (cả màn, trong thẻ, trong bảng): hình tròn có icon, một dòng nói ở đây chưa có gì hay cái gì hỏng, một dòng nói làm gì tiếp, rồi nút nếu có; "chưa có dữ liệu" và "lọc không ra" là hai câu khác nhau; lỗi ba tầng dùng chung khuôn (trang lỗi khởi động, lỗi một màn ở `ErrorBoundary`, lỗi một thẻ có nút Thử lại). Câu chữ đang có giữ nguyên | ý 01 · `components.html` mục 09, 10 | `packages/ui/src/components/` (thành phần trạng thái mới, `DataTable`), `apps/desktop/src/shell/ErrorBoundary.tsx`, `StartupError.tsx`, chỗ trống / lỗi ở `apps/desktop/src/routes/`, `vi.ts`, `en.ts` | — | med | — | #1386 (VA3b). Nhãn `build-mac` |
| VA4a · #1388 (T-472) | Thanh bên và khung thanh công cụ: logo gọn xếp ngang (viền `--brand-outline` hiện được trên WebKit), slogan xuống chân thanh bên dưới dòng trạng thái lưu; icon nét mọi mục, mục đang chọn (macOS nền bo đồng tâm, Windows vạch `--accent`); khung thanh công cụ thay thanh trên: tên màn và dòng dưới (Lịch hẹn, Khách hàng, Team & nhân sự), cụm nút (nút chính của màn chuyển lên đây), chỗ của viên "Lưu ý" (VA9), mép cuộn. Ô góc nhìn chưa đổi dạng (VA4b) | ý 05 · `app-shell.html` (`#sidebar`, `#toolbar`; điểm 3, 5 chung với VA4b) · ADR-0013 phụ lục 11/11/2026 §4 | `apps/desktop/src/shell/` (`Sidebar`, `Brand`, `AppShell`, thanh công cụ mới, `SaveWarning` chỉ chỗ đặt), `packages/ui/src/components/NavIcon.tsx`, `packages/ui/src/theme.css`, `tokens.css` (`--sidebar-w`), các màn có nút chính chuyển lên thanh công cụ, `vi.ts`, `en.ts` | L179 | med | — | #1387 (VA3c). Nhãn `build-mac`. Mac-5a, Mac-5b (cùng `vi.ts`, xử lý phím của vỏ app) đã xong ở đợt 3 |
| VA4b · #1389 (T-473) | Cụm góc nhìn + kỳ trên thanh công cụ: một viên góc nhìn mở menu kính tự vẽ (Toàn bộ; từng team kèm số RM, mở ra "Cả team" và các RM); một viên kỳ có ‹ ›, bấm tên kỳ mở bộ chọn kỳ dạng lớp nổi, có nút Hôm nay (Tổng quan, Báo cáo); đổi là áp dụng ngay; bỏ nút "Lọc", dòng "Đã đổi kỳ / góc nhìn" và trạng thái chờ Lọc ở Tổng quan và Báo cáo; dòng dưới tên màn của hai màn đó; Xuất Excel xuất đúng kỳ và góc nhìn đang xem; Lịch hẹn giữ bộ chọn kỳ trong màn. Menu góc nhìn của từng màn giữ luật như đang có (Tổng quan đổi ở D8) | ý 08, 12 · `app-shell.html` (`#toolbar`; điểm 3, 5 chung với VA4a) · ADR-0013 phụ lục 11/11/2026 §5 | `apps/desktop/src/shell/` (`ScopePicker`, `RmPicker`, `scope.ts`, `AppShell`, menu góc nhìn mới), `routes/FilterBar.tsx`, `applied-filter.ts`, `packages/ui/src/components/PeriodPicker.tsx`, menu dùng chung mới, `routes/Overview.tsx`, `routes/reports/ReportsScreen.tsx`, `ReportExport.tsx`, `vi.ts`, `en.ts`, `e2e/**` | — | med | — | #1388 (VA4a). Nhãn `build-mac` |
| VA5 · #1390 (T-474) | Cửa sổ hai nền tảng: macOS thanh tiêu đề trong suốt, ba nút cửa sổ trong tấm thanh bên, chất liệu kính; Windows 11 thanh tiêu đề tự vẽ (Owner chọn "Kiểu A tự vẽ"): vùng kéo, nút thu / phóng / đóng, Mica; Windows 10 nền đặc. Kiểm Snap Layouts và kéo cửa sổ trên máy thật; không đạt thì lùi về thanh tiêu đề gốc (kiểu B, điều kiện đi kèm điểm 2 của G3 đợt a). PR #1414 làm kiểu B (Snap Layouts trên nút phóng to tự vẽ cần app tự trả hit-test Win32, hay một plugin mới), Owner thử đạt: Windows dùng thanh tiêu đề gốc, không có ô tìm trên thanh tiêu đề; ô lệnh mở từ nút kính lúp của thanh công cụ trên cả hai hệ điều hành (VA8; Owner 21/11/2026, "Nút kính lúp như macOS (Recommended)", §10.1). Trình cài và trình gỡ NSIS có tiếng Việt và English, nhà phát hành "Heritas" (Owner 17/11/2026: "Làm, publisher Heritas (Recommended)", §10.1); hướng dẫn chương 1 bỏ câu "chỉ có tiếng Anh". Cửa sổ trong suốt trên macOS dùng cờ `macos-private-api` của crate `tauri` đang dùng (cờ, không phải dependency mới) | ý 02 · `app-shell.html` (1, 2) · ADR-0013 phụ lục 11/11/2026 §3, "Hệ quả khi ra Issue" | `apps/desktop/src-tauri/tauri.conf.json`, `tauri.macos.conf.json`, `tauri.windows.conf.json` (Issue nào chạy trước trong VA5, Mac-2 tạo file), `capabilities/default.json` (quyền nút cửa sổ và kéo), `Cargo.toml` (cờ `macos-private-api`), `shell/AppShell.tsx`, thanh tiêu đề mới, `docs/user-guide/01-bat-dau.md` | L170 | high | — (không thêm dependency; `Cargo.lock` thêm gói mới thì dừng hỏi Owner, G4; quyền mới của capability nêu rõ trong PR) | #1389 (VA4b). Nhãn `build-exe` + `build-mac`. Mac-2, Mac-3 (cùng file cấu hình Tauri) đã xong ở đợt 3. **Owner thử ở review:** phiên review dừng `CẦN OWNER` cho Owner thử exe và `.dmg` của head, cả bản cài tiếng Việt, như Mac-2 / Mac-3 / Mac-4 (dòng đợt 4 của §10.1) |
| VA6a · #1391 (T-475) | Che tên KH, phần 1: một thành phần hiện tên KH dùng chung; nút con mắt trên thanh công cụ (bật thì nút vàng kèm chữ "Đang che tên", có thông báo nổi xác nhận); nhớ qua lần mở app sau (bộ nhớ WebView, như khóa `p2c.language`; không vào DB hay backup, nên không qua G2); tên KH thành chữ cái đầu ("N. V. H."), mã KH giữ nguyên; chữ tự gõ có thể chứa tên (ghi chú, mô tả trigger, dữ kiện KYC dạng chữ) thành "•••"; chữ AI (phân tích KYC Intelligence, trích xuất) tính như chữ tự gõ, cũng thành "•••" (Owner 17/11/2026: "Ẩn thành ••• (Recommended)", §10.1); tìm vẫn theo tên thật; file Excel, bản in, backup luôn ghi tên đầy đủ. Áp vào Khách hàng và hồ sơ KH (kể cả hộp thoại KH, HĐ, KYC); Issue sau (B2, C1, C2, D, E) dùng thành phần này cho chỗ mới | ý 36 · `app-shell.html` (`#privacy`; 6, 7, 8) · `search-rm-team.html` (chỗ che của đợt b) | hàm che tên, trạng thái nhớ, nút và thành phần hiện tên KH / chữ tự gõ ở `apps/desktop/src/shell/` hay `packages/ui`, `apps/desktop/src/routes/customers/`, `vi.ts`, `en.ts` | — | med | — | #1390 (VA5). Dùng thanh công cụ của VA4a và thông báo nổi của VA3b. Nhãn `build-mac` |
| VA6b · #1392 (T-476) | Che tên KH, phần 2: áp cơ chế của VA6a vào mọi chỗ còn lại hiện tên KH hay chữ tự gõ: Lịch hẹn (danh sách, lịch tháng / năm, khung Chi tiết, các hộp lịch hẹn và ô tìm KH trong hộp), Tổng quan, Báo cáo (file Excel vẫn ghi tên đầy đủ), Thùng rác và hộp khôi phục, câu có tên KH ở chỗ chung (thông báo nổi, dòng "ngoài góc nhìn", khối báo, câu xác nhận của hộp thoại). Lượt quét toàn app: bật che thì không màn nào còn tên đầy đủ của KH | ý 36 · `app-shell.html` (6, 7, 8) · `search-rm-team.html` (chỗ che của đợt b) | `apps/desktop/src/routes/appointments/`, `routes/overview/`, `routes/Overview.tsx`, `routes/reports/` (trừ cách ghi tên vào file Excel), `routes/SettingsTrash.tsx`, `RestoreDialog.tsx`, `trash-view.ts`, `apps/desktop/src/shell/` (chỗ chung có tên KH), `vi.ts`, `en.ts` | — | med | — | #1391 (VA6a). Nhãn `build-mac` |
| VA7a · #1393 (T-477) | Hệ chuyển động theo phụ lục 14/11/2026, phần 1: Hiện khi đổi màn (tối đa 8 nhịp); Trượt của viên nền mục đang chọn ở thanh bên, nút trượt của `Segmented`, lớp nổi (menu góc nhìn, bộ chọn kỳ), hộp thoại, thông báo nổi; phản hồi của thẻ bấm được (nhấn thu 1,5%); ba lò xo ở chỗ đang có; rê chuột chỉ đổi màu 120 ms; "Giảm chuyển động" theo máy; nơi không có chuyển động theo bảng `#where` | ý 06 · `chuyen-dong.html` (bảng `#where`) · ADR-0013 phụ lục 14/11/2026 | `packages/ui/src/` (CSS và hàm chuyển động dùng chung, `theme.css`, `tokens.css`, `Segmented`, `Choices`, `Dialog`, `Button`, `PeriodPicker`, `Toast`), `apps/desktop/src/shell/`, `routes/classes.ts`, `apps/desktop/src/index.css`, `playwright.config.ts`, `e2e/**` | — (code làm theo luật của L95, rê chuột không dịch chuyển; mục đó gộp ở VA7b) | med | — | #1392 (VA6b). Dựng trên thành phần và thanh công cụ của VA2 … VA4b. Nhãn `build-mac` |
| VA7b · #1394 (T-478) | Hệ chuyển động, phần 2: Mở (thẻ KH → hồ sơ KH) bằng View Transitions trong `flushSync`, không có API thì lui về Hiện; Đếm ở số lớn đứng riêng của Tổng quan, mỗi khung viết bằng hàm dạng gọn của `domain`, khung ở giữa làm tròn về phía giá trị cũ, không bao giờ vượt đích; "Giảm chuyển động": đổi thẳng. Dòng RM → trang RM và các ô số đầu trang RM do C2 dùng, số của Forecast do D4 dùng. Sửa mockup cho khớp luật, không đổi bố cục, như điểm 10 của G3 đợt g (Owner 17/11/2026: "Sửa cả mockup (Recommended)", §10.1): `ui2.js`, `ui2.css`, `chuyen-dong.html`, `search-rm-team.html`; thêm một câu vào điểm 5 của phụ lục 14/11/2026 ADR-0013 | ý 06, 07 · `chuyen-dong.html` (10 điểm) · ADR-0013 phụ lục 14/11/2026 điểm 3, 5 | `packages/domain/src/number.ts`, `packages/ui/src/` (Đếm, Mở, CSS của View Transitions), `apps/desktop/src/shell/` (`AppShell`, `useRoute.ts`, `routes.ts`), `routes/customers/`, `routes/Overview.tsx`, `routes/overview/`, bốn file mockup trên, `docs/decisions/0013-huong-ui-dark-mode.md` | L94 ("Đếm" không vượt đích), L95 (rê chuột không dịch chuyển), L96 (chú thích lệch số ở `ui2.js`, `chuyen-dong.html`) | med | — | #1393 (VA7a); G-02a (hàm dạng gọn) đã xong. Cuối đợt 4. Đo khung hình trên dữ liệu lớn ở nghiệm thu (phụ lục 14/11/2026, gạch "Chưa kiểm") |
| VA8 | Ô lệnh ⌘K / Ctrl K: mở ở mọi màn; mở từ nút kính lúp của thanh công cụ trên cả Windows và macOS (Windows dùng thanh tiêu đề gốc, kiểu B của VA5; Owner 21/11/2026, "Nút kính lúp như macOS (Recommended)", §10.1); bốn nhóm Khách hàng (8), RM (4), Đi tới (4), Lệnh (4); thứ tự tên bắt đầu bằng chữ đã gõ → một tiếng trong tên → giữa tên → mã KH; tìm mọi KH, kể cả KH đã đóng; nhóm "Ngoài góc nhìn"; sáu lệnh | ý 09 · `search-rm-team.html` (`#palette`; 1, 2, 6) | ô lệnh mới ở `apps/desktop/src/shell/`, `AppShell.tsx`, thanh công cụ của VA4a, `vi.ts` | — | med | — | C1, C2 (dùng chung hàm tìm KH, RM), VA5 (cửa sổ, kiểu B). Không chạy cùng Mac-5 (phím tắt, `vi.ts`). Chỗ trong thứ tự: §8.1 câu 1 |
| VA9 · #1454 (T-499) | Viên "Lưu ý" (Heads-up): giữa tên màn và cụm nút ở mọi màn; lịch hẹn kế tiếp và thời gian còn lại theo góc nhìn; bấm ra bảng hôm nay (lịch, việc cần làm, việc chạy nền); việc chạy nền (xuất Excel, sao lưu, phân tích AI) có tên việc, thanh tiến độ, phần trăm, xong ghi "Đã xuất …" khoảng 3 giây, lỗi ở lại tới khi bấm thử lại. Dòng lịch thiếu case size thêm ở D6. Đã tách 24/11/2026 (Owner: "Tách B (khuyên)", §10.1): phần A (viên, bảng hôm nay) làm ở PR #1493, đóng #1454; việc chạy nền thành VA9b, nay VA9b-a, VA9b-b (hai dòng dưới) | ý 11 · `search-rm-team.html` (`#now`; 3, 4) | viên mới ở `apps/desktop/src/shell/`, chỗ gọi xuất Excel / sao lưu / phân tích AI (`routes/reports/ReportExport.tsx`, `routes/SettingsBackup.tsx`, `routes/customers/KycIntelligence.tsx`), `vi.ts` | — | med | — | VA8 (cùng `AppShell`; cùng §8.1 câu 1). Đã tách: việc chạy nền ở VA9b-a, VA9b-b |
| VA9b-a · #1498 (T-504) | Việc chạy nền trên viên "Lưu ý" (phần B của VA9, tách 24/11/2026): xuất Excel (Báo cáo), sao lưu (Cài đặt → Dữ liệu), phân tích AI (hồ sơ KH) báo vào một hàng việc chạy nền; viên có icon, tên việc, thanh tiến độ, phần trăm; xong ghi "Đã xuất …" (hay câu xong của việc đó) khoảng 3 giây rồi trở lại lịch kế tiếp; lỗi viền đỏ, ở lại tới khi bấm thử lại; không khóa màn; bảng hôm nay có mục "Việc chạy nền"; cửa sổ hẹp còn icon và thanh tiến độ. Dòng lỗi của một lần xuất Excel không mất khi đổi kỳ / góc nhìn; lệnh "Xuất Excel Báo cáo tháng này" của ô lệnh lúc một lần xuất còn chạy không bị bỏ lặng lẽ | ý 11 · `search-rm-team.html` (`#now`, `#states`; 4) · hợp đồng hàng việc chạy nền ở #1454 | `apps/desktop/src/shell/` (`HeadsUp.tsx`, `heads-up.ts`, hàng việc chạy nền mới, `palette-commands.ts`, `AppShell.tsx` chỉ chỗ gắn), `routes/reports/ReportExport.tsx`, `ReportsScreen.tsx`, `routes/SettingsBackup.tsx`, `routes/customers/KycIntelligence.tsx`, `use-ai-job.ts`, `vi.ts`, `en.ts` | L146, L234 (@`859028e`) | med | — | Không. Đợt 5b, sau #1497 (T-503). Nhãn `build-mac` |
| VA9b-b · #1499 (T-505) | Thông báo nổi trên hộp thoại và viên "Lưu ý", tám ghi chú của sổ (bảy của review PR #1493, cùng L240): thông báo trong hộp không còn bị giữ khi hộp đóng lúc chuột đứng trên nó, không che nút chân hộp ở cửa sổ 1 100 × 700, đổi chỗ khi hộp đóng thì trình đọc màn hình không đọc lại; bảng hôm nay dùng `useLayer` của `packages/ui`; cửa sổ hẹp chỉ bỏ phần giữa khi đó là tên KH; viên và bảng đọc lại đồng hồ khi cửa sổ được focus / hiện lại; phút trong ngày qua hàm chuẩn của `domain`; e2e một bản `holdClock` | `search-rm-team.html` (`#now`: viên ở cửa sổ hẹp, bảng hôm nay) · `ui2.css` (lớp của hộp và thông báo) · hợp đồng thông báo trên hộp ở #1454 | `apps/desktop/src/shell/` (`Toasts.tsx`, `toast-queue.ts`, `HeadsUp.tsx`, `heads-up.ts`), `packages/ui/src/` (`useLayer`), `packages/domain/src/period.ts`, `e2e/shell.spec.ts`, `e2e/support.ts` | L236 … L243 (@`859028e`; L240 đổi từ DS-4) | med | — | Không. Đợt 5b, sau VA9b-a (cùng `HeadsUp.tsx`, chỉ vì hàng đợi). Nhãn `build-mac` |

**Tách khi ra Issue đợt 4 (17/11/2026, §10.1).** VA3 thành VA3a, VA3b, VA3c; VA4 thành VA4a, VA4b; VA6 thành VA6a, VA6b; VA7 thành VA7a, VA7b (Owner chọn "13 Issue (Recommended)"; T-466 #1382 ghi vào bảng), nên vỏ app nay 14 Issue: 12 của đợt 4, cùng VA8, VA9. Cột "Mục sổ" của các dòng có số Issue tính @`c63be6b`; PR sổ #1395 đổi nhãn các mục đó và tách L32 (DR6-206) thành hai mục, nên @`fcdb38f` các mục từ L33 trở đi lùi một dòng. Mọi PR code của đợt 4 gắn `build-mac` lúc tạo, để job `E2E (WebKit, macOS)` chạy.

Ngoài bảng: ý 34 (Cài đặt → AI nhiều nhà cung cấp, WorkBuddy kiểu chép – dán) chưa có mockup: vẽ khi Owner yêu cầu (§8, gạch "Danh sách ý Owner chọn"), rồi mới có Issue, qua G5. Ý 10, 13, 24, 26 để sau; 04, 30, 31 sau v1.0. Cả vỏ app ước 9 Issue; cả bốn bảng ước 24 Issue.

**Bảng phủ: 29 ý của danh sách vẽ mockup G3 → Issue dự kiến.** Mỗi ý có chỗ, trừ ý 34 (ngoài bảng, đoạn trên); ý lớn chia cho vài Issue.

| Ý | Issue | Ý | Issue | Ý | Issue |
|---|---|---|---|---|---|
| 01 Ba lớp | VA1, VA3a, VA3b, VA3c | 14 Một số chủ đạo | D8 | 22 Sổ số | E1a, E3a |
| 02 Mỗi hệ điều hành một chất | VA1, VA5 | 15 Ô chỉ số ghi phép tính | B3 (sáu ô theo `tong-quan.html`) | 23 File Excel | E5a, E5b, E6a, E6b |
| 03 Chữ hệ thống | VA1 | 16 Điểm nhấn | D7, D8 | 35 Xu hướng | E1b, E2b |
| 05 Logo gọn | VA4a | 17 Đường băng tháng | D4 | 25 Tìm là sáng | C1 |
| 06 Bốn động tác, ba lò xo | VA7a (Hiện, Trượt), VA7b (Mở, Đếm) | 18 Dải tuần | D5 | 27 Trang RM | C2 |
| 07 Mở từ chỗ bấm | VA7b (C2 dùng) | 19 Lưới tháng | D5 | 28 Hủy HĐ | B2 |
| 08 Bỏ nút "Lọc" | VA4b | 20 Bảng Team → RM | D5 | 33 Team màu, icon | C3 (§5) |
| 09 Ô lệnh | VA8 | 32 KPI tháng | D1, D3, D4 | 29 Icon Cài đặt, Forecast | F1 |
| 11 "Lưu ý" | VA9 | 21 Bản tin | E1b, E2a | 36 Che tên KH | VA6a, VA6b |
| 12 Cụm góc nhìn và kỳ | VA4b | 34 Nhiều nhà cung cấp AI | ngoài bảng (chưa có mockup) | | |

**Câu hỏi G1, Owner trả lời 14/11/2026.** Khi rà phủ, năm chỗ dưới chưa có trong bảng Issue dự kiến nào đã duyệt (§3.6, §4.6, §5), hay đổi thứ tự §10 hoặc một Issue đã duyệt. Claude hỏi từng câu trong chat ở Home PC bằng hộp câu hỏi, mỗi câu kèm phương án đề xuất và một phương án khác; Owner chọn phương án đề xuất ở cả năm câu (trong ngoặc kép là nhãn Owner chọn):

1. **Ô lệnh và "Lưu ý" (ý 09, 11).** Đề xuất: thuộc vỏ app (VA8, VA9) nhưng chạy sau C1 / C2, vì ô lệnh dùng chung hàm tìm KH và RM của C (§5). Owner: "Vỏ app, sau C". Phương án bỏ: chạy cùng lượt vỏ app trước B; VA8 dựng hàm tìm, C1 dùng lại.
2. **Tổng quan đợt c (ý 14, 16, bố cục màn).** Đề xuất: hai Issue D7, D8 trong bảng D, sau màn Forecast, vì đường lũy kế và luật 3, 4, 5 của "Điểm nhấn" cần số Forecast và KPI; B3 làm sáu ô của ý 15 như §4.4 ghi ("Bộ ô cụ thể chốt ở mockup") và hai cột của bảng So sánh team. Hệ quả: từ B3 tới D8, Tổng quan là bản ghép (sáu ô mới trong bố cục cũ, chưa có số chủ đạo và Điểm nhấn). Owner: "D7, D8 trong D". Phương án bỏ: một nhóm Issue "Tổng quan" riêng, sau D.
3. **Team màu, icon và đầu team (ý 33; §8: "mở rộng phần C").** Đề xuất: một Issue mới **C3** sau C2, vì C2 đã gồm ô tìm RM, trang RM và danh sách KH; màu và icon là dữ liệu mới của team (cột + migration), qua G2 khi viết Issue. Owner: "Issue mới C3" (đã thêm vào §5). Phương án bỏ: gộp vào C2.
4. **Thứ tự §10 bước 3 và bốn bảng:** viết rõ chuỗi theo các câu trên (… G-05 → VA1 … VA7 → B1–B3 → DS-3 → F1 → C1 / C2 / C3 → VA8, VA9 → D1 … D8 → E1 … E6 → HD1 → DS-4 → …) và duyệt G1 bốn bảng. Owner: "Viết rõ, duyệt G1" (đã sửa ở §10). Phương án bỏ: giữ đúng chữ cũ của §10 ("vỏ app → B1–B3 → DS-3 → C1 / C2, F → D → E") và ghi chỗ của VA8, VA9, D7, D8 vào từng bảng.
5. **Ảnh của hướng dẫn sử dụng.** A5 (§3.6) chụp lại ảnh sau A4, nhưng vỏ app, B–E đổi mọi màn sau đó nên ảnh sẽ cũ ngay. Đề xuất: A5 chỉ đổi chữ; một Issue mới **HD1** chụp lại toàn bộ ảnh một lần sau E, trước DS-4; mỗi Issue có màn vẫn sửa chữ của chương mình. Owner: "Chụp một lần sau E". **HD1** (low): chụp lại mọi ảnh của `docs/user-guide/` trên bản có đủ vỏ app, B–E; bị chặn bởi E6, trước DS-4; A5 (§3.6) chỉ còn đổi chữ. Phương án bỏ: giữ A5 như cũ và mỗi Issue có màn chụp lại ảnh của chương mình. **Thứ tự của HD1 đổi hai lần (§10.1, đoạn "Đổi khi ra Issue đợt 7"):** Owner 12/12/2026, "Chuyển HD1": HD1 sau DS-4a … DS-4n, trước G-06 (chuỗi DS-4 đã chạy khi HD1 chưa có Issue, và DS-4 không cần HD1). Owner 13/12/2026, khi ra Issue đợt 7, "Sau G-16a (khuyên)": **HD1 · #1823 (T-614)** chạy sau G-16a, chụp một lần khi mọi màn tiếng Việt đã xong, vì G-08b, G-08c, G-09a (thiết lập ban đầu, ô tiền, Cài đặt → Dữ liệu) còn đổi màn mà chương 1, 9 của hướng dẫn tả; chỉ G-16b (#1824) chụp lại ảnh Cài đặt (cột mục có thêm mục "Ngôn ngữ / Language"). Phương án bỏ: "Giữ đầu hàng" (G-08b, G-08c, G-09a, G-16b mỗi Issue tự chụp lại ảnh mình làm cũ).

## 9. Hướng phát triển: bản macOS song song bản Windows 11 (Owner chọn chung mã Tauri 10/11/2026, thử local trước)

Owner 10/11: app "dự kiến sẽ đưa lên MacOS 1 bản song song với bản Windows 11". Tauri 2 build được cho macOS từ cùng mã nguồn: phần React, `domain`, `db`, `ai` dùng chung; phần khác nằm ở vỏ Rust, đóng gói, CI và vài chữ trên giao diện.

Owner 10/11 sau đó: bản Mac "phải theo triết lý thiết kế của Mac và hệ sinh thái Apple: nhanh, mượt mà, animation mượt mà, UI/UX ấn tượng, đột phá", và yêu cầu cân nhắc kỹ chung mã Tauri hay viết lại cho Mac, desktop hay web khi thương mại hóa. Phân tích đầy đủ, khuyến nghị và điểm xét lại: `docs/design/nen-tang-mac-va-thuong-mai-hoa.md`.

### 9.1 Chỗ đang gắn với Windows (rà 10/11, `main` `de9cde7`)

| # | Chỗ | Hôm nay | Trên macOS cần |
|---|---|---|---|
| M1 | Kho API key AI | Windows Credential Manager (`keyring-core` + `windows-native-keyring-store`, chỉ target Windows) | Keychain: crate kho Apple của cùng hệ `keyring-core` (dependency mới, G4) |
| M2 | Nơi để dữ liệu | `Project2C-data\` cạnh exe (portable, ADR-0006) | App macOS nằm trong gói `.app`, không ghi vào gói được → dữ liệu ở thư mục người dùng (vd. `~/Library/Application Support/…`) hay thư mục Owner chọn; sửa ADR-0006 / ADR-0016 |
| M3 | Mở thư mục, mở chatgpt.com | Gọi `explorer.exe` | Lệnh `open` (Finder, trình duyệt mặc định) |
| M4 | Đóng gói | Exe portable, `bundle.active = false`, icon `.ico` | Bật bundle `.app` / `.dmg`, icon `.icns` |
| M5 | CI | Chỉ `windows-latest` | Thêm job macOS (runner của GitHub, miễn phí cho repo public); chip Apple, có thể thêm Intel |
| M6 | Ký, notarize | Windows: SmartScreen đã nghiệm thu (NT-EX-01) | Không ký: macOS chặn lần mở đầu một bản tải về; từ macOS 15 phải vào Cài đặt hệ thống → Quyền riêng tư & Bảo mật → "Vẫn mở" (không còn mở bằng chuột phải → Open). Bản build ngay trên máy không bị chặn. Ký và notarize: Apple Developer Program, 99 USD / năm (G4) |
| M7 | Phím tắt | Chữ "Ctrl+A / Ctrl+C / Ctrl+V"; chặn tải lại bằng Ctrl+R | ⌘A / ⌘C / ⌘V, ⌘R; menu Edit của macOS để sao chép / dán chạy trong app |
| M8 | Chữ nói về Windows | "exe", Explorer, đường dẫn `backups\` trong giao diện và hướng dẫn | Chữ theo nền tảng; hướng dẫn có phần macOS |
| M9 | Kiểm thử | E2E chạy trên Edge (cùng nhân với WebView2 của Windows) | WebView của macOS là WebKit (như Safari): chạy thêm e2e trên WebKit; nghiệm thu trên Mac thật |
| M10 | Công cụ dev | `tools/bootstrap.ps1`, PowerShell | Không cần nếu vẫn code trên Windows và build bản Mac bằng CI. **Nay cần** (Owner 12/11: "Macbook sẽ là dev machine thứ 3"): bootstrap macOS, tài liệu dựng máy (Issue Mac-8, §9.3) |
| M11 | Khóa thư mục dữ liệu, kiểm quyền ghi | Windows: mở file khóa không chia sẻ (một exe cho thư mục dữ liệu); hỏi quyền ghi thư mục / thay file trước khi lưu (`ACCESS_DENIED`, `READ_ONLY`, `FOLDER_READ_ONLY`) | Khóa file khóa bằng `std` (`File::try_lock`, kiểu `flock`): `open -n` hay chạy thẳng file trong gói mở được hai tiến trình. Kiểm quyền ghi theo bit quyền của thư mục / file, cùng mã lỗi như Windows. Làm ở bước thử (T-413) |

### 9.2 Dữ liệu giữa các máy

Hôm nay mỗi máy giữ dữ liệu riêng; đồng bộ (`Project-2C-data`, gộp backup) để sau v1.0 (Owner 11/10/2026). Owner 10/11: Mac và PC **dùng chung một dữ liệu** ("chung vì các báo cáo nhập và xuất ra dạng excel, nên làm chung cho tiện"). Ba cách được nêu: backup / khôi phục tay giữa hai máy (đã có, cùng định dạng file), thư mục đồng bộ như OneDrive / iCloud, hay đồng bộ thật.

**Owner chốt 11/11/2026** (chat ở Home PC, khi duyệt danh sách việc sau PR #1215): "Dữ liệu chung là file backup có thể dùng được trên cả 2 nền tảng". Mac và PC dùng chung dữ liệu bằng **file backup**: cùng một định dạng, xuất trên máy này và nhập được trên máy kia, cả hai chiều. v1.0 không có thư mục đồng bộ hay đồng bộ thật; hai cách đó xét sau v1.0, cùng phương án backup cloud. ADR-0019 §3 ghi lại quyết định này; bước 5 của bước thử bản Mac (`nen-tang-mac-va-thuong-mai-hoa.md` §9) là nhập trên Mac một file `.p2cbackup` xuất từ bản Windows.

### 9.3 Cách làm đề xuất

1. **Thử trên Mac (spike):** build bản macOS chưa ký trên CI, Owner mở trên Mac, ghi các chỗ hỏng. Sửa tối thiểu để chạy được (M2, M3, M4, M11; T-413, PR #1219); bản Windows không đổi. Chi tiết: `nen-tang-mac-va-thuong-mai-hoa.md` §9. Owner 10/11 chọn chung mã Tauri: "A quyết định chung mã Tauri như e khuyến nghị, thử trên Mac local trước, nếu không ổn thì tính tiếp". **Xong 12/11/2026** (#1226): MacBook Pro M5 Pro, macOS 27.2.1, bản `f7b82ad`, C1–C8 đều OK, không có Issue `build-mac` nào. Đường tải bằng trình duyệt trên Mac chưa thử (ADR-0019 §6).
2. **ADR-0019 "Bản macOS và phân phối hai nền tảng"** (T-420, #1230): nơi để dữ liệu, kho key, ký, dạng phát hành và tự cập nhật cho cả hai nền tảng, CI, kiểm thử trên WebKit. Owner 12/11 gộp câu "portable hay bản cài" vào ADR này ("Gộp vào ADR"). **Owner duyệt G1, G4, G6 ngày 12/11/2026** (PR #1232): mọi đề xuất ("Take recommendations"), mã định danh `com.heritas.lcrm`, "Duyệt tất cả".
3. **Issue Mac** (bảng dưới), xen kẽ với các Issue A–G theo luật song song theo file (Owner hỏi 12/11/2026, Claude trả lời; `PROJECT-STATE.md` mục 2026-11-12):
   - hai Issue chạy song song chỉ khi không chung file;
   - Issue Mac chỉ sửa phần Rust phía Mac xen kẽ được;
   - M7, M8 (sửa `vi.ts`) xếp sau A1 / G-01;
   - phần Rust của ADR lưu trữ (đề xuất, chờ Owner) không chạy cùng Issue Mac sửa `storage.rs`;
   - mỗi lần merge một PR code, PR đang mở kia chạy `gh pr update-branch` → CI → review lại.
4. **Phát hành:** v1.0 cho cả hai cùng lúc (Owner 10/11: "bản Mac phát hành cùng lúc với bản windows"), từ cùng một SHA (ADR-0019 §8).

**Bảng Issue (Mac).** Theo ADR-0019. Nội dung theo đề xuất của Claude; Owner duyệt cùng ADR ngày 12/11/2026. Cột "Cổng" ghi các câu hỏi Q… của PR #1232 mà Issue dựa vào; G4, G6 và việc mở K49 của chúng đã duyệt cùng ADR. Nhãn sổ ghi chú là tên Issue `Mac-1` … `Mac-8`, đổi từ tên nhóm `Mac` ở T-427 (14/11/2026, §10.1) theo cột "Mục sổ" (số dòng @`d3d738b`; @`b798560` là L127, L128, L130–L132 → Mac-1, L129 → Mac-3, và hai mục mới L148, L149 → Mac-2); khi tạo Issue, PR sổ đổi nhãn thành `[T-… #…]`. M2 (phía macOS), M3, M11 đã xong ở T-413; các mục sổ còn lại của chúng nằm ở Mac-1. Khi tạo Issue đợt 3 (15/11/2026, §10.1; T-448 #1323 ghi vào bảng), Owner chọn tách Mac-1 thành Mac-1a, Mac-1b và Mac-5 thành Mac-5a, Mac-5b ("Viết ngay (Recommended)"), cho Mac-2, Mac-3, Mac-4 dừng ở review để Owner thử trên máy thật trước khi merge ("Dừng ở review (Recommended)"), và gom các câu đợt 3 làm lệch trong file rào "không tự sửa" của `auto-issues` vào Issue làm tay Mac-rào ("Issue tay Mac-rào (Recommended)"). Claude quyết khi viết Issue: Mac-3, Mac-5a rủi ro med; nhãn build theo `needsExe` / `needsMac` (Mac-6, T-447) trên danh sách file của từng Issue. Cột "Mục sổ" của các dòng có số Issue tính @`e901cb6`, sau PR sổ #1333 đổi nhãn; PR đó tách mục L88 (phụ lục ADR-0005 / ADR-0009 D-1) thành L88 cho Mac-2 và L89 cho Mac-4. Mac-7b thêm 17/11/2026 (Owner chọn "fixme + Mac-7b" ở phiên code của #1332, §10.1), Issue #1355 tạo cùng ngày (T-458 #1354 ghi vào bảng); cột "Mục sổ" của dòng Mac-7b tính @`790cf91`.

| Issue | Nội dung | M | File chính | Mục sổ | Rủi ro | Cổng | Bị chặn bởi / chỗ trong thứ tự |
|---|---|---|---|---|---|---|---|
| Mac-1a · #1324 (T-449) | Module `platform::{windows, macos}` của vỏ Rust (ADR-0019 §1), phần một: thư mục dữ liệu, mở thư mục / URL, kho key; thu hồi tiến trình `open`; tên biến `opener`. Hành vi Windows không đổi. Tách từ Mac-1 (15/11/2026): chuyển code tính hai lần trong diff, cả Mac-1 ~820 dòng, vượt trần | — | `src-tauri/src/platform/**` (mới), `lib.rs`; `storage.rs`, `ai.rs` (phần chuyển đi) | L77, L81 (L80 làm phần của mình, khép ở Mac-1b) | med | — | ADR-0019. Đầu đợt 3, sau #1323 (T-448). Chỉ Rust; không chạy cùng phần Rust của ADR lưu trữ (`storage.rs`). Nhãn `build-exe` + `build-mac` |
| Mac-1b · #1325 (T-450) | Phần hai của Mac-1: khóa thư mục dữ liệu, kiểm quyền ghi vào module `platform`; chú thích mã lỗi chung hai nền tảng; ngoài Windows, lưu báo `READ_ONLY` khi file DB chỉ đọc (hay ghi khác biệt ở M11); gom cặp `cfg` vào module | — | module `platform`, `storage.rs`; dòng M11 của §9.1 (chỉ khi còn khác biệt) | L76, L79, L80 | med | — | #1324 (Mac-1a). Trước Mac-2, Mac-4. Nhãn `build-exe` + `build-mac` |
| Mac-2 · #1326 (T-451) | Nơi để dữ liệu và bản cài Windows (ADR-0019 §2, §5): bản cài NSIS theo người dùng, dữ liệu `%LOCALAPPDATA%\<mã>\`, chế độ portable khi có `Project2C-data\` cạnh exe, bản debug dùng thư mục cạnh file chạy (cả macOS), mã định danh mới `com.heritas.lcrm`; CI build file cài; NT-EX viết lại và nghiệm thu lại (K46); sửa ADR-0019 §2 (L87), phụ lục ADR-0005 | — (ADR-0019 §2, §5) | `tauri.conf.json`, `tauri.windows.conf.json` (mới), module `platform`, `.github/workflows/ci.yml`, `package.json`, `docs/testing/nghiem-thu-v1.md`, ADR-0019, ADR-0005 (phụ lục) | L87, L88 (phần phụ lục ADR-0005) | high | Q1, Q4, Q9 (G4 NSIS), Q11 (K49) | #1324, #1325 (Mac-1a, Mac-1b). Nhãn `build-exe` + `build-mac`. **Owner thử ở review** (15/11/2026): bản cài Windows (cài, mở, gỡ, chế độ portable), trước khi merge |
| Mac-3 · #1328 (T-453) | Đóng gói macOS: `.dmg` (Q2; dựng trên runner hỏng thì giữ zip), `minimumSystemVersion` (Q5), kiểm chỉ arm64, khai ngôn ngữ vi + en của gói (ADR-0018 §10), `macos.yml` đòi `Signature=adhoc` | M4 | `tauri.macos.conf.json`, `Info.plist` (mới, nếu cần), `apps/desktop/package.json` (`build:mac`), `.github/workflows/macos.yml` | L78 | med (PR chạm `macos.yml` nên `review-pr` nâng lên med; bảng trước ghi low) | Q2, Q5 | #1327 (DS-1c, cùng `macos.yml`). Trước Mac-5b, Mac-7. Nhãn `build-exe` + `build-mac`. **Owner thử ở review** (15/11/2026): tải `.dmg` bằng Safari trên MacBook, bước "Vẫn mở"; Owner chép lại chữ hộp chặn của macOS 27 cho Mac-5b |
| Mac-4 · #1329 (T-454) | Key AI qua Keychain: crate `apple-native-keyring-store` (ADR-0019 §4); `Cargo.lock` thêm đúng ba gói (`apple-native-keyring-store` 1.0.2, `security-framework` 3.7.0, `security-framework-sys` 2.17.0; probe `cargo tree --target aarch64-apple-darwin` 15/11/2026 @`101280e`); phụ lục ADR-0009 D-1. Bước macOS hỏi lại mật khẩu sau một bản build khác cần hai bản build, nên nằm ở dòng nghiệm thu `NT-MAC` của Mac-7 (Owner 15/11/2026), không ở Issue này | M1 | `src-tauri/Cargo.toml`, `Cargo.lock`, module `platform` / `ai.rs`, ADR-0009 (phụ lục D-1) | L89 | med | Q8 (G4 crate) | #1324, #1326 (cùng module `platform`). Nhãn `build-exe` + `build-mac`. **Owner thử ở review** (15/11/2026): Keychain lưu / đọc / xóa key trên MacBook, trước khi merge |
| Mac-5a · #1330 (T-455) | Chữ và phím theo nền tảng trong app: ⌘A / ⌘C / ⌘V, ⌘R thay Ctrl ở chữ giao diện và chặn tải lại; chữ "exe", Explorer, `backups\` theo nền tảng; lệnh Rust `data_folder` (sau Mac-2, vị trí dữ liệu tùy chế độ lúc chạy): Cài đặt → Dữ liệu hiện đường dẫn thật, câu báo lỗi / giải thích viết trung tính thay đường dẫn cứng `Project2C-data\…`; mockup `settings-data.html` vẫn ghi mẫu cũ nên thêm một dòng "Lệch mockup đã biết". Tách từ Mac-5 (15/11/2026): cả Mac-5 sát trần, ~600 dòng | M7, M8 | `apps/desktop/src/i18n/vi.ts`, `en.ts`, xử lý phím của vỏ app (`src/shell/`), các màn Cài đặt, `src-tauri/src/lib.rs`, module `platform` (lệnh `data_folder`), `docs/testing/nghiem-thu-v1.md` (dòng NT-CD, "Lệch mockup đã biết") | — | med (lệnh Rust; bảng trước ghi Mac-5 low) | — | #1326, #1329 (Mac-2, Mac-4); A1, G-01 (`vi.ts`) đã xong. Nhãn `build-exe` + `build-mac` |
| Mac-5b · #1331 (T-456) | Hướng dẫn sử dụng: phần macOS ("Vẫn mở" với chữ hộp chặn của macOS 27 Owner chép ở review Mac-3, Keychain hỏi lại mật khẩu, nơi để dữ liệu) và phần cài đặt Windows | M6 (hướng dẫn), M8 | `docs/user-guide/*.md` (chữ; ảnh không đổi) | — | low | — | #1328, #1330 (Mac-3, Mac-5a: hướng dẫn tả `.dmg`, chữ trong app). Chỉ docs, không nhãn build |
| Mac-6 · #1319 (T-447, đóng 15/11/2026) | Luật `build-mac` (Q6): `merge-pr` chặn PR đụng `EXE_PATHS` thiếu nhãn; `CLAUDE.md`, `.claude/rules/ci.md`; bước phát hành hai nền tảng từ một SHA | M5 | `tools/pr-core.mjs`, `tools/merge-pr.mjs` (+ test), `CLAUDE.md`, `.claude/rules/ci.md` | — | med | Q6, Q12 (K49 công cụ pipeline; chỉ làm khi `auto-issues` không chạy) | DS-1a (T-428 #1259, đã đóng; cùng `tools/pr-core.test.mjs`); không chạy cùng Mac-8 (`CLAUDE.md`) |
| Mac-7 · #1332 (T-457) | E2E trên WebKit (project Playwright, job trong `macos.yml`), sửa test phụ thuộc Edge; thêm nhóm dòng nghiệm thu `NT-MAC` vào `nghiem-thu-v1.md` (C1–C8 của #1226, Keychain lưu / đọc / xóa và **hỏi lại mật khẩu khi mở một bản build mới** (ADR-0019 §4; Owner 15/11/2026), `.dmg`, "Vẫn mở") | M9 | `playwright.config.ts`, `.github/workflows/macos.yml`, `e2e/**`, `docs/testing/nghiem-thu-v1.md` | L155 | med | Q7, Q10 (G4 WebKit) | #1328, #1330 (Mac-3: `macos.yml`; Mac-5a: `nghiem-thu-v1.md`, sau Mac-2). Cuối đợt 3. Nhãn `build-mac`. Owner chạy nghiệm thu Mac ở §10 bước 4 |
| Mac-7b · #1355 (T-459, thêm 17/11/2026) | Sửa trong app bốn hành vi mà Mac-7 để `test.fixme` trên WebKit, rồi gỡ bốn `fixme`: ô chọn `capped` của `SelectField` không đẩy trang rộng ra khi tên team dài; nút đang chạy giữ focus (hộp nạp lại, nhập, đọc file). Trên Mac, ⌥← / ⌥→ và ⌥⇧← / ⌥⇧→ không bị chặn trong ô nhập (Windows giữ nguyên). Dọn e2e đường macOS: ca smoke thu lỗi console qua `trackConsoleErrors`, `pastTheWindow` thay `sideways`, theo dõi ca "Xuất Excel" chập chờn, chú thích. Thêm dòng `NT-MAC` kiểm tay các hành vi đã sửa trên app thật, sửa NT-MAC-01 | M7, M9 | `packages/ui/src/components/SelectField.tsx`, `Dialog.tsx`, `dialog-focus.ts`; `apps/desktop/src/shell/block-reload.ts`; `Settings.tsx`, `SettingsBackup.tsx`, `ConfirmWordDialog.tsx` của `apps/desktop/src/routes/`; `e2e/**`; `docs/testing/nghiem-thu-v1.md` | L186 (đổi từ `[VA8]`), L203–L209 (@`790cf91`); L206 có điều kiện: ACCEPTED nếu không tái hiện trong các run của Issue này | med | — | #1354 (T-458). Đợt 3b, trước Mac-rào và đợt 4 (VA2 cùng `SelectField.tsx`; các Issue VA cần lượt quét tên dài trên WebKit). Nhãn `build-mac` (job `E2E (WebKit, macOS)` chỉ chạy khi PR có nhãn này). Nghiệm thu "WebKit xanh + NT-MAC" (Owner 17/11/2026): đạt khi job E2E WebKit xanh với cả bốn `fixme` đã gỡ; kiểm trên app thật (WKWebView) ở dòng `NT-MAC`, Owner chạy ở nghiệm thu; không dừng ở review cho Owner thử |
| Mac-rào (thêm 15/11/2026) | Issue làm tay sau đợt 3 và sau Mac-7b (đổi 17/11/2026): sửa các câu đợt 3 làm lệch trong file rào "không tự sửa" của `auto-issues`, theo các mục `[Mac-rào]` của sổ (PR đợt 3 ghi "để lại → Mac-rào", review ghi sổ): `.claude/rules/ci.md` (macOS ra `.dmg` thay zip / `ditto`, artifact Windows có thêm bản cài, e2e WebKit trong `macos.yml`), `.claude/rules/tests.md` (e2e chỉ nói Edge), bảng lệnh của `CLAUDE.md` gốc (lệnh build bản cài nếu thêm). Review PR #1352 thêm hai mục (L201, L202 @`790cf91`): job `E2E (WebKit, macOS)` ở mục "Bản macOS" của `.claude/rules/ci.md`; project `webkit` và các hàm đường macOS của `e2e/support.ts` ở dòng E2E của `.claude/rules/tests.md`. Như AG-rào sau đợt 1 | — | `.claude/rules/ci.md`, `.claude/rules/tests.md`, `CLAUDE.md` | các mục `[Mac-rào]` (review đợt 3 ghi) | med | — | Đợt 3 và Mac-7b (#1355) xong: sau Mac-7b, vì hai mục mới tả job WebKit và các hàm của `e2e/support.ts` mà Mac-7b còn đổi (17/11/2026). Claude viết Issue sau Mac-7b; làm ở phiên thường trước đợt 4, chỉ khi `auto-issues` không chạy; Owner bảo merge |
| Mac-8 | Dựng MacBook làm máy dev thứ 3: tài liệu `docs/setup/`, bootstrap macOS, `tools/session-start` chạy được trên macOS, phụ lục ADR-0003 ba máy, `CLAUDE.md` mục "Môi trường Windows và 2 máy" | M10 | `docs/setup/`, `tools/` (bootstrap, session-start), ADR-0003, `CLAUDE.md` | — | med | G1 (phụ lục ADR-0003); G4 nếu thêm công cụ | ADR-0019 §1 (Owner chốt 12/11/2026: "Macbook sẽ là dev machine thứ 3"; ADR ghi dựng máy là task riêng sau ADR). Không chạy cùng Mac-6 (`CLAUDE.md`). DS-1a (T-428 #1259) và DS-1b (T-430 #1264) đã đóng; không phần nào của DS-1 (PR #1261, #1280, các mục `[DS-1c]` của sổ) đụng `tools/bootstrap*` hay `tools/session-start*` |

Ngoài bảng: tự cập nhật, ký Developer ID, Store và mở `.p2cbackup` bằng nhấp đúp để sau v1.0, kèm điều kiện xét lại (ADR-0019 §5, §6). Cả bản Mac ước 8 Issue.

### 9.4 Câu hỏi chờ Owner

- Anh có máy Mac để thử chưa (chip Apple hay Intel, macOS bản nào)? **Đã trả lời 10/11:** MacBook Pro M5 Pro, macOS 27.2+.
- Bản Mac cho riêng anh hay cho cả team? **Một phần 10/11:** trước mắt là app Mac chạy local, song song bản Windows, trước khi nghĩ tới thương mại hóa.
- Phát hành cùng lúc với bản Windows hay sau? **Đã trả lời 10/11:** cùng lúc.
- Có đăng ký Apple Developer (99 USD / năm) để ký và notarize không? **Đã trả lời 10/11:** chưa, có thể làm sau.
- Mac và PC có cần dùng chung một dữ liệu không? **Đã trả lời 10/11:** chung. Cách dùng chung **chốt 11/11:** bằng file backup dùng được trên cả hai nền tảng (§9.2).
- Thêm 10/11: bản thương mại hóa đa ngôn ngữ, trước mắt tiếng Việt và English. Owner 11/11 đưa song ngữ và tiền tệ vào v1.0: §11, ADR-0018.

## 10. Thứ tự của cả đợt

1. Vòng ý tưởng UI/UX (§8), thử bản macOS (§9.3 bước 1), mockup G3 đợt a–g, golden B, D và ADR-0018, ADR-0019: xong ngày 14/11/2026.
2. Issue code đợt 1 … 7 và các lần gom sổ tới 22/12/2026: đã tạo; đợt 7 xong ngày 19/12/2026. Nhật ký ở §10.1.
3. Việc còn lại: bảng ở §10.1.
4. Nghiệm thu bản mới trên Windows và Mac (phát hành cùng lúc) → đóng phase → G7 → phát hành v1.0 cho cả hai.

### 10.1 Lịch chạy: việc còn lại

Nhật ký các đợt 1 … 7 (câu trả lời của Owner khi ra Issue, bảng hàng đợi, model từng đợt, các lần gom sổ) nằm nguyên văn, kèm mục lục, ở `docs/state/archive/spec-phan-hoi-lich-dot-2026-12-22.md`. Chỗ nào ghi "§10.1, đoạn …" hay "đợt N" thì đọc ở đó. Spec không ghi thêm nhật ký đợt (ADR-0001 phụ lục M23): thứ tự đang chạy ở HANDOFF, câu trả lời của Owner ở comment của Issue.

| Việc | Trạng thái ngày 22/12/2026 | Đọc |
|---|---|---|
| A8: AI tiếng Anh | Owner duyệt G5 ngày 13/12/2026; Issue code A8a … A8h tạo khi Owner bảo "ra issue A8" | §3.6; `docs/design/phase-6-ai-tieng-anh.md` §8 |
| G-16b · #1824: mở lựa chọn English | sau A8 | §11.7 |
| G-rào: câu "dịch dần" ở `.claude/rules/i18n-ui.md` và `CLAUDE.md` gốc | Issue làm tay, tạo khi G-16b sắp chạy | §12.1 |
| Mac-8: MacBook làm máy dev thứ 3 | khi Owner bảo dựng máy | §9.3 |
| Câu báo khi file backup quá trần | Issue tạo khi Owner bảo, trước G7 | ADR-0020 quyết định 2 |
| Câu đọc hẹp ở `packages/db` khi mở lại app | Issue tạo khi Owner bảo, trước G7 | `docs/metrics/phase-6.md`, mục "Mở lại sau khi bỏ "Hiện" ở màn đầu" |

Hai luật còn dùng khi ra Issue:

- **Issue tạo theo đợt**, khi Owner bảo, để Issue sau đọc được code của đợt trước.
- **Một pipeline một lúc.** Việc làm tay chạy song song pipeline được, ở worktree riêng, không ở checkout chính.

## 11. Phần G — Song ngữ Việt / Anh và tiền tệ (Owner duyệt G1, G2 ngày 12/11/2026)

### 11.1 Phạm vi

- Owner 11–12/11/2026 thêm, ngoài sáu điểm của §1 (chín lượt nguyên văn: `docs/PROJECT-STATE.md`, mục 2026-11-11 và 2026-11-12; Issue #1221):
  - giao diện song ngữ Tiếng Việt / English, đổi bất kỳ lúc nào trong Cài đặt;
  - tiền tệ chọn một lần khi thiết lập ban đầu;
  - dấu kiểu Excel cho mọi con số.
- Vào v1.0 (Owner 11/11: "Đưa vào v1.0"); bản Mac phát hành cùng lúc.
- Quyết định, lý do, phương án đã loại: **ADR-0018** (`docs/decisions/0018-ngon-ngu-va-tien-te.md`). Đầu vào → đầu ra của từng luật: golden **`docs/golden/so-va-tien-te.md`**. Phần này tóm tắt luật, ghi cổng, thứ tự, thuật ngữ và các Issue dự kiến.
- Không thuộc phần G:
  - quy đổi tỷ giá (Owner: "Không áp tỉ giá quy đổi");
  - hướng dẫn sử dụng tiếng Anh (sau v1.0);
  - video demo (làm khi UI/UX final);
  - JPY (Owner bỏ 12/11).

### 11.2 Luật

Đã chốt (Owner, 11–12/11/2026):

- **Ngôn ngữ:** Tiếng Việt / English, đổi bất kỳ lúc nào ở Cài đặt → "Ngôn ngữ / Language". Tiếng Việt chỉ chọn được khi tiền tệ là VND; tiền tệ khác thì Tiếng Việt bị làm mờ.
- **Tiền tệ:**
  - Bảy tiền tệ: VND (không số lẻ); USD, EUR, GBP, AUD, CAD, SGD (có cent).
  - Chọn một lần ở thiết lập ban đầu, sau đó không đổi được. Không quy đổi tỷ giá.
  - Muốn đổi thì "Thiết lập lại từ đầu": app tự backup dữ liệu cũ, tạo DB mới hoàn toàn, quay về thiết lập ban đầu.
- **Thiết lập ban đầu:** (video demo) → ngôn ngữ → tiền tệ → nguồn dữ liệu (trắng / dữ liệu mẫu / file backup cùng tiền tệ). Chọn Tiếng Việt thì chỉ có VND; chọn English thì có đủ bảy tiền tệ.
- **Dấu kiểu Excel** cho mọi ngôn ngữ và mọi con số: `,` ngăn hàng nghìn, `.` cho phần lẻ. Ví dụ "3,000,000 VNĐ", "1.9 tỷ", "1,204", "66.7%", "3.1 MB".
- **Ô nhập chặt** theo cùng luật: "1.500" là 1.5. Dữ liệu mẫu viết lại theo luật này, người dùng được hướng dẫn nhập đúng.
- **Ký hiệu tiền:** tiền khác VND đặt ký hiệu trước số ("$1,250.50"). VND ghi chữ "VNĐ" sau số ở cả hai ngôn ngữ, thay "₫" ở mọi chỗ hiện tiền; ô nhập vẫn nhận "VNĐ" / "VND" / "₫" / "đ".
- **Dạng gọn:** tiếng Việt tr / tỷ, thêm bậc khi cần; English K / Mil / Bil / T. VND sang tiếng Anh chỉ đổi chữ đơn vị: tỷ → Bil, triệu → Mil.
- **Trần phí:** 100 Billions đơn vị chính, cho mọi tiền tệ; VND giữ 100 tỷ đồng của DR-23.
- **Dữ liệu mẫu:**
  - VND: bộ tiếng Việt hiện có.
  - Tiền có cent: bộ tên tiếng Anh, con số theo độ lớn hợp với tiền có cent.
- **Ngày:** nhập dd/mm/yyyy ở cả hai ngôn ngữ, không dùng mm/dd. English hiện tên tháng ở chỗ rộng.

Claude đề xuất, Owner trả lời từng điểm ngày 12/11/2026 (§11.3; chi tiết ở ADR-0018):

- **Cách lưu tiền:** số nguyên theo đơn vị nhỏ nhất của tiền tệ (đồng / cent); dữ liệu VND giữ nguyên. Ba cột tiền dùng tiền tệ của DB. Trần với tiền có cent là 10,000,000,000,000 cent, nên tổng chỉ chính xác tới 900 phí ở mức trần (VND 90,071). ADR §3.
- **Tiền tệ là dữ liệu:** khóa `currency` của bảng `settings`, đi theo backup. Một migration ghi `"VND"` vào DB và backup cũ chưa có khóa. ADR §2, §7.
- **Ngôn ngữ lưu theo máy** (`localStorage` của WebView), không vào backup; chưa lưu gì thì theo tiền tệ. Đổi ngôn ngữ thì tải lại giao diện. ADR §1.
- **Định dạng bằng bảng cố định trong `domain`**, không dùng `Intl`. ADR §4.
  - Owner chọn 12/11: AUD, CAD, SGD viết "$1,250.50 AUD" (mã chỉ ở dạng đầy đủ; USD chỉ "$").
  - Tiền có cent luôn hai số lẻ ở dạng đầy đủ.
  - Dạng gọn tiếng Việt: K / tr / tỷ.
- **Ô nhập:** ADR §5.
  - Cách gõ sai luật bị từ chối, kèm gợi ý viết lại; người dùng bấm gợi ý thì mới điền.
  - Không đơn vị: VND không có chữ số nào sau `.` ("1.500" bị từ chối, gợi ý "1,500"); tiền có cent đọc `.` là phần lẻ, kết quả phải tròn cent ("1.500" là $1.50, Owner chốt 12/11 sau review PR #1222).
  - EUR theo cùng luật với USD, dù người dùng EUR kiểu châu Âu viết "1.500" cho 1500: "1.500" là €1.50, không có lỗi `ambiguous`. Ô nhập tiền EUR có câu hướng dẫn cách nhập (Owner chốt 12/11 sau review `831ec95`, dưới bảng §11.3).
  - Với VND, "1.500 tr" (một `.` + đúng 3 chữ số + đơn vị) bị từ chối kèm hai cách viết, vì hôm nay nó là 1,500 tr. Phần nguyên `0` không tính: "0.500 tr" là 0.5 tr (Owner chọn 12/11 sau review PR #1222).
  - Đơn vị theo ngôn ngữ giao diện (Owner chọn 12/11): tiếng Việt nghìn / k / tr / tỷ và "1tr5"; English K / Mil / Bil.
- **DB mới / cũ:** DB mới là lúc thư mục dữ liệu chưa có file (nhánh `stored` của `app-data.ts`). Wizard dựng DB riêng và lưu một lần. Bản web giữ dữ liệu mẫu VND, không qua wizard. ADR §7.
- **Nhập backup khác tiền tệ:** từ chối. `importBackup` nhận tiền tệ mong đợi từ app. ADR §7.
- **Thiết lập lại:**
  - Dữ liệu cũ giữ nguyên cho tới khi wizard xong.
  - DB mới không giữ cài đặt AI; key AI thuộc máy nên ở lại.
  - ADR §7.
- **Nạp lại dữ liệu mẫu:** giữ tiền tệ, nạp bộ mẫu của tiền tệ đó. ADR §7.
- **Bộ mẫu tiếng Anh:** một bộ số chung cho cả sáu tiền tệ có cent. ADR §8.
- **i18n:** `en.ts` cùng bộ khóa với `vi.ts`; số nhiều tiếng Anh; gom chuỗi tiếng Việt ngoài `vi.ts`. ADR §9.
- **Đi cùng việc khác:** AI tiếng Việt ở A6 (G5; prompt giữ câu "tại Việt Nam", không báo tiền tệ cho AI), AI tiếng Anh ở A8 (thiết kế G5 riêng; Owner 15/11/2026, §3.6); Excel ở E; ngôn ngữ của gói macOS ở một Issue Mac. ADR §10 và phụ lục 15/11/2026.

### 11.3 Điểm Owner chọn (trả lời 12/11/2026)

Mỗi điểm là đề xuất của Claude, có dòng golden hay mục ADR đi kèm. Owner trả lời từng câu trong chat ở Home PC ngày 12/11/2026, bằng cách chọn trong hộp câu hỏi. Chữ trong ngoặc kép là nhãn Owner chọn, hay câu Owner tự gõ, giữ nguyên văn.

| # | Điểm | Đề xuất của Claude | Owner trả lời 12/11 | Golden / ADR |
|---|---|---|---|---|
| Q1 | Ký hiệu AUD, CAD, SGD | "A$", "C$", "S$" | **Khác đề xuất:** "Ví dụ $250 AUD, $250 CAD, $250 SGD. Đưa 3 chữ cái viết tắt của tiền tệ cùng dùng đồng Dollar sau con số. Dễ nhìn, dễ phân biệt hơn." Hỏi thêm, Owner chọn "USD chỉ "$"" và "Chỉ dạng đầy đủ kèm mã" (dạng gọn "$250K") | §1, F17–F21, C34–C36, I33–I36, X34 · ADR §4 |
| Q2 | Tiền có cent ở dạng đầy đủ | Luôn hai số lẻ: "$1,250.00" | Như đề xuất: "Luôn hai số lẻ" | F09, F12 |
| Q3 | Bậc của dạng gọn tiếng Việt | "nghìn" cho bậc K; không có bậc nghìn tỷ ("1,500 tỷ"); dưới 1,000 hiện dạng đầy đủ | **Bậc K khác đề xuất:** ""K" như tiếng Anh" ("750K"). Bậc nghìn tỷ như đề xuất: ""1,500 tỷ"" | C04–C06, C17, C18 |
| Q4 | Số âm | Dấu "-" đứng đầu: "-$1,250.50", "-1.2 tỷ"; chênh lệch dùng "−" / "+" | Như đề xuất: "Dấu "-" đứng đầu" | F08, F13, F20, C19, C31, D01–D07 |
| Q5 | Dấu cách trước đơn vị | K, T viết liền ("$250K", "1.5T"); Mil, Bil, tr, tỷ cách một dấu cách | Như đề xuất: "K, T liền; chữ dài cách" | §3 |
| Q6 | Đơn vị ở ô nhập | Một bảng cho cả hai ngôn ngữ; không nhận T, "m", "bn", "million" | **Khác đề xuất:** "Theo ngôn ngữ giao diện". Tiếng Việt nhận nghìn / k / tr / tỷ; English nhận K / Mil / Bil. Gõ đơn vị của ngôn ngữ kia là lỗi, kèm gợi ý đổi đơn vị | I06–I18, X13, X14, X30–X33 · ADR §5 |
| Q7 | Cách nói "1tr5", "1 tỷ 2" | Giữ, chỉ với đơn vị tiếng Việt | Như đề xuất: "Giữ" | I17, I18, X32 |
| Q8 | Nhóm bằng dấu cách "500 000 000" | Thành lỗi, kèm gợi ý "500,000,000" | Như đề xuất: "Từ chối, kèm gợi ý" | X07 |
| Q9 | Ngày tiếng Anh ở chỗ rộng | "Thu 12 Nov 2026", "12 Nov", "9 – 15 Nov 2026", "November 2026"; năm "2026" | Như đề xuất: "Tên tháng ngắn" | Y02–Y11 |
| Q10 | Nơi lưu ngôn ngữ | Theo máy (`localStorage`), không vào backup; chưa lưu thì theo tiền tệ | Như đề xuất: "Theo máy" | ADR §1 |
| Q11 | Gợi ý dưới ô nhập | Bấm gợi ý thì điền; app không tự áp | Như đề xuất: "Bấm gợi ý là điền" | §6.2 · ADR §5 |
| Q12 | DB cũ, backup cũ | Migration ghi VND khi chưa có khóa; backup khác tiền tệ bị từ chối | Như đề xuất: "Migration ghi VND" | ADR §7 |
| Q13 | Thiết lập lại từ đầu | Dữ liệu cũ giữ tới khi wizard xong; DB mới không giữ cài đặt AI; key AI ở lại | Như đề xuất | ADR §7 |
| Q14 | Nạp lại dữ liệu mẫu | Giữ tiền tệ, nạp bộ mẫu của tiền tệ đó | Như đề xuất: "Nạp bộ mẫu của tiền tệ đó" | ADR §7 |
| Q15 | Bộ mẫu tiếng Anh | Một bộ số chung cho sáu tiền tệ; một phần phí có số lẻ cent | Như đề xuất: "Một bộ số chung" | ADR §8 |
| Q16 | Bảng thuật ngữ tiếng Anh | Bảng ngắn ở §11.6 | "Anh cần list đầy đủ các thuật ngữ để kiểm tra lại". §11.6 viết lại đầy đủ, theo nhóm, lấy từ chữ đang có trong `vi.ts`. Owner sửa bốn từ rồi "Còn lại duyệt": Team & nhân sự → "Team management", Nhân sự → "staff", Mất cơ hội → "lost opportunity", "RF: referal" (giải thích ở §11.6) | §11.6 |
| Q17 | "1.500 tr", "1.500 tỷ" với VND | Từ chối (mã `ambiguous`), gợi ý cả "1.5 tr" lẫn "1,500 tr" | Như đề xuất: "Từ chối, đưa hai cách viết". Sau review: "0.500 tr" "Nhận là 0.5 tr" (dưới bảng) | X26–X29, I37, I39 · ADR §5 |

**Sau review phiên sạch của PR #1222** (head `33f631a`, PASS kèm sáu ghi chú không chặn, cộng ghi chú X19 của vòng `27ebbd1`), Owner trả lời cùng ngày 12/11/2026 trong chat ở Home PC, nguyên văn:

- Về các ghi chú review: "xử lý hết trong v1.0"; chọn "Sửa hết trên PR này". Các ghi chú được sửa trên PR này trước khi merge.
- X19, tiền có cent gõ "1.500" không đơn vị: "USD khác nhé, 1.500 là 1.5, còn 1,500 là 1500 USD". Tiền có cent đọc `.` là phần lẻ, kết quả phải tròn cent: "1.500" lưu `150` ($1.50, I38). VND giữ như cũ: "1.500" bị từ chối, gợi ý "1,500" (X05). X19 đổi thành ca "1.505" (lẻ dưới 1 cent). ADR §5.
- "0.500 tr" với VND: chọn "Nhận là 0.5 tr". Luật `ambiguous` chỉ áp khi phần nguyên khác `0` (I39). ADR §5.
- Tên Issue dự kiến của phần G: chọn "G-01 … G-16", để khỏi lẫn với tên cổng G1–G8 (§11.7).
- Hỏi duyệt lại G2 các dòng golden đổi (X19, I38, I39) và câu ADR §5: chọn "Duyệt".

**Sau review phiên sạch ở `831ec95`** (PASS kèm một ghi chú không chặn: luật "1.500" = 1.5 của tiền có cent, khi áp cho EUR), Claude hỏi cùng ngày 12/11/2026 trong chat ở Home PC: "ADR-0018 §5 / golden I38: với tiền có cent, gõ "1.500" không đơn vị được nhận là 1.5 (anh chốt cho USD). Người dùng EUR kiểu châu Âu (Đức, Ý, Tây Ban Nha…) viết "1.500" nghĩa là 1500, nên sẽ bị lưu €1.50 (nhỏ đi 1000 lần). Anh muốn áp luật thế nào cho EUR?" Hai lựa chọn: "EUR từ chối (Recommended)" và "Giữ cho mọi tiền có cent". Owner tự gõ câu trả lời, nguyên văn:

- "Đưa về 1 quy chuẩn như cách viết với USD. Khi người dùng sử dụng Euro thì khi nhập sẽ có báo cách nhập cho đúng."
  - EUR theo đúng luật của USD: "1.500" lưu `150` (€1.50, I40). Không có lỗi `ambiguous` cho EUR.
  - Ô nhập tiền EUR có câu hướng dẫn cách nhập; câu chữ, vị trí và lúc hiện chốt ở mockup G3 (§11.5) và i18n. ADR §5.
- Hỏi duyệt lại G2 dòng golden mới I40 và các câu ADR §5 vừa sửa: chọn "Duyệt".

**Khi viết Issue đợt 1 (14/11/2026).** Owner 14/11/2026, chat ở Home PC: "ra issue đợt 1, đọc DS-1b xem có ra cùng đợt không hay làm riêng trên 1 session riêng". Claude hỏi năm câu trong hộp câu hỏi, mỗi câu một phương án đề xuất và một phương án khác; Owner chọn phương án đề xuất ở cả năm (nhãn nguyên văn; câu DS-1b ở §12.2, câu tách G-02 / G-03 ở §11.7). Ba câu của phần này, đều từ ghi chú của sổ (`docs/state/review-notes.md` L135, L162, L163 @`ec8f282`):

- G2, luật `ambiguous`: "Chỉ khi cách đọc cũ khác (Recommended)". Với VND, `ambiguous` chỉ áp khi phần nguyên 1–3 chữ số, không có `,`, không bắt đầu bằng 0 (đúng chỗ cách đọc hôm nay coi `.` là dấu nhóm). "1,234.567 tr" được nhận = 1,234,567,000 VNĐ; thêm dòng golden I41.
- G2, gợi ý thứ nhất: "Số đầy đủ (Recommended)". Ba chữ số sau `.` không bỏ được số 0 cuối thì gợi ý thứ nhất là số đầy đủ không đơn vị: "1.234 tr" → "1,234,000" · "1,234 tr"; "1.234 tỷ" → "1,234,000,000" · "1,234 tỷ". Bỏ được số 0 thì như X26 ("1.5 tr"). Thêm một dòng golden (X35).
- Câu lỗi tiếng Anh `fraction` của tiền có cent: "Whole cents (Recommended)": "Amounts must be whole cents."

Dòng golden I41, X35 và câu ADR-0018 §5 viết ở G-02b (#1273), cùng fixture; câu tiếng Anh viết vào `en.ts` và mockup ở G-03b (#1275).

### 11.4 Thứ tự, cổng

- **Cổng:**
  - **G1:** ADR-0018 và phần này. **G2:** golden `so-va-tien-te.md` và khóa `currency` của bảng `settings`. Owner duyệt cả hai ngày 12/11/2026 ("Duyệt G1 và G2"), trong PR của T-418 (#1222).
  - **G3:** mockup (§11.5). **G5:** AI tiếng Việt ở A6 (prompt giữ câu "tại Việt Nam", không báo tiền tệ cho AI: giao diện tiếng Việt chỉ đi với VND); AI tiếng Anh ở A8, với thiết kế G5 riêng (Owner 15/11/2026, §3.6).
  - Không có G4: không thêm dependency nào, kể cả thư viện số hay `Intl` polyfill.
- **Thứ tự Issue code** (§11.7), tất cả sau A1–A5 (đợt 1; A6, A7 ở đợt 2, §10.1), vì A đổi khóa chuỗi và tên trong code:
  1. G-01 → G-02a → G-02b → G-03a → G-03b → G-04 (G-02, G-03 tách a / b, G-05 bỏ: 14/11/2026, §11.7): cơ chế i18n, kiểu tiền và định dạng mới, khóa tiền tệ. Làm trước B, để chuỗi và số tiền mới của B–E viết một lần bằng cách mới.
  2. B → C / F → D → E như §10 bước 3: giữa B và C có Issue dọn sổ DS-3; vỏ app và DS-2 đứng trước B, DS-4 sau E.
  3. G-06 … G-11 sau E và DS-4 (§10 bước 3; Owner duyệt G1 ngày 12/11/2026): bộ mẫu tiếng Anh, ngày tiếng Anh, wizard và thiết lập lại (sau mockup), gom chuỗi.
  4. G-12 … G-16 (các lượt dịch) làm cuối, sau E, vì B–E còn thêm chuỗi. Issue dịch cuối mới mở lựa chọn English trong Cài đặt.
  5. Từ 13/12/2026 (ra Issue đợt 7, §10.1, §11.7): G-06a → G-06b → G-07 → G-10 → G-08a → G-08b → G-08c → G-09a → G-09b → G-12 → G-13 → G-14a → G-14b → G-15 → G-16a, sau DS-4 và T-547, T-548; HD1 sau G-16a; G-16b (mục "Ngôn ngữ / Language", mở lựa chọn English) sau HD1 và A8. G-11 bỏ.
- Golden D (Forecast) và mockup đợt c–e viết số theo luật mới. Đợt b (T-417, #1223) đã vẽ theo luật mới ("1.38 tỷ", "16.7%", "3,000,000 VNĐ" trong `search-rm-team.html`).

### 11.5 Mockup G3

Ghép với đợt f (T-425 #1250): `docs/design/mockups/ngon-ngu-tien-te.html`, **Owner duyệt G3 ngày 13/11/2026** (14 điểm ở mục `#ask` của mockup; câu trả lời ở §8, gạch "G3 đợt f"; phụ lục đợt f của ADR-0018). Các chỗ ADR-0018 để lại cho mockup vậy là đã chốt: chỗ đặt Tiền tệ và nút "Thiết lập lại từ đầu" (mục Dữ liệu), hình gợi ý dưới ô nhập (viên bấm được), câu lỗi của ô tiền, câu hướng dẫn của ô tiền EUR (luôn hiện dưới ô), danh sách chỗ rộng dùng tên tháng. Mockup gồm:

- wizard (ngôn ngữ → tiền tệ → nguồn dữ liệu, kèm trạng thái lỗi khi file backup khác tiền tệ);
- Cài đặt: Ngôn ngữ, Tiền tệ chỉ xem, nút Thiết lập lại từ đầu; hộp xác nhận thiết lập lại;
- ô nhập tiền có chữ mẫu và gợi ý cách gõ đúng;
- câu hướng dẫn cách nhập của ô tiền EUR (Owner chốt 12/11, §11.3 dưới bảng; vd. `,` ngăn hàng nghìn, `.` cho phần lẻ, "1,500.00"): câu chữ, vị trí, lúc hiện; làm ở Issue G-08 (§11.7);
- một hai màn tiếng Anh với VND và với USD;
- đổi số của đợt a (`components.html`, `app-shell.html`) theo luật mới.

### 11.6 Bảng thuật ngữ tiếng Anh (Owner duyệt 12/11/2026)

Danh sách đầy đủ các thuật ngữ của giao diện, theo nhóm (Owner 12/11: "Anh cần list đầy đủ các thuật ngữ để kiểm tra lại"). Owner sửa bốn từ (ghi "Owner 12/11" ở cột Ghi chú), rồi: "Còn lại duyệt".

- Cột Tiếng Việt là chữ đang có trong app (`apps/desktop/src/i18n/vi.ts`), cộng chữ của các phần B–G chưa code. Chữ "RE" của app viết thành "RM" theo phần A.
- Câu chữ dài (câu hướng dẫn, câu lỗi) dịch ở các lượt dịch, theo đúng các từ dưới đây.
- Bảng vào `CONTEXT.md` cùng Issue G-01.

**Giữ nguyên ở cả hai ngôn ngữ:** Heritas L-CRM, FYP, KYC, KYC Intelligence, N1–N4, RM, TL, IS, BD, BDM, MTD, KPI, AUM, AI, Forecast, Case size, Team, Kanban, Trigger, Excel, ChatGPT, OpenCode, WorkBuddy.

**RF:** tiếng Việt vẫn viết "RF"; English viết "Referral" (Owner 12/11). Owner giải thích: "RF là chỉ đích danh chỉ số chuyển RF: nghĩa là IS got referred from RM. RM đã khơi gợi nhu cầu thành công, phối hợp với IS để trình bày giải pháp (tương ứng với chuyển lên N2)". Định nghĩa chỉ số không đổi (ADR-0007). Trigger "Giới thiệu từ KH" ("Customer referral") là nghĩa khác: KH giới thiệu một KH mới.

**Chữ "Hủy" có ba nghĩa, tiếng Anh tách ra:** nút đóng hộp thoại "Cancel"; lịch hẹn bị hủy "Cancelled"; hủy hợp đồng "Cancel policy", HĐ đã hủy "Cancelled".

**Chữ "Dự kiến" có hai nghĩa:** trạng thái lịch hẹn "Scheduled"; số tiền dự kiến của Forecast "Forecast" / "Expected".

Điều hướng và vỏ app:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Tổng quan | Overview | |
| Forecast | Forecast | phần D |
| Báo cáo | Reports | |
| Lịch hẹn | Appointments | tên màn |
| Khách hàng | Customers | tên màn |
| Hồ sơ khách hàng | Customer profile | |
| Team & nhân sự | Team management | Owner 12/11 |
| Cài đặt | Settings | |
| Quản lý | Manage | nhóm trên thanh bên |
| Ô lệnh (⌘K / Ctrl+K) | Command bar | đợt b |
| Lưu ý | Heads-up | đợt b, ý 11; Owner đổi tên từ "Lúc này" ở G3 đợt b (§8, điểm 3) |
| Che tên KH | Hide names | đợt a |
| Đã lưu / Đang lưu | Saved / Saving | trạng thái lưu ở chân thanh bên |

Góc nhìn và kỳ:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Góc nhìn | View | |
| Toàn bộ | All | |
| Cả team {team} | All of {team} | |
| Kỳ thống kê | Period | |
| Loại kỳ | Period type | |
| Ngày / Tuần / Tháng / Năm / Tùy chọn | Day / Week / Month / Year / Custom | |
| Kỳ trước / Kỳ sau | Previous period / Next period | |
| Hôm nay | Today | |
| Từ ngày / Đến ngày | From / To | |
| So với kỳ trước | vs. previous period | |
| T2 … CN | Mon … Sun | tên thứ ngắn |
| Thứ Hai … Chủ Nhật | Monday … Sunday | tên thứ dài |
| Tháng 11/2026 | November 2026 | golden Y10 |

Người và team:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Nhân sự | Staff | Owner 12/11 |
| Vai trò | Role | |
| RM phụ trách | Assigned RM | |
| Người phối hợp | Coordinator | TL / IS / BD / BDM |
| Người đánh giá kết quả | Outcome reviewer | |
| + Team / + Thêm TL | + Team / + Add TL | |
| Màu, icon của team | Team colour, team icon | ý 33 |
| Thao tác | Actions | cột bảng |
| Tìm RM | Find RM | phần C |
| KH của RM | RM's customers | phần C |

Khách hàng:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Khách hàng (KH) | Customer | |
| Mã KH | Customer ID | |
| Họ tên | Full name | |
| Ngày sinh | Date of birth | |
| Giới tính: Nam / Nữ | Gender: Male / Female | |
| Nhóm | Stage | N4 → N1 |
| Tạm hoãn | On hold | |
| Mất cơ hội | Lost opportunity | Owner 12/11 |
| Mở lại | Reopen | |
| KH đang mở / đã đóng | Open / closed customers | |
| Đã có HĐ | Has policy | nhãn KH |
| Từ ngày | Since | cột bảng KH |
| Cách xem: Kanban / Bảng | View as: Kanban / Table | |
| Chuyển nhóm | Stage change | |
| Sửa tay | Manual change | đổi nhóm ngoài cuộc gặp |
| Lần gặp gần nhất | Last met | |
| Lịch hẹn sắp tới | Upcoming appointments | |
| Tìm KH | Find customer | phần C |

Lịch hẹn:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Lịch hẹn | Appointment | |
| Lịch hẹn mới / Tạo lịch hẹn | New appointment / Create appointment | |
| Dự kiến | Scheduled | trạng thái |
| Đã gặp | Met | trạng thái |
| Dời lịch | Rescheduled | trạng thái; nút "Reschedule" |
| Hủy | Cancelled | trạng thái |
| Không đến | No-show | trạng thái |
| Giới thiệu từ KH | Customer referral | loại trigger |
| Đáo hạn tài sản | Asset maturity | loại trigger |
| Hội thảo / sự kiện | Seminar / event | loại trigger |
| Sinh nhật, dịp đặc biệt | Birthday / special occasion | loại trigger |
| Khác | Other | loại trigger |
| Mô tả trigger | Trigger note | |
| Kết quả cuộc gặp | Meeting outcome | |
| Nhóm sau cuộc gặp | Stage after meeting | |
| Giữ nguyên | Keep | |
| Việc tiếp theo | Next step | |
| Ghi chú cuộc gặp | Meeting note | |
| Hẹn lần tiếp theo | Book next appointment | |
| Các lần hẹn trước | Past appointments | |
| Lần gặp thứ {n} | Meeting {n} | |
| Chưa ghi kết quả | Outcome not recorded | |
| Tính RF / Không tính RF | Counts as referral / Not a referral | Owner 12/11: "RF: referal" |

Hợp đồng và chỉ số:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Hợp đồng (HĐ) | Policy | |
| Đã nộp / Đã phát hành / Đã hủy | Submitted / Issued / Cancelled | trạng thái HĐ |
| Hủy HĐ / Bỏ hủy | Cancel policy / Undo cancellation | phần B |
| Ngày nộp / Ngày phát hành / Ngày hủy | Submission date / Issue date / Cancellation date | |
| FYP nộp / FYP phát hành / FYP hủy | Submitted FYP / Issued FYP / Cancelled FYP | |
| HĐ nộp / HĐ phát hành / HĐ hủy | Policies submitted / Policies issued / Policies cancelled | |
| Tổng số HĐ | Total policies | Owner 10/11 |
| Doanh số | Total FYP | Owner 10/11 |
| Case size | Case size | |
| Case size dự kiến | Expected case size | |
| Chuyển RF | Referrals | Owner 12/11; Tỷ lệ chốt = HĐ phát hành ÷ Referrals |
| Tỷ lệ chốt | Close rate | |
| Tỷ lệ hủy | Cancellation rate | phần B |
| Chỉ số của kỳ | Period metrics | |

Forecast và mục tiêu (phần D):

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Forecast tuần / Forecast tháng | Weekly forecast / Monthly forecast | |
| Dự kiến | Forecast | số tiền |
| Đã đạt | Achieved | |
| KPI tháng (mục tiêu doanh số) | Monthly target (KPI) | |
| Về đích | Progress to target | |
| Còn thiếu | Remaining | |
| Nhịp cần mỗi tuần | Needed per week | |
| Thiếu case size | Missing case size | |

Báo cáo (phần E):

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Bản tin | Briefing | |
| Điểm nhấn | Highlights | |
| Xu hướng | Trends | ý 35 |
| Bảng báo cáo | Report tables | |
| Theo team / Theo RM | By team / By RM | |
| Mốc | Interval | cột: ngày / tuần trong kỳ |
| Tổng | Total | |
| Xuất Excel | Export to Excel | |
| In | Print | |

KYC:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Dữ kiện KYC | KYC facts | |
| Ghi chú KYC | KYC note | |
| Hạng mục | Category | |
| Trường / Trường chính / Trường cốt lõi | Field / Key field / Core field | |
| Cổng KYC | KYC gate | |
| Phiên bản KYC | KYC version | |
| Thay đổi quan trọng | Material change | |
| Mâu thuẫn / Đánh dấu mâu thuẫn | Conflict / Mark as conflict | |
| Còn hiệu lực / Đã bị thay thế | Active / Superseded | trạng thái dữ kiện |
| Cần chăm sóc, KYC thêm thông tin khách hàng | Needs care: gather more KYC | thông điệp của cổng |
| Danh tính / tuổi | Identity / age | hạng mục |
| Gia đình | Family | hạng mục |
| Nghề nghiệp / nguồn thu | Occupation / income | hạng mục |
| Tài sản / AUM | Assets / AUM | hạng mục |
| Mục tiêu & mốc thời gian | Goals & timeline | hạng mục |
| Khẩu vị rủi ro | Risk appetite | hạng mục |
| Bảo vệ hiện có | Existing protection | hạng mục |
| Mối quan tâm | Concerns | hạng mục |
| Năm sinh | Birth year | trường |
| Giới tính | Gender | trường |
| Nơi sinh sống | Residence | trường |
| Tình trạng hôn nhân | Marital status | trường |
| Số con | Number of children | trường |
| Người phụ thuộc | Dependents | trường |
| Nghề nghiệp | Occupation | trường |
| Thu nhập năm | Annual income | trường |
| Nguồn thu | Income sources | trường |
| Tổng tài sản | Total assets | trường |
| Phân bổ tài sản | Asset allocation | trường |
| Nợ phải trả | Liabilities | trường |
| Mục tiêu chính | Primary goal | trường |
| Mốc thời gian mục tiêu | Goal horizon | trường |
| Mục tiêu khác | Other goals | trường |
| Khẩu vị rủi ro | Risk appetite | trường |
| Kinh nghiệm đầu tư | Investment experience | trường |
| Đã có bảo vệ | Has protection | trường |
| Chi tiết bảo vệ | Protection details | trường |
| Mối quan tâm chính | Main concern | trường |
| Mối quan tâm khác | Other concerns | trường |

AI:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Phân tích / Phân tích lại | Analyze / Re-analyze | |
| Lịch sử phân tích | Analysis history | |
| Lần phân tích bị loại | Rejected analysis | |
| AI trích xuất | AI extraction | |
| Nhà cung cấp | Provider | |
| Model | Model | |
| Mức suy luận: Mặc định / Thấp / Vừa / Cao | Reasoning: Default / Low / Medium / High | |
| Key AI | API key | |
| Chép prompt / Dán câu trả lời | Copy prompt / Paste answer | ChatGPT web, WorkBuddy |

Cài đặt, dữ liệu, Thùng rác:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Dữ liệu | Data | |
| Xuất backup / Nhập backup | Export backup / Import backup | |
| Nạp lại dữ liệu giả lập | Reload sample data | |
| Thư mục dữ liệu | Data folder | |
| Thùng rác | Trash | |
| Khôi phục | Restore | |
| Dọn sạch Thùng rác | Empty Trash | |
| Ngôn ngữ / Language | Language | phần G |
| Tiền tệ | Currency | phần G |
| Thiết lập ban đầu | Setup | phần G |
| Thiết lập lại từ đầu | Start over | phần G |
| Trắng / Dữ liệu mẫu / File backup | Start empty / Sample data / From a backup file | nguồn dữ liệu của wizard |

Nút và chữ chung:

| Tiếng Việt | English (đề xuất) | Ghi chú |
|---|---|---|
| Lưu / Sửa / Xóa / Đóng | Save / Edit / Delete / Close | |
| Hủy | Cancel | nút đóng hộp thoại |
| Thêm | Add | |
| Không bắt buộc | Optional | |
| Hiện thêm / Đã hiện hết | Show more / All shown | chân bảng dài |

### 11.7 Bảng Issue

Tên Issue viết "G-" và hai chữ số (G-01 … G-16; Owner chọn 12/11/2026), để khỏi lẫn với tên cổng G1–G8: "Bị chặn bởi: G-04" là Issue, không phải cổng G4.

Khi ra Issue đợt 1 (14/11/2026), G-01 … G-04 đã tạo (số Issue ở cột đầu). Owner chọn "Tách cả hai (Recommended)" cho cỡ Issue: G-02 → G-02a (định dạng) và G-02b (đọc ô nhập, gợi ý); G-03 → G-03a (app hiện số theo dấu mới) và G-03b (ô nhập mới). G-05 bỏ (dòng của nó).

Khi ra Issue đợt 7 (13/12/2026), G-06 … G-16 đã tạo, thành 16 dòng có số Issue (Owner chọn "Duyệt 19 Issue (khuyên)", §10.1): G-06, G-09, G-14, G-16 tách đôi, G-08 tách ba theo trần cỡ; G-11 bỏ (dòng của nó); mục "Ngôn ngữ / Language" của Cài đặt chuyển từ G-09 sang G-16b (Claude quyết khi viết Issue, §10.1). Cột "Bị chặn bởi" của các dòng đó ghi cổng thật, lấy từ thân Issue; "Mục sổ" là số mục sổ @`e97fff55` sau khi Claude chia lại (bảng ở thân #1807, §12.2); nhãn PR và chỗ Owner thử ở review: dòng đợt 7 của §10.1.

| Issue | Nội dung | Rủi ro | Bị chặn bởi |
|---|---|---|---|
| G-01 (#1271) | Cơ chế i18n hai ngôn ngữ: `t()` theo ngôn ngữ, lưu theo máy, tải lại khi đổi, số nhiều tiếng Anh, `en.ts` dịch dần với test liệt kê khóa thiếu (chưa cho chọn English); thuật ngữ vào `CONTEXT.md`. Luật i18n ở `.claude/rules/i18n-ui.md` và dòng i18n của `CLAUDE.md` (rào "không tự sửa" của `auto-issues`) không ở đây: AG-rào (§10.1) | med | A4 |
| G-02a (#1272) | `domain`: kiểu tiền chung, bảng tiền tệ, định dạng đầy đủ / gọn / chênh lệch, số đếm / phần trăm / cỡ file theo dấu mới; fixture của golden `so-va-tien-te.md` §1–§5. Chỉ thêm: app dùng hàm cũ tới G-03a | med | A4 |
| G-02b (#1273) | `domain`: đọc ô nhập chặt kèm gợi ý; fixture của golden §6, cùng hai dòng I41, X35 và câu ADR-0018 §5 mà Owner duyệt G2 ngày 14/11/2026 (§11.3). Chỉ thêm: `parseVnd` giữ tới G-03b | med | G-02a |
| G-03a (#1274) | App dùng định dạng mới ở mọi chỗ hiện số ("VNĐ" thay "₫", kể cả tiêu đề cột tiền của file Excel); mọi số viết kiểu Việt của golden `chi-so.md` (phần trăm "66,7%", tiền theo triệu nhóm bằng `.` như "1.500"; số lưu không đổi); e2e đổi chữ; gỡ các hàm định dạng cũ của `domain` | med | G-01, G-02a |
| G-03b (#1275) | Mọi ô nhập tiền đọc bằng hàm của G-02b (chữ mẫu, viên gợi ý dưới ô); các câu dạy cách gõ cũ viết lại theo luật mới; câu lỗi tiếng Anh `fraction` của tiền có cent "Amounts must be whole cents." (§11.3); gỡ `parseVnd`; test giữ chữ số của dữ liệu mẫu theo luật mới (việc của G-05) | med | G-02b, G-03a |
| G-04 (#1276) | Khóa `currency`: migration ghi VND (ngoại lệ có chủ ý của R2-02, ADR-0018 §7), luật nhập backup (khóa, trần theo tiền tệ, `BACKUP_CURRENCY_MISMATCH`), `isFee` / `requireAmount` theo tiền tệ, Nạp lại mang khóa, app truyền tiền tệ vào định dạng | med | G-03b |
| G-05 | Bỏ 14/11/2026 (Claude đề xuất khi viết Issue đợt 1, Owner xác nhận): không có số kiểu cũ trong seed / Mock (chỉ "1–2 tỷ", "1 tỷ"…), nên không có gì để viết lại; test giữ điều đó ở G-03b. Nội dung cũ: dữ liệu mẫu VND viết lại theo dấu mới (seed, AI giả lập) | — | — |
| G-06a · #1808 (T-599) | Bộ dữ liệu mẫu tiếng Anh cho sáu tiền tệ có cent (`packages/db`): `seedDemoData` nhận tiền tệ; VND giữ bộ tiếng Việt, không đổi một dòng dữ liệu; tiền có cent: bộ tiếng Anh cùng cấu trúc bộ VND, một bộ số chung cho sáu tiền tệ, một phần phí có số lẻ cent, seed cố định, DB ghi khóa `currency`. Chưa có phân tích AI mẫu: AI giả lập tiếng Anh thuộc A8 (Owner 13/12/2026, "Chuyển sang A8 (khuyên)"). Mục sổ: 3 | med | — (G-04 đã xong) |
| G-06b · #1809 (T-600) | Nạp lại dữ liệu mẫu giữ tiền tệ của dữ liệu đang mở và nạp bộ mẫu của tiền tệ đó; bản web mở bộ mẫu USD / EUR bằng một tùy chọn chỉ có ở bản web (e2e, `pnpm dev:web`); file e2e English trên dữ liệu USD, kèm hàm tìm chữ tiếng Việt còn sót (`vietnameseTextOn`) cho các lượt dịch. Mục sổ: 1. Nhãn `build-mac` | med | #1808 (G-06a) |
| G-07 · #1810 (T-601) | Ngày tiếng Anh: tên tháng ở chỗ rộng ("Thu 12 Nov 2026", "9 – 15 Nov 2026", "November 2026"), "Nov 2026" ở viên kỳ, tên thứ ngắn Mon … Sun; ô ngày và bảng giữ dd/mm/yyyy; fixture golden §7; dịch 38 khóa ngày / kỳ. Nhãn `build-mac` | low | #1809 (G-06b) |
| G-08a · #1812 (T-603) | Thiết lập ban đầu, phần dữ liệu: exe chưa có file dữ liệu thì vào trạng thái cần thiết lập, không ghi gì tới khi xong; dựng DB theo tiền tệ và nguồn (Trắng / Dữ liệu mẫu / File backup cùng tiền tệ) rồi lưu trong một lần ghi; tùy chọn bản web bật thiết lập cho e2e. Tới G-08b, exe tự hoàn tất với Tiếng Việt, VND, dữ liệu mẫu (hành vi hôm nay). Mục sổ: 4 | med | #1809 (G-06b) |
| G-08b · #1813 (T-604) | Thiết lập ban đầu, ba màn (ngôn ngữ, tiền tệ, dữ liệu) theo mockup `ngon-ngu-tien-te.html` `#wizard`; trạng thái lỗi theo `#states` (file hỏng, backup khác tiền tệ, không ghi được); dữ liệu trắng. Nhãn `build-exe` + `build-mac`; **Owner thử ở review** (exe Windows 11, `.dmg`; Owner 13/12/2026, "G-08b và G-09a (khuyên)") | med | #1812 (G-08a) |
| G-08c · #1814 (T-605) | Ô tiền theo mockup `#money`, `#eur`: câu hướng dẫn cách nhập của ô tiền EUR (§11.5), tên tiền tệ ở cuối ô, hàng viên gợi ý dưới câu lỗi; VND không đơn vị có phần lẻ toàn số 0 vẫn bị từ chối, kèm gợi ý bỏ phần lẻ (Owner 13/12/2026, "Gợi ý bỏ .00 (khuyên)"); nhận "dong" sau số (Owner 13/12/2026, "Nhận thêm "dong" (khuyên)"); sáu dòng golden mới, đoạn `ambiguous` của golden §6.2. Mục sổ: 8. Nhãn `build-mac` | med | #1809 (G-06b) |
| G-09a · #1815 (T-606) | Cài đặt → Dữ liệu: Tiền tệ chỉ xem; nút Thiết lập lại từ đầu (hộp bắt gõ chữ, tự backup, vào thiết lập ban đầu với dải nhắc và nút Quay về dữ liệu đang dùng); hộp 10b có nút "Thiết lập lại từ đầu…"; cột mục Cài đặt theo mockup `#settings`. Mục "Ngôn ngữ / Language" ở G-16b. Mục sổ: 3. Nhãn `build-exe` + `build-mac`; **Owner thử ở review** | med | #1813 (G-08b) |
| G-09b · #1816 (T-607) | Sao lưu và việc chạy nền: trạng thái bận và kết quả xuất backup giữ qua lần đổi mục Cài đặt; thử lại theo trạng thái hiện thời; thông báo nổi khi thử lại bị chặn; nút nhỏ × "Bỏ qua" của viên "Lưu ý" khi viên giữ một việc lỗi (Owner 13/12/2026, "Thêm nút Bỏ qua (khuyên)"; mockup vẽ thêm cùng PR); câu báo "xuất quá 100 MB"; trần backup một chỗ. Mục sổ: 10 (@`7db12b98`: 12, thêm hai mục của review PR #1852). Nhãn `build-mac` | med | #1815 (G-09a) |
| G-10 · #1811 (T-602) | Chữ tiếng Việt app sinh ngoài `vi.ts` theo ngôn ngữ: câu hỏi gợi ý của hạng mục KYC, ghi chú hệ thống KYC và nhãn giới tính, tóm tắt phiên bản KYC; ca test chặn chuỗi tiếng Việt viết cứng ngoài danh sách file được phép. Nhãn `build-mac` | med | #1633 (T-547), #1809 (G-06b) |
| G-11 | Bỏ 13/12/2026 (Claude đề xuất khi viết Issue đợt 7, Owner chọn "Duyệt 19 Issue (khuyên)"): rà @`e97fff55` bằng bộ đọc cú pháp của TypeScript, `apps/desktop/src` và `packages/ui/src` không còn chuỗi tiếng Việt ngoài `vi.ts` / `en.ts`, JSX không còn chữ viết cứng; ba chỗ còn lại ở G-10. Nội dung cũ: Issue thứ hai gom chuỗi tiếng Việt ngoài `vi.ts` về i18n (theo vùng code) | — | — |
| G-12 · #1817 (T-608) | Dịch English: vỏ app (lưu file, đóng cửa sổ, lỗi một màn, lỗi khởi động, bảng dài) và Tổng quan, 97 khóa; chú thích `macos.yml` về ngôn ngữ của menu, một dòng `NT-MAC` (Owner 13/12/2026, "Sửa câu cho đúng (khuyên)"). Mục sổ: 1. Nhãn `build-mac` | low | #1809 (G-06b), #1810 (G-07) |
| G-13 · #1818 (T-609) | Dịch English: Lịch hẹn và các hộp thoại của lịch hẹn, 196 khóa. Mục sổ: 1. Nhãn `build-mac` | low | #1809 (G-06b) |
| G-14a · #1819 (T-610) | Dịch English: Khách hàng, hồ sơ KH, hợp đồng, 170 khóa. Nhãn `build-mac` | low | #1809 (G-06b) |
| G-14b · #1820 (T-611) | Dịch English: KYC, KYC Intelligence (AI) trong hồ sơ KH, 225 khóa. Nhãn `build-mac` | low | #1809 (G-06b), #1811 (G-10) |
| G-15 · #1821 (T-612) | Dịch English: Báo cáo, Team & nhân sự, 96 khóa. Mục sổ: 1. Nhãn `build-mac` | low | #1809 (G-06b) |
| G-16a · #1822 (T-613) | Dịch English: Cài đặt (Dữ liệu, AI, Thùng rác) và các câu lỗi, 316 khóa. Mục sổ: 1. Nhãn `build-mac` | low | #1809 (G-06b), #1816 (G-09b) |
| G-16b · #1824 (T-615) | Issue cuối, mở lựa chọn English: mục "Ngôn ngữ / Language" của Cài đặt (đầu danh sách, hai thẻ, bấm là đổi và tải lại; dữ liệu khác VND thì thẻ Tiếng Việt mờ kèm lý do); chưa đổi được khi còn thay đổi chưa ghi vào file hay còn việc chạy nền, khối báo nêu tên việc (Owner 13/12/2026, "Chặn, nói lý do (khuyên)"); `MISSING_EN` = 0; chụp lại ảnh Cài đặt của hướng dẫn. Mục sổ: 1. Nhãn `build-mac`; chưa `ready-for-agent` | med | #1822 (G-16a), #1823 (HD1), #1825 (A8-TK) và các Issue code của A8 (ghi số khi tạo) |

Ngoài bảng: `numFmt` theo tiền tệ của file Excel làm trong E; AI tiếng Việt làm trong A6 (prompt giữ câu "tại Việt Nam", không báo tiền tệ cho AI), AI tiếng Anh làm trong A8 (Owner 15/11/2026, §3.6), cả AI giả lập với bộ mẫu tiếng Anh và phân tích AI mẫu của bộ đó (Owner 13/12/2026, "Chuyển sang A8 (khuyên)"); ngôn ngữ của gói macOS làm ở một Issue Mac. Mục sổ ghi chú nhãn `[G-03]` về các chuỗi i18n ghi cứng VND hay dạy luật nhập cũ (`apps/desktop/src/i18n/vi.ts`, review PR #1222): G-03 sửa các câu dạy cách gõ; câu lỗi trần theo tiền tệ (`error.AMOUNT_TOO_LARGE`, cần một chỗ điền trần) làm cùng G-04, nơi trần theo tiền tệ. Từ 14/11/2026 mục đó tách ba: câu dạy cách gõ ở G-03b, tiêu đề cột tiền của file Excel ở G-03a, câu lỗi trần ở G-04. Cả phần G ước 16 Issue; từ 14/11/2026 là 17 (G-02, G-03 tách đôi, G-05 bỏ); từ 13/12/2026 là 22 (G-06, G-09, G-14, G-16 tách đôi, G-08 tách ba, G-11 bỏ).

## 12. Sổ ghi chú review: nhãn đích

Mỗi mục OPEN của `docs/state/review-notes.md` mang đúng một **nhãn đích**: `[T-… #…]` (Issue đang mở sẽ sửa mục), một tên ở §12.1 (việc chưa có Issue), hay `[khi sửa file]` (task kế tiếp sửa đúng file đó). Luật ở đầu mục OPEN của sổ và ADR-0001 phụ lục M14, M23.

### 12.1 Tên đích còn dùng

| Tên đích | Việc |
|---|---|
| A8 | AI tiếng Anh, Issue code A8a … A8h (§3.6, §10.1) |
| G-rào | Issue làm tay sau G-16b: các câu "English dịch dần … tới G-16" và "`MISSING_EN`" ở `.claude/rules/i18n-ui.md`, dòng i18n của `CLAUDE.md` gốc (rào "không tự sửa" của `auto-issues`) |
| Mac-8 | Dựng MacBook làm máy dev thứ 3 (§9.3) |
| đóng phase | PR đóng Phase 6: số đo `docs/metrics/phase-6.md`, review đóng phase |
| DS-126, DS-127 | Hai tên dọn sổ cũ còn mục, chờ Owner quyết (đầu mục OPEN của sổ). Không đặt tên DS mới (ADR-0001 M23, luật 7) |

Mọi tên khác (A1 … A7, B, C, D, E, F1, G-01 … G-16a, HD1, VA, Mac-1 … Mac-7b, AG-rào, Mac-rào, DS-1a … DS-125) đã ra Issue hoặc đã khép. Bảng tên → Issue ở §12.2.

### 12.2 Issue dọn sổ đã tạo

Bảng tên đích đầy đủ, bảng DS-… → Issue với số mục từng lần gom, và các đoạn "Sau Issue đợt …" nằm nguyên văn, kèm mục lục, ở `docs/state/archive/spec-phan-hoi-nhan-dich-2026-12-22.md`. Spec không thêm dòng cho Issue dọn sổ mới.

### 12.3 Lưu ý khi viết Issue

Các lưu ý theo bảng ghép ngày 12/11/2026 đều thuộc Issue đã tạo; nguyên văn ở cùng file lưu trữ.
