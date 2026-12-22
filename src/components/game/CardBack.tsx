import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface CardBackProps {
  small?: boolean;
  large?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Word in the oval; the draw pile says what tapping it does instead of the "LC" monogram. */
  label?: string;
}

/** Normal-size card footprint: 74x106 below the sm breakpoint, 96x136 from it up. */
export const CARD_SIZE = 'h-[106px] w-[74px] sm:h-[136px] sm:w-24';
/** Centre-pile footprint: 84x118 below the sm breakpoint, 110x154 from it up. */
export const CARD_SIZE_LARGE = 'h-[118px] w-[84px] sm:h-[154px] sm:w-[110px]';

// --frame/--frame2 come from the table theme; fallbacks keep cards outside the table (lobby, info) looking right.
const BACK_PATTERN = [
  'repeating-linear-gradient(45deg, transparent 0 6px, rgba(255,255,255,.14) 6px 7px)',
  'repeating-linear-gradient(-45deg, transparent 0 6px, rgba(255,255,255,.14) 6px 7px)',
  'var(--paper-grain)',
  'var(--card-back, var(--frame, #c9474f))',
].join(', ');

/** Decorative text drawn by CSS, so it is not counted as the owning button's visible label (axe label-content-name-mismatch). */
export function Glyph({ text, className }: { text: string; className?: string }) {
  return <span aria-hidden data-glyph={text} className={cn("before:content-[attr(data-glyph)]", className)} />;
}

/** Face-down card: ivory stock, themed crosshatch panel and an upright oval ("LC" unless labelled). Same footprint as GameCard. */
export function CardBack({ small, large, className, style, label }: CardBackProps) {
  const word = label !== undefined && label.length > 2;
  return (
    <span
      aria-hidden
      className={cn(
        'relative flex shrink-0 items-center justify-center bg-lc-ivory shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)]',
        small ? 'h-14 w-10 rounded-xl' : cn(large ? CARD_SIZE_LARGE : CARD_SIZE, 'rounded-[14px]'),
        className,
      )}
      style={style}
    >
      <span
        className={cn('absolute flex items-center justify-center overflow-hidden', small ? 'inset-1 rounded-lg' : 'inset-[5px] rounded-[10px]')}
        style={{ background: BACK_PATTERN }}
      >
        <span
          className={cn(
            'flex items-center justify-center rounded-[50%] bg-lc-ivory font-heading font-bold italic leading-none text-[var(--card-back,var(--frame,#c9474f))]',
            small ? 'h-5 w-6 text-[8px] shadow-[0_0_0_2px_var(--frame2,#e2b04a)]' : 'h-[38px] w-[54px] text-[17px] shadow-[0_0_0_3px_var(--frame2,#e2b04a)]',
            word && !small && 'w-[64px] text-[15px] not-italic tracking-[.04em] sm:w-[72px] sm:text-[17px]',
          )}
        >
          <Glyph text={label ?? 'LC'} />
        </span>
      </span>
    </span>
  );
}
