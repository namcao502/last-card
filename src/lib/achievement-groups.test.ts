import { expect, it } from 'vitest';
import { ACHIEVEMENT_IDS } from '@last-card/protocol/achievements';
import { ACHIEVEMENT_GROUPS } from './achievement-groups';

it('AchievementGroups_EveryAchievementInExactlyOneGroup', () => {
  expect(Object.values(ACHIEVEMENT_GROUPS).flat().sort()).toEqual([...ACHIEVEMENT_IDS].sort());
});
