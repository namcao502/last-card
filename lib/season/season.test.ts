import { describe, expect, it } from 'vitest';
import { seasonForDate } from './season';

describe('seasonForDate', () => {
  it('seasonForDate_Christmas', () => { expect(seasonForDate('2026-12-11')).toBe('christmas'); });
  it('seasonForDate_WinterAfterChristmas', () => { expect(seasonForDate('2026-12-28')).toBe('winter'); });
  it('seasonForDate_Tet', () => { expect(seasonForDate('2026-02-17')).toBe('tet'); });
  it('seasonForDate_MidAutumn', () => { expect(seasonForDate('2026-09-25')).toBe('midautumn'); });
  it('seasonForDate_Summer', () => { expect(seasonForDate('2026-07-01')).toBe('summer'); });
});
