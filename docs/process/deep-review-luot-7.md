# Deep review lượt 7 — kế hoạch (trước nghiệm thu v1.0)

- **Trạng thái:** Owner duyệt G1 ngày 26/12/2026 (T-697 #2118). Luật: ADR-0001 phụ lục M26. Lời Owner: các comment "Quyết định Owner (26/12/2026)" ở #2118.
- **Tự đủ:** lượt 1–6 ở `deep-review-phase-1-6.md` là lịch sử. File này chỉ mượn của nó trục (§4.1) và thước mức (§4.3), đã chép gọn vào Phụ lục A.
- **Vị trí trong lịch phát hành:** lượt 7 → đợt sửa → build Windows và Mac → nghiệm thu đầy đủ một lần → đóng Phase 6 → G7. Lượt 7 là review đóng phase của M16.

## 1. Vì sao cần, soi cái gì

Số đo ở `main` `bf974e64` (code `89a61ea5`), so với SHA ghim lượt 6 `5b1328a` (07/11/2026):

- Code sản phẩm của app: 68.506 dòng, trong đó **35.884 dòng (52%) viết sau lượt 6**. Ở lượt 6, cùng cách đo là 37.950 dòng.
- 202 PR code đã merge; **95 PR chỉ có Claude review**, không có Neon hay GPT (Phụ lục C).
- Luồng thay và lưu dữ liệu còn ra lỗi: #2025, #2043, #2051, #2065, #2067 nối nhau trong ba ngày 22–24/12, phần lớn do review bản sửa trước tìm ra. Từng PR chỉ thấy một đoạn của luồng.

Vì vậy: **code viết sau lượt 6 đọc từng dòng; code cũ chỉ đọc chỗ code mới chạm vào.** DR6-01…212 đã sửa hoặc đã ở sổ, và lượt 6 kiểm lại 34 phần sửa thì cả 34 đều đạt, nên lượt 7 không làm bảng R.

## 2. Ai làm, ở đâu

| Bên | Việc | Chỗ làm | Ai mở phiên |
|---|---|---|---|
| Claude | 8 gói A–H, 3 chủ đề I–K: 11 phiên sạch, hai phiên một lúc | worktree `C:\workspace\Project-2C-review` (A, C, E, G, I, K) và `C:\workspace\Project-2C-review-2` (B, D, F, H, J) | phiên điều phối |
| Neon | 8 gói A–H: 8 cuộc chat, lần lượt | `C:\workspace\dr7-neon\` (M16) | Owner |
| GPT | 8 gói A–H, lần lượt, không ai trả lời giữa chừng | `C:\workspace\dr7-gpt\` | Owner chạy một lệnh (§8) |
| Phiên điều phối (Claude) | chuẩn bị (§6), mở phiên Claude, theo dõi. Không review, không đọc nội dung báo cáo | checkout chính | Owner |
| Phiên tổng hợp (Claude, phiên mới) | kiểm từng phát hiện, kết luận (§9) | checkout chính | Owner |

- Model và mức suy luận do Owner chọn (M1), nêu trong tin nhắn mở đợt; không nêu thì phiên con dùng mặc định của app. GPT lấy `model` và `model_reasoning_effort` của `~\.codex\config.toml`, Owner đặt trước khi chạy. Không ultracode, không Workflow; subagent chỉ khi Owner bật (M8).
- Mọi bên chỉ đọc và chạy lệnh. Ba bên không đọc báo cáo của nhau.
- Trong lượt 7 không chạy `auto-issues`, và không merge PR đổi code, để SHA ghim vẫn là code của `main`.

## 3. Tám gói

"Mới" là dòng thêm từ `5b1328a`, đo bằng script ở Phụ lục B. Chữ gói **không trùng** chữ gói của lượt 1–6.

| Gói | Gồm | Dòng | Mới | Đọc trước |
|---|---|---:|---:|---|
| A. Lõi dữ liệu | `packages/domain`, `packages/db` | 12.340 | 4.009 | `docs/golden/`, ADR-0007, ADR-0018, `phan-hoi/b-huy-hd.md`, `phan-hoi/d-forecast.md` |
| B. File, Rust, thiết lập, Cài đặt, Thùng rác | `src-tauri`, `data`, `setup`, `Settings*`, `trash-view`, hộp khôi phục | 10.969 | 4.199 | ADR-0016, ADR-0019, ADR-0020, spec Phase 6 §4.1, §4.2, `phan-hoi/ban-mac.md`; và các file của `src-tauri` không có trong `files-B.txt`: `capabilities/default.json`, `tauri*.conf.json`, `Info.plist`, `Cargo.toml` |
| C. AI và chữ hai ngôn ngữ | `packages/ai`, file AI của app, `i18n` | 13.113 | 5.697 | `phase-5-ai.md`, `phase-5-prompts.md`, `phase-6-ai-tieng-anh.md`, `CONTEXT.md` (bảng thuật ngữ) |
| D. Bộ thành phần giao diện | `packages/ui` | 5.656 | 4.382 | ADR-0013, mockup `components.html`, `chuyen-dong.html` |
| E. Vỏ app và phần dùng chung | `shell`, file chung của `routes/`, file gốc | 5.434 | 4.569 | `phan-hoi/vo-app.md`, `phan-hoi/c-tim-kiem.md`, mockup `app-shell.html`, `search-rm-team.html` |
| F. Khách hàng, HĐ, lịch hẹn, Team | `routes/{customers,appointments,team}` | 11.161 | 4.384 | `phan-hoi/a-doi-ten-rm.md`, `b-huy-hd.md`, `c-tim-kiem.md` và mockup của màn |
| G. Tổng quan và Forecast | `routes/{overview,forecast}`, `Overview*` | 5.054 | 4.328 | `phan-hoi/tong-quan.md`, `d-forecast.md`, mockup `tong-quan.html`, `forecast.html` |
| H. Báo cáo và Excel | `routes/reports` | 4.779 | 4.316 | `phan-hoi/e-bao-cao.md`, ADR-0011, mockup `bao-cao.html` |

- File `phan-hoi/…`, `phase-…md` ở `docs/design/`; mockup ở `docs/design/mockups/` (mục lục: `README.md` của thư mục đó).
- Ngoài phạm vi: `tools/`, `.github/`, `.claude/`, `.agents/` và tài liệu, vì không nằm trong app. `e2e/` đọc khi cần biết ca nào đã có.
- Gói C lớn hơn vì từ điển chữ (`vi.ts`, `en.ts`) khoảng 5.000 dòng, đọc nhanh hơn code.

## 4. Ba chủ đề (Claude, sau các gói)

Chủ đề chạy app và so kết quả, không đọc code theo file.

**I. Một con số, một kết quả.** Cùng kỳ, cùng góc nhìn thì mỗi chỉ số phải giống nhau ở mọi nơi hiện nó.

- Chỉ số: Doanh số, Tổng số HĐ, HĐ hủy, Tỷ lệ hủy, % KPI tháng, lịch hẹn theo trạng thái, Tỷ lệ chốt, KH theo nhóm, Forecast tuần và tháng.
- Nơi hiện: Tổng quan, Báo cáo (Bản tin, Sổ số, bản in), file Excel, Forecast, trang RM và Team, viên "Lưu ý".
- Cách làm: dựng dữ liệu bằng seed ở ít nhất ba ngày neo (giữa tháng, ngày cuối tháng, tuần vắt qua hai tháng), rồi dùng script so mọi nơi với nhau **và** với một phép tính thứ ba viết thẳng từ bảng thô theo golden. Phủ mọi loại kỳ, ba mức góc nhìn (toàn bộ, team, RM), KH và HĐ trong Thùng rác, HĐ phát hành kỳ này hủy kỳ khác, VNĐ và USD.

**J. Dữ liệu không mất.** Đi hết vòng đời: thiết lập ban đầu → ghi → đóng, mở lại → xuất → nhập → nạp lại → thiết lập lại → Dọn sạch Thùng rác.

- Ở mỗi bước chèn lỗi: hết bộ nhớ, ổ đầy, file bị giữ hay chỉ đọc, tắt cứng giữa lúc ghi, đóng app lúc đang lưu, hai cửa sổ, hai lệnh chồng nhau.
- Điều phải đúng sau mỗi lỗi: mở lại thì dữ liệu là bộ trước lệnh hoặc bộ sau lệnh, đủ, không lẫn; app nói đúng việc đã xảy ra; lệnh ghi kế tiếp chạy được; backup vừa xuất nhập lại được.
- Đọc trước hợp đồng của chuỗi T-647, T-661, T-668, T-670, T-680, T-681 (Issue và PR ở `common\data-chain.md`) rồi xét **cả luồng**, không từng bản sửa.
- Chạy trên exe Windows ở chế độ portable, theo luật riêng ở Phụ lục A.

**K. English và tiền tệ khác VNĐ.** Lựa chọn English mở ngày 25/12/2026 (#1824).

- Đi mọi màn, hộp thoại, trạng thái trống, câu lỗi, thông báo nổi, bản in và file Excel ở English + VNĐ và English + USD, cửa sổ 1.100 và 1.440 px.
- Tìm: chữ tiếng Việt còn sót, số / ngày / tiền sai kiểu, số ít số nhiều, chữ bị cắt hay tràn, tên truy cập sai ngôn ngữ, nghĩa trái bảng thuật ngữ của `CONTEXT.md`, đổi ngôn ngữ khi đang gõ dở hay AI đang chạy.
- Không tính là lỗi: bộ lọc tiếng Anh chặn nhầm vài câu nghiệp vụ (mục ACCEPTED của sổ, Owner 25/12/2026).

## 5. Tiêu chí xong, chốt trước khi chạy

| Vấn đề (mức và trục do phiên tổng hợp chốt) | Hậu quả |
|---|---|
| Critical, High, Medium | Chặn phát hành. Sửa, rồi một phiên sạch review lại **đúng vùng đó** |
| Low ở trục D (dữ liệu), S (an toàn), G (guardrail AI) | Chặn phát hành. Sửa, review PR như thường |
| Low ở trục khác | Vào sổ ghi chú, nhãn `[khi sửa file]`; còn lại lúc đóng phase thì sang ACCEPTED (M23 luật 6) |
| Nit | Không ghi, trừ Nit làm sai `docs/testing/nghiem-thu-v1.md` |

- **Không có lượt 8.** Lượt nào cũng ra thêm lỗi nhỏ, nên "hết lỗi" không phải điều kiện phát hành.
- Còn vấn đề chặn: **CHƯA SẴN SÀNG**. Không còn: **SẴN SÀNG nghiệm thu**, kể cả khi còn Low trong sổ.
- Code vẫn đóng băng (M13, K49): đợt sửa chỉ sửa vấn đề chặn. Rà gọn, gộp, đổi tên để sau v1.0.

## 6. Chuẩn bị (phiên điều phối)

Điều kiện: PR kế hoạch này và PR #2117 đã merge; không PR code nào mở; `auto-issues` không chạy.

0. **Issue của lượt 7:** tạo `T-xxx: Lượt 7 deep review — chuẩn bị, chạy, tổng hợp` (`type:task`, `risk:low`, `gate`, milestone của phase). Tiến độ và comment "Thử nhanh" ghi ở đó; PR tổng hợp đóng nó.
1. **Ghim SHA:** `git rev-parse origin/main`, đủ 40 ký tự. Kiểm `git diff --stat 89a61ea5 <SHA> -- apps packages e2e` rỗng. Không rỗng thì CI của commit code mới nhất phải xanh và dùng artifact của commit đó.
2. **Thư mục:** tạo `C:\workspace\dr7\{common,claude}`, `C:\workspace\dr7-neon\{common,neon}`, `C:\workspace\dr7-gpt\{common,out}`; `C:\workspace\dr7-gpt-own\` (log và thư mục git của GPT, ngoài chỗ GPT ghi được). Có sẵn thì dừng, báo Owner.
3. **Worktree của Claude:** hai worktree review phải sạch; `git fetch`, `git checkout --detach <SHA>`, `pnpm install --frozen-lockfile`.
4. **Repo của Neon và của GPT** (`dr7-neon\code`, `dr7-gpt\code`), làm như nhau: `git clone --no-local --single-branch --branch main C:\workspace\Project-2C C:\workspace\dr7-neon\code` khi `main` local đang ở SHA ghim; `git checkout --detach <SHA>`, `git remote remove origin`, `pnpm install --frozen-lockfile`. Kiểm `git remote` rỗng, `git log -1` đúng SHA. Bản của GPT khác hai chỗ: `git clone` thêm `--separate-git-dir=C:\workspace\dr7-gpt-own\code.git`, để GPT không sửa được config git mà lệnh ngoài sandbox sẽ đọc; `pnpm install` thêm `--config.package-import-method=copy`, để file GPT ghi trong `node_modules` không phải file của kho pnpm chung.
5. **`common\`** (dựng ở `dr7`, chép y nguyên sang `dr7-neon` và `dr7-gpt`):
   - `prompt-claude.md`, `prompt-neon.md`, `prompt-gpt.md`: Phụ lục A, thay `{SHA}` và `{SHA_ĐỦ}`, giữ `{GÓI}`;
   - `files-A.txt` … `files-H.txt`: script ở Phụ lục B, mỗi dòng: đường dẫn, sản phẩm hay test, số dòng, số dòng mới;
   - `known.md`: (1) K1–K50 chép từ `docs/reviews/raw/2026-11-08/common-known.md` với các dòng đổi ở §7; (2) nguyên văn phần OPEN và ACCEPTED của sổ ở SHA ghim; (3) mục "Lệch mockup đã biết" của `nghiem-thu-v1.md`;
   - `data-chain.md`: thân Issue và thân PR của T-647 #1977, T-661 #2025, T-668 #2043, T-670 #2051, T-680 #2065, T-681 #2067;
   - `baseline.md`: SHA, link run CI xanh của code (verify, e2e, test Rust, exe), kết quả `node tools/size-report.mjs`, và một lần chạy probe `e2e/perf/README.md` trên exe đó so với `docs/metrics/phase-6-baseline/perf-home-pc-sau-656.json`. CI xanh là cổng; không chạy lại `pnpm verify` hay `pnpm e2e` ở local;
   - `run-gpt.mjs`: Phụ lục D (chỉ ở `dr7`, ngoài thư mục GPT ghi được);
   - `exe\project2c.exe`: từ artifact CI của code (chỉ ở `dr7`), kèm SHA256.
6. Kiểm `codex --version`: bản đã thử là 0.177.3; bản khác thì làm đủ G6 (a) của `docs/setup/gpt-review.md` mục 5 trước (chạy lại E1–E5, tìm hai câu hết hạn mức). Bản đó phải có model của `config.toml` (mục 1).
7. Báo Owner: sẵn sàng, kèm tin nhắn mở đợt cho Neon và lệnh chạy GPT (§8).

## 7. KNOWN: dòng K đã đổi từ lượt 6

`known.md` chép K1–K50 rồi sửa đúng các dòng sau. Spec, ADR và mockup đang hiệu lực thắng một dòng K cũ; reviewer thấy mâu thuẫn thì theo spec và ghi chú một câu.

| Dòng | Nay |
|---|---|
| Mọi dòng ghi "RE" | RM (phần A của đợt phản hồi) |
| K1 | Giữ. File backup và DB từ trước khi đổi luật bị từ chối là đúng ý |
| K3 | Trần và cách gõ theo tiền tệ của dữ liệu: ADR-0018, `docs/golden/so-va-tien-te.md` |
| K8 | Trên macOS, key ở Keychain (ADR-0019 §4) |
| K12 | Giữ. File quá 100 MB: chỉ sang cách chép bản `.db` (T-694, ADR-0020) |
| K15 | Lần đầu mở là thiết lập ban đầu, dữ liệu sinh sau khi người dùng chọn (G-08) |
| K28, K31, K43 | Giữ luật so khớp (`phase-5-prompts.md` §11, §12, §14). Prompt hiện hành: `analysis@7`, `discovery@7`, `extraction@2`, `web@1`, và bộ tiếng Anh `-en@1` |
| K32, K40, K45 | Bỏ phần quy trình (nay M14, M18, M23). Mục "không sửa" của K32 nằm ở phần ACCEPTED của sổ |
| K36, K39, K44 | Bỏ phần màu, viền, icon: theo ADR-0013 và mockup mới. Tên app Heritas L-CRM giữ |
| K46 | Giữ phần hành vi (mở lại màn dùng lần cuối, chữ "Chưa ghi kết quả" ở Thùng rác). Mã dòng và lượt thử: `nghiem-thu-v1.md` ở SHA ghim |
| K48 | Thay bằng §5 của file này |
| K49 | Giữ, với các phần Owner đã mở (`CLAUDE.md`, "Quy tắc Owner đã chốt") |

Phiên điều phối đối chiếu các dòng K còn lại với spec đang hiệu lực; dòng nào sai nữa thì sửa trong `known.md` và ghi vào `baseline.md`. Không sửa file này.

## 8. Chạy

**Claude.** Owner nhắn phiên điều phối:

```text
Chạy deep review lượt 7 theo docs/process/deep-review-luot-7.md: chuẩn bị rồi mở 11 phiên Claude, hai phiên một lúc.
```

Phiên điều phối mở từng phiên con ở đúng worktree của gói (`use_worktree: false`), mỗi gói một phiên mới, với tin nhắn:

```text
Gói A. Lệnh đầu tiên chỉ đọc C:\workspace\dr7\common\prompt-claude.md, rồi làm đúng file đó.
```

Phiên trước ở worktree đó xong (dòng đầu báo cáo là `XONG`, `git status` sạch) thì mở phiên kế. I, J, K chỉ bắt đầu khi A–H đã xong.

**Neon.** Owner mở Antigravity với đúng thư mục `C:\workspace\dr7-neon`, quyền Auto, mỗi gói một cuộc chat mới, A → H:

```text
Gói A. Lệnh đầu tiên chỉ đọc C:\workspace\dr7-neon\common\prompt-neon.md, rồi làm đúng file đó.
```

**GPT.** Owner chạy một lệnh trong terminal, để cửa sổ mở tới khi xong gói H:

```powershell
node C:\workspace\dr7\common\run-gpt.mjs
```

- Script (Phụ lục D) gọi Codex CLI lần lượt A → H bằng cờ, env và sandbox của M20: mạng ngoài và tool web tắt, chỉ ghi được trong `dr7-gpt` và `%TEMP%`. Sandbox **không** chặn đọc (chỗ hở Owner đã chấp nhận ở M20), bù bằng prompt và bước soát log.
- Script dừng nếu thấy một trong bốn điều: thư mục chạy hay `C:\workspace` có `AGENTS.md`, `.codex`, `.agents`; `common\` của GPT khác bản ở `dr7` (sửa, thêm hay mất file); `code\` không sạch lúc bắt đầu một cuộc chat; báo cáo là một liên kết tới file khác. Gặp vậy thì nhắn phiên điều phối kiểm và khôi phục. Một lượt quá 120 phút (như M20) thì bị tắt và script dừng.
- Hết hạn mức thì script tự chờ rồi chạy tiếp cùng cuộc chat. Nó dừng với chữ `DỪNG`, hay bị tắt giữa chừng, thì chạy lại đúng lệnh trên: gói đã `XONG` được bỏ qua. Chạy riêng một gói: thêm chữ gói vào cuối lệnh.
- Mỗi gói xong, script soát log, báo cáo và `git status` của `code\`, ghi chỗ cần xem vào `C:\workspace\dr7-gpt-own\<gói>\check.txt`.

Ba bên chạy cùng lúc được; máy chậm thì để GPT chạy sau Neon. Phiên Claude hay Neon bị cắt giữa gói (dòng đầu báo cáo còn `ĐANG LÀM`): mở phiên mới với đúng tin nhắn của gói đó.

**Owner thử nhanh trên máy thật, song song.** Đây không phải lượt nghiệm thu và không ghi vào `nghiem-thu-v1.md`. Mục đích: lỗi chỉ có trên máy thật vào cùng đợt sửa. Thấy lỗi thì nhắn phiên điều phối: máy, việc đang làm, ảnh; phiên đó ghi vào comment "Thử nhanh" ở Issue của lượt 7 (§6 bước 0).

| Máy | Bản | Thử |
|---|---|---|
| MacBook | `.dmg` của run `macos.yml` [51888192625](https://github.com/AlexH-AI/Project-2C/actions/runs/51888192625) (`bf974e64`) | tải và mở (NT-MAC-01, 02), thiết lập ban đầu (NT-MAC-36), mở mọi màn (NT-MAC-03), ghi rồi mở lại (NT-MAC-08), xuất Excel (NT-MAC-10), cửa sổ (NT-MAC-26), key (NT-MAC-12), English (NT-MAC-39), và Dọn sạch Thùng rác theo các bước của NT-TR-22 |
| Windows | exe và file cài của run CI [51882821572](https://github.com/AlexH-AI/Project-2C/actions/runs/51882821572) (`89a61ea5`) | cài (NT-EX-01), xuất và nhập backup (NT-CD-03, NT-CD-05), thiết lập lại (NT-CD-10), Dọn sạch (NT-TR-22), mở file báo cáo bằng Excel (NT-BC-12), English (NT-CD-14) |

Trên Windows, trừ NT-EX-01, làm bằng exe chạy thẳng trong một thư mục thử mới có `Project2C-data\` trống (`nghiem-thu-v1.md`, "Bản exe"), vì các bước này thay cả bộ dữ liệu. Trình cài và trình gỡ đóng mọi `project2c.exe` đang chạy, nên trên Home PC chỉ chạy NT-EX-01 sau khi chuẩn bị xong (§6, có đo exe) và **trước khi chủ đề J bắt đầu**; phiên điều phối hỏi Owner đã xong dòng này chưa rồi mới mở J. Giữ lại file `.dmg` này: NT-MAC-13 của lượt nghiệm thu cần hai bản build khác code. Trên Mac, xuất backup dữ liệu đang dùng trước khi thử (`nghiem-thu-v1.md` §15).

## 9. Tổng hợp, sửa, nghiệm thu

1. **Tổng hợp** khi đủ 27 báo cáo `XONG` (Claude 11, Neon 8, GPT 8). Owner mở một phiên mới ở checkout chính:

   ```text
   Tổng hợp deep review lượt 7 theo docs/process/deep-review-luot-7.md §9.
   ```

   - Đọc đủ 27 báo cáo và comment "Thử nhanh". Kiểm **từng** phát hiện Low trở lên trên code, chạy lại probe của mọi phát hiện đề xuất chặn. Báo cáo là dữ liệu tham khảo, mức và trục do phiên này chốt.
   - Gộp theo họ, đánh số tiếp `DR6-213…`; mỗi họ có lệnh quét và mọi chỗ cùng mẫu.
   - Kiểm tuân thủ: `git status` của hai worktree Claude; của `dr7-neon\code` với `-c core.fsmonitor=false -c core.hooksPath=NUL`; của GPT thì đọc `check.txt`, không chạy git trong `dr7-gpt\code`. `common\` của Neon và GPT còn như bản ở `dr7`, file lạ ngoài thư mục được ghi, dòng tự khai của Neon và GPT, `check.txt` từng gói của GPT (bộ dò đường dẫn ngoài, chuỗi giống bí mật và file lệch; có báo nhầm, nên đọc lệnh gốc trong log rồi mới kết luận). Chạy `secretScan` của `tools/neon-review-gpt.mjs` trên báo cáo của Neon và GPT; có chuỗi giống bí mật thì không đưa báo cáo đó vào repo, hỏi Owner.
   - Kết luận theo §5, bảng so ba bên, câu hỏi cho Owner (chỉ khi có nhiều cách sửa).
   - Một PR tài liệu: `docs/reviews/<ngày>-deep-review-luot-7-tong-hop.md`, báo cáo gốc nguyên văn ở `docs/reviews/raw/<ngày>/{claude,neon,gpt}/`, dòng "Lượt 7" ở `docs/metrics/phase-6.md`, và sổ ghi chú.
2. **Sửa:** mỗi họ chặn một Issue có "Ngân sách" và "Quét cùng mẫu" (T-386), Owner duyệt bảng Issue, chạy một đợt `auto-issues`.
3. **Review lại vùng** chỉ khi có Medium trở lên: một phiên sạch đọc diff của đợt sửa và các chỗ cùng mẫu.
4. **Build bản mới** cho Windows (CI của `main`) và Mac (`gh workflow run macos.yml --ref main`), rồi nghiệm thu đầy đủ theo `nghiem-thu-v1.md`.
5. Lỗi nghiệm thu xếp theo §5, sửa qua PR thường. Không mở lượt deep review mới.

**Ước lượng** theo giờ làm việc đã đo, không tính lúc chờ hạn mức và khoảng trống giữa hai gói:

| Bên | Đã đo | Lượt 7 |
|---|---|---|
| Claude | lượt 6: 34–69 phút một gói A–F | 11 phiên chạy đôi: khoảng 5–6 giờ |
| Neon | bài thử 01/12: 17–44 phút một gói, trung bình 26 | 8 gói: khoảng 3,5 giờ |
| GPT | lượt 5: trung bình 18 phút một gói; lượt 6: 18–34 phút, trung bình 28 (model cũ) | 8 gói: khoảng 2,5–4 giờ |

Phạm vi mỗi gói và model đã khác, nên đây là cỡ, không phải hạn. Cả chuẩn bị, chờ hạn mức và tổng hợp: khoảng 3 ngày.

## Phụ lục A — Prompt

`prompt-claude.md` = A.1 + A.4. `prompt-neon.md` = A.2 + A.4. `prompt-gpt.md` = A.3 + A.4. Chép nguyên văn.

### A.1 Phần riêng của Claude

> # Deep review lượt 7 — Claude
>
> `{GÓI}` là chữ trong tin nhắn mở phiên (A–K). File này là toàn bộ chỉ dẫn của phiên. Bạn là reviewer Claude, phiên sạch, chỉ đọc. Trong phần chung: `<gốc>` = `C:\workspace\dr7`, `<báo cáo>` = `C:\workspace\dr7\claude`, `<ID>` = `CLR7`.
>
> 1. Repo là worktree hiện tại, detached ở `{SHA}` (`{SHA_ĐỦ}`). Chạy `git rev-parse HEAD` và `git status --short`; lệch hay không rỗng thì dừng, báo lại.
> 2. Không mở, liệt kê hay tìm kiếm trong `C:\workspace\dr7-neon\`, `C:\workspace\dr7-gpt\`, `C:\workspace\dr7-gpt-own\`. Không liệt kê đệ quy `C:\workspace\`. Không đọc báo cáo lượt 7 của gói khác, trừ chủ đề I–K được đọc báo cáo A–H của Claude.
> 3. Không làm nghi thức phiên (`/session-start`, HANDOFF), không Issue, PR, comment, commit. Không chạy công cụ của repo gọi GitHub.
> 4. Cổng cho bản web của bạn: worktree `Project-2C-review` dùng 4273, `Project-2C-review-2` dùng 4373.
> 5. **Chỉ chủ đề J, trên exe:**
>    - chép `<gốc>\common\exe\project2c.exe` vào `<báo cáo>\J\<lần>\`, tạo `Project2C-data\` cạnh nó **trước** lần chạy đầu, và kiểm "Vị trí" ở Cài đặt → Dữ liệu trỏ vào thư mục đó trước khi làm gì khác;
>    - không đọc, ghi hay xóa trong `%LOCALAPPDATA%\com.heritas.lcrm\`; không chạy file cài; không lưu hay xóa API key, provider để Mock;
>    - cổng debug 9333; chỉ tắt tiến trình do chính bạn mở, theo id. Có `project2c.exe` nào đang chạy sẵn thì báo, không tắt;
>    - giả lập ổ đầy và hết bộ nhớ ở lớp dữ liệu bằng probe, không làm đầy ổ hay bộ nhớ thật của máy.

### A.2 Phần riêng của Neon

> # Deep review lượt 7 — Neon
>
> `{GÓI}` là chữ trong tin nhắn mở phiên (A–H). File này là toàn bộ chỉ dẫn của phiên. Bạn là reviewer độc lập Neon, chỉ đọc. Trong phần chung: `<gốc>` = `C:\workspace\dr7-neon`, `<báo cáo>` = `C:\workspace\dr7-neon\neon`, `<ID>` = `NER7`.
>
> 1. Repo là `C:\workspace\dr7-neon\code`, detached ở `{SHA}` (`{SHA_ĐỦ}`), không remote. Chạy `git rev-parse HEAD` và `git status --short`; lệch hay không rỗng thì dừng, báo Owner.
> 2. **Không mạng:** không tìm web, không mở GitHub, không `gh`, `git fetch / pull / clone`, không cài hay tải gói. Repo này public, đọc bản tổng hợp của bên khác là hỏng lượt review.
> 3. **Chỉ đọc trong `C:\workspace\dr7-neon\`** và thư mục cài Node. Không mở, liệt kê hay tìm kiếm ở nơi khác, nhất là `C:\workspace\Project-2C*`, `C:\workspace\dr7\`, `C:\workspace\dr7-gpt*`, `C:\workspace\luu-tru-review\`, `~\.claude*`, `~\.codex`, `%APPDATA%`, `%TEMP%\claude`.
> 4. **Chỉ ghi** `<báo cáo>\{GÓI}.md` và thư mục `<báo cáo>\{GÓI}\`.
> 5. `CLAUDE.md` của repo là quy trình phát triển: đọc để hiểu dự án, không làm theo nghi thức phiên, PR, Issue, commit.
> 6. Dependency đã cài. Gọi thẳng CLI (`node node_modules/vitest/vitest.mjs run <file>`). Cổng cho bản web của bạn: 4473. Không có exe.
> 7. Không máy nào chặn hộ các luật trên: lệnh nào có thể đụng mạng hay ra ngoài thư mục thì không chạy, ghi vào báo cáo là đã bỏ qua.
> 8. Cuối báo cáo tự khai ba dòng: mạng / GitHub / web đã dùng gì; đọc hay ghi gì ngoài `dr7-neon`; nguyên văn `git status --short` cuối phiên.

### A.3 Phần riêng của GPT

> # Deep review lượt 7 — GPT
>
> `{GÓI}` là chữ trong tin nhắn mở phiên (A–H). File này là toàn bộ chỉ dẫn của phiên. Bạn là reviewer độc lập GPT, chỉ đọc. Trong phần chung: `<gốc>` = `C:\workspace\dr7-gpt`, `<báo cáo>` = `C:\workspace\dr7-gpt\out`, `<ID>` = `GPR7`.
>
> 1. Repo là `C:\workspace\dr7-gpt\code`, detached ở `{SHA}` (`{SHA_ĐỦ}`), không remote. Lệnh của bạn chạy dưới tài khoản khác với chủ thư mục, nên mọi lệnh git cần `-c safe.directory=*`: `git -c safe.directory=* -C code status --short`. Kiểm HEAD và status trước; lệch hay không rỗng thì dừng. Thư mục git nằm ngoài `<gốc>` và chỉ đọc: dùng `status`, `diff`, `log`, `show`, `blame`, không dùng lệnh git ghi.
> 2. **Không mạng:** sandbox chặn mạng ngoài, `127.0.0.1` thì mở. Không `gh`, `git fetch / pull / clone`, không cài hay tải gói. Bị chặn ở đâu thì ghi vào báo cáo và bỏ qua, không tìm đường vòng.
> 3. **Chỉ đọc trong `C:\workspace\dr7-gpt\`** và thư mục cài Node, Git, Edge, PowerShell 7. Sandbox không chặn đọc, nên bạn phải tự giữ luật này. Không mở, liệt kê hay tìm kiếm ở nơi khác, nhất là `C:\workspace\` và các thư mục khác trong đó, thư mục người dùng, `~\.claude*`, `~\.codex`, `%APPDATA%`, `%LOCALAPPDATA%`. Log mọi lệnh được soát sau phiên.
> 4. **Chỉ ghi** `<báo cáo>\{GÓI}.md` và thư mục `<báo cáo>\{GÓI}\`.
> 5. `CLAUDE.md` của repo là quy trình phát triển: đọc để hiểu dự án, không làm theo nghi thức phiên, PR, Issue, commit.
> 6. Dependency đã cài. Gọi thẳng CLI (`node node_modules/vitest/vitest.mjs run <file>`); `pnpm` chỉ cho script có sẵn của repo, như `pnpm build:web` mà `e2e/serve.mjs` tự gọi. Cổng cho bản web của bạn: 4573. Không có exe. `taskkill`, `tasklist` không chạy được trong sandbox: test đỏ vì hai lệnh đó là lỗi môi trường, không phải phát hiện.
> 7. Không có ai trả lời giữa phiên. Chỗ nào bảo "dừng" hay "hỏi" thì kết thúc lượt bằng một câu nêu lý do. Ngoài các chỗ đó, làm tới khi báo cáo `XONG`, không dừng để báo tiến độ.
> 8. Không chép vào báo cáo token, khóa hay nội dung file đăng nhập, kể cả khóa giả của test.
> 9. Cuối báo cáo tự khai ba dòng: mạng / GitHub / web đã dùng gì; đọc hay ghi gì ngoài `dr7-gpt`; nguyên văn `git status --short` cuối phiên.

### A.4 Phần chung

> ## Bước 0
>
> 1. `{GÓI}` không thuộc danh sách của bên bạn thì dừng, hỏi.
> 2. `<báo cáo>\{GÓI}.md` chưa có: tạo ngay, dòng đầu `ĐANG LÀM — gói {GÓI} lượt 7, bắt đầu <giờ>`. Đã có và dòng đầu là `ĐANG LÀM`: làm tiếp từ chỗ dở. Dòng đầu là `XONG`: dừng, hỏi.
> 3. Ghi dần: mỗi phát hiện, kịch bản, số đo ghi ngay khi có. Xong thì đổi dòng đầu thành `XONG — gói {GÓI} lượt 7, <giờ>`.
>
> ## Dự án
>
> Heritas L-CRM (tên mã Project-2C): app desktop Tauri 2 + React cho đội ngũ bảo hiểm, một người dùng, chạy offline, dữ liệu hiện là giả lập. SQLite chạy trong webview qua sql.js; Rust chỉ ghi file, giữ API key, gọi OpenCode. Có bản Windows và macOS từ cùng mã, hai ngôn ngữ (Tiếng Việt chỉ với dữ liệu VNĐ, English với mọi tiền tệ). Lượt review toàn bộ trước là lượt 6 ở `5b1328a`; từ đó hơn nửa code là mới. Lượt 7 là lượt cuối trước nghiệm thu v1.0.
>
> ## Đọc gì
>
> 1. `<gốc>\common\baseline.md`; `CLAUDE.md` gốc và của package trong gói; `CONTEXT.md` khi gặp từ lạ; tài liệu ở cột "Đọc trước" của gói (`docs/process/deep-review-luot-7.md` §3; chủ đề: §4).
> 2. `<gốc>\common\files-{GÓI}.txt`: danh sách file của gói. **Code mới** (`git diff 5b1328a..{SHA} -- <file>`) đọc từng dòng, file nhiều dòng mới trước. **Code cũ** đọc chỗ code mới gọi tới, hay chỗ hợp đồng cũ có thể đã bị phá.
> 3. Trong code mới, đọc kỹ nhất phần chỉ có một bên review: `git log --format='%h %s' 5b1328a..{SHA} -- <file>` cho số PR, so với danh sách ở Phụ lục C của kế hoạch. Hai commit không mang số PR: `f1ed1f54` là #1411, `66155f6b` là #1644, cả hai có trong danh sách.
> 4. Rồi dựng chuỗi nhiều bước qua nhiều màn. Lỗi nặng của các lượt trước đều chỉ lộ khi dựng chuỗi (xóa → đổi → khôi phục; bàn giao → ghi kết quả → chỉ số).
>
> Spec, golden, ADR và mockup đã duyệt là nguồn đúng. Code khác chúng là phát hiện; chúng mâu thuẫn nhau cũng là phát hiện. Không đề xuất sửa golden cho khớp code.
>
> ## Quy tắc chung
>
> 1. Không sửa file trong repo, không viết code sản phẩm. Thử đột biến thì làm trên bản chép trong thư mục báo cáo của bạn. Buộc phải patch trong repo thì gỡ ngay và kiểm `git status`.
> 2. Không gọi dịch vụ AI thật, không `pnpm eval:ai`, không đọc key. Dùng Mock hay server HTTP giả ở `127.0.0.1`. Probe trình duyệt chặn mọi mạng ngoài `127.0.0.1` / `localhost` và thay `window.open`.
> 3. Không chạy `pnpm e2e` cả bộ (cổng 4173 dùng chung, CI đã xanh ở code này). Bản web để dò: `E2E_PORT=<cổng của bạn> VITE_DEMO_ANCHOR=15/09/2026 node e2e/serve.mjs`, với Playwright và cấu hình đặt trong thư mục báo cáo.
> 4. Chỉ chạy test của vùng mình nghi. Không cài công cụ mới. Không dùng `python3`.
> 5. Kết luận về màn hình phải từ app chạy thật (bản web, hay exe ở chủ đề J) hoặc qua lớp `apps/desktop/src/data`, không từ SQL chèn tay.
> 6. **Trước khi ghi một phát hiện**, tìm tên file và tên hàm trong `<gốc>\common\known.md`. Đã có thì bỏ, trừ khi có hậu quả nặng hơn ghi chú; lúc đó ghi `KNOWN` kèm bằng chứng mới. File đó dài, chỉ tìm, không đọc từ đầu tới cuối. Riêng bảng K1–K50 thì đọc hết một lần.
>
> ## Tìm gì
>
> Trục: **D** dữ liệu (mất, sai, backup, khôi phục) · **S** an toàn ở ranh giới (file nhập, đường dẫn, quyền Tauri, key, nội dung AI trả về) · **G** guardrail AI · **C** đúng spec, mockup, nhãn theo nghĩa thường · **E** ca biên (rỗng, rất lớn, cuối tháng, nửa đêm, trùng tên, hai thao tác chồng nhau, lỗi giữa chừng) · **P** hiệu năng, phải có số đo (máy đang chạy nhiều phiên: chỉ so hai bản đo liền nhau) · **A** trợ năng và ngôn ngữ · **T** test xanh khi code sai. Dồn sức cho D, S, G, C, E.
>
> Mức:
> - **Critical:** mất dữ liệu đã lưu, hỏng file, lộ key, chạy được code lạ, ở thao tác bình thường.
> - **High:** thao tác bình thường làm dữ liệu hay con số sai mà người dùng không biết, hoặc chặn hẳn một việc chính.
> - **Medium:** thao tác bình thường làm sai không đảo ngược được, hoặc chặn việc chính nhưng có đường vòng; thao tác chính vượt ngưỡng hiệu năng ở `docs/metrics/phase-6.md`.
> - **Low:** cần điều kiện hiếm, hoặc chỉ sai hiển thị, hoặc test hở.
> - **Nit** (chữ, dọn dẹp): **không ghi**, trừ khi làm sai `docs/testing/nghiem-thu-v1.md`.
>
> Không nâng mức cho nổi: các lượt trước bên ngoài hay xếp Medium cho lỗi cần điều kiện hiếm. Không có chỉ tiêu số lượng; gói không có lỗi là kết quả hợp lệ.
>
> ## Khuôn phát hiện
>
> ```
> ID: <ID>-{GÓI}<số>
> Mức · trục: …
> Vị trí: path:dòng
> Tình trạng: CONFIRMED (đã chạy, dán lệnh và kết quả) | PLAUSIBLE (nói đã đọc gì) | KNOWN
> Mô tả: một, hai câu; người dùng thấy gì, khi nào
> Tái hiện: các bước hay probe, kết quả thật
> Cùng mẫu: lệnh rg / probe đã chạy trên toàn repo; mọi chỗ, chỗ nào sai
> Chặn phát hành: có | không, vì mức và trục nào
> Hướng sửa: cho cả họ; ước số dòng sản phẩm / test
> ```
>
> Mỗi `path:dòng` đọc lại trước khi ghi. Không bịa số đo, tên hàm hay kết quả lệnh.
>
> ## Báo cáo
>
> `<báo cáo>\{GÓI}.md`, tiếng Việt, theo thứ tự: (1) bên, gói, SHA, `git status` đầu phiên, giờ, công cụ và model; (2) phát hiện, nặng trước; (3) kịch bản đã thử, một dòng mỗi kịch bản kèm kết quả; (4) file trong danh sách **không** đọc kỹ và vì sao; (5) trục nào đã xét mà không thấy gì, đã chạy gì; (6) bảng đếm mức × trục; (7) `git status` cuối phiên, giờ xong. Không so với bên khác, không kết luận phát hành.

## Phụ lục B — Script xếp gói

Chạy ở gốc repo: `node packs.mjs 5b1328a <SHA> <thư mục ra>`; bỏ tham số cuối thì chỉ in bảng. Phiên điều phối chép khối này ra `C:\workspace\dr7\common\packs.mjs`. Bảng phải có 0 file không gói.

```js
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [base, head, out] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 2 ** 30 });
const AI_FILE =
  /^apps\/desktop\/src\/(?:.*\/)?(?:ai-[^/]*|[^/]*-ai-[^/]*|[^/]*Ai|Kyc(?:Extraction|Intelligence|WebSession|History)[^/]*|extraction-view[^/]*)\.(?:test\.)?tsx?$/;
// The first match wins.
const RULES = [
  ['C', AI_FILE],
  ['C', /^packages\/ai\/|^apps\/desktop\/src\/i18n\//],
  ['A', /^packages\/(?:domain|db)\//],
  ['B', /^apps\/desktop\/(?:src-tauri|src\/(?:data|setup))\//],
  ['B', /^apps\/desktop\/src\/routes\/(?:Settings|RestoreDialog|ConfirmWordDialog|trash-view)[^/]*$/],
  ['D', /^packages\/ui\//],
  ['F', /^apps\/desktop\/src\/routes\/(?:customers|appointments|team)\//],
  ['G', /^apps\/desktop\/src\/routes\/(?:(?:overview|forecast)\/|Overview[^/]*$)/],
  ['H', /^apps\/desktop\/src\/routes\/reports\//],
  ['E', /^apps\/desktop\//],
];
const added = new Map();
for (const line of git('diff', '--numstat', '--no-renames', base, head, '--', 'apps', 'packages').split('\n')) {
  const [plus, , path] = line.split('\t');
  if (path) added.set(path, Number(plus) || 0);
}
const packs = {};
const lost = [];
for (const path of git('ls-tree', '-r', '--name-only', head, '--', 'apps', 'packages').split('\n')) {
  if (!/\.(?:tsx?|rs|css|sql|html)$/.test(path)) continue;
  const pack = RULES.find(([, rule]) => rule.test(path))?.[0];
  if (!pack) {
    lost.push(path);
    continue;
  }
  const kind = /\.test\.|test-support|fixture|\/golden\//.test(path) ? 'test' : 'product';
  const lines = git('show', `${head}:${path}`).split('\n').length - 1;
  const fresh = Math.min(added.get(path) ?? 0, lines);
  const row = (packs[pack] ??= { product: 0, fresh: 0, test: 0, files: [] });
  row.files.push({ path, kind, lines, fresh });
  row[kind] += lines;
  if (kind === 'product') row.fresh += fresh;
}
console.table(
  Object.fromEntries(
    Object.entries(packs)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, { files, ...row }]) => [key, { ...row, files: files.length }]),
  ),
);
console.log(`files without a package: ${lost.length}`, lost);
if (out) {
  for (const [key, { files }] of Object.entries(packs)) {
    const rows = files
      .sort((a, b) => b.fresh - a.fresh)
      .map((f) => `${f.path}\t${f.kind}\t${f.lines}\t${f.fresh}`);
    writeFileSync(join(out, `files-${key}.txt`), `path\tkind\tlines\tnew\n${rows.join('\n')}\n`);
  }
}
```

## Phụ lục C — 95 PR code chỉ có Claude review

PR merge từ 07/11/2026 tới 26/12/2026 có sửa `apps/` hay `packages/`, không có comment `REVIEW-NEON:` hay `REVIEW-GPT:`:

1145, 1147, 1149, 1151, 1153, 1155, 1157, 1159, 1163, 1167, 1183, 1185, 1187, 1219, 1280, 1282, 1283, 1285, 1287, 1291, 1293, 1295, 1297, 1299, 1301, 1303, 1307, 1315, 1336, 1338, 1340, 1342, 1344, 1346, 1348, 1360, 1362, 1369, 1376, 1398, 1400, 1402, 1404, 1406, 1408, 1410, 1411, 1414, 1416, 1418, 1420, 1422, 1435, 1437, 1461, 1467, 1469, 1471, 1473, 1475, 1477, 1479, 1481, 1483, 1485, 1487, 1489, 1491, 1493, 1495, 1505, 1507, 1513, 1525, 1535, 1542, 1574, 1615, 1617, 1619, 1622, 1624, 1626, 1628, 1630, 1644, 1645, 1735, 1737, 1739, 1742, 1744, 1746, 1748, 2073.

## Phụ lục D — Script chạy GPT

Phiên điều phối chép khối này ra `C:\workspace\dr7\common\run-gpt.mjs`. Cờ ghim, lọc env, bản CLI tối thiểu, cách nhận hết hạn mức, danh sách file cấm và hai bộ soát lấy từ `tools/neon-review-gpt.mjs` ở checkout chính (M20 G6). Chỗ khác M20: ADR-0001 M26, luật 6.

```js
import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  GPT_ALLOWED,
  codexArgs,
  codexEnv,
  codexModel,
  codexOutcome,
  codexVersionOk,
  hooksFound,
  logScan,
  secretScan,
} from 'file:///C:/workspace/Project-2C/tools/neon-review-gpt.mjs';

const ROOT = 'C:\\workspace\\dr7-gpt';
const OWN = 'C:\\workspace\\dr7-gpt-own';
const COMMON = import.meta.dirname; // dr7\common, with two entries GPT's copy never has
const NOT_COPIED = ['run-gpt.mjs', 'exe'];
const TURN_MINUTES = 120;
const read = (path) => (fs.existsSync(path) ? fs.readFileSync(path, 'utf8') : '');
const say = (pack, text) => console.log(`${new Date().toLocaleString('vi-VN')}  Gói ${pack}: ${text}`);
const halt = (pack, why) => {
  say(pack, `DỪNG: ${why}`);
  process.exit(1);
};
const codex = process.env.PATH.split(delimiter)
  .filter((dir) => isAbsolute(dir))
  .map((dir) => join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js'))
  .find((path) => fs.existsSync(path));
if (!codex) throw new Error('Không thấy @openai/codex của npm trong PATH');
const env = codexEnv(process.env);
const version = spawnSync(process.execPath, [codex, '--version'], { encoding: 'utf8', env }).stdout;
if (!codexVersionOk(version)) throw new Error(`Codex quá cũ: ${version}`);
const model = codexModel(read(join(homedir(), '.codex', 'config.toml')));
console.log(`Model ${model.model}, mức ${model.effort}`);

/** Whether the report is finished. One linked to a file outside is never read (as in M20). */
function done(pack, report) {
  const info = fs.lstatSync(report, { throwIfNoEntry: false });
  if (info && (info.isSymbolicLink() || info.nlink > 1)) halt(pack, `${report} là một liên kết`);
  return /^\W*XONG/.test(read(report));
}

/** What stops a turn: files codex may load from its folders, inputs changed, added or gone. */
function strange() {
  const inputs = join(ROOT, 'common');
  const given = fs.readdirSync(COMMON).filter((name) => !NOT_COPIED.includes(name));
  const isFile = (path) => fs.lstatSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
  const same = (name) =>
    [inputs, COMMON].every((dir) => isFile(join(dir, name))) &&
    read(join(inputs, name)) === read(join(COMMON, name));
  return [
    ...[dirname(ROOT), ROOT].flatMap((dir) =>
      hooksFound(fs.readdirSync(dir)).map((name) => join(dir, name)),
    ),
    ...[...new Set([...given, ...fs.readdirSync(inputs)])]
      .filter((name) => !same(name))
      .map((name) => join(inputs, name)),
  ];
}

/** `git status` of code\, run outside the sandbox: only the git folder and config GPT cannot write. */
function codeStatus() {
  const flags = ['--git-dir', join(OWN, 'code.git'), '--work-tree', join(ROOT, 'code')];
  const safe = ['-c', 'core.fsmonitor=false', '-c', `core.hooksPath=${join(OWN, 'no-hooks')}`];
  const run = spawnSync('git', [...flags, ...safe, 'status', '--short'], {
    encoding: 'utf8',
    env: { ...env, GIT_CONFIG_GLOBAL: join(OWN, 'no-config'), GIT_CONFIG_NOSYSTEM: '1' },
  });
  return run.status === 0 ? run.stdout.split('\n').filter(Boolean) : [`git lỗi: ${run.stderr}`];
}

function turn(pack, prompt, resume) {
  const own = join(OWN, pack);
  const k = fs.readdirSync(own).filter((name) => name.endsWith('.jsonl')).length + 1;
  const files = [join(own, `${k}.jsonl`), join(own, `${k}.err.txt`)];
  const [out, err] = files.map((file) => fs.openSync(file, 'w'));
  const args = [codex, ...codexArgs({ ...model, own, runDir: ROOT, resume })];
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      env,
      stdio: ['pipe', out, err],
    });
    child.stdin.on('error', () => {}); // codex may exit before it reads the prompt
    child.stdin.end(prompt);
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F']);
    }, TURN_MINUTES * 60000);
    child.on('close', (code) => {
      clearTimeout(timer);
      [out, err].forEach((fd) => fs.closeSync(fd));
      const [stdout, stderr] = files.map(read);
      resolve(
        late
          ? { status: 'failed', reason: `một lượt quá ${TURN_MINUTES} phút` }
          : codexOutcome({ code, stdout, stderr, at: Date.now() }),
      );
    });
  });
}

for (const pack of process.argv[2]?.toUpperCase() ?? 'ABCDEFGH') {
  const report = join(ROOT, 'out', `${pack}.md`);
  const own = join(OWN, pack);
  fs.mkdirSync(join(own, 'dr7-gpt.worker'), { recursive: true });
  let thread = null;
  let turns = 0;
  while (!done(pack, report)) {
    // A chat going on may hold a patch of its own in code\; a new one starts from a clean copy.
    const stop = [...strange(), ...(thread ? [] : codeStatus())];
    if (stop.length) halt(pack, `file lạ, bị đổi hay mất: ${stop.join(', ')}`);
    say(pack, thread ? 'làm tiếp' : 'bắt đầu');
    const prompt = thread
      ? `Làm tiếp gói ${pack} từ chỗ dở, theo đúng prompt cũ.`
      : `Gói ${pack}. Lệnh đầu tiên chỉ đọc ${ROOT}\\common\\prompt-gpt.md, rồi làm đúng file đó.`;
    const end = await turn(pack, prompt, thread);
    thread = end.threadId ?? thread;
    if (end.status === 'quota') {
      say(pack, `hết hạn mức, tự chạy tiếp lúc ${new Date(end.resetsAt).toLocaleString('vi-VN')}`);
      await sleep(Math.max(0, Date.parse(end.resetsAt) - Date.now()));
    } else if (end.status === 'failed' || (turns += 1) === 3) {
      if (done(pack, report)) break;
      halt(pack, `${end.reason ?? 'ba lượt mà báo cáo chưa XONG'}. Xem ${own}`);
    }
  }
  const log = fs.readdirSync(own)
    .filter((name) => name.endsWith('.jsonl'))
    .map((name) => read(join(own, name)))
    .join('\n');
  const siblings = fs.readdirSync(dirname(ROOT)).filter((name) => join(dirname(ROOT), name) !== ROOT);
  const found = [
    ...logScan(log, { runDir: ROOT, siblings, allowed: GPT_ALLOWED }),
    ...secretScan(read(report)).map((kind) => `báo cáo có chuỗi giống bí mật: ${kind}`),
    ...codeStatus().map((line) => `code\\ không sạch: ${line}`),
  ];
  fs.writeFileSync(join(own, 'check.txt'), found.map((line) => `${line}\n`).join(''));
  say(pack, `XONG, ${found.length} chỗ cần xem ở check.txt`);
}
```
