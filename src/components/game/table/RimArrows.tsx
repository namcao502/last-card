import { useState } from 'react';
import { motion, type MotionProps } from 'motion/react';
import { useTableShape } from './Stage';
import { arrowSpans, onEllipse, seatAngle, type TableEllipse } from './logic/table-shape';

// Straight-line room kept between an arrow and any seat: avatar, card fan and name label.
const CLEAR_WIDE = 96;
const CLEAR_COMPACT = 72;
const ARROW_SAMPLES = 12;

/** Motion props that draw an arrow in after a reversal (empty when nothing animates). */
type DrawIn = Pick<MotionProps, 'initial' | 'animate' | 'transition'>;

interface Arrow { path: string; head: { x: number; y: number; angle: number } }

/** One arrow per gap between seats (me -> first opponent ... last -> me), curving along the rim's middle. */
function gapArrows(e: TableEllipse, compact: boolean, opponents: number, direction: 1 | -1): Arrow[] {
  const mid = e.band / 2;
  return arrowSpans(e, compact, opponents, compact ? CLEAR_COMPACT : CLEAR_WIDE).map(([a, b]) => {
    const pts = Array.from({ length: ARROW_SAMPLES + 1 }, (_, j) =>
      onEllipse(e, seatAngle(a + ((b - a) * j) / ARROW_SAMPLES, compact), mid));
    // The path runs in the direction of play, so drawing it in (pathLength) traces the new direction.
    const run = direction === 1 ? pts : [...pts].reverse();
    const path = run.map((p, j) => `${j === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const end = run[run.length - 1];
    return { path, head: { x: end.x, y: end.y, angle: direction === 1 ? end.angle : end.angle + 180 } };
  });
}

/** Play direction: curved arrows on the rim between the seats; they swap ends when play reverses. */
export function RimArrows({ opponents, direction }: { opponents: number; direction: 1 | -1 }) {
  const shape = useTableShape();
  // The first direction shown just fades in; every later reversal swings the arrows round the table.
  const [shown, setShown] = useState(direction);
  const [reversed, setReversed] = useState(false);
  if (direction !== shown) {
    setShown(direction);
    setReversed(true);
  }
  if (!shape) return null;
  const arrows = gapArrows(shape.e, shape.compact, opponents, direction);
  const outline = shape.compact ? 6 : 9;
  const stroke = shape.compact ? 3 : 5;
  const head = shape.compact ? 'M-5 -6 L3 0 L-5 6' : 'M-8 -9 L4 0 L-8 9';

  return (
    <svg
      role="img"
      aria-label={direction === 1 ? 'clockwise' : 'counter-clockwise'}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Keyed on direction so a reversal replays it: the arcs draw themselves along the rim in the new
          direction, then the heads appear. The first direction shown just fades in. */}
      <motion.g key={direction} data-reversed={reversed ? 'true' : undefined} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
        {arrows.map((a, i) => {
          const at = `translate(${a.head.x} ${a.head.y}) rotate(${a.head.angle})`;
          const line: DrawIn = reversed ? { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.55, ease: 'easeOut' } } : {};
          const tip: DrawIn = reversed ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: 0.45, duration: 0.15 } } : {};
          return (
            <g key={i}>
              <motion.path d={a.path} stroke="var(--color-lc-ivory)" strokeWidth={outline} {...line} />
              <motion.path d={head} transform={at} stroke="var(--color-lc-ivory)" strokeWidth={outline} {...tip} />
              <motion.path d={a.path} stroke="var(--frame2)" strokeWidth={stroke} {...line} />
              <motion.path d={head} transform={at} stroke="var(--frame2)" strokeWidth={stroke} {...tip} />
            </g>
          );
        })}
      </motion.g>
    </svg>
  );
}
