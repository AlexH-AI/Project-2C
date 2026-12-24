# PR sửa phát hiện (`review-pr` §3.A)

Đọc khi PR đóng Issue có mục "Ngân sách" được điền. "§C", "§4" là mục của `SKILL.md`.

**PR sửa phát hiện** (T-386; kế hoạch deep review `docs/process/deep-review-phase-1-6.md` §L6.10) là PR đóng Issue có mục "Ngân sách": Issue sửa vấn đề deep review `DR6-*` hay ghi chú của sổ. Mục đó trống (form ghi `_No response_`, hay chỉ ghi "Không", "—", "Không áp dụng") hay Issue không có mục đó → bỏ qua đoạn này. Thân PR sửa phát hiện có ba mục, đúng tên:

| Mục của thân PR | Ghi gì | Review kiểm |
|---|---|---|
| "Test đỏ khi gỡ phần sửa" | Lệnh và kết quả: test của PR đỏ khi gỡ phần sửa, xanh khi có. PR chỉ sửa tài liệu ghi "không áp dụng" | Test nêu có trong diff và chạm đúng dòng sửa. Mức high, hay khi nghi: chạy lại ở thư mục tạm hoặc worktree riêng như §C, không sửa worktree review |
| "Quét cùng mẫu" | Lệnh `rg` / probe đã chạy, mọi chỗ cùng mẫu (`path:dòng`), quyết định từng chỗ: đã sửa / không cùng lỗi / để lại + lý do | Chạy lại lệnh ở head. Chỗ lệnh ra mà danh sách không có, chỗ ở mục "Quét cùng mẫu" của Issue mà danh sách không có, chỗ "đã sửa" mà diff không sửa → không khớp |
| "Cỡ so ngân sách" | Dòng sản phẩm / dòng test thực tế so với ngân sách của Issue | Tự tính ở head như dưới, so với số của thân PR |

- Thiếu một mục, hay mục ghi mà không khớp diff → **chặn**, loại (a) hay (c).
- **Cỡ** = dòng thêm + xóa của `git diff --numstat -M origin/<baseRefName>...<headRefOid>`, mỗi file xếp bằng `classifyFile` của `tools/size-report-core.mjs` (như §L6.3 của kế hoạch): `product` là dòng sản phẩm, `test` là dòng test. File sinh tự động và file `classifyFile` không đếm (`docs/**`, `*.md`, `.json`…) không tính. Ngân sách là một khoảng thì lấy cận trên. Ba chỗ lệnh không tự làm, tính tay theo cùng cách:
  - file Rust: `numstat` chỉ cho một tổng mỗi file, `classifyFile` xếp mọi `.rs` là `product`. Tách theo hunk của `git diff -M origin/<baseRefName>...<headRefOid> -- <file>.rs`: dòng đổi nằm trong khối `#[cfg(test)]` là dòng test, còn lại là dòng sản phẩm;
  - file đổi tên: `numstat` in dạng `dir/{a.ts => b.ts}`, chuỗi đó `classifyFile` không xếp được (trả `null`). Lấy đường dẫn mới (`dir/b.ts`) rồi xếp;
  - ngân sách thiếu số của một loại, hay số đó bằng 0: không so 1,5 lần cho loại đó, chỉ ghi số thực tế.
- Dòng sản phẩm vượt 1,5 lần ngân sách sản phẩm, hay dòng test vượt 1,5 lần ngân sách test (loại có ngân sách, như trên) → **chặn**, nên `REVIEW: CHANGES`; trừ khi thân PR trích câu Owner đồng ý, nguyên văn, có ngày. Comment ghi số thực tế, ngân sách và tỉ lệ của cả hai.
