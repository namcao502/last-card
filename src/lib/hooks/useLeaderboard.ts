import { useEffect, useState } from 'react';
import type { LeaderboardEntry } from '@last-card/protocol';
import { useAuth } from '../auth-context';
import { getLeaderboard } from '../realtime/api';

export type LeaderboardStatus = 'signedOut' | 'loading' | 'ready' | 'error';

/** One fetch per signed-in user (the board only changes when a game ends). */
export function useLeaderboard(): { status: LeaderboardStatus; rows: LeaderboardEntry[] } {
  const { user, ready } = useAuth();
  const uid = user?.uid ?? null;
  const [result, setResult] = useState<{ uid: string; rows: LeaderboardEntry[] | null } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getLeaderboard()
      .then((rows) => { if (!cancelled) setResult({ uid, rows }); })
      .catch(() => { if (!cancelled) setResult({ uid, rows: null }); });
    return () => { cancelled = true; };
  }, [uid]);
  if (!uid) return { status: ready ? 'signedOut' : 'loading', rows: [] };
  // A result for another account (sign-out and back in) is stale.
  if (!result || result.uid !== uid) return { status: 'loading', rows: [] };
  return result.rows ? { status: 'ready', rows: result.rows } : { status: 'error', rows: [] };
}

/** Whole-percent win rate; 0 for a player with no games. */
export function winRate(entry: Pick<LeaderboardEntry, 'games' | 'wins'>): number {
  return entry.games === 0 ? 0 : Math.round((entry.wins / entry.games) * 100);
}
