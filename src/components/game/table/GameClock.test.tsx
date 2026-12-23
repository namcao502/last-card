// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/lib/i18n/context';
import { GameSourceContext, type GameSourceValue } from '../source/GameSource';

const playSound = vi.hoisted(() => vi.fn());
vi.mock('@/lib/sound', () => ({ playSound }));
const { GameClock } = await import('./GameClock');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('GameClock', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { vi.useFakeTimers({ now: 0 }); playSound.mockClear(); host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); vi.useRealTimers(); });

  it('GameClock_ServerClockAhead_CountsDownToTheLastCallWithOneSound', () => {
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={{ clockOffsetMs: 5_000 } as GameSourceValue}><GameClock endsAt={130_000} /></GameSourceContext.Provider>
      </LanguageProvider>,
    ));
    expect(host.textContent).toBe('2:05');
    act(() => { vi.advanceTimersByTime(65_000); });
    expect(host.textContent).toContain('1:00');
    expect(host.textContent).toContain('fewest cards win');
    act(() => { vi.advanceTimersByTime(90_000); });
    expect(host.textContent).toContain('0:00');
    expect(playSound).toHaveBeenCalledTimes(1);
  });
});
