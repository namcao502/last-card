# Chat Moderation Implementation Plan

> **For agentic workers:** Use impl-write to execute this plan task-by-task.

**Ticket:** side project, manual git

**Frontend repo:** none -- web client lives in this repo (repo root)

**Goal:** Người chơi tự bảo vệ mình trong chat: chặn (ẩn tin của một người, nhớ qua các phòng), báo cáo một tin nhắn, và chủ phòng tắt chat của một người cho cả phòng.

**Expected outcome (acceptance criteria):**
- [ ] Mỗi tin của người khác có menu nhỏ: "Chặn", "Báo cáo", và (chỉ chủ phòng) "Tắt chat người này".
- [ ] Chặn: tin của người đó (cả tin cũ lẫn mới, ở mọi phòng) hiện thành một dòng mờ "Tin nhắn đã ẩn" kèm nút "Bỏ chặn"; danh sách chặn lưu `localStorage`, chỉ ở máy người chặn.
- [ ] Báo cáo: ghi `reports/{roomId}/{reporterUid}/{msgId}` (bản sao uid, tên, nội dung tin); không ai đọc được từ client; báo cáo lại cùng tin là no-op; báo xong hiện toast.
- [ ] Chủ phòng tắt chat: ghi `rooms/{roomId}/chatMuted/{uid} = true`; RTDB rules từ chối tin mới của người bị tắt; người bị tắt thấy ô nhập bị khoá kèm lý do; chủ phòng bật lại được.
- [ ] Rules test mới pass (`npm run test:rules`); `npm run test:web`, typecheck, lint, build, smoke + gameplay E2E pass.
- [ ] Chuỗi mới có trong `en` và `vi`.

**Assumptions:**
- Không có trang admin xem báo cáo; đọc qua Firebase console. Ghi vào Deploy todo sau này.
- Không cần Cloud Function: mọi thứ là rules + client.
- Chủ phòng không tự tắt chat mình; tắt chat không ẩn tin cũ.

---

### Task 1: RTDB rules cho báo cáo và tắt chat

**Files:**
- Modify: `database.rules.json`
- Modify: `functions/test/rules.test.ts`

**Logic:**
- `rooms/$roomId/chatMuted/$uid`: `.write` khi `auth.uid == root.child('rooms').child($roomId).child('meta/hostId').val()` và `$uid != auth.uid`; `.validate`: `newData.val() == true` (xoá = set null vẫn được vì validate không chạy khi xoá).
- `rooms/$roomId/chat/$msgId/.write` thêm điều kiện `!root.child('rooms').child($roomId).child('chatMuted').child(auth.uid).exists()`.
- `reports/$roomId/$reporterUid/$msgId`: `.read` false; `.write` khi `auth.uid == $reporterUid`, `!data.exists()`, là member của phòng, và `root.child('rooms').child($roomId).child('chat').child($msgId).exists()`; `.validate`: có `targetUid`, `targetName`, `body`, `ts`; `targetUid` == uid của tin đó, `body` == body của tin đó, `ts == now`, `targetUid != auth.uid`.

**Tests** (`rules.test.ts`, seed thêm `meta/hostId = 'alice'`, viết trước):
- `host can mute a member's chat` / `non-host cannot mute` / `host cannot mute themselves`
- `a muted member cannot post` (bob bị tắt, post fail) / `host can unmute` (xoá rồi post lại được)
- `member can report another member's message` / `report of a missing message is rejected` / `report with a body that differs from the message is rejected` / `reporting own message is rejected` / `the same report twice is rejected` / `nobody can read reports`
- Cổng: `npm run test:rules` (cần Java 21 trong PATH).

---

### Task 2: Client: chặn, báo cáo, tắt chat

**Files:**
- Create: `lib/chat-block.ts` -- `BlockedUser { uid: string; name: string }`; `readBlocked(): BlockedUser[]`, `writeBlocked(list)` (`localStorage['lc-blocked']`, try/catch, JSON hỏng -> `[]`); pure `isBlocked(list, uid)`, `addBlocked(list, user)` (không trùng), `removeBlocked(list, uid)` trả mảng mới.
- Create: `lib/chat-block.test.ts`
- Create: `lib/hooks/useBlockedUsers.ts` -- state + `block(user)`, `unblock(uid)`, đồng bộ qua sự kiện `storage` giữa các tab.
- Modify: `lib/hooks/useChat.ts` -- thêm `report(msg: ChatMsg): Promise<void>` (ghi `reports/...` với `ts: serverTimestamp()`), đọc `rooms/{roomId}/chatMuted` (onValue) trả `mutedUids: ReadonlySet<string>`; hàm `setMuted(uid, muted)` (set true / remove).
- Modify: `components/game/ChatPanel.tsx` -- menu cho tin người khác (nút `MoreHorizontal` của lucide, dropdown đơn giản tự làm hoặc dùng popover sẵn có nếu có trong `components/ui`; đóng khi bấm ngoài / Escape); tin bị chặn hiện placeholder + "Bỏ chặn"; nếu mình bị tắt chat: input + emote disabled, dòng giải thích. Cần biết `myId` và `isHost`: nhận qua props từ `SidePanel` (truyền từ `GameTable`).
- Modify: `components/game/SidePanel.tsx`, `components/game/GameTable.tsx` (truyền `myId`, `isHost`), `lib/i18n/en.ts`, `vi.ts`.

**Logic:**
- Báo cáo: lỗi `PERMISSION_DENIED` khi đã báo trước đó -> vẫn toast "Đã báo cáo" (idempotent với người dùng); lỗi khác -> toast lỗi.
- Đếm chưa đọc (SidePanel) không tính tin của người bị chặn.

**Tests** (`chat-block.test.ts`, viết trước):
- `addBlocked_New_Appends`, `addBlocked_Duplicate_NoChange`, `removeBlocked_RemovesUid`, `isBlocked_Listed_True`, `readBlocked_CorruptJson_ReturnsEmpty` (stub `localStorage`).
- Cổng: `npm run test:web`, typecheck, lint, build, smoke + gameplay E2E.
