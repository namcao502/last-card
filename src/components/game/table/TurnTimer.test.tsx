// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/lib/i18n/context';
import { GameSourceContext, type GameSourceValue } from '../source/GameSource';
import { TurnClock } from './TurnTimer';
import { clockFlight } from './logic/clock-flight';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('clockFlight', () => {
  it('StartsAtTheOldSeat_EndsAtTheNew_InTheElementsOwnPixels', () => {
    const frames = clockFlight({ x: 300, y: 100, size: 40 }, { x: 100, y: 100, size: 40 }, 2);
    expect(frames[0].transform).toBe('translate(100px, 0px) scale(1)');
    expect(frames.at(-1)!.transform).toBe('translate(0px, 0px) scale(1)');
    expect(frames[1].transform).toBe('translate(50px, -18px) scale(1.5)'); // hops up on the way
  });
});

describe('TurnClock', () => {
  let host: HTMLDivElement;
  let root: Root;
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  const seats = (turn: 'a' | 'b' | null, deadline: number | null = 30_000) => act(() => root.render(
    <LanguageProvider initialLocale="en">
      <GameSourceContext.Provider value={{ clockOffsetMs: 0 } as GameSourceValue}>
        <div id="a">{turn === 'a' && <TurnClock deadline={deadline} />}</div>
        <div id="b">{turn === 'b' && <TurnClock deadline={deadline} />}</div>
      </GameSourceContext.Provider>
    </LanguageProvider>,
  ));
  beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
    animate.mockClear();
    (HTMLElement.prototype as { animate: unknown }).animate = animate;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.advanceTimersByTime(10_000); // the next test starts with no clock to pick up
    host.remove();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
    vi.useRealTimers();
  });

  it('OneClock_FliesOnlyWhenTheTurnPassesOn', () => {
    vi.setSystemTime(100_000);
    seats('a', 130_000);
    expect(animate).not.toHaveBeenCalled(); // first turn: nowhere to come from
    seats('a', 125_000);
    expect(animate).not.toHaveBeenCalled(); // same player again
    seats('b', 130_000);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('[data-testid="turn-clock"]')).toHaveLength(1);
  });

  it('LongGap_DoesNotFly', () => {
    vi.setSystemTime(200_000);
    seats('a', 230_000);
    seats(null);
    vi.setSystemTime(210_000);
    seats('b', 240_000);
    expect(animate).not.toHaveBeenCalled();
  });

  it('ShowsSeconds_ThenRingsAtTheEnd_AndASweepingHandWithoutADeadline', () => {
    vi.setSystemTime(300_000);
    seats('a', 330_000);
    expect(host.querySelector('[role="timer"]')!.getAttribute('aria-label')).toBe('30 seconds left');
    expect(host.querySelector('.clock-ring')).toBeNull();
    act(() => { vi.advanceTimersByTime(28_000); });
    expect(host.querySelector('.clock-ring')).not.toBeNull();
    seats('a', null);
    expect(host.querySelector('[role="timer"]')).toBeNull();
    expect(host.querySelector('.clock-hand')).not.toBeNull();
  });
});
