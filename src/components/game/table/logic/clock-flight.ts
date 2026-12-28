import type { Box } from '../fx-place';

/** How high the clock hops on its way, as a share of the distance (capped, so a long trip stays on screen). */
const HOP_SHARE = 0.18;
const HOP_MAX = 60;

/** Keyframes that carry the turn clock from one seat to the next; `scale` turns screen px into the element's own px. */
export function clockFlight(from: Box, to: Box, scale: number): { transform: string }[] {
  const dx = (from.x - to.x) / scale;
  const dy = (from.y - to.y) / scale;
  const hop = Math.min(HOP_MAX, Math.hypot(dx, dy) * HOP_SHARE);
  return [
    { transform: `translate(${dx}px, ${dy}px) scale(1)` },
    { transform: `translate(${dx / 2}px, ${dy / 2 - hop}px) scale(1.5)` },
    { transform: 'translate(0px, 0px) scale(1)' },
  ];
}
