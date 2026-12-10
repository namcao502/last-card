import { defineConfig, devices } from '@playwright/test';

// Emulator-backed E2E: the full gameplay flow (sign in -> create room -> add bot -> start -> play)
// against the Firebase emulators. Run via `npm run test:e2e:gameplay`, which builds the functions
// bundle and wraps this in `firebase emulators:exec` (auth + database + functions). Kept separate
// from playwright.config.ts so the backend-free smoke suite stays fast and credential-free.
const PORT = 3211;
// 127.0.0.1, not localhost: same-site with the Auth emulator, so its sign-in popup can hand the
// result back (Chromium partitions storage across sites). See server.host in vite.config.ts.
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results/artifacts', // keep test-results/screens (hand-viewed screenshots) across runs
  testMatch: ['**/gameplay.spec.ts', '**/online.spec.ts'],
  fullyParallel: false, // a single shared emulator backend; keep room state from colliding
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // Point the client at the local emulators. The Firebase config values are placeholders - the
    // emulators ignore credentials - but the SDK still requires them to initialize.
    env: {
      VITE_USE_EMULATORS: 'true',
      VITE_FIREBASE_API_KEY: 'test-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
      // Namespace must equal the functions emulator's: for a demo- project that is the bare project id.
      VITE_FIREBASE_DATABASE_URL: 'https://demo-last-card.firebaseio.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-last-card', // must match --project in test:e2e:gameplay
      VITE_FIREBASE_APP_ID: 'test-app-id',
    },
  },
});
