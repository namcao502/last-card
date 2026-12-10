import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Shared FirebaseApp. The per-service modules (auth/db/functions) import this so that pulling in
// `auth` (needed everywhere) does NOT also bundle the database + functions SDKs - those load only on
// routes that import ./db or ./functions (e.g. the game/lobby), keeping the landing page light.
export const app: FirebaseApp = getApps()[0] ?? initializeApp(config);
export const USING_EMULATORS = import.meta.env.VITE_USE_EMULATORS === 'true';

/** Run an emulator-connect once per browser session (guards against HMR re-running module init). */
export function connectEmulatorOnce(key: string, connect: () => void): void {
  const g = globalThis as Record<string, unknown>;
  if (typeof window !== 'undefined' && USING_EMULATORS && !g[key]) {
    g[key] = true;
    connect();
  }
}

// App Check (anti-abuse): inert unless a reCAPTCHA v3 site key is configured; skipped under
// emulators. See docs/app-check-setup.md.
const g = globalThis as Record<string, unknown>;
if (typeof window !== 'undefined' && !USING_EMULATORS && !g.__appcheck) {
  const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  if (debugToken) g.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_KEY;
  if (siteKey) {
    g.__appcheck = true;
    initializeAppCheck(app, { provider: new ReCaptchaV3Provider(siteKey), isTokenAutoRefreshEnabled: true });
  }
}
