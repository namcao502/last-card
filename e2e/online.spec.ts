import { mkdirSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { createRoom, createRoomWithBot, joinRoom, signIn, startGame } from './helpers/emulator';

// Online (Worker + Auth emulator backed) specs: optimistic play vs the server, and room chat between two people.
// Runs only under playwright.emulator.config.ts (`npm run test:e2e:gameplay`).

const SCREENS_DIR = 'test-results/screens';

// How the room WebSocket treats a client "move" action: pass it through, answer it with an error
// result, or hold it back to simulate a slow server.
const ROOM_WS = /\/api\/rooms\/\w+\/ws$/;
type MoveMode = 'pass' | 'reject' | 'slow';
const SLOW_MS = 2_000;

const drawPile = (page: Page) => page.getByRole('button', { name: /^draw/ });
const handCards = (page: Page) => page.getByTestId('hand-card');
// A plain number card (no color/target prompt) that is playable: not dimmed, and only on our turn.
const playableNumber = (page: Page) =>
  page.locator('[data-testid="hand-card"] button:not([data-dimmed])').and(page.getByRole('button', { name: NUMBER_CARD }));
const NUMBER_CARD = /^[A-Za-z]+ \d+$/; // aria-label of a number card, e.g. "Red 5"

// Wait for our turn with a plain playable number card; draw when the turn offers only other cards.
async function waitForPlayableNumber(page: Page): Promise<void> {
  await expect.poll(async () => {
    if (!(await drawPile(page).isEnabled())) return 0; // bot's turn: nothing is dimmed yet
    const n = await playableNumber(page).count();
    if (n === 0 && (await page.locator('[data-testid="hand-card"] button:not([data-dimmed])').count()) !== 0) {
      await drawPile(page).click(); // only special cards playable: take a card and pass
    }
    return n;
  }, { timeout: 60_000 }).toBeGreaterThan(0);
}

async function playNumberCard(page: Page): Promise<void> {
  // Overlapped hand: tap the card's visible strip, not its centre (the next card covers that).
  await playableNumber(page).first().click({ position: { x: 10, y: 40 } });
}

async function startWithBot(page: Page): Promise<void> {
  await createRoomWithBot(page, 'Alice');
  await startGame(page);
  await expect(drawPile(page)).toBeVisible({ timeout: 30_000 });
}

test.describe.serial('optimistic play', () => {
  let page: Page;
  let moveMode: MoveMode = 'pass';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    // Reduced motion removes the hand exit animation, so the card count reflects state at once.
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    page = await context.newPage();
    // Must be installed before the room socket opens. Server frames pass through untouched.
    await page.routeWebSocket(ROOM_WS, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((raw) => {
        const msg = typeof raw === 'string' ? raw : raw.toString();
        let frame: { type?: string; id?: string; action?: string } = {};
        try { frame = JSON.parse(msg); } catch { /* forward as is */ }
        const isMove = frame.type === 'action' && frame.action === 'move';
        if (isMove && moveMode === 'reject') {
          ws.send(JSON.stringify({ type: 'result', id: frame.id, ok: false, error: 'Test rejection' }));
        } else if (isMove && moveMode === 'slow') {
          setTimeout(() => server.send(msg), SLOW_MS);
        } else {
          server.send(msg);
        }
      });
    });
    await startWithBot(page);
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('a rejected play leaves the hand, comes back, and shows the error', async () => {
    test.setTimeout(90_000);
    await waitForPlayableNumber(page);
    const before = await handCards(page).count();

    moveMode = 'reject';
    await playNumberCard(page);
    await expect(page.getByText('Test rejection')).toBeVisible();
    // The card is back (the reject restores the hand) and it is still our turn.
    await expect(handCards(page)).toHaveCount(before);
    await expect(drawPile(page)).toBeEnabled();

    moveMode = 'pass';
    await playNumberCard(page);
    await expect(handCards(page)).toHaveCount(before - 1);
    await expect(drawPile(page)).toBeDisabled(); // the turn moved on: the server accepted it
  });

  test('a play shows at once even when the server is slow', async () => {
    test.setTimeout(90_000);
    await waitForPlayableNumber(page);
    const before = await handCards(page).count();

    moveMode = 'slow';
    await playNumberCard(page);
    // Optimistic: the hand drops well before the 2s server round trip finishes.
    await expect(handCards(page)).toHaveCount(before - 1, { timeout: 500 });
    await expect(drawPile(page)).toBeDisabled();
    moveMode = 'pass';
  });
});

test.describe.serial('room chat', () => {
  let alice: Page;
  let bella: Page;

  const input = (p: Page) => p.getByPlaceholder('Message room...');
  const send = (p: Page) => p.getByRole('button', { name: 'Send', exact: true });
  const chatTab = (p: Page) => p.getByRole('tab', { name: 'Chat' });
    const messageLine = (p: Page, body: string) => p.locator('div.leading-snug', { hasText: body });

  async function say(p: Page, body: string): Promise<void> {
    await input(p).fill(body);
    await send(p).click();
  }
  async function openMenu(p: Page, body: string): Promise<void> {
    await messageLine(p, body).getByRole('button', { name: 'Message options' }).click();
  }

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(150_000);
    const aliceCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const bellaCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    alice = await aliceCtx.newPage();
    bella = await bellaCtx.newPage();

    await signIn(alice);
    const room = await createRoom(alice, 'Alice');
    await signIn(bella);
    await joinRoom(bella, room.code, 'Bella');
    // The host sees Bella in the waiting room before starting.
    await expect(alice.getByText('Bella')).toBeVisible({ timeout: 15_000 });
    await startGame(alice, bella);
    // The chat lives in the closed drawer; its button shows once the table is up.
    await expect(alice.getByRole('button', { name: 'Open chat' })).toBeVisible({ timeout: 30_000 });
    await expect(bella.getByRole('button', { name: 'Open chat' })).toBeVisible();
  });

  test.afterAll(async () => {
    await alice.context().close();
    await bella.context().close();
  });

  test('a message reaches the other player, with an unread badge on the chat button', async () => {
    await alice.getByRole('button', { name: 'Open chat' }).click();
    await chatTab(alice).click();
    const bellaFab = bella.getByRole('button', { name: 'Open chat' });
    await expect(bellaFab.locator('span')).toHaveCount(0);

    await say(alice, 'hello from Alice');
    // Bella's drawer is closed, so the chat button shows the unread badge.
    await expect(bellaFab.locator('span')).toBeVisible();
    await bellaFab.click();
    await expect(messageLine(bella, 'hello from Alice')).toBeVisible();
    await expect(bellaFab.locator('span')).toHaveCount(0);
  });

  test('blocking hides a message and unblocking brings it back', async () => {
    await openMenu(bella, 'hello from Alice');
    await bella.getByRole('menuitem', { name: 'Block' }).click();
    await expect(bella.getByText('Message hidden')).toBeVisible();
    await expect(bella.getByText('hello from Alice')).toHaveCount(0);

    await bella.getByRole('button', { name: 'Unblock' }).click();
    await expect(messageLine(bella, 'hello from Alice')).toBeVisible();
    await expect(bella.getByText('Message hidden')).toHaveCount(0);
  });

  test('reporting a message toasts Reported, again too, without an error', async () => {
    const reported = bella.locator('[data-sonner-toast]', { hasText: 'Reported' });
    await openMenu(bella, 'hello from Alice');
    await bella.getByRole('menuitem', { name: 'Report' }).click();
    await expect(reported).toBeVisible();
    await expect(reported).toBeHidden({ timeout: 15_000 }); // let the first toast expire

    await openMenu(bella, 'hello from Alice');
    await bella.getByRole('menuitem', { name: 'Report' }).click();
    await expect(reported).toBeVisible();
    await expect(bella.getByText('Could not send the report.')).toHaveCount(0);
  });

  test('the host can mute and unmute a player', async () => {
    await say(bella, 'hello from Bella');
    await expect(messageLine(alice, 'hello from Bella')).toBeVisible();

    await openMenu(alice, 'hello from Bella');
    await alice.getByRole('menuitem', { name: 'Mute chat for this player' }).click();
    await expect(bella.getByText('The host muted your chat in this room.')).toBeVisible();
    await expect(input(bella)).toBeDisabled();
    await expect(send(bella)).toBeDisabled();

    await openMenu(alice, 'hello from Bella');
    await alice.getByRole('menuitem', { name: 'Unmute chat for this player' }).click();
    await expect(input(bella)).toBeEnabled();
    await bella.waitForTimeout(1_100); // the Worker allows one chat message per second per sender; mute/unmute is faster than that now
    await say(bella, 'back again');
    await expect(messageLine(alice, 'back again')).toBeVisible();
  });

  test('on a phone the floating button badges unread and the sheet clears it', async () => {
    await bella.keyboard.press('Escape');   // close the drawer left open by the earlier tests
    await bella.setViewportSize({ width: 390, height: 844 });
    const fab = bella.getByRole('button', { name: 'Open chat' });
    await expect(fab).toBeVisible();

    await say(alice, 'ping the phone');
    // Badge is the red pill inside the button (it renders only while there are unread messages).
    const badge = fab.locator('span');
    await expect(badge).toBeVisible();

    await fab.click();
    const sheet = bella.getByRole('dialog', { name: 'Chat' });
    // The chat button opens the sheet straight on the Chat tab.
    await expect(sheet.getByText('ping the phone')).toBeVisible();
    await expect(badge).toHaveCount(0);

    mkdirSync(SCREENS_DIR, { recursive: true });
    // The sheet slides up with a spring: let it settle before the screenshot.
    await expect(sheet).toBeInViewport({ ratio: 0.9 });
    await bella.screenshot({ path: `${SCREENS_DIR}/chat-sheet-390.png` });

    await sheet.locator('div.leading-snug', { hasText: 'ping the phone' })
      .getByRole('button', { name: 'Message options' }).click();
    await expect(sheet.getByRole('menuitem', { name: 'Block' })).toBeVisible();
    await bella.screenshot({ path: `${SCREENS_DIR}/chat-menu-390.png` });
  });
});
