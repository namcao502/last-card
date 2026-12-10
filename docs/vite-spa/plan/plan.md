# Vite SPA Migration Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git (branch `fix/audit-hardening`)

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Bỏ Next.js, chuyển web client sang React SPA chạy bằng Vite + React Router, giao diện và hành vi giữ nguyên y hệt.

**Expected outcome (acceptance criteria):**
- [ ] `package.json` không còn `next`, `eslint-config-next`, `@tailwindcss/postcss`; không file nào import `next/*`; thư mục `app/`, `next.config.ts`, `next-env.d.ts`, `postcss.config.mjs` đã xóa.
- [ ] `npm run dev` phục vụ app ở `http://127.0.0.1:3000`; chạy cùng `npm run emulators` thì đăng nhập, tạo phòng, thêm bot, bắt đầu ván, bot đi được (E2E gameplay pass).
- [ ] 12 test E2E smoke pass: landing, 4 popup qua `?create/?browse/?join/?rules`, CTA mở dialog, `/play?create=1` chuyển về `/?create`, `/play` không có room chuyển về `/`, đổi sang tiếng Việt, manifest, security headers.
- [ ] Engine (163), functions unit (20), emulator (23) vẫn pass, không sửa test của chúng.
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` đều pass; `npm run build` ra file tĩnh trong `dist/`.
- [ ] Lần render đầu dùng đúng ngôn ngữ: cookie `lang` nếu có, không thì theo `navigator.language`; `<html lang>` khớp, không nháy chữ tiếng Anh rồi mới đổi.
- [ ] `index.html` có title, description, theme-color `#15161c`, meta apple web app, link manifest và icon như bản Next.
- [ ] Trang chủ không tải code RoomDialogs (và Firebase database/functions) cho tới khi URL có `create/browse/join/room/rules`.
- [ ] Route lạ (vd `/abc`) chuyển về `/`.
- [ ] `firebase.json` có cấu hình `hosting` (public `dist`, rewrite SPA về `/index.html`, security headers, `sw.js` không cache); `apphosting.yaml` đã xóa; config web của `last-card-502` nằm trong `.env.production`.

**Architecture:** `index.html` + `src/main.tsx` mount `BrowserRouter` (React Router, declarative mode) với 2 route `/` và `/play`; `components/`, `lib/`, `packages/engine` giữ nguyên chỗ, alias `@/` trỏ về gốc repo như cũ. Hosting chuyển từ App Hosting (SSR) sang Firebase Hosting tĩnh.

**Assumptions:**
- Đổi tiền tố biến môi trường `NEXT_PUBLIC_*` thành `VITE_*` (tên còn lại giữ nguyên), thay vì cấu hình `envPrefix` giữ tên cũ.
- Font Space Grotesk tự host qua `@fontsource-variable/space-grotesk` thay cho `next/font/google`.
- Route không khớp chuyển về `/` (bản Next hiện trang 404 mặc định).
- Giữ `next-themes` (thư viện React thuần, chạy được không cần Next).
- Màn chơi DOM + Motion là plan riêng sau, ngoài phạm vi plan này.

**Tech Stack:** Vite, `@vitejs/plugin-react`, React Router (`react-router`, declarative mode), Tailwind v4 qua `@tailwindcss/vite`, typescript-eslint + eslint-plugin-react-hooks + eslint-plugin-react-refresh, Playwright.

---

### Task 1: App chạy trên Vite (tooling, entry, routing, bỏ Next)

**Files:**
- Create: `index.html` -- `<div id="root">`, meta lấy từ `metadata`/`viewport` trong `app/layout.tsx`, `<link rel="manifest" href="/manifest.webmanifest">`, icon/apple-touch-icon, script `/src/main.tsx`.
- Create: `vite.config.ts` -- plugin react + tailwind, alias `@` -> gốc repo, `server` và `preview` cùng `host: '127.0.0.1'`, port 3000, headers lấy từ `securityHeaders`.
- Create: `src/security-headers.ts` -- mảng header chuyển từ `next.config.ts` (dùng chung cho dev, preview; `firebase.json` chép lại ở Task 2).
- Create: `src/main.tsx` -- resolve locale đồng bộ, set `document.documentElement.lang`, render providers + `BrowserRouter` + `App`.
- Create: `src/App.tsx` -- `Routes`: `/` -> `HomePage`, `/play` -> `PlayPage`, `*` -> `<Navigate to="/" replace />`; bọc trong `ErrorBoundary`.
- Create: `src/pages/HomePage.tsx` -- nội dung `app/page.tsx`.
- Create: `src/pages/PlayPage.tsx` -- nội dung `app/play/page.tsx`, redirect chạy phía client.
- Create: `components/ErrorBoundary.tsx` -- class component thay `app/error.tsx` + `app/global-error.tsx` (giữ nguyên chữ và nút).
- Create: `src/vite-env.d.ts` -- `/// <reference types="vite/client" />` + `ImportMetaEnv` khai báo từng biến `VITE_*`.
- Create: `public/manifest.webmanifest` -- JSON từ `app/manifest.ts`.
- Move: `app/globals.css` -> `src/globals.css`; `app/icon.svg`, `app/apple-icon.png`, `app/favicon.ico` -> `public/`.
- Modify: `components/lobby/RoomDialogsLazy.tsx` -- `next/dynamic` -> `React.lazy` + `Suspense`.
- Modify: 12 file dùng `next/navigation` và 7 file dùng `next/link` (danh sách ở Logic).
- Modify: `lib/firebase/app.ts` -- đọc `import.meta.env.VITE_*`.
- Modify: `lib/i18n/context.tsx` / `lib/i18n/index.ts` -- `pickLocale` nhận `navigator.language` thay header `accept-language`; thêm hàm đọc cookie `lang`.
- Modify: `package.json` -- deps + scripts (xem Shape); `tsconfig.json`; `eslint.config.mjs`; `components.json` (`rsc: false`, `css: src/globals.css`); `.gitignore` (`.next/`, `out/` -> `dist/`).
- Modify: mọi file có dòng `'use client'` -- xóa dòng đó (Rollup cảnh báo directive cấp module).
- Delete: `app/`, `next.config.ts`, `next-env.d.ts`, `postcss.config.mjs`, `public/next.svg`, `public/vercel.svg`, `public/file.svg`, `public/globe.svg`, `public/window.svg` (asset mẫu của Next, không file nào dùng -- grep trước khi xóa).

**Shape:**
```jsonc
// package.json scripts
"dev": "vite",
"build": "vite build",
"preview": "vite preview",
"typecheck": "tsc --noEmit -p tsconfig.json",
"lint": "eslint"
// "dev:local" bị bỏ: "dev" đã bind 127.0.0.1
```
```ts
// src/vite-env.d.ts
interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_DATABASE_URL: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_USE_EMULATORS?: string;
  readonly VITE_FIREBASE_APPCHECK_KEY?: string;
  readonly VITE_APPCHECK_DEBUG_TOKEN?: string;
}
// lib/i18n/index.ts
export function pickLocale(cookie?: string, browserLanguage?: string | null): Locale;
export function readLocaleCookie(): string | undefined;   // parses document.cookie for LOCALE_COOKIE
```

**Logic:**
- Đổi API router (import từ `react-router`), áp như nhau cho cả 12 file `GameTable, CreateJoin, LeaveRoomButton, Lobby, LobbyDialog, LobbyPanel, PlayClient, RoomBrowser, RoomDialogs, RoomDialogsLazy, RulesDialog` (+ `app/play/page.tsx` -> `PlayPage`):
  - `const router = useRouter()` -> `const navigate = useNavigate()`; `router.push(url)` -> `navigate(url)`; `router.replace(url, { scroll: false })` -> `navigate(url, { replace: true })`; `router.back()` -> `navigate(-1)`.
  - `const params = useSearchParams()` (Next, chỉ đọc) -> `const [params] = useSearchParams()`; `.get/.has` dùng như cũ.
  - `next/link` `<Link href=...>` -> `react-router` `<Link to=...>`. Link có hash (`/#how-to-play`) phải cuộn được tới section như bản Next -- kiểm tra tay.
- `PlayPage`: không có `room` thì `<Navigate replace>` tới `'/?browse'` / `'/?join'` / `'/?create'` / `'/'` theo đúng thứ tự ưu tiên trong `app/play/page.tsx`.
- Locale: `main.tsx` gọi `pickLocale(readLocaleCookie(), navigator.language)` **trước** `createRoot().render`, truyền vào `LanguageProvider initialLocale`, và set `<html lang>`; khi người dùng đổi ngôn ngữ, `LanguageProvider` cập nhật cả cookie (đã có) lẫn `document.documentElement.lang`.
- `index.html` giữ class trên `<html>`: `h-full scroll-smooth antialiased` + biến font; `<body class="min-h-full flex flex-col">`. `next-themes` tự thêm class `dark`, không đổi.
- Font: `src/globals.css` import `@fontsource-variable/space-grotesk` và đặt `--font-display: 'Space Grotesk Variable', var(--font-sans)` thay biến do `next/font` sinh.
- `vite.config.ts`: alias `{ '@': <repo root> }` khớp `paths` `@/*` trong `tsconfig.json`. `@last-card/engine` là symlink `file:` nên Vite xử lý như source, không cần cấu hình thêm (thay cho `transpilePackages`).
- `tsconfig.json`: bỏ plugin `next` và các include `.next/**`, `next-env.d.ts`; thêm `src/vite-env.d.ts`; giữ `exclude` cũ (`functions`, `packages`, `docs`).
- `eslint.config.mjs`: `typescript-eslint` recommended + `eslint-plugin-react-hooks` recommended (bản mới, vì code đang có `eslint-disable react-hooks/set-state-in-effect`) + `react-refresh`; ignore `dist/**`, `functions/lib/**`, `playwright-report/**`, `test-results/**`.
- `ServiceWorkerRegister`, `InstallPrompt`, `GlobalLoadingOverlay`, `Toaster`, `ThemeProvider`, `AuthProvider` giữ nguyên, chỉ chuyển chỗ gắn từ `app/layout.tsx` sang `main.tsx`/`App.tsx` theo cùng thứ tự lồng nhau.

**Tests** -- chưa có hạ tầng unit test cho web; cổng của task này:
- `npm run typecheck`, `npm run lint`, `npm run build` pass, `grep -rn "from 'next" app components lib src` rỗng.
- `npm run emulators` + `npm run dev`: mở `http://127.0.0.1:3000`, đăng nhập, tạo phòng, thêm bot, bắt đầu ván, đổi ngôn ngữ, tải lại trang vẫn giữ tiếng Việt.
- Smoke + gameplay E2E chạy lại ở Task 2 (config Playwright đổi ở đó).

### Task 2: Test, CI, hosting tĩnh và tài liệu

**Files:**
- Modify: `playwright.config.ts` -- `webServer.command` -> `npx vite --port 3210`, `baseURL` `http://127.0.0.1:3210`.
- Modify: `playwright.emulator.config.ts` -- `webServer.command` -> `npx vite --port 3211`; khối `env` đổi `NEXT_PUBLIC_*` -> `VITE_*` (giá trị `demo-last-card` giữ nguyên).
- Modify: `e2e/smoke.spec.ts` -- chỉ sửa khi hành vi Vite khác Next ở chỗ không thuộc app (xem Logic); không nới assertion.
- Modify: `.github/workflows/ci.yml` -- env `NEXT_PUBLIC_*` -> `VITE_*`; bước "Typecheck (web)" -> `npm run typecheck`.
- Modify: `firebase.json` -- thêm `hosting` (Shape).
- Create: `.env.production` -- 5 biến `VITE_FIREBASE_*` của `last-card-502` (lấy từ `apphosting.yaml`; config web là thông tin công khai).
- Modify: `.env.local.example`, `.env.local` -- đổi tiền tố sang `VITE_`.
- Delete: `apphosting.yaml`.
- Modify: `README.md` (Architecture, Local development: bỏ `dev:local`, dùng `npm run dev`), `CLAUDE.md` (bỏ mô tả Next/App Router, `transpilePackages`, typecheck web), `AGENTS.md` (bỏ cảnh báo Next.js), `docs/DEPLOY.md` (App Hosting -> Firebase Hosting: `npm run build` rồi `firebase deploy --only hosting`), `docs/app-check-setup.md` (tên biến `VITE_*`, `.env.production` thay `apphosting.yaml`), `docs/pre-publish-checklist.md` (dòng `maxInstances` App Hosting).

**Shape:**
```json
"hosting": {
  "public": "dist",
  "ignore": ["firebase.json", "**/.*"],
  "rewrites": [{ "source": "**", "destination": "/index.html" }],
  "headers": [
    { "source": "**", "headers": [ /* đúng 5 header trong src/security-headers.ts */ ] },
    { "source": "/sw.js", "headers": [
      { "key": "Cache-Control", "value": "no-cache, no-store, must-revalidate" } ] }
  ]
}
```

**Logic:**
- Header trong `firebase.json` là bản chép của `src/security-headers.ts` (JSON không import được TS); đặt một dòng comment ở `src/security-headers.ts` nhắc sửa cả hai chỗ.
- Smoke test "manifest is linked and served" đòi `content-type` chứa `manifest`. Nếu Vite dev phục vụ `.webmanifest` sai MIME thì sửa ở `vite.config.ts` (middleware nhỏ trong `configureServer` đặt `application/manifest+json`), không sửa test.
- Hai test redirect `/play` đọc `page.url()` ngay sau `goto`; redirect giờ chạy phía client nên dùng `await expect(page).toHaveURL(...)` (tự đợi) thay vì `expect(page.url())`. Đây là thay đổi do redirect đổi từ server sang client, giữ nguyên điều kiện kiểm tra.
- Không deploy (hosting đang tạm dừng vì billing). Cấu hình hosting kiểm tra cục bộ bằng hosting emulator (`npx firebase emulators:start --project demo-last-card --only hosting`, cổng mặc định 5000) sau `npm run build`.

**Tests:**
- `npm run test:e2e` -- 12 smoke pass.
- `npm run test:e2e:gameplay` -- pass (đăng nhập, tạo phòng, bot đi).
- `npm run test:engine`, `npm --prefix functions test`, `npm run test:emulator` -- pass, không sửa.
- Hosting emulator: `curl -sI http://127.0.0.1:5000/play?room=ABCD` trả 200 + `x-frame-options: DENY`; `curl -sI .../sw.js` có `cache-control: no-cache`.
- `git grep -n "NEXT_PUBLIC\|next dev\|apphosting" -- ':!docs/plans' ':!docs/vite-spa' ':!docs/audit-2026-12-10.md'` rỗng (`docs/plans/` và báo cáo audit là tài liệu lịch sử).
