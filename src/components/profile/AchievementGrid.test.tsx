// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnlockedAchievements } from '@/components/game/UnlockedAchievements';
import { LanguageProvider } from '@/lib/i18n/context';

const api = vi.hoisted(() => ({ getMyAchievements: vi.fn() }));
vi.mock('@/lib/realtime/api', () => api);
const { AchievementGrid } = await import('./AchievementGrid');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('achievements UI', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

  const render = async (node: React.ReactNode): Promise<void> => {
    await act(async () => root.render(<LanguageProvider initialLocale="en">{node}</LanguageProvider>));
  };

  it('AchievementGrid_Ready_ShowsUnlockedDateAndLockedProgress', async () => {
    api.getMyAchievements.mockResolvedValue([
      { id: 'firstGame', value: 1, goal: 1, unlockedAt: 1_766_000_000_000 },
      { id: 'regular', value: 7, goal: 25, unlockedAt: null },
      { id: 'comeback', value: 0, goal: 1, unlockedAt: null },
    ]);
    await render(<AchievementGrid />);
    expect(host.textContent).toContain('1/3');
    expect(host.querySelector('[data-testid="achievement-firstGame"]')?.textContent).toContain('Unlocked');
    const regular = host.querySelector('[data-testid="achievement-regular"]');
    expect(regular?.textContent).toContain('7/25');
    expect(regular?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('7');
    // A yes/no achievement has no bar to fill.
    expect(host.querySelector('[data-testid="achievement-comeback"] [role="progressbar"]')).toBeNull();
  });

  it('AchievementGrid_LoadFails_ShowsError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.getMyAchievements.mockRejectedValue(new Error('offline'));
    await render(<AchievementGrid />);
    expect(host.textContent).toContain('Could not load your achievements');
  });

  it('UnlockedAchievements_ListsEachName', async () => {
    await render(<UnlockedAchievements ids={['firstWin', 'comeback']} />);
    expect(host.textContent).toContain('Opening win');
    expect(host.textContent).toContain('Comeback');
  });
});
