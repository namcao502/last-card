import { useState } from 'react';
import { toast } from 'sonner';
import type { RoomMeta, SeatRow } from '@/lib/hooks/useRoom';
import { useGameSource } from './source/GameSource';
import { useT } from '@/lib/i18n/context';
import { translateServerError } from '@/lib/server-errors';
import { cn } from '@/lib/utils';
import { ResultStats } from './ResultStats';
import { UnlockedAchievements } from './UnlockedAchievements';
import { PlayerAvatar } from './PlayerAvatar';
import { panelButton, panelCancelButton } from './table/buttons';
import { PlayerBadge } from '@/components/achievements/PlayerBadge';

interface VictoryOverlayProps {
  meta: RoomMeta;
  seats: SeatRow[];
  winnerId: string | null;
  /** The time limit ended the game (RD24). */
  timeUp?: boolean;
}

/** End-of-game screen: winner, everyone's remaining cards, and the primary (back to lobby / again) button. */
export function VictoryOverlay({ meta, seats, winnerId, timeUp = false }: VictoryOverlayProps) {
  const t = useT();
  const { roundEnd, myId } = useGameSource();
  const [busy, setBusy] = useState(false);

  if (meta.phase !== 'gameOver') return null;

  const winner = seats.find((s) => s.id === winnerId);
  // Knocked-out players hold no cards (their hand went back to the pile), so they rank last by status; the winner of a tie on cards ranks first.
  const standings = [...seats].sort((a, b) => Number(a.status === 'out') - Number(b.status === 'out') || Number(b.id === winnerId) - Number(a.id === winnerId) || a.handCount - b.handCount);
  const othersStillIn = seats.some((s) => s.id !== winnerId && s.status === 'active' && !s.isAudience);
  const myUnlocked = meta.unlocked?.[myId];
  const newGame = roundEnd.newGame;
  const startNewGame = async () => {
    if (!newGame) return;
    setBusy(true);
    try {
      await newGame();
    } catch (e) {
      // Usually too few players left: the room is back in the lobby, where the host can add bots.
      toast.error(translateServerError(e, t) || t.roundEnd.newGameError);
      setBusy(false);
    }
  };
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
      className="fixed inset-0 z-50 grid grid-cols-[minmax(0,1fr)] place-items-center overflow-y-auto p-4"
      style={{ background: 'var(--paper-grain), var(--frame)' }}
    >
      <div className="victory-rise flex w-full max-w-sm flex-col items-center pt-14">
        {/* Ivory paper sheet, like the table's notice cards; the winner's avatar sits on its top edge. */}
        <div
          className="relative flex w-full flex-col items-center rounded-2xl border-[3px] border-lc-ink bg-lc-ivory px-5 pb-5 pt-20 text-center text-lc-ink"
          style={{ backgroundImage: 'var(--paper-grain)', boxShadow: 'var(--paper-lift)' }}
        >
          <div className="absolute -top-14 left-1/2 -translate-x-1/2">
            <Stars />
            {winner && (
              <PlayerAvatar
                id={winner.id}
                name={winner.name}
                photoUrl={winner.photoUrl}
                className="h-[120px] w-[120px] border-[5px] border-[var(--frame2)] shadow-[var(--paper-lift)]"
              />
            )}
          </div>
          <h2 className="mt-3 font-heading text-[30px] font-black leading-tight tracking-[-0.01em] sm:text-[34px]">
            {!winner ? t.roundEnd.winnerDecided : winner.id === myId ? t.roundEnd.victory : t.roundEnd.wins(winner.name)}
          </h2>
          {winner && (
            <p className="mt-1 text-sm text-lc-ink/70">
              {timeUp ? t.roundEnd.timeUp : winner.handCount === 0 ? t.roundEnd.emptiedHand : othersStillIn ? t.roundEnd.fewestCards : t.roundEnd.lastStanding}
            </p>
          )}

          {meta.myResult && <ResultStats result={meta.myResult} />}
          {myUnlocked && <UnlockedAchievements ids={myUnlocked} />}

          <p className="mt-5 self-start font-heading text-xs font-bold uppercase tracking-[0.12em] text-lc-ink/60">{t.roundEnd.results}</p>
          <ol className="mt-1.5 flex w-full flex-col gap-1">
            {standings.map((s, i) => {
              const isWinner = s.id === winnerId;
              const isMe = s.id === myId;
              const unlocked = meta.unlocked?.[s.id];
              return (
                <li
                  key={s.id}
                  data-me={isMe || undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-left',
                    isWinner && 'shadow-[inset_0_0_0_2px_var(--frame2)]',
                    isMe && 'bg-[var(--frame2)]/35',
                  )}
                >
                  <span className="w-5 text-center font-heading text-lg font-black tabular-nums text-lc-ink/60">{i + 1}</span>
                  <PlayerAvatar id={s.id} name={s.name} photoUrl={s.photoUrl} className="h-9 w-9 border-2 border-lc-ink/15" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{s.name}</span>
                      {isMe && <span className="shrink-0 text-sm font-normal text-lc-ink/70">{t.game.you}</span>}
                      {s.badge && <PlayerBadge id={s.badge} />}
                    </span>
                    {unlocked && (
                      <span data-testid="standing-unlocked" className="block text-xs text-lc-ink/70">
                        {t.achievements.standing(unlocked.map((id) => t.achievements.items[id].name).join(', '))}
                      </span>
                    )}
                  </span>
                  <span className={`text-sm font-semibold tabular-nums ${s.status === 'out' ? 'text-lc-red' : 'text-lc-ink/70'}`}>
                    {s.status === 'out' ? t.roundEnd.out : t.roundEnd.cards(s.handCount)}
                  </span>
                </li>
              );
            })}
          </ol>

          <button type="button" disabled={busy} onClick={newGame ? startNewGame : backToLobby} className={cn(panelButton, 'mt-5 h-12 w-full text-lg')}>
            {newGame ? t.roundEnd.newGame : roundEnd.primaryLabel}
          </button>
          {newGame && (
            <button type="button" disabled={busy} onClick={backToLobby} className={cn(panelCancelButton, 'mt-2 w-full')}>
              {roundEnd.primaryLabel}
            </button>
          )}
          <button type="button" disabled={busy} onClick={roundEnd.onHome} className="mt-2 min-h-11 px-4 text-sm font-semibold text-lc-ink/75 underline-offset-4 hover:text-lc-ink hover:underline">
            {t.common.backToHome}
          </button>
        </div>
      </div>
    </div>
  );
}

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.2 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z';

/** Three paper stars fanned over the winner's avatar, the middle one bigger. */
function Stars() {
  return (
    <div aria-hidden className="absolute -top-9 left-1/2 flex -translate-x-1/2 items-end justify-center gap-1">
      {[34, 50, 34].map((size, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} className={i === 1 ? '' : 'mb-1'}>
          <path d={STAR} fill="var(--frame2)" stroke="var(--color-lc-ivory)" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}
