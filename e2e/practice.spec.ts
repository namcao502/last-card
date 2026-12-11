import { mkdirSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';

// Practice mode (local engine + bots, no backend). A fixed seed makes the deal reproducible:
// seed e2e-4 with 1 bot deals 'you' the first turn, 7 cards, exactly one playable (a plain number).
const PRACTICE_URL = '/practice?seed=e2e-4&bots=1';
const SCREENS_DIR = 'test-results/screens';

const handCards = (page: Page): Locator => page.getByTestId('hand-card');
const drawPile = (page: Page): Locator => page.getByRole('button', { name: /^draw/ });
// GameCard marks a card that cannot be played with data-dimmed.
const playableCard = (page: Page): Locator => page.locator('[data-testid="hand-card"] button:not([data-dimmed])');
const unplayableCard = (page: Page): Locator => page.locator('[data-testid="hand-card"] button[data-dimmed]');

async function startPractice(page: Page): Promise<void> {
  await page.goto(PRACTICE_URL);
  // The picker still shows; bots=1 comes from the query.
  await expect(page.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(handCards(page)).toHaveCount(7);
  await expect(drawPile(page)).toBeEnabled();
}

async function playTheOnlyPlayableCard(page: Page): Promise<void> {
  await playableCard(page).first().click();
}

// Wait until the bot has moved and the turn is back with us.
async function waitForMyTurnAgain(page: Page): Promise<void> {
  await expect(drawPile(page)).toBeDisabled();
  await expect(drawPile(page)).toBeEnabled({ timeout: 10_000 });
}

test('playing a card removes it from the hand at once and puts it on the discard pile', async ({ page }) => {
  await startPractice(page);
  const card = playableCard(page).first();
  const label = await card.getAttribute('aria-label');
  expect(label).toBeTruthy();

  await card.click();

  // The card shows on the pile at once; the hand's exit animation (~650ms) ends before the 900ms bot delay,
  // so a count of 6 inside that window is our own optimistic play, not a bot move.
  await expect(page.getByTestId('discard-pile').getByRole('button', { name: `${label} details` })).toBeVisible({ timeout: 300 });
  await expect(handCards(page)).toHaveCount(6, { timeout: 850 });
});

test('the hand is a single row that fits a narrow screen without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startPractice(page);
  // Draw until there are more than 6 cards (the deal is 7, so this already holds; guard anyway).
  while ((await handCards(page).count()) <= 6) await drawPile(page).click();

  const tops = await handCards(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(tops.length).toBeGreaterThan(6);
  // The hand is an arc: edge cards sit lower and tilted, so allow for that, but it stays one row.
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(40);

  const { scrollWidth, clientWidth } = await page.getByTestId('hand').evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test('tapping an unplayable card shows the not-playable toast and keeps the hand', async ({ page }) => {
  await startPractice(page);
  await unplayableCard(page).first().click({ force: true });
  await expect(page.getByText('That card cannot be played on the current card.')).toBeVisible();
  await expect(handCards(page)).toHaveCount(7);
});

// Seed combo-3 (1 bot): my turn first, and the hand holds a pair (two Blue 10s).
test('combo mode: enter, pick a mate, the play button follows, Cancel exits', async ({ page }) => {
  await page.goto('/practice?seed=combo-3&bots=1');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(handCards(page)).toHaveCount(7);
  await expect(drawPile(page)).toBeEnabled();

  const plus = page.getByRole('button', { name: 'Play with other cards' }).first();
  const several = page.getByRole('button', { name: '+ Play several' });
  if (await plus.count() !== 0) await plus.click();
  else if (await several.count() !== 0) await several.click();
  else test.skip(true, 'dealt hand has no combo starter');

  const play = page.getByRole('button', { name: /^play \d+ card|^Choose the cards to play/i });
  // "+" pre-picks its own card; "+ Play several" starts empty.
  if (await play.textContent() === 'Choose the cards to play') {
    await expect(play).toBeDisabled();
    await playableCard(page).first().click({ position: { x: 10, y: 40 } });
  }
  await expect(play).toHaveAccessibleName(/^play 1 card/i);
  await expect(play).toBeEnabled();
  // Add the first glowing mate (not picked, not dimmed).
  await page.locator('[data-testid="hand-card"] button[aria-pressed="false"]:not([data-dimmed])').first().click({ position: { x: 10, y: 40 } });
  await expect(play).toHaveAccessibleName(/^play 2 cards/i);

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  await expect(handCards(page)).toHaveCount(7);
});

test('an unplayable card is greyed by a filter and stays opaque', async ({ page }) => {
  await startPractice(page);
  const card = unplayableCard(page).first();
  await expect(card).toBeVisible();
  const style = await card.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { opacity: Number(cs.opacity), filter: cs.filter };
  });
  // Opaque, so overlapping hand cards never show through each other.
  expect(style.opacity).toBe(1);
  await expect(card).toHaveAttribute('data-dimmed', 'true');
  expect(await card.evaluate((el) => getComputedStyle(el).filter)).toMatch(/grayscale/);
});

test.describe('sound', () => {
  test.beforeEach(async ({ page }) => {
    // Count oscillator starts on a stubbed AudioContext (headless has no audio device).
    await page.addInitScript(() => {
      const w = window as unknown as { __oscStarts: number; AudioContext: unknown };
      w.__oscStarts = 0;
      const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
      class FakeAudioContext {
        state = 'running';
        currentTime = 0;
        destination = {};
        resume() { return Promise.resolve(); }
        createGain() { return { gain: param(), connect: (n: unknown) => n }; }
        createOscillator() {
          return {
            type: 'sine',
            frequency: param(),
            connect: (n: unknown) => n,
            start() { w.__oscStarts += 1; },
            stop() {},
          };
        }
      }
      w.AudioContext = FakeAudioContext;
    });
  });

  const oscStarts = (page: Page): Promise<number> =>
    page.evaluate(() => (window as unknown as { __oscStarts: number }).__oscStarts);

  test('drawing and playing each make a cue', async ({ page }) => {
    await startPractice(page);
    const beforeDraw = await oscStarts(page);
    await drawPile(page).click();
    await expect.poll(() => oscStarts(page)).toBeGreaterThan(beforeDraw);

    // Fresh deal for the play cue, so no drawn-playable choice is left open.
    await startPractice(page);
    const beforePlay = await oscStarts(page);
    await playTheOnlyPlayableCard(page);
    await expect.poll(() => oscStarts(page)).toBeGreaterThan(beforePlay);
  });

  test('muting stops all cues and persists', async ({ page }) => {
    await startPractice(page);
    await page.getByRole('button', { name: 'Turn sound off' }).click();
    expect(await page.evaluate(() => localStorage.getItem('lc-sound'))).toBe('0');

    const muted = await oscStarts(page);
    await playTheOnlyPlayableCard(page);
    await waitForMyTurnAgain(page); // bot play + our turn cue would both sound if not muted
    const handBefore = await handCards(page).count();
    await drawPile(page).click();
    await expect(handCards(page)).not.toHaveCount(handBefore);
    expect(await oscStarts(page)).toBe(muted);

    await page.reload();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(drawPile(page)).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Turn sound on' })).toBeVisible();
    await drawPile(page).click();
    await expect(handCards(page)).toHaveCount(8);
    expect(await oscStarts(page)).toBe(0);
  });
});

test('the game still plays with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startPractice(page);
  await playTheOnlyPlayableCard(page);
  await expect(handCards(page)).toHaveCount(6);
});

test('screenshots of the table at desktop and mobile widths', async ({ page }) => {
  mkdirSync(SCREENS_DIR, { recursive: true });
  for (const [name, width, height] of [['practice-1280', 1280, 900], ['practice-390', 390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await startPractice(page);
    await page.screenshot({ path: `${SCREENS_DIR}/${name}.png`, fullPage: true });
  }
});
