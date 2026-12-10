# Card Traits Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Luật lá bài khai báo dạng dữ liệu: đặc tính từng loại lá nằm ở một bảng duy nhất trong engine, hiệu ứng mỗi loại là một hàm riêng trong một map; client dùng lại bảng đó thay vì tự định nghĩa lại. Hành vi game không đổi.

**Expected outcome (acceptance criteria):**
- [ ] `packages/engine/src/card-traits.ts` có `CARD_TRAITS: Record<CardKind, CardTraits>`; thiếu một kind là lỗi typecheck.
- [ ] `needsColor`, `TARGETED`, `isDrawLike`, tên lá (`cardName`), điểm (`cardPoints`), nhóm "chỉ đáp stack" (mult/div) và "nước riêng" (shield/counter) đọc từ bảng; không còn danh sách kind viết tay ở `rules.ts`, `moves.ts`, `cards.ts`, `components/game/table/helpers.ts`.
- [ ] `applyEffect` trong `moves.ts` thay bằng `EFFECTS: Partial<Record<CardKind, EffectFn>>` trong `packages/engine/src/effects.ts`; kind không có hàm thì `advance(s, 1)` như `default` cũ.
- [ ] Toàn bộ test engine cũ (163) pass không sửa; thêm test cho bảng traits.
- [ ] `npm run typecheck`, `npx tsc --noEmit -p packages/engine`, `npm --prefix functions run typecheck`, functions build, lint, `npm run test:web`, smoke + gameplay E2E pass.
- [ ] CLAUDE.md mục "Adding a new card kind" cập nhật theo bảng mới.

**Assumptions:**
- Refactor thuần: không đổi luật, không đổi text log, không đổi điểm. Nếu client `needsColor`/`TARGETED` đang khác engine thì giữ theo engine (server là chuẩn) và ghi lại.
- `isMoveLegal` vẫn là một hàm (các nhánh phase/pending/recycle là luật tổng, không theo từng kind); chỉ thay các so sánh kind bằng tra bảng.

---

### Task 1: Bảng `CARD_TRAITS` và thay các danh sách kind viết tay

**Files:**
- Create: `packages/engine/src/card-traits.ts`, `packages/engine/src/card-traits.test.ts`
- Modify: `packages/engine/src/index.ts` (re-export), `cards.ts`, `rules.ts`, `moves.ts` (chỉ `describePlay`/`choosesColor` dòng ~44), `components/game/table/helpers.ts` (+ nơi import `TARGETED`/`needsColor`: `GameTable.tsx`, `PlayDraftOverlay.tsx`).

**Shape:**
```ts
export type ColorChoice = 'always' | 'whenBlack' | 'never';
export interface CardTraits {
  name: string;              // log name for non-number, non-draw kinds (cardName keeps its number/draw formats)
  points: number | 'value';  // 'value' = card.value (number, draw, reverseDraw)
  colorChoice: ColorChoice;  // wild/drawUntilColor/duel/bomb 'always'; draw 'whenBlack'
  targeted: boolean;         // duel, eye, swap, steal, gift
  drawLike: boolean;         // draw, reverseDraw
  stackOnly: boolean;        // mult, div: only on a pending draw stack
  ownMove: boolean;          // shield, counter: played via their own move type
}
export const CARD_TRAITS: Record<CardKind, CardTraits>;
export function needsColor(card: Card): boolean;
export function isTargeted(card: Card): boolean;
export function isDrawLike(card: Card): boolean;
```

**Logic:**
- Giá trị lấy đúng từ code hiện tại (`cardName` names, `cardPoints` 50/20, `needsColor` ở `rules.ts`, `TARGETED`).
- `helpers.ts` của client re-export / dùng `needsColor`, `isTargeted` từ `@last-card/engine`; xoá bản định nghĩa riêng. Các check `kind === 'mult' || 'div'` / `'shield' || 'counter'` trong `rules.ts` và `helpers.ts` đổi sang `stackOnly` / `ownMove`.

**Tests** (`card-traits.test.ts`, viết trước):
- `needsColor_BlackDraw_True`, `needsColor_ColoredDraw_False`, `needsColor_Wild_True`
- `cardPoints_MatchesPreviousTable` (mỗi kind một lá mẫu, so với số cũ: number=value, draw=value, 50-nhóm, 20-nhóm)
- `cardName_MatchesPreviousNames` (một vài kind)
- Cổng: `npm run test:engine` (tất cả cũ + mới), typecheck 3 project, lint.

---

### Task 2: Map `EFFECTS` thay `switch` trong `applyEffect`

**Files:**
- Create: `packages/engine/src/effects.ts`
- Modify: `packages/engine/src/moves.ts`

**Shape:**
```ts
export type EffectFn = (s: GameState, actor: PlayerState, lead: Card, move: Extract<Move, { type: 'play' }>) => void;
export const EFFECTS: Partial<Record<CardKind, EffectFn>>;
```

**Logic:**
- Mỗi `case` của `applyEffect` thành một hàm trong `EFFECTS`, giữ nguyên thân, comment RD và text log. `applyEffect` còn lại: tìm actor, `(EFFECTS[lead.kind] ?? defaultEffect)(...)` với `defaultEffect = advance(s, 1)`.
- `recycle` vẫn gọi `applyRecycle`, `applyRecycle` vẫn gọi lại `applyEffect` với combo synthetic. Các helper `advance`, `logDetail`, `eliminateIfOverloaded`, `seatName`, `nextActiveIndex`, `drawSource` dùng chung: export nội bộ từ `moves.ts` hoặc chuyển sang file helper nếu tránh được import vòng; **không** để `effects.ts` <-> `moves.ts` import vòng.
- Cập nhật CLAUDE.md "Adding a new card kind": thêm bước khai báo `CARD_TRAITS` và (nếu có hiệu ứng) một hàm trong `EFFECTS`.

**Tests:** không thêm test (refactor thuần). Cổng: `npm run test:engine` toàn bộ pass không sửa test, typecheck 3 project, functions build, lint, `npm run test:web`, smoke + gameplay E2E.
