# E2E coverage - implementation notes

## Task 1: practice.spec.ts
- **Quyết định:** `/practice?seed=&bots=` cho test tất định (seed `e2e-4`, 1 bot: tới lượt mình, 7 lá, đúng 1 lá đánh được). Thêm testid `hand`, `hand-card`, `discard-pile`. `outputDir: test-results/artifacts` ở cả hai config để Playwright không xoá `test-results/screens/`.
- **Lỗi app tìm ra:** cột trái của grid thiếu `min-w-0`, ở 390px tay bài nở ra 408px và cả trang cuộn ngang. Main thread sửa (`min-w-0`), bỏ `test.fail`.
- Gate: practice 7/7 x4 lần PASS.

## Task 2: online.spec.ts
- **Quyết định:** waiting room không có chat nên test chat start game với 2 người. Test optimistic dùng `reducedMotion: 'reduce'` để lá đang exit không còn trong DOM. `signInViaEmulator` chuyển sang `e2e/helpers/emulator.ts`.
- **Lỗi app tìm ra:** sheet chat mobile mở ở tab Lịch sử nên bấm nút chat không thấy tin và badge không mất. Main thread sửa: `SidePanel` có `defaultTab`, `MobileSheet` truyền `'chat'`; bỏ bước bấm tab trong test.
- Gate: emulator 8/8 x2, smoke+practice 22/22 x2, typecheck, lint, build, test:web PASS.
