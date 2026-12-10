# Legal Pages Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Có trang Privacy Policy (`/privacy`) và Terms of Service (`/terms`) bằng cả tiếng Anh và tiếng Việt, mô tả đúng dữ liệu app thực sự thu thập; link tới chúng ở chân trang chủ và cạnh nút đăng nhập Google.

**Expected outcome (acceptance criteria):**
- [ ] `/privacy` và `/terms` mở được trực tiếp (route trong `src/App.tsx`, lazy như `PlayPage`), hiển thị theo ngôn ngữ đang chọn, có nút về trang chủ và `SiteHeader`.
- [ ] Nội dung khớp code (mọi khẳng định kiểm lại bằng code trước khi viết):
  - Google Sign-In: Firebase Auth giữ uid, tên hiển thị, email, ảnh; app chỉ dùng tên hiển thị làm nickname mặc định.
  - Dữ liệu ván chơi trong RTDB (`rooms`, `hands`, `secure`, `peek`, `lobbies`): xoá khi người cuối rời phòng hoặc khi phòng bỏ trống 30 phút (`reapAbandonedRooms`, `ROOM_IDLE_MS`). Nêu cả `participants` và dữ liệu rate-limit nếu có lưu theo uid (kiểm tra `functions/src/ratelimit.ts`, `guard.ts`).
  - Chat: tối đa 280 ký tự, thành viên phòng đọc được, xoá cùng phòng.
  - Báo cáo chat: `reports/{roomId}/...` lưu bản sao tin bị báo, **không** bị xoá cùng phòng, chỉ quản trị viên xem.
  - Trên thiết bị: `localStorage` (nickname, âm thanh `lc-sound`, danh sách chặn `lc-blocked`), cookie ngôn ngữ, service worker cache. Không quảng cáo, không analytics, không bán dữ liệu.
  - Bên thứ ba: Google Firebase (Auth, Realtime Database, Cloud Functions, Hosting).
  - Liên hệ / yêu cầu xoá dữ liệu: GitHub issues `https://github.com/namcao502/last-card/issues` (không ghi email).
- [ ] Terms: chơi miễn phí, không đảm bảo hoạt động liên tục, cấm quấy rối/spam/gian lận/khai thác lỗi, chủ phòng và người chơi có thể tắt chat/chặn, có thể xoá phòng bất cứ lúc nào, nội dung chat là của người viết, "Last Card" không liên quan Mattel/UNO, luật thay đổi được cập nhật ngày ở đầu trang.
- [ ] Ngày hiệu lực "2026-12-10" trên cả hai trang.
- [ ] Chân trang (`SiteFooter`) ở trang chủ có link Privacy / Terms; dưới nút đăng nhập Google có dòng nhỏ "Khi đăng nhập, bạn đồng ý với Điều khoản và Chính sách quyền riêng tư" với hai link.
- [ ] typecheck, lint, build, smoke E2E pass; thêm 2 case smoke: `/privacy` và `/terms` có heading đúng.

**Assumptions:**
- Nội dung để ở `lib/legal/en.ts` và `lib/legal/vi.ts` (mảng section `{ heading, paragraphs[] }`), không nhét vào dictionary chính cho gọn; chỉ chuỗi ngắn (link, nhãn) vào `lib/i18n`.
- Đây là văn bản đơn giản cho dự án cá nhân, không phải tư vấn pháp lý; không thêm câu tuyên bố đó vào trang.

---

### Task 1: Trang Privacy + Terms, link và smoke test

**Files:**
- Create: `lib/legal/types.ts` (`LegalSection { heading: string; paragraphs: string[] }`, `LegalDoc { title: string; updated: string; sections: LegalSection[] }`), `lib/legal/en.ts`, `lib/legal/vi.ts` (mỗi file export `privacy`, `terms`).
- Create: `src/pages/LegalPage.tsx` -- `LegalPage({ doc: 'privacy' | 'terms' })`, chọn theo locale hiện tại, render `SiteHeader` + `article` (prose Tailwind thủ công, không thêm plugin).
- Create: `components/marketing/SiteFooter.tsx`.
- Modify: `src/App.tsx` (2 route lazy), `src/pages/HomePage.tsx` (gắn footer), component có nút đăng nhập Google (tìm `signInGoogle` trong `components/`), `lib/i18n/en.ts`, `vi.ts`, `e2e/smoke.spec.ts`.

**Tests:** 2 case smoke mới (viết trước, chạy thấy fail), rồi typecheck, lint, build, `npm run test:e2e`.
