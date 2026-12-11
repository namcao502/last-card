# Impl notes: ui-redesign

## Task 1: Pure helpers (combo, hint, layout)
- **Lệch:** `hintFor(pub)` bỏ tham số `myTurn` (không dùng, lint báo); nhận `HintState` = `Pick<PublicState, ...>`.
- **Quyết định:** `archSeatPos` dùng elip tâm (50, 40), bán kính x 34 / y 27, góc 180°->0°. `comboMates` không kiểm tra bộ đầy đủ hợp lệ (3,4,4,5 coi mọi lá là mate); nút đánh dựa vào `classifySet` để khoá bộ sai.
- Verify: 25/25 test PASS, typecheck + lint sạch.

## Task 2: Theme, stage, corner controls, drawer
- **Lệch:** giữ tạm một hàng trạng thái (màu hiện tại, khoá màu, đồng hồ, chiều chơi) trên bàn để không mất đồng hồ lượt; task 4-5 sẽ xoá. Pause / Rời phòng nằm ngay góc trên phải, không vào menu cài đặt (menu chỉ có 3 chủ đề).
- **Quyết định:** Exit của practice là viên cố định góc trên trái. Ngăn kéo luôn mounted (inert khi đóng) để đếm chưa đọc; badge chỉ ở nút chat. `cheerKey` tăng khi mình đánh ≥ 3 lá. `useIsDesktop` không còn ai dùng (để lại).
- **Rủi ro:** `e2e/online.spec.ts` sửa phần chat (badge trên nút, Esc trước khi resize) nhưng chưa chạy (cần emulator) - chạy ở task 8. Toast sonner góc dưới phải đè nút ngăn kéo - xử lý ở task 8.
- Verify: typecheck, lint, test:web 61/61, test:e2e 41/41 PASS.

## Task 3: Card face and back
- **Quyết định:** lá không có giá trị (lá icon) vẫn hiện chất ở góc như mockup. `CARD_SIZE` export từ `CardBack.tsx`, GameCard và hai chồng bài dùng chung.
- **Lệch:** test practice về lá mờ giờ kiểm `data-dimmed` + filter `grayscale` (bỏ assert "không có brightness").
- **Còn lại (task 8):** góc dưới phải xoay 180° làm "6" đọc thành "9" - cần gạch dưới 6/9.
- Verify: typecheck, lint, test:web 61/61, test:e2e 41/41 PASS.

## Task 4: Seats around the arch
- **Quyết định:** `Stage` thêm prop `overlay` (vẽ trong khung nỉ) để ghế/khay dùng % của nỉ. Điểm xuất phát lá bay của đối thủ tính từ `archSeatPos` với kích thước nỉ ước lượng 640x480. Badge số lá có `aria-label` "N cards"; bỏ chữ "N cards"/"one left" hiển thị.
- **Lệch:** hàng trạng thái tạm thêm `mt-24`, trên desktop chạm lá chồng đánh - task 5 xoá hàng này.
- Verify: typecheck, lint, test:web 61/61, test:e2e 41/41 PASS.

## Task 5: Tray and hint pill
- **Lệch:** ô mô tả lá đang chọn thu thành một dòng (tên + hiệu ứng) để nút Play không đè Bot 1; task 6 xoá hẳn. Chữ "bật lại hoặc bốc" của bốc-tới-màu (`drawUntilBounce`) không còn hiện; viên gợi ý ghi "BỐC TỚI [màu]", nút bốc-tới-màu vẫn ở thanh hành động.
- **Quyết định:** số lá còn trong bộ là viên nhỏ trên chồng bốc; ↻/↺ ở góc dưới phải khay. Puff không chạy cho lá đầu tiên lúc vào bàn. Viên gợi ý xuống 2 dòng trên màn hẹp khi bị cộng dồn. Nhãn BỐC! hiện cả trong duel khi tới lượt mình (theo đúng điều kiện plan).
- Verify: typecheck, lint, test:web 61/61, test:e2e 41/41 PASS.

## Task 6: Hand: tap to play, combo mode, action bar
- **Lệch:** phiên bị ngắt giữa task; phần còn lại làm ở main thread: nút "+" chọn sẵn lá của nó (theo mockup) thay vì vào chế độ ghép rỗng; spec online bấm vào dải lá còn lộ (`position {x:10,y:40}`) vì tay chồng sát; spec chat chờ nút `Open chat` thay vì tab Chat (nằm trong ngăn kéo đóng).
- **Quyết định:** Toaster chuyển `top-center` (main.tsx) - ở góc dưới phải nó che nút Gửi trong ngăn kéo và nút chat (spec mute fail vì vậy). Test practice dùng seed `combo-3`.
- Verify: typecheck, lint, test:e2e 45/45, test:e2e:gameplay 8/8 PASS.

## Task 7: Color diamond and effects
- **Quyết định:** `Overlay` thêm `backdropClass/boxClass/boxStyle` để hình thoi dùng lại focus trap + Esc; `Tray` có `data-testid="tray"` để hình thoi đo vị trí. Hint `pickColor` mang thêm `top`. Linh vật nhảy khi có lá `mult` (x2) hoặc có người thắng (`cheerKey + (winnerId ? 1 : 0)`).
- **Còn lại:** trên mobile hình thoi đè nhẹ ghế đối thủ trên đỉnh.

## Task 8: Victory overlay and polish
- **Lệch:** VictoryOverlay + Confetti render ngoài `Stage` (box transform của Stage làm lớp `fixed` bị cắt trong khung). Nút chính đổi sang kiểu viên vàng `--frame2` (outline cũ quá mờ). Người bị loại hiện "out" thay vì số lá.
- **Sửa lỗi có sẵn:** auto-draw trong practice chỉ chạy 1 lần/ván vì key `turnId:turnDeadline` (practice không có deadline) - thêm `seq` của log mới nhất vào key. Lộ ra khi cho máy tự chơi tới màn thắng.
- Gạch dưới 6/9 ở cả hai góc lá.
- Verify: typecheck (web + worker), lint, test:engine 179, test:web 61, test:worker 63, test:e2e 45, test:e2e:gameplay 8 PASS.
