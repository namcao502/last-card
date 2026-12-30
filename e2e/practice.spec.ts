import { mkdirSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { clickCard } from './helpers/card-point';

// Practice mode (local engine + bots, no backend). A fixed seed makes the deal reproducible:
// seed e2e-4 with 1 bot deals 'you' the first turn, 7 cards, exactly one playable (a plain number).
const PRACTICE_URL = '/practice?seed=e2e-4&bots=1&speed=fast';
const SCREENS_DIR = 'test-results/screens';

const handCards = (page: Page): Locator => page.getByTestId('hand-card');
const drawPile = (page: Page): Locator => page.getByRole('button', { name: /^draw/ });
// GameCard marks a card that cannot be played with data-dimmed.
const playableCard = (page: Page): Locator => page.locator('[data-testid="hand-card"] button:not([data-dimmed])');
const unplayableCard = (page: Page): Locator => page.locator('[data-testid="hand-card"] button[data-dimmed]');

async function startPractice(page: Page): Promise<void> {
  await page.goto(PRACTICE_URL);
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

  // The card shows on the pile at once; the hand's exit animation (~650ms) ends before the bot's first move (>=1400ms at fast speed),
  // so a count of 6 inside that window is our own optimistic play, not a bot move.
  await expect(page.getByTestId('discard-pile').getByRole('button', { name: `${label} details` })).toBeVisible({ timeout: 300 });
  await expect(handCards(page)).toHaveCount(6, { timeout: 850 });
});

test('the hint pill is the one status line: normal on my turn, dim while a bot plays', async ({ page }) => {
  await startPractice(page);
  const pill = page.getByTestId('hint-pill');
  await expect(pill).toHaveAttribute('data-tone', 'normal');
  await playTheOnlyPlayableCard(page);
  await expect(pill).toHaveAttribute('data-tone', 'dim');
  await expect(pill).toContainText(/playing\.\.\./);
  await expect(page.getByText(/Waiting for .* to play/)).toHaveCount(0);
  await expect(page.getByTestId('notice-banner')).toHaveCount(0);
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

// Seed pair-139 (1 bot): my turn first, and the hand holds a playable pair (two Green 9s).
const greenNine = (page: Page): Locator => page.locator('[data-testid="hand-card"] button[aria-label="Green 9"]');

test('multi-card play: tap a lead, tap its mate, the button reads Play pair and plays both', async ({ page }) => {
  await page.goto('/practice?seed=pair-139&bots=1&speed=fast');
  await expect(handCards(page)).toHaveCount(7);
  await expect(drawPile(page)).toBeEnabled();

  await clickCard(greenNine(page).first());
  const play = page.getByRole('button', { name: /^play \d+ card/i });
  await expect(play).toHaveAccessibleName(/^play 1 card/i);
  await clickCard(greenNine(page).last());
  await expect(play).toHaveAccessibleName(/play pair/i);
  await expect(handCards(page)).toHaveCount(7);

  await play.click();
  await expect(handCards(page)).toHaveCount(5, { timeout: 1000 });
});

test('multi-card play: tapping the lead again cancels the selection', async ({ page }) => {
  await page.goto('/practice?seed=pair-139&bots=1&speed=fast');
  await expect(handCards(page)).toHaveCount(7);
  await clickCard(greenNine(page).first());
  const play = page.getByRole('button', { name: /^play \d+ card/i });
  await expect(play).toBeVisible();
  await clickCard(greenNine(page).first());
  await expect(play).toHaveCount(0);
  await expect(handCards(page)).toHaveCount(7);
});

test('an unplayable card is darkened by a filter, keeps its colour and stays opaque', async ({ page }) => {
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
  // Darkened, not greyed: the player must still see each card's colour.
  const filter = await card.evaluate((el) => getComputedStyle(el).filter);
  expect(filter).toMatch(/brightness/);
  expect(filter).not.toMatch(/grayscale/);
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

test('a wide screen docks the history panel beside the table and shows whose turn it is', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await startPractice(page);
  const dock = page.getByTestId('side-dock');
  await expect(dock).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open chat' })).toHaveCount(0);
  await expect(page.getByTestId('turn-badge')).toContainText('Your turn');
  // The table (felt) stays left of the docked panel instead of running under it.
  const felt = (await page.getByTestId('felt').boundingBox())!;
  const panel = (await dock.boundingBox())!;
  expect(felt.x + felt.width).toBeLessThanOrEqual(panel.x + 1);
  mkdirSync(SCREENS_DIR, { recursive: true });
  await page.screenshot({ path: `${SCREENS_DIR}/docked-panel.png` });

  // Narrower than the dock width: back to the chat button and drawer.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(dock).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open chat' })).toBeVisible();
});

for (const size of [{ width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1366, height: 768 }]) {
  test(`every seat stays fully on screen at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/practice?seed=e2e-4&bots=5&speed=fast');
    await expect(handCards(page).first()).toBeVisible();
    const seats = page.locator('[data-seat-id]');
    const boxes = await seats.evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right };
    }));
    expect(boxes.length).toBeGreaterThanOrEqual(6);
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(size.width);
    }
  });
}

test('the card back setting changes the colour and art of face-down cards on the table', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lc-card-back', 'navy'));
  await startPractice(page);
  expect(await page.evaluate(() => document.documentElement.dataset.cardBack)).toBe('navy');
  // The colour is the last background layer, so it lands in background-color.
  const navy = 'rgb(47, 74, 122)';
  const painted = (root: string) => page.locator(root).first().evaluate((el, c) =>
    [el, ...Array.from(el.querySelectorAll('*'))].some((n) => getComputedStyle(n).backgroundColor === c), navy);
  expect(await painted('[data-testid="tray"]')).toBe(true);    // draw pile
  // Opponents' fanned hands sit beside their avatars, outside the tray.
  const outsideTray = await page.evaluate((c) => Array.from(document.querySelectorAll('body *'))
    .filter((n) => !n.closest('[data-testid="tray"]') && getComputedStyle(n).backgroundColor === c).length, navy);
  expect(outsideTray).toBeGreaterThan(0);
  // The art of the chosen back is painted, not the default one.
  const art = await page.evaluate((c) => Array.from(document.querySelectorAll('body *'))
    .filter((n) => getComputedStyle(n).backgroundColor === c && getComputedStyle(n).backgroundImage !== 'none')
    .map((n) => getComputedStyle(n).backgroundImage), navy);
  const navyArt = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--card-art'));
  const classicArt = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.dataset.cardBack = 'classic';
    const v = getComputedStyle(probe).getPropertyValue('--card-art');
    probe.remove();
    return v;
  });
  expect(navyArt).not.toBe(classicArt);
  expect(art.length).toBeGreaterThan(1);
  expect(new Set(art).size).toBe(1);
  mkdirSync(SCREENS_DIR, { recursive: true });
  await page.screenshot({ path: `${SCREENS_DIR}/card-back-navy.png` });
});

test('the first practice game shows three tips once', async ({ page }) => {
  await startPractice(page);
  const tips = page.getByTestId('practice-tips');
  await expect(tips).toContainText('1/3');
  await tips.getByRole('button', { name: 'Next' }).click();
  await expect(tips).toContainText('Right-click');
  await tips.getByRole('button', { name: 'Next' }).click();
  await tips.getByRole('button', { name: 'Got it' }).click();
  await expect(tips).toHaveCount(0);
  await page.reload();
  await expect(handCards(page)).toHaveCount(7);
  await expect(tips).toHaveCount(0);
});

test('changing the table theme in one tab repaints another open tab', async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  for (const p of [a, b]) await startPractice(p);
  const theme = (p: Page) => p.locator('[data-table-theme]').first().getAttribute('data-table-theme');
  expect(await theme(b)).toBe('sunset');
  await a.getByRole('button', { name: 'Settings' }).click();
  await a.getByRole('button', { name: 'Night' }).click();
  await expect.poll(() => theme(b)).toBe('neon');
});

test('practice with five colours: picked in the setup, dealt, and offered by a Wild', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lc-practice-tips', '1'));
  await page.goto('/practice');
  await page.getByRole('button', { name: '1', exact: true }).click();
  await page.getByRole('button', { name: '5 colors' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page).toHaveURL(/colors=5/);
  // Seed f23: my turn first, one Wild and a purple number in the opening hand.
  await page.goto('/practice?bots=1&colors=5&seed=f23');
  await expect(page.getByRole('button', { name: /^Purple/ })).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Wild', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button')).toHaveCount(5);
  await page.getByRole('dialog').getByRole('button', { name: 'Purple' }).click();
  await expect(page.getByText('Color: Purple')).toBeVisible();
});
