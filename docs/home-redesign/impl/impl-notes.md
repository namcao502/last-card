# Impl notes -- paper x Blazing 8s redesign

## Task 1: Paper foundation
- **Lệch:** `--ink` trong khối `[data-table-theme]` giờ là ngà `#fbf6ec` (chữ trên mặt bàn sẫm); `--bg3` = màu đồi giữa, `--pill` = felt2 để code cũ chạy tới Task 3.
- **Quyết định:** thêm `COLORS.ivory` ở `lib/constants.ts`; số trên lá dùng `font-bold` (700) thay `font-black`; chữ lá vàng là `#2a1d1f`.
- **Đánh đổi:** chữ trên nền trời sáng có thể kém tương phản cho tới khi Task 3 vẽ lại sân khấu.
- Verify: typecheck PASS, test:web 61/61 PASS, lint sạch; screenshot /practice ổn.

## Task 2: Player avatars
- **Lệch:** DiceBear cài được bản 11.2.0 (không phải 10), API `Style`/`Avatar`/`toDataUri` giống hệt. Thêm devDependency `jsdom` để test `PlayerAvatar` (dùng `react-dom/client` + `act`, không testing-library).
- **Quyết định:** hello chỉ gửi `hidePhoto: true` khi ẩn (giữ test client cũ assert đúng `{type, token}`). `PlayerAvatar` nhớ URL lỗi (`failedUrl`) nên đổi `photoUrl` là thử lại. Practice: `toView(state, myPhotoUrl?)`, `PracticePage` đọc `user.photoURL` + `readHidePhoto()`. `HintPill.avatar` thành `{id, name, photoUrl?} | null`. Test hello/join đi qua harness websocket có sẵn, không cần test riêng `withSeatPhoto`.
- **Đánh đổi:** công tắc ẩn ảnh chỉ có hiệu lực từ lần kết nối sau (không gửi lại hello), đúng giả định plan.
- Verify: typecheck + typecheck:worker PASS, test:web 68/68, test:worker 73/73, lint sạch.

## Task 3: Table chrome
- **Lệch:** sửa thêm `SidePanel.tsx`, `GameLog.tsx`, `ChatPanel.tsx` (tab, dòng log, ô chat nằm ở đó, không ở `TableDrawer`). Giữ `--pill` (HintPill, chip người xem trong `GameTable` còn dùng) -> xoá ở Task 4.
- **Quyết định:** keyframe `draw-tag` bỏ `translateX(-50%)` trùng với class (tag bị lệch ngang khi chạy). Nút góc tái dùng `Button` qua selector `[&_button]` nên nhãn e2e không đổi; nút Exit/Pause/Leave nằm ngoài nên chưa đổi kiểu (giao cho Task 4).
- Verify: typecheck PASS, test:web 68/68, lint sạch; screenshot 3 chủ đề ổn.

## Task 4: Hand, hint pill, colour picker, effects, stamp, victory
- **Lệch:** ruy băng dùng lại `roundEnd.wins(name)` có sẵn (đã là "{name} thắng!"); `roundEnd.victory` không còn render, key giữ. Thêm test `detail` entry -> null. Đổi kiểu nút Exit (PracticePage), Pause, Leave thành ô giấy ngà.
- **Quyết định:** `cheerKey` giờ tăng từ effect đọc log cho mọi stamp (cả đối thủ), không còn ở `submit()`; bỏ qua entry có sẵn lúc mount. Stamp vàng dùng chữ mực. "Đôi!" yêu cầu value khác null.
- **Đánh đổi:** stamp, bảng chọn màu, màn thắng, combo chỉ kiểm bằng typecheck; xem lại ở lượt kiểm tra cuối.
- Verify: typecheck PASS, test:web 78/78, lint sạch, không còn `--pill`.

## Task 5: Home page in the paper style
- **Lệch:** `howTo` đổi cấu trúc thành `step1..3Title/step1..3/step2Hint`; header key thành `howToPlay/specialCards/rules` (bỏ `houseRules`, `about`). Link "Xem toàn bộ luật chơi" ở HowToPlay (mockup đặt dưới lá đặc biệt).
- **Quyết định:** nav desktop hiện từ `md` (768px). Xấp bài hero thu 0.8 trên mobile. Màu 8 lá mini theo mockup. Wordmark `whitespace-nowrap`.
- Verify: typecheck PASS, test:web 78/78, lint sạch, build PASS, smoke + a11y (chromium) 25/25.

## Task 6: Natural Vietnamese across the app
- **Quyết định:** "chồng rút"/"chuỗi rút" -> "bài phạt"; "khán giả" -> "người xem"; bot trong câu -> "máy"; nút bốc `BỐC`; lá rút -> "Cộng +N"/"Đảo cộng +N". `why.*` sửa nhỏ ("tùy", "Chat"); `specials.*` giữ nguyên.
- Verify: typecheck PASS, test:web 78/78, lint sạch; e2e không khớp chữ VI nào đã đổi.

## Task 7: Seasons from Workday
- **Lệch:** Mascot bọc trong div (keyframe bob/cheer có `translateX(-50%)`), món mùa nằm trong div đó nên chạy theo mèo. Popover cài đặt bàn rộng `w-60`. Màu nhấn tối dùng `html.dark[data-season]` (app dùng class `.dark`).
- **Quyết định:** mặc định `auto` -> hôm nay ra Giáng sinh, tuyết hiện cả trong e2e (a11y vẫn xanh). Chỉ kiểm bằng mắt món Giáng sinh + Tết.
- Verify: typecheck PASS, test:web 96/96, lint sạch, build PASS, smoke + a11y 25/25.
