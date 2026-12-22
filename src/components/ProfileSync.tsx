import { useEffect, useRef } from 'react';
import { useAuth } from '@/lib/auth-context';

/** Pulls the signed-in account's profile once per sign-in. Renders nothing; the sync code loads on demand. */
export function ProfileSync() {
  const { user, nickname, setNickname } = useAuth();
  const uid = user?.uid ?? null;
  const syncedFor = useRef<string | null>(null);
  // Latest values without re-running the effect on every nickname keystroke.
  const latest = useRef({ nickname, setNickname, accountName: user?.displayName ?? '' });
  useEffect(() => { latest.current = { nickname, setNickname, accountName: user?.displayName ?? '' }; });

  useEffect(() => {
    if (!uid || syncedFor.current === uid) return;
    syncedFor.current = uid;
    import('@/lib/profile-sync')
      .then(({ syncProfile }) => syncProfile(latest.current.nickname, latest.current.accountName, (n) => latest.current.setNickname(n)))
      .catch((e: unknown) => {
        // Offline or the API is down: this device's settings stay in use; the next sign-in retries.
        console.error('Profile sync failed', e);
        syncedFor.current = null;
      });
  }, [uid]);
  return null;
}
