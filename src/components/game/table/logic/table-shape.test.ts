import { describe, expect, it } from 'vitest';
import { arrowSpans, gapParams, onEllipse, seatAngle, seatParams, tableEllipse } from './table-shape';

describe('tableEllipse', () => {
  it('wide_RoundishAndCutOffBelow', () => {
    const e = tableEllipse(1000, 760, false);
    expect(e.rx / e.ry).toBeGreaterThan(0.85);
    expect(e.rx / e.ry).toBeLessThan(1.2);
    expect(e.cx).toBe(500);
    expect(e.cy + e.ry).toBeGreaterThan(760);   // the bottom of the table runs off screen
    expect(e.cy - e.ry).toBeGreaterThan(0);     // the top stays on screen
  });
  it('wide_FitsTheWidth', () => {
    const e = tableEllipse(800, 760, false);
    expect(e.cx - e.rx - e.band).toBeGreaterThanOrEqual(0);
  });
  it('wide_NarrowBox_LeavesHalfASeatOutsideTheRim', () => {
    const e = tableEllipse(768, 760, false);
    expect(e.cx - e.rx - e.band).toBeGreaterThanOrEqual(64);
  });
  it('compact_FillsTheWidthAndStaysTall', () => {
    const e = tableEllipse(390, 776, true);
    expect(e.cx - e.rx - e.band).toBeGreaterThanOrEqual(0);
    expect(e.ry).toBeGreaterThan(e.rx);
    expect(e.cy + e.ry).toBeGreaterThan(776);
  });
  it('compact_LeavesARowForNoticesAboveTheTopSeat', () => {
    const e = tableEllipse(390, 717, true);
    const fanTop = e.cy - e.ry - 58;            // the top seat's card fan rises this far over the rim
    expect(fanTop).toBeGreaterThanOrEqual(30);  // the box starts ~55px down, where the controls end
  });
});

describe('onEllipse', () => {
  const e = { cx: 500, cy: 500, rx: 400, ry: 400, band: 20 };
  it('topIsHeadingRight_Clockwise', () => {
    const p = onEllipse(e, 270);
    expect(p.x).toBeCloseTo(500);
    expect(p.y).toBeCloseTo(100);
    expect(p.angle).toBeCloseTo(0);
  });
  it('offsetGrowsOutward', () => {
    expect(onEllipse(e, 270, 10).y).toBeCloseTo(90);
    expect(onEllipse(e, 180, -10).x).toBeCloseTo(110);
  });
});

describe('seats and gaps', () => {
  it('oneOpponent_AtTheTop', () => {
    expect(seatParams(1)).toEqual([0.5]);
    expect(seatAngle(0.5, false)).toBeCloseTo(270);
    expect(seatAngle(0.5, true)).toBeCloseTo(270);
  });
  it('seatsSymmetric_GapsBetweenThem', () => {
    const s = seatParams(4);
    s.forEach((v, i) => expect(v + s[s.length - 1 - i]).toBeCloseTo(1));
    const g = gapParams(s);
    expect(g).toHaveLength(5);
    expect(g[0]).toBeLessThan(s[0]);
    expect(g[2]).toBeGreaterThan(s[1]);
    expect(g[2]).toBeLessThan(s[2]);
  });
  it('anglesRunLeftOverTheTopToTheRight', () => {
    expect(seatAngle(0, false)).toBeLessThan(270);
    expect(seatAngle(1, false)).toBeGreaterThan(270);
  });
});

describe('arrowSpans', () => {
  const dist = (e: ReturnType<typeof tableEllipse>, compact: boolean, a: number, b: number): number => {
    const p = onEllipse(e, seatAngle(a, compact));
    const q = onEllipse(e, seatAngle(b, compact));
    return Math.hypot(p.x - q.x, p.y - q.y);
  };

  it.each([[1, false], [3, false], [5, false], [3, true], [5, true]] as [number, boolean][])(
    'keepsClearOfEverySeat_n%i_compact%s', (n, compact) => {
      const e = compact ? tableEllipse(390, 776, true) : tableEllipse(1000, 760, false);
      const clear = 80;
      const seats = seatParams(n);
      const spans = arrowSpans(e, compact, n, clear);
      expect(spans.length).toBeGreaterThan(0);
      for (const [a, b] of spans) {
        expect(b).toBeGreaterThan(a);
        for (const s of seats) {
          for (let t = a; t <= b + 1e-9; t += (b - a) / 10) expect(dist(e, compact, t, s)).toBeGreaterThanOrEqual(clear - 1);
        }
      }
    });

  it('tooTightAGap_NoArrow', () => {
    const e = tableEllipse(390, 776, true);
    expect(arrowSpans(e, true, 9, 200).length).toBeLessThan(10);
  });
});
