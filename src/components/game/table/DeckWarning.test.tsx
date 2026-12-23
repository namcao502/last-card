// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/lib/i18n/context';

const playSound = vi.hoisted(() => vi.fn());
vi.mock('@/lib/sound', () => ({ playSound }));
const { DeckWarning, DECK_LOW } = await import('./DeckWarning');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('DeckWarning', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { playSound.mockClear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const show = (cardsLeft: number, passesLeft: number | null): string => {
    act(() => root.render(<LanguageProvider initialLocale="en"><DeckWarning cardsLeft={cardsLeft} passesLeft={passesLeft} /></LanguageProvider>));
    return host.textContent ?? '';
  };

  it('DeckWarning_FromPlentyToOut_WarnsThenCountsDownWithOneSound', () => {
    expect(show(DECK_LOW + 1, null)).toBe('');
    expect(show(DECK_LOW, null)).toContain('10 left');
    expect(playSound).not.toHaveBeenCalled();
    expect(show(0, 3)).toContain('3 more passes');
    expect(show(0, 1)).toContain('1 more pass in a row');
    expect(playSound).toHaveBeenCalledTimes(1);
    expect(show(1, null)).toContain('1 left'); // a card was played: the count is off again
  });
});
