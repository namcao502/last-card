import { motion } from 'motion/react';
import { useT } from '@/lib/i18n/context';
import { GameCard } from '../GameCard';
import { placeReveal, REVEAL_CELL, revealGrid, type DrawReveal } from './logic/draw-reveal';
import { compareHand } from './logic/helpers';
import type { TableShape } from './Stage';

const PAD = 10;
const TITLE_H = 24;
const GAP = 5;
/** Room for "<name> drew N" over one or two cards. */
const MIN_W = 168;

interface SeatDrawRevealProps {
  reveal: DrawReveal;
  /** Seat centre in the table box. */
  seat: { x: number; y: number };
  shape: TableShape;
}

/** The cards a penalty draw pulled, face up by the seat and sorted like my hand; ignores the pointer so it never blocks the table. */
export function SeatDrawReveal({ reveal, seat, shape }: SeatDrawRevealProps) {
  const t = useT();
  const n = reveal.cards.length;
  const { cols, rows, shown, hidden } = revealGrid(n, shape.compact);
  const w = Math.max(MIN_W, cols * REVEAL_CELL.w - GAP + 2 * PAD);
  const h = TITLE_H + rows * REVEAL_CELL.h - GAP + 2 * PAD;
  const at = placeReveal({ seat, bubble: { w, h }, boxW: shape.e.cx * 2, compact: shape.compact });
  const cards = [...reveal.cards].sort(compareHand).slice(0, shown);
  return (
    <motion.div
      data-testid="draw-reveal"
      data-side={at.side}
      initial={{ opacity: 0, y: 8, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 24 }}
      className="pointer-events-none absolute z-40 flex flex-col rounded-2xl bg-lc-ivory text-lc-ink"
      style={{
        left: `calc(50% + ${at.x}px)`, top: `calc(50% + ${at.y}px)`, width: w, height: h, padding: PAD,
        backgroundImage: 'var(--paper-grain)',
        boxShadow: '0 0 0 1px rgba(0,0,0,.14), 0 18px 34px -10px rgba(30,15,10,.6)',
      }}
    >
      <p role="status" className="truncate text-center font-heading text-[15px] font-bold leading-none" style={{ height: TITLE_H }}>
        {t.game.drewReveal(reveal.playerName, n)}
      </p>
      <div className="flex flex-wrap justify-center" style={{ gap: GAP }}>
        {cards.map((c) => <GameCard key={c.id} card={c} small />)}
        {hidden > 0 && <span className="grid h-14 w-10 place-items-center text-center text-xs font-bold leading-tight">+{t.game.cardsCount(hidden)}</span>}
      </div>
    </motion.div>
  );
}
