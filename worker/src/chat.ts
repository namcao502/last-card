// Room chat, mute and report rules, enforced server-side.
import type { ChatMsg } from '@last-card/protocol';
import { ActionError } from './action-error';
import type { RoomStore } from './room-store';

export const CHAT_HISTORY = 50;
const CHAT_INTERVAL_MS = 1000;
const CHAT_MAX_LENGTH = 280;

/** Store and return a member's message under their seat name; one per second per sender. */
export function postChat(store: RoomStore, uid: string, kind: ChatMsg['kind'], rawBody: string, now: number): ChatMsg {
  if (!store.members()[uid]) throw new ActionError('You are not in this room', 'notInRoom');
  const name = store.seats()[uid]?.name;
  if (name === undefined) throw new ActionError('You are not in this room', 'notInRoom');
  if (store.chatMuted()[uid]) throw new ActionError('You are muted', 'muted');
  const body = rawBody.trim().slice(0, CHAT_MAX_LENGTH);
  if (body === '') throw new ActionError('Message is empty', 'messageEmpty');
  const rate = store.chatRate();
  if (now - (rate[uid] ?? 0) < CHAT_INTERVAL_MS) throw new ActionError('One message per second - slow down', 'chatRateLimit');
  const msg: ChatMsg = { id: `${now.toString(36)}-${crypto.randomUUID().slice(0, 8)}`, uid, name, kind, body, ts: now };
  store.putChatRate({ ...rate, [uid]: now });
  store.putChat([...store.chat(), msg].slice(-CHAT_HISTORY));
  return msg;
}

/** Record a member's report of someone else's message. A repeat report is accepted without a second record. */
export function reportChat(store: RoomStore, uid: string, messageId: string, roomCode: string, now: number): void {
  if (!store.members()[uid]) throw new ActionError('You are not in this room', 'notInRoom');
  const msg = store.chat().find((m) => m.id === messageId);
  if (!msg) throw new ActionError('Message not found', 'messageNotFound');
  if (msg.uid === uid) throw new ActionError('You cannot report your own message', 'cannotReportOwn');
  const key = `${uid}/${messageId}`;
  const reports = store.reports();
  if (reports[key]) return;
  store.putReports({ ...reports, [key]: { targetUid: msg.uid, targetName: msg.name, body: msg.body, ts: now } });
  // Reports are not readable by anyone in the app: the log line is how moderators see them.
  console.log(JSON.stringify({
    event: 'chat_report', roomCode, reporterUid: uid, targetUid: msg.uid, targetName: msg.name, body: msg.body, msgId: msg.id, ts: now,
  }));
}

/** Host only, never self. Muting stores `true`, unmuting removes the entry. */
export function setChatMuted(store: RoomStore, uid: string, target: string, muted: boolean): void {
  const meta = store.meta();
  if (!meta || meta.hostId !== uid) throw new ActionError('Only the host may mute', 'onlyHostMute');
  if (target === uid) throw new ActionError('You cannot mute yourself', 'cannotMuteSelf');
  const rest = Object.fromEntries(Object.entries(store.chatMuted()).filter(([id]) => id !== target));
  store.putChatMuted(muted ? { ...rest, [target]: true } : rest);
}
