export interface BlockedUser { uid: string; name: string }

export const BLOCKED_STORAGE_KEY = 'lc-blocked';

function isBlockedUser(v: unknown): v is BlockedUser {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o.uid === 'string' && typeof o.name === 'string';
}

/** Reads the device's block list; missing, unreadable or corrupt data gives an empty list. */
export function readBlocked(): BlockedUser[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(BLOCKED_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isBlockedUser) : [];
  } catch {
    return [];
  }
}

export function writeBlocked(list: readonly BlockedUser[]): void {
  try {
    localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or unavailable: the block still holds for this session.
  }
}

export function isBlocked(list: readonly BlockedUser[], uid: string): boolean {
  return list.some((b) => b.uid === uid);
}

export function addBlocked(list: readonly BlockedUser[], user: BlockedUser): BlockedUser[] {
  return isBlocked(list, user.uid) ? [...list] : [...list, user];
}

export function removeBlocked(list: readonly BlockedUser[], uid: string): BlockedUser[] {
  return list.filter((b) => b.uid !== uid);
}
