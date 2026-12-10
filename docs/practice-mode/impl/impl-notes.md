# Practice mode - implementation notes

## Task 1: GameSource context
- **Quyết định:** `submitMove`, `forceTimeout`, `setPaused` trong `OnlineGameSource` dùng `useCallback` để timer auto-draw 700ms không bị reset khi presence/peek đổi. `GameTable` không còn prop; `GameTable` chỉ được render ở `components/lobby/Lobby.tsx`.
- **Đánh đổi:** `RoundEndDialog`/`TurnTimeoutEnforcer` còn import type-only từ `useRoom` (không ảnh hưởng bundle). `roundEnd.onHome` chưa dùng ở online (giữ nguyên hành vi).
- Gate: typecheck, lint, build, test:web 12/12, smoke 14/14, gameplay 1/1 PASS.

## Task 2: Driver luyện tập + PracticeGameSource
- **Phát hiện:** `botChooseMove` đánh recycle mà không điền màu/mục tiêu/quà của lá được sao chép, `isMoveLegal` từ chối. Online không kẹt vì `driveBots` đổi sang bốc, nhưng bot phí lá. Main thread sửa trong `bot.ts` (inputs lấy theo `recycleTarget`; recycle luôn chọn màu; recycled minus không dump) + 2 test mới. `safeBotMove` (fallback bốc) vẫn giữ trong driver, giống server.
- **Lệch:** `publicView` của server bỏ `phase`, `pendingUntil`, `recycleCopies` mà `GameTable` có đọc; `toView` trải toàn bộ redacted view.
- **Quyết định:** thêm `clockOffsetMs` vào `GameSourceValue`; `useServerNow` chuyển vào `components/game/source/`, online chỉ subscribe `.info/serverTimeOffset` một lần.

## Task 3: Trang /practice
- **Quyết định:** chat, `LeaveRoomButton`, `ConnectionBanner` gom vào `OnlineOnly.tsx`, `React.lazy` chỉ khi online -> online các phần này hiện trễ một nhịp. Practice: cột phải chỉ là `GameLog`.
- Kiểm tra chunk trên `vite preview`: `/practice` không tải chunk `db-*`, `OnlineOnly`, `usePresence`, `PlayPage`.
- **Lưu ý:** smoke lần đầu sau build fail 2 case `toBeVisible`, 2 lần chạy lại pass 15/15 (nghi Vite dev khởi động lạnh).
- Gate: engine 174/174, test:web 19/19, typecheck, lint, build, smoke 15/15, gameplay 1/1 PASS.
