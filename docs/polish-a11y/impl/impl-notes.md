# Polish / a11y - implementation notes

## Task 1: Mã lỗi cho engine và Worker, dịch ở client
- **Quyết định:** `reject()` trong `packages/engine/src/reasons.ts`; text `reason` tiếng Anh giữ nguyên. `RealtimeError` giữ `code` kiểu Firebase (cho `CreateJoin`) và thêm `reasonCode`, `details`. Detail `kind`/`color` dịch qua `t.cards`/`t.colors`.
- **Lệch:** gộp mã: hai lỗi "lá cuối là shield/counter" dùng `lastCardShield`; recycled gift dùng `chooseGift`; hai lỗi discard/không có lá dùng chung mã. Test worker sửa để kỳ vọng thêm `code` (so khớp tuyệt đối).
- **Bỏ qua:** convention-lint (quy tắc độ dài comment của repo công ty, và file sinh `worker-configuration.d.ts`), không áp dụng cho dự án này.
- Gate: engine 179, worker 63, web 37, typecheck (web, worker), lint, build, smoke+practice 22 PASS.

## Task 2: Bàn phím và a11y
- **Lệch:** sửa `components/ui/sonner.tsx` (ngoài danh sách): toast của sonner bắt được Tab và kéo focus về, làm người dùng bàn phím kẹt ~2,5s sau "Your turn"; giờ toast có `tabindex=-1`.
- **Quyết định:** chữ trên lá (số, "LC") vẽ bằng CSS `attr()` qua `Glyph` vì axe tính cả text `aria-hidden` vào `label-content-name-mismatch`; tên đọc của lá vẫn là `aria-label`. Logo header đổi `#e63946` -> `#d62839` cho đủ tương phản (4.98:1). Danh sách luật đổi `dl` -> `ul`. Escape trả focus về nút Play (phần tử đang focus khi mở overlay). Seed có lá wild: `a11y-14`.
- Gate: a11y 9/9 x3, smoke+practice+a11y 31/31, test:web 37, typecheck, lint, build PASS.

## Task 3: Kiểm tra mobile bằng giả lập thiết bị
- **Lỗi tìm ra:** trang chủ cuộn ngang trên giả lập iPhone 13 (437 > 390) vì quạt lá ở hero rộng hơn cột; sửa `CardFan` `scale-[0.75] sm:scale-100`. Không có lỗi bố cục nào khác; mọi nút chính >= 24x24.
- **Quyết định:** CI cài thêm WebKit. Test chạm trên WebKit chậm (5-7s), timeout `toHaveCount(6)` nâng lên 10s sau một lần flake.
- **Giới hạn:** giả lập không kiểm được chạm thật của iOS (callout, chọn chữ), thanh địa chỉ/`100vh`, safe-area, hiệu năng máy thật; WebKit là bản của Playwright, không phải Safari.
- Gate: mobile 10/10 x3, toàn bộ smoke/practice/a11y/mobile 41/41, typecheck, lint, build PASS.
