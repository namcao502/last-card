# Paper x Blazing 8s redesign Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (C:\Project\pj-draft\last-card)

**Goal:** Đổi toàn bộ giao diện sang chất liệu giấy: trang chủ theo `plan/mockup.html`, bàn chơi theo `plan/table-mockup.html` (bố cục Blazing 8s làm bằng giấy), avatar ảnh Google kèm hình vẽ Notionists, 3 chủ đề giấy, chữ tiếng Việt tự nhiên.

**Expected outcome (acceptance criteria):**
- [ ] Toàn app dùng Inter (chữ thường) + Source Serif 4 (tiêu đề, số trên lá), tự host qua `@fontsource-variable`; không còn Space Grotesk.
- [ ] Nền app là giấy ngà (sáng) / than ấm (tối) theo token Workday; nút chính màu đỏ mực; dialog/lobby tự ăn token mới.
- [ ] Lá bài (tay, khay, lobby, luật) là bìa giấy: viền ngà 5px, ô màu in có hạt giấy + khung mảnh bên trong, số kiểu serif; lá úp là ô chéo màu `--frame` với huy hiệu oval ngà "LC" (không nghiêng).
- [ ] Bàn chơi: trời + đồi giấy cắt xếp lớp + mây giấy, vòm có hạt giấy và đường chỉ khâu `--frame2`, mặt bàn giấy sẫm có hạt, vòng màu hiện tại; mascot sticker nét mực.
- [ ] 3 chủ đề giữ id `sunset | neon | tea` (không đổi localStorage), nhãn: Hoàng hôn / Đêm / Quán trà (EN: Sunset / Night / Tea house), màu lấy theo mockup.
- [ ] Người chơi đăng nhập Google hiện ảnh Google của họ ở ghế, viên gợi ý, màn thắng; bot, người không có ảnh, ảnh lỗi -> hình Notionists cố định theo id.
- [ ] Server chỉ nhận ảnh từ claim `picture` của token đã kiểm tra, chỉ host `*.googleusercontent.com` qua https; client không gửi được URL ảnh.
- [ ] Cài đặt bàn chơi có công tắc "Dùng hình vẽ thay ảnh Google"; bật thì server không gửi ảnh của người đó cho ai (áp dụng từ lần kết nối sau).
- [ ] Hiệu ứng: vụn giấy khi lá chạm bàn, con dấu giấy (Đôi!/Sảnh!/x2!/+N/Bom!/tên màu) kèm mascot nhảy, pháo giấy khi thắng.
- [ ] Màn thắng: 3 sao SVG, avatar to, ruy băng cắt đuôi chữ V "<tên> thắng!", hàng "Ván tiếp theo", nút giấy.
- [ ] Trang chủ đúng bố cục mockup giấy: header, hero 2 cột + xấp bài, ô nhập mã ngay trên trang, Cách chơi 01/02/03, Lá đặc biệt 4x2, Có gì hay?, thẻ "Mỗi ván chỉ khoảng năm phút.", footer; mobile 1 cột, lưới lá 2 cột.
- [ ] Ô "Có mã phòng?" điền 4 ký tự rồi Vào -> mở dialog vào phòng đã điền sẵn mã.
- [ ] Chữ tiếng Việt toàn app đọc tự nhiên (không còn "chồng rút", "Neon đêm", câu dịch máy); key i18n giữ nguyên, EN/VI cùng bộ key.
- [ ] Mùa từ Workday (8 mùa, mặc định "Theo ngày"): hạt rơi trên trang chủ và trên trời bàn chơi (không che lá), màu nút chính theo mùa, món trang trí trên đầu mèo; chọn ở header trang chủ và cài đặt bàn.
- [ ] `test:web`, `test:worker`, `test:engine`, `test:e2e`, `test:e2e:gameplay`, `typecheck`, `typecheck:worker`, `lint` đều xanh; deploy lên lastcard.workday.com.de.

**Architecture:** Token giấy + font ở `src/globals.css`; lá bài/lá úp dùng chung `GameCard`/`CardBack` nên đổi một chỗ là cả app đổi. Avatar: server gắn `photoUrl` vào `SeatRow` lúc hello/join từ token đã verify; client vẽ qua một component `PlayerAvatar` có fallback Notionists (`@dicebear/core` + `@dicebear/styles`, sinh tại chỗ, không gọi API ngoài).

**Assumptions:**
- Docs base là `docs/home-redesign/` vì hai mockup đã nằm ở đó.
- Trang chủ giữ kiểu giấy tối giản (không vòm/mascot) như mockup đã duyệt; vòm + mascot chỉ ở bàn chơi.
- Giữ id chủ đề `neon` để khỏi migrate localStorage, chỉ đổi nhãn + màu.
- Lobby chờ, dialog tạo/vào/xem phòng, trang luật, trang practice-start không vẽ lại riêng: chỉ ăn token/font/lá bài mới.
- Không có số ván ("VÁN 2") vì app chưa đếm ván; ô góc trái chỉ hiện mã phòng.
- Tuỳ chọn ẩn ảnh lưu ở localStorage `lc-hide-photo`, gửi trong hello; đổi giữa chừng thì áp dụng từ lần kết nối sau.
- EN copy là bản dịch tự nhiên của VI trong mockup; link EN giữ "Play vs bots", "Create a Room", "Browse Rooms" để e2e ít đổi.

**Tech Stack:** Vite 7 + React 19 + Tailwind v4, Cloudflare Worker + Durable Objects, `@fontsource-variable/inter`, `@fontsource-variable/source-serif-4`, `@dicebear/core` + `@dicebear/styles` (v10), Playwright, Vitest.

---

Mockup tham chiếu (impl đọc CSS/markup trong đó, không copy nguyên file):
- Trang chủ: `docs/home-redesign/plan/mockup.html`
- Bàn chơi: `docs/home-redesign/plan/table-mockup.html` (bản Blazing 8s x giấy; nhánh Notionists)

### Task 1: Paper foundation -- fonts, tokens, card faces, table colourways

**Files:**
- Modify: `package.json` -- thêm `@fontsource-variable/inter`, `@fontsource-variable/source-serif-4`; bỏ `@fontsource-variable/space-grotesk`.
- Modify: `src/globals.css` -- import font mới; `:root`/`.dark` sang token giấy; `--color-lc-*` sang mực in; `--font-sans` Inter, `--font-heading` Source Serif 4; thêm `--paper-grain`, `--paper-lift`; 3 khối `[data-table-theme]` thay bằng màu giấy.
- Modify: `components/game/GameCard.tsx`, `components/game/CardBack.tsx` -- mặt lá bìa giấy.
- Modify: `lib/i18n/vi.ts`, `lib/i18n/en.ts` -- `themes.neon` = 'Đêm' / 'Night'.
- Modify: `components/game/table/CornerControls.tsx` -- `SWATCH` theo màu mới.

**Shape:**
```css
:root {
  --background: #faf9f5; --card: #fdfcf9; --popover: #fdfcf9; --foreground: #141413;
  --muted: #f0eee6; --muted-foreground: #57564f; --border: #e8e6dc; --input: #d1cfc5;
  --primary: #b8323a; --primary-foreground: #fff; --secondary: #f0eee6; --accent: #f0eee6; --ring: #b8323a;
  --paper-lift: 0 1px 0 rgba(0,0,0,.12), 0 10px 22px -10px rgba(50,30,20,.45);
  --paper-grain: url("data:image/svg+xml,..."); /* feTurbulence noise from table-mockup.html */
}
.dark { --background: #1f1e1d; --card: #262624; --foreground: #faf9f5; --muted: #30302e; --muted-foreground: #afaca4;
  --border: #3a3936; --input: #4a4945; --primary: #e0686d; --primary-foreground: #1f1e1d; }
/* card inks */ --color-lc-red: #d0484f; --color-lc-yellow: #dba23a; --color-lc-green: #2f8f6a; --color-lc-blue: #3d68b0; --color-lc-black: #2b2a33;
--color-lc-ivory: #fbf6ec;
```
Theme vars, đúng tên đang dùng + thêm `--sky1 --sky2 --h1 --h2 --h3` (đồi) và giữ `--bg1/2/3`, `--ink`, `--pill` cho code cũ cho tới khi Task 3 thay:
```
sunset: sky #f8dcc6/#f3b9a6, hills #eaa58e #d9877a #b96a6c, frame #c9474f, frame2 #e2b04a, felt #4a3236/#3a2629
neon:   sky #3a3b5e/#2a2b47, hills #4b4a73 #3b3a5c #2c2b46, frame #5d52a6, frame2 #86c7d6, felt #22203a/#1a182d
tea:    sky #f1e6cc/#e7d4af, hills #cdb88d #ab976d #7f8b64, frame #8a5a3c, frame2 #d6a84c, felt #2f4636/#24372a
```

**Logic:**
- `GameCard`: nền ngoài `--color-lc-ivory`, inset 5px là ô màu (`background: var(--paper-grain), <ink>`), `::before` khung mảnh `currentColor` opacity .35 inset 4px; số/góc dùng `font-heading` 700. Lá vàng chữ mực `#2a1d1f`, còn lại chữ ngà. `dimmed` giữ `filter: grayscale(.9)` + lớp phủ ngà đục `rgba(251,246,236,.42)` (không dùng opacity: lá chồng không được nhìn xuyên). Kích thước `CARD_SIZE` giữ nguyên; `small` giữ tỉ lệ cũ.
- `CardBack`: viền ngà, ô `--frame` (fallback `#c9474f`) phủ hai lớp `repeating-linear-gradient(±45deg, transparent 0 6px, rgba(255,255,255,.14) 6px 7px)`, giữa là oval ngà thẳng đứng chữ "LC" serif nghiêng, viền `--frame2`. Giữ `Glyph` cho chữ (axe).
- `aria-*`, `data-dimmed`, long-press giữ nguyên hành vi.

**Tests:**
- Chạy `npm run test:web` -- test hiện có của GameCard/CardBack (nếu có) vẫn xanh; không thêm test pixel.
- Kiểm bằng mắt: `npm run dev -- --port 3111`, chụp `/practice` và `/?rules` (lá hiện đúng kiểu giấy), rồi tắt đúng PID đó.

### Task 2: Player avatars -- Google photo from the verified token, Notionists fallback

**Files:**
- Modify: `packages/protocol/src/index.ts` -- `SeatRow.photoUrl?: string`; `helloMessageSchema` thêm `hidePhoto: z.boolean().optional()`.
- Modify: `worker/src/auth.ts` -- `AuthUser.photoUrl: string | null` lấy từ `payload.picture` qua `safePhotoUrl`.
- Modify: `worker/src/room.ts` -- `Attachment` thêm `photoUrl: string | null`; `hello` nhận `hidePhoto`, cập nhật ghế đã có; `dispatch` truyền `photoUrl` vào `ActionContext`.
- Modify: `worker/src/room-actions.ts` -- `ActionContext.photoUrl?: string | null`; `join` ghi `photoUrl` vào ghế mới / ghế quay lại.
- Modify: `lib/realtime/client.ts` -- hello gửi `hidePhoto` đọc từ `readHidePhoto()`.
- Create: `lib/avatar.ts` -- `notionistsUri(seed)`, `readHidePhoto()`, `writeHidePhoto()`.
- Create: `components/game/PlayerAvatar.tsx` -- ảnh tròn có fallback.
- Modify: `lib/practice/practice-game.ts` (hoặc nơi gọi `startPractice`) -- ghế của mình nhận `photoURL` của user Firebase khi đã đăng nhập và không ẩn ảnh.
- Modify: `components/game/table/layout.ts` -- xoá `avatarFor` + `AVATARS`; mọi chỗ gọi (`Seats`, `GameTable`/`HintPill`, `VictoryOverlay`, lobby nếu có) chuyển sang `PlayerAvatar`.
- Modify: `components/game/table/CornerControls.tsx` -- công tắc "Dùng hình vẽ thay ảnh Google" (chỉ online).
- Modify: `package.json` -- `@dicebear/core`, `@dicebear/styles`.
- Test: `worker/test/auth.test.ts` (hoặc file test auth hiện có), `worker/test/room-actions.test.ts` (hoặc nơi test join), `lib/avatar.test.ts`, `components/game/PlayerAvatar.test.tsx`.

**Shape:**
```ts
// worker/src/auth.ts
export function safePhotoUrl(picture: unknown): string | null;
export interface AuthUser { uid: string; provider: string | null; photoUrl: string | null }

// lib/avatar.ts
export const HIDE_PHOTO_KEY = 'lc-hide-photo';
export function notionistsUri(seed: string): string;   // data:image/svg+xml URI, memoized per seed
export function readHidePhoto(): boolean;
export function writeHidePhoto(hide: boolean): void;

// components/game/PlayerAvatar.tsx
interface PlayerAvatarProps { id: string; name: string; photoUrl?: string; className?: string }
export function PlayerAvatar(props: PlayerAvatarProps): JSX.Element;
```

**Logic:**
- `safePhotoUrl`: chỉ nhận string parse được `URL`, `protocol === 'https:'`, `hostname` kết thúc bằng `.googleusercontent.com`, độ dài <= 1024; sai bất kỳ -> `null`.
- Hello: `photoUrl = hidePhoto ? null : user.photoUrl`, lưu vào attachment. Nếu `uid` đã có ghế: `photoUrl` khác giá trị đang lưu thì `putSeats` (set khi có, xoá key khi null) trước `broadcastState`. Ghế host tạo ở `init` (HTTP) nên chỉ được gắn ảnh ở bước này.
- `join`: ghế mới hoặc ghế cũ được ghi lại mang `photoUrl` từ ctx (bỏ key khi null). Bot không bao giờ có `photoUrl`.
- `notionistsUri`: `new Avatar(new Style(notionists), { seed }).toDataUri()` với `import notionists from '@dicebear/styles/notionists.json'`; cache trong `Map`.
- `PlayerAvatar`: có `photoUrl` -> `<img referrerPolicy="no-referrer" loading="lazy">`, `onError` đổi sang Notionists (state cục bộ); không có -> Notionists theo `id`. Ảnh luôn `object-cover` trong khung tròn `overflow-hidden`; Notionists phóng `scale(1.5) translateY(12%)` để mặt lấp đầy (như mockup). `alt=""` (tên đã có cạnh avatar).
- Nhãn "BOT" nhỏ cạnh tên ở ghế bot (thay cho emoji 🤖 trong `aria-label`: dùng chữ "Bot").

**Tests:**
- `safePhotoUrl_AcceptsGoogleusercontent` -- `https://lh3.googleusercontent.com/a/x=s96-c` -> giữ nguyên.
- `safePhotoUrl_RejectsOtherHostsAndHttp` -- `http://lh3.googleusercontent.com/..`, `https://evil.com/x.png`, `https://googleusercontent.com.evil.com/x`, số, chuỗi rác -> `null`.
- `verifyIdToken_ReturnsPhotoUrl` -- token emulator có `picture` hợp lệ -> `photoUrl` có giá trị.
- `join_StoresPhotoUrlFromContext` / `join_OmitsPhotoUrlWhenNull`.
- `hello_UpdatesExistingSeatPhoto` và `hello_HidePhotoClearsSeatPhoto` (nếu room.ts test được qua harness hiện có; nếu không, tách logic cập nhật ghế thành hàm thuần `withSeatPhoto(seats, uid, photoUrl)` trong room-actions.ts và test hàm đó).
- `notionistsUri_IsStablePerSeed` -- cùng seed -> cùng URI, khác seed -> khác, bắt đầu bằng `data:image/svg+xml`.
- `PlayerAvatar_FallsBackOnImageError` -- render với photoUrl, bắn `error` -> `src` thành data URI Notionists.

### Task 3: Table chrome -- stage, mascot, seats, tray, corners, drawer, timer

**Files:**
- Modify: `components/game/table/Stage.tsx` -- nền trời `linear-gradient(var(--sky1), var(--sky2))`, SVG 3 lớp đồi `--h1/--h2/--h3` (path như mockup, `preserveAspectRatio="none"`, cao 55%), mây giấy ngà có `--paper-lift`; vòm `background: var(--paper-grain), var(--frame)` + viền chỉ khâu `2px dashed var(--frame2)` inset 12px; mặt bàn có lớp hạt giấy `mix-blend-mode: screen`; vòng màu hiện tại giữ.
- Modify: `components/game/table/Mascot.tsx` -- SVG mèo: lớp viền ngà dày (sticker) dưới, thân `--frame2`, nét mực `#2a1d1f`, lá bài cầm tay ngà + ô đỏ; animation bob/cheer giữ.
- Modify: `components/game/table/Seats.tsx` -- `PlayerAvatar` trong đĩa ngà viền `--frame2` 4px; lượt mình: vòng ngà + vòng `--frame2` + glow; tên trên thẻ giấy ngà nhỏ; số lá là viên mực chữ ngà (lá cuối: nền đỏ + `seat-pop`); quạt lá úp viền ngà, ruột `--frame` sọc chéo; vòng trúng đòn là `dashed --frame2` xoay nhẹ.
- Modify: `components/game/table/TurnTimer.tsx` -- `PieTimer` mực trên nền ngà, 5 giây cuối đỏ.
- Modify: `components/game/table/Tray.tsx` -- khay `rgba(0,0,0,.18)` viền sáng mảnh; nhãn "BỐC!" là thẻ giấy `--frame2` nghiêng -4deg.
- Modify: `components/game/table/CornerControls.tsx` -- nút góc là ô giấy ngà 44px icon mực + `--paper-lift`; ô mã phòng góc trái serif; popover cài đặt là tờ giấy.
- Modify: `components/game/table/TableDrawer.tsx` -- tờ giấy ngà có hạt, tab dạng viên (đang chọn: nền mực chữ ngà), dòng log ngăn bằng đường đứt; ô chat bo tròn.
- Modify: `src/globals.css` -- keyframes mới nếu cần (`seat-ring` thêm xoay); xoá biến `--bg1/2/3`, `--pill` khi không còn chỗ dùng.

**Logic:**
- Mọi màu đọc từ biến chủ đề, không hardcode theo chủ đề trong TSX.
- Không đổi vị trí/hành vi: `archSeatPos`, `data-testid` hiện có (`felt`, `tray`, `discard-pile`...), `aria-*`, nhãn nút mà e2e dùng (Open chat, Leave...).
- `prefers-reduced-motion`: mây, mascot, vòng trúng đòn tắt animation như hiện tại.

**Tests:**
- `npm run test:web` xanh (test `layout`, `hint`, `combo` không đổi).
- Chụp `/practice` ở 1280x800 và 390x780, cả 3 chủ đề, so với `table-mockup.html`.

### Task 4: Hand, hint pill, colour picker, effects, stamp, victory

**Files:**
- Modify: `components/game/table/Hand.tsx` -- nút "+" tròn `--frame2` viền ngà 3px, chữ serif; combo: lá không ghép được phủ ngà `.6`, lá ghép được viền ngà + glow `--frame2`; thanh combo nút viên giấy (`go` = `--frame2`, huỷ = ngà viền mực).
- Modify: `components/game/table/HintPill.tsx` -- vé giấy ngà, vòng `--frame2` 3px, chữ serif 20px (16px mobile), chip là lá mini (ô màu viền ngà 2px), chữ nối "HOẶC" sans nhỏ màu mực nhạt; trạng thái bị cộng: vòng đỏ + `hint-stack`; avatar của mình dùng `PlayerAvatar`.
- Modify: `components/game/table/ColorDiamond.tsx` -- 4 ô hình thoi `var(--paper-grain), <ink>` viền ngà 5px, chất bài serif ngà; mobile thu 170px.
- Modify: `components/game/table/Effects.tsx` -- `Puff` thành vụn giấy (10 mảnh ngà 10x7 xoay khi bay); `Confetti` thêm màu ngà, mảnh có bóng 1px; thêm `Stamp`.
- Create: `components/game/table/stamp.ts` -- `stampFor` thuần.
- Modify: `components/game/GameTable.tsx` -- tính stamp từ log mới (cùng chỗ đang tăng `cheerKey`), render `<Stamp>` trên khay, tăng `cheerKey` mỗi khi có stamp.
- Modify: `components/game/VictoryOverlay.tsx` -- 3 sao SVG `--frame2` viền ngà (sao giữa to hơn), `PlayerAvatar` 140px, ruy băng `clip-path` đuôi chữ V nền `--paper-grain, --frame` chữ ngà serif "<tên> thắng!", hàng "Ván tiếp theo" avatar 46px, nút giấy.
- Modify: `lib/i18n/vi.ts`, `lib/i18n/en.ts` -- chữ cho stamp + ruy băng.
- Test: `components/game/table/stamp.test.ts`.

**Shape:**
```ts
export interface StampInfo { text: string; color: CardColor }
/** The stamp for one new log entry, or null when the move is ordinary. */
export function stampFor(entry: LogEntry, t: Dict): StampInfo | null;
```

**Logic** -- `stampFor`, theo thứ tự, lấy lá đầu (`lead`) của entry `play`:
1. `lead.kind === 'bomb'` -> `t.stamp.bomb` ("Bom!"), màu `black`.
2. 3+ lá -> `t.stamp.run` ("Sảnh!"); đúng 2 lá cùng giá trị -> `t.stamp.pair` ("Đôi!"); màu = màu lá đầu.
3. Có lá `mult` trong bộ -> `"x2!"`, màu lá đầu.
4. `lead.kind === 'draw'` và `value >= 4` -> `"+" + value`, màu `black` nếu lá đen, else màu lá.
5. Entry có `chosenColor` -> tên màu `t.colors[chosenColor]`, màu đó.
6. Còn lại (kể cả entry không phải `play`, entry `detail`) -> `null`.
- `Stamp`: chữ serif 34px viết hoa, viền ngà 4px, nền màu stamp, xoay -10deg, vào bằng scale 2.2 -> 1, giữ, mờ dần ~1.2s; remount theo `seq` của entry; tắt khi reduced motion. Đặt `pointer-events: none`.
- `LogEntry` (`kind`, `cards`, `chosenColor`, `detail`, `seq`) ở `packages/engine/src/state.ts`. Thứ tự 1-5 là ưu tiên: bộ đôi có lá đổi màu vẫn ra "Đôi!".

**Tests:**
- `stampFor_Bomb` -> "Bom!" màu black.
- `stampFor_RunOfThree` -> "Sảnh!" màu lá đầu.
- `stampFor_Pair` -> "Đôi!".
- `stampFor_MultSet` -> "x2!".
- `stampFor_DrawFour` -> "+4"; `stampFor_DrawTwo` -> null.
- `stampFor_SingleNumber` -> null.
- `stampFor_ChosenColor` -> lá wild có `chosenColor: 'green'` -> "Xanh lá" màu green.
- `stampFor_DrawEntry` -> entry `kind: 'draw'` -> null.

### Task 5: Home page in the paper style

**Files:**
- Modify: `src/pages/HomePage.tsx` -- thứ tự: `SiteHeader`, `Hero`, `HowToPlaySection`, `SpecialCardsSection`, `WhySection`, `ClosingCta`, `SiteFooter`; ngăn giữa các phần bằng `<hr>` đường mảnh `border-border`; giữ `RoomDialogsLazy`, `InstallPrompt`.
- Modify: `components/marketing/SiteHeader.tsx` -- wordmark serif "Last Card" + lá nhỏ nghiêng chữ "7" đỏ; nav chữ nhỏ màu muted (Cách chơi `#how-to-play`, Lá đặc biệt `#cards`, Luật chơi `?rules`); nút đăng nhập là nút giấy viền mảnh; giữ `LanguageToggle`, `ThemeToggle`, hành vi sticky.
- Modify: `components/marketing/Hero.tsx` -- 2 cột (`1.05fr 1fr`): eyebrow chữ hoa giãn, h1 serif 500 dòng 2 nghiêng màu `--primary`, lede, nút chính "Chơi với máy" + 2 nút giấy "Tạo phòng" / "Tìm phòng", dòng "Có mã phòng? [ABCD] Vào"; cột phải là xấp 5 `GameCard` xoè (xoay -14..20deg, lệch như mockup, hover nhích lên); mobile xấp bài lên trên, nút chính rộng 100%, 2 nút phụ chia đôi.
- Create: `components/marketing/JoinCodeForm.tsx` -- ô 4 ký tự + nút Vào.
- Modify: `components/lobby/CreateJoin.tsx` -- `code` khởi tạo từ `?code=` (in hoa, cắt 4 ký tự).
- Modify: `components/marketing/HowToPlaySection.tsx` -- `id="how-to-play"`, tiêu đề + mô tả hai bên (`sec-head`), 3 cột 01/02/03 số serif nghiêng màu `--primary`, ngăn bằng đường dọc; bước 2 có chip "Đánh được: 7, ♥ hoặc lá đen"; link "Xem toàn bộ luật chơi" -> `?rules`.
- Create: `components/marketing/SpecialCardsSection.tsx` -- `id="cards"`, lưới 4x2 (mobile 2 cột, <=480px lá trên chữ dưới): mỗi ô là thẻ giấy viền mảnh, lá mini giấy (`GameCard small` của đúng loại lá) + tên + tác dụng; 8 loại: draw(+4), mult, shield, counter, duel, bomb, swap, recycle.
- Create: `components/marketing/WhySection.tsx` -- `id="about"` (e2e dùng), 3 ô nền `muted` viền mảnh.
- Create: `components/marketing/ClosingCta.tsx` -- thẻ giấy nổi: tiêu đề serif + mô tả bên trái, nút "Chơi ngay" -> `/practice` bên phải; mobile xếp dọc.
- Modify: `components/marketing/SiteFooter.tsx` -- "© 2026 Last Card", Quyền riêng tư, Điều khoản, chữ nhỏ muted.
- Delete: `components/marketing/FeatureGrid.tsx`, `Blobs.tsx`, `CardFan.tsx`, `AboutSection.tsx` (chỉ HomePage dùng).
- Modify: `lib/i18n/vi.ts`, `lib/i18n/en.ts` -- `hero`, `howTo`, thêm `specials`, `why`, `closing`; xoá key của section đã xoá (`features`, `about`, `hero.badge*`).
- Modify: `e2e/smoke.spec.ts` -- h1 EN/VI mới, link "Join with Code" thay bằng ô mã, `#about` vẫn còn.

**Shape:**
```ts
// JoinCodeForm: submit navigates to `/?join&code=${code}`; button disabled until code.length === LIMITS.roomCodeLength
export function JoinCodeForm(): JSX.Element;
```

**Logic:**
- Copy VI lấy nguyên văn từ `mockup.html` (đã duyệt): eyebrow "Game bài online · 2 đến 10 người", h1 "Đánh hết bài trước," / "là thắng.", lede, 3 bước, 8 mô tả lá, "Có gì hay?" 3 ô, thẻ cuối. EN: "Online card game · 2 to 10 players", "Empty your hand first," / "and you win.", phần còn lại dịch tự nhiên.
- Mô tả 8 lá ở trang chủ là key riêng (`specials.*`), không dùng `cards.*.effect` (dài, cho dialog luật).
- `ONLINE_ENABLED` false: ẩn "Tạo phòng", "Tìm phòng", ô mã; hiện `onlineComingSoon` như hiện tại.
- Ô mã: chỉ nhận chữ/số, tự in hoa, `aria-label` = "Mã phòng" / "Room code", `id` + `label` hợp lệ cho a11y spec.
- Không còn chữ "chạy trên Cloudflare" hay mô tả công nghệ cũ (Firebase RTDB/Cloud Functions).

**Tests:**
- `e2e/smoke.spec.ts`: `renders the hero and CTAs` -> h1 chứa "Empty your hand first", link "Play vs bots", "Create a Room", "Browse Rooms", ô "Room code".
- `joining by code opens the join dialog with the code filled` -- gõ "abcd", bấm Join -> URL có `?join&code=ABCD`, dialog "Join a room" hiện, ô mã trong dialog = "ABCD".
- `has the anchored one-page sections` -> `#how-to-play`, `#cards`, `#about`.
- Ngôn ngữ: VI h1 chứa "Đánh hết bài trước".
- `e2e/a11y.spec.ts` trang chủ vẫn xanh.

### Task 6: Natural Vietnamese across the app

**Files:**
- Modify: `lib/i18n/vi.ts` -- viết lại các chuỗi đọc như dịch máy; key giữ nguyên.
- Modify: `e2e/*.spec.ts` -- chỉ chỗ khớp chữ VI đã đổi (nếu có).

**Logic:**
- Thuật ngữ thống nhất: "bài phạt" thay "chồng rút"; "bốc" thay "rút" khi là lấy bài từ chồng bốc; "lá đen" cho lá không màu; "chủ phòng", "người xem", "máy" (bot trong câu chữ thường; nhãn ngắn giữ "BOT").
- Câu ngắn, chủ động, không ngoặc kép cong, không gạch dài (dùng "-" hoặc viết lại câu).
- `cards.*.effect` viết lại tự nhiên nhưng đủ ý luật (đối chiếu engine `effects.ts` khi không chắc), ví dụ `mult`: "Đánh kèm lá cộng để gấp đôi số bài phạt."
- Không đổi số lượng/tham số hàm trong các chuỗi là function (`(n) => ...`).

**Tests:**
- Test parity key EN/VI hiện có (nếu có) xanh; `npm run test:web` xanh.
- Đọc lại toàn bộ `vi.ts` một lượt, không còn "chồng rút", "Neon".

### Task 7: Seasons from Workday -- particles, accent, mascot piece

User chọn (2026-12-11): mùa là lớp phủ riêng, giữ 3 màu bàn; hiện ở cả trang chủ và bàn chơi.

**Files:**
- Create: `lib/season/season.ts` -- port từ `C:\Project\Workday\packages\core\src\season.ts`: `Season`, `SEASONS`, bảng `TET_DAYS`/`MID_AUTUMN_DAYS`, `tetDate`, `midAutumnDate`, `seasonForDate`, cộng `addDays` tối thiểu (từ `zonedDate.ts`). Bỏ `shuffle`, `SeasonEffects`.
- Create: `lib/season/particles.ts`, `lib/season/drawParticle.ts` -- copy từ `Workday\packages\client\src\season\`, đổi import `Season` sang `./season`; copy kèm `particles.test.ts`.
- Create: `lib/season/setting.ts` -- `SEASON_KEY = 'lc-season'`, `SeasonSetting = 'off' | 'auto' | Season`, `readSeasonSetting()` (mặc định `'auto'`, giá trị rác -> `'auto'`), `writeSeasonSetting()`, hook `useSeason(): { setting, season: Season | null, setSetting }` (season tính từ ngày local của trình duyệt, đọc lại mỗi giờ như `useActiveSeason`; đồng bộ giữa các component qua event `storage` + một custom event).
- Create: `components/season/SeasonLayer.tsx` -- port `SeasonLayer` (không có burst): prop `contained?: boolean`; `contained` thì canvas đo theo phần tử cha (`ResizeObserver`) và `position: absolute`, không thì `fixed inset-0`. `pointer-events: none`, `aria-hidden`. Mật độ: màn hẹp (<640px) 0.4, còn lại 1. `prefers-reduced-motion` hoặc `season === null` -> không vẽ.
- Create: `components/season/SeasonPicker.tsx` -- danh sách: Tắt / Theo ngày / 8 mùa; nút giấy nhỏ (icon lá) mở popover, hoặc biến thể `inline` để nhúng trong popover cài đặt bàn.
- Modify: `src/App.tsx` (hoặc root layout) -- đặt `html[data-season]` theo `season` (xoá attribute khi null).
- Modify: `src/pages/HomePage.tsx` -- `<SeasonLayer />` fixed phủ trang (dưới dialog, `z-index` dưới header sticky không cần: không nhận click).
- Modify: `components/game/table/Stage.tsx` -- `<SeasonLayer contained />` nằm trên trời + đồi, DƯỚI vòm và mặt bàn: hạt không bao giờ che lá bài.
- Modify: `components/game/table/Mascot.tsx` -- thêm `<span className="mascot-piece" />` trên đầu mèo; CSS theo `html[data-season=...]` dùng đúng các data-URI SVG trong `Workday\packages\client\src\styles\season.css` (`.notice-bell::after`: mũ Noel, nắp tuyết, cành đào, mặt trời, bí ngô, bao lì xì, lồng đèn sao, mây mưa).
- Modify: `components/marketing/SiteHeader.tsx` -- `SeasonPicker` cạnh `ThemeToggle`.
- Modify: `components/game/table/CornerControls.tsx` -- `SeasonPicker inline` trong popover cài đặt.
- Modify: `src/globals.css` -- màu nhấn theo mùa: `html[data-season=x]` đặt `--primary`/`--ring` (sáng) và `html.dark[data-season=x]` (tối) theo các giá trị oklch `--accent` trong `season.css` của Workday; `.mascot-piece` + 8 ảnh.
- Modify: `lib/i18n/vi.ts`, `lib/i18n/en.ts` -- `season.title` ("Mùa"/"Season"), `season.off` ("Tắt"/"Off"), `season.auto` ("Theo ngày"/"By date"), 8 tên: Xuân, Hè, Thu, Đông, Giáng sinh, Tết, Trung thu, Mùa mưa / Spring, Summer, Autumn, Winter, Christmas, Tet, Mid-Autumn, Rainy season.
- Test: `lib/season/season.test.ts`, `lib/season/particles.test.ts` (copy), `lib/season/setting.test.ts`.

**Logic:**
- Màu bàn (`--frame`, `--sky*`...) KHÔNG đổi theo mùa; mùa chỉ đổi `--primary`, hạt rơi, món trên đầu mèo.
- Nút chính trang chủ vẫn đủ tương phản: dùng đúng giá trị Workday đã canh 4.5:1 (sáng L<=0.48, tối dùng bậc sáng hơn với chữ tối).
- Trên bàn chơi mật độ hạt luôn dùng mức 0.4 (đỡ rối mắt khi chơi).

**Tests:**
- `seasonForDate_Christmas` ("2026-12-11" -> christmas), `_WinterAfterChristmas` ("2026-12-28" -> winter), `_Tet` ("2026-02-17" -> tet), `_MidAutumn` ("2026-09-25" -> midautumn), `_Summer` ("2026-07-01" -> summer).
- `readSeasonSetting_DefaultsToAuto`, `_RejectsJunk`, `_ReadsSavedSeason`.
- Test particles copy từ Workday xanh.

---

Sau Task 7: chạy `typecheck`, `typecheck:worker`, `lint`, `test:engine`, `test:web`, `test:worker`, `npm run build`, `test:e2e`, `test:e2e:gameplay` (Java 21 trên PATH), rồi `npm run cf:deploy` và kiểm tra trực tiếp trên lastcard.workday.com.de (trang chủ, practice, đăng nhập Google thấy ảnh mình).
