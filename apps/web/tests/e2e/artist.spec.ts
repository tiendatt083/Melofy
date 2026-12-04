import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A08 Artist detail page E2E', () => {
  test('renders deep-linked artist discography and tracks, navigates to album, handles 404, and captures screenshots', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 1. Desktop Dark 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/artist/demo-artist-001?source=demo');
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Luna Collective' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Discography' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Velvet Nights' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Silver Horizon' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tracks from albums' })).toBeVisible();
    await expect(page.getByText('Midnight Dreams')).toBeVisible();
    await expect(page.getByText('Silver Rain')).toBeVisible();

    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a08-artist-desktop-dark.png') });

    // 2. Album navigation and browser Back
    await page.getByRole('link', { name: 'Velvet Nights' }).click();
    await expect(page).toHaveURL(/\/album\/demo-album-001\?source=demo/);
    await page.goBack();
    await expect(page).toHaveURL(/\/artist\/demo-artist-001\?source=demo/);
    await expect(page.getByRole('heading', { name: 'Luna Collective' })).toBeVisible();

    // 3. Missing artist 404 state
    await page.goto('/artist/nonexistent-artist-404?source=demo');
    await expect(page.getByRole('heading', { name: 'Artist not found' })).toBeVisible();

    // 4. Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/artist/demo-artist-001?source=demo');
    await expect(page.getByRole('heading', { name: 'Luna Collective' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Velvet Nights' })).toBeVisible();

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a08-artist-mobile.png') });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
