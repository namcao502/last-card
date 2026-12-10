# Card traits - implementation notes

## Task 1: Bảng CARD_TRAITS
- **Quyết định:** `cards.ts` import `CARD_TRAITS` lúc chạy, `card-traits.ts` chỉ import type từ `cards.ts` nên không có vòng import. `needsColor`/`TARGETED` của client giống hệt engine.
- **Lệch (main thread):** `bot.ts` còn bản sao `TARGETED`/`needsColor` (ngoài danh sách file của plan); đã đổi sang `card-traits`.
- **Chưa làm:** nhánh `pendingUntil` (drawUntilColor/recycle) và các nhánh đơn lá mult/div khi có stack trong `rules.ts` vẫn so kind; đó là luật riêng từng tình huống, không phải danh sách đặc tính.
- Gate: engine 172/172, 3 typecheck, lint PASS.

## Task 2: Map EFFECTS
- **Quyết định:** thêm `turn-helpers.ts` (advance, pushLog, logDetail, seatName, eliminateIfOverloaded, LOG_MAX) để `effects.ts` và `moves.ts` không import vòng; `moves.ts` re-export `advance`, `eliminateIfOverloaded`. `recycle` nối ở `moves.ts` (`EFFECT_TABLE`), `EFFECTS` không có `recycle`.
- **Lưu ý:** gameplay E2E fail 1/4 lần ở subagent (`toBeDisabled`), main thread chạy lại 2/2 pass; nghi timing (giống lần flake ở vite-spa).
- Gate: engine 172/172, functions build (có `buildDeck`), lint, test:web 7/7, smoke 12/12, gameplay PASS.
