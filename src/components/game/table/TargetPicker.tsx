import type { Card } from '@last-card/engine';
import { cardInfo } from '@/lib/cards/info';
import { useT } from '@/lib/i18n/context';
import type { SeatRow } from '@/lib/hooks/useRoom';
import { GameCard } from '../GameCard';
import { PlayerAvatar } from '../PlayerAvatar';
import { Picker } from './primitives';

interface TargetPickerProps {
  /** The card whose effect lands on the chosen player (the copied card for a recycle). */
  card: Card;
  opponents: SeatRow[];
  onPick: (id: string) => void;
}

/** Who a targeted card (Eye, Swap, Steal, Gift, Duel) hits: one tile per opponent with avatar and hand size. */
export function TargetPicker({ card, opponents, onPick }: TargetPickerProps) {
  const t = useT();
  const info = cardInfo(card, t);
  return (
    <Picker title={t.game.targetFor(info.name)} subtitle={info.effect} icon={<GameCard card={card} small />}>
      <div className="grid gap-2 sm:grid-cols-2">
        {opponents.map((o) => (
          <button
            key={o.id}
            type="button"
            data-testid="target-option"
            // Steal may not take a player's last card (engine 'stealLastCard').
            disabled={card.kind === 'steal' && o.handCount < 2}
            onClick={() => onPick(o.id)}
            className="flex min-h-14 items-center gap-3 rounded-xl border-2 border-lc-ink/15 bg-white/70 px-3 py-2 text-left transition-colors hover:border-[var(--frame2)] hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-lc-ink/15 disabled:hover:bg-white/70"
          >
            <PlayerAvatar id={o.id} name={o.name} photoUrl={o.photoUrl} className="h-11 w-11 shrink-0 ring-2 ring-[var(--frame2)]" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-semibold">{o.name}</span>
                {o.isBot && <em className="rounded-[3px] bg-lc-ink px-1 text-[9px] font-bold not-italic tracking-[.08em] text-lc-ivory">BOT</em>}
              </span>
              <span className="block text-sm text-lc-ink/70">{t.game.cardsCount(o.handCount)}</span>
            </span>
          </button>
        ))}
      </div>
    </Picker>
  );
}
