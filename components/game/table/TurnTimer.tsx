import { cn } from '@/lib/utils';
import { TIMING } from '@/lib/constants';
import { useServerNow } from '@/lib/hooks/useServerNow';

interface TurnTimerProps {
  deadline: number | null;   // pub.turnDeadline while the phase is actionable, else null
}

/** Seconds left and the fraction of the fixed turn length, or null without a deadline. */
function useTurnClock(deadline: number | null): { secs: number; pct: number } | null {
  const serverNow = useServerNow();
  if (!deadline) return null;
  const secs = Math.max(0, Math.ceil((deadline - serverNow) / 1000));
  // Bar fraction against the fixed turn length (TIMING.turnSeconds mirrors the server's TURN_MS).
  const pct = Math.max(0, Math.min(100, (secs / TIMING.turnSeconds) * 100));
  return { secs, pct };
}

/** The "Ns" pill in the top bar. Owns its own 500ms clock so the table does not re-render. */
export function TurnTimerPill({ deadline }: TurnTimerProps) {
  const clock = useTurnClock(deadline);
  if (!clock) return null;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${clock.secs <= TIMING.timerWarnSeconds ? 'bg-lc-red text-white' : 'bg-muted'}`}
      aria-label={`${clock.secs} seconds left`}
    >
      {clock.secs}s
    </span>
  );
}

/** The strip under the "Your turn" banner (parent must be `relative`). */
export function TurnTimerBar({ deadline }: TurnTimerProps) {
  const clock = useTurnClock(deadline);
  if (!clock) return null;
  return (
    <div
      className={cn('absolute bottom-0 left-0 h-1 transition-all duration-500', clock.secs <= TIMING.timerWarnSeconds ? 'bg-lc-red' : 'bg-lc-ink/40')}
      style={{ width: `${clock.pct}%` }}
    />
  );
}
