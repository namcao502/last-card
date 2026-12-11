import { useState } from 'react';
import { toast } from 'sonner';
import type { RoomMeta, SeatRow } from '@/lib/hooks/useRoom';
import { useGameSource } from './source/GameSource';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/context';
import { translateServerError } from '@/lib/server-errors';
import { avatarFor } from './table/layout';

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
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
    >
      <div className="victory-rise max-h-full w-full max-w-md overflow-y-auto text-center text-[var(--ink)]">
        <div aria-hidden className="text-[34px] tracking-[6px] text-[var(--frame2)]">★ ★ ★</div>
        {winner && (
          <div
            aria-hidden
            className="mx-auto grid h-[140px] w-[140px] place-items-center rounded-full border-4 border-[var(--frame2)] bg-white text-[72px]"
          >
            {avatarFor(winner.id, winner.isBot)}
          </div>
        )}
        <h2 className="mt-2.5 inline-block rounded-xl border-4 border-[var(--frame2)] bg-[var(--frame)] px-6 py-1.5 text-[28px] font-black text-white">
          {t.roundEnd.victory}
        </h2>
        <p className="mt-2 text-lg font-extrabold text-[var(--frame2)]">
          {winner ? t.roundEnd.wins(winner.name) : t.roundEnd.winnerDecided}
        </p>
        <ul className="mt-4 flex flex-wrap justify-center gap-3">
          {standings.map((s) => (
            <li key={s.id} className="flex w-20 flex-col items-center gap-0.5 text-xs font-bold">
              <span aria-hidden className="grid h-[46px] w-[46px] place-items-center rounded-full border-[3px] border-[var(--frame2)] bg-white text-[22px]">
                {avatarFor(s.id, s.isBot)}
              </span>
              <span className="max-w-full truncate">{s.name}</span>
              <span className="font-semibold opacity-80">
                {s.status === 'out' ? t.roundEnd.out : t.roundEnd.cards(s.handCount)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-center">
          <Button size="lg" disabled={busy} onClick={backToLobby} className="rounded-full border-[3px] border-white bg-[var(--frame2)] px-8 text-lg font-black text-[#2a1d2a] hover:bg-[var(--frame2)] hover:brightness-110">
            {roundEnd.primaryLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
