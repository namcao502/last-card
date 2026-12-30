// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARD_BACK_IDS } from '@last-card/protocol';
import { CARD_BACKS, readCardBack, writeCardBack } from './card-back';

describe('card back', () => {
  it('CardBacks_MatchProtocolList', () => {
    expect([...CARD_BACKS]).toEqual([...CARD_BACK_IDS]);
  });
  it('CardBacks_EachHasItsOwnArtInGlobalsCss', () => {
    // Vitest runs from the repo root.
    const css = readFileSync('src/globals.css', 'utf8');
    for (const back of CARD_BACKS) {
      const rule = new RegExp(`\\[data-card-back="${back}"\\] \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
      expect(rule).toContain(`--card-art: url("./assets/card-backs/${back}.svg")`);
      expect(rule).toMatch(/--card-back: (initial|#[0-9a-f]{6});/);
      expect(rule).toMatch(/--card-art-size: \d+px;/);
      expect(existsSync(`src/assets/card-backs/${back}.svg`)).toBe(true);
    }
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
