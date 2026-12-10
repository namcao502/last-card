# Practice Mode Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Người chưa đăng nhập chơi thử ngay với bot: route `/practice` chạy engine hoàn toàn trong trình duyệt (không Firebase, không server), dùng lại màn chơi `GameTable` qua một lớp nguồn dữ liệu chung.

**Expected outcome (acceptance criteria):**
- [ ] Trang chủ có nút "Chơi thử với bot" (không cần đăng nhập) dẫn tới `/practice`; chọn 1-5 bot (mặc định 3), bấm bắt đầu.
- [ ] Ván luyện tập dùng `GameTable` như ván online: chọn/đánh lá, overlay chọn màu/mục tiêu/quà/minus, bốc, shield/counter, Eye hiện bài đối thủ, Motion, âm thanh.
- [ ] Bot đi sau ~900ms (như server); luật do engine (`isMoveLegal` + `applyMove`) quyết định, nước sai -> toast lý do như online.
- [ ] Không đồng hồ lượt, không pause, không chat (chỉ tab Lịch sử), không nút rời phòng online; có nút "Thoát" về trang chủ. Hết ván: hộp thoại có "Chơi lại" (ván mới cùng số bot) và "Về trang chủ".
- [ ] `/practice` không tải SDK Firebase database/functions (route lazy riêng; kiểm tra chunk trên `vite preview` như lần migrate Vite).
- [ ] Ván online không đổi hành vi: smoke + gameplay E2E pass.
- [ ] Unit test cho driver luyện tập; 1 smoke E2E: vào `/practice`, bắt đầu, nút bốc hiện, bấm bốc thì nút bị khoá rồi mở lại (bot đã đi).
- [ ] typecheck, lint, build, test:web pass; chuỗi mới có trong `en`/`vi`.

**Architecture:** `GameSource` là một React context chứa mọi thứ `GameTable` đang lấy từ hook Firebase (meta, seats, pub, presence, hand, peek, submitMove, forceTimeout, pause/resume, chat). `OnlineGameSource` bọc các hook hiện có; `PracticeGameSource` tự giữ `GameState` và chiếu ra cùng hình dạng bằng `redactFor`. `GameTable` chỉ đọc `useGameSource()`.

**Assumptions:**
- Người chơi luyện tập có id cố định `'you'`, tên lấy từ nickname (rỗng thì "You"/"Bạn"); bot id `'bot-1'...`; seed `crypto.randomUUID()`; config `DEFAULT_CONFIG`.
- Không lưu ván luyện tập qua reload.
- Các module Firebase chỉ được import trong `OnlineGameSource` và các component online (chat, leave, round-end online); `GameTable` không import trực tiếp `@/lib/functions` hay `firebase/*` nữa.

---

### Task 1: `GameSource` context, `GameTable` dùng context, online giữ nguyên

**Files:**
- Create: `components/game/source/GameSource.ts` -- interface + context + `useGameSource()` (ném lỗi nếu thiếu provider).
- Create: `components/game/source/OnlineGameSource.tsx` -- provider bọc `useRoom`, `useHand`, `usePeek`, `usePresence`, `callSubmitMove`, `callForceTimeout`, `callPauseGame`, `callResumeGame`.
- Modify: `components/game/GameTable.tsx`, `components/game/table/TurnTimeoutEnforcer.tsx` (gọi `source.forceTimeout()`), `components/game/RoundEndDialog.tsx` (nhận hành động từ source), nơi render `GameTable` (tìm trong `components/`/`src/pages/PlayPage.tsx`) -- bọc `OnlineGameSource`.

**Shape:**
```ts
export type GameMode = 'online' | 'practice';
export interface GameSourceValue {
  mode: GameMode;
  roomId: string;                 // 'practice' in practice mode
  myId: string;
  myName: string;
  meta: RoomMeta | null;
  seats: SeatRow[];
  pub: PublicState | null;
  presence: Record<string, PresenceInfo>;
  hand: HandState;
  peek: Peek | null;
  dismissPeek: () => void;
  submitMove: (move: Move) => Promise<void>;   // rejects with Error(message) when illegal
  forceTimeout: () => Promise<void>;           // practice: no-op
  setPaused: ((paused: boolean) => Promise<void>) | null;  // null = no pause control
  roundEnd: { primaryLabel: string; onPrimary: () => Promise<void>; onHome: () => void };
}
```

**Logic:**
- Thay mọi chỗ `GameTable` dùng hook/callable bằng giá trị từ context; giữ nguyên thứ tự hook và hành vi. Phần chat/`LeaveRoomButton`/`usePresence` chỉ render khi `mode === 'online'`.
- `RoundEndDialog` online: `primaryLabel` = nhãn "back to lobby" hiện tại, `onPrimary` = `callReturnToLobby`.

**Tests:** không có test mới (refactor). Cổng: typecheck, lint, build, test:web, smoke + gameplay E2E pass.

---

### Task 2: Driver luyện tập thuần + `PracticeGameSource`

**Files:**
- Create: `lib/practice/practice-game.ts` -- hàm thuần, không React.
- Create: `lib/practice/practice-game.test.ts`
- Create: `components/game/source/PracticeGameSource.tsx`

**Shape:**
```ts
export const PRACTICE_ME = 'you';
export function startPractice(botCount: number, myName: string, seed: string): GameState;
export function applyPracticeMove(state: GameState, move: Move): { state: GameState; peek: Peek | null }; // throws Error(reason) if illegal
export function nextBotMove(state: GameState): Move | null;   // null when it is not a bot's turn or the game is over
export function toView(state: GameState): { meta: RoomMeta; seats: SeatRow[]; pub: PublicState; hand: HandState };
```

**Logic:**
- `startPractice`: `createGame([{ id: 'you', name, isBot: false }, ...bots], DEFAULT_CONFIG, seed)` (kiểm tra hình dạng `PlayerSeed` thật trong `state.ts`).
- `applyPracticeMove`: `isMoveLegal` -> sai thì `throw new Error(reason)`; Eye: lặp lại cách server tính `revealsHand`/`eyeTarget` ở `functions/src/game.ts` (`submitMove`) rồi trả `peek` với bài của mục tiêu sau khi `applyMove`.
- `nextBotMove`: nếu `activeId(state)` là bot và phase hành động được thì `botChooseMove(state, id)`.
- `toView`: mirror `publicView`/`projection`/`handUpdates` của server (`turnDeadline: null`, `rev: eventSeq`); `meta.hostId = 'you'`, `meta.code = 'PRACTICE'`, `paused: false`.
- `PracticeGameSource`: `useState<GameState>`; effect: khi `nextBotMove` khác null thì `setTimeout(900)` áp nước bot (dọn timer khi unmount/đổi state); `submitMove` áp nước của mình đồng bộ (bọc Promise); `roundEnd.onPrimary` = ván mới cùng số bot; `setPaused = null`; `presence = {}`.

**Tests** (viết trước):
- `startPractice_DealsHandsToAllPlayers`
- `applyPracticeMove_IllegalMove_Throws` (vd. đánh khi chưa tới lượt)
- `applyPracticeMove_Draw_AdvancesTurn`
- `nextBotMove_HumanTurn_ReturnsNull` / `nextBotMove_BotTurn_ReturnsMove`
- `toView_HidesBotHands` (pub/seats không chứa bài bot; `hand` chỉ là bài của `you`)
- `practiceLoop_BotsOnly_FinishesWithinLimit` (cho `you` luôn bốc/đánh nước bot gợi ý, chạy tối đa 2000 nước, phase thành `gameOver`)

---

### Task 3: Trang `/practice`, lối vào ở trang chủ, smoke E2E

**Files:**
- Create: `src/pages/PracticePage.tsx` -- màn chọn số bot (1-5) + "Bắt đầu"; sau đó `PracticeGameSource` + `GameTable`; nút "Thoát" về `/`.
- Modify: `src/App.tsx` (route lazy `/practice`), `components/marketing/Hero.tsx` (hoặc chỗ CTA chính trên trang chủ: nút "Chơi thử với bot"), `lib/i18n/en.ts`, `vi.ts`, `e2e/smoke.spec.ts`.

**Logic:**
- Tên người chơi: `nickname` từ `useAuth` nếu có, không thì chuỗi i18n "You"/"Bạn". `PracticePage` không được kéo `lib/firebase/db` hay `lib/functions` vào chunk của nó: nếu `useAuth` kéo Firebase Auth thì chấp nhận (đã có trong bundle chính), nhưng database/functions thì không.

**Tests:** smoke case `/practice` (viết trước): bắt đầu ván, nút `getByRole('button', { name: /^draw/ })` hiện; bấm bốc nếu enabled, rồi chờ nút enabled lại trong 20s. Cổng: typecheck, lint, build, test:web, smoke + gameplay E2E; kiểm tra chunk trên `vite preview`: mở `/practice` không tải chunk chứa `firebase/database`.
