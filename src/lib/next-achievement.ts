import type { AchievementStatus } from '@last-card/protocol';

/** The locked achievement closest to its goal (the smaller goal on a tie), or null when everything is unlocked. */
export function nextAchievement(items: readonly AchievementStatus[]): AchievementStatus | null {
  const locked = items.filter((a) => a.unlockedAt === null);
  return [...locked].sort((a, b) => b.value / b.goal - a.value / a.goal || a.goal - b.goal)[0] ?? null;
}
