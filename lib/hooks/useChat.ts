import { useEffect, useState } from 'react';
import { onChildAdded, onValue, push, ref, query, limitToLast, remove, serverTimestamp, set, update } from 'firebase/database';
import { rtdb } from '../firebase/db';
import { useAuth } from '../auth';

export interface ChatMsg { id: string; uid: string; name: string; kind: 'text' | 'emote'; body: string; ts: number }

/** `senderName` must be the sender's seat name: the RTDB rules reject any other name. */
export function useChat(roomId: string | null, senderName: string) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [mutedUids, setMutedUids] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!roomId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset messages when switching rooms before re-subscribing
    setMessages([]);
    const q = query(ref(rtdb, `rooms/${roomId}/chat`), limitToLast(50));
    const u = onChildAdded(q, (s) => setMessages(m => [...m, { id: s.key!, ...(s.val() as Omit<ChatMsg, 'id'>) }]));
    return () => u();
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return;
    const u = onValue(ref(rtdb, `rooms/${roomId}/chatMuted`), (s) => {
      setMutedUids(new Set(s.exists() ? Object.keys(s.val() as Record<string, unknown>) : []));
    });
    return () => u();
  }, [roomId]);

  // The message and the sender's rate stamp go in ONE update: the rules allow a message only when
  // chatRate/{uid} is stamped with the same server time, at most once per second.
  const send = (kind: 'text' | 'emote', body: string): Promise<void> => {
    if (!user || !roomId || !body.trim()) return Promise.resolve();
    const msgId = push(ref(rtdb, `rooms/${roomId}/chat`)).key!;
    return update(ref(rtdb, `rooms/${roomId}`), {
      [`chat/${msgId}`]: { uid: user.uid, name: senderName, kind, body: body.slice(0, 280), ts: serverTimestamp() },
      [`chatRate/${user.uid}`]: serverTimestamp(),
    });
  };

  // The rules reject a second report of the same message (PERMISSION_DENIED): callers treat that as done.
  const report = (msg: ChatMsg): Promise<void> => {
    if (!user || !roomId) return Promise.resolve();
    return set(ref(rtdb, `reports/${roomId}/${user.uid}/${msg.id}`),
      { targetUid: msg.uid, targetName: msg.name, body: msg.body, ts: serverTimestamp() });
  };

  /** Host only: the rules reject anyone else. Muting stores `true`, unmuting removes the entry. */
  const setMuted = (uid: string, muted: boolean): Promise<void> => {
    if (!roomId) return Promise.resolve();
    const r = ref(rtdb, `rooms/${roomId}/chatMuted/${uid}`);
    return muted ? set(r, true) : remove(r);
  };
  return { messages, send, report, mutedUids, setMuted };
}
