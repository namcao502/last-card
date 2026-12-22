import { notifySettingChanged, useStoredSetting } from './hooks/useStoredSetting';

export type TableTheme = 'sunset' | 'neon' | 'tea';

export const TABLE_THEMES: readonly TableTheme[] = ['sunset', 'neon', 'tea'];
export const THEME_STORAGE_KEY = 'lc-theme';
/** Swatch for a theme picker: its frame and accent colours. */
export const TABLE_THEME_SWATCH: Record<TableTheme, string> = {
  sunset: 'linear-gradient(135deg, #c9474f, #e2b04a)',
  neon: 'linear-gradient(135deg, #5d52a6, #86c7d6)',
  tea: 'linear-gradient(135deg, #8a5a3c, #d6a84c)',
};
const DEFAULT_THEME: TableTheme = 'sunset';
/** next-themes' old storage key, read once for players who had dark mode on. */
const LEGACY_DARK_KEY = 'theme';

/** Night is the dark appearance; the other themes are light. */
export function siteMode(theme: TableTheme): 'light' | 'dark' {
  return theme === 'neon' ? 'dark' : 'light';
}

function isTableTheme(v: unknown): v is TableTheme {
  return typeof v === 'string' && (TABLE_THEMES as readonly string[]).includes(v);
}

/** Stored theme, or the default when storage is unavailable or holds an unknown value. */
export function readTableTheme(): TableTheme {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    if (isTableTheme(v)) return v;
    // Before the table theme drove the whole app, dark mode was its own switch: keep those players on dark.
    return localStorage.getItem(LEGACY_DARK_KEY) === 'dark' ? 'neon' : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function writeTableTheme(theme: TableTheme): void {
  try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* storage blocked: theme lasts for the session only */ }
  notifySettingChanged();
}

/** The table theme, live across tabs: a change in one tab (or from the profile sync) repaints every table. */
export function useTableTheme(): [TableTheme, (t: TableTheme) => void] {
  return [useStoredSetting(readTableTheme), writeTableTheme];
}
