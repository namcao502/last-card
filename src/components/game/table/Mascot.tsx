import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface MascotProps {
  /** Bump to play the cheer animation once. */
  cheerKey: number;
  className?: string;
}

/** Cat perched on top of the arch: still until it cheers when `cheerKey` changes. */
export function Mascot({ cheerKey, className }: MascotProps) {
  // Remount the svg on each new cheerKey so the one-shot animation restarts.
  const [cheering, setCheering] = useState(0);
  useEffect(() => {
    // Mirrors an external counter into a restartable CSS animation key.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (cheerKey > 0) setCheering(cheerKey);
  }, [cheerKey]);

  return (
    <div
      key={cheering}
      onAnimationEnd={() => { if (cheering > 0) setCheering(0); }}
      className={cn(
        // Sky above the top-left corner: the top of the rim is where opponents sit.
        'absolute left-[12%] top-14 z-[5] sm:top-3 h-[76px] w-[76px] -translate-x-1/2 drop-shadow-[0_6px_6px_rgba(50,30,20,.35)]',
        cheering > 0 && 'table-mascot-cheer',
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 100 100" className="h-full w-full">
        <g fill="var(--color-lc-ivory)" stroke="var(--color-lc-ivory)" strokeWidth="12" strokeLinejoin="round">
          <path d="M24 40 L30 16 L42 34 Z M76 40 L70 16 L58 34 Z" />
          <ellipse cx="50" cy="60" rx="34" ry="30" />
          <rect x="66" y="66" width="22" height="30" rx="4" transform="rotate(18 77 81)" />
        </g>
        <g stroke="#2a1d1f" strokeWidth="3" strokeLinejoin="round" fill="var(--frame2)">
          <path d="M24 40 L30 16 L42 34 Z M76 40 L70 16 L58 34 Z" />
          <ellipse cx="50" cy="60" rx="34" ry="30" />
        </g>
        <path d="M30 70 Q34 66 38 70 M62 70 Q66 66 70 70" fill="none" stroke="var(--color-lc-red)" strokeWidth="2" opacity=".6" />
        <circle cx="38" cy="56" r="5.5" fill="#2a1d1f" />
        <circle cx="62" cy="56" r="5.5" fill="#2a1d1f" />
        <circle cx="40" cy="54" r="1.8" fill="var(--color-lc-ivory)" />
        <circle cx="64" cy="54" r="1.8" fill="var(--color-lc-ivory)" />
        <path d="M43 69 Q50 76 57 69" fill="none" stroke="#2a1d1f" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="66" y="66" width="22" height="30" rx="4" fill="var(--color-lc-ivory)" stroke="#2a1d1f" strokeWidth="3" transform="rotate(18 77 81)" />
        <rect x="70" y="70" width="14" height="22" rx="2" fill="var(--color-lc-red)" transform="rotate(18 77 81)" />
      </svg>
      {/* The seasonal piece (a hat, a blossom...) set by html[data-season] in globals.css. */}
      <span aria-hidden className="mascot-piece" />
    </div>
  );
}
