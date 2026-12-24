import type { CardBackId } from './index';

// No zod here: the client imports values from '@last-card/protocol/achievements' without pulling the schemas in.

/** Achievement ids in display order. The Worker owns the rules (worker/src/achievements.ts), the client the texts. */
export const ACHIEVEMENT_IDS = [
  'firstGame', 'regular', 'veteran',
  'firstWin', 'ace', 'legend', 'streak', 'lastStanding',
  'comeback', 'ironSkin', 'bigPlay', 'shieldMaster',
  'fiveColors', 'deckOut', 'bombBlock', 'duelist', 'bigTable',
  'unstoppable', 'cleanWin', 'photoFinish', 'survivor', 'timeUp', 'bomber', 'thief', 'bigHit', 'knockOut',
  'overload', 'collector',
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];
/** `value` is capped at `goal`; `unlockedAt` is null while locked. */
export interface AchievementStatus { id: AchievementId; value: number; goal: number; unlockedAt: number | null }
/** GET /api/achievements/me: every achievement in display order, and the badge shown next to the name. */
export interface AchievementsResponse { items: AchievementStatus[]; badge: AchievementId | null }

/** Card backs that come with an achievement; every other back is free. */
export const CARD_BACK_REWARDS: Partial<Record<CardBackId, AchievementId>> = { royal: 'ace', ember: 'comeback', midnight: 'collector' };
