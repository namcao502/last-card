import { test, expect } from '@playwright/test';
import { signInViaEmulator } from './helpers/emulator';

// Backend-backed gameplay flow. Runs ONLY under playwright.emulator.config.ts via
// `npm run test:e2e:gameplay` (which boots the Auth emulator, `wrangler dev` and a dev
// server pointed at them). It exercises the real trust boundary: sign in as a non-anonymous user,
// create a room, add a bot, start the game, and confirm the authoritative engine actually runs.
//
// Sign-in goes through the shared helper in ./helpers/emulator.ts (it drives the Auth emulator popup).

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

test('the profile page lists the account achievements, all locked for a new player', async ({ page }) => {
  await page.goto('/');
  await signInViaEmulator(page);
  await page.goto('/profile');
  await expect(page.getByTestId(/^achievement-/)).toHaveCount(28, { timeout: 20_000 });
  await expect(page.getByTestId('achievement-regular')).toContainText('0/25');
});
