import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface CardBackProps {
  small?: boolean;
  className?: string;
  style?: CSSProperties;
}

const BACK_PATTERN =
  'repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0 6px, rgba(255,255,255,0) 6px 12px)';

/** Face-down card: lc-black with a diagonal weave and an oval "LC" mark. Same footprint as GameCard. */
export function CardBack({ small, className, style }: CardBackProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-xl border-4 border-white bg-lc-black shadow-lg',
        small ? 'h-14 w-10' : 'h-28 w-20',
        className,
      )}
      style={{ backgroundImage: BACK_PATTERN, ...style }}
    >
      <span
        className={cn(
          'flex -rotate-12 items-center justify-center rounded-[50%] bg-lc-yellow font-black leading-none text-lc-ink',
          small ? 'h-6 w-8 text-[9px]' : 'h-12 w-16 text-base',
        )}
      >
        LC
      </span>
    </span>
  );
}
