// Per-user rate limits on Durable Object SQLite.

export interface RateLimit { max: number; windowMs: number }
export interface RateWindow { start: number; count: number }

const MINUTE = 60_000;

/** Calls allowed per user per window. Unlisted keys fall back to `default`. */
export const RATE_LIMITS = {
  createRoom: { max: 5, windowMs: MINUTE },
  saveProfile: { max: 20, windowMs: MINUTE },
  submitMove: { max: 120, windowMs: MINUTE },
  forceTimeout: { max: 60, windowMs: MINUTE },
  default: { max: 30, windowMs: MINUTE },
} satisfies Record<string, RateLimit>;

export type RateLimitKey = keyof typeof RATE_LIMITS | string;

/** The window after one more call, or null when the call is over the limit. */
export function nextWindow(cur: RateWindow | null, now: number, limit: RateLimit): RateWindow | null {
  if (cur === null || now - cur.start >= limit.windowMs) return { start: now, count: 1 };
  return cur.count >= limit.max ? null : { start: cur.start, count: cur.count + 1 };
}

export function limitFor(key: RateLimitKey): RateLimit {
  return (RATE_LIMITS as Record<string, RateLimit>)[key] ?? RATE_LIMITS.default;
}

export const RATE_LIMIT_TABLE_SQL =
  'CREATE TABLE IF NOT EXISTS rate_limit (uid TEXT NOT NULL, key TEXT NOT NULL, start INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (uid, key))';

/** Count one call against `uid`'s `key` window; false when over the limit. Needs RATE_LIMIT_TABLE_SQL run first. */
export function consumeRate(sql: SqlStorage, uid: string, key: RateLimitKey, now: number): boolean {
  const rows = sql.exec<{ start: number; count: number }>(
    'SELECT start, count FROM rate_limit WHERE uid = ? AND key = ?', uid, key).toArray();
  const next = nextWindow(rows.length !== 0 ? rows[0] : null, now, limitFor(key));
  if (next === null) return false;
  // An upsert, not INSERT OR REPLACE: replacing also rewrites the primary-key index, a second billed row on every move.
  sql.exec(`INSERT INTO rate_limit (uid, key, start, count) VALUES (?, ?, ?, ?)
    ON CONFLICT(uid, key) DO UPDATE SET start = excluded.start, count = excluded.count`, uid, key, next.start, next.count);
  return true;
}
