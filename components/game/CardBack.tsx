import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface CardBackProps {
  small?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Normal-size card footprint: 74x106 below the sm breakpoint, 96x136 from it up. */
export const CARD_SIZE = 'h-[106px] w-[74px] sm:h-[136px] sm:w-24';

// --frame/--frame2 come from the table theme; fallbacks keep cards outside the table (lobby, info) looking right.
const BACK_PATTERN =
  'repeating-linear-gradient(135deg, var(--frame, #e2525c) 0 10px, color-mix(in oklab, var(--frame, #e2525c), #000 18%) 10px 20px)';

/** Decorative text drawn by CSS, so it is not counted as the owning button's visible label (axe label-content-name-mismatch). */
export function Glyph({ text, className }: { text: string; className?: string }) {
  return <span aria-hidden data-glyph={text} className={cn("before:content-[attr(data-glyph)]", className)} />;
}

/** Face-down card: themed diagonal stripes with a square "LC" badge (no tilted oval: that is UNO's trade dress). Same footprint as GameCard. */
export function CardBack({ small, className, style }: CardBackProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative flex shrink-0 items-center justify-center border-white shadow-lg',
        small ? 'h-14 w-10 rounded-xl border-4' : cn(CARD_SIZE, 'rounded-2xl border-[5px]'),
        className,
      )}
      style={{ backgroundImage: BACK_PATTERN, ...style }}
    >
      <span
        className={cn(
          'flex items-center justify-center bg-[var(--frame2,#f4c430)] font-black leading-none text-[#2a1d2a]',
          small ? 'h-6 w-6 rounded-md text-[9px]' : 'h-[46px] w-[46px] rounded-xl text-base',
        )}
      >
        <Glyph text="LC" />
      </span>
    </span>
  );
}
