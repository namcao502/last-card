import { defineConfig, devices } from '@playwright/test';

const PORT = 3210;
const baseURL = `http://127.0.0.1:${PORT}`;

// Smoke tests run against the dev server (no Firebase backend needed - they cover the public/client
// surface: landing, room popups, i18n, redirects, PWA, security headers). The in-game flow needs the
// Firebase emulators + an auth bypass and is intentionally out of scope here.
export default defineConfig({
  testDir: '.',
  outputDir: '../test-results/artifacts', // keep test-results/screens (hand-viewed screenshots) across runs
  // The emulator-backed specs (gameplay, online) run under playwright.emulator.config.ts, not here.
  testIgnore: ['**/gameplay.spec.ts', '**/online.spec.ts'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    { name: 'chromium', testIgnore: ['**/gameplay.spec.ts', '**/online.spec.ts', '**/mobile.spec.ts'], use: { ...devices['Desktop Chrome'] } },
    // Device emulation (viewport, touch, UA) only; real iOS/Android hardware can still differ.
    { name: 'mobile-webkit', testMatch: '**/mobile.spec.ts', use: { ...devices['iPhone 13'] } },
    { name: 'mobile-chromium', testMatch: '**/mobile.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT}`,
    cwd: '..', // the repo root, where vite.config.ts lives (default would be this e2e/ dir)
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
