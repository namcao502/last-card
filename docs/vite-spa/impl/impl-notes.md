# Vite SPA - implementation notes

## Task 1: App chạy trên Vite (tooling, entry, routing, bỏ Next)
- **Lệch:** `react-router` cài được là 7.18.7 (không phải v8); API declarative giống hệt. `vite` ^7 + `@vitejs/plugin-react` ^5 vì vite 8 / plugin-react 6 vướng peer-dependency với babel của `shadcn`.
- **Lệch:** vitest ở root nâng 2 -> 4 (vitest 2 ghim vite 5). `functions/package.json` vẫn `^2` và chạy bằng vitest riêng của nó; `test:emulator` (chạy vitest root) pass với v4.
- **Lệch:** `PlayPage` lazy-load trong `src/App.tsx` (main thread sửa sau gate). Không lazy thì Firebase database/functions nằm trong bundle chính, vi phạm tiêu chí "trang chủ không tải code room". Bundle chính 729 kB -> 476 kB.
- **Quyết định:** link hash (`/#how-to-play`, `/#about`) trong `SiteHeader` là `<a href>` thường để trình duyệt tự cuộn; từ URL có query (`/?rules`) thì tải lại trang.
- **Quyết định:** tắt `react-refresh/only-export-components` (eslint-config-next không bật, 9 file shadcn/context sẽ fail).
- **Quyết định:** `securityHeaders` là map tên -> giá trị (Vite `server.headers` nhận object), không phải mảng `{ key, value }` như Next.
- **Quyết định:** `<div id="root">` có `flex flex-1 flex-col` để giữ layout cột như `body` cũ. Thêm `StrictMode` (Next App Router cũng bật mặc định ở dev).
- **Đánh đổi:** header no-cache cho `/sw.js` không còn ở dev/preview; Task 2 đặt trong `firebase.json`.
- Gate: typecheck, lint, build PASS; engine 163, functions 20, emulator 23 PASS.

## Task 2: Test, CI, hosting tĩnh và tài liệu
- **Lệch:** không kiểm chứng được header của Firebase Hosting trên máy này. Hosting emulator (superstatic) trên Windows chuyển path thành `\sw.js`, glob không khớp nên không gửi header nào; cấu hình `firebase.json` đúng theo cú pháp. Cần kiểm tra lại trên Linux/WSL hoặc khi deploy thật.
- **Quyết định:** MIME của `.webmanifest` trên Vite dev đã đúng, không thêm middleware.
- **Quyết định (main thread):** sửa dòng "Built with Next.js" trong `lib/i18n/en.ts`/`vi.ts` thành React, Vite; sửa lệnh chạy local trong `CLAUDE.md` sang `npm run emulators` + `npm run dev`. `docs/last-card-design.md` nhắc Next.js là tài liệu thiết kế lịch sử, giữ nguyên.
- **Lưu ý:** lần chạy gameplay E2E đầu tiên của implementer fail không rõ lý do (nghi khởi động Vite lần đầu chậm); các lần sau đều pass, kể cả lần main thread chạy lại.
- Gate: smoke 12/12, gameplay 1/1, typecheck, lint, build PASS; reload giữ tiếng Việt + `html lang`, route lạ về `/`, trang chủ không tải chunk room/play (kiểm tra trên `vite preview`).

## Deploy todo
- `npm run build` rồi `firebase deploy --only hosting` (cần billing hoạt động cho functions; hosting tĩnh không cần Blaze).
- Sau deploy: `curl -sI https://<domain>/` phải có `x-frame-options: DENY`; `curl -sI https://<domain>/sw.js` phải có `cache-control: no-cache`. Nếu thiếu, header trong `firebase.json` chưa đúng.
- Thêm domain hosting vào Authentication > Authorized domains, nếu không đăng nhập Google sẽ lỗi.
