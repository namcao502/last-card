import { z } from 'zod';
import { COLORS, DEFAULT_DECK, FIFTH_COLOR, type DeckCounts, type PlayColor } from './cards';

const count = z.number().int().min(0).max(40);
export const deckCountsSchema = z.object({
  numberPerColor: count, colorDraw2PerColor: count, colorDraw4PerColor: count,
  playAgainPerColor: count, skipPerColor: count, minusPerColor: count,
  blackDraw2: count, blackDraw4: count, blackDraw6: count, blackDraw8: count, blackDraw10: count,
  mult: count, div: count, duel: count, bomb: count,
  reverseDraw4: count, reverseDraw10: count, recycle: count, wild: count,
  eye: count, swap: count, steal: count, gift: count, drawUntilColor: count,
  shield: count, counter: count,
});

export function deckTotal(d: DeckCounts, colorCount: number = COLORS.length): number {
  const colored = colorCount * (d.numberPerColor * 11 + d.colorDraw2PerColor + d.colorDraw4PerColor +
    d.playAgainPerColor + d.skipPerColor + d.minusPerColor);
  const black = d.blackDraw2 + d.blackDraw4 + d.blackDraw6 + d.blackDraw8 + d.blackDraw10 +
    d.mult + d.div + d.duel + d.bomb + d.reverseDraw4 + d.reverseDraw10 + d.recycle + d.wild +
    d.eye + d.swap + d.steal + d.gift + d.drawUntilColor + d.shield + d.counter;
  return colored + black;
}

/** RD20: also the limit of games stored before `maxHand` was an option. */
const DEFAULT_MAX_HAND = 30;

// Win condition is fixed: empty your hand (or be the last player standing).
export const ruleConfigSchema = z.object({
  version: z.literal(1),
  startingHandSize: z.number().int().min(1).max(15),
  maxPlayers: z.number().int().min(2).max(10),
  deck: deckCountsSchema,
  /** 4, or 5 to add purple. Defaulted: configs from before the option lack it. */
  colors: z.number().int().min(4).max(5).default(4),
  /** Game length in minutes, 0 = no limit (RD24). The server runs the clock. */
  timeLimitMin: z.number().int().min(0).max(60).default(0),
  /** Holding more cards than this knocks a player out (RD20): 30, or 25 for shorter games. */
  maxHand: z.union([z.literal(25), z.literal(30)]).default(DEFAULT_MAX_HAND),
}).refine(
  (c) => c.startingHandSize * c.maxPlayers + 1 <= deckTotal(c.deck, c.colors),
  { message: 'startingHandSize x maxPlayers must leave room in the deck', path: ['startingHandSize'] },
);

export type RuleConfig = z.infer<typeof ruleConfigSchema>;

export const DEFAULT_CONFIG: RuleConfig = {
  version: 1,
  startingHandSize: 7,
  maxPlayers: 6,
  deck: DEFAULT_DECK,
  colors: 4,
  timeLimitMin: 0,
  maxHand: DEFAULT_MAX_HAND,
};

/** The colours in a game's deck. `colors` is missing on configs stored before the option (= 4). */
export function colorsOf(config: { colors?: number }): readonly PlayColor[] {
  return config.colors === 5 ? [...COLORS, FIFTH_COLOR] : COLORS;
}

/** The hand limit of a game. `maxHand` is missing on configs stored before the option (= 30). */
export const maxHandOf = (config: { maxHand?: number }): number => config.maxHand ?? DEFAULT_MAX_HAND;

type ConfigPatch = Partial<Omit<RuleConfig, 'deck'>> & { deck?: Partial<DeckCounts> };

/** Merge a partial onto defaults and VALIDATE the result (throws on invalid combos). */
export function mergeConfig(patch: ConfigPatch): RuleConfig {
  const d = DEFAULT_CONFIG;
  const merged = {
    version: 1 as const,
    startingHandSize: patch.startingHandSize ?? d.startingHandSize,
    maxPlayers: patch.maxPlayers ?? d.maxPlayers,
    deck: { ...d.deck, ...patch.deck },
    colors: patch.colors ?? d.colors,
    timeLimitMin: patch.timeLimitMin ?? d.timeLimitMin,
    maxHand: patch.maxHand ?? d.maxHand,
  };
  return ruleConfigSchema.parse(merged);
}
