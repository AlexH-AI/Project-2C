XONG — gói D lượt 7, 2026-12-26 23:17:57

## 1. Thông tin phiên

- **Bên:** Neon (reviewer độc lập, chỉ đọc)
- **Gói:** D — Bộ thành phần giao diện (`packages/ui`)
- **SHA:** `406060ee9cb264219a04444530c53a6ef6f37b00` (`406060ee`)
- **`git status --short` đầu phiên:** *(rỗng)*
- **Giờ bắt đầu – kết thúc:** 2026-12-26 22:59:57 → 2026-12-26 23:17:57
- **Công cụ & model:** Antigravity, Gemini Neon (High)

## 2. Phát hiện

*(Ghi chú: lỗi nhấn giữ chuột vào thẻ `Tiếng Việt` bị vô hiệu bằng `aria-disabled` vẫn co `scale(0.985)` ở `packages/ui/src/theme.css` đã tái hiện trên Edge nhưng trùng mục OPEN ở `known.md` dòng 205 nên bỏ qua theo quy tắc 6.)*

---

```
ID: NER7-D1
Mức · trục: Low · A
Vị trí: packages/ui/src/theme.css:506-534, packages/ui/src/components/Button.tsx:86-94
Tình trạng: CONFIRMED (chạy probe Playwright trên bản web cổng 4473 với forcedColors: 'active': node C:\workspace\dr7-neon\neon\D\probe.mjs và node C:\workspace\dr7-neon\neon\D\probe4.mjs)
Mô tả: Dưới chế độ tương phản cao của Windows (forced-colors: active), hai thành phần chọn/bật dùng chung trong packages/ui mất dấu trạng thái đang chọn hoặc vô hiệu như các thành phần đã xử lý ở PR #2047:
  1. PickCards (@utility pick, dùng ở Thiết lập ban đầu bước 1–3 và Cài đặt → Ngôn ngữ / Language): cả viền thẻ, viền vàng đang chọn và viền mờ của thẻ khóa đều vẽ bằng box-shadow nên bị forced-colors bỏ sạch (border: 0px, boxShadow: none, backgroundColor: rgba(255, 255, 255, 0)); thẻ đang chọn không dùng chosen-system (chỉ còn dấu ✓ nhỏ của ::after), còn thẻ disabled/unavailable trông giống hệt thẻ mở chưa chọn (cùng chữ rgb(0, 0, 0), không viền, không nền).
  2. IconButton khi on={true} (aria-pressed="true", dùng cho NameMaskButton trên mọi màn): dùng bg-accent-soft và inset-ring (box-shadow) nên dưới forced-colors có nền, chữ, viền và bóng giống hệt trạng thái tắt, thiếu forced-colors:chosen-system như nút bật/tắt Xem bản in (ReportsScreen.tsx:192).
Tái hiện:
  1. Mở http://localhost:4473/?setup với forcedColors: 'active', chọn Tiếng Việt → Tiếp tục (bước Tiền tệ): cả thẻ đang chọn (VND) và 6 thẻ disabled (USD, EUR, GBP, AUD, CAD, SGD) đều cho bg: "rgba(255, 255, 255, 0)", color: "rgb(0, 0, 0)", border: "0px rgb(0, 0, 0)", shadow: "none" (chỉ VND có after: "\"\"").
  2. Mở http://localhost:4473/?demo=USD#/settings → Ngôn ngữ / Language: thẻ unavailable Tiếng Việt (aria-disabled="true") và thẻ chọn English cùng có bg: "rgba(255, 255, 255, 0)", color: "rgb(0, 0, 0)", border: "0px rgb(0, 0, 0)", shadow: "none".
  3. Mở http://localhost:4473/#/customers với forcedColors: 'active', bấm nút Che tên khách hàng: maskOffStyle và maskOnStyle cùng có bg: "rgba(255, 255, 255, 0.086)", color: "rgb(0, 0, 0)", border: "0px ...", shadow: "none", outline: "3px none rgb(0, 0, 0)".
Cùng mẫu: Quét toàn repo Select-String "aria-pressed=|aria-checked=|chosen-system|chosen-edge" trên packages/ui/src và apps/desktop/src:
  - Đã xử lý đúng: Segmented.tsx:68, PeriodPanel.tsx:189, theme.css:487 (choice), theme.css:843 (nav-item), theme.css:192 (row-selected), AppointmentsScreen.tsx:614, KycHistory.tsx:75, ReportsScreen.tsx:192, TeamScreen.tsx:276, search-list.tsx:26, Settings.tsx:74, RmPicker.tsx:7.
  - Còn thiếu trong packages/ui: theme.css:506-534 (pick / PickCards), Button.tsx:93 (IconButton khi on), Menu.tsx:177 (MenuRows dòng aria-checked="true" chỉ còn SVG dấu ✓, không tô Highlight).
  - Ngoài gói D: TeamDialogs.tsx:91 (đã có trong known.md dòng 137); StageBlock.tsx:49 (aria-pressed đã có chữ "đang ẩn" và viền đứt).
Chặn phát hành: không, vì mức Low và trục A (ngoài trục D/S/G).
Hướng sửa: Thêm viền 1px hiện dưới forced-colors cho @utility pick, áp @apply forced-colors:chosen-system cho pick:has(:checked) (và chữ GrayText cho pick:has(:disabled, [aria-disabled='true']) dưới forced-colors), thêm forced-colors:chosen-system cho IconButton khi on (và cân nhắc cho dòng checked của MenuRows). Ước ~15 dòng sản phẩm / ~25 dòng test e2e (e2e/controls.spec.ts).
```

---

```
ID: NER7-D2
Mức · trục: Low · C
Vị trí: packages/ui/src/components/PeriodPicker.tsx:161-178, 210-214
Tình trạng: CONFIRMED (chạy probe Playwright trên bản web cổng 4473: node C:\workspace\dr7-neon\neon\D\probe2.mjs)
Mô tả: Hai ô nhập ngày của kỳ Tùy chọn (CustomDates, dùng chung cho PeriodPicker trên Lịch hẹn và PeriodPanel trên Tổng quan / Báo cáo) lệch spec components.html mục 02 và WCAG 1.4.1 ở hai điểm:
  1. Dòng báo lỗi (PeriodPicker.tsx:210-214) không vẽ <ErrorMark /> như TextField.tsx:106 và SelectField.tsx:82, nên chỉ phân biệt lỗi bằng chữ màu đỏ.
  2. Hai ô <input> (PeriodPicker.tsx:176) dùng class cũ trước VA2 (rounded-control-sm border bg-surface-2 + focus-visible:outline-2) thay vì @utility field và rounded-field (lệch nền --bg-2 thay vì --fill-1, bo góc 8 px thay vì 10 px trên macOS, viền 4 cạnh đều nhau trên Windows 11 thay vì nhấn cạnh dưới, không có vòng sáng khi gõ trên macOS hay vạch đáy vàng trên Windows 11).
Tái hiện: Mở http://localhost:4473/#/appointments (hoặc /#/overview → viên kỳ → Tùy chọn), gõ "99/99/2026" vào "Từ ngày" rồi nhấn Enter:
  - Kết quả probe: CustomDates err: { text: 'Ngày không có thật — nhập theo dd/mm/yyyy', hasSvg: false, cls: 'text-xs text-danger' } (tương phản 5.52:1 trên Lịch hẹn, 5.83:1 trong PeriodPanel — đạt AA nhưng không có dấu lỗi không dựa vào màu).
Cùng mẫu: Quét text-danger trên toàn packages/ui/src/**/*.tsx:
  - TextField.tsx:106 và SelectField.tsx:82 đều render <ErrorMark />.
  - Toast.tsx:29 và StateNote.tsx:59 đều có icon alert.
  - Chỉ PeriodPicker.tsx:210 (CustomDates) thiếu <ErrorMark /> và không dùng @utility field.
Chặn phát hành: không, vì mức Low và trục C.
Hướng sửa: Thêm <ErrorMark /> vào dòng lỗi của CustomDates và đổi class ô <input> sang field rounded-field (để aria-invalid={fieldInvalid(field) || undefined} kích hoạt viền đỏ của @utility field). Ước ~6 dòng sản phẩm / ~15 dòng test e2e (e2e/period-picker.spec.ts hoặc e2e/controls.spec.ts).
```

---

```
ID: NER7-D3
Mức · trục: Low · A
Vị trí: packages/ui/src/components/Button.tsx:85-95
Tình trạng: CONFIRMED (truy vấn Chrome CDP Accessibility.getFullAXTree trong node C:\workspace\dr7-neon\neon\D\probe3.mjs)
Mô tả: IconButton luôn đặt cả title={label} lẫn aria-label={label} cùng một chuỗi. Khi nơi gọi không truyền title khác (nút kính lúp mở Ô lệnh ở AppShell.tsx:287) hoặc truyền title trùng label (NameMaskButton lúc tắt ở NameMask.tsx:140-141), trình đọc màn hình nhận cùng chuỗi đó làm cả accessible name lẫn accessible description và đọc lặp hai lần (đúng mẫu DR6-187 mà MenuButton ở Menu.tsx:225 và HeadsUp ở HeadsUp.tsx:224 đã tránh).
Tái hiện: Mở http://localhost:4473/#/overview rồi gọi CDP Accessibility.getFullAXTree:
  - Nút Ô lệnh: { role: "button", name: "Tìm hay chạy lệnh (Ctrl+K)", description: "Tìm hay chạy lệnh (Ctrl+K)" }
  - Nút che tên lúc tắt: { role: "button", name: "Che tên khách hàng", description: "Che tên khách hàng" }
  - (Khi nút che tên bật, NameMask.tsx truyền title khác: description: "Đang che tên khách hàng · bấm để hiện lại".)
Cùng mẫu: Quét toàn repo các phần tử có cả aria-label và title (packages/ui/src và apps/desktop/src):
  - packages/ui/src/components/Button.tsx:86,91 (IconButton) — lặp khi title trùng label (ảnh hưởng AppShell.tsx:287, NameMask.tsx:140-141).
  - Ngoài gói D: apps/desktop/src/shell/HeadsUp.tsx:310-311 (nút Bỏ qua việc nền thất bại đặt cả aria-label={t('jobs.dismiss')} và title={t('jobs.dismiss')}).
  - Menu.tsx:273 (MenuButton) và HeadsUp.tsx:254 (viên Lưu ý) đã chỉ gắn title khi con trỏ ở trên nút.
Chặn phát hành: không, vì mức Low và trục A.
Hướng sửa: Trong IconButton (và nút Bỏ qua của HeadsUp.tsx), chỉ đặt title khi pointerenter/pointerleave (như MenuButton) nếu title trùng label, còn khi title khác label (như NameMaskButton lúc bật) giữ nguyên. Ước ~12 dòng sản phẩm / ~15 dòng test e2e.
```

---

```
ID: NER7-D4
Mức · trục: Low · E
Vị trí: packages/ui/src/components/Dialog.tsx:60-65, 99-118
Tình trạng: CONFIRMED (chạy probe Playwright trên bản web cổng 4473 với reducedMotion: 'no-preference': node C:\workspace\dr7-neon\neon\D\probe4.mjs DEEP 1 và node C:\workspace\dr7-neon\neon\D\probe4b.mjs DEEP 7)
Mô tả: leaveBehind kiểm if (document.querySelector('dialog:modal')) return; để tránh tạo bản sao đang đóng và lớp tối (::backdrop) chồng lên hộp thoại mới (Dialog.tsx:96-99), nhưng open() (Dialog.tsx:60) và CommandPalette.tsx:88 không xóa bản sao dialog[popover][data-state="closing"] đang còn trên trang khi một hộp thoại modal mới mở ngay sau đó. Khi chuyển màn qua Ô lệnh sang một lệnh mở hộp thoại (vd. từ Tổng quan bấm Ctrl+K → "+ Khách hàng mới"), hoặc khi đóng hộp thoại rồi mở lại trong vòng 220 ms, bản sao closing + scrim của hộp thoại cũ nằm chồng cùng hộp thoại modal mới trong 120–220 ms (tối hai lớp).
Tái hiện:
  1. Mở http://localhost:4473/#/overview với reducedMotion: 'no-preference' → mở Ô lệnh → gõ "Khách hàng mới" → nhấn Enter. Log thật từ probe4.mjs DEEP 1:
     - t=735: dialog.showModal ("Ô lệnh"), closingPopovers: []
     - t=789: leaveBehind.showPopover ("Ô lệnh"), modals: []
     - t=796: dialog.showModal ("Khách hàng mới"), closingPopovers: ["Ô lệnh"]
  2. Mở http://localhost:4473/#/customers với reducedMotion: 'no-preference' → bấm "+ Khách hàng" → nhấn Escape → bấm "+ Khách hàng" ngay lập tức. Kết quả probe4b.mjs DEEP 7: { modals: 1, closingPopovers: 1 }.
Cùng mẫu: Quét toàn repo showModal|useLeaveBehind:
  - packages/ui/src/components/Dialog.tsx:62 (open) — không gỡ dialog[popover][data-state="closing"] đang tồn tại.
  - Ngoài gói D: apps/desktop/src/shell/CommandPalette.tsx:88 và apps/desktop/src/setup/SetupScreen.tsx:109 (gọi showModal() trực tiếp, cũng có thể mở ngay khi một Dialog vừa đóng và để lại bản sao closing).
Chặn phát hành: không, vì mức Low và trục E (thoáng hiển thị scrim kép trong 120–220 ms khi mở chuyển động; bản sao đã đặt inert và pointer-events: none nên không cản thao tác hay ảnh hưởng dữ liệu).
Hướng sửa: Thêm helper clearLeaving() xóa mọi dialog[popover][data-state="closing"] trong Dialog.tsx, gọi trong open() trước node.showModal() (và export để CommandPalette / SetupScreen gọi trước showModal(), hoặc hủy bản sao khi thấy dialog:modal mới). Ước ~8 dòng sản phẩm / ~20 dòng test e2e (e2e/motion.spec.ts).
```

---

## 3. Kịch bản đã thử

- `node node_modules/vitest/vitest.mjs run packages/ui` — Đạt (17/17 file, 208/208 test xanh trong 1,05 s).
- `node packages/ui/scripts/check-tokens.ts apps/desktop/src packages/ui/src/components` — Đạt (0 vi phạm token / separator / mark).
- Probe 1 (`probe.mjs`): nhấn giữ chuột vào thẻ `Tiếng Việt` (`unavailable` / `aria-disabled="true"`) và `English` trên `/?demo=USD#/settings` → Ngôn ngữ / Language với chuyển động bật — Xác nhận thẻ `unavailable` co `matrix(0.985, 0, 0, 0.985, 0, 0)` (đã có trong `known.md` dòng 205, bỏ qua).
- Probe 2 (`probe.mjs`, `probe4.mjs` DEEP 3): kiểm `forced-colors: active` trên `PickCards` (`/?setup` bước 1 & bước 2 với `disabled`, `/?demo=USD#/settings` với `unavailable`), `IconButton` bật/tắt (`NameMaskButton`), `MenuRows` — Ra phát hiện `NER7-D1`.
- Probe 3 (`probe3.mjs` TEST A): bấm chuột, `ArrowLeft` và `Space` lên thẻ `Tiếng Việt` (`unavailable`) trong `PickCards` — Đạt: radio `vi` vẫn `checked: false`, `en` vẫn `checked: true`, không làm mất dấu chọn trên DOM.
- Probe 4 (`probe2.mjs`, `probe3.mjs` TEST B): đo tương phản WCAG AA trên nền kính sáng nhất của macOS (`rgb(80, 83, 91)`, `prefers-reduced-transparency: no-preference`, `reducedMotion: 'reduce'`) cho `PeriodPanel` ô chọn (5.78), `PeriodPanel` lỗi custom (5.83), `PeriodPicker` lỗi custom trên Lịch hẹn (5.52), `MenuRows` tiêu đề (6.06) / dòng chọn thường (7.68) / dòng chọn rê chuột (5.90) / số phụ thường (6.06) / số phụ rê chuột (5.93), `IconButton` đang bật (5.45), nút đóng `Dialog` (6.06), ô số 0 của `DataTable` (5.74), `MoneyField` EUR `unit` (5.92, rộng 19.6 px trong `padding-right: 38px`) và `guide` (6.24) — Đạt hết ≥ 4.5:1; phát hiện lỗi thiếu `<ErrorMark />` và dáng cũ ở `CustomDates` (`NER7-D2`).
- Probe 5 (`probe3.mjs` TEST B): kiểm Chrome CDP `Accessibility.getFullAXTree` cho `IconButton` (nút Ô lệnh, nút Che tên lúc tắt và lúc bật) — Ra phát hiện `NER7-D3`.
- Probe 6 (`probe2.mjs` PROBE 5): gọi `HTMLDialogElement.prototype.showModal()` hai lần liên tiếp trên Edge (mô phỏng React `<StrictMode>` không gọi `close()`) — Đạt (`ok-noop`, không ném lỗi).
- Probe 7 (`probe3.mjs` TEST C, `probe4.mjs` DEEP 1, `probe4b.mjs` DEEP 7, DEEP 8): kiểm `useLeaveBehind` khi đóng đơn lẻ, khi đổi hộp thoại cùng commit (`8d` → `Xóa HĐ…`, Ô lệnh cùng màn → `+ Khách hàng mới`), khi đổi hộp thoại khác màn (`Tổng quan` → Ô lệnh → `+ Khách hàng mới`), khi đóng rồi mở lại ngay trong < 220 ms, và khi đóng hộp thoại có `<textarea>` đã gõ — Chuyển cùng commit và bản sao `<textarea>` đạt; chuyển khác màn qua Ô lệnh và đóng/mở nhanh bị chồng bản sao closing + scrim (`NER7-D4`).
- Probe 8 (`probe2.mjs` PROBE 6): bấm liên tiếp hai thẻ KH khác nhau trong cùng tick khi bật View Transitions (`openFrom`) — Đạt (`stuckNames: 0`, `dataOpen: null`, đi tới thẻ thứ hai, lỗi `AbortError` bị bắt sạch).
- Probe 9 (`probe4.mjs` DEEP 2): kiểm tương phản toàn màn Báo cáo → Bản tin ở cả chế độ xem giấy sáng (`data-paper="light"`) lẫn `@media print` — Đạt (`min: 5.6`, 0 lỗi < 4.5:1).
- Probe 10 (`probe4b.mjs` DEEP 4): mở Tổng quan (2 biểu đồ `Chart`) → Cài đặt → Thiết lập lại từ đầu (`hidden` phủ lên app) → Quay về dữ liệu đang dùng → mở lại Tổng quan — Đạt (kích thước SVG giữ nguyên `715×208` và `719×176`, 0 lỗi trang).
- Probe 11 (`probe4b.mjs` DEEP 5): kiểm `transitionrun` / `animationstart` trên Forecast khi đổi công tắc và góc nhìn dưới `prefers-reduced-motion: reduce` — Đạt (chỉ có đổi màu `background-color` nút và `opacity` ánh sáng thẻ, không có chuyển động dịch chuyển / phóng / thanh).
- Probe 12 (`probe4b.mjs` DEEP 6): kiểm chiều cao `PeriodPanel` ở cửa sổ nhỏ nhất 1100 × 700 cho tháng 6 hàng (tháng 11/2026) và kỳ `Tùy chọn` đang báo lỗi — Đạt (`dayBottom: 429 px`, `customBottom: 295.25 px`, đều nằm gọn trong 700 px).

## 4. File trong danh sách không đọc kỹ

Đã đọc toàn bộ 39 file sản phẩm và 15/17 file test trong `files-D.txt`. Hai file test duy nhất không đọc từng dòng:
- `packages/ui/src/components/compare-cells.test.ts` (55 dòng, 0 dòng mới từ `5b1328a`): file cũ không đổi từ lượt 6, 7/7 test chạy xanh trong `vitest run packages/ui`, và file sản phẩm `compare-cells.ts` đã đọc đủ.
- `packages/ui/src/components/show-more.test.ts` (53 dòng, 0 dòng mới từ `5b1328a`): file cũ không đổi từ lượt 6, 6/6 test chạy xanh trong `vitest run packages/ui`, và file sản phẩm `show-more.ts` đã đọc đủ.

## 5. Trục đã xét không thấy vấn đề

- **D (Dữ liệu):** `packages/ui` chỉ chứa thành phần trình bày thuần và ranh giới import chặn `db`/`ai`/`apps` (`CLAUDE.md`); đã kiểm tra luồng giữ dữ liệu gõ dở trong `CustomDates`, `Dialog`, `PickCards` (`unavailable`), `DataTable` (`shownRows` / `initialLimit`) — không có chỗ làm mất hoặc ghi sai dữ liệu.
- **S (An toàn ở ranh giới):** đã đọc toàn bộ `Chart.tsx` (`encodeHtml`), `NavIcon.tsx`, `FieldMarks.tsx`, `StateNote.tsx`, `Dialog.tsx` (`cloneNode`, gỡ `[id]`, đặt `inert`), `token-guard.ts`, `check-tokens.ts`, `brand-outline.ts`, `PeriodPanel.tsx`, `PeriodPicker.label.ts` — không có chỗ chèn HTML thô không escape, thực thi chuỗi động hay rò rỉ dữ liệu nhạy cảm.
- **G (Guardrail AI):** không áp dụng trực tiếp cho `packages/ui` (không có prompt, validator hay lệnh gọi AI).
- **P (Hiệu năng):** đã đọc `DataTable.tsx` (tối ưu bỏ dựng dòng ở lần render bỏ đi ở PR #2047, `shownRows` chỉ tìm `findIndex` khi cần — mục `findIndex` khi dòng không trong bảng đã ACCEPTED ở `known.md` dòng 343), `Chart.tsx` (`chartsAfterFirstFrame`, `afterPaint`), `motion.ts` (chỉ animate `transform`/`opacity` trừ `Count` theo ADR-0013). `baseline.md` xác nhận mọi thao tác có ngưỡng đều đạt; không phát hiện điểm nghẽn mới.
- **T (Test xanh khi code sai):** đã chạy 208 unit test của `packages/ui` và `check-tokens.ts`, đồng thời đọc toàn bộ `token-guard.ts` / `token-guard.test.ts`, `tokens.test.ts`, `motion.test.ts`, `dialog-focus.test.ts`, `period-panel.test.ts`, `table-view.test.ts`, `NavIcon.test.ts`, `Chart.test.ts`, `chart-theme.test.ts`, `marks.test.ts`, `button-press.test.ts`, `menu-keys.test.ts`, `field-notes.test.ts`, `PeriodPicker.label.test.ts`, `css-time.test.ts` — không thấy test bị vô hiệu hay khẳng định rỗng.

## 6. Bảng đếm mức × trục

| Mức \ Trục | D | S | G | C | E | P | A | T | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 0 | 4 |
| **Tổng** | **0** | **0** | **0** | **1** | **1** | **0** | **2** | **0** | **4** |

## 7. Kết thúc phiên và tự khai

- **`git status --short` cuối phiên:** *(rỗng)*
- **Giờ xong:** 2026-12-26 23:17:57

**Tự khai:**
- Mạng / GitHub / web đã dùng gì: không dùng (chỉ kết nối `http://localhost:4473` của máy chủ preview cục bộ `e2e/serve.mjs`; mọi request ngoài `127.0.0.1` / `localhost` bị chặn bằng `context.route`, `window.open` bị vô hiệu).
- Đọc hay ghi gì ngoài `dr7-neon`: không đọc, không ghi ngoài `C:\workspace\dr7-neon\` (chỉ ghi `C:\workspace\dr7-neon\neon\D.md` và các script probe tạm trong `C:\workspace\dr7-neon\neon\D\`; thực thi qua Node và Microsoft Edge cài sẵn của máy).
- Nguyên văn `git status --short` cuối phiên: `` (chuỗi rỗng, không có file nào thay đổi hay chưa theo dõi).
