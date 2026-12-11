# Thiết kế lại bàn chơi theo mockup Blazing 8s

**Ticket:** side project, slug `ui-redesign`
**Goal:** Đưa bàn chơi (GameTable) về bố cục "sân khấu vòm" của `docs/ui-redesign/plan/mockup.html`: một màn hình không cuộn, ghế avatar quanh vòm, khay giữa, tay bài to, viên gợi ý, bấm 1 lần để đánh, chế độ đánh nhiều lá, hiệu ứng (puff, vòng sóng, confetti, linh vật), màn thắng, 3 chủ đề.
**Mockup:** `docs/ui-redesign/plan/mockup.html` (tham chiếu hình ảnh và tương tác; code React tự viết, không copy nguyên).
**Ngoài phạm vi:** Home, lobby, phòng chờ, trang pháp lý (giữ nguyên). Engine, worker, protocol không đổi.

**Assumptions:**
- Giữ cả 3 chủ đề (Hoàng hôn / Neon đêm / Quán trà), mặc định Hoàng hôn, đổi trong menu cài đặt, lưu `localStorage`. Chủ đề chỉ đổi khung / nỉ / nền / viên gợi ý; **màu lá bài dùng chung** cho mọi chủ đề để không nhầm màu.
- Chất bài gắn màu: đỏ ♥, vàng ♦, xanh lá ♣, xanh dương ♠, đen ★.
- Avatar: emoji động vật chọn theo hash của uid (bot luôn 🤖). Không có ảnh đại diện thật.
- Bỏ ô "mô tả lá đang chọn" dưới tay bài; xem hiệu ứng lá bằng nhấn giữ / chuột phải (inspect đã có).
- Lịch sử + chat chuyển vào ngăn kéo bên phải ở **mọi** kích thước màn hình (practice: chỉ lịch sử).
- Giữ kéo-thả lá lên bàn trên desktop.

**Expected outcome (acceptance criteria):**
- [ ] Bàn chơi chiếm trọn viewport (`h-dvh`), không cuộn trang ở 1280x800 và 390x844.
- [ ] Bấm 1 lá đánh được = gửi nước đi ngay (lá cần chọn màu / mục tiêu / quà / minus vẫn mở bước chọn như cũ).
- [ ] Lá có thể ghép (đôi, sảnh, đôi liên tiếp, +N với x2) có nút "+" phía trên lá; tay quá sát (bước < 46px) thì thay bằng một nút "+ Đánh nhiều lá". Chế độ ghép: lá ghép được sáng viền, nút đánh ghi tên bộ ("Đánh đôi", "Đánh sảnh 3 lá"...), bộ sai thì khoá, có "Huỷ".
- [ ] Viên gợi ý luôn đúng với trạng thái: thường, bị cộng dồn, khoá màu, bốc tới màu, duel, bom, đang chọn màu.
- [ ] Đối thủ là avatar tròn + quạt mặt sau + số lá; người tới lượt có viền sáng + đồng hồ bánh (đỏ khi ≤ 3s); còn 1 lá thì số lá đỏ nhấp nháy; offline hiện đếm ngược như cũ.
- [ ] Chọn màu bằng hình thoi 4 ô giữa bàn.
- [ ] Lá bay có nghiêng, chạm thì puff; ghế bị bốc phạt ≥ 2 lá có vòng sóng; bộ ≥ 3 lá / x2 / thắng thì linh vật nhảy, thắng có confetti.
- [ ] Màn kết thúc: avatar người thắng to + 3 sao + ruy băng + hàng avatar (số lá còn lại) + nút chính như cũ.
- [ ] `prefers-reduced-motion` tắt mọi hiệu ứng chuyển động.
- [ ] test:engine, test:web, test:worker, test:e2e, test:e2e:gameplay xanh; typecheck + lint sạch; axe không có lỗi mới.

## File structure

Tách GameTable (617 dòng) thành các mảnh trong `components/game/table/`:

| File | Vai trò |
|---|---|
| `lib/theme.ts` (mới) | `TableTheme = 'sunset' \| 'neon' \| 'tea'`, `useTableTheme()` đọc/ghi `localStorage['lc-theme']` |
| `src/globals.css` | biến CSS chủ đề dưới `[data-table-theme=...]`: `--frame --frame2 --felt --felt2 --pill --bg1..3` + keyframes (bob, cheer, puff, ring, fall, tag, pop) |
| `table/combo.ts` (mới) | `comboMates(hand, card)`, `comboStarters(hand, playable)` |
| `table/hint.ts` (mới) | `hintFor(pub, myTurn)` -> mô tả viên gợi ý (dữ liệu, không JSX) |
| `table/layout.ts` (mới) | `archSeatPos(k, n)`, `avatarFor(id, isBot)`, `handStep(count, cardW, avail)` |
| `table/Stage.tsx` (mới) | nền phong cảnh + khung vòm + nỉ (viền theo màu hiện tại) + slot linh vật |
| `table/Mascot.tsx` (mới) | SVG mèo tự vẽ, prop `cheerKey` để nhảy |
| `table/Seats.tsx` (mới, thay `RoundTable.tsx`) | ghế đối thủ quanh vòm, `SeatAvatar`, `PieTimer`, callout, vòng sóng |
| `table/Tray.tsx` (mới) | chồng bốc + chồng đánh (pile + layoutId cũ) + nhãn "BỐC!" + chiều chơi ↻/↺ + puff |
| `table/HintPill.tsx` (mới) | render `hintFor` + avatar/đồng hồ của chính mình bên trái |
| `table/Hand.tsx` (mới) | tay bài, fit theo `handStep`, bấm-để-đánh, chế độ ghép, thanh hành động |
| `table/ColorDiamond.tsx` (mới) | bộ chọn màu hình thoi |
| `table/Effects.tsx` (mới) | `Confetti`, `Puff` (CSS, tự gỡ sau animation) |
| `table/CornerControls.tsx` (mới) | góc trên: mã phòng (trái); âm thanh, ngôn ngữ, cài đặt (chủ đề), tạm dừng, rời phòng (phải). Góc dưới phải: nút ngăn kéo + badge chưa đọc |
| `table/TableDrawer.tsx` (mới, thay `MobileSheet.tsx`) | ngăn kéo phải chứa `SidePanel` (online) hoặc `GameLog` (practice) |
| `VictoryOverlay.tsx` (mới, thay `RoundEndDialog.tsx`) | màn kết thúc |
| `GameCard.tsx`, `CardBack.tsx` | mặt lá phẳng có chất; mặt sau theo chủ đề |
| `GameTable.tsx` | chỉ còn state + handler + ghép các mảnh trên (mục tiêu < 350 dòng) |

`OnlineOnly.tsx` export `OnlineDrawer` thay `OnlineChat`. `SidePanel.tsx` giữ nguyên (chỉ bỏ chiều cao cố định).

## Tasks

Thứ tự: 1 (thuần, có test) -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8. Mỗi task để app chạy được và E2E hiện có không đỏ quá phạm vi task (task 6 sửa các spec bấm "Play N card").

### Task 1: Pure helpers (combo, hint, layout)
**Files:** `components/game/table/combo.ts`, `hint.ts`, `layout.ts` + `*.test.ts` cạnh mỗi file.
- `comboMates(hand: Card[], card: Card): string[]`: id các lá có thể cùng `card` tạo một bộ `classifySet` hợp lệ.
  - Số, cùng màu (không đen): cùng giá trị (đôi); hoặc nằm trong chuỗi giá trị liên tiếp chứa `card` dài ≥ 3 (sảnh; lá trùng giá trị trong chuỗi cũng tính, cho đôi liên tiếp).
  - `draw` <-> `mult` (x2).
  - Còn lại: `[]`.
- `comboStarters(hand, isPlayable)`: id lá đánh được và có `comboMates` khác rỗng.
- `hintFor(pub, myTurn)` trả union `Hint`:
  - `{ kind: 'match', top: Card, color }` (thường: "[top] HOẶC [chất màu] HOẶC LÁ ĐEN");
  - `{ kind: 'locked', color }` khi `colorLocked`;
  - `{ kind: 'stack', total, blackOnly }` khi `pending` (`blackOnly` = `pending.source === 'blackDraw'`);
  - `{ kind: 'until', color }` khi `pendingUntil`;
  - `{ kind: 'duel' }`, `{ kind: 'bomb' }` theo `phase`;
  - `{ kind: 'pickColor' }` do GameTable đặt khi đang mở hình thoi (không suy từ pub).
  Ưu tiên: bomb > duel > stack > until > locked > match.
- `archSeatPos(k, n)`: vị trí ghế đối thủ thứ k/n (n = số đối thủ) theo % trên cung vòm, từ trái-giữa qua đỉnh sang phải-giữa theo thứ tự chơi; n = 1 -> đỉnh; n = 2 -> trái, phải; n = 3 -> trái, đỉnh, phải (khớp mockup).
- `avatarFor(id, isBot)`: emoji ổn định theo hash id (danh sách ~16 con vật), bot -> 🤖.
- `handStep(count, cardW, avail)`: `min(cardW * 0.66, (avail - cardW) / (count - 1))`, count ≤ 1 -> cardW.
- Tests: đôi, sảnh 3, sảnh có lá trùng, lá đen không ghép, x2, hint ưu tiên từng trường hợp, `archSeatPos` n = 1..5 nằm trong 0-100 và đối xứng, `avatarFor` ổn định, `handStep` co khi nhiều lá.

### Task 2: Theme, stage, corner controls, drawer
**Files:** `lib/theme.ts`, `src/globals.css`, `table/Stage.tsx`, `table/Mascot.tsx`, `table/CornerControls.tsx`, `table/TableDrawer.tsx`, `OnlineOnly.tsx`, `GameTable.tsx`, `src/pages/PlayPage.tsx` / `PracticePage.tsx` nếu wrapper đang thêm padding/header quanh bàn.
- GameTable gốc: `<div data-table-theme={theme} className="relative h-dvh overflow-hidden">` chứa Stage; bỏ grid 2 cột, top bar, your-turn banner (thay bằng ghế/viên gợi ý ở task 4-5; giữ `aria-live` "Your turn").
- Stage: nền 3 lớp gradient + mây trôi (CSS), khung vòm `--frame`/`--frame2`, nỉ `--felt` với viền trong theo `accent` (màu hiện tại). Kích thước theo mockup: rộng `min(980px, 100vw)`, cao `min(92dvh, 760px)`, ghim đáy.
- Mascot: SVG mèo tự vẽ (không dùng hình Blazing 8s), bob liên tục, `cheerKey` đổi -> animation cheer.
- CornerControls: menu cài đặt (gear) có 3 ô chủ đề; các nút cũ (âm thanh, ngôn ngữ, pause host, rời phòng) chuyển vào đây, giữ nguyên aria-label (E2E dùng `Turn sound on/off`, `Switch language`).
- TableDrawer: nút góc dưới phải (aria-label `Open chat` giữ nguyên cho E2E) + badge chưa đọc, ngăn kéo phải `min(360px, 92vw)`, Esc / nền mờ để đóng, `inert` khi đóng; online chứa `SidePanel` (tab mặc định Chat), practice chứa `GameLog`. `role="dialog"` name `Chat`.
- i18n en/vi cho chuỗi mới (tên chủ đề, Settings...).

### Task 3: Card face and back
**Files:** `GameCard.tsx`, `CardBack.tsx`, `lib/constants.ts` (map chất), test hiện có của GameCard nếu có.
- Mặt lá phẳng: bỏ gradient + bevel; viền trắng dày, bo lớn; ký hiệu lớn giữa; góc trên-trái và dưới-phải: giá trị (nếu có) + chất. Lá chức năng giữ `CardIcon`, bỏ chữ `info.short` (thay bằng chất ở góc).
- `dimmed` -> `filter: grayscale(.85)` thay overlay đen; giữ `data-dimmed` và `aria-disabled` (E2E dùng). Bỏ `data-testid="card-dim"` và sửa test dùng nó sang `data-dimmed`.
- Mặt sau: sọc chéo màu `--frame` + huy hiệu vuông "LC" `--frame2` (giữ huy hiệu riêng, không oval kiểu UNO).
- Kích thước: tay bài `w-24 h-[136px]` desktop, `w-[74px] h-[106px]` dưới 640px; khay `104x146` / `80x112`.

### Task 4: Seats around the arch
**Files:** `table/Seats.tsx` (thay `RoundTable.tsx`, xoá file cũ + `DirectionArrow`), `table/layout.ts` (dùng), `GameTable.tsx`.
- Chỉ đối thủ (không phải khán giả) ngồi quanh vòm theo `archSeatPos`, thứ tự = thứ tự chơi bắt đầu từ người sau mình. Mình không có ghế trên vòm (avatar của mình ở viên gợi ý, task 5).
- `SeatAvatar`: tròn 64px (50px mobile), viền `--frame2`, emoji `avatarFor`, badge số lá góc dưới phải, tên dưới; quạt tối đa 5 mặt sau phía sau avatar; `role="group"` + `aria-label` + `aria-current` như SeatChip cũ.
- Tới lượt: viền trắng + glow `--frame2` + `PieTimer` (conic-gradient theo `useTurnClock`, đỏ khi ≤ `TIMING.timerWarnSeconds`). `useTurnClock` chuyển ra export từ `TurnTimer.tsx`; xoá `TurnTimerPill`/`TurnTimerBar` khi không còn ai dùng.
- Còn 1 lá: badge đỏ nhấp nháy. Offline: mờ + `ReconnectCountdown` (giữ). Bị loại: mờ + chữ "Khán giả". Callout hành động giữ nguyên (`SeatCallout`).
- Vòng sóng: Seats nhớ `handCount` trước; ghế nào tăng ≥ 2 lá trong một lần cập nhật (bị phạt) -> render 1 vòng `ring` key theo lần tăng, tự hết sau 0.9s.
- Danh sách khán giả: chip nhỏ góc trên trái dưới mã phòng.

### Task 5: Tray and hint pill
**Files:** `table/Tray.tsx`, `table/HintPill.tsx`, `table/Effects.tsx` (Puff), `GameTable.tsx`.
- Tray (khay giữa, `top: 34%`): chồng bốc (nút, aria-label `draw a card` / `draw N` giữ nguyên) + chồng đánh (giữ `pile`/`pileView`/`layoutId`/`scatter` và `data-testid="discard-pile"`), số lá còn trong bộ, chỉ báo chiều ↻/↺ nhỏ góc khay, badge "+N" khi cộng dồn (giữ), lắc khi stack tăng (giữ `pileShake`), vùng thả kéo-thả (giữ).
- Nhãn "BỐC!" nảy trên chồng bốc khi tới lượt mình và không có lá đánh được, hoặc đang bị cộng dồn.
- Puff: khi `discardTop` đổi (effect hiện có), render 10 hạt trắng toả ra quanh chồng đánh, key theo id lá.
- Lá đối thủ bay vào: giữ `fromX/fromY`, thêm `rotate` keyframes (-18 -> 12 -> scatter rot) để có độ nghiêng.
- HintPill (đáy giữa): render `Hint` thành chip màu + chữ (i18n en/vi), viền đỏ nhấp nháy khi `stack`; bên trái là avatar nhỏ của mình + `PieTimer` khi tới lượt mình. Xoá các banner duel / bom / bốc-tới-màu / màu hiện tại / khoá màu cũ (nội dung chuyển vào viên gợi ý). Banner khán giả / bị loại giữ, đặt trên viên gợi ý.

### Task 6: Hand: tap to play, combo mode, action bar
**Files:** `table/Hand.tsx`, `GameTable.tsx`, `table/primitives.tsx` (bỏ `PlaySelectedButton` nếu không còn dùng), E2E: `practice.spec.ts`, `a11y.spec.ts`, `mobile.spec.ts`, `online.spec.ts`, `gameplay.spec.ts`.
- Tay bài đáy giữa, các lá chồng nhau với `marginLeft = handStep(...) - cardW` đo bằng `ResizeObserver` trên khung nỉ; giữ `layoutId`, `AnimatePresence`, `data-testid="hand"` / `"hand-card"`, kéo-thả, long-press inspect, `compareHand`, `pendingPlay`.
- Bấm lá đánh được (không ở chế độ ghép) -> `tryPlay([id])` (bước chọn màu / mục tiêu / quà / minus đi qua `draft` như cũ). Bấm lá không đánh được -> lắc nhẹ + toast `notPlayable` như cũ. Hover chỉ nhô lên (`@media (hover: hover)`), không nâng z-index.
- Chế độ ghép (state `combo: string[] | null` thay `selected`):
  - Vào: bấm nút "+" (44px desktop / 40px mobile, nằm trên lá, aria-label `Play with other cards`) trên lá thuộc `comboStarters`; hoặc nút "+ Đánh nhiều lá" khi `handStep < 46` (lúc đó ẩn mọi nút "+").
  - Trong chế độ: lá thuộc `comboMates` của các lá đã chọn sáng viền; bấm để thêm/bỏ; lá khác tối và chỉ lắc.
  - Thanh trên tay bài: nút đánh với nhãn từ `classifySet` (tái dùng `playLabel`/`playInvalid` hiện có; rỗng -> "Chọn các lá muốn đánh"; 2 lá khác giá trị cùng màu -> "Chọn thêm lá để thành sảnh"), `aria-label` = `Play N cards` (khớp regex E2E `^play \d+ card`), khoá khi bộ sai; "Huỷ" thoát.
- Thanh hành động (cùng vị trí, khi không ở chế độ ghép): `Bốc N` khi cộng dồn, `Chấp nhận` khi bom, `Bốc tới màu X` khi `pendingUntil`, `Giữ lá` khi `drawnPlayableCardId` - các nút và hành vi lấy nguyên từ action bar cũ.
- Bỏ ô mô tả lá đang chọn.
- E2E: thay "chọn lá rồi bấm Play N card" bằng bấm lá một lần; thêm 1 test practice cho chế độ ghép (tìm một `+`, vào chế độ, nút đánh hiện tên bộ, Huỷ thoát); a11y: Tab tới lá rồi Enter đánh luôn.

### Task 7: Color diamond and effects
**Files:** `table/ColorDiamond.tsx`, `table/PlayDraftOverlay.tsx`, `table/Effects.tsx` (Confetti), `GameTable.tsx`, `table/Mascot.tsx`.
- Bước chọn màu của `PlayDraftOverlay` render `ColorDiamond` đè lên khay (2x2 xoay 45°, mỗi ô màu + chất, bật lên với spring), nền mờ nhẹ, Esc / bấm ngoài để huỷ như Overlay cũ; nút giữ `aria-label` = tên màu (E2E bấm `Wild` rồi màu). Viên gợi ý chuyển `pickColor` khi đang mở.
- Mục tiêu / quà / minus giữ Overlay hiện tại.
- Linh vật nhảy (`cheerKey++`): khi một nước đi đặt ≥ 3 lá, x2, hoặc có người thắng. Confetti (~80 mảnh CSS, tự gỡ sau 2.6s) khi có người thắng.
- Tất cả animation CSS mới nằm trong `@media (prefers-reduced-motion: no-preference)` hoặc bị tắt bởi khối reduce; Motion vẫn dưới `MotionConfig reducedMotion="user"`.

### Task 8: Victory overlay, polish, ship
**Files:** `VictoryOverlay.tsx` (thay `RoundEndDialog.tsx`), `GameTable.tsx`, `docs/ui-redesign/impl/impl-notes.md`.
- Giữ logic `RoundEndDialog` (`roundEnd.onPrimary`, `primaryLabel`, busy, toast lỗi). Hiển thị: 3 sao, avatar người thắng 140px, ruy băng "Chiến thắng!" (hoặc "Đã có người thắng" khi không rõ), hàng avatar mọi người kèm số lá còn lại (thứ tự như `standings`), nút chính. `role="dialog"` + `aria-label`.
- Chụp màn 1280x800 và 390x844 cho cả 3 chủ đề (practice, script Playwright tạm ngoài repo), so với mockup, sửa lệch.
- Chạy toàn bộ: typecheck, typecheck:worker, lint, test:engine, test:web, test:worker, test:e2e, test:e2e:gameplay; rồi `npm run cf:deploy` và kiểm tra live một ván practice.
