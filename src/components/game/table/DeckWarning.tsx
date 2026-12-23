import { useEffect, useRef } from 'react';
import { useT } from '@/lib/i18n/context';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';

/** Warn from this many drawable cards down. */
export const DECK_LOW = 10;

interface DeckWarningProps {
  cardsLeft: number;
  passesLeft: number | null;
}

/**
 * Tag under the tray while the deck is nearly out, then a countdown of the passes that end the game (RD23).
 * It stays up as long as the risk does; the sound plays once, when the last card is gone.
 */
export function DeckWarning({ cardsLeft, passesLeft }: DeckWarningProps) {
  const t = useT();
  const out = passesLeft !== null;
  const wasOut = useRef(out);
  useEffect(() => {
    if (out && !wasOut.current) playSound('skip');
    wasOut.current = out;
  }, [out]);
  const text = out ? t.game.deckOut(passesLeft) : cardsLeft <= DECK_LOW ? t.game.deckLow(cardsLeft) : null;

  return (
    <div role="status" className="pointer-events-none absolute left-1/2 top-full z-20 mt-5 w-max max-w-[48vw] -translate-x-1/2 sm:mt-6 sm:max-w-[300px]">
      {text && (
        <p
          data-testid="deck-warning"
          data-out={out}
          className={cn(
            'rounded-xl border-2 border-lc-ivory px-3 py-1 text-center text-xs font-bold leading-snug sm:text-sm',
            out ? 'bg-lc-red text-lc-ivory' : 'bg-lc-yellow text-lc-ink',
          )}
          style={{ boxShadow: 'var(--paper-lift)' }}
        >
          {text}
        </p>
      )}
    </div>
  );
}
