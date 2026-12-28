import { useLayoutEffect, useRef } from 'react';
import { useT } from '@/lib/i18n/context';
import { TIMING } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useServerNow } from '../source/useServerNow';
import { boxOf, type Box } from './fx-place';
import { clockFlight } from './logic/clock-flight';

/** Seconds left and the fraction of the fixed turn length, or null without a deadline. */
export function useTurnClock(deadline: number | null): { secs: number; pct: number } | null {
  const serverNow = useServerNow();
  if (!deadline) return null;
  // The clock ticks every half second, so a fresh deadline can look a moment longer than the turn.
  const secs = Math.max(0, Math.min(TIMING.turnSeconds, Math.ceil((deadline - serverNow) / 1000)));
  // Fraction against the fixed turn length (TIMING.turnSeconds mirrors the server's TURN_MS).
  const pct = Math.max(0, Math.min(100, (secs / TIMING.turnSeconds) * 100));
  return { secs, pct };
}

/** A clock that left its seat longer ago than this does not fly (a new game, a pause). */
const HANDOVER_MS = 1500;
const FLIGHT_MS = 480;
/** Where the table's one clock was last seen, so the next seat can pick it up from there. */
const lastSeen: { box: Box | null; at: number } = { box: null, at: 0 };

/** Makes the clock fly in from the seat that had it: it mounts at its new seat and plays the trip as a transform. */
function useClockFlight() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const here = boxOf(el);
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = Date.now() - lastSeen.at < HANDOVER_MS ? lastSeen.box : null;
    // The table is scaled to the screen, so screen distances shrink back to the element's own px.
    const scale = here && el.offsetWidth ? here.size / Math.max(el.offsetWidth, el.offsetHeight) : 1;
    const flight = from && here && !reduced && typeof el.animate === 'function'
      ? el.animate(clockFlight(from, here, scale), { duration: FLIGHT_MS, easing: 'ease-in-out' }) : null;
    return () => {
      lastSeen.box = boxOf(el);   // measured mid-flight too, so a quick turn carries on from there
      lastSeen.at = Date.now();
      flight?.cancel();
    };
  }, []);
  return ref;
}

/**
 * The table's one alarm clock, worn by whoever is on turn: it flies over from the previous player. Shows the seconds
 * left (red and ringing at the end), or a sweeping hand when the turn has no deadline (practice bots).
 */
export function TurnClock({ deadline }: { deadline: number | null }) {
  const t = useT();
  const ref = useClockFlight();
  const clock = useTurnClock(deadline);
  const warn = clock !== null && clock.secs <= TIMING.timerWarnSeconds;
  const fill = warn ? 'var(--color-lc-red)' : 'var(--color-lc-ink)';
  return (
    <span
      ref={ref}
      data-testid="turn-clock"
      {...(clock ? { role: 'timer', 'aria-label': t.game.secondsLeft(clock.secs) } : { 'aria-hidden': true })}
      className="pointer-events-none absolute -left-4 -top-5 z-40 h-9 w-9 sm:-left-5 sm:-top-4 sm:h-[42px] sm:w-[42px]"
    >
      <span className={cn('relative grid h-full w-full place-items-center', warn && 'clock-ring')}>
        {/* Bells and feet, behind the face. */}
        <i aria-hidden className="absolute -top-[3px] left-0 h-[13px] w-[13px] rounded-full border-2 border-lc-ink bg-[var(--frame2)]" />
        <i aria-hidden className="absolute -top-[3px] right-0 h-[13px] w-[13px] rounded-full border-2 border-lc-ink bg-[var(--frame2)]" />
        <i aria-hidden className="absolute -bottom-[2px] left-[5px] h-2 w-[4px] rotate-[35deg] rounded-full bg-lc-ink" />
        <i aria-hidden className="absolute -bottom-[2px] right-[5px] h-2 w-[4px] -rotate-[35deg] rounded-full bg-lc-ink" />
        <span
          className="relative grid h-full w-full place-items-center rounded-full border-2 border-lc-ink shadow-[inset_0_0_0_2px_var(--frame2),var(--paper-lift)]"
          style={{ background: clock ? `conic-gradient(${fill} ${clock.pct}%, var(--color-lc-ivory) 0)` : 'var(--color-lc-ivory)' }}
        >
          {clock ? (
            // Ink disc keeps the number readable however empty the pie is.
            <span aria-hidden className={cn('grid h-[22px] w-[22px] place-items-center rounded-full text-[13px] font-bold leading-none text-lc-ivory sm:h-[26px] sm:w-[26px] sm:text-[15px]', warn ? 'bg-lc-red' : 'bg-lc-ink')}>
              {clock.secs}
            </span>
          ) : (
            <i className="clock-hand absolute bottom-1/2 left-1/2 h-[34%] w-[3px] -translate-x-1/2 rounded-full bg-lc-ink" />
          )}
        </span>
      </span>
    </span>
  );
}
