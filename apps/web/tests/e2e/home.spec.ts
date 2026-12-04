import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A06 Home page E2E', () => {
  test('renders full Home sections, navigates to album/artist/search, and captures responsive dark/light screenshots', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Desktop Dark 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Music for every mood.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Discover albums' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fresh picks' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Featured artists' })).toBeVisible();

    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Discover albums' })).toBeVisible();

    // Ensure SVG cover images loaded cleanly
    await expect
      .poll(async () => {
        const statuses = await page.evaluate(() =>
          Array.from(document.querySelectorAll('img')).map((img) => ({
            complete: img.complete,
            naturalWidth: img.naturalWidth,
          })),
        );
        return (
          statuses.length >= 8 && statuses.every((img) => img.complete && img.naturalWidth > 0)
        );
      })
      .toBe(true);

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a06-home-desktop-dark.png') });

    // 2. Desktop Light 1440x900
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Light/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Discover albums' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a06-home-desktop-light.png') });

    // Restore Dark for Tablet & Mobile screenshots
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Discover albums' })).toBeVisible();

    // 3. Tablet 768x1024
    await page.setViewportSize({ width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(tabletOverflow).toBe(true);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a06-home-tablet.png') });

    // 4. Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(mobileOverflow).toBe(true);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a06-home-mobile.png') });

    // 5. Navigation checks: Album, Artist, Search
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('link', { name: 'Velvet Nights' }).click();
    await expect(page).toHaveURL(/\/album\/demo-album-001\?source=demo/);

    await page.goBack();
    await page.getByRole('link', { name: 'Luna Collective' }).click();
    await expect(page).toHaveURL(/\/artist\/demo-artist-001\?source=demo/);

    await page.goBack();
    await page.getByRole('link', { name: 'Explore collections' }).click();
    await expect(page).toHaveURL(/\/search$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
