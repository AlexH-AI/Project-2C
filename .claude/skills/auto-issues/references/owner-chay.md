# Owner chạy pipeline `auto-issues`

Đọc khi Owner chuẩn bị một đợt, hỏi cách chạy, hay muốn chạy tiếp sau khi dừng. "§1", "§5" là mục của `SKILL.md`.

1. Lưu trữ các phiên con cũ: `coding-ses`, `review-ses`, `docs-ses`, và `coding-ses1`, `coding-ses2`, `review-1`, `review-2` của các đợt trước M18 nếu còn. Pipeline tự mở 3 phiên con mới, vì app chỉ cho `/clear` phiên do chính phiên điều phối mở.
2. Mở một phiên mới ở `C:\workspace\Project-2C`, chế độ quyền **auto**; phiên con theo chế độ của phiên này. Checkout chính phải sạch và ở `main`. Trong lúc pipeline chạy, không phiên nào khác làm ở checkout chính hay ở worktree review `Project-2C-review`. Chỉ chạy ở máy đã dựng cả Neon theo `docs/setup/neon-review.md` (M17) lẫn Codex theo `docs/setup/gpt-review.md` (M20 "Máy"; Home PC), không chạy ở máy chưa dựng.
3. Gõ đúng một dòng:

   ```text
   /goal Dùng skill auto-issues chạy hàng đợi Issue. Điều kiện xong: ở cuối một lượt, Claude tự in dòng "AUTO: XONG" ngay sau bảng tóm tắt các PR đã merge trong đợt, hoặc dòng "AUTO: DỪNG — " kèm lý do cụ thể. Chữ mẫu trong file skill không tính.
   ```

   Muốn chọn Issue thì thêm "Hàng đợi: #932 #933." vào câu. Muốn GPT làm người review thứ hai từ đầu đợt (M20) thì thêm "Người review thứ hai: GPT." vào câu.
4. Theo dõi bằng cách mở phiên con trong sidebar. Pipeline hỏi anh bằng thông báo đẩy và câu hỏi trong phiên điều phối. Đừng ghim phiên con, và đừng để nó mở trên màn hình lúc nó sắp nhận việc mới: app không cho `/clear` phiên đang mở, và mỗi loại việc chỉ có một phiên nên pipeline dừng hỏi anh.
5. Chạy tiếp sau khi dừng, hoặc khi `/goal` dừng sớm vì đọc nhầm dòng mốc: gõ lại `/goal …` **trong cùng phiên điều phối**. Pipeline dừng giữa một PR thì checkout chính còn ở nhánh của PR đó: để nguyên, kiểm đầu nhận nhánh này (§1). Không chạy tiếp mà làm tay PR đó: §5, "PR của pipeline làm tay".
