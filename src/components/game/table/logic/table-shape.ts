/** The round table: an ellipse in the Stage box's own pixels, its bottom running off the screen. */
export interface TableEllipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Width of the rim around the felt. */
  band: number;
}

export interface EllipsePoint { x: number; y: number; angle: number }

// Wide screens: nearly round, as tall as the box allows with the lower part cut off. `side` leaves room for
// half a side seat (its fan is ~170px wide) when the width, not the height, limits the table (tablets).
const WIDE = { top: 34, ryOfH: 0.6, maxRound: 1.1, band: 28, side: 64 };
// Phones: as wide as the screen and taller than wide, so the hand still sits on the felt.
// `top` leaves a row under the corner controls for the clock and the notices, above the top seat's fan.
const COMPACT = { top: 76, below: 44, band: 14, side: 4 };
// Seats and arrows go around the top of the table between these angles (deg, y down: 270 = top).
// Phones use a wider arc so side seats land below the tray, in the gap above the hand.
const ARC_WIDE: [number, number] = [168, 372];
const ARC_COMPACT: [number, number] = [158, 382];
/** Outer seats sit this far in from each end of the arc, leaving room for the arrows next to me. */
const SEAT_INSET = 0.11;

export function tableEllipse(w: number, h: number, compact: boolean): TableEllipse {
  if (compact) {
    const ry = (h + COMPACT.below - COMPACT.top - COMPACT.band) / 2;
    return { cx: w / 2, cy: COMPACT.top + COMPACT.band + ry, rx: w / 2 - COMPACT.band - COMPACT.side, ry, band: COMPACT.band };
  }
  const ry = h * WIDE.ryOfH;
  const rx = Math.min(ry * WIDE.maxRound, w / 2 - WIDE.band - WIDE.side);
  return { cx: w / 2, cy: WIDE.top + WIDE.band + ry, rx, ry, band: WIDE.band };
}

/** Point at `deg` on the ellipse grown by `offset` (negative = inside), with the clockwise heading. */
export function onEllipse(e: TableEllipse, deg: number, offset = 0): EllipsePoint {
  const t = (deg * Math.PI) / 180;
  const rx = e.rx + offset;
  const ry = e.ry + offset;
  return {
    x: e.cx + rx * Math.cos(t),
    y: e.cy + ry * Math.sin(t),
    angle: (Math.atan2(ry * Math.cos(t), -rx * Math.sin(t)) * 180) / Math.PI,
  };
}

/** The angle for fraction s of the way around the seating arc. */
export function seatAngle(s: number, compact: boolean): number {
  const [a, b] = compact ? ARC_COMPACT : ARC_WIDE;
  return a + (b - a) * s;
}

/** Where n opponents sit along the arc (fractions), evenly spaced and mirror-symmetric. */
export function seatParams(n: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0.5];
  return Array.from({ length: n }, (_, k) => SEAT_INSET + ((1 - 2 * SEAT_INSET) * k) / (n - 1));
}

/** Midpoints of the gaps around the seats: me -> first, between neighbours, last -> me. */
export function gapParams(seats: readonly number[]): number[] {
  const edges = [0, ...seats, 1];
  return edges.slice(1).map((v, i) => (edges[i] + v) / 2);
}

const CLEAR_STEP = 0.002;
const MIN_SPAN = 0.012;
const ARROW_HALF = 0.05;

/**
 * Arc spans (fractions) for the direction arrows, one per gap (me -> first ... last -> me), kept at least
 * `clearPx` straight-line pixels from every seat so they never run into an avatar, its fan or its name.
 * A gap with no room left gets no arrow.
 */
export function arrowSpans(e: TableEllipse, compact: boolean, n: number, clearPx: number): [number, number][] {
  const seats = seatParams(n);
  const at = (s: number) => onEllipse(e, seatAngle(s, compact));
  const far = (s: number, seat: number) => {
    const p = at(s);
    const q = at(seat);
    return Math.hypot(p.x - q.x, p.y - q.y) >= clearPx;
  };
  // Walk away from a seat until the rim is clear of it.
  const clearOf = (seat: number, dir: 1 | -1): number => {
    let s = seat;
    while (s > 0 && s < 1 && !far(s, seat)) s += dir * CLEAR_STEP;
    return s;
  };
  const edges = [0, ...seats, 1];
  const spans: [number, number][] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = i === 0 ? 0 : clearOf(edges[i], 1);
    const hi = i === edges.length - 2 ? 1 : clearOf(edges[i + 1], -1);
    if (hi - lo < MIN_SPAN) continue;
    const mid = (lo + hi) / 2;
    const half = Math.min(ARROW_HALF, (hi - lo) / 2);
    spans.push([mid - half, mid + half]);
  }
  return spans;
}
