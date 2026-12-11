import { useCallback, useEffect, useState } from 'react';
import { SEASONS, seasonForDate, type Season } from './season';

export type SeasonSetting = 'off' | 'auto' | Season;

export const SEASON_KEY = 'lc-season';
const SEASON_EVENT = 'lc-season-change';
const HOUR_MS = 3_600_000;

export function isSeasonSetting(v: unknown): v is SeasonSetting {
  return v === 'off' || v === 'auto' || (typeof v === 'string' && (SEASONS as readonly string[]).includes(v));
}

/** Stored setting, or 'auto' when storage is unavailable or holds junk. */
export function readSeasonSetting(): SeasonSetting {
  try {
    const v = localStorage.getItem(SEASON_KEY);
    return isSeasonSetting(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function writeSeasonSetting(setting: SeasonSetting): void {
  try { localStorage.setItem(SEASON_KEY, setting); } catch { /* storage blocked: lasts for the session only */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SEASON_EVENT));
}

/** "YYYY-MM-DD" of the browser's local date. */
export function localToday(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The setting plus the season to draw now (null = off). The clock is re-read every hour so "auto" turns over at midnight. */
export function useSeason(): { setting: SeasonSetting; season: Season | null; setSetting: (s: SeasonSetting) => void } {
  const [setting, setLocal] = useState<SeasonSetting>(readSeasonSetting);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const sync = () => setLocal(readSeasonSetting());
    const onStorage = (e: StorageEvent) => { if (e.key === SEASON_KEY || e.key === null) sync(); };
    window.addEventListener(SEASON_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(SEASON_EVENT, sync); window.removeEventListener('storage', onStorage); };
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      timer = setTimeout(tick, HOUR_MS - (current % HOUR_MS));
    };
    timer = setTimeout(tick, HOUR_MS - (Date.now() % HOUR_MS));
    return () => clearTimeout(timer);
  }, []);

  const setSetting = useCallback((s: SeasonSetting) => { writeSeasonSetting(s); }, []);
  let season: Season | null;
  if (setting === 'off') season = null;
  else if (setting === 'auto') season = seasonForDate(localToday(new Date(now)));
  else season = setting;
  return { setting, season, setSetting };
}
