import { describe, expect, it } from 'vitest';
import type { AchievementStatus } from '@last-card/protocol';
import { nextAchievement } from './next-achievement';

const a = (id: AchievementStatus['id'], value: number, goal: number, unlockedAt: number | null = null): AchievementStatus => ({ id, value, goal, unlockedAt });

describe('nextAchievement', () => {
  it('nextAchievement_SomeProgress_PicksTheClosestLockedOne', () => {
    expect(nextAchievement([a('firstGame', 1, 1, 5), a('regular', 3, 25), a('bomber', 7, 10), a('comeback', 0, 1)])?.id).toBe('bomber');
  });
  it('nextAchievement_NoProgress_PicksTheSmallestGoal', () => {
    expect(nextAchievement([a('regular', 0, 25), a('firstGame', 0, 1)])?.id).toBe('firstGame');
  });
  it('nextAchievement_AllUnlocked_Null', () => {
    expect(nextAchievement([a('firstGame', 1, 1, 5)])).toBeNull();
  });
});
