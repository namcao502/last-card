// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LeaderboardEntry } from '@last-card/protocol';
import { LanguageProvider } from '@/lib/i18n/context';
import { winRate } from '@/lib/hooks/useLeaderboard';
import { LeaderboardTable } from './LeaderboardTable';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const entry = (uid: string, name: string, wins: number, games: number): LeaderboardEntry => ({ uid, name, photoUrl: null, wins, games, badge: uid === 'a' ? 'legend' : null });

describe('LeaderboardTable', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it('Rows_InServerOrder_ShowRankWinsAndRateAndMarkMe', () => {
    const rows = [entry('a', 'Ann', 5, 8), entry('b', 'Ben', 2, 3)];
    act(() => root.render(<LanguageProvider initialLocale="en"><LeaderboardTable rows={rows} myUid="b" /></LanguageProvider>));
    const trs = host.querySelectorAll('[data-testid="leaderboard-row"]');
    expect(trs).toHaveLength(2);
    expect(trs[0].textContent).toContain('1');
    expect(trs[0].textContent).toContain('Ann');
    expect(trs[0].textContent).toContain('63%');
    expect(trs[0].textContent).not.toContain('You');
    expect(trs[1].textContent).toContain('Ben');
    expect(trs[1].textContent).toContain('You');
    expect(trs[0].querySelector('[data-testid="player-badge"]')?.textContent).toBe('Legend');
    expect(trs[1].querySelector('[data-testid="player-badge"]')).toBeNull();
  });

  it('WinRate_NoGames_IsZero', () => {
    expect(winRate({ wins: 0, games: 0 })).toBe(0);
    expect(winRate({ wins: 1, games: 3 })).toBe(33);
  });
});
