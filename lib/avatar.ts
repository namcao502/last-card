import { Avatar, Style } from '@dicebear/core';
import notionists from '@dicebear/styles/notionists.json';

export const HIDE_PHOTO_KEY = 'lc-hide-photo';

const style = new Style(notionists);
const cache = new Map<string, string>();

/** Notionists drawing for a seed as a data URI; memoized because rendering the SVG is not free. */
export function notionistsUri(seed: string): string {
  const cached = cache.get(seed);
  if (cached !== undefined) return cached;
  const uri = new Avatar(style, { seed }).toDataUri();
  cache.set(seed, uri);
  return uri;
}

/** True when the player chose drawings over their Google photo; false when unset or storage is unavailable. */
export function readHidePhoto(): boolean {
  try {
    return localStorage.getItem(HIDE_PHOTO_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeHidePhoto(hide: boolean): void {
  try { localStorage.setItem(HIDE_PHOTO_KEY, hide ? '1' : '0'); } catch { /* storage blocked: lasts for the session only */ }
}
