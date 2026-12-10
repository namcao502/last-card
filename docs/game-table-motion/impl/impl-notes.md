# Game table motion - implementation notes

## Task 1: Tách đồng hồ khỏi bàn chơi và bỏ animate box-shadow
- **Lệch:** `turn-glow` / `play-ready` thành class CSS thường (không còn `animate-*` của Tailwind) vì utility không nhắm được `::after`; reduced motion xử lý bằng media query trong CSS thay cho `motion-reduce:animate-none`.
- **Quyết định:** banner "Your turn" dùng thêm `play-ready-inset` (lớp phủ trắng nhấp nháy) vì có `overflow-hidden`. `PlaySelectedButton` thêm `relative`.
- **Đánh đổi:** không đếm render bằng trình duyệt; kiểm tra bằng cấu trúc (chỉ TurnTimer, TurnTimeoutEnforcer, ReconnectCountdown gọi `useServerNow`).
- Gate: typecheck, lint, build, gameplay E2E PASS.

## Task 2: Motion cho bàn chơi, tay bài một hàng, lá mờ không đổi màu
- **Quyết định:** pile entry có cờ `fromMe`: lá mình đánh không bay từ hướng ghế mà dựa vào `layoutId` chung với tay. Spring chồng bài stiffness 260 / damping 26 (plan không nói).
- **Quyết định:** drag HTML5 đặt ở `div` bên trong `motion.div`; tay bài dùng wrapper `w-max mx-auto` trong khung `overflow-x-auto`.
- **Đánh đổi:** chưa chụp màn hình ở bước này.
- Gate: typecheck, lint, build, smoke 12/12, gameplay 1/1 PASS.

## Task 3: Đánh bài optimistic
- **Quyết định:** effect xoá `pendingPlay` có `eslint-disable react-hooks/set-state-in-effect` (kèm lý do); không derive vì lá cùng id có thể quay lại tay (bị cướp) làm sống lại pending cũ.
- **Đánh đổi:** đánh lá cuối cùng thì tay hiện chữ "no cards" trong chốc lát đến khi settled. Chưa thử tay luồng bị từ chối (lá bay về).
- Gate: test:web 5/5, typecheck, lint, build, smoke 12/12, gameplay 1/1 PASS.
