import { useCallback, useState } from 'react';

export type TableTheme = 'sunset' | 'neon' | 'tea';

export const TABLE_THEMES: readonly TableTheme[] = ['sunset', 'neon', 'tea'];
export const THEME_STORAGE_KEY = 'lc-theme';
const DEFAULT_THEME: TableTheme = 'sunset';

function isTableTheme(v: unknown): v is TableTheme {
  return typeof v === 'string' && (TABLE_THEMES as readonly string[]).includes(v);
}

/** Stored theme, or the default when storage is unavailable or holds an unknown value. */
export function readTableTheme(): TableTheme {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return isTableTheme(v) ? v : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function writeTableTheme(theme: TableTheme): void {
  try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* storage blocked: theme lasts for the session only */ }
}

export function useTableTheme(): [TableTheme, (t: TableTheme) => void] {
  const [theme, setTheme] = useState<TableTheme>(readTableTheme);
  const update = useCallback((next: TableTheme) => { writeTableTheme(next); setTheme(next); }, []);
  return [theme, update];
}
