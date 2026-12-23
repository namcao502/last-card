import type { AchievementId } from '@last-card/protocol';
import { AchievementIcon } from '@/components/achievements/AchievementIcon';
import { rewardBackOf } from '@/lib/card-back';
import { useT } from '@/lib/i18n/context';

/** Results screen: the achievements this game just unlocked for me. */
export function UnlockedAchievements({ ids }: { ids: AchievementId[] }) {
  const t = useT();
  return (
    <div data-testid="unlocked-achievements" className="mt-2 w-full rounded-xl bg-[var(--frame2)]/35 px-3 py-2 text-left text-sm">
      <p className="text-center font-bold">{t.achievements.newlyUnlocked}</p>
      <ul className="mt-1 space-y-1">
        {ids.map((id) => {
          const reward = rewardBackOf(id);
          return (
            <li key={id} className="flex items-center gap-2">
              <AchievementIcon id={id} className="h-4 w-4 shrink-0" />
              <span>
                <b>{t.achievements.items[id].name}</b> <span className="text-lc-ink/70">{t.achievements.items[id].hint}</span>
                {reward && <span className="block text-xs font-semibold">{t.achievements.reward(t.profile.cardBacks[reward])}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
