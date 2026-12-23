// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UnlockedMessage } from '@last-card/protocol';
import { LanguageProvider } from '@/lib/i18n/context';
import { GameSourceContext, type GameSourceValue } from '../source/GameSource';

const playSound = vi.hoisted(() => vi.fn());
vi.mock('@/lib/sound', () => ({ playSound }));
const { AchievementToast, TOAST_HOLD_MS } = await import('./AchievementToast');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('AchievementToast', () => {
  let host: HTMLDivElement;
  let root: Root;
  let push: (msg: UnlockedMessage) => void;
  const onMine = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    playSound.mockClear();
    onMine.mockClear();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    const source = {
      myId: 'me', seats: [{ id: 'me', name: 'Me' }, { id: 'gil', name: 'Gil' }],
      onUnlocked: (l: (msg: UnlockedMessage) => void) => { push = l; return () => {}; },
    } as unknown as GameSourceValue;
    act(() => root.render(
      <LanguageProvider initialLocale="en">
        <GameSourceContext.Provider value={source}><AchievementToast onMine={onMine} /></GameSourceContext.Provider>
      </LanguageProvider>,
    ));
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });
  const toast = () => host.querySelector('[data-testid="achievement-toast"]');

  it('AchievementToast_OtherPlayer_NamesThemWithoutSound', () => {
    act(() => push({ type: 'unlocked', uid: 'gil', ids: ['bigPlay'] }));
    expect(toast()?.textContent).toContain('Gil unlocked');
    expect(toast()?.textContent).toContain('Big play');
    expect(playSound).not.toHaveBeenCalled();
  });

  it('AchievementToast_Mine_PlaysSoundOncePerUnlockThenTheNext', async () => {
    act(() => push({ type: 'unlocked', uid: 'me', ids: ['bigPlay', 'collector'] }));
    expect(toast()?.getAttribute('data-mine')).toBe('true');
    expect(playSound).toHaveBeenCalledTimes(1);
    expect(onMine).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(TOAST_HOLD_MS); });
    expect(playSound).toHaveBeenCalledTimes(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(TOAST_HOLD_MS); });
    expect(playSound).toHaveBeenCalledTimes(2);
  });
});
