import { test, expect } from '@playwright/test';

// Public/client smoke tests - no Firebase backend required. These guard the surface refactored
// recently: the one-page landing, the create/browse/join popups, i18n, the /play redirects, and PWA.

test.describe('Landing page', () => {
  test('renders the hero and CTAs', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Empty your hand first');
    await expect(page.getByRole('link', { name: 'Play now' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'New room' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Find room' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Room code' })).toBeVisible();
  });

  test('joining by code opens the join dialog with the code filled', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Room code' }).fill('abcd');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page).toHaveURL(/\?join&code=ABCD/);
    await expect(page.getByRole('dialog').getByText('Join a room', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Room code').last()).toHaveValue('ABCD');
  });

  test('has the anchored one-page sections', async ({ page }) => {
    await page.goto('/');
    for (const id of ['how-to-play', 'cards']) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
  });
});

test.describe('Vietnamese fonts', () => {
  test.use({ locale: 'vi-VN' });

  test('uses the small Vietnamese files and never downloads latin-ext', async ({ page }) => {
    const fonts: string[] = [];
    page.on('request', (r) => { if (r.url().includes('.woff2')) fonts.push(r.url()); });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect.poll(() => fonts.filter((u) => u.includes('-vietnamese-')).length).toBe(3);
    await page.evaluate(() => document.fonts.ready);
    expect(fonts.filter((u) => u.includes('-latin-ext-'))).toEqual([]);
  });
});

test.describe('Room popups (URL-driven)', () => {
  const titles: Record<string, string> = {
    create: 'Create a room',
    browse: 'Open rooms',
    join: 'Join a room',
    rules: 'House rules',
  };
  for (const [param, title] of Object.entries(titles)) {
    test(`/?${param} opens the ${param} dialog`, async ({ page }) => {
      await page.goto(`/?${param}`);
      await expect(page.getByRole('dialog').getByText(title, { exact: true })).toBeVisible();
    });
  }

  test('the hero "New room" CTA opens the create dialog', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'New room' }).click();
    await expect(page).toHaveURL(/\?create/); // client-side nav; auto-retry until the URL updates
    await expect(page.getByRole('dialog').getByText('Create a room', { exact: true })).toBeVisible();
  });
});

test.describe('Legacy /play routes redirect to home dialogs', () => {
  test('/play?create -> /?create', async ({ page }) => {
    await page.goto('/play?create=1');
    await expect(page).toHaveURL(/\/\?create/);
    await expect(page).not.toHaveURL(/\/play/);
  });

  test('/play (no room) -> home', async ({ page }) => {
    await page.goto('/play');
    await expect(page).not.toHaveURL(/\/play/);
  });
});

test('language toggle switches the page to Vietnamese', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch language' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Đánh hết bài trước');
});

test.describe('Legal pages', () => {
  test('/privacy shows the privacy policy', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Privacy Policy');
    await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
  });

  test('/terms shows the terms of service', async ({ page }) => {
    await page.goto('/terms');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Terms of Service');
  });
});

test.describe('PWA + security', () => {
  test('manifest is linked and served', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    const res = await page.request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    expect(res.headers()['content-type']).toContain('manifest');
  });

  test('security headers are present', async ({ page }) => {
    const res = await page.request.get('/');
    const h = res.headers();
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
  });
});

test.describe('Practice vs bots', () => {
  test('/practice starts a local game and the draw button works', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Play now' }).click();
    await expect(page).toHaveURL(/\?practice/);
    await expect(page.getByRole('group', { name: 'Number of bots' })).toBeVisible();
    await page.getByRole('button', { name: '2', exact: true }).click();
    await page.getByRole('button', { name: 'Fast' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page).toHaveURL(/\/practice\?bots=2&speed=fast/);
    await expect(page.getByTestId('hand-card')).toHaveCount(7);
    const draw = page.getByRole('button', { name: /^draw/ });
    await expect(draw).toBeVisible();
    await expect(draw).toBeEnabled({ timeout: 20_000 });
    await draw.click();
    await expect(draw).toBeEnabled({ timeout: 20_000 });
  });
});

test('the boot shell follows the saved light / dark choice, not the OS', async ({ page }) => {
  // Keep the app from starting so the static shell stays on screen.
  await page.route('**/src/main.tsx', (route) => route.abort());
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const bg = () => page.locator('#boot-shell').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await bg()).toBe('rgb(250, 249, 245)'); // light by default even on a dark OS
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
  await page.reload();
  expect(await bg()).toBe('rgb(31, 30, 29)');
});
