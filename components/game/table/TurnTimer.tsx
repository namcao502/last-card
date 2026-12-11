import { TIMING } from '@/lib/constants';
import { useServerNow } from '../source/useServerNow';

/** Seconds left and the fraction of the fixed turn length, or null without a deadline. */
export function useTurnClock(deadline: number | null): { secs: number; pct: number } | null {
  const serverNow = useServerNow();
  if (!deadline) return null;
  const secs = Math.max(0, Math.ceil((deadline - serverNow) / 1000));
  // Fraction against the fixed turn length (TIMING.turnSeconds mirrors the server's TURN_MS).
  const pct = Math.max(0, Math.min(100, (secs / TIMING.turnSeconds) * 100));
  return { secs, pct };
}

/** Conic pie at the avatar's top-left: remaining fraction, red in the last seconds. Owns its own clock. */
export function PieTimer({ deadline }: { deadline: number | null }) {
  const clock = useTurnClock(deadline);
  if (!clock) return null;
  const warn = clock.secs <= TIMING.timerWarnSeconds;
  const fill = warn ? 'var(--color-lc-red)' : 'var(--color-lc-ink)';
  return (
    <span
      role="timer"
      aria-label={`${clock.secs} seconds left`}
      className="absolute -left-2.5 -top-1.5 z-10 h-6 w-6 rounded-full shadow-[0_0_0_2px_var(--color-lc-ivory),var(--paper-lift)]"
      style={{ background: `conic-gradient(${fill} ${clock.pct}%, var(--color-lc-ivory) 0)` }}
    />
  );
}
