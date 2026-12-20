import { useEffect, useState } from 'react';
import { TIMING } from '@/lib/constants';
import { useGameSource } from './GameSource';

/** Server-aligned wall clock in ms, ticking ~twice a second; the offset comes from the game source. */
export function useServerNow(): number {
  const { clockOffsetMs } = useGameSource();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), TIMING.serverTickMs);
    return () => clearInterval(t);
  }, []);
  return now + clockOffsetMs;
}
