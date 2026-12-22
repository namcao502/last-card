// Saves the device settings to the account shortly after an in-game change (theme, sound, drawings),
// so the next sign-in sync does not bring the old values back. Bursts of taps become one save.

export const AUTOSAVE_MS = 1000;
let timer: ReturnType<typeof setTimeout> | null = null;
let changeCount = 0;

/** Bumped by every in-game change; the sign-in sync compares it to skip applying stale server values. */
export function localChangeCount(): number { return changeCount; }

function readNickname(): string {
  try { return localStorage.getItem('nickname') ?? ''; } catch { return ''; }
}

async function flush(): Promise<void> {
  try {
    // On demand: callers sit on the table, which must not pull the realtime client in eagerly.
    const [{ auth }, { saveProfile }, { readLocalProfile }] = await Promise.all([
      import('./firebase/auth'), import('./realtime/api'), import('./profile'),
    ]);
    const user = auth.currentUser;
    if (!user || user.isAnonymous) return; // signed out: the setting stays on this device only
    await saveProfile(readLocalProfile(readNickname(), user.displayName ?? ''));
  } catch (e) {
    // Offline or rate limited: the device keeps the change; the next change retries.
    console.error('Profile autosave failed', e);
  }
}

/** Call after the player changes a setting from the table; the save runs AUTOSAVE_MS after the last call. */
export function queueProfileSave(): void {
  changeCount += 1;
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; void flush(); }, AUTOSAVE_MS);
}
