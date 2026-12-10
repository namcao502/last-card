import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Shared FirebaseApp; Firebase is used for Auth only (the backend is the Cloudflare Worker).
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
