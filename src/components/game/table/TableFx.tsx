import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { CornerUpLeft, RefreshCcw, Shield } from 'lucide-react';
import type { StackFxKind } from './stack-fx';

/** A stack effect placed on the table: who played it, and where the stack goes next. */
export interface TableFxEvent {
  key: number;
  kind: StackFxKind;
  actorId: string;
  /** Seat the stack (or the /2 draw) travels to; null when it does not travel. */
  toId: string | null;
  /** Number on the travelling chip: the stack total, or what a /2 drew. */
  amount: number | null;
  onStack: boolean;
}

/** Centre of an element on screen and its larger side. */
interface Box { x: number; y: number; size: number }

const FX_MS = 950;
const FLIGHT_DELAY = 0.12;
const FLIGHT_S = 0.55;
const CHIP = 'flex h-9 min-w-9 items-center justify-center rounded-full border-2 border-lc-ivory px-2 text-sm font-black shadow-lg';

function boxOf(el: Element | null): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.max(r.width, r.height) };
}
const seatBox = (id: string | null): Box | null => (id ? boxOf(document.querySelector(`[data-seat-id="${id}"]`)) : null);
const pileBox = (): Box | null => boxOf(document.querySelector('[data-testid="discard-pile"]'));

/** Absolutely placed at a screen point, centred on it. */
function At({ box, children }: { box: Box; children: ReactNode }) {
  return <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: box.x, top: box.y }}>{children}</div>;
}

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

/** Shield / counter / reverse / x2 / /2 effects drawn over the whole screen at the seats and the pile they
 *  involve (measured from the DOM, so the stage's scaling does not matter). Hidden under reduced motion. */
export function TableFx({ fx }: { fx: TableFxEvent | null }) {
  const reduced = useReducedMotion();
  const [placed, setPlaced] = useState<{ key: number; actor: Box | null; to: Box | null; pile: Box | null } | null>(null);
  const [doneKey, setDoneKey] = useState<number | null>(null);
  const key = fx?.key ?? null;

  // Measure where the pieces go once per effect, after the table has rendered it.
  useLayoutEffect(() => {
    if (!fx) return;
    // Placing the effect needs the seats' on-screen boxes, which only exist after render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlaced({ key: fx.key, actor: seatBox(fx.actorId), to: seatBox(fx.toId), pile: pileBox() });
    // Only a new effect (key) is re-measured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (key === null) return;
    const id = setTimeout(() => setDoneKey(key), FX_MS);
    return () => clearTimeout(id);
  }, [key]);

  if (!fx || reduced || doneKey === fx.key || !placed || placed.key !== fx.key) return null;
  const { actor, to, pile } = placed;
  const chip = fx.amount !== null ? `+${fx.amount}` : '';
  let body: ReactNode = null;
  if (fx.kind === 'shield' || fx.kind === 'counter') {
    const ricochet = fx.kind === 'counter';
    body = (
      <>
        {actor && (ricochet ? <CounterBurst box={actor} /> : <ShieldBubble box={actor} />)}
        {fx.onStack && actor && to && chip && (
          <Flight from={actor} to={to} text={chip} ricochet={ricochet} className="bg-lc-ink text-lc-ivory" />
        )}
      </>
    );
  } else if (fx.kind === 'halve') {
    body = (
      <>
        {pile && <HalveSplit box={pile} />}
        {pile && to && chip && <Flight from={pile} to={to} text={chip} ricochet={false} className="bg-lc-yellow text-lc-ink" />}
      </>
    );
  } else if (pile) {
    body = fx.kind === 'x2' ? <X2Pop box={pile} /> : <ReverseSwirl box={pile} />;
  }
  return createPortal(
    <div data-testid="table-fx" aria-hidden className="pointer-events-none fixed inset-0 z-[55]">{body}</div>,
    document.body,
  );
}
