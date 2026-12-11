import { useState, type CSSProperties } from 'react';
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
