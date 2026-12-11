import { motion, type useAnimationControls } from 'motion/react';
import type { Card } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';
import { GameCard } from '../GameCard';
import { CardBack } from '../CardBack';
import { Puff } from './Effects';
import { pilePose } from './helpers';

const PILE_SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const;
const FLY_TILT_DEG = -18;
const SLOT = 'relative h-[106px] w-[74px] sm:h-[136px] sm:w-24';

export interface PileEntry {
  card: Card;
  fromX: number;
  fromY: number;
  fromMe: boolean;
  /** Cards played together share a group; the newest group fans out. */
  group: string;
}

const PILE_SPREAD_WIDE = 38;
const PILE_SPREAD_NARROW = 28;
const WIDE_QUERY = '(min-width: 640px)';

interface TrayProps {
  pile: PileEntry[];                      // oldest first, newest on top
  drawCount: number;
  pendingTotal: number | null;            // size of the draw stack I must answer, if any
  direction: 1 | -1;
  canDraw: boolean;
  showDrawTag: boolean;
  dropActive: boolean;                    // a hand card is being dragged
  shake: ReturnType<typeof useAnimationControls>;
  puffKey: string | null;
  onDraw: () => void;
  /** `cardId` is what the drag carried ('' when the browser gave nothing). */
  onDropCard: (cardId: string) => void;
  onInspect: (card: Card) => void;
}

/** Centre tray: draw pile, fanned discard pile, deck count and direction. */
export function Tray(props: TrayProps) {
  const { pile, drawCount, pendingTotal, direction, canDraw, showDrawTag, dropActive, shake, puffKey, onDraw, onDropCard, onInspect } = props;
  const t = useT();
  const poses = pilePose(pile, window.matchMedia(WIDE_QUERY).matches ? PILE_SPREAD_WIDE : PILE_SPREAD_NARROW);
  return (
    <div data-testid="tray" className="absolute left-1/2 top-[34%] z-20 -translate-x-1/2 -translate-y-1/2">
      <motion.div
        animate={shake}
        className={cn(
          'relative flex items-center justify-center gap-3 rounded-[22px] bg-black/[.18] p-2.5 shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.12)] transition-shadow sm:gap-[18px] sm:p-3.5',
          dropActive && 'ring-2 ring-lc-yellow ring-offset-2 ring-offset-lc-table',
        )}
        onDragOver={(e) => { if (dropActive) e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); onDropCard(e.dataTransfer.getData('text/plain')); }}
      >
        <div className={SLOT}>
          {showDrawTag && (
            <span
              className="draw-tag absolute -top-4 left-1/2 z-20 -translate-x-1/2 -rotate-[4deg] rounded bg-[var(--frame2)] px-2.5 py-0.5 text-xs font-bold tracking-[.06em] text-lc-ink"
              style={{ boxShadow: 'var(--paper-lift)' }}
            >
              {t.game.drawTag}
            </span>
          )}
          <button
            type="button"
            disabled={!canDraw}
            onClick={onDraw}
            aria-label={pendingTotal !== null ? `draw ${pendingTotal}` : 'draw a card'}
            className={cn(SLOT, 'block rounded-xl transition-transform duration-150 enabled:hover:brightness-110 enabled:active:scale-95 disabled:opacity-60')}
          >
            {[2, 1, 0].map((i) => (
              <CardBack key={i} className="absolute inset-0" style={{ transform: `translate(${i * 2}px, ${i * 2}px)` }} />
            ))}
          </button>
          <span className="absolute -bottom-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-2 text-[10px] font-bold text-white/90">
            {drawCount} {t.game.deckSuffix}
          </span>
        </div>
        {/* Fanned discard pile: older cards scattered underneath, newest on top flies in from the hand. */}
        <div data-testid="discard-pile" className={SLOT}>
          {pile.map((entry, i) => {
            const c = entry.card;
            const isTop = i === pile.length - 1;
            const pose = poses[i];
            return (
              <motion.span
                key={c.id}
                layoutId={c.id}
                className="absolute inset-0 block"
                style={{ zIndex: i }}
                initial={isTop && !entry.fromMe ? { x: entry.fromX, y: entry.fromY, rotate: FLY_TILT_DEG, opacity: 0 } : false}
                animate={{ ...pose, opacity: 1 }}
                transition={PILE_SPRING}
              >
                {isTop ? <GameCard card={c} onInspect={() => onInspect(c)} /> : <GameCard card={c} />}
              </motion.span>
            );
          })}
          <Puff burstKey={puffKey} />
        </div>
        <span
          aria-label={direction === 1 ? 'clockwise' : 'counter-clockwise'}
          className="absolute bottom-0.5 right-2 text-sm leading-none text-white/70"
        >
          {direction === 1 ? '↻' : '↺'}
        </span>
        {pendingTotal !== null && (
          <div className="absolute -right-3 -top-3 z-30 rounded-lg bg-black/60 px-2 py-1 text-center text-white shadow-lg">
            {/* Re-key on the total so the number pops each time the stack grows. */}
            <div key={pendingTotal} className="animate-badge-bump text-lg font-black motion-reduce:animate-none">+{pendingTotal}</div>
            <div className="text-[10px]">{t.game.incoming}</div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
