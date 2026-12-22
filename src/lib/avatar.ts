import { notifySettingChanged } from './hooks/useStoredSetting';

export const HIDE_PHOTO_KEY = 'lc-hide-photo';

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
  notifySettingChanged();
}
