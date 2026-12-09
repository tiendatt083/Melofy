import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A18 Liked Songs E2E', () => {
  test('redirects Guest heart click to /login, syncs like/unlike across discovery & PlayerBar, plays /liked, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    await installMockApiRoutes(page, {
      initialLikedTrackIds: ['demo-track-001', 'demo-track-002', 'demo-track-003'],
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Guest clicks Like on Home -> redirected cleanly to /login?returnTo=%2F
    await page.goto('/');
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Like Midnight Dreams' }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2F/);

    // 2. Sign in -> navigate to /liked
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await page.goto('/liked');

    await expect(page.getByRole('heading', { name: 'Liked Songs' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Favorites' })).toBeVisible();
    await expect(page.getByText(/3 saved tracks/)).toBeVisible();
    await expect(page.getByTestId('track-play-count-demo-track-001')).toContainText('1,480 plays');

    // Play all starts real <audio> playback and syncs PlayerBar heart button
    await page.getByRole('button', { name: 'Play all' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    const playerBar = page.getByTestId('player-bar-slot');
    await expect(
      playerBar.getByRole('button', { name: 'Remove Midnight Dreams from liked songs' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a18-liked-desktop-dark.png') });

    // Mobile 390x844 screenshot & horizontal overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a18-liked-mobile.png') });

    // Inline unlike removes row cleanly
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Remove Quiet Signals from liked songs' }).click();
    await expect(page.getByText(/2 saved tracks/)).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('renders empty state CTA on /liked when user has no liked tracks', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    await installMockApiRoutes(page, { initialLikedTrackIds: [] });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/login?returnTo=%2Fliked');
    await page.getByRole('button', { name: /Continue demo account/i }).click();

    await expect(page).toHaveURL(/\/liked$/);
    await expect(page.getByRole('heading', { name: 'No liked songs yet' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore catalog' })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
