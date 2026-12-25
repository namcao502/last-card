// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import type { User } from 'firebase/auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/lib/i18n/context';

const user = { uid: 'me', displayName: 'Nam', photoURL: null } as User;
const api = vi.hoisted(() => ({ listLobbies: vi.fn(), getLeaderboard: vi.fn(), getMyStats: vi.fn(), getMyAchievements: vi.fn(), saveBadge: vi.fn() }));
const callJoinRoom = vi.hoisted(() => vi.fn());
vi.mock('@/lib/realtime/api', () => api);
vi.mock('@/lib/realtime/actions', () => ({ callJoinRoom }));
vi.mock('@/lib/auth-context', () => ({ useAuth: () => ({ user, nickname: 'Nam', ready: true }) }));
const { HomePanels } = await import('./HomePanels');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const room = (code: string, players: number) => ({ code, hostName: 'Minh', players, maxPlayers: 4, createdAt: 1, deckTotal: 100, startingHandSize: 7 });
const entry = { uid: 'me', name: 'Nam', photoUrl: null, games: 9, wins: 4, badge: null };

describe('HomePanels', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement('div'); document.body.append(host); root = createRoot(host);
    api.listLobbies.mockResolvedValue([]); api.getLeaderboard.mockResolvedValue([]); api.getMyStats.mockResolvedValue(null);
    api.getMyAchievements.mockResolvedValue({ badge: null, items: [{ id: 'bomber', value: 7, goal: 10, unlockedAt: null }] });
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks(); });
  const render = () => act(async () => {
    root.render(<LanguageProvider initialLocale="en"><MemoryRouter><HomePanels user={user} /></MemoryRouter></LanguageProvider>);
  });

  it('HomePanels_NothingOnline_OnlyMyCardWithTheNextAchievement', async () => {
    await render();
    expect(Array.from(host.querySelectorAll('h2')).map((h) => h.textContent)).toEqual(['Hi, Nam']);
    expect(host.textContent).toContain('No online game counted yet');
    expect(host.querySelector('[data-testid="next-achievement"]')?.textContent).toContain('7/10');
  });

  it('HomePanels_OpenRoom_JoinsItAndSkipsFullOnes', async () => {
    api.listLobbies.mockResolvedValue([room('OPEN', 2), room('FULL', 4)]);
    api.getLeaderboard.mockResolvedValue([entry]);
    api.getMyStats.mockResolvedValue({ entry, rank: 2 });
    callJoinRoom.mockResolvedValue(undefined);
    await render();
    expect(host.textContent).toContain('4 wins in 9 games');
    expect(host.textContent).toContain('Rank #2');
    expect(host.textContent).not.toContain('FULL');
    await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label="Join OPEN"]')!.click(); });
    expect(callJoinRoom).toHaveBeenCalledWith({ code: 'OPEN', name: 'Nam', role: 'player' });
  });
});
