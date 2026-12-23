import { useEffect, useMemo, useState } from 'react';
import type { AchievementId, AchievementsResponse } from '@last-card/protocol';
import { useAuth } from '../auth-context';
import { getMyAchievements, saveBadge } from '../realtime/api';

export type AchievementsLoad = { status: 'loading' | 'error' } | { status: 'ready'; data: AchievementsResponse };
interface Achievements {
  load: AchievementsLoad;
  unlocked: ReadonlySet<AchievementId>;
  /** Saves the badge, then shows it; rejects when the server refuses. */
  setBadge: (badge: AchievementId | null) => Promise<void>;
}

/** The signed-in player's achievements, fetched once per account. */
export function useAchievements(): Achievements {
  const uid = useAuth().user?.uid ?? null;
  const [result, setResult] = useState<{ uid: string; load: AchievementsLoad } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getMyAchievements()
      .then((data) => { if (!cancelled) setResult({ uid, load: { status: 'ready', data } }); })
      .catch((e: unknown) => {
        console.error('Could not load achievements', e);
        if (!cancelled) setResult({ uid, load: { status: 'error' } });
      });
    return () => { cancelled = true; };
  }, [uid]);

  // A result for another account (sign-out and back in) is stale.
  const load: AchievementsLoad = result !== null && result.uid === uid ? result.load : { status: 'loading' };
  const items = load.status === 'ready' ? load.data.items : null;
  const unlocked = useMemo(() => new Set((items ?? []).filter((a) => a.unlockedAt !== null).map((a) => a.id)), [items]);
  const setBadge = async (requested: AchievementId | null): Promise<void> => {
    const { badge } = await saveBadge(requested);
    setResult((r) => (r?.uid === uid && r.load.status === 'ready' ? { ...r, load: { ...r.load, data: { ...r.load.data, badge } } } : r));
  };
  return { load, unlocked, setBadge };
}
