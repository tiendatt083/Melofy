import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A20 Top Tracks & Top Artists E2E', () => {
  test('renders public /top charts for Guest, switches time range & Top Artists, plays audio, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Public Guest access to /top (no auth redirect)
    await page.goto('/top');
    await expect(page).toHaveURL(/\/top$/);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Top Music' })).toBeVisible();
    await expect(page.getByText('#1').first()).toBeVisible();
    await expect(page.getByTestId('track-play-count-demo-track-001')).toContainText('1,480 plays');

    // Start <audio> playback from Top Tracks
    await page.getByRole('button', { name: 'Play top tracks' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a20-top-tracks-desktop-dark.png') });

    // 2. Switch time range via dropdown & Top Artists tab -> URL synced
    await page.getByRole('button', { name: /Chart time range/i }).click();
    await page.getByRole('menuitem', { name: '7 days' }).click();
    await expect(page).toHaveURL(/range=short_term/);
    await expect(page.getByRole('button', { name: /Chart time range/i })).toContainText('7 days');

    await page.getByRole('tab', { name: 'Top Artists' }).click();
    await expect(page).toHaveURL(/type=artists&range=short_term/);
    await expect(page.getByRole('link', { name: 'Luna Collective' })).toBeVisible();
    await expect(page.getByTestId('top-artist-plays-demo-artist-001')).toContainText('plays');

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a20-top-artists-desktop-dark.png') });

    // 3. Mobile 390x844 overflow check & screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a20-top-mobile.png') });

    // 4. Artist navigation from Top Artists card
    await page.getByRole('link', { name: 'Luna Collective' }).click();
    await expect(page).toHaveURL(/\/artist\/demo-artist-001$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
