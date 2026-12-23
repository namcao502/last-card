import { COLORS, type CardColor } from './cards';
import type { RuleConfig } from './config';

// Five-element mode (RuleConfig.elements): Metal is a fifth colour, and colours generate / overcome each other.
// green = Wood, red = Fire, yellow = Earth, white = Metal, blue = Water.

export type PlayColor = Exclude<CardColor, 'black'>;
export const ELEMENT_COLORS: readonly PlayColor[] = [...COLORS, 'white'];

const GENERATES: Record<PlayColor, PlayColor> = { green: 'red', red: 'yellow', yellow: 'white', white: 'blue', blue: 'green' };
const OVERCOMES: Record<PlayColor, PlayColor> = { green: 'yellow', yellow: 'blue', blue: 'red', red: 'white', white: 'green' };

/** The colour `color` generates: with the generate rule on, it may be played on `color`. */
export const generates = (color: PlayColor): PlayColor => GENERATES[color];
/** The colour `color` overcomes. */
export const overcomes = (color: PlayColor): PlayColor => OVERCOMES[color];

/** The colours in this game's deck. */
export const colorsOf = (config: Pick<RuleConfig, 'elements'>): readonly PlayColor[] => (config.elements ? ELEMENT_COLORS : COLORS);
