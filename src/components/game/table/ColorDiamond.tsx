import { useLayoutEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { CardColor } from '@last-card/engine';
import { COLORS } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import { Overlay } from './primitives';
import { cn } from '@/lib/utils';
import { colorHex } from './logic/helpers';

interface ColorDiamondProps {
  colors: readonly CardColor[];
  onPick: (color: CardColor) => void;
  onClose: () => void;
}

/** Centre of the tray in viewport px, or null when it is not on screen. */
function trayCentre(): { x: number; y: number } | null {
  const el = document.querySelector('[data-testid="tray"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Tile `i` of five on a ring, first one on top. */
function ringSpot(i: number): { left: string; top: string } {
  const angle = (i / 5) * 2 * Math.PI;
  return { left: `${50 + 40 * Math.sin(angle)}%`, top: `${50 - 40 * Math.cos(angle)}%` };
}

/** Colour tiles over the tray: four in a rotated 2x2 grid, five on a ring. Esc / backdrop cancels, Tab stays inside. */
export function ColorDiamond({ colors, onPick, onClose }: ColorDiamondProps) {
  const t = useT();
  const ring = colors.length > 4;
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    // Measuring the tray in the DOM is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPos(trayCentre());
  }, []);

  return (
    <Overlay onClose={onClose} label={t.game.chooseColor} step="color" backdropClass="bg-black/30"
      boxClass="fixed -translate-x-1/2 -translate-y-1/2 p-8"
      boxStyle={pos ? { left: pos.x, top: pos.y } : { left: '50%', top: '40%' }}
    >
        <motion.div
          initial={{ scale: 0, rotate: ring ? 0 : 45 }}
          animate={{ scale: 1, rotate: ring ? 0 : 45 }}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className={ring ? 'relative h-[200px] w-[200px] sm:h-[min(270px,58dvh)] sm:w-[min(270px,58dvh)]' : 'grid h-[170px] w-[170px] grid-cols-2 gap-2 sm:h-[230px] sm:w-[230px]'}
        >
          {colors.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-label={t.colors[c]}
              onClick={() => onPick(c)}
              className={cn(
                'cursor-pointer border-[5px] border-lc-ivory font-serif text-[32px] shadow-[var(--paper-lift)] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-ivory sm:text-[40px]',
                ring ? 'absolute h-[39%] w-[39%] -translate-x-1/2 -translate-y-1/2 rounded-full' : 'rounded-[18px]',
              )}
              style={{ ...(ring ? ringSpot(i) : {}), background: `var(--paper-grain), ${colorHex(c)}`, color: c === 'yellow' ? COLORS.ink : 'var(--color-lc-ivory)' }}
            />
          ))}
        </motion.div>
    </Overlay>
  );
}
