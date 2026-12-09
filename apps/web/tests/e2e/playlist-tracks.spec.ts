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

test.describe('A17 Playlist track add/remove/reorder E2E', () => {
  test('prompts Guest to sign in, adds track from discovery, handles duplicate 409, reorders & removes tracks, handles conflict refresh, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401, 409]);

    const mockApi = await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Guest clicking Add to playlist sees Sign in prompt instead of broken mutation
    await page.goto('/');
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'More actions for Midnight Dreams' }).click();
    await page.getByRole('menuitem', { name: 'Add to playlist' }).click();
    const guestDialog = page.getByRole('dialog', { name: 'Add to playlist' });
    await expect(
      guestDialog.getByText('Sign in required to save tracks to playlists'),
    ).toBeVisible();
    await guestDialog.getByRole('link', { name: 'Sign in' }).click();

    // 2. Sign in -> navigate to Album demo-album-002 -> Add track to Study Session -> verify 409 duplicate
    await expect(page).toHaveURL(/\/login/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await page.goto('/album/demo-album-002');
    await expect(page.getByRole('heading', { name: 'Soft Echoes' })).toBeVisible();

    await page.getByRole('button', { name: 'More actions for Slow Motion' }).click();
    await page.getByRole('menuitem', { name: 'Add to playlist' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add to playlist' });
    await expect(addDialog.getByRole('button', { name: /Study Session/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a17-add-to-playlist-modal.png') });

    await addDialog.getByRole('button', { name: /Study Session/i }).click();
    await expect(addDialog).toHaveCount(0);

    // Reopen to verify 409 TRACK_ALREADY_IN_PLAYLIST inline error
    await page.getByRole('button', { name: 'More actions for Slow Motion' }).click();
    await page.getByRole('menuitem', { name: 'Add to playlist' }).click();
    await addDialog.getByRole('button', { name: /Study Session/i }).click();
    await expect(addDialog.getByRole('alert')).toContainText(
      '"Slow Motion" is already in "Study Session".',
    );
    await addDialog.getByRole('button', { name: 'Close', exact: true }).click();

    // 3. Navigate to /playlist/:id -> verify 4 tracks, move Slow Motion up, trigger 409 auto-refresh, and remove track
    await page.goto(`/playlist/${DEFAULT_PLAYLIST_ID}`);
    await expect(page.getByRole('heading', { name: 'Study Session' })).toBeVisible();
    await expect(page.getByText('4 tracks').first()).toBeVisible();

    await page.getByRole('button', { name: 'Move Slow Motion up from position 4' }).click();
    await expect(
      page.getByRole('button', { name: 'Move Slow Motion up from position 3' }),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a17-playlist-reorder-desktop-dark.png'),
    });

    // Trigger 409 VERSION_CONFLICT on reorder -> automatic refetch notice
    mockApi.bumpPlaylistVersion(DEFAULT_PLAYLIST_ID);
    await page.getByRole('button', { name: 'Move Slow Motion down from position 3' }).click();
    await expect(
      page.getByText(/Playlist order was updated elsewhere\. Automatically reloaded/),
    ).toBeVisible();

    // Remove Slow Motion cleanly -> count returns to 3 tracks
    await page.getByRole('button', { name: 'Remove Slow Motion from playlist' }).click();
    await expect(page.getByText('3 tracks').first()).toBeVisible();
    await expect(page.getByText('Slow Motion')).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
