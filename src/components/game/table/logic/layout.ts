/** Horizontal step between hand cards: overlap shrinks as the hand grows, capped at 0.66 * cardW. */
export function handStep(count: number, cardW: number, avail: number): number {
  if (count <= 1) return cardW;
  return Math.min(cardW * 0.66, (avail - cardW) / (count - 1));
}

/** Least visible strip of a covered card (x cardW) that still shows its corner number. */
const READABLE_SHARE = 0.34;

/** Splits a long hand into as few rows as keep every corner readable (at most `maxRows`). `perRow` is the longest row. */
export function handRows(count: number, cardW: number, avail: number, maxRows: number): { rows: number; perRow: number; step: number } {
  let rows = 1;
  while (rows < maxRows && handStep(Math.ceil(count / rows), cardW, avail) < cardW * READABLE_SHARE) rows += 1;
  const perRow = Math.max(1, Math.ceil(count / rows));
  return { rows, perRow, step: handStep(perRow, cardW, avail) };
}
