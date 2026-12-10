# Game Table Visual Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git (branch `fix/audit-hardening`)

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Màn chơi đẹp và dễ dùng hơn: mặt bàn và mặt sau lá bài có chất liệu, ghế đối thủ thấy số lá dạng quạt, Lịch sử/Chat gộp thành tab (mobile là bottom sheet), có âm thanh (tắt được) và hiệu ứng khi bị cộng bài.

**Expected outcome (acceptance criteria):**
- [ ] Nút bốc bài là một chồng mặt sau lá bài (component `CardBack`), vẫn là `<button>` với `aria-label` khớp `/^draw/`.
- [ ] Mặt bàn có nỉ gradient + viền gỗ; viền trong vẫn đổi theo màu hiện hành.
- [ ] Mỗi ghế đối thủ hiện tối đa 5 mặt sau lá xếp quạt (số lá thật vẫn hiện bằng chữ).
- [ ] Desktop (`lg`+): cột phải là `Tabs` "Lịch sử" / "Chat"; tab Chat có chấm báo tin chưa đọc.
- [ ] Dưới `lg`: không còn cột dưới bàn chơi; một nút nổi mở bottom sheet chứa cùng tabs, có badge tin chưa đọc.
- [ ] Âm thanh tạo bằng Web Audio (không file asset): đánh bài, bốc bài, tới lượt mình, có người thắng; nút loa ở thanh trên bật/tắt, lưu `localStorage`.
- [ ] Khi một chồng cộng bài (`pub.pending`) tăng, chồng bài rung nhẹ; tắt khi reduce motion.
- [ ] Chuỗi mới có trong cả `en` và `vi`.
- [ ] typecheck, lint, build, test:web, smoke 12 + gameplay E2E pass (E2E vẫn tìm được nút bốc, "Sign out", nút lobby).

**Assumptions:**
- Không thêm thư viện: bottom sheet tự làm bằng `motion` (đã cài) + `fixed`; `Tabs` dùng `components/ui/tabs.tsx` có sẵn.
- Âm thanh mặc định bật; `AudioContext` tạo lười ở lần phát đầu (sau tương tác người dùng nên trình duyệt cho phép).
- Chưa đọc = số tin chat đến sau lần cuối tab Chat đang mở; không lưu qua reload.

---

### Task 1: Mặt sau lá bài, mặt bàn, quạt lá ở ghế

**Files:**
- Create: `components/game/CardBack.tsx` -- `CardBack({ small?: boolean; className?: string })`: lá màu `lc-black`, viền trắng như `GameCard`, hoa văn chéo bằng `repeating-linear-gradient` + oval chữ "LC" màu `lc-yellow`. Cùng kích thước `h-28 w-20` / `h-14 w-10`.
- Modify: `components/game/GameTable.tsx` -- nút bốc: bên trong là 3 `CardBack` lệch nhau 2px (chồng bài), chữ `t.game.draw` thành nhãn nhỏ đè lên; giữ `disabled`, `onClick`, `aria-label`.
- Modify: `components/game/RoundTable.tsx` -- nỉ: `radial-gradient` từ `lc-table` sáng ở tâm ra tối ở mép + vòng viền gỗ (`border-8` màu nâu với gradient), giữ `boxShadow` inset theo `accent`. `SeatChip` (không phải mình, không `out`): hàng `min(handCount, 5)` `CardBack small` thu nhỏ (`scale-50`, chồng -24px, xoay quạt -10..10 độ) phía trên tên.

**Tests:** typecheck, lint, build, smoke + gameplay E2E.

---

### Task 2: Tabs Lịch sử/Chat và bottom sheet trên mobile

**Files:**
- Create: `components/game/SidePanel.tsx` -- `SidePanel({ roomId, senderName, log, seats, onUnreadChange? })` chứa `Tabs` (history | chat), giữ `GameLog` và `ChatPanel` nguyên bên trong; theo dõi `messages.length` từ `useChat` để tính chưa đọc. Để không gọi `useChat` hai lần, `ChatPanel` nhận thêm prop tuỳ chọn `chat` (kết quả `useChat`) hoặc `SidePanel` truyền xuống; chọn cách ít sửa hơn và giữ một listener.
- Create: `components/game/MobileSheet.tsx` -- nút nổi góc dưới phải (`lg:hidden`, icon `MessageSquare` của `lucide-react`, badge số chưa đọc) mở sheet `fixed inset-x-0 bottom-0 h-[70vh]` trượt lên bằng `motion` + nền mờ bấm để đóng, `Escape` đóng; chứa `SidePanel`.
- Modify: `components/game/GameTable.tsx` -- cột phải: `<div className="hidden lg:block"><SidePanel .../></div>` + `<MobileSheet .../>`; chỉ mount một `SidePanel` tại một thời điểm theo `matchMedia('(min-width: 1024px)')` (hook nhỏ `useIsDesktop` trong file `lib/hooks/useMediaQuery.ts`) để không có hai listener chat.
- Modify: `components/game/ChatPanel.tsx` -- bỏ tiêu đề riêng và chiều cao cố định khi nằm trong tab (prop `embedded`), giữ nguyên hành vi gửi.
- Modify: `lib/i18n/en.ts`, `lib/i18n/vi.ts` -- `game.tabHistory`, `game.tabChat`, `game.openChat`.

**Logic:**
- Chưa đọc: `lastSeenCount` = `messages.length` mỗi khi tab chat đang hiển thị (desktop: tab active; mobile: sheet mở và tab chat active); unread = `messages.length - lastSeenCount`, tối thiểu 0.

**Tests:** typecheck, lint, build, smoke + gameplay E2E; Playwright tạm (không commit) hoặc chụp màn 1280 và 390 để thấy tabs / nút nổi.

---

### Task 3: Âm thanh và hiệu ứng cộng bài

**Files:**
- Create: `lib/sound.ts` -- `type SoundName = 'play' | 'draw' | 'turn' | 'win'`; `playSound(name)` tạo `AudioContext` lười, mỗi âm là 1-3 oscillator ngắn (<300ms) với envelope gain; không phát khi tắt. `isSoundOn()` / `setSoundOn(on)` đọc ghi `localStorage['lc-sound']` (mặc định bật); try/catch khi không có `AudioContext`.
- Create: `lib/sound.test.ts` -- vitest: `isSoundOn_Default_True`, `setSoundOn_False_Persists` (mock `localStorage` bằng object trong `globalThis` nếu môi trường node không có).
- Create: `components/game/SoundToggle.tsx` -- nút icon `Volume2`/`VolumeX` cạnh `LanguageToggle`, `aria-label` từ i18n.
- Modify: `components/game/GameTable.tsx`:
  - `play`: khi `pub.discardTop.id` đổi (trong effect pile sẵn có).
  - `draw`: khi `hand.length` của mình tăng.
  - `turn`: cạnh toast "your turn" (cạnh lên).
  - `win`: khi `pub.winnerId` chuyển từ rỗng sang có.
  - Rung chồng bài: khi `pub.pending.total` tăng, khối chồng bài `motion.div` chạy `animate={{ x: [0,-6,6,-4,4,0] }}` (key theo total), tôn trọng `MotionConfig reducedMotion`.
- Modify: `lib/i18n/en.ts`, `lib/i18n/vi.ts` -- `game.soundOn`, `game.soundOff`.

**Tests:** `npm run test:web` (2 test mới), typecheck, lint, build, smoke + gameplay E2E.
