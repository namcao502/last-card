import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface CardBackProps {
  small?: boolean;
  className?: string;
  style?: CSSProperties;
}

const BACK_PATTERN =
  'repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0 6px, rgba(255,255,255,0) 6px 12px)';

/** Decorative text drawn by CSS, so it is not counted as the owning button's visible label (axe label-content-name-mismatch). */
export function Glyph({ text, className }: { text: string; className?: string }) {
  return <span aria-hidden data-glyph={text} className={cn("before:content-[attr(data-glyph)]", className)} />;
}

/** Face-down card: lc-black with a diagonal weave and a square "LC" badge (no tilted oval: that is UNO's trade dress). Same footprint as GameCard. */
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
          'flex items-center justify-center rounded-md bg-lc-yellow font-black leading-none text-lc-ink',
          small ? 'h-6 w-6 text-[9px]' : 'h-11 w-11 text-base',
        )}
      >
        <Glyph text="LC" />
      </span>
    </span>
  );
}
