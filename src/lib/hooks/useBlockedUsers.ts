import { useCallback, useEffect, useState } from 'react';
import {
  BLOCKED_STORAGE_KEY, addBlocked, readBlocked, removeBlocked, writeBlocked, type BlockedUser,
} from '../chat-block';

/** The device's chat block list, kept in sync across tabs through the `storage` event. */
export function useBlockedUsers() {
  const [blocked, setBlocked] = useState<BlockedUser[]>(readBlocked);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === BLOCKED_STORAGE_KEY || e.key === null) setBlocked(readBlocked());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const block = useCallback((user: BlockedUser) => {
    const next = addBlocked(readBlocked(), user);
    writeBlocked(next);
    setBlocked(next);
  }, []);

  const unblock = useCallback((uid: string) => {
    const next = removeBlocked(readBlocked(), uid);
    writeBlocked(next);
    setBlocked(next);
  }, []);

  return { blocked, block, unblock };
}
