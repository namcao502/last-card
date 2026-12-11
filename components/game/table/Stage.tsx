import type { CSSProperties, ReactNode } from 'react';
import { Mascot } from './Mascot';

interface StageProps {
  /** Hex of the current colour: tints the felt's inner ring. */
  accent: string;
  cheerKey: number;
  /** Absolutely positioned pieces (seats, piles) placed in percent of the felt box. */
  overlay?: ReactNode;
  children: ReactNode;
}

const CLOUDS: readonly { w: number; h: number; top: string; duration: string; delay: string }[] = [
  { w: 180, h: 60, top: '12%', duration: '48s', delay: '0s' },
  { w: 120, h: 40, top: '22%', duration: '36s', delay: '-12s' },
  { w: 240, h: 70, top: '6%', duration: '60s', delay: '-30s' },
];

/** Themed backdrop + arched frame + felt. Children sit on the felt and may scroll inside it. */
export function Stage({ accent, cheerKey, overlay, children }: StageProps) {
  return (
    <div
      className="absolute inset-0 text-[color:var(--ink)]"
      style={{ background: 'linear-gradient(180deg, var(--bg1), var(--bg2) 55%, var(--bg3))' }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-50">
        {CLOUDS.map((c) => (
          <span
            key={c.top}
            className="table-cloud absolute rounded-full bg-white/35 blur-[2px]"
            style={{ width: c.w, height: c.h, top: c.top, animationDuration: c.duration, animationDelay: c.delay }}
          />
        ))}
      </div>
      <div className="absolute bottom-0 left-1/2 h-[min(92dvh,760px)] w-[min(980px,100vw)] -translate-x-1/2">
        <div
          aria-hidden
          className="absolute inset-x-[6px] bottom-0 top-[30px] bg-[var(--frame)] sm:inset-x-10 sm:top-10"
          style={{ borderRadius: '48% 48% 0 0 / 38% 38% 0 0', boxShadow: '0 0 0 6px var(--frame2) inset, 0 20px 60px rgba(0,0,0,.35)' }}
        />
        <div
          data-testid="felt"
          className="absolute inset-x-[22px] bottom-0 top-[52px] sm:inset-x-[70px] sm:top-[70px]"
          style={{
            borderRadius: '46% 46% 0 0 / 36% 36% 0 0',
            background: 'radial-gradient(ellipse at 50% 35%, var(--felt), var(--felt2) 75%)',
            boxShadow: 'inset 0 10px 40px rgba(0,0,0,.5)',
            '--accent': accent,
          } as CSSProperties}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-[box-shadow] duration-[400ms]"
            style={{ boxShadow: 'inset 0 0 0 4px color-mix(in oklab, var(--accent), transparent 40%)' }}
          />
          {overlay}
          {/* Interim: later tasks replace this column with seats, piles and hand. */}
          <div className="absolute inset-0 flex flex-col overflow-hidden rounded-[inherit] px-3 pb-2 pt-8 sm:px-6">
            <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-2">{children}</div>
          </div>
        </div>
        <Mascot cheerKey={cheerKey} />
      </div>
    </div>
  );
}
