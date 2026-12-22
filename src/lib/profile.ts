import type { Profile } from '@last-card/protocol';
import { readHidePhoto, writeHidePhoto } from './avatar';
import { readCardBack, writeCardBack } from './card-back';
import { isSoundOn, setSoundOn } from './sound';
import { readTableTheme, writeTableTheme } from './theme';

export const DISPLAY_NAME_MAX = 20;

/** This device's current settings as a profile; `fallbackName` fills an empty nickname. */
export function readLocalProfile(nickname: string, fallbackName: string): Profile {
  const name = (nickname.trim() || fallbackName.trim() || 'Player').slice(0, DISPLAY_NAME_MAX);
  return {
    displayName: name,
    avatar: readHidePhoto() ? 'drawing' : 'photo',
    tableTheme: readTableTheme(),
    cardBack: readCardBack(),
    sound: isSoundOn(),
  };
}

/** Write a profile into the device settings every screen already reads. */
export function applyProfile(profile: Profile, setNickname: (name: string) => void): void {
  setNickname(profile.displayName);
  writeHidePhoto(profile.avatar === 'drawing');
  writeTableTheme(profile.tableTheme);
  writeCardBack(profile.cardBack);
  setSoundOn(profile.sound);
}
