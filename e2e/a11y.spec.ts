import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Locator, type Page } from '@playwright/test';

// Practice mode needs no backend. Seed e2e-4 (1 bot): my turn first, exactly one playable number card.
// Seed a11y-14 (1 bot): my turn first and one of the two playable cards is a Wild (colour choice).
const NUMBER_SEED_URL = '/practice?seed=e2e-4&bots=1';
const WILD_SEED_URL = '/practice?seed=a11y-14&bots=1';
const PLAY_BUTTON = /^play \d+ card/i;

const handCards = (page: Page): Locator => page.getByTestId('hand-card');
const drawPile = (page: Page): Locator => page.getByRole('button', { name: /^draw/ });

async function startPractice(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(handCards(page)).toHaveCount(7);
  await expect(drawPile(page)).toBeEnabled();
}

/** Presses Tab until the target holds focus, so the test proves the target is reachable by keyboard. */
async function tabTo(page: Page, target: Locator, maxTabs = 80): Promise<void> {
  for (let i = 0; i < maxTabs; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('target was not reached by Tab');
}

async function seriousViolations(page: Page): Promise<string[]> {
  // Axe samples colours mid-fade on the entrance animations; wait for the finite ones to end.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getComputedTiming().iterations === Infinity));
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

test.describe('axe scans', () => {
  test('landing page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1').first()).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('practice table in a game', async ({ page }) => {
    await startPractice(page, NUMBER_SEED_URL);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('privacy page', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.locator('h1').first()).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('terms page', async ({ page }) => {
    await page.goto('/terms');
    await expect(page.locator('h1').first()).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('rules dialog', async ({ page }) => {
    await page.goto('/?rules');
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });
});

test.describe('keyboard-only practice', () => {
  test('select a card, tab to Play, play it; the hand count drops', async ({ page }) => {
    await startPractice(page, NUMBER_SEED_URL);
    const card = page.locator('[data-testid="hand-card"] button:not([aria-disabled="true"])').first();
    await tabTo(page, card);
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Enter');
    await expect(card).toHaveAttribute('aria-pressed', 'true');

    const play = page.getByRole('button', { name: PLAY_BUTTON });
    await tabTo(page, play);
    await page.keyboard.press('Enter');
    await expect(handCards(page)).toHaveCount(6);
  });

  test('an unplayable card is aria-disabled but still focusable, and Space selects a playable one', async ({ page }) => {
    await startPractice(page, NUMBER_SEED_URL);
    const blocked = page.locator('[data-testid="hand-card"] button[aria-disabled="true"]').first();
    await expect(blocked).toBeVisible();
    await tabTo(page, blocked);
    await expect(blocked).toBeFocused();
    const ok = page.locator('[data-testid="hand-card"] button:not([aria-disabled="true"])').first();
    await tabTo(page, ok);
    await page.keyboard.press('Space');
    await expect(ok).toHaveAttribute('aria-pressed', 'true');
  });

  test('a Wild opens the colour overlay: pick a colour with the keyboard', async ({ page }) => {
    await startPractice(page, WILD_SEED_URL);
    const wild = page.getByRole('button', { name: 'Wild', exact: true });
    await tabTo(page, wild);
    await page.keyboard.press('Enter');
    await tabTo(page, page.getByRole('button', { name: PLAY_BUTTON }));
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    const colours = dialog.getByRole('button');
    await expect(colours.first()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(colours.nth(1)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(handCards(page)).toHaveCount(6);
  });

  test('Escape closes the colour overlay and focus returns to Play; Tab stays inside', async ({ page }) => {
    await startPractice(page, WILD_SEED_URL);
    const wild = page.getByRole('button', { name: 'Wild', exact: true });
    await tabTo(page, wild);
    await page.keyboard.press('Enter');
    await tabTo(page, page.getByRole('button', { name: PLAY_BUTTON }));
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(handCards(page)).toHaveCount(7);
    // Focus lands where it was: the Play button that opened the overlay.
    await expect(page.getByRole('button', { name: PLAY_BUTTON })).toBeFocused();
  });
});
