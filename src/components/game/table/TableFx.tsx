import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { CornerUpLeft, RefreshCcw, Shield } from 'lucide-react';
import type { Card, CardColor } from '@last-card/engine';
import type { FxKind } from './logic/fx-events';
import { At, CHIP, otherSeatBoxes, pileBox, seatBox, type Box } from './fx-place';
import { BombBlast, CardFlight, ColorWave, DuelClash, RecycleGhost, SeatMark } from './SpecialFx';

/** A card effect placed on the table: who played it, who it hit, and where a stack goes next. */
export interface TableFxEvent {
  key: number;
  kind: FxKind;
  actorId: string;
  /** Seat the stack (or the /2 draw) travels to; null when it does not travel. */
  toId: string | null;
  /** Number on the travelling chip: the stack total, or what a /2 drew. */
  amount: number | null;
  onStack: boolean;
  /** The seat a targeted card hit. */
  targetId?: string;
  /** Colour the play chose: washes across the table. */
  color?: CardColor;
  /** The card a recycle copied. */
  recycled?: Card;
}

const FX_MS = 950;
const BOMB_MS = 1300;
const FLIGHT_DELAY = 0.12;
const FLIGHT_S = 0.55;

/** The stack chip travelling between two points: an arc for a shield or a /2 draw, a recoil-then-throw for a counter. */
function Flight({ from, to, text, ricochet, className }: { from: Box; to: Box; text: string; ricochet: boolean; className: string }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const x = ricochet ? [0, -dx * 0.15, dx] : [0, dx * 0.5, dx];
  const y = ricochet ? [0, -dy * 0.15, dy] : [0, dy * 0.5 - 48, dy];
  return (
    <At box={from}>
      <motion.div
        data-testid="fx-flight"
        data-path={ricochet ? 'ricochet' : 'arc'}
        className={`${CHIP} ${className}`}
        initial={{ x: 0, y: 0, scale: 0.6, opacity: 0 }}
        animate={{ x, y, scale: [0.6, 1.15, 0.9], opacity: [0, 1, 1] }}
        transition={{ duration: FLIGHT_S, delay: FLIGHT_DELAY, ease: 'easeInOut', times: [0, ricochet ? 0.3 : 0.5, 1] }}
      >
        {text}
      </motion.div>
    </At>
  );
}

/** Shield: a dome pops over the seat. */
function ShieldBubble({ box }: { box: Box }) {
  const d = Math.max(72, box.size * 1.6);
  return (
    <At box={box}>
      <motion.div
        data-testid="fx-shield"
        className="grid place-items-center rounded-full border-[3px] border-sky-200/90"
        style={{ width: d, height: d, background: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.55), rgba(120,190,255,.28) 55%, rgba(80,150,255,.12))' }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.12, 1, 1], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 0.85, times: [0, 0.3, 0.6, 1] }}
      >
        <Shield className="h-7 w-7 text-sky-100 drop-shadow" strokeWidth={2.5} />
      </motion.div>
    </At>
  );
}

/** Counter: a hard flash and a bounce-back arrow at the seat. */
function CounterBurst({ box }: { box: Box }) {
  const d = Math.max(64, box.size * 1.4);
  return (
    <At box={box}>
      <motion.div
        data-testid="fx-counter"
        className="grid place-items-center rounded-full border-4 border-dashed border-lc-yellow"
        style={{ width: d, height: d }}
        initial={{ scale: 0.5, rotate: 0, opacity: 0 }}
        animate={{ scale: [0.5, 1.2, 1.35], rotate: [0, -40, -70], opacity: [0, 1, 0] }}
        transition={{ duration: 0.6 }}
      >
        <CornerUpLeft className="h-7 w-7 text-lc-yellow drop-shadow" strokeWidth={3} />
      </motion.div>
    </At>
  );
}

/** /2: the stack chip splits in two halves sliding apart over the pile. */
function HalveSplit({ box }: { box: Box }) {
  const half = (side: -1 | 1) => (
    <motion.span
      className={`${CHIP} absolute bg-lc-ink text-lc-ivory`}
      style={{ clipPath: side === -1 ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)' }}
      initial={{ x: 0, opacity: 1 }}
      animate={{ x: side * 26, y: side * 6, rotate: side * 14, opacity: [1, 1, 0] }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      ÷2
    </motion.span>
  );
  return (
    <At box={box}>
      <div data-testid="fx-halve" className="relative grid h-9 w-14 place-items-center">{half(-1)}{half(1)}</div>
    </At>
  );
}

/** x2: a stamp-like pop over the pile. */
function X2Pop({ box }: { box: Box }) {
  return (
    <At box={box}>
      <motion.div
        data-testid="fx-x2"
        className="rounded-lg border-[3px] border-lc-ivory bg-lc-red px-3 py-1 font-heading text-3xl font-black text-lc-ivory shadow-xl"
        initial={{ scale: 2.4, rotate: -12, opacity: 0 }}
        animate={{ scale: [2.4, 1, 1, 1.1], rotate: -12, opacity: [0, 1, 1, 0] }}
        transition={{ duration: 0.8, times: [0, 0.2, 0.75, 1] }}
      >
        x2
      </motion.div>
    </At>
  );
}

/** Reverse: a spinning arrow over the pile; the rim arrows swing round on their own. */
function ReverseSwirl({ box }: { box: Box }) {
  return (
    <At box={box}>
      <motion.div
        data-testid="fx-reverse"
        className="grid h-20 w-20 place-items-center rounded-full bg-black/35"
        initial={{ scale: 0.4, rotate: 0, opacity: 0 }}
        animate={{ scale: [0.4, 1.1, 1], rotate: -360, opacity: [0, 1, 0] }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
      >
        <RefreshCcw className="h-12 w-12 text-lc-ivory" strokeWidth={2.5} />
      </motion.div>
    </At>
  );
}

/** Card effects drawn over the whole screen at the seats and the pile they
 *  involve (measured from the DOM, so the stage's scaling does not matter). Hidden under reduced motion. */
export function TableFx({ fx }: { fx: TableFxEvent | null }) {
  const reduced = useReducedMotion();
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [doneKey, setDoneKey] = useState<number | null>(null);
  const key = fx?.key ?? null;
  const lasts = fx?.kind === 'bomb' ? BOMB_MS : FX_MS;

  // Measure where the pieces go once per effect, after the table has rendered it.
  useLayoutEffect(() => {
    if (!fx) return;
    // Placing the effect needs the seats' on-screen boxes, which only exist after render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlaced({
      key: fx.key, actor: seatBox(fx.actorId), to: seatBox(fx.toId), target: seatBox(fx.targetId), pile: pileBox(),
      others: fx.kind === 'bomb' ? otherSeatBoxes(fx.actorId) : [],
    });
    // Only a new effect (key) is re-measured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (key === null) return;
    const id = setTimeout(() => setDoneKey(key), lasts);
    return () => clearTimeout(id);
  }, [key, lasts]);

  if (!fx || reduced || doneKey === fx.key || !placed || placed.key !== fx.key) return null;
  const { pile } = placed;
  return createPortal(
    <div data-testid="table-fx" aria-hidden className="pointer-events-none fixed inset-0 z-[55]">
      {fx.color && pile && <ColorWave pile={pile} color={fx.color} />}
      {fx.recycled && pile && <RecycleGhost pile={pile} card={fx.recycled} />}
      {effectBody(fx, placed)}
    </div>,
    document.body,
  );
}

/** Where an effect's pieces land on screen, measured once per effect. */
interface Placed { key: number; actor: Box | null; to: Box | null; target: Box | null; pile: Box | null; others: Box[] }

/** The pieces of one effect; a piece whose seat or pile is not on screen is skipped. */
function effectBody(fx: TableFxEvent, p: Placed): ReactNode {
  const { actor, to, target, pile } = p;
  const chip = fx.amount !== null ? `+${fx.amount}` : '';
  switch (fx.kind) {
    case 'shield':
    case 'counter': {
      const ricochet = fx.kind === 'counter';
      return (
        <>
          {actor && (ricochet ? <CounterBurst box={actor} /> : <ShieldBubble box={actor} />)}
          {fx.onStack && actor && to && chip && <Flight from={actor} to={to} text={chip} ricochet={ricochet} className="bg-lc-ink text-lc-ivory" />}
        </>
      );
    }
    case 'halve':
      return (
        <>
          {pile && <HalveSplit box={pile} />}
          {pile && to && chip && <Flight from={pile} to={to} text={chip} ricochet={false} className="bg-lc-yellow text-lc-ink" />}
        </>
      );
    case 'x2': return pile && <X2Pop box={pile} />;
    case 'reverse': return pile && <ReverseSwirl box={pile} />;
    case 'skip':
    case 'eye': return target && <SeatMark box={target} kind={fx.kind} />;
    case 'drawUntil': return target && <SeatMark box={target} kind="drawUntil" color={fx.color} />;
    case 'playAgain': return actor && <SeatMark box={actor} kind="playAgain" />;
    case 'bomb': return pile && <BombBlast pile={pile} seats={p.others} />;
    case 'duel': return pile && <DuelClash pile={pile} />;
    case 'steal': return actor && target && <CardFlight from={target} to={actor} />;
    case 'gift': return actor && target && <CardFlight from={actor} to={target} sparkle />;
    case 'swap':
      return actor && target && (
        <>
          <CardFlight from={actor} to={target} count={3} />
          <CardFlight from={target} to={actor} count={3} delay={0.05} />
        </>
      );
    case 'wild':
    case 'recycle': return null;   // the colour wave / recycle ghost above is the whole effect
  }
}
