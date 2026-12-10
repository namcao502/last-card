# Legal pages - implementation notes

## Task 1: Trang Privacy + Terms, link và smoke test
- **Quyết định:** dòng đồng ý chỉ đặt dưới nút Google trong `SignInGate`, không thêm vào nút đăng nhập ở header. `LegalPage` có thêm `SiteFooter` và link "Về trang chủ".
- **Phát hiện:** bộ đếm rate-limit `ratelimit/{uid}/{key}` (`guard.ts`) không bao giờ bị xoá; trang Privacy ghi đúng như vậy. Nếu sau này thêm dọn dẹp thì sửa câu đó.
- Các khẳng định subagent không tự kiểm (reports, `lc-blocked`, `lc-sound`, chat mute, `nickname`) main thread đã làm/đọc trực tiếp trong các commit trước.
- Gate: typecheck, lint, build, smoke 14/14 PASS.
