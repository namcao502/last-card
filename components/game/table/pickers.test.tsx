// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Card } from '@last-card/engine';
import { LanguageProvider } from '@/lib/i18n/context';
import type { SeatRow } from '@/lib/hooks/useRoom';
import { TargetPicker } from './TargetPicker';
import { PeekOverlay } from './PeekOverlay';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const card = (id: string, color: Card['color'], kind: Card['kind'], value: number | null): Card => ({ id, color, kind, value });

const seat = (id: string, name: string, handCount: number, isBot = false): SeatRow =>
  ({ id, name, isBot, seatIndex: 0, connected: true, handCount, status: 'active', turn: false }) as SeatRow;

describe('table pickers', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const render = (node: React.ReactNode): void => {
    act(() => root.render(<LanguageProvider initialLocale="en">{node}</LanguageProvider>));
  };

  it('TargetPicker_Opponents_ShowsNameAndHandSizeAndPicksId', () => {
    const onPick = vi.fn();
    render(<TargetPicker card={card('e', 'black', 'eye', null)} opponents={[seat('a', 'Ann', 3), seat('b', 'Bot 1', 1, true)]} onPick={onPick} />);
    const options = host.querySelectorAll<HTMLButtonElement>('[data-testid="target-option"]');
    expect(options).toHaveLength(2);
    expect(options[0].textContent).toContain('Ann');
    expect(options[0].textContent).toContain('3 cards');
    expect(options[1].textContent).toContain('BOT');
    expect(host.textContent).toContain('Use Eye peek on whom?');
    act(() => options[1].click());
    expect(onPick).toHaveBeenCalledWith('b');
  });

  it('PeekOverlay_UnsortedHand_ShowsCardsInHandOrderWithCount', () => {
    const cards = [card('w', 'black', 'wild', null), card('b7', 'blue', 'number', 7), card('r2', 'red', 'number', 2)];
    render(<PeekOverlay peek={{ targetId: 'a', cards }} seats={[seat('a', 'Ann', 3)]} onClose={() => {}} />);
    expect(host.textContent).toContain("Ann's hand");
    expect(host.textContent).toContain('3 cards');
    // Same order as my own hand: red, then blue, then black.
    const glyphs = Array.from(host.querySelectorAll('[data-testid="peek-cards"] [data-glyph]')).map((g) => g.getAttribute('data-glyph'));
    expect(glyphs.indexOf('2')).toBeLessThan(glyphs.indexOf('7'));
    expect(glyphs.indexOf('7')).toBeLessThan(glyphs.indexOf('Wild'));
  });

  it('PeekOverlay_EmptyHand_ShowsNoCardsText', () => {
    render(<PeekOverlay peek={{ targetId: 'a', cards: [] }} seats={[seat('a', 'Ann', 0)]} onClose={() => {}} />);
    expect(host.textContent).toContain('0 cards');
    expect(host.querySelectorAll('[data-testid="peek-cards"] [data-glyph]')).toHaveLength(0);
  });
});
