# Cloudflare Migration Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Chạy toàn bộ Last Card trên một Cloudflare Worker: static assets (SPA) + API + Durable Objects cho phòng chơi, qua WebSocket. Chỉ giữ Firebase Auth (đăng nhập Google, gói miễn phí); bỏ Realtime Database và Cloud Functions, nên không còn phụ thuộc billing Google.

**Expected outcome (acceptance criteria):**
- [ ] `npm run build && npx wrangler dev` phục vụ SPA và `/api/*` trên một cổng; `npx wrangler deploy` là lệnh deploy duy nhất (cần `wrangler login` của người dùng).
- [ ] Mọi luật server cũ giữ nguyên: chỉ server ghi state; nước đi kiểm bằng `isMoveLegal` + `applyMove`; bài trên tay chỉ gửi cho chủ; Eye chỉ gửi cho người xem; người ẩn danh bị từ chối; rate limit; chat 1 tin/giây, 280 ký tự, tên = tên ghế; chủ phòng tắt chat; báo cáo lưu lại; bot đi sau ~900ms; hết 30s lượt thì server tự áp nước mặc định; mất kết nối 30s thì bỏ lượt rồi chuyển khán giả; chủ phòng rời thì chuyển chủ; phòng không ai online 30 phút thì bị xoá.
- [ ] Client không còn import `firebase/database` hay `firebase/functions`; chỉ `firebase/app` + `firebase/auth`.
- [ ] Test Worker (vitest + `@cloudflare/vitest-pool-workers`) phủ các luật trên; engine test, `test:web`, smoke, practice và E2E online (auth emulator + `wrangler dev`) pass.
- [ ] Xoá `functions/`, `database.rules.json`, cấu hình database/functions trong `firebase.json`; CLAUDE.md, README, scripts cập nhật.

**Architecture:**
- Một Worker `worker/src/index.ts`: `assets` (`./dist`, `not_found_handling: "single-page-application"`, `run_worker_first: ["/api/*"]`).
- `DirectoryDO` (singleton): cấp mã phòng 4 ký tự (bảng chữ hiện tại của `genCode`), danh sách phòng công khai (thay `lobbies/`).
- `RoomDO` (một instance mỗi mã phòng, SQLite storage): meta, seats, members, participants, `GameState`, chat (50 tin cuối), chatMuted, reports, rate limit, presence = các WebSocket đang mở. Một alarm duy nhất, đặt theo mốc sớm nhất trong: bot đi, hết giờ lượt, hết grace mất kết nối, dọn phòng bỏ trống.
- Giao thức (`packages/protocol/src/index.ts`, dùng chung client/worker, zod cho tin client gửi):
  - HTTP (header `Authorization: Bearer <Firebase ID token>`): `POST /api/rooms` (tạo phòng), `GET /api/lobbies` (duyệt phòng).
  - WebSocket `GET /api/rooms/:code/ws`: tin đầu tiên `{ type: 'hello', token }`; sau đó `{ type: 'action', id, action, args }` -> `{ type: 'result', id, ok, error? }`. Server đẩy `{ type: 'state', meta, seats, pub, presence, hand, drawnPlayableCardId, chatMuted }` sau mỗi thay đổi (snapshot theo từng kết nối), `{ type: 'peek', ... }` cho Eye, `{ type: 'chat', messages }` (đầu tiên 50 tin, sau đó từng tin mới).
  - `action` là union: `join`, `addBot`, `removeBot`, `becomeAudience`, `leave`, `deleteRoom`, `returnToLobby`, `start`, `move`, `pause`, `resume`, `chat`, `report`, `setChatMuted`.
- Auth: `jose` kiểm ID token Firebase (JWKS `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`, `iss = https://securetoken.google.com/<projectId>`, `aud = <projectId>`, từ chối `firebase.sign_in_provider === 'anonymous'`). Khi biến môi trường `AUTH_EMULATOR === 'true'` (chỉ dev/test) thì chấp nhận token không ký của Auth emulator (chỉ decode, vẫn kiểm `aud` và provider).
- Dev: Vite `server.proxy` `/api` -> `http://127.0.0.1:8787` (`ws: true`), chạy song song `wrangler dev`.

**Assumptions:**
- Mã phòng vẫn là id phòng (như hiện tại, `roomId === code`).
- Không chuyển dữ liệu cũ (RTDB đang trống, project mới).
- Báo cáo chat lưu trong storage của `RoomDO` và bị xoá cùng phòng (khác bản Firebase); trang Privacy sửa câu này. Xem báo cáo: tạm thời qua log `console.log` có cấu trúc (Workers Logs), ghi vào Deploy todo.
- Online bị ẩn bằng `VITE_ONLINE_ENABLED` cho tới Task 5; practice luôn bật.

---

### Task 1: Static hosting trên Worker, ẩn ván online

**Files:**
- Create: `wrangler.jsonc` (chỉ `assets`, chưa có `main`), `public/_headers` (5 security header trong `src/security-headers.ts` + `/sw.js` `Cache-Control: no-cache`).
- Modify: `package.json` (devDep `wrangler`; scripts `cf:dev`, `cf:deploy`), `src/vite-env.d.ts` (`VITE_ONLINE_ENABLED`), trang chủ / `Hero` / `SiteHeader` / `SignInGate` (khi online tắt: ẩn tạo/vào/duyệt phòng, hiện dòng "Chơi online sắp có"; nút "Chơi thử với bot" luôn hiện), i18n.

**Tests:**
- Unit: `isOnlineEnabled(value)` (`undefined`/`'true'` -> true, `'false'` -> false).
- Smoke vẫn pass (dev mặc định bật online).
- Kiểm bằng lệnh: build với `VITE_ONLINE_ENABLED=false`, `npx wrangler dev`, `curl` `/`, `/practice`, `/privacy`, `/khong-co` trả 200 (SPA fallback) và có `x-frame-options: DENY`; `/sw.js` có `cache-control: no-cache`.

---

### Task 2: Worker, giao thức, auth, DirectoryDO, RoomDO khung

**Files:**
- Create: `packages/protocol/` (package `@last-card/protocol`, source TS như engine), `worker/src/index.ts`, `worker/src/auth.ts`, `worker/src/directory.ts`, `worker/src/room.ts`, `worker/tsconfig.json`, `worker/vitest.config.ts`, `worker/test/*.test.ts`.
- Modify: `wrangler.jsonc` (`main`, `durable_objects` bindings, `migrations` với `new_sqlite_classes`, `vars.FIREBASE_PROJECT_ID`, `vars.AUTH_EMULATOR`), `package.json` (scripts `test:worker`, typecheck worker).

**Logic:**
- Router: `POST /api/rooms` (auth -> Directory cấp mã -> `RoomDO.init(host, name, config, isPublic)`), `GET /api/lobbies`, `GET /api/rooms/:code/ws` (forward tới `RoomDO`), còn lại 404 JSON.
- `RoomDO` nhận WebSocket bằng Hibernation API (`ctx.acceptWebSocket`, `serializeAttachment` giữ uid sau `hello`); tin trước `hello` hợp lệ -> đóng socket 4001.
- Port nguyên `createRoom` của `functions/src/rooms.ts` (validate config bằng `ruleConfigSchema`, tên, maxPlayers) và rate limit `RATE_LIMITS` của `functions/src/ratelimit.ts` (lưu trong storage của DO / Directory theo uid).

**Tests:** token hợp lệ / thiếu / ẩn danh / sai `aud` (ký bằng khoá test qua JWKS giả hoặc chế độ emulator); tạo phòng trả mã 4 ký tự; `hello` sai bị đóng; lobby công khai xuất hiện trong `GET /api/lobbies`, phòng riêng thì không.

---

### Task 3: Vòng đời phòng trong RoomDO

**Files:** `worker/src/room.ts` (+ tách `worker/src/room-actions.ts` nếu > 400 dòng), `worker/test/room.test.ts`.

**Logic:** port hành vi từ `functions/src/rooms.ts` và `functions/src/lifecycle.ts`: `join` (người chơi / khán giả khi đang chơi, `MAX_AUDIENCE`, giới hạn 1 lần quay lại qua `participants`), `addBot`, `removeBot`, `becomeAudience`, `leave` (chuyển chủ bằng `pickNextHost`, người thật cuối rời -> xoá phòng), `deleteRoom` (chỉ chủ), `returnToLobby`. Mỗi thay đổi: đồng bộ entry ở `DirectoryDO` như `syncLobby`, rồi đẩy `state` cho mọi kết nối. Dọn phòng: alarm `ROOM_IDLE_MS` sau khi socket cuối đóng -> `deleteAll()` + gỡ khỏi Directory.

**Tests:** port các case của `functions/test/lifecycle.test.ts` và luồng phòng trong `functions/test/game.integration.test.ts`; thêm: phòng bỏ trống bị dọn khi alarm chạy (`runDurableObjectAlarm`).

---

### Task 4: Ván chơi, bot, hẹn giờ, chat trong RoomDO

**Files:** `worker/src/game.ts` (logic thuần trên state của phòng), `worker/src/room.ts`, `worker/test/game.test.ts`, `worker/test/chat.test.ts`.

**Logic:** port `functions/src/game.ts` và `functions/src/bots.ts`:
- `start`, `move` (người gửi phải là uid của kết nối; không khi `paused`; Eye: `peek` chỉ gửi người chơi đó), `pause`/`resume` (chỉ chủ; resume đặt lại hạn).
- Projection theo kết nối: `pub` = `redactFor(state, null)` + `turnDeadline` + `rev`, `hand` chỉ của uid đó, `seats` như `projection` cũ.
- Alarm: bot đi sau 900ms (`botChooseMove`, sai luật -> bốc như cũ); hết `TURN_MS` thì server tự `applyMove` nước mặc định (không cần client gọi `forceTimeout`); người offline: bỏ lượt trong 30s grace rồi `forfeit`.
- Chat: `chat` (trim, 280, 1 tin/giây/uid, tên = tên ghế, bị tắt -> lỗi), `report` (tin phải tồn tại, không tự báo, trùng -> ok không ghi thêm; `console.log` JSON `{ event: 'chat_report', ... }`), `setChatMuted` (chỉ chủ, không tự tắt).

**Tests:** port `functions/test/game.integration.test.ts` (luồng ván, nước sai, không lộ bài) và các luật chat của `functions/test/rules.test.ts`; thêm: bot tự đi khi alarm chạy, hết giờ lượt tự áp nước mặc định, Eye chỉ tới đúng người.


---

### Task 5: Client chuyển sang WebSocket

**Files:**
- Create: `lib/realtime/client.ts` (`RoomConnection`: mở WS, gửi `hello` với `getIdToken()`, tự kết nối lại có backoff, `action()` trả Promise theo `id`, phát sự kiện state/chat/peek), `lib/realtime/api.ts` (`createRoom`, `listLobbies` qua `fetch` + Bearer), `lib/realtime/useRoomConnection.ts`.
- Modify: `lib/hooks/useRoom.ts`, `useHand.ts`, `usePeek.ts`, `useChat.ts`, `usePresence.ts`, `useLobbies.ts`, `lib/functions.ts` (thay callable bằng `action`), `components/game/source/OnlineGameSource.tsx`, `components/game/ConnectionBanner.tsx`, `components/lobby/*` đang import `firebase/database` / `lib/functions`, `lib/loading/loading-store.ts`, `vite.config.ts` (proxy `/api` ws), bỏ `lib/firebase/db.ts` và phần functions trong `lib/firebase`.
- Bỏ `VITE_ONLINE_ENABLED=false` mặc định (online bật lại).

**Logic:** giữ nguyên API các hook (tên field, kiểu `RoomMeta`/`SeatRow`/`PublicState`/`ChatMsg`) để component không phải đổi; một `RoomConnection` dùng chung cho mọi hook của cùng phòng (context hoặc cache theo mã). Lỗi `result` -> reject `Error(message)` như callable cũ để toast giữ nguyên. `serverTimeOffset`: server gửi `now` trong mỗi `state`, client tính offset.

**Tests:** unit cho `RoomConnection` với WebSocket giả (khớp `id` trả lời, reconnect gửi lại `hello`); typecheck, lint, build, test:web, smoke, practice.

---

### Task 6: E2E trên Worker, dọn Firebase backend, tài liệu

**Files:**
- Modify: `playwright.emulator.config.ts` (webServer: `npm run build` rồi `npx wrangler dev --var AUTH_EMULATOR:true` + Vite dev có proxy, hoặc chỉ `wrangler dev` phục vụ `dist`; Auth emulator qua `firebase emulators:exec --only auth`), `package.json` scripts (`test:e2e:gameplay`, bỏ `emulators`, `test:rules`, `test:emulator`), `firebase.json` (chỉ còn `emulators.auth`), CI workflow nếu có, `CLAUDE.md`, `README.md`, `lib/legal/en.ts`, `vi.ts` (Cloudflare thay Firebase Database/Functions/Hosting; báo cáo xoá cùng phòng), `docs/pre-publish-checklist.md`.
- Delete: `functions/`, `database.rules.json`, `apphosting`/hosting config còn sót, `.firebaserc` nếu không còn cần cho Auth emulator (giữ nếu cần).

**Tests:** `gameplay.spec.ts` + `online.spec.ts` pass 3 lần liên tiếp trên backend mới (bỏ case `page.route('**/submitMove')`: viết lại bằng cách chặn tin `move` -- nếu Playwright không chặn được frame WebSocket thì dùng `page.routeWebSocket` để trả `result` lỗi); smoke, practice, engine, worker, test:web pass.

## Deploy todo
- `npx wrangler login` (người dùng), `npm run build && npx wrangler deploy`.
- Gắn custom domain trong Cloudflare dashboard (Workers > Domains & Routes) với domain đã mua.
- Firebase console > Authentication > Settings > Authorized domains: thêm domain đó; tắt các API Firebase không dùng nữa.
- Xem báo cáo chat: Workers Logs, lọc `event = chat_report`.
