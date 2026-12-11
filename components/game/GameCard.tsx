import { useRef } from 'react';
import type { Card } from '@last-card/engine';
import { CARD_SIZE, CARD_SIZE_LARGE, Glyph } from './CardBack';
import { cn } from '@/lib/utils';
import { CardIcon, hasCardIcon } from '@/lib/card-icons';
import { CARD_COLORS, CARD_SUITS, COLORS, TIMING } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import type { Dict } from '@/lib/i18n';

/** Spoken/aria label for a card, from the active dictionary. */
export function cardLabel(card: Card, t: Dict): string {
  if (card.kind === 'number') return `${t.colors[card.color]} ${card.value}`;
  if (card.kind === 'draw') return t.cards.drawName(card.value ?? 0);
  if (card.kind === 'reverseDraw') return t.cards.reverseName(card.value ?? 0);
  return t.cards[card.kind].name;
}

/** Large text shown on a card that has no icon, or the corner value for draw cards. */
function faceText(card: Card): string {
  if (card.kind === 'number') return String(card.value);
  if (card.kind === 'draw') return `+${card.value}`;
  if (card.kind === 'reverseDraw') return `+${card.value}`; // Undo2 icon conveys "reverse"; corner keeps value
  if (card.kind === 'mult') return 'x2';
  if (card.kind === 'minus') return '-#';
  return '';
}

/** Cards whose value reads in the corners (numbers and draws). */
function hasCorners(card: Card): boolean {
  return card.kind === 'number' || card.kind === 'draw' || card.kind === 'reverseDraw';
}

interface GameCardProps {
  card: Card;
  selected?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  small?: boolean;
  /** Centre-pile footprint, a size up from the hand. */
  large?: boolean;
  onClick?: () => void;
  /** Long-press (or tap, when not selectable) opens the card's effect details. */
  onInspect?: () => void;
}

export function GameCard({ card, selected, playable, dimmed, small, large, onClick, onInspect }: GameCardProps) {
  const t = useT();
  const showIcon = hasCardIcon(card);
  const value = faceText(card);
  const corner = !small && hasCorners(card) ? value : '';

  // 6 and 9 read the same upside down, so the corner value is underlined.
  const underline = card.kind === 'number' && (card.value === 6 || card.value === 9);
  const suit = CARD_SUITS[card.color];
  const cornerMark = (
    <span className="flex flex-col items-center font-heading text-[15px] font-bold leading-[1.05]">
      {corner && (
        <span className={cn(underline && 'underline decoration-2 underline-offset-2')}><Glyph text={corner} /></span>
      )}
      <Glyph text={suit} />
    </span>
  );

  const fill = CARD_COLORS[card.color];
  const textColor = card.color === 'yellow' ? COLORS.ink : COLORS.ivory;

  // Ivory card-stock border (outer), printed colour panel (inset) with a thin inner frame line.
  const content = (
    <span aria-hidden className="contents">
      <span
        className={cn('absolute flex items-center justify-center overflow-hidden', small ? 'inset-1 rounded-lg' : 'inset-[5px] rounded-[10px]')}
        style={{ background: `var(--paper-grain), ${fill}` }}
      >
        <span className={cn('pointer-events-none absolute border-current opacity-35', small ? 'inset-[3px] rounded-md border' : 'inset-1 rounded-[7px] border-[1.5px]')} />
        {!small && (
          <>
            <span className="absolute left-1.5 top-1">{cornerMark}</span>
            <span className="absolute bottom-1 right-1.5 rotate-180">{cornerMark}</span>
          </>
        )}
        <span className="flex flex-col items-center justify-center font-heading leading-none [text-shadow:0_3px_0_rgba(0,0,0,0.15)]">
          {showIcon ? (
            <CardIcon card={card} className={small ? 'h-5 w-5' : 'h-12 w-12 sm:h-14 sm:w-14'} />
          ) : (
            <Glyph text={value} className={small ? 'text-lg' : 'text-4xl font-bold sm:text-5xl'} />
          )}
        </span>
      </span>
      {dimmed && <span className={cn('pointer-events-none absolute inset-0 bg-[rgba(251,246,236,.42)]', small ? 'rounded-xl' : 'rounded-[14px]')} />}
    </span>
  );

  const base = cn(
    'relative flex items-center justify-center rounded-[14px] bg-lc-ivory font-heading font-bold shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)] transition-transform duration-150 ease-out',
    small ? 'h-14 w-10 rounded-xl text-sm' : large ? CARD_SIZE_LARGE : CARD_SIZE,
    selected && '-translate-y-4 outline outline-2 outline-lc-yellow',
    playable && !selected && '-translate-y-2 ring-2 ring-lc-yellow/70',
  );

  const style = {
    color: textColor,
    // A filter plus an opaque wash (not opacity): overlapped hand cards must not show through each other.
    filter: dimmed ? 'grayscale(.9)' : undefined,
  };

  // Long-press to inspect, without interfering with tap-to-select.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const startPress = () => {
    if (!onInspect) return;
    longPressed.current = false;
    timer.current = setTimeout(() => { longPressed.current = true; onInspect(); }, TIMING.longPressMs);
  };
  const endPress = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };

  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => { if (longPressed.current) { longPressed.current = false; return; } onClick(); }}
        onPointerDown={startPress}
        onPointerUp={endPress}
        onPointerLeave={endPress}
        onContextMenu={(e) => { if (onInspect) { e.preventDefault(); onInspect(); } }}
        aria-label={cardLabel(card, t)}
        aria-pressed={!!selected}
        aria-disabled={dimmed ? true : undefined}
        data-dimmed={dimmed || undefined}
        className={cn(base, 'cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow', !selected && 'hover:-translate-y-3')}
        style={style}
      >
        {content}
      </button>
    );
  }
  if (onInspect) {
    return (
      <button type="button" onClick={onInspect} aria-label={`${cardLabel(card, t)} details`} className={cn(base, 'cursor-pointer')} style={style}>
        {content}
      </button>
    );
  }
  return <span aria-hidden className={base} style={style}>{content}</span>;
}
