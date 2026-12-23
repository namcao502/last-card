// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnlockedAchievements } from '@/components/game/UnlockedAchievements';
import { LanguageProvider } from '@/lib/i18n/context';

const api = vi.hoisted(() => ({ getMyAchievements: vi.fn(), saveBadge: vi.fn() }));
vi.mock('@/lib/realtime/api', () => api);
vi.mock('@/lib/auth-context', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));
const { useAchievements } = await import('@/lib/hooks/useAchievements');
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

  const Harness = () => {
    const { load, setBadge } = useAchievements();
    return <AchievementGrid load={load} onBadge={setBadge} />;
  };
  const cell = (id: string) => host.querySelector(`[data-testid="achievement-${id}"]`);
  const badgeButton = () => cell('firstGame')!.querySelector('button')!;
  const items = [
    { id: 'firstGame', value: 1, goal: 1, unlockedAt: 1_766_000_000_000 },
    { id: 'regular', value: 7, goal: 25, unlockedAt: null },
    { id: 'comeback', value: 0, goal: 1, unlockedAt: null },
  ];

  it('AchievementGrid_Ready_ShowsUnlockedDateLockedProgressAndReward', async () => {
    api.getMyAchievements.mockResolvedValue({ items, badge: null });
    await render(<Harness />);
    expect(host.textContent).toContain('1/3');
    expect(cell('firstGame')?.textContent).toContain('Unlocked');
    expect(cell('regular')?.textContent).toContain('7/25');
    expect(cell('regular')?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('7');
    expect(cell('regular')?.querySelector('button')).toBeNull(); // locked: cannot be a badge
    // A yes/no achievement has no bar to fill.
    expect(cell('comeback')?.querySelector('[role="progressbar"]')).toBeNull();
    expect(cell('comeback')?.textContent).toContain('Ember card back');
  });

  it('AchievementGrid_Badge_TogglesOnAndOff', async () => {
    api.getMyAchievements.mockResolvedValue({ items, badge: null });
    api.saveBadge.mockImplementation(async (badge: string | null) => ({ badge }));
    await render(<Harness />);
    await act(async () => badgeButton().click());
    expect(api.saveBadge).toHaveBeenLastCalledWith('firstGame');
    expect(badgeButton().getAttribute('aria-pressed')).toBe('true');
    await act(async () => badgeButton().click());
    expect(api.saveBadge).toHaveBeenLastCalledWith(null);
    expect(badgeButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('AchievementGrid_LoadFails_ShowsError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.getMyAchievements.mockRejectedValue(new Error('offline'));
    await render(<Harness />);
    expect(host.textContent).toContain('Could not load your achievements');
  });

  it('UnlockedAchievements_ListsEachName', async () => {
    await render(<UnlockedAchievements ids={['firstWin', 'comeback']} />);
    expect(host.textContent).toContain('Opening win');
    expect(host.textContent).toContain('Comeback');
  });
});
