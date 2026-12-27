// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '@last-card/engine';
import { LanguageProvider } from '@/lib/i18n/context';
import type { RoomMeta, SeatRow } from '@/lib/hooks/useRoom';
import { GameSourceContext, type GameSourceValue } from './source/GameSource';
import { VictoryOverlay } from './VictoryOverlay';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const meta: RoomMeta = { code: 'ABCD', hostId: 'me', phase: 'gameOver', maxPlayers: 4, config: DEFAULT_CONFIG, isPublic: true, lateJoin: true };
const seats = [{ id: 'me', name: 'Me', isBot: false, seatIndex: 0, connected: true, handCount: 0, status: 'active', turn: false }] as SeatRow[];

describe('VictoryOverlay', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const render = (roundEnd: GameSourceValue['roundEnd']): void => {
    const source = { roundEnd } as GameSourceValue;
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={source}><VictoryOverlay meta={meta} seats={seats} winnerId="me" /></GameSourceContext.Provider>
      </LanguageProvider>,
    ));
  };
  const button = (label: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === label);

  it('VictoryOverlay_HostOnline_NewGameFirstThenBackToLobby', async () => {
    const newGame = vi.fn().mockResolvedValue(undefined);
    const onPrimary = vi.fn().mockResolvedValue(undefined);
    render({ primaryLabel: 'Back to lobby', onPrimary, onHome: vi.fn(), newGame });
    const buttons = Array.from(host.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttons).toEqual(['New game', 'Back to lobby', 'Back to home']);
    await act(async () => { button('New game')!.click(); });
    expect(newGame).toHaveBeenCalledOnce();
    expect(onPrimary).not.toHaveBeenCalled();
  });

  it('VictoryOverlay_GameNotCounted_SaysWhy', () => {
    const view = { ...meta, myResult: 'notCounted' as const };
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ roundEnd: { primaryLabel: 'Back', onPrimary: vi.fn(), onHome: vi.fn() } } as unknown as GameSourceValue}>
          <VictoryOverlay meta={view} seats={seats} winnerId="me" />
        </GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    expect(host.querySelector('[data-testid="result-stats"]')?.textContent).toContain('at least two people');
  });

  it('VictoryOverlay_Unlocks_MineLargeAndEveryonesUnderTheirName', () => {
    const view: RoomMeta = { ...meta, unlocked: { me: ['firstWin'], gil: ['overload', 'bigPlay'] } };
    const both = [...seats, { ...seats[0], id: 'gil', name: 'Gil', handCount: 3 }];
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ myId: 'me', roundEnd: { primaryLabel: 'Back', onPrimary: vi.fn(), onHome: vi.fn() } } as unknown as GameSourceValue}>
          <VictoryOverlay meta={view} seats={both} winnerId="me" />
        </GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    const mine = host.querySelector('[data-testid="unlocked-achievements"]')?.textContent;
    expect(mine).toContain('Opening win');
    expect(mine).not.toContain('Overloaded');
    expect(Array.from(host.querySelectorAll('[data-testid="standing-unlocked"]')).map((e) => e.textContent))
      .toEqual(['Unlocked: Opening win', 'Unlocked: Overloaded, Big play']);
  });

  it('VictoryOverlay_DeckRanOut_SaysFewestCardsAndPutsTheWinnerFirstOnATie', () => {
    const table = [{ ...seats[0], id: 'gil', name: 'Gil', handCount: 4 }, { ...seats[0], handCount: 4 }];
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ roundEnd: { primaryLabel: 'Back', onPrimary: vi.fn(), onHome: vi.fn() } } as unknown as GameSourceValue}>
          <VictoryOverlay meta={meta} seats={table} winnerId="me" />
        </GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    expect(host.textContent).toContain('The deck ran out: fewest cards wins');
    expect(host.querySelector('ol li')?.textContent).toContain('Me');
  });

  it('VictoryOverlay_TimeUp_SaysSo', () => {
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ roundEnd: { primaryLabel: 'Back', onPrimary: vi.fn(), onHome: vi.fn() } } as unknown as GameSourceValue}>
          <VictoryOverlay meta={meta} seats={seats} winnerId="me" timeUp />
        </GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    expect(host.textContent).toContain('Time is up: fewest cards wins');
  });

  it('VictoryOverlay_KnockedOutPlayer_RanksLast', () => {
    const table = [
      { ...seats[0], id: 'out', name: 'Out', handCount: 0, status: 'out' as const },
      { ...seats[0], id: 'far', name: 'Far', handCount: 9 },
      { ...seats[0], id: 'me', name: 'Me', handCount: 0 },
    ];
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ roundEnd: { primaryLabel: 'Back', onPrimary: vi.fn(), onHome: vi.fn() } } as unknown as GameSourceValue}>
          <VictoryOverlay meta={meta} seats={table} winnerId="me" />
        </GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    expect(Array.from(host.querySelectorAll('ol li')).map((li) => li.textContent)).toEqual([
      expect.stringContaining('Me'), expect.stringContaining('Far'), expect.stringContaining('Out'),
    ]);
  });

  it('VictoryOverlay_Practice_NoLeaderboardLine', () => {
    render({ primaryLabel: 'Play again', onPrimary: vi.fn(), onHome: vi.fn() });
    expect(host.querySelector('[data-testid="result-stats"]')).toBeNull();
  });

  it('VictoryOverlay_NotHost_RoundEndPrimaryAndAWayHome', () => {
    const onHome = vi.fn();
    render({ primaryLabel: 'Back to lobby', onPrimary: vi.fn(), onHome });
    expect(Array.from(host.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Back to lobby', 'Back to home']);
    act(() => button('Back to home')!.click());
    expect(onHome).toHaveBeenCalledOnce();
  });

  it.each([['me', 'Victory!'], ['gil', 'Me wins!']])('VictoryOverlay_SeenBy_%s_TitleAndOwnRow', (myId, title) => {
    const both = [...seats, { ...seats[0], id: 'gil', name: 'Gil', handCount: 3 }];
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ myId, roundEnd: { primaryLabel: 'Back', onPrimary: vi.fn(), onHome: vi.fn() } } as unknown as GameSourceValue}>
          <VictoryOverlay meta={meta} seats={both} winnerId="me" />
        </GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    expect(host.querySelector('h2')?.textContent).toBe(title);
    expect(host.querySelector('li[data-me]')?.textContent).toContain('(You)');
    expect(host.querySelectorAll('li[data-me]')).toHaveLength(1);
  });
});
