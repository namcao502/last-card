import { en } from './en';
import { vi } from './vi';

export type { Dict } from './en';

export const dictionaries = { en, vi };
export type Locale = keyof typeof dictionaries;

/** Cookie name that persists the user's explicit language choice. */
export const LOCALE_COOKIE = 'lang';

/**
 * Resolve the initial locale: an explicit cookie wins; otherwise fall back to the
 * browser's preferred language (Vietnamese -> `vi`), defaulting to English.
 */
export function pickLocale(cookie?: string, browserLanguage?: string | null): Locale {
  if (cookie === 'en' || cookie === 'vi') return cookie;
  if (browserLanguage?.trim().toLowerCase().startsWith('vi')) return 'vi';
  return 'en';
}

/** Read the persisted language choice from `document.cookie`, if any. */
export function readLocaleCookie(): string | undefined {
  const prefix = `${LOCALE_COOKIE}=`;
  const entry = document.cookie.split('; ').find((c) => c.startsWith(prefix));
  return entry?.slice(prefix.length);
}
