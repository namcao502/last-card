import type { TableTheme } from '@/lib/theme';

/** Fixed star field for Night (x %, y %, size px, twinkle delay s): deterministic, so it never jumps between renders. */
const STARS: readonly [number, number, number, number][] = [
  [6, 8, 2, 0], [14, 22, 3, 1.2], [22, 6, 2, 2.1], [31, 15, 2, 0.6], [38, 4, 3, 1.8], [46, 19, 2, 2.6],
  [55, 9, 2, 0.3], [63, 24, 3, 1.5], [71, 5, 2, 2.3], [79, 17, 2, 0.9], [88, 10, 3, 1.1], [94, 26, 2, 2.8],
  [10, 34, 2, 1.7], [27, 30, 2, 0.2], [52, 33, 2, 2.4], [68, 36, 2, 1.0], [84, 32, 2, 1.9], [97, 4, 2, 0.5],
];

// x / y in % of the lantern band (which starts below the corner controls); y follows the sag of the string.
const LANTERNS: readonly { x: number; y: number; color: string; delay: number }[] = [
  { x: 5, y: 34, color: '#c9474f', delay: 0 },
  { x: 14, y: 48, color: '#d6a84c', delay: 0.8 },
  { x: 86, y: 48, color: '#c9474f', delay: 0.4 },
  { x: 95, y: 34, color: '#d6a84c', delay: 1.2 },
];

const BIRD = 'M0 4 Q4 0 8 4 Q12 0 16 4';

/** Sky decoration per table theme, drawn behind the hills and the table. Decorative only. */
export function ThemeScenery({ theme }: { theme: TableTheme }) {
  if (theme === 'neon') {
    return (
      <div aria-hidden data-testid="scenery-neon" className="pointer-events-none absolute inset-0">
        {STARS.map(([x, y, size, delay]) => (
          <span
            key={`${x}-${y}`}
            className="scenery-twinkle absolute rounded-full bg-[#f3f0ff]"
            style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `${delay}s`, boxShadow: '0 0 6px rgba(243,240,255,.8)' }}
          />
        ))}
        {/* Crescent moon in the open sky left of the table, below the corner controls: a lit disc, half covered. */}
        <span className="absolute left-[6%] top-[22%] h-14 w-14 rounded-full bg-[#f6f1dc] shadow-[0_0_40px_10px_rgba(246,241,220,.25)]" />
        <span className="absolute left-[7.6%] top-[20.6%] h-14 w-14 rounded-full" style={{ background: 'var(--sky1)' }} />
      </div>
    );
  }
  if (theme === 'tea') {
    return (
      // Starts below the corner controls so the strings never cross them; lanterns stay near the screen edges.
      <div aria-hidden data-testid="scenery-tea" className="pointer-events-none absolute inset-x-0 top-[9%] h-[18%]">
        <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M-2 4 Q9 14 21 3" stroke="#5b3b28" strokeWidth=".35" fill="none" />
          <path d="M79 3 Q91 14 102 4" stroke="#5b3b28" strokeWidth=".35" fill="none" />
        </svg>
        {LANTERNS.map((l) => (
          <span key={l.x} className="scenery-sway absolute origin-top" style={{ left: `${l.x}%`, top: `${l.y}%`, animationDelay: `${l.delay}s` }}>
            <span className="mx-auto block h-2 w-px bg-[#5b3b28]" />
            <span
              className="block h-9 w-7 -translate-x-1/2 rounded-[45%] shadow-[0_0_18px_4px_rgba(255,190,90,.35)]"
              style={{ background: `repeating-linear-gradient(90deg, rgba(0,0,0,.12) 0 2px, transparent 2px 6px), ${l.color}`, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.2), 0 0 18px 4px rgba(255,190,90,.35)' }}
            />
            <span className="mx-auto block h-1.5 w-3 -translate-x-1/2 rounded-b bg-[#5b3b28]" />
          </span>
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden data-testid="scenery-sunset" className="pointer-events-none absolute inset-0">
      {/* Low sun on the far hills, in the open sky left of the table, with a warm halo. */}
      <span
        className="absolute left-[9%] top-[30%] h-24 w-24 -translate-x-1/2 rounded-full"
        style={{ background: 'radial-gradient(circle, #ffe2a8 0 45%, #f7b77e 60%, rgba(247,183,126,0) 72%)', boxShadow: '0 0 80px 30px rgba(255,200,140,.35)' }}
      />
      {[{ x: 18, y: 14, s: 1 }, { x: 23, y: 11, s: 0.7 }, { x: 80, y: 19, s: 0.85 }].map((b) => (
        <svg key={b.x} viewBox="0 0 16 5" className="scenery-glide absolute w-8" style={{ left: `${b.x}%`, top: `${b.y}%`, scale: String(b.s) }}>
          <path d={BIRD} stroke="#7a4a4a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </svg>
      ))}
    </div>
  );
}
