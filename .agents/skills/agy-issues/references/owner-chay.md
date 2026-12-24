# Owner chạy pipeline `agy-issues`

Đọc khi Owner chuẩn bị một đợt, hỏi cách chạy, hay muốn chạy tiếp sau khi dừng.

1. Dựng máy một lần theo `docs/setup/agy-issues.md` và `docs/setup/gpt-review.md` (cài `agy` và `@openai/codex` bản gốc ≥ 0.175.0, đăng nhập `gh`, `agy` và ChatGPT/Codex; đặt `model` / `model_reasoning_effort` ở `~\.codex\config.toml`, vd. `gpt-6.3-astra` / `medium`, M1; cấu hình Antigravity chế độ tự động `auto-proceed` và không chặn lệnh ngoài workspace cho phiên điều phối, bật System Notifications trong Settings để nhận báo khi cần hỏi anh).
2. Mở một conversation Antigravity mới với model Owner chọn (Neon/Helium, M1) ở `C:\workspace\Project-2C`. Checkout chính sạch và ở `main` (hoặc đang ở nhánh PR dở của chính `agy-issues` nếu chạy tiếp); không có phiên Claude hay phiên nào khác chạy ở checkout chính hoặc `C:\workspace\Project-2C-review`.
3. Gõ đúng một câu:

   ```text
   /goal Dùng skill agy-issues chạy hàng đợi Issue. Điều kiện xong: ở cuối một lượt, Neon tự in dòng "AUTO: XONG" ngay sau bảng tóm tắt các PR đã merge trong đợt, hoặc dòng "AUTO: DỪNG — " kèm lý do cụ thể. Chữ mẫu trong file skill không tính.
   ```

   - **Chọn hàng đợi cụ thể:** thêm `Hàng đợi: #a #b #c.` vào câu trên.
   - **Chạy tiếp sau khi dừng** (hoặc khi `/goal` dừng sớm, hoặc mở conversation điều phối mới sau khi bị ngắt): để nguyên nhánh PR dở ở checkout chính (nếu đang giữa một PR) và `C:\workspace\agy-issues\state.json`, rồi gõ lại đúng câu `/goal …` ở trên (kèm lại `Hàng đợi: …` nếu anh muốn giữ đúng danh sách cũ hoặc đổi danh sách).
