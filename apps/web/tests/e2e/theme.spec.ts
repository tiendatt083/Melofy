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

    // Sign in to reach Settings (where theme switcher lives)
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fsettings/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/settings$/);

    // Switch to Light inside Settings, then navigate home & reload to verify persisted Light styles
    await page.getByRole('tab', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.goto('/');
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

    // Switch to Dark inside Settings, then reload on Home to verify persisted Dark styles
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.goto('/');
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
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'System' }).click();

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Switch back to Light -> OS dark scheme no longer overrides explicit choice
    await page.getByRole('tab', { name: 'Light' }).click();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    expect(consoleErrors).toEqual([]);
  });
});
