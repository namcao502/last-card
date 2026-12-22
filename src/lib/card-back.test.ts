// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { CARD_BACK_IDS } from '@last-card/protocol';
import { CARD_BACKS, readCardBack, writeCardBack } from './card-back';

describe('card back', () => {
  it('CardBacks_MatchProtocolList', () => {
    expect([...CARD_BACKS]).toEqual([...CARD_BACK_IDS]);
  });
  it('writeCardBack_SetsHtmlAttribute_ClassicRemovesIt', () => {
    writeCardBack('navy');
    expect(document.documentElement.getAttribute('data-card-back')).toBe('navy');
    expect(readCardBack()).toBe('navy');
    writeCardBack('classic');
    expect(document.documentElement.hasAttribute('data-card-back')).toBe(false);
  });
  it('readCardBack_UnknownValue_Classic', () => {
    localStorage.setItem('lc-card-back', 'rainbow');
    expect(readCardBack()).toBe('classic');
  });
});
