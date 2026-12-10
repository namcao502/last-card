import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { db } from './firebase.js';
import { requireHuman } from './auth.js';
import { nextWindow, limitFor, type RateLimitKey, type RateWindow } from './ratelimit.js';

/**
 * Entry check for every callable: a signed-in non-anonymous caller (requireHuman) who is within
 * the per-user rate limit for `key`. Counters live at ratelimit/{uid}/{key}, which the RTDB rules
 * leave unreadable/unwritable for clients (no rule = denied). Returns the caller's uid.
 */
export async function guard(auth: CallableRequest['auth'], key: RateLimitKey): Promise<string> {
  const uid = requireHuman(auth);
  const limit = limitFor(key);
  const now = Date.now();
  const res = await db.ref(`ratelimit/${uid}/${key}`).transaction((cur: RateWindow | null) =>
    nextWindow(cur, now, limit) ?? undefined);            // undefined aborts: over the limit
  if (!res.committed) throw new HttpsError('resource-exhausted', 'Too many requests - slow down');
  return uid;
}
