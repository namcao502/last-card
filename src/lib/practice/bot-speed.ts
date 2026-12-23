export type BotSpeed = 'slow' | 'normal' | 'fast';

export const BOT_SPEEDS: readonly BotSpeed[] = ['slow', 'normal', 'fast'];
export const BOT_COUNTS = [1, 2, 3, 4, 5] as const;
export const DEFAULT_BOTS = 3;
export const DEFAULT_SPEED: BotSpeed = 'normal';

/** Extra pause before the first bot move when my move was the last one applied, so my card is seen landing. */
export const AFTER_MY_MOVE_MS = 600;

const DELAY_RANGE_MS: Record<BotSpeed, readonly [number, number]> = {
  slow: [2200, 2800],
  normal: [1400, 1900],
  fast: [800, 1000],
};

/** Uniform delay in the speed's range; `random` is Math.random-shaped (0 <= r < 1). */
export function botDelayMs(speed: BotSpeed, random: () => number): number {
  const [min, max] = DELAY_RANGE_MS[speed];
  return Math.round(min + random() * (max - min));
}

export function parseSpeed(raw: string | null): BotSpeed {
  return BOT_SPEEDS.find((s) => s === raw) ?? DEFAULT_SPEED;
}

export const COLOR_COUNTS = [4, 5] as const;
export type ColorCount = (typeof COLOR_COUNTS)[number];

export function parseColors(raw: string | null): ColorCount {
  return raw === '5' ? 5 : 4;
}

/** `1..5` -> the count, anything else -> null (caller decides the fallback). */
export function parseBots(raw: string | null): number | null {
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= BOT_COUNTS[0] && n <= BOT_COUNTS[BOT_COUNTS.length - 1] ? n : null;
}
