import { useRef } from 'react';
import type { Card } from '@last-card/engine';
import { CARD_SIZE, CARD_SIZE_LARGE, Glyph } from './CardBack';
import { cn } from '@/lib/utils';
import { CardArt, hasCardArt } from '@/lib/cards/art';
import { CardIcon, hasCardIcon } from '@/lib/cards/icons';
import { CARD_COLORS, COLORS, TIMING } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import { cardInfo } from '@/lib/cards/info';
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

/** Centre glyph size: as big as the card allows, stepping down for 2- and 3-character faces (+2, +10). */
function faceSize(text: string): string {
  if (text.length >= 3) return 'text-4xl sm:text-5xl';
  if (text.length === 2) return 'text-[2.75rem] sm:text-[3.5rem]';
  return 'text-[3.25rem] sm:text-[4.25rem]';
}

/** Cards whose value reads in the corners: numbers, draws, x2 and minus. */
function hasCorners(card: Card): boolean {
  return faceText(card) !== '';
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
  // Full-size action cards act out their effect in the centre; small ones only have room for the icon.
  const showArt = !small && hasCardArt(card);
  // Draws and x2 also print their value large over the art, so they need no second corner.
  const valueOnArt = showArt && (card.kind === 'draw' || card.kind === 'mult');
  const value = faceText(card);
  // Icon cards print their short name under the icon, so black specials are told apart at a glance.
  // Reverse-draw keeps its value in the corners instead (a label there collides with the corner mark).
  const label = showIcon && !small && !hasCorners(card) ? cardInfo(card, t).short : '';
  const corner = !small && hasCorners(card) ? value : '';

  // 6 and 9 read the same upside down, so the corner value is underlined.
  const underline = card.kind === 'number' && (card.value === 6 || card.value === 9);
  // Big corner index: in an overlapped hand only the left strip shows, so it must identify the card alone.
  // Icon cards repeat their icon in that top-left corner only; at bottom-right it would hit the name label.
  const cornerMark = (withIcon: boolean) => (
    <span className="flex flex-col items-center font-heading text-[21px] font-black leading-[1.0] tracking-[-0.08em] sm:text-[25px]">
      {corner && (
        <span className={cn(underline && 'underline decoration-2 underline-offset-2')}><Glyph text={corner} /></span>
      )}
      {!corner && withIcon && showIcon && <CardIcon card={card} className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" />}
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
            <span className="absolute left-1 top-1">{cornerMark(true)}</span>
            {!valueOnArt && <span className="absolute bottom-1 right-1 rotate-180">{cornerMark(false)}</span>}
          </>
        )}
        <span className={cn('flex flex-col items-center justify-center font-heading leading-none [text-shadow:0_3px_0_rgba(0,0,0,0.15)]', showArt && (valueOnArt ? 'pt-4' : 'pt-2.5'))}>
          {showArt ? (
            <>
              <CardArt card={card} className={cn(large ? 'h-12 w-12' : 'h-11 w-11', 'sm:h-[60px] sm:w-[60px]')} />
              {valueOnArt && (
                <Glyph text={value} className="-mt-5 text-[2rem] font-black [paint-order:stroke_fill] [text-shadow:none] sm:-mt-6 sm:text-[2.6rem]" style={{ WebkitTextStroke: `6px ${fill}` }} />
              )}
            </>
          ) : showIcon ? (
            <CardIcon card={card} className="h-5 w-5" />
          ) : (
            <Glyph text={value} className={small ? (value.length >= 3 ? 'text-sm' : 'text-xl') : cn('font-bold', faceSize(value))} />
          )}
          {/* Small cards have no corners, so a reverse-draw prints its value under the arrow. */}
          {small && card.kind === 'reverseDraw' && <Glyph text={value} className="mt-0.5 text-xs font-bold" />}
          {label && (
            <Glyph text={label} className="mt-1.5 max-w-full font-sans text-[10px] font-extrabold uppercase tracking-[.04em] [text-shadow:none] sm:text-xs" />
          )}
        </span>
      </span>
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
    // Darken with a filter, not opacity (overlapped hand cards must not show through each other),
    // and never grey: the player still needs each unplayable card's colour.
    filter: dimmed ? 'brightness(.55) saturate(.85)' : undefined,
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
      <button type="button" onClick={onInspect} aria-label={t.game.cardDetails(cardLabel(card, t))} className={cn(base, 'cursor-pointer')} style={style}>
        {content}
      </button>
    );
  }
  return <span aria-hidden className={base} style={style}>{content}</span>;
}
