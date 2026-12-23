/** Achievement ids in display order. The Worker owns the rules (worker/src/achievements.ts), the client the texts. */
export const ACHIEVEMENT_IDS = [
  'firstGame', 'regular', 'veteran',
  'firstWin', 'ace', 'legend', 'streak', 'lastStanding',
  'comeback', 'ironSkin', 'bigPlay', 'shieldMaster',
  'overload', 'collector',
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];
/** `value` is capped at `goal`; `unlockedAt` is null while locked. */
export interface AchievementStatus { id: AchievementId; value: number; goal: number; unlockedAt: number | null }
/** GET /api/achievements/me: every achievement, in display order. */
export type AchievementsResponse = AchievementStatus[];
