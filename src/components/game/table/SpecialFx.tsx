import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Ban, Eye, Recycle, RotateCw, Sparkles, Swords } from 'lucide-react';
import type { Card, CardColor } from '@last-card/engine';
import { CARD_COLORS } from '@/lib/constants';
import { GameCard } from '../GameCard';
import { At, seatBox, type Box } from './fx-place';

export type SeatMarkKind = 'skip' | 'playAgain' | 'eye' | 'drawUntil';

/** An icon over one seat: skip (blocked), play again (spinning), eye (opening), draw-until (colour ring). */
export function SeatMark({ box, kind, color }: { box: Box; kind: SeatMarkKind; color?: CardColor }) {
  const d = Math.max(70, box.size * 1.5);
  const ring = kind === 'drawUntil' && color ? CARD_COLORS[color] : undefined;
  return (
    <At box={box}>
      <motion.div
        data-testid={`fx-${kind}`}
        className="grid place-items-center rounded-full"
        style={{ width: d, height: d, background: kind === 'skip' ? 'rgba(20,16,12,.45)' : undefined, boxShadow: ring ? `0 0 0 5px ${ring}, 0 0 28px ${ring}` : undefined }}
        initial={{ scale: 0.4, opacity: 0, rotate: 0 }}
        animate={{ scale: [0.4, 1.1, 1, 1], opacity: [0, 1, 1, 0], rotate: kind === 'playAgain' ? 360 : 0 }}
        transition={{ duration: 0.9, times: [0, 0.2, 0.75, 1], ease: 'easeOut' }}
      >
        {kind === 'skip' && <Ban className="h-10 w-10 text-lc-red drop-shadow" strokeWidth={3} />}
        {kind === 'playAgain' && <RotateCw className="h-10 w-10 text-lc-yellow drop-shadow" strokeWidth={3} />}
        {kind === 'eye' && (
          <motion.span initial={{ scaleY: 0.1 }} animate={{ scaleY: [0.1, 1, 1, 0.1] }} transition={{ duration: 0.85, times: [0, 0.3, 0.8, 1] }}>
            <Eye className="h-11 w-11 text-lc-ivory drop-shadow" strokeWidth={2.5} />
          </motion.span>
        )}
      </motion.div>
    </At>
  );
}

/** Face-down card(s) flying between seats: steal (target to actor), gift (actor to target), swap (both ways). */
export function CardFlight({ from, to, count = 1, sparkle = false, delay = 0 }: { from: Box; to: Box; count?: number; sparkle?: boolean; delay?: number }) {
  return (
    <At box={from}>
      <motion.div
        data-testid="fx-card-flight"
        className="relative h-[54px] w-[38px]"
        initial={{ x: 0, y: 0, rotate: -12, opacity: 0 }}
        animate={{ x: [0, (to.x - from.x) / 2, to.x - from.x], y: [0, (to.y - from.y) / 2 - 50, to.y - from.y], rotate: [-12, 8, 0], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 0.7, delay, ease: 'easeInOut' }}
      >
        {Array.from({ length: count }, (_, i) => (
          <i
            key={i}
            className="absolute inset-0 rounded-[5px] border-2 border-lc-ivory"
            style={{
              transform: `translate(${i * 3}px, ${-i * 3}px)`,
              background: 'repeating-linear-gradient(45deg, transparent 0 3px, rgba(255,255,255,.18) 3px 4px), var(--card-back, var(--frame, #c9474f))',
              boxShadow: 'var(--paper-lift)',
            }}
          />
        ))}
        {sparkle && <Sparkles className="absolute -right-4 -top-4 h-6 w-6 text-lc-yellow" />}
      </motion.div>
    </At>
  );
}

/** Bomb: a flash at the pile, then a burst on every other seat in turn. */
export function BombBlast({ pile, seats }: { pile: Box; seats: Box[] }) {
  return (
    <>
      <At box={pile}>
        <motion.div
          data-testid="fx-bomb"
          className="h-40 w-40 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(255,236,170,.95), rgba(255,120,40,.7) 40%, transparent 70%)' }}
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{ scale: [0.2, 1.5, 2], opacity: [0, 1, 0] }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </At>
      {seats.map((s, i) => (
        <At key={`${s.x}-${s.y}`} box={s}>
          <motion.div
            data-testid="fx-bomb-hit"
            className="h-20 w-20 rounded-full border-4 border-orange-400"
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: [0.3, 1.3], opacity: [0, 1, 0] }}
            transition={{ duration: 0.45, delay: 0.25 + i * 0.08 }}
          />
        </At>
      ))}
    </>
  );
}

/** A colour choice washes out from the pile across the table. */
export function ColorWave({ pile, color }: { pile: Box; color: CardColor }) {
  return (
    <At box={pile}>
      <motion.div
        data-testid="fx-wave"
        className="h-24 w-24 rounded-full"
        style={{ background: `radial-gradient(circle, transparent 35%, ${CARD_COLORS[color]} 60%, transparent 72%)` }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 9], opacity: [0, 0.55, 0] }}
        transition={{ duration: 0.85, ease: 'easeOut' }}
      />
    </At>
  );
}

/** Duel: crossed swords over the pile (the link between the duelists lasts the whole duel, see DuelLink). */
export function DuelClash({ pile }: { pile: Box }) {
  return (
    <At box={pile}>
      <motion.div
        data-testid="fx-duel"
        className="grid h-20 w-20 place-items-center rounded-full bg-black/40"
        initial={{ scale: 2, opacity: 0, rotate: -20 }}
        animate={{ scale: [2, 1, 1], opacity: [0, 1, 0], rotate: [-20, 0, 0] }}
        transition={{ duration: 0.85, times: [0, 0.25, 1] }}
      >
        <Swords className="h-12 w-12 text-lc-ivory" strokeWidth={2.5} />
      </motion.div>
    </At>
  );
}

/** Recycle: the copied card rises as a ghost from the pile under a spinning recycle mark. */
export function RecycleGhost({ pile, card }: { pile: Box; card: Card }) {
  return (
    <At box={pile}>
      <div data-testid="fx-recycle" className="relative grid place-items-center">
        <motion.div
          className="opacity-70"
          initial={{ y: 0, opacity: 0, scale: 0.9 }}
          animate={{ y: -70, opacity: [0, 0.8, 0.8, 0], scale: 1.05 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
        >
          <GameCard card={card} small />
        </motion.div>
        <motion.span
          className="absolute"
          initial={{ rotate: 0, opacity: 0 }}
          animate={{ rotate: 360, opacity: [0, 1, 0] }}
          transition={{ duration: 0.8 }}
        >
          <Recycle className="h-14 w-14 text-emerald-300 drop-shadow" strokeWidth={2.5} />
        </motion.span>
      </div>
    </At>
  );
}

/** For the whole duel: a glowing line joining the two duelists' seats. Re-measured on resize. */
export function DuelLink({ ids }: { ids: readonly [string, string] }) {
  const reduced = useReducedMotion();
  const [ends, setEnds] = useState<[Box, Box] | null>(null);
  const [a, b] = ids;
  useLayoutEffect(() => {
    const measure = () => {
      const from = seatBox(a);
      const to = seatBox(b);
      setEnds(from && to ? [from, to] : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [a, b]);
  if (!ends) return null;
  const [from, to] = ends;
  return createPortal(
    <svg data-testid="duel-link" aria-hidden className="pointer-events-none fixed inset-0 z-[25] h-full w-full">
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="rgba(255,90,60,.35)" strokeWidth={14} strokeLinecap="round" />
      <line
        x1={from.x} y1={from.y} x2={to.x} y2={to.y}
        stroke="var(--color-lc-yellow)" strokeWidth={4} strokeLinecap="round" strokeDasharray="10 12"
        className={reduced ? undefined : 'duel-link-dash'}
      />
    </svg>,
    document.body,
  );
}
