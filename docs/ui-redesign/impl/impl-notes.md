# Impl notes: ui-redesign

## Task 1: Pure helpers (combo, hint, layout)
- **Lệch:** `hintFor(pub)` bỏ tham số `myTurn` (không dùng, lint báo); nhận `HintState` = `Pick<PublicState, ...>`.
- **Quyết định:** `archSeatPos` dùng elip tâm (50, 40), bán kính x 34 / y 27, góc 180°->0°. `comboMates` không kiểm tra bộ đầy đủ hợp lệ (3,4,4,5 coi mọi lá là mate); nút đánh dựa vào `classifySet` để khoá bộ sai.
- Verify: 25/25 test PASS, typecheck + lint sạch.
