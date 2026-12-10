# Cloudflare migration - implementation notes

## Task 1: Static hosting trên Worker, ẩn ván online
- **Quyết định:** khi online tắt, header ẩn luôn nút đăng nhập Google (chỉ cần cho online); `RoomDialogs` bỏ qua `?create/?browse/?join/?room`; `/play` về `/`.
- **Lệch:** `/sw.js` chỉ `Cache-Control: no-cache` (Firebase cũ là `no-cache, no-store, must-revalidate`). `.wrangler/` thêm vào `.gitignore` (main thread).
- Kiểm bằng `wrangler dev`: `/`, `/practice`, `/privacy`, `/no-such-page` 200 + `x-frame-options: DENY`; `/sw.js` có `no-cache`.
- Gate: test:web 22/22, typecheck, lint, build, smoke+practice 22/22 PASS.

## Task 2: Worker, giao thức, auth, DirectoryDO, RoomDO khung
- **Lệch:** `@cloudflare/vitest-pool-workers` đã đổi tên -> dùng `@cloudflare/vitest-plugin`; config `worker/vitest.config.mts` (root là CommonJS). Test viết sau code (không thấy fail trước).
- **Lệch:** `POST /api/rooms` chỉ trả `{ code }` (bản cũ trả thêm `roomId`, vốn bằng code). Tài khoản ẩn danh trên WS đóng mã 4003 (token sai 4001).
- **Quyết định:** `@last-card/protocol` nối bằng `file:` như engine. RoomDO dùng `ctx.storage.kv` với key `meta`, `seats`, `members`, `participants`, `lastSeen`; DirectoryDO dùng bảng SQLite `room_code`, `lobby`, `rate_limit`. Rate limit tạo phòng nằm ở Directory.
- **Lưu ý:** tạo lại `Env` bằng `CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false npx wrangler types worker/worker-configuration.d.ts --strict-vars false` (không thì kéo `VITE_*` từ `.env.local`).
- Gate: test:worker 21/21, typecheck web/worker/engine, lint, build, test:web PASS; `wrangler dev`: `POST /api/rooms` không token -> 401 JSON, SPA vẫn phục vụ.
