import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface CardBackProps {
  small?: boolean;
  large?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Word on the badge; the draw pile says what tapping it does instead of the "LC" monogram. */
  label?: string;
}

/** Normal-size card footprint: 74x106 below the sm breakpoint, 96x136 from it up. */
export const CARD_SIZE = 'h-[106px] w-[74px] sm:h-[136px] sm:w-24';
/** Centre-pile footprint: 84x118 below the sm breakpoint, 110x154 from it up. */
export const CARD_SIZE_LARGE = 'h-[118px] w-[84px] sm:h-[154px] sm:w-[110px]';

// --card-back/--card-art come from the chosen back (globals.css), --frame/--frame2 from the table theme; the fallbacks
// keep cards outside the table (lobby, info) looking right.
const back = (size: string) => `var(--paper-grain), var(--card-art) center / ${size}, var(--card-back, var(--frame, #c9474f))`;
/** Background of a face-down card. */
const CARD_BACK_ART = back('var(--card-art-size)');
/** The same for tiny cards (seat fans, card flights, previews): smaller tiles, so the art still reads. */
export const CARD_BACK_ART_SMALL = back('calc(var(--card-art-size) * .6)');

/** Decorative text drawn by CSS, so it is not counted as the owning button's visible label (axe label-content-name-mismatch). */
export function Glyph({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  return <span aria-hidden data-glyph={text} className={cn("before:content-[attr(data-glyph)]", className)} style={style} />;
}

/** Face-down card: ivory stock, a panel with the chosen back's art and a square badge ("LC" unless labelled). Same footprint as GameCard. */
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
        style={{ background: small ? CARD_BACK_ART_SMALL : CARD_BACK_ART }}
      >
        <span
          className={cn(
            'flex items-center justify-center bg-lc-ivory font-heading font-bold leading-none text-[var(--card-back,var(--frame,#c9474f))]',
            small ? 'h-5 w-5 rounded-[5px] text-[8px] shadow-[0_0_0_2px_var(--frame2,#e2b04a)]' : 'h-[42px] w-[42px] rounded-[10px] text-[17px] shadow-[0_0_0_3px_var(--frame2,#e2b04a)]',
            word && !small && 'w-[64px] text-[15px] tracking-[.04em] sm:w-[72px] sm:text-[17px]',
          )}
        >
          <Glyph text={label ?? 'LC'} />
        </span>
      </span>
    </span>
  );
}
