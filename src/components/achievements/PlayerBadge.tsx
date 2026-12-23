import type { AchievementId } from '@last-card/protocol';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';
import { AchievementIcon } from './AchievementIcon';

/** The achievement a player shows next to their name: a small coin, named for tooltips and screen readers. */
export function PlayerBadge({ id, className }: { id: AchievementId; className?: string }) {
  const t = useT();
  const { name } = t.achievements.items[id];
  return (
    <span data-testid="player-badge" title={name} className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full bg-amber-400 text-amber-950', className)}>
      <AchievementIcon id={id} className="h-[65%] w-[65%]" />
      <span className="sr-only">{name}</span>
    </span>
  );
}
