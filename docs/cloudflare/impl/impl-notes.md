# Cloudflare migration - implementation notes

## Task 1: Static hosting trên Worker, ẩn ván online
- **Quyết định:** khi online tắt, header ẩn luôn nút đăng nhập Google (chỉ cần cho online); `RoomDialogs` bỏ qua `?create/?browse/?join/?room`; `/play` về `/`.
- **Lệch:** `/sw.js` chỉ `Cache-Control: no-cache` (Firebase cũ là `no-cache, no-store, must-revalidate`). `.wrangler/` thêm vào `.gitignore` (main thread).
- Kiểm bằng `wrangler dev`: `/`, `/practice`, `/privacy`, `/no-such-page` 200 + `x-frame-options: DENY`; `/sw.js` có `no-cache`.
- Gate: test:web 22/22, typecheck, lint, build, smoke+practice 22/22 PASS.
