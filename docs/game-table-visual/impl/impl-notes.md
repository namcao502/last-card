# Game table visual - implementation notes

## Task 1: Mặt sau lá bài, mặt bàn, quạt lá ở ghế
- **Quyết định:** `CardBack` có thêm prop `style` để xếp lệch trong chồng bốc. Nỉ lùi vào 14px trong viền gỗ.
- Gate: typecheck, lint, build, smoke 12/12, gameplay 1/1 PASS.

## Task 2: Tabs Lịch sử/Chat và bottom sheet trên mobile
- **Lệch:** `GameLog` thêm prop `embedded` (plan không liệt kê) để bỏ header và chiều cao cố định trong tab. `ChatPanel` nhận `chat` (kết quả `useChat`) thay cho `roomId`/`senderName`.
- **Quyết định:** trên mobile `SidePanel` vẫn mount khi sheet đóng (dịch ra ngoài màn + `inert`) để badge chưa đọc còn chạy; desktop/mobile loại trừ nhau nên chỉ có một listener chat.
- **Đánh đổi:** chưa nhìn tận mắt kích thước tabs, quạt lá, viền gỗ.
- Gate: typecheck, lint, build, test:web, smoke 12/12, gameplay 1/1 PASS.

## Task 3: Âm thanh và hiệu ứng cộng bài
- **Lệch:** `lib/sound.ts` đã tồn tại (bản cũ `isMuted`/`setMuted`/`play`, không ai import) nên viết lại thay vì tạo mới.
- **Lệch:** rung chồng bài dùng `useAnimationControls` thay vì đổi `key` theo total; đổi key sẽ remount nút bốc và các lá có `layoutId`.
- **Quyết định:** âm 'draw' chỉ khi tay tăng từ độ dài trước > 0 (lúc vào phòng và chia bài không kêu); 'play' bỏ qua lá đầu tiên khi vừa mount. Rung cả khi stack đi từ 0 lên N; người vào giữa stack bị rung một lần.
- **Đánh đổi:** chưa nghe/xem thử trên trình duyệt.
- Gate: test:web 7/7, typecheck, lint, build, smoke 12/12, gameplay 1/1 PASS.
