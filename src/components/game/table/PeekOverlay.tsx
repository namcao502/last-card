import { Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';
import type { SeatRow } from '@/lib/hooks/useRoom';
import type { Peek } from '@/lib/hooks/usePeek';
import { GameCard } from '../GameCard';
import { PlayerAvatar } from '../PlayerAvatar';
import { panelButton } from './buttons';
import { Overlay, Picker } from './primitives';
import { compareHand, seatName } from './logic/helpers';

interface PeekOverlayProps {
  peek: Peek;
  seats: SeatRow[];
  onClose: () => void;
}

/** More cards than this and the panel widens, so a long hand fits without scrolling on a computer. */
const WIDE_FROM = 10;

/** Eye reveal (RD15): the target's hand at full card size, sorted like my own, seen only by me. */
export function PeekOverlay({ peek, seats, onClose }: PeekOverlayProps) {
  const t = useT();
  const name = seatName(seats, peek.targetId);
  const seat = seats.find((s) => s.id === peek.targetId);
  const cards = [...peek.cards].sort(compareHand);
  const icon = (
    <span className="relative block">
      <PlayerAvatar id={peek.targetId} name={name} photoUrl={seat?.photoUrl} className="h-14 w-14 ring-[3px] ring-[var(--frame2)]" />
      <span aria-hidden className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-lc-ink text-lc-ivory shadow-[0_0_0_2px_var(--color-lc-ivory)]">
        <Eye className="h-3.5 w-3.5" strokeWidth={2.5} />
      </span>
    </span>
  );
  return (
    <Overlay onClose={onClose} label={t.game.handOf(name)}>
      <Picker title={t.game.handOf(name)} subtitle={`${t.game.cardsCount(cards.length)} · ${t.game.peekNote}`} icon={icon} wide={cards.length > WIDE_FROM}
        footer={<button type="button" className={cn(panelButton, 'w-full')} onClick={onClose}>{t.game.done}</button>}
      >
        <div data-testid="peek-cards" className="flex flex-wrap justify-center gap-2">
          {cards.length === 0
            ? <p className="text-sm text-lc-ink/70">{t.game.noCards}</p>
            : cards.map((c) => <GameCard key={c.id} card={c} />)}
        </div>
      </Picker>
    </Overlay>
  );
}
