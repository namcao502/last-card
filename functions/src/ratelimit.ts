// Per-user callable rate limits (pure part; the RTDB transaction lives in guard.ts).

export interface RateLimit { max: number; windowMs: number }
export interface RateWindow { start: number; count: number }

const MINUTE = 60_000;

/** Calls allowed per user per window. Generous for real play, tight enough to stop scripted spam
 *  from running up Functions / RTDB cost. Unlisted callables fall back to `default`. */
export const RATE_LIMITS = {
  createRoom: { max: 5, windowMs: MINUTE },
  submitMove: { max: 120, windowMs: MINUTE },
  forceTimeout: { max: 60, windowMs: MINUTE },
  default: { max: 30, windowMs: MINUTE },
} satisfies Record<string, RateLimit>;

export type RateLimitKey = keyof typeof RATE_LIMITS | string;

/** The window after one more call, or null when the call is over the limit. */
export function nextWindow(cur: RateWindow | null, now: number, limit: RateLimit): RateWindow | null {
  const valid = cur !== null && typeof cur.start === 'number' && typeof cur.count === 'number';
  if (!valid || now - cur.start >= limit.windowMs) return { start: now, count: 1 };
  return cur.count >= limit.max ? null : { start: cur.start, count: cur.count + 1 };
}

export function limitFor(key: RateLimitKey): RateLimit {
  return (RATE_LIMITS as Record<string, RateLimit>)[key] ?? RATE_LIMITS.default;
}
