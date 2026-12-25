import { useT } from '@/lib/i18n/context';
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
  const t = useT();
  const clock = useTurnClock(deadline);
  if (!clock) return null;
  const warn = clock.secs <= TIMING.timerWarnSeconds;
  const fill = warn ? 'var(--color-lc-red)' : 'var(--color-lc-ink)';
  return (
    <span
      role="timer"
      aria-label={t.game.secondsLeft(clock.secs)}
      className="absolute -left-3 -top-2 z-10 grid h-[30px] w-[30px] place-items-center rounded-full shadow-[0_0_0_3px_var(--color-lc-ivory),var(--paper-lift)] sm:h-[34px] sm:w-[34px]"
      style={{ background: `conic-gradient(${fill} ${clock.pct}%, var(--color-lc-ivory) 0)` }}
    >
      {/* Ink disc keeps the number readable however empty the pie is. */}
      <span aria-hidden className="grid h-[18px] w-[18px] place-items-center rounded-full bg-lc-ink text-[11px] font-bold leading-none text-lc-ivory sm:h-5 sm:w-5">
        {clock.secs}
      </span>
    </span>
  );
}
