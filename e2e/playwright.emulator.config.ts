import { defineConfig, devices } from '@playwright/test';

// Backend-backed E2E: the full gameplay flow (sign in -> create room -> add bot -> start -> play)
// against `wrangler dev` (Worker + Durable Objects) behind the Vite proxy, with the Firebase Auth
// emulator for sign-in. Run via `npm run test:e2e:gameplay`, which wraps this in
// `firebase emulators:exec --only auth`. Kept separate from playwright.config.ts so the
// backend-free smoke suite stays fast and credential-free.
const PORT = 3211;
const WORKER_PORT = 8787; // the Vite proxy targets this port (see vite.config.ts)
const PROJECT_ID = 'demo-last-card';
// 127.0.0.1, not localhost: same-site with the Auth emulator, so its sign-in popup can hand the
// result back (Chromium partitions storage across sites). See server.host in vite.config.ts.
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results/artifacts', // keep test-results/screens (hand-viewed screenshots) across runs
  testMatch: ['**/gameplay.spec.ts', '**/online.spec.ts'],
  fullyParallel: false, // a single shared Worker backend; keep room state from colliding
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // /api/* is served by the Worker; the SPA by Vite. The emulator's tokens carry aud = PROJECT_ID.
      // wrangler needs dist/ for its assets binding (`npm run build`).
      cwd: '..', // repo root: wrangler.jsonc and dist/
      command: `npx wrangler dev --port ${WORKER_PORT} --var AUTH_EMULATOR:true --var FIREBASE_PROJECT_ID:${PROJECT_ID}`,
      url: `http://127.0.0.1:${WORKER_PORT}/api/lobbies`, // 401 without a token still proves it is up
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `npx vite --port ${PORT}`,
      cwd: '..',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // Point the client at the Auth emulator. The Firebase config values are placeholders - the
      // emulator ignores credentials - but the SDK still requires them to initialize.
      env: {
        VITE_USE_EMULATORS: 'true',
        VITE_FIREBASE_API_KEY: 'test-api-key',
        VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: PROJECT_ID, // must match --project in test:e2e:gameplay
        VITE_FIREBASE_APP_ID: 'test-app-id',
      },
    },
  ],
});
