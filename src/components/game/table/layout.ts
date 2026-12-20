/** Horizontal step between hand cards: overlap shrinks as the hand grows, capped at 0.66 * cardW. */
export function handStep(count: number, cardW: number, avail: number): number {
  if (count <= 1) return cardW;
  return Math.min(cardW * 0.66, (avail - cardW) / (count - 1));
}
