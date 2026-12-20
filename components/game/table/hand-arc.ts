// Nearly straight: a slight curve for depth, but corner indices stay upright and easy to read.
const MAX_EDGE_DEG = 5;
const DEG_PER_CARD = 1;
const MAX_DROP_PX = 8;
const DROP_PER_CARD = 1.5;

/** Fan pose of card `index` in a hand of `count`: edges tilt outward and sit lower than the centre. */
export function arcPose(index: number, count: number): { rotate: number; y: number } {
  if (count <= 1) return { rotate: 0, y: 0 };
  const half = (count - 1) / 2;
  const t = (index - half) / Math.max(1, half);
  const maxDeg = Math.min(MAX_EDGE_DEG, DEG_PER_CARD * (count - 1));
  const drop = Math.min(MAX_DROP_PX, DROP_PER_CARD * (count - 1));
  return { rotate: t * maxDeg, y: t * t * drop };
}
