# Last Card

[English](README.md) · **Tiếng Việt**

**Đánh hết bài trước là thắng. Nghe dễ, cho tới khi có người ném bom.**

Game bài online cho 2 đến 10 người. Đánh lá trùng màu hoặc trùng số, và coi chừng bom, đấu tay đôi, đổi bài, cộng dồn tới tấp.

### [▶ Chơi ngay tại lastcard.workday.com.de](https://lastcard.workday.com.de)

Đánh với máy thì khỏi đăng nhập. Chơi online thì dùng tài khoản Google.

![Trang chủ Last Card](docs/images/vi/hero.webp)

## Chơi thế nào?

1. **Vào phòng.** Tạo phòng rồi gửi mã 4 ký tự cho bạn bè, vào phòng đang mở, hoặc đánh thử với máy.
2. **Đánh bài.** Cùng màu, cùng số hoặc lá đen là đánh được. Không cần nhớ luật: tới lượt bạn, lá nào đánh được sẽ sáng lên.
3. **Về nhất.** Ai hết bài trước thì thắng, nhưng lá cuối không được là lá đen. Ôm quá 30 lá thì bị loại!

![Bàn chơi 6 người, giao diện Hoàng hôn](docs/images/vi/table-sunset.webp)

Có đôi, sảnh hay ba đôi liên tiếp thì đánh luôn cả bộ. Bị cộng thì đỡ, dồn thêm cho người sau, hoặc cắn răng bốc hết.

## Một lá thôi cũng đủ lật kèo

Lá chức năng nào cũng có hình ở giữa cho biết nó làm gì: lá +8 là xoè đúng tám lá bài.

![Các lá đặc biệt](docs/images/vi/special-cards.webp)

Ngoài ra còn **/2** (chỉ bốc một nửa, đánh đôi thì còn một phần tư), **Đảo**, **Cướp**, **Tặng**, **Xem bài**, **Bốc tới màu**... Lá mạnh thường có cách trị: Khiên và Phản đỡ được cộng dồn, bom và cả Đổi bài.

Luật đầy đủ có ngay trong game, ở mục **Luật chơi**.

## Có gì hay?

- **Ba giao diện, ba bản nhạc nền:** Hoàng hôn, Đêm và Quán trà, thêm trang trí theo mùa như Tết, Trung thu, Giáng sinh.
- **Bộ bài tùy chỉnh:** chọn sẵn Mặc định, Nhẹ nhàng hay Loạn đả, hoặc tự chỉnh số lượng từng lá, 4 hay 5 màu, hẹn giờ, giới hạn 25 hay 30 lá.
- **Thiếu người vẫn chơi được:** thêm máy vào bàn, bạn bè vào giữa ván cũng có chỗ ngồi.
- **Bảng xếp hạng và 28 thành tựu:** đeo huy hiệu cạnh tên và mở lưng bài mới, mỗi lưng một hoa văn riêng.
- **Chat trong phòng, vào xem ván đang chơi,** có tiếng Việt và tiếng Anh.

![Bảy lưng bài, từ Đỏ cổ điển tới Nửa đêm](docs/images/vi/card-backs.webp)

| Đêm | Quán trà |
|---|---|
| ![Giao diện Đêm: tới lượt bạn, lá đánh được sáng lên](docs/images/vi/table-night.webp) | ![Giao diện Quán trà: vừa bốc được lá đánh được](docs/images/vi/table-tea.webp) |

### Chơi trên điện thoại cũng gọn

Mở bằng trình duyệt là chơi, hoặc thêm ra màn hình chính để chạy toàn màn hình như app.

<p align="center">
  <img src="docs/images/vi/phone-turn.webp" width="30%" alt="Tới lượt bạn trên điện thoại">
  <img src="docs/images/vi/phone-duel.webp" width="30%" alt="Chọn người để đấu tay đôi">
  <img src="docs/images/vi/phone-stack.webp" width="30%" alt="Cộng dồn đã lên tới 14 lá">
</p>

## Dành cho lập trình viên

TypeScript từ đầu tới cuối: React + Vite ở phía người chơi, Cloudflare Workers + Durable Objects ở máy chủ, Firebase chỉ để đăng nhập. Mọi nước đi đều do máy chủ kiểm tra, tay bài của từng người cũng nằm trên máy chủ nên không xem lén được.

```bash
npm install
cp env/.env.local.example env/.env.local
npm run dev
```

Vậy là đủ để đánh với máy ở http://127.0.0.1:3000. Muốn chạy cả phần online thì xem trang đầu tiên dưới đây.

- [Chạy trên máy, cấu trúc code và test](docs/DEVELOPMENT.md)
- [Đưa lên web](docs/DEPLOY.md)
- [Luật chi tiết (tiếng Anh)](docs/last-card-rules.md)
