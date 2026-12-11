import { useEffect, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'motion/react';

const PARTICLES = 10;
const RADIUS = 70;

/** White burst from the centre of its (relative) parent; remount per `burstKey`, removes itself when done. */
export function Puff({ burstKey }: { burstKey: string | null }) {
  const reduced = useReducedMotion();
  const [doneKey, setDoneKey] = useState<string | null>(null);
  if (!burstKey || reduced || doneKey === burstKey) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-30">
      {Array.from({ length: PARTICLES }, (_, i) => {
        const a = (i / PARTICLES) * Math.PI * 2;
        const style = {
          '--dx': `${Math.cos(a) * RADIUS}px`,
          '--dy': `${Math.sin(a) * RADIUS}px`,
        } as CSSProperties;
        return (
          <i
            key={`${burstKey}-${i}`}
            className="puff-dot absolute -left-[9px] -top-[9px] h-[18px] w-[18px] rounded-full bg-white opacity-90"
            style={style}
            onAnimationEnd={i === 0 ? () => setDoneKey(burstKey) : undefined}
          />
        );
      })}
    </span>
  );
}

const CONFETTI_PIECES = 80;
const CONFETTI_MS = 2600;
const CONFETTI_COLORS = ['red', 'yellow', 'green', 'blue', 'black', 'white'] as const;

interface ConfettiPiece { left: number; drift: number; delay: number; color: string }

function makePieces(): ConfettiPiece[] {
  return Array.from({ length: CONFETTI_PIECES }, (_, i) => {
    const c = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    return {
      left: Math.random() * 100,
      drift: (Math.random() - 0.5) * 200,
      delay: Math.random() * 0.6,
      color: c === 'white' ? '#fff' : `var(--color-lc-${c})`,
    };
  });
}

/** Falling confetti over the whole screen; mount it to fire, it removes itself after ~2.6s. */
export function Confetti() {
  const reduced = useReducedMotion();
  const [pieces] = useState(makePieces);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setGone(true), CONFETTI_MS);
    return () => clearTimeout(id);
  }, []);
  if (reduced || gone) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {pieces.map((p, i) => (
        <i
          key={i}
          className="confetti-piece absolute -top-3 block h-[14px] w-[10px]"
          style={{ left: `${p.left}vw`, background: p.color, animationDelay: `${p.delay}s`, '--dx': `${p.drift}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}
