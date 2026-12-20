import { useMemo } from 'react';
import type { ChatMsg } from '@last-card/protocol';
import { useRoomConnection, useConnectionValue } from '../realtime/useRoomConnection';

export type { ChatMsg };

const NO_MESSAGES: readonly ChatMsg[] = [];

/** The server posts under the sender's seat name, so no name is passed. */
export function useChat(roomId: string | null) {
  const conn = useRoomConnection(roomId);
  const messages = useConnectionValue(conn, (c) => c.messages, NO_MESSAGES);
  const state = useConnectionValue(conn, (c) => c.state, null);
  const muted = state?.chatMuted;
  const mutedUids = useMemo<ReadonlySet<string>>(() => new Set(muted ?? []), [muted]);

  const send = (kind: 'text' | 'emote', body: string): Promise<void> => {
    if (!conn || !body.trim()) return Promise.resolve();
    return conn.action('chat', { kind, body: body.slice(0, 280) });
  };
  const report = (msg: ChatMsg): Promise<void> => (conn ? conn.action('report', { messageId: msg.id }) : Promise.resolve());
  /** Host only: the server rejects anyone else. */
  const setMuted = (uid: string, isMuted: boolean): Promise<void> =>
    (conn ? conn.action('setChatMuted', { uid, muted: isMuted }) : Promise.resolve());

  return { messages, send, report, mutedUids, setMuted };
}
