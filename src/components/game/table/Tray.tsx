import { useEffect } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import type { Card, CardColor } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';
import { GameCard } from '../GameCard';
import { CardBack, CARD_SIZE_LARGE } from '../CardBack';
import { DeckWarning } from './DeckWarning';
import { ImpactFx, Puff, type Impact } from './Effects';
import { impactSpec, LAND_DELAY_S, stackHeat, type StackHeat } from './logic/impact';
import { pilePose } from './logic/helpers';
import { CARD_COLORS } from '@/lib/constants';

const PILE_SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const;
const FLY_TILT_DEG = -18;
const SLOT = cn('relative', CARD_SIZE_LARGE);

/** Stack counter colours: it heats up as the running total climbs. */
const HEAT_CLASS: Record<StackHeat, string> = {
  calm: 'bg-lc-ink text-lc-ivory',
  warm: 'bg-lc-yellow text-lc-ink',
  hot: 'bg-orange-500 text-white',
  blazing: 'stack-blaze bg-red-600 text-white',
};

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
  /** What can still be drawn (reshuffle included), and the passes left once that is nothing. */
  cardsLeft: number;
  passesLeft: number | null;
  pendingTotal: number | null;            // size of the draw stack I must answer, if any
  /** Active colour: what the next card must match. */
  currentColor: CardColor;
  canDraw: boolean;
  showDrawTag: boolean;
  dropActive: boolean;                    // a hand card is being dragged
  shake: ReturnType<typeof useAnimationControls>;
  puffKey: string | null;
  /** The latest draw-stack landing: how hard the top card hits the pile. */
  impact: Impact | null;
  onDraw: () => void;
  /** `cardId` is what the drag carried ('' when the browser gave nothing). */
  onDropCard: (cardId: string) => void;
  onInspect: (card: Card) => void;
}

/** Centre of the felt: draw pile and fanned discard pile side by side, faint direction arrows behind. */
export function Tray(props: TrayProps) {
  const { pile, drawCount, cardsLeft, passesLeft, pendingTotal, currentColor, canDraw, showDrawTag, dropActive, shake, puffKey, impact, onDraw, onDropCard, onInspect } = props;
  // The discard slot squashes when a +draw lands; heavier stacks dip it deeper. MotionConfig drops it under reduced motion.
  const slam = useAnimationControls();
  const impactKey = impact?.key ?? null;
  const impactTier = impact?.tier ?? 0;
  useEffect(() => {
    if (impactKey === null || impactTier === 0) return;
    const spec = impactSpec(impactTier);
    const squash = 1 - (spec.dropScale - 1) * 0.5;
    void slam.start({
      scale: [1, squash, 1.02, 1],
      y: [0, spec.dipPx, -1, 0],
      transition: { duration: 0.32, times: [0, 0.35, 0.7, 1], delay: LAND_DELAY_S },
    });
  }, [impactKey, impactTier, slam]);
  // A heavier +draw starts bigger, as if dropped from higher.
  const dropScale = impact && impact.tier !== 0 ? impactSpec(impact.tier).dropScale : 1;
  const t = useT();
  // The deck count is a tooltip and screen-reader text only, not a label on the felt.
  const deckLabel = `${drawCount} ${t.game.deckSuffix}`;
  const poses = pilePose(pile, window.matchMedia(WIDE_QUERY).matches ? PILE_SPREAD_WIDE : PILE_SPREAD_NARROW);
  return (
    <div data-testid="tray" className="absolute left-1/2 top-[43%] z-20 [@media(max-height:700px)_and_(max-width:639px)]:top-[45%] sm:top-[37%] -translate-x-1/2 -translate-y-1/2">
      <motion.div
        animate={shake}
        className={cn(
          // A framed tray holds both piles, so the place to draw and to play reads as one spot.
          'relative flex items-center justify-center gap-[22px] rounded-[22px] border-[3px] border-[var(--frame2)] bg-black/20 p-3 pb-5 shadow-[inset_0_3px_12px_rgba(0,0,0,.35),var(--paper-lift)] transition-shadow sm:gap-[34px] sm:p-4 sm:pb-6',
          dropActive && 'ring-2 ring-lc-yellow ring-offset-2 ring-offset-lc-table',
        )}
        onDragOver={(e) => { if (dropActive) e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); onDropCard(e.dataTransfer.getData('text/plain')); }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-1.5 rounded-[16px] border-2 border-dashed border-[var(--frame2)] opacity-40" />
        <span
          data-testid="current-color"
          className="pointer-events-none absolute -bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[var(--frame2)] bg-lc-ink py-0.5 pl-1 pr-2.5 text-xs font-bold text-lc-ivory sm:-bottom-4 sm:text-sm"
          style={{ boxShadow: 'var(--paper-lift)' }}
        >
          <span aria-hidden className="h-4 w-4 rounded-full border-2 border-lc-ivory sm:h-5 sm:w-5" style={{ backgroundColor: CARD_COLORS[currentColor] }} />
          {t.game.currentColor(t.colors[currentColor])}
        </span>
        <DeckWarning cardsLeft={cardsLeft} passesLeft={passesLeft} />
        <div className={SLOT}>
          {/* The bouncing draw tag says the same thing louder, so the engraved label steps aside for it. */}
          {!showDrawTag && <PileLabel text={t.game.drawPileLabel} />}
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
              <CardBack key={i} large label={t.game.drawPileLabel} className="absolute inset-0" style={{ transform: `translate(${i * 2}px, ${i * 2}px)` }} />
            ))}
          </button>
        </div>
        {/* Fanned discard pile: older cards scattered underneath, newest on top flies in from the hand. */}
        <motion.div data-testid="discard-pile" className={SLOT} animate={slam}>
          <PileLabel text={t.game.playPileLabel} />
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
                initial={isTop && !entry.fromMe ? { x: entry.fromX, y: entry.fromY, rotate: FLY_TILT_DEG, scale: dropScale, opacity: 0 } : false}
                animate={{ ...pose, opacity: 1 }}
                transition={PILE_SPRING}
              >
                {isTop ? <GameCard card={c} large onInspect={() => onInspect(c)} /> : <GameCard card={c} large />}
              </motion.span>
            );
          })}
          <Puff burstKey={puffKey} />
          <ImpactFx impact={impact} />
        </motion.div>
        {pendingTotal !== null && (
          <div
            data-testid="stack-counter"
            data-heat={stackHeat(pendingTotal)}
            className={cn(// Beside the tray, not on it: the top card and its label stay readable.
              'absolute left-full top-1 z-30 ml-1.5 whitespace-nowrap rounded-xl border-2 border-lc-ivory px-2 py-1 text-center shadow-[var(--paper-lift)] transition-colors duration-300 sm:top-3 sm:ml-2.5 sm:px-3', HEAT_CLASS[stackHeat(pendingTotal)])}
          >
            {/* Re-key on the total so the number pops each time the stack grows. */}
            <div key={pendingTotal} className="animate-badge-bump text-lg font-black motion-reduce:animate-none">+{pendingTotal}</div>
            <div className="text-[10px] font-semibold sm:text-xs">{t.game.incoming}</div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/** Engraved tab on the tray's top edge naming the pile under it. */
function PileLabel({ text }: { text: string }) {
  return (
    <span
      aria-hidden
      className="absolute -top-[26px] left-1/2 z-10 -translate-x-1/2 rounded-md border-2 border-[var(--frame2)] bg-lc-ink px-2 font-sans text-[10px] font-extrabold uppercase leading-4 tracking-[.12em] text-[var(--frame2)] sm:-top-[30px] sm:text-[11px]"
    >
      {text}
    </span>
  );
}
