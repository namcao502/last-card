# Server Errors i18n, Accessibility, Mobile Pass Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Ba việc còn mở từ audit: lỗi từ server/engine hiển thị đúng ngôn ngữ; chơi được hoàn toàn bằng bàn phím và không có lỗi a11y nghiêm trọng; kiểm tra bố cục mobile bằng giả lập thiết bị (Chromium + WebKit).

**Expected outcome (acceptance criteria):**
- [ ] Mọi lý do từ chối của engine (`isMoveLegal`, `classifySet`) và mọi lỗi action của Worker có `code` ổn định; toast ở giao diện tiếng Việt hiện tiếng Việt cho mọi code; code lạ thì rơi về message tiếng Anh.
- [ ] Practice và online dùng chung một hàm dịch (`translateServerError`).
- [ ] Một test chặn quên dịch: mọi code trong union của engine/worker có khoá ở cả `en` và `vi` (kiểm bằng kiểu `Record<ReasonCode, string>` + test).
- [ ] Practice chơi được chỉ bằng bàn phím: Tab tới lá, Enter/Space chọn, tới nút Play, Enter đánh; overlay chọn màu/mục tiêu dùng được bằng bàn phím, Escape đóng, focus trả về chỗ cũ.
- [ ] `@axe-core/playwright` trên `/`, `/practice` (đang chơi), `/privacy`, `/terms`, dialog luật: 0 vi phạm `serious`/`critical`.
- [ ] Spec mobile chạy với `devices['iPhone 13']` (WebKit) và `devices['Pixel 7']` (Chromium): không cuộn ngang cả trang, nút bấm chính >= 24x24px (WCAG 2.5.8), chạm giữ lá mở xem chi tiết, chụp màn vào `test-results/screens/`.
- [ ] Toàn bộ test cũ vẫn pass.

**Assumptions:**
- Giả lập thiết bị không thay cho máy thật; ghi rõ trong báo cáo cuối.
- Lỗi có tham số (`You have no ${type} card`) dùng code + tham số trong `details` (vd. `{ kind: 'shield' }`), bản dịch là hàm.

---

### Task 1: Mã lỗi cho engine và Worker, dịch ở client

**Files:**
- Modify: `packages/engine/src/types.ts` (`LegalityResult = { ok: true } | { ok: false; reason: string; code: ReasonCode; details?: Record<string, string | number> }`), `rules.ts`, `combos.ts` (mọi chỗ trả lỗi), tạo `packages/engine/src/reasons.ts` (union `ReasonCode`).
- Modify: `worker/src/action-error.ts` (`ActionError(message, code)`), mọi `new ActionError` trong `worker/src`, `packages/protocol/src/index.ts` (`ResultMessage.code?`, `details?`; `ErrorResponse.code?`; union `ServerErrorCode` = engine `ReasonCode` | worker codes).
- Modify: `lib/realtime/client.ts`/`api.ts` (giữ `code`, `details` trên Error), `lib/practice/practice-game.ts` (Error mang code engine), tạo `lib/server-errors.ts` (`translateServerError(err: unknown, t): string`), `lib/i18n/en.ts`, `vi.ts` (`serverErrors: Record<ServerErrorCode, string | ((d) => string)>`), mọi chỗ toast `(e as {message}).message` trong `components/` dùng hàm mới.

**Tests** (viết trước): engine: mỗi lý do có code (cập nhật test hiện có chỉ khi chúng so `reason`; không đổi kỳ vọng `ok`); `lib/server-errors.test.ts`: code biết -> câu tiếng Việt, code lạ -> message gốc, lỗi không phải Error -> generic; worker: một action sai trả `code`. Cổng: test:engine, test:worker, test:web, typecheck (web + worker), lint, build.

---

### Task 2: Bàn phím và a11y

**Files:**
- Modify: `components/game/GameCard.tsx`, `GameTable.tsx`, `table/PlayDraftOverlay.tsx`, `table/primitives.tsx` (`Overlay`: `role="dialog"`, `aria-modal`, focus vào phần tử đầu, giữ focus trong overlay, Escape đóng, trả focus khi đóng), `RoundTable.tsx` (ghế: tên + số lá + đang tới lượt đọc được), và các vi phạm axe tìm ra.
- Create: `e2e/a11y.spec.ts`; devDep `@axe-core/playwright`.

**Logic:** lá đã chọn có `aria-pressed`; lá không đánh được có `aria-disabled="true"` khi tới lượt (vẫn focus được để đọc); kéo-thả giữ nguyên cho chuột, bàn phím đi đường chọn + Play.

**Tests:** `a11y.spec.ts`: axe trên các trang ở tiêu chí; luồng chỉ bàn phím trong practice (seed cố định như `practice.spec.ts`): chọn lá, đánh, số lá giảm; mở overlay màu bằng bàn phím (seed có lá wild hoặc tìm seed phù hợp), chọn màu bằng phím, Escape đóng và focus quay lại. Cổng: smoke + practice + a11y, typecheck, lint, build.

---

### Task 3: Kiểm tra mobile bằng giả lập thiết bị

**Files:**
- Create: `e2e/mobile.spec.ts`; Modify: `playwright.config.ts` (project `mobile-webkit` = `devices['iPhone 13']`, `mobile-chromium` = `devices['Pixel 7']`, chỉ chạy `mobile.spec.ts`; project desktop hiện tại bỏ qua file này), cài trình duyệt WebKit (`npx playwright install webkit`).

**Logic / tests:** trên `/`, `/practice` (đang chơi), `/privacy`: `document.documentElement.scrollWidth <= innerWidth`; các nút chính (bốc, Play, loa, Exit, CTA trang chủ) có bounding box >= 24x24; chạm giữ một lá (`touchscreen` / dispatch pointer events với thời gian > `TIMING.longPressMs`) mở hộp xem chi tiết; chụp màn mỗi thiết bị. Lỗi bố cục tìm ra thì sửa (CSS), ghi vào notes. Cổng: `npx playwright test e2e/mobile.spec.ts` 3 lần, smoke + practice vẫn pass.
