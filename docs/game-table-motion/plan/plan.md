# Game Table Motion Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git (branch `fix/audit-hardening`)

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Màn chơi mượt hơn mà vẫn dùng DOM: hết render lại cả bàn mỗi 500ms, lá bài bay giữa tay và chồng bài bằng Motion, đánh bài phản hồi ngay (optimistic), tay bài gọn trên một hàng.

**Expected outcome (acceptance criteria):**
- [ ] `GameTable` không còn gọi `useServerNow`; khi không có hành động nào, `GameTable` không render lại (đồng hồ lượt và đếm ngược reconnect vẫn chạy mỗi 500ms trong component riêng).
- [ ] Hết giờ lượt vẫn gọi `forceTimeout` như cũ (người đang tới lượt gọi ngay, người khác chờ thêm `TIMING.timeoutBackupMs`).
- [ ] Đánh một lá từ tay: lá rời tay và bay lên chồng bài ngay khi bấm, không chờ server; server từ chối thì lá bay ngược về tay và có toast lỗi.
- [ ] Lá đối thủ/bot đánh vẫn bay vào từ hướng ghế của người đánh (như `FlyIn` hiện tại).
- [ ] Lá mới bốc vào tay xuất hiện bằng hiệu ứng bay từ phía chồng bài xuống; các lá còn lại dịch chỗ mượt (không nhảy) khi tay thay đổi.
- [ ] Tay bài nằm một hàng, căn giữa; trên màn hẹp cuộn ngang thay vì xuống hàng.
- [ ] Lá không đánh được chỉ mờ đi (giữ nguyên màu), không còn bị chuyển sang màu nâu xám.
- [ ] Hiệu ứng nhấp nháy `turn-glow` và `play-ready` chỉ animate `opacity`/`transform`, không animate `box-shadow`.
- [ ] Người dùng bật "reduce motion" thì không có chuyển động bay (Motion `reducedMotion="user"`).
- [ ] Unit test cho logic optimistic pass; smoke 12 + gameplay E2E pass; typecheck, lint, build pass.

**Architecture:** Mọi thứ phụ thuộc đồng hồ (thanh thời gian, chữ "28s", cưỡng chế hết giờ, đếm ngược reconnect) tách thành component nhỏ tự gọi `useServerNow`. Lá bài dùng `motion` với `layoutId = card.id` trong một `LayoutGroup`, nên cùng một lá chuyển từ tay sang chồng bài thì Motion tự tạo đường bay. Optimistic play là một state `pendingPlay` cục bộ, hiển thị qua một helper thuần có unit test.

**Assumptions:**
- Không dùng `memo` cho `GameCard`: sau khi bỏ tick 500ms, bàn chỉ render khi state thật đổi; memo cần ổn định mọi callback, chưa đáng.
- Lá mới bốc bay vào từ phía trên khu tay bài (hướng chồng bài), không đo chính xác toạ độ chồng bài.
- Chỉ lá **đánh** được optimistic; bốc bài, shield, counter vẫn chờ server (không biết trước lá nào sẽ bốc).
- Test web dùng vitest ở root (đã có v4), thêm script `test:web`; không thêm thư viện test React.

**Tech Stack:** React 19, `motion` (`motion/react`: `motion`, `LayoutGroup`, `AnimatePresence`, `MotionConfig`), Vite, vitest, Playwright.

---

### Task 1: Tách đồng hồ khỏi bàn chơi và bỏ animate box-shadow

**Files:**
- Create: `components/game/table/TurnTimer.tsx` -- `TurnTimerPill` (chữ "Ns" ở thanh trên) và `TurnTimerBar` (vạch dưới banner "Your turn"); mỗi cái tự gọi `useServerNow`.
- Create: `components/game/table/TurnTimeoutEnforcer.tsx` -- component trả `null`, chứa nguyên effect `forceTimeout` đang ở `GameTable.tsx` (dòng 86-97), tự gọi `useServerNow`.
- Modify: `components/game/GameTable.tsx` -- bỏ `useServerNow`, `timerSecs`, `timerPct`; gắn 3 component trên; bỏ prop `serverNow` truyền cho `RoundTable`.
- Modify: `components/game/RoundTable.tsx` -- bỏ prop `serverNow`; đếm ngược reconnect của ghế offline chuyển vào component con `ReconnectCountdown` tự gọi `useServerNow`, chỉ mount khi ghế offline.
- Modify: `src/globals.css` -- viết lại keyframes `turn-glow`, `play-ready` (Logic).

**Shape:**
```tsx
export function TurnTimerPill({ deadline }: { deadline: number | null }): JSX.Element | null;
export function TurnTimerBar({ deadline }: { deadline: number | null }): JSX.Element | null;
interface TurnTimeoutEnforcerProps {
  roomId: string; myId: string;
  turnId: string | null | undefined; turnDeadline: number | null | undefined;
  phase: RoomMeta['phase']; paused: boolean; turnOnline: boolean;
}
export function TurnTimeoutEnforcer(props: TurnTimeoutEnforcerProps): null;
```

**Logic:**
- `deadline` truyền vào là `pub.turnDeadline` khi `meta.phase` thuộc `ACTIONABLE_PHASES`, ngược lại `null`; công thức giây, phần trăm, ngưỡng đỏ `TIMING.timerWarnSeconds` và `aria-label` giữ y như hiện tại.
- `TurnTimeoutEnforcer` giữ nguyên điều kiện và guard `firedRef` theo key `turnId:turnDeadline`; `turnOnline = presence[turnId]?.online !== false`.
- `turn-glow` / `play-ready`: thay vì đổi `box-shadow` theo keyframe, đặt `box-shadow` tĩnh trên pseudo-element `::after` (inset 0, `border-radius: inherit`, `pointer-events: none`) và chỉ animate `opacity` (0 -> 1 -> 0) cùng `transform: scale(1 -> 1.04)`. Class `animate-turn-glow` / `animate-play-ready` cần `position: relative` trên phần tử; kiểm tra ghế (`SeatChip`) và banner đã có `relative`.

**Tests** (không có test component; cổng của task):
- Tạm thêm một biến đếm render vào `GameTable` (log ra console), mở một ván với bot trên local, xác nhận đứng yên 5 giây thì số lần render không tăng trong khi chữ "Ns" vẫn đếm; **xoá biến đếm trước khi báo xong**.
- `npm run test:e2e:gameplay` pass (hết giờ vẫn được cưỡng chế qua luồng bot).
- `npm run typecheck`, `npm run lint`, `npm run build` pass.
- Ghi chú: banner "Your turn" có `overflow-hidden` nên bóng ngoài của `::after` bị cắt; ở đó dùng bóng `inset` hoặc chỉ nhấp nháy `opacity` của lớp phủ sáng.

---

### Task 2: Motion cho bàn chơi, tay bài một hàng, lá mờ không đổi màu

**Files:**
- Modify: `package.json` -- `npm install motion`.
- Modify: `components/game/GameTable.tsx` -- bọc phần return bằng `<MotionConfig reducedMotion="user">` + `<LayoutGroup>`; tay bài và chồng bài dùng `motion`.
- Modify: `components/game/GameCard.tsx` -- đổi style `dimmed`.
- Modify: `components/game/table/primitives.tsx` -- xoá `FlyIn` (không còn ai dùng).

**Logic:**
- **Tay bài:** một hàng `flex-nowrap`, `justify-center` khi vừa, `overflow-x-auto` khi tràn (dùng `justify-content: safe center` hoặc wrapper `w-max mx-auto` để lá đầu không bị cắt khi cuộn); giữ chồng lá `marginLeft: -28` và `pt-6` cho lá nhấc lên. Mỗi lá là `motion.div` với `layout` + `layoutId={c.id}`, bọc trong `AnimatePresence initial={false}`; lá mới vào: `initial={{ y: -80, opacity: 0 }}` -> `animate={{ y: 0, opacity: 1 }}`. Spring nhẹ (`type: 'spring', stiffness ~500, damping ~35`). Giữ nguyên drag HTML5 (`draggable`, `onDragStart`...) -- `motion.div` của Motion có `drag` riêng, **không** bật; nếu prop `onDragStart` xung đột kiểu với Motion thì đặt drag HTML5 lên một `div` bên trong `motion.div`.
- **Chồng bài:** mỗi lá trong `pile` là `motion.span` với `layoutId={c.id}`, vị trí scatter đặt qua `animate={{ x: dx, y: dy, rotate: rot }}` (không dùng `style.transform` vì Motion ghi đè transform). Lá trên cùng của đối thủ: `initial={{ x: fromX, y: fromY, opacity: 0 }}` thay cho `FlyIn` (giữ cách tính `fromX/fromY` hiện tại). Lá thứ hai trở xuống không animate lại.
- **`dimmed`:** bỏ `brightness-50 saturate-50`; thay bằng `opacity-45` (giữ màu) và `cursor-not-allowed` không cần. Lá được chọn/đánh được giữ nguyên style hiện tại.
- Không đổi aria-label nút bốc (`/^draw/` mà E2E dùng) và luồng chọn/đánh.

**Tests** (cổng của task):
- `npm run typecheck`, `npm run lint`, `npm run build` pass.
- `npm run test:e2e` (smoke 12) và `npm run test:e2e:gameplay` pass.
- Chạy local một ván với bot, chụp màn tay bài trên viewport 1280 và 390 (một hàng, cuộn ngang ở 390), lá mờ còn màu.

---

### Task 3: Đánh bài optimistic, lá bay tay -> chồng bài và bay ngược khi bị từ chối

**Files:**
- Create: `components/game/table/pending-play.ts` -- helper thuần.
- Create: `components/game/table/pending-play.test.ts` -- vitest.
- Modify: `components/game/GameTable.tsx` -- state `pendingPlay`, dùng helper khi render tay và chồng bài.
- Modify: `package.json` -- script `"test:web": "vitest run components lib"`.

**Shape:**
```ts
export interface PendingPlay { cardIds: string[]; cards: Card[] }
// Hand without the cards still in flight.
export function visibleHand(hand: Card[], pending: PendingPlay | null): Card[];
// Settled once the server hand no longer holds any of the played ids.
export function isPendingSettled(pending: PendingPlay, hand: Card[]): boolean;
```

**Logic:**
- `submit(move)`: chỉ khi `move.type === 'play'` thì trước khi gọi `callSubmitMove` đặt `pendingPlay = { cardIds: move.cardIds, cards }` (lấy từ `hand`). Lỗi -> `setPendingPlay(null)` + toast như cũ; lá xuất hiện lại trong tay với cùng `layoutId` nên Motion tự cho bay về.
- Effect: khi `pendingPlay` khác null và `isPendingSettled(pendingPlay, hand)` -> `setPendingPlay(null)`. Thành công thì không xoá ngay khi promise resolve (snapshot `hands` có thể đến sau); chỉ xoá khi settled hoặc lỗi.
- Render: tay = `visibleHand(sortedHand, pendingPlay)`; chồng bài hiển thị thêm `pendingPlay.cards` trên cùng (sau `pile`, bỏ lá nào đã có trong `pile` theo id), cùng `layoutId={c.id}` nên lá bay thẳng từ vị trí trong tay lên chồng bài trong cùng một lần render. Khi server trả `discardTop` có cùng id, `pile` thêm lá đó: cùng key/layoutId nên không bay lại. Lá do mình đánh không dùng `initial` hướng ghế (đã có layoutId).
- Combo nhiều lá: tất cả lá bay lên; khi settled, chỉ `discardTop` ở lại (giống hiện tại, chồng bài chỉ lưu `discardTop`).
- `autoDraw`, `tryPlay` (kiểm tra `hand`) vẫn dùng `hand` thật, không dùng `visibleHand`; nhưng khi `pendingPlay` khác null thì chặn `toggle`/`tryPlay`/nút bốc để không gửi move thứ hai trong lúc chờ.

**Tests** (`pending-play.test.ts`, viết trước):
- `visibleHand_NoPending_ReturnsHandUnchanged`
- `visibleHand_Pending_RemovesPlayedIds` (giữ thứ tự các lá còn lại)
- `isPendingSettled_IdsStillInHand_False`
- `isPendingSettled_NoIdsInHand_True`
- `isPendingSettled_SomeIdsLeft_False` (combo mới rời một phần)
- Cổng: `npm run test:web`, typecheck, lint, build, smoke + gameplay E2E pass; thử local: đánh một lá thấy bay ngay; tạm đổi `callSubmitMove` ném lỗi (hoặc đánh lá server từ chối) thấy lá bay về + toast, **bỏ thay đổi tạm trước khi báo xong**.
