# Spec Phase 6 — Phản hồi dùng thử exe `5215b2e` (G1)

- **Trạng thái (22/12/2026):** nội dung mọi phần đã chốt; Issue code đã tạo và đóng, trừ A8, G-16b và Mac-8 (§10.1).
  - **Owner duyệt:** cách chia A–F và thứ tự (G1, 10/11/2026) · A (§3; G2, G3 cho phần đổi tên, đổi nhãn; chữ prompt ở PR của A6) · B (golden B, G2 13/11, T-421; hộp hủy HĐ, G3 13/11, T-425) · C (G3 đợt b 12/11, T-417) · D (D-a … D-f 11/11; golden D và mockup, G2, G3 13/11, T-423) · Tổng quan (G3 đợt c 13/11, T-422) · E (G3 13/11, T-424) · F (G3 đợt a) · G (ADR-0018 và golden, G1, G2 12/11, T-418; mockup, G3 13/11, T-425) · chuyển động (G3 đợt g 14/11, T-426) · các bảng Issue (G1 14/11, T-427) · macOS (ADR-0019, 12/11) · thiết kế A8 (G5 13/12, T-616).
  - **Các bảng Issue** ở §3.6, §4.6, §6.3, §7.1, §7.2, §8.1, §9.3, §11.7 viết lúc lập kế hoạch. Cột "Nội dung", "Hợp đồng" còn là hợp đồng của phần đó. Tên trước khi tách, số Issue ước lượng, cột "Mục sổ" và cột thứ tự là chữ lúc viết.
- **Soạn:** 10/11/2026, `main` `de9cde7` (code `5215b2e`). Nguồn: phản hồi dùng thử của Owner (§1), HANDOFF bước 0.

## Bảng tra: mục nào ở file nào

Từ T-684 (#2075), mỗi miền một file ở `docs/design/phan-hoi/`, chữ và số mục giữ nguyên. Chỗ nào ghi "spec Phase 6 phản hồi §…" thì tìm ở bảng này; task chỉ đọc file của miền mình.

| Mục | Nội dung | File |
|---|---|---|
| §1, §2 | Phản hồi của Owner; phạm vi, thứ tự, cổng | file này |
| §3 (3.1–3.6) | A: đổi RE → RM, bảng Issue A1 … A8 | `phan-hoi/a-doi-ten-rm.md` |
| §4 (4.1–4.6) | B: HĐ hủy, tỷ lệ hủy | `phan-hoi/b-huy-hd.md` |
| §5 | C: tìm KH, tìm RM, danh sách KH của RM | `phan-hoi/c-tim-kiem.md` |
| §6 (6.1–6.3) | D: Forecast, D-a … D-f | `phan-hoi/d-forecast.md` |
| §7.1 | E: Báo cáo trên app và file Excel | `phan-hoi/e-bao-cao.md` |
| §7.2 | F: icon cho Cài đặt | `phan-hoi/vo-app.md` |
| §8, các điểm `#ask`, danh sách ý đã chọn | Vòng ý tưởng UI/UX | `phan-hoi/vong-y-tuong.md` |
| §8, gạch "Mục tiêu doanh số (ý 32)" | KPI tháng của team | `phan-hoi/d-forecast.md` |
| §8, gạch "Bộ luật Điểm nhấn" | Câu điểm nhấn của Tổng quan, Bản tin | `phan-hoi/tong-quan.md` |
| §8, "Mockup đợt a", "G3 đợt a" | Vỏ app, bảng thành phần | `phan-hoi/vo-app.md` |
| §8, "đợt b" | Tìm kiếm, Team & nhân sự, trang RM | `phan-hoi/c-tim-kiem.md` |
| §8, "đợt c" | Tổng quan | `phan-hoi/tong-quan.md` |
| §8, "đợt d" | Forecast | `phan-hoi/d-forecast.md` |
| §8, "đợt e" | Báo cáo, Excel | `phan-hoi/e-bao-cao.md` |
| §8, "đợt f" | Hộp hủy HĐ; thiết lập ban đầu, ngôn ngữ, tiền tệ | `phan-hoi/b-huy-hd.md` |
| §8, "đợt g" | Chuyển động | `phan-hoi/vo-app.md` |
| §8.1 | Bảng Issue của vỏ app (VA…, HD1) | `phan-hoi/vo-app.md` |
| §9 (9.1–9.4) | Bản macOS | `phan-hoi/ban-mac.md` |
| §10 (10.1) | Thứ tự của cả đợt, việc còn lại | file này |
| §11 (11.1–11.7) | G: song ngữ, tiền tệ, bảng thuật ngữ | `phan-hoi/g-song-ngu-tien-te.md` |
| §12 (12.1–12.3) | Nhãn đích của sổ ghi chú | file này |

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

## 10. Thứ tự của cả đợt

1. Vòng ý tưởng UI/UX (§8), thử bản macOS (§9.3 bước 1), mockup G3 đợt a–g, golden B, D và ADR-0018, ADR-0019: xong ngày 14/11/2026.
2. Issue code đợt 1 … 7 và các lần gom sổ tới 22/12/2026: đã tạo; đợt 7 xong ngày 19/12/2026. Nhật ký ở §10.1.
3. Việc còn lại: bảng ở §10.1.
4. Nghiệm thu bản mới trên Windows và Mac (phát hành cùng lúc) → đóng phase → G7 → phát hành v1.0 cho cả hai.

### 10.1 Lịch chạy: việc còn lại

Nhật ký các đợt 1 … 7 (câu trả lời của Owner khi ra Issue, bảng hàng đợi, model từng đợt, các lần gom sổ) nằm nguyên văn, kèm mục lục, ở `docs/state/archive/spec-phan-hoi-lich-dot-2026-12-22.md`. Chỗ nào ghi "§10.1, đoạn …" hay "đợt N" thì đọc ở đó. Spec không ghi thêm nhật ký đợt (ADR-0001 phụ lục M23): thứ tự đang chạy ở HANDOFF, câu trả lời của Owner ở comment của Issue.

| Việc | Trạng thái ngày 23/12/2026 | Đọc |
|---|---|---|
| A8: AI tiếng Anh | Owner duyệt G5 ngày 13/12/2026; Issue code đã tạo: A8-rào #2053 (làm tay) → A8a … A8g #2054 … #2060 → A8h #2061 (làm tay, G4) | §3.6; `docs/design/phase-6-ai-tieng-anh.md` §8 |
| G-16b · #1824: mở lựa chọn English | sau A8 | §11.7 |
| G-rào: câu "dịch dần" ở `.claude/rules/i18n-ui.md` và `CLAUDE.md` gốc | Issue làm tay, tạo khi G-16b sắp chạy | §12.1 |
| Mac-8: MacBook làm máy dev thứ 3 | khi Owner bảo dựng máy | §9.3 |
| Câu báo khi file backup quá trần | Issue tạo khi Owner bảo, trước G7 | ADR-0020 quyết định 2 |
| Câu đọc hẹp ở `packages/db` khi mở lại app | Issue tạo khi Owner bảo, trước G7 | `docs/metrics/phase-6.md`, mục "Mở lại sau khi bỏ "Hiện" ở màn đầu" |

Hai luật còn dùng khi ra Issue:

- **Issue tạo theo đợt**, khi Owner bảo, để Issue sau đọc được code của đợt trước.
- **Một pipeline một lúc.** Việc làm tay chạy song song pipeline được, ở worktree riêng, không ở checkout chính.

## 12. Sổ ghi chú review: nhãn đích

Mỗi mục OPEN của `docs/state/review-notes.md` mang đúng một **nhãn đích**: `[T-… #…]` (Issue đang mở sẽ sửa mục), một tên ở §12.1 (việc chưa có Issue), hay `[khi sửa file]` (task kế tiếp sửa đúng file đó). Luật ở đầu mục OPEN của sổ và ADR-0001 phụ lục M14, M23.

### 12.1 Tên đích còn dùng

| Tên đích | Việc |
|---|---|
| G-rào | Issue làm tay sau G-16b: các câu "English dịch dần … tới G-16" và "`MISSING_EN`" ở `.claude/rules/i18n-ui.md`, dòng i18n của `CLAUDE.md` gốc (rào "không tự sửa" của `auto-issues`) |
| Mac-8 | Dựng MacBook làm máy dev thứ 3 (§9.3) |
| đóng phase | PR đóng Phase 6: số đo `docs/metrics/phase-6.md`, review đóng phase |

Mọi tên khác (A1 … A8, B, C, D, E, F1, G-01 … G-16a, HD1, VA, Mac-1 … Mac-7b, AG-rào, Mac-rào, DS-1a … DS-127) đã ra Issue hoặc đã khép. Bảng tên → Issue ở §12.2; A8 là #2053 … #2061, DS-126 là #2043, DS-127 là #2044.

### 12.2 Issue dọn sổ đã tạo

Bảng tên đích đầy đủ, bảng DS-… → Issue với số mục từng lần gom, và các đoạn "Sau Issue đợt …" nằm nguyên văn, kèm mục lục, ở `docs/state/archive/spec-phan-hoi-nhan-dich-2026-12-22.md`. Spec không thêm dòng cho Issue dọn sổ mới.

### 12.3 Lưu ý khi viết Issue

Các lưu ý theo bảng ghép ngày 12/11/2026 đều thuộc Issue đã tạo; nguyên văn ở cùng file lưu trữ.
