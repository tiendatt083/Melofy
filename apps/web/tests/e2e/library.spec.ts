import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A15 Library & create playlist E2E', () => {
  test('renders Library matching mockup, validates & creates playlist with modal focus trap, navigates to detail, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401, 400, 422]);

    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. AuthGuard redirect & sign in
    await page.goto('/library');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Flibrary/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();

    await expect(page).toHaveURL(/\/library$/);
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Your Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Study Session' })).toBeVisible();
    await expect(page.getByText(/3 tracks · Updated/)).toBeVisible();

    // Ensure images load cleanly
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    // 2. Open Create playlist modal -> keyboard focus trap & Escape -> reopen & validate empty name -> create success
    const newPlaylistBtn = page.getByRole('button', { name: 'New playlist' });
    await newPlaylistBtn.click();

    const dialog = page.getByRole('dialog', { name: 'Create playlist' });
    await expect(dialog).toBeVisible();

    // Keyboard Shift+Tab wraps inside modal, Escape closes & restores focus
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Create playlist' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(newPlaylistBtn).toBeFocused();

    // Reopen, trigger client validation on empty name, then submit valid playlist
    await newPlaylistBtn.click();
    await expect(dialog).toBeVisible();

    await dialog.getByLabel(/Playlist name/i).fill('   ');
    await dialog.getByRole('button', { name: 'Create playlist' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Playlist name is required.');

    await dialog.getByLabel(/Playlist name/i).fill('Late Night Coding');
    await dialog.getByLabel('Description').fill('Ambient focus session');
    await dialog.getByRole('button', { name: 'Create playlist' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Late Night Coding' })).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a15-library-desktop-dark.png') });

    // Mobile 390x844 screenshot & horizontal overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a15-library-mobile.png') });

    // Click card navigates cleanly to /playlist/:id
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('link', { name: 'Late Night Coding' }).click();
    await expect(page).toHaveURL(/\/playlist\/11111111-1111-4111-8111-/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('renders empty state CTA and handles 422 PLAYLIST_LIMIT_REACHED inline in browser', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401, 422]);

    await installMockApiRoutes(page, {
      initialPlaylists: [],
      maxPlaylistsPerUser: 1,
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/login?returnTo=%2Flibrary');
    await page.getByRole('button', { name: /Continue demo account/i }).click();

    await expect(page.getByRole('heading', { name: 'No playlists yet' })).toBeVisible();

    // First playlist succeeds (hits max = 1)
    await page.getByRole('button', { name: 'Create playlist' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create playlist' });
    await dialog.getByLabel(/Playlist name/i).fill('First Mix');
    await dialog.getByRole('button', { name: 'Create playlist' }).click();
    await expect(page.getByRole('link', { name: 'First Mix' })).toBeVisible();

    // Second playlist triggers 422 PLAYLIST_LIMIT_REACHED inline inside modal
    await page.getByRole('button', { name: 'New playlist' }).click();
    await dialog.getByLabel(/Playlist name/i).fill('Second Mix');
    await dialog.getByRole('button', { name: 'Create playlist' }).click();
    await expect(dialog.getByRole('alert')).toContainText('You have reached the maximum');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
