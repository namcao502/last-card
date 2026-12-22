import type { Profile } from '@last-card/protocol';
import { getProfile, saveProfile } from './realtime/api';
import { applyProfile, readLocalProfile } from './profile';

/**
 * After sign-in: the account's saved profile wins over this device's settings; an account that never saved
 * one gets this device's settings uploaded, so the next device starts from them.
 */
export async function syncProfile(nickname: string, accountName: string, setNickname: (n: string) => void): Promise<Profile> {
  const saved = await getProfile();
  if (saved) {
    applyProfile(saved, setNickname);
    return saved;
  }
  return saveProfile(readLocalProfile(nickname, accountName));
}
