import { useEffect, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'motion/react';
import type { StampInfo } from './logic/stamp';
import { impactSpec, IMPACT_MS, LAND_DELAY_S, type ImpactTier } from './logic/impact';

const PARTICLES = 10;
const RADIUS = 70;

/** Paper scraps bursting from the centre of its (relative) parent; remount per `burstKey`, removes itself when done. */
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
          '--spin': `${(i % 2 === 0 ? 1 : -1) * (180 + i * 40)}deg`,
        } as CSSProperties;
        return (
          <i
            key={`${burstKey}-${i}`}
            className="puff-dot absolute -left-[5px] -top-[3.5px] h-[7px] w-[10px] rounded-[1px] bg-lc-ivory shadow-[0_1px_0_rgba(0,0,0,.25)]"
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
const CONFETTI_COLORS = ['red', 'yellow', 'green', 'blue', 'black', 'white', 'ivory'] as const;

interface ConfettiPiece { left: number; drift: number; delay: number; color: string }

function makePieces(): ConfettiPiece[] {
  return Array.from({ length: CONFETTI_PIECES }, (_, i) => {
    const c = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    return {
      left: Math.random() * 100,
      drift: (Math.random() - 0.5) * 200,
      delay: Math.random() * 0.6,
      color: c === 'white' ? '#fff' : `var(--color-lc-${c})`,   // 'ivory' resolves to --color-lc-ivory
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
          className="confetti-piece absolute -top-3 block h-[14px] w-[10px] shadow-[0_1px_0_rgba(0,0,0,.25)]"
          style={{ left: `${p.left}vw`, background: p.color, animationDelay: `${p.delay}s`, '--dx': `${p.drift}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** Rubber-stamp callout for a notable play; remount per `stampKey` (the log seq). Hidden under reduced motion. */
export function Stamp({ stamp, stampKey }: { stamp: StampInfo | null; stampKey: number }) {
  const reduced = useReducedMotion();
  if (!stamp || reduced) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2">
      <span
        key={stampKey}
        data-testid="stamp"
        className="stamp-hit block whitespace-nowrap rounded-lg border-4 border-lc-ivory px-4 py-1 font-serif text-[34px] font-black uppercase leading-tight text-white shadow-[var(--paper-lift)]"
        style={{ backgroundColor: `var(--color-lc-${stamp.color})`, color: stamp.color === 'yellow' ? 'var(--color-lc-ink)' : undefined }}
      >
        {stamp.text}
      </span>
    </span>
  );
}

/** One draw-stack landing; `key` (the new stack total's log seq) remounts it for every play. */
export interface Impact { key: number; tier: ImpactTier }

const CRACKS = [
  'M50 50 L18 30 L6 34', 'M50 50 L78 22 L92 18', 'M50 50 L84 66 L96 78',
  'M50 50 L30 82 L22 96', 'M50 50 L56 8', 'M50 50 L10 60',
];

/** Shockwave rings, cracks and a dark flash where a heavy +draw lands on the pile; hidden under reduced motion. */
export function ImpactFx({ impact }: { impact: Impact | null }) {
  const reduced = useReducedMotion();
  const [doneKey, setDoneKey] = useState<number | null>(null);
  const key = impact?.key ?? null;
  useEffect(() => {
    if (key === null) return;
    const id = setTimeout(() => setDoneKey(key), IMPACT_MS);
    return () => clearTimeout(id);
  }, [key]);
  if (!impact || impact.tier === 0 || reduced || doneKey === impact.key) return null;
  const spec = impactSpec(impact.tier);
  const delay = (extra = 0) => ({ animationDelay: `${LAND_DELAY_S + extra}s` });
  return (
    <>
      {/* Behind the cards: the felt darkens and cracks under the pile, never across the card face. */}
      {(spec.flash || spec.cracks) && (
        <span aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          {spec.flash && <i className="impact-flash absolute -inset-[120%] rounded-full" style={delay()} />}
          {spec.cracks && (
            <svg className="impact-cracks absolute -inset-[45%] h-[190%] w-[190%] overflow-visible" viewBox="0 0 100 100" style={delay()}>
              {CRACKS.map((d) => <path key={d} d={d} fill="none" stroke="rgba(20,16,12,.55)" strokeWidth="1.2" strokeLinecap="round" />)}
            </svg>
          )}
        </span>
      )}
      <span aria-hidden data-testid="impact-fx" data-tier={impact.tier} className="pointer-events-none absolute inset-0 z-30">
        {Array.from({ length: spec.rings }, (_, i) => (
          <i
            key={`${impact.key}-ring-${i}`}
            className="impact-ring absolute inset-0 rounded-2xl border-4 border-lc-ivory"
            style={{ ...delay(i * 0.09), '--ring-scale': 1.8 + impact.tier * 0.35 } as CSSProperties}
          />
        ))}
      </span>
    </>
  );
}
