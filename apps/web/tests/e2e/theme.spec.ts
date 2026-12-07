import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A04 Theme persistence & system preference E2E', () => {
  test('switches Light/Dark/System, persists across reload, captures dark/light screenshots, and handles invalid storage', async ({
    page,
  }) => {
    const { consoleErrors } = attachUnexpectedErrorListeners(page);

    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      // Seed corrupt localStorage only if not yet set by test interactions
      if (window.localStorage.getItem('melofy_theme') === null) {
        window.localStorage.setItem('melofy_theme', 'corrupt_theme');
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Music for every mood.' })).toBeVisible();

    // Switch to Light via header ThemeToggle
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Light/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Reload preserves Light mode without wrong-theme flash; capture light screenshot
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--melofy-bg')
        .trim()
        .toLowerCase(),
    );
    expect(lightBg).toBe('#f8fafc');
    await expect(
      page.getByRole('searchbox', { name: 'Quick search tracks, albums, and artists' }),
    ).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a04-home-light.png') });

    // Switch to Dark, reload to verify persistence & settled colors, then capture dark screenshot
    await page.getByRole('button', { name: 'Theme preference: Light' }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--melofy-bg')
        .trim()
        .toLowerCase(),
    );
    expect(darkBg).toBe('#0f0f14');
    await expect(
      page.getByRole('searchbox', { name: 'Quick search tracks, albums, and artists' }),
    ).toHaveCSS('background-color', 'rgb(24, 24, 31)');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a04-home-dark.png') });

    // Switch to System -> responds to OS colorScheme changes
    await page.getByRole('button', { name: 'Theme preference: Dark' }).click();
    await page.getByRole('menuitem', { name: /System/ }).click();

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Switch back to Light -> OS dark scheme no longer overrides explicit choice
    await page.getByRole('button', { name: 'Theme preference: System' }).click();
    await page.getByRole('menuitem', { name: /Light/ }).click();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    expect(consoleErrors).toEqual([]);
  });
});
