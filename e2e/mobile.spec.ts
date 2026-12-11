import { mkdirSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { tapCard } from './helpers/card-point';

// Phone emulation (iPhone 13 / Pixel 7 projects): layout overflow, touch target size, touch gestures.
const PRACTICE_URL = '/practice?seed=e2e-4&bots=1';
const SCREENS_DIR = 'test-results/screens';
const MIN_TARGET = 24; // WCAG 2.5.8
const LONG_PRESS_MS = 400 + 250; // TIMING.longPressMs plus margin

const handCards = (page: Page): Locator => page.getByTestId('hand-card');
const drawPile = (page: Page): Locator => page.getByRole('button', { name: /^draw/ });
const playableCard = (page: Page): Locator => page.locator('[data-testid="hand-card"] button:not([data-dimmed])');

async function startPractice(page: Page): Promise<void> {
  await page.goto(PRACTICE_URL);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(handCards(page)).toHaveCount(7);
  await expect(drawPile(page)).toBeEnabled();
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

async function expectTargetSize(locator: Locator): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(MIN_TARGET);
  expect(box!.height).toBeGreaterThanOrEqual(MIN_TARGET);
}

async function screenshot(page: Page, name: string, projectName: string): Promise<void> {
  mkdirSync(SCREENS_DIR, { recursive: true });
  await page.screenshot({ path: `${SCREENS_DIR}/mobile-${name}-${projectName}.png`, fullPage: true });
}

test('home: no horizontal scroll, hero CTAs are big enough', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Play vs bots' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  const ctas = page.locator('section').first().getByRole('link');
  const count = await ctas.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) await expectTargetSize(ctas.nth(i));
  await expectTargetSize(page.getByRole('button', { name: /^Switch language/ }));
  await screenshot(page, 'home', info.project.name);
});

test('privacy: no horizontal scroll', async ({ page }, info) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await screenshot(page, 'privacy', info.project.name);
});

test.describe('practice table', () => {
  test('no horizontal scroll and controls are big enough', async ({ page }, info) => {
    await startPractice(page);
    await expectNoHorizontalScroll(page);
    await expectTargetSize(drawPile(page));
    await expectTargetSize(page.getByRole('button', { name: /^Turn sound/ }));
    await expectTargetSize(page.getByRole('button', { name: /^Switch language/ }));
    await expectTargetSize(page.getByRole('link', { name: 'Exit' }));
    await expectNoHorizontalScroll(page);
    await screenshot(page, 'practice', info.project.name);
  });

  test('one tap on a playable card plays it', async ({ page }) => {
    await startPractice(page);
    // Tap a point where this card is on top: the arc overlaps and tilts the cards.
    await tapCard(playableCard(page).first());
    await expect(handCards(page)).toHaveCount(6, { timeout: 10_000 });
  });

  test('the hand fits the width without scrolling sideways', async ({ page }) => {
    await startPractice(page);
    const { scrollWidth, clientWidth } = await page.getByTestId('hand').evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    const box = await handCards(page).last().boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test('a touch long-press on a hand card opens the inspect dialog', async ({ page }) => {
    await startPractice(page);
    const card = handCards(page).first().getByRole('button');
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    const init = {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      bubbles: true,
      clientX: box!.x + box!.width / 2,
      clientY: box!.y + box!.height / 2,
    };
    await card.dispatchEvent('pointerdown', init);
    await page.waitForTimeout(LONG_PRESS_MS);
    await expect(page.getByRole('dialog')).toBeVisible();
    await card.dispatchEvent('pointerup', init);
  });
});
