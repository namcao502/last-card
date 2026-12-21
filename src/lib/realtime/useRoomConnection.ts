import { useEffect, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../auth-context';
import { RoomConnection, type ConnectionStatus } from './client';
import { getIdToken } from './api';

// Release closes the socket after a short grace so React remounts and the join -> dialog hand-off reuse it.
const CLOSE_GRACE_MS = 3000;

interface Entry { conn: RoomConnection; refs: number; closeTimer: ReturnType<typeof setTimeout> | null }
const cache = new Map<string, Entry>();

/** Ref-counted shared connection for a room code. Pair every acquire with one release. */
export function acquireConnection(code: string): RoomConnection {
  const key = code.toUpperCase();
  let entry = cache.get(key);
  // A finished connection (room deleted, auth refused) is never reused: the code may be live again.
  if (entry && entry.refs === 0 && (entry.conn.status === 'deleted' || entry.conn.status === 'unauthorized')) {
    if (entry.closeTimer !== null) clearTimeout(entry.closeTimer);
    entry.conn.dispose();
    entry = undefined;
  }
  if (!entry) {
    entry = { conn: new RoomConnection({ code: key, getToken: getIdToken }), refs: 0, closeTimer: null };
    cache.set(key, entry);
  }
  if (entry.closeTimer !== null) { clearTimeout(entry.closeTimer); entry.closeTimer = null; }
  entry.refs += 1;
  return entry.conn;
}

export function releaseConnection(code: string): void {
  const key = code.toUpperCase();
  const entry = cache.get(key);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs > 0) return;
  entry.closeTimer = setTimeout(() => {
    if (cache.get(key) === entry) cache.delete(key);
    entry.conn.dispose();
  }, CLOSE_GRACE_MS);
}

/** Run `task` on a connection that stays acquired until it settles (used by the one-shot callables). */
export async function withConnection<T>(code: string, task: (conn: RoomConnection) => Promise<T>): Promise<T> {
  const conn = acquireConnection(code);
  try { return await task(conn); } finally { releaseConnection(code); }
}

/** The shared connection for a room while signed in; null with no room or no user. */
export function useRoomConnection(roomId: string | null): RoomConnection | null {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [conn, setConn] = useState<RoomConnection | null>(null);
  useEffect(() => {
    if (!roomId || !uid) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publish the acquired connection to the component
    setConn(acquireConnection(roomId));
    return () => { setConn(null); releaseConnection(roomId); };
  }, [roomId, uid]);
  return conn;
}

const noopSubscribe = (): (() => void) => () => {};

/** Read a stable (referentially unchanged until it changes) value off a connection; `fallback` when none. */
export function useConnectionValue<T>(conn: RoomConnection | null, select: (c: RoomConnection) => T, fallback: T): T {
  return useSyncExternalStore(
    conn ? conn.subscribe : noopSubscribe,
    () => (conn ? select(conn) : fallback),
  );
}

/** Connection status for a room; 'connecting' until the shared connection exists. */
export function useConnectionStatus(roomId: string | null): ConnectionStatus {
  const conn = useRoomConnection(roomId);
  return useConnectionValue<ConnectionStatus>(conn, (c) => c.status, 'connecting');
}
