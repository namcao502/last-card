import { useState } from 'react';
import { toast } from 'sonner';
import type { RoomMeta, SeatRow } from '@/lib/hooks/useRoom';
import { useGameSource } from './source/GameSource';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/context';
import { translateServerError } from '@/lib/server-errors';
import { PlayerAvatar } from './PlayerAvatar';

interface VictoryOverlayProps {
  meta: RoomMeta;
  seats: SeatRow[];
  winnerId: string | null;
}

/** End-of-game screen: winner, everyone's remaining cards, and the primary (back to lobby / again) button. */
export function VictoryOverlay({ meta, seats, winnerId }: VictoryOverlayProps) {
  const t = useT();
  const { roundEnd } = useGameSource();
  const [busy, setBusy] = useState(false);

  if (meta.phase !== 'gameOver') return null;

  const winner = seats.find((s) => s.id === winnerId);
  const standings = [...seats].sort((a, b) => a.handCount - b.handCount);
  const backToLobby = async () => {
    setBusy(true);
    try {
      await roundEnd.onPrimary();
    } catch (e) {
      toast.error(translateServerError(e, t) || t.roundEnd.returnError);
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.roundEnd.gameOver}
      className="fixed inset-0 z-50 grid place-items-center p-4"
      style={{ background: 'var(--paper-grain), var(--frame)' }}
    >
      <div className="victory-rise flex max-h-full w-full max-w-md flex-col items-center overflow-y-auto text-center text-lc-ivory">
        <Stars />
        {winner && (
          <PlayerAvatar
            id={winner.id}
            name={winner.name}
            photoUrl={winner.photoUrl}
            className="mx-auto h-[140px] w-[140px] border-[5px] border-lc-ivory shadow-[var(--paper-lift)]"
          />
        )}
        <h2 className="relative isolate mt-4 px-10 py-2 font-serif text-[28px] font-black text-lc-ivory sm:text-[32px]">
          <span aria-hidden className="absolute -left-5 top-3 -z-10 h-full w-12 bg-black/35 [clip-path:polygon(0_0,100%_0,100%_100%,0_100%,35%_50%)]" />
          <span aria-hidden className="absolute -right-5 top-3 -z-10 h-full w-12 bg-black/35 [clip-path:polygon(0_0,100%_0,65%_50%,100%_100%,0_100%)]" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-black/55 shadow-[var(--paper-lift)]" />
          {winner ? t.roundEnd.wins(winner.name) : t.roundEnd.winnerDecided}
        </h2>
        <p className="mt-5 font-serif text-sm font-bold uppercase tracking-[0.12em] text-lc-ivory/80">{t.roundEnd.nextRound}</p>
        <ul className="mt-2 flex flex-wrap justify-center gap-3">
          {standings.map((s) => (
            <li key={s.id} className="flex w-20 flex-col items-center gap-0.5 text-xs font-bold">
              <PlayerAvatar id={s.id} name={s.name} photoUrl={s.photoUrl} className="h-[46px] w-[46px] border-[3px] border-lc-ivory" />
              <span className="max-w-full truncate">{s.name}</span>
              <span className="font-semibold opacity-80">
                {s.status === 'out' ? t.roundEnd.out : t.roundEnd.cards(s.handCount)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-center">
          <Button size="lg" disabled={busy} onClick={backToLobby} className="rounded-full border-[3px] border-lc-ivory bg-[var(--frame2)] px-8 font-serif text-lg font-black text-lc-ink shadow-[var(--paper-lift)] hover:bg-[var(--frame2)] hover:brightness-110">
            {roundEnd.primaryLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.2 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z';

/** Three paper stars, the middle one bigger. */
function Stars() {
  return (
    <div aria-hidden className="mb-2 flex items-end justify-center gap-2">
      {[48, 68, 48].map((size, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} className={i === 1 ? '' : 'mb-1'}>
          <path d={STAR} fill="var(--frame2)" stroke="var(--color-lc-ivory)" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}
