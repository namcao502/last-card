const ARCH_CENTER = { left: 50, top: 40 };
const ARCH_RADIUS = { x: 34, y: 27 };
// Phones: side seats sit higher and wider so they clear the larger centre piles.
const ARCH_CENTER_COMPACT = { left: 50, top: 23 };
const ARCH_RADIUS_COMPACT = { x: 38, y: 10 };

/** Opponent k of n along the arch (left-middle, over the top, right-middle), in % of the stage. */
export function archSeatPos(k: number, n: number, compact = false): { left: number; top: number } {
  const center = compact ? ARCH_CENTER_COMPACT : ARCH_CENTER;
  const radius = compact ? ARCH_RADIUS_COMPACT : ARCH_RADIUS;
  if (n <= 1) return { left: center.left, top: center.top - radius.y };
  const angle = Math.PI - (k * Math.PI) / (n - 1);
  return {
    left: center.left + radius.x * Math.cos(angle),
    top: center.top - radius.y * Math.sin(angle),
  };
}

/** Horizontal step between hand cards: overlap shrinks as the hand grows, capped at 0.66 * cardW. */
export function handStep(count: number, cardW: number, avail: number): number {
  if (count <= 1) return cardW;
  return Math.min(cardW * 0.66, (avail - cardW) / (count - 1));
}
