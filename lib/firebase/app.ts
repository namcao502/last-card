'use client';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Shared FirebaseApp. The per-service modules (auth/db/functions) import this so that pulling in
// `auth` (needed everywhere) does NOT also bundle the database + functions SDKs - those load only on
// routes that import ./db or ./functions (e.g. the game/lobby), keeping the landing page light.
export const app: FirebaseApp = getApps()[0] ?? initializeApp(config);
export const USING_EMULATORS = process.env.NEXT_PUBLIC_USE_EMULATORS === 'true';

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
  const debugToken = process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN;
  if (debugToken) g.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  const siteKey = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_KEY;
  if (siteKey) {
    g.__appcheck = true;
    initializeAppCheck(app, { provider: new ReCaptchaV3Provider(siteKey), isTokenAutoRefreshEnabled: true });
  }
}
