import { useEffect, useSyncExternalStore } from 'react';
import { useStoredSetting } from '../hooks/useStoredSetting';
import { soundAllowedHere, subscribeRoomTabs } from '../room-tabs';
import type { TableTheme } from '../theme';
import { isMusicOn, setMusicQuiet, startMusic, stopMusic } from './player';

function subscribeVisible(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}
const pageVisible = (): boolean => document.visibilityState === 'visible';

/** The table's background music: the theme's tune while it is switched on, in the tab being looked at. */
export function useTableMusic(theme: TableTheme, quiet: boolean): void {
  const on = useStoredSetting(isMusicOn);
  const visible = useSyncExternalStore(subscribeVisible, pageVisible, pageVisible);
  const here = useSyncExternalStore(subscribeRoomTabs, soundAllowedHere, soundAllowedHere);
  const play = on && visible && here;
  useEffect(() => { setMusicQuiet(quiet); }, [quiet]);
  useEffect(() => {
    if (!play) return;
    startMusic(theme);
    return stopMusic;
  }, [play, theme]);
}
