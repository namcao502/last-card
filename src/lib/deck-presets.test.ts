import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, deckTotal, mergeConfig } from '@last-card/engine';
import { setPath } from './config-fields';
import { activePreset, applyPreset, DECK_PRESET_IDS, DECK_PRESETS } from './deck-presets';

describe('deck presets', () => {
  it.each(DECK_PRESET_IDS)('%s_ValidAndDealsAFullTable', (id) => {
    const config = mergeConfig(DECK_PRESETS[id]);
    expect(deckTotal(config.deck, config.colors)).toBeGreaterThan(config.startingHandSize * config.maxPlayers);
  });
  it.each(DECK_PRESET_IDS)('%s_AppliedToAnyTableSize_KeepsPlayersAndIsActive', (id) => {
    const next = applyPreset({ ...DEFAULT_CONFIG, maxPlayers: 3, startingHandSize: 1 }, id);
    expect(next.maxPlayers).toBe(3);
    expect(next.startingHandSize).toBe(DECK_PRESETS[id].startingHandSize);
    expect(activePreset(next)).toBe(id);
  });
  it('OneCardChanged_NoPresetActive', () => {
    expect(activePreset(setPath(DEFAULT_CONFIG, 'deck.bomb', DEFAULT_CONFIG.deck.bomb + 1))).toBeNull();
  });
});
