import type { Profile } from '@last-card/protocol';
import { getProfile, saveProfile } from './realtime/api';
import { applyProfile, readLocalProfile } from './profile';
import { localChangeCount } from './profile-autosave';

/**
 * After sign-in: the account's saved profile wins over this device's settings; an account that never saved
 * one gets this device's settings uploaded, so the next device starts from them.
 */
export async function syncProfile(nickname: string, accountName: string, setNickname: (n: string) => void): Promise<Profile> {
  const before = localChangeCount();
  const saved = await getProfile();
  // Changed on the table while the profile loaded: that change is newer, and its own autosave uploads it.
  if (saved && localChangeCount() !== before) return readLocalProfile(nickname, accountName);
  if (saved) {
    applyProfile(saved, setNickname);
    return saved;
  }
  return saveProfile(readLocalProfile(nickname, accountName));
}
