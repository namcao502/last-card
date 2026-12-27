import { expect, type Page } from '@playwright/test';

// Shared helpers for the Worker-backed specs (gameplay, online). The sign-in helper drives the Auth
// emulator's popup widget, whose DOM is owned by firebase-tools: if it shifts, fix the selectors here.

export interface CreatedRoom {
  roomId: string;
  code: string;
}

/** Sign in through the Auth emulator popup, producing a non-anonymous (google.com) user that
 *  satisfies the server's requireHuman() check. */
export async function signInViaEmulator(page: Page): Promise<void> {
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('button', { name: 'Sign in with Google' }).first().click(),
  ]);
  await popup.waitForLoadState('domcontentloaded');

  // New emulator session: add an account, optionally auto-fill it, then submit.
  // The widget binds its buttons a moment after they show, so click again until the form opens.
  const autoFill = popup.getByRole('button', { name: /auto-generate user information/i });
  await expect(async () => {
    if (!(await autoFill.isVisible())) await popup.getByRole('button', { name: /add new account/i }).click({ timeout: 1_000 });
    await expect(autoFill).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await autoFill.click();
  await popup.getByRole('button', { name: /sign in with google\.com/i }).click();

  // The main page picks up the new auth state - the header swaps to the signed-in controls.
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible({ timeout: 15_000 });
}

/** Open the home page, sign in, and return once signed in. */
export async function signIn(page: Page): Promise<void> {
  await page.goto('/');
  await signInViaEmulator(page);
}

/** Signed-in user creates a room under `name` and lands in the waiting room. */
export async function createRoom(page: Page, name: string): Promise<CreatedRoom> {
  await page.goto('/?create');
  await page.locator('#nick').fill(name);
  await page.getByRole('button', { name: 'Create room' }).click();
  await page.waitForURL(/\?room=/, { timeout: 20_000 });
  const roomId = new URL(page.url()).searchParams.get('room');
  expect(roomId).toBeTruthy();
  const code = (await page.getByText('Room code').locator('xpath=following-sibling::p').innerText()).trim();
  return { roomId: roomId as string, code };
}

/** Sign in, create a room, and add a bot (the host plus one bot can start). */
export async function createRoomWithBot(page: Page, name: string): Promise<CreatedRoom> {
  await signIn(page);
  const room = await createRoom(page, name);
  await page.getByRole('button', { name: 'Add bot' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled({ timeout: 10_000 });
  return room;
}

/** Signed-in user joins a room by code as a player and lands in its waiting room. */
export async function joinRoom(page: Page, code: string, name: string): Promise<void> {
  await page.goto('/?join');
  await page.locator('#nick').fill(name);
  await page.locator('#code').fill(code);
  await page.getByRole('button', { name: 'Join as player' }).click();
  await page.waitForURL(/\?room=/, { timeout: 20_000 });
}

/** Host presses Start game; every page in `pages` follows to /play. Do NOT goto /play by hand:
 *  navigating away aborts the in-flight startGame request. */
export async function startGame(host: Page, ...others: Page[]): Promise<void> {
  await host.getByRole('button', { name: 'Start game' }).click();
  for (const p of [host, ...others]) await p.waitForURL(/\/play\?room=/, { timeout: 20_000 });
}
