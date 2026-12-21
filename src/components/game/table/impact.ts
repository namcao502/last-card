/** How hard a draw-stack play lands: 0 = no growth (shield / counter / a resolved stack), 4 = heaviest. */
export type ImpactTier = 0 | 1 | 2 | 3 | 4;

export interface ImpactSpec {
  /** Horizontal shake amplitude of the tray, in px. */
  shakePx: number;
  /** How far the tray dips on landing, in px. */
  dipPx: number;
  /** Scale the landing slot starts at before it settles (the "drop from above"). */
  dropScale: number;
  /** Shockwave rings spreading from the pile. */
  rings: number;
  cracks: boolean;
  flash: boolean;
}

const SPECS: Record<Exclude<ImpactTier, 0>, ImpactSpec> = {
  1: { shakePx: 3, dipPx: 1, dropScale: 1.06, rings: 0, cracks: false, flash: false },
  2: { shakePx: 6, dipPx: 3, dropScale: 1.12, rings: 1, cracks: false, flash: false },
  3: { shakePx: 10, dipPx: 5, dropScale: 1.2, rings: 1, cracks: false, flash: false },
  4: { shakePx: 16, dipPx: 8, dropScale: 1.3, rings: 2, cracks: true, flash: true },
};

/** Cards one update added to the stack. A stack never shrinks (/2 clears it), so a smaller non-zero
 *  total means the old stack was drawn and a new one opened before the next render. */
export function stackGrowth(prevTotal: number, total: number): number {
  if (total > prevTotal) return total - prevTotal;
  return total > 0 && total < prevTotal ? total : 0;
}

/** Tier from how many cards one play added to the stack (+4 with x2 adds 8, so it lands like a +8). */
export function impactTier(added: number): ImpactTier {
  if (added <= 0) return 0;
  if (added <= 2) return 1;
  if (added <= 4) return 2;
  if (added <= 8) return 3;
  return 4;
}

export function impactSpec(tier: Exclude<ImpactTier, 0>): ImpactSpec {
  return SPECS[tier];
}

export type StackHeat = 'calm' | 'warm' | 'hot' | 'blazing';

/** Colour step of the stack counter: it heats up as the running total climbs. */
export function stackHeat(total: number): StackHeat {
  if (total >= 20) return 'blazing';
  if (total >= 10) return 'hot';
  if (total >= 5) return 'warm';
  return 'calm';
}

/** Seconds from a play until its card lands on the pile (the fly-in spring); impact effects wait for it. */
export const LAND_DELAY_S = 0.2;
/** Every landing effect is over by then (shorter than the bots' 900ms think time). */
export const IMPACT_MS = 850;
