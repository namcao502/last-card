import { useLayoutEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { CardColor } from '@last-card/engine';
import { CARD_SUITS, COLORS } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import { Overlay } from './primitives';
import { WILD_COLORS, colorHex } from './helpers';

interface ColorDiamondProps {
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

/** Four colour tiles in a rotated 2x2 grid over the tray; Esc / backdrop cancels, Tab stays inside. */
export function ColorDiamond({ onPick, onClose }: ColorDiamondProps) {
  const t = useT();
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
          initial={{ scale: 0, rotate: 45 }}
          animate={{ scale: 1, rotate: 45 }}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className="grid h-[170px] w-[170px] grid-cols-2 gap-2 sm:h-[230px] sm:w-[230px]"
        >
          {WILD_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={t.colors[c]}
              onClick={() => onPick(c)}
              className="cursor-pointer rounded-[18px] border-[5px] border-lc-ivory font-serif text-[32px] shadow-[var(--paper-lift)] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-ivory sm:text-[40px]"
              style={{ background: `var(--paper-grain), ${colorHex(c)}`, color: c === 'yellow' ? COLORS.ink : 'var(--color-lc-ivory)' }}
            >
              <span aria-hidden className="inline-block -rotate-45">{CARD_SUITS[c]}</span>
            </button>
          ))}
        </motion.div>
    </Overlay>
  );
}
