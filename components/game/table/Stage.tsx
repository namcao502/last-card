import type { CSSProperties, ReactNode } from 'react';
import { SeasonLayer } from '@/components/season/SeasonLayer';
import { Mascot } from './Mascot';

interface StageProps {
  /** Hex of the current colour: tints the felt's inner ring. */
  accent: string;
  cheerKey: number;
  /** Absolutely positioned pieces (seats, piles) placed in percent of the felt box. */
  overlay?: ReactNode;
  children: ReactNode;
}

const CLOUDS: readonly { w: number; top: string; duration: string; delay: string }[] = [
  { w: 120, top: '14%', duration: '70s', delay: '0s' },
  { w: 80, top: '24%', duration: '55s', delay: '-20s' },
  { w: 150, top: '8%', duration: '90s', delay: '-50s' },
];

const HILL_SHADOW = 'drop-shadow(0 -2px 0 rgba(255,255,255,.35)) drop-shadow(0 6px 8px rgba(50,30,20,.18))';

export function Stage({ accent, cheerKey, overlay, children }: StageProps) {
  return (
    <div
      className="absolute inset-0 overflow-hidden text-[color:var(--ink)]"
      style={{ background: 'linear-gradient(var(--sky1), var(--sky2))' }}
    >
      <svg
        aria-hidden
        viewBox="0 0 1200 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 h-[55%] w-full"
      >
        <path style={{ filter: HILL_SHADOW }} fill="var(--h1)" d="M0 230 C160 150 300 210 420 160 C560 100 700 190 860 140 C1000 100 1100 160 1200 130 V500 H0Z" />
        <path style={{ filter: HILL_SHADOW }} fill="var(--h2)" d="M0 330 C140 270 280 320 430 280 C600 235 720 310 900 270 C1040 240 1120 280 1200 260 V500 H0Z" />
        <path style={{ filter: HILL_SHADOW }} fill="var(--h3)" d="M0 420 C180 370 330 410 520 380 C700 350 860 400 1020 370 C1100 356 1160 370 1200 362 V500 H0Z" />
      </svg>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {CLOUDS.map((c) => (
          <span
            key={c.top}
            className="table-cloud absolute h-[26px] rounded-full bg-lc-ivory opacity-85 before:absolute before:-top-3.5 before:left-[22%] before:h-[30px] before:w-[44%] before:rounded-full before:bg-lc-ivory before:content-['']"
            style={{ width: c.w, top: c.top, boxShadow: 'var(--paper-lift)', animationDuration: c.duration, animationDelay: c.delay }}
          />
        ))}
      </div>
      {/* Above sky + hills, below the arch and felt: particles never cover cards. */}
      <SeasonLayer contained />
      <div className="absolute bottom-0 left-1/2 h-[min(92dvh,760px)] w-[min(980px,100vw)] -translate-x-1/2">
        <div
          aria-hidden
          className="absolute inset-x-[6px] bottom-0 top-[30px] sm:inset-x-10 sm:top-10"
          style={{
            borderRadius: '48% 48% 0 0 / 38% 38% 0 0',
            background: 'var(--paper-grain), var(--frame)',
            boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.25), 0 2px 0 rgba(0,0,0,.15), 0 24px 50px -16px rgba(50,30,20,.55)',
          }}
        >
          <div
            className="absolute inset-x-3 bottom-0 top-3 border-2 border-b-0 border-dashed border-[var(--frame2)] opacity-85"
            style={{ borderRadius: 'inherit' }}
          />
        </div>
        <div
          data-testid="felt"
          className="absolute inset-x-[22px] bottom-0 top-[52px] sm:inset-x-[70px] sm:top-[70px]"
          style={{
            borderRadius: '46% 46% 0 0 / 36% 36% 0 0',
            background: 'radial-gradient(ellipse at 50% 35%, var(--felt), var(--felt2) 75%)',
            boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.35), inset 0 12px 30px rgba(0,0,0,.35)',
            '--accent': accent,
          } as CSSProperties}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-screen"
            style={{ background: 'var(--paper-grain)' }}
          />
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
