import { test, expect, type Page } from '@playwright/test';

// Emulator-backed gameplay flow. Runs ONLY under playwright.emulator.config.ts via
// `npm run test:e2e:gameplay` (which boots the auth + database + functions emulators and a dev
// server pointed at them). It exercises the real trust boundary: sign in as a non-anonymous user,
// create a room, add a bot, start the game, and confirm the authoritative engine actually runs.
//
// NOTE: the sign-in helper drives the Firebase Auth emulator's popup widget. That widget's DOM is
// owned by firebase-tools and can shift between versions - if sign-in fails, adjust the selectors in
// signInViaEmulator() (they are intentionally loose/role-based to minimise that risk).

/** Sign in through the Auth emulator popup, producing a non-anonymous (google.com) user that
 *  satisfies the server's requireHuman() check. */
async function signInViaEmulator(page: Page): Promise<void> {
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('button', { name: 'Sign in with Google' }).first().click(),
  ]);
  await popup.waitForLoadState('domcontentloaded');

  // New emulator session: add an account, optionally auto-fill it, then submit.
  await popup.getByRole('button', { name: /add new account/i }).click();
  const autoFill = popup.getByRole('button', { name: /auto-generate user information/i });
  if (await autoFill.isVisible().catch(() => false)) await autoFill.click();
  await popup.getByRole('button', { name: /sign in with google\.com/i }).click();

  // The main page picks up the new auth state - the header swaps to the signed-in controls.
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible({ timeout: 15_000 });
}

test('a host can sign in, create a room, add a bot, and start a game', async ({ page }) => {
  test.setTimeout(90_000); // emulator round-trips + the bot pacing delay

  await page.goto('/');
  await signInViaEmulator(page);

  // Create a room via the home-page popup (?create renders the create form once signed in).
  await page.goto('/?create');
  await page.getByRole('button', { name: 'Create room' }).click();

  // Creating pushes /?room=<id> and opens the waiting-room popup.
  await page.waitForURL(/\?room=/, { timeout: 20_000 });
  const roomId = new URL(page.url()).searchParams.get('room');
  expect(roomId).toBeTruthy();

  // Need >= 2 players to start: the host plus one bot.
  await page.getByRole('button', { name: 'Add bot' }).click();
  const start = page.getByRole('button', { name: 'Start game' });
  await expect(start).toBeEnabled({ timeout: 10_000 });
  await start.click();

  // The lobby navigates itself to /play?room=<id> once the server flips the phase. Do NOT goto it
  // here: navigating away aborts the in-flight startGame request.
  await page.waitForURL(/\/play\?room=/, { timeout: 20_000 });

  // The draw pile is enabled only on our turn, so this proves the authoritative deal + turn
  // assignment reached the client (static page text such as "On your turn" cannot satisfy it).
  const drawPile = page.getByRole('button', { name: /^draw/ });
  await expect(drawPile).toBeEnabled({ timeout: 30_000 });

  // Hand the turn to the bot: a playable draw keeps the turn open, a second draw keeps the card and
  // passes. The turn coming back proves the driveBots trigger fired and the bot actually moved.
  for (let i = 0; i < 3 && (await drawPile.isEnabled()); i++) {
    await drawPile.click();
    await expect(drawPile).toBeDisabled({ timeout: 3_000 }).catch(() => {});
  }
  await expect(drawPile).toBeDisabled();
  await expect(drawPile).toBeEnabled({ timeout: 20_000 });
});
