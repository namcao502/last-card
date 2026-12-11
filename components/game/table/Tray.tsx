import { motion, type useAnimationControls } from 'motion/react';
import type { Card } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';
import { GameCard } from '../GameCard';
import { CardBack, CARD_SIZE_LARGE } from '../CardBack';
import { Puff } from './Effects';
import { pilePose } from './helpers';

const PILE_SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const;
const FLY_TILT_DEG = -18;
const SLOT = cn('relative', CARD_SIZE_LARGE);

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

/** Centre of the felt: draw pile and fanned discard pile side by side, faint direction arrows behind. */
export function Tray(props: TrayProps) {
  const { pile, drawCount, pendingTotal, direction, canDraw, showDrawTag, dropActive, shake, puffKey, onDraw, onDropCard, onInspect } = props;
  const t = useT();
  // The deck count is a tooltip and screen-reader text only, not a label on the felt.
  const deckLabel = `${drawCount} ${t.game.deckSuffix}`;
  const poses = pilePose(pile, window.matchMedia(WIDE_QUERY).matches ? PILE_SPREAD_WIDE : PILE_SPREAD_NARROW);
  return (
    <div data-testid="tray" className="absolute left-1/2 top-[37%] z-20 -translate-x-1/2 -translate-y-1/2">
      <motion.div
        animate={shake}
        className={cn(
          'relative flex items-center justify-center gap-[22px] rounded-[22px] p-2.5 transition-shadow sm:gap-[34px] sm:p-3.5',
          dropActive && 'ring-2 ring-lc-yellow ring-offset-2 ring-offset-lc-table',
        )}
        onDragOver={(e) => { if (dropActive) e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); onDropCard(e.dataTransfer.getData('text/plain')); }}
      >
        <svg
          role="img"
          aria-label={direction === 1 ? 'clockwise' : 'counter-clockwise'}
          viewBox="0 0 400 270"
          className={cn(
            'pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[236px] w-[350px] -translate-x-1/2 -translate-y-1/2 fill-none stroke-lc-ivory opacity-20 sm:h-[365px] sm:w-[540px]',
            direction === -1 && '-scale-x-100',
          )}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <g><path d="M70 80 Q200 10 330 80" /><path d="M314 80 L330 80 L321 67" /></g>
          <g transform="rotate(180 200 135)"><path d="M70 80 Q200 10 330 80" /><path d="M314 80 L330 80 L321 67" /></g>
        </svg>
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
            title={deckLabel}
            aria-label={`${pendingTotal !== null ? `draw ${pendingTotal}` : 'draw a card'}, ${deckLabel}`}
            className={cn(SLOT, 'block rounded-xl transition-transform duration-150 enabled:hover:brightness-110 enabled:active:scale-95 disabled:opacity-60')}
          >
            {[2, 1, 0].map((i) => (
              <CardBack key={i} large className="absolute inset-0" style={{ transform: `translate(${i * 2}px, ${i * 2}px)` }} />
            ))}
          </button>
        </div>
        {/* Fanned discard pile: older cards scattered underneath, newest on top flies in from the hand. */}
        <div data-testid="discard-pile" className={SLOT}>
          {/* Current-colour glow; --accent is set on the felt. */}
          <span
            aria-hidden
            className="pointer-events-none absolute -inset-[9px] rounded-[22px] transition-[box-shadow] duration-[400ms]"
            style={{ boxShadow: '0 0 0 3px color-mix(in oklab, var(--accent), transparent 45%), 0 0 26px color-mix(in oklab, var(--accent), transparent 55%)' }}
          />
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
                {isTop ? <GameCard card={c} large onInspect={() => onInspect(c)} /> : <GameCard card={c} large />}
              </motion.span>
            );
          })}
          <Puff burstKey={puffKey} />
        </div>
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
