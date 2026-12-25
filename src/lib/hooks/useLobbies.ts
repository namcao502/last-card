import { useEffect, useState } from 'react';
import type { LobbyRoom } from '@last-card/protocol';
import { useAuth } from '../auth-context';
import { listLobbies } from '../realtime/api';

export type { LobbyRoom };

const POLL_MS = 5000;

/** Poll the public room index (no push channel); returns rooms (lobby + in-progress), newest first. */
export function useLobbies(pollMs: number = POLL_MS) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [rooms, setRooms] = useState<LobbyRoom[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const load = async (): Promise<void> => {
      try {
        const list = await listLobbies();
        if (!cancelled) setRooms([...list].sort((a, b) => b.createdAt - a.createdAt));
      } catch { /* keep the last list; the next poll retries */ }
      if (!cancelled) setLoading(false);
    };
    void load();
    const id = setInterval(() => { if (!document.hidden) void load(); }, pollMs);
    return () => { cancelled = true; clearInterval(id); };
  }, [uid, pollMs]);
  return { rooms, loading };
}
