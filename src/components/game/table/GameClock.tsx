import { useEffect, useRef } from 'react';
import { Hourglass } from 'lucide-react';
import { useT } from '@/lib/i18n/context';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { useServerNow } from '../source/useServerNow';

/** The clock turns red and says how the game ends from this many seconds down. */
export const LAST_CALL_SECONDS = 60;

/** Time left in a game with a time limit (RD24). Owns its own tick, so the table does not re-render with it. */
export function GameClock({ endsAt }: { endsAt: number }) {
  const t = useT();
  const secs = Math.max(0, Math.ceil((endsAt - useServerNow()) / 1000));
  const lastCall = secs <= LAST_CALL_SECONDS;
  const wasLastCall = useRef(lastCall);
  useEffect(() => {
    if (lastCall && !wasLastCall.current) playSound('skip');
    wasLastCall.current = lastCall;
  }, [lastCall]);
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <div
      role="timer"
      aria-label={t.game.timeLeft(time)}
      data-testid="game-clock"
      data-last-call={lastCall}
      className={cn(
        'pointer-events-none absolute left-3 top-16 z-30 flex max-w-28 flex-wrap items-center gap-x-1.5 sm:max-w-40 sm:flex-nowrap rounded-lg px-2 py-1 text-sm font-bold leading-tight',
        lastCall ? 'bg-lc-red text-lc-ivory' : 'bg-lc-ivory text-lc-ink',
      )}
      style={{ boxShadow: 'var(--paper-lift)' }}
    >
      <Hourglass aria-hidden className="h-4 w-4 shrink-0" />
      <span className="tabular-nums">{time}</span>
      {lastCall && <span role="status" className="text-xs">{t.game.timeLastCall}</span>}
    </div>
  );
}
