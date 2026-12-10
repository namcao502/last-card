# E2E coverage - implementation notes

## Task 1: practice.spec.ts
- **Quyết định:** `/practice?seed=&bots=` cho test tất định (seed `e2e-4`, 1 bot: tới lượt mình, 7 lá, đúng 1 lá đánh được). Thêm testid `hand`, `hand-card`, `discard-pile`. `outputDir: test-results/artifacts` ở cả hai config để Playwright không xoá `test-results/screens/`.
- **Lỗi app tìm ra:** cột trái của grid thiếu `min-w-0`, ở 390px tay bài nở ra 408px và cả trang cuộn ngang. Main thread sửa (`min-w-0`), bỏ `test.fail`.
- Gate: practice 7/7 x4 lần PASS.

## Task 2: online.spec.ts
- **Quyết định:** waiting room không có chat nên test chat start game với 2 người. Test optimistic dùng `reducedMotion: 'reduce'` để lá đang exit không còn trong DOM. `signInViaEmulator` chuyển sang `e2e/helpers/emulator.ts`.
- **Lỗi app tìm ra:** sheet chat mobile mở ở tab Lịch sử nên bấm nút chat không thấy tin và badge không mất. Main thread sửa: `SidePanel` có `defaultTab`, `MobileSheet` truyền `'chat'`; bỏ bước bấm tab trong test.
- Gate: emulator 8/8 x2, smoke+practice 22/22 x2, typecheck, lint, build, test:web PASS.

## Sau khi xem ảnh chụp (main thread)
- **Lỗi:** lá không đánh được dùng `opacity-45` nên các lá chồng nhau nhìn xuyên qua nhau. Đổi sang lớp phủ `bg-black/50` (`data-testid="card-dim"`), nút có `data-dimmed`; test đổi theo (opacity phải = 1, có lớp phủ) và fail trước khi sửa.
- **Lỗi:** ghế luyện tập hiện "You (You)" vì tên mặc định trùng hậu tố "(You)". Tên mặc định đổi thành "Player" / "Người chơi".
- **Lỗi:** khung Lịch sử của ván luyện tập trên mobile cao 480px; giờ `h-64`, từ `lg` trở lên vẫn 480px.
- Gate: typecheck, lint, build, smoke+practice 22/22, emulator 8/8 x2 PASS.
