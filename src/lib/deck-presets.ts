import { DEFAULT_CONFIG, type RuleConfig } from '@last-card/engine';

const D = DEFAULT_CONFIG.deck;

/** Ready-made decks for the create-room form. */
export const DECK_PRESETS = {
  default: DEFAULT_CONFIG,
  lite: { ...DEFAULT_CONFIG, deck: { ...D, duel: 1, bomb: 1, eye: 1, swap: 1, steal: 1, gift: 1, reverseDraw4: 1, reverseDraw10: 1, recycle: 2 } },
  chaos: { ...DEFAULT_CONFIG, startingHandSize: 10, deck: { ...D, duel: 4, bomb: 4, mult: 6, div: 6, recycle: 6, eye: 4, swap: 4, steal: 4, gift: 4 } },
} as const satisfies Record<string, RuleConfig>;

export type DeckPresetId = keyof typeof DECK_PRESETS;
export const DECK_PRESET_IDS = Object.keys(DECK_PRESETS) as DeckPresetId[];

/** The player count is its own choice, so picking a deck keeps it. */
export function applyPreset(config: RuleConfig, id: DeckPresetId): RuleConfig {
  return { ...DECK_PRESETS[id], deck: { ...DECK_PRESETS[id].deck }, maxPlayers: config.maxPlayers };
}

/** The preset in use, or null once any other setting was changed by hand. */
export function activePreset(config: RuleConfig): DeckPresetId | null {
  const same = (a: object, b: object): boolean => {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    return Object.keys({ ...left, ...right }).every((k) => {
      const x = left[k];
      const y = right[k];
      return typeof x === 'object' && x && typeof y === 'object' && y ? same(x, y) : x === y;
    });
  };
  return DECK_PRESET_IDS.find((id) => same(applyPreset(config, id), config)) ?? null;
}
