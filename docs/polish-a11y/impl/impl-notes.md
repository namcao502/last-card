# Polish / a11y - implementation notes

## Task 1: Mã lỗi cho engine và Worker, dịch ở client
- **Quyết định:** `reject()` trong `packages/engine/src/reasons.ts`; text `reason` tiếng Anh giữ nguyên. `RealtimeError` giữ `code` kiểu Firebase (cho `CreateJoin`) và thêm `reasonCode`, `details`. Detail `kind`/`color` dịch qua `t.cards`/`t.colors`.
- **Lệch:** gộp mã: hai lỗi "lá cuối là shield/counter" dùng `lastCardShield`; recycled gift dùng `chooseGift`; hai lỗi discard/không có lá dùng chung mã. Test worker sửa để kỳ vọng thêm `code` (so khớp tuyệt đối).
- **Bỏ qua:** convention-lint (quy tắc độ dài comment của repo công ty, và file sinh `worker-configuration.d.ts`), không áp dụng cho dự án này.
- Gate: engine 179, worker 63, web 37, typecheck (web, worker), lint, build, smoke+practice 22 PASS.
