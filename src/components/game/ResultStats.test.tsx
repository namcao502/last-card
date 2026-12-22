// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/lib/i18n/context';

const api = vi.hoisted(() => ({ getMyStats: vi.fn() }));
vi.mock('@/lib/realtime/api', () => api);
const { ResultStats } = await import('./ResultStats');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ResultStats', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it('ResultStats_Won_ShowsPlusOneThenRank', async () => {
    api.getMyStats.mockResolvedValue({ entry: { uid: 'me', name: 'Me', photoUrl: null, wins: 4, games: 9 }, rank: 5 });
    act(() => root.render(<MemoryRouter><LanguageProvider initialLocale="en"><ResultStats result="won" /></LanguageProvider></MemoryRouter>));
    expect(host.textContent).toContain('+1 win');
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(host.textContent).toContain('Rank #5 · 4 wins in 9 games');
    });
  });
});
