import type { ReactNode } from 'react';
import type { Card, CardColor } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { CARD_COLORS, CARD_SUITS, COLORS } from '@/lib/constants';
import { CardIcon, hasCardIcon } from '@/lib/card-icons';
import { cardInfo } from '@/lib/card-info';
import { useT } from '@/lib/i18n/context';
import type { Dict } from '@/lib/i18n';
import { PlayerAvatar } from '../PlayerAvatar';
import { PieTimer } from './TurnTimer';
import type { Hint } from './hint';

interface HintPillProps {
  hint: Hint;
  /** Ready-made text for the duel / bomb hints (they name seats, so the caller builds it). */
  message: string;
  avatar: { id: string; name: string; photoUrl?: string } | null;
  /** Turn deadline while it is my actionable turn, else null (no pie). */
  deadline: number | null;
  /** My actionable turn: the avatar gets the turn ring, glow and pulse. */
  myTurn: boolean;
}

function Chip({ color, children }: { color: CardColor; children: ReactNode }) {
  return (
    <span
      className="inline-grid h-6 min-w-6 place-items-center rounded-lg border-2 border-lc-ivory px-1 font-serif text-sm font-black sm:h-[30px] sm:min-w-[30px] sm:text-base"
      style={{ backgroundColor: CARD_COLORS[color], color: color === 'yellow' ? COLORS.ink : COLORS.white }}
    >
      {children}
    </span>
  );
}

/** Value or icon of the top card for its chip. */
function topFace(card: Card, t: Dict): ReactNode {
  if (card.kind === 'number') return card.value;
  if ((card.kind === 'draw' || card.kind === 'reverseDraw') && card.value !== undefined) return `+${card.value}`;
  if (hasCardIcon(card)) return <CardIcon card={card} className="h-4 w-4" />;
  const info = cardInfo(card, t);
  return info.short || info.name;
}

const Small = ({ children }: { children: ReactNode }) => (
  <small className="font-sans text-[10px] font-extrabold tracking-[0.06em] text-lc-ink/60 sm:text-[11px]">{children}</small>
);

/** Plain-text equivalent of the pill for screen readers (the visual pieces are aria-hidden). */
export function hintText(hint: Hint, message: string, t: Dict): string {
  const h = t.game.hint;
  switch (hint.kind) {
    case 'match': return `${t.colors[hint.color]} ${h.orBlack}`;
    case 'locked': return `${h.only} ${t.colors[hint.color]}`;
    case 'stack':
      return `${h.stackIncoming(hint.total)} ${hint.blackOnly ? h.stackPlayBlack : h.stackPlay} ${h.stackOrDraw(hint.total)}`;
    case 'until': return `${h.drawUntil} ${t.colors[hint.color]}`;
    case 'duel':
    case 'bomb': return message;
    case 'pickColor': return t.game.chooseColor;
  }
}

function HintBody({ hint, message }: { hint: Hint; message: string }) {
  const t = useT();
  const h = t.game.hint;
  switch (hint.kind) {
    case 'match':
      return (
        <>
          <Chip color={hint.top.color}>{topFace(hint.top, t)}</Chip>
          <Small>{h.or}</Small>
          <Chip color={hint.color}>{CARD_SUITS[hint.color]}</Chip>
          <Small>{h.orBlack}</Small>
        </>
      );
    case 'locked':
      return <><Small>{h.only}</Small><Chip color={hint.color}>{CARD_SUITS[hint.color]}</Chip></>;
    case 'stack':
      return (
        <>
          <Small>{h.stackIncoming(hint.total)}</Small>
          <Small>{hint.blackOnly ? h.stackPlayBlack : h.stackPlay}</Small>
          <Small>{h.stackOrDraw(hint.total)}</Small>
        </>
      );
    case 'until':
      return <><Small>{h.drawUntil}</Small><Chip color={hint.color}>{CARD_SUITS[hint.color]}</Chip></>;
    case 'duel':
    case 'bomb':
      return <span className="text-base sm:text-xl">{message}</span>;
    case 'pickColor':
      return (
        <>
          <Chip color={hint.top.color}>{topFace(hint.top, t)}</Chip>
          <Small>{h.or}</Small>
          <Chip color="black">?</Chip>
        </>
      );
  }
}

/** What the player must do now, as a rounded pill at the foot of the stage. */
export function HintPill({ hint, message, avatar, deadline, myTurn }: HintPillProps) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center justify-center gap-2">
      {avatar && (
        <span
          data-testid="my-avatar"
          data-turn={myTurn ? 'true' : undefined}
          className={cn(
            'relative grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full border-4 border-[var(--frame2)] bg-lc-ivory shadow-[0_8px_14px_-6px_rgba(0,0,0,.5)] sm:h-16 sm:w-16',
            myTurn && 'my-turn-ring border-lc-ivory shadow-[0_0_0_3px_var(--frame2),0_0_22px_var(--frame2)]',
          )}
        >
          <PlayerAvatar id={avatar.id} name={avatar.name} photoUrl={avatar.photoUrl} className="h-full w-full" />
          <PieTimer deadline={deadline} />
        </span>
      )}
      <div
        data-testid="hint-pill"
        aria-live="polite"
        className={cn(
          'flex min-w-0 max-w-full items-center gap-1.5 rounded-3xl border-[3px] bg-lc-ivory px-3 py-1 font-serif text-base font-black text-lc-ink shadow-[var(--paper-lift)] sm:gap-2.5 sm:rounded-full sm:px-[18px] sm:py-1.5 sm:text-xl',
          hint.kind === 'stack' ? 'hint-stack border-lc-red' : 'border-[var(--frame2)]',
        )}
        style={{ backgroundImage: 'var(--paper-grain)' }}
      >
        <span className="sr-only">{hintText(hint, message, t)}</span>
        <span aria-hidden className="flex flex-wrap items-center justify-center gap-x-1.5 sm:gap-x-2.5"><HintBody hint={hint} message={message} /></span>
      </div>
    </div>
  );
}
