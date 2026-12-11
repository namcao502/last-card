import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface MascotProps {
  /** Bump to play the cheer animation once. */
  cheerKey: number;
}

/** Cat perched on top of the arch: bobs continuously, cheers when `cheerKey` changes. */
export function Mascot({ cheerKey }: MascotProps) {
  // Remount the svg on each new cheerKey so the one-shot animation restarts.
  const [cheering, setCheering] = useState(0);
  useEffect(() => {
    // Mirrors an external counter into a restartable CSS animation key.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (cheerKey > 0) setCheering(cheerKey);
  }, [cheerKey]);

  return (
    <svg
      key={cheering}
      onAnimationEnd={() => { if (cheering > 0) setCheering(0); }}
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn(
        'absolute left-[63%] top-3 z-[5] h-[76px] w-[76px] -translate-x-1/2',
        cheering > 0 ? 'table-mascot-cheer' : 'table-mascot',
      )}
    >
      <ellipse cx="50" cy="60" rx="34" ry="30" fill="var(--frame2)" stroke="#2a1d2a" strokeWidth="4" />
      <path d="M24 40 L30 16 L42 34 Z M76 40 L70 16 L58 34 Z" fill="var(--frame2)" stroke="#2a1d2a" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="38" cy="56" r="6" fill="#2a1d2a" />
      <circle cx="62" cy="56" r="6" fill="#2a1d2a" />
      <circle cx="40" cy="54" r="2" fill="#fff" />
      <circle cx="64" cy="54" r="2" fill="#fff" />
      <path d="M42 70 Q50 78 58 70" fill="none" stroke="#2a1d2a" strokeWidth="4" strokeLinecap="round" />
      <rect x="66" y="66" width="22" height="30" rx="4" fill="#fff" stroke="#2a1d2a" strokeWidth="3" transform="rotate(18 77 81)" />
    </svg>
  );
}
