# Blazing 8s (Discord) - phân tích UI/UX tham khảo

Nguồn: video gameplay 4 người https://www.youtube.com/watch?v=1vNhiPwblIY (18 phút, 640x360), cắt khung
hình bằng ffmpeg (1 khung/10s cho tổng quan, 8 khung/s quanh vài khoảnh khắc). Ảnh để ngoài repo
(`C:\tmp\b8\f\`), không commit vì là ảnh của bên thứ ba. Game làm bằng Unity.

## Bố cục (một màn hình, không cuộn)

- Bàn là một **khung vòm** (arch) đỏ viền vàng, lòng nâu sẫm, đặt trên nền phong cảnh sa mạc pastel
  (mây, núi đỏ, khinh khí cầu). Bàn chiếm giữa màn; nền là trang trí, không có thông tin.
- Giữa bàn: **hai ô cạnh nhau trong một khay**: chồng bốc (mặt sau) và lá trên cùng của chồng đánh. Lá
  rất to, chỉ một con số / biểu tượng lớn.
- Đối thủ: **avatar tròn** viền màu, phía sau là **quạt mặt sau lá** (số lá thể hiện bằng độ dày quạt),
  tên nhỏ bên dưới. Xếp quanh mép vòm (trái, trên, phải).
- Mình: **tay bài to ở đáy**, các lá chồng một nửa lên nhau, lá không đánh được **xám đi** (giảm bão
  hoà, không tối), lá đánh được giữ màu.
- **Viên thuốc gợi ý ở đáy giữa**: "8 OR ♥", "A OR ♥", "+1 OR ♣" = đánh được lá gì (cùng số/loại
  HOẶC cùng chất). Chữ to, luôn hiện. Đây là chi tiết UX đáng học nhất: người mới không cần hiểu luật.
- Góc: bánh răng cài đặt (trên phải), danh sách khán giả + "Select to spectate" (trái), nút sắp xếp
  tay theo màu (dưới phải, chấm 4 màu).

## Hình ảnh lá bài

- Mặt lá **phẳng, góc bo lớn, viền trắng dày**, màu pastel bão hoà vừa (đỏ san hô, vàng mù tạt, xanh
  ngọc, xanh dương xám), không gradient bóng bẩy.
- **Một ký hiệu lớn ở giữa** + số nhỏ ở góc, và **chất bài** (♥ ♦ ♣ ♠) gắn với màu để người mù màu
  phân biệt.
- Lá đặc biệt dùng **icon** thay chữ (cấm, mũi tên đảo, "+1").
- Mặt sau: sọc lượn sóng nhiều màu, đổi được theo chủ đề.

## Chuyển động (quan sát khung hình)

- **Đánh lá:** lá bay từ tay/ghế vào ô chồng đánh, **nghiêng và xoay nhẹ khi bay**, lúc chạm có một
  **vụn bụi trắng** (puff) toả ra rồi tan, khoảng 0.4-0.5s; lá nằm thẳng trong ô (không xếp lộn xộn).
- **Đối thủ đánh:** lá bay từ ghế của họ, cùng kiểu.
- **Đổi màu (lá 8):** một **hình thoi lớn 4 ô màu + chất** bật lên giữa bàn, che chồng bài, viên thuốc
  đổi thành "8 OR ?". Chọn xong thì thu lại.
- **Lá tác động nhiều người (Quick Draw):** **vòng sóng đồng tâm** toả ra quanh avatar mỗi người bị
  dính.
- **Hoán đổi bài / lá mạnh:** **confetti** rơi + nhân vật **Oscar** (linh vật đỏ) xuất hiện trên đỉnh
  vòm cầm lá, có animation riêng.
- **Bốc bài:** nhãn **"DRAW!"** nhỏ nảy lên trên chồng bốc khi mình phải bốc.
- **Đồng hồ lượt:** **đồng hồ tròn dạng bánh** cạnh avatar người đang tới lượt, chuyển đỏ khi gần hết;
  hết giờ hiện nhãn **"PASS"**.
- **Avatar đang tới lượt:** viền sáng lên; quạt lá của họ nhích ra.
- **Thắng:** lớp phủ tối nửa màn, **avatar người thắng phóng to + 3 ngôi sao**, ruy băng "Victory",
  Oscar đứng trên; dưới là **"NEXT ROUND" với hàng avatar** người chơi ván sau (hàng đợi khán giả).
- Nhân vật Oscar có idle animation liên tục trên đỉnh vòm (sống động mà không chiếm chỗ thông tin).

## So với Last Card hiện tại

| Blazing 8s | Last Card bây giờ | Gợi ý |
|---|---|---|
| Một khung vòm có chủ đề, nền phong cảnh | Bàn tròn nỉ xanh trên nền tối, nhiều khung card (top bar, log, chat) | Một "sân khấu" duy nhất, gom thông tin vào mép bàn; log/chat thành ngăn kéo |
| Viên thuốc "8 OR ♥" | Chỉ có chấm màu hiện tại + lá trên cùng | Thêm gợi ý đánh được gì (và các luật đặc biệt: stack +N, khoá màu) |
| Lá phẳng, ký hiệu lớn, chất bài | Lá có gradient + bevel, chữ nhỏ dưới icon | Phẳng hơn, ký hiệu to hơn, thêm chất bài cho mù màu |
| Lá xám (desaturate) khi không đánh được | Lớp phủ đen 50% | Thử xám nhạt (giữ đục) thay vì tối |
| Avatar + quạt lá | Chip tên + quạt nhỏ | Avatar tròn to hơn, quạt sau avatar |
| Puff khi lá chạm, vòng sóng, confetti, linh vật | Lá bay + rung chồng khi stack | Thêm hiệu ứng chạm, vòng sóng cho lá đánh nhiều người, confetti cho combo/thắng, linh vật phản ứng |
| Đồng hồ bánh cạnh avatar | Viên "28s" + vạch dưới banner | Đồng hồ bánh tại avatar người tới lượt |
| Bộ chọn màu hình thoi giữa bàn | Overlay modal | Bộ chọn tại chỗ, to, giữa bàn |
| Màn thắng + hàng đợi ván sau | Dialog kết thúc | Màn thắng có nhân vật, sao, hàng người chơi ván sau |

## Lưu ý khi học theo

- Không sao chép tài sản (hình, nhân vật Oscar, bố cục y hệt): học nguyên tắc, làm chủ đề riêng.
- Luật của Last Card nhiều hơn (stack +N, duel, bomb, recycle, shield...), nên viên gợi ý và hiệu ứng
  cần thêm trạng thái mà Blazing 8s không có.
- Thực hiện được bằng DOM + Motion hiện tại; linh vật 2D bằng SVG/Lottie, không cần 3D.
