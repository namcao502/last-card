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

## Task 3: Vòng đời phòng trong RoomDO
- **Lệch:** thêm `worker/src/lifecycle.ts`, `room-store.ts` (truy cập storage có kiểu, tách khỏi DO để không lộ qua RPC), `room-actions.ts`; test tách `room-join`, `room-leave`. Close code mới `CLOSE_ROOM_DELETED = 4004`.
- **Quyết định:** mọi thay đổi ván đi qua `store.applyGame(transform)` (cập nhật handCount/status/turn/phase như `project()` cũ). Alarm: `setDue(purpose, at)` lưu mốc theo mục đích, alarm đặt theo mốc sớm nhất và tự đặt lại sau khi chạy.
- **Giữ như bản cũ:** người vào làm khán giả giữa ván không bị forfeit nếu họ đang là người chơi active.
- Gate: test:worker 48/48, typecheck, lint, build PASS.

## Task 4: Ván chơi, bot, hẹn giờ, chat
- **Lệch (cố ý):** `start` xoá trạng thái pause còn sót từ ván trước (bản cũ sẽ chặn mọi nước ở ván sau). `start` ghi lastSeen = now cho mọi người thật: người chưa kết nối có 30s grace thay vì bị forfeit ngay.
- **Quyết định:** 4 mục đích alarm: `idle`, `bot` (900ms), `turn` (30s), `grace` (2s sau khi người offline tới lượt / người đang tới lượt mất kết nối). Hết giờ: online -> server tự bốc; offline < 30s -> bỏ lượt; quá 30s -> forfeit. Không còn `forceTimeout`.
- **Giao thức cho client:** sau `hello` nhận `chat` (50 tin) rồi `state`; `result` đến trước `state` mà nó gây ra; `pub` null ngoài ván; `now` để tính lệch đồng hồ; `peek` không lưu, client giữ tới khi đóng. Lỗi chat là chuỗi mới (rules cũ chỉ từ chối).
- Gate: test:worker 63/63 (x3), typecheck, lint, build PASS.

## Task 5: Client chuyển sang WebSocket
- **Quyết định:** cache kết nối theo mã phòng, đếm tham chiếu, đóng sau 3s không ai dùng. Action timeout 15s; socket rớt thì action đang chờ reject "Connection lost". Lỗi mang `code` kiểu Firebase (`not-found`...) để `CreateJoin` không phải đổi. `useLobbies` poll 5s.
- **Lệch:** `useChat`/`SidePanel` bỏ `senderName` (server dùng tên ghế). Xoá `TurnTimeoutEnforcer` (server tự xử hết giờ); `GameSource.forceTimeout` giữ dạng no-op. Đóng 4004 -> toast "Room not found" và về trang chủ. Test client viết trước nhưng không chạy thấy fail.
- Gate: test:web 28/28, typecheck, lint, build, smoke+practice 22/22, test:worker 63/63 PASS; không còn import `firebase/database`/`firebase/functions`.

## Task 6: E2E trên Worker, dọn Firebase backend, tài liệu
- **Quyết định:** E2E online chạy 2 webServer (`wrangler dev` 8787 với `AUTH_EMULATOR:true`, `FIREBASE_PROJECT_ID:demo-last-card` + Vite 3211 qua proxy) và Auth emulator qua `firebase emulators:exec --only auth`. Test từ chối/chậm dùng `page.routeWebSocket`.
- **Lưu ý:** test tắt/bật chat cần chờ 1,1s trước tin tiếp theo vì Worker giới hạn 1 tin/giây và nhanh hơn Firebase cũ (đúng thiết kế). `wrangler dev` cần `dist/` có sẵn (`npm run build`).
- **Main thread:** viết lại `docs/DEPLOY.md` cho Cloudflare, xoá `docs/app-check-setup.md` (App Check chỉ dành cho Functions cũ).
- Gate: gameplay+online 8/8 x3, smoke+practice 22/22, test:web 28, test:worker 63, test:engine 174, typecheck (web, worker), lint, build PASS.

## Deploy todo
- `npx wrangler login` (người dùng), rồi `npm run cf:deploy`.
- Gắn custom domain trong dashboard Cloudflare; thêm domain vào Firebase Authentication > Authorized domains.
- `VITE_FIREBASE_PROJECT_ID` (.env.production) phải bằng `FIREBASE_PROJECT_ID` (wrangler.jsonc), nếu không mọi token bị từ chối.
