# E2E Coverage Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Chuyển các mục "cần test tay" của 3 đợt UI gần đây thành test Playwright: đánh bài optimistic + bay về khi bị từ chối, bố cục tay bài, âm thanh, chat trên mobile, chặn/báo cáo/tắt chat; phần thẩm mỹ thì test chụp ảnh màn hình vào `test-results/screens/` để người xem.

**Expected outcome (acceptance criteria):**
- [ ] `e2e/practice.spec.ts` (suite smoke, không backend) với seed cố định qua `/practice?seed=<s>&bots=<n>`:
  - Đánh một lá đánh được: số lá trên tay giảm 1 **ngay** (trước khi bot đi), lá đó nằm trên chồng bài.
  - Tay bài một hàng: mọi lá cùng `top` (sai số 2px); viewport 390 và tay > 6 lá thì khung tay cuộn ngang (`scrollWidth > clientWidth`), không xuống hàng.
  - Lá không đánh được có `opacity` < 1 và không có `filter` brightness/saturate.
  - Âm thanh: stub `AudioContext` bằng `addInitScript` đếm `oscillator.start()`; đánh/bốc làm bộ đếm tăng; bấm nút loa thì `localStorage['lc-sound'] === '0'`, sau đó đánh/bốc không tăng; reload vẫn tắt.
  - `reducedMotion: 'reduce'`: ván vẫn chơi được (đánh 1 lá OK).
  - Chụp màn: bàn chơi desktop 1280 và mobile 390.
- [ ] `e2e/online.spec.ts` (suite emulator, chạy cùng `test:e2e:gameplay`):
  - Optimistic + từ chối: `page.route` chặn request callable `submitMove` và trả lỗi callable (`{ error: { message, status: 'FAILED_PRECONDITION' } }`, HTTP 400); đánh một lá: lá rời tay ngay, rồi quay lại tay (số lá về như cũ) và toast hiện message lỗi; bỏ route thì đánh lại thành công.
  - Optimistic khi server chậm: route trì hoãn 2s rồi `route.continue()`; số lá giảm ngay trong < 500ms.
  - Chat 2 người (2 browser context, 2 tài khoản emulator; B vào phòng của A bằng mã/URL): A gửi tin, B thấy; B ở tab Lịch sử thì tab Chat có chấm đỏ; B viewport 390: nút chat nổi có badge số, mở sheet thấy tin, badge mất.
  - Chặn: B chặn A -> tin của A thành "Message hidden", bỏ chặn thì hiện lại.
  - Báo cáo: B báo cáo tin của A -> toast "Reported"; báo cáo lại vẫn toast, không lỗi.
  - Tắt chat: A (chủ phòng) tắt chat B -> ô nhập của B bị khoá + dòng giải thích; A bật lại -> B gửi được.
  - Chụp màn: sheet chat mobile đang mở, menu tin nhắn đang mở.
- [ ] `playwright.emulator.config.ts` chạy cả `gameplay.spec.ts` và `online.spec.ts`; `playwright.config.ts` không chạy 2 spec emulator.
- [ ] Toàn bộ pass 3 lần liên tiếp (chống flaky); không `waitForTimeout` cứng trừ khi chờ animation có lý do ghi trong comment.

**Assumptions:**
- Được thêm `data-testid` tối thiểu (`hand`, `hand-card`, `discard-pile`) nếu role/label không đủ; không đổi hành vi.
- `/practice` nhận `seed` (chuỗi) và `bots` (1-5) từ query để test tất định; thiếu thì như cũ. Có `seed`/`bots` thì vẫn hiện màn chọn, test bấm "Start".

---

### Task 1: Hook test cho practice + `e2e/practice.spec.ts`

**Files:**
- Modify: `src/pages/PracticePage.tsx` (đọc `seed`, `bots` từ `useSearchParams`, validate), `components/game/GameTable.tsx` (testid nếu cần).
- Create: `e2e/practice.spec.ts`; Modify: `playwright.config.ts` (testIgnore 2 spec emulator nếu cần).

**Logic:** chọn seed mà lượt đầu là của `you` và có ít nhất một lá đánh được (thử vài seed bằng một script node tạm dùng `startPractice`, không commit script). Tay > 6 lá cho case cuộn: bốc vài lần cho đủ (nút bốc).

**Tests:** chính spec này; chạy `npx playwright test e2e/practice.spec.ts` 3 lần.

---

### Task 2: `e2e/online.spec.ts`

**Files:**
- Create: `e2e/online.spec.ts`, `e2e/helpers/emulator.ts` (chuyển `signInViaEmulator` từ `gameplay.spec.ts` sang đây, dùng chung; thêm `createRoomWithBot`, `joinRoom`).
- Modify: `e2e/gameplay.spec.ts` (import helper), `playwright.emulator.config.ts` (`testMatch` 2 spec).

**Logic:**
- URL callable trong emulator có dạng `http://127.0.0.1:5001/demo-last-card/<region>/submitMove`; match bằng glob `**/submitMove`.
- B vào phòng: xem `components/lobby` để biết luồng join (mã phòng hiển thị trong waiting room hoặc `/?room=<id>`); cần >= 2 người để start, có thể A + B (không cần bot) cho phần chat; phần chat không cần start game nếu chat có ở waiting room -- nếu không thì start.
- Mỗi tài khoản emulator mới: "Add new account" + auto-generate; tên khác nhau.

**Tests:** chính spec này; `npm run test:e2e:gameplay` 3 lần.
