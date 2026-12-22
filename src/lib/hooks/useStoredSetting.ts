import { useSyncExternalStore } from 'react';

const SETTING_EVENT = 'lc-setting';

/** Writers call this after storing a setting, so components in this tab re-read it. */
export function notifySettingChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SETTING_EVENT));
}

function subscribe(onChange: () => void): () => void {
  // 'storage' fires for writes made by other tabs; the custom event covers this tab.
  window.addEventListener('storage', onChange);
  window.addEventListener(SETTING_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SETTING_EVENT, onChange);
  };
}

/** A stored setting that stays current across this tab and every other open tab. `read` must return a primitive. */
export function useStoredSetting<T extends string | boolean>(read: () => T): T {
  return useSyncExternalStore(subscribe, read, read);
}
