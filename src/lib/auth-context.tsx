import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { toast } from 'sonner';
import type { Dict } from './i18n';
import { useT } from './i18n/context';

type Session = typeof import('./firebase/session');
let sessionPromise: Promise<Session> | null = null;
/** Firebase Auth is loaded on demand so the landing page paints without it (it is most of the main bundle). */
function loadSession(): Promise<Session> {
  sessionPromise ??= import('./firebase/session');
  return sessionPromise;
}

/** Map a Firebase Auth error code to a user-facing message, keeping the raw code for unmapped cases. */
function authErrorMessage(code: string, t: Dict): string {
  switch (code) {
    case 'auth/operation-not-allowed':
      return t.errors.signInDisabled;
    case 'auth/unauthorized-domain':
      return t.errors.signInDomain;
    case 'auth/popup-blocked':
      return t.errors.signInPopupBlocked;
    default:
      return t.errors.signInFailed(code);
  }
}

interface AuthCtx {
  user: User | null;
  nickname: string;
  setNickname: (n: string) => void;
  signInGoogle: () => Promise<void>;
  /** Sign in with a Google ID token (Google One Tap). */
  signInGoogleIdToken: (idToken: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  ready: boolean;
}
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [user, setUser] = useState<User | null>(null);
  const [nickname, setNick] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem('nickname') ?? '' : '';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load persisted nickname on mount (client-only)
    setNick(stored);
    // No auto sign-in: just resolve the current auth state. The user may be null.
    let unsub: (() => void) | null = null;
    let cancelled = false;
    loadSession()
      .then(({ auth, onAuthStateChanged }) => {
        if (cancelled) return;
        unsub = onAuthStateChanged(auth, (u) => {
          setUser(u);
          // Prefill the nickname from the Google profile only when the user has not set one.
          if (u && !stored && u.displayName) setNick(u.displayName.slice(0, 20));
          setReady(true);
        });
      })
      .catch((e: unknown) => {
        // A failed chunk load (offline, new deploy): practice still works, sign-in shows as signed out.
        console.error('Could not load Firebase Auth', e);
        if (!cancelled) setReady(true);
      });
    return () => { cancelled = true; unsub?.(); };
  }, []);

  const setNickname = (n: string) => { setNick(n); localStorage.setItem('nickname', n); };
  const signInGoogle = async () => {
    try {
      const { auth, signInWithPopup, GoogleAuthProvider } = await loadSession();
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      // The user dismissing the popup themselves is not an error worth surfacing.
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      toast.error(authErrorMessage(code, t));
    }
  };
  const signInGoogleIdToken = async (idToken: string) => {
    try {
      const { auth, signInWithCredential, GoogleAuthProvider } = await loadSession();
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    } catch (e) {
      toast.error(authErrorMessage((e as { code?: string }).code ?? '', t));
    }
  };
  const signOutUser = async () => {
    const { auth, signOut } = await loadSession();
    await signOut(auth);
  };

  return (
    <Ctx.Provider value={{ user, nickname, setNickname, signInGoogle, signInGoogleIdToken, signOutUser, ready }}>
      {children}
    </Ctx.Provider>
  );
}
export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used within AuthProvider');
  return c;
};
