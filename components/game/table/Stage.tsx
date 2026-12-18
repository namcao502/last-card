import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Mascot } from './Mascot';

interface StageProps {
  /** Hex of the current colour: tints the felt's inner ring. */
  accent: string;
  cheerKey: number;
  /** Absolutely positioned pieces (seats, piles) placed in percent of the felt box. */
  overlay?: ReactNode;
  children: ReactNode;
}

const CLOUDS: readonly { w: number; top: string; left: string }[] = [
  { w: 120, top: '14%', left: '8%' },
  { w: 80, top: '24%', left: '78%' },
  { w: 150, top: '8%', left: '40%' },
];

/** Design size of the table box; pieces inside are laid out in px for this size. */
const BASE_W = 980;
const BASE_H = 760;
/** Widest the box gets on a landscape screen (width / height), so seats spread into the sides. */
const MAX_ASPECT = 1.6;
/** Share of the viewport height the table may fill. */
const FIT_H = 0.97;
const PHONE_MAX_W = 640;

export interface StageFit { zoom: number; width: number }

/** Scale that grows the table to fill a large screen, and its widened design width; null keeps the base layout. */
export function stageFit(vw: number, vh: number): StageFit | null {
  if (vw < PHONE_MAX_W) return null;
  const zoom = Math.min((vh * FIT_H) / BASE_H, vw / BASE_W);
  if (zoom <= 1) return null;
  return { zoom, width: Math.min(vw / zoom, BASE_H * MAX_ASPECT) };
}

function useStageFit(): StageFit | null {
  const [fit, setFit] = useState(() => stageFit(window.innerWidth, window.innerHeight));
  useEffect(() => {
    const onResize = () => setFit(stageFit(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return fit;
}

const HILL_SHADOW = 'drop-shadow(0 -2px 0 rgba(255,255,255,.35)) drop-shadow(0 6px 8px rgba(50,30,20,.18))';

export function Stage({ accent, cheerKey, overlay, children }: StageProps) {
  const fit = useStageFit();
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
            className="absolute h-[26px] rounded-full bg-lc-ivory opacity-85 before:absolute before:-top-3.5 before:left-[22%] before:h-[30px] before:w-[44%] before:rounded-full before:bg-lc-ivory before:content-['']"
            style={{ width: c.w, top: c.top, left: c.left, boxShadow: 'var(--paper-lift)' }}
          />
        ))}
      </div>
      {/* Large screens: scale every px-sized piece (cards, seats, text) with the table, and widen the box to
          the screen's aspect so the sides are used too. A Motion `scale` (not CSS zoom) lets the card
          flights (layoutId) correct for it; under zoom they start offset by the zoom factor. */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center">
      <motion.div
        layoutRoot
        className={fit ? 'relative shrink-0' : 'relative h-[min(92dvh,760px)] w-[min(980px,100vw)]'}
        style={fit ? { width: fit.width, height: BASE_H, scale: fit.zoom, originX: 0.5, originY: 1 } : undefined}
      >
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
      </motion.div>
      </div>
    </div>
  );
}
