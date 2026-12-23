import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AchievementId } from '@last-card/protocol';
import { AchievementIcon } from '@/components/achievements/AchievementIcon';
import { useT } from '@/lib/i18n/context';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { useGameSource } from '../source/GameSource';
import { seatName } from './logic/helpers';

export const TOAST_HOLD_MS = 3500;
interface Unlock { key: string; uid: string; id: AchievementId }

/**
 * "X unlocked ..." at the top of the table while the game goes on, one at a time. It never takes a tap;
 * my own is gold with a sound (`onMine` lets the mascot cheer).
 */
export function AchievementToast({ onMine }: { onMine: () => void }) {
  const t = useT();
  const { myId, seats, onUnlocked } = useGameSource();
  const [queue, setQueue] = useState<Unlock[]>([]);
  useEffect(() => onUnlocked?.(({ uid, ids }) => {
    setQueue((q) => [...q, ...ids.map((id) => ({ key: `${uid}/${id}`, uid, id }))]);
  }), [onUnlocked]);

  const current: Unlock | undefined = queue[0];
  const key = current?.key;
  const mine = current?.uid === myId;
  useEffect(() => {
    if (key === undefined) return;
    if (mine) { playSound('win'); onMine(); }
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), TOAST_HOLD_MS);
    return () => clearTimeout(timer);
  }, [key, mine, onMine]);

  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-16 z-40 flex justify-center px-3 sm:top-2">
      <AnimatePresence mode="wait">
        {current && (
          <motion.div
            key={current.key}
            data-testid="achievement-toast"
            data-mine={mine}
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className={cn(
              'flex max-w-[340px] items-center gap-2.5 rounded-full border-2 py-1 pl-1.5 pr-4 text-lc-ink shadow-[var(--paper-lift)]',
              mine ? 'border-lc-ink bg-amber-400' : 'border-[var(--frame2)] bg-lc-ivory',
            )}
          >
            <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full', mine ? 'bg-lc-ink text-amber-400' : 'bg-amber-400 text-amber-950')}>
              <AchievementIcon id={current.id} className="h-4 w-4" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-xs">{mine ? t.achievements.newlyUnlocked : t.achievements.playerUnlocked(seatName(seats, current.uid))}</span>
              <b className="block truncate text-sm">{t.achievements.items[current.id].name}</b>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
