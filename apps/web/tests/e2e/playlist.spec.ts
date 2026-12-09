import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');
const DEFAULT_PLAYLIST_ID = '11111111-1111-4111-8111-111111111111';

test.describe('A16 Playlist detail edit and delete E2E', () => {
  test('renders detail matching mockup, plays tracks, handles 409 conflict refresh + edit, deletes -> /library, handles 404, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401, 404, 409]);

    const mockApi = await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. AuthGuard -> sign in -> /playlist/:id
    await page.goto(`/playlist/${DEFAULT_PLAYLIST_ID}`);
    await expect(page).toHaveURL(/\/login\?returnTo=/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(new RegExp(`/playlist/${DEFAULT_PLAYLIST_ID}$`));

    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Study Session' })).toBeVisible();
    await expect(page.getByText('3 tracks').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Playlist tracks' })).toBeVisible();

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

    // 2. Play all triggers real <audio> PlayerBar
    await page.getByRole('button', { name: 'Play all' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a16-playlist-desktop-dark.png') });

    // 3. Mobile 390x844 screenshot & horizontal overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a16-playlist-mobile.png') });

    // 4. Desktop: trigger 409 VERSION_CONFLICT in Edit modal, click Refresh playlist, then save cleanly
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Edit details' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit playlist details' });
    await expect(editDialog).toBeVisible();

    mockApi.bumpPlaylistVersion(DEFAULT_PLAYLIST_ID, {
      name: 'Study Session Synced',
    });

    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog.getByRole('alert')).toContainText(
      'This playlist was updated elsewhere.',
    );

    await editDialog.getByRole('button', { name: 'Refresh playlist' }).click();
    await expect(editDialog.getByRole('alert')).toHaveCount(0);
    await expect(editDialog.getByLabel(/Playlist name/i)).toHaveValue('Study Session Synced');

    await editDialog.getByLabel(/Playlist name/i).fill('Deep Focus 2026');
    await editDialog.getByLabel('Description').fill('Updated focus tracks');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(editDialog).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Deep Focus 2026' })).toBeVisible();
    await expect(page.getByText('Updated focus tracks')).toBeVisible();

    // 5. Delete confirmation -> navigates to /library & removes card
    await page.getByRole('button', { name: 'Delete playlist' }).click();
    const deleteDialog = page.getByRole('alertdialog', { name: 'Delete playlist' });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete playlist' }).click();

    await expect(page).toHaveURL(/\/library$/);
    await expect(page.getByRole('heading', { name: 'Your Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Deep Focus 2026' })).toHaveCount(0);

    // 6. 404 PLAYLIST_NOT_FOUND recovery
    await page.goto('/playlist/00000000-0000-4000-8000-000000000404');
    await expect(page.getByRole('heading', { name: 'Playlist not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to library' }).click();
    await expect(page).toHaveURL(/\/library$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
