// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ saveProfile: vi.fn(), getProfile: vi.fn() }));
const authMod = vi.hoisted(() => ({ auth: { currentUser: null as null | { isAnonymous: boolean; displayName: string } } }));
vi.mock('./realtime/api', () => api);
vi.mock('./firebase/auth', () => authMod);
const { queueProfileSave, AUTOSAVE_MS } = await import('./profile-autosave');
const { syncProfile } = await import('./profile-sync');
const { writeTableTheme, readTableTheme } = await import('./theme');

describe('queueProfileSave', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.resetAllMocks(); localStorage.clear(); authMod.auth.currentUser = { isAnonymous: false, displayName: 'Hana' }; });
  afterEach(() => { vi.useRealTimers(); });

  const settle = async () => { await vi.advanceTimersByTimeAsync(AUTOSAVE_MS); await vi.dynamicImportSettled(); await vi.advanceTimersByTimeAsync(0); };

  it('queueProfileSave_Burst_SavesOnceWithLatestSettings', async () => {
    writeTableTheme('neon'); queueProfileSave();
    await vi.advanceTimersByTimeAsync(AUTOSAVE_MS / 2);
    writeTableTheme('tea'); queueProfileSave();
    await settle();
    expect(api.saveProfile).toHaveBeenCalledTimes(1);
    expect(api.saveProfile.mock.calls[0][0]).toMatchObject({ tableTheme: 'tea', displayName: 'Hana' });
  });

  it('queueProfileSave_SignedOut_NoSave', async () => {
    authMod.auth.currentUser = null;
    queueProfileSave();
    await settle();
    expect(api.saveProfile).not.toHaveBeenCalled();
  });

  it('syncProfile_ChangeDuringLoad_KeepsTheLocalChange', async () => {
    let resolve!: (v: unknown) => void;
    api.getProfile.mockReturnValue(new Promise((r) => { resolve = r; }));
    const pending = syncProfile('', 'Hana', vi.fn());
    writeTableTheme('neon'); queueProfileSave();
    resolve({ displayName: 'Hana', avatar: 'photo', tableTheme: 'tea', cardBack: 'classic', sound: true });
    await pending;
    expect(readTableTheme()).toBe('neon');
  });
});
