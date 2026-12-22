// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '@last-card/protocol';

const api = vi.hoisted(() => ({ getProfile: vi.fn(), saveProfile: vi.fn() }));
vi.mock('./realtime/api', () => api);
const { syncProfile } = await import('./profile-sync');
const { readCardBack } = await import('./card-back');
const { readHidePhoto } = await import('./avatar');
const { readTableTheme } = await import('./theme');

const saved: Profile = { displayName: 'Hana', avatar: 'drawing', tableTheme: 'tea', cardBack: 'gold', sound: false };

describe('syncProfile', () => {
  beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); });

  it('syncProfile_SavedProfile_OverridesDeviceSettings', async () => {
    api.getProfile.mockResolvedValue(saved);
    const setNickname = vi.fn();
    expect(await syncProfile('old', 'Google Name', setNickname)).toEqual(saved);
    expect(setNickname).toHaveBeenCalledWith('Hana');
    expect(readCardBack()).toBe('gold');
    expect(readHidePhoto()).toBe(true);
    expect(readTableTheme()).toBe('tea');
    expect(api.saveProfile).not.toHaveBeenCalled();
  });

  it('syncProfile_NoSavedProfile_UploadsDeviceSettings', async () => {
    api.getProfile.mockResolvedValue(null);
    api.saveProfile.mockImplementation(async (p: Profile) => p);
    await syncProfile('', 'A very long Google account name', vi.fn());
    expect(api.saveProfile).toHaveBeenCalledWith({
      displayName: 'A very long Google a', avatar: 'photo', tableTheme: 'sunset', cardBack: 'classic', sound: true,
    });
  });
});
