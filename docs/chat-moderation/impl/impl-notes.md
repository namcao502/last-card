# Chat moderation - implementation notes

## Task 1: RTDB rules cho báo cáo và tắt chat
- **Lệch (main thread):** `targetName` của báo cáo phải bằng `name` của tin gốc (plan chỉ yêu cầu có field; để `isString` thì client ghi được chuỗi tuỳ ý).
- **Quyết định:** seed thêm member dave, erin vì giới hạn 1 tin/giây mỗi người.
- Gate: test:rules 25/25 PASS.

## Task 2: Client: chặn, báo cáo, tắt chat
- **Lệch:** thêm `ChatMessageMenu.tsx` (plan không liệt kê) để `ChatPanel` gọn; menu hiện ngay dưới tin thay vì nổi để không bị khung cuộn cắt. Thêm chuỗi "Bật lại chat" cho chủ phòng.
- **Quyết định:** `block`/`unblock` đọc lại `localStorage` trước khi ghi để không đè thay đổi từ tab khác.
- **Đánh đổi:** chưa thử menu chat trên trình duyệt; E2E hiện tại không mở chat.
- Gate: test:web 12/12, typecheck, lint, build, smoke 12/12, gameplay 1/1 PASS.

## Deploy todo
- Báo cáo nằm ở `reports/{roomId}/{reporterUid}/{msgId}` trong RTDB; chỉ đọc được qua Firebase console (hoặc nền tảng thay thế).
