import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { startOneTap } from '@/lib/one-tap';

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost']);

/** The Google client id for One Tap, or null where it must not run (unset, or the Auth emulator). */
export function oneTapClientId(): string | null {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) return null;
  // The emulator cannot verify a real Google ID token (mirrors USING_EMULATORS without loading Firebase).
  const emulated = import.meta.env.VITE_USE_EMULATORS === 'true' && LOCAL_HOSTS.has(window.location.hostname);
  return emulated ? null : clientId;
}

/** Offers "Continue as ..." (Google One Tap) to a signed-out visitor. Renders nothing itself. */
export function GoogleOneTap() {
  const { user, ready, signInGoogleIdToken } = useAuth();
  const signedOut = ready && !user;

  useEffect(() => {
    const clientId = oneTapClientId();
    if (!signedOut || !clientId) return;
    return startOneTap(clientId, (idToken) => void signInGoogleIdToken(idToken));
    // signInGoogleIdToken is recreated each render; the prompt only depends on the signed-out state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedOut]);

  return null;
}
