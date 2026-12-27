import type { AchievementId } from '@last-card/protocol';

/** Sections of the profile's achievement list, each from easy to hard. */
export const ACHIEVEMENT_GROUPS = {
  play: ['firstGame', 'regular', 'veteran', 'collector', 'overload'],
  wins: ['firstWin', 'ace', 'legend', 'streak', 'unstoppable'],
  hardWins: ['comeback', 'survivor', 'ironSkin', 'cleanWin', 'photoFinish', 'lastStanding', 'deckOut', 'timeUp', 'fiveColors', 'bigTable'],
  attacks: ['bigPlay', 'bigHit', 'knockOut', 'bomber', 'thief', 'duelist', 'shieldMaster', 'bombBlock'],
} as const satisfies Record<string, readonly AchievementId[]>;

export type AchievementGroupId = keyof typeof ACHIEVEMENT_GROUPS;
export const ACHIEVEMENT_GROUP_IDS = Object.keys(ACHIEVEMENT_GROUPS) as AchievementGroupId[];
